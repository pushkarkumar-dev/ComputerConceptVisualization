/* Serving a language model, in three pictures: one answer and what it leaves in the cache; the memory of the card as a field of pages;
   seats over time. The server is run/sims/serving.js, and the sizes of the models and the cards are real. */
import { clamp, lerp, ease, outBack, count, arc, line, css, blend, dice, PAPER, SUB, YELLOW, BLUE, TEAL, CORAL } from '../pen.js';
import { MODELS, CARDS, PAGE, LONGEST, REST, room, perToken, pagesFor, fit, reads, Server, crowd, finish, lanes, mixed, share, still, LENGTHS } from '../sims/serving.js';

const WORDS = ['What', 'is', 'a', 'token', '?', 'A', 'word', ',', 'or', 'a', 'piece', 'of', 'one', '.'], ASKED = 5, ANSWER = WORDS.length - ASKED, LAYERS = 36, KEPT = WORDS.length - 1;
const [SMALL, BIG] = MODELS, CARD = CARDS[0], FREE8 = room(SMALL, 16, CARD), FREE14 = room(BIG, 16, CARD), gb = (b) => (b / 1e9).toFixed(1), mb = (n) => (n * perToken(SMALL) / 1e6).toFixed(1), toks = (x) => `${count(x)} tokens`;
/* chapter two: questions of 600 tokens and answers of 400. The last one with the same 512 tokens at the start */
const FIT = { reserve: fit(FREE8.pages, 1000, { memory: 'reserve' }), pages: fit(FREE8.pages, 1000), shared: fit(FREE8.pages, 1000, { shared: 512 }) };
const house = (o, n, every) => { const s = new Server({ pages: FREE8.pages, seats: n, every, stay: true, ...o }); for (let i = 0; i < n + 12; i++) s.add(600, 400); return s; }, sat = (n) => (s) => s.running.length === n && s.running.every((r) => r.state === 'done');
/* a server that has run until fin */
const over = (make, fin) => { const s = make(); while (!fin(s)) s.step(); s.events = []; return s; }, HOUSE = () => house({}, FIT.pages, 3), WHO = 30, places = (r) => r.pages.length * PAGE - 1000;
/* chapter four: as many questions of 300 tokens as fit, and answers of 500. It starts when these questions have been read */
const MANY = Math.floor(FREE14.pages / pagesFor(301)), FEW = fit(FREE14.pages, 800), rush = (seats) => { const s = crowd({ n: MANY, answer: 500, pages: FREE14.pages, seats }), b = s.budget; s.budget = Infinity; s.step(); s.budget = b; return s; }, ALL = finish(rush()), SOME = finish(rush(FEW)), worst = (s, k) => Math.max(...s.done.map((r) => r[k]));
/* the step in which the first one has to go, a little after the last one, and how many have not said a word after 900 steps with fewer seats */
const after = (n, more) => { const s = rush(); while (s.thrown < n) s.step(); return s.t + more; }, FULL = after(1, 0), LAST = after(ALL.thrown, 24), LONG = 900, LEFT = over(() => rush(FEW), (s) => s.t >= LONG).line.length;
const FIXED = lanes('fixed'), NEXT = lanes('continuous'), WHOLE = mixed(false), PIECES = mixed(true), pct = (x) => `${Math.round(x * 100)}%`;

/* is: the proof that the sentence is true when the step is over (scripts/check.mjs).
   do: what a step does.  secs: how long it runs at least.   make, fin, pace [from, to, starts at second, takes seconds]: a server that runs until fin.
   a, b: the two timetables, from, to: which steps run */
