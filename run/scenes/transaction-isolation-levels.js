/* Isolation levels: two transactions and one small table between them. What a transaction can see hangs next to it as a photo of the table.
   Every step runs in a small PostgreSQL or MySQL (run/sims/isolation.js), and the big grid at the end is filled by trying all orders. */
import { createStory, proves, badge, padlock, small } from '../kit.js';
import { clamp, lerp, ease, dice, css, INK, PAPER, SUB, YELLOW, BLUE, CORAL, GREY } from '../pen.js';
import { Run, SCENES, LEVELS, every, bad } from '../sims/isolation.js';

const NAME = { ru: 'read uncommitted', rc: 'read committed', rr: 'repeatable read', ser: 'serializable' }, BASE = { pg: 'PostgreSQL', my: 'MySQL' };
const FIVE = ['dirty', 'changed', 'phantom', 'lost', 'skew'], CALLED = { dirty: 'dirty read', changed: 'non-repeatable read', phantom: 'phantom', lost: 'lost update', skew: 'write skew' }, SEVEN = ['pg', 'my'].flatMap((k) => LEVELS[k].map((l) => [k, l]));
const WHO = { dirty: ['a patient', 'a report'], changed: ['a patient', 'a report'], phantom: ['Cleo starts', 'a report'], lost: ['a patient', 'a patient'], atomic: ['a patient', 'a patient'], lostLock: ['a patient', 'a patient'], skew: ['Anna', 'Ben'], skewLock: ['Anna', 'Ben'], roomLock: ['first', 'second'] };
const ROW = { beds: ['Free beds', 'Beds'], anna: ['Anna', 'Anna'], ben: ['Ben', 'Ben'], cleo: ['Cleo', 'Cleo'], x: ['Room 5', 'Room'], y: ['Room 5', 'Room'] };
const value = (k, v, S) => (k === 'x' ? 'A' : k === 'y' ? 'B' : v === 'on' ? (S ? 'on' : 'on call') : v === 'off' ? 'off' : v);
function words(run, op) { const d = op.do, r = run.name === 'roomLock'; if (d === 'read') return op.lock ? ['reads, locks it', 'locks'] : ['reads the beds', 'reads']; if (d === 'count') return r ? ['looks and locks', 'looks'] : op.lock ? ['counts, locks them', 'locks'] : ['counts doctors', 'counts']; if (d === 'add') return r ? ['books the room', 'books'] : ['adds Cleo', 'adds'];
  if (d === 'set') return op.key === 'beds' ? (run.name === 'atomic' ? ['beds less one', 'less one'] : ['writes the beds', 'writes']) : ['signs off', 'signs off']; return d === 'commit' ? ['commits', 'commits'] : ['takes it back', 'undoes']; }

/* ---------- what happens ---------- */
const play = (scene, kind, level, o = {}) => ({ run: new Run(scene, kind, level), kind, level, pic: { a: null, b: null }, when: {}, hit: {}, flash: -9, turn: -9, steps: 0, photos: 0, no: 1, strip: 0, tried: 0, grid: -1, mark: '', ...o });
/* the same picture, another play: some of its steps have been made already */
function swap(x, scene, kind, level, before = '', o = {}) { const old = { no: x.no + 1, photos: x.photos, strip: x.strip, tried: x.tried }; Object.assign(x, play(scene, kind, level, { ...old, ...o })); x.turn = x.t; for (const c of before) go(x, c, 1); }
function go(x, id, mute) {
  const { run } = x; for (const e of run.next(id)) {
    const t = run.tx(e.id), k = e.id + e.i, look = e.op.do === 'read' || e.op.do === 'count'; x.when[k] = { at: x.t, e, n: e.waits ? 0 : ++x.steps };
    if (e.photo && look && !e.error && (e.from === 'photo' || run.db.strict)) { x.pic[e.id] = { no: ++x.photos, at: x.t, rows: Object.keys(run.db.row).map((r) => [r, run.db.asOf(r, run.db.strict ? t.snap : run.db.clock)]).filter(([, v]) => v !== undefined) }; x.flash = x.t; }
    if (e.op.do === 'commit' && !e.error) (e.rows || []).forEach((r) => { x.hit[r] = x.t; }); if (mute) continue; x.ring(...(e.error ? ['off'] : e.waits ? ['no'] : e.op.do === 'commit' ? ['hit'] : ['step', e.id === 'a' ? .35 : .6, look ? 'bright' : 'soft']));
  }
}
const now = (x, k) => x.run.db.newest(k), saw = (x, id) => x.run.seen[id].join(), fail = (x, id) => x.run.tx(id).error, on = (x) => ['anna', 'ben', 'cleo'].filter((k) => now(x, k) === 'on').length;
/* the end of a play without a picture, for the answers */
const end = (scene, kind, level, order) => new Run(scene, kind, level).all(order);

