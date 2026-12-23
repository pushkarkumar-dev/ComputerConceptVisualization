/* One narrow line, packet by packet: senders, a road, the queue of a router, the slowest link, a receiver, and answers that fly back.
   Milliseconds, Mbit/s and bytes. The same seed gives the same run, in the page and in the checker.
   A sender follows RFC 5681: it doubles its window in each round trip, then adds one packet; when three later packets have arrived, a packet
   is gone, and the window is cut, once for each round trip. CUBIC is RFC 9438. No answer at all: the timer of RFC 6298 with the 200 ms of Linux.
   The queue drops what does not fit ('tail'), or follows CoDel (RFC 8289), or FQ-CoDel with a queue for each flow (RFC 8290).
   Left out: delayed answers, the limit of the receiver, HyStart, the probe that Linux sends before the timer runs out. */
import { dice } from '../pen.js';

export const SIZE = 1500, TARGET = 5, INTERVAL = 100, QUANTUM = 1514, LEAST = 200;
const C = .4, KEEP = { reno: .5, cubic: .7 };
const queue = (f = null) => ({ f, list: [], bytes: 0, first: 0, next: 0, count: 0, last: 0, dropping: false, credit: 0, where: '' });

export class Pipe {
  /* flows: { rtt, rule: 'reno' or 'cubic' or 'deaf' (keeps its speed), speed, window: at the start, start: ms, size, end: how many packets in all,
     every: ms (a call: no window, no answers) }. tunnel: with FQ-CoDel, all flows look like one */
  constructor({ rate = 12, room = 8, how = 'tail', tunnel = false, flows = [{}], loss = 0, seed = 1, fast = 2, jitter = 0 } = {}) {
    Object.assign(this, { rate, room, how, tunnel, loss, fast, jitter, t: 0, k: 0, todo: [], flows: [], live: new Set(), busy: null, shut: 0, sent: 0, drops: 0, came: 0, since: 0, one: queue(), young: [], old: [], hear: () => {} });
    this.roll = dice(seed); flows.forEach((f) => this.join(f));
  }
  /* ---------- time ---------- */
  after(ms, fn) { const q = this.todo, e = { at: this.t + ms, k: this.k++, fn }; let i = q.push(e) - 1; while (i) { const u = (i - 1) >> 1; if (q[u].at < e.at || (q[u].at === e.at && q[u].k < e.k)) break; q[i] = q[u]; i = u; } q[i] = e; }
  pop() { const q = this.todo, top = q[0], e = q.pop(); if (!q.length) return top; let i = 0; const less = (a, b) => a.at < b.at || (a.at === b.at && a.k < b.k); for (;;) { let j = i * 2 + 1; if (j >= q.length) break; if (j + 1 < q.length && less(q[j + 1], q[j])) j++; if (!less(q[j], e)) break; q[i] = q[j]; i = j; } q[i] = e; return top; }
  run(ms) { const end = this.t + ms; while (this.todo.length && this.todo[0].at <= end) { const e = this.pop(); this.t = e.at; e.fn(); } this.t = end; return this; }
  until(ok, most = 60000) { const end = this.t + most; while (!ok(this) && this.t < end) this.run(1); return this; }
  time(size) { return size * 8 / (this.rate * 1000); }

