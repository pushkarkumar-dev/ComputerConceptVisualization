/* Nagle's rule and the late answer: two ends of a line. Small pieces wait in a tray behind a barrier, and the answer to them waits for a stopwatch.
   Every packet comes from run/sims/wire.js, and it is drawn to scale: the grey part is its header, 40 bytes. Under it, the same run over time. */
import { createStory, proves, code, badge, small } from '../kit.js';
import { clamp, lerp, ease, css, blend, count, glow, YELLOW, BLUE, CORAL, PAPER, SUB, GREY, TEAL, VIOLET } from '../pen.js';
import { Wire, HEAD, MSS } from '../sims/wire.js';
import { ride, once } from '../sims/pipe.js';

const TEXT = 'hello server', KEY = 100, FAR = 300, IRON = [122, 138, 154], T = { 'part 1': BLUE, 'part 2': VIOLET, request: BLUE, reply: TEAL };
const time = (n) => (n < 9.95 ? `${+n.toFixed(1)} ms` : `${count(Math.round(n))} ms`), tint = (tag) => T[tag] || (tag.startsWith('piece') ? [BLUE, VIOLET][(parseInt(tag.slice(6), 10) + 1) % 2] : YELLOW);

/* slow: milliseconds in one second while something is on the line; quick: while everybody waits */
function fresh(w, view = {}) { const x = { sim: w, pace: 1, speed: 0, slow: 1, quick: 10, from: 0, span: 4, view: 0, rang: 0, sent: 0, out: 0, gate: 0, ...view }; x.view = x.span; return listen(x); }
function listen(x) {
  const w = x.sim; w.tell = (k, p) => {
    const t = x.t ?? 0, ring = (...a) => { if (x.ring && t - x.rang > .12) { x.rang = t; x.ring(...a); } }; if (k === 'send') { x.speed = Math.min(x.speed, x.slow); if (p.side === 'a' && p.n) { x.sent++; x.out += p.n + HEAD; } ring('step', p.n ? .35 : .7, p.n ? 'plain' : 'soft'); } if (k === 'write') x.wrote = t; if (k === 'ring') { x.rung = w.t; ring('off'); } if (k === 'done') { x.last = p; if (x.slow < 30) ring('yes'); }
    if (k === 'arrive' && p.n) { x.came = t; if (p.side === 'a') x.read = (x.read || '') + p.parts.map((q) => q.tag).join(''); }
  }; return x;
}
function flow(x, dt) { const w = x.sim; x.pace = w.fly.size || (w.todo[0]?.at - w.t < x.slow * .12) ? x.slow : x.quick; ride(x, dt); if (x.halt && x.speed < x.slow * .03) x.speed = 0; x.view += (Math.max(x.span, w.t - x.from) - x.view) * (1 - Math.exp(-dt * 5)); const shut = w.nagle && w.a.small > w.a.una ? 1 : 0; x.gate += (shut - x.gate) * (1 - Math.exp(-dt * 11)); }
const go = (slow, aim, o = {}) => ({ do: [[0, (x) => { x.slow = slow; x.aim = aim; x.halt = false; x.sharp = 0; x.stopAt = undefined; Object.assign(x, { quick: slow, ...(typeof o === 'function' ? o(x) : o) }); }]], secs: 1, until: (x) => x.halt && !x.speed });
const another = (x, w, o = {}) => { Object.assign(x, { sim: w, from: 0, sent: 0, out: 0, last: undefined, rung: undefined, read: '', wall: 0, ...o }); x.view = x.span; listen(x); return {}; };

/* ---------- what the simulation says ---------- */
const typed = (o) => new Wire({ rtt: FAR, wait: 0, ...o }).type(TEXT, KEY), letters = (o) => { const w = typed(o); let n = 0; w.tell = (k, p) => { if (k === 'send' && p.side === 'a' && p.n) n++; }; w.run(6000); return n; };
const EACH = once(() => letters({ nagle: false })), RULE = once(() => letters({})), NEAR = once(() => letters({ rtt: 20 }));
const measured = (o, a) => once(() => { const w = new Wire(o).ask({ times: 1, ...a }); w.until(() => w.done); const l = w.log.filter((p) => p.side === 'a' && p.n); return { ms: w.took[0], n: l.length, b: l.reduce((s, p) => s + p.n + HEAD, 0) }; });
const TWO = measured({}, {}), FREE = measured({ nagle: false }, {}), ONE = measured({}, { pieces: [200], names: ['request'] }), BYTES = { pieces: Array(1000).fill(1), names: [], every: .06 }, FLOOD = measured({ nagle: false }, BYTES), TAMED = measured({}, BYTES);
const second = (o) => once(() => new Wire(o).ask({}).run(1000).done), SLOW = second({}), FAST = second({ nagle: false });
const pick = (l, v) => l.reduce((b, n, i) => (Math.abs(Math.log(n / v)) < Math.abs(Math.log(l[b] / v)) ? i : b), 0);

