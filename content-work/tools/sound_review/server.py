"""眠屿声音审阅工具：本地服务。审核记录保存在 content-work/review-data，不依赖浏览器存储，也不写入App。

运行：python tools/sound_review/server.py [--port 8765] [--no-browser]
"""
from pathlib import Path
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
from urllib.parse import urlparse, unquote, parse_qs
import json, sys, os, re, socket, threading, subprocess, datetime, hashlib, argparse, webbrowser, collections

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
APP_CATALOG = ROOT.parent / 'apps/client/public/content-test/catalog.json'
LECTURES = ROOT / 'lectures'
SPOKEN_INDEX = LECTURES / 'index.json'
SPOKEN_REVIEWS = DATA / '人声审核记录.json'
SPOKEN_HISTORY = DATA / 'spoken-history.jsonl'
SPECTROGRAMS = DATA / 'spectrograms'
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


def app_assets():
    return {a['id']: a for a in cached(APP_CATALOG, {'assets': []}).get('assets', [])}


def slim(x, s, r, app=None):
    d, q, src = x['distribution'], x['qa'], x['source']
    er = (s or {}).get('editorial_review') or {}
    return dict(
        app=dict(status=(app.get('approval') or {}).get('status'), same_audio=app.get('sha256') == d['sha256']) if app else None,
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
    return envelope_of(ROOT / item['distribution']['path'], item['distribution']['sha256'])


def envelope_of(path, sha):
    cache = ENVELOPES / f'{sha}.json'
    hit = read_json(cache)
    if hit:
        return hit
    import numpy as np
    sr = 4000
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(path), '-f', 'f32le', '-ac', '1', '-ar', str(sr), '-'],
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


SPOKEN_CHECKS = dict(full_listened='完整听完', ai_disclosure='AI声明', pronunciation='读音', no_skip_repeat='无漏读重复',
                     pacing='语速停顿', audio_clean='音质', content_ok='内容核查', sleep_fit='睡前适配')
SEVERITIES = ('fix', 'note')
KIND_NAMES = dict(lecture='睡前讲堂', story='故事', dialogue='对谈', journey='慢旅行')


def file_sha(p):
    return hashlib.sha256(p.read_bytes()).hexdigest() if p.is_file() else None


def lecture_path(rel):
    """index.json paths are relative to lectures/; audio paths are relative to content-work."""
    return (LECTURES / rel) if rel else None


def spoken_index():
    return cached(SPOKEN_INDEX, [])


def spoken_key(cid, version):
    return f'{cid}::{version}'


def load_spoken_reviews():
    data = read_json(SPOKEN_REVIEWS, None) or dict(schema_version=1, reviews=[])
    return {spoken_key(r['content_id'], r['version']): r for r in data['reviews']}


def save_spoken_reviews(records):
    write_json(SPOKEN_REVIEWS, dict(schema_version=1, updated_at=now(),
                                    reviews=sorted(records.values(), key=lambda r: (r['content_id'], r['version']))))


def spoken_version(cid, version):
    x = next((i for i in spoken_index() if i['content_id'] == cid), None)
    return x, ((x or {}).get('audio') or {}).get(version)


def spoken_list():
    reviews, out = load_spoken_reviews(), []
    for x in spoken_index():
        base = dict(content_id=x['content_id'], title=x['title'], kind=x.get('kind'), form=x.get('form') or x.get('genre') or KIND_NAMES.get(x.get('kind'), x.get('kind')),
                    genre=x.get('genre'), clc=x.get('clc'), clc_name=x.get('clc_name'), stimulation=x.get('stimulation'),
                    han_chars=x.get('han_chars'), estimated_minutes=x.get('estimated_minutes'), status=x.get('status'),
                    script_path=display(lecture_path(x['script_path'])) if x.get('script_path') else None,
                    default_recommendation=x.get('default_recommendation', True))
        versions = x.get('audio') or {}
        if not versions:
            out.append(dict(base, version=None, voices=None, audio=None, review=None, review_stale=False))
        for v, a in versions.items():
            dist = a.get('distribution') or {}
            r = reviews.get(spoken_key(x['content_id'], v))
            out.append(dict(base, version=v, voices=a.get('voices') or {'旁白': v},
                            audio=dict(path=dist.get('path'), sha256=dist.get('sha256'), duration_minutes=a.get('duration_minutes'),
                                       lufs=a.get('integrated_lufs'), flagged=a.get('flagged_segments'), status=a.get('status')),
                            review=r, review_stale=bool(r) and r.get('distribution_sha256') != dist.get('sha256')))
    return out


def read_text(p):
    return p.read_text(encoding='utf-8-sig') if p and p.is_file() else None