/* ---------- the story ---------- */
const a = (x) => go(x, 'a'), b = (x) => go(x, 'b');
const CHAPTERS = [
  { name: 'What may it see?', hook: 'Two transactions work on one table. How much does one see of the other?', start: () => play('dirty', 'pg', 'rc'), steps: [
    { t: 'Two at once', s: 'A small hospital: ten free beds, two doctors on call. Two **transactions**, A and B, work on it at the same time.', do: [[.7, a]], secs: 2, is: (x) => saw(x, 'a') === '10' && now(x, 'beds') === 10 && on(x) === 2 },
    { t: 'Not finished yet', s: 'A patient takes a bed. A writes 9, but it has **not committed**: this can still be taken back.', do: [[.5, a]], secs: 1.9, is: (x) => x.run.tx('a').mine.beds === 9 && now(x, 'beds') === 10 },
    { t: 'B looks', key: 1, s: '10, at once. B gets a **photo** of everything that is committed. The 9 is not in it.', do: [[.4, b]], secs: 2, is: (x) => saw(x, 'b') === '10' && x.pic.b.rows[0][1] === 10,
      ask: { q: 'A has written 9 and has **not committed**. B reads the beds, at **read committed**. What does it get?', options: [{ t: '9', no: 'A may still take that back' }, '10, at once', { t: 'It waits for A', no: 'the old number is still there' }], right: () => { const r = end('dirty', 'pg', 'rc', 'aab'); return r.tx('b').waits ? 2 : [9, 10].indexOf(r.seen.b[0]); } } },
    { t: 'The lowest level', key: 1, bad: 1, s: 'At **read uncommitted**, here in MySQL, B sees the 9. Then A takes it back. That was a **dirty read**.', do: [[0, (x) => swap(x, 'dirty', 'my', 'ru', 'aa')], [1.3, b], [3, a]], secs: 4.2, is: (x) => saw(x, 'b') === '9' && now(x, 'beds') === 10 && x.run.tx('a').state === 'undone' },
    { t: 'Read it twice', key: 1, bad: 1, s: 'It gets 9. Every read takes a **new photo**, so the same question has two answers: a **non-repeatable read**.', do: [[0, (x) => swap(x, 'changed', 'pg', 'rc', 'aab')], [.9, a], [2.1, b]], secs: 3.4, is: (x) => saw(x, 'b') === '10,9',
      ask: { q: 'Back to read committed. B has read 10. Now A **commits** its 9, and B reads again. What does it get?', options: [{ t: '10 again', no: 'every read takes a new photo' }, '9', { t: 'An error', no: 'B only reads' }], right: () => [10, 9].indexOf(end('changed', 'pg', 'rc', 'aabab').seen.b[1]) } },
    { t: 'One photo for all', s: 'At **repeatable read** B keeps its first photo. It reads 10, and 10 again, whatever A does.', do: [[0, (x) => swap(x, 'changed', 'pg', 'rr', 'aab')], [.9, a], [2.1, b]], secs: 3.2, is: (x) => saw(x, 'b') === '10,10' && now(x, 'beds') === 9 },
  ] },
  { name: 'Two patients, one bed', hook: 'Both read the free beds, both write the new number. What can go wrong?', start: () => play('lost', 'pg', 'rc'), steps: [
    { t: 'Both look', s: 'Two patients come at the same moment. A and B both read: ten free beds.', do: [[.5, a], [1.5, b]], secs: 2.7, is: (x) => saw(x, 'a') === '10' && saw(x, 'b') === '10' },
    { t: 'Both write', key: 1, bad: 1, s: '9, and two patients have a bed. B has written over the change of A. That is a **lost update**.', do: [[.4, a], [1.3, a], [2.4, b], [3.3, b]], secs: 4.4, is: (x) => now(x, 'beds') === 9 && x.run.both,
      ask: { q: 'Each of them takes one bed and writes the new number: **ten less one**. What does the table say at the end?', options: ['9', { t: '8', no: 'B never saw the 9 of A' }, { t: '10', no: 'both have written' }], right: () => [9, 8, 10].indexOf(end('lost', 'pg', 'rc', 'abaabb').db.newest('beds')) } },
    { t: 'Bad luck?', key: 1, bad: 1, s: 'In 18 of 20. Only two orders are safe: one of them is completely done before the other one starts.', do: [[.1, (x) => { x.strip = 1; }]], live: (x, dt) => { if (!x.strip) return; const n = Math.floor(x.tried); x.tried = Math.min(20, x.tried + dt * 8); if (Math.floor(x.tried) > n) x.ring('step', x.tried / 22, 'soft'); }, until: (x) => x.tried >= 20, is: () => { const l = every('lost', 'pg', 'rc'); return bad('lost', 'pg', 'rc') === 18 && l.length === 20 && !l[0].wrong && !l[19].wrong && l[0].order === 'aaabbb' && l[19].order === 'bbbaaa'; },
      ask: { q: 'Three steps for A, three for B: they can mix in **20 orders**. In how many of them does a bed get lost?', options: [{ t: 'in 2 of 20', no: 'it only looks rare' }, { t: 'in 10 of 20', no: 'look for the orders that are safe' }, 'in 18 of 20'], right: () => [2, 10, 18].indexOf(bad('lost', 'pg', 'rc')) } },
    { t: 'A higher level', s: 'At **repeatable read** PostgreSQL stops B: the row has changed since its photo. An error, and B starts again.', do: [[0, (x) => { swap(x, 'lost', 'pg', 'rr', 'ab', { strip: 0, tried: 0 }); }], [.9, a], [1.8, a], [3, b]], secs: 4, is: (x) => fail(x, 'b') === 'update' && now(x, 'beds') === 9 },
    { t: 'The same name', key: 1, bad: 1, s: 'No. In MySQL a read uses the photo, but a write takes the newest row. Nobody gets an error, the bed is lost.', do: [[0, (x) => swap(x, 'lost', 'my', 'rr', 'ab')], [.9, a], [1.9, b], [3.2, a], [4.4, b]], secs: 5.4, is: (x) => now(x, 'beds') === 9 && x.run.both,
      ask: { q: 'MySQL has a level with the same name, **repeatable read**. Both have read 10, both write 9. Does it stop B too?', options: [{ t: 'Yes, B gets an error', no: 'that was PostgreSQL' }, { t: 'Yes, B gets 8', no: 'B still writes its own number' }, 'No'], right: () => { const r = end('lost', 'my', 'rr', 'ababab'); return r.tx('b').error ? 0 : r.db.newest('beds') === 8 ? 1 : 2; } } },
    { t: 'One statement', s: 'In **one statement**, "beds less one" waits and takes the newest number: 8 are left. PostgreSQL does so at read committed.', do: [[0, (x) => swap(x, 'atomic', 'my', 'rr')], [.9, a], [1.9, b], [3.2, a], [4.4, b]], secs: 5.4, is: (x) => now(x, 'beds') === 8 && x.run.both && bad('atomic', 'my', 'rr') === 0 && bad('atomic', 'pg', 'rc') === 0 },
  ] },
  { name: 'Two doctors', hook: 'One of the two has to stay. Both of them want to go home.', start: () => play('skew', 'pg', 'rr'), steps: [
    { t: 'First they check', s: 'At least one doctor has to be on call. Anna and Ben both want to go home, so each of them counts: two.', do: [[.6, a], [1.6, b]], secs: 2.8, is: (x) => saw(x, 'a') === '2' && saw(x, 'b') === '2' },
    { t: 'Both sign off', key: 1, bad: 1, s: 'Nobody. They changed two different rows, so nothing looked wrong. Now **no doctor** is on call: **write skew**.', do: [[.4, a], [1.4, b], [2.6, a], [3.5, b]], secs: 4.6, is: (x) => on(x) === 0 && x.run.both,
      ask: { q: 'Two on call, so Anna signs off and Ben signs off, each in **their own row**. Repeatable read, PostgreSQL. Who gets an error?', options: ['Nobody', { t: 'Ben, the second one', no: 'nobody else touched his row' }, { t: 'Both of them', no: 'then nobody could ever go home' }], right: () => { const r = end('skew', 'pg', 'rr', 'ababab'); return r.both ? 0 : r.tx('a').error && r.tx('b').error ? 2 : 1; } } },
    { t: 'The highest level', key: 1, s: '**Serializable** also remembers who has read what. Each has read a row that the other one changed: one has to stop.', do: [[0, (x) => swap(x, 'skew', 'pg', 'ser', 'ab')], [1.1, a], [2.3, b], [3.7, a], [4.9, b]], secs: 5.9, is: (x) => fail(x, 'b') === 'serial' && on(x) === 1 },
    { t: 'MySQL does it with locks', s: 'Here a read locks the rows. Each waits for a lock of the other one, a **deadlock**, and one of them has to go.', do: [[0, (x) => swap(x, 'skew', 'my', 'ser', 'ab')], [1.2, a], [3, b], [4.4, a]], secs: 5.4, is: (x) => fail(x, 'b') === 'deadlock' && on(x) === 1 },
  ] },
  { name: 'What is a name worth?', hook: 'Seven levels, five mistakes. Who really stops what?', start: () => play('phantom', 'pg', 'rc'), steps: [
    { t: 'One row too many', bad: 1, s: 'The fifth mistake: B counts two doctors. Cleo starts to work, and B counts three. The new row is a **phantom**.', do: [[.6, b], [1.5, a], [2.2, a], [3, a], [4.1, b]], secs: 5.2, is: (x) => saw(x, 'b') === '2,3' && x.run.wrong },
    { t: 'Try them all', key: 1, s: 'Two, and both are called **serializable**. At every other level some orders go wrong.', do: [[.1, (x) => { x.grid = 0; }]], live: (x, dt) => { if (x.grid < 0) return; const n = Math.floor(x.grid); x.grid = Math.min(35, x.grid + dt * 7); if (Math.floor(x.grid) > n) x.ring('step', n / 40, 'soft'); }, until: (x) => x.grid >= 35, secs: 5.6, is: () => { const safe = SEVEN.filter(([k, l]) => !FIVE.some((q) => bad(q, k, l))); return safe.length === 2 && safe.every(([, l]) => l === 'ser'); },
      ask: { q: 'Five mistakes, seven levels, 20 orders for each: the simulation runs them all. How many levels stop **all five**?', options: [{ t: 'one', no: 'both databases have such a level' }, 'two', { t: 'four', no: 'look at write skew' }], right: () => [1, 2, 4].indexOf(SEVEN.filter(([k, l]) => !FIVE.some((q) => bad(q, k, l))).length) } },
    { t: 'One name, two meanings', key: 1, s: '**Repeatable read** stops a lost update in PostgreSQL and lets it through in MySQL. The name does not tell you.', do: [[.2, (x) => { x.mark = 'rr'; }]], secs: 1.6, is: () => bad('lost', 'pg', 'rr') === 0 && bad('lost', 'my', 'rr') > 0 },
    { t: 'What you get by default', s: 'If you say nothing, PostgreSQL takes read committed and MySQL repeatable read. A bed can get lost in both.', do: [[.2, (x) => { x.mark = 'say nothing'; }]], secs: 1.6, is: () => bad('lost', 'pg', 'rc') > 0 && bad('lost', 'my', 'rr') > 0 },
  ] },
];
export const story = proves(CHAPTERS);

