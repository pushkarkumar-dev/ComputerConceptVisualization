/* A database, the log it writes, and things that have to follow it: search, cache, report. Without a picture, runs in Node too.
   There are two ways to tell them about a change. Either the application writes to all of them itself, or a reader follows the log. */
import { dice } from '../pen.js';

export const GOODS = ['lamp', 'chair', 'desk', 'sofa'], PRICES = [30, 50, 70, 90];

/* a change goes to the end of the log, and then into the table. Every entry has a number */
export class Base {
  constructor(rows = PRICES) { this.rows = [...rows]; this.log = []; this.count = 0; this.dead = false; }
  write(i, val) { if (this.dead) return null; const e = { n: ++this.count, i, val }; this.log.push(e); this.rows[i] = val; return e; }
  after(n) { return this.log.find((e) => e.n > n) || null; }
  /* throws away what nobody needs any more: everything up to number n */
  trim(n) { this.log = this.log.filter((e) => e.n > n); }
}
/* search and cache keep the newest price of every row. The report adds one for every change that it gets.
   careful: it remembers the number of the last change it has seen, and skips what is not newer */
export class Follower {
  constructor(kind = 'set', careful = false, rows = PRICES) { this.kind = kind; this.careful = careful; this.rows = [...rows]; this.sum = 0; this.last = 0; this.twice = 0; this.skipped = 0; }
  take(e) {
    const old = e.n !== undefined && e.n <= this.last; if (old && this.careful) { this.skipped++; return false; } if (old) this.twice++;
    if (e.n !== undefined) this.last = Math.max(this.last, e.n); if (this.kind === 'sum') this.sum++; else this.rows[e.i] = e.val; return true;
  }
  wrong(base) { return this.kind === 'sum' ? Math.abs(this.sum - base.count) : this.rows.filter((v, i) => v !== base.rows[i]).length; }
}
/* the reader sends one change after the other, and notes its place only after every few of them. When it starts again, it goes on from its note */
export class Reader {
  constructor(every = 4) { this.every = every; this.at = 0; this.note = 0; this.on = true; }
  next(base) { if (!this.on) return null; const e = base.after(this.at); if (!e) return null; this.at = e.n; return e; }
  jot(base) { if (this.at - this.note < this.every) return false; this.note = this.at; base?.trim(this.note); return true; }
  stop() { this.on = false; } start() { this.on = true; this.at = this.note; }
}

/* two writers, each writes to the database first and then to the search. All the orders in which these four writes can happen */
export function mixes(a = 45, b = 50) {
  const all = []; const go = (A, B, list, db, se) => { if (A === 2 && B === 2) { all.push({ list, db, se }); return; } if (A < 2) go(A + 1, B, [...list, 'A' + (A ? 's' : 'd')], A ? db : a, A ? a : se); if (B < 2) go(A, B + 1, [...list, 'B' + (B ? 's' : 'd')], B ? db : b, B ? b : se); };
  go(0, 0, [], null, null); return all;
}

/* a new search index. The table is copied row by row: row i is read in second i + 2.5, and in second 5.9 the copy is ready.
   One price changes in second `at`. first: the reader notes its place in the log before the copy. Otherwise it reads from the moment when the copy is ready */
export const COPY = { from: 2, row: (i) => 2.5 + i, done: 5.9 };
export function copyTable({ row, at, val = 40 }, first = false) {
  const base = new Base(), copy = new Follower('set'); copy.rows = [null, null, null, null]; let place = null, done = false, twice = 0;
  const plan = [[COPY.from, () => { if (first) place = base.count; }], ...GOODS.map((_, i) => [COPY.row(i), () => { copy.rows[i] = base.rows[i]; }]), [COPY.done, () => { if (!first) place = base.count; done = true; }], [at, () => base.write(row, val)]].sort((a, b) => a[0] - b[0]);
  for (const [, f] of plan) f(); if (!done) throw new Error('the copy was never ready');
  for (const e of base.log) if (e.n > place) { if (copy.rows[e.i] === e.val) twice++; copy.take(e); }
  return { rows: copy.rows, base: base.rows, wrong: copy.wrong(base), lost: base.log.filter((e) => e.n <= place && copy.rows[e.i] !== e.val).length, where: at < COPY.row(row) ? 'copy' : at < COPY.done ? 'between' : 'log', twice };
}

/* a long random run, for the tests. how 'log': a reader that crashes; how 'both': two applications that write everywhere themselves, and that stop in between */
export function storm(seed, { how = 'log', writes = 60, crash = .08, every = 4, careful = false } = {}) {
  const r = dice(seed), base = new Base(), all = [new Follower('set'), new Follower('set'), new Follower('sum', careful)], rd = new Reader(every); let left = writes, crashes = 0; const todo = [[], []];
  if (how === 'both') {
    while (left || todo.some((q) => q.length)) {
      const k = r() < .5 ? 0 : 1, q = todo[k]; if (!q.length) { if (!left) { if (!todo[1 - k].length) break; continue; } left--; const i = Math.floor(r() * 4), val = 10 + Math.floor(r() * 89); q.push(() => base.write(i, val), ...all.map((f) => () => f.take({ i, val }))); }
      q.shift()(); if (q.length && r() < crash) { q.length = 0; crashes++; }
    }
  } else {
    while (left || base.after(rd.at)) { if (left && r() < .5) { left--; base.write(Math.floor(r() * 4), 10 + Math.floor(r() * 89)); } else { const e = rd.next(base); if (e) { all.forEach((f) => f.take(e)); rd.jot(base); } } if (r() < crash) { rd.stop(); rd.start(); crashes++; } }
  }
  return { base, all, crashes, wrong: all.map((f) => f.wrong(base)), twice: all[2].twice, skipped: all[2].skipped, kept: base.log.length };
}
