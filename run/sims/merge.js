/* Data that several phones change on their own and merge later, without asking anybody. No picture in here. */
import { dice } from '../pen.js';

export const sum = (l) => l.reduce((a, b) => a + b, 0);
/* a counter with a box for each phone: a phone adds only in its own box, a merge keeps the larger number of every box */
export const larger = (a, b) => a.map((v, k) => Math.max(v, b[k]));

/* A list that several people change. Three ways to remember what was taken off:
     plain   not at all: the item is gone from this copy, and a merge puts both copies together
     names   the name is written down, and what is written down stays off
     labels  every add gets a label of its own; what is written down are the labels this copy has seen */
export class List {
  constructor(me, how = 'labels', from = null) { this.me = me; this.how = how; this.n = from ? from.n : 0; this.adds = from ? from.adds.map((a) => ({ ...a })) : []; this.gone = from ? [...from.gone] : []; }
  copy() { return new List(this.me, this.how, this); }
  key(a) { return this.how === 'labels' ? a.tag : a.item; }
  get shown() { return this.adds.filter((a) => !this.gone.includes(this.key(a))); }
  get items() { return [...new Set(this.shown.map((a) => a.item))].sort(); }
  has(item) { return this.items.includes(item); }
  add(item) { const a = { item, tag: this.me + (++this.n) }; if (!this.adds.some((b) => this.key(b) === this.key(a))) this.adds.push(a); return a; }
  drop(item) { const l = this.shown.filter((a) => a.item === item); if (this.how === 'plain') this.adds = this.adds.filter((a) => a.item !== item); else this.gone = [...new Set([...this.gone, ...l.map((a) => this.key(a))])]; return l; }
  take(o) { for (const a of o.adds) if (!this.adds.some((b) => this.key(b) === this.key(a))) this.adds.push({ ...a }); this.gone = [...new Set([...this.gone, ...o.gone])]; return this; }
}

/* Copies fly around in a random order. Some come late, some come twice, some never. At the end everybody sends once more to everybody,
   in a random order too. start: the state of each phone; copy and take: how to copy it and how to merge one into another */
export function mixed(seed, start, { copy = (s) => [...s], take = larger } = {}) {
  const r = dice(seed), pick = (n) => Math.floor(r() * n), s = start.map(copy), post = [], n = s.length, land = () => { const k = pick(post.length), [to, x] = post[k]; if (r() > .25) post.splice(k, 1); if (r() > .2) s[to] = take(s[to], copy(x)); };
  for (let k = 0; k < 14; k++) { const from = pick(n); post.push([(from + 1 + pick(n - 1)) % n, copy(s[from])]); while (post.length && r() < .5) land(); } for (let k = 0; k < 6 && post.length; k++) land();
  const last = []; for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) if (a !== b) last.push([a, b]); while (last.length) { const [a, b] = last.splice(pick(last.length), 1)[0]; s[b] = take(s[b], copy(s[a])); } return s;
}

/* a week with a list that remembers names: what is on it, and what do people want? days: 'add milk', 'take it off' or 'nothing' */
export function week(days, how = 'names') {
  const l = [new List('A', how), new List('B', how)], log = []; let want = false, off = -1;
  days.forEach((d, k) => { const me = l[k % 2]; if (d === 'add milk') { me.add('milk'); want = true; } if (d === 'take it off') { if (me.has('milk')) off = k; me.drop('milk'); want = false; } l[1 - k % 2].take(me); l[k % 2].take(l[1 - k % 2]); log.push({ want, on: me.has('milk') }); }); return { want, on: l[0].has('milk'), same: l[0].has('milk') === l[1].has('milk'), off, log };
}
