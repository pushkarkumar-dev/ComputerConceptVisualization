/* A cache stampede: requests rain on a lid, the cached score of a match. When the copy is too old the lid opens, and the rain falls into the
   database. Every dot is one request of run/sims/stampede.js; where it goes is decided there. */
import { createFlow, provesFlow } from '../sims/flow.js';
import { Stampede, outcome, chance } from '../sims/stampede.js';
import { padlock, small } from '../kit.js';
import { clamp, lerp, ease, outBack, count, css, glow, blend, arc, PAPER, SUB, YELLOW, BLUE, CORAL, GREY, INK } from '../pen.js';

const COLS = 52, FALL = .6, RISE = .7, SCORES = ['2 : 1', '2 : 2', '3 : 2', '3 : 3', '4 : 3'], MATCH = { rate: 1000, work: .2, room: 50, ttl: 3 };
const secs = (s) => (s < .0995 ? `${Math.round(s * 1000)} ms` : s < 9.95 ? `${(Math.round(s * 10) / 10).toString()} s` : `${count(s)} s`), odds = (c) => (c < 1e-5 ? 'next to nothing' : `1 in ${count(1 / c)}`);

/* ---------- what the picture remembers about the run: where every dot lies, and when it came there ---------- */
function world(o = {}, more = {}) { return { sim: new Stampede({ ...MATCH, left: 1.2, ...o }), pace: .1, speed: .1, open: 0, up: [], pile: [], wait: [], holes: [], lead: 0, rise: -9, gone: -9, dead: null, peak: 0, live, ...more }; }
const low = (list, x, reach, high = () => 0) => { let best = -1, c = Math.min(COLS - 1, Math.floor(x * COLS)); for (let k = 0; k <= reach * 2; k++) { const i = c + (k % 2 ? 1 : -1) * Math.ceil(k / 2); if (i < 0 || i >= COLS) continue; if (best < 0 || (list[i]?.length || 0) + high(i) < (list[best]?.length || 0) + high(best)) best = i; } return best; };
const lay = (list, q, reach, high) => { const c = low(list, q.x, reach, high); (list[c] ||= []).push(q); q.c = c; };
const HEAR = {
  hit(x, r, old) { x.up.push({ x: r.x, t: x.t, k: old ? 'old' : 'hit' }); },
  won(x, r) { x.holes.push({ x: r.x, t: x.t, die: 1 }); x.ring('add'); },
  wait(x, r) { r.t = x.t; lay(x.wait, r, 2); },
  start(x, q) { q.t = x.t; const s = x.sim, few = !['none', 'each'].includes(s.o.cure), l = s.running.filter((r) => r.big && r !== q).map((r) => r.big); if ((few || s.running[0] === q) && l.length < 7) { q.big = [1, 2, 3, 4, 5, 6, 7].find((n) => !l.includes(n)); if (!x.lead) x.ring('step', .35); x.lead = 1; if (s.copy && !few) x.holes.push({ x: q.x, t: x.t }); if (s.o.cure === 'old' && s.copy) x.holes.push({ x: q.x, t: x.t }); } else { q.h = 99; lay(x.pile, q, 3, (c) => (x.lead && Math.abs(c - (COLS - 1) / 2) < 3 ? 4.4 : 0)); } },
  done(x, q) { x.first ??= x.sim.t; if (q.big) { x.rise = x.t; x.from = q.big; x.ring('hit'); } else { const l = x.pile[q.c] || [], i = l.indexOf(q); if (i >= 0) l.splice(i, 1); x.up.push({ c: q.c, h: Math.max(0, i), t: x.t, k: 'done' }); } if (!x.sim.running.some((r) => r.big)) x.lead = 0; },
  free(x, list) { list.forEach((r, i) => { const l = x.wait[r.c] || []; x.up.push({ x: r.x, c: r.c, h: Math.max(0, l.indexOf(r)), t: x.t + (i * 7 % 16) / 60, k: 'free' }); }); x.wait = []; },
  next(x, r) { const l = x.wait[r.c] || [], i = l.indexOf(r); if (i >= 0) l.splice(i, 1); x.ring('add'); },
  crash(x, q) { x.dead = { big: q.big || 1, t: x.t }; x.lead = 0; x.ring('no'); }, empty(x) { x.gone = x.t; x.ring('off'); },
};
function live(x, dt) {
  const s = x.sim, want = typeof x.speed === 'function' ? x.speed(x) : x.speed; x.pace *= (want / x.pace) ** (1 - Math.exp(-dt * (want < x.pace ? 14 : 5))); const had = s.fresh;
  if (x.stay && s.copy && s.left < x.stay) s.copy.until = s.t + x.stay; s.run(x.pace * dt, x.pace * FALL * 1.4);
  for (const [k, a, b] of s.log) HEAR[k](x, a, b); s.log.length = 0; if (had && !s.fresh && s.copy) { x.gone = x.t; x.ring('off'); }
  const shut = s.fresh || (s.copy && ['old', 'each'].includes(s.o.cure)) ? 0 : 1; x.open += (shut - x.open) * (1 - Math.exp(-dt * (shut ? 13 : 9)));
  const sit = 1 - Math.exp(-dt * 11); for (let c = 0; c < COLS; c++) { const l = x.pile[c]; if (l) for (let i = 0; i < l.length; i++) { const q = l[i], to = i + (x.lead && Math.abs(c - (COLS - 1) / 2) < 3 ? 4.4 : 0); q.h = q.h === 99 ? to : q.h + (to - q.h) * sit; } }
  x.up = x.up.filter((u) => x.t - u.t < RISE); x.holes = x.holes.filter((h) => x.t - h.t < 1.5); x.peak = Math.max(x.peak, s.running.length);
}
/* moments of the story */
const go = (v) => (x) => { x.speed = v; }, ends = (left, v) => (x) => { x.sim.copy.until = x.sim.t + left; x.stay = 0; x.speed = v; }, back = (n, wait = .7) => (x) => (x.sim.n || 0) >= n && x.t - x.rise > wait;
const about = (n) => { const d = 10 ** Math.floor(Math.log10(n)); return Math.round(n / d) * d; }, all = {}, rush = () => (all.rush ??= outcome({ ...MATCH, seed: 2 })), winners = (rate) => { let sum = 0; for (let seed = 1; seed <= 30; seed++) { const s = new Stampede({ ...MATCH, rate, cure: 'die', left: 2.3, seed }); while (s.t < 2.6 && !(s.n && !s.running.length)) s.run(.05); sum += s.queries; } return sum / 30; };

