"""声音跟着画面走：三层声音的音量来自录制时 App 里每帧的真实音量（frames.json）。Run with D:\\sleep\\tts\\.venv\\Scripts\\python.
  mix.py --measure   只打印去静音后的旁白与节目片段时长
  mix.py             混音并响度归一，输出 assets/mix.wav
"""
from pathlib import Path
import json,subprocess,sys
import numpy as np,soundfile as sf
from scipy.signal import resample_poly,lfilter
R=Path(__file__).resolve().parent;A=R/'assets';C=A/'cache';C.mkdir(parents=True,exist_ok=True)
APP=Path('D:/sleep/sleep-mvp/apps/client/public/content-test/audio');LECT=Path('D:/sleep/sleep-mvp/content-work/lectures/audio')
PIANO=Path('D:/sleep/sleep-mvp/content-work/expansion-2026-10-29/assets/distribution/music-piano-01.mp3')
SR=48000;DUR=30;N=DUR*SR;T=json.loads((R/'timeline.json').read_text(encoding='utf-8'))
def load(path,start=0,seconds=DUR+2):
 """Decodes to stereo 48 kHz, starting at `start` seconds; shorter files repeat."""
 out=C/f'{Path(path).stem}-{start}.wav'
 if not out.exists():subprocess.run(['ffmpeg','-v','error','-y','-ss',str(start),'-i',str(path),'-t',str(seconds),'-ar',str(SR),'-ac','2',str(out)],check=True)
 y,_=sf.read(out,dtype='float32');return np.resize(y,(int(seconds*SR),2))
def speech(path):
 """Mono, silence trimmed at both ends, 25 ms edge fades, active level set to -20 dBFS."""
 y,fs=sf.read(path,dtype='float32');y=y.mean(axis=1) if y.ndim==2 else y
 if fs!=SR:y=resample_poly(y,SR,fs).astype('float32')
 frame=int(.02*SR);rms=np.sqrt(np.convolve(y*y,np.ones(frame)/frame,'same'));on=np.where(rms>rms.max()*.05)[0]
 y=y[max(0,on[0]-int(.03*SR)):min(len(y),on[-1]+int(.09*SR))]
 k=int(.025*SR);y[:k]*=np.linspace(0,1,k);y[-k:]*=np.linspace(1,0,k)
 active=rms[on[0]:on[-1]];level=np.sqrt(np.mean(active[active>rms.max()*.1]**2))
 return y*(10**(-20/20)/level)
LINES={c['key']:A/'voice'/f"{c['key']}.wav" for c in T['voice']}
SHOW=[LECT/i['src'] for i in T['show']['items']]
if '--measure' in sys.argv:
 for k,p in LINES.items():print(k,round(len(speech(p))/SR,2))
 for i,p in zip(T['show']['items'],SHOW):print(i['line'],round(len(speech(p))/SR,2))
 sys.exit()
def curve(points):
 """Piecewise-linear gain over the whole film from (seconds, gain) pairs."""
 xs,ys=zip(*points);return np.interp(np.arange(N)/SR,xs,ys).astype('float32')
def smooth(g,tau):
 a=np.exp(-1/(tau*SR));return lfilter([1-a],[1,-a],g,zi=[g[0]*a])[0].astype('float32')
# Narration and programme excerpts.
voice=np.zeros(N,'float32')
def place(y,at):
 i=int(at*SR);j=min(N,i+len(y));voice[i:j]+=y[:j-i]
for c in T['voice']:place(speech(LINES[c['key']]),c['at'])
for item,p in zip(T['show']['items'],SHOW):place(speech(p),item['at'])
# Sounds the app is playing, at the volume the app shows on each frame.
frames=json.loads((R/'frames.json').read_text(encoding='utf-8'))
ids=sorted({i for f in frames for i,_ in f});bed=np.zeros((N,2),'float32');weight={'nature-rain-01':.85,'noise-brown-02':.4,'asmr-brushing-02':.35}
for id_ in ids:
 vols=np.array([next((v for i,v in f if i==id_),0)/100 for f in frames],'float32')
 g=smooth(np.repeat(vols,SR//30)[:N],.06)*weight.get(id_,.35)
 # The rain is what first answers the opening; it fades in before the listener taps, at the level it then keeps.
 if id_=='nature-rain-01':g=np.maximum(g,curve([(0,0),(T['sink']-.1,0),(T['sink']+1.2,.5),(T['tapMood'],.5),(T['tapMood']+.4,0),(DUR,0)]))
 y=load(APP/f'{id_}.mp3');y=y*(.1/max(1e-4,float(np.sqrt((y*y).mean()))))  # -20 dB average at unity, whatever the file's level
 bed+=y[:N]*g[:,None]
# Ticking clock until the thoughts sink.
clock=load(APP/'asmr-clock-01.mp3');clock=clock/max(.01,np.abs(clock).max())*.6
clock=clock[:N]*curve([(0,.3),(.5,1),(T['sink']-.2,1),(T['sink']+.9,0),(DUR,0)])[:,None]
# A quiet CC0 piano under the middle of the film.
piano=load(PIANO,T.get('pianoFrom',0));piano=piano/max(.01,np.abs(piano).max())*.2
piano=piano[:N]*curve([(0,0),(T['sink']+.6,0),(T['tapMood']+.5,1),(T['dim'][0]-.3,1),(T['dim'][1]+.2,.42),(DUR-1,.42),(DUR-.1,0),(DUR,0)])[:,None]
# Duck under speech; the bed goes when the timer scene says it goes.
env=np.abs(voice);a=np.exp(-1/(.09*SR));r=np.exp(-1/(.5*SR));e=np.zeros(N,'float32');last=0.
for i,v in enumerate(env):
 last=a*last+(1-a)*v if v>last else r*last+(1-r)*v;e[i]=last
duck=1-.5*np.clip(e/.05,0,1)
leave=curve([(0,1),(T['dim'][0]-.4,1),(T['dim'][1]-.1,0),(DUR,0)])
mix=(bed*leave[:,None]+piano)*duck[:,None]+clock+np.stack([voice,voice],axis=1)
mix*=curve([(0,1),(DUR-.25,1),(DUR,0)])[:,None]
print('peak before loudness',round(float(np.abs(mix).max()),3))
raw=C/'mix-raw.wav';sf.write(raw,mix,SR,subtype='FLOAT')
# Two-pass loudness, linear so the quiet ending stays quiet.
log=subprocess.run(['ffmpeg','-hide_banner','-i',str(raw),'-af','loudnorm=I=-16:TP=-1.5:LRA=11:print_format=json','-f','null','-'],capture_output=True,text=True).stderr
m=json.loads(log[log.rindex('{'):log.rindex('}')+1])
subprocess.run(['ffmpeg','-v','error','-y','-i',str(raw),'-af',f"loudnorm=I=-16:TP=-1.5:LRA=11:measured_I={m['input_i']}:measured_TP={m['input_tp']}:measured_LRA={m['input_lra']}:measured_thresh={m['input_thresh']}:linear=true,aresample=48000",'-t',str(DUR),'-c:a','pcm_s24le',str(A/'mix.wav')],check=True)
print('measured',m['input_i'],m['input_tp'],m['input_lra'],'->',m['output_i'],m['output_tp'],m.get('normalization_type'))
