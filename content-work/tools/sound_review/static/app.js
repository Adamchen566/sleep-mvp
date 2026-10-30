'use strict';
const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const e = document.createElement(tag); Object.assign(e, props); e.append(...kids.filter(k => k != null)); return e; };
const fmt = s => { s = Math.max(0, s || 0); return `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`; };
const store = { get(k, d) { try { return localStorage.getItem(k) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, v); } catch {} } };

const CHECKS = {
  full_listened: '已完整听完',
  three_loops_listened: '已连续听至少3次首尾衔接，循环平顺（声音类必填）',
  audio_quality: '无爆音、突发大声、削波或明显失真',
  no_third_party_issue: '无广告、无关人声/音乐等第三方问题',
  rights_checked: '已核对许可、署名和使用范围',
  classification: '主类、细类与标签正确',
  difference_checked: '与库内同类有可听出的差异',
  night_fit: '适合拟定的夜间使用方式',
};
const LABELS = {
  has_vocals: ['是否有人声', [[false, '无人声'], [true, '有人声']]],
  brightness: ['明亮度', [['dark', '偏低沉'], ['neutral', '中性'], ['bright', '偏明亮']]],
  energy: ['刺激强度', [['low', '低'], ['medium', '中'], ['high', '高']]],
  rhythm: ['节奏', [['none', '无明显节拍'], ['irregular', '不规则'], ['steady', '稳定']]],
  texture: ['连续性', [['continuous', '连续'], ['intermittent', '间歇'], ['mixed', '混合']]],
  volume_variation: ['音量变化', [['steady', '较稳定'], ['variable', '起伏明显']]],
  scene: ['场景', [['indoor', '室内'], ['outdoor', '室外'], ['abstract', '抽象音色'], ['mixed', '混合']]],
};
const QUICK = ['含人声/广播', '突发大声', '失真/削波', '循环接缝明显', '时长不足', '高频刺耳', '与同类重复', '需裁剪', '不适合夜间'];
const STATE_TEXT = { approved: '已通过', needs_work: '需修改', rejected: '已退回', stale: '需重审' };
const TIERS = ['A', 'B', 'C', 'D'];

let items = [], filtered = [], cur = null, tierFilter = 'all', envCache = {}, listen = {};
let form = { decision: null, checks: {}, labels: {} };
let ctx = null, comparing = false, compareItem = null;
const A = $('audio-a'), B = $('audio-b');
const gains = new Map();