const CHAPTERS = [
  { name: 'One word at a time', hook: 'The model writes one token after the other. What does it have to keep?', steps: [
    { t: 'The question', s: 'The question is read in one go. Every token leaves a **key** and a **value** in each of the 36 layers.', do: { view: 'tokens', secs: 3.8 }, is: () => typed(0, 99).read === ASKED && SMALL.layers === LAYERS },
    { t: 'One new token', s: 'For the next word only the newest token is read. In every layer it looks back at the keys and values of all the others.', do: { view: 'tokens', secs: 4.6 }, is: () => typed(1, 99).read === ASKED + 1 && typed(1, 99).words === ASKED + 2 },
    { t: 'The rest of the answer', s: 'And so on, one token after the other. What they leave behind is kept: that is the **KV cache**.', do: { view: 'tokens', secs: 4.5 }, is: () => typed(2, 99).read === reads(ASKED, ANSWER) && typed(2, 99).cols === KEPT && typed(2, 99).words === WORDS.length },
    { t: 'Without the cache', s: () => `${reads(ASKED, ANSWER, false)} instead of ${reads(ASKED, ANSWER)}. For a question of 600 tokens and an answer of 400 it would be **${Math.round(reads(600, 400, false) / reads(600, 400))} times** as much.`, key: 1, bad: 1, do: { view: 'tokens', low: 1, secs: 6.8 }, is: () => typed(3, 99).again === reads(ASKED, ANSWER, false), ask: { q: 'Now without the cache: for every new word, everything before it is read again. How many tokens is that for this answer?', options: [{ t: '13 tokens', no: 'That is with the cache.' }, { t: '26 tokens', no: 'Twice is not enough.' }, '81 tokens'], right: () => [13, 26, 81].indexOf(reads(ASKED, ANSWER, false)) } },
    { t: 'What it costs', s: () => `The price is memory: ${Math.round(perToken(SMALL) / 1000)} KB for each token, until the answer is done. Room for 16 tokens is one **page**.`, key: 1, do: { view: 'tokens', low: 1, secs: 7 }, is: () => perToken(SMALL) === 2 * LAYERS * 8 * 128 * 2 && PAGE === 16 },
  ] },
  { name: 'How many fit?', hook: 'Nobody knows how long an answer will get. How much room should each one have?', steps: [
    { t: 'The model moves in', s: () => `This card has ${Math.round(CARD.bytes / 1e9)} GB, sold as ${CARD.sold}. The weights of ${SMALL.name} take ${gb(FREE8.weights)}, and that never changes. The rest is for the caches.`, do: { view: 'memory', make: () => new Server({ pages: FREE8.pages }), fin: () => true, grow: 1, secs: 2.6 }, is: (s) => s.pages === FREE8.pages && FREE8.free > 0 },
    { t: 'Room for the longest', s: () => `An answer may get 4,096 tokens long, so each one gets that much room. **${FIT.reserve}** fit, and three of four pages stay empty.`, key: 1, do: { view: 'memory', make: () => house({ memory: 'reserve' }, FIT.reserve, 1), fin: sat(FIT.reserve), pace: [14, 230, 2, 1.3], strip: 16 }, is: (s) => s.running.length === FIT.reserve && s.free < pagesFor(LONGEST) && Math.round(s.used / s.pages * 4) === 1 },
    { t: 'A page when it is needed', s: () => `**${FIT.pages} answers.** Nobody holds more than 15 empty places now: the rest of the last page.`, key: 1, do: { view: 'memory', make: HOUSE, fin: sat(FIT.pages), pace: [20, 230, 1.9, 1.3], strip: 6 }, is: (s) => s.running.length === FIT.pages && s.free < pagesFor(1000) && s.running.every((r) => places(r) <= 15), ask: { q: 'Now an answer takes a page only when it needs one. Each still ends up with 1,000 tokens. How many fit?', options: [{ t: '27 again', no: 'They hold much less now.' }, { t: 'About 50', no: 'It is more than that.' }, '109'], right: () => [27, 50, 109].indexOf(FIT.pages) } },
    { t: 'Anywhere in memory', s: 'The pages of one answer may lie anywhere. A small table knows where each of them is.', do: { view: 'memory', on: 1, make: () => over(HOUSE, sat(FIT.pages)), fin: () => true, secs: 5.2, strip: 6, pick: WHO }, is: (s) => { const l = s.running[WHO].pages; return l.length === pagesFor(1000) && l.filter((x, k) => k && x !== l[k - 1] + 1).length > 20; } },
    { t: 'The same beginning', s: () => `Here all questions start with the same 512 tokens: the instructions. Kept only once, **${FIT.shared}** answers fit.`, key: 1, do: { view: 'memory', make: () => house({ shared: 512 }, FIT.shared, 6), fin: sat(FIT.shared), pace: [20, 230, 1.9, 1.3], strip: 6 }, is: (s) => s.running.length === FIT.shared && s.common === 512 / PAGE && s.free < pagesFor(1000) - s.common },
  ] },
  { name: 'When may the next one start?', hook: 'Four seats and twelve answers. Some are three times as long as others.', steps: [
    { t: 'Four at a time', s: 'Four answers run at the same time. In every step each of them gets one token.', do: { view: 'seats', a: 'fixed', from: 0, to: 10, pace: 3 }, is: () => FIXED[0].every((e) => e?.[1] === 'w') && FIXED.slice(0, 10).flat().every((e) => !e || e[0] <= 4) },
    { t: 'The longest decides', s: () => `The next four have to wait for the longest of the first four. **${FIXED.length} steps**, and ${pct(1 - share(FIXED))} of the seats' time is lost.`, key: 1, bad: 1, do: { view: 'seats', a: 'fixed', from: 10, to: FIXED.length, pace: 5 }, is: () => FIXED[LENGTHS[1]].map((e) => e?.[0]).join() === '5,6,7,8' && LENGTHS[1] === Math.max(...LENGTHS.slice(0, 4)) },
    { t: 'The next one at once', s: () => `**${NEXT.length} steps.** This is **continuous batching**: no seat waits for the longest answer.`, key: 1, do: { view: 'seats', a: 'fixed', b: 'next', from: 0, to: NEXT.length, pace: 4.4 }, is: () => { const last = NEXT.findIndex((row) => row.some((e) => e?.[0] === LENGTHS.length)); return NEXT.length < FIXED.length && NEXT.slice(0, last + 1).every((row) => row.every(Boolean)); }, ask: { q: 'Now the next answer comes in as soon as a seat is free. How many steps do the same twelve need?', options: [{ t: '10 steps', no: '62 tokens on four seats take at least 16.' }, '17 steps', { t: '24 steps', no: 'It saves more than that.' }], right: () => [10, 17, 24].indexOf(NEXT.length) } },
    { t: 'A long question', s: () => `They stand still for ${still(WHOLE)} steps. For three people the text stops in the middle of a sentence.`, bad: 1, do: { view: 'seats', a: 'whole', from: 0, to: WHOLE.length, pace: 3.4 }, is: () => still(WHOLE) === 8 && WHOLE[4].filter((e) => e[1] === 'x').length === 3, ask: { q: 'A question of 3,000 tokens comes in. Reading it takes as long as 8 steps. What do the three running answers do?', options: [{ t: 'They go on', no: 'They share one GPU, and it is busy reading.' }, 'They stand still'], right: () => +(still(WHOLE) > 0) } },
    { t: 'In pieces', s: 'The question in 8 pieces, one in each step. Now the others go on, and the new answer starts about as early.', key: 1, do: { view: 'seats', a: 'whole', b: 'pieces', from: 0, to: PIECES.length, pace: 3.8 }, is: () => { const starts = (log) => log.findIndex((row) => row[3]?.[1] === 'w'); return still(PIECES) === 0 && starts(PIECES) === starts(WHOLE); } },
  ] },
  { name: 'The memory runs out', hook: 'Every answer grows. What happens when no page is free?', steps: [
    { t: 'A bigger model', s: () => `${BIG.name} takes ${gb(FREE14.weights)} of the 34 GB. What is left makes ${count(FREE14.pages)} pages, and **${MANY}** questions fit.`, do: { view: 'memory', big: 1, make: () => rush(), fin: () => true, grow: 1, reveal: 1, secs: 3.6, strip: 4 }, is: (s) => s.running.length === MANY && s.free < pagesFor(301) },
    { t: 'No page left', s: 'Who came last is thrown out, in the middle of its answer. The others share its pages, and soon the next one has to go.', bad: 1, do: { view: 'memory', big: 1, on: 1, make: () => rush(), fin: (s) => s.t >= FULL + 12, pace: [2.6, 5, 1.8, 1], strip: 4 }, is: (s) => s.thrown > 1 && s.line.at(-1).id === MANY && s.line.every((r) => r.wrote > 0 && r.wrote < r.answer) && s.running.every((r) => r.id < s.line[0].id), ask: { q: () => `All ${MANY} answers grow at the same time, and after ${FULL} steps no page is free. What does the server do?`, options: [{ t: 'All of them wait', no: 'Then nobody would ever finish.' }, 'It throws one out', { t: 'It gives up', no: `Then all ${MANY} would be lost.` }], right: () => (ALL.thrown > 0 ? 1 : 0) } },
    { t: 'Start over', s: () => `Later it reads its question and its own words again. That happened **${ALL.thrown} times**, and one answer stood still for ${count(worst(ALL, 'gap'))} steps.`, key: 1, bad: 1, do: { view: 'memory', big: 1, on: 1, make: () => { const s = rush(); while (s.t < FULL + 12) s.step(); return s; }, fin: (s) => s.t >= LAST, pace: [12, 250, .4, 2], strip: 4 }, is: (s) => s.thrown === ALL.thrown && s.again > 0 && Math.max(...[...s.done, ...s.running].map((r) => r.gap)) === worst(ALL, 'gap') },
    { t: 'Fewer at once', s: () => `Only ${FEW} at once, and nobody is thrown out. But ${LEFT} wait more than ${LONG} steps for their first word. Somebody always waits.`, key: 1, do: { view: 'memory', big: 1, make: () => rush(FEW), fin: (s) => s.t >= LONG, pace: [12, 270, .4, 2], strip: 4 }, is: (s) => !s.thrown && !SOME.thrown && s.line.length === LEFT && s.line.every((r) => !r.wrote) },
  ] },
];
const BANDS = { fixed: ['All four together', FIXED], next: ['The next one at once', NEXT], whole: ['The long question in one go', WHOLE], pieces: ['The long question in 8 pieces', PIECES] };
/* for the checker: is the sentence of this step true when it is over? */
export const story = (c, i) => { const { do: d, is } = CHAPTERS[c].steps[i]; return is(d.make ? over(d.make, d.fin) : null); };

/* chapter one: [from second, to second, first column, last column + 1] for every run through the layers */
const PASS = [[[1.2, 3.1, 0, ASKED]], [[.5, 3.8, ASKED, ASKED + 1]], Array.from({ length: 7 }, (_, j) => [.35 + j * .53, .77 + j * .53, 6 + j, 7 + j]), Array.from({ length: ANSWER }, (_, j) => [.5 + j * .64, 1.02 + j * .64, 0, ASKED + j]), []];
/* chapter one is a function of time: which words are there, how far has the light climbed, how many tokens went through the model */
function typed(step, u) {
      const r = { words: [0, 6, 7, ASKED, WORDS.length, 0][step], cols: [0, 5, 6, 0, KEPT][step], read: [0, 5, 6, KEPT, KEPT][step], again: 0, from: 0, to: 0, at: -1, pass: -1, since: 9 }; if (!step) r.words = clamp(Math.floor((u - .1) / .17) + 1, 0, ASKED);
      for (const [a, b, from, to] of PASS[step]) { if (u < a) break; r.pass++; r.from = from; r.to = to; const part = clamp((u - a) / (b - a)), n = step === 3 ? 'again' : 'read'; if (part < 1) { r.at = part; if (!from) r.cols = 0; r[n] += Math.floor((to - from) * part); r.since = 9; } else { r.at = -1; r.cols = to; r.words = to + 1; r[n] += to - from; r.since = u - b; } } return r;
    }
