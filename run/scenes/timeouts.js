/* How long to wait? Every thread of a shop is a lane, and time runs to the right: a call is a light that runs until its answer comes and falls
   down on the pile of the answers. The timeout is a line across the lanes and the pile. Who reaches it gives up, and the service works on for nobody.
   Threads and service are simulated in run/sims/calls.js. The last chapter shows one request in three services, over the same kind of time. */
import { createStory, proves, unit, small } from '../kit.js';
import { clamp, lerp, ease, css, blend, glow, count, dice, YELLOW, BLUE, CORAL, PAPER, SUB, GREY } from '../pen.js';
import { Calls, trace, need, MEAN, P99 } from '../sims/calls.js';

/* ---------- a shop with 20 threads in the picture. c.t is the time of the shop, w the time of somebody who watches ---------- */
const POOL = { workers: 10, room: 40 }, FULL = 1 / MEAN * POOL.workers;
function shop(o = {}, { span = .5, pace = .2, all = 0, before = 0 } = {}) {
  const c = new Calls({ ...POOL, seed: 3, keep: all ? Infinity : 3, ...o }); let x = { c, w: 0, pace, span, wide: span, all, fx: [], cutAt: -9, rung: -9, said: -9, slowFor: 0, tall: 6 }; if (before) c.run(before);
  const add = (k, q, more) => { if (x.pace < 1 || k !== 'in') x.fx.push({ k, i: q.lane.i, u: 0, ...more }); };
  c.onstart = (q) => add('in', q, { again: q.k > 1 }); c.oncut = (q) => { x.cutAt = x.w; add('cut', q, { at: c.t - q.from }); if (x.w - x.said > .34) { x.said = x.w; x.ring?.('no'); } };
  c.onanswer = (q, took) => { add('ok', q, { took }); if (x.w - x.rung > .17) { x.rung = x.w; x.ring?.('step', clamp(1 - took * 2.4), 'soft'); } }; c.onlate = (q, took) => add('late', q, { took }); x.own = (to) => { x = to; }; return x;
}
const FALL = { in: .16, cut: .3, ok: .42, late: .42 };
const flow = (x, dt) => { x.w += dt; const go = dt * x.pace; if (x.slowFor > 0 && (x.slowFor -= go) <= 0) x.c.slow = x.plain || 1; x.c.run(go); x.span += (x.wide - x.span) * (1 - Math.exp(-dt * 5)); x.fx = x.fx.filter((f) => (f.u += dt / FALL[f.k]) < 1); };
const pace = (n) => [0, (x) => { x.pace = n; }], line = (l, wide) => (x) => { x.c.wait(l); if (wide) x.wide = wide; x.ring?.('add'); }, silence = (x) => { x.c.hush(); x.ring?.('off'); }, slow = (x) => { x.c.slow = 2 * (x.plain || 1); x.slowFor = 1; x.ring?.('hit'); };
const swap = (o, more) => (x) => { const ring = x.ring, y = shop(o, more); Object.assign(x, y, { ring }); y.own(x); }, passed = (s) => (x) => x.c.t >= s, share = (x, l) => { const a = x.c.log.filter((q) => q.took); return a.filter((q) => q.took > l).length / a.length; };
const once = (f) => { let v; return () => (v ??= f()); }, told = (c, i) => once(() => { const s = createStory(CHAPTERS); s.follow(c, i, true); return s.x; }), near = (list, n) => list.reduce((b, v, i) => (Math.abs(v - n) < Math.abs(list[b] - n) ? i : b), 0);
const LINE = .35, SHORT = .2, day = told(1, 0), average = once(() => { const a = day().c.log.filter((q) => q.took); return a.reduce((s, q) => s + q.took, 0) / a.length; }), stuck = once(() => { const c = new Calls(POOL).run(1); c.hush(); const t = c.t; while (c.busy < c.threads) c.run(.005); return c.t - t; });

/* ---------- one request in three services ---------- */
const hop = (o = {}) => ({ hop: trace(o), clock: 0, stop: 9, pace: .8, w: 0 });
const walk = (x, dt) => { if (!x.hop) return; x.w += dt; const was = x.clock; x.clock = Math.min(x.stop, x.clock + dt * x.pace); for (const s of x.hop.sent) if (s.at > was && s.at <= x.clock) x.ring?.(s.no ? 'no' : 'step', .3 + s.to * .2, 'soft'); if (was < 1 && x.clock >= 1) x.ring?.('hit'); };
const until = (t) => (x) => { x.stop = t; }, there = (x) => x.clock >= x.stop, tidy = trace(), kept = trace({ pass: 1 }), tardy = trace({ pass: 1, line: .6 });

