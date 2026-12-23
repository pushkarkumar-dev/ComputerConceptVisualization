/* The LSM tree against a plain map, and the numbers of the story worked out by hand. */
import { LSM, Filter, plant } from '../../run/sims/lsm.js';
import { dice } from '../../run/pen.js';
const KEYS = 'ABCDEFGHJKMNPRST', BIG = 'A C D F | G H K N | >0 >1 B E J M | P R S T | >0 >1 C E H M | B N P S | >0 C G J S | A D N R |';

/* random writes, deletes and reads: how often does the tree say something else than a map? */
function wrong(marks, seeds) {
  let bad = 0; for (let seed = 1; seed <= seeds; seed++) {
    const r = dice(seed), t = new LSM({ mem: 2 + (r() * 5 | 0), file: 2 + (r() * 4 | 0), runs: 1 + (r() * 3 | 0), first: 4 + (r() * 9 | 0), step: 2 + (r() * 3 | 0), deep: 1 + (r() * 3 | 0), style: r() < .5 ? 'level' : 'tier', bits: r() < .5 ? 0 : 6, marks }), m = new Map();
    for (let i = 0; i < 250; i++) { const k = KEYS[r() * 16 | 0]; if (r() < .25) { t.put(k, true); m.delete(k); } else { t.put(k); m.set(k, t.times.get(k)); } if (i % 9 === 0) for (const q of KEYS) if (t.get(q) !== (m.get(q) ?? null)) bad++; }
  } return bad;
}
export default () => {
  const plain = plant(BIG), smart = plant(BIG, { bits: 10 }), t = plant(BIG); t.bill = { you: 8, log: 8, flush: 8, merge: [], opened: 0, reads: 0 }; const all = t.onDisk, one = t.merge(0), two = t.merge(1);
  let fp = 0; const f = new Filter(Array.from({ length: 1500 }, (_, i) => 'k' + i), 10); for (let i = 0; i < 20000; i++) if (f.maybe('x' + i)) fp++; const theory = (1 - Math.exp(-7 / 10)) ** 7;
  const gone = plant('A C D F | G H K N | >0 >1 B C E J | M P R S | >0 D G K R | B F P -C |'); gone.merge(0); const kept = gone.copies('C'); gone.merge(1);
  const pairs = []; for (let a = 0; a < 4; a++) for (let b = a + 1; b < 4; b++) { const x = plant('A C D F | B C E G | A D H J | B C E K |'), was = [...KEYS].map((k) => x.get(k)); x.pair(a, b); while (x.next()); x.end(); if ([...KEYS].some((k, i) => x.get(k) !== was[i])) pairs.push([4 - a, 4 - b]); }
  return [
    ['wrong answers in 80 random runs', wrong('last', 80), 0], ['a marker that is dropped too early brings keys back', wrong('first', 20) > 0, true],
    ['files on disk', plain.fileCount, 8], ['entries on disk', all, 32], ['Q without filters: two files of level 0, one of level 1, one of level 2', plain.look('Q').opened, 4], ['Q with filters', smart.look('Q').opened, 0],
    ['first merge: {A C D G J N R S} and {B C E H M N P S}', one.out.length, 13], ['second merge: all 16 keys', two.out.length, 16], ['the bill: 8 in the log, 8 out of memory, 13, 16', t.wrote, 45],
    ['a filter with 10 bits is wrong as often as the formula says, within a tenth of a percent', Math.abs(fp / 20000 - theory) < .001, true], ['a filter never misses a key', Array.from({ length: 1500 }, (_, i) => f.maybe('k' + i)).every(Boolean), true],
    ['after the first merge: the marker and C1', kept, 2], ['after the last one', gone.copies('C'), 0], ['the only two files that may not be merged', pairs, [[4, 1]]],
  ];
};
