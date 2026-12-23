/* The filter against values worked out by hand, and random runs: it never misses a word that was added. */
import { Bloom, rate, best, name } from '../../run/sims/bloom.js';

const filter = (n, m, k, seed = 1) => { const f = new Bloom(m, k, seed); for (let i = 0; i < n; i++) f.add(name(2 * i)); return f; }, wrong = (f, asks) => { let w = 0; for (let i = 0; i < asks; i++) if (f.has(name(2 * i + 1))) w++; return w / asks; };
export default () => {
  const small = new Bloom(32, 3, 390911); ['cat', 'dog', 'owl', 'bee'].forEach((w) => small.add(w));
  let missed = 0, off = 0; for (let s = 1; s <= 30; s++) { const n = 20 * s, f = filter(n, 300 + 100 * s, 1 + s % 12, s); for (let i = 0; i < n; i++) if (!f.has(name(2 * i))) missed++; let on = 0; for (const b of f.bits) on += b; if (on !== f.on) off++; }
  let seven = 0, ten = 0, guess = 0; for (let s = 1; s <= 40; s++) { const f = filter(100, 1000, 7, s); seven += wrong(f, 1500) / 40; guess += -1000 / 7 * Math.log(1 - f.on / 1000) / 40; ten += wrong(filter(200, 1000, 7, s), 500) / 40; }
  const twice = new Set(); for (let i = 0; i < 50000; i++) twice.add(name(i));
  return [
    ['wrong answers, 100 words in 1,000 bits, 7 places: (1 - e^-0.7)^7', rate(100, 1000, 7), .0081937], ['the same with 20 places: (1 - e^-2)^20', rate(100, 1000, 20), .0545679], ['the same with one place: 1 - e^-0.1', rate(100, 1000, 1), .0951626],
    ['15 bits for each word, 10 places', rate(100, 1500, 10), .0007444], ['twice as many words as planned', rate(200, 1000, 7), .1377770], ['an empty filter is never wrong', rate(0, 1000, 7), 0],
    ['best number of places: 10 ln 2 = 6.9', best(100, 1000), 7], ['best number of places: 15 ln 2 = 10.4', best(100, 1500), 10], ['best number of places: 4 ln 2 = 2.8', best(50, 200), 3],
    ['places of cat, dog, owl and bee', ['cat', 'dog', 'owl', 'bee'].map((w) => small.places(w)), [[13, 24, 3], [17, 26, 3], [25, 6, 19], [7, 30, 21]]], ['bits that are on after four words', small.on, 11], ['fox: two on, the third is off', small.look('fox'), 3], ['cow was never added, and all its bits are on', small.has('cow'), true],
    ['30 filters, no word that was added is ever missed', missed, 0], ['the number of bits that are on is counted right', off, 0], ['no made-up word comes twice', twice.size, 50000],
    ['40 filters are wrong about as often as the formula says', Math.abs(seven / rate(100, 1000, 7) - 1) < .15, true], ['the same with 200 words', Math.abs(ten / rate(200, 1000, 7) - 1) < .1, true], ['the bits that are on tell how many words there are', Math.abs(guess - 100) < 5, true],
  ];
};
