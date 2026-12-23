/* A shop with 20 threads, a review service that hangs, and a big switch in the wire between them. A thread is a lamp whose ring fills while it waits.
   The last calls lie under the switch as good and bad squares, and below runs a film of all pages with the state of the switch.
   Threads, service and switch are simulated in run/sims/calls.js. */
import { createStory, proves, unit, gauge, small } from '../kit.js';
import { clamp, lerp, ease, css, blend, glow, count, YELLOW, BLUE, TEAL, CORAL, PAPER, SUB, GREY } from '../pen.js';
import { Calls, Breaker } from '../sims/calls.js';

/* ---------- the shop in the picture. Every second request is a product page, it needs the reviews. The others go to the checkout ---------- */
const DAY = { rate: 20, limit: 3, slow: 4, workers: 10, room: 20, brief: .1, most: 12, keep: 16 }, NIGHT = { rate: .34, other: null, most: 4 }, ODD = (n) => n % 2 === 1;
const shop = (o = {}, sw = null, { before = 0, pace = 1, ...more } = {}) => {
  const c = new Calls({ ...DAY, other: ODD, seed: 3, ...o, gate: sw ? new Breaker(sw) : null }); let x = { c, b: c.gate, w: 0, pace, fx: [], up: 0, vel: 0, spark: 0, lit: 0, rung: -9, said: -9, ...more }; if (before) c.run(before);
  const add = (k, q) => { x.fx.push({ k, i: q.lane?.i ?? 0, u: 0, trial: q.trial }); }, ring = (k, h, s, gap = .16) => { if (x.w - x.rung > gap) { x.rung = x.w; x.ring?.(k, h, s); } };
  c.onstart = (q) => { if (!q.r.other) add('go', q); }; c.onanswer = (q) => { add('back', q); ring('step', .55, 'soft'); }; c.onother = (q) => { add('pay', q); }; c.onspare = (q) => { add('turn', q); ring('step', .25, 'soft', .22); }; c.onno = (q, f) => add(f === 'missing' ? 'back' : 'no', q); c.onshed = () => add('shed', {});
  c.oncut = (q) => { add('cut', q); if (x.w - x.said > .3) { x.said = x.w; x.ring?.('no'); } }; if (x.b) { x.b.onchange = (s) => { x.spark = s === 'open' ? 1 : .35; x.ring?.(s === 'open' ? 'off' : s === 'closed' ? 'yes' : 'add'); }; x.up = LIFT[x.b.state]; } x.own = (to) => { x = to; }; return x;
};
const LIFT = { closed: 0, half: .34, open: 1 }, FLY = { go: .42, back: .34, no: .3, turn: .44, cut: .5, pay: .34, shed: .6 };
const flow = (x, dt) => { x.w += dt; x.c.run(dt * x.pace); x.fx = x.fx.filter((f) => (f.u += dt / FLY[f.k]) < 1); x.spark = Math.max(0, x.spark - dt * 1.5); x.lit += ((x.fx.some((f) => f.k === 'go' || f.k === 'back') ? 1 : 0) - x.lit) * (1 - Math.exp(-dt * 7)); if (x.b) { const to = LIFT[x.b.state]; x.vel += (190 * (to - x.up) - 13 * x.vel) * dt; x.up = Math.max(0, x.up + x.vel * dt); } };
const pace = (n) => [0, (x) => { x.pace = n; }], hang = (x) => { x.c.hush(); x.ring?.('off'); }, heal = (x) => { x.c.hush(0); x.ring?.('add'); }, swap = (make) => (x) => { const ring = x.ring, y = make(); Object.assign(x, { b: null, night: 0, robot: 0 }, y, { ring }); y.own(x); }, waits = (x) => x.c.lanes.filter((l) => l.call && !l.call.r.other).length, state = (s) => (x) => x.b.state === s;
const near = (list, n) => list.reduce((b, v, i) => (Math.abs(v - n) < Math.abs(list[b] - n) ? i : b), 0), once = (f) => { let v; return () => (v ??= f()); }, told = (c, i) => once(() => { const s = createStory(CHAPTERS); s.follow(c, i, true); return s.x; });
/* a shop whose reviews hang and whose switch has been open for so many seconds */
const opened = (secs, sw = {}) => { const x = shop({}, sw); x.c.run(8); x.c.hush(); while (x.b.state !== 'open') x.c.run(.02); x.c.run(secs); x.fx = []; x.up = 1; x.vel = 0; x.spark = 0; return x; };
/* a robot asks for products that do not exist, 6 times in 10 */
const ROBOT = (c) => ([1, 1, 0, 1, 0, 1, 1, 0, 1, 0][(c.r.n >> 1) % 10] ? 'missing' : null), FIRST = (c) => (c.r.n === 0 ? 'error' : null), known = { closed: 'closed', open: 'open', half: 'half open' };

