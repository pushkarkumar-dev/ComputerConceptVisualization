/* The USE method: the gauges against numbers worked out by hand, a queueing formula, and random machines that are counted at every moment. */
import { Machine, PARTS, FAULTS, FIX, FINE, fiveMinutes, over } from '../../run/sims/machine.js';
import scene from '../../run/scenes/use-method.js';
import { dice } from '../../run/pen.js';

const near = (a, b, by) => Math.abs(a - b) <= by, sum = (l) => l.reduce((a, b) => a + b, 0);
/* nobody waits while a place is free, no place is taken twice, no request gets lost, and the counters only grow */
function wild(runs) {
  const r = dice(9); let bad = 0; for (let n = 0; n < runs; n++) {
    const m = new Machine({ rate: 10 + r() * 60, cores: 1 + Math.floor(r() * 4), cpu: 10 + r() * 60, disk: 2 + r() * 20, lanes: 1 + Math.floor(r() * 8), lock: r() < .5 ? r() * 30 : 0, need: 4 + r() * 6, loss: r() < .4 ? r() * .4 : 0, job: r() < .3 ? 3 : 0, each: 500, max: r() < .5 ? 40 : Infinity }, n + 1); let was = m.look();
    for (let z = 0; z < 30; z++) { m.run(.13); if (z === 15) m.set({ have: 16, disk: 3 }); const now = m.look(); for (const k of PARTS) { const q = m.p[k]; if (q.on.length > q.places || (q.line.length && q.on.length < q.places) || q.on.some((j) => j.end < m.t - 1e-6) || now[k].work < was[k].work - 1e-6) bad++; } if (m.id !== m.done.length + m.inside || m.inside > m.o.max) bad++; was = now; }
  } return bad;
}
export default () => {
  const t = [], M = scene.create({ ring() {} }).mission, m = new Machine().to(61), use = Object.fromEntries(PARTS.map((k) => [k, m.use(k, 60)]));
  t.push(['busy, by hand: 40 a second times 5 ms, 50 ms on 4 cores, 7 ms', [near(use.net.busy, .2, .02), near(use.cpu.busy, .5, .04), near(use.disk.busy, .28, .03), use.mem.busy], [true, true, true, 5 / 8]], ['a page is the sum of its parts, and a little waiting', near(m.page(60), .062, .006), true]);
  /* one part alone: arrivals by chance, work of 12 to 28 ms, 80% busy. Pollaczek and Khinchine give 1.69 in line */
  const one = new Machine({ net: 1e-6, cpu: 1e-6, disk: 20 }, 8).to(300), a = one.look(); t.push(['the line at 80% busy, against the formula', near(a.disk.wait / a.t, .04 ** 2 * 400 * (1 + .64 / 12) / .4, .25), true]);
  t.push(['12 GB on 8: 6.67 pieces come back for a page', new Machine(FAULTS.mem).back.toFixed(2), '6.67']); { const q = new Machine({ need: 12, disk: 1 }).to(40); t.push(['and the disk really reads them', near(q.swaps / q.done.length, 20 / 3, .15), true]); }
  { const q = new Machine(FAULTS.lock).to(41); t.push(['a lock held for 28 ms lets 35.7 through a second', near(q.done.length / 41, 1000 / 28, 1.2), true]); } { const q = new Machine(FAULTS.net).to(60), e = q.p.net.errors; t.push(['3 of 10 answers are damaged', near(e / (e + q.done.length), .3, .03), true]); }
  const five = fiveMinutes({ seed: 1 }), slow = (l, s, w) => { const i = Math.floor(s / w) * w; return sum(l.slice(i, i + w)) / w; }; t.push(['five minutes: 60% busy, and a peak near 1,000', [Math.round(sum(five.busy) / 3), near(Math.max(...five.line), 1000, 100)], [60, true]], ['the averages of the chart', [1, 60, 300].every((w) => [0, 59, 60, 299].every((s) => near(over(five.busy, s, w), slow(five.busy, s, w), 1e-9))), true], ['never more than 100%', five.busy.every((b) => b <= 1 + 1e-9), true]);
  t.push(['50 random machines, looked at 30 times', wild(50), 0]);
  /* Break it: only the right repair makes the page quick */
  const cures = {}; for (const f of Object.keys(FAULTS)) cures[f] = PARTS.filter((k) => { const q = new Machine({ ...FAULTS[f], max: 150 }).to(10); return q.set(FIX[k](q.o)).to(34).page(10) < .3; }).join(); t.push(['each hidden cause has one repair', cures, { net: 'net', disk: 'disk', mem: 'mem', lock: 'lock', cpu: 'cpu' }]);
  t.push(['mission: a short lock, a disk with 32 lanes, a long lock, both', [[5, 1], [32, 1], [8, 20], [8, 24], [5, 28], [32, 28]].map(([lanes, lock]) => M.check({ lanes, lock }).ok), ['same', 'same', 'same', 'broken', 'broken', 'broken']], ['the healthy machine has no lock', FINE.lock, 0]); return t;
};
