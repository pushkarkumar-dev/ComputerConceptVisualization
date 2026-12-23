/* A Bloom filter, twice: 32 bits with threads that show who turned them on, and a wall of 1,000 bits that gets 10,000 questions.
   The filter itself is in run/sims/bloom.js: real hash functions, real answers. */
import { createStory, proves, played, unit, air, badge, plot, sum, small } from '../kit.js';
import { clamp, lerp, ease, count, css, blend, YELLOW, BLUE, CORAL, PAPER, SUB } from '../pen.js';
import { Bloom, rate, best, name } from '../sims/bloom.js';

const BITS = 32, K = 3, WORDS = ['cat', 'dog', 'owl', 'bee'], TINT = [[58, 122, 116], [112, 92, 164], [150, 112, 58], [66, 104, 158], [140, 84, 112], [92, 124, 70]];
const pct = (v) => (v >= .0995 ? `${Math.round(v * 100)}%` : v >= .00995 ? `${(v * 100).toFixed(1)}%` : v > 0 ? `${+(v * 100).toPrecision(v < .0001 ? 1 : 2)}%` : '0%');

/* ---------- the small one: a row of bits, and the file it stands for ---------- */
const row = (words = [], o = {}) => { const x = { f: new Bloom(BITS, K, o.seed ?? 390911), who: Array.from({ length: BITS }, () => []), file: [], slots: [], q: null, trips: 0, waste: 0, counting: 0, ...o }; words.forEach((w) => put(x, w)); return x; };
const mark = (x, w) => x.f.places(w).forEach((i) => { x.f.set(i); if (!x.who[i].includes(w)) x.who[i].push(w); }), put = (x, w) => { mark(x, w); x.file.push(w); if (!x.slots.includes(w)) x.slots.push(w); };
const beam = (x, j, i, then, slow = 1) => (x.wall ? x.send('word', 'b' + i, '', { secs: .34 * slow, tint: YELLOW, then }) : x.send('word', 'h' + j, '', { secs: .24 * slow, tint: YELLOW, then: (x) => x.send('h' + j, 'b' + i, '', { secs: .42 * slow, tint: YELLOW, then }) }));
function add(x, w, slow = 1) {
  x.q = { w, kind: 'add', seen: [], say: '' }; x.ring('step', .3, 'soft'); let n = 0; const l = x.f.places(w);
  l.forEach((i, j) => beam(x, j, i, (x) => { x.q?.seen.push(i); x.f.set(i); if (x.who && !x.who[i].includes(w)) x.who[i].push(w); x.ring('step', .4 + j * .2); if (++n === l.length) { x.file.push(w); if (x.slots && !x.slots.includes(w)) x.slots.push(w); } }, slow));
}
/* one place after the other, and the first bit that is off ends it. quick: all places at once */
function ask(x, w, quick = 0) {
  x.q = { w, kind: 'ask', seen: [], say: '' }; x.ring('step', .3, 'soft'); const l = x.f.places(w), end = (x) => { const q = x.q; if (!l.every((i) => x.f.bits[i])) { q.say = 'no'; x.ring('off'); return; } q.say = 'maybe'; x.send('word', 'disk', '', { secs: quick ? .4 : .7, tint: YELLOW, then: (x) => { const there = x.file.includes(w); x.trips++; if (!there) x.waste++; q.say = there ? 'found' : 'lie'; x.ring(there ? 'hit' : 'no'); } }); };
  if (quick) { let n = 0; l.forEach((i, j) => beam(x, j, i, (x) => { x.q.seen.push(i); if (++n === l.length) end(x); }, .7)); return; }
  const look = (x, j) => beam(x, j, l[j], (x) => { x.q.seen.push(l[j]); if (x.f.bits[l[j]] && j < l.length - 1) { x.ring('step', .35 + j * .2); look(x, j + 1); } else end(x); }, x.wall ? .8 : 1); look(x, 0);
}
/* takes a word out of the filter: switches its bits off, or takes 1 away from its counters */
function cut(x, w) { x.q = { w, kind: 'cut', seen: [], say: '' }; x.f.places(w).forEach((i, j) => beam(x, j, i, (x) => { x.q.seen.push(i); x.who[i] = x.who[i].filter((n) => n !== w); x.f.set(i, x.counting && x.who[i].length ? 1 : 0); x.ring('off'); })); }
const leave = (x, w) => { x.file = x.file.filter((n) => n !== w); };
/* which words does the filter lose when the bits of the first one are switched off? */
const lost = (words, o) => { const x = row(words, o); x.f.places(words[0]).forEach((i) => x.f.set(i, 0)); return words.slice(1).filter((w) => !x.f.has(w)); };
const shared = (a, b, o) => { const x = row([], o); return x.f.places(a).filter((i) => x.f.places(b).includes(i)); };

