"""Local Qwen3-TTS narration for 睡前讲堂. Runs in the TTS environment (D:\\sleep\\tts\\.venv), not the system Python.
Tool output only; never marks human approval.

  design   按 voice.json 的音色描述生成几段候选身份录音，供人工挑选
  measure  重新测量候选的音高，对照 voice.json 的 targets 打分
  audition 用几段候选克隆朗读同一组测试文本，对比真正读稿时的效果
  moods    给主播生成情绪录音（悬念、讲述、好奇……），按测量自动选出每种情绪的一段，配音时按导演表使用
  pick     把挑中的候选设为这位主播的身份录音
  batch    按 lectures/配音分配.json 依次配音；已是最新的跳过，某一篇失败不影响其他篇
  narrate  讲稿 -> 分段 -> 用身份录音逐段克隆 -> 拼成成品（可断点续跑）
           有 lectures/directions/<id>.json 导演表、主播有 moods/ 情绪录音时，按每段的情绪朗读，并按导演表调整停顿

  .venv\\Scripts\\python tools\\tts_qwen.py design lectures/voices/甜妹音
  .venv\\Scripts\\python tools\\tts_qwen.py pick lectures/voices/甜妹音 3
  .venv\\Scripts\\python tools\\tts_qwen.py narrate lectures/scripts/<分类>/<id>.txt --voice lectures/voices/甜妹音
  .venv\\Scripts\\python tools\\tts_qwen.py narrate <对谈稿>.txt --voice 主持=lectures/voices/御姐音 --voice 嘉宾=lectures/voices/老教授音
"""
from pathlib import Path
import argparse,datetime,hashlib,json,os,shutil,sys,time
import numpy as np
import soundfile as sf
sys.path.insert(0,str(Path(__file__).resolve().parent))
import narration  # noqa: E402
import auto_direction  # noqa: E402

ROOT=narration.ROOT
MODELS=Path(os.environ.get('MIANYU_TTS_MODELS',ROOT.parents[1]/'tts'/'models'))

def now():return datetime.datetime.now().astimezone().isoformat(timespec='seconds')
def load_voice(d):
 d=Path(d);return d,json.loads((d/'voice.json').read_text(encoding='utf-8'))
def save_voice(d,v):(Path(d)/'voice.json').write_text(json.dumps(v,ensure_ascii=False,indent=1)+'\n',encoding='utf-8')

def load_model(name):
 import torch
 from qwen_tts import Qwen3TTSModel
 if not torch.cuda.is_available():sys.exit('没有检测到 CUDA 显卡，请确认是在 TTS 环境里运行，且安装的是 CUDA 版 PyTorch。')
 p=MODELS/name
 if not p.is_dir():sys.exit(f'找不到模型目录：{p}')
 t=time.time();m=Qwen3TTSModel.from_pretrained(str(p),device_map='cuda:0',dtype=torch.bfloat16,attn_implementation='sdpa')
 print(f'已加载 {name}（{time.time()-t:.0f} 秒），显存占用 {torch.cuda.memory_allocated()/1e9:.1f} GB',flush=True)
 return m

def seed(n):
 import torch
 torch.manual_seed(n);torch.cuda.manual_seed_all(n);np.random.seed(n%(2**32))

def pitch_report(path,targets,ref_text):
 """用 pyin 测音高和语速，并对照 voice.json 的 targets 打分（工具测量，只用来排序候选，不代替试听）。"""
 import librosa
 y,sr=librosa.load(str(path),sr=24000);y,_=librosa.effects.trim(y,top_db=40)
 lo=max(50.0,targets['f0_p5_min_hz']*0.6) if targets else 60.0;hi=targets['f0_p95_max_hz']*1.6 if targets else 600.0
 f0,vf,_=librosa.pyin(y,fmin=lo,fmax=hi,sr=sr,frame_length=2048 if lo<90 else 1024)
 f=f0[vf&~np.isnan(f0)]
 if len(f)==0:return dict(error='没有测到音高')
 p5,med,p95=(float(np.percentile(f,q)) for q in (5,50,95))
 r=dict(f0_median_hz=round(med),f0_p5_hz=round(p5),f0_p95_hz=round(p95),f0_range_st=round(12*np.log2(p95/p5),1),
  chars_per_min=round(narration.han(ref_text)/(len(y)/sr)*60))
 if targets:
  chk=dict(median=targets['f0_median_hz'][0]<=med<=targets['f0_median_hz'][1],low=p5>=targets['f0_p5_min_hz'],
   high=p95<=targets['f0_p95_max_hz'],range=targets['f0_range_st'][0]<=r['f0_range_st']<=targets['f0_range_st'][1])
  chk={k:bool(v) for k,v in chk.items()}
  r['checks']=chk;r['score']=sum(chk.values())
 return r

