// The whole picture as a pure function of time: render(t) sets everything for that instant.
window.film = (() => {
  const SERIF = "'Noto Serif SC',serif", SANS = "'Microsoft YaHei UI','Noto Sans SC',sans-serif", MONO = "'Cascadia Mono','Consolas','Microsoft YaHei UI',monospace";
  const MINT = '167 229 211', FOAM = '#f1faf7', SOFT = 'rgba(226,240,238,.8)', MUTE = 'rgba(206,226,226,.55)', RED = '255 122 112', AMBER = '255 205 120';
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const ease = u => { u = clamp(u); return u * u * (3 - 2 * u); };
  const ramp = (t, a, b) => ease((t - a) / (b - a));
  const el = (p, css, html) => { const n = document.createElement('div'); n.style.cssText = css; if (html != null) n.innerHTML = html; p.appendChild(n); return n; };
  const orbCss = (rgb, s) => `border-radius:50%;width:${s}px;height:${s}px;background:radial-gradient(circle at 34% 28%,#fff 0%,rgb(${rgb}) 46%,rgb(${rgb} / .62) 100%);box-shadow:0 0 ${s * .42}px rgb(${rgb} / .5)`;
  const mark = (rgb, s) => `<span data-mark style="background:rgb(${rgb} / .28);color:rgb(${rgb});padding:0 6px;border-radius:6px">${s}</span>`;
  const strike = s => `<span data-strike style="position:relative;display:inline-block">${s}<i style="position:absolute;left:-4px;right:-4px;top:52%;height:5px;background:rgb(${RED});transform-origin:0 50%;transform:scaleX(var(--s,0))"></i></span>`;
  let T, rows, scenes = {}, root, sub, phone, img, phoneTag, rings = [], ui = {}, clips, plays = [];
  const PW = 500, PH = PW * 768 / 432, PX = 1300, PY = 30, K = PW / 432;

  function pane(p, css, file) {
    const n = el(p, `position:absolute;box-sizing:border-box;border-radius:18px;background:#0e191e;border:1.5px solid rgb(255 255 255 / .1);box-shadow:0 26px 70px rgb(0 0 0 / .45);overflow:hidden;${css}`);
    el(n, `height:62px;display:flex;align-items:center;padding:0 28px;background:rgb(255 255 255 / .04);border-bottom:1px solid rgb(255 255 255 / .08);font:400 26px/1 ${MONO};color:${MUTE}`, file);
    return el(n, `padding:34px 40px;font:400 40px/1.75 ${SANS};color:${SOFT}`);
  }
  function player(p, row, top) { // A played clip: its real level, a playhead, a label.
    const box = el(p, `position:absolute;left:140px;right:140px;top:${top}px;height:230px`);
    const label = el(box, `position:absolute;left:0;top:0;font:500 38px/1 ${SANS};color:rgb(${AMBER})`, '▶ ' + row.label);
    const max = Math.max(...row.peaks), bars = row.peaks.map((v, i) => el(box, `position:absolute;left:${i * 25.6}px;top:${140 - 76 * (.1 + .9 * v / max)}px;width:15px;height:${152 * (.1 + .9 * v / max)}px;border-radius:8px;background:rgb(255 255 255 / .22)`));
    plays.push({ row, box, bars, label });
    return box;
  }
  function big(p, css, html) { return el(p, `position:absolute;left:0;right:0;text-align:center;font:500 104px/1.28 ${SERIF};color:${FOAM};opacity:0;${css}`, html); }

  function build(timeline, ringData, counts) {
    T = timeline; rows = Object.fromEntries(T.rows.map(r => [r.id, r])); clips = { rings: ringData, counts };
    root = el(document.body, 'position:fixed;inset:0;overflow:hidden;background:radial-gradient(110% 110% at 50% 30%,#12303c 0%,#0a1b22 58%,#050e13 100%)');
    const names = [...new Set(T.rows.map(r => r.scene))];
    const first = s => T.rows.find(r => r.scene === s).at - .12;
    names.forEach((s, i) => { scenes[s] = { from: first(s), to: i + 1 < names.length ? first(names[i + 1]) : T.total, n: el(root, 'position:absolute;inset:0;opacity:0') }; });

    // Open: the rejected first version.
    const o = scenes.open.n;
    player(o, rows.s0a, 300);
    ui.stamp = el(o, `position:absolute;left:1180px;top:210px;width:300px;height:300px;border:12px solid rgb(${RED});border-radius:50%;display:flex;align-items:center;justify-content:center;font:900 150px/1 ${SERIF};color:rgb(${RED});transform:rotate(-14deg);opacity:0`, '毙');
    ui.o1 = big(o, 'top:300px', '念稿<br>还是半夜哄睡那种');
    ui.o2 = big(o, 'top:300px', '第二版<br><span style="color:rgb(' + MINT + ')">这个也是 AI</span>');

    // Why.
    const w = scenes.why.n;
    ui.w1 = big(w, 'top:300px', '眠屿<div style="margin-top:26px;font:400 46px/1.4 ' + SANS + ';color:' + SOFT + '">一个人做的，睡前听声音的 App</div>');
    ui.chips = [['音乐', 0], ['经济', 1], ['历史', 1]].map(([s, hot], i) => el(w, `position:absolute;left:${420 + i * 380}px;top:370px;width:320px;height:150px;border-radius:75px;display:flex;align-items:center;justify-content:center;font:500 62px/1 ${SERIF};color:${FOAM};border:2px solid rgb(${MINT} / ${hot ? .7 : .2});background:rgb(${MINT} / ${hot ? .16 : 0});opacity:0`, s));
    ui.w3 = big(w, 'top:250px', `<div style="font:300 150px/1.2 ${SERIF};color:rgb(255 255 255 / .5)">01:47</div>越找越精神`);

    // App, timer: one real phone.
    for (const s of ['app', 'timer']) {
      const box = el(scenes[s].n, 'position:absolute;left:130px;top:0;bottom:120px;width:1060px;display:flex;flex-direction:column;justify-content:center');
      scenes[s].h = el(box, `font:500 92px/1.3 ${SERIF};color:${FOAM}`);
    }
    scenes.app.h.innerHTML = '选状态<br>配一组声音<br>喜欢哪个，捏大哪个';
    scenes.timer.h.innerHTML = '定好时间<br>睡着了，自己没声';
    phone = el(root, `position:absolute;left:${PX}px;top:${PY}px;width:${PW}px;height:${PH}px;border-radius:44px;overflow:hidden;border:2px solid rgb(${MINT} / .35);box-shadow:0 30px 90px rgb(0 0 0 / .55);opacity:0`);
    img = document.createElement('img'); img.style.cssText = 'width:100%;height:100%;display:block'; phone.appendChild(img);
    phoneTag = el(root, `position:absolute;left:130px;top:770px;font:400 30px/1 ${SANS};color:${MUTE};opacity:0`, '内测画面 · 组合由本地规则配出，不是 AI');
    for (let i = 0; i < 3; i++) rings.push(el(root, `position:absolute;width:56px;height:56px;margin:-28px 0 0 -28px;border-radius:50%;background:rgb(255 255 255 / .18);border:2px solid rgb(255 255 255 / .85);opacity:0`));

    // TTS: the real prompts from the voice records.
    const v = scenes.tts.n;
    ui.t1 = big(v, 'top:230px', `稿子 AI 写<br>声音 AI 配<br><span id="lazy">${strike('我躺着就行')}</span>`);
    ui.t1s = ui.t1.querySelector('[data-strike]');
    ui.p1 = pane(v, 'left:140px;right:140px;top:60px;height:340px;opacity:0', 'voices/青年音 · 第一轮描述'); ui.p1.parentNode.id = 'p1';
    ui.p1.innerHTML = `二十五岁左右的年轻男性，声音清澈温和，中等偏低，略带一点${mark(RED, '胸腔共鸣')}和${mark(RED, '磁性')}，听起来干净、亲切、让人安心。`;
    player(v, rows.s2d, 470);
    ui.t2 = big(v, 'top:480px;font-size:130px', '这谁啊？');
    ui.p2 = pane(v, 'left:140px;right:140px;top:60px;height:340px;opacity:0', 'voices/青年音 · 第三轮描述');
    ui.p2.innerHTML = `二十五岁左右的年轻男性，声音清澈明亮、温和干净，${mark(MINT, '音调中等，不低沉')}，听起来年轻、亲切、让人安心。`;
    player(v, rows.s2g, 470);
    ui.p3 = pane(v, 'left:140px;right:140px;top:90px;height:300px;opacity:0', 'voices/青年音 · 身份描述');
    ui.p3.innerHTML = `语气温柔平和，带一点淡淡的笑意。${mark(RED, '语速缓慢')}，每句话的结尾都轻轻收住。`;
    ui.t3 = big(v, 'top:470px;font-size:88px', '写“语速缓慢”？<br><span style="color:rgb(' + RED + ')">它基本不理我</span>');
    ui.p4 = pane(v, 'left:140px;right:140px;top:60px;height:340px;opacity:0', 'voices/老教授音 · 第二轮描述');
    ui.p4.innerHTML = `六十五岁左右的男性，声音温暖柔和，${mark(MINT, '像慈祥的爷爷在睡前给孙辈讲故事')}。`;
    player(v, rows.s2j, 470);
    ui.t4 = big(v, 'top:300px;font-size:120px', '讲参数，没用<br><span style="color:rgb(' + MINT + ')">要讲人设</span>');

    // Flat voices.
    const f = scenes.flat.n, tones = ['167 229 211', '226 190 204', '168 200 232', '200 184 224', '222 205 160'], who = ['甜妹音', '御姐音', '青年音', '老教授音', '老奶奶音'];
    ui.lines = tones.map((rgb, i) => { const r = el(f, `position:absolute;left:220px;right:220px;top:${130 + i * 132}px;height:100px`); el(r, `position:absolute;left:0;top:30px;width:190px;font:500 38px/1 ${SERIF};color:rgb(${rgb})`, who[i]); return { r, line: el(r, `position:absolute;left:220px;right:0;top:46px;height:6px;border-radius:3px;background:rgb(${rgb} / .8);transform-origin:0 50%`) }; });
    ui.p5 = pane(f, 'left:140px;right:140px;top:160px;height:430px;opacity:0', 'voices/青年音 · 身份描述');
    ui.p5.innerHTML = `说话很轻，像深夜电台的男主播在轻声聊天，语气温柔平和，带一点淡淡的笑意。语速缓慢，${mark(AMBER, '语调平稳')}，起伏很小……不要油腻，${mark(AMBER, '不要激动')}。`;
    const moods = ['悬念', '说明', '讲述', '好奇', '紧张', '聊天', '长辈', '读信', '恍然', '温柔', '渐弱'];
    ui.moods = moods.map((s, i) => el(f, `position:absolute;left:${240 + (i % 4) * 365}px;top:${190 + Math.floor(i / 4) * 200}px;width:340px;height:150px;border-radius:26px;display:flex;align-items:center;justify-content:center;font:500 60px/1 ${SERIF};color:${FOAM};background:rgb(${tones[i % 5]} / .14);border:2px solid rgb(${tones[i % 5]} / .45);opacity:0`, s));

    // Words.
    const d = scenes.words.n;
    ui.w0 = big(d, 'top:360px', '稿子才吓人');
    ui.n1 = el(d, `position:absolute;left:260px;top:270px;font:500 170px/1 ${SERIF};color:${FOAM};opacity:0`);
    ui.n2 = el(d, `position:absolute;left:880px;top:270px;font:500 170px/1 ${SERIF};color:${FOAM};opacity:0`);
    ui.one = el(d, `position:absolute;left:0;right:0;top:130px;text-align:center;font:700 480px/1.1 ${SERIF};color:rgb(${AMBER});opacity:0`, '1');
    ui.oneT = big(d, 'top:690px;font-size:68px;color:' + SOFT, '听完、点了头的，只有这么多篇');

    // Facts: real rows from the checking lists.
    const c = scenes.facts.n;
    ui.f0 = big(c, 'top:300px', '它真的会写错<br>还写得特别像真的');
    const fp = pane(c, 'left:110px;right:110px;top:90px;height:680px;opacity:0', 'lectures/scripts/*.facts.md');
    ui.fp = fp.parentNode; fp.style.fontSize = '44px'; fp.style.lineHeight = '1.55';
    const tag = (s, rgb) => `<span style="display:inline-block;padding:2px 16px;border-radius:10px;background:rgb(${rgb} / .2);color:rgb(${rgb});font-size:34px">${s}</span>`;
    fp.innerHTML = `<div id="f1"><div style="color:${MUTE};font-size:32px">丝路上的驿站与商队 · 第 22 条</div>烽燧士兵打水、喂马、修墙，在简牍上记录${mark(AMBER, '天气')}和行人 ${tag('存疑', AMBER)}<div style="margin-top:8px;font-size:34px;line-height:1.5;color:${MUTE}">汉简里确有巡逻、出入的记录；“记天气”一项请核对，如果查不到，就删掉“天气和”三个字</div></div>
    <div id="f2" style="margin-top:38px"><div style="color:${MUTE};font-size:32px">纸质书还是电子书 · 第 2 条</div>阅读器和一本薄薄的书差不多重 ${tag('较确定', MINT)}<div style="margin-top:8px;font-size:34px;line-height:1.5;color:${MUTE}">常见电子墨水阅读器约 150 到 200 克，和薄平装书相近；初稿写的“比薄书还轻”已改掉</div></div>
    <div id="f3" style="margin-top:34px;font-size:36px;color:rgb(${RED})">依据是模型掌握的常识，没有逐条检索文献。还要人工复核。</div>`;
    ui.f1 = fp.querySelector('#f1'); ui.f2 = fp.querySelector('#f2'); ui.f3 = fp.querySelector('#f3');

    // Honest state.
    const s = scenes.state.n;
    ui.s0 = el(s, `position:absolute;left:190px;top:60px;font:500 66px/1.2 ${SERIF};color:${FOAM}`, '真实进度');
    ui.st = [['能跑', '还没开放下载，没有真实用户长期用过', MINT], ['9 份', '问卷，什么也证明不了', AMBER], ['401', '最后一次真调用，密钥被拒。刚才的组合是本地规则配的', RED]].map(([n, h, rgb], i) => {
      const r = el(s, `position:absolute;left:190px;right:190px;top:${180 + i * 240}px;height:210px;border-radius:26px;background:rgb(255 255 255 / .05);border:1.5px solid rgb(${rgb} / .4);opacity:0`);
      el(r, `position:absolute;left:50px;top:0;bottom:0;display:flex;align-items:center;font:500 104px/1 ${SERIF};color:rgb(${rgb})`, n);
      el(r, `position:absolute;left:340px;right:50px;top:0;bottom:0;display:flex;align-items:center;font:400 44px/1.4 ${SANS};color:${SOFT}`, h);
      return r;
    });

    // Islands: only the first has a name; nothing unbuilt is promoted.
    const is = scenes.isles.n, spots = [[960, 400, 170], [520, 240, 62], [730, 150, 44], [1190, 170, 56], [1420, 290, 70], [1600, 170, 40], [320, 400, 48], [640, 480, 54], [1280, 490, 60], [1560, 500, 46], [210, 180, 38], [440, 610, 40], [800, 660, 34], [1130, 670, 42], [1380, 680, 36], [1700, 400, 34]], t4 = ['167 229 211', '168 200 232', '200 184 224', '222 205 160'];
    ui.isles = spots.map(([x, y, z], i) => el(is, `position:absolute;left:${x - z / 2}px;top:${y - z / 2}px;${orbCss(t4[i % 4], z)};opacity:0`));
    ui.name = el(is, `position:absolute;left:0;right:0;top:506px;text-align:center;font:500 46px/1 ${SERIF};color:${FOAM};opacity:0`, '眠屿');
    ui.it1 = big(is, 'top:740px;font-size:68px', '16 个方向，大部分可能做不成');
    ui.it2 = big(is, 'top:740px;font-size:68px', '一个人加上 AI，能走多远');

    // End.
    const e = scenes.end.n;
    el(e, `position:absolute;left:0;right:0;top:110px;text-align:center;font:500 38px/1 ${SANS};color:rgb(${MINT})`, '下一期');
    el(e, `position:absolute;left:0;right:0;top:176px;text-align:center;font:500 84px/1.25 ${SERIF};color:${FOAM}`, 'AI 写的稿子，到底怎么查');
    ui.ask = el(e, `position:absolute;left:0;right:0;top:400px;text-align:center;font:500 104px/1.35 ${SERIF};color:rgb(${AMBER});opacity:0`, '这版配音<br>哪句最假？');
    el(e, `position:absolute;left:0;right:0;top:760px;text-align:center;font:400 30px/1.5 ${SANS};color:${MUTE}`, '旁白、节目声音和部分文案由 AI 生成 · 产品账号：抖音、小红书搜「群屿软件」');

    // Always there: disclosure and subtitle.
    ui.tag = el(root, `position:absolute;right:40px;top:24px;padding:8px 16px;border-radius:10px;background:rgb(0 0 0 / .35);font:400 24px/1 ${SANS};color:${SOFT}`, '旁白为 AI 合成');
    sub = el(root, `position:absolute;left:120px;right:120px;top:932px;text-align:center;font:500 46px/1.4 ${SANS};color:#fff;text-shadow:0 0 14px #02070b,0 2px 6px #02070b,0 0 4px #02070b`);
  }

  const between = (t, a, b) => t >= a && t < b;
  const show = (n, on) => { n.style.opacity = on ? 1 : 0; };
  const pop = (n, t, at) => { const u = ramp(t, at - .02, at + .2); n.style.opacity = t < at - .02 ? 0 : u; n.style.transform = `translateY(${(1 - u) * 22}px)`; };

  function phoneState(t) {
    const d = rows.s1d, e = rows.s1e;
    const lerp = (x, pts) => { for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) { const [a, c] = pts[i - 1], [b, q] = pts[i]; return c + (q - c) * clamp((x - a) / (b - a)); } return pts[pts.length - 1][1]; };
    if (t < scenes.timer.from) return { name: 'app', ct: lerp(t, [[scenes.app.from, 1], [d.at + d.dur * .24, 3.6], [d.at + d.dur * .62, 9], [d.at + d.dur + .5, 12], [scenes.timer.from, 13]]) };
    return { name: 'timer', ct: lerp(t, [[scenes.timer.from, .2], [e.at + e.dur + .6, 6.6]]) };
  }

  function render(t) {
    for (const s of Object.values(scenes)) s.n.style.opacity = between(t, s.from, s.to) ? 1 : 0;
    const R = id => rows[id], end = id => R(id).at + R(id).dur;
    // Clips: the bar under the playhead lights up.
    for (const p of plays) {
      const on = between(t, p.row.at - .3, p.row.at + p.row.dur + .3); p.box.style.opacity = on ? 1 : 0;
      if (!on) continue;
      const u = clamp((t - p.row.at) / p.row.dur) * p.bars.length;
      p.bars.forEach((b, i) => { b.style.background = i < u ? `rgb(${AMBER})` : 'rgb(255 255 255 / .22)'; });
    }
    // Open.
    const so = plays[0]; so.box.style.opacity = t < R('s0c').at - .1 ? 1 : 0;
    const su = ramp(t, R('s0b').at, R('s0b').at + .14); ui.stamp.style.opacity = t < R('s0c').at - .1 ? su : 0; ui.stamp.style.transform = `rotate(-14deg) scale(${1.5 - .5 * su})`;
    show(ui.o1, between(t, R('s0c').at - .1, R('s0d').at - .1)); show(ui.o2, t >= R('s0d').at - .1);
    // Why.
    show(ui.w1, t < R('s1b').at - .1);
    ui.chips.forEach((c, i) => { const a = R('s1b').at + R('s1b').dur * (.28 + i * .2); c.style.opacity = between(t, a, R('s1c').at - .1) ? 1 : 0; });
    show(ui.w3, t >= R('s1c').at - .1);
    // Phone.
    const pa = between(t, scenes.app.from, scenes.timer.to); phone.style.opacity = pa ? 1 : 0; phoneTag.style.opacity = pa ? 1 : 0; ui.tag.style.right = pa ? `${1920 - PX + 24}px` : '40px';
    const out = [];
    if (pa) {
      const st = phoneState(t), f = clamp(Math.round(st.ct * 30) + 1, 1, clips.counts[st.name]);
      img.dataset.want = `phone/${st.name}/${String(f).padStart(4, '0')}.jpg`;
      for (const r of clips.rings[st.name] || []) { const u = (st.ct - r.at + .25) / .55; if (u >= 0 && u <= 1) out.push({ x: PX + r.x * K, y: PY + r.y * K, a: Math.min(1, u * 5) * Math.min(1, (1 - u) * 3.5) }); }
      if (st.name === 'app') for (const p of clips.rings.pinch) if (st.ct >= p.from - .1 && st.ct <= p.to + .1) { const u = ease((st.ct - p.from) / (p.to - p.from)), d = (p.pinchFrom + (p.pinchTo - p.pinchFrom) * u) * K; out.push({ x: PX + p.cx * K - d, y: PY + p.cy * K - d, a: 1 }, { x: PX + p.cx * K + d, y: PY + p.cy * K + d, a: 1 }); }
    }
    rings.forEach((r, i) => { const o = out[i]; r.style.opacity = o ? o.a : 0; if (o) { r.style.left = o.x + 'px'; r.style.top = o.y + 'px'; } });
    // TTS.
    show(ui.t1, t < R('s2c').at - .1); ui.t1s.style.setProperty('--s', ramp(t, R('s2b').at, R('s2b').at + .3));
    const p1 = ui.p1.parentNode, p2 = ui.p2.parentNode, p3 = ui.p3.parentNode, p4 = ui.p4.parentNode;
    show(p1, between(t, R('s2c').at - .1, R('s2f').at - .1)); show(ui.t2, between(t, R('s2e').at - .1, R('s2f').at - .1));
    show(p2, between(t, R('s2f').at - .1, R('s2h').at - .1));
    show(p3, between(t, R('s2h').at - .1, R('s2i').at - .1)); show(ui.t3, between(t, R('s2h').at + R('s2h').dur * .45, R('s2i').at - .1));
    show(p4, between(t, R('s2i').at - .1, R('s2k').at - .1)); show(ui.t4, t >= R('s2k').at - .1);
    // Flat.
    const flatOn = t < R('s2m').at - .1;
    ui.lines.forEach((l, i) => { l.r.style.opacity = flatOn && t >= R('s2l').at + i * .22 ? 1 : 0; l.line.style.transform = `scaleX(${ramp(t, R('s2l').at + R('s2l').dur * .55, R('s2l').at + R('s2l').dur)})`; });
    show(ui.p5.parentNode, between(t, R('s2m').at - .1, R('s2n').at - .1));
    ui.moods.forEach((m, i) => { if (t >= R('s2n').at - .1) pop(m, t, R('s2n').at + .4 + i * .3); else m.style.opacity = 0; });
    // Words.
    show(ui.w0, t < R('s3b').at - .1);
    const cu = ramp(t, R('s3b').at, R('s3b').at + R('s3b').dur * .75), numsOn = between(t, R('s3b').at - .1, R('s3c').at + R('s3c').dur * .62);
    ui.n1.textContent = Math.round(43 * cu) + ' 篇'; ui.n2.textContent = Math.round(139944 * cu).toLocaleString('en-US') + ' 字'; show(ui.n1, numsOn); show(ui.n2, numsOn);
    const oneOn = t >= R('s3c').at + R('s3c').dur * .62; show(ui.one, oneOn); show(ui.oneT, oneOn);
    // Facts.
    show(ui.f0, t < R('s3e').at - .1); show(ui.fp, t >= R('s3e').at - .1);
    ui.f1.style.opacity = t >= R('s3e').at - .1 ? 1 : 0; ui.f2.style.opacity = t >= R('s3f').at - .1 ? 1 : 0; ui.f3.style.opacity = t >= R('s3g').at + R('s3g').dur * .3 ? 1 : 0;
    // State.
    ['s4b', 's4c', 's4d'].forEach((id, i) => pop(ui.st[i], t, R(id).at - .05));
    // Islands.
    ui.isles.forEach((n, i) => { const on = t >= R('s5a').at + R('s5a').dur * .55 + i * .08; n.style.opacity = on ? (i ? .42 : 1) : 0; n.style.transform = `translateY(${Math.sin(t * .7 + i) * 7}px)`; });
    show(ui.name, t >= R('s5a').at + R('s5a').dur * .55);
    show(ui.it1, between(t, R('s5b').at, R('s5c').at - .1)); show(ui.it2, t >= R('s5c').at + R('s5c').dur * .1);
    pop(ui.ask, t, R('s5e').at + R('s5e').dur * .22);
    // Subtitle.
    let cue = '';
    for (const r of T.rows) { if (t >= r.at - .05 && t < r.at + r.dur + .15) for (const c of r.cues) if (t >= r.at + c.a - .05) cue = c.text; }
    sub.textContent = cue;
    root.style.opacity = 1 - ramp(t, T.total - .8, T.total - .1);
    return pa && img.dataset.want && img.getAttribute('src') !== img.dataset.want ? img.dataset.want : null;
  }
  async function setPhone(src) { img.src = src; await img.decode(); }
  return { build, render, setPhone };
})();
