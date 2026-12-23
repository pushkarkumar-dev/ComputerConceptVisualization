/* Eventual consistency: a field of copies without a leader. A change lights up one of them and spreads like a rumor, two changes meet and one
   of them goes out, and some copies never hear of it until somebody compares. Everything that spreads is decided by run/sims/rumor.js. */
import { createStory, played, proves, badge, plot, crack, small } from '../kit.js';
import { clamp, ease, css, blend, arc, dice, INK, PAPER, SUB, YELLOW, BLUE, TEAL, VIOLET, CORAL } from '../pen.js';
import { Rumor } from '../sims/rumor.js';

const CALM = [36, 55, 75], pct = (v) => `${v > 0 && v < 1 ? Math.max(1, Math.min(99, Math.round(v * 100))) : Math.round(v * 100)}%`, sec = (v) => v.toFixed(1), brief = (t) => t.replace(/ [ap]m$/, '');

/* ---------- people: they walk to a copy and come back with an answer ---------- */
const trip = (x, who, to, o) => { x.trips.push({ who, to, u: 0, back: 0, ...o }); };
const change = (x, who, to, text, then) => { x.cards.push({ who, t: text, state: '' }); trip(x, who, to, { label: text, tint: YELLOW, there: (m) => { const v = x.sim.write(to, text, who); m.v = v.id; m.label = 'saved'; const c = x.cards.find((q) => q.who === who); if (c) c.v = v.id; x.ring('step', .7, 'bright'); then?.(x.sim, v); }, home: () => { const c = x.cards.find((q) => q.who === who); if (c) c.state = 'saved'; } }); };
const ask = (x, to) => trip(x, 'You', to, { label: 'when?', tint: BLUE, there: (m) => { m.got = x.sim.text(to).join(' or '); m.ids = [...x.sim.copies[to].has]; m.label = m.got; m.tint = m.ids.includes(x.sim.newest) ? YELLOW : [150, 168, 186]; }, home: (m) => { x.reads.push({ text: m.got, ids: m.ids }); x.ring('step', .5); } });
function live(x, dt) {
  const s = x.sim; for (let d = dt * (x.pace ?? 1); d > 1e-9; d -= 1 / 30) s.step(Math.min(d, 1 / 30));
  for (const m of [...x.trips]) { m.u += dt / .55; if (m.u < 1) continue; if (!m.back) { m.there(m); m.back = 1; m.u = 0; } else { x.trips.splice(x.trips.indexOf(m), 1); m.home?.(m); } }
  for (; x.heard < s.events.length; x.heard++) { const e = s.events[x.heard]; if (e.kind === 'hear' && x.now - (x.rang ?? -1) > .14) { x.rang = x.now; x.ring('step', .2 + .7 * s.know() / s.n, 'soft'); } if (e.kind === 'cut') x.ring('no'); if (e.kind === 'heal') x.ring('add'); }
}
const fresh = (o, more = {}) => ({ sim: new Rumor(o), trips: [], cards: [], reads: [], heard: 0, ...more });
const once = (name, when, f) => (x, dt) => { live(x, dt); if (!x[name] && when(x.sim, x)) { x[name] = 1; f(x, x.sim); } };
/* nobody tells anybody until the next step */
const hush = (s) => s.copies.forEach((c) => { if (c.hot) c.next = Infinity; }), talk = (s) => s.copies.forEach((c) => { if (c.next === Infinity && c.hot) c.next = s.t + .1; });
const ends = new Map(), after = (c, i) => { const k = c * 10 + i; if (!ends.has(k)) { const y = createStory(CHAPTERS); y.follow(c, i, true); ends.set(k, y.x); } return ends.get(k); };
const took = (x, v = 1) => x.sim.t - x.sim.all[v].at, say = (s, text) => s.copies.filter((c) => c.has.length === 1 && s.all[c.has[0]].text === text).length;
/* how many knew it after 2, 3 and 4 seconds */
const steps = (x) => [2, 3, 4].map((t) => x.sim.curve.filter(([q]) => q - x.sim.all[1].at <= t).at(-1)[1].find(([v]) => v === 1)?.[1] ?? 0);
const two = (x, then) => { change(x, 'Ana', 17, '9 pm', then); };

