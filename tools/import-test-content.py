"""Bundle the user's approved test content without changing delivery QA history."""
from pathlib import Path
from concurrent.futures import Future,ThreadPoolExecutor
import csv,hashlib,json,os,subprocess
# CONTENT_WORK points at a checkout holding the real audio when this one only has Git LFS pointers.
ROOT=Path(__file__).resolve().parents[1];WORK=Path(os.environ.get('CONTENT_WORK') or ROOT/'content-work').resolve();OUT=ROOT/'apps/client/public/content-test'
APPROVAL={'status':'user_approved_for_app_test','date':'2026-10-28','quote':'所有的新内容都直接通过审核,加入app测试','humanListeningClaimed':False,'humanFactReviewClaimed':False}
def load(path):return json.loads(path.read_text(encoding='utf-8-sig'))
def source_path(path):
    value=(WORK/path).resolve()
    if not value.is_relative_to(WORK.resolve()):raise ValueError('Invalid delivery path')
    return value
# Only a few loops ship inside the app (user, 2026-11-19: "选定几个固定的声音打包进app,其他的白噪音保留192k原格式进服务器"):
# the default mix plus one of each everyday sound, so a fresh install still plays offline. They are re-encoded to 96 kbps MP3, the
# rate the user chose after listening; LAME keeps the gapless header, so looping stays seamless. Every other loop keeps its original
# 192 kbps file and is downloaded from the server the first time it is played, like spoken content.
LOOP_BITRATE='96k'
PACKAGED_LOOPS={'nature-rain-01','nature-fire-01','asmr-pages-01','nature-ocean-01','nature-stream-01','nature-forest-01','noise-white-01','noise-pink-01','noise-brown-01'}
# Spoken content is delivered at -27 LUFS, which the user found far too quiet on a phone (2026-11-19). The app copy is brought to
# podcast loudness instead, and the player gives it SPOKEN_GAIN rather than the loop headroom (packages/playback).
SPOKEN_LOUDNESS='I=-16:TP=-1.5:LRA=11'
previous={a['id']:a for a in load(OUT/'catalog.json')['assets']} if (OUT/'catalog.json').is_file() else {}
def reusable(destination,id,sha):
    # Re-use the earlier encode only when it was made from this exact delivery file; ffmpeg versions may not encode byte-identically.
    old=previous.get(id)
    return destination.exists() and old and old.get('sourceSha256')==sha and old.get('sha256')==hashlib.sha256(destination.read_bytes()).hexdigest()
def encoded(destination,sha):
    out=destination.read_bytes()
    return '/content-test/audio/'+destination.name,hashlib.sha256(out).hexdigest(),len(out),sha
def encode_loop(original,id,sha):
    destination=OUT/'audio'/(id+'.mp3')
    if id not in PACKAGED_LOOPS:
        if not destination.exists() or hashlib.sha256(destination.read_bytes()).hexdigest()!=sha:destination.write_bytes(original.read_bytes())
        return encoded(destination,sha)
    if not reusable(destination,id,sha):
        destination.parent.mkdir(parents=True,exist_ok=True)
        subprocess.run(['ffmpeg','-v','error','-y','-i',str(original),'-map','0:a','-map_metadata','-1','-c:a','libmp3lame','-b:a',LOOP_BITRATE,'-ar','44100',str(destination)],check=True)
    return encoded(destination,sha)
def encode_spoken(original,id,sha):
    destination=OUT/'audio'/(id+'.mp3')
    if not reusable(destination,id,sha):
        # Two-pass loudnorm: measure first, so the second pass can apply one fixed gain unless the peaks need limiting.
        run=subprocess.run(['ffmpeg','-hide_banner','-nostats','-i',str(original),'-map','0:a','-af','loudnorm='+SPOKEN_LOUDNESS+':print_format=json','-f','null','-'],capture_output=True,text=True,encoding='utf-8',errors='replace',check=True)
        m=json.loads(run.stderr[run.stderr.rindex('{'):run.stderr.rindex('}')+1])
        second='loudnorm={}:measured_I={input_i}:measured_TP={input_tp}:measured_LRA={input_lra}:measured_thresh={input_thresh}:offset={target_offset}:linear=true'.format(SPOKEN_LOUDNESS,**m)
        stereo=subprocess.run(['ffprobe','-v','error','-select_streams','a:0','-show_entries','stream=channels','-of','csv=p=0',str(original)],capture_output=True,text=True,check=True).stdout.strip()=='2'
        partial=destination.with_name(destination.stem+'.part.mp3');destination.parent.mkdir(parents=True,exist_ok=True)
        subprocess.run(['ffmpeg','-v','error','-y','-i',str(original),'-map','0:a','-map_metadata','-1','-af',second+',aresample=48000','-c:a','libmp3lame','-b:a','192k' if stereo else '128k',str(partial)],check=True)
        partial.replace(destination)
    return encoded(destination,sha)
