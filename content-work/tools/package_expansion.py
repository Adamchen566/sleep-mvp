from pathlib import Path
from collections import Counter
import json,csv,hashlib,html,re,subprocess
from bs4 import BeautifulSoup
from expand_resources import ROOT,BATCH,DATE,write_json

def csvout(path,rows):
 keys=list(dict.fromkeys(k for row in rows for k in row))
 with path.open('w',encoding='utf-8-sig',newline='') as f:
  w=csv.DictWriter(f,fieldnames=keys);w.writeheader();w.writerows(rows)
def main():
 new=json.loads((BATCH/'candidates.json').read_text(encoding='utf-8'))['items']
 topics=json.loads((BATCH/'voice-topics/index.json').read_text(encoding='utf-8'))['items']
 allitems=[]
 for a in json.loads((ROOT/'candidates.json').read_text(encoding='utf-8'))['items']:
  allitems.append(dict(content_id=a['content_id'],title=a['title'],primary_group='sound',kind=a['kind'],subgroup='noise' if a['kind']=='noise' else 'asmr' if a['kind']=='asmr' else 'environment',category=a['category'],file_path=a['distribution']['path'],duration_seconds=a['duration_seconds'],audio_available=True,status=a['status'],publishable=False,source_url='',details_path=a['qa_path'],source_basis='既有候选；原始权限见原rights.csv'))
 for s in json.loads((ROOT/'scripts/index.json').read_text(encoding='utf-8')):
  allitems.append(dict(content_id=s['content_id'],title=s['title'],primary_group='voice',kind=s['kind'],subgroup='knowledge' if s['kind']=='knowledge' else 'fiction',category=s['category'],file_path=s['body_path'],duration_seconds=None,audio_available=False,status='只有稿件，待真人复核及TTS，不计人声音频',publishable=False,source_url='',details_path=s['review_path'],source_basis='既有独立正文与事实对应表'))
 s=json.loads((ROOT/'supplements/interview-arts-01/catalog.json').read_text(encoding='utf-8'))
 allitems.append(dict(content_id=s['content_id'],title=s['title'],primary_group='voice',kind='interview',subgroup='interview',category='arts',file_path=s['distribution']['path'],duration_seconds=s['distribution']['duration_seconds'],audio_available=True,status='英语完整访谈，待人工试听；不计中文覆盖',publishable=False,source_url=s['source_url'],details_path='supplements/interview-arts-01/README.md',source_basis=s['license']))
 inventory=[];sources=[];rights=[];qa=[]
 for a in new:
  cid=a['content_id'];rel=BATCH.relative_to(ROOT).as_posix();dist=a['distribution'];orig=a['original'];q=a['qa'];file=rel+'/'+dist['path'];evidence=rel+'/'+a['rights_evidence']
  allitems.append(dict(content_id=cid,title=a['title'],primary_group=a['primary_group'],kind=a['kind'],subgroup=a.get('subgroup','music'),category=a['category'],file_path=file,duration_seconds=dist['duration_seconds'],audio_available=True,status=a['status'],publishable=False,source_url=a['url'],details_path=rel+f'/evidence/audio/{cid}.json',source_basis=a['license']))
  inventory.append(dict(content_id=cid,title=a['title'],primary_group=a['primary_group'],subgroup=a.get('subgroup','music'),category=a['category'],status=a['status'],file_path=dist['path'],source_id=a['source_id'],duration_seconds=dist['duration_seconds'],rights_status=a['rights_status'],qa_status='工具通过；待真人试听',missing_reason='未经人工试听、源录音第三方内容/广告与削波风险未完成核查；'+('短原料不计长听成品' if '短原料' in a['status'] else '实际助眠适配和循环待试听')))
  sources.append(dict(source_id=a['source_id'],content_id=cid,author=a['author'],original_title=a.get('source_title',a['title']),original_url=a['url'],download_url=a.get('download_url',a.get('download_endpoint','')),original_filename=a.get('original_filename',''),download_date=DATE,file_path=orig['path'],sha256=orig['sha256'],license_evidence=a['rights_evidence']))
  rights.append(dict(content_id=cid,source_id=a['source_id'],license='CC0 1.0 Universal',license_version='1.0',license_url=a['license_url'],app_web_playback='CC0及单作品页面许可覆盖复制/传播；第三方内容未独立排查',distribution='允许（在许可人有权授权范围内）',editing_loop_mixing='允许；本批未做循环编辑或混音',future_commercial='允许（在许可人有权授权范围内）',attribution_required='CC0不强制；依作者请求/自愿保留署名',attribution=a['attribution'],evidence_paths=a['rights_evidence']+';evidence/licenses/cc0-1.0-legalcode.html',checked_by='Codex AI逐页核对，非人工法律复核',checked_date=DATE,unresolved='作者音源/生成工具及第三方内容未独立核验；实际试听与适配未完成'))
  qa.append(dict(content_id=cid,decode=q['decode'],duration_seconds=dist['duration_seconds'],sample_peak_dbfs=dist['sample_peak_dbfs'],true_peak_dbfs=q['distribution_true_peak_dbfs'],integrated_lufs=q['integrated_lufs'],original_fullscale_samples=q['original_clipped_samples'],human_listening='not_performed',loop_listening='not_performed',reviewer='',review_date='',evidence_path=f'evidence/audio/{cid}.json',ready=False))
 csvout(BATCH/'inventory.csv',inventory);csvout(BATCH/'sources.csv',sources);csvout(BATCH/'rights.csv',rights);csvout(BATCH/'qa.csv',qa)
 write_json(ROOT/'resource-catalog-v2.json',dict(date=DATE,groups=[dict(id='sound',name='声音',subgroups=['noise','environment','asmr'],target=60),dict(id='voice',name='人声',target=40),dict(id='music',name='音乐',target=20)],items=allitems,formal_publishable_count=0,scope='资源准备目录；不是正式应用可发布目录；稿件和音频分开计数'))
 csvout(ROOT/'resource-inventory-v2.csv',allitems)
 write_plan(allitems,topics,new)
 make_page(allitems,topics)
 validate(allitems,new,topics)
 print('PACKAGED',len(new),'new audio;',len(allitems),'total entries;',sum(x['audio_available'] for x in allitems),'audio files',flush=True)

