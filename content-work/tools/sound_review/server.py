"""眠屿声音审阅工具：本地服务。审核记录保存在 content-work/review-data，不依赖浏览器存储，也不写入App。

运行：python tools/sound_review/server.py [--port 8765] [--no-browser]
"""
from pathlib import Path
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
from urllib.parse import urlparse, unquote, parse_qs
import json, sys, os, re, threading, subprocess, datetime, hashlib, argparse, webbrowser, collections

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]  # content-work
sys.path.insert(0, str(ROOT / 'tools'))
import export_reviewed_audio as exporter  # noqa: E402

LIBRARY = ROOT / 'beta-120/library.json'
SCREENING = ROOT / 'beta-120/声音客观筛查.json'
DATA = ROOT / 'review-data'
REVIEWS = DATA / '审核记录.json'
HISTORY = DATA / 'history.jsonl'
ENVELOPES = DATA / 'envelopes'
EXPORT_DIR = ROOT / 'beta-120/审核后导出'
STATIC = HERE / 'static'
DECISIONS = ('approved', 'needs_work', 'rejected')
AUDIO_TYPES = {'.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.flac': 'audio/flac', '.ogg': 'audio/ogg', '.m4a': 'audio/mp4'}
TEXT_TYPES = {'.txt': 'text/plain; charset=utf-8', '.json': 'application/json; charset=utf-8', '.html': 'text/html; charset=utf-8', '.log': 'text/plain; charset=utf-8', '.md': 'text/plain; charset=utf-8'}
STATIC_TYPES = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml'}

lock = threading.Lock()
job = dict(state='idle', step='', log='', started=None, finished=None)
_cache = {}


def now():
    return datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='seconds')


def read_json(p, default=None):
    try:
        return json.loads(p.read_text(encoding='utf-8-sig'))
    except FileNotFoundError:
        return default


def write_json(p, obj):
    p.parent.mkdir(parents=True, exist_ok=True)
    tmp = p.with_suffix(p.suffix + '.tmp')
    tmp.write_text(json.dumps(obj, ensure_ascii=False, indent=2), encoding='utf-8')
    os.replace(tmp, p)


def cached(p, default):
    """Re-read a JSON file only when it changes on disk."""
    try:
        m = p.stat().st_mtime_ns
    except FileNotFoundError:
        return default
    hit = _cache.get(p)
    if not hit or hit[0] != m:
        hit = (m, read_json(p, default))
        _cache[p] = hit
    return hit[1]


def library_items():
    return {x['content_id']: x for x in cached(LIBRARY, {'items': []})['items']}


def screening_items():
    return {x['content_id']: x for x in cached(SCREENING, {'items': []})['items']}


def load_reviews():
    data = read_json(REVIEWS, None) or dict(schema_version=1, reviews=[])
    return {r['content_id']: r for r in data['reviews']}


def save_reviews(records):
    write_json(REVIEWS, dict(schema_version=1, updated_at=now(), reviews=sorted(records.values(), key=lambda r: r['content_id'])))


def display(p):
    return p.relative_to(ROOT).as_posix() if p.is_relative_to(ROOT) else str(p)


def inside_root(rel):
    p = (ROOT / unquote(rel)).resolve()
    return p if p.is_relative_to(ROOT.resolve()) and p.is_file() else None


def slim(x, s, r):
    d, q, src = x['distribution'], x['qa'], x['source']
    er = (s or {}).get('editorial_review') or {}
    return dict(
        content_id=x['content_id'], title=x['title'], intro=x.get('intro', ''), primary_group=x['primary_group'], subgroup=x['subgroup'],
        category=x['category'], keywords=x.get('keywords', []), material_status=x['material_status'], duration_seconds=x['duration_seconds'],
        audio=dict(path=d['path'], sha256=d['sha256'], channels=d.get('channels'), sample_rate=d.get('sample_rate')),
        source=dict(author=src.get('author'), url=src.get('url'), license=src.get('license'), evidence_paths=src.get('evidence_paths', []),
                    attribution=src.get('attribution'), description=(s or {}).get('publisher_description') or src.get('description', '')),
        qa=dict(true_peak_dbfs=q.get('true_peak_dbfs'), integrated_lufs=q.get('integrated_lufs'), peak_windows_seconds=q.get('peak_windows_seconds') or [],
                source_fullscale_samples=q.get('source_fullscale_samples'), evidence_path=q.get('evidence_path')),
        screening=dict(tier=er.get('tier', ''), note=er.get('note', ''), flags=(s or {}).get('risk_flags', []), info=(s or {}).get('info_flags', []),
                       gain_db=(s or {}).get('suggested_playback_gain_db'), metrics=(s or {}).get('metrics'),
                       stale=bool(s) and s.get('distribution_sha256') != d['sha256']) if s else None,
        review=r, review_stale=bool(r) and r.get('distribution_sha256') != d['sha256'])


