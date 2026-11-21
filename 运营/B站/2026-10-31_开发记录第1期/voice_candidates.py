"""旁白候选：不用助眠身份录音，按聊天人设重新设计，读同一段新稿，量起伏和停顿。Runs in D:\\sleep\\tts\\.venv."""
from pathlib import Path
import argparse,json,time
import numpy as np,soundfile as sf,torch
from qwen_tts import Qwen3TTSModel
R=Path(__file__).resolve().parent;OUT=R/'voice-candidates';OUT.mkdir(exist_ok=True)
TEXT='我想要一个温柔的年轻小哥，结果出来这个……这谁啊？这是一位大爷吧。后来我才发现，你跟它说慢一点，它根本不理你。你得跟它说，你是个爷爷，在哄孙子睡觉。诶，它自己就慢下来了。'
TAIL='不要播音腔，不要主持人腔，不要字正腔圆，不要朗读感，不要低音炮，不要气泡音，不要嘎吱声。'
PERSONAS={
 'A':'二十八岁左右的年轻男生，音调中等，声音干净，有点懒洋洋的。他正跟老朋友吐槽自己做的项目，想到哪说到哪，带着笑和一点自嘲，语速偏快，有时候突然停一下，有时候一口气带过去，完全不像在念稿。',
 'B':'三十岁左右的程序员，男声，音调中等，普通人的嗓音，不算好听但很真实。他在录一期视频，放松地讲自己踩过的坑，讲到好笑的地方自己忍不住笑，语气有高有低，句子说得碎，像平时说话一样。',
 'C':'二十多岁的年轻女生，音调中等，普通人的嗓音，爽快利落，有点幽默。她正跟朋友讲自己做项目时遇到的离谱事，边说边笑，语速偏快，语气起伏很大，一点也不端着，像平时聊天一样。',
}
a=argparse.ArgumentParser();a.add_argument('--seeds',type=int,default=3);a.add_argument('--threads',type=int,default=0);a=a.parse_args()
if a.threads:torch.set_num_threads(a.threads)
m=Qwen3TTSModel.from_pretrained('D:/sleep/tts/models/Qwen3-TTS-12Hz-1.7B-VoiceDesign',device_map='cpu',dtype=torch.float32)
meta={}
for k,p in PERSONAS.items():
 for s in range(a.seeds):
  f=OUT/f'{k}{s+1}.wav';seed=20261031+s;meta[f.stem]=dict(instruct=p+TAIL,seed=seed,text=TEXT)
  if f.exists():continue
  torch.manual_seed(seed);t=time.time()
  wavs,sr=m.generate_voice_design(text=TEXT,language='Chinese',instruct=p+TAIL,max_new_tokens=700)
  sf.write(f,np.asarray(wavs[0],dtype=np.float32),sr);print(f.stem,round(len(wavs[0])/sr,1),'took',round(time.time()-t),flush=True)
  (OUT/'candidates.json').write_text(json.dumps(meta,ensure_ascii=False,indent=1),encoding='utf-8')
