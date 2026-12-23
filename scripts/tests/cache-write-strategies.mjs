/* One price in a cache and a database: values worked out by hand, and random runs. */
import { TwoPlaces, plan, duel } from '../../run/sims/twoplaces.js';
import { dice } from '../../run/pen.js';

const alone = (how, o) => { const s = new TwoPlaces(o), a = s.write('A', 25, how); s.run(80); return { s, ms: a.over - a.born }; }, ORDERS = ['AABB', 'ABAB', 'ABBA', 'BAAB', 'BABA', 'BBAA'], bad = (how) => ORDERS.filter((o) => duel([...o], how).state === 'old');
const late = (tickets) => { const s = new TwoPlaces({ cached: false, tickets }), r = s.go('', [['get'], ['load'], ['wait', 15], ['fill']]); s.run(12); s.write('A', 25, 'drop'); s.run(40); return [s.cache?.v ?? null, s.db, r.refused ? 'refused' : 'taken']; };
const many = (step) => { const s = new TwoPlaces({ readers: 10, first: 3 }); s.write('A', 25, 'around'); for (let t = 0; t < 61000; t += step) s.run(step); return [s.reads, s.old, s.cache.v, s.db]; };
/* four writers and eight readers at random times, held up at random. How many of the runs end with an old copy? */
function wild(runs, how, tickets) {
  let old = 0; for (let k = 1; k <= runs; k++) {
    const d = dice(k), s = new TwoPlaces({ tickets, cached: k % 2, delay: 1 + d() * 20 }), l = []; for (let i = 0; i < 12; i++) l.push([d() * 40, i < 4 ? 21 + i : 0, d() * 25]); l.sort((a, b) => a[0] - b[0]);
    for (const [t, v, w] of l) { s.run(t - s.t); if (v) s.write('A', v, how, w); else s.go('', [['get'], ['load'], ['wait', w], ['fill']]); } s.run(400); if (s.state === 'old' || s.who.length) old++;
  } return old;
}
export default () => [
  ['write through: 10 + 1 ms, and both places have it', [alone('both').ms, alone('both').s.state, alone('both').s.db], [11, 'same', 25]],
  ['write back: 1 ms', alone('back').ms, 1],
  ['the database hears of it at 0.5 + 20 + 5.5 ms', alone('back', { delay: 20 }).s.d.at(-1).from, 26],
  ['write around: 10 ms, and the cache keeps the old price', [alone('around').ms, alone('around').s.cache.v, alone('around').s.db], [10, 20, 25]],
  ['save and delete: 11 ms, and no copy', [alone('drop').ms, alone('drop').s.cache], [11, null]],
  ['a reader who misses: 1 + 10 + 1 ms', (() => { const s = new TwoPlaces({ cached: false }), r = s.read(); s.run(30); return [r.over - r.born, s.cache.v]; })(), [12, 20]],
  ['five changes in 12 ms, one trip', (() => { const s = new TwoPlaces({ delay: 20 }); for (let v = 21; v < 26; v++) { s.write('A', v, 'back'); s.run(3); } s.run(60); return [s.trips, s.db]; })(), [1, 25]],
  ['three changes and no power: three are lost', (() => { const s = new TwoPlaces({ delay: 20 }); for (const v of [26, 27, 28]) { s.write('A', v, 'back'); s.run(4); } s.crash(); s.run(60); return [s.lost, s.db]; })(), [3, 20]],
  ['what has left for the database arrives, also when the cache dies behind it', (() => { const s = new TwoPlaces({ delay: 3 }); s.write('A', 26, 'back'); s.run(5); s.write('A', 27, 'back'); s.run(2); s.crash(); s.run(60); return [s.lost, s.db]; })(), [1, 26]],
  ['two writers have 4! / (2! 2!) = 6 orders, and two of them end with an old copy', bad('both'), ['ABBA', 'BAAB']],
  ['when both delete, none does', bad('drop'), []],
  ['ABBA: B starts 2.5 ms after A, and A waits 5 ms', [plan([...'ABBA']).B.start, plan([...'ABBA']).A.wait], [2.5, 5]],
  ['a late reader puts the old price back', late(false), [20, 25, 'taken']],
  ['with a ticket it is refused', late(true), [null, 25, 'refused']],
  ['60 seconds with a reader every 10 ms, counted in one go and one by one', many(61000), many(10)],
  ['400 random runs with save and delete: some readers still bring an old price back', wild(400, 'drop', false) > 0, true],
  ['with tickets none of them can', wild(400, 'drop', true), 0],
  ['400 random runs that update instead: old copies as well', wild(400, 'both', false) > 0, true],
];
