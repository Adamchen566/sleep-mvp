"""Narration helpers for 睡前讲堂: split a script into TTS segments, then assemble generated segment audio into one master.
Tool measurements only; never marks human approval.

  python tools/narration.py segment lectures/scripts/<分类>/<id>.txt
  python tools/narration.py assemble lectures/audio/<id>/<主播>

Dialogue scripts (对谈节目设计.md): a line holding only 【角色】 switches the speaker; segments then carry a speaker,
a speaker change gets its own pause, and assemble loudness-matches the speakers before the final normalisation.
"""
from pathlib import Path
import argparse,hashlib,json,re,subprocess,sys,tempfile
import numpy as np
ROOT=Path(__file__).resolve().parents[1]
SR=48000
TARGET_LUFS=-27.0  # 人声参考电平建议，非已批准标准；环境声参考为-30
TP_CEIL=-1.5
MIN_FLAG_CHARS=12  # 少于这个字数的片段不做语速判断
AUDIO_EXT=('.wav','.flac','.mp3','.m4a','.ogg','.webm')
DISCLOSURE='本期内容由人工智能撰写，并由合成语音朗读。'
MARKERS={'[入场]':'intro','[主体]':'body','[渐弱]':'fade'}
ROLE=re.compile(r'^【\s*([^】]+?)\s*】$')
SENT_END=re.compile(r'(?<=[。！？…])(?![”"」』])|(?<=[。！？…][”"」』])')

