/* Bufferbloat: a silo in front of a narrow line. What does not leave at once piles up in it, and its level is the time that the next word of a call
   has to wait. Every packet comes from run/sims/pipe.js: 10 Mbit/s are 1.2 milliseconds for a packet of 1,500 bytes, and a call sends 200 bytes in each 20 ms. */
import { createStory, proves, unit, badge, small } from '../kit.js';
import { clamp, lerp, ease, css, blend, count, glow, YELLOW, BLUE, CORAL, PAPER, SUB, GREY } from '../pen.js';
import { Pipe, INTERVAL, TARGET, ride, go, once } from '../sims/pipe.js';

const CALL = { every: 20, size: 200, rtt: 40 }, PHOTOS = { rtt: 40, window: 10, rule: 'cubic', start: 200 }, LATE = 150;
const line = (o = {}) => new Pipe({ rate: 10, room: 1000, fast: 10, flows: [CALL, PHOTOS], ...o }), mb = (n) => (n >= 9.95 ? n.toFixed(0) : n.toFixed(1)), ms = (n) => `${n < 9.95 ? n.toFixed(1) : count(Math.round(n))} ms`;
/* milliseconds: how long everything that waits needs to get out, and how long a word that comes now would wait */
const need = (s, bytes) => bytes * 8 / (s.rate * 1000), left = (s) => (s.busy ? Math.max(0, s.busy.on + s.time(s.busy.size) - s.t) : 0), own = (s) => s.how === 'fq' && !s.tunnel, held = (s) => s.one.bytes + s.flows.reduce((n, f) => n + f.q.bytes, 0);
const level = (s) => need(s, held(s)) + left(s), ahead = (s) => (own(s) ? need(s, s.flows[0].q.bytes) + left(s) : level(s));

/* top: how many places the silo shows, see: where that is going; win: how many milliseconds the curve shows */
function fresh(sim, view = {}) { const x = { sim, pace: 60, speed: 0, top: 1000, see: 1000, win: 1600, span: 1600, trace: [], fell: [], hist: [], out: [0], slip: [], rang: 0, max: 0, low: Infinity, ...view }; x.top = x.see; x.win = x.span; return listen(x); }
/* a run that has a past: the curve shows it when a chapter starts */
function since(sim, t, view = {}) { const x = fresh(sim, view); sim.run(Math.max(0, t - x.span)); while (sim.t < t) { sim.run(Math.min(x.span / 260, t - sim.t)); note(x); } x.out = [0]; x.max = 0; x.low = Infinity; x.fell = []; x.cutAt = undefined; return listen(x); }
function listen(x) { x.sim.drops = 0; x.sim.mark(); x.sim.hear = (k, p) => heard(x, k, p); x.hist = []; return x; }
function heard(x, k, p) {
  const s = x.sim, t = x.t ?? 0, ring = (...a) => { if (x.ring && t - x.rang > .17) { x.rang = t; x.ring(...a); } }; if (k === 'cut') { x.cutAt = s.t; x.cutFrom = Math.floor(p.before); x.cutTo = Math.floor(p.w); ring('hit'); return; } if (k === 'silence') return;
  const up = p.f.i; if (up && (k === 'serve' || (k === 'drop' && p.why === 'codel'))) { x.out[0]++; x.out[up] = (x.out[up] || 0) + 1; if (k === 'drop') { x.slip[0] = (x.slip[0] || 0) + 1; x.slip[up] = (x.slip[up] || 0) + 1; } }
  if (k === 'drop') { if (t - (x.fell.at(-1)?.at ?? -1) > .028) x.fell.push({ at: t, why: p.why, up }); if (x.fell.length > 26) x.fell.shift(); ring('no'); } if (k === 'serve' && !up) { x.max = Math.max(x.max, p.on - p.in); x.did = p; } if (k === 'reach' && !up) { x.spoke = t; if (p === x.word) { x.heard = t; if (x.ring) x.ring('win'); } else if (x.speed < 120) ring('step', .62, 'soft'); }
}
/* the curve is a little calmer than each single packet: an average over about 6 ms */
function note(x) { const s = x.sim, z = x.trace.at(-1), a = ahead(s), b = level(s), k = z ? 1 - Math.exp(-(s.t - z[0]) / 6) : 1; x.trace.push([s.t, z ? lerp(z[1], a, k) : a, z ? lerp(z[2], b, k) : b]); }
function flow(x, dt) {
  const s = x.sim; ride(x, dt); if (x.say && (!x.word || x.word.why)) x.word = [...s.live].find((p) => !p.f.i && p.n >= x.say && (p.st === 'road' || p.st === 'line'));
  x.top = Math.exp(lerp(Math.log(x.top), Math.log(x.see), 1 - Math.exp(-dt * 3.4))); x.win = Math.exp(lerp(Math.log(x.win), Math.log(x.span), 1 - Math.exp(-dt * 3.4))); x.slip = x.slip.map((n) => n * Math.exp(-dt * 9));
  x.low = Math.min(x.low, ahead(s)); note(x); while (x.trace.length > 2 && x.trace[1][0] < s.t - Math.max(x.win, x.span) * 1.02) x.trace.shift();
  if (!x.hist.length || s.t - x.hist.at(-1).t >= 100) { x.hist.push({ t: s.t, got: s.flows.map((f) => f.got), drops: s.drops, sent: s.sent }); if (x.hist.length > 14) x.hist.shift(); }
}
const lately = (x) => { const s = x.sim, a = x.hist[0] || { t: s.t, got: [], drops: 0, sent: 0 }, t = Math.max(1, s.t - a.t); return { up: s.flows.reduce((n, f, i) => (i ? n + (f.got - (a.got[i] ?? f.got)) * f.size * 8 / t / 1000 : n), 0), lost: (s.drops - a.drops) / Math.max(1, s.sent - a.sent) }; };
const hello = (x) => ({ say: x.sim.flows[0].n, word: null, heard: undefined, said: x.t });

