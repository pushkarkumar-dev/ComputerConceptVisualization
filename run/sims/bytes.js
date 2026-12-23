/* How often is a byte really written? Three machines that count: a large LSM tree in files, the pages of a B-tree, a flash disk.
   Everything is counted in units of what the user wrote, so a bill of 26 means: 26 bytes on disk for one byte of the user. */
import { dice } from '../pen.js';

/* ---------- a large LSM tree. Keys are numbers, every file holds o.file of them ----------
   level: as LevelDB and RocksDB do it. All of level 0 is merged with all of level 1. Below that, one file goes down and is merged with the
          files whose keys it overlaps. The sizes are set from the bottom: the last level holds the data, each one above is o.step times smaller.
   pile:  tiered. A level collects o.step runs, then all of them become one run of the next level. The last level merges its runs with each other. */
function join(lists) { let a = lists[0] || []; for (let q = 1; q < lists.length; q++) { const b = lists[q], c = []; let i = 0, j = 0; while (i < a.length || j < b.length) { const x = i < a.length ? a[i] : Infinity, y = j < b.length ? b[j] : Infinity; if (x < y) { c.push(x); i++; } else if (y < x) { c.push(y); j++; } else { c.push(x); i++; j++; } } a = c; } return a; }
/* the first file of a run that ends at key k or later */
function find(L, k) { let a = 0, b = L.length; while (a < b) { const m = (a + b) >> 1; if (L[m].k.at(-1) < k) a = m + 1; else b = m; } return a; }
export class Tree {
  constructor(o = {}) {
    this.o = { data: 400, step: 10, first: 4, file: 12, style: 'level', seed: 5, zero: 0, ...o }; const { data, step, first, file, style } = this.o; this.keys = data * file; this.r = dice(this.o.seed); this.ids = 0; this.zero = Array.from({ length: this.o.zero }, () => this.file(this.some(file))); this.reset();
    if (style === 'level') { const l = [data]; while (l[0] > first * 1.01) l.unshift(l[0] / step); this.want = l; this.levels = l.map((w, i) => (i === l.length - 1 ? this.all() : this.cut(this.some(Math.round(w * file))))); this.at = l.map(() => 0); this.n = this.levels.map((L) => this.count(L)); }
    else { const l = [first]; while (l.at(-1) * step < data * .9) l.push(l.at(-1) * step); this.want = l; this.levels = l.map((w, i) => { const last = i === l.length - 1, n = Math.floor(this.r() * (step - 1)), runs = Array.from({ length: last ? Math.max(0, n - 1) : n }, () => this.cut(this.some(this.size(w)))); if (last) runs.push(this.all()); return runs; }); }
  }
  file(k) { return { id: ++this.ids, k, hot: 1 }; }
  cut(keys) { const F = this.o.file, n = Math.max(1, Math.round(keys.length / F)), l = []; for (let i = 0; i < n; i++) l.push(this.file(keys.slice(Math.round(i * keys.length / n), Math.round((i + 1) * keys.length / n)))); return l; }
  all() { const F = this.o.file; return Array.from({ length: this.o.data }, (_, i) => this.file(Array.from({ length: F }, (_, j) => i * F + j))); }
  some(n) { const s = new Set(); n = Math.min(n, this.keys); while (s.size < n) s.add(Math.floor(this.r() * this.keys)); return [...s].sort((a, b) => a - b); }
  /* how many different keys there are in that many files of random ones */
  size(files) { return Math.max(1, Math.round(this.keys * (1 - Math.exp(-files / this.o.data)))); }
  reset() { this.bill = { you: 0, log: 0, flush: 0, level: [] }; }
  count(l) { let n = 0; for (const f of l) n += f.k.length; return n / this.o.file; }
  /* what happens next, before it happens: { kind: 'flush' or 'merge', from, to, up: files that go down, near: files that have to be written again } */
  plan() {
    const { o } = this, last = this.levels.length - 1; for (let n = last; n >= 0; n--) if (o.style === 'level' ? n < last && this.n[n] > this.want[n] + .99 : this.levels[n].length >= o.step) return o.style === 'level' ? this.over(n) : { kind: 'merge', n, from: n + 1, to: n === last ? n + 1 : n + 2, up: this.levels[n].flat(), near: [] };
    if (this.zero.length >= o.first) return { kind: 'merge', n: -1, from: 0, to: 1, up: [...this.zero], near: o.style === 'level' ? [...this.levels[0]] : [] }; return { kind: 'flush', n: -2, from: -1, to: 0, up: [], near: [] };
  }
  /* one file goes down. The files of a level take turns, in the order of their keys */
  over(n) { const L = this.levels[n], D = this.levels[n + 1], q = find(L, this.at[n]), i = q < L.length ? q : 0, f = L[i], a = find(D, f.k[0]); let b = a; while (b < D.length && D[b].k[0] <= f.k.at(-1)) b++; return { kind: 'merge', n, i, a, from: n + 1, to: n + 2, up: [f], near: D.slice(a, b) }; }
  act(q) {
    const level = this.o.style === 'level', L = this.levels; if (q.kind === 'flush') { q.wrote = [this.file(this.some(this.o.file))]; this.zero.push(q.wrote[0]); this.bill.you++; this.bill.log++; this.bill.flush++; q.cost = 1; return q; }
    if (q.n < 0) { q.wrote = this.cut(join([...q.up.map((f) => f.k), q.near.flatMap((f) => f.k)])); this.zero = []; if (level) { L[0] = q.wrote; this.n[0] = this.count(q.wrote); } else L[0].unshift(q.wrote); }
    else if (level) { const f = q.up[0]; this.at[q.n] = q.i === L[q.n].length - 1 ? 0 : f.k.at(-1) + 1; q.wrote = this.cut(join([f.k, q.near.flatMap((d) => d.k)])); L[q.n].splice(q.i, 1); L[q.n + 1].splice(q.a, q.near.length, ...q.wrote); this.n[q.n] -= f.k.length / this.o.file; this.n[q.n + 1] += this.count(q.wrote) - this.count(q.near); }
    else { q.wrote = this.cut(join(L[q.n].map((r) => r.flatMap((f) => f.k)))); L[q.n] = []; L[q.to - 1].unshift(q.wrote); }
    q.cost = this.count(q.wrote); this.bill.level[q.to - 1] = (this.bill.level[q.to - 1] || 0) + q.cost; return q;
  }
  next() { return this.act(this.plan()); }
  run(files) { const to = this.bill.you + files; while (this.bill.you < to) this.next(); return this; }
  /* bytes on disk for one byte of the user: [log, out of memory, level 1, level 2, …] */
  get parts() { const { you, log, flush, level } = this.bill, n = Math.max(1, you); return [log / n, flush / n, ...this.levels.map((_, i) => (level[i] || 0) / n)]; }
  get total() { return this.parts.reduce((a, b) => a + b, 0); }
  /* sorted runs that a read may have to look into, and how much room the tree takes for one byte of data */
  get runs() { return this.zero.length + (this.o.style === 'level' ? this.levels.length : this.levels.reduce((a, l) => a + l.length, 0)); }
  get room() { return (this.zero.length + (this.o.style === 'level' ? this.levels : this.levels.flat()).reduce((a, l) => a + this.count(l), 0)) / this.o.data; }
}
/* the average over a long time: warm up, then count. Runs and room are averages too */
const known = new Map();
export function measure(o = {}, files = 0, warm = 0) {
  const key = JSON.stringify([o, files, warm]); if (known.has(key)) return known.get(key); const t = new Tree(o), pile = t.o.style === 'pile', D = t.o.data; t.run(warm || Math.min(900, D * (pile ? 1.2 : .5))); t.reset(); let runs = 0, room = 0; const n = files || Math.round(Math.min(1600, D * (pile ? 3 : 1.2))); for (let i = 0; i < n; i++) { t.run(1); runs += t.runs; room += t.room; }
  const r = { parts: t.parts, total: t.total, runs: runs / n, room: room / n, levels: t.levels.length, want: t.want }; known.set(key, r); return r;
}
/* The sum in RocksDB's tuning guide, with the log: every byte once in the log and once out of memory, twice into level 1 because it is as
   large as level 0, and about step times into every level below: 1 + 1 + 2 + 10 + 10 + 10 */
