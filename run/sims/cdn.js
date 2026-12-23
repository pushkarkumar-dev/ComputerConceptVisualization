/* Readers in real cities, edges that keep copies, a shield and an origin. Time is in milliseconds. A question travels exactly as long as light
   in a glass fibre needs for the shortest way (earth.js), so every time here is the least that is possible. Everything happens at its exact
   moment, in order, whatever the size of the steps in which run() is called. */
import { CITIES, city, oneWay } from './earth.js';
import { dice } from '../pen.js';

export const LOCAL = .2, GAP = 1;                                        // there and back inside a city: 20 km. Between the shield and the origin, a machine next door: 100 km
export const TEN = ['San Francisco', 'New York', 'Sao Paulo', 'Madrid', 'Lagos', 'Johannesburg', 'Mumbai', 'Singapore', 'Tokyo', 'Sydney'];
export const SYDNEY = TEN.indexOf('Sydney'), LANGS = ['en', 'de', 'fr', 'es', 'hi'];
/* the first n cities: the ten that have a name in the picture, then the biggest of the rest */
export const places = (n, origin = 'Frankfurt') => [...TEN.map(city), ...CITIES.filter((c) => !TEN.includes(c.name) && c.name !== origin)].slice(0, n);

/* what comes next: the earliest first, and at the same moment in the order in which it was planned */
class Heap {
  constructor() { this.l = []; this.n = 0; } get top() { return this.l[0]; } get size() { return this.l.length; }
  less(a, b) { const p = this.l[a], q = this.l[b]; return p.t < q.t || (p.t === q.t && p.n < q.n); }
  push(t, go) { const l = this.l; let i = l.push({ t, go, n: this.n++ }) - 1; while (i) { const u = (i - 1) >> 1; if (!this.less(i, u)) break; [l[i], l[u]] = [l[u], l[i]]; i = u; } }
  pop() { const l = this.l, r = l[0], e = l.pop(); if (l.length) { l[0] = e; let i = 0; for (;;) { let k = 2 * i + 1; if (k >= l.length) break; if (k + 1 < l.length && this.less(k + 1, k)) k++; if (!this.less(k, i)) break; [l[i], l[k]] = [l[k], l[i]]; i = k; } } return r; }
}

const STEP = 50, SLOTS = 20;                                             // the last second is counted in 20 parts
/* o: cdn (false: everybody asks the origin), edges, readers (cities with readers, the same as the edges when not said), origin, shield, join (equal
   requests wait for the first one), ttl, rate (requests a second), files, key ('path', 'lang', 'cookie'), warm (copies are there already, of any age), off (edges that are down), only (the only edges there are) */
export class Net {
  constructor(o = {}) {
    Object.assign(this, { origin: 'Frankfurt', edges: 10, readers: 0, cdn: true, shield: false, join: true, ttl: 1000, rate: 0, files: 1, key: 'path', warm: false, off: null, only: null, limit: Infinity, seed: 5 }, o);
    this.d = dice(this.seed); this.now = 0; this.v = 1; this.todo = new Heap(); this.trips = new Set(); this.visits = []; this.asked = 0; this.up = 0; this.top = 0; this.slots = []; this.next = 0; this.turn = 0; this.wave = null; this.id = 0; this.purges = 0;
    this.home = city(this.origin); this.store = new Map(); this.held = new Map(); this.killed = -1; this.place();
  }
  place() {
    const list = places(Math.max(this.edges, this.readers), this.origin); this.at = list.map((c, i) => ({ ...c, i, d: oneWay(c, this.home), on: (this.only ? this.only.has(i) : i < this.edges) && !this.off?.has(i), copies: new Map(), wait: new Map(), purged: -1, asked: 0, last: -1e9 })); const on = this.at.filter((c) => c.on);
    for (const c of this.at) { c.via = c.i; c.hop = 0; if (c.on || !on.length) continue; let best = null, far = Infinity; for (const e of on) { const q = oneWay(c, e); if (q < far) { far = q; best = e; } } c.via = best.i; c.hop = far * 2; }
    if (this.warm && this.cdn && this.key !== 'cookie') { const keys = Array.from({ length: this.files }, (_, f) => (this.key === 'lang' ? LANGS.map((l) => `${f}|${l}`) : [String(f)])).flat(); for (const k of keys) { const born = -this.d() * this.ttl; if (this.shield) this.store.set(k, { v: 1, born, until: born + this.ttl }); for (const c of on) { const b = this.shield ? born : -this.d() * this.ttl; c.copies.set(k, { v: 1, born: b, until: b + this.ttl }); } } }
  }
  slot() { const n = Math.floor(this.now / STEP); let s = this.slots.at(-1); if (!s || s.n !== n) { s = { n, asked: 0, near: 0, up: 0, top: 0, own: 0, ms: 0, done: 0 }; this.slots.push(s); while (this.slots[0].n < n - SLOTS) this.slots.shift(); } return s; }
  /* how many in the last second */
  last(what) { const n = Math.floor(this.now / STEP); let s = 0; for (const q of this.slots) if (q.n >= n - SLOTS && q.n < n) s += q[what]; return s; }

