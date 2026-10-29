from pathlib import Path
import csv,json,re,math,html,hashlib
from urllib.parse import unquote
import numpy as np
from build_audio import decode,encode,info,SR
from verify_audio import measure
ROOT=Path(__file__).resolve().parents[1]
DATE='2026-10-28'
CAT_ZH=dict(rain='雨声',ocean='海浪',stream='溪流',forest='森林',wind='风声',fire='篝火',white='白噪音',pink='粉噪音',brown='棕噪音',tapping='轻敲',pages='翻页',brushing='刷擦',writing='书写',technology='科技',economy='经济',business='商业',history='历史',science='科普',daily='日常',suspense='悬疑',horror='恐怖')

def jwrite(path,obj): (ROOT/path).write_text(json.dumps(obj,ensure_ascii=False,indent=2),encoding='utf-8')
def cwrite(path,rows):
    cols=list(dict.fromkeys(k for row in rows for k in row))
    with (ROOT/path).open('w',encoding='utf-8-sig',newline='') as f:
        w=csv.DictWriter(f,fieldnames=cols);w.writeheader();w.writerows(rows)
def md(path,text): (ROOT/path).write_text(text.strip()+'\n',encoding='utf-8')
def source_cards():
    path=ROOT/'evidence/research/index.json';rows=json.loads(path.read_text(encoding='utf-8'))
    cards={
      'idp-sutra':('通过联网阅读工具已读取官方全文；直接本地HTTP下载返回错误，以下为本次中文摘要，不是原网页快照。','英国图书馆/IDP介绍的金刚经印本有868年5月11日纪年；王玠为其父母发愿制作，七张纸经雕版印刷后拼成长约5米的卷轴。官方使用最早有纪年的完整印刷书籍这一有限定表述，也承认更早印刷材料。藏经洞有多种文书，不能把所有内容都当成宗教经典。定位：官方页面 The Diamond Sutra、frontispiece、Colophon、How and why was it made 段。'),
      'idp-object':('通过联网检索工具取得官方馆藏条目；本地HTTP不可用。下列是检索可读条目的摘要，不是原件鉴定。','馆藏号Or.8210/P.2；题名Printed copy of the Vajracchedikaprajnaparamitasutra (Diamond Sutra)；Date 868；woodblock print, ink on paper；馆藏机构British Library；目录尺寸height 27.6cm, width 499.5cm；Find site Dunhuang Mogao。'),
      'noaa-tides':('已通过联网阅读工具读取官方全文；本地HTTP返回错误。保存本次中文研究摘要，非原HTML。','NOAA教程What Causes Tides说明月球和太阳引力及距离对潮汐作用的重要性；月球对地球潮汐的作用大于太阳。稿件未使用页面中具体质量倍数等数字，也未把潮汐完全解释成近月海水被单独拉起。引力差异的表述须人工科学复核。'),
      'noaa-cycles':('已通过联网阅读工具读取官方全文；本地HTTP返回错误。保存本次中文研究摘要，非原HTML。','NOAA教程Types and Causes of Tidal Cycles说明大陆与海盆使潮汐形成复杂的地区性模式，介绍全日潮、半日潮和混合半日潮。并非所有海岸都在一个潮汐日内有两次等高的高潮和低潮。'),
      'noaa-spring':('已通过联网阅读工具读取官方全文；本地HTTP返回错误。保存本次中文研究摘要，非原HTML。','NOAA教程Tidal Variations说明新月/满月附近日月地接近成一直线时潮差通常较大；约一周后相对位置接近直角时潮差较小；不能凭此取代某海岸的实际潮汐预报。'),
    }
    for row in rows:
        if row['source_id'] in cards:
            how,summary=cards[row['source_id']]
            rel=f'evidence/research/{row["source_id"]}.source-card.md'
            md(rel,f'# {row["title"]}\n\n来源：{row["url"]}\n\n记录日期：{DATE} Australia/Sydney\n\n{how}\n\n{summary}\n\n人工事实复核：未进行。仅作为本次新撰稿的事实依据，不提供原文/图片/音频的再分发许可。')
            row.update(status='official_web_read_local_summary_not_human_factchecked',evidence_path=rel,evidence_type='research_summary_not_page_snapshot')
    jwrite('evidence/research/index.json',rows)
    return rows

