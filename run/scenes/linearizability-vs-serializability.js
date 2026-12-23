/* Linearizability and serializability: who asked when, and what came back, as bars over time. Small programs (run/sims/history.js) look for an
   order that explains the answers: a moment inside every bar for single requests, one after the other for transactions. */
import { createStory, proves, unit, badge } from '../kit.js';
import { clamp, lerp, ease, css, blend, line, arc, dice, YELLOW, BLUE, CORAL, PAPER, SUB } from '../pen.js';
import { moments, orders, alone, bank, judge, ward, START } from '../sims/history.js';

const NAME = ['Anna', 'Ben', 'Cleo'], SOFT = [[96, 214, 200], [193, 170, 255], [246, 186, 116]], FONT = 'Archivo, system-ui, sans-serif';
/* every new number of an account has its own calm colour, and an answer wears the colour of the number it has seen */
const TINT = { A: [[62, 82, 108], [18, 112, 104], [52, 106, 50], [112, 98, 34], [126, 72, 40]], B: [[70, 70, 126], [114, 80, 180], [150, 72, 134], [140, 58, 84], [104, 60, 44]] }, DUTY = [[18, 112, 104], [122, 62, 50]];

/* ---------- one number: single requests ---------- */
const W = { id: 'a', who: 0, key: 'x', kind: 'w', val: 1, from: 2.1, to: 7.6 }, READS = [{ id: 'b', who: 1, key: 'x', kind: 'r', val: 0, from: .5, to: 1.7 }, { id: 'c', who: 2, key: 'x', kind: 'r', val: 1, from: 3.1, to: 4.5 }, { id: 'd', who: 1, key: 'x', kind: 'r', val: 0, from: 5.1, to: 6.5 }];
const one = () => ({ kind: 'one', span: [0, 8.2], ops: [], born: {}, cut: 3.4, place: 3.4, hunt: 0, knows: 0, flip: '' });
/* the number changes at `cut`: where may the moment of this read be? A read of 0 needs a moment before it, a read of 1 one after it */
const room = (r, cut) => (r.val === 0 ? [r.from, Math.min(r.to, cut)] : [Math.max(r.from, cut), r.to]), suits = (r, cut) => r.kind === 'w' || room(r, cut)[0] <= room(r, cut)[1] + 1e-9;
const PLACES = Array.from({ length: 56 }, (_, k) => +(W.from + k * .1).toFixed(1)), fitting = (ops) => PLACES.filter((c) => ops.every((r) => suits(r, c))).length;
const see = (o) => (x) => { x.ops = [...x.ops.filter((q) => q.id !== o.id), { ...o }]; x.born[o.id] ??= x.t; x.ring('step', .3 + o.who * .2, 'soft'); };
const hunt = (on, place) => (x) => { x.hunt = on; x.knows = 1; if (place) x.place = place; if (on) x.ph = Math.acos(clamp(1 - 2 * (x.cut - W.from) / (W.to - W.from), -1, 1)); else x.flip = ''; };
const seek = (x, dt) => {
  if (x.hunt) { x.ph += dt * 1.7; x.cut = lerp(W.from, W.to, .5 - .5 * Math.cos(x.ph)); } else x.cut += (x.place - x.cut) * Math.min(1, dt * 6);
  if (x.flip) { const r = x.ops.find((o) => o.id === x.flip), v = x.cut <= (r.from + r.to) / 2 ? 1 : 0; if (v !== r.val) { r.val = v; x.ring('step', .3 + v * .4, 'soft'); } }
};
const legal = (v) => moments([W, READS[0], READS[1], { ...READS[2], val: v }], 0).ok, either = [0, 1].map((v) => moments([W, READS[0], { ...READS[1], val: v }], 0).ok);

/* ---------- two accounts: transactions ---------- */
const two = (plan, o, more = {}) => ({ kind: 'two', rows: [0, 1], keys: ['A', 'B'], span: o.span, lag: o.how === 'copy' ? o.lag : 0, first: START, ...bank(plan, o), born: {}, hide: {}, card: [], ...more });
const MEET = [{ who: 0, kind: 'move', at: .6, n: 50 }, { who: 1, kind: 'look', at: 2.7 }], LATER = [{ who: 0, kind: 'move', at: .4, n: 50 }, { who: 1, kind: 'look', at: 5.3 }];
const now1 = { how: 'newest', gap: 3.2, len: 1.4, span: [0, 10.4] }, now2 = { how: 'copy', lag: 3, gap: .3, len: 1.3, span: [0, 8.8] };
const start = (id) => (x) => { x.born[id] = x.t; x.ring('step', .3 + .3 * id, 'plain'); }, lay = (k) => (x) => { x.card[k] = x.t; x.ring(tried(x)[k].ok ? 'hit' : 'no'); };
/* both orders, one after the other, and what Ben would get in each */
const tried = (x) => { const [a, b] = x.txs.slice(0, 2), got = b.ops.map((o) => o.val); return [[a, b], [b, a]].map((l) => { let s = x.first, r; for (const t of l) { const q = alone(t, s); s = q.state; if (t === b) r = q.got; } return { order: l.map((t) => t.id), got: r, ok: r.join() === got.join() }; }); };
const total = (t) => t.ops.reduce((s, o) => s + o.val, 0), done = (x) => ({ ...x, txs: x.txs.filter((t) => x.born[t.id] !== undefined) });
/* a transaction that was stopped and had to start again: made by hand, the numbers follow from the order */
const again = () => { const op = (id, who, key, val, base, from) => ({ id: id + key, tx: id, who, key, kind: 'w', val, base, from, to: from + 1.3, m: from + .65 }); return { kind: 'two', rows: [0, 1], keys: ['A', 'B'], span: [0, 9.4], lag: 0, first: START, log: { A: [[-1e9, 100], [1.45, 50], [7.75, 80]], B: [[-1e9, 100], [3.45, 150], [6.05, 120]] }, waited: 0, born: {}, hide: {}, card: [], again: 1,
  txs: [{ id: '0', who: 0, kind: 'move', n: 50, from: .5, go: .5, to: 4.4, wait: 0, ops: [op('0', 0, 'A', 50, 100, .8), op('0', 0, 'B', 150, 100, 2.8)] }, { id: '1', who: 1, kind: 'move', n: 30, from: 1.9, go: 1.9, to: 4, wait: 0, stop: 1, ops: [] }, { id: '2', who: 1, kind: 'move', n: 30, from: 5.1, go: 5.1, to: 8.7, wait: 0, ops: [op('2', 1, 'B', 120, 150, 5.4), op('2', 1, 'A', 80, 50, 7.1)] }] }; };

/* ---------- what a read costs. The distances are an example ---------- */
const WAY = { near: 2, lead: 40, peer: 10 }, KINDS = [{ name: 'a copy nearby', path: [['ben', 'near', WAY.near], ['near', 'ben', WAY.near]] }, { name: 'the leader asks first', path: [['ben', 'lead', WAY.lead], ['lead', 'peer', WAY.peer], ['peer', 'lead', WAY.peer], ['lead', 'ben', WAY.lead]] }, { name: 'a leader with a lease', path: [['ben', 'lead', WAY.lead], ['lead', 'ben', WAY.lead]] }];
const cost = (k) => KINDS[k].path.reduce((s, [, , ms]) => s + ms, 0), PACE = .036;                    // seconds on the screen for a millisecond
const price = () => ({ kind: 'cost', at: 0, ms: [0, 0, 0], leg: null, k: -1 }), read = (k) => (x) => { x.k = k; x.at = 0; };
const run = (x, dt) => { if (x.k < 0) return; const l = KINDS[x.k].path; x.at += dt / PACE * (x.k === 0 ? .16 : 1); let left = x.at; x.leg = null; for (const [a, b, ms] of l) { if (left < ms) { x.leg = [a, b, left / ms]; break; } left -= ms; } const old = x.ms[x.k]; x.ms[x.k] = Math.min(x.at, cost(x.k)); if (old < cost(x.k) && x.ms[x.k] >= cost(x.k)) x.ring('hit'); };

