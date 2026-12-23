/* Load shedding: a shop with five counters, a line, and customers who wait two seconds and no longer. Every answer becomes a brick in the
   wall below: yellow when it came in time, an empty one when nobody was there any more. The shop is a real simulation: run/sims/shed.js. */
import { createStory, proves, small, legend, plot } from '../kit.js';
import { clamp, lerp, ease, css, blend, count, PAPER, SUB, YELLOW, BLUE, CORAL, GREY } from '../pen.js';
import { Shop, level, longest } from '../sims/shed.js';

const one = (n) => (n < 9.95 && Math.abs(n - Math.round(n)) > .05 ? n.toFixed(1) : count(n)), MOST = 10, SHORT = 10;
/* the shop runs from one moment of its clock to another one, while somebody watches for so many seconds */
const go = (to, secs, first) => ({ secs: .3, do: [[0, (x) => { x.from = x.s.t; x.u = 0; first?.(x); }]], live: (x, dt) => { x.u = Math.min(1, x.u + dt / secs); const at = lerp(x.from, to, lerp(x.u, ease(x.u), .7)), was = x.s.t; for (const s of [x.s, x.two]) s?.to(x.u >= 1 ? to : at); x.speed = Math.max(.2, (x.s.t - was) / dt); bell(x); }, until: (x) => x.u >= 1 });
const bell = (x) => { const k = Math.floor(x.s.t); if (k === x.k) return; x.k = k; const l = x.s.last(); if (!l.ok && x.good > 3) x.ring('no'); else x.ring('step', .12 + .06 * l.ok, l.ok > 4 ? 'plain' : 'soft'); x.good = l.ok; };
/* a mission: 15 a second in the rush, then 5, and at the end nobody new, so that everybody is through. The verdict and the picture count the same customers */
const until = (q) => q.secs + Math.max(6, Math.min(q.room, q.secs * 5) / 5 + 4), course = (s, q, to) => { for (const [t, rate] of [[q.secs, 5], [until(q) - 2, 0]]) if (s.t < t && to >= t) s.to(t).set({ rate }); return s.to(to); }, total = (q, room) => course(new Shop({ rate: 15, room }), q, until(q)).sum;
const now = (x) => x.s.last(), mark = (x, t) => (x.marks ||= []).push([x.s.t, t]);

/* what the questions ask. The program runs the shop and counts */
const after = () => { const s = new Shop({ rate: 8 }).to(5); s.set({ rate: 12 }).to(65); s.set({ rate: 8 }); const was = s.sum.ok; while (s.sum.ok === was) s.run(.1); return s.t - 65; }, CALM = after();
const tail = () => rushed().to(12), rushed = () => new Shop({ rate: 15 }).to(6.1).set({ rate: 10 }), order = (o) => { const s = tail(), a = s.sum.ok; s.set({ order: o }); return s.run(10).sum.ok - a; };
const paying = (o) => { const s = new Shop({ rate: 20, room: SHORT, vip: 4, ...o }).to(20), a = s.pay.no; return (s.run(20).pay.no - a) / 20; }, CHANCE = paying({}), KEEP = paying({ keep: 4 }), EVERY = paying({ keep: 4, every: true });