/* ---------- the story ---------- */
const CHAPTERS = [
  { name: 'A call without an end', hook: 'A service stops answering. No error, only silence. How long does the shop live?', live: flow, start: () => shop({}, { before: .6 }), steps: [
    { t: 'Twenty threads', s: 'The shop has 20 threads. Each request takes one, asks the price service, and gives it back after about 100 ms.', do: [pace(.2)], secs: 3.4, is: (x) => x.c.busy < 10 && x.c.ok > 40 && !x.c.line.length },
    { t: 'Silence', key: 1, bad: 1, s: 'The price service goes silent. No answer, no error. Whoever has asked it waits.', do: [pace(.09), [.25, silence]], secs: 1.3, until: (x) => x.c.busy >= 12, is: (x) => x.c.silent && x.c.busy === 12 },
    { t: 'No thread left', key: 1, bad: 1, s: 'Less than half a second. All 20 threads wait for a price, and every new request stands in line.', do: [pace(.09)], until: (x) => x.c.line.length >= 6, is: (x) => x.c.busy === 20 && x.c.line.length === 6 && stuck() < .5,
      ask: { q: '50 requests come every second, and there are 20 threads. How long until no thread is left?', options: ['Less than half a second', { t: 'About 20 seconds', no: 'By then 1,000 more requests have come.' }, { t: 'It never comes to that', no: 'Nobody gives a thread back.' }], right: () => near([.3, 20, 999], stuck()) } },
    { t: 'Give up after 1 second', key: 1, bad: 1, s: 'None. 50 calls a second, and each one holds a thread for 1 second: that needs 50 threads.', do: [[.1, line(1, 1.25)], [.1, (x) => { x.pace = .42; }]], secs: 3.4, is: (x) => x.c.busy === 20 && x.c.cuts > 10 && x.c.line.length > 10 && x.c.limit * x.c.rate === 50,
      ask: { q: 'Now a thread gives up after 1 second and takes the next request. How many of the 20 are free now?', options: ['None', { t: '10', no: 'Each one waits for a whole second.' }, { t: 'All of them', no: 'New calls keep coming.' }], right: () => { const c = new Calls({ ...POOL, limit: 1 }).run(1); c.hush(); c.run(4); return near([0, 10, 20], 20 - c.busy); } } },
    { t: '200 milliseconds', key: 1, s: 'With 200 ms the same calls need only 10 threads. The service is still silent, but half of the shop is free.', do: [[.1, line(SHORT, .5)], [.1, (x) => { x.pace = .3; }]], secs: 4, until: (x) => !x.c.line.length && x.c.busy === 10, is: (x) => x.c.silent && x.c.busy === 10 && !x.c.line.length },
  ] },
  { name: 'Where does the line belong?', hook: 'The shorter the line, the safer the shop. So why not make it as short as possible?', live: flow, start: () => shop({ seed: 108 }, { all: 1, pace: 4 }), steps: [
    { t: 'An ordinary day', s: 'The service answers again. We time 1,000 answers: most need about 100 ms, a few need three times as long.', do: [pace(.6), [.8, (x) => { x.pace = 5.4; }], [4.1, (x) => { x.pace = .8; }]], secs: 4.6, until: (x) => x.c.ok >= 1000, is: (x) => x.c.ok >= 1000 && x.c.ok < 1100 && share(x, .1) > .45 && share(x, .1) < .55 && share(x, .3) > .001 && share(x, .3) < .01 },
    { t: 'At the average', key: 1, bad: 1, s: 'About 4 in 10. The average is the middle of the crowd, not its end.', do: [pace(.3), [.3, (x) => { x.c.wait(average()); x.ring?.('add'); }]], secs: 2.6, is: (x) => Math.abs(x.c.limit - average()) < 1e-9 && share(x, average()) > .38 && share(x, average()) < .45,
      ask: { q: () => `An answer takes ${Math.round(average() * 1000)} ms on average. If we give up after that, how many good answers are lost?`, options: ['About 4 in 10', { t: 'About 1 in 10', no: 'Look at how much stands behind the middle.' }, { t: 'About 1 in 100', no: 'Look at how much stands behind the middle.' }], right: () => near([.4, .1, .01], share(day(), average())) } },
    { t: 'At 200 ms', bad: 1, s: 'The 200 ms that saved the shop still lose 4 of 100 good answers, on a day on which nothing is wrong.', do: [pace(.3), [.3, line(SHORT)]], secs: 2.8, is: (x) => Math.round(share(x, SHORT) * 100) === 4 },
    { t: 'Choose what you may lose', key: 1, s: 'So turn the question around: how many may we lose? 1 in 1,000. Then read the line from the pile: 350 ms.', do: [pace(.3), [.3, line(LINE)]], secs: 2.8, is: (x) => Math.round(share(x, LINE) * 1000) === 1 && share(x, .3) > .0015 },
    { t: 'Can the threads pay for it?', key: 1, s: 'Now silence again. 50 calls a second, 350 ms each: 17 or 18 of the 20 threads wait, and the shop lives.', do: [pace(.2), [.4, silence]], secs: 4.4, until: (x) => x.c.busy >= 17, is: (x) => x.c.silent && (x.c.busy === 17 || x.c.busy === 18) && !x.c.line.length },
  ] },
  { name: 'Too short, and a slow second', hook: 'The service is slow for one second. Why does the shop not come back afterwards?', live: flow, start: () => shop({ limit: SHORT, tries: 2, seed: 5 }, { span: .7, before: 1.5 }), steps: [
    { t: 'One more try', s: 'The line stands at 200 ms, and a call that is cut off is tried once more. On most days that goes well.', do: [pace(.24)], secs: 3.6, is: (x) => x.c.failed <= x.c.asked * .02 && x.c.cuts > 0 },
    { t: 'A slow second', bad: 1, s: 'For one second the service is only half as fast. More calls are cut off, and each of them is made again.', do: [pace(.27), [.3, slow]], secs: 3.9, until: (x) => x.slowFor <= 0, is: (x) => x.c.slow === 1 && x.c.lately('call', .5) > 1.5 * x.c.rate * .5 },
    { t: 'Fast again', key: 1, bad: 1, s: 'None. The second tries fill the line at the service. All answers still come, but behind the 200 ms.', do: [pace(.27)], secs: 4, is: (x) => x.c.slow === 1 && x.c.lately('ok', .5) === 0 && x.c.lately('late', .5) > 35,
      ask: { q: 'The slow second is over, and the service is as fast as before. How many requests get their answer now?', options: [{ t: 'All of them again', no: 'Twice as many calls stand in its line now.' }, { t: 'About half', no: 'They all stand in the same line.' }, 'None'], right: () => near([1, .5, 0], told(2, 2)().c.lately('ok', .5) / 25) } },
    { t: 'Work for nobody', bad: 1, s: 'Ten seconds later it is the same. The service works without a pause, for callers who have given up.', do: [pace(3), [3.4, (x) => { x.pace = .27; }]], secs: 4.4, is: (x) => x.c.lately('ok', 2) === 0 && x.c.working === x.c.workers && x.c.t > 12 },
    { t: 'The same with 350 ms', key: 1, s: () => `The same slow second, with the line at 350 ms. 20 threads now ask at most ${Math.floor(20 / LINE)} times a second, and all is well soon.`, do: [[0, swap({ limit: LINE, tries: 2, seed: 5 }, { span: .7, before: 1.5, pace: .27 })], [.5, slow], [4.6, (x) => { x.pace = .4; }]], secs: 7.4, until: (x) => x.c.lately('cut', .3) === 0 && x.c.busy < 10, is: (x) => x.c.lately('ok', .5) > 20 && x.c.lately('failed', .5) === 0 && 20 / LINE < FULL && 20 / SHORT > FULL },
  ] },
  { name: 'Nobody waits any more', hook: 'The visitor has left. The request runs on, through three services.', live: walk, start: () => hop(), steps: [
    { t: 'A second for each', s: 'Website, Orders, Stock: each one gives up after 1 second, and Orders tries three times. Stock is slow today.', do: [[0, until(.94)], [0, (x) => { x.pace = .4; }]], until: there, is: (x) => x.hop.jobs.length === 5 && x.clock < 1 },
    { t: 'Nobody waits', key: 1, bad: 1, s: () => `After ${tidy.over.toFixed(1)} seconds. Orders tries again and again, and Stock works on every try, for nobody.`, do: [[.1, until(tidy.over + .15)], [.1, (x) => { x.pace = .75; }]], until: there, is: (x) => !x.hop.ok && x.hop.over === 3.8 && x.hop.waste() > 6,
      ask: { q: 'At 1 second the website gives up, and the visitor leaves. When does the last work on this request end?', options: [{ t: 'After 1 second', no: 'Nobody tells the others.' }, { t: 'After 2 seconds', no: 'Orders tries three times.' }, `After ${tidy.over.toFixed(1)} seconds`], right: () => near([1, 2, 3.8], tidy.over) } },
    { t: 'The deadline travels along', key: 1, s: 'Now the request carries its deadline. 0.2 seconds are used up, so Stock reads: 0.8 seconds left.', do: [[0, (x) => { Object.assign(x, hop({ pass: 1 }), { stop: .62, pace: .3 }); }]], until: there, is: (x) => Math.abs(x.hop.sent.find((s) => s.to === 2).left - .8) < 1e-9 },
    { t: 'All stop at the line', s: 'At 1 second all three stop, and Orders does not try again. Nobody works for a visitor who has left.', do: [[0, until(1.5)], [0, (x) => { x.pace = .42; }]], until: there, is: (x) => x.hop.over === 1 && x.hop.waste() === 0 },
    { t: 'Not even begun', key: 1, s: 'This one stood in line for 0.6 seconds. Stock cannot do it in the time that is left, and says no at once.', do: [[0, (x) => { Object.assign(x, hop({ pass: 1, line: .6 }), { stop: 1.5, pace: .4 }); }]], until: there, is: (x) => x.hop.waste() === 0 && x.hop.jobs.some((j) => j.no) && x.hop.over < 1 },
  ] },
];
export const story = proves(CHAPTERS);

