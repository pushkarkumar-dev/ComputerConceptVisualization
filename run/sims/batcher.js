/* One GPU that answers requests in boxes. A box leaves when it is full, or when its first request has waited long enough, and the GPU is free.
   These are the two settings of every serving system: max_batch_size and batch_timeout_micros in TensorFlow Serving
   (https://github.com/tensorflow/serving/blob/master/tensorflow_serving/batching/README.md). Times are milliseconds.
     rate  requests a second, at random moments      most  places in a box      wait  the longest wait for others      ready  always full: training
   How long a pass takes was measured, with short texts and a small language model on the GPU of an Apple M1 Ultra: 6.3 ms for one text,
   16.6 ms for 32 (https://pushkarkumar-dev.github.io/system-design-labs/embedding-pipeline/). In between and up to 64: a straight line. */
import { dice } from '../pen.js';

export const ONE = 6.3, MANY = 16.6, AT = 32;
export const pass = (n) => ONE + (MANY - ONE) * (n - 1) / (AT - 1);
/* what one GPU can answer in a second when every box is full */
export const most = (n) => n / pass(n) * 1000;

export class Batcher {
  constructor({ rate = 100, most = 32, wait = 5, ready = false, seed = 3 } = {}) { Object.assign(this, { rate, most, wait, ready }); this.r = dice(seed); this.t = 0; this.ids = 0; this.next = ready ? 0 : this.gap(); this.line = []; this.gpu = null; this.out = []; this.events = []; this.busy = 0; this.count = 0; this.boxes = 0; if (ready) this.refill(); }
  gap() { return -Math.log(1 - this.r()) * 1000 / this.rate; }
  come(at) { const q = { id: ++this.ids, at }; this.line.push(q); this.events.push({ kind: 'in', q }); return q; }
  refill() { while (this.line.length < this.most) this.come(this.t); }
  /* when may the next box leave? Infinity: something has to happen first */
  get due() { if (this.gpu || !this.line.length) return Infinity; if (this.line.length >= this.most) return this.t; return Math.max(this.t, this.line[0].at + this.wait); }
  leave() { const l = this.line.splice(0, this.most), took = pass(l.length); this.gpu = { l, from: this.t, to: this.t + took, n: l.length, id: ++this.boxes }; for (const q of l) q.left = this.t; this.events.push({ kind: 'go', box: this.gpu }); if (this.ready) this.refill(); }
  done() { const { l, from, to } = this.gpu; this.busy += to - from; for (const q of l) { q.to = to; this.out.push(q); } this.count += l.length; this.events.push({ kind: 'done', box: this.gpu }); this.gpu = null; if (this.out.length > 3000) this.out.splice(0, this.out.length - 2000); }
  /* by hand: this batch leaves now, or the GPU stands still for a while */
  send() { if (!this.gpu && this.line.length) this.leave(); }
  pause(ms) { if (this.gpu) this.gpu.to += ms; else this.gpu = { l: [], from: this.t, to: this.t + ms, n: 0, id: this.boxes }; this.gpu.stop = this.t + ms; }
  /* on to the time `end`, one event after the other */
  run(end) {
    for (let k = 0; k < 2e6; k++) {
      const a = this.ready ? Infinity : this.next, b = this.gpu ? this.gpu.to : Infinity, c = this.due, t = Math.min(a, b, c); if (t > end) break;
      this.t = Math.max(this.t, t); if (b === t) this.done(); else if (a === t) { this.come(a); this.next = a + this.gap(); } else this.leave();
    } this.t = Math.max(this.t, end); return this;
  }
}
export const lag = (q) => q.to - q.at;
/* the value that p of 100 stay under, nearest rank */
export function rank(list, p) { if (!list.length) return 0; const l = [...list].sort((a, b) => a - b); return l[Math.max(0, Math.ceil(l.length * p / 100) - 1)]; }
/* n answers with these settings: how full the boxes are, how long people wait, whether the line outside keeps growing */
export function measure(o, n = 4000) {
  const s = new Batcher({ ...o, seed: o.seed ?? 3 }), l = []; let boxes = 0, end = 0, half = 0; const span = n / (o.ready ? most(o.most) : o.rate) * 1000;
  for (let k = 1; k <= 40; k++) { s.run(span * k / 40); for (const e of s.events) if (e.kind === 'done') { boxes++; for (const q of e.box.l) l.push(lag(q)); end = e.box.to; } s.events = []; if (k === 20) half = s.line.length; }
  return { n: l.length, size: l.length / Math.max(1, boxes), mean: l.reduce((a, b) => a + b, 0) / Math.max(1, l.length), p50: rank(l, 50), p99: rank(l, 99), max: Math.max(0, ...l), rate: l.length / span * 1000, busy: s.busy / Math.max(end, 1), line: s.line.length, grows: s.line.length > 1.5 * half + 2 * o.most + 5 };
}
