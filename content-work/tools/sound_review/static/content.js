// 内容总览：看做了哪些内容、在什么分类，快速找到文稿和音源；也能改稿、审稿、审音频。数据来自 /api/content/items。
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const media = p => '/media/' + p.split('/').map(encodeURIComponent).join('/');
const store = {get(k){try{return localStorage.getItem('content-'+k)}catch(e){return null}}, set(k,v){try{localStorage.setItem('content-'+k,v)}catch(e){}}};
const TYPE_ORDER = ['讲堂','故事','对谈','慢旅行','主播音色','声音素材','音乐','外部补充','早期短稿'];
const DECISION = {approved:'已通过', needs_work:'需修改', rejected:'退回'};
const state = {q: store.get('q') || '', type: store.get('type') || '', st: store.get('st') || '', voice: '', cat: ''};
let META = null, ITEMS = [];

function toast(t){const e=$('#toast');e.textContent=t;e.classList.add('show');clearTimeout(e._t);e._t=setTimeout(()=>e.classList.remove('show'),1800)}
async function copy(text){
  try{await navigator.clipboard.writeText(text)}catch(e){
    const ta=document.createElement('textarea');ta.value=text;document.body.appendChild(ta);ta.select();try{document.execCommand('copy')}catch(_){}ta.remove();
  }
  toast('已复制：'+text);
}
async function api(path, body){
  const r = await fetch(path, body ? {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body)} : {cache:'no-store'});
  const data = await r.json().catch(()=>({ok:false, errors:['服务没有响应，请确认黑色窗口还开着']}));
  return {status:r.status, data};
}
function reviewer(){return store.get('reviewer') || ''}

// ---------- list ----------
const voicesOf = x => x.audio.flatMap(a => a.voices ? Object.values(a.voices) : (x.group==='spoken' ? [a.version] : []));
const audioReview = a => a.review && !a.review.stale ? a.review.decision : null;
// 分类：人声内容按中图法大类，声音素材按细类·类别，其余按形态
const ZH = {technology:'科技',economy:'经济',business:'商业',history:'历史',science:'科普',daily:'日常',suspense:'悬疑',horror:'恐怖',interview:'访谈',arts:'艺术'};
const catOf = x => x.group==='spoken' ? (x.clc ? `${x.clc} ${x.clc_name}` + (x.clc==='I' && x.form ? `·${x.form.replace(/（.*）/,'')}` : '') : '未分类')
  : x.group==='sound' ? `${x.form}·${x.clc_name}`
  : x.group==='legacy' ? (ZH[x.clc_name] || x.clc_name || '未分类')
  : x.group==='voice' ? (x.audio.length ? '已定音色' : '设计中')
  : (ZH[x.form] || x.form || x.type);
