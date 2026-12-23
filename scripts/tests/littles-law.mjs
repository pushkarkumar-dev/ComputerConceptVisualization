/* Little's law: inside on average = rate x average time. */
import { Pool, needed, mean } from '../../run/sims/pool.js';
const a = { rate: 1000, time: 50, slow: 1.5 }, near = (x, y, part) => Math.abs(x - y) <= y * part, average = (o) => { const p = new Pool({ ...o, seed: 5 }).run(5000); p.mark(); p.run(60000); return p.average; };
export default () => [
  ['100 a second for 50 ms: 5 inside', needed({ rate: 100, time: 50 }), 5],
  ['98.5 % take 50 ms, 1.5 % take 500 ms: 49.25 + 7.5 ms on average', mean(a), 56.75],
  ['1,000 a second of them: 56.75 inside', needed(a), 56.75],
  ['ten times slower: ten times as many', needed({ ...a, drag: 10 }), 567.5],
  ['the simulation agrees within 4 %', near(average(a), 56.75, .04) && near(average({ rate: 100, time: 50 }), 5, .04), true],
  /* 50 places finish 50 / 0.05675 = 881 a second. 1,000 come: 119 more wait after every second, 7,140 after a minute */
  ['too few places: the line grows by 119 a second', near((() => { const p = new Pool({ ...a, slots: 50, seed: 4 }); p.run(60000); return p.line.length; })(), 7140, .1), true],
];