def show(i,r):
 if 'error' in r:return f'候选 {i:02d}：{r["error"]}'
 tag=f'  符合 {r["score"]}/4' if 'score' in r else ''
 bad=[dict(median='平均音高',low='最低音',high='最高音',range='起伏')[k] for k,ok in r.get('checks',{}).items() if not ok]
 return (f'候选 {i:02d}：音高中位 {r["f0_median_hz"]} Hz（P5 {r["f0_p5_hz"]} / P95 {r["f0_p95_hz"]}），起伏 {r["f0_range_st"]} 半音，'
         f'整体 {r["chars_per_min"]} 字/分{tag}'+(f'；不符合：{"、".join(bad)}' if bad else ''))

def measure(a):
 d,v=load_voice(a.voice);out=d/'candidates';meta=json.loads((out/'candidates.json').read_text(encoding='utf-8'))
 for row in meta['candidates']:
  row['measure']=pitch_report(out/row['file'],v.get('targets'),meta['ref_text']);print(show(row['candidate'],row['measure']))
 (out/'candidates.json').write_text(json.dumps(meta,ensure_ascii=False,indent=1),encoding='utf-8')

def design(a):
 d,v=load_voice(a.voice);cfg=v['design'];out=d/'candidates';out.mkdir(exist_ok=True)
 m=load_model(cfg['model']);rows=[]
 for i in range(1,(a.n or cfg['candidates'])+1):
  s=cfg['seed']+i;seed(s);t=time.time()
  wavs,sr=m.generate_voice_design(text=cfg['ref_text'],language=v['language'],instruct=cfg['instruct'])
  p=out/f'cand-{i:02d}.wav';sf.write(p,wavs[0],sr)
  rows.append(dict(candidate=i,file=p.name,seed=s,seconds=round(len(wavs[0])/sr,1)))
  print(f'候选 {i:02d}：{rows[-1]["seconds"]} 秒（用时 {time.time()-t:.0f} 秒）',flush=True)
 for row in rows:
  row['measure']=pitch_report(out/row['file'],v.get('targets'),cfg['ref_text']);print(show(row['candidate'],row['measure']))
 (out/'candidates.json').write_text(json.dumps(dict(generated_at=now(),model=cfg['model'],instruct=cfg['instruct'],ref_text=cfg['ref_text'],candidates=rows),ensure_ascii=False,indent=1),encoding='utf-8')
 print(f'已生成 {len(rows)} 段候选：{narration.rel(out)}。试听后运行 pick 选定一段。')

AUDITION_TEXTS=[  # 音色对比指南.md 的四段测试文本：讲堂旁白 / 多音字和年份 / 故事对白 / 结尾收束
 '出了长安，路渐渐进入河西走廊。这是一条夹在高山与沙漠之间的狭长地带。南边是祁连山，山顶的积雪到了夏天慢慢融化，雪水流下来，在山脚下汇成一条条小河，滋养出一片又一片的绿洲。',
 '一七三三年，约翰·凯发明了飞梭。长安城外，银行的行长沿着长长的街道走着，重新数了数信上这几行字，数不清有多少重山。',
 '"你听见了吗？"她压低声音说。窗外没有人，只有雨落在铁皮屋顶上，一下，又一下。过了很久，她才轻轻笑了："原来是你忘了关的收音机。"',
 '飞船的舷窗外，地球像一颗安静的蓝色弹珠。舱里的灯，一盏一盏地暗下来。你什么也不需要想。晚安。']