def loop_source(text,id):
    if id not in PACKAGED_LOOPS:return text
    return text.replace('MP3 192kbps encoding','MP3 96kbps encoding') if '192kbps' in text else text.rstrip()+' App copy: MP3 96 kbps.'
encodes=ThreadPoolExecutor(max_workers=4)
def copy_asset(item,id,loop=False):
    """Loops are encoded now. Spoken items return futures in place of the sha and size, filled in before the catalog is written."""
    original=source_path(item['path']);raw=original.read_bytes();sha=hashlib.sha256(raw).hexdigest()
    if sha!=item['sha256']:raise ValueError('Changed delivery asset: '+id)
    if loop:return encode_loop(original,id,sha)
    job=encodes.submit(encode_spoken,original,id,sha)
    return '/content-test/audio/'+id+'.mp3',job,job,sha
items=load(WORK/'candidates.json')['items'];recipes=load(WORK/'recipes.json')['items'];scripts=load(WORK/'scripts/index.json')
colors={'rain':'#6f9699','ocean':'#7098aa','stream':'#7ba8a5','forest':'#82a195','wind':'#849fa9','fire':'#c4a286','white':'#b4bbc1','pink':'#b19ea5','brown':'#ad9f89'}
symbols={'rain':'rain','ocean':'waves','stream':'waves','forest':'forest','wind':'forest','fire':'fire','white':'noise','pink':'noise','brown':'noise','tapping':'noise','pages':'pages','brushing':'pages','writing':'pages'}
assets=[]
for c in items:
    url,sha,size,source_sha=copy_asset(c['distribution'],c['content_id'],loop=True)
    assets.append({'id':c['content_id'],'title':c['title'],'subtitle':c['intro'],'kind':c['kind'],'category':c['category'],'tags':list(dict.fromkeys(c.get('keywords',[])+[c['category_zh']])),'assetUrl':url,'durationMs':round(c['distribution']['duration_seconds']*1000),'loop':True,'packaged':c['content_id'] in PACKAGED_LOOPS,'color':colors.get(c['category'],'#bbaf93'),'symbol':symbols[c['category']],'source':loop_source(c['attribution'],c['content_id']),'licenseName':'CC0 1.0' if c['source_id'].startswith('bsb-') else '本地制作 · 见制作记录','sourceUrl':None,'licenseUrl':'https://creativecommons.org/publicdomain/zero/1.0/' if c['source_id'].startswith('bsb-') else None,'sha256':sha,'sourceSha256':source_sha,'bytes':size,'approval':APPROVAL,'qualityNotes':c.get('missing_reason','')})
with (WORK/'sources.csv').open(encoding='utf-8-sig',newline='') as f:source_rows=list(csv.DictReader(f))
with (WORK/'rights.csv').open(encoding='utf-8-sig',newline='') as f:right_rows=list(csv.DictReader(f))
for c in assets:
    rights=next((r for r in right_rows if r['content_id']==c['id']),None)
    if rights:c['sourceUrl']=rights.get('per_file_url') or None;c['licenseUrl']=rights.get('license_url') or c['licenseUrl'];c['licenseName']=rights.get('license_name') or c['licenseName']
for path in sorted((WORK/'supplements').glob('*/catalog.json')):
    c=load(path);url,sha,size,_=copy_asset(c['distribution'],c['content_id'])
    assets.append({'id':c['content_id'],'title':'Rob Marsden 访谈','subtitle':c['intro'],'kind':'interview','category':c['category'],'tags':['访谈','英语','艺术'],'assetUrl':url,'durationMs':round(c['distribution']['duration_seconds']*1000),'loop':False,'color':'#b1a3bb','symbol':'user','source':c['attribution'].rstrip()+' App copy: loudness normalized to -16 LUFS.','sourceUrl':c['source_url'],'licenseName':c['license'],'licenseUrl':c['license_url'],'sha256':sha,'bytes':size,'approval':APPROVAL,'qualityNotes':'用户批准用于App测试；历史试听记录仍为未进行。','manualOnly':True})
