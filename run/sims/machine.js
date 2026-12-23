/* A machine that answers requests: network, processor, a lock in the program, memory and disk. Each request goes from one to the next and
   stands in line where all places are taken. Every part keeps the three numbers of the USE method: how busy, how much waits, how many errors.
   Times in milliseconds. */
import { dice } from '../pen.js';

export const PARTS = ['net', 'cpu', 'lock', 'mem', 'disk'];
/* the healthy machine. disk: ms for the reads of one page, lanes: reads at the same time, need and have: GB of memory, touch: pieces of memory
   that one page needs, loss: share of the answers that the network damages, job and each: every so many seconds a job takes all cores, for so many ms */
export const FINE = { rate: 40, cores: 4, cpu: 50, disk: 7, lanes: 1, net: 5, lock: 0, need: 5, have: 8, touch: 20, loss: 0, job: 0, each: 0, max: Infinity };
export const FAULTS = { net: { loss: .3 }, disk: { disk: 26 }, mem: { need: 12 }, lock: { lock: 28 }, cpu: { cpu: 30, job: 10, each: 3000 } };
/* a part that is twice as good */
export const FIX = { cpu: (o) => ({ ...o, cpu: o.cpu / 2, each: o.each / 2 }), disk: (o) => ({ ...o, disk: o.disk / 2 }), mem: (o) => ({ ...o, have: o.have * 2 }), net: (o) => ({ ...o, net: o.net / 2, loss: 0 }), lock: (o) => ({ ...o, lock: o.lock / 2 }) };

class Part {
  constructor() { this.places = 1; this.on = []; this.line = []; this.work = 0; this.some = 0; this.wait = 0; this.errors = 0; }
  /* time goes by: count the places in use, whether any is, and who waits */
  pass(ms) { this.work += this.on.length * ms; if (this.on.length) this.some += ms; this.wait += this.line.length * ms; }
}
export class Machine {
  constructor(o = {}, seed = 3) {
    this.o = { ...FINE, ...o }; this.roll = dice(seed); this.t = 0; this.id = 0; this.p = {}; for (const k of PARTS) this.p[k] = new Part(); this.size(); this.next = this.gap(); this.jobs = this.o.job ? this.o.job * 500 : Infinity; this.later = []; this.done = []; this.hops = []; this.swaps = 0; this.reads = 0; this.away = 0; this.log = [this.look()];
  }
  size() { this.p.cpu.places = this.o.cores; this.p.disk.places = this.o.lanes; }
  gap() { return this.o.rate > 0 ? this.t + -Math.log(1 - this.roll()) * 1000 / this.o.rate : Infinity; }
  set(o) { const was = this.o, short = this.back > 0; this.o = { ...was, ...o }; this.size(); if (short && !this.back) this.keep(); if (this.o.rate !== was.rate) this.next = this.gap(); if (this.o.job !== was.job) this.jobs = this.o.job ? this.t + this.o.job * 500 : Infinity; for (const k of PARTS) this.fill(k); return this; }
  /* now all memory has a place: what lies on the disk is not needed from there any more */
  keep() { const f = (list) => list.filter(([, , kind]) => kind !== 'swap'); for (const k of PARTS) { for (const r of this.p[k].line) r.path = f(r.path); for (const { r } of this.p[k].on) r.path = [r.path[0], ...f(r.path.slice(1))]; } }
  /* pieces of memory that a page needs and that lie on the disk, because the memory is too small for all of them */
  get back() { return Math.max(0, this.o.touch * (1 - this.o.have / this.o.need)); }

