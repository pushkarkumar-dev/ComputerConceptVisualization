/* Retries after a hiccup. Every client is a dot in a column of its own, and its height is the time until it calls again. So a crowd that
   comes back together is a line that jumps up and down, and a crowd that rolls dice is rain. The rules are in run/sims/backoff-crowd.js.
   The last chapter counts: three services in a row, and every one of them tries again. */
import { createStory, proves, played, unit, cable, air, badge, small } from '../kit.js';
import { clamp, lerp, ease, css, blend, glow, count, YELLOW, BLUE, CORAL, PAPER, SUB } from '../pen.js';
import { Crowd, after, SLOT } from '../sims/backoff-crowd.js';

/* ---------- the crowd in the picture: w is the time of somebody who watches, c.t the time of the clients ---------- */
function crowd(o = {}, { least = 1.25, wide = 6, before = 0 } = {}) {
  const c = new Crowd({ seed: 7, ...o }); let x = { c, w: 0, pace: 1, least, span: least, wide, view: wide, lo: 0, fx: [], hot: 0, lit: 0, rung: -9 }; if (before) { c.run(before); c.clear(); }
  c.onin = (q) => { leap(x, q); x.lit = 1; x.fx.push({ in: 1, i: q.i, u: 0 }); if (x.w - x.rung > .15) { x.rung = x.w; x.ring?.('step', .25 + .6 * q.i / c.n, 'soft'); } };
  c.onout = (q) => { leap(x, q); if (!x.hot && x.w - x.said > .3) { x.said = x.w; x.ring?.('no'); } x.hot = 1; x.fx.push({ in: 0, i: q.i, u: 0 }); }; x.said = -9; x.own = (to) => { x = to; }; return x;
}
/* a dot leaves the ground: how high it stood, when, and how long the way up takes */
const leap = (x, q, h = 0) => { q.h0 = h; q.w0 = x.w; q.rise = Math.min(.42, .32 * q.pause / Math.max(.05, x.pace)); }, left = (x, q) => (q.at - x.c.t) / x.span;
const height = (x, q) => { const u = clamp((x.w - (q.w0 ?? -9)) / (q.rise || .4)), f = left(x, q); return u >= 1 ? f : lerp(q.h0 || 0, f, 1 - (1 - u) ** 2.4); };
function crash(x) { const at = x.c.who.map((q) => (q.at < Infinity ? height(x, q) : 0)); x.lo = Math.min(2.6, x.c.t); x.c.hiccup(); x.c.who.forEach((q, i) => { leap(x, q, at[i]); q.rise = .5; q.at0 = q.pause; }); x.hot = 1; x.boom = x.w; x.ring?.('off'); return x; }
const flow = (x, dt) => {
  x.w += dt; x.c.run(dt * x.pace); let far = 0; for (const q of x.c.who) far = Math.max(far, q.at < Infinity ? q.at - x.c.t : q.state === 'in' ? q.pause : 0); const want = Math.max(x.least, far * 1.08); x.span += (want - x.span) * (1 - Math.exp(-dt * (want > x.span ? 7 : 2.4)));
  x.view += (Math.max(x.wide, x.c.t * 1.04) - x.view) * (1 - Math.exp(-dt * 6)); x.fx = x.fx.filter((f) => (f.u += dt / (f.in ? .55 : .34)) < 1); x.hot = Math.max(0, x.hot - dt * 1.6); x.lit *= Math.exp(-dt * 4);
};
const pace = (n) => [0, (x) => { x.pace = n; }], till = (t) => (x) => x.c.t >= t, everybody = (x) => !x.c.left;
/* numbers in a sentence come from the whole step, played without a picture */
const once = (f) => { let v; return () => (v ??= f()); }, told = (c, i) => once(() => { const s = createStory(CHAPTERS); s.follow(c, i, true); return s.x; }), rain = told(2, 2), storm = told(2, 3);
const plain = after({ grow: 1, die: 'none' }), twice = after({ grow: 2, die: 'none' }), near = (list, n) => list.reduce((b, v, i) => (Math.abs(v - n) < Math.abs(list[b] - n) ? i : b), 0), round = (n, to) => count(Math.round(n / to) * to);
const same400 = [1, 2, 3, 4, 5].reduce((s, seed) => s + after({ n: 400, grow: 1, seed }).calls / 5, 0);