# Editorial tier A sounds from the expanded library, admitted by the user on 2026-10-30 without per-item listening.
TIER_A_APPROVAL={'status':'user_approved_for_app','date':'2026-10-30','quote':'先把a类都纳入app直接使用','basis':'editorial_tier_A','humanListeningClaimed':False,'humanFactReviewClaimed':False}
TIER_A_SUBTITLES={'sound-insects-01':'夏夜田野里的虫鸣，远处偶有农机声','sound-car-01':'行驶中的车内，平稳的低频车噪','sound-ventilation-01':'稳定的通风机械底声','sound-rain-glass-01':'坐在车里，雨点打在挡风玻璃上','sound-rain-roof-01':'雨点落在车顶，均匀的敲击','sound-rain-tarp-01':'雨落进装满水的手推车，细碎的水声','sound-night-after-rain-01':'雨停后的夜晚，湿润安静的空气','sound-ocean-facing-01':'面朝大海，细碎的浪','sound-sea-waves-01':'一阵一阵起伏的海浪','sound-boat-cabin-01':'船舱前部，发动机的低沉轰鸣','sound-train-cabin-01':'列车车厢里平稳的行驶声','sound-brook-01':'细细的流水，作背景很稳定','sound-rain-roof-02':'更大一些的雨，落在车顶','sound-waves-beach-02':'远远的沙滩上，细浪一层层涌来','sound-mountain-stream-01':'山坡上的溪流，五分钟平稳流淌','sound-mountain-stream-02':'同一条溪流的另一段','sound-night-meadow-01':'夜间草地上的蟋蟀，偶有蛙声','sound-wind-indoor-01':'隔着窗户听屋外的风','sound-eurostar-tunnel-01':'隧道中行驶的列车，低沉平稳','sound-small-dam-01':'小水坝落水，持续的水声','asmr-purring-01':'猫咪趴在身边打呼噜','asmr-purring-02':'另一只猫的呼噜声','asmr-clock-01':'老式机械钟的滴答声'}
APP_CATEGORY={'insects':'forest','night':'forest','waterfall':'stream'}
HUM={'car','train','boat','ventilation'}
library=load(WORK/'beta-120/library.json')['items'];screening={s['content_id']:s for s in load(WORK/'beta-120/声音客观筛查.json')['items']}
present={c['id'] for c in assets}
for c in library:
    er=(screening.get(c['content_id']) or {}).get('editorial_review') or {}
    if c['primary_group']!='sound' or not er.get('tier','').startswith('A') or c['content_id'] in present:continue
    url,sha,size,source_sha=copy_asset(c['distribution'],c['content_id'],loop=True);category=APP_CATEGORY.get(c['category'],c['category'])
    kind='noise' if c['category'] in HUM else 'asmr' if c['subgroup']=='asmr' else 'nature'
    assets.append({'id':c['content_id'],'title':c['title'],'subtitle':TIER_A_SUBTITLES[c['content_id']],'kind':kind,'category':category,'tags':list(dict.fromkeys([c['category'],*c.get('keywords',[])])),'assetUrl':url,'durationMs':round(c['distribution']['duration_seconds']*1000),'loop':True,'packaged':c['content_id'] in PACKAGED_LOOPS,'color':colors.get(category,'#9aa3ad' if kind=='noise' else '#bbaf93'),'symbol':symbols.get(category,'noise' if kind!='nature' else 'forest'),'source':loop_source(c['source']['attribution'],c['content_id']),'sourceUrl':c['source'].get('url'),'licenseName':c['source'].get('license'),'licenseUrl':'https://creativecommons.org/publicdomain/zero/1.0/' if 'CC0' in (c['source'].get('license') or '') else None,'sha256':sha,'sourceSha256':source_sha,'bytes':size,'approval':TIER_A_APPROVAL,'qualityNotes':'编辑分级A；尚无人逐条试听。试听要点：'+er.get('note',''),**({'manualOnly':True} if c['content_id']=='asmr-clock-01' else {})})
# Finished narrations. A script changed after its audio was made stays out until it is narrated again.
SPOKEN_APPROVAL={'status':'user_approved_for_app','date':'2026-11-01','quote':'先用现有的素材发布一版','basis':'finished_narration','humanListeningClaimed':False,'humanFactReviewClaimed':False}
SPOKEN_KIND={'lecture':'knowledge','story':'fiction','journey':'fiction','poetry':'fiction','shuffle':'fiction','bulletin':'fiction','dialogue':'interview'}
SPOKEN_COLOR={'knowledge':'#b2c6ec','fiction':'#e8b8c4','interview':'#bed6de'}
# Preferences are kept per kind/category, so spoken content is filed under the few topics a listener can choose; the fine subject stays in `subject`.
SPOKEN_TOPIC={'economy':'economy','economic-history':'economy','business':'business','technology':'technology','transport':'technology','aerospace':'technology','history':'history','culture':'history','culture-history':'history','language':'history','philosophy':'history','art':'history','science':'science','astronomy':'science','biology':'science','geography':'science','health':'science','agriculture':'science'}
CLC_TOPIC={'F':'economy','T':'technology','K':'history','P':'science'}
def spoken_topic(c,kind,stimulation):
    if kind=='interview':return 'talk'
    if kind=='fiction':return 'horror' if stimulation>=3 else 'suspense' if stimulation==2 else 'daily'
    return SPOKEN_TOPIC.get(c.get('field') or c.get('category')) or SPOKEN_TOPIC.get(c['content_id'].split('-')[1]) or CLC_TOPIC[c['clc']]
