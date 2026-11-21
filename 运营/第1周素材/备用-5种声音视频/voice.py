"""五位主播各读一句：克隆音色用 Base 模型，老奶奶音按它的设定用 VoiceDesign 直接生成。Runs in D:\\sleep\\tts\\.venv; 显存被占用时用 --cpu。"""
from pathlib import Path
import argparse,json,time
import numpy as np,soundfile as sf,torch
from qwen_tts import Qwen3TTSModel
R=Path(__file__).resolve().parent;OUT=R/'voice';OUT.mkdir(exist_ok=True)
VOICES=Path('D:/sleep/sleep-mvp/content-work/lectures/voices');MODELS=Path('D:/sleep/tts/models')
a=argparse.ArgumentParser();a.add_argument('--cpu',action='store_true');a=a.parse_args()
kw=dict(device_map='cpu',dtype=torch.float32) if a.cpu else dict(device_map='cuda:0',dtype=torch.bfloat16,attn_implementation='sdpa')
rows=[r for r in json.loads((R/'script.json').read_text(encoding='utf-8')) if not (OUT/f"{r['id']}.wav").exists()]
cfg={n:json.loads((VOICES/n/'voice.json').read_text(encoding='utf-8')) for n in {r['voice'] for r in rows}}
def save(r,wavs,sr,t):
 sf.write(OUT/f"{r['id']}.wav",np.asarray(wavs[0],dtype=np.float32),sr);print(r['id'],round(len(wavs[0])/sr,2),'took',round(time.time()-t),flush=True)
clones=[r for r in rows if cfg[r['voice']].get('mode','clone')=='clone']
if clones:
 m=Qwen3TTSModel.from_pretrained(str(MODELS/'Qwen3-TTS-12Hz-1.7B-Base'),**kw);prompts={}
 for r in clones:
  n=r['voice'];d=VOICES/n
  prompts.setdefault(n,m.create_voice_clone_prompt(ref_audio=str(d/'identity.wav'),ref_text=(d/'identity.txt').read_text(encoding='utf-8').strip()))
  torch.manual_seed(cfg[n]['clone']['seed']);t=time.time()
  wavs,sr=m.generate_voice_clone(text=r['text'],language='Chinese',voice_clone_prompt=prompts[n],max_new_tokens=900);save(r,wavs,sr,t)
 del m
designs=[r for r in rows if cfg[r['voice']].get('mode','clone')=='design']
if designs:
 m=Qwen3TTSModel.from_pretrained(str(MODELS/'Qwen3-TTS-12Hz-1.7B-VoiceDesign'),**kw)
 for r in designs:
  dn=cfg[r['voice']]['design_narration'];torch.manual_seed(dn['seed']);t=time.time()
  wavs,sr=m.generate_voice_design(text=r['text'],language='Chinese',instruct=dn['instruct'],max_new_tokens=900);save(r,wavs,sr,t)