def write_plan(items,topics,new):
 count=Counter(i['primary_group'] for i in items if i['audio_available']);short=[a for a in new if '短原料' in a['status']]
 text=f'''# 内测资源准备：三大主分类\n\n日期：{DATE}。用户已要求开始准备，并将白噪音/环境音/ASMR合并为一类。\n\n主分类：**声音、人声、音乐**。声音内部保留白/粉/棕噪音、环境音、ASMR；不改动应用源码或审批，仅整理内容资源。\n\n| 主类 | 扩展目标 | 当前有真实音频的候选 | 当前状态 |\n| --- | ---: | ---: | --- |\n| 声音 | 60 | {count['sound']} | 包含6噪音、原自然音/ASMR及新环境/操作录音；短原料不算长听成品 |\n| 人声 | 40 | {count['voice']} | 只有1段英语真实访谈；另16篇中文稿件不计音频 |\n| 音乐 | 20 | {count['music']} | 10个不同作品的原件及MP3试听版，全部待人工试听 |\n\n目标120条不是已获得/已验收数量。首轮60条目标仍按声音29、人声21、音乐10推进；第一批人声音频需解决中文录制/TTS，不能拿16篇文本或14个选题冒充录音。\n\n## 本次新增\n\n取得20条不同来源文件：音乐10、环境录音8、ASMR操作录音2；保留原件、逐文件来源页与CC0证据、文件哈希、真实时长、峰值/响度检测。仅统一增益和MP3试听编码，没有变速、拼接重复、混音或制造假母版。\n\n新增音频共 {sum(a['distribution']['duration_seconds'] for a in new)/60:.1f} 分钟；均未完成真人试听，正式可发布仍为0。本批有{len(short)}条声音不足60秒，分别为：{', '.join(a['title'] for a in short)}，单列原料状态，不计长听交付。\n\n## 人声覆盖\n\n原有科技、经济、商业、历史、科普共10篇稿件，以及日常/悬疑/恐怖6篇故事。本批为天文、地理、心理学、文学、哲学、艺术、生活文化7个缺失领域，各整理2个中文选题方向及官方来源（共14个选题）。这些是研究卡，尚非完整正文或音频。\n\n| 领域 | 两个选题 | 来源取得情况 |\n| --- | --- | --- |\n'''
 for t in topics:text+=f'| {t["field_zh"]} | {"；".join(t["planned_topics"])} | {t["source_status"]} |\n'
 text+='''\n## 剩余缺口与筛选规则\n\n- 中文真实访谈仍缺。搜索中发现的播客CC署名往往仅覆盖配乐，不能扩大成整期节目许可，因此未搬运；已有英语访谈保留英语标识。\n- TTS供应商和最终音色仍未选择，不进行付费或擅自开通。可先写稿和准备事实依据，合成音频继续暂缓。\n- 音乐尚不能算覆盖全部风格：古琴、古筝、古典、明确Lo-fi及纯原声弦乐仍需适用授权的录音。当前竖琴/排箫等风格依据发布者说明，不能只凭标题认定乐器真实性或助眠适配。110BPM的Sherwood单列有节奏对照，不作默认推荐。\n- 瀑布和家用风扇这批仍是短录音，ASMR纸张操作约53秒；没有通过重复凑足数分钟。布料操作虽较长，究竟偏风声还是近景ASMR也待实际试听。长时间轻敲、书写、刷擦仍未补齐。\n- 地铁可能有刹车/广播，咖啡馆可能有可识别人声/背景音乐；公开录音上的CC0不替代第三方音轨及人格权审核，未经试听与权利核查不进正式库。\n- 有满幅样本的原件会在QA中标记；降低音量不能修复原始失真。MP3转码以兼容性试听为目的，不代表提升音质。\n- 下一批先补中文人声落地、长ASMR和缺失音乐风格；按实际试听结果筛掉不适配内容，再增加同方向第二版。\n\n所有准备材料在 `content-work/expansion-2026-10-29/`。总目录为 `resource-catalog-v2.json`，总试听入口为 `资源试听-v2.html`。原42条清单和正式catalog.json不覆盖；新目录明确保存三大主分类。\n'''
 (ROOT/'资源扩展计划与进度.md').write_text(text,encoding='utf-8');(BATCH/'README.md').write_text(text,encoding='utf-8')

