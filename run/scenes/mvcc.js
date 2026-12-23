/* MVCC: every row is a lane of versions, time runs to the right, one column for each commit. A reader is an eye: its light falls through all
   lanes at one moment and meets one version of every row. Below lies the table file, where all of them take up room. The rules are in run/sims/mvcc.js. */
import { createStory, proves, played, air, badge, padlock, small } from '../kit.js';
import { clamp, dice, css, count, INK, PAPER, SUB, YELLOW, BLUE, CORAL, GREY } from '../pen.js';
import { Mvcc } from '../sims/mvcc.js';

const ROWS = ['anna', 'ben', 'cleo', 'dan'], NAMES = { anna: 'Anna', ben: 'Ben', cleo: 'Cleo', dan: 'Dan' }, four = () => Object.fromEntries(ROWS.map((k) => [k, 500]));

/* ---------- what happens ---------- */
/* few: how many commits the picture has room for at least, hide: the row is not there yet, quiet: every payment commits at once */
const world = (rows, o = {}) => ({ db: new Mvcc(rows), rows: Object.keys(rows), eyes: [], pens: [], broom: null, swept: 0, few: 0, hide: 0, quiet: 0, ...o });
const eye = (x, id) => x.eyes.find((e) => e.id === id), pen = (x, xid) => x.pens.find((q) => q.t.xid === xid), dead = (x) => x.db.versions.filter((v) => x.db.dead(v)), stuck = (x) => { const low = x.db.horizon; return dead(x).filter((v) => !x.db.loose(v, low)); }, now = (x, k) => x.db.last(k)?.value;
/* somebody starts to read. Its moment is taken with the first read */
function watch(x, id, name, level = 'moment') { const e = { id, name, t: x.db.begin(level), col: x.db.order.length - 1, got: [], sum: 0, lids: 1, last: null }; x.eyes.push(e); x.db.moment(e.t); x.ring('add'); return e; }
function look(x, id, key, secs = .42) {
  x.send('eye' + id, `${key}@${id}`, '', { secs, bend: 0, then: (x) => {
    const e = eye(x, id); if (!e) return; const v = x.db.read(e.t, key); e.col = e.t.snap.at - 1; e.got.push({ key, col: e.col, id: v.id, at: x.t }); x.ring('step', .3 + ROWS.indexOf(key) * .15);
    x.send(`${key}@${id}`, 'eye' + id, String(v.value), { secs: secs * 1.3, bend: 0, then: (x) => { e.sum += v.value; e.last = v.value; } });
  } });
}
const leave = (x, id) => { const e = eye(x, id); if (e) { x.db.commit(e.t); x.eyes = x.eyes.filter((q) => q !== e); } };
/* a payment: one transaction, one or more changes. list: [[row, plus or minus], …] */
function pay(x, list, { level = 'each', say = '' } = {}) { const q = { t: x.db.begin(level), list, say, waits: '' }; x.db.number(q.t); x.pens.push(q); attempt(x, q); return q; }
function attempt(x, q) { q.waits = ''; for (const [k, d] of q.list) { const r = x.db.write(q.t, k, (v) => v + d); if (r.waits) { q.waits = k; x.ring('no'); return; } if (r.error) { q.fails = k; x.ring('off'); return; } } x.ring('hit'); }
function finish(x, xid) { const q = pen(x, xid); x.db.commit(q.t); x.pens = x.pens.filter((p) => p !== q); x.ring('step', .8, 'bright'); for (const o of x.pens) if (o.waits) attempt(x, o); }
const quick = (x, list) => { const q = pay(x, list); finish(x, q.t.xid); };
/* the broom: goes from left to right and takes what ended before the oldest open moment */
const line = (x) => { const low = x.db.horizon, i = x.db.order.findIndex((n) => n >= low); return i < 0 ? x.db.order.length : i; };
function sweep(x) { const ends = x.db.versions.filter((v) => x.db.loose(v)).map((v) => x.db.order.indexOf(v.to)); x.broom = { at: ends.length ? Math.min(...ends) - .8 : Math.max(0, line(x) - 1.6), goal: line(x), low: ends.length ? Math.min(...ends) - 1 : 1e9, got: 0, run: 1, age: 0 }; x.ring('step', .1, 'soft'); }
function brush(x, dt) {
  const b = x.broom; if (!b) return; b.age += dt; if (!b.run) { if (b.age > 1.1 && !b.stay) x.broom = null; return; } b.at += Math.max(2.6, (b.goal - b.at) * 1.5 + (x.db.order.length - 1) * .22) * dt; const low = x.db.horizon;
  for (const v of x.db.versions) if (x.db.loose(v, low) && x.db.order.indexOf(v.to) <= b.at) { x.db.free(v); b.got++; if (b.got % 2) x.ring('step', .2 + b.got * .04, 'soft'); }
  if (b.at >= b.goal) { b.at = b.goal; b.run = 0; b.age = 0; b.hit = stuck(x).length; x.swept = b.got; x.ring(b.hit ? 'no' : 'hit'); }
}

/* the report of the mission: the newest committed version of each row, without a moment. when: rows read before the payment commits */
const trip = (from, to, when, level) => { const l = [[.1, (x) => watch(x, 'R', 'Report', level)]]; let t = .7; for (let i = 0; i <= 4; i++) { if (i === when) { const at = t; l.push([at, (x) => pay(x, [[from, -100], [to, 100]], { say: 'moves 100' })], [at + .9, (x) => finish(x, 11)]); t += 1.4; } if (i < 4) { l.push([t, (x) => look(x, 'R', ROWS[i])]); t += 1.05; } } return { do: l, secs: t + .8 }; };
const report = (q, level) => played(world(four()), trip(q.from, q.to, q.when, level)).eyes[0].sum;