def spoken_detail(cid, version):
    x, a = spoken_version(cid, version)
    if not x:
        return None
    script = lecture_path(x.get('script_path'))
    docs = {k: read_text(lecture_path(x.get(f'{k}_path'))) for k in ('facts', 'review', 'shownotes')}
    out = dict(content_id=cid, version=version, script=read_text(script), script_sha256=file_sha(script), docs=docs, segments=[], warnings=[])
    if not a:
        return out
    segs = read_json(ROOT / a['workdir'] / 'segments.json', {}) or {}
    man = read_json(ROOT / a['manifest'], {}) or {}
    speech = {s['id']: s for s in man.get('segments', [])}
    flagged = {}
    for f in man.get('flagged_segments') or []:
        if isinstance(f, dict):
            flagged[f.get('id')] = '；'.join(f.get('flags') or []) or '工具标记'
        else:
            flagged[str(f)] = '工具标记'
    # The master is head silence + each segment + its pause + tail silence; rebuild the timeline from that.
    t = segs.get('head_silence_s', 0.0)
    for s in segs.get('segments', []):
        m = speech.get(s['id'], {})
        dur = m.get('speech_seconds', 0.0)
        out['segments'].append(dict(id=s['id'], start=round(t, 2), end=round(t + dur, 2), text=s['text'], part=s.get('part'),
                                    speaker=s.get('speaker'), paragraph=s.get('paragraph'), chars_per_min=m.get('chars_per_min'),
                                    flag=flagged.get(s['id'])))
        t += dur + s.get('pause_after_s', 0.0)
    out.update(duration=man.get('duration_seconds'), median_chars_per_min=man.get('median_chars_per_min'),
               part_median_chars_per_min=man.get('part_median_chars_per_min'), voices=a.get('voices') or {'旁白': version})
    if man.get('script_sha256') and out['script_sha256'] and man['script_sha256'] != out['script_sha256']:
        out['warnings'].append('讲稿在这版配音之后被修改过，音频和稿子可能对不上')
    out['warnings'] += [str(w) for w in man.get('warnings') or []]
    return out


def spectrogram(cid, version, start=None, dur=30):
    """Spectrogram PNG (0–8 kHz, log frequency), cached by audio hash.
    Without start: the whole episode as an overview strip. With start: a dur-second close-up window."""
    x, a = spoken_version(cid, version)
    dist = (a or {}).get('distribution') or {}
    if not dist.get('sha256'):
        return None
    look = 'aresample=16000,showspectrumpic=s={}:legend=0:color=viridis:scale=cbrt:fscale=log'
    if start is None:
        p, args, size = SPECTROGRAMS / f"{dist['sha256']}-v2.png", [], '1800x120'
    else:
        start = max(0, int(float(start)))
        p, args, size = SPECTROGRAMS / f"{dist['sha256']}-{start}-{dur}.png", ['-ss', str(start), '-t', str(dur)], '1200x200'
    if not p.exists():
        p.parent.mkdir(parents=True, exist_ok=True)
        tmp = p.with_name(p.stem + '.tmp.png')
        subprocess.run(['ffmpeg', '-v', 'error', '-y', *args, '-i', str(ROOT / dist['path']), '-lavfi', look.format(size), str(tmp)],
                       check=True, capture_output=True)
        os.replace(tmp, p)
    return p


def open_target(cid, version, what):
    """Open a known file of this item with the system's default program. Only paths from the index, only inside content-work."""
    x, a = spoken_version(cid, version)
    if not x:
        return None, '未知的人声内容'
    audio = ROOT / a['distribution']['path'] if a and (a.get('distribution') or {}).get('path') else None
    script = lecture_path(x.get('script_path'))
    p = {'script': script, 'audio': audio, 'folder': audio or script}.get(what)
    if not p:
        return None, '这一项没有对应的文件' if what in ('script', 'audio', 'folder') else '未知的打开方式'
    p = p.resolve()
    if not p.is_relative_to(ROOT.resolve()) or not p.is_file():
        return None, '文件不存在：' + display(p)
    if os.name == 'nt':
        if what == 'folder':
            subprocess.Popen(['explorer', '/select,', str(p)])
        else:
            os.startfile(str(p))
    else:
        subprocess.Popen(['open' if sys.platform == 'darwin' else 'xdg-open', str(p.parent if what == 'folder' else p)])
    return display(p), None


