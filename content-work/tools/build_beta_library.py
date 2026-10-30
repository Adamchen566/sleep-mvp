"""Build a provenance-aware sound/music library, not an approved app catalog."""
from pathlib import Path
import json,csv,hashlib,html
from collections import Counter
from bs4 import BeautifulSoup
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'beta-120'
def read(p):return json.loads(p.read_text(encoding='utf-8'))
def write(p,x):p.parent.mkdir(parents=True,exist_ok=True);p.write_text(json.dumps(x,ensure_ascii=False,indent=2),encoding='utf-8')
def pref(prefix,path):return (prefix+'/'+path).strip('/') if path else None
def csvout(p,rows):
 with p.open('w',encoding='utf-8-sig',newline='') as f:
  w=csv.DictWriter(f,fieldnames=list(rows[0]));w.writeheader();w.writerows(rows)
def build():
 OUT.mkdir(exist_ok=True);items=[]
 rights={r['content_id']:r for r in csv.DictReader((ROOT/'rights.csv').open(encoding='utf-8-sig'))}
 batches=[('',read(ROOT/'candidates.json')['items'])]
 for batch in ['expansion-2026-10-29','beta-audio-2026-10-29','sound-supplement-2026-10-29']:
  p=ROOT/batch/'candidates.json'
  if p.exists():batches.append((batch,read(p)['items']))
 for prefix,rows in batches:
  for a in rows:
   cid=a['content_id'];noise=a['kind']=='noise';group=a.get('primary_group','sound');sub='music' if group=='music' else 'noise' if noise else 'asmr' if a['kind']=='asmr' else 'environment'
   dist=dict(a['distribution']);dist['path']=pref(prefix,dist['path']);orig=dict(a.get('original') or a.get('master'));orig['path']=pref(prefix,orig['path'])
   if not prefix:
    q=read(ROOT/a['qa_path']);tp=q['distribution']['true_peak_dbfs'];lufs=q['distribution']['integrated_lufs'];r=rights[cid];url=r['per_file_url'];author='眠屿数值制作' if noise else 'Joseph SARDIN & Axeline T.' if cid=='asmr-writing-02' else 'Joseph SARDIN';license=r['license_name'];evidence=[x for x in r['evidence_paths'].split(';') if x];qa=a['qa_path'];note=a['intro'];attribution=a['attribution'];declared=[];description=note
   else:
    q=a['qa'];tp=q['distribution_true_peak_dbfs'];lufs=q['integrated_lufs'];url=a['url'];author=a['author'];license=a['license'];evidence=[pref(prefix,a['rights_evidence'])];qa=prefix+f'/evidence/audio/{cid}.json';note=a['note'];attribution=a['attribution'];declared=[];description=note
    if group=='music':
     soup=BeautifulSoup((ROOT/evidence[0]).read_text(encoding='utf-8'),'html.parser')
     field=soup.select_one('.field-name-author-submitter');author=field.get_text(' ',strip=True).removeprefix('Author:').strip() if field else author
     field=soup.select_one('.field-name-field-art-tags');declared=[x.get_text(' ',strip=True) for x in field.select('a')] if field else []
     field=soup.select_one('.field-name-body');description=field.get_text(' ',strip=True) if field else note
     field=soup.select_one('.field-name-field-copyright-notice');notice=field.get_text(' ',strip=True) if field else ''
     attribution=f'{a.get("source_title",a["title"])} — {author}. {url}. CC0 1.0. {notice} Playback copy: gain adjustment and MP3 encoding. No endorsement implied.'
   duration=dist['duration_seconds'];short=group=='sound' and duration<60
   record=dict(content_id=cid,title=a['title'],intro=note,primary_group=group,subgroup=sub,kind=a['kind'],category=a['category'],keywords=list(dict.fromkeys([a['category'],sub]+declared)),material_status='short_raw_material' if short else 'full_recording_candidate',duration_seconds=duration,distribution=dist,original=orig,source=dict(author=author,url=url,source_id=a['source_id'],declared_tags=declared,description=description,license=license,evidence_paths=evidence,attribution=attribution,license_scope='本地无外部音源' if noise else '单作品CC0页面；允许复制、分发、改编、混音和商业用途，在许可人有权授权范围内；第三方内容待审',model_origin='local_numeric_dsp' if noise else 'unknown_not_independently_verified'),production=a['production'],qa=dict(decode=dist.get('decode','passed'),true_peak_dbfs=tp,integrated_lufs=lufs,source_fullscale_samples=orig.get('clipped_samples'),evidence_path=qa,peak_windows_seconds=a.get('audition_priority_windows_seconds',q.get('prominent_windows_seconds',[])),human_listening='not_performed'),tags=dict(classification=dict(value=[group,sub,a['category']],basis='production_parameters' if noise else 'publisher_description_plus_editorial_mapping',human_verified=False),duration=dict(value=duration,unit='seconds',basis='decoded_audio_measurement'),channels=dict(value=dist['channels'],basis='decoded_audio_measurement'),has_vocals=dict(value=False if noise else None,basis='no_external_audio_dsp' if noise else 'unknown'),language=dict(value=None,basis='unknown'),loop=dict(value=None,basis='human_audition_required',tool_candidate=a.get('loop_candidate',False)),brightness=dict(value=None,basis='unknown'),rhythm=dict(value=None,basis='unknown'),texture=dict(value=None,basis='unknown'),volume_variation=dict(value=None,basis='unknown'),information_density=dict(value=None,basis='unknown'),emotional_stimulation=dict(value=None,basis='unknown'),scene=dict(value=None,basis='unknown'),use_cases=dict(value=[],basis='human_audition_required'),mix_partners=dict(value=[],basis='not_validated')),review_status='not_reviewed',publishable=False,ready_for_integration=False)
   items.append(record)
 assert len({x['content_id'] for x in items})==len(items)
 hashes=[x['original']['sha256'] for x in items];assert len(set(hashes))==len(hashes),'Duplicate original source hash'
 for x in items:
  for f in [x['distribution'],x['original']]:
   p=ROOT/f['path'];assert p.is_file();assert hashlib.sha256(p.read_bytes()).hexdigest()==f['sha256'],p
  assert all((ROOT/p).is_file() for p in x['source']['evidence_paths']);assert (ROOT/x['qa']['evidence_path']).is_file()
 counts=Counter(x['primary_group'] for x in items)
 library=dict(schema_version=1,date='2026-10-29',path_base='content-work',scope='候选目录，非正式App目录；TTS暂缓',targets=dict(sound=60,voice=40,music=20),counts=dict(counts),items=items)
 write(OUT/'library.json',library)
 csvout(OUT/'素材总表.csv',[dict(content_id=x['content_id'],title=x['title'],primary_group=x['primary_group'],subgroup=x['subgroup'],category=x['category'],duration_seconds=round(x['duration_seconds'],3),material_status=x['material_status'],keywords=';'.join(x['keywords']),file_path=x['distribution']['path'],sha256=x['distribution']['sha256'],author=x['source']['author'],url=x['source']['url'],license=x['source']['license'],rights_evidence=';'.join(x['source']['evidence_paths']),true_peak_dbfs=x['qa']['true_peak_dbfs'],integrated_lufs=x['qa']['integrated_lufs'],review_status=x['review_status']) for x in items])
 slots=[]
 for group,target in library['targets'].items():
  selected=[x for x in items if x['primary_group']==group]
  for n in range(target):
   x=selected[n] if n<len(selected) else None
   slots.append(dict(slot_id=f'{group}-{n+1:03}',primary_group=group,content_id=x['content_id'] if x else None,status='候选，未验收' if x else '暂缓TTS与制作' if group=='voice' else '缺口',file_path=x['distribution']['path'] if x else None))
 write(OUT/'120条目标台账.json',dict(items=slots,existing_voice_reference='../supplements/interview-arts-01/README.md',note='既有英语访谈与16篇中文稿件保留在原位置；不自动填为本轮40条中文人声音频。'))
 write(OUT/'空审核记录.json',dict(schema_version=1,reviews=[]))
 (OUT/'library-data.js').write_text('window.AUDIO_LIBRARY='+json.dumps(library,ensure_ascii=False).replace('</','<\\/')+';',encoding='utf-8')
 short=[x for x in items if x['material_status']=='short_raw_material'];subs=Counter(x['subgroup'] for x in items if x['primary_group']=='sound')
 (OUT/'README.md').write_text(f'''# 内测素材审核包

2026-10-29。总目标120：声音60、人声40、音乐20。用户最新要求：暂缓TTS，先做声音与音乐。

当前真实候选：声音{counts['sound']}、音乐{counts['music']}，合计{len(items)}。均保留原件、试听版、逐项许可证据、SHA256、实际时长和工具检测。人工通过0条，可接入0条。声音内部实际为{dict(subs)}；这是候选池分布，不修改旧计划6噪音/30环境/24 ASMR的覆盖要求。长敲击、书写、刷擦等ASMR仍不足，额外环境候选不能替代该缺口。

声音中{len(short)}条不足60秒，明确列为短原料。60秒只是本包筛选长听候选的工作标记，不是新批准的产品片长标准。短原料不能由导出器直接放入长听清单。其它候选时长达标也不代表试听、循环或助眠适配合格。

## 开始审核

推荐用本地审阅工具：双击content-work/声音审阅工具.bat（说明见tools/sound_review/README.md），审核记录直接存入review-data，不依赖浏览器保存。下面是旧版“审核台.html”的说明，仅供兼容：筛选主类/细类/短原料，逐条试听。浏览器保存不等于备份，请及时“导出审核记录”；更换浏览器或地址可能读不到原保存记录。审核绑定当前MP3的SHA256，文件改变必须重审。

通过时填写审核人、结论、确认标签并逐项勾选。基础声音需听完整段和至少3次首尾循环，检查多人声/音乐/广告、突发峰值、原始失真、重复来源与听感差异，最后判断夜间适配。音乐保留完整作品，不自动认定无声乐、舒适、治疗有效或可循环。可只选单听，混音搭配及最终三轨输出仍需接入端验证。

页面里的分类来自源页描述和整理映射；响度、峰值、时长为工具测量；主观听感初始未知。推荐算法仅可使用对应证据层级；不能把发布者calm标签当用户疗效、医学诊断或已睡着信号。

## 形成待接入清单

把导出的审核记录保存到本目录，运行：

在content-work目录运行：`python tools/export_reviewed_audio.py --reviews beta-120/审核记录.json --out beta-120/审核后导出`

导出器复验文件、哈希、许可证据、工具检测及人工字段，生成app-import-ready.json、blocked.json和署名文本；不会自动写入App。正式content-work/catalog.json保持原状态。现有应用尚需主开发适配music/environment等分类，并进行实际播放器循环和三轨混音验证。

文件说明：library.json为详细目录，素材总表.csv便于人工查看，120条目标台账.json区分候选与人声暂缓位置；不把目标位置当真实音频。源文件位于上一级既有批次目录，无需复制重复存储。

音乐国风古琴/古筝、传统古典演奏、纯原声弦乐及明确Lo-fi等仍有覆盖缺口；Classical Pop不冒充传统古典音乐。部分作品有110BPM/拨弦/悲伤等源页提示，必须按实际试听筛选，不能因凑20首就自动进默认推荐。
''',encoding='utf-8')
 print(json.dumps(dict(audio=len(items),counts=dict(counts),sound_subgroups=dict(subs),short_raw=len(short),approved=0),ensure_ascii=False))
if __name__=='__main__':build()