def audition(a):
 """用每段候选克隆朗读同一组测试文本，拼成约 1 分钟的试音，方便比较真正读稿时的效果。"""
 import tempfile
 d,v=load_voice(a.voice);out=d/'audition';out.mkdir(exist_ok=True);texts=v.get('audition_texts') or AUDITION_TEXTS
 m=load_model(v['clone']['model']);rows=[]
 for item in a.cands:
  label,_,path=item.rpartition('=');path=Path(path) if Path(path).is_absolute() else d/path;label=label or path.stem
  meta=json.loads((path.parent/'candidates.json').read_text(encoding='utf-8'))
  prompt=m.create_voice_clone_prompt(ref_audio=str(path),ref_text=meta['ref_text']);pieces=[];t=time.time()
  with tempfile.TemporaryDirectory() as tmp:
   for i,text in enumerate(texts):
    seed(v['clone']['seed']+i);wavs,sr=m.generate_voice_clone(text=text,language=v['language'],voice_clone_prompt=prompt)
    w=Path(tmp)/f'{i}.wav';sf.write(w,wavs[0],sr);pieces+=[narration.trim(narration.decode(w)),np.zeros(int(narration.SR*1.5),np.float32)]
  x=np.concatenate(pieces[:-1]);g=narration.TARGET_LUFS-narration.measure(x)['integrated_lufs'];x=x*np.float32(10**(g/20))
  wav=out/f'{label}.wav';narration.write_wav(x,wav)
  import subprocess;subprocess.run(['ffmpeg','-v','error','-y','-i',str(wav),'-c:a','libmp3lame','-b:a','128k',str(wav.with_suffix('.mp3'))],check=True)
  r=pitch_report(wav,v.get('targets'),''.join(texts))  # 字/分含段间 1.5 秒停顿
  rows.append(dict(label=label,candidate=narration.rel(path),seconds=round(len(x)/narration.SR,1),measure=r))
  print(f'{label}：试音 {len(x)/narration.SR:.0f} 秒（用时 {time.time()-t:.0f} 秒）｜'+show(0,r).split('：',1)[1],flush=True)
 (out/'audition.json').write_text(json.dumps(dict(generated_at=now(),texts=texts,auditions=rows),ensure_ascii=False,indent=1),encoding='utf-8')

def pick(a):
 d,v=load_voice(a.voice);out=d/'candidates'
 meta=json.loads((out/'candidates.json').read_text(encoding='utf-8'))
 row=next((r for r in meta['candidates'] if r['candidate']==a.number),None)
 if not row:sys.exit(f'没有第 {a.number} 号候选')
 shutil.copyfile(out/row['file'],d/v['identity']['audio'])
 (d/v['identity']['text']).write_text(meta['ref_text']+'\n',encoding='utf-8')
 v['identity']['chosen_from']=dict(candidate=a.number,seed=row['seed'],model=meta['model'],picked_at=now(),sha256=narration.sha(d/v['identity']['audio']))
 save_voice(d,v);print(f'已把第 {a.number} 号候选设为身份录音：{narration.rel(d/v["identity"]["audio"])}')

def cast(a,script):
 """单人稿：--voice <主播目录>；对谈稿：每个角色一个 --voice 角色=<主播目录>。返回 {角色或None: (目录, voice.json)}。"""
 roles=narration.roles(script)
 if not roles:
  if len(a.voice)!=1 or '=' in a.voice[0]:sys.exit('单人讲稿只需要一个 --voice <主播目录>')
  return {None:load_voice(a.voice[0])},None
 got={}
 for item in a.voice:
  if '=' not in item:sys.exit(f'这是对谈稿，角色有：{"、".join(roles)}。请为每个角色指定声音，例如 --voice {roles[0]}=lectures/voices/甜妹音')
  r,path=item.split('=',1);r=r.strip()
  if r not in roles:sys.exit(f'稿子里没有角色"{r}"，角色有：{"、".join(roles)}')
  got[r]=load_voice(path)
 miss=[r for r in roles if r not in got]
 if miss:sys.exit(f'还缺这些角色的声音：{"、".join(miss)}')
 names=[got[r][0].name for r in roles]
 if len(set(names))<len(names):sys.exit('对谈的两个角色要用两个不同的声音')
 return {r:got[r] for r in roles},{r:got[r][0].name for r in roles}

def narration_model(v):
 return v['design_narration']['model'] if v.get('mode','clone')=='design' else v['clone']['model']

def voice_fingerprint(d,v):
 """片段新鲜度的依据：克隆模式看身份录音；直接设计模式看描述、种子和模型。任何一项变了，旧片段都作废。"""
 if v.get('mode','clone')=='design':
  dn=v['design_narration'];return hashlib.sha256(json.dumps([dn['model'],dn['instruct'],dn['seed']],ensure_ascii=False).encode()).hexdigest()
 return narration.sha(d/v['identity']['audio'])

