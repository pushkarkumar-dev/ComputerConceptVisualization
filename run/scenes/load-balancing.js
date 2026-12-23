/* Load balancing as chips that somebody deals onto stacks. A chip is a request, a stack is the line of a server, and the chip at the bottom sinks
   into the server while it is being served. Who gets the next chip comes from run/sims/crowd.js, and so does everything else in the picture. */
import { createStory, proves, badge, small } from '../kit.js';
import { clamp, lerp, ease, css, blend, count, YELLOW, BLUE, CORAL, PAPER, SUB, TEAL } from '../pen.js';
import { Crowd } from '../sims/crowd.js';
import { ride, go, once } from '../sims/pipe.js';

const N = 6, MEAN = 200, LOAD = .75, SLOW = 2, TIMES = 3, LATE = 1000, FLY = .44, SEED = 243, HERD = 293;      // of 400 runs, the two whose numbers are closest to the middle
const line = (o) => new Crowd({ n: N, mean: MEAN, load: LOAD, seed: SEED, ...o }), wide = (o) => new Crowd({ n: 24, mean: MEAN, load: .9, seed: 1, ...o }), board = (o) => line({ old: 1000, seed: HERD, ...o });
const time = (n) => (n < 995 ? `${Math.round(n)} ms` : `${(n / 1000).toFixed(n < 9950 ? 1 : 0)} s`), low = (l) => l.indexOf(Math.min(...l)), sum = (l) => l.reduce((a, b) => a + b, 0);

/* ---------- a run with a picture ---------- */
function fresh(sim, view = {}) { const x = { sim, pace: 500, speed: 0, fronts: 1, cap: 13, loose: [], pops: [], looks: null, rang: 0, ...view }; for (const s of sim.servers) for (const r of s.q) r.u = 1; x.cap = fit(x); return listen(x); }
const fit = (x) => Math.max(x.sim.n < 10 ? 8 : 13, x.sim.longest + 2.3);
function listen(x) {
  const w = x.sim; w.hear = (k, r) => {
    const t = x.t ?? 0; if (k === 'came') { r.u = 0; r.f = r.id % x.fronts; x.looks = { t, asked: r.asked, to: r.s }; if (x.ring && t - x.rang > .12) { x.rang = t; x.ring('step', r.s / (w.n - 1), 'plain'); } }
    if (k === 'done') { if (r.u < 1) x.loose.push(r); else x.pops.push({ t, i: r.s, bad: r.bad, late: r.took > LATE }); if (x.pops.length > 40) x.pops.shift(); } if (k === 'board') { x.flash = t; x.ring?.('note', .8); }
  }; return x;
}
function flow(x, dt) {
  ride(x, dt); const s = x.sim, land = dt / clamp(FLY - x.speed / 4600, .2, FLY); for (const q of s.servers) for (let i = Math.max(0, q.q.length - 60); i < q.q.length; i++) { const r = q.q[i]; if (r.u < 1) r.u = Math.min(1, r.u + land); }
  x.loose = x.loose.filter((r) => { r.u += land; if (r.u < 1) return true; x.pops.push({ t: x.t, i: r.s, bad: r.bad, late: r.took > LATE }); return false; }); x.cap += (fit(x) - x.cap) * (1 - Math.exp(-dt * 4)); if (x.t - (x.pops[0]?.t ?? x.t) > 1) x.pops.shift();
}
const swap = (x, sim, view = {}) => { Object.assign(x, { sim, loose: [], pops: [], looks: null, ...view }); for (const s of sim.servers) for (const r of s.q) r.u ??= 1; listen(x); return {}; };

/* like go, and it waits until every chip has landed */
const flying = (x) => x.loose.length > 0 || x.sim.servers.some((q) => q.q.some((r) => r.u < 1)), deal = (...a) => { const s = go(...a); return { ...s, until: (x) => s.until(x) && !flying(x) && Math.abs(fit(x) - x.cap) < .05 }; };

/* ---------- what the simulation says ---------- */
const lines = (s) => s.servers.map((q) => q.q.length), rest = (s, i) => sum(s.servers[i].q.map((r, k) => (k ? r.work * (s.faults[i] || 1) : Math.max(0, r.need - (s.t - r.on)))));
const T0 = 3000, T1 = 9000, first = once(() => line({}).run(T0)), turned = (rule) => { const s = line({}).run(T0).fault(SLOW, TIMES).mark(); s.rule = rule; return s; }, after = (rule) => turned(rule).run(T1 - T0), TURN = once(() => after('turn')), LEAST = once(() => after('least')), share = (s) => Math.round(100 * s.servers[SLOW].got / s.came);
/* every request that comes from a to b, until the last one of them has its answer */
const fair = (sim, ms) => { const l = []; sim.hear = (k, r) => { if (k === 'came') l.push(r); }; sim.run(ms); const n = l.length; for (let i = 0; i < 90 && l.slice(0, n).some((r) => r.took === undefined); i++) sim.run(1000); return Math.round(sum(l.slice(0, n).map((r) => r.took)) / n); };
const SLOWED = once(() => Object.fromEntries(['turn', 'least', 'two'].map((rule) => [rule, fair(turned(rule), T1 - T0)]))), OLD = once(() => Object.fromEntries(['turn', 'least', 'two'].map((rule) => { const s = board({}).run(2000); s.rule = rule; return [rule, fair(s, 7000)]; })));
const DICE = once(() => wide({ rule: 'random' }).run(10000)), MELT = once(() => { const s = wide({ rule: 'random' }).run(10150); s.rule = 'two'; return s.run(5000); }), LOOKS = once(() => [['random'], ['two', 2], ['two', 3], ['least']].map(([rule, d]) => { const s = wide({ rule, d: d ?? 2 }).run(20000).mark().run(60000); return Math.round(s.average); }));
const FIRST = once(() => { const s = board({}).run(2000), b = [...s.board]; s.rule = 'least'; s.mark().run(999); return { b, to: low(b), got: s.servers.map((q) => q.got), came: s.came, lines: lines(s) }; }), THIRD = once(() => { const s = board({}).run(2000); s.rule = 'least'; s.run(2000).mark(); const b = [...s.board]; s.run(999); return { to: low(b), got: Math.max(...s.servers.map((q) => q.got)), came: s.came, all: sum(lines(s)), idle: s.idle, longest: s.longest }; }), top = (rule) => { const s = board({}).run(2000); let m = 0; s.rule = rule; s.hear = () => { m = Math.max(m, s.longest); }; s.run(7000); return m; }, RUNS = once(() => top('least')), PAIR = once(() => top('two'));
const pick = (l, v) => l.reduce((b, n, i) => (Math.abs(Math.log(n / v)) < Math.abs(Math.log(l[b] / v)) ? i : b), 0), idle = (n) => (n === 1 ? 'one server has' : `${n} servers have`);

