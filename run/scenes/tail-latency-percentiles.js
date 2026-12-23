/* Tail latency: a page of 100 pieces from 100 servers is as slow as the slowest one. Every dot is an answer: it flies along the time axis until it is there, and falls */
import { createStory, plot, proves, small } from '../kit.js';
import { BLUE, CORAL, PAPER, SUB, VIOLET, YELLOW, blend, clamp, count, css, dice, ease, lerp } from '../pen.js';
import * as T from '../sims/tail.js';

const { LATE, P95, mean, quant } = T, T0 = 4, T1 = 2000, lg = (t) => Math.log10(t / T0), DEC = lg(T1), FALL = .36, POUR = .7, ms = (t) => `${count(t)} ms`, once = (f) => { let v; return () => (v ??= f()); }, near = (l, v) => l.reduce((b, n, i) => (Math.abs(n - v) < Math.abs(l[b] - v) ? i : b), 0), oneIn = (s) => `1 in ${count(1 / s)}`;

/* ---------- the runs ---------- */
const ONE = once(() => T.answers(1000, 331)), EVEN = once(() => { const l = T.steady(1000, 4, 20), k = mean(ONE()) / mean(l); return l.map((t) => t * k); }), faster = once(() => ONE().filter((t) => t < mean(ONE())).length);
const lone = (seed, again) => T.page(dice(seed), { again }), GOOD = 25, BAD = 3992, last = (q) => Math.max(...q.list.map((v) => v.end).filter((t) => t < LATE)), open5 = () => lone(BAD, P95).asked - 100;
const many = (seed, o) => once(() => { const r = dice(seed); return Array.from({ length: 100 }, () => T.page(r, o)); }), HUNDRED = many(84, {}), HEDGED = many(84, { again: P95 }), HUGE = many(16, { n: 2000, slow: .0001 }), slow = (l) => l.filter((q) => q.t > LATE).length;
const PAGES = once(() => T.crowd(1000, {}, 54)), AGAIN = once(() => T.crowd(1000, { again: P95 }, 54));
const A = once(() => T.answers(500, 10, 0)), B = once(() => T.answers(500, 271, .05)), A2 = once(() => T.answers(950, 22, 0)), B2 = once(() => T.answers(50, 186, .05)), p99 = (...l) => quant(l.flat(), .99), middle = () => (p99(A()) + p99(B())) / 2;
/* Dean and Barroso, The Tail at Scale, 2013: 1,000 values from 100 servers, asked again after 10 ms */
const PAPER13 = { once: 1800, again: 74, more: 2 };

/* ---------- dots that fall where their time is ---------- */
const sorted = (land) => [...land.keys()].sort((a, b) => land[a] - land[b]);
function row(x, name, list, { every = 1 / 320, v = 1.15, tint = BLUE, at = x.t } = {}) { const s = list.map((_, i) => at + i * every), land = list.map((t, i) => s[i] + lg(t) / v + FALL); return { name, list, s, v, tint, land, order: sorted(land), end: Math.max(...land) }; }
/* several rows poured into one: every dot falls straight down */
function pour(x, name, rows, at = x.t) { const list = rows.flatMap((r) => r.list), land = list.map((t) => at + lg(t) * .5 + POUR); return { name, list, land, tint: BLUE, from: rows.flatMap((r) => r.list.map((_, i) => [r, i])), order: sorted(land), end: Math.max(...land) }; }
const down = (r, now) => { let a = 0, b = r.order.length; while (a < b) { const m = (a + b) >> 1; if (r.land[r.order[m]] <= now) a = m + 1; else b = m; } return a; };
const fallen = (x, n) => x.rows.length >= n && x.rows.every((r) => x.t >= r.end), flag = (r, t, name, o = {}) => ({ r, t, name, ...o });

/* ---------- pages that load. The clock runs in powers: each second is a few times as long as the one before ---------- */
const fresh = (o = {}) => ({ look: 'rows', rows: [], flags: [], run: null, scan: null, page: null, pages: null, graph: null, heard: 0, ...o });
const clock = (x, q = x.page || x.pages) => T0 * 10 ** (q.v * Math.max(0, x.t - q.at));
function load(x, q, v, o = {}) { x.look = 'page'; x.pages = null; x.flags = []; x.page = { q, v, at: x.t, end: x.t + lg(q.t) / v + .9, ...o }; x.rows = [row(x, '', q.list.map((e) => e.end), { every: 0, v })]; }
function loadAll(x, list, v, graph) { x.look = 'pages'; x.page = null; x.rows = []; x.flags = []; x.pages = { list, v, at: x.t, end: x.t + lg(1300) / v + .5 }; x.graph = { done: x.graph?.done || [], from: x.t, secs: lg(1000) / v, ...graph }; }
const loaded = (x) => { const q = x.page || x.pages; return !!q && x.t >= q.end; };
const SCAN = [[0, 0], [.3, 0], [1.9, .5], [2.6, .5], [4, .95], [4.7, .95], [5.6, .99], [6.4, .99]], scanned = (t) => { const i = SCAN.findIndex(([a]) => a > t); if (i < 0) return .99; const [a, p] = SCAN[i - 1] || SCAN[0], [b, q] = SCAN[i]; return lerp(p, q, clamp((t - a) / (b - a || 1))); };
/* what goes on by itself: the average of the dots so far, the count from the left, and a few sounds */
function flow(x, dt) {
  if (x.run) x.run.n = Math.min(x.rows[0].list.length, x.run.n + dt * 330); if (x.scan) x.scan.t += dt;
  if (x.t - x.heard > .17) { let hit = null; for (const r of x.rows) { const n = down(r, x.t); if (n > (r.told || 0)) { const t = r.list[r.order[n - 1]]; if (hit === null || t > hit) hit = t; r.told = n; } } if (hit !== null) { x.heard = x.t; if (hit > LATE) x.ring('hit'); else x.ring('step', clamp(lg(hit) / 1.2), 'soft'); } }
}
const boxed = (x) => !!x.box && x.t - x.box.at > 3.3;

