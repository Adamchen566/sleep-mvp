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
        server.SPOKEN_REVIEWS, server.SPOKEN_HISTORY, server.SPECTROGRAMS = t / 'spoken.json', t / 'spoken.jsonl', t / 'spec'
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


    # ---------- spoken content ----------
    def spoken(self, decision='needs_work', **kw):
        x = next(i for i in self.get('/api/spoken')[1]['items'] if i['content_id'] == 'lecture-history-silkroad-01' and i['version'] == '甜妹音')
        body = dict(content_id=x['content_id'], version=x['version'], distribution_sha256=x['audio']['sha256'], reviewer='测试', decision=decision, checks={}, segment_notes=[], notes='')
        body.update(kw)
        return self.post('/api/spoken/review', body)

    def test_spoken_list_and_timeline(self):
        items = self.get('/api/spoken')[1]['items']
        self.assertTrue(any(i['version'] is None for i in items))  # scripts without audio are still listed
        r, d = self.get('/api/spoken/detail?id=lecture-history-silkroad-01&v=%E7%94%9C%E5%A6%B9%E9%9F%B3')
        segs = d['segments']
        self.assertGreater(len(segs), 10)
        self.assertTrue(all(a['end'] <= b['start'] for a, b in zip(segs, segs[1:])))
        self.assertLess(abs(d['duration'] - segs[-1]['end']), 10)
        self.assertIn('事实核查', d['docs']['facts'])

    def test_spectrogram_png(self):
        r, body = self.get('/api/spoken/spectrogram?id=lecture-history-silkroad-01&v=%E7%94%9C%E5%A6%B9%E9%9F%B3')
        self.assertEqual(r.headers['Content-Type'], 'image/png')
        self.assertEqual(body[1:4], b'PNG')

    def test_spoken_save_and_rules(self):
        status, res = self.spoken(segment_notes=[dict(segment_id='003', time=10.0, severity='fix', text='读音')])
        self.assertEqual(status, 200)
        self.assertEqual(res['review']['segment_notes'][0]['segment_id'], '003')
        status, res = self.spoken('approved')
        self.assertEqual(status, 422)
        self.assertTrue(any('完整听完' in e for e in res['errors']))
        checks = dict.fromkeys(server.SPOKEN_CHECKS, True)
        status, res = self.spoken('approved', checks=checks, segment_notes=[dict(segment_id='003', severity='fix', text='读音')])
        self.assertEqual(status, 422)
        status, res = self.spoken('approved', checks=checks)
        self.assertEqual(status, 200)
        r, hist = self.get('/api/spoken/history?id=lecture-history-silkroad-01&v=%E7%94%9C%E5%A6%B9%E9%9F%B3')
        self.assertEqual(hist[-1]['decision'], 'approved')

    def test_spoken_changed_audio_rejected(self):
        status, res = self.spoken(distribution_sha256='0' * 64)
        self.assertEqual(status, 422)


    def test_spoken_open_rejects_unknown(self):
        # Valid requests would launch a desktop program, so only the refusal paths are tested here.
        status, res = self.post('/api/spoken/open', dict(content_id='no-such-id', version='甜妹音', what='script'))
        self.assertEqual(status, 422)
        status, res = self.post('/api/spoken/open', dict(content_id='lecture-history-silkroad-01', version='甜妹音', what='../../x'))
        self.assertEqual(status, 422)
        status, res = self.post('/api/spoken/open', dict(content_id='story-healing-snow-bakery-01', version=None, what='audio'))
        self.assertEqual(status, 422)

    def test_spoken_items_have_script_path(self):
        items = self.get('/api/spoken')[1]['items']
        x = next(i for i in items if i['content_id'] == 'lecture-history-silkroad-01')
        self.assertTrue(x['script_path'].startswith('lectures/scripts/'))
        r, body = self.get('/evidence/' + urllib.request.quote(x['script_path']))
        self.assertEqual(r.status, 200)


if __name__ == '__main__':
    unittest.main()
