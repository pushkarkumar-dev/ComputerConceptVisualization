/* One price in a cache and in a database, drawn by a recorder: time runs to the left, down is the way to the database, up is the way to the
   cache. All lines have the same speed, so 1 ms and 10 ms are to scale, and a race is two lines that cross. run/sims/twoplaces.js decides. */
import { createStory, proves, small, badge } from '../kit.js';
import { TwoPlaces, WAY, HOW, plan, duel } from '../sims/twoplaces.js';
import { clamp, lerp, ease, count, css, blend, PAPER, SUB, YELLOW, BLUE, TEAL, CORAL, VIOLET, GREY, INK } from '../pen.js';

const PACE = 4.6, TINT = { A: TEAL, B: VIOLET, '': BLUE }, usd = (v) => (v === null || v === undefined ? 'empty' : `$${v}`), ms = (v) => `${+v.toFixed(1)} ms`;
function world(o = {}, more = {}) { return { sim: new TwoPlaces(o), pace: PACE, want: PACE, flash: { c: -9, d: -9 }, shift: {}, boom: -9, heard: 0, ...more }; }

/* what is heard and what lights up */
function listen(x) {
  for (const [k, a] of x.sim.log) {
    if (x.pace > 200) continue; if (['put', 'drop', 'fill', 'get'].includes(k)) x.flash.c = x.now; if (['save', 'load', 'flush'].includes(k)) x.flash.d = x.now;
    if (k === 'save' || k === 'flush') x.ring('step', .2, 'soft'); else if (k === 'put') x.ring('step', .75); else if (k === 'drop') x.ring('step', .5, 'plain'); else if (k === 'fill') x.ring(a.refused ? 'no' : 'step', .6, 'soft'); else if (k === 'crash') { x.boom = x.now; x.ring('off'); }
    else if (k === 'get' && a.stale && x.now - x.heard > 1.5) { x.heard = x.now; x.ring('no'); }
  }
  x.sim.log.length = 0;
}
const live = (x, dt) => { const want = typeof x.want === 'function' ? x.want(x) : x.want; x.pace = Math.max(1, want > x.pace * 1.02 ? Math.min(want, x.pace * (1 + dt * 4.4) + dt * 4) : want); x.sim.run(dt * x.pace); listen(x); };
const quiet = (x) => !x.sim.who.length && x.sim.plan === null, all = (...f) => (x) => f.every((g) => g(x)), after = (n) => (x) => { const w = x.last; return w && w.over !== null && x.sim.t > w.over + n; };
const write = (name, v, how, wait) => (x) => { x.last = x.sim.write(name, v, how, wait); }, pace = (v) => (x) => { x.want = v; };