def validate_spoken(body):
    cid, version = body.get('content_id'), body.get('version')
    x, a = spoken_version(cid, version)
    if not a:
        return None, ['未知的人声内容或配音版本']
    dist = a.get('distribution') or {}
    errors = []
    if body.get('decision') not in DECISIONS:
        errors.append('审核结论无效')
    if not str(body.get('reviewer', '')).strip():
        errors.append('请填写审核人')
    if body.get('distribution_sha256') != dist.get('sha256'):
        errors.append('音频文件已变化，请刷新后重新试听')
    notes = []
    for n in body.get('segment_notes') or []:
        if isinstance(n, dict) and str(n.get('text', '')).strip():
            notes.append(dict(segment_id=str(n.get('segment_id', '')), time=n.get('time'), severity=n.get('severity') if n.get('severity') in SEVERITIES else 'note',
                              text=str(n['text']).strip()))
    record = dict(content_id=cid, version=version, distribution_sha256=dist.get('sha256'),
                  script_sha256=file_sha(lecture_path(x.get('script_path'))), reviewer=str(body.get('reviewer', '')).strip(),
                  reviewed_at=now(), decision=body.get('decision'), checks={k: (body.get('checks') or {}).get(k) is True for k in SPOKEN_CHECKS},
                  segment_notes=notes, notes=str(body.get('notes', '')).strip(),
                  listening=body.get('listening') if isinstance(body.get('listening'), dict) else None, tool='spoken_review')
    if not errors and record['decision'] == 'approved':
        errors += [f'未确认：{SPOKEN_CHECKS[k]}' for k, v in record['checks'].items() if not v]
        if any(n['severity'] == 'fix' for n in notes):
            errors.append('还有标为"需修改"的片段问题，不能通过')
    return record, errors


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
            if content.handle_get(self, path, {k: v[0] for k, v in parse_qs(url.query).items()}):
                return
            if path in ('/', '/index.html', '/sound'):
                return self.send_file(STATIC / 'index.html', STATIC_TYPES['.html'], {'Cache-Control': 'no-store'})
            if path in ('/spoken', '/spoken.html'):
                return self.send_file(STATIC / 'spoken.html', STATIC_TYPES['.html'], {'Cache-Control': 'no-store'})
            if path == '/api/spoken':
                return self.send_json(dict(reviews_file=display(SPOKEN_REVIEWS), items=spoken_list()))
            q = {k: v[0] for k, v in parse_qs(url.query).items()}
            if path == '/api/spoken/detail':
                d = spoken_detail(q.get('id'), q.get('v'))
                return self.send_json(d) if d else self.send_error(404)
            if path == '/api/spoken/envelope':
                x, a = spoken_version(q.get('id'), q.get('v'))
                dist = (a or {}).get('distribution') or {}
                return self.send_json(envelope_of(ROOT / dist['path'], dist['sha256'])) if dist.get('sha256') else self.send_error(404)
            if path == '/api/spoken/spectrogram':
                p = spectrogram(q.get('id'), q.get('v'), q.get('start'))
                return self.send_file(p, 'image/png', {'Cache-Control': 'max-age=86400'}) if p else self.send_error(404)
            if path == '/api/spoken/history':
                key, rows = spoken_key(q.get('id'), q.get('v')), []
                if SPOKEN_HISTORY.exists():
                    rows = [r for r in map(json.loads, SPOKEN_HISTORY.read_text(encoding='utf-8').splitlines())
                            if spoken_key(r.get('content_id'), r.get('version')) == key]
                return self.send_json(rows[-20:])
            if path.startswith('/static/'):
                p = (STATIC / path[len('/static/'):]).resolve()
                if p.is_relative_to(STATIC) and p.is_file() and p.suffix in STATIC_TYPES:
                    return self.send_file(p, STATIC_TYPES[p.suffix], {'Cache-Control': 'no-store'})
                return self.send_error(404)
            if path == '/api/library':
                items, scr, reviews, app = library_items(), screening_items(), load_reviews(), app_assets()
                lib = cached(LIBRARY, {})
                return self.send_json(dict(date=lib.get('date'), targets=lib.get('targets'), reviews_file=display(REVIEWS),
                                           items=[slim(x, scr.get(cid), reviews.get(cid), app.get(cid)) for cid, x in items.items()]))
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
            if content.handle_post(self, path):
                return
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
            if path == '/api/spoken/open':
                body = self.body()
                shown, err = open_target(body.get('content_id'), body.get('version'), body.get('what'))
                return self.send_json(dict(ok=True, path=shown)) if shown else self.send_json(dict(ok=False, errors=[err]), 422)
            if path == '/api/spoken/review':
                body = self.body()
                with lock:
                    record, errors = validate_spoken(body)
                    if errors:
                        return self.send_json(dict(ok=False, errors=errors), 422)
                    records = load_spoken_reviews()
                    records[spoken_key(record['content_id'], record['version'])] = record
                    save_spoken_reviews(records)
                    SPOKEN_HISTORY.parent.mkdir(parents=True, exist_ok=True)
                    with SPOKEN_HISTORY.open('a', encoding='utf-8') as f:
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


class Server(ThreadingHTTPServer):
    # On Windows SO_REUSEADDR lets a second copy bind the same port, and requests then hit whichever copy answers.
    allow_reuse_address = os.name != 'nt'

    def server_bind(self):
        if os.name == 'nt':
            self.socket.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE, 1)
        super().server_bind()


def serve(port, open_browser=True):
    for p in range(port, port + 20):
        try:
            httpd = Server(('127.0.0.1', p), Handler)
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


sys.path.insert(0, str(HERE))
import content  # noqa: E402  “内容总览”页（/ 与 /content），见 content.py
content.install(sys.modules[__name__])


if __name__ == '__main__':
    a = argparse.ArgumentParser()
    a.add_argument('--port', type=int, default=8765)
    a.add_argument('--no-browser', action='store_true')
    args = a.parse_args()
    serve(args.port, not args.no_browser)
