/* A shop with clerks, minute by minute. People come at random, stand in one line or in a line for each clerk, and are served for a random time,
   one minute on average: the queue that books call M/M/1, or M/M/c with more clerks. On the dot (even) everybody comes and goes like clockwork. */
import { dice } from '../pen.js';

/* lines: 'one' for all clerks; 'each' clerk has a line and people pick one without looking; 'short' they take the shortest. start: people who are there at the beginning */
export const plan = (o = {}) => ({ clerks: 1, load: .5, lines: 'one', even: 0, seed: 1, start: 0, per: 0, ...o });
export function open(o) {
  const s = plan(o), a = dice(s.seed * 7919 + 1), b = dice(s.seed * 104729 + 2), c = dice(s.seed * 1299709 + 3), some = (r, mean) => (s.even ? mean : -mean * Math.log(1 - r()));
  const q = { s, t: 0, n: 0, id: 0, lines: Array.from({ length: s.lines === 'one' ? 1 : s.clerks }, () => []), desk: Array(s.clerks).fill(null), done: 0, begun: 0, waits: 0, stood: 0, area: 0, busy: 0, split: 0, longest: 0, bins: [], gone: [], gap: () => some(a, 1 / (s.load * s.clerks)), need: () => some(b, 1), pick: () => Math.floor(c() * s.clerks) };
  for (let i = 0; i < s.start; i++) come(q); q.next = q.gap(); return q;
}
const serve = (q, k, p) => { p.start = q.t; p.end = q.t + p.need; p.desk = k; q.desk[k] = p; q.begun++; q.waits += q.t - p.came; if (q.t > p.came + 1e-9) q.stood++; };
function come(q) {
  const { s } = q, p = { id: q.id++, came: q.t, need: q.need() }, there = (k) => q.lines[k].length + (q.desk[k] ? 1 : 0); let k = 0; q.n++; q.longest = Math.max(q.longest, q.n);
  if (s.lines === 'one') k = q.desk.findIndex((d) => !d); else { if (s.lines === 'each') k = q.pick(); else for (let i = 1; i < s.clerks; i++) if (there(i) < there(k)) k = i; if (q.desk[k]) { q.lines[k].push(p); return; } }
  if (k < 0) q.lines[0].push(p); else serve(q, k, p);
}
function leave(q, k) { const p = q.desk[k], next = q.lines[q.s.lines === 'one' ? 0 : k]; q.desk[k] = null; q.n--; q.done++; if (!q.s.quiet) { q.gone.push(p); if (q.gone.length > 40) q.gone.shift(); } if (next.length) serve(q, k, next.shift()); }
/* time passes and nothing happens: count who is there. split: somebody waits while a clerk has nothing to do */
function spend(q, to) {
  const d = to - q.t, { per } = q.s; if (d <= 0) return; let on = 0; for (const p of q.desk) if (p) on++; q.area += q.n * d; q.busy += on * d; if (on < q.s.clerks && q.n > on) q.split += d;
  if (per) for (let i = Math.floor(q.t / per); i <= Math.floor(to / per); i++) q.bins[i] = Math.max(q.bins[i] || 0, q.n); q.t = to;
}
export function pass(q, to) {
  for (;;) { let k = -1, end = Infinity; for (let i = 0; i < q.desk.length; i++) if (q.desk[i] && q.desk[i].end < end) { end = q.desk[i].end; k = i; } const at = Math.min(q.next, end); if (at > to) break; spend(q, at); if (end <= q.next + 1e-9) leave(q, k); else { come(q); q.next = q.t + q.gap(); } }
  spend(q, to); return q;
}
export const waited = (q) => (q.begun ? q.waits / q.begun : 0), present = (q) => (q.t ? q.area / q.t : 0), worked = (q) => (q.t ? q.busy / q.t / q.s.clerks : 0);      // minutes in line, people in the shop, share of the time a clerk works

/* a long run without a picture, kept for the next time it is asked */
const KEPT = new Map();
export function long(o, hours = 1000) { const s = plan({ ...o, quiet: 1 }), k = JSON.stringify([s, hours]); if (!KEPT.has(k)) KEPT.set(k, pass(open(s), hours * 60)); return KEPT.get(k); }

/* the formulas. stand: the chance that everybody is busy when somebody comes (Erlang C); wait: the average time in line, in minutes */
export function stand(clerks, load) { const a = clerks * load; let b = 1; for (let k = 1; k <= clerks; k++) b = a * b / (k + a * b); return b / (1 - load * (1 - b)); }
export const wait = (clerks, load) => stand(clerks, load) / (clerks * (1 - load)), here = (clerks, load) => clerks * load + clerks * load * wait(clerks, load);
/* how long until a line of n people is gone, when the clerk uses the time that new people leave free */
export const melt = (n, load) => n / (1 - load);
