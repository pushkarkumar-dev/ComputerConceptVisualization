/* run/sims/bank.js against values worked out by hand, and random days */
import { Bank, hundred, twoReaders } from '../../run/sims/bank.js';
import { dice } from '../../run/pen.js';

const run = (o, ...todo) => { const s = new Bank(o); for (const f of todo) f(s); return s; }, take = (i, n) => (s) => s.take(i, n), go = (ms) => (s) => s.run(ms), cut = (s) => s.cut(), mend = (s) => s.mend();
const both = (s) => s.sides.map((q) => q.seen).join(), did = (s) => s.jobs.map((j) => (j.state === 'refused' ? j.why : `${j.state} ${j.got}`)).join(', ');

/* people come and take money, the line breaks and is mended, in any order. In the end it works, and all is quiet */
function wild(o, runs, seed) {
  const r = dice(seed), res = { below: 0, apart: 0, lost: 0 };
  for (let k = 0; k < runs; k++) { const s = new Bank({ start: 200, ms: 5 + Math.floor(r() * 90), ...o }); let low = 0; for (let n = 0; n < 14; n++) { const d = r(); if (d < .68) s.take(r() < .5 ? 0 : 1, 10 * (1 + Math.floor(r() * 8))); else if (d < .84) s.cut(); else s.mend(); s.run(r() * 70); low = Math.min(low, s.truth); } s.mend(); s.run(4000); low = Math.min(low, s.truth); if (low < 0) res.below++; if (s.sides.some((q) => q.seen !== s.truth)) res.apart++; if (s.jobs.some((j) => !['paid', 'refused'].includes(j.state))) res.lost++; }
  return res;
}

export default () => {
  const broken = run({ line: false }, take(0, 80), take(1, 80), go(50)), back = run({ line: false }, take(0, 80), take(1, 80), go(50), mend, go(40)), no = run({ line: false, plan: 'refuse' }, take(0, 80), take(1, 80), go(50)), some = run({ line: false, plan: 'limit' }, take(0, 80), take(1, 80), go(50)), five = run({ five: true }, cut, take(0, 80), take(1, 80), go(100));
  const safe = wild({ plan: 'refuse' }, 300, 3), waits = wild({ plan: 'wait' }, 200, 4), open = wild({ plan: 'pay' }, 200, 5), mixed = wild({ plan: ['pay', 'refuse'] }, 200, 6), most = wild({ five: true }, 300, 7), small = wild({ plan: 'limit' }, 100, 8), quick = wild({ ask: false, plan: 'refuse' }, 200, 9);
  return [
    ['broken, both pay: 100 - 80 - 80', broken.truth, -60], ['each screen: 100 - 80', both(broken), '20,20'], ['the line is back: both know it', both(back), '-60,-60'],
    ['broken, both refuse', [no.truth, did(no)].join(), '100,alone, alone'], ['40 at most on each side: 100 - 40 - 40', [some.truth, did(some)].join(), '20,paid 40, paid 40'],
    ['asking takes there and back', [1, 5, 20, 40, 75, 150].map((ms) => run({ ms }, take(0, 80), go(400)).jobs[0].wait).join(), '2,10,40,80,150,300'],
    ['asking: only one of them gets it', [10, 39, 41, 70].map((g) => run({}, take(1, 80), go(g), take(0, 80), go(400)).truth).join(), '20,20,20,20'],
    ['at once: the news needs 40 ms', [10, 39, 41, 70].map((g) => run({ ask: false }, take(0, 80), go(g), take(1, 80), go(400)).truth).join(), '-60,-60,20,20'],
    ['five computers, two against three', did(five), 'alone, paid 80'], ['five: the left side needs one yes from far away', run({ five: true }, take(0, 20), go(200)).jobs[0].wait, 80], ['five: the right side has three of its own', run({ five: true }, take(1, 20), go(200)).jobs[0].wait, 12],
    /* 100 days, the gaps are -59.4, -58.2 … 59.4. Shorter than 40: from -39 to 39, that is 66 of them. Than 20: 34. Than 5: 8 */
    ['100 days at once, 40 ms', hundred({ ask: false }).below, 66], ['100 days at once, 20 ms', hundred({ ask: false, ms: 20 }).below, 34], ['100 days at once, 5 ms', hundred({ ask: false, ms: 5 }).below, 8], ['100 days, asking first', hundred({}).below, 0],
    ['100 days, broken, pays', hundred({ line: false }).below, 100], ['100 days, broken, refuses', hundred({ line: false, plan: 'refuse' }).sent, 200], ['100 days, broken, 40 at most', [hundred({ line: false, plan: 'limit' }).below, hundred({ line: false, plan: 'limit' }).sent].join(), '0,0'],
    ['A and B, then B and C: back in time', twoReaders({ one: 'AB', two: 'BC', slow: 120 }).backwards, true], ['A and B twice', twoReaders({ two: 'AB' }).backwards, false], ['B has it before Ben asks', twoReaders({ two: 'BC', slow: 30 }).backwards, false], ['Ana brings it to B first', twoReaders({ two: 'BC', back: true }).backwards, false],
    ['300 wild days, refusing: never below zero', safe.below, 0], ['300 wild days, refusing: both sides know the truth in the end', safe.apart + safe.lost, 0], ['200 wild days, waiting', [waits.below, waits.apart, waits.lost].join(), '0,0,0'], ['200 wild days, paying: below zero on some', open.below > 0, true], ['but both sides know it in the end', open.apart + open.lost, 0],
    ['200 wild days, only the left side may pay alone: never below zero', mixed.below, 0], ['300 wild days, three of five: never below zero', most.below, 0], ['everybody knows the truth and nobody waits for ever, whatever the plan', [mixed, most, small, quick].map((q) => q.apart + q.lost).join(), '0,0,0,0'],
  ];
};
