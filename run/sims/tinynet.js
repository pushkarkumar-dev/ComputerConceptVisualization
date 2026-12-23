/* A network with 33 numbers that learns taxi rides: does this ride take more than 20 minutes? Two inputs (the hour it starts, how far it
   goes), 8 neurons, one answer. Everything is computed: forward, back, Adam (https://arxiv.org/abs/1412.6980). The same dice every time.
     w  the weights      g  the gradient of the last batch      m, v  Adam's two running averages: of the gradient, and of its square */
import { dice, clamp, lerp } from '../pen.js';

export const HIDDEN = 8, SIZE = HIDDEN * 4 + 1, KM = 20, LONG = 20, BATCH = 64;      // 33 numbers: for each neuron two weights in, a bias, a weight out; and the last bias. LONG: minutes
/* the city: how fast a taxi gets on, in km an hour. Two rush hours, around 8 and 18 o'clock */
export const speed = (h) => 40 - 25 * Math.exp(-(((h - 8) / 2) ** 2)) - 25 * Math.exp(-(((h - 18) / 2.3) ** 2)) - 5 * Math.exp(-(((h - 13) / 6) ** 2));
/* so far you get in 20 minutes at this hour: the true line */
export const reach = (h) => speed(h) * LONG / 60;
/* rides: { h, km, min, y: 1 when it took more than 20 minutes }. Traffic lights and luck make each one a little faster or slower */
export function rides(n, seed) {
  const r = dice(seed), normal = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
  return Array.from({ length: n }, () => { const h = r() * 24, km = .8 + r() * (KM - 1.2), min = km / speed(h) * 60 * Math.exp(normal() * .07); return { h, km, min, y: min > LONG ? 1 : 0 }; });
}
/* what other code makes of a ride on its way to the model: hours that run ahead, miles instead of km */
export const MILE = 1.609344;
export const seen = (q, { ahead = 0, miles = 0 } = {}) => ({ h: ((q.h + ahead) % 24 + 24) % 24, km: q.km / lerp(1, MILE, miles), y: q.y });

const X1 = (h) => (h - 12) / 6, X2 = (km) => (km - 10) / 5, sig = (z) => 1 / (1 + Math.exp(-z)), zeros = () => new Float64Array(SIZE);
export function fresh(seed = 2) { const r = dice(seed), w = zeros(), any = (k) => (r() * 2 - 1) * k; for (let j = 0; j < HIDDEN; j++) { w[j * 4] = any(1.1); w[j * 4 + 1] = any(1.1); w[j * 4 + 2] = any(.8); w[j * 4 + 3] = any(.7); } return { w, g: zeros(), m: zeros(), v: zeros(), t: 0, loss: 0 }; }
export const copy = (n) => ({ ...n, w: n.w.slice(), g: n.g.slice(), m: n.m.slice(), v: n.v.slice() });
/* what one neuron says about a ride, -1 to 1 */
export const neuron = (w, j, h, km) => Math.tanh(w[j * 4] * X1(h) + w[j * 4 + 1] * X2(km) + w[j * 4 + 2]);
/* forward. Above 0 it says: more than 20 minutes */
export function score(w, h, km) { const a = X1(h), b = X2(km); let z = w[SIZE - 1]; for (let i = 0; i < SIZE - 1; i += 4) z += w[i + 3] * Math.tanh(w[i] * a + w[i + 1] * b + w[i + 2]); return z; }
export const says = (w, q) => (score(w, q.h, q.km) > 0 ? 1 : 0);
export const right = (w, list, skew) => list.reduce((n, q) => n + (says(w, skew ? seen(q, skew) : q) === q.y ? 1 : 0), 0) / list.length;
/* its line: from how many km on it says "more than 20 minutes" at this hour. KM when it never does */
export function edge(w, h) { let a = 0, step = .25; while (a < KM && score(w, h, a) <= 0) a += step; if (a >= KM) return KM; let lo = Math.max(0, a - step); for (let i = 0; i < 20; i++) { const m = (lo + a) / 2; if (score(w, h, m) > 0) a = m; else lo = m; } return a; }
/* the hours where the line has a valley, at least `deep` km below both of its sides */
export function valleys(w, deep = 1.5) { const y = Array.from({ length: 97 }, (_, i) => edge(w, i / 4)), l = []; for (let i = 1; i < 96; i++) { if (y[i] > y[i - 1] || y[i] >= y[i + 1]) continue; let a = i, b = i; while (a > 0 && y[a - 1] >= y[i] && y[a] < y[i] + deep) a--; while (b < 96 && y[b + 1] >= y[i] && y[b] < y[i] + deep) b++; if (y[a] >= y[i] + deep && y[b] >= y[i] + deep) l.push(i / 4); } return l; }

