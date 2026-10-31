"""Tests for tools/narration.py using synthetic segment audio in a temporary directory."""
from pathlib import Path
import json,sys,tempfile,unittest
import numpy as np

sys.path.insert(0,str(Path(__file__).resolve().parent))
import narration as n  # noqa: E402

SCRIPT=n.ROOT/'lectures'/'scripts'/'I-文学'/'科幻'/'story-scifi-moonspring-01.txt'


def fake_speech(seconds,level_db=-20.0):
 t=np.arange(int(n.SR*seconds))/n.SR
 x=np.sin(2*np.pi*220*t)*(0.6+0.4*np.sin(2*np.pi*3*t))*10**(level_db/20)
 pad=np.zeros(int(n.SR*0.4))
 return np.concatenate([pad,x,pad]).astype(np.float32)


class NarrationTest(unittest.TestCase):
 def setUp(self):
  self.tmp=tempfile.TemporaryDirectory();self.work=Path(self.tmp.name)/'ep'
  n.main(['segment',str(SCRIPT),'--out',str(self.work)])
  self.doc=json.loads((self.work/'segments.json').read_text(encoding='utf-8'))

 def tearDown(self):self.tmp.cleanup()

 def render(self,skip=(),fast=()):
  for s in self.doc['segments']:
   if s['id'] in skip:continue
   secs=s['han_chars']/3.0*(0.5 if s['id'] in fast else 1.0)
   n.write_wav(fake_speech(max(secs,0.5)),self.work/'segments'/f'{s["id"]}.wav')

 def test_segments_cover_script_in_order(self):
  text=''.join(p.strip() for p in SCRIPT.read_text(encoding='utf-8').split('\n') if p.strip() and p.strip() not in n.MARKERS)
  self.assertEqual(''.join(s['text'] for s in self.doc['segments']),text)
  self.assertFalse(any('[' in s['text'] for s in self.doc['segments']))
  self.assertTrue(all(len(s['text'])<=120 for s in self.doc['segments']))
  self.assertEqual(self.doc['segments'][-1]['pause_after_s'],0.0)
  order={'intro':0,'body':1,'fade':2};parts=[order[s['part']] for s in self.doc['segments']]
  self.assertEqual(parts,sorted(parts))
  self.assertEqual(set(parts),{0,1,2})
  fade=[s for s in self.doc['segments'] if s['part']=='fade' and s['pause_after_s']]
  self.assertTrue(all(s['pause_after_s'] in (1.5,3.75) for s in fade))

 def test_unmarked_script_uses_fade_ratio(self):
  p=Path(self.tmp.name)/'plain.txt'
  p.write_text('\n\n'.join(f'第{i}段，很平静的一句话。' for i in range(10)),encoding='utf-8')
  n.main(['segment',str(p),'--out',str(Path(self.tmp.name)/'plain')])
  doc=json.loads((Path(self.tmp.name)/'plain'/'segments.json').read_text(encoding='utf-8'))
  self.assertEqual(doc['segments'][0]['text'],n.DISCLOSURE)  # 没有声明的稿子自动补一句
  self.assertEqual([s['part'] for s in doc['segments'][1:]],['body']*7+['fade']*3)

 def test_quotes_stay_with_sentence(self):
  segs=self.doc['segments']
  cont=[b for a,b in zip(segs,segs[1:]) if a['paragraph']==b['paragraph']]
  self.assertFalse(any(s['text'].startswith(('”','"','」')) for s in cont))
  self.assertEqual(n.split_paragraph('"早上好。"她说。然后她走了。',10),['"早上好。"她说。','然后她走了。'])

 def test_missing_segments_block_assembly(self):
  self.render(skip={'002'})
  with self.assertRaises(SystemExit) as e:n.main(['assemble',str(self.work)])
  self.assertIn('002',str(e.exception))

 def test_assemble_measures_and_flags(self):
  self.render(fast={'010'})
  n.main(['assemble',str(self.work)])
  man=json.loads((self.work/'master'/'manifest.json').read_text(encoding='utf-8'))
  self.assertAlmostEqual(man['loudness']['integrated_lufs'],n.TARGET_LUFS,delta=0.6)
  self.assertLessEqual(man['loudness']['true_peak_dbtp'],n.TP_CEIL+0.3)
  self.assertEqual([r['id'] for r in man['flagged_segments']],['010'])
  pauses=sum(s['pause_after_s'] for s in self.doc['segments'])+self.doc['head_silence_s']+self.doc['tail_silence_s']
  self.assertAlmostEqual(man['duration_seconds'],man['speech_seconds']+pauses,delta=1.0)
  self.assertTrue((self.work/'master'/'story-scifi-moonspring-01.mp3').is_file())

 def test_voice_named_outputs(self):
  self.doc['voice']='甜妹音'
  (self.work/'segments.json').write_text(json.dumps(self.doc,ensure_ascii=False),encoding='utf-8')
  self.render();n.main(['assemble',str(self.work)])
  man=json.loads((self.work/'master'/'manifest.json').read_text(encoding='utf-8'))
  self.assertEqual(man['voice'],'甜妹音')
  self.assertTrue((self.work/'master'/'story-scifi-moonspring-01-甜妹音.wav').is_file())

 def test_edited_script_is_detected(self):
  self.doc['script_sha256']='0'*64
  (self.work/'segments.json').write_text(json.dumps(self.doc,ensure_ascii=False),encoding='utf-8')
  with self.assertRaises(SystemExit) as e:n.main(['assemble',str(self.work)])
  self.assertIn('重新运行 segment',str(e.exception))


