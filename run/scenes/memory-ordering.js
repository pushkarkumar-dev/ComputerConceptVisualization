/* Memory ordering: two cores, two lines each. A line first stands in the queue of its core and reaches memory later, and the machines differ in who may overtake whom.
   run/sims/memory.js goes through every order. Each order is a small block that falls into the drawer of its result, so a fence can be seen: blocks disappear. */
import { createStory, proves, small, badge, padlock } from '../kit.js';
import { clamp, dice, css, count, PAPER, SUB, YELLOW, BLUE, CORAL, GREY } from '../pen.js';
import { Cores, orders, tries } from '../sims/memory.js';

/* ---------- the programs ---------- */
const F = (f) => (f && f !== 'none' ? [{ f }] : []), hands = ({ fa, fb = fa, how = 'plain' } = {}) => ({ kind: 'hands', start: { a: 0, b: 0 }, threads: [[{ w: 'a', v: 1, how }, ...F(fa), { r: 'b', how }], [{ w: 'b', v: 1, how }, ...F(fb), { r: 'a', how }]] });
const flag = ({ fa, fb = fa, wr = 'plain', rd = 'plain' } = {}) => ({ kind: 'flag', start: { data: 0, flag: 0 }, threads: [[{ w: 'data', v: 42, how: 'plain' }, ...F(fa), { w: 'flag', v: 1, how: wr }], [{ r: 'flag', how: rd }, ...F(fb), { r: 'data', how: 'plain' }]] });
/* the mission: A works on a sum and gives a lock back, B takes the lock and works on the sum */
const lock = ({ inside, guard }) => ({ kind: inside === 'read' ? 'late' : 'lock', start: { sum: 100, lock: 1 }, threads: [[inside === 'read' ? { r: 'sum', how: 'plain' } : { w: 'sum', v: 200, how: 'plain' }, ...F(guard === 'store' ? 'store' : ''), { w: 'lock', v: 0, how: guard === 'store' ? 'plain' : 'ra' }], [{ r: 'lock', how: 'ra' }, inside === 'read' ? { w: 'sum', v: 500, how: 'plain', only: [0, 0] } : { r: 'sum', how: 'plain', only: [0, 0] }]] });
/* the drawers: which one does a result belong to? The first one is always the bad one */
const DRAWERS = { hands: [['both go in', 'both in'], ['only A', 'only A'], ['only B', 'only B'], ['both wait', 'both wait']], flag: [['flag, but old data', 'old data'], ['flag and data', 'good'], ['no flag yet', 'no flag yet']], lock: [['B reads the old sum', 'old sum'], ['B reads the new sum', 'good'], ['B does not get the lock', 'B waits']], late: [['A reads too late', 'too late'], ['A reads in time', 'good'], ['B does not get the lock', 'B waits']] };
const drawer = (kind, r) => (kind === 'hands' ? r[0] * 2 + r[1] : kind === 'flag' ? (r[0] ? (r[1] ? 1 : 0) : 2) : kind === 'lock' ? (r[0] ? 2 : r[1] === 100 ? 0 : 1) : r[1] ? 2 : r[0] === 500 ? 0 : 1);
/* a block keeps its name when a fence comes in between: A0 is the first line of A that reads or writes, A1 the second one */
const nameOf = (o, prog) => o.map(([t, i]) => 'AB'[t] + prog.threads[t].slice(0, i).filter((l) => !l.f).length).join(''), every = (chip, prog) => orders(chip, prog).map((o) => ({ k: nameOf(o.order, prog), d: drawer(prog.kind, o.reads), order: o.order })), bad = (chip, prog) => every(chip, prog).filter((o) => !o.d).length;

/* ---------- a run ---------- */
const sizes = {}, size = (chip, prog) => (sizes[chip + JSON.stringify(prog)] ??= orders(chip, prog).length);
const fresh = (x, chip, prog) => Object.assign(x, { c: new Cores(chip, prog), chip, prog, all: size(chip, prog), hot: {}, held: [0, 0], mark: '', ends: 0, clash: 0 });
const world = (chip, prog, o = {}) => fresh({ list: [], table: [], link: 0, ...o }, chip, prog);
const flying = (x, t, i) => x.air.some((f) => f.t === t && f.i === i);
function begin(x, t) { if (x.c.start(t)) { x.held[t] = 0; x.ring('step', .2 + t * .2, 'soft'); return true; } if (x.c.blocked(t)) x.held[t] = 1; return false; }
const fly = (x, t, i, secs = .5) => x.send('core', 'mem', '', { secs, t, i, then: (x) => { const l = x.c.t[t].lines[i]; x.c.land(t, i); if (l.w !== undefined) { x.hot[l.w] = x.t; x.ring('add'); } else x.ring('step', .5 + t * .2, 'plain'); if (both(x) && !x.clash) { x.clash = x.t; x.ring('no'); } if (x.c.over) finish(x); } });
function finish(x) { const k = nameOf(x.c.order, x.prog), d = drawer(x.prog.kind, x.c.reads); x.mark = k; x.ends = x.t; if (!x.list.some((o) => o.k === k)) x.list = [...x.list, { k, d }]; if (x.seen) { x.seen.add(k); x.runs++; } x.ring(d || x.clash ? 'hit' : 'no'); }
/* 'A' core A comes to its next line, 'a0' its line 0 flies to memory, '+' at the same time */
const act = (x, z) => { const t = z[0].toUpperCase() === 'A' ? 0 : 1; if (z.length === 1) begin(x, t); else fly(x, t, +z[1]); };
const play = (words, t0 = .4, gap = .62) => words.split(' ').map((q, k) => [t0 + k * gap, (x) => q.split('+').filter((z) => z !== '.').forEach((z) => act(x, z))]);
const now = (chip, prog, list) => [0, (x) => { fresh(x, chip, prog); if (list) x.list = list; }], fill = (chip, prog, t0, gap) => every(chip, prog).map((o, i) => [t0 + i * gap, (x) => { x.list = [...x.list, o]; if (i % 3 === 0) x.ring('step', (i % 12) / 12, 'soft'); }]);
const inRoom = (x, t) => x.prog.kind === 'hands' && x.c.t[t].lines.some((l, i) => l.r && x.c.t[t].got[i] === 0), both = (x) => inRoom(x, 0) && inRoom(x, 1), listed = (x, chip, prog) => x.list.length === every(chip, prog).length && x.list.filter((o) => !o.d).length === bad(chip, prog);