/* ---------- three services in a row, and a database that is down ---------- */
const NODES = ['web', 'shop', 'orders', 'db'], chain = (o = {}) => ({ chain: 1, tries: 3, only: 0, budget: null, at: [0, 0, 0], hits: 0, clicks: 0, over: 0, stop: Infinity, held: null, hot: 0, again: [], ...o });
const fast = (x) => (x.budget === null ? Math.max(.02, .17 * .915 ** x.hits) : .26);
function click(x) { x.clicks++; attempt(x, 0, [0, 0, 0]); }
function attempt(x, l, at) { at[l]++; at.fill(0, l + 1); x.at = at; x.send(NODES[l], NODES[l + 1], '', { secs: fast(x), then: (x) => (l < 2 ? attempt(x, l + 1, at) : hit(x, at)) }); }
function hit(x, at) { x.hits++; x.hot = 1; x.again[x.hits - 1] = at[2] > 1 ? 1 : 0; if (x.budget !== null && at[2] === 1) x.budget += .1; if (x.hits % 3 === 1 || x.hits < 5) x.ring('no'); x.send('db', 'orders', '', { secs: fast(x), bad: 1, then: (x) => heard(x, 2, at) }); }
function heard(x, l, at) {
  if (x.hits >= x.stop) { x.held = [l, at]; return; } const may = at[l] < (x.only && l < 2 ? 1 : x.tries) && (x.budget === null || l < 2 || x.budget > .999); if (may) { if (x.budget !== null && l === 2) x.budget -= 1; attempt(x, l, at); return; }
  if (l) x.send(NODES[l], NODES[l - 1], '', { secs: fast(x), bad: 1, then: (x) => heard(x, l - 1, at) }); else x.over++;
}
const cool = (x, dt) => { x.hot = Math.max(0, x.hot - dt * 2.5); }, goes = (x) => { x.stop = Infinity; const h = x.held; x.held = null; heard(x, ...h); }, over = (n) => (x) => x.over >= n;
const known = {}, calls = (o, clicks = 1) => (known[JSON.stringify([o, clicks])] ??= played(chain(o), { do: Array.from({ length: clicks }, (_, i) => [i * .2, click]), live: cool, until: over(clicks) }).hits), become = (o) => (x) => { Object.assign(x, chain(o)); };