def han(s):return len(re.findall(r'[一-鿿]',s))
def sha(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
def rel(p):
 p=Path(p).resolve()
 try:return p.relative_to(ROOT).as_posix()
 except ValueError:return str(p)

def roles(script):
 """Speaker names in order of first appearance; empty for a single-voice script."""
 out=[]
 for l in Path(script).read_text(encoding='utf-8').split('\n'):
  m=ROLE.match(l.strip())
  if m and m.group(1) not in out:out.append(m.group(1))
 return out

def split_paragraph(p,max_chars):
 """Greedy-pack sentences into chunks of at most max_chars; overlong sentences are split at commas."""
 parts=[]
 for s in (x for x in SENT_END.split(p) if x.strip()):
  if len(s)<=max_chars:parts.append(s);continue
  buf=''
  for c in re.split(r'(?<=[，；：])',s):
   if buf and len(buf)+len(c)>max_chars:parts.append(buf);buf=''
   buf+=c
  if buf:parts.append(buf)
 out=[]
 for s in parts:
  if out and len(out[-1])+len(s)<=max_chars:out[-1]+=s
  else:out.append(s)
 return out

def segment(a):
 src=Path(a.script);cid=src.stem
 # 助眠内容设计.md：讲稿用[入场][主体][渐弱]标记分段；没有标记时，按字数把最后约30%当作渐弱段。渐弱段所有停顿乘以1.5
 lines=[p.strip() for p in src.read_text(encoding='utf-8').split('\n') if p.strip()]
 marked=any(l in MARKERS for l in lines);paras=[];part='intro';speaker=None
 for l in lines:
  if l in MARKERS:part=MARKERS[l]
  elif ROLE.match(l):speaker=ROLE.match(l).group(1)
  else:paras.append((l,part,speaker))
 dialogue=any(sp for _,_,sp in paras)
 # 法规要求标注 AI 生成：稿子开头没有声明的（较早的短稿），配音时自动在最前面加一句，不改稿子本身
 disclosure=not any('人工智能' in p for p,_,_ in paras[:3])
 if disclosure:paras.insert(0,(DISCLOSURE,'intro',paras[0][2]))
 if dialogue and any(sp is None for _,_,sp in paras):sys.exit('对谈稿的第一句话之前缺少【角色】标记。')
 segs=[];total=sum(han(p) for p,_,_ in paras);done=0
 for pi,(p,part,sp) in enumerate(paras,1):
  if not marked and not (disclosure and pi==1):part='fade' if done/total>=a.fade_from else 'body'
  chunks=split_paragraph(p,a.max_chars)
  for ci,c in enumerate(chunks):
   s=dict(id=f'{len(segs)+1:03d}',paragraph=pi,part=part,text=c,han_chars=han(c),_last=ci==len(chunks)-1)
   if dialogue:s['speaker']=sp
   segs.append(s)
  done+=han(p)
 # 停顿：句间 / 段落之间 / 换人（对谈节目设计.md：1.0–1.2 秒），渐弱段都乘以 fade_pause_scale
 for s,nxt in zip(segs,segs[1:]+[None]):
  k=a.fade_pause_scale if s['part']=='fade' else 1.0
  if nxt is None:p=0.0
  elif dialogue and nxt['speaker']!=s['speaker']:p=a.turn_pause
  else:p=a.paragraph_pause if s['_last'] else a.sentence_pause
  s['pause_after_s']=round(p*k,2);del s['_last']
 out=Path(a.out or ROOT/'lectures'/'audio'/cid);out.mkdir(parents=True,exist_ok=True);(out/'segments').mkdir(exist_ok=True)
 doc=dict(content_id=cid,script_path=rel(src),script_sha256=sha(src),max_chars=a.max_chars,parts_from='markers' if marked else f'fade_from={a.fade_from}',head_silence_s=a.head,tail_silence_s=a.tail)
 if disclosure:doc['disclosure_added']=DISCLOSURE
 if dialogue:doc['speakers']=roles(src)
 doc['segments']=segs
 (out/'segments.json').write_text(json.dumps(doc,ensure_ascii=False,indent=1),encoding='utf-8')
 sheet=[f'# {cid}：共{len(segs)}段。每段生成后存为 segments/<编号>.wav，例如 segments/001.wav','']
 sheet+=[f'{s["id"]}\t{s["speaker"]}\t{s["text"]}' if dialogue else f'{s["id"]}\t{s["text"]}' for s in segs]
 (out/'segments.txt').write_text('\n'.join(sheet)+'\n',encoding='utf-8')
 who=f', speakers {"/".join(doc["speakers"])}' if dialogue else ''
 print(f'{cid}: {len(paras)} paragraphs ({"marked" if marked else "unmarked"}{who}) -> {len(segs)} segments (max {max(len(s["text"]) for s in segs)} chars) -> {rel(out)}')

def decode(p):
 raw=subprocess.run(['ffmpeg','-v','error','-i',str(p),'-f','f32le','-ac','1','-ar',str(SR),'-'],check=True,capture_output=True).stdout
 return np.frombuffer(raw,dtype=np.float32).copy()

def trim(x,pad=0.08):
 """Cut leading/trailing silence: 20 ms frames below max(-50 dBFS, peak-45 dB)."""
 n=int(SR*0.02);k=len(x)//n
 if k==0:return x
 rms=20*np.log10(np.sqrt(np.mean(x[:k*n].reshape(k,n)**2,axis=1))+1e-9)
 loud=np.where(rms>max(-50.0,rms.max()-45.0))[0]
 if len(loud)==0:return x[:0]
 a=max(0,loud[0]*n-int(pad*SR));b=min(len(x),(loud[-1]+1)*n+int(pad*SR))
 y=x[a:b].copy();f=min(int(SR*0.01),len(y)//2)
 if f:y[:f]*=np.linspace(0,1,f);y[-f:]*=np.linspace(1,0,f)
 return y

def ebur128(p):
 err=subprocess.run(['ffmpeg','-nostats','-i',str(p),'-af','ebur128=peak=true','-f','null','-'],capture_output=True,text=True,encoding='utf-8',errors='replace').stderr
 tail=err[err.rfind('Summary:'):]
 num=lambda k:float(re.search(k+r':\s+(-?[\d.]+|-inf)',tail).group(1).replace('-inf','-120'))
 return dict(integrated_lufs=num('I'),lra_lu=num('LRA'),true_peak_dbtp=num('Peak'))

def measure(x):
 with tempfile.TemporaryDirectory() as t:
  p=Path(t)/'m.wav';write_wav(x,p);return ebur128(p)

def write_wav(x,p):
 subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(SR),'-ac','1','-i','-','-c:a','pcm_s24le',str(p)],input=x.astype(np.float32).tobytes(),check=True)