const hasAudio = x => x.audio.some(a => a.mp3 && a.mp3.exists);
function index(x){
  x._s = [x.title,x.id,x.type,x.form,x.clc,x.clc_name,x.status,x.intro,(x.tags||[]).join(' '),voicesOf(x).join(' '),
    x.docs.map(d=>d.path).join(' '),x.audio.map(a=>[a.version,a.mp3&&a.mp3.path].join(' ')).join(' ')].join(' ').toLowerCase();
  x._missing = [...x.docs, ...x.audio.flatMap(a=>[a.mp3,a.wav])].some(f => f && !f.exists);
  const sr = x.script_review;
  x._script = x.group!=='spoken' ? null : !sr ? 'todo' : sr.stale ? 'stale' : sr.decision;
}
function stateOk(x){
  switch(state.st){
    case 'has-audio': return hasAudio(x);
    case 'script-todo': return x._script==='todo' || x._script==='stale';
    case 'script-needs': return x._script==='needs_work' || x._script==='rejected';
    case 'script-ok': return x._script==='approved';
    case 'outdated': return x.audio.some(a=>a.script_outdated);
    case 'no-audio': return x.audio.length===0 && (x.group==='spoken' || x.group==='voice');
    case 'audio-todo': return x.group!=='voice' && x.audio.some(a=>a.mp3 && !audioReview(a));
    case 'audio-ok': return x.audio.some(a=>audioReview(a)==='已通过');
    case 'in-app': return !!x.in_app;
    case 'missing': return x._missing;
  }
  return true;
}
function visible(){
  const words = state.q.toLowerCase().split(/\s+/).filter(Boolean);
  return ITEMS.filter(x => (!state.type || x.type===state.type) && stateOk(x)
    && (!state.voice || voicesOf(x).includes(state.voice)) && (!state.cat || catOf(x)===state.cat)
    && words.every(w => x._s.includes(w)));
}
function reviewBadge(r, label){
  if(!r) return `<span class="badge">${label}待审</span>`;
  if(r.stale) return `<span class="badge bad" title="审核后内容改过">${label}需重审</span>`;
  const cls = r.decision==='已通过'||r.decision==='approved'?'ok':(r.decision==='需修改'||r.decision==='needs_work'?'warn':'bad');
  return `<span class="badge ${cls}" title="${esc(r.reviewer||'')} ${esc((r.at||r.reviewed_at||'').slice(0,10))}">${label}${esc(DECISION[r.decision]||r.decision)}</span>`;
}
function audioRow(x, a, i){
  const who = a.voices ? Object.entries(a.voices).map(([k,v])=>`${k}=${v}`).join('，') : '';
  const info = [a.minutes!=null?`${a.minutes} 分钟`:'', a.flagged?`工具标记 ${a.flagged} 段`:''].filter(Boolean).join(' · ');
  const f = a.mp3, spoken = x.group==='spoken';
  const player = f && f.exists ? `<audio controls preload="none" src="${media(f.path)}"></audio>` : `<span class="badge bad">${f?'音频文件缺失':'无音频'}</span>`;
  return `<div class="audio">
    <div class="v">${esc(a.version)}<small>${esc(who)}${who&&info?' · ':''}${esc(info)}</small></div>
    ${player}
    <div class="acts">
      ${a.script_outdated?'<span class="badge bad" title="这版配音用的是旧稿">稿子已改，需重配</span>':''}
      ${x.group==='voice'?'':reviewBadge(a.review, '音频')}
      ${spoken&&f&&f.exists?`<button data-areview="${esc(x.id)}" data-i="${i}">审音频</button>`:''}
      ${x.group==='sound'?'<a class="badge" href="/sound">去素材审阅</a>':''}
      ${f?`<button data-copy="${esc(f.abs)}">复制路径</button>`:''}
      ${spoken&&f&&f.exists?`<button data-open="${esc(x.id)}" data-v="${esc(a.version)}">打开文件夹</button>`:''}
    </div></div>`;
}
function card(x){
  const spoken = x.group==='spoken', compact = x.group==='sound' || x.group==='supplement';
  const meta = compact
    ? [x.form, x.clc_name, x.seconds?`${Math.round(x.seconds)} 秒`:'', x.license, x.author].filter(Boolean).join(' · ')
    : [x.form, x.clc?`${x.clc} ${x.clc_name}`:x.clc_name, x.chars?`${x.chars} 字`:'', x.minutes?`约 ${x.minutes} 分钟`:''].filter(Boolean).join(' · ');
  const badges = [
    spoken?reviewBadge(x.script_review && {...x.script_review, decision:x.script_review.decision}, '文稿'):'',
    x.status&&!spoken?`<span class="badge info">${esc(x.status)}</span>`:'',
    x.stimulation>=3||x.default===false?'<span class="badge warn">不进默认推荐</span>':'',
    x.in_app?'<span class="badge ok">已纳入 App</span>':'',
    x._missing?'<span class="badge bad">有文件缺失</span>':''].join('');
  const docs = spoken
    ? `<button class="primary" data-edit="${esc(x.id)}">改稿 · 审稿</button>` + x.docs.map(d=>`<button class="doc${d.exists?'':' missing'}" data-edit="${esc(x.id)}" data-doc="${esc(docKey(d.label))}">${esc(d.label)}</button>`).join('')
    : x.docs.map(d=>`<button class="doc${d.exists?'':' missing'}" data-view="${esc(d.path)}" data-label="${esc(x.title+' · '+d.label)}" data-abs="${esc(d.abs)}">${esc(d.label)}${d.exists?'':'（缺失）'}</button>`).join('');
  return `<article class="card" id="item-${esc(x.id)}">
    <div class="top">${x.tier?`<span class="tier ${x.tier}" title="${esc(x.tier_note)}">${x.tier}</span>`:''}
      <span class="badge type">${esc(x.type)}</span><span class="title">${esc(x.title)}</span><span class="id">${esc(x.id)}</span>${badges}</div>
    <div class="meta">${esc(meta)}${x.tags&&x.tags.length&&!compact?' · '+x.tags.map(esc).join('、'):''}</div>
    ${compact&&x.intro?`<div class="meta">${esc(x.intro)}</div>`:''}
    ${docs?`<div class="row"><span class="lbl">文稿</span>${docs}</div>`:''}
    ${x.audio.map((a,i)=>audioRow(x,a,i)).join('')}
    ${!x.audio.length&&(spoken||x.group==='voice')?'<div class="row"><span class="badge">还没有音频</span></div>':''}
  </article>`;
}
const docKey = label => Object.entries(META.doc_names).find(([k,v])=>v===label)?.[0] || 'script';