const CHAPTERS = [
  { name: 'One number, one moment', hook: 'Anna writes a number while others read it. Which answers are allowed?', start: one, live: seek, steps: [
    { t: 'A bar for each request', s: 'A database keeps one number: 0. Ben reads it, then Anna writes 1. A bar runs from the request to the answer.', do: [[.2, see(READS[0])], [1.4, see(W)]], secs: 3.4, is: (x) => x.ops.length === 2 && moments(x.ops, 0).ok },
    { t: 'The change has a moment', s: 'Her write takes a while. But the number changes in **one moment**, and that moment is somewhere inside her bar.', do: [[.2, hunt(1)], [4.4, hunt(0, 4.6)]], secs: 5.4, is: (x) => fitting(x.ops) === 56 && x.cut > W.from && x.cut < W.to },
    { t: 'Asked in the middle', key: 1, s: '**0 or 1.** The change may come after her look or before it. Here she gets 1.', do: [[.2, see(READS[1])], [.9, (x) => { hunt(1)(x); x.flip = 'c'; }], [5.6, (x) => { hunt(0, 3.3)(x); x.ops.find((o) => o.id === 'c').val = 1; }]], secs: 6.6, is: (x) => either.every(Boolean) && moments(x.ops, 0).ok && x.ops.find((o) => o.id === 'c').val === 1,
      ask: { q: 'Cleo reads while Anna is still writing. Which answer may she get?', options: [{ t: 'only 0', no: 'the change may already have happened' }, { t: 'only 1', no: 'the change may still come' }, { t: '0 or 1' }], right: () => (either[0] && either[1] ? 2 : either[0] ? 0 : 1) } },
    { t: 'Once seen', key: 1, bad: 1, s: '**No.** It was 1 when Cleo looked, so it cannot be 0 later. Wherever you put the change, one of them is wrong.', do: [[.2, see(READS[2])], [1, hunt(1)], [6, hunt(0, 4.8)]], secs: 7, is: (x) => !moments(x.ops, 0).ok && fitting(x.ops) === 0 && !legal(0),
      ask: { q: 'Cleo has her 1. Then Ben asks, and Anna still has no answer. May Ben get the old 0?', options: [{ t: 'Yes, the write still runs', no: 'Cleo has already seen the 1' }, { t: 'No' }], right: () => (legal(0) ? 0 : 1) } },
    { t: 'It has a name', s: 'With a 1 it fits: one moment in every bar explains all answers. That is called **linearizable**.', do: [[.3, see({ ...READS[2], val: 1 })], [.5, hunt(0, 3.3)]], secs: 2.8, is: (x) => moments(x.ops, 0).ok && fitting(x.ops) > 0 },
  ] },
  { name: 'Two numbers that belong together', hook: 'Can every single answer be right, and the whole still be wrong?', start: () => two(MEET, now1), steps: [
    { t: 'Two writes', s: 'Two accounts with 100 each. Anna moves 50 from A to B. That takes two writes, one after the other.', do: [[.3, start('0')]], secs: 3.4, is: (x) => x.value('A', 9) === 50 && x.value('B', 9) === 150 },
    { t: 'Ben adds up', s: 'In between, Ben reads both accounts. He gets 50 and 100, and each of them is the **newest** number.', do: [[.3, start('1')]], secs: 3.2, is: (x) => x.txs[1].ops.map((o) => o.val).join() === '50,100' && judge(x.txs).line },
    { t: 'One after the other?', key: 1, bad: 1, s: '**In neither.** One after the other, he always counts 200. Ben counted 150: his answer has no place.', do: [[.4, lay(0)], [2, lay(1)]], secs: 3.6, is: (x) => !judge(x.txs).some && tried(x).every((r) => !r.ok && r.got[0] + r.got[1] === 200) && total(x.txs[1]) === 150,
      ask: { q: 'He got 50 and 100. In which order could the two have run, one after the other, so that he gets this?', options: [{ t: 'Anna, then Ben', no: 'then he gets 50 and 150' }, { t: 'Ben, then Anna', no: 'then he gets 100 and 100' }, { t: 'In neither' }], right: () => { const b = two(MEET, now1), k = tried(b).findIndex((r) => r.ok); return k < 0 ? 2 : k; } } },
    { t: 'Let him wait', s: 'Now Ben waits until Anna is done. The answers are the same as one after the other: that is **serializable**.', do: [[0, (x) => { Object.assign(x, two(MEET, { ...now1, how: 'wait' }), { born: { 0: x.t - 9 } }); }], [.4, start('1')], [2.2, lay(0)]], secs: 3.6, is: (x) => judge(x.txs).some && tried(x)[0].ok && total(x.txs[1]) === 200 && x.waited > 3 },
  ] },
  { name: 'Some order, or the real one?', hook: 'Some order explains the answers. Is it the order on the clock?', start: () => two(LATER, now2, { hide: { 1: 1 } }), steps: [
    { t: 'Anna is done', s: 'Now Anna is done, and her answer is there: saved. Two seconds later Ben asks, and he reads from a copy.', do: [[.2, start('0')], [2.2, start('1')]], secs: 4, is: (x) => Math.abs(x.txs[1].from - x.txs[0].to - 2) < 1e-6 },
    { t: 'An old answer', key: 1, s: '**Yes.** In the order Ben, then Anna he gets exactly this. Nobody promised that it is the order on the clock.', do: [[.2, (x) => { x.hide = {}; x.ring('hit'); }], [1.2, lay(1)]], secs: 3, is: (x) => judge(x.txs).some && tried(x)[1].ok && !tried(x)[0].ok && total(x.txs[1]) === 200 && x.txs[1].ops[0].val === 100,
      ask: { q: 'The copy is behind: Ben still gets 100 and 100. Is that serializable?', options: [{ t: 'Yes' }, { t: 'No, these numbers are old', no: 'some order is enough, also Ben first' }], right: () => (judge(two(LATER, now2).txs).some ? 0 : 1) } },
    { t: 'The clock disagrees', key: 1, bad: 1, s: 'But it is **not linearizable**. Account A was at 50 for a long time when he asked, and he still got 100.', do: [[.3, (x) => { x.old = 1; x.ring('no'); }]], secs: 2.8, is: (x) => !judge(x.txs).line && judge(x.txs).some },
    { t: 'One order, and by the clock', s: '**Strict serializable** promises both: one after the other, in an order that follows the clock. He gets 50 and 150.', do: [[0, (x) => { Object.assign(x, two(LATER, { ...now2, how: 'newest' }), { born: { 0: x.t - 9 }, old: 0 }); }], [.4, start('1')], [2, lay(0)]], secs: 3.4, is: (x) => { const j = judge(x.txs); return j.line && j.some && j.clock && x.txs[1].ops.map((o) => o.val).join() === '50,150'; } },
  ] },
  { name: 'What it costs', hook: 'Both promises cost time. Where does the time go?', start: price, live: (x, dt) => { if (x.kind === 'cost') run(x, dt); }, steps: [
    { t: 'The copy next door', s: 'An example: Ben reads from a copy nearby, and that takes 4 ms. Nobody asks whether it is still the newest number.', do: [[.4, read(0)]], secs: 2, until: (x) => x.ms[0] >= cost(0), is: () => cost(0) === 4 },
    { t: 'The leader asks first', key: 1, s: 'The leader has the newest number. But it first asks a majority whether it is still the leader: **100 ms**.', do: [[.3, read(1)]], secs: 2, until: (x) => x.ms[1] >= cost(1), is: () => cost(1) === 100 },
    { t: 'Or it trusts its clock', s: 'With a lease, the leader may answer alone for a while: 80 ms. It works as long as the clocks are right.', do: [[.3, read(2)]], secs: 2, until: (x) => x.ms[2] >= cost(2), is: () => cost(2) === 80 },
    { t: 'Start again', s: 'Transactions pay too: when two get in each other’s way, one has to wait, or it is stopped and starts again.', do: [[0, (x) => Object.assign(x, again())], [.3, start('0')], [1.1, start('1')], [3.2, start('2')]], secs: 5, is: (x) => x.kind === 'two' && orders(x.txs.filter((t) => !t.stop), START, { clock: true }).ok && x.log.A.at(-1)[1] + x.log.B.at(-1)[1] === 200 },
  ] },
];
export const story = proves(CHAPTERS);

