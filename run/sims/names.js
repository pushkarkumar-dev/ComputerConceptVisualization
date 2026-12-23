/* DNS, as RFC 1034 describes it (section 5.3.3): a resolver looks into what it has saved, begins at the nearest server it knows, and follows "ask those over there" until somebody knows the name.
   Every answer carries a time to live, in minutes here, and is thrown away after it. A "no such name" is saved as well (RFC 2308). */
import { dice } from '../pen.js';
export const OLD = '203.0.113.7', NEW = '198.51.100.20', SHOP = 'shop.example.com', DAY = 1440;
/* who looks after what. cuts: the names that somebody else looks after; names: what this server knows itself; no: how long a "no such name" may be kept; far: ms there and back from the resolver */
export const world = () => ({ '': { who: 'root', far: 20, cuts: { com: 2 * DAY } }, com: { who: 'com', far: 30, cuts: { 'example.com': 2 * DAY } }, 'example.com': { who: 'example', far: 90, names: { [SHOP]: [OLD, 60], 'mail.example.com': ['203.0.113.25', 60] }, no: 15 } });
const inside = (name, zone) => zone === '' || name === zone || name.endsWith('.' + zone);
export class Resolver {
  constructor(zones = world(), near = 10) { this.zones = zones; this.near = near; this.saved = new Map(); }
  get(key, now) { const e = this.saved.get(key); return e && e.until > now ? e : null; }
  keep(key, value, ttl, now) { this.saved.set(key, { key, ...value, ttl, at: now, until: now + ttl }); }
  clean(now) { for (const [k, e] of this.saved) if (e.until <= now) this.saved.delete(k); }
  /* gives back every server that was asked, in order, and what it said */
  ask(name, now = 0) {
    const old = this.get('A ' + name, now); if (old) return { name, hops: [], address: old.address, ms: this.near, saved: true };
    let zone = Object.keys(this.zones).filter((z) => inside(name, z) && (z === '' || this.get('NS ' + z, now))).sort((a, b) => b.length - a.length)[0], ms = this.near; const hops = [];
    for (let guard = 0; guard < 9; guard++) {
      const z = this.zones[zone]; ms += z.far; const own = z.names?.[name]; if (own) { this.keep('A ' + name, { address: own[0] }, own[1], now); hops.push({ zone, who: z.who, kind: 'address', address: own[0], ttl: own[1] }); return { name, hops, address: own[0], ms }; }
      const cut = Object.keys(z.cuts || {}).find((c) => inside(name, c)); if (!cut) { this.keep('A ' + name, { address: null }, z.no ?? 15, now); hops.push({ zone, who: z.who, kind: 'no', ttl: z.no ?? 15 }); return { name, hops, address: null, ms }; }
      this.keep('NS ' + cut, { zone: cut }, z.cuts[cut], now); hops.push({ zone, who: z.who, kind: 'ask', next: cut, ttl: z.cuts[cut] }); zone = cut;
    }
    return { name, hops, address: null, ms };
  }
}
/* 120 resolvers all over the world that have saved the address of the shop. Every one is busy: as soon as its answer has run out, somebody asks for the shop, and it asks again.
     ttl   the time to live, in minutes      low, lowered   from this moment on the server gives answers that may only be kept for `low` minutes      move   from this moment on the server gives the new address
   The moment of the move is minute 0 when nothing else is said; before it the clock is negative. */
export class Field {
  constructor(o = {}) {
    this.o = { n: 120, ttl: 60, low: 1, lowered: Infinity, move: Infinity, start: 0, seed: 3, ...o }; const { n, ttl, start } = this.o, roll = dice(this.o.seed); this.now = start; this.asked = 0;
    this.all = Array.from({ length: n }, (_, i) => { const at = start - (i + roll()) / n * ttl; return { i, at, ttl, until: at + ttl, address: OLD, flip: -1e9 }; });      // spread evenly: at the start, each asked at another moment of the last ttl
    const order = Array.from({ length: n }, (_, i) => i); for (let i = n - 1; i > 0; i--) { const k = Math.floor(roll() * (i + 1)); [order[i], order[k]] = [order[k], order[i]]; } this.all.forEach((r, i) => { r.place = order[i]; });
  }
  ttlAt(t) { return t >= this.o.lowered ? this.o.low : this.o.ttl; }
  addressAt(t) { return t >= this.o.move ? NEW : OLD; }
  to(now) { for (const r of this.all) while (r.until <= now) { const at = r.until, a = this.addressAt(at); if (a !== r.address) r.flip = at; r.at = at; r.ttl = this.ttlAt(at); r.until = at + r.ttl; r.address = a; this.asked++; } this.now = now; return this; }
  get old() { return this.all.filter((r) => r.address === OLD).length; }
  /* how long the last one still gives the old address, when the shop has moved */
  get last() { return Math.max(0, ...this.all.filter((r) => r.address === OLD).map((r) => r.until - this.now)); }
  short() { return this.all.filter((r) => r.ttl === this.o.low).length; }
  copy() { const f = Object.create(Field.prototype); Object.assign(f, this, { o: { ...this.o }, all: this.all.map((r) => ({ ...r })) }); return f; }
}
/* a move that was prepared: so many minutes before it the time to live was lowered. How many still have the old address `after` minutes later, and when does the last one let go? */
export function moved({ ttl, before, low = 1, after = 1 }) { const f = new Field({ ttl, low, lowered: -before, move: 0, start: -Math.max(before, 0) - .001 }); f.to(0); f.to(after); const old = f.old, last = f.last; return { old, last: old ? after + last : 0, field: f }; }
export const span = (m) => (m < .995 ? `${Math.round(m * 60)} seconds` : Math.round(m) === 1 ? 'one minute' : m < 90 ? (Math.abs(m - 60) < .5 ? 'one hour' : `${Math.round(m)} minutes`) : m < 2 * DAY - 60 ? (Math.round(m / 60) === 24 ? 'one day' : `${Math.round(m / 60)} hours`) : `${Math.round(m / DAY)} days`);