  /* ---------- the senders ---------- */
  join(o = {}) {
    const f = { rtt: 16, rule: 'reno', window: 1, start: 0, size: SIZE, ...o, i: this.flows.length, n: 0, seq: 0, out: [], top: -1, flight: 0, lost: [], una: 0, cut: -1, cuts: 0, silent: 0, limit: Infinity, count: 0, free: 0, next: 0, have: new Set(), got: 0, base: 0, dropped: 0, wait: 0, alarm: 0, back: 1, anew: true, log: [], q: null };
    const ser = this.time(f.size), way = Math.max(1, f.rtt - ser * (1 + 1 / this.fast)); f.d1 = way * .28 + 1e-3; f.d2 = way * .3; f.d3 = way * .42; f.w = f.window; f.q = queue(f); this.flows.push(f);
    this.after(f.start, () => { f.on = true; this.note(f); if (f.every || f.rule === 'deaf') this.beat(f); else this.push(f); }); return f;
  }
  /* a call, or somebody who keeps the speed whatever happens */
  beat(f) { if (f.off) return; this.send(f, f.lost.length ? f.lost.shift() : f.seq++); this.after(f.every || f.size * 8 / (f.speed * 1000), () => this.beat(f)); }
  /* as many packets as the window allows; what is lost goes first */
  push(f) { while (!f.off && f.flight < Math.floor(f.w + 1e-9) && (f.lost.length || f.seq < (f.end ?? Infinity))) this.send(f, f.lost.length ? f.lost.shift() : f.seq++); }
  send(f, seq) {
    const ser = this.time(f.size) / this.fast, p = { f, seq, n: f.n++, size: f.size, again: seq < f.high, at: this.t, st: 'road' }; f.high = Math.max(f.high || 0, seq + 1); this.sent++;
    p.go = Math.max(this.t + (this.jitter ? this.roll() * this.jitter : 0), f.free); f.free = p.go + ser; p.in = p.go + ser + f.d1; this.live.add(p); if (!f.every) { f.out.push(p); f.flight++; if (!f.alarm) this.arm(f); } this.after(p.in - this.t, () => this.arrive(p));
  }

  /* ---------- the queue in front of the slowest link ---------- */
  arrive(p) {
    p.in = this.t; p.st = 'line'; if (this.shut > this.t) { p.slot = 0; return this.drop(p, 'shut'); } if (this.trip === p.f) { this.trip = null; return this.drop(p, 'full'); }
    if (this.how === 'fq') {
      const q = (this.tunnel ? this.flows[0] : p.f).q; q.list.push(p); q.bytes += p.size; if (!q.where) { q.where = 'young'; q.credit = QUANTUM; this.young.push(q); }
      if (this.waiting > this.room) { const fat = this.flows.map((f) => f.q).reduce((a, b) => (b.bytes > a.bytes ? b : a)); for (let k = Math.min(64, Math.ceil(fat.list.length / 2)); k > 0; k--) this.drop(this.take(fat), 'full'); }
    } else { if (this.busy && this.one.list.length >= this.room) return this.drop(p, 'full'); this.one.list.push(p); this.one.bytes += p.size; }
    if (!this.busy) this.serve(); return undefined;
  }
  get waiting() { return this.how === 'fq' ? this.flows.reduce((n, f) => n + f.q.list.length, 0) : this.one.list.length; }
  take(q) { const p = q.list.shift(); if (p) q.bytes -= p.size; return p; }
  serve() {
    const p = this.how === 'tail' ? this.take(this.one) : this.how === 'codel' ? this.codel(this.one) : this.fair(); this.busy = p || null; if (!p) return;
    p.on = this.t; p.st = 'link'; p.f.wait = p.on - p.in; this.hear('serve', p); this.after(this.time(p.size), () => { if (p.st !== 'gone') { p.off = this.t; this.came += p.size; if (this.loss && this.roll() * 100 < this.loss) this.drop(p, 'wind'); else this.after(p.f.d2, () => this.reach(p)); } this.serve(); });
  }
  /* RFC 8289, 5.5: did every packet of the last 100 ms wait longer than 5 ms? Then drop one, and the next one sooner and sooner */
  codel(q) {
    const now = this.t, look = () => { const p = this.take(q); let ok = false; if (!p) { q.first = 0; return [p, ok]; } if (now - p.in < TARGET || q.bytes <= SIZE) q.first = 0; else if (!q.first) q.first = now + INTERVAL; else if (now >= q.first) ok = true; return [p, ok]; }, law = (t) => t + INTERVAL / Math.sqrt(q.count);
    let [p, ok] = look();
    if (q.dropping) { if (!ok) q.dropping = false; while (now >= q.next && q.dropping) { this.drop(p, 'codel'); q.count++; [p, ok] = look(); if (!ok) q.dropping = false; else q.next = law(q.next); } }
    else if (ok) { this.drop(p, 'codel'); [p] = look(); q.dropping = true; const d = q.count - q.last; q.count = d > 1 && now - q.next < 16 * INTERVAL ? d : 1; q.next = law(now); q.last = q.count; }
    return p;
  }
  /* RFC 8290, 4.2: new queues first, then the others in turn, about one packet each */
  fair() {
    for (;;) {
      const list = this.young.length ? this.young : this.old, q = list[0]; if (!q) return null; if (q.credit <= 0) { q.credit += QUANTUM; list.shift(); q.where = 'old'; this.old.push(q); continue; }
      const p = this.codel(q); if (!p) { list.shift(); if (list === this.young) { q.where = 'old'; this.old.push(q); } else q.where = ''; continue; } q.credit -= p.size; return p;
    }
  }
  drop(p, why) { this.live.delete(p); this.drops++; p.f.dropped++; p.st = 'gone'; p.why = why; this.hear('drop', p); }
  /* another rule while packets wait: they keep their order and their stamps */
  change(how, tunnel = false) {
    const all = [this.one, ...this.flows.map((f) => f.q)].flatMap((q) => q.list).sort((a, b) => a.in - b.in); this.one = queue(); this.young = []; this.old = []; for (const f of this.flows) f.q = queue(f); this.how = how; this.tunnel = tunnel;
    for (const p of all) { const q = how !== 'fq' ? this.one : (tunnel ? this.flows[0] : p.f).q; q.list.push(p); q.bytes += p.size; if (how === 'fq' && !q.where) { q.where = 'old'; q.credit = QUANTUM; this.old.push(q); } }
  }
  /* the bridge is gone for a while: what waits or arrives is lost */
  close(ms) { this.shut = this.t + ms; for (const q of [this.one, ...this.flows.map((f) => f.q)]) { q.list.forEach((p, i) => { p.slot = i; }); while (q.list.length) this.drop(this.take(q), 'shut'); } for (const p of [...this.live]) if (p.st === 'link' && this.t - p.on < this.time(p.size) + p.f.d2 * .3) this.drop(p, 'shut'); }

