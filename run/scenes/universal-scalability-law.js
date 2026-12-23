/* The Universal Scalability Law: machines in a ring sell tickets, in rounds. Everybody sells at the same time, writes into the one book one after
   another, and tells all the others. The ring, the bars of a round and the curve show the same run. The sums are in run/sims/rounds.js. */
import { createStory, proves, plot, sum, badge, legend, small } from '../kit.js';
import { clamp, css, blend, count, dice, PAPER, SUB, YELLOW, BLUE, CORAL, VIOLET } from '../pen.js';
import { SELL, shop, crews, size, pairs, messages, line, chat, round, alone, times, message, now, law, alpha, beta, top, best, fit, tests } from '../sims/rounds.js';

const num = (v) => (v >= 99.5 ? count(v) : String(Math.round(v * 10) / 10)), ms = (v) => `${num(v)} ms`, many = (n) => (n === 1 ? '1 machine' : `${count(n)} machines`), pct = (v) => `${Math.round(v * 1000) / 10}%`, near = (list, v) => list.reduce((b, y, i) => (Math.abs(y - v) < Math.abs(list[b] - v) ? i : b), 0);
const WORK = [58, 128, 212], SIX = [1, 2, 3, 4, 6, 8], ROUGH = { seed: 4, uneven: .2 }, CLEAN = { seed: 4 };
const book = (n) => shop({ n }), told = (n, o = {}) => shop({ n, tell: .4, ...o }), A = alpha(told(1)), B = beta(told(1)), fours = (n) => told(n, { group: 4 });

/* ---------- a run: one round after the other ---------- */
const fresh = (o = {}) => ({ s: book(1), clock: 0, over: 1, pace: 50, idle: 0, rows: [], pts: [], next: [], dot: [1, 1], span: 150, to: 150, high: 9, top: 9, curves: [], ...o });
function go(x, s, secs) { x.s = s; x.clock = 0; x.over = 0; x.idle = 0; x.pace = round(s) / secs; x.to = Math.max(120, round(s), ...x.rows.map(round)) * (x.rows.length || round(s) > 200 ? 1.02 : 1.1); }
function keep(x) { const { s } = x, i = x.rows.findIndex((r) => r.n === s.n && r.tell === s.tell && r.group === s.group); if (i >= 0) x.rows.splice(i, 1); x.rows.push(s); if (x.rows.length > 5) x.rows.shift(); const v = x.test ? tests([s.n], told(1), x.test)[0][1] : times(s); x.last = v; x.dot = [s.n, v]; if (!x.pts.some(([n]) => n === s.n)) x.pts.push([s.n, v]); }
function roll(x, dt) {
  const f = 1 - Math.exp(-dt * 5), slide = (a, b) => (Math.abs(a - b) < .004 * Math.abs(b) ? b : a + (b - a) * f); x.span = slide(x.span, x.to); x.high = slide(x.high, x.top); if (x.web !== undefined && x.web < x.all) { x.web = Math.min(x.all, x.web + dt * x.all / 3); if ((x.hush = (x.hush || 0) - dt) <= 0) { x.hush = .16; x.ring('step', x.web / x.all, 'plain'); } if (x.web >= x.all) x.ring('hit'); }
  if (x.over) { x.idle += dt; if (x.next.length && x.idle > .22) { const [s, secs] = x.next.shift(); go(x, s, secs); } return; }
  const a = now(x.s, x.clock), R = round(x.s); x.clock = Math.min(R, x.clock + dt * x.pace); const b = now(x.s, x.clock); x.hush = (x.hush || 0) - dt;
  if (x.hush <= 0 && (Math.floor(b.wrote) > Math.floor(a.wrote) || Math.floor(b.told) > Math.floor(a.told))) { x.hush = .16; x.ring('step', b.told ? .35 + .6 * b.told / (size(x.s) * (size(x.s) - 1)) : .25 + .3 * b.wrote / x.s.n, b.told ? 'plain' : 'soft'); }
  if (x.clock >= R) { x.over = 1; x.idle = 0; keep(x); x.ring('add'); }
}
const done = (x) => x.over && !x.next.length && x.span === x.to && x.high === x.top && (x.web === undefined || x.web >= x.all);
const wide = (l) => Math.max(120, ...l.map(round)) * 1.02, ran = (l, make) => ({ span: wide(l.map(make)), to: wide(l.map(make)), rows: l.slice(-5).map(make), pts: l.map((n) => [n, times(make(n))]), s: make(l.at(-1)), clock: 1e6, last: times(make(l.at(-1))), dot: [l.at(-1), times(make(l.at(-1)))] });
/* the machines of one round when the selling takes a different time for each of them: the round waits for the last one */
const rough = (n) => { const r = dice(n * 13 + 5), each = Array.from({ length: n }, () => SELL * (1 + ROUGH.uneven * (2 * r() - 1))); return told(n, { each, sell: Math.max(...each) }); };
/* the longest of n selling times between 80 and 120 ms is 80 + 40 n / (n + 1) on average: with it the real top of the rough world is a sum */
const realTop = () => { const u = SELL * ROUGH.uneven, most = (n) => n / (SELL - u + 2 * u * n / (n + 1) + line(told(n)) + chat(told(n))); return Array.from({ length: 64 }, (_, i) => i + 1).reduce((a, n) => (most(n) > most(a) ? n : a)); };
const first = (x) => fit(x.pts.filter(([n]) => n <= 8)), atTop = (q) => (q.b ? Math.round(top(q.a, q.b)) : Infinity);

