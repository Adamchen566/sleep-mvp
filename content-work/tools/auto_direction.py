"""按规则给分段标情绪和段后停顿，生成配音导演表（lectures/directions/<id>.json，author=auto-rules）。
规则只看段落位置和字面线索，比不上人工逐段写的导演表；人工写的导演表不会被这里覆盖。不改稿子本身。
"""
from pathlib import Path
import json,re

LETTER=re.compile(r'写着|写道|信上|纸上|留言|字条|纸条|便条|日志上')
ELDER=re.compile(r'老人|爷爷|奶奶|外婆|阿婆|叔|伯|婶|老师|先生|师傅|店主|老板|馆长')
REVEAL=re.compile(r'原来|竟然|终于|恍然|这才|才明白|才知道|才发现|明白了|早就')
TENSE=re.compile(r'影子|黑暗|脚步声|门缝|敲门|无人|没有人|不见了|消失|屏住|湿印|灯灭|灯熄|多出')
CURIOUS=re.compile(r'却|忽然|突然|发现|奇怪|居然|怎么|为什么|？|然而|可是|没想到|异样|愣')
TENDER=re.compile(r'笑了|笑着|谢谢|想念|怀念|舍不得|暖意|心里|眼眶|舒服|放心|不必|不用急|你可以')
FALLBACK=dict(young='curious',elder='narrate',tense='curious',chat='narrate')  # 这位主播没有这种情绪录音时的替代
PAUSE=dict(hook=1.4,plain=1.0,letter=1.9,reveal=1.1,tender=1.3,curious=1.0,tense=1.3,narrate=1.0,chat=1.0,elder=1.0,young=0.7)

def pick(text,dialogue,tense):
 """正文段落的情绪（入场和主体）。开头的钩子、渐弱段由 build 另外处理。"""
 if '人工智能' in text:return 'plain'
 if text[0] in '“"「':
  if LETTER.search(text):return 'letter'
  if ELDER.search(text):return 'elder'
  if '？' in text:return 'young'
  return 'chat'
 if LETTER.search(text) and ('：' in text or '“' in text):return 'letter'
 if REVEAL.search(text):return 'reveal'
 if tense and TENSE.search(text):return 'tense'
 if CURIOUS.search(text):return 'curious'
 if TENDER.search(text):return 'tender'
 return 'chat' if dialogue else 'narrate'

def build(doc,moods_of,tense=False,calm=False,scenes=None,scene_pause=None):
 """moods_of(说话人) 返回这位主播可用的情绪集合。calm 用于认知洗牌这类故意不带情绪的节目；scenes 是需要留白的段落文字。"""
 segs=doc['segments'];dialogue=bool(doc.get('speakers'));rows=[];run=0;last=None;fades=0
 for i,s in enumerate(segs):
  nxt=segs[i+1] if i+1<len(segs) else None;t=s['text']
  if s['part']=='fade':
   fades+=1;mood='fade' if fades>2 else 'tender'
   if calm:mood='fade'
  elif '人工智能' in t:mood='plain'
  elif not any(r['mood']=='hook' for r in rows):mood='hook'
  elif calm:mood='fade'
  else:
   mood=pick(t,dialogue,tense)
   run=run+1 if mood==last else 0
   if run>=2 and mood in ('curious','reveal','tense','tender'):mood='chat' if dialogue else 'narrate'  # 连着太多段同一种强情绪会腻
  while mood not in moods_of(s.get('speaker')):mood=FALLBACK.get(mood,'narrate')
  last=mood;r=dict(id=s['id'],mood=mood,text=t[:18])
  if scenes and any(x.endswith(t) or t.endswith(x) for x in scenes):r['pause_after_s']=scene_pause
  elif nxt is None:pass
  elif s['part']=='fade':
   if mood=='tender':r['pause_after_s']=2.2
  elif dialogue and nxt.get('speaker')!=s.get('speaker'):r['pause_after_s']=0.9
  elif nxt['paragraph']==s['paragraph']:r['pause_after_s']=0.7
  elif nxt['part']=='fade':r['pause_after_s']=2.8
  elif s['part']=='intro' and nxt['part']!='intro':r['pause_after_s']=1.8
  else:r['pause_after_s']=0.8 if s['han_chars']<12 else PAUSE.get(mood,1.0)
  rows.append(r)
 return dict(content_id=doc['content_id'],script_sha256=doc['script_sha256'],author='auto-rules',note='配音导演表：按规则自动生成的每段情绪和段后停顿。只影响配音，不改稿子；稿子改过后会自动重新生成。',segments=rows)

def scenes_of(script):
 """认知洗牌的同名 timing.json：每个画面之后的留白。"""
 p=Path(script).with_suffix('.timing.json')
 if not p.is_file():return None,None
 x=json.loads(p.read_text(encoding='utf-8'))
 return [s['text'] for s in x['scene_order']],x['pause_after_each_scene_seconds']
