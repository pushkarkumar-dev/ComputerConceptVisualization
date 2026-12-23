/* Threads that call a service and wait for it. A request takes a free thread, the thread calls the service, and the service has a few workers
   with a line in front of them. A caller may give up after a while (limit) and may try again (tries). The service never hears about that: it
   finishes the work, for nobody. All times in seconds. For timeouts and circuit-breaker. No picture in here, so it runs in Node too. */
import { dice } from '../pen.js';

/* how long the service needs: half of the answers come within MID, 1 in 1,000 needs 3.4 times as long */
export const MID = .1, SPREAD = .4;
const gauss = (r) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
export const need = (r) => MID * Math.exp(SPREAD * gauss(r)), MEAN = MID * Math.exp(SPREAD ** 2 / 2), P99 = MID * Math.exp(SPREAD * 2.3263), P999 = MID * Math.exp(SPREAD * 3.0902);

/* things that happen at a time: a heap, the earliest one in front */
class Later {
  constructor() { this.l = []; this.n = 0; }
  put(t, f) { const l = this.l, e = [t, this.n++, f]; let i = l.push(e) - 1; while (i) { const q = (i - 1) >> 1; if (l[q][0] < t || (l[q][0] === t && l[q][1] < e[1])) break; l[i] = l[q]; i = q; } l[i] = e; }
  take() { const l = this.l, top = l[0], e = l.pop(), less = (a, b) => a[0] < b[0] || (a[0] === b[0] && a[1] < b[1]); if (l.length) { let i = 0; for (;;) { let k = 2 * i + 1; if (k >= l.length) break; if (k + 1 < l.length && less(l[k + 1], l[k])) k++; if (!less(l[k], e)) break; l[i] = l[k]; i = k; } l[i] = e; } return top; }
}

export class Calls {
  /* threads: of the caller. rate: requests a second, one after the other in the same rhythm. workers, room: of the service, room is its line.
     most: how many requests may wait for a thread. other(i): request i does not need the service. gate: a circuit breaker (below).
     fate(c): what becomes of a call at the service: 'hang' (no answer), 'error' or 'missing' (a no, at once), or nothing special */
  constructor(o = {}) {
    Object.assign(this, { threads: 20, rate: 50, limit: Infinity, tries: 1, workers: 8, room: 24, most: 24, slow: 1, silent: 0, gate: null, other: null, fate: null, brief: .04, keep: Infinity }, o);
    this.roll = dice(o.seed ?? 1); this.t = 0; this.later = new Later(); this.lanes = Array.from({ length: this.threads }, (_, i) => ({ i, call: null }));
    this.line = []; this.queue = []; this.open = new Set(); this.working = 0; this.age = 0; this.log = []; this.asked = this.calls = this.ok = this.cuts = this.failed = this.late = this.shed = this.spared = this.noes = 0;
    for (const n of ['onstart', 'onanswer', 'onlate', 'oncut', 'onshed', 'onspare', 'onno', 'onother']) this[n] ??= () => {}; this.arrive();
  }
  arrive() { this.later.put(this.t + 1 / this.rate, () => { this.request(); this.arrive(); }); }
  request() { const r = { n: this.asked++, at: this.t }; r.other = !!this.other?.(r.n); const free = this.lanes.find((l) => !l.call); if (free) this.take(free, r); else if (this.line.length < this.most) this.line.push(r); else { this.shed++; this.log.push({ at: this.t, what: 'shed', other: r.other }); this.onshed(r); } }
  take(lane, r, k = 1) {
    const c = lane.call = { lane, r, k, from: this.t, gone: 0, done: 0 };
    if (r.other) { this.later.put(this.t + this.brief, () => { c.done = 1; this.log.push({ at: this.t, what: 'other' }); this.onother(c); this.free(lane); }); this.onstart(c); return; }
    if (this.gate && !this.gate.may(this.t, c)) { this.spared++; c.spared = c.done = 1; this.log.push({ at: this.t, what: 'spared' }); this.onspare(c); this.free(lane); return; }
    this.calls++; this.log.push({ at: this.t, what: 'call' }); this.onstart(c); this.reach(c); if (this.limit < Infinity) this.later.put(this.t + this.limit, () => this.cut(c));
  }
  /* at the service: a worker, a place in its line, or nothing at all */
  reach(c) {
    if (this.silent) return; const f = this.fate?.(c); if (f === 'hang') return; if (f) { this.later.put(this.t + this.brief, () => { if (c.gone || c.done) return; c.done = 1; this.noes++; this.log.push({ at: this.t, what: f }); this.gate?.note(f, this.t, c); this.onno(c, f); this.free(c.lane); }); return; }
    if (this.working < this.workers) this.work(c); else if (this.queue.length < this.room) { this.queue.push(c); this.open.add(c); }
  }
  work(c) { this.working++; this.open.add(c); const age = this.age; this.later.put(this.t + need(this.roll) * this.slow, () => { if (age === this.age) this.end(c); }); }
  end(c) {
    this.working--; this.open.delete(c); const took = this.t - c.from; if (c.gone) { this.late++; this.log.push({ at: this.t, what: 'late', took }); this.onlate(c, took); } else { c.done = 1; this.ok++; this.log.push({ at: this.t, what: 'ok', took }); this.gate?.note('ok', this.t, c); this.onanswer(c, took); this.free(c.lane); }
    while (this.queue.length && this.working < this.workers) this.work(this.queue.shift());
  }
  cut(c) { if (c.done || c.gone) return; c.gone = 1; this.cuts++; this.log.push({ at: this.t, what: 'cut' }); this.gate?.note('cut', this.t, c); this.oncut(c); if (c.k < this.tries) this.take(c.lane, c.r, c.k + 1); else { this.failed++; this.log.push({ at: this.t, what: 'failed' }); this.free(c.lane); } }
  free(lane) { lane.call = null; if (this.line.length) this.take(lane, this.line.shift()); }
  /* the service says nothing any more, and what it has begun is lost */
  hush(on = 1) { this.silent = on; this.age++; this.queue = []; this.open.clear(); this.working = 0; }
  /* a new limit, for the calls that are already waiting too */
  wait(limit) { this.limit = limit; if (limit < Infinity) for (const l of this.lanes) if (l.call && !l.call.r.other) { const c = l.call; this.later.put(Math.max(this.t, c.from + limit), () => this.cut(c)); } }
  run(dt) { const end = this.t + dt, l = this.later; while (l.l.length && l.l[0][0] <= end + 1e-9) { const [t, , f] = l.take(); this.t = Math.max(this.t, t); f(); } this.t = end; if (this.keep < Infinity && this.log.length > 400) { let k = 0; while (k < this.log.length && this.log[k].at < end - this.keep) k++; if (k > 200) this.log.splice(0, k); } return this; }
  get busy() { let n = 0; for (const l of this.lanes) if (l.call) n++; return n; }
  /* calls that somebody has given up, and that the service has still to do */
  get ghosts() { return [...this.open].filter((c) => c.gone); }
  /* how often something happened in the last seconds */
  lately(what, secs = 1) { let n = 0; for (let i = this.log.length - 1; i >= 0 && this.log[i].at > this.t - secs; i--) if (this.log[i].what === what) n++; return n; }
}