/* ---------- the story ---------- */
const again = duel([...'ABBA'], 'both', 30, 35);       // the race of chapter 3, for its answer
export const CHAPTERS = [
  { name: 'Where to write first', hook: 'A shop keeps a price in a fast cache and in a slow database. Now it changes.', live, start: () => world({ value: 20 }), steps: [
    { t: 'Two places', s: 'One price in two places. To the cache and back takes 1 ms, to the database and back 10 ms.', do: [[.3, (x) => { x.sim.go('', [['get']], { show: 1 }); }], [1.3, (x) => { x.last = x.sim.go('', [['load']], { show: 1 }); }]], until: all(quiet, after(2)), is: (x) => { const [a, b] = x.sim.past; return a.over - a.born === 1 && b.over - b.born === 10 && x.sim.db === 20 && x.sim.cache.v === 20; } },
    { t: 'Write through', key: 1, s: `${ms(took('both'))}. The program saves in the database, then in the cache, and waits for both.`, do: [[0, write('A', 25, 'both')]], until: all(quiet, after(2)), is: (x) => x.last.over - x.last.born === 11 && x.sim.state === 'same' && x.sim.db === 25,
      ask: { q: 'A new price must go to both. The cache takes 1 ms, the database 10 ms. How long does the write take?', options: [{ t: '1 ms', no: 'Only when the program does not wait for the database.' }, { t: '11 ms' }, { t: '20 ms', no: 'The cache is the fast part. It adds 1 ms, not 10.' }], right: () => [1, 11, 20].indexOf(took('both')) } },
    { t: 'Write back', s: '1 ms. The program writes only to the cache and goes on. The cache tells the database later.', do: [[0, (x) => { x.sim.delay = 9; write('A', 30, 'back')(x); }]], until: all(quiet, (x) => x.sim.t > x.last.over + 21), is: (x) => x.last.over - x.last.born === 1 && x.sim.db === 30 && x.sim.state === 'same' },
    { t: 'Write around', key: 1, bad: 1, s: 'The old price, $30. The database has $35, but nobody told the cache.', do: [[0, write('A', 35, 'around')], [2.7, (x) => { x.r = x.sim.read(); }]], until: all(quiet, after(5)), is: (x) => x.r.got === 30 && x.r.stale && x.sim.db === 35 && x.sim.cache.v === 30,
      ask: { q: 'Now a write goes only to the database: $35. The cache still holds $30. What does the next reader get?', options: [{ t: 'The new price, $35', no: 'Who would tell the cache?' }, { t: 'The old price, $30' }, { t: 'No price', no: 'The cache has one, and it does not know that it is old.' }], right: () => [35, 30, null].indexOf(around()) } },
    { t: 'Take the copy out', s: 'So the writer also deletes the copy. The next reader misses, and brings $40 back into the cache.', do: [[0, (x) => { x.sim.clear(); write('A', 40, 'drop')(x); }], [2.75, (x) => { x.last = x.sim.read({ show: 1 }); }]], until: all(quiet, after(2)), is: (x) => x.last.miss && x.sim.old === 0 && x.last.over - x.last.born === 12 && x.sim.cache.v === 40 && x.sim.state === 'same' },
  ] },
  { name: 'Fast, and lost', hook: 'Write back answers after 1 ms. What is the price of that speed?', live, start: () => world({ value: 20, delay: 20 }, { want: 5.6 }), steps: [
    { t: 'Five changes, one trip', s: 'Five new prices, 1 ms each. The database gets only the last one, in a single trip.', do: [21, 22, 23, 24, 25].map((v, i) => [.1 + i * .62, write('A', v, 'back')]), until: all(quiet, (x) => x.sim.db === 25), is: (x) => x.sim.told === 5 && x.sim.trips === 1 && x.sim.db === 25 },
    { t: 'The cache dies', key: 1, bad: 1, s: 'None. The database still says $25, and the program heard "saved" three times.', do: [...[26, 27, 28].map((v, i) => [.1 + i * .75, write('A', v, 'back')]), [2.6, (x) => x.sim.crash()]], secs: 4, is: (x) => x.sim.told === 8 && x.sim.db === 25 && x.sim.lost === 3,
      ask: { q: 'Three more changes, and each time the program heard "saved". Then the cache loses its power. How many are in the database?', options: [{ t: 'All three', no: 'The cache wanted to tell the database later. There is no later.' }, { t: 'Only the last one', no: 'It had not left yet either.' }, { t: 'None' }], right: () => { const s = new TwoPlaces({ value: 25, delay: 20 }); for (const v of [26, 27, 28]) { s.write('A', v, 'back'); s.run(4); } s.crash(); s.run(50); return [28, null, 25].indexOf(s.db); } } },
    { t: 'What is left', bad: 1, s: 'The cache starts again, empty. The next reader gets $25, and no error says that something is missing.', do: [[0, (x) => { x.last = x.sim.read(); }]], until: all(quiet, after(2)), is: (x) => x.sim.cache.v === 25 && x.last.got === 25 && x.sim.lost === 3 },
    { t: 'Sooner is safer', s: 'Now the cache tells the database after 3 ms, not 20. The crash takes one change, not three. The price: more trips.', do: [[0, (x) => { x.sim.delay = 3; x.lost = x.sim.lost; x.trips = x.sim.trips; }], ...[26, 27, 28].map((v, i) => [.05 + i * 1.25, write('A', v, 'back')]), [2.85, (x) => x.sim.crash()]], secs: 4.6, until: quiet, is: (x) => x.sim.lost - x.lost === 1 && x.sim.trips - x.trips === 2 && x.sim.db === 27 },
  ] },
  { name: 'Two writers', hook: 'Two programs change the same price at the same moment. What can go wrong?', live, start: () => world({ value: 20, readers: 10, first: 4 }), steps: [
    { t: 'Save, then update', s: 'A program saves $25 in the database, then writes it into the cache. Both places agree.', do: [[.2, write('A', 25, 'both')]], until: after(4), is: (x) => x.sim.state === 'same' && x.sim.db === 25 },
    { t: 'Two at once', key: 1, bad: 1, s: 'The cache says $30, the database $35. B came last to the database, but A came last to the cache.', do: [[0, (x) => { const w = plan([...'ABBA']); x.a = x.sim.write('A', 30, 'both', w.A.wait); x.due = x.sim.t + w.B.start; }]], live: (x, dt) => { if (x.due && x.sim.t >= x.due) { x.due = 0; write('B', 35, 'both')(x); } live(x, dt); }, until: (x) => !x.due && x.a.over !== null && x.sim.t > x.a.over + 5, is: (x) => x.sim.cache.v === 30 && x.sim.db === 35 && again.state === 'old',
      ask: { q: 'A saves $30, and a moment later B saves $35. Then A is held up, and B is not. What do the two places say in the end?', options: [{ t: 'Both say $35', no: 'Look who comes to the cache last.' }, { t: 'The cache $30, the database $35' }, { t: 'Both say $30', no: 'B was the last one in the database.' }], right: () => ['35 35', '30 35', '30 30'].indexOf(`${again.cache.v} ${again.db}`) } },
    { t: 'And it stays', key: 1, bad: 1, s: 'Nobody notices. With 100 readers a second, 6,000 get the old price, until the time limit of 60 seconds ends it.', do: [[0, (x) => { x.end = x.sim.cache.until; x.want = (y) => clamp((y.end - y.sim.t) * 3.4, y.sim.t < y.end ? 24 : 7, 40000); }]], until: (x) => x.sim.t > x.end && x.sim.state === 'same' && quiet(x), is: (x) => Math.round(x.sim.old / 100) === 60 && x.sim.cache.v === 35 && x.sim.db === 35 },
    { t: 'Delete instead', key: 1, s: 'Now both delete the copy instead of updating it. Whoever comes last, the next reader fetches $45.', do: [[0, (x) => { x.want = PACE; x.sim.clear(); const w = plan([...'ABBA'], 'drop'); x.a = x.sim.write('A', 40, 'drop', w.A.wait); x.due = x.sim.t + w.B.start; }]], live: (x, dt) => { if (x.due && x.sim.t >= x.due) { x.due = 0; write('B', 45, 'drop')(x); } live(x, dt); }, until: (x) => !x.due && x.a.over !== null && x.sim.state === 'same', is: (x) => x.sim.cache.v === 45 && x.sim.db === 45 },
  ] },
  { name: 'One gap is left', hook: 'Save, then delete. Is there still an order that leaves an old price?', live, start: () => world({ value: 20, cached: false }), steps: [
    { t: 'A reader misses', s: 'The copy has run out. A reader fetches $20 from the database, and then it is held up.', do: [[.2, (x) => { x.r = x.sim.go('', [['get'], ['load'], ['wait', 15], ['fill']], { slow: 1 }); }]], until: (x) => x.r.what === 'wait' && x.sim.t > x.r.from + 1, is: (x) => x.r.miss && x.r.got === 20 && x.sim.cache === null },
    { t: 'Meanwhile', s: 'Now a writer saves $25 and deletes the copy. There is none, so there is nothing to delete.', do: [[0, write('A', 25, 'drop')]], until: (x) => x.last.over !== null && x.sim.t > x.last.over + .7, is: (x) => x.sim.db === 25 && x.sim.cache === null && x.r.what === 'wait' },
    { t: 'The old one comes back', key: 1, bad: 1, s: 'The old $20. The reader puts in what it saw before the change, and the next one gets it too.', do: [[0, () => {}]], live: (x, dt) => { if (x.r.over !== null && !x.next && x.sim.t > x.r.over + 2) x.next = x.sim.read(); live(x, dt); }, until: (x) => x.next && x.next.over !== null && x.sim.t > x.next.over + 3, is: (x) => x.sim.cache.v === 20 && x.sim.db === 25 && x.next.stale,
      ask: { q: 'The reader goes on, and it still has $20 in its hand. What is in the cache after that?', options: [{ t: 'The new $25', no: 'The reader has never seen $25.' }, { t: 'The old $20' }, { t: 'Nothing', no: 'The reader does not know that somebody was here.' }], right: () => { const s = late(false); return [25, 20, undefined].indexOf(s.cache?.v); } } },
    { t: 'A ticket for each miss', key: 1, s: 'Now each miss gives a **ticket**, and a delete makes it worthless. The cache refuses the late $25, and the next reader gets $30.', do: [[0, (x) => { x.want = 7; x.sim.clear(); x.sim.tickets = true; x.sim.expire(); x.r = x.sim.go('', [['get'], ['load'], ['wait', 13], ['fill']], { slow: 1 }); x.next = null; x.due = x.sim.t + 7.5; }]], live: (x, dt) => { if (x.due && x.sim.t >= x.due) { x.due = 0; write('B', 30, 'drop')(x); } if (x.r.over !== null && !x.next && x.sim.t > x.r.over + 2) x.next = x.sim.read(); live(x, dt); }, until: (x) => x.next && x.next.over !== null && x.sim.t > x.next.over + 2, is: (x) => x.r.refused && x.r.got === 25 && x.sim.cache.v === 30 && x.sim.db === 30 },
  ] },
];
export const story = proves(CHAPTERS);
/* the answers, from the simulation */
function took(how) { const s = new TwoPlaces(), a = s.write('A', 25, how); s.run(90); return a.over - a.born; }
function around() { const s = new TwoPlaces({ value: 30 }); s.write('A', 35, 'around'); s.run(20); const r = s.read(); s.run(20); return r.got ?? null; }
function late(tickets) { const s = new TwoPlaces({ cached: false, tickets }); s.go('', [['get'], ['load'], ['wait', 15], ['fill']]); s.run(12); s.write('A', 25, 'drop'); s.run(40); return s; }

