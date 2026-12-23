/* A browser loads a page of many files, packet by packet: over six connections with HTTP/1.1, over one with HTTP/2, or over one with HTTP/3.
   Every connection is a small TCP: it starts with ten packets in flight (RFC 6928), one more for every receipt, half of it after a loss (RFC 5681),
   takes a packet for lost when three later ones have arrived, or after two round trips without a receipt (RFC 8985), and hands over its bytes in order.
     http    1, 2 or 3       files, size   so many files of so many packets       rtt   a round trip in ms       gap   the line carries one packet every gap ms
     loss    the chance of every packet to vanish, rolled with seed               lose  or exactly these packets, counted from 0 in the order of sending
   Simplified: all connections are open already, questions and receipts never get lost, the queue in front of the line has no end, and HTTP/3 differs only in the order it hands over. */
import { dice } from '../pen.js';
export class Load {
  constructor(o = {}) {
    this.o = { http: 2, files: 36, size: 2, rtt: 100, gap: 2, loss: 0, seed: 1, lose: [], conns: 6, ...o }; const { http, files, conns, rtt } = this.o, n = http === 1 ? conns : 1; this.roll = dice(this.o.seed); this.heap = []; this.seq = 0; this.now = 0; this.free = 0; this.count = 0;
    Object.assign(this, { packets: [], asks: [], cuts: [], win: Array.from({ length: n }, () => [[0, 10]]), done: Array(files).fill(Infinity), have: Array(files).fill(0), next: 0 }); this.c = Array.from({ length: n }, (_, id) => ({ id, queue: [], sent: [], window: 10, edge: Infinity, flying: 0, wall: -1, order: 0, number: 0, here: [], hand: 0, beat: 0 }));
    if (http === 1) this.c.forEach((c) => this.ask(c)); else { for (let f = 0; f < files; f++) this.asks.push({ c: 0, file: f, at: 0, till: rtt / 2 }); this.next = files; this.at(rtt / 2, 'mix', this.c[0]); }
    let guard = 0; while (this.heap.length && guard++ < 60000) { const e = this.pop(); this.now = e.t; this[e.do](e.a, e.b); } this.end = Math.max(...this.done);
  }
  /* a heap: the next event first */
  at(t, fn, a, b) { const h = this.heap, e = { t, n: this.seq++, do: fn, a, b }; let i = h.push(e) - 1; while (i) { const p = (i - 1) >> 1; if (h[p].t < e.t || (h[p].t === e.t && h[p].n < e.n)) break; h[i] = h[p]; i = p; } h[i] = e; }
  pop() { const h = this.heap, top = h[0], e = h.pop(); if (h.length) { let i = 0; for (;;) { let k = 2 * i + 1; if (k >= h.length) break; if (k + 1 < h.length && (h[k + 1].t < h[k].t || (h[k + 1].t === h[k].t && h[k + 1].n < h[k].n))) k++; if (e.t < h[k].t || (e.t === h[k].t && e.n < h[k].n)) break; h[i] = h[k]; i = k; } h[i] = e; } return top; }

  /* the browser asks. HTTP/1.1: the next file when this connection has its last one. HTTP/2 and 3: everything at once, and the server mixes */
  ask(c) { if (this.next >= this.o.files) return; const file = this.next++; this.asks.push({ c: c.id, file, at: this.now, till: this.now + this.o.rtt / 2 }); this.at(this.now + this.o.rtt / 2, 'answer', c, file); }
  answer(c, file) { for (let i = 0; i < this.o.size; i++) c.queue.push({ file, i, number: c.number++ }); this.push(c); }
  mix(c) { const { files, size } = this.o; for (let i = 0; i < size; i++) for (let file = 0; file < files; file++) c.queue.push({ file, i, number: c.number++ }); this.push(c); }