/* two threads on an Apple M1 Ultra, 245,760 rounds each, C11 atomics, clang -O2: how often did the bad result come out? */
const TRIES = 245760, CHIP = [['hands', 'relaxed', hands(), 27215], ['hands', 'release, acquire', hands({ how: 'ra' }), 6180], ['hands', 'seq_cst', hands({ how: 'sc' }), 0], ['flag', 'relaxed', flag(), 63], ['flag', 'only release', flag({ wr: 'ra' }), 0], ['flag', 'release, acquire', flag({ wr: 'ra', rd: 'ra' }), 0]];

/* ---------- the story ---------- */
const FULL = hands({ fa: 'full' }), SF = hands({ fa: 'store' }), ONE = hands({ fa: 'full', fb: 'none' }), REL = flag({ wr: 'ra' }), PAIR = flag({ wr: 'ra', rd: 'ra' });
const CHAPTERS = [
  { name: 'Raise your hand, then look', hook: 'Two cores, one room. Each raises its hand and looks at the other one. Can both go in?', start: () => world('sc', hands()), steps: [
    { t: 'One after the other', s: 'A raises its hand: a = 1. Then it looks: b is 0, so A goes **in**. B does the same, sees a = 1 and waits.', do: play('A+a0 . A+a1 . B+b0 . B+b1', .4, .5), is: (x) => inRoom(x, 0) && !inRoom(x, 1) },
    { t: 'Every order', key: 1, s: 'Never. There are six orders, and in each of them one hand is up before the other core looks.', do: orders('sc', hands()).map((o, i) => [.3 + i * .55, (x) => { const c = new Cores('sc', x.prog); o.order.forEach(([t, l]) => { c.start(t); c.land(t, l); }); x.c = c; if (!i) x.list = []; finish(x); }]), secs: 4.2, is: (x) => x.list.length === 6 && listed(x, 'sc', hands()) && !bad('sc', hands()),
      ask: { q: 'Four lines in any order, but one after the other. Can **both** cores read 0 and go in?', options: [{ t: 'Yes, with bad luck', no: 'one of the two hands is always up first' }, 'No, never'], right: () => (bad('sc', hands()) ? 0 : 1) } },
    { t: 'The store buffer', key: 1, bad: 1, s: 'Yes. Both hands still wait in the **store buffers** when both cores look. Both read 0, and both go in.', do: [now('x86', hands(), []), ...play('A B A+a1 B+b1 . . a0 b0', .5, .6)], is: (x) => both(x) && x.c.mem.a === 1 && x.c.mem.b === 1,
      ask: { q: 'A write is slow. A real x86 core leaves it in its **store buffer** and reads on. Can both go in now?', options: ['Yes', { t: 'No, the lines have an order', no: 'for the core itself, but not for the other one' }], right: () => (bad('x86', hands()) ? 0 : 1) } },
    { t: 'A quarter of all orders', s: 'Now a read can overtake a write. There are 24 orders instead of six, and in 6 of them both go in.', do: [[0, (x) => { x.list = x.list.filter((o) => o.k === x.mark); }], ...every('x86', hands()).map((o, i) => [.3 + i * .12, (x) => { if (!x.list.some((q) => q.k === o.k)) x.list = [...x.list, o]; if (i % 3 === 0) x.ring('step', (i % 12) / 12, 'soft'); }])], secs: 4, is: (x) => x.list.length === 24 && x.list.filter((o) => !o.d).length === 6 && listed(x, 'x86', hands()) },
  ] },
  { name: 'Which fence helps?', hook: 'Both are in the same room. What keeps a read behind its own write?', start: () => world('x86', hands(), { list: every('x86', hands()) }), steps: [
    { t: 'A full fence', s: 'A **full fence**, mfence on x86: the core waits there until its store buffer is empty. Now only one goes in.', do: [now('x86', FULL), ...play('A+B A+B a0 . A A+a2 b0 . B B+b2', .5, .58), [5.4, (x) => { const l = every('x86', FULL); x.list = l; }]], is: (x) => inRoom(x, 0) && !inRoom(x, 1) && listed(x, 'x86', FULL) && !bad('x86', FULL) },
    { t: 'A store fence', key: 1, bad: 1, s: 'No. It only keeps writes in order with other **writes**. The read goes ahead as before, and both go in.', do: [now('x86', SF, every('x86', SF)), ...play('A+B A+B A+a2 B+b2 . a0 b0', .5, .62)], is: (x) => both(x) && bad('x86', SF) === bad('x86', hands()),
      ask: { q: 'x86 also has a **store fence**, sfence. The two hands are writes. Is it enough?', options: [{ t: 'Yes, it is made for writes', no: 'it only compares writes with writes' }, 'No'], right: () => (bad('x86', SF) ? 1 : 0) } },
    { t: 'A fence on one side', key: 1, bad: 1, s: 'No. A does it right, but the hand of B still waits in its buffer. In 1 of 12 orders both go in.', do: [now('x86', ONE, every('x86', ONE)), ...play('B B+b1 . A A a0 . A A+a2 . b0', .5, .56)], is: (x) => both(x) && listed(x, 'x86', ONE) && x.list.length === 12 && bad('x86', ONE) === 1,
      ask: { q: 'A full fence costs time. Is it enough when only **A** has one?', options: [{ t: 'Yes, then A sees the other hand', no: 'the hand of B may still be in its buffer' }, 'No'], right: () => (bad('x86', ONE) ? 1 : 0) } },
  ] },
  { name: 'Data, then a flag', hook: 'First the data, then the flag. Whoever sees the flag, finds the data. Is that so?', start: () => world('x86', flag()), steps: [
    { t: 'On x86', s: 'A writes the data, then the flag. B reads the flag, then the data. On x86 this holds in all 6 orders.', do: [...play('A A a0 a1 . B+b0 . B+b1', .4, .55), ...every('x86', flag()).map((o, i) => [5.2 + i * .15, (x) => { if (!x.list.some((q) => q.k === o.k)) x.list = [...x.list, o]; }])], is: (x) => x.list.length === 6 && !bad('x86', flag()) && x.c.reads.join() === '1,42' },
    { t: 'On Arm', key: 1, bad: 1, s: 'Yes. On Arm the flag may **overtake** the data. B sees flag = 1, and then it reads 0 instead of 42.', do: [now('arm', flag(), []), ...play('A A a1 . B+b0 . B+b1 . a0', .5, .56), ...every('arm', flag()).map((o, i) => [5.8 + i * .05, (x) => { if (!x.list.some((q) => q.k === o.k)) x.list = [...x.list, o]; }])], is: (x) => x.c.reads.join() === '1,0' && x.list.length === 24 && listed(x, 'arm', flag()),
      ask: { q: 'The same program on an **Arm** chip, as in phones and newer Macs. Can B see the flag, but the old data?', options: ['Yes', { t: 'No, the data was written first', no: 'first in the program, but not in memory' }], right: () => (bad('arm', flag()) ? 0 : 1) } },
    { t: 'Only the writer', key: 1, bad: 1, s: 'No. B may read the data **early**, before it has seen the flag. Both sides have to keep the order.', do: [now('arm', REL, every('arm', REL)), ...play('B B b1 . A A a0 . a1 . b0', .5, .58)], is: (x) => x.c.reads.join() === '1,0' && bad('arm', REL) === 1 && !every('arm', REL).some((o) => o.k.indexOf('A1') < o.k.indexOf('A0')),
      ask: { q: 'A now writes the flag with **release**: everything before it goes first. Is B safe?', options: [{ t: 'Yes, the data is there first', no: 'B may read in another order than A writes' }, 'No'], right: () => (bad('arm', REL) ? 1 : 0) } },
    { t: 'Both sides', s: 'B reads the flag with **acquire**: everything after it has to wait. Now it holds in all 6 orders.', do: [now('arm', PAIR), ...play('B B A A a0 . a1 . b0 . b1', .5, .52), [1.2, (x) => { x.list = every('arm', PAIR); }]], is: (x) => x.c.reads.join() === '1,42' && x.list.length === 6 && listed(x, 'arm', PAIR) && !bad('arm', PAIR) },
  ] },
  { name: 'What the words promise', hook: 'Release and acquire save the flag. Do they also save the two hands?', start: () => { const x = world('arm', PAIR, { list: every('arm', PAIR) }); [[0, 0], [0, 1], [1, 0], [1, 1]].forEach(([t, i]) => { x.c.start(t); x.c.land(t, i); }); x.mark = nameOf(x.c.order, PAIR); return x; }, steps: [
    { t: 'Happens before', s: 'If B sees the flag, all that A did before the **release** has happened before all that B does after the **acquire**.', do: [[.4, (x) => { x.link = 1; x.ring('add'); }]], secs: 3.4, is: (x) => x.c.reads.join() === '1,42' && !bad('arm', PAIR) },
    { t: 'Back to the hands', key: 1, bad: 1, s: 'Yes. A read with acquire may still overtake a write with release. C++ allows it, and it happens on x86 and on newer Arm chips.', do: [now('arm', hands({ how: 'ra' }), every('arm', hands({ how: 'ra' }))), [0, (x) => { x.link = 0; }], ...play('A B A B a1 b1 . a0 b0', .5, .55)], is: (x) => both(x) && bad('x86', hands({ how: 'ra' })) === 6 && bad('arm', hands({ how: 'ra' })) === 6,
      ask: { q: 'Release and acquire for the two hands. Can both still go in?', options: ['Yes', { t: 'No, it worked for the flag', no: 'there it kept two writes and two reads in order' }], right: () => (bad('x86', hands({ how: 'ra' })) && bad('arm', hands({ how: 'ra' })) ? 0 : 1) } },
    { t: 'One order for all', s: 'With **seq_cst**, the default in C++, all cores agree on one order. Only one goes in, on x86 and on Arm.', do: [now('arm', hands({ how: 'sc' })), [.9, (x) => { x.list = every('arm', hands({ how: 'sc' })); }], ...play('A B A B a0 . a1 b0 . b1', .5, .55)], is: (x) => inRoom(x, 0) !== inRoom(x, 1) && !bad('x86', hands({ how: 'sc' })) && !bad('arm', hands({ how: 'sc' })) },
    { t: 'On a real chip', key: 1, s: '27,215 times, so 11 of 100. And what the model calls **never** did not happen a single time.', do: CHIP.map((_, i) => [.4 + i * .4, (x) => { x.table = [...x.table, x.t]; x.ring('step', i / 6, 'plain'); }]), secs: 3.6, is: (x) => x.table.length === CHIP.length && CHIP[0][3] === 27215 && Math.round(CHIP[0][3] / TRIES * 100) === 11 && CHIP.every(([, , p, n]) => !n || bad('arm', p) > 0),
      ask: { q: 'A real Arm chip, an Apple M1 Ultra, 245,760 tries, relaxed. How often did both go in?', options: [{ t: 'Never', no: 'the store buffer is real' }, { t: 'About 60 times', no: 'so often B saw the flag and old data' }, 'In 11 of 100 tries'], right: () => (CHIP[0][3] === 0 ? 0 : CHIP[0][3] < 1000 ? 1 : 2) } },
  ] },
];
export const story = proves(CHAPTERS);

