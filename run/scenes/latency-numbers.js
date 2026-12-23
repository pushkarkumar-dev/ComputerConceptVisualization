/* Latency numbers as a race. Every lane is one kind of read: its light leaves the core and is back when the real answer would be, and all lanes
   run slower than life by the same factor. The numbers, with a year and a source for each, are in run/sims/latency.js. */
import { createStory, proves, small } from '../kit.js';
import { machine, TALL } from '../machines.js';
import { clamp, lerp, ease, count, css, blend, PAPER, SUB, YELLOW, BLUE, CORAL, GREY } from '../pen.js';
import { THINGS, ORDER, KM, GLASS, SEEK, TURN, light, times, cacheAt, reach, fmt, human, slower } from '../sims/latency.js';

/* ---------- the rules: a clock in nanoseconds, how many of them pass in one of your seconds, and who runs ---------- */
const BUDGET = 200e6, LIST = 2012, LIFE = 1e9;
const fresh = (o = {}) => ({ clock: 0, pace: 1, goal: 1, stop: Infinity, on: ['l1'], laps: {}, old: 0, u: 0, ...o });
const thing = (x, id) => x.own?.[id] || THINGS[id], ns = (x, id) => (x.old ? thing(x, id).was : thing(x, id).ns), most = (x, id) => x.laps[id] ?? x.laps.all ?? Infinity;
const done = (x, id, at = x.clock) => Math.min(most(x, id), Math.floor(at / ns(x, id) + 1e-6)), home = (x, id, at) => done(x, id, at) >= most(x, id);
/* a new race from the start line. With go the same race runs on, at another pace, until that one is back */
function race(x, { go, snap, ...o }) { if (!go) { x.clock = 0; x.laps = {}; x.stop = Infinity; x.old = x.rel = x.sweep = x.big = 0; x.ring('add'); } x.loop = 0; Object.assign(x, o, { goal: o.pace || 1 }); if (go) x.stop = THINGS[go].ns; if (snap) x.pace = x.goal; x.t0 = x.t; }
function flow(x, dt) {
  if (x.rel) { const u = x.u; x.u = Math.min(1.3, x.u + dt * .3); for (const id of x.on) { const at = THINGS[id].ns / THINGS[id].was; if (u < at && x.u >= at) x.ring('step', .2 + at * .4, at < .6 ? 'bright' : 'soft'); } return; }
  const n = x.on.map((id) => done(x, id)); if (x.sweep) x.pace = 10 ** (x.sweep * ease(clamp((x.t - x.t0) / 7.4))); else x.pace *= (x.goal / x.pace) ** (1 - Math.exp(-dt * 3.6)); x.clock = Math.min(x.stop, x.clock + x.pace * dt);
  x.on.forEach((id, i) => { if (done(x, id) > n[i] && x.pace / ns(x, id) < 2) x.ring('step', .9 - .13 * Math.max(0, ORDER.indexOf(id)), 'plain'); });
}