/* one colour for each request. Yellow and coral keep their meaning: live, and bad */
const TONES = [[64, 134, 214], [40, 156, 142], [136, 108, 208], [92, 166, 98], [178, 104, 166], [70, 108, 168], [162, 142, 204], [48, 126, 100], [118, 152, 190], [124, 88, 158], [76, 172, 186], [170, 122, 88]], SAME = [204, 212, 220], tone = (id) => (id < 0 ? SAME : TONES[(id * 5) % 12]), READS = [52, 112, 190], OTHERS = [, TONES[1], TONES[2], TONES[3], TONES[4]];
const SHADE = (() => { const r = dice(7); return Array.from({ length: PAGE * LAYERS * 2 }, () => .42 + .58 * r()); })(), KEYS = [[26, 58, 96], [110, 176, 250]], VALUES = [[20, 70, 68], [92, 208, 194]];

export default {
  id: 'llm-serving', rule: 'The weights have a fixed size. The cache grows with every word, so it decides how many answers fit.', made: 'A simulation with the real sizes of the model and the card',
  create({ ring = () => {}, mini = false } = {}) {
    let view = 'tokens', where = [0, 0], job = CHAPTERS[0].steps[0].do, two = () => (job.b || job.low ? 1 : 0), clock = 0, real = 0, tail = 0, debt = 0, free = false, trial = null, words = 0, sung = -9, cried = -9;
    let s = new Server({ pages: FREE8.pages }), rig = { m: SMALL, bits: 16, c: CARD }, strip = 6, shown = Infinity, flights = [], outs = new Map(), wipe = false, sent = -9, group = 0, past = [], k = 0, split = 0, kept = null, roll = dice(4);
    const load = (x) => { s = x; s.events = []; wipe = true; flights = []; debt = 0; };
    const sing = (v, kind = 'soft', gap = .12) => { if (real - sung > gap) { sung = real; ring('step', v, kind); } };

    /* one step of the server, with its lights and its notes */
    function advance() {
      s.step(); let done = 0, out = 0;
      for (const e of s.events) {
        if (e.kind === 'in') { outs.delete(e.r.id); if (flights.length < 12 && real - sent > .07) { sent = real; flights.push({ t: real, home: e.r.pages[0], c: tone(e.r.id), in: 1 }); } sing(.25 + (e.r.id % 9) * .06); if (s.running.length > group) group = s.running.length; }
        else if (e.kind === 'out') { out++; outs.set(e.r.id, real); if (flights.length < 16) flights.push({ t: real, home: e.home, c: CORAL }); if (real - cried > .9) { cried = real; ring('no'); } }
        else { done++; outs.delete(e.r.id); sing(.8); }
      }
      s.events = []; if (free) s.done.length = 0; past.push([done, out]); if (past.length > 100) past.shift(); if (!s.running.length) group = 0;
    }
    const pace = ([a, b, at, takes], u) => lerp(a, b, ease((u - at) / takes)), lately = (i) => past.reduce((n, x) => n + x[i], 0);
    /* how many a fixed batch takes: as many as fit if all of them are of average length */
    const batch = (v, pages) => (v.batch === 'fixed' && pages ? Math.max(1, fit(pages, Math.min(LONGEST, Math.max(v.ask, v.shared && v.shared + 16) + v.answer), v)) : Infinity);
    /* somebody is always waiting: lengths around the two sliders, most answers short and a few long */
    function feed() { const q = kept, most = Number.isFinite(s.seats) ? s.seats + 10 : 40; while (s.line.length < most) { const ask = clamp(Math.round(q.ask * (.5 + roll())), q.shared ? q.shared + 16 : 16, LONGEST - 600); s.add(ask, clamp(Math.round(q.answer * Math.min(3, -Math.log(1 - roll() * .97))), 8, LONGEST - ask - 1)); } }

    const scene = {
      chapters: CHAPTERS, close: 'The weights stay as they are, the caches grow. So the free memory decides how many people can talk to the model at once.',
      follow(c, i, instant) {
        const goon = !instant && !free && !trial && where[0] === c && where[1] === i - 1 && scene.rest; free = false; trial = null; where = [c, i]; job = CHAPTERS[c].steps[i].do; if (instant || view !== job.view) split = two(); view = job.view; clock = 0; debt = 0; shown = Infinity; sent = -9; tail = .5; strip = job.strip || 6; outs.clear();
        if (view === 'memory') { rig = { m: job.big ? BIG : SMALL, bits: 16, c: CARD }; if (!(job.on && goon)) load(job.make()); if (instant) while (!job.fin(s)) s.step(); else if (job.reveal) shown = 0; s.events = []; }
        else if (view === 'seats') k = instant ? job.to : job.from;
        else { words = typed(i, instant ? 99 : 0).words; if (i === 4) { rig = { m: SMALL, bits: 16, c: CARD }; load(new Server({ pages: FREE8.pages })); s.add(KEPT, 2); s.step(); s.events = []; } }
        if (instant) { clock = 99; tail = 0; flights = []; }
      },
      get rest() { if (trial) return trial.over && real - trial.over > 1.5; if (free) return true; if (view === 'tokens') return clock >= job.secs; if (view === 'seats') return k >= job.to && tail <= 0; return clock >= (job.secs || 0) && job.fin(s) && tail <= 0; },
      tick(dt) {
        real += dt; clock += dt; flights = flights.filter((f) => real - f.t < .62); if (split !== two()) split = clamp(split + (two() ? 1 : -1) * dt * 2.4);
        if (trial) { run(dt); return; } if (free) { if (kept && s.pages) { debt += dt * 40; while (debt >= 1) { debt--; feed(); advance(); } } return; }
        if (view === 'tokens') { const n = typed(where[1], Math.min(clock, job.secs)).words; if (n > words) ring('step', .2 + n * .045, n === WORDS.length ? 'bright' : 'plain'); words = n; return; }
        if (view === 'seats') { if (k >= job.to) { tail -= dt; return; } const was = Math.floor(k); k = Math.min(job.to, k + job.pace * dt); if (Math.floor(k) > was) { const row = BANDS[job.b || job.a][1][was], n = row.filter((x) => x && x[1] === 'w').length; ring('step', .12 + n * .13, n === 4 ? 'plain' : 'soft'); } return; }
        if (job.reveal && shown < MANY) { const n = Math.floor(clamp((clock - 1.5) / 1.6) * MANY); while (shown < n) { shown++; const r = s.running[shown - 1]; if (r && flights.length < 14) flights.push({ t: real, home: r.pages[0], c: tone(r.id), in: 1 }); sing(.2 + (shown % 11) * .05); } if (shown >= MANY) shown = Infinity; }
        if (job.fin(s)) { tail -= dt; return; } debt += pace(job.pace, clock) * dt; while (debt >= 1 && !job.fin(s)) { debt--; advance(); }
      },
      facts() {
        if (view === 'tokens') { const r = typed(where[1], Math.min(clock, job.secs)); return [['Tokens read', String(where[1] === 3 ? r.again : r.read)], ['In the cache', `${mb(r.cols)} MB`]]; }
        if (view === 'seats') { const log = BANDS[job.b || job.a][1].slice(0, Math.max(1, Math.floor(k))); return job.a === 'whole' ? [['Steps', String(Math.floor(k))], ['Longest pause', `${still(log)} steps`]] : [['Steps', String(Math.floor(k))], ['Seats in use', pct(share(log))]]; }
        const n = shown === Infinity ? s.running.length : shown; return [['Answers in memory', count(n)], !free && (trial || job.big) ? ['Thrown out', count(s.thrown)] : ['Pages in use', s.pages ? pct(s.used / s.pages) : '0%']];
      },

      /* ---------- break it ---------- */
      lead: 'More people wait than fit. Change the server and see how many get in. The lengths are in tokens.',
      knobs: [
        { kind: 'dial', id: 'ask', name: 'Question', value: 600, list: [100, 300, 600, 1000, 2000, 3000], show: count }, { kind: 'dial', id: 'answer', name: 'Answer', value: 400, list: [50, 100, 200, 400, 800, 1500], show: count }, { kind: 'dial', id: 'keep', name: 'Kept free', value: 2, list: [0, 2, 5, 10, 20, 30], show: (x) => `${x}%` },
        { kind: 'pick', id: 'memory', name: 'An answer gets', value: 'pages', options: [['pages', 'Page by page'], ['reserve', 'Room for the longest']] }, { kind: 'pick', id: 'batch', name: 'The next one comes in', value: 'continuous', options: [['continuous', 'At once'], ['fixed', 'When all are done']] },
        { kind: 'pick', id: 'model', name: 'Model: Qwen3', value: 0, options: [[0, '8B'], [1, '14B'], [2, '32B']] }, { kind: 'pick', id: 'bits', name: 'Bits for each weight', value: 16, options: [[16, '16'], [8.5, '8'], [4.5, '4']] }, { kind: 'pick', id: 'card', name: 'Card', value: 0, options: [[0, 'RTX 5090'], [1, 'H100'], [2, 'DGX Spark']] }, { kind: 'pick', id: 'shared', name: 'The questions start', value: 0, options: [[0, 'All differently'], [512, 'With the same 512']] },
      ],
      /* it has been running for a while when the tab opens: the memory is full, or a fixed batch is half done */
      free(v) { free = true; trial = null; view = 'memory'; shown = Infinity; group = 0; past = []; roll = dice(4); outs.clear(); start(v); for (let n = 0; n < (v.batch === 'fixed' ? 3000 : 700) && s.pages; n++) { feed(); s.step(); const now = [0, 0]; for (const e of s.events) if (e.kind !== 'in') now[e.kind === 'done' ? 0 : 1]++; past.push(now); if (past.length > 100) past.shift(); s.events = []; s.done.length = 0; group = s.running.length ? Math.max(group, s.running.length) : 0; if (v.batch === 'fixed' && s.t > 100 && s.running.length && s.running.length < group * .6) break; } },
      /* the length of the next ones and the pages kept free change while it runs; anything else is another server */
      set(v, id) { if (id === 'ask' || id === 'answer') { kept = v; s.seats = batch(v, s.pages); s.line = []; feed(); } else if (id === 'keep') { kept = v; s.keep = Math.round(s.pages * v.keep / 100); } else scene.free(v); },
      tell() {
        const v = kept, m = rig.m, r = room(m, rig.bits, rig.c), bits = { 16: 16, 8.5: 8, 4.5: 4 }[v.bits], n = s.running.length, done = lately(0), out = lately(1);
        if (!s.pages) return { bad: 1, text: `The weights of ${m.name} take **${gb(r.weights)} GB** with ${bits < 16 ? 'about ' : ''}${bits} bits each, and this card has ${Math.round(rig.c.bytes / 1e9)}. Nothing runs.`, acts: [...(v.bits > 5 ? [['Take 4 bits', (d) => d.put('bits', 4.5)]] : []), ...(v.card ? [] : [['Take an H100', (d) => d.put('card', 1)]])] };
        if (v.memory === 'reserve') return { bad: 1, text: `Every answer holds room for 4,096 tokens, used or not. Only **${count(v.batch === 'fixed' ? Math.max(group, n) : n)}** fit, and ${pct(1 - s.used / s.pages)} of the pages are empty.`, acts: [['Page by page', (d) => d.put('memory', 'pages')]] };
        if (v.batch === 'fixed') return { bad: n < group * .5, text: `**${count(n)} of ${count(group)}** are still writing. The others are done, and nobody may take their place yet.`, acts: [['Let the next one in', (d) => d.put('batch', 'continuous')]] };
        if (out > 2) return { bad: 1, text: `**${count(out)}** answers were thrown out in the last 100 steps and start over. A few free pages would save them.`, acts: [[`Keep ${v.keep < 2 ? 2 : v.keep < 5 ? 5 : 10}% free`, (d) => d.put('keep', v.keep < 2 ? 2 : v.keep < 5 ? 5 : 10)]] };
        if (s.free - s.keep > s.pages * .12) return { text: `Only ${pct(1 - s.free / s.pages)} of the pages are taken. Here the memory is not the limit: this server reads at most **${count(s.budget)} tokens** in one step.` };
        if (v.keep >= 20) return { text: `${v.keep}% of the pages are kept free, so nobody is thrown out. The price: only **${count(n)}** answers fit.`, acts: [['Keep 2% free', (d) => d.put('keep', 2)]] };
        if (v.shared) return { text: `**${count(n)}** answers. The first 512 tokens are the same for all of them, so they are there only once: the light pages.` };
        return { text: `**${count(n)} answers** share the memory, and ${count(done)} got done in the last 100 steps. The next one comes in as soon as its question fits.` };
      },
      meters: () => [['in memory', count(s.running.length)], ['done in 100 steps', count(lately(0))], ['thrown out', count(lately(1)), lately(1) > 2]],

      /* ---------- mission ---------- */
      mission: {
        name: 'Break the shortcut', say: `${BIG.name} on an ${CARD.name}. Sixteen questions are in memory, and three quarters of the pages are still free.`,
        tempt: '"All 16 questions fit, and they take only a quarter of the pages. So **let them all in**. There is plenty of room."',
        goal: 'With short answers that is true. Make the server throw somebody out in the middle of an answer.',
        knobs: [{ kind: 'dial', id: 'n', name: 'Questions at once', value: 16, min: 4, max: 16, step: 2 }, { kind: 'dial', id: 'answer', name: 'Length of each answer', value: 200, list: [100, 200, 300, 400, 600, 800, 1000, 1300, 1600], show: toks }],
        check(v) { const x = finish(crowd({ ...v, pages: FREE14.pages })), want = v.n * pagesFor(300 + v.answer); return x.thrown ? { ok: 'broken', said: `In the end ${v.n} answers want ${count(want)} pages, and there are ${count(FREE14.pages)}. Before all are done, somebody is thrown out **${x.thrown === 1 ? 'once' : x.thrown === 2 ? 'twice' : `${x.thrown} times`}**.` } : { ok: 'same', said: `In the end they need ${count(want)} of ${count(FREE14.pages)} pages. Nobody has to leave.` }; },
        watch: (v) => `${v.n} questions of 300 tokens, and every answer gets ${toks(v.answer)} long. Watch the dark pages.`, hint: 'Every answer takes one more page after 16 tokens. What counts is the end, not the start.',
        why: 'What fits at the start need not fit at the end. Nobody knows how long an answer gets, so a server keeps some pages free, or it throws somebody out and starts that answer again.', breaks: { n: 16, answer: 1600 },
      },
      stand(v) { free = false; trial = null; view = 'memory'; where = [-1, -1]; job = { view, big: 1, fin: () => true }; rig = { m: BIG, bits: 16, c: CARD }; strip = 4; shown = Infinity; outs.clear(); load(crowd({ ...v, pages: FREE14.pages })); while (s.line.length || s.running.some((r) => r.state === 'reading')) s.step(); s.events = []; },
      trial(v, instant) { scene.stand(v); s.stay = true; trial = { v, over: 0, from: s.t }; clock = 0; if (instant) { while (!s.idle && !s.thrown) s.step(); s.events = []; trial.over = real - 9; } }, draw,
      get sim() { return s; },
    };
    /* a mission runs until somebody has to leave, or until all are done. The last steps before the end are slow enough to see */
    function run(dt) {
      if (trial.over) return; const left = s.running.length ? Math.min(...s.running.map((r) => r.answer - r.wrote)) : 0, room2 = s.free / Math.max(1, s.running.length) * PAGE, near = Math.min(left, room2); debt += dt * lerp(14, Math.max(60, trial.v.answer / 4), clamp(Math.min(clock / 1.2, near / 90)));
      while (debt >= 1 && !trial.over) { debt--; advance(); if (s.thrown || s.idle) trial.over = real; }
    }
    function start(v) { kept = v; rig = { m: MODELS[v.model], bits: v.bits, c: CARDS[v.card] }; job = { view: 'memory', fin: () => true }; const { pages } = room(rig.m, rig.bits, rig.c), n = pages < pagesFor(LONGEST) ? 0 : pages; strip = v.memory === 'reserve' ? 16 : clamp(Math.round(Math.sqrt(pagesFor(v.ask))), 3, 16); load(new Server({ pages: n, memory: v.memory, batch: v.batch, seats: batch(v, n), shared: v.shared, keep: Math.round(n * v.keep / 100) })); }
    if (mini) { const d = dice(3); view = 'memory'; strip = 4; load(new Server({ pages: 300, keep: 8, budget: 256 })); const more = () => { while (s.line.length < 6) s.add(60 + Math.floor(d() * 200), 50 + Math.floor(d() * d() * 420)); }; for (let n = 0; n < 260; n++) { more(); s.step(); } s.events = []; scene.tick = (dt) => { real += dt; flights = flights.filter((f) => real - f.t < .62); debt += dt * 26; while (debt >= 1) { debt--; more(); advance(); } }; }

    /* ---------- the picture ---------- */
    function draw(p) { if (p.still) split = two(); if (view === 'tokens') tokens(p); else if (view === 'seats') seats(p); else memory(p); }

    /* one answer: a column for every token, a row for every layer */
    function tokens(p) {
      const step = where[1], u = Math.min(clock, job.secs), q = typed(step, u), wide = !p.slim, W = p.w, H = p.h, G = { x: wide ? 84 : 5, y: wide ? 60 : 47 }; G.w = (W - G.x - (wide ? 14 : 5)) / PAGE; G.h = (H - G.y - lerp(wide ? 56 : 32, wide ? 108 : 59, ease(split))) / LAYERS; const z = step === 4 ? ease((u - 4.1) / 2.3) : 0, foot = G.y + LAYERS * G.h, mid = (c) => G.x + (c + .5) * G.w;
      if (z <= 0) {
        if (wide) { WORDS.slice(0, q.words).forEach((t, c) => p.cell('w' + c, G.x + c * G.w + 2, 14, G.w - 4, 32, t, { size: 15, tint: c < ASKED ? [34, 78, 128] : undefined, warm: c === q.words - 1 && c >= ASKED && q.since < 1.4 ? clamp(1.3 - q.since) : 0, on: c === q.words - 1 && c >= ASKED && step < 4 ? 1 : 0, thick: 3 })); p.word('l36', 14, G.y + 12, 'layer 36', { size: 14 }); p.word('l1', 14, foot - 2, 'layer 1', { size: 14 }); }
        else { const glue = (l) => l.join(' ').replace(/ ([?,.])/g, '$1'), last = q.words > ASKED ? WORDS[q.words - 1] : '', head = glue(WORDS.slice(ASKED, Math.max(ASKED, q.words - 1))), gapx = head ? p.text(head + (/[?,.]/.test(last) ? '' : ' '), 15, 600) : 0; p.word('qt', 6, 16, glue(WORDS.slice(0, Math.min(q.words, ASKED))), { size: 15, weight: 600, color: [160, 204, 250] }); if (head) p.word('at', 6, 37, head, { size: 15, weight: 600, color: PAPER }); if (last) p.word('nt' + q.words, 6 + gapx, 37, last, { size: 15, weight: 750, color: YELLOW }); }
        const lx = wide ? 14 : W - 104, ly = wide ? G.y + LAYERS * G.h / 2 - 20 : foot + 14; if (wide || step < 4) [['key', KEYS], ['value', VALUES]].forEach(([t, c], n) => { const x = wide ? lx : lx + n * 46, y = wide ? ly + n * 24 : ly; p.bar('lg' + n, x, y - 10, 10, 10, { color: c[1], r: 2 }); p.word('lt' + n, x + 15, y, t, { size: 14, color: PAPER }); });
        if (step < 4) work(p, q, step, G, foot, wide, W); else price(p, u, G, foot, wide, W);
      }
      const paint = (g) => {
        for (let c = 0; c < PAGE; c++) {
          const x = G.x + c * G.w, now = q.at >= 0 && c >= q.from && c < q.to, level = now ? q.at * LAYERS : c < q.cols ? LAYERS : 0, again = step === 3 && c < q.to - 1 && level > 0, a = (G.w - 6) / 2; g.fillStyle = 'rgba(125,137,148,.09)'; g.beginPath(); g.roundRect(x + 2, G.y - 1, G.w - 4, LAYERS * G.h + 1, 3); g.fill();
          for (let l = 0; l < level; l++) { const y = foot - (l + 1) * G.h, n = (c * LAYERS + l) * 2, hot = now ? clamp(1 - (level - l) / 5) : 0; for (const [e, C] of [[0, KEYS], [1, VALUES]]) { let f = blend(C[0], C[1], SHADE[n + e]); if (again) f = blend(f, CORAL, .5); if (hot) f = blend(f, YELLOW, hot * .9); g.fillStyle = css(f); g.fillRect(x + 3 + e * (a + .8), y + .4, a - .8, G.h - .9); } }
        }
        /* the newest token looks back: in its layer, all the earlier keys and values light up */
        if (q.at >= 0 && q.from) { const top = q.at * LAYERS, x1 = G.x + q.from * G.w; g.globalCompositeOperation = 'lighter'; for (let n = 0; n < 7; n++) { const l = Math.floor(top) - n; if (l < 0) break; const y = foot - (l + 1) * G.h, f = g.createLinearGradient(G.x, 0, x1, 0), al = (1 - n / 7) ** 1.6; f.addColorStop(0, css(YELLOW, .1 * al)); f.addColorStop(1, css(YELLOW, .62 * al)); g.fillStyle = f; g.fillRect(G.x + 2, y, x1 - G.x - 2, G.h); } g.globalCompositeOperation = 'source-over'; }
      };
      if (z > 0) {      /* the whole page becomes one small square of the memory: one move, no cut */
        const F = shape(p), big = [G.x - 4, G.y - 5, PAGE * G.w + 8, LAYERS * G.h + 10], end = spot(0), c = F.a / F.u, d = F.b / F.u, small = [end[0] - c / 2, end[1] - d / 2, c, d], sx = big[2] * (small[2] / big[2]) ** z, sy = big[3] * (small[3] / big[3]) ** z, x = lerp(big[0], small[0], (1 - sx / big[2]) / (1 - c / big[2])), y = lerp(big[1], small[1], (1 - sy / big[3]) / (1 - d / big[3]));
        p.raw((g) => { g.save(); g.translate(x, y); g.scale(sx / c, sy / d); g.translate(-small[0], -small[1]); field(p, g, F, clamp(z * 2.2)); g.restore(); g.save(); g.globalAlpha = 1 - ease((z - .5) / .42); g.translate(x, y); g.scale(sx / big[2], sy / big[3]); g.translate(-big[0], -big[1]); paint(g); g.restore(); g.strokeStyle = css(YELLOW); g.lineWidth = 2; g.beginPath(); g.roundRect(x, y, sx, sy, Math.min(8, sx / 5)); g.stroke(); });
        if (z > .93) { p.tag('mine', end[0], end[1] + d / 2 + 2, 'this page', { warm: 1 }); under(p); }
      } else p.raw(paint);
      if (z <= 0 && q.at >= 0 && step < 3) { const y = foot - q.at * LAYERS * G.h; if (q.from) for (const d of [0, .5]) { const t = (u * (step === 1 ? 1.5 : 3) + d) % 1; p.comet(line([G.x, y], [mid(q.from), y]), t, YELLOW, { r: wide ? 8 : 5, tail: .3, a: .9 }); } p.light(mid((q.from + q.to - 1) / 2), y, wide ? 26 : 16, YELLOW, .5); }
      if (z <= 0 && q.since < .32 && q.words > ASKED && wide) p.comet(arc([mid(q.to - 1), G.y], [mid(q.words - 1), 44], -8), q.since / .32, YELLOW, { r: 9, tail: .4 });
    }
    /* every small square is a token that went through the model */
    function work(p, q, step, G, foot, wide, W) {
      const x0 = wide ? G.x : 5, gap = wide ? 6 : 2.4, all = reads(ASKED, ANSWER, false), d = (W - x0 - (wide ? 16 : 5) - gap * (ANSWER - 1)) / all, rows = [[q.read, (j) => (j ? 1 : ASKED), step < 3 ? 'So far' : 'With the cache', BLUE]]; if (step === 3) rows.push([q.again, (j) => ASKED + j, 'Without it', CORAL]);
      rows.forEach(([n, size, name, col], r) => { const y = foot + (wide ? 22 + r * 43 : 14 + r * 25); p.word('wn' + r, x0, y, `${name}: `, { size: wide ? 15 : 14, color: PAPER }); p.word('wv' + r, x0 + p.text(`${name}: `, wide ? 15 : 14) + 2, y, `${n} tokens read`, { size: wide ? 15 : 14, weight: 700, color: r ? [255, 160, 144] : [160, 204, 250] }); p.raw((g) => { g.fillStyle = css(col); let left = n, x = x0; for (let j = 0; j < ANSWER && left > 0; j++) { for (let e = 0; e < size(j) && left > 0; e++, left--) { g.fillRect(x, y + (wide ? 8 : 4), d * .8, wide ? 11 : 5); x += d; } x += gap; } }); });
    }
    /* what one token costs, factor by factor. Then a frame around 16 of them: a page */
    function price(p, u, G, foot, wide, W) {
      const page = u > 2.9, at = 7, parts = [['key and value', '2'], ['layers', '36'], ['heads', '8'], ['numbers each', '128'], ['bytes each', '2'], ['one token', `${Math.round(perToken(SMALL) / 1000)} KB`]]; p.plate('frame', page ? G.x - 3 : G.x + at * G.w, G.y - 4, page ? PAGE * G.w + 6 : G.w, LAYERS * G.h + 8, { warm: 1, see: 0, r: 7 }); if (page) p.tag('what', G.x + PAGE * G.w / 2, foot + 6, `one page: 16 tokens, ${mb(PAGE)} MB`, { warm: 1 });
      if (wide) { const w = 112, g = 22, x0 = (W - parts.length * w - 5 * g) / 2; parts.forEach(([n, t], i) => { if (u < .15 + i * .3) return; const x = x0 + i * (w + g), y = foot + 40; p.chip('f' + i, x, y, w, 54, n, t, { on: i === 5, size: 22 }); if (i) p.word('fs' + i, x - g / 2, y + 34, i === 5 ? '=' : '×', { size: 20, weight: 700, align: 'center', color: PAPER }); }); }
      else p.word('f', W / 2, foot + 49, u < 1.2 ? '2 × 36 × 8 × 128 numbers × 2 bytes' : `2 × 36 × 8 × 128 × 2 = ${count(perToken(SMALL))} bytes`, { size: 14, weight: 650, align: 'center', color: PAPER });
    }

    /* ---------- the memory: one square for each page ---------- */
    let F0 = null, place = null, was = null, gone = null, when = null, px = null, img = null, off = null;
    /* the largest whole number of screen dots for a square, so that all pages fit. Pages follow each other in strips, up and down, so neighbours stay together */
    function shape(p) {
      const n = s.pages, wide = !p.slim && !p.mini, [bx, by, bw, bh] = p.mini ? [3, 3, p.w - 6, p.h - 6] : wide ? [14, 87, p.w - 28, p.h - 87 - 32] : [4, 35, p.w - 8, p.h - 35 - 20], u = (p.g?.canvas?.width || p.w) / p.w, W = Math.floor(bw * u), H = Math.floor(bh * u); if (!n) return { x: bx, y: by, w: bw, h: bh, n, u, box: [bx, by, bw, bh] };
      const holds = (a, b) => Math.floor(W / a) * Math.floor(H / b) >= n; let z = Math.ceil(Math.sqrt(W * H / n)); while (z > 1 && !holds(z, z)) z--; const a = holds(z + 1, z) ? z + 1 : z, b = a === z && holds(z, z + 1) ? z + 1 : z;
      const cols = Math.min(n, Math.floor(W / a)), rows = Math.ceil(n / cols), w = cols * a / u, h = rows * b / u, F = { x: Math.round((bx + (bw - w) / 2) * u) / u, y: Math.round((by + (bh - h) * (wide ? .3 : .5)) * u) / u, w, h, a, b, u, rows, cols, n, strip, box: [bx, by, bw, bh] };
      if (!F0 || F0.n !== n || F0.rows !== rows || F0.cols !== cols || F0.strip !== strip) { place = new Int32Array(n); let i = 0; for (let x = 0, b = 0; x < cols && i < n; x += strip, b++) { const t = Math.min(strip, cols - x); for (let r = 0; r < rows && i < n; r++) for (let c = 0; c < t && i < n; c++) place[i++] = (b % 2 ? rows - 1 - r : r) * cols + x + (r % 2 ? t - 1 - c : c); } if (!was || was.length !== n) { was = new Int32Array(n); gone = new Int32Array(n); when = new Float32Array(n).fill(-9); } img = null; } F0 = F; return F;
    }
    const spot = (i) => { const F = F0, q = place?.[i] ?? 0; return [F.x + (q % F.cols + .5) * F.a / F.u, F.y + (Math.floor(q / F.cols) + .5) * F.b / F.u]; };
    function field(p, g, F, al = 1) {
      if (!F.n || !globalThis.document) return; if (!img) { off = document.createElement('canvas'); off.width = F.cols; off.height = F.rows; img = off.getContext('2d').createImageData(F.cols, F.rows); px = new Uint32Array(img.data.buffer); }
      if (wipe) { wipe = false; for (let i = 0; i < F.n; i++) if (was[i]) { gone[i] = (was[i] >> 1) * 2; when[i] = p.still ? -9 : real; was[i] = 0; } if (!p.still) shadow = 1; } const lively = F.n < 12000 && !p.still; if (p.mini) px.fill((255 << 24 | 63 << 16 | 47 << 8 | 33) >>> 0);
      for (let i = 0; i < F.n; i++) {
        let o = s.owner[i]; if (o > shown || shadow) o = 0; const lit = o ? s.full[i] : 0, key = o * 2 + lit; if (key !== was[i]) { if (!o) { const id = was[i] >> 1; gone[i] = id * 2 + (outs.has(id) ? 1 : 0); } when[i] = p.still ? -9 : real; was[i] = key; } const age = real - when[i]; let r = 33, v = 47, b = 63;
        if (o) { const c = tone(o), q = lit ? (lively ? .95 + .05 * Math.sin(real * 1.7 + i * .73) : 1) : .3; r += (c[0] - r) * q; v += (c[1] - v) * q; b += (c[2] - b) * q; if (lit && age < .42) { const t = (1 - age / .42) ** 1.5 * .9; r += (255 - r) * t; v += (198 - v) * t; b += (40 - b) * t; } }
        else if (gone[i] && age < .7) { const t = (1 - age / .7) ** 1.4, c = gone[i] & 1 ? CORAL : tone(gone[i] >> 1); r += (c[0] - r) * t; v += (c[1] - v) * t; b += (c[2] - b) * t; }
        px[place[i]] = (255 << 24 | b << 16 | v << 8 | r) >>> 0;
      }
      const mine = picked(); if (mine) { const dim = .74 * ease(clock / .6); for (let i = 0; i < px.length; i++) { const q = px[i]; if (!q) continue; let r = q & 255, v = q >> 8 & 255, b = q >> 16 & 255; r += (20 - r) * dim; v += (30 - v) * dim; b += (42 - b) * dim; px[i] = (255 << 24 | b << 16 | v << 8 | r) >>> 0; } const [r, v, b] = YELLOW; for (let k = 0; k < mine.at; k++) px[place[mine.pages[k]]] = (255 << 24 | b << 16 | v << 8 | r) >>> 0; }
      shadow = 0; off.getContext('2d').putImageData(img, 0, 0); g.globalAlpha = al; g.imageSmoothingEnabled = false; g.drawImage(off, F.x, F.y, F.w, F.h); const { u, a, b } = F, gap = b >= 14 ? 2 : b >= 5 ? 1 : 0;
      if (gap) { g.fillStyle = 'rgba(10,17,25,.9)'; g.beginPath(); for (let c = 1; c <= F.cols; c++) g.rect(F.x + (c * a - gap) / u, F.y, gap / u, F.h); g.fill(); g.beginPath(); for (let r = 1; r <= F.rows; r++) g.rect(F.x, F.y + (r * b - gap) / u, F.w, gap / u); g.fill(); } g.globalAlpha = 1;
    }
    let shadow = 0;
    /* the answer that is followed through the memory: its pages in their order, and how many of them are found already. The question first, that is one block */
    const picked = () => { if (free || trial || job.pick === undefined) return null; const { pages } = s.running[job.pick], q = pagesFor(601), u = clock - .7; return { pages, q, at: Math.floor(clamp(u < .8 ? u / .8 * q : q + (u - .8) / 2.9 * (pages.length - q), 0, pages.length)) }; };
    function thread(p, wide) {
      const { pages, q, at } = picked(), l = pages.slice(q - 1, at).map(spot); if (l.length > 1) p.raw((g) => { for (const [w, c] of [[wide ? 4 : 3, 'rgba(8,14,20,.8)'], [wide ? 1.8 : 1.3, css(YELLOW, .95)]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); l.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); } });
      if (at && at < pages.length && !p.still) { const [x, y] = spot(pages[at - 1]); p.light(x, y, wide ? 20 : 13, YELLOW, .85); }
      if (at >= q) { const [x, y] = spot(pages[q >> 1]); p.tag('mq', x, y + (wide ? 16 : 10), 'its question', { warm: 1 }); } if (at >= pages.length) { const [x, y] = spot(pages.at(-1)); p.tag('ma', x, y + 4, 'its answer', { warm: 1 }); }
    }

    function memory(p) {
      const wide = !p.slim && !p.mini, F = shape(p); if (!p.mini) bar(p, F, wide);
      if (!F.n) { p.plate('none', ...F.box, { bad: 1 }); p.word('nonew', F.box[0] + F.box[2] / 2, F.box[1] + F.box[3] / 2 + 6, 'No room for a single answer', { size: wide ? 22 : 16, weight: 700, align: 'center', color: PAPER }); return; }
      p.raw((g) => field(p, g, F, job.reveal && !free ? ease(clock / .5) : 1)); if (!p.mini) under(p);
      const [hx, hy] = p.mini ? [-6, p.h / 2] : head(p); if (!p.still) for (const f of flights) { const t = (real - f.t) / (f.in ? .45 : .6), a = spot(f.home || 0); if (t <= 1) p.comet(f.in ? arc([hx, hy], a, -24) : arc(a, [hx, hy], 24), ease(t), blend(f.c, [255, 255, 255], .25), { r: p.mini ? 5 : wide ? 9 : 7, tail: .34 }); }
      if (free || trial || p.mini) return; if (picked()) thread(p, wide); const [c, i] = where, rest = scene.rest;
      if (c === 1 && i === 1 && rest) { const r = s.running[wide ? 13 : 9], [x, y] = spot(r.pages[(r.lit + r.pages.length) >> 1]); p.tag('t1', x, y, 'taken, but empty', { warm: 1 }); } if (c === 1 && i === 4 && clock > 1) { const [x, y] = spot(28); p.tag('t2', x, y + 6, 'kept once', { warm: 1 }); }
    }
    /* the card, to scale: weights, a little to run, and the rest for the caches. Two lines open that part into the field below */
    function bar(p, F, wide) {
      const { m, bits, c } = rig, r = room(m, bits, c), x = wide ? 14 : 4, w = p.w - x * 2, y = wide ? 32 : 4, h = wide ? 36 : 22, over = r.free <= 0 || !F.n, grow = job.grow && !free ? ease((clock - .2) / 1.3) : 1, a = Math.min(w, w * r.weights / c.bytes) * grow, e = over ? 0 : w * REST / c.bytes * grow, xc = x + a + e, wc = x + w - xc, size = wide ? 15 : 14, full = `Weights of ${m.name}: ${gb(r.weights)} GB`, short = `${gb(r.weights)} GB`;
      p.plate('card', x, y, w, h, { r: 6, see: .8, bad: over ? 1 : 0 }); p.bar('bw', x, y, Math.max(4, a), h, { color: over ? [150, 62, 50] : [62, 82, 104], r: 6 }); if (e > .5) p.bar('br', x + a + 1, y, Math.max(1, e - 1), h, { color: [40, 52, 66], r: 2 }); if (!over && F.n) p.bar('bc', xc + 1, y + 1, Math.max(0, (wc - 2) * Math.max(.004, (shown === Infinity ? s.used : 0) / F.n)), h - 2, { color: [44, 92, 146], r: 4, stiff: 600 });
      const fits = (t) => p.text(t, size, 650) + 16 < a; if (grow > .6) p.word('bwt', x + a / 2, y + h / 2 + 5.5, fits(full) ? full : fits(`Weights ${short}`) ? `Weights ${short}` : fits(short) ? short : gb(r.weights), { size, weight: 650, align: 'center', color: PAPER });
      if (wide && !over && e > 5 && grow > .8) p.word('rest', xc - e / 2, 21, `${gb(REST)} GB to run`, { size: 14, align: 'center', a: a > 330 && wc > 260 ? 1 : 0 }); if (wide) p.word('cname', x, 21, `${c.name}, ${Math.round(c.bytes / 1e9)} GB of memory${Math.round(c.bytes / 1e9) === c.sold ? '' : ` (sold as ${c.sold})`}`, { size: 15, weight: 650, color: PAPER }); if (!over && grow > .8) { const t = `for caches: ${gb(r.free)} GB`, inside = p.text(t, size, 650) + 14 < wc; if (wide) p.word('bct', x + w, 21, `Free ${t}`, { size: 15, weight: 650, align: 'right', color: [250, 210, 110] }); else { const bare = `${gb(r.free)} GB`, mid = p.text(bare, size, 650) + 12 < wc; p.word('bct', mid ? xc + wc / 2 : xc - 6, y + 16, inside ? t : bare, { size, weight: 650, align: mid ? 'center' : 'right', color: [250, 210, 110] }); } }
      if (!over && grow > .2) p.raw((g) => { const y1 = y + h + 1, y2 = F.y - 4, x1 = F.x - 3, x2 = F.x + F.w + 3, f = g.createLinearGradient(0, y1, 0, y2); f.addColorStop(0, css(YELLOW, .2 * grow)); f.addColorStop(1, css(YELLOW, .03)); g.fillStyle = f; g.beginPath(); g.moveTo(xc, y1); g.lineTo(x + w, y1); g.lineTo(x2, y2); g.lineTo(x1, y2); g.fill(); g.strokeStyle = css(YELLOW, .45 * grow); g.lineWidth = 1.2; g.beginPath(); g.moveTo(xc, y1); g.lineTo(x1, y2); g.moveTo(x + w, y1); g.lineTo(x2, y2); g.stroke(); g.strokeStyle = css(YELLOW, .75 * grow); g.beginPath(); g.roundRect(xc + .5, y, wc - .5, h, 5); g.stroke(); });
    }
    /* under the field: what a square is, and who is still in line */
    const waiting = () => (shown === Infinity ? s.line : [...s.running.slice(shown), ...s.line]), most = (p) => (p.slim ? 0 : 22), head = (p) => { const wide = !p.slim, l = Math.min(waiting().length, most(p)); return [p.w - (wide ? 14 : 5) - p.text(tally(p), 14, 600) - (l ? 10 + l * 11 : 13), p.h - (wide ? 17 : 11)]; }, tally = (p) => { const n = waiting().length, i = shown === Infinity ? s.running.length : shown; return view === 'tokens' ? '' : p.slim ? `${count(i)} in memory, ${n} in line` : `${n} in line`; };
    function under(p) {
      const wide = !p.slim, y = p.h - (wide ? 12 : 6), x = wide ? 14 : 5; const mine = view === 'memory' && picked(), k = mine && Math.max(1, mine.at); p.bar('sq', x, y - 10, 11, 11, { color: mine ? YELLOW : TONES[5], r: 2 }); p.word('sqt', x + 17, y, mine ? `${wide ? 'The table: page' : 'page'} ${k}${wide ? ' of this answer' : ''} is at place ${count(mine.pages[k - 1] + 1)}` : wide ? `One square is a page: room for 16 tokens, ${(PAGE * perToken(rig.m) / 1e6).toFixed(1)} MB` : 'one page', { size: 14, color: PAPER }); if (view === 'tokens') { p.word('sqn', p.w - x, y, wide ? `${count(s.pages)} of them fit next to the model` : `${count(s.pages)} of them fit`, { size: 14, weight: 600, align: 'right', color: PAPER }); return; }
      const l = waiting().slice(0, most(p)), t = tally(p); p.word('lin', p.w - x, y, t, { size: 14, weight: 600, align: 'right', color: PAPER }); if (l.length) { const x0 = p.w - x - p.text(t, 14, 600) - 10 - l.length * 11; p.raw((g) => l.forEach((r, i) => { g.fillStyle = css(tone(r.id)); g.beginPath(); g.roundRect(x0 + i * 11, y - 9.5, 8.5, 9.5, 2); g.fill(); if (r.times) { g.strokeStyle = css(CORAL); g.lineWidth = 1.8; g.stroke(); } })); }
    }

    /* ---------- seats over time ---------- */
    function seats(p) {
      const wide = !p.slim, W = p.w, H = p.h, A = BANDS[job.a], B = job.b && BANDS[job.b], n = A[1].length, x0 = wide ? 78 : 5, cw = (W - x0 - (wide ? 16 : 5)) / n, z = ease(split), low = wide ? 82 : 42, head2 = wide ? 28 : 17, top = wide ? 40 : 21, rh = lerp((H - top - low - (wide ? 26 : 12)) / 4, (H - top - low - head2 - (wide ? 24 : 9)) / 8, z), y2 = top + rh * 4 + head2 + (wide ? 12 : 5), mix = job.a === 'whole';
      const band = (key, [title, log], y, on, al) => {
        const kk = on ? k : log.length, ends = kk >= log.length; if (al < .05) return; const pads = wide ? 11 : 6, note = mix ? (still(log.slice(0, Math.floor(kk))) ? `${still(log.slice(0, Math.floor(kk)))} steps without a word` : ends && job[key] === 'pieces' ? 'nobody stops' : '') : `${Math.floor(kk)} steps${ends && wide ? `, ${pct(share(log))} of the seats in use` : ''}`;
        p.word('t' + key, x0, y - pads, title, { size: wide ? 17 : 14, weight: 700, color: PAPER, a: al }); p.word('n' + key, W - (wide ? 16 : 5), y - pads, note, { size: wide ? 17 : 14, weight: 700, align: 'right', a: al, color: mix && note && job[key] === 'whole' ? [255, 160, 144] : [250, 210, 110] }); if (wide) for (let q = 0; q < 4; q++) p.word(`s${key}${q}`, 14, y + (q + .5) * rh + 5, `seat ${q + 1}`, { size: 14, a: al });
        p.raw((g) => {
          g.globalAlpha = al; const h = rh - (wide ? 5 : 3), gap = wide ? 3 : 1.6, box = (x, yy, w, r = 4) => { g.beginPath(); g.roundRect(x, yy, w, h, Math.min(r, h / 3)); };
          for (let t = 0; t < n; t++) for (let q = 0; q < 4; q++) {
            const e = log[t]?.[q], x = x0 + t * cw, yy = y + q * rh, pop = clamp((kk - t) * 2.4); if (t >= kk || t >= log.length) { if (t < Math.max(n, log.length) && (on || t >= log.length)) { g.fillStyle = 'rgba(125,137,148,.09)'; box(x, yy, cw - gap); g.fill(); } continue; }
            if (!e) { g.setLineDash([3, 3]); g.strokeStyle = css(mix && t < 4 ? SUB : CORAL, .5 * pop); g.lineWidth = 1; box(x + .5, yy + .5, cw - gap - 1); g.stroke(); g.setLineDash([]); continue; }
            if (e[1] === 'x') { g.strokeStyle = css(CORAL, .85 * pop); g.fillStyle = css(CORAL, .13 * pop); g.lineWidth = 1.2; box(x + .5, yy + .5, cw - gap - 1); g.fill(); g.stroke(); continue; }
            const read = e[1] === 'r', join = read && job[key] === 'whole' && log[t + 1]?.[q]?.[1] === 'r' && t + 1 < kk, c = read ? READS : mix ? OTHERS[e[0]] : tone(e[0]), s2 = read ? 1 : .55 + .45 * outBack(pop), w = join ? cw + 1 : (cw - gap) * s2; g.globalAlpha = al * pop; g.fillStyle = css(blend(c, YELLOW, clamp(1 - (kk - t) * 1.1) * .8)); box(x + (join ? 0 : (cw - gap) * (1 - s2) / 2), yy, w, join ? 2 : 4); g.fill(); g.globalAlpha = al;
          }
          if (on && !ends && kk > 0) { const x = x0 + kk * cw; g.fillStyle = css(YELLOW, .95); g.fillRect(x - 1, y - 3, 2, rh * 4 + 3); }
        });
        /* the number of an answer stands on its first tokens; what a long question does is written on it */
        if (!mix) { const first = new Map(); log.forEach((row, t) => row.forEach((e, q) => { if (e && !first.has(e[0])) first.set(e[0], [t, q]); })); for (const [id, [t, q]] of first) if (t < kk - .3) p.word(`${key}n${id}`, x0 + t * cw + (wide ? cw / 2 - 1 : cw - 1), y + (q + .5) * rh + (wide ? 4 : 3.5), id, { size: wide ? 16 : 14, weight: 800, align: 'center', color: PAPER, a: al }); }
        else { const a = 4, part = clamp(kk - a, 0, 8), mid = x0 + (a + part / 2) * cw - 1; if (part * cw > p.text(job[key] === 'whole' || !wide ? 'reads 3,000 tokens' : 'reads 375 tokens in each step', wide ? 16 : 14, 700) + 8) { p.word(key + 'r', mid, y + 3.5 * rh + (wide ? 4 : 3.5), job[key] === 'whole' ? 'reads 3,000 tokens' : wide ? 'reads 375 tokens in each step' : '375 in each step', { size: wide ? 16 : 14, weight: 700, align: 'center', color: PAPER, a: al }); if (job[key] === 'whole') p.word(key + 'x', mid, y + 1.5 * rh + (wide ? 4 : 3.5), 'stand still', { size: wide ? 17 : 14, weight: 700, align: 'center', color: [255, 176, 162], a: al }); } }
      };
      band('a', A, top, !B, 1); if (B) band('b', B, y2, true, clamp(z * 2 - 1));
      const yb = H - (wide ? 58 : 35), hb = wide ? 20 : 13; if (mix) { const l = [['writes a token', OTHERS[1]], [wide ? 'reads the question' : 'reads', READS], ['stands still', null]]; let x = x0; l.forEach(([t, c], i) => { p.bar('mg' + i, x, yb + 8, wide ? 16 : 11, wide ? 14 : 11, { color: c || [110, 56, 50], r: 3 }); p.word('mt' + i, x + (wide ? 23 : 16), yb + (wide ? 20 : 18), t, { size: wide ? 15 : 14, color: PAPER }); x += p.text(t, wide ? 15 : 14) + (wide ? 54 : 28); }); return; }
      /* the twelve answers, as long as they will get. Who has a seat is no longer in line */
      const log = (B || A)[1], run = new Set(log.slice(0, Math.ceil(k)).flat().filter(Boolean).map((e) => e[0])), g2 = wide ? 11 : 4, d = (W - x0 - (wide ? 16 : 5) - 11 * g2) / LENGTHS.reduce((a, b) => a + b); if (wide) p.word('inl', 14, yb + 15, 'in line', { size: 14 }); let x = x0;
      LENGTHS.forEach((len, i) => { const id = i + 1, xx = x, gone2 = run.has(id); p.raw((g) => { g.fillStyle = css(tone(id), gone2 ? .22 : 1); for (let e = 0; e < len; e++) { g.beginPath(); g.roundRect(xx + e * d, yb, d - (wide ? 2 : 1), hb, 2); g.fill(); } }); p.word('q' + id, xx + len * d / 2 - 1, yb + hb + (wide ? 19 : 16), id, { size: 14, weight: 700, align: 'center', color: gone2 ? [120, 132, 143] : PAPER }); x += len * d + g2; });
    }
    return scene;
  },
};
