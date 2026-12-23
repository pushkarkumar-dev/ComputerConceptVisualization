/* Answer times: percentiles against lists counted by hand, many pages against the formula, and servers with lines in front of them that lose nothing */
import { dice } from '../../run/pen.js';
import * as T from '../../run/sims/tail.js';

const r3 = (v) => Math.round(v * 1000) / 1000, upTo = (n) => Array.from({ length: n }, (_, i) => i + 1), inside = (a, b, gap) => Math.abs(a - b) <= gap;
/* a farm step by step: nothing is lost, nobody stands idle beside a line, and every line is first come, first served */
function sound(o, end) {
  const q = T.farm(o), born = new Set(); let wrong = 0, before = 0;
  for (let t = 5; t <= end; t += 5) {
    T.run(q, t); const here = q.srv.flatMap((v) => [v.now, ...v.line].filter(Boolean)); here.forEach((m) => born.add(m));
    if (q.srv.some((v) => !v.now && v.line.length) || q.srv.some((v) => v.line.some((m, i) => i && v.line[i - 1].at > m.at) && o.how !== 'later')) wrong++; if (q.out.length < before || q.srv.some((v) => v.now && v.end <= t)) wrong++; before = q.out.length;
  }
  return wrong;
}
export default () => {
  const rows = []; const ok = (what, got, wanted) => rows.push([what, got, wanted]);
  ok('p50, p95, p99 of 1 to 100', [.5, .95, .99].map((p) => T.quant(upTo(100), p)).join(' '), '50 95 99'); ok('of 1 to 1,000', [.5, .95, .99, .999].map((p) => T.quant(upTo(1000).reverse(), p)).join(' '), '500 950 990 999'); ok('one number', T.quant([7], .5), 7); ok('two numbers', [T.quant([9, 3], .5), T.quant([9, 3], .51)].join(' '), '3 9');
  ok('990 answers of 10 ms and 10 of 1,000: the average', r3(T.mean([...Array(990).fill(10), ...Array(10).fill(1000)])), 19.9);
  ok('100 servers, 1 in 100: .99 to the power of 100 is .366', T.share(100), .633968); ok('10 servers', T.share(10), .095618); ok('1 server', r3(T.share(1)), .01); ok('2,000 servers, 1 in 10,000: almost one in five', T.share(2000, .0001), .181277); ok('asked again: 1 in 10,000 for a piece', T.share(100, .01, T.P95), .009951); ok('50 servers with p99.98 keep the p99 of the page', r3(1 - T.share(50, .0002)), .99);
  ok('boxes', T.boxes([6, 9.9, 10, 25, 700, 1279]).join(' '), '2 1 1 0 0 0 0 2'); ok('the box of the p99', T.boxOf([485, 487, 3, 0, 0, 0, 0, 25], .99), 7); ok('the box of the p50', T.boxOf([500, 487, 3, 0, 0, 0, 0, 10], .5), 0); ok('the box of the p95', T.boxOf([500, 487, 3, 0, 0, 0, 0, 10], .95), 1);
  const l = T.answers(100000, 9); ok('an answer takes about 10 ms', inside(T.quant(l, .5), 10, .15), true); ok('1 in 100 is slow', inside(T.late(l) / 1000, 1, .12), true); ok('nothing near the border', l.some((t) => t > 60 && t < 800), false); ok('p95 of the servers', inside(T.P95, 15.47, .1), true);

  let wrong = 0, twice = 0, all = 0; for (let s = 1; s <= 400; s++) { const a = T.page(dice(s)), b = T.page(dice(s), { again: T.P95 }), c = T.page(dice(s), { again: 0 }); if (a.t !== Math.max(...a.list.map((v) => v.one)) || a.asked !== 100) wrong++; if (b.t > a.t || c.t > a.t || c.asked !== 200 || a.list.some((v, i) => v.one !== b.list[i].one || v.one !== c.list[i].one)) wrong++; if (b.asked - 100 !== b.list.filter((v) => v.one > T.P95).length) wrong++; if (b.list.some((v) => v.end > LATER(v))) wrong++; twice += b.asked - 100; all += 100; }
  ok('400 pages: asking again never makes a page later', wrong, 0); ok('and costs 5% more', inside(twice / all, .05, .004), true);
  for (const [n, slow, many] of [[10, .01, 3000], [100, .01, 2000], [200, .005, 1000], [2000, .0001, 300]]) ok(`${n} servers, 1 in ${Math.round(1 / slow)}: pages against the formula`, inside(T.crowd(many, { n, slow }, 8).slow, T.share(n, slow), 3.5 * Math.sqrt(T.share(n, slow) * (1 - T.share(n, slow)) / many)), true);
  ok('asked again: hardly a slow page', T.crowd(2000, { again: T.P95 }, 8).slow < .02, true);

  for (const how of ['once', 'both', 'later']) for (const load of [.1, .4, .7]) ok(`servers ${load * 100}% busy, asked ${how}: every rule holds`, sound({ load, how, seed: 3 }, 4000), 0);
  const work = (load, how) => { const q = T.run(T.farm({ load, how, seed: 2, slow: 0 }), 60000); return q.work / (60000 * 20); }; ok('30% busy, asked once', inside(work(.3, 'once'), .3, .02), true); ok('asked twice it is twice the work', inside(work(.3, 'both') / work(.3, 'once'), 2, .05), true);
  const line = (load, how, end) => T.inLine(T.run(T.farm({ load, how, seed: 5 }), end)); ok('60% busy, asked twice: the lines grow and grow', line(.6, 'both', 20000) > 1.6 * line(.6, 'both', 10000), true); ok('asked once they do not', line(.6, 'once', 40000) < 700, true);
  const q = T.run(T.farm({ load: .6, how: 'both', seed: 5 }), 3000), open = new Set(q.srv.flatMap((v) => [v.now, ...v.line]).filter((m) => m && !m.done)); ok('those who still wait are counted, too', T.waits(q).length, q.out.length + open.size);
  return rows;
};
const LATER = (v) => Math.min(v.one, v.two || Infinity) + 1e-9;
