/* ACID. Two accounts as piles of coins, and on top a roll with all the money: a hole or a coin too many shows at once. Between the accounts
   stands the program, line by line. The four letters below are switches; what is lost without them is worked out by run/sims/acid.js. */
import { createStory, proves, badge, padlock, small } from '../kit.js';
import { clamp, lerp, ease, css, count, YELLOW, BLUE, CORAL, PAPER, SUB, GREY } from '../pen.js';
import { Bank, PAY, pay, two, Day } from '../sims/acid.js';

const GOLD = [204, 160, 84], FADE = [128, 146, 164], LETTERS = ['A', 'C', 'I', 'D'], WORD = { A: ['atomic', 'all or nothing'], C: ['consistent', 'the rules hold'], I: ['isolated', 'as if alone'], D: ['durable', 'done is done'] }, NAME = { anna: 'Anna', ben: 'Ben' };

/* ---------- coins ---------- */
const base = (o = {}) => ({ fly: [], lit: {}, dark: 0, letter: 'A', kind: 'bank', ...o }), bank = (o = {}, x = {}) => base({ b: new Bank(o), ...x });
const coins = (x, a, b, n, o = {}) => { for (let i = 0; i < n; i++) x.fly.push({ a, b, i, u: (o.u || 0) - i * .055, secs: .95, ...o }); };
const shown = (x, row, now) => { let n = now / 10; for (const f of x.fly) if (!f.ghost && !f.fall) { if (f.a === row && f.u < 0) n++; if (f.b === row && !f.hold) n--; } return n; };
const free = (x, j) => { for (const f of x.fly) if (f.hold && f.j === j) f.hold = 0; };
/* the computer stops: what is in the air falls down, what is only a draft is gone */
const halt = (x) => { x.fly = x.fly.filter((f) => !f.ghost); for (const f of x.fly) f.fall = .001; x.sync = null; if (x.job) x.job.dead = 1; x.ring('off'); };
const stop = (x) => { x.gone = x.b.crash(); halt(x); }, wake = (x) => { x.b.wake(); x.job = null; x.lit.anna = x.lit.ben = 1; x.ring('add'); };
function run(x, dt) {
  x.dark = clamp(x.dark + (x.b && !x.b.now ? dt * 6 : -dt * 2.4)); for (const k in x.lit) x.lit[k] = Math.max(0, x.lit[k] - dt * 1.2);
  for (const f of x.fly) { if (f.fall) { f.fall += dt; continue; } const n = f.u + dt / f.secs; f.u = f.hold ? Math.min(.5, n) : n; if (f.u >= 1) { f.over = 1; if (f.i % 5 === 0 && !f.mute) x.ring('step', .4 + (f.i % 10) * .04, 'soft'); } } x.fly = x.fly.filter((f) => !f.over && !(f.fall > 1));
  if (x.sync && (x.sync.u += dt / x.sync.secs) >= 1) { const f = x.sync.then; x.sync = null; f?.(x); } if (x.way !== undefined && x.way < .8) x.way = Math.min(.8, x.way + dt / 5); if (x.rule > 0 && x.rule < 1) x.rule = Math.min(1, x.rule + dt * 1.6);
}
const up = (x) => (x.kind === 'day' ? (x.phase === 'run' ? x.day.air : 0) : !x.b?.now || x.b.A ? 0 : x.fly.filter((f) => f.hold && !f.fall).length * 10);
const quiet = (x) => !x.sync && !x.fly.some((f) => !f.hold || f.fall);

/* ---------- one program, line by line ---------- */
const order = (x, ...a) => { x.job = { id: (x.ids = (x.ids || 0) + 1), p: PAY(...a), i: 0, at: -1 }; };
function go(x) {
  const { b, job: j } = x, { p } = j; if (!b.A && j.i === 0) pay(b, j.id, p, j.i++); const s = p.steps[j.i], r = pay(b, j.id, p, j.i), ghost = b.A ? 1 : 0; j.at = j.i++;
  if (r.no) { j.bad = j.at; x.fly = x.fly.filter((f) => !f.ghost); x.lit.rule = 1; x.ring('no'); return; } if (s === 'begin') { x.ring('step', .3); return; }
  if (s === 'commit') { j.over = 1; x.lit.anna = x.lit.ben = 1; x.ring('hit'); if (b.D && !x.disk) b.flush(); return; }
  x.ring('step', s.by < 0 ? .5 : .7, 'bright'); const n = Math.abs(s.by) / 10; if (s.by < 0) { if (p.steps[1] === s) coins(x, s.row, p.to, n, { hold: 1, ghost, j: j.id }); } else { const more = n - x.fly.filter((f) => f.j === j.id).length; free(x, j.id); if (more > 0) coins(x, 'mid', s.row, more, { u: .5, ghost, j: j.id, odd: p.m > p.n ? 1 : 0 }); }
  if (!b.A) { if (b.D) b.flush(); if (j.i === 3) { pay(b, j.id, p, j.i++); j.over = 1; } }
}
const quick = (x, a, b, n) => { order(x, a, b, n); x.told = 0; }, save = (x, secs, then) => { x.sync = { u: 0, secs, then: (x) => { x.b.flush(); x.lit.disk = 1; x.ring('hit'); then?.(x); } }; };

/* ---------- two programs and one account ---------- */
const pair = (o, x = {}) => base({ kind: 'two', letter: 'I', two: two(o), way: undefined, how: o.way || 'read', clock: -.4, upto: 99, k: 0, bal: 100, paid: [0, 0], said: [[], []], pace: .8, ...x });
function both(x, dt) {
  run(x, dt); x.clock = Math.min(x.upto, x.clock + dt / x.pace); const l = x.two.log; while (x.k < l.length && l[x.k].at <= x.clock) {
    const e = l[x.k++], q = x.said[e.id]; if (q.at(-1)?.what === 'wait') q.pop(); q.push(e); if (e.what === 'commit') { const was = x.bal; x.bal = e.value; x.paid[e.id] = 80; const real = Math.round((was - e.value) / 10); coins(x, 'both', 'pay' + e.id, real); if (real < 8) coins(x, 'mid', 'pay' + e.id, 8 - real, { u: .12, odd: 1 }); x.lit.both = 1; x.lit['pay' + e.id] = 1; x.ring('hit'); } else x.ring(...(e.what === 'wait' || e.what === 'no' || e.what === 'again' ? ['no'] : ['step', e.id ? .65 : .4, e.what === 'read' ? 'bright' : 'soft']));
  }
}
const ran = (x) => (x.k >= x.two.log.length || x.clock >= x.upto) && !x.fly.length;