  /* the server sends as much as the window allows, one packet behind the other into the line that all connections share */
  push(c) { while (c.queue.length && c.flying < Math.floor(c.window)) this.fly(c, c.queue.shift()); }
  fly(c, q) {
    const at = Math.max(this.now, this.free), n = this.count++; this.free = at + this.o.gap; const lost = this.o.lose.includes(n) || (this.o.loss > 0 && this.roll() < this.o.loss), s = { ...q, c: c.id, n, order: c.order++, at, till: at + this.o.rtt / 2, lost, use: Infinity }; this.packets.push(s); c.sent.push(s); c.flying++;
    if (!lost) this.at(s.till, 'land', c, s); this.at(at + this.o.rtt * 2, 'watch', c, s);
  }
  land(c, s) {
    this.at(this.now + this.o.rtt / 2, 'receipt', c, s); if (c.here[s.number]) { s.use = this.now; return; } c.here[s.number] = s; const give = (q) => { q.use = this.now; if (++this.have[q.file] === this.o.size) { this.done[q.file] = this.now; if (this.o.http === 1) this.ask(c); } };
    if (this.o.http === 3) { give(s); return; } while (c.here[c.hand]) give(c.here[c.hand++]);      // a file is complete when all its pieces are there: their order within it does not change that moment
  }
  receipt(c, s) { c.beat = this.now; if (!s.ok) { s.ok = true; if (!s.told) c.flying--; c.window += c.window < c.edge ? 1 : 1 / c.window; this.win[c.id].push([this.now, c.window]); } for (const q of c.sent) { if (q.order > s.order - 3) break; if (!q.ok && !q.told) this.missing(c, q); } while (c.sent.length && (c.sent[0].ok || c.sent[0].told)) c.sent.shift(); this.push(c); }
  watch(c, s) { if (s.ok || s.told) return; if (this.now - Math.max(c.beat, s.at) < this.o.rtt * 2 - 1e-6) { this.at(Math.max(c.beat, s.at) + this.o.rtt * 2, 'watch', c, s); return; } this.missing(c, s); this.push(c); }
  /* the first lost packet of a window goes out again at once, and the window is halved. Further ones wait for room in it (RFC 5681, section 3.2) */
  missing(c, q) { const back = { file: q.file, i: q.i, number: q.number, again: 1 }; q.told = this.now; c.flying--; if (q.order > c.wall) { c.wall = c.order - 1; c.edge = Math.max(2, c.window / 2); this.cuts.push({ c: c.id, at: this.now, from: c.window, to: c.edge }); c.window = c.edge; this.win[c.id].push([this.now, c.window]); this.fly(c, back); } else c.queue.unshift(back); }

  /* how many packets connection c may have on the way at this moment */
  window(c, ms) { let w = 10; for (const [at, n] of this.win[c]) { if (at > ms) break; w = n; } return Math.floor(w); }
  /* the pieces of a file: when each one arrived, and when HTTP got it */
  pieces(file) { if (!this.byFile) { this.byFile = Array.from({ length: this.o.files }, () => []); for (const q of this.packets) if (!q.lost && !this.byFile[q.file][q.i]) this.byFile[q.file][q.i] = q; } return this.byFile[file]; }
  /* the share of the time in which not a single packet is on its way to the browser */
  quiet() { let to = 0, gap = 0; for (const q of [...this.packets].sort((a, b) => a.at - b.at)) { if (q.at > to) gap += q.at - to; to = Math.max(to, q.till); } return gap / this.end; }
  /* how many packets left in each round trip after the questions had arrived */
  rounds() { const list = []; for (const q of this.packets) { const k = Math.floor((q.at - this.o.rtt / 2) / this.o.rtt + 1e-9); list[k] = (list[k] || 0) + 1; } return Array.from(list, (n) => n || 0); }
  /* packets that have arrived and lie there because an earlier one is missing */
  held(ms) { return this.packets.filter((q) => !q.lost && q.till <= ms && q.use > ms); }
  /* files that had to wait for a packet that was not theirs, or for their own lost one */
  late() { const own = new Set(this.packets.filter((q) => q.lost).map((q) => q.file)), all = new Set(this.packets.filter((q) => Number.isFinite(q.use) && !q.lost && q.use > q.till + 1e-6).map((q) => q.file)); return { own: own.size, others: [...all].filter((f) => !own.has(f)).length }; }
}
/* the number of the next packet that can still get lost: it has not left, or a moment ago. null when all have passed */
export const nextOf = (l, ms) => l.packets.filter((q) => q.at > ms - l.o.rtt / 5 && !q.lost).reduce((n, q) => (n === null ? q.n : Math.min(n, q.n)), null);
/* the mean time of a page over many loads, a few at a time so that no frame of the picture has to wait: mean.step() until it gives true */
const known = new Map();      // a load that was counted once does not have to be counted again
export const seedOf = (k) => 1 + k * 7919;
export class Mean {
  constructor(o, n = 40) { this.o = { ...o, http: o.http === 3 ? 2 : o.http }; this.n = n; this.sum = 0; this.k = 0; const id = JSON.stringify(this.o); if (!known.has(id)) { if (known.size > 400) known.clear(); known.set(id, []); } this.ends = known.get(id); }      // the last piece of a page comes at the same moment with 2 and with 3
  step(times = 1) { while (times-- > 0 && this.k < this.n) { this.sum += this.ends[this.k] ??= new Load({ ...this.o, seed: seedOf(this.k) }).end; this.k++; } return this.k >= this.n; }
  get value() { return this.k ? this.sum / this.k : null; }
  static of(o, n) { const m = new Mean(o, n); m.step(n); return m.value; }
}