  /* ---------- the receiver answers every packet: I have everything up to here ---------- */
  reach(p) {
    const f = p.f; if (p.st === 'gone') return; p.late = this.t - p.go; if (p.seq >= f.next && !f.have.has(p.seq)) f.got++; if (p.seq === f.next) { f.next++; while (f.have.delete(f.next)) f.next++; } else if (p.seq > f.next) f.have.add(p.seq); p.dup = p.seq > f.next; p.ack = f.next; p.st = 'back'; p.home = this.t; this.hear('reach', p); if (f.every) { this.live.delete(p); return; }
    this.after(f.d3, () => this.answer(p));
  }
  answer(p) {
    const f = p.f; this.live.delete(p); if (p.done) { const i = f.lost.indexOf(p.seq); if (i >= 0) f.lost.splice(i, 1); return; } p.done = 1; f.flight--; f.top = Math.max(f.top, p.n); f.back = 1;
    if (!p.again) { const r = this.t - p.at; if (f.rttNow === undefined) { f.srtt = r; f.dev = r / 2; } else { f.dev += (Math.abs(r - f.srtt) - f.dev) / 4; f.srtt += (r - f.srtt) / 8; } f.rttNow = r; }
    let gone = null; while (f.out.length && (f.out[0].done || f.out[0].n <= f.top - 3)) { const q = f.out.shift(); if (q.done) continue; q.done = 2; gone ||= { size: f.flight + 1, q }; f.flight--; f.lost.push(q.seq); if (q.n > f.cut) this.less(f, gone.size); }
    const more = p.ack > f.una; if (more) f.una = p.ack; this.hear('answer', p); if (more && p.n > f.cut && !gone) this.more(f); this.arm(f); if (f.rule !== 'deaf') this.push(f);
  }
  /* ---------- the window ---------- */
  more(f) {
    if (f.w < f.limit) f.w += 1;
    else if (f.rule === 'cubic') {
      if (f.anew) { f.anew = false; f.epoch = this.t; f.K = 0; f.wmax = f.prior = f.est = f.w; }      // no loss before, or a timeout: RFC 9438, 4.8 and 4.10
      const T = (this.t - f.epoch) / 1000, at = (s) => C * (s - f.K) ** 3 + f.wmax, aim = Math.min(1.5 * f.w, Math.max(f.w, at(T + f.srtt / 1000))); f.est += (f.est >= f.prior ? 1 : 3 * .3 / 1.7) / f.w; f.w = at(T) < f.est ? Math.max(f.w, f.est) : f.w + (aim - f.w) / f.w;
    } else if (++f.count >= f.w) { f.count = 0; f.w += 1; } this.note(f);
  }
  /* a loss: half of what is on the way (RFC 5681, equation 4), or 70 percent of it (RFC 9438, 4.6) */
  less(f, size) {
    f.cut = f.n - 1; f.cuts++; f.count = 0; if (f.rule === 'deaf') return; f.before = size; const w = Math.max(2, f.rule === 'cubic' ? size * KEEP.cubic : Math.floor(size * KEEP.reno)); f.prior = f.w; f.wmax = f.wmax > f.w ? f.w * (1 + KEEP.cubic) / 2 : f.w; f.w = f.limit = f.est = w; f.epoch = this.t; f.K = Math.cbrt(Math.max(0, f.wmax - w) / C); f.anew = false; this.note(f, 1); this.hear('cut', f);
  }
  /* no answer for too long: everything on the way is lost, and the sender starts again with one packet */
  get least() { return LEAST; }
  rto(f) { return f.srtt === undefined ? 1000 : f.srtt + Math.max(LEAST, 4 * f.dev); }
  arm(f) { const id = f.alarm = f.flight ? ++this.k : 0; if (!id || f.rule === 'deaf') return; f.due = this.t + this.rto(f) * f.back; this.after(f.due - this.t, () => { if (f.alarm === id) this.wake(f); }); }
  wake(f) {
    f.silent++; f.back = Math.min(64, f.back * 2); const w = Math.max(2, Math.floor(f.flight / 2)); if (f.back === 2) f.limit = w; for (const p of f.out) if (!p.done) { p.done = 2; f.lost.push(p.seq); } f.lost.sort((a, b) => a - b); f.out = []; f.flight = 0; f.cut = f.n - 1; f.before = f.w; f.w = 1; f.count = 0; f.anew = true; this.note(f, 2); this.hear('silence', f); f.alarm = 0; this.push(f);
  }
  /* the window over time, for the curve: [time, window, why] */
  note(f, why = 0) { const l = f.log, z = l.at(-1); if (why || !z || Math.abs(z[1] - f.w) >= .5) { if (z && why) l.push([this.t, z[1], 0]); l.push([this.t, f.w, why]); if (l.length > 4000) l.splice(0, 1000); } }

