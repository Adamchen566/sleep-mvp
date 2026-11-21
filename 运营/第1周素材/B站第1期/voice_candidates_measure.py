"""量候选的音高、起伏、语速和句内停顿，用来排序，不代替试听。"""
from pathlib import Path
import json,sys
import numpy as np,librosa
R=Path(__file__).resolve().parent;OUT=R/'voice-candidates'
def measure(path,chars):
 y,sr=librosa.load(str(path),sr=24000);y,_=librosa.effects.trim(y,top_db=40)
 f0,vf,_=librosa.pyin(y,fmin=65,fmax=420,sr=sr,frame_length=1024);f=f0[vf&~np.isnan(f0)]
 hop=256;rms=librosa.feature.rms(y=y,hop_length=hop)[0];quiet=rms<rms.max()*.06
 runs=[];n=0
 for q in quiet:
  if q:n+=1
  else:
   if n*hop/sr>=.12:runs.append(n*hop/sr)
   n=0
 # 局部音高变化：每 0.5 秒窗内的半音跨度，越大越不平
 st=12*np.log2(f/np.median(f));w=int(.5*sr/hop);local=[np.percentile(st[i:i+w],95)-np.percentile(st[i:i+w],5) for i in range(0,max(1,len(st)-w),w)]
 return dict(sec=round(len(y)/sr,1),f0=round(float(np.median(f))),p5=round(float(np.percentile(f,5))),p95=round(float(np.percentile(f,95))),range_st=round(float(np.percentile(st,95)-np.percentile(st,5)),1),local_st=round(float(np.mean(local)),1),cpm=round(chars/(len(y)/sr)*60),pauses=len(runs),pause_sd=round(float(np.std(runs)) if runs else 0,2))
if __name__=='__main__':
 meta=json.loads((OUT/'candidates.json').read_text(encoding='utf-8'))
 for k,v in meta.items():
  p=OUT/f'{k}.wav'
  if p.exists():
   chars=sum(c.isalnum() for c in v['text']);print(k,measure(p,chars))
