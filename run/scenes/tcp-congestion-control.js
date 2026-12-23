/* TCP congestion control: a road over the water with a narrow bridge, and a few places to wait in front of it. Every packet, every answer and
   the curve of the window come from run/sims/pipe.js. The bridge passes one packet of 1,500 bytes in each millisecond: 12 Mbit/s. */
import { createStory, proves, unit, badge, plot, small } from '../kit.js';
import { clamp, lerp, ease, arc, css, blend, count, glow, YELLOW, BLUE, VIOLET, CORAL, PAPER, SUB, GREY } from '../pen.js';
import { Pipe, SIZE, ride, go, once } from '../sims/pipe.js';

const pct = (n) => `${Math.round(n * 100)}%`, mb = (n) => (n >= 9.95 ? n.toFixed(0) : n.toFixed(1)), TINT = [BLUE, VIOLET];
/* a run, and what the picture needs to know about it: pace is how many milliseconds of the run you see in one second */
function fresh(o = {}, warm = 0, view = {}) {
  const sim = new Pipe({ ...o }).run(warm), x = { sim, pace: 5, speed: 0, fell: [], from: warm, span: 130, high: 30, view: 0, hist: [], rang: 0, ...view }; sim.drops = 0; sim.flows.forEach((f) => { f.dropped = 0; }); sim.mark(); x.view = x.span; sim.hear = (k, p) => heard(x, k, p); return x;
}
function heard(x, k, p) {
  const s = x.sim, ring = (...a) => { if (x.ring && x.t - x.rang > (a[0] === 'hit' ? 0 : .16)) { x.rang = x.t; x.ring(...a); } };
  if (k === 'drop') { x.fell.push({ at: x.t, f: p.f.i, why: p.why, slot: p.slot ?? s.room + .5, u: p.on === undefined ? 0 : (s.t - p.on) / (s.time(p.size) + p.f.d2), seq: p.seq }); if (x.fell.length > 60) x.fell.shift(); x.first ??= s.t; ring('no'); }
  if (k === 'cut') { x.cutAt = s.t; x.cutFrom = p.before; ring('hit'); } if (k === 'silence') { x.wokeAt = s.t; ring('off'); } if (k === 'answer') { x.heardAt = s.t; if (p.dup) x.dups = (x.dups || 0) + 1; if (x.speed < 9) ring('step', clamp(p.f.w / 40), 'soft'); } if (k === 'serve') { if (x.idleFrom !== undefined && x.restart === undefined) x.restart = s.t; x.servedAt = s.t; }
}
/* the run goes on, and the curve grows with it */
function drive(x, dt) {
  const s = x.sim; ride(x, dt); x.view += (Math.max(x.span, s.t - x.from) - x.view) * (1 - Math.exp(-dt * 5));
  if (!x.hist.length || s.t - x.hist.at(-1).t >= 100) { x.hist.push({ t: s.t, came: s.came, got: s.flows.map((f) => f.got), drops: s.drops, sent: s.sent }); if (x.hist.length > 16) x.hist.shift(); }
}
/* what came through lately */
const lately = (x) => { const s = x.sim, a = x.hist[0] || { t: s.t, came: 0, got: s.flows.map(() => 0), drops: 0, sent: 0 }, ms = Math.max(1, s.t - a.t); return { used: Math.min(1, (s.came - a.came) * 8 / ms / 1000 / s.rate), speed: s.flows.map((f, i) => (f.got - a.got[i]) * f.size * 8 / ms / 1000), lost: (s.drops - a.drops) / Math.max(1, s.sent - a.sent) }; };

/* ---------- questions that the simulation answers ---------- */
const alone = (o = {}, ms = 0) => new Pipe({ ...o }).run(ms), CALM = 1018;      // at 1,018 ms a sender alone is about to send one packet too many
const first = once(() => { const s = alone(); let n = 0, end = 0; s.hear = (k) => { if (k === 'drop' && !end) n++; if (k === 'cut') end = s.t; }; s.until(() => end); return { n, at: end }; }), lostAtFirst = () => first().n;
const nextWindow = once(() => { const s = alone({}, CALM), n = s.flows[0].cuts; s.until(() => s.flows[0].cuts > n); return s.flows[0].w; });
const everStops = once(() => { const s = alone({}, 5000), n = s.drops; s.run(5000); return s.drops === n; });
const SHIP = 1200, wakes = once(() => { const s = alone({}, SHIP); s.close(60); let last = s.t, woke = 0; s.hear = (k) => { if (k === 'answer' && !woke) last = s.t; if (k === 'silence') woke = s.t; }; s.until(() => woke); return woke - last; });
const PAIR = { flows: [{}, { start: 1000 }], jitter: 1, seed: 10 }, shares = once(() => { const s = new Pipe(PAIR).run(3000).mark().run(3000); return s.flows.map((f) => s.speed(f)); });

