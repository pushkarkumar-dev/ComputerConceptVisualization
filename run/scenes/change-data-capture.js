/* Change data capture: a shop with four prices, and three things that have to follow them. First the application writes everywhere itself, and
   that goes wrong. Then a reader follows the log of the database. What it does when it crashes, and what a sleeping reader costs.
   Table, log, reader and followers are in run/sims/follow.js. */
import { createStory, proves, unit, badge, air, small } from '../kit.js';
import { clamp, lerp, css, blend, dice, count, YELLOW, BLUE, CORAL, PAPER, SUB, GREY, INK } from '../pen.js';
import { GOODS, PRICES, Base, Follower, Reader, mixes, copyTable, COPY } from '../sims/follow.js';

const HUE = [[24, 104, 97], [98, 78, 160], [142, 91, 42], [64, 106, 56]], SOFT = [[96, 214, 200], [193, 170, 255], [246, 186, 116], [158, 214, 132]], PLACE = ['Search', 'Cache', 'Report'], ROOM = 40, FULL = 24;
const lit = (x, k) => { x.lit[k] = x.t; }, fresh = (x, k, s = .9) => clamp(1 - (x.t - (x.lit[k] ?? -9)) / s), who = (x) => (x.only ? [0] : [0, 1, 2]);

/* ---------- the shop. how: 'both', the application tells everybody; 'log', a reader does. past: changes that everybody has seen already ---------- */
function shop(o = {}) {
  const { past = [], apps = 1, careful = 0, every = 4, ...more } = o, base = new Base(), fol = [new Follower(), new Follower(), new Follower('sum', !!careful)], rd = new Reader(every);
  for (const [i, val] of past) { const e = base.write(i, val); fol.forEach((f) => f.take(e)); rd.at = e.n; } rd.note = past.length - past.length % every;
  return { kind: 'shop', how: 'both', base, tab: [...base.rows], fol, rd, eye: 0, flag: 0, room: 8, app: Array.from({ length: apps }, () => ({ off: 0 })), lit: {}, seen: {}, why: {}, crashes: 0, refused: 0, only: 0, ...more };
}
/* a follower gets a change. When it is off, a message from the application is gone. A change from the log waits for it */
function get(x, f, e) {
  const F = x.fol[f]; if (x.how === 'log' && (F.off || F.wait?.length)) { (F.wait ??= []).push(e); return; } if (F.off) { x.why[`${f}${e.i}`] = 'off'; F.less = (F.less || 0) + 1; return; }
  const took = F.take(e); lit(x, took ? 'f' + f + (f === 2 ? '' : e.i) : 'skip'); if (x.how === 'both' && f < 2 && F.rows[e.i] !== x.base.rows[e.i]) x.why[`${f}${e.i}`] = 'late'; x.ring(took ? 'hit' : 'off');
}
/* an application saves a price. With the log, that is all it has to do. Otherwise it goes on and tells the three others itself.
   tell: how long each message takes; chain: one after the other; stop: it crashes after the database has the price */
function save(x, a, i, val, { secs = .7, tell = [.8, .8, .8], chain = 0, stop = 0, slow = 0 } = {}) {
  const A = x.app[a]; if (A.off) return;
  x.send('a' + a, x.how === 'log' ? 'db' : 'b' + i, String(val), { secs, then: (x) => {
    const e = x.base.write(i, val); if (!e) { x.refused++; lit(x, 'no'); x.ring('no'); return; } x.newest = e; x.ring('step', .2 + i * .2);
    if (x.how === 'log') { lit(x, 'e' + e.n); x.send('e' + e.n, 'b' + i, '', { secs: slow ? 1 : .3, then: (x) => { x.tab[i] = val; lit(x, 'b' + i); if (slow) x.ring('hit'); } }); } else { x.tab[i] = val; lit(x, 'b' + i); }
    if (stop || A.doom) { A.off = 1; A.doom = 0; A.back = 2; x.crashes++; if (x.how === 'both') [0, 1, 2].forEach((f) => { x.why[`${f}${i}`] = 'crash'; if (f === 2) x.fol[2].less = (x.fol[2].less || 0) + 1; }); x.ring('no'); return; }
    if (x.how === 'log') return; const one = (f) => x.send('a' + a, 'f' + f + i, String(val), { secs: tell[f], f, i, then: (x) => { get(x, f, { i, val }); if (!chain) return; if (f < 2) one(f + 1); else x.busy = 0; } }); if (chain) { x.busy = 1; one(0); } else [0, 1, 2].forEach(one);
  } });
}
/* the reader takes the next change out of the log and passes it on to everybody */
function read(x, secs = .8) {
  const e = x.rd.next(x.base); if (!e) return false; const again = x.seen[e.n] = (x.seen[e.n] || 0) + 1; lit(x, 'e' + e.n); x.last = e.n;
  who(x).forEach((f) => x.send('eye', 'f' + f + e.i, again > 1 ? `${e.val} again` : String(e.val), { secs, f, i: e.i, then: (x) => get(x, f, e) })); return true;
}
/* one row of the table is read now, and arrives a moment later in the new search */
const copyRow = (x, i) => { const val = x.base.rows[i]; lit(x, 'b' + i); x.send('b' + i, 'f0' + i, String(val), { secs: .7, f: 0, i, then: (x) => { x.fol[0].rows[i] = val; lit(x, 'f0' + i); x.ring('step', .3 + i * .15, 'soft'); } }); };
const crash = (x) => { x.rd.stop(); x.crashes++; x.ring('no'); }, wake = (x) => { x.rd.start(); x.ring('add'); };
/* prices that are wrong, and nothing is on its way that would correct them */
const old = (x) => { const l = []; for (const f of who(x)) if (f < 2) x.fol[f].rows.forEach((v, i) => { if (v !== null && v !== x.base.rows[i]) l.push([f, i]); }); return l; };
const stuck = (x) => (x.busy || x.how === 'log' && !x.missed ? [] : old(x).filter(([f, i]) => !x.air.some((q) => q.f === f && q.i === i)));
/* a night in fast motion: one change after the other, without the reader. limit: more than this is not kept */
const night = (n, seed, from, gap) => { const r = dice(seed); return Array.from({ length: n }, (_, k) => { const i = Math.floor(r() * 4), val = 10 + Math.floor(r() * 89); return [from + k * gap, (x) => { const e = x.base.write(i, val); if (!e) return; x.tab[i] = val; lit(x, 'b' + i); lit(x, 'e' + e.n); if (x.limit && x.base.log.length > x.limit) { x.base.log.shift(); x.missed = 1; } if (!x.limit && x.base.log.length >= x.room) { x.base.dead = true; lit(x, 'no'); x.ring('no'); } else if (k % 3 === 0) x.ring('step', k / n, 'soft'); }]; }); };
const all = (x, i, v) => x.base.rows[i] === v && x.fol[0].rows[i] === v && x.fol[1].rows[i] === v, right = (x) => x.fol[0].wrong(x.base) + x.fol[1].wrong(x.base) === 0;

