"""Audit actual app audio and the current expansion without promoting content or calling AI."""
from pathlib import Path
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
import hashlib,json,subprocess

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'.opc/stages/06/evidence'
def load(path):return json.loads(path.read_text(encoding='utf-8-sig'))
app=load(ROOT/'apps/client/public/content-test/catalog.json')
base=load(ROOT/'content-work/candidates.json')['items']
expansion_root=ROOT/'content-work/expansion-2026-10-29'
expansion=load(expansion_root/'candidates.json')['items']
legacy=load(ROOT/'apps/client/public/audio/manifest.json')['assets']
topics=load(expansion_root/'voice-topics/index.json')

def check_file(row):
    path=row['path'];result={k:v for k,v in row.items() if k!='path'}
    result['path']=path.relative_to(ROOT).as_posix();result['exists']=path.is_file()
    if not path.is_file():return result
    result['actual_bytes']=path.stat().st_size
    result['size_matches']=result['actual_bytes']==row['expected_bytes']
    result['sha256_matches']=hashlib.sha256(path.read_bytes()).hexdigest()==row['sha256']
    try:
        proc=subprocess.run(['ffprobe','-v','error','-show_entries','format=duration:stream=codec_type,codec_name','-of','json',str(path)],capture_output=True,text=True,check=True,timeout=15)
        data=json.loads(proc.stdout);result['actual_seconds']=float(data['format']['duration'])
        result['audio_stream']=any(x.get('codec_type')=='audio' for x in data.get('streams',[]))
        result['duration_matches']=abs(result['actual_seconds']-row['expected_seconds'])<.5
    except (subprocess.SubprocessError,ValueError,KeyError) as error:result['error']=type(error).__name__
    return result

rows=[]
for c in app['assets']:
    path=(ROOT/'apps/client/public'/c['assetUrl'].lstrip('/')).resolve()
    if not path.is_relative_to((ROOT/'apps/client/public').resolve()):raise ValueError('Invalid app media path')
    rows.append({'id':c['id'],'scope':'app','kind':c['kind'],'category':c.get('category'),'path':path,'expected_bytes':c['bytes'],'sha256':c['sha256'],'expected_seconds':c['durationMs']/1000})
for c in expansion:
    d=c['distribution'];path=(expansion_root/d['path']).resolve()
    if not path.is_relative_to(expansion_root.resolve()):raise ValueError('Invalid expansion path')
    rows.append({'id':c['content_id'],'scope':'expansion_not_imported','kind':c['kind'],'category':c.get('category'),'path':path,'expected_bytes':d['bytes'],'sha256':d['sha256'],'expected_seconds':d['duration_seconds']})
with ThreadPoolExecutor(max_workers=4) as workers:checks=list(workers.map(check_file,rows))
fields=['exists','size_matches','sha256_matches','audio_stream','duration_matches']
bad=[x['id'] for x in checks if not all(x.get(k) for k in fields)]
eligible=[c for c in app['assets'] if c['kind'] in ['nature','noise','asmr'] and not c.get('manualOnly') and c.get('approval',{}).get('status')=='user_approved_for_app_test' and (ROOT/'apps/client/public'/c['assetUrl'].lstrip('/')).is_file()]
eligible_ids={x['id'] for x in eligible};app_ids={x['id'] for x in app['assets']}
categories=Counter(c['kind']+'/'+c.get('category','') for c in eligible)
labels=['has_vocals','brightness','information_density','emotional_stimulation','night_intent_tags']
def missing(items):return {k:sum(x.get(k) in [None,'',[]] for x in items) for k in labels}
rights_missing=[]
for root,items in [(ROOT/'content-work',base),(expansion_root,expansion)]:
    for c in items:
        path=c.get('rights_evidence')
        if not isinstance(path,str) or not (root/path).is_file():rights_missing.append(c['content_id'])
language_by_id={x['content_id']:x.get('language') for x in base}
for path in (ROOT/'content-work/supplements').glob('*/catalog.json'):
    item=load(path);language_by_id[item['content_id']]=item.get('language')