/* one step of learning: a batch goes forward, the error goes back, every weight moves a little */
export function back(net, batch) {
  const { w, g } = net, a = new Float64Array(HIDDEN); g.fill(0); let loss = 0;
  for (const q of batch) {
    const x1 = X1(q.h), x2 = X2(q.km); let z = w[SIZE - 1]; for (let j = 0, i = 0; j < HIDDEN; j++, i += 4) { a[j] = Math.tanh(w[i] * x1 + w[i + 1] * x2 + w[i + 2]); z += w[i + 3] * a[j]; }
    const p = sig(z), e = p - q.y; loss -= Math.log(clamp(q.y ? p : 1 - p, 1e-9, 1)); g[SIZE - 1] += e;
    for (let j = 0, i = 0; j < HIDDEN; j++, i += 4) { const d = e * w[i + 3] * (1 - a[j] * a[j]); g[i] += d * x1; g[i + 1] += d * x2; g[i + 2] += d; g[i + 3] += e * a[j]; }
  }
  for (let i = 0; i < SIZE; i++) g[i] /= batch.length; net.loss = loss / batch.length; return net;
}
export const RATE = .03;
export function adam(net) { net.t++; const { w, g, m, v, t } = net, c1 = 1 - .9 ** t, c2 = 1 - .999 ** t; for (let i = 0; i < SIZE; i++) { m[i] = .9 * m[i] + .1 * g[i]; v[i] = .999 * v[i] + .001 * g[i] * g[i]; w[i] -= RATE * (m[i] / c1) / (Math.sqrt(v[i] / c2) + 1e-8); } return net; }

/* a whole course of learning. at(k): the network after k steps, also between two of them. Every ride comes once, then they are shuffled again */
export class Course {
  constructor(list, { seed = 2, from = null } = {}) { this.list = list; this.per = Math.floor(list.length / BATCH); this.rounds = []; this.marks = [from ? { ...fresh(), w: from.slice() } : fresh(seed)]; this.last = null; }
  /* which rides are in the box of step t */
  box(t) { const n = Math.floor(t / this.per), at = t % this.per * BATCH; if (!this.rounds[n]) { const r = dice(5 + n * 97), o = this.list.map((_, i) => i); for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } this.rounds[n] = o; } return this.rounds[n].slice(at, at + BATCH); }
  go(net, steps) { for (let k = 0; k < steps; k++) adam(back(net, this.box(net.t).map((i) => this.list[i]))); return net; }
  at(k) {
    const i = Math.floor(k), f = k - i, n = Math.floor(i / 10); while (this.marks.length <= n) this.marks.push(this.go(copy(this.marks.at(-1)), 10));
    if (this.last?.i !== i) { const a = this.go(copy(this.marks[n]), i - n * 10); this.last = { i, a, b: null }; } const { a } = this.last; if (!f) return a; const b = (this.last.b ||= this.go(copy(a), 1)), mix = (x) => a[x].map((y, q) => lerp(y, b[x][q], f)); return { w: mix('w'), g: mix('g'), m: mix('m'), v: mix('v'), t: k };
  }
}

/* bytes in memory for a model with n weights. Learning with Adam: the weight, its gradient and two averages, 4 bytes each. Answering: only the
   weight, 2 bytes. What the layers give for each example comes on top (ZeRO, https://arxiv.org/abs/1910.02054, section 3) */
export const PARTS = ['weights', 'gradient', 'average 1', 'average 2'];
export const memory = (n, learning, bytes = learning ? 4 : 2) => n * bytes * (learning ? PARTS.length : 1);
/* a number as 2 bytes can hold it (16 bit floating point: 11 digits of the number itself) */
export const half = (v) => { if (!v) return 0; const u = 2 ** (Math.max(-14, Math.floor(Math.log2(Math.abs(v)))) - 10); return Math.round(v / u) * u; };