/* ---------- the story ---------- */
const alone = (o) => world({ anna: 500 }, { few: 2, ...o }), PAID = ['anna', 'cleo', 'ben', 'dan', 'cleo', 'anna', 'dan', 'ben', 'anna', 'dan', 'cleo', 'ben'];
const one = (n) => { const s = createStory(CHAPTERS); s.follow(0, n, true); return s.x; }, second = (level) => { const x = alone(); Object.assign(x, { ring() {} }); const a = pay(x, [['anna', -100]]), b = pay(x, [['anna', -50]], { level }); const waits = b.waits; finish(x, a.t.xid); return { waits, fails: b.fails, x, b }; };
const sleeper = () => { const x = world(four()); Object.assign(x, { ring() {}, send() {}, air: [] }); const e = watch(x, 'S', 'Session'); x.db.read(e.t, 'anna'); PAID.forEach((k) => quick(x, [[k, -10]])); return x; };
const CHAPTERS = [
  { name: 'Nobody waits', hook: 'One reads a row while another one changes it. Who has to wait?', start: () => alone({ hide: 1 }), steps: [
    { t: 'One version', s: 'Anna has 500. Every version of a row carries a number: transaction 10 wrote this one.', do: [[.4, (x) => { x.hide = 0; x.ring('add'); }]], secs: 1.7, is: (x) => now(x, 'anna') === 500 && x.db.versions[0].from === 10 },
    { t: 'A report looks', s: 'A report starts to read. It sees **one moment**: whatever is finished right now.', do: [[.2, (x) => watch(x, 'R', 'Report')], [.9, (x) => look(x, 'R', 'anna')]], is: (x) => eye(x, 'R').last === 500 && eye(x, 'R').t.snap.next === 11 },
    { t: 'A payment comes', key: 1, s: 'Transaction 11 takes 100. It does not touch the old version: it ends it, and writes a new one next to it.', do: [[.4, (x) => pay(x, [['anna', -100]], { say: 'pays 100' })]], secs: 2, is: (x) => x.db.versions.length === 2 && x.db.versions[0].value === 500 && x.db.versions[0].to === 11 && x.db.versions[1].from === 11 },
    { t: 'Read again', key: 1, s: '500, at once. The old version is still there, so a reader never has to wait for a writer.', do: [[.3, (x) => look(x, 'R', 'anna')]], secs: 1.6, is: (x) => eye(x, 'R').last === 500 && x.pens.length === 1 && !x.pens[0].waits,
      ask: { q: 'Transaction 11 is **not finished**. The report reads Anna again. What does it get?', options: [{ t: 'It has to wait for 11', no: 'the old version is still there' }, { t: '400', no: '11 may still take it back' }, '500, at once'], right: () => ({ 400: 1, 500: 2 }[one(3).eyes[0].last] ?? 0) } },
    { t: '11 commits', s: 'Now the 400 is real. Somebody who starts to read at this moment sees it.', do: [[.3, (x) => finish(x, 11)], [1.1, (x) => watch(x, 'N', 'New one')], [1.7, (x) => look(x, 'N', 'anna')]], is: (x) => eye(x, 'N').last === 400 && now(x, 'anna') === 400 },
    { t: 'And the report?', key: 1, s: 'Still 500. At **repeatable read** it keeps its moment to the end. Two readers, two answers, both are right.', do: [[.3, (x) => look(x, 'R', 'anna')]], secs: 1.7, is: (x) => eye(x, 'R').last === 500 && eye(x, 'N').last === 400,
      ask: { q: 'The report, still the same transaction, reads Anna a third time. 11 **has committed**. What does it see?', options: [{ t: '400', no: 'that came after its moment' }, 'Still 500'], right: () => [400, 500].indexOf(one(5).eyes[0].last) } },
  ] },
  { name: 'One moment for all rows', hook: 'A report adds up four accounts. Halfway, somebody moves money.', start: () => world(four(), { few: 2 }), steps: [
    { t: 'Halfway', s: 'Four accounts with 500 each. A report adds them up. It reads Anna and Ben first: 1,000 so far.', do: [[.2, (x) => watch(x, 'R', 'Report')], [.9, (x) => look(x, 'R', 'anna')], [1.9, (x) => look(x, 'R', 'ben')]], is: (x) => eye(x, 'R').sum === 1000 },
    { t: 'Money moves', s: 'Transaction 11 moves 100 from Anna to Dan and commits. Anna has 400 now, Dan has 600.', do: [[.3, (x) => pay(x, [['anna', -100], ['dan', 100]], { say: 'moves 100' })], [1.7, (x) => finish(x, 11)]], secs: 2.8, is: (x) => now(x, 'anna') === 400 && now(x, 'dan') === 600 && !x.pens.length },
    { t: 'The rest of the report', key: 1, s: 'Still 2,000. For Dan it takes the 500 of its own moment, so no money is counted twice.', do: [[.3, (x) => look(x, 'R', 'cleo')], [1.3, (x) => look(x, 'R', 'dan')]], is: (x) => eye(x, 'R').sum === 2000 && eye(x, 'R').last === 500,
      ask: { q: 'The report counted Anna with 500. Dan has **600** by now. What will its total be?', options: [{ t: '1,900', no: 'nothing is missing' }, '2,000', { t: '2,100', no: 'that would count 100 twice' }], right: () => { const s = createStory(CHAPTERS); s.follow(1, 2, true); return [1900, 2000, 2100].indexOf(eye(s.x, 'R').sum); } } },
    { t: 'One moment later', s: 'A second report starts now. It sees 400 and 600, and its total is 2,000 as well.', do: [[.2, (x) => watch(x, 'N', 'Next one')], ...ROWS.map((k, i) => [.8 + i * .55, (x) => look(x, 'N', k, .34)])], is: (x) => eye(x, 'N').sum === 2000 && eye(x, 'N').last === 600 && eye(x, 'R').sum === 2000 },
  ] },
  { name: 'Two writers', hook: 'Readers never wait for writers. What if two want to write the same row?', start: () => alone({ few: 3 }), steps: [
    { t: 'The first one', s: 'Transaction 11 takes 100 from Anna. Its number now stands on the old version: **to 11**.', do: [[.4, (x) => pay(x, [['anna', -100]], { say: 'pays 100' })]], secs: 1.8, is: (x) => x.db.versions[0].to === 11 && x.pens.length === 1 },
    { t: 'The second one', key: 1, bad: 1, s: 'It waits. The version already ends with 11, and 11 is still open. So that number is also a **lock**.', do: [[.4, (x) => pay(x, [['anna', -50]], { say: 'pays 50' })]], secs: 2, is: (x) => pen(x, 12).waits === 'anna' && pen(x, 12).t.waits === 11,
      ask: { q: '12 wants to take 50 from Anna too, and 11 is not finished. What does 12 do?', options: [{ t: 'It adds a version of its own', no: 'then one payment would get lost' }, 'It waits for 11', { t: 'It fails at once', no: '11 may still take its change back' }], right: () => { const r = second('each'); return r.waits ? 1 : r.fails ? 2 : 0; } } },
    { t: '11 is done', s: 'Now 12 goes on. At read committed, the default, it takes the newest version: 400 less 50 is 350.', do: [[.4, (x) => finish(x, 11)], [1.8, (x) => finish(x, 12)]], secs: 2.8, is: (x) => now(x, 'anna') === 350 && !x.pens.length },
    { t: 'The same, but stricter', key: 1, bad: 1, s: 'An error. At **repeatable read** its moment is older than that change, so it has to start again.', do: [[0, (x) => { Object.assign(x, alone({ few: 3 })); pay(x, [['anna', -100]], { say: 'pays 100' }); pay(x, [['anna', -50]], { level: 'moment', say: 'pays 50' }); }], [1.4, (x) => finish(x, 11)]], secs: 3, is: (x) => pen(x, 12).fails === 'anna' && now(x, 'anna') === 400,
      ask: { q: 'Once more, and now 12 runs at **repeatable read**. 11 commits first. What happens to 12?', options: [{ t: 'It takes the 400', no: 'it may only see its own moment' }, { t: 'It takes the 500', no: 'then the first payment would get lost' }, 'It gets an error'], right: () => { const r = second('moment'); return r.fails ? 2 : now(r.x, 'anna') === 400 ? 0 : 1; } } },
  ] },
  { name: 'The old ones pile up', hook: 'Every change leaves an old version behind. Who takes them away?', start: () => world(four(), { quiet: 1 }), steps: [
    { t: 'Eight payments', s: 'Eight payments leave eight dead versions. Nobody can see them any more, but they take up room in the file.', do: PAID.slice(0, 8).map((k, i) => [.3 + i * .36, (x) => quick(x, [[k, -10]])]), is: (x) => dead(x).length === 8 && !dead(x).some((v) => x.db.seen(v)) },
    { t: 'Vacuum', key: 1, s: '**Vacuum** sweeps them out. Their places in the file are free, and new versions can use them.', do: [[.4, sweep]], live: brush, until: (x) => x.broom && !x.broom.run, is: (x) => x.swept === 8 && x.db.file.length === 12 && x.db.versions.length === 4 },
    { t: 'A session falls asleep', bad: 1, s: 'Somebody reads one row at **repeatable read** and goes to lunch, the transaction still open. Twelve more payments come in.', do: [[0, (x) => { x.broom = null; }], [.3, (x) => watch(x, 'S', 'Session')], [.8, (x) => look(x, 'S', 'anna')], [1.9, (x) => { eye(x, 'S').lids = 0; }], ...PAID.map((k, i) => [2.3 + i * .27, (x) => quick(x, [[k, -10]])])], is: (x) => dead(x).length === 12 && !eye(x, 'S').lids && dead(x).filter((v) => x.db.seen(v)).length === 4 },
    { t: 'Vacuum again', key: 1, bad: 1, s: 'None. PostgreSQL only asks: did it end after the **oldest open moment**? Then it has to stay.', do: [[.4, sweep], [.5, (x) => { x.broom.stay = 1; }]], live: brush, until: (x) => x.broom && !x.broom.run, secs: 2, is: (x) => x.swept === 0 && stuck(x).length === 12 && dead(x).filter((v) => !x.db.seen(v)).length === 8,
      ask: { q: 'Twelve dead versions. The sleeper can see four of them, the other eight **nobody**. How many can vacuum take?', options: [{ t: 'All twelve', no: 'the sleeper may still look at four' }, { t: 'The eight', no: 'it does not check them one by one' }, 'None'], right: () => ({ 12: 0, 8: 1, 0: 2 }[sleeper().db.vacuum()]) } },
    { t: 'Wake it up', s: 'The session ends, and vacuum takes all twelve. The file stays as long as it was: 16 places, 4 in use.', do: [[.3, (x) => { eye(x, 'S').lids = 1; x.broom = null; }], [.8, (x) => leave(x, 'S')], [1.2, sweep]], live: brush, until: (x) => x.broom && !x.broom.run, is: (x) => x.swept === 12 && x.db.versions.length === 4 && x.db.file.length === 16 },
  ] },
];
export const story = proves(CHAPTERS);