/* ---------- data ---------- */
async function api(path, body) {
  const r = await fetch(path, body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await r.json().catch(() => ({ errors: [`服务返回 ${r.status}`] }));
  if (!r.ok) throw Object.assign(new Error((data.errors || [data.error || r.status]).join('；')), { data });
  return data;
}
async function load(keepId) {
  const data = await api('/api/library');
  items = data.items;
  $('summary').textContent = `素材 ${items.length} 条 · 审核记录保存在 content-work/${data.reviews_file}`;
  drawProgress(); drawList();
  const id = keepId || (filtered[0] && filtered[0].content_id);
  if (id) select(id, true);
}
const tierOf = x => (x.screening && x.screening.tier || '').charAt(0) || '–';
const stateOf = x => !x.review ? 'pending' : x.review_stale ? 'stale' : x.review.decision;

/* ---------- list ---------- */
function buildTierChips() {
  const box = $('f-tier');
  [['all', '全部分级'], ...TIERS.map(t => [t, t]), ['–', '未分级']].forEach(([v, t]) => {
    const b = el('button', { type: 'button', textContent: t });
    b.setAttribute('aria-pressed', String(v === tierFilter));
    b.onclick = () => { tierFilter = v; box.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); drawList(); };
    box.append(b);
  });
}
function matches(x) {
  const q = $('f-search').value.trim().toLowerCase(), g = $('f-group').value, s = $('f-sub').value, st = $('f-state').value;
  return (g === 'all' || x.primary_group === g) && (s === 'all' || x.subgroup === s) && (tierFilter === 'all' || tierOf(x) === tierFilter)
    && (st === 'all' || (st === 'in_app' ? !!x.app : st === 'not_in_app' ? !x.app : stateOf(x) === st)) && (!q || `${x.title} ${x.content_id} ${x.category} ${x.keywords.join(' ')}`.toLowerCase().includes(q));
}
function sorter() {
  const k = $('f-sort').value, t = x => TIERS.indexOf(tierOf(x)) < 0 ? 9 : TIERS.indexOf(tierOf(x));
  return {
    tier: (a, b) => t(a) - t(b) || a.category.localeCompare(b.category) || a.content_id.localeCompare(b.content_id),
    category: (a, b) => a.category.localeCompare(b.category) || t(a) - t(b),
    duration: (a, b) => b.duration_seconds - a.duration_seconds,
    lufs: (a, b) => (b.qa.integrated_lufs ?? -99) - (a.qa.integrated_lufs ?? -99),
    id: (a, b) => a.content_id.localeCompare(b.content_id),
  }[k];
}
function drawList() {
  filtered = items.filter(matches).sort(sorter());
  const list = $('list'), sort = $('f-sort').value;
  list.replaceChildren();
  let lastHead = null;
  for (const x of filtered) {
    const head = sort === 'tier' ? ({ A: 'A 优先试听', B: 'B 处理后再听', C: 'C 短原料', D: 'D 建议剔除或改类' }[tierOf(x)] || '未分级') : sort === 'category' ? x.category : null;
    if (head && head !== lastHead) { list.append(el('div', { className: 'group-head', textContent: `${head}` })); lastHead = head; }
    const st = stateOf(x);
    const row = el('div', { className: 'item', role: 'option', tabIndex: -1 },
      el('span', { className: `tier ${tierOf(x)}`, textContent: tierOf(x) }),
      el('div', {}, el('div', { className: 't', textContent: x.title }, x.app ? el('span', { className: 'app-tag', textContent: 'App', title: '已在App中使用' }) : null), el('div', { className: 's', textContent: `${x.category} · ${fmt(x.duration_seconds)} · ${x.content_id}` })),
      el('span', { className: `st ${st}`, textContent: STATE_TEXT[st] || '' }));
    row.dataset.id = x.content_id;
    row.setAttribute('aria-selected', String(cur && cur.content_id === x.content_id));
    row.onclick = () => select(x.content_id);
    list.append(row);
  }
  if (!filtered.length) list.append(el('p', { className: 'muted', style: 'padding:12px', textContent: '没有符合筛选的素材。' }));
}
function drawProgress() {
  const box = $('progress'); box.replaceChildren();
  const pool = items.filter(x => x.primary_group === ($('f-group').value === 'music' ? 'music' : 'sound'));
  const groups = $('f-group').value === 'music' ? [['音乐', pool]] : TIERS.map(t => [t + ' 级', pool.filter(x => tierOf(x) === t)]);
  for (const [name, xs] of groups) {
    if (!xs.length) continue;
    const c = s => xs.filter(x => stateOf(x) === s).length;
    const done = xs.length - c('pending') - c('stale');
    const track = el('div', { className: 'track' });
    [['approved', 'var(--a)'], ['needs_work', 'var(--b)'], ['rejected', 'var(--d)']].forEach(([s, col]) =>
      track.append(el('i', { style: `width:${100 * c(s) / xs.length}%;background:${col}` })));
    box.append(el('div', { className: 'bar', title: `通过 ${c('approved')} · 需修改 ${c('needs_work')} · 退回 ${c('rejected')}` },
      el('small', { textContent: `${name} ${done}/${xs.length}` }), track));
  }
}

