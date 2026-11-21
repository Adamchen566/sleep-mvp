"""旁白排时间轴 + 混音。Run with D:\\sleep\\tts\\.venv\\Scripts\\python.
  mix.py --timeline   按旁白实际时长写 timeline.json（画面和字幕都按它走）
  mix.py              混音并做响度归一，输出 mix.wav 和 字幕.srt
"""
from pathlib import Path
import json,re,subprocess,sys
import numpy as np,soundfile as sf
from scipy.signal import resample_poly
R=Path(__file__).resolve().parent;C=R/'cache';C.mkdir(exist_ok=True)
APP=Path('D:/sleep/sleep-mvp/apps/client/public/content-test/audio');V=Path('D:/sleep/sleep-mvp/content-work/lectures/voices')
GUITAR=Path('D:/sleep/sleep-mvp/content-work/expansion-2026-10-29/assets/distribution/music-guitar-01.mp3')
SR=48000;ROWS=json.loads((R/'script.json').read_text(encoding='utf-8'))
def load_mono(path):
 y,fs=sf.read(path,dtype='float32');y=y.mean(axis=1) if y.ndim==2 else y
 return resample_poly(y,SR,fs).astype('float32') if fs!=SR else y
def active(y):
 frame=int(.02*SR);rms=np.sqrt(np.convolve(y*y,np.ones(frame)/frame,'same'));return rms
def trim(y,tail=.12):
 rms=active(y);on=np.where(rms>rms.max()*.04)[0];y=y[max(0,on[0]-int(.04*SR)):min(len(y),on[-1]+int(tail*SR))]
 k=int(.02*SR);y=y.copy();y[:k]*=np.linspace(0,1,k);y[-k:]*=np.linspace(1,0,k);return y
def level(y,target=-20,strength=1.0):
 rms=active(y);a=rms[rms>rms.max()*.1];l=float(np.sqrt(np.mean(a**2)));return y*10**((target-20*np.log10(l))*strength/20)