/* ---------- the real one: a wall of bits, and strangers who ask ---------- */
const wall = (o = {}) => { const x = { wall: 1, n: 100, m: 1000, k: 7, full: 0, plot: '', goal: 0, fast: 1, ...o }; build(x, x.full ? x.n : 0); return x; };
function build(x, now = 0) { x.f = new Bloom(x.m, x.k, 12); x.file = []; x.q = null; x.flash = new Float32Array(x.m); x.hurt = new Float32Array(x.m); x.asked = x.wrong = 0; x.owe = 0; x.age = 0; for (let i = 0; i < now; i++) { x.f.add(name(2 * i)); x.file.push(name(2 * i)); } if (now) for (let i = 0; i < x.m; i++) if (x.f.bits[i]) x.flash[i] = .7; }
/* the wall shows only the last question of a moment, and one wrong answer at a time: the seven bits that were all on */
function strangers(x, n) { for (; n > 0; n--) { const w = name(2 * (x.asked % 400000) + 1), l = x.f.look(w); x.asked++; if (l > x.k) { x.wrong++; if (x.now - (x.shown ?? -1) > .3) { x.shown = x.now; x.last = w; x.hurt.fill(0); for (const i of x.f.places(w)) x.hurt[i] = 1; } } if (n === 1) { const P = x.f.places(w); if (x.now - (x.shown ?? -1) > .25) x.last = w; for (let j = 0; j < Math.min(l, x.k); j++) x.flash[P[j]] = 1; } } }
function live(x, dt) {
  const fade = Math.exp(-dt * 5), slow = Math.exp(-dt * 1.5); for (let i = 0; i < x.m; i++) { x.flash[i] *= fade; x.hurt[i] *= slow; }
  if (x.file.length < x.n && x.filling) { x.owe += dt * x.n / 1.8; while (x.owe >= 1 && x.file.length < x.n) { x.owe--; const w = name(2 * x.file.length); x.f.add(w); x.file.push(w); x.last = w; x.f.places(w).forEach((i) => { x.flash[i] = 1; }); if (x.file.length % 12 === 0) x.ring('step', x.file.length / x.n, 'soft'); } return; }
  if (x.asked < x.goal && !x.air.length) { x.age += dt; x.owe += dt * x.fast * lerp(120, 5200, ease(x.age / 1.2)); const n = Math.min(Math.floor(x.owe), x.goal - x.asked), was = x.wrong; x.owe -= Math.floor(x.owe); strangers(x, n); if (x.wrong > was && (x.beat = (x.beat || 0) + 1) % 4 === 1) x.ring('step', .15, 'soft'); }
}
const fill = (o = {}) => (x) => { Object.assign(x, o); build(x); x.filling = 1; }, share = (x) => x.f.on / x.f.m, bad = (x) => (x.asked ? x.wrong / x.asked : 0), calm = (x) => x.file.length >= x.n && x.asked >= x.goal;