/* ---------- the story ---------- */
const NONE = { A: 0 }, lines = (...t) => t.map((s) => [s, go]);
/* the same things without a picture, for the answers */
const half = () => { const b = new Bank(NONE), p = PAY('anna', 'ben', 100); pay(b, 1, p, 0); pay(b, 1, p, 1); b.flush(); b.crash(); b.wake(); return b.sum(); }, whole = (o, ...a) => { const b = new Bank(o), p = PAY(...a); for (let i = 0; i < 4; i++) if (pay(b, 1, p, i).no) break; return b; }, pulled = (D) => { const b = whole({ D }, 'anna', 'ben', 100); if (D) b.flush(); b.crash(); b.wake(); return b.now.anna; };
const CHAPTERS = [
  { name: 'A, all or nothing', hook: '100 goes from Anna to Ben. What if the computer stops in the middle?', live: run, start: () => bank(NONE), steps: [
    { t: 'One transfer', s: '100 goes from Anna to Ben. For a database that is two changes: Anna has less, then Ben has more.', do: [[.2, (x) => order(x, 'anna', 'ben', 100)], ...lines(.6, 2.2)], secs: 3.4, until: quiet, is: (x) => x.b.now.anna === 400 && x.b.now.ben === 300 },
    { t: 'The computer stops', key: 1, bad: 1, s: 'Only 600. Anna has paid, but Ben got nothing. **100 is gone**, and nothing in the database says where.', do: [[.2, (x) => order(x, 'anna', 'ben', 100)], [.6, go], [2.3, stop], [3.6, wake]], secs: 4.6, until: quiet, is: (x) => x.b.sum() === half(),
      ask: { q: 'Once more 100. This time the computer stops **between the two changes**. How much of the 700 is there afterwards?', options: [{ t: '700', no: 'the second change never came' }, '600', { t: '800', no: 'for that, Ben would have to go first' }], right: () => [700, 600, 800].indexOf(half()) } },
    { t: 'Put them together', s: 'A **transaction** puts both changes together. Until the commit, they are only a draft that nobody else can see.', do: [[.05, (x) => { Object.assign(x, bank()); order(x, 'anna', 'ben', 100); }], ...lines(.6, 1.4, 2.6)], secs: 4, until: quiet, is: (x) => x.b.now.anna === 500 && x.b.open.size === 1 && x.b.see(x.job.id, 'ben') === 300 },
    { t: 'The same crash', key: 1, s: 'The draft is gone, and nothing has happened: 500 and 200. All or nothing, that is **atomic**, the A in ACID.', do: [[.4, stop], [1.7, wake]], secs: 2.8, until: quiet, is: (x) => x.b.now.anna === 500 && x.b.now.ben === 200 },
    { t: 'Commit', s: 'With the commit, both changes count at the same moment. Whoever looks from now on sees 400 and 300.', do: [[.1, (x) => order(x, 'anna', 'ben', 100)], ...lines(.4, .9, 1.7, 3)], secs: 4, until: quiet, is: (x) => x.b.now.anna === 400 && x.b.now.ben === 300 && !x.b.open.size },
  ] },
  { name: 'C, the rules hold', hook: 'Can a database know that something is wrong with the money?', live: run, start: () => bank({}, { letter: 'C' }), steps: [
    { t: 'A rule', s: 'The bank has given the database a rule: **no account below 0**. It is checked at every change.', do: [[.3, (x) => { x.rule = .01; x.ring('add'); }], [1.2, (x) => { x.lit.rule = 1; }]], secs: 2.2, is: (x) => x.b.C && x.rule === 1 },
    { t: 'Too much', key: 1, s: '200, as before. The second change breaks the rule, so the database takes back **both**.', do: [[.1, (x) => order(x, 'anna', 'ben', 600, 600, 'give')], ...lines(.5, 1.1, 5.2)], secs: 6.4, until: quiet, is: (x) => x.b.now.ben === 200 && x.b.now.anna === 500 && x.job.bad === 2,
      ask: { q: 'Anna has 500 and sends 600. This program gives Ben the money first, then it takes it from Anna. What does Ben have at the end?', options: ['200', { t: '800', no: 'his part cannot stay alone' }, { t: '700', no: 'a database does not change the sum' }], right: () => [200, 800, 700].indexOf(whole({}, 'anna', 'ben', 600, 600, 'give').now.ben) } },
    { t: 'A mistake in the program', key: 1, bad: 1, s: 'It saves both. No account is below 0, and nobody has told it that money cannot appear. Now there are 710.', do: [[.1, (x) => order(x, 'anna', 'ben', 100, 110)], ...lines(.5, 1.1, 2.3, 3.7)], secs: 4.8, until: quiet, is: (x) => x.b.sum() === 710,
      ask: { q: 'A program has a mistake: it takes 100 from Anna and gives Ben **110**, all in one transaction. What does the database do?', options: [{ t: 'It stops the transfer', no: 'which of its rules is broken?' }, 'It saves both', { t: 'It makes 100 of the 110', no: 'a database does not guess' }], right: () => { const b = whole({}, 'anna', 'ben', 100, 110); return b.sum() === 700 ? (b.now.ben === 200 ? 0 : 2) : 1; } } },
    { t: 'Who knows which rule', s: '**Consistent** means: the rules hold. The database keeps the ones it knows. The others are the job of the program.', do: [[.2, (x) => { x.job = null; x.know = 1; x.lit.rule = 1; }]], secs: 2.4, is: (x) => x.know && x.b.sum() !== x.b.start },
    { t: 'Another C', key: 1, s: 'In the **CAP theorem**, C means that every copy shows the newest number. This copy is late, yet no rule is broken.', do: [[.05, (x) => { const b = new Bank(); Object.assign(x, { b, copy: { ...b.now }, know: 0, kind: 'copy', fly: [], rule: 1 }); }], [.5, (x) => { const p = PAY('anna', 'ben', 100); for (let i = 0; i < 4; i++) pay(x.b, 1, p, i); coins(x, 'anna', 'ben', 10); x.ring('hit'); }], [1.4, (x) => { x.way = .001; }]], secs: 5, until: quiet, is: (x) => x.b.sum() === 700 && x.copy.anna + x.copy.ben === 700 && x.copy.anna !== x.b.now.anna },
  ] },
  { name: 'I, as if alone', hook: 'Two people, one account, the same moment. Each program checks the balance first.', live: both, start: () => pair({}, { upto: 1.2 }), steps: [
    { t: 'Both look first', s: 'Anna and Ben share an account with 100. Both want 80 right now, and both programs read the balance first.', secs: 2.4, until: ran, is: (x) => x.said.every((q) => q.length === 2 && q[0].value === 100) },
    { t: 'Both go on', key: 1, bad: 1, s: '160 in all, and 20 are left. Both programs had read the same 100, so each one writes 20. **80 came from nowhere.**', do: [[0, (x) => { x.upto = 99; }]], secs: 3.4, until: ran, is: (x) => x.bal === 20 && x.paid[0] + x.paid[1] === 160 && two().sum === 180,
      ask: { q: 'Each program has read 100. Now each one writes 100 less 80, and pays 80. What do the two get, and what is left?', options: [{ t: '80 in all, 20 left', no: 'Ben\'s program does not know about Anna' }, '160 in all, 20 left', { t: '160 in all, 60 below 0', no: 'each program writes the same number' }], right: () => { const r = two(), n = r.paid[0] + r.paid[1]; return n === 80 ? 0 : r.left === 20 ? 1 : 2; } } },
    { t: 'As if alone', key: 1, s: '**Isolated** means: as if one came after the other. Here Ben gets an error, starts again, reads 20 and gets nothing.', do: [[.05, (x) => { Object.assign(x, pair({ way: 'serial' }, { pace: .75 })); }]], secs: 5, until: ran, is: (x) => x.bal === 20 && x.paid[0] === 80 && x.paid[1] === 0 },
    { t: 'You have to ask for it', s: 'In PostgreSQL the first version is the default: **read committed**. More isolation costs waiting, or a second try.', do: [[.05, (x) => { Object.assign(x, pair({}, { pace: .42 })); }]], secs: 4, until: ran, is: (x) => x.paid[0] + x.paid[1] === 160 },
  ] },
  { name: 'D, done is done', hook: 'The database says "done". What is that worth when the power goes off?', live: run, start: () => bank({ D: 0 }, { letter: 'D', disk: 1 }), steps: [
    { t: 'A quick "done"', s: 'After the commit, Anna reads "done". The new numbers are in memory. The disk will get them a little later.', do: [[.1, (x) => quick(x, 'anna', 'ben', 100)], ...lines(.3, .7, 1.4, 2.4), [2.6, (x) => { x.told = 1; x.ring('win'); }]], secs: 3.4, until: quiet, is: (x) => x.told && x.b.now.anna === 400 && x.b.disk.anna === 500 },
    { t: 'The power goes off', key: 1, bad: 1, s: '500, as before. She has read "done" for a transfer that never was. After a power cut, only the disk counts.', do: [[.4, stop], [1.8, (x) => { wake(x); x.told = 2; }]], secs: 3, until: quiet, is: (x) => x.b.now.anna === 500 && x.gone.length === 1,
      ask: { q: 'Right now the power goes off. How much does Anna have after the restart?', options: ['500', { t: '400', no: 'that number was only in memory' }, { t: '0', no: 'the disk still has the old numbers' }], right: () => [500, 400, 0].indexOf(pulled(0)) } },
    { t: 'First the disk, then "done"', key: 1, s: '**Durable** means: the database says "done" when the disk has it. Now the power may go off, and the transfer is there.', do: [[.05, (x) => { Object.assign(x, bank({}, { letter: 'D', disk: 1, told: 0 })); quick(x, 'anna', 'ben', 100); }], ...lines(.4, .8, 1.5, 2.5), [2.6, (x) => save(x, 1, (x) => { x.told = 1; })], [4.5, stop], [5.8, wake]], secs: 7, until: quiet, is: (x) => x.b.now.anna === 400 && x.gone.length === 0 && pulled(1) === 400 },
    { t: 'If the disk breaks', s: 'A disk can break too. If that matters, the commit can also wait for a **second server**. Then two places have it.', do: [[.1, (x) => { quick(x, 'anna', 'ben', 100); x.second = 1; }], ...lines(.4, .8, 1.5, 2.4), [2.5, (x) => save(x, .8, (x) => { x.sync = { u: 0, secs: 1.1, far: 1, then: (x) => { x.second = 2; x.lit.second = 1; x.told = 1; x.ring('win'); } }; })]], secs: 5.4, until: quiet, is: (x) => x.second === 2 && x.b.disk.anna === 300 },
  ] },
];
export const story = proves(CHAPTERS);