/* ---------- the story. A sentence is spoken before its step begins, so its numbers come from the list and "is" proves them in the race ---------- */
const T = (id) => fmt(THINGS[id].ns), faster = (id) => THINGS[id].was / THINGS[id].ns, about = (n) => count(+n.toPrecision(2)), pick = (l, v) => l.indexOf(v);
const run = (t, s, r, is, more = {}) => ({ t, s, go: r.go, do: [[0, (x) => race(x, r)]], secs: 1, until: (x) => (x.rel ? x.u >= 1.25 : x.clock >= x.stop), is, ...more });
const CHAPTERS = [
  { name: 'One second for a nanosecond', hook: 'Here a nanosecond lasts a second. How long does a core wait for its memory?', start: () => fresh(), live: flow, steps: [
    run('The nearest cache', 'A core reads from its L1 cache. That takes about **1 nanosecond**. Here it lasts one second.', { on: ['l1'], pace: 1, stop: 4, loop: 1 }, (x) => done(x, 'l1') === 4),
    run('The same from memory', 'Now the same from memory. After 5 seconds its light has done 5% of the way.', { on: ['l1', 'ram'], pace: 1, stop: 5, loop: 1 }, (x) => done(x, 'l1') === 5 && x.clock / THINGS.ram.ns === .05),
    run('The wait', `**${times('ram', 'l1')} reads.** Time runs faster now, or you would sit here for ${human(THINGS.ram.ns)}.`, { go: 'ram', pace: 24, big: 'l1' }, (x) => done(x, 'l1') === 100 && done(x, 'ram') === 1, { key: 1,
      ask: { q: 'How many reads from L1 fit into one read from memory?', options: [{ t: '10', no: 'it is ten times that' }, { t: '100' }, { t: '1,000', no: 'that is close to the next jump, the SSD' }], right: () => pick(['10', '100', '1,000'], count(times('ram', 'l1'))) } }),
    run('Near means small', 'Then why not keep everything in L1? It holds **48 KB**. Only a small memory can answer this fast.', { on: ['l1', 'ram'], pace: 24, stop: 96, loop: 1, size: 1 }, (x) => x.size === 1),
  ] },
  { name: 'Leave the chip', hook: 'An SSD has no moving parts. How close does it come to memory?', start: () => fresh({ on: ['l1', 'ram'], pace: 24 }), live: flow, steps: [
    run('The SSD starts', `Memory answers once a second now. At this pace the SSD needs **${human(THINGS.ssd.ns / 100)}**.`, { on: ['l1', 'ram', 'ssd'], pace: 100, stop: 500, loop: 1 }, (x) => done(x, 'ram') === 5 && done(x, 'ssd') === 0 && x.goal === 100),
    run('How far is an SSD?', `**${times('ssd', 'ram')} reads.** No arm has to move, but 80 microseconds are an age for a core.`, { go: 'ssd', pace: 18e3, big: 'ram' }, (x) => done(x, 'ram') === 800 && done(x, 'ssd') === 1, { key: 1,
      ask: { q: 'How many reads from memory fit into one read from the SSD?', options: [{ t: '8', no: 'an SSD is much further away' }, { t: '80', no: 'ten times more' }, { t: '800' }], right: () => pick(['8', '80', '800'], count(times('ssd', 'ram'))) } }),
    run('The machine next door', 'The other machine, after **67 microseconds**. Cables and switches beat the flash in your own case.', { on: ['ram', 'net', 'ssd'], pace: 17e3, stop: THINGS.ssd.ns, laps: { net: 1, ssd: 1 } }, (x) => home(x, 'net', 67.2e3) && !home(x, 'ssd', 67.2e3), { key: 1,
      ask: { q: 'Who answers first: your own SSD, or the memory of another machine in the building?', options: [{ t: 'My own SSD', no: 'that was true in 2012' }, { t: 'The other machine' }], right: () => +(THINGS.net.ns + THINGS.ram.ns < THINGS.ssd.ns) } }),
    run('A disk with an arm', `About **${about(times('hdd', 'ssd'))}**. The arm moves, then the disk turns halfway. That takes ${T('hdd')}.`, { on: ['net', 'ssd', 'hdd'], pace: 2.7e6, stop: THINGS.hdd.ns, big: 'ssd' }, (x) => done(x, 'hdd') === 1 && Math.abs(done(x, 'ssd') - 150) < 5 && T('hdd') === '12 ms', { key: 1,
      ask: { q: 'A disk has to move an arm. How many SSD reads fit into one read from the disk?', options: [{ t: 'About 15', no: 'ten times more' }, { t: 'About 150' }, { t: 'About 1,500', no: 'the arm is quicker than that' }], right: () => pick(['15', '150', '1,500'], about(times('hdd', 'ssd'))) } }),
  ] },
  { name: 'Across the ocean', hook: 'California to the Netherlands and back. What takes so long?', start: () => fresh({ on: ['ssd', 'hdd'], pace: 2.7e6 }), live: flow, steps: [
    run('There and back', `Microsoft measured **${T('sea')}** for this trip. A disk reads ${Math.floor(THINGS.sea.ns / THINGS.hdd.ns)} times while you wait.`, { on: ['ssd', 'hdd', 'sea'], pace: 34e6, stop: THINGS.sea.ns, big: 'hdd' }, (x) => done(x, 'sea') === 1 && done(x, 'hdd') === 12),
    run('Only light', `**${fmt(light(KM))}**. It is almost 8,800 km each way, and light in glass does ${Math.round(GLASS / 1000)} km in a millisecond.`, { on: ['hdd', 'sea', 'glass'], pace: 34e6, stop: THINGS.sea.ns, laps: { sea: 1, glass: 1 } }, (x) => home(x, 'glass', 86e6) && !home(x, 'sea', 144e6) && fmt(light(KM)) === '86 ms' && KM > 8700 && KM < 8800, { key: 1,
      ask: { q: 'The cable is made of glass. How much of the 145 ms does light itself need?', options: [{ t: '1 ms', no: 'that is enough for 100 km' }, { t: '9 ms', no: 'ten times more' }, { t: '86 ms' }], right: () => pick(['1 ms', '9 ms', '86 ms'], fmt(light(KM))) } }),
    run('Nobody sells faster light', `Detours and machines take the other ${fmt(THINGS.sea.ns - light(KM))}. A copy of the data 100 km away answers in **${T('near')}**.`, { on: ['near', 'glass', 'sea'], pace: 34e6, stop: THINGS.sea.ns, laps: { sea: 1, glass: 1, near: 1 } }, () => fmt(THINGS.sea.ns - light(KM)) === '59 ms' && T('near') === '1 ms'),
    run('4.6 years', `Back to one second for a nanosecond. At this pace the answer needs **${human(THINGS.sea.ns)}**.`, { on: ORDER, pace: 1, snap: 1, stop: 4, loop: 1 }, () => human(THINGS.sea.ns) === '4.6 years', { key: 1 }),
  ] },
  { name: 'The list of 2012', hook: 'Most people know these numbers from an old list. Which ones still hold?', start: () => fresh({ on: ['net', 'ssd'], pace: 4e4 }), live: flow, steps: [
    run('The old list', `In the famous list of ${LIST} your SSD needed 150 µs, the next machine 500. The SSD was far ahead.`, { on: ['net', 'ssd'], pace: 115e3, stop: THINGS.net.was, laps: { net: 1, ssd: 1 }, old: 1 }, (x) => home(x, 'ssd', 151e3) && !home(x, 'net', 499e3)),
    run('Who got faster?', 'The next machine: from 500 to **67 µs**. The SSD went from 150 to 80. The others stand still.', { on: ['ram', 'net', 'ssd', 'hdd', 'sea'], rel: 1, u: 0 }, () => faster('net') > 7 && faster('ssd') > 1.8 && ['ram', 'hdd', 'sea'].every((id) => faster(id) < 1.05), { key: 1,
      ask: { q: 'Which of these has become much faster since 2012?', options: [{ t: 'Memory', no: 'it still takes about 100 ns' }, { t: 'The disk', no: 'an arm is an arm' }, { t: 'The next machine' }], right: () => { const l = ['ram', 'hdd', 'net'].map(faster); return l.indexOf(Math.max(...l)); } } }),
    { ...run('Back to real life', 'Real time: all of it is a blur. Keep the steps: nanoseconds in the chip, microseconds in the building, then milliseconds.', { on: ORDER, pace: 1, snap: 1, sweep: 9, loop: 1 }, (x) => x.pace === LIFE && ['l1', 'ram'].every((id) => THINGS[id].ns < 1e3) && ['net', 'ssd'].every((id) => THINGS[id].ns > 1e3 && THINGS[id].ns < 1e6) && ['hdd', 'sea'].every((id) => THINGS[id].ns > 1e6)), secs: 7.8, until: undefined },
  ] },
];
export const story = proves(CHAPTERS);