export const CHAPTERS = [
  { name: 'The lid opens', hook: 'A thousand requests a second want one score. What if the cache loses it for a moment?', start: () => world({ left: 1.25, seed: 3 }), steps: [
    { t: 'All from the cache', s: 'Every dot asks for the score of the same match. The cache has a copy, so the database can sleep.', do: [[0, go(.1)]], secs: 3.6, is: (x) => x.sim.hits > 200 && x.sim.queries === 0 },
    { t: 'Good for 3 seconds', s: 'A copy gets old, so it may be used for 3 seconds. The lights on the lid show how much is left.', do: [[0, go(.17)]], secs: 3.6, until: (x) => { x.stay = .28; return true; }, is: (x) => x.sim.fresh && x.sim.o.ttl === 3 },
    { t: 'Time is up', bad: 1, hold: 1, s: 'The copy is too old, so it is gone. The first request asks the database, and that takes 0.2 seconds.', do: [[0, ends(.1, (x) => (x.sim.fresh ? .07 : .012))]], secs: 2.2, until: (x) => x.sim.running.length >= 5, is: (x) => !x.sim.fresh && x.sim.running.length >= 4 && x.sim.running.length < 25 },
    { t: 'What follows it', key: 1, bad: 1, s: () => `About ${count(about(rush().peak))}. They share one database and slow each other down: the first answer takes 1 second, not 0.2.`, do: [[0, go((x) => (x.sim.n ? .02 : clamp(.03 + x.sim.running.length / 2200, .03, .4)))]], until: back(1, .7), is: (x) => Math.abs(x.sim.peak - 1000) < 150 && x.sim.queries === x.sim.peak && Math.abs(x.sim.took - 1) < .15,
      ask: { q: '1,000 requests a second, and one query takes 0.2 seconds. How many queries start before the score is back?', options: [{ t: 'One', no: 'nobody knows that the first one is on its way' }, { t: 'About 200', no: 'that is right only while the database stays as fast as it was' }, { t: 'About 1,000' }], right: () => { const n = rush().peak; return n < 20 ? 0 : n < 450 ? 1 : 2; } } },
    { t: 'Work for nothing', bad: 1, s: 'The score is back, but the others run on. The database works 3 more seconds on an answer it has given.', do: [[0, go(.55)]], until: (x) => x.sim.running.length < 12, is: (x) => Math.abs(x.sim.t - x.first - 3) < .35 },
  ] },
  { name: 'Only one may go', hook: 'What if the first one takes a lock, and the others stay outside?', start: () => world({ left: .3, cure: 'lock', seed: 6 }), steps: [
    { t: 'One takes the lock', hold: 1, s: 'Time is up again. Now the first one takes a lock, and only the one with the lock may ask the database.', do: [[0, ends(.12, .08)]], secs: 2.2, until: (x) => x.sim.waiting.length > 24, is: (x) => x.sim.running.length === 1 && x.sim.waiting.length > 20 },
    { t: 'The others wait', hold: 1, s: 'The others wait outside. With a single query, the database is as fast as ever.', do: [[0, go(.05)]], until: (x) => x.sim.waiting.length > 150, is: (x) => x.sim.running.length === 1 && x.sim.speed === 1 && x.sim.waiting.length > 150 },
    { t: 'All at once', key: 1, s: 'The score is back, and all 200 get it at the same moment. The database saw 1 query, not 1,000.', do: [[0, go(.05)], [1.6, go(.1)]], until: back(1, 1), is: (x) => x.sim.queries === 1 && Math.abs(x.sim.most - 200) < 35 },
    { t: 'The one inside dies', bad: 1, hold: 1, s: 'Next time, the server with the lock crashes in the middle of its work. The lock stays shut.', do: [[0, (x) => { x.sim.most = 0; ends(.1, .07)(x); }], [2.5, (x) => x.sim.crash()]], secs: 3.4, is: (x) => x.sim.lock && !x.sim.lock.q && !x.sim.running.length },
    { t: 'Everybody waits', key: 1, bad: 1, s: 'They wait until the lock opens by itself, here after 1 second. Without that limit they would wait for ever.', do: [[0, go((x) => (x.sim.running.length ? .085 : .3))]], until: back(2, .9), is: (x) => x.sim.n === 2 && x.sim.most > 1000,
      ask: { q: 'The server that holds the lock is dead. What do the waiting requests do?', options: [{ t: 'The next one takes over at once', no: 'nobody can see that it is dead, only that the lock is shut' }, { t: 'They all ask the database', no: 'the shut lock still stops them' }, { t: 'They wait until the lock runs out' }], right: () => { const s = new Stampede({ ...MATCH, cure: 'lock', left: .01, seed: 6 }); s.run(.08); s.crash(); const n = s.queries; s.run(.5); const early = s.queries - n; s.run(.6); return early > 20 ? 1 : early > 0 ? 0 : s.queries > n ? 2 : -1; } } },
  ] },
  { name: 'Give them the old one', hook: 'Nobody likes to wait. Is an old score better than no score?', start: () => world({ left: .3, cure: 'old', seed: 9 }), steps: [
    { t: 'Old, but there', s: 'Time is up, but the cache keeps the old copy. Everybody still gets it, and one request fetches a new one.', do: [[0, ends(.12, .06)]], secs: 3.4, hold: 1, until: (x) => x.sim.running.length === 1, is: (x) => !x.sim.fresh && x.sim.copy && x.sim.queries === 1 && !x.sim.most },
    { t: 'Nobody waits', key: 1, s: 'For 0.2 seconds, people saw 2 : 1 instead of 2 : 2. Nobody waited, and the database had one query.', do: [[0, go(.055)]], until: back(1, 1.3), is: (x) => x.sim.queries === 1 && x.sim.most === 0 && Math.abs(x.sim.took - .2) < 1e-6 },
    { t: 'The cache restarts', key: 1, bad: 1, s: 'About 200. The old copy is gone as well, so everybody waits for the one that fetches the score.', do: [[0, go(.06)], [.5, (x) => x.sim.empty()]], until: back(2, 1), is: (x) => Math.abs(x.sim.most - 200) < 40 && x.sim.queries === 2,
      ask: { q: 'The cache restarts and is empty. How many requests have to wait now?', options: [{ t: 'None, they get the old score', no: 'it was in the memory that is gone' }, { t: 'About 200' }, { t: 'All of them, for 3 seconds', no: 'one query of 0.2 seconds brings the score back' }], right: () => { const s = new Stampede({ ...MATCH, cure: 'old', left: -99, seed: 9 }); s.run(1); return s.most < 20 ? 0 : s.most < 600 ? 1 : 2; } } },
    { t: 'So do both', s: 'An old copy when there is one, a lock when there is none. The web server nginx has a setting for each.', do: [[0, (x) => { x.sim.most = 0; ends(.1, .07)(x); }]], until: back(3, .8), is: (x) => x.sim.n === 3 && x.sim.most === 0 },
  ] },
  { name: 'Throw a die', hook: 'Can a crowd avoid the rush without a lock, and without talking to each other?', start: () => world({ left: 1.95, cure: 'die', seed: 31 }), steps: [
    { t: 'Before the end', s: 'No lock this time. While the copy is still good, every request throws a die: shall I fetch a new one now?', do: [[0, go(.1)]], secs: 3.6, until: (x) => { x.stay = 1.5; return true; }, is: (x) => x.sim.fresh && x.sim.queries === 0 && x.sim.hits > 200 },
    { t: 'A win is rare', s: () => `With 1.5 seconds left, one in ${count(Math.round(1 / chance(1.5, .2) / 100) * 100)} wins. With half a second left it is one in ${count(1 / chance(.5, .2))}.`, do: [[0, (x) => { x.stay = 0; x.speed = .09; }]], secs: 2.6, until: (x) => { x.stay = 1.25; return true; }, is: (x) => x.sim.left < 1.6 && Math.round(1 / chance(1.5, .2)) === 1808 && Math.round(1 / chance(.5, .2)) === 12 },
    { t: 'Somebody wins', key: 1, s: 'Two win here, and they fetch the new score. The others still get the copy, and the lid never opens.', do: [[0, (x) => { x.stay = 0; x.speed = (y) => (y.sim.running.length ? .06 : .1); }]], until: back(1, 1), is: (x) => x.sim.n >= 1 && x.sim.queries === 2 && x.open < .02 && x.sim.most === 0 },
    { t: 'Ten times the crowd', key: 1, s: '2 or 3 again. With more requests the first win comes earlier, and so early a win is still rare.', do: [[0, (x) => { Object.assign(x, world({ left: 1.95, cure: 'die', seed: 6, rate: 10000 }, { speed: .085, pace: .085, t: x.t, at: x.at, score: 1 })); }]], until: back(1, 1), is: (x) => x.sim.n >= 1 && x.sim.queries >= 2 && x.sim.queries <= 3 && x.sim.o.rate === 10000,
      ask: { q: 'Now 10,000 requests a second come in, not 1,000. How many of them win the die?', options: [{ t: 'About 10 times as many', no: 'the first win ends the game, and it comes earlier' }, { t: '2 or 3 again' }, { t: 'Exactly one', no: 'while one fetches, another may win as well' }], right: () => { const n = winners(10000); return n > 10 ? 0 : n >= 1.8 && n < 3.6 ? 1 : 2; } } },
    { t: 'What it costs', s: 'It fetches a second or so too early, so a little more often. And a die gives no promise, only good odds.', do: [[0, go(.05)]], secs: 2.4, is: (x) => x.sim.left > 1 },
  ] },
];
export const story = provesFlow(CHAPTERS);

