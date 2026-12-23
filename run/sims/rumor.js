/* Many copies of one value, without a leader. Every copy takes writes on its own and stamps them with its own clock. News spread like a
   rumor: each second a copy that has some tells one other, picked at random (Demers and others, 1987). Time is in seconds. */
import { dice } from '../pen.js';

export class Rumor {
  /* n: copies. every: seconds between two talks. way: how long a message travels. loss: share of the messages that get lost.
     stop: a copy ends the rumor after so many talks with copies that knew it already (0: never). compare: every so many seconds a copy
     also picks another one and both compare what they have (0: never). both: keep writes that did not know of each other, instead of the newest */
  constructor({ n = 24, every = 1, way = .42, loss = 0, stop = 0, compare = 0, both = false, seed = 5, first = '8 pm' } = {}) {
    Object.assign(this, { n, every, way, loss, stop, compare, both, r: dice(seed), t: 0, air: [], events: [], talks: 0, all: [{ id: 0, text: first, stamp: -1e6, at: -1e6, by: '', over: [] }], curve: [] });
    this.copies = Array.from({ length: n }, (_, i) => ({ i, has: [0], hot: false, dull: 0, heard: -99, side: 0, skew: 0, next: Infinity, look: compare ? this.r() * compare : Infinity }));
  }
  best(list) { return list.reduce((a, b) => (this.all[b].stamp > this.all[a].stamp || (this.all[b].stamp === this.all[a].stamp && b > a) ? b : a)); }
  /* what is left when two copies put together what they have */
  merge(a, b) { const u = [...new Set([...a, ...b])]; if (!this.both) return [this.best(u)]; const old = new Set(u.flatMap((v) => this.all[v].over)); return u.filter((v) => !old.has(v)).sort((x, y) => x - y); }
  text(i) { return this.copies[i].has.map((v) => this.all[v].text); }
  get newest() { return this.best(this.all.map((v) => v.id)); }
  know(v = this.newest) { return this.copies.reduce((a, c) => a + (c.has.includes(v) ? 1 : 0), 0); }
  get agree() { const a = this.copies[0].has.join(); return this.copies.every((c) => c.has.join() === a); }

  write(i, text, by = '') {
    const c = this.copies[i], v = { id: this.all.length, text, at: this.t, stamp: this.t + c.skew, by, over: c.has.flatMap((x) => [x, ...this.all[x].over]) }; this.all.push(v); const has = this.both ? [v.id] : this.merge(c.has, [v.id]), took = has.includes(v.id);
    if (took) { c.has = has; this.wake(c); } this.events.push({ kind: 'write', i, v: v.id, took }); return v;
  }
  /* news make a copy talk. The first talk comes soon, not all copies talk in the same moment */
  wake(c) { c.hot = true; c.dull = 0; c.heard = this.t; c.next = this.t + this.every * (.55 + .45 * this.r()); }
  other(i) { const k = Math.floor(this.r() * (this.n - 1)); return k >= i ? k + 1 : k; }
  send(from, to, kind) { this.talks++; const a = this.copies[from], b = this.copies[to], cut = a.side !== b.side; this.air.push({ from, to, kind, has: [...a.has], u: 0, lost: cut || (this.loss && this.r() < this.loss) ? .5 : 0, cut }); }
  step(dt) {
    this.t += dt;
    for (const c of this.copies) { if (c.hot && this.t >= c.next) { c.next += this.every; if (this.n > 1) this.send(c.i, this.other(c.i), 'tell'); } if (this.t >= c.look) { c.look += this.compare; if (this.compare && this.n > 1) this.send(c.i, this.other(c.i), 'compare'); } }
    const left = []; for (const m of this.air) { m.u += dt / this.way; if (m.lost && m.u >= m.lost) { this.events.push({ kind: 'lost', from: m.from, to: m.to }); continue; } if (m.u < 1) { left.push(m); continue; } this.arrive(m, left); } this.air = left;
    /* for the picture: how many have each of the last three lines */
    if (!this.curve.length || this.t - this.curve.at(-1)[0] >= .1) { this.curve.push([this.t, this.all.slice(-3).map((v) => [v.id, this.know(v.id)])]); if (this.curve.length > 1200) this.curve.shift(); }
  }
  arrive(m, left) {
    const b = this.copies[m.to], a = this.copies[m.from], was = b.has.join(), now = this.merge(b.has, m.has); if (now.join() !== was) { b.has = now; this.wake(b); this.events.push({ kind: 'hear', i: b.i }); }
    else if (m.kind === 'tell' && this.stop && now.join() === m.has.join() && a.has.join() === now.join() && ++a.dull >= this.stop) a.hot = false;
    if (m.kind === 'compare' && now.join() !== m.has.join()) { this.talks++; left.push({ from: m.to, to: m.from, kind: 'back', has: [...now], u: 0, lost: 0 }); }
  }
  /* a wall between two groups: nothing gets through */
  cut(list) { this.copies.forEach((c) => { c.side = list.includes(c.i) ? 1 : 0; }); this.events.push({ kind: list.length ? 'cut' : 'heal' }); }
  run(s, dt = 1 / 60) { for (let k = 0; k < Math.round(s / dt); k++) this.step(dt); return this; }
  /* until nobody has anything to tell and nothing is on its way */
  get quiet() { return !this.air.length && !this.copies.some((c) => c.hot); }
}

/* how long until every copy has a write? The middle of a few runs */
export function spread(n, runs = 9, o = {}) { const l = []; for (let k = 0; k < runs; k++) { const s = new Rumor({ n, seed: 40 + k, ...o }); s.write(0, '9 pm'); while (s.know(1) < n && s.t < 200) s.step(1 / 20); l.push(s.t); } return l.sort((a, b) => a - b)[runs >> 1]; }
/* a rumor that ends by itself: how many never hear of it, as a share */
export function residue(n, stop, runs = 20) { let miss = 0, talks = 0; for (let k = 0; k < runs; k++) { const s = new Rumor({ n, stop, seed: 90 + k }); s.write(0, '9 pm'); while (!s.quiet && s.t < 200) s.step(1 / 20); miss += n - s.know(1); talks += s.talks; } return [miss / runs / n, talks / runs / n]; }