const CHAPTERS = [
  { name: 'How fast may I send?', hook: 'Somewhere on the road is a narrow bridge. Nobody tells the sender how narrow it is.', start: () => fresh({}, 0, { span: 125, high: 52, slow: 1 }), live: drive, steps: [
    { t: 'One packet', s: 'The sender cannot see the bridge. It sends 1 packet and waits for the answer.', ...go(5, (x) => x.sim.t > 15.2), is: (x) => x.sim.flows[0].n === 1 && x.sim.flows[0].w === 1 },
    { t: 'Twice as many', s: 'It came through, so the window grows: 2 packets on the way, then 4. This is called slow start.', key: 1, ...go(7, (x) => x.sim.flows[0].w >= 4 && x.sim.t > 40), is: (x) => x.sim.flows[0].w === 4 },
    { t: 'The road is full', s: '8, then 16. More do not fit: the bridge passes one packet in each millisecond.', ...go(9, (x) => x.sim.flows[0].w >= 16 && x.sim.t > 78.5), is: (x) => x.sim.flows[0].w === 16 && x.sim.drops === 0 },
    { t: 'The queue fills up', bad: 1, s: 'From now on, more packets only make the queue longer. It has 8 places, and then one falls.', ...go(5, (x) => x.sim.drops > 0), is: (x) => x.sim.drops > 0 && x.sim.waiting === 8 },
    { t: 'The news is late', bad: 1, key: 1, s: () => `${lostAtFirst()} packets. The news takes a whole round trip, and until then the window goes on growing.`, ...go(5.5, (x) => x.sim.t >= first().at, () => ({ sharp: 1, stopAt: first().at })), is: (x) => x.sim.drops === lostAtFirst() && x.cutFrom === 48,
      ask: { q: 'The first packet is in the water. How many are lost before the sender hears of it?', options: [{ t: '1 packet', no: 'It has sent many more since then.' }, { t: '3 packets', no: 'Three answers tell it, but they are on their way for long.' }, { t: '20 packets' }], right: () => ['1', '3', '20'].indexOf(String(lostAtFirst())) } },
  ] },
  { name: 'One is missing', hook: 'A packet falls into the water, and nobody tells the sender. How does it find out?', start: () => fresh({}, CALM, { span: 60, slow: 1, words: 1 }), live: drive, steps: [
    { t: 'One too many', bad: 1, s: 'The window has crept up to 25. The road and the queue hold 24, so one packet falls.', ...go(5, (x) => x.sim.drops > 0 && x.sim.t > x.first + 1), is: (x) => x.sim.flows[0].w === 25 && x.sim.drops === 1 },
    { t: 'The same answer again', s: (x) => `Packet ${x.fell[0]?.seq} is missing. For each one that comes after it, the receiver answers: I still need ${x.fell[0]?.seq}.`, ...go(7, (x) => x.dups >= 2), is: (x) => x.dups === 2 && x.sim.flows[0].una === x.fell[0].seq && !x.cutAt },
    { t: 'Down by half', key: 1, s: '12 packets. The third such answer means: it is gone. The sender repeats it at once and cuts the window in half.', ...go(6, (x) => x.cutAt && x.sim.t > x.cutAt + 9), is: (x) => x.sim.flows[0].w === 12 && x.cutFrom === 25,
      ask: { q: '25 packets may be on the way, and one is missing. How many may be on the way next?', options: [{ t: '24', no: 'One less would lose the next one soon.' }, { t: '12' }, { t: '1', no: 'Only when no answer comes at all.' }], right: () => ['24', '12', '1'].indexOf(String(nextWindow())) } },
    { t: 'Up by one', s: 'From here on it feels its way: one packet more for each round trip.', ...go(24, (x) => x.sim.flows[0].w >= 15, { span: 190 }), is: (x) => x.sim.flows[0].w === 15 },
    { t: 'The saw tooth', key: 1, s: 'No. It has no other way to find the limit. So it goes one too far, loses a packet and halves, again and again.', ...go(300, (x) => x.sim.t > CALM + 1450, { slow: 0 }), is: (x) => x.sim.drops >= 5 && !everStops(),
      ask: { q: 'The line is healthy, and nobody else uses it. Does this sender stop losing packets at some point?', options: [{ t: 'Yes, it settles at 24', no: 'It cannot know that 24 is the limit.' }, { t: 'No, it goes on for ever' }], right: () => (everStops() ? 0 : 1) } },
  ] },
  { name: 'Silence', hook: 'Those three answers saved a lot of time. What if no answer comes at all?', start: () => fresh({}, SHIP - 14, { span: 330, slow: 1 }), live: drive, steps: [
    { t: 'The bridge opens', bad: 1, s: 'A ship passes, and the bridge is open for 60 milliseconds. All that waits or arrives falls into the water.', ...go(9, (x) => x.ship && x.sim.t > SHIP + 14), do: [[0, (x) => { x.pace = 9; x.halt = false; x.aim = (x) => { if (!x.ship && x.sim.t >= SHIP - 4) { x.ship = 1; x.sim.close(60); } return x.ship && x.sim.t > SHIP + 12; }; }]], is: (x) => x.sim.shut > x.sim.t && x.sim.drops > 9 },
    { t: 'It goes quiet', s: 'The last answers come in, then no more. The sender thinks that its packets are still on the way.', ...go(16, (x) => x.sim.t > SHIP + 60), is: (x) => x.sim.shut <= x.sim.t && x.sim.flows[0].flight > 0 && x.sim.t - x.heardAt > 30 && !x.wokeAt },
    { t: 'Only the clock', key: 1, bad: 1, s: 'After 200 ms or more. Nobody says that the bridge is back: only its clock can wake the sender.', ...go(60, (x) => x.wokeAt && x.sim.t > x.wokeAt + 1), is: (x) => x.wokeAt - x.heardAt > 200 && x.sim.flows[0].w === 1,
      ask: { q: 'The bridge is back after 60 ms. When does the sender go on?', options: [{ t: 'At once', no: 'It cannot see the bridge.' }, { t: 'One round trip later', no: 'There is nothing on the road that could answer.' }, { t: 'After 200 ms or more' }], right: () => { const ms = wakes(); return ms > 200 ? 2 : ms > 60 ? 1 : 0; } } },
    { t: 'From 1 again', s: 'It trusts nothing now. The window starts at 1, doubles up to half of what it was, and then adds one by one.', ...go(16, (x) => x.sim.flows[0].w >= x.sim.flows[0].limit, { }), is: (x) => x.sim.flows[0].w >= x.sim.flows[0].limit && x.sim.flows[0].limit < 13 },
  ] },
  { name: 'Two on one bridge', hook: 'A second sender wants to cross. Nobody tells the two how to share.', start: () => fresh(PAIR, 1000, { span: 420, two: 1 }), live: drive, steps: [
    { t: 'B starts with 1', s: 'A had the bridge to itself. Now B starts, with 1 packet.', ...go(16, (x) => x.sim.t > 1050), is: (x) => x.sim.flows[1].n > 0 && x.sim.flows[1].log[0][1] === 1 && x.sim.flows[1].w < x.sim.flows[0].w },
    { t: 'Who wins?', key: 1, s: () => { const [a, b] = shares(); return `The same for both: A gets ${mb(a)} and B gets ${mb(b)} Mbit/s. Halving takes more from the one that has more.`; }, ...go(520, (x) => x.sim.t >= 6000, { span: 1600, markAt: 3000, stopAt: 6000, sharp: 1 }), is: (x) => { const l = x.sim.flows.map((f) => x.sim.speed(f)); return l.every((v, i) => mb(v) === mb(shares()[i])) && Math.abs(l[0] - l[1]) < .5; },
      ask: { q: 'A is far ahead. Both halve after a loss, and both add one for each round trip. How does it end?', options: [{ t: 'A stays ahead', no: 'Halving takes more from A than from B.' }, { t: 'Both get the same' }, { t: 'B overtakes A', no: 'As soon as B has more, halving hurts B more.' }], right: () => { const [a, b] = shares(); return Math.abs(a - b) < .15 * (a + b) ? 1 : a > b ? 0 : 2; } } },
    { t: 'B stops caring', bad: 1, key: 1, s: 'Now B ignores every loss and keeps its full speed. A gives way each time, until almost nothing is left for A.', ...go(300, (x) => x.sim.t > x.deaf + 1500), do: [[0, (x) => { const b = x.sim.flows[1]; b.rule = 'deaf'; b.speed = 12; x.sim.beat(b); x.deaf = x.sim.t; x.pace = 300; x.halt = false; x.sharp = 0; x.stopAt = undefined; x.markAt = x.deaf + 700; x.aim = (x) => x.sim.t > x.deaf + 1700; }]], is: (x) => x.sim.speed(x.sim.flows[0]) < .6 },
    { t: 'Good manners', s: 'This bridge does not check who is polite. The internet stays stable because senders keep the rule on their own.', ...go(40, (x) => x.sim.t > x.deaf + 1760, { }), is: (x) => x.sim.speed(x.sim.flows[0]) < .6 && x.sim.used > .95 },
  ] },
];
export const story = proves(CHAPTERS);

