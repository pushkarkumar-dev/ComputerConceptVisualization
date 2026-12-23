/* A shop with 20 threads and 50 requests a second, one every 20 ms. By hand: in a silence, requests a second × timeout threads wait. */
import { Calls, trace, need, MEAN, P99, P999 } from '../../run/sims/calls.js';
import { dice } from '../../run/pen.js';

export default () => {
  const quiet = (limit) => { const c = new Calls({ limit, workers: 10, room: 40 }).run(1); c.hush(); c.run(5); const l = new Set(); for (let i = 0; i < 40; i++) { c.run(.0137); l.add(c.busy); } return [...l].sort((a, b) => a - b); };
  const roll = dice(5), times = Array.from({ length: 40000 }, () => need(roll)).sort((a, b) => a - b), at = (q) => times[Math.floor(q * times.length)];
  /* one slow second, then ten seconds of peace: does the shop answer again? */
  const after = (limit, seed) => { const c = new Calls({ limit, tries: 2, workers: 10, room: 40, seed }).run(2); c.slow = 2; c.run(1); c.slow = 1; c.run(10); return c.lately('ok'); }, seeds = Array.from({ length: 12 }, (_, i) => i + 1);
  /* random shops: every request ends in one of four ways or is still on its way, and nobody uses more than there is */
  let bad = 0; for (let s = 1; s <= 60; s++) { const o = { threads: 1 + s * 7 % 30, rate: 10 + s * 11 % 90, limit: [.05, .2, .5, Infinity][s % 4], tries: 1 + s % 3, workers: 1 + s % 12, room: s * 5 % 40, most: s * 3 % 25, seed: s }, c = new Calls(o); for (let k = 0; k < 40; k++) { c.run(.1); if (k === 20 && s % 5 === 0) c.hush(); if (c.busy > o.threads || c.working > o.workers || c.queue.length > o.room || c.line.length > o.most) bad++; } if (c.asked !== c.ok + c.failed + c.shed + c.busy + c.line.length || c.calls > c.asked * o.tries || c.lanes.some((l) => l.call && !l.call.gone && c.t - l.call.from > o.limit + 1e-6)) bad++; }
  const own = trace(), kept = trace({ pass: 1 }), late = trace({ pass: 1, line: .6 }), good = trace({ need: .3 }), two = (n) => Math.round(n * 100) / 100;
  return [
    ['silence, 200 ms: 50 × 0.2', quiet(.2), [10]], ['silence, 350 ms: 50 × 0.35 = 17.5', quiet(.35), [17, 18]], ['silence, 1 second: 50 would be needed', quiet(1), [20]],
    ['the average: 100 × e^0.08', MEAN, .10833], ['p99: 100 × e^(0.4 × 2.3263)', P99, .25358], ['p99.9: 100 × e^(0.4 × 3.0902)', P999, .34421], ['the dice agree, p50', Math.abs(at(.5) - .1) < .002, true], ['the dice agree, p99', Math.abs(at(.99) - P99) < .01, true],
    ['a slow second with 200 ms: never back', seeds.filter((s) => after(.2, s) > 0).length, 0], ['with 350 ms: always back', seeds.filter((s) => after(.35, s) >= 44).length, 12],
    ['Orders from 0.05 to 3.2', own.jobs.filter((j) => j.row === 1).map((j) => [two(j.from), two(j.to)]), [[.05, 3.2]]], ['Stock works on three tries', own.jobs.filter((j) => j.row === 2).map((j) => [two(j.from), two(j.to)]), [[.25, 1.8], [1.25, 2.8], [2.25, 3.8]]], ['for nobody: 2.2 + 0.8 + 1.55 + 1.55', two(own.waste()), 6.1],
    ['with a deadline all stop at 1', [kept.over, kept.waste()], [1, 0]], ['0.6 in line: no at 0.85', two(late.jobs.find((j) => j.no).from), .85], ['a quick Stock: the answer is there at 0.65', [good.ok, two(good.over)], [true, .65]], ['random shops', bad, 0],
  ];
};
