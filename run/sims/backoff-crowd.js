/* Retries: a crowd of clients, one server that takes "room" calls in every tenth of a second, and a rule for the pause after a no.
   Times are in seconds. The same seed gives the same run, in the page and in the checker.
     grow   1: the same pause every time, 2: twice as long after every no          die   'none', 'bit' (10% up or down), 'full' (0 to the pause)
     think  above 0: who has an answer calls again after about this time. That is normal traffic */
import { dice } from '../pen.js';

export const SLOT = .1, CAP = 20;
const slotOf = (t) => Math.floor(t / SLOT + 1e-6);

export class Crowd {
  constructor({ n = 100, room = 10, base = 1, grow = 2, die = 'full', cap = CAP, think = 0, seed = 1 } = {}) {
    Object.assign(this, { n, room, base, grow, die, cap, think }); this.roll = dice(seed); this.t = 0; this.log = new Map(); this.onin = this.onout = () => {}; this.clear();
    this.line = []; this.who = Array.from({ length: n }, (_, i) => ({ i, noes: 0, state: 'waits', at: think ? this.roll() * think * 2 : Infinity, due: 0, since: -9, pause: 0 })); if (think) this.who.forEach((c) => this.put(c));
  }
  /* who calls next stands in front: a heap */
  put(c) { const l = this.line; let i = l.push(c) - 1; while (i) { const p = (i - 1) >> 1; if (l[p].at <= c.at) break; l[i] = l[p]; i = p; } l[i] = c; }
  take() { const l = this.line, c = l[0], e = l.pop(); if (l.length) { let i = 0; for (;;) { let k = 2 * i + 1; if (k >= l.length) break; if (k + 1 < l.length && l[k + 1].at < l[k].at) k++; if (l[k].at >= e.at) break; l[i] = l[k]; i = k; } l[i] = e; } return c; }
  clear() { this.calls = this.refused = this.first = this.sum = this.last = this.peak = 0; }
  /* the longest pause after so many noes, and the pause somebody really takes */
  most(noes) { return Math.min(this.cap, this.base * this.grow ** (noes - 1)); }
  pause(noes) { const most = this.most(noes), r = this.roll(); return this.die === 'full' ? r * most : this.die === 'bit' ? most * (.9 + .2 * r) : most; }
  no(c) { c.noes++; c.state = 'waits'; c.since = this.t; c.pause = this.pause(c.noes); c.due += c.pause; c.at = c.due + this.roll() * .02; this.put(c); }
  /* the server restarts: every open connection breaks in the same moment. The clock starts again at 0 */
  hiccup() {
    const z = this.t, k = slotOf(z); this.log = new Map([...this.log].map(([s, e]) => [s - k - 1, e])); this.t = 0; this.think = 0; this.clear(); this.line = []; for (const c of this.who) { c.noes = 0; c.due = 0; this.no(c); } return this;
  }
  slot(k) { if (!this.log.has(k)) this.log.set(k, { in: 0, out: 0 }); return this.log.get(k); }
  call(c) {
    const e = this.slot(slotOf(this.t)); this.calls++; if (e.in >= this.room) { e.out++; this.refused++; this.peak = Math.max(this.peak, e.in + e.out); c.due = Math.min(c.due, this.t); this.no(c); this.onout(c); return; }
    e.in++; this.peak = Math.max(this.peak, e.in + e.out); if (c.noes === 1) this.first++; this.sum += this.t; this.last = this.t; c.since = this.t; if (this.think) { c.pause = this.think * (.5 + this.roll()); c.at = c.due = this.t + c.pause; this.put(c); } else { c.state = 'in'; c.at = Infinity; } this.onin(c);
  }
  get next() { return this.line[0]; }
  until(end) { while (this.line.length && this.line[0].at <= end) { const c = this.take(); this.t = c.at; this.call(c); } return this; }
  run(dt) { const end = this.t + dt; this.until(end); this.t = end; return this; }
  /* to the end, without looking */
  finish(most = 900) { return this.until(most); }
  get answered() { let k = 0; for (const c of this.who) if (c.state === 'in') k++; return k; }
  get left() { return this.n - this.answered; }
  /* how long a client waits on average until it has its answer */
  get wait() { return this.sum / Math.max(1, this.answered); }
  /* how many arrive in the same tenth of a second as each client */
  crowds() { const m = new Map(); for (const c of this.who) if (c.at < Infinity) { const k = slotOf(c.at); m.set(k, (m.get(k) || 0) + 1); } return (c) => m.get(slotOf(c.at)) || 0; }
}
/* one hiccup from its start to the last answer */
export const after = (o) => new Crowd(o).hiccup().finish();
