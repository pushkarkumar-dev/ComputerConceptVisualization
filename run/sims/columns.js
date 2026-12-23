/* One table, stored twice: row after row, and column after column. A disk is read in blocks, so what counts is which blocks have to be read, and how many of
   their values the question needs. The model: every value takes 8 bytes, a block has 8 KB (1,024 values), a row is never cut in two, and by columns each column
   starts with a block of its own. */
import { dice } from '../pen.js';

export const COLS = ['order', 'day', 'customer', 'country', 'city', 'item', 'color', 'count', 'price', 'paid'], VALUE = 8, BLOCK = 8192;
const CITY = { France: 'Paris', Germany: 'Berlin', Italy: 'Rome', Malta: 'Mdina', Norway: 'Oslo', Spain: 'Madrid' }, NAMES = 'Ada Ben Cleo Dan Eva Finn Gina Hugo Ida Jan Kim Leo Mara Nora Omar Pia'.split(' '), ITEMS = 'lamp chair desk vase clock mirror'.split(' '), COLORS = 'red blue green white black'.split(' ');
export const LANDS = Object.keys(CITY), DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/* n orders in the order they came. The day goes on by itself, everything else is thrown with dice */
export function orders(n, seed = 5, first = 4701) {
  const r = dice(seed), pick = (l) => l[Math.floor(r() * l.length)];
  return Array.from({ length: n }, (_, i) => { const country = pick(LANDS), d = Math.floor(i / n * 7); return { order: first + i, day: DAYS[d], customer: pick(NAMES), country, city: CITY[country], item: pick(ITEMS), color: pick(COLORS), count: 1 + Math.floor(r() * 4), price: 5 + Math.floor(r() * 95), paid: r() < .8 ? 'yes' : 'no', nr: i }; });
}
const less = (a, b, by) => { for (const c of by) { const u = c === 'day' ? DAYS.indexOf(a[c]) : a[c], v = c === 'day' ? DAYS.indexOf(b[c]) : b[c]; if (u !== v) return u < v ? -1 : 1; } return a.nr - b.nr; };
export const sorted = (list, ...by) => [...list].sort((a, b) => less(a, b, by));

/* a file as the disk has it: a list of blocks, and a block is a list of values [row, column]. In the small table one order fills one block. By columns,
   a group of orders is written together: first all its order numbers, then all its days. groups: how many orders each group has */
export function lay(by, groups, cols = 10) {
  const out = [], C = Array.from({ length: cols }, (_, c) => c); let first = 0;
  groups.forEach((n, g) => { const R = Array.from({ length: n }, (_, i) => first + i); if (by === 'rows') for (const r of R) out.push({ g, cells: C.map((c) => [r, c]) }); else for (const c of C) out.push({ g, cells: R.map((r) => [r, c]) }); first += n; }); return out;
}
/* the blocks that have to be read, or written, for these rows and these columns */
export const touch = (file, rows, cols) => file.flatMap((b, i) => (b.cells.some(([r, c]) => rows.has(r) && cols.has(c)) ? [i] : []));

/* the same for a table of any size, in bytes. ask: 'sum' adds up `need` whole columns, 'one' opens an order with all its columns, 'add' writes a new one,
   fold: how many of these columns are folded into six pairs, 'land' adds up `need` columns for a share of the orders: with sort they stand next to each other, and the column with the country is a handful of pairs.
   Gives back { read: bytes, use: bytes that the question needs, places: pieces of the file } */
export function big(by, { rows, cols, need = 1, ask = 'sum', share = 1 / 6, sort = false, fold = 0 }) {
  const all = rows * cols * VALUE, one = rows * VALUE, part = Math.ceil(rows * share) * VALUE;
  if (ask === 'one' || ask === 'add') { const n = by === 'rows' ? 1 : cols; return { read: Math.min(all, n * BLOCK), use: cols * VALUE, places: n }; }
  if (ask === 'land') { const use = part * need + (sort ? 0 : one); if (by === 'rows') return { read: all, use, places: 1 }; return sort ? { read: need * Math.max(part, Math.min(one, BLOCK)), use, places: need } : { read: (need + 1) * one, use, places: need + 1 }; }
  return by === 'rows' ? { read: all, use: need * one, places: 1 } : { read: (need - fold) * one + fold * 12 * VALUE, use: (need - fold) * one + fold * 12 * VALUE, places: need };
}

/* equal neighbours become one pair, the value and how often it comes. A pair takes the room of two values */
export const runs = (list) => { const out = []; for (const v of list) { if (out.length && out.at(-1)[0] === v) out.at(-1)[1]++; else out.push([v, 1]); } return out; };
export const folded = (list) => runs(list).length * 2;

/* the mission: two columns, once in the same order, and once each sorted by itself. The place is the only thing that ties a price to its country */
export const tied = (list) => { const l = sorted(list, 'country'); return { land: l.map((o) => o.country), price: l.map((o) => o.price) }; };
export const torn = (list) => ({ land: list.map((o) => o.country).sort(), price: list.map((o) => o.price).sort((a, b) => a - b) });
export function answer(file, { land = '', what = 'sum' }) { const at = file.land.map((l, i) => i).filter((i) => !land || file.land[i] === land), p = at.map((i) => file.price[i]); return { at, value: what === 'count' ? at.length : what === 'top' ? Math.max(...p) : p.reduce((a, b) => a + b, 0) }; }
