"""“内容总览”页（/ 与 /content）：看做了哪些内容、各在什么分类，快速找到文稿和音源；也可以在线改稿、审稿。

由 server.py 在启动时 install()；只写 review-data 里的记录和用户在页面上保存的文稿，不改 index.json，不写入 App，不自动标记通过。
"""
from pathlib import Path
import json, os, sys, hashlib, datetime, threading

sr = None  # the server module, set by install()
overview = None
DOC_KEYS = dict(script='讲稿', facts='核查清单', review='审阅单', shownotes='节目简介')
SCRIPT_CHECKS = dict(facts_checked='事实已核对（核查清单里的存疑项已处理）', ai_disclosure='开头有 AI 声明',
                     structure='入场、主体、渐弱结构合适', sleep_fit='没有不适合睡前的内容', language='语句通顺、适合朗读')
CHARS_PER_MIN = 186  # 甜妹音实测整体语速（含停顿），用户 2026-10-30 认可
lock = threading.Lock()
SCRIPT_REVIEWS = SCRIPT_REVIEW_HISTORY = EDIT_LOG = BACKUPS = None


def install(server_module):
    global sr, overview, SCRIPT_REVIEWS, SCRIPT_REVIEW_HISTORY, EDIT_LOG, BACKUPS
    sr = server_module
    sys.path.insert(0, str(sr.ROOT / 'tools'))
    import build_content_overview
    overview = build_content_overview
    SCRIPT_REVIEWS = sr.DATA / '文稿审核记录.json'
    SCRIPT_REVIEW_HISTORY = sr.DATA / '文稿审核历史.jsonl'
    EDIT_LOG = sr.DATA / '文稿编辑记录.jsonl'
    BACKUPS = sr.DATA / '文稿历史'


def now():
    return datetime.datetime.now().astimezone().isoformat(timespec='seconds')


def sha_text(text):
    return hashlib.sha256(text.encode('utf-8')).hexdigest()


def append_jsonl(p, obj):
    p.parent.mkdir(parents=True, exist_ok=True)
    with p.open('a', encoding='utf-8') as f:
        f.write(json.dumps(obj, ensure_ascii=False) + '\n')


def spoken_entry(cid):
    return next((x for x in sr.spoken_index() if x['content_id'] == cid), None)


def doc_path(x, doc):
    """Absolute path of one of an item's documents, from index.json only (never from the request)."""
    if doc not in DOC_KEYS or not x or not x.get(f'{doc}_path'):
        return None
    p = (sr.LECTURES / x[f'{doc}_path']).resolve()
    return p if p.is_relative_to(sr.LECTURES.parent.resolve()) and p.suffix in ('.txt', '.md') else None


# ---------- script reviews ----------

def load_script_reviews():
    data = sr.read_json(SCRIPT_REVIEWS, None) or dict(schema_version=1, reviews=[])
    return {r['content_id']: r for r in data['reviews']}


def save_script_review(body):
    """Validate and store one script review. Returns (record, errors)."""
    x = spoken_entry(body.get('content_id'))
    script = doc_path(x, 'script')
    if not script or not script.is_file():
        return None, ['未知的文稿']
    errors = []
    if body.get('decision') not in sr.DECISIONS:
        errors.append('请选择审核结论')
    reviewer = str(body.get('reviewer', '')).strip()
    if not reviewer:
        errors.append('请填写审核人')
    current = sr.file_sha(script)
    if body.get('script_sha256') != current:
        errors.append('讲稿在你打开之后被改过，请刷新后再审')
    checks = {k: (body.get('checks') or {}).get(k) is True for k in SCRIPT_CHECKS}
    if not errors and body['decision'] == 'approved':
        errors += [f'未确认：{SCRIPT_CHECKS[k]}' for k, v in checks.items() if not v]
    if errors:
        return None, errors
    record = dict(content_id=x['content_id'], script_sha256=current, reviewer=reviewer, reviewed_at=now(), decision=body['decision'],
                  checks=checks, notes=str(body.get('notes', '')).strip(), tool='content_overview')
    with lock:
        records = load_script_reviews()
        records[record['content_id']] = record
        sr.write_json(SCRIPT_REVIEWS, dict(schema_version=1, updated_at=now(), reviews=sorted(records.values(), key=lambda r: r['content_id'])))
        append_jsonl(SCRIPT_REVIEW_HISTORY, record)
    return record, []


# ---------- editing ----------

