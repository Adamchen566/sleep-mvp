"""旁白：用选定的聊天人设录音克隆，每行一个文件，已生成的跳过。python voice.py <候选名> [--cpu] [--only id,id]。时长明显异常的自动换种子重录。"""
from pathlib import Path
import argparse,json,time
import numpy as np,soundfile as sf,torch
from qwen_tts import Qwen3TTSModel
R=Path(__file__).resolve().parent;OUT=R/'voice';OUT.mkdir(exist_ok=True)
a=argparse.ArgumentParser();a.add_argument('cand');a.add_argument('--cpu',action='store_true');a.add_argument('--threads',type=int,default=14);a.add_argument('--only',default='');a=a.parse_args()
if a.threads:torch.set_num_threads(a.threads)
kw=dict(device_map='cpu',dtype=torch.float32) if a.cpu else dict(device_map='cuda:0',dtype=torch.bfloat16,attn_implementation='sdpa')
meta=json.loads((R/'voice-candidates'/'candidates.json').read_text(encoding='utf-8'))[a.cand]
m=Qwen3TTSModel.from_pretrained('D:/sleep/tts/models/Qwen3-TTS-12Hz-1.7B-Base',**kw)
prompt=m.create_voice_clone_prompt(ref_audio=str(R/'voice-candidates'/f'{a.cand}.wav'),ref_text=meta['text'])
only=set(filter(None,a.only.split(',')))
for i,row in enumerate(json.loads((R/'script.json').read_text(encoding='utf-8'))):
 if 'text' not in row or (only and row['id'] not in only) or (not only and (OUT/f"{row['id']}.wav").exists()):continue
 chars=sum(c.isalnum() for c in row['text']);best=None
 for take in range(3):
  torch.manual_seed(1031+i*7+take);t=time.time()
  wavs,sr=m.generate_voice_clone(text=row['text'],language='Chinese',voice_clone_prompt=prompt,max_new_tokens=900)
  y=np.asarray(wavs[0],dtype=np.float32);cpm=chars/(len(y)/sr)*60;off=max(0,130-cpm)+max(0,cpm-340)
  print(row['id'],'take',take,round(len(y)/sr,1),'s',round(cpm),'cpm took',round(time.time()-t),flush=True)
  if best is None or off<best[0]:best=(off,y)
  if off==0:break
 sf.write(OUT/f"{row['id']}.wav",best[1],sr)