/* ---------- the mission: 100 visitors, and a page that makes many calls. The line stands at p99 ---------- */
const crowd = (q, seed) => { const roll = dice(seed), people = Array.from({ length: 100 }, () => { const calls = Array.from({ length: q.n }, () => { const l = []; do l.push(need(roll)); while (l.at(-1) > P99 && l.length < q.tries); return { l, lost: l.at(-1) > P99 }; }); return { calls, hurt: calls.some((c) => c.lost) }; }); return { people, hurt: people.filter((v) => v.hurt).length }; };
/* the dice of a run are such that its result is close to what 100 visitors see on average */
const best = {}, visitors = (q) => { const odds = 100 * (1 - (1 - .01 ** q.tries) ** q.n); return (best[`${q.n}/${q.tries}`] ??= Array.from({ length: 24 }, (_, s) => crowd(q, s + 1)).sort((a, b) => Math.abs(a.hurt - odds) - Math.abs(b.hurt - odds))[0]); };
const pass = (x, dt) => { x.w += dt; if (x.idle) { x.at = (x.at + dt * .55) % 1; return; } const was = Math.floor(x.at); x.at = Math.min(100, x.at + dt * Math.min(28, 1.6 + x.w * x.w * 3.4)); for (let i = was; i < Math.floor(x.at); i++) if (x.list.people[i].hurt && x.w - (x.rung ?? -9) > .16) { x.rung = x.w; x.ring?.('no'); } };

