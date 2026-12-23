/* MESI: four caches, one memory. Nobody ever reads an old value, and a line that is M or E is nowhere else. */
import { Mesi, counters } from '../../run/sims/mesi.js';
import { dice } from '../../run/pen.js';
function chaos() {
  let bad = 0, stale = 0; const r = dice(3);
  for (let run = 0; run < 400; run++) { const s = new Mesi(2 + run % 3, 1 + run % 2), truth = s.memory.map((l) => [...l]); for (let i = 0; i < 200; i++) { const c = Math.floor(r() * s.cores.length), l = Math.floor(r() * s.memory.length), b = Math.floor(r() * 8); if (r() < .5) { const v = Math.floor(r() * 1e6); s.write(c, b, l, v); truth[l][b] = v; } else if (s.read(c, b, l).at(-1).v !== truth[l][b]) stale++; if (!s.sound()) bad++; } }
  return { bad, stale };
}
function walk() { const m = new Mesi(4), o = []; m.read(0, 0); o.push(m.letters()); const quiet = m.messages; m.write(0, 0, 0, 7); o.push(m.letters(), m.messages - quiet); m.read(1, 0); o.push(m.letters()); m.read(2, 0); o.push(m.letters()); m.write(3, 0, 0, 9); o.push(m.letters()); return o.map((x) => (typeof x === 'string' ? x.replace(/\s/g, '') : x)); }
export default () => [
  /* one reader: E. It writes without a message: M. A second and a third reader: all S. Then core 3 writes: only its copy is left */
  ['the letters of a short walk, and the messages of the silent write', walk(), ['EIII', 'MIII', 0, 'SSII', 'SSSI', 'IIIM']],
  ['80,000 random reads and writes', chaos(), { bad: 0, stale: 0 }],
  ['two counters 8 bytes apart share a line: it moves for every write', counters({ gap: 8, threads: 2 }).moves >= 1999, true],
  ['64 bytes apart: each line is fetched once', counters({ gap: 64, threads: 2 }).moves, 2],
];