def main():
    refs=source_cards()
    audio=json.loads((ROOT/'evidence/audio/processed.json').read_text(encoding='utf-8'))
    scripts=json.loads((ROOT/'scripts/index.json').read_text(encoding='utf-8'))
    qa_data={r['content_id']:r for r in json.loads((ROOT/'evidence/audio/qa-summary.json').read_text(encoding='utf-8'))}
    inventory=[];rights=[];qas=[];sources=[];candidates=[]
    script_refs={}
    for s in scripts:
        for sid in s['source_ids']:script_refs.setdefault(sid,[]).append(s['content_id'])
    for row in refs:
        sources.append(dict(source_id=row['source_id'],content_ids=';'.join(script_refs.get(row['source_id'],[])),title=row['title'],author=row['publisher'],original_url=row['url'],download_date=DATE,original_filename='',file_path=row['evidence_path'],sha256=hashlib.sha256((ROOT/row['evidence_path']).read_bytes()).hexdigest() if row['evidence_path'] else '',source_role='知识依据/输出条件参考；不授权搬运原文',verification_status=row['status'],notes=row.get('error','')))
    for a in audio:
        cid=a['content_id']; q=qa_data[cid];kind=a['kind'];noise=kind=='noise';short=kind=='asmr'
        dist=a['distribution_info'];master=a['master_info']
        sid=a['source_id'];evidence=f'evidence/audio/{cid}.json'
        missing='尚无人实际试听；' + ('短原料，需更长录制/多动作素材与独立听感差异确认；' if short else '') + ('两版声像差异待耳机试听；' if noise else '无人声/广告/雷声等内容待试听核实；') + '应用内循环与最终混音待验证'
        if not noise:
            header=a.get('content_disposition','')
            m=re.search(r"filename\*=UTF-8''([^;]+)",header)
            fname=unquote(m[1]) if m else header
            a['publisher_original_filename']=fname
            sources.append(dict(source_id=sid,content_ids=cid,title=a['source_title'],author=a['author'],original_url=a['url'],download_date=DATE,original_filename=fname,file_path=a['original_path'],sha256=a['sha256'],source_role='原始录音；本地文件仅重命名，原字节保留',verification_status='单文件CC0及发布者用途说明已AI核对，未作法律担保',notes=a['note']))
            attribution=f'Additional sounds: {a["author"]} - BigSoundBank.com. "{a["source_title"]}" — {a["url"]}. Modified for Mianyu: filtering, transient control, loop treatment, gain and MP3 encoding.'
            lic=dict(content_id=cid,source_id=sid,license_name='CC0 1.0 Universal',license_version='1.0',license_url='https://creativecommons.org/publicdomain/zero/1.0/',publisher_terms_url='https://bigsoundbank.com/licenses.html',per_file_url=a['url'],evidence_paths=f'evidence/licenses/{sid}.html;evidence/licenses/{sid}.txt;evidence/licenses/bigsoundbank-license.txt;evidence/licenses/cc0-1.0-legalcode.txt',app_web_playback='发布者明示允许',redistribution='允许',trim_loop='允许',mix='允许',commercial_future='允许',attribution_required='否；保留自愿署名',attribution_text=attribution,checked_by='Codex AI逐文件核对，非人工法律审核',checked_date=DATE,rights_status='verified_publisher_cc0_scope',third_party_review='尚未试听排除第三方音乐、人声、广告；CC0不担保全部其他权利',original_path=a['original_path'],original_sha256=a['sha256'],modified_master=master['path'],modification_record=evidence)
        else:
            attribution='眠屿内容工作区数值合成；无外部录音输入。'
            lic=dict(content_id=cid,source_id=sid,license_name='项目本地数值制作；不另作第三方素材授权声明',license_version='',license_url='',publisher_terms_url='',per_file_url='',evidence_paths=f'tools/build_audio.py;evidence/audio/{cid}.json;evidence/audio/production-environment.json',app_web_playback='本地合成，无外部音频授权条件',redistribution='同上',trim_loop='同上',mix='同上',commercial_future='同上',attribution_required='无外部作者条件',attribution_text=attribution,checked_by='Codex / Python / NumPy / FFmpeg',checked_date=DATE,rights_status='local_numeric_generation_no_external_audio',third_party_review='无生成音频模型、第三方音源、TTS或采样输入；项目最终审核待完成',original_path='',original_sha256='',modified_master=master['path'],modification_record=evidence)
        rights.append(lic);jwrite(f'evidence/licenses/{cid}-rights.json',lic)
        inv=dict(content_id=cid,title=a['title'],kind=kind,category=a['category'],category_zh=CAT_ZH[a['category']],status='短原料已处理待补制' if short else '已制作待人工试听',file_path=dist['path'],source_id=sid,rights_status=lic['rights_status'],qa_status='工具检测通过；人工试听未做' if q['tool_pass'] else '工具检测失败',missing_reason=missing)
        inventory.append(inv)
        candidate=dict(content_id=cid,title=a['title'],intro=a['note'],kind=kind,category=a['category'],category_zh=CAT_ZH[a['category']],keywords=[CAT_ZH[a['category']]],status=inv['status'],ready_for_integration=False,publishable=False,source_id=sid,rights_status=lic['rights_status'],rights_evidence=f'evidence/licenses/{cid}-rights.json',attribution=attribution,duration_seconds=dist['duration_seconds'],loop_candidate=True,loop_verified_by_human=False,has_vocals=False if noise else None,language=None,voice=None,speech_rate=None,texture='连续' if noise or kind=='nature' else '间歇',brightness={'white':'偏明亮','pink':'中间','brown':'偏低沉'}.get(a['category']),rhythm=None,volume_variation='未知，待试听',subjective_label_basis='噪音频谱参数/发布者描述；不是听感验收',information_density=None,plot_intensity=None,emotional_stimulation=None,suspense=False,horror=False,use_modes=['solo','mix'],mix_max_tracks=3,recommended_partners=[],night_intent_tags=[],original=a.get('original_info'),master=master,distribution=dist,production=a['production'],qa_path=f'evidence/audio/{cid}-qa.json',audition_priority_windows_seconds=master['prominent_windows_seconds'],missing_reason=missing)
        if noise:candidate.update(noise_psd_slope=a['noise_psd_slope'],channel_correlation=a['channel_correlation'])
        candidates.append(candidate)
        qas.append(dict(content_id=cid,asset_type='audio',decode='通过',duration_seconds=dist['duration_seconds'],sample_peak_dbfs=dist['sample_peak_dbfs'],true_peak_dbfs=q['distribution']['true_peak_dbfs'],integrated_lufs=q['distribution']['integrated_lufs'],clipping='无满幅样本',loop_tool_status='边界步进未超过文件内部高分位阈值' if q['loop_tool_check']['not_outlying'] else '边界步进异常待查',loop_listening='尚未检查',human_listening='未进行',transient_review='有自动提示时间点；未人工试听',human_reviewer='',review_date='',human_factcheck='不适用',evidence_path=f'evidence/audio/{cid}-qa.json',result='通过工具检查，未验收；'+missing))
    sources.append(dict(source_id='local-dsp',content_ids=';'.join(x['content_id'] for x in audio if x['kind']=='noise'),title='20Hz—20kHz带限高斯噪声：三种PSD，各双单声道/独立立体声',author='眠屿内容工作区 / Codex 数值合成',original_url='',download_date='',original_filename='',file_path='tools/build_audio.py',sha256=hashlib.sha256((ROOT/'tools/build_audio.py').read_bytes()).hexdigest(),source_role='制作方法；输出文件见逐条QA',verification_status='实际生成、频谱斜率检测完成，听感区别未确认',notes='仅换种子不作为差异；本批差异为通道相干性，保持同类频谱'))
    for s in scripts:
        cid=s['content_id']; knowledge=s['kind']=='knowledge'
        missing='待真人事实复核；TTS供应商、音色及音频未制作' if knowledge else '待人工编辑审核；TTS供应商、音色及音频未制作'
        inventory.append(dict(content_id=cid,title=s['title'],kind=s['kind'],category=s['category'],category_zh=CAT_ZH[s['category']],status='稿件完成待复核，非音频成品',file_path=s['body_path'],source_id=';'.join(s['source_ids']) or 'local-fiction-draft',rights_status='AI新撰稿，未复制来源正文；输出条件已留档',qa_status='长度通过；人工复核未做',missing_reason=missing))
        rights.append(dict(content_id=cid,source_id=';'.join(s['source_ids']) or 'local-fiction-draft',license_name='本次AI新撰稿；引用来源仅用于事实依据',license_version='',license_url='https://openai.com/policies/terms-of-use/',publisher_terms_url='',per_file_url='',evidence_paths='evidence/research/openai-output.txt;'+s['review_path'],app_web_playback='文本可供后续合成候选；最终输出使用条件需结合账户适用协议',redistribution='未复制外部正文；待项目审核',trim_loop='文本编辑可在本地进行；未制作音频',mix='未制作音频',commercial_future='输出条件已存；不承诺AI输出独占或版权成立',attribution_required='外部事实来源随审核表保留；非原文转载',attribution_text='眠屿内容工作区新撰稿（AI辅助）；'+('知识稿来源见审核表' if knowledge else '明确标注虚构'),checked_by='Codex AI',checked_date=DATE,rights_status='original_ai_draft_awaiting_project_review',third_party_review='人工事实/编辑审阅待完成；后续TTS许可另查',original_path=s['body_path'],original_sha256=s['sha256'],modified_master='',modification_record=s['review_path']))
        qas.append(dict(content_id=cid,asset_type='script',decode='UTF-8文本可读',duration_seconds='',sample_peak_dbfs='',true_peak_dbfs='',integrated_lufs='',clipping='不适用',loop_tool_status='不适用',loop_listening='未制作音频',human_listening='未进行',transient_review='未制作音频',human_reviewer='',review_date='',human_factcheck='待人工事实复核' if knowledge else '不适用；待人工编辑审核',evidence_path=s['review_path'],result=f'Unicode码点{s["unicode_codepoints"]}≤2000；{missing}'))
    sources.append(dict(source_id='local-fiction-draft',content_ids=';'.join(s['content_id'] for s in scripts if s['kind']=='fiction'),title='六篇新撰虚构故事',author='眠屿内容工作区 / Codex',original_url='',download_date='',original_filename='',file_path='scripts/index.json',sha256='',source_role='本次原创场景与人物，无外部故事/真人音色输入',verification_status='待人工编辑审核',notes='使用条件参考openai-output；TTS未调用'))
    cwrite('inventory.csv',inventory);cwrite('rights.csv',rights);cwrite('sources.csv',sources);cwrite('qa.csv',qas)
    jwrite('candidates.json',dict(schema_version='1.0',date=DATE,scope='全部真实候选音频；不是已验收目录',items=candidates))
    jwrite('catalog.json',dict(schema_version='1.0',date=DATE,items=[],count=0,reason='未完成人工试听、知识人工事实复核及最终接入端验证；不把候选误标为可发布。候选音频见candidates.json，文本见scripts/index.json。'))
    recipes=make_recipes(candidates)
    make_preview(candidates,scripts,recipes)
    make_docs(audio,scripts,recipes,inventory,refs)
    print('PACKAGED',len(inventory),len(audio),len(scripts),len(recipes),flush=True)