/* the way to play one order: a core starts its lines when they are needed */
const script = (prog, order, t0 = .5, gap = .6) => { const at = [0, 0], out = []; let t = t0; for (const [c, i] of order) { while (at[c] < i) { const k = c; at[c]++; out.push([t, (x) => begin(x, k)]); t += gap * .55; } at[c]++; out.push([t, (x) => { begin(x, c); fly(x, c, i); }]); t += gap + .12; } return out; };

/* ---------- the scene ---------- */
const TINT = [[132, 54, 44], [44, 78, 112], [44, 78, 112], [40, 58, 76]], text = (l) => (l.f ? (l.f === 'full' ? 'full fence' : 'store fence') : l.w !== undefined ? `${l.w} = ${l.v}` : `read ${l.r}`), tag = (l) => (l.how === 'ra' ? (l.w !== undefined ? 'release' : 'acquire') : l.how === 'sc' ? 'seq_cst' : '');
export default {
  id: 'memory-ordering', rule: 'What one core does first, another may see last. Fences, release and acquire say which order has to hold.', made: 'A model of two cores that goes through every order, checked against x86-TSO and Armv8',
  create({ ring, mini }) {
    const st = createStory(CHAPTERS, { ring }); let v = {}, spot = [], roll = dice(7), sure = { all: [], bad: 0, hits: 0 };

    /* ---------- it runs for ever, or you decide ---------- */
    const made = (q) => (q.prog === 'flag' ? flag({ fa: q.fence, wr: q.how, rd: q.how }) : hands({ fa: q.fence, how: q.how })), key = (o, prog) => nameOf(o.split(' ').map((e) => e.split('.').map(Number)), prog);
    const lone = (x, l) => x.chip === 'sc' || (x.chip === 'x86' && (l.r !== undefined || l.how === 'sc'));      // it does not stand in a queue, it goes to memory at once
    function live(x, dt) {
      if (x.c.over) { if (x.t - x.ends > (x.shown ? 4 : 1.3)) { fresh(x, v.chip, made(v)); x.next = .5; x.plan = null; x.shown = 0; } return; } if ((x.next -= dt) > 0) return;
      if (x.plan) { if (x.air.length) return; const s = x.plan.shift(); if (s) { s(x); x.next = .32; } return; }
      for (const [t, q] of x.c.t.entries()) for (const i of x.c.waiting(t)) if (lone(x, q.lines[i]) && x.c.free(t, i) && !flying(x, t, i)) { fly(x, t, i); x.next = .3; return; }
      if ((x.hand -= dt) > 0) return; const can = x.c.t.flatMap((q, t) => [...(q.at < q.lines.length && !x.c.blocked(t) && !x.c.waiting(t).some((i) => lone(x, q.lines[i])) ? [[1, () => begin(x, t)]] : []), ...x.c.waiting(t).filter((i) => x.c.free(t, i) && !flying(x, t, i)).map((i) => [v.wait ? .9 / (.3 + v.wait) : 60, () => fly(x, t, i)])]); if (!can.length) return;
      let u = roll() * can.reduce((n, c) => n + c[0], 0); (can.find((c) => (u -= c[0]) <= 0) || can[0])[1](); x.next = .4;
    }
    function open() {
      const prog = made(v), list = every(v.chip, prog), d = Object.fromEntries(list.map((o) => [o.k, o.d])); let hits = 0; if (!mini) for (const [o, n] of tries(v.chip, prog, v.wait, 10000, dice(3))) if (!d[key(o, prog)]) hits += n;
      sure = { all: list, bad: list.filter((o) => !o.d).length, hits }; st.open(world(v.chip, prog, { list, seen: new Set(), runs: 0, next: .5, hand: 0 }), live);
    }
    if (mini) { v = { prog: 'hands', chip: 'x86', fence: 'none', how: 'plain', wait: 2 }; open(); for (let i = 0; i < 400; i++) st.tick(1 / 60); }

    const scene = {
      chapters: st.chapters, follow: st.follow, tick: st.tick, get rest() { return st.rest; }, close: 'You need not know every chip. Use the words of your language: seq_cst first, release and acquire where you can prove it.',
      facts() { const x = st.x; if (x.table.length) return [['Tries', count(TRIES)], ['Both went in', count(CHIP[0][3])]]; const k = x.prog.kind; return [['Orders', x.list.length], [k === 'hands' ? 'Both go in' : k === 'late' ? 'Read too late' : 'Old data', x.list.filter((o) => !o.d).length]]; },

      lead: 'Press a core to run its next line, press a waiting line to let it out. Or watch, it goes on by itself.',
      knobs: [
        { kind: 'dial', id: 'wait', name: 'A line waits', value: 2, list: [0, .5, 1, 2, 5, 10], show: (n) => (n ? `${n} ${n === 1 ? 'beat' : 'beats'}` : 'not at all') },
        { kind: 'pick', id: 'prog', name: 'The program', value: 'hands', options: [['hands', 'two hands, one room'], ['flag', 'data, then a flag']] }, { kind: 'pick', id: 'chip', name: 'The chip', value: 'x86', options: [['sc', 'nobody overtakes'], ['x86', 'x86'], ['arm', 'Arm']] },
        { kind: 'pick', id: 'fence', name: 'Between the two lines', value: 'none', options: [['none', 'nothing'], ['store', 'store fence'], ['full', 'full fence']] }, { kind: 'pick', id: 'how', name: 'How they read and write', value: 'plain', options: [['plain', 'relaxed'], ['ra', 'release, acquire'], ['sc', 'seq_cst']] },
        { kind: 'do', id: 'worst', name: 'Show me the worst order', what: 'if there is one' }, { kind: 'do', id: 'many', name: '1,000 runs at once', what: 'every order that comes up lights its block' },
      ],
      free(q) { v = { ...q }; roll = dice(7); open(); }, set(q) { v = { ...q }; open(); },
      press(id) {
        const x = st.x; if (!x?.seen) return undefined; const start = () => { if (x.c.over || x.plan) { x.air.length = 0; fresh(x, v.chip, made(v)); x.plan = null; x.shown = 0; } };
        if (id === 'worst') { const o = orders(v.chip, made(v)).find((q) => !drawer(x.prog.kind, q.reads)); if (!o) return { name: 'There is none', what: `All ${sure.all.length} orders that this chip allows are fine.`, acts: [] }; x.air.length = 0; fresh(x, v.chip, made(v)); x.plan = script(x.prog, o.order).map(([, f]) => f); x.shown = 1; x.next = .3; return undefined; }
        if (id === 'many') { for (const o of tries(v.chip, x.prog, v.wait, 1000, roll).keys()) x.seen.add(key(o, x.prog)); x.runs += 1000; x.ring('win'); return undefined; }
        start(); x.hand = 8; const t = id[0] === 'A' ? 0 : 1; if (id.length === 1) { if (!begin(x, t)) x.ring('off'); } else { const i = +id[1]; if (x.c.waiting(t).includes(i) && x.c.free(t, i) && !flying(x, t, i)) fly(x, t, i); } return undefined;
      },
      tell() {
        const hd = v.prog === 'hands', n = sure.all.length, b = sure.bad, what = hd ? 'both go in' : 'B sees the flag and old data', put = (w, i, q) => [w, (d) => d.put(i, q)];
        if (st.x.shown && b) return { text: `${b === 1 ? 'This is the one order' : `This is one of the ${b} orders`} in which ${what}. ${sure.hits ? `In 10,000 tries it went wrong ${sure.hits === 1 ? 'once' : count(sure.hits) + ' times'}.` : '10,000 tries did not show it once.'}`, bad: 1, acts: [hd ? put('Put a full fence in', 'fence', 'full') : put('Use release and acquire', 'how', 'ra')] };
        if (b) {
          const why = hd ? (v.fence === 'store' ? 'A store fence only compares writes with writes.' : v.how === 'ra' ? 'Release and acquire let a read overtake an earlier write.' : 'A read does not wait for the write before it.') : v.fence === 'store' ? 'The writes are in order now, but B may read the data first.' : 'The flag may overtake the data, and B may read the data first.';
          return { text: `In ${b} of ${n} orders ${what}. ${why}${sure.hits ? '' : ' 10,000 tries did not show it once.'}`, bad: 1, acts: [hd ? put('Put a full fence in', 'fence', 'full') : put('Use release and acquire', 'how', 'ra'), hd && v.how !== 'sc' ? put('Use seq_cst', 'how', 'sc') : put('The same on x86', 'chip', 'x86')] };
        }
        const why = v.chip === 'sc' ? 'Nobody overtakes here, but no fast chip works like that.' : v.fence === 'full' ? 'The core waits at the fence until its own lines are out.' : v.how === 'sc' ? 'With seq_cst all cores agree on one order.' : v.chip === 'x86' ? 'x86 keeps writes in order, and reads too.' : 'Release and acquire hold the data and the flag in order.';
        return { text: `${hd ? 'Never both' : 'Never old data'}: all ${n} orders are fine. ${why}`, acts: v.chip !== 'arm' ? [put('The same on Arm', 'chip', 'arm')] : v.fence !== 'none' ? [put('Without the fence', 'fence', 'none')] : [put('Now relaxed', 'how', 'plain')] };
      },
      meters() { const x = st.x, n = sure.all.length; return [['Goes wrong', `${sure.bad} of ${n}`, sure.bad > 0], ['In 10,000 tries', count(sure.hits), sure.hits > 0], ['Runs here', count(x.runs || 0)], ['Orders seen', `${x.seen?.size || 0} of ${n}`]]; },
      spots: () => spot,

      mission: {
        name: 'Give the lock back', say: 'A has a lock and works on a sum. Then it gives the lock back: lock = 0.', tempt: 'Before that stands a **store fence**. So all that A has written is out before the lock is free. What else could go wrong?', goal: 'Here it holds in every order. Find a case where B already has the lock, and A is still not done.',
        knobs: [{ kind: 'pick', id: 'inside', name: 'A, inside the lock,', value: 'write', options: [['write', 'writes the sum'], ['read', 'reads the sum']] }, { kind: 'pick', id: 'chip', name: 'The chip', value: 'x86', options: [['x86', 'x86'], ['arm', 'Arm']] }, { kind: 'pick', id: 'guard', name: 'Giving it back', value: 'store', options: [['store', 'store fence, then write'], ['ra', 'write with release']] }],
        check(q) {
          const l = every(q.chip, lock(q)), b = l.filter((o) => !o.d).length, n = l.length; if (b) return { ok: 'broken', said: `In ${b} of ${n} orders the read of A comes after lock = 0. B has the lock and writes 500, and A, which believes to be alone, reads it.` };
          return { ok: 'same', said: `All ${n} orders are fine. ${q.guard === 'ra' ? 'Release holds back every read and every write before it.' : q.chip === 'x86' ? 'On x86 no write overtakes an earlier line of its core.' : 'The store fence keeps the two writes of A in order.'}` };
        },
        watch: (q) => (q.inside === 'read' ? 'A reads the sum and gives the lock back. B takes the lock and writes 500.' : 'A writes 200 and gives the lock back. B takes the lock and reads the sum.'),
        hint: 'A store fence is about writes. What else can a core do inside a lock?', why: 'A store fence holds back only writes. The read of A may still wait when the lock is free again, and then it sees what B has written. **Release** means more: no read and no write before it may come later. That is why giving a lock back is a release.', breaks: { inside: 'read', chip: 'arm' },
      },
      stand(q) { v = { ...v, ...q }; st.open(world(q.chip, lock(q)), () => {}); },
      trial(q, instant) { const prog = lock(q), all = orders(q.chip, prog), o = all.find((a) => !drawer(prog.kind, a.reads)) || all.find((a) => drawer(prog.kind, a.reads) === 1), l = script(prog, o.order, .6, .75); st.play(world(q.chip, prog), { do: [...l, [l.at(-1)[0] + 1, (x) => { x.list = every(q.chip, prog); x.ring('add'); }]], secs: l.at(-1)[0] + 2.2 }, instant); }, draw,
    };

    /* ---------- the picture ---------- */
    function draw(p) {
      const x = st.x; if (!x) return; spot = []; if (x.table.length) { chart(p, x); return; }
      const { w, h, slim: S, mini: M } = p, s = small(p), { c, prog } = x, kind = prog.kind, hd = kind === 'hands', tagged = !M && prog.threads.flat().some(tag), bh = M ? 21 : S ? 42 : 92, by = h - bh - (M ? 3 : S ? 2 : 10), pw = M ? 54 : S ? 111 : clamp(w * .235, 200, 250), px = [M ? 4 : S ? 3 : 22, w - pw - (M ? 4 : S ? 3 : 22)], r = M ? 8.5 : S ? 11 : 18, lh = M ? 18 : S ? (tagged ? 33 : 26) : 72, fh = M ? 5 : S ? 18 : 32, gap = M ? 5 : S ? 4 : 9;
      const tall = Math.max(...prog.threads.map((l) => l.reduce((n, q) => n + (q.f ? fh : lh) + gap, -gap))), dy = M || S || hd ? 0 : clamp((by - 66 - tall - 46) / 2, 0, 34), y0 = M ? 25 : S ? 27 : 66 + dy;       // without the room there is space above
      const Y = prog.threads.map((l) => { let y = y0; return l.map((q) => { const a = y; y += (q.f ? fh : lh) + gap; return a; }); }), low = Math.max(...prog.threads.map((l, t) => Y[t].at(-1) + (l.at(-1).f ? fh : lh))), mid = w / 2, names = Object.keys(prog.start);
      const cell = M ? [23, 18] : S ? [54, 30] : [98, 62], my = M ? 59 : S ? (hd ? 82 : 62) : hd ? 158 : (y0 + low) / 2 - 68, place = (n) => { const i = names.indexOf(n); return S || M ? [mid + (i ? 3 : -cell[0] - 3), my, ...cell] : [mid - 28, my + i * (cell[1] + 12), ...cell]; };
      const tw = M ? 24 : S ? pw : clamp(w * .118, 100, 124), tx = [M ? px[0] + pw + 4 : S ? px[0] : px[0] + pw + 10, M ? px[1] - tw - 4 : S ? px[1] : px[1] - tw - 10], cw = M ? 21 : S ? pw - 8 : tw - 10, row = clamp((by - low - 27) / 2, 17, 21), chh = M ? 12 : S ? row - 1.5 : 48, queue = x.chip !== 'sc' && !x.link, slot = (t, i, n) => (S ? [tx[t] + 4, low + 22 + n * row] : [tx[t] + (tw - cw) / 2, Y[t][i] + (lh - chh) / 2]);

      /* memory, and the room above it */
      if (hd) { const ry = M ? 3 : S ? 2 : 10, rh = M ? 46 : S ? 58 : 106, rw = M ? 62 : S ? 114 : Math.min(200, px[1] - px[0] - pw - tw * 2 - 40), full = both(x), flash = x.clash ? clamp(1 - (x.t - x.clash) / 1.1) : 0; if (flash) p.light(mid, ry + rh / 2, rw * (1.5 - flash * .6), CORAL, flash * .75); p.plate('room', mid - rw / 2, ry, rw, rh, { see: .7, r: M ? 6 : 12, bad: full, warm: !full && (inRoom(x, 0) || inRoom(x, 1)) ? 1 : 0 }); if (!M) { p.word('roomt', mid, ry + (S ? 16 : 26), full ? 'both are in' : 'one room, for one', { size: S ? 14 : 17, weight: full ? 750 : 550, align: 'center', color: full ? CORAL : SUB, max: rw - 10 }); } }
      if (!M && !S && !x.link) p.word('mem', mid, my - 14, 'memory', { size: s, align: 'center' });
      names.forEach((n) => { const [a, b, u, z] = place(n), age = x.t - (x.hot[n] ?? -9); p.cell('v' + n, a, b, u, z, M ? '' : c.mem[n], { heat: clamp(1 - age * 1.1), dim: c.mem[n] === prog.start[n] ? .35 : 0, on: M && c.mem[n] ? 1 : 0, size: S ? 17 : 29, weight: 750, r: M ? 3 : 7, thick: M ? 1.5 : 4 }); if (!M) p.word('n' + n, S ? a + u / 2 : a - 13, S ? b - 6 : b + z / 2 + 6, n, { size: S ? 14 : 20, weight: 700, color: PAPER, align: S ? 'center' : 'right' }); if (n === 'lock' && !M) padlock(p, a + u + (S ? -8 : 24), b + z / 2 + (S ? 0 : 2), c.mem.lock ? 1 : 0, { z: S ? .7 : 1.25, color: YELLOW }); });

      prog.threads.forEach((lines, t) => {
        const L = 'AB'[t], q = c.t[t], X = px[t], inn = inRoom(x, t), wait = c.waiting(t), next = q.at < lines.length ? q.at : -1;
        /* the queue between the core and memory */
        if (queue) { const a = M ? Y[t][0] - 2 : S ? low + 5 : y0 - 6, b = M ? low + 2 : S ? low + 24 + row * 2 : low + 6; p.plate('queue' + t, tx[t], a, tw, b - a, { see: .42, r: M ? 4 : 9, dash: 1 }); if (!M) p.word('qn' + t, tx[t] + tw / 2, S ? low + 18 : y0 - 16, x.chip === 'x86' ? 'store buffer' : 'on its way', { size: S ? 14 : 15, align: 'center', color: wait.length ? BLUE : SUB, weight: wait.length ? 700 : 500, max: tw - 4 }); }
        lines.forEach((l, i) => {
          const y = Y[t][i], done = q.done[i] && i < q.at; if (l.f) { const held = x.held[t] && i === next; p.cell('f' + L + i, X, y, pw, fh, M ? '' : held ? `${text(l)}: waits` : text(l), { warm: held ? .8 : 0, tint: [66, 62, 48], dim: i < q.at ? .6 : 0, size: S ? 14 : 16, weight: 700, r: M ? 2 : 5, thick: 0 }); return; }
          const g = q.got[i], value = l.r !== undefined && g !== undefined && g !== null, off = kind === 'flag' && t === 1 && l.r === 'data' && g === 0 && q.got[0] === 1, wrong = value && ((hd && both(x)) || off || (kind === 'late' && t === 0 && g === 500) || (kind === 'lock' && t === 1 && l.r === 'sum' && g === 100)), gone = l.only && q.done[i] && g === null;
          p.plate('l' + L + i, X, y, pw, lh, { fill: [24, 37, 52], see: .95, r: M ? 3 : 8, warm: i === next && !x.c.over && !x.link ? .6 : 0, bad: wrong ? 1 : 0, a: gone ? .45 : 1 }); if (M) { p.bar('b' + L + i, X + 6, y + 6.5, l.r ? 16 : 26, 5, { color: done ? GREY : [150, 176, 204], r: 2 }); if (value) p.cell('g' + L + i, X + pw - 20, y + 2.5, 16, 13, '', { heat: g ? 0 : .7, bad: wrong ? 1 : 0, r: 2, thick: 1 }); return; }
          const tg = tag(l), ty = tg ? (S ? y + 14 : y + 33) : y + lh / 2 + (S ? 5 : 8); p.word('t' + L + i, X + (S ? 7 : 14), ty, text(l), { size: S ? 15 : 22, weight: 650, color: done || gone ? SUB : PAPER, max: pw - (l.r ? (S ? 50 : 88) : 16) }); if (tg) p.word('h' + L + i, X + (S ? 7 : 14), S ? y + 28.5 : y + 56, tg, { size: S ? 14 : 16.5, weight: 650, color: YELLOW });
          if (l.r !== undefined) { const u = S ? 34 : 62, z = S ? 21 : 48, m = place(l.r); if (value) p.cell('g' + L + i, X + pw - u - (S ? 4 : 11), y + (lh - z) / 2, u, z, g, { heat: wrong ? 0 : .75, bad: wrong ? 1 : 0, size: S ? 15 : 24, weight: 750, r: 5, thick: S ? 2 : 3, stiff: 90, from: { x: m[0], y: m[1], w: m[2], h: m[3] } }); else p.cell('e' + L + i, X + pw - u - (S ? 4 : 11), y + (lh - z) / 2, u, z, gone ? '' : '?', { ghost: 1, size: S ? 14 : 19, r: 5 }); }
        });

        /* lines that have started and are not in memory yet */
        wait.forEach((i, n) => {
          const l = lines[i], f = flying(x, t, i), free = c.free(t, i), m = place(l.w ?? l.r), alone = !queue || (lone(x, l) && !f), [a, b] = f ? [m[0] + (m[2] - cw) / 2, m[1] + (m[3] - chh) / 2] : alone ? [X + (pw - cw) / 2, Y[t][i] + (lh - chh) / 2] : slot(t, i, n); if (alone && !f) return;
          p.cell('q' + L + i, a, b, cw, chh, M ? '' : text(l), { heat: f ? 1 : .25, tint: [40, 74, 112], dim: free || f ? 0 : .5, size: S ? 14 : 18, weight: 700, r: M ? 2 : 6, thick: M ? 1 : 3, stiff: f ? 95 : 150, from: { x: X + (S ? 4 : pw - cw), y: Y[t][i] + (lh - chh) / 2, w: cw, h: chh } }); if (x.seen && !M && !f && free) spot.push({ id: L + i, label: `Core ${L}: let "${text(l)}" out to memory`, x: a - 2, y: b - 2, w: cw + 4, h: chh + 4 });
        });

        /* the core itself. When it reads 0 it goes into the room */
        const at = inn ? [mid + (t ? 1 : -1) * (M ? 14 : S ? 24 : 40), M ? 26 : S ? 40 : 72] : [X + r + (M ? 0 : 2), M ? 12 : S ? 14 : 34 + dy]; if (inn && !M) p.disc('ghost' + L, X + r + 2, S ? 14 : 34 + dy, r, '', { ghost: 1 });
        const said = c.t[1].got; if (!M) p.word('core' + L, X + r * 2 + (S ? 8 : 14), S ? 19 : 41 + dy, `Core ${L}`, { size: S ? 15 : 19, weight: 700, color: PAPER });
        if (!M && !S) { const last = q.done.every(Boolean), sum = q.lines.some((l) => l.r === 'sum'), g = hd ? (inn ? 'goes in' : last ? 'sees a hand and waits' : '') : kind === 'flag' ? (t && last ? (said[0] ? (said[2] ?? said[1] ? 'uses 42' : 'uses the old 0') : 'no flag yet, comes later') : '') : t ? (said[0] === undefined ? '' : said[0] ? 'lock is taken, comes later' : 'has the lock') : last && !sum ? 'is done' : last ? `has read ${q.got[0]}` : 'has the lock', no = g === 'uses the old 0' || g === 'has read 500'; if (g) p.word('said' + L, X + 4, low + 34, g, { size: 18, weight: 650, color: no || (inn && both(x)) ? CORAL : inn || /has the lock|42/.test(g) ? YELLOW : SUB, max: pw }); }
        p.disc('d' + L, at[0], at[1], r, M ? '' : L, { on: 1, bad: inn && both(x) ? 1 : 0, heat: 0, size: S ? 14 : 19, weight: 800, thick: M ? 1.5 : 3, stiff: 70 }); if (x.seen && !M) spot.push({ id: L, label: `Core ${L}: run its next line`, x: X - 2, y: S ? 0 : 12 + dy, w: S ? 74 : 130, h: S ? 28 : 46 });
      });

      /* what was before the release has happened before what comes after the acquire */
      if (x.link && !M) { const a = [px[0] + pw, Y[0].at(-1) + lh / 2], b = [px[1], Y[1][0] + lh / 2], top = S ? 24 : 26 + dy, path = (u) => { const k = 1 - u, d = S ? 6 : 90; return [k ** 3 * a[0] + 3 * k * k * u * (a[0] + d) + 3 * k * u * u * (b[0] - d) + u ** 3 * b[0], k ** 3 * a[1] + 3 * k * k * u * top + 3 * k * u * u * top + u ** 3 * b[1]]; }; p.raw((g) => { g.strokeStyle = css(YELLOW, .9); g.lineWidth = S ? 2 : 3; g.beginPath(); for (let i = 0; i <= 40; i++) g.lineTo(...path(i / 40)); g.stroke(); const [u, z] = path(1), [m, n] = path(.95), l = Math.hypot(u - m, z - n) || 1, k = S ? 6 : 10, i = (u - m) / l, j = (z - n) / l; g.fillStyle = css(YELLOW); g.beginPath(); g.moveTo(u, z); g.lineTo(u - i * k - j * k * .6, z - j * k + i * k * .6); g.lineTo(u - i * k + j * k * .6, z - j * k - i * k * .6); g.fill(); }); p.comet(path, (p.t * .45) % 1, YELLOW, { r: S ? 7 : 12 }); p.word('hb', mid, S ? 20 : 42 + dy, 'happened before', { size: S ? 14 : 18, weight: 700, color: YELLOW, align: 'center' }); }

      /* the drawers with the orders */
      const D = DRAWERS[kind], part = D.length === 4 ? [1, 1, 1, 1] : [1, 1, 2], bg = M ? 3 : S ? 4 : 12, one = (w - px[0] * 2 - bg * 3) / 4, tot = x.list.length; let X = px[0]; part.forEach((n, d) => {
        const W = one * n + bg * (n - 1), l = x.list.filter((o) => o.d === d), poor = !d && l.length; p.plate('box' + d, X, by, W, bh, { see: .6, r: M ? 4 : 9, bad: poor ? 1 : 0 }); const bw = M ? 6 : S ? 11.6 : 23, z = M ? 12 : S ? 17 : 42, bx = X + (M ? 4 : S ? 5 : 13), step = Math.min(bw + (M ? 1.4 : S ? 1.8 : 5), (W - (M ? 8 : S ? 10 : 26)) / Math.max(1, l.length));
        if (!M) { p.word('bt' + d, X + (S ? 6 : 13), by + (S ? 15 : 24), D[d][S ? 1 : 0], { size: S ? 14 : 16, weight: 650, color: poor ? CORAL : PAPER, max: W - (S ? 24 : 80) }); const cnt = tot === x.all ? (S ? l.length : l.length ? `${l.length} of ${tot}` : 'never') : ''; if (cnt !== '') p.word('bc' + d, X + W - (S ? 6 : 13), by + (S ? 15 : 24), cnt, { size: S ? 14 : 15.5, align: 'right', color: poor ? CORAL : SUB, weight: 600 }); }
        l.forEach((o, i) => { const seen = !x.seen || x.seen.has(o.k), a = bx + i * step, b = by + (M ? 4 : S ? 21 : 39); p.cell('o' + o.k, a, b, bw, z, '', { tint: TINT[d], dim: seen ? 0 : .85, warm: o.k === x.mark && (!x.seen || x.c.over) ? .75 : 0, r: M ? 1.5 : S ? 3 : 4, thick: M || S ? 1 : 2, from: { x: mid - bw / 2, y: my, w: bw, h: z }, out: [0, 40], stiff: 120 }); if (M || S) return;
          p.raw((g) => { const f = p.at('o' + o.k); if (!f) return; const dots = o.k.match(/../g).map((e, j) => [f.x + (e[0] === 'A' ? 7 : bw - 7), f.y + 7 + j * 9.2, e]), warm = o.k === x.mark && (!x.seen || x.c.over); g.globalAlpha = seen ? 1 : .5; g.strokeStyle = css(warm ? [30, 36, 44] : PAPER, .5); g.lineWidth = 1.2; g.beginPath(); dots.forEach(([u, y]) => g.lineTo(u, y)); g.stroke(); dots.forEach(([u, y, e]) => { const i = +e[1], l = prog.threads[e[0] === 'A' ? 0 : 1].filter((q) => !q.f)[i]; g.fillStyle = css(warm ? [20, 26, 34] : PAPER); g.strokeStyle = g.fillStyle; g.beginPath(); g.arc(u, y, 2.7, 0, 7); if (l?.w !== undefined) g.fill(); else { g.fillStyle = css(warm ? YELLOW : [30, 46, 64]); g.fill(); g.lineWidth = 1.4; g.stroke(); } }); }); }); X += W + bg;
      });
    }

    /* the model next to a real chip */
    function chart(p, x) {
      const { w, h, slim: S } = p, L = S ? 6 : 34, R = w - (S ? 6 : 34), top = S ? 24 : 52, rh = (h - top - (S ? 4 : 12)) / CHIP.length, A = S ? w * .56 : w * .5, z = S ? 14 : 18; p.word('c1', A, S ? 15 : 34, S ? 'model' : 'the model says', { size: S ? 14 : 16 }); p.word('c2', R, S ? 15 : 34, S ? 'real chip' : `the chip, in ${count(TRIES)} tries`, { size: S ? 14 : 16, align: 'right' }); if (!S) p.word('c0', L, 34, 'program and words', { size: 16 });
      CHIP.slice(0, x.table.length).forEach(([kind, words, prog, n], i) => { const y = top + rh * i, can = bad('arm', prog) > 0, mid = y + rh / 2 + z * .33; p.plate('row' + i, L - (S ? 3 : 12), y + 2, R - L + (S ? 6 : 24), rh - (S ? 4 : 8), { see: .6, r: 8, bad: n ? .6 : 0 }); p.word('rn' + i, L + (S ? 3 : 4), mid, `${kind === 'hands' ? 'hands' : 'flag'}, ${words}`, { size: z, weight: 650, color: PAPER, max: A - L - 12 }); p.word('rm' + i, A, mid, can ? 'possible' : 'never', { size: z, weight: 650, color: can ? CORAL : YELLOW }); p.word('rc' + i, R - (S ? 3 : 4), mid + (S ? 0 : 3), count(Math.round(n * (1 - (1 - clamp((x.t - x.table[i]) / 1.1)) ** 3))), { size: S ? 16 : 25, weight: 750, align: 'right', color: n ? CORAL : PAPER }); if (can && !n && !S) badge(p, 'not seen here', R - 170, y + rh / 2, { back: [60, 78, 98], ink: PAPER }); });
    }
    return scene;
  },
};
