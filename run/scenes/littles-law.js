/* Little's law. Requests fly in, sit down for as long as they take and fly out; the picture counts them. The numbers come from run/sims/pool.js. */
import { clamp, lerp, ease, count, arc, css, glow, blend, PAPER, SUB, YELLOW, BLUE, CORAL } from '../pen.js';
import { Pool, mean, needed, roomy, SLOW } from '../sims/pool.js';

const one = (n) => (n >= 9.95 ? count(Math.round(n)) : (Math.round(n * 10) / 10).toFixed(1)), ms = (n) => (n >= 1000 ? `${Math.round(n / 100) / 10} s` : `${n < 10 ? Math.round(n * 10) / 10 : Math.round(n)} ms`);
const A = { rate: 100, time: 50, slow: 0, slots: Infinity }, B = { rate: 1000, time: 50, slow: 0, slots: Infinity }, C = { rate: 1000, time: 50, slow: 1.5, slots: 50 };
/* does the line outside keep growing? Run it and look, twice as long the second time */
const near = (a, b, part) => Math.abs(a - b) <= Math.abs(b) * part, typical = (o) => { const p = new Pool({ ...o, seed: 5 }), l = []; p.onin = (r) => l.push(r.stay); p.run(4000); return l.sort((a, b) => a - b)[l.length >> 1]; };
const grows = (o) => { const p = new Pool({ ...o, seed: 5 }).run(15000), a = p.line.length; return p.run(15000).line.length > 1.5 * a + 5; };