/* ---------- break it: a busy bank ---------- */
const ALL = { A: 1, C: 1, I: 1, D: 1 };
const open = (v, on, seed = 5) => { const day = new Day({ ...on, many: v.many, most: v.most, seed }); return base({ kind: 'day', day, b: day.b, on: { ...on }, letter: '', after: 0, phase: 'run', every: v.every, till: v.every }); };
function busy(x, dt) {
  const d = x.day; run(x, dt); if (x.phase === 'dark') { if ((x.wait -= dt) <= 0) { d.wake(); x.phase = 'run'; x.after = 9; x.lit.anna = x.lit.ben = 1; x.till = x.every; x.ring('add'); } return; }
  d.step(dt); d.low(); if (x.after > 0) x.after -= dt; for (const e of d.news) {
    const { p, id } = e.j, n = p.n / 10; if (e.what === 'write' && !d.o.A) { if (e.n < 0) coins(x, p.from, p.to, n, { hold: 1, j: id, mute: 1 }); else { free(x, id); x.lit[p.to] = .7; } x.ring('step', e.n < 0 ? .4 : .6, 'soft'); }
    if (e.what === 'done') { if (d.o.A) coins(x, p.from, p.to, n, { mute: 1, secs: .8 }); x.lit[p.from] = x.lit[p.to] = .6; x.ring('step', .8); } if (e.what === 'no') x.ring('no'); if (e.what === 'again') x.ring('step', .15, 'soft');
  } const c = d.cost; if (c.I !== x.was) { if (x.was !== undefined && c.I) { x.lit.I = 1; x.ring('no'); } x.was = c.I; } if (x.every && (x.till -= dt) <= 0) cut(x);
}
const cut = (x) => { if (x.phase !== 'run') return; const d = x.day; x.under = d.jobs.filter((j) => j.state !== 'over' && j.i > 0).length; d.crash(); halt(x); x.phase = 'dark'; x.wait = 1.1; };
const loss = (x, L) => { const c = x.day.cost, n = x.day.b.late.length; return L === 'A' ? (c.A ? [-c.A, 'lost'] : null) : L === 'C' ? (c.C ? [-c.C, 'below 0'] : null) : L === 'I' ? (c.I ? [Math.abs(c.I), c.I > 0 ? 'too much' : 'lost'] : null) : c.D ? [c.D, 'gone'] : null; };