def save_doc(p, base_sha, text, meta, backups=None, log=None):
    """Write an edited document if nobody changed it since it was opened. Keeps a dated backup of the previous text.
    Returns (result, error, status)."""
    backups, log = backups or BACKUPS, log or EDIT_LOG
    if not isinstance(text, str) or not text.strip():
        return None, '内容不能为空', 422
    old = p.read_text(encoding='utf-8-sig')
    if sha_text(old) != base_sha:
        return dict(current=old, current_sha256=sha_text(old)), '这个文件在你打开之后被别处改过。请先复制你的修改，再刷新后重新编辑。', 409
    text = text.replace('\r\n', '\n')
    if not text.endswith('\n'):
        text += '\n'
    if text == old:
        return dict(sha256=base_sha, changed=False), None, 200
    stamp = datetime.datetime.now().strftime('%Y%m%d-%H%M%S')
    backup = backups / meta['content_id'] / f'{stamp}-{p.name}'
    backup.parent.mkdir(parents=True, exist_ok=True)
    backup.write_text(old, encoding='utf-8')
    tmp = p.with_name(p.name + '.tmp')
    tmp.write_text(text, encoding='utf-8')
    os.replace(tmp, p)
    new_sha = sha_text(text)
    append_jsonl(log, dict(meta, path=sr.display(p), before_sha256=base_sha, after_sha256=new_sha, backup=sr.display(backup), saved_at=now()))
    return dict(sha256=new_sha, changed=True, backup=sr.display(backup)), None, 200


# ---------- item list ----------

def script_stats(text):
    body = [l for l in text.splitlines() if not (l.startswith('[') and l.endswith(']')) and not (l.startswith('【') and l.endswith('】'))]
    han = sum(1 for ch in ''.join(body) if '一' <= ch <= '鿿')
    return dict(chars=han, minutes=round(han / CHARS_PER_MIN, 1))


def audio_script_sha(a):
    if a.get('script_sha256'):
        return a['script_sha256']
    man = sr.read_json(sr.ROOT / a['manifest'], {}) if a.get('manifest') else {}
    return (man or {}).get('script_sha256')


def items():
    out = overview.collect(overview.Files(embed=False))
    reviews, index = load_script_reviews(), {x['content_id']: x for x in sr.spoken_index()}
    for it in out:
        if it['group'] != 'spoken':
            continue
        x = index.get(it['id'], {})
        script = doc_path(x, 'script')
        live = sr.file_sha(script) if script else None
        it['script_sha256'] = live
        if script and script.is_file():
            it.update(script_stats(script.read_text(encoding='utf-8-sig')))
        r = reviews.get(it['id'])
        it['script_review'] = dict(r, stale=r['script_sha256'] != live) if r else None
        versions = x.get('audio') or {}
        for a in it['audio']:
            used = audio_script_sha(versions.get(a['version'], {}))
            a['script_outdated'] = bool(used and live and used != live)
            a['distribution_sha256'] = (versions.get(a['version'], {}).get('distribution') or {}).get('sha256')
        it['editable'] = [k for k in DOC_KEYS if doc_path(x, k) and doc_path(x, k).is_file()]
    return out


# ---------- routes (called first from server.Handler) ----------

def handle_get(h, path, q):
    """Return True when this module answered the request."""
    if path in ('/', '/content', '/content.html'):
        h.send_file(sr.STATIC / 'content.html', sr.STATIC_TYPES['.html'], {'Cache-Control': 'no-store'})
    elif path == '/api/content/items':
        h.send_json(dict(items=items(), script_checks=SCRIPT_CHECKS, spoken_checks=sr.SPOKEN_CHECKS, doc_names=DOC_KEYS,
                         chars_per_min=CHARS_PER_MIN, category_names=overview.CATEGORY_ZH))
    elif path == '/api/content/doc':
        p = doc_path(spoken_entry(q.get('id')), q.get('doc'))
        if not p or not p.is_file():
            h.send_error(404)
        else:
            text = p.read_text(encoding='utf-8-sig')
            h.send_json(dict(text=text, sha256=sha_text(text), path=str(p), name=DOC_KEYS[q['doc']]))
    elif path == '/api/content/text':  # read-only text of an indexed document (evidence, legacy scripts, voice profiles)
        p = sr.inside_root(q.get('path', ''))
        if not p or p.suffix not in ('.txt', '.md'):
            h.send_error(404)
        else:
            h.send_json(dict(text=p.read_text(encoding='utf-8-sig'), path=str(p)))
    else:
        return False
    return True


def handle_post(h, path):
    if path == '/api/content/save':
        body = h.body()
        x = spoken_entry(body.get('content_id'))
        p = doc_path(x, body.get('doc'))
        if not p or not p.is_file():
            h.send_json(dict(ok=False, errors=['未知的文稿']), 422)
            return True
        with lock:
            res, err, status = save_doc(p, body.get('base_sha256'), body.get('text'),
                                        dict(content_id=x['content_id'], doc=body['doc'], editor=str(body.get('editor', '')).strip()))
        h.send_json(dict(ok=not err, errors=[err] if err else [], **(res or {})), status)
    elif path == '/api/content/script-review':
        record, errors = save_script_review(h.body())
        h.send_json(dict(ok=True, review=record) if record else dict(ok=False, errors=errors), 200 if record else 422)
    else:
        return False
    return True
