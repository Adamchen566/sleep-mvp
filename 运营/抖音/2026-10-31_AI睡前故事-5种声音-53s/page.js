// Vertical video note as a pure function of time. Five voices, five story openings, then the recommendation flow.
window.film = (() => {
  const SERIF = "'Noto Serif SC',serif", SANS = "'Microsoft YaHei UI','Noto Sans SC',sans-serif";
  const MINT = '167 229 211', FOAM = '#eaf6f2', MUTE = 'rgba(200,222,222,.66)';
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const ease = u => { u = clamp(u); return u * u * (3 - 2 * u); };
  const ramp = (t, a, b) => ease((t - a) / (b - a));
  const fade = (t, a, b, i = .4, o = .4) => ramp(t, a, a + i) * (1 - ramp(t, b - o, b));
  const el = (p, css, text) => { const n = document.createElement('div'); n.style.cssText = css; if (text != null) n.textContent = text; p.appendChild(n); return n; };
  const orbCss = (rgb, s) => `border-radius:50%;width:${s}px;height:${s}px;background:radial-gradient(circle at 34% 28%,#fff 0%,rgb(${rgb}) 46%,rgb(${rgb} / .62) 100%);box-shadow:0 0 ${s * .36}px rgb(${rgb} / .5)`;
  let T, rows, root, specks = [], stories = [], intro, rec, recT, phone, img, rings = [], end, clips, top, dots, tag, sub;
  const PW = 720, PH = PW * 768 / 432, PX = 180, PY = 410, K = PW / 432;
  function build(timeline, ringData, count) {
    T = timeline; rows = Object.fromEntries(T.rows.map(r => [r.id, r])); clips = { rings: ringData, count };
    root = el(document.body, 'position:fixed;inset:0;overflow:hidden;background:radial-gradient(120% 75% at 50% 34%,#123140 0%,#081820 60%,#040c11 100%)');
    for (let i = 0; i < 30; i++) specks.push({ x: (i * 353) % 1080, y: (i * 491) % 1920, v: 8 + (i % 6) * 3, n: el(root, `position:absolute;left:0;top:0;border-radius:50%;background:rgb(${MINT});width:${3 + (i % 3) * 2}px;height:${3 + (i % 3) * 2}px`) });
    // Fixed header: what this is and that the shows are not out yet.
    top = el(root, `position:absolute;left:0;right:0;top:120px;text-align:center;font:300 66px/1.2 ${SERIF};color:${FOAM}`, 'AI 写的睡前故事');
    tag = el(root, `position:absolute;left:50%;top:222px;transform:translateX(-50%);white-space:nowrap;font:500 30px/58px ${SANS};color:rgb(${MINT});border:2px solid rgb(${MINT} / .45);border-radius:30px;padding:0 28px`, '制作中 · 即将上线');
    // Opening line.
    intro = el(root, `position:absolute;left:70px;right:70px;top:760px;text-align:center;font:300 86px/1.4 ${SERIF};color:${FOAM}`, '五种 AI 声音，五个故事');
    // A card per voice.
    stories = T.rows.filter(r => r.kind === 'story').map((r, i) => {
      const c = el(root, 'position:absolute;inset:0;opacity:0');
      const orb = el(c, `position:absolute;left:50%;top:400px;margin-left:-110px;${orbCss(r.rgb, 220)}`);
      el(c, `position:absolute;left:0;right:0;top:680px;text-align:center;font:400 76px/1.1 ${SERIF};color:rgb(${r.rgb})`, r.voice);
      el(c, `position:absolute;left:0;right:0;top:790px;text-align:center;font:400 36px/1.3 ${SANS};color:rgba(220,236,236,.82)`, `${r.genre} ·《${r.title}》`);
      const line = el(c, `position:absolute;left:84px;right:84px;top:920px;text-align:center;font:400 60px/1.55 ${SERIF};color:${FOAM}`);
      const chars = [...r.text].map(ch => { const s = document.createElement('span'); s.textContent = ch; line.appendChild(s); return s; });
      const bars = Array.from({ length: 34 }, (_, b) => el(c, `position:absolute;left:${200 + b * 20}px;top:1400px;width:9px;height:120px;border-radius:5px;background:rgb(${r.rgb});transform-origin:50% 50%`));
      return { r, c, orb, chars, bars, i };
    });
    dots = T.rows.filter(r => r.kind === 'story').map((r, i) => el(root, `position:absolute;left:${430 + i * 48}px;top:1590px;width:24px;height:24px;border-radius:50%;background:rgb(${r.rgb});opacity:0`));
    sub = el(root, `position:absolute;left:0;right:0;bottom:120px;text-align:center;font:400 30px/1.5 ${SANS};color:${MUTE}`, 'AI 撰写 · 合成语音朗读 · 故事虚构');
    // Recommendation: the real app, labelled for what it shows today.
    rec = el(root, 'position:absolute;inset:0;opacity:0;background:#061219');
    recT = el(rec, `position:absolute;left:60px;right:60px;top:92px;text-align:center;font:300 60px/1.35 ${SERIF};color:${FOAM}`, '不知道听什么？<br>');
    recT.innerHTML = '不知道听什么？<br>告诉它今晚的状态';
    el(rec, `position:absolute;left:60px;right:60px;top:278px;text-align:center;font:500 31px/1.5 ${SANS};color:rgb(${MINT})`, 'AI 推荐调试中，下方是本地规则配出的内测画面');
    phone = el(rec, `position:absolute;left:${PX}px;top:${PY}px;width:${PW}px;height:${PH}px;border-radius:56px;overflow:hidden;border:3px solid rgb(${MINT} / .4)`);
    img = document.createElement('img'); img.style.cssText = 'width:100%;height:100%;display:block'; phone.appendChild(img);
    for (let i = 0; i < 2; i++) rings.push(el(rec, `position:absolute;width:74px;height:74px;margin:-37px 0 0 -37px;border-radius:50%;background:rgb(255 255 255 / .18);border:3px solid rgb(255 255 255 / .85);opacity:0`));
    // End.
    end = el(root, 'position:absolute;inset:0;opacity:0;background:#061219');
    el(end, `position:absolute;left:50%;top:430px;margin-left:-100px;${orbCss(MINT, 200)}`);
    el(end, `position:absolute;left:0;right:0;top:700px;text-align:center;font:300 118px/1.15 ${SERIF};color:${FOAM};letter-spacing:.08em;text-indent:.08em`, '眠屿');
    el(end, `position:absolute;left:60px;right:60px;top:880px;text-align:center;font:300 66px/1.4 ${SERIF};color:${FOAM}`, '你想听 AI 讲什么故事？');
    el(end, `position:absolute;left:50%;top:1030px;transform:translateX(-50%);font:500 32px/60px ${SANS};color:rgb(${MINT});border:2px solid rgb(${MINT} / .45);border-radius:30px;padding:0 30px`, '内测中');
    el(end, `position:absolute;left:0;right:0;bottom:120px;text-align:center;font:400 30px/1.5 ${SANS};color:${MUTE}`, '旁白与节目声音由 AI 合成');
  }
  function render(t) {
    specks.forEach(p => { const y = ((p.y - t * p.v) % 1920 + 1920) % 1920; p.n.style.transform = `translate(${p.x}px,${y}px)`; p.n.style.opacity = .1 + .2 * (.5 + .5 * Math.sin(t * .8 + p.x)); });
    const n1 = rows.n1, n2 = rows.n2, n3 = rows.n3, last = stories[stories.length - 1].r;
    const lastEnd = last.at + last.dur;
    const head = fade(t, 0, n2.at - .3, .3, .4);
    top.style.opacity = head; tag.style.opacity = head; sub.style.opacity = head;
    intro.style.opacity = fade(t, 0, n1.at + n1.dur + .3, .25, .3);
    stories.forEach((s, i) => {
      const from = s.r.at - .35, to = i + 1 < stories.length ? stories[i + 1].r.at - .05 : lastEnd + .55, a = fade(t, from, to, .3, .3);
      s.c.style.opacity = a;
      if (!a) return;
      const talk = fade(t, s.r.at - .05, s.r.at + s.r.dur + .05, .1, .15);
      s.orb.style.transform = `scale(${1 + .05 * talk * Math.sin(t * 3.2)})`;
      const shown = clamp((t - s.r.at) / (s.r.dur * .96)) * s.chars.length;
      s.chars.forEach((c, k) => { c.style.opacity = .2 + .8 * clamp(shown - k); });
      s.bars.forEach((b, k) => { const h = .08 + talk * (.15 + .85 * Math.abs(Math.sin(t * (4.3 + k % 5) + k * .8) * Math.sin(t * 2.1 + k * .3))) * Math.exp(-(((k - 17) / 12) ** 2)); b.style.transform = `scaleY(${h})`; b.style.opacity = .4 + .55 * talk; });
    });
    const active = stories.findIndex((s, i) => t >= s.r.at - .35 && t < (i + 1 < stories.length ? stories[i + 1].r.at - .35 : lastEnd + .55));
    dots.forEach((d, i) => { d.style.opacity = head * (t < stories[0].r.at - .35 ? 0 : i === active ? 1 : i < active ? .55 : .18); d.style.transform = `scale(${i === active ? 1.25 : 1})`; });
    // Recommendation.
    const recA = fade(t, n2.at - .35, n3.at - .2, .35, .35); rec.style.opacity = recA;
    let want = null;
    if (recA > 0) {
      const u = clamp((t - (n2.at - .35)) / (n3.at - .2 - (n2.at - .35))), ct = 1.6 + u * 6.6, f = clamp(Math.round(ct * 30) + 1, 1, clips.count);
      want = `../../B站/2026-10-31_开发记录第1期/phone/app/${String(f).padStart(4, '0')}.jpg`;
      const r0 = clips.rings.app[0], v = (ct - r0.at + .3) / .7;
      rings[0].style.opacity = v >= 0 && v <= 1 ? Math.min(1, v * 5) * Math.min(1, (1 - v) * 3.5) : 0;
      rings[0].style.left = PX + r0.x * K + 'px'; rings[0].style.top = PY + r0.y * K + 'px';
    }
    end.style.opacity = ramp(t, n3.at - .3, n3.at + .15);
    root.style.opacity = 1 - ramp(t, T.total - .6, T.total - .05);
    return want && img.getAttribute('src') !== want ? want : null;
  }
  async function setPhone(src) { img.src = src; await img.decode(); }
  return { build, render, setPhone };
})();