/* ---------- the story ---------- */
const TALK = [{ a: A, b: B, seen: 1 }], ONLY = [{ a: A, b: 0, seen: 1 }];
const CHAPTERS = [
  { name: 'One book', hook: 'Eight machines sell tickets. Do they sell eight times as many as one?', live: roll, start: () => fresh({ curves: ONLY, ideal: 1 }), steps: [
    { t: 'One machine', s: 'It takes 100 ms to sell a ticket and 2 ms to write it into the book. So there is a new ticket every 102 ms.', do: [[0, (x) => go(x, book(1), 2.6)]], until: done, is: (x) => round(x.s) === 102 },
    { t: 'Eight machines', s: 'They sell at the same time, but only one can write into the book. The others stand in line: 116 ms for a round.', do: [[0, (x) => go(x, book(8), 4)]], until: done, is: (x) => round(x.s) === 116 && x.last > 7 },
    { t: '64 machines', key: 1, bad: 1, s: () => `${Math.round(times(book(64)))} times. Each writes for only 2 ms. But the line of 64 takes 128 ms, longer than the selling.`, do: [[0, (x) => { x.top = 58; go(x, book(64), 4.6); }]], until: done, is: (x) => line(x.s) === 128 && line(x.s) > SELL && Math.round(x.last) === 29,
      ask: { q: 'Now **64** machines, and each still writes for 2 ms. How many times the work of one do they do?', options: [{ t: '63 times', no: 'The 2 ms of all 64 add up.' }, { t: '51 times', no: 'That is the wall for any number.' }, { t: '29 times' }], right: () => near([63, 51, 29], times(book(64))) } },
    { t: 'The curve goes flat', s: () => `The book takes a ticket every 2 ms. So nobody gets past ${1 / A} times. That is Amdahl’s wall. But the curve never turns down.`, do: [[.2, (x) => { x.wall = 1; x.ring('hit'); }]], secs: 2.6, is: () => 1 / A === 51 && Math.abs(law(1e7, A, 0) - 51) < .01 && best(book(1)) === 64 },
  ] },
  { name: 'A copy for everybody', hook: 'Nobody may sell a seat twice. So every machine keeps a copy of the seat plan.', live: roll, start: () => fresh({ ...ran([1], told), curves: TALK, old: { a: A, b: 0 } }), steps: [
    { t: 'Tell the others', s: 'Each machine tells its sale to all the others, 0.4 ms for a message. Four machines send 12, eight send 56.', do: [[0, (x) => { x.next = [[told(8), 4.8]]; go(x, told(4), 2.6); }]], until: done, is: (x) => messages(told(4)) === 12 && messages(x.s) === 56 && x.s.n === 8 },
    { t: 'Count the pairs', key: 1, s: () => `${count(pairs(told(32)))} pairs. Four times as many machines, and each has ${size(told(32)) - 1} others to tell instead of ${size(told(8)) - 1}.`, do: [[0, (x) => { x.s = told(32); x.clock = 0; x.web = 0; x.all = pairs(told(32)); }]], until: done, secs: 3.4, is: (x) => x.web === 496 && 32 * 31 / 2 === 496 && pairs(told(8)) === 28,
      ask: { q: 'Eight machines are **28 pairs** that talk to each other. How many pairs are 32 machines?', options: [{ t: '112 pairs', no: 'Every machine has more partners, too.' }, { t: '496 pairs' }, { t: '224 pairs', no: 'Count again: 32 times 31, and half of it.' }], right: () => near([112, 496, 224], pairs(told(32))) } },
    { t: '32 machines at work', key: 1, bad: 1, s: () => `${num(times(told(32)))} times: less than eight machines. ${count(messages(told(32)))} messages take ${Math.round(chat(told(32)))} ms, four times as long as the selling.`, do: [[0, (x) => { delete x.web; go(x, told(32), 6); }]], until: done, is: (x) => num(x.last) === '5.8' && x.last < times(told(8)) && messages(x.s) === 992 && Math.round(chat(x.s) / SELL) === 4,
      ask: { q: 'Eight machines sell 5.9 times as many tickets as one. How many times is it with **32**?', options: [{ t: 'About 20 times', no: 'That was the book without the messages.' }, { t: 'About 12 times', no: 'Think of the 992 messages.' }, { t: '5.8 times' }], right: () => near([20, 12, 5.8], times(told(32))) } },
    { t: 'And 64?', bad: 1, s: () => `64 machines sell ${num(times(told(64)))} times as many as one. That is less than four machines sell.`, do: [[0, (x) => go(x, told(64), 6.4)]], until: done, is: (x) => x.s.n === 64 && x.last < times(told(4)) && x.last > 3 },
    { t: 'The top', s: () => `Most tickets are sold with ${best(told(1))} machines: ${num(times(told(best(told(1)))))} times as many as with one. From there on, every new machine slows down all the others.`, do: [[0, (x) => { x.mark = best(told(1)); go(x, told(16), 3.6); }]], until: done, is: (x) => best(told(1)) === 16 && num(x.last) === '7.2' && times(told(17)) < times(told(16)) },
  ] },
  { name: 'See it coming', hook: 'You own eight machines. Can you know where the top is, before you buy 64?', live: roll, start: () => fresh({ s: told(1), clock: 1e6, test: CLEAN, look: 'fit', last: 1 }), steps: [
    { t: 'Six tests', s: 'Test 1, 2, 3, 4, 6 and 8 machines, 300 rounds each. The curve climbs and climbs. Nobody sees a top.', do: [[0, (x) => { x.next = SIX.slice(1).map((n) => [told(n), .75]); go(x, told(1), .75); }]], until: done, is: (x) => x.pts.length === 6 && x.pts.every(([, c], i) => !i || c > x.pts[i - 1][1]) },
    { t: 'Two numbers', key: 1, s: () => `With ${atTop(fit(tests(SIX, told(1), CLEAN)))} machines. The six tests give two numbers, and the two numbers give the whole curve.`, do: [[.3, (x) => { x.fit = first(x); x.ring('step', .4); }], [1.5, (x) => { x.mark = atTop(x.fit); x.ring('hit'); }]], secs: 3, is: (x) => atTop(x.fit) === 16 && best(told(1)) === 16,
      ask: { q: 'You have tested up to 8 machines, and the curve still climbs. Where does the law expect the **top**?', options: [{ t: 'With 16 machines' }, { t: 'With 32 machines', no: 'The curve bends sooner than that.' }, { t: 'Nobody can tell', no: 'Six points are enough for this curve.' }], right: () => { const q = atTop(fit(tests(SIX, told(1), CLEAN))); return Number.isFinite(q) ? near([16, 32], q) : 2; } } },
    { t: 'Go and look', s: 'Now the real tests, with 12, 16, 24, 32 and 48 machines. They land on the curve.', do: [[0, (x) => { x.next = [16, 24, 32, 48].map((n) => [told(n), 1]); go(x, told(12), 1); }]], until: done, is: (x) => x.pts.length === 11 && x.pts.every(([n, c]) => Math.abs(law(n, x.fit.a, x.fit.b) / c - 1) < .03) },
    { t: 'A rougher world', key: 1, bad: 1, s: 'Now the selling takes up to 20% more or less each time. From the same six tests the law sees **no top at all**.', do: [[0, (x) => { x.test = ROUGH; x.pts = []; x.mark = 0; x.fit = null; x.next = SIX.slice(1).map((n) => [rough(n), .75]); go(x, rough(1), .75); }]], secs: 5.6, until: (x) => { if (done(x) && !x.fit) { x.fit = first(x); x.ring('no'); } return done(x); }, is: (x) => x.pts.length === 6 && !Number.isFinite(top(x.fit.a, x.fit.b)) },
    { t: 'Test further out', s: () => `The top is still there. Two more tests, with 16 and 24 machines, and the law finds it: with about ${atTop(fit(tests([...SIX, 16, 24], told(1), ROUGH)))}.`, do: [[0, (x) => { x.next = [[rough(24), 1.3]]; go(x, rough(16), 1.3); }]], secs: 4.4, until: (x) => { if (done(x) && !x.mark) { x.fit = fit(x.pts); x.mark = atTop(x.fit); x.ring('hit'); } return done(x); }, is: (x) => x.pts.length === 8 && x.mark === atTop(fit(tests([...SIX, 16, 24], told(1), ROUGH))) && Math.abs(x.mark - realTop()) <= 1 },
  ] },
  { name: 'Fewer to tell', hook: '32 machines that sell less than eight. Can you save them?', live: roll, start: () => fresh({ ...ran([8, 32], told), curves: TALK, mark: 16 }), steps: [
    { t: 'Groups of four', s: () => `Every group gets its own seats, its own book and its own copies. Of ${pairs(told(32))} pairs, ${pairs(fours(32))} are left.`, do: [[0, (x) => { x.s = fours(32); x.clock = 0; x.web = 0; x.all = 6; x.ring('step', .8); }]], secs: 3.4, until: done, is: (x) => pairs(x.s) === 48 && crews(x.s).length === 8 },
    { t: 'The same 32', key: 1, s: () => `${Math.round(times(fours(32)))} times. In each group four stand in line and send 12 messages, and all groups do it at the same time.`, do: [[0, (x) => { delete x.web; x.top = 58; x.four = 1; x.pts = []; x.mark = 0; go(x, fours(32), 4.4); }]], until: done, is: (x) => Math.round(x.last) === 29 && chat(x.s) === chat(told(4)),
      ask: { q: 'The same 32 machines, now in groups of four. How many times the work of one do they do?', options: [{ t: '5.8 times', no: 'That was with 496 pairs.' }, { t: '12 times', no: 'All groups work at the same time.' }, { t: '29 times' }], right: () => near([5.8, 12, 29], times(fours(32))) } },
    { t: 'The price', s: 'A group knows only its own seats. "Which two seats side by side are left?" has to go to all eight groups.', do: [[.2, (x) => { x.asks = x.t; x.ring('step', .5); }]], secs: 4, is: (x) => crews(x.s).length === 8 },
  ] },
];
export const story = proves(CHAPTERS);