/* ---------- the scene ---------- */
export default {
  id: 'acid', rule: 'Four promises about your data. Each one stops another kind of loss.', made: 'A small bank with real rules, in slow motion',
  create({ ring, mini }) {
    const st = createStory(CHAPTERS, { ring }); let v = {}, on = { ...ALL }, spot = [], seed = 5; const start = () => st.open(open(v, on, seed), busy), flip = (L) => { on = { ...on, [L]: on[L] ? 0 : 1 }; ring('step', on[L] ? .8 : .3); start(); st.x.lit[L] = 1; };
    if (mini) { v = { many: 3, most: 90, every: 4.6 }; on = { ...ALL, A: 0 }; seed = 9; start(); for (let i = 0; i < 50; i++) st.tick(1 / 60); }
    const scene = {
      chapters: st.chapters, follow: st.follow, tick(dt) { st.tick(dt); if (mini && st.x.b.now && st.x.b.sum() + st.x.day.air < 480) { seed++; start(); } }, get rest() { return st.rest; }, close: 'Four promises, and each of them can be switched off. Now you know what gets lost without it.',
      facts() { const x = st.x; if (x.kind === 'two') return [['Paid', x.paid[0] + x.paid[1]], ['Left', x.bal]]; const s = x.b.now ? x.b.sum() + up(x) : '?'; return x.kind === 'day' ? [['All the money', s], ['Transfers', x.day.count]] : [['All the money', s], ['Anna', x.b.now ? x.b.now.anna : '?']]; },

      lead: 'The bank is open. Press a letter in the picture to switch it off, then crash the computer. What is lost?',
      knobs: [
        { kind: 'dial', id: 'many', name: 'At once', value: 4, min: 1, max: 8, step: 1 },
        { kind: 'dial', id: 'most', name: 'Largest sum', value: 200, list: [40, 120, 200, 300] },
        { kind: 'dial', id: 'every', name: 'Crash', value: 0, list: [0, 12, 6, 3], show: (n) => (n ? `every ${n} s` : 'by hand') },
        { kind: 'do', id: 'crash', name: 'Crash the computer', what: 'now, whatever is going on', head: 'Break it' },
      ],
      free(q) { v = { ...q }; on = { ...ALL }; start(); },
      set(q, id) { v = { ...q }; if (id === 'every' && st.x.kind === 'day') { st.x.every = st.x.till = v.every; if (v.every) st.x.till = Math.min(1, v.every); return; } start(); },
      press(id) { if (id === 'crash') cut(st.x); else if (on[id] !== undefined) flip(id); return undefined; },
      tell() {
        const x = st.x, d = x.day, c = d.cost, off = LETTERS.filter((L) => !on[L]), crash = ['Crash it', () => cut(x)], back = (L) => [`Switch ${L} on`, () => flip(L)], sum = x.b.now ? x.b.sum() : 0;
        if (x.phase === 'dark') return { text: 'The computer has stopped. Only what the disk has is left.', bad: 1 };
        if (x.after > 0) { if (d.half) return { text: `${d.half === 1 ? 'One transfer was' : `${d.half} transfers were`} half done. The money had left one account and never got to the other.`, bad: 1, acts: [back('A'), crash] }; if (d.gone?.length) return { text: `${d.gone.length === 1 ? 'One transfer is' : `${d.gone.length} transfers are`} gone, although the people had read "done". The disk did not have them yet.`, bad: 1, acts: [back('D'), crash] }; if (!off.length) return { text: `A crash with ${x.under} ${x.under === 1 ? 'transfer' : 'transfers'} under way, and nothing is lost: ${sum}. They had only been drafts.`, acts: [['Switch A off', () => flip('A')], crash] }; if (off.length === 1 && 'AD'.includes(off[0])) return { text: off[0] === 'A' ? 'Lucky: no transfer was half done at that moment. Try again while coins hang in the air.' : 'Lucky: the disk already had everything. Try again while the D counts something.', acts: [crash, back(off[0])] }; }
        if (!on.C && c.C) return { text: `Somebody was ${-c.C} below 0. Nobody checks the rule, so a transfer can take more than there is.`, bad: 1, acts: [back('C'), crash] };
        if (!on.I && c.I) return { text: `Two programs had read the same number, and one wrote over the other. There are ${sum + d.air} now, not 700.`, bad: 1, acts: [back('I'), crash] };
        if (!on.A && c.A) return { text: `${-c.A} is lost for good. No program knows that these transfers were ever half done.`, bad: 1, acts: [back('A'), crash] };
        if (off.length) return { text: { A: 'A is off: every change counts at once. Wait until coins hang in the air, then crash it.', C: 'C is off: nobody checks for 0. Sooner or later somebody sends more than there is.', I: 'I is off: two programs can read the same number before one of them writes. Watch the roll.', D: 'D is off: people read "done" before the disk has it. The D counts what is not saved yet. Crash it then.' }[off[0]], acts: off[0] === 'C' && v.most < 300 ? [['Send up to 300', (q) => q.put('most', 300)], back('C')] : [crash, back(off[0])] };
        return { text: `All four are on. ${v.many} at once, ${d.count} done so far, and the total is ${sum}. Switch off a letter, or crash it.`, acts: [crash, ['Switch I off', () => flip('I')]] };
      },
      meters() { const x = st.x, c = x.day.cost, s = x.b.now ? x.b.sum() + x.day.air : x.b.sum(x.b.disk); return [['All the money', count(s), s !== 700], ['Lowest account', x.day.low(), c.C < 0], ['Done, but gone', c.D, c.D > 0]]; },
      spots: () => spot,

      mission: {
        name: 'I check it in my code', say: 'Two people share an account with 100, and each wants 80. The program is careful and reads the balance first.', tempt: '**I check the balance in my code**, and all of it is inside a transaction. So nobody can get more than there is.', goal: 'Find a start for Ben where the bank pays too much. Then repair the program.',
        knobs: [{ kind: 'pick', id: 'gap', name: 'Ben begins so many steps after Anna', value: 4, options: [[0, '0'], [1, '1'], [2, '2'], [3, '3'], [4, '4']] }, { kind: 'pick', id: 'way', name: 'The program', value: 'read', options: [['read', 'reads, then writes'], ['lock', 'locks the row to read it'], ['one', 'one statement for all'], ['serial', 'asks for serializable']] }],
        check(q) { const r = two(q), n = r.paid[0] + r.paid[1]; if (r.sum !== r.have) return { ok: 'broken', said: `The bank has paid ${n} from an account with ${r.have}, and ${r.left} are still in it. Ben's program read 100 before Anna's commit.` }; return { ok: 'same', said: q.way === 'read' ? `${n} paid, ${r.left} left. Ben's program began late enough: it read 20.` : `${n} paid, ${r.left} left. ${{ lock: 'Ben had to wait for the row, and then he read 20.', one: 'The check and the change are one step, so nobody fits in between.', serial: q.gap < 3 ? 'Ben got an error, started again and read 20.' : 'Ben began late enough: he read 20.' }[q.way]}` }; },
        watch: (q) => `Anna begins, and Ben ${q.gap ? `begins ${q.gap} ${q.gap === 1 ? 'step' : 'steps'} later` : 'begins at the same time'}. Both want 80 from the same 100.`,
        hint: 'Anna\'s program needs four steps until its commit. What does Ben read before that?', why: 'At read committed, a transaction does not keep others from reading the same number. Three things help: lock the row while you read it (SELECT FOR UPDATE), check and change in one statement, or ask for serializable and start again after an error.', breaks: { gap: 1, way: 'read' },
      },
      stand(q) { st.open(pair({ gap: q.gap, way: q.way }, { upto: -.3, gap: q.gap }), both); },
      trial(q, instant) { st.play(pair({ gap: q.gap, way: q.way }, { gap: q.gap, pace: .85 }), { live: both, do: [], secs: 1.5, until: ran }, instant); },
      draw,
    };

    /* ---------- the picture ---------- */
    function places(p, x) {
      const { w, h, slim: S, mini: M } = p, lh = M ? 0 : S ? 42 : 56, ly = h - lh - (M ? 4 : S ? 5 : 12), low = x.disk ? (S ? 42 : 66) : 0, bh = M ? 0 : S ? 24 : 36, r = M ? 5.4 : S ? 10 : clamp(w * .0262, 20, 28), t = M ? 4.4 : S ? (x.disk ? 6 : 7) : x.disk ? 12 : clamp(h * .031, 11, 14), floor = ly - bh - low - (M ? 3 : S ? 6 : 12), span = 10 * r + 4 * (M ? 1 : S ? 1 : 3), side = M ? 38 : S ? 6 : 30, cx = { anna: side + span / 2, ben: w - side - span / 2 };
      if (x.kind === 'copy') { const q = S ? .6 : .62; Object.assign(cx, { anna: w * (S ? .13 : .125), ben: w * (S ? .345 : .335), anna2: w * (S ? .655 : .665), ben2: w * (S ? .87 : .875) }); return { lh, ly, low, bh, r: r * q, t: t * .8, floor, span: 10 * r * q + (S ? 4 : 8), cx, top: S ? 42 : 60, mid: w / 2 }; }
      if (x.kind === 'two') { const c = S ? 56 : 128; Object.assign(cx, { both: w / 2, pay0: S ? c + 3 : c + 16, pay1: w - (S ? c + 3 : c + 16) }); return { lh, ly, low, bh, r, t, floor, span, cx, high: { both: S ? 106 : Math.round(floor * .62) }, top: S ? 42 : 60, mid: w / 2 }; } return { lh, ly, low, bh, r, t, floor, span, cx, top: M ? 18 : S ? 42 : 60, mid: w / 2 };
    }
    const seat = (G, row, j) => { const k = Math.max(0, j), l = Math.floor(k / 5), c = k % 5; return [G.cx[row] + (c - 2) * (G.span / 5), (G.high?.[row] ?? G.floor) - l * G.t]; };
    /* one coin: an edge and a face. Hollow ones are drafts */
    function coin(g, a, b, r, t, c, o = {}) {
      const e = r * .36; g.globalAlpha = o.a ?? 1; if (o.hollow) { g.strokeStyle = css(c, .95); g.lineWidth = Math.max(1, r * .09); g.setLineDash([r * .32, r * .2]); g.beginPath(); g.ellipse(a, b - e - t, r * .93, e * .93, 0, 0, 7); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; return; }
      g.fillStyle = css(c.map((q) => q * .66)); g.beginPath(); g.ellipse(a, b - e, r, e, 0, 0, Math.PI); g.lineTo(a - r, b - e - t); g.lineTo(a + r, b - e - t); g.closePath(); g.fill(); g.strokeStyle = css(c.map((q) => q * .3)); g.lineWidth = Math.max(.8, t * .13); g.beginPath(); g.ellipse(a, b - e, r, e, 0, .06, Math.PI - .06); g.stroke(); g.fillStyle = css(c); g.beginPath(); g.ellipse(a, b - e - t, r, e, 0, 0, 7); g.fill(); if (r > 7) { g.strokeStyle = css(c.map((q) => q * .72)); g.lineWidth = r * .1; g.beginPath(); g.ellipse(a, b - e - t, r * .64, e * .62, 0, 0, 7); g.stroke(); } g.globalAlpha = 1;
    }
    /* a pile: so many coins, the top ones on their way out, hollow ones that are only a draft */
    function pile(p, G, row, n, o = {}) { p.raw((g) => { const m = Math.max(0, Math.round(n)), leave = o.leave || 0; for (let j = 0; j < m; j++) { const [a, b] = seat(G, row, j); coin(g, a, b, G.r, G.t, o.odd && j >= m - o.odd ? CORAL : j >= m - leave ? FADE : GOLD, { a: j >= m - leave ? .5 : 1 }); } for (let j = m; j < m + (o.ghost || 0); j++) { const [a, b] = seat(G, row, j); coin(g, a, b, G.r, G.t, BLUE, { hollow: 1 }); } for (let j = 0; j < (o.below || 0); j++) { const [a, b] = seat(G, row, j); coin(g, a, b, G.r, G.t, CORAL, { hollow: 1 }); } }); }
    function plate(p, x, G, row, name, value, o = {}) { const a = G.cx[row] - G.span / 2 - (p.slim ? 1 : 6), b = (G.high?.[row] ?? G.floor) + (p.slim ? 3 : 5), c = G.span + (p.slim ? 2 : 12), S = p.slim, z = small(p), tight = c < (S ? 78 : 118); p.plate('b' + row, a, b, c, G.bh, { see: .85, fill: [20, 38, 58], r: S ? 5 : 8, warm: x.lit[row] || 0, bad: o.bad ? 1 : 0 }); if (tight) { p.word('v' + row, a + c / 2, b + G.bh / 2 + 6, String(value), { size: S ? 16 : 20, weight: 740, align: 'center', color: o.bad ? CORAL : PAPER }); return; } p.word('n' + row, a + (S ? 7 : 13), b + G.bh / 2 + z * .36, name, { size: z }); p.word('v' + row, a + c - (S ? 7 : 13), b + G.bh / 2 + (S ? 6 : 8), String(value), { size: S ? 17 : 23, weight: 740, align: 'right', color: o.bad ? CORAL : PAPER }); }
    const path = (G, f, x) => { if (x.kind === 'two') { const A = seat(G, 'both', f.a === 'both' ? f.top ?? 5 : 4), B = seat(G, f.b, f.i), q = ease(clamp(f.u)); return [lerp(A[0], B[0], q), lerp(A[1], B[1], Math.sin(q * Math.PI / 2)) - Math.sin(q * Math.PI) * G.r * .4]; } const spotOf = (r, j) => (r === 'mid' ? [G.mid, G.top + G.r * 3] : seat(G, r, j)), A = spotOf(f.a, f.top ?? 20), B = spotOf(f.b, f.to ?? 20), peak = Math.min(A[1], B[1], G.top + G.r * 5) - G.r * .6, u = clamp(f.u), over = [G.mid + ((f.i % 5) - 2) * G.r * 1.5, Math.max(G.top + G.r * 1.4, peak) - Math.floor(f.i / 5) * G.t * 1.25 + (f.lane || 0)]; if (u < .5) { const q = ease(u * 2); return [lerp(A[0], over[0], q), lerp(A[1], over[1], Math.sin(q * Math.PI / 2))]; } const q = ease(u * 2 - 1); return [lerp(over[0], B[0], q), lerp(over[1], B[1], 1 - Math.cos(q * Math.PI / 2))]; };
    /* everything in one long roll: a hole, or some too many */
    function roll(p, x, G, { have, all, air = 0, dark = 0, name = 'All the money' }) {
      const { w, slim: S, mini: M } = p, z = small(p), x0 = M ? 8 : S ? 6 : 126, y = M ? 7 : S ? 22 : 22, hh = M ? 7 : S ? 12 : 20, max = w - x0 - (M ? 8 : S ? 6 : 92), full = all / 10, pitch = Math.min(max / (full * 1.28), M ? 8 : S ? 13 : 16), m = Math.min(Math.round(have / 10), Math.floor(max / pitch)), u = Math.round(air / 10);
      p.raw((g) => { g.globalAlpha = dark ? .25 : 1; for (let j = 0; j < Math.max(m + u, full); j++) { const a = x0 + j * pitch, b = Math.max(1.4, pitch - (pitch > 5 ? 1.6 : .9)); if (a > x0 + max) break; if (j < m) { const c = j >= full ? CORAL : GOLD; g.fillStyle = css(c.map((q) => q * .62)); g.fillRect(a, y, b, hh); g.fillStyle = css(c); g.fillRect(a, y, b * .55, hh); } else if (j < m + u) { g.fillStyle = css(FADE, .55); g.fillRect(a, y + hh * .2, b, hh * .6); } else { g.strokeStyle = css(CORAL); g.lineWidth = 1.2; g.strokeRect(a + .6, y + .6, Math.max(.6, b - 1.2), hh - 1.2); } } const e = x0 + full * pitch; g.strokeStyle = css(PAPER, .75); g.lineWidth = M ? 1 : 1.8; g.beginPath(); g.moveTo(e, y - (M ? 2 : 5)); g.lineTo(e, y + hh + (M ? 2 : 5)); g.stroke(); g.globalAlpha = 1; });
      if (M) return; p.word('rn', S ? 6 : 16, S ? 15 : 37, name, { size: z }); p.word('rv', w - (S ? 6 : 16), S ? 16 : 40, dark ? '?' : count(have + air), { size: S ? 17 : 23, weight: 740, align: 'right', color: !dark && have + air !== all ? CORAL : PAPER });
    }
    function flights(p, x, G) { const top = {}; p.raw((g) => { for (const f of x.fly) { if (f.u < 0 && !f.fall) continue; let [a, b] = path(G, f, x), al = 1; if (f.fall) { b += f.fall * f.fall * (p.mini ? 60 : p.slim ? 130 : 260); al = clamp(1.2 - f.fall * 1.2); } else if (f.hold) b += Math.sin(x.t * 3 + f.i) * G.r * .12; coin(g, a, b, G.r, G.t, f.fall || f.odd ? CORAL : f.ghost ? BLUE : YELLOW, { hollow: f.ghost, a: al }); } }); return top; }
    function draw(p) {
      const x = st.x; if (!x) return; const { w, h, slim: S, mini: M } = p, z = small(p), G = places(p, x), rows = x.b ? x.b.now || x.b.disk : null, dead = x.b && !x.b.now;
      p.raw((g) => { const q = g.createLinearGradient(0, 0, 0, G.floor); q.addColorStop(0, 'rgba(60,96,132,.02)'); q.addColorStop(1, 'rgba(60,96,132,.16)'); g.fillStyle = q; g.fillRect(0, G.top - (M ? 2 : 8), w, G.floor - G.top + (M ? 2 : 8)); g.fillStyle = 'rgba(3,7,12,.5)'; g.fillRect(0, G.floor, w, h - G.floor); });
      if (x.kind === 'two') { const m = (x.bal + x.paid[0] + x.paid[1]); roll(p, x, G, { have: m, all: 100, name: 'Paid and left' }); shared(p, x, G); }
      else {
        const s = Object.values(rows).reduce((a, b) => a + b, 0), air = up(x); roll(p, x, G, { have: s, all: 700, air, dark: dead });
        for (const row of ['anna', 'ben']) { const now = rows[row], n = shown(x, row, now), t = x.job && x.b.open.get(x.job.id), d = t && row in t.draft ? t.draft[row] - now : 0, fly = x.fly.filter((f) => f.ghost && f.b === row).length; x.fly.forEach((f) => { if (f.a === row && f.top === undefined && f.u >= 0) f.top = Math.max(0, Math.round(n) - 1 + (f.ghost ? -f.i : 0)); if (f.b === row && !f.hold && f.to === undefined && f.u >= .5) f.to = Math.max(0, Math.round(n) + (f.ghost ? f.i : 0)); }); pile(p, G, row, n, { leave: d < 0 ? -d / 10 : 0, ghost: d > 0 ? Math.max(0, d / 10 - fly) : 0, below: now < 0 ? -now / 10 : 0 }); if (!M) plate(p, x, G, row, NAME[row], dead ? '?' : now, { bad: now < 0 }); }
        if (x.kind === 'copy') late(p, x, G); else if (x.kind === 'day') jobs(p, x, G); else middle(p, x, G);
      }
      if (x.kind !== 'two') flights(p, x, G); if (x.disk && !M) disk(p, x, G);
      if (x.dark > .01) { p.raw((g) => { g.fillStyle = `rgba(1,2,4,${.84 * x.dark})`; g.fillRect(0, G.top - (M ? 2 : 8), w, (x.disk ? G.floor + G.bh + (S ? 6 : 10) : G.ly - (S ? 3 : 6)) - G.top + (M ? 2 : 8)); const l = x.fly.filter((f) => f.fall); for (const f of l) { const [a, b] = path(G, f, x); coin(g, a, b + f.fall * f.fall * (M ? 60 : S ? 130 : 260), G.r, G.t, CORAL, { a: clamp(1.2 - f.fall * 1.2) }); } }); if (x.dark > .5 && !M) badge(p, x.disk ? 'no power' : 'the computer stops', w / 2, G.top + (S ? 7 : 12), { back: CORAL, a: clamp((x.dark - .5) * 4) }); }
      if (!M) letters(p, x, G);
    }
    /* the program between the accounts */
    function middle(p, x, G) {
      const { w, slim: S } = p, z = small(p), room = G.cx.ben - G.cx.anna - G.span - (S ? 12 : 44), cw = Math.min(room, S ? 112 : 196), a = w / 2 - cw / 2, j = x.job, ch = S ? (x.disk ? 19 : 21) : x.disk ? 27 : 33, gap = S ? 2 : 6;
      if (x.know) { [['The database knows', 'no account below 0', 1], [S ? 'You must know' : 'Only the program knows', S ? 'the sum is 700' : 'the sum stays 700', 0]].forEach(([t, r, ok], i) => { const y = G.floor - (S ? 116 : 168) + i * (S ? 60 : 88), q = S ? 128 : 216, l = w / 2 - q / 2; p.word('kt' + i, w / 2, y, t, { size: z, align: 'center' }); p.cell('kc' + i, l, y + (S ? 7 : 10), q, S ? 24 : 36, r, { size: S ? 14 : 16, tint: ok ? [34, 96, 92] : [64, 40, 44], bad: ok ? 0 : 1, warm: ok ? (x.lit.rule || 0) : 0 }); }); return; }
      if (x.rule > 0) { const u = ease(x.rule), y = lerp(G.top, G.floor - (S ? 118 : 196), u), hit = j?.bad !== undefined ? 1 : 0, q = S ? 126 : 206; p.cell('rule', w / 2 - q / 2, y, q, S ? 22 : 32, S ? 'none below 0' : 'no account below 0', { size: S ? 14 : 16, tint: [34, 96, 92], warm: hit ? 0 : x.lit.rule || 0, bad: hit }); padlock(p, w / 2 - q / 2 + (S ? 10 : 17), y + (S ? 11 : 16), 1, { z: S ? .5 : .72, color: hit ? CORAL : YELLOW, a: u }); }
      if (!j) return; const s = (q) => (q === 'begin' || q === 'commit' ? q : `${NAME[q.row]} ${q.by < 0 ? '\u2212' : '+'}${Math.abs(q.by)}`), l = j.p.steps.map((q, i) => [q, i]).filter(([q]) => x.b.A || typeof q !== 'string'), tall = 4 * ch + 3 * gap, y0 = G.floor - tall - (S ? 4 : 8), dead = j.dead || j.bad !== undefined;
      if (x.b.A) p.plate('tx', a - (S ? 4 : 9), y0 - (S ? 4 : 8), cw + (S ? 8 : 18), tall + (S ? 8 : 16), { see: .5, r: S ? 7 : 12, dash: j.over ? 0 : 1, warm: j.over ? .8 : 0, bad: dead ? 1 : 0 });
      l.forEach(([q, i]) => { const done = i < j.at || j.over; p.cell('pr' + i, a, y0 + i * (ch + gap), cw, ch, s(q), { size: S ? 14 : 17, warm: i === j.at && !j.over && !dead ? 1 : 0, dim: i > j.at && !j.over ? .55 : 0, bad: i === j.bad || (j.dead && i <= j.at) ? 1 : 0, tint: done ? [44, 78, 112] : [30, 50, 72] }); });
    }
    function disk(p, x, G) {
      const { w, slim: S } = p, z = small(p), y = G.floor + G.bh + (S ? 14 : 24), hh = S ? 22 : 34; p.raw((g) => { g.strokeStyle = 'rgba(124,188,255,.34)'; g.lineWidth = 1.4; g.setLineDash([2, 5]); g.beginPath(); g.moveTo(0, y - (S ? 5 : 8)); g.lineTo(w, y - (S ? 5 : 8)); g.stroke(); g.setLineDash([]); });
      for (const row of ['anna', 'ben']) { const a = G.cx[row] - G.span / 2 - (S ? 1 : 6), c = G.span + (S ? 2 : 12), old = x.b.now && x.b.now[row] !== x.b.disk[row]; p.plate('d' + row, a, y, c, hh, { see: .9, fill: [12, 20, 29], r: S ? 5 : 8, warm: x.lit.disk || 0, dash: old ? 1 : 0 }); p.word('dn' + row, a + (S ? 7 : 13), y + hh / 2 + z * .36, S ? 'disk' : 'on the disk', { size: z }); p.word('dv' + row, a + c - (S ? 7 : 13), y + hh / 2 + (S ? 6 : 7), String(x.b.disk[row]), { size: S ? 16 : 20, weight: 720, align: 'right', color: old ? SUB : PAPER }); if (x.sync && !x.sync.far) p.comet((u) => [G.cx[row], lerp(G.floor + G.bh / 2, y + hh / 2, u)], x.sync.u, YELLOW, { r: S ? 8 : 13 }); }
      if (x.second) { const q = S ? 108 : 190, a = w / 2 - q / 2; p.plate('sec', a, y, q, hh, { see: .9, fill: [12, 20, 29], r: S ? 5 : 8, warm: x.lit.second || 0, dash: x.second < 2 ? 1 : 0 }); p.word('sect', w / 2, y + hh / 2 + z * .36, S ? 'second server' : x.second < 2 ? 'second server' : 'second server has it', { size: z, align: 'center', color: x.second < 2 ? SUB : PAPER }); if (x.sync?.far) for (const row of ['anna', 'ben']) p.comet((u) => [lerp(G.cx[row] + (row === 'anna' ? 1 : -1) * G.span / 2, w / 2 - (row === 'anna' ? 1 : -1) * q / 2, u), y + hh / 2], x.sync.u, BLUE, { r: S ? 8 : 12 }); }
      if (x.told) badge(p, x.told === 2 ? 'read "done"' : 'done', G.cx.anna, G.top + (S ? 6 : 14), { back: x.told === 2 ? CORAL : YELLOW });
    }
    /* the bank, and a copy of it far away */
    function late(p, x, G) {
      const { w, slim: S } = p, z = small(p); for (const row of ['anna', 'ben']) { const k = row + '2'; pile(p, G, k, x.copy[row] / 10); plate(p, x, G, k, NAME[row], x.copy[row]); } const y = G.floor - (S ? 92 : 172), mid = (a, b) => (G.cx[a] + G.cx[b]) / 2; p.word('c1', mid('anna', 'ben'), y, S ? 'the database' : 'the database: 700', { size: z, align: 'center', weight: 650, color: PAPER }); p.word('c2', mid('anna2', 'ben2'), y, S ? 'a copy' : 'a copy far away: 700', { size: z, align: 'center', weight: 650, color: PAPER });
      const a = mid('anna', 'ben') + (S ? 46 : 84), b = mid('anna2', 'ben2') - (S ? 26 : 96), q = y - 5; p.raw((g) => { g.strokeStyle = 'rgba(150,180,210,.5)'; g.lineWidth = 2; g.setLineDash([3, 6]); g.beginPath(); g.moveTo(a, q); g.lineTo(b, q); g.stroke(); g.setLineDash([]); }); if (x.way !== undefined) p.comet((u) => [lerp(a, b, u), q], x.way, BLUE, { r: S ? 8 : 13 }); if (x.way > .25) badge(p, S ? 'still 500' : 'a reader here still sees 500', mid('anna2', 'ben2'), y + (S ? 22 : 34), { back: BLUE });
    }
    /* one account in the middle, a program on each side */
    function shared(p, x, G) {
      const { w, slim: S } = p, z = small(p), left = shown(x, 'both', x.bal); x.fly.forEach((f) => { if (f.a === 'both' && f.top === undefined && f.u >= 0) f.top = Math.max(0, Math.round(left)); }); pile(p, G, 'both', left); for (const id of [0, 1]) pile(p, G, 'pay' + id, Math.max(0, x.paid[id] / 10 - x.fly.filter((f) => f.b === 'pay' + id).length), { odd: id && x.paid[0] + x.paid[1] + x.bal > 100 ? 8 : 0 }); flights(p, x, G); plate(p, x, G, 'both', S ? 'Account' : 'The account', x.bal);
      const cw = S ? 104 : 204, ch = S ? 20 : 31, gap = S ? 2 : 5, want = { read: (e) => (x.how === 'lock' ? (S ? `locks ${e.value}` : `reads ${e.value}, locks it`) : `reads ${e.value}`), yes: () => '80 is fine', no: () => 'not enough', wait: () => (S ? 'waits' : 'has to wait'), write: (e) => `writes ${e.value}`, commit: () => (S ? 'gets 80' : 'commit, gets 80'), again: () => (S ? 'error, again' : 'an error, once more'), one: () => (S ? '80, if there' : 'takes 80, if it is there') };
      [0, 1].forEach((id) => { const c = G.cx['pay' + id], a = c - cw / 2, y0 = G.top + (S ? 4 : 10), l = x.said[id]; l.forEach((e, i) => p.cell(`s${id}${i}`, a, y0 + i * (ch + gap), cw, ch, want[e.what](e), { size: S ? 14 : 16.5, warm: i === l.length - 1 && x.k < x.two.log.length ? .8 : 0, bad: e.what === 'no' || e.what === 'again' ? 1 : 0, dash: e.what === 'wait' ? 1 : 0, tint: e.what === 'commit' ? [34, 110, 100] : [38, 70, 104] })); l.forEach((e, i) => { const u = (x.clock - e.at) * x.pace / .55; if (u < 0 || u > 1 || !['read', 'write', 'one'].includes(e.what)) return; const d = id ? 1 : -1, A = [w / 2 + d * (G.span / 2 + (S ? 2 : 8)), G.high.both + G.bh / 2], B = [c - d * cw / 2, y0 + i * (ch + gap) + ch / 2]; p.comet((q) => { const k = e.what === 'read' ? q : 1 - q; return [lerp(A[0], B[0], k), lerp(A[1], B[1], k)]; }, u, e.what === 'read' ? BLUE : YELLOW, { r: S ? 8 : 13 }); }); if (!l.length) p.cell(`s${id}0`, a, y0, cw, ch, id && x.gap ? (S ? `${x.gap} later` : `begins ${x.gap} ${x.gap === 1 ? 'step' : 'steps'} later`) : 'wants 80', { size: S ? 14 : 16.5, dash: 1, dim: .3 }); plate(p, x, G, 'pay' + id, id ? 'Ben' : 'Anna', x.paid[id]); });
    }
    /* the busy bank: what is under way right now */
    function jobs(p, x, G) {
      if (p.mini) return; const { w, slim: S } = p, l = x.day.jobs, room = G.cx.ben - G.cx.anna - G.span - (S ? 12 : 44), cw = Math.min(room, S ? 112 : 190), n = x.day.o.many, y1 = G.floor + (S ? 24 : 36), y0 = G.top + (S ? 22 : 62), ch = Math.min(S ? 20 : 30, (y1 - y0) / n - 2);
      l.forEach((j, i) => { const e = j.state === 'over', t = j.no ? 'refused' : j.state === 'again' ? (S ? 'once more' : 'starts once more') : e ? 'done' : `${j.p.n} to ${NAME[j.p.to]}`; p.cell('j' + j.id, w / 2 - cw / 2, y1 - (i + 1) * (ch + 2), cw, ch, t, { size: S ? 14 : 15.5, warm: e && !j.no ? 1 : 0, bad: j.no ? 1 : 0, dash: j.state === 'wait' || j.state === 'new' ? 1 : 0, dim: j.state === 'wait' || j.state === 'new' ? .45 : 0, tint: [38, 70, 104], out: [j.p.to === 'ben' ? 40 : -40, 0], from: { x: w / 2 - cw / 2, y: y0 - 10 } }); });
    }
    function letters(p, x, G) {
      const { w, slim: S } = p, m = S ? 5 : 14, gap = S ? 5 : 12, bw = (w - 2 * m - 3 * gap) / 4, z = small(p), day = x.kind === 'day', at = LETTERS.indexOf(x.letter); spot = [];
      LETTERS.forEach((L, i) => {
        const a = m + i * (bw + gap), here = !day && i === at, off = day && !x.on[L], q = day ? loss(x, L) : null, future = !day && i > at, y = G.ly, H = G.lh, late = off && L === 'D' && !q ? x.day.b.late.length : 0, w1 = q ? String(q[0]) : off ? (late ? String(late) : 'off') : 'on', w2 = q ? q[1] : late ? 'unsaved' : '';
        p.plate('L' + L, a, y, bw, H, { see: .92, fill: off ? [40, 22, 24] : future ? [14, 24, 34] : here ? [54, 44, 18] : [20, 58, 58], r: S ? 7 : 10, warm: here ? 1 : x.lit[L] || 0, bad: off ? 1 : 0, dash: future ? 1 : 0 }); p.word('Lx' + L, a + (S ? 8 : 15), y + H / 2 + (S ? 9 : 12), L, { size: S ? 25 : 34, weight: 800, color: off ? CORAL : here ? YELLOW : future ? GREY : PAPER });
        const l = a + (S ? (day && !w2 ? 37 : 30) : 52), two = day ? [S ? w1 : WORD[L][1], S ? w2 : off ? `off${q || late ? `, ${w1} ${w2}` : ''}` : 'on'] : S ? ['', ''] : WORD[L]; two.forEach((t, k) => { if (t) p.word(`L${L}${k}`, l, y + (two[1] ? (S ? 17 : 24) + k * (S ? 16 : 19) : H / 2 + 5), t, { size: z, max: a + bw - l - 3, color: off && (S || k) ? CORAL : k ? SUB : future ? SUB : PAPER }); });
        if (day) spot.push({ id: L, label: `${L}, ${WORD[L][0]}: ${off ? 'off. Switch it on' : 'on. Switch it off'}`, x: a, y, w: bw, h: H });
      });
    }
    return scene;
  },
};