const CHAPTERS = [
  { name: 'The average lies', hook: 'An average of 20 ms sounds fine. But who ever waited 20 ms?', live: flow, start: () => fresh(), steps: [
    { t: 'One server', s: 'Every dot is a request to one server. It flies until its answer comes, then it falls. Most need about **10 ms**.', do: [[.1, (x) => { x.rows = [row(x, 'one server', ONE())]; }]], until: (x) => fallen(x, 1), is: () => Math.abs(quant(ONE(), .5) - 10) < .3 && T.late(ONE()) === 10 },
    { t: 'The average', key: 1, s: () => `${ms(mean(ONE()))}. And ${faster()} of 1,000 answers were faster than that. The ten slow ones pull the average up.`, do: [[.2, (x) => { x.run = { n: 0 }; }]], until: (x) => x.run?.n >= 1000, is: () => Math.round(mean(ONE())) === 20 && faster() === 987,
      ask: { q: '990 of 1,000 answers take about 10 ms, ten take about a second. What is the **average**?', options: [{ t: '10 ms', no: 'The ten slow ones count, too.' }, { t: '20 ms' }, { t: '100 ms', no: 'They add ten seconds. Shared by 1,000, that is 10 ms each.' }], right: () => near([10, 20, 100], mean(ONE())) } },
    { t: 'The same average', s: () => `Another server with the same average, ${ms(mean(EVEN()))}. Nobody ever waits a second here. The average cannot tell the two apart.`, do: [[0, (x) => { x.run = null; x.rows.push(row(x, 'another server', EVEN(), { tint: VIOLET })); x.flags = [0, 1].map((r) => flag(r, mean([ONE, EVEN][r]()), `average ${ms(mean([ONE, EVEN][r]()))}`)); }]], until: (x) => fallen(x, 2), is: () => Math.abs(mean(ONE()) - mean(EVEN())) < 1e-9 && T.late(EVEN()) === 0 && Math.max(...EVEN()) < 40 },
    { t: 'Sort and count', key: 1, s: () => `So sort and count. Half are faster than ${ms(quant(ONE(), .5))}: p50. 95 of 100 beat ${ms(quant(ONE(), .95))}: p95. Behind p99, ${ms(quant(ONE(), .99))}, stand the slow ones.`, do: [[0, (x) => { x.rows.pop(); x.flags = []; x.scan = { t: 0 }; }]], secs: 6.4, until: (x) => x.scan?.t > 6.3, is: () => { const l = [...ONE()].sort((a, b) => a - b), n = (t) => l.filter((v) => v <= t).length; return n(quant(l, .5)) === 500 && n(quant(l, .95)) === 950 && n(quant(l, .99)) === 990 && l[990] > LATE && l[989] < 30; } },
  ] },
  { name: 'A page needs a hundred', hook: 'One slow answer in a hundred sounds harmless. Then a page needs a hundred answers.', live: flow, start: () => fresh({ look: 'page' }), steps: [
    { t: 'A page of 100 pieces', s: () => `This page is a map of 100 pieces, each from another server. It is done when the last piece is there: after ${ms(lone(GOOD).t)}.`, do: [[0, (x) => load(x, lone(GOOD), .3)]], until: loaded, is: (x) => x.page.q.list.length === 100 && x.page.q.t < 20 },
    { t: 'One server is slow', bad: 1, s: () => `Another page. 99 pieces are there after ${ms(last(lone(BAD)))}, but one server is slow. The whole page waits for it: ${ms(lone(BAD).t)}.`, do: [[0, (x) => load(x, lone(BAD), .46)]], until: loaded, is: (x) => x.page.q.list.filter((e) => e.end > LATE).length === 1 && last(x.page.q) < 20 && Math.abs(x.page.q.t - 1025) < 1 },
    { t: 'A hundred pages', key: 1, bad: 1, s: () => `${slow(HUNDRED())} of 100. A page is quick only when all 100 servers are quick, and that works out for ${100 - slow(HUNDRED())} pages.`, do: [[0, (x) => loadAll(x, HUNDRED(), .6, { slow: .01, to: 100 })]], until: loaded, is: () => slow(HUNDRED()) === 63 && Math.round(T.share(100) * 100) === 63,
      ask: { q: 'Every server gives 1 slow answer in 100. A page needs an answer from **100 servers**. How many of 100 pages are slow?', options: [{ t: '1', no: 'That is one server. A page meets a hundred of them.' }, { t: '10', no: 'Ask how often all hundred are quick.' }, { t: '63' }], right: () => near([1, 10, 63], slow(HUNDRED())) } },
    { t: 'Server and page', s: () => `Half of the answers take less than ${ms(quant(ONE(), .5))}. Half of the pages take more than ${ms(quant(PAGES().times, .5))}. The slowest piece decides.`, do: [[0, (x) => { x.look = 'rows'; x.pages = null; x.rows = [row(x, 'one server', ONE()), row(x, 'a page of 100 pieces', PAGES().times)]; x.flags = [flag(0, quant(ONE(), .5), `p50 ${ms(quant(ONE(), .5))}`), flag(1, quant(PAGES().times, .5), `p50 ${ms(quant(PAGES().times, .5))}`)]; }]], until: (x) => fallen(x, 2), is: () => quant(PAGES().times, .5) > 900 && Math.abs(PAGES().slow - T.share(100)) < .01 },
    { t: 'Better servers, more of them', key: 1, bad: 1, s: () => `${slow(HUGE())} of 100. The servers are a hundred times better, and still nearly one page in five is slow.`, do: [[0, (x) => { x.graph = { done: [[.01, 100]] }; loadAll(x, HUGE(), .6, { slow: .0001, to: 2000 }); }]], until: loaded, is: () => slow(HUGE()) === 18 && Math.round(T.share(2000, .0001) * 100) === 18,
      ask: { q: 'Now only 1 answer in **10,000** is slow, but a page needs **2,000** servers. How many of 100 pages are slow?', options: [{ t: 'less than 1', no: 'A page has 2,000 chances to meet a slow one.' }, { t: '2', no: 'Add it up: 2,000 times 1 in 10,000.' }, { t: '18' }], right: () => near([.5, 2, 18], slow(HUGE())) } },
  ] },
  { name: 'Percentiles do not add up', hook: 'Two servers, and each has its p99. What is the p99 of both together?', live: flow, start: () => fresh(), steps: [
    { t: 'Two servers', s: () => `Two servers, 500 answers each. p99 is ${ms(p99(A()))} for A and ${ms(p99(B()))} for B, where one answer in twenty is slow.`, do: [[0, (x) => { x.rows = [row(x, 'server A', A(), { every: 1 / 200 }), row(x, 'server B', B(), { every: 1 / 200, tint: VIOLET })]; x.flags = [flag(0, p99(A()), `p99 ${ms(p99(A()))}`), flag(1, p99(B()), `p99 ${ms(p99(B()))}`, { color: CORAL })]; }]], until: (x) => fallen(x, 2), is: () => T.late(A()) === 0 && T.late(B()) === 25 },
    { t: 'Both together', key: 1, s: () => `${ms(p99(A(), B()))}. The middle would be ${ms(middle())}, and nobody ever waited that long. Percentiles cannot be averaged.`, do: [[.2, (x) => { x.rows.push(pour(x, 'both', x.rows.slice(0, 2))); x.flags.push(flag(2, middle(), `the middle: ${ms(middle())}`, { color: SUB, ghost: 1 }), flag(2, p99(A(), B()), `p99 ${ms(p99(A(), B()))}`)); }]], until: (x) => fallen(x, 3), is: () => { const l = [...A(), ...B()]; return p99(l) > 1000 && !l.some((t) => Math.abs(t - middle()) < 200); },
      ask: { q: () => `p99 is ${ms(p99(A()))} for A and ${ms(p99(B()))} for B. What is the p99 of **all 1,000 answers** together?`, options: [{ t: ms(middle()), no: 'Look at the dots: nobody ever waited that long.' }, { t: ms(p99(A())), no: '25 slow ones among 1,000 are more than 1 in 100.' }, { t: ms(p99(A(), B())) }], right: () => near([middle(), p99(A()), p99(A(), B())], p99(A(), B())) } },
    { t: 'B gets fewer requests', s: () => `Now B gets only 50 of 1,000 requests. Both p99 are nearly as before, but together it is ${ms(p99(A2(), B2()))}.`, do: [[0, (x) => { x.rows = [row(x, 'server A', A2(), { every: 1 / 480 }), row(x, 'server B', B2(), { every: 1 / 25, tint: VIOLET })]; x.flags = [flag(0, p99(A2()), `p99 ${ms(p99(A2()))}`), flag(1, p99(B2()), `p99 ${ms(p99(B2()))}`, { color: CORAL })]; }], [4.7, (x) => { x.rows.push(pour(x, 'both', x.rows.slice(0, 2))); x.flags.push(flag(2, p99(A2(), B2()), `p99 ${ms(p99(A2(), B2()))}`)); }]], until: (x) => fallen(x, 3), is: () => Math.abs(p99(A2()) - p99(A())) < 1 && Math.abs(p99(B2()) - p99(B())) < 10 && p99(A2(), B2()) < 20 },
    { t: 'Boxes can be added', key: 1, s: 'So let every server send counts: how many answers fell into each box. Boxes can be added. The p99 is in the **yellow** one.', do: [[0, (x) => { x.look = 'boxes'; x.rows = []; x.flags = []; x.box = { at: x.t }; }]], secs: 3.4, until: boxed, is: () => { const a = T.boxes(A()), b = T.boxes(B()), all = T.boxes([...A(), ...B()]), k = T.boxOf(all, .99); return all.every((n, i) => n === a[i] + b[i]) && T.EDGES[k] <= p99(A(), B()) && p99(A(), B()) < T.EDGES[k + 1]; } },
  ] },
  { name: 'Ask a second server', hook: 'You cannot make every server quick. But you can ask another one.', live: flow, start: () => fresh({ look: 'page' }), steps: [
    { t: 'After 15 ms, ask again', s: () => `The slow page again. After ${ms(P95)}, the p95, ${open5()} pieces are missing. Each is asked from a second server: done after ${ms(lone(BAD, P95).t)}.`, do: [[0, (x) => load(x, lone(BAD, P95), .26, { again: 1 })]], until: loaded, is: (x) => x.page.q.list.filter((e) => e.one > P95).length === open5() && open5() === 5 && x.page.q.t < 30 && lone(BAD).t > 1000 },
    { t: 'The hundred pages again', key: 1, s: () => `${slow(HEDGED())} of 100, instead of ${slow(HUNDRED())}. A piece is late only when both servers are slow, and that is 1 case in 10,000.`, do: [[0, (x) => { x.graph = { done: [[.01, 100]] }; loadAll(x, HEDGED(), .6, { slow: .01, to: 100, again: 1 }); }]], until: loaded, is: () => slow(HEDGED()) === 1 && Math.round(1 / (.01 * .01)) === 10000 && Math.round(T.share(100, .01, P95) * 100) === 1,
      ask: { q: () => `Now every piece that is missing after ${ms(P95)} is asked a second time. How many of 100 pages are still slow?`, options: [{ t: '1' }, { t: '10', no: 'It takes two slow servers for the same piece.' }, { t: '31', no: 'Not half: both servers would have to be slow.' }], right: () => near([1, 10, 31], slow(HEDGED())) } },
    { t: 'The price', s: () => `The price: ${Math.round(AGAIN().extra * 100)}% more requests, because 95 of 100 pieces are there in time. Half of the pages are done after ${ms(quant(AGAIN().times, .5))}.`, do: [[0, (x) => { x.look = 'rows'; x.pages = null; x.rows = [row(x, 'pages, asked once', PAGES().times), row(x, 'asked again', AGAIN().times)]; x.flags = [flag(0, quant(PAGES().times, .5), `p50 ${ms(quant(PAGES().times, .5))}`), flag(1, quant(AGAIN().times, .5), `p50 ${ms(quant(AGAIN().times, .5))}`)]; }]], until: (x) => fallen(x, 2), is: () => Math.abs(AGAIN().extra - .05) < .003 && quant(AGAIN().times, .5) < 26 },
    { t: 'Measured at Google', key: 1, s: () => `Google measured it: 1,000 values from 100 servers. The slowest 1 in 1,000 fell from ${count(PAPER13.once)} to ${PAPER13.again} ms, for ${PAPER13.more}% more requests.`, do: [[0, (x) => { x.look = 'paper'; x.rows = []; x.flags = []; x.bars = { at: x.t }; }]], secs: 4.4, is: () => PAPER13.once / PAPER13.again > 24 },
  ] },
];
export const story = proves(CHAPTERS);

