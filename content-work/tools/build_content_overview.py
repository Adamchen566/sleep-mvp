"""Build 内容总览.md (and, with --html, an offline 内容总览.html snapshot): every script, review sheet and audio file in content-work.
The interactive view is the 内容总览 tab of the sound review tool (tools/sound_review/content.py), which uses collect() below.

Read-only over the indexes; never edits content, reviews or approvals. Re-run whenever content changes:
  python tools/build_content_overview.py [--out DIR] [--html]
"""
from pathlib import Path
import json, argparse, datetime

ROOT = Path(__file__).resolve().parents[1]  # content-work
LECT = ROOT / 'lectures'
TEMPLATE = Path(__file__).resolve().parent / 'content_overview' / 'template.html'
APP_CATALOG = ROOT.parent / 'apps/client/public/content-test/catalog.json'

KIND = {'lecture': '讲堂', 'story': '故事', 'dialogue': '对谈', 'journey': '慢旅行'}
STATUS = {'draft_awaiting_fact_review': '待核对事实', 'draft_awaiting_editorial_review': '待编辑审阅', 'draft_awaiting_review': '待审阅',
          'awaiting_human_review': '待试听', 'approved': '已通过', 'needs_work': '需修改', 'rejected': '退回', 'generated': '已生成'}
DECISION = {'approved': '已通过', 'needs_work': '需修改', 'rejected': '退回'}
SUBGROUP = {'environment': '环境声', 'asmr': 'ASMR', 'noise': '噪音', 'music': '音乐'}
CATEGORY_ZH = dict(rain='雨', ocean='海浪', stream='溪流', wind='风', fire='火', forest='森林', waterfall='瀑布', night='夜晚', birds='鸟鸣',
                   machine='机器', train='火车', insects='虫鸣', fan='风扇', aircon='空调', metro='地铁', car='车内', cafe='咖啡馆',
                   ventilation='通风', cave='洞穴', countryside='乡村', boat='船', rowing='划船', room='室内',
                   pages='翻书', tapping='轻敲', brushing='刷擦', writing='书写', cloth='布料', purring='猫咪呼噜', paper='纸张',
                   typing='打字', leaves='落叶', gravel='碎石', clock='钟表', rainstick='雨棍',
                   white='白噪音', pink='粉噪音', brown='棕噪音',
                   ambient='氛围', piano='钢琴', guitar='吉他', harp='竖琴', flute='长笛', musicbox='八音盒', minimal='极简',
                   ensemble='合奏', rhythm='节奏', chill='轻松', classical_pop='古典流行', bells='钟声', jazz_guitar='爵士吉他', bossa='波萨诺瓦')
TEXT_SUFFIXES = {'.txt', '.md'}


def read_json(p, default=None):
    try:
        return json.loads(p.read_text(encoding='utf-8-sig'))
    except FileNotFoundError:
        return default


def rel(p):
    return p.resolve().relative_to(ROOT.resolve()).as_posix()


class Files:
    """Collects every referenced file once: existence, absolute path, and text for scripts and notes."""
    def __init__(self, embed=True):
        self.texts, self.missing, self.embed = {}, [], embed

    def ref(self, label, path, embed=False):
        if not path:
            return None
        p = ROOT / path
        ok = p.is_file()
        if not ok:
            self.missing.append(path)
        elif embed and self.embed and p.suffix in TEXT_SUFFIXES and path not in self.texts:
            self.texts[path] = p.read_text(encoding='utf-8-sig')
        return dict(label=label, path=path, abs=str(p.resolve()), exists=ok)


def reviews(path, key):
    data = read_json(path, None) or {}
    return {key(r): r for r in data.get('reviews', [])}


def review_state(r, sha):
    if not r:
        return None
    return dict(decision=DECISION.get(r.get('decision'), r.get('decision')), reviewer=r.get('reviewer'),
                at=(r.get('reviewed_at') or '')[:10], stale=r.get('distribution_sha256') != sha)


