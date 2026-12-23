/* Distances and times against a table in a book, the net against numbers that can be counted on paper and against a second, very simple model. */
import { city, km, roundTrip, land, circle, CITIES } from '../../run/sims/earth.js';
import { Net, Browsers, measure, places, SYDNEY, LOCAL } from '../../run/sims/cdn.js';
import { dice } from '../../run/pen.js';
import { visitTwo } from '../../run/scenes/cdn-architecture.js';

const c = city, F = c('Frankfurt'), near = (a, b, d) => Math.abs(a - b) <= d;

/* one city, one page, equal requests wait: a request every `gap` ms. Written without the net, step by step on a list of requests */
function byHand(d, ttl, gap, total) { let trips = 0, until = -1, back = -1; for (let t = 0; t < total; t += gap) { if (t < back || t < until) continue; trips++; const born = t + d; until = born + ttl; back = t + 2 * d; } return trips; }
function oneCity(i, ttl, rate, total) { const n = new Net({ only: new Set([i]), readers: 0, edges: 10, ttl }); let t = 0; const gap = 1000 / rate; while (t < total) { n.ask(i, '0'); n.run(gap); t += gap; } return n.up; }

export default () => {
  const out = [], say = (what, got, wanted) => out.push([what, got, wanted]);
  /* High Performance Browser Networking, table 1-1: 56 ms and 160 ms there and back, 42 ms to San Francisco */
  say('New York to London, there and back, as in the book', near(roundTrip(c('New York'), c('London')), 56, 1), true); say('New York to Sydney', near(roundTrip(c('New York'), c('Sydney')), 160, 1), true); say('New York to San Francisco', near(roundTrip(c('New York'), c('San Francisco')), 42, 1), true);
  say('from the equator to the pole is a quarter of the earth', Math.round(km({ lat: 0, lon: 0 }, { lat: 90, lon: 0 })), Math.round(Math.PI / 2 * 6371)); say('Sydney to Frankfurt in km', Math.round(km(c('Sydney'), F)), 16484);
  say('a circle of 5,000 km is 5,000 km away everywhere', circle(F, 5000, 24).every((q) => near(km(F, q), 5000, .01)), true); say('200 cities, all different, without the origin', [new Set(places(200).map((q) => q.name)).size, places(200).some((q) => q.name === 'Frankfurt')], [200, false]);
  const dots = land(), has = (la, lo) => dots.some(([a, b]) => Math.abs(a - la) < 1.5 && Math.abs(b - lo) < 1.5); say('land: Sahara, Siberia, Brazil, Australia', [[23, 10], [62, 100], [-10, -52], [-25, 134]].every(([a, b]) => has(a, b)), true); say('sea: the Atlantic, the Indian Ocean, the Tasman Sea', [[30, -45], [-30, 80], [-38, 160]].some(([a, b]) => has(a, b)), false); say('cities with no land dot within 2.5 degrees: only these, all on islands', CITIES.filter((q) => !dots.some(([a, b]) => Math.abs(a - q.lat) < 2.5 && Math.abs(b - q.lon) < 2.5)).map((q) => q.name), ['San Juan', 'Makassar', 'Kingston', 'Naha', 'Port Louis']);

  /* ten cities, 50 files: 10 x 50 trips. With a shield 50 */
  const all = (shield) => { const n = new Net({ files: 50, rate: 10000, limit: 10000, ttl: Infinity, shield }); n.run(2000); return [n.asked, n.up, n.top]; }; say('50 files in ten cities', all(false), [10000, 500, 500]); say('and with a shield', all(true), [10000, 500, 50]);
  /* a copy of one second in 200 cities */
  const m = measure({ edges: 200, rate: 10000 }), loose = measure({ edges: 200, rate: 10000, join: false }), s = measure({ edges: 200, rate: 10000, shield: true }); say('200 cities: at most 200 a second', m.top > 150 && m.top <= 200, true); say('without waiting: many more', loose.top > 3 * m.top, true); say('with a shield: one a second, or a little less, because a round is 1 second and the way', s.top > .98 && s.top < 1, true);
  say('a shield, copies of 2 and 5 seconds: 10 and 4 trips in 20 seconds', [2000, 5000].map((ttl) => { const n = new Net({ edges: 50, rate: 1000, ttl, shield: true }); n.run(19900); return n.top; }), [10, 4]); say('no copies: every request goes all the way', [measure({ cdn: false, edges: 200, rate: 10000 }).near, measure({ edges: 200, rate: 10000, key: 'cookie' }).near], [0, 0]);
  say('more cities, shorter waits', [10, 50, 200].map((edges) => measure({ edges, readers: 200, rate: 10000 }).ms).every((v, i, l) => !i || v < l[i - 1]), true);
  /* the quick count of Break it: against sums on paper, and against the net itself, request by request */
  const each = (edges, ttl, more) => measure({ edges, readers: 200, rate: 10000, ttl, ...more }).top; say('10 cities, 5 seconds: 2 a second. 10 cities, 60 seconds: 10 a minute. A shield, 60 seconds: 1 a minute', [Math.round(each(10, 5000)), Math.round(each(10, 60000) * 60), Math.round(each(10, 60000, { shield: true }) * 60)], [2, 10, 1]);
  const played = (o, secs) => { const q = new Net({ warm: true, ...o }); q.run(3000); const a = q.top; let sum = 0, hit = 0, all = 0; q.done = (_, v, how, back = 0) => { sum += q.now - _.t0 + back + LOCAL; all++; if (how === 'near') hit++; }; q.run(secs * 1000); return { near: hit / all, top: (q.top - a) / secs, ms: sum / all }; };
  for (const [name, o, secs] of [['copies of 2 seconds in 50 cities', { edges: 50, readers: 200, rate: 1000, ttl: 2000 }, 40], ['nobody waits, 200 cities', { edges: 200, rate: 5000, join: false }, 12], ['five languages and a shield', { edges: 50, readers: 200, rate: 1000, key: 'lang', shield: true }, 40]]) { const a = measure(o), b = played(o, secs); say(`quick count and net: ${name}`, [Math.abs(a.near - b.near) < .006, Math.abs(a.top / b.top - 1) < .03, Math.abs(a.ms / b.ms - 1) < .03], [true, true, true]); }
  /* the size of the steps does not matter */
  say('the same in small and in big steps', new Set([1, 7.3, 250].map((d) => { const n = new Net({ edges: 60, rate: 4000, warm: true, join: false }); for (let t = 0; t < 1500; t += d) n.run(Math.min(d, 1500 - t)); return [n.asked, n.up, n.top].join(); })).size, 1);
  /* against the simple model: random city, life of a copy and number of requests */
  const r = dice(12); let same = 0; for (let k = 0; k < 120; k++) { const i = Math.floor(r() * 10), ttl = 100 + Math.floor(r() * 1500), rate = 20 + Math.floor(r() * 300), total = 4000; if (oneCity(i, ttl, rate, total) === byHand(places(10)[i] && new Net().at[i].d, ttl, 1000 / rate, total)) same++; } say('one city against a simple model, 120 random runs', same, 120);

  /* a purge travels like light, and it does not reach browsers */
  const n = new Net({ ttl: 1000 }), b = new Browsers(n, 8); b.list.forEach((q) => b.open(q)); n.run(400); n.publish(); n.purge(); n.run(5); say('after 5 ms only cities within 1,000 km have heard it', n.at.every((q) => (q.dropped !== undefined) === km(q, F) <= 1000), true); n.run(100); say('after 105 ms all have', n.at.every((q) => near(q.dropped - n.wave.t, km(q, F) / 200, 1e-6)), true); b.list.forEach((q) => b.open(q)); n.run(400); say('80 browsers still show the old file', [b.old, n.old], [80, 0]); b.named = true; b.list.forEach((q) => b.open(q)); n.run(400); say('and none after a new name', b.old, 0);
  const p = new Net(); p.ask(SYDNEY, 'mine', { own: true }); p.run(400); p.ask(SYDNEY, 'mine', { own: true }); p.run(400); say('a private page is fetched every time and kept nowhere', [p.top, p.at[SYDNEY].copies.size], [2, 0]);

  /* the mission: wrong exactly when the languages differ and the first copy is still good. It was made 82 ms after the first question and lives 1 second */
  let right = 0, tries = 0; for (const one of ['en', 'de', 'fr', 'hi']) for (const two of ['en', 'de', 'fr', 'hi']) for (const gap of [.2, .5, 1.5, 2.5]) { const v = visitTwo({ one, two, gap }); tries++; if ((v.two !== two) === (one !== two && gap * 1000 < 1082)) right++; } say('all 64 missions', right, tries);
  return out;
};