function render(){
  const rows = visible();
  $('#count').textContent = `显示 ${rows.length} / ${ITEMS.length} 条`;
  if(!rows.length){$('#list').innerHTML='<p class="empty">没有符合条件的内容。</p>';return}
  const groups = TYPE_ORDER.map(t=>[t, rows.filter(x=>x.type===t)]).concat([['其他', rows.filter(x=>!TYPE_ORDER.includes(x.type))]]);
  $('#list').innerHTML = groups.filter(g=>g[1].length).map(([t,xs])=>`<h2>${esc(t)}（${xs.length}）</h2>${xs.map(card).join('')}`).join('');
}
function tile(t, xs){
  const withAudio = xs.filter(hasAudio).length;
  const note = xs[0] && (xs[0].group==='legacy') ? '只有文稿' : `${withAudio} 条有音频`;
  return `<button data-type="${esc(t)}" aria-pressed="${state.type===t}"><span>${t?esc(t):'全部内容'}</span><b>${xs.length}</b><small>${note}</small></button>`;
}
function catCounts(xs){
  const counts = new Map();
  xs.forEach(x => counts.set(catOf(x), (counts.get(catOf(x))||0) + 1));
  return [...counts.entries()].sort((a,b)=>b[1]-a[1] || a[0].localeCompare(b[0], 'zh'));
}
function buildCats(){
  const chip = (t, c, n) => `<button data-type="${esc(t)}" data-cat="${esc(c)}" aria-pressed="${state.type===t && state.cat===c}">${c?esc(c):'全部'}<small>${n}</small></button>`;
  if(state.type){
    const pool = ITEMS.filter(x => x.type===state.type), cats = catCounts(pool);
    if(state.cat && !cats.some(([c])=>c===state.cat)) state.cat = '';
    $('#cats').innerHTML = `<div class="cat-row"><span class="lbl">${esc(state.type)}的分类</span>${chip(state.type, '', pool.length)}${cats.map(([c,n])=>chip(state.type, c, n)).join('')}</div>`;
    return;
  }
  state.cat = '';
  $('#cats').innerHTML = TYPE_ORDER.filter(t=>ITEMS.some(x=>x.type===t)).map(t=>
    `<div class="cat-row"><span class="lbl">${esc(t)}</span>${catCounts(ITEMS.filter(x=>x.type===t)).map(([c,n])=>chip(t, c, n)).join('')}</div>`).join('');
}
function buildFilters(){
  $('#types').innerHTML = tile('', ITEMS) + TYPE_ORDER.filter(t=>ITEMS.some(x=>x.type===t)).map(t=>tile(t, ITEMS.filter(x=>x.type===t))).join('');
  buildCats();
  const voices = [...new Set(ITEMS.filter(x=>x.group==='spoken').flatMap(voicesOf))].sort();
  $('#f-voice').innerHTML = '<option value="">全部主播</option>' + voices.map(v=>`<option${v===state.voice?' selected':''}>${esc(v)}</option>`).join('');
}
async function load(){
  const {data} = await api('/api/content/items');
  META = data; ITEMS = data.items; ITEMS.forEach(index);
  buildFilters(); render();
}