/* ---------- audio ---------- */
function graph(audio) {
  if (!ctx) { try { ctx = new AudioContext(); } catch { return null; } }
  if (!gains.has(audio)) { try { const g = ctx.createGain(); ctx.createMediaElementSource(audio).connect(g).connect(ctx.destination); gains.set(audio, g); } catch { return null; } }
  return gains.get(audio);
}
function applyGain(audio, item) {
  const vol = +$('b-vol').value, db = $('b-match').checked && item && item.screening && item.screening.gain_db != null ? item.screening.gain_db : 0;
  const g = graph(audio);
  if (g) { audio.volume = 1; g.gain.value = vol * Math.pow(10, db / 20); } else audio.volume = Math.min(1, vol * Math.pow(10, Math.min(db, 0) / 20));
}
const active = () => comparing ? B : A;
const activeItem = () => comparing ? compareItem : cur;
async function play() { if (ctx && ctx.state === 'suspended') await ctx.resume(); applyGain(active(), activeItem()); active().play().catch(e => msg('无法播放：' + e.message, true)); }
function togglePlay() { if (!cur) return; active().paused ? play() : active().pause(); }
function seek(dt) { const a = active(); a.currentTime = Math.max(0, Math.min((a.duration || 0) - 0.05, a.currentTime + dt)); }
function seam() { if (!cur) return; $('b-loop').checked = true; A.loop = B.loop = true; const a = active(); a.currentTime = Math.max(0, (a.duration || cur.duration_seconds) - 5); play(); }
A.addEventListener('play', () => $('b-play').textContent = '暂停');
A.addEventListener('pause', () => { if (!comparing) $('b-play').textContent = '播放'; });
B.addEventListener('play', () => $('b-play').textContent = '暂停');
B.addEventListener('pause', () => { if (comparing) $('b-play').textContent = '播放'; });
A.addEventListener('timeupdate', () => {
  if (!cur) return;
  const L = listen[cur.content_id] ||= { buckets: new Set(), wraps: 0, last: 0 };
  const t = A.currentTime;
  if (!A.paused) L.buckets.add(Math.floor(t));
  if (A.loop && t + 1 < L.last && L.last > (A.duration || 0) - 2) L.wraps++;
  L.last = t;
  $('t-cur').textContent = fmt(t);
  updateListened(); drawWave();
});
A.addEventListener('loadedmetadata', () => { $('t-dur').textContent = fmt(A.duration); drawWave(); });
A.addEventListener('ended', () => { $('b-play').textContent = '播放'; });
function listened(id) {
  const x = items.find(i => i.content_id === id), L = listen[id];
  if (!x || !L) return { coverage: 0, wraps: 0 };
  return { coverage: Math.min(1, L.buckets.size / Math.max(1, Math.floor(x.duration_seconds))), wraps: L.wraps };
}
function updateListened() {
  const s = listened(cur.content_id);
  $('p-listened').textContent = `已听 ${Math.round(s.coverage * 100)}% · 首尾衔接 ${s.wraps} 次`;
  const h1 = document.querySelector('[data-hint=full_listened]'), h2 = document.querySelector('[data-hint=three_loops_listened]');
  if (h1) h1.textContent = s.coverage >= 0.95 ? `已听${Math.round(s.coverage * 100)}% ✓` : `已听${Math.round(s.coverage * 100)}%`;
  if (h2) h2.textContent = s.wraps >= 3 ? `${s.wraps}次 ✓` : `${s.wraps}/3次`;
}

