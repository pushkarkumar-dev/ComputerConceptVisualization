/* One popular value, a cache with a time limit, and a database that gets slower the more it has to do at once. Seconds everywhere.
     rate   requests a second, all for the same value, independent of each other
     work   how long one query takes when the database has time for it
     room   how many queries the database runs at full speed. When there are more, they share it: each gets room / running of its speed
     ttl    how long a copy may be used
     cure   none   who finds nothing asks the database
            lock   one asks, the others wait for its answer. The lock opens by itself after `limit`
            old    one asks, the others get the old copy. When there is no old copy they wait, as with a lock
            each   everybody gets the old copy, and everybody who gets it fetches a new one
            die    near the end every request throws a die, and who wins fetches early: XFetch, Vattani, Chierichetti and Lowenstein, 2015
   The same seed gives the same run, in the page and in the checker. */
import { dice } from '../pen.js';

/* XFetch: the chance that a request fetches early, with `left` seconds to go. took: how long the last query took */
export const chance = (left, took, beta = 1) => (left <= 0 ? 1 : Math.exp(-left / (took * beta)));
/* By hand, without dice: how long until the first of them is done, when all of them share the database? The k-th one that comes in slows the first one down to room / k */
export const first = ({ rate, work, room }) => (rate * work <= room ? work : room / rate * Math.exp(rate * work / room - 1));

export class Stampede {
  constructor(o = {}) {
    this.o = { rate: 1000, work: .2, room: 50, ttl: 3, cure: 'none', limit: 1, beta: 1, left: 3, seed: 1, most: 20000, ...o }; const s = this.o.seed; this.come = dice(s * 7 + 1); this.die = dice(s * 13 + 5);
    this.t = 0; this.id = 0; this.copy = this.o.left > -9 ? { until: this.o.left, n: 0 } : null; this.took = this.o.work; this.running = []; this.v = 0; this.waiting = []; this.lock = null; this.log = [];
    this.soon = []; this.last = 0; this.queries = this.served = this.hits = this.peak = this.most = 0; this.longest = 0; this.ahead(.001);
  }
  get left() { return this.copy ? this.copy.until - this.t : -1; } get fresh() { return this.left > 0; }
  /* how fast one query runs now, and how long one would take that starts now */
  get speed() { return Math.min(1, this.o.room / Math.max(1, this.running.length)); } get slow() { return this.o.work / this.speed; }
  /* the next requests are known a moment before they arrive, so that the picture can show them on their way */
  ahead(secs) { while (!this.soon.length || this.last < this.t + secs) { this.last += -Math.log(1 - this.come()) / this.o.rate; this.soon.push({ id: ++this.id, at: this.last, x: this.come() }); } }
  set(o) { const { rate } = this.o; Object.assign(this.o, o); if (this.o.rate !== rate) { this.soon = []; this.last = this.t; this.ahead(.001); } }
  start(r, back = false) { if (this.running.length >= this.o.most) return; const q = { id: r.id, x: r.x, from: this.t, ends: this.v + this.o.work, back }; let i = this.running.length; while (i && this.running[i - 1].ends > q.ends) i--; this.running.splice(i, 0, q); this.queries++; this.peak = Math.max(this.peak, this.running.length); this.log.push(['start', q]); return q; }
  hold(r, back) { this.lock = { until: this.t + this.o.limit, q: this.start(r, back) }; }
  take(r) {
    const { cure, beta } = this.o; this.served++; if (this.fresh) { if (cure === 'die' && this.die() < chance(this.left, this.took, beta)) { this.log.push(['won', r, this.left]); this.start(r); return; } this.hits++; this.log.push(['hit', r]); return; }
    if (this.copy && (cure === 'old' || cure === 'each')) { this.log.push(['hit', r, 1]); if (cure === 'each') this.start(r, true); else if (!this.lock) this.hold(r, true); return; }
    if (cure === 'lock' || cure === 'old') { if (!this.lock) this.hold(r); else { r.since = this.t; this.waiting.push(r); this.most = Math.max(this.most, this.waiting.length); this.log.push(['wait', r]); } return; } this.start(r);
  }
  done(q) { this.took = this.t - q.from; this.longest = Math.max(this.longest, this.took); this.copy = { until: this.t + this.o.ttl, n: (this.copy?.n || this.n || 0) + 1 }; this.n = this.copy.n; this.log.push(['done', q]); if (this.lock?.q === q || !this.waiting.length) this.lock = null; if (this.waiting.length) { this.longest = Math.max(this.longest, this.t - this.waiting[0].since); this.log.push(['free', this.waiting]); this.waiting = []; this.lock = null; } }
  /* the copy is gone, as after a restart */
  empty() { this.copy = null; this.log.push(['empty']); }
  /* whoever holds the lock is dead, and nobody can see that */
  crash() { const q = this.lock?.q; if (!q) return false; this.running = this.running.filter((r) => r !== q); this.lock.q = null; this.log.push(['crash', q]); return true; }
  run(secs, ahead = 0) {
    const end = this.t + secs;
    for (;;) {
      this.ahead(.001); const q = this.running[0], over = q ? this.t + (q.ends - this.v) / this.speed : Infinity, next = this.soon[0].at, open = this.lock && !this.lock.q ? this.lock.until : Infinity, t = Math.min(over, next, open); if (t > end) break; if (q) this.v += this.speed * (t - this.t); this.t = t;
      if (t === over) { this.running.shift(); this.done(q); } else if (t === open) { this.lock = null; const r = this.waiting.shift(); if (r) { this.log.push(['next', r]); this.hold(r); } } else this.take(this.soon.shift());
    }
    if (this.running.length) this.v += this.speed * (end - this.t); this.t = end; if (ahead) this.ahead(ahead); return this;
  }
}
/* one run without a picture: the copy runs out, and we look until there is a new one and the database is quiet again */
export function outcome(o, secs = 30) {
  const s = new Stampede({ left: .05, ...o }); let back = 0; const gone = s.left; for (let t = 0; t < secs; t += .01) { s.run(.01); if (!back && s.n) back = s.t - gone; if (back && !s.running.length) break; }
  return { peak: s.peak, queries: s.queries, waited: s.most, longest: s.longest, back, quiet: s.t - gone, s };
}