export const guide = (step, levels) => 2 + 2 + step * (levels - 1);

/* ---------- a B-tree: rows are changed at random places, then every page that has changed is saved ----------
   changes: how many rows change before the pages are saved. page: bytes on disk for one byte of the user, share: how many changes a saved page holds */
export function pages({ data, page = 8192, row = 100, changes = 100000, seed = 0 }) {
  const P = Math.max(1, data / page); let n = P > 1 ? P * (1 - Math.exp(changes * Math.log1p(-1 / P))) : 1;                     // so many different pages are hit, on average
  if (seed) { const r = dice(seed), hit = new Set(); for (let i = 0; i < changes; i++) hit.add(Math.floor(r() * P)); n = hit.size; } return { page: n * page / (changes * row), share: changes / n, pages: n };
}

/* ---------- a flash disk: a page can be written once, and only a whole block can be erased ----------
   spare: how much more room there is than the user sees. The disk collects from the block with the least left to save. */
export class Flash {
  constructor({ blocks = 24, per = 16, spare = .25, seed = 9 } = {}) { this.per = per; this.blocks = Array.from({ length: blocks }, (_, i) => ({ i, p: [], n: 0 })); this.user = Math.floor(blocks * per / (1 + spare)); this.r = dice(seed); this.where = new Array(this.user).fill(null); this.free = this.blocks.slice(); this.open = this.free.shift(); this.you = 0; this.moved = 0; this.erased = 0; this.job = null; }
  put(l) { if (this.open.p.length >= this.per) this.open = this.free.shift(); const old = this.where[l]; if (old) { old.b.p[old.i] = null; old.b.n--; } const b = this.open; b.p.push(l); b.n++; this.where[l] = { b, i: b.p.length - 1 }; return { old, now: this.where[l] }; }
  /* before the last free block is used up, a block has to be emptied: what is still valid in it moves first */
  get need() { return !this.job && this.free.length < 2 && this.open.p.length >= this.per; }
  pick() { let b = null; for (const x of this.blocks) if (x !== this.open && x.p.length >= this.per && (!b || x.n < b.n)) b = x; this.job = { b, save: b.p.filter((l) => l !== null) }; return this.job; }
  /* one page: moved by the disk, or the whole block erased at the end */
  clean() { const j = this.job; if (j.save.length) { this.moved++; return this.put(j.save.shift()); } j.b.p = []; j.b.n = 0; this.erased++; this.free.push(j.b); this.job = null; return null; }
  write(l = Math.floor(this.r() * this.user)) { while (this.need || this.job) { if (!this.job) this.pick(); this.clean(); } this.you++; return this.put(l); }
  fill() { for (let l = 0; l < this.user; l++) this.write(l); return this; }
  run(n) { for (let i = 0; i < n; i++) this.write(); return this; }
  reset() { this.you = 0; this.moved = 0; this.erased = 0; return this; }
  get total() { return this.you ? (this.you + this.moved) / this.you : 1; }
}
/* the formula for random writes, Stoica and Ailamaki, VLDB 2013: p is the part of a block that still has to be saved, p = e^(-(1 + spare)(1 - p)) */
export function flashFormula(spare) { let p = .5; for (let i = 0; i < 4000; i++) p = Math.exp(-(1 + spare) * (1 - p)); return 1 / (1 - p); }
