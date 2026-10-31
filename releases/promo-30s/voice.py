"""旁白：用现有的「御姐音」身份录音克隆朗读。Runs in D:\\sleep\\tts\\.venv; 显存被占用时用 --cpu。"""
from pathlib import Path
import argparse,json,time
import numpy as np,soundfile as sf,torch
from qwen_tts import Qwen3TTSModel
R=Path(__file__).resolve().parent;OUT=R/'assets'/'voice';OUT.mkdir(parents=True,exist_ok=True)
V=Path('D:/sleep/sleep-mvp/content-work/lectures/voices/御姐音')
LINES={'l1':'又到这个点了，脑子还没下班。','l2':'告诉眠屿，今晚怎么了。','l3':'它替你配好一组声音。','l4':'哪个好听，就把它放大。','l6':'定好时间。睡着以后，声音自己会走。','l7':'眠屿。沉下去，慢慢地。'}
a=argparse.ArgumentParser();a.add_argument('--cpu',action='store_true');a.add_argument('--only');a=a.parse_args()
only=set(a.only.split(',')) if a.only else None
kw=dict(device_map='cpu',dtype=torch.float32) if a.cpu else dict(device_map='cuda:0',dtype=torch.bfloat16,attn_implementation='sdpa')
t=time.time();m=Qwen3TTSModel.from_pretrained('D:/sleep/tts/models/Qwen3-TTS-12Hz-1.7B-Base',**kw);print('loaded',round(time.time()-t),flush=True)
prompt=m.create_voice_clone_prompt(ref_audio=str(V/'identity.wav'),ref_text=(V/'identity.txt').read_text(encoding='utf-8').strip())
meta=json.loads((OUT/'voice.json').read_text(encoding='utf-8')) if (OUT/'voice.json').is_file() else {}
for i,(key,text) in enumerate(LINES.items()):
 if only and key not in only:continue
 torch.manual_seed(1032+i)
 t=time.time();wavs,sr=m.generate_voice_clone(text=text,language='Chinese',voice_clone_prompt=prompt,max_new_tokens=500)
 y=np.asarray(wavs[0],dtype=np.float32);sf.write(OUT/f'{key}.wav',y,sr)
 meta[key]=dict(text=text,seconds=round(len(y)/sr,3),seed=1032+i);print(key,meta[key],'took',round(time.time()-t),flush=True)
 (OUT/'voice.json').write_text(json.dumps(meta,ensure_ascii=False,indent=1),encoding='utf-8')
