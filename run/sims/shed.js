/* A shop with a few counters, a line, and customers who only wait for so long. Whoever has given up stays in the line: the server does not
   know it, and works for nobody. Time runs from event to event and in whole parts of a second (3.6 million of them, so 8, 9, 12, 15 or 16 customers
   fit in evenly). So it does not matter how it is cut into pictures. */
import { dice } from '../pen.js';

const US = 3.6e6, us = (s) => Math.round(s * US);

export class Shop {
  /* rate: customers a second. work: seconds for one of them. patience: an answer after that is worth nothing. room: how many may wait.
     order: 'old' or 'new' first. no: seconds of work that a refusal costs. vip: every how many-th customer is important, keep: places that
     only they may use, every: all of them say that they are important. sweep: throw away whoever has given up. clients: 'leave', come 'again' a second later, or 'hold' back. chance: 0 even, 1 random */
  constructor(o = {}) {
    Object.assign(this, { rate: 8, counters: 5, work: .5, patience: 2, room: Infinity, order: 'old', no: 0, vip: 0, keep: 0, every: false, sweep: false, clients: 'leave', chance: 0, seed: 5 }, o);
    this.roll = dice(this.seed); this.now = 0; this.due = 0; this.count = 0; this.line = []; this.nos = []; this.at = Array(this.counters).fill(null); this.back = []; this.seconds = [];
    this.sum = { came: 0, ok: 0, late: 0, no: 0, held: 0, swept: 0 }; this.pay = { came: 0, ok: 0, no: 0 }; this.fresh = []; this.asked = []; this.first = null;
  }
  get t() { return this.now / US; }
  sec(k = Math.floor(this.now / US)) { while (this.seconds.length <= k) this.seconds.push({ out: [], no: 0, came: 0, held: 0, pay: 0 }); return this.seconds[k]; }
  /* how many answers were in time in the last whole second? */
  last(k = Math.floor(this.now / US) - 1) { const s = this.seconds[k]; return s ? { ok: s.out.filter((r) => r.ok).length, late: s.out.filter((r) => !r.ok).length, no: s.no, came: s.came, held: s.held, pay: s.pay } : { ok: 0, late: 0, no: 0, came: 0, held: 0, pay: 0 }; }
  get busy() { return this.at.filter(Boolean).length; }
  left(r) { return (r.end - this.now) / US; }
  gap() { const g = US / this.rate; return Math.max(1, Math.round(this.chance ? g * (1 - this.chance + this.chance * -Math.log(1 - this.roll())) : g)); }
  set(o) { if (o.rate !== undefined && o.rate !== this.rate) { this.rate = o.rate; this.due = Math.min(this.due, this.now + this.gap()); } Object.assign(this, o); return this; }

  /* run on for so many seconds, or up to a moment */
  run(secs) { return this.to(this.t + secs); }
  to(end) {
    const goal = Math.round(end * US); for (;;) {
      let t = goal + 1, c = -1, what = ''; this.at.forEach((j, i) => { if (j && j.end < t) { t = j.end; c = i; what = 'out'; } }); if (this.back.length && this.back[0].t < t) { t = this.back[0].t; what = 'back'; } if (this.rate > 0 && this.due < t) { t = this.due; what = 'in'; }
      if (t > goal) break; this.now = Math.max(this.now, t);
      if (what === 'out') this.finish(c); else if (what === 'back') { const b = this.back.shift(); this.arrive(b.tries, b.vip); } else { this.due += this.gap(); this.arrive(0, this.vip > 0 && this.count % this.vip === this.vip - 1); }
    } this.now = Math.max(this.now, goal); return this;
  }
  /* many at the same moment */
  rush(n) { for (let i = 0; i < n; i++) this.arrive(0, this.vip > 0 && this.count % this.vip === this.vip - 1); return this; }

  arrive(tries, vip) {
    const r = { id: this.count++, at: this.now, end: this.now + us(this.patience), vip, tries, ok: null }; this.sum.came++; this.sec().came++; if (vip) this.pay.came++;
    /* a client that hears no too often stops asking: the rule of Google's clients, with K = 2, over the last ten seconds */
    if (this.clients === 'hold') { const from = this.now - 10 * US; while (this.asked.length && this.asked[0].t < from) this.asked.shift(); const n = this.asked.length, a = this.asked.reduce((s, x) => s + (x.yes ? 1 : 0), 0), p = Math.max(0, (n - 2 * a) / (n + 1)), e = { t: this.now, yes: 0 }; this.asked.push(e); if (this.roll() < p) { this.sum.held++; this.sec().held++; r.held = 1; return; } r.note = e; }
    const free = this.at.includes(null) && !this.line.length && !this.nos.length, room = this.room - (vip || this.every ? 0 : this.keep);
    if (!free && this.line.length >= room) { this.refuse(r); return; }
    this.line.push(r); this.first ??= r; this.serve();
  }
  refuse(r) { r.no = this.now; this.sum.no++; this.sec().no++; if (r.vip) { this.pay.no++; this.sec().pay++; } this.fresh.push(r); if (this.fresh.length > 60) this.fresh.shift(); if (this.no) { this.nos.push(r); this.serve(); } this.again(r); }
  again(r) { if (this.clients === 'again' && r.tries < 3) this.back.push({ t: this.now + US, tries: r.tries + 1, vip: r.vip }); }
  serve() {
    for (let c; (c = this.at.indexOf(null)) >= 0;) {
      const n = this.nos.shift(); if (n) { this.at[c] = { r: n, from: this.now, end: this.now + us(this.no), no: 1 }; continue; }
      if (this.sweep) this.line = this.line.filter((r) => { const keep = r.end > this.now; if (!keep) { this.sum.swept++; this.again(r); } return keep; });
      if (!this.line.length) return; const r = this.order === 'new' ? this.line.pop() : this.line.shift(); r.start = this.now; this.at[c] = { r, from: this.now, end: this.now + us(this.work) };
    }
  }
  finish(c) {
    const { r, no } = this.at[c]; this.at[c] = null; if (!no) { r.out = this.now; r.by = c; r.ok = r.out <= r.end; this.sum[r.ok ? 'ok' : 'late']++; if (r.ok && r.vip) this.pay.ok++; if (r.ok && r.note) r.note.yes = 1; const s = this.sec(); r.sec = this.seconds.length - 1; r.n = s.out.length; s.out.push(r); if (!r.ok) this.again(r); }
    this.serve();
  }
}
/* customers in time in a second, when it has gone on like this for a while */
export function level(rate, o = {}, from = 40, secs = 20) { const s = new Shop({ rate, ...o }).to(from), a = s.sum.ok; return (s.run(secs).sum.ok - a) / secs; }
/* the longest line in which the last one is still in time */
export const longest = (s) => Math.floor((s.patience - s.work) * s.counters / s.work);