def make_page(items,topics):
 e=html.escape;names={'sound':'声音','voice':'人声','music':'音乐'}
 body=['''<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>眠屿资源试听</title><style>body{max-width:1000px;margin:32px auto;padding:0 20px;font:16px/1.7 system-ui;background:#fafbf8;color:#25382e}h1,h2{line-height:1.3}button{font:inherit;padding:7px 18px;margin:5px 7px 5px 0;border:1px solid #9bad9c;background:white;border-radius:8px;cursor:pointer}button.active{background:#244d3e;color:white}.card{padding:18px 0;border-bottom:1px solid #dce3d9}audio{display:block;width:min(100%,580px);margin:12px 0}.note{background:#edf1e9;padding:14px}a{color:#215c43}small{color:#5a6b5f}details{margin:12px 0}.count{font-weight:600}main section[hidden],article[hidden]{display:none}</style><h1>眠屿 · 资源试听</h1><p>2026-10-29 · 三大主分类</p><p class="note">声音包含白噪音、环境音和ASMR。真实音频与稿件分别展示，全部仍是待审核候选。无自动播放；未做人工试听或事实复核，不表示已正式接入App。</p><nav><button class="active" data-group="sound">声音</button><button data-group="voice">人声</button><button data-group="music">音乐</button></nav><p><a href="资源扩展计划与进度.md">扩展计划与缺口</a> · <a href="resource-inventory-v2.csv">总清单</a> · <a href="expansion-2026-10-29/rights.csv">本批许可与署名</a></p><main>''']
 for group in names:
  selected=[i for i in items if i['primary_group']==group];n=sum(i['audio_available'] for i in selected)
  body.append(f'<section data-section="{group}"'+(' hidden' if group!='sound' else '')+f'><h2>{names[group]}</h2><p class="count">{n} 条真实音频候选'+(f'，另 {len(selected)-n} 篇稿件（没有录音）' if len(selected)!=n else '')+'</p>')
  if group=='sound':body.append('<label>细分类 <select id="sound-filter"><option value="all">全部声音</option><option value="noise">白/粉/棕噪音</option><option value="environment">环境音</option><option value="asmr">ASMR</option></select></label>')
  for i in selected:
   body.append(f'<article class="card" data-subgroup="{i["subgroup"]}"><h3>{e(i["title"])}</h3><small>{e(i["category"])} · {e(i["status"])}</small>')
   if i['audio_available']:body.append(f'<audio controls preload="none" src="{i["file_path"]}"></audio><small>实际 {i["duration_seconds"]/60:.2f} 分钟；未实际试听。页面播放器不承诺无缝循环。</small>')
   else:body.append(f'<p><a href="{i["file_path"]}">阅读正文（未制作音频）</a></p>')
   body.append(f'<p><a href="{i["details_path"]}">来源、检测或审核记录</a>'+(' · <a href="'+e(i['source_url'],quote=True)+'">作品原页</a>' if i['source_url'] else '')+'</p></article>')
  if group=='voice':
   body.append('<h3>新领域准备卡 · 不是已完成音频</h3>')
   for t in topics:body.append(f'<p><a href="expansion-2026-10-29/{t["topic_card_path"]}">{e(t["field_zh"])}</a>：{e("；".join(t["planned_topics"]))} · 待写稿/复核/TTS</p>')
  body.append('</section>')
 body.append('''</main><script>document.querySelectorAll('[data-group]').forEach(b=>b.onclick=()=>{document.querySelectorAll('audio').forEach(a=>a.pause());document.querySelectorAll('[data-group]').forEach(x=>x.classList.toggle('active',x===b));document.querySelectorAll('[data-section]').forEach(s=>s.hidden=s.dataset.section!==b.dataset.group);});document.getElementById('sound-filter').onchange=e=>{document.querySelectorAll('[data-section="sound"] article').forEach(a=>a.hidden=e.target.value!=='all'&&a.dataset.subgroup!==e.target.value);document.querySelectorAll('audio').forEach(a=>a.pause());};document.querySelectorAll('audio').forEach(a=>{a.volume=.3;a.onplay=()=>document.querySelectorAll('audio').forEach(b=>{if(b!==a)b.pause();});});</script></html>''')
 (ROOT/'资源试听-v2.html').write_text('\n'.join(body),encoding='utf-8')
 # Keep existing entry point useful without replacing its prior content.
 p=ROOT/'试听与审核.html';old=p.read_text(encoding='utf-8')
 if '资源试听-v2.html' not in old:p.write_text(old.replace('<h1>','<p><a href="资源试听-v2.html">打开最新三大分类资源试听（含新增音乐）</a></p><h1>',1),encoding='utf-8')
 p=ROOT/'README.md';old=p.read_text(encoding='utf-8')
 if '## 三大分类资源准备' not in old:old+='\n## 三大分类资源准备（2026-10-29）\n\n按用户最新要求，合并白噪音、环境音、ASMR为声音，与人声、音乐组成三大主类。新增20条真实音频候选及7个领域选题卡。入口：[资源试听v2](资源试听-v2.html)，进度与缺口：[资源扩展计划与进度](资源扩展计划与进度.md)。本批未接入正式应用或改动审批，TTS继续暂缓。\n';p.write_text(old,encoding='utf-8')