MOODS=dict(  # 情绪：(给设计模型的说法, 情绪录音念的文字, 读稿时的语速上限)
 hook=('放轻声音，像要告诉你一个秘密，带着悬念和好奇，有的字咬得很重，有的字一带而过，句尾微微上扬，让人想听下一句。','你有没有发现，巷子口那盏灯，每天晚上都会多亮一分钟？没有人知道，它到底在等谁。',250),
 plain=('语气自然、干净、轻快，像在做一句简短的说明。','今天的节目开始之前，先简单说明一下，这段内容由编辑部整理，供大家参考。',290),
 narrate=('正在绘声绘色地讲故事，语调有高有低，有轻有重，节奏有快有慢，关键的词会重读，听起来生动而投入。','那年冬天来得特别早。老街上的铺子，一家接一家地关了门，只有转角那间小店，还亮着灯。她推开门，铃铛响了一声，屋子里暖烘烘的。',265),
 curious=('发现了不寻常的东西，语气里满是惊讶和好奇，声音抬高，节奏加快，说到关键处突然一顿。','咦，这是什么？她把那张纸翻过来，愣了一下。背面居然还有字，而且，笔迹和前面完全不一样！',270),
 young=('在模仿一个年轻姑娘说话，声音明亮轻快，语气好奇又热切，句尾上扬。','真的吗？那后来呢？您快告诉我，她到底有没有回来呀？',270),
 elder=('在模仿一位上了年纪的长辈说话，声音放缓，慢悠悠的，温和而带着笑意。','不急，不急。这事儿啊，说来话长。坐下吧，我慢慢给你讲，那时候你还没出生呢。',225),
 letter=('在念一封旧信，语气郑重而深情，一字一句都很轻，像替写信的人说话，带着怀念。','亲爱的朋友，见字如面。这些年，我一直想对你说一声谢谢。院子里的花又开了，等你回来，我们还坐在老地方。',225),
 tense=('语气紧张起来，放轻声音，屏住呼吸，一字一顿，让人跟着提起心，但不吓人，不阴森。','走廊尽头的那扇门，明明是锁着的。可是，门缝底下，正慢慢透出一线光。她停住了脚步，没有出声。',255),
 chat=('正在和朋友自然地聊天，放松，有停顿，语气随着内容起伏，说到有意思的地方带点笑。','我跟你说，这件事其实挺有意思的。那时候我也没多想，就这么去了，结果呢，一待就是好多年。',265),
 reveal=('恍然大悟，又惊又喜，声音一下子亮起来，满是感慨，说到最后又慢慢柔下来。','原来是这样！那封信，根本就不是寄给别人的。它等了这么多年，等的就是今天晚上。',255),
 tender=('被打动了，语气特别温柔，带一点感动和不舍，每个字都轻轻的，说得很慢。','她没有再说什么，只是轻轻握了握那只手。有些话，不用说出口，彼此都明白。屋里的灯，暖暖地亮着。',250),
 fade=('声音越来越轻，越来越慢，带着很多气息，像怕吵醒已经快睡着的人，每句话都轻轻落下。','雨慢慢小了。灯也暗了下来。什么都不用想了，就这样，安安静静地，歇一会儿吧。',225))

def moods(a):
 """每种情绪用设计模型录三遍，语速、气泡音、音高都合格的里面留起伏最大的一遍。工具筛选，不代替试听。"""
 d,v=load_voice(a.voice);cfg=v['mood_voice'];out=d/'moods';out.mkdir(exist_ok=True);guard=dict(cfg['guard'],note='工具筛选的门槛，不代替试听')
 meta=load_moods(d) or {};meta['_guard']=guard;names=a.only.split(',') if a.only else [x for x in MOODS if x not in cfg.get('skip',[])]
 m=load_model(v['design']['model'])
 for mood in names:
  how,text,cap=MOODS[mood];instruct=cfg['persona']+how+cfg['tail'];takes=[]
  for k in range(a.takes):
   n=cfg['seed']+k;seed(n);wavs,sr=m.generate_voice_design(text=text,language=v['language'],instruct=instruct)
   tp=out/f'{mood}.take{k}.wav';sf.write(tp,wavs[0],sr);r=pitch_report(tp,None,text)
   takes.append((take_penalty(tp,text,dict(max_cpm=cap),guard),-r.get('f0_range_st',0),k,n,tp,r))
  best=min(takes,key=lambda t:t[:2]);shutil.copyfile(best[4],out/f'{mood}.wav')
  for t in takes:t[4].unlink()
  r=best[5];meta[mood]=dict(file=f'{mood}.wav',seed=best[3],text=text,instruct=instruct,max_cpm=cap,penalty=best[0],measure={k:float(x) for k,x in r.items() if k!='error'},model=v['design']['model'],status='工具筛选，待人工试听')
  print(f'{mood}：第 {best[2]} 遍，扣 {best[0]}｜音高 {r.get("f0_median_hz")} Hz（P5 {r.get("f0_p5_hz")}），起伏 {r.get("f0_range_st")} 半音，{r.get("chars_per_min")} 字/分',flush=True)
 (out/'moods.json').write_text(json.dumps(meta,ensure_ascii=False,indent=1)+'\n',encoding='utf-8')

def load_moods(d):
 p=Path(d)/'moods'/'moods.json'
 return json.loads(p.read_text(encoding='utf-8')) if p.is_file() else None