/* ---------- the mission: is a cache in memory always faster than a drive? ---------- */
const FAR = [0, .1, 10, 100], WHERE = { 0: 'in this machine', .1: 'in the building', 10: '10 km away', 100: '100 km away' }, OWN = { ssd: 'Your own SSD', hdd: 'Your own disk' };
const duel = (v) => { const a = cacheAt(v.km), b = THINGS[v.own].ns, s = Math.max(a, b) / 3.6; return fresh({ on: ['own', 'cache'], own: { own: { name: OWN[v.own], short: v.own === 'ssd' ? 'Own SSD' : 'Own disk', ns: b, icon: v.own }, cache: { name: 'The cache', short: 'Cache', sub: WHERE[v.km], ns: a, icon: v.km ? 'net' : 'ram' } }, laps: { all: 1 }, pace: s, goal: s }); };

/* ---------- small devices, drawn on the same floor as the machines ---------- */
function iso(g, X, Y, z) {
  const Q = (x, y, h) => [X + (x - y) * z, Y + ((x + y) / 2 - h) * z], poly = (pts, fill, line) => { g.beginPath(); pts.forEach((q, i) => (i ? g.lineTo(...q) : g.moveTo(...q))); g.closePath(); if (fill) { g.fillStyle = fill; g.fill(); } if (line) { g.strokeStyle = line; g.stroke(); } };
  const box = (x, y, h, a, b, c, lit = 0) => { const l = 'rgba(150,176,204,.36)', C = (v) => css(blend(v, BLUE, lit * .5)); g.lineWidth = .9; poly([Q(x, y + b, h + c), Q(x + a, y + b, h + c), Q(x + a, y + b, h), Q(x, y + b, h)], C([20, 31, 42]), l); poly([Q(x + a, y, h + c), Q(x + a, y + b, h + c), Q(x + a, y + b, h), Q(x + a, y, h)], C([30, 45, 61]), l); poly([Q(x, y, h + c), Q(x + a, y, h + c), Q(x + a, y + b, h + c), Q(x, y + b, h + c)], C([52, 74, 98]), l); };
  return { Q, poly, box };
}
const ICONS = {
  ram(g, x, y, z, lit) { const { Q, poly, box } = iso(g, x, y + 7 * z, z); box(-30, -3, 0, 60, 6, 23, lit * .5); for (let i = 0; i < 6; i++) { const a = -26 + i * 9; poly([Q(a, 3, 19), Q(a + 6.6, 3, 19), Q(a + 6.6, 3, 8), Q(a, 3, 8)], css(blend([11, 18, 26], BLUE, lit * (.35 + .4 * ((i * 5) % 3) / 2))), 'rgba(150,176,204,.3)'); } g.strokeStyle = 'rgba(222,184,84,.85)'; g.lineWidth = 2.6 * z; g.setLineDash([3 * z, 1.6 * z]); g.beginPath(); g.moveTo(...Q(-28, 3, 2.4)); g.lineTo(...Q(28, 3, 2.4)); g.stroke(); g.setLineDash([]); },
  ssd(g, x, y, z, lit) { const { Q, poly, box } = iso(g, x, y + 2 * z, z); box(-29, -13, 0, 58, 26, 5, lit * .4); for (let i = 0; i < 3; i++) box(-24 + i * 14, -8, 5, 11, 16, 3.4, lit * (i === 1 ? 1 : .5)); poly([Q(20, -8, 5.2), Q(25, -8, 5.2), Q(25, -3, 5.2), Q(20, -3, 5.2)], css(BLUE, .25 + .75 * lit)); },
  /* the arm and the turn of the disk follow the clock of the race */
  hdd(g, x, y, z, lit, at, fast) {
    const { Q, box } = iso(g, x, y + 4 * z, z), [cx, cy] = Q(0, 0, 9.5), one = SEEK + TURN / 2, k = Math.floor(at / one), u = at / one - k, R = (n) => 11 + ((n * 7 + 3) % 5) * 3, r = fast ? 17 : lerp(R(k), R(k + 1), ease(clamp(u * one / SEEK))), turn = fast ? 0 : at / TURN * Math.PI * 2; box(-25, -25, 0, 50, 50, 8, lit * .25);
    g.fillStyle = 'rgba(118,138,160,.95)'; g.strokeStyle = 'rgba(200,216,232,.55)'; g.lineWidth = 1; g.beginPath(); g.ellipse(cx, cy, 30 * z, 15 * z, 0, 0, 7); g.fill(); g.stroke(); g.strokeStyle = 'rgba(40,56,74,.5)'; for (const q of [23, 17]) { g.beginPath(); g.ellipse(cx, cy, q * z, q * z / 2, 0, 0, 7); g.stroke(); }
    g.lineCap = 'round'; if (!fast) for (const [q, a, w] of [[0, .95, 2.6], [.5, .5, 1.6]]) { const t = turn + q * Math.PI * 2; g.strokeStyle = `rgba(16,26,37,${a})`; g.lineWidth = w * z; g.beginPath(); g.moveTo(cx + Math.cos(t) * 9 * z, cy + Math.sin(t) * 4.5 * z); g.lineTo(cx + Math.cos(t) * 28 * z, cy + Math.sin(t) * 14 * z); g.stroke(); } g.fillStyle = 'rgba(30,45,61,1)'; g.beginPath(); g.ellipse(cx, cy, 6 * z, 3 * z, 0, 0, 7); g.fill();
    const a = Q(21, -21, 11), t = -.1 + (r - 11) * .02, b = [cx + Math.cos(t) * r * z, cy + Math.sin(t) * r * z / 2 - z]; for (const [c, w] of [['rgba(6,11,17,.8)', 5.6], [css(YELLOW), 2.8]]) { g.strokeStyle = c; g.lineWidth = w * z; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); } g.fillStyle = css(YELLOW); g.beginPath(); g.arc(...a, 3.4 * z, 0, 7); g.fill();
  },
  glass(g, x, y, z, lit) { for (let i = 0; i < 4; i++) { g.strokeStyle = css(blend([92, 124, 158], BLUE, lit * .8), .95); g.lineWidth = 2.4 * z; g.beginPath(); g.ellipse(x, y + (9 - i * 6) * z, 25 * z, 12 * z, 0, 0, 7); g.stroke(); } g.beginPath(); g.moveTo(x - 25 * z, y + 9 * z); g.lineTo(x - 40 * z, y + 9 * z); g.stroke(); },
};
const KIND = { l1: 'cache', net: 'app', sea: 'edge', near: 'db' };
function device(p, id, x, y, z, lit, at, fast) {
  p.raw((g) => { g.fillStyle = 'rgba(4,8,13,.45)'; g.beginPath(); g.ellipse(x, y + 13 * z, 40 * z, 18 * z, 0, 0, 7); g.fill(); if (ICONS[id]) ICONS[id](g, x, y, z, lit, at, fast); else { const k = KIND[id], q = z * (k === 'cache' ? .92 : k === 'edge' ? .84 : .78); g.translate(x, y + (TALL[k] * .5 - 6) * q); g.scale(q, q); machine(g, k, 0, 0, { t: p.t, act: lit, pulse: lit * .8, off: 0, fill: 0, hot: 0 }); } });
}
/* the processor, seen from above: gold contacts, and a die that flickers while it computes */
function processor(p, x, y, w, h, wide) {
  p.raw((g) => {
    const f = g.createLinearGradient(x, 0, x + w, 0); f.addColorStop(0, '#1B2A39'); f.addColorStop(1, '#2C4257'); g.fillStyle = f; g.strokeStyle = 'rgba(150,176,204,.5)'; g.lineWidth = 1.2; g.beginPath(); g.roundRect(x, y, w, h, wide ? 8 : 3); g.fill(); g.stroke(); if (!wide) return;
    g.fillStyle = 'rgba(222,184,84,.6)'; for (let q = y + 11; q < y + h - 12; q += 9) g.fillRect(x + 3, q, 4, 5); const X = x + 12, W = w - 21, n = Math.max(3, Math.round((h - 16) / 13)), c = (h - 16) / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) { const k = .5 + .5 * Math.sin(p.t * (1.1 + ((i * 7 + j * 3) % 5) * .35) + i * 2.3 + j * 4); g.fillStyle = css(blend([28, 50, 74], BLUE, .06 + .34 * k * k)); g.fillRect(X + j * W / 2 + .8, y + 8 + i * c + .8, W / 2 - 1.6, c - 1.6); }
  });
}

