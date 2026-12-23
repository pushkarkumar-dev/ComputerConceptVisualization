/* A small bank in a small database, with one switch for each letter of ACID.
   A: the changes of a transaction are a draft until the commit. Off: every change counts at once.
   C: the rule "no account below 0". Off: nobody checks.
   I: who has read an account keeps it until the end, others wait. Off: only writes wait for each other (read committed).
   D: "done" is said when the disk has the change. Off: it is said at once, and the disk gets it a moment later. */
import { dice } from '../pen.js';

export class Bank {
  constructor({ rows = { anna: 500, ben: 200 }, A = 1, C = 1, I = 1, D = 1 } = {}) { Object.assign(this, { A, C, I, D }); this.now = { ...rows }; this.disk = { ...rows }; this.open = new Map(); this.lock = {}; this.late = []; this.told = new Set(); this.start = this.sum(); }
  sum(rows = this.now) { return Object.values(rows).reduce((a, b) => a + b, 0); }
  begin(id) { const t = { id, draft: {}, seen: {}, made: [] }; this.open.set(id, t); return t; }
  /* what this transaction sees: its own draft, or what is committed */
  see(id, row) { const t = this.open.get(id); return row in t.draft ? t.draft[row] : this.now[row]; }
  busy(id, row) { return this.lock[row] !== undefined && this.lock[row] !== id; }
  /* gives back { wait: 1 } when somebody else has the row */
  read(id, row, { keep = this.I } = {}) { const t = this.open.get(id); if (keep) { if (this.busy(id, row)) return { wait: this.lock[row] }; this.lock[row] = id; } t.seen[row] = this.see(id, row); return { value: t.seen[row] }; }
  write(id, row, value) {
    const t = this.open.get(id); if (this.busy(id, row)) return { wait: this.lock[row] }; if (this.C && value < 0) { this.undo(id); return { no: 'below 0' }; }
    if (!this.A) { t.made.push(row); this.save(id, { [row]: value }); return { value }; } this.lock[row] = id; t.draft[row] = value; return { value };
  }
  free(id) { for (const r in this.lock) if (this.lock[r] === id) delete this.lock[r]; }
  /* all drafts count now, together */
  commit(id) { const t = this.open.get(id); if (Object.keys(t.draft).length) this.save(id, t.draft); this.free(id); this.open.delete(id); if (!this.D) this.told.add(id); return t; }
  undo(id) { this.free(id); this.open.delete(id); }
  save(id, set) { Object.assign(this.now, set); this.late.push({ id, set: { ...set } }); }
  /* the disk has it. With D, "done" is said now */
  flush() { for (const l of this.late) { Object.assign(this.disk, l.set); if (this.D && !this.open.has(l.id)) this.told.add(l.id); } this.late = []; }
  /* the computer stops: only the disk is left. Who has read "done" for something that is gone? */
  crash() { const gone = [...new Set(this.late.map((l) => l.id))].filter((id) => this.told.has(id)); this.now = null; this.open.clear(); this.lock = {}; this.late = []; return gone; }
  wake() { this.now = { ...this.disk }; }
}

/* The programs. Each of them is a list of steps; run(bank, id, step) does one of them */
export const PAY = (from, to, n, m = n, first = 'take') => { const take = { row: from, by: -n }, give = { row: to, by: m }; return { from, to, n, m, steps: first === 'take' ? ['begin', take, give, 'commit'] : ['begin', give, take, 'commit'] }; };
export function pay(b, id, p, i) { const s = p.steps[i]; if (s === 'begin') { b.begin(id); return {}; } if (s === 'commit') { b.commit(id); return { done: 1 }; } const r = b.read(id, s.row); if (r.wait !== undefined) return r; return b.write(id, s.row, r.value + s.by); }

/* Two people take money out of one account. Their program reads the balance, compares, writes the new balance, commits and pays.
   gap: so many steps after the first one the second one begins. way: read (read committed), lock (SELECT FOR UPDATE), one (one statement with the check in it), serial (serializable: an error, and once more) */