def spoken_items(f):
    revs = reviews(ROOT / 'review-data/人声审核记录.json', lambda r: f"{r['content_id']}::{r['version']}")
    out = []
    for x in read_json(LECT / 'index.json', []):
        lp = lambda k: f'lectures/{x[k]}' if x.get(k) else None
        docs = [d for d in (f.ref('讲稿', lp('script_path'), True), f.ref('核查清单', lp('facts_path'), True),
                            f.ref('审阅单', lp('review_path'), True), f.ref('节目简介', lp('shownotes_path'), True)) if d]
        audio = []
        for v, a in (x.get('audio') or {}).items():
            dist, master = a.get('distribution') or {}, a.get('master') or {}
            audio.append(dict(version=v, voices=a.get('voices'), minutes=a.get('duration_minutes'), lufs=a.get('integrated_lufs'),
                              flagged=a.get('flagged_segments'), status=STATUS.get(a.get('status'), a.get('status')),
                              mp3=f.ref('MP3', dist.get('path')), wav=f.ref('WAV', master.get('path')),
                              folder=dict(path=a.get('workdir'), abs=str((ROOT / a['workdir']).resolve())) if a.get('workdir') else None,
                              review=review_state(revs.get(f"{x['content_id']}::{v}"), dist.get('sha256'))))
        out.append(dict(group='spoken', type=KIND.get(x.get('kind'), x.get('kind') or '人声'), id=x['content_id'], title=x['title'],
                        form=x.get('form') or x.get('genre') or '', clc=x.get('clc') or '', clc_name=x.get('clc_name') or '',
                        tags=x.get('tags') or [], chars=x.get('han_chars'), minutes=x.get('estimated_minutes'),
                        status=STATUS.get(x.get('status'), x.get('status') or ''), stimulation=x.get('stimulation'),
                        default=x.get('default_recommendation', True), docs=docs, audio=audio))
    return out


def legacy_items(f):
    out = []
    for x in read_json(ROOT / 'scripts/index.json', []):
        docs = [d for d in (f.ref('讲稿', x.get('body_path'), True), f.ref('审阅单', x.get('review_path'), True)) if d]
        out.append(dict(group='legacy', type='早期短稿', id=x['content_id'], title=x['title'], form=x.get('kind', ''),
                        clc='', clc_name=x.get('category', ''), tags=x.get('tags') or [], chars=x.get('unicode_codepoints'),
                        minutes=(x.get('duration_estimate_minutes') or [None])[0], status=STATUS.get(x.get('status'), x.get('status') or ''),
                        docs=docs, audio=[]))
    return out


def sound_items(f):
    lib = read_json(ROOT / 'beta-120/library.json', {'items': []})['items']
    scr = {s['content_id']: s for s in read_json(ROOT / 'beta-120/声音客观筛查.json', {'items': []})['items']}
    revs = reviews(ROOT / 'review-data/审核记录.json', lambda r: r['content_id'])
    app = {a['id']: a for a in (read_json(APP_CATALOG, {}) or {}).get('assets', [])}
    out = []
    for x in lib:
        d, o, src = x['distribution'], x.get('original') or {}, x.get('source') or {}
        er = (scr.get(x['content_id']) or {}).get('editorial_review') or {}
        ev = (src.get('evidence_paths') or [None])[0]
        out.append(dict(group='sound', type='音乐' if x['primary_group'] == 'music' else '声音素材', id=x['content_id'], title=x['title'],
                        form=SUBGROUP.get(x['subgroup'], x['subgroup']), clc='', clc_name=CATEGORY_ZH.get(x.get('category'), x.get('category', '')),
                        category=x.get('category', ''), tags=x.get('keywords') or [],
                        intro=x.get('intro', ''), seconds=x.get('duration_seconds'), tier=(er.get('tier') or '')[:1], tier_note=er.get('note', ''),
                        license=src.get('license'), author=src.get('author'), status='短原料' if x.get('material_status', '').startswith('short') else '',
                        in_app=x['content_id'] in app and app[x['content_id']].get('sha256') == d['sha256'],
                        docs=[d for d in (f.ref('许可证据', ev),) if d],
                        audio=[dict(version='试听版', mp3=f.ref('MP3', d['path']), wav=f.ref('原件', o.get('path')),
                                    review=review_state(revs.get(x['content_id']), d['sha256']))]))
    return out