def make_recipes(candidates):
    byid={a['content_id']:a for a in candidates}
    definitions=[('recipe-rain-reading','雨夜读书','nature-rain-01','asmr-pages-01'),('recipe-ocean-rest','海边放空','nature-ocean-01','noise-pink-01'),('recipe-forest-stream','林间溪流','nature-forest-02','nature-stream-01'),('recipe-fire-writing','炉边书写','nature-fire-02','asmr-writing-01'),('recipe-soft-brushing','刷擦与低噪','asmr-brushing-01','noise-brown-01'),('recipe-tapping-wind','轻敲与风','nature-wind-01','asmr-tapping-01')]
    (ROOT/'assets/previews').mkdir(exist_ok=True)
    result=[]
    for rid,title,aid,bid in definitions:
        tracks=[];ys=[]
        for i,cid in enumerate([aid,bid]):
            a=byid[cid];rms=a['distribution']['rms_dbfs'];target=-32 if i==0 else -38
            gain=round(min(.8,10**((target-rms)/20)),4)
            tracks.append(dict(content_id=cid,gain_linear=gain,gain_db=round(20*math.log10(gain),3),initial_volume_basis='机器按RMS配平初稿，第一轨目标-32dBFS RMS，第二轨-38；单轨增益上限0.8；尚未试听调音',target_rms_dbfs=target,predicted_rms_dbfs=round(rms+20*math.log10(gain),2),file_path=a['distribution']['path']))
            ys.append(decode(ROOT/a['distribution']['path'])*gain)
            a['recommended_partners'].append(bid if cid==aid else aid)
        n=min(60*SR,*[len(y) for y in ys]); mix=ys[0][:n]+ys[1][:n]
        p=ROOT/f'assets/previews/{rid}.mp3';encode(mix,p,'libmp3lame'); pi=info(p)
        loud=measure(p,ROOT/f'evidence/audio/{rid}-loudness.log')
        row=dict(recipe_id=rid,title=title,tracks=tracks,max_tracks=3,editable=True,ready_for_integration=False,status='数值配平并生成真实预览；待人工试听调整',preview=pi,preview_loudness=loud,preview_note='取两条真实分发音频从起点开始的共同长度（最多60秒），不重复短ASMR凑时长；页面可分别播放/调音。预览混音不计独立内容。',listening_notes='未实际试听。须核对主次、舒适度、近景瞬态、循环衔接。刷擦配方在听前不保证柔和。',third_track_test='未在应用内验证；最终接入端完成')
        jwrite(f'evidence/audio/{rid}.json',row);result.append(row)
    jwrite('recipes.json',dict(schema_version='1.0',date=DATE,items=result,approval='draft_requires_listening',recipe_count=6))
    jwrite('candidates.json',dict(schema_version='1.0',date=DATE,scope='全部真实候选音频；不是已验收目录',items=candidates))
    return result