def validate(items,new,topics):
 issues=[];seen=set();sourcehash=[]
 for i in items:
  if i['content_id'] in seen:issues.append('duplicate ID '+i['content_id'])
  seen.add(i['content_id'])
  for k in ['file_path','details_path']:
   if not (ROOT/i[k]).is_file():issues.append('missing '+i[k])
 for i in new:
  for k in ['original','distribution']:
   p=BATCH/i[k]['path']
   if hashlib.sha256(p.read_bytes()).hexdigest()!=i[k]['sha256']:issues.append('hash mismatch '+str(p))
  sourcehash.append(i['original']['sha256'])
  if i['qa']['distribution_true_peak_dbfs']>-1:issues.append('peak '+i['content_id'])
  if not (BATCH/i['rights_evidence']).is_file():issues.append('license '+i['content_id'])
 if len(set(sourcehash))!=len(sourcehash):issues.append('duplicate new source file')
 existing=[a['original']['sha256'] for a in json.loads((ROOT/'candidates.json').read_text(encoding='utf-8'))['items'] if a['original']]
 if set(existing)&set(sourcehash):issues.append('source duplicated from earlier batch')
 soup=BeautifulSoup((ROOT/'资源试听-v2.html').read_text(encoding='utf-8'),'html.parser')
 for t in soup.find_all(['a','audio']):
  link=t.get('href') or t.get('src')
  if link and not link.startswith(('http','https','#')) and not (ROOT/link).is_file():issues.append('HTML link '+link)
 js=BATCH/'evidence/preview-script.js';js.write_text('\n'.join(t.get_text() for t in soup.find_all('script')),encoding='utf-8')
 r=subprocess.run(['node','--check',str(js)],capture_output=True,text=True)
 if r.returncode:issues.append('JS syntax '+r.stderr)
 report=dict(date=DATE,primary_groups=3,total_content_entries=len(items),audio_candidates=sum(i['audio_available'] for i in items),script_only_entries=sum(not i['audio_available'] for i in items),new_audio_candidates=len(new),new_by_group=dict(Counter(i['primary_group'] for i in new)),new_total_duration_minutes=sum(i['distribution']['duration_seconds'] for i in new)/60,topic_cards=len(topics),planned_topics=14,topic_audio_count=0,official_source_cards_retrieved=sum(t['source_status'].startswith('official_') for t in topics),max_new_true_peak_dbfs=max(i['qa']['distribution_true_peak_dbfs'] for i in new),publishable_count=0,human_listening='not_performed',human_fact_review='not_performed',browser_media_playback='not_tested',issues=issues,passed=not issues)
 write_json(BATCH/'evidence/delivery-validation.json',report)
 if issues:raise RuntimeError(issues)
 print(json.dumps(report,ensure_ascii=False,indent=2))
if __name__=='__main__':main()