/* ---------- the scene ---------- */
const LETTERS = (o) => o.toUpperCase().split('').join(' '), HARD = { skew: 'skewLock', lost: 'lostLock', room: 'roomLock' }, worst = (scene, kind, level) => (every(scene, kind, level).find((r) => r.order === 'ababab' && r.wrong) || every(scene, kind, level).find((r) => r.wrong) || { order: 'ababab' }).order;
const TOLD = {
  dirty: (r) => (r.wrong ? 'B has read a 9 that A took back. It was never true.' : 'B has only seen numbers that were true.'), changed: (r) => (r.wrong ? 'B asked twice and got two answers.' : 'B asked twice and got the same answer.'), phantom: (r) => (r.wrong ? 'B counted twice, and suddenly there was one more.' : 'B counted twice and got the same number.'),
  lost: (r) => (r.wrong ? `Two patients have a bed, and the table says ${r.db.newest('beds')}. It should be 8.` : r.both ? 'Two patients, 8 free beds. That is right.' : 'One of them got an error. It starts again, and then the number is right.'), skew: (r) => (r.wrong ? 'Both have gone home. Nobody is on call.' : r.both ? 'One went home, the other one counted again and stayed.' : 'One of them got an error, so one doctor stays.'),
};
export default {
  id: 'transaction-isolation-levels', rule: 'The level decides what a transaction may see of the others, and which mistakes nobody stops.', made: 'A small PostgreSQL 19 and a small MySQL 8.4, simulated in your browser',
  create({ ring, mini }) {
    const st = createStory(CHAPTERS, { ring }); let v = {}, spot = [], roll = dice(3);

    /* it plays an order, step by step, waits a moment and plays it again. A press on A or B takes over */
    const load = (o) => play(v.what, v.kind, v.level, { strip: 1, tried: 20, order: every(v.what, v.kind, v.level)[(v.order || 1) - 1].order, i: 0, wait: .5, hand: 0, ...o });
    function run(x, dt) { if (x.hand) return; if ((x.wait -= dt) > 0) return; if (x.i < x.order.length) { const n = x.steps, l = x.run.log.length; go(x, x.order[x.i++]); x.wait = x.steps === n && x.run.log.length === l ? .02 : mini ? .42 : .85; return; } if (!x.pause) { x.pause = 1; x.wait = mini ? .9 : 3; return; } if (mini) next(); else { const no = x.no + 1, photos = x.photos; Object.assign(x, load({ no, photos, wait: .6 })); x.pause = 0; } }
    const start = () => st.open(load(), run), TILE = [['lost', 'pg', 'rc'], ['skew', 'my', 'rr'], ['changed', 'pg', 'rc'], ['lost', 'pg', 'rr'], ['dirty', 'my', 'ru'], ['skew', 'my', 'ser'], ['phantom', 'my', 'rc']]; let turn = -1;
    const next = () => { turn = (turn + 1) % TILE.length; const [what, kind, level] = TILE[turn], x = st.x; v = { what, kind, level, order: 1 }; Object.assign(x, load({ no: (x.no || 0) + 1, photos: x.photos || 0, order: worst(what, kind, level), wait: .12 })); x.pause = 0; };
    if (mini) { v = { what: 'lost', kind: 'pg', level: 'rc', order: 1 }; st.open(load({ wait: 0 }), run); next(); for (let i = 0; i < 45; i++) st.tick(1 / 60); }
    const hand = (id) => { const x = st.x; if (!x.hand || x.run.done) { const no = x.no + 1, photos = x.photos; Object.assign(x, load({ no, photos, order: '', hand: 1 })); x.pause = 0; } if (!x.run.over(id) && !x.run.tx(id).waits) x.order += id; go(x, id); };

    const scene = {
      chapters: st.chapters, follow: st.follow, tick: st.tick, get rest() { return st.rest; }, close: 'Choose the level for the mistake that you cannot live with. When it answers with an error, start the transaction again.',
      facts() { const x = st.x; if (x.grid >= 0) { const n = Math.floor(x.grid); let w = 0; for (let i = 0; i < n; i++) w += bad(FIVE[i % 5], ...SEVEN[Math.floor(i / 5)]); return [['Runs', n * 20], ['Went wrong', w]]; } if (x.run.name === 'roomLock') return [['Bookings for room 5', ['x', 'y'].filter((k) => now(x, k)).length]]; return [['Free beds', now(x, 'beds')], ['Doctors on call', on(x)]]; },

      lead: 'The strip shows all 20 orders of the six steps. Choose a level, and see which ones go wrong.',
      knobs: [
        { kind: 'dial', id: 'order', name: 'Order', value: 7, min: 1, max: 20, step: 1, show: (n) => `${n} of 20` },
        { kind: 'pick', id: 'what', name: 'The mistake', value: 'lost', options: FIVE.map((k) => [k, CALLED[k]]) }, { kind: 'pick', id: 'level', name: 'The level', value: 'rc', options: Object.entries(NAME) }, { kind: 'pick', id: 'kind', name: 'The database', value: 'pg', options: Object.entries(BASE) },
        { kind: 'do', id: 'a', name: 'A makes a step', what: 'your own order' }, { kind: 'do', id: 'b', name: 'B makes a step', what: 'your own order' },
      ],
      free(x) { v = { ...x }; start(); }, set(x) { v = { ...x }; start(); },
      press(id) {
        hand(id); return undefined;
      },
      tell() {
        const x = st.x, n = bad(v.what, v.kind, v.level), up = LEVELS.my[LEVELS.my.indexOf(v.level) + 1], none = v.kind === 'pg' && v.level === 'ru' ? 'PostgreSQL has no read uncommitted, it gives you read committed. ' : '', sum = n ? `In ${BASE[v.kind]} ${n} of 20 orders go wrong.` : `In ${BASE[v.kind]} no order goes wrong.`, acts = [];
        if (n && up) acts.push([`Try ${NAME[up]}`, (d) => d.put('level', up)]); acts.push(v.kind === 'pg' ? ['Same in MySQL', (d) => d.put('kind', 'my')] : ['Same in PostgreSQL', (d) => d.put('kind', 'pg')]);
        const own = x.hand && !x.run.done ? 'Your own order. Press A or B for the next step.' : x.run.done ? TOLD[v.what](x.run) : `A and B in this order: ${LETTERS(x.order)}.`; return { text: `${none}${own} ${sum}`, bad: x.run.done && x.run.wrong, acts };
      },
      meters() { const l = every(v.what, v.kind, v.level), n = l.filter((r) => r.wrong).length; return [['Orders that go wrong', `${n} of 20`, n > 0], ['Orders with an error', `${l.filter((r) => r.error).length} of 20`], ['Orders with waiting', `${l.filter((r) => r.waited).length} of 20`]]; },
      spots: () => spot,

      mission: {
        name: 'Lock what you have read', say: 'Serializable costs errors. So somebody stays at a lower level and locks.', tempt: '**SELECT FOR UPDATE** locks the rows that I have checked. Until I am done nobody else can change them. So check, lock, write, and nothing can go wrong.', goal: 'With the two doctors that is true in all 20 orders. Find a case where it is not.',
        knobs: [{ kind: 'pick', id: 'what', name: 'Two people at once', value: 'skew', options: [['skew', 'sign off from duty'], ['lost', 'take a free bed'], ['room', 'book a free room']] }, { kind: 'pick', id: 'level', name: 'The level', value: 'rc', options: [['rc', NAME.rc], ['rr', NAME.rr]] }, { kind: 'pick', id: 'kind', name: 'The database', value: 'pg', options: Object.entries(BASE) }],
        check(q) {
          const l = every(HARD[q.what], q.kind, q.level), n = l.filter((r) => r.wrong).length, e = l.filter((r) => r.error).length; if (n) return { ok: 'broken', said: `In ${n} of 20 orders the room is booked twice. Both look and find no booking. There is no row to lock, so nobody waits.` };
          return { ok: 'same', said: q.what === 'room' ? `It holds in all 20 orders. Here MySQL also locks the gap where a booking would go. In ${e} orders one of them gets an error.` : e ? `It holds in all 20 orders. The second one waits, and in ${e} of them it gets an error, because the row has changed.` : `It holds in all 20 orders. The second one waits, looks again, and ${q.what === 'skew' ? 'sees that it has to stay' : 'takes the newest number'}.` };
        },
        watch: (q) => `${q.what === 'room' ? 'Both want room 5 at nine.' : q.what === 'skew' ? 'Anna and Ben both want to go home.' : 'Two patients, ten free beds.'} Each of them checks with FOR UPDATE, then writes.`,
        hint: 'A lock hangs on a row. Think of a check that finds no row at all.', why: 'A lock needs something to hold on to, and the booking does not exist yet. What helps is a rule in the table itself, such as a unique key for room and time, or the level serializable. MySQL at repeatable read locks the gap between rows as well.', breaks: { what: 'room' },
      },
      stand(q) { v = { ...v, ...q }; st.open(play(HARD[q.what], q.kind, q.level), () => {}); },
      trial(q, instant) { const order = worst(HARD[q.what], q.kind, q.level); st.play(play(HARD[q.what], q.kind, q.level), { do: order.split('').map((c, i) => [.6 + i * 1.05, (x) => go(x, c)]), secs: 7.4 }, instant); }, draw,
    };

    /* ---------- the picture ---------- */
    function draw(p) {
      const x = st.x; if (!x) return; if (x.grid >= 0) { grid(p, x); return; } const { w, h, slim: S, mini: M } = p, s = small(p), { run, kind, level } = x, { db } = run, N = x.no, room = run.name === 'roomLock', rows = room ? ['x', 'y'] : run.name === 'phantom' ? ['beds', 'anna', 'ben', 'cleo'] : ['beds', 'anna', 'ben'], fresh = (t, d = .9) => clamp(1 - (x.t - t) / d);
      const foot = M ? 21 : x.strip ? (S ? 50 : 96) : 0, H = h - foot, pw = M ? 60 : S ? 109 : Math.min(258, w * .28), side = { a: M ? 6 : S ? 3 : 14, b: w - pw - (M ? 6 : S ? 3 : 14) }, tw = M ? w - pw * 2 - 30 : S ? w - pw * 2 - 20 : Math.min(296, w - pw * 2 - 116), tx = (w - tw) / 2, cx = w / 2, ops = Math.max(run.scene.a.length, run.scene.b.length), roomy = !M && !S && !foot;
      const line = M ? 8 : S ? 16 : roomy ? 27 : 25, fw = M ? 40 : S ? 96 : 208, fh = rows.length * line + (M ? 6 : S ? 11 : 20), cap = M || S ? 0 : 24, gap = M ? 3 : S ? 4 : 7, sh0 = M ? 9.5 : S ? 38 : 54, body = fh + cap + (M ? 5 : S ? 7 : 12), y0 = M ? 0 : Math.max(0, Math.min(S ? 6 : 24, (H - (S ? 27 : 62) - body - sh0 * ops) / 2)), fy = y0 + (M ? 13 : S ? 27 : 62), sy = fy + body, sh = Math.min(sh0, (H - sy - (S ? 1 : 6)) / ops);
      const ty = M ? 10 : y0 + (S ? 42 : 104), rh = Math.min(M ? 26 : S ? 46 : 74, (H - ty - (M ? 4 : S ? 6 : 14)) / Math.max(3, rows.length)), RY = (i) => ty + i * rh, cw = M ? tw * .5 : S ? 37 : 74, vx = tx + (M ? 0 : S ? 38 : tw - cw * 2 - 8), qx = vx + cw + (M ? 2 : S ? 2 : 6), ch = Math.min(rh - (M ? 5 : S ? 6 : 13), 56);

      /* which database, which level */
      const turned = fresh(x.turn, 1.6); if (!M) { p.plate('lv', cx - (S ? 58 : 104), y0 + (S ? 1 : 12), S ? 116 : 208, S ? 35 : 60, { see: .5, r: 8, warm: turned }); p.word('kind', cx, y0 + (S ? 15 : 34), BASE[kind], { size: S ? 14 : 15.5, align: 'center' }); p.word('level', cx, y0 + (S ? 31 : 58), NAME[db.level], { size: S ? 14.5 : 20, weight: 750, align: 'center', color: YELLOW, max: S ? 112 : 196 }); }

      /* the table. Every value is a thing of its own: it comes from the one who writes it, waits at the side until the commit, and then takes the place of the old one */
      const flash = fresh(x.flash, .5); if (!M) p.plate('table', tx - (S ? 4 : 14), ty - (S ? 3 : 10), tw + (S ? 8 : 28), rh * rows.length + (S ? 1 : 10), { see: .55, r: S ? 7 : 12 });
      const slot = (id, i) => ({ x: side[id], y: sy + i * sh, w: pw, h: sh - gap }), at = {};
      rows.forEach((k, i) => {
        const y = RY(i), vs = db.row[k] || [], last = vs.at(-1), wr = ['a', 'b'].find((id) => run.tx(id).state === 'open' && k in run.tx(id).mine); at[k] = [vx + cw / 2, y + ch / 2]; if (!M && (last || wr || !room)) { p.word('l' + k, tx + (S ? 0 : 32), y + ch / 2 + s * .36, ROW[k][S ? 1 : 0], { size: S ? 14 : 16, weight: 650, color: PAPER }); if (!S) icon(p, k === 'beds' ? 'bed' : room ? 'door' : 'doctor', tx + 12, y + ch / 2, last ? (last.v === 'off' ? 0 : 1) : .4); }
        if (last) p.cell(`${N}${k}${last.by || 0}`, vx, y, cw, ch, M ? '' : value(k, last.v, S), { size: S ? 15 : 21, weight: 750, on: last.by ? 1 : 0, warm: x.hit[k] !== undefined ? fresh(x.hit[k], 1) * .8 : 0, bad: (last.v === 'off' && !on(x)) || (k === 'beds' && run.done && run.wrong && run.name === 'lost') || (room && run.done && run.wrong) ? .9 : 0, thick: M ? 2 : 4, r: M ? 3 : 7, stiff: 130 }); else if (!M) p.cell('none' + k, vx, y, cw, ch, room && !wr ? 'free' : '', { ghost: 1, size: S ? 14 : 16 });
        if (wr) { const o = Object.keys(run.scene[wr]).find((j) => run.scene[wr][j].key === k && run.scene[wr][j].do !== 'read'), f = slot(wr, +o); p.cell(`${N}${k}${wr}`, qx, y, cw, ch, M ? '' : value(k, run.tx(wr).mine[k], S), { size: S ? 15 : 21, weight: 750, dash: 1, thick: M ? 2 : 4, r: M ? 3 : 7, stiff: 130, warm: fresh(x.when[wr + o]?.at ?? -9, .8) * .5, from: { x: f.x + f.w / 2 - cw / 2, y: f.y, w: cw, h: Math.min(ch, f.h) } }); }
      });

      /* locks: yellow for the one who wants to change the row, blue for the one who only wants it to stay as it is */
      if (!M) ['a', 'b'].forEach((id) => {
        const t = run.tx(id); if (t.state !== 'open') return; const X = id === 'a' ? tx - (S ? 5 : 15) : tx + tw + (S ? 5 : 15); rows.forEach((k, i) => { const y = RY(i) + ch / 2; if (t.locks.has(k)) padlock(p, k in t.mine ? qx + cw - (S ? 3 : 4) : X, k in t.mine ? RY(i) + (S ? 3 : 4) : y, 1, { z: S ? .8 : 1.25 }); else if (t.share.has(k)) padlock(p, X, y, 1, { z: S ? .8 : 1.25, color: BLUE }); });
        if (room && t.gaps.length) padlock(p, X, RY(0) + ch / 2, 1, { z: S ? .8 : 1.4 }); const q = x.when[id + '0']; if (room && q && !t.gaps.length && !t.locks.size && q.e.value === 0) { const u = (x.t - q.at - .25) * 1.5; if (u > 0 && u < 1.6) padlock(p, (id === 'a' ? tx + 14 : tx + tw - 14), RY(0) + ch / 2 + u * u * (S ? 60 : 130), u < .15 ? 1 : 0, { z: S ? .9 : 1.6, a: clamp(1.6 - u) }); }
      });

      /* serializable in PostgreSQL: a thread from the reader to every row it has read. It turns red when somebody else changes that row */
      if (db.ssi && !M) ['a', 'b'].forEach((id) => {
        const t = run.tx(id), o = id === 'a' ? 'b' : 'a', names = rows.filter((k) => t.read.has(k) || t.ranges.some((g) => g.range(k) && db.row[k])); if (!names.length || t.state === 'undone') return; const y0 = sy + (sh - gap) / 2, x0 = id === 'a' ? side.a + pw : side.b, x1 = id === 'a' ? tx - (S ? 5 : 15) : tx + tw + (S ? 5 : 15), theirs = run.log.filter((e) => e.id === o && (e.op.do === 'set' || e.op.do === 'add') && e.row && !e.error && !e.waits).map((e) => e.row);
        p.raw((g) => { for (const k of names) { const y1 = at[k][1], red = theirs.includes(k); g.strokeStyle = css(red ? CORAL : BLUE, red ? .95 : .55); g.lineWidth = red ? (S ? 2 : 3) : S ? 1.2 : 1.8; g.beginPath(); g.moveTo(x0, y0); g.bezierCurveTo(lerp(x0, x1, .6), y0, lerp(x0, x1, .4), y1, x1, y1); g.stroke(); g.fillStyle = css(red ? CORAL : BLUE); g.beginPath(); g.arc(x1, y1, S ? 2.6 : 4.4, 0, 7); g.fill(); } });
      });

      /* A and B: what they can see, and what they do */
      ['a', 'b'].forEach((id, j) => {
        const t = run.tx(id), X = side[id], up = id.toUpperCase(), fx = X + (pw - fw) / 2, pic = x.pic[id], live = db.level === 'ru' || (kind === 'my' && db.level === 'ser'), late = t.error ? 1 : 0, r = M ? 5.5 : S ? 10 : 18, hx = X + r + (S ? 1 : 2), hy = M ? 7 : y0 + (S ? 13 : 34);
        p.disc('d' + id, hx, hy, r, M ? '' : up, { on: t.state === 'open' && !t.waits ? 1 : 0, bad: late || t.waits ? 1 : 0, dim: t.state === 'done' || t.state === 'undone' ? .4 : 0, size: S ? 14 : 18, weight: 800, thick: M ? 1 : 3 }); if (!M) p.word('w' + id, hx + r + (S ? 5 : 10), hy + (S ? 5 : 6), t.error ? 'error' : t.state === 'done' ? 'done' : t.state === 'undone' ? 'taken back' : t.waits ? 'waits' : WHO[run.name][j], { size: S ? 14 : 17, weight: 650, color: t.error || t.waits ? CORAL : PAPER, max: pw - r * 2 - 12 });
        const inside = (k, i) => fy + (M ? 3 : S ? 5 : 10) + i * line + line * .72, busy = Object.values(x.when).find((q) => q.e.id === id && x.t - q.at < 1.1 && (q.e.op.do === 'read' || q.e.op.do === 'count') && !q.e.waits), hot = (k) => busy && (busy.e.op.do === 'read' ? busy.e.op.key === k : k !== 'beds');
        if (live) { p.plate(`${id}live`, fx, fy, fw, fh, { dash: 1, see: .3, r: S ? 5 : 8 }); if (!M) rows.forEach((k, i) => { const o = run.tx(id === 'a' ? 'b' : 'a'), dirty = db.level === 'ru' && o.state === 'open' && k in o.mine, val = k in t.mine ? t.mine[k] : dirty ? o.mine[k] : db.newest(k); if (val === undefined) return; if (hot(k)) p.bar(`${id}hot${k}`, fx + 4, inside(k, i) - line * .7, fw - 8, line - 1, { color: [28, 74, 122], r: 4 }); p.word(`${id}live${k}`, fx + (S ? 7 : 14), inside(k, i), ROW[k][S ? 1 : 0], { size: s }); p.word(`${id}live${k}v`, fx + fw - (S ? 7 : 14), inside(k, i), value(k, val, S), { size: S ? 14 : 16, weight: 700, align: 'right', color: dirty ? CORAL : PAPER }); }); }
        else if (pic) {
          const K = `${id}ph${pic.no}`, u = ease(clamp((x.t - pic.at) / .45)), z = p.still ? 1 : u, X0 = lerp(tx - 8, fx, z), Y0 = lerp(ty - 8, fy, z), W0 = lerp(tw + 16, fw, z), H0 = lerp(rh * rows.length, fh, z), bd = M ? 1.6 : S ? 3 : 5, o = { stiff: 3000, out: [id === 'a' ? -60 : 60, 6], slow: 1 }; p.plate(K, X0, Y0, W0, H0, { fill: [214, 224, 234], see: .96, r: S ? 3 : 5, ...o }); p.bar(K + 'b', X0 + bd, Y0 + bd, W0 - bd * 2, H0 - bd * (M ? 3 : 2.6), { color: [17, 31, 47], r: 2, ...o });
          if (M && z > .75) pic.rows.forEach(([k], i) => p.bar(K + 'm' + i, X0 + 6, Y0 + 4.5 + i * line, (W0 - 12) * (hot(k) ? 1 : .8), 4, { color: hot(k) ? BLUE : [96, 118, 140], r: 1.5, ...o })); else if (z > .75) pic.rows.forEach(([k, val], i) => { const y = Y0 + (S ? 5 : 10) + i * line + line * .72; if (hot(k)) p.bar(`${K}hot${k}`, X0 + bd + 1, y - line * .7, W0 - bd * 2 - 2, line - 1, { color: [28, 74, 122], r: 3, stiff: 3000 }); p.word(K + k, X0 + (S ? 8 : 16), y, ROW[k][S ? 1 : 0], { size: s, ...o }); p.word(`${K}${k}v`, X0 + W0 - (S ? 8 : 16), y, value(k, val, S), { size: S ? 14 : 16.5, weight: 700, align: 'right', color: hot(k) ? BLUE : PAPER, ...o }); });
        } else p.plate(`${id}empty`, fx, fy, fw, fh, { dash: 1, see: .15, r: S ? 4 : 6 });
        if (cap) p.word(`${id}cap`, X + pw / 2, fy + fh + 19, live ? (db.level === 'ru' ? 'no photo, it sees the table itself' : 'no photo, it locks what it reads') : db.strict ? 'one photo, kept to the end' : 'a new photo for every read', { size: 15, align: 'center' });

        run.scene[id].forEach((op, i) => {
          const q = x.when[id + i], f = slot(id, i), k = `${id}${i}`, here = run.at[id] === i && t.state === 'open', wait = here && t.waits, wrong = q?.e.error, gone = q && !q.e.waits, y = f.y + f.h / 2, just = q ? fresh(q.at) : 0; p.cell(k, f.x, f.y, f.w, f.h, '', { on: here && !wait ? .9 : 0, bad: wait || wrong ? .85 : 0, heat: just * .5, dim: gone || here ? .2 : .75, thick: M ? 1.5 : 3, r: M ? 3 : 7 }); if (M) return;
          if (gone) p.disc(`${N}${k}n`, f.x + (S ? 10 : 20), y, S ? 8 : 11.5, q.n, { size: 13, weight: 700, thick: 0, dim: .1 }); else p.disc(k + 'dot', f.x + (S ? 10 : 20), y, S ? 3 : 4, '', { dim: here ? 0 : .5, on: here ? 1 : 0, thick: 0 });
          const [long, short] = words(run, op); p.word(k + 't', f.x + (S ? 21 : 40), y + (S ? 5 : 6), S ? short : long, { size: S ? 14 : 16.5, weight: here ? 700 : 550, color: gone || here ? PAPER : GREY, max: f.w - (S ? 24 : 48) }); if (wait || wrong) { badge(p, wait ? 'waits' : 'error', f.x + f.w - (S ? 24 : 36), S ? f.y - 2 : y, { back: CORAL }); return; }
          const val = !gone ? undefined : q.e.skip ? (room ? 'taken' : 'stays') : op.do === 'read' || op.do === 'count' ? q.e.value : op.do === 'set' && op.key === 'beds' ? q.e.value : undefined; if (val === undefined || x.t - q.at < .12) return; const rw = q.e.skip ? (S ? 40 : 58) : S ? 27 : 44, src = q.e.from === 'photo' ? [fx + fw * .7, fy + fh * .4] : op.key && at[op.key] ? at[op.key] : at[rows[1]], look = op.do === 'read' || op.do === 'count';
          p.cell(`${N}${k}r`, f.x + f.w - rw - (S ? 3 : 6), f.y + (S ? 3 : 5), rw, f.h - (S ? 7 : 11), val, { size: S ? 14 : 17, weight: 750, tint: look ? [28, 74, 122] : undefined, bad: q.e.dirty?.length ? 1 : 0, thick: 0, r: 5, stiff: 95, ...(look ? { from: { x: src[0] - rw / 2, y: src[1] - 10 } } : {}) });
        });
      });

      /* the camera flash */
      if (flash > 0 && !p.still) p.raw((g) => { g.globalAlpha = flash * flash * .6; g.fillStyle = '#EAF3FF'; g.beginPath(); g.roundRect(tx - (S ? 6 : 14), ty - (S ? 4 : 10), tw + (S ? 12 : 28), rh * rows.length + (S ? 2 : 10), 9); g.fill(); });
      if (!M && room && !S) p.word('rt', cx, RY(2) + 22, kind === 'my' && db.strict ? 'the gap can be locked' : 'no row, nothing to lock', { size: 15, align: 'center', a: x.steps ? 1 : .001 });

      /* all 20 orders: from top to bottom, A on the left, B on the right */
      spot = []; if (!foot) return; const list = every(run.name, kind, level), pad = M ? 6 : S ? 3 : 14, ow = (w - pad * 2) / list.length, oh = M ? 13 : foot - (S ? 5 : 32), oy = h - oh - (M ? 5 : S ? 2 : 6), me = x.order && x.order.length === 6 ? list.findIndex((q) => q.order === x.order) : -1; if (!S && !M) p.word('orders', 14, oy - 9, 'All 20 orders, each from top to bottom: A on the left, B on the right. Red goes wrong.', { size: 15 });
      list.forEach((q, i) => { if (i >= Math.floor(x.tried)) return; const X = pad + i * ow; p.cell('o' + i, X, oy, ow - (M ? 1.6 : S ? 2 : 5), oh, '', { bad: q.wrong ? .75 : 0, dim: q.wrong ? 0 : .3, on: i === me ? 1 : 0, bold: i === me, thick: M || S ? 1 : 3, r: M ? 2 : S ? 3 : 6 }); }); if (M) return;
      p.raw((g) => { list.forEach((q, i) => { if (i >= Math.floor(x.tried)) return; const X = pad + i * ow + (ow - (S ? 2 : 5)) / 2; g.strokeStyle = 'rgba(236,238,239,.35)'; g.lineWidth = 1; g.beginPath(); q.order.split('').forEach((c, j) => { const u = X + (c === 'a' ? -1 : 1) * (S ? 3 : 7), z = oy + oh * (j + .8) / 6.6; if (j) g.lineTo(u, z); else g.moveTo(u, z); }); g.stroke(); q.order.split('').forEach((c, j) => { const on1 = i === me && j < (x.i ?? 6); g.fillStyle = css(on1 ? YELLOW : PAPER, on1 ? 1 : .85); g.beginPath(); g.arc(X + (c === 'a' ? -1 : 1) * (S ? 3 : 7), oy + oh * (j + .8) / 6.6, S ? 1.7 : 3, 0, 7); g.fill(); }); }); });
      if (!x.hand && x.wait === undefined) { spot = []; return; } spot.push(...['a', 'b'].map((id) => ({ id, label: `${id.toUpperCase()} makes a step`, x: side[id], y: sy, w: pw, h: ops * sh })));
    }

    /* a bed, a doctor, a door. life: 1 is there, 0 has gone home */
    function icon(p, kind, x, y, life) {
      p.raw((g) => {
        g.translate(x, y); g.globalAlpha = .45 + .55 * life; const c = life > .5 ? [214, 224, 234] : GREY; g.fillStyle = css(c); g.strokeStyle = css(c); g.lineWidth = 2.2;
        if (kind === 'bed') { g.beginPath(); g.moveTo(-12, -9); g.lineTo(-12, 9); g.moveTo(12, 1); g.lineTo(12, 9); g.moveTo(-12, 5); g.lineTo(12, 5); g.stroke(); g.beginPath(); g.roundRect(-5, -3, 17, 6, 2); g.fill(); g.fillStyle = css(BLUE); g.beginPath(); g.roundRect(-11, -4, 6.5, 6.5, 3); g.fill(); return; }
        if (kind === 'door') { g.beginPath(); g.roundRect(-8, -12, 16, 24, 2); g.stroke(); g.beginPath(); g.arc(4, 1, 1.7, 0, 7); g.fill(); return; }
        g.beginPath(); g.arc(0, -8, 5, 0, 7); g.fill(); g.beginPath(); g.moveTo(-9, 12); g.quadraticCurveTo(-9, -1, 0, -1); g.quadraticCurveTo(9, -1, 9, 12); g.closePath(); g.fill(); g.strokeStyle = css(life > .5 ? [38, 132, 122] : INK); g.lineWidth = 2; g.beginPath(); g.moveTo(3.4, 3.4); g.lineTo(3.4, 8.6); g.moveTo(.8, 6); g.lineTo(6, 6); g.stroke();
      });
    }

    /* what every level lets through. A field is filled when all its 20 orders have been tried */
    function grid(p, x) {
      const { w, h, slim: S } = p, s = small(p), L = S ? 88 : 196, pad = S ? 4 : 16, cw = (w - L - pad) / 5, head = S ? 19 : 50, gh = S ? 18 : 28, rh = (h - head - gh * 2 - (S ? 2 : 14)) / 7, Y = (r) => head + gh * (r < 3 ? 1 : 2) + r * rh, n = Math.floor(x.grid), HEAD = S ? [['dirty'], ['repeat'], ['phantom'], ['lost'], ['skew']] : [['dirty', 'read'], ['non-repeatable', 'read'], ['phantom', 'read'], ['lost', 'update'], ['write', 'skew']];
      HEAD.forEach((l, c) => l.forEach((t, i) => p.word(`h${c}${i}`, L + cw * (c + .5), S ? 14 : 22 + i * 19, t, { size: S ? 14 : 16, weight: 650, align: 'center', color: PAPER, max: cw - 3 }))); ['pg', 'my'].forEach((k, i) => p.word('b' + k, pad, Y(i ? 3 : 0) - (S ? 4 : 8), BASE[k], { size: S ? 14 : 16.5, weight: 750, color: PAPER }));
      SEVEN.forEach(([k, l], r) => {
        const lit = x.mark === 'rr' ? l === 'rr' : x.mark ? (k === 'pg' ? l === 'rc' : l === 'rr') : 0; if (lit) p.plate('m' + r, pad - (S ? 3 : 8), Y(r) - 2, w - pad - (S ? 0 : 6), rh, { warm: 1, see: .3, r: 8 }); p.word('r' + r, pad + (S ? 2 : 12), Y(r) + rh / 2 + s * .3, S ? NAME[l].replace('read ', '').replace(' read', '') : NAME[l], { size: S ? 14 : 16, weight: lit ? 700 : 500, color: lit ? YELLOW : PAPER, max: L - pad - 6 });
        FIVE.forEach((f, c) => { const i = r * 5 + c, X = L + cw * c; if (i > n || (i === n && n >= 35)) { return; } if (i === n) { p.cell('g' + i, X + 2, Y(r), cw - (S ? 4 : 8), rh - (S ? 4 : 8), '', { ghost: 1, r: 5 }); return; } const q = bad(f, k, l); p.cell('g' + i, X + 2, Y(r), cw - (S ? 4 : 8), rh - (S ? 4 : 8), q ? (S ? q : `${q} of 20`) : 'never', { bad: q ? .9 : 0, dim: q ? 0 : .45, heat: i === n - 1 && n < 35 ? 1 : 0, size: S ? 14 : 16, weight: q ? 750 : 500, r: S ? 4 : 6, thick: S ? 2 : 3 }); });
      }); spot = [];
    }
    return scene;
  },
};
