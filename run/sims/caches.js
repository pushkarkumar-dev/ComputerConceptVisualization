/* Three ways to decide what leaves a full cache. ask(key) says what happened: { hit, out, back }.
   out is the key that was thrown out, back tells ARC's lists of ghosts: 1 or 2 when the key was found in one of them. */

/* out goes the one that was not used for the longest time; first in the list is the newest */
export class LRU {
  constructor(size) { this.size = size; this.keys = []; this.hits = this.asked = 0; }
  ask(k) {
    this.asked++; const i = this.keys.indexOf(k), hit = i >= 0; let out = null; if (hit) { this.hits++; this.keys.splice(i, 1); } else if (this.keys.length >= this.size) out = this.keys.pop();
    this.keys.unshift(k); return { hit, out };
  }
  has(k) { return this.keys.includes(k); }
}

/* out goes the one that was asked for least often; when two are equal, the one that was not used for longer */
export class LFU {
  constructor(size) { this.size = size; this.keys = []; this.count = new Map(); this.last = new Map(); this.t = 0; this.hits = this.asked = 0; }
  ask(k) {
    this.asked++; this.t++; const hit = this.count.has(k); let out = null; if (hit) this.hits++; else if (this.count.size >= this.size) { out = this.keys.at(-1); this.count.delete(out); this.last.delete(out); }
    this.count.set(k, (this.count.get(k) || 0) + 1); this.last.set(k, this.t); this.keys = [...this.count.keys()].sort((a, b) => this.count.get(b) - this.count.get(a) || this.last.get(b) - this.last.get(a)); return { hit, out };
  }
  has(k) { return this.count.has(k); }
}

/* Megiddo and Modha, "ARC: A Self-Tuning, Low Overhead Replacement Cache", FAST 2003, figure 4, line by line.
   t1: seen once, t2: seen again; b1, b2: ghosts, only the names of what left t1 and t2; p: how many places t1 should have. First is the newest. */
export class ARC {
  constructor(size) { this.size = size; this.t1 = []; this.t2 = []; this.b1 = []; this.b2 = []; this.p = 0; this.hits = this.asked = 0; }
  replace(ghost2) { const { t1, t2, b1, b2, p } = this; if (t1.length && ((ghost2 && t1.length === p) || t1.length > p)) { const k = t1.pop(); b1.unshift(k); return k; } const k = t2.pop(); if (k !== undefined) b2.unshift(k); return k ?? null; }
  ask(k) {
    this.asked++; const c = this.size, { t1, t2, b1, b2 } = this, drop = (l) => { const i = l.indexOf(k); if (i < 0) return false; l.splice(i, 1); return true; };
    if (drop(t1) || drop(t2)) { this.hits++; t2.unshift(k); return { hit: true, out: null }; }
    if (b1.includes(k)) { this.p = Math.min(c, this.p + Math.max(b2.length / b1.length, 1)); const out = this.replace(false); drop(b1); t2.unshift(k); return { hit: false, out, back: 1 }; }
    if (b2.includes(k)) { this.p = Math.max(0, this.p - Math.max(b1.length / b2.length, 1)); const out = this.replace(true); drop(b2); t2.unshift(k); return { hit: false, out, back: 2 }; }
    let out = null; const l1 = t1.length + b1.length, all = l1 + t2.length + b2.length;
    if (l1 === c) { if (t1.length < c) { b1.pop(); out = this.replace(false); } else out = t1.pop(); } else if (all >= c) { if (all === 2 * c) b2.pop(); out = this.replace(false); }
    t1.unshift(k); return { hit: false, out };
  }
  has(k) { return this.t1.includes(k) || this.t2.includes(k); }
  get keys() { return [...this.t1, ...this.t2]; }
}

export const KINDS = { LRU, LFU, ARC };
/* how many of a list of keys each one finds */
export function race(keys, size, kinds = ['LRU', 'LFU', 'ARC'], first = []) { const o = {}; for (const n of kinds) { const c = new KINDS[n](size); first.forEach((k) => c.ask(k)); c.hits = 0; keys.forEach((k) => c.ask(k)); o[n] = c.hits; } return o; }
export const list = (t) => t.trim().split(/[\s,]+/).filter(Boolean);
export const times = (t, n) => Array.from({ length: n }, () => list(t)).flat();