const CHAPTERS = [
  { name: 'Busy for nothing', hook: 'A shop can serve 10 customers a second. What happens when 12 come?', start: () => ({ s: new Shop({ rate: 8 }), facts: 'line' }), steps: [
    { t: 'Room for ten a second', s: 'Five counters, and half a second for each customer: 10 a second is the most. Now 8 come.', ...go(5, 5), is: (x) => now(x).ok === 8 && !x.s.line.length && x.s.counters / x.s.work === MOST },
    { t: 'Two too many', s: 'Now 12 come each second. That is 2 more than the shop can serve, so the line grows by 2 each second.', ...go(10, 5, (x) => { x.s.set({ rate: 12 }); mark(x, '12 a second'); }), is: (x) => x.s.line.length === 10 && now(x).ok === 10 },
    { t: 'Too late for everybody', key: 1, bad: 1, s: 'None. The line is so long that everybody has given up before the answer comes. The shop works for nobody.', ...go(60, 8.5), is: (x) => !now(x).ok && now(x).late === 10 && x.s.line[0].end < x.s.now,
      ask: { q: 'A customer waits 2 seconds and no longer. After a minute of this, how many answers a second are in time?', options: [{ t: '10, the most it can do', no: 'It serves 10. But when do they get their turn?' }, { t: '5, about half of them', no: 'Everybody waits in the same long line.' }, { t: 'None' }], right: () => { const n = level(12); return n > 7 ? 0 : n > 1 ? 1 : 2; } } },
    { t: 'The chart looks fine', key: 1, s: 'All five counters are busy, and 10 answers a second go out. The useful ones are called **goodput**: 0.', ...go(65, 4), is: (x) => x.s.busy === 5 && now(x).late === 10 && !now(x).ok },
    { t: 'The rush is over', key: 1, s: () => `After ${Math.round(CALM)} seconds. The line only gets 2 shorter each second, and until then all the work is for nothing.`, ...go(65 + 62, 9, (x) => { x.s.set({ rate: 8 }); mark(x, '8 a second'); }), is: (x) => now(x).ok === 8 && Math.round(CALM) === 55 && !x.s.line.length,
      ask: { q: 'After one minute the rush ends, and only 8 a second come again. When is the first answer in time?', options: [{ t: 'At once', no: 'The old line is still there.' }, { t: 'After 12 seconds', no: '10 a second leave the line, but 8 new ones join it.' }, { t: `After ${Math.round(CALM)} seconds` }], right: () => (CALM < 3 ? 0 : CALM < 20 ? 1 : 2) } },
  ] },
  { name: 'Say no at the door', hook: 'The shop cannot serve more than 10 a second. So what can it do?', start: () => ({ s: new Shop({ rate: 12, room: SHORT }), facts: 'no' }), steps: [
    { t: 'Ten may wait', s: 'A new rule: at most 10 may wait. Whoever comes when the line is full hears no, **at once**.', ...go(10, 6), is: (x) => now(x).ok === 10 && now(x).no === 2 && !x.s.sum.late },
    { t: 'Twenty come', key: 1, s: 'Now 20 come each second. Still 10 of them are in time. The other 10 hear no, and can try somewhere else.', ...go(18, 5.5, (x) => { x.s.set({ rate: 20 }); mark(x, '20 a second'); }), is: (x) => now(x).ok === 10 && now(x).no === 10 && !x.s.sum.late },
    { t: 'A no that comes too late', key: 1, bad: 1, s: 'None. Each no costs a quarter of a second here, and 20 of them keep all five counters busy.', ...go(30, 6.5, (x) => { x.s.set({ no: .25 }); mark(x, 'a late no'); }), is: (x) => !now(x).ok && !now(x).late && x.s.at.every((j) => j?.no),
      ask: { q: 'Now the program logs everybody in and opens the basket, which is **half of the work**. Only then it says no. How many of the 20 are served?', options: [{ t: '10, as before', no: 'The unfinished ones need the counters too.' }, { t: '5, half as many', no: 'Count again: 20 times a quarter of a second.' }, { t: 'None' }], right: () => { const n = level(20, { room: SHORT, no: .25 }); return n > 8 ? 0 : n > 2 ? 1 : 2; } } },
    { t: 'Look at the line first', s: 'So look at the line before any other work. A no at the door costs almost nothing.', ...go(42, 6, (x) => { x.s.set({ no: 0 }); mark(x, 'an early no'); }), is: (x) => now(x).ok === 10 && now(x).no === 10 },
    { t: 'A cliff, or a flat line', key: 1, s: 'Without the rule, the useful answers fall to 0 right behind 10 a second. With it, they stay at 10.', ...go(43, 4, (x) => { x.curve = 1; }), is: () => level(11) === 0 && level(24, { room: SHORT }) === 10 && level(10) === 10 },
  ] },
  { name: 'No to the right ones', hook: 'Somebody has to hear no. Who should it be?', start: () => ({ s: new Shop({ rate: 20, room: SHORT, vip: 4 }), facts: 'pay' }), steps: [
    { t: 'Every fourth one pays', s: '20 come each second. 5 of them hold a card and want to pay. The other 15 only look around.', ...go(5, 5), is: (x) => x.s.pay.came / x.s.sum.came > .24 && now(x).came === 20 },
    { t: 'The door does not know', bad: 1, s: () => `The door sends away whoever comes at the wrong moment. ${one(CHANCE)} payments a second hear no.`, ...go(12, 5), is: (x) => now(x).pay === 3 && CHANCE === 3 },
    { t: 'Four places are kept free', key: 1, s: 'Now the last 4 places in the line are only for payments. None of them hears no any more.', ...go(20, 5.5, (x) => { x.s.set({ keep: 4 }); mark(x, '4 places for payments'); }), is: (x) => !now(x).pay && now(x).ok === 10 && KEEP === 0 },
    { t: 'Everybody is important', key: 1, bad: 1, s: () => `${one(EVERY)} a second hear no again. If every request is important, the door cannot choose.`, ...go(30, 6.5, (x) => { x.s.set({ every: true }); mark(x, 'all marked as important'); }), is: (x) => now(x).pay === EVERY && EVERY === CHANCE,
      ask: { q: 'Every team wants the free places, so every team marks **all** its requests as important. How many payments hear no now?', options: [{ t: 'None, they are still marked', no: 'But so is everybody else.' }, { t: `${one(EVERY)} a second, as at first` }, { t: 'All 5', no: 'Some of them still come at a good moment.' }], right: () => (EVERY < 1 ? 0 : EVERY < 4.5 ? 1 : 2) } },
  ] },
  { name: 'The newest first', hook: 'The line is already too long. Who should be next?', start: () => ({ s: new Shop({ rate: 15 }), facts: 'line' }), steps: [
    { t: 'A line that stays', bad: 1, s: 'A short rush has left 30 in the line. Now 10 come and 10 go each second, so it never gets shorter.', ...go(12, 6, (x) => { x.s = rushed(); x.from = x.s.t; }), is: (x) => x.s.line.length === 30 && !now(x).ok && now(x).late === 10 },
    { t: 'Who is next?', key: 1, s: 'The one who came last still has all of the 2 seconds. The first one has given up long ago.', ...go(22, 6.5, (x) => { x.two = rushed().to(12); x.names = ['newest first', 'oldest first']; x.s.set({ order: 'new' }); mark(x, 'newest first'); }), is: (x) => now(x).ok === 10 && !x.two.last().ok,
      ask: { q: 'All 30 in the line will be too late. Who should be served next?', options: [{ t: 'Whoever came first', no: 'That one has given up already.' }, { t: 'Whoever came last' }, { t: 'It makes no difference', no: 'One of them still has 2 whole seconds.' }], right: () => { const [a, b] = [order('old'), order('new')]; return a === b ? 2 : a > b ? 0 : 1; } } },
    { t: 'Clear the old line', s: 'The 30 old ones still stand there, and nobody will ever serve them. So throw out whoever has given up.', ...go(27, 4, (x) => { x.s.set({ sweep: true }); mark(x, 'thrown out'); }), is: (x) => x.s.line.length < 3 && x.s.sum.swept >= 29 },
    { t: 'The price', bad: 1, s: 'In the next rush, some wait 2 seconds for nothing. Newest first needs a short line and a quick no as well.', ...go(37, 6, (x) => { for (const s of [x.s, x.two]) s.set({ rate: 14 }); mark(x, '14 a second'); }), is: (x) => now(x).ok === 10 && x.s.sum.swept > 50 },
  ] },
];
export const story = proves(CHAPTERS);

