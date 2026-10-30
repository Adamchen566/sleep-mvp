// Injected before the app loads: replaces every clock the page can see, so frames can be stepped exactly.
// CSS animations and transitions are pinned through the Web Animations API.
(() => {
  const EPOCH = new Date(2026, 9, 31, 1, 47, 0).getTime(); // 01:47, so the app's own greeting reads "夜深了".
  let now = 0, nextId = 1;
  const timers = new Map(), rafs = new Map();
  const RealDate = Date;
  class FakeDate extends RealDate {
    constructor(...args) { if (args.length) super(...args); else super(EPOCH + now); }
    static now() { return EPOCH + now; }
  }
  window.Date = FakeDate;
  performance.now = () => now;
  window.setTimeout = (fn, ms = 0, ...args) => { const id = nextId++; timers.set(id, { at: now + Math.max(0, +ms || 0), fn, args }); return id; };
  window.clearTimeout = id => { timers.delete(id); };
  window.setInterval = (fn, ms = 0, ...args) => { const id = nextId++; timers.set(id, { at: now + Math.max(1, +ms || 1), every: Math.max(1, +ms || 1), fn, args }); return id; };
  window.clearInterval = id => { timers.delete(id); };
  window.requestAnimationFrame = fn => { const id = nextId++; rafs.set(id, fn); return id; };
  window.cancelAnimationFrame = id => { rafs.delete(id); };
  const call = fn => { try { if (typeof fn === 'function') fn(); } catch (error) { console.error(error); } };
  const tracked = new Map();
  const pin = dt => {
    for (const animation of document.getAnimations()) {
      let state = tracked.get(animation);
      if (!state) {
        state = { time: animation.currentTime ?? 0 };
        tracked.set(animation, state);
        animation.pause();
      } else state.time += dt;
      const timing = animation.effect?.getComputedTiming();
      if (timing && Number.isFinite(timing.endTime) && state.time >= timing.endTime) { animation.finish(); tracked.delete(animation); continue; }
      animation.currentTime = state.time;
    }
  };
  window.__clock = {
    now: () => now,
    step(dt) {
      const end = now + dt;
      for (;;) {
        const due = [...timers.entries()].filter(([, t]) => t.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
        if (!due) break;
        const [id, timer] = due;
        now = Math.max(now, timer.at);
        if (timer.every) timer.at += timer.every; else timers.delete(id);
        call(() => timer.fn(...timer.args));
      }
      now = end;
      if (dt > 0) {
        const frame = [...rafs.entries()];
        rafs.clear();
        for (const [, fn] of frame) call(() => fn(now));
      }
      pin(dt);
    },
  };
})();
