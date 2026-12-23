/* Worked out by hand: rounds of four for a pool, first and last wait for parked tasks. Then 80 random mixes: nobody is lost, nobody is in two places. */
import { Green, tally, rate, STACK, SLICE } from '../../run/sims/green.js';
import { dice } from '../../run/pen.js';
const T = [['work', 10], ['net', 60], ['work', 10]], NAP = [['work', .02], ['net', 100]], ms = (how, n, plan, o) => +tally({ how, n, plan, ...o }).ms.toFixed(3), many = (n, p) => Array.from({ length: n }, () => p);
const loops = (o) => { const g = new Green({ plans: [...many(4, [['work', 1e6]]), ...many(8, [['work', 4]])], ...o }); g.step(60); return [g.done, g.signals]; };
const steal = (how, n) => { const g = new Green({ how, threads: 2, plans: many(n + 1, [['work', 5]]), all: 0 }); g.fill(); return [g.steals[0].many, g.steals[0].of]; };
const wait = (how, kind) => { const g = new Green({ how, threads: 1, plans: many(2, [['work', 5], [kind, 50], ['work', 5]]) }); g.step(7); return [g.lanes[0].cur?.state ?? 'free', g.os]; };
function mixes() {
  const wrong = [];
  for (let seed = 1; seed <= 80; seed++) {
    const d = dice(seed), how = ['pool', 'go', 'java21', 'java24'][seed % 4], threads = 1 + Math.floor(d() * 5), plans = Array.from({ length: 1 + Math.floor(d() * 30) }, () => Array.from({ length: 1 + Math.floor(d() * 4) }, () => [['work', 'net', 'sync', 'file', 'native'][Math.floor(d() * 5)], 1 + Math.floor(d() * 40)]));
    const g = new Green({ how, threads, plans, seed }), work = plans.flat().filter(([k]) => k === 'work').reduce((a, [, m]) => a + m, 0), longest = Math.max(...plans.map((q) => q.reduce((a, [, m]) => a + m, 0)));
    for (let k = 0; k < 3000 && g.done < plans.length; k++) { g.step(2.3); const at = [...g.line, ...g.parked, ...g.stuck, ...g.lanes.flatMap((l) => [...l.q, ...(l.cur ? [l.cur] : [])])].map((t) => t.id); if (new Set(at).size !== at.length || at.length + g.done !== plans.length || g.busy + g.held > threads || new Set([...g.lanes.map((l) => l.os), ...g.spare, ...g.stuck.map((t) => t.os)]).size !== g.os) { wrong.push([seed, how, 'places']); break; } }
    if (g.done !== plans.length || Math.abs(g.lanes.reduce((a, l) => a + l.work, 0) - work) > .01 || g.last < Math.max(work / threads, longest) - .01) wrong.push([seed, how, 'time']);
  }
  return wrong;
}
export default () => [
  ['12 tasks of 10 + 60 + 10 ms on four threads: three rounds of 80', ms('pool', 12, T), 240],
  ['the same, parked: three rounds of 10, and the last one waits 60 and works 10', ['go', 'java21', 'java24'].map((h) => ms(h, 12, T)), [100, 100, 100]],
  ['1,000 tasks that wait 100 ms: 250 rounds, or all at once', [ms('pool', 1000, NAP), ms('go', 1000, NAP)], [25005, 105]],
  ['tasks that only compute: always work divided by four', ['pool', 'go', 'java21', 'java24'].map((h) => ms(h, 100, [['work', 20]])), [500, 500, 500, 500]],
  ['a wait inside synchronized: pinned in Java 21, parked in 24', [ms('java21', 100, [['work', 1], ['sync', 50]]), ms('java24', 100, [['work', 1], ['sync', 50]])], [1275, 75]],
  ['native code pins in both', [ms('java21', 100, [['work', 1], ['native', 50]]), ms('java24', 100, [['work', 1], ['native', 50]])], [1275, 1275]],
  ['a loop without end: Go before 1.14, Go since then, Java', [loops({ how: 'go', slice: 0 }), loops({ how: 'go' }), loops({ how: 'java24' })], [[0, 0], [8, 4], [0, 0]]],
  ['Go steals half of a line, rounded up; Java takes one task', [steal('go', 16), steal('go', 15), steal('java24', 16)], [[8, 16], [8, 15], [1, 16]]],
  ['a stolen task knows its new line', new Green({ how: 'go', threads: 3, plans: many(17, [['work', 5]]), all: 0 }).fill() ?? (() => { const g = new Green({ how: 'go', threads: 3, plans: many(17, [['work', 5]]), all: 0 }); g.fill(); return g.lanes.every((l) => l.q.every((t) => t.lane === l.i)); })(), true],
  ['stealing: 32 ms instead of 128', [ms('go', 16, [['work', 8]]), +new Green({ how: 'go', steal: false, plans: many(16, [['work', 8]]), all: 0 }).finish().last.toFixed(3)], [32, 128]],
  ['who keeps the thread while a task waits, and how many threads there are then', [['pool', 'net'], ['go', 'net'], ['go', 'file'], ['go', 'native'], ['java21', 'sync'], ['java24', 'sync'], ['java24', 'file'], ['java24', 'native']].map((a) => wait(...a)), [['hold', 1], ['run', 1], ['run', 2], ['run', 2], ['hold', 1], ['run', 1], ['run', 2], ['hold', 1]]],
  ['tasks a second, 16 at a time, 20 ms of work and 60 ms of waiting on four threads: 4 / 0.08 for a pool, 4 / 0.02 when parked, 4 / 0.08 for 80 ms of work', [['pool', 'net'], ['java24', 'net'], ['go', 'work'], ['pool', 'work']].map(([how, kind]) => Math.round(rate({ how, threads: 4, n: 16, plan: [['work', 10], [kind, 60], ['work', 10]], secs: 1.6 }).rate)), [50, 200, 50, 50]],
  ['a wait of 240 ms: 4 / 0.26 for a pool, 16 / 0.26 when parked', ['pool', 'java24'].map((how) => Math.round(rate({ how, threads: 4, n: 16, plan: [['work', 10], ['net', 240], ['work', 10]], secs: 1.6 }).rate * 10) / 10), [15.4, 61.5]],
  ['2 KB in 8 MB, and 10 ms', [STACK.thread / STACK.goroutine, SLICE], [4096, 10]],
  ['80 random mixes: every task is in one place, no work is lost, never faster than possible', mixes(), []],
];
