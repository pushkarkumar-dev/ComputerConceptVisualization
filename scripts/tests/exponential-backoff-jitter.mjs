/* 100 clients, 10 places in a tenth of a second. Worked out by hand: every wave lets in 10, so there are ten waves with 100, 90, … 10 calls. */
import { Crowd, after, SLOT } from '../../run/sims/backoff-crowd.js';

export default () => {
  const fixed = after({ grow: 1, die: 'none' }), twice = after({ grow: 2, die: 'none' }), slots = (c) => [...c.log.keys()].sort((a, b) => a - b), heights = (c) => slots(c).map((k) => { const e = c.log.get(k); return e.in + e.out; });
  const many = Array.from({ length: 60 }, (_, i) => after({ seed: i + 1 })), avg = (f) => many.reduce((s, c) => s + f(c) / many.length, 0), bit = Array.from({ length: 20 }, (_, i) => after({ die: 'bit', seed: i + 1 })), lone = Array.from({ length: 400 }, (_, i) => i + 1);
  /* random rules: nobody gets lost, no moment lets in more than there is room for, nobody waits longer than the rule allows */
  let bad = 0; for (let s = 1; s <= 60; s++) { const o = { n: 1 + s * 7 % 90, room: 1 + s % 12, base: [.1, .5, 1, 3][s % 4], grow: 1 + s % 2, die: ['none', 'bit', 'full'][s % 3], cap: [5, 20][s % 2], seed: s }, c = new Crowd(o).hiccup(); c.onout = (q) => { if (q.pause > c.most(q.noes) * 1.1 + 1e-9) bad++; }; c.finish(5000); if (c.answered !== o.n || c.calls !== o.n + c.refused || [...c.log.values()].some((e) => e.in > o.room)) bad++; }
  return [
    ['a fixed pause: ten waves', heights(fixed), [100, 90, 80, 70, 60, 50, 40, 30, 20, 10]], ['550 calls', fixed.calls, 550], ['one wave each second', slots(fixed).map((k) => Math.round(k * SLOT)), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]],
    ['doubled: the same ten waves', heights(twice), [100, 90, 80, 70, 60, 50, 40, 30, 20, 10]], ['at 1, 3, 7, 15, 31 and then every 20 s', slots(twice).map((k) => Math.round(k * SLOT)), [1, 3, 7, 15, 31, 51, 71, 91, 111, 131]],
    ['a die: far fewer calls', avg((c) => c.calls) > 108 && avg((c) => c.calls) < 118, true], ['most get in at once', avg((c) => c.first) > 84 && avg((c) => c.first) < 91, true], ['and it is over after about 3 seconds', avg((c) => c.last) < 3.3, true],
    ['plus or minus 10% still takes about 200', bit.every((c) => c.calls > 180 && c.calls < 230), true],
    ['one client, window 1 s: half a second', Math.abs(lone.reduce((s, seed) => s + after({ n: 1, seed }).wait / 400, 0) - .51) < .04, true], ['one client, window 20 s at once: 10 seconds', Math.abs(lone.reduce((s, seed) => s + after({ n: 1, base: 20, grow: 1, seed }).wait / 400, 0) - 10) < .7, true],
    ['random rules', bad, 0],
  ];
};
