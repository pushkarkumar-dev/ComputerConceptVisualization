/* Three ways to choose what leaves a cache. */
import { LRU, LFU, ARC, race, list, times } from '../../run/sims/caches.js';
import { dice } from '../../run/pen.js';
function rules() {
  const r = dice(7); let bad = 0;
  for (let run = 0; run < 300; run++) {
    const c = 1 + Math.floor(r() * 8), a = new ARC(c), l = new LRU(c), u = new LFU(c), K = 2 + Math.floor(r() * 20);
    for (let i = 0; i < 300; i++) { const k = 'k' + Math.floor(r() ** (1 + run % 3) * K); a.ask(k); l.ask(k); u.ask(k); const all = [...a.t1, ...a.t2, ...a.b1, ...a.b2]; if (a.t1.length + a.t2.length > c || a.t1.length + a.b1.length > c || all.length > 2 * c || new Set(all).size !== all.length || a.p < 0 || a.p > c || !a.has(k) || l.keys.length > c || u.keys.length > c || !l.has(k) || !u.has(k)) bad++; }
  }
  return bad;
}
const hits = (keys, size, first) => race(list(keys), size, undefined, first ? list(first) : []);
export default () => [
  /* 3 places: A B C miss, A is found, D takes the place of B, B misses again */
  ['A B C A D B with three places, LRU finds one', hits('A B C A D B', 3).LRU, 1],
  /* D takes the place of B, so C is still there */
  ['A B C A D C with three places, LRU finds two', hits('A B C A D C', 3).LRU, 2],
  ['five keys in a loop and four places: LRU finds nothing', race(times('A B C D E', 4), 4, undefined, list('A B C D E')).LRU, 0],
  ['five keys in a loop and five places: everything', race(times('A B C D E', 4), 5, undefined, list('A B C D E')).LRU, 20],
  /* A, B and C have been used ten times each. X, Y and Z push each other out and never get a place that lasts */
  ['old favourites block LFU', race(times('X Y Z', 10), 3, undefined, times('A B C', 10)).LFU, 0],
  ['the same for LRU: three misses, then 27 found', race(times('X Y Z', 10), 3, undefined, times('A B C', 10)).LRU, 27],
  ['the rules of the ARC paper in 90,000 random requests: broken', rules(), 0],
];
