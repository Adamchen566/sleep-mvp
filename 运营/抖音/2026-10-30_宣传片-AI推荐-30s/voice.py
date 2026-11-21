from pathlib import Path
import sys,json,time
import numpy as np
import soundfile as sf
import torch
from qwen_tts import Qwen3TTSModel
ROOT=Path(__file__).resolve().parent
V=Path('D:/sleep/sleep-mvp/content-work/lectures/voices/御姐音')
model=Qwen3TTSModel.from_pretrained('D:/sleep/tts/models/Qwen3-TTS-12Hz-1.7B-Base',device_map='cuda:0',dtype=torch.bfloat16,attn_implementation='sdpa')
prompt=model.create_voice_clone_prompt(ref_audio=str(V/'identity.wav'),ref_text=(V/'identity.txt').read_text(encoding='utf-8').strip())
lines=[
 (0.7,'夜深了，脑海还停不下来？'),
 (5.1,'告诉眠屿，今晚的状态，和你喜欢的声音。'),
 (12.0,'让AI，为你推荐一组适合此刻的声景。'),
 (19.0,'轻轻调整，听见自己的节奏。'),
 (25.0,'眠屿。把夜晚，交给懂你的声音。')]
meta=[]
for i,(start,text) in enumerate(lines):
 torch.manual_seed(888+i)
 wavs,sr=model.generate_voice_clone(text=text,language='Chinese',voice_clone_prompt=prompt,max_new_tokens=600)
 a=wavs[0];sf.write(ROOT/'assets'/f'voice-{i}.wav',a,sr)
 meta.append(dict(start=start,text=text,duration=len(a)/sr,file=f'voice-{i}.wav'))
 print(json.dumps(meta[-1],ensure_ascii=False),flush=True)
(ROOT/'assets/voice.json').write_text(json.dumps(meta,ensure_ascii=False,indent=2),encoding='utf-8')