  run(secs) { return this.to(this.t / 1000 + secs); }
  to(secs) {
    const goal = secs * 1000; for (;;) {
      let t = goal, what = null, part = null; if (this.next < t) { t = this.next; what = 'new'; } if (this.jobs < t) { t = this.jobs; what = 'job'; } if (this.later.length && this.later[0].at < t) { t = this.later[0].at; what = 'late'; } for (const k of PARTS) for (const j of this.p[k].on) if (j.end < t) { t = j.end; what = j; part = k; }
      const sec = (Math.floor(this.t / 1000) + 1) * 1000; if (sec <= t) { this.pass(sec); this.log.push(this.look()); if (this.t >= goal && !what) break; continue; }
      this.pass(t); if (!what) break;
      if (what === 'new') { this.next = this.gap(); if (this.inside < this.o.max) this.start(); else this.away++; } else if (what === 'job') { this.jobs += this.o.job * 1000; for (let i = 0; i < this.o.cores; i++) this.p.cpu.line.unshift({ job: 1, path: [['cpu', this.o.each]] }); this.fill('cpu'); } else if (what === 'late') this.enter(this.later.shift().r); else { const q = this.p[part]; q.on.splice(q.on.indexOf(what), 1); this.fill(part); this.left(what.r, part); }
    } return this;
  }
  pass(t) { const ms = t - this.t; if (ms > 0) for (const k of PARTS) this.p[k].pass(ms); this.t = t; }
  start() {
    const o = this.o, vary = () => .6 + .8 * this.roll(), n = Math.floor(this.back + this.roll()); this.enter({ id: this.id++, at: this.t, from: 'out', path: [['net', o.net * .4], ['cpu', o.cpu * .5 * vary()], ...(o.lock ? [['lock', o.lock * vary()]] : []), ...Array.from({ length: n }, () => ['disk', o.disk, 'swap']), ['disk', o.disk * vary()], ['cpu', o.cpu * .5 * vary()], ['net', o.net * .6, 'out']] });
  }
  enter(r) { const [k, , kind] = r.path[0]; this.hops.push({ from: r.from, to: k, kind, t: this.t, id: r.id }); if (this.hops.length > 400) this.hops = this.hops.slice(-90); r.from = k; this.p[k].line.push(r); this.fill(k); }
  fill(k) { const q = this.p[k]; while (q.on.length < q.places && q.line.length) { const r = q.line.shift(), [, ms, kind] = r.path[0]; if (k === 'disk') { this.reads++; if (kind) this.swaps++; } q.on.push({ r, from: this.t, end: this.t + ms }); } }
  left(r, k) {
    if (r.path[0][2] === 'out' && this.o.loss && this.roll() < this.o.loss) { this.p.net.errors++; r.lost = (r.lost || 0) + 1; this.later.push({ at: this.t + 1000 * 2 ** (r.lost - 1), r }); this.later.sort((a, b) => a.at - b.at); return; }       // nobody confirms it, so it is sent again: after 1, 2, 4 … seconds
    r.path.shift(); if (r.path.length) { this.enter(r); return; } if (r.job) return; this.hops.push({ from: k, to: 'out', t: this.t, id: r.id }); this.done.push([this.t, this.t - r.at]); if (this.done.length > 6000) this.done.splice(0, 3000);
  }
  /* all the counters at this moment. Two of them make an average */
  look() { const n = { t: this.t, swaps: this.swaps, reads: this.reads }; for (const k of PARTS) { const q = this.p[k]; n[k] = { work: q.work, some: q.some, wait: q.wait, errors: q.errors }; } return n; }
  /* the three numbers of a part over the last seconds: how busy 0..1, how many wait, errors a second. For the memory, what waits are pieces that come back from the disk, a second */
  use(k, secs = 5) {
    const now = this.look(), was = this.log[Math.max(0, this.log.length - 1 - secs)] || this.log[0], ms = Math.max(1, now.t - was.t), a = now[k], b = was[k]; if (k === 'mem') return { busy: Math.min(1, this.o.need / this.o.have), line: (now.swaps - was.swaps) / ms * 1000, errors: 0 };
    return { busy: k === 'disk' ? (a.some - b.some) / ms : (a.work - b.work) / ms / this.p[k].places, line: (a.wait - b.wait) / ms, errors: (a.errors - b.errors) / ms * 1000 };
  }
  /* seconds for a page, on average over the last ones that are done */
  page(secs = 5) { let n = 0, sum = 0; for (let i = this.done.length - 1; i >= 0 && this.done[i][0] > this.t - secs * 1000; i--) { n++; sum += this.done[i][1]; } return n ? sum / n / 1000 : null; }
  /* requests that have come in and have no answer yet */
  get inside() { return PARTS.reduce((s, k) => { const q = this.p[k]; return s + q.on.filter((j) => !j.r.job).length + q.line.filter((r) => !r.job).length; }, this.later.length); }
}

/* Five minutes of a processor with four cores, second by second: a rush comes and goes. busy 0..1, line: how many wait, page: seconds of waiting */
export function fiveMinutes({ from = 45, secs = 133, rush = 88, calm = 16, cpu = 50, cores = 4, seed = 4 } = {}) {
  const roll = dice(seed), free = Array(cores).fill(0), N = 300, busy = Array(N).fill(0), line = Array(N).fill(0), page = Array(N).fill(0), n = Array(N).fill(0), spread = (list, a, b, part) => { for (let s = Math.floor(a); s < N && s < b; s++) list[s] += (Math.min(b, s + 1) - Math.max(a, s)) * part; };
  for (let t = 0; t < N;) { t += -Math.log(1 - roll()) / (t >= from && t < from + secs ? rush : calm); const i = free.indexOf(Math.min(...free)), at = Math.max(t, free[i]), end = at + cpu / 1000 * (.6 + .8 * roll()); free[i] = end; spread(busy, at, end, 1 / cores); if (at > t) spread(line, t, at, 1); const s = Math.floor(end); if (s < N) { n[s]++; page[s] += end - t; } }
  return { busy, line, page: page.map((v, s) => (n[s] ? v / n[s] : 0)) };
}
/* the average over the window in which second s lies */
export const over = (list, s, win) => { const a = Math.floor(s / win) * win, b = Math.min(list.length, a + win); let sum = 0; for (let i = a; i < b; i++) sum += list[i]; return sum / (b - a); };
