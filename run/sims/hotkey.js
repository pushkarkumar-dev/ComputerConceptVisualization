/* Keys on servers, the way a Redis cluster does it: the name of a key gives one of 16,384 numbers, CRC16(name) mod 16384, and every server
   owns an equal part of these numbers. Then traffic: one famous key, and very many small ones that spread evenly. Rates are requests a second. */
export const SLOTS = 16384;
export function crc16(name) { let c = 0; for (const b of new TextEncoder().encode(name)) { c ^= b << 8; for (let i = 0; i < 8; i++) c = c & 0x8000 ? ((c << 1) ^ 0x1021) & 0xffff : (c << 1) & 0xffff; } return c; }
/* when a name has something in {braces}, only that part counts */
export function slot(key) { const a = key.indexOf('{'), b = a < 0 ? -1 : key.indexOf('}', a + 1); return crc16(b > a + 1 ? key.slice(a + 1, b) : key) % SLOTS; }
export const next = (i, servers, off) => { if (off) for (let k = 0; k < servers && off.has(i); k++) i = (i + 1) % servers; return i; };
export const home = (key, servers, off) => next(Math.floor(slot(key) * servers / SLOTS), servers, off);
export const endings = (n = 10) => Array.from({ length: n }, (_, i) => i);
/* tries the endings 0, 1, 2, … and keeps the first one that lands on each server */
export function chosen(key, servers, n = Math.min(10, servers)) { const out = new Map(); for (let i = 0; out.size < n && i < 20000; i++) { const h = home(`${key}:${i}`, servers); if (!out.has(h)) out.set(h, i); } return [...out.values()].sort((a, b) => a - b); }

/* who gets how much.
     way   one     the key is on one server
           copies  ten copies with the endings 0 to 9, a reader takes one by chance
           chosen  copies with endings that land on different servers
           every   a counter with ten copies: every write goes to all of them
           split   a counter in parts: every write goes to one part
           near    every program remembers the value for `ttl` seconds */
export function traffic({ servers = 10, total = 100000, share = .5, key = 'post:42', way = 'one', limit = 30000, programs = 100, ttl = 1, off = null } = {}) {
  const hot = Array(servers).fill(0), rest = Array(servers).fill(0), ends = Array.from({ length: servers }, () => []), H = total * share, put = (name, rate, e) => { const i = home(name, servers, off); hot[i] += rate; if (e !== undefined) ends[i].push(e); };
  for (let i = 0; i < servers; i++) rest[next(i, servers, off)] += (total - H) / servers;
  if (way === 'one') put(key, H); else if (way === 'near') put(key, Math.min(H, programs / ttl)); else { const l = way === 'copies' ? endings() : chosen(key, servers); for (const e of l) put(`${key}:${e}`, way === 'every' ? H : H / l.length, e); }
  const load = rest.map((r, i) => r + hot[i]), busiest = Math.max(...load), fail = load.reduce((s, l) => s + Math.max(0, l - limit), 0);
  return { rest, hot, load, ends, busiest, at: load.indexOf(busiest), fail, over: load.filter((l) => l > limit + 1e-6).length, holders: hot.filter((v) => v > 0).length, asked: H, sent: hot.reduce((a, b) => a + b, 0) };
}

/* a hundred programs, and each one remembers the value for `ttl` seconds. Readers come all the time, so whoever forgets asks again at once */
export class Programs {
  constructor({ n = 100, ttl = 1, dice }) { this.t = 0; this.ttl = ttl; this.version = 1; this.fetches = 0; this.list = Array.from({ length: n }, () => ({ until: dice() * ttl, v: 1, at: -9 })); }
  get old() { return this.list.filter((q) => q.v !== null && q.v !== this.version).length; }
  write() { this.version++; }
  /* the server tells everybody who has the key that it has changed */
  forget(i) { this.list[i].until = this.t; this.list[i].v = null; }
  run(dt) { this.t += dt; for (const q of this.list) while (q.until <= this.t) { q.at = q.until; q.v = this.version; q.until += this.ttl; this.fetches++; } }
}
/* a counter in n parts: how the likes of one second fall on them */
export function parts(likes, n, dice) { const l = Array(n).fill(0); for (let i = 0; i < likes; i++) l[Math.floor(dice() * n)]++; return l; }