/* the widest stretch of a bar that no light and no broom goes through: [how wide, its middle] */
function stretch(a, b, marks) { let at = a, best = [0, (a + b) / 2]; for (const [u, v] of [...marks.filter((m) => m[1] > a && m[0] < b).sort((m, n) => m[0] - n[0]), [b, b]]) { if (u - at > best[0]) best = [u - at, (at + u) / 2]; at = Math.max(at, v); } return best; }

/* ---------- the scene ---------- */
const WHEN = ['before the report starts', 'after it read one account', 'after it read two', 'after it read three', 'after it read all four'], PICK = ROWS.map((k) => [k, NAMES[k]]), STOP = 640;
export default {
  id: 'mvcc', rule: 'A change adds a new version of the row. Every transaction sees the versions of its own moment.', made: 'A small table in your browser, with the rules of PostgreSQL',
  create({ ring, mini }) {
    const st = createStory(CHAPTERS, { ring }); let v = {}, spot = [], roll = dice(5);

    /* ---------- it runs for ever: payments, one report after the other, a broom every few seconds ---------- */
    const open = (o) => world(four(), { due: .4, next: .8, tidy: 3, last: null, wrong: 0, ...o });
    const some = () => { const a = Math.floor(roll() * 4), b = (a + 1 + Math.floor(roll() * 3)) % 4, n = 10 * (1 + Math.floor(roll() * 9)); return [[ROWS[a], -n], [ROWS[b], n]]; };
    function run(x, dt) {
      const full = x.db.file.length > STOP; x.full = full; if ((x.due -= dt) <= 0 && !full) { x.due += 1 / v.rate; const q = pay(x, some(), { say: '' }); if (v.rate > 2) finish(x, q.t.xid); else x.pay = { xid: q.t.xid, in: .3 }; } if (x.pay && (x.pay.in -= dt) <= 0) { finish(x, x.pay.xid); x.pay = null; }
      const e = eye(x, 'R'); if (!e) { if ((x.next -= dt) <= 0) { const n = watch(x, 'R', 'Report', v.level); n.from = x.t; n.todo = [...ROWS]; } }
      else { const age = x.t - e.from, stay = v.stay; if (e.todo.length && age > .25 + (4 - e.todo.length) * Math.min(stay, 6) * .22) look(x, 'R', e.todo.shift(), .3); if (e.got.length === 4 && !x.air.some((f) => /R$/.test(f.from))) { if (!e.told) { e.told = 1; x.last = e.sum; if (e.sum !== 2000) x.wrong++; } if (age > stay) { leave(x, 'R'); x.next = .9; } else if (age > 8) e.lids = 0; } }
      if (v.vac === 'on' && !x.broom && (x.tidy -= dt) <= 0) { x.tidy = 3; sweep(x); } brush(x, dt);
    }
    const start = () => { roll = dice(5); st.open(open(), run); };
    if (mini) { v = { rate: 1.6, stay: 3.4, level: 'moment', vac: 'on' }; st.open(world({ anna: 500, ben: 500, cleo: 500, dan: 500 }, { due: .1, next: .2, tidy: 2.4 }), run); for (let i = 0; i < 100; i++) st.tick(1 / 60); }

    const scene = {
      chapters: st.chapters, follow: st.follow, tick: st.tick, get rest() { return st.rest; }, close: 'Readers and writers do not wait for each other. The price is old versions, and they go only when no old moment is open.',
      facts: () => { const x = st.x; return [['Versions in the file', x.db.versions.length], ['Who has to wait', x.pens.filter((q) => q.waits).length || 'nobody']]; },

      lead: 'Payments go on all the time. Leave a report open and watch the file.',
      knobs: [
        { kind: 'dial', id: 'rate', name: 'Payments a second', value: 2, list: [1, 2, 4, 8] }, { kind: 'dial', id: 'stay', name: 'Report open', value: 5, list: [3, 5, 10, 30, 9999], show: (n) => (n > 999 ? 'for ever' : `${n} s`) },
        { kind: 'pick', id: 'level', name: 'The report sees', value: 'moment', options: [['moment', 'one moment'], ['each', 'the newest, each time']] }, { kind: 'pick', id: 'vac', name: 'Vacuum', value: 'on', options: [['on', 'every few seconds'], ['off', 'never']] },
        { kind: 'do', id: 'close', name: 'Close the report', what: 'its moment is over' }, { kind: 'do', id: 'sweep', name: 'Vacuum now', what: 'takes what nobody may need' },
      ],
      free(x) { v = { ...x }; start(); }, set(x, id) { v = { ...x }; if (id === 'level' || id === '*') start(); },
      press(id) {
        const x = st.x; if (id === 'close') { if (eye(x, 'R')) { leave(x, 'R'); x.next = 1.2; } return undefined; } if (id === 'sweep') { sweep(x); return undefined; }
        if (id === 'R') { const e = eye(x, 'R'); if (!e) return undefined; const n = x.db.order.length - 1 - e.col; return { name: 'The report', what: `${v.level === 'each' ? 'It takes the newest version for each read.' : `${n} ${n === 1 ? 'transaction has' : 'transactions have'} committed since its moment, and it sees none of them.`} So far it has added up ${count(e.sum)}.`, acts: [['Close it', () => scene.press('close')]] }; }
        if (ROWS.includes(id)) { quick(x, [[id, -10], [ROWS[(ROWS.indexOf(id) + 1) % 4], 10]]); } return undefined;
      },
      tell() {
        const x = st.x, e = eye(x, 'R'), n = stuck(x).length, sec = e ? Math.floor(x.t - e.from) : 0, off = (x.last ?? 2000) - 2000;
        if (x.full) return { text: `${count(x.db.file.length)} places in the file for four rows. This little table stops here. PostgreSQL would go on.`, bad: 1, acts: [e ? ['Close the report', () => { scene.press('close'); scene.press('sweep'); }] : ['Vacuum now', () => scene.press('sweep')]] };
        if (v.level === 'each' && off) return { text: `The last report said ${count(x.last)}, and there are 2,000. It read some accounts before a payment and some after it.`, bad: 1, acts: [['Give it one moment', (d) => d.put('level', 'moment')]] };
        if (v.vac === 'off') return { text: `Nobody cleans up. Four rows, and already ${count(x.db.file.length)} places in the file.`, bad: x.db.file.length > 60, acts: [['Switch vacuum on', (d) => d.put('vac', 'on')]] };
        if (e && n > 24) return { text: `The report has been open for ${sec} seconds. It only reads, but ${count(n)} dead versions have to stay because of it.`, bad: 1, acts: [['Close the report', () => { scene.press('close'); scene.press('sweep'); }]] };
        if (v.level === 'each') return { text: 'This report takes the newest version for each read. Wait until a payment comes in between.' };
        return { text: e ? `The report sees one moment. Meanwhile ${x.db.order.length - 1 - e.col} ${x.db.order.length - 2 - e.col ? 'payments' : 'payment'} came in, and nobody had to wait.` : `The last report said ${count(x.last ?? 2000)}. Now vacuum can take the old versions.`, acts: v.stay < 999 ? [['Never close it', (d) => d.put('stay', 9999)]] : [] };
      },
      meters() { const x = st.x, n = stuck(x).length; return [['Places in the file', count(x.db.file.length), x.db.file.length > 60], ['Dead, have to stay', count(n), n > 24], ['Last total', count(x.last ?? 2000), (x.last ?? 2000) !== 2000]]; },
      spots: () => spot,

      mission: {
        name: 'Always the newest', say: 'Snapshots sound complicated, so somebody has a simpler rule.', tempt: 'A version counts as soon as its writer has committed. So a report can take the **newest committed** version of each row. It needs no moment of its own.', goal: 'With this payment it is true. Find a payment that makes the total of the report wrong.',
        knobs: [{ kind: 'dial', id: 'when', name: 'The payment commits', value: 2, list: [0, 1, 2, 3, 4], show: (n) => WHEN[n] }, { kind: 'pick', id: 'from', name: '100 goes away from', value: 'anna', options: PICK }, { kind: 'pick', id: 'to', name: 'and comes to', value: 'ben', options: PICK }],
        check(q) {
          if (q.from === q.to) return { ok: 'illegal', said: 'Choose two different accounts.' }; const n = report(q, 'each'), A = NAMES[q.from], B = NAMES[q.to]; if (n === 2000) return { ok: 'same', said: 'The report says 2,000, and that is what there is. It read both accounts on the same side of the payment.' };
          return { ok: 'broken', said: n > 2000 ? `The report says ${count(n)}. It counted the 100 twice: still with ${A}, and already with ${B}.` : `The report says ${count(n)}. The 100 is missing: it was not yet with ${B}, and no longer with ${A}.` };
        },
        watch: (q) => `The report reads from Anna to Dan. 100 goes from ${NAMES[q.from]} to ${NAMES[q.to]}, and that commits ${WHEN[q.when]}.`,
        hint: 'The report must see one half of the payment, but not the other half. It reads Anna first and Dan last.', why: 'Every number was right at some moment, but not at the same one. A snapshot gives all rows one moment. PostgreSQL takes one for each statement, and at repeatable read one for the whole transaction.', breaks: { when: 2, from: 'anna', to: 'dan' },
      },
      stand() { st.open(world(four(), { few: 2 }), () => {}); }, trial(q, instant) { st.play(world(four(), { few: 2 }), trip(q.from, q.to, q.when, 'each'), instant); }, draw,
    };

    /* ---------- the picture ---------- */
    function draw(p) {
      const x = st.x; if (!x) return; const { db } = x, { w, h, slim: S, mini: M } = p, n = x.rows.length, end = db.order.length, s = small(p), at = new Map(db.order.map((k, i) => [k, i])), here = (k, o) => (p.still ? o : p.at(k) || o), later = [];
      const L = M ? 7 : S ? 46 : 78, top = M ? 24 : S ? 57 : 92, foot = M ? 8 : S ? 63 : 116, lane = Math.min((h - top - foot) / n, M ? 30 : S ? 78 : 140), y0 = top + (h - top - foot - lane * n) / 2, Y = (i) => y0 + lane * (i + .5), bh = lane - (M ? 5 : S ? 6 : 13), low = y0 + lane * n;
      /* one column for each commit. Older columns that nobody needs any more leave the picture on the left */
      const few = x.few || (M ? 6 : S ? 3 : 4), P = x.quiet ? (S ? 24 : 30) : M ? 30 : S ? (few < 3 ? 92 : 74) : few < 3 ? 210 : 142, Q = n === 1 && few > 2 && !M ? (S ? 58 : 118) : 0, ends = db.versions.filter((q) => q.to && at.has(q.to)).map((q) => at.get(q.to) - 1), i0 = Math.max(0, Math.min(end - few, x.broom?.run ? x.broom.low : 1e9, ...x.eyes.map((e) => e.col), ...ends)), unit = (w - L - P - Q - (M ? 4 : 10)) / Math.max(few, end - i0);
      p.disc('now', L + (end - i0) * unit, 0, 1, '', { a: 0 }); p.disc('unit', unit, L - i0 * unit, 1, '', { a: 0 }); const U = here('unit', { x: unit, y: L - i0 * unit }), X = (c) => U.y + c * U.x, nowX = here('now', { x: X(end) }).x, mid = (c) => X(c) + Math.min(U.x / 2, M ? 14 : S ? 17 : 34);

      /* the lanes, and what is not true yet */
      if (!M && !x.quiet) p.plate('next', nowX + 4, y0 - (S ? 0 : 4), P - 6, lane * n + (S ? 0 : 8), { dash: 1, see: .3, r: 8, stiff: 210 });
      p.raw((g) => { g.lineWidth = 1; g.strokeStyle = 'rgba(125,137,148,.2)'; for (let i = 0; i < n; i++) { g.beginPath(); g.moveTo(L, Y(i)); g.lineTo(nowX, Y(i)); g.stroke(); } });
      if (!M) x.rows.forEach((k, i) => p.word('n' + k, S ? 4 : 14, Y(i) + s * .36, NAMES[k], { size: S ? 14 : 16, weight: 650, color: PAPER }));

      /* every version: from the commit that made it to the commit that ended it */
      const lit = new Set(x.eyes.flatMap((e) => e.got.filter((q) => x.t - q.at < .9).map((q) => q.id))), hold = db.horizon, thin = [], wide = S ? 9 : 17, sweepX = x.broom ? clamp(X(x.broom.at), L, w) : 0;
      const lights = x.rows.map((key) => [...x.eyes.map((e) => { const g = e.t.level === 'each' && e.got.findLast((q) => q.key === key), c = g ? mid(g.col) : here('e' + e.id, { x: mid(e.t.level === 'each' ? end - 1 : e.col) }).x; return [c - wide, c + wide]; }), ...(x.broom ? [[sweepX - (S ? 8 : 14), sweepX + (S ? 5 : 7)]] : [])]);
      if (!x.hide) for (const q of db.versions) {
        const i = x.rows.indexOf(q.key), a = db.state[q.from], b = at.get(q.to), wait = a === 'open', last = !wait && b === undefined; if (a === 'undone') continue; let from = wait ? nowX + 9 : X(at.get(q.from)) + 2, to = wait ? nowX + P - 11 : last ? nowX - 3 : X(b) - 2; if (!wait) from = Math.max(from, L); const bw = to - from, key = 'v' + q.id, y = Y(i) - bh / 2;
        if (bw < 1.5) continue; const gone = !wait && !last && !(end - i0 > 30 ? false : db.seen(q)), heat = lit.has(q.id) ? 1 : 0; if (bw < (M ? 7 : 12) && !last) { thin.push([from, y, Math.max(1.5, bw), gone]); continue; }
        const big = n === 1, size = M ? 0 : Math.min(big ? (S ? 25 : 44) : S ? 15 : 22, bw * .3), two = !M && bh > (S ? 44 : 38) && bw > (S ? 54 : 104), say = two || (big && !M);
        p.cell(key, from, y, bw, bh, '', { r: M ? 4 : 8, thick: M ? 2 : S ? 3 : 5, dash: wait ? 1 : 0, on: last && !heat ? 1 : 0, heat, dim: gone ? .75 : wait ? .3 : 0, stiff: 210, out: [50, 34], slow: 1 });
        if (M || bw < (S ? 28 : 38)) continue; const c = here(key, { x: from, y, w: bw }), wd = c.w ?? bw, ended = q.to && db.state[q.to] !== 'undone', col = gone ? SUB : last ? YELLOW : PAPER, sub = S && big && ended ? `${q.from} to ${q.to}` : `from ${q.from}${ended ? ` to ${q.to}` : ''}`, fs = Math.max(S ? 14 : 15, size), need = p.text(String(q.value), fs, 750) + 6;
        const [free, cx] = stretch(c.x, c.x + wd, wait ? [] : lights[i]), both = say && bw > (S ? 54 : 104) && free > p.text(sub, s) + 8; later.push(() => { p.word(key + 'v', free > need ? cx : c.x + wd / 2, Y(i) + (both ? (big ? (S ? 1 : 3) : -1) : fs * .36), q.value, { size: fs, weight: 750, align: 'center', color: col }); if (both) p.word(key + 'f', cx, Y(i) + (big ? (S ? 20 : 33) : 17), sub, { size: s, align: 'center', color: ended ? PAPER : SUB }); });
      }
      if (thin.length) p.raw((g) => { for (const [a, y, b, gone] of thin) { g.fillStyle = gone ? 'rgba(96,112,130,.55)' : css(BLUE, .6); g.fillRect(a, y, Math.max(1.2, b - (b > 4 ? 1.5 : 0)), bh); } });

      /* the line between what is true and what may still become true */
      p.raw((g) => { g.strokeStyle = css(YELLOW, .95); g.lineWidth = M ? 1.6 : 2.4; g.beginPath(); g.moveTo(nowX, y0 - (M ? 4 : 8)); g.lineTo(nowX, low + (M ? 4 : 8)); g.stroke(); });
      if (!M) {
        const ay = low + (S ? 13 : 24), r = S ? 10 : 12.5, room = [1, 2, 5, 10, 20, 50, 100, 200, 500].find((k) => k * unit > r * 2 + 4) || 1000; db.order.forEach((k, i) => { if (i < i0 || k % room || X(i) < L - 4 || X(i) > nowX - r - 25) return; p.disc('c' + k, Math.max(L + r - 4, X(i)), ay, k > 99 ? r + 3 : r, k, { size: 13, weight: 700, thick: 2, stiff: 210 }); }); p.tag('nowt', nowX, S ? low + 1 : low + 9, 'now', { warm: 1 });
        if (!S) p.word('axis', 8, ay + 5, 'commits', { size: 14.5, max: L - 14 }); if (!x.quiet) p.word('nextt', Math.max(nowX + 26, nowX + P / 2 - p.text(S ? 'not yet' : 'not committed', s) / 2), low + (S ? 17 : 29), S ? 'not yet' : 'not committed', { size: s });
      }

      /* the eyes: the light of a reader stands at its moment. Without a moment it breaks */
      const where = {}, ey = M ? 11 : S ? 13 : 27, high = M ? 19 : S ? 51 : 74, taken = {};
      for (const e of x.eyes) {
        const free = e.t.level === 'each', c = free ? end - 1 : e.col, k = (taken[c] = (taken[c] || 0) + 1) - 1; p.disc('e' + e.id, mid(c) + k * 14, ey, 1, '', { a: 0, stiff: 260 }); const ex = Math.min(here('e' + e.id, { x: mid(c) }).x, w - 20), path = [[ex, high]], got = x.rows.map((key) => e.got.findLast((q) => q.key === key)), torn = free && new Set(got.filter(Boolean).map((q) => q.col)).size > 1;
        x.rows.forEach((key, i) => { const g = got[i], cx = free && g ? mid(g.col) : ex; path.push([cx, y0 + lane * i + 1], [cx, y0 + lane * (i + 1) - 1]); where[`${key}@${e.id}`] = [free && g && x.t - g.at < .6 ? mid(g.col) : ex, Y(i)]; }); where['eye' + e.id] = [ex, high - (S ? 4 : 2)];
        const a = e.lids ? 1 : .6; p.raw((g) => { g.lineJoin = 'round'; for (const [wd, al] of M ? [[9, .13], [1.6, .9]] : [[S ? 18 : 34, .1], [S ? 9 : 16, .13], [S ? 1.6 : 2.2, .95]]) { g.strokeStyle = css(torn ? CORAL : BLUE, al * a); g.lineWidth = wd; g.beginPath(); path.forEach(([u, q], i) => (i ? g.lineTo(u, q) : g.moveTo(u, q))); g.stroke(); } });
        lids(p, ex, ey, M ? .5 : S ? .62 : 1, e.lids, x.now); if (M) continue; const t = e.id === 'S' ? '' : x.rows.length > 1 && e.got.length ? count(e.sum) : e.last === null ? '' : String(e.last), name = S || !t ? e.name : `${e.name}: ${t}`, size = S ? 14 : 16, half = p.text(name, size, 650) / 2 + 3, tx = clamp(ex, half, w - half);
        p.word('en' + e.id, tx, S ? 34 : 56, name, { size, weight: 650, align: 'center', color: PAPER }); if (S && t) p.word('es' + e.id, clamp(ex, 20, w - 20), 49, t, { size: 14, weight: 700, align: 'center', color: BLUE });
      }
      later.forEach((f) => f());

      /* the writers: a number, and the versions that are not committed yet */
      x.pens.forEach((q, j) => {
        const back = q.waits || q.fails, k = 'w' + q.t.xid, r = M ? 7 : S ? 12.5 : 20, wx = back ? Math.min(nowX + P + Q / 2, w - (S ? 28 : 54)) : nowX + P / 2 + (j && !back ? 10 : 0), wy = M ? 12 : S ? 18 : 29, on = back ? 0 : 1; p.disc(k, wx, wy, r, M ? '' : q.t.xid, { warm: on, bad: back ? 1 : 0, size: S ? 14 : 18, weight: 800, thick: M ? 2 : 3 }); const c = here(k, { x: wx, y: wy }), under = wy + r + (S ? 16 : 22);
        if (on) p.raw((g) => { const to = Math.max(...q.list.map(([key]) => Y(x.rows.indexOf(key)))) - bh / 2; g.strokeStyle = css(YELLOW, .55); g.lineWidth = M ? 1 : 1.8; g.beginPath(); g.moveTo(c.x, M || !q.say ? c.y + r + 3 : under + 7); g.lineTo(c.x, to); g.stroke(); });
        if (M) return; if (q.say) p.word(k + 's', wx, under, q.say, { size: s, weight: 600, align: 'center', color: PAPER, max: back ? Q + 20 : P }); if (!back) return; const y = Y(x.rows.indexOf(back)); p.raw((g) => { g.strokeStyle = css(CORAL, .7); g.setLineDash([5, 5]); g.lineWidth = 1.8; g.beginPath(); g.moveTo(c.x, under + 7); g.lineTo(c.x, y - (S ? 13 : 15)); g.stroke(); g.setLineDash([]); }); badge(p, q.waits ? 'waits' : 'error', wx, y, { back: CORAL });
      });
      if (!M) for (const q of x.pens) if (q.waits) padlock(p, nowX + 4, Y(x.rows.indexOf(q.waits)) - (S ? 2 : 4), 1, { z: S ? 1.2 : 2.2 });

      /* the broom */
      if (x.broom) {
        const b = x.broom, halt = !b.run && b.hit, a = b.run || b.stay ? 1 : clamp(1.6 - b.age * 1.8), u = clamp(X(b.at), L, w) + (halt ? Math.sin(b.age * 46) * Math.max(0, .5 - b.age) * (M ? 5 : 12) : 0), e = M ? 4 : 10, t = b.run ? 'vacuum' : halt ? 'stops here' : `took ${b.got}`;
        p.raw((g) => { g.globalAlpha = a; g.strokeStyle = css(halt ? CORAL : YELLOW); g.lineWidth = M ? 2.4 : S ? 4 : 7; g.beginPath(); g.moveTo(u - e, y0 - (M ? 2 : 5)); g.lineTo(u - e, low + (M ? 2 : 5)); g.stroke(); g.lineWidth = M ? 1 : 2; for (let y = y0; y < low; y += M ? 4 : 7) { g.beginPath(); g.moveTo(u - e, y); g.lineTo(u + Math.sin(y * 1.7 + x.now * 22 * b.run) * 2, y + 2); g.stroke(); } }); if (!M) badge(p, t, u - e + p.text(t, S ? 14 : 14.5, 700) / 2 + (S ? 20 : 34), y0 - (S ? 7 : 13), { back: halt ? CORAL : YELLOW, a });
      }

      /* the table file: every version has a place in it, whether somebody needs it or not */
      if (!M) {
        const f = x.hide ? [] : db.file, fy = h - (S ? 33 : 58), fh = S ? 26 : 40, F = w - L - (S ? 5 : 14), most = Math.max(S ? 7 : 10, f.length), one = Math.min(S ? 48 : 78, F / most), rows = one < (S ? 9 : 14) ? 2 + (f.length > (S ? 160 : 260)) + (f.length > (S ? 330 : 480)) : 1, per = Math.ceil(most / rows), cw = rows > 1 ? F / per : one, ch = fh / rows, woke = x.eyes.some((e) => !e.lids); p.word('file', S ? 4 : 14, fy + fh / 2 + (S ? 5 : -2), S ? 'File' : 'Table', { size: S ? 14 : 15.5, weight: 650, color: PAPER }); if (!S) p.word('file2', 14, fy + fh / 2 + 16, 'file', { size: 15.5, weight: 650, color: PAPER });
        if (rows > 1) p.raw((g) => { f.forEach((q, i) => { g.fillStyle = !q ? 'rgba(60,76,92,.35)' : !db.dead(q) ? css(YELLOW) : q.to >= hold ? css(CORAL, .85) : 'rgba(110,128,146,.8)'; g.fillRect(L + (i % per) * cw, fy + Math.floor(i / per) * ch, Math.max(1, cw - 1), ch - 1.5); }); });
        else for (let i = 0; i < f.length; i++) { const q = f[i], d = q && db.dead(q), hang = d && q.to >= hold; p.cell('f' + i, L + i * cw, fy, cw - (S ? 3 : 5), fh, q && cw > (S ? 30 : 34) ? q.value : '', { size: S ? 14 : 16, weight: 650, r: 4, thick: q ? 3 : 0, dash: !q || db.state[q.from] === 'open' ? 1 : 0, on: q && !d && db.state[q.from] === 'done' ? 1 : 0, bad: hang && woke ? .8 : 0, dim: !q ? .6 : d ? .35 : 0, stiff: 400 }); }
      }
      air(p, x, where, { bend: 0 });

      spot = M ? [] : [...x.rows.map((k, i) => ({ id: k, label: `Take 10 from ${NAMES[k]}`, x: L, y: Y(i) - bh / 2, w: Math.max(30, nowX - L), h: bh })), ...x.eyes.map((e) => ({ id: e.id, label: 'The report', x: clamp((p.at('e' + e.id)?.x || 0) - 22, 0, w - 44), y: 0, w: 44, h: S ? 30 : 46 }))];
    }
    /* an eye. open 1 or 0; it blinks now and then */
    function lids(p, x, y, z, open, t) {
      p.raw((g) => {
        g.translate(x, y); g.scale(z, z); const wink = open ? Math.max(.08, 1 - Math.max(0, 1 - Math.abs((t % 3.7) - 1.85) * 14)) : .02, hgt = 13 * wink; g.lineCap = 'round'; g.beginPath(); g.moveTo(-21, 0); g.quadraticCurveTo(0, -hgt * 1.75, 21, 0); g.quadraticCurveTo(0, hgt * 1.75, -21, 0); g.closePath(); g.fillStyle = open ? css([214, 232, 250]) : '#152230'; g.fill(); g.strokeStyle = css(open ? BLUE : GREY); g.lineWidth = 2.6; g.stroke();
        if (open) { g.save(); g.clip(); g.fillStyle = css([34, 92, 158]); g.beginPath(); g.arc(Math.sin(t * .9) * 2, 0, 7.4, 0, 7); g.fill(); g.fillStyle = css(INK); g.beginPath(); g.arc(Math.sin(t * .9) * 2, 0, 3.4, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.9)'; g.beginPath(); g.arc(Math.sin(t * .9) * 2 + 2.6, -2.6, 1.7, 0, 7); g.fill(); g.restore(); }
        else { g.lineWidth = 2; for (const a of [-12, -4, 4, 12]) { g.beginPath(); g.moveTo(a, 2 + (12 - Math.abs(a)) * .1); g.lineTo(a * 1.15, 8); g.stroke(); } for (let k = 0; k < 2; k++) { const u = (t * .38 + k * .5) % 1; g.globalAlpha = Math.sin(u * Math.PI) * .9; g.fillStyle = css(SUB); g.font = `700 ${(z < .7 ? 21 : 15) + u * 5}px Archivo, system-ui, sans-serif`; g.fillText('z', 24 + u * 15, 7 - u * 14); } }
      });
    }
    return scene;
  },
};
