/* A Bloom filter: m bits, k places for every word. Two hash functions are enough to make all k places: a, a + b, a + 2b, …
   (Kirsch and Mitzenmacher, "Less Hashing, Same Performance: Building a Better Bloom Filter", 2008). */
const mix = (h) => { h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); return (h ^ (h >>> 16)) >>> 0; };
const hash = (w, seed) => { let h = (0x811c9dc5 ^ seed) >>> 0; for (let i = 0; i < w.length; i++) h = Math.imul(h ^ w.charCodeAt(i), 0x01000193) >>> 0; return mix(h); };

export class Bloom {
  constructor(m, k, seed = 1) { this.m = m; this.k = k; this.seed = seed; this.bits = new Uint8Array(m); this.on = 0; this.words = 0; }
  places(w) { const a = hash(w, this.seed), b = hash(w, this.seed + 77) | 1, l = []; for (let i = 0; i < this.k; i++) l.push(((a + Math.imul(i, b)) >>> 0) % this.m); return l; }
  set(i, v = 1) { if (this.bits[i] !== v) { this.bits[i] = v; this.on += v ? 1 : -1; } }
  add(w) { this.words++; for (const i of this.places(w)) this.set(i); }
  /* how many places it has to look at: it stops at the first bit that is off. k + 1 means all of them are on */
  look(w) { const a = hash(w, this.seed), b = hash(w, this.seed + 77) | 1; for (let i = 0; i < this.k; i++) if (!this.bits[((a + Math.imul(i, b)) >>> 0) % this.m]) return i + 1; return this.k + 1; }
  has(w) { return this.look(w) > this.k; }
}
/* the share of wrong answers one may expect: n words, m bits, k places for each word */
export const rate = (n, m, k) => (1 - Math.exp(-k * n / m)) ** k;
/* the number of places that gives the fewest wrong answers */
export const best = (n, m) => { let b = 1; for (let k = 2; k <= 30; k++) if (rate(n, m, k) < rate(n, m, b)) b = k; return b; };
/* made-up words, never the same one twice: a million of them. The even ones may go into the filter, the odd ones never do */
const A = 'bdfghjklmnprstvwyzcq', B = 'aeiou';
export function name(n) { let x = (n * 387421 + 271829) % 1000000, w = ''; for (let i = 0; i < 3; i++) { w += A[Math.floor(x % 100 / 5)] + B[x % 5]; x = Math.floor(x / 100); } return w; }