const CHAPTERS = [
  { name: 'It spreads by itself', hook: 'A copy takes a change and asks nobody. How do the other 23 hear about it?', start: () => fresh({ seed: 37 }), live, steps: [
    { t: '24 copies of one line', s: '24 copies store when a concert starts. Each of them answers readers on its own.', do: [[.2, (x) => ask(x, 4)], [.8, (x) => ask(x, 19)], [1.4, (x) => ask(x, 11)]], until: (x) => x.reads.length === 3, is: (x) => x.sim.n === 24 && x.sim.agree && x.reads.every((r) => r.text === '8 pm') },
    { t: 'Ana changes it', s: 'The concert moves to 9 pm. One copy takes the change and says saved, without asking the others.', do: [[.3, (x) => { x.reads = []; change(x, 'Ana', 3, '9 pm', hush); }]], until: (x) => x.cards[0]?.state === 'saved', is: (x) => x.sim.know(1) === 1 && !x.sim.agree },
    { t: 'The rumor', key: 1, s: () => { const x = after(0, 2), [a, b, c] = steps(x); return `${Math.round(took(x) - x.lag)} seconds. Whoever knows it tells one other copy a second. First ${a} know it, then ${b}, then ${c}, and soon all 24.`; }, do: [[0, (x) => { x.lag = took(x); talk(x.sim); }]], until: (x) => x.sim.agree, is: (x) => x.sim.agree && x.sim.know(1) === 24 && Math.round(took(x) - x.lag) === 8,
      ask: { q: 'Each copy that knows it tells one other copy a second, picked at random. When do all 24 know it?', options: [{ t: 'after about 4 seconds', no: 'Near the end, most of them tell a copy that knows it already.' }, 'after about 8 seconds', { t: 'after about 23 seconds', no: 'They do not take turns. Everybody who knows it helps.' }], right: () => { const x = after(0, 2), t = took(x) - x.lag; return [4, 8, 23].reduce((b, v, i, l) => (Math.abs(v - t) < Math.abs(l[b] - t) ? i : b), 0); } } },
    { t: '1,000 copies', key: 1, s: () => { const x = after(0, 3), t = took(x); return `About ${Math.round(t)} seconds. That is 40 times as many copies, but only ${sec(t / (took(after(0, 2)) - after(0, 2).lag))} times as long.`; }, do: [[0, (x) => { x.sim = new Rumor({ n: 1000, seed: 4 }); x.heard = 0; x.cards = []; x.pace = 2.6; x.sim.write(0, '9 pm', 'Ana'); }]], until: (x) => x.sim.n === 1000 && x.sim.agree, is: (x) => x.sim.agree && x.sim.n === 1000 && Math.round(took(x)) === 20,
      ask: { q: 'Now 1,000 copies instead of 24. When do all of them know it?', options: ['after about 20 seconds', { t: 'after about 5 minutes', no: 'The crowd that tells it doubles every second at first.' }, { t: 'after about 1,000 seconds', no: 'That would be one after the other. Here everybody helps.' }], right: () => { const t = took(after(0, 3)); return [20, 300, 1000].reduce((b, v, i, l) => (Math.abs(v - t) < Math.abs(l[b] - t) ? i : b), 0); } } },
  ] },
  { name: 'New, old, new', hook: 'In the end all copies agree. But what do you read until then?', start: () => fresh({ seed: 37 }), live, steps: [
    { t: 'Halfway', s: () => { const s = after(1, 0).sim; return `${s.know(1)} of 24 copies say 9 pm, the others still say 8 pm. You ask one of them, and it says 9 pm.`; }, do: [[0, (x) => { x.sim.write(3, '9 pm', 'Ana'); }]], live: once('half', (s) => s.know(1) >= 11, (x) => { x.pace = .02; ask(x, x.sim.copies.findIndex((c) => c.has[0] === 1)); }), until: (x) => x.reads.length === 1, is: (x) => x.sim.know(1) < 14 && x.sim.know(1) > 9 && x.reads[0].text === '9 pm' },
    { t: 'You ask again', key: 1, bad: 1, s: '8 pm again. Another copy answers, and it has not heard it yet. For you, time runs backwards.', do: [[.3, (x) => ask(x, x.sim.copies.findLastIndex((c) => c.has[0] === 0))]], until: (x) => x.reads.length === 2, is: (x) => x.reads[0].text === '9 pm' && x.reads[1].text === '8 pm',
      ask: { q: 'You have read 9 pm. You ask again, and another copy answers. What do you get?', options: [{ t: '9 pm again', no: 'The copies do not know what you have seen before.' }, '8 pm, the old time', { t: 'an error, because the copies differ', no: 'No copy knows that another one says something else.' }], right: () => { const r = after(1, 1).reads.at(-1).text; return r === '9 pm' ? 0 : r === '8 pm' ? 1 : 2; } } },
    { t: 'One copy is cut off', key: 1, bad: 1, s: 'Eventually is not a time. This copy is cut off and says 8 pm for as long as that lasts, without any error.', do: [[.2, (x) => { const i = x.sim.copies.findLastIndex((c) => c.has[0] === 0); x.lone = i; x.sim.cut([i]); x.pace = 2; }]], live: once('rest', (s) => s.know(1) === 23, (x) => { x.pace = .02; ask(x, x.lone); }), until: (x) => !!x.rest && !x.trips.length, is: (x) => x.sim.know(1) === 23 && x.reads.at(-1).text === '8 pm' && x.sim.copies[x.lone].side === 1 },
    { t: 'The link is back', s: 'The link is back, somebody tells it, and all 24 copies agree. That is the whole promise.', do: [[.3, (x) => { x.sim.cut([]); x.pace = 1.6; }]], until: (x) => x.sim.agree, is: (x) => x.sim.agree && x.sim.know(1) === 24 },
  ] },
  { name: 'Two at the same time', hook: 'Ana and Ben change the same line in the same second. Both hear saved.', start: () => fresh({ seed: 8 }), live, steps: [
    { t: 'Two changes', s: 'Ana writes 9 pm to one copy, Ben writes 7 pm to another. Both copies say saved.', do: [[.3, (x) => change(x, 'Ana', 18, '9 pm', hush)], [.5, (x) => change(x, 'Ben', 13, '7 pm', hush)]], until: (x) => x.cards.length === 2 && x.cards.every((c) => c.state === 'saved'), is: (x) => say(x.sim, '9 pm') === 1 && say(x.sim, '7 pm') === 1 },
    { t: 'Both spread', s: () => { const s = after(2, 1).sim; return `Both changes spread. Now ${say(s, '9 pm')} copies say 9 pm, ${say(s, '7 pm')} say 7 pm, and ${say(s, '8 pm')} still say 8 pm.`; }, do: [[0, (x) => talk(x.sim)]], until: (x) => say(x.sim, '9 pm') >= 5 && say(x.sim, '7 pm') >= 5, is: (x) => say(x.sim, '9 pm') >= 5 && say(x.sim, '7 pm') >= 5 && say(x.sim, '9 pm') + say(x.sim, '7 pm') + say(x.sim, '8 pm') === 24 },
    { t: 'They meet', key: 1, bad: 1, s: () => { const s = after(2, 2).sim; return `7 pm. Ben wrote ${sec(s.all[2].stamp - s.all[1].stamp)} seconds later, so his time stamp wins everywhere. Ana's change is gone, and nobody tells her.`; }, until: (x) => x.sim.agree, is: (x) => x.sim.agree && x.sim.text(0).join() === '7 pm' && x.sim.all[2].stamp > x.sim.all[1].stamp,
      ask: { q: 'The two changes meet. What do all 24 copies say in the end?', options: [{ t: '9 pm, Ana was first', no: 'The later time stamp wins, not the earlier one.' }, '7 pm, Ben was a little later', { t: 'both, 7 pm and 9 pm', no: 'These copies keep one value. When two meet, one has to go.' }], right: () => { const t = after(2, 2).sim.text(0); return t.length > 1 ? 2 : t[0] === '9 pm' ? 0 : 1; } } },
    { t: 'Or keep both', s: 'Some databases keep both. Nothing is lost, but now every reader gets two answers, and somebody has to decide.', do: [[0, (x) => { x.sim = new Rumor({ seed: 8, both: true }); x.heard = 0; x.pace = 1.8; x.cards = [{ who: 'Ana', t: '9 pm', v: 1, state: 'saved' }, { who: 'Ben', t: '7 pm', v: 2, state: 'saved' }]; x.sim.write(18, '9 pm', 'Ana'); x.sim.run(.2); x.sim.write(13, '7 pm', 'Ben'); }]], until: (x) => x.sim.both && x.sim.agree, is: (x) => x.sim.agree && x.sim.text(0).length === 2 },
  ] },
  { name: 'Who never heard it', hook: 'Nobody can talk about old news for ever. When may a copy stop?', start: () => fresh({ seed: 33, stop: 1 }), live, steps: [
    { t: 'When it gets boring', s: 'A copy stops telling it as soon as it meets one that knows it already. That saves many messages.', do: [[.2, (x) => change(x, 'Ana', 3, '9 pm')]], until: (x) => x.sim.copies.filter((c) => c.has[0] === 1 && !c.hot).length >= 4, is: (x) => x.sim.copies.some((c) => c.has[0] === 1 && !c.hot) && x.sim.know(1) < 24 },
    { t: 'The talk dies down', key: 1, bad: 1, s: () => `No. ${24 - after(3, 1).sim.know(1)} of 24 copies never heard it, and nobody talks about it any more.`, until: (x) => x.sim.quiet, is: (x) => x.sim.quiet && x.sim.know(1) < 24,
      ask: { q: 'After some seconds nobody talks about it any more. Do all 24 copies know it now?', options: [{ t: 'yes, all 24', no: 'Talks are picked at random. Some copies were never picked.' }, 'no, some never heard it'], right: () => (after(3, 1).sim.know(1) < 24 ? 1 : 0) } },
    { t: 'Compare everything', s: 'So every copy also picks another one now and then, and the two compare all they have. That finds the rest.', do: [[.2, (x) => { const s = x.sim; s.compare = 3; s.copies.forEach((c, i) => { c.look = s.t + .1 + (i * 7 % 24) / 24 * 3; }); }]], until: (x) => x.sim.agree, is: (x) => x.sim.agree && x.sim.compare > 0 },
    { t: 'It never ends', s: () => `All agree, and they go on comparing: ${after(3, 3).idle} more messages in 4 seconds, and nothing new. That is the price.`, do: [[0, (x) => { x.was = x.sim.talks; }], [4, (x) => { x.idle = x.sim.talks - x.was; }]], secs: 4.1, is: (x) => x.sim.agree && x.idle > 20 },
  ] },
];
export const story = proves(CHAPTERS);

