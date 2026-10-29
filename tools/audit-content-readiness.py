"""Read-only audit of independent content delivery; never promotes candidates."""
from pathlib import Path
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
import csv,hashlib,json,re,subprocess

ROOT=Path(__file__).resolve().parents[1]
WORK=ROOT/'content-work'
def read_json(path):return json.loads(path.read_text(encoding='utf-8-sig'))
def rows(path):
    with path.open(encoding='utf-8-sig',newline='') as f:return list(csv.DictReader(f))
def local(path):
    target=(WORK/path).resolve()
    if not target.is_relative_to(WORK.resolve()):raise ValueError('Path leaves content workspace')
    return target
def probe(asset):
    path=local(asset['path']);result={'path':asset['path'],'exists':path.is_file()}
    if not path.is_file():return result
    result['bytes']=path.stat().st_size
    result['size_matches']=asset.get('bytes')==result['bytes']
    result['sha256_matches']=hashlib.sha256(path.read_bytes()).hexdigest()==asset.get('sha256')
    try:
        p=subprocess.run(['ffprobe','-v','error','-show_entries','format=duration:stream=codec_type','-of','json',str(path)],capture_output=True,text=True,timeout=12,check=True)
        data=json.loads(p.stdout);result['duration_seconds']=float(data['format']['duration'])
        result['audio_stream']=any(x.get('codec_type')=='audio' for x in data.get('streams',[]))
        result['duration_matches']=abs(result['duration_seconds']-float(asset['duration_seconds']))<.5
    except Exception as e:result['error']=type(e).__name__
    return result

candidates=read_json(WORK/'candidates.json')['items']
scripts=read_json(WORK/'scripts/index.json')
recipes=read_json(WORK/'recipes.json')['items']
catalog=read_json(WORK/'catalog.json')['items']
inventory=rows(WORK/'inventory.csv');rights=rows(WORK/'rights.csv');qa=rows(WORK/'qa.csv')
with ThreadPoolExecutor(max_workers=4) as pool:audio=list(pool.map(lambda c:{'id':c['content_id'],'kind':c['kind'],**probe(c['distribution'])},candidates))
script_checks=[]
for item in scripts:
    path=local(item['body_path']);exists=path.is_file();body=path.read_text(encoding='utf-8-sig') if exists else ''
    script_checks.append({'id':item['content_id'],'kind':item['kind'],'exists':exists,'codepoints':len(body),'within_2000':bool(body) and len(body)<=2000,'sha256_matches':exists and hashlib.sha256(path.read_bytes()).hexdigest()==item.get('sha256'),'review_status':item.get('human_review_result'),'has_audio':bool(item.get('audio_path'))})
ids={c['content_id'] for c in candidates}
recipe_checks=[{'id':r['recipe_id'],'track_count':len(r['tracks']),'valid_references':all(t['content_id'] in ids for t in r['tracks']),'ready':r.get('ready_for_integration',False)} for r in recipes]
supplements=[]
for path in sorted((WORK/'supplements').glob('*/catalog.json')):
    item=read_json(path);supplements.append({'id':item['content_id'],'kind':item['kind'],'language':item.get('language'),'ready':item.get('ready_for_integration',False),'human_listening':item.get('qa',{}).get('human_listening'),**probe(item['distribution'])})
app_source=(ROOT/'apps/client/src/data/catalog.ts').read_text(encoding='utf-8-sig')
catalog_source,recipe_source=app_source.split('export const recipes=')
audio_ok=all(all(a.get(k) for k in ['exists','size_matches','sha256_matches','audio_stream','duration_matches']) for a in audio)
script_ok=all(all(s.get(k) for k in ['exists','within_2000','sha256_matches']) for s in script_checks)
report={'date':'2026-10-28 Australia/Sydney','method':'Independently read manifests, checked actual file bytes and SHA256, ran ffprobe on delivery audio; no hearing or legal approval implied','app_connected_audio':len(re.findall(r"\{id:'",catalog_source)),'app_connected_recipes':len(re.findall(r"\{id:'",recipe_source)),'inventory_count':len(inventory),'inventory_categories':dict(Counter(x['kind']+'/'+x['category'] for x in inventory)),'audio_candidates':len(candidates),'audio_by_kind':dict(Counter(c['kind'] for c in candidates)),'candidate_minutes':round(sum(a.get('duration_seconds',0) for a in audio)/60,2),'audio_file_checks_passed':audio_ok,'rights_rows':len(rights),'rights_records_cover_all_candidates':ids.issubset({r['content_id'] for r in rights}),'rights_evidence_files_present':all(local(c['rights_evidence']).is_file() for c in candidates),'human_loop_verified_count':sum(c.get('loop_verified_by_human') is True for c in candidates),'integration_ready_candidate_count':sum(c.get('ready_for_integration') is True for c in candidates),'formal_catalog_count':len(catalog),'script_count':len(scripts),'scripts_by_kind':dict(Counter(s['kind'] for s in scripts)),'script_file_checks_passed':script_ok,'narration_audio_count':sum(s['has_audio'] for s in script_checks),'recipes':recipe_checks,'supplements':supplements,'asmr_seconds':{a['id']:round(a.get('duration_seconds',0),2) for a in audio if a['kind']=='asmr'},'missing_recommendation_labels':{key:sum(c.get(key) in [None,'',[]] for c in candidates) for key in ['has_vocals','brightness','information_density','emotional_stimulation','night_intent_tags']},'audio_files':audio,'scripts':script_checks,'notes':['No audio was listened to in this audit; previous numerical QA is not an audition.','No files promoted to formal catalog; application and delivery source files unchanged.','Additional English interview is outside the approved 42-item base scope; treat as supplemental audition only.']}
imported_path=ROOT/'apps/client/public/content-test/catalog.json'
if imported_path.is_file() and '...importedAudio' in catalog_source:
    imported=read_json(imported_path);report['legacy_audio_count']=report['app_connected_audio'];report['app_connected_audio']+=len(imported['assets']);report['app_registered_recipes']=report['app_connected_recipes']+len(imported['recipes']);report['app_connected_recipes']=len(imported['recipes']);report['app_readable_manuscripts']=len(imported['drafts']);report['user_approved_test_audio_count']=len(imported['assets']);report['current_test_approval']=imported['approval'];report['notes'].append('Original delivery QA remains historical; the later direct user approval is recorded separately in the app-test manifest.')
out=ROOT/'.opc/stages/06/evidence/content-readiness-current.json';out.parent.mkdir(parents=True,exist_ok=True);out.write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
print(json.dumps({k:v for k,v in report.items() if k not in ['audio_files','scripts','inventory_categories']},ensure_ascii=False,indent=2))
