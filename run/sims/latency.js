/* How long things take, in nanoseconds, there and back. Every number has a year and a place where it was measured or promised; what light
   needs is computed. was: the famous list of 2012 (gist.github.com/jboner/2841832), by Jeff Dean, originally by Peter Norvig. */
const rad = (d) => d * Math.PI / 180;
/* the shortest way between two places on the globe, in km */
export function way([a, b], [c, d]) { const h = Math.sin(rad(c - a) / 2) ** 2 + Math.cos(rad(a)) * Math.cos(rad(c)) * Math.sin(rad(d - b) / 2) ** 2; return 2 * 6371.0088 * Math.asin(Math.sqrt(h)); }
export const KM = Math.round(way([37.7749, -122.4194], [52.3676, 4.9041]));      // San Francisco to Amsterdam
export const GLASS = 299792.458 / 1.4682;                                        // km a second: light in vacuum, divided by the index of the fibre (Corning SMF-28 Ultra, 1550 nm)
export const light = (km) => 2 * km / GLASS * 1e9;                               // there and back, in ns
export const SEEK = 7.6e6, TURN = 60 / 7200 * 1e9;                               // the arm of a disk, and one turn of it

export const THINGS = {
  l1: { name: 'L1 cache', short: 'L1 cache', ns: 1, was: .5, from: 'AMD, 2024: 4 clock ticks on a Zen 5 core. At 4 to 5 GHz that is close to 1 ns.' },
  ram: { name: 'Memory', short: 'Memory', ns: 100, was: 100, from: 'Meta, 2022: 80 to 140 ns on its servers. The list of 2012 says 100 ns as well.' },
  net: { name: 'Next machine', short: 'Next door', ns: 67e3, was: 500e3, from: 'Google Cloud, 2020: 67 µs for a small question and its answer between two machines in one zone.' },
  ssd: { name: 'SSD', short: 'SSD', ns: 80e3, was: 150e3, from: 'Micron 7450, data sheet of 2022: 80 µs for 4 KB from a random place, one read at a time.' },
  hdd: { name: 'Disk', short: 'Disk', ns: SEEK + TURN / 2, was: 10e6, from: 'HGST Ultrastar 7K6000, 2015: 7.6 ms for the arm, then half a turn at 7,200 turns a minute, 4.2 ms.' },
  sea: { name: 'Across the ocean', short: 'Ocean', ns: 145e6, was: 150e6, from: 'Microsoft, July 2026: the median from its region in California to the one in the Netherlands and back.' },
  /* two that are computed */
  glass: { name: 'Light alone', short: 'Light', ns: light(KM), from: `Computed: ${KM.toLocaleString('en-US')} km of glass there and back, on the shortest way.` },
  near: { name: 'A copy nearby', short: 'A copy', ns: 67e3 + light(100), from: 'Computed: the trip next door, and 100 km of glass there and back.' },
};
export const ORDER = ['l1', 'ram', 'net', 'ssd', 'hdd', 'sea'];
export const span = (id, old) => (old ? THINGS[id].was : THINGS[id].ns);
export const times = (a, b) => Math.round(THINGS[a].ns / THINGS[b].ns);           // how many of b fit into one of a

/* a cache that stands km away: the trip next door, the way through the glass, and the memory over there. 0 km is this machine */
export const cacheAt = (km) => (km === 0 ? THINGS.ram.ns : THINGS.net.ns + light(km < 1 ? 0 : km) + THINGS.ram.ns);
/* how far away may it be, and still beat this drive? */
export const reach = (id) => (THINGS[id].ns - THINGS.net.ns - THINGS.ram.ns) / 2 * GLASS / 1e9;

/* 0.5 ns, 67 µs, 12 ms, 1.2 s */
export function fmt(ns) {
  const [v, u] = ns < 999.5 ? [ns, 'ns'] : ns < 999.5e3 ? [ns / 1e3, 'µs'] : ns < 999.5e6 ? [ns / 1e6, 'ms'] : [ns / 1e9, 's'];
  return u === 's' && v >= 99.5 ? human(ns / 1e9) : `${v >= 9.95 || Math.abs(v - Math.round(v)) < .05 ? Math.round(v) : v.toFixed(1)} ${u}`;
}
/* seconds, in the words of a human: 1 min 40 s, 22 hours, 4.6 years */
export function human(s) {
  const one = (v, w) => { const n = v < 9.95 ? Math.round(v * 10) / 10 : Math.round(v); return `${n.toLocaleString('en-US')} ${w}${n === 1 ? '' : 's'}`; };
  if (s < 60) return one(s, 'second'); if (s < 600) { const m = Math.floor(s / 60), r = Math.round(s % 60); return r ? `${m} min ${r} s` : one(m, 'minute'); } if (s < 5400) return one(Math.round(s / 60), 'minute'); if (s < 129600) return one(Math.round(s / 3600), 'hour');
  if (s < 45 * 86400) return one(Math.round(s / 86400), 'day'); if (s < 31557600) return one(s / 2629800, 'month'); return one(s / 31557600, 'year');
}
/* how much slower than life: 40 million */
export function slower(pace) { const n = 1e9 / pace, two = (v) => +v.toPrecision(2); return n >= .95e9 ? `${two(n / 1e9)} billion` : n >= .95e6 ? `${two(n / 1e6)} million` : two(n).toLocaleString('en-US'); }