def available_moods(d,v):
 """克隆模式看录好的情绪录音；直接设计模式每段重新设计，所有情绪都能用。"""
 return set(MOODS) if v.get('mode','clone')=='design' else {k for k in (load_moods(d) or {}) if not k.startswith('_')}

def design_instruct(dn,mood):
 if not mood:return dn['instruct']
 return dn['instruct'].replace('，不要激动','')+'这一段，她'+MOODS[mood][0]

def load_direction(script):
 """导演表：每段的情绪和段后停顿。不改稿子本身；稿子改过后必须重新核对，不然情绪会对错段。"""
 p=ROOT/'lectures'/'directions'/f'{Path(script).stem}.json'
 if not p.is_file():return None
 x=json.loads(p.read_text(encoding='utf-8'))
 if x['script_sha256']!=narration.sha(script):sys.exit(f'稿子改过了，导演表已过期，请重新核对：{narration.rel(p)}')
 return {r['id']:r for r in x['segments']}

def apply_direction(doc,direction,casting):
 """把情绪和停顿写进分段表；assemble 按分段表里的停顿拼接。"""
 if {s['id'] for s in doc['segments']}!=set(direction):sys.exit('导演表和分段对不上，请重新核对。')
 for s in doc['segments']:
  r=direction[s['id']]
  if not s['text'].startswith(r['text']):sys.exit(f'导演表第 {s["id"]} 段的文字和稿子对不上。')
  if r['mood'] not in available_moods(*casting[s.get('speaker')]):sys.exit(f'{casting[s.get("speaker")][0].name} 没有"{r["mood"]}"这段情绪录音。')
  s['mood']=r['mood']
  if 'pause_after_s' in r:s['pause_after_s']=r['pause_after_s']

def take_penalty(path,text,cfg,guard):
 """工具测量：语速超出这种情绪的范围、出现气泡音或音高跑偏就扣分，0 分算合格。不代替试听。"""
 r=pitch_report(path,None,text)
 if 'error' in r:return 99.0
 p=0.0;cpm=r['chars_per_min'];lo,hi=guard['f0_median_hz']
 if narration.han(text)>=8:
  p+=max(0,cpm-cfg['max_cpm'])/cfg['max_cpm']+max(0,guard['min_cpm']-cpm)/guard['min_cpm']
 p+=max(0,guard['f0_p5_min_hz']-r['f0_p5_hz'])/guard['f0_p5_min_hz']
 p+=max(0,lo-r['f0_median_hz'])/lo+max(0,r['f0_median_hz']-hi)/hi
 return round(float(p),3)

def take_token_cap(text,guard):
 """一遍最多生成多少个 token（12 Hz，1 秒 12 个）。按这位主播最低语速的三分之二留时长，再多给 5 秒；
 模型偶尔停不下来，会一直生成到默认上限（约 170 秒），超出这个时长的一遍本来就会因为太慢被扣分。
 2026-11-03 核对 4856 段已配片段，最长的也只用到上限的四成。"""
 n=narration.han(text)+2*len(narration.re.findall(r'[A-Za-z]+|\d',text))
 return int(12*(n*90/guard['min_cpm']+5))

