/* Events on a few servers and the messages between them, and three ways to label an event: the clock on the wall, one number (Lamport,
   1978), a number for each server (vector clock). Who could know of whom is found without any label, by walking back along the servers and
   the messages. That is the truth the labels are measured with. No picture in here. */
import { dice } from '../pen.js';

export const NAME = 'ABCDEFGH';
/* list: { at, who } something happens, { at, who, to, secs } a message. off: how wrong the clock of each server is, in seconds */
export function run(list, { n = 3, off = [] } = {}) {
  const ev = []; for (const h of list) { const s = { at: h.at, who: h.who }; ev.push(s); if (h.to !== undefined) { const g = { at: h.at + h.secs, who: h.to, from: s }; s.sent = g; ev.push(g); } } ev.sort((a, b) => a.at - b.at);
  const one = Array(n).fill(0), vec = one.map(() => Array(n).fill(0)), last = [];
  for (const e of ev) { const w = e.who; if (e.from) { one[w] = Math.max(one[w], e.from.one); vec[w] = vec[w].map((v, k) => Math.max(v, e.from.vec[k])); } one[w]++; vec[w] = vec[w].map((v, k) => v + (k === w ? 1 : 0)); Object.assign(e, { one: one[w], vec: vec[w], n: vec[w][w], id: NAME[w] + vec[w][w], wall: e.at + (off[w] || 0), prev: last[w] }); last[w] = e; }
  return { ev, n, at: Object.fromEntries(ev.map((e) => [e.id, e])) };
}
/* everything that could have influenced e, and how many steps back it is; e itself is at 0 */
export function past(e) { if (e.far) return e.far; const far = new Map([[e, 0]]), q = [e]; while (q.length) { const x = q.shift(); for (const y of [x.prev, x.from]) if (y && !far.has(y)) { far.set(y, far.get(x) + 1); q.push(y); } } e.far = far; return far; }
export const truth = (a, b) => (a === b ? 'same' : past(b).has(a) ? 'before' : past(a).has(b) ? 'after' : 'apart');
/* what two vectors say: a before b, after b, the same, or apart: neither could know of the other */
export function compare(a, b) { let less = false, more = false; for (let k = 0; k < Math.max(a.length, b.length); k++) { const x = a[k] || 0, y = b[k] || 0; if (x < y) less = true; if (x > y) more = true; } return less && more ? 'apart' : less ? 'before' : more ? 'after' : 'same'; }
/* every pair of events: how many are apart, how many the clocks have backwards, how many get an order from the single number that is not there */
export function pairs(r) { const o = { all: 0, apart: 0, wall: 0, one: 0 }; r.ev.forEach((a, i) => r.ev.slice(i + 1).forEach((b) => { const t = truth(a, b); o.all++; if (t === 'apart') { o.apart++; if (a.one !== b.one) o.one++; } else if (t === 'before' ? a.wall >= b.wall : b.wall >= a.wall) o.wall++; })); return o; }

/* something happens at times 1 to 9, with so many messages. No arrow runs through an event of the server in the middle */
export function wild(seed, talk, { most = 9, each = 3 } = {}) {
  const r = dice(seed), list = [], used = new Set(), cross = [], near = (at) => cross.some((m) => Math.abs(m - at) < .8), free = (who, at) => !used.has(who + ':' + at) && !(who === 1 && near(at)), take = (who, at) => used.add(who + ':' + at);
  for (let k = 0, i = 0; k < talk && i < 900; i++) {
    const who = Math.floor(r() * 3), to = (who + 1 + Math.floor(r() * 2)) % 3, at = 1 + Math.floor(r() * (most - 1)), secs = r() < .3 ? 2 : 1; if (at + secs > most || !free(who, at) || !free(to, at + secs)) continue;
    if (who !== 1 && to !== 1) { const m = at + secs / 2; if ([...used].some((u) => u[0] === '1' && Math.abs(+u.slice(2) - m) < .8)) continue; cross.push(m); } take(who, at); take(to, at + secs); list.push({ at, who, to, secs }); k++;
  }
  for (let who = 0; who < 3; who++) for (let i = 0; i < 60 && [...used].filter((u) => +u[0] === who).length < each; i++) { const at = 1 + Math.floor(r() * most); if (free(who, at)) { take(who, at); list.push({ at, who }); } } return list;
}

/* versions of one stored thing. Here only a write counts, a copy does not. base: the versions it was made from */
export function write(who, base, items, at, off = 0, n = 3) { const vec = Array.from({ length: n }, (_, k) => Math.max(0, ...base.map((b) => b.vec[k])) + (k === who ? 1 : 0)); return { who, items, vec, one: Math.max(0, ...base.map((b) => b.one)) + 1, at, wall: at + off, base }; }
export const join = (list) => [...new Set(list.flatMap((v) => v.items))];
export const made = (v, from) => v === from || v.base.some((b) => made(b, from));      // was v made from this one, over any number of steps?
/* one version after another, each written by a new server. A list longer than most loses its oldest entry, as in the Dynamo paper */
export function chain(n, most = Infinity) { const l = [[]]; for (let k = 0; k < n; k++) l.push([...l[k], [k, 1]].slice(-most)); return l.slice(1); }
export const listed = (l, n = 16) => { const v = Array(n).fill(0); for (const [k, c] of l) v[k] = c; return v; };