spoken=[x for x in app['assets'] if x['kind'] in ['knowledge','fiction','interview','narration','voice']]
def language(c):return str(c.get('language') or language_by_id.get(c['id']) or '').lower()
recipes=[{'id':x['id'],'tracks':len(x['layers']),'valid_app_references':all(y['contentId'] in app_ids for y in x['layers']),'all_recommendation_eligible':all(y['contentId'] in eligible_ids for y in x['layers'])} for x in app['recipes']]
asr=[x['durationMs']/1000 for x in eligible if x['kind']=='asmr']
minutes=lambda items:round(sum(x['expected_seconds'] for x in items)/60,2)
probe=load(OUT/'recommendation-content-service-probe-20261029.json')
assert probe['provider_explicitly_disabled'] and probe['provider_calls']==0
assert probe['service_status']['availableCandidates']==len(eligible),'Service filter and audit differ'
report={
    'date':'2026-10-29 Australia/Sydney',
    'method':'Read manifests and actual application filter, SHA256/size checks and ffprobe media headers. Offline in-memory actual rule service; no DeepSeek calls, human listening, content promotion or rights judgement.',
    'app':{'imported_audio':len(app['assets']),'legacy_technical_audio':len(legacy),'registered_audio_total':len(app['assets'])+len(legacy),'imported_by_kind':dict(Counter(x['kind'] for x in app['assets'])),'recommendation_eligible_audio':len(eligible),'recommendation_categories':dict(categories),'recommendation_audio_minutes_before_looping':minutes([x for x in checks if x['id'] in eligible_ids]),'asmr_clip_seconds_range':[min(asr),max(asr)],'recipes':recipes,'readable_drafts':len(app['drafts']),'narrated_drafts':sum(x.get('audioAvailable') is True for x in app['drafts']),'chinese_spoken_audio':sum(language(x).startswith(('zh','chinese','中文')) for x in spoken),'spoken_audio_unknown_language':sum(not language(x) for x in spoken),'music_recommendation_candidates':sum(x['kind']=='music' for x in eligible),'known_english_manual_only_interview':sum(x['kind']=='interview' and x.get('manualOnly',False) and language(x).startswith(('en','english')) for x in spoken)},
    'expansion':{'audio_files':len(expansion),'by_kind':dict(Counter(x['kind'] for x in expansion)),'minutes':minutes([x for x in checks if x['scope']=='expansion_not_imported']),'already_imported':sum(x['content_id'] in app_ids for x in expansion),'metadata_ready_flags':sum(x.get('ready_for_integration') is True for x in expansion),'kinds_not_accepted_by_current_recommender':['environment','music'],'voice_topic_count':topics.get('planned_topic_count'),'voice_topics_have_audio':topics.get('audio_count')},
    'metadata':{'model_receives':['id','title','kind/category','tags','description_from_subtitle'],'app_pool_missing_rich_labels':missing(eligible),'original_base_missing_rich_labels':missing(base),'expansion_missing_rich_labels':missing(expansion),'rights_evidence_missing_for_base_or_expansion':rights_missing},
    'technical_checks':{'audio_files_checked':len(checks),'passed':not bad,'failed_ids':bad,'unique_distribution_hashes':len({x['sha256'] for x in checks}),'offline_preference_cases':len(probe['preference_cases']),'offline_preference_cases_passed':all(x['highest_preference_included'] and x['all_ids_playable'] and x['unique_categories'] for x in probe['preference_cases']),'repeat_case_overlap':probe['repeat_avoidance']['overlap'],'provider_calls':0},
    'verdict':{'sound_mix_recommendation_prototype':'enough_to_continue_internal_testing','music_and_chinese_narration_personalization':'not_ready_in_current_app','proven_ai_quality_or_sleep_effect':'not_established','live_provider_success':'not_verified; historical configured key was rejected, not retried in this audit'},
    'audio_files':checks,
}
OUT.mkdir(parents=True,exist_ok=True)
(OUT/'recommendation-content-readiness-20261029.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
print(json.dumps({k:v for k,v in report.items() if k!='audio_files'},ensure_ascii=False))
if bad:raise SystemExit(1)
