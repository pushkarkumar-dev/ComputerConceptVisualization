/* The planner against values worked out by hand, and against brute force: whatever way it takes, it has to find the same rows, and every page it reads
   counts once. */
import { Table, Index, ways, plan, spread, fits, LANDS } from '../../run/sims/planner.js';
import { dice } from '../../run/pen.js';
import scene from '../../run/scenes/database-indexes.js';

const COLS = [['name'], ['country'], ['age'], ['country', 'age'], ['age', 'country'], ['country', 'name'], ['id']], ALL = ['name', 'country', 'age'], ids = (l) => l.map((r) => r.id).sort((a, b) => a - b).join();
/* typed queries, as somebody would write them, with every index: does the page say how many rows there really are? */
function typed() {
  const s = scene.create({ ring() {}, mini: false, calm: false }), v = Object.fromEntries(s.knobs.map((k) => [k.id, k.value])), T = new Table({ german: v.german, per: v.per }), bad = [];
  const list = [['Norway, age 30 to 40', { country: 'Norway', age: [30, 40] }], ['mara', { name: 'Mara' }], ['age > 60', { age: [61, 77] }], ["select * from customers where country = 'Malta' and age < 25", { country: 'Malta', age: [18, 24] }], ['age 40, Germany', { country: 'Germany', age: [40, 40] }], ['40 to 30', { age: [30, 40] }]];
  for (const index of ['country', 'age,country']) for (const [t, q] of list) { s.free({ ...v, index }); s.own.run(t); for (let i = 0; i < 20; i++) s.tick(.25); const n = s.facts()[1][1], want = T.rows.filter((r) => fits(r, q)).length; if (n !== want) bad.push(`${index}: ${t}: ${n}, not ${want}`); }
  return bad;
}
export default () => {
  let asked = 0, kinds = new Set(), wrong = [], twice = 0, dear = 0, sick = 0;
  for (let s = 1; s <= 8; s++) {
    const r = dice(s), T = new Table({ rows: 60 + s * 25, per: [4, 8, 16][s % 3], german: r(), seed: s, lands: s % 4 ? 0 : 30 }), I = COLS.map((c) => new Index(T, c)); sick += I.filter((ix) => ix.tree.check()).length;
    for (let i = 0; i < 30; i++) {
      const q = {}, one = T.rows[Math.floor(r() * T.rows.length)], a = 18 + Math.floor(r() * 50); if (r() < .6) q.country = one.country; if (r() < .25) q.name = one.name; if (r() < .6 || !Object.keys(q).length) q.age = [a, a + Math.floor(r() * r() * 30)];
      const need = r() < .4 ? ['age'] : r() < .5 ? [] : ALL, want = ids(T.rows.filter((x) => fits(x, q))), W = ways(T, I, q, need); asked++;
      for (const w of W.slice(1)) { kinds.add(w.how); const ix = I[w.ix], got = ids(w.hits.map((k) => ix.row.get(k)).filter((x) => fits(x, q))); if (got !== want) wrong.push(`${s}/${i} ${ix.cols} ${w.how}`); if (new Set(w.leaves).size !== w.leaves.length || new Set(w.tabs).size !== w.tabs.length) twice++; if (w.only && w.tabs.length) dear++; }
      if (plan(T, I, q, need).cost > Math.min(...W.map((w) => w.cost))) dear++;
    }
  }
  /* six rows, two on a page, by hand */
  const t = new Table({ rows: 6, per: 2 }); t.rows = [['Ann', 'Norway', 30], ['Bob', 'Spain', 40], ['Cat', 'Spain', 30], ['Dan', 'Spain', 50], ['Eve', 'Norway', 60], ['Fay', 'Spain', 30]].map(([name, country, age], i) => ({ id: i + 1, name, country, age }));
  const by = new Index(t, ['country']), two = new Index(t, ['country', 'age']), nor = ways(t, [by], { country: 'Norway' })[1], T = new Table(), C = new Index(T, ['country']), CA = new Index(T, ['country', 'age']), AC = new Index(T, ['age', 'country']);
  const duel = ['Germany', 'France', 'Norway'].map((country) => [[30, 30], [30, 39], [20, 59]].map((age) => [AC, CA].map((ix) => ways(T, [ix], { country, age }, []).at(-1).cost).join(' or ')).join(', ')), five = ['id', 'name', 'country', 'age', 'country,age'].map((c) => new Index(T, c.split(','))), mara = T.rows.find((r) => r.name === 'Mara');
  const cost = (ix, q, need) => ways(T, [ix], q, need).at(-1).cost, thirty = T.rows.filter((r) => r.age === 30), row = { id: 476, name: 'Nora', country: 'Spain', age: 41 };
  return [
    ['typed queries: how many rows the page finds', typed(), []],
    [`${asked} random queries, seven indexes: ways that found other rows`, wrong.slice(0, 3), []], ['kinds of ways that were tried', [...kinds].sort(), ['index', 'only', 'skip', 'whole']], ['pages that were counted twice', twice, 0], ['a covering index that went to the table, or a planner that missed the cheapest way', dear, 0], ['indexes that are no proper trees', sick, 0],
    ['six rows, two from Norway on pages 1 and 3: one page of the index and two of the table', [nor.leaves.length, nor.tabs, nor.cost], [1, [0, 2], 3]], ['Spain lies on all three pages, so the table alone is cheaper', plan(t, [by], { country: 'Spain' }).how, 'table'], ['the average age in Spain, from the index alone', ways(t, [two], { country: 'Spain' }, ['age'])[1].cost, 1], ['in order of country and age', two.tree.keys.map((k) => two.row.get(k).name).join(' '), 'Ann Eve Cat Fay Bob Dan'],
    ['475 rows, 8 on a page', T.pages, 60], ['475 entries, 29 on a page (90% of 32), and one page above them', [Math.ceil(475 / 29) + 1, C.pages, CA.pages], [18, 18, 18]], ['ages in the table, countries', [new Set(T.rows.map((r) => r.age)).size, new Set(T.rows.map((r) => r.country)).size], [60, 6]], ['there is one Mara, and she lives in France', [T.rows.filter((r) => r.name === 'Mara').length, mara.country, mara.age], [1, 'France', 61]],
    ['Norway: 3 pages of the index and 20 of the table', cost(C, { country: 'Norway' }), 23], ['Germany: 10 and 60', cost(C, { country: 'Germany' }), 70], ['Germany, only the ages', cost(CA, { country: 'Germany' }, ['age']), 10], ['somebody who is 30 lives in every country', LANDS.every((l) => thirty.some((r) => r.country === l)), true], ['age 30 with the country first: the root and one page for each country, or the whole index', ways(T, [CA], { age: [30, 30] }, []).map((w) => `${w.how} ${w.cost}`), ['table 60', 'skip 7', 'whole 18']],
    ['age first or country first, for age 30, 30 to 39, 20 to 59', duel, ['2 or 2, 5 or 3, 13 or 8', '2 or 2, 5 or 3, 13 or 4', '2 or 2, 5 or 2, 13 or 3']],
    ['a new version of a row stands next to the old one in the index on id', (() => { const t2 = new Table({ rows: 20, per: 4 }), ix = new Index(t2, ['id']), old = t2.rows[6], v2 = { ...old, no: old.id, id: 21, age: old.age + 1 }; ix.put(v2); return ix.tree.keys.slice(6, 9); })(), ['0007 0007', '0007 0021', '0008 0008']],
    ['2% of the rows, 100 on a page: 1 - 0.98^100', +spread(.02, 100).toFixed(4), .8674], ['a new row with five indexes: pages', 1 + five.reduce((n, ix) => n + ix.put(row).writes, 0), 6], ['and all five are still proper trees', five.map((ix) => ix.tree.check()).join(''), ''],
  ];
};
