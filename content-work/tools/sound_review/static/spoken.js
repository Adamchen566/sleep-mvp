'use strict';
const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const e = document.createElement(tag); Object.assign(e, props); e.append(...kids.filter(k => k != null)); return e; };
const fmt = s => { s = Math.max(0, s || 0); return `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`; };
const store = { get(k, d) { try { return localStorage.getItem(k) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, v); } catch {} } };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

const CHECKS = {
  full_listened: '已完整听完',
  ai_disclosure: '开头有AI声明（对谈还要说明角色是虚构的）',
  pronunciation: '读音正确：多音字、人名地名、数字年份',
  no_skip_repeat: '没有漏读、重复、吞字或读串行',
  pacing: '语速和停顿自然，渐弱段明显放慢',
  audio_clean: '没有杂音、爆音、截断或音量突变',
  content_ok: '讲堂：已看事实核查清单的存疑项；故事：情节和用词适合睡前',
  sleep_fit: '整体适合睡前收听，刺激度标注合适',
};
const QUICK = ['读音错误', '漏读', '重复/吞字', '语速太快', '停顿太长', '杂音/爆音', '语气不对', '事实存疑', '用词不适合睡前'];
const STATE_TEXT = { approved: '已通过', needs_work: '需修改', rejected: '已退回', stale: '需重审', pending: '待审核', no_audio: '未配音' };
const PART_TEXT = { intro: '入场', body: '主体', fade: '渐弱' };
const CLC_NAMES = { B: '哲学、宗教', F: '经济', G: '文化、教育、体育', H: '语言、文字', I: '文学', J: '艺术', K: '历史', N: '自然科学', P: '天文、地球', Q: '生物', R: '医药卫生', S: '农业', T: '工业技术', U: '交通运输', V: '航空航天', Z: '特色形态' };

let items = [], filtered = [], cur = null, detail = null, segs = [], nowIdx = -1, oneSeg = -1, zoomStart = -1;
const ZOOM = 30;
let form = { decision: null, checks: {}, notes: [] };
const heard = new Map();
const A = $('audio');
const keyOf = x => `${x.content_id}::${x.version || ''}`;

