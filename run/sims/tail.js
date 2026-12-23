/* Answer times. A server answers in about 10 ms, and now and then it takes about a second. A page asks many servers and is done when the last piece is there.
   page: one page with all its pieces, crowd: many pages, share: how many of them are slow, by hand. farm: servers with lines in front of them, for the price of asking twice */
import { dice } from '../pen.js';

const normal = (r) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
export const LATE = 500;                                                                               // an answer is quick or slow: nothing comes near this border
export const answer = (r, slow = .01) => (r() < slow ? 800 + 400 * r() : 10 * Math.exp(.25 * normal(r)));
export const answers = (n, seed = 1, slow = .01) => { const r = dice(seed); return Array.from({ length: n }, () => answer(r, slow)); };
export const steady = (n, seed, mid, wide = .12) => { const r = dice(seed); return Array.from({ length: n }, () => mid * Math.exp(wide * normal(r))); };
export const mean = (l) => l.reduce((a, b) => a + b, 0) / l.length;
export const late = (l) => l.filter((t) => t > LATE).length;
/* p of all answers are at most this slow: sort them and count */
export const quant = (l, p) => { const s = Float64Array.from(l).sort(); return s[Math.max(0, Math.ceil(p * s.length - 1e-9) - 1)]; };
export const P95 = 10 * Math.exp(.25 * 1.7461);                                                            // .95 of all answers are .9596 of the quick ones: 1.7461 spreads above the middle

/* a page of n pieces, each from another server. again: after so many ms a second server is asked for a piece that is still missing (0: both at once), and the first answer counts. The first answers of a seed are the same whether anybody is asked twice or not */
export function page(r, { n = 100, slow = .01, again = Infinity } = {}) { const spare = dice(r() * 2 ** 31), list = []; let t = 0, asked = n; for (let i = 0; i < n; i++) { const one = answer(r, slow); let two = 0, end = one; if (one > again) { two = again + answer(spare, slow); end = Math.min(one, two); asked++; } list.push({ one, two, end }); if (end > t) t = end; } return { list, t, asked, n }; }
export function crowd(many, o = {}, seed = 1) { const r = dice(seed), times = []; let asked = 0; for (let k = 0; k < many; k++) { const q = page(r, o); times.push(q.t); asked += q.asked; } return { times, slow: late(times) / many, extra: asked / (many * (o.n ?? 100)) - 1 }; }
/* by hand: a page is quick when every piece is quick. When a second server is asked, a piece is slow only when both are */
export const share = (n, slow = .01, again = Infinity) => 1 - (1 - (again < LATE ? slow * slow : slow)) ** n;

/* boxes: how many answers fell between two borders, each twice as wide as the one before */
export const EDGES = [5, 10, 20, 40, 80, 160, 320, 640, 1280];
export const boxes = (l) => EDGES.slice(1).map((b, i) => l.filter((t) => (t >= EDGES[i] || !i) && t < b).length);
export const boxOf = (counts, p) => { const all = counts.reduce((a, b) => a + b, 0); let c = 0; return counts.findIndex((n) => (c += n) >= p * all - 1e-9); };

/* servers that do one piece of work at a time, first come, first served. how: 'once', 'both' (two servers from the start, both do the work), 'later' (a second one after a wait) */
export function farm({ load, how = 'once', servers = 20, seed = 1, slow = .01, wait = P95 }) { const r = dice(seed), every = (10.32 * (1 - slow) + 1000 * slow) / (load * servers); return { s: { load, how, servers, slow, wait, every }, r, luck: dice(seed + 1000), t: 0, next: -Math.log(1 - r()) * every, srv: Array.from({ length: servers }, () => ({ line: [], now: null, end: Infinity })), later: [], out: [], sent: 0, work: 0 }; }
export function run(q, until) {
  const { s, r, luck } = q, start = (v) => { v.now = v.line.shift() || null; if (!v.now) { v.end = Infinity; return; } const w = answer(luck, s.slow); v.end = q.t + w; q.work += w; }, send = (m, i) => { const v = q.srv[i]; v.line.push(m); q.sent++; if (!v.now) start(v); };
  while (true) {
    let who = -1, t = q.next; q.srv.forEach((v, i) => { if (v.end < t) { t = v.end; who = i; } }); const clock = q.later.length && q.later[0].at < t; if (clock) t = q.later[0].at; if (t > until) break; q.t = t;
    if (clock) { const { m, b } = q.later.shift(); if (!m.done) send(m, b); continue; }
    if (who >= 0) { const v = q.srv[who], m = v.now; if (!m.done) { m.done = t; q.out.push(t - m.at); } start(v); continue; }
    const m = { at: t, done: 0 }, a = Math.floor(r() * s.servers), b = (a + 1 + Math.floor(r() * (s.servers - 1))) % s.servers; send(m, a); if (s.how === 'both') send(m, b); if (s.how === 'later') q.later.push({ at: t + s.wait, m, b }); q.next = t - Math.log(1 - r()) * s.every;
  }
  q.t = until; return q;
}
export const inLine = (q) => q.srv.reduce((a, v) => a + v.line.length, 0);
/* how long everybody has waited so far, those included who are still waiting: without them a farm that drowns would look good */
export const waits = (q) => { const open = new Set(q.later.map((l) => l.m)); for (const v of q.srv) for (const m of [v.now, ...v.line]) if (m) open.add(m); return [...q.out, ...[...open].filter((m) => !m.done).map((m) => q.t - m.at)]; };