/* ---------- waveform ---------- */
async function loadEnvelope(x) {
  const id = x.content_id;
  if (!envCache[id]) envCache[id] = api('/api/envelope/' + encodeURIComponent(id)).catch(() => null);
  envCache[id].__v = await envCache[id];
  if (cur && cur.content_id === id) drawWave();
}
function drawWave() {
  if (!cur) return;
  const cv = $('wave'), dpr = window.devicePixelRatio || 1, w = cv.clientWidth, h = 140;
  if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = h * dpr; }
  const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
  const css = getComputedStyle(document.documentElement), col = v => css.getPropertyValue(v).trim();
  const dur = A.duration || cur.duration_seconds, L = listen[cur.content_id];
  if (L) { g.fillStyle = col('--listened'); for (const b of L.buckets) g.fillRect(b / dur * w, 0, Math.max(1, w / dur), h); }
  g.fillStyle = col('--line'); g.fillRect(Math.max(0, (dur - 5) / dur * w), h - 3, w, 3);
  const env = envCache[cur.content_id] && envCache[cur.content_id].__v;
  if (env) {
    const floor = -72, top = -6, n = env.db.length, med = [...env.db].sort((a, b) => a - b)[Math.floor(n / 2)];
    for (let i = 0; i < n; i++) {
      const v = Math.max(0, Math.min(1, (env.db[i] - floor) / (top - floor))), bh = Math.max(1, v * (h - 10));
      g.fillStyle = env.db[i] > med + 10 ? col('--wave-hot') : col('--wave');
      g.fillRect(i / n * w, (h - bh) / 2, Math.max(1, w / n - 0.3), bh);
    }
  } else { g.fillStyle = col('--muted'); g.fillText('正在计算响度波形…', 10, 20); }
  g.strokeStyle = col('--wave-hot'); g.setLineDash([3, 3]);
  for (const t of cur.qa.peak_windows_seconds || []) { const x = t / dur * w; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
  g.setLineDash([]); g.strokeStyle = col('--ink'); g.lineWidth = 1.5;
  const px = (comparing ? 0 : A.currentTime) / dur * w; g.beginPath(); g.moveTo(px, 0); g.lineTo(px, h); g.stroke();
}
$('wave').addEventListener('click', e => {
  if (!cur) return;
  const r = e.target.getBoundingClientRect(), dur = A.duration || cur.duration_seconds;
  if (comparing) toggleCompare();
  A.currentTime = (e.clientX - r.left) / r.width * dur; if (A.paused) play();
});
window.addEventListener('resize', drawWave);

