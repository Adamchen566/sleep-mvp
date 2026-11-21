// Everything drawn over the real app: opening thoughts, subtitles, touch rings, programme cards, end card.
// render(t) is a pure function of time, so a take can be repeated frame for frame.
window.__promo = (() => {
  const SERIF = "'Noto Serif SC','Songti SC',serif", SANS = "'Microsoft YaHei UI','Noto Sans SC',sans-serif";
  const MINT = '167 229 211', FOAM = '#eaf6f2', MUTE = 'rgba(200,222,222,.62)';
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const ease = u => { u = clamp(u); return u * u * (3 - 2 * u); };
  const ramp = (t, a, b) => ease((t - a) / (b - a));
  const fade = (t, a, b, inn = .25, out = .3) => ramp(t, a, a + inn) * (1 - ramp(t, b - out, b));
  const el = (parent, css, text) => { const n = document.createElement('div'); n.style.cssText = css; if (text != null) n.textContent = text; parent.appendChild(n); return n; };
  let T, root, night, stamp, thoughts = [], sub, subText, rings = [], dim, show, cards = [], end, endOrb;

  function build(timeline) {
    T = timeline;
    root = el(document.body, 'position:fixed;inset:0;z-index:9999;pointer-events:none;overflow:hidden;contain:strict');
    // Opening: the night before the app appears.
    night = el(root, 'position:absolute;inset:0;background:radial-gradient(120% 70% at 50% 45%,#0b1f2a 0%,#050d13 62%,#02070b 100%)');
    stamp = el(root, `position:absolute;left:0;right:0;top:58px;text-align:center;font:300 40px/1 ${SERIF};color:rgba(234,246,242,.8);letter-spacing:.04em`, '01:47');
    thoughts = T.thoughts.map(([at, x, y, size, text], i) => ({ at, x, y, i, node: el(root, `position:absolute;left:${x}px;top:${y}px;font:400 ${size}px/1.2 ${SANS};color:${FOAM};white-space:nowrap;will-change:transform,opacity`, text) }));
    // Sleep timer dims everything to black.
    dim = el(root, 'position:absolute;inset:0;background:#02070b;opacity:0');
    // Programmes: spoken shows made for the app, not yet published in it.
    show = el(root, 'position:absolute;inset:0;background:rgba(3,11,16,.88);backdrop-filter:blur(14px);opacity:0');
    el(show, `position:absolute;left:30px;top:66px;font:300 31px/1.3 ${SERIF};color:${FOAM}`, T.show.title);
    el(show, `position:absolute;left:30px;top:118px;font:500 12.5px/24px ${SANS};color:rgb(${MINT});border:1px solid rgb(${MINT} / .45);border-radius:13px;padding:0 11px`, T.show.tag);
    cards = T.show.items.map((item, i) => {
      const card = el(show, `position:absolute;left:24px;right:24px;top:${172 + i * 172}px;height:156px;border-radius:24px;background:linear-gradient(160deg,rgb(255 255 255 / .075),rgb(255 255 255 / .025));border:1px solid rgb(${item.rgb} / .3);padding:18px 20px;box-sizing:border-box;transform-origin:50% 50%`);
      const orb = el(card, `position:absolute;left:20px;top:18px;width:38px;height:38px;border-radius:50%;background:radial-gradient(circle at 32% 28%,#fff 0%,rgb(${item.rgb}) 46%,rgb(${item.rgb} / .55) 100%);box-shadow:0 0 22px rgb(${item.rgb} / .55)`);
      el(card, `position:absolute;left:70px;top:16px;font:400 12.5px/18px ${SANS};color:rgb(${item.rgb})`, item.kind + ' · ' + item.voice);
      el(card, `position:absolute;left:70px;top:36px;font:400 16.5px/22px ${SERIF};color:rgba(234,246,242,.86)`, item.title);
      const line = el(card, `position:absolute;left:20px;right:16px;top:78px;font:400 23px/32px ${SERIF};color:${FOAM};white-space:nowrap`);
      const chars = [...item.line].map(ch => { const s = document.createElement('span'); s.textContent = ch; line.appendChild(s); return s; });
      const bars = Array.from({ length: 22 }, (_, b) => el(card, `position:absolute;left:${20 + b * 6}px;bottom:13px;width:3px;height:10px;border-radius:2px;background:rgb(${item.rgb});transform-origin:50% 100%`));
      return { card, chars, bars, orb, ...item };
    });
    el(show, `position:absolute;left:0;right:0;bottom:30px;text-align:center;font:400 12px/18px ${SANS};color:${MUTE}`, T.show.note);
    // End card.
    end = el(root, 'position:absolute;inset:0;opacity:0');
    endOrb = el(end, `position:absolute;left:50%;top:232px;width:112px;height:112px;margin-left:-56px;border-radius:50%;background:radial-gradient(circle at 34% 28%,#fff 0%,rgb(${MINT}) 44%,rgb(95 170 150) 100%);box-shadow:0 0 70px rgb(${MINT} / .55),0 0 170px rgb(${MINT} / .22)`);
    el(end, `position:absolute;left:0;right:0;top:382px;text-align:center;font:300 66px/1.15 ${SERIF};color:${FOAM};letter-spacing:.08em;text-indent:.08em`, '眠屿');
    el(end, `position:absolute;left:0;right:0;top:474px;text-align:center;font:300 22px/1.4 ${SERIF};color:rgba(234,246,242,.82);letter-spacing:.06em`, '沉下去，慢慢地。');
    el(end, `position:absolute;left:50%;top:536px;transform:translateX(-50%);font:500 12.5px/26px ${SANS};color:rgb(${MINT});border:1px solid rgb(${MINT} / .4);border-radius:14px;padding:0 14px`, '内测中');
    el(end, `position:absolute;left:0;right:0;bottom:30px;text-align:center;font:400 12px/18px ${SANS};color:${MUTE}`, T.endNote);
    // Subtitles sit above everything but the end card's own type.
    sub = el(root, 'position:absolute;left:0;right:0;display:flex;justify-content:center;opacity:0');
    subText = el(sub, `font:400 21px/30px ${SERIF};color:${FOAM};padding:7px 18px;border-radius:17px;white-space:nowrap`);
  }

  function render(t, touches = []) {
    // Opening.
    const nightAlpha = 1 - ramp(t, T.sink + .1, T.sink + 1.05);
    night.style.opacity = nightAlpha;
    stamp.style.opacity = fade(t, .05, T.sink + .35, .4, .5);
    for (const th of thoughts) {
      const appear = ramp(t, th.at, th.at + .28), sink = ramp(t, T.sink + th.i * .012, T.sink + .95 + th.i * .012);
      const drift = Math.sin(t * 1.1 + th.i * 1.7) * 2.4;
      th.node.style.opacity = appear * (1 - sink) * (.34 + .26 * (th.i % 3) / 2);
      th.node.style.transform = `translate(${drift}px,${(1 - appear) * 7 + sink * sink * (250 + th.i * 13)}px)`;
      th.node.style.filter = sink ? `blur(${sink * 7}px)` : 'none';
    }
    // Sleep timer: the screen goes down with the sound.
    dim.style.opacity = ramp(t, T.dim[0], T.dim[1]);
    // Programmes.
    show.style.opacity = fade(t, T.show.from, T.show.to, .55, .5);
    for (const c of cards) {
      const on = fade(t, c.at - .22, c.at + c.dur + .22, .22, .22), done = ramp(t, c.at + c.dur + .1, c.at + c.dur + .5);
      c.card.style.opacity = .42 + .58 * on;
      c.card.style.transform = `scale(${.975 + .025 * on})`;
      c.card.style.boxShadow = `0 0 ${36 * on}px rgb(${c.rgb} / ${.22 * on})`;
      c.orb.style.transform = `scale(${1 + .07 * on * Math.sin(t * 3.1)})`;
      const shown = clamp((t - c.at) / (c.dur * .92)) * c.chars.length;
      c.chars.forEach((s, i) => { s.style.opacity = .16 + .84 * Math.max(clamp(shown - i), done * .75); });
      c.bars.forEach((b, i) => { const h = .25 + .75 * Math.abs(Math.sin(t * (5.3 + i % 5) + i * 1.3) * Math.sin(t * 1.7 + i)); b.style.transform = `scaleY(${.3 + on * 1.25 * h})`; b.style.opacity = .3 + .6 * on; });
    }
    // End card.
    end.style.opacity = ramp(t, T.end, T.end + .7);
    endOrb.style.transform = `scale(${1 + .035 * Math.sin((t - T.end) * 1.9)})`;
    endOrb.style.opacity = ramp(t, T.end, T.end + .9);
    // Subtitles.
    const cue = T.subs.find(s => t >= s.at - .05 && t < s.to + .3);
    if (cue) {
      if (subText.textContent !== cue.text) subText.textContent = cue.text;
      sub.style.top = cue.y + 'px';
      sub.style.opacity = fade(t, cue.at - .05, cue.to + .3, .18, .28);
      subText.style.background = cue.bare ? 'none' : 'rgba(4,15,21,.97)';
      subText.style.fontSize = (cue.size || 21) + 'px';
      subText.style.textShadow = cue.bare ? '0 0 22px #02070b,0 0 8px #02070b' : 'none';
    } else sub.style.opacity = 0;
    // Finger rings: one per touch, follows the gesture.
    while (rings.length < touches.length) rings.push(el(root, `position:absolute;width:46px;height:46px;margin:-23px 0 0 -23px;border-radius:50%;background:rgb(255 255 255 / .18);border:1.5px solid rgb(255 255 255 / .85);box-shadow:0 0 18px rgb(${MINT} / .6)`));
    rings.forEach((ring, i) => { const tt = touches[i]; ring.style.opacity = tt ? tt.a : 0; if (tt) { ring.style.left = tt.x + 'px'; ring.style.top = tt.y + 'px'; ring.style.transform = `scale(${tt.s ?? 1})`; } });
  }
  return { build, render };
})();