const GRID = { 1: [1, 1], 2: [2, 1], 5: [5, 1], 10: [5, 2], 20: [5, 4], 50: [10, 5], 100: [10, 10], 200: [20, 10], 500: [25, 20], 1000: [40, 25], 2000: [50, 40] };
const HOW = { no: Infinity, p95: P95, now: 0 }, runs = new Map(), study = (v) => { const k = `${v.servers} ${v.slow} ${v.again}`; if (!runs.has(k)) runs.set(k, T.crowd(clamp(Math.round(200000 / v.servers), 100, 1000), { n: v.servers, slow: v.slow, again: HOW[v.again] }, 54)); return runs.get(k); }, pct = (s) => { const n = s * 100; return `${n >= 9.95 || n === 0 ? Math.round(n) : n >= .095 ? +n.toFixed(1) : +n.toFixed(2)}%`; };
/* the mission: the same requests for servers that are asked once and for servers that are asked twice */
const SPAN = 10000, farms = new Map(), pair = (v) => ['once', 'both'].map((how) => T.farm({ load: v.busy, servers: v.servers, how, seed: 5 })), verdict = (v) => { const k = `${v.busy} ${v.servers}`; if (!farms.has(k)) farms.set(k, pair(v).map((q) => { T.run(q, SPAN); return { p99: quant(T.waits(q), .99), line: T.inLine(q) }; })); return farms.get(k); };

