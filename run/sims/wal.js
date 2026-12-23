/* A small database with shelves on pages and a write-ahead log. Three places: the database's own memory, the memory of the operating system,
   the disk. When the power goes off, only the disk is left. Every move takes one box from one shelf to another, so the boxes must always add up. */
import { dice } from '../pen.js';

export class Store {
  constructor({ pages = [7, 3], log = true } = {}) {
    this.useLog = log; this.disk = [...pages]; this.mem = [...pages]; this.buf = []; this.os = []; this.log = []; this.next = 0; this.safe = 0; this.need = pages.map(() => 0); this.dirt = pages.map(() => false); this.hold = Infinity; this.tx = 0; this.up = true; this.total = pages.reduce((a, b) => a + b, 0);
  }                                                                                      // safe: so many lines have reached the disk; need[i]: page i may be saved when that many have; dirt[i]: it was touched since it was saved, even if the number is the old one again; hold: somebody still needs the log from this line on
  /* one box from shelf a to shelf b: two pages in memory change, and three lines are written: both new values, and the commit */
  move(a, b) { const tx = ++this.tx; this.set(a, this.mem[a] - 1, tx); this.set(b, this.mem[b] + 1, tx); if (this.useLog) this.buf.push({ n: this.next++, tx, commit: 1 }); this.need[a] = this.need[b] = this.next; return tx; }
  set(i, to, tx) { this.mem[i] = to; this.dirt[i] = true; if (this.useLog) this.buf.push({ n: this.next++, tx, page: i, to }); }
  /* write(): the operating system has the lines now. fsync: the disk has them, all or those before line n */
  write() { this.os.push(...this.buf); this.buf = []; }
  sync(n = Infinity) { const l = []; while (this.os.length && this.os[0].n < n) l.push(this.os.shift()); this.log.push(...l); if (l.length) this.safe = l.at(-1).n + 1; return l; }
  /* the rule: a page may only be saved when the lines of its last change are on the disk */
  may(i) { return !this.useLog || this.need[i] <= this.safe; }
  dirty(i) { return this.dirt[i]; }
  save(i) { if (!this.may(i)) return false; this.disk[i] = this.mem[i]; this.dirt[i] = false; return true; }
  /* the log before line n is not needed any more */
  cut(n) { this.log = this.log.filter((l) => l.n >= Math.min(n, this.hold)); }
  off() { this.up = false; this.mem = null; this.buf = []; this.os = []; }
  /* the restart: take the pages as they are, read the log from the front, and do again what has a commit line */
  plan() { const done = new Set(this.log.filter((l) => l.commit).map((l) => l.tx)); return this.log.map((l) => ({ ...l, redo: !l.commit && done.has(l.tx), drop: !done.has(l.tx) })); }
  wake() { this.up = true; this.mem = [...this.disk]; this.need = this.mem.map(() => 0); this.dirt = this.mem.map(() => false); this.next = this.safe; }
  redo(l) { if (l.redo) { this.mem[l.page] = l.to; this.dirt[l.page] = true; } }
  on() { const p = this.plan(); this.wake(); p.forEach((l) => this.redo(l)); return p; }
  sum(where = this.mem || this.disk) { return where.reduce((a, b) => a + b, 0); }
}

/* Many customers at once, in milliseconds. Each one moves a box, waits for "done", thinks for a moment and moves the next.
   together: one fsync takes every line that is there (group commit). early: "done" is said after write(), without waiting for the fsync.
   log = 0: no log, both pages are saved one after the other. every: a checkpoint after so many lines */