/* where the copies stand: a sunflower, pushed apart until nobody touches his neighbour. Always the same for the same size */
const FIELD = new Map(), GOLD = 2.399963, east = (i, n) => Math.cos(i * GOLD) * Math.sqrt((i + .5) / n) > .3;
function field(n, rx, ry, r) {
  const k = [n, rx | 0, ry | 0].join(); if (FIELD.has(k)) return FIELD.get(k); const l = Array.from({ length: n }, (_, i) => { const q = Math.sqrt((i + .5) / n); return [rx * q * Math.cos(i * GOLD), ry * q * Math.sin(i * GOLD)]; });
  if (n <= 60) for (let turn = 0; turn < 160; turn++) { const d = r * 2.5; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { const dx = l[j][0] - l[i][0], dy = l[j][1] - l[i][1], z = Math.hypot(dx, dy) || 1; if (z >= d) continue; const f = (d - z) / z * .26; l[i][0] -= dx * f; l[i][1] -= dy * f; l[j][0] += dx * f; l[j][1] += dy * f; } for (const q of l) { const o = Math.hypot(q[0] / rx, q[1] / ry); if (o > 1) { q[0] /= o; q[1] /= o; } } }
  if (FIELD.size > 40) FIELD.clear(); FIELD.set(k, l); return l;
}

