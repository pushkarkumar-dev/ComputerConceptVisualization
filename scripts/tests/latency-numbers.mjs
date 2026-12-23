/* Values worked out by hand: light in glass, the distances, the factors, and how far a cache may stand. */
import { THINGS, KM, GLASS, light, times, cacheAt, reach, fmt, human, slower, way } from '../../run/sims/latency.js';
const near = (a, b, d) => Math.abs(a - b) <= d;
export default () => [
  ['299,792 km/s through glass of 1.4682', near(GLASS, 204190, 5), true],
  ['a quarter of the globe', near(way([0, 0], [0, 90]), 10007.6, 1), true],
  ['the other end of the globe', near(way([0, 0], [0, 180]), 20015.1, 1), true],
  ['the way back is as long', near(way([37.7749, -122.4194], [52.3676, 4.9041]), way([52.3676, 4.9041], [37.7749, -122.4194]), 1e-6), true],
  ['San Francisco to Amsterdam', near(KM, 8773, 1), true],
  ['light there and back, in ms', near(light(KM) / 1e6, 2 * 8773 / 204.19, .01), true],
  ['100 km there and back is almost 1 ms', near(light(100) / 1e6, .979, .001), true],
  ['reads: L1 in memory, memory in the SSD, SSD in the disk', [times('ram', 'l1'), times('ssd', 'ram'), times('hdd', 'ssd')], [100, 800, 147]],
  ['the disk: 7.6 ms for the arm and half of 8.33 ms', near(THINGS.hdd.ns / 1e6, 7.6 + 8.3333 / 2, .001), true],
  ['a cache here, in the building, 10 km and 100 km away', [0, .1, 10, 100].map((k) => fmt(cacheAt(k))), ['100 ns', '67 µs', '165 µs', '1 ms']],
  ['a cache as far as this limit is as fast as the SSD', near(cacheAt(reach('ssd')), THINGS.ssd.ns, 1), true],
  ['and the same for the disk', near(cacheAt(reach('hdd')), THINGS.hdd.ns, 1), true],
  ['times in words', [1, 100, 66590, 999.6, 11.76e6, 145e6, 14.5e9].map(fmt), ['1 ns', '100 ns', '67 µs', '1 µs', '12 ms', '145 ms', '15 s']],
  ['one second for a nanosecond', [1, 100, 800, 67e3, 80e3, 11.7667e6, 145e6].map(human), ['1 second', '1 min 40 s', '13 minutes', '19 hours', '22 hours', '4.5 months', '4.6 years']],
  ['how much slower than life', [1, 100, 1e5, 1e8].map(slower), ['1 billion', '10 million', '10,000', '10']],
];