/* ---------- Break it: Anna moves money again and again, Ben and Cleo look ---------- */
export const plan = (seed, moves) => { const r = dice(seed), l = []; let t = .3 + r() * .8; for (let k = 0; k < moves; k++) { l.push({ who: 0, kind: 'move', at: +t.toFixed(1), n: 10 * (1 + Math.floor(r() * 4)) }); t += 2.5 + r() * .9; } for (const who of [1, 2]) { let u = .6 + r() * 2.2; for (let k = 0; k < 2; k++) { l.push({ who, kind: 'look', at: +u.toFixed(1) }); u += 3 + r() * 3.4; } } return l; };
const crowd = (l, v) => { const b = bank(l, { how: v.how, lag: v.lag, gap: v.gap, len: .7 }), j = judge(b.txs), states = [START]; b.txs.filter((t) => t.kind === 'move').sort((a, c) => a.go - c.go).forEach((t) => states.push(alone(t, states.at(-1)).state)); const lost = b.txs.filter((t) => t.kind === 'look' && !states.some((s) => s.A === t.ops[0].val && s.B === t.ops[1].val)); /* the money that a look has seen too late */ const late = b.txs.filter((t) => t.kind === 'look').map((t) => { const m = b.txs.filter((q) => q.kind === 'move' && q.to < t.from).at(-1); return m && t.ops[0].m < m.to ? [t, m] : null; }).filter(Boolean);
  return { kind: 'two', free: 1, rows: [0, 1, 2], keys: ['A', 'B'], span: [0, 12.4], lag: v.how === 'copy' ? v.lag : 0, first: START, ...b, judge: j, lost, late, order: orders(b.txs.filter((t) => !lost.includes(t)), START, { clock: j.clock }).good[0] || [], born: {}, hide: {}, card: [] }; };

