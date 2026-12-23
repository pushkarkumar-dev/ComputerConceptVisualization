/* One page with comments, kept by a leader and two copies that are some seconds behind. Everybody writes to the leader. A reload is
   answered by whoever the rule sends it to, with what that machine has at this moment. Time is in seconds, a write is a number in the log. */
import { dice } from '../pen.js';

export const LEADER = 2;                                            // the two copies are 0 and 1
const PEOPLE = ['Mia', 'Tom', 'Eva', 'Leo', 'Kim', 'Sam'], WORDS = ['Love it', 'So calm', 'Great light', 'Wow', 'I was there', 'Which lens?', 'Beautiful', 'Where is it?'], OWN = ['Taken at six', 'Thank you all', 'More tomorrow', 'It was cold'];
export class Pages {
  /* lag: seconds that a write needs to each copy. rule: any | leader (for `hold` seconds after your write) | number | account | same.
     gap: seconds between the writes of other people, jitter 0..1 makes them uneven. crowd: other readers a second, all: they all go to the leader */
  constructor({ lag = [6, 1.2], rule = 'any', hold = 2, last = 40, gap = 1.5, jitter = 0, seed = 3, way = .5, crowd = 0, all = false } = {}) {
    Object.assign(this, { t: 0, last, rule, hold, gap, jitter, way, crowd, all, r: dice(seed), turns: [], req: null, posting: null, reads: [], events: [], account: 0, own: 0, on: 'laptop', next: gap, dots: [], owe: 0, served: [], turn: 0, log: new Map() });
    for (let n = last - 24; n <= last; n++) this.log.set(n, this.other(n, (n - last) * gap));
    this.copies = lag.map((l, i) => { const has = last - Math.min(24, Math.ceil(l / gap - 1e-9)); return { i, lag: l, up: true, has: Math.max(has, last - 24), fly: [] }; });
    for (const c of this.copies) for (let n = c.has + 1; n <= last; n++) c.fly.push({ n, u: -this.log.get(n).at / c.lag });
    this.who = Object.fromEntries(['laptop', 'phone', 'mia'].map((k) => [k, { n: 0, at: -99, view: null }])); this.who.laptop.view = this.shot(LEADER);
  }
  other(n, at) { const here = n % 3 === 0; return { n, at, who: here ? PEOPLE[n / 3 % 6] : '', text: here ? WORDS[n / 3 % 8] : '' }; }
  has(i) { return i === LEADER ? this.last : this.copies[i].has; }
  up(i) { return i === LEADER || this.copies[i].up; }
  shot(i) { const has = this.has(i); return { from: i, has, at: this.t, list: [...this.log.values()].filter((e) => e.n <= has && e.who).slice(-6).reverse() }; }
  get me() { return this.who[this.on]; }
  write(who, text) { const n = ++this.last; this.log.set(n, who ? { n, at: this.t, who, text } : this.other(n, this.t)); this.log.delete(n - 60); for (const c of this.copies) c.fly.push({ n, u: 0 }); this.events.push({ kind: 'write', n, who }); return n; }
  stop(i) { const c = this.copies[i]; c.up = false; for (const f of c.fly) f.u = 0; this.events.push({ kind: 'stop', i }); }
  start(i) { this.copies[i].up = true; this.events.push({ kind: 'start', i }); }

  /* your comment goes to the leader. Its answer brings the page and the number */
  post() { if (this.posting || this.on === 'mia') return false; this.posting = { u: 0, back: false, on: this.on, text: OWN[this.own++ % OWN.length] }; return true; }
  /* what a request has to say: at least this number */
  ticket() { return this.on === 'mia' ? 0 : this.rule === 'account' ? this.account : this.rule === 'number' ? this.me.n : 0; }
  mine() { return this.rule === 'leader' ? Math.max(0, this.hold - (this.t - this.me.at)) : 0; }                // how long you still go to the leader
  route() {
    const up = [0, 1].filter((i) => this.copies[i].up); if (!up.length || this.mine() > 0) return LEADER; if (this.rule === 'same') return up[0];
    const need = this.ticket(), ok = up.filter((i) => this.copies[i].has >= need); if (!ok.length) return up.reduce((a, b) => (this.copies[b].has > this.copies[a].has ? b : a));
    const turn = this.turns.length ? this.turns.shift() : null; return turn !== null && ok.includes(turn) ? turn : ok[Math.floor(this.r() * ok.length)];
  }
  reload(to = null) { if (this.req) return false; this.req = { to: to ?? this.route(), need: this.ticket(), must: this.on === 'mia' ? 0 : this.account, on: this.on, state: 'going', u: 0, wait: 0 }; this.events.push({ kind: 'ask', to: this.req.to }); return true; }
  /* the page in front of you does not have your newest comment */
  missing(on = this.on) { const v = this.who[on].view; return !!v && this.account > 0 && v.has < this.account; }