const CHAPTERS = [
  { name: 'Everybody in turn', hook: 'Six servers do the work, and somebody has to deal it out. What is fair?', start: () => fresh(line({ even: true })), live: flow, steps: [
    { t: 'Like dealing cards', s: 'A chip is a request. The balancer gives the next one to the next server, and the server works through its stack from below.', ...deal(210, (x) => x.sim.came >= 12), is: (x) => x.sim.servers.every((q) => q.got === 2) && x.sim.longest <= 1 },
    { t: 'No two are the same', s: () => `Real requests come at random moments, and some need longer. Server ${lines(first()).indexOf(first().longest) + 1} has ${first().longest} now, and ${idle(first().idle)} nothing to do.`, ...deal(520, () => false, (x) => ({ ...swap(x, line({})), stopAt: T0, aim: (x) => x.sim.t >= T0, sharp: 1 })), is: (x) => x.sim.longest >= 4 && x.sim.longest === first().longest && x.sim.idle === first().idle },
    { t: 'One gets slow', bad: 1, key: 1, s: () => `${TURN().open(SLOW)} requests. In turn, it gets as many as the others. It cannot do so many, so its line grows without end.`, ...deal(1000, (x) => x.sim.t >= T1, (x) => { x.sim.fault(SLOW, TIMES).mark(); return { stopAt: T1, sharp: 1 }; }), is: (x) => x.sim.open(SLOW) === TURN().open(SLOW) && x.sim.open(SLOW) === x.sim.longest,
      ask: { q: 'Server 3 gets slow: each request takes three times as long. How many stand in its line after 6 seconds?', options: [{ t: 'About 3', no: 'Its work gets three times as long, not its line.' }, { t: 'About 6', no: 'Almost 4 come each second. It can do fewer than 2.' }, { t: 'About 14' }], right: () => pick([3, 6, 14], TURN().open(SLOW)) } },
    { t: 'It does not look', bad: 1, s: () => `The last one in this line has to wait ${Math.round(rest(TURN(), SLOW) / 1000)} seconds. Next to it, ${idle(TURN().idle)} nothing to do.`, ...deal(160, (x) => x.sim.t >= T1 + 260), is: (x) => rest(x.sim, SLOW) > 6000 && x.sim.rule === 'turn' },
  ] },
  { name: 'Look before you deal', hook: 'What if the balancer looked at the stacks before it deals?', start: () => fresh(turned('least')), live: flow, steps: [
    { t: 'The shortest line', s: 'Back to the moment when server 3 gets slow. Now the balancer counts all lines, and the next request goes to the shortest one.', ...deal(120, (x) => x.sim.came >= 12), is: (x) => x.sim.rule === 'least' && x.sim.came >= 12 },
    { t: 'It finds the slow one', key: 1, s: () => `Only ${share(LEAST())}. A slow server keeps each request longer, so its line looks longer, and the next one goes somewhere else.`, ...deal(1000, (x) => x.sim.t >= T1, { stopAt: T1, sharp: 1 }), is: (x) => share(x.sim) === share(LEAST()) && share(x.sim) < 11,
      ask: { q: 'Nobody tells the balancer that server 3 is slow. How many of 100 requests does server 3 get now?', options: [{ t: '17, as before', no: 'Then its line would grow without end again.' }, { t: 'About 8' }, { t: 'None', no: 'When its line is the shortest, it gets the next one.' }], right: () => { const n = share(LEAST()); return n < 1 ? 2 : pick([17, 8], n); } } },
    { t: 'The same requests', s: () => `The very same requests, with server 3 equally slow: in turn ${count(SLOWED().turn)} ms on average, with the shortest line ${count(SLOWED().least)}.`, do: [[0, (x) => { x.pace = 160; x.halt = false; x.aim = null; x.stopAt = undefined; x.table = { t: x.t, rows: [['in turn', SLOWED().turn], ['shortest line', SLOWED().least]], title: 'one request takes, on average' }; }]], secs: 2.8, is: () => SLOWED().least * 2 < SLOWED().turn },
  ] },
  { name: 'Two looks are enough', hook: 'Six stacks are quickly counted. But what if there are hundreds?', start: () => fresh(wide({ rule: 'random' }).run(9700)), live: flow, steps: [
    { t: 'Throw dice', bad: 1, s: () => `24 servers now, and nobody looks: each request goes to a random one. The longest line has ${DICE().longest}, and ${idle(DICE().idle)} nothing to do.`, ...deal(110, (x) => x.sim.t >= 10000, { stopAt: 10000, sharp: 1 }), is: (x) => x.sim.longest === DICE().longest && x.sim.idle === DICE().idle },
    { t: 'Draw two', s: 'Now draw two at random and look only at these. The shorter one gets the request, and the next request draws two others.', ...deal(27, (x) => x.sim.t >= 10150, (x) => { x.sim.rule = 'two'; return { stopAt: 10150, sharp: 1 }; }), is: (x) => x.looks.asked.length === 2 && x.sim.rule === 'two' },
    { t: 'The towers melt', key: 1, s: () => `Only ${MELT().longest}. A request lands in a long line only if both servers that it draws have a long line. That is rare.`, ...deal(850, (x) => x.sim.t >= 15150, { stopAt: 15150, sharp: 1 }), is: (x) => x.sim.longest === MELT().longest && x.sim.longest * 2 < DICE().longest,
      ask: { q: 'Every request looks at two servers from now on. The longest line has 18. How long is it 5 seconds later?', options: [{ t: 'Still about 18', no: 'New requests stay away from it, so it gets shorter.' }, { t: 'About 12', no: 'One more look does more than that.' }, { t: 'About 6' }], right: () => pick([18, 12, 6], MELT().longest) } },
    { t: 'And with three?', s: () => `The second look saves ${count(LOOKS()[0] - LOOKS()[1])} ms on average. The third one saves only ${LOOKS()[1] - LOOKS()[2]} more.`, do: [[0, (x) => { x.pace = 60; x.halt = false; x.aim = null; x.stopAt = undefined; x.table = { t: x.t, rows: [['random', LOOKS()[0]], ['best of 2', LOOKS()[1]], ['best of 3', LOOKS()[2]], ['all 24', LOOKS()[3]]], title: 'one request takes, on average' }; }]], secs: 3, is: () => LOOKS()[0] - LOOKS()[1] > 5 * (LOOKS()[1] - LOOKS()[2]) },
  ] },
  { name: 'The herd', hook: 'One balancer is not enough any more. Now four of them share the six servers.', start: () => fresh(board({}).run(1100), { fronts: 4 }), live: flow, steps: [
    { t: 'Numbers on a board', s: 'No balancer sees what the others send. So once a second, the servers write the length of their lines on a board.', ...deal(230, (x) => x.sim.t >= 2000, { stopAt: 2000.01, sharp: 1 }), is: (x) => x.sim.renewed === 2000 && low(x.sim.board) === FIRST().to },
    { t: 'All of them at once', bad: 1, key: 1, s: () => `To server ${FIRST().to + 1}, all ${FIRST().got[FIRST().to]} of them. Everybody reads the same old number, and nobody sees the crowd.`, ...deal(250, (x) => x.sim.t >= 2999, (x) => { x.sim.rule = 'least'; x.sim.mark(); return { stopAt: 2999, sharp: 1 }; }), is: (x) => x.sim.servers[FIRST().to].got === FIRST().came && x.sim.idle === N - 1,
      ask: { q: 'The board is new: server 5 has the fewest. The next one comes in a second. Where do the requests go until then?', options: [{ t: 'To all six servers', no: 'All four balancers follow the same rule.' }, { t: 'Half of them to server 5', no: 'Why should the other half go somewhere else?' }, { t: 'All of them to server 5' }], right: () => (FIRST().got[4] === FIRST().came ? 2 : FIRST().got[4] * 3 > FIRST().came ? 1 : 0) } },
    { t: 'The herd turns', bad: 1, s: () => `Two boards later server ${THIRD().to + 1} is empty, and all ${THIRD().got} run there. ${THIRD().all} requests stand in ${N - THIRD().idle} lines, and ${THIRD().idle} servers have nothing to do.`, ...deal(560, (x) => x.sim.t >= 4999, { stopAt: 4999, sharp: 1 }), is: (x) => x.sim.longest === THIRD().longest && x.sim.idle === THIRD().idle && THIRD().got === THIRD().came },
    { t: 'Two again', key: 1, s: () => `Only ${PAIR()}. The shortest line only gets the requests that draw it, and the others go somewhere else. No herd.`, ...deal(1000, (x) => x.sim.t >= 9000, (x) => { const s = board({}).run(2000); s.rule = 'two'; return { ...swap(x, s), stopAt: 9000, sharp: 1 }; }), is: (x) => x.sim.rule === 'two' && PAIR() * 2 < RUNS() && x.sim.longest <= PAIR(),
      ask: { q: 'The same requests and the same old board. But each balancer draws two servers and takes the smaller number. The longest line now?', options: [{ t: 'About 19 again', no: 'Two balancers rarely draw the same two servers.' }, { t: 'About 9' }, { t: 'About 3', no: 'That takes numbers that are true at this moment.' }], right: () => pick([19, 9, 3], PAIR()) } },
    { t: 'Neither best nor worst', s: 'In turn fails with a slow server, the shortest line with old numbers. Best of two wins neither race, and it loses neither.', do: [[0, (x) => { const a = SLOWED(), b = OLD(); x.pace = 200; x.halt = false; x.aim = null; x.stopAt = undefined; x.table = { t: x.t, two: ['one server is slow', 'the numbers are 1 second old'], rows: [['in turn', a.turn, b.turn], ['shortest line', a.least, b.least], ['best of two', a.two, b.two]] }; }]], secs: 3.2, is: () => { const a = SLOWED(), b = OLD(); return a.least < a.two && a.two < a.turn && b.turn < b.two && b.two < b.least; } },
  ] },
];
export const story = proves(CHAPTERS);

