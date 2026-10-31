"""Tests for build_content_overview.py. Builds into a temporary folder; the real 内容总览.html is untouched."""
from pathlib import Path
import json, re, subprocess, sys, tempfile, unittest

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import build_content_overview as overview  # noqa: E402


class ContentOverviewTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.TemporaryDirectory()
        out = Path(cls.tmp.name)
        subprocess.run([sys.executable, str(HERE / 'build_content_overview.py'), '--out', str(out), '--html'], check=True, capture_output=True)
        html = (out / '内容总览.html').read_text(encoding='utf-8')
        cls.data = json.loads(re.search(r'const DATA = (\{.*?\});\n', html, re.S).group(1).replace('<\\/', '</'))
        cls.md = (out / '内容总览.md').read_text(encoding='utf-8')

    @classmethod
    def tearDownClass(cls):
        cls.tmp.cleanup()

    def items(self, group):
        return [x for x in self.data['items'] if x['group'] == group]

    def test_every_index_entry_is_listed(self):
        spoken = json.loads((overview.LECT / 'index.json').read_text(encoding='utf-8'))
        self.assertEqual({x['content_id'] for x in spoken}, {x['id'] for x in self.items('spoken')})
        library = json.loads((overview.ROOT / 'beta-120/library.json').read_text(encoding='utf-8'))['items']
        self.assertEqual(len(library), len(self.items('sound')))

    def test_scripts_are_embedded(self):
        for x in self.items('spoken'):
            script = next(d for d in x['docs'] if d['label'] == '讲稿')
            self.assertTrue(script['exists'], x['id'])
            if not x['id'].startswith('knowledge-'):  # 早期知识短稿的 AI 声明由配音工具补在音频开头，不改稿子
                self.assertIn('人工智能', self.data['texts'][script['path']][:200], x['id'])

    def test_audio_flags_match_disk(self):
        for x in self.data['items']:
            for a in x['audio']:
                for f in (a.get('mp3'), a.get('wav')):
                    if f:
                        self.assertEqual(f['exists'], (overview.ROOT / f['path']).is_file(), f['path'])

    def test_missing_files_are_reported(self):
        f = overview.Files()
        ref = f.ref('讲稿', 'lectures/scripts/no-such-file.txt', True)
        self.assertFalse(ref['exists'])
        self.assertEqual(f.missing, ['lectures/scripts/no-such-file.txt'])
        self.assertNotIn('lectures/scripts/no-such-file.txt', f.texts)

    def test_markdown_links(self):
        x = self.items('spoken')[0]
        self.assertIn(f"](<{x['docs'][0]['path']}>)", self.md)

    def test_script_close_tag_is_escaped(self):
        html = (Path(self.tmp.name) / '内容总览.html').read_text(encoding='utf-8')
        self.assertEqual(html.count('</script>'), 1)


if __name__ == '__main__':
    unittest.main()