def narrate(a):
 script=Path(a.script);cid=script.stem
 casting,voices=cast(a,script)
 for d,v in casting.values():
  if v.get('mode','clone')=='design':
   if not v.get('design_narration'):sys.exit(f'{d.name} 是直接设计模式，但 voice.json 里没有 design_narration')
  elif not (d/v['identity']['audio']).is_file():sys.exit(f'{d.name} 还没有身份录音。先运行 design 和 pick。')
 label='+'.join(d.name for d,_ in casting.values())  # 单人稿就是主播名；对谈稿按角色出场顺序，例如 御姐音+老教授音
 work=ROOT/'lectures'/'audio'/cid/label  # 每位主播（或每组搭档）一个子目录
 seg_file=work/'segments.json'
 old=json.loads(seg_file.read_text(encoding='utf-8')) if seg_file.is_file() else None
 if not old or old['script_sha256']!=narration.sha(script) or old['script_path']!=narration.rel(script):
  narration.main(['segment',str(script),'--out',str(work)])
  d0=json.loads(seg_file.read_text(encoding='utf-8'));d0['voice']=label
  if voices:d0['voices']=voices
  seg_file.write_text(json.dumps(d0,ensure_ascii=False,indent=1),encoding='utf-8')
 doc=json.loads(seg_file.read_text(encoding='utf-8'));segdir=work/'segments';segdir.mkdir(exist_ok=True)
 direction=load_direction(script)
 if direction:
  apply_direction(doc,direction,casting);seg_file.write_text(json.dumps(doc,ensure_ascii=False,indent=1),encoding='utf-8')
 if old:  # 讲稿改过：文字或说话人变了的片段作废，没变的保留
  before={s['id']:(s['text'],s.get('speaker')) for s in old['segments']};now_ids={s['id'] for s in doc['segments']}
  stale=[s['id'] for s in doc['segments'] if before.get(s['id'])!=(s['text'],s.get('speaker'))]+[i for i in before if i not in now_ids]
  for i in stale:
   for p in segdir.glob(f'{i}.*'):p.unlink()
  if stale:print(f'讲稿有改动，{len(stale)} 个片段需要重新生成：{", ".join(stale[:20])}{" …" if len(stale)>20 else ""}')
 only=set(a.only.split(',')) if a.only else None
 log_p=work/'generation-log.json';log=json.loads(log_p.read_text(encoding='utf-8')) if log_p.is_file() else {}
 ident_sha={r:voice_fingerprint(d,v) for r,(d,v) in casting.items()}
 def seg_sha(s):  # 情绪录音换了，用它生成的片段也作废
  base=ident_sha[s.get('speaker')]
  if not s.get('mood'):return base
  if casting[s.get('speaker')][1].get('mode','clone')=='design':return hashlib.sha256((base+s['mood']).encode()).hexdigest()
  return hashlib.sha256((base+narration.sha(casting[s.get('speaker')][0]/'moods'/f'{s["mood"]}.wav')).encode()).hexdigest()
 def fresh(s):  # 片段存在，且是用这个角色当前的声音设置生成的
  return (segdir/f'{s["id"]}.wav').is_file() and log.get(s['id'],{}).get('identity_sha256')==seg_sha(s)
 todo=[s for s in doc['segments'] if (only is None or s['id'] in only) and (a.force or only or not fresh(s))]
 if todo:
  # 克隆模式和直接设计模式用不同的模型；8GB 显存放不下两个，所以按模型分批生成
  groups={}
  for s in todo:groups.setdefault(narration_model(casting[s.get('speaker')][1]),[]).append(s)
  t0=time.time();total=sum(s['han_chars'] for s in todo);done=0
  for model_name,segs in groups.items():
   m=load_model(model_name);prompts={}
   for r,(d,v) in casting.items():
    if narration_model(v)==model_name and v.get('mode','clone')=='clone':
     prompts[r]=m.create_voice_clone_prompt(ref_audio=str(d/v['identity']['audio']),ref_text=(d/v['identity']['text']).read_text(encoding='utf-8').strip())
   def mood_prompt(r,mood):  # 音色取身份录音，说话方式取情绪录音，这样情绪变了音色不跑
    if (r,mood) not in prompts:
     d=casting[r][0];x=load_moods(d)[mood]
     it=m.create_voice_clone_prompt(ref_audio=str(d/'moods'/f'{mood}.wav'),ref_text=x['text'])[0]
     prompts[r,mood]=[type(it)(ref_code=it.ref_code,ref_spk_embedding=prompts[r][0].ref_spk_embedding,x_vector_only_mode=False,icl_mode=True,ref_text=it.ref_text)]
    return prompts[r,mood]
   for s in segs:
    r=s.get('speaker');d,v=casting[r];t=time.time();takes=[None];best=(0,)
    if v.get('mode','clone')=='design':  # 直接设计：每段都用同一套描述和同一个种子，声音最接近设计原声
     dn=v['design_narration'];n=dn['seed']+a.retry;seed(n)
     wavs,sr=m.generate_voice_design(text=s['text'],language=v['language'],instruct=design_instruct(dn,s.get('mood')))
    elif s.get('mood'):  # 按情绪朗读：不合格就换种子重录，最多三次，留分数最好的一次
     moods=load_moods(d);takes=[]
     for k in range(3):
      n=v['clone']['seed']+int(s['id'])+(a.retry*1000)+k*100;seed(n)
      gk=dict(max_new_tokens=take_token_cap(s['text'],moods['_guard']));gk.update(v['clone'].get('generate_kwargs',{}))
      wavs,sr=m.generate_voice_clone(text=s['text'],language=v['language'],voice_clone_prompt=mood_prompt(r,s['mood']),**gk)
      tp=segdir/f'{s["id"]}.take{k}.wav';sf.write(tp,wavs[0],sr);takes.append((take_penalty(tp,s['text'],moods[s['mood']],moods['_guard']),k,n,tp,wavs[0]))
      if takes[-1][0]==0:break
     best=min(takes,key=lambda t:t[0]);n=best[2];wavs=[best[4]]
     for x in takes:x[3].unlink()
    else:
     n=v['clone']['seed']+int(s['id'])+(a.retry*1000);seed(n)
     wavs,sr=m.generate_voice_clone(text=s['text'],language=v['language'],voice_clone_prompt=prompts[r],**v['clone'].get('generate_kwargs',{}))
    sf.write(segdir/f'{s["id"]}.wav',wavs[0],sr);done+=s['han_chars']
    log[s['id']]=dict(seed=n,seconds=round(len(wavs[0])/sr,2),generated_at=now(),voice=v['name'],identity_sha256=seg_sha(s),model=model_name,mode=v.get('mode','clone'))
    if s.get('mood'):log[s['id']].update(mood=s['mood'],takes=len(takes),penalty=best[0])
    if r:log[s['id']]['speaker']=r
    left=(time.time()-t0)/done*(total-done)
    who=f' {r}' if r else ''
    if s.get('mood'):who+=f' [{s["mood"]}·录{len(takes)}次·扣{best[0]}]'
    print(f'{s["id"]}/{doc["segments"][-1]["id"]}{who}  {len(wavs[0])/sr:5.1f} 秒音频，用时 {time.time()-t:4.1f} 秒，预计还要 {left/60:.0f} 分钟',flush=True)
    log_p.write_text(json.dumps(log,ensure_ascii=False,indent=1),encoding='utf-8')
   del m,prompts
   import gc,torch;gc.collect();torch.cuda.empty_cache()
 else:print('所有片段都已存在，直接拼接。需要重做某几段时用 --only 001,002')
 narration.main(['assemble',str(work)])
 update_index(cid,label,work,voices)