export default {
  id: 'load-shedding', rule: 'When more come than you can serve, say no to some at once. Otherwise every answer comes too late.', made: 'A simulation: 5 counters, half a second each, customers who wait 2 seconds',
  create({ ring, mini }) {
    const st = createStory(CHAPTERS, { ring }); let v = {}, mode = 'story', seed = 5, spot = [], quest = null;
    const lately = (s, n = 4) => { const k = Math.floor(s.t), l = Array.from({ length: Math.min(n, k) }, (_, i) => s.last(k - 1 - i)), f = (q) => (l.length ? l.reduce((a, b) => a + b[q], 0) / l.length : 0); return { ok: f('ok'), late: f('late'), no: f('no'), came: f('came'), held: f('held') }; };
    const setup = () => ({ rate: v.rate, room: v.room > 99 ? Infinity : v.room, order: v.order, no: v.no, clients: v.clients });
    const begin = () => { mode = 'free'; st.open({ s: new Shop({ ...setup(), chance: .7, seed }).to(12), speed: 1 }, (x, dt) => { x.s.run(dt); x.speed = 1; bell(x); }); };
    /* the tile: a rush without a rule, then a limit at the door */
    if (mini) { mode = 'tile'; const start = () => ({ s: new Shop({ rate: 14 }).to(3), speed: 4 }); st.open(start(), (x, dt) => { x.s.run(dt * 3.6); if (x.s.t > 24 && x.s.room > 99) x.s.set({ room: 10, sweep: true }); if (x.s.t > 44) Object.assign(x, start()); }); }

    const scene = {
      chapters: st.chapters, follow(c, i, instant) { mode = 'story'; st.follow(c, i, instant); }, tick: st.tick, get rest() { return st.rest; }, close: 'A short line, a quick no, and the important ones first. Then a rush costs you some requests, and not all of them.',
      facts() {
        const x = st.x, l = x.s.last(), a = (n) => `${n} a second`; if (mode === 'quest') return [[`In time, line of ${x.quest.room}`, count(x.s.sum.ok)], [`In time, line of ${SHORT}`, count(x.two.sum.ok)]]; if (mode === 'free') { const q = lately(x.s); return [['In time', `${one(q.ok)} a second`], ['In the line', x.s.line.length]]; }
        return [['In time', a(l.ok)], x.facts === 'no' ? ['Hear no', a(l.no)] : x.facts === 'pay' ? ['Payments that hear no', a(l.pay)] : ['In the line', x.s.line.length]];
      },

      lead: 'There is a limit at the door, and still nobody gets an answer in time. Repair the shop, then break it again.',
      knobs: [
        { kind: 'dial', id: 'rate', name: 'Customers /s', value: 14, list: [4, 6, 8, 9, 10, 11, 12, 14, 16, 20, 30, 40] }, { kind: 'dial', id: 'room', name: 'Places in the line', value: 20, list: [0, 2, 5, 10, 14, 20, 40, 80, 100], show: (n) => (n > 99 ? 'no limit' : `${n}`) },
        { kind: 'pick', id: 'order', name: 'Who is next', value: 'old', options: [['old', 'oldest first'], ['new', 'newest first']] }, { kind: 'pick', id: 'no', name: 'It says no', value: 0, options: [[0, 'before any work'], [.25, 'after half of the work']] },
        { kind: 'pick', id: 'clients', name: 'Whoever gets nothing', value: 'leave', options: [['leave', 'goes home'], ['again', 'comes again'], ['hold', 'comes less often']] },
        { kind: 'do', id: 'door', name: 'Send 40 at once', what: 'a bus stops at the door' }, { kind: 'do', id: 'again', name: 'Begin again', what: 'with an empty shop' },
      ],
      free(x) { v = { ...x }; begin(); }, set(x) { v = { ...x }; st.x.s.set(setup()); },
      press(id) {
        const x = st.x, s = x.s; if (id === 'door') { s.rush(40); x.ring('add'); x.bus = x.now; return undefined; } if (id === 'again') { seed += 3; mode = 'free'; begin(); Object.assign(st.x, { s: new Shop({ ...setup(), chance: .7, seed }) }); return undefined; }
        const r = s.line[0]; if (!r) return { name: 'No line', what: 'A counter is free, so whoever comes is served at once.' }; const left = s.left(r), w = s.patience - left;
        return { name: 'The first one in the line', what: `It came ${w.toFixed(1)} seconds ago. ${left > 0 ? `In ${left.toFixed(1)} seconds it gives up.` : 'It has given up, but its request still stands in the line. The shop cannot know that.'}`, acts: [['Send 40 more', () => scene.press('door')]] };
      },
      tell() {
        const s = st.x.s, l = lately(s), n = s.line.length, put = (id, val) => (d) => d.put(id, val), busy = Math.min(5, l.no * v.no), gone = s.line.filter((r) => r.end < s.now).length, more = v.clients === 'again' && l.came > v.rate + 1 ? ` Only ${v.rate} are new, the others come again.` : v.clients === 'hold' && l.held > .5 ? ` ${one(l.held)} more did not even ask.` : '';
        if (v.no && busy > .8) return { text: `Each no costs a quarter of a second. ${one(l.no)} a second keep ${one(busy)} of 5 counters busy, and only ${one(l.ok)} a second are in time.`, bad: 1, acts: [['Say no before any work', put('no', 0)]] };
        if (l.ok < 3 && l.late > 3 && n <= 8) return { text: `The line is short again. But ${one(l.late)} answers a second still came too late.${more}`, acts: [['Send 40 at once', () => scene.press('door')]] };
        if (l.ok < 3 && l.late > 3) return { text: `${count(n)} are in the line, and 10 go each second. So it takes ${(n / 10).toFixed(1)} seconds, and ${one(l.late)} answers a second come too late.${more}`, bad: 1, acts: [v.room > SHORT ? ['Let only 10 wait', put('room', SHORT)] : ['Fewer customers', put('rate', 8)], ['Newest first', put('order', 'new')]] };
        if (v.order === 'new' && n > 2) return { text: `The newest first: ${one(l.ok)} a second are in time, and ${one(l.no)} hear no. ${gone ? `${gone} in the line have given up, and nobody will serve them.` : 'Whoever is not served soon waits for nothing.'}${more}`, acts: [['Oldest first', put('order', 'old')]] };
        if (l.no > .4) return { text: `${one(l.ok)} a second are in time, and ${one(l.no)} hear no at once. The line has ${n} of ${v.room > 99 ? 'any number of' : v.room} places in use.${more}`, acts: [v.room < 20 ? ['A longer line', put('room', 40)] : ['A shorter line', put('room', SHORT)], v.rate < 30 ? ['Twice as many', put('rate', Math.min(40, v.rate * 2))] : ['No limit', put('room', 100)]] };
        return { text: `${l.no || l.late ? `${one(l.came)} a second come, and ${one(l.ok)} are in time.` : `Nobody hears no, and all answers are in time: ${one(l.ok)} a second.`} ${n > 4 ? `${n} are in the line.` : 'Nobody has to wait for long.'}${more}`, acts: [['Send 40 at once', () => scene.press('door')], v.rate < 12 ? ['More customers', put('rate', 14)] : ['No limit', put('room', 100)]] };
      },
      meters() { const s = st.x.s, l = lately(s); return [['In time', `${one(l.ok)} /s`, l.ok < 5 && l.came > 7], ['Too late', `${one(l.late)} /s`, l.late > .4], ['Hear no', `${one(l.no)} /s`], ['Counters busy', `${s.busy} of 5`]]; },
      spots: () => spot,

      mission: {
        name: 'A longer line loses nobody', say: 'In a rush, the line of 10 is full, and some hear no. The team wants more places.', tempt: 'With 10 places, some customers hear no in every rush. With 40 places they only wait a little longer, and the shop catches up when the rush is over. **A longer line loses nobody.**', goal: 'Find a rush in which the longer line gets fewer customers served in time than the line of 10.',
        knobs: [{ kind: 'dial', id: 'secs', name: 'Seconds of rush', value: 3, min: 1, max: 30, step: 1 }, { kind: 'dial', id: 'room', name: 'Places in the longer line', value: 40, list: [12, 15, 20, 30, 40, 60, 80] }],
        check(q) {
          const a = total(q, SHORT), b = total(q, q.room), all = count(b.came); if (b.ok < a.ok) return { ok: 'broken', said: `With ${q.room} places, ${count(b.ok)} of ${all} are in time, and ${count(b.late)} answers come too late. With 10 places it would be ${count(a.ok)}.` };
          return { ok: 'same', said: b.ok === a.ok && !a.no ? `A short rush. All ${all} customers are in time, with ${q.room} places and with 10.` : `With ${q.room} places, ${count(b.ok)} of ${all} are in time. With 10 places it would be ${count(a.ok)}, and ${count(a.no)} would hear no. The longer line is better here.` };
        },
        watch: (q) => `For ${q.secs} ${q.secs === 1 ? 'second' : 'seconds'}, 15 customers come each second. After that, only 5. The shop can serve 10.`, hint: 'How long does the last one in a full line of 40 have to wait? Nobody waits longer than 2 seconds.',
        why: `A line does no work, it only moves work to later. Behind ${longest(new Shop())} others you still get your answer within 2 seconds. Every place after that is only good for customers who will be too late, and their requests take the counters away from the others.`, breaks: { secs: 10, room: 40 },
      },
      stand(q) { mode = 'quest'; quest = q; st.open({ s: new Shop({ rate: 5, room: q.room }).to(6), two: new Shop({ rate: 5, room: SHORT }).to(6), quest: q, names: [`a line of ${q.room}`, `a line of ${SHORT}`], speed: 1 }, (x, dt) => { if (x.s.t < 60) for (const s of [x.s, x.two]) s.run(dt); }); },
      trial(q, instant) {
        mode = 'quest'; quest = q; const end = until(q); st.play({ s: new Shop({ rate: 15, room: q.room }), two: new Shop({ rate: 15, room: SHORT }), quest: q, names: [`a line of ${q.room}`, `a line of ${SHORT}`], marks: [[0, 'the rush'], [q.secs, 'it is over']] }, {
          live: (x, dt) => { const was = x.s.t, to = Math.min(end, was + dt * Math.max(1.6, end / 8)); for (const s of [x.s, x.two]) course(s, q, to); x.speed = (x.s.t - was) / dt; bell(x); }, secs: 1, until: (x) => x.s.t >= end }, instant);
      },
      draw,
    };

    /* ---------- the picture ---------- */
    const pos = new Map(), born = new WeakMap(), away = new WeakMap(); let lev = 0, long = 0, last = null;
    /* one customer: head and shoulders. The ring is the patience that is left */
    function person(g, x, y, r, { c = [150, 178, 208], a = 1, left = -1, card = 0, ghost = 0, cross = 0 } = {}) {
      if (a < .02) return; g.globalAlpha = a; const body = () => { g.beginPath(); g.arc(x, y - r * .36, r * .34, 0, 7); g.moveTo(x - r * .58, y + r * .72); g.quadraticCurveTo(x - r * .6, y + r * .08, x, y + r * .08); g.quadraticCurveTo(x + r * .6, y + r * .08, x + r * .58, y + r * .72); g.closePath(); };
      if (ghost) { g.strokeStyle = css([140, 152, 166], .85); g.lineWidth = Math.max(1, r * .11); g.setLineDash([r * .3, r * .22]); body(); g.stroke(); g.setLineDash([]); } else { g.fillStyle = css(c); body(); g.fill(); }
      if (left >= 0 && r > 4.6) { const low = left < .3; g.strokeStyle = css(low ? CORAL : BLUE, .28); g.lineWidth = Math.max(1.1, r * .13); g.beginPath(); g.arc(x, y, r * 1.06, 0, 7); g.stroke(); g.strokeStyle = css(low ? CORAL : BLUE); g.lineWidth = Math.max(1.3, r * .19); g.beginPath(); g.arc(x, y, r * 1.06, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp(left)); g.stroke(); }
      if (card) { g.fillStyle = css(YELLOW, ghost ? .5 : 1); g.beginPath(); g.roundRect(x + r * .06, y + r * .2, r * .74, r * .5, r * .1); g.fill(); g.fillStyle = 'rgba(21,32,43,.8)'; g.fillRect(x + r * .06, y + r * .32, r * .74, r * .11); }
      if (cross) { g.strokeStyle = css(PAPER); g.lineWidth = Math.max(1.6, r * .2); g.beginPath(); g.moveTo(x - r * .5, y - r * .5); g.lineTo(x + r * .5, y + r * .5); g.moveTo(x + r * .5, y - r * .5); g.lineTo(x - r * .5, y + r * .5); g.stroke(); } g.globalAlpha = 1;
    }

    function draw(p) {
      const x = st.x; if (!x) return; if (x.curve && mode === 'story') { curve(p, x); return; }
      const { w, h, slim: S, mini: M } = p, s = x.s, sm = small(p), two = !!x.two, H1 = M ? h * .56 : S ? h * (two ? .44 : .53) : h * (two ? .5 : .575), quick = clamp(x.speed || 1, 1, 9);
      if (s !== last) { last = s; if (!pos.size || mode !== 'free') { pos.clear(); lev = 0; } }
      const door = M ? 26 : S ? 42 : 122, side = M ? 0 : S ? 0 : 148, right = w - (M ? 6 : S ? 3 : 12), top = M ? 11 : S ? 13 : 25, bot = H1 - (M ? 2 : 3), dw = M ? 13 : S ? 25 : 58, deskX = right - side - dw - (M ? 13 : S ? 17 : 44), dh = (bot - top - (M ? 2 : S ? 4 : 8)) / 5, deskY = (c) => top + (M ? 1.5 : S ? 3 : 6) + dh * (c + .5), dy = (top + bot) / 2;
      const area = { l: door + (M ? 4 : S ? 8 : 22), r: deskX - (M ? 12 : S ? 19 : 48), t: top + (M ? 2 : 6), b: bot - (M ? 2 : 6) }, wide = area.r - area.l, high = area.b - area.t;

      /* the longer the line, the smaller the customers: the camera steps back */
      const L = [14, 26, 42, 66, 96, 130, 170, 240], n = s.line.length, need = L.findIndex((q) => q >= n + 1), big = need < 0 ? L.length - 1 : need; if (big > lev || p.still || n < (L[lev - 1] || 0) * .7) lev = big;
      let r = M ? 6.5 : S ? 11 : 18, cols = 1, rows = 1; for (; r > 2.2; r -= .25) { cols = Math.max(1, Math.floor(wide / (r * 2.62))); rows = Math.ceil(L[lev] / cols); if (rows * r * 2.9 <= high) break; }
      const used = Math.max(1, Math.ceil(n / cols)), gx = wide / cols, gy = Math.min(high / rows, r * 3.2), place = (i) => { const row = Math.floor(i / cols), k = i % cols; return [area.r - gx * ((row % 2 ? cols - 1 - k : k) + .5), dy + (row - (used - 1) / 2) * gy]; };
      const walk = (id, to, start) => { let o = pos.get(id); if (!o) { o = start ? { x: start[0], y: start[1], in: 0 } : { x: to[0], y: to[1], in: 1 }; pos.set(id, o); } o.seen = p.t; if (p.still) { o.x = to[0]; o.y = to[1]; o.in = 1; return o; } let goal = to, d; if (!o.in) { goal = [door + r, dy]; if (o.x > door - 2) o.in = 1; } d = Math.hypot(goal[0] - o.x, goal[1] - o.y); const v = Math.min(d, (d * 8 + (M ? 120 : S ? 240 : 520)) * p.dt * Math.sqrt(quick)); if (d > .01) { o.x += (goal[0] - o.x) / d * v; o.y += (goal[1] - o.y) / d * v; } return o; };
      const street = [-r * 2, dy], warm = (q) => clamp(q, 0, 1);

      /* the shop: a floor, a wall with a door in it, an awning */
      p.raw((g) => {
        g.fillStyle = 'rgba(28,42,58,.62)'; g.beginPath(); g.roundRect(door, top - 4, right - side - door, bot - top + 4, [0, 0, 8, 8]); g.fill(); const lamp = g.createRadialGradient(deskX, dy, 10, deskX, dy, wide * .8); lamp.addColorStop(0, 'rgba(255,214,140,.13)'); lamp.addColorStop(1, 'rgba(255,214,140,0)'); g.fillStyle = lamp; g.fillRect(door, top, right - side - door, bot - top);
        const gap = r + (M ? 3 : S ? 6 : 13); g.strokeStyle = 'rgba(150,164,178,.7)'; g.lineWidth = M ? 1.6 : 3.2; g.beginPath(); g.moveTo(door, top); g.lineTo(door, dy - gap); g.moveTo(door, dy + gap); g.lineTo(door, bot); g.lineTo(right - side, bot); g.lineTo(right - side, top); g.stroke();
        const aw = right - side - door + (M ? 6 : 16), ax = door - (M ? 3 : 8), k = Math.round(aw / (M ? 9 : S ? 15 : 30)), sw = aw / k, ah = M ? 6 : S ? 9 : 17; for (let i = 0; i < k; i++) { g.fillStyle = i % 2 ? 'rgb(43,66,88)' : 'rgb(96,116,136)'; g.beginPath(); g.roundRect(ax + i * sw, M ? 1.5 : 3, sw + .4, ah, [0, 0, sw / 2, sw / 2]); g.fill(); }
      });

      /* the counters, with a clerk behind each one */
      for (let c = 0; c < s.counters; c++) {
        const j = s.at[c], y = deskY(c), hh = Math.min(dh * .74, M ? 7 : S ? 17 : 34), late = j && !j.no && j.r.end < s.now, u = j ? clamp((s.now - j.from) / (j.end - j.from)) : 0;
        p.cell('d' + c, deskX, y - hh / 2, dw, hh, '', { on: j && !late && !j.no ? 1 : 0, bad: late || j?.no ? .85 : 0, r: M ? 2 : 6, thick: M ? 0 : S ? 2 : 4 }); if (!M && j) p.bar('u' + c, deskX + (S ? 3 : 6), y + hh / 2 - (S ? 5 : 9), Math.max(3, (dw - (S ? 6 : 12)) * u), S ? 2.6 : 5, { color: late || j.no ? CORAL : YELLOW, r: 3, stiff: 4000 });
        p.raw((g) => person(g, deskX + dw + (M ? 6 : S ? 9 : 22), y + (j ? Math.sin(x.now * 13 + c * 2) * (M ? .5 : S ? .7 : 1.5) : 0), M ? 4 : S ? 7.5 : 13, { c: j ? [214, 190, 140] : [108, 122, 136] })); if (!M && j?.no) p.word('dn' + c, deskX + dw / 2, y + (S ? 3 : 4), 'no', { size: S ? 14 : 16, weight: 750, align: 'center', color: PAPER });
      }

      /* the customers: in the line, and at the counters */
      const show = []; s.line.forEach((q, i) => { const o = walk(q.id, place(i), street); show.push([q, o, r]); }); s.at.forEach((j, c) => { if (j && !j.no) { const o = walk(j.r.id, [deskX - (M ? 6 : S ? 10 : 22), deskY(c)], street); show.push([j.r, o, Math.min(r, M ? 4.4 : S ? 8 : 15)]); } });
      for (const [id, o] of pos) if (o.seen !== p.t) pos.delete(id);
      p.raw((g) => {
        for (const [q, o, z] of show) { const left = s.left(q) / s.patience, gone = left <= 0, since = -left * s.patience; if (gone && since < .7 * quick && !p.still) person(g, o.x - since * 14 / quick, o.y - since / quick * z * 2.6, z, { a: .8 * (1 - since / .7 / quick) }); person(g, o.x, o.y, z, { ghost: gone, left: gone ? -1 : left, card: q.vip || (s.every && s.vip), c: blend([150, 178, 208], CORAL, warm(1 - left * 3.4)), a: gone ? .8 : 1 }); }
        /* whoever hears no turns round at the door */
        for (const q of s.fresh) { if (!away.has(q)) away.set(q, p.still ? -9 : p.t); const u = (p.t - away.get(q)) * Math.sqrt(quick) / 1.05; if (u >= 1) continue; const a = clamp(u / .34), b = clamp((u - .34) / .66), lane = q.id % 3, gone = lerp(lerp(-r * 2, door - r * 1.2, ease(a)), [-r * 2, door * .1, door * .62][lane], b), Y = dy + b * ((bot - dy) * [.5, 1.12, 1.12][lane]); person(g, gone, Y, Math.min(r, M ? 4.4 : S ? 7 : 11), { c: u < .34 ? [150, 178, 208] : [120, 130, 142], card: q.vip || (s.every && s.vip), cross: u > .3, a: 1 - clamp((u - .7) / .3) }); }
      });
      if (Number.isFinite(s.room) && !M) { const full = s.line.length >= s.room - s.keep; if (S) p.word('sign', door / 2 - 1, top + 25, `${s.room}`, { size: 15, weight: 750, align: 'center', color: full ? CORAL : PAPER }); else { p.plate('signp', 9, top - 3, door - 26, 50, { see: .85, bad: full ? 1 : 0, r: 7 }); p.word('sign', (door - 26) / 2 + 9, top + 18, 'At most', { size: 15, align: 'center', color: PAPER }); p.word('sign2', (door - 26) / 2 + 9, top + 38, `${s.room} may wait`, { size: 15, weight: 700, align: 'center', color: PAPER, max: door - 32 }); } }
      if (!S && !M) { p.word('come', door / 2 - 4, dy - r - 13, `${one(mode === 'free' ? v.rate : s.rate)} a second`, { size: 17, weight: 700, align: 'center', color: PAPER, max: door - 12 }); }

      /* what the last second was good for */
      if (side) { const l = mode === 'free' ? lately(s) : s.last(), X = right - side + 24, rowsN = [['ok', l.ok, 'in time', YELLOW], ['late', l.late, 'too late', CORAL], ...(Number.isFinite(s.room) || s.no ? [['no', l.no, 'hear no', [186, 197, 208]]] : [])], z = (bot - top - 26) / 3; p.word('lt', X, top + 13, 'Each second', { size: 15, color: PAPER, weight: 650 }); rowsN.forEach(([k, q, t, c], i) => { const y = top + 26 + z * i + z * .72, on = q > .05; p.word('l' + k, X, y, one(q), { size: 34, weight: 800, color: on ? c : [120, 132, 144] }); p.word('lw' + k, X + Math.max(50, p.text(one(q), 34, 800) + 9), y - 2, t, { size: 16, color: on ? PAPER : SUB }); }); }

      /* the wall of answers */
      const y0 = H1 + (M ? 4 : S ? 5 : 8), all = [[s, x.names?.[0]], ...(two ? [[x.two, x.names?.[1]]] : [])], foot = !M && x.marks?.length ? (S ? 17 : 21) : M ? 1 : 3, zh = (h - y0 - foot) / all.length, from = (c) => [deskX + dw / 2, deskY(c)];
      all.forEach(([q, name], i) => wall(p, x, q, `w${i}`, M ? 6 : S ? 3 : 14, y0 + zh * i, w - (M ? 12 : S ? 6 : 28), zh, { name, sm, quick, from: i ? null : from, last: i === all.length - 1 }));
      if (!M) spot = mode === 'free' ? [{ id: 'door', label: 'The door: send 40 customers at once', x: 2, y: dy - 34, w: door - 4, h: 68 }, { id: 'line', label: 'The line: look at the first one', x: area.l, y: area.t, w: wide, h: high }] : [];
    }

    /* a brick for every answer, a column for every second. What was refused hangs below the line */
    function wall(p, x, s, k, X, Y, W, H, { name, sm, quick, from, last: end }) {
      const { slim: S, mini: M } = p, head = M ? 0 : S ? 17 : 23, limited = mode === 'free' ? v.room < 99 : Number.isFinite(s.room) || s.no, under = M ? 3 : limited && !name ? (S ? 8 : 15) : 2, base = Y + H - under, rh = (base - Y - head) / 10.6, endless = mode === 'free' || mode === 'tile';
      const want = endless ? (M ? 30 : S ? 24 : 36) : mode === 'quest' && x.marks ? Math.max(16, until(x.quest) + .6) : Math.max(x.two ? 24 : 26, s.t + 1.5); long = !long || p.still || endless ? want : long + (want - long) * (1 - Math.exp(-p.dt * 5)); const t0 = endless ? Math.max(0, s.t - long + (M ? 2 : 1.5)) : 0, cw = W / long, at = (t) => X + (t - t0) * cw;
      if (!M) { if (name) { const good = s.sum.ok; p.word(k + 'n', X + 2, Y + (S ? 13 : 16), name, { size: sm, weight: 650, color: PAPER }); if (mode === 'quest') p.word(k + 'c', X + W - 2, Y + (S ? 13 : 16), `${count(good)} in time, ${count(s.sum.late)} too late`, { size: sm, align: 'right', color: PAPER }); } else legend(p, k + 'l', X + 2, Y + (S ? 12 : 16), [['in time', YELLOW], ['too late', CORAL], ...(limited ? [['hears no', [150, 162, 174]]] : [])]); }
      const a = Math.max(0, Math.floor(t0)), b = Math.min(s.seconds.length - 1, Math.floor(s.t)), pad = clamp(cw * .08, .4, 2), fly = [];
      p.raw((g) => {
        g.fillStyle = 'rgba(8,14,21,.55)'; g.beginPath(); g.roundRect(X, Y + head - 2, W, base - Y - head + 2, 4); g.fill(); g.save(); g.beginPath(); g.rect(X, Y + head - 3, W, H - head + 4); g.clip();
        for (let i = a; i <= b; i++) {
          const q = s.seconds[i], bx = at(i) + pad, bw = cw - pad * 2; q.out.forEach((o, n) => { const by = base - (n + 1) * rh + .6, bh = Math.max(1, rh - 1.2); if (i > b - 3 && from && !p.still) { if (!born.has(o)) born.set(o, p.t); const u = (p.t - born.get(o)) * Math.sqrt(quick) / .5; if (u < 1) { fly.push([o, bx, by, bw, bh, u]); return; } } brick(g, bx, by, bw, bh, o.ok); });
          if (q.no && under > 2) { g.fillStyle = 'rgba(150,162,174,.8)'; g.fillRect(bx, base + 2, bw, Math.min(under - 2, 1.5 + q.no * (under - 3.5) / 20)); }
        }
        g.strokeStyle = 'rgba(150,164,178,.6)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(X, base + .8); g.lineTo(X + W, base + .8); g.stroke(); if (x.marks) { g.strokeStyle = css(PAPER, .75); g.lineWidth = 1.4; g.setLineDash([4, 4]); for (const [t] of x.marks) { g.beginPath(); g.moveTo(at(t), Y + head - 2); g.lineTo(at(t), Y + H + 4); g.stroke(); } g.setLineDash([]); } g.restore();
      });
      p.raw((g) => { for (const [o, bx, by, bw, bh, u] of fly) { const [fx, fy] = from(o.by), e = ease(u), z = M ? 3 : S ? 5 : 9; brick(g, lerp(fx - z, bx, e), lerp(fy - z / 2, by, e) - Math.sin(u * Math.PI) * (M ? 4 : 14), lerp(z * 2, bw, e), lerp(z, bh, e), o.ok); } });
      if (x.marks && !M && end) { let free = -99; x.marks.forEach(([t, words], i) => { const wd = p.text(words, sm, 600), cx = clamp(at(t), X + wd / 2, X + W - wd / 2); if (cx - wd / 2 < free) return; free = cx + wd / 2 + 8; p.word('mk' + i, cx, Y + H + (S ? 15 : 18), words, { size: sm, weight: 600, align: 'center', color: PAPER }); }); }
    }
    function brick(g, x, y, w, h, ok) { if (ok) { g.fillStyle = css(YELLOW); g.beginPath(); g.roundRect(x, y, Math.max(1, w), h, Math.min(2, w / 3)); g.fill(); } else { g.fillStyle = css(CORAL, .2); g.fillRect(x, y, Math.max(1, w), h); g.strokeStyle = css(CORAL, .95); g.lineWidth = Math.min(1.2, Math.max(.6, w * .1)); g.strokeRect(x + .5, y + .5, Math.max(.6, w - 1), Math.max(.6, h - 1)); } }

    /* useful answers against customers: the program runs the shop for a minute for every point */
    let points = null; const RATES = [0, 2, 4, 6, 8, 10, 10.4, 11, 12, 14, 17, 20, 24];
    function curve(p, x) {
      points ||= [level, (n) => level(n, { room: SHORT })].map((f) => RATES.map((n) => [n, n ? f(n) : 0])); const { w, h, slim: S } = p, to = 24 * ease(clamp(x.u * 1.35)), f = (l, n) => { let i = 1; while (i < l.length - 1 && l[i][0] < n) i++; const [a, b] = [l[i - 1], l[i]]; return lerp(a[1], b[1], clamp((n - a[0]) / (b[0] - a[0]))); }, cut = (l) => [...l.filter(([n]) => n < to), [to, f(l, to)]]; spot = []; pos.clear();
      const m = S ? 4 : 26, q = plot(p, 'cv', m, S ? 4 : 14, w - m * 2, h - (S ? 8 : 26), { xs: [0, 24], ys: [0, 12.5], curves: [{ pts: cut(points[1]), color: YELLOW, width: S ? 3.4 : 5, fill: 1 }, { pts: cut(points[0]), color: CORAL, width: S ? 3.4 : 5 }], names: ['customers a second', 'in time, each second'], tx: [[0, '0'], [10, '10'], [20, '20']], ty: [[0, '0'], [5, '5'], [10, '10']] });
      p.light(q.x(to), q.y(f(points[1], to)), S ? 16 : 30, YELLOW, .8); p.light(q.x(to), q.y(f(points[0], to)), S ? 16 : 30, CORAL, .8);
      if (to > 14) p.word('c1', q.x(S ? 11.2 : 13), q.y(10) - (S ? 8 : 14), 'at most 10 may wait', { size: S ? 14 : 19, weight: 700, color: YELLOW }); if (to > 16) p.word('c2', q.x(S ? 11.2 : 13), q.y(0) - (S ? 26 : 40), 'no limit', { size: S ? 14 : 19, weight: 700, color: CORAL });
    }
    return scene;
  },
};