const CHAPTERS = [
  { name: 'A letter on its own', hook: 'You type on a server far away. Each letter is a packet. What does it cost?', start: () => fresh(typed({ nagle: false }), { slow: 170, quick: 170, span: 1700, type: 1 }), live: flow, steps: [
    { t: 'One letter, 41 bytes', s: 'You press h. That is one byte. It leaves with a header of 40 bytes, the grey part. Each small box is one byte.', ...go(62, (x) => x.sim.t > 76), is: (x) => x.sent === 1 && x.out === 41 },
    { t: 'Letter by letter', bad: 1, s: () => `${EACH()} letters, ${EACH()} packets, ${count(EACH() * (HEAD + 1))} bytes. Only ${EACH()} of these bytes are your text.`, ...go(290, (x) => x.sim.t > 1420), is: (x) => x.sent === EACH() && x.out === 492 },
    { t: 'The rule of John Nagle', s: 'His idea from 1984: a small piece may leave only when no answer is missing. Until then it waits in the tray.', ...go(110, (x) => x.sim.t > 262, (x) => another(x, typed({}))), is: (x) => x.sent === 1 && x.sim.a.tray.length === 2 },
    { t: 'They share a header', key: 1, s: () => `${RULE()} packets. When the answer comes, all letters in the tray leave together: ${count(RULE() * HEAD + TEXT.length)} bytes instead of ${count(EACH() * (HEAD + 1))}.`, ...go(260, (x) => x.sim.t > 1540), is: (x) => x.sent === RULE() && x.out === 212,
      ask: { q: 'You type 12 letters, and each answer takes 300 ms to come back. How many packets leave with this rule?', options: [{ t: '12 packets', no: 'Letters that come before the answer have to wait.' }, { t: '5 packets' }, { t: '1 packet', no: 'The rule waits for an answer, not for the end.' }], right: () => pick([12, 5, 1], RULE()) } },
    { t: 'On a short line', s: () => `If the answer is back in 20 ms, it always comes before the next letter. ${NEAR()} packets again, and no letter waits.`, ...go(260, (x) => x.sim.t > 1190, (x) => another(x, typed({ rtt: 20 }))), is: (x) => x.sent === NEAR() && NEAR() === 12 && x.sim.holds.length === 0 },
  ] },
  { name: 'The other side saves too', hook: 'An answer is a packet as well: 40 bytes of header, and nothing in it.', start: () => fresh(new Wire({ wait: 0 }), { span: 4 }), live: flow, steps: [
    { t: 'An empty packet', s: 'The server says at once that your piece has arrived. This answer, an ACK, is a header and nothing else.', ...go(.62, (x) => x.sim.t > 1.02, (x) => { x.sim.write('a', 100, 'part 1'); return {}; }), is: (x) => x.sim.packets === 2 && x.sim.data === 100 },
    { t: 'A free ride', key: 1, s: 'So it waits a little. The program replies after 3 ms, and the answer rides in the header of the reply.', do: [[0, (x) => { const w = new Wire({}); another(x, w, { span: 6 }); let told = 0; w.hear = (k, p) => { w.tell(k, p); if (k === 'arrive' && p.side === 'a' && p.n && !told) { told = 1; w.after(3, () => w.write('b', 200, 'reply')); } }; w.write('a', 100, 'part 1'); Object.assign(x, { slow: .62, quick: 1.5, halt: false, aim: (x) => x.sim.t > 4.05 }); }]], secs: 1, until: (x) => x.halt && !x.speed, is: (x) => x.sim.log.filter((p) => p.side === 'b').length === 1 && x.sim.b.told === 100 },
    { t: 'The stopwatch', s: 'And if the program says nothing? Then a stopwatch ends the wait. On Linux it rings after 40 ms.', do: [[0, (x) => { const w = new Wire({}); another(x, w, { span: 46 }); w.write('a', 100, 'part 1'); Object.assign(x, { slow: .62, quick: 11, halt: false, aim: (x) => x.sim.t > 41.03 }); }]], secs: 1, until: (x) => x.halt && !x.speed, is: (x) => Math.abs(x.rung - 40.5) < .1 && x.sim.packets === 2 },
  ] },
  { name: 'Both of them wait', hook: 'Two good ideas. Now a program sends one request in two small parts.', start: () => fresh(new Wire({}), { span: 4 }), live: flow, steps: [
    { t: 'Part 1 leaves', s: 'The program writes the first part of its request, 100 bytes. No answer is missing, so it leaves at once.', ...go(.34, (x) => x.sim.t > .3, (x) => { x.sim.ask({ times: 1 }); x.sent = 1; x.out = 140; return {}; }), is: (x) => x.sim.log[0].n === 100 && x.sent === 1 },
    { t: 'Part 2 stays', bad: 1, s: 'Then it writes the second part. Now an answer is missing, for part 1. So the barrier is down, and part 2 waits.', ...go(.4, (x) => x.sim.t > .6), is: (x) => x.sim.a.tray[0]?.tag === 'part 2' && x.sim.a.small > x.sim.a.una && x.sim.b.got === 100 },
    { t: 'The server waits too', bad: 1, s: 'The server has only half a request. It cannot reply yet, so it keeps its answer back, and the stopwatch runs.', ...go(1.6, (x) => x.sim.t > 6, { span: 45, quick: 2.4 }), is: (x) => x.sim.b.clock && x.sim.a.tray.length === 1 },
    { t: 'Nothing moves', bad: 1, key: 1, s: () => `After ${Math.round(TWO().ms)} ms. Each side waits for the other one, and only the stopwatch ends it.`, ...go(.66, (x) => x.last && !x.sim.fly.size, { quick: 9 }), is: (x) => Math.round(x.last) === 42 && TWO().ms > 40,
      ask: { q: 'A round trip takes 1 ms. How long after the first write does the program have its reply?', options: [{ t: 'After 2 ms', no: 'Then somebody would have to stop waiting.' }, { t: 'After 10 ms', no: 'What should happen after 10 ms?' }, { t: 'After 42 ms' }], right: () => pick([2, 10, 42], TWO().ms) } },
    { t: 'Again and again', bad: 1, key: 1, s: () => `Only ${SLOW()}. Each request takes 42 ms, and for 40 of them nothing happens. The line is empty nearly all the time.`, ...go(270, (x) => x.sim.t >= 1000, (x) => another(x, new Wire({}).ask({}), { span: 1000, stopAt: 1000, sharp: 1, many: 1, quick: 270 })), is: (x) => x.sim.done === SLOW() && SLOW() < 25,
      ask: { q: `One request after the other. Without the wait, more than ${Math.floor(960 / 100) * 100} fit into a second. How many does the program manage?`, options: [{ t: '500', no: 'Then each one would take 2 ms.' }, { t: '100', no: 'Then each one would take 10 ms.' }, { t: '23' }], right: () => pick([500, 100, 23], SLOW()) } },
  ] },
  { name: 'One line of code', hook: 'One option of the socket ends the wait. And then you pay for something else.', start: () => fresh(new Wire({ nagle: false }), { span: 4 }), live: flow, steps: [
    { t: 'TCP_NODELAY', s: () => `With this option the barrier stays up. Both parts leave at once, and the reply is there after ${Math.round(FREE().ms)} ms.`, ...go(.42, (x) => x.last && !x.sim.fly.size, (x) => { x.sim.ask({ times: 1 }); x.sent = 2; x.out = 280; return {}; }), is: (x) => Math.round(x.last) === 1 && x.sent === FREE().n },
    { t: 'The bill', bad: 1, key: 1, s: () => `${count(FLOOD().b)} bytes. Each one leaves alone, with its own header. With the rule of Nagle it would be ${count(TAMED().b)}.`, ...go(1, (x) => x.sent >= 1000, (x) => { another(x, new Wire({ nagle: false }), { wall: 1, span: 60, quick: 16, bytes: 1 }); x.sim.ask({ times: 1, ...BYTES }); x.sent = 1; x.out = 41; x.ramp = x.t; return { slow: 16 }; }), is: (x) => x.sent === 1000 && x.out === FLOOD().b && TAMED().n < 5,
      ask: { q: 'With TCP_NODELAY, a program writes 1,000 bytes, one at a time. How many bytes leave on the line?', options: [{ t: '1,040', no: 'That is one packet for all of them.' }, { t: '2,000', no: 'A header is longer than one byte.' }, { t: '41,000' }], right: () => pick([1040, 2000, 41000], FLOOD().b) } },
    { t: 'Write once', key: 1, s: 'The best cure is in the program: put both parts together and write once. Then nothing is left that could wait.', do: [[0, (x) => { another(x, new Wire({}), { span: 4, single: 1, bytes: 0 }); x.sim.ask({ times: 1, pieces: [200], names: ['request'] }); Object.assign(x, { sent: 1, out: 240, slow: .42, quick: .42, halt: false, aim: (x) => x.last && !x.sim.fly.size }); }]], secs: 1, until: (x) => x.halt && !x.speed, is: (x) => x.sent === 1 && Math.round(x.last) === 1 },
    { t: 'Three ways', s: () => `Two writes: ${Math.round(TWO().ms)} ms. With TCP_NODELAY: ${Math.round(FREE().ms)} ms and ${FREE().n} packets. One write: ${Math.round(ONE().ms)} ms and ${ONE().n} packet.`, do: [[0, (x) => { x.table = x.t; }]], secs: 2.6, is: () => TWO().n === 2 && FREE().n === 2 && ONE().n === 1 && ONE().ms < 1.1 },
  ] },
];
export const story = proves(CHAPTERS);

