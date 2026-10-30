"""Tests for the local sound review server. Uses a temporary review-data directory; real records are untouched."""
from pathlib import Path
import json, sys, tempfile, threading, unittest, urllib.request, urllib.error
from http.server import ThreadingHTTPServer

sys.path.insert(0, str(Path(__file__).resolve().parent / 'sound_review'))
import server  # noqa: E402

ALL_CHECKS = dict.fromkeys(['full_listened', 'three_loops_listened', 'audio_quality', 'no_third_party_issue', 'rights_checked',
                            'classification', 'difference_checked', 'night_fit'], True)
ALL_LABELS = dict(has_vocals=False, brightness='neutral', energy='low', rhythm='none', texture='continuous', volume_variation='steady', scene='outdoor', use_cases=['solo'])


class SoundReviewServerTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.TemporaryDirectory()
        t = Path(cls.tmp.name)
        server.DATA, server.REVIEWS, server.HISTORY = t, t / 'reviews.json', t / 'history.jsonl'
        server.ENVELOPES, server.EXPORT_DIR = t / 'env', t / 'export'
        cls.httpd = ThreadingHTTPServer(('127.0.0.1', 0), server.Handler)
        cls.base = f'http://127.0.0.1:{cls.httpd.server_address[1]}'
        threading.Thread(target=cls.httpd.serve_forever, daemon=True).start()
        cls.items = {x['content_id']: x for x in cls.get('/api/library')[1]['items']}

    @classmethod
    def tearDownClass(cls):
        cls.httpd.shutdown()
        cls.httpd.server_close()
        cls.tmp.cleanup()

    @classmethod
    def get(cls, path, headers=None):
        req = urllib.request.Request(cls.base + path, headers=headers or {})
        try:
            with urllib.request.urlopen(req) as r:
                body = r.read()
                return r, json.loads(body) if r.headers.get_content_type() == 'application/json' else body
        except urllib.error.HTTPError as e:
            return e, None

    def post(self, path, obj):
        req = urllib.request.Request(self.base + path, data=json.dumps(obj).encode(), headers={'Content-Type': 'application/json'}, method='POST')
        try:
            with urllib.request.urlopen(req) as r:
                return r.status, json.loads(r.read())
        except urllib.error.HTTPError as e:
            return e.code, json.loads(e.read())

    def review(self, cid, **kw):
        x = self.items[cid]
        body = dict(content_id=cid, distribution_sha256=x['audio']['sha256'], reviewer='测试', decision='needs_work', checks={}, labels={}, notes='')
        body.update(kw)
        return self.post('/api/review', body)

    def test_library_has_screening(self):
        x = self.items['nature-stream-01']
        self.assertEqual(x['screening']['tier'][0], 'A')
        self.assertIsNotNone(x['screening']['metrics'])

    def test_audio_range_request(self):
        path = self.items['nature-stream-01']['audio']['path']
        r, body = self.get('/media/' + path, {'Range': 'bytes=100-199'})
        self.assertEqual(r.status, 206)
        self.assertEqual(len(body), 100)
        self.assertTrue(r.headers['Content-Range'].startswith('bytes 100-199/'))

    def test_path_traversal_blocked(self):
        r, _ = self.get('/media/../../package.json')
        self.assertEqual(r.status, 404)
        r, _ = self.get('/media/tools/sound_review/server.py')
        self.assertEqual(r.status, 404)

    def test_evidence_is_sandboxed(self):
        p = self.items['nature-stream-01']['source']['evidence_paths'][0]
        r, _ = self.get('/evidence/' + p)
        self.assertEqual(r.status, 200)
        self.assertIn('sandbox', r.headers['Content-Security-Policy'])

    def test_save_needs_work_and_history(self):
        status, res = self.review('nature-rain-01', notes='测试备注')
        self.assertEqual(status, 200)
        saved = json.loads(server.REVIEWS.read_text(encoding='utf-8'))
        self.assertEqual(saved['schema_version'], 1)
        self.assertIn('nature-rain-01', [r['content_id'] for r in saved['reviews']])
        r, hist = self.get('/api/history/nature-rain-01')
        self.assertEqual(hist[-1]['notes'], '测试备注')

    def test_incomplete_approval_rejected(self):
        status, res = self.review('nature-ocean-02', decision='approved')
        self.assertEqual(status, 422)
        self.assertTrue(any('完整听完' in e for e in res['errors']))

    def test_short_raw_cannot_be_approved(self):
        status, res = self.review('asmr-tapping-01', decision='approved', checks=ALL_CHECKS, labels=ALL_LABELS)
        self.assertEqual(status, 422)
        self.assertTrue(any('短原料' in e for e in res['errors']))

    def test_changed_audio_rejected(self):
        status, res = self.review('nature-wind-01', distribution_sha256='0' * 64)
        self.assertEqual(status, 422)

    def test_complete_approval_exports(self):
        status, res = self.review('nature-stream-02', decision='approved', checks=ALL_CHECKS, labels=ALL_LABELS)
        self.assertEqual(status, 200, res)
        status, res = self.post('/api/export', {})
        self.assertEqual(status, 200)
        self.assertGreaterEqual(res['ready'], 1)
        ready = json.loads((server.EXPORT_DIR / 'app-import-ready.json').read_text(encoding='utf-8'))
        self.assertIn('nature-stream-02', [x['content_id'] for x in ready['items']])

    def test_import_skips_unknown_and_stale(self):
        x = self.items['sound-brook-01']
        data = dict(schema_version=1, reviews=[
            dict(content_id='sound-brook-01', distribution_sha256=x['audio']['sha256'], reviewer='旧审核台', reviewed_at='2026-10-29T00:00:00+00:00', decision='rejected', checks={}, labels={}, notes=''),
            dict(content_id='no-such-id', distribution_sha256='x', reviewer='a', reviewed_at='2026-10-29T00:00:00+00:00', decision='rejected'),
        ])
        status, res = self.post('/api/import', data)
        self.assertEqual((status, res['added']), (200, 1))
        self.assertEqual(res['skipped'], ['no-such-id'])

    def test_envelope(self):
        r, env = self.get('/api/envelope/noise-pink-01')
        self.assertEqual(env['step_seconds'], 0.25)
        self.assertGreater(len(env['db']), 400)


if __name__ == '__main__':
    unittest.main()