// ---------- editor + script review ----------
const ed = {item:null, doc:'script', sha:null, saved:'', decision:null};
const dirty = () => $('#ed-text').value !== ed.saved;
function edStats(){
  const t = $('#ed-text').value;
  if(ed.doc!=='script'){$('#ed-stats').textContent = `${t.length} 字符`;return}
  const han = (t.split('\n').filter(l=>!/^\[.*\]$/.test(l.trim()) && !/^【.*】$/.test(l.trim())).join('').match(/[一-鿿]/g)||[]).length;
  $('#ed-stats').textContent = `${han} 个汉字 · 约 ${(han/META.chars_per_min).toFixed(1)} 分钟（按每分钟 ${META.chars_per_min} 字）`;
  $('#ed-dirty').textContent = dirty() ? '● 有未保存的修改' : '';
}
async function openEditor(id, doc){
  const x = ITEMS.find(i=>i.id===id); if(!x) return;
  ed.item = x; ed.saved = ''; $('#ed-text').value = '';
  $('#ed-title').textContent = x.title;
  $('#ed-tabs').innerHTML = x.editable.map(k=>`<button role="tab" data-tab="${k}">${esc(META.doc_names[k])}</button>`).join('');
  fillReview(x);
  $('#editor').showModal();
  await loadDoc(x.editable.includes(doc) ? doc : 'script');
}
async function loadDoc(doc){
  if(ed.item && dirty() && !confirm('当前文稿有未保存的修改，切换会丢掉这些修改。继续吗？')) return;
  const {status, data} = await api(`/api/content/doc?id=${encodeURIComponent(ed.item.id)}&doc=${doc}`);
  if(status!==200){msg('#ed-msg','读取失败',true);return}
  ed.doc = doc; ed.sha = data.sha256; ed.saved = data.text;
  $('#ed-text').value = data.text; $('#ed-path').textContent = data.path;
  $('#ed-tabs').querySelectorAll('button').forEach(b=>b.setAttribute('aria-selected', b.dataset.tab===doc));
  const outdated = ed.item.audio.filter(a=>a.mp3);
  const w = $('#ed-warn');
  w.hidden = !(doc==='script' && outdated.length);
  w.textContent = `这篇已经有 ${outdated.length} 个配音版本（${outdated.map(a=>a.version).join('、')}）。改讲稿后，这些音频就和稿子对不上了，需要重新配音。`;
  msg('#ed-msg',''); edStats(); $('#ed-text').scrollTop = 0;
}
async function saveDoc(){
  if(!dirty()){msg('#ed-msg','没有修改');return}
  const {status, data} = await api('/api/content/save', {content_id:ed.item.id, doc:ed.doc, base_sha256:ed.sha, text:$('#ed-text').value, editor:reviewer()});
  if(!data.ok){msg('#ed-msg', (data.errors||['保存失败']).join('；'), true); return}
  ed.sha = data.sha256; ed.saved = $('#ed-text').value.replace(/\r\n/g,'\n'); if(!ed.saved.endsWith('\n')) ed.saved += '\n';
  $('#ed-text').value = ed.saved;
  msg('#ed-msg', data.changed ? '已保存，旧版本已备份' : '没有修改', false);
  edStats(); await refreshItem();
}
function msg(sel, text, err){const m=$(sel);m.textContent=text;m.className='msg'+(text?(err?' err':' ok'):'')}
function fillReview(x){
  const r = x.script_review;
  $('#sr-current').innerHTML = r ? `当前：${esc(DECISION[r.decision])} · ${esc(r.reviewer)} · ${esc((r.reviewed_at||'').slice(0,16).replace('T',' '))}${r.stale?' · <b>讲稿之后又改过，需要重审</b>':''}` : '还没有审核过';
  ed.decision = r && !r.stale ? r.decision : null;
  paintDecision('#sr-decision', ed.decision);
  $('#sr-checks').innerHTML = Object.entries(META.script_checks).map(([k,v])=>
    `<label class="check"><input type="checkbox" data-k="${k}"${r&&!r.stale&&r.checks&&r.checks[k]?' checked':''}> ${esc(v)}</label>`).join('');
  $('#sr-notes').value = r && !r.stale ? r.notes || '' : '';
  $('#sr-reviewer').value = reviewer();
  msg('#sr-msg','');
}
function paintDecision(sel, d){document.querySelectorAll(sel+' button').forEach(b=>b.setAttribute('aria-pressed', b.dataset.d===d))}
async function saveScriptReview(){
  if(dirty()){msg('#sr-msg','请先保存文稿，再审核',true);return}
  const checks = Object.fromEntries([...document.querySelectorAll('#sr-checks input')].map(i=>[i.dataset.k, i.checked]));
  const name = $('#sr-reviewer').value.trim(); if(name) store.set('reviewer', name);
  const {data} = await api('/api/content/script-review', {content_id:ed.item.id, script_sha256:ed.item.script_sha256, decision:ed.decision,
    checks, notes:$('#sr-notes').value, reviewer:name});
  if(!data.ok){msg('#sr-msg', data.errors.join('；'), true);return}
  msg('#sr-msg','审核已保存'); await refreshItem(); fillReview(ed.item); msg('#sr-msg','审核已保存');
}
async function refreshItem(){
  const id = ed.item && ed.item.id;
  await load();
  if(id) ed.item = ITEMS.find(i=>i.id===id);
}

