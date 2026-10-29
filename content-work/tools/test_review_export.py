"""Meaningful review gate checks, using tiny temporary files only."""
import unittest,tempfile,hashlib,datetime,copy,json
from pathlib import Path
from export_reviewed_audio import assess,CHECKS
class GateTests(unittest.TestCase):
 def setUp(self):
  self.tmp=tempfile.TemporaryDirectory();self.root=Path(self.tmp.name)
  for name in ['audio.mp3','original.wav','license.html','qa.json']:(self.root/name).write_bytes(name.encode())
  def file(name):return dict(path=name,sha256=hashlib.sha256((self.root/name).read_bytes()).hexdigest())
  self.item=dict(content_id='test',primary_group='sound',material_status='full_recording_candidate',distribution=file('audio.mp3'),original=file('original.wav'),source=dict(evidence_paths=['license.html']),qa=dict(evidence_path='qa.json',decode='passed',true_peak_dbfs=-12))
  self.review=dict(content_id='test',distribution_sha256=self.item['distribution']['sha256'],reviewer='TEST ONLY — 非真实审核',reviewed_at=datetime.datetime.now(datetime.timezone.utc).isoformat(),decision='approved',checks={k:True for k in CHECKS+['three_loops_listened']},labels=dict(has_vocals=False,brightness='neutral',energy='low',rhythm='none',texture='continuous',volume_variation='steady',scene='abstract',use_cases=['solo']))
 def tearDown(self):self.tmp.cleanup()
 def test_complete_review_passes(self):self.assertEqual(assess(self.item,self.review,self.root),[])
 def test_no_review_blocked(self):self.assertTrue(assess(self.item,None,self.root))
 def test_missing_listening_blocked(self):self.review['checks']['full_listened']=False;self.assertIn('未确认:full_listened',assess(self.item,self.review,self.root))
 def test_stale_audio_blocked(self):self.review['distribution_sha256']='old';self.assertIn('审核音频版本不一致',assess(self.item,self.review,self.root))
 def test_changed_file_blocked(self):(self.root/'audio.mp3').write_bytes(b'changed');self.assertIn('文件哈希变化',assess(self.item,self.review,self.root))
 def test_missing_evidence_blocked(self):(self.root/'license.html').unlink();self.assertIn('证据缺失或越界',assess(self.item,self.review,self.root))
 def test_unknown_tags_blocked(self):self.review['labels']['brightness']=None;self.assertIn('标签未确认:brightness',assess(self.item,self.review,self.root))
 def test_short_material_blocked(self):self.item['material_status']='short_raw_material';self.assertIn('短原料尚未完成长听制作',assess(self.item,self.review,self.root))
 def test_loops_required_for_sound(self):self.review['checks']['three_loops_listened']=False;self.assertIn('基础声音未确认3次首尾循环',assess(self.item,self.review,self.root))
 def test_peak_failure_blocked(self):self.item['qa']['true_peak_dbfs']=0;self.assertIn('工具检测未通过',assess(self.item,self.review,self.root))
if __name__=='__main__':unittest.main()