/* ---------- detail ---------- */
function select(id, quiet) {
  const x = items.find(i => i.content_id === id); if (!x) return;
  A.pause(); B.pause(); comparing = false;
  cur = x;
  document.querySelectorAll('.item').forEach(r => r.setAttribute('aria-selected', String(r.dataset.id === id)));
  const row = document.querySelector(`.item[data-id="${CSS.escape(id)}"]`); if (row && !quiet) row.scrollIntoView({ block: 'nearest' });
  $('empty').hidden = true; $('player').hidden = false; $('review').hidden = false;
  $('p-title').textContent = x.title;
  $('p-meta').textContent = `${x.content_id} · ${x.primary_group} / ${x.subgroup} / ${x.category} · ${fmt(x.duration_seconds)}${x.material_status === 'short_raw_material' ? ' · 短原料' : ''}${x.app ? ` · 已入App（${x.app.status === 'user_approved_for_app' ? 'A级，你批准直接使用' : '测试批准'}${x.app.same_audio ? '' : '，App里是另一版文件'}）` : ''}`;
  const t = tierOf(x), sc = x.screening;
  $('p-tier').className = `tier-badge ${t}`; $('p-tier').textContent = sc && sc.tier ? sc.tier : '未分级';
  const scr = $('p-screen'); scr.replaceChildren();
  if (sc) {
    scr.append(el('div', { textContent: sc.note || '（无审阅备注）' }));
    if (sc.stale) scr.append(el('div', { textContent: '注意：筛查结果对应的是旧版本音频，请点“重建目录”。' }));
    if (sc.flags.length) { const f = el('div', { className: 'flags' }); sc.flags.forEach(v => f.append(el('span', { textContent: v }))); scr.append(f); }
    scr.append(el('small', { className: 'muted', textContent: `以上来自工具测量与源页描述，只用于提示重点，不代替试听。响度匹配增益 ${sc.gain_db ?? 0} dB。` }));
  } else scr.append(el('div', { textContent: '没有客观筛查数据（音乐或新批次未筛查）。' }));
  scr.hidden = false;
  A.src = '/media/' + x.audio.path.split('/').map(encodeURIComponent).join('/'); A.loop = $('b-loop').checked;
  $('t-cur').textContent = '0:00'; $('t-dur').textContent = fmt(x.duration_seconds);
  updateListened(); drawWave(); loadEnvelope(x);
  drawMetrics(x); fillCompare(x); fillForm(x); loadHistory(x);
  $('b-play').textContent = '播放';
}
function drawMetrics(x) {
  const m = x.screening && x.screening.metrics, box = $('p-metrics'); box.replaceChildren();
  const cell = (k, v, s) => box.append(el('div', {}, el('small', { textContent: k }), el('b', { textContent: v }), s ? el('small', { textContent: s }) : null));
  cell('整合响度', `${x.qa.integrated_lufs ?? '–'} LUFS`); cell('真峰值', `${x.qa.true_peak_dbfs ?? '–'} dBFS`);
  if (m) {
    cell('响度范围', `${m.lra_lu} LU`, m.lra_lu > 10 ? '起伏大' : '');
    cell('近静音占比', `${Math.round(m.near_silent_ratio * 100)}%`);
    cell('最响段高出中位', `${m.max400_minus_median_db} dB`, '突发声参考');
    cell('频谱重心', `${m.spectral_centroid_hz} Hz`, m.spectral_centroid_hz > 4000 ? '偏亮' : m.spectral_centroid_hz < 1200 ? '偏低沉' : '');
    cell('首尾电平差', `${m.loop_seam.level_diff_db} dB`, '循环接缝参考');
    cell('声道相关', m.stereo_correlation, m.stereo_correlation > 0.98 ? '近似单声道' : '');
  }
  if (x.qa.source_fullscale_samples) cell('原件满幅样本', x.qa.source_fullscale_samples, '需听破音');
  const src = $('p-source'); src.replaceChildren();
  const s = x.source;
  src.append(el('p', { textContent: `来源：${s.author || '–'} · ${s.license || '–'}` }));
  if (s.description) src.append(el('p', { className: 'muted', textContent: '源页描述：' + s.description }));
  const links = el('p');
  if (s.url) links.append(el('a', { href: s.url, target: '_blank', rel: 'noopener', textContent: '原始页面' }), ' · ');
  (s.evidence_paths || []).forEach((p, i) => links.append(el('a', { href: '/evidence/' + p, target: '_blank', textContent: `许可证据${i + 1}` }), ' · '));
  if (x.qa.evidence_path) links.append(el('a', { href: '/evidence/' + x.qa.evidence_path, target: '_blank', textContent: '检测记录' }));
  src.append(links);
  if (s.attribution) src.append(el('p', { className: 'muted', textContent: '署名：' + s.attribution }));
}

/* ---------- compare ---------- */
function fillCompare(x) {
  const pick = $('c-pick'); pick.replaceChildren();
  const same = items.filter(i => i !== x && i.category === x.category), sub = items.filter(i => i !== x && i.subgroup === x.subgroup && i.category !== x.category);
  const add = (label, xs) => { if (!xs.length) return; const g = el('optgroup', { label }); xs.forEach(i => g.append(el('option', { value: i.content_id, textContent: `${tierOf(i)} · ${i.title}` }))); pick.append(g); };
  add('同类别', same); add('同细类', sub);
  compareItem = items.find(i => i.content_id === pick.value) || null;
  $('c-toggle').disabled = !compareItem; $('c-toggle').textContent = '切换到 B'; $('c-state').textContent = compareItem ? '' : '没有可对比的同类素材';
}
$('c-pick').onchange = () => { compareItem = items.find(i => i.content_id === $('c-pick').value); if (comparing) { comparing = false; toggleCompare(); } };
function toggleCompare() {
  if (!cur || !compareItem) return;
  const from = active(), wasPlaying = !from.paused, t = from.currentTime;
  from.pause();
  comparing = !comparing;
  const to = active();
  if (comparing) { const src = '/media/' + compareItem.audio.path.split('/').map(encodeURIComponent).join('/'); if (!B.src.endsWith(src)) B.src = src; }
  const go = () => { to.currentTime = Math.min(t, Math.max(0, (to.duration || t) - 0.1)); if (wasPlaying) play(); };
  to.readyState >= 1 ? go() : to.addEventListener('loadedmetadata', go, { once: true });
  B.loop = A.loop;
  $('c-toggle').textContent = comparing ? '切回 A' : '切换到 B';
  $('c-state').textContent = comparing ? `正在听 B：${compareItem.title}` : '';
  drawWave();
}
$('c-toggle').onclick = toggleCompare;