/* ---------- mission: the fewest open requests and a broken server ---------- */
const FAULTS = { slow: 3, stuck: 'dead', error: 'error' }, JOB = { fault: 'slow', load: .75 }, hurt = (q) => line({ rule: 'least', load: q.load }).run(1000).fault(SLOW, FAULTS[q.fault]).mark(), RULES = { turn: 'in turn', random: 'random', least: 'shortest line', two: 'best of two' };

export default {
  id: 'load-balancing', rule: 'Look at the lines before you send a request. Two random looks do nearly as much as looking at all.', made: 'A simulation with random arrivals, up to real time. A request needs 200 ms on average',
  create({ ring, mini }) {
    const st = createStory(CHAPTERS, { ring }); let v = {}, sick = {}, spot = [];
    const live = (x, dt) => flow(x, dt), memo = new Map(), faults = () => ({ ...(v.slow > 1 ? { [SLOW]: v.slow } : {}), ...sick });
    const make = () => new Crowd({ n: N, mean: MEAN, load: v.load / 100, rule: v.how, old: v.old, seed: 5, faults: faults() });
    const measure = () => { const k = JSON.stringify([v, sick]); if (!memo.has(k)) { const s = make().run(8000).mark(); let top = 0; s.hear = () => { top = Math.max(top, s.longest); }; const from = lines(s); s.run(40000); const grow = s.servers.findIndex((q, i) => q.q.length - from[i] > 25); memo.set(k, { avg: s.average, top, grow, share: 100 * s.servers[SLOW].got / s.came, errors: 100 * s.errors / s.came }); } return memo.get(k); };
    /* how much of their usual work can the six do now? If more comes, every rule loses */
    const power = () => { const f = faults(); return Math.round(100 * sum(Array.from({ length: N }, (_, i) => (f[i] > 1 ? 1 / f[i] : 1))) / N); }, over = () => !Object.values(faults()).includes('error') && v.load > power();
    const begin = (warm = 3000) => { const old = st.x, s = make().run(warm); st.open(fresh(s, { pace: 520, fronts: v.old ? 4 : 1, free: 1, cap: old?.cap ?? 13 }), live); };
    if (mini) { const s = new Crowd({ n: 7, mean: 200, load: .8, rule: 'two', seed: 3 }).run(4000); st.open(fresh(s, { pace: 300, free: 1 }), (x, dt) => { flow(x, dt); const k = Math.floor(x.t / 6) % 3; x.sim.rule = ['two', 'random', 'turn'][k]; }); }
    const mean = (s) => { const l = s.took.slice(-40); return l.length ? sum(l) / l.length : 0; };
    const scene = {
      chapters: st.chapters, follow: st.follow, tick: st.tick, get rest() { return st.rest; }, close: 'Look at two servers: not at none, and not at all of them. Envoy’s rule of the fewest requests does exactly that.',
      facts() { const x = st.x, s = x.sim; return x.fronts > 1 && !x.table ? [['Board', `${((s.t - s.renewed) / 1000).toFixed(1)} s old`], ['Longest line', String(s.longest)]] : [['A request takes', mean(s) ? time(mean(s)) : 'not yet'], ['Longest line', String(s.longest)]]; },

      lead: 'Change the rule, slow server 3 down, or let the numbers get old. Press a stack to break its server.',
      knobs: [
        { kind: 'dial', id: 'load', name: 'Busy', value: 75, list: [30, 50, 60, 75, 85, 90, 95], show: (n) => `${n}%` }, { kind: 'dial', id: 'slow', name: 'Server 3', value: 3, list: [1, 2, 3, 5, 10], show: (n) => (n === 1 ? 'normal' : `${n}x slower`) }, { kind: 'dial', id: 'old', name: 'Numbers', value: 0, list: [0, 100, 300, 1000, 3000], show: (n) => (n ? `${n / 1000} s old` : 'live') },
        { kind: 'pick', id: 'how', name: 'Who gets the next one?', value: 'turn', options: [['turn', 'in turn'], ['random', 'random'], ['least', 'shortest line'], ['two', 'best of two']] },
        { kind: 'try', name: 'The herd', what: 'shortest line, old numbers', set: { how: 'least', old: 1000, slow: 1 } }, { kind: 'try', name: 'Two and old numbers', what: 'the same board, no herd', set: { how: 'two', old: 1000, slow: 1 } }, { kind: 'try', name: 'Six equal servers', what: 'in turn is good enough', set: { how: 'turn', old: 0, slow: 1 } },
      ],
      free(q) { v = { ...q }; sick = {}; begin(); }, set(q, id) { v = { ...q }; if (id === 'slow') delete sick[SLOW]; begin(id === 'load' ? 5000 : 3000); },
      press(id) {
        const i = +id.slice(1), s = st.x.sim; if (!(i >= 0) || i >= s.n) return undefined; const f = s.faults[i], put = (g) => () => { if (g) sick[i] = g; else { delete sick[i]; if (i === SLOW && v.slow > 1) sick[i] = 1; } s.fault(i, g); };
        return { name: `Server ${i + 1}`, what: `${s.open(i) === 1 ? 'One request' : `${s.open(i)} requests`} in its line, and ${s.servers[i].got} came so far. ${f === 'error' ? 'It answers with errors, at once.' : f > 1 ? `Each one takes ${f} times as long.` : 'It works well.'}`, acts: f && f !== 1 ? [['Repair it', put(0)], ...(f === 'error' ? [] : [['Let it fail', put('error')]])] : [['Make it slow', put(5)], ['Let it fail', put('error')]] };
      },
      tell() {
        const m = measure(), a = `**${time(m.avg)}**`, f = faults(), bad = Object.values(f).includes('error'); if (bad) return { text: `A server that fails is quick. Errors: **${Math.round(m.errors)}%** of all answers${v.how === 'least' || v.how === 'two' ? ', because its line is always short.' : '.'}`, bad: 1, acts: [[v.how === 'least' ? 'In turn' : 'Shortest line', (d) => d.put('how', v.how === 'least' ? 'turn' : 'least')]] };
        if (over()) return { text: `The six servers can do only **${power()}%** of their usual work now, and ${v.load}% comes. All lines grow, and no rule can help.`, bad: 1, acts: [['Less work', (d) => d.put('load', 75)], ...(v.slow > 1 ? [['Server 3 normal', (d) => d.put('slow', 1)]] : [])] };
        if (m.grow >= 0) return { text: `${v.how === 'turn' ? 'In turn' : v.how === 'random' ? 'With dice' : 'Like this'}, server ${m.grow + 1} gets more than it can do. **Its line grows without end**, and the others have time.`, bad: 1, acts: [['Shortest line', (d) => d.put('how', 'least')], ['Best of two', (d) => d.put('how', 'two')]] };
        if (v.how === 'least' && v.old) return { text: `Everybody reads the same numbers, and they are ${v.old / 1000} s old. The lines get up to **${m.top}** long, and a request takes ${a}.`, bad: v.old >= 300, acts: [['Best of two', (d) => d.put('how', 'two')], ['Live numbers', (d) => d.put('old', 0)]] };
        if (v.how === 'least') return { text: `The balancer looks at all six. A request takes ${a}${v.slow > 1 ? `, and slow server 3 gets ${Math.round(m.share)}% of them.` : '.'} Nothing is faster, as long as the numbers are true.`, acts: [['Old numbers', (d) => d.put('old', 1000)], ['Best of two', (d) => d.put('how', 'two')]] };
        if (v.how === 'two') return { text: `Two looks for each request. It takes ${a}, and the longest line had ${m.top}.${v.slow > 1 ? ` Slow server 3 gets ${Math.round(m.share)}%.` : ''}`, acts: [['Shortest line', (d) => d.put('how', 'least')], v.old ? ['Live numbers', (d) => d.put('old', 0)] : ['Old numbers', (d) => d.put('old', 1000)]] };
        return { text: `${v.how === 'turn' ? 'In turn needs no numbers at all.' : 'Dice need no numbers, but they make lines by accident.'} A request takes ${a}, and the longest line had ${m.top}.`, acts: [['Slow server 3', (d) => d.put('slow', 3)], ['Shortest line', (d) => d.put('how', 'least')]] };
      },
      meters() { const m = measure(), s = st.x.sim; const bad = over() || m.grow >= 0; return [['A request takes', bad ? 'ever longer' : time(m.avg), bad || m.avg > LATE], ['Longest line', String(s.longest), s.longest > 12], ['Server 3 gets', `${Math.round(m.share)}%`]]; },
      spots: () => spot,

      mission: {
        name: 'The rule that finds slow servers', say: 'The shortest line stays away from a slow server. Does it stay away from a broken one too?', tempt: '"Always send to the server with the fewest open requests. If one has a problem, its line gets long, and nobody goes there."', goal: 'Find a problem that pulls the requests to the broken server.',
        knobs: [{ kind: 'pick', id: 'fault', name: 'Server 3', value: 'slow', options: [['slow', 'takes 3 times as long'], ['stuck', 'never answers'], ['error', 'fails after 1 ms']] }, { kind: 'dial', id: 'load', name: 'How busy are the servers?', value: .75, list: [.5, .6, .75, .9], show: (n) => `${Math.round(n * 100)}%` }],
        check(q) { const w = { ...JOB, ...q }, s = hurt(w).run(8000), got = s.servers[SLOW].got, pct = Math.round(100 * got / s.came); return got * N > s.came * 1.05 ? { ok: 'broken', said: `Server 3 got ${got} of ${s.came} requests, **${pct}%** of them, and each one failed.` } : { ok: 'same', said: w.fault === 'stuck' ? `${got} requests hang on server 3. Then its line is the longest, and it gets no more. The other ${s.came - got} are fine.` : `Server 3 got only ${got} of ${s.came} requests. The rule stays away from it.` }; },
        watch: () => 'The next request always goes to the shortest line. Watch server 3.', hint: 'The rule thinks that a short line means a quick server. When is a server quick although it does nothing useful?',
        why: 'An error takes no time. So the line of the broken server is always empty, and the rule sends it more than anybody else. People call it a black hole. The cure is not a better rule: the balancer has to check the health of each server, count errors, and take a server out when it only fails.', breaks: { fault: 'error' },
      },
      stand(q) { st.open(fresh(hurt({ ...JOB, ...q }), {}), () => {}); },
      trial(q, instant) { const x = fresh(hurt({ ...JOB, ...q }), {}); Object.assign(x, { pace: 1000, stopAt: 9000, sharp: 1, aim: (x) => x.sim.t >= 9000 }); st.play(x, { secs: .4, live: flow, until: (x) => x.halt && !flying(x) }, instant); },
      draw,
    };

    /* ---------- the picture ---------- */
    function plan(p, x) {
      const { w, h, slim: S } = p, M = p.mini, n = x.sim.n, few = n < 10, pad = M ? 4 : S ? 3 : few ? 14 : 20, pitch = (w - pad * 2) / n, rx = Math.min(M ? 15 : S ? 21 : 46, pitch * (M ? .42 : few ? .35 : .37)), ry = rx * (M ? .3 : .27), floor = h - (M ? 13 : S ? (few ? 42 : 20) : few ? 62 : 38), top = M ? 30 : S ? (x.sim.old ? 86 : 66) : x.sim.old ? 138 : 118;
      return { w, h, S, M, n, few, pitch, rx, ry, floor, top, X: (i) => pad + pitch * (i + .5), d: Math.min(M ? 9 : S ? (few ? 11.5 : 8.4) : few ? 19 : 14, (floor - top) / x.cap), belt: M ? 5 : S ? 9 : 17, hy: M ? 15 : S ? 32 : 58, head: (f) => (x.fronts === 1 ? w / 2 : w * (.14 + .24 * f)) };
    }
    const tone = (age, t0 = 500) => blend(BLUE, CORAL, ease(clamp((age - t0) / (LATE - t0))));
    function chip(g, x, y, rx, ry, th, c, { a = 1, spin = 0, marks = 1 } = {}) {
      g.save(); g.globalAlpha *= a; g.translate(x, y); if (spin) g.rotate(spin); g.fillStyle = css(blend(c, [8, 14, 24], .46)); g.beginPath(); g.ellipse(0, 0, rx, ry, 0, 0, Math.PI); g.lineTo(-rx, -th); g.ellipse(0, -th, rx, ry, 0, Math.PI, 0, true); g.closePath(); g.fill();
      if (marks && rx > 13 && th > 4) { g.fillStyle = css(blend(c, [255, 255, 255], .45), .9); for (const q of [-.95, -.32, .32, .95]) { const X = Math.sin(q) * rx, Y = Math.cos(q) * ry, m = rx * .13 * Math.cos(q); g.fillRect(X - m, Y - th + 1.2, m * 2, th - 2); } }
      g.fillStyle = css(blend(c, [16, 28, 44], .1)); g.beginPath(); g.ellipse(0, -th, rx, ry, 0, 0, 7); g.fill(); g.strokeStyle = css(blend(c, [255, 255, 255], .5), .8); g.lineWidth = rx > 13 ? 1.1 : .7; g.stroke(); if (rx > 13) { g.strokeStyle = css(blend(c, [255, 255, 255], .4), .45); g.beginPath(); g.ellipse(0, -th, rx * .62, ry * .62, 0, 0, 7); g.stroke(); } g.restore();
    }
    const at = (a, b, c, u) => { const m = 1 - u; return [m * m * a[0] + 2 * m * u * b[0] + u * u * c[0], m * m * a[1] + 2 * m * u * b[1] + u * u * c[1]]; };

    function draw(p) {
      const x = st.x; if (!x) return; const s = x.sim, L = plan(p, x), { M, S, rx, ry, floor, d, few } = L, sz = small(p), table = x.table && !M, dim = table ? 1 - ease((x.t - x.table.t) / .5) : 1, th = Math.max(1.6, d - (d > 7 ? 1.3 : .4)), asked = x.looks && x.t - x.looks.t < .75 ? x.looks : null;
      if (s.old && !M) boardBand(p, x, L, dim);
      p.raw((g) => {
        g.globalAlpha = .12 + .88 * dim; belt(g, x, L, s); for (let i = 0; i < L.n; i++) stand(g, x, L, i, asked);
        /* the stacks: the lowest chip sinks into the server while it is served */
        for (let i = 0; i < L.n; i++) {
          const q = s.servers[i].q, X = L.X(i), r0 = q[0], done = r0 && r0.need ? clamp((s.t - r0.on) / r0.need) : 0; g.save(); g.beginPath(); g.rect(X - rx - 3, -20, rx * 2 + 6, floor + 20); g.ellipse(X, floor, rx + 2, ry + 1, 0, 0, Math.PI); g.clip();
          for (let k = 0; k < q.length; k++) { const r = q[k]; if (r.u < 1) continue; chip(g, X, floor - (k - done) * d, rx, ry, th, tone(s.t - r.in), { marks: few || !S }); } g.restore();
          g.strokeStyle = r0 && r0.u >= 1 ? css(YELLOW, .95) : 'rgba(134,152,170,.45)'; g.lineWidth = M ? 1.3 : S ? 1.6 : 2.4; g.beginPath(); g.ellipse(X, floor, rx + (M ? 1.5 : 3), ry + (M ? 1 : 1.6), 0, 0, Math.PI); g.stroke();
        }
        /* chips in the air: from the balancer to the place where the stack is now */
        const air = []; for (const q of s.servers) q.q.forEach((r, k) => { if (r.u < 1) air.push([r, k]); }); for (const r of x.loose) air.push([r, s.servers[r.s].q.length]);
        for (const [r, k] of air) { const q = s.servers[r.s].q, r0 = q[0], done = r0 && r0.need && r0 !== r ? clamp((s.t - r0.on) / r0.need) : 0, X = L.X(r.s), hx = L.head(r.f || 0), Y = floor - (k - done) * d, u = clamp(r.u), [cx, cy] = at([hx, L.hy], [lerp(hx, X, .8), L.hy - (S ? 4 : 8)], [X, Y], u * u * (3 - 2 * u)), t = Math.sin(Math.PI * u); chip(g, cx, cy, rx * lerp(.62, 1, u), ry * lerp(.62, 1, u) * (1 + 1.5 * t), th * (1 - .55 * t), r.bad ? CORAL : BLUE, { spin: (X > hx ? .5 : -.5) * t, marks: few }); }
        for (const o of x.pops) { const u = (x.t - o.t) / .5; if (u < 0 || u > 1) continue; const X = L.X(o.i), c = o.bad ? CORAL : o.late ? CORAL : TEAL; g.strokeStyle = css(c, (1 - u) * .9); g.lineWidth = M ? 1.4 : 2.6; g.beginPath(); g.ellipse(X, floor + (M ? 2 : 5), rx + (M ? 3 : 7) + u * (M ? 4 : 13), ry + (M ? 1 : 3) + u * (M ? 2 : 5), 0, 0, 7); g.stroke(); if (o.bad && !M) { const y = floor - 8 - u * 22, m = S ? 4 : 7; g.lineWidth = 3; g.beginPath(); g.moveTo(X - m, y - m); g.lineTo(X + m, y + m); g.moveTo(X + m, y - m); g.lineTo(X - m, y + m); g.stroke(); } }
        for (let f = 0; f < x.fronts; f++) dealer(g, L, L.head(f), asked && s.id && (s.id - 1) % x.fronts === f ? asked : null, x);
      });
      if (M) { spot = []; return; }
      if (!table) numbers(p, x, L, asked);
      if (few && !table) for (let i = 0; i < L.n; i++) { const f = s.faults[i], ill = f && f !== 1; p.word('n' + i, L.X(i), floor + ry + (S ? 24 : 34), S ? (f === 'error' ? 'fails' : f === 'dead' ? 'stuck' : ill ? 'slow' : String(i + 1)) : f === 'error' ? `Server ${i + 1} fails` : f === 'dead' ? `Server ${i + 1} is stuck` : ill ? `Server ${i + 1}, slow` : `Server ${i + 1}`, { size: S ? 14 : 15.5, weight: 650, align: 'center', color: ill ? CORAL : PAPER }); }
      if (x.fronts === 1 && !table) { if (x.pace < 260) p.word('bal', L.w / 2 + (S ? 26 : 66), L.hy + (S ? 5 : 7), S ? 'balancer' : 'the balancer', { size: S ? 14 : 15.5, weight: 650, color: PAPER }); if (!S) p.word('how', 16, 50, `rule: ${RULES[s.rule]}`, { size: 15.5, weight: 650, color: PAPER }); }
      if (few && !S && x.fronts === 1 && !table && s.servers.some((q) => q.q.some((r) => s.t - r.in > 800))) { const t = 'waits longer than 1 second', a = L.w - 16 - p.text(t, Math.max(sz, 13 / p.k), 500); p.raw((g) => chip(g, a - 18, 26, 11, 3.4, 5, CORAL, { marks: 0 })); p.word('leg', L.w - 16, 29, t, { size: sz, color: SUB, align: 'right' }); }
      if (table) scores(p, x, L); spot = few ? Array.from({ length: L.n }, (_, i) => ({ id: 's' + i, label: `Server ${i + 1}`, x: L.X(i) - L.pitch / 2 + 2, y: L.top + (S ? 6 : 14), w: L.pitch - 4, h: floor + ry + (S ? 28 : 40) - L.top - (S ? 6 : 14) })) : [];
    }
    /* requests on their way to the balancer: they come when the simulation says so */
    function belt(g, x, L, s) {
      const { M, S } = L, end = L.head(x.fronts - 1), y = L.belt, per = (M ? 70 : S ? 90 : 215) / Math.max(40, x.pace), drop = L.hy - y, r = Math.min(M ? 4 : S ? 6 : 12, L.rx * .62); g.strokeStyle = 'rgba(134,152,170,.4)'; g.lineWidth = M ? 1 : 1.6; g.beginPath(); g.moveTo(0, y + r * .5 + 2); g.lineTo(end + r + 4, y + r * .5 + 2); g.stroke(); g.fillStyle = 'rgba(134,152,170,.5)'; if (!M) for (let k = ((x.sim.t * per) % 26) - 26; k < end; k += 26) if (k > 0) g.fillRect(k, y + r * .5 + 4, 3, 3);
      s.coming.slice(0, 40).forEach((t, k) => { const f = (s.id + k) % x.fronts, hx = L.head(f), far = (t - s.t) * per; if (far > hx + 20) return; const down = far < drop, X = down ? hx : hx - (far - drop), Y = down ? L.hy - far : y; if (X < -8) return; chip(g, X, Y + r * .3, r, r * .36, Math.max(1.6, r * .3), BLUE, { marks: 0, a: down ? clamp(far / 12 + .3) : 1 }); });
    }
    /* the balancer: a turntable with a light that points to the stack that gets the chip */
    function dealer(g, L, hx, look, x) {
      const { M, S, hy } = L, r = M ? 12 : S ? 19 : x.fronts > 1 ? 44 : 52, e = r * .3, b = M ? 4 : S ? 7 : 16; g.fillStyle = 'rgba(4,8,13,.5)'; g.beginPath(); g.ellipse(hx, hy + b + 3, r * 1.1, e * 1.2, 0, 0, 7); g.fill(); g.fillStyle = css([34, 48, 64]); g.beginPath(); g.ellipse(hx, hy + b, r, e, 0, 0, Math.PI); g.lineTo(hx - r, hy); g.ellipse(hx, hy, r, e, 0, Math.PI, 0, true); g.closePath(); g.fill(); g.strokeStyle = 'rgba(178,192,206,.7)'; g.lineWidth = M ? 1 : 1.6; g.stroke(); g.fillStyle = css([52, 70, 92]); g.beginPath(); g.ellipse(hx, hy, r, e, 0, 0, 7); g.fill(); g.stroke(); g.strokeStyle = css(YELLOW, .9); g.lineWidth = M ? 1.2 : 2; g.beginPath(); g.ellipse(hx, hy, r * .58, e * .58, 0, 0, 7); g.stroke();
      if (!look) return; const u = clamp((x.t - x.looks.t) / .75), a = 1 - u; if (look.asked.length && look.asked.length <= 3) for (const i of look.asked) { const X = L.X(i), Y = L.floor - lines(x.sim)[i] * L.d - (S ? 12 : 24), on = i === look.to; g.strokeStyle = css(on ? YELLOW : [178, 192, 206], (on ? .9 : .65) * a); g.lineWidth = on ? 2 : 1.4; g.setLineDash(on ? [] : [4, 5]); g.beginPath(); g.moveTo(hx, hy + b); g.quadraticCurveTo(lerp(hx, X, .8), hy + (S ? 16 : 34), X, Y); g.stroke(); g.setLineDash([]); }
    }
    /* what stands under each stack */
    function stand(g, x, L, i, asked) {
      const { M, S, rx, ry, floor } = L, s = x.sim, X = L.X(i), f = s.faults[i], ill = f && f !== 1, busy = s.servers[i].q.length > 0, R = rx + (M ? 3 : S ? 5 : 11), r = ry + (M ? 1.5 : S ? 2 : 4), b = M ? 4 : S ? 6 : L.few ? 13 : 9; g.fillStyle = 'rgba(4,8,13,.5)'; g.beginPath(); g.ellipse(X, floor + b + 2, R * 1.08, r * 1.12, 0, 0, 7); g.fill(); g.fillStyle = css(ill ? [70, 40, 42] : [28, 41, 55]); g.beginPath(); g.ellipse(X, floor + b, R, r, 0, 0, Math.PI); g.lineTo(X - R, floor); g.ellipse(X, floor, R, r, 0, Math.PI, 0, true); g.closePath(); g.fill(); g.strokeStyle = ill ? css(CORAL, .8) : 'rgba(134,152,170,.5)'; g.lineWidth = M ? .8 : 1.2; g.stroke(); g.fillStyle = css(ill ? [96, 52, 52] : [40, 57, 75]); g.beginPath(); g.ellipse(X, floor, R, r, 0, 0, 7); g.fill(); g.stroke(); g.fillStyle = 'rgba(6,11,17,.95)'; g.beginPath(); g.ellipse(X, floor, rx + (M ? 1 : 2), ry + (M ? .6 : 1), 0, 0, 7); g.fill(); g.strokeStyle = busy ? css(YELLOW, .6) : 'rgba(134,152,170,.35)'; g.stroke();
      if (!M) { g.fillStyle = css(ill ? CORAL : busy ? YELLOW : [90, 106, 122]); g.beginPath(); g.arc(X + R * .72, floor + b * .62 + r * .66, S ? 1.6 : 2.6, 0, 7); g.fill(); }
    }
    /* how long is each line? The one that gets the next chip in yellow */
    function numbers(p, x, L, asked) {
      const { S, few, d, floor, ry } = L, s = x.sim, l = lines(s), slowly = x.pace < 260, show = few ? l.map((_, i) => i) : asked && slowly && asked.asked.length ? asked.asked : [l.indexOf(Math.max(...l))];
      const here = s.servers.map((q) => q.q.filter((r) => r.u >= 1).length); for (const i of show) { const n = slowly && !x.halt ? l[i] : here[i], hot = asked && asked.to === i && (s.rule === 'two' || s.rule === 'least') && slowly, pair = asked && asked.asked.length === 2 && asked.asked.includes(i); if (!n && few && !hot && !pair) continue; badge(p, String(n), L.X(i), Math.max(few ? L.top - (S ? 4 : 6) : L.top - 12, floor - n * d - ry - (S ? 12 : 15)), { back: hot ? YELLOW : pair && slowly ? PAPER : n > 9 ? CORAL : [58, 78, 100] }); }
    }
    /* four balancers read their numbers here. The dashed ring in a stack is what the board says about it */
    function boardBand(p, x, L, dim) {
      const { S, w, n, rx, ry, floor, d } = L, s = x.sim, age = clamp((s.t - s.renewed) / s.old), y = S ? 47 : 86, h = S ? 19 : 27, lit = clamp(1 - (x.t - (x.flash ?? -9)) / .7); if (dim < .5) return;
      p.plate('board', S ? 1 : 6, y, w - (S ? 2 : 12), h, { fill: blend([20, 30, 42], YELLOW, .5 * lit), see: .96, r: S ? 5 : 8 }); p.raw((g) => { g.fillStyle = css(YELLOW, .85); g.beginPath(); g.roundRect(S ? 4 : 12, y + h - (S ? 2 : 3), (w - (S ? 8 : 24)) * age, S ? 1.6 : 2.4, 1); g.fill(); for (let i = 0; i < n; i++) { const Y = floor - s.board[i] * d; g.strokeStyle = css(YELLOW, .9); g.lineWidth = S ? 1.4 : 2; g.setLineDash(S ? [3, 3] : [5, 5]); g.beginPath(); g.ellipse(L.X(i), Y, rx + (S ? 3 : 7), ry + (S ? 1 : 2), 0, 0, 7); g.stroke(); g.setLineDash([]); } });
      const m = Math.min(...s.board); for (let i = 0; i < n; i++) p.word('b' + i, L.X(i), y + (S ? 14.5 : 20), String(s.board[i]), { size: S ? 14 : 17, weight: 750, align: 'center', color: s.board[i] === m ? YELLOW : PAPER }); if (!S) p.word('bt', 18, y + 19, 'board', { size: 14.5, weight: 600, color: SUB });
    }
    /* the result, as bars */
    function scores(p, x, L) {
      const { w, h, S } = L, T = x.table, u = ease((x.t - T.t - .2) / 1.1), sz = S ? 14 : 16, two = !!T.two, top = S ? 22 : 74, bottom = h - (S ? 8 : 26), max = Math.max(...T.rows.flatMap((r) => r.slice(1))), groups = two ? 2 : 1, side = !S && two, gw = side ? w / 2 : w;
      p.plate('sc', S ? 0 : 6, S ? 2 : 34, w - (S ? 0 : 12), h - (S ? 4 : 40), { fill: [12, 20, 29], see: .93, r: 10 });
      for (let k = 0; k < groups; k++) {
        const X0 = side ? gw * k + 26 : S ? 8 : 40, gh = S && two ? (bottom - 6) / 2 : bottom - top, y0 = S && two ? 6 + gh * k : top, title = two ? T.two[k] : T.title, lab = S ? 92 : side ? 112 : 124, room = gw - (side ? 52 : S ? 14 : 80) - lab - (S ? 78 : 84), rh = (gh - (S ? 20 : 34)) / T.rows.length; p.word('st' + k, X0, y0 + (S ? 14 : 16), S && two ? ['one slow server', 'numbers 1 s old'][k] : title, { size: S ? 14 : 16, weight: 650, color: SUB });
        T.rows.forEach((r, i) => { const n = r[k + 1], all = T.rows.map((q) => q[k + 1]), y = y0 + (S ? 20 : 34) + rh * (i + .5), long = Math.max(3, room * n / max * u), c = n === Math.max(...all) ? CORAL : n === Math.min(...all) ? TEAL : BLUE, bh = Math.min(S ? 13 : 30, rh * .62); p.word(`sl${k}${i}`, X0, y + sz * .36, r[0], { size: sz, weight: 650, color: PAPER }); p.bar(`sb${k}${i}`, X0 + lab, y - bh / 2, long, bh, { color: c, r: 4 }); p.word(`sv${k}${i}`, X0 + lab + long + 9, y + sz * .38, `${count(Math.round(n * u))} ms`, { size: S ? 14 : 18, weight: 700, color: PAPER }); });
      }
    }
    return scene;
  },
};