def envelope(item):
    """0.25s RMS envelope in dBFS, cached by audio hash."""
    sha = item['distribution']['sha256']
    cache = ENVELOPES / f'{sha}.json'
    hit = read_json(cache)
    if hit:
        return hit
    import numpy as np
    sr = 4000
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(ROOT / item['distribution']['path']), '-f', 'f32le', '-ac', '1', '-ar', str(sr), '-'],
                         check=True, capture_output=True).stdout
    m = np.frombuffer(raw, dtype=np.float32)
    n = sr // 4
    k = max(1, len(m) // n)
    rms = np.sqrt(np.mean(m[:k * n].reshape(k, n) ** 2, axis=1)) if len(m) >= n else np.array([np.sqrt(np.mean(m ** 2))])
    out = dict(step_seconds=0.25, db=[round(float(v), 1) for v in 20 * np.log10(np.maximum(rms, 1e-6))])
    write_json(cache, out)
    return out


def validate_review(body, items):
    cid = body.get('content_id')
    item = items.get(cid)
    if not item:
        return None, ['未知素材ID']
    errors = []
    if body.get('decision') not in DECISIONS:
        errors.append('审核结论无效')
    if not str(body.get('reviewer', '')).strip():
        errors.append('请填写审核人')
    if body.get('distribution_sha256') != item['distribution']['sha256']:
        errors.append('音频文件已变化，请刷新后重新试听')
    labels = dict(body.get('labels') or {})
    labels['use_cases'] = [v for v in labels.get('use_cases') or [] if v in ('solo', 'mix')]
    record = dict(content_id=cid, distribution_sha256=item['distribution']['sha256'], reviewer=str(body.get('reviewer', '')).strip(),
                  reviewed_at=now(), decision=body.get('decision'), checks={k: v is True for k, v in (body.get('checks') or {}).items()},
                  labels=labels, notes=str(body.get('notes', '')).strip(),
                  listening=body.get('listening') if isinstance(body.get('listening'), dict) else None, tool='sound_review')
    if not errors and record['decision'] == 'approved':
        # Same rules as the exporter: a review that cannot be exported is not saved as approved.
        errors = [humanize(e) for e in exporter.assess(item, record, ROOT)]
    return record, errors


NAMES = dict(full_listened='完整听完', rights_checked='许可与署名', no_third_party_issue='第三方问题', audio_quality='音质与突发声',
             classification='分类与标签', difference_checked='与同类差异', night_fit='夜间适配', brightness='明亮度', energy='刺激强度',
             rhythm='节奏', texture='连续性', volume_variation='音量变化', scene='场景')


def humanize(e):
    for prefix in ('未确认:', '标签未确认:'):
        if e.startswith(prefix):
            return prefix.rstrip(':') + '：' + NAMES.get(e[len(prefix):], e[len(prefix):])
    return e


def run_rescan():
    steps = [('重建素材目录', 'build_beta_library.py'), ('重新做客观筛查', 'analyze_sound_review.py')]
    try:
        for label, script in steps:
            job.update(step=label)
            p = subprocess.run([sys.executable, str(ROOT / 'tools' / script)], cwd=ROOT / 'tools', capture_output=True, text=True,
                               encoding='utf-8', errors='replace', env=dict(os.environ, PYTHONIOENCODING='utf-8'))
            job['log'] += f'## {label}\n{p.stdout[-3000:]}{p.stderr[-3000:]}\n'
            if p.returncode:
                raise RuntimeError(f'{label}失败（退出码{p.returncode}）')
        job.update(state='done', step='完成')
    except Exception as e:  # report to UI, never crash the server
        job.update(state='failed', step=str(e))
    job['finished'] = now()


class Handler(BaseHTTPRequestHandler):
    server_version = 'MianyuSoundReview/1'

    def log_message(self, fmt, *args):
        if '/media/' not in self.path:
            sys.stderr.write('%s %s\n' % (self.log_date_time_string(), fmt % args))

    def send_json(self, obj, status=200):
        body = json.dumps(obj, ensure_ascii=False).encode('utf-8')
        self.send_response(status)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Cache-Control', 'no-store')
        self.end_headers()
        self.wfile.write(body)

    def body(self):
        n = int(self.headers.get('Content-Length') or 0)
        if n > 20_000_000:
            raise ValueError('请求过大')
        return json.loads(self.rfile.read(n) or b'{}')

    def send_file(self, p, ctype, extra=None):
        size = p.stat().st_size
        start, end = 0, size - 1
        rng = self.headers.get('Range')
        m = re.match(r'bytes=(\d*)-(\d*)$', rng or '')
        if m and (m.group(1) or m.group(2)):
            if m.group(1):
                start = int(m.group(1))
                end = min(int(m.group(2)), size - 1) if m.group(2) else size - 1
            else:
                start = max(0, size - int(m.group(2)))
            if start > end:
                self.send_response(416)
                self.send_header('Content-Range', f'bytes */{size}')
                self.end_headers()
                return
            self.send_response(206)
            self.send_header('Content-Range', f'bytes {start}-{end}/{size}')
        else:
            self.send_response(200)
        self.send_header('Content-Type', ctype)
        self.send_header('Accept-Ranges', 'bytes')
        self.send_header('Content-Length', str(end - start + 1))
        for k, v in (extra or {}).items():
            self.send_header(k, v)
        self.end_headers()
        with p.open('rb') as f:
            f.seek(start)
            left = end - start + 1
            while left > 0:
                chunk = f.read(min(1 << 16, left))
                if not chunk:
                    break
                try:
                    self.wfile.write(chunk)
                except (ConnectionResetError, BrokenPipeError, ConnectionAbortedError):
                    return
                left -= len(chunk)

    def do_GET(self):
        url = urlparse(self.path)
        path = url.path
        try:
            if path in ('/', '/index.html'):
                return self.send_file(STATIC / 'index.html', STATIC_TYPES['.html'], {'Cache-Control': 'no-store'})
            if path.startswith('/static/'):
                p = (STATIC / path[len('/static/'):]).resolve()
                if p.is_relative_to(STATIC) and p.is_file() and p.suffix in STATIC_TYPES:
                    return self.send_file(p, STATIC_TYPES[p.suffix], {'Cache-Control': 'no-store'})
                return self.send_error(404)
            if path == '/api/library':
                items, scr, reviews = library_items(), screening_items(), load_reviews()
                lib = cached(LIBRARY, {})
                return self.send_json(dict(date=lib.get('date'), targets=lib.get('targets'), reviews_file=display(REVIEWS),
                                           items=[slim(x, scr.get(cid), reviews.get(cid)) for cid, x in items.items()]))
            if path.startswith('/api/envelope/'):
                item = library_items().get(unquote(path.rsplit('/', 1)[1]))
                return self.send_json(envelope(item)) if item else self.send_error(404)
            if path.startswith('/api/history/'):
                cid = unquote(path.rsplit('/', 1)[1])
                rows = []
                if HISTORY.exists():
                    for line in HISTORY.read_text(encoding='utf-8').splitlines():
                        r = json.loads(line)
                        if r.get('content_id') == cid:
                            rows.append(r)
                return self.send_json(rows[-20:])
            if path == '/api/status':
                return self.send_json(job)
            if path.startswith('/media/'):
                p = inside_root(path[len('/media/'):])
                if p and p.suffix.lower() in AUDIO_TYPES:
                    return self.send_file(p, AUDIO_TYPES[p.suffix.lower()])
                return self.send_error(404)
            if path.startswith('/evidence/'):
                p = inside_root(path[len('/evidence/'):])
                if p and p.suffix.lower() in TEXT_TYPES:
                    # Saved third-party pages are shown sandboxed: no scripts, no network.
                    return self.send_file(p, TEXT_TYPES[p.suffix.lower()], {'Content-Security-Policy': "sandbox; default-src 'none'; style-src 'unsafe-inline'; img-src data:"})
                return self.send_error(404)
            self.send_error(404)
        except Exception as e:
            self.send_json(dict(error=str(e)), 500)

    def do_POST(self):
        path = urlparse(self.path).path
        try:
            if path == '/api/review':
                body = self.body()
                with lock:
                    items = library_items()
                    record, errors = validate_review(body, items)
                    if errors:
                        return self.send_json(dict(ok=False, errors=errors), 422)
                    records = load_reviews()
                    records[record['content_id']] = record
                    save_reviews(records)
                    HISTORY.parent.mkdir(parents=True, exist_ok=True)
                    with HISTORY.open('a', encoding='utf-8') as f:
                        f.write(json.dumps(record, ensure_ascii=False) + '\n')
                return self.send_json(dict(ok=True, review=record))
            if path == '/api/import':
                data = self.body()
                if data.get('schema_version') != 1 or not isinstance(data.get('reviews'), list):
                    return self.send_json(dict(ok=False, errors=['不是审核记录格式（schema_version 1）']), 422)
                with lock:
                    items, records = library_items(), load_reviews()
                    added, skipped = 0, []
                    for r in data['reviews']:
                        item = items.get(r.get('content_id'))
                        if not item or r.get('distribution_sha256') != item['distribution']['sha256'] or r.get('decision') not in DECISIONS:
                            skipped.append(r.get('content_id'))
                            continue
                        old = records.get(r['content_id'])
                        if old and old.get('reviewed_at', '') >= r.get('reviewed_at', ''):
                            skipped.append(r['content_id'])
                            continue
                        records[r['content_id']] = dict(r, tool=r.get('tool', 'imported'))
                        added += 1
                    save_reviews(records)
                return self.send_json(dict(ok=True, added=added, skipped=skipped))
            if path == '/api/export':
                with lock:
                    if not REVIEWS.exists():
                        save_reviews({})
                    counts = exporter.export(str(REVIEWS), str(EXPORT_DIR))
                blocked = read_json(EXPORT_DIR / 'blocked.json', {'items': []})['items']
                reasons = collections.Counter(r for b in blocked for r in b['reasons'])
                return self.send_json(dict(ok=True, **counts, out_dir=display(EXPORT_DIR), top_reasons=reasons.most_common(8)))
            if path == '/api/rescan':
                if job['state'] == 'running':
                    return self.send_json(dict(ok=False, errors=['已有重建任务在运行']), 409)
                job.update(state='running', step='准备', log='', started=now(), finished=None)
                threading.Thread(target=run_rescan, daemon=True).start()
                return self.send_json(dict(ok=True))
            self.send_error(404)
        except Exception as e:
            self.send_json(dict(ok=False, errors=[str(e)]), 500)


def serve(port, open_browser=True):
    for p in range(port, port + 20):
        try:
            httpd = ThreadingHTTPServer(('127.0.0.1', p), Handler)
            break
        except OSError:
            continue
    else:
        raise SystemExit(f'端口 {port}–{port + 19} 都被占用')
    url = f'http://127.0.0.1:{httpd.server_address[1]}/'
    print(f'眠屿声音审阅工具已启动：{url}\n审核记录：{REVIEWS}\n关闭此窗口即停止服务。', flush=True)
    if open_browser:
        threading.Timer(0.6, lambda: webbrowser.open(url)).start()
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        pass
    return httpd


if __name__ == '__main__':
    a = argparse.ArgumentParser()
    a.add_argument('--port', type=int, default=8765)
    a.add_argument('--no-browser', action='store_true')
    args = a.parse_args()
    serve(args.port, not args.no_browser)
