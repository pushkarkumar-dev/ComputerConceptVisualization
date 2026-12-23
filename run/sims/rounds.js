/* Machines that sell tickets, in rounds. In a round each of them sells one ticket, all at the same time. Then each writes its sale into the one
   book, one after another. Then each tells it to everybody who keeps a copy of the seat plan, message after message on the network they share.
   That is the case for which the Universal Scalability Law is exact (Gunther, arXiv 0808.1431: everybody asks at the same time). */
import { dice } from '../pen.js';

export const SELL = 100, WRITE = 2, TELL = .4;                                                          // milliseconds
export const shop = (o = {}) => ({ n: 1, write: WRITE, tell: 0, group: 0, sell: SELL, ...o });
/* who shares a book and tells each other: one crew, or groups that have nothing to do with each other */
export const crews = (s) => (s.group && s.group < s.n ? Array.from({ length: Math.ceil(s.n / s.group) }, (_, i) => Math.min(s.group, s.n - i * s.group)) : [s.n]), size = (s) => crews(s)[0];
const add = (l) => l.reduce((a, b) => a + b, 0), took = (s, m) => s.sell + m * s.write + m * (m - 1) * s.tell;
export const pairs = (s) => add(crews(s).map((m) => m * (m - 1) / 2)), messages = (s) => (s.tell ? 2 * pairs(s) : 0);
export const line = (s) => size(s) * s.write, chat = (s) => size(s) * (size(s) - 1) * s.tell;           // the longest wait for the book, and the time for all messages of a group
export const round = (s) => took(s, size(s)), alone = (s) => SELL + s.write;
export const times = (s) => add(crews(s).map((m) => m * alone(s) / took(s, m)));                        // how many times the work of one machine

/* the k-th message among m machines: first everybody tells its neighbour, then the one after that, and so on */
export const message = (k, m) => [k % m, (k % m + 1 + Math.floor(k / m)) % m];
/* what has happened in a round after t milliseconds, in a crew of m: 0..1 of the selling, how many are in the book, how many messages are sent (with the part that is on its way) */
export const now = (s, t, m = size(s)) => ({ sold: Math.min(1, t / s.sell), wrote: s.write ? Math.max(0, Math.min(m, (t - s.sell) / s.write + 1e-6)) : t >= s.sell ? m : 0, told: s.tell ? Math.max(0, Math.min(m * (m - 1), (t - s.sell - m * s.write) / s.tell + 1e-6)) : 0 });

/* the law: a is the share of the time in line, b the share for one message */
export const law = (n, a, b) => n / (1 + a * (n - 1) + b * n * (n - 1)), alpha = (s) => s.write / alone(s), beta = (s) => s.tell / alone(s);
export const top = (a, b) => (b > 1e-9 ? Math.sqrt(Math.max(0, 1 - a) / b) : Infinity);
/* the best whole number of machines, by trying them all */
export function best(s, max = 64) { let at = 1; for (let n = 1; n <= max; n++) if (times({ ...s, n }) > times({ ...s, n: at }) + 1e-9) at = n; return at; }

/* a test run with random times: tickets a second. uneven: the selling itself takes up to that much longer or shorter, and the round waits for the last one */
const KEPT = new Map();
export function measure(s, { rounds = 300, seed = 1, uneven = 0 } = {}) {
  const key = [s.n, s.write, s.tell, s.group, rounds, seed, uneven].join(); if (KEPT.has(key)) return KEPT.get(key);
  const r = dice(seed * 7919 + s.n * 31), some = (mean) => -mean * Math.log(1 - r()), m = size(s); let time = 0;
  for (let k = 0; k < rounds; k++) { let last = uneven ? 0 : SELL; if (uneven) for (let i = 0; i < m; i++) last = Math.max(last, SELL * (1 + uneven * (2 * r() - 1))); time += last; for (let i = 0; i < m; i++) time += some(s.write); if (s.tell) for (let i = 0; i < m * (m - 1); i++) time += some(s.tell); }
  const v = s.n * rounds / time * 1000; KEPT.set(key, v); return v;
}
/* both shares from tests, [[machines, times the work of one], …]: n / c - 1 = a (n - 1) + b n (n - 1), with the smallest squares */
export function fit(points) {
  let A = 0, B = 0, C = 0, P = 0, Q = 0; for (const [n, c] of points) { const x = n - 1, y = n * (n - 1), d = n / c - 1; A += x * x; B += x * y; C += y * y; P += x * d; Q += y * d; }
  const det = A * C - B * B; return { a: Math.max(0, (P * C - Q * B) / det), b: Math.max(0, (Q * A - P * B) / det) };
}
export const tests = (list, s, o) => { const one = measure({ ...s, n: 1 }, o); return list.map((n) => [n, measure({ ...s, n }, o) / one]); };