/* ---------- mission: TCP_NODELAY everywhere? ---------- */
const JOB = { total: 1000, piece: 500 }, cut = (q) => { const n = Math.ceil(q.total / q.piece); return Array.from({ length: n }, (_, i) => Math.min(q.piece, q.total - i * q.piece)); }, bill = (q) => { const l = cut(q), heads = l.length * HEAD; return { n: l.length, all: q.total + heads, share: heads / (q.total + heads) }; };
const pct = (n) => `${Math.round(n * 100)}%`, SIZES = [1, 5, 10, 20, 50, 100, 200, 500, 1000];

export default {
  id: 'nagle-algorithm', rule: 'One side waits for the answer, the other waits with the answer. Write once, and nobody waits.', made: 'A simulation, packet by packet, in slow motion. The packets are drawn to scale',
  create({ ring, mini }) {
    const st = createStory(CHAPTERS, { ring }); let v = {}, spot = [], run = null;
    const live = (x, dt) => { const w = x.sim; flow(x, dt); x.from = Math.max(x.from, w.t - x.span); if (w.holds.length > 60) w.holds.splice(0, 20); };
    const build = () => new Wire({ rtt: v.rtt, wait: v.wait, nagle: v.how === 'nagle' }), pieces = () => ({ pieces: Array(v.n).fill(100), names: v.n === 1 ? ['request'] : v.n === 2 ? ['part 1', 'part 2'] : [] });
    const begin = () => { run = null; const w = build(); w.ask(pieces()); w.run(Math.max(180, v.rtt * 12)); const cycle = w.took.at(-1) || 50, x = fresh(w, { slow: v.rtt * .62, quick: Math.max(v.rtt * .62, 12, v.wait * .3), span: Math.max(4 * v.rtt, cycle * 1.9), free: 1, last: w.took.at(-1) }); x.speed = x.slow; x.from = w.t - x.span; st.open(x, live); };
    if (mini) { const w = new Wire({}).ask({}); w.run(60); const x = fresh(w, { slow: .5, quick: 20, span: 92, free: 1 }); x.from = w.t - x.span; st.open(x, live); }
    const share = (w) => { const l = w.log.filter((p) => p.side === 'a' && p.n && p.at > w.t - 1e4), h = l.length * HEAD; return h / Math.max(1, h + l.reduce((s, p) => s + p.n, 0)); };
    const scene = {
      chapters: st.chapters, follow: st.follow, tick: st.tick, get rest() { return st.rest; }, close: 'Two clever ideas stood in each other’s way. One write, and neither has anything to do.',
      facts() { const x = st.x; if (x.many) return [['Requests', String(x.sim.done)], ['Time', `${count(Math.round(x.sim.t))} ms`]]; if (x.free) return [['A request takes', x.last ? time(x.last) : 'not yet'], ['Headers', pct(share(x.sim))]]; return [['Packets', count(x.sent)], ['Bytes sent', count(x.out)]]; },

      lead: 'A program sends one request after the other. Change how it writes, and press the barrier.',
      knobs: [
        { kind: 'dial', id: 'n', name: 'Pieces', value: 2, list: [1, 2, 3, 5, 10, 20], show: String }, { kind: 'dial', id: 'rtt', name: 'Round trip', value: 1, list: [.5, 1, 5, 20, 100], show: (n) => `${n} ms` }, { kind: 'dial', id: 'wait', name: 'Stopwatch', value: 40, list: [0, 40, 200], show: (n) => `${n} ms` },
        { kind: 'pick', id: 'how', name: 'The tray', value: 'nagle', options: [['nagle', 'Nagle’s rule'], ['nodelay', 'TCP_NODELAY']] },
        { kind: 'try', name: 'A page of ten pieces', what: 'and Nagle’s rule', set: { n: 10 } }, { kind: 'try', name: 'The same, no delay', what: 'ten packets, ten headers', set: { n: 10, how: 'nodelay' } }, { kind: 'try', name: 'Far away', what: '100 ms for a round trip', set: { rtt: 100 } }, { kind: 'try', name: 'Twenty pieces', what: 'twice as much, and faster', set: { n: 20 } },
      ],
      free(x) { v = { ...x }; begin(); }, set(x) { v = { ...x }; begin(); },
      press(id) {
        const w = st.x.sim; if (id === 'gate') return { name: 'The barrier', what: w.nagle ? 'Nagle’s rule: it is down while a small packet has no answer yet. What is in the tray waits, unless it fills a whole packet.' : 'TCP_NODELAY: it is always up. Each write leaves at once, as a packet of its own.', acts: [] };
        if (id === 'clock') return { name: 'The stopwatch', what: w.wait ? `The server keeps its answer back, in case it has something to say. After ${w.wait} ms it answers anyway. Linux takes 40 to 200 ms.` : 'The server answers at once, with a packet that holds nothing but a header.', acts: [] }; return undefined;
      },
      tell() {
        const x = st.x, w = x.sim, l = x.last ?? 0, s = share(w); if (v.n === 1) return { text: `One write, one packet, **${time(l)}**. Nothing is left in the tray that could wait.`, acts: [['Two writes', (d) => d.put('n', 2)]] };
        if (v.how === 'nodelay') return { text: `Nothing waits: **${time(l)}**. But a request takes ${v.n} packets now, and **${pct(s)}** of all bytes are headers.`, acts: [['One write', (d) => d.put('n', 1)], ...(v.n < 10 ? [['Ten pieces', (d) => d.put('n', 10)]] : [])] };
        if (w.log.some((q) => q.side === 'a' && q.n >= MSS)) return { text: `The pieces fill a whole packet, and a full one may always leave. The server answers it at once, so only the rest waits, for one round trip. A request takes **${time(l)}**.`, acts: [['Ten pieces', (d) => d.put('n', 10)], ['One write', (d) => d.put('n', 1)]] };
        const rest = v.n === 2 ? 'the second' : `the other ${v.n - 1}`; if (!v.wait) return { text: `The server answers at once, so ${rest} ${v.n === 2 ? 'piece waits' : 'pieces wait'} for one round trip only. A request takes **${time(l)}**.`, acts: [['Stopwatch: 40 ms', (d) => d.put('wait', 40)]] };
        return { text: `One piece leaves, ${rest} ${v.n === 2 ? 'waits' : 'wait'} for its answer, and the answer waits for the stopwatch.${l ? ` A request takes **${time(l)}**.` : ''}`, bad: 1, acts: [['TCP_NODELAY', (d) => d.put('how', 'nodelay')], ['One write', (d) => d.put('n', 1)]] };
      },
      meters() { const x = st.x, l = x.last; return [['A request takes', l ? time(l) : 'not yet', l > v.rtt * 1.5], ['In a second', l ? count(Math.max(1, Math.floor(1000 / l))) : '0', l > v.rtt * 1.5 && 1000 / l < 100], ['Headers', pct(share(x.sim)), share(x.sim) > .5]]; },
      spots: () => spot,

      mission: {
        name: 'TCP_NODELAY everywhere', say: 'It takes the wait away. So why not switch it on and forget about it?', tempt: '"Nagle’s rule only makes small writes slow. With TCP_NODELAY nothing waits, and two more headers cost nothing."', goal: 'Find a program that fills more than half of the line with headers.',
        knobs: [{ kind: 'dial', id: 'total', name: 'The program sends', value: 1000, list: [200, 1000, 3000], show: (n) => `${count(n)} bytes` }, { kind: 'dial', id: 'piece', name: 'In each write', value: 500, list: SIZES, show: (n) => (n === 1 ? '1 byte' : `${count(n)} bytes`) }],
        check(q) { const w = { ...JOB, ...q }, b = bill(w), t = `${count(w.total)} bytes in ${count(b.n)} ${b.n === 1 ? 'write' : 'writes'}: ${count(b.all)} bytes on the line.`; return b.share > .5 ? { ok: 'broken', said: `${t} **${pct(b.share)}** of them are headers.` } : { ok: 'same', said: `${t} ${pct(b.share)} of them are headers. That is fine.` }; },
        watch: (q) => `The program writes ${count(Math.ceil(q.total / q.piece))} times. Each write is a packet: grey is header, blue is data.`,
        hint: 'A header has at least 40 bytes, however small the data is. What if a write is smaller than its header?',
        why: 'Without the rule each write is a packet, and each packet has at least 40 bytes of header. The rule is there to collect small pieces. So if you switch it off, collect them yourself: fill a buffer and write once. Then TCP_NODELAY costs nothing, and nothing waits.', breaks: { piece: 10 },
      },
      stand(q) { run = { ...JOB, ...q }; const w = new Wire({ nagle: false }); st.open(fresh(w, { wall: 1, job: run, span: 60, bytes: 1 }), () => {}); },
      trial(q, instant) {
        run = { ...JOB, ...q }; const w = new Wire({ nagle: false }), l = cut(run), secs = clamp(1.6 + Math.log2(l.length) * .55, 2, 7.5), x = fresh(w, { wall: 1, job: run, bytes: 1 }), every = l.length > 1 ? Math.max(.06, 9 / l.length) : 0, all = every * (l.length - 1) + 1.1;
        w.ask({ times: 1, pieces: l, names: [], every }); x.sent = 1; x.out = l[0] + HEAD; x.slow = x.quick = all / secs; x.aim = (x) => x.sim.done; st.play(x, { secs: .5, live: flow, until: (x) => !!x.sim.done }, instant);
      },
      draw,
    };

    /* ---------- the picture ---------- */
    function plan(p) {
      const { w, h, slim: S } = p, M = p.mini, W = M ? 44 : S ? 112 : 214, m = M ? 3 : S ? 2 : 10, top = M ? 4 : S ? 3 : 8, T1 = M ? h * .1 : S ? 62 : 108, foot = M ? h * .62 : S ? 134 : 240, tray = M ? h * .14 : S ? 70 : 120, th = M ? h * .4 : S ? 52 : 108;
      return { w, h, S, M, W, m, top, T1, foot, tray, th, x0: m + W + (M ? 7 : S ? 5 : 22), x1: w - m - W - (M ? 7 : S ? 5 : 22), go: tray + th * (M ? .32 : .3), back: tray + th * (M ? .76 : .77), by: (W - (M ? 6 : S ? 12 : 22)) / 200, ph: M ? 7 : S ? 14 : 31 };
    }
    const ink = (g, t, x, y, size, mono) => { g.fillStyle = 'rgba(8,14,21,.95)'; g.font = `700 ${size}px ${mono ? '"JetBrains Mono", ui-monospace, monospace' : 'Archivo, system-ui, sans-serif'}`; g.textAlign = 'center'; g.fillText(t, x, y + size * .35); };
    /* a block with a shine and an edge below; it says what it is where there is room for it */
    const box = (g, x, y, w, h, c, r = 4, say = '') => { r = Math.min(r, w / 2); g.fillStyle = css(blend(c, [8, 14, 22], .62)); g.beginPath(); g.roundRect(x, y + Math.max(1.5, h * .1), w, h, r); g.fill(); g.fillStyle = css(blend(c, [14, 26, 42], .1)); g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); if (w > 6) { g.fillStyle = 'rgba(255,255,255,.16)'; g.beginPath(); g.roundRect(x + 1.5, y + 1.5, w - 3, h * .3, Math.max(0, r - 1.5)); g.fill(); } if (say && h > 20 && w > say.length * 7.8 + 6) ink(g, say, x + w / 2, y + h / 2, 14.5); };
    /* the header: an address, or the word ACK if there is nothing else in the packet */
    const label = (g, x, y, w, h, say) => { box(g, x, y, w, h, IRON, 4, ''); if (say && w > 34) ink(g, say, x + w / 2, y + h / 2, 14.5); else if (w > 14) { g.strokeStyle = 'rgba(8,14,21,.55)'; g.lineWidth = h > 20 ? 2 : 1.3; for (let k = 0; k < 3; k++) { const yy = y + h * (.34 + k * .18); g.beginPath(); g.moveTo(x + w * .2, yy); g.lineTo(x + w * [.8, .66, .74][k], yy); g.stroke(); } } };
    const thin = (L, n) => Math.max(n * L.by, L.M ? 1.4 : 2), long = (L, q) => HEAD * L.by + (q.n ? q.parts.reduce((s, r) => s + thin(L, r.n), 0) : 0);
    /* one packet, to scale: the header in front, the data behind it. a: its left end */
    function packet(g, L, q, a, y, dir) { const hw = HEAD * L.by, all = long(L, q); g.save(); g.beginPath(); g.rect(L.x0 - 2, 0, L.x1 - L.x0 + 4, L.h); g.clip(); let c = dir > 0 ? a : a + hw; if (q.n) for (const r of q.parts) { const w = thin(L, r.n); box(g, c, y - L.ph / 2, w, L.ph, tint(r.tag), w > 8 ? 4 : 1, r.tag); c += w; } label(g, dir > 0 ? a + all - hw : a, y - L.ph / 2, hw, L.ph, q.n ? '' : 'ACK'); g.restore(); }

    function draw(p) {
      const x = st.x; if (!x) return; const w = x.sim, L = plan(p), { M, S } = L, wall = x.wall && !M, len = L.x1 - L.x0, quickly = x.speed > w.rtt * 2.2, seen = [];
      /* where is each packet? Two that leave at the same time stand one behind the other */
      for (const side of ['a', 'b']) { let block = Infinity; for (const q of w.fly) { if (q.side !== side || w.t < q.go) continue; const all = long(L, q), at = clamp((w.t - q.go) / (q.in - q.go)) * (len + all), d = quickly ? at : Math.min(at, block); block = d - all - (M ? 2 : 6); if (d > 0) seen.push({ q, a: side === 'a' ? L.x0 + d - all : L.x1 - d, all, dir: side === 'a' ? 1 : -1, y: side === 'a' ? L.go : L.back }); } }
      const parked = w.b.clock && !x.type && !x.wall; p.raw((g) => { line(g, L); gate(g, L, x); for (const o of seen) packet(g, L, o.q, o.a, o.y, o.dir); if (parked) { const hw = HEAD * L.by, X = L.x1 - hw - (M ? 1 : 3), beat = .5 + .5 * Math.sin(p.t * 5); label(g, X, L.back - L.ph / 2, hw, L.ph, 'ACK'); g.strokeStyle = css(YELLOW, .55 + .45 * beat); g.lineWidth = M ? 1.2 : 2.2; g.beginPath(); g.roundRect(X - 2, L.back - L.ph / 2 - 2, hw + 4, L.ph + 5, 5); g.stroke(); } });
      if (!M) programs(p, x, L); tray(p, x, L); server(p, x, L); watch(p, x, L); if (!M && !S && (x.type || x.wall)) lens(p, x, L, seen);
      if (S && !quickly && !x.wall && !(x.free && v.n > 2)) for (const o of seen.slice(0, 3)) { const { q } = o, X = o.a + o.all / 2, t = x.type && q.n ? q.parts.map((r) => (r.tag === ' ' ? '_' : r.tag)).join('') : q.n ? (q.n > 1 ? q.parts.length > 1 ? `${q.n} bytes` : q.parts[0].tag : '') : 'ACK'; if (t && X > L.x0 && X < L.x1) badge(p, t, X, o.dir > 0 ? o.y - L.ph / 2 - 10 : o.y + L.ph / 2 + 12, { back: q.n ? tint(q.parts[0].tag) : [176, 190, 204] }); }
      if (x.table && !M) table(p, x, L); else if (wall) bricks(p, x, L); else strip(p, x, L);
      spot = [{ id: 'gate', label: 'The barrier of the tray', x: L.x0 - (S ? 14 : 40), y: L.tray - (S ? 4 : 10), w: S ? 32 : 66, h: L.th * .62 + (S ? 4 : 10) }, { id: 'clock', label: 'The stopwatch of the server', x: S ? L.w / 2 - 4 : L.x1 - 92, y: L.top, w: S ? 40 : 96, h: S ? 58 : 100 }];
    }
    function line(g, L) { for (const [y, d] of [[L.go, 1], [L.back, -1]]) { g.fillStyle = 'rgba(10,19,29,.96)'; g.strokeStyle = 'rgba(134,152,170,.45)'; g.lineWidth = L.M ? .8 : 1.3; g.beginPath(); g.roundRect(L.x0 - 3, y - L.ph / 2 - (L.M ? 2 : 4), L.x1 - L.x0 + 6, L.ph + (L.M ? 4 : 9), L.M ? 3 : 8); g.fill(); g.stroke(); if (L.M) continue; g.strokeStyle = 'rgba(134,152,170,.3)'; g.lineWidth = 1.6; const s = L.S ? 22 : 44, k = L.S ? 3 : 5; for (let X = L.x0 + s * .7; X < L.x1 - 8; X += s) { g.beginPath(); g.moveTo(X - k * d, y - k); g.lineTo(X, y); g.lineTo(X - k * d, y + k); g.stroke(); } } }
    /* the barrier at the exit of the tray: down while an answer is missing */
    function gate(g, L, x) { const { M, S } = L, X = L.x0 - (M ? 3.5 : S ? 2.5 : 11), y = L.go - L.ph / 2 - (M ? 3 : S ? 5 : 9), far = L.ph + (M ? 5 : S ? 10 : 20), a = lerp(-1.38, Math.PI / 2, ease(x.gate)), c = x.gate > .5 ? CORAL : TEAL; g.save(); g.translate(X, y); g.rotate(a); g.lineCap = 'round'; g.strokeStyle = 'rgba(6,11,17,.95)'; g.lineWidth = M ? 4 : S ? 6.5 : 11; g.beginPath(); g.moveTo(0, 0); g.lineTo(far, 0); g.stroke(); g.strokeStyle = css(PAPER); g.lineWidth = M ? 2.2 : S ? 4 : 7; g.stroke(); g.strokeStyle = css(c); g.lineCap = 'butt'; g.setLineDash(M ? [3, 3] : S ? [5, 5] : [9, 9]); g.stroke(); g.setLineDash([]); g.restore(); g.fillStyle = css(c); g.strokeStyle = 'rgba(6,11,17,.95)'; g.lineWidth = M ? 1.4 : 2.6; g.beginPath(); g.arc(X, y, M ? 2.6 : S ? 4.4 : 8, 0, 7); g.fill(); g.stroke(); }
    /* the packet that left last, enlarged: one box for each byte. The letters behind, the header in front */
    function lens(p, x, L, seen) {
      const q = x.sim.log.filter((r) => r.side === 'a' && r.n && r.go <= x.sim.t).at(-1); if (!q) return; const n = q.n, rows = 2, few = n <= 24, dc = few ? (n < 5 ? n : Math.ceil(n / 2)) : 11, room = L.x1 - L.x0 - 24, c = Math.min(13.4, room / (20.6 + dc)), ch = 24, wide = (20.6 + dc) * c, X = (L.x0 + L.x1 - wide) / 2, y = L.top + 28, H = X + (dc + .6) * c, sz = small(p), o = seen.find((r) => r.q === q);
      p.raw((g) => {
        if (o) { const l = clamp(o.a, L.x0, L.x1), r = clamp(o.a + o.all, L.x0, L.x1), y1 = y + ch * rows + 5, y2 = L.go - L.ph / 2 - 3; g.fillStyle = 'rgba(178,192,206,.07)'; g.beginPath(); g.moveTo(X, y1); g.lineTo(X + wide, y1); g.lineTo(r, y2); g.lineTo(l, y2); g.closePath(); g.fill(); g.strokeStyle = 'rgba(178,192,206,.34)'; g.lineWidth = 1; g.beginPath(); g.moveTo(X, y1); g.lineTo(l, y2); g.moveTo(X + wide, y1); g.lineTo(r, y2); g.stroke(); }
        for (let i = 0; i < 40; i++) { g.fillStyle = css(IRON, i < 20 ? .86 : .68); g.beginPath(); g.roundRect(H + (i % 20) * c, y + (i >= 20 ? ch : 0), c - 1.5, ch - 1.5, 2); g.fill(); }
        if (few) for (let i = 0; i < n; i++) { const one = n < 5, xx = X + (one ? i : i % dc) * c, yy = y + (one ? ch / 2 : i >= dc ? ch : 0), tag = x.type ? q.parts[i]?.tag : ''; g.fillStyle = css(x.type ? YELLOW : BLUE); g.beginPath(); g.roundRect(xx, yy, c - 1.5, ch - 1.5, 2); g.fill(); if (tag) ink(g, tag === ' ' ? '_' : tag, xx + (c - 1.5) / 2, yy + ch / 2 - 1, 15, 1); }
        else { box(g, X, y, dc * c - 2, ch * 2 - 1.5, BLUE, 3); g.strokeStyle = 'rgba(10,19,29,1)'; g.lineWidth = 4; g.beginPath(); for (let k = 0; k <= 6; k++) g.lineTo(X + dc * c * .5 + (k % 2 ? 4 : -4), y - 2 + k * (ch * 2 + 3) / 6); g.stroke(); }
      });
      p.word('lh', H + 10 * c, y - 9, 'header: 40 bytes', { size: sz, align: 'center', weight: 600, color: [190, 202, 214] }); p.word('ld', X + dc * c - 2, y - 9, x.type ? (n === 1 ? '1 letter' : `${n} letters`) : n === 1 ? '1 byte' : `${count(n)} bytes`, { size: sz, align: 'right', weight: 650, color: x.type ? YELLOW : BLUE });
    }

    /* what the two programs do */
    const LINES = (x) => (x.single || (x.free && v.n === 1) ? ['write(request)', 'read(reply)'] : x.free && v.n > 2 ? [`${v.n} times:`, '  write(piece)', 'read(reply)'] : ['write(part1)', 'write(part2)', 'read(reply)']);
    function programs(p, x, L) {
      const { m, W, top, T1, S, w } = L, sz = S ? 14 : 15, R = w - m - W, in1 = S ? 7 : 13, k = x.sim, card = (id, X, t) => { p.plate(id, X, top, W, T1 - top, { fill: [16, 26, 37], see: .92, r: S ? 6 : 9 }); if (!S) p.word(id + 't', X + 13, top + 20, t, { size: 15, weight: 650, color: PAPER }); }; card('pa', m, x.type ? 'Your terminal' : 'Your program'); card('pb', R, 'Server'); const l1 = top + (S ? 22 : 47), l2 = top + (S ? 44 : 71);
      if (x.type) { const n = k.typed || 0; p.word('ty', m + in1, S ? l1 : top + 58, TEXT.slice(0, n) + (Math.floor(p.t * 2) % 2 && k.t < 1200 ? '_' : ' '), { size: S ? 14 : 21, font: 'mono', weight: 650, color: YELLOW }); p.word('rd', R + in1, S ? l1 : top + 58, x.read || ' ', { size: S ? 14 : 21, font: 'mono', weight: 650, color: PAPER }); if (S) { p.word('tn', m + in1, l2, 'you type', { size: 14, color: SUB }); p.word('rn', R + in1, l2, 'server', { size: 14, color: SUB }); } return; }
      if (x.bytes) { p.word('by1', m + in1, l1, x.job ? `${count(Math.ceil(x.job.total / x.job.piece))} ${x.job.total > x.job.piece ? 'times' : 'time'}:` : '1,000 times:', { size: sz, font: 'mono', weight: 600, color: PAPER }); p.word('by2', m + in1, l2, x.job ? ` write(${x.job.piece})` : ' write(1)', { size: sz, font: 'mono', weight: 650, color: YELLOW }); }
      else if (k.done !== undefined) { const l = LINES(x), wrote = x.t - (x.wrote ?? -9) < .5; code(p, 'ca', m + (S ? 0 : 4), top + (S ? 4 : 27), W - (S ? 0 : 8), l, { now: x.last && !x.free && !x.many ? -1 : wrote && l.length === 3 ? (k.a.tray.length ? 1 : 0) : l.length - 1, size: sz, pitch: S ? 17.5 : 22.5 }); } else p.word('wr', m + in1, l1, 'write(part1)', { size: sz, font: 'mono', weight: 600, color: PAPER });
      const half = !x.bytes && k.done !== undefined && k.b.clock, says = [...k.fly].some((q) => q.side === 'b' && q.n); p.word('sv', R + in1, l1, S ? 'server' : 'read(request)', { size: sz, font: S ? undefined : 'mono', weight: 600, color: PAPER }); p.word('sw', R + in1, l2, x.bytes ? `${count(k.b.got)} bytes` : half ? (S ? 'half of it' : 'only half of it') : says ? (S ? 'replies' : 'sends its reply') : S ? 'waits' : 'waits for data', { size: sz, weight: half ? 650 : 500, color: half ? CORAL : says ? TEAL : SUB });
    }
    const well = (p, L, X, hot) => p.raw((g) => { g.fillStyle = 'rgba(10,19,28,.96)'; g.beginPath(); g.roundRect(X, L.tray, L.W, L.th, L.M ? 4 : 9); g.fill(); g.strokeStyle = hot ? css(CORAL, .9) : 'rgba(134,152,170,.5)'; g.lineWidth = L.M ? 1.2 : 1.8; g.stroke(); });
    /* the tray: what the program has written and TCP has not sent */
    function tray(p, x, L) {
      const { m, W, S, M, by } = L, l = x.sim.a.tray, wait = l.length > 0 && x.gate > .5, Y = L.go - L.ph / 2; well(p, L, m, wait);
      p.raw((g) => { if (x.type) { const s = S ? 13 : 19; l.forEach((q, i) => { box(g, m + (M ? 3 : S ? 5 : 9) + i * s, Y, s - 1.5, L.ph, YELLOW, 3); if (!M) ink(g, q.tag === ' ' ? '_' : q.tag, m + (S ? 5 : 9) + i * s + (s - 1.5) / 2, Y + L.ph / 2, S ? 14 : 17, 1); }); return; } const many = l.length > 2 ? 2 / l.length : 1, all = l.reduce((s, q) => s + Math.max(q.n * by * many, 2), 0); let X = m + W - (M ? 3 : S ? 5 : 9) - all; for (const q of l) { const wide = Math.max(q.n * by * many, 2); if (X > m) box(g, X, Y, wide - 1, L.ph, tint(q.tag), 4, q.tag); X += wide; } });
      if (!M) p.word('tr', m + (S ? 6 : 12), L.tray + L.th - (S ? 7 : 14), wait ? (x.type ? 'wait in the tray' : l.length > 1 ? `${l.length} pieces wait` : `${l[0].tag.startsWith('p') ? l[0].tag : 'it'} waits`) : x.sim.nagle ? (S ? 'tray' : 'the tray of TCP') : S ? 'no wait' : 'TCP_NODELAY: no wait', { size: small(p), weight: 600, color: wait ? [255, 160, 146] : SUB });
    }
    /* what has arrived at the server. Letters stand together as they came: one group for each packet */
    function server(p, x, L) {
      const { w, m, W, S, M, by } = L, R = w - m - W, Y = L.go - L.ph / 2, in1 = M ? 3 : S ? 5 : 9; well(p, L, R);
      const l = x.sim.log.filter((q) => q.side === 'a' && q.n && q.in <= x.sim.t).slice(-12), got = x.sim.b.got, all = (x.free ? v.n : 2) * 100, total = x.free || x.many ? got % all : Math.min(got, 200); if (!x.bytes) p.raw((g) => {
        if (x.type) { const gap = l.length > 6 ? 2 : S ? 3 : 5, s = (W - in1 * 2 - gap * Math.max(4, l.length - 1)) / 12; let X = R + in1; for (const q of l) { for (const r of q.parts) { box(g, X, Y, s - 1, L.ph, YELLOW, 2); if (!S && !M) ink(g, r.tag === ' ' ? '_' : r.tag, X + (s - 1) / 2, Y + L.ph / 2, 15, 1); X += s; } X += gap; } return; }
        const parts = l.flatMap((q) => q.parts), use = [], many = x.free && v.n > 2 ? 2 / v.n : 1; let left = total, X = R + in1; for (let i = parts.length - 1; i >= 0 && left > 0; i--) { use.unshift(parts[i]); left -= parts[i].n; } for (const q of use) { const wide = q.n * by * many; box(g, X, Y, wide - 1, L.ph, tint(q.tag), 4, q.tag); X += wide; }
      });
      if (!M) p.word('in', R + (S ? 6 : 12), L.tray + L.th - (S ? 7 : 14), x.bytes ? (S ? 'arrives' : x.job && x.job.piece > 1 ? 'arrives in pieces' : 'arrives byte by byte') : S ? 'has arrived' : 'what has arrived', { size: small(p), weight: 600, color: SUB });
    }
    /* the stopwatch of the server, above the answer that waits */
    function watch(p, x, L) {
      const { M, S, w } = L, c = x.sim.b.clock, r = M ? 8 : S ? 15 : 36, X = M ? w / 2 : S ? w / 2 + 16 : L.x1 - 45, Y = M ? 11 : S ? 29 : 62, u = c ? clamp((x.sim.t - c.from) / x.sim.wait) : 0, rang = x.rung !== undefined && x.sim.t - x.rung < x.sim.rtt * .8, off = !x.sim.wait; if (x.type || x.wall || (off && !x.free)) return;
      p.raw((g) => { g.globalAlpha = off ? .4 : 1; g.fillStyle = 'rgba(178,192,206,1)'; g.beginPath(); g.roundRect(X - r * .15, Y - r * 1.36, r * .3, r * .42, 2); g.fill(); g.save(); g.translate(X, Y); g.rotate(.7); g.beginPath(); g.roundRect(-r * .1, -r * 1.22, r * .2, r * .3, 2); g.fill(); g.restore(); g.fillStyle = 'rgba(10,18,27,1)'; g.strokeStyle = rang ? css(CORAL) : c ? css(YELLOW) : 'rgba(178,192,206,.95)'; g.lineWidth = M ? 1.6 : S ? 2.4 : 4.4; g.beginPath(); g.arc(X, Y, r, 0, 7); g.fill(); g.stroke(); const full = rang ? 1 : u; if (full) { g.fillStyle = css(rang ? CORAL : YELLOW, .95); g.beginPath(); g.moveTo(X, Y); g.arc(X, Y, r * .8, -Math.PI / 2, -Math.PI / 2 + full * Math.PI * 2); g.closePath(); g.fill(); } if (!M) { g.strokeStyle = 'rgba(178,192,206,.85)'; g.lineWidth = S ? 1.2 : 1.8; for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6; g.beginPath(); g.moveTo(X + Math.cos(a) * r * .78, Y + Math.sin(a) * r * .78); g.lineTo(X + Math.cos(a) * r * .9, Y + Math.sin(a) * r * .9); g.stroke(); } } const a = -Math.PI / 2 + full * Math.PI * 2; g.lineCap = 'round'; g.strokeStyle = 'rgba(8,14,21,.9)'; g.lineWidth = M ? 2.6 : S ? 3.6 : 6; g.beginPath(); g.moveTo(X, Y); g.lineTo(X + Math.cos(a) * r * .68, Y + Math.sin(a) * r * .68); g.stroke(); g.strokeStyle = css(PAPER); g.lineWidth = M ? 1.4 : S ? 2 : 3; g.stroke(); });
      if (M) return; const ms = c ? x.sim.t - c.from : rang ? x.sim.wait : 0, tone = rang ? CORAL : c ? YELLOW : SUB; p.word('sw1', S ? X : X - r - 16, S ? L.T1 - 1 : Y - 6, S ? `${Math.round(ms)} ms` : off ? 'answers at once' : c ? 'the ACK waits for a ride' : rang ? 'the ACK leaves' : 'stopwatch for the ACK', { size: S ? 14 : 15, align: S ? 'center' : 'right', weight: 600, color: tone }); if (!S && !off) p.word('sw2', X - r - 16, Y + 20, `${Math.round(ms)} of ${x.sim.wait} ms`, { size: 22, align: 'right', weight: 700, color: tone });
    }

    /* ---------- the same run over time ---------- */
    const nice = (v2) => [.5, 1, 2, 5, 10, 20, 50, 100, 200, 300, 500, 1000, 2000].find((n) => v2 / n <= 6.5) || 5000;
    function strip(p, x, L) {
      const { w, h, S, M, foot } = L, k = x.sim, X0 = M ? 4 : S ? 46 : 78, X1 = w - (M ? 4 : S ? 6 : 16), ya = foot + (M ? 8 : S ? 21 : 45), yb = h - (M ? 9 : S ? 32 : 60), from = x.from, to = from + x.view, X = (t) => X0 + (X1 - X0) * clamp((t - from) / (to - from), -.01, 1.01), bar = M ? 5 : S ? 11 : 20, busy = x.many || (x.free && x.view > k.rtt * 60);
      if (!M) p.raw((g) => { g.fillStyle = 'rgba(8,14,21,.5)'; g.beginPath(); g.roundRect(S ? 0 : 6, foot, w - (S ? 0 : 12), h - foot - (S ? 1 : 6), 8); g.fill(); });
      p.raw((g) => {
        g.lineWidth = 1.2; g.strokeStyle = 'rgba(134,152,170,.5)'; for (const y of [ya, yb]) { g.beginPath(); g.moveTo(X0, y); g.lineTo(X1, y); g.stroke(); } if (!M) { const s = nice(to - from); g.strokeStyle = 'rgba(134,152,170,.16)'; for (let t = Math.ceil(from / s) * s; t <= to; t += s) { g.beginPath(); g.moveTo(X(t), ya - (S ? 8 : 18)); g.lineTo(X(t), yb + (S ? 7 : 14)); g.stroke(); } }
        g.save(); g.beginPath(); g.rect(X0 - 1, foot, X1 - X0 + 2, h - foot); g.clip();
        for (const q of k.holds) { const a = q.from, b = q.to ?? k.t; if (b < from || q.side !== 'a') continue; g.fillStyle = css(CORAL, .82); g.beginPath(); g.roundRect(X(a), ya - bar / 2, Math.max(1.5, X(b) - X(a)), bar, 3); g.fill(); } for (const c of k.clocks) { const b = c.to ?? k.t; if (b < from || c.side !== 'b') continue; g.fillStyle = css(YELLOW, .88); g.beginPath(); g.roundRect(X(c.from), yb - bar / 2, Math.max(1.5, X(b) - X(c.from)), bar, 3); g.fill(); }
        g.lineCap = 'round'; for (const q of k.log) { if (q.in < from || q.go > k.t) continue; const u = clamp((k.t - q.go) / (q.in - q.go)), a = q.side === 'a' ? ya : yb, b = q.side === 'a' ? yb : ya, c = q.n ? tint(q.parts[0].tag) : [176, 190, 204]; g.strokeStyle = css(c); g.lineWidth = (M ? 1.2 : S ? 1.7 : q.n ? 2.6 : 1.8) * (busy ? .7 : 1); if (!q.n && !busy) g.setLineDash([4, 4]); g.beginPath(); g.moveTo(X(q.go), a); g.lineTo(X(lerp(q.go, q.in, u)), lerp(a, b, u)); g.stroke(); g.setLineDash([]); if (u < 1) { g.globalCompositeOperation = 'lighter'; const r = M ? 6 : 12; g.drawImage(glow(c), X(lerp(q.go, q.in, u)) - r, lerp(a, b, u) - r, r * 2, r * 2); g.globalCompositeOperation = 'source-over'; } }
        g.restore(); g.strokeStyle = css(YELLOW, .9); g.lineWidth = M ? 1.2 : 1.8; const n = X(k.t); g.beginPath(); g.moveTo(n, ya - (M ? 5 : S ? 9 : 20)); g.lineTo(n, yb + (M ? 5 : S ? 9 : 16)); g.stroke();
      });
      if (M) return; const sz = small(p); p.word('you', X0 - 8, ya + sz * .35, 'You', { size: sz, weight: 650, align: 'right', color: PAPER }); p.word('srv', X0 - 8, yb + sz * .35, S ? 'Srv' : 'Server', { size: sz, weight: 650, align: 'right', color: PAPER });
      const s = nice(to - from); if (!x.free) for (let t = Math.ceil(from / s) * s, n = 0; t <= to && n < 8; t += s, n++) p.word('tk' + t, clamp(X(t), X0 + (S ? 4 : 8), X1 - (S ? 20 : 26)), h - (S ? 6 : 14), n ? `${+t.toFixed(1)}` : '0 ms', { size: sz, align: 'center', color: SUB }); else p.word('tk', X1, h - (S ? 6 : 14), `the last ${time(x.view)}`, { size: sz, align: 'right', color: SUB });
      if (S || busy) return; const hold = k.holds.filter((q) => q.side === 'a').at(-1), wide = hold ? X(hold.to ?? k.t) - X(hold.from) : 0; if (wide > 150) p.word('hb', X(hold.from) + wide / 2, ya - bar / 2 - 7, x.type ? 'letters wait' : x.free && v.n > 2 ? 'pieces wait for an answer' : 'part 2 waits for an answer', { size: sz, align: 'center', weight: 600, color: [255, 160, 146] }); const c = k.clocks.filter((q) => q.side === 'b').at(-1), cw = c ? X(c.to ?? k.t) - X(c.from) : 0; if (cw > 170) p.word('cb', X(c.from) + cw / 2, yb + bar / 2 + 17, x.sim.a.tray.length || hold ? 'the answer waits for the stopwatch' : 'the answer waits for a ride', { size: sz, align: 'center', weight: 600, color: YELLOW });
    }
    /* every packet that has left, to scale: one tile each, grey for its header */
    function bricks(p, x, L) {
      const { w, h, S, foot } = L, job = x.job, list = job ? cut(job) : null, total = job ? list.length : 1000, sizes = job ? job.piece : 1, bytes = job ? bill(job).all : 41000, X0 = S ? 2 : 14, W = w - X0 * 2, Y0 = foot + (S ? 21 : 36), H = h - Y0 - (S ? 4 : 14), rows = clamp(Math.round(Math.sqrt(bytes / 41000) * (S ? 20 : 20)), 1, 25), rh = Math.min(H / rows, S ? 14 : 30), per = Math.ceil(bytes / rows / (HEAD + sizes)) * (HEAD + sizes), k = W / per, sz = small(p);
      p.word('w1', X0, foot + (S ? 14 : 21), `${count(x.sent)} ${x.sent === 1 ? 'packet' : 'packets'}, ${count(x.out)} bytes`, { size: S ? 14 : 17, weight: 700, color: x.out > 0 && x.sent * HEAD > x.out / 2 ? [255, 160, 146] : PAPER }); if (!S) { p.bar('lgh', w - 214, foot + 9, 12, 12, { color: IRON, r: 2 }); p.word('lgt', w - 196, foot + 20, 'header', { size: sz, color: SUB }); p.bar('lgd', w - 126, foot + 9, 12, 12, { color: BLUE, r: 2 }); p.word('lgu', w - 108, foot + 20, 'your data', { size: sz, color: SUB }); }
      p.raw((g) => { const each = Math.round(per / (HEAD + sizes)); for (let i = 0; i < Math.min(x.sent, total); i++) { const n = job ? list[i] : 1, col = i % each, row = Math.floor(i / each), X = X0 + col * (HEAD + sizes) * k, Y = Y0 + row * rh, hw = HEAD * k, dw = Math.max(n * k, 1.1), gap = hw > 5 ? .9 : .4; if (Y > h - 3) break; g.fillStyle = css(IRON, .5 + .16 * ((i * 7) % 3)); g.fillRect(X, Y, Math.max(1, hw - gap - (n * k < 1.1 ? 1.1 : 0)), rh - 1.6); g.fillStyle = css(BLUE); g.fillRect(X + hw - (n * k < 1.1 ? 1.1 : 0) - gap * .4, Y, dw - gap * .4, rh - 1.6); } });
    }
    function table(p, x, L) {
      const { w, h, S, foot } = L, sz = small(p), rows = [['two writes', TWO()], [S ? 'NODELAY' : 'TCP_NODELAY', FREE()], ['one write', ONE()]], X0 = S ? 4 : 18, C = S ? 82 : 150, rh = (h - foot - (S ? 8 : 26)) / 3, max = w - C - (S ? 128 : 290), u = ease((x.t - x.table) / 1.1);
      p.raw((g) => { g.fillStyle = 'rgba(8,14,21,.5)'; g.beginPath(); g.roundRect(S ? 0 : 6, foot, w - (S ? 0 : 12), h - foot - (S ? 1 : 6), 8); g.fill(); }); rows.forEach(([n, r], i) => { const y = foot + (S ? 6 : 14) + rh * (i + .5), long = Math.max(4, max * r.ms / TWO().ms * u); p.word('r' + i, X0, y + sz * .36, n, { size: sz, weight: 650, color: PAPER }); p.bar('rb' + i, C, y - (S ? 7 : 12), long, S ? 14 : 24, { color: i ? TEAL : CORAL, r: 4 }); p.word('rm' + i, C + long + 8, y + sz * .38, `${Math.round(r.ms)} ms`, { size: S ? 14 : 18, weight: 700, color: PAPER });
        const k = S ? .16 : .42, wide = (r.b / r.n) * k; for (let j = 0; j < r.n; j++) p.raw((g) => { const X = w - (S ? 74 : 200) + j * (wide + 4), hh = S ? 10 : 18; box(g, X, y - hh / 2, (r.b / r.n - HEAD) * k, hh, j ? VIOLET : BLUE, 3); box(g, X + (r.b / r.n - HEAD) * k, y - hh / 2, HEAD * k, hh, IRON, 3); }); });
    }
    return scene;
  },
};