export default {
  id: 'tail-latency-percentiles', rule: 'A page that asks a hundred servers is as slow as the slowest one.', made: 'A simulation with random answer times, in slow motion',
  create({ ring, mini }) {
    const st = createStory(CHAPTERS, { ring }), nests = new WeakMap(); let v = {}, spot = [], tall = 0, told = { t: -1 };
    /* ---------- break it: one page after the other in slow motion, and a thousand at once as dots ---------- */
    const next = (x, seed) => { const q = T.page(dice(seed), { n: v.servers, slow: v.slow, again: HOW[v.again] }); x.page = { q, seed, v: .8, at: x.t, end: x.t + lg(q.t) / .8 + 1, again: v.again !== 'no' }; };
    const again = (x, dt) => { flow(x, dt); if (x.page && x.t >= x.page.end) next(x, x.page.seed + 1); };
    function restart() { const x = st.x, q = study(v), k = q.times.length; x.rows = [row(x, 'one server', T.answers(1000, 331, v.slow), { every: 1 / 420 }), row(x, `${count(k)} pages`, q.times, { every: 1000 / k / 420 })]; x.flags = [flag(1, quant(q.times, .5), `p50 ${ms(quant(q.times, .5))}`)]; x.heard = x.t; next(x, BAD); }
    if (mini) { const seeds = [BAD, GOOD, 1015, 54]; let k = 0; const turn = (x) => { load(x, lone(seeds[k++ % 4]), .95); x.page.end += .3; }; st.open(fresh({ look: 'page' }), (x) => { if (!x.page) { turn(x); x.page.at -= .5; x.rows = [row(x, '', x.page.q.list.map((e) => e.end), { every: 0, v: .95, at: x.t - .5 })]; } else if (x.t >= x.page.end) turn(x); }); }

    const scene = {
      chapters: st.chapters, follow: st.follow, tick: st.tick, get rest() { return st.rest; }, close: 'Ask twice only what may run twice, such as reading. And wait before you ask: the mission shows why.',
      facts() {
        const x = st.x, L = x.look; if (L === 'farm') { const w = seenBy(x); return [['p99, asked once', w[0]], ['p99, asked twice', w[1]]]; } if (x.free) { const q = study(v); return [['Slow pages', pct(q.slow)], ['More requests', pct(q.extra)]]; }
        if (L === 'page') { if (!x.page) return [['Time', '0 ms'], ['Pieces', '0 of 100']]; const c = Math.min(clock(x), x.page.q.t); return [['Time', ms(c)], ['Pieces', `${x.page.q.list.filter((e) => e.end <= c + 1e-9).length} of 100`]]; }
        if (L === 'pages') { const c = clock(x); return [['Time', ms(Math.min(c, Math.max(...x.pages.list.map((q) => q.t))))], ['Slow pages', c < 60 ? '?' : `${slow(x.pages.list)} of 100`]]; }
        if (L === 'boxes') return [['p99 of A and B', `${count(p99(A()))}, ${ms(p99(B()))}`], ['Of both', x.t - x.box.at > 2.5 ? ms(p99(A(), B())) : '?']]; if (L === 'paper') return [['Asked once', x.t - x.bars.at > 3.6 ? ms(PAPER13.once) : '?'], ['Asked again', x.t - x.bars.at > 2 ? ms(PAPER13.again) : '?']];
        const r = x.rows[0], n = r ? down(r, x.t) : 0; if (x.rows.length < 2) { const m = x.run ? Math.max(1, Math.round(x.run.n)) : n; return [['Answers', count(n)], ['Average', m ? ms(mean(r.order.slice(0, m).map((i) => r.list[i]))) : '?']]; }
        return x.flags.filter((f) => !f.ghost).slice(-2).map((f) => [`${f.name.split(' ')[0]}, ${x.rows[f.r].name.replace('a page of 100 pieces', 'the page').replace('pages, ', '')}`, x.t >= x.rows[f.r].end - .01 ? ms(f.t) : '?']);
      },

      lead: 'Give the page more servers, or better ones. Then ask a second server.',
      knobs: [
        { kind: 'dial', id: 'servers', name: 'Servers for a page', value: 100, list: [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000], show: count },
        { kind: 'dial', id: 'slow', name: 'Slow answers', value: .01, list: [.0001, .001, .002, .005, .01, .02, .05], show: oneIn },
        { kind: 'pick', id: 'again', name: 'Ask a second server', value: 'no', options: [['no', 'never'], ['p95', `after ${ms(P95)}`], ['now', 'at once, always']] },
        { kind: 'try', name: 'Very good servers, but 2,000', what: '1 slow answer in 10,000', set: { servers: 2000, slow: .0001, again: 'no' } }, { kind: 'try', name: 'Bad servers, asked again', what: '1 slow answer in 20, 100 servers', set: { servers: 100, slow: .05, again: 'p95' } },
      ],
      free(q) { v = { ...q }; st.open(fresh({ look: 'free', free: 1 }), again); restart(); },
      set(q) { v = { ...q }; restart(); },
      press(id) {
        const q = study(v); if (id === 'page') return { name: 'The page', what: `${count(v.servers)} pieces, each from another server. The page is done when the last one is there: half of the pages need more than ${ms(quant(q.times, .5))}.`, acts: [] };
        if (id === 'one') return { name: 'One server', what: `Half of its answers take less than 10 ms. ${oneIn(v.slow)} takes about a second, because the server cleans up, or does something else first.`, acts: [] }; return { name: 'All the pages', what: `${count(q.times.length)} pages, each a dot. ${pct(q.slow)} of them stand on the right, at about a second.`, acts: [] };
      },
      tell() {
        const q = study(v), n = v.servers, hand = T.share(n, v.slow, HOW[v.again]), a = v.again;
        if (a === 'now') return { text: `Everything twice from the start: **${pct(q.slow)}** of the pages are slow, but the servers get twice the work.`, bad: 1, acts: [[`Wait ${ms(P95)} first`, (d) => d.put('again', 'p95')]] };
        if (a === 'p95') return { text: `Asked again after ${ms(P95)}: **${pct(q.slow)}** of the pages are slow, instead of ${pct(T.share(n, v.slow))}. The servers get ${pct(q.extra)} more requests.`, bad: hand > .2, acts: [['Never ask again', (d) => d.put('again', 'no')], ...(n < 2000 ? [['More servers', (d) => d.put('servers', n < 200 ? 200 : 2000)]] : [])] };
        return { text: n === 1 ? `One server for the page: **${pct(q.slow)}** of the pages are slow, as often as the server itself.` : `${oneIn(v.slow)} answers is slow, but **${pct(q.slow)}** of the pages are, because each needs ${count(n)} servers.`, bad: hand > .2, acts: [[`Ask again after ${ms(P95)}`, (d) => d.put('again', 'p95')], n >= 100 ? ['Only 10 servers', (d) => d.put('servers', 10)] : ['100 servers', (d) => d.put('servers', 100)]] };
      },
      meters() { const q = study(v), hand = T.share(v.servers, v.slow, HOW[v.again]); return [['Slow pages', pct(q.slow), hand > .2], ['By the formula', pct(hand)], ['Median page', ms(quant(q.times, .5))], ['More requests', pct(q.extra)]]; },
      spots: () => spot,

      mission: {
        name: 'Everything twice, at once', say: 'A colleague does not want to wait 15 ms. Every request goes to two servers at the same time.',
        tempt: '"Two servers race for every piece, and the first answer counts. The second one is never too late. More servers for the same answer can only be faster."', goal: 'Find a day on which the slowest answers get **slower** when everything is asked twice.',
        knobs: [{ kind: 'dial', id: 'busy', name: 'Servers are busy', value: .1, list: [.1, .2, .3, .4, .5, .6, .7], show: (b) => `${Math.round(b * 100)}% of the time` }, { kind: 'dial', id: 'servers', name: 'Servers', value: 20, list: [10, 20, 40], show: String }],
        check(q) { const [a, b] = verdict(q), twice = Math.round(q.busy * 200); return b.p99 > a.p99 ? { ok: 'broken', said: `Asked twice, the servers need **${twice}%** of their time. Lines grow, and p99 is ${ms(b.p99)}, not ${ms(a.p99)}.` } : { ok: 'same', said: `Asked twice, p99 is ${ms(b.p99)}. Asked once, it is ${ms(a.p99)}. The servers have enough time for both.` }; },
        watch: (q) => `Ten seconds, ${q.servers} servers, busy for ${Math.round(q.busy * 100)}% of the time when each request comes once.`,
        hint: 'A second request is a second piece of work. What happens on a day when the servers have no free time for it?',
        why: 'Asking twice is twice the work. Servers that were half busy are full, lines form in front of them, and everybody waits. Wait for the p95 before you ask again: then only 5% of the requests go out twice.', breaks: { busy: .6 },
      },
      stand(q) { st.open(fresh({ look: 'farm', farms: pair(q), servers: q.servers }), () => {}); },
      trial(q, instant) { st.play(fresh({ look: 'farm', farms: pair(q), servers: q.servers }), { secs: 8, live: (x, dt) => { const t = Math.min(SPAN, x.farms[0].t + dt * SPAN / 7.4); for (const f of x.farms) T.run(f, t); }, until: (x) => x.farms[0].t >= SPAN - 1e-6 }, instant); },
      draw,
    };
    /* p99 of both farms so far, counted anew a few times in a second */
    function seenBy(x) { const t = x.farms[0].t; if (told.x !== x || Math.abs(t - told.t) > 180 || (t >= SPAN && told.t !== t)) told = { x, t, w: x.farms.map((q) => { const w = T.waits(q); return w.length > 20 ? ms(quant(w, .99)) : '?'; }) }; return told.w; }

    /* ---------- the drawing: dots ---------- */
    const lane = (i) => ((i * 7919) % 97) / 97, bleach = new Map(), pale = (c) => { if (!bleach.has(c)) bleach.set(c, blend(c, [255, 255, 255], .25)); return bleach.get(c); };
    /* where every dot lies at the end, with dots as big as they fit */
    function nest(r, W, H, cap) {
      const key = `${W | 0} ${H | 0}`, old = nests.get(r); if (old?.key === key) return old; const N = r.list.length, at = r.list.map((t) => W * lg(t) / DEC), c = new Uint16Array(Math.ceil(W) + 4); let d = Math.min(cap, Math.max(1, 3 * Math.sqrt(H * W / 11 / N))), top; do { c.fill(0); top = 0; for (const a of at) { const m = ++c[Math.max(0, Math.round(a / d))]; if (m > top) top = m; } d *= .95; } while (top * d / .95 > H && d > 1); d /= .95;
      const X = new Float32Array(N), L = new Float32Array(N); c.fill(0); for (const i of r.order) { const k = Math.max(0, Math.round(at[i] / d)); X[i] = k * d; L[i] = (++c[k] - .5) * d; } const n = { key, d, X, L, few: N > 300 && T.late(r.list) < 40, px: old?.px || new Float32Array(N).fill(NaN), py: old?.py || new Float32Array(N) }; nests.set(r, n); return n;
    }
    /* rows of dots over one time axis, B: the box with the axis in it */
    function heaps(p, x, B, { cap = p.slim ? 6 : 9, names = 1 } = {}) {
      const S = p.slim, M = p.mini, s = small(p), foot = M ? 5 : s + 9, n = x.rows.length || 1, gap = S ? 5 : 14, bh = (B.h - foot - gap * (n - 1)) / n, X = (t) => B.x + B.w * lg(t) / DEC, now = x.t, near2 = 1 - Math.exp(-p.dt * 9), groups = [], put = (c, a, X, Y, d) => { let q = groups.find((o) => o.c === c && o.a === a); if (!q) groups.push(q = { c, a, l: [] }); q.l.push(X, Y, d); }, tails = [];
      p.raw((g) => { g.lineWidth = 1; g.strokeStyle = 'rgba(125,137,148,.17)'; if (!M) for (const t of [10, 100, 1000]) { g.beginPath(); g.moveTo(X(t), B.y); g.lineTo(X(t), B.y + B.h - foot); g.stroke(); } g.strokeStyle = 'rgba(125,137,148,.5)'; for (let k = 0; k < n; k++) { const y = B.y + (bh + gap) * k + bh + .5; g.beginPath(); g.moveTo(B.x, y); g.lineTo(B.x + B.w, y); g.stroke(); } });
      x.rows.forEach((r, k) => {
        const top = B.y + (bh + gap) * k, base = top + bh, H = bh - (M ? 4 : names ? s + 12 : 6), q = nest(r, B.w, H, cap), lit = x.scan && k === 0 ? quant(r.list, Math.max(.001, scanned(x.scan.t))) : x.run && k === 0 ? Math.round(x.run.n) : -1, sum = r.from ? null : x.rows.find((o) => o.from), gone = sum?.from.findIndex((f) => f[0] === r) ?? -1;
        r.list.forEach((t, i) => {
          const late = t > LATE, tx = B.x + q.X[i], ty = base - q.L[i], from = r.from?.[i], tint = late ? CORAL : from ? from[0].tint : r.tint, d = late && q.few ? q.d * 1.35 : q.d; let a = 1;
          if (from) { const u = (now - r.land[i] + POUR) / POUR, o = nests.get(from[0]); if (u < 0 || !o) return; if (u < 1) { put(tint, 1, tx, lerp(o.py[from[1]], ty, ease(u)), d); return; } }
          else { if (now < r.s[i]) return; const fly = r.land[i] - FALL, high = top + (bh - 10) * (.06 + .5 * lane(i)); if (now < fly) { const fx = X(T0 * 10 ** (r.v * (now - r.s[i]))); put(pale(tint), 1, fx, high, Math.max(q.d, M ? 3 : 4)); tails.push(fx, high); return; } if (now < r.land[i]) { const u = (now - fly) / FALL; put(tint, 1, tx, lerp(high, ty, u * u), Math.max(q.d, lerp(4, q.d, u))); q.px[i] = tx; q.py[i] = ty; return; } }
          if (Number.isNaN(q.px[i]) || p.still) { q.px[i] = tx; q.py[i] = ty; } else { q.px[i] += (tx - q.px[i]) * near2; q.py[i] += (ty - q.py[i]) * near2; }
          if (x.scan && k === 0) a = t <= lit || (late && x.scan.t > 5.6) ? 1 : .32; if (gone >= 0 && now > sum.land[gone + i] - POUR) a = .3;
          put(tint, a, q.px[i], q.py[i], d);
        });
      });
      p.raw((g) => { g.fillStyle = css(PAPER, .3); for (let i = 0; i < tails.length; i += 2) g.fillRect(tails[i] - 11, tails[i + 1] - .7, 10, 1.4); for (const { c, a, l } of groups) { g.fillStyle = css(c, a); g.beginPath(); for (let i = 0; i < l.length; i += 3) { const r = l[i + 2] * .46; g.moveTo(l[i] + r, l[i + 1]); g.arc(l[i], l[i + 1], r, 0, 7); } g.fill(); } });
      if (M) return X; for (const [t, w] of [[10, '10 ms'], [100, '100 ms'], [1000, '1 s']]) p.word('ax' + t, X(t), B.y + B.h - 2, w, { size: s, align: 'center' }); if (B.w > 390) p.word('axn', X(316), B.y + B.h - 2, B.w < 600 ? 'answer time' : 'time until the answer', { size: s, align: 'center' });
      const Y = (k, i) => B.y + (bh + gap) * k + s + 2 + i * (s + 8), poles = [], draw1 = (k, t, words, key, i, { color = YELLOW, ghost = 0 } = {}) => { const right = t > 300, lx = right ? Math.min(X(t), X(790)) - (t > 790 ? 6 : 8) : X(t) + 7, y = Y(k, i); poles.push([X(t), y - s * .8, B.y + (bh + gap) * k + bh, color, ghost]); p.word(key, lx, y, words, { size: s, weight: 650, color, align: right ? 'right' : 'left' }); };
      if (names) x.rows.forEach((r, k) => { if (r.name) p.word('nm' + k, B.x + B.w, Y(k, 0), r.name, { size: s, align: 'right', color: PAPER, weight: 650 }); spot.push({ id: k ? 'all' : 'one', label: r.name || 'answers', x: B.x, y: B.y + (bh + gap) * k, w: B.w, h: bh }); });
      for (const f of x.flags) if (x.rows[f.r] && now >= x.rows[f.r].end - .01) draw1(f.r, f.t, f.name, 'fl' + f.r + (f.ghost ? 'g' : ''), f.t > 300 ? 1 + (f.ghost ? 1 : 0) : 0, f);
      if (x.run) { const r = x.rows[0], m = Math.max(1, Math.round(x.run.n)), t = mean(r.order.slice(0, m).map((i) => r.list[i])); poles.push([X(t), Y(0, 0) - s * .8, B.y + bh, YELLOW, 0]); p.word('run', X(t) + 7, Y(0, 0), `average ${ms(t)}`, { size: s, weight: 650, color: YELLOW }); if (m >= 1000) { p.word('run2', X(t) + 7, Y(0, 1), `${faster()} dots are left of it`, { size: s, color: BLUE }); p.word('run3', X(980), B.y + bh - (S ? 12 : 20), 'ten are here', { size: s, color: CORAL, weight: 650, align: 'center' }); } }
      if (x.scan) { const t = x.scan.t, c = scanned(t), at = quant(x.rows[0].list, Math.max(.001, c)); [[1.9, .5, 'p50'], [4, .95, 'p95'], [5.6, .99, 'p99']].forEach(([a, u, name], i) => { if (t >= a) draw1(0, quant(x.rows[0].list, u), `${name} ${ms(quant(x.rows[0].list, u))}`, 'sc' + name, i); }); if (t < 5.6) { poles.push([X(at), B.y + s + 6, B.y + bh, PAPER, 0]); p.word('cnt', X(60), Y(0, 3), `${Math.floor(c * 100)} of 100 counted`, { size: s, color: PAPER, weight: 650 }); } else p.word('tail', X(980), B.y + bh - (S ? 12 : 20), 'the tail', { size: s, color: CORAL, weight: 650, align: 'center' }); }
      p.raw((g) => { for (const [a, y0, y1, c, ghost] of poles) { g.strokeStyle = css(c, .95); g.lineWidth = 1.8; g.setLineDash(ghost ? [4, 5] : []); g.beginPath(); g.moveTo(a, y0); g.lineTo(a, y1); g.stroke(); g.setLineDash([]); } }); return X;
    }

    /* ---------- the drawing: a map of many pieces ---------- */
    const R = dice(11), HOUSES = []; for (let i = 0; i < 18; i++) for (let j = 0; j < 14; j++) if (R() < .8) HOUSES.push([(i + .2 + R() * .12) / 18, (j + .2 + R() * .12) / 14, (.4 + R() * .28) / 18, (.38 + R() * .26) / 14]);
    function town(g, x, y, w, h) {
      const s = Math.min(w, h), P = (a, b) => [x + w * a, y + h * b], road = (c, t, ...l) => { g.strokeStyle = css(c); g.lineWidth = s * t; g.beginPath(); g.moveTo(...P(l[0], l[1])); for (let i = 2; i < l.length; i += 2) g.lineTo(...P(l[i], l[i + 1])); g.stroke(); }, river = (t, c) => { g.strokeStyle = css(c); g.lineWidth = s * t; g.beginPath(); g.moveTo(...P(-.05, .2)); g.bezierCurveTo(...P(.28, .02), ...P(.34, .62), ...P(.62, .56)); g.bezierCurveTo(...P(.82, .52), ...P(.8, .86), ...P(1.05, .9)); g.stroke(); };
      g.lineCap = 'round'; g.lineJoin = 'round'; g.fillStyle = 'rgb(27,42,57)'; g.fillRect(x, y, w, h); g.fillStyle = 'rgb(30,72,62)'; g.beginPath(); g.roundRect(...P(.64, .08), w * .27, h * .25, s * .04); g.fill(); g.beginPath(); g.roundRect(...P(.07, .68), w * .24, h * .22, s * .04); g.fill();
      for (let i = 1; i < 9; i++) { road([48, 66, 84], .007, i / 9, 0, i / 9, 1); road([48, 66, 84], .007, 0, i / 9, 1, i / 9); } g.fillStyle = 'rgb(52,72,92)'; g.beginPath(); for (const [a, b, c, d] of HOUSES) { if ((a > .62 && a < .92 && b > .04 && b < .34) || (a > .04 && a < .32 && b > .65 && b < .92)) continue; g.rect(x + w * a, y + h * b, w * c, h * d); } g.fill();
      river(.115, [20, 32, 45]); river(.092, [58, 118, 168]); g.fillStyle = 'rgb(58,118,168)'; g.beginPath(); g.ellipse(...P(.79, .2), w * .055, h * .045, 0, 0, 7); g.fill();
      for (const [c, t] of [[[18, 28, 39], .034], [[134, 152, 170], .02]]) { road(c, t, -.05, .46, .36, .4, .7, .4, 1.05, .3); road(c, t, .46, -.05, .47, .4, .4, .7, .44, 1.05); road(c, t, .7, .4, .74, .72, .7, 1.05); } g.fillStyle = 'rgb(134,152,170)'; g.beginPath(); g.arc(...P(.47, .4), s * .036, 0, 7); g.fill(); g.fillStyle = 'rgb(27,42,57)'; g.beginPath(); g.arc(...P(.47, .4), s * .017, 0, 7); g.fill();
    }
    function city(p, x, B) {
      const { q, v: pace, again: twice } = x.page, [cols, rows] = GRID[q.n], c = clock(x), w = B.w / cols, h = B.h / rows, e = Math.min(1, w * .04), at = (i) => [B.x + (i % cols) * w + e / 2, B.y + Math.floor(i / cols) * h + e / 2, w - e, h - e], beatA = p.still ? 1 : .55 + .45 * Math.sin(p.t * 7);
      p.raw((g) => {
        g.fillStyle = 'rgb(9,15,22)'; g.beginPath(); g.roundRect(B.x - 3, B.y - 3, B.w + 6, B.h + 6, 6); g.fill(); g.save(); g.beginPath(); q.list.forEach((m, i) => { if (m.end <= c) g.rect(...at(i)); }); g.clip(); town(g, B.x, B.y, B.w, B.h); g.restore();
        q.list.forEach((m, i) => { const age = (lg(Math.max(c, T0)) - lg(m.end)) / pace; if (age >= 0) { if (age < .3) { g.fillStyle = css(m.end > LATE ? CORAL : m.two ? YELLOW : BLUE, .75 * (1 - age / .3)); g.fillRect(...at(i)); } return; } const a = at(i), late = c > 28 || (twice && c > P95); g.fillStyle = late ? css(c > 28 ? CORAL : YELLOW, .18 + .3 * beatA) : 'rgb(17,27,38)'; g.fillRect(...a); if (late && w > 5) { g.strokeStyle = css(c > 28 ? CORAL : YELLOW, .95); g.lineWidth = p.mini ? 1.2 : 2; g.strokeRect(a[0] + 1, a[1] + 1, a[2] - 2, a[3] - 2); } });
        g.strokeStyle = c >= q.t ? css(q.t > LATE ? CORAL : BLUE, .8) : 'rgba(125,137,148,.35)'; g.lineWidth = p.mini ? 1.3 : 2; g.beginPath(); g.roundRect(B.x - 3, B.y - 3, B.w + 6, B.h + 6, 6); g.stroke();
      }); spot.push({ id: 'page', label: 'The page', x: B.x, y: B.y, w: B.w, h: B.h });
    }
    const missing = (x) => { const q = x.page.q, c = clock(x); return q.list.filter((m) => m.end > c).length; };
    function watch(p, x, X, Y, right, big) { const s = small(p), q = x.page || x.pages, c = clock(x), n = x.page ? missing(x) : x.pages.list.filter((o) => o.t > c).length, slowest = x.page ? x.page.q.t : Math.max(...x.pages.list.map((o) => o.t)), lateNow = c > 28 && n > 0, of = x.page ? (n ? `${count(n)} ${n === 1 ? 'piece is' : 'pieces are'} missing` : 'the page is done') : c < 60 ? 'loading' : `${slow(x.pages.list)} of 100 ${slow(x.pages.list) === 1 ? 'is' : 'are'} slow`; p.word('clk', X, Y, ms(Math.min(c, slowest)), { size: big, weight: 750, color: lateNow ? CORAL : YELLOW }); p.word('sta', right || X, right ? Y : Y + s + 9, of, { size: s, align: right ? 'right' : 'left', color: (x.page ? lateNow : c > 60 && slow(x.pages.list) > 5) ? CORAL : PAPER, weight: 650 }); }

    /* a hundred small pages. A page with a hole turns coral, and stays it: it was slow */
    function sheet(p, x, B) {
      const c = clock(x), w = B.w / 10, h = B.h / 10, e = p.slim ? 1.5 : 3; p.raw((g) => { x.pages.list.forEach((q, i) => {
        const X = B.x + (i % 10) * w + e / 2, Y = B.y + Math.floor(i / 10) * h + e / 2, W = w - e, H = h - e, holes = q.holes ??= q.list.map((m, k) => [m.end, k]).filter(([t]) => t > 24), [cols, rows] = GRID[q.n], bad = q.t > LATE && c > 28, in1 = clamp((lg(Math.max(c, T0)) - lg(6)) / (lg(18) - lg(6))), done = c >= q.t;
        g.fillStyle = 'rgb(14,22,31)'; g.beginPath(); g.roundRect(X, Y, W, H, 2.5); g.fill(); g.globalAlpha = in1; g.fillStyle = css(bad ? [112, 48, 44] : [34, 56, 76]); g.beginPath(); g.roundRect(X, Y, W, H, 2.5); g.fill(); g.strokeStyle = css(bad ? [186, 92, 78] : [84, 146, 200]); g.lineWidth = Math.min(W, H) * .11; g.beginPath(); g.moveTo(X + 1, Y + H * .24); g.bezierCurveTo(X + W * .4, Y + H * .1, X + W * .4, Y + H * .75, X + W - 1, Y + H * .8); g.stroke(); g.globalAlpha = 1;
        if (!done) for (const [t, k] of holes) if (t > c && c > 14) { const z = Math.max(3, W / cols); g.fillStyle = css(t > LATE ? [255, 214, 204] : [14, 22, 31]); g.fillRect(X + W * (k % cols) / cols, Y + H * Math.floor(k / cols) / rows, z, Math.max(3, H / rows)); } if (bad) { g.strokeStyle = css(CORAL, .95); g.lineWidth = 1.3; g.beginPath(); g.roundRect(X + .6, Y + .6, W - 1.2, H - 1.2, 2.5); g.stroke(); }
      }); });
    }
    /* how many of 100 pages are slow, against the servers a page needs */
    function graph(p, x, B) {
      const S = p.slim, s = small(p), G = x.graph, u = ease((x.t - G.from) / G.secs), n = 10 ** lerp(0, Math.log10(G.to), u), f = (sl, ag) => (k) => T.share(k, sl, ag ? P95 : Infinity) * 100, both = G.done.length && !G.again;
      const g = plot(p, 'pl', B.x, B.y, B.w, B.h, { xs: [1, 3000], ys: [0, 100], log: true, tx: (S ? [1, 100] : [1, 10, 100, 1000]).map((k) => [k, count(k)]), ty: [[0, '0'], [50, '50'], [100, '100']], names: ['', S ? 'slow pages of 100' : 'slow pages of 100, by the servers a page needs'], curves: [...G.done.map(([sl, to]) => ({ f: f(sl), color: CORAL, a: .75, dash: G.again ? 1 : 0 })), { f: f(G.slow, G.again), color: G.done.length ? BLUE : CORAL, fill: 1, to: n }], dot: [n, f(G.slow, G.again)(n)] });
      if (u >= 1) { const y = T.share(G.to, G.slow, G.again ? P95 : Infinity) * 100; p.word('pt', g.x(G.to) - 9, g.y(y) - 9, `${count(G.to)}: ${Math.round(y)}`, { size: s, weight: 650, color: YELLOW, align: 'right' }); }
      if (both && !S) { p.word('c1', g.x(92), g.y(72), '1 in 100 slow', { size: s, color: CORAL, align: 'right' }); p.word('c2', g.x(1050), g.y(34), '1 in 10,000', { size: s, color: BLUE, align: 'right' }); } if (G.again && !S) { p.word('c1', g.x(92), g.y(72), 'asked once', { size: s, color: CORAL, align: 'right' }); p.word('c2', g.x(2700), g.y(33), 'asked again', { size: s, color: BLUE, align: 'right' }); }
    }
    /* counts in boxes, and their sum */
    function boxesOf(p, x, F) {
      const S = p.slim, s = small(p), t = x.t - x.box.at, L = [['server A', T.boxes(A()), BLUE], ['server B', T.boxes(B()), VIOLET], ['both', T.boxes([...A(), ...B()]), BLUE]], left = S ? 0 : 92, cw = (F.w - left) / 8, foot = s + 10, bh = (F.h - foot) / 3, k99 = T.boxOf(L[2][1], .99);
      L.forEach(([name, l, tint], r) => { const base = F.y + bh * (r + 1) - 6, room = bh - s * (S ? 2 : 1) - 18, on = r < 2 || t > 1.3; if (S) p.word('bn' + r, F.x, F.y + bh * r + s, name, { size: s, weight: 650, color: PAPER }); else p.word('bn' + r, F.x, base - 6, name, { size: s, weight: 650, color: PAPER });
        l.forEach((n, i) => { const x0 = F.x + left + i * cw, yes = r === 2 && i === k99 && t > 2.4, u = r < 2 ? ease(clamp((t - i * .05) / .5)) : ease(clamp((t - 1.3 - i * .08) / .6)), hh = Math.max(2, room * n / 500 * u); p.bar(`bx${r}${i}`, x0 + 2, base - hh, cw - 4, hh, { color: yes ? YELLOW : n ? (i > 6 ? CORAL : tint) : [44, 58, 74], r: 3 }); if (on) p.word(`bc${r}${i}`, x0 + cw / 2, base - hh - 6, count(Math.round(n * u)), { size: s, align: 'center', color: yes ? YELLOW : n ? PAPER : SUB, weight: n ? 650 : 500 }); }); });
      if (t > 2.4) { const x0 = F.x + left + k99 * cw, y1 = F.y + bh * 3 - 2, hh = S ? 44 : 74; p.raw((g) => { g.fillStyle = css(YELLOW, .12); g.strokeStyle = css(YELLOW, .95); g.lineWidth = 2; g.beginPath(); g.roundRect(x0 - 1, y1 - hh, cw + 2, hh, 5); g.fill(); g.stroke(); }); p.word('hit', x0 + cw / 2, y1 - hh - 8, 'p99', { size: s, weight: 700, color: YELLOW, align: 'center' }); }
      T.EDGES.slice(1).forEach((e, i) => p.word('be' + i, F.x + left + (i + .5) * cw, F.y + F.h - 1, count(e), { size: s, align: 'center' })); if (!S) p.word('bem', F.x, F.y + F.h - 1, 'up to, in ms', { size: s });
    }
    /* what Google measured, on the same time axis */
    function paper(p, x, B) {
      const S = p.slim, s = small(p), t = x.t - x.bars.at, c = T0 * 10 ** (.74 * t), foot = s + 9, X = (v) => B.x + B.w * lg(v) / DEC, bh = (B.h - foot) / 2, L = [['asked once', PAPER13.once, CORAL], [S ? 'asked again after 10 ms' : 'asked again after 10 ms, for 2% more requests', PAPER13.again, YELLOW]];
      p.raw((g) => { g.strokeStyle = 'rgba(125,137,148,.17)'; g.lineWidth = 1; for (const v of [10, 100, 1000]) { g.beginPath(); g.moveTo(X(v), B.y + s + 12); g.lineTo(X(v), B.y + B.h - foot); g.stroke(); } }); p.word('pt', B.x, B.y + s, S ? 'the slowest 1 in 1,000 reads' : 'the slowest 1 in 1,000 reads of 1,000 values, measured by Google', { size: s, color: SUB });
      L.forEach(([name, v, color], i) => { const y = B.y + s + 14 + i * (bh - 8), hh = Math.min(S ? 34 : 62, bh * .42), e = Math.min(v, c); p.word('pn' + i, B.x, y + s + 2, name, { size: s, weight: 650, color: PAPER }); p.raw((g) => { g.fillStyle = css(color, .92); g.beginPath(); g.roundRect(B.x, y + s + 12, Math.max(4, X(e) - B.x), hh, 6); g.fill(); }); const inside = X(e) - B.x > B.w * .5; p.word('pv' + i, inside ? X(e) - 12 : X(e) + 12, y + s + 12 + hh / 2 + 8, ms(e), { size: S ? 18 : 26, weight: 750, color: inside ? PAPER : color, align: inside ? 'right' : 'left' }); });
      for (const [v, w] of [[10, '10 ms'], [100, '100 ms'], [1000, '1 s']]) p.word('ax' + v, X(v), B.y + B.h - 2, w, { size: s, align: 'center' });
    }
    /* servers with the requests that wait in front of them */
    function towers(p, x, B, q, k, name, value, scale) {
      const S = p.slim, s = small(p), n = q.srv.length, cw = B.w / n, base = B.y + B.h - (S ? 12 : 20), wait = T.inLine(q); p.word('tn' + k, B.x, B.y + s, name, { size: s, weight: 650, color: PAPER }); p.word('tl' + k, B.x + B.w, B.y + s, `${count(wait)} wait`, { size: s, align: 'right', color: wait > 200 ? CORAL : SUB, weight: 650 }); p.word('tp' + k, B.x, B.y + s * 2 + 8, value === '?' ? 'p99' : `p99 ${value}`, { size: s, color: YELLOW, weight: 650 });
      p.raw((g) => { q.srv.forEach((m, i) => { const X = B.x + i * cw + 1, W = Math.max(2, cw - 2), l = m.line.length, hh = l * scale; g.fillStyle = css(m.now ? (m.end - q.t > 60 ? CORAL : YELLOW) : [58, 74, 92]); g.beginPath(); g.roundRect(X, base + 2, W, S ? 8 : 14, 2); g.fill(); if (!l) return; const old = q.t - m.line[0].at; g.fillStyle = css(blend(BLUE, CORAL, clamp((old - 80) / 700))); if (scale > 2.6) for (let j = 0; j < l; j++) g.fillRect(X, base - (j + 1) * scale + .6, W, scale - 1); else g.fillRect(X, base - hh, W, hh); }); });
    }

    function draw(p) {
      const x = st.x, { w, h } = p, S = p.slim, s = small(p); spot = []; if (!x) return;
      if (p.mini) { if (x.page) { city(p, x, { x: 10, y: 10, w: h - 20, h: h - 20 }); heaps(p, x, { x: h + 4, y: 8, w: w - h - 12, h: h - 14 }, { cap: 4.6, names: 0 }); spot = []; } return; }
      const all = { x: S ? 8 : 22, y: S ? 4 : 10, w: w - (S ? 16 : 44), h: h - (S ? 8 : 18) }; if (x.look === 'rows') { heaps(p, x, all); return; } if (x.look === 'boxes') { boxesOf(p, x, all); return; } if (x.look === 'paper') { paper(p, x, all); return; }
      if (x.look === 'farm') { const v1 = seenBy(x), long = Math.max(24, ...x.farms.flatMap((q) => q.srv.map((m) => m.line.length))); const Bs = S ? [0, 1].map((k) => ({ x: 8, y: 4 + k * (h / 2), w: w - 16, h: h / 2 - 8 })) : [0, 1].map((k) => ({ x: 22 + k * (w / 2), y: 12, w: w / 2 - 44, h: h - 26 })), want = (Bs[0].h - (S ? 12 : 20) - s * 2 - 18) / long; tall = p.still || !tall ? want : Math.min(want * 1.15, lerp(tall, want, 1 - Math.exp(-p.dt * 5))); x.farms.forEach((q, k) => towers(p, x, Bs[k], q, k, k ? 'asked twice, at once' : 'asked once', v1[k], Math.min(tall, want))); return; }
      if (x.look === 'free') { if (S) { city(p, x, { x: 9, y: 7, w: w - 18, h: 84 }); watch(p, x, 8, 112, w - 8, 18); heaps(p, { ...x, rows: x.rows.slice(1), flags: x.flags.map((f) => ({ ...f, r: 0 })) }, { x: 8, y: 118, w: w - 16, h: h - 122 }); } else { const L = w * .42; city(p, x, { x: 20, y: 66, w: L - 24, h: h - 84 }); watch(p, x, 20, 42, L - 4, 28); heaps(p, x, { x: L + 26, y: 8, w: w - L - 46, h: h - 16 }); } return; }
      if (x.look === 'page') { if (!x.page) return; if (S) { city(p, x, { x: 9, y: 7, w: w - 18, h: 116 }); watch(p, x, 8, 146, w - 8, 20); heaps(p, x, { x: 8, y: 152, w: w - 16, h: h - 156 }, { names: 0 }); } else { const L = Math.min(w * .47, h * 1.05); city(p, x, { x: 20, y: 18, w: L - 24, h: h - 38 }); watch(p, x, L + 26, 52, 0, 44); ask(p, x, heaps(p, x, { x: L + 26, y: 92, w: w - L - 46, h: h - 100 }, { names: 0 }), 92, h - 100); } return; }
      if (S) { sheet(p, x, { x: 6, y: 6, w: w * .46, h: h - 14 }); const X = w * .46 + 16; watch(p, x, X, 24, 0, 20); graph(p, x, { x: X, y: 56, w: w - X - 6, h: h - 62 }); } else { const L = Math.min(w * .47, h * 1.05); sheet(p, x, { x: 18, y: 15, w: L - 20, h: h - 32 }); watch(p, x, L + 26, 52, 0, 44); graph(p, x, { x: L + 26, y: 96, w: w - L - 46, h: h - 108 }); }
    }
    /* the moment in which a second server is asked */
    function ask(p, x, X, y, h) { if (!x.page.again) return; const s = small(p); p.raw((g) => { g.strokeStyle = css(YELLOW, .9); g.lineWidth = 1.8; g.setLineDash([6, 5]); g.beginPath(); g.moveTo(X(P95), y + s + 14); g.lineTo(X(P95), y + h - s - 9); g.stroke(); g.setLineDash([]); }); p.word('ask', X(P95) + 2, y + s + 4, `after ${ms(P95)}: ask again`, { size: s, color: YELLOW, weight: 650 }); }
    return scene;
  },
};
