from pathlib import Path
import numpy as np,soundfile as sf,json,subprocess
from scipy.signal import resample_poly
R=Path(__file__).resolve().parent;sr=48000;n=30*sr;t=np.arange(n)/sr
# Original, quiet tonal bed. No third-party music.
bed=np.zeros(n)
for k,f in enumerate([110,164.8138,220,293.6648,329.6276]):
 env=(.6+.4*np.sin(t*.13+k))*.007
 bed+=env*(np.sin(2*np.pi*f*t+.08*np.sin(t*.3))+ .22*np.sin(2*np.pi*f*2*t))
fade=np.minimum(1,t/2)*np.minimum(1,(30-t)/2);bed*=fade
out=np.stack([bed,bed*.94],axis=1)
# CC0 rain already in the product library.
rain=R/'assets/rain.wav'
subprocess.run(['ffmpeg','-v','error','-y','-i','D:/sleep/sleep-mvp/apps/client/public/content-test/audio/nature-rain-01.mp3','-t','30','-ar',str(sr),'-ac','2',str(rain)],check=True)
y,fs=sf.read(rain);y=y[:n];y=y/(max(.01,np.max(np.abs(y))))*.034
out[:len(y)]+=y*fade[:len(y),None]
for row in json.loads((R/'assets/voice.json').read_text(encoding='utf-8')):
 y,fs=sf.read(R/'assets'/row['file']);y=y.mean(axis=1) if y.ndim==2 else y
 y=resample_poly(y,sr,fs);y=y*.66/max(.01,np.max(np.abs(y)))
 start=int(sr*row['start']);length=min(len(y),n-start)
 out[start:start+length]+=y[:length,None]
sf.write(R/'assets/mix.wav',out,sr,subtype='PCM_24')
subprocess.run(['ffmpeg','-v','error','-y','-i',str(R/'assets/mix.wav'),'-af','loudnorm=I=-16:TP=-1.5:LRA=7,afade=t=out:st=29.3:d=0.7','-ar','48000',str(R/'配音与声景.wav')],check=True)
print('30-second narration and soundscape ready',flush=True)