/* the mission: ask the one plan in turn, or keep a copy on every machine and tell everybody */
const oneShop = (q) => shop({ n: q.n, write: 5 }), copyShop = (q) => shop({ n: q.n, write: 0, tell: q.tell });

export default {
  id: 'universal-scalability-law', rule: 'Waiting in line makes the curve flat. Telling everybody turns it down.', made: 'A simulation, much slower than life: machines work in rounds',
  create({ ring, mini }) {
    const st = createStory(CHAPTERS, { ring }), seen = new Map(); let v = {}, spot = [];
    const shopOf = (q) => shop({ n: q.n, write: q.write, tell: q.tell, group: q.group || 0 }), secs = (s) => clamp(1.6 + round(s) / 160, 2.4, 5);
    const again = (x, dt) => { roll(x, dt); if (x.over && !x.next.length && x.idle > 1.1) go(x, x.s, secs(x.s)); };
    const view = (s) => { const a = alpha(s), b = beta(s), most = Math.max(...Array.from({ length: 64 }, (_, i) => times({ ...s, n: i + 1 }))); return { curves: s.group ? [] : [{ a, b, all: 1 }], four: s.group ? 1 : 0, old: s.group && s.tell ? { a, b } : null, top: Math.max(4, most * 1.12), mark: !s.group && s.tell && best(s) < 64 ? best(s) : 0 }; };
    if (mini) { const N = [4, 8, 16, 32]; let k = 0; const live = (x, dt) => { roll(x, dt); if (x.over && x.idle > .8) { go(x, told(N[k % 4]), [2, 2.2, 2.8, 4.2][k % 4]); x.rows = []; if (k % 4 === 0) x.pts = []; k++; } }; st.open(fresh({ s: told(4), curves: TALK, idle: 9 }), live); }

    const scene = {
      chapters: st.chapters, follow: st.follow, tick: st.tick, get rest() { return st.rest; }, close: 'Count who has to talk to whom. Where the pairs grow, there is a top.',
      facts() { const x = st.x; if (x.race) return [['One plan', ms(Math.min(x.clock, round(x.race[0])))], ['Copies', ms(Math.min(x.clock, round(x.race[1])))]]; if (x.web !== undefined) return [['Machines', x.s.n], ['Pairs', count(Math.floor(x.web / x.all * pairs(x.s)))]]; return [['One round', ms(Math.min(x.clock, round(x.s)))], ['Times one machine', num(x.last || 1)]]; },

      /* ---------- break it ---------- */
      lead: 'Add machines until it gets slower. Then find out what moves the top.',
      knobs: [
        { kind: 'dial', id: 'n', name: 'Machines', value: 8, min: 1, max: 64, step: 1, show: count },
        { kind: 'dial', id: 'tell', name: 'A message', value: .4, list: [0, .05, .1, .2, .4, .8], show: ms },
        { kind: 'pick', id: 'group', name: 'Who tells whom', value: 0, options: [[0, 'everybody tells everybody'], [8, 'groups of eight'], [4, 'groups of four']] },
        { kind: 'pick', id: 'write', name: 'Writing into the book', value: 2, options: [[0, 'costs nothing'], [2, '2 ms'], [10, '10 ms']] },
        { kind: 'try', name: 'One book, no copies', what: 'It goes flat, but it never turns down', set: { tell: 0, write: 10, group: 0, n: 64 } }, { kind: 'try', name: 'No line, only messages', what: 'And still there is a top', set: { write: 0, tell: .4, group: 0, n: 32 } },
      ],
      free(q) { v = { ...q }; const s = shopOf(v), w = view(s); st.open(fresh({ s, ...w, high: w.top, last: times(s), dot: [s.n, times(s)] }), again); go(st.x, s, secs(s)); st.x.span = st.x.to; },
      set(q, id) { v = { ...q }; const s = shopOf(v), x = st.x; if (id !== 'n') { x.rows = []; x.pts = []; } Object.assign(x, view(s)); go(x, s, secs(s)); x.last = times(s); x.dot = [s.n, x.last]; },
      press(id) {
        const s = shopOf(v), m = size(s); if (id === 'book') return { name: 'The book', what: s.write ? `One machine writes at a time, ${ms(s.write)} each. With ${m} in line, the round has to wait ${ms(line(s))} for it.` : 'Nobody has to wait for it. Everybody writes at the same time.', acts: [] };
        return { name: 'One machine', what: `It sells for ${ms(SELL)}, waits for its turn at the book, and sends ${s.tell ? count(m - 1) : 'no'} messages in every round.`, acts: [] };
      },
      tell() {
        const s = shopOf(v), t = times(s), b = best(s), put = (n) => [`Only ${many(b)}`, (d) => d.put('n', n)];
        if (s.group && s.tell) return { text: `${many(s.n)} in groups of ${s.group}: **${num(t)} times** the work of one. Few pairs in each group, so the curve goes straight up.${s.n > s.group ? ` In one group: ${num(times({ ...s, group: 0 }))}.` : ''}`, acts: s.n <= 32 ? [['Twice the machines', (d) => d.put('n', s.n * 2)]] : [] };
        if (!s.tell) return { text: `**${num(t)} times** the work of one. Nobody has to be told, so more machines never make it slower.${s.write && !s.group ? ` But the line at the book ends at ${num(alone(s) / s.write)} times.` : ''}`, acts: s.n <= 32 ? [['Twice the machines', (d) => d.put('n', s.n * 2)]] : [] };
        if (b >= 64) return { text: `**${num(t)} times** the work of one. Here the top is beyond 64 machines: messages of ${ms(s.tell)} are cheap, but they are not free.`, acts: s.n < 64 ? [['All 64', (d) => d.put('n', 64)]] : [] };
        const quick = s.tell > .1 ? [['Messages four times as fast', (d) => d.put('tell', s.tell / 4)]] : [], far = best({ ...s, tell: s.tell / 4 });
        if (s.n > b) return { text: `**${num(t)} times** the work of one. ${many(b)} would do ${num(times({ ...s, n: b }))}: take ${count(s.n - b)} away, and more tickets get sold.`, bad: 1, acts: [put(b), ...quick] };
        if (s.n === b) return { text: `**${num(t)} times** the work of one, and this is the top.${quick.length ? ` Messages four times as fast move it only ${far >= 64 ? 'beyond 64' : `to ${far}`}, about twice as far.` : ''}`, acts: quick };
        return { text: `**${num(t)} times** the work of one. More machines still help, up to ${b}. After that, everybody waits for the messages.`, acts: [[`Go to the top: ${b}`, (d) => d.put('n', b)], ...quick] };
      },
      meters() { const s = shopOf(v), b = best(s); return [['The top', s.tell && !s.group && b < 64 ? many(b) : s.tell && !s.group ? 'beyond 64' : 'none'], ['Pairs that talk', s.tell ? count(pairs(s)) : '0'], ['Messages in a round', ms(chat(s)), chat(s) > SELL]]; },
      spots: () => spot,

      /* ---------- mission ---------- */
      mission: {
        name: 'Nobody waits any more', say: 'Before it sells, a machine looks at the seat plan. There is one plan, and they ask it one after another, 5 ms each.',
        tempt: '"Give every machine its own copy. Then nobody waits in line, and a message takes only a fraction of a millisecond."', goal: 'Find a number of machines where the copies are **slower** than the line at the one plan.',
        knobs: [{ kind: 'dial', id: 'n', name: 'Machines', value: 8, list: [2, 4, 8, 16, 24, 32, 48, 64], show: count }, { kind: 'dial', id: 'tell', name: 'A message', value: .2, list: [.1, .2, .4], show: ms }],
        check(q) { const a = round(oneShop(q)), c = copyShop(q), b = round(c); return b > a ? { ok: 'broken', said: `${q.n} copies need ${count(messages(c))} messages in every round. That takes **${ms(b)}**, and the line at the one plan only ${ms(a)}.` } : { ok: 'same', said: `With ${q.n} machines the copies are faster: ${ms(b)} for a round, and ${ms(a)} with the line at the one plan.` }; },
        watch: (q) => `${q.n} machines, once in line at the one plan, once with a copy for each. Which round is over first?`,
        hint: 'Twice the machines make the line twice as long. What do they do to the number of messages?',
        why: 'The line grows with the machines. The messages grow with the pairs: twice the machines are about four times the messages. So from some number on, telling everybody takes longer than waiting in turn. Faster messages only move that number further out.', breaks: { n: 48, tell: .2 },
      },
      stand(q) { st.open(fresh({ race: [oneShop(q), copyShop(q)], clock: 0 }), () => {}); },
      trial(q, instant) { const race = [oneShop(q), copyShop(q)], end = Math.max(...race.map(round)); st.play(fresh({ race, clock: 0 }), { do: [[0, (x) => { x.pace = end / clamp(end / 80, 3.2, 6); x.clock = 0; }]], secs: 1, live: (x, dt) => { if (x.clock >= end) return; const c = x.clock; x.clock = Math.min(end, c + dt * x.pace); for (const s of race) if (c < round(s) && x.clock >= round(s)) x.ring(x.clock >= end ? 'add' : 'hit'); if ((x.hush = (x.hush || 0) - dt) <= 0) { x.hush = .2; x.ring('step', x.clock / end, 'soft'); } }, until: (x) => x.clock >= end }, instant); },
      draw,
    };

    /* ---------- the drawing ---------- */
    /* a machine glides to its new place when the ring changes */
    function place(p, k, X, Y) { const q = seen.get(k); if (!q || p.still) { const c = [X, Y]; seen.set(k, c); return c; } const f = 1 - Math.exp(-p.dt * 7); q[0] += (X - q[0]) * f; q[1] += (Y - q[1]) * f; return q; }
    function ticket(g, X, Y, z) { g.fillStyle = '#F4F1E6'; if (z < 5) { g.fillRect(X - z, Y - z * .7, z * 2, z * 1.4); return; } g.beginPath(); g.roundRect(X - z, Y - z * .62, z * 2, z * 1.24, 2); g.fill(); g.strokeStyle = 'rgba(40,52,64,.75)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(X + z * .42, Y - z * .6); g.lineTo(X + z * .42, Y + z * .6); g.moveTo(X - z * .66, Y - z * .16); g.lineTo(X + z * .12, Y - z * .16); g.moveTo(X - z * .66, Y + z * .2); g.lineTo(X - z * .1, Y + z * .2); g.stroke(); }
    /* one ring, or a ring of small rings: o = { web: how many pairs to show, name: what stands in the middle } */
    function wheel(p, id, s, clock, [cx, cy], R, o = {}) {
      const list = crews(s), G = list.length, sin = G > 1 ? Math.sin(Math.PI / G) : 0, D = G > 1 ? R / (1 + .84 * sin) : 0, r = G > 1 ? D * sin * .84 : R, heads = []; let at = 0;
      const cap = p.mini ? 7 : p.slim ? 13 : 23, spots = list.map((m, i) => { const t = -Math.PI / 2 + i / G * Math.PI * 2, c = G > 1 ? [cx + Math.cos(t) * D, cy + Math.sin(t) * D] : [cx, cy], all = Array.from({ length: m }, (_, j) => { const u = -Math.PI / 2 + j / m * Math.PI * 2; return place(p, `${id}${at++}`, c[0] + Math.cos(u) * r, c[1] + Math.sin(u) * r); }); return { m, c, all, i }; }), d = Math.min(cap, G > 1 ? r * .4 : cap, size(s) > 1 ? r * Math.sin(Math.PI / size(s)) * .74 : cap);
      for (let k = at; seen.delete(id + k); k++);
      p.raw((g) => {
        for (const { m, all } of spots) {                                                     // who has told whom
          const q = now(s, clock, m), pairsAll = m * (m - 1) / 2, k = o.web !== undefined ? Math.min(pairsAll, o.web) : Math.min(pairsAll, q.told), full = Math.floor(k), light = clamp(5.5 / m, .1, .55), hot = o.web !== undefined ? o.web < pairsAll : q.told > 0 && q.told < m * (m - 1); g.lineWidth = m > 20 ? .8 : p.mini || G > 4 ? 1 : 1.5;
          for (let e = 0; e < full;) { const dist = 1 + Math.floor(e / m), end = Math.min(full, dist * m); g.beginPath(); for (; e < end; e++) { const [a, b] = message(e, m); g.moveTo(...all[a]); g.lineTo(...all[b]); } g.strokeStyle = css(blend(VIOLET, CORAL, clamp((dist - 1) / (m * .45))), light); g.stroke(); }
          if (hot) { const e = o.web !== undefined ? k : q.told, n = Math.min(Math.floor(e), Math.max(3, Math.round(m * .7))); g.lineWidth = p.mini ? 1.2 : 2; for (let j = 0; j < n; j++) { const [a, b] = message(Math.floor(e) - 1 - j, m); g.beginPath(); g.moveTo(...all[a]); g.lineTo(...all[b]); g.strokeStyle = css(CORAL, .85 * (1 - j / n)); g.stroke(); } const [a, b] = message(Math.min(m * (m - 1) - 1, Math.floor(e)), m), t = e % 1; heads.push([all[a][0] + (all[b][0] - all[a][0]) * t, all[a][1] + (all[b][1] - all[a][1]) * t]); }
        }
        for (const { m, c, all } of spots) {
          const q = now(s, clock, m), turn = q.sold >= 1 && q.wrote < m ? Math.floor(q.wrote) : -1; if (turn >= 0 && s.write) { g.strokeStyle = css(YELLOW, .9); g.lineWidth = p.mini ? 1.6 : G > 1 ? 2 : 3; g.beginPath(); g.moveTo(...all[turn]); g.lineTo(...c); g.stroke(); }
          all.forEach(([X, Y], j) => {                                                       // the machines: selling fills them, then the ticket waits for its turn at the book
            const own = s.each ? clamp(clock / s.each[j]) : q.sold, wait = turn >= 0 && j > turn && s.write, on = j === turn && s.write, done = q.sold >= 1 && !wait && !on; g.beginPath(); g.arc(X, Y, d, 0, 7); g.fillStyle = '#0D1823'; g.fill(); g.beginPath(); g.moveTo(X, Y); g.arc(X, Y, d, -Math.PI / 2, -Math.PI / 2 + own * Math.PI * 2); g.closePath(); g.fillStyle = css(on ? YELLOW : done ? [44, 66, 92] : WORK, wait ? .8 : 1); g.fill(); g.beginPath(); g.arc(X, Y, d, 0, 7); g.lineWidth = d > 9 ? 1.8 : 1; g.strokeStyle = css(on ? YELLOW : done ? [120, 150, 184] : [150, 184, 220], on ? 1 : .85); g.stroke();
            if (own >= 1 && !done) { const u = on ? q.wrote % 1 : 0; ticket(g, X + (c[0] - X) * u, Y + (c[1] - Y) * u, clamp(d * .62, 2, 13)); }
          });
          if (G > 1) { const z = Math.min(9, r * .26); g.fillStyle = css(turn >= 0 ? YELLOW : [176, 150, 72]); g.beginPath(); g.roundRect(c[0] - z, c[1] - z * .75, z * 2, z * 1.5, 2); g.fill(); }
        }
        g.fillStyle = '#fff'; for (const [X, Y] of heads) { g.beginPath(); g.arc(X, Y, p.mini ? 1.8 : G > 1 ? 2 : 3.2, 0, 7); g.fill(); }
      });
      if (G > 1 || p.mini && !s.write) return { d, r, spots }; const q = now(s, clock), w = p.mini ? 20 : p.slim ? 52 : 92, h = p.mini ? 14 : p.slim ? 42 : 60, hot = q.sold >= 1 && q.wrote < s.n && s.write;
      if (o.name === null) return { d, r, spots }; p.plate(id + 'book', cx - w / 2, cy - h / 2, w, h, { see: .94, r: p.mini ? 3 : 8, color: hot ? YELLOW : undefined }); if (!p.mini) { p.word(id + 'bn', cx, cy - h / 2 + (p.slim ? 17 : 21), o.web !== undefined ? 'pairs' : o.name || 'the book', { size: small(p), align: 'center', max: w - 6 }); p.word(id + 'bc', cx, cy + h / 2 - (p.slim ? 8 : 11), o.web !== undefined ? count(Math.floor(o.web)) : count(Math.floor(q.wrote)), { size: p.slim ? 17 : 24, weight: 700, align: 'center', color: hot ? YELLOW : PAPER }); } return { d, r, spots };
    }
    /* what a round is made of: a bar for each number of machines */
    function bars(p, x, bx, y, w, max) {
      const S = p.slim, s = small(p), H = S ? 15 : 19, gap = S ? 5 : 7, left = S ? 32 : 104, live = !x.over && x.web === undefined, list = [...x.rows.filter((r) => !live || r.n !== x.s.n || r.group !== x.s.group), ...(live ? [x.s] : [])].slice(-max), room = w - left - (S ? 66 : 76), X = (m) => room * m / x.span;
      list.forEach((r, i) => {
        const on = r === x.s || r.n === x.s.n && r.group === x.s.group, t = on && live ? Math.min(x.clock, round(r)) : round(r), Y = y + i * (H + gap), a = Math.min(t, r.sell), b = clamp(t - r.sell, 0, line(r)), c = clamp(t - r.sell - line(r), 0, chat(r)), k = `r${r.n}${r.group}${r.tell ? 't' : ''}`; const G = crews(r).length; p.word(k + 'n', bx + left - 9, Y + H / 2 + s * .36, G > 1 ? (S ? `${G}x${size(r)}` : `${G} groups of ${size(r)}`) : S ? String(r.n) : many(r.n), { size: s, align: 'right', color: on ? PAPER : SUB, weight: on ? 650 : 500 }); let at = bx + left; [[a, WORK], [b, YELLOW], [c, CORAL]].forEach(([m, color], j) => { const W = X(m); if (W > .3) p.bar(k + j, at, Y, W, H, { color, r: 2.5, a: on ? 1 : .62 }); at += W; }); p.word(k + 'm', at + 8, Y + H / 2 + s * .36, ms(t), { size: s, color: on ? PAPER : SUB, weight: on ? 650 : 500 });
      });
    }
    /* the curve, drawn by the runs. After the top it is coral */
    function curve(p, x, X, Y, W, H) {
      const S = p.slim, s = small(p), high = x.high, tx = (S ? [1, 32, 64] : [1, 16, 32, 48, 64]).map((n) => [n, String(n)]), step = high > 40 ? 20 : high > 18 ? 10 : high > 9.5 ? 5 : 2, ty = Array.from({ length: Math.floor(high / step) + 1 }, (_, i) => [i * step, String(i * step)]), far = Math.max(1, ...x.pts.map(([n]) => n)), l = [], span = (f, a, b) => Array.from({ length: 97 }, (_, i) => { const n = a + (b - a) * i / 96; return [n, f(n)]; });
      if (x.ideal) l.push({ pts: [[0, 0], [64, 64]], color: SUB, dash: 1, width: 1.4, a: .6 }); if (x.old) l.push({ pts: span((n) => law(n, x.old.a, x.old.b), 0, 64), color: x.four ? CORAL : SUB, dash: 1, width: 1.6, a: .7 });
      const bend = (f, to, peak, o = {}) => { l.push({ pts: span(f, 0, Math.min(to, peak)), color: BLUE, fill: o.dash ? 0 : 1, ...o }); if (to > peak) l.push({ pts: span(f, peak, to), color: CORAL, fill: o.dash ? 0 : 1, ...o }); };
      for (const c of x.curves) bend((n) => law(n, c.a, c.b), c.all ? 64 : far, top(c.a, c.b)); if (x.four) { const g = x.s.group || 4, o = x.s.group ? x.s : fours(1); bend((n) => n / g * times({ ...o, n: g }), 64, Infinity); } if (x.fit) bend((n) => law(n, x.fit.a, x.fit.b), 64, top(x.fit.a, x.fit.b), { dash: 1, width: 2.4 });
      const g = plot(p, 'pl', X, Y, W, H, { xs: [0, 64], ys: [0, high], tx, ty, names: ['machines', S ? 'times one' : 'times the work of one machine'], curves: l, dot: x.dot, lines: [...(x.wall ? [{ y: 51, color: YELLOW }] : []), ...(x.mark ? [{ x: x.mark, color: YELLOW }] : [])] });
      p.raw((c) => { for (const [n, t] of x.pts) { c.fillStyle = css(x.fit && n > 8 ? YELLOW : PAPER); c.beginPath(); c.arc(g.x(n), g.y(t), S ? 2.8 : 4, 0, 7); c.fill(); c.strokeStyle = 'rgba(4,8,13,.8)'; c.lineWidth = 1; c.stroke(); } });
      if (x.wall) p.word('wall', g.x(0) + 10, g.y(51) - 7, S ? 'the wall: 51' : 'the wall: 51 times', { size: s, color: YELLOW, weight: 650 }); if (x.mark) p.word('mark', g.x(x.mark) + 7, g.y(0) - 9, S ? `top: ${x.mark}` : `the top: ${x.mark}`, { size: s, color: YELLOW, weight: 650 });
      if (!S && x.old && !x.four && !x.fit) p.word('old', g.x(high * (1 - x.old.a) / (1 - x.old.a * high)) + 12, g.y(high) + s + 5, 'without the copies', { size: s }); if (!S && x.four && x.curves.length + (x.old ? 1 : 0)) p.word('old', g.x(64) - 8, g.y(0) - 30, 'everybody tells everybody', { size: s, align: 'right', color: CORAL });
    }
    const phase = (s, t) => { const q = now(s, t); return t >= round(s) ? ['the round is over', SUB] : q.sold < 1 ? ['selling', BLUE] : q.wrote < size(s) ? ['in line for the book', YELLOW] : ['telling the others', CORAL]; };

    function draw(p) {
      const x = st.x; if (!x) return; const { w, h, slim: S, mini: M } = p, s = small(p); spot = [];
      if (M) { const R = h * .37; wheel(p, 'm', x.s, x.clock, [R + 17, h / 2], R); curve(p, x, h + 6, 14, w - h - 18, h - 28); return; }
      if (x.race) { race(p, x); return; }
      const R = S ? clamp((h - 114) / 2, 46, 63) : Math.min(h / 2 - 52, 186), C = S ? [80, R + 35] : [R + 66 + clamp((w - 880) * .25, 0, 40), h / 2 + 12], full = x.web !== undefined, on = wheel(p, 'w', x.s, x.clock, C, R, full ? { web: x.web } : {}), [ph, pc] = phase(x.s, x.clock), G = crews(x.s).length;
      p.word('n', S ? 6 : 14, S ? 15 : 28, S && x.s.n > 1 ? `${x.s.n} machines` : many(x.s.n), { size: S ? 14 : 19, weight: 700, color: PAPER }); if (!S) { p.word('ph', 14, 50, full ? 'who talks to whom' : ph, { size: s, color: full ? VIOLET : pc, weight: 600 }); if (x.s.tell) { const q = now(x.s, x.clock); p.word('ms', 14, h - 31, full ? `${count(pairs(x.s))} pairs` : `${count(Math.floor(q.told) * G)} messages`, { size: 19, weight: 700, color: CORAL }); p.word('mp', 14, h - 11, full ? 'both ways: a message each' : `between ${count(pairs(x.s))} pairs`, { size: s }); } }
      if (x.asks !== undefined) p.raw((g) => { const u = (x.now - 0) % 2.2, a = on.spots; g.strokeStyle = css(YELLOW, .8); g.lineWidth = 1.6; for (const { c } of a) { const f = clamp(u / .9), b = clamp((u - 1) / .9), from = b ? 1 - b : 0; g.beginPath(); g.moveTo(...C); g.lineTo(C[0] + (c[0] - C[0]) * (b ? from : f), C[1] + (c[1] - C[1]) * (b ? from : f)); g.stroke(); } }); if (x.asks !== undefined) badge(p, S ? '?' : 'two seats?', C[0], C[1], { back: YELLOW });
      if (S) {
        curve(p, x, 176, 2, w - 182, Math.min(166, h - 70)); if (x.look === 'fit') chips(p, x, 8, h - 44, w - 16, 41); else { bars(p, x, 2, h - 58, w - 6, 2); legend(p, 'lg', 8, h - 7, [['selling', WORK], ['in line', YELLOW], ...(x.s.tell || x.old ? [['messages', CORAL]] : [])]); }
      } else {
        const X = C[0] + R + 48, W = w - X - 14; if (x.look === 'fit') chips(p, x, X, 34, W, 54); else { const names = [['selling', WORK], ['in line for the book', YELLOW], ...(x.s.tell || x.old ? [['messages', CORAL]] : [])]; legend(p, 'lg', Math.min(X + 104, w - names.reduce((a, [t]) => a + p.text(t, s) + s * 2.1, 0)), 26, names); bars(p, x, X, 42, W, 5); } const Y = x.look === 'fit' ? 112 : 178; curve(p, x, X, Y, W, h - Y - 8);
      }
      const z = S ? 26 : 46; if (G === 1) spot.push({ id: 'book', label: 'The book', x: C[0] - z, y: C[1] - z * .8, w: z * 2, h: z * 1.6 }); const [X, Y] = on.spots[0].all[0], q = Math.max(13, on.d + 3); spot.push({ id: 'one', label: 'A machine', x: X - q, y: Y - q, w: q * 2, h: q * 2, round: 1 });
    }
    /* what the tests say: two shares, and the top that follows from them */
    function chips(p, x, X, Y, W, H) { const f = x.fit, gap = p.slim ? 16 : 26, cw = (W - gap * 2) / 3, t = f && top(f.a, f.b); p.word('from', X, Y - 10, f ? `from ${x.pts.length > 6 && !(x.test === ROUGH && x.mark) ? 'the first six' : count(x.pts.length)} tests` : `${count(x.pts.length)} of 6 tests`, { size: small(p), color: f ? YELLOW : SUB, weight: 600 }); sum(p, 'f', Y, [['in line', f ? pct(f.a) : '?', { warm: 0 }], ['a message', f ? pct(f.b) : '?'], ['the top', f ? (Number.isFinite(t) ? String(Math.round(t)) : 'none') : '?', { on: x.mark ? 1 : 0, bad: f && !Number.isFinite(t) ? 1 : 0 }]], ['', ''], { w: cw, h: H, gap, x: X }); }
    /* the mission: two shops on one clock */
    function race(p, x) {
      const { w, h, slim: S } = p, s = small(p), R = S ? clamp((h - 124) / 2, 38, 58) : Math.min(h * .3, 142), end = Math.max(...x.race.map(round)), over = x.clock >= end;
      x.race.forEach((q, i) => {
        const cx = w * (i ? .755 : .245), cy = S ? R + 36 : R + 58, t = Math.min(x.clock, round(q)), by = S ? h - 60 + i * 34 : h - 58, first = over && round(q) < end; p.word('t' + i, S ? cx : cx, S ? 16 : 26, i ? (S ? 'a copy for each' : 'a copy on every machine') : 'one plan for all', { size: S ? 14 : 18, weight: 650, align: 'center', color: first ? YELLOW : PAPER }); wheel(p, 'q' + i, q, x.clock, [cx, cy], R, i ? { name: null } : { name: 'the plan' });
        const left = S ? 8 : cx - w * .215, W = S ? w - 90 : w * .43 - 84, Z = (m) => W * m / end, parts = [[Math.min(t, SELL), WORK], [clamp(t - SELL, 0, line(q)), YELLOW], [clamp(t - SELL - line(q), 0, chat(q)), CORAL]]; let at = left; if (S) p.word('b' + i, left, by, i ? 'copies' : 'one plan', { size: s, color: first ? YELLOW : SUB }); parts.forEach(([m, color], j) => { const L = Z(m); if (L > .3) p.bar(`b${i}${j}`, at, by + (S ? 6 : 0), L, S ? 13 : 20, { color, r: 2.5 }); at += L; }); p.word('m' + i, at + 8, by + (S ? 18 : 15), ms(t), { size: S ? 14 : 17, weight: 650, color: first ? YELLOW : PAPER });
      });
      if (!S) legend(p, 'lg', w * .245 - w * .215, h - 12, [['selling', WORK], ['in line for the plan', YELLOW], ['messages', CORAL]]);
    }
    return scene;
  },
};
