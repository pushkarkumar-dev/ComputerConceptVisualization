/* Servers with one line of requests each, and a balancer that picks a server for every new request. Milliseconds.
   Requests come at random moments and need a random time (exponential, 100 ms on average), as in the papers of Mitzenmacher; `even` makes them all equal.
   The rules: in turn, random, the fewest open requests (least), or the best of a few random servers (two, or d of them).
   old > 0: the balancers do not see the servers. A board with the number of open requests is renewed every `old` ms, and everybody reads the same board. */
const dice = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

export class Crowd {
  constructor({ n = 8, load = .8, mean = 100, rule = 'turn', d = 2, seed = 7, old = 0, even = false, faults = {} } = {}) {
    Object.assign(this, { n, load, mean, rule, d, old, even, faults: { ...faults }, t: 0, id: 0, came: 0, next: 0, errors: 0, took: [], picks: [], renewed: 0, hear: () => {} });
    this.when = dice(seed); this.work = dice(seed + 101); this.pick = dice(seed + 202);                    // the same requests, whatever the rule is
    this.servers = Array.from({ length: n }, (_, i) => ({ i, q: [], got: 0, done: 0, errors: 0, at: Infinity })); this.board = Array(n).fill(0); this.coming = []; let at = 0; for (let k = 0; k < 40; k++) this.coming.push(at += this.gap()); this.report = old || Infinity;
  }
  get arrive() { return this.coming[0]; }
  gap() { const g = this.mean / (this.n * this.load); return this.even ? g : -Math.log(1 - this.when()) * g; }
  open(i) { return this.servers[i].q.length; }
  seen(i) { return this.old ? this.board[i] : this.servers[i].q.length; }
  /* which server gets the next request? asked: the servers whose number was looked at */
  choose() {
    const { n } = this, rnd = () => Math.floor(this.pick() * n); if (this.rule === 'turn') { const i = this.next % n; this.next++; return { to: i, asked: [] }; } if (this.rule === 'random') return { to: rnd(), asked: [] };
    let asked; if (this.rule === 'least') asked = Array.from({ length: n }, (_, i) => i); else { asked = []; while (asked.length < Math.min(this.d, n)) { const i = rnd(); if (!asked.includes(i)) asked.push(i); } }
    const low = Math.min(...asked.map((i) => this.seen(i))), best = asked.filter((i) => this.seen(i) === low); return { to: this.rule === 'least' ? best[Math.floor(this.pick() * best.length)] : best[0], asked, low };
  }
  begin(s) { const r = s.q[0]; if (!r) { s.at = Infinity; return; } const f = this.faults[s.i]; r.on = this.t; r.bad = f === 'error'; r.need = f === 'error' ? 1 : f === 'dead' ? Infinity : r.work * (f || 1); s.at = this.t + r.need; }
  step() {
    let s = null; for (const q of this.servers) if (!s || q.at < s.at) s = q; const t = Math.min(this.arrive, s.at, this.report);
    this.t = t; if (t === this.report) { this.report = t + this.old; this.renewed = t; this.board = this.servers.map((q) => q.q.length); this.hear('board', this.board); return; }
    if (t === s.at) { const r = s.q.shift(); r.off = t; r.took = t - r.in; s.done++; if (r.bad) { s.errors++; this.errors++; } this.took.push(r.took); this.hear('done', r); this.begin(s); return; }
    const w = this.even ? this.mean : -Math.log(1 - this.work()) * this.mean, c = this.choose(), r = { id: this.id++, in: t, work: w, s: c.to, asked: c.asked, low: c.low }, q = this.servers[c.to]; this.came++; q.got++; q.q.push(r); if (q.q.length === 1) this.begin(q); this.coming.shift(); this.coming.push(this.coming.at(-1) + this.gap()); this.hear('came', r);
  }
  run(ms) { const stop = this.t + ms; for (;;) { let m = Math.min(this.arrive, this.report); for (const q of this.servers) if (q.at < m) m = q.at; if (m > stop) break; this.step(); } this.t = stop; return this; }
  mark() { this.took = []; this.came = this.errors = 0; for (const s of this.servers) s.got = s.done = s.errors = 0; return this; }
  /* a server gets slow (3: three times as long), answers with errors, or not at all. What it is working on takes its new time */
  fault(i, f) { if (f) this.faults[i] = f; else delete this.faults[i]; const s = this.servers[i], r = s.q[0]; if (r) { const left = Number.isFinite(r.need) ? Math.max(0, 1 - (this.t - r.on) / r.need) : 1; this.begin(s); s.at = this.t + (f === 'dead' ? Infinity : f === 'error' ? 1 : left * r.need); } return this; }
  get average() { return this.took.length ? this.took.reduce((a, b) => a + b, 0) / this.took.length : 0; }
  slowest(q = .99) { const l = [...this.took].sort((a, b) => a - b); return l.length ? l[Math.min(l.length - 1, Math.floor(l.length * q))] : 0; }
  get longest() { return Math.max(...this.servers.map((s) => s.q.length)); }
  get idle() { return this.servers.filter((s) => !s.q.length).length; }
}