/* ---------- the story ---------- */
const CHAPTERS = [
  { name: 'All in the same moment', hook: 'A server restarts and is healthy again a second later. Why does it fall over once more?', live: flow, start: () => crowd({ grow: 1, die: 'none', think: 2, seed: 4 }, { before: 1.2, least: 1.25 }), steps: [
    { t: 'Room for everybody', s: '100 clients call now and then. The server takes 10 calls in a tenth of a second, and that is plenty.', do: [pace(1)], secs: 3.2, is: (x) => !x.c.refused && x.c.calls > 100 },
    { t: 'One hiccup', key: 1, bad: 1, s: 'The server restarts. All 100 lose their connection in the same moment, and each one waits a second.', do: [[.35, crash]], secs: .9, until: (x) => x.c.t < 1 && x.c.t >= .5, is: (x) => x.c.left === 100 && x.c.crowds()(x.c.who[0]) === 100 },
    { t: 'It is back', key: 1, bad: 1, s: 'Only 10. All 100 knock in the same tenth of a second, and a healthy server turns 90 of them away.', do: [pace(.8)], until: till(1.36), is: (x) => x.c.answered === 10 && x.c.refused === 90,
      ask: { q: 'The server is healthy again, and 100 clients try again. How many get in now?', options: [{ t: 'All 100', no: 'It has room for 10 at a time.' }, 'Only 10', { t: 'Nobody', no: 'The server works again.' }], right: () => near([100, 10, 0], plain.first) } },
    { t: 'Second after second', s: 'The 90 wait one second and come back together. Then 80 come, then 70.', do: [pace(1)], until: till(4.4), is: (x) => [2, 3, 4].every((t, k) => { const e = x.c.log.get(t * 10); return e.in + e.out === 90 - k * 10; }) },
    { t: 'Ten waves', key: 1, s: () => `After 10 waves everybody is in. The server heard ${plain.calls} calls to give ${plain.answered} answers.`, do: [pace(2)], until: (x) => everybody(x) && x.c.t > 10.6, is: (x) => x.c.calls === 550 && x.c.answered === 100 },
  ] },
  { name: 'Wait longer each time', hook: 'Double the pause after every no. That gives the server time to breathe. Does it help?', live: flow, start: () => { const x = crowd({ grow: 2, die: 'none', think: 1.6 }, { before: 2.2, least: 4.35, wide: 16 }); crash(x); return x; }, steps: [
    { t: 'Twice as long', s: 'The same hiccup. But now each client doubles its pause after every no: 1 second, then 2, then 4.', do: [pace(.5)], until: till(.9), is: (x) => x.c.grow === 2 && x.c.left === 100 && [1, 2, 3].map((k) => x.c.most(k)).join() === '1,2,4' },
    { t: 'The wave has moved', key: 1, bad: 1, s: 'All 90. They heard the no together, and they all wait equally long. The wave has moved, it has not broken.', do: [pace(1)], until: till(3.5), is: (x) => { const e = x.c.log.get(30); return e.in + e.out === 90; },
      ask: { q: 'At second 1, 90 will hear no. They all wait 2 seconds. How many knock together at second 3?', options: [{ t: 'About 45', no: 'Nothing splits them up.' }, 'All 90', { t: '10', no: 'That is how many get in.' }], right: () => { const e = twice.log.get(30); return near([45, 90, 10], e.in + e.out); } } },
    { t: 'Nothing, then everybody', s: 'Second 7: 80 knock. Second 15: 70 knock. In between, the server has nothing to do at all.', do: [pace(2.6)], until: till(16), is: (x) => [[70, 80], [150, 70]].every(([k, n]) => { const e = x.c.log.get(k); return e.in + e.out === n; }) && ![...x.c.log.keys()].some((k) => k > 71 && k < 149) },
    { t: 'What did it save?', key: 1, bad: 1, s: () => `The same ${twice.calls}: each wave still lets in only 10. With pauses of up to 20 seconds it takes ${Math.round(twice.last)} seconds now, not ${Math.round(plain.last)}.`, do: [pace(6), [1, (x) => { x.pace = 26; }]], until: (x) => everybody(x) && x.c.t > 134, is: (x) => x.c.calls === plain.calls && Math.round(x.c.last) === 131 && Math.round(plain.last) === 10,
      ask: { q: 'With the same pause every time it took 550 calls until all were in. How many now, with doubling?', options: [{ t: 'About 200', no: 'Each wave lets in 10, so it takes ten waves.' }, { t: 'About 350', no: 'Each wave lets in 10, so it takes ten waves.' }, 'The same 550'], right: () => near([200, 350, 550], twice.calls) } },
  ] },
  { name: 'Roll a die', hook: 'The server has room for everybody. They only have to stop coming together.', live: flow, start: () => crowd({ think: 1.6 }, { before: 1.2, least: 1.12, wide: 4 }), steps: [
    { t: 'Each its own moment', key: 1, s: 'The same hiccup. Now each client rolls a die: it comes back at any moment between 0 and 1 second.', do: [pace(1), [.7, (x) => { crash(x); x.pace = 0; }]], secs: 2, is: (x) => x.c.t === 0 && x.c.who.every((q) => q.pause >= 0 && q.pause <= 1) && Math.max(...x.c.who.map((q) => x.c.crowds()(q))) < 20 },
    { t: 'Rain, not a wave', key: 1, s: () => `${rain().c.first} of 100 get in on their first retry. The same server and the same second, but no moment is far too full.`, do: [pace(.36)], until: till(1.03), is: (x) => x.c.first === rain().c.first && x.c.first > 80 && x.c.peak < 20,
      ask: { q: 'The same 100 clients and the same server. How many get in on their first retry now?', options: [{ t: '10, as before', no: 'That was when all came at once.' }, { t: 'About 50', no: 'One second has room for 100.' }, 'More than 80'], right: () => near([10, 50, 88], rain().c.first) } },
    { t: 'The rest', s: () => `The other ${100 - rain().c.first} roll again, now between 0 and 2 seconds. After ${rain().c.last.toFixed(1)} seconds all are in, with ${rain().c.calls} calls instead of ${plain.calls}.`, do: [pace(.6)], until: (x) => everybody(x) && x.c.t > 2.6, is: (x) => x.c.calls === rain().c.calls && x.c.calls < 130 && x.c.last < 3 && Math.abs(x.c.calls - after({ seed: 7 }).calls) < 9 },
    { t: 'What doubling is for', key: 1, s: () => `400 clients do not fit into one second. Doubling widens the window until they do: ${count(storm().c.calls)} calls, not ${round(same400, 100)}.`, do: [[0, (x) => { const y = crowd({ n: 400, seed: 1 }, { least: 1.12, wide: 4 }); Object.assign(x, y, { ring: x.ring }); y.own(x); Object.assign(x, { lo: 0, pace: .9 }); crash(x); x.lo = 0; }], [1.4, (x) => { x.pace = 1.9; }]], until: (x) => everybody(x) && x.c.t > 10.2, is: (x) => x.c.calls === 900 && same400 > 1500 && same400 < 1650 },
  ] },
  { name: 'Retries multiply', hook: 'Three services in a row, and each one tries three times. What does the last machine see?', live: cool, start: () => chain({ stop: 3 }), steps: [
    { t: 'One click', s: 'One click goes through three services. The database is down, and the last service has made its 3 tries.', do: [[.2, click]], is: (x) => x.hits === 3 && !!x.held },
    { t: 'Count them', key: 1, bad: 1, s: () => `${calls({})} calls. Every try of one service starts 3 tries of the next one: 3 times 3 times 3.`, do: [[.1, goes]], until: over(1), is: (x) => x.hits === 27,
      ask: { q: 'The other two services also make 3 tries each. How many calls reach the database for one click?', options: [{ t: '9 calls', no: 'They do not add up, they multiply.' }, '27 calls', { t: '81 calls', no: 'That would be a fourth service.' }], right: () => near([9, 27, 81], calls({})) } },
    { t: 'One try more', bad: 1, s: () => `With 4 tries each it is ${calls({ tries: 4 })} calls for one click, on a database that is already down.`, do: [[0, become({ tries: 4 })], [.2, click]], until: over(1), is: (x) => x.hits === 64 },
    { t: 'Only one tries again', key: 1, s: 'Now only the service next to the database tries again. The others pass the no on: 3 calls.', do: [[0, become({ only: 1 })], [.3, click]], until: over(1), secs: 2, is: (x) => x.hits === 3 && x.over === 1 },
    { t: 'A budget', s: () => `And it gets a budget: one retry for every 10 calls. 10 clicks that fail are ${calls({ only: 1, budget: 0 }, 10)} calls now, not ${calls({ only: 1 }, 10)}.`, do: [[0, become({ only: 1, budget: 0 })], ...Array.from({ length: 10 }, (_, i) => [.3 + i * .24, click])], until: over(10), is: (x) => x.hits === 11 && calls({ only: 1 }, 10) === 30 },
  ] },
];
export const story = proves(CHAPTERS);