/* ---------- what the simulation says ---------- */
const measure = (o) => once(() => { const s = line(o).run(4000).mark(); let max = 0; s.hear = (k, p) => { if (k === 'serve' && !p.f.i) max = Math.max(max, p.on - p.in); }; s.run(6000); return { max, up: s.speed(s.flows[1]) }; });
const BIG = measure({}), SMALL = measure({ room: 50 }), EACH = measure({ how: 'fq' });
const over = once(() => { const s = line().run(6000); s.change('codel'); s.run(4400); s.until(() => s.one.first > s.t); let n = 0, cut = null; s.hear = (k, p) => { if (cut) return; if (k === 'drop') n++; if (k === 'cut') cut = [Math.floor(p.before), Math.floor(p.w)]; }; s.until(() => cut); return { n, cut }; });
const ten = once(() => { const s = line().run(6000); s.change('codel'); s.run(4900).mark(); let max = 0; s.hear = (k, p) => { if (k === 'serve' && !p.f.i) max = Math.max(max, p.on - p.in); }; s.run(10000); return { max, up: s.speed(s.flows[1]) }; });
/* how many packets of the upload leave between the moment a word arrives and the moment it leaves */
const before = (o) => once(() => { const s = line(o).run(1530); let w = null, n = 0, done = 0; const n0 = s.flows[0].n; s.hear = (k, p) => { if (done) return; if (k === 'serve' && !p.f.i && p.n >= n0) done = 1; else if (k === 'serve' && w) n++; }; s.until(() => { if (!w) w = [...s.live].find((p) => !p.f.i && p.n >= n0 && p.st === 'line'); return done; }); return n; });
const PASS = before({ how: 'fq' }), TUNNEL = before({ how: 'fq', tunnel: true });

const CHAPTERS = [
  { name: 'A call and an upload', hook: 'You talk to a friend. Then your laptop starts to upload photos on the same line.', start: () => fresh(line().run(40), { span: 900 }), live: flow, steps: [
    { t: 'Only the call', s: 'Every 20 ms, a small packet with your voice leaves. The queue in the router is empty, so nothing waits.', ...go(55, (x) => x.sim.t > 165), is: (x) => x.sim.flows[0].n >= 8 && x.max < 1.3 && ahead(x.sim) < 1.3 },
    { t: 'The upload starts', s: 'It sends more and more, as every sender does. What the line cannot take yet waits in the queue.', ...go(95, (x) => x.sim.waiting > 130), is: (x) => x.sim.waiting > 130 && x.sim.drops === 0 },
    { t: 'Nobody slows down', bad: 1, s: 'Nothing is lost, so the upload sees no reason to slow down. It fills all 1,000 places.', ...go(270, (x) => x.sim.drops > 0, { span: 1600 }), is: (x) => x.sim.waiting > 998 && x.cutAt === undefined },
    { t: 'Hello?', bad: 1, key: 1, s: () => `${(BIG().max / 1000).toFixed(1)} seconds. Each packet in front of it takes 1.2 milliseconds, and there are 1,000 of them.`, ...go(300, (x) => x.heard !== undefined, (x) => ({ ...hello(x), sharp: 1 })), is: (x) => { const w = x.word.on - x.word.in; return w > 1150 && w < 1200; },
      ask: { q: '1,000 packets of 1,500 bytes wait for a line with 10 Mbit/s. How long does your next word wait?', options: [{ t: '12 milliseconds', no: 'That is only 10 packets.' }, { t: '120 milliseconds', no: 'That is only 100 packets.' }, { t: '1.2 seconds' }], right: () => { const w = BIG().max; return w > 600 ? 2 : w > 60 ? 1 : 0; } } },
    { t: 'And it stays long', bad: 1, s: 'Packets are lost now and then, and the upload slows down a little. But the queue does not get short again.', ...go(1500, (x) => x.sim.t > 10000, { span: 7000, low: Infinity }), is: (x) => x.low > 300 },
  ] },
  { name: 'What is it good for?', hook: '1,000 places cost you more than a second. What does the upload get for them?', start: () => fresh(line({ room: 50 }).run(40), { span: 900, ghost: 1 }), live: flow, steps: [
    { t: 'Only 50 places', s: 'The same line and the same upload, but now the queue has 50 places instead of 1,000.', ...go(190, (x) => x.sim.t > 680), is: (x) => x.sim.room === 50 && x.sim.drops > 0 && x.sim.waiting > 40 },
    { t: 'As fast as before', key: 1, s: () => `Nothing. It gets ${mb(SMALL().up)} of 10 Mbit/s, the same as with 1,000 places. A queue cannot make the line faster.`, ...go(1900, (x) => x.sim.t >= 10000, { span: 6000, markAt: 4000, stopAt: 10000, sharp: 1 }), is: (x) => Math.abs(x.sim.speed(x.sim.flows[1]) - BIG().up) < .05,
      ask: { q: 'How much speed does the upload lose when the queue has 50 places and not 1,000?', options: [{ t: 'Nearly all of it', no: 'The line is still busy all the time.' }, { t: 'About half', no: 'The line is still busy all the time.' }, { t: 'Nothing' }], right: () => { const a = SMALL().up / BIG().up; return a > .97 ? 2 : a > .3 ? 1 : 0; } } },
    { t: 'What the rest did', s: () => `And a word waits ${Math.round(SMALL().max)} ms at most, not ${count(Math.round(BIG().max))}. The other 950 places did nothing but make it late.`, ...go(90, (x) => x.sim.t > 10160, { both: 1 }), is: (x) => x.max < 60 && Math.round(BIG().max) > 1150 },
    { t: 'A good queue', s: '40 packets arrive at once, and 48 ms later they are gone. For such a crowd, a queue is the right thing.', do: [[0, (x) => { const s = line({ flows: [CALL] }).run(100); s.join({ rtt: 40, window: 40, end: 40 }); Object.assign(x, { sim: s, see: 60, span: 120, trace: [], out: [0], ghost: 0, both: 0, halt: false, sharp: 0, stopAt: undefined, markAt: undefined, pace: 20, aim: (x) => x.sim.t > 168 }); listen(x); }]], secs: 1, until: (x) => x.halt && x.speed < .4, is: (x) => x.sim.flows[1].n === 40 && !x.sim.waiting && x.max > 5 && x.sim.t < 175 },
  ] },
  { name: 'A queue with a clock', hook: 'CoDel does not count packets. It looks at how long each one has waited.', start: () => since(line(), 6000, { span: 5000 }), live: flow, steps: [
    { t: 'CoDel takes over', bad: 1, s: 'A full queue again, and now CoDel takes over. It throws packets away, sooner and sooner, until the upload gives way.', ...go(1000, (x) => x.sim.t > 6400 && x.sim.waiting < 2, (x) => { x.sim.change('codel'); return {}; }), is: (x) => x.sim.waiting < 9 && x.sim.drops > 300 && x.sim.t < 10400 },
    { t: 'A stamp for each packet', s: 'A close look. Each packet gets a stamp when it comes in. On the way out, CoDel reads how long it has waited.', ...go(260, (x) => x.sim.t > 10400 && x.sim.one.first > x.sim.t, { see: 9, span: 900 }), is: (x) => x.sim.one.first > 0 && ahead(x.sim) > TARGET - 1 },
    { t: 'More than 5 ms', bad: 1, s: 'Up to 5 ms is fine. Now it is more, so a clock starts: does it stay like that for 100 ms in a row?', ...go(24, (x) => x.sim.t > x.sim.one.first - 7, { span: 400 }), is: (x) => x.sim.one.first > x.sim.t && x.sim.one.first - x.sim.t < 9 },
    { t: 'One is enough', key: 1, s: () => `One. The upload hears of it and slows down: ${over().cut[1]} packets on the way instead of ${over().cut[0]}. The queue runs empty.`, ...go(11, (x) => x.cutAt > x.mine && !x.sim.waiting, (x) => ({ mine: x.sim.t, lost: x.sim.drops })), is: (x) => x.cutFrom === over().cut[0] && x.cutTo === over().cut[1] && over().n === 1 && x.sim.waiting < 3,
      ask: { q: 'Too long for 100 ms. How many of its packets does CoDel throw away before the upload slows down?', options: [{ t: 'All of them', no: 'Then the line would stand still.' }, { t: 'Every second one', no: 'That is far more than a sender needs.' }, { t: 'One' }], right: () => (over().n === 1 ? 2 : 1) } },
    { t: 'The price', s: () => `10 seconds later: a word waited ${Math.round(ten().max)} ms at most, and the upload got ${mb(ten().up)} of 10 Mbit/s. That is the price.`, ...go(2300, (x) => x.sim.t >= 20900, { span: 9000, markAt: 10900, stopAt: 20900, sharp: 1 }), is: (x) => mb(x.sim.speed(x.sim.flows[1])) === mb(ten().up) && ten().max < 12 },
  ] },
  { name: 'A queue of your own', hook: 'Short is good. But why do your words wait behind the photos at all?', start: () => since(line({ how: 'fq' }), 1512, { see: 9, span: 260 }), live: flow, steps: [
    { t: 'Two queues', s: 'FQ-CoDel gives each flow a queue of its own: the photos wait in one, and your words have the other.', ...go(6, (x) => x.sim.t > 1529), is: (x) => own(x.sim) && x.sim.flows[1].q.list.length >= 4 },
    { t: 'Straight through', key: 1, s: 'None of them. A queue that was empty goes first, so a word waits only for the packet that is leaving.', ...go(6.5, (x) => x.word?.on && x.sim.t > x.word.on + 5, hello), is: (x) => x.word.on - x.word.in < 1.21 && PASS() === 0 && x.sim.flows[1].q.list.length >= 3,
      ask: { q: '5 packets of the upload are waiting. Now a word arrives. How many of them leave before it?', options: [{ t: 'All 5', no: 'They wait in another queue.' }, { t: '2 or 3, they take turns', no: 'A queue that was empty goes first.' }, { t: 'None of them' }], right: () => (PASS() === 0 ? 2 : PASS() < 4 ? 1 : 0) } },
    { t: 'Into the tunnel', key: 1, bad: 1, s: 'They wait behind the photos again. From outside, the tunnel looks like one flow, so it gets one queue.', ...go(7, (x) => x.word?.on && x.sim.t > x.word.on + 3, (x) => { x.sim.change('fq', true); return hello(x); }), is: (x) => x.word.on - x.word.in > 3 && x.sim.tunnel,
      ask: { q: 'Now your laptop sends everything through a VPN, one encrypted tunnel. What happens to your words?', options: [{ t: 'They still go first', no: 'The router cannot see any more which packets are words.' }, { t: 'They wait behind the photos again' }], right: () => (TUNNEL() > PASS() ? 1 : 0) } },
    { t: 'Four queues, one line', s: () => `The same line and the same upload. A word waits ${count(Math.round(BIG().max))} ms, ${Math.round(SMALL().max)}, ${Math.round(ten().max)} or ${Math.round(EACH().max)}: only the queue is different.`, do: [[0, (x) => { x.sim.change('fq'); x.bars = x.t; x.say = x.word = null; x.pace = 9; x.halt = false; const end = x.sim.t + 28; x.aim = (x) => x.sim.t > end; }]], secs: 2.5, until: (x) => x.halt && x.speed < .2, is: () => BIG().max > 1000 && SMALL().max < 60 && ten().max < 12 && EACH().max < 1.3 },
  ] },
];
export const story = proves(CHAPTERS);

