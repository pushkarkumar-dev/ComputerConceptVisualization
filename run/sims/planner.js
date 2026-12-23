/* A table in pages, indexes on it, and a planner that counts the pages of every way before it takes one. The indexes are real B+ trees
   (run/sims/btree.js). The model: rows lie in the order they came, an index entry takes a quarter of the room of a row, an index is built 90% full,
   and a page that is needed twice is read once. A query is { name: 'Mara', country: 'Norway', age: [30, 39] } with any of the three. */
import { BTree } from './btree.js';
import { dice } from '../pen.js';

export const LANDS = ['France', 'Germany', 'Italy', 'Malta', 'Norway', 'Spain'], REST = { France: 104, Spain: 57, Italy: 38, Norway: 24, Malta: 14 };
const A = 'Al Be Ca Da El Fa Ga Ha In Jo Ka La Ma Na Ol Pa Ro Sa Ti Ul Vi Yo'.split(' '), B = 'da bo ca do fi gan ko la li mo na no pe ra ri sa so ta to va vin zo'.split(' ');
const mix = (l, r) => { for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };

/* rows customers, per of them on a page. german: the share that lives in Germany, the other countries share the rest as before. lands: many countries instead of six */
export class Table {
  constructor({ rows = 475, per = 8, german = 238 / 475, seed = 795, lands = 0 } = {}) {
    const r = dice(seed), names = mix(A.flatMap((a) => B.map((b) => a + b)), r), rank = mix(Array.from({ length: rows }, (_, i) => i), r), g = Math.round(rows * german), left = rows - g, all = Object.values(REST).reduce((a, b) => a + b), ends = []; let sum = 0; for (const [n, k] of Object.entries(REST)) { sum += k; ends.push([n, g + Math.round(left * sum / all)]); }
    this.per = per; this.rows = Array.from({ length: rows }, (_, i) => ({ id: i + 1, name: names[i % names.length], age: 18 + Math.floor(r() * 60), country: lands ? `L${String(Math.floor(r() * lands)).padStart(3, '0')}` : rank[i] < g ? 'Germany' : ends.find(([, e]) => rank[i] < e)[0] }));
  }
  get pages() { return Math.ceil(this.rows.length / this.per); }
  page(r) { return Math.floor((r.id - 1) / this.per); }
  on(n) { return this.rows.slice(n * this.per, (n + 1) * this.per); }
}
const part = (v, c) => (c === 'age' ? String(v).padStart(2, '0') : c === 'id' ? String(v).padStart(4, '0') : v), range = (w) => Array.isArray(w) && w[0] !== w[1], first = (w) => (Array.isArray(w) ? w[0] : w);
export const fits = (r, q) => Object.entries(q).every(([c, w]) => (Array.isArray(w) ? r[c] >= w[0] && r[c] <= w[1] : r[c] === w));

export class Index {
  constructor(table, cols) { this.table = table; this.cols = cols; this.tree = new BTree(table.per * 4, { end: .9 }); this.row = new Map(); for (const r of [...table.rows].sort((a, b) => (this.key(a) < this.key(b) ? -1 : 1))) this.put(r); }
  /* id is the place of a row in the table. A new version of a row lies in a new place, but it keeps its number: no */
  key(r) { return `${this.cols.map((c) => part(c === 'id' ? r.no ?? r.id : r[c], c)).join(' ')} ${part(r.id, 'id')}`; }
  put(r) { const k = this.key(r); this.row.set(k, r); return this.tree.put(k); }
  get pages() { return this.tree.levels.flat().length; }
  /* the part of a query that narrows the search: equal values from the left, and after them at most one range */
  follow(q, from = {}) { let pre = '', used = 0; for (const c of this.cols) { const w = from[c] ?? q[c]; if (w === undefined) break; used++; if (range(w)) return { lo: pre + part(w[0], c), hi: `${pre}${part(w[1], c)} ~`, used }; pre += `${part(first(w), c)} `; } return used ? { lo: pre, hi: `${pre}~`, used } : null; }
  /* everything between two keys: the pages on the way, and the entries that fit the query as far as the index can tell */
  read(f, q) { const r = this.tree.range(f.lo, f.hi), known = Object.fromEntries(Object.entries(q).filter(([c]) => this.cols.includes(c))); return { pages: [...r.way.slice(0, -1), ...r.leaves], keys: r.keys, hits: r.keys.filter((k) => fits(this.row.get(k), known)) }; }
}

/* every way to answer a query. need: the columns that somebody wants to see. Gives back
   { how: 'table' | 'index' | 'only' | 'skip' | 'whole', ix, leaves: pages of the index, seen: entries that were read, hits: entries that fit, tabs: pages of the table, cost } */
export function ways(table, indexes, q, need = ['name', 'country', 'age']) {
  const out = [{ how: 'table', ix: -1, leaves: [], seen: [], hits: [], tabs: Array.from({ length: table.pages }, (_, i) => i), cost: table.pages }];
  indexes.forEach((ix, i) => {
    const f = ix.follow(q), only = [...need, ...Object.keys(q)].every((c) => ix.cols.includes(c)), add = (how, parts) => { const leaves = [...new Set(parts.flatMap((p) => p.pages))], hits = parts.flatMap((p) => p.hits), tabs = only ? [] : [...new Set(hits.map((k) => table.page(ix.row.get(k))))]; out.push({ how: only && how === 'index' ? 'only' : how, only, ix: i, leaves, seen: parts.flatMap((p) => p.keys), hits, tabs, cost: leaves.length + tabs.length }); };
    if (f) { add('index', [ix.read(f, q)]); return; }
    if (ix.cols.length > 1 && q[ix.cols[1]] !== undefined) { const c = ix.cols[0], all = [...new Set([...ix.row.values()].map((r) => r[c]))].sort((a, b) => (part(a, c) < part(b, c) ? -1 : 1)); add('skip', all.map((v) => ix.read(ix.follow(q, { [c]: v }), q))); }
    if (only) add('whole', [ix.read({ lo: '', hi: '~' }, q)]);
  });
  return out;
}
export const plan = (table, indexes, q, need) => ways(table, indexes, q, need).reduce((a, b) => (b.cost < a.cost ? b : a));
/* rows that match, thrown at random on pages: which part of the pages has at least one of them? */
export const spread = (share, per) => 1 - (1 - share) ** per;