  step(dt) {
    this.t += dt; if (this.gap > 0 && (this.next -= dt) <= 1e-9) { this.next += this.gap * (1 + this.jitter * (this.r() * 1.6 - .8)); this.write('', ''); }
    for (const c of this.copies) if (c.up) { for (const f of c.fly) f.u += dt / Math.max(.01, c.lag); while (c.fly.length && c.fly[0].u >= 1 - 1e-9) { c.has = c.fly.shift().n; this.events.push({ kind: 'copy', i: c.i, n: c.has, own: this.log.get(c.has)?.who === 'You' }); } }
    const p = this.posting; if (p && (p.u += dt / this.way) >= 1) { if (!p.back) { const n = this.write('You', p.text), w = this.who[p.on]; w.n = n; w.at = this.t; this.account = n; Object.assign(p, { back: true, u: 0, n, shot: this.shot(LEADER) }); } else { this.who[p.on].view = p.shot; this.posting = null; this.events.push({ kind: 'saved', n: p.n }); } }
    this.readers(dt); const q = this.req; if (!q) return;
    if (q.state === 'going' && (q.u += dt / this.way) >= 1) q.state = 'there';
    if (q.state === 'there') { if (!this.up(q.to)) q.to = this.route(); if (this.has(q.to) >= q.need) Object.assign(q, { shot: this.shot(q.to), state: 'coming', u: 0 }); else q.wait += dt; return; }
    if (q.state === 'coming' && (q.u += dt / this.way) >= 1) { const w = this.who[q.on], ok = q.shot.has >= q.must, back = q.shot.has < (w.read || 0); w.view = q.shot; w.read = q.shot.has; this.req = null; this.reads.push({ ok, back, from: q.to, wait: q.wait, has: q.shot.has, on: q.on }); this.events.push({ kind: 'page', ok, on: q.on }); }
  }
  /* everybody else, only to see who has how much to do */
  readers(dt) {
    if (!this.crowd && !this.dots.length && !this.served.length) return; for (const d of this.dots) d.u += dt / .7; for (const d of this.dots) if (d.u >= 1) this.served.push([this.t, d.to]); this.dots = this.dots.filter((d) => d.u < 1); while (this.served.length && this.served[0][0] < this.t - 3) this.served.shift(); if (!this.crowd) return;
    for (this.owe += dt * this.crowd; this.owe >= 1; this.owe--) { const up = [0, 1].filter((i) => this.copies[i].up); this.dots.push({ to: this.all || !up.length ? LEADER : up[this.turn++ % up.length], u: 0 }); }
  }
  share(i) { return this.served.length ? this.served.filter((s) => s[1] === i).length / this.served.length : 0; }
  run(s) { for (let k = 0; k < Math.round(s * 60); k++) this.step(1 / 60); return this; }
}

/* one person who writes every `every` seconds and reloads every `look` seconds: how often is the own comment not there? */
export function day({ secs = 120, every = 8, look = 1, ...o } = {}) {                   // in steps of 1/30 s
  const s = new Pages({ way: .02, jitter: 1, ...o }), dt = 1 / 30; let w = 1, r = 1.5; for (let k = 0; k < secs * 30; k++) { if ((w -= dt) <= 0) { w = every; s.post(); } if ((r -= dt) <= 0) { r = look; if (s.account) s.reload(); } s.step(dt); }
  const n = s.reads.length; return { reads: n, miss: s.reads.filter((x) => !x.ok).length, back: s.reads.filter((x) => x.back).length, leader: s.reads.filter((x) => x.from === LEADER).length, wait: s.reads.reduce((a, x) => a + x.wait, 0) / n };
}
/* you post, then you reload five times, one second apart. Which of the five pages have your comment? */
export function five({ dies = 0, ...o }) {
  const s = new Pages({ rule: 'same', ...o, way: .02 }); s.run(.5); s.post(); s.run(.1); const seen = []; for (let k = 1; k <= 5; k++) { if (dies && k === dies) s.stop(0); s.run(.9); s.reload(); s.run(.1); seen.push(!s.missing()); } return seen;
}
