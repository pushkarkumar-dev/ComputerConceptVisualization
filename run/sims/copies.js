/* One leader with a log, and copies at a distance. Time is in milliseconds, and only the way costs time.
   A write goes to the leader, the leader sends what is new to every copy, one batch at a time, and the copy answers with how much it has.
   need: how many copies must have answered before the client hears "saved". patience: after so long the leader goes on alone. */
export class Copies {
  constructor({ need = 0, away = [45], home = [], client = .5, patience = Infinity } = {}) {
    Object.assign(this, { t: 0, need, client, patience, up: true, alone: false, log: [], told: [], air: [], events: [], sent: 0, leader: -1, darkAt: null });
    this.copies = away.map((ms, i) => ({ i, ms, home: home.includes(i), up: true, has: 0, sure: 0, busy: false }));      // has: on its disk. sure: what the leader knows of it
  }
  note(kind, o = {}) { this.events.push({ kind, t: this.t, ...o }); }
  post(kind, ms, o) { this.air.push({ kind, at: this.t, ms, ...o }); }

  /* a client sends a write. It hears "saved", or it never hears anything */
  write() { const n = ++this.sent; this.post('write', this.client, { n }); return n; }
  ship(c) { if (!this.up || c.busy || c.sure >= this.log.length) return; c.busy = true; this.post('batch', c.ms, { to: c.i, lo: c.sure + 1, hi: this.log.length }); }
  enough(n) { return this.alone || this.copies.filter((c) => c.sure >= n).length >= this.need; }
  confirm() { if (!this.up) return; for (const e of this.log) if (e.ok === null && this.enough(e.n)) { e.ok = this.t; this.post('saved', this.client, { n: e.n }); } }
  land(m) {
    if (m.kind === 'write') { if (!this.up) return; this.log.push({ n: this.log.length + 1, id: m.n, sentAt: m.at, at: this.t, ok: null, told: null }); this.note('write', { n: this.log.length }); if (this.patience < Infinity) this.post('timer', this.patience, { n: this.log.length }); this.confirm(); }
    if (m.kind === 'batch') { const c = this.copies[m.to]; if (!c.up || m.lo > c.has + 1) return; c.has = Math.max(c.has, m.hi); this.note('copy', { i: c.i, n: c.has }); this.post('ack', c.ms, { from: c.i, hi: c.has }); }
    if (m.kind === 'ack') { const c = this.copies[m.from]; if (!this.up || !c.up) return; c.sure = Math.max(c.sure, m.hi); c.busy = false; if (this.alone && c.sure === this.log.length) { this.alone = false; this.note('together'); } this.confirm(); }
    if (m.kind === 'saved') { const e = this.log[m.n - 1]; e.told = this.t; this.told.push({ n: m.n, wait: this.t - e.sentAt }); this.note('saved', { n: m.n }); }
    if (m.kind === 'timer' && this.up && !this.alone && this.log[m.n - 1].ok === null) { this.alone = true; this.note('alone'); this.confirm(); }
  }
  run(ms) {
    const end = this.t + ms, due = () => this.air.reduce((a, b) => (!a || b.at + b.ms < a.at + a.ms - 1e-9 ? b : a), null);
    for (;;) {
      let m = due(); if (!m || m.at + m.ms > this.t + 1e-9) { this.copies.forEach((c) => this.ship(c)); m = due(); }      // everything of this instant is in: send what is new
      if (!m || m.at + m.ms > end + 1e-9) break; this.t = Math.max(this.t, m.at + m.ms); this.air.splice(this.air.indexOf(m), 1); this.land(m);
    }
    this.t = end;
  }

  /* what has left still arrives, what waits on the leader does not */
  crash() { if (!this.up) return; this.up = false; this.darkAt = this.t; this.note('crash'); }
  dark() { this.copies.filter((c) => c.home).forEach((c) => { c.up = false; }); this.crash(); }
  stop(i) { this.copies[i].up = false; this.note('stop', { i }); }
  start(i) { const c = this.copies[i]; if (c.up) return; c.up = true; this.note('start', { i }); this.air = this.air.filter((m) => m.to !== i && m.from !== i); c.busy = true; this.post('ack', c.ms, { from: i, hi: c.has }); }
  /* the copy that has most takes over */
  heir() { return this.copies.filter((c) => c.up).reduce((a, b) => (!a || b.has > a.has ? b : a), null); }
  promote() { const c = this.heir(); if (!c || this.up) return null; this.leader = c.i; this.note('lead', { i: c.i }); return c; }

  waiting() { return this.log.filter((e) => e.told === null).length; }
  /* confirmed writes that would be gone if the leader (or its whole city) went dark now */
  risk(city = true) { const has = Math.max(0, ...this.copies.filter((c) => c.up && !(city && c.home)).map((c) => Math.max(c.has, ...this.air.filter((m) => m.kind === 'batch' && m.to === c.i).map((m) => m.hi)))); return this.log.filter((e) => e.ok !== null && e.n > has).length; }
  lost() { if (this.up) return []; const c = this.leader >= 0 ? this.copies[this.leader] : this.heir(), has = c ? c.has : 0; return this.log.filter((e) => e.told !== null && e.n > has).map((e) => e.n); }
  mean(k = 12) { const l = this.told.slice(-k); return l.length ? l.reduce((a, b) => a + b.wait, 0) / l.length : 0; }
}

/* one write on its own: how long does its client wait? */
export const waitOf = (o) => { const s = new Copies(o); s.write(); s.run(5000); return s.told[0]?.wait ?? Infinity; };