  /* ---------- what came through since the last mark ---------- */
  mark() { this.since = this.t; this.came = 0; for (const f of this.flows) f.base = f.got; return this; }
  speed(f) { return this.t > this.since ? (f.got - f.base) * f.size * 8 / (this.t - this.since) / 1000 : 0; }
  get used() { return this.t > this.since ? Math.min(1, this.came * 8 / (this.t - this.since) / 1000 / this.rate) : 0; }
}

/* ---------- for the scenes: a run that goes on at a pace ----------
   x: { sim, pace: milliseconds of the run in one second, speed: the same, now, aim(x): what the step waits for }. When that has happened the run slows
   down and stands still. markAt: count from this moment on; stopAt: not further than this */
export function ride(x, dt) {
  const s = x.sim; if (x.aim?.(x)) x.halt = true; x.speed = x.halt ? (x.sharp ? 0 : x.speed * Math.exp(-dt * 9)) : x.speed + (x.pace - x.speed) * (1 - Math.exp(-dt * 6));
  let ms = Math.min(x.speed * dt, (x.stopAt ?? Infinity) - s.t); if (x.markAt > s.t && s.t + ms >= x.markAt) { ms -= x.markAt - s.t; s.run(x.markAt - s.t); s.mark(); x.marked = 1; } s.run(Math.max(0, ms));
}
export const go = (pace, aim, o = {}) => ({ do: [[0, (x) => { x.pace = pace; x.aim = aim; x.halt = false; x.sharp = 0; x.markAt = x.stopAt = undefined; Object.assign(x, typeof o === 'function' ? o(x) : o); }]], secs: 1, until: (x) => x.halt && x.speed < .02 * pace });
export const once = (f) => { let v; return () => (v ??= f()); };