def find_audio(d,sid):
 for e in AUDIO_EXT:
  if (d/f'{sid}{e}').is_file():return d/f'{sid}{e}'

def assemble(a):
 work=Path(a.workdir);doc=json.loads((work/'segments.json').read_text(encoding='utf-8'));cid=doc['content_id']
 script=ROOT/doc['script_path']
 if script.is_file() and sha(script)!=doc['script_sha256']:sys.exit('讲稿在分段之后被修改过，请重新运行 segment，并重新生成有变化的段落。')
 segdir=work/'segments';missing=[s['id'] for s in doc['segments'] if not find_audio(segdir,s['id'])]
 if missing and not a.allow_missing:sys.exit(f'缺少 {len(missing)} 段音频：{", ".join(missing[:20])}{" …" if len(missing)>20 else ""}')
 audio={};report=[]
 for s in doc['segments']:
  p=find_audio(segdir,s['id'])
  if not p:report.append(dict(id=s['id'],missing=True));continue
  y=trim(decode(p));dur=len(y)/SR;audio[s['id']]=y
  rate=s['han_chars']/dur*60 if dur else 0
  r=dict(id=s['id'],file=rel(p),source_sha256=sha(p),speech_seconds=round(dur,2),chars_per_min=round(rate))
  if s.get('speaker'):r['speaker']=s['speaker']
  report.append(r)
 # 对谈：每个角色先单独校准到同一响度，避免换人时忽大忽小
 speaker_loudness={}
 for sp in doc.get('speakers',[]):
  ids=[s['id'] for s in doc['segments'] if s.get('speaker')==sp and s['id'] in audio]
  if not ids:continue
  before=measure(np.concatenate([audio[i] for i in ids]))['integrated_lufs'];speaker_loudness[sp]=dict(before_lufs=before)
 if speaker_loudness:
  ref=float(np.mean([v['before_lufs'] for v in speaker_loudness.values()]))
  for sp,v in speaker_loudness.items():
   g=ref-v['before_lufs'];v['gain_db']=round(g,2)
   for s in doc['segments']:
    if s.get('speaker')==sp and s['id'] in audio:audio[s['id']]=audio[s['id']]*np.float32(10**(g/20))
 pieces=[np.zeros(int(SR*doc['head_silence_s']),np.float32)];t=doc['head_silence_s'];starts={}
 for s in doc['segments']:
  if s['id'] in audio:
   starts[s['id']]=round(t,2);pieces+=[audio[s['id']],np.zeros(int(SR*s['pause_after_s']),np.float32)];t+=len(audio[s['id']])/SR+s['pause_after_s']
 for r in report:  # 每段在成品里的起始时间（秒），用于章节时间戳和定位问题片段
  if r['id'] in starts:r['start_s']=starts[r['id']]
 pieces.append(np.zeros(int(SR*doc['tail_silence_s']),np.float32))
 x=np.concatenate(pieces)
 rates=np.array([r['chars_per_min'] for r in report if not r.get('missing') and r['chars_per_min']>0])
 med=float(np.median(rates)) if len(rates) else 0
 # 渐弱段本来就该更慢，所以按段落类型（对谈再按角色，有情绪的再按情绪）分别比较；太短的片段语速测量不稳定，不参与判断
 key={s['id']:(s.get('part','body'),s.get('speaker'),s.get('mood')) for s in doc['segments']};chars={s['id']:s['han_chars'] for s in doc['segments']}
 group_med={}
 for k in set(key.values()):
  v=[r['chars_per_min'] for r in report if not r.get('missing') and r['chars_per_min']>0 and key[r['id']]==k and chars[r['id']]>=MIN_FLAG_CHARS]
  if v:group_med[k]=float(np.median(v))
 for r in report:
  pm=group_med.get(key[r['id']])
  if r.get('missing') or not pm or chars[r['id']]<MIN_FLAG_CHARS:continue
  flags=[]
  if r['chars_per_min']>pm*1.25:flags.append('语速明显偏快：可能漏读')
  if r['chars_per_min']<pm*0.75:flags.append('语速明显偏慢：可能重复、拖音或杂音')
  if flags:r['flags']=flags;r['part_median_chars_per_min']=round(pm)
 m=measure(x)
 gain=TARGET_LUFS-m['integrated_lufs'];warn=[]
 if m['true_peak_dbtp']+gain>TP_CEIL:
  gain=TP_CEIL-m['true_peak_dbtp'];warn.append(f'峰值限制：只提升了 {gain:.1f} dB，未达到 {TARGET_LUFS} LUFS')
 x=x*10**(gain/20)
 out=work/'master';out.mkdir(exist_ok=True);voice=doc.get('voice')
 stem=f'{cid}-{voice}' if voice else cid  # 同一篇讲稿可以有多位主播的版本
 wav,mp3=out/f'{stem}.wav',out/f'{stem}.mp3'
 write_wav(x,wav)
 subprocess.run(['ffmpeg','-v','error','-y','-i',str(wav),'-c:a','libmp3lame','-b:a','128k','-ac','1',str(mp3)],check=True)
 final=ebur128(wav);dur=len(x)/SR
 speech=sum(r.get('speech_seconds',0) for r in report)
 label=lambda k:'/'.join(x for x in k if x)
 man=dict(content_id=cid,voice=voice,script_sha256=doc['script_sha256'],segments_total=len(doc['segments']),segments_missing=missing,
  duration_seconds=round(dur,1),duration_minutes=round(dur/60,2),speech_seconds=round(speech,1),median_chars_per_min=round(med),part_median_chars_per_min={label(k):round(v) for k,v in group_med.items()},
  target_lufs=TARGET_LUFS,applied_gain_db=round(gain,2),loudness=final,warnings=warn,
  master=dict(path=rel(wav),sha256=sha(wav)),distribution=dict(path=rel(mp3),sha256=sha(mp3),codec='mp3 128k mono'),
  flagged_segments=[r for r in report if r.get('flags')],segments=report,
  note='工具测量，不代表人工试听通过')
 if doc.get('voices'):man['voices']=doc['voices']
 if speaker_loudness:man['speaker_loudness']=speaker_loudness
 (out/'manifest.json').write_text(json.dumps(man,ensure_ascii=False,indent=1),encoding='utf-8')
 print(f'{cid}: {dur/60:.1f} min, {final["integrated_lufs"]} LUFS, peak {final["true_peak_dbtp"]} dBTP, '
       f'missing {len(missing)}, flagged {len(man["flagged_segments"])} -> {rel(out)}')
 for sp,v in speaker_loudness.items():print(f'  {sp}：原响度 {v["before_lufs"]} LUFS，校准 {v["gain_db"]:+.1f} dB')
 for w in warn:print('注意：'+w)
 for r in man['flagged_segments']:print(f'  第{r["id"]}段：{"；".join(r["flags"])}（{r["chars_per_min"]}字/分，同类段落中位数{r["part_median_chars_per_min"]}）')

def main(argv=None):
 ap=argparse.ArgumentParser(description=__doc__,formatter_class=argparse.RawDescriptionHelpFormatter);sub=ap.add_subparsers(dest='cmd',required=True)
 s=sub.add_parser('segment',help='把讲稿切成适合 TTS 的段落');s.add_argument('script');s.add_argument('--out')
 s.add_argument('--max-chars',type=int,default=120);s.add_argument('--sentence-pause',type=float,default=1.0);s.add_argument('--paragraph-pause',type=float,default=2.5)
 s.add_argument('--turn-pause',type=float,default=1.1,help='对谈换人时的停顿')
 s.add_argument('--fade-from',type=float,default=0.7,help='渐弱段起点（按字数比例）');s.add_argument('--fade-pause-scale',type=float,default=1.5)
 s.add_argument('--head',type=float,default=1.5);s.add_argument('--tail',type=float,default=4.0)
 m=sub.add_parser('assemble',help='把生成好的分段音频拼成成品');m.add_argument('workdir');m.add_argument('--allow-missing',action='store_true')
 a=ap.parse_args(argv)
 (segment if a.cmd=='segment' else assemble)(a)

if __name__=='__main__':main()