export class Shop {
  constructor(o = {}) {
    this.o = { clients: 40, fsync: 5, together: 1, early: 0, log: 1, every: 90, pages: 6, boxes: 20, think: 1, seed: 7, ...o }; this.r = dice(this.o.seed); this.ms = 0; this.s = new Store({ pages: Array.from({ length: this.o.pages }, () => this.o.boxes), log: !!this.o.log });
    this.who = Array.from({ length: this.o.clients }, (_, i) => ({ i, state: 'think', until: this.first(i) })); this.queue = []; this.sync = null; this.point = null; this.risk = new Map(); this.open = new Map(); this.should = [...this.s.disk]; this.done = 0; this.per = []; this.cuts = 0; this.mark = 0;
  }                                                                                      // risk: moves that somebody believes in, but the disk does not have; open: moves whose lines are on their way; should: the shelves after all moves that are safe
  /* half of them begin at once, the others a moment later, while the first fsync is running */
  first(i) { return i % 2 ? (.3 + this.r()) * this.o.think : 0; }
  step(dt) {
    const { o } = this, end = this.ms + dt; let guard = 0; if (!this.s.up) return this; while (guard++ < 20000) {
      let at = end; for (const c of this.who) if (c.state === 'think') at = Math.min(at, c.until); if (this.sync) at = Math.min(at, this.sync.until); if (this.point) at = Math.min(at, this.point.until); this.ms = Math.max(this.ms, at); let more = false;
      for (const c of this.who) if (c.state === 'think' && c.until <= this.ms) { this.begin(c); more = true; } if (this.sync && this.sync.until <= this.ms) { this.finish(); more = true; } if (!this.sync && this.queue.length) { this.start(); more = true; }
      if (this.point && this.point.until <= this.ms) { this.check(); more = true; } if (!this.point && o.log && this.s.safe - this.mark >= o.every) { this.point = { at: this.s.safe, i: 0, until: this.ms + o.fsync }; more = true; } if (!more && this.ms >= end) break;
    } return this;
  }
  begin(c) { const { o, s, r } = this; c.state = 'wait'; let a = Math.floor(r() * o.pages), b = (a + 1 + Math.floor(r() * (o.pages - 1))) % o.pages; if (s.mem[a] < s.mem[b] - 6 || s.mem[a] < 2) [a, b] = [b, a]; c.job = [a, b]; if (o.log) { c.tx = s.move(a, b); c.last = s.next; s.write(); this.open.set(c.tx, c.job); if (o.early) this.tell(c); } this.queue.push(c); }
  start() {
    const { o, s } = this, all = o.log && (o.together || o.early), who = this.queue.splice(0, all ? this.queue.length : 1), q = { who, from: this.ms, until: this.ms + o.fsync }; if (o.log) q.upto = all ? s.next : who[0].last; else { who[0].tx = s.move(...who[0].job); q.pages = [...who[0].job]; } this.sync = q;
  }
  finish() {
    const { o, s } = this, q = this.sync; this.sync = null; if (!o.log) { s.save(q.pages.shift()); if (q.pages.length) { this.sync = { ...q, from: this.ms, until: this.ms + o.fsync }; return; } const [a, b] = q.who[0].job; this.should[a]--; this.should[b]++; } else this.flushed(s.sync(q.upto));
    this.per.push(q.who.length); if (this.per.length > 30) this.per.shift(); if (!o.early) q.who.forEach((c) => this.tell(c));
  }
  flushed(lines) { for (const l of lines) if (l.commit) { this.risk.delete(l.tx); const [a, b] = this.open.get(l.tx); this.open.delete(l.tx); this.should[a]--; this.should[b]++; } this.fell = lines; this.fellAt = this.ms; }
  tell(c) { c.state = 'think'; c.said = this.ms; c.until = this.ms + (.5 + this.r()) * this.o.think; this.done++; if (this.open.has(c.tx)) this.risk.set(c.tx, c.i); }
  /* a checkpoint: save the pages one after the other, and before each of them the lines it needs. When all are saved, the log from before its START can go */
  check() { const p = this.point, s = this.s; while (p.i < s.mem.length && !s.dirty(p.i)) p.i++; if (p.i < s.mem.length) { if (!s.may(p.i)) this.flushed(s.sync()); s.save(p.i); this.saved = { i: p.i, at: this.ms }; p.i++; p.until = this.ms + this.o.fsync; return; } s.cut(p.at); this.mark = p.at; this.cuts++; this.point = null; }
  /* the power goes off now. Who believes in a move that the disk does not have? */
  off() { const { s } = this; s.off(); this.sync = null; this.point = null; this.queue = []; this.crash = { at: this.ms, lost: [...this.risk.values()], plan: s.plan() }; this.risk = new Map(); this.open = new Map(); return this.crash; }
  /* and everybody starts again */
  again() { const s = this.s, c = this.crash; c.boxes = s.sum(); c.missing = c.boxes - s.total; for (const q of this.who) { q.state = 'think'; q.until = this.ms + this.first(q.i); } this.should = [...s.mem]; s.total = c.boxes; return c; }
  on() { this.s.on(); return this.again(); }
  get rate() { return this.ms ? this.done / this.ms * 1000 : 0; }
  get share() { return this.per.length ? this.per.reduce((a, b) => a + b, 0) / this.per.length : 0; }
}

/* The mission: four pages, a checkpoint that saves them in turn, and one move that comes after `when` of them are saved.
   cut = 'end': when the last page is saved, all of the log up to then is thrown away. 'start': only what is older than the checkpoint. */
export function checkpoint({ pair = 0, when = 0, cut = 'end' }) {
  const s = new Store({ pages: [7, 3, 6, 4] }), put = (a, b) => { s.move(a, b); s.write(); s.sync(); }; put(0, 1); put(2, 3); const at = s.safe, late = () => put(pair, pair + 1), log = [];
  for (let i = 0; i < 4; i++) { if (when === i) late(); s.save(i); log.push([...s.disk]); } s.cut(cut === 'end' ? s.safe : at); if (when === 4) late(); const want = [...s.mem]; s.off(); s.on(); return { want, got: [...s.mem], sum: s.sum(), total: s.total, lines: s.log.length };
}
