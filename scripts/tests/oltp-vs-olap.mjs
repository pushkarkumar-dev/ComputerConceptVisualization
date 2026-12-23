/* The two files, the bytes and the folding against values worked out by hand, and against a slow count that touches every value. */
import { COLS, LANDS, BLOCK, VALUE, lay, touch, big, orders, sorted, runs, folded, tied, torn, answer } from '../../run/sims/columns.js';
import { dice } from '../../run/pen.js';
import scene from '../../run/scenes/oltp-vs-olap.js';

const all = (n, from = 0) => new Set(Array.from({ length: n }, (_, i) => from + i)), sum = (l) => l.reduce((a, b) => a + b, 0);
/* reads a table value by value and counts the bytes of every block it opens: a row is never cut in two, and every column starts with a block of its own */
function slow(by, rows, cols, R, C) { const a = Math.floor(BLOCK / VALUE / cols), b = BLOCK / VALUE, seen = new Set(); for (const r of R) for (const c of C) seen.add(by === 'rows' ? Math.floor(r / a) : `${c}:${Math.floor(r / b)}`); return seen.size * BLOCK; }
/* typed queries: which columns do they need? */
function typed() {
  const s = scene.create({ ring() {}, mini: false, calm: false }), v = Object.fromEntries(s.knobs.map((k) => [k.id, k.value]));
  return ["sum(price) where color = 'red'", 'select sum(price) from orders', 'select sum(price) from orders order by day', 'select * from orders', 'select * from orders where order = 4705', 'select country, count(*) from orders group by country'].map((t) => { s.free({ ...v }); s.own.run(t); return s.meters()[1][1]; });
}
export default () => {
  let lost = 0, off = [], unlike = 0, torn1 = 0, right = 0;
  for (let s = 1; s <= 40; s++) {
    const r = dice(s), g = Array.from({ length: 1 + Math.floor(r() * 4) }, () => 1 + Math.floor(r() * 12)), n = sum(g), seen = ['rows', 'columns'].map((by) => lay(by, g).flatMap((b) => b.cells.map(([a, c]) => a * 10 + c)).sort((a, b) => a - b).join()), want = [...all(n * 10)].join(); if (seen.some((t) => t !== want)) lost++;
    const list = Array.from({ length: 60 }, () => Math.floor(r() * (1 + s % 5))), back = runs(list).flatMap(([v, k]) => Array(k).fill(v)); if (back.join() !== list.join() || folded(list) !== 2 * list.filter((v, i) => !i || list[i - 1] !== v).length) unlike++;
    const o = orders(60, s), A = tied(o), B = torn(o); for (const land of ['', ...LANDS]) for (const what of ['sum', 'count', 'top']) { const mine = o.filter((v) => !land || v.country === land).map((v) => v.price); if (!mine.length) continue; const w = what === 'sum' ? sum(mine) : what === 'top' ? Math.max(...mine) : mine.length; if (answer(A, { land, what }).value !== w) right++; if ((!land || what === 'count') && answer(B, { land, what }).value !== w) torn1++; }
  }
  /* big() counts bytes, a disk gives whole blocks: the two may differ by less than one block for each piece */
  for (const [rows, cols] of [[5000, 10], [20000, 20], [3000, 50]]) for (const by of ['rows', 'columns']) { const s = big(by, { rows, cols, need: 2 }), t = slow(by, rows, cols, all(rows), [1, 2]), d = t - s.read; if (d < 0 || d > BLOCK * 2 + s.read * (by === 'rows' ? .06 : 0)) off.push(`${by} ${rows} ${cols}: ${s.read} ${t}`); const one = big(by, { rows, cols, ask: 'one' }).read; if (one !== slow(by, rows, cols, [7], all(cols))) off.push(`${by} one order ${one}`); }
  const M = { rows: 1e6, cols: 10 }, read = (o) => ['rows', 'columns'].map((by) => big(by, { ...M, ...o }).read), shop = orders(240, 2), by = sorted(shop, 'country', 'day'), sixty = orders(60, 3);
  return [
    ['every value is in both files once, forty random groups', lost, 0], ['bytes against a slow count', off, []], ['folded and unfolded again', unlike, 0], ['the file in one order gives the right answer to every question', right, 0], ['counting, and questions to all countries, are right even when each column is sorted by itself', torn1, 0],
    ['order 4705: the fifth block by rows, all ten by columns', ['rows', 'columns'].map((k) => touch(lay(k, [10]), new Set([4]), all(10))), [[4], [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]]], ['all prices: every block by rows, the ninth by columns', ['rows', 'columns'].map((k) => touch(lay(k, [10]), all(10), new Set([COLS.indexOf('price')]))), [[0, 1, 2, 3, 4, 5, 6, 7, 8, 9], [8]]],
    ['ten new orders behind eleven old ones: blocks written', ['rows', 'columns'].map((k) => touch(lay(k, k === 'rows' ? [21] : [11, 10]), all(10, 11), all(10)).length), [10, 10]], ['the same ten written one at a time: by columns ten blocks for each', Array.from({ length: 10 }, (_, i) => touch(lay('columns', [12 + i]), new Set([11 + i]), all(10)).length).reduce((a, b) => a + b), 100],
    ['a million orders, ten columns of 8 bytes: 80 MB and 8 MB', read({}), [80e6, 8e6]], ['a hundred columns: 800 MB and 8 MB', read({ cols: 100 }), [800e6, 8e6]], ['all ten columns: no difference', read({ need: 10 }), [80e6, 80e6]], ['one order: one block of 8 KB, or ten', read({ ask: 'one' }), [8192, 81920]], ['only Norway, not sorted: two whole columns', read({ ask: 'land' })[1], 16e6], ['only Norway, sorted: a sixth of the prices', read({ ask: 'land', sort: true })[1], Math.ceil(1e6 / 6) * 8],
    ['typed queries: what is read by columns, 8 MB for each column, and ten blocks for one order', typed(), ['16 MB', '8 MB', '16 MB', '80 MB', '80 KB', '8 MB']],
    ['three columns, one of them folded into six pairs: 16 MB and 96 bytes', read({ need: 3, sort: true, fold: 1 }), [80e6, 16e6 + 96]],
    ['a, a, b, a: three pairs, six places', [runs(['a', 'a', 'b', 'a']), folded(['a', 'a', 'b', 'a'])], [[['a', 2], ['b', 1], ['a', 1]], 6]], ['240 orders as they came: about 240 x 5/6 pairs', [folded(shop.map((o) => o.country)), Math.abs(runs(shop.map((o) => o.country)).length - 200) < 12], [402, true]], ['sorted by country, then by day: 6 and 42 pairs', [runs(by.map((o) => o.country)).length, runs(by.map((o) => o.day)).length], [6, 42]], ['prices do not fold', folded(by.map((o) => o.price)) > 240, true], ['5,000 orders, sorted: still twelve places', folded(sorted(orders(5000, 9), 'country').map((o) => o.country)), 12],
    ['Norway: the sum from the orders, from the right file, from the torn one', [sum(sixty.filter((o) => o.country === 'Norway').map((o) => o.price)), answer(tied(sixty), { land: 'Norway' }).value, answer(torn(sixty), { land: 'Norway' }).value], [554, 554, 879]],
  ];
};