/* pace: milliseconds of the simulation for each second you watch, from and to; secs: how long the step runs; is: when its sentence is true */
const CHAPTERS = [
  { name: 'Count the ones inside', hook: '100 requests a second come in. How many are in the room?', start: { set: A, warm: 0, seed: 44 }, steps: [
    { t: 'Requests come in', s: '100 requests come in every second. You see them in slow motion.', pace: [45, 45], secs: 4, is: ({ sim }) => sim.o.rate === 100 && near(sim.came / sim.t * 1000, 100, .5) },
    { t: 'Each one stays a while', s: 'Each one stays for about 50 milliseconds. The ring shows how much time it has left.', pace: [36, 36], secs: 4, is: ({ sim }) => mean(sim.o) === 50 && [...sim.inside].every((r) => r.stay >= 40 && r.stay <= 60) },
    { t: 'The number inside jumps', s: (x) => `Count the ones inside${x.seen.length > 2 ? `: ${x.seen.slice(-3).join(', then ')}` : ''}. It never stands still.`, pace: [60, 60], secs: 4, look: 1, is: ({ seen }) => new Set(seen.slice(-3)).size > 1 },
    { t: 'The average settles', s: '100 a second times 0.05 seconds is 5. That is how many are inside, on average.', key: 1, pace: [60, 900], secs: 5, is: ({ sim }) => sim.law === 5 && near(sim.average, 5, .08) },
    { t: 'Twice the requests', s: 'Twice the rate, twice as many inside: 10. Nobody had to count.', set: { rate: 200 }, pace: [50, 700], secs: 6, is: ({ sim }) => sim.law === 10 && near(sim.average, 10, .08), ask: { q: 'Now **200** come in every second, and each still stays 50 ms. How many are inside on average?', options: [{ t: '5 inside', no: 'That was right for 100 a second.' }, '10 inside', { t: '20 inside', no: 'Twice is enough.' }], right: () => ['5', '10', '20'].indexOf(one(needed({ ...A, rate: 200 }))) } },
    { t: 'Twice as slow', s: 'Now each one also takes twice as long, 100 ms. That doubles it once more: 20 inside.', key: 1, set: { time: 100 }, pace: [50, 700], secs: 6, is: ({ sim }) => sim.law === 20 && near(sim.average, 20, .08) },
    { t: 'That is the whole law', s: 'Rate times average time is the number inside. It works for a server, a shop and a motorway.', pace: [50, 50], secs: 1.5, is: ({ sim }) => near(sim.average, sim.law, .08) },
  ] },
  { name: 'A few slow ones', hook: 'What do 15 slow requests in 1,000 change?', start: { set: B, warm: 700, count: 6000, seed: 5 }, steps: [
    { t: '1,000 a second', s: 'A busier server: 1,000 a second, 50 ms each. The law says 50 inside.', pace: [24, 24], secs: 5, is: ({ sim }) => sim.law === 50 && near(sim.average, 50, .06) },
    { t: 'Some take ten times longer', s: 'From now on, 15 in every 1,000 are slow. They take 500 ms, and they are red.', set: { slow: 1.5 }, pace: [24, 60], secs: 7, is: ({ sim }) => sim.o.slow === 1.5 && [...sim.inside].some((r) => r.slow && r.stay === 500) },
    { t: 'What the slow ones do', s: '57 of them. Only the average time counts, and the slow ones lift it from 50 to 57 ms.', pace: [60, 1500], secs: 8, mark: 1, is: ({ sim }) => one(sim.law) === '57' && near(sim.average, 57, .04), ask: { q: 'Most requests still take **50 ms**, but 1.5% take 500. How many are inside on average?', options: [{ t: '50 inside', no: 'That is only the quick ones.' }, '57 inside', { t: '500 inside', no: 'That would be true if all were slow.' }], right: () => ['50', '57', '500'].indexOf(one(needed({ ...B, slow: 1.5 }))) } },
    { t: 'They take the places', s: () => { const o = { ...B, slow: 1.5 }; return `Look at the red ones: 1.5% of the requests, but ${Math.round(100 * .015 * SLOW / mean(o))}% of the room. And the typical request never got slower.`; }, key: 1, pace: [24, 24], secs: 3, is: () => near(typical({ ...B, slow: 1.5 }), typical(B), .02) },
  ] },
  { name: 'A pool that is too small', hook: 'Half of all requests take 50 ms, so 50 connections are enough. Are they?', start: { set: { ...C, slots: 50 }, warm: 0, seed: 3 }, steps: [
    { t: '50 places', s: 'A connection pool has a fixed number of places. This one was sized for the typical request: 50.', pace: [20, 24], secs: 5, is: ({ sim }) => sim.o.slots === 50 && near(typical(C) * C.rate / 1000, 50, .03) },
    { t: 'The line outside', s: () => `It grows for as long as the load lasts. 50 places finish ${count(50 / mean(C) * 1000)} a second, and 1,000 come in.`, pace: [24, 900], secs: 8, bad: 1, is: ({ sim }) => grows(C) && sim.line.length > 20 && sim.inside.size === 50, ask: { q: '**57** want to be inside, and there are **50** places. What does the line outside do?', options: [{ t: 'It stays at about 7', no: 'Every second the next ones are too many as well.' }, 'It keeps growing'], right: () => +grows(C) } },
    { t: 'Room for a burst', s: () => `The average, plus room for bursts: ${roomy(C)} places. The line melts away.`, key: 1, set: { slots: roomy(C) }, pace: [120, 2400], secs: 6, is: ({ sim }) => !sim.line.length && sim.o.slots === roomy(C) },
    { t: 'The database slows down', s: () => `Now every request takes 10 times longer. The law asks for ${count(needed({ ...C, drag: 10 }))} places, and ${roomy(C)} are gone at once.`, key: 1, bad: 1, set: { drag: 10 }, pace: [40, 700], secs: 7, is: ({ sim }) => sim.inside.size === roomy(C) && sim.line.length > 0 && sim.law > roomy(C) },
  ] },
];

/* for the checker: is the sentence of this step true when it is over? */
export const story = (c, i) => { const s = made.create(); s.follow(c, i, true); return CHAPTERS[c].steps[i].is(s); };

