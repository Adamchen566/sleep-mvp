from pathlib import Path
from collections import Counter
from urllib.parse import unquote,urlparse
import csv,json,hashlib,re,subprocess
from bs4 import BeautifulSoup
ROOT=Path(__file__).resolve().parents[1]
def main():
    issues=[]; checks={}
    def require(ok,msg):
        if not ok:issues.append(msg)
    inv=list(csv.DictReader((ROOT/'inventory.csv').open(encoding='utf-8-sig')))
    require(len(inv)==42,'Inventory must contain exactly 42 targets')
    require(len({r['content_id'] for r in inv})==42,'IDs must be unique')
    counts=Counter((r['kind'],r['category']) for r in inv)
    require(len(counts)==21 and all(v==2 for v in counts.values()),'21 categories must each have 2 entries')
    for r in inv:require(bool(r['file_path']) and (ROOT/r['file_path']).is_file(),'Missing inventory file '+r['content_id'])
    audio=json.loads((ROOT/'candidates.json').read_text(encoding='utf-8'))['items']
    require(len(audio)==26,'Expected 26 audio candidates')
    sha=[]
    for a in audio:
        cid=a['content_id']
        for key in ['original','master','distribution']:
            if not a[key]: continue
            prop=a[key];p=ROOT/prop['path']
            require(p.is_file(),f'{cid} missing {key}')
            require(p.stat().st_size==prop['bytes'],f'{cid} wrong bytes {key}')
            require(hashlib.sha256(p.read_bytes()).hexdigest()==prop['sha256'],f'{cid} checksum mismatch {key}')
        sha.append(a['distribution']['sha256'])
        q=json.loads((ROOT/a['qa_path']).read_text(encoding='utf-8'))
        require(q['tool_pass'],f'{cid} audio tool QA failed')
        require(a['distribution']['sample_peak_dbfs']<=-1,f'{cid} sample peak > -1')
        require(not a['publishable'] and not a['ready_for_integration'],f'{cid} unreviewed publishing flag')
    require(len(set(sha))==26,'Duplicated distribution files')
    scripts=json.loads((ROOT/'scripts/index.json').read_text(encoding='utf-8'))
    refs={r['source_id']:r for r in json.loads((ROOT/'evidence/research/index.json').read_text(encoding='utf-8'))}
    for s in scripts:
        body=(ROOT/s['body_path']).read_text(encoding='utf-8')
        require(0<len(body)<=2000,f'{s["content_id"]} bad body length')
        require(len(body)==s['unicode_codepoints'],f'{s["content_id"]} length metadata mismatch')
        require(hashlib.sha256((ROOT/s['body_path']).read_bytes()).hexdigest()==s['sha256'],f'{s["content_id"]} body checksum mismatch')
        for sid in s['source_ids']:
            require(sid in refs,f'Unknown fact source {sid}')
            if sid in refs:require(bool(refs[sid]['evidence_path']) and (ROOT/refs[sid]['evidence_path']).exists(),f'Missing source evidence {sid}')
        require(s['audio_path'] is None and s['human_reviewer'] is None,'False narration or human-review flag')
        if s['kind']=='fiction':require('虚构' in body[:50],'Fiction label missing')
        if s['category'] in ['horror','suspense']:require(not s['unknown_preference_recommendation'],'Sensitive fiction default recommendation enabled')
    recipes=json.loads((ROOT/'recipes.json').read_text(encoding='utf-8'))['items']; aids={a['content_id'] for a in audio}
    require(len(recipes)==6,'Expected 6 recipes')
    for r in recipes:
        require(len(r['tracks'])==2 and r['max_tracks']==3,'Wrong recipe track counts')
        for t in r['tracks']:require(t['content_id'] in aids,'Recipe references unknown ID')
        require((ROOT/r['preview']['path']).exists(),'Recipe preview missing')
        require(r['preview']['sample_peak_dbfs']<=-1 and r['preview_loudness']['true_peak_dbfs']<=-1,'Preview peak failure')
    soup=BeautifulSoup((ROOT/'试听与审核.html').read_text(encoding='utf-8'),'html.parser')
    for tag in soup.find_all(['a','audio']):
        link=tag.get('href') or tag.get('src')
        if link and not link.startswith(('#','http:','https:')):
            require((ROOT/unquote(link)).is_file(),'Preview local link missing '+link)
    # Parse all JSON, not just the top-level catalogs.
    for p in ROOT.rglob('*.json'):
        try:json.loads(p.read_text(encoding='utf-8'))
        except Exception as e:issues.append(f'Invalid JSON {p.relative_to(ROOT)}: {e}')
    embedded='\n'.join(t.get_text() for t in soup.find_all('script') if not t.get('src'))
    js=ROOT/'tools/preview-embedded.js';js.write_text(embedded,encoding='utf-8')
    node=Path('C:/Users/20563/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node.exe')
    if node.exists():
        r=subprocess.run([str(node),'--check',str(js)],capture_output=True,text=True)
        require(r.returncode==0,'Preview JavaScript syntax: '+r.stderr)
    checks=dict(date='2026-10-28',inventory_count=len(inv),categories={f'{a}/{b}':n for (a,b),n in counts.items()},audio_candidates=len(audio),knowledge_drafts=sum(s['kind']=='knowledge' for s in scripts),fiction_drafts=sum(s['kind']=='fiction' for s in scripts),recipes=len(recipes),publishable_count=len(json.loads((ROOT/'catalog.json').read_text(encoding='utf-8'))['items']),file_count=sum(p.is_file() for p in ROOT.rglob('*')),total_bytes=sum(p.stat().st_size for p in ROOT.rglob('*') if p.is_file()),min_script_codepoints=min(s['unicode_codepoints'] for s in scripts),max_script_codepoints=max(s['unicode_codepoints'] for s in scripts),max_distribution_sample_peak_dbfs=max(a['distribution']['sample_peak_dbfs'] for a in audio),human_audio_listening='not_performed',human_fact_review='not_performed',browser_media_playback='not_tested',issues=issues,passed=not issues)
    (ROOT/'evidence/delivery-validation.json').write_text(json.dumps(checks,ensure_ascii=False,indent=2),encoding='utf-8')
    print(json.dumps(checks,ensure_ascii=False,indent=2))
    if issues:raise SystemExit(1)
if __name__=='__main__':main()
