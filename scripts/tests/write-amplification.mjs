/* Bytes counted by hand, the simulation against known formulas, and the numbers that the texts quote. */
import { Tree, measure, guide, pages, Flash, flashFormula } from '../../run/sims/bytes.js';
import { bills } from '../../run/scenes/write-amplification.js';
const near = (a, b, d) => Math.abs(a - b) <= d, sum = (q) => Object.values(q).reduce((a, b) => a + b, 0), D = { data: 400, step: 10 };
/* every key must be somewhere, a level below 0 must be sorted, and no key may be in two files of one run */
function sound(style, seed) { const t = new Tree({ data: 60, step: 4, file: 6, style, seed }); for (let i = 0; i < 260; i++) { t.next(); const runs = style === 'level' ? t.levels : t.levels.flat(); for (const r of runs) { let last = -1; for (const f of r) for (const k of f.k) { if (k <= last) return `not sorted after ${i} moves`; last = k; } } } const all = new Set([...t.zero, ...t.levels.flat(2)].flatMap((f) => f.k)); return all.size === t.keys ? 'sound' : `${t.keys - all.size} keys lost`; }
export default () => {
  const steps = [2, 4, 10, 20, 32].map((step) => measure({ ...D, step })), tier = measure({ ...D, style: 'pile' }), big = new Flash({ blocks: 120, per: 64, spare: .25 }).fill().run(12000).reset().run(12000), v = { row: 100, data: 25, step: 10, safe: 1 };
  return [
    ['one row of 100 bytes in a page of 8,192', near(pages({ data: 8192, changes: 1 }).page, 81.92, 1e-9), true], ['a page of 16 KB costs twice as much', near(pages({ data: 16384, page: 16384, changes: 1 }).page, 163.84, 1e-9), true],
    ['100,000 changes in 25 GB: the formula and the dice agree within a thousandth', near(pages({ data: 25e9 }).pages / pages({ data: 25e9, seed: 3 }).pages, 1, .001), true], ['and touch 98,000 pages', Math.floor(pages({ data: 25e9 }).pages / 1000), 98],
    ['leveled tree is sound', sound('level', 3), 'sound'], ['tiered tree is sound', sound('pile', 3), 'sound'],
    ['the sum of the RocksDB guide for 500 GB, and 1 more for the log than in "1 + 2 + 10 + 10 + 10"', guide(10, 4), 34], ['no level costs more than its step and one file at each end', steps.every((m, i) => m.parts.slice(3).every((n) => n <= [2, 4, 10, 20, 32][i] + 2)), true],
    ['steps of 2, 4, 10, 20, 32: the best one lies in between', steps.map((m) => Math.round(m.total)), [15, 14, 15, 22, 27]], ['levels', steps.map((m) => m.levels), [8, 5, 3, 3, 3]],
    ['tiered: about 5, with more runs and more space', [Math.round(tier.total), tier.runs > 1.8 * steps[2].runs, tier.room > 1.2 * steps[2].room], [5, true, true]], ['tiered: once for each level above the last', near(tier.parts[2], 1, .03), true],
    ['flash with 25% spare room: the simulation and the formula of Stoica and Ailamaki agree within 3%', near(big.total / flashFormula(.25), 1, .03), true], ['more spare room, fewer copies', [.1, .25, .5, 1].map((s) => +flashFormula(s).toFixed(2)), [5.68, 2.69, 1.72, 1.26]],
    ['break it, the B-tree: log, page, page in the log', near(sum(bills(v).b), 1 + 2 * 80.59, .1), true], ['rows of 2,000 bytes: the B-tree writes less than the leveled tree', sum(bills({ ...v, row: 2000 }).b) < sum(bills({ ...v, row: 2000 }).l), true],
  ];
};