def make_preview(audio,scripts,recipes):
    esc=html.escape
    head='''<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>眠屿 · 首批内容试听与审核</title><style>body{max-width:980px;margin:32px auto;padding:0 20px;font:16px/1.75 system-ui,sans-serif;color:#23352e;background:#fafbf8}h1,h2{line-height:1.3}section{border-top:1px solid #ccd5cb;padding:20px 0}article{padding:16px 0;border-bottom:1px solid #e2e7df}audio{display:block;width:min(100%,560px);margin:12px 0}button,select,input{font:inherit}button{padding:5px 12px;margin-right:8px}a{color:#236848}small{display:block;color:#53655c}code{font-size:.85em}label{display:inline-block;margin-right:12px}input[type=range]{width:130px}.note{padding:14px;background:#eef2e9}.warn{color:#8a4d23}table{border-collapse:collapse;width:100%}td,th{text-align:left;padding:6px;border-bottom:1px solid #ddd}</style><h1>眠屿 · 首批内容</h1><p>2026-10-28 · 免费资源研究与本地制作</p><p class="note">26条音频候选、6套配方初稿、16篇稿件。所有音频均未完成人工试听；知识稿未完成人工事实复核。正式可发布目录当前为0条。短ASMR为原料，不按长听成品计数。无自动播放。</p><p><a href="#sounds">基础声音</a> · <a href="#recipes">配方</a> · <a href="#scripts">稿件</a> · <a href="README.md">交付说明</a> · <a href="gaps.md">缺口</a> · <a href="inventory.csv">总清单</a></p>'''
    parts=[head,'<section id="sounds"><h2>基础声音 · 26条可试听候选</h2><p>播放时可勾选循环，至少听完整首尾衔接三次。原件、母版和分发版分开保存。先从较低音量开始。</p>']
    for a in audio:
        cid=a['content_id'];dist=a['distribution'];master=a['master']
        parts.append(f'<article><h3>{esc(a["title"])} <small>{esc(CAT_ZH[a["category"]])} · {dist["duration_seconds"]:.2f}秒 · {esc(a["status"])}</small></h3><p>{esc(a["intro"])}</p><audio id="{cid}" controls preload="none" src="{dist["path"]}"></audio><label><input type="checkbox" onchange="document.getElementById(\'{cid}\').loop=this.checked">循环</label><label>播放音量<input type="range" min="0" max="1" step=".01" value=".3" oninput="document.getElementById(\'{cid}\').volume=this.value"></label><small><code>{cid}</code> · 峰值 {dist["sample_peak_dbfs"]:.2f}dBFS · RMS {dist["rms_dbfs"]:.2f}dBFS</small><small>优先试听时间点（自动能量提示，非已确认异常）：{esc(", ".join(str(round(t,1))+"秒" for t in a["audition_priority_windows_seconds"]))}</small><p><a href="{master["path"]}">WAV母版</a> · <a href="{a["rights_evidence"]}">权限记录</a> · <a href="{a["qa_path"]}">检测记录</a></p><small class="warn">{esc(a["missing_reason"])}</small></article>')
    parts.append('</section><section id="recipes"><h2>6套可调配方初稿</h2><p>已生成预览，音量来自数值配平，尚未真人调音。短预览不循环拼长。编辑试听支持增加至最多3轨；浏览器同步和循环表现仍需应用端验证。</p>')
    opts=''.join(f'<option value="{a["distribution"]["path"]}">{esc(a["title"])}</option>' for a in audio)
    for r in recipes:
        rid=r['recipe_id'];conf=esc(json.dumps(r['tracks'],ensure_ascii=False),quote=True)
        parts.append(f'<article id="{rid}" data-tracks="{conf}"><h3>{esc(r["title"])}</h3><p>{esc(r["status"])}</p><audio controls preload="none" src="{r["preview"]["path"]}"></audio><small>固定预览 {r["preview"]["duration_seconds"]:.2f}秒；峰值 {r["preview"]["sample_peak_dbfs"]:.2f}dBFS。以下为独立轨道编辑试听。</small><div class="layers"></div><select aria-label="选择第三轨">{opts}</select><button type="button" onclick="addThird(\'{rid}\')">增加第三轨</button><button type="button" onclick="playMix(\'{rid}\')">播放轨道</button><button type="button" onclick="stopMix(\'{rid}\')">停止</button><small class="warn">未实际试听；配方参考真实内容ID，各轨可调，未作舒适度验收。</small></article>')
    parts.append('</section><section id="scripts"><h2>稿件 · 10篇知识 + 6篇虚构</h2><p>正文独立保存，来源及审核信息不进入朗读正文。所有稿件尚无TTS音频，时长须选定音色后实测。</p>')
    for s in scripts:
        parts.append(f'<article><h3>{esc(s["title"])}</h3><p>{esc(s["intro"])}</p><small>{esc(CAT_ZH[s["category"]])} · {s["unicode_codepoints"]} Unicode码点 · {esc(s["human_review_result"])}</small><p><a href="{s["body_path"]}">阅读正文</a> · <a href="{s["review_path"]}">来源与审核表</a></p><small class="warn">{esc(s["risk"])}</small></article>')
    parts.append('''</section><script>
const mixers={};
function layer(root,path,label,gain){const d=document.createElement('div');const a=document.createElement('audio');a.src=path;a.preload='none';a.loop=true;a.volume=gain;const name=document.createElement('span');name.textContent=label+' ';const v=document.createElement('input');v.type='range';v.min=0;v.max=.8;v.step=.01;v.value=gain;v.setAttribute('aria-label',label+' 音量');v.oninput=()=>{a.volume=Number(v.value)};d.append(name,v,a);root.querySelector('.layers').append(d);return a;}
document.querySelectorAll('article[data-tracks]').forEach(root=>{mixers[root.id]=JSON.parse(root.dataset.tracks).map(t=>layer(root,t.file_path,t.content_id,t.gain_linear));});
function stopAll(){document.querySelectorAll('audio').forEach(a=>a.pause());}
async function playMix(id){stopAll();try{await Promise.all(mixers[id].map(a=>a.play()));}catch(e){stopMix(id);alert('播放失败，请使用单轨播放器，或通过本地HTTP服务打开此目录。');}}
function stopMix(id){mixers[id].forEach(a=>{a.pause();a.currentTime=0;});}
function addThird(id){if(mixers[id].length>=3){alert('最多三轨。');return;}const root=document.getElementById(id);const s=root.querySelector('select');mixers[id].push(layer(root,s.value,s.selectedOptions[0].textContent,.2));}
document.querySelectorAll('#sounds audio').forEach(a=>{a.volume=.3;});
document.querySelectorAll('audio[controls]').forEach(a=>a.addEventListener('play',()=>{document.querySelectorAll('audio').forEach(b=>{if(b!==a)b.pause();});}));
</script></html>''')
    (ROOT/'试听与审核.html').write_text('\n'.join(parts),encoding='utf-8')