/* ---------- the story ---------- */
const CHAPTERS = [
  { name: 'Thread by thread', hook: 'Only the reviews are broken. Why can nobody pay any more?', live: flow, start: () => shop({}, null, { before: 11 }), steps: [
    { t: 'Two kinds of pages', s: 'A product page asks the review service and holds a thread for about 0.4 seconds. The checkout does not ask it.', do: [pace(.8)], secs: 3.6, is: (x) => x.c.lately('ok', 2) > 12 && x.c.lately('other', 2) > 12 && x.c.busy < 12 },
    { t: 'The reviews hang', key: 1, bad: 1, s: 'The review service hangs. Every product page now holds its thread until the timeout, for 3 seconds.', do: [pace(.8), [.3, hang]], until: (x) => waits(x) >= 13, is: (x) => x.c.silent && x.c.limit === 3 && waits(x) === 13 },
    { t: 'No thread for the checkout', key: 1, bad: 1, s: 'No. The checkout does not need the reviews, but it needs a thread, and all 20 wait for the reviews.', do: [pace(.7)], until: (x) => x.c.lately('other', .5) === 0, is: (x) => waits(x) === 20 && x.c.lately('other', .5) === 0,
      ask: { q: 'The checkout never asks the review service. Can people still pay in a few moments?', options: ['No', { t: 'Yes, as before', no: 'It needs a thread, and they are all taken.' }, { t: 'Yes, but it takes longer', no: 'No thread comes back for seconds.' }], right: () => near([0, 10, 5], told(0, 2)().c.lately('other', .5) * 2) } },
    { t: 'The timeout is not enough', bad: 1, s: 'After 3 seconds threads come back, but the next product pages take them, and wait for the same bad news.', do: [pace(1.2)], secs: 4.4, is: (x) => x.c.cuts > 12 && waits(x) >= 19 },
  ] },
  { name: 'A switch in the wire', hook: 'After a few bad calls, stop asking. What does that change for the shop?', live: flow, start: () => shop({}, {}, { before: 11 }), steps: [
    { t: 'It remembers the last 10', s: 'Now a circuit breaker sits in the wire. Closed means: calls pass. It remembers how the last 10 ended.', do: [pace(.8)], secs: 3, is: (x) => x.b.state === 'closed' && x.b.last.length === 10 && !x.b.bad },
    { t: 'Five bad ones', key: 1, bad: 1, s: 'The reviews hang again. After 3 seconds the first calls fail, and at 5 bad ones of 10 the switch opens.', do: [pace(1), [.3, hang]], until: state('open'), is: (x) => x.b.state === 'open' && x.b.bad === 5 && x.b.last.length === 10 },
    { t: 'No call, no wait', key: 1, s: 'Not at all. The call turns back at the switch, and the page comes without reviews. People can pay again.', do: [pace(.9)], secs: 3.8, is: (x) => x.b.state === 'open' && !waits(x) && x.c.lately('spared', 1) >= 9 && x.c.lately('other', 1) >= 9,
      ask: { q: 'The switch is open, and the reviews still hang. How long does a product page wait for them now?', options: [{ t: '3 seconds', no: 'It would have to call for that.' }, { t: '0.4 seconds', no: 'Nobody answers that fast now.' }, 'Not at all'], right: () => { const x = told(1, 2)(); return near([3, .4, 0], x.c.lately('spared', 1) / Math.max(1, waits(x)) > 5 ? 0 : 3); } } },
    { t: 'Nobody in the way', s: 'And no call reaches the review service. It can recover without 10 new calls every second.', do: [pace(.6)], secs: 1.8, is: (x) => x.b.state === 'open' && x.c.lately('call', 3) === 0 },
  ] },
  { name: 'Is it back?', hook: 'The switch is open and hears nothing. How does it find out that the reviews are back?', live: flow, start: () => opened(4.1), steps: [
    { t: 'One may try', key: 1, s: 'One. The switch is half open: a single call goes through as a test, and all others still turn back.', do: [pace(.8)], until: (x) => x.b.state === 'half' && x.c.t - x.b.since > 1.2, is: (x) => x.b.state === 'half' && x.b.out === 1 && waits(x) === 1 && x.c.lately('spared', 1) > 5,
      ask: { q: 'The pause of 5 seconds is over, and 10 product pages come every second. How many calls may go through?', options: ['One', { t: 'Half of them', no: 'That would still block 5 threads a second.' }, { t: 'All of them', no: 'Then all threads could be stuck again.' }], right: () => near([1, 5, 10], told(2, 0)().b.out) } },
    { t: 'Still no answer', bad: 1, s: 'The test waits for 3 seconds and fails. The switch opens for a new pause. That cost the shop one thread.', do: [pace(1)], until: state('open'), is: (x) => x.b.state === 'open' && x.b.opened === 2 && x.c.lately('cut', 2) === 1 },
    { t: 'If all could try', key: 1, bad: 1, s: 'If all calls could go after the pause, the shop would be stuck again: 20 threads wait for the same bad news.', do: [[0, swap(() => opened(4.4, { trials: 1e9 }))], [0, (x) => { x.pace = 1; }]], until: (x) => waits(x) === 20 && x.c.line.length > 5, is: (x) => x.b.state === 'half' && waits(x) === 20 },
    { t: 'They are back', key: 1, s: 'Now the reviews answer again. The next test comes back in time, and the switch closes.', do: [[0, swap(() => opened(3.4))], [0, (x) => { x.pace = .8; }], [.7, heal]], until: (x) => x.b.state === 'closed' && x.b.last.length === 10, is: (x) => x.b.state === 'closed' && !x.b.bad && x.c.lately('ok', 1) > 6 },
  ] },
  { name: 'Open for no reason', hook: 'When does a switch open although the service is healthy?', live: flow, start: () => shop({ ...NIGHT, fate: FIRST }, { least: 1, pause: 10 }, { night: 1, before: 1.6 }), steps: [
    { t: 'One bad call at night', key: 1, bad: 1, s: 'It opens. 1 bad call of 1 is 100%. The next visitors get no reviews, although the service is healthy.', do: [pace(1.7)], until: (x) => x.c.spared >= 2, secs: 4, is: (x) => x.b.state === 'open' && x.b.last.length === 1 && x.b.bad === 1 && !x.c.silent,
      ask: { q: 'The switch opens at 50% bad calls. The first call of the night fails by chance. What happens?', options: ['It opens', { t: 'It stays closed', no: '1 bad call of 1 is 100%.' }, { t: 'It becomes half open', no: 'That comes only after a pause.' }], right: () => ['open', 'closed', 'half'].indexOf(told(3, 0)().b.state) } },
    { t: 'At least 10 calls', s: 'So it needs a smallest number of calls. With fewer than 10 it does not judge, and it stays closed.', do: [[0, swap(() => shop({ ...NIGHT, fate: FIRST }, { least: 10, pause: 10 }, { night: 1, before: 1.6 }))], [0, (x) => { x.pace = 2; }]], until: (x) => x.c.ok >= 2, secs: 4, is: (x) => x.b.state === 'closed' && x.b.bad === 1 && x.b.last.length < 10 && !x.c.spared },
    { t: 'A question that is wrong', key: 1, bad: 1, s: () => `A robot asks for products that do not exist. ${told(3, 2)().b.bad} answers of 10 are "not found". That opens the switch as well.`, do: [[0, swap(() => shop({ fate: ROBOT }, { pause: 10, ill: (w) => w !== 'ok' }, { robot: 1, before: .1 }))], [0, (x) => { x.pace = .55; }]], until: (x) => x.c.spared > 12, is: (x) => x.b.state === 'open' && x.b.bad >= 6 && x.b.last.length === 10 && !x.c.silent && x.b.last.every((q) => q.what === 'ok' || q.what === 'missing') },
    { t: 'Count only real failures', s: '"Not found" is a good answer. Count only what is wrong with the service: its own errors, and no answer in time.', do: [[0, swap(() => shop({ fate: ROBOT }, { pause: 10 }, { robot: 1, before: .3 }))], [0, (x) => { x.pace = .6; }]], secs: 4.4, is: (x) => x.b.state === 'closed' && x.b.last.length === 10 && !x.b.bad && x.c.noes > 6 },
  ] },
];
export const story = proves(CHAPTERS);

