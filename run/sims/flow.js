/* A story for pictures in which something flows all the time: rain, traffic, light. It has the same shape as createStory in run/kit.js, with
   two differences. The flow goes on while a step rests, and the next step goes on from there instead of starting its chapter again.
     chapter  { name, hook, start: () => state, steps }        state.live(state, dt) is called 60 times for each second you watch
     step     { t, s, key, bad, ask, do: [[seconds, (x) => { … }], …], secs, until(x), is(x), hold }
              hold: 1 stops the time when the step is over: the picture waits with everything in the air
   x.t is the time you have watched, x.now runs on for ever, x.at is the time since the step began, x.ring(…) is the sound. */
const TICK = 1 / 60;
export function createFlow(chapters, { ring = () => {} } = {}) {
  let x = null, here = null, now = null, over = false, debt = 0, real = 0, quiet = false;
  const ready = (state) => { x = state; x.t = 0; x.at = 0; x.now = real; x.ring = (...a) => { if (!quiet) ring(...a); }; return x; };
  const load = (s) => { now = { ...s, todo: [...(s.do || [])].sort((a, b) => a[0] - b[0]), secs: s.secs ?? Math.max(1, ...(s.do || []).map(([t]) => t + .8)) }; x.at = 0; over = false; while (now.todo.length && now.todo[0][0] <= 0) now.todo.shift()[1](x); };
  function beat() { x.t += TICK; x.at += TICK; while (now.todo.length && now.todo[0][0] <= x.at) now.todo.shift()[1](x); x.live?.(x, TICK); if (!now.open && !now.todo.length && x.at >= now.secs - 1e-6 && (!now.until || now.until(x))) over = true; }
  const rush = () => { quiet = true; for (let k = 0; k < 3600 && !over; k++) beat(); quiet = false; };
  return {
    get x() { return x; }, get rest() { return over; },
    chapters: chapters.map((c) => ({ ...c, steps: c.steps.map((s) => ({ ...s, s: typeof s.s === 'function' ? () => s.s(x) : s.s })) })),
    follow(c, i, instant) { const l = chapters[c].steps; if (!(here && here[0] === c && here[1] === i - 1 && over && !instant)) { ready(chapters[c].start()); for (let k = 0; k < i; k++) { load(l[k]); rush(); } } here = [c, i]; load(l[i]); if (instant) rush(); },
    /* goes on for ever: Break it, a tile on the front page */
    open(state) { here = null; ready(state); load({ secs: 0 }); now.open = true; },
    /* one run with an end: a mission. run = { do, secs, until, hold } */
    play(state, run, instant) { here = null; ready(state); load(run); if (instant) rush(); },
    tick(dt) { real += dt; if (!x) return; x.now = real; debt = Math.min(debt + dt, .25); while (debt >= TICK) { debt -= TICK; if (!over || !now.hold) beat(); } },
  };
}
/* export const story = provesFlow(CHAPTERS): is the sentence of this step true when it is over? */
export const provesFlow = (chapters) => (c, i) => { const s = createFlow(chapters); s.follow(c, i, true); const f = chapters[c].steps[i].is; return f ? !!f(s.x) : null; };