/* ---------- the scene ---------- */
export default {
  id: 'linearizability-vs-serializability', rule: 'One promise is about a single thing and the clock. The other is about transactions and some order.', made: 'A simulation. A small program looks for an order that fits',
  create({ ring, mini }) {
    const st = createStory(CHAPTERS, { ring }); let v = {}, spot = [], seed = 5, list = [];
    const begin = () => { list = plan(seed, v.moves); play(); }, play = (still) => { const x = crowd(list, v); st.open(x, (y) => { for (const t of y.txs) if (y.born[t.id] === undefined && y.t * 3 >= t.from) { y.born[t.id] = y.t; y.ring('step', .2 + t.who * .25, 'soft'); } if (!y.over && y.t * 3 > y.span[1]) { y.over = y.t; y.ring(y.judge.line && y.judge.some ? 'hit' : 'no'); } }); if (still) for (const t of st.x.txs) st.x.born[t.id] = -9; };
    if (mini) { const x = { kind: 'mini', ops: [], next: [0, .6, 1.1], r: dice(4), t: 0 }; stream(x); st.open(x, stream); }
    const verdict = (x) => (x.kind === 'two' && !x.again ? judge(done(x).txs.filter((t) => !x.hide[t.id])) : null), yes = (b) => (b ? 'yes' : 'no');
    const scene = {
      chapters: st.chapters, follow: st.follow, tick: st.tick, get rest() { return st.rest; }, close: 'Linearizable: one thing, by the clock. Serializable: many things, in some order. Ask which one a database means.',
      facts() { const x = st.x; if (x.kind === 'one') return x.knows ? [['Moments tried', PLACES.length], ['Fit all answers', fitting(x.ops)]] : [['Requests', x.ops.length]]; if (x.kind === 'cost') return x.k < 0 ? [] : [['Ben waits', `${Math.round(x.ms[x.k])} ms`]]; if (x.left) return [['On call at the end', x.left.length]]; const j = x.free ? x.judge : verdict(x); return j ? [['Linearizable', yes(j.line)], ['Serializable', yes(j.some)]] : [['Stopped', x.born[1] === undefined ? 0 : 1], ['A and B together', 200]]; },

      lead: 'Anna moves money, Ben and Cleo add up. Which promises does each kind of database keep?',
      knobs: [
        { kind: 'dial', id: 'moves', name: 'Moves', value: 3, min: 1, max: 4, step: 1 },
        { kind: 'dial', id: 'gap', name: 'Gap in a move', value: 1, list: [0, .5, 1, 1.5], show: (n) => `${n} s` },
        { kind: 'dial', id: 'lag', name: 'Copy is behind', value: 2, list: [0, 1, 2, 3, 4], show: (n) => `${n} s` },
        { kind: 'pick', id: 'how', name: 'What the database does', value: 'copy', options: [['copy', 'reads from a copy'], ['newest', 'always the newest number'], ['wait', 'one after the other']] },
        { kind: 'do', id: 'new', name: 'Another run', what: 'other times, other sums' },
      ],
      free(q) { v = { ...q }; seed = 5; begin(); }, set(q, id) { const old = v; v = { ...q }; if (id === '*' || old.moves !== v.moves) begin(); else play(); },
      press(id) {
        if (id === 'new') { seed++; begin(); return undefined; } const x = st.x, t = x.txs.find((q) => q.id === id), who = NAME[t.who], shift = (d) => () => { list = list.map((q, i) => (String(i) === id ? { ...q, at: clamp(+(q.at + d).toFixed(1), .1, 9.4) } : q)); play(1); st.x.hot = id; };
        return { name: t.kind === 'move' ? `${who} moves ${t.n} from A to B` : `${who} adds up`, what: t.kind === 'move' ? `Asked in second ${t.from.toFixed(1)}, done in second ${t.to.toFixed(1)}. ${t.wait > .05 ? `She waited ${t.wait.toFixed(1)} s.` : ''}` : `Asked in second ${t.from.toFixed(1)}, got ${t.ops[0].val} and ${t.ops[1].val}: together ${total(t)}. ${t.wait > .05 ? `Waited ${t.wait.toFixed(1)} s.` : ''}`, acts: [['One second earlier', shift(-1)], ['One second later', shift(1)]] };
      },
      tell() {
        const x = st.x, j = x.judge, go = { copy: ['Read from a copy', (d) => d.put('how', 'copy')], newest: ['Always the newest', (d) => d.put('how', 'newest')], wait: ['One after the other', (d) => d.put('how', 'wait')] };
        if (!j.some) { const t = x.lost[0]; return { text: `${NAME[t.who]} got ${t.ops[0].val} and ${t.ops[1].val}, together ${total(t)}. Each number was the newest one, but no order gives both: **not serializable**.`, bad: true, acts: [go.wait, go.copy] }; }
        if (!j.line) { const [t, m] = x.late.at(-1); return { text: `${NAME[t.who]} got ${t.ops[0].val} and ${t.ops[1].val}. Some order explains it. But Anna had changed both ${(t.from - m.to).toFixed(1)} s before: **not linearizable**.`, bad: true, acts: [go.newest, go.wait] }; }
        if (v.how === 'wait') return { text: `One order explains everything, and it follows the clock. The price: together they have waited ${x.waited.toFixed(1)} s.`, acts: [go.newest, go.copy] };
        return { text: `This time all answers fit into one order, and it follows the clock. ${v.how === 'newest' ? 'Luck: nobody looked in the middle of a move.' : 'Luck: nobody looked right after a move.'}`, acts: [['Another run', () => scene.press('new')], v.how === 'newest' ? go.copy : go.newest] };
      },
      meters() { const x = st.x; return [['Linearizable', yes(x.judge.line), !x.judge.line], ['Serializable', yes(x.judge.some), !x.judge.some], ['Waited', `${x.waited.toFixed(1)} s`]]; },
      spots: () => spot,

      mission: {
        name: 'A clean picture for everybody', say: 'Two doctors are on call tonight. Anyone may go home, as long as one of them stays.', tempt: 'Give every transaction a **snapshot**: the data of one single moment, with nothing half done. It counts who is on call, and signs one off if there are two. So one always stays.', goal: 'Find times after which nobody is on call. Anna starts in second 1.',
        knobs: [{ kind: 'dial', id: 'ben', name: 'Ben starts in second', value: 6, min: 0, max: 8, step: 1 }, { kind: 'dial', id: 'len', name: 'Each one takes', value: 2, min: 1, max: 4, step: 1, show: (n) => `${n} s` }],
        check(q) { const r = ward(q); if (r.left.length) { const h = r.left[0] === 'Ben' ? 'Anna' : 'Ben'; return { ok: 'same', said: `${h} went home first. ${r.left[0]} saw only one on call, and stays.` }; } return { ok: 'broken', said: 'Both snapshots show two on call, so both go home. In no order, one after the other, does that happen.' }; },
        watch: (q) => `Anna starts in second 1, Ben in second ${q.ben}. Each one takes ${q.len} s.`, hint: 'A snapshot shows the moment of the start. What does Ben see when he starts before Anna is done?',
        why: 'Every snapshot was clean, and still the result is wrong: each of them changed what the other had read. This is called write skew. A serializable database stops one of the two, and it has to start again.', breaks: { ben: 2, len: 3 },
      },
      stand(q) { st.open(night(q), () => {}); }, trial(q, instant) { st.play(night(q), { do: [[.1, (x) => { x.go = x.t; }]], secs: 13 / 2.6 + .9, live: (x) => { for (const t of x.txs) if (x.born[t.id] === undefined && x.go !== undefined && (x.t - x.go) * 2.6 >= t.from) { x.born[t.id] = x.t; x.ring('step', .3 + .3 * t.who); } } }, instant); },
      draw(p) { const x = st.x; if (!x) return; spot = []; if (x.kind === 'mini') tile(p, x); else if (x.kind === 'one') single(p, x); else if (x.kind === 'cost') prices(p, x); else if (x.left) doctors(p, x); else pair(p, x); },
    };
    const night = (q) => { const r = ward(q); return { kind: 'two', rows: [0, 1], keys: ['Anna', 'Ben'], span: [0, 13], lag: 0, ...r, born: {}, hide: {}, card: [] }; };

    /* ---------- the drawing ---------- */
    const say = (g, t, x, y, size, { c = PAPER, align = 'center', w = 700, a = 1 } = {}) => { g.font = `${w} ${size}px ${FONT}`; g.textAlign = align; g.lineJoin = 'round'; g.lineWidth = size * .2; g.strokeStyle = 'rgba(5,10,16,.82)'; g.globalAlpha = a; g.strokeText(t, x, y); g.fillStyle = css(c); g.fillText(t, x, y); g.globalAlpha = 1; };
    const wide = (g, t, size, w = 700) => { g.font = `${w} ${size}px ${FONT}`; return g.measureText(t).width; };
    const slab = (g, x, y, w, h, r, fill, edge, lw = 1.4) => { if (w <= 0) return; g.beginPath(); g.roundRect(x, y, w, h, Math.min(r, w / 2)); if (fill) { g.fillStyle = fill; g.fill(); } if (edge) { g.strokeStyle = edge; g.lineWidth = lw; g.stroke(); } };
    const axis = (p, x) => { const S = p.slim, L = S ? 47 : 108, R = p.w - (S ? 8 : 24), [a, b] = x.span; return { L, R, T: (t) => L + (t - a) / (b - a) * (R - L) }; };
    function people(p, rows, L, R, y0, rh) { rows.forEach((i, k) => { const y = y0 + (k + .5) * rh; p.word('n' + i, p.slim ? 5 : 16, y + (p.slim ? 5 : 7), NAME[i], { size: p.slim ? 15 : 20, weight: 750, color: SOFT[i] }); p.raw((g) => { g.strokeStyle = css(SOFT[i], .22); g.lineWidth = 2; g.beginPath(); g.moveTo(L, y); g.lineTo(R, y); g.stroke(); }); }); }

    /* one number: the ground is the number itself, and the yellow line is the moment of the change */
    function single(p, x) {
      const { w, h, slim: S } = p, { L, R, T } = axis(p, x), top = S ? 4 : 14, foot = h - (S ? 4 : 14), rh = (h - (S ? 72 : 138)) / 3, bh = S ? Math.min(40, rh - 12) : 54, wrote = x.ops.some((o) => o.kind === 'w'), cut = x.knows && wrote ? T(x.cut) : R;
      p.raw((g) => {
        const zone = (a, b, c, t) => { if (b - a < 2) return; const f = g.createLinearGradient(0, top, 0, foot); f.addColorStop(0, css(c, .16)); f.addColorStop(1, css(c, .62)); slab(g, a, top, b - a, foot - top, S ? 6 : 10, f); if (b - a > (S ? 26 : 60)) say(g, t, clamp((a + b) / 2, a + 20, b - 20), foot - (S ? 14 : 30), S ? 40 : 76, { w: 800 }); }; zone(L, cut - (x.knows ? 1.5 : 0), TINT.A[0], '0'); if (x.knows && wrote) zone(cut + 1.5, R, TINT.A[1], '1');
      });
      if (!S) p.word('num', 14, foot - 40, 'The number', { size: 16, weight: 600, color: PAPER }); people(p, [0, 1, 2], L, R, top, rh);
      p.raw((g) => {
        if (x.knows && wrote) { g.strokeStyle = css(YELLOW, .95); g.lineWidth = S ? 2 : 2.6; g.beginPath(); g.moveTo(cut, top); g.lineTo(cut, foot); g.stroke(); }
        for (const o of x.ops) {
          const grow = ease(clamp((x.t - x.born[o.id]) / (o.kind === 'w' ? 1.5 : .8))), y = top + (o.who + .5) * rh - bh / 2, a = T(o.from), b = T(lerp(o.from, o.to, grow)), over = grow >= 1, bad = x.knows && o.kind === 'r' && over && !suits(o, x.cut) && !x.flip, tint = o.kind === 'r' && over ? TINT.A[o.val] : [48, 62, 78];
          if (o.kind === 'w' && x.knows && over) { g.save(); g.beginPath(); g.roundRect(a, y, b - a, bh, S ? 6 : 9); g.clip(); g.fillStyle = css(TINT.A[0]); g.fillRect(a, y, cut - a, bh); g.fillStyle = css(TINT.A[1]); g.fillRect(cut, y, b - cut, bh); g.restore(); slab(g, a, y, b - a, bh, S ? 6 : 9, null, css(YELLOW, .9), 2); }
          else slab(g, a, y, b - a, bh, S ? 6 : 9, css(bad ? [122, 48, 42] : tint), css(bad ? CORAL : blend(tint, PAPER, .45)), bad ? 3 : 1.6);
          const long = o.kind === 'w' ? 'writes 1' : over ? `gets ${o.val}` : 'reads', size = S ? 16 : 22; if (b - a > wide(g, long, size) + 8) say(g, long, o.kind === 'w' && x.knows && !S ? clamp((a + b) / 2, a + 60, b - 60) : (a + b) / 2, y + bh / 2 + size * .35, size); else if (over) say(g, String(o.val), (a + b) / 2, y + bh / 2 + (S ? 7 : 9), S ? 20 : 26);
          if (x.knows && over && o.kind === 'r') { const [u, v2] = room(o, x.cut), m = bad ? null : T((u + v2) / 2); if (m !== null) { g.fillStyle = css(YELLOW); g.beginPath(); g.arc(m, y + bh, S ? 5 : 7, 0, 7); g.fill(); g.strokeStyle = 'rgba(5,10,16,.85)'; g.lineWidth = 2; g.stroke(); } else { const r = S ? 6 : 9, X = b - 2, Y = y; g.fillStyle = css(CORAL); g.beginPath(); g.arc(X, Y, r + 3, 0, 7); g.fill(); g.strokeStyle = 'rgba(30,8,6,.95)'; g.lineWidth = 2.6; g.beginPath(); g.moveTo(X - r * .5, Y - r * .5); g.lineTo(X + r * .5, Y + r * .5); g.moveTo(X + r * .5, Y - r * .5); g.lineTo(X - r * .5, Y + r * .5); g.stroke(); } }
        }
        if (x.knows && wrote) { const y = top + .5 * rh + bh / 2; g.fillStyle = css(YELLOW); g.beginPath(); g.arc(cut, y, S ? 6 : 8.5, 0, 7); g.fill(); g.strokeStyle = 'rgba(5,10,16,.85)'; g.lineWidth = 2; g.stroke(); }
      });
      if (x.hunt) p.light(cut, top + .5 * rh, S ? 26 : 48, YELLOW, .5);
    }

    /* a transaction as a box with its requests in it. seen: how much of it has already happened */
    const edge = (x, t) => (x.born[t.id] === undefined ? null : lerp(t.from, t.to, ease(clamp((x.t - x.born[t.id]) / (x.free ? (t.to - t.from) / 3 : x.left ? (t.to - t.from) / 2.6 : 1.5)))));
    const nth = (x, key, m) => x.log[key].filter(([t]) => t <= m + 1e-9).length - 1, color = (x, key, n) => (x.left ? DUTY : TINT[key])[Math.max(0, n) % (x.left ? 2 : 5)];
    function strips(p, x, T, L, R, y0, sh, gap) {
      const S = p.slim, long = x.left; x.keys.forEach((k, i) => {
        const over = x.txs.flatMap((t) => (t.ops || []).filter((o) => x.keys.indexOf(o.key) > i).map((o) => T(o.m))), y = y0 + i * (sh + gap), shown = x.log[k].filter(([m], n) => n === 0 || x.txs.some((t) => { const e = edge(x, t); return e !== null && t.ops.some((o) => o.kind === 'w' && o.key === k && Math.abs(o.m - m) < 1e-6) && e >= m - 1e-6; }));
        if (long) p.word('k' + k, S ? 5 : 16, y + sh / 2 + (S ? 5 : 6), S ? k : `${k} is`, { size: S ? 14 : 17, color: PAPER, weight: 600 }); else p.word('k' + k, S ? 5 : 16, y + sh / 2 + (S ? 5 : 6), S ? `${k}` : `Account ${k}`, { size: S ? 16 : 17, color: PAPER, weight: 650 });
        p.raw((g) => shown.forEach(([m, val], n) => { const a = n ? T(m) : L, b = n + 1 < shown.length ? T(shown[n + 1][0]) : R; slab(g, a, y, b - a - 1.5, sh, S ? 4 : 6, css(color(x, k, n))); const size = S ? 15 : 20, t = String(val), half = wide(g, t, size) / 2; if (b - a > half * 2 + 6) say(g, t, [.5, .36, .64, .25, .75].map((u) => a + (b - a) * u).find((X) => X - a > half + 3 && b - X > half + 3 && over.every((m2) => Math.abs(m2 - X) > half + 4)) ?? (a + b) / 2, y + sh / 2 + size * .35, size); }));
      });
    }
    /* what both accounts hold together: while money is on its way, it is missing */
    function both(p, x, T, L, R, y, sh) {
      const cuts = [L], sums = [200], at = { A: 100, B: 100 }; x.keys.flatMap((k) => x.log[k].slice(1).map(([m, val]) => ({ k, m, val }))).sort((a, b) => a.m - b.m).filter((q) => x.txs.some((t) => { const e = edge(x, t); return e !== null && e >= q.m - 1e-6 && t.ops.some((o) => o.kind === 'w' && o.key === q.k && Math.abs(o.m - q.m) < 1e-6); })).forEach((q) => { at[q.k] = q.val; const n = at.A + at.B; if (Math.abs(cuts.at(-1) - T(q.m)) < 1) sums[sums.length - 1] = n; else { cuts.push(T(q.m)); sums.push(n); } });
      p.word('tog', 16, y + sh / 2 + 6, 'Together', { size: 17, color: PAPER, weight: 650 }); p.raw((g) => cuts.forEach((a, i) => { const b = cuts[i + 1] ?? R, n = sums[i]; if (b - a < 2) return; slab(g, a, y, b - a - 1.5, sh, 6, css(n === 200 ? [38, 50, 64] : [104, 46, 40])); if (b - a > 46) say(g, String(n), (a + b) / 2, y + sh / 2 + 7, 20, { c: n === 200 ? PAPER : CORAL }); }));
    }
    /* from a request down to the number it has used. A copy that is behind shows an older place in time */
    const down = (g, a, b, y1, y2, c, S) => { g.strokeStyle = css(c, .9); g.lineWidth = S ? 1.4 : 2; g.setLineDash([S ? 3 : 5, S ? 3 : 4]); g.beginPath(); g.moveTo(a, y1); g.lineTo(b, y2); g.stroke(); g.setLineDash([]); g.fillStyle = css(c); g.beginPath(); g.arc(b, y2, S ? 3 : 4.5, 0, 7); g.fill(); };
    function boxes(p, x, T, y0, rh, bh, ys) {
      const S = p.slim, wrong = new Set((x.lost || []).map((t) => t.id)), stale = new Set((x.late || []).map(([t]) => t.id)), at = {};
      for (const t of x.txs) {
        const e = edge(x, t); if (e === null) continue; const y = y0 + (x.rows.indexOf(t.who) + .5) * rh - bh / 2, a = T(t.from), b = T(e), over = e >= t.to - 1e-6, bad = over && (t.stop || (x.free && x.over && (wrong.has(t.id) || stale.has(t.id))) || (x.old && t.kind === 'look')), pad = S ? 3 : 6, sum = t.kind === 'look' && over && !x.hide[t.id] ? total(t) : null; at[t.id] = { x: (T(t.from) + T(t.to)) / 2, y: y + bh / 2, a, b: T(t.to), y0: y, y1: y + bh };
        p.raw((g) => {
          slab(g, a, y, b - a, bh, S ? 6 : 10, css(bad ? [70, 30, 30] : [20, 31, 43], .92), css(bad ? CORAL : x.hot === t.id ? YELLOW : SOFT[t.who], bad || x.hot === t.id ? 1 : .75), bad || x.hot === t.id ? 2.8 : 1.6);
          if (t.wait > .05) { const u = Math.min(b, T(t.go)); g.save(); g.beginPath(); g.roundRect(a, y, u - a, bh, S ? 6 : 10); g.clip(); g.strokeStyle = css(SUB, .4); g.lineWidth = 2; for (let k = a - bh; k < u; k += S ? 8 : 12) { g.beginPath(); g.moveTo(k, y + bh); g.lineTo(k + bh, y); g.stroke(); } g.restore(); if (u - a > wide(g, 'waits', S ? 14 : 18) + 8) say(g, 'waits', (a + u) / 2, y + bh / 2 + 6, S ? 14 : 18, { c: SUB }); }
          if (t.stop) { const m = [(a + b) / 2, y + bh / 2]; if (b - a > wide(g, 'stopped', S ? 14 : 19) + 6) say(g, 'stopped', m[0], m[1] + 6, S ? 14 : 19, { c: over ? CORAL : PAPER }); return; }
          for (const o of t.ops) {
            const u = T(o.from) + (o === t.ops[0] ? pad * .4 : 0), w2 = Math.min(b, T(o.m > o.to + 1e-6 || x.lag && o.kind === 'w' ? o.from + (t.to - t.go) * .42 : o.to)) - u - pad * .4, H = bh - pad * 2, Y = y + pad; if (w2 < 3) continue; const ready = e >= Math.min(o.to, t.to) - 1e-6 && !x.hide[t.id], n = nth(x, o.key, o.m), c = ready ? color(x, o.key, n) : [48, 62, 78];
            if (o.kind === 'w' && ready) { const f = g.createLinearGradient(u, 0, u + w2, 0); f.addColorStop(0, css(color(x, o.key, n - 1))); f.addColorStop(.5, css(color(x, o.key, n - 1))); f.addColorStop(.56, css(c)); f.addColorStop(1, css(c)); slab(g, u, Y, w2, H, S ? 4 : 7, f, css(blend(c, PAPER, .4))); } else slab(g, u, Y, w2, H, S ? 4 : 7, css(c), css(blend(c, PAPER, .4)));
            const s1 = S ? 14 : 15.5, s2 = [S ? 15 : 22, S ? 14 : 17].find((q) => wide(g, ready ? String(o.val) : '?', q, 750) < w2 - 3) || (S ? 14 : 17), name = x.free && S ? '' : [`${o.kind === 'w' ? 'writes' : 'reads'} ${o.key}`, o.key].find((q) => wide(g, q, s1, 600) < w2 - 3), val = x.free && S ? '' : ready ? String(o.val) : '?'; if (H > s1 + s2 + 1) { if (name) say(g, name, u + w2 / 2, Y + s1 + (S ? -1 : 1), s1, { w: 600 }); if (wide(g, val, s2) < w2 - 1) say(g, val, u + w2 / 2, Y + H - (S ? 4 : 6), s2, { w: 750 }); } else if (wide(g, val, s2) < w2 - 1) say(g, val, u + w2 / 2, Y + H / 2 + s2 * .35, s2, { w: 750 });
          }
        });
        /* the lines to the accounts */
        if (!t.stop && !(x.free && S)) p.raw((g) => { g.globalAlpha = x.free ? .55 : 1; for (const o of t.ops) if (e >= Math.min(o.to, t.to) - 1e-6 && !x.hide[t.id] && (o.kind === 'r' || !x.free)) { const s = ys[x.keys.indexOf(o.key)], from = T(clamp(o.m, o.from, Math.min(o.to, t.to))); down(g, from, Math.max(T(o.m), T(0) + 5), y + bh, s, o.kind === 'w' ? YELLOW : x.lag && o.m < t.from ? CORAL : BLUE, S); } });
        if (x.free) spot.push({ id: t.id, label: `${NAME[t.who]} ${t.kind === 'move' ? 'moves money' : 'adds up'} in second ${t.from.toFixed(1)}`, x: a, y, w: Math.max(12, T(t.to) - a), h: bh });
        if (x.free && sum !== null && x.over) { const X = T(t.to) + (S ? 3 : 7); p.raw((g) => say(g, String(sum), Math.min(X, p.w - (S ? 28 : 40)), y + bh / 2 + (S ? 5 : 7), S ? 15 : 20, { align: 'left', c: sum === 200 ? SUB : CORAL, w: 750 })); }
      }
      return at;
    }

    /* two accounts, a few transactions, and below them the orders that were tried */
    function pair(p, x) {
      const { w, h, slim: S } = p, { L, R, T } = axis(p, x), n = x.rows.length, F = x.free, rh = S ? (F ? (h - 122) / 3 : x.again ? 70 : Math.min(47, (h - 140) / 2)) : F ? (h - 192) / 3 : x.again ? 116 : 86, top = S ? 2 : 8, sh = S ? (F ? 21 : x.again ? 38 : 24) : F ? 30 : x.again ? 46 : 32, gap = S ? 3 : 7, K = F || S ? 2 : 3, y1 = top + n * rh + (S ? 3 : 10), bh = S ? Math.min(x.again ? 50 : 41, rh - 5) : Math.min(76, rh - 16), ys = [y1, y1 + sh + gap];
      people(p, x.rows, L, R, top, rh); strips(p, x, T, L, R, y1, sh, gap); if (K === 3) both(p, x, T, L, R, y1 + 2 * (sh + gap), sh); const at = boxes(p, x, T, top, rh, bh, ys), y2 = y1 + K * (sh + gap) + (S ? 6 : 12); if (F) { row(p, x, at, y2, L); return; } if (x.again) return;
      /* two cards: Anna first, Ben first */
      const cw = (w - (S ? 14 : 44)) / 2, ch = h - y2 - (S ? 3 : 12); tried(x).forEach((r, k) => {
        if (x.card[k] === undefined) return; const cx = (S ? 4 : 16) + k * (cw + (S ? 6 : 12)), u = clamp((x.t - x.card[k]) / 1.1), done2 = u >= 1, bw = S ? 48 : 84, bh2 = S ? 26 : 42, by = y2 + (S ? 8 : (ch - bh2) / 2);
        p.plate('c' + k, cx, y2, cw, ch, { r: S ? 8 : 12, see: .75, warm: done2 && r.ok ? 1 : 0, bad: done2 && !r.ok ? 1 : 0, from: { y: y2 + 30 } });
        r.order.forEach((id, i) => { const t = x.txs.find((q) => q.id === id), f = at[id]; p.cell(`o${k}${id}`, cx + (S ? 7 : 16) + i * (bw + (S ? 4 : 8)), by, bw, bh2, NAME[t.who], { tint: SOFT[t.who].map((c) => c * .42), size: S ? 14 : 19, weight: 700, thick: S ? 2 : 4, from: f ? { x: f.x - bw / 2, y: f.y - bh2 / 2 } : undefined, stiff: 90 }); });
        const X = cx + (S ? 8 : 16 + 2 * (bw + 8) + 10); if (u > .45) { if (S) { p.word('g' + k, X, by + 45, 'Ben gets', { size: 14 }); p.word('v' + k, X, by + 63, r.got.join(' and '), { size: 16, weight: 750, color: PAPER }); } else { p.word('g' + k, X, y2 + ch / 2 - 12, 'Ben gets', { size: 17 }); p.word('v' + k, X, y2 + ch / 2 + 17, r.got.join(' and '), { size: 23, weight: 750, color: PAPER }); } }
        if (done2) mark(p, cx + cw - (S ? 17 : 27), S ? by + 13 : y2 + ch / 2, S ? 10 : 16, r.ok);
      });
    }
    const mark = (p, x, y, r, ok) => p.raw((g) => { g.fillStyle = css(ok ? YELLOW : CORAL); g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.strokeStyle = 'rgba(16,22,30,.95)'; g.lineWidth = r * .24; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); if (ok) { g.moveTo(x - r * .45, y + r * .02); g.lineTo(x - r * .1, y + r * .38); g.lineTo(x + r * .48, y - r * .36); } else { g.moveTo(x - r * .36, y - r * .36); g.lineTo(x + r * .36, y + r * .36); g.moveTo(x + r * .36, y - r * .36); g.lineTo(x - r * .36, y + r * .36); } g.stroke(); });

    /* the order that was found, as a row, and a light that walks through it. To the left means: against the clock */
    function row(p, x, at, y, L) {
      const { w, h, slim: S } = p; if (!x.over) { p.word('try', S ? 5 : 16, y + (h - y) / 2, S ? 'Looking for an order' : 'The program looks for an order, one after the other', { size: S ? 15 : 18 }); return; }
      const ids = [...x.order, ...x.lost.map((t) => t.id)], n = ids.length, x0 = S ? 4 : 108, bw = (w - x0 - (S ? 4 : 24)) / Math.max(n, 6), bh = Math.min(S ? 32 : 54, h - y - (S ? 6 : 12)), by = y + (h - y - bh) / 2 - (S ? 1 : 2), age = x.t - x.over; if (!S) { p.word('ord', 14, by + bh / 2 - 3, x.lost.length ? 'No place for' : x.judge.clock ? 'The order,' : 'An order', { size: 16, color: PAPER, weight: 600 }); p.word('ord2', 14, by + bh / 2 + 17, x.lost.length ? 'the red one' : x.judge.clock ? 'by the clock' : 'that fits', { size: 16, color: PAPER, weight: 600 }); }
      const u = (age * 1.15) % (x.order.length + 1.2), now = Math.min(x.order.length - 1, Math.floor(u)); ids.forEach((id, i) => { const t = x.txs.find((q) => q.id === id), lost = x.lost.includes(t), f = at[id], here = !lost && i === now; if (!f || age < i * .09) return; const what = t.kind === 'move' ? `moves ${t.n}` : `${t.ops[0].val}, ${t.ops[1].val}`; if (S) p.cell('o' + id, x0 + i * bw, by, bw - 3, bh, NAME[t.who], { tint: SOFT[t.who].map((c) => c * .42), size: 14, weight: 700, thick: 2, bad: lost ? 1 : 0, warm: here ? 1 : 0, from: { x: f.x - bw / 2, y: f.y - bh / 2 } }); else p.chip('o' + id, x0 + i * bw, by, bw - 6, bh, NAME[t.who], what, { tint: SOFT[t.who].map((c) => c * .42), size: 17, bad: lost ? 1 : 0, warm: here ? 1 : 0, from: { x: f.x - bw / 2, y: f.y - bh / 2 } }); });
      if (x.order.length > 1 && now >= 0) { const a = at[x.order[now]], b = at[x.order[now + 1]], part = u - Math.floor(u); if (a) p.raw((g) => { g.strokeStyle = css(YELLOW, .95); g.lineWidth = S ? 2 : 3; g.beginPath(); g.roundRect(a.a - 2, a.y0 - 2, a.b - a.a + 4, a.y1 - a.y0 + 4, S ? 7 : 11); g.stroke(); }); if (a && b && u < x.order.length - 1 && part > .35) p.comet(arc([a.x, a.y], [b.x, b.y], a.y === b.y ? -26 : 0), ease((part - .35) / .65), b.x < a.x ? CORAL : YELLOW, { r: S ? 9 : 14, tail: .35 }); }
    }

    /* the mission: two doctors, one snapshot each */
    function doctors(p, x) {
      const { h, slim: S } = p, { L, R, T } = axis(p, x), rh = S ? 56 : 92, top = S ? 4 : 14, bh = S ? 40 : 62, sh = S ? 26 : 40, y1 = top + 2 * rh + (S ? 6 : 16), gap = S ? 5 : 9, ys = [y1, y1 + sh + gap]; people(p, [0, 1], L, R, top, rh); strips(p, x, T, L, R, y1, sh, gap);
      for (const t of x.txs) {
        const e = edge(x, t); if (e === null) continue; const y = top + (t.who + .5) * rh - bh / 2, a = T(t.from), b = T(e), over = e >= t.to - 1e-6, words = `${S ? 'saw' : 'sees'} ${t.two ? 2 : 1}${S ? '' : ' on call'}${over ? (t.two ? ', goes home' : ', stays') : ''}`, right = R - T(t.to) > a - L; p.raw((g) => { slab(g, a, y, b - a, bh, S ? 6 : 10, css([30, 46, 62]), css(SOFT[t.who], .9), 2); for (const s of ys) down(g, a, a, y + bh, s, BLUE, S); if (over && t.two) down(g, T(t.to), T(t.to), y + bh, ys[t.who], YELLOW, S); g.fillStyle = css(BLUE); g.beginPath(); g.arc(a, y + bh / 2, S ? 5 : 8, 0, 7); g.fill(); });
        p.word('say' + t.id, right ? T(t.to) + (S ? 6 : 14) : a - (S ? 8 : 16), y + bh / 2 + (S ? 5 : 7), words, { size: S ? 14.5 : 20, weight: 650, color: PAPER, align: right ? 'left' : 'right' });
      }
      /* how many are on call, over time */
      const y3 = y1 + 2 * (sh + gap) + (S ? 6 : 18), H = h - y3 - (S ? 5 : 16), ev = x.txs.filter((t) => t.two).map((t) => ({ m: t.to, t })).filter(({ t }) => { const e = edge(x, t); return e !== null && e >= t.to - 1e-6; }).sort((q, r) => q.m - r.m), cuts = [L, ...ev.map((q) => T(q.m)), R]; p.word('oc', S ? 5 : 16, y3 + H / 2 + 5, S ? 'Both' : 'On call', { size: S ? 14 : 17, color: PAPER, weight: 650 });
      p.raw((g) => cuts.slice(0, -1).forEach((a, i) => { const b = cuts[i + 1], n = 2 - i, c = n ? [52, 72, 92] : [128, 46, 40]; if (b - a < 1) return; slab(g, a, y3, b - a - 1.5, H, S ? 5 : 8, css(c), n ? null : css(CORAL), 2.4); const size = S ? 24 : 40, t = n ? String(n) : 'nobody'; if (b - a > wide(g, t, size) + 6) say(g, t, (a + b) / 2, y3 + H / 2 + size * .35, size, { w: 800, c: n ? PAPER : CORAL }); }));
    }

    /* the price of a read: messages, and a bar for the time */
    function prices(p, x) {
      const { w, h, slim: S } = p, my = S ? 62 : 118, P = { ben: [S ? 32 : 92, my], near: [S ? 94 : 246, my], lead: [w * (S ? .73 : .7), my], peer: [w * (S ? .93 : .925), my - (S ? 26 : 56)], peer2: [w * (S ? .93 : .925), my + (S ? 30 : 58)] }, k = x.k, on = (n) => k >= 0 && KINDS[k].path.some(([a]) => a === n) ? 1 : 0;
      p.edge('e1', ...P.ben, ...P.near, { cable: 1 }); const over = arc(P.ben, P.lead, S ? 30 : 52); p.edge('e2', ...P.ben, ...P.lead, { cable: 1, bend: S ? 30 : 52 }); p.edge('e3', ...P.lead, ...P.peer, { cable: 1 }); p.edge('e4', ...P.lead, ...P.peer2, { cable: 1 });
      unit(p, 'ben', 'people', ...P.ben, { name: 'Ben', on: 1 }); unit(p, 'near', 'db', ...P.near, { name: S ? 'copy' : 'a copy nearby', off: 0, act: .3 }); unit(p, 'lead', 'db', ...P.lead, { name: 'leader', on: on('lead') }); unit(p, 'peer', 'db', ...P.peer, { z: S ? .5 : .85, name: '' }); unit(p, 'peer2', 'db', ...P.peer2, { z: S ? .5 : .85, name: S ? 'others' : 'other copies' });
      if (!S) { p.word('d1', (P.ben[0] + P.near[0]) / 2, my - 16, '2 ms', { size: 16, align: 'center' }); p.word('d2', w * .47, my + 62, '40 ms', { size: 16, align: 'center' }); p.word('d3', (P.lead[0] + P.peer[0]) / 2 - 6, my - 48, '10 ms', { size: 16, align: 'center' }); }
      if (x.leg) { const [a, b, u] = x.leg, back = a !== 'ben' && b === 'ben'; for (const q of a === 'peer' || b === 'peer' ? ['peer', 'peer2'] : ['']) { const A = q && a === 'peer' ? P[q] : P[a], B = q && b === 'peer' ? P[q] : P[b], path = (a === 'ben' && b === 'lead') ? over : (a === 'lead' && b === 'ben') ? (t) => over(1 - t) : line(A, B); p.comet(path, u, back ? YELLOW : BLUE, { r: S ? 10 : 15, tail: .25 }); if (!S || !q) { const [X, Y] = path(clamp(u, .12, .88)); badge(p, a === 'peer' ? 'yes' : b === 'peer' ? 'still?' : back ? 'number' : 'read', X, Y - (S ? 13 : 22), { back: back ? YELLOW : BLUE, size: S ? 14 : 17 }); } } }
      const y0 = S ? 122 : 236, bh = S ? Math.min(40, (h - y0 - 36) / 2) : (h - y0 - 14) / 3, x0 = S ? 6 : 236, full = w - x0 - (S ? 58 : 110); KINDS.forEach((q, i) => {
        const y = y0 + i * bh, ms = x.ms[i], by = S ? y + 19 : y + 10, H = S ? 14 : bh - 24; p.word('kn' + i, S ? 6 : 18, S ? y + 14 : by + H / 2 + 6, q.name, { size: S ? 14.5 : 18, weight: 650, color: ms > 0 ? PAPER : SUB }); p.raw((g) => { slab(g, x0, by, full, H, S ? 4 : 7, 'rgba(255,255,255,.05)'); let a = 0; for (const [from, to, d] of q.path) { const b = Math.min(ms, a + d); if (b > a) slab(g, x0 + a / 100 * full, by, Math.max(2, (b - a) / 100 * full - 1.5), H, S ? 3 : 6, css(from === 'peer' || to === 'peer' ? [170, 120, 40] : i === 0 ? [64, 92, 122] : [46, 104, 150])); a += d; } if (!S && i === 1 && ms > 58) say(g, 'asks around', x0 + .5 * full, by + H / 2 + 6, 16); });
        if (ms > 0) p.num('ms' + i, x0 + Math.max(ms / 100 * full, 0) + (S ? 6 : 12), by + H / 2 + (S ? 5 : 8), ms, { size: S ? 16 : 23, weight: 750, post: ' ms', stiff: 3000, color: i === k ? YELLOW : PAPER });
      });
    }

    /* the tile: requests stream by, the program puts a moment into every bar and joins them */
    function stream(x) {
      const r = x.r, now = x.t * 1.25 + 9; while (Math.min(...x.next) < now + 8) { const from = Math.min(...x.next), i = x.next.indexOf(from), to = from + .9 + r() * 1.7, w = r() < .42; x.ops.push({ i, from, to, m: lerp(from, to, .2 + r() * .6), w, stale: !w && r() < .1 }); x.next[i] = to + .25 + r() * .7; }
      x.ops = x.ops.filter((o) => o.to > now - 9); x.ops.sort((a, b) => a.m - b.m); let ver = x.base || 0; for (const o of x.ops) { if (o.w && !o.v) { o.v = ++ver; } else if (o.w) ver = Math.max(ver, o.v); else o.v ??= ver; } x.base = Math.max(x.base || 0, 0);
    }
    function tile(p, x) {
      const { w, h } = p, now = x.t * 1.25 + 9, X = (t) => w * .72 + (t - now) * 30, rh = (h - 26) / 3, C = [...TINT.A.slice(0, 3), ...TINT.B.slice(0, 3)], c = (v2) => C[v2 % C.length];
      p.raw((g) => {
        const ws = x.ops.filter((o) => o.w && o.m <= now); let a = -40, last = (ws[0]?.v || 1) - 1; for (const o of [...ws, null]) { const b = o ? X(o.m) : w * .72; if (b > a) { g.fillStyle = css(c(last), .3); g.fillRect(a, 5, b - a, h - 10); g.fillStyle = css(c(last)); g.fillRect(a, h - 15, b - a, 9); } a = Math.max(a, b); if (o) last = o.v; }
        for (const o of x.ops) { const u = X(o.from), y = 8 + o.i * rh + 5; if (u > w + 5 || X(o.to) < -5 || o.from > now) continue; const k = o.to <= now, b = Math.min(X(o.to), w * .72), bad = o.stale && k; slab(g, u, y, Math.max(3, b - u), rh - 11, 4, css(bad ? [122, 48, 42] : k ? c(o.w ? o.v : o.v) : [48, 62, 78]), css(bad ? CORAL : blend(c(o.v), PAPER, .45)), 1.4); }
        const dots = x.ops.filter((o) => o.to <= now && !o.stale && X(o.m) > -30); g.strokeStyle = css(YELLOW, .75); g.lineWidth = 1.6; g.beginPath(); dots.forEach((o, i) => { const q = [X(o.m), 8 + (o.i + .5) * rh]; if (i) g.lineTo(...q); else g.moveTo(...q); }); g.stroke(); for (const o of dots) { g.fillStyle = css(YELLOW); g.beginPath(); g.arc(X(o.m), 8 + (o.i + .5) * rh, o.w ? 5 : 3.6, 0, 7); g.fill(); }
      });
      p.light(w * .72, h / 2, 60, YELLOW, .28); p.raw((g) => { g.strokeStyle = css(YELLOW, .5); g.lineWidth = 1.5; g.beginPath(); g.moveTo(w * .72, 4); g.lineTo(w * .72, h - 5); g.stroke(); });
    }
    return scene;
  },
};
