/* One server, many connections, and the ways to find out who has sent something. The program is a row of actions. Whatever goes into the kernel
   counts as a system call, every connection that is checked counts as a look. The seconds only say how long an action is shown.
   The rules are those of the manual pages: poll(2), epoll(7), io_uring(7) and io_uring_setup(2). */
import { dice, clamp } from '../pen.js';

const each = (l) => clamp(2 / l, .002, .16);                                     // the more there are, the quicker they are shown
export class Io {
  constructor({ n = 1000, how = 'none', seed = 5, want = 0, added = 0, slow = 1 } = {}) {
    Object.assign(this, { n, want, added, slow, t: 0, auto: 0, rate: 0, debt: 0, roll: dice(seed) }); this.has = new Uint8Array(n); this.since = new Float64Array(n); this.seen = new Float64Array(n).fill(-99); this.trail = []; this.use(how);
  }
  use(how) {
    Object.assign(this, { how, calls: 0, looks: 0, reads: 0, setup: 0, rounds: 0, ready: [], names: [], sq: [], cq: [], put: 0, took: 0, fin: 0, act: null, next: null, gate: null, paused: false, quiet: 0 }); this.asked = new Uint8Array(this.n); this.busy = new Map();
    if (how === 'epoll' && this.added) for (let i = 0; i < this.n; i++) if (this.has[i]) this.ready.push(i); if (how === 'threads') for (let i = 0; i < this.n; i++) if (this.has[i]) this.busy.set(i, -this.busy.size * .07); if ((how === 'uring' || how === 'sqpoll') && !this.want) { this.asked.fill(1); this.has.forEach((h, i) => { if (h) this.finish(i); }); } this.prog = this[how]?.() || null; return this;
  }
  /* k connections that are silent. The first one is never among them */
  pick(k) { const l = []; for (let i = 1; i < this.n; i++) if (!this.has[i]) l.push(i); if (k > l.length && !this.has[0]) l.push(0); for (let i = 0; i < Math.min(k, l.length); i++) { const j = i + Math.floor(this.roll() * (l.length - i)); [l[i], l[j]] = [l[j], l[i]]; } return l.slice(0, k); }
  /* something has come in from outside */
  data(list) { for (const i of list) { if (this.has[i]) continue; this.has[i] = 1; this.since[i] = this.t; if (this.how === 'epoll' && this.added) this.ready.push(i); else if (this.how === 'threads') this.busy.set(i, 0); else if (this.asked[i]) this.finish(i); } }
  /* io_uring: the kernel has copied the data into the buffer of the program and says so on the second ring */
  finish(i) { this.has[i] = this.asked[i] = 0; this.cq.push(i); this.mark(i, this.fin++); }
  mark(i, k) { this.trail.push({ i, k, t: this.t }); if (this.trail.length > 90) this.trail.shift(); }
  got(i) { this.has[i] = 0; this.reads++; this.mark(i); }

  /* go on until an action of this kind is about to begin, after skip others of its kind */
  run(kind, skip = 0) { this.paused = false; this.gate = [kind, skip]; return this; }
  get doing() { return (this.act || this.next)?.kind; }
  step(dt) {
    this.t += dt; while (this.trail.length && this.t - this.trail[0].t > .5) this.trail.shift(); if (this.how === 'threads') { this.alone(dt / this.slow); return; }
    if (this.rate) for (this.debt = Math.min(3, this.debt + dt * this.rate); this.debt >= 1; this.debt--) { const i = this.asked.indexOf(1, Math.floor(this.roll() * this.n)), j = i < 0 ? this.asked.indexOf(1) : i; if (j >= 0) this.data([j]); }
    if (this.how === 'sqpoll') for (let k = Math.ceil(this.sq.length * dt * 9); k > 0 && this.sq.length; k--) this.take();
    for (let left = dt / this.slow, k = 0; this.prog && k < 9000; k++) {
      if (!this.act) { if (this.paused) return; const a = this.next || this.prog.next().value; if (!this.next && this.gate && a.kind === this.gate[0] && this.gate[1]-- <= 0) { this.next = a; this.paused = true; return; } this.next = null; this.act = a; a.u = 0; a.begin?.(); }
      const a = this.act; if (a.until) { if (!a.until()) return; this.act = null; continue; } const need = a.secs * (1 - a.u); if (left < need) { a.u += left / a.secs; a.during?.(a.u); return; } left -= need; a.u = 1; a.during?.(1); a.end?.(); this.act = null;
    }
  }

  /* one action after the other */
  call(name, secs = .6, o = {}) { return { kind: 'call', name, secs, begin: () => { this.calls++; }, ...o }; }
  fetch(i, l) { let done = 0; return { kind: 'read', i, secs: each(l), begin: () => { this.calls++; this.names = this.names.filter((k) => k !== i); }, during: (u) => { if (u >= .5 && !done) { done = 1; this.got(i); } } }; }
  work() { return { kind: 'work', secs: .7, begin: () => { this.rounds++; if (this.auto) this.data(this.pick(this.auto)); } }; }
  any() { return this.has.includes(1); }

