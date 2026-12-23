/* Little's law: requests come in, stay for a while and leave. A pool has a fixed number of places; who finds none waits outside.
   Times are in milliseconds, rates per second. The same seed gives the same run, in the page and in the checker. */
import { dice } from '../pen.js';

export const SLOW = 500;                                                                                       // what a slow request takes
/* the average time of one request, and what the law makes of it */
export const mean = ({ time, slow = 0, slowTime = SLOW, drag = 1 }) => ((1 - slow / 100) * time + slow / 100 * Math.max(time, slowTime)) * drag;
export const needed = (o) => o.rate * mean(o) / 1000;
/* the number inside swings around its average by about its square root; three times that is room for nearly every burst */
export const roomy = (o) => { const n = needed(o); return Math.ceil((n + 3 * Math.sqrt(n)) / 5) * 5; };

export class Pool {
  constructor(o = {}) { this.o = { rate: 100, time: 50, slow: 0, slowTime: SLOW, drag: 1, slots: Infinity, ...o }; this.roll = dice(o.seed || 1); this.t = 0; this.id = 0; this.inside = new Set(); this.line = []; this.free = []; this.top = 0; this.came = this.left = this.peak = 0; this.onin = this.onout = this.onwait = () => {}; this.gap(); this.mark(); }
  /* arrivals are independent of each other: sometimes three at once, sometimes a pause */
  gap() { this.next = this.o.rate > 0 ? this.t - Math.log(1 - this.roll()) / this.o.rate * 1000 : Infinity; }
  set(o) { const rate = this.o.rate; Object.assign(this.o, o); if (this.o.rate !== rate) this.gap(); this.mark(); while (this.line.length && this.inside.size < this.o.slots) this.enter(this.line.shift()); }
  /* start counting the average again from here */
  mark() { this.since = this.t; this.area = 0; this.peak = this.inside.size; }
  get average() { return this.t > this.since ? this.area / (this.t - this.since) : this.inside.size; }
  get law() { return needed(this.o); }
  enter(r) {
    const { time, slow, slowTime, drag } = this.o; r.slow = this.roll() < slow / 100; r.stay = (r.slow ? Math.max(time, slowTime) : time * (.8 + .4 * this.roll())) * drag; r.in = this.t; r.out = this.t + r.stay;
    r.slot = this.free.length ? this.free.reduce((b, x, i, l) => (x < l[b] ? i : b), 0) : -1; r.slot = r.slot < 0 ? this.top++ : this.free.splice(r.slot, 1)[0]; this.inside.add(r); this.peak = Math.max(this.peak, this.inside.size); this.onin(r);
  }
  run(ms) {
    const end = this.t + ms;
    for (;;) {
      let first = null; for (const r of this.inside) if (!first || r.out < first.out) first = r; const t = Math.min(this.next, first ? first.out : Infinity); if (t > end) break;
      this.area += this.inside.size * (t - this.t); this.t = t;
      if (first && first.out === t) { this.inside.delete(first); this.free.push(first.slot); if (!this.inside.size) { this.free = []; this.top = 0; } this.left++; this.onout(first); if (this.line.length && this.inside.size < this.o.slots) this.enter(this.line.shift()); }
      else { const r = { id: ++this.id, at: t }; this.came++; if (this.inside.size < this.o.slots) this.enter(r); else { this.line.push(r); this.onwait(r); } this.gap(); }
    }
    this.area += this.inside.size * (end - this.t); this.t = end; return this;
  }
}