// ---------- audio review ----------
const ar = {item:null, a:null, decision:null};
function openAudioReview(id, i){
  const x = ITEMS.find(t=>t.id===id), a = x.audio[i];
  ar.item = x; ar.a = a;
  $('#ar-title').textContent = `${x.title} · ${a.version}`;
  $('#ar-audio').src = media(a.mp3.path);
  const r = a.review;
  $('#ar-current').innerHTML = r ? `当前：${esc(r.decision)} · ${esc(r.reviewer)} · ${esc(r.at)}${r.stale?' · <b>音频之后变过，需要重审</b>':''}` : '还没有审核过'
    + (a.script_outdated ? '<br><b>注意：这版配音用的是旧稿，稿子之后改过。</b>' : '');
  ar.decision = null; paintDecision('#ar-decision', null);
  $('#ar-checks').innerHTML = Object.entries(META.spoken_checks).map(([k,v])=>`<label class="check"><input type="checkbox" data-k="${k}"> ${esc(v)}</label>`).join('');
  $('#ar-notes').value = ''; $('#ar-reviewer').value = reviewer(); msg('#ar-msg','');
  $('#areview').showModal();
}
async function saveAudioReview(){
  const checks = Object.fromEntries([...document.querySelectorAll('#ar-checks input')].map(i=>[i.dataset.k, i.checked]));
  const name = $('#ar-reviewer').value.trim(); if(name) store.set('reviewer', name);
  const {data} = await api('/api/spoken/review', {content_id:ar.item.id, version:ar.a.version, distribution_sha256:ar.a.distribution_sha256,
    decision:ar.decision, checks, notes:$('#ar-notes').value, reviewer:name});
  if(!data.ok){msg('#ar-msg', data.errors.join('；'), true);return}
  msg('#ar-msg','审核已保存'); toast('音频审核已保存'); $('#ar-audio').pause(); $('#areview').close(); await load();
}