  /* one request of a reader in city i. done(version, milliseconds, 'near' | 'wait' | 'far') */
  ask(i, what = '0', o = {}) {
    const c = this.at[i], t0 = this.now, q = { i, t0, key: what, ...o }; this.asked++; c.asked++; c.last = this.now; this.slot().asked++;
    if (!this.cdn) return this.climb(c, q, [q]); const e = this.at[c.via]; if (c.hop) this.todo.push(this.now + c.hop / 2, () => this.reach(e, q)); else this.reach(e, q);
  }
  done(q, v, how, back = 0) { const s = this.slot(); s.done++; s.ms += this.now - q.t0 + back + LOCAL; if (how === 'near') s.near++; q.done?.(v, this.now - q.t0 + back + LOCAL, how); }
  /* a request is at the edge e */
  reach(e, q) {
    const hop = this.at[q.i].hop / 2, copy = q.own ? null : e.copies.get(q.key); if (copy && copy.until > this.now) return this.done(q, copy.v, 'near', hop);
    if (!q.own && this.join) { const w = e.wait.get(q.key); if (w) { w.push(q); return; } const list = [q]; e.wait.set(q.key, list); this.climb(e, q, list); } else this.climb(e, q, [q]);
  }
  /* the city c asks upwards */
  climb(c, q, list) { this.up++; this.slot().up++; const t = { id: this.id++, i: c.i, d: c.d, key: q.key, own: !!q.own, make: q.make, t0: this.now, t1: this.now + c.d, t2: Infinity, list, ttl: q.ttl ?? this.ttl }; this.trips.add(t); this.todo.push(t.t1, () => this.gate(t)); }
  origin1(t) { this.top++; const s = this.slot(); s.top++; if (t.own) s.own++; t.born = this.now; t.v = t.make ?? this.v; this.onTop?.(t); }
  gate(t) {
    if (!this.shield || !this.cdn) { this.origin1(t); return this.back(t); } t.shut = this.now;
    if (t.own) { this.todo.push(this.now + GAP / 2, () => this.origin1(t)); this.todo.push(this.now + GAP, () => { t.through = 1; this.back(t); }); return; }
    const copy = this.store.get(t.key); if (copy && copy.until > this.now) { t.v = copy.v; t.born = copy.born; return this.back(t); }
    if (this.join) { const w = this.held.get(t.key); if (w) { w.push(t); return; } this.held.set(t.key, [t]); } this.todo.push(this.now + GAP / 2, () => this.origin1(t));
    this.todo.push(this.now + GAP, () => { if (t.born > this.killed && this.key !== 'cookie') this.store.set(t.key, { v: t.v, born: t.born, until: t.born + t.ttl }); const w = this.join ? this.held.get(t.key) : [t]; this.held.delete(t.key); for (const u of w) { u.v = t.v; u.born = t.born; this.back(u); } t.through = 1; });
  }
  back(t) { t.t2 = this.now + t.d; this.todo.push(t.t2, () => this.land(t)); }
  land(t) {
    const c = this.at[t.i]; this.trips.delete(t); if (this.cdn && !t.own) { if (t.ttl > 0 && t.born > c.purged && this.key !== 'cookie') c.copies.set(t.key, { v: t.v, born: t.born, until: t.born + t.ttl }); if (this.join) c.wait.delete(t.key); c.got = this.now; }
    t.list.forEach((q, k) => this.done(q, t.v, k ? 'wait' : 'far', this.cdn ? this.at[q.i].hop / 2 : 0));
  }

  run(ms) {
    const end = this.now + ms, gap = this.rate ? 1000 / this.rate : Infinity;
    for (;;) {
      const a = this.rate && this.asked < this.limit ? this.next : Infinity, b = this.todo.top?.t ?? Infinity, t = Math.min(a, b); if (t > end) break; this.now = Math.max(this.now, t);
      if (b <= a) { this.todo.pop().go(); continue; } this.next += gap; const i = this.turn++ % (this.readers || this.edges); this.ask(i, this.name());
    }
    this.now = end; if (this.rate && this.asked >= this.limit) this.next = Math.max(this.next, end);
  }
  /* what a request asks for: a file by chance, and what else is in the key */
  name() { const f = this.files > 1 ? Math.floor(this.d() * this.files) : 0; if (this.key === 'path') return String(f); if (this.key === 'lang') return `${f}|${LANGS[Math.floor(this.d() * LANGS.length)]}`; return `${f}|${this.turn}`; }

  /* a browser opens a connection by itself: laps times there and back. done(milliseconds) */
  visit(i, laps, done) { const c = this.at[i], q = { i, d: c.d, t0: this.now, laps }; this.visits.push(q); this.todo.push(this.now + 2 * c.d * laps, () => { this.visits = this.visits.filter((u) => u !== q); done?.(2 * c.d * laps); }); }