export function two({ gap = 0, way = 'read', have = 100, want = 80 } = {}) {
  const b = new Bank({ rows: { both: have }, I: 0 }), who = [0, 1].map((id) => ({ id, i: 0, wait: 0, paid: 0, log: [], from: id * gap })), log = []; let clock = 0;
  const step = (w) => {
    const t = clock, say = (what, o = {}) => { const e = { id: w.id, at: t, what, i: w.i, ...o }; w.log.push(e); log.push(e); return e; };
    if (w.i === 0) { if (!b.open.has(w.id)) b.begin(w.id); if (way === 'one') { if (b.busy(w.id, 'both')) { if (!w.wait) say('wait'); w.wait = 1; return; } w.wait = 0; const v = b.now.both; if (v < want) { say('no', { value: v }); b.undo(w.id); w.i = 9; return; } b.write(w.id, 'both', v - want); say('one', { value: v - want }); w.i = 3; return; }
      const r = b.read(w.id, 'both', { keep: way === 'lock' }); if (r.wait !== undefined) { if (!w.wait) say('wait'); w.wait = 1; return; } w.wait = 0; w.saw = r.value; say('read', { value: r.value }); w.i = 1; return; }
    if (w.i === 1) { const ok = w.saw >= want; say(ok ? 'yes' : 'no', { value: w.saw }); if (!ok) { b.undo(w.id); w.i = 9; } else w.i = 2; return; }
    if (w.i === 2) { if (b.busy(w.id, 'both')) { if (!w.wait) say('wait'); w.wait = 1; return; } w.wait = 0; if (way === 'serial' && b.now.both !== w.saw) { say('again'); b.undo(w.id); w.i = 0; w.tries = (w.tries || 0) + 1; return; } b.write(w.id, 'both', w.saw - want); say('write', { value: w.saw - want }); w.i = 3; return; }
    if (w.i === 3) { b.commit(w.id); b.flush(); w.paid = want; say('commit', { value: b.now.both }); w.i = 9; }
  };
  for (; clock < 40 && who.some((w) => w.i < 9); clock++) for (const w of who) if (clock >= w.from && w.i < 9) step(w);
  return { left: b.now.both, paid: who.map((w) => w.paid), log, sum: b.now.both + who[0].paid + who[1].paid, have };
}