def make_docs(audio,scripts,recipes,inventory,refs):
    total=sum(p.stat().st_size for p in ROOT.rglob('*') if p.is_file())
    md('README.md',f'''# 眠屿首批内容交付

日期：{DATE}（Australia/Sydney）。交付范围为内容工作区，未修改应用代码、数据库、原有音频或OPC审批。没有付费、注册、联系作者或公开发布；未选择TTS供应商。

## 先打开

- `试听与审核.html`：26条单轨、6套真实混合预览及可分别调音的2—3轨候选试听、16篇稿件入口。可在浏览器直接打开；某些预览器会把HTML显示为代码，请用系统浏览器打开。
- `inventory.csv`：42个目标条目，21类各2条，数量表示目标有相应文件，不表示已验收。
- `gaps.md`：未完成项、排除原因、审核顺序。

## 真实完成情况

| 交付 | 数量 | 状态 |
| --- | ---: | --- |
| 免费外部自然音原始WAV | 12 | 已下载，每文件CC0及用途说明留档，未人工试听 |
| 免费外部ASMR原始WAV | 8 | 已下载，7.6—32.6秒短动作原料；不能称为合格长期循环成品 |
| 本地白/粉/棕噪音候选 | 6 | 三类各双单声道/独立立体声，120秒，参数/频谱检查可追溯，区别待试听 |
| 处理母版 + MP3候选 | 26 + 26 | 真实存在、可解码、实际时长/字节/SHA256/峰值已检测 |
| 组合配方 + 预览 | 6 + 6 | 引用真实ID，可调参数是数值配平初稿，尚未真人调音 |
| 知识稿 | 10 | 科技/经济/商业/历史/科普各2篇，独立正文与事实对应表，全部待人工事实复核 |
| 虚构故事稿 | 6 | 日常/悬疑/恐怖各2篇，明确虚构，待人工编辑审核 |
| 人声音频 | 0 | TTS暂缓；稿件不能算音频完成 |
| 正式可发布/可接入条目 | 0 | `catalog.json`保留空列表；避免把没有试听/复核的候选误当成品 |

本批处理音频合计 {sum(a['distribution_info']['duration_seconds'] for a in audio)/60:.1f} 分钟（各候选只计一次；不含配方预览）；不是30分钟音频逐条凑长。工作区约{total/1024/1024:.1f} MiB，完整字节统计见最终 `evidence/delivery-validation.json`。

## 文件说明

`candidates.json`保留26条候选的结构化元数据；`scripts/index.json`保留16篇稿件及长度/审核状态；`catalog.json`只收最终可接入内容，当前为空。`recipes.json`中的ID指向真实候选，所有ready标识均为false，不能直接导入正式共享库。

`sources.csv`记录原作品、作者、发布者原文件名、下载日及事实来源。`rights.csv`分别列出播放/分发/修改/混合/商业用途、署名及证据路径。原音频来自发布者正常匿名下载流程，等待其5秒倒计时后下载WAV；未使用预览音频冒充原件。发布者原文件名保留在来源表和逐条证据，本地统一改名，不改变原始字节。

`qa.csv`列出26条声音及16篇稿件检查状态。`evidence/audio/`保存逐条工具结果、FFmpeg响度日志、峰值时间提示及6套预览检测。`evidence/licenses/`保存每条录音原始HTML、可读文本、CC0与发布者条款、文件对应索引。`evidence/research/`保存知识来源；部分站点无法本地下载HTML，但联网工具能读取，保存的是明确注明性质的中文研究摘要，不能称作原网页快照。

## 本批音频方案（执行建议，非已批准标准）

保留原WAV；母版为48kHz/双声道/PCM24 WAV；试听分发为48kHz/192kbps MP3，兼顾体积与常见浏览器/安卓兼容性。实际兼容、无缝循环由接入端再测。MP3解码器对延迟/填充的处理不同，母版可用于后续更换格式。

自然音优先保留原时长。若源长于240秒，则保留第10—190秒作为180秒候选，原件仍完整保存；首尾使用2秒余弦平方常和交叉衔接并旋转。ASMR保留短原料原时长，只处理40毫秒首尾，不靠重复凑长。外部录音做35Hz高通、12kHz低通、轻压缩与T*tanh(x/T)软限制（T=输入RMS的6倍），再将母版样本峰值控制到-12dBFS。软限制会改变瞬态/产生谐波，必须试听失真与自然程度。

噪音采用NumPy周期傅里叶高斯合成，带宽20Hz—20kHz，PSD分别约为0/−10/−20 dB每十倍频率；两版区别为左右通道相干性，不靠更换种子宣称差异。频谱验证只代表信号性质，不能代替有价值差异和舒适度确认。

三轨混音应限制增益并保留最终限幅/峰值检查。当前文件在工具检测中均低于-1dBFS；预览也实际生成并检测。不能由此推出加入第三轨后在应用里一定达标；各轨需要在实际播放器中验证。

## 接收顺序

1. 从自然音与噪音候选试听：完整听取、至少连续循环3次、检查自动提示时点、无人声/音乐/广告/突发雷声、失真、明显重复。记录真人、日期、结论。
2. 同分类两版做盲听或交替比较；轻敲两版及噪音声像差异尤其不能提前算合格。
3. ASMR先补充足够变化的长录音/多动作原料；火炉与露天篝火分类归属、雨伞雨声约29秒的重复感一并确认。
4. 真人核查10篇知识稿的事实表；阅读6篇虚构稿，尤其悬疑/恐怖仅手选或明确偏好推荐。
5. 在选定TTS后实测正常语速和音色下的时长，不通过拉长静音补到5分钟；再完成应用内单轨/3轨峰值、循环与兼容检查。

这批交付可供主开发会话进行素材试听和导入方案审查；不能把它作为OPC阶段审批或整款App完成的证据。
''')
    md('gaps.md','''# 缺口与待复核

## 尚不能完成的验收

- **26条声音全部无人实际试听。** 本代理未真正听到文件，未填写“已人工试听”“舒适合格”。工具通过只表示解码、数值与文件检查通过。
- **8条ASMR是短原料。** 翻页、刷擦和轻敲多数不足30秒，写作亦最长约33秒。没有用几秒动作反复拼出长轨；需项目自行长录或继续寻找明确许可且足够变化的长素材。两条轻敲均来自“impatient finger tapping”，不保证节奏舒缓或第二版有价值，正式验收数量为0。
- **自然音需听感筛选。** 伞下雨约29秒，枝火约36秒，炉火约43秒；长听重复感仍可能明显。森林鸟鸣、虫鸣、篝火爆裂、雷声/交通/人声及软限制失真需要重点检查。火炉候选能否作为篝火第二条需用户/主开发按目录确认，不能自动替换分类。溪流、森林同类两版的独立听感差异未证实。
- **6条噪音为带限候选。** 20Hz—20kHz范围保留相应白/粉/棕谱性质。双单声道与独立立体声在耳机可能有空间区别，手机单扬声器上未必明显；必须听感确认才可计为合格第二版。
- **6套配方未人工调音。** 参数根据真实文件RMS配平，6个预览已存在并检测，但主次、材质相容、舒适度、循环与第三轨均未实际听验。
- **10篇知识稿全部待真人事实复核。** 姓名、年代、解释性因果、比喻与来源范围逐项查；来源充分不等于审核完成。部分官方页面仅通过联网阅读工具访问，落地为中文来源卡，原HTML抓取失败记录保留；复核者可按链接重开。
- **6篇虚构稿待真人编辑审核。** 限制超自然/悬疑内容的默认推荐；恐怖稿不作未知偏好用户通用首推。
- **人声音频0条，TTS暂缓。** 未选择或开通供应商、未付费、未克隆声音、未使用官网样音。8种候选音色尚未筛选，本批不擅自定型。正文虽≤2000码点，实际5—10分钟仍待正常语速实测，估算不能冒充音频时长。
- **正式可接入0条。** `catalog.json`为空；候选文件在 `candidates.json`。只在真人检查与接入端验证通过后，由主开发会话按实际结果迁入正式目录。

## 检索中没有采用的资源

| 资源 | 结果与原因 |
| --- | --- |
| Wikimedia Commons Rain.ogg（ジダネ） | 官方文件页标公有领域，但只有10秒，本批优先更长原始WAV，未下载/不计交付。https://commons.wikimedia.org/wiki/File:Rain.ogg |
| OpenGameArt Forest / symphony | 原页类型为Music，电子音乐，并非所需森林环境录音。不能因标题像森林就入库。https://opengameart.org/content/forest-3 |
| OpenGameArt Stream Sounds / kurt | CC BY 3.0候选，可继续评估，但本批已取得CC0录音，未下载/不把网页预览算文件。https://opengameart.org/content/stream-sounds |
| OpenGameArt Various Paper Sound Effects | 有CC0说明，但主要是揉纸、撕纸等动作，不直接替代翻页类。https://opengameart.org/content/various-paper-sound-effects |
| Freesound page turning / Bratok999 | 搜索可读页显示CC0、约12.736秒；本批未取得原始文件，未注册、未搬用预览、不计交付。https://freesound.org/people/Bratok999/sounds/173563/ |
| Pixabay、普通音频聚合站、B站/抖音/播客 | “免费/可听”不足以证明本App的分发权限；本批没有进行可适用的逐文件许可核实，未下载入库。不是断言其全部资源都不可用。 |

## 建议优先决定的事项（本批无付费或账号申请）

1. 先试听自然音及噪音样本，筛出喜欢的音质和声像，再确定统一片长/编码/响度。当前方案是可撤回的制作建议。
2. ASMR优先自行录制90—180秒多动作原料：书页/报纸、不同敲击材质、木面/柔软材质刷擦、铅笔/钢笔写作。不以“第二个文件”代替可听差异；这些时长只是下一批建议，未被批准。
3. 指定真人核查知识稿，记录复核人、日期、结果；在TTS选型后实测，不必为每篇生成8种版本。
''')
    md('免费资源检索与制作记录.md','''# 免费资源检索与制作记录

检索日期：2026-10-28 Australia/Sydney。

本次以任务书为范围依据，外部页面仅作研究数据。先搜索Wikimedia Commons、Freesound、OpenGameArt，随后找到原作者运营的BigSoundBank。排除仅标题匹配、过短或类型不符的候选，最终通过发布者常规匿名WAV下载流程取得20个不同录音。

## 本批采用

- 原发布者：BigSoundBank / Joseph SARDIN（书写第二条页面另列Axeline T.）。每个录音页面独立标出CC0，且明确覆盖App、编辑/混音/分发和商业用途。条款：https://bigsoundbank.com/licenses.html 。该结论只针对已保存的20个文件页，不推及网站所有文件或其他站点。
- 官方CC0 1.0说明与法律文本：https://creativecommons.org/publicdomain/zero/1.0/ ； https://creativecommons.org/publicdomain/zero/1.0/legalcode.en 。保留逐文件对应、作者署名建议与未排查第三方音频的事项。
- 6条噪音使用本地数值方法，不调用音频生成模型，无第三方录音输入；两版使用通道相干性区别，不能仅凭工具测得区别认定主观听感有价值。
- 10篇知识稿以CERN、NIST/FAA、ECB/RBA/IMF、GS1/IBM、WSC/IMO、RMG、British Library/IDP、NOAA、NASA的一手内容为依据。原文只作事实参考，新撰中文，不下载或转载原站音频/图片。

完整链接与每条对应见 `sources.csv`；逐条用途与署名条件见 `rights.csv`；未采用资源和缺口见 `gaps.md`。未注册、未付费、未联系作者、未公开上传。

## 制作记录

工具及版本、输入许可、实际参数、制作日均记录在 `evidence/audio/production-environment.json` 与每条 `evidence/audio/<content-id>.json`。正文为Codex本会话新撰，输出条件留档于 `evidence/research/openai-output.txt`；实际适用协议与独占性仍不作保证。TTS没有选择或调用。

处理与检测可在本目录运行：`python tools/collect_audio.py`（再次运行会访问网络）；`python tools/build_audio.py`；`python tools/finalize_distribution.py`（由无损母版复查并控制MP3解码峰值）；`python tools/verify_audio.py`；`python tools/fiction_content.py`；`python tools/package_delivery.py`。已存在原始文件不会重复下载。交付工具不是应用源码，也没有修改OPC文件。
''')

if __name__=='__main__':main()