/* ---------- the scene ---------- */
const ms = (t) => (t >= 1 ? `${+t.toFixed(1)} s` : `${Math.round(t * 1000)} ms`), pct = (q) => (q >= .0995 ? `${Math.round(q * 100)}%` : q >= .00995 ? `${(q * 100).toFixed(1).replace('.0', '')}%` : q >= .0004 ? `${(q * 100).toFixed(1)}%` : '0%'), LIMITS = [.05, .1, .15, .2, .25, .3, .35, .4, .5, .7, 1, 2];
export default {
  id: 'timeouts', rule: 'Too short cuts off good answers, too long holds your threads. The line belongs in between.', made: 'A simulation, most of it four or five times slower than life',
  create({ ring, mini }) {
    const st = createStory(CHAPTERS, { ring }); let v = {}, mode = 'follow', spot = [], seen = {};
    const begin = () => { const x = shop({ threads: v.threads, rate: v.rate, limit: v.limit, tries: v.tries, slow: v.svc === 'slow' ? 2 : 1, seed: 5 }, { pace: .22, before: 1, span: wide(v.limit) }); x.plain = v.svc === 'slow' ? 2 : 1; x.memory = .7; if (v.svc === 'off') x.c.hush(); st.open(x, flow); }, wide = (l) => clamp(l * 1.35, .5, 2.6);
    /* how these values do in the long run: half a minute of the shop, without a picture */
    const long = () => (seen[JSON.stringify(v)] ??= (() => { const c = new Calls({ ...POOL, threads: v.threads, rate: v.rate, limit: v.limit, tries: v.tries, slow: v.svc === 'slow' ? 2 : 1, seed: 11 }).run(2), a = [c.calls, c.cuts, c.asked, c.ok]; c.run(30); return { cut: (c.cuts - a[1]) / (c.calls - a[0]), got: (c.ok - a[3]) / (c.asked - a[2]) }; })());
    if (mini) { let k = 0; const next = () => { const x = shop({ threads: 9, rate: 26, limit: [Infinity, .35, .35][k % 3], tries: 1, seed: 4 + k }, { pace: .26, before: .8, span: .5 }); st.open(x, (x, dt) => { flow(x, dt); if (k % 3 === 0 && x.w > .5 && !x.c.silent) x.c.hush(); if (x.w > [3.2, 4, 3][k % 3]) { k++; next(); } }); if (k % 3 === 1) x.c.hush(); }; next(); }

    const scene = {
      chapters: st.chapters, tick: st.tick, get rest() { return st.rest; }, close: 'Choose what you may lose, check that the threads can pay for it, and pass on the time that is left.',
      follow(...a) { mode = 'follow'; st.follow(...a); },
      facts() {
        const x = st.x; if (x.list) return [['Visitors', Math.floor(x.at)], ['With a broken page', x.list.people.slice(0, Math.floor(x.at)).filter((q) => q.hurt).length]]; if (x.hop) return [['Clock', `${x.clock.toFixed(1)} s`], ['Work for nobody', `${x.hop.waste(x.clock).toFixed(1)} s`]];
        if (x.all && !x.c.silent) return [['Answers timed', count(x.c.ok + x.c.late)], ['Too late', x.c.limit < Infinity ? pct(share(x, x.c.limit)) : 'no line yet']]; return [['Threads busy', `${x.c.busy} of ${x.c.threads}`], x.c.tries > 1 ? ['Answers a second', x.c.lately('ok', .5) * 2] : ['Requests in line', x.c.line.length]];
      },

      lead: 'Move the line. Then let the service go silent, or give it one slow second.',
      knobs: [
        { kind: 'dial', id: 'limit', name: 'Timeout', value: .35, list: LIMITS, show: ms }, { kind: 'dial', id: 'rate', name: 'Requests in 1 s', value: 50, list: [10, 20, 30, 40, 50, 60, 80], show: count }, { kind: 'dial', id: 'threads', name: 'Threads', value: 20, list: [10, 15, 20, 30, 40], show: count },
        { kind: 'pick', id: 'svc', name: 'The price service', value: 'ok', options: [['ok', 'answers'], ['slow', 'half as fast'], ['off', 'silent']] }, { kind: 'pick', id: 'tries', name: 'Who gives up', value: 1, options: [[1, 'shows no price'], [2, 'tries once more']] }, { kind: 'do', id: 'slow', name: 'One slow second', what: 'the service is half as fast for a moment' },
      ],
      free(q) { mode = 'break'; v = { ...q }; begin(); },
      set(q, id) { const was = v; v = { ...q }; const x = st.x; if (id === '*' || id === 'threads' || !x?.c) { begin(); return; } x.c.rate = v.rate; x.c.tries = v.tries; if (was.limit !== v.limit) line(v.limit, wide(v.limit))(x); if (was.svc !== v.svc) { x.plain = v.svc === 'slow' ? 2 : 1; x.slowFor = 0; x.c.slow = x.plain; if (v.svc === 'off') x.c.hush(); else if (x.c.silent) x.c.hush(0); } },
      press() { slow(st.x); return undefined; },
      tell() {
        const c = st.x.c, hold = v.limit * v.tries, want = v.rate * hold, fits = want <= v.threads + .01, n = (q) => count(Math.ceil(q - .01)), to = (l) => [`Move the line to ${ms(l)}`, (d) => d.put('limit', l)], fit = [...LIMITS].reverse().find((l) => l * v.rate * v.tries <= v.threads + .01), q = long(), quiet = ['Make it silent', (d) => d.put('svc', 'off')];
        if (v.svc === 'off') return { bad: !fits, text: `Silence. Each request holds a thread for ${ms(hold)}: that needs **${n(want)} threads**, and there are ${v.threads}. ${fits ? 'The shop lives.' : 'The whole shop stands still.'}`, acts: fits ? [['Let it answer again', (d) => d.put('svc', 'ok')]] : fit ? [to(fit)] : [['Take 40 threads', (d) => d.put('threads', 40)]] };
        if (v.svc === 'ok' && q.got > .5 && c.lately('ok', .4) < 2 && c.lately('late', .4) > 12) return { bad: 1, text: `The service is as fast as ever, but every answer comes too late: it works on **${c.lately('late', .5) * 2} calls a second** for nobody.`, acts: [to(.35)] };
        if (q.got < .5) return { bad: 1, text: v.rate * (v.svc === 'slow' ? 2 : 1) > FULL ? `The service can do ${Math.round(FULL / (v.svc === 'slow' ? 2 : 1))} calls a second, and ${v.rate} come. Its line grows, and no timeout can help here.` : `Only **${pct(q.got)} of the requests** get their answer. Most calls are cut off${v.tries > 1 ? ', made again, and fill the service' : ' before it can come'}.`, acts: v.rate * (v.svc === 'slow' ? 2 : 1) > FULL ? [['Take 30 requests a second', (d) => d.put('rate', 30)]] : [to(v.svc === 'slow' ? .7 : .35)] };
        const lost = q.cut >= .0095; return { bad: lost || !fits, text: `In the long run you give up on **${pct(q.cut)} of the good answers**. If the service went silent, ${n(want)} threads would have to wait, and there are ${v.threads}.`, acts: lost ? [to(v.svc === 'slow' ? .7 : .35)] : [quiet, ...(v.tries > 1 ? [['One slow second', () => slow(st.x)]] : [])] };
      },
      meters() { const c = st.x.c, r = (w) => c.lately(w, .5) * 2; return [['Answers a second', r('ok'), !r('ok')], ['Cut off', r('cut'), r('cut') > v.rate * .1], ['For nobody', r('late'), r('late') > v.rate * .1]]; },
      spots: () => spot,

      mission: {
        name: 'One in a hundred', say: 'The line at p99 loses 1 good answer in 100. Is that little?', tempt: '"The line stands at **p99**: we cut off 1 good answer in 100. So about 1 visitor in 100 notices something. We can live with that."',
        goal: 'Find a page on which at least **1 visitor in 5** is hit, on a day on which nothing is wrong.',
        knobs: [{ kind: 'dial', id: 'n', name: 'Calls for one page', value: 1, list: [1, 2, 5, 10, 20, 30, 50, 100], show: count }, { kind: 'pick', id: 'tries', name: 'A call that is cut off', value: 1, options: [[1, 'is lost'], [2, 'is tried once more']] }],
        check(q) { const r = visitors(q), one = q.n === 1 ? 'one call' : `${q.n} calls`; return r.hurt >= 20 ? { ok: 'broken', said: `**${r.hurt} of 100 visitors** get a broken page. Each call goes wrong only 1 time in 100, but a page with ${one} has ${q.n} chances.` } : { ok: 'same', said: `${r.hurt ? `${r.hurt} of 100 visitors ${r.hurt === 1 ? 'gets' : 'get'}` : 'None of the 100 visitors gets'} a broken page. ${q.tries > 1 ? 'Only a call that is slow twice is lost, and that is 1 in 10,000.' : `A page with ${one} is still fine for most of them.`}` }; },
        watch: (q) => `100 visitors, and ${q.n === 1 ? 'one call' : `${q.n} calls`} for each page. One late answer breaks the page.`, hint: 'The line stays where it is. What if a page asks more than one service?',
        why: 'A page is whole only when all its calls are. With 50 calls, each one good 99 times in 100, only 61 of 100 pages are whole. So choose what you may lose for the whole page, not for one call. Or try a lost call once more: that costs 1% more calls.', breaks: { n: 50 },
      },
      stand(q) { mode = 'mission'; st.open({ list: visitors(q), at: 0, w: 0, idle: 1, q }, pass); }, trial(q, instant) { mode = 'mission'; st.play({ list: visitors(q), at: 0, w: 0, q }, { live: pass, secs: 2, until: (x) => x.at >= 100 }, instant); },
      draw(p) { const x = st.x; if (!x) return; spot = []; if (x.list) pages(p, x); else if (x.hop) hops(p, x); else track(p, x); },
    };

    /* the line, with its words on top. Gives back where it stands right now, while it still moves */
    function limit(p, X, t, top, base, words) { p.bar('line', X(t) - 1.3, top - 5, 2.6, base - top + 5, { color: YELLOW, stiff: 260 }); const at = p.at('line')?.x ?? X(t) - 1.3; p.light(at + 1.3, top - 4, p.mini ? 7 : 13, YELLOW, .7); if (!p.mini) p.tag('linet', at + 1.3, top - 4, words, { warm: 1, up: 1, stiff: 3000 }); return at + 1.3; }
    function ticks(p, X, L, R, y, span) { const s = small(p), step = [.05, .1, .2, .5, 1, 2].find((d) => X(d) - X(0) > (p.slim ? 58 : 76)) || 2; for (let k = 0; k * step <= span; k++) { const t = k * step, u = X(t); if (u > R - (p.slim ? 14 : 8)) break; p.word('ax' + Math.round(t * 1000), k ? u : L, y, t ? ms(t) : '0', { size: s, align: k ? 'center' : 'left', stiff: 2600 }); } return step; }

    /* ---------- threads as lanes, and the pile of the answers below ---------- */
    function track(p, x) {
      const { w, h, slim: S, mini: M } = p, c = x.c, n = c.threads, s = small(p), L = M ? 12 : S ? 48 : 138, R = M ? w - 9 : S ? w - 9 : w - 132, top = M ? 9 : S ? 32 : 40, foot = M ? 6 : S ? 21 : 27, high = M ? 27 : S ? 58 : 100, base = h - foot, low = base - high - (M ? 6 : S ? 9 : 14), lh = (low - top) / n, X = (t) => L + (R - L) * t / x.span, Y = (i) => top + lh * (i + .5), r = clamp(lh * .34, 1.5, 4.2), full = c.busy === n;
      const lx = c.limit < Infinity ? limit(p, X, Math.min(c.limit, x.span * 1.2), top, base, S ? ms(c.limit) : `give up at ${ms(c.limit)}`) : null, ghosts = c.ghosts;
      p.raw((g) => {
        g.lineCap = 'round'; g.fillStyle = 'rgba(8,14,21,.5)'; g.beginPath(); g.roundRect(L - (M ? 5 : 13), top - (M ? 3 : 5), R - L + (M ? 9 : 19), low - top + (M ? 6 : 10), M ? 4 : 8); g.fill(); if (lx !== null) { g.fillStyle = css(CORAL, .05); g.fillRect(lx, top - 4, Math.max(0, R + 5 - lx), low - top + 8); }
        for (const l of c.lanes) {
          const y = Y(l.i); g.strokeStyle = 'rgba(125,137,148,.13)'; g.lineWidth = Math.max(1, lh * .5); g.beginPath(); g.moveTo(L, y); g.lineTo(R, y); g.stroke(); const q = l.call; g.fillStyle = q ? css(full ? CORAL : BLUE) : css(GREY, .75); g.beginPath(); g.arc(L - (M ? 1 : 6), y, Math.min(r, 3.2), 0, 7); g.fill(); if (!q) continue;
          const age = c.t - q.from, u = Math.min(X(age), R + 2), hang = clamp((age - .24) / .26) * (c.silent || c.limit === Infinity ? 1 : .5), col = blend(BLUE, CORAL, Math.max(hang, lx !== null ? clamp(1 - (lx - u) / 26) * .7 : 0)), f = g.createLinearGradient(L, 0, Math.max(L + 1, u), 0); f.addColorStop(0, css(col, .12)); f.addColorStop(1, css(col, .92)); g.strokeStyle = f; g.lineWidth = Math.max(1.6, lh * .5); g.beginPath(); g.moveTo(L, y); g.lineTo(u, y); g.stroke();
          const z = r * 3.1; g.globalCompositeOperation = 'lighter'; g.globalAlpha = .75; g.drawImage(glow(hang > .5 ? CORAL : BLUE), u - z, y - z, z * 2, z * 2); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.fillStyle = css(blend(col, [255, 255, 255], .6)); g.beginPath(); g.arc(u, y, r, 0, 7); g.fill();
        }
        /* given up, and still in work */
        if (lx !== null) for (const q of ghosts) { const y = Y(q.lane.i), u = Math.min(X(c.t - q.from), R + 3); if (u < lx) continue; g.strokeStyle = css(GREY, .5); g.lineWidth = 1.2; g.setLineDash([2, 4]); g.beginPath(); g.moveTo(lx, y); g.lineTo(u, y); g.stroke(); g.setLineDash([]); g.fillStyle = css([178, 188, 198]); g.beginPath(); g.arc(u, y, r * .95, 0, 7); g.fill(); }
      });
      /* the pile: all answers of the day, or the ones of the last moments */
      const wide = x.span / (M ? 26 : S ? 34 : 54), bins = new Map(); let all = 0, late = 0; for (const q of c.log) { if (!q.took) continue; const a = x.all ? 1 : Math.exp((q.at - c.t) / (c.silent ? .2 : x.memory || .32)); if (a < .02) continue; const k = Math.floor(q.took / wide); bins.set(k, (bins.get(k) || 0) + a); all += a; if (q.took > c.limit) late += a; }
      const most = Math.max(x.all ? 6 : 2.6, ...bins.values()); x.tall += (most - x.tall) * .12; const hill = high - (M ? 0 : S ? 17 : 27), H = (k) => Math.min(hill, hill * (bins.get(k) || 0) / Math.max(1, x.tall)), bw = (R - L) * wide / x.span;
      p.raw((g) => {
        g.strokeStyle = 'rgba(125,137,148,.5)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(L, base); g.lineTo(R, base); g.stroke(); for (const k of bins.keys()) { const u = L + k * bw; if (u + bw > R + 3) continue; const t = H(k), bad = lx !== null && u + bw / 2 > lx; g.fillStyle = css(bad ? CORAL : BLUE, .9); g.beginPath(); g.roundRect(u + .6, base - Math.max(1.5, t), Math.max(1, bw - 1.2), Math.max(1.5, t), Math.min(2.5, bw / 3)); g.fill(); }
        for (const f of x.fx) {
          const y = Y(f.i); if (f.k === 'in') { if (M) continue; const a = S ? 4 : 92, b = L - 6, u = lerp(a, b, f.u); g.strokeStyle = css(f.again ? CORAL : BLUE, .8 * f.u); g.lineWidth = 1.6; g.beginPath(); g.moveTo(lerp(a, b, Math.max(0, f.u - .5)), y); g.lineTo(u, y); g.stroke(); continue; }
          if (f.k === 'cut') { if (lx === null) continue; const u = lerp(lx, L, ease(f.u)); g.strokeStyle = css(CORAL, .9 * (1 - f.u * .6)); g.lineWidth = Math.max(1.6, lh * .5); g.beginPath(); g.moveTo(L, y); g.lineTo(u, y); g.stroke(); const z = (M ? 9 : 17) * (1.1 - f.u); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 1 - f.u; g.drawImage(glow(CORAL), lx - z, y - z, z * 2, z * 2); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; continue; }
          const u = Math.min(X(f.took), R), land = base - H(Math.floor(f.took / wide)), v = lerp(y, land, f.u * f.u), good = f.k === 'ok'; if (good) { g.strokeStyle = css([190, 222, 255], .55 * (1 - f.u)); g.lineWidth = Math.max(1.6, lh * .5); g.beginPath(); g.moveTo(L, y); g.lineTo(u, y); g.stroke(); } const z = M ? 6 : 10; g.globalCompositeOperation = 'lighter'; g.globalAlpha = good ? .9 : .5; g.drawImage(glow(good ? BLUE : CORAL), u - z, v - z, z * 2, z * 2); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.fillStyle = css(good ? [226, 240, 255] : [255, 205, 196]); g.beginPath(); g.arc(u, v, M ? 1.7 : 2.6, 0, 7); g.fill();
        }
      });
      if (M) return; const step = ticks(p, X, L, R, h - (S ? 5 : 7), x.span); p.raw((g) => { g.strokeStyle = 'rgba(125,137,148,.16)'; g.lineWidth = 1; for (let t = step; t < x.span; t += step) { g.beginPath(); g.moveTo(X(t), top); g.lineTo(X(t), base); g.stroke(); } });
      /* how many in time, how many too late */
      const q = all ? late / all : 0, ty = base - high + s + (S ? -1 : 5), big = S ? 15 : 19; if (c.silent) { if (all < (x.all ? Infinity : .5)) { const t = 'no answers', free = lx !== null && R - lx > p.text(t, big, 700) + 14; p.word('none', lx === null ? (L + R) / 2 : free ? lx + 10 : lx - 9, lx === null && !x.all ? base - high * .42 : ty, t, { size: big, weight: 700, align: lx === null ? 'center' : free ? 'left' : 'right', color: CORAL }); } }
      else if (lx !== null && all > .5) { const a = `${q >= .0995 || q < .0004 ? pct(1 - q) : `${(100 - q * 100).toFixed(1)}%`}${S ? '' : ' in time'}`, b = `${pct(q)} too late`, fa = p.text(a, big, 700), fb = p.text(b, big, 700), left = lx - L > fa + 18, right = R - lx > fb + 14; if (left) p.word('intime', lx - 9, ty, a, { size: big, weight: 700, align: 'right', color: BLUE, stiff: 2600 }); if (right) p.word('late', lx + 10, ty, b, { size: big, weight: 700, color: CORAL, stiff: 2600 }); }
      /* who asks, and who is asked */
      const wait = c.line.length, col = S ? 3 : 5, d = S ? 12 : 17, wy = S ? top + 4 : top + 128; for (let k = 0; k < Math.min(wait, S ? 21 : 25); k++) p.disc('w' + k, (S ? 8 : 34) + (k % col) * d, wy + Math.floor(k / col) * d, S ? 3.7 : 5.4, '', { bad: 1, thick: S ? 0 : 2, stiff: 420 });
      if (!S) {
        unit(p, 'shop', 'app', 66, top + 48, { z: .98, name: 'Shop', sub: `${c.busy} of ${n} busy`, act: c.busy / n, hot: full ? .8 : 0, bad: full ? 1 : 0 }); if (wait) p.word('waitw', 16, wy + Math.ceil(Math.min(wait, 25) / col) * d + 13, wait >= c.most ? 'the line is full' : `${wait} in line`, { size: s, color: CORAL, weight: 600 }); p.word('p1', 16, base - 42, 'The answers,', { size: s, weight: 650, color: PAPER }); p.word('p2', 16, base - 23, 'by how long', { size: s }); p.word('p3', 16, base - 4, 'they took', { size: s });
        const sx = w - 62, sy = top + 48, sl = c.slow > 1, z = .98; unit(p, 'svc', 'worker', sx, sy, { z, name: 'Prices', sub: c.silent ? 'silent' : sl ? 'half as fast' : `${c.working} of ${c.workers} busy`, act: c.silent ? 0 : c.working / c.workers, off: c.silent ? 1 : 0, bad: c.silent || sl ? 1 : 0, hot: !c.silent && c.queue.length > 12 ? .6 : 0 });
        c.queue.slice(0, 40).forEach((q, k) => { const a = sx - 34 + (k % 6) * 13.5, b = sy + 78 + Math.floor(k / 6) * 13.5; p.raw((g) => { g.fillStyle = q.gone ? css([150, 160, 170]) : css(BLUE); g.beginPath(); g.arc(a, b, 4.2, 0, 7); g.fill(); }); }); if (c.queue.length > 3) { const y = sy + 78 + Math.ceil(c.queue.length / 6) * 13.5 + 12; p.word('ql', sx, y, `${c.queue.length} in its line`, { size: s, align: 'center', color: PAPER, stiff: 900 }); }
        p.word('axn', R + 12, h - 7, 'since the call', { size: s }); if (mode === 'break') spot = [{ id: 'slow', label: 'The price service: give it one slow second', x: sx - 42, y: sy - 62, w: 84, h: 78 }];
      } else {
        if (wait) p.word('waitw', 3, wy + Math.ceil(Math.min(wait, 21) / col) * d + 9, `${wait}`, { size: s, color: CORAL, weight: 700 }); const say = c.silent ? 'silent' : c.slow > 1 ? 'half as fast' : 'answers', left = lx !== null && lx > (L + R) / 2; p.word('svcs', left ? 6 : w - 6, 17, `Prices: ${say}`, { size: s, weight: 650, align: left ? 'left' : 'right', color: c.silent || c.slow > 1 ? CORAL : PAPER });
      }
    }

    /* ---------- one request in three services ---------- */
    function hops(p, x) {
      const { w, h, slim: S } = p, s = small(p), o = x.hop, L = S ? 64 : 166, R = w - (S ? 10 : 34), top = S ? 32 : 42, base = h - (S ? 21 : 30), rh = (base - top) / 3, span = 4.05, X = (t) => L + (R - L) * t / span, Y = (i) => top + rh * (i + .5), now = x.clock, gone = now >= o.limit, lx = X(o.limit), NAMES = ['Website', 'Orders', 'Stock'];
      p.raw((g) => { g.fillStyle = css(CORAL, gone ? .07 : .03); g.fillRect(lx, top, R - lx, base - top); g.lineWidth = 1; for (let i = 0; i < 3; i++) { g.fillStyle = 'rgba(8,14,21,.45)'; g.beginPath(); g.roundRect(L - 4, top + rh * i + 3, R - L + 8, rh - 6, 6); g.fill(); } });
      NAMES.forEach((n, i) => { const busy = o.jobs.some((j) => j.row === i && j.from <= now && j.to > now); if (S) p.word('n' + i, 5, Y(i) + s * .35, n, { size: s, weight: 650, color: PAPER, max: L - 10 }); else { unit(p, 'h' + i, 'app', 48, Y(i) + 13, { z: .82, act: busy ? .8 : .1, pulse: busy ? .5 : 0 }); p.word('n' + i, 88, Y(i) + s * .35, n, { size: s, weight: 650, color: PAPER, max: L - 94 }); } });
      const tall = rh * (S ? .56 : .5), subs = (j) => { if (j.row !== 2) return [Y(j.row) - tall / 2, tall]; const m = Math.max(...o.jobs.filter((q) => q.row === 2).map((q) => q.k)), g = S ? 2 : 4, hh = Math.min(tall, (rh - (S ? 9 : 18) - (m - 1) * g) / m), all = m * hh + (m - 1) * g; return [Y(2) - all / 2 + (j.k - 1) * (hh + g), hh]; };
      p.raw((g) => {
        for (const j of o.jobs) {
          if (j.from > now || j.no) continue; const [y, hh] = subs(j), a = X(j.from), b = X(Math.min(j.to, now)), m = Math.min(b, Math.max(a, lx)), part = (u, v, fill, edge) => { if (v - u < .5) return; g.fillStyle = fill; g.fillRect(u, y, v - u, hh); g.strokeStyle = edge; g.lineWidth = 1.3; g.strokeRect(u, y, v - u, hh); };
          if (j.waits) { g.setLineDash([4, 4]); part(a, b, 'rgba(125,137,148,.12)', css(SUB, .7)); g.setLineDash([]); continue; } part(a, m, css([38, 84, 132]), css(BLUE, .85));
          if (b > lx + .5 && j.row) { const u = Math.max(a, lx); part(u, b, css([92, 38, 32]), css(CORAL, .85)); g.save(); g.beginPath(); g.rect(u, y, b - u, hh); g.clip(); g.strokeStyle = css(CORAL, .28); g.lineWidth = 2; for (let d = u - hh; d < b; d += 9) { g.beginPath(); g.moveTo(d, y + hh); g.lineTo(d + hh, y); g.stroke(); } g.restore(); }
          if (j.to > now) { const z = S ? 11 : 17; g.globalCompositeOperation = 'lighter'; g.drawImage(glow(now > o.limit ? CORAL : BLUE), b - z, y + hh / 2 - z, z * 2, z * 2); g.globalCompositeOperation = 'source-over'; }
        }
        /* where Orders gives up on a try and begins the next one */
        for (const q of o.sent) if (q.from === 1 && q.to === 2 && q.k > 1 && q.at <= now) { const [y, hh] = subs({ row: 1 }); g.strokeStyle = css(PAPER, .75); g.lineWidth = 2; g.beginPath(); g.moveTo(X(q.at), y); g.lineTo(X(q.at), y + hh); g.stroke(); }
      });
      /* what goes from one to the other */
      for (const [k, q] of o.sent.entries()) {
        if (q.at > now) continue; const a = subs({ row: q.from, k: 1 }), b = q.to === 2 ? subs({ row: 2, k: q.k }) : subs({ row: q.to, k: 1 }), down = q.to > q.from, y1 = down ? a[0] + a[1] : a[0], y2 = down ? b[0] : b[0] + b[1], x1 = X(q.at), x2 = X(q.at + .05), u = clamp((now - q.at) / .05), dead = q.at >= o.limit || q.no, col = dead ? CORAL : BLUE; if (q.to === 0 && q.at >= o.limit - 1e-9) continue;
        p.raw((g) => { const ye = lerp(y1, y2, u), xe = lerp(x1, x2, u); g.strokeStyle = css(col, .95); g.lineWidth = S ? 1.6 : 2.2; g.beginPath(); g.moveTo(x1, y1); g.lineTo(xe, ye); g.stroke(); if (u >= 1) { g.fillStyle = css(col); const d = down ? -1 : 1; g.beginPath(); g.moveTo(xe, ye); g.lineTo(xe - 4.5, ye + 7 * d); g.lineTo(xe + 4.5, ye + 7 * d); g.fill(); } }); if (u < 1) p.light(lerp(x1, x2, u), lerp(y1, y2, u), S ? 9 : 14, col, .9);
        if (q.left !== null && q.left !== undefined && q.to > 0) p.word('left' + k, x2 + (S ? 7 : 11), (y1 + y2) / 2 + s * .35, `${+q.left.toFixed(1)} s left`, { size: s, weight: 700, color: YELLOW }); if (q.no && q.from === 2) p.word('no' + k, lx + (S ? 10 : 16), Y(2) + s * .35, 'no: not enough time left', { size: s, weight: 650, color: CORAL });
      }
      limit(p, X, o.limit, top, base, S ? '1 s' : gone ? 'the visitor has left' : 'the visitor waits 1 second'); p.raw((g) => { if (now >= span) return; g.strokeStyle = css(PAPER, .7); g.lineWidth = 1.3; g.setLineDash([3, 4]); g.beginPath(); g.moveTo(X(now), top); g.lineTo(X(now), base); g.stroke(); g.setLineDash([]); });
      for (let t = 0; t <= 4; t++) p.word('hx' + t, t ? X(t) : L, h - (S ? 5 : 8), t ? `${t} s` : '0', { size: s, align: t === 4 ? 'right' : t ? 'center' : 'left' });
      /* tries, when there is room for the word */
      if (!o.pass && !S) for (let k = 1; k <= 3; k++) { const f = .2 + (k - 1); if (now > f + .28) p.word('try' + k, X(f) + 10, Y(1) + s * .35, `try ${k}`, { size: s, weight: 650, color: PAPER }); }
      if (gone) { const y = Y(0), u = S ? X(1.35) : X(1.55), waste = o.waste(now); p.word('wn', u, y + (S ? 5 : 10), `${waste.toFixed(1)} s`, { size: S ? 21 : 36, weight: 750, color: waste > .05 ? CORAL : BLUE, stiff: 2600 }); p.word('ww', u + (S ? 54 : 96), y + (S ? 4 : 5), S ? 'work for nobody' : 'of work for nobody', { size: s, color: PAPER }); }
      const q = o.jobs.find((j) => j.waits); if (q && now > q.from + .2) { const [y, hh] = subs(q); p.word('inl', X(q.from) + 7, y + hh / 2 + s * .35, 'in line', { size: s, weight: 600, color: PAPER }); }
    }

    /* ---------- the mission: the calls of one page on the left, 100 visitors on the right ---------- */
    function pages(p, x) {
      const { w, h, slim: S } = p, s = small(p), i = Math.min(99, Math.floor(x.at)), who = x.list.people[i], n = x.q.n, over = x.at >= 100, f = x.idle ? ease(clamp(x.at * 1.7)) : over ? 1 : ease(clamp((x.at - i) * 1.5)), grid = S ? 118 : 250, L = S ? 8 : 30, R = w - grid - (S ? 22 : 74), top = S ? 32 : 46, base = h - (S ? 21 : 30), span = x.q.tries > 1 ? .62 : .4, X = (t) => L + (R - L) * Math.min(t, span * 1.02) / span, lh = Math.min((base - top) / n, S ? 24 : 38), y0 = (top + base - lh * n) / 2, lx = X(P99);
      p.raw((g) => {
        g.fillStyle = 'rgba(8,14,21,.5)'; g.beginPath(); g.roundRect(L - 5, top - 4, R - L + 10, base - top + 8, 7); g.fill(); g.lineCap = 'round'; const fat = clamp(lh * .56, 1.2, 15);
        who.calls.forEach((c, k) => { const y = y0 + lh * (k + .5), end = c.l.length > 1 ? P99 + c.l[1] : c.l[0], t = Math.min(end, f * span * 1.02), bad = c.lost && t > P99 * (c.l.length > 1 ? 2 : 1); g.lineWidth = fat; g.strokeStyle = css(bad ? CORAL : BLUE, bad ? 1 : .72); g.beginPath(); g.moveTo(L + fat / 2, y); g.lineTo(Math.max(L + fat / 2 + .5, X(Math.min(t, P99))), y); g.stroke(); if (t > P99) { g.strokeStyle = css(bad ? CORAL : YELLOW, 1); g.beginPath(); g.moveTo(lx, y); g.lineTo(X(t), y); g.stroke(); } if (bad || lh > 8) { const z = clamp(lh * .8, 8, 20); g.globalCompositeOperation = 'lighter'; g.drawImage(glow(bad ? CORAL : BLUE), X(t) - z, y - z, z * 2, z * 2); g.globalCompositeOperation = 'source-over'; } });
      });
      limit(p, X, P99, top, base, S ? `p99: ${ms(P99)}` : `the line at p99: ${ms(P99)}`); p.word('ax0', L, h - (S ? 5 : 8), S ? (n === 1 ? 'one call' : `${n} calls`) : n === 1 ? 'one call for this page' : `${n} calls for this page`, { size: s, color: PAPER, weight: 600 });
      const d = grid / 10, gx = w - grid - (S ? 8 : 34), gy = top + (S ? 2 : 4), r = d * .36; p.raw((g) => { for (let k = 0; k < 100; k++) { const a = gx + (k % 10 + .5) * d, b = gy + (Math.floor(k / 10) + .5) * d, done = k < Math.floor(x.at), v = x.list.people[k]; g.beginPath(); g.arc(a, b, r, 0, 7); if (!done) { g.strokeStyle = css(k === i && !x.idle ? YELLOW : GREY, k === i && !x.idle ? 1 : .55); g.lineWidth = k === i && !x.idle ? 2 : 1.1; g.stroke(); continue; } g.fillStyle = css(v.hurt ? CORAL : [62, 108, 156]); g.fill(); if (v.hurt) { g.strokeStyle = css([60, 18, 12]); g.lineWidth = S ? 1.3 : 2.2; const q = r * .42; g.beginPath(); g.moveTo(a - q, b - q); g.lineTo(a + q, b + q); g.moveTo(a + q, b - q); g.lineTo(a - q, b + q); g.stroke(); } } });
      const hurt = x.list.people.slice(0, Math.floor(x.at)).filter((v) => v.hurt).length; p.word('gt', gx + 2, top - (S ? 13 : 17), S ? '100 visitors' : '100 visitors, one page each', { size: s, weight: 650, color: PAPER }); const by = gy + grid + (S ? 27 : 48); p.word('gn', gx + 2, by, count(hurt), { size: S ? 24 : 42, weight: 750, color: hurt ? CORAL : BLUE, stiff: 2600 }); p.word('gw', gx + 2 + p.text(count(hurt), S ? 24 : 42, 750) + (S ? 7 : 12), by - (S ? 3 : 6), S ? 'broken pages' : 'got a broken page', { size: s, color: PAPER, stiff: 2600 });
    }
    return scene;
  },
};