// ---------- wiring ----------
function setup(){
  $('#q').value = state.q; $('#f-state').value = state.st;
  $('#q').addEventListener('input', e=>{state.q=e.target.value;store.set('q',state.q);render()});
  $('#types').addEventListener('click', e=>{const b=e.target.closest('button');if(!b)return;state.type=b.dataset.type;store.set('type',state.type);
    $('#types').querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed', x===b));state.cat='';buildCats();render()});
  $('#cats').addEventListener('click', e=>{const b=e.target.closest('button[data-cat]');if(!b)return;
    state.type=b.dataset.type; store.set('type',state.type); state.cat=b.dataset.cat;
    $('#types').querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed', x.dataset.type===state.type));
    buildCats(); render(); $('#list').scrollIntoView({behavior:'smooth', block:'start'})});
  $('#f-state').addEventListener('change', e=>{state.st=e.target.value;store.set('st',state.st);render()});
  $('#f-voice').addEventListener('change', e=>{state.voice=e.target.value;render()});
  $('#reload').addEventListener('click', ()=>load().then(()=>toast('已刷新')));
  document.addEventListener('keydown', e=>{
    if(e.key==='/' && !['INPUT','TEXTAREA'].includes(document.activeElement.tagName)){e.preventDefault();$('#q').focus()}
    if((e.ctrlKey||e.metaKey) && e.key.toLowerCase()==='s' && $('#editor').open){e.preventDefault();saveDoc()}
  });
  $('#list').addEventListener('click', async e=>{
    const t = e.target.closest('button'); if(!t) return;
    if(t.dataset.copy) return copy(t.dataset.copy);
    if(t.dataset.edit) return openEditor(t.dataset.edit, t.dataset.doc || 'script');
    if(t.dataset.view) return openViewer(t.dataset.view, t.dataset.label, t.dataset.abs);
    if(t.dataset.areview) return openAudioReview(t.dataset.areview, +t.dataset.i);
    if(t.dataset.open){
      const {data} = await api('/api/spoken/open', {content_id:t.dataset.open, version:t.dataset.v, what:'folder'});
      toast(data.ok ? '已在资源管理器中打开' : data.errors.join('；'));
    }
  });
  $('#list').addEventListener('play', e=>{document.querySelectorAll('audio').forEach(a=>{if(a!==e.target)a.pause()})}, true);
  // editor
  $('#ed-tabs').addEventListener('click', e=>{const b=e.target.closest('button'); if(b && b.dataset.tab!==ed.doc) loadDoc(b.dataset.tab)});
  $('#ed-text').addEventListener('input', edStats);
  $('#ed-save').addEventListener('click', saveDoc);
  $('#ed-open').addEventListener('click', async ()=>{const {data}=await api('/api/spoken/open',{content_id:ed.item.id, version:(ed.item.audio[0]||{}).version, what:'script'});
    toast(data.ok?'已用默认程序打开讲稿':data.errors.join('；'))});
  $('#ed-close').addEventListener('click', ()=>{if(!dirty() || confirm('有未保存的修改，确定关闭吗？')) $('#editor').close()});
  $('#editor').addEventListener('cancel', e=>{if(dirty() && !confirm('有未保存的修改，确定关闭吗？')) e.preventDefault()});
  $('#sr-decision').addEventListener('click', e=>{const b=e.target.closest('button');if(!b)return;ed.decision=b.dataset.d;paintDecision('#sr-decision',ed.decision)});
  $('#sr-save').addEventListener('click', saveScriptReview);
  // audio review
  $('#ar-decision').addEventListener('click', e=>{const b=e.target.closest('button');if(!b)return;ar.decision=b.dataset.d;paintDecision('#ar-decision',ar.decision)});
  $('#ar-save').addEventListener('click', saveAudioReview);
  $('#ar-close').addEventListener('click', ()=>{$('#ar-audio').pause();$('#areview').close()});
  // read-only viewer
  $('#v-close').addEventListener('click', ()=>$('#viewer').close());
  $('#v-copy').addEventListener('click', ()=>copy($('#v-copy').dataset.abs));
  window.addEventListener('beforeunload', e=>{if($('#editor').open && dirty()){e.preventDefault();e.returnValue=''}});
  load();
}
async function openViewer(path, label, abs){
  $('#v-title').textContent = label; $('#v-path').textContent = abs; $('#v-copy').dataset.abs = abs;
  const {status, data} = await api('/api/content/text?path=' + encodeURIComponent(path));
  $('#v-text').textContent = status===200 ? data.text : '这个文件不是文本，或者不存在。';
  $('#viewer').showModal();
}
setup();