/* ---------- the scene ---------- */
export default {
  id: 'cache-stampede', rule: 'When a popular copy runs out, everybody runs to the database at once. Let one go, and keep the rest.', made: 'A simulation in slow motion. Every dot is one request',
  create({ ring, mini }) {
    const st = createFlow(CHAPTERS, { ring }); let v = {}, spot = null;
    /* Break it: fast while nothing happens, slow around the end of a copy, faster again when the crowd is big */
    const lead = (o) => (o.cure === 'die' ? o.work * (Math.log(Math.max(2, o.rate * o.work)) + 1.6) : 0), base = (o) => clamp(100 / o.rate, .012, .6), cruise = (x) => { const s = x.sim, o = s.o, b = base(o), rest = s.left - lead(o) - b * 1.1; return s.fresh && !s.running.length && rest > 0 && s.t > b ? Math.max(b, rest * 2.2 + b) : b * clamp(1 + s.running.length / 70 + (s.lock && !s.lock.q ? 5 : 0), 1, 9); };
    const free = (o) => { const w = { ...MATCH, ...o }, b = base(w); return world({ ...w, ttl: Math.max(3, lead(w) + 1.5 * b), left: lead(w) + b * 1.3, most: 6000, limit: Math.max(1, w.work * 5) }, { speed: cruise, pace: b }); }, begin = () => st.open(free({ rate: v.rate, work: v.work, cure: v.cure, seed: 3 }));
    if (mini) { let n = 0; const next = () => { const cure = ['none', 'lock'][n++ % 2]; return world({ rate: 250, work: .15, room: 13, left: .22, cure, seed: 4, limit: 1 }, { speed: (x) => (x.sim.running.length > 1 ? .16 : x.sim.lock ? .07 : .12), pace: .12, live(x, dt) { live(x, dt); if (x.sim.n && !x.sim.running.length && x.t - x.rise > 1.4) st.open(next()); } }); }; st.open(next()); }
    const NAME = { none: 'nothing', lock: 'a lock', old: 'the old copy', die: 'a die' };
    const scene = {
      chapters: st.chapters, follow: st.follow, tick: st.tick, get rest() { return st.rest; }, close: 'One request fetches the new copy. The others wait a moment, take the old one, or never notice.',
      facts: () => { const s = st.x.sim; return [['Queries running', count(s.running.length)], ['Requests waiting', count(s.waiting.length + s.running.filter((q) => !q.back).length)]]; },

      lead: 'Change the traffic, pick a cure, and let the copy run out.',
      knobs: [
        { kind: 'dial', id: 'rate', name: 'Requests', value: 1000, list: [10, 20, 50, 100, 200, 300, 500, 700, 1000, 1500, 2000, 5000], show: (n) => `${count(n)}/s` },
        { kind: 'dial', id: 'work', name: 'One query takes', value: .2, list: [.01, .02, .05, .1, .15, .2, .3, .5, 1], show: secs },
        { kind: 'pick', id: 'cure', name: 'When the copy is too old', value: 'none', options: [['none', 'everybody asks'], ['lock', 'one asks, the others wait'], ['old', 'one asks, the others get the old copy'], ['die', 'a die, before the end']] },
        { kind: 'do', id: 'empty', name: 'Restart the cache', what: 'it comes back empty' }, { kind: 'do', id: 'crash', name: 'Crash the one that fetches', what: 'its lock stays shut' },
      ],
      free(x) { v = { ...x }; begin(); }, set(x) { v = { ...x }; begin(); },
      press(id) {
        const x = st.x, s = x.sim; if (id === 'empty') { s.empty(); return undefined; }
        if (id === 'crash') { if (!s.crash()) { if (s.running.length && ['none', 'die'].includes(s.o.cure)) return undefined; if (s.copy) s.copy.until = s.t; x.doom = 1; } return undefined; }
        if (id === 'cache') return { name: 'The copy in the cache', what: s.fresh ? `It is good for another ${secs(s.left)}. Until then the database hears nothing.` : s.copy && s.o.cure === 'old' ? 'It is too old, but everybody still gets it.' : 'It is gone. Whoever comes now finds nothing.', acts: [['Let it run out now', () => { if (s.copy) s.copy.until = Math.min(s.copy.until, s.t); }], ['Restart the cache', () => s.empty()]] };
        return { name: 'The database', what: `${count(s.running.length)} ${s.running.length === 1 ? 'query runs' : 'queries run'} now. Up to ${s.o.room} run at full speed. With more, each gets its share.`, acts: [['Crash the one that fetches', () => scene.press('crash')]] };
      },
      tell() {
        const x = st.x, s = x.sim, n = s.running.length, o = s.o, w = s.waiting.length, cure = o.cure, to = (k, t) => [t, (d) => d.put('cure', k)], times = Math.round(n / o.room * 10) / 10;
        if (cure === 'none' || cure === 'die') {
          if (n >= o.most) return { text: `${count(n)} queries, and the first one is still not done. Every new one slows down the others, so the score never comes back.`, bad: 1, acts: [to('lock', 'Let only one ask'), to('old', 'Give them the old copy')] };
          if (n > o.room && !s.fresh) return { text: `${count(n)} queries look up the same score. The database has room for ${o.room}, so each one takes ${times < 1.95 ? times : Math.round(times)} times as long.`, bad: 1, acts: [to('lock', 'Let only one ask'), to('old', 'Give them the old copy')] };
          if (n > o.room) return { text: `The score is back after ${secs(s.took)}. ${count(n)} queries still look it up, for people who came too early.`, bad: 1, acts: [to('lock', 'Let only one ask'), to('die', 'Throw a die before the end')] };
        }
        if (cure === 'die') return s.n && s.fresh && !n ? { text: `${count(s.queries)} ${s.queries === 1 ? 'request' : 'requests'} won so far, in ${s.n > 1 ? `${s.n} rounds` : 'one round'}. The copy was new again before it ran out.`, acts: o.rate < 5000 ? [['Send 5,000 a second', (d) => d.put('rate', 5000)]] : [] } : s.fresh ? { text: `The copy is good for another ${secs(s.left)}. A request that comes now wins with a chance of ${odds(chance(s.left, s.took))}.` } : { text: 'The copy ran out before anybody won. With so few requests that does no harm.', acts: [['Send 1,000 a second', (d) => d.put('rate', 1000)]] };
        if (cure === 'none') return n ? { text: s.fresh ? `${count(x.peak)} queries at most. The score was back after ${secs(s.took)}, and the database had room for them.` : `The copy is gone. ${count(n)} ${n === 1 ? 'query runs' : 'queries run'} so far, and the database has room for ${o.room}.`, acts: s.fresh && o.rate < 1000 ? [['Send 1,000 a second', (d) => d.put('rate', 1000)]] : [] } : { text: s.fresh ? `The cache answers all ${count(o.rate)} a second. The copy is good for another ${secs(s.left)}.` : 'The copy is gone, and nobody has asked yet.' };
        if (s.lock && !s.lock.q) return { text: `The one with the lock is dead. ${count(w)} wait until the lock opens by itself, in ${secs(s.lock.until - s.t)}.`, bad: 1 };
        if (cure === 'lock') return n && !s.fresh ? { text: `One query runs, and ${count(w)} ${w === 1 ? 'request waits' : 'requests wait'} for its answer.`, acts: [['Crash it', () => scene.press('crash')]] } : { text: s.n ? `${count(s.most)} had to wait, for ${secs(s.longest)} at most. The database had ${s.queries === 1 ? 'one query' : `${count(s.queries)} queries, never two at once`}.` : `The copy is good for another ${secs(s.left)}.`, acts: s.n ? [to('old', 'Give them the old copy')] : [] };
        return n && s.copy ? { text: `The copy is too old, and everybody still gets it. One query fetches the new score, so nobody waits.`, acts: [['Restart the cache', () => scene.press('empty')]] } : n ? { text: `The cache is empty, so there is no old copy. ${count(w)} wait for the one that asks.`, bad: 1 } : { text: s.n ? `${s.most ? `${count(s.most)} had to wait, after a restart` : 'Nobody had to wait'}. The database had ${s.queries === 1 ? 'one query' : `${count(s.queries)} queries, never two at once`}.` : `The copy is good for another ${secs(s.left)}.`, acts: s.n ? [['Restart the cache', () => scene.press('empty')]] : [] };
      },
      meters() { const s = st.x.sim, n = s.running.length; return [['Queries running', count(n), n > s.o.room], ['Most so far', count(s.peak), s.peak > s.o.room], ['Waiting', count(s.waiting.length + s.running.filter((q) => !q.back).length)]]; },
      spots: () => spot || [],

      mission: {
        name: 'The old copy is enough', say: 'Somebody has a cure without a lock, and in the test it works.', tempt: 'When the copy is too old, give it out anyway, and let the request that got it fetch a new one in the background. **Nobody waits, so nobody notices.**',
        goal: 'Find the traffic that puts more queries on the database than the 50 it can run at full speed.',
        knobs: [{ kind: 'dial', id: 'rate', name: 'Requests', value: 20, list: [20, 50, 100, 200, 500, 1000, 2000], show: (n) => `${count(n)}/s` }, { kind: 'dial', id: 'work', name: 'One query takes', value: .1, list: [.02, .05, .1, .2, .3], show: secs }],
        check(q) { const r = outcome({ ...MATCH, ...q, cure: 'each', seed: 5, most: 6000 }, 6); return r.peak > 50 ? { ok: 'broken', said: `Nobody waited. But ${r.peak >= 6000 ? 'more than 6,000' : count(r.peak)} requests got the old copy before the new one was there, and each of them started a query.` } : { ok: 'same', said: `Only ${r.peak === 1 ? 'one query' : `${r.peak} queries`} at once. The database has room for 50, so the idea holds here.` }; },
        watch: (q) => `The copy runs out. ${count(q.rate)} a second come in, and one query takes ${secs(q.work)}. Everybody who gets the old copy also starts a query.`,
        hint: 'Count the requests that come in while the first query still runs. Each of them does the same.',
        why: 'The old copy protects the people, not the database. Somebody has to say: I am on it. With one lock or one mark, a single request fetches the new copy, and all the others take the old one.', breaks: { rate: 1000, work: .2 },
      },
      stand(q) { const w = { ...MATCH, ...q }, b = base(w); st.open(world({ ...w, cure: 'each', left: 2, seed: 5 }, { stay: 2, speed: b, pace: b })); },
      trial(q, instant) { const w = { ...MATCH, ...q }, b = base(w); st.play(world({ ...w, cure: 'each', left: b * 1.2, seed: 5, most: 6000 }, { speed: (x) => b * clamp(1 + x.sim.running.length / 60, 1, 9), pace: b }), { secs: 3, until: (x) => (x.sim.n > 0 && x.t - x.rise > .8) || x.t > 9, hold: 1 }, instant); },
      draw,
    };

    /* ---------- the picture ---------- */
    function draw(p) {
      const x = st.x; if (!x) return; if (x.doom && x.sim.crash()) x.doom = 0; const s = x.sim, { w, h, slim: S, mini: M } = p, n = s.running.length, half = M ? w * .37 : S ? Math.min(124, w * .345) : Math.min(248, w * .262), cx = M ? w / 2 : S ? w - half - 8 : w * .5, ry = half * .13, lid = M ? h * .34 : S ? h * .33 : h * .335, rim = M ? h * .5 : S ? h * .46 : h * .475, foot = h - (M ? 7 : S ? 9 : 22), cell = half * 1.9 / COLS, r = Math.max(M ? .95 : 1.35, cell * .39);
      const over = clamp((n - s.o.room) / (s.o.room * 5)), tint = blend(BLUE, CORAL, over), gate = x.open, cure = s.o.cure, keep = s.copy && !s.fresh && !gate, dice = cure === 'die', X = (u) => cx + (u - .5) * half * 1.9, colX = (c) => X((c + .5) / COLS), floor = (a) => foot - ry + ry * Math.sqrt(Math.max(0, 1 - ((a - cx) / half) ** 2)), pileY = (c, k) => floor(colX(c)) - r - 1.5 - k * cell;
      const tall = Math.max(1, ...Array.from(x.wait, (l) => l?.length || 0)), step = Math.min(cell, (lid - (M ? 8 : 16)) / tall), waitY = (k) => lid - (M ? 4 : 8) - (k + .5) * step, bigR = M ? 5.5 : S ? 11 : 17, bigAt = (b) => { const a = cx + (b % 2 ? (b - 1) / 2 : -b / 2) * bigR * 2.7; return [a, floor(a) - bigR - (M ? 2 : 5)]; }, share = clamp(s.left / s.o.ttl);

      /* the database: a glass drum */
      p.raw((g) => {
        const side = () => { g.beginPath(); g.moveTo(cx - half, rim); g.lineTo(cx - half, foot - ry); g.ellipse(cx, foot - ry, half, ry, 0, Math.PI, 0, true); g.lineTo(cx + half, rim); };
        g.fillStyle = 'rgba(4,8,13,.5)'; g.beginPath(); g.ellipse(cx, foot - ry + 5, half * 1.06, ry * 1.25, 0, 0, 7); g.fill(); const f = g.createLinearGradient(cx - half, 0, cx + half, 0), deep = blend([16, 27, 39], [66, 27, 24], over * .8), edge = blend([38, 57, 77], [112, 46, 38], over * .7); f.addColorStop(0, css(edge, .95)); f.addColorStop(.2, css(deep, .95)); f.addColorStop(.8, css(deep, .95)); f.addColorStop(1, css(edge, .95)); side(); g.closePath(); g.fillStyle = f; g.fill();
        g.fillStyle = css(blend([11, 19, 28], [48, 20, 18], over * .8)); g.beginPath(); g.ellipse(cx, rim, half, ry, 0, 0, 7); g.fill(); g.strokeStyle = css(blend([150, 176, 204], CORAL, over), .3); g.lineWidth = M ? .8 : 1.1; for (const k of [1 / 3, 2 / 3]) { g.beginPath(); g.ellipse(cx, lerp(rim, foot - ry, k), half, ry, 0, .06, Math.PI - .06); g.stroke(); }
      });
      /* the queries in it, every one a dot */
      p.raw((g) => {
        const rows = (foot - rim) / cell + 9; g.fillStyle = css(tint, .92); g.beginPath(); for (let c = 0; c < COLS; c++) { const l = x.pile[c]; if (!l) continue; for (const q of l) { const u = p.still ? 1 : clamp((x.t - q.t) / .34), to = pileY(c, Math.min(q.h, rows)), y = lerp(lid, to, u * (.55 + .45 * u)), a = lerp(X(q.x), colX(c), u); g.moveTo(a + r, y); g.arc(a, y, r, 0, 7); } } g.fill();
        for (const q of s.running) if (q.big) { const [a, b] = bigAt(q.big), u = p.still ? 1 : clamp((x.t - q.t) / .36), y = lerp(lid, b, u * (.55 + .45 * u)), X0 = lerp(X(q.x), a, u), done = clamp(1 - (q.ends - s.v) / s.o.work); g.globalCompositeOperation = 'lighter'; g.globalAlpha = .55; g.drawImage(glow(YELLOW), X0 - bigR * 2.3, y - bigR * 2.3, bigR * 4.6, bigR * 4.6); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; const z = lerp(r, bigR * .62, u); g.fillStyle = css(blend(YELLOW, [255, 255, 255], .25)); g.beginPath(); g.arc(X0, y, z, 0, 7); g.fill(); g.lineWidth = M ? 1.6 : 3; g.strokeStyle = 'rgba(8,14,21,.85)'; g.beginPath(); g.arc(X0, y, bigR, 0, 7); g.stroke(); g.strokeStyle = css(YELLOW); g.beginPath(); g.arc(X0, y, bigR, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * done); g.stroke(); }
        if (x.dead && x.t - x.dead.t < 6 && !n) { const [a, y] = bigAt(x.dead.big), z = bigR * .55; g.globalAlpha = 1; g.fillStyle = 'rgba(10,16,24,.9)'; g.beginPath(); g.arc(a, y, bigR, 0, 7); g.fill(); g.strokeStyle = css(CORAL); g.lineWidth = M ? 1.8 : 3.4; g.stroke(); g.beginPath(); g.moveTo(a - z, y - z); g.lineTo(a + z, y + z); g.moveTo(a + z, y - z); g.lineTo(a - z, y + z); g.stroke(); }
      });
      /* the front of the glass, and how many fit */
      p.raw((g) => { g.strokeStyle = css(blend([124, 170, 216], CORAL, over), .75); g.lineWidth = M ? 1 : 1.6; g.beginPath(); g.ellipse(cx, rim, half, ry, 0, 0, 7); g.moveTo(cx - half, rim); g.lineTo(cx - half, foot - ry); g.ellipse(cx, foot - ry, half, ry, 0, Math.PI, 0, true); g.lineTo(cx + half, rim); g.stroke(); });

      /* the lid: its lights are the time that is left */
      const N = M ? 7 : S ? 9 : 13, pitch = half * 2.02 / N;
      p.raw((g) => {
        for (let i = 0; i < N; i++) {
          const mid = lid, a0 = cx - half * 1.01 + (i + .5) * pitch, hole = x.holes.reduce((m, q) => (Math.abs(X(q.x) - a0) <= pitch / 2 ? Math.max(m, Math.sin(Math.PI * clamp((x.t - q.t + .12) / .62))) : m), 0), a = Math.max(hole, clamp(gate * 1.5 - Math.abs(i - (N - 1) / 2) / N * .7)) * 1.42, W = pitch * .92 * Math.cos(a) + 3 * Math.sin(a), H = lerp(M ? 4 : S ? 7 : 11, pitch * (M ? .5 : .62), Math.sin(a)), lit = clamp(share * N - i), on = !gate || s.fresh ? lit : 0, f = keep ? [92, 104, 116] : blend([44, 60, 78], [255, 198, 40], on * .92);
          g.fillStyle = css(f.map((q) => q * .45)); g.beginPath(); g.roundRect(a0 - W / 2, mid - H / 2 + (M ? 1.5 : 3), W, H, 2.5); g.fill(); g.fillStyle = css(f); g.beginPath(); g.roundRect(a0 - W / 2, mid - H / 2, W, H, 2.5); g.fill(); g.strokeStyle = css(keep ? [176, 187, 198] : blend([110, 130, 150], [255, 230, 150], on), .9); g.lineWidth = 1; if (keep) g.setLineDash([3, 3]); g.stroke(); g.setLineDash([]);
        }
        if (s.lock && gate > .3) { const c = s.lock.q ? YELLOW : CORAL; g.strokeStyle = css(c, .95); g.lineWidth = M ? 1.2 : 2; g.beginPath(); g.moveTo(cx - half, lid - (M ? 3 : 6)); g.lineTo(cx + half, lid - (M ? 3 : 6)); g.stroke(); }
      });
      if (s.lock && gate > .3) padlock(p, cx, (lid + rim) / 2 + (M ? 1 : 2), 1, { z: M ? .75 : S ? 1.05 : 1.7, color: s.lock.q ? YELLOW : CORAL });

      /* the rain, the ones that wait, and the answers on their way back up */
      p.raw((g) => {
        const lead = x.pace * FALL, tail = M ? 5 : S ? 9 : 15, fall = []; for (const q of s.soon) { const u = 1 - (q.at - s.t) / lead; if (u < 0) break; const heap = s.lock && gate > .5 ? (x.wait[low(x.wait, q.x, 2)]?.length || 0) : 0, y = lerp(-8, heap ? waitY(heap) : lid - 6, u * (.6 + .4 * u)); fall.push([X(q.x), y]); }
        g.strokeStyle = css(BLUE, .34); g.lineWidth = r * 1.1; g.beginPath(); for (const [a, y] of fall) { g.moveTo(a, y - tail); g.lineTo(a, y); } g.stroke(); g.fillStyle = css(BLUE); g.beginPath(); for (const [a, y] of fall) { g.moveTo(a + r, y); g.arc(a, y, r * 1.05, 0, 7); } g.fill();
        const dead = s.lock && !s.lock.q; g.fillStyle = css(dead ? blend(BLUE, CORAL, .75) : blend(BLUE, [255, 255, 255], .1)); g.beginPath(); for (let c = 0; c < COLS; c++) (x.wait[c] || []).forEach((q, k) => { const a = colX(c), y = waitY(k); g.moveTo(a + r, y); g.arc(a, y, r, 0, 7); }); g.fill();
        const far = (M ? 22 : S ? 40 : 84), groups = {}; for (const u of x.up) { const k = clamp((x.t - u.t) / RISE); if (x.t < u.t) continue; (groups[`${u.k}:${Math.floor(k * 6)}`] ||= []).push([u, k]); }
        for (const [key, l] of Object.entries(groups)) {
          const [kind, b] = key.split(':'), al = 1 - (+b + .5) / 6; g.globalAlpha = al * (kind === 'done' ? .8 : 1); g.fillStyle = css(kind === 'old' ? [170, 181, 192] : kind === 'done' ? tint : blend(BLUE, [255, 255, 255], .45)); g.beginPath();
          for (const [u, k] of l) { const o = 1 - (1 - k) ** 2, a = u.c === undefined ? X(u.x) : colX(u.c), y = kind === 'done' ? lerp(pileY(u.c, u.h), rim - 4, o) : kind === 'free' ? waitY(u.h) - far * o * 1.1 : lid - 8 - far * o; if (dice && kind === 'hit' && !M) { const z = r * 1.25, q = k * 5 + u.x * 9, cs = Math.cos(q) * z, sn = Math.sin(q) * z; g.moveTo(a + cs - sn, y + sn + cs); g.lineTo(a - cs - sn, y - sn + cs); g.lineTo(a - cs + sn, y - sn - cs); g.lineTo(a + cs + sn, y + sn - cs); g.closePath(); } else { g.moveTo(a + r, y); g.arc(a, y, r, 0, 7); } } g.fill();
        } g.globalAlpha = 1;
        /* the new copy goes up to the lid */
        const u = (x.t - x.rise) / .45; if (u >= 0 && u < 1) { const [a, b] = bigAt(x.from || 1), path = arc([a, b], [cx, lid], 0), [X1, Y1] = path(ease(u)), z = M ? 12 : S ? 20 : 34; g.globalCompositeOperation = 'lighter'; g.drawImage(glow(YELLOW), X1 - z, Y1 - z, z * 2, z * 2); g.globalCompositeOperation = 'source-over'; }
        if (u >= .5 && u < 2.2) { g.strokeStyle = css(YELLOW, .8 * (1 - (u - .5) / 1.7)); g.lineWidth = M ? 1.5 : 3; g.beginPath(); g.roundRect(cx - half * 1.03, lid - (M ? 5 : 10), half * 2.06, M ? 10 : 20, 6); g.stroke(); }
        for (const q of x.holes) if (q.die) { const k = (x.t - q.t) / 1.5, a = X(q.x), z = Math.max(.1, (M ? 6 : S ? 9 : 13) * outBack(Math.min(1, k * 6))), y = lid - (M ? 12 : S ? 20 : 30) - k * 10; g.globalAlpha = 1 - ease((k - .7) / .3); g.fillStyle = 'rgba(6,11,17,.8)'; g.beginPath(); g.roundRect(a - z - 2, y - z - 2, z * 2 + 4, z * 2 + 4, z * .45); g.fill(); g.fillStyle = css(YELLOW); g.beginPath(); g.roundRect(a - z, y - z, z * 2, z * 2, z * .4); g.fill(); g.fillStyle = css(INK); g.beginPath(); for (const i of [-1, 1]) for (const j of [-1, 0, 1]) { g.moveTo(a + i * z * .42 + z * .15, y + j * z * .55); g.arc(a + i * z * .42, y + j * z * .55, z * .15, 0, 7); } g.fill(); g.globalAlpha = 1; }
      });
      spot = [{ id: 'cache', label: 'The copy in the cache', x: cx - half, y: lid - 16, w: half * 2, h: 32 }, { id: 'db', label: 'The database', x: cx - half, y: rim, w: half * 2, h: foot - rim }];
      if (M) return;

      /* the words */
      const t = small(p), L = S ? 6 : 18, wide = S ? cx - half - 12 : cx - half - 40, R = cx + half + 30, hot = s.waiting.length, name = (k, y, a, b, col = SUB) => { p.word(k, L, y, a, { size: S ? 14 : 16, weight: 650, color: PAPER, max: wide }); if (b) p.word(k + 's', L, y + t * 1.32, b, { size: t, color: col, max: wide }); };
      name('in', S ? 18 : 34, S ? `${count(s.o.rate)}/s` : `${count(s.o.rate)} a second`, S ? 'ask for it' : 'want the score');
      const vy = lid - (S ? 12 : 22), has = s.copy ? SCORES[((x.score || 0) + s.copy.n) % SCORES.length] : ''; p.word('c', L, vy, 'Cache', { size: S ? 14 : 16, weight: 650, color: PAPER }); p.cell('copy', L, vy + (S ? 6 : 10), S ? 50 : 66, S ? 23 : 32, gate > .5 && !keep ? '' : has, { size: S ? 14 : 18, on: s.fresh ? 1 : 0, dim: 0, dash: !s.fresh, ghost: gate > .5, thick: S ? 2 : 4, warm: x.t - x.rise < .7 && x.t > .7 ? 1 : 0, r: 5 });
      const say = s.fresh ? (S ? secs(s.left) : `good for ${secs(s.left)}`) : keep ? 'old' : 'gone'; p.word('cs', L + (S ? 55 : 76), vy + (S ? 22 : 31), say, { size: t, color: s.fresh ? SUB : keep ? PAPER : CORAL, weight: s.fresh ? 500 : 650, max: wide - (S ? 55 : 72) });
      if (S) { name('d', rim + 26, 'Database', ''); p.num('n', L, rim + 53, n, { size: 24, color: over > .02 ? CORAL : PAPER }); p.word('nw', L, rim + 72, n === 1 ? 'query runs' : 'queries run', { size: t }); if (hot) p.word('ww', L, rim + 92, `${count(hot)} wait`, { size: t, weight: 650, color: s.lock && !s.lock.q ? CORAL : BLUE, max: wide }); else if (n) p.word('nt', L, rim + 92, `${secs(s.slow)} each`, { size: t, color: over > .02 ? CORAL : SUB, max: wide }); else if (dice && s.fresh) p.word('nt', L, rim + 92, odds(chance(s.left, s.took)), { size: t, color: YELLOW, max: wide }); return; }
      name('d', rim + 40, 'Database', `one query: ${secs(s.o.work)}`); { const y = floor(cx + half * .97) - r - 1.5 - (s.o.room / COLS) * cell; p.raw((g) => { g.strokeStyle = css(PAPER, .75); g.lineWidth = 1.5; g.setLineDash([5, 5]); g.beginPath(); g.ellipse(cx, foot - ry - r - 1.5 - (s.o.room / COLS) * cell, half, ry, 0, .02, Math.PI - .02); g.stroke(); g.setLineDash([]); }); p.word('fit', R - 14, Math.max(y + 5, rim + 112 + t * 1.2), `room for ${s.o.room}`, { size: t, max: w - R + 6 }); } p.num('n', R, rim + 62, n, { size: 46, color: over > .02 ? CORAL : PAPER, max: w - R - 8 }); p.word('nw', R, rim + 86, n === 1 ? 'query runs' : 'queries run', { size: t, color: PAPER }); p.word('nt', R, rim + 112, n ? `each takes ${secs(s.slow)}` : 'nothing to do', { size: t, color: over > .02 ? CORAL : SUB, max: w - R - 8 });
      const dead = s.lock && !s.lock.q; if (hot) { p.num('wn', R, lid - 34, hot, { size: 32, color: dead ? CORAL : BLUE }); p.word('ww', R, lid - 12, dead ? `wait, ${secs(Math.max(0, s.lock.until - s.t))} to go` : 'wait outside', { size: t, color: PAPER, max: w - R - 8 }); } else if (dice && s.fresh) { p.word('wn', R, lid - 34, odds(chance(s.left, s.took)), { size: 24, weight: 750, color: YELLOW, max: w - R - 8 }); p.word('ww', R, lid - 12, 'chance to win', { size: t, color: PAPER }); }
    }
    return scene;
  },
};