/* ---------- the scene ---------- */
const LINES = ['9 pm', '7 pm', '10 pm', '8 pm', '6 pm'], STOP = (n) => (n > 8 ? 'never' : n === 1 ? 'one old talk' : `${n} old talks`);
export default {
  id: 'eventual-consistency', rule: 'If nobody writes any more, all copies end up the same. Nobody promises when.', made: 'A simulation: each copy with news tells one other copy a second',
  create({ ring, mini }) {
    const st = createStory(CHAPTERS, { ring }), roll = dice(21); let v = {}, spot = [], turn = 0;

    /* Break it: when all is quiet for a while, somebody changes the line again */
    const word = () => LINES[turn++ % LINES.length];
    const put = (x, i, text = word()) => { x.sim.write(i, text, ''); x.rest = 0; x.ring('step', .6, 'bright'); };
    const free = (x, dt) => { live(x, dt); const s = x.sim; if (x.cutOff ? s.quiet || x.rest > 6 : s.agree || s.quiet) x.rest += dt; else x.rest = x.cutOff ? x.rest + dt : 0; if (s.agree && !x.done && s.all.length > 1) { x.done = 1; x.last = s.t - s.all.at(-1).at; } if (!s.agree) x.done = 0; if (x.rest > (mini ? 1.3 : x.cutOff ? 9 : s.agree ? 3.2 : 7)) { x.rest = 0; put(x, Math.floor(roll() * s.n)); } };
    const begin = () => { turn = 0; const x = fresh({ n: v.n, loss: v.loss, stop: v.stop > 8 ? 0 : v.stop, both: !!v.both, compare: v.compare, seed: 12 }, { free: 1, rest: 2.6, cutOff: 0, last: null, pace: v.n > 200 ? 1.6 : 1 }); st.open(x, free); };
    if (mini) { const x = fresh({ n: 28, seed: 3, every: .62, way: .5 }, { free: 1, rest: 1 }); st.open(x, free); }
    const pair = (x) => { const s = x.sim, a = Math.floor(roll() * s.n), b = (a + 1 + Math.floor(roll() * (s.n - 1))) % s.n; put(x, a); put(x, b); };
    const split = (x) => { const s = x.sim; x.cutOff = x.cutOff ? 0 : 1; s.cut(x.cutOff ? s.copies.filter((c) => east(c.i, s.n)).map((c) => c.i) : []); x.rest = 0; if (!x.cutOff) s.copies.forEach((c) => { if (!s.agree) s.wake(c); }); };

    /* a mission: the first time at copy A, the correction at copy B, whose clock may be wrong */
    const TRY = (q) => { const x = fresh({ seed: 21 }, { trial: q, pace: 1.35, marks: { A: 17, B: 13 } }); x.sim.copies[13].skew = q.off; return x; };
    const GO = (q) => ({ do: [[.2, (x) => change(x, 'Ana', 17, '7 pm')]], live: once('fixed', (s, x) => s.all.length > 1 && s.t - s.all[1].at >= q.gap - .74, (x) => { x.cards[0].old = 1; change(x, 'Ana again', 13, '9 pm'); }), until: (x) => !!x.fixed && x.sim.all.length > 2 && !x.trips.length && x.sim.agree && x.sim.t - x.sim.all[2].at > 1.5 }), outcome = (q) => played(TRY(q), GO(q)).sim;

    const count = (x) => { const s = x.sim, a = s.know(); return [a, s.n]; };
    const scene = {
      chapters: st.chapters, follow: st.follow, tick: st.tick, get rest() { return st.rest; }, close: 'In the end all copies agree. Nobody promised when, or that your change is the one that stays.',
      facts() { const s = st.x.sim; return [['Have the newest', `${s.know().toLocaleString('en-US')} of ${s.n.toLocaleString('en-US')}`], ['All agree', s.agree ? 'yes' : 'not yet']]; },

      lead: 'Press a copy to change its line. Lose messages, cut a part off, and see what the others hear.',
      knobs: [
        { kind: 'dial', id: 'n', name: 'Copies', value: 24, list: [6, 12, 24, 48, 100, 300, 1000], show: (n) => n.toLocaleString('en-US') }, { kind: 'dial', id: 'loss', name: 'Lost', value: 0, list: [0, .2, .4, .6, .8], show: pct }, { kind: 'dial', id: 'stop', name: 'Stop after', value: 9, list: [1, 2, 3, 9], show: STOP },
        { kind: 'pick', id: 'both', name: 'When two changes meet', value: 0, options: [[0, 'the newer one wins'], [1, 'keep both']] }, { kind: 'pick', id: 'compare', name: 'Do copies compare all they have?', value: 0, options: [[0, 'never'], [4, 'every 4 seconds']] },
        { kind: 'do', id: 'two', head: 'Make trouble', name: 'Two people write', what: 'in the same moment, at two copies' }, { kind: 'do', id: 'cut', name: 'Cut a part off', what: 'press again to connect it' },
      ],
      free(x) { v = { ...x }; begin(); }, set(x, id) { v = { ...x }; const s = st.x?.sim; if (id === '*' || id === 'n' || id === 'both' || !st.x?.free) { begin(); return; } s.loss = v.loss; s.stop = v.stop > 8 ? 0 : v.stop; if (!s.stop) s.copies.forEach((c) => { if (!s.agree && !c.hot) s.wake(c); }); if (id === 'compare') { s.compare = v.compare; s.copies.forEach((c) => { c.look = v.compare ? s.t + roll() * v.compare : Infinity; }); } if (id === 'loss' || id === 'stop') st.x.rest = Math.max(st.x.rest, s.agree ? 2.4 : 0); },
      press(id) { const x = st.x; if (id === 'two') pair(x); else if (id === 'cut') split(x); else { const i = +String(id).slice(1); if (x.sim.copies[i]) put(x, i); } return undefined; },
      tell() {
        const x = st.x, s = x.sim, [k, n] = count(x), old = n - k, now = s.all[s.newest].text, more = v.stop < 9 || v.loss > 0, N = n.toLocaleString('en-US');
        const lost = !s.both && s.agree && s.all.length > 2 && !s.all.at(-1).over.includes(s.all.at(-2).id) ? ` The other change, ${s.all.find((q) => q.id !== s.newest && q.id >= s.all.length - 2).text}, is gone.` : '';
        if (x.cutOff) return { text: s.agree ? 'The part is cut off, but nothing has changed since then. Now change a line.' : `The network is cut. ${k} copies say ${now}, ${old} say something older, and all of them answer.`, bad: s.agree ? 0 : 1, acts: s.agree ? [['Change it here', () => put(x, 0)]] : [['Connect them', () => split(x)]] };
        if (s.agree) return s.copies[0].has.length > 1 ? { text: `All ${N} copies agree on two answers: ${s.text(0).join(' and ')}. The next one who writes has to decide.`, acts: [['Decide', () => put(x, 0)]] } : { text: `All ${N} copies say ${now}.${lost}${x.last ? ` The last change needed ${sec(x.last)} seconds to reach them all.` : ''}`, bad: lost ? 1 : 0, acts: [['Two changes at once', () => pair(x)], n < 1000 ? ['1,000 copies', (d) => d.put('n', 1000)] : ['24 copies', (d) => d.put('n', 24)]] };
        if (s.quiet) return { text: `Nobody talks about it any more, but **${old} of ${N} copies** never heard of ${now}. Nothing will change that.`, bad: 1, acts: [['Let them compare', (d) => d.put('compare', 4)], ['Never stop telling', (d) => d.put('stop', 9)]] };
        return { text: `${k} of ${N} copies ${k === 1 ? 'has' : 'have'} the newest line. Whoever reads now gets an older one in ${Math.min(99, Math.round(old / n * 100))} of 100 cases${more ? '' : ', but the rumor grows'}.`, acts: v.loss ? [] : [['Lose 6 of 10 messages', (d) => d.put('loss', .6)]] };
      },
      meters() { const x = st.x, s = x.sim, [k, n] = count(x); return [['Have the newest', `${k} of ${n.toLocaleString('en-US')}`], ['Old answers', pct(1 - k / n), k < n], ['Last change took', x.last ? `${sec(x.last)} s` : 'not done']]; },
      spots: () => spot,

      mission: {
        name: 'The newest one wins', say: 'Every change gets a time stamp from the clock of the copy that takes it.', tempt: 'When two changes meet, **the newer time stamp wins**. Ana writes 7 pm, sees her mistake and corrects it to 9 pm. The correction is newer, so in the end all copies say 9 pm.', goal: 'Find a case where all copies agree, but on the mistake.',
        knobs: [{ kind: 'dial', id: 'off', name: 'The clock of copy B is', value: 0, list: [-10, -5, -3, -1, 0, 1, 3, 5, 10], show: (n) => (n ? `${Math.abs(n)} s ${n < 0 ? 'slow' : 'fast'}` : 'right') }, { kind: 'dial', id: 'gap', name: 'Ana corrects it after', value: 2, list: [1, 2, 3, 4, 6], show: (n) => `${n} s` }],
        check(q) { const s = outcome(q), t = s.text(0)[0], d = s.all[2].stamp - s.all[1].stamp; return t === '9 pm' ? { ok: 'same', said: `All 24 copies say 9 pm. The correction has a time stamp that is ${sec(d)} seconds later.` } : { ok: 'broken', said: `All 24 copies agree, on 7 pm. The clock of copy B put the correction ${sec(-d)} seconds before the mistake, so it lost.` }; },
        watch: (q) => `Ana writes 7 pm at copy A and corrects it ${q.gap} s later at copy B. The clock of B is ${q.off ? `${Math.abs(q.off)} s ${q.off < 0 ? 'slow' : 'fast'}` : 'right'}.`,
        hint: 'The time stamp comes from the clock of the copy. What if that clock is behind by more than the time between the two changes?',
        why: 'Newer means newer on the clocks of the copies, and clocks differ. The correction was made later, but its stamp said earlier. All copies agree, as promised, and nobody gets an error. Cassandra works like this, so its clocks have to agree.', breaks: { off: -5 },
      },
      stand(q) { st.open(TRY(q), () => {}); }, trial(q, instant) { st.play(TRY(q), GO(q), instant); },
      draw,
    };

    /* the colour of a line: yellow for the newest one, violet for another one that did not know of it, calm for everything older */
    const hue = (x, id) => { const s = x.sim, w = s.newest; if (!id) return null; if (x.trial) return id === 2 ? YELLOW : VIOLET; if (id === w) return YELLOW; return s.all[w].over.includes(id) ? null : s.all.length - id < 4 ? VIOLET : null; };

    function draw(p) {
      const x = st.x; if (!x) return; const s = x.sim, S = p.slim, M = p.mini, sm = small(p), n = s.n, many = n > 60;
      const side = M ? 0 : S ? 0 : clamp(p.w * .27, 224, 268), strip = S ? 58 : 0, F = { x: M ? 6 : S ? 4 : 12, y: M ? 6 : S ? 4 : 10 }; F.w = p.w - F.x * 2 - (side ? side + 16 : 0); F.h = p.h - F.y * 2 - strip;
      const cx = F.x + F.w / 2, cy = F.y + F.h / 2, area = Math.PI * F.w * F.h / 4 / n, r = Math.min(M ? 8.5 : S ? 17 : 31, Math.sqrt(area) * (many ? .4 : .37)), torn = s.copies.some((c) => c.side) && s.copies.filter((c) => c.side).length > 1 ? r * (many ? 2.4 : .62) : 0, rx = F.w / 2 - r - torn - (S ? 4 : 8), ry = F.h / 2 - r - (S ? 4 : 8), FL = field(n, rx, ry, r), pos = (i) => [cx + FL[i][0] + (s.copies[i].side ? torn : -torn), cy + FL[i][1]];

      /* news and talks on their way */
      const news = s.newest, loud = (m) => m.has.map((v) => hue(x, v)).find(Boolean);
      if (many) p.raw((g) => { for (const m of s.air) { const [a, b] = pos(m.from), [c, d] = pos(m.to), t = ease(m.u); g.fillStyle = css(loud(m) || [130, 150, 172], .8); g.fillRect(a + (c - a) * t - 1, b + (d - b) * t - 1, 2, 2); } });
      else for (const m of s.air) { const c = loud(m), dull = m.kind !== 'tell' && !c; p.comet(arc(pos(m.from), pos(m.to), (m.from + m.to) % 2 ? 11 : -11), ease(m.u), m.lost && m.u > .4 ? CORAL : c && (m.kind === 'tell' || m.has.includes(news)) ? c : [120, 142, 166], { r: M ? 4 : S ? 6 : dull ? 7 : 10, tail: .3 }); }

      /* the copies */
      if (many) p.raw((g) => { for (const c of s.copies) { const [a, b] = pos(c.i), h = hue(x, c.has.at(-1)), age = s.t - c.heard, pop = age < .6 ? 1 + (1 - age / .6) * .7 : 1; g.fillStyle = css(h ? (age < .5 ? blend(h, [255, 255, 255], 1 - age / .5) : h) : [58, 78, 100]); g.beginPath(); g.arc(a, b, r * pop, 0, 7); g.fill(); } });
      else {
        p.raw((g) => { for (const c of s.copies) { const age = s.t - c.heard, h = hue(x, c.has.at(-1)); if (age > 1 || !h) continue; const q = p.at('c' + c.i), [a, b] = q ? [q.x, q.y] : pos(c.i); g.strokeStyle = css(h, (1 - age) * .8); g.lineWidth = (M ? 1.5 : 3) * (1 - age); g.beginPath(); g.arc(a, b, r * (1.05 + age * 1.1), 0, 7); g.stroke(); } });
        for (const c of s.copies) {
          const [a, b] = pos(c.i), hs = c.has.map((v) => hue(x, v)), h = hs.at(-1), two = c.has.length > 1, text = M || two ? '' : S ? brief(s.all[c.has[0]].text) : s.all[c.has[0]].text, tired = s.stop && c.has.includes(news) && !c.hot && c.has[0] > 0;
          p.disc('c' + c.i, a, b, r, text, { tint: h || CALM, warm: 0, size: S ? 14 : 15, weight: 700, thick: M ? 1.5 : 4, stiff: 160, dim: tired ? .34 : 0 });
          if (two) p.raw((g) => { const q = p.at('c' + c.i) || { x: a, y: b }; [0, 1].forEach((k) => { g.fillStyle = css(hs[k] || CALM); g.beginPath(); g.arc(q.x, q.y, r - 1, Math.PI * (k ? -.5 : .5), Math.PI * (k ? .5 : 1.5)); g.fill(); }); g.strokeStyle = 'rgba(6,11,17,.8)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(q.x, q.y - r); g.lineTo(q.x, q.y + r); g.stroke(); if (M) return; g.fillStyle = css(INK); g.textAlign = 'center'; g.font = `700 ${S ? 13.5 : 17}px Archivo, system-ui, sans-serif`; [0, 1].forEach((k) => g.fillText(brief(s.all[c.has[k]].text), q.x + (k ? 1 : -1) * r * .48, q.y + (S ? 5 : 6))); });
        }
      }
      /* what is cut off */
      const off = s.copies.filter((c) => c.side); if (off.length === 1) { const [a, b] = pos(off[0].i), R = r + (S ? 6 : 10); crack(p, Array.from({ length: 13 }, (_, k) => [a + R * Math.cos(k * Math.PI / 6), b + R * Math.sin(k * Math.PI / 6)])); } else if (off.length) { const at = [0, .25, .5, .75, 1].map((q) => F.y + 4 + (F.h - 8) * q), X = at.map((Y) => { const near = (c) => Math.abs(pos(c.i)[1] - Y) < F.h * .17, l = Math.max(...s.copies.filter((c) => !c.side && near(c)).map((c) => pos(c.i)[0] + r), -1e9), e = Math.min(...off.filter(near).map((c) => pos(c.i)[0] - r), 1e9); return l > -1e9 && e < 1e9 ? (l + e) / 2 : null; }), mid = X.filter((v) => v !== null), base = mid.reduce((a, b) => a + b, 0) / (mid.length || 1) || cx; crack(p, at.map((Y, i) => [X[i] ?? base, Y])); }
      if (x.marks && !M) for (const [k, i] of Object.entries(x.marks)) { const [a, b] = pos(i), o = s.copies[i].skew; badge(p, k === 'B' && o ? `B, ${Math.abs(o)} s ${o < 0 ? 'slow' : 'fast'}` : k, a, b - r - (S ? 9 : 14), { back: o ? CORAL : [199, 208, 216] }); }
      if (M) return;

      /* the clock: how old is the last change? */
      const last = s.all.at(-1), told = last.id > 0, t0 = s.all[Math.max(1, last.over.includes(last.id - 1) || last.id < 2 ? last.id : last.id - 1)]?.at ?? 0; if (told) { if (!x.done1 || x.done1.id !== last.id || !s.agree) x.done1 = { id: last.id, t: s.agree ? x.done1?.t ?? s.t : null, now: s.t }; const T = (s.agree && x.done1.t !== null ? x.done1.t : s.t) - t0; p.word('ck', S ? 5 : 14, S ? 17 : 27, S ? `${sec(T)} s` : `${sec(T)} s`, { size: S ? 17 : 27, weight: 750, color: s.agree ? PAPER : YELLOW }); if (!S) p.word('ckw', 14, 48, s.agree ? 'until all agreed' : 'since the change', { size: sm }); }
      if (!S) p.word('cn', 14, p.h - 14, `${n.toLocaleString('en-US')} copies`, { size: sm }); else p.word('cn', p.w - 5, 17, `${s.know().toLocaleString('en-US')} of ${n.toLocaleString('en-US')}`, { size: sm, align: 'right', weight: 650, color: PAPER });

      /* people on the right, and the curve of who knows it */
      const px = S ? 4 : p.w - side - 12, pw = S ? p.w - 8 : side; let y = S ? p.h - strip + 2 : 12; const home = {}, cards = x.cards.filter((c) => c.who !== 'You'), readers = x.reads.length || x.trips.some((m) => m.who === 'You');
      if (S) {
        let X = px + 1; if (readers) { p.word('youT', X, y + 17, 'You read', { size: sm, weight: 650, color: PAPER }); home.You = [X + 30, y - 2]; x.reads.slice(-4).forEach((q, k) => p.cell('rd' + (x.reads.length - Math.min(4, x.reads.length) + k), X + k * 41, y + 25, 38, 24, brief(q.text), { tint: q.ids.includes(news) ? YELLOW : CALM, size: 15, thick: 3 })); }
        cards.slice(-2).forEach((c, k) => { const gone = c.v && s.agree && !s.copies[0].has.includes(c.v), Y = y + 19 + k * 23; home[c.who] = [X + 40, Y - 14]; p.word('cd' + c.who, X, Y, `${c.who === 'Ana again' ? 'then' : c.who}: ${c.t}${c.state ? (gone ? (c.old ? ', replaced' : ', gone') : ', saved') : ''}`, { size: sm, weight: 650, color: gone && !c.old ? blend(CORAL, [255, 255, 255], .2) : PAPER, max: 172 }); });
      } else {
        const row = (k, who, title, sub, col, tint) => { p.plate('pl' + k, px, y, pw, 58, { see: .72 }); p.disc('pf' + k, px + 28, y + 29, 16, who[0], { tint, size: 15, weight: 700, thick: 2 }); p.word('pt' + k, px + 54, y + 25, title, { size: 15.5, weight: 650, color: PAPER, max: pw - 62 }); if (sub) p.word('ps' + k, px + 54, y + 45, sub, { size: sm, color: col, max: pw - 62 }); home[k] = [px + 10, y + 29]; y += 66; };
        if (readers) { p.plate('plYou', px, y, pw, 78, { see: .72 }); p.disc('pfYou', px + 28, y + 28, 16, 'Y', { tint: [104, 146, 178], size: 15, weight: 700, thick: 2 }); p.word('ptYou', px + 54, y + 33, 'You read', { size: 15.5, weight: 650, color: PAPER }); home.You = [px + 10, y + 28]; const l = x.reads.slice(-4), w = 46, base = x.reads.length - l.length; l.forEach((q, k) => p.cell('rd' + (base + k), px + 54 + k * (w + 4), y + 44, w, 25, q.text, { tint: q.ids.includes(news) ? YELLOW : CALM, size: 14.5, thick: 3, from: { x: px - 20 } })); y += 86; }
        for (const c of cards) { const gone = c.v && s.agree && !s.copies[0].has.includes(c.v), h = c.v ? hue(x, c.v) || CALM : [104, 146, 178]; row(c.who, c.who, `${c.who === 'Ana again' ? 'Ana corrects it:' : `${c.who} writes`} ${c.t}`, !c.state ? '' : gone ? (c.old ? 'saved, then replaced' : 'saved, and now gone') : 'saved', gone && !c.old ? CORAL : SUB, h); }
      }
      for (const m of x.trips) { const a = home[m.who], b = pos(m.to); if (!a) continue; const path = arc(m.back ? b : a, m.back ? a : b, 10), [X, Y] = path(ease(m.u)); p.comet(path, ease(m.u), m.tint, { r: S ? 8 : 12, tail: .22 }); badge(p, S ? brief(m.label) : m.label, X, Y, { back: m.tint }); }
      /* how many copies have each line, over time */
      const T0 = t0 - .01, c0 = s.curve.filter(([t]) => t >= T0), span = Math.max(S ? 8 : 9, s.t - T0), ids = [...new Set(c0.flatMap(([, l]) => l.map(([v]) => v)))].filter((v) => v && hue(x, v)), curves = told ? ids.map((v) => ({ pts: c0.map(([t, l]) => [t - T0, l.find(([q]) => q === v)?.[1] ?? 0]), color: hue(x, v), fill: v === news })) : [];
      const box = S ? { x: p.w - 158, y: p.h - strip + 2, w: 154, h: strip - 4 } : { x: px, y: y + 6, w: pw, h: Math.min(p.h - y - 16, 330) }, marks = [0, 5, 10, 15, 20, 30, 40].filter((t) => t <= span && (span < 21 || t % 10 === 0));
      if (S) p.raw((g) => { g.fillStyle = 'rgba(8,14,21,.6)'; g.strokeStyle = 'rgba(125,137,148,.35)'; g.lineWidth = 1; g.beginPath(); g.roundRect(box.x, box.y, box.w, box.h, 5); g.fill(); g.stroke(); const X = (t) => box.x + 3 + (box.w - 6) * clamp(t / span), Y = (k) => box.y + box.h - 4 - (box.h - 9) * k / n; for (const c of curves) { g.strokeStyle = css(c.color); g.lineWidth = 2.4; g.beginPath(); c.pts.forEach(([t, k], i) => (i ? g.lineTo(X(t), Y(k)) : g.moveTo(X(t), Y(k)))); g.stroke(); } });
      else if (box.h > 90) plot(p, 'cv', box.x, box.y, box.w, box.h, { xs: [0, span], ys: [0, n * 1.04], curves, dot: curves.length ? [s.t - T0, s.know()] : null, names: ['', 'copies that say it'], tx: marks.map((t) => [t, t ? `${t} s` : '0']), ty: [[0, '0'], [n / 2, (n / 2).toLocaleString('en-US')], [n, n.toLocaleString('en-US')]] });
      spot = !x.free || n > 48 ? [] : s.copies.map((c) => { const [a, b] = pos(c.i); return { id: 'c' + c.i, label: `Copy ${c.i + 1}: write here`, x: Math.max(0, a - r), y: Math.max(0, b - r), w: r * 2, h: r * 2, round: 1 }; });
    }
    return scene;
  },
};