DIALOGUE="""[入场]

【主持】
晚上好，这里是深夜对谈，本期由人工智能撰写，今晚请来了一位守灯塔的老人。

【嘉宾】
晚上好。这么晚了还有人愿意听我说话，挺好的。

[主体]

【主持】
您还记得第一次上岛的情景吗？

【嘉宾】
记得。那天坐的是一条小补给船，在海上晃了好几个钟头。

快到的时候，先看见的是灯塔，白色的塔身立在黑色的礁石上。

[渐弱]

【主持】
今晚就聊到这里，晚安。
"""


class AutoDirectionTest(unittest.TestCase):
 ALL={'hook','plain','narrate','curious','young','elder','letter','reveal','tender','fade','tense','chat'}

 def doc(self,*rows,**kw):
  return dict(content_id='x',script_sha256='0',segments=[dict(id=f'{i+1:03d}',paragraph=i+1,part=p,text=t,han_chars=len(t)) for i,(p,t) in enumerate(rows)],**kw)

 def test_story_moods(self):
  d=self.doc(('intro','窗边的灯多亮了一分钟。'),('intro','本期内容由人工智能撰写。'),('body','她发现里面夹着一只信封。'),('body','信上写着：等你。'),('body','原来信早就送到了。'),('body','他把书放好。'),('fade','茶还温着。'),('fade','窗外的雨小了。'),('fade','晚安。'))
  x=d and __import__('auto_direction').build(d,lambda sp:self.ALL)
  self.assertEqual([r['mood'] for r in x['segments']],['hook','plain','curious','letter','reveal','narrate','tender','tender','fade'])
  self.assertEqual(x['author'],'auto-rules');self.assertNotIn('pause_after_s',x['segments'][-1])

 def test_missing_mood_falls_back(self):
  d=self.doc(('intro','开头一句。'),('body','“真的吗？”她问。'))
  x=__import__('auto_direction').build(d,lambda sp:self.ALL-{'young'})
  self.assertEqual(x['segments'][1]['mood'],'curious')

 def test_calm_keeps_scene_pauses(self):
  d=self.doc(('intro','开头一句。'),('body','一只白瓷杯。'),('body','铅笔横放。'))
  x=__import__('auto_direction').build(d,lambda sp:self.ALL,calm=True,scenes=['一只白瓷杯。'],scene_pause=10.12)
  self.assertEqual(x['segments'][1]['mood'],'fade');self.assertEqual(x['segments'][1]['pause_after_s'],10.12)