def ensure_direction(script,args,item):
 """没有导演表就按规则生成一份；规则生成的过期了重新生成，人工写的过期了要人来核对。"""
 import tempfile
 p=ROOT/'lectures'/'directions'/f'{script.stem}.json'
 if p.is_file():
  x=json.loads(p.read_text(encoding='utf-8'))
  if x['script_sha256']==narration.sha(script):return
  if x.get('author')!='auto-rules':sys.exit(f'稿子改过了，人工导演表已过期，请重新核对：{narration.rel(p)}')
 casting,_=cast(args,script);calm=item.get('style')=='calm'
 with tempfile.TemporaryDirectory() as t:
  narration.main(['segment',str(script),'--out',t]);doc=json.loads((Path(t)/'segments.json').read_text(encoding='utf-8'))
 scenes,pause=auto_direction.scenes_of(script) if calm else (None,None)
 x=auto_direction.build(doc,lambda sp:available_moods(*casting[sp]),tense=bool(item.get('tense')),calm=calm,scenes=scenes,scene_pause=pause)
 p.parent.mkdir(exist_ok=True);p.write_text(json.dumps(x,ensure_ascii=False,indent=1)+'\n',encoding='utf-8')

def archive_old(work,script):
 """旧版成品（改稿之前、或没有情绪的）先收进 _旧版，再重新配。"""
 man=work/'master'/'manifest.json';seg=work/'segments.json'
 if not man.is_file() or not seg.is_file():return
 doc=json.loads(seg.read_text(encoding='utf-8'))
 if doc['script_sha256']==narration.sha(script) and any(x.get('mood') for x in doc['segments']):return
 day=datetime.datetime.fromtimestamp(man.stat().st_mtime).strftime('%Y%m%d')
 out=work.parent/'_旧版'/f'{work.name}-{day}';out.mkdir(parents=True,exist_ok=True)
 for f in [man,*(work/'master').glob('*.mp3')]:shutil.copyfile(f,out/f.name)
 print(f'旧版已收进 {narration.rel(out)}',flush=True)