/* ---------- the story ---------- */
const near = (v, list) => list.map((q, i) => [Math.abs(Math.log(v / q)), i]).sort((a, b) => a[0] - b[0])[0][1];
const CHAPTERS = [
  { name: 'A few bits instead of a trip', hook: 'Reading a file is slow. Can 32 bits tell whether a word is in it?', start: () => row(), steps: [
    { t: 'Three places for cat', s: '**cat** goes through three hash functions. Each one names a place in the row, and that bit goes on.', do: [[.3, (x) => add(x, 'cat', 1.5)]], secs: 2, is: (x) => x.f.on === 3 && x.file.join() === 'cat' },
    { t: 'Three more words', s: () => `dog, owl and bee do the same. Bit ${shared('cat', 'dog')[0]} was on already, because of cat, and it stays on.`, do: [[.2, (x) => add(x, 'dog')], [1.5, (x) => add(x, 'owl')], [2.8, (x) => add(x, 'bee')]], is: (x) => x.file.length === 4 && x.f.on === 11 && shared('cat', 'dog').length === 1 },
    { t: 'Is owl in the file?', s: 'All three bits of owl are on, so the answer is **maybe**. The file is read, and owl is there.', do: [[.2, (x) => ask(x, 'owl')]], is: (x) => x.q.say === 'found' && x.trips === 1 },
    { t: 'Is fox in the file?', key: 1, s: '**Surely not.** Adding fox would have turned on all three. Nobody has to read the file.', do: [[.2, (x) => ask(x, 'fox')]], is: (x) => x.q.say === 'no' && x.trips === 1 && !x.file.includes('fox'),
      ask: { q: 'Two of the three bits of **fox** are on, the third one is off. Is fox in the file?', options: [{ t: 'Probably', no: 'Two of three sounds good, but one bit that is off settles it.' }, { t: 'Surely not' }, { t: 'The filter cannot know', no: 'Here it can: one bit is off.' }], right: () => { const x = row(WORDS); return x.f.look('fox') === 3 ? 1 : x.f.has('fox') ? 2 : 1; } } },
  ] },
  { name: 'Maybe is not yes', hook: 'Every bit of a word is on. Is the word in the file?', start: () => row(WORDS), steps: [
    { t: 'Somebody asks for cow', key: 1, bad: 1, s: '**Nothing.** The file is read, and cow is not there. That trip was for nothing.', do: [[.2, (x) => ask(x, 'cow')]], is: (x) => x.q.say === 'lie' && x.waste === 1 && !x.file.includes('cow'),
      ask: { q: 'All three bits of **cow** are on. What does that prove?', options: [{ t: 'cow is in the file', no: 'Other words can turn on the same bits.' }, { t: 'cow is not in the file', no: 'It looks the same for cat, and cat is there.' }, { t: 'Nothing' }], right: () => { const x = row(WORDS), l = ['cow', ...WORDS].filter((w) => x.f.has(w)).map((w) => x.file.includes(w)); return l.includes(true) && l.includes(false) ? 2 : l.includes(true) ? 0 : 1; } } },
    { t: 'Who turned them on?', s: () => { const x = row(WORDS); return `${x.f.places('cow').map((i) => x.who[i][0]).join(', ').replace(/, (\w+)$/, ' and $1')}, one bit each. The threads are only for you: the filter keeps no names.`; }, do: [[.3, (x) => { x.reveal = 1; x.ring('step', .3); }], [.8, (x) => { x.reveal = 2; x.ring('step', .5); }], [1.3, (x) => { x.reveal = 3; x.ring('step', .7); }]], secs: 2.6, is: (x) => new Set(x.f.places('cow').map((i) => x.who[i].join())).size === 3 },
    { t: 'Never the other way', key: 1, s: 'A word that was added always finds its bits on. So a maybe can be wrong, but a **surely not** never is.', do: WORDS.map((w, i) => [.2 + i * 1.15, (x) => { x.reveal = 0; ask(x, w, 1); }]), is: (x) => x.trips === 5 && x.waste === 1 && WORDS.every((w) => x.f.has(w)) },
  ] },
  { name: 'How many bits are enough?', hook: '32 bits are a toy. What does a filter look like that is hardly ever wrong?', start: () => wall(), live, steps: [
    { t: '100 words, 1,000 bits', s: 'Ten bits for each word, and seven places. With all 100 words in it, about half of the bits are on.', do: [[.3, fill()]], until: calm, secs: 3, is: (x) => x.file.length === 100 && Math.abs(share(x) - .5) < .02 },
    { t: '10,000 strangers', key: 1, s: () => `**About ${Math.round(rate(100, 1000, 7) * 1e3) * 10}.** All seven bits have to be on. That is like seven coins that all show heads: once in 128.`, do: [[.1, (x) => { x.goal = 10000; }]], until: calm, secs: 3, is: (x) => x.asked === 10000 && Math.abs(x.wrong - 10000 / 128) < 12,
      ask: { q: 'Half of the bits are on. We ask for 10,000 words that are **not** in there. How many get a wrong maybe?', options: [{ t: 'About 5,000', no: 'One bit is on half of the time, but all seven have to be.' }, { t: 'About 1,000', no: 'It is even fewer.' }, { t: 'About 80' }], right: () => near(rate(100, 1000, 7) * 1e4, [5000, 1000, 80]) } },
    { t: '20 places instead of 7', key: 1, bad: 1, s: () => `**More:** about ${Math.round(rate(100, 1000, 20) * 1e3) * 10} of 10,000. ${pct(1 - Math.exp(-2))} of the bits are on now, so almost every look finds one that is on.`, do: [[.2, (x) => { x.plot = 'k'; fill({ k: 20, goal: 10000 })(x); }]], until: calm, secs: 3, is: (x) => x.k === 20 && x.wrong > 400 && share(x) > .84 && share(x) < .89,
      ask: { q: 'What if every word gets **20** places in the same 1,000 bits?', options: [{ t: 'Fewer wrong answers', no: 'It sounds stricter, but 20 places for each word fill the wall.' }, { t: 'As many as before', no: 'The bits fill up, and that changes everything.' }, { t: 'More wrong answers' }], right: () => { const a = rate(100, 1000, 7), b = rate(100, 1000, 20); return b > a * 1.2 ? 2 : b < a / 1.2 ? 0 : 1; } } },
    { t: 'Half on is best', key: 1, s: (x) => `Few places prove little, many places fill the wall. The best number leaves half of the bits on: here ${best(x.n, x.m)}.`, do: [[.2, fill({ k: 7, goal: 10000 })]], until: calm, secs: 3, is: (x) => best(100, 1000) === 7 && x.k === 7 && Math.abs(share(x) - .5) < .02 && rate(100, 1000, 7) < rate(100, 1000, 6) && rate(100, 1000, 7) < rate(100, 1000, 8) },
    { t: 'Five more bits for each word', s: () => '15 bits for each word, 10 places: fewer than 10 wrong of 10,000. Five more bits, ten times fewer mistakes.', do: [[.2, (x) => { x.plot = 'size'; fill({ m: 1500, k: 10, goal: 10000 })(x); }]], until: calm, secs: 3, is: (x) => x.m === 1500 && best(100, 1500) === 10 && x.wrong > 5 && x.wrong < 12 && rate(100, 1000, 7) / rate(100, 1500, 10) > 8 && rate(100, 1000, 7) / rate(100, 1500, 10) < 12 },
  ] },
  { name: 'Nothing comes out', hook: 'A word can go in. How do you take it out again?', start: () => row(WORDS), steps: [
    { t: 'cat is deleted', s: 'cat is gone from the file, but its bits are still on. Ask for it, and the file is read for nothing.', do: [[.4, (x) => { leave(x, 'cat'); x.ring('off'); }], [1.3, (x) => ask(x, 'cat')]], is: (x) => x.q.say === 'lie' && x.waste === 1 && !x.file.includes('cat') },
    { t: 'Turn its bits off?', key: 1, bad: 1, s: '**No.** One of them is also a bit of dog. Now dog is in the file, and the filter says: surely not.', do: [[.2, (x) => cut(x, 'cat')], [2, (x) => ask(x, 'dog')]], is: (x) => x.q.say === 'no' && x.q.w === 'dog' && x.file.includes('dog'),
      ask: { q: 'cat is gone for good. May the filter turn off its three bits?', options: [{ t: 'Yes, all three', no: 'One of them is also a bit of dog.' }, { t: 'Yes, if no other word needs them', no: 'The filter keeps no names, so it cannot know.' }, { t: 'No' }], right: () => (lost(WORDS).length ? 2 : 0) } },
    { t: 'Count instead', s: 'With a counter in every place, cat takes 1 away and dog keeps its 1. Four bits for each place instead of one.', do: [[.3, (x) => { x.counting = 1; x.q = null; WORDS.forEach((w) => mark(x, w)); x.ring('add'); }], [1.4, (x) => cut(x, 'cat')], [3, (x) => ask(x, 'dog', 1)]], is: (x) => x.counting && x.q.say === 'found' && x.f.has('dog') && x.who[shared('cat', 'dog')[0]].join() === 'dog' },
    { t: 'Or start again', key: 1, s: 'RocksDB never deletes from a filter. A new file gets a new one, made from the words that are in it.', do: [[.3, (x) => { x.counting = 0; x.q = null; x.f = new Bloom(BITS, K, 390911); x.who = x.who.map(() => []); x.slots = []; x.old = x.file; x.file = []; x.ring('off'); }], ...['dog', 'owl', 'bee'].map((w, i) => [1.1 + i * .8, (x) => add(x, w, .75)])], is: (x) => x.file.join() === 'dog,owl,bee' && x.f.on === 9 && !x.f.has('cat') },
  ] },
];
export const story = proves(CHAPTERS);