spoken_index={c['content_id']:c for c in load(WORK/'lectures/index.json')}
for job in load(WORK/'lectures/配音分配.json')['items']:
    script=WORK/job['script'];id=script.stem;voices=job['voices'];label=voices if isinstance(voices,str) else '+'.join(voices.values())
    path=WORK/'lectures/audio'/id/label/'master/manifest.json'
    if not path.is_file():continue
    m=load(path);c=spoken_index[id]
    if m['segments_missing'] or m['script_sha256']!=hashlib.sha256(script.read_bytes()).hexdigest():print('Skipped, not current: '+id);continue
    url,sha,size,_=copy_asset(m['distribution'],id);kind=SPOKEN_KIND[c['kind']]
    # Stimulation 3 (怪谈) and anything the script notes mark as explicit-only are played when chosen by hand, never recommended.
    stimulation=c.get('stimulation') or 1;manual=stimulation>=3 or c.get('recommendation_policy')=='explicit_selection_only' or c.get('default_recommendation') is False
    assets.append({'id':id,'title':c['title'],'subtitle':c.get('intro') or c.get('hook_first_sentence') or '','kind':kind,'category':spoken_topic(c,kind,stimulation),'subject':c.get('field') or c.get('category') or c['kind'],'stimulation':stimulation,'tags':c.get('tags',[]),'assetUrl':url,'durationMs':round(m['duration_seconds']*1000),'loop':False,'color':SPOKEN_COLOR[kind],'symbol':'user' if kind=='interview' else 'pages','source':'AI 撰写，AI 合成语音（'+label+'，Qwen3-TTS）','sourceUrl':next(iter(c.get('source_urls') or []),None),'licenseName':'AI 生成内容','licenseUrl':None,'sha256':sha,'bytes':size,'approval':SPOKEN_APPROVAL,'qualityNotes':'未经人工试听；稿件状态 '+c['status']+'；工具标记 '+str(len(m['flagged_segments']))+' 段。',**({'manualOnly':True} if manual else {})})
drafts=[]
for c in scripts:
    path=source_path(c['body_path']);raw=path.read_bytes()
    if hashlib.sha256(raw).hexdigest()!=c['sha256']:raise ValueError('Changed manuscript: '+c['content_id'])
    body=path.read_text(encoding='utf-8-sig')
    if not body or len(body)>2000:raise ValueError('Invalid manuscript length: '+c['content_id'])
    sources=[r for r in source_rows if r.get('source_id') in c.get('source_ids',[])]
    # Preserve source records as data; none of their text is executed.
    drafts.append({'id':c['content_id'],'title':c['title'],'intro':c['intro'],'kind':c['kind'],'category':c['category'],'tags':c.get('tags',[]),'body':body,'sources':sources,'approval':APPROVAL,'audioAvailable':False,'suspense':c.get('suspense',False),'horror':c.get('horror',False)})
for c in assets:
    if isinstance(c['sha256'],Future):_,c['sha256'],c['bytes'],c['sourceSha256']=c['sha256'].result()
encodes.shutdown()
audio_ids={c['id'] for c in assets};mixes=[]
for r in recipes:
    if not 1<=len(r['tracks'])<=3 or not all(t['content_id'] in audio_ids for t in r['tracks']):raise ValueError('Invalid recipe reference')
    mixes.append({'id':r['recipe_id'],'name':r['title'],'description':'','ids':[t['content_id'] for t in r['tracks']],'layers':[{'contentId':t['content_id'],'gain':t['gain_linear'],'loop':True} for t in r['tracks']],'approval':APPROVAL})
manifest={'version':1,'approval':APPROVAL,'assets':assets,'recipes':mixes,'drafts':drafts}
OUT.mkdir(parents=True,exist_ok=True);(OUT/'catalog.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf-8')
generated=ROOT/'apps/client/src/data/test-content.generated.ts'
generated.write_text('// Generated by tools/import-test-content.py; delivery QA remains in content-work.\nimport type {Content,Layer} from "@sleep/contracts";\nexport const importedAudio:Content[]='+json.dumps(assets,ensure_ascii=False)+';\nexport const importedRecipes:'+"{id:string;name:string;description:string;ids:string[];layers:Layer[];approval:unknown}[]="+json.dumps(mixes,ensure_ascii=False)+';\nexport const manuscripts='+json.dumps(drafts,ensure_ascii=False)+';\n',encoding='utf-8')
print(json.dumps({'audio':len(assets),'recipes':len(mixes),'manuscripts':len(drafts),'audio_bytes':sum(c['bytes'] for c in assets),'approval':APPROVAL['status']},ensure_ascii=False))
