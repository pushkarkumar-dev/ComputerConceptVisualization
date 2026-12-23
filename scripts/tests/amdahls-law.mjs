/* Amdahl's law: values worked out by hand, and the crew once more, tile by tile. */
import { job, lead, paint, total, times, tiles, paid, used, amdahl, gustafson, byHand } from '../../run/sims/crew.js';
import { dice } from '../../run/pen.js';

const at = (crew, o = {}) => job({ crew, ...o });
/* random jobs: everybody takes the next tile when the last one is ready. Is the sum the same? */
function wild(runs) { const r = dice(3); let wrong = 0; for (let k = 0; k < runs; k++) { const j = job({ crew: 1 + Math.floor(r() * 60), alone: Math.floor(r() * 60) + 38, fast: 1 + Math.floor(r() * 3) }); if (Math.abs(byHand(j) - total(j)) > 1e-6) wrong++; } return wrong; }

export default () => [
  ['one worker: 10 + 90', total(at(1)), 100], ['two: 10 + 45', total(at(2)), 55], ['ten: 10 + 9', total(at(10)), 19],
  ['16: 5,400 / 16 = 337.5, so 338 seconds', total(at(16)), 10 + 338 / 60], ['32: 169 seconds', total(at(32)), 10 + 169 / 60], ['1,024: 5.3 tiles each, so 6 seconds', paint(at(1024)), .1],
  ['times faster with 1,024: 100 / 10.1', times(at(1024)), 9.90099], ['the law for 16: 1 / (.1 + .9 / 16)', amdahl(.1, 16), 6.4], ['for 32', amdahl(.1, 32), 7.80488], ['5% for one, and no end of workers', Math.round(amdahl(.05, 1e9)), 20],
  ['90% of the work twice as fast: 1 / (.1 + .45)', amdahl(.1, 2), 1.81818],
  ['the scene twice as fast, 16 workers: 5 + 338 s', total(at(16, { fast: 2 })), 5 + 338 / 60], ['four workers, scene twice as fast: 5 + 22.5', total(at(4, { fast: 2 })), 27.5], ['eight workers: 10 + 11.25', total(at(8)), 21.25],
  ['ten workers are paid for 190 minutes', paid(at(10)), 190], ['100 of them are work', used(at(10)), 100 / 190],
  ['a picture for each of 16: 10 + 90', total(at(16, { grow: 1 })), 100], ['its tiles', tiles(at(16, { grow: 1 })), 86400], ['10 + 16 x 90 minutes of work in 100', times(at(16, { grow: 1 })), 14.5], ['1,024: 10 + 92,160', times(at(1024, { grow: 1 })), 921.7], ['Gustafson: s + (1 - s) n', gustafson(.1, 1024), 921.7],
  /* 1% for one: n workers are paid n x (1 + 99 / n) = n + 99 minutes. Half of that is 100 when n = 101 */
  ['1% for one: 101 workers, half of the time is work', used(at(101, { alone: 1 })) >= .49, true], ['64 workers: still more than half', used(at(64, { alone: 1 })) > .5, true], ['128: less than half', used(at(128, { alone: 1 })) < .5, true], ['the scene with 1%', lead(at(9, { alone: 1 })), 1],
  ['40 random crews, tile by tile', wild(40), 0],
];