/* ---------- the mission: other hash functions, so that the words of the story give nothing away ---------- */
const OTHER = { seed: 1032 }, typed = (t) => [...new Set(String(t).toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean))];
const allowed = (l) => (l.length < 2 ? 'Type at least two words. The first one gets deleted.' : l.length > 6 ? 'Six words are enough for 32 bits.' : l.some((w) => w.length > 8) ? 'Please take short words, with at most eight letters.' : '');

export default {
  id: 'bloom-filters', rule: 'One bit that is off proves that a word is not there. All bits on only means maybe.', made: 'A real filter with real hash functions, in slow motion',
  create({ ring, mini }) {
    const st = createStory(CHAPTERS, { ring }); let v = {}, G = null, shown = null;
    const LIST = [['add', 'cat'], ['add', 'dog'], ['ask', 'fox'], ['add', 'owl'], ['add', 'bee'], ['ask', 'cow'], ['ask', 'dog'], ['ask', 'fox'], ['ask', 'owl']];
    if (mini) { let n = 0, idle = .3; const loop = (x, dt) => { if (x.air.length) { idle = 0; return; } if ((idle += dt) < (x.q?.say === 'lie' ? .9 : .45)) return; idle = 0; if (n === LIST.length) { n = 0; st.open(row(['bee']), loop); return; } const [what, w] = LIST[n++]; if (x.file.includes(w) && what === 'add') return; (what === 'add' ? add : ask)(x, w); }; st.open(row(['bee', 'owl']), loop); }

    const open = () => { const x = wall({ n: v.words, m: v.bits, k: v.hashes, full: 1, goal: 1e9, plot: shown }); st.open(x, (x, dt) => { x.fast = x.asked > 30000 ? .02 : 1; live(x, dt); }); };
    const own = (w) => { const x = st.x; x.mine = w; ask(x, w); x.trips = 0; };
    const scene = {
      chapters: st.chapters, follow: st.follow, tick: st.tick, get rest() { return st.rest; }, close: 'Ten bits for each word save 99 of 100 useless trips. The price is a maybe that is sometimes wrong.',
      facts: () => { const x = st.x; return x.wall ? [['Bits on', pct(share(x))], ['Wrong answers', x.asked ? pct(bad(x)) : 'none yet']] : [['Trips to the file', x.trips], ['For nothing', x.waste]]; },

      lead: 'Strangers ask all the time for words that are not in there. How often is the filter wrong?',
      knobs: [
        { kind: 'dial', id: 'words', name: 'Words', value: 100, list: [0, 10, 25, 50, 75, 100, 125, 150, 200, 300, 500, 1000], show: count },
        { kind: 'dial', id: 'bits', name: 'Bits', value: 1000, list: [100, 200, 300, 500, 750, 1000, 1500, 2000, 2500, 3000], show: count },
        { kind: 'dial', id: 'hashes', name: 'Places each', value: 7, min: 1, max: 20, step: 1 },
        { kind: 'try', name: 'Twice as many words as planned', what: 'the bits stay the same', set: { words: 200 } }, { kind: 'try', name: 'One place for each word', what: 'one hash function, one look', set: { hashes: 1 } },
        { kind: 'try', name: 'Wrong once in 1,000 times', what: '15 bits for each word, 10 places', set: { bits: 1500, hashes: 10 } }, { kind: 'try', name: 'Four bits for each word', what: 'with the best number of places', set: { bits: 200, words: 50, hashes: 3 } },
      ],
      own: { label: 'Ask for a word', value: 'coffee', go: 'Ask', run(text) { const l = typed(text); if (!l.length) return 'Type a word, please.'; if (l[0].length > 14) return 'That is a long word. 14 letters are enough.'; own(l[0]); return ''; } },
      free(x) { v = { ...x }; shown = 'k'; open(); }, set(x, id) { v = { ...x }; shown = id === 'hashes' ? 'k' : id === 'words' || id === 'bits' ? 'size' : shown; open(); }, press() {},
      tell() {
        const x = st.x, r = rate(x.n, x.m, x.k), b = best(Math.max(1, x.n), x.m), per = x.n ? x.m / x.n : 0, q = x.mine && x.q, one = r > 0 ? Math.round(1 / r) : 0;
        if (q && !q.say) return { text: `Where are the places of **${q.w}**?` };
        if (q) { const n = q.seen.length, inside = x.file.includes(q.w), acts = [['Ask for another one', () => { x.mine = ''; x.q = null; }]]; if (!inside) acts.unshift([`Add ${q.w}`, () => { x.mine = ''; add(x, q.w); }]); return q.say === 'no' ? { text: `**Surely not.** ${n === 1 ? 'The first look' : `Look number ${n}`} finds a bit that is off, so nobody has to read the file.`, acts } : { text: inside ? `**Maybe**, and this time it is true: ${q.w} was added.` : `**Maybe.** All ${x.k} bits of ${q.w} are on, but nobody ever added it.`, bad: !inside, acts }; }
        if (!x.n) return { text: 'Nothing is in there, and every bit is off. The answer is always surely not, and always right.', acts: [['Add 100 words', (d) => d.put('words', 100)]] };
        const how = one >= 8 ? `once in ${count(one)} times` : `${pct(r)} of the time`;
        if (r > .2 && x.k <= b + 2) return { text: `${per < 1 ? 'Less than one bit' : `Only ${+per.toFixed(1)} bits`} for each word: it is wrong **${pct(r)}** of the time, and hardly saves a trip.`, bad: 1, acts: [2000, 3000].filter((m) => m > x.m).slice(0, 1).map((m) => [`Give it ${count(m)} bits`, (d) => d.put('bits', m)]) };
        if (x.k > b + 2) return { text: `${pct(share(x))} of the bits are on, so a look proves little. It is wrong ${how}. Fewer places would be better.`, bad: r > 2 * rate(x.n, x.m, b), acts: [[`Take ${b}`, (d) => d.put('hashes', b)]] };
        if (x.k < b - 2) return { text: `${pct(share(x))} of the bits are on. ${x.k === 1 ? 'One look proves' : `${x.k} looks prove`} little: it is wrong ${how}.`, acts: b <= 20 ? [[`Take ${b} places`, (d) => d.put('hashes', b)]] : [] };
        return { text: `${+per.toFixed(1)} bits for each word, ${pct(share(x))} of them on: it is wrong **${how}**.`, acts: x.n === 100 && x.m === 1000 ? [['Add 100 more words', (d) => d.put('words', 200)]] : [] };
      },
      meters() { const x = st.x, r = rate(x.n, x.m, x.k); return [['Wrong, by the formula', pct(r), r > .2], ['Wrong, counted', pct(bad(x)), bad(x) > .2], ['Bits on', pct(share(x))]]; },

      mission: {
        name: 'Turn them off again', say: 'The first word is deleted from the file, and somebody has a quick idea.', tempt: 'To delete a word, turn its bits off again. Then the filter looks as if the word had never been there.', goal: 'Find words where the filter then **loses one that is still in the file**. These are other hash functions than before.',
        knobs: [{ kind: 'text', id: 'words', name: 'Up to six words. The first one gets deleted', value: 'cat hen fox' }],
        check(q) {
          const l = typed(q.words), no = allowed(l); if (no) return { ok: 'illegal', said: no }; const gone = lost(l, OTHER); if (!gone.length) return { ok: 'same', said: `No word shares a bit with ${l[0]}, so ${l.slice(1).join(', ').replace(/, ([^,]+)$/, ' and $1')} ${l.length > 2 ? 'are' : 'is'} still found. The idea holds here.` };
          const w = gone[0], i = shared(l[0], w, OTHER)[0]; return { ok: 'broken', said: `Bit ${i} belonged to ${l[0]} and to ${w}. Now the filter says that **${w}** is surely not there, but it is still in the file.` };
        },
        watch: (q) => { const l = typed(q.words); return `The bits of ${l[0]} go off. Then somebody asks for ${l.length > 2 ? 'the others' : l[1]}.`; }, hint: 'Look at the threads. What if two of them end at the same bit?',
        why: 'A bit is on or off, and it does not say who turned it on. So nobody can know whether it is still needed. A filter that has to forget needs counters, or it is made again from the words that are left.', breaks: { words: 'cat pig hen' },
      },
      stand(q) { const l = typed(q.words); st.open(row(allowed(l) ? l.slice(0, 6).map((w) => w.slice(0, 8)) : l, OTHER), () => {}); },
      trial(q, instant) { const l = typed(q.words), gone = lost(l, OTHER)[0], rest = l.slice(1), upto = gone ? rest.slice(0, rest.indexOf(gone) + 1) : rest; st.play(row(l, OTHER), { do: [[.5, (x) => { leave(x, l[0]); x.ring('off'); }], [1.2, (x) => cut(x, l[0])], ...upto.map((w, i) => [2.8 + i * 1.35, (x) => ask(x, w, 1)])] }, instant); },
      draw(p) { if (st.x) (st.x.wall ? drawWall : drawRow)(p, st.x); },
    };

    /* ---------- the row, the threads and the file ---------- */
    const SAY = { no: ['surely not', PAPER], maybe: ['maybe', YELLOW], found: ['maybe, and it is', BLUE], lie: ['maybe, but no', CORAL] };
    function drawRow(p, x) {
      const { w, h, slim: S, mini: M } = p, s = small(p), rows = S || M ? 2 : 1, n = BITS / rows, side = M ? 8 : S ? 5 : 20, pitch = (w - side * 2) / n, cw = pitch * (M ? .8 : .84), ch = M ? 19 : S ? 23 : 38, y0 = M ? 48 : S ? 69 : h * .4, gapY = M ? 25 : 29, q = x.q, L = q ? x.f.places(q.w) : [];
      const at = (i) => [side + (i % n + .5) * pitch, y0 + Math.floor(i / n) * gapY + ch / 2], W = [w / 2, M ? 17 : S ? 19 : 36], hy = M ? 36 : S ? 49 : 98, H = (j) => [w / 2 + (j - 1) * (M ? 40 : S ? 74 : 168), hy], fileY = S ? h - 47 : h - 60, slots = Math.max(4, x.slots.length), left = S ? 5 : 188, step = (w - left - (S ? 5 : 26)) / slots, cap = Math.min(step - (S ? 6 : 16), 132), capH = S ? 27 : 46, at2 = (j) => left + (j + .5) * step;
      const where = { word: W, h0: H(0), h1: H(1), h2: H(2), disk: S || M ? [w / 2, h + (M ? 14 : -47)] : [92, h - 84] }; for (let i = 0; i < BITS; i++) where['b' + i] = at(i);

      if (!M) {      // the file, and the threads that lead to it
        p.plate('file', S ? 2 : 14, fileY - capH / 2 - (S ? 8 : 18), w - (S ? 4 : 28), capH + (S ? 38 : 46), { see: .5, warm: q && (q.say === 'found' || q.say === 'lie' || x.air.some((f) => f.to === 'disk')) ? 1 : 0, r: 11 });
        for (let i = 0; i < BITS; i++) for (const m of x.who[i]) { const j = x.slots.indexOf(m), [a, b] = at(i), k = L.indexOf(i), hot = x.reveal ? k >= 0 && k < x.reveal : q && (q.w === m && q.kind !== 'ask' ? 1 : 0), dead = !x.f.bits[i]; if (j >= 0) p.edge(`t${i}:${m}`, a, b + ch / 2 + 3, at2(j) + (i % 5 - 2) * (S ? 3 : 7), fileY - capH / 2 - 2, { tint: blend(TINT[j % 6], [255, 255, 255], .18), width: S ? 1.3 : 1.8, warm: hot ? 1 : 0, bad: dead ? 1 : 0, dim: x.reveal && !hot ? .8 : 0 }); }
      }
      for (let i = 0; i < BITS; i++) if (x.f.bits[i]) p.light(...at(i), M ? 13 : S ? 19 : 32, BLUE, .3 + .07 * Math.sin(p.t * 1.6 + i * 2.1));
      for (let i = 0; i < BITS; i++) { const [a, b] = at(i), on = x.f.bits[i], k = L.indexOf(i), now = k >= 0 && q.seen.includes(i), off = now && !on && q.kind === 'ask'; p.cell('b' + i, a - cw / 2, b - ch / 2, cw, ch, M ? '' : x.counting ? x.who[i].length : on ? 1 : '', { tint: on ? BLUE : [24, 36, 50], warm: now && on && q.kind !== 'cut' ? 1 : 0, on: off ? 1 : 0, bad: x.who[i].length && !on ? 1 : 0, dim: on ? 0 : .35, size: S ? 14 : 18, r: M ? 3 : 5, thick: M ? 2 : S ? 2 : 4, bold: now, stiff: 320 }); }
      if (q) {
        const say = SAY[q.say], z = S ? 15.5 : 23, wide = M ? 54 : S ? 66 : 112;
        if (!M) q.seen.length && [0, 1, 2].forEach((j) => { if (j < q.seen.length || q.kind !== 'ask') p.edge('l' + j, ...H(j), at(L[j])[0], at(L[j])[1] - ch / 2, { warm: 1, a: .75 }); });
        if (!M) { [0, 1, 2].forEach((j) => { const on = x.air.some((f) => f.to === 'h' + j || f.from === 'h' + j) || q.seen.includes(L[j]); p.edge('w' + j, W[0], W[1] + 14, ...H(j), { warm: on ? 1 : 0, dim: on ? 0 : .3 }); }); [0, 1, 2].forEach((j) => { const on = x.air.some((f) => f.to === 'h' + j || f.from === 'h' + j) || q.seen.includes(L[j]); p.disc('h' + j, ...H(j), S ? 9 : 19, S ? '' : `h${j + 1}`, { warm: on ? 1 : 0, size: 16, thick: S ? 2 : 4 }); }); }
        if (!M && !S) { p.word('hf', H(0)[0] - 34, hy + 5, 'three hash functions', { size: s, align: 'right' }); q.seen.forEach((i) => { const [a, b] = at(i); p.word('n' + i, a, b - ch / 2 - 9, i, { size: 14.5, weight: 700, align: 'center', color: YELLOW }); if (q.say === 'no' && !x.f.bits[i]) p.word('off', a, b + ch / 2 + 24, 'off', { size: 17, weight: 750, align: 'center', color: YELLOW }); }); }
        p.cell('word', W[0] - wide / 2, W[1] - (M ? 12 : S ? 13 : 21), wide, M ? 23 : S ? 25 : 41, q.w, { size: M ? 14 : S ? 16 : 22, warm: q.say === 'maybe' || !q.say ? 1 : 0, heat: q.say === 'found' ? 1 : 0, bad: q.say === 'lie' ? 1 : 0, dim: q.say === 'no' ? .4 : 0, weight: 750 });
        if (!M) { p.word('what', W[0] - wide / 2 - (S ? 9 : 18), W[1] + z * .34, { add: 'add', ask: S ? 'is it there?' : 'is it in the file?', cut: S ? 'turn off' : x.counting ? 'take 1 away for' : 'turn off the bits of' }[q.kind], { size: S ? 14 : 17, align: 'right', color: PAPER }); if (say) p.word('say', W[0] + wide / 2 + (S ? 9 : 18), W[1] + z * .36, S ? { no: 'surely not', maybe: 'maybe', found: 'maybe', lie: 'maybe' }[q.say] : say[0], { size: z, weight: 750, color: say[1] }); }
      } else if (!M && !S) p.word('empty', w / 2, 60, `${BITS} bits, ${x.f.on ? `${x.f.on} of them are on` : 'and all of them are off'}`, { size: 17, align: 'center', color: PAPER });
      if (!M) {
        if (!S) unit(p, 'disk', 'db', 92, h - 58, { name: 'The file, on disk', z: .8, on: q && (q.say === 'found' || q.say === 'lie') ? 1 : 0, act: .4 }); else p.word('disk', 9, h - 8, 'The file, on disk', { size: 14, color: PAPER, weight: 600 });
        x.slots.forEach((m, j) => { const here = x.file.includes(m), me = q?.w === m, f = q && me && q.say === 'found', gone = q && me && here && q.say === 'no'; p.cell('W' + m, at2(j) - cap / 2, fileY - capH / 2, cap, capH, m, { size: S ? 15 : 19, tint: here ? TINT[j % 6] : [24, 36, 50], heat: f ? 1 : 0, bad: gone ? 1 : 0, dash: !here, dim: here ? 0 : .8, from: { x: W[0] - cap / 2, y: W[1] - capH / 2 }, thick: S ? 3 : 4 }); if (!here && !S) p.word('g' + m, at2(j), fileY + capH / 2 + 19, 'deleted', { size: 14.5, align: 'center' }); if (gone && !S) p.word('g' + m, at2(j), fileY + capH / 2 + 19, 'still here', { size: 14.5, align: 'center', color: CORAL, weight: 650 }); });
        if (S && q?.say === 'lie') p.word('none', w - 9, h - 8, `${q.w} is not in it`, { size: 14, align: 'right', color: CORAL, weight: 650 }); else if (q?.say === 'lie') badge(p, `no ${q.w} here`, 92, h - 128, { back: CORAL }); else if (!S && q?.say === 'no' && !x.file.includes(q.w)) badge(p, 'nobody reads it', 92, h - 128, { back: [52, 68, 86] }); else if (S && q?.say === 'found') p.word('none', w - 9, h - 8, `${q.w} is there`, { size: 14, align: 'right', color: BLUE, weight: 650 });
      }
      air(p, x, where, { bend: 0 });
    }

    /* ---------- the wall ---------- */
    const fit = (m, r) => { let b = null; for (let c = 1; c <= m; c++) { if (m % c) continue; const X = r.w / c, Y = r.h / (m / c), d = Math.abs(Math.log(X / Y)); if (!b || d < b.d) b = { c, X, Y, d }; } return { m, z: b.X, u: b.Y, at: (i) => [r.x + (i % b.c + .5) * b.X, r.y + (Math.floor(i / b.c) + .5) * b.Y] }; };
    function grid(p, m, r) { const key = [m, r.x, r.y, r.w, r.h].map(Math.round).join(); if (G?.key !== key) G = { key, g: fit(m, r), old: G && !p.still ? G.g : null, u: 0 }; G.u = p.still ? 1 : Math.min(1, G.u + p.dt * 1.7); const t = ease(G.u), { g, old } = G; return { z: old ? lerp(old.z, g.z, t) : g.z, u: old ? lerp(old.u, g.u, t) : g.u, at: old && t < 1 ? (i) => { const a = g.at(i); if (i >= old.m) return a; const b = old.at(i); return [lerp(b[0], a[0], t), lerp(b[1], a[1], t)]; } : g.at }; }
    function drawWall(p, x) {
      const { w, h, slim: S } = p, s = small(p), side = x.plot, W = S ? w - 8 : side ? w * .62 : w - 36, r = { x: S ? 4 : 18, y: S ? 35 : 66, w: W, h: S ? (side ? 82 : 168) : h - 66 - 84 }, g = grid(p, x.m, r), k = Math.min(g.z, g.u) * .2, z = g.z - k, zy = g.u - k, rr = Math.min(z, zy) * .24, big = Math.min(g.z, g.u), q = x.q, where = { word: [S ? 48 : 84, S ? 17 : 34] }, L = q ? x.f.places(q.w) : [];
      p.plate('wall', r.x - 4, r.y - 4, r.w + 8, r.h + 8, { see: .35, r: 8 });
      p.raw((c) => {
        const paint = (i, col) => { const [a, b] = g.at(i); c.fillStyle = col; if (big > 10) { c.beginPath(); c.roundRect(a - z / 2, b - zy / 2, z, zy, rr); c.fill(); } else c.fillRect(a - z / 2, b - zy / 2, z, zy); };
        const off = 'rgba(38,55,74,.72)', on = [0, 1, 2, 3].map((k) => css(BLUE, .6 + k * .12)); for (let i = 0; i < x.m; i++) paint(i, x.f.bits[i] ? on[Math.floor(2 + 1.99 * Math.sin(p.t * 1.4 + i * 2.4 + Math.sin(i * 7.1) * 3))] : off);
        for (let i = 0; i < x.m; i++) { if (x.flash[i] > .04) paint(i, css(x.f.bits[i] ? YELLOW : [150, 128, 60], Math.min(1, x.flash[i]))); if (x.hurt[i] > .04) paint(i, css(CORAL, Math.min(1, x.hurt[i] * 1.2))); }
        if (q) for (const i of q.seen) { const [a, b] = g.at(i), on = x.f.bits[i]; paint(i, css(on ? YELLOW : [16, 24, 34])); c.strokeStyle = css(on ? YELLOW : CORAL); c.lineWidth = 2; c.beginPath(); c.arc(a, b, Math.max(7, big * .95), 0, 7); c.stroke(); }
      });
      L.forEach((i) => { where['b' + i] = g.at(i); }); where.disk = [r.x + r.w - 20, h + 30]; const word = q ? q.w : x.last, busy = x.asked < x.goal && x.asked > 0 && !q;
      if (word) p.cell('word', S ? 4 : 18, S ? 5 : 14, S ? 88 : 132, S ? 24 : 40, word, { size: S ? 15 : 20, weight: 700, warm: q && !q.say ? 1 : 0, heat: !q && x.file.length < x.n ? .6 : 0, bad: q?.say === 'lie' ? 1 : 0, thick: 3 });
      if (q) { const t = { no: ['surely not', PAPER], maybe: ['maybe', YELLOW], found: ['maybe, and it is', BLUE], lie: ['maybe, but it is not', CORAL] }[q.say]; p.word('say', S ? 102 : 168, S ? 23 : 42, t ? t[0] : q.kind === 'add' ? 'goes in' : 'is it in there?', { size: S ? 15.5 : 23, weight: 750, color: t ? t[1] : PAPER }); }
      else if (!x.asked) p.word('say', S ? 102 : 168, S ? 22 : 41, x.file.length < x.n ? `goes in, word ${Math.max(1, x.file.length)}` : `${x.n} words are in`, { size: S ? 15 : 19, color: PAPER, weight: 600 });
      else { const a = `${count(x.wrong)}`, bx = S ? 102 : 168, by = S ? 23 : 43; p.num('wrong', bx, by, x.wrong, { size: S ? 17 : 27, weight: 780, color: CORAL, stiff: 900 }); p.word('of', bx + p.text(a, S ? 17 : 27, 780) + (S ? 7 : 11), by, S ? `wrong of ${count(x.asked)}` : `wrong of ${count(x.asked)} ${busy && x.goal < 1e6 ? 'questions so far' : 'questions'}`, { size: S ? 14 : 18, color: PAPER }); }
      const y = h - 66, real = share(x) ** x.k; if (!S) sum(p, 'sum', y, [['bits that are on', pct(share(x))], ['places each', x.k], ['all on by chance', pct(real), { on: 1 }]], ['^', '='], { x: r.x + (r.w - 3 * 146 - 64) / 2 }); else p.word('half', side ? w - 5 : 5, r.y + r.h + 21, `${pct(share(x))} on, ${x.k} ${x.k === 1 ? 'place' : 'places'} each`, { size: s, color: PAPER, align: side ? 'right' : 'left' });
      if (side) {
        const b = S ? { x: 4, y: 136, w: w - 8, h: h - 137 } : { x: r.x + r.w + 34, y: 16, w: w - r.x - r.w - 52, h: h - 104 }, now = x.asked > 300 ? bad(x) : rate(x.n, x.m, x.k), per = x.n ? x.m / x.n : 30, lg = (v) => Math.log10(Math.max(v, 1e-6));
        if (side === 'k') { const top = Math.max(.1, rate(x.n, x.m, x.k) * 1.3, rate(x.n, x.m, 1) * 1.05), t2 = top > .5 ? .5 : top > .2 ? .2 : .1; p.raw(() => {}); plot(p, 'pk', b.x, b.y, b.w, b.h, { xs: [1, 20], ys: [0, Math.min(1, top)], curves: [{ f: (k) => rate(x.n, x.m, k), fill: 1 }], lines: [{ x: best(Math.max(1, x.n), x.m), color: SUB }], dot: [x.k, now], names: ['places each', 'wrong answers'], tx: [[1, '1'], [best(Math.max(1, x.n), x.m), `best: ${best(Math.max(1, x.n), x.m)}`], [20, '20']].filter(([k], i, l) => i === 1 || Math.abs(k - l[1][0]) > (S ? 2.4 : 4)), ty: [[0, '0'], [t2 / 2, pct(t2 / 2)], [t2, pct(t2)]] }); }
        else plot(p, 'ps', b.x, b.y, b.w, b.h, { xs: [1, 30], ys: [-5, 0], curves: [{ f: (z) => lg(rate(1, z, Math.max(1, z * Math.LN2))), fill: 1 }], dot: [clamp(per, 1, 30), clamp(lg(now), -5, 0)], names: ['', 'wrong answers'], tx: [[1, '1'], [10, S ? '10 bits a word' : '10 bits for each word'], [30, '30']].filter(([k]) => !S || k !== 1), ty: S ? [[-1, '10%'], [-3, '0.1%']] : [[0, '100%'], [-1, '10%'], [-2, '1%'], [-3, '0.1%'], [-4, '0.01%']] });
        if (!S) { const cw = (b.w - 14) / 2; p.chip('c1', b.x, y, cw, 54, 'counted', x.asked ? pct(bad(x)) : 'not yet', { size: 21 }); p.chip('c2', b.x + cw + 14, y, cw, 54, 'by the formula', pct(rate(x.n, x.m, x.k)), { size: 21 }); }
      }
      air(p, x, where, { bend: 0 });
    }
    return scene;
  },
};