def supplement_items(f, known):
    """Assets already in the app catalog that no index above covers, e.g. supplements/interview-arts-01."""
    out = []
    for a in (read_json(APP_CATALOG, {}) or {}).get('assets', []):
        folder = ROOT / 'supplements' / a['id']
        if a['id'] in known or not folder.is_dir():
            continue
        p = lambda name: rel(folder / name) if (folder / name).is_file() else None
        out.append(dict(group='supplement', type='外部补充', id=a['id'], title=a.get('title', a['id']), form=a.get('kind', ''),
                        clc='', clc_name=a.get('category', ''), tags=a.get('tags') or [], intro=a.get('subtitle', ''),
                        seconds=(a.get('durationMs') or 0) / 1000 or None, license=a.get('licenseName'), status='', in_app=True,
                        docs=[d for d in (f.ref('说明', p('README.md'), True), f.ref('署名', p('ATTRIBUTION.txt'), True)) if d],
                        audio=[dict(version='试听版', mp3=f.ref('MP3', p(f"{a['id']}.mp3")), review=None)] if p(f"{a['id']}.mp3") else []))
    return out


def voice_items(f):
    out = []
    for vj in sorted((LECT / 'voices').glob('*/voice.json')):
        v, name = read_json(vj, {}), vj.parent.name
        ident = (v.get('identity') or {}).get('audio')
        identity = f.ref('身份录音', rel(vj.parent / ident)) if ident and (vj.parent / ident).is_file() else None
        profile = LECT / 'voices' / f'{name}.md'
        out.append(dict(group='voice', type='主播音色', id=name, title=name + (f"（{v['variant']}）" if v.get('variant') else ''), form='',
                        clc='', clc_name='', tags=[], status='身份录音已确定' if identity else '设计中',
                        docs=[d for d in (f.ref('音色档案', rel(profile), True) if profile.is_file() else None,) if d],
                        audio=[dict(version='身份录音', mp3=identity, review=None)] if identity else []))
    return out


def build_markdown(items, built):
    def link(d):
        return f"[{d['label']}](<{d['path']}>)" + ('' if d['exists'] else '（缺失）')
    lines = [f'# 内容总览', '', f'生成时间：{built}。由 `tools/build_content_overview.py` 生成，请不要手动修改；双击 `声音审阅工具.bat` 启动时会重新生成；在它的"内容总览"页里可以搜索、试听、改稿和审核。', '']
    sections = [('人声内容', 'spoken'), ('主播音色', 'voice'), ('声音素材与音乐', 'sound'), ('外部补充', 'supplement'), ('早期短稿', 'legacy')]
    for name, g in sections:
        rows = [x for x in items if x['group'] == g]
        lines += [f'## {name}（{len(rows)}）', '', '| 类型 | 标题 | ID | 文稿 | 音频 |', '| --- | --- | --- | --- | --- |']
        for x in rows:
            docs = '、'.join(link(d) for d in x['docs']) or '—'
            auds = '、'.join(f"{a['version']}：{link(a['mp3'])}" for a in x['audio'] if a.get('mp3')) or '—'
            lines.append(f"| {x['type']}{('·' + x['form']) if x['form'] else ''} | {x['title']} | `{x['id']}` | {docs} | {auds} |")
        lines.append('')
    return '\n'.join(lines)


def collect(f):
    items = spoken_items(f) + voice_items(f) + sound_items(f) + legacy_items(f)
    return items + supplement_items(f, {x['id'] for x in items})


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--out', default=str(ROOT), help='输出目录，默认 content-work')
    ap.add_argument('--html', action='store_true', help='同时生成离线网页快照 内容总览.html')
    a = ap.parse_args()
    f = Files()
    items = collect(f)
    built = datetime.datetime.now().astimezone().strftime('%Y-%m-%d %H:%M')
    data = dict(built=built, root=str(ROOT.resolve()), items=items, texts=f.texts, missing=sorted(set(f.missing)))
    payload = json.dumps(data, ensure_ascii=False).replace('</', '<\\/')
    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    if a.html:
        (out / '内容总览.html').write_text(TEMPLATE.read_text(encoding='utf-8').replace('/*__DATA__*/null', payload), encoding='utf-8')
    (out / '内容总览.md').write_text(build_markdown(items, built), encoding='utf-8')
    counts = {}
    for x in items:
        counts[x['type']] = counts.get(x['type'], 0) + 1
    print('已生成内容总览：' + '，'.join(f'{k} {v}' for k, v in counts.items()) + f"；缺失文件 {len(data['missing'])} 个")
    for m in data['missing']:
        print('  缺失：' + m)


if __name__ == '__main__':
    main()
