"""Bundle the user's approved test content without changing delivery QA history."""
from pathlib import Path
import csv,hashlib,json,shutil
ROOT=Path(__file__).resolve().parents[1];WORK=ROOT/'content-work';OUT=ROOT/'apps/client/public/content-test'
APPROVAL={'status':'user_approved_for_app_test','date':'2026-10-28','quote':'所有的新内容都直接通过审核,加入app测试','humanListeningClaimed':False,'humanFactReviewClaimed':False}
def load(path):return json.loads(path.read_text(encoding='utf-8-sig'))
def source_path(path):
    value=(WORK/path).resolve()
    if not value.is_relative_to(WORK.resolve()):raise ValueError('Invalid delivery path')
    return value
def copy_asset(item,id):
    original=source_path(item['path']);raw=original.read_bytes();sha=hashlib.sha256(raw).hexdigest()
    if sha!=item['sha256']:raise ValueError('Changed delivery asset: '+id)
    destination=OUT/'audio'/(id+original.suffix)
    if destination.exists() and hashlib.sha256(destination.read_bytes()).hexdigest()!=sha:raise ValueError('Refusing to overwrite a different imported asset: '+id)
    destination.parent.mkdir(parents=True,exist_ok=True)
    if not destination.exists():shutil.copy2(original,destination)
    return '/content-test/audio/'+destination.name,sha,len(raw)
items=load(WORK/'candidates.json')['items'];recipes=load(WORK/'recipes.json')['items'];scripts=load(WORK/'scripts/index.json')
colors={'rain':'#6f9699','ocean':'#7098aa','stream':'#7ba8a5','forest':'#82a195','wind':'#849fa9','fire':'#c4a286','white':'#b4bbc1','pink':'#b19ea5','brown':'#ad9f89'}
symbols={'rain':'rain','ocean':'waves','stream':'waves','forest':'forest','wind':'forest','fire':'fire','white':'noise','pink':'noise','brown':'noise','tapping':'noise','pages':'pages','brushing':'pages','writing':'pages'}
assets=[]
for c in items:
    url,sha,size=copy_asset(c['distribution'],c['content_id'])
    assets.append({'id':c['content_id'],'title':c['title'],'subtitle':c['intro'],'kind':c['kind'],'category':c['category'],'tags':list(dict.fromkeys(c.get('keywords',[])+[c['category_zh']])),'assetUrl':url,'durationMs':round(c['distribution']['duration_seconds']*1000),'loop':True,'color':colors.get(c['category'],'#bbaf93'),'symbol':symbols[c['category']],'source':c['attribution'],'licenseName':'CC0 1.0' if c['source_id'].startswith('bsb-') else '本地制作 · 见制作记录','sourceUrl':None,'licenseUrl':'https://creativecommons.org/publicdomain/zero/1.0/' if c['source_id'].startswith('bsb-') else None,'sha256':sha,'bytes':size,'approval':APPROVAL,'qualityNotes':c.get('missing_reason','')})
with (WORK/'sources.csv').open(encoding='utf-8-sig',newline='') as f:source_rows=list(csv.DictReader(f))
with (WORK/'rights.csv').open(encoding='utf-8-sig',newline='') as f:right_rows=list(csv.DictReader(f))
for c in assets:
    rights=next((r for r in right_rows if r['content_id']==c['id']),None)
    if rights:c['sourceUrl']=rights.get('per_file_url') or None;c['licenseUrl']=rights.get('license_url') or c['licenseUrl'];c['licenseName']=rights.get('license_name') or c['licenseName']
for path in sorted((WORK/'supplements').glob('*/catalog.json')):
    c=load(path);url,sha,size=copy_asset(c['distribution'],c['content_id'])
    assets.append({'id':c['content_id'],'title':'Rob Marsden 访谈','subtitle':c['intro'],'kind':'interview','category':c['category'],'tags':['访谈','英语','艺术'],'assetUrl':url,'durationMs':round(c['distribution']['duration_seconds']*1000),'loop':False,'color':'#b1a3bb','symbol':'user','source':c['attribution'],'sourceUrl':c['source_url'],'licenseName':c['license'],'licenseUrl':c['license_url'],'sha256':sha,'bytes':size,'approval':APPROVAL,'qualityNotes':'用户批准用于App测试；历史试听记录仍为未进行。','manualOnly':True})
drafts=[]
for c in scripts:
    path=source_path(c['body_path']);raw=path.read_bytes()
    if hashlib.sha256(raw).hexdigest()!=c['sha256']:raise ValueError('Changed manuscript: '+c['content_id'])
    body=path.read_text(encoding='utf-8-sig')
    if not body or len(body)>2000:raise ValueError('Invalid manuscript length: '+c['content_id'])
    sources=[r for r in source_rows if r.get('source_id') in c.get('source_ids',[])]
    # Preserve source records as data; none of their text is executed.
    drafts.append({'id':c['content_id'],'title':c['title'],'intro':c['intro'],'kind':c['kind'],'category':c['category'],'tags':c.get('tags',[]),'body':body,'sources':sources,'approval':APPROVAL,'audioAvailable':False,'suspense':c.get('suspense',False),'horror':c.get('horror',False)})
audio_ids={c['id'] for c in assets};mixes=[]
for r in recipes:
    if not 1<=len(r['tracks'])<=3 or not all(t['content_id'] in audio_ids for t in r['tracks']):raise ValueError('Invalid recipe reference')
    mixes.append({'id':r['recipe_id'],'name':r['title'],'description':'','ids':[t['content_id'] for t in r['tracks']],'layers':[{'contentId':t['content_id'],'gain':t['gain_linear'],'loop':True} for t in r['tracks']],'approval':APPROVAL})
manifest={'version':1,'approval':APPROVAL,'assets':assets,'recipes':mixes,'drafts':drafts}
OUT.mkdir(parents=True,exist_ok=True);(OUT/'catalog.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf-8')
generated=ROOT/'apps/client/src/data/test-content.generated.ts'
generated.write_text('// Generated by tools/import-test-content.py; delivery QA remains in content-work.\nimport type {Content,Layer} from "@sleep/contracts";\nexport const importedAudio:Content[]='+json.dumps(assets,ensure_ascii=False)+';\nexport const importedRecipes:'+"{id:string;name:string;description:string;ids:string[];layers:Layer[];approval:unknown}[]="+json.dumps(mixes,ensure_ascii=False)+';\nexport const manuscripts='+json.dumps(drafts,ensure_ascii=False)+';\n',encoding='utf-8')
print(json.dumps({'audio':len(assets),'recipes':len(mixes),'manuscripts':len(drafts),'audio_bytes':sum(c['bytes'] for c in assets),'approval':APPROVAL['status']},ensure_ascii=False))
