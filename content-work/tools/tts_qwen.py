"""Local Qwen3-TTS narration for 睡前讲堂. Runs in the TTS environment (D:\\sleep\\tts\\.venv), not the system Python.
Tool output only; never marks human approval.

  design   按 voice.json 的音色描述生成几段候选身份录音，供人工挑选
  measure  重新测量候选的音高，对照 voice.json 的 targets 打分
  pick     把挑中的候选设为这位主播的身份录音
  narrate  讲稿 -> 分段 -> 用身份录音逐段克隆 -> 拼成成品（可断点续跑）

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

def narrate(a):
 script=Path(a.script);cid=script.stem
 casting,voices=cast(a,script)
 for d,v in casting.values():
  if not (d/v['identity']['audio']).is_file():sys.exit(f'{d.name} 还没有身份录音。先运行 design 和 pick。')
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
 if old:  # 讲稿改过：文字或说话人变了的片段作废，没变的保留
  before={s['id']:(s['text'],s.get('speaker')) for s in old['segments']};now_ids={s['id'] for s in doc['segments']}
  stale=[s['id'] for s in doc['segments'] if before.get(s['id'])!=(s['text'],s.get('speaker'))]+[i for i in before if i not in now_ids]
  for i in stale:
   for p in segdir.glob(f'{i}.*'):p.unlink()
  if stale:print(f'讲稿有改动，{len(stale)} 个片段需要重新生成：{", ".join(stale[:20])}{" …" if len(stale)>20 else ""}')
 only=set(a.only.split(',')) if a.only else None
 log_p=work/'generation-log.json';log=json.loads(log_p.read_text(encoding='utf-8')) if log_p.is_file() else {}
 ident_sha={r:narration.sha(d/v['identity']['audio']) for r,(d,v) in casting.items()}
 def fresh(s):  # 片段存在，且是用这个角色当前的身份录音生成的
  return (segdir/f'{s["id"]}.wav').is_file() and log.get(s['id'],{}).get('identity_sha256')==ident_sha[s.get('speaker')]
 todo=[s for s in doc['segments'] if (only is None or s['id'] in only) and (a.force or only or not fresh(s))]
 if todo:
  models={v['clone']['model'] for _,v in casting.values()}
  if len(models)>1:sys.exit('两个声音用的克隆模型不同，暂不支持')
  m=load_model(models.pop());prompts={}
  for r,(d,v) in casting.items():
   prompts[r]=m.create_voice_clone_prompt(ref_audio=str(d/v['identity']['audio']),ref_text=(d/v['identity']['text']).read_text(encoding='utf-8').strip())
  t0=time.time();total=sum(s['han_chars'] for s in todo);done=0
  for s in todo:
   r=s.get('speaker');d,v=casting[r]
   n=v['clone']['seed']+int(s['id'])+(a.retry*1000);seed(n);t=time.time()
   wavs,sr=m.generate_voice_clone(text=s['text'],language=v['language'],voice_clone_prompt=prompts[r],**v['clone'].get('generate_kwargs',{}))
   sf.write(segdir/f'{s["id"]}.wav',wavs[0],sr);done+=s['han_chars']
   log[s['id']]=dict(seed=n,seconds=round(len(wavs[0])/sr,2),generated_at=now(),voice=v['name'],identity_sha256=ident_sha[r],model=v['clone']['model'])
   if r:log[s['id']]['speaker']=r
   left=(time.time()-t0)/done*(total-done)
   who=f' {r}' if r else ''
   print(f'{s["id"]}/{doc["segments"][-1]["id"]}{who}  {len(wavs[0])/sr:5.1f} 秒音频，用时 {time.time()-t:4.1f} 秒，预计还要 {left/60:.0f} 分钟',flush=True)
   log_p.write_text(json.dumps(log,ensure_ascii=False,indent=1),encoding='utf-8')
 else:print('所有片段都已存在，直接拼接。需要重做某几段时用 --only 001,002')
 narration.main(['assemble',str(work)])
 update_index(cid,label,work,voices)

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
 s=sub.add_parser('pick');s.add_argument('voice');s.add_argument('number',type=int)
 s=sub.add_parser('narrate');s.add_argument('script');s.add_argument('--voice',action='append',required=True,help='单人稿：主播目录；对谈稿：角色=主播目录，每个角色写一次')
 s.add_argument('--only',help='只重做这些片段，例如 012,015');s.add_argument('--force',action='store_true',help='全部重新生成')
 s.add_argument('--retry',type=int,default=0,help='换一组随机种子重做（配合 --only）')
 a=ap.parse_args(argv);dict(design=design,measure=measure,pick=pick,narrate=narrate)[a.cmd](a)

if __name__=='__main__':main()