const WAYS = [['both', 'Save, then update the cache'], ['drop', 'Save, then delete the copy'], ['back', 'Cache now, database later'], ['around', 'Only the database']];
const ORDERS = ['AABB', 'ABAB', 'ABBA', 'BAAB', 'BABA', 'BBAA'];

export default {
  id: 'cache-write-strategies',
  rule: 'One value in two places. What you write first, and what you do with the other, decides what can go wrong.',
  made: 'A simulation in slow motion: 1 ms to the cache and back, 10 ms to the database',
  create({ ring, mini }) {
    const st = createStory(CHAPTERS, { ring }); let mode = 'follow', v = null;

    /* ---------- Break it: readers all the time, and a change by A and B again and again. While the cache is wrong nobody repairs it ---------- */
    const FREE = { how: 'both', gap: 10, behind: 3 };
    const two = (x) => { x.sim.delay = Math.max(.5, v.gap); x.price = x.price >= 90 ? 20 : x.price + 5; const a = x.price, b = a + 5; x.price = b; x.sim.write('A', a, v.how, v.how === 'back' ? 0 : v.gap); x.due = x.sim.t + v.behind; x.b = b; x.rest = null; };
    const run = (x, dt) => { const s = x.sim; if (x.due && s.t >= x.due) { x.due = 0; s.write('B', x.b, v.how); } live(x, dt); if (!x.due && s.plan === null && !s.who.some((a) => a.writer || a.flush)) { x.rest ??= s.t; if (s.t > x.rest + 16 && s.state !== 'old' && !x.hold) two(x); } };
    const begin = () => { const x = world({ value: 20, readers: 4, first: 2 }, { price: 20, want: 8, pace: 8, due: 0, rest: null }); st.open(x, run); x.sim.run(20); x.sim.log.length = 0; two(x); return x; };

    /* ---------- the mission: the visitor deals the turns ---------- */
    const verdict = (o) => duel([...o]);
    const start = (o) => { const w = plan([...o]); return Object.entries(w).sort((a, b) => a[1].start - b[1].start).map(([n, q]) => ({ n, ...q })); };
    const fight = (x, dt) => { for (const q of x.todo) if (!q.gone && x.sim.t >= x.t0 + q.start) { q.gone = 1; x.sim.write(q.n, q.n === 'A' ? 25 : 30, 'both', q.wait); } live(x, dt); };

    const scene = {
      chapters: st.chapters, close: 'Save first, then delete the copy, and give every copy a time limit. That is the usual way.', get x() { return st.x; }, get rest() { return st.rest; }, tick: st.tick,
      follow(c, i, instant) { mode = 'follow'; st.follow(c, i, instant); },
      facts: () => { const s = st.x?.sim; return s ? [['In the cache', s.off ? 'no power' : usd(s.cache?.v)], ['In the database', usd(s.db)]] : []; },

      lead: 'A and B change one price at almost the same moment. Readers come all the time.',
      knobs: [
        { kind: 'pick', id: 'how', name: 'What a writer does', value: FREE.how, options: WAYS },
        { kind: 'dial', id: 'gap', name: 'Step 2 waits', value: FREE.gap, list: [0, 2, 5, 10, 20, 40], show: (n) => `${n} ms` },
        { kind: 'dial', id: 'behind', name: 'B is behind', value: FREE.behind, list: [1, 3, 6, 12, 18], show: (n) => `${n} ms` },
        { kind: 'do', id: 'two', name: 'Two new prices', what: 'A and B write once more', head: 'Do something' }, { kind: 'do', id: 'crash', name: 'The cache dies', what: 'Its power is gone for 6 ms' },
      ],
      free(q) { mode = 'free'; v = { ...q }; begin(); },
      set(q) { v = { ...q }; begin(); },
      press(id) { const x = st.x; if (mode !== 'free') return; if (id === 'crash' || id === 'cache') { x.sim.crash(); listen(x); } else if (!x.due) two(x); },
      tell() {
        const s = st.x.sim, a = took(v.how), n = s.open.length, still = v.how === 'back' ? 0 : v.gap;
        if (s.lost) return { text: `The database will never see ${s.lost === 1 ? 'one change' : `${s.lost} changes`}. The program had heard "saved" after 1 ms.`, bad: 1, acts: [['Tell the database at once', (d) => d.put('gap', 0)], ['Save first, then update', (d) => d.put('how', 'both')]] };
        if (s.state === 'old' && !s.who.some((q) => q.writer) && !st.x.due) return { text: v.how === 'around' ? 'Nobody tells the cache. It gives out the old price until its time limit of 60 seconds.' : `A was held up for ${ms(v.gap)}, and B was only ${ms(v.behind)} behind. So A came last to the cache, and its old price stays.`, bad: 1, acts: [['Delete the copy instead', (d) => d.put('how', 'drop')], ['Do not hold A up', (d) => d.put('gap', 0)]] };
        if (v.how === 'back') return { text: `A write takes 1 ms. For ${ms(v.gap)} and the way down, a change is only in the cache. Turn the power off in that time.`, acts: [['Turn the cache off', () => scene.press('crash')]] };
        if (v.how === 'both') return { text: `A write takes ${ms(a)}, and A waits ${ms(still)} more. ${v.gap > v.behind ? 'That is longer than B is behind, so B overtakes A.' : 'B comes later than that, so nobody is overtaken.'}`, acts: v.gap > v.behind ? [] : [['Hold A up for longer', (d) => d.put('gap', 20)]] };
        if (v.how === 'drop') return { text: `A write takes ${ms(a)}. The next reader finds no copy and pays 12 ms, not 1. An old price lives only until the writer deletes it.`, acts: [['Update it instead', (d) => d.put('how', 'both')]] };
        return { text: `A write takes ${ms(a)}, and the cache does not hear of it.`, bad: 1, acts: [['Delete the copy as well', (d) => d.put('how', 'drop')]] };
      },
      meters() { const s = st.x.sim; return [['A write by A takes', ms(took(v.how) + (v.how === 'back' || v.how === 'around' ? 0 : v.gap))], ['Old prices given out', `${count(s.old)} of ${count(s.reads)}`, s.old > 0], ['Trips to the database', count(s.trips)], ['Changes lost', count(s.lost), s.lost > 0]]; },
      spots: () => (mode === 'free' && geo ? [{ id: 'cache', label: 'The cache: turn its power off', x: geo.now + 6, y: geo.box[0] - 1, w: geo.side - 2, h: geo.box[1] + 4 }, { id: 'two', label: 'The writers: two new prices', x: geo.now + 6, y: geo.y0 + 6, w: geo.side - 2, h: 44 }] : []),

      mission: {
        name: 'Overtake a writer', say: 'A sets the price to $25, B to $30. Each one saves in the database, then updates the cache.', tempt: 'Every writer saves first and then updates the cache. Whoever is last is last in both places, so they always agree.',
        goal: 'Give the four turns to A and B so that the cache and the database disagree in the end.', hint: 'Who saves last? Let the other one come to the cache last.',
        knobs: [{ kind: 'turns', id: 'order', name: 'Who takes the next step', value: [...'AABB'], options: ['A', 'B'], what: 'The first turn of a writer saves, the second one updates the cache.' }],
        watch: ({ order }) => { const c = {}; return order.filter((n) => n === 'A').length === 2 ? order.map((n) => `${n} ${(c[n] = (c[n] || 0) + 1) === 1 ? 'saves' : 'updates'}`).join(', ') + '.' : 'Each writer needs two turns.'; },
        check({ order }) { const o = order.join(''); if (!ORDERS.includes(o)) return { ok: 'illegal', said: 'Each writer has two steps. Give two turns to A and two to B.' }; const s = verdict(o); return s.state === 'old' ? { ok: 'broken', said: `The database says $${s.db}, the cache says $${s.cache.v}. Every reader gets the old price, and no error tells anybody.` } : { ok: 'same', said: `Both places say $${s.db}. In this order, the one who saves last also updates last.` }; },
        why: `Two of the six possible orders end like this. The database keeps the price that was saved last, the cache keeps the price that came last to the cache, and nothing says that it is the same one. When both delete the copy instead, all six orders are fine: the next reader fetches what the database has.`,
        breaks: { order: [...'ABBA'] },
      },
      stand() { mode = 'quest'; st.open(world({ value: 20 }, { want: 1.2, pace: 1.2 }), live); },
      trial({ order }, instant) { mode = 'quest'; const x = world({ value: 20 }, { todo: start(order.join('')) }); x.t0 = 1.5; st.play(x, { do: [], secs: 1, live: fight, until: (y) => y.todo.every((q) => q.gone) && quiet(y) && y.sim.t > y.t0 + 19 }, instant); },

      draw(p) { const x = st.x; if (x) paint(p, x); },
    };

    /* ---------- the picture ---------- */
    let geo = null;
    function paint(p, x) {
      const s = x.sim, M = p.mini, S = p.slim, z = small(p), ch = M ? 15 : S ? 25 : 36, dh = M ? 19 : S ? 32 : 46, top = M ? 8 : S ? 22 : 14, foot = M ? 8 : S ? 8 : 32, side = M ? 0 : S ? 101 : 190, now = M ? p.w - 13 : p.w - side - (S ? 6 : 12), u = now / (M ? 34 : S ? 29 : 46);
      const yd = p.h - foot - dh, yc = top + ch, v1 = (yd - yc) / (WAY.db + WAY.cache), y0 = yc + v1 * WAY.cache, X = (t) => now - (s.t - t) * u, Y = (d) => y0 + d * v1, slow = clamp(1 - (x.pace - 60) / 160); geo = { now, side, y0, box: S ? [top - 17, ch + 20] : [top - 3, ch + 6] };
      const LOOK = { same: [[36, 60, 82], [104, 146, 184], ''], old: [[116, 44, 34], CORAL, 'old'], ahead: [[92, 74, 18], YELLOW, 'only here'], behind: [[30, 44, 58], [96, 112, 128], ''], none: [null, GREY, ''], off: [null, CORAL, 'no power'] };
      const say = (g, t, tx, ty, size, color, align = 'left', weight = 650) => { size = Math.max(size, 13 / p.k); g.font = `${weight} ${size}px Archivo, system-ui, sans-serif`; g.textAlign = align; g.lineWidth = size * .24; g.strokeStyle = 'rgba(6,11,17,.82)'; g.fillStyle = css(color); g.strokeText(t, tx, ty); g.fillText(t, tx, ty); };
      const seen = (l) => l.filter((q) => X(Math.min(q.to, s.t)) > -4);
      const ribbon = (g, l, y, h) => seen(l).forEach((q) => {
        const a = Math.max(-30, X(q.from)), b = X(Math.min(q.to, s.t)), [f, e, more] = LOOK[q.s], w = b - a - 1.6; if (w < .8) return; const r = Math.min(M ? 3 : 6, w / 2);
        if (f) { g.fillStyle = css(f.map((c) => c * .5)); g.beginPath(); g.roundRect(a, y + (M ? 2 : 4), w, h, r); g.fill(); g.fillStyle = css(f); g.beginPath(); g.roundRect(a, y, w, h, r); g.fill(); } g.strokeStyle = css(e, f ? .85 : .5); g.lineWidth = M ? 1 : 1.5; g.setLineDash(f && q.s !== 'behind' ? [] : [5, 5]); g.beginPath(); g.roundRect(a, y, w, h, r); g.stroke(); g.setLineDash([]);
        if (M) return; const t = usd(q.v), k = S ? 15 : 18, wide = p.text(t, k, 700), side1 = more ? p.text(more, z, 600) + 9 : 0, left = S ? 30 : 44, at = clamp(a + 9, Math.min(left, b - wide - 8), b - wide - 8); if (at < a + 3 || at < (S ? 12 : 18)) return;
        const col = q.s === 'none' || q.s === 'off' ? SUB : PAPER, two = at + wide + side1 + 8 < b; if (q.s === 'off') { if (at + side1 < b) say(g, more, at, y + h / 2 + z * .36, z, CORAL); return; } say(g, t, at, y + h / 2 + k * .36, k, col, 'left', 700); if (more && two) say(g, more, at + wide + 9, y + h / 2 + z * .36, z, q.s === 'old' ? [255, 176, 160] : YELLOW, 'left', 600);
      });
      p.raw((g) => {
        /* the paper of the recorder, with a line every 10 ms */
        g.save(); g.beginPath(); g.rect(0, 0, now, p.h); g.clip(); if (slow > .05) { g.strokeStyle = css([125, 137, 148], .17 * slow); g.lineWidth = 1; for (let t = Math.floor(s.t / 10) * 10; X(t) > 0; t -= 10) { g.beginPath(); g.moveTo(X(t), yc + 5); g.lineTo(X(t), yd); g.stroke(); } }
        g.strokeStyle = css([125, 137, 148], .4); g.lineWidth = M ? 1 : 1.4; g.beginPath(); g.moveTo(0, y0); g.lineTo(now, y0); g.stroke();
        /* while the two places differ, a curtain hangs between them */
        for (const q of seen(s.c)) if (q.s === 'old' || q.s === 'ahead') { const a = Math.max(-30, X(q.from)), b = X(Math.min(q.to, s.t)); if (b - a < 1) continue; g.save(); g.beginPath(); g.rect(a, yc + (M ? 3 : 6), b - a - 1.6, yd - yc - (M ? 3 : 6)); g.clip(); g.fillStyle = css(q.s === 'old' ? CORAL : YELLOW, q.s === 'old' ? .13 : .07); g.fillRect(a, yc, b - a, yd - yc); g.strokeStyle = css(q.s === 'old' ? CORAL : YELLOW, q.s === 'old' ? .2 : .12); g.lineWidth = M ? 1 : 1.6; const step = M ? 9 : 17, move = (s.t * u) % step, H = yd - yc; for (let k = -H - step; k < now + step; k += step) { g.beginPath(); g.moveTo(k - move, yd); g.lineTo(k - move + H * .5, yc); g.stroke(); } g.restore(); }
        ribbon(g, s.c, top, ch); ribbon(g, s.d, yd, dh);
        /* every program leaves its way behind */
        for (const a of [...s.past, ...s.who]) {
          const l = [...a.path, [s.t, s.at(a), a.what === 'wait']]; if (a.over !== null) l.pop(); if (X(l.at(-1)[0]) < -4) continue; const c = a.refused || a.stale ? CORAL : a.flush ? YELLOW : TINT[a.name], al = (a.over === null ? 1 : .62) * (a.name || a.slow || a.flush || a.miss || a.show ? 1 : .8) * slow; if (al < .03) continue;
          for (const [w, k] of [[M ? 4 : 9, .16], [M ? 1.5 : S ? 2.2 : 2.8, 1]]) { g.strokeStyle = css(k === 1 ? blend(c, [255, 255, 255], .12) : c, al * k); g.lineWidth = w; for (let i = 1; i < l.length; i++) { const wait = l[i][2]; g.setLineDash(wait && k === 1 ? [3, 6] : []); g.beginPath(); g.moveTo(X(l[i - 1][0]), Y(l[i - 1][1])); g.lineTo(X(l[i][0]), Y(l[i][1])); g.stroke(); } g.setLineDash([]); }
          if (!M) for (const [t, d] of a.path) if (Math.abs(d) > .4 && (a.name || a.slow || a.flush || d > 1)) { g.fillStyle = css(blend(c, [255, 255, 255], .3), al); g.beginPath(); g.arc(X(t), Y(d), S ? 2.6 : 3.6, 0, 7); g.fill(); }
        }
        /* how long somebody waited for his answer, in the mouth of his way */
        if (!M && slow > .6) for (const a of [...s.past, ...s.who]) {
          const row = a.name === 'B' ? 1 : a.name ? 0 : s.tickets ? 2 : 1, y = y0 + z * 1.3 + row * z * 1.25; if (a.over !== null && (a.name || a.show)) { const m = (X(a.born) + X(a.over)) / 2, t = ms(a.over - a.born), h = p.text(t, z, 650) / 2; if (m - h > (S ? 24 : 40) && m + h < now - 4) say(g, t, m, y, z, blend(TINT[a.name], [255, 255, 255], .2), 'center'); }
          for (let i = 1; i < a.path.length + 1; i++) { const q = a.path[i] || (a.what === 'wait' ? [s.t, 0, true] : null), f = a.path[i - 1]; if (!q || !q[2]) continue; const b = X(q[0]), c = X(f[0]), h = p.text('held up', z, 500); if (b - c > h + 10 && (b + c) / 2 - h / 2 > 40) say(g, 'held up', (b + c) / 2, y + (a.over === null ? 0 : z * 1.25 * (row ? 1 : 2)), z, SUB, 'center', 500); }
        }
        /* the paper ends on the left */
        g.globalCompositeOperation = 'destination-out'; const f = g.createLinearGradient(0, 0, M ? 16 : S ? 26 : 40, 0); f.addColorStop(0, 'rgba(0,0,0,1)'); f.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = f; g.fillRect(0, 0, M ? 16 : S ? 26 : 40, p.h); g.restore();
        g.strokeStyle = css(YELLOW, .5); g.lineWidth = M ? 1 : 1.6; g.beginPath(); g.moveTo(now, top - 3); g.lineTo(now, yd + dh + 3); g.stroke();
        if (!M && !S) { const a = 14, b = a + 10 * u, y = p.h - 11; g.strokeStyle = css(SUB); g.lineWidth = 1.6; g.beginPath(); g.moveTo(a, y - 5); g.lineTo(a, y + 5); g.moveTo(a, y); g.lineTo(b, y); g.moveTo(b, y - 5); g.lineTo(b, y + 5); g.stroke(); }
      });
      const fl = (k) => Math.exp(-Math.max(0, x.now - x.flash[k]) * 5), boom = Math.exp(-Math.max(0, x.now - x.boom) * 2.4);
      if (fl('c') > .03) p.light(now, top + ch / 2, (M ? 16 : 46) * (.6 + fl('c')), BLUE, fl('c') * .7); if (fl('d') > .03) p.light(now, yd + dh / 2, (M ? 18 : 54) * (.6 + fl('d')), BLUE, fl('d') * .7); if (boom > .03) p.light(now, top + ch / 2, M ? 30 : 90, CORAL, boom);
      /* the two places themselves, on the right */
      if (!M) {
        const bx = now + (S ? 8 : 12), bw = p.w - bx - (S ? 4 : 10), off = !!s.off, old = s.state === 'old', big = 25;
        const [cy, cb] = geo.box; p.cell('cb', bx, cy, bw, cb, '', { dash: off || !s.cache, bad: off ? .7 : old ? .75 : 0, on: s.state === 'ahead' ? .9 : 0, heat: off ? 0 : fl('c') * .8, r: 7 }); p.word('cn', bx + (S ? 7 : 13), S ? cy + 17 : top + ch / 2 + z * .36, 'Cache', { size: z, weight: 650, color: PAPER }); p.word('cv', S ? bx + 7 : bx + bw - 13, S ? cy + cb - 8 : top + ch / 2 + big * .36, off ? 'off' : usd(s.cache?.v), { size: s.cache && !off ? (S ? 18 : big) : z, weight: 750, align: S ? 'left' : 'right', color: s.cache && !off ? PAPER : SUB });
        const hy = S ? yd - 14 : yd - 3, hh = S ? dh + 17 : dh + 6; p.cell('db', bx, hy, bw, hh, '', { heat: fl('d') * .8, r: 7, thick: S ? 5 : 7 }); if (S) { p.word('dn', bx + 7, hy + 17, 'Database', { size: z, weight: 650, color: PAPER, max: bw - 12 }); p.word('dv', bx + 7, hy + hh - 8, usd(s.db), { size: 18, weight: 750, color: PAPER }); } else { p.word('dn', bx + 13, yd + dh / 2 + z * .36, 'Database', { size: z, weight: 650, color: PAPER }); p.word('dv', bx + bw - 13, yd + dh / 2 + big * .36, usd(s.db), { size: big, weight: 750, align: 'right', color: PAPER }); }
        if (!S) { p.word('sc', 14 + 10 * u + 10, p.h - 6, '10 ms', { size: z }); p.word('nw', now, p.h - 6, 'now', { size: z, align: 'center', color: YELLOW, weight: 650 }); }
      }
      /* who is on the way right now. Two on one spot step aside */
      const put = [], R = M ? 4.4 : S ? 9.5 : 12.5, ks = Math.max(S ? 14 : 14.5, 13 / p.k);
      for (const a of s.who) {
        if (slow < .5) break; const own = a.name || a.slow, r = own ? R : R * .56, y = Y(s.at(a)), tag = M || a.flush || !own && !(a.miss && a.got !== undefined) ? '' : a.refused ? 'refused' : a.name ? usd(a.v) : a.got !== undefined ? usd(a.got) : 'price?', w = tag ? p.text(tag, ks, 700) + 15 : 0; let at = now;
        for (let k = 0; k < 5; k++) { const q = put.find((o) => Math.abs(o.y - y) < o.r + r + 5 && at - r < o.b && at + r + w + 6 > o.a); if (!q) break; at = q.b + r + 5; } const key = a.name || (a.slow ? 'R' : a.flush ? 'F' : `r${a.born}`), old = x.shift[key] ?? at, sx = x.shift[key] = p.still ? at : old + (at - old) * (1 - Math.exp(-p.dt * 14)); put.push({ y, r, a: at - r, b: at + r + (w ? w + 6 : 0) });
        const c = a.refused || a.stale ? CORAL : a.flush ? YELLOW : TINT[a.name]; p.light(sx, y, r * 2.6, c, .75);
        p.raw((g) => { if (sx > now + 1) { g.strokeStyle = css(c, .8); g.lineWidth = 2; g.beginPath(); g.moveTo(now, y); g.lineTo(sx, y); g.stroke(); } g.fillStyle = 'rgba(6,11,17,.9)'; g.beginPath(); g.arc(sx, y, r + (M ? 1 : 2), 0, 7); g.fill(); g.fillStyle = css(c); g.beginPath(); g.arc(sx, y, r, 0, 7); g.fill(); if (own && !M && a.name) { g.fillStyle = css(INK); g.font = `800 ${Math.max(S ? 14.6 : 15, 13 / p.k)}px Archivo, system-ui, sans-serif`; g.textAlign = 'center'; g.fillText(a.name, sx, y + (S ? 5.2 : 5.4)); } });
        if (tag) badge(p, tag, sx + r + 4 + w / 2, S ? Math.max(y, geo.box[0] + geo.box[1] + 13) : y, { back: a.refused ? CORAL : c, size: ks }); if (s.tickets && a.miss && !M) { const bad = a.ticket !== s.void, tx = sx, ty = y - r - (S ? 9 : 12); p.raw((g) => { g.translate(tx, ty); g.rotate(-.12); g.fillStyle = 'rgba(6,11,17,.9)'; g.fillRect(-13, -7.5, 26, 15); g.fillStyle = css(bad ? GREY : YELLOW); g.fillRect(-11, -5.5, 22, 11); g.fillStyle = css(INK); for (let k = -3; k <= 3; k += 3) g.fillRect(4, k - .8, 2, 1.8); g.fillRect(-7.5, -1.2, 7.5, 2.4); if (bad) { g.strokeStyle = css(CORAL); g.lineWidth = 2.6; g.beginPath(); g.moveTo(-13, -8); g.lineTo(13, 8); g.moveTo(13, -8); g.lineTo(-13, 8); g.stroke(); } }); }
      }
      if (M) return;
      /* what it costs: a number in the free space on the right */
      const many = s.lost ? [s.lost, s.lost === 1 ? 'change' : 'changes', 'lost', CORAL] : s.open.length ? [s.open.length, 'only in', 'the cache', YELLOW] : s.old ? [s.old, S ? 'got the' : s.old === 1 ? 'reader got' : 'readers got', S ? 'old price' : 'the old price', CORAL] : null;
      if (many) { const right = p.w - (S ? 6 : 14), y = lerp(y0, yd, S ? .5 : .56), near = put.some((q) => q.b > right - (S ? 70 : 104) && Math.abs(q.y - y) < (S ? 44 : 56)); if (!near) { p.num('n', right, y, many[0], { size: S ? 26 : 40, align: 'right', color: many[3], stiff: 900 }); p.word('n1', right, y + z * 1.4, many[1], { size: z, align: 'right', color: PAPER }); p.word('n2', right, y + z * 2.7, many[2], { size: z, align: 'right', color: PAPER }); if (x.pace > 60) p.word('n3', right, y - (S ? 30 : 46), `after ${count(Math.max(0, 60 - (x.end - s.t) / 1000))} s`, { size: z, align: 'right', color: SUB }); } }
    }
    if (mini) { let k = 0; const x = world({ value: 20, readers: 7, first: 1 }, { want: 9, pace: 9 }); st.open(x, (y, dt) => { const s = y.sim; if (y.due && s.t >= y.due) { y.due = 0; s.write('B', 30, k % 2 ? 'both' : 'drop'); } if (!(s.t < y.again)) { k++; const w = plan([...'ABBA']); s.write('A', 25, k % 2 ? 'both' : 'drop', w.A.wait); y.due = s.t + w.B.start; y.again = s.t + 38; } live(y, dt); }); x.sim.write('A', 25, 'both'); x.sim.run(20); }
    return scene;
  },
};