  publish() { this.v++; }
  /* the word 'drop your copies' leaves the origin, as fast as light in a fibre */
  purge(done) { this.purges++; this.wave = { t: this.now, end: this.now + Math.max(...this.at.filter((c) => c.on).map((c) => c.d)) }; const born = this.now; this.killed = born; this.store.clear(); for (const c of this.at) if (c.on) this.todo.push(this.now + c.d, () => { c.copies.clear(); c.purged = born; c.dropped = this.now; done?.(c.i); }); }
  /* cities that give out an old version right now */
  stale(c) { for (const q of c.copies.values()) if (q.until > this.now && q.v < this.v) return true; return false; }
  get old() { return this.at.filter((c) => c.on && this.stale(c)).length; }
}

/* the numbers of the same net over many lives of every copy: 60 seconds times 20,000 requests are too many to play one by one. So only the moments
   without a copy are played. In between every request finds one, and they are counted. The tests compare this with the net itself */
export function measure(o, rounds = 12) {
  const n = new Net({ ...o, rate: 0, warm: false }), R = n.readers || n.edges, gap = 1000 / o.rate, T = R * gap, who = n.at.slice(0, R), mean = (f) => who.reduce((s, c) => s + f(c), 0) / R;
  if (!n.cdn || n.key === 'cookie') return { near: 0, top: o.rate, ms: LOCAL + mean((c) => (n.cdn ? c.hop + 2 * n.at[c.via].d + (n.shield ? GAP : 0) : 2 * c.d)) };
  const keys = n.key === 'lang' ? LANGS.length : 1, lang = (m) => { if (keys < 2) return 0; let x = Math.imul(m ^ (m >>> 16), 0x45d9f3b); x = Math.imul(x ^ (x >>> 16), 0x45d9f3b); return ((x ^ (x >>> 16)) >>> 0) % keys; };
  /* request number m comes from city m % R. l: the cities that ask this edge, as [first moment, number] */
  const edges = new Map(); for (const c of who) { if (!edges.has(c.via)) edges.set(c.via, []); edges.get(c.via).push([c.i * gap + c.hop / 2, c.i]); }
  const first = (l, k, x) => { let best = Infinity; for (const [t, i] of l) { let q = Math.max(0, Math.ceil((x - t) / T)); while (t + q * T < best && lang(i + q * R) !== k) q++; best = Math.min(best, t + q * T); } return best; };
  const during = (l, k, a, b, f) => { for (const [s, i] of l) for (let q = Math.max(0, Math.floor((a - s) / T) + 1), t; (t = s + q * T) < b; q++) if (t > a + 1e-6 && lang(i + q * R) === k) f(t); };
  let top = 0, late = 0, wait = 0; const add = (trips, l, w, span) => { top += trips / span; late += l / span; wait += w / span; };
  for (let k = 0; k < keys; k++) {
    if (!n.shield) { for (const [e, l] of edges) { const d = n.at[e].d; let a = first(l, k, 0), trips = 0, many = 0, w = 0; const from = a; for (let r = 0; r < rounds; r++) { const b = a + 2 * d; let last = a; trips++; many++; w += 2 * d; during(l, k, a, b, (t) => { many++; if (n.join) w += b - t; else { trips++; w += 2 * d; last = Math.max(last, t); } }); a = first(l, k, Math.max(b, last + d + n.ttl)); } add(trips, many, w, a - from); } continue; }
    /* with a shield: in the order in which the questions get there. All copies of one round are of the same age */
    const h = new Heap(); for (const [e, l] of edges) { const a = first(l, k, 0), d = n.at[e].d; h.push(a + d, { a, d, l }); }
    let good = -1, shut = -1, trips = 0, many = 0, w = 0, from = 0;
    for (;;) { const { t, go: q } = h.pop(); let out = t; if (t < shut) out = shut; else if (t >= good) { trips++; if (trips === 2) { from = t; many = w = 0; } if (trips === rounds + 2) { add(rounds, many, w, t - from); break; } shut = out = t + GAP; good = t + GAP / 2 + n.ttl; } const b = out + q.d; many++; w += b - q.a; during(q.l, k, q.a, b, (u) => { many++; w += b - u; }); const a = first(q.l, k, Math.max(b, good)); h.push(a + q.d, { ...q, a }); }
  }
  return { near: 1 - late * gap, top: top * 1000, ms: LOCAL + mean((c) => c.hop) + wait * gap };
}

/* browsers with a memory of their own, some in every city. The page is always fresh, and it says which name the file has */
export class Browsers {
  constructor(net, each = 8, { named = false, name = 'style.css' } = {}) { this.net = net; this.each = each; this.named = named; this.name = name; this.list = net.at.flatMap((c, i) => Array.from({ length: each }, (_, j) => ({ i, j, saved: new Map(), shows: 0, at: -1e9 }))); }
  get file() { return this.named ? this.name.replace('.', `.v${this.net.v}.`) : this.name; }
  /* one browser opens the page */
  open(b) { const f = this.file, own = b.saved.get(f); b.at = this.net.now; if (own) { b.shows = own; b.own = true; return; } b.own = false; if (b.busy === f) return; b.busy = f; this.net.ask(b.i, f, { ttl: Infinity, done: (v) => { b.saved.set(f, v); b.shows = v; b.busy = ''; } }); }
  get old() { return this.list.filter((b) => b.shows && b.shows < this.net.v).length; }
}