/* ---------- mission: 50 places are enough? ---------- */
const HOME = { rate: 10, ups: 1 }, crowd = (n) => [CALL, ...Array.from({ length: n }, (_, i) => ({ ...PHOTOS, start: 200 + i * 130 }))], home = (q) => line({ rate: q.rate, room: 50, flows: crowd(q.ups) });
const verdict = (q) => { const s = home(q); let max = 0; s.hear = (k, p) => { if (k === 'serve' && !p.f.i) max = Math.max(max, p.on - p.in); }; s.run(7000); return max; };
const speeds = (n) => `${n} Mbit/s`;

export default {
  id: 'bufferbloat', rule: 'A queue that never gets empty only makes everything late. Measure its time, not its length.', made: 'A simulation, packet by packet. The upload keeps 70% after a loss, as Linux does',
  create({ ring, mini }) {
    const st = createStory(CHAPTERS, { ring }); let v = {}, spot = [], run = 0;
    /* Break it: how much of the silo is shown follows the level */
    const STEPS = [9, 20, 50, 120, 300, 1000], live = (x, dt) => { flow(x, dt); const s = x.sim, most = x.trace.reduce((m, [, , b]) => Math.max(m, b), 0) / s.time(1500) * 1.12, fit = STEPS.find((n) => n >= most) || 1000; if (fit > x.see || fit * 2.2 < x.see) x.see = fit; };
    const begin = () => { run = 0; st.open(since(line({ rate: v.rate, room: v.room, how: v.how, tunnel: v.vpn === 'on', flows: crowd(v.ups) }), 1500, { pace: 1000, span: 5000, see: 1000 }), live); st.x.speed = 1000; };
    if (mini) { const x = since(line({ room: 100, flows: crowd(1) }), 640, { pace: 330, see: 108, span: 2300 }); x.speed = 330; st.open(x, (x, dt) => { flow(x, dt); const k = x.t % 11, how = k > 6 ? 'codel' : 'tail'; if (x.sim.how !== how) x.sim.change(how); }); }
    const scene = {
      chapters: st.chapters, follow: st.follow, tick: st.tick, get rest() { return st.rest; }, close: 'A queue is for a moment. If it lasts, it only makes you wait.',
      facts() { const x = st.x; return [['A word waits', ms(ahead(x.sim))], [v.ups > 1 && !run && x.free ? 'Uploads' : 'Upload', `${mb(lately(x).up)} Mbit/s`]]; },

      lead: 'Call a friend while the photos go up. Change the queue, and press the silo.',
      knobs: [
        { kind: 'dial', id: 'room', name: 'Places', value: 1000, list: [10, 50, 200, 1000], show: count }, { kind: 'dial', id: 'rate', name: 'Line', value: 10, list: [1, 2, 5, 10, 20, 50], show: (n) => `${n} Mbit/s` }, { kind: 'dial', id: 'ups', name: 'Uploads', value: 1, list: [0, 1, 2, 4], show: String },
        { kind: 'pick', id: 'how', name: 'When it gets long', value: 'tail', options: [['tail', 'drop when full'], ['codel', 'CoDel'], ['fq', 'a queue for each']] }, { kind: 'pick', id: 'vpn', name: 'Your laptop sends', value: 'off', options: [['off', 'openly'], ['on', 'all in a VPN']] },
        { kind: 'do', id: 'hello', name: 'Say hello', what: 'and follow the word' }, { kind: 'do', id: 'crowd', name: 'Open a web page', what: '40 packets at once' },
      ],
      free(x) { v = { ...x }; begin(); st.x.free = 1; },
      set(x, id) {
        const old = v, s = st.x.sim; v = { ...x }; if (id === '*' || !st.x.free) { begin(); st.x.free = 1; return; } if (id === 'room') s.room = v.room; if (id === 'rate') { s.rate = v.rate; st.x.trace = []; } if (id === 'how' || id === 'vpn') { s.change(v.how, v.vpn === 'on'); st.x.out = [0]; }
        if (id === 'ups') { const on = s.flows.filter((f) => f.i && !f.end && !f.off); for (let k = v.ups; k < on.length; k++) on[k].off = true; for (let k = on.length; k < v.ups; k++) { const f = s.join({ ...PHOTOS, start: (k - on.length) * 130 }); f.base = f.got; } } st.x.hist = []; void old;
      },
      press(id) {
        const x = st.x, s = x.sim, greet = () => Object.assign(x, hello(x)); if (id === 'hello' || id === 'you') { greet(); return undefined; } if (id === 'crowd') { s.join({ rtt: 40, window: 40, end: 40 }); return undefined; }
        if (id === 'silo') return { name: 'The queue in the router', what: `${count(s.waiting)} packets wait here. At ${v.rate} Mbit/s, the last one leaves in ${ms(level(s))}. ${s.how === 'tail' ? 'What finds no place is lost.' : 'CoDel lets the wait grow over 5 ms only for a moment.'}`, acts: [['Say hello', greet]] };
        if (id === 'up') { const f = s.flows.find((f) => f.i && !f.end && !f.off); return { name: 'The upload', what: f ? `It has ${count(Math.floor(f.flight))} packets on the way. It has slowed down ${f.cuts} times so far, each time after a loss.` : 'Nothing is being uploaded.', acts: [] }; } return undefined;
      },
      tell() {
        const x = st.x, s = x.sim, a = ahead(s), l = lately(x); if (!v.ups) return { text: s.waiting > 3 ? `A web page: 40 packets at once. ${v.how === 'fq' && v.vpn === 'off' ? 'They have a queue of their own, and a word waits' : 'Until they are gone, a word waits'} **${ms(a)}**.` : `Only the call is there. A word waits **${ms(a)}**.`, acts: [['Start an upload', (d) => d.put('ups', 1)]] };
        if (v.how === 'tail' && a > LATE) return { text: `The upload fills the queue, and a word waits **${ms(a)}**. The line does not get any faster for that.`, bad: 1, acts: [['Let CoDel watch it', (d) => d.put('how', 'codel')], ...(v.room > 50 ? [['Only 50 places', (d) => d.put('room', 50)]] : [])] };
        if (v.how === 'tail') return { text: `${count(v.room)} places are at most **${ms(s.time(1500) * v.room)}** at ${v.rate} Mbit/s. At another speed that is quite different.`, acts: v.rate > 1 ? [['Slow line: 1 Mbit/s', (d) => d.put('rate', 1)]] : [['Let CoDel watch it', (d) => d.put('how', 'codel')]] };
        if (v.how === 'codel') return { text: `CoDel lets the queue be long only for a moment. A word waits **${ms(a)}** now, and the upload gets **${mb(l.up)}** of ${v.rate} Mbit/s.`, acts: [['A queue for each', (d) => d.put('how', 'fq')]] };
        if (v.vpn === 'on') return { text: `One tunnel, one queue: a word waits behind the photos, now **${ms(a)}**. CoDel still keeps it short.`, acts: [['Leave the VPN', (d) => d.put('vpn', 'off')]] };
        return { text: `Your words have a queue of their own. They wait **${ms(a)}**, whatever the ${v.ups > 1 ? `${v.ups} uploads do` : 'upload does'}.`, acts: [['Put all into a VPN', (d) => d.put('vpn', 'on')], ...(v.ups < 4 ? [['4 uploads', (d) => d.put('ups', 4)]] : [])] };
      },
      meters() { const x = st.x, s = x.sim, a = ahead(s), l = lately(x); return [['A word waits', ms(a), a > LATE], ['In the queue', count(s.waiting)], ['Thrown away', `${(l.lost * 100).toFixed(1)}%`, l.lost > .05]]; },
      spots: () => spot,

      mission: {
        name: '50 places are enough', say: 'Big queues are the problem, so everybody gets a small one.', tempt: '"With 1,000 places a word waits more than a second. With 50 it is 59 ms. So every router gets 50 places, and calls are fine."', goal: 'Leave the 50 places as they are. Find a line where a word waits longer than 150 ms.',
        knobs: [{ kind: 'dial', id: 'rate', name: 'Speed of the line', value: 10, list: [1, 2, 5, 10, 20, 50], show: speeds }, { kind: 'dial', id: 'ups', name: 'Uploads', value: 1, list: [1, 2, 4], show: String }],
        check(q) { const w = { ...HOME, ...q }, max = verdict(w), each = 12 / w.rate; return max > LATE ? { ok: 'broken', said: `At ${w.rate} Mbit/s each packet takes ${+each.toFixed(1)} ms, and a word waited up to **${Math.round(max)} ms**, with only 50 places.` } : { ok: 'same', said: `At ${w.rate} Mbit/s each packet takes ${+each.toFixed(2)} ms, and a word waited ${Math.round(max)} ms at most. The call is fine.` }; },
        watch: (q) => `${q.rate} Mbit/s, ${q.ups === 1 ? 'one upload' : `${q.ups} uploads`} and 50 places. Watch the level: how long does a word wait?`,
        hint: 'A packet that takes 1.2 ms here takes longer on another line. Wi-Fi gets slower when you walk away.',
        why: '50 packets are 60 ms at 10 Mbit/s, and 600 ms at 1 Mbit/s. A Wi-Fi link changes its speed while you walk through the house. So a fixed number of places is right for one speed only. CoDel measures the time that packets wait instead, and time is what you feel in a call.', breaks: { rate: 1 },
      },
      stand(q) { run = 1; const w = { ...HOME, ...q }; st.open(fresh(home(w).run(120), { see: 60 * Math.max(1, 2.2 - w.rate / 10), fix: 1, span: 1500 }), () => {}); },
      trial(q, instant) { run = 1; const w = { ...HOME, ...q }, x = fresh(home(w).run(120), { pace: 900, see: 60, fix: 1, span: 6900 }); x.stopAt = 7000; x.aim = (x) => x.sim.t >= 7000; st.play(x, { secs: 8, live: (x, dt) => { flow(x, dt); }, until: (x) => x.sim.t >= 7000 }, instant); },
      draw,
    };

    /* ---------- the picture ---------- */
    function plan(p) {
      const { w, h, slim: S } = p, M = p.mini, SW = M ? 54 : S ? 82 : 176, SX = w - (M ? 78 : S ? 128 : 306), T0 = M ? 21 : S ? 48 : 82, B0 = h - (M ? 21 : S ? 45 : 62), z = M ? .24 : S ? .42 : .92;
      const sx = M ? 13 : S ? 22 : 56, rx = w - (M ? 11 : S ? 18 : 50); return { w, h, S, M, SW, SX, SE: SX + SW, cx: SX + SW / 2, T0, B0, H: B0 - T0, rail: M ? 9 : S ? 17 : 34, up: M ? 26 : S ? 47 : 108, down: w - (M ? 21 : S ? 38 : 106), yp: B0 + (M ? 13 : S ? 23 : 37), C0: M ? 32 : S ? 92 : 162, C1: SX - (M ? 2 : S ? 5 : 11), z, sx, rx, bore: M ? 3 : S ? 5 : 9,
        you: [sx, M ? 34 : S ? T0 + 12 : T0 + 32], photos: [sx, M ? 82 : S ? T0 + 112 : T0 + 196], friend: [rx, M ? 84 : S ? B0 - 14 : B0 - 34], cloud: [rx, M ? 40 : S ? T0 + 34 : T0 + 76] };
    }
    /* along a line with corners: u 0..1 */
    const along = (pts) => { const l = pts.slice(1).map((q, i) => Math.hypot(q[0] - pts[i][0], q[1] - pts[i][1])), all = l.reduce((a, b) => a + b, 0) || 1; return (u) => { let d = clamp(u) * all; for (let i = 0; i < l.length; i++) { if (d <= l[i] || i === l.length - 1) { const k = l[i] ? d / l[i] : 0; return [lerp(pts[i][0], pts[i + 1][0], k), lerp(pts[i][1], pts[i + 1][1], k)]; } d -= l[i]; } return pts.at(-1); }; };
    /* the queues that stand in the silo: one, or one for each flow */
    function rooms(x, L) { const s = x.sim; if (!own(s)) return [{ list: s.one.list.length || s.how !== 'fq' ? s.one.list : s.flows[0].q.list, X: L.SX, W: L.SW, i: 0, all: 1 }]; const ups = s.flows.filter((f) => f.i && (!f.off || f.q.list.length) && (!f.end || f.q.list.length)), W = L.SW / (ups.length + 1); return [...ups.map((f, k) => ({ list: f.q.list, X: L.SX + k * W, W, i: f.i, f })), { list: s.flows[0].q.list, X: L.SX + ups.length * W, W, i: -1, f: s.flows[0] }]; }
    const ink = [0, 1, 2, 3].map((k) => css(blend(BLUE, [12, 30, 56], .2 + k * .11)));
    function draw(p) {
      const x = st.x; if (!x) return; const L = plan(p), s = x.sim, { M, S } = L, R = rooms(x, L), top = x.fix ? (x.top = Math.max(x.top, lerp(x.top, Math.max(60, ...x.trace.map(([, , b]) => b / s.time(1500))) , .1))) : x.top, full = s.time(1500) * top, Y = (v) => L.B0 - clamp(v / full, 0, 1.03) * L.H, per = x.speed / 60 / s.time(1500), wall = clamp(s.room / top) * L.H, codel = s.how !== 'tail', a = ahead(s), late = a > LATE;
      const mouth = (f) => { const r = R.length === 1 ? R[0] : R.find((r) => r.f === f) || R[0]; return [r.X + r.W / 2, r]; }, pileTop = (r) => { const b = r.list.reduce((n, q) => n + q.size, 0); return L.B0 - clamp(b / 1500 / top) * L.H; };
      const inWay = (f) => { const [mx, r] = mouth(f), y0 = f.i ? L.photos[1] : L.you[1]; return along([[L.sx + 34 * L.z, y0], [L.up, y0], [L.up, L.rail], [mx, L.rail], [mx, Math.min(pileTop(r), L.B0)]]); }, outWay = (f) => { const y = f.i ? L.cloud[1] : L.friend[1]; return along([[L.cx, L.yp], [L.down, L.yp], [L.down, y], [L.rx - 30 * L.z, y]]); };
      p.raw((g) => { tubes(g, L); silo(g, L, x, R, wall, top); R.forEach((r) => pile(g, L, x, r, top, per)); });
      if (x.bars && !M) bars(p, x, L); else trace(p, x, L, Y, full, top);
      const at = traffic(p, x, L, R, inWay, outWay, per); spills(p, x, L); if (codel && !M) inspector(p, x, L, R, top);

      /* the machines */
      const talk = x.t - (x.spoke ?? -9) < .2 ? 1 : .2; unit(p, 'you', 'people', ...L.you, { z: L.z, act: .7 }); unit(p, 'up', 'files', ...L.photos, { z: L.z, act: s.flows.some((f) => f.i && !f.off) ? clamp(x.speed / 80, .3, 1) : 0, off: v.ups === 0 && x.free ? 1 : 0 }); unit(p, 'fr', 'people', ...L.friend, { z: L.z, act: talk, hot: talk > .5 ? .5 : 0 }); unit(p, 'cl', 'app', ...L.cloud, { z: L.z, act: .5 });
      if (!M) {
        const sz = small(p), name = (k, t, [ux, uy], o) => p.word(k, S ? (ux < 100 ? 2 : L.w - 2) : ux, uy + 25 * L.z + sz * (S ? .95 : 1), t, { size: sz, weight: 650, align: S ? (ux < 100 ? 'left' : 'right') : 'center', color: PAPER, ...o }); name('ny', 'You', L.you); name('nu', 'Photos', L.photos); if (!S) name('nc', 'Cloud', L.cloud); if (S) p.word('nf', L.w - 2, L.h - 4, 'Friend', { size: sz, weight: 650, align: 'right', color: PAPER }); else name('nf', 'Friend', L.friend);
        if (!S || s.how === 'tail') p.word('rate', S ? L.cx - 33 : (L.cx + L.down) / 2, L.yp + L.bore + sz * .98 + (S ? 0 : 1), `${s.rate} Mbit/s`, { size: sz, weight: 600, align: S ? 'left' : 'center', color: PAPER });
        if (x.said !== undefined && x.t - x.said < 1.1) badge(p, 'Hello?', L.you[0] + (S ? 24 : 46), L.you[1] - 40 * L.z, { back: YELLOW });
        if (x.word && at.word && x.heard === undefined) badge(p, 'Hello?', at.word[0], at.word[1], { back: YELLOW }); if (x.heard !== undefined && x.word && x.t - x.heard < 6) badge(p, 'Hello?', L.friend[0] - (S ? 8 : 4), L.friend[1] - (S ? 26 : 58), { back: YELLOW });
        if (!x.bars) { const t = ms(a), by = clamp(Y(level(s)), L.T0 + 14, L.B0 - 14); badge(p, t, L.C1 - p.text(t, S ? 14 : 14.5, 700) / 2 - (S ? 12 : 19), own(s) ? L.B0 - 14 : by, { back: late ? CORAL : YELLOW }); }
      }
      spot = [{ id: 'silo', label: 'The queue in the router', x: L.SX, y: L.T0, w: L.SW, h: L.H }, { id: 'you', label: 'You: say hello', x: Math.max(0, L.sx - 38 * L.z), y: L.you[1] - 44 * L.z, w: 76 * L.z, h: 66 * L.z }, { id: 'up', label: 'The upload', x: Math.max(0, L.sx - 38 * L.z), y: L.photos[1] - 44 * L.z, w: 76 * L.z, h: 66 * L.z }];
    }

    /* ---------- tubes and the silo ---------- */
    function tubes(g, L) {
      const { S, M, bore: b } = L, path = (pts) => { g.beginPath(); pts.forEach(([a, c], i) => { if (!i) g.moveTo(a, c); else if (i === pts.length - 1) g.lineTo(a, c); else g.arcTo(a, c, pts[i + 1][0], pts[i + 1][1], M ? 4 : S ? 8 : 14); }); }, ways = [[[L.sx + 26 * L.z, L.photos[1]], [L.up, L.photos[1]], [L.up, L.rail], [L.SE + (M ? 5 : S ? 8 : 20), L.rail]], [[L.sx + 26 * L.z, L.you[1]], [L.up + .1, L.you[1]]], [[L.cx, L.B0 + 2], [L.cx, L.yp], [L.down, L.yp], [L.down, L.cloud[1]], [L.rx - 22 * L.z, L.cloud[1]]], [[L.down, L.friend[1]], [L.rx - 22 * L.z, L.friend[1]]]];
      g.lineCap = 'butt'; g.lineJoin = 'round'; for (const [w, c] of [[b * 2 + (M ? 1.4 : 3), 'rgba(140,160,182,.62)'], [b * 2, 'rgba(15,25,37,1)']]) for (const q of ways) { path(q); g.lineWidth = w; g.strokeStyle = c; g.stroke(); }
    }
    function silo(g, L, x, R, wall, top) {
      const { SX, SE, cx, B0, T0, H, M, S, bore: b } = L, Tw = B0 - Math.max(wall, M ? 4 : 8), foot = B0 + (M ? 8 : S ? 13 : 23), more = x.sim.room > top * 1.03, body = () => { g.beginPath(); g.moveTo(SX, Tw); g.lineTo(SX, B0); g.lineTo(cx - b, foot); g.lineTo(cx + b, foot); g.lineTo(SE, B0); g.lineTo(SE, Tw); };
      const q = g.createLinearGradient(SX, 0, SE, 0); q.addColorStop(0, 'rgba(120,170,220,.17)'); q.addColorStop(.16, 'rgba(60,96,134,.08)'); q.addColorStop(.8, 'rgba(60,96,134,.06)'); q.addColorStop(1, 'rgba(120,170,220,.15)'); body(); g.fillStyle = 'rgba(9,17,27,.92)'; g.fill(); g.fillStyle = q; g.fill();
      if (x.ghost) { g.setLineDash([5, 6]); g.strokeStyle = 'rgba(160,180,200,.42)'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(SX, Tw); g.lineTo(SX, T0); g.lineTo(SE, T0); g.lineTo(SE, Tw); g.stroke(); g.setLineDash([]); }
      const e = g.createLinearGradient(0, T0, 0, T0 + H * .3), steel = x.sim.waiting >= x.sim.room ? css(CORAL) : 'rgba(178,200,222,.85)'; e.addColorStop(0, more ? 'rgba(178,200,222,.1)' : steel); e.addColorStop(1, steel); body(); g.strokeStyle = more ? e : steel; g.lineWidth = M ? 1.5 : S ? 2 : 3; g.lineJoin = 'round'; g.stroke();
      if (!more) { g.fillStyle = steel; for (const a of [SX, SE]) { g.beginPath(); g.roundRect(a - (M ? 2.5 : S ? 4 : 7), Tw - (M ? 1 : 2.5), M ? 5 : S ? 8 : 14, M ? 2 : S ? 3.4 : 5, 2); g.fill(); } }
      if (R.length > 1) { g.strokeStyle = 'rgba(178,200,222,.62)'; g.lineWidth = M ? 1 : 2; for (const r of R.slice(1)) { g.beginPath(); g.moveTo(r.X, T0 + 6); g.lineTo(r.X, B0 + 2); g.stroke(); } }
    }
    /* the packets that wait. Slowly: they sink, one place for each that leaves. Fast: they stand, and only the words sink */
    function pile(g, L, x, r, top, per) {
      const s = x.sim, { B0, H, M, S } = L, cols = top <= 16 ? 1 : Math.max(1, Math.round(Math.sqrt(top * r.W / H * (r.W / L.SW)))), cap = top * (r.W / L.SW) * (top <= 16 ? L.SW / r.W : 1), cw = r.W / cols, rh = H * cols / cap, calm = per / cols < .3, mine = s.busy && (r.all || s.busy.f === r.f), rest = mine ? left(s) / s.time(1500) : 0, busy = mine && s.busy.f.i ? rest : 0, out = (x.out[r.i > 0 ? r.i : 0] || 0), slip = (x.slip[r.i > 0 ? r.i : 0] || 0), gap = cw > 12 ? (S ? 1 : 1.6) : .7, words = []; let n = 0, bytes = 0;
      g.save(); g.beginPath(); g.moveTo(r.X, L.T0 - 30); g.lineTo(r.X, B0); g.lineTo(L.cx - L.bore, B0 + (M ? 8 : S ? 13 : 23)); g.lineTo(L.cx + L.bore, B0 + (M ? 8 : S ? 13 : 23)); g.lineTo(r.X + r.W, B0); g.lineTo(r.X + r.W, L.T0 - 30); g.closePath(); g.clip();
      for (const q of r.list) {
        if (!q.f.i) words.push([q, bytes]); else {
          const a = calm ? out + n : n, row = calm ? Math.floor(a / cols) - (out - busy - slip) / cols : Math.floor(n / cols), X = r.X + (a % cols) * cw, Y = B0 - (row + 1) * rh; n++; if (Y > B0 + 26 || Y < L.T0 - 34) { bytes += q.size; continue; } g.fillStyle = ink[(a * 7 + Math.floor(a / cols) * 3) % 4]; if (rh > 8 && cw > 8) { g.beginPath(); g.roundRect(X + gap, Y + gap, cw - gap * 2, rh - gap * 2, Math.min(4, rh * .2)); g.fill(); if (!M && rh > 11) { g.strokeStyle = 'rgba(200,226,255,.42)'; g.lineWidth = 1; g.beginPath(); g.moveTo(X + gap + 3, Y + gap + 1); g.lineTo(X + cw - gap - 3, Y + gap + 1); g.stroke(); } } else g.fillRect(X + gap / 2, Y + gap / 2, cw - gap, rh - gap);
          if (cols === 1 && calm && !M && rh > 17 && r.W > 60) { g.fillStyle = 'rgba(6,14,26,.92)'; g.font = `700 ${S ? 13.5 : 15}px Archivo, system-ui, sans-serif`; g.textAlign = 'center'; g.fillText(`${(s.t - q.in).toFixed(0)} ms`, X + cw / 2, Y + rh / 2 + 5); }
        } bytes += q.size;
      }
      for (const [q, b] of words) { const y = B0 - (b / 1500 + rest) / cap * H * (cols === 1 ? 1 : 1), wide = cols === 1, X = wide ? r.X + r.W / 2 : r.X + r.W * (.1 + .8 * ((q.n * .618) % 1)), W = wide ? r.W - 6 : M ? 3.4 : S ? 5 : clamp(cw * .9, 8, 14), h = wide ? (S ? 4 : 6) : W; g.globalCompositeOperation = 'lighter'; g.globalAlpha = .6; const k = M ? 5 : S ? 8 : 14; g.drawImage(glow(YELLOW), X - (wide ? W * .5 : k), y - k - h / 2, wide ? W : k * 2, k * 2); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.fillStyle = css(YELLOW); g.beginPath(); g.roundRect(X - W / 2, y - h, W, h, 2); g.fill(); q.X = X; q.Y = y - h / 2; }
      g.restore();
    }

    /* ---------- what is on its way ---------- */
    function traffic(p, x, L, R, inWay, outWay, per) {
      const s = x.sim, { M, S } = L, at = {}, ways = new Map(), way = (f, k, make) => { const id = f.i * 2 + k; if (!ways.has(id)) ways.set(id, make(f)); return ways.get(id); }, size = M ? 3.4 : S ? 5.5 : 11;
      p.raw((g) => { for (const q of s.live) {
        let c; if (q.st === 'road' && s.t >= q.go) c = way(q.f, 0, inWay)((s.t - q.go) / (q.in - q.go)); else if (q.st === 'link') { const ser = s.time(q.size), u = (s.t - q.on) / ser; c = u < 1 ? [L.cx, lerp(L.B0 + 2, L.yp, clamp(u))] : way(q.f, 1, outWay)((s.t - q.on - ser) / q.f.d2); } else if (q.st === 'line' && q === x.word) c = [q.X ?? L.cx, q.Y ?? L.T0]; if (q === x.word) at.word = c; if (!c || q.st === 'line') continue;
        const w = q.f.i ? size : size * .8, k = q.f.i ? size * 1.1 : size * 1.9; g.globalCompositeOperation = 'lighter'; g.globalAlpha = q.f.i ? .35 : .9; g.drawImage(glow(q.f.i ? BLUE : YELLOW), c[0] - k, c[1] - k, k * 2, k * 2); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.fillStyle = css(q.f.i ? BLUE : YELLOW); g.beginPath(); g.roundRect(c[0] - w / 2, c[1] - w / 2, w, w, w * .22); g.fill();
      } }); void per; void R; return at;
    }
    /* what found no place runs over the end of the tube; what CoDel takes out leaves at the foot of the silo */
    function spills(p, x, L) {
      const { M, S } = L, z = M ? .36 : S ? .6 : 1; p.raw((g) => x.fell.forEach((f, k) => { const u = x.t - f.at; if (u > .8) return; const c = f.why === 'codel', X = c ? L.cx - (12 + 105 * u + (k % 3) * 9) * z : L.SE + (26 + 60 * u + (k % 5) * 7) * z, Y = c ? L.B0 + (17 - 60 * u + 190 * u * u) * z : L.rail + (((k * 5) % 9) - 4 + 150 * u * u) * z, s = (f.up ? 11 : 8) * z; g.globalAlpha = clamp((.8 - u) * 3); g.save(); g.translate(X, Y); g.rotate(u * 5 * (k % 2 ? 1 : -1)); g.fillStyle = css(CORAL); g.beginPath(); g.roundRect(-s / 2, -s / 2, s, s, 2); g.fill(); g.restore(); }));
    }
    /* CoDel reads the stamp of the packet that leaves; when it waited more than 5 ms, a clock of 100 ms runs */
    function inspector(p, x, L, R, top) {
      const s = x.sim, q = own(s) ? (R[0]?.f?.q || s.one) : s.tunnel ? s.flows[0].q : s.one, { S } = L, X = L.cx - (S ? 25 : 52), Y = L.B0 + (S ? 27 : 35), r = S ? 8 : 14, on = q.first && s.t < q.first + 1, u = q.dropping ? 1 : on ? clamp(1 - (q.first - s.t) / INTERVAL) : 0;
      p.raw((g) => { g.fillStyle = 'rgba(8,15,23,.95)'; g.beginPath(); g.arc(X, Y, r + 3, 0, 7); g.fill(); g.strokeStyle = 'rgba(178,200,222,.5)'; g.lineWidth = 2; g.stroke(); if (u) { g.fillStyle = css(u > .98 ? CORAL : YELLOW, .92); g.beginPath(); g.moveTo(X, Y); g.arc(X, Y, r, -Math.PI / 2, -Math.PI / 2 + u * Math.PI * 2); g.closePath(); g.fill(); } g.strokeStyle = css(PAPER); g.lineWidth = S ? 1.4 : 2; const a = -Math.PI / 2 + u * Math.PI * 2; g.beginPath(); g.moveTo(X, Y); g.lineTo(X + Math.cos(a) * r * .8, Y + Math.sin(a) * r * .8); g.stroke(); });
      if (top < 16) { const t = q.dropping || u > .98 ? 'over 5 ms for 100 ms' : on ? `over 5 ms for ${Math.max(0, Math.round(INTERVAL - (q.first - s.t)))} ms` : 'under 5 ms: fine'; p.word('cd', X - r - (S ? 6 : 10), Y + 5, S ? t.replace(' for 100 ms', ' too long') : t, { size: small(p), align: 'right', weight: 600, color: u > .98 ? [255, 160, 146] : u ? YELLOW : SUB }); }
    }

    /* ---------- the level over time: the curve runs out of the silo ---------- */
    const nice = (v) => [1, 2, 3, 5, 10, 20, 30, 50, 100, 200, 300, 400, 500, 1000, 2000, 3000, 5000].find((n) => v / n <= 4.2) || 5000;
    function trace(p, x, L, Y, full, top) {
      const s = x.sim, { C0, C1, B0, T0, SE, M, S } = L, X = (t) => C1 - (s.t - t) / x.win * (C1 - C0), pts = x.trace.filter(([t]) => s.t - t <= x.win * 1.05), step = nice(full), two = own(s);
      p.raw((g) => {
        if (!M) { g.fillStyle = 'rgba(8,14,21,.5)'; g.beginPath(); g.roundRect(C0, T0, C1 - C0, B0 - T0, 6); g.fill(); g.lineWidth = 1; g.strokeStyle = 'rgba(125,137,148,.22)'; for (let v2 = 0; v2 <= full * 1.001; v2 += step) { g.beginPath(); g.moveTo(C0, Y(v2)); g.lineTo(C1, Y(v2)); g.stroke(); } }
        g.save(); g.beginPath(); g.rect(C0, T0 - 6, C1 - C0, B0 - T0 + 8); g.clip(); if (pts.length > 1) { g.beginPath(); g.moveTo(X(pts[0][0]), B0); pts.forEach(([t, , b]) => g.lineTo(X(t), Y(b))); g.lineTo(X(pts.at(-1)[0]), B0); g.closePath(); g.fillStyle = css(BLUE, .2); g.fill(); g.strokeStyle = css(BLUE, .8); g.lineWidth = M ? 1.4 : 2; g.beginPath(); pts.forEach(([t, , b], i) => (i ? g.lineTo(X(t), Y(b)) : g.moveTo(X(t), Y(b)))); g.stroke(); g.strokeStyle = css(YELLOW); g.lineWidth = M ? 1.8 : 2.8; g.beginPath(); pts.forEach(([t, a], i) => (i ? g.lineTo(X(t), Y(a)) : g.moveTo(X(t), Y(a)))); if (two || !M) g.stroke(); } g.restore();
        const mark = (v2, c) => { if (v2 > full) return; g.setLineDash([7, 6]); g.strokeStyle = css(c, .9); g.lineWidth = 1.8; g.beginPath(); g.moveTo(C0, Y(v2)); g.lineTo(SE, Y(v2)); g.stroke(); g.setLineDash([]); }; if (!M) { if (full > LATE * 1.15) mark(LATE, CORAL); else if (s.how !== 'tail' && full < 60) mark(TARGET, YELLOW); }
      });
      p.light(C1, Y(level(s)), M ? 7 : S ? 11 : 18, BLUE, .5); if (M) return; const sz = small(p); for (let v2 = 0, k = 0; k < 5; v2 += step, k++) if (v2 <= full * 1.001) p.word('t' + v2, C0 - 6, Y(v2) + sz * .34, count(v2), { size: sz, align: 'right', color: SUB });
      p.word('ttl', C0, T0 - (S ? 8 : 13), S ? 'a word waits, ms' : 'how long a word waits, in ms', { size: sz, weight: 600, color: PAPER }); if (!S) p.word('cnt', C1, T0 - 13, top < 16 ? `the lowest ${Math.round(top)} of ${count(s.room)} places` : `${count(s.waiting)} of ${count(s.room)} places`, { size: sz, align: 'right', color: s.waiting >= s.room ? [255, 160, 146] : SUB });
      if (full > LATE * 1.15) p.word('lim', C0 + 6, Y(LATE) - 6, S ? '150: too late' : '150 ms: too late for a call', { size: sz, color: [255, 160, 146] }); else if (s.how !== 'tail' && full < 60) p.word('aim', C0 + 6, Y(TARGET) - 6, S ? '5 ms' : '5 ms: the target of CoDel', { size: sz, color: YELLOW });
      if (x.both) { badge(p, ms(BIG().max), L.cx, T0 + 16, { back: CORAL }); badge(p, ms(SMALL().max), L.cx, Y(SMALL().max) - (S ? 16 : 20), { back: YELLOW }); }
    }
    function bars(p, x, L) {
      const { C0, C1, T0, B0, S } = L, sz = small(p), rows = [[S ? '1,000' : '1,000 places', BIG().max], [S ? '50' : '50 places', SMALL().max], ['CoDel', ten().max], [S ? 'its own' : 'a queue of its own', EACH().max]], rh = (B0 - T0) / 4, u = ease((x.t - x.bars) / 1.2), W = C1 - C0 - (S ? 4 : 84); p.word('ttl', C0, T0 - (S ? 8 : 13), S ? 'a word waits' : 'how long a word waits at most', { size: sz, weight: 600, color: PAPER });
      rows.forEach(([n, m], i) => { const y = T0 + rh * i + (S ? 4 : 8), wide = Math.max(3, W * m / BIG().max * u); p.word('b' + i, C0, y + sz, n, { size: sz, color: PAPER, weight: 550 }); p.bar('w' + i, C0, y + sz + (S ? 5 : 9), wide, S ? 10 : 22, { color: m > LATE ? CORAL : i > 1 ? YELLOW : BLUE, r: 4 }); if (S) p.word('v' + i, C1, y + sz, ms(m), { size: sz, weight: 700, align: 'right', color: PAPER }); else p.word('v' + i, C0 + wide + 10, y + sz + 26, ms(m), { size: 17, weight: 700, color: PAPER }); });
    }
    return scene;
  },
};