/* ---------- the scene ---------- */
const sec = (t) => (t >= 9.95 ? `${count(t)} s` : `${t.toFixed(1)} s`);
/* a rule for the pause, averaged over a few throws of the dice */
const mean = (o, seeds) => { let wait = 0, calls = 0; for (let seed = 1; seed <= seeds; seed++) { const c = after({ ...o, seed }); wait += c.wait / seeds; calls += c.calls / seeds; } return { wait, calls }; }, atOnce = (v) => ({ n: v.n, room: v.room, base: 20, grow: 1 }), rolls = (v) => (v.n > 300 ? 3 : 24);
/* the run of the mission. A few clients throw a few dice: take a run that is close to the average, so that picture and verdict say the same */
const stage = (q, seed = 7) => crowd({ ...atOnce(q), think: 14, seed }, { before: 9, least: 21, wide: 21 }), RUN = { do: [[.5, (x) => { crash(x); x.pace = 3.6; }]], live: flow, secs: 2, until: (x) => !x.c.think && everybody(x) }, seeds = {};
const seedOf = (q) => { if (q.n > 50) return 7; return (seeds[`${q.n}/${q.room}`] ??= [7, 1, 2, 3, 4, 5, 6, 8, 9, 10, 11, 12].map((s) => [s, Math.abs(played(stage(q, s), RUN).c.wait - 10)]).sort((a, b) => a[1] - b[1])[0][0]); };
export default {
  id: 'exponential-backoff-jitter', rule: 'A longer pause moves the wave. Only a random pause breaks it up.', made: 'A simulation in real time. Long pauses run faster',
  create({ ring, mini }) {
    const st = createStory(CHAPTERS, { ring }); let v = {}, seen = '', result = null, mode = 'follow', rival = null, spot = [];
    /* Break it: normal traffic, a hiccup, and the next one some time after everybody is in */
    const traffic = (v) => ({ ...v, think: Math.max(1.4, v.n / v.room * SLOT * 2.4) }), begin = (wait = 1) => { const x = crowd(traffic(v), { before: 3, least: 1.1, wide: 4 }); x.wait = wait; st.open(x, roll); };
    const roll = (x, dt) => {
      let far = 0; if (!x.c.think) for (const q of x.c.who) if (q.at < Infinity) far = Math.max(far, q.pause); x.pace = x.c.think ? 1 : lerp(x.pace, Math.max(1, far / 2), 1 - Math.exp(-dt * 5)); flow(x, dt);
      if (x.wait > 0) { if ((x.wait -= dt) <= 0) crash(x); } else if (!x.c.left && (x.done = (x.done || 0) + dt) > 2.6) begin(1.6);
    };
    const facts = (v) => { const k = JSON.stringify(v); if (k !== seen) { seen = k; result = after({ ...v, seed: 7 }); } return result; };
    if (mini) { const o = { n: 46, room: 5, seed: 3 }; let k = 0; const next = () => { const x = crowd({ ...o, seed: 3 + k, ...(k % 2 ? {} : { grow: 1, die: 'none' }) }, { least: 1.2, wide: 3 }); crash(x); x.lo = 0; st.open(x, (x, dt) => { flow(x, dt); if (x.c.t > (k % 2 ? 2.3 : 3.45)) { k++; next(); } }); }; next(); }

    const scene = {
      chapters: st.chapters, tick: st.tick, get rest() { return st.rest; }, close: 'Double the pause to make room, roll a die to fill it evenly, and try again at one level only.',
      follow(...a) { mode = 'follow'; st.follow(...a); },
      facts() { const x = st.x; if (x.chain) return [['Clicks', x.clicks], ['Calls on the database', x.hits]]; if (mode === 'mission') return [['Average wait', sec(x.c.wait)], ['With doubling', rival ? sec(rival.wait) : sec(0)]]; return [['Calls', count(x.c.calls)], ['Still waiting', x.c.think ? 0 : x.c.left]]; },

      lead: 'Choose what a client does after a no, then watch the next hiccup.',
      knobs: [
        { kind: 'dial', id: 'n', name: 'Clients', value: 100, list: [10, 20, 50, 100, 200, 400], show: count },
        { kind: 'dial', id: 'base', name: 'First pause', value: 1, list: [.1, .2, .5, 1, 2, 5], show: (s) => (s < 1 ? `${Math.round(s * 1000)} ms` : `${s} s`) },
        { kind: 'dial', id: 'room', name: 'Gets in, in 0.1 s', value: 10, list: [2, 5, 10, 20, 50], show: count },
        { kind: 'pick', id: 'die', name: 'The die', value: 'full', options: [['none', 'no die'], ['bit', 'plus or minus 10%'], ['full', '0 to the whole pause']] },
        { kind: 'pick', id: 'grow', name: 'After every no, the pause', value: 2, options: [[1, 'stays the same'], [2, 'doubles, up to 20 s']] },
        { kind: 'do', id: 'srv', name: 'Restart the server', what: 'every connection breaks at once' },
      ],
      free(x) { mode = 'break'; v = { ...x }; begin(.9); }, set(x) { v = { ...x }; begin(.35); },
      press() { const x = st.x; if (x.c.think) x.wait = .01; else { x.done = 0; crash(x); x.lo = 0; } return undefined; },
      tell() {
        const c = facts(v), sum = `**${count(c.calls)} calls** for ${count(v.n)} answers, the last one after ${sec(c.last)}`, full = [['Roll the whole die', (d) => d.put('die', 'full')]], fits = v.n <= v.room, bad = c.calls > v.n * 2;
        if (fits) return { text: `All ${v.n} fit into one tenth of a second. Nobody hears no, whatever the rule is.`, acts: [['Take 400 clients', (d) => d.put('n', 400)]] };
        if (v.die === 'none') return { bad: 1, text: v.grow === 1 ? `A wave in every pause, and each one is only ${v.room} smaller. ${sum}.` : `The waves move apart, but nobody leaves them. ${sum}.`, acts: full };
        if (v.die === 'bit') return { bad, text: `A small die makes the wave a little wider. The busiest moment still hears ${count(c.peak)}. ${sum}.`, acts: full };
        return { bad, text: bad ? `Rain, but too much of it: the first window is too short for ${count(v.n)}. ${sum}.` : `Rain. The busiest moment hears ${count(c.peak)}, and ${v.room} get in. ${sum}.`, acts: bad ? (v.grow === 1 ? [['Double the pause', (d) => d.put('grow', 2)]] : [['A longer first pause', (d) => d.put('base', Math.min(5, v.base * 5))]]) : [['Take the die away', (d) => d.put('die', 'none')]] };
      },
      meters() { const c = st.x.c; return [['Calls', count(c.calls)], ['Turned away', count(c.refused), !c.think && c.refused > c.n], ['Still waiting', c.think ? 0 : count(c.left)], ['Clock', c.think ? '0.0 s' : sec(c.t)]]; },
      spots: () => spot,

      mission: {
        name: 'The widest window at once', say: 'If a wide window saves the server, why start with a small one?', tempt: '"The wide window does all the work. So take it at once: a random moment within **20 seconds**, from the first retry on. No doubling, no counting."',
        goal: 'After a big storm this works well. Find a hiccup after which the clients wait at least **10 times longer** than with doubling.',
        knobs: [{ kind: 'dial', id: 'n', name: 'Clients that lose their connection', value: 1000, list: [1, 10, 30, 100, 200, 300, 500, 1000], show: count }, { kind: 'dial', id: 'room', name: 'Gets in, in 0.1 s', value: 10, list: [5, 10, 20, 50], show: count }],
        check(q) {
          const a = played(stage(q, seedOf(q)), RUN).c, b = mean({ n: q.n, room: q.room }, rolls(q)), k = a.wait / b.wait, who = q.n === 1 ? 'the one client waits' : `${count(q.n)} clients wait`;
          return k >= 10 ? { ok: 'broken', said: `On average ${who} **${a.wait.toFixed(0)} seconds**. With doubling it is ${b.wait.toFixed(1)} seconds, and the server had room all the time.` } : { ok: 'same', said: `On average ${who} ${a.wait.toFixed(0)} seconds, and ${b.wait.toFixed(1)} with doubling. That is ${k.toFixed(1)} times as long, but it needs ${count(a.calls)} calls and not ${count(b.calls)}.` };
        },
        watch: (q) => `${count(q.n)} ${q.n === 1 ? 'client picks a moment' : 'clients pick their moments'} within the next 20 seconds. Watch the server.`,
        hint: 'A bigger storm does not break it. Who loses most when the window is much too wide?',
        why: 'The window has to fit the crowd, and no client knows how big the crowd is. Doubling starts small and grows only after another no. So one lost packet costs half a second, and a storm still gets its wide window.', breaks: { n: 10 },
      },
      stand(q) { mode = 'mission'; rival = null; const x = stage(q, seedOf(q)); x.pace = 1.4; st.open(x, flow); },
      trial(q, instant) { mode = 'mission'; rival = mean({ n: q.n, room: q.room }, rolls(q)); st.play(stage(q, seedOf(q)), RUN, instant); },
      draw(p) { const x = st.x; if (!x) return; spot = []; if (x.chain) services(p, x); else sky(p, x); },
    };

    /* ---------- the crowd above, its history below ---------- */
    function sky(p, x) {
      const { w, h, slim: S, mini: M } = p, c = x.c, L = M ? 7 : S ? 42 : 74, R = M ? w - 47 : S ? w - 70 : w - 190, G = M ? h - 33 : S ? h - 88 : h - 152, top = M ? 8 : S ? 9 : 18, H = G - top, sx = M ? w - 23 : S ? w - 34 : w - 88, z = M ? .5 : S ? .66 : 1.3, s = small(p);
      const pitch = (R - L) / c.n, r = clamp(pitch * .46, M ? 1.7 : S ? 1.8 : 2, M ? 2.4 : 4.6), X = (i) => L + pitch * (i + .5), many = c.crowds(), quiet = !!c.think;
      /* how long until they call: a few lines in the sky */
      if (!M) { let last = -99; for (const t of [.5, 1, 2, 3, 4, 5, 10, 15, 20]) { const y = G - t / x.span * H; if (y < top + 4) break; if (t < 1 && G - y < (S ? 24 : 32)) continue; if (G - y < (S ? 17 : 21) || Math.abs(y - last) < (S ? 24 : 32)) continue; last = y; p.edge('sk' + t, L - 2, y, R, y, { a: .34, dim: .3, width: 1, dash: 1, stiff: 2600 }); p.word('st' + t, S ? 4 : 14, y + s * .35, `${S ? '' : 'in '}${t} s`, { size: s, stiff: 2600 }); } p.word('now', S ? 4 : 14, G + s * .35, 'now', { size: s, weight: 650, color: PAPER }); }
      /* the ground: who touches it calls. The way to the server runs along it */
      p.raw((g) => { g.lineCap = 'round'; const go = () => { g.beginPath(); g.moveTo(L - (M ? 0 : 4), G); g.lineTo(sx, G); g.stroke(); }; g.strokeStyle = 'rgba(5,10,15,.95)'; g.lineWidth = M ? 5 : 10; go(); g.strokeStyle = css(blend(blend([52, 74, 98], BLUE, x.lit * .75), CORAL, x.hot * .8)); g.lineWidth = M ? 2 : 4; go(); });
      const boom = clamp(1 - (x.w - (x.boom ?? -9)) / .9); unit(p, 'srv', 'app', sx, G - 1, { z, act: .3 + .6 * x.lit, pulse: x.lit, hot: x.hot * .9, off: boom > .25 ? 1 : 0, bad: x.hot > .35 ? 1 : 0, name: 'Server', sub: M ? '' : boom > .25 ? 'restarts' : S ? `${c.room} in 0.1 s` : `${c.room} calls in 0.1 s` });
      if (boom > 0) p.light(sx, G - 24 * z, (M ? 40 : 110) * (1.25 - boom), CORAL, boom * .8);
      if (mode !== 'mission' && !quiet && !M) p.raw((g) => { g.lineWidth = S ? 1.1 : 1.3; g.strokeStyle = css(SUB); const few = c.n <= 100, ring = few ? .5 : c.n <= 200 ? .4 : .26; for (const q of c.who) if (q.state === 'in') { const y = G - r - 1 - q.pause / x.span * H, a = clamp((x.w - (q.w0 ?? -9)) / .7); if (few) { g.globalAlpha = .13 * a; g.beginPath(); g.moveTo(X(q.i), G - 4); g.lineTo(X(q.i), y + r); g.stroke(); } g.globalAlpha = ring * a; g.beginPath(); g.arc(X(q.i), y, r, 0, 7); g.stroke(); } });
      p.raw((g) => {
        const quick = c.n > 260; for (const q of c.who) {
          if (q.at === Infinity) continue; const y = G - r - 1 - Math.max(0, height(x, q)) * H; if (y < -6) continue; const fresh = clamp(1 - (x.w - (q.w0 ?? -9)) / .5), full = (many(q) / c.room - 1) / 1.4, k = quiet ? 0 : clamp(full), col = blend(BLUE, CORAL, Math.max(k, q.noes > 1 || boom ? fresh * .9 : 0));
          if (!quick || fresh > .5) { const z = r * (3.6 + 2 * fresh); g.globalCompositeOperation = 'lighter'; g.globalAlpha = .4 + .4 * fresh; g.drawImage(glow(k > .5 || (fresh > .4 && (q.noes > 1 || boom)) ? CORAL : BLUE), X(q.i) - z, y - z, z * 2, z * 2); g.globalCompositeOperation = 'source-over'; } g.globalAlpha = 1; g.fillStyle = css(col); g.beginPath(); g.arc(X(q.i), y, r, 0, 7); g.fill();
        }
      });
      if (mode === 'mission' && !quiet) {
        p.raw((g) => { g.lineWidth = M ? 1 : 1.4; for (const q of c.who) if (q.state === 'in') { const y = G - q.at0 / x.span * H; g.globalAlpha = c.n > 200 ? .3 : .75; g.strokeStyle = css(SUB, .8); if (c.n <= 100) { g.globalAlpha = .16; g.beginPath(); g.moveTo(X(q.i), G); g.lineTo(X(q.i), y); g.stroke(); g.globalAlpha = .8; } g.beginPath(); g.arc(X(q.i), y, r, 0, 7); g.stroke(); } });
        if (st.rest && rival) [['mean', c.wait, CORAL, 'average wait'], ['meanb', rival.wait, YELLOW, 'with doubling']].forEach(([k, t, col, name]) => { const y = G - t / x.span * H; p.raw((g) => { g.strokeStyle = css(col); g.lineWidth = 2.2; g.beginPath(); g.moveTo(L, y); g.lineTo(R, y); g.stroke(); }); badge(p, `${name}: ${sec(t)}`, R - (S ? 62 : 84), y - (S ? 13 : 16), { back: col, size: Math.max(S ? 14 : 14.5, 13.1 / p.k) }); });
      }
      for (const f of x.fx) if (!f.in && (c.n < 300 || f.i % 3 === 0)) p.light(X(f.i), G, (M ? 7 : 12) * (1 - f.u * .5), CORAL, .6 * (1 - f.u));
      p.raw((g) => { const end = sx - 24 * z, k = M ? .55 : S ? .75 : 1; for (const f of x.fx) if (f.in) { const a = X(f.i), at = (u) => lerp(a, end, ease(clamp(u))), u = at(f.u), v = at(f.u - .16), q = g.createLinearGradient(v, 0, u + .01, 0); q.addColorStop(0, css(BLUE, 0)); q.addColorStop(1, css(BLUE, .85)); g.strokeStyle = q; g.lineWidth = 4 * k; g.beginPath(); g.moveTo(v, G); g.lineTo(u, G); g.stroke(); g.fillStyle = css([214, 234, 255]); g.beginPath(); g.arc(u, G, 4.2 * k, 0, 7); g.fill(); } });
      if (M) { history(p, x, 7, G + 9, R - 7, h - G - 13); return; }
      if (!quiet) { p.num('inn', sx, G + (S ? 66 : 105), c.answered, { size: S ? 19 : 34, align: 'center', color: BLUE, stiff: 900 }); p.word('innw', sx, G + (S ? 82 : 126), S ? `of ${count(c.n)} in` : `of ${count(c.n)} are in`, { size: s, align: 'center', color: PAPER }); }
      history(p, x, S ? 6 : 16, G + (S ? 31 : 50), R - (S ? 6 : 16), h - G - (S ? 50 : 76)); if (mode === 'break') spot = [{ id: 'srv', label: 'The server: restart it', x: sx - 40 * z, y: G - 74 * z, w: 80 * z, h: 92 * z }].map((q) => ({ ...q, x: clamp(q.x, 0, w - q.w), y: Math.max(0, q.y) }));
    }
    /* calls in each tenth of a second, from before the hiccup until now */
    function history(p, x, a, y, wide, high) {
      const c = x.c, { slim: S, mini: M } = p, lo = c.think ? c.t - x.view : -x.lo, hi = c.think ? c.t : x.view, X = (t) => a + wide * (t - lo) / (hi - lo), most = Math.max(c.n * (c.n <= c.room ? 1.6 : 1), c.room * 1.3), Y = (n) => y + high - high * clamp(n / most), bw = Math.max(M ? 2 : 2.4, wide * SLOT / (hi - lo) - 1), s = small(p), names = M ? [] : [...c.log].filter(([, e]) => e.out && e.in + e.out > Math.max(c.room * 1.9, c.n * .18)).map(([k, e]) => [k, X(k * SLOT) + bw / 2, e.in + e.out]);
      p.raw((g) => {
        g.fillStyle = 'rgba(8,14,21,.55)'; g.strokeStyle = 'rgba(125,137,148,.3)'; g.lineWidth = 1; g.beginPath(); g.roundRect(a, y, wide, high, M ? 3 : 6); g.fill(); g.stroke(); g.save(); g.beginPath(); g.rect(a, y - 2, wide, high + 2); g.clip();
        for (const [k, e] of c.log) { const u = X(k * SLOT); if (u + bw < a) continue; const all = e.in + e.out; g.fillStyle = css(CORAL); if (e.out) g.fillRect(u, Y(all), bw, Y(e.in) - Y(all)); g.fillStyle = css(BLUE); g.fillRect(u, Y(e.in), bw, y + high - Y(e.in)); }
        g.restore(); g.setLineDash([6, 5]); g.strokeStyle = css(PAPER, .75); g.lineWidth = 1.2; g.beginPath(); g.moveTo(a, Y(c.room)); g.lineTo(a + wide, Y(c.room)); g.stroke(); g.setLineDash([]); if (!c.think) { g.strokeStyle = css(YELLOW, .9); g.lineWidth = M ? 1.2 : 2; g.beginPath(); g.moveTo(X(c.t), y); g.lineTo(X(c.t), y + high); g.stroke(); if (x.lo) { g.strokeStyle = css(CORAL, .9); g.beginPath(); g.moveTo(X(0), y); g.lineTo(X(0), y + high); g.stroke(); } }
      });
      if (M) return; p.word('hist', a, y - (S ? 6 : 10), S ? 'Calls in each 0.1 s' : 'Calls in each tenth of a second', { size: s, weight: 650, color: PAPER }); if (!S) p.word('lim', a + wide, y - 10, `dashed: the ${c.room} that get in`, { size: s, align: 'right' });
      let edge = -99; for (const [k, u, all] of names) { const t = String(all), q = p.text(t, s, 700) / 2; if (u - q < edge + 5 || u + q > a + wide) continue; edge = u + q; p.word('w' + k, u + bw / 2 + 4, clamp(Y(all) + s, y + s, y + high - 4), t, { size: s, weight: 700, color: PAPER, stiff: 2600 }); edge += q + 4; }
      if (c.think) return; const step = [.5, 1, 2, 5, 10, 20, 50].find((d) => X(d) - X(0) > (S ? 44 : 62)) || 100; for (let t = 0; t <= hi; t += step) { const u = X(t); if (u > a + wide - 14) break; p.word('ax' + t, t ? u : Math.max(a, u - (x.lo ? 22 : 0)), y + high + s + (S ? 1 : 3), t ? `${t} s` : x.lo ? 'restart' : '0', { size: s, align: t ? 'center' : 'left', color: t || !x.lo ? SUB : CORAL, stiff: 2600 }); }
    }

    /* ---------- one click, three services, a database that is down ---------- */
    function services(p, x) {
      const { w, h, slim: S } = p, y = S ? 62 : 118, z = S ? .62 : 1.15, at = { you: [w * (S ? .07 : .075), y], web: [w * (S ? .27 : .27), y], shop: [w * (S ? .48 : .465), y], orders: [w * (S ? .69 : .66), y], db: [w * (S ? .905 : .885), y] }, s = small(p), T = x.tries, NAMES = { web: 'Website', shop: 'Shop', orders: 'Orders' };
      ['you', ...NODES].slice(0, 4).forEach((n, i) => cable(p, 'c' + n, [at[n][0] + 20 * z, y - 8 * z], [at[NODES[i]][0] - 20 * z, y - 8 * z], { warm: x.air.some((f) => f.to === NODES[i] || f.from === NODES[i]) ? .6 : 0 }));
      unit(p, 'you', 'people', at.you[0], y, { z: z * .78, name: S ? 'You' : x.clicks > 1 ? `${x.clicks} clicks` : 'One click', pulse: x.at[0] ? .4 : 0 }); NODES.slice(0, 3).forEach((n) => unit(p, n, 'app', at[n][0], y, { z, name: NAMES[n], act: .7, on: x.air.some((f) => f.from === n || f.to === n) ? .8 : 0 })); unit(p, 'db', 'db', at.db[0], y, { z, name: 'Database', sub: 'down', off: x.hot > .5 ? 0 : 1, hot: 1, bad: 1 });
      /* which try is this? */
      NODES.slice(0, 3).forEach((n, l) => { const m = x.only && l < 2 ? 1 : T, d = S ? 14 : 25, r = S ? 5.4 : 10; for (let k = 0; k < m; k++) p.disc(`t${n}${k}`, at[n][0] + (k - (m - 1) / 2) * d, y + (S ? 47 : 78), r, S ? '' : k + 1, { size: 13, weight: 750, thick: S ? 1 : 3, stiff: 900, warm: k === x.at[l] - 1 && !x.over ? 1 : 0, bad: k < x.at[l] - (x.over ? 0 : 1) ? .85 : 0, dim: k >= x.at[l] ? .5 : 0 }); });
      air(p, x, Object.fromEntries(Object.entries(at).map(([k, [a, b]]) => [k, [a, b - 8 * z]])), { bend: S ? 6 : 11 });
      /* every call that reached the database, in groups: the tries of the last service in a row, the ones of the middle service under each other */
      const top = S ? 146 : 262, end = h - (S ? 8 : 18), bw = x.budget !== null ? 10 : T, bh = x.budget !== null ? 3 : x.only ? 1 : T, groups = x.budget !== null || x.only ? 1 : T, room = S ? w - 108 : w * .66, gap = S ? 11 : 30, d = Math.min((end - top) / bh, (room - gap * (groups - 1)) / (groups * bw), S ? 24 : 40), all = groups * bw * d + (groups - 1) * gap, x0 = S ? 8 : 66 + (room - 40 - all) / 2, y0 = top + (end - top - bh * d) / 2, r = d * .38, firsts = x.again.reduce((l, a, i) => { l.push(a ? null : (l.n = (l.n || 0) + 1) - 1); return l; }, []);
      const place = (i) => { if (x.budget !== null) { const col = firsts[i] ?? Math.max(...firsts.slice(0, i).filter((q) => q !== null)); return [x0 + (col + .5) * d, y0 + (firsts[i] === null ? 1.5 : .5) * d]; } const g = Math.floor(i / (T * T)), k = i % (T * T); return [x0 + g * (T * d + gap) + (k % T + .5) * d, y0 + (Math.floor(k / T) + .5) * d]; };
      for (let i = 0; i < groups * bw * bh; i++) { const g = Math.floor(i / (bw * bh)), k = i % (bw * bh), u = x0 + g * (bw * d + gap) + (k % bw + .5) * d, q = y0 + (Math.floor(k / bw) + .5) * d; p.raw((c) => { c.strokeStyle = 'rgba(125,137,148,.42)'; c.lineWidth = 1.2; c.setLineDash([3, 3]); c.beginPath(); c.arc(u, q, r, 0, 7); c.stroke(); c.setLineDash([]); }); }
      for (let i = 0; i < x.hits; i++) { const [u, q] = place(i), yes = x.budget !== null; p.disc('h' + i, u, q, r, '', { bad: yes && !x.again[i] ? 0 : yes ? 0 : 1, warm: yes && x.again[i] ? 1 : 0, tint: yes && !x.again[i] ? [58, 104, 150] : undefined, thick: S ? 1 : 3, stiff: 170, from: { x: at.db[0], y: y - 10, quick: 1 } }); }
      if (x.budget !== null && !S) { p.word('l1', x0 - 12, y0 + d * .5 + 5, 'calls', { size: s, align: 'right', color: PAPER }); p.word('l2', x0 - 12, y0 + d * 1.5 + 5, 'retries', { size: s, align: 'right', color: YELLOW }); }
      p.num('hits', S ? w - 50 : at.db[0], (top + end) / 2 + (S ? 4 : 12), x.hits, { size: S ? 38 : 72, align: 'center', color: PAPER, stiff: 1600 }); p.word('hitw', S ? w - 50 : at.db[0], (top + end) / 2 + (S ? 24 : 42), S ? 'calls on it' : 'calls on the database', { size: s, align: 'center', color: PAPER });
    }
    return scene;
  },
};
