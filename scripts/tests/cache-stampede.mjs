/* The cache stampede: values worked out by hand, and random runs. */
import { Stampede, outcome, first, chance } from '../../run/sims/stampede.js';

/* requests at exactly these times, and then nobody for a long time */
function at(times, o) { const s = new Stampede({ left: -99, ...o }); s.soon = times.map((t, i) => ({ id: i + 1, at: t, x: .5 })); s.soon.push({ id: 99, at: 1e6, x: .5 }); s.last = 1e6; const ends = [], done = s.done.bind(s); s.done = (q) => { ends.push(+s.t.toFixed(6)); done(q); }; s.run(4); return ends; }
const mean = (n, f) => { let sum = 0; for (let seed = 1; seed <= n; seed++) sum += f(seed); return sum / n; };
/* how many fetch before the new copy is there and nobody works any more */
const won = (rate, seed) => { const s = new Stampede({ rate, cure: 'die', left: 2.4, seed }); while (s.t < 2.7 && !(s.n && !s.running.length)) s.run(.05); return s.queries; };
function wild(runs) {
  let bad = 0; for (let k = 1; k <= runs; k++) {
    const cure = ['lock', 'old', 'none', 'each', 'die'][k % 5], s = new Stampede({ rate: 40 + (k * 53) % 700, work: .02 + (k * 7) % 11 / 60, room: 5 + k % 60, ttl: .3, left: .05, cure, seed: k }); let most = 0;
    for (let j = 0; j < 90; j++) { s.run(.01); most = Math.max(most, s.running.length); if (s.running.some((q, i) => q.ends < s.v - 1e-9 || (i && q.ends < s.running[i - 1].ends))) bad++; }
    if ((cure === 'lock' || cure === 'old') && most > 1) bad++; if (['none', 'die', 'each'].includes(cure) && s.waiting.length) bad++; if ((cure === 'none' || cure === 'die') && s.served !== s.hits + s.queries) bad++;
  } return bad;
}
export default () => [
  ['two queries share a database with room for one: the first has done half when the second comes', at([0, .5], { room: 1, work: 1 }), [1.5, 2]],
  ['three at once with room for three do not notice each other', at([0, 0, 0], { room: 3, work: .2 }), [.2, .2, .2]],
  ['six at once with room for three take twice as long', at([0, 0, 0, 0, 0, 0], { room: 3, work: .2 }), [.4, .4, .4, .4, .4, .4]],
  ['1,000 a second, 0.2 s, room for 50: 0.05 s times e to the power of 3', first({ rate: 1000, work: .2, room: 50 }), .05 * Math.E ** 3],
  ['the same from the simulation, 60 runs, within 7%', Math.abs(mean(60, (seed) => outcome({ rate: 1000, work: .2, room: 50, seed }, 1.6).back) / 1.0043 - 1) < .07, true],
  ['the example of the paper: 10 a second and 3 seconds are 30 fetches, when nobody is slowed down', Math.abs(mean(60, (seed) => outcome({ rate: 10, work: 3, room: 1e9, seed }).queries) - 31) < 2, true],
  ['the chance to win with one fetch time left is 1 / e', chance(.2, .2), 1 / Math.E],
  ['winners of the die at 1,000 a second: e on average, by hand 1 + (e - 1)', Math.abs(mean(150, (s) => won(1000, s)) - Math.E) < .45, true],
  ['and at 5,000 a second the same', Math.abs(mean(30, (s) => won(5000, s)) - Math.E) < 1, true],
  ['a lock: one query, and the others wait for 0.2 s', [outcome({ cure: 'lock', seed: 4 }).peak, Math.abs(outcome({ cure: 'lock', seed: 4 }).waited - 200) < 45], [1, true]],
  ['the old copy: one query, and nobody waits', [outcome({ cure: 'old', seed: 4 }).peak, outcome({ cure: 'old', seed: 4 }).waited], [1, 0]],
  ['the old copy without a lock is the same rush', outcome({ cure: 'each', seed: 4 }).queries === outcome({ cure: 'none', seed: 4 }).queries, true],
  ['60 random runs: nobody is overtaken, one query at a time with a lock, every request counted', wild(60), 0],
];