/* ---------- the mission: a switch that opens at 1 bad call in 10, and the same shop without a switch ---------- */
const TOUCHY = { limit: .1, size: 10, least: 10, pause: 5 }, part = (q) => { let n = 0; return (c) => { n += q.bad; if (n < 1 - 1e-9) return null; n -= 1; return q.how; }; };
const pair = (q) => { const o = { fate: part(q), keep: 1e9, seed: 5 }, x = shop(o, TOUCHY, { before: 0 }); x.twin = new Calls({ ...DAY, other: ODD, ...o, fate: part(q) }); x.mission = q; return x; }, rich = (c) => c.ok / Math.max(1, c.asked / 2), lost = (c) => (c.shed + c.line.length) / Math.max(1, c.asked);
const both = (x, dt) => { flow(x, dt); x.twin.run(dt * x.pace); }, SECS = 24, judge = {}, outcome = (q) => (judge[`${q.bad}/${q.how}`] ??= (() => { const x = pair(q); x.c.run(SECS); x.twin.run(SECS); return { a: rich(x.c), b: rich(x.twin), la: lost(x.c), lb: lost(x.twin) }; })());

/* ---------- the scene ---------- */
const pct = (q) => `${Math.round(q * 100)}%`, poly = (pts) => { const l = pts.slice(1).map(([x, y], i) => Math.hypot(x - pts[i][0], y - pts[i][1])), all = l.reduce((a, b) => a + b, 0); return (t) => { let d = clamp(t) * all, i = 0; while (i < l.length - 1 && d > l[i]) d -= l[i++]; const u = l[i] ? clamp(d / l[i]) : 0; return [lerp(pts[i][0], pts[i + 1][0], u), lerp(pts[i][1], pts[i + 1][1], u)]; }; };
const STATE = { closed: [66, 96, 128], open: CORAL, half: YELLOW };
export default {
  id: 'circuit-breaker', rule: 'After a few bad calls, stop asking. Later one single call finds out whether it is worth it again.', made: 'A simulation, close to real time',
  create({ ring, mini }) {
    const st = createStory(CHAPTERS, { ring }); let v = {}, mode = 'follow', spot = [];
    const sick = { ok: null, some: (c) => ((c.r.n >> 1) % 8 === 0 ? 'error' : null) }, tune = (x) => { const c = x.c; c.rate = v.when === 'night' ? 1 : 20; c.fate = sick[v.svc] || null; if (v.svc === 'hang') { if (!c.silent) c.hush(); } else if (c.silent) c.hush(0); if (x.b) Object.assign(x.b, { limit: v.limit, least: v.least, size: Math.max(10, v.least), pause: v.pause }); x.night = v.when === 'night'; };
    const begin = () => { const x = shop({ keep: 16 }, v.on ? {} : null, { before: 0 }); tune(x); if (v.svc === 'hang') x.c.hush(0); x.c.run(11); if (v.svc === 'hang') x.c.hush(); st.open(x, flow); };
    if (mini) { const next = () => { const x = shop({}, { pause: 2.4 }, { before: 1.5, pace: 1.7 }); st.open(x, (x, dt) => { flow(x, dt); if (!x.sick && x.w > .7) { x.sick = 1; x.c.hush(); } if (x.sick === 1 && x.b.state === 'open' && x.c.t - x.b.since > 1.4) { x.sick = 2; x.c.hush(0); } if (x.sick === 2 && x.b.state === 'closed' && x.c.t - x.b.since > 2.6) next(); }); }; next(); }

    const scene = {
      chapters: st.chapters, tick: st.tick, get rest() { return st.rest; }, close: 'A timeout gives the thread back. The switch saves the call: stop asking, test with one, and count only real failures.',
      follow(...a) { mode = 'follow'; st.follow(...a); },
      facts() { const x = st.x; if (x.mission) return [['With reviews', pct(rich(x.c))], ['Without the switch', pct(rich(x.twin))]]; return [x.b ? ['The switch', known[x.b.state]] : ['The switch', mode === 'break' ? 'taken out' : 'none yet'], ['Threads that wait', `${waits(x)} of 20`]]; },

      lead: 'Let the reviews hang and watch the switch. Then make it nervous, or take it out.',
      knobs: [
        { kind: 'dial', id: 'limit', name: 'Opens at', value: .5, list: [.1, .2, .3, .5, .7, .9], show: (q) => `${Math.round(q * 100)}%` }, { kind: 'dial', id: 'least', name: 'Calls needed', value: 10, list: [1, 2, 5, 10, 20], show: count }, { kind: 'dial', id: 'pause', name: 'Pause', value: 5, list: [1, 2, 5, 10, 20], show: (s) => `${s} s` },
        { kind: 'pick', id: 'svc', name: 'The review service', value: 'ok', options: [['ok', 'answers'], ['some', '1 call in 8 fails'], ['hang', 'hangs']] }, { kind: 'pick', id: 'on', name: 'The switch', value: 1, options: [[1, 'is in the wire'], [0, 'is taken out']] }, { kind: 'pick', id: 'when', name: 'Requests', value: 'day', options: [['day', '20 a second'], ['night', '1 a second']] }, { kind: 'do', id: 'slip', name: 'One call goes wrong', what: 'an error by chance, the service is fine' },
      ],
      free(q) { mode = 'break'; v = { ...q }; begin(); }, set(q, id) { const was = v; v = { ...q }; if (id === '*' || was.on !== v.on) begin(); else tune(st.x); },
      press(id) {
        const x = st.x, b = x.b; if (id === 'slip') { if (b) { const l = { r: { n: `slip${x.w}` } }; b.note('error', x.c.t, l); } x.fx.push({ k: 'no', i: 0, u: 0 }); x.ring?.('no'); return undefined; } if (!b) return undefined;
        const acts = [['Open it by hand', () => { b.go('open', x.c.t); }], ['Close it by hand', () => { b.go('closed', x.c.t); }]]; return { name: `The switch is ${known[b.state]}`, what: 'It works by itself, but whoever looks after the shop can also move it by hand, for example before a repair.', acts: b.state === 'closed' ? acts.slice(0, 1) : b.state === 'open' ? acts.slice(1) : acts };
      },
      tell() {
        const x = st.x, b = x.b, stuck = waits(x) >= 19; if (!b) return v.svc === 'hang' && v.when === 'day' ? { bad: 1, text: `No switch. ${stuck ? 'All threads wait for the reviews, and **nobody can pay**.' : 'Every product page holds a thread for 3 seconds. Watch the lamps.'}`, acts: [['Put the switch in', (d) => d.put('on', 1)]] } : { text: v.svc === 'hang' ? 'No switch, and the reviews hang. At night the 20 threads are enough, but every product page takes 3 seconds.' : 'No switch. As long as the reviews answer, nobody misses it.', acts: v.svc === 'hang' ? [['Put the switch in', (d) => d.put('on', 1)]] : [['Let the reviews hang', (d) => d.put('svc', 'hang')]] };
        const n = b.last.length, at = Math.max(1, Math.ceil(b.limit * Math.max(b.least, n) - 1e-9)); if (b.state === 'half') return { text: 'Half open. **One call** is on its way as a test, and all others still turn back at once.' };
        if (b.state === 'open') return v.svc === 'hang' ? { text: `Open. The pages come **without reviews**, and the threads stay free. Every ${v.pause} seconds one call tests the service.`, acts: [['Let them answer again', (d) => d.put('svc', 'ok')]] } : { bad: 1, text: v.svc === 'some' ? 'Open, because 1 call in 8 fails. Now all 8 pages come without reviews. **Without the switch** it would be 1 of 8.' : `Open, although the service is fine: ${b.bad} bad ${b.bad === 1 ? 'call' : 'calls'} of ${n} ${n < 5 ? 'say very little' : 'were enough'}. After the pause of ${v.pause} seconds one call will test it.`, acts: v.least < 10 ? [['Judge from 10 calls', (d) => d.put('least', 10)]] : v.limit < .5 ? [['Open at 50% bad', (d) => d.put('limit', .5)]] : [] };
        return v.svc === 'hang' ? { text: `The reviews hang. The first calls fail after 3 seconds. At **${pct(b.limit)} bad calls** the switch opens${v.when === 'night' ? ', but it needs ' + `${b.least} calls to judge` : ''}.`, acts: [['Take the switch out', (d) => d.put('on', 0)]] } : { text: `Closed. **${b.bad} of the last ${n} calls** ${b.bad === 1 ? 'was' : 'were'} bad. ${n < b.least ? `It judges from ${b.least} calls on.` : `It opens at ${at}.`}`, acts: [['Let the reviews hang', (d) => d.put('svc', 'hang')]] };
      },
      meters() { const c = st.x.c, s = v.when === 'night' ? 5 : 1, r = (...w) => Math.round(w.reduce((n, k) => n + c.lately(k, s), 0) / s * 10) / 10; return [['With reviews', r('ok')], ['Without', r('spared', 'failed', 'error'), r('failed') > 2], ['Turned away', r('shed'), r('shed') > 0]]; },
      spots: () => spot,

      mission: {
        name: 'A nervous switch', say: 'Is a switch safer when it opens at the first sign of trouble?', tempt: '"A nervous switch is a safe switch. Ours opens as soon as **1 call in 10** is bad. Better once too often than once too late."',
        goal: 'When everything hangs, it saves the shop. Find trouble in which **twice as many pages** would have reviews without the switch.',
        knobs: [{ kind: 'dial', id: 'bad', name: 'Calls that go wrong', value: 1, list: [1, .75, .5, .25, .125, .05], show: pct }, { kind: 'pick', id: 'how', name: 'A call that goes wrong', value: 'hang', options: [['hang', 'hangs for 3 seconds'], ['error', 'fails at once']] }],
        check(q) {
          const r = outcome(q); if (r.lb > .02) return { ok: 'same', said: `Without the switch the threads run out, and ${pct(r.lb)} of all requests find no thread. With it ${r.la < .005 ? 'nobody is' : `${pct(r.la)} are`} turned away.` };
          return r.b >= 2 * r.a && r.b > .2 ? { ok: 'broken', said: `With the switch only **${pct(r.a)} of the product pages** have reviews. Without it ${pct(r.b)} would have them, and the threads never run out.` } : { ok: 'same', said: `With the switch ${pct(r.a)} of the product pages have reviews, without it ${pct(r.b)}. ${r.b < .02 ? 'All calls fail, so the switch takes nothing away.' : 'That is not twice as many.'}` };
        },
        watch: (q) => `${pct(q.bad)} of the calls ${q.how === 'hang' ? 'hang' : 'fail at once'}. The bars compare this shop with the same shop without a switch.`, hint: 'The switch knows only the whole service. What if only a small part of it is broken?',
        why: 'A switch is open or closed for the whole service. If 1 machine of 8 is broken, 7 of 8 calls are fine, and an open switch throws them away too: a small failure becomes a complete one. So let it open only when the shop itself is in danger, or give every part of the service a switch of its own.', breaks: { bad: .125 },
      },
      stand(q) { mode = 'mission'; const x = pair(q); st.open(x, both); x.pace = 1; }, trial(q, instant) { mode = 'mission'; const x = pair(q); x.pace = 3.4; st.play(x, { live: both, secs: 1, until: (x) => x.c.t >= SECS - .01 }, instant); },
      draw(p) { const x = st.x; if (!x) return; spot = []; board(p, x); },
    };

    /* ---------- the switch itself: two contacts and a lever. up 0..1 ---------- */
    function knife(p, a, b, y, z, x) {
      const len = b - a, an = x.up * (p.mini ? .74 : p.slim ? .5 : .6), hot = x.lit * (x.up < .5 ? 1 : .2), tip = [a + Math.cos(an) * len, y - 7 * z - Math.sin(an) * len], to = [b, y - 10 * z];
      p.raw((g) => {
        g.fillStyle = 'rgba(9,14,21,.94)'; g.strokeStyle = 'rgba(125,137,148,.5)'; g.lineWidth = 1.3; g.beginPath(); g.roundRect(a - 25 * z, y - 9 * z, len + 50 * z, 29 * z, 7 * z); g.fill(); g.stroke();
        for (const u of [a, b]) { const q = g.createLinearGradient(0, y - 16 * z, 0, y + 9 * z); q.addColorStop(0, css([240, 184, 128])); q.addColorStop(1, css([128, 78, 42])); g.fillStyle = q; g.beginPath(); g.roundRect(u - 8.5 * z, y - 15 * z, 17 * z, 24 * z, 3 * z); g.fill(); g.fillStyle = 'rgba(20,12,6,.55)'; g.fillRect(u - 2.6 * z, y - 15 * z, 5.2 * z, 12 * z); }
        if (hot > .03) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = hot * .5; g.drawImage(glow(BLUE), a - 14 * z, y - 30 * z, len + 28 * z, 46 * z); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; }
        g.save(); g.translate(a, y - 7 * z); g.rotate(-an); const q = g.createLinearGradient(0, -5 * z, 0, 5 * z); q.addColorStop(0, css([255, 214, 164])); q.addColorStop(.5, css([214, 146, 88])); q.addColorStop(1, css([138, 84, 46])); g.fillStyle = q; g.beginPath(); g.roundRect(-6 * z, -4.6 * z, len + 14 * z, 9.2 * z, 4 * z); g.fill(); g.fillStyle = css(x.up > .7 ? blend([70, 30, 26], CORAL, .55) : x.up > .15 ? blend([80, 62, 14], YELLOW, .7) : [58, 76, 96]); g.strokeStyle = 'rgba(6,11,17,.8)'; g.lineWidth = 1.4; g.beginPath(); g.roundRect(len - 1 * z, -33 * z, 14 * z, 35 * z, 6.5 * z); g.fill(); g.stroke(); g.restore();
        g.fillStyle = '#0B141D'; g.beginPath(); g.arc(a, y - 7 * z, 3 * z, 0, 7); g.fill();
        if (x.spark > .02 && x.up > .04) { g.globalCompositeOperation = 'lighter'; for (let k = 0; k < 3; k++) { g.strokeStyle = css(k ? [160, 205, 255] : [255, 255, 255], x.spark); g.lineWidth = (k ? 2.4 : 1.3) * z; g.beginPath(); g.moveTo(...tip); for (let i = 1; i < 7; i++) { const u = i / 7, w = Math.sin(p.t * 61 + i * 9.7 + k * 4.1) * 11 * z * (1 - Math.abs(u - .5)); g.lineTo(lerp(tip[0], to[0], u) + w * .5, lerp(tip[1], to[1], u) + w); } g.lineTo(...to); g.stroke(); } const s = 62 * z * x.spark; g.globalAlpha = x.spark; g.drawImage(glow([150, 200, 255]), to[0] - s, to[1] - s, s * 2, s * 2); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; }
      });
    }

    function board(p, x) {
      const { w, h, slim: S, mini: M } = p, c = x.c, b = x.b, s = small(p), cols = S ? 4 : 5, d = M ? 11 : S ? 18 : 36, r = d * .38, px = M ? 8 : S ? 7 : 122, py = M ? 22 : S ? 24 : 38, rows = Math.ceil(20 / cols), pw = cols * d + (M ? 5 : S ? 8 : 16), ph = rows * d + (M ? 5 : S ? 8 : 16), wy = M ? 48 : S ? 62 : 118, sx = M ? w - 26 : S ? w - 35 : w - 84, z = M ? .5 : S ? .62 : 1.22;
      const mid = (px + pw + sx - 40 * z) / 2, half = M ? 24 : S ? 35 : 62, a = mid - half, e = mid + half, kz = M ? .42 : S ? .62 : 1, Lamp = (i) => [px + pw / 2 + (i % cols - (cols - 1) / 2) * d, py + ph / 2 + (Math.floor(i / cols) - (rows - 1) / 2) * d], edge = px + pw, waiting = waits(x), full = c.busy === 20, svc = [sx - 26 * z, wy - 8 * z], open = b && b.state === 'open';
      /* the wire */
      p.raw((g) => { const go = (u, v) => { g.beginPath(); g.moveTo(...u); g.lineTo(...v); g.stroke(); }; g.lineCap = 'round'; for (const [lw, col] of [[M ? 4.6 : S ? 7 : 11, 'rgba(5,10,15,.95)'], [M ? 2.4 : S ? 3.6 : 5.6, null]]) for (const [u, v, live] of b ? [[[edge, wy], [a, wy], 1], [[e, wy], svc, !open]] : [[[edge, wy], svc, 1]]) { g.lineWidth = lw; g.strokeStyle = col || css(live ? blend([48, 70, 94], BLUE, x.lit * .5) : [42, 50, 60]); go(u, v); } });
      /* the threads */
      p.plate('pool', px, py, pw, ph, { see: .66, r: M ? 4 : S ? 7 : 11, bad: full && waiting > 18 ? 1 : 0 });
      p.raw((g) => {
        for (const l of c.lanes) {
          const [u, y] = Lamp(l.i), q = l.call; g.fillStyle = 'rgba(28,42,57,.95)'; g.beginPath(); g.arc(u, y, r, 0, 7); g.fill(); g.strokeStyle = 'rgba(125,137,148,.4)'; g.lineWidth = M ? .8 : 1.2; g.stroke(); if (!q) continue; const age = clamp((c.t - q.from) / c.limit), col = q.r.other ? TEAL : q.trial ? YELLOW : blend(BLUE, CORAL, clamp((age - .22) / .3));
          const z = r * (q.r.other ? 2 : 2.5); g.globalCompositeOperation = 'lighter'; g.globalAlpha = q.r.other ? .5 : .62; g.drawImage(glow(q.r.other ? TEAL : q.trial ? YELLOW : age > .38 ? CORAL : BLUE), u - z, y - z, z * 2, z * 2); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.fillStyle = css(blend([24, 36, 50], col, q.r.other ? .75 : .42)); g.beginPath(); g.arc(u, y, r * .8, 0, 7); g.fill(); if (!q.r.other) { g.strokeStyle = css(blend(col, [255, 255, 255], .2)); g.lineWidth = M ? 1.5 : S ? 2.2 : 3.4; g.beginPath(); g.arc(u, y, r * .96, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(.02, age)); g.stroke(); }
        }
        for (const f of x.fx) { const [u, y] = Lamp(f.i), q = 1 - f.u; if (f.k === 'pay') { g.strokeStyle = css(TEAL, q); g.lineWidth = 1.8; g.beginPath(); g.arc(u, y, r * (1 + f.u * .5), 0, 7); g.stroke(); } if (f.k === 'cut') { g.strokeStyle = css(CORAL, q); g.lineWidth = M ? 1.4 : 2.6; g.beginPath(); g.arc(u, y, r * (1 + f.u * .8), 0, 7); g.stroke(); const m = r * .42; g.beginPath(); g.moveTo(u - m, y - m); g.lineTo(u + m, y + m); g.moveTo(u + m, y - m); g.lineTo(u - m, y + m); g.stroke(); } }
      });
      /* the service, the switch, and the calls on the wire */
      const ill = c.silent ? 1 : 0, some = !ill && !!c.fate && !x.robot && !x.night && !x.mission; unit(p, 'svc', 'worker', sx, wy, { z, act: ill ? 0 : c.working / c.workers + .1, off: ill, bad: ill, name: 'Reviews', sub: ill ? 'hang' : x.mission ? `${pct(x.mission.bad)} ${S ? 'bad' : x.mission.how === 'hang' ? 'hang' : 'fail'}` : some ? '1 in 8 fails' : S ? 'answer' : 'answer in 0.4 s', max: S ? 68 : 150 });
      if (b) knife(p, a, e, wy, kz, x);
      for (const f of x.fx) {
        const lamp = Lamp(f.i), out = [lamp, [edge, wy]], big = M ? 5 : S ? 8 : 12; if (f.k === 'go') p.comet(poly([...out, svc]), f.u, f.trial ? YELLOW : BLUE, { r: f.trial ? big * 1.35 : big, tail: .2 }); else if (f.k === 'back' || f.k === 'no') p.comet(poly([svc, [edge, wy], lamp]), f.u, f.k === 'no' ? CORAL : BLUE, { r: big * .8, tail: .16, a: .85 });
        else if (f.k === 'turn') { const go = poly([...out, [a - 9 * kz, wy]]); p.comet((t) => go(1 - Math.abs(1 - t * 2)), f.u, [214, 224, 234], { r: big * .8, tail: .14 }); } else if (f.k === 'shed') p.light((M ? 4 : S ? 8 : 92) - f.u * 6, py + ph + (M ? 4 : 10) + f.u * f.u * (M ? 14 : 46), M ? 4 : 9, CORAL, 1 - f.u);
      }
      if (M) return film(p, x, 7, 88, w - 14, h - 93);
      /* who comes, and who has to stand in line */
      if (!S) { unit(p, 'folk', 'people', 48, wy + 6, { z: .92, name: x.robot ? 'And a robot' : x.night ? 'Few visitors' : 'Visitors', act: .4 }); if (x.night) p.raw((g) => { g.fillStyle = css([236, 224, 176]); g.beginPath(); g.arc(48, 38, 12, 0, 7); g.fill(); g.fillStyle = '#101D29'; g.beginPath(); g.arc(53.5, 34.5, 10.5, 0, 7); g.fill(); }); }
      const wl = Math.min(c.line.length, 12), ld = S ? 6.6 : 12; for (let k = 0; k < wl; k++) p.disc('l' + k, (S ? 12 : 108) - (S ? -k * ld : (k % 2) * ld), S ? py + ph + 9 : py + ph - 8 - Math.floor(k / 2) * ld * 1.5, S ? 2.5 : 4.2, '', { bad: 1, thick: 0, stiff: 500 });
      p.word('pt', px + (S ? 1 : 2), py - (S ? 8 : 11), S ? '20 threads' : 'The 20 threads of the shop', { size: s, weight: 650, color: PAPER }); if (!S) p.word('pw', px + 2, py + ph + 22, waiting > 18 ? 'all wait for the reviews' : `${waiting} ${waiting === 1 ? 'waits' : 'wait'} for the reviews`, { size: s, color: waiting > 18 ? CORAL : SUB, weight: waiting > 18 ? 650 : 500 });
      if (b) {
        /* what the switch remembers */
        const n = b.size, q = S ? Math.min(12, 132 / n - 2) : Math.min(23, 262 / n - 4), g = S ? 2 : 4, all = n * q + (n - 1) * g, x0 = mid - all / 2, y0 = wy + (S ? 45 : 70), left = Math.max(0, b.pause - (c.t - b.since)); p.word('state', mid, wy + (S ? 37 : 53), known[b.state], { size: S ? 17 : 24, weight: 750, align: 'center', color: b.state === 'closed' ? PAPER : STATE[b.state] });
        for (let k = 0; k < n; k++) p.raw((c) => { c.strokeStyle = 'rgba(125,137,148,.45)'; c.setLineDash([3, 3]); c.lineWidth = 1; c.beginPath(); c.roundRect(x0 + k * (q + g) + .5, y0 + .5, q - 1, q - 1, 3); c.stroke(); c.setLineDash([]); });
        b.last.forEach((l, k) => p.cell('q' + l.n, x0 + (n - b.last.length + k) * (q + g), y0, q, q, l.bad && !S ? '×' : '', { tint: l.bad ? undefined : [58, 104, 150], bad: l.bad ? 1 : 0, thick: S ? 1 : 3, r: S ? 2 : 4, size: 16, weight: 800, stiff: 320, from: { x: x0 + (n + .6) * (q + g), y: y0, quick: 1 } }));
        const need = Math.max(1, Math.ceil(b.limit * Math.max(b.least, b.last.length) - 1e-9)), text = open ? `next test in ${Math.ceil(left)} s` : b.state === 'half' ? (b.trials > 99 ? 'all may try' : 'one test is on its way') : b.last.length < b.least ? `${b.bad} bad of ${b.last.length}${S ? '' : `, it judges from ${b.least}`}` : `${b.bad} bad of ${b.last.length}${S ? '' : `, it opens at ${need}`}`; p.word('mem', mid, y0 + q + (S ? 17 : 24), text, { size: s, align: 'center', color: open ? CORAL : b.state === 'half' ? YELLOW : PAPER, weight: 600 });
        if (mode === 'break') spot = [{ id: 'switch', label: 'The switch: move it by hand', x: a - 14, y: wy - (S ? 44 : 78), w: e - a + 28, h: S ? 62 : 104 }];
      } else if (!S) p.word('nosw', mid, wy + 38, 'no switch in the wire', { size: s, align: 'center' });
      const top = S ? 168 : 278; if (x.mission) versus(p, x, S ? 8 : 34, top - (S ? 4 : 0), w - (S ? 16 : 68), h - top - (S ? 6 : 18)); else film(p, x, S ? 7 : 22, top, w - (S ? 14 : 44), h - top - (S ? 6 : 12));
    }

    /* ---------- all pages of the last seconds, and the state of the switch below them ---------- */
    function film(p, x, a, y, wide, high) {
      const { slim: S, mini: M } = p, c = x.c, b = x.b, s = small(p), span = x.night ? 24 : M ? 7 : 12, step = x.night ? 1 : .25, band = M ? 3.5 : S ? 6 : 9, tall = high - band - (M ? 2 : 4), hi = c.t, lo = hi - span, X = (t) => a + wide * (t - lo) / span, n = Math.ceil(span / step) + 1, first = Math.floor(lo / step), bins = Array.from({ length: n }, () => [0, 0, 0, 0]), KIND = { other: 0, ok: 1, missing: 1, spared: 2, error: 2, failed: 2, shed: 3 };
      for (let i = c.log.length - 1; i >= 0; i--) { const q = c.log[i]; if (q.at < first * step) break; const k = KIND[q.what]; if (k !== undefined) bins[clamp(Math.floor(q.at / step) - first, 0, n - 1)][k]++; } const most = Math.max(x.night ? 2 : c.rate * step * 1.55, 2), COL = [TEAL, BLUE, [150, 164, 180], CORAL], u = tall / most;
      p.raw((g) => {
        g.fillStyle = 'rgba(8,14,21,.55)'; g.beginPath(); g.roundRect(a, y, wide, high, M ? 3 : 6); g.fill(); g.save(); g.beginPath(); g.rect(a, y, wide, high); g.clip(); const bw = wide * step / span;
        bins.forEach((l, i) => { let t = y + tall; const bx = X((first + i) * step); l.forEach((k, j) => { if (!k) return; const hh = k * u; t -= hh; g.fillStyle = css(COL[j], j === 0 ? .75 : .92); g.fillRect(bx + .5, Math.max(y, t), Math.max(1, bw - (M ? .7 : 1.4)), hh); }); });
        if (b) b.past.forEach(([t, q], i) => { const u0 = Math.max(a, X(t)), u1 = i + 1 < b.past.length ? X(b.past[i + 1][0]) : a + wide; if (u1 <= a) return; g.fillStyle = css(STATE[q]); g.fillRect(u0, y + high - band, u1 - u0, band); }); g.restore();
      });
      if (M) return; const names = S ? ['paid', 'reviews', 'without', 'turned away'] : ['paid', 'page with reviews', 'page without', 'turned away']; let at = a + (S ? 0 : 2); names.forEach((t, i) => { const u = at; p.raw((g) => { g.fillStyle = css(COL[i]); g.fillRect(u, y - (S ? 17 : 20), s * .66, s * .66); }); p.word('k' + i, at + s, y - (S ? 8 : 10), t, { size: s, color: PAPER }); at += s + p.text(t, s) + (S ? 9 : 22); });
      if (!S) p.word('now', a + wide, y - 10, b ? 'the thin line is the switch' : 'now is on the right', { size: s, align: 'right' });
    }
    /* the mission: how many product pages have reviews, here and in the same shop without a switch */
    function versus(p, x, a, y, wide, high) {
      const { slim: S } = p, s = small(p), left = S ? 88 : 190, rows = [['With the switch', 'the switch', x.c, x.c.asked ? rich(x.c) : 0], ['Without it', 'without it', x.twin, x.c.asked ? rich(x.twin) : 0]], hh = S ? 13 : 22, pitch = S ? 27 : clamp(high - 42, 28, 44); p.word('vt', a, y + (S ? 2 : 2), S ? 'Pages with reviews' : 'Product pages with reviews', { size: s, weight: 650, color: PAPER });
      rows.forEach(([n, short, c, q], i) => { const u = y + (S ? 13 : high < 80 ? 14 : 22) + i * pitch, bad = lost(c) > .02; p.word('vn' + i, a, u + hh / 2 + s * .36, S ? short : n, { size: s, color: PAPER, max: left - 8 }); gauge(p, 'vg' + i, a + left, u, wide - left - (S ? 50 : 214), hh, q, { color: i ? [112, 128, 146] : BLUE }); p.word('vp' + i, a + wide - (S ? 40 : 200), u + hh / 2 + (S ? 6 : 8), pct(q), { size: S ? 17 : 23, weight: 750, color: PAPER, stiff: 2600 }); if (!S) p.word('vl' + i, a + wide, u + hh / 2 + s * .36, bad ? `${pct(lost(c))} turned away` : 'nobody turned away', { size: s, align: 'right', color: bad ? CORAL : SUB }); });
    }
    return scene;
  },
};