const PAST = [[1, 55], [0, 35], [0, 40]], MORE = [[1, 55], [0, 40], [2, 75], [0, 45]], LONG = [...MORE, [3, 95], [1, 60], [2, 65]];
/* the state after 5 and 6 were passed on, for the crash */
const six = (o = {}) => { const x = shop({ how: 'log', eye: 1, flag: 1, past: [...MORE, [3, 85], [0, 50]], ...o }); x.rd.note = 4; [5, 6].forEach((n) => { x.seen[n] = 1; }); return x; };
const again = (careful) => { const s = createStory([]); s.play(six({ careful }), { do: [[0, crash], [.1, wake], [.2, (x) => read(x)], [.3, (x) => read(x)]] }, true); return s.x; };
/* the table is copied for a new search. first: the reader notes its place before the copy */
const empty = (o = {}) => { const x = shop({ how: 'log', only: 1, eye: 0, flag: 0, ...o }); x.fol[0].rows = [null, null, null, null]; return x; };

const CHAPTERS = [
  { name: 'Writing it four times', hook: 'One price, and four places that need it. Who tells them all?', start: () => shop(), steps: [
    { t: 'One change, four places', s: 'A shop changes a price. Its app writes it to the database, and then to the search, the cache and the report.', do: [[.4, (x) => save(x, 0, 1, 55, { chain: 1 })]], is: (x) => all(x, 1, 55) && x.fol[2].sum === 1 },
    { t: 'It crashes in between', key: 1, bad: 1, s: '**Never by itself.** The database says 40, search and cache say 30. The app is back, and it knows nothing about it.', do: [[.4, (x) => save(x, 0, 0, 40, { stop: 1 })], [2.8, (x) => { x.app[0].off = 0; x.ring('add'); }]], secs: 3.8, is: (x) => x.base.rows[0] === 40 && x.fol[0].rows[0] === 30 && x.fol[1].rows[0] === 30 && !x.app[0].off,
      ask: { q: 'The app saves a new price. Then it crashes, before it has told the others. When does the search get the right price?', options: [{ t: 'When the app is back', no: 'the app does not know what it had left to do' }, { t: 'Never by itself' }, { t: 'A few seconds later', no: 'nobody is left who could send it' }], right: () => { const s = createStory([]); s.play(shop(), { do: [[0, (x) => save(x, 0, 0, 40, { stop: 1 })], [2, (x) => { x.app[0].off = 0; }]], secs: 9 }, true); return s.x.fol[0].rows[0] === s.x.base.rows[0] ? 0 : 1; } } },
    { t: 'Two at the same time', key: 1, bad: 1, s: '**Yes.** The database got 45, then 50. The search got 50, then 45. Nothing failed, and it stays wrong.', do: [[0, (x) => Object.assign(x, shop({ apps: 2 }))], [.4, (x) => save(x, 0, 0, 45, { tell: [3.1, 1, 1.2] })], [1.1, (x) => save(x, 1, 0, 50, { tell: [1.4, 1.3, 1.1] })]], secs: 5.2, is: (x) => x.base.rows[0] === 50 && x.fol[0].rows[0] === 45 && x.fol[1].rows[0] === 50 && x.crashes === 0,
      ask: { q: 'Two apps change the price of the lamp at the same time, to 45 and to 50. Nothing crashes. Can search and database end up different?', options: [{ t: 'No, both got both prices', no: 'watch which message is faster' }, { t: 'Yes' }], right: () => (mixes().some((m) => m.db !== m.se) ? 1 : 0) } },
    { t: 'Two of six', key: 1, s: 'Both apps write to database and search. That can happen in six orders, and **two** of them end wrong.', do: [[0, (x) => Object.assign(x, { kind: 'mix', all: mixes(), begun: x.t })]], secs: 4.6, is: (x) => x.all.length === 6 && x.all.filter((m) => m.db !== m.se).length === 2 },
  ] },
  { name: 'Somebody reads along', hook: 'The database notes every change anyway. What if somebody reads these notes?', start: () => shop({ how: 'log', past: PAST }), steps: [
    { t: 'First the log', s: 'PostgreSQL writes every change to a **log** first, and then to the table. That is how it survives a crash.', do: [[.4, (x) => save(x, 0, 2, 75, { slow: 1 })]], secs: 3, is: (x) => x.base.log.at(-1).n === 4 && x.base.log.at(-1).val === 75 && x.tab[2] === 75 && x.fol[0].rows[2] === 70 },
    { t: 'A reader', key: 1, s: 'A reader follows the log and passes every change on: **change data capture**. The app writes only once.', do: [[.3, (x) => { x.eye = 1; x.ring('add'); }], [1.1, (x) => read(x)], [2.3, (x) => save(x, 0, 3, 85)], [3.6, (x) => read(x)]], secs: 5, is: (x) => all(x, 2, 75) && all(x, 3, 85) && x.fol[2].sum === 5 && right(x) },
    { t: 'Two at the same time', s: 'The log has one order: 45, then 50. Everybody gets the changes in this order, and everybody ends with **50**.', do: [[0, (x) => { x.app = [{ off: 0 }, { off: 0 }]; }], [.4, (x) => save(x, 0, 0, 45)], [.9, (x) => save(x, 1, 0, 50)], [2.2, (x) => read(x)], [3, (x) => read(x)]], is: (x) => all(x, 0, 50) && right(x) && x.base.log.slice(-2).map((e) => e.val).join() === '45,50' },
    { t: 'The app crashes again', key: 1, s: '**Yes.** The change is in the log, and the reader finds it there. It does not need the app for that.', do: [[0, (x) => { x.app.length = 1; }], [.4, (x) => save(x, 0, 1, 60, { stop: 1 })], [2.2, (x) => read(x)], [3.6, (x) => { x.app[0].off = 0; }]], is: (x) => all(x, 1, 60) && right(x) && x.crashes === 1,
      ask: { q: 'The app saves a price and crashes right after that, like before. Does the search get the new price now?', options: [{ t: 'Yes' }, { t: 'No, like before', no: 'now the app is not the one who tells it' }], right: () => { const s = createStory([]); s.play(shop({ how: 'log', eye: 1, past: PAST }), { do: [[0, (x) => save(x, 0, 1, 60, { stop: 1 })], [1.2, (x) => read(x)]] }, true); return all(s.x, 1, 60) ? 0 : 1; } } },
  ] },
  { name: 'The reader crashes', hook: 'The reader is only a program, and programs crash. What gets lost?', start: () => shop({ how: 'log', eye: 1, flag: 1, past: MORE }), steps: [
    { t: 'It notes its place', s: 'Now and then the reader notes how far it is. Its note says **4**, and then it passes on 5 and 6.', do: [[.4, (x) => save(x, 0, 3, 85)], [1.6, (x) => read(x)], [2.2, (x) => save(x, 0, 0, 50)], [3.4, (x) => read(x)]], is: (x) => x.rd.note === 4 && x.rd.at === 6 && x.fol[2].sum === 6 && right(x) },
    { t: 'Again from the note', key: 1, s: '**5 and 6 come twice.** The note says 4, so the reader goes on from there. Nothing is lost.', do: [[.5, crash], [2.1, wake], [2.8, (x) => read(x)], [3.8, (x) => read(x)]], secs: 5.2, is: (x) => x.seen[5] === 2 && x.seen[6] === 2 && right(x),
      ask: { q: 'The reader has passed on 5 and 6. Then it crashes, and its note says 4. What happens when it starts again?', options: [{ t: 'It goes on with 7', no: 'it only knows what its note says' }, { t: '5 and 6 come twice' }, { t: '5 and 6 are lost', no: 'they are still in the log' }], right: () => { const x = again(0); return x.fol[2].twice === 2 ? 1 : right(x) ? 0 : 2; } } },
    { t: 'Who minds?', key: 1, bad: 1, s: 'Search and cache do not mind: the lamp costs 50, and again 50. But the report adds up: **8** changes instead of 6.', do: [[.4, (x) => { x.point = 1; x.ring('no'); }]], secs: 2.6, is: (x) => right(x) && x.fol[2].sum === 8 && x.base.count === 6 },
    { t: 'Numbers help', s: 'Every change has a number in the log. The report remembers the last one, skips 5 and 6, and stays at **6**.', do: [[0, (x) => { Object.assign(x, six({ careful: 1 })); x.point = 0; }], [.6, crash], [1.9, wake], [2.6, (x) => read(x)], [3.6, (x) => read(x)]], secs: 5, is: (x) => x.fol[2].sum === 6 && x.fol[2].skipped === 2 && x.seen[6] === 2 && right(x) },
  ] },
  { name: 'What it costs', hook: 'The log has to wait for its reader. What if the reader does not come?', start: () => { const x = shop({ how: 'log', eye: 1, flag: 1, past: LONG }); x.base.trim(4); return x; }, steps: [
    { t: 'Done is thrown away', s: 'The database does not keep its log for ever. What the reader has noted as done, it can **throw away**.', do: [[.4, (x) => save(x, 0, 3, 85)], [1.6, (x) => read(x)], [2.6, (x) => { x.rd.jot(x.base); lit(x, 'note'); x.ring('off'); }], [3.2, (x) => save(x, 0, 0, 50)], [4.3, (x) => read(x)]], is: (x) => x.rd.note === 8 && x.base.log.length === 1 && right(x) },
    { t: 'Off for a night', key: 1, bad: 1, s: '**Its disk fills up.** The database keeps every change for the reader, and a full disk can stop the database.', do: [[0, (x) => { x.room = ROOM; x.dark = 1; }], [.7, (x) => { x.rd.stop(); x.sleep = 1; x.ring('off'); }], ...night(60, 5, 1.4, .11)], live: (x) => { if (x.base.dead) return; x.hour = clamp((x.t - (x.dusk ??= x.t)) / 5.6); }, secs: 7.4, is: (x) => x.base.dead && x.base.log.length === ROOM && x.fol[0].wrong(x.base) > 0,
      ask: { q: 'Somebody switches the reader off for the night, and the shop stays open. What does the database notice?', options: [{ t: 'Nothing, nobody reads', no: 'it keeps the log for the reader' }, { t: 'Every write waits', no: 'a write does not wait for the reader' }, { t: 'Its disk fills up' }], right: () => { const s = createStory([]), x = shop({ how: 'log', eye: 1, room: ROOM, past: LONG }); x.rd.stop(); s.play(x, { do: night(60, 5, 0, .05) }, true); return s.x.base.dead ? 2 : 0; } } },
    { t: 'A limit', s: 'With a **limit**, the database throws the oldest changes away and lives. But now the reader has a gap.', do: [[0, (x) => { Object.assign(x, shop({ how: 'log', eye: 1, flag: 1, past: LONG }), { room: ROOM, limit: 20, dark: 1, sleep: 1, dusk: undefined, hour: 0 }); x.base.trim(4); x.rd.stop(); }], ...night(32, 5, .6, .11)], live: (x) => { x.hour = clamp((x.t - (x.dusk ??= x.t)) / 4.2); }, secs: 5.4, is: (x) => !x.base.dead && x.base.log.length === 20 && x.base.log[0].n > x.rd.note + 1 && !!x.missed },
    { t: 'A new copy', key: 1, s: 'So it starts again: note the place in the log, copy the table, and read on from the note. Nothing is missing.', do: [[0, (x) => { const n = empty({ past: LONG }); n.base.trim(7); Object.assign(x, n, { missed: 0, limit: 0, dark: 0, sleep: 0, dead: 0, hour: 0, point: 0 }); x.rd.note = 7; }], [.6, (x) => { x.flag = 1; x.eye = 1; lit(x, 'note'); x.ring('add'); }], ...[0, 1, 2, 3].map((i) => [1.4 + i * .8, (x) => copyRow(x, i)]), [2.1, (x) => save(x, 0, 0, 50)], [5, (x) => read(x)]], secs: 6.6, is: (x) => x.fol[0].wrong(x.base) === 0 && x.fol[0].rows[0] === 50 && x.base.count === 8 && x.rd.at === 8 },
  ] },
];
export const story = proves(CHAPTERS);

