"""排时间轴 + 混音。Run with D:\\sleep\\tts\\.venv\\Scripts\\python.
  mix.py --timeline   按去静音后的时长写 timeline.json
  mix.py              混音并做响度归一，输出 mix.wav
"""
from pathlib import Path
import json,subprocess,sys
import numpy as np,soundfile as sf
from scipy.signal import resample_poly
R=Path(__file__).resolve().parent;C=R/'cache';C.mkdir(exist_ok=True)
APP=Path('D:/sleep/sleep-mvp/apps/client/public/content-test/audio')
PIANO=Path('D:/sleep/sleep-mvp/content-work/expansion-2026-10-29/assets/distribution/music-piano-01.mp3')
SR=48000;ROWS=json.loads((R/'script.json').read_text(encoding='utf-8'))
def speech(path):
 """Mono, silence trimmed at both ends, 25 ms edge fades, active level set to -20 dBFS."""
 y,fs=sf.read(path,dtype='float32');y=y.mean(axis=1) if y.ndim==2 else y
 if fs!=SR:y=resample_poly(y,SR,fs).astype('float32')
 frame=int(.02*SR);rms=np.sqrt(np.convolve(y*y,np.ones(frame)/frame,'same'));on=np.where(rms>rms.max()*.05)[0]
 y=y[max(0,on[0]-int(.03*SR)):min(len(y),on[-1]+int(.09*SR))]
 k=int(.025*SR);y[:k]*=np.linspace(0,1,k);y[-k:]*=np.linspace(1,0,k)
 active=rms[on[0]:on[-1]];level=np.sqrt(np.mean(active[active>rms.max()*.1]**2))
 return y*(10**(-20/20)/level)
GAP={'n1':.55,'s1':.6,'s2':.6,'s3':.6,'s4':.6,'s5':.85,'n2':.75}
if '--timeline' in sys.argv:
 t=.25;out=[]
 for row in ROWS:
  d=len(speech(R/'voice'/f"{row['id']}.wav"))/SR;out.append(dict(row,at=round(t,3),dur=round(d,3)));t+=d+GAP.get(row['id'],0)
 total=round(t+1.3,2);(R/'timeline.json').write_text(json.dumps(dict(total=total,rows=out),ensure_ascii=False,indent=1),encoding='utf-8')
 for r in out:print(r['id'],r['voice'],r['at'],r['dur'])
 print('total',total);sys.exit()
T=json.loads((R/'timeline.json').read_text(encoding='utf-8'));DUR=T['total'];N=int(DUR*SR);rows={r['id']:r for r in T['rows']}
def load(path):
 out=C/f'{Path(path).stem}.wav'
 if not out.exists():subprocess.run(['ffmpeg','-v','error','-y','-i',str(path),'-t','120','-ar',str(SR),'-ac','2',str(out)],check=True)
 y,_=sf.read(out,dtype='float32');return np.resize(y,(N+1,2))
def curve(p):
 xs,ys=zip(*p);return np.interp(np.arange(N)/SR,xs,ys).astype('float32')
voice=np.zeros(N,'float32')
for r in T['rows']:
 y=speech(R/'voice'/f"{r['id']}.wav");i=int(r['at']*SR);voice[i:i+len(y)]+=y[:max(0,N-i)]
piano=load(PIANO);piano=piano/np.abs(piano).max()*.15
rain=load(APP/'nature-rain-01.mp3');rain=rain*(.1/float(np.sqrt((rain*rain).mean())))
n2,n3=rows['n2'],rows['n3']
g=curve([(0,.3),(n2['at']-.5,.3),(n2['at']+.6,.6),(n3['at']-.3,.6),(n3['at']+.6,0),(DUR,0)])
env=np.abs(voice);e=np.zeros(N,'float32');last=0.;a=np.exp(-1/(.09*SR));r_=np.exp(-1/(.5*SR))
for i,v in enumerate(env):
 last=a*last+(1-a)*v if v>last else r_*last+(1-r_)*v;e[i]=last
duck=1-.45*np.clip(e/.05,0,1)
fade=curve([(0,0),(.4,1),(DUR-1.2,1),(DUR-.05,0),(DUR,0)])
mix=(rain[:N]*g[:,None]+piano[:N])*duck[:,None]*fade[:,None]+np.stack([voice,voice],axis=1)
raw=C/'mix-raw.wav';sf.write(raw,mix,SR,subtype='FLOAT')
log=subprocess.run(['ffmpeg','-hide_banner','-i',str(raw),'-af','loudnorm=I=-16:TP=-1.5:LRA=11:print_format=json','-f','null','-'],capture_output=True,encoding='utf-8',errors='ignore').stderr
m=json.loads(log[log.rindex('{'):log.rindex('}')+1])
subprocess.run(['ffmpeg','-v','error','-y','-i',str(raw),'-af',f"loudnorm=I=-16:TP=-1.5:LRA=11:measured_I={m['input_i']}:measured_TP={m['input_tp']}:measured_LRA={m['input_lra']}:measured_thresh={m['input_thresh']}:linear=true,aresample=48000",'-c:a','pcm_s24le',str(R/'mix.wav')],check=True)
print('measured',m['input_i'],m['input_tp'],'->',m['output_i'],m['output_tp'],m.get('normalization_type'))