const made = {
  id: 'littles-law', rule: 'Requests per second times the time each one stays: that is how many are inside.', made: 'A simulation, in slow motion',
  create({ mini = false } = {}) {
    let sim, clock = 0, secs = 1, pace = [40, 40], at = null, real = 0, flights = [], log = [], seen = [], shift = 0, top = 60, room = null, old = null, mix = 1, free = false, tick = 0, goal = null, done = 0, all = 0, looks = [];
    const wire = () => { sim.onin = (r) => { r.born = real; r.wait = r.line !== undefined; if (hot() < 90) flights.push({ in: 1, r, t: real, line: r.wait ? 0 : -1 }); if (r.wait) shift += 1; }; sim.onout = (r) => { if (hot() < 90) flights.push({ in: 0, r, t: real }); }; sim.onwait = (r) => { r.line = sim.line.length; }; };
    const fresh = (o, warm = 0, seed = 3, count = 0) => { sim = new Pool({ ...o, seed }); sim.run(warm); sim.mark(); sim.run(count); flights = []; log = []; seen = []; shift = all = 0; room = old = null; wire(); for (const r of sim.inside) r.born = -9; };
    const hot = () => sim.o.rate * now() / 1000;                                                                // requests for each second you watch: too many to draw one by one?
    const at60 = (t, [a, b], long) => lerp(a, b, ease(clamp(t / long * 1.35 - .2))) * (t > long && b > a ? lerp(1, a / b, ease(clamp((t - long) / 1.2))) : 1), now = () => at60(clock, pace, secs);
    /* a step lasts as long in the simulation when it is watched as when it is skipped, however often the browser draws: so the numbers at its end are the same */
    const begin = (s) => { pace = s.pace; secs = s.secs; clock = done = all = 0; for (let k = 0; k < Math.round(secs * 60); k++) all += at60(k / 60, pace, secs) / 60; if (s.all) all = s.all; looks = s.look ? [.25, .5, .75, 1].map((f) => f * all) : []; if (s.look) seen = []; };
    const upto = (x) => { while (looks.length && looks[0] <= x) { const m = looks.shift(); sim.run(m - done); done = m; seen.push(sim.inside.size); } sim.run(x - done); done = x; };
    const note = () => { log.push([sim.inside.size, sim.average, sim.line.length]); if (log.length > 340) log.shift(); };
    /* run without drawing: the start of a step, or its end */
    const skip = (s) => { begin(s); const on = sim.onin, off = sim.onout, n = Math.round(secs * 60); sim.onin = (r) => { r.born = -9; }; sim.onout = () => {}; for (let k = 0; k < n; k++) { clock = k / 60; upto(k === n - 1 ? all : Math.min(all, done + now() / 60)); if (k % 2 === 0) note(); } clock = secs; sim.onin = on; sim.onout = off; };
    const apply = (s) => { if (s.set) sim.set(s.set); else if (s.mark) sim.mark(); };
    const S = () => CHAPTERS[at[0]].steps[at[1]];

    const scene = {
      chapters: CHAPTERS.map((c) => ({ ...c, steps: c.steps.map((s) => ({ ...s, s: typeof s.s === 'function' ? () => s.s({ sim, seen }) : s.s })) })),
      close: 'Rate times average time. When the time grows, everything in front of it fills up.',
      follow(c, i, instant) {
        const on = !free && at && at[0] === c && at[1] === i - 1 && clock >= secs && !instant; free = false;
        if (!on) { const { set, warm, seed, count: n } = CHAPTERS[c].start; fresh(set, warm, seed, n); for (let k = 0; k < i; k++) { apply(CHAPTERS[c].steps[k]); skip(CHAPTERS[c].steps[k]); } }
        at = [c, i]; apply(S()); if (instant) skip(S()); else { begin(S()); tick = 0; }
      },
      get rest() { return clock >= secs; },
      tick(dt) {
        const run = all && clock < secs; clock += dt; real += dt; if (run) upto(clock >= secs ? all : Math.min(all, done + now() * dt)); else sim.run(now() * dt); shift *= Math.exp(-dt * 9); if (mix < 1) mix = Math.min(1, mix + dt * 2.2); if ((tick += dt) > 1 / 30) { tick = 0; note(); }
      },
      facts: () => [['Inside, on average', one(sim.average)], ['Rate × average time', one(sim.law)]],

      /* ---------- break it ---------- */
      lead: 'Move the sliders under the picture, or start with one of these.',
      knobs: [
        { kind: 'dial', id: 'rate', name: 'Come in', value: 1000, list: [10, 20, 50, 100, 200, 300, 500, 700, 1000, 1500, 2000], show: (x) => `${count(x)}/s` },
        { kind: 'dial', id: 'time', name: 'Each takes', value: 50, list: [5, 10, 20, 30, 50, 70, 100, 200, 300, 500], show: ms },
        { kind: 'dial', id: 'slots', name: 'Places', value: 80, list: [5, 10, 20, 30, 40, 50, 55, 60, 70, 80, 100, 120, 150, 200, 300, 400, 500, 600], show: count },
        { kind: 'try', name: 'Sized for the typical request', what: 'Half take 50 ms, so 50 places', set: { slots: 50, slow: 1.5 } },
        { kind: 'try', name: 'Sized for the slowest 1%', what: 'They take 500 ms, so 500 places', set: { slots: 500, slow: 1.5 } },
        { kind: 'try', name: 'The database gets 10 times slower', what: 'Nothing else changes', set: { drag: 10, slow: 1.5 } },
        { kind: 'pick', id: 'slow', name: 'Slow requests', value: 1.5, options: [[0, 'None'], [1.5, '1.5% take 500 ms'], [5, '5% take 500 ms']] },
        { kind: 'pick', id: 'drag', name: 'The database', value: 1, options: [[1, 'Normal'], [3, '3 times slower'], [10, '10 times slower']] },
      ],
      free(v) { free = true; at = null; fresh(v, 2500, 8); calmPace(); },
      set(v) { sim.set(v); calmPace(); },
      tell() {
        const o = sim.o, n = needed(o), good = [30, 40, 50, 55, 60, 70, 80, 100, 120, 150, 200, 300, 400, 500, 600].find((x) => x >= roomy(o) - 5), w = sim.line.length, sum = `${count(o.rate)} a second times ${ms(mean(o))} is **${one(n)}**`;
        if (n >= o.slots) return { bad: 1, text: `${sum}, and there are only ${count(o.slots)} places. The line outside grows by **${count(o.rate - o.slots / mean(o) * 1000)} every second**.`, acts: good ? [[`Make it ${good} places`, (d) => d.put('slots', good)]] : [] };
        if (w > 30) return { text: `${sum}. ${count(o.slots)} places are enough for that, so the line gets shorter again.` };
        if (o.slots < roomy(o) - 8 && o.slots < n * 1.4) return { text: `${sum}, and there are ${count(o.slots)} places. It fits on average, but a burst has to wait.`, acts: good && good > o.slots ? [[`Make it ${good} places`, (d) => d.put('slots', good)]] : [] };
        if (o.slots > n * 2.6) return { text: `${sum}. ${count(o.slots)} places were paid for, and the most that were ever busy is **${sim.peak}**.` };
        return { text: `${sum}. ${count(o.slots)} places are enough, with room for a burst.` };
      },
      meters: () => [['needed', one(needed(sim.o)), needed(sim.o) >= sim.o.slots], ['busy', count(sim.inside.size)], ['waiting', count(sim.line.length), sim.line.length > 0]],

      /* ---------- mission ---------- */
      mission: {
        name: 'Break the shortcut', say: 'Somebody sized this pool for the typical request. Find the traffic that breaks it.',
        tempt: '"The typical request takes 50 ms. 1,000 a second times 0.05 seconds is 50. Take **55 places** to be safe."',
        goal: 'The typical request stays at 50 ms. Change only the slow ones, and make the line outside grow without end.',
        knobs: [{ kind: 'dial', id: 'slow', name: 'How many are slow', value: 0, list: [0, .5, 1, 1.5, 2, 3], show: (x) => (x ? `${x}%` : 'none') }, { kind: 'dial', id: 'slowTime', name: 'A slow one takes', value: 100, list: [100, 200, 300, 500, 1000, 2000], show: ms }],
        check(v) {
          const o = { ...B, ...v, slots: 55 }, n = needed(o), p = new Pool({ ...o, seed: 5 }).run(30000); return n >= 55 ? { ok: 'broken', said: `${v.slow}% slow requests lift the average to ${ms(mean(o))}. Now ${one(n)} places are needed, and after 30 seconds **${count(p.line.length)}** requests stand outside.` } : { ok: 'same', said: `The average is ${ms(mean(o))}, so ${one(n)} are inside. 55 places are enough for that.` };
        },
        watch: (v) => (v.slow ? `55 places, and ${v.slow}% of the requests take ${ms(v.slowTime)}. Watch the line on the left.` : '55 places, and no slow requests at all. Watch the line on the left.'),
        hint: 'The law uses the average time. What moves an average, but not the typical request?',
        why: 'Half of all requests still take 50 ms or less, so the typical time looks fine. But the number inside follows the average, and a few slow requests are enough to move that.',
        breaks: { slow: 2, slowTime: 500 },
      },
      stand(v) { free = true; at = null; fresh({ ...B, ...v, slots: 55 }, 300, 5); pace = [14, 14]; secs = 1; clock = 1; },
      trial(v, instant) { free = true; at = null; fresh({ ...B, ...v, slots: 55 }, 0, 5); pace = [30, 6000]; secs = 7; clock = 0; let long = 0, high = 0; for (; clock < secs; clock += 1 / 60) { const e = (now() - 30) / 5970; high += e / 60; long += 1 / 60; } pace[1] = (30000 - 30 * (long - high)) / high; const run = { pace, secs, all: 30000 }; if (instant) skip(run); else begin(run); },
      draw, get sim() { return sim; }, get seen() { return seen; },
    };
    /* about 26 new ones for each second you watch, but nobody should wait minutes for one to finish */
    function calmPace() { const p = clamp(Math.max(26000 / sim.o.rate, mean(sim.o) / 5), 4, 900); pace = [p, p]; secs = 1; clock = 1; }
    if (mini) { fresh({ rate: 100, time: 85, slow: 6, slowTime: 360, slots: 15 }, 900, 11); pace = [42, 42]; clock = 1; }

    /* ---------- the picture ---------- */
    const fits = (n, w, h, most) => { let b = null; for (let c = 1; c <= n; c++) { const r = Math.ceil(n / c), s = Math.min(w / c, h / r); if (!b || s > b.s + .01) b = { c, r, s, n }; } b.s = Math.min(b.s, most); return b; };
    const seatAt = (g, a, i, k = i % g.n, o = i < g.n ? 0 : g.s * .16) => [a.x + (a.w - g.c * g.s) / 2 + (k % g.c + .5) * g.s + o, a.y + (a.h - g.r * g.s) / 2 + (Math.floor(k / g.c) + .5) * g.s + o];

    function draw(p) {
      const wide = !p.slim && !p.mini, W = p.w, H = p.h, o = sim.o, cap = isFinite(o.slots) ? o.slots : 0;
      const a = p.mini ? { x: 54, y: 8, w: W - 100, h: H - 16 } : wide ? { x: 184, y: 84, w: W - 184 - 150, h: H - 84 - 150 } : { x: 74, y: 54, w: W - 74 - 40, h: H - 54 - 68 };
      if (!p.mini) { formula(p, wide, W); chart(p, wide, W, H); }
      if (sim.line.length && !p.mini) { p.num('wait', wide ? 14 : 5, wide ? a.y + 6 : a.y + 9, sim.line.length, { size: wide ? 26 : 13, weight: 780, color: CORAL, as: count, post: wide ? '' : ' wait' }); if (wide) p.word('waitw', 14, a.y + 25, 'wait outside', { size: 14, color: PAPER }); }
      const want = cap || [12, 24, 40, 60, 84, 120, 180, 300, 600].find((n) => n >= sim.top + 1) || sim.top + 1; if (!room || room.n !== want || room.w !== a.w || room.h !== a.h) { old = room && room.w === a.w && room.h === a.h ? room : null; mix = old && !p.still ? 0 : 1; room = { ...fits(want, a.w - 12, a.h - 12, p.mini ? 26 : wide ? 66 : 34), w: a.w, h: a.h }; }
      const m = ease(mix), s = old ? lerp(old.s, room.s, m) : room.s, seat = (i) => { const q = seatAt(room, a, i); if (!old || m >= 1 || i >= old.n) return q; const z = seatAt(old, a, i); return [lerp(z[0], q[0], m), lerp(z[1], q[1], m)]; };
      p.raw((g) => {
        g.fillStyle = 'rgba(8,14,21,.55)'; g.strokeStyle = css(needed(o) >= cap && cap ? CORAL : [96, 112, 128], .5); g.lineWidth = 1.4; g.beginPath(); g.roundRect(a.x, a.y, a.w, a.h, 12); g.fill(); g.stroke();
        /* the two doors */
        g.fillStyle = 'rgba(16,26,37,1)'; for (const x of [a.x, a.x + a.w]) { g.beginPath(); g.roundRect(x - 3, a.y + a.h / 2 - 17, 6, 34, 3); g.fill(); }
        g.fillStyle = 'rgba(28,42,57,.55)'; g.strokeStyle = 'rgba(125,137,148,.26)'; g.lineWidth = 1; const q = s * .84; for (let i = 0; i < room.n; i++) { const [x, y] = seat(i); g.beginPath(); g.roundRect(x - q / 2, y - q / 2, q, q, Math.min(7, s * .2)); g.fill(); if (s > 9) g.stroke(); }
        const quick = hot() > 90 || now() * .4 > mean(o); for (const r of sim.inside) {
          const [x, y] = seat(r.slot), live = quick ? 1 : clamp((real - r.born - .2) * 8), left = clamp((r.out - sim.t) / r.stay), c = r.slow ? CORAL : BLUE; if (!live) continue; const z = s * .3 * (.6 + .4 * live);
          g.globalCompositeOperation = 'lighter'; g.globalAlpha = .5 * live * (r.slow ? 1 : .35 + .65 * left); g.drawImage(glow(c), x - s * .85, y - s * .85, s * 1.7, s * 1.7); g.globalCompositeOperation = 'source-over'; g.globalAlpha = live;
          g.fillStyle = css(blend(c, [18, 30, 43], (1 - left) * .55)); g.beginPath(); g.arc(x, y, z, 0, 7); g.fill(); if (s > 13) { g.lineWidth = Math.max(1.4, s * .075); g.strokeStyle = css(c, .95); g.beginPath(); g.arc(x, y, s * .385, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * left); g.stroke(); } g.globalAlpha = 1;
        }
        queue(g, p, a, wide);
      });
      const gate = [a.x - (wide ? 6 : 3), a.y + a.h / 2], out = [a.x + a.w + (wide ? 4 : 2), a.y + a.h / 2], far = p.mini ? [W + 12, H / 2] : [W + 14, a.y + a.h / 2]; flights = flights.filter((f) => real - f.t < (f.in ? .3 : .7));
      for (const f of flights) {
        const u = (real - f.t) / (f.in ? .3 : .7), c = f.r.slow ? CORAL : BLUE, z = wide ? 10 : p.mini ? 6 : 7, seatP = seat(f.r.slot), up = f.r.id % 2 ? -1 : 1;
        if (f.in) { const from = f.line >= 0 ? place(0, a, wide, p) : [p.mini ? -8 : wide ? 6 : -4, gate[1] + up * (f.r.id % 5) * 4]; p.comet(join(from, gate, seatP, up * 14), ease(Math.min(1, u)), c, { r: z, tail: .22 }); }
        else if (u < 1) p.comet(join(seatP, out, far, up * -14), ease(u), f.r.slow ? CORAL : [150, 176, 204], { r: z * .85, tail: .2, a: 1 - u * u });
      }
    }
    /* through the door, never through the wall */
    const join = (from, door, to, bend) => { const p1 = arc(from, door, bend * .3), p2 = arc(door, to, bend), l1 = Math.hypot(door[0] - from[0], door[1] - from[1]) + 1, l2 = Math.hypot(to[0] - door[0], to[1] - door[1]) + 1, k = l1 / (l1 + l2); return (t) => (t < k ? p1(t / k) : p2((t - k) / (1 - k))); };
    /* the line outside: from the door to the left, then the next row */
    const place = (k, a, wide, p) => { const d = p.mini ? 9 : wide ? 11 : 8, n = Math.floor((a.x - (wide ? 26 : 12)) / d), y0 = a.y + a.h / 2, row = Math.floor(k / n), x = a.x - (wide ? 20 : 11) - (k % n) * d, r = row % 2 ? Math.ceil(row / 2) : -row / 2; return [x, y0 + r * d]; };
    function queue(g, p, a, wide) {
      const l = sim.line, d = p.mini ? 9 : wide ? 11 : 8, n = Math.floor((a.x - (wide ? 26 : 12)) / d), rows = Math.floor((a.h - (wide ? 66 : 28)) / d), most = Math.min(l.length, n * rows), z = d * .34;
      for (let k = 0; k < most; k++) { const f = k + (k < n ? shift % 1 : 0), [x, y] = place(k, a, wide, p), dx = k < n ? (f - k) * -d : 0, w = clamp((sim.t - l[k].at) / 260); g.fillStyle = css(blend([140, 156, 172], CORAL, w)); g.beginPath(); g.arc(x + dx, y, z, 0, 7); g.fill(); }
    }
    function formula(p, wide, W) {
      const o = sim.o, n = needed(o), cap = isFinite(o.slots), w = wide ? 152 : 98, h = wide ? 54 : 42, y = wide ? 12 : 3, gap = wide ? 34 : 20, parts = [['rate', 'come in', `${count(o.rate)}${wide ? ' a second' : ' / s'}`], ['time', wide ? 'each stays, on average' : 'average stay', ms(mean(o))], ['need', cap ? 'needed' : wide ? 'inside, on average' : 'inside', one(n)]]; if (cap && wide) parts.push(['cap', 'places', count(o.slots)]);
      const all = parts.length * w + (parts.length - 1) * gap; let x = (W - all) / 2; parts.forEach(([k, name, t], i) => { p.chip(k, x, y, w, h, name, t, { on: k === 'need', bad: k === 'cap' && n >= o.slots, size: wide ? 22 : 16, warm: 0 }); if (i) p.word('s' + i, x - gap / 2, y + h / 2 + (wide ? 8 : 5), i === 1 ? '×' : i === 2 ? '=' : n >= o.slots ? '>' : '<', { size: wide ? 24 : 16, weight: 700, align: 'center', color: i === 3 && n >= o.slots ? CORAL : PAPER }); x += w + gap; });
    }
    function chart(p, wide, W, H) {
      const h = wide ? 122 : 56, x = wide ? 14 : 6, y = H - h - (wide ? 10 : 5), w = W - x * 2, o = sim.o, law = sim.law, cap = isFinite(o.slots), pad = wide ? 74 : 38, L = log, most = Math.max(law * 1.25, 8, ...L.map((q) => Math.max(q[0], cap ? q[2] : 0) * 1.08)); top = p.still ? most : top + (most - top) * (1 - Math.exp(-p.dt * 4));
      const Y = (v) => y + h - 5 - clamp(v / top) * (h - (wide ? 34 : 20)), dx = (w - pad - 12) / 339, X = (i) => x + 8 + (i + (340 - L.length) * 0) * dx;
      p.raw((g) => {
        g.fillStyle = 'rgba(8,14,21,.5)'; g.strokeStyle = 'rgba(125,137,148,.3)'; g.lineWidth = 1; g.beginPath(); g.roundRect(x, y, w, h, 8); g.fill(); g.stroke(); g.save(); g.beginPath(); g.rect(x + 1, y + 1, w - 2, h - 2); g.clip(); if (L.length > 1) {
          const draw = (n, c, lw, fill) => { g.beginPath(); L.forEach((q, i) => { const v = Y(q[n]); if (i) g.lineTo(X(i), v); else g.moveTo(X(i), v); }); g.strokeStyle = css(c); g.lineWidth = lw; g.stroke(); if (fill) { g.lineTo(X(L.length - 1), y + h); g.lineTo(X(0), y + h); g.closePath(); g.fillStyle = css(c, fill); g.fill(); } };
          draw(0, BLUE, 1.3, .16); if (cap) draw(2, CORAL, 2.4, .16); else draw(1, PAPER, 2.6);
        }
        g.setLineDash([7, 6]); g.strokeStyle = css(YELLOW, .95); g.lineWidth = 1.8; g.beginPath(); g.moveTo(x + 8, Y(law)); g.lineTo(x + w - pad + 4, Y(law)); g.stroke(); g.setLineDash([]); g.restore();
      });
      const z = wide ? 14 : 12, names = cap ? [['inside now', BLUE], ['needed', YELLOW], ['waiting', CORAL]] : [['inside now', BLUE], ['average so far', PAPER], ['rate × time', YELLOW]]; let lx = x + (wide ? 12 : 7); names.forEach(([t, c], i) => { p.bar('lg' + i, lx, y + (wide ? 10 : 6), wide ? 10 : 7, wide ? 10 : 7, { color: c, r: 2 }); p.word('lt' + i, lx + (wide ? 16 : 11), y + (wide ? 19.5 : 13), t, { size: z, color: PAPER }); lx += p.text(t, z) + (wide ? 38 : 24); });
      const end = x + w - (wide ? 12 : 6), v = cap ? sim.line.length : sim.average, a = Y(law), b = Y(v), size = wide ? 17 : 13, near = Math.abs(a - b) < size + 3, mid = near ? (a + b) / 2 : 0, up = b < a, hold = (q) => clamp(q, y + (wide ? 36 : 22), y + h - 4);
      p.num('vl', end, hold(near ? mid + (up ? size + 1 : -2) : a + size * .35), law, { size, align: 'right', color: YELLOW, as: one }); if (!cap || v > 0) p.num('va', end, hold(near ? mid + (up ? -2 : size + 1) : b + size * .35), v, { size, align: 'right', color: cap ? CORAL : PAPER, as: cap ? count : one });
    }
    return scene;
  },
};
export default made;