/* ---------- mission: every loss means a full road? ---------- */
const WIND = { loss: 0, rtt: 16 }, windy = (v) => ({ flows: [{ rtt: v.rtt }], loss: v.loss, seed: 7 }), blown = (v) => { const s = new Pipe(windy(v)).run(1000).mark().run(8000); return { used: s.used, cuts: s.flows[0].cuts }; };
const SHOW = (n) => `${n}%`;

export default {
  id: 'tcp-congestion-control', rule: 'Send more until something is lost, then halve. Every sender finds its share that way.', made: 'A simulation, packet by packet, in slow motion. Linux starts with 10 packets, not 1',
  create({ ring, mini }) {
    const st = createStory(CHAPTERS, { ring }); let v = {}, spot = [], run = null;
    /* Break it runs for ever: the curve shows the last teeth */
    const free = (x, dt) => { drive(x, dt); const s = x.sim; x.from = Math.max(x.from, s.t - x.span); if (x.ship && s.t > s.shut + 30) x.ship = 0; };
    const setup = (v) => { const flows = [{ rtt: v.rtt, rule: v.rule }]; if (v.b !== 'none') flows.push({ rtt: 16, rule: v.b === 'deaf' ? 'deaf' : v.rule, speed: 12, start: 5 }); return { flows, room: v.room, loss: v.loss, jitter: flows.length > 1 ? 1 : 0, seed: 3 }; };
    const begin = () => { const x = fresh(setup(v), 900 + v.rtt * 25, { pace: 7 + v.rtt * 1.35, span: 500 + v.rtt * 34, high: (v.rtt + v.room) * 1.25 + 2, two: v.b !== 'none', free: 1 }); x.speed = x.pace; x.hist = []; x.from = Math.max(0, x.sim.t - x.span); st.open(x, free); };
    if (mini) { const x = fresh({ flows: [{ rtt: 16 }] }, 640, { pace: 50, span: 640, high: 29, free: 1 }); x.speed = 50; x.from = 0; st.open(x, free); }
    const scene = {
      chapters: st.chapters, follow: st.follow, tick: st.tick, get rest() { return st.rest; }, close: 'More until it hurts, then half. No router says a word, and still everybody gets a share.',
      facts() { const x = st.x, s = x.sim; if (run) return [['Bridge used', pct(s.used)], ['Window', Math.floor(s.flows[0].w)]]; if (x.two) { const l = x.marked ? s.flows.map((f) => s.speed(f)) : lately(x).speed; return [['A gets', `${mb(l[0])} Mbit/s`], ['B gets', `${mb(l[1])} Mbit/s`]]; } return [['Window', Math.floor(s.flows[0].w)], ['Lost', s.drops]]; },

      lead: 'Change the road under a running download. Press the bridge or a sender.',
      knobs: [
        { kind: 'dial', id: 'room', name: 'Queue', value: 8, list: [2, 4, 8, 16, 32, 64], show: (n) => String(n) },
        { kind: 'dial', id: 'rtt', name: 'Round trip', value: 16, list: [8, 16, 32, 64], show: (n) => `${n} ms` },
        { kind: 'dial', id: 'loss', name: 'Wind', value: 0, list: [0, .1, .5, 1, 2, 5], show: SHOW },
        { kind: 'pick', id: 'b', name: 'A second sender', value: 'none', options: [['none', 'nobody'], ['same', 'keeps the rule'], ['deaf', 'ignores losses']] },
        { kind: 'pick', id: 'rule', name: 'After a loss', value: 'reno', options: [['reno', 'half (Reno)'], ['cubic', '70% (CUBIC)']] },
        { kind: 'do', id: 'ship', name: 'Open the bridge', what: 'for 60 ms, a ship passes' }, { kind: 'do', id: 'trip', name: 'Lose one packet', what: 'the next one that arrives' },
      ],
      free(x) { run = null; v = { ...x }; begin(); }, set(x, id) { run = null; const s = st.x.sim, old = v; v = { ...x }; if (id === 'room' && old.rtt === v.rtt && !s.shut) { s.room = v.room; st.x.high = (v.rtt + v.room) * 1.25 + 2; st.x.hist = []; } else if (id === 'loss') { s.loss = v.loss; st.x.hist = []; } else begin(); },
      press(id) {
        const x = st.x, s = x.sim, ship = () => { if (s.shut > s.t) return; x.ship = 1; s.close(60); }; if (id === 'ship') { ship(); return undefined; } if (id === 'trip') { s.trip = s.flows[0]; return undefined; }
        if (id === 'bridge') return { name: 'The bridge', what: 'The slowest link on the way. One packet of 1,500 bytes passes in each millisecond: 12 Mbit/s.', acts: [['Open it for 60 ms', ship]] };
        const f = s.flows[+id]; if (!f) return undefined; return { name: s.flows.length > 1 ? `Sender ${'AB'[+id]}` : 'The sender', what: f.rule === 'deaf' ? 'It sends one packet in each millisecond, whatever happens.' : `It may have ${Math.floor(f.w)} packets on the way. So far it has cut its window ${f.cuts} times.`, acts: f.rule === 'deaf' ? [] : [['Lose one of its packets', () => { s.trip = f; }]] };
      },
      tell() {
        const x = st.x, s = x.sim, l = lately(x), f = s.flows[0]; if (s.shut > s.t) return { text: 'The bridge is open. All that arrives falls into the water, and no answer comes back.', bad: 1 };
        if (x.wokeAt === undefined && x.servedAt !== undefined && s.t - x.servedAt > 40 && s.shut) return { text: `The bridge is back, and the sender does not know. It has heard nothing for **${Math.round(s.t - x.heardAt)} ms**.`, bad: 1 };
        if (v.b === 'deaf') return { text: `B ignores every loss. A gives way each time and gets **${mb(l.speed[0])}** of 12 Mbit/s.`, bad: l.speed[0] < 3, acts: [['B keeps the rule', (d) => d.put('b', 'same')]] };
        if (v.b === 'same') { const [a, b] = l.speed, far = v.rtt !== 16; return { text: `A gets **${mb(a)}** and B gets **${mb(b)}** Mbit/s. ${far ? `B’s round trip takes 16 ms, A’s takes ${v.rtt}. The shorter one adds packets more often.` : 'They never spoke to each other: the losses told them.'}`, acts: far ? [['The same road for both', (d) => d.put('rtt', 16)]] : [['A longer road for A', (d) => d.put('rtt', 64)]] }; }
        if (v.loss && l.used < .97 && (v.loss > .1 || v.room > 4)) return { text: `The wind takes ${v.loss}% of the packets, and for the sender each one means a full road. The bridge is busy for **${pct(l.used)}** of the time.`, bad: l.used < .7, acts: [['Stop the wind', (d) => d.put('loss', 0)]] };
        if (v.room >= 32 && !v.loss && l.used > .9) return { text: `The bridge is ${l.used > .995 ? 'never' : 'hardly ever'} idle, but a packet waits up to **${Math.round(s.time(1500) * v.room)} ms** in the queue. The whole round trip without it takes ${v.rtt} ms.`, acts: [['Only 8 places', (d) => d.put('room', 8)]] };
        if (v.room <= 4 && l.used < .97) return { text: `Hardly any queue: after each cut the bridge stands idle for a while. It is busy for **${pct(l.used)}** of the time.`, acts: [['Give it 16 places', (d) => d.put('room', 16)]] };
        return { text: `The window climbs, loses a packet and falls to ${v.rule === 'cubic' ? '70%' : 'half'}. The bridge is busy for **${pct(l.used)}** of the time.`, acts: [['Add a second sender', (d) => d.put('b', 'same')], ['Let the wind blow', (d) => d.put('loss', 2)]] };
      },
      meters() { const x = st.x, s = x.sim, l = lately(x); return [['Bridge used', pct(l.used), l.used < .7], ['Wait in the queue', `${Math.round(s.flows[0].wait)} ms`, s.flows[0].wait > 30], ['Lost', `${(l.lost * 100).toFixed(1)}%`, l.lost > .05]]; },
      spots: () => spot,

      mission: {
        name: 'Every loss means a full road', say: 'It sounds safe: when something is lost, slow down.', tempt: '"Packets are lost when the road is full. So halving after a loss is always right, and the bridge stays busy."', goal: 'Find a road where this sender uses less than half of the bridge, although nobody else is there.',
        knobs: [{ kind: 'dial', id: 'loss', name: 'The wind takes', value: 0, list: [0, .1, .5, 1, 2, 5], show: SHOW }, { kind: 'dial', id: 'rtt', name: 'Round trip', value: 16, list: [8, 16, 32, 64], show: (n) => `${n} ms` }],
        check(q) { const r = blown({ ...WIND, ...q }); return r.used < .5 ? { ok: 'broken', said: `The bridge was busy for **${pct(r.used)}** of the time. The wind took ${q.loss}% of the packets, and the window was cut ${r.cuts} times, on an empty road.` } : { ok: 'same', said: `The bridge was busy for ${pct(r.used)} of the time. ${q.loss ? 'The window recovers fast enough here.' : 'Only a full queue makes it lose packets, so the rule works.'}` }; },
        watch: (q) => (q.loss ? `The wind blows ${q.loss}% of the packets off the bridge. A round trip takes ${q.rtt} ms. Watch the window.` : `No wind, and a round trip of ${q.rtt} ms. Watch the window.`),
        hint: 'A radio link loses packets on its own. And after each cut, it takes many round trips to climb back.',
        why: 'The sender cannot tell wind from a full road. Each loss halves the window, and it gets back only one packet for each round trip. So a long road with a little loss stays nearly empty. This is why Google built BBR: it measures speed and delay, and does not wait for a loss.', breaks: { loss: 1, rtt: 64 },
      },
      stand(q) { run = 1; const w = { ...WIND, ...q }; st.open(fresh(windy(w), 1000, { span: 600, high: (w.rtt + 8) * 1.25 + 2, wind: w.loss, free: 1 }), () => {}); },
      trial(q, instant) {
        run = 1; const w = { ...WIND, ...q }, x = fresh(windy(w), 1000, { pace: 5 + w.rtt * 1.3, span: 900, high: (w.rtt + 8) * 1.25 + 2, wind: w.loss, slow: 0 }), secs = 9, low = x.pace; let left = 8000;
        const pace = (t) => low + (t < 2 ? 0 : ease((t - 2) / 2.5) * x.top); { let a = 0; for (let t = 0; t < secs; t += 1 / 60) a += (t < 2 ? 0 : ease((t - 2) / 2.5)) / 60; x.top = (8000 - low * secs) / a; }
        st.play(x, { secs, live: (x, dt) => { const ms = Math.min(left, pace(x.t) * dt); left -= ms; x.speed = ms / dt; x.sim.run(ms); x.view += (Math.max(x.span, x.sim.t - x.from) - x.view) * (1 - Math.exp(-dt * 5)); if (left > 0 && x.t > secs - .05) { x.sim.run(left); left = 0; } }, until: () => left <= 0 }, instant);
      },
      draw,
    };

    /* ---------- the picture ---------- */
    /* where everything stands: a strait from above, land on both sides */
    function plan(p, x) {
      const { w, h, slim: S } = p, M = p.mini, T = M ? h * .66 : S ? h * .54 : h * .545, y0 = M ? T * .5 : S ? T * .47 : T * .5, two = x.two, room = Math.min(x.sim.room, 64);
      const sx = M ? 15 : S ? 27 : 60, rx = w - (M ? 15 : S ? 27 : 60), xa = sx + (M ? 10 : S ? 19 : 36), xb = rx - (M ? 10 : S ? 19 : 36), q1 = w * (S ? .54 : .565), long = M ? 56 : S ? 78 : 172, b1 = q1 + (M ? 40 : S ? 62 : 156);
      return { w, h, S, M, T, y0, sx, rx, xa, xb, q0: q1 - long, q1, b1, pitch: long / room, room, lane: M ? 5 : S ? 8 : 15, thin: M ? 3 : S ? 4.6 : 8, off: two ? (S ? 29 : 52) : 0, two, z: M ? .27 : S ? (two ? .4 : .5) : two ? .74 : .95 };
    }
    const side = (L, i) => (L.two ? (i ? 1 : -1) * L.off : 0), bendAt = (L, x) => 1 - ease((x - L.xa) / (L.q0 - (L.M ? 4 : L.S ? 8 : 26) - L.xa)), yAt = (L, x, i) => L.y0 + side(L, i) * bendAt(L, x), slotX = (L, place) => L.q1 - (place - .5) * L.pitch;
    /* how far every packet is from the bridge, in places; a packet that will not fit has none */
    function places(s) {
      const out = new Map(), ser = s.time(SIZE); let F = s.busy ? s.busy.on + s.time(s.busy.size) : s.t; for (const q of s.one.list) { out.set(q, (F - s.t) / ser); F += ser; }
      for (const q of [...s.live].filter((q) => q.st === 'road').sort((a, b) => a.in - b.in)) { if (s.shut > q.in) { out.set(q, .4); continue; } const start = Math.max(q.in, F), n = (start - q.in) / ser; if (n > s.room + 1e-3) { out.set(q, -1); continue; } out.set(q, n); F = start + ser; } return out;
    }
    const linkX = (L, s, q, t = s.t) => lerp(slotX(L, 0), L.xb, clamp((t - q.on) / (s.time(q.size) + q.f.d2)));
    function sky(L, i) { const up = i === 0, a = [L.rx, L.y0 + (up ? -1 : .55) * (L.M ? 12 : L.S ? 26 : 56)], b = [L.sx, L.y0 + side(L, i) + (up ? -1 : .3) * (L.M ? 12 : L.S ? 26 : 56) * (L.two ? .8 : 1)]; return arc(a, b, (up ? -1 : 1) * (L.M ? 9 : L.S ? 16 : up ? (L.two ? 18 : 44) : 56)); }

    function draw(p) {
      const x = st.x; if (!x) return; const s = x.sim, L = plan(p, x), { M, S, T, y0 } = L, t = p.t, open = x.ship ? clamp(Math.min((s.t - (s.shut - 60)) / 12, (s.shut + 14 - s.t) / 12)) : 0;
      p.raw((g) => { land(g, L, t, open); roads(g, L, open, s); if (x.ship) ship(g, L, clamp((s.t - (s.shut - 58)) / 62), t); if (x.wind) gusts(g, L, t, x.wind); });

      /* the machines */
      const quiet = x.heardAt !== undefined && s.flows[0].flight > 0 && s.t - x.heardAt > 30 && !s.flows[1];
      s.flows.forEach((f, i) => {
        const y = y0 + side(L, i), deaf = f.rule === 'deaf', name = L.two ? 'AB'[i] : 'Sender'; unit(p, 's' + i, 'app', L.sx, y, { z: L.z, on: 0, act: clamp(x.speed / 40, .25, 1), bad: quiet && !i ? 1 : 0 });
        if (M) return; const sub = deaf ? 'full speed' : quiet && !i ? `hears nothing` : `window ${Math.floor(f.w)}`, tone = quiet && !i ? CORAL : f.w < f.limit && !L.two ? YELLOW : PAPER, sz = S ? 14 : 15.5, yy = y + 25 * L.z + sz;
        if (L.two) { p.word('n' + i, S ? 4 : 14, yy + (S ? 1 : 0), S ? `${name} ${deaf ? 'full speed' : Math.floor(f.w)}` : `${name}, ${sub}`, { size: sz, weight: 650, color: i ? [205, 186, 255] : [160, 206, 255] }); return; }
        p.word('n' + i, S ? 4 : L.sx, yy, name, { size: sz, weight: 650, align: S ? 'left' : 'center', color: PAPER }); p.word('w' + i, S ? 4 : L.sx, yy + sz * 1.25, sub, { size: sz, weight: 650, align: S ? 'left' : 'center', color: tone });
      });
      unit(p, 'r', 'app', L.rx, y0, { z: M ? .27 : S ? .5 : .95, act: .4 }); if (!M) p.word('rn', S ? L.w - 4 : L.rx, y0 + 25 * (S ? .5 : .95) + (S ? 14 : 15.5), 'Receiver', { size: S ? 14 : 15.5, weight: 650, align: S ? 'right' : 'center', color: PAPER });
      if (!M) {
        const up = y0 - L.lane - (S ? 11 : 19), full = s.waiting >= s.room, calls = S && x.words && x.speed < 30 && s.t < (x.cutAt ?? Infinity) + 9 && [...s.live].some((q) => q.st === 'back' && q.dup); if (!calls) p.word('q', (L.q0 + L.q1) / 2, up, S ? 'queue' : `queue: ${s.waiting} of ${s.room}`, { size: small(p), weight: 600, align: 'center', color: full ? CORAL : PAPER }); if (!calls) p.word('b', (L.q1 + L.b1) / 2 + (S ? 4 : 0), up, open > .1 ? 'open' : S ? '12 Mbit/s' : 'bridge: 12 Mbit/s', { size: small(p), weight: 600, align: 'center', color: open > .1 ? CORAL : PAPER });
      }
      if (quiet && !M) { const f = s.flows[0], u = clamp((s.t - x.heardAt) / Math.max(1, f.due - x.heardAt)); p.raw((g) => { g.lineWidth = S ? 3 : 4; g.strokeStyle = 'rgba(6,11,17,.8)'; g.beginPath(); g.arc(L.sx, y0 - 18 * L.z, 44 * L.z + (S ? 3 : 0), 0, 7); g.stroke(); g.strokeStyle = css(CORAL); g.beginPath(); g.arc(L.sx, y0 - 18 * L.z, 44 * L.z + (S ? 3 : 0), -Math.PI / 2, -Math.PI / 2 + u * Math.PI * 2); g.stroke(); }); badge(p, `${Math.round(s.t - x.heardAt)} ms`, L.sx + (S ? 26 : 66), y0 - (S ? 27 : 46), { back: CORAL }); }

      packets(p, x, L); falls(p, x, L); answers(p, x, L); chart(p, x, L);
      const bx = L.q1 - 4, by = y0 - (S ? 18 : 30); spot = [...s.flows.map((f, i) => ({ id: String(i), label: L.two ? `Sender ${'AB'[i]}` : 'The sender', x: Math.max(0, L.sx - 40 * L.z), y: Math.max(0, y0 + side(L, i) - 62 * L.z), w: 80 * L.z, h: 82 * L.z })), { id: 'bridge', label: 'The bridge', x: bx, y: by, w: L.b1 - L.q1 + 8, h: (S ? 36 : 60) }];
    }

    /* ---------- land, water, roads ---------- */
    const coast = (L, right) => { const at = right ? L.b1 + (L.M ? 3 : L.S ? 5 : 12) : L.q0 - (L.M ? 3 : L.S ? 6 : 20), a = L.M ? 2 : L.S ? 3.5 : 8, l = []; for (let y = -4; y <= L.T + 4; y += L.M ? 6 : 9) { const k = y / L.T * 7 + (right ? 2 : 0), d = Math.abs(y - L.y0) / L.T; l.push([at + (right ? 1 : -1) * (Math.sin(k) * a + Math.sin(k * 2.3 + 1) * a * .5 + d * d * (L.M ? 22 : L.S ? 34 : 90)), y]); } return l; };
    function land(g, L, t, open) {
      const { w, T, M, S } = L, A = coast(L, 0), B = coast(L, 1); g.save(); g.beginPath(); g.roundRect(0, 0, w, T, M ? 0 : 9); g.clip();
      const sea = g.createLinearGradient(0, 0, 0, T); sea.addColorStop(0, 'rgba(10,32,54,.95)'); sea.addColorStop(1, 'rgba(7,20,36,.95)'); g.fillStyle = sea; g.fillRect(0, 0, w, T);
      g.lineCap = 'round'; const step = M ? 9 : S ? 13 : 21; for (let k = 0; k * step < T + step; k++) { const y = k * step + 5, x0 = L.q0 - 90, x1 = L.b1 + 90, sh = Math.sin(t * .5 + k * 1.7) * 12; g.strokeStyle = css(BLUE, .1 + .05 * Math.sin(k * 2.1)); g.lineWidth = M ? .8 : 1.3; for (let j = 0; j < 7; j++) { const c = x0 + ((j * 97 + k * 53) % (x1 - x0)) + sh, l = 9 + (j * 13 + k * 7) % 17; g.beginPath(); g.moveTo(c - l * (M ? .4 : S ? .6 : 1), y); g.quadraticCurveTo(c, y - (M ? 1.4 : 3.4) * (1 + .5 * Math.sin(t * 1.3 + j + k)), c + l * (M ? .4 : S ? .6 : 1), y); g.stroke(); } }
      for (const [l, edge] of [[A, -20], [B, w + 20]]) { g.beginPath(); g.moveTo(edge, -10); l.forEach(([a, b]) => g.lineTo(a, b)); g.lineTo(edge, T + 10); g.closePath(); g.lineWidth = M ? 5 : S ? 8 : 15; g.strokeStyle = css(BLUE, .09); g.stroke(); g.lineWidth = M ? 2 : 4; g.strokeStyle = css(BLUE, .16); g.stroke(); g.fillStyle = 'rgba(21,33,45,1)'; g.fill(); g.lineWidth = 1.2; g.strokeStyle = 'rgba(140,164,188,.4)'; g.stroke(); }
      g.restore();
    }
    function ribbon(g, L, i, from, to, y) { g.beginPath(); const n = L.two ? 18 : 1; for (let k = 0; k <= n; k++) { const a = lerp(from, to, k / n), b = yAt(L, a, i) + y; if (k) g.lineTo(a, b); else g.moveTo(a, b); } }
    function roads(g, L, open, s) {
      const { q0, q1, b1, xa, xb, y0, lane, thin, M, S } = L, D = M ? 2.4 : S ? 4 : 8, ends = L.two ? [0, 1] : [0]; g.lineCap = 'butt'; const band = (draw, r, col, line) => { draw(0); g.lineWidth = r * 2 + (M ? 1 : 2.4); g.strokeStyle = line; g.stroke(); draw(0); g.lineWidth = r * 2; g.strokeStyle = col; g.stroke(); }, road = 'rgba(38,53,68,1)', rim = 'rgba(134,152,170,.55)';
      /* shadows on the water, posts, and the thickness of the pier and of the bridge */
      g.fillStyle = 'rgba(3,8,14,.5)'; g.fillRect(q0 - 2, y0 + lane + D, q1 - q0 + 2, D * 1.3); if (open < .5) g.fillRect(q1, y0 + thin + D, b1 - q1 + 10, D);
      g.fillStyle = 'rgba(17,27,38,1)'; for (let k = 0; k <= 4; k++) g.fillRect(lerp(q0 + 3, q1 - 5, k / 4), y0 + lane, M ? 1.6 : 4, D * 2); g.fillStyle = 'rgba(24,36,49,1)'; g.fillRect(q0 - 4, y0 + lane - 1, q1 - q0 + 4, D);
      for (const i of ends) band(() => ribbon(g, L, i, xa - 14, q0 + 2, 0), lane * (L.two ? .72 : 1), road, rim); band(() => { g.beginPath(); g.moveTo(b1 - 1, y0); g.lineTo(xb + 14, y0); }, lane, road, rim); band(() => { g.beginPath(); g.moveTo(q0, y0); g.lineTo(q1, y0); }, lane, 'rgba(31,45,60,1)', rim);
      if (L.two) { g.fillStyle = road; g.fillRect(q0 - (S ? 9 : 28), y0 - lane + .6, S ? 11 : 32, lane * 2 - 1.2); }
      g.setLineDash(M ? [4, 5] : S ? [6, 7] : [12, 13]); g.lineWidth = M ? .8 : 1.4; g.strokeStyle = 'rgba(200,212,224,.3)'; for (const i of ends) { ribbon(g, L, i, xa, q0 - (L.two ? (S ? 10 : 30) : 4), 0); g.stroke(); } g.beginPath(); g.moveTo(b1 + 8, y0); g.lineTo(xb, y0); g.stroke(); g.setLineDash([]);
      /* the places to wait */
      if (L.pitch > 3) { g.strokeStyle = 'rgba(200,212,224,.17)'; g.lineWidth = 1; for (let k = 1; k < L.room; k++) { const a = q1 - k * L.pitch; g.beginPath(); g.moveTo(a, y0 - lane * .72); g.lineTo(a, y0 + lane * .72); g.stroke(); } } if (s.waiting >= s.room) { g.strokeStyle = css(CORAL, .85); g.lineWidth = M ? 1.4 : 2; g.strokeRect(q0, y0 - lane, q1 - q0, lane * 2); }
      /* the funnel, then the bridge: two halves that swing open */
      const half = (b1 - q1) / 2, deck = (dir, x0) => { const l = half * (1 - .8 * ease(open)), up = ease(open) * (M ? 5 : S ? 9 : 20); g.save(); g.translate(x0, y0); g.fillStyle = 'rgba(18,28,39,1)'; if (open < .3) g.fillRect(dir > 0 ? 0 : -l, thin - 1, l, D * .8); g.beginPath(); g.moveTo(0, -thin); g.lineTo(dir * l, -thin - up); g.lineTo(dir * l, thin - up); g.lineTo(0, thin); g.closePath(); g.fillStyle = open > .05 ? 'rgba(66,84,102,1)' : 'rgba(46,63,80,1)'; g.fill(); g.strokeStyle = open > .3 ? css(CORAL, .9) : 'rgba(168,186,204,.75)'; g.lineWidth = M ? 1 : 1.8; g.beginPath(); g.moveTo(0, -thin); g.lineTo(dir * l, -thin - up); g.moveTo(0, thin); g.lineTo(dir * l, thin - up); g.stroke(); g.strokeStyle = 'rgba(168,186,204,.24)'; g.lineWidth = 1; const n = M ? 3 : S ? 4 : 7; for (let k = 0; k < n; k++) { const a = dir * l * k / n, b = dir * l * (k + 1) / n, u = up * k / n, v2 = up * (k + 1) / n; g.beginPath(); g.moveTo(a, -thin - u); g.lineTo(b, thin - v2); g.moveTo(a, thin - u); g.lineTo(b, -thin - v2); g.stroke(); } g.restore(); };
      deck(1, q1); deck(-1, b1);
      for (const a of [q1, b1]) { g.fillStyle = 'rgba(30,44,58,1)'; g.strokeStyle = 'rgba(168,186,204,.6)'; g.lineWidth = 1; for (const q of [-1, 1]) { g.beginPath(); g.roundRect(a - (M ? 1.6 : S ? 3 : 5), y0 + q * (thin + (M ? 2 : S ? 3.4 : 6)) - (M ? 1.6 : S ? 3 : 5), M ? 3.2 : S ? 6 : 10, M ? 3.2 : S ? 6 : 10, 2); g.fill(); g.stroke(); } }
    }
    function ship(g, L, u, t) {
      const z = L.M ? .3 : L.S ? .55 : 1, x = (L.q1 + L.b1) / 2, y = lerp(L.T + 60 * z, -60 * z, u); if (u <= 0 || u >= 1) return; g.save(); g.beginPath(); g.rect(0, 0, L.w, L.T); g.clip(); g.translate(x, y); g.scale(z, z); g.strokeStyle = css(BLUE, .3); g.lineWidth = 2; for (const q of [-1, 1]) { g.beginPath(); g.moveTo(q * 10, 34); g.quadraticCurveTo(q * 20, 60, q * 34, 92 + 3 * Math.sin(t * 5)); g.stroke(); }
      g.fillStyle = 'rgba(196,208,220,1)'; g.beginPath(); g.moveTo(0, -44); g.quadraticCurveTo(17, -20, 15, 34); g.lineTo(-15, 34); g.quadraticCurveTo(-17, -20, 0, -44); g.fill(); g.fillStyle = 'rgba(48,66,84,1)'; g.beginPath(); g.moveTo(0, -34); g.quadraticCurveTo(12, -14, 11, 29); g.lineTo(-11, 29); g.quadraticCurveTo(-12, -14, 0, -34); g.fill(); g.fillStyle = css(CORAL); g.fillRect(-7, -8, 14, 9); g.fillStyle = css(BLUE); g.fillRect(-7, 4, 14, 9); g.fillStyle = 'rgba(226,234,242,1)'; g.fillRect(-7, 17, 14, 8); g.restore();
    }
    function gusts(g, L, t, n) { g.lineCap = 'round'; for (let k = 0; k < 4; k++) { const u = (t * .45 + k * .27) % 1, x = lerp(L.q1 - 20, L.b1 + 24, (k * .37) % 1) + u * 20, y = lerp(-6, L.y0 + (L.S ? 14 : 30), u), a = Math.sin(u * Math.PI) * clamp(.2 + n * .2, 0, .75); g.strokeStyle = css(PAPER, a); g.lineWidth = L.S ? 1.2 : 2; g.beginPath(); g.moveTo(x - (L.S ? 10 : 24), y - (L.S ? 14 : 34)); g.quadraticCurveTo(x + 5, y - 16, x, y); g.stroke(); } }

    /* ---------- packets, falls, answers ---------- */
    const crate = (g, L, x, y, c) => { const w = L.M ? 5 : L.S ? 7 : 16, h = L.M ? 5 : L.S ? 8 : 13; g.fillStyle = css(blend(c, [8, 14, 22], .62)); g.beginPath(); g.roundRect(x - w / 2, y - h / 2 + (L.M ? 1 : L.S ? 1.6 : 3), w, h, L.S ? 2 : 3); g.fill(); g.fillStyle = css(blend(c, [16, 40, 74], .22)); g.beginPath(); g.roundRect(x - w / 2, y - h / 2, w, h, L.S ? 2 : 3); g.fill(); if (!L.M) { g.strokeStyle = css(blend(c, [255, 255, 255], .45), .8); g.lineWidth = L.S ? .8 : 1.2; g.beginPath(); g.moveTo(x - w / 2 + 2.5, y - h / 2 + 1); g.lineTo(x + w / 2 - 2.5, y - h / 2 + 1); g.stroke(); } };
    /* in fast motion a packet is a trail of light on its road */
    const trail = (g, L, x, y, c, long) => { const from = Math.max(L.xa - 6, x - Math.min(long, L.M ? 15 : L.S ? 26 : 62)); if (x - from < 2) return; const q = g.createLinearGradient(from, 0, x + 1, 0); q.addColorStop(0, css(c, 0)); q.addColorStop(1, css(blend(c, [255, 255, 255], .15), .95)); g.strokeStyle = q; g.lineCap = 'round'; g.lineWidth = L.M ? 3 : L.S ? 4.4 : 8; g.beginPath(); for (let k = 0; k <= 5; k++) { const a = lerp(from, x, k / 5); if (k) g.lineTo(a, y(a)); else g.moveTo(a, y(a)); } g.stroke(); };
    const move = (g, L, x, y, c, long) => { if (long > (L.M ? 6 : L.S ? 8 : 15)) trail(g, L, x, y, c, long); else crate(g, L, x, y(x), c); };
    function packets(p, x, L) {
      const s = x.sim, at = places(s), fast = x.speed > 14 && !L.M, per = x.speed / 60;
      p.raw((g) => { for (const q of s.live) {
        const c = q.again && !L.two ? YELLOW : TINT[q.f.i]; if (q.st === 'line') { let n = at.get(q); if (fast) n = Math.ceil(n - 1e-6); crate(g, L, slotX(L, n), L.y0, c); }
        else if (q.st === 'road' && s.t >= q.go) { const n = at.get(q), to = n < 0 ? L.q0 - (L.M ? 2 : L.S ? 3 : 8) : slotX(L, n), a = lerp(L.xa, to, clamp((s.t - q.go) / (q.in - q.go))); move(g, L, a, (v) => yAt(L, v, q.f.i), c, (to - L.xa) / (q.in - q.go) * per * .9); }
        else if (q.st === 'link') { const a = linkX(L, s, q), sp = (L.xb - slotX(L, 0)) / (s.time(q.size) + q.f.d2); move(g, L, a, () => L.y0, c, sp * per * .9); }
      } });
    }
    /* what falls lies in the water for a moment, then it is gone */
    function falls(p, x, L) {
      const { M, S } = L, z = M ? .42 : S ? .6 : 1, l = x.fell.filter((f) => x.t - f.at < 1.5), show = x.words ? x.fell.at(-1) : null;
      p.raw((g) => l.forEach((f, k) => {
        const u = x.t - f.at, wind = f.why === 'wind', from = f.why === 'full' ? [L.q0 - (M ? 2 : S ? 3 : 8), L.y0 + L.lane * .4] : wind || f.u > 0 ? [lerp(slotX(L, 0), L.xb, clamp(f.u)), L.y0] : [f.slot === 0 ? L.q1 + 2 : slotX(L, f.slot + .5), L.y0], X = from[0] + (wind ? 16 : f.why === 'full' ? 3 + (k % 5) * 5 : (k % 3) * 4 - 4) * z * Math.min(1, u * 2.4), deep = L.lane + (34 + (k * 17) % 22) * z, d = clamp(u / .42), Y = from[1] + (wind ? .8 : 1) * deep * d * d;
        if (d < 1) { g.save(); g.translate(X, Y); g.rotate(d * 1.5 * (k % 2 ? 1 : -1)); crate(g, L, 0, 0, CORAL); g.restore(); return; }
        const r = clamp((u - .42) / 1.05); g.strokeStyle = css(CORAL, .9 * (1 - r)); g.lineWidth = M ? 1.2 : 2.2; for (const q of [1, .55]) { g.beginPath(); g.ellipse(X, Y, (5 + 26 * r) * z * q, (2.4 + 11 * r) * z * q, 0, 0, 7); g.stroke(); } if (r < .3) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = 1 - r / .3; g.drawImage(glow(CORAL), X - 17 * z, Y - 17 * z, 34 * z, 34 * z); }
      }));
      if (show && !M && x.sim.t < (x.cutAt ?? Infinity) + 9) badge(p, `${show.seq} is gone`, L.q0 + (S ? 24 : 30), L.y0 + L.lane + (S ? 27 : 54), { back: CORAL });
    }
    function answers(p, x, L) {
      const s = x.sim, { M, S } = L; let last = -99;
      p.raw((g) => { g.lineWidth = 1; s.flows.forEach((f, i) => { const path = sky(L, i); g.strokeStyle = css(PAPER, .1); g.beginPath(); for (let k = 0; k <= 20; k++) { const [a, b] = path(k / 20); if (k) g.lineTo(a, b); else g.moveTo(a, b); } g.stroke(); }); for (const q of s.live) if (q.st === 'back') { const u = clamp((s.t - q.home) / q.f.d3), [a, b] = sky(L, q.f.i)(u), c = q.dup && !L.two ? CORAL : blend(TINT[q.f.i], [255, 255, 255], .45), r = M ? 3.4 : S ? 5 : 8.5; g.globalCompositeOperation = 'lighter'; g.globalAlpha = .75; g.drawImage(glow(c), a - r, b - r, r * 2, r * 2); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.fillStyle = css(c); g.beginPath(); g.arc(a, b, M ? 1 : S ? 1.7 : 2.8, 0, 7); g.fill(); } });
      if (x.words && !M && x.speed < 30) for (const q of s.live) if (q.st === 'back' && q.dup && s.t < (x.cutAt ?? Infinity) + 9) { const u = clamp((s.t - q.home) / q.f.d3), [a, b] = sky(L, 0)(u); if (Math.abs(a - last) < (S ? 74 : 96)) continue; last = a; badge(p, S ? `${q.ack}?` : `I need ${q.ack}`, a, b + (S ? 0 : -1), { back: CORAL }); }
    }

    /* ---------- the window over time ---------- */
    function chart(p, x, L) {
      const s = x.sim, { M, S, T, w, h } = L, to = Math.max(x.from + x.view, s.t), from = x.free ? Math.max(0, to - x.view) : x.from, high = x.free && L.two ? (x.top = lerp(x.top ?? x.high, Math.max(14, ...s.flows.flatMap((f) => (f.rule === 'deaf' ? [] : f.log.filter(([t]) => t >= from).map(([, y]) => y)))) * 1.3, .06)) : x.high, bdp = Math.round(s.flows[0].rtt / s.time(SIZE)), cap = bdp + s.room, X0 = M ? 0 : S ? 2 : 6, Y0 = T + (M ? 3 : S ? 5 : 9), curves = s.flows.filter((f) => f.rule !== 'deaf').map((f) => ({ pts: [...f.log.filter(([t], i, l) => t >= from || (l[i + 1]?.[0] ?? Infinity) >= from).map(([t, y]) => [Math.max(from, t), y]), [s.t, f.w]], color: TINT[f.i], width: M ? 1.8 : 2.8, fill: !L.two })), lead = s.flows[0];
      const sz = small(p), tall = h - Y0 - (M ? 2 : 9) - (M ? 0 : sz + 9), near = (cap - bdp) / high * tall < sz * 1.25, wide = (cap - bdp) / high * tall > sz * 3, clock = `${count(Math.round((to - from) / 10) * 10)} ms`;
      const G = plot(p, 'win', X0, Y0, w - X0 * 2, h - Y0 - (M ? 2 : 9), { xs: [from, Math.max(from + 1, to)], ys: [0, high], curves, lines: M || L.two ? [] : [{ y: bdp, color: GREY }, { y: cap, color: CORAL }], ty: M ? [] : L.two ? [[0, '0'], [10, '10'], [20, '20']] : [[0, '0'], ...(near ? [] : [[bdp, String(bdp)]]), [cap, String(cap)]], names: ['', S ? 'window' : 'window: how many packets may be on the way'], dot: M ? [s.t, lead.w] : null });
      if (M) return; p.word('clock', w - X0 - 1, Y0 + sz, clock, { size: sz, align: 'right', color: PAPER, weight: 600 });
      if (!L.two) { p.word('l1', w - X0 - 8, G.y(bdp) + (wide ? -6 : S ? 14 : 17), 'the road is full', { size: sz, align: 'right', color: SUB }); p.word('l2', w - X0 - 8, G.y(cap) - 6, 'the queue is full too', { size: sz, align: 'right', color: [255, 160, 146] }); }
      s.flows.forEach((f, i) => { if (f.rule === 'deaf') return; const a = G.x(s.t), b = G.y(f.w); p.light(a, b, S ? 13 : 20, L.two ? TINT[i] : YELLOW, .6); p.raw((g) => { g.fillStyle = css(L.two ? TINT[i] : YELLOW); g.beginPath(); g.arc(a, b, S ? 3.6 : 5.4, 0, 7); g.fill(); g.lineWidth = 1.5; g.strokeStyle = 'rgba(6,11,17,.9)'; g.stroke(); }); });
      if (L.two) { const g1 = w - X0 - (S ? 60 : 78) - p.text(clock, sz) - (S ? 10 : 18); ['A', 'B'].forEach((n, i) => { p.bar('lg' + i, g1 + i * (S ? 30 : 38), Y0 + (S ? 5 : 6), 11, 11, { color: TINT[i], r: 2.5 }); p.word('ln' + i, g1 + 15 + i * (S ? 30 : 38), Y0 + (S ? 15 : 17), n, { size: small(p), weight: 650, color: PAPER }); }); }
    }
    return scene;
  },
};