/* ---------- the scene ---------- */
const andso = (l) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l.at(-1)}` : l[0]), Big = (t) => t[0].toUpperCase() + t.slice(1);
export default {
  id: 'latency-numbers', rule: 'One read takes a nanosecond, another one 145 million. What counts is where the data is.', made: 'Real numbers, stretched in time. A light shows how much of the wait is over',
  create({ ring, mini }) {
    const st = createStory(CHAPTERS, { ring }); let v = {}, after = 0, last = null, rows = [], hold = 0;
    const clock = () => st.x.clock + after;                                       // when a step is over, a race without a finish runs on
    const free = (x, dt) => { flow(x, dt); if (x.laps.all && x.on.every((id) => home(x, id)) && (hold += dt) > 2.6) { hold = 0; x.clock = 0; x.ring('add'); } };
    const begin = () => { hold = 0; const own = v.km ? { sea: { name: `${count(v.km)} km of glass`, short: `${count(v.km)} km`, ns: light(v.km), was: light(v.km), icon: 'glass', from: `Computed: light in glass, ${count(v.km)} km there and back. A real cable takes detours, so it needs more.` } } : null; st.open(fresh({ on: ORDER, own, laps: v.n > 1 ? { all: v.n } : {}, old: v.year === LIST ? 1 : 0, pace: st.x?.free ? st.x.pace : v.pace, goal: v.pace, free: 1 }), free); };
    if (mini) { const PACE = [2.2, 170, 9e4, 9e6]; let k = 0, t = 0; st.open(fresh({ on: ['l1', 'ram', 'ssd', 'hdd'], pace: 2.2, goal: 2.2 }), (x, dt) => { if ((t += dt) > 2.7) { t = 0; k = (k + 1) % PACE.length; x.goal = PACE[k]; if (!k) x.clock = 0; } flow(x, dt); }); }
    const total = (x, id) => ns(x, id) * (x.free ? v.n : 1), late = (x, id) => x.free && v.n > 1 && total(x, id) > BUDGET;

    const scene = {
      chapters: st.chapters, get rest() { return st.rest; }, close: 'Cache, memory, building, disk, ocean. Ask where the data is, and you know how long it takes.',
      follow(c, i, instant) { const more = last && last[0] === c && last[1] === i - 1 && st.rest && !instant ? after : 0, go = CHAPTERS[c].steps[i].go; last = [c, i]; st.follow(c, i, instant); after = hold = 0; if (more && go) st.x.clock = Math.min(st.x.clock + more, THINGS[go].ns * .6); },
      tick(dt) { st.tick(dt); if (!st.rest) after = 0; else if (st.x.loop) after += st.x.pace * dt; },
      facts() { const x = st.x; if (!x) return []; if (x.rel) return [['The next machine', `${faster('net').toFixed(1)} times faster`], ['The SSD', `${faster('ssd').toFixed(1)} times faster`]]; return [['Slower than life', x.pace > .95 * LIFE ? 'not at all' : `${slower(x.pace)} times`]]; },

      /* ---------- break it ---------- */
      lead: 'Turn time up until even the ocean is a blur. Press a lane to see where its number comes from.',
      knobs: [
        { kind: 'dial', id: 'pace', name: 'One second here is', value: 1e5, list: Array.from({ length: 19 }, (_, i) => +(10 ** (i / 2)).toPrecision(i % 2 ? 1 : 3)), show: fmt },
        { kind: 'dial', id: 'n', name: 'One after the other', value: 1, list: [1, 2, 5, 10, 100, 1e3, 1e4, 1e5, 1e6], show: count },
        { kind: 'pick', id: 'year', name: 'The numbers of', value: 'now', options: [['now', 'today'], [LIST, `${LIST}`]] },
        { kind: 'try', name: 'Watch a nanosecond', what: 'one second for each', set: { pace: 1, n: 1 } }, { kind: 'try', name: 'Real life', what: 'nothing is slowed down', set: { pace: LIFE, n: 1 } }, { kind: 'try', name: '100 queries in a loop', what: 'in real time, each one waits for the last', set: { pace: LIFE, n: 100 } },
      ],
      own: { label: 'Your own distance in km', value: '500', go: 'Send light', run(text) { const km = Math.round(+String(text).replace(/[,\s]|km/gi, '')); if (!(km > 0)) return 'Type a number of kilometres, like 500.'; if (km > 20038) return 'No two places on Earth are more than about 20,000 km apart.'; v.km = km; begin(); return undefined; } },
      free(x) { v = { ...x }; if (st.x) st.x.free = 0; begin(); }, set(x, id) { v = { ...x, km: v.km }; if (id === 'pace') st.x.goal = v.pace; else begin(); },
      press(id) { const x = st.x; if (!x.on.includes(id)) return undefined; const q = thing(x, id), old = v.year === LIST && !x.own?.[id]; return { name: `${q.name}: ${fmt(ns(x, id))}`, what: old ? `This is the number in the list of ${LIST}. Today: ${fmt(q.ns)}.` : q.from, acts: [] }; },
      spots: () => rows,
      tell() {
        const x = st.x, g = v.pace, name = (id) => ({ l1: 'L1', ram: 'memory', net: 'the next machine', ssd: 'the SSD', hdd: 'the disk', sea: v.km ? 'your distance' : 'the ocean' }[id]);
        if (v.n > 1) { const out = ORDER.filter((id) => late(x, id)), fit = ORDER.filter((id) => !late(x, id)), t = (id) => fmt(total(x, id)), be = (l) => (l.length > 1 ? 'are' : 'is'); /* a phone has room for 130 characters: name the shorter side */ return { text: `${count(v.n)} in a row: memory **${t('ram')}**, the SSD **${t('ssd')}**, ${name('sea')} **${t('sea')}**. ${!out.length ? 'All of it fits into the 200 ms of a quick page.' : out.length < fit.length ? `${Big(andso(out.map(name)))} ${be(out)} too late for a page.` : `Only ${andso(fit.map(name))} ${be(fit)} fast enough for a page.`}`, bad: out.length > 2, acts: [out.length ? ['Only one of each', (d) => d.put('n', 1)] : ['More of them', (d) => d.put('n', 1000)]] }; }
        const quick = ORDER.filter((id) => ns(x, id) / g < .12), rest = ORDER.filter((id) => !quick.includes(id)), t = (id) => (g === LIFE ? fmt(ns(x, id)) : human(ns(x, id) / g)), a = rest[0], b = rest.at(-1);
        return { text: `${g === LIFE ? 'This is real life. ' : ''}${quick.length ? `${Big(andso(quick.map(name)))} ${quick.length > 1 ? 'are' : 'is'} a blur. ` : ''}${a ? `${Big(name(a))} answers after **${t(a)}**${b !== a ? `, ${name(b)} after **${t(b)}**` : ''}.` : ''}`, acts: [['100 in a row', (d) => d.put('n', 100)], v.year === LIST ? ['The numbers of today', (d) => d.put('year', 'now')] : [`The numbers of ${LIST}`, (d) => d.put('year', LIST)]] };
      },
      meters() { const x = st.x; return [['ram', 'Memory'], ['net', 'Next machine'], ['ssd', 'SSD'], ['sea', v.km ? 'Your distance' : 'Ocean']].map(([id, n]) => [n, fmt(total(x, id)), late(x, id)]); },

      /* ---------- mission ---------- */
      mission: {
        name: 'Memory always wins', say: 'Memory is hundreds of times faster than any drive. So somebody puts the data into a cache.', tempt: '“A cache in memory beats reading from my own drive, wherever in the region it stands.”', goal: 'With a disk this is true. Find a drive and a place for the cache with which your own drive is faster.',
        knobs: [{ kind: 'dial', id: 'km', name: 'The cache stands', value: .1, list: FAR, show: (k) => WHERE[k] }, { kind: 'pick', id: 'own', name: 'Your own drive', value: 'hdd', options: [['hdd', 'a disk, 12 ms'], ['ssd', 'an SSD, 80 µs']] }],
        check(q) { const a = cacheAt(q.km), b = THINGS[q.own].ns, d = `your own ${q.own === 'ssd' ? 'SSD' : 'disk'}`; return a > b ? { ok: 'broken', said: `The cache ${WHERE[q.km]} answers after **${fmt(a)}**, ${d} after **${fmt(b)}**. The way costs more than the drive.` } : { ok: 'same', said: `The cache answers after **${fmt(a)}**, ${d} after **${fmt(b)}**. Here the idea holds.` }; },
        watch: (q) => `The cache stands ${WHERE[q.km]}. ${OWN[q.own]} starts at the same moment.`, hint: 'Two things have to change. Which drive is quick, and what does 1 ms of way mean to it?',
        why: `You pay for the way, not for the memory. Light in glass needs 1 ms for 100 km there and back. A cache may be about ${count(Math.round(reach('hdd') / 100) * 100)} km away and still beat a disk, but only about ${Math.round(reach('ssd'))} km to beat an SSD.`, breaks: { km: 100, own: 'ssd' },
      },
      stand(q) { after = 0; st.open(duel(q), () => {}); }, trial(q, instant) { after = 0; st.play(duel(q), { live: flow, until: (s) => s.on.every((id) => home(s, id)) }, instant); },
      draw,
    };

    /* ---------- the picture ---------- */
    function draw(p) {
      const x = st.x; if (!x) return; const { w, h, slim: S, mini: M } = p, W = !S && !M, ids = x.on, n = ids.length, s = small(p), at = clock(), top = M ? 3 : S ? 27 : 66, foot = M ? 3 : S ? 4 : 66, rh = Math.min((h - top - foot) / n, M ? 34 : S ? 90 : 185), y0 = top + (h - top - foot - rh * n) / 2;
      const z = M ? clamp(rh / 62, .34, .6) : S ? clamp(rh / 74, .4, .74) : clamp(rh / 78, .5, 1.9), num = W ? w - 176 : w - 5, dx = M ? w - 24 : S ? w - 83 - 49 * z : num - 13 - 49 * z, b = dx - (M ? 16 : 30 * z), a = M ? 24 : S ? 88 : 208, cw = M ? 9 : S ? 9 : 38, cx = a - (M ? 13 : S ? 13 : 46), G = { a, b, dx, cx, cw, rh, num, z, s, at, W, S, M, full: W ? clamp((rh - 70) / 80) : 0 }; rows = [];
      processor(p, cx, y0 + rh * .1, cw, rh * (n - .2), W); if (W) p.word('corew', cx + cw / 2, y0 + rh * .1 - 8, 'Core', { size: s, weight: 650, align: 'center', color: PAPER });
      const Y = (i) => { const c = p.at('row' + ids[i]); return c ? c.y : y0 + rh * (i + .5); };
      ids.forEach((id, i) => { const y = y0 + rh * (i + .5); p.disc('row' + id, a, y, 1, '', { a: 0, from: { y: y + (M ? 0 : 26) } }); (x.rel ? bars : lane)(p, x, id, Y(i), G); if (!M) rows.push({ id, label: `${thing(x, id).name}: where the number comes from`, x: 3, y: Y(i) - rh / 2 + 2, w: w - 6, h: rh - 4 }); });
      if (x.rel) { if (!M) p.word('relt', W ? a : 5, W ? 40 : 18, `Grey: the time of ${LIST}. Below it: today`, { size: W ? 18 : 14.5, weight: 650, color: PAPER }); } else if (W) { p.chip('pace', a, 8, 190, 47, 'One second here is', fmt(x.pace), { on: 1, size: 21 }); p.chip('clock', a + 202, 8, 190, 47, 'Passed in the computer', fmt(at), { size: 21 }); ruler(p, x, a, w, h, s); } else if (S) { p.word('pace', 5, 18, `1 second here is ${fmt(x.pace)}`, { size: 14.5, weight: 650, color: YELLOW }); p.word('clock', w - 5, 18, fmt(at), { size: 14.5, weight: 700, align: 'right', color: PAPER }); }
    }

    function lane(p, x, id, y, G) {
      const { a, b, dx, cx, cw, num, z, s, at, W, S, M, full } = G, q = thing(x, id), one = ns(x, id), lim = most(x, id), k = at / one, n = Math.min(lim, Math.floor(k + 1e-6)), over = n >= lim, u = over ? 0 : clamp(k - n), rate = x.pace / one, blur = over ? 0 : clamp(Math.log2(rate / 2.4) / 1.5), tooLate = late(x, id);
      const first = over && x.on.some((o) => most(x, o) < Infinity && o !== id) && x.on.every((o) => ns(x, o) >= one || most(x, o) === Infinity), col = tooLate ? CORAL : BLUE, back = u >= .5, th = M ? 3 : S ? 4 : lerp(5, 8, full), path = (t) => [t < .5 ? lerp(a, b, t * 2) : lerp(b, a, t * 2 - 1), y], tip = path(u)[0];
      p.raw((g) => {
        const line = (f, t, c, wd) => { g.strokeStyle = c; g.lineWidth = wd; g.beginPath(); g.moveTo(f, y); g.lineTo(t, y); g.stroke(); }; g.lineCap = 'round'; line(cx + cw, dx, 'rgba(4,9,14,.92)', th + 5); line(cx + cw, dx, over ? '#54491F' : '#22364A', th);
        /* the way out in full, then the way back from the far end */
        if (!over && u > 0) { const f = 1 - blur * .7; if (back) line(a, b, css(col, .2 * f), th); const o = back ? b : a, r = g.createLinearGradient(o, 0, tip + (o < tip ? .1 : -.1), 0); r.addColorStop(0, css(col, .22 * f)); r.addColorStop(1, css(col, .85 * f)); line(o, tip, r, th); }
        /* too fast for the eye: a glowing wire with a shimmer in it */
        if (blur) { const hi = css(blend(col, [255, 255, 255], .5), .75 * blur); g.globalCompositeOperation = 'lighter'; line(a, b, css(col, .16 * blur), th + 13); line(a, b, css(col, .55 * blur), th); g.setLineDash([26, 74]); g.lineDashOffset = -p.t * 520; line(a, b, hi, th * .7); g.lineDashOffset = p.t * 610 + 40; g.globalAlpha *= .66; line(a, b, hi, th * .7); }
      });
      const hot = over ? 1 : Math.max(blur, u < .05 && n ? 1 - u / .05 : 0), pin = M ? [5, 5] : S ? [7, 9] : [11, lerp(10, 16, full)]; p.raw((g) => { g.fillStyle = css(blend([92, 112, 134], YELLOW, hot)); g.beginPath(); g.roundRect(cx + cw - pin[0] / 2, y - pin[1] / 2, pin[0], pin[1], 2); g.fill(); });
      if (!over && blur < 1) p.comet(path, u, col, { r: (M ? 8 : S ? 11 : lerp(15, 21, full)) * (1 - blur * .6), tail: Math.min(.14, rate * .12 + .012), a: 1 - blur });
      device(p, q.icon || id, dx, y, z, Math.max(blur, clamp(1 - Math.abs(u - .5) * 14)), at, x.pace / TURN > 5); if (M) return;

      /* on the left what it is and how often it is back, on the right how long it takes, in the computer and here */
      const big = x.big === id, own = W ? 142 : 68, many = x.free && v.n > 1, tight = W && G.rh < 44; p.word('n' + id, W ? 14 : 4, y + (tight ? 5 : W ? -5 : -3), S ? q.short : q.name, { size: W ? lerp(15.5, 18, full) : 14, weight: 650, color: first ? YELLOW : PAPER, max: own });
      const often = n >= 1e6 ? `${(n / (n < 1e9 ? 1e6 : 1e9)).toFixed(1)}${S ? (n < 1e9 ? ' M' : ' bn') : n < 1e9 ? ' million' : ' billion'}` : count(n), told = lim === 1 ? (over ? 'back' : 'on its way') : lim < Infinity ? `${count(n)} of ${count(lim)}` : `${often} ${n === 1 ? 'time' : 'times'}`;
      if (!tight) p.word('c' + id, W ? 14 : 4, y + (W ? (big ? 23 : 16) + 3 * full : 13), S && lim > 999 && lim < Infinity ? count(n) : told, { size: W ? (big ? 24 : 16) : 14, weight: big || over ? 750 : 550, color: big || over ? YELLOW : SUB, max: own });
      p.word('v' + id, num, y + (tight ? 7 : W ? 3 * full - 2 : -3), fmt(total(x, id)), { size: W ? lerp(21, 29, full) : 15, weight: 750, align: W ? 'left' : 'right', color: tooLate ? CORAL : first ? YELLOW : PAPER });
      const here = one / x.pace, sub = x.size ? (id === 'l1' ? '48 KB' : 'many GB') + (W ? ' of room' : '') : many ? (W && !tight ? `${count(v.n)} × ${fmt(one)}` : tooLate ? 'too late' : 'in time') : q.sub ? q.sub : here < .07 ? 'a blur' : human(here) + (W && !tight ? ' here' : '');
      /* many lanes and little height: everything about a lane stands in one line */
      const hx = tight ? num + Math.max(80, p.text(fmt(total(x, id)), 21, 750) + 10) : num; p.word('h' + id, hx, y + (tight ? 6 : W ? 17 + 6 * full : 13), sub, { size: W ? lerp(s, 16, full) : 14, align: W ? 'left' : 'right', color: tooLate && many ? CORAL : SUB, max: tight ? num + 170 - hx : W ? 168 : 76 });
    }

    /* 2012 and today on one lane, both drawn to the same scale */
    function bars(p, x, id, y, G) {
      const { a, b, dx, cx, cw, num, z, W, S } = G, q = THINGS[id], share = q.ns / q.was, end = 1.18, X = (u) => lerp(a, b, u / end), then = Math.min(1, x.u), now = Math.min(share, x.u), here = x.u >= share, better = share < .7, d = S ? 6 : 9, th = S ? 4 : 6;
      p.raw((g) => { g.lineCap = 'round'; const line = (f, t, dy, c, wd) => { g.strokeStyle = c; g.lineWidth = wd; g.beginPath(); g.moveTo(f, y + dy); g.lineTo(Math.max(f + .1, t), y + dy); g.stroke(); }; for (const dy of [-d, d]) { line(cx + cw, b, dy, 'rgba(4,9,14,.92)', th + 4); line(cx + cw, b, dy, '#1A2A3A', th); } line(a, X(then), -d, 'rgba(125,137,148,.8)', th); line(a, X(now), d, css(here && better ? YELLOW : BLUE, .95), th); });
      if (then < 1) p.light(X(then), y - d, S ? 8 : 11, GREY); p.light(X(now), y + d, S ? 10 : 15, here && better ? YELLOW : BLUE, here ? .8 : 1); device(p, id, dx, y, z, 0, x.now * 2e6);
      p.word('n' + id, W ? 14 : 4, y - (W ? 5 : 3), S ? q.short : q.name, { size: W ? 15.5 : 14, weight: 650, color: here && better ? YELLOW : PAPER, max: W ? 142 : 68 }); p.word('c' + id, W ? 14 : 4, y + (W ? 15 : 13), here ? (better ? (W ? `${faster(id).toFixed(1)} times faster` : `${faster(id).toFixed(1)} times`) : 'the same') : ' ', { size: W ? 15.5 : 14, weight: 650, color: better ? YELLOW : SUB, max: W ? 142 : 68 });
      p.word('w' + id, num, y - (W ? 5 : 3), `${fmt(q.was)}${W ? ` in ${LIST}` : ''}`, { size: W ? 15.5 : 14, align: W ? 'left' : 'right', color: SUB }); p.word('v' + id, num, y + (W ? 17 : 14), `${fmt(q.ns)}${W ? ' now' : ''}`, { size: W ? 19 : 15, weight: 750, align: W ? 'left' : 'right', color: here && better ? YELLOW : PAPER });
    }

    /* every mark to the right is ten times slower. The yellow window is what an eye can follow */
    function ruler(p, x, a, w, h, s) {
      const y = h - 31, W = w - 30 - a, X = (n) => a + W * clamp(Math.log10(n) / 9, -.012, 1.012), lo = X(x.pace / 9), hi = Math.max(lo + 14, X(x.pace * 7));
      p.raw((g) => { g.strokeStyle = 'rgba(125,137,148,.5)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(a, y); g.lineTo(a + W, y); g.stroke(); for (let i = 0; i <= 9; i++) { g.beginPath(); g.moveTo(a + W * i / 9, y - (i % 3 ? 3 : 6)); g.lineTo(a + W * i / 9, y + (i % 3 ? 3 : 6)); g.stroke(); } g.fillStyle = css(YELLOW, .13); g.strokeStyle = css(YELLOW, .85); g.lineWidth = 1.6; g.beginPath(); g.roundRect(lo, y - 11, hi - lo, 22, 7); g.fill(); g.stroke(); });
      ['1 ns', '1 µs', '1 ms', '1 s'].forEach((t, i) => p.word('rt' + i, a + W * i / 3, y + 27, t, { size: s - 1, align: i === 3 ? 'right' : 'center' })); p.word('rn', 14, y - 1, 'What an eye can', { size: s, color: YELLOW, weight: 600 }); p.word('rn2', 14, y + 17, 'follow right now', { size: s, color: YELLOW, weight: 600 });
      const l = x.on.map((id) => ns(x, id)).sort((q, r) => q - r); l.forEach((n, i) => { p.disc('rd' + i, X(n), y, 4.5, '', { tint: [124, 188, 255], thick: 0 }); if (i && X(n) - X(l[i - 1]) > 44) p.word('rf' + i, (X(n) + X(l[i - 1])) / 2, y - 17, `× ${count(+(n / l[i - 1]).toPrecision(n / l[i - 1] < 100 ? 2 : 3))}`, { size: s, weight: 650, align: 'center', color: PAPER }); });
    }
    return scene;
  },
};