/* a circuit breaker. Closed: it looks at the last `size` calls, and from `least` calls on it opens when the share of bad ones reaches `limit`.
   Open: no call. After `pause` seconds half open: `trials` calls may go. All good: closed. One bad: open, for a new pause.
   ill(what): is this a failure of the service? 'cut' (no answer in time) and 'error' are, 'missing' (no such thing) is not */
export class Breaker {
  constructor(o = {}) { Object.assign(this, { limit: .5, size: 10, least: 10, pause: 5, trials: 1, ill: (what) => what === 'cut' || what === 'error', onchange() {} }, o); this.state = 'closed'; this.since = 0; this.last = []; this.out = this.good = this.opened = 0; this.past = [[-1e9, 'closed']]; }
  go(state, t) { this.state = state; this.since = t; this.out = this.good = 0; if (state === 'closed') this.last = []; if (state === 'open') this.opened++; this.past.push([t, state]); this.onchange(state, t); }
  get bad() { return this.last.filter((q) => q.bad).length; }
  may(t, c) { if (this.state === 'open' && t - this.since >= this.pause - 1e-9) this.go('half', t); if (this.state === 'closed') return true; if (this.state === 'open' || this.out >= this.trials) return false; this.out++; c.trial = 1; return true; }
  note(what, t, c) {
    const bad = this.ill(what); if (this.state === 'half' && c.trial) { if (bad) this.go('open', t); else if (++this.good >= this.trials) this.go('closed', t); return; }
    if (this.state !== 'closed' || c.trial) return; this.last.push({ bad, what, n: c.r.n }); if (this.last.length > this.size) this.last.shift(); if (this.last.length >= this.least && this.bad / this.last.length >= this.limit - 1e-9) this.go('open', t);
  }
}

/* one request on its way through three services: who works when, and for whom? The website waits `limit`. Orders works for `own`, then asks Stock
   up to `tries` times. Stock lets the request stand in its `line`, then needs `need`. pass: one deadline travels along, and nobody works after it */
export function trace({ limit = 1, tries = 3, need: long = 1.55, pass = 0, line = 0, hop = .05, own = .15, least = .4 } = {}) {
  const end = pass ? limit : Infinity, jobs = [], sent = [{ from: 0, to: 1, at: 0, left: pass ? limit : null }]; let t = hop + own, answer = null; const b = { row: 1, from: hop, to: Infinity };
  for (let k = 1; k <= tries && t < end && answer === null; k++) {
    const give = Math.min(t + limit, end), at = t + hop, go = at + line; sent.push({ from: 1, to: 2, at: t, k, left: pass ? limit - t : null }); if (line) jobs.push({ row: 2, from: at, to: Math.min(go, end), k, waits: 1 });
    if (pass && end - go < least) { if (go < end) { sent.push({ from: 2, to: 1, at: go, no: 1 }); t = go + hop; } else t = give; jobs.push({ row: 2, from: go, to: go, k, no: 1 }); break; }
    const f = go + long; jobs.push({ row: 2, from: go, to: Math.min(f, end), k }); if (f + hop <= give) { answer = f + hop; sent.push({ from: 2, to: 1, at: f }); t = answer; } else t = give;
  }
  b.to = Math.min(t, end); jobs.push(b); const back = b.to + hop, ok = answer !== null && back <= limit; sent.push({ from: 1, to: 0, at: b.to, no: !ok }); jobs.push({ row: 0, from: 0, to: Math.min(limit, back) });
  const work = jobs.filter((j) => j.row && !j.waits); return { limit, pass, jobs, sent, ok, over: Math.max(...jobs.map((j) => j.to)), waste: (now = Infinity) => work.reduce((s, j) => s + Math.max(0, Math.min(j.to, now) - Math.max(j.from, limit)), 0) };
}
