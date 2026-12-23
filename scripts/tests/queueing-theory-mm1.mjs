/* The shop: formulas worked out by hand, and the simulation against them. */
import { open, pass, long, waited, present, worked, stand, wait, here, melt } from '../../run/sims/counter.js';
import { dice } from '../../run/pen.js';

/* one clerk in a second way: everybody waits for what was left when the one before came (Lindley) */
function lindley(load, n, seed) { const r = dice(seed), e = (m) => -m * Math.log(1 - r()); let w = 0, all = 0; for (let i = 0; i < n; i++) { all += w; w = Math.max(0, w + e(1) - e(1 / load)); } return all / n; }
const close = (a, b, part) => Math.abs(a / b - 1) < part, r3 = (v) => Math.round(v * 1000) / 1000;
/* nobody gets lost, nobody overtakes, and rate times time is the number inside (Little) */
function sound(o, minutes) { const q = open(o), began = new Map(); let wrong = 0; for (let t = 1; t <= minutes; t++) { pass(q, t); const inside = q.lines.reduce((a, l) => a + l.length, 0) + q.desk.filter(Boolean).length; if (inside !== q.n || q.done + q.n !== q.id) wrong++; for (const p of q.desk) if (p) began.set(p.id, p.start); if (q.s.lines === 'one' && q.lines[0].length && q.desk.some((d) => !d)) wrong++; } if (q.s.lines === 'one') [...began].sort((a, b) => a[0] - b[0]).reduce((a, b) => { if (b[1] < a[1]) wrong++; return b; }); return wrong; }

export default () => [
  ['50%: .5 / .5', wait(1, .5), 1], ['75%: .75 / .25', wait(1, .75), 3], ['90%: .9 / .1', r3(wait(1, .9)), 9], ['99%', r3(wait(1, .99)), 99], ['people in the shop at 90%: 9 in line and .9 at the counter', r3(here(1, .9)), 9],
  ['two clerks at 90%: .81 / .19', wait(2, .9), .81 / .19], ['they are both busy: 2 x .81 / 1.9', stand(2, .9), 1.62 / 1.9], ['16 clerks at 90%: Erlang C with 14.4 at work', r3(wait(16, .9)), .37], ['64 clerks at 90%', r3(wait(64, .9)), .049],
  ['ten extra people at 50%', melt(10, .5), 20], ['at 90%', r3(melt(10, .9)), 100], ['at 99%', r3(melt(10, .99)), 1000],
  ['one clerk, 1,000 hours at 50%', close(waited(long({ load: .5 })), 1, .1), true], ['at 75%', close(waited(long({ load: .75 })), 3, .1), true],
  ['at 90%, five runs of 1,000 hours', close([1, 2, 3, 4, 5].reduce((a, seed) => a + waited(long({ load: .9, seed })), 0) / 5, 9, .1), true], ['90% in the second way', close(lindley(.9, 2e6, 4), 9, .06), true], ['99% in the second way, three million people', close(lindley(.99, 3e6, 2), 99, .35), true],
  ['two lines: as with one clerk', close(waited(long({ clerks: 2, load: .9, lines: 'each' })), 9, .1), true], ['one line', close(waited(long({ clerks: 2, load: .9 })), .81 / .19, .05), true], ['one free while others wait: 2 x .1 x .81', close(long({ clerks: 2, load: .9, lines: 'each' }).split / 60000, .162, .05), true],
  ['16 clerks, 100 hours', close(waited(long({ clerks: 16, load: .9 }, 100)), .37, .2), true], ['a clerk at 90% works 90% of the time', close(worked(long({ load: .9, seed: 3 })), .9, .02), true],
  ['rate times time is the number inside', (() => { const q = long({ load: .75 }); return close(present(q), q.done / q.t * (waited(q) + q.busy / q.done), .01); })(), true],
  ['like clockwork at 99% nobody waits', [1, 2, 3, 8].every((clerks) => waited(long({ clerks, load: .99, even: 1 }, 20)) < 1e-9), true],
  ['every rule holds in every minute', ['one', 'each', 'short'].map((lines) => sound({ clerks: 3, load: .92, lines, seed: 6 }, 3000)).join(), '0,0,0'],
];