class DialogueTest(unittest.TestCase):
 def setUp(self):
  self.tmp=tempfile.TemporaryDirectory();t=Path(self.tmp.name)
  self.script=t/'dialogue-test-01.txt';self.script.write_text(DIALOGUE,encoding='utf-8');self.work=t/'ep'
  n.main(['segment',str(self.script),'--out',str(self.work)])
  self.doc=json.loads((self.work/'segments.json').read_text(encoding='utf-8'))

 def tearDown(self):self.tmp.cleanup()

 def test_speakers_and_turn_pauses(self):
  segs=self.doc['segments']
  self.assertEqual(self.doc['speakers'],['主持','嘉宾'])
  self.assertEqual([s['speaker'] for s in segs],['主持','嘉宾','主持','嘉宾','嘉宾','主持'])
  self.assertFalse(any('【' in s['text'] or '[' in s['text'] for s in segs))
  self.assertEqual([s['pause_after_s'] for s in segs],[1.1,1.1,1.1,2.5,1.1,0.0])
  self.assertEqual(n.roles(self.script),['主持','嘉宾'])

 def test_speakers_are_loudness_matched(self):
  for s in self.doc['segments']:
   lvl=-18.0 if s['speaker']=='主持' else -30.0
   n.write_wav(fake_speech(max(s['han_chars']/3.0,0.5),lvl),self.work/'segments'/f'{s["id"]}.wav')
  n.main(['assemble',str(self.work)])
  man=json.loads((self.work/'master'/'manifest.json').read_text(encoding='utf-8'))
  sl=man['speaker_loudness']
  self.assertAlmostEqual(sl['主持']['before_lufs']+sl['主持']['gain_db'],sl['嘉宾']['before_lufs']+sl['嘉宾']['gain_db'],delta=0.2)
  self.assertAlmostEqual(man['loudness']['integrated_lufs'],n.TARGET_LUFS,delta=0.6)

 def test_missing_role_tag_is_rejected(self):
  bad=Path(self.tmp.name)/'bad.txt';bad.write_text('开头没有角色。\n\n【甲】\n你好。',encoding='utf-8')
  with self.assertRaises(SystemExit):n.main(['segment',str(bad),'--out',str(Path(self.tmp.name)/'bad')])


class CastingTest(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  try:
   import tts_qwen
  except ImportError as e:raise unittest.SkipTest(f'需要在 TTS 环境里运行：{e}')
  cls.t=tts_qwen

 def setUp(self):
  self.tmp=tempfile.TemporaryDirectory();t=Path(self.tmp.name)
  for name in ('御姐音','老教授音'):
   (t/name).mkdir();(t/name/'voice.json').write_text(json.dumps(dict(name=name)),encoding='utf-8')
  self.v=t;self.script=t/'d.txt';self.script.write_text(DIALOGUE,encoding='utf-8')
  self.mono=t/'m.txt';self.mono.write_text('只有一个人说话。',encoding='utf-8')

 def tearDown(self):self.tmp.cleanup()

 def args(self,*voices):
  import argparse
  return argparse.Namespace(voice=list(voices))

 def test_dialogue_casting(self):
  c,voices=self.t.cast(self.args(f'主持={self.v/"御姐音"}',f'嘉宾={self.v/"老教授音"}'),self.script)
  self.assertEqual(voices,{'主持':'御姐音','嘉宾':'老教授音'})
  self.assertEqual(list(c),['主持','嘉宾'])

 def test_dialogue_casting_errors(self):
  for bad in [(str(self.v/'御姐音'),),(f'主持={self.v/"御姐音"}',),(f'主持={self.v/"御姐音"}',f'嘉宾={self.v/"御姐音"}'),(f'主持={self.v/"御姐音"}',f'客人={self.v/"老教授音"}')]:
   with self.assertRaises(SystemExit):self.t.cast(self.args(*bad),self.script)

 def test_direction_applies_mood_and_pause(self):
  (self.v/'御姐音'/'moods').mkdir();(self.v/'御姐音'/'moods'/'moods.json').write_text(json.dumps(dict(hook=dict(max_cpm=250))),encoding='utf-8')
  casting={None:(self.v/'御姐音',{})};doc=dict(segments=[dict(id='001',text='那封信没有名字。',pause_after_s=2.5)])
  self.t.apply_direction(doc,{'001':dict(mood='hook',text='那封信',pause_after_s=1.4)},casting)
  self.assertEqual((doc['segments'][0]['mood'],doc['segments'][0]['pause_after_s']),('hook',1.4))
  for bad in ({'001':dict(mood='hook',text='别的字')},{'001':dict(mood='没有这种',text='那封信')},{'002':dict(mood='hook',text='那封信')}):
   with self.assertRaises(SystemExit):self.t.apply_direction(doc,bad,casting)

 def test_mono_casting(self):
  c,voices=self.t.cast(self.args(str(self.v/'御姐音')),self.mono)
  self.assertIsNone(voices);self.assertEqual(list(c),[None])
  with self.assertRaises(SystemExit):self.t.cast(self.args(f'主持={self.v/"御姐音"}'),self.mono)


if __name__=='__main__':
 unittest.main()