/* A busy bank: so many transfers at once, in both directions, and now and then a crash. Every loss is booked under the letter that would have stopped it */
export class Day {
  constructor(o = {}) { this.o = { A: 1, C: 1, I: 1, D: 1, many: 4, most: 120, pace: .42, flush: 2.4, seed: 5, ...o }; this.r = dice(this.o.seed); this.b = new Bank({ ...this.o, rows: { anna: 400, ben: 300 } }); this.t = 0; this.next = 1; this.jobs = []; this.loss = { A: 0, I: 0, D: 0, C: 0 }; this.count = 0; this.refused = 0; this.keep = { A: 0, I: 0 }; this.books = []; this.after = this.o.flush; this.news = []; for (let i = 0; i < this.o.many; i++) this.hire(i * .23); }
  hire(wait = 0) { const r = this.r, up = r() < .5, n = 10 * (1 + Math.floor(r() * this.o.most / 10)); this.jobs.push({ id: this.next++, p: PAY(up ? 'anna' : 'ben', up ? 'ben' : 'anna', n), i: 0, at: this.t + wait + .15 + r() * .5, state: 'new' }); }
  step(dt) {
    this.t += dt; this.news = []; const b = this.b; if (!b.now) return this; for (const j of this.jobs) if (j.at <= this.t && j.state !== 'over') this.work(j); if ((this.after -= dt) <= 0) this.write();
    for (const j of [...this.jobs]) if (j.state === 'over' && this.t > j.end) { this.jobs.splice(this.jobs.indexOf(j), 1); this.hire(); } return this;
  }
  pause() { return this.o.pace * (.7 + this.r() * .6); }
  work(j) {
    const b = this.b, s = j.p.steps[j.i]; if (s === 'begin') { b.begin(j.id); j.i++; j.state = 'work'; j.at = this.t + this.pause() * .4; return; }
    if (s === 'commit') { b.commit(j.id); this.count++; j.state = 'over'; j.end = this.t + .7; j.done = b.told.has(j.id); j.sure = !b.late.some((l) => l.id === j.id); if (b.D) this.write(); j.done = b.told.has(j.id); this.news.push({ what: 'done', j }); return; }
    /* two parts: first the program reads, then it writes what it has worked out. In between somebody else may write */
    if (j.saw === undefined) { if (this.o.I && !j.held) { for (const row of ['anna', 'ben']) { if (b.busy(j.id, row)) { j.state = 'wait'; j.at = this.t + .05; return; } } b.lock.anna = b.lock.ben = j.id; j.held = 1; } j.state = 'work'; j.saw = b.read(j.id, s.row).value; j.at = this.t + this.pause(); this.news.push({ what: 'read', j, row: s.row }); return; }
    if (b.busy(j.id, s.row)) { j.state = 'wait'; j.at = this.t + .05; this.knot(j, s.row); return; } j.state = 'work'; const was = b.see(j.id, s.row), r = b.write(j.id, s.row, j.saw + s.by); if (r.no) { j.state = 'over'; j.no = 1; j.end = this.t + .9; this.refused++; this.news.push({ what: 'no', j }); return; }
    const off = j.saw - was; j.off = (j.off || 0) + off; j.saw = undefined; if (b.A) { if (j.i === 2) this.books.push({ id: j.id, I: j.off, A: 0 }); } else this.books.push({ id: j.id, I: off, A: s.by }); this.news.push({ what: 'write', j, row: s.row, n: s.by }); j.i++; j.at = this.t + this.pause() * .6; if (b.D && !b.A) this.write();
  }
  /* two that wait for each other would wait for ever: the later one is taken back and starts again */
  knot(j, row) { const h = this.jobs.find((q) => q.id === this.b.lock[row]); if (!h || h.state !== 'wait') return; const want = h.p.steps[h.i]; if (this.b.lock[want.row] !== j.id) return; const v = h.id > j.id ? h : j; this.b.undo(v.id); Object.assign(v, { i: 0, saw: undefined, off: 0, held: 0, state: 'again', at: this.t + .5 + this.r() * .3 }); this.knots = (this.knots || 0) + 1; this.news.push({ what: 'again', j: v }); }
  /* the disk gets everything that is committed */
  write() { const b = this.b, ids = new Set(b.late.map((l) => l.id)); b.flush(); this.after = this.o.flush; for (const q of this.books) if (!q.safe && (ids.has(q.id) && (!b.A || !b.open.has(q.id)))) { q.safe = 1; this.keep.A += q.A; this.keep.I += q.I; } this.books = this.books.filter((q) => !q.safe); }
  get air() { return this.b.A ? 0 : this.jobs.filter((j) => j.i === 2 && j.state !== 'over').reduce((n, j) => n + j.p.n, 0); }
  low() { const v = Math.min(...Object.values(this.b.now || this.b.disk)); this.loss.C = Math.min(this.loss.C, v); return v; }
  crash() { const gone = this.b.crash(); this.loss.D += gone.length; this.gone = gone; this.half = this.b.A ? 0 : this.jobs.filter((j) => j.i === 2 && j.state !== 'over').length; this.books = []; for (const j of this.jobs) j.dead = 1; return gone; }
  wake() { this.b.wake(); this.loss.A = this.keep.A; this.loss.I = this.keep.I; this.jobs = []; for (let i = 0; i < this.o.many; i++) this.hire(i * .2); this.after = this.o.flush; }
  /* what the letters have cost so far. While it runs, money that is on its way is not lost */
  get cost() { const open = this.books.filter((q) => !this.b.A || !this.b.open.has(q.id)); return { A: this.keep.A + open.reduce((n, q) => n + q.A, 0) + this.air, I: this.keep.I + open.reduce((n, q) => n + q.I, 0), C: this.loss.C, D: this.loss.D }; }
}
