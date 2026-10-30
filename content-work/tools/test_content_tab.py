"""Tests for the 内容总览 tab of the sound review tool (tools/sound_review/content.py).
Review records and edit logs go to a temporary folder; real scripts are only read, never written."""
from pathlib import Path
import json, sys, tempfile, threading, unittest, urllib.request, urllib.error
from http.server import ThreadingHTTPServer

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE / 'sound_review'))
import server  # noqa: E402
hub = server.content


class SaveDocTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory(); t = Path(self.tmp.name)
        self.p = t / 'script.txt'; self.p.write_text('第一段。\n', encoding='utf-8')
        self.backups, self.log = t / 'backups', t / 'edits.jsonl'
        self.meta = dict(content_id='test-01', doc='script', editor='测试')

    def tearDown(self):
        self.tmp.cleanup()

    def save(self, base, text):
        return hub.save_doc(self.p, base, text, self.meta, self.backups, self.log)

    def test_save_keeps_backup_and_log(self):
        res, err, status = self.save(hub.sha_text('第一段。\n'), '第一段。\r\n第二段。')
        self.assertEqual((err, status, res['changed']), (None, 200, True))
        self.assertEqual(self.p.read_text(encoding='utf-8'), '第一段。\n第二段。\n')
        self.assertEqual(res['sha256'], hub.sha_text('第一段。\n第二段。\n'))
        backups = list((self.backups / 'test-01').iterdir())
        self.assertEqual(backups[0].read_text(encoding='utf-8'), '第一段。\n')
        self.assertEqual(json.loads(self.log.read_text(encoding='utf-8'))['after_sha256'], res['sha256'])

    def test_conflict_does_not_write(self):
        res, err, status = self.save('0' * 64, '别人的版本')
        self.assertEqual(status, 409)
        self.assertEqual(res['current'], '第一段。\n')
        self.assertEqual(self.p.read_text(encoding='utf-8'), '第一段。\n')
        self.assertFalse(self.backups.exists())

    def test_empty_and_unchanged(self):
        self.assertEqual(self.save(hub.sha_text('第一段。\n'), '   ')[2], 422)
        res, err, status = self.save(hub.sha_text('第一段。\n'), '第一段。')
        self.assertEqual((status, res['changed']), (200, False))
        self.assertFalse(self.backups.exists())


class ContentTabTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.TemporaryDirectory(); t = Path(cls.tmp.name)
        hub.SCRIPT_REVIEWS, hub.SCRIPT_REVIEW_HISTORY = t / 'reviews.json', t / 'history.jsonl'
        hub.EDIT_LOG, hub.BACKUPS = t / 'edits.jsonl', t / 'backups'
        cls.httpd = ThreadingHTTPServer(('127.0.0.1', 0), server.Handler)
        cls.base = f'http://127.0.0.1:{cls.httpd.server_address[1]}'
        threading.Thread(target=cls.httpd.serve_forever, daemon=True).start()
        cls.items = {x['id']: x for x in cls.get('/api/content/items')[1]['items']}
        cls.spoken = next(x for x in cls.items.values() if x['group'] == 'spoken' and 'script' in x['editable'])

    @classmethod
    def tearDownClass(cls):
        cls.httpd.shutdown(); cls.httpd.server_close(); cls.tmp.cleanup()

    @classmethod
    def get(cls, path):
        try:
            with urllib.request.urlopen(cls.base + path) as r:
                return r.status, json.loads(r.read())
        except urllib.error.HTTPError as e:
            return e.code, None

    def post(self, path, obj):
        req = urllib.request.Request(self.base + path, data=json.dumps(obj).encode(), headers={'Content-Type': 'application/json'}, method='POST')
        try:
            with urllib.request.urlopen(req) as r:
                return r.status, json.loads(r.read())
        except urllib.error.HTTPError as e:
            return e.code, json.loads(e.read())

    def test_items_have_live_script_state(self):
        x = self.spoken
        self.assertEqual(len(x['script_sha256']), 64)
        self.assertGreater(x['chars'], 0)
        self.assertIn('script_review', x)

    def test_doc_read_and_paths_are_whitelisted(self):
        status, d = self.get(f"/api/content/doc?id={self.spoken['id']}&doc=script")
        self.assertEqual(status, 200)
        self.assertEqual(d['sha256'], hub.sha_text(d['text']))
        self.assertEqual(self.get(f"/api/content/doc?id={self.spoken['id']}&doc=../index")[0], 404)
        self.assertEqual(self.get('/api/content/text?path=../../package.json')[0], 404)
        self.assertEqual(self.get('/api/content/text?path=tools/sound_review/server.py')[0], 404)

    def test_stale_save_is_rejected_without_writing(self):
        p = hub.doc_path(hub.spoken_entry(self.spoken['id']), 'script')
        before = p.read_bytes()
        status, res = self.post('/api/content/save', dict(content_id=self.spoken['id'], doc='script', base_sha256='0' * 64, text='不该写入'))
        self.assertEqual(status, 409)
        self.assertEqual(p.read_bytes(), before)

    def test_script_review(self):
        body = dict(content_id=self.spoken['id'], script_sha256=self.spoken['script_sha256'], reviewer='测试', decision='approved', checks={})
        status, res = self.post('/api/content/script-review', body)
        self.assertEqual(status, 422)
        self.assertTrue(any('事实已核对' in e for e in res['errors']))
        status, res = self.post('/api/content/script-review', dict(body, script_sha256='0' * 64, decision='needs_work'))
        self.assertEqual(status, 422)
        status, res = self.post('/api/content/script-review', dict(body, decision='approved', checks=dict.fromkeys(hub.SCRIPT_CHECKS, True)))
        self.assertEqual(status, 200, res)
        status, items = self.get('/api/content/items')
        x = next(i for i in items['items'] if i['id'] == self.spoken['id'])
        self.assertEqual((x['script_review']['decision'], x['script_review']['stale']), ('approved', False))

    def test_existing_tools_still_served(self):
        for path in ('/', '/content', '/sound', '/spoken'):
            with urllib.request.urlopen(self.base + path) as r:
                self.assertEqual(r.status, 200)
        self.assertEqual(self.get('/api/spoken')[0], 200)


if __name__ == '__main__':
    unittest.main()
