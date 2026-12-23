/* Threads that take turns in every possible or in a random order. */
import { Threads, trio, order } from '../../run/sims/threads.js';
import { dice } from '../../run/pen.js';
function run(seed, o, n = 1500) { const s = trio(o), r = dice(seed); let two = 0, wrong = 0, last = 0; for (let k = 0; k < n; k++) { const a = s.able; if (!a.length) break; const e = s.step(a[Math.floor(r() * a.length)]); if (s.t.filter((t) => t.state === 'in').length > 1) two++; if (e?.op === 'take' && !e.bad) { const v = s.t[e.i].hold; if (v !== last + 1) wrong++; last = v; } } return { error: !!s.error, stuck: !!s.stuck, two, wrong }; }
const sum = (o, runs = 150) => { const t = { error: 0, stuck: 0, two: 0, wrong: 0 }; for (let s = 1; s <= runs; s++) { const x = run(s, o); t.error += x.error; t.stuck += x.stuck; t.two += x.two; t.wrong += x.wrong; } return t; }, fine = { error: 0, stuck: 0, two: 0, wrong: 0 };
function add(kind) { const seen = new Set(); for (let s = 1; s <= 400; s++) { const x = new Threads({ threads: [['A', kind], ['B', kind]], once: true }), r = dice(s); while (x.able.length) x.step(x.able[Math.floor(r() * x.able.length)]); seen.add(x.count); } return [...seen].sort(); }
function most() { let m = 0; const x = new Threads({ threads: '123456'.split('').map((n) => [n, 'use']), places: 3 }), r = dice(9); for (let k = 0; k < 8000; k++) { x.step(x.able[Math.floor(r() * x.able.length)]); m = Math.max(m, x.t.filter((t) => t.state === 'in').length); } return m; }
const N = ['P', 'C1', 'C2'], orders = N.flatMap((a) => N.flatMap((b) => N.flatMap((c) => N.map((d) => [a, b, c, d]))));
export default () => [
  ['5 + 1 + 1 without a lock: one of the two can get lost', add('add'), [6, 7]],
  ['5 + 1 + 1 with a lock', add('safe'), [7]],
  ['a semaphore with three places: never more inside', most(), 3],
  ['while and two waiting rooms, 150 random orders', sum({ size: 3 }), fine],
  ['the same with room for one item', sum({ size: 1 }), fine],
  ['if instead of while: every one of 150 random orders breaks', sum({ size: 3, check: 'if' }).error, 150],
  ['if: C1 sleeps, P puts, C2 takes it, C1 wakes up to nothing', !!order(['C1', 'P', 'C2', 'C1'], { check: 'if' }).error, true],
  ['while: none of the 81 orders of four turns breaks', orders.filter((o) => order(o, { check: 'while' }).error).length, 0],
];