/* ---------- Break it: two applications that never stop, a reader, and people who switch things off ---------- */
function busy(x, dt) {
  const r = x.dice, v = x.v; if ((x.next -= dt * v.rate) <= 0) { x.next = .7 + r() * .6; const a = x.app.length > 1 && r() < .5 ? 1 : 0, i = Math.floor(r() * 4), val = 10 + (x.base.rows[i] - 10 + 1 + Math.floor(r() * 87)) % 89; save(x, a, i, val, { secs: .5, tell: [0, 1, 2].map(() => .45 + r() * r() * 3.4) }); }
  x.app.forEach((A) => { if (A.off && (A.back -= dt) <= 0) { A.off = 0; x.ring('add'); } });
  if (x.how === 'log') { if (!x.rd.on) { if (x.back !== undefined && (x.back -= dt) <= 0) { x.back = undefined; wake(x); } } else if ((x.wait = Math.max(0, x.wait - dt)) <= 0 && read(x, .6)) { x.wait = 1 / v.speed; if (x.rd.jot(x.base)) lit(x, 'note'); } x.base.dead = x.base.log.length >= x.room; }
  x.fol.forEach((F, f) => { if (F.off || !F.wait?.length || (F.pause = (F.pause || 0) - dt) > 0) return; F.pause = .14; const e = F.wait.shift(), rest = F.wait; F.wait = []; get(x, f, e); F.wait = rest; });
}
/* the mission: copy the table, then read the log from the moment when the copy is ready */
const trip = ({ row, at }, first = false) => [[COPY.from, (x) => { x.copying = 1; x.ring('add'); if (first) { x.rd.at = x.rd.note = x.base.count; x.flag = 1; } }], ...GOODS.map((_, i) => [COPY.row(i), (x) => copyRow(x, i)]), [COPY.done, (x) => { x.copying = 0; x.eye = 1; if (!first) x.rd.at = x.base.count; x.missed = !first && x.base.log.some((e) => x.fol[0].rows[e.i] !== e.val && !x.air.some((q) => q.f === 0 && q.i === e.i && q.label === String(e.val))) ? 1 : 0; x.ring('add'); }], [at - .5, (x) => save(x, 0, row, PRICES[row] + 5, { secs: .5 })], [Math.max(COPY.done + .7, at + .8), (x) => read(x)]].sort((a, b) => a[0] - b[0]);

