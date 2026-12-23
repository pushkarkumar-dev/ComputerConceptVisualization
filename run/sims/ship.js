/* A server with 60 threads that calls three services. Every call stands on a thread until its answer is there. The threads are the places in
   the hull of a ship: 15 columns, 4 rows. Without walls a call takes any free place. With walls each service has a room of its own. */
import { dice } from '../pen.js';

export const PLACES = 60, HATCH = [2, 7, 12];
const third = (i) => Math.floor(i / 20), NOISE = (() => { const r = dice(4); return Array.from({ length: PLACES }, () => r()); })();
/* the places around the hatch of a service, the nearest first */
export const ORDER = HATCH.map((h) => Array.from({ length: PLACES }, (_, i) => i).sort((a, b) => far(a, h) - far(b, h)));
function far(i, h) { return Math.abs(Math.floor(i / 4) - h) + Math.abs(i % 4 - 1.5) * .35 + NOISE[i] * 1.1; }
/* the places of a room for n */
export const ROOM = (k, n) => ORDER[k].filter((i) => third(i) === k).slice(0, n);

export class Ship {
  /* rate: calls a second to A, B and C. time: seconds until the answer. room: places for each service, 0 is no walls. timeout: seconds after
     which a call gives up. limit and wait: B may hold only so many places, and the next call to it stands on a thread and waits so long for its turn */
  constructor(o = {}) {
    Object.assign(this, { rate: [20, 20, 20], time: [.1, .1, .1], room: 0, timeout: Infinity, limit: 0, wait: 0, seed: 3 }, o); this.roll = dice(this.seed); this.t = 0; this.at = Array(PLACES).fill(null); this.count = 0;
    this.next = this.rate.map((r) => this.gap(r)); this.sum = [0, 1, 2].map(() => ({ came: 0, ok: 0, no: 0, late: 0 })); this.log = []; this.first = [null, null, null]; this.fresh = []; this.queue = [];
  }
  gap(r) { return r > 0 ? -Math.log(1 - this.roll()) / r : Infinity; }
  /* a new timeout counts for the calls that are inside as well */
  set(o) {
    const old = this.rate; Object.assign(this, o); if (o.timeout) for (const c of this.at) if (c && !c.wait && c.from + o.timeout < c.end) { c.end = Math.max(this.t, c.from + o.timeout); c.good = false; }
    if (o.rate) this.next = this.next.map((t, k) => (o.rate[k] === old[k] ? t : this.t + this.gap(o.rate[k]))); return this;
  }
  places(k, wait) { if (this.room) return ROOM(k, this.room); if (!this.limit || k !== 1) return ORDER[k]; const in20 = ROOM(1, 20), rest = ORDER[1].filter((i) => third(i) !== 1); return wait ? [...rest, ...in20] : [...in20, ...rest]; }
  get open() { return this.room ? this.room * 3 : PLACES; }
  /* places in use, by everybody or by the running calls of one service */
  held(k) { return this.at.filter((c) => c && (k === undefined || (c.k === k && !c.wait))).length; }
  get waiting() { return this.at.filter((c) => c && c.wait).length; }

  run(secs) { return this.to(this.t + secs); }
  to(goal) {
    for (;;) {
      let t = goal, what = -1, who = 0; this.at.forEach((c, i) => { if (c && c.end <= t) { if (c.end < t || what < 0) { t = c.end; what = 0; who = i; } } }); this.next.forEach((n, k) => { if (n < t) { t = n; what = 1; who = k; } });
      if (what < 0) break; this.t = Math.max(this.t, t); if (what === 0) this.finish(who); else { this.next[who] = this.t + this.gap(this.rate[who]); this.call(who); }
    } this.t = Math.max(this.t, goal); return this;
  }
  call(k) {
    this.sum[k].came++; const full = k === 1 && this.limit > 0 && this.held(1) >= this.limit; if (full && !this.wait) { this.refuse(k); return; }
    const free = this.places(k, full).filter((i) => !this.at[i]); if (!free.length) { this.refuse(k); return; }
    const slow = this.time[k] > .5, i = free[slow || full ? 0 : Math.floor(this.roll() * Math.min(6, free.length))], c = { id: this.count++, k, i, from: this.t, wait: full ? 1 : 0 }; if (full) { c.end = this.t + this.wait; this.queue.push(c); } else this.start(c); this.at[i] = c;
  }
  start(c) { c.wait = 0; c.good = this.time[c.k] <= this.timeout; c.end = this.t + Math.min(this.time[c.k], this.timeout); }
  refuse(k) { this.sum[k].no++; this.first[k] ??= this.t; this.log.push({ t: this.t, k, ok: 0 }); this.fresh.push({ k, t: this.t }); if (this.fresh.length > 40) this.fresh.shift(); }
  finish(i) {
    const c = this.at[i]; this.at[i] = null; if (c.wait) { this.queue = this.queue.filter((q) => q !== c); this.refuse(c.k); return; }
    this.sum[c.k][c.good ? 'ok' : 'late']++; this.log.push({ t: this.t, k: c.k, ok: c.good ? 1 : 0 }); if (this.log.length > 4000) this.log.splice(0, 2000); if (c.k === 1 && this.queue.length) this.start(this.queue.shift());
  }
  /* how many of the calls that ended in the last seconds got their answer? null: none has ended */
  share(k, secs = 1) { let ok = 0, n = 0; for (let j = this.log.length - 1; j >= 0 && this.log[j].t > this.t - secs; j--) if (k.includes ? k.includes(this.log[j].k) : this.log[j].k === k) { n++; ok += this.log[j].ok; } return n ? ok / n : null; }
}
/* how many of the calls find no free place, when they come by chance: the formula of A. K. Erlang. load: places in use on average */
export function erlang(load, places) { let b = 1; for (let n = 1; n <= places; n++) b = load * b / (n + load * b); return b; }