/* ---------- review form ---------- */
function suggestions(x) {
  const m = x.screening && x.screening.metrics, s = {};
  if (x.subgroup === 'noise') s.has_vocals = false;
  if (m) {
    s.brightness = m.spectral_centroid_hz > 3500 ? 'bright' : m.spectral_centroid_hz < 1200 ? 'dark' : 'neutral';
    s.volume_variation = m.lra_lu > 6 ? 'variable' : 'steady';
    s.texture = m.near_silent_ratio > 0.1 ? 'intermittent' : 'continuous';
  }
  return s;
}
function buildForm() {
  const cb = $('r-checks');
  Object.entries(CHECKS).forEach(([k, t]) => {
    const input = el('input', { type: 'checkbox' }); input.dataset.k = k;
    input.onchange = () => form.checks[k] = input.checked;
    const hint = el('span', { className: 'hint' }); hint.dataset.hint = k;
    cb.append(el('label', { className: 'check' }, input, el('span', { textContent: t }), hint));
  });
  const lb = $('r-labels');
  Object.entries(LABELS).forEach(([k, [name, opts]]) => {
    const seg = el('div', { className: 'seg' }); seg.dataset.k = k;
    opts.forEach(([v, t]) => {
      const b = el('button', { type: 'button', textContent: t }); b.dataset.v = JSON.stringify(v);
      b.onclick = () => { form.labels[k] = form.labels[k] === v ? null : v; paintLabels(); };
      seg.append(b);
    });
    lb.append(el('div', { className: 'lab' }, el('span', { textContent: name }), seg));
  });
  lb.append(el('div', { className: 'lab' }, el('span', { textContent: '使用方式' }), el('div', { className: 'muted', textContent: '单听（本轮只验收单听，混音由接入端另行验证）' })));
  const q = $('r-quick');
  QUICK.forEach(t => q.append(el('button', { type: 'button', textContent: t, onclick: () => { const n = $('r-notes'); n.value = (n.value ? n.value.replace(/\s*$/, '；') : '') + t; } })));
  document.querySelectorAll('.decision button').forEach(b => b.onclick = () => setDecision(b.dataset.d));
  $('r-reviewer').value = store.get('sr-reviewer', '');
}
function paintDecision() { document.querySelectorAll('.decision button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.d === form.decision))); }
function setDecision(d) { form.decision = form.decision === d ? null : d; paintDecision(); }
function paintLabels() {
  const sug = cur ? suggestions(cur) : {};
  document.querySelectorAll('#r-labels .seg').forEach(seg => {
    const k = seg.dataset.k;
    seg.querySelectorAll('button').forEach(b => {
      const v = JSON.parse(b.dataset.v);
      b.setAttribute('aria-pressed', String(form.labels[k] === v));
      b.classList.toggle('sug', form.labels[k] == null && sug[k] === v);
      b.title = form.labels[k] == null && sug[k] === v ? '工具建议，点击确认' : '';
    });
  });
  $('r-lang-wrap').hidden = form.labels.has_vocals !== true;
}
function fillForm(x) {
  const r = x.review && !x.review_stale ? x.review : null;
  form = { decision: null, checks: {}, labels: {} };
  if (r) { form.decision = r.decision; form.checks = { ...r.checks }; form.labels = { ...r.labels }; }
  document.querySelectorAll('#r-checks input').forEach(i => i.checked = !!form.checks[i.dataset.k]);
  const loops = document.querySelector('#r-checks input[data-k=three_loops_listened]').closest('label');
  loops.hidden = x.primary_group !== 'sound';
  paintDecision();
  $('r-lang').value = (r && r.labels.language) || '';
  $('r-notes').value = r ? r.notes || '' : '';
  $('r-stale').hidden = !x.review_stale;
  paintLabels(); updateListened(); msg('');
}
function msg(t, err) { const m = $('r-msg'); m.textContent = t; m.className = 'msg ' + (err ? 'err' : t ? 'ok' : ''); }
async function save(next) {
  if (!cur) return;
  const reviewer = $('r-reviewer').value.trim();
  if (!form.decision) return msg('请先选择结论：通过 / 需修改 / 退回', true);
  if (!reviewer) { $('r-reviewer').focus(); return msg('请填写审核人', true); }
  if (form.decision === 'approved' && cur.material_status === 'short_raw_material') return msg('短原料不能直接通过，请选“需修改”或“退回”。', true);
  store.set('sr-reviewer', reviewer);
  const labels = { ...form.labels, use_cases: ['solo'] };
  if (labels.has_vocals === true) labels.language = $('r-lang').value.trim() || null; else delete labels.language;
  const s = listened(cur.content_id);
  try {
    const res = await api('/api/review', {
      content_id: cur.content_id, distribution_sha256: cur.audio.sha256, reviewer, decision: form.decision,
      checks: form.checks, labels, notes: $('r-notes').value, listening: { coverage: +s.coverage.toFixed(3), loop_wraps: s.wraps },
    });
    cur.review = res.review; cur.review_stale = false;
    drawList(); drawProgress(); loadHistory(cur);
    msg(`已保存（${STATE_TEXT[res.review.decision]}）`);
    if (next) goNext();
  } catch (e) { msg('未保存：' + e.message, true); }
}
function goNext(step = 1) {
  if (!filtered.length) return;
  const i = filtered.findIndex(x => cur && x.content_id === cur.content_id);
  const n = filtered[(i + step + filtered.length) % filtered.length];
  if (n) select(n.content_id);
}
async function loadHistory(x) {
  const box = $('r-history'); box.textContent = '…';
  try {
    const rows = await api('/api/history/' + encodeURIComponent(x.content_id));
    box.replaceChildren(...(rows.length ? rows.reverse().map(r => el('div', { textContent: `${r.reviewed_at.replace('T', ' ').slice(0, 16)} · ${r.reviewer} · ${STATE_TEXT[r.decision]}${r.notes ? ' · ' + r.notes : ''}` })) : [el('div', { textContent: '暂无' })]));
  } catch { box.textContent = '读取失败'; }
}
$('r-save').onclick = () => save(true);
$('r-save-only').onclick = () => save(false);

/* ---------- toolbar ---------- */
function dialog(...nodes) { $('dlg-body').replaceChildren(...nodes); $('dlg').showModal(); }
$('btn-export').onclick = async () => {
  try {
    const r = await api('/api/export', {});
    const t = el('table'); r.top_reasons.forEach(([k, n]) => t.append(el('tr', {}, el('td', { textContent: k }), el('td', { textContent: n }))));
    dialog(el('h3', { textContent: '待接入清单已生成' }), el('p', { textContent: `可接入 ${r.ready} 条，未通过 ${r.blocked} 条。文件在 content-work/${r.out_dir}/（app-import-ready.json、blocked.json、ATTRIBUTION.txt）。不会写入App。` }),
      el('p', { className: 'muted', textContent: '未通过的常见原因：' }), t);
  } catch (e) { dialog(el('p', { textContent: '生成失败：' + e.message })); }
};
$('btn-rescan').onclick = async () => {
  if (!confirm('重建目录并重新做客观筛查，大约需要几分钟。审核记录不受影响。继续？')) return;
  try { await api('/api/rescan', {}); } catch (e) { return alert(e.message); }
  const b = $('btn-rescan'); b.disabled = true;
  const poll = async () => {
    const s = await api('/api/status');
    b.textContent = s.state === 'running' ? `重建中：${s.step}` : '重建目录';
    if (s.state === 'running') return setTimeout(poll, 2000);
    b.disabled = false; envCache = {};
    if (s.state === 'failed') dialog(el('h3', { textContent: '重建失败' }), el('pre', { style: 'white-space:pre-wrap;max-height:50vh;overflow:auto', textContent: s.step + '\n\n' + s.log }));
    else { await load(cur && cur.content_id); msg('目录与筛查已更新'); }
  };
  poll();
};
$('btn-import').onclick = () => $('import-file').click();
$('import-file').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try { const r = await api('/api/import', JSON.parse(await f.text())); await load(cur && cur.content_id); dialog(el('p', { textContent: `导入 ${r.added} 条；跳过 ${r.skipped.length} 条（未知ID、音频已变或已有更新的记录）。` })); }
  catch (err) { dialog(el('p', { textContent: '导入失败：' + err.message })); }
};
$('btn-help').onclick = () => dialog(el('h3', { textContent: '快捷键' }), ...[
  ['空格', '播放 / 暂停'], ['← →', '后退 / 前进 5 秒'], ['J / K', '下一条 / 上一条'], ['L', '循环开关'], ['S', '听接缝（从结尾前5秒循环）'],
  ['M', '响度匹配开关'], ['B', 'A/B 对比切换'], ['1 / 2 / 3', '通过 / 需修改 / 退回'], ['Ctrl+Enter', '保存并下一条'],
].map(([k, v]) => el('div', {}, el('kbd', { textContent: k }), ' ' + v)),
  el('p', { className: 'muted', textContent: '波形：浅色底=已听过的部分；橙色柱=比中位响10dB以上；虚线=工具标出的峰值时间点；底部灰条=最后5秒。点击波形跳转。' }));

['f-search', 'f-group', 'f-sub', 'f-state', 'f-sort'].forEach(id => $(id).addEventListener(id === 'f-search' ? 'input' : 'change', () => { drawList(); if (id === 'f-group') drawProgress(); }));
$('b-play').onclick = togglePlay; $('b-back').onclick = () => seek(-5); $('b-fwd').onclick = () => seek(5); $('b-seam').onclick = seam;
$('b-loop').onchange = () => { A.loop = B.loop = $('b-loop').checked; };
$('b-match').onchange = () => applyGain(active(), activeItem());
$('b-vol').oninput = () => applyGain(active(), activeItem());

document.addEventListener('keydown', e => {
  const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) && document.activeElement.type !== 'checkbox' && document.activeElement.type !== 'range';
  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); return save(true); }
  if (typing || e.ctrlKey || e.metaKey || e.altKey || $('dlg').open) return;
  const k = e.key.toLowerCase();
  const act = {
    ' ': togglePlay, arrowleft: () => seek(-5), arrowright: () => seek(5), j: () => goNext(1), k: () => goNext(-1),
    l: () => { $('b-loop').click(); }, s: seam, m: () => { $('b-match').click(); }, b: toggleCompare,
    1: () => setDecision('approved'), 2: () => setDecision('needs_work'), 3: () => setDecision('rejected'),
  }[k];
  if (act) { e.preventDefault(); act(); }
});

buildTierChips(); buildForm();
load().catch(e => { $('empty').textContent = '读取素材目录失败：' + e.message; });