/* ---------- the scene ---------- */
export default {
  id: 'change-data-capture', rule: 'Write once, to the database. Everybody else follows its log, in the same order.', made: 'A simulation in slow motion, with four prices',
  create({ ring, mini }) {
    const st = createStory(CHAPTERS, { ring }); let v = {}, spot = [], seed = 2;
    const begin = () => { const r = dice(seed * 7), past = [0, 1, 2, 3].map((i) => [i, 20 + Math.floor(r() * 75)]); st.open(shop({ how: v.how, past, eye: v.how === 'log' ? 1 : 0, flag: v.how === 'log' ? 1 : 0, apps: 2, every: v.every, room: FULL, free: 1, v: { ...v }, dice: dice(seed), next: .2, wait: 0 }), busy); };
    if (mini) st.open(shop({ how: 'log', eye: 1, apps: 1, room: 9, every: 5, free: 1, v: { rate: 1.7, speed: 2.4 }, dice: dice(6), next: .1, wait: .4, past: [[0, 60], [1, 35], [3, 45], [2, 88]] }), (x, dt) => { busy(x, dt); });
    const scene = {
      chapters: st.chapters, follow: st.follow, tick: st.tick, get rest() { return st.rest; }, close: 'One place to write, and one order for everybody. The price: some changes come twice, and the log waits for its reader.',
      facts() {
        const x = st.x; if (x.kind === 'mix') { const n = Math.min(6, Math.floor((x.t - x.begun + .3) / .5)); return [['Orders', n], ['End wrong', x.all.slice(0, n).filter((m) => m.db !== m.se).length]]; }
        if (x.trip) return [['Second', Math.min(8, Math.floor(x.t))], ['Wrong prices', stuck(x).length]]; if (x.only) return [['Rows copied', `${x.fol[0].rows.filter((q) => q !== null).length} of 4`], ['Wrong prices', stuck(x).length]];
        if (x.dark) return [['In the log', `${x.base.log.length} changes`], ['Time', clock(x.hour || 0)]]; if (x.flag || x.free) return [['Changes', x.base.count], ['The report counts', x.fol[2].sum]]; return [['Changes', x.base.count], x.how === 'log' ? ['Old prices', old(x).length] : ['Wrong prices', stuck(x).length]];
      },

      lead: 'Crash an app, stop the reader, switch the search off. Who gets it right again?',
      knobs: [
        { kind: 'dial', id: 'rate', name: 'Changes', value: 1, list: [.5, 1, 2, 4], show: (n) => `${n} / s` },
        { kind: 'dial', id: 'speed', name: 'Reader', value: 4, list: [1, 2, 4, 8], show: (n) => `${n} / s` },
        { kind: 'dial', id: 'every', name: 'Notes', value: 4, list: [1, 4, 8], show: (n) => (n === 1 ? 'every one' : `every ${n}`) },
        { kind: 'pick', id: 'how', name: 'Who tells the others', value: 'log', options: [['both', 'the app writes everywhere'], ['log', 'a reader follows the log']] },
        { kind: 'do', id: 'crash', name: 'Crash an app', what: 'right after its next write' }, { kind: 'do', id: 'reader', name: 'Crash the reader', what: 'it is back after two seconds' }, { kind: 'do', id: 'off', name: 'Search off or on', what: 'what does it miss?' }, { kind: 'do', id: 'new', name: 'Start again', what: 'with other prices' },
      ],
      free(q) { v = { ...q }; seed = 2; begin(); }, set(q, id) { const old = v; v = { ...q }; if (id === '*' || old.how !== v.how) begin(); else { st.x.v = { ...v }; st.x.rd.every = v.every; } },
      press(id) {
        const x = st.x, doom = (a) => { x.app[a].doom = 1; x.ring('add'); }, flip = (f) => { const F = x.fol[f]; F.off = F.off ? 0 : 1; x.ring(F.off ? 'off' : 'add'); }, stop = (secs) => { if (x.rd.on) { crash(x); x.back = secs; } else { x.back = undefined; wake(x); } };
        if (id === 'new') { seed++; begin(); return undefined; } if (id === 'crash') { doom(x.app[0].off ? 1 : 0); return undefined; } if (id === 'off') { flip(0); return undefined; }
        if (id === 'reader') { if (x.how !== 'log') return { name: 'There is no reader', what: 'The apps write to all four places themselves. Let a reader follow the log first.', acts: [] }; if (x.rd.on) stop(2); return undefined; }
        if (id === 'rd') return { name: 'The reader', what: x.rd.on ? `It is at change ${x.rd.at}. Its note says ${x.rd.note}.` : `It is off. Its note says ${x.rd.note}, and the database keeps everything after that.`, acts: x.rd.on ? [['Crash it for two seconds', () => stop(2)], ['Switch it off', () => stop(undefined)]] : [['Start it', () => stop()]] };
        if (id[0] === 'a') { const a = +id[1]; return { name: `App ${'AB'[a]}`, what: x.how === 'log' ? 'It writes to the database and does nothing else.' : 'It writes to the database, and then it tells search, cache and report.', acts: [['Crash after the next write', () => doom(a)]] }; }
        const f = +id[1], F = x.fol[f], n = F.wait?.length || 0; return { name: PLACE[f], what: F.off ? (x.how === 'log' ? `It is off. ${n} changes wait for it.` : 'It is off. What it misses now is gone for good.') : f === 2 ? 'It adds one for every change that it gets. It cannot see whether it knows the change already.' : 'It keeps the last price that it got for each thing.', acts: [[F.off ? 'Switch it on' : 'Switch it off', () => flip(f)], ...(f === 2 && x.how === 'log' ? [[F.careful ? 'Forget the numbers' : 'Skip what it has seen', () => { F.careful = !F.careful; }]] : [])] };
      },
      tell() {
        const x = st.x, F = x.fol, follow = ['Follow the log', (d) => d.put('how', 'log')], write = ['Let the app write', (d) => d.put('how', 'both')], more = (n, w) => `${n} ${n === 1 ? w : w + 's'}`;
        if (x.how === 'both') { const l = stuck(x); if (!l.length) return { text: `The apps write to all four places. So far all prices are right${x.fol[2].less ? `, but the report has missed ${more(x.fol[2].less, 'change')}` : ''}. Wait a little, or crash one of them.`, acts: [['4 changes / s', (d) => d.put('rate', 4)], follow] }; const [f, i] = l[0], y = x.why[`${f}${i}`]; return { text: `${y === 'crash' ? 'An app crashed too early.' : y === 'off' ? `${PLACE[f]} was off.` : 'An older message came last.'} ${PLACE[f]} says ${F[f].rows[i]} for the ${GOODS[i]}, the database says ${x.base.rows[i]}. Nobody will correct it.`, bad: 1, acts: [follow] }; }
        const wait = x.base.count - x.rd.at, off = [0, 1, 2].find((f) => F[f].off);
        if (x.base.dead) return { text: `${x.base.log.length} changes wait for the reader, and the disk is full. The database takes no more changes.`, bad: 1, acts: x.rd.on ? [['A faster reader', (d) => d.put('speed', 8)]] : [['Start the reader', () => { x.back = undefined; wake(x); }]] };
        if (!x.rd.on) return { text: `The reader is off. The database keeps ${more(x.base.log.length, 'change')} for it, and there is room for ${FULL}.`, bad: x.base.log.length > FULL * .6, acts: [] };
        if (off !== undefined) return { text: `${PLACE[off]} is off, and ${more(F[off].wait?.length || 0, 'change')} wait for it. When it is back, it gets all of them, in the right order.`, acts: [['Switch it on', () => { F[off].off = 0; x.ring('add'); }]] };
        if (wait > 5) return { text: `The reader is ${wait} changes behind, so everybody sees old prices. The log grows, and there is room for ${FULL}.`, bad: wait > FULL * .6, acts: [['A faster reader', (d) => d.put('speed', 8)]] };
        if (F[2].twice) return { text: `After the crash ${more(F[2].twice, 'change')} came twice. All prices are right, but the report counts ${F[2].twice} too many.`, bad: 1, acts: [['Skip what it has seen', () => { F[2].careful = true; F[2].twice = 0; F[2].sum = F[2].last; }], write] };
        const e = x.newest; return { text: F[2].skipped ? `The report has skipped ${more(F[2].skipped, 'change')} that it knew already. All prices are right, and so is the report.` : e && v.rate <= 1 ? `Change ${e.n}: the ${GOODS[e.i]} costs ${e.val} now. The reader finds it in the log, and a moment later everybody has it.` : `${more(x.base.count, 'change')} in one order, and the reader passes them on. A moment later every price is right.`, acts: [['Crash the reader', () => { crash(x); x.back = 2; }], write] };
      },
      meters() { const x = st.x, l = stuck(x).length, F = x.fol[2]; return x.how === 'both' ? [['Wrong prices', l, l > 0], ['Report', `${F.sum} of ${x.base.count}`, !!F.less], ['Crashes', x.crashes]] : [['Wrong prices', l], ['Report', `${F.sum} of ${x.base.count}`, F.twice > 0], ['In the log', `${x.base.log.length} of ${FULL}`, x.base.log.length > FULL * .6], ['Crashes', x.crashes]]; },
      spots: () => spot,

      mission: {
        name: 'Copy first, then follow', say: 'A new search needs all prices, and people go on changing them while it is being filled.', tempt: 'First copy the table, row by row. When the copy is ready, read the log **from now on**. What is old is in the copy, and what is new is in the log. So nothing can be missing.', goal: 'Find a change after which the new search has a wrong price that nobody will correct. The copy runs from second 2 to second 6, and each row takes a second.',
        knobs: [{ kind: 'pick', id: 'row', name: 'What gets a new price', value: 3, options: GOODS.map((g, i) => [i, g]) }, { kind: 'dial', id: 'at', name: 'It changes in second', value: 4, min: 1, max: 7, step: 1 }],
        check(q) { const r = copyTable({ ...q, val: PRICES[q.row] + 5 }), g = GOODS[q.row]; return r.wrong ? { ok: 'broken', said: `The ${g} was already copied when its price changed, and the reader was not there yet. The search says ${r.rows[q.row]}, the database says ${r.base[q.row]}.` } : { ok: 'same', said: r.where === 'copy' ? `The ${g} is copied after the change, so the new price is in the copy.` : 'The copy was ready before the change, so the reader finds it in the log.' }; },
        watch: (q) => `The ${GOODS[q.row]} gets a new price in second ${q.at}. The rows are copied from the left to the right.`,
        hint: 'When is this row copied, and when does somebody start to read the log? Look at the time between the two.',
        why: 'A change can fall between the copy of its row and the end of the copy. So the reader notes its place in the log **before** it copies, and later reads on from there. Some changes then come twice, and that does no harm. Debezium does it in this order.', breaks: { row: 0, at: 4 },
      },
      stand(q) { st.open(empty({ trip: q }), () => {}); st.x.t = 0; }, trial(q, instant) { st.play(empty({ trip: q }), { do: trip(q), secs: 8.4 }, instant); },
      draw(p) { const x = st.x; if (!x) return; spot = []; if (p.mini) tile(p, x); else if (x.kind === 'mix') orders(p, x); else floor(p, x); },
    };
    const clock = (u) => { const m = Math.round((23 + u * 8) * 60 / 10) * 10 % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };

    /* ---------- the drawing ---------- */
    /* the four things of the shop, around their middle, s high */
    function thing(g, i, x, y, s, a = 1) {
      const c = SOFT[i], d = blend(c, INK, .45), box = (u, z, w, h, r, col) => { g.fillStyle = css(col, a); g.beginPath(); g.roundRect(u, z, w, h, r); g.fill(); }; g.save(); g.translate(x, y); g.scale(s, s);
      if (i === 0) { g.fillStyle = css(c, a); g.beginPath(); g.moveTo(-.2, -.48); g.lineTo(.2, -.48); g.lineTo(.42, .04); g.lineTo(-.42, .04); g.closePath(); g.fill(); box(-.04, .04, .08, .36, .02, d); box(-.24, .38, .48, .1, .05, d); }
      if (i === 1) { box(-.34, -.5, .13, .62, .05, c); box(-.34, .04, .68, .14, .05, c); box(-.32, .17, .1, .33, .03, d); box(.22, .17, .1, .33, .03, d); }
      if (i === 2) { box(-.44, -.16, .1, .62, .03, d); box(.08, -.16, .38, .36, .03, d); box(.36, .1, .1, .36, .03, d); box(.19, -.04, .16, .06, .02, c); box(-.54, -.3, 1.08, .15, .04, c); }
      if (i === 3) { box(-.4, -.34, .8, .44, .12, c); box(-.5, -.02, 1, .32, .08, blend(c, INK, .2)); box(-.56, -.14, .18, .46, .08, c); box(.38, -.14, .18, .46, .08, c); box(-.42, .3, .08, .12, .02, d); box(.34, .3, .08, .12, .02, d); } g.restore();
    }
    /* what a card is: a magnifier, a flash, a list with strokes */
    function sign(g, f, x, y, s) { g.save(); g.translate(x, y); g.scale(s, s); g.strokeStyle = g.fillStyle = css(PAPER); g.lineWidth = .16; g.lineCap = 'round'; if (f === 0) { g.beginPath(); g.arc(-.08, -.08, .32, 0, 7); g.moveTo(.18, .18); g.lineTo(.44, .44); g.stroke(); } else if (f === 1) { g.beginPath(); g.moveTo(.1, -.52); g.lineTo(-.3, .08); g.lineTo(-.02, .08); g.lineTo(-.1, .52); g.lineTo(.32, -.12); g.lineTo(.04, -.12); g.closePath(); g.fill(); } else for (const [u, h] of [[-.34, .4], [0, .8], [.34, .6]]) { g.beginPath(); g.moveTo(u, .42); g.lineTo(u, .42 - h); g.stroke(); } g.restore(); }
    const cross = (g, x, y, r) => { g.fillStyle = 'rgba(6,11,17,.9)'; g.beginPath(); g.arc(x, y, r + 2, 0, 7); g.fill(); g.fillStyle = css(CORAL); g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.strokeStyle = css(INK); g.lineWidth = r * .32; g.lineCap = 'round'; for (const s of [1, -1]) { g.beginPath(); g.moveTo(x - r * .4, y - r * .4 * s); g.lineTo(x + r * .4, y + r * .4 * s); g.stroke(); } };

    function floor(p, x) {
      const { w, h, slim: S } = p, L = S ? 66 : 138, R = w - (S ? 5 : 14), sy = S ? 4 : 12, sh = S ? 38 : clamp(h * .22, 90, 104), ty = S ? 69 : sy + sh + 34, th = S ? 26 : 42, ch = S ? Math.min(h - 148, 97) : clamp(h * .31, 128, 150), cy = h - ch - (S ? 4 : 12), at = {}, mid = [], log = x.how === 'log', dead = x.base.dead, bad = stuck(x), isBad = (f, i) => bad.some(([a, b]) => a === f && b === i);

      /* where the applications stand, and their wires. They lie behind everything else */
      x.app.forEach((A, a) => { const ax = S ? 25 : 64, ay = a ? (S ? 95 : ty + 14) : S ? 31 : sy + sh * .5; mid[a] = [ax, ay]; at['a' + a] = [ax + (S ? 13 : 27), ay + (S ? 0 : 4)]; });
      x.app.forEach((A, a) => { const [ax, ay] = at['a' + a], how = { cable: 1, dim: A.off ? .7 : .3 }; p.edge('wd' + a, ax, ay, L, a ? sy + sh * .7 : ay, how); if (!log) [0, 1, 2].forEach((f) => { const q = card(p, x, f, cy, ch, R); p.edge(`w${a}${f}`, ax, ay, q.x + q.w / 2, cy, how); }); });

      /* the database: a shelf with four things and their prices */
      p.plate('shelf', L, sy, R - L, sh, { fill: [20, 32, 45], see: .92, r: S ? 8 : 14, bad: dead ? 1 : 0, warm: 0 }); const x0 = L + (S ? 73 : 122), tw = (R - x0 - (S ? 2 : 6)) / 4, ic = S ? 17 : 44, cwide = S ? 29 : 66, chigh = S ? 24 : 42;
      if (S) p.word('db', L + 7, sy + sh / 2 + 5, 'Database', { size: 14, weight: 700, color: dead ? CORAL : PAPER }); else unit(p, 'db', 'db', L + 60, sy + sh * .5, { name: dead ? 'stopped' : 'Database', z: .78, act: dead ? 0 : .3 + fresh(x, 'no') * .3, off: dead ? 1 : 0, bad: dead ? 1 : 0 });
      at.db = [L + (S ? 34 : 60), sy + sh * .5]; GOODS.forEach((_, i) => { const cx = x0 + (i + .5) * tw, X = cx + (S ? 9 : 26) - cwide / 2 + (S ? 1 : 8), y = sy + (sh - chigh) / 2 - (S ? 1 : 2); at['b' + i] = [X + cwide / 2, y + chigh / 2]; p.raw((g) => thing(g, i, X - (S ? 11 : 32), y + chigh / 2, ic * (1 + .12 * fresh(x, 'b' + i)), dead ? .45 : 1)); p.cell('b' + i, X, y, cwide, chigh, x.tab[i], { size: S ? 15 : 24, tint: HUE[i], heat: fresh(x, 'b' + i), dim: dead ? .7 : 0, thick: S ? 2 : 4 }); });

      /* the applications */
      x.app.forEach((A, a) => { const [ax, ay] = mid[a]; unit(p, 'a' + a, 'app', ax, ay, { name: x.app.length > 1 ? `App ${'AB'[a]}` : 'App', z: S ? .5 : .78, act: A.off ? 0 : .5, off: A.off, bad: A.off || A.doom ? 1 : 0 }); if (x.free) spot.push({ id: 'a' + a, label: `App ${'AB'[a]}`, x: ax - (S ? 24 : 46), y: ay - (S ? 24 : 38), w: S ? 52 : 92, h: S ? 52 : 82 }); });

      /* the log: what is still in it, from the oldest to the newest. Its whole width is the room on the disk */
      if (log) {
        const list = x.base.log, first = list[0]?.n ?? x.base.count + 1, W = R - L - (S ? 6 : 12), cw = Math.min(S ? 40 : 76, W / Math.max(S && x.room === 8 ? 7 : x.room, list.length)), X0 = L + (S ? 3 : 6), pos = (n) => X0 + (n - first) * cw, big = x.room > 8; p.plate('track', L, ty - (S ? 3 : 5), R - L, th + (S ? 7 : 12), { fill: [9, 15, 23], see: .9, r: S ? 7 : 11, bad: dead || x.missed && !x.only ? 1 : 0 });
        p.word('log', R - 2, ty - (S ? 7 : 13), dead ? 'disk full' : big ? 'the log, on the disk' : 'the log', { size: small(p), align: 'right', color: dead ? CORAL : SUB, weight: dead ? 700 : 500 });
        list.forEach((e) => { const k = 'e' + e.n, X = pos(e.n), wide = cw - (cw > 24 ? (S ? 3 : 5) : 1.5), gone = x.only && x.missed && x.fol[0].rows[e.i] !== e.val, val = cw >= (S ? 33 : 26); at[k] = [X + wide / 2, ty + th / 2]; const icon = cw >= (S ? 33 : 60); p.cell(k, X, ty, wide, th, val && !icon ? e.val : '', { size: S ? 14 : 17, tint: HUE[e.i], heat: fresh(x, k), bad: gone ? 1 : 0, dim: !gone && x.eye && e.n <= x.rd.at && cw > 24 ? .35 : 0, thick: cw > 24 ? (S ? 2 : 4) : 0, r: cw > 24 ? 5 : 2, from: { x: at.db[0], y: at.db[1] + 20, w: wide, h: th } });
          if (icon) { p.raw((g) => { const c = p.at(k) || { x: X, y: ty }; thing(g, e.i, c.x + (S ? 9 : 20), c.y + th / 2, S ? (cw > 38 ? 13 : 10.5) : 26); }); p.word(k + 'v', X + wide - (S ? 3 : 9), ty + th / 2 + (S ? 5 : 7), e.val, { size: S ? 14 : 20, weight: 700, align: 'right', color: PAPER }); }
          if (!big && !x.only) p.word(k + 'n', X + wide / 2, ty + th + (S ? 17 : 22), e.n, { size: S ? 14 : 15, align: 'center', color: x.last === e.n && x.eye ? YELLOW : SUB, weight: x.last === e.n ? 700 : 500 }); });
        if (x.limit) { const X = X0 + x.limit * cw; p.raw((g) => { g.strokeStyle = css(YELLOW); g.lineWidth = 2.4; g.setLineDash([5, 4]); g.beginPath(); g.moveTo(X, ty - (S ? 8 : 12)); g.lineTo(X, ty + th + (S ? 8 : 12)); g.stroke(); }); p.word('lim', X + 6, ty + th + (S ? 20 : 26), 'limit', { size: small(p), color: YELLOW, weight: 650 }); }
        const spotX = (n) => (n < first ? X0 + (S ? 2 : -4) : pos(Math.min(n, x.base.count)) + (cw - (S ? 3 : 5)) / 2), low = ty + th + (big || x.only ? (S ? 7 : 11) : S ? 20 : 28);
        if (x.eye) {
          const seen = x.last === x.rd.at, ex = spotX(x.rd.at) + (seen || x.rd.at < first ? 0 : cw / 2), off = !x.rd.on; p.tag('eye', S ? Math.max(ex, L + 11) : ex, low, x.missed && !x.only ? 'lost its place' : off ? (x.sleep ? 'reader is off' : x.free && x.back === undefined ? 'off' : 'crashed') : S && seen && x.seen[x.rd.at] > 1 ? `${x.rd.at} again` : 'reader', { tint: off || x.missed && !x.only ? CORAL : YELLOW }); const c = p.at('eye') || { x: ex, y: low }; at.eye = [c.x, c.y + (S ? 27 : 38)]; if (x.free) spot.push({ id: 'rd', label: 'The reader', x: clamp(ex - 32, 0, w - 64), y: low, w: 64, h: 30 });
          if (!off) who(x).forEach((f) => { const q = card(p, x, f, cy, ch, R); p.edge('w' + f, c.x, c.y + 25, q.x + q.w / 2, cy, { cable: 1, dim: .3, stiff: 900 }); });
          if (!off && seen && list.some((e) => e.n === x.rd.at)) p.raw((g) => { const q = p.at('e' + x.rd.at); if (!q || Math.abs(q.y - ty) > 4) return; g.strokeStyle = css(YELLOW, .95); g.lineWidth = S ? 2 : 3; g.beginPath(); g.roundRect(q.x - 2.5, q.y - 2.5, q.w + 5, q.h + (S ? 7 : 9), 7); g.stroke(); });
        }
        if (x.flag && !(S && x.free)) p.tag('note', spotX(x.rd.note), ty - (S ? 2 : 4), `note: ${x.rd.note}`, { up: 1, tint: blend(BLUE, PAPER, fresh(x, 'note') * .6) });
        if (x.dark) { const X = R - (S ? 26 : 40), y = ty + th + (S ? 28 : 34); p.raw((g) => { g.fillStyle = css([232, 226, 196]); g.beginPath(); g.arc(X, y, S ? 8 : 13, 0, 7); g.fill(); g.fillStyle = '#0B141D'; g.beginPath(); g.arc(X + (S ? 4 : 6), y - (S ? 3 : 4), S ? 7 : 11, 0, 7); g.fill(); }); p.word('time', X - (S ? 14 : 24), y + (S ? 5 : 7), clock(x.hour || 0), { size: S ? 16 : 21, align: 'right', weight: 700, color: PAPER }); }
        if (x.trip) p.word('sec', R - 4, ty + th + (S ? 27 : 38), `second ${Math.min(8, Math.floor(x.t))}`, { size: S ? 15 : 20, align: 'right', weight: 700, color: x.copying ? YELLOW : PAPER });
      }
      if (x.dark && !dead) [0, .5].forEach((d) => { const u = (x.t * 1.9 + d) % 1, [a, b] = at.a0; p.comet((q) => [lerp(a, at.db[0] - (S ? 26 : 44), q), lerp(b, at.db[1], q)], u, BLUE, { r: S ? 6 : 9 }); });
      x.app.forEach((A, a) => { if (A.off) badge(p, 'crashed', mid[a][0], mid[a][1] - (S ? 6 : 0), { back: CORAL }); });

      who(x).forEach((f) => { const q = card(p, x, f, cy, ch, R); place(p, x, f, q, at, isBad); if (!x.only) GOODS.forEach((_, i) => { at[`f${f}${i}`] = [q.x + q.w / 2, cy - (S ? 9 : 10)]; }); if (x.free) spot.push({ id: 'f' + f, label: PLACE[f], x: q.x, y: cy, w: q.w, h: ch }); });
      air(p, { air: x.air.map((q) => (q.u > .84 || q.u < .1 && q.from === 'eye' || q.u > .6 && x.only && q.to[0] === 'f' || S && (q.to === 'db' || q.from === 'eye' || q.from === 'a1' && q.to[1] === '0' && q.u < .62) ? { ...q, label: '' } : q)) }, at, { bend: 0 });
    }
    const card = (p, x, f, y, h, R) => { const a = p.slim ? 4 : 14, gap = p.slim ? 5 : 14; if (x.only) { const w = p.slim ? 230 : 460; return { x: (p.w - w) / 2, y, w, h }; } const w = (R - a - gap * 2) / 3; return { x: a + f * (w + gap), y, w, h }; };

    /* one of the three that have to follow */
    function place(p, x, f, { x: X, y, w, h }, at, isBad) {
      const S = p.slim, F = x.fol[f], pad = S ? 5 : 14, wrong = f < 2 ? F.rows.some((_, i) => isBad(f, i)) : x.point || F.twice > 0 && x.free, top = S ? 21 : 36, wait = F.wait?.length || 0;
      p.plate('c' + f, X, y, w, h, { fill: [17, 28, 40], see: .94, r: S ? 8 : 13, bad: wrong ? 1 : 0, dim: F.off ? 1 : 0 }); if (!S) p.raw((g) => sign(g, f, X + 23, y + 22, 21)); p.word('c' + f + 't', X + (S ? 7 : 42), y + (S ? 15 : 28), x.only ? 'New search' : PLACE[f], { size: S ? 14 : 18, weight: 700, color: F.off ? SUB : PAPER }); if (F.off) p.word('c' + f + 'o', X + w - (S ? 7 : 14), y + (S ? 15 : 28), wait ? (S ? `${wait} wait` : `off, ${wait} wait`) : 'off', { size: small(p), align: 'right', color: CORAL, weight: 650 });
      const y1 = y + top, H = h - top - (S ? 5 : 12);
      if (f === 2) {
        const n = F.sum, big = Math.min(S ? 30 : 56, H * .56), hot = Math.max(fresh(x, 'f2'), x.point ? 1 : 0); [0, 1, 2, 3].forEach((i) => { at['f2' + i] = [X + w * .3, y1 + H * .35]; }); const base = y1 + (H - (S ? 17 : 20)) / 2 + big * .36; p.num('sum', X + pad, base, n, { size: big, color: wrong ? CORAL : blend(PAPER, BLUE, hot * .6), weight: 750 }); p.word('cap', X + pad, y1 + H - (S ? 3 : 6), F.careful ? (S ? 'skips old' : 'skips what it has seen') : S ? 'changes' : 'price changes', { size: small(p), color: SUB, max: w - pad * 2 });
        /* a stroke for every change, in fives, like on paper */
        const nx = X + pad + p.text(count(n), big, 750) + (S ? 9 : 20), rw = X + w - pad - nx, st5 = S ? 5 : 8.5, group = st5 * 4 + (S ? 7 : 15), per = Math.max(1, Math.floor((rw + 8) / group)), rows = n > per * 5 ? 2 : 1, hh = S ? (rows > 1 ? 11 : 20) : rows > 1 ? 19 : 38, room = per * rows * 5, from = Math.max(0, n - room), extra = x.point || F.twice ? F.twice : 0;
        if (n <= room) p.raw((g) => { g.lineCap = 'round'; for (let k = from; k < n; k++) { const j = k - from, G = Math.floor(j / 5), s = j % 5, gx = nx + (G % per) * group, gy = base - big * .72 + Math.floor(G / per) * (hh + (S ? 4 : 6)), c = k >= n - extra && extra ? CORAL : k === n - 1 ? blend(PAPER, BLUE, hot) : PAPER; g.strokeStyle = css(c, .95); g.lineWidth = S ? 1.8 : 3; g.beginPath(); if (s < 4) { g.moveTo(gx + s * st5, gy); g.lineTo(gx + s * st5, gy + hh); } else { g.moveTo(gx - st5 * .6, gy + hh * .8); g.lineTo(gx + st5 * 3.6, gy + hh * .2); } g.stroke(); } });
        else p.word('of', nx, base, `of ${count(x.base.count)}`, { size: S ? 14 : 18, color: SUB, max: rw }); if (fresh(x, 'skip', 1.4) > 0) badge(p, 'known', X + w - (S ? 29 : 44), S ? y + 11 : y1 + 2, { back: BLUE, a: Math.min(1, fresh(x, 'skip', 1.4) * 3) }); return;
      }
      const tw = (w - pad * 2) / 4, cwide = Math.min(tw - (S ? 2 : 6), x.only ? (S ? 40 : 78) : 99), chigh = S ? 23 : Math.min(42, H * .4), ih = H - chigh - (S ? 4 : 8), iz = Math.min(S ? 22 : 46, ih - (S ? 2 : 6), tw - 4);
      F.rows.forEach((val, i) => { const cx = X + pad + (i + .5) * tw, Y = y1 + H - chigh - (S ? 2 : 3), k = `f${f}${i}`, no = isBad(f, i), hot = fresh(x, k); at[k] = [cx, Y + chigh / 2]; p.raw((g) => thing(g, i, cx, y1 + ih / 2, iz * (1 + .14 * hot), val === null ? .3 : F.off ? .45 : 1)); p.cell(k, cx - cwide / 2, Y, cwide, chigh, val ?? '', { size: S ? 14 : 23, tint: HUE[i], heat: hot, bad: no ? 1 : 0, ghost: val === null ? 1 : 0, dim: F.off ? .6 : 0, thick: S ? 2 : 4 }); if (no) p.raw((g) => cross(g, cx + cwide / 2 - (S ? 2 : 3), Y, S ? 5.5 : 9)); });
    }

    /* two applications, four writes: all six orders, one card for each */
    function orders(p, x) {
      const { w, h, slim: S } = p, since = x.t - x.begun, lx = S ? 60 : 96, gap = S ? 4 : 14, cw = (w - lx - (S ? 4 : 14) - gap * 2) / 3, ch = (h - (S ? 8 : 28) - gap) / 2, y0 = S ? 4 : 14, C = { A: [26, 112, 104], B: [104, 82, 168] }, V = { A: 45, B: 50 };
      [0, 1].forEach((r) => ['Database', 'Search'].forEach((t, l) => p.word(`l${r}${l}`, S ? 2 : 14, y0 + r * (ch + gap) + ch * (l ? .7 : .33) + 5, t, { size: S ? 14 : 17, weight: 650, color: PAPER, max: lx - (S ? 4 : 18) })));
      x.all.forEach((m, k) => { const born = clamp((since + .3 - k * .5) / .4); if (born <= 0) return; const r = Math.floor(k / 3), X = lx + (k % 3) * (cw + gap), y = y0 + r * (ch + gap), bad = m.db !== m.se && since > 3.2, ry = S ? 10.5 : Math.min(21, cw / 11), step = (cw - (S ? 6 : 26)) / 4, D = (l) => y + ch * (l ? .7 : .33); p.plate('m' + k, X, y, cw, ch, { fill: [17, 28, 40], see: .94, r: S ? 8 : 13, bad: bad ? 1 : 0, a: born });
        p.raw((g) => { g.strokeStyle = 'rgba(125,137,148,.3)'; g.lineWidth = 1.5; for (const l of [0, 1]) { g.beginPath(); g.moveTo(X + (S ? 5 : 14), D(l)); g.lineTo(X + cw - (S ? 5 : 14), D(l)); g.stroke(); } });
        m.list.forEach((o, j) => { if (since + .3 - k * .5 < .25 + j * .16) return; const l = o[1] === 's' ? 1 : 0, last = m.list.map((q, n) => [q, n]).filter(([q]) => q[1] === o[1]).at(-1)[1] === j; p.disc(`m${k}${j}`, X + (S ? 3 : 13) + (j + .5) * step, D(l), ry, V[o[0]], { size: S ? 14 : 19, tint: C[o[0]], on: 0, bad: bad && last ? 1 : 0, dim: last ? 0 : .5, thick: S ? 1 : 3 }); });
        if (bad) p.raw((g) => cross(g, X + cw - (S ? 7 : 14), y + (S ? 7 : 14), S ? 6 : 11)); });
    }

    /* the tile: prices are bars. They change on top, run through the log, and the three below follow a moment later */
    function tile(p, x) {
      const { w, h } = p, list = x.base.log, first = list[0]?.n ?? x.base.count + 1, cw = (w - 16) / 9, X = (n) => 8 + (n - first) * cw, ty = h * .47, th = 12, at = {}, bars = (k, rows, a, y, bw, bh) => rows.forEach((v2, i) => { const H = 3 + (v2 / 99) * (bh - 3); at[k + i] = [a + (i + .5) * bw, y + bh - H]; p.bar(k + i, a + i * bw + 1, y + bh - H, bw - 2.5, H, { color: blend(HUE[i], SOFT[i], .25 + .75 * fresh(x, k + i)), r: 2 }); });
      p.plate('s', w * .29, 5, w * .42, h * .33, { fill: [20, 32, 45], see: .9, r: 5 }); bars('b', x.tab, w * .29 + 5, 9, (w * .42 - 10) / 4, h * .33 - 8); at.db = [w * .29 + 4, h * .235]; at.a0 = [w * .13, h * .235]; p.edge('wa', w * .13, h * .235, w * .29, h * .235, { cable: 1, dim: .3 }); unit(p, 'a0', 'app', w * .1, h * .235, { z: .44, act: .5 });
      p.bar('tr', 6, ty - 2, w - 12, th + 4, { color: [13, 21, 31], r: 4 }); list.forEach((e) => { at['e' + e.n] = [X(e.n) + cw / 2, ty]; p.cell('e' + e.n, X(e.n), ty, cw - 2, th, '', { tint: HUE[e.i], heat: fresh(x, 'e' + e.n), thick: 0, r: 3, dim: e.n <= x.rd.at ? .5 : 0, from: { x: w * .5, y: h * .3, w: cw - 2, h: th } }); });
      p.disc('eye', x.rd.at < first ? 6 : X(x.rd.at) + cw / 2 - 1, ty + th + 6, 3.4, '', { warm: 1, thick: 0 }); const c = p.at('eye') || { x: 6, y: ty + th + 6 }; at.eye = [c.x, c.y]; p.light(c.x, c.y, 13, YELLOW, .6);
      [0, 1, 2].forEach((f) => { const cx = 8 + f * (w - 16) / 3, W = (w - 16) / 3 - 6, y = h * .7, H = h - y - 6; p.edge('w' + f, c.x, c.y + 3, cx + W / 2 + 2, y, { cable: 1, dim: .3, stiff: 900 }); p.plate('c' + f, cx + 2, y, W, H, { fill: [17, 28, 40], see: .94, r: 5 }); if (f < 2) bars('f' + f, x.fol[f].rows, cx + 7, y + 3, (W - 10) / 4, H - 6); else { const n = x.fol[2].sum % 15; [0, 1, 2, 3].forEach((i) => { at['f2' + i] = [cx + W / 2, y + H / 2]; }); p.raw((g) => { g.strokeStyle = css(blend(PAPER, BLUE, fresh(x, 'f2'))); g.lineWidth = 1.8; g.lineCap = 'round'; for (let k = 0; k <= n; k++) { const G = Math.floor(k / 5), s = k % 5, a = cx + 10 + G * 19; g.beginPath(); if (s < 4) { g.moveTo(a + s * 3.6, y + 7); g.lineTo(a + s * 3.6, y + H - 7); } else { g.moveTo(a - 2, y + H - 9); g.lineTo(a + 13, y + 9); } g.stroke(); } }); } });
      for (const q of x.air) { const a = at[q.from], b = at[q.to]; if (a && b) p.comet((u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u)], q.u, BLUE, { r: 6, tail: .25 }); }
    }
    return scene;
  },
};
