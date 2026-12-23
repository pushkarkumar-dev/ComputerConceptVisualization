/* One price in two places: a cache and a database. Programs go there and come back, and every way takes its time: half a millisecond to
   the cache, 5 ms to the database. What a place holds changes at the moment somebody arrives there. All times are in milliseconds.
     steps of a program   ['save', v] in the database   ['put', v] in the cache   ['drop'] the copy   ['wait', ms]
                          ['get'] from the cache, and only when it is not there: ['load'] from the database, ['fill'] the cache with it
     write back           ['put', v, 'later']: the cache itself brings the value to the database, `delay` ms after the change
     tickets              who misses gets a ticket, a drop makes all tickets worthless, and a fill without a good ticket is refused */
export const WAY = { cache: .5, db: 5 };
const DOWN = new Set(['save', 'load']), READER = [['get'], ['load'], ['fill']];
/* what a writer does with a new price, and how long the one who asked for it waits */
export const HOW = { both: (v) => [['save', v], ['put', v]], back: (v) => [['put', v, 'later']], around: (v) => [['save', v]], drop: (v) => [['save', v], ['drop']] };

export class TwoPlaces {
  constructor({ value = 20, cached = true, ttl = 60000, delay = 20, tickets = false, readers = 0, first = 1 } = {}) {
    Object.assign(this, { t: 0, ttl, delay, tickets, readers, db: value, cache: cached ? { v: value, until: ttl } : null, void: 0, who: [], past: [], c: [], d: [], log: [], open: [], plan: null, off: null, next: readers ? first : null });
    this.clear(); this.mark();
  }
  clear() { Object.assign(this, { reads: 0, old: 0, misses: 0, trips: 0, lost: 0, told: 0, writes: 0 }); }
  /* is the copy the same as the database, older, or ahead of it? */
  get state() { const c = this.cache; return this.off ? 'off' : !c ? 'none' : c.later ? 'ahead' : c.v !== this.db ? 'old' : 'same'; }
  /* remembers what was in the two places, and from when to when */
  mark() {
    const s = this.state, add = (l, v, k) => { const q = l.at(-1); if (q && q.v === v && q.s === k) return; if (q) q.to = this.t; l.push({ from: q ? this.t : -Infinity, to: Infinity, v, s: k }); if (l.length > 400) l.splice(0, 200); };
    add(this.c, this.cache?.v ?? null, s); add(this.d, this.db, s === 'ahead' ? 'behind' : 'same');
  }
  /* a program starts now. path: every corner of its way as [time, place], 0 is home, 5 the database, -0.5 the cache */
  go(name, steps, o = {}) { const a = { name, steps: steps.map((s) => [...s]), i: -1, born: this.t, base: 0, over: null, path: [], ...o }; a.path.push([this.t, a.base]); a.v = steps.find(([k, v]) => v !== undefined && k !== 'wait')?.[1]; this.who.push(a); this.turn(a); return a; }
  write(name, v, how = 'both', wait = 0) { const [one, ...rest] = HOW[how](v); this.writes++; return this.go(name, [one, ...(wait && rest.length ? [['wait', wait]] : []), ...rest], { writer: 1 }); }
  read(o) { return this.go('', READER, o); }
  turn(a) {
    const s = a.steps[++a.i]; a.hit = a.end = null; if (!s) { a.over = this.t; a.what = null; this.who.splice(this.who.indexOf(a), 1); this.past.push(a); if (this.past.length > 300) this.past.splice(0, 100); if (a.writer) { this.told++; this.log.push(['told', a]); } return; }
    a.what = s[0]; a.from = this.t; if (a.what === 'wait') { a.end = this.t + s[1]; return; } a.far = a.what === 'flush' ? WAY.db + WAY.cache : DOWN.has(a.what) ? WAY.db : -WAY.cache; a.hit = this.t + Math.abs(a.far); a.end = this.t + 2 * Math.abs(a.far);
  }
  /* where it is right now */
  at(a) { if (!a.what || a.what === 'wait') return a.base; const k = Math.min(1, (this.t - a.from) / Math.abs(a.far)), u = a.hit !== null ? k : Math.max(0, 1 - (this.t - a.from - Math.abs(a.far)) / Math.abs(a.far)); return a.base + a.far * u; }
  put(v, later) { this.cache = { v, until: this.t + this.ttl, later: !!later }; if (!later) return; this.open.push(v); if (this.plan === null && !this.who.some((a) => a.what === 'flush' && a.hit !== null)) this.plan = this.t + this.delay; }
  arrive(a) {
    const s = a.steps[a.i], c = this.cache; a.hit = null; a.path.push([this.t, a.base + a.far]);
    if (a.what === 'save') { this.db = s[1]; this.trips++; }
    else if (a.what === 'put') { if (this.off) a.failed = 1; else this.put(s[1], s[2]); }
    else if (a.what === 'drop') { this.cache = null; this.void++; }
    else if (a.what === 'get') { if (c && !this.off) { a.got = c.v; a.stale = this.state === 'old'; this.reads++; if (a.stale) this.old++; a.steps.length = a.i + 1; } else { a.miss = 1; a.ticket = this.void; this.misses++; } }
    else if (a.what === 'load') { a.got = a.v = this.db; this.reads++; this.trips++; }
    else if (a.what === 'fill') { if ((this.tickets && a.ticket !== this.void) || this.off) a.refused = 1; else this.put(a.v); }
    else if (a.what === 'flush') { this.db = a.v; this.trips++; this.open.splice(0, this.open.lastIndexOf(a.v) + 1); if (c?.later) { if (this.open.length) this.plan = this.t + this.delay; else c.later = false; } }
    this.log.push([a.what, a]); this.mark();
  }
  /* the time of the copy is over */
  expire() { this.cache = null; this.open = []; this.plan = null; this.mark(); }
  /* the cache loses its power: everything in it is gone, also what the database has not heard of yet */
  crash(pause = 6) { const way = this.who.find((a) => a.what === 'flush' && a.hit !== null); this.lost += this.open.length - (way ? this.open.lastIndexOf(way.v) + 1 : 0); this.open = way ? [way.v] : []; this.cache = null; this.plan = null; this.void++; this.off = this.t + pause; this.log.push(['crash']); this.mark(); }
  run(ms) {
    const end = this.t + ms;
    /* nothing but readers for a long time: they all get the same answer, so they can be counted at once. The last 200 ms run one by one */
    if (ms > 400 && this.next !== null && this.cache && !this.who.length && this.plan === null && this.off === null) { const n = Math.floor((Math.min(end, this.cache.until) - 200 - this.next) / this.readers); if (n > 0) { this.reads += n; if (this.state === 'old') this.old += n; this.next += n * this.readers; } }
    for (;;) {
      let at = end, act = null; const see = (t, f) => { if (t !== null && t <= at && (t < at || !act)) { at = t; act = f; } };
      for (const a of this.who) see(a.hit ?? a.end, () => { if (a.hit !== null) this.arrive(a); else { a.path.push([this.t, a.base, a.what === 'wait']); this.turn(a); } });
      if (this.cache) see(this.cache.until, () => { this.cache = null; this.log.push(['end']); this.mark(); }); see(this.off, () => { this.off = null; this.mark(); });
      see(this.plan, () => { this.plan = null; if (this.cache?.later) this.go('', [['flush', this.cache.v]], { base: -WAY.cache, flush: 1 }); }); see(this.next, () => { this.next += this.readers; this.read(); });
      if (!act) break; this.t = at; act();
    }
    this.t = end;
  }
}

/* writers A and B take their two steps in this order, with at least `gap` ms between two arrivals. Gives back when each one starts and how long it is held up */
export function plan(order, how = 'both', gap = 2.5) {
  const far = [WAY.db, WAY.cache], out = {}; let last = -Infinity;
  for (const n of order) { const w = (out[n] ||= { step: 0, start: null, wait: 0, ready: 0 }), f = far[w.step], at = Math.max(w.ready, last + gap - f); if (w.step === 0) w.start = at; else w.wait = at - w.ready; w.ready = at + 2 * f; last = at + f; w.step++; }
  return out;
}
/* the same as a run: what is in the two places when both are done */
export function duel(order, how = 'both', a = 25, b = 30) { const s = new TwoPlaces(), w = plan(order, how), todo = Object.entries(w).sort((p, q) => p[1].start - q[1].start); for (const [n, q] of todo) { s.run(q.start - s.t); s.write(n, n === 'A' ? a : b, how, q.wait); } s.run(60); return s; }