  /* read on one connection, and nothing else until something has come */
  * one() { for (let i = 0; ; i = (i + 1) % this.n) { yield { kind: 'call', name: 'read', i, secs: .6, begin: () => { this.calls++; } }; yield { kind: 'sleep', i, until: () => this.has[i] }; yield { kind: 'copy', secs: .3, end: () => this.got(i) }; } }
  /* a thread for each connection: every one of them sleeps in its own read */
  alone(dt) { for (const [i, age] of [...this.busy]) { const b = age + dt; if (age < .2 && b >= .2 && this.has[i]) { this.got(i); this.calls++; } if (b > .75) this.busy.delete(i); else this.busy.set(i, b); } if (this.auto && !this.busy.size && (this.quiet += dt) > .6) { this.quiet = 0; this.rounds++; this.data(this.pick(this.auto)); } }
  /* poll goes through the whole list, every time. If nobody has anything it sleeps, and goes through the list again */
  * poll() {
    for (;;) {
      yield this.call('poll', .8); let found = [];
      for (;;) { let k = 0; found = []; yield { kind: 'scan', secs: .5 + 1.1 * (this.n / 1000), during: (u) => { for (const to = Math.round(u * this.n); k < to; k++) { this.looks++; this.seen[k] = this.t; if (this.has[k]) found.push(k); } } }; if (found.length) break; yield { kind: 'sleep', until: () => this.any() }; }
      yield { kind: 'back', secs: .5, begin: () => { this.names = [...found]; } }; for (const i of found) yield this.fetch(i, found.length); yield this.work();
    }
  }
  /* epoll keeps the list in the kernel. A connection that gets data puts itself on the ready list */
  * epoll() {
    if (!this.added) { let k = 0; yield { kind: 'add', secs: 1.7, during: (u) => { for (const to = Math.round(u * this.n); k < to; k++) { this.setup++; this.seen[k] = this.t; } }, end: () => { this.added = 1; this.has.forEach((h, i) => { if (h) this.ready.push(i); }); } }; }
    for (;;) { yield this.call('epoll_wait'); yield { kind: 'sleep', until: () => this.ready.length }; let l = []; yield { kind: 'back', secs: .5, begin: () => { l = this.names = this.ready.splice(0); this.looks += l.length; } }; for (const i of [...l]) yield this.fetch(i, l.length); yield this.work(); }
  }
  /* io_uring: what the program wants goes on the first ring, what is done comes back on the second. Both are memory, only enter is a call */
  take() { const i = this.sq.shift(); this.took++; this.asked[i] = 1; if (this.has[i]) this.finish(i); }
  * rings(calls) {
    let next = this.want ? this.pick(this.want) : [];
    for (;;) {
      const l = next; next = []; for (const i of l) yield { kind: 'write', i, secs: each(l.length), end: () => { this.sq.push(i); this.put++; } };
      if (calls) { yield this.call('io_uring_enter', .7); let k = 0; const all = this.sq.length; if (all) yield { kind: 'take', secs: .6, during: (u) => { for (; k < Math.round(u * all); k++) this.take(); } }; }
      yield { kind: calls ? 'sleep' : 'watch', until: () => this.cq.length >= Math.max(1, this.want) }; const n = this.cq.length; for (let k = 0; k < n; k++) yield { kind: 'reap', secs: each(n), end: () => { next.push(this.cq.shift()); this.reads++; this.looks++; } }; yield this.work();
    }
  }
  uring() { return this.rings(true); }
  sqpoll() { return this.rings(false); }
}
/* what one round costs, with so many connections that have data: { calls, looks, reads, threads } */
export function tally({ how, n = 1000, ready = 32, seed = 5 }) {
  const io = new Io({ n, how, seed, added: 1 }), r = Math.min(ready, n); io.data(io.pick(r)); if (how !== 'threads') io.run('work'); for (let k = 0; k < 6000 && (how === 'threads' ? io.reads < r : !io.paused); k++) io.step(1 / 30);
  return { calls: io.calls, looks: io.looks, reads: io.reads, threads: how === 'threads' ? n : 1 };
}

/* one connection, seen from near. epoll tells the program once for each arrival (edge) or as long as something is left (level). The program reads
   once for every event. A message of msg kB comes in one piece, a read takes at most buf kB, and the other side waits for its answer */
export class Bell {
  constructor({ msg = 1, buf = 4, mode = 'edge' } = {}) { Object.assign(this, { msg, buf, mode, left: 0, got: 0, bell: 0, t: 0, calls: 0, rings: 0, state: 'asleep', u: 0, log: [], done: false, stuck: false, take: 0 }); this.prog = this.play(); this.act = null; }
  * play() {
    yield { kind: 'send', secs: 1.1, end: () => { this.left = this.msg; this.bell = 1; } };
    for (;;) {
      yield { kind: 'wait', secs: .5, begin: () => { this.calls++; } }; if (!(this.mode === 'edge' ? this.bell : this.left > 0)) { this.stuck = true; return; }
      yield { kind: 'event', secs: .6, begin: () => { this.bell = 0; this.rings++; } }; yield { kind: 'read', secs: .8, begin: () => { this.calls++; this.take = Math.min(this.buf, this.left); }, end: () => { this.left -= this.take; this.got += this.take; this.take = 0; } };
      if (this.got >= this.msg) { yield { kind: 'answer', secs: 1 }; this.done = true; return; }
    }
  }
  step(dt) { this.t += dt; while (!this.done && !this.stuck) { if (!this.act) { const r = this.prog.next(); if (r.done) return; this.act = r.value; this.act.u = 0; this.act.begin?.(); } const a = this.act, need = a.secs * (1 - a.u); if (dt < need) { a.u += dt / a.secs; return; } dt -= need; a.end?.(); this.act = null; } }
  get over() { return this.done || this.stuck; }
}
export const listen = (v) => { const b = new Bell(v); for (let k = 0; k < 4000 && !b.over; k++) b.step(1 / 30); return b; };