def first_part(y,fraction):
 """Cut at the silence nearest the given fraction of the clip, so an old clip stops on a sentence end."""
 rms=active(y);q=rms<rms.max()*.05;gaps=[];s=None
 for i,v in enumerate(q):
  if v and s is None:s=i
  if not v and s is not None:
   if (i-s)/SR>=.12:gaps.append((s+i)//2)
   s=None
 want=len(y)*fraction;cut=min(gaps,key=lambda g:abs(g-want)) if gaps else int(want)
 return trim(y[:cut])
def deep_source():
 d=V/'青年音'/'candidates-r1';return min(d.glob('cand-*.wav'),key=lambda p:f0(load_mono(p)))
def f0(y):
 import librosa
 x=resample_poly(y,24000,SR);f,vf,_=librosa.pyin(x,fmin=55,fmax=420,sr=24000,frame_length=2048);return float(np.nanmedian(f[vf]))
def old_clip(name):
 if name=='v1':return level(trim(load_mono(R/'voice-v1'/'a1.wav')))
 if name=='deep':return level(first_part(trim(load_mono(deep_source())),.36))
 if name=='young':return level(first_part(trim(load_mono(V/'青年音'/'identity.wav')),.36))
 if name=='elder':return level(first_part(trim(load_mono(V/'老教授音'/'identity.wav')),.44))
def clip(row):
 if row.get('clip'):return old_clip(row['clip'])
 return level(trim(load_mono(R/'voice'/f"{row['id']}.wav")),strength=.7)  # Keep some of each take's own loudness, so lines do not all sit at one level.
def split_cues(row,y):
 """Sentences timed by characters, then snapped to the nearest real pause."""
 text=row.get('sub') or row.get('text');parts=[p for p in re.findall(r'[^。？！…]+[。？！…]*',text) if p.strip()]
 out=[]
 for p in parts:
  if len(p)<=25:out.append(p);continue
  buf=''
  for s in re.findall(r'[^，、：]+[，、：]?',p):
   if len(buf)+len(s)>25 and buf:out.append(buf);buf=s
   else:buf+=s
  if buf:out.append(buf)
 count=lambda s:max(1,sum(c.isalnum() for c in s));total=sum(count(p) for p in out);d=len(y)/SR
 rms=active(y);q=rms<rms.max()*.06;gaps=[];s=None
 for i,v in enumerate(q):
  if v and s is None:s=i
  if not v and s is not None:
   if (i-s)/SR>=.08:gaps.append((s+i)/2/SR)
   s=None
 at=0.;acc=0;cues=[]
 for i,p in enumerate(out):
  acc+=count(p);end=d*acc/total
  if i<len(out)-1 and gaps:
   near=min(gaps,key=lambda g:abs(g-end))
   if abs(near-end)<.55:end=near
  else:end=d if i==len(out)-1 else end
  cues.append(dict(text=p.rstrip('，、：。'),a=round(at,3),b=round(end,3)));at=end
 return cues
AFTER={'s0a':.25,'s0b':.3,'s0d':.65,'s1c':.55,'s1d':1.0,'s1e':.9,'s2b':.5,'s2c':.3,'s2d':.25,'s2e':.3,'s2g':.45,'s2h':.15,'s2i':.25,'s2j':.25,'s2k':.7,'s2n':.6,'s3a':.45,'s3b':.5,'s3c':.8,'s3g':.6,'s4c':.35,'s4d':.7,'s5c':.55,'s5d':.3}
LEAD={'s3c':0,'s2e':.1}
if '--timeline' in sys.argv:
 t=.25;out=[];hz={}
 for i,row in enumerate(ROWS):
  y=clip(row);d=len(y)/SR;r=dict(row,at=round(t,3),dur=round(d,3))
  if row.get('clip'):
   n=64;step=max(1,len(y)//n);r['peaks']=[round(float(np.sqrt(np.mean(y[j*step:(j+1)*step]**2))),4) for j in range(n)]
   if row['clip'] in('deep','young'):hz[row['clip']]=round(f0(y))
   if 'cues' not in r:r['cues']=[dict(text=row['sub'].rstrip('。'),a=0,b=round(d,3))]
  else:r['cues']=split_cues(row,y)
  out.append(r)
  nxt=ROWS[i+1]['scene'] if i+1<len(ROWS) else None
  t+=d+AFTER.get(row['id'],.2)
 for r in out:
  if r.get('label'):r['label']=r['label'].replace('{deep_hz}',str(hz.get('deep',''))).replace('{young_hz}',str(hz.get('young','')))
 total=round(t+2.2,2);(R/'timeline.json').write_text(json.dumps(dict(total=total,hz=hz,rows=out),ensure_ascii=False,indent=1),encoding='utf-8')
 print('total',total,'hz',hz);sys.exit()
T=json.loads((R/'timeline.json').read_text(encoding='utf-8'));DUR=T['total'];N=int(DUR*SR);rows={r['id']:r for r in T['rows']}
def load(path,seconds):
 out=C/f'{Path(path).stem}.wav'
 if not out.exists():subprocess.run(['ffmpeg','-v','error','-y','-i',str(path),'-t','280','-ar',str(SR),'-ac','2',str(out)],check=True)
 y,_=sf.read(out,dtype='float32');return np.resize(y,(int(seconds*SR)+1,2))
def curve(points):
 xs,ys=zip(*points);return np.interp(np.arange(N)/SR,xs,ys).astype('float32')
voice=np.zeros(N,'float32')
for r in T['rows']:
 y=clip(r);i=int(r['at']*SR);voice[i:i+len(y)]+=y[:max(0,N-i)]
d1,d2=rows['s1d'],rows['s1e']
pinch0=d1['at']+d1['dur']*.62;pinch1=d1['at']+d1['dur']+.5  # same anchors as the phone in page.js
rain=load(APP/'nature-rain-01.mp3',DUR);rain=rain*(.1/float(np.sqrt((rain*rain).mean())))
g=curve([(0,0),(d1['at']-.3,0),(d1['at']+.4,.3),(pinch0,.3),(pinch1,.7),(d2['at'],.7),(d2['at']+d2['dur'],.32),(rows['s2a']['at']-.1,.05),(rows['s2a']['at']+.1,0),(DUR,0)])
# Guitar stays quiet and stops under the played clips, so the listener hears them clean.
guitar=load(GUITAR,DUR);guitar=guitar*(.05/float(np.sqrt((guitar*guitar).mean())))
points=[(0,0),(rows['s1a']['at']-.4,0),(rows['s1a']['at'],1)]
for r in T['rows']:
 if r.get('clip') and r['at']>rows['s1a']['at']:points+=[(r['at']-.2,1),(r['at'],0),(r['at']+r['dur'],0),(r['at']+r['dur']+.4,1)]
points+=[(DUR-2.2,1),(DUR-.2,0),(DUR,0)];mg=curve(sorted(points))
env=np.abs(voice);e=np.zeros(N,'float32');last=0.;a=np.exp(-1/(.08*SR));r_=np.exp(-1/(.4*SR))
for i,v in enumerate(env):
 last=a*last+(1-a)*v if v>last else r_*last+(1-r_)*v;e[i]=last
duck=1-.4*np.clip(e/.05,0,1)
bed=(rain[:N]*g[:,None]+guitar[:N]*mg[:,None])*duck[:,None]
np.random.seed(1);room=(np.random.randn(N)*10**(-66/20)).astype('float32')  # Faint room tone, so the gaps between lines are not digital silence.
mix=bed+np.stack([voice+room,voice+room],axis=1)
raw=C/'mix-raw.wav';sf.write(raw,mix,SR,subtype='FLOAT')
log=subprocess.run(['ffmpeg','-hide_banner','-i',str(raw),'-af','loudnorm=I=-16:TP=-1.5:LRA=11:print_format=json','-f','null','-'],capture_output=True,encoding='utf-8',errors='ignore').stderr
m=json.loads(log[log.rindex('{'):log.rindex('}')+1])
subprocess.run(['ffmpeg','-v','error','-y','-i',str(raw),'-af',f"loudnorm=I=-16:TP=-1.5:LRA=11:measured_I={m['input_i']}:measured_TP={m['input_tp']}:measured_LRA={m['input_lra']}:measured_thresh={m['input_thresh']}:linear=true,aresample=48000",'-c:a','pcm_s24le',str(R/'mix.wav')],check=True)
print('measured',m['input_i'],m['input_tp'],'->',m['output_i'],m['output_tp'],m.get('normalization_type'))
def ts(s):return f'{int(s//3600):02d}:{int(s%3600//60):02d}:{int(s%60):02d},{int(s*1000%1000):03d}'
srt=[];n=1
for r in T['rows']:
 for c in r['cues']:
  srt.append(f"{n}\n{ts(r['at']+c['a'])} --> {ts(r['at']+c['b'])}\n{c['text']}\n");n+=1
(R/'字幕.srt').write_text('\n'.join(srt),encoding='utf-8')