/* ---------- data ---------- */
async function api(path, body) {
  const r = await fetch(path, body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await r.json().catch(() => ({ errors: [`服务返回 ${r.status}`] }));
  if (!r.ok) throw Object.assign(new Error((data.errors || [data.error || r.status]).join('；')), { data });
  return data;
}
const stateOf = x => !x.audio ? 'no_audio' : !x.review ? 'pending' : x.review_stale ? 'stale' : x.review.decision;
const voicesText = x => x.voices ? Object.entries(x.voices).map(([r, v]) => Object.keys(x.voices).length > 1 ? `${r}·${v}` : v).join(' / ') : '未配音';
const voiceNames = x => x.voices ? [...new Set(Object.values(x.voices))] : [];
const clcName = x => `${x.clc || '?'} ${x.clc_name || CLC_NAMES[x.clc] || ''}`.trim();

async function load(keepKey) {
  const data = await api('/api/spoken');
  items = data.items;
  $('summary').textContent = `人声 ${items.filter(x => x.audio).length} 个配音版本 · 记录保存在 content-work/${data.reviews_file}`;
  fillFilter('f-clc', [...new Set(items.map(clcName))].sort());
  fillFilter('f-form', [...new Set(items.map(x => x.form))].sort());
  fillFilter('f-voice', [...new Set(items.flatMap(voiceNames))].sort().concat(['未配音']));
  drawProgress(); drawList();
  const k = keepKey || (filtered.find(x => x.audio) && keyOf(filtered.find(x => x.audio)));
  if (k) select(k, true);
}
function fillFilter(id, values) {
  const s = $(id), keep = store.get('sp-' + id, s.value);
  s.replaceChildren(s.options[0]);
  values.forEach(v => s.append(el('option', { value: v, textContent: v })));
  s.value = values.includes(keep) ? keep : 'all';
}

/* ---------- list ---------- */
function matches(x) {
  const q = $('f-search').value.trim().toLowerCase(), c = $('f-clc').value, f = $('f-form').value, st = $('f-state').value, v = $('f-voice').value;
  return (v === 'all' || (v === '未配音' ? !x.audio : voiceNames(x).includes(v))) && (c === 'all' || clcName(x) === c) && (f === 'all' || x.form === f) && (st === 'all' || stateOf(x) === st)
    && (!q || `${x.title} ${x.content_id} ${x.version || ''} ${x.form}`.toLowerCase().includes(q));
}
function drawList() {
  filtered = items.filter(matches).sort((a, b) => clcName(a).localeCompare(clcName(b)) || a.form.localeCompare(b.form) || a.title.localeCompare(b.title) || (a.version || '').localeCompare(b.version || ''));
  const list = $('list'); list.replaceChildren();
  let head = null;
  for (const x of filtered) {
    const h = clcName(x);
    if (h !== head) { list.append(el('div', { className: 'group-head', textContent: h })); head = h; }
    const st = stateOf(x);
    const dur = x.audio ? fmt((x.audio.duration_minutes || 0) * 60) : `约${Math.round(x.estimated_minutes || 0)}分`;
    const row = el('div', { className: 'item' + (x.audio ? '' : ' noaudio'), role: 'option', tabIndex: -1 },
      el('span', { className: 'tier', textContent: x.stimulation ?? '–', title: '刺激度' }),
      el('div', {}, el('div', { className: 't', textContent: x.title }), el('div', { className: 's', textContent: `${x.form} · ${voicesText(x)} · ${dur}` })),
      el('span', { className: `st ${st}`, textContent: STATE_TEXT[st] }));
    row.dataset.key = keyOf(x);
    row.setAttribute('aria-selected', String(cur && keyOf(cur) === keyOf(x)));
    row.onclick = () => select(keyOf(x));
    list.append(row);
  }
  if (!filtered.length) list.append(el('p', { className: 'muted', style: 'padding:12px', textContent: '没有符合筛选的内容。' }));
}
function drawProgress() {
  const box = $('progress'); box.replaceChildren();
  const byForm = {};
  items.filter(x => x.audio).forEach(x => (byForm[x.form] = byForm[x.form] || []).push(x));
  for (const [name, xs] of Object.entries(byForm)) {
    const c = s => xs.filter(x => stateOf(x) === s).length;
    const track = el('div', { className: 'track' });
    [['approved', 'var(--a)'], ['needs_work', 'var(--b)'], ['rejected', 'var(--d)']].forEach(([s, col]) => track.append(el('i', { style: `width:${100 * c(s) / xs.length}%;background:${col}` })));
    box.append(el('div', { className: 'bar', title: `通过 ${c('approved')} · 需修改 ${c('needs_work')} · 退回 ${c('rejected')}` },
      el('small', { textContent: `${name} ${c('approved') + c('needs_work') + c('rejected')}/${xs.length}` }), track));
  }
}

/* ---------- select ---------- */
async function select(key, keepPlaying) {
  const x = items.find(i => keyOf(i) === key);
  if (!x) return;
  if (!keepPlaying) A.pause();
  cur = x; nowIdx = -1; oneSeg = -1; zoomStart = -1;
  document.querySelectorAll('#list .item').forEach(r => r.setAttribute('aria-selected', String(r.dataset.key === key)));
  $('empty').hidden = true; $('player').hidden = false; $('review').hidden = false;
  $('p-title').textContent = x.title;
  $('p-meta').textContent = `${clcName(x)} · ${x.form}${x.stimulation != null ? ` · 刺激度 ${x.stimulation}` : ''} · ${voicesText(x)} · ${x.content_id}` + (x.default_recommendation === false ? ' · 不进默认推荐' : '');
  const st = stateOf(x); $('p-state').className = `tier-badge ${st}`; $('p-state').textContent = STATE_TEXT[st];
  $('audio-block').hidden = !x.audio; $('no-audio').hidden = !!x.audio;
  document.querySelector('[data-open=audio]').disabled = !x.audio; $('o-msg').textContent = '';
  const link = (id, path) => { const a = $(id); if (path) a.href = path; else a.removeAttribute('href'); };
  link('o-script', x.script_path ? '/evidence/' + x.script_path.split('/').map(encodeURIComponent).join('/') : null);
  link('o-audio', x.audio ? '/media/' + x.audio.path.split('/').map(encodeURIComponent).join('/') : null);
  detail = await api(`/api/spoken/detail?id=${encodeURIComponent(x.content_id)}&v=${encodeURIComponent(x.version || '')}`);
  if (cur !== x) return;
  segs = detail.segments || [];
  const warn = [...(detail.warnings || [])];
  if (x.audio && x.audio.flagged) warn.push(`配音工具标记了 ${x.audio.flagged} 个语速异常的片段（橙色），请重点听；大多数是有意放慢的句子。`);
  $('p-warn').hidden = !warn.length; $('p-warn').replaceChildren(...warn.map(w => el('div', { textContent: w })));
  ['facts', 'review', 'shownotes'].forEach(k => { document.querySelector(`[data-tab="${k}"]`).hidden = !detail.docs[k]; });
  showTab('form');
  if (x.audio) {
    A.src = '/media/' + x.audio.path.split('/').map(encodeURIComponent).join('/');
    A.playbackRate = Number($('b-rate').value);
    $('spec').src = `/api/spoken/spectrogram?id=${encodeURIComponent(x.content_id)}&v=${encodeURIComponent(x.version)}&h=${x.audio.sha256.slice(0, 12)}&style=2`;
  } else { A.removeAttribute('src'); A.load(); }
  drawScript(); fillForm(); loadHistory(); updateZoom(0); draw();
  $('s-meta').textContent = x.audio ? `${segs.length} 句 · 点击句子跳转，句尾按钮可加标注` : `约 ${x.han_chars || '?'} 字`;
}
function listenSet() { const k = cur && keyOf(cur); if (!heard.has(k)) heard.set(k, new Set()); return heard.get(k); }

/* ---------- script ---------- */
function drawScript() {
  const box = $('script'); box.replaceChildren();
  box.classList.toggle('plain', !segs.length);
  if (!segs.length) { box.textContent = (detail.script || '').replace(/^\[(入场|主体|渐弱)\]\s*$/gm, '—— $1 ——'); return; }
  let part = null;
  const noted = new Set(form.notes.map(n => n.segment_id));
  segs.forEach((s, i) => {
    if (s.part !== part) { box.append(el('div', { className: 'part-head', textContent: PART_TEXT[s.part] || s.part || '' })); part = s.part; }
    const side = el('div', { className: 'side' });
    if (s.flag) side.append(el('span', { className: 'flag', title: s.flag, textContent: `⚠ ${s.chars_per_min}字/分` }));
    if (noted.has(s.id)) side.append(el('span', { className: 'has-note', textContent: '● 已标注' }));
    const add = el('button', { className: 'addn', type: 'button', textContent: '+标注', title: '给这一句加标注' });
    add.onclick = e => { e.stopPropagation(); addNote(i); };
    side.append(add);
    const tx = el('div', { className: 'tx' });
    if (s.speaker) tx.append(el('span', { className: 'sp', textContent: s.speaker }));
    tx.append(s.text);
    const row = el('div', { className: 'seg', id: 'seg-' + i }, el('span', { className: 'tm', textContent: fmt(s.start) }), tx, side);
    row.onclick = () => seekSeg(i, true);
    box.append(row);
  });
  markHeard();
}
function segAt(t) {
  let lo = 0, hi = segs.length - 1, ans = -1;
  while (lo <= hi) { const m = (lo + hi) >> 1; if (segs[m].start <= t + 0.05) { ans = m; lo = m + 1; } else hi = m - 1; }
  return ans;
}
function seekSeg(i, play) {
  if (!segs[i] || !cur.audio) return;
  A.currentTime = Math.max(0, segs[i].start - 0.15);
  if ($('b-one').checked) oneSeg = i;
  if (play) A.play().catch(() => {});
}
function markNow(i) {
  if (i === nowIdx) return;
  const old = $('seg-' + nowIdx); if (old) old.classList.remove('now');
  nowIdx = i;
  const row = $('seg-' + i);
  if (!row) return;
  row.classList.add('now');
  if ($('b-follow').checked) {
    const box = $('script'), top = row.offsetTop;
    if (top < box.scrollTop + 30 || top > box.scrollTop + box.clientHeight - 80) box.scrollTop = top - box.clientHeight / 3;
  }
}
function markHeard() {
  const set = listenSet();
  segs.forEach((s, i) => {
    const row = $('seg-' + i); if (!row) return;
    let n = 0, need = Math.max(1, Math.floor(s.end) - Math.floor(s.start));
    for (let t = Math.floor(s.start); t < Math.floor(s.end); t++) if (set.has(t)) n++;
    row.classList.toggle('heard', n >= need * 0.8);
  });
}

/* ---------- drawing ---------- */
function draw() {
  const c = $('overlay'), w = c.clientWidth, h = c.clientHeight, dpr = window.devicePixelRatio || 1;
  if (!w) return;
  if (c.width !== Math.round(w * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
  const g = c.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
  const dur = (detail && detail.duration) || A.duration || 0;
  if (!dur) return;
  const X = t => t / dur * w;
  const fade = segs.find(s => s.part === 'fade');
  if (fade) { g.fillStyle = 'rgba(120,170,255,.10)'; g.fillRect(X(fade.start), 0, w - X(fade.start), h); g.fillStyle = 'rgba(120,170,255,.6)'; g.fillRect(X(fade.start), 0, w - X(fade.start), 3); }
  g.fillStyle = 'rgba(255,255,255,.28)';
  segs.forEach(s => g.fillRect(X(s.start), h - 10, 1, 10));
  g.fillStyle = '#e0a050';
  segs.filter(s => s.flag).forEach(s => g.fillRect(X(s.start), 4, Math.max(3, X(s.end) - X(s.start)), 6));
  g.fillStyle = '#e57d70';
  form.notes.forEach(n => { const x = X(n.time || 0); g.beginPath(); g.moveTo(x - 5, 14); g.lineTo(x + 5, 14); g.lineTo(x, 24); g.fill(); });
  g.fillStyle = 'rgba(111,196,147,.75)';
  listenSet().forEach(t => g.fillRect(X(t), h - 3, Math.max(1, X(1)), 3));
  g.fillStyle = '#fff'; g.fillRect(X(A.currentTime || 0) - 1, 0, 2, h);
  drawZoom();
}
function updateZoom(t) {
  if (!cur || !cur.audio) return;
  const w0 = Math.floor(t / ZOOM) * ZOOM;
  if (w0 === zoomStart) return;
  zoomStart = w0;
  $('zspec').src = `/api/spoken/spectrogram?id=${encodeURIComponent(cur.content_id)}&v=${encodeURIComponent(cur.version)}&start=${w0}&h=${cur.audio.sha256.slice(0, 12)}&style=2`;
  $('z-range').textContent = `${fmt(w0)}–${fmt(w0 + ZOOM)}`;
}
function drawZoom() {
  const c = $('zoverlay'), w = c.clientWidth, h = c.clientHeight, dpr = window.devicePixelRatio || 1;
  if (!w || zoomStart < 0) return;
  if (c.width !== Math.round(w * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
  const g = c.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
  const w0 = zoomStart, w1 = w0 + ZOOM, X = t => (t - w0) / ZOOM * w;
  const t = A.currentTime || 0;
  g.font = '12px system-ui,"Microsoft YaHei",sans-serif'; g.textBaseline = 'top';
  segs.forEach((s, i) => {
    if (s.end < w0 || s.start > w1) return;
    const x0 = Math.max(0, X(s.start)), x1 = Math.min(w, X(s.end));
    if (s.part === 'fade') { g.fillStyle = 'rgba(120,170,255,.10)'; g.fillRect(x0, 0, x1 - x0, h); }
    if (i === nowIdx) { g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(x0, 0, x1 - x0, h); }
    if (s.flag) { g.fillStyle = '#e0a050'; g.fillRect(x0, 0, x1 - x0, 5); }
    g.fillStyle = 'rgba(255,255,255,.55)'; if (s.start >= w0) g.fillRect(X(s.start), 0, 1, h);
    const label = (s.speaker ? s.speaker + '：' : '') + s.text;
    const room = x1 - x0 - 8;
    if (room > 24) {
      let txt = label; while (txt.length > 1 && g.measureText(txt).width > room) txt = txt.slice(0, -1);
      if (txt !== label) txt = txt.slice(0, -1) + '…';
      g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(x0 + 2, 8, g.measureText(txt).width + 6, 17);
      g.fillStyle = i === nowIdx ? '#fff' : 'rgba(255,255,255,.8)'; g.fillText(txt, x0 + 5, 10);
    }
  });
  g.fillStyle = '#e57d70';
  form.notes.forEach(n => { if (n.time >= w0 && n.time <= w1) { const x = X(n.time); g.beginPath(); g.moveTo(x - 6, 28); g.lineTo(x + 6, 28); g.lineTo(x, 40); g.fill(); } });
  if (t >= w0 && t <= w1) { g.fillStyle = '#fff'; g.fillRect(X(t) - 1, 0, 2, h); }
}
$('zoverlay').addEventListener('click', e => {
  if (zoomStart < 0) return;
  const r = e.currentTarget.getBoundingClientRect();
  A.currentTime = zoomStart + (e.clientX - r.left) / r.width * ZOOM; oneSeg = -1; draw();
});
$('zspec').addEventListener('load', drawZoom);
let raf = 0;
function loop() { draw(); raf = A.paused ? 0 : requestAnimationFrame(loop); }
$('overlay').addEventListener('click', e => {
  const dur = (detail && detail.duration) || A.duration; if (!dur) return;
  const r = e.currentTarget.getBoundingClientRect();
  A.currentTime = (e.clientX - r.left) / r.width * dur; oneSeg = -1; draw();
});
window.addEventListener('resize', draw);

/* ---------- audio ---------- */
A.addEventListener('timeupdate', () => {
  const t = A.currentTime;
  $('t-cur').textContent = fmt(t);
  if (!A.paused) { listenSet().add(Math.floor(t)); }
  const i = segAt(t); if (i >= 0) markNow(i);
  updateZoom(t);
  if (oneSeg >= 0 && segs[oneSeg] && t >= segs[oneSeg].end + 0.1) { A.pause(); oneSeg = -1; }
  const cov = coverage(); $('p-listened').textContent = `已听 ${Math.round(cov * 100)}%`;
  if (Math.floor(t) % 5 === 0) { markHeard(); updateHints(); }
  if (!raf) draw();
});
A.addEventListener('loadedmetadata', () => { $('t-dur').textContent = fmt(A.duration); draw(); });
A.addEventListener('play', () => { $('b-play').textContent = '暂停'; if (!raf) loop(); });
A.addEventListener('pause', () => { $('b-play').textContent = '播放'; markHeard(); updateHints(); });
A.addEventListener('ended', () => { markHeard(); updateHints(); });
function coverage() { const d = (detail && detail.duration) || A.duration; return d ? Math.min(1, listenSet().size / Math.ceil(d)) : 0; }
const toggle = () => { if (!cur || !cur.audio) return; A.paused ? A.play().catch(() => {}) : A.pause(); };
$('b-play').onclick = toggle;
$('b-back').onclick = () => { A.currentTime = Math.max(0, A.currentTime - 5); };
$('b-fwd').onclick = () => { A.currentTime = Math.min(A.duration || 0, A.currentTime + 5); };
$('b-prev').onclick = () => seekSeg(Math.max(0, (segAt(A.currentTime) - (A.currentTime - (segs[segAt(A.currentTime)] || {}).start > 1.5 ? 0 : 1))), true);
$('b-next').onclick = () => seekSeg(Math.min(segs.length - 1, segAt(A.currentTime) + 1), true);
$('b-rate').onchange = () => { A.playbackRate = Number($('b-rate').value); };
$('b-vol').oninput = () => { A.volume = Number($('b-vol').value); store.set('sp-vol', $('b-vol').value); };
$('b-vol').value = store.get('sp-vol', '0.8'); A.volume = Number($('b-vol').value);
$('b-one').onchange = () => { oneSeg = $('b-one').checked ? segAt(A.currentTime) : -1; };

/* ---------- review form ---------- */
function fillForm() {
  const r = cur.review && !cur.review_stale ? cur.review : null;
  $('r-stale').hidden = !cur.review_stale;
  form = { decision: r ? r.decision : null, checks: r ? { ...r.checks } : {}, notes: r ? (r.segment_notes || []).map(n => ({ ...n })) : [] };
  $('r-notes').value = r ? r.notes || '' : '';
  $('r-reviewer').value = store.get('sr-reviewer', '');
  paintDecision(); drawChecks(); drawNotes(); drawScript();
  ['r-save', 'r-save-only'].forEach(id => { $(id).disabled = !cur.audio; });
  $('r-msg').textContent = cur.audio ? '' : '还没有配音，暂不能审核。'; $('r-msg').className = 'msg';
}
function paintDecision() { document.querySelectorAll('.decision button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.d === form.decision))); }
document.querySelectorAll('.decision button').forEach(b => b.onclick = () => { form.decision = form.decision === b.dataset.d ? null : b.dataset.d; paintDecision(); });
function drawChecks() {
  const box = $('r-checks'); box.replaceChildren();
  for (const [k, label] of Object.entries(CHECKS)) {
    const cb = el('input', { type: 'checkbox', checked: !!form.checks[k] });
    cb.onchange = () => { form.checks[k] = cb.checked; };
    box.append(el('label', { className: 'check' }, cb, el('span', { textContent: label }), el('span', { className: 'hint', id: 'hint-' + k })));
  }
  updateHints();
}
function updateHints() {
  if (!cur) return;
  const h = $('hint-full_listened'); if (!h) return;
  const cov = coverage(); h.textContent = cur.audio ? `已听 ${Math.round(cov * 100)}%` + (cov >= 0.95 ? ' ✓' : '') : '';
  h.className = 'hint' + (cov >= 0.95 ? '' : ' warn');
  const f = $('hint-pacing'); if (f) { const n = segs.filter(s => s.flag).length; f.textContent = n ? `${n} 处工具标记` : ''; f.className = 'hint' + (n ? ' warn' : ''); }
}
function addNote(i, text) {
  const idx = i ?? Math.max(0, segAt(A.currentTime));
  const s = segs[idx]; if (!s) return;
  form.notes.push({ segment_id: s.id, time: s.start, severity: 'fix', text: text || '' });
  form.notes.sort((a, b) => (a.time || 0) - (b.time || 0));
  drawNotes(); drawScript(); draw();
  const boxes = [...document.querySelectorAll('#n-list textarea')];
  const target = boxes.find(t => t.dataset.seg === s.id && !t.value) || boxes.find(t => t.dataset.seg === s.id);
  if (target && !text) target.focus();
}
function drawNotes() {
  const box = $('n-list'); box.replaceChildren();
  $('n-count').textContent = form.notes.length ? `（${form.notes.length}）` : '';
  form.notes.forEach((n, k) => {
    const s = segs.find(x => x.id === n.segment_id);
    const sev = el('select', {}, el('option', { value: 'fix', textContent: '需修改' }), el('option', { value: 'note', textContent: '备注' }));
    sev.value = n.severity; sev.onchange = () => { n.severity = sev.value; card.className = 'note ' + n.severity; };
    const ta = el('textarea', { value: n.text, placeholder: '哪里有问题、应该怎么改' }); ta.dataset.seg = n.segment_id;
    ta.oninput = () => { n.text = ta.value; };
    const del = el('button', { type: 'button', textContent: '删除' }); del.onclick = () => { form.notes.splice(k, 1); drawNotes(); drawScript(); draw(); };
    const jump = el('a', { textContent: fmt(n.time), title: '跳到这一句' }); jump.onclick = () => { const i = segs.findIndex(x => x.id === n.segment_id); seekSeg(i, true); };
    const card = el('div', { className: 'note ' + n.severity },
      el('div', { className: 'nh' }, jump, el('span', { className: 'q', textContent: s ? s.text : `第 ${n.segment_id} 段` }), sev, del), ta);
    box.append(card);
  });
}
const qbox = $('n-quick');
QUICK.forEach(q => { const b = el('button', { type: 'button', textContent: q }); b.onclick = () => addNote(undefined, q); qbox.append(b); });
$('n-add').onclick = () => addNote();

async function save(next) {
  if (!cur || !cur.audio) return;
  const reviewer = $('r-reviewer').value.trim(); store.set('sr-reviewer', reviewer);
  const msg = $('r-msg');
  if (!form.decision) { msg.textContent = '请先选择审核结论。'; msg.className = 'msg err'; return; }
  try {
    const res = await api('/api/spoken/review', {
      content_id: cur.content_id, version: cur.version, distribution_sha256: cur.audio.sha256, decision: form.decision, checks: form.checks,
      segment_notes: form.notes, notes: $('r-notes').value, reviewer, listening: { coverage: Math.round(coverage() * 1000) / 1000, rate: Number($('b-rate').value) },
    });
    cur.review = res.review; cur.review_stale = false;
    msg.textContent = `已保存（${STATE_TEXT[res.review.decision]}）`; msg.className = 'msg ok';
    const st = stateOf(cur); $('p-state').className = `tier-badge ${st}`; $('p-state').textContent = STATE_TEXT[st];
    const k = keyOf(cur); drawList(); drawProgress(); loadHistory();
    if (next) {
      const i = filtered.findIndex(x => keyOf(x) === k);
      const nx = filtered.slice(i + 1).find(x => x.audio && stateOf(x) !== 'approved');
      if (nx) select(keyOf(nx));
    }
  } catch (e) {
    const errs = (e.data && e.data.errors) || [e.message];
    msg.replaceChildren(el('div', { textContent: '没有保存：' }), ...errs.map(x => el('div', { textContent: '· ' + x }))); msg.className = 'msg err';
  }
}
$('r-save').onclick = () => save(true);
$('r-save-only').onclick = () => save(false);
async function loadHistory() {
  const box = $('r-history'); box.textContent = '';
  if (!cur.audio) return;
  const rows = await api(`/api/spoken/history?id=${encodeURIComponent(cur.content_id)}&v=${encodeURIComponent(cur.version)}`).catch(() => []);
  box.replaceChildren(...(rows.length ? rows.reverse().map(r => el('div', { textContent: `${r.reviewed_at.slice(0, 16).replace('T', ' ')} · ${r.reviewer} · ${STATE_TEXT[r.decision]} · 标注 ${(r.segment_notes || []).length} 条` })) : [el('div', { textContent: '暂无' })]));
}

/* ---------- quick open ---------- */
async function openFile(what) {
  if (!cur) return;
  const m = $('o-msg');
  try { const r = await api('/api/spoken/open', { content_id: cur.content_id, version: cur.version, what }); m.textContent = '已打开：' + r.path; }
  catch (e) { m.textContent = '打不开：' + e.message; }
}
document.querySelectorAll('[data-open]').forEach(b => b.onclick = () => openFile(b.dataset.open));

/* ---------- documents ---------- */
function showTab(tab) {
  document.querySelectorAll('.doc-tabs button').forEach(b => b.setAttribute('aria-selected', String(b.dataset.tab === tab)));
  $('tab-form').hidden = tab !== 'form'; $('tab-doc').hidden = tab === 'form';
  if (tab !== 'form') $('doc-body').innerHTML = md(detail.docs[tab] || '');
}
document.querySelectorAll('.doc-tabs button').forEach(b => b.onclick = () => showTab(b.dataset.tab));
function md(src) {
  // Minimal renderer for our own review documents; everything is escaped first.
  const inline = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');
  const out = []; let table = null;
  for (const line of src.split(/\r?\n/)) {
    if (/^\s*\|/.test(line)) {
      const cells = line.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim());
      if (cells.every(c => /^:?-+:?$/.test(c))) continue;
      if (!table) { table = []; }
      table.push(cells); continue;
    }
    if (table) { out.push('<table>' + table.map((r, i) => `<tr${r.some(c => c.includes('存疑')) ? ' class="doubt"' : ''}>` + r.map(c => i ? `<td>${inline(c)}</td>` : `<th>${inline(c)}</th>`).join('') + '</tr>').join('') + '</table>'); table = null; }
    const m = line.match(/^(#{1,3})\s+(.*)/);
    if (m) out.push(`<h${m[1].length}>${inline(m[2])}</h${m[1].length}>`);
    else if (/^\s*[-*]\s+/.test(line)) out.push(`<li>${inline(line.replace(/^\s*[-*]\s+/, ''))}</li>`);
    else if (line.trim()) out.push(`<p>${inline(line)}</p>`);
  }
  if (table) out.push('<table>' + table.map((r, i) => '<tr>' + r.map(c => i ? `<td>${inline(c)}</td>` : `<th>${inline(c)}</th>`).join('') + '</tr>').join('') + '</table>');
  return out.join('');
}

/* ---------- keys & filters ---------- */
['f-search', 'f-clc', 'f-form', 'f-state', 'f-voice'].forEach(id => $(id).addEventListener('input', drawList));
['f-clc', 'f-form', 'f-state', 'f-voice'].forEach(id => { $(id).value = store.get('sp-' + id, 'all'); $(id).addEventListener('change', () => store.set('sp-' + id, $(id).value)); });
document.addEventListener('keydown', e => {
  const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName) && document.activeElement.type !== 'checkbox';
  if (e.ctrlKey && e.key === 'Enter') { e.preventDefault(); save(true); return; }
  if (typing) return;
  const move = d => { const i = filtered.findIndex(x => cur && keyOf(x) === keyOf(cur)); const nx = filtered[i + d]; if (nx) select(keyOf(nx)); };
  const map = {
    ' ': toggle, ArrowLeft: () => $('b-back').click(), ArrowRight: () => $('b-fwd').click(), '[': () => $('b-prev').click(), ']': () => $('b-next').click(),
    n: () => addNote(), N: () => addNote(), o: () => openFile('script'), O: () => openFile('script'), j: () => move(1), k: () => move(-1), f: () => $('b-follow').click(), r: () => $('b-one').click(),
    1: () => document.querySelector('[data-d=approved]').click(), 2: () => document.querySelector('[data-d=needs_work]').click(), 3: () => document.querySelector('[data-d=rejected]').click(),
  };
  if (map[e.key]) { e.preventDefault(); map[e.key](); }
});
$('btn-help').onclick = () => {
  $('dlg-body').innerHTML = '<h3>快捷键</h3><table>' + [['空格', '播放/暂停'], ['← →', '后退/前进 5 秒'], ['[ ]', '上一句/下一句'], ['N', '在当前句加标注'], ['O', '用系统程序打开文稿'], ['R', '单句模式：播完这一句就停'],
    ['F', '稿子跟随播放滚动'], ['J / K', '下一条/上一条'], ['1 / 2 / 3', '通过/需修改/退回'], ['Ctrl+Enter', '保存并下一条']].map(([k, v]) => `<tr><td><kbd>${k}</kbd></td><td>${v}</td></tr>`).join('') +
    '</table><p class="muted">频谱图：横轴是时间，纵轴是 0–8 kHz（对数刻度），越亮声音越强；黑色竖条是停顿。上面的“整集”看全貌，下面的“局部 30 秒”跟着播放位置走，标出每句话的分界和开头。橙条是工具标记的语速异常句，红色小三角是你的标注，蓝色区域是渐弱段，整集图底部的绿线是已听过的部分。</p>';
  $('dlg').showModal();
};
load().catch(e => { $('empty').textContent = '加载失败：' + e.message; });