def batch(a):
 cfg=json.loads((ROOT/'lectures'/'配音分配.json').read_text(encoding='utf-8'));done=skipped=0;failed=[]
 for it in cfg['items']:
  script=ROOT/it['script'];v=it['voices'];vd=ROOT/'lectures'/'voices'
  args=argparse.Namespace(script=str(script),voice=[str(vd/v)] if isinstance(v,str) else [f'{r}={vd/x}' for r,x in v.items()],only=None,force=False,retry=0)
  try:
   if not script.is_file():raise FileNotFoundError(it['script'])
   casting,_=cast(args,script);label='+'.join(d.name for d,_ in casting.values());work=ROOT/'lectures'/'audio'/script.stem/label
   ensure_direction(script,args,it)
   if a.directions_only:
    x=json.loads((ROOT/'lectures'/'directions'/f'{script.stem}.json').read_text(encoding='utf-8'));c={}
    for r in x['segments']:c[r['mood']]=c.get(r['mood'],0)+1
    print(f'{script.stem} · {label} · {x.get("author","人工")}：{c}',flush=True);continue
   man=work/'master'/'manifest.json'
   if man.is_file() and (work/'segments.json').is_file():
    m=json.loads(man.read_text(encoding='utf-8'));d0=json.loads((work/'segments.json').read_text(encoding='utf-8'))
    if m['script_sha256']==narration.sha(script) and not m['segments_missing'] and all(x.get('mood') for x in d0['segments']):
     skipped+=1;print(f'跳过（已是最新）：{script.stem} · {label}',flush=True);continue
   print(f'=== {script.stem} · {label}',flush=True);archive_old(work,script);narrate(args);done+=1
  except (Exception,SystemExit) as e:
   failed.append(script.stem);print(f'失败：{script.stem}：{e}',flush=True)
   import gc,torch;gc.collect();torch.cuda.empty_cache()
 print(f'批量结束：生成 {done} 篇，跳过 {skipped} 篇，失败 {len(failed)} 篇 {failed}',flush=True)

def update_index(cid,voice,work,voices=None):
 """在 lectures/index.json 里记录这位主播（或这组搭档）的版本；状态始终是待人工试听。"""
 p=ROOT/'lectures'/'index.json'
 if not p.is_file():return
 items=json.loads(p.read_text(encoding='utf-8'));man=json.loads((work/'master'/'manifest.json').read_text(encoding='utf-8'))
 x=next((i for i in items if i['content_id']==cid),None)
 if x is None:print(f'index.json 里没有 {cid}，未登记');return
 x.pop('audio_path',None);x.pop('audio_workdir',None)
 audio=x.get('audio') or {}
 prev=audio.get(voice,{});same=prev.get('master',{}).get('sha256')==man['master']['sha256']
 audio[voice]=dict(workdir=narration.rel(work),master=man['master'],distribution=man['distribution'],manifest=narration.rel(work/'master'/'manifest.json'),
  script_sha256=man['script_sha256'],duration_minutes=man['duration_minutes'],integrated_lufs=man['loudness']['integrated_lufs'],flagged_segments=len(man['flagged_segments']),generated_at=now(),
  status=prev.get('status','awaiting_human_review') if same else 'awaiting_human_review',
  human_reviewer=prev.get('human_reviewer') if same else None)
 if voices:audio[voice]['voices']=voices;x['voices']=voices
 x['audio']=audio;x['tts_status']='generated'
 tmp=p.with_suffix('.json.tmp');tmp.write_text(json.dumps(items,ensure_ascii=False,indent=1),encoding='utf-8');tmp.replace(p)
 print(f'已在 index.json 登记：{cid} · {voice}（待人工试听）')

def main(argv=None):
 ap=argparse.ArgumentParser(description=__doc__,formatter_class=argparse.RawDescriptionHelpFormatter);sub=ap.add_subparsers(dest='cmd',required=True)
 s=sub.add_parser('design');s.add_argument('voice');s.add_argument('-n',type=int)
 s=sub.add_parser('measure',help='重新测量已有候选的音高');s.add_argument('voice')
 s=sub.add_parser('audition',help='用几段候选克隆朗读同一组测试文本，做对比试音');s.add_argument('voice');s.add_argument('cands',nargs='+',help='标签=候选文件（相对主播目录），例如 A=candidates-r2/cand-03.wav')
 s=sub.add_parser('moods',help='生成这位主播的情绪录音');s.add_argument('voice');s.add_argument('--only',help='只做这几种，例如 hook,narrate');s.add_argument('--takes',type=int,default=3)
 s=sub.add_parser('pick');s.add_argument('voice');s.add_argument('number',type=int)
 s=sub.add_parser('batch',help='按 lectures/配音分配.json 依次配音');s.add_argument('--directions-only',action='store_true',help='只生成导演表并显示情绪分布，不配音')
 s=sub.add_parser('narrate');s.add_argument('script');s.add_argument('--voice',action='append',required=True,help='单人稿：主播目录；对谈稿：角色=主播目录，每个角色写一次')
 s.add_argument('--only',help='只重做这些片段，例如 012,015');s.add_argument('--force',action='store_true',help='全部重新生成')
 s.add_argument('--retry',type=int,default=0,help='换一组随机种子重做（配合 --only）。直接设计模式下换种子可能让这一段音色略有变化')
 a=ap.parse_args(argv);dict(design=design,measure=measure,audition=audition,moods=moods,pick=pick,narrate=narrate,batch=batch)[a.cmd](a)

if __name__=='__main__':main()
