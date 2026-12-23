/* B-trees, in four sizes: a small one with four keys on a page where every split can be seen, pages of real size over a billion rows,
   300 keys in order and shuffled, and what is left when most of the keys are gone. The tree is real: run/sims/btree.js. */
import { createStory, proves, badge, legend, small } from '../kit.js';
import { clamp, lerp, ease, count, css, blend, dice, YELLOW, BLUE, CORAL, PAPER, SUB, GREY } from '../pen.js';
import { BTree, Memory, grown, insert, levels, shuffle, upto } from '../sims/btree.js';

/* ---------- the small tree: one thing after the other ----------
   an operation falls from the root to a leaf, one page at a time; what it changes there, it changes in steps */
const fresh = (tree, o = {}) => ({ tree, line: [], op: null, reads: 0, writes: 0, wrote: [], path: [], got: [], speed: 1, marks: 1, ...o });
const go = (x, speed, ...ops) => { x.speed = speed; x.line.push(...ops); }, idle = (x) => !x.op && !x.line.length, LEVEL = .42;
const wrote = (x, ...l) => { for (const q of l) if (q && !x.wrote.includes(q)) x.wrote.push(q); x.writes = x.wrote.length; };
function work(x, dt) {
  const T = x.tree; if (!x.op) { if (!x.line.length) return; const [what, key, to] = x.line.shift(); x.op = { what, key, to, path: T.way(key), i: 0, u: 0, phase: 'down' }; Object.assign(x, { reads: 0, writes: 0, wrote: [], path: [], got: [], said: '', key, to }); }
  const o = x.op, next = (phase) => { o.phase = phase; o.u = 0; }; if (o.phase === 'down' && !o.seen) { o.seen = 1; x.reads++; x.path.push(o.path[o.i]); x.ring('step', .8 - o.i * .16, 'soft'); } o.u += dt * x.speed;
  if (o.phase === 'down') {
    if (o.u < LEVEL) return; o.u = 0; o.seen = 0; if (o.i < o.path.length - 1) { o.i++; return; } const leaf = o.path.at(-1);
    if (o.what === 'add') { const { known } = T.add(o.key); x.said = known ? 'known' : 'new'; if (!known) wrote(x, leaf); x.ring('add'); next(T.over ? 'split' : 'end'); }
    else if (o.what === 'drop') { const { known } = T.remove(o.key); x.said = known ? 'gone' : 'missing'; if (known) wrote(x, leaf); x.ring('off'); next(known ? 'mend' : 'end'); }
    else { x.got = leaf.keys.filter((k) => k >= o.key && k <= (o.to ?? o.key)); x.said = x.got.length ? 'found' : 'missing'; x.ring(x.got.length ? 'hit' : 'off'); o.leaf = leaf; next(o.to && leaf.next && !(leaf.keys.at(-1) >= o.to) ? 'along' : 'end'); }
  } else if (o.phase === 'split') { if (o.u < .62) return; const s = T.split(); wrote(x, s.from, s.to, s.into); x.ring('hit'); next(T.over ? 'split' : 'end'); }
  else if (o.phase === 'mend') { if (o.u < .62) return; const f = T.mend(); if (!f) { next('end'); return; } wrote(x, f.from, f.to, f.into, f.up); x.wrote = x.wrote.filter((q) => q !== f.gone); x.writes = x.wrote.length; x.path = x.path.filter((q) => q !== f.gone); x.ring('hit'); next('mend'); }
  else if (o.phase === 'along') { if (o.u < .46) return; o.leaf = o.leaf.next; x.reads++; x.path.push(o.leaf); x.got.push(...o.leaf.keys.filter((k) => k <= o.to)); x.ring('step', .4); next(o.leaf.next && !(o.leaf.keys.at(-1) >= o.to) ? 'along' : 'end'); }
  else if (o.u >= .3) x.op = null;
}

/* ---------- pages of real size: 8 KB, and a key of 8 bytes takes 20 with its pointer ----------
   PostgreSQL: 24 bytes of header and 16 at the end of the page; 8 bytes in front of each key and 4 for its place on the page */
const PAGE = 8192, EACH = Math.floor((PAGE - 24 - 16) / (8 + 8 + 4)), BILLION = 1e9, ROW = 617283945, MOST = EACH ** 4, FULL = Math.floor(EACH * .9);
const slots = (id, deep) => { const l = []; for (let i = id - 1, d = 0; d < deep; d++) { l.unshift(i % EACH); i = Math.floor(i / EACH); } return l; };
const above = (n) => levels(n, EACH).slice(0, -1).reduce((a, b) => a + b, 0) * PAGE, bytes = (b) => (b >= 1e9 ? `${Math.round(b / 1e9)} GB` : `${Math.round(b / 1e6)} MB`);
const billion = (o = {}) => ({ big: 1, n: BILLION, near: 1, open: 0, goal: 0, mem: 0, more: 0, ...o });
function zoom(x, dt) { if (x.goal > 1 && x.near > 0) { x.near = Math.max(0, x.near - dt / .7); return; } const was = Math.floor(x.open + .3); x.open = Math.min(x.goal, x.open + dt / .85); if (Math.floor(x.open + .3) > was) x.ring('step', .9 - x.open * .17); if (x.more && x.n < MOST) { const k = Math.min(1, (x.up = (x.up || 0) + dt / 2.6)); x.n = Math.round(lerp(BILLION, MOST, ease(k))); if (Math.floor(k * 9) > (x.notes || 0)) { x.notes = Math.floor(k * 9); x.ring('step', k, 'soft'); } } }

/* ---------- 300 keys, three times ---------- */
const N = 300, TEN = 10, LAST = 30, NAMES = ['In order', 'Shuffled', 'In order, 90% stay'];
const racer = (kind) => ({ kind, T: new BTree(TEN, { end: kind === 2 ? .9 : 0 }), keys: kind === 1 ? shuffle(upto(N), dice(5)) : upto(N), i: 0, hit: [] });
const one = (r) => { const k = r.keys[r.i++]; r.T.put(k); r.hit.push(r.T.way(k).at(-1).id); if (r.hit.length > LAST) r.hit.shift(); }, through = (r) => { while (r.i < N) one(r); return r; };
const DONE = [0, 1, 2].map((k) => through(racer(k))), touched = (r) => new Set(r.hit).size;
function race(x, dt) { const r = x.rows.at(-1); if (!r || r.i >= N) return; x.owe = (x.owe || 0) + dt * N / 3; while (x.owe >= 1 && r.i < N) { x.owe--; one(r); if (r.i % 25 === 0) x.ring('step', r.i / N, 'soft'); } }
const enter = (kind) => (x) => { x.rows.push(racer(kind)); x.owe = 0; }, still = (x) => x.rows.every((r) => r.i >= N);

/* ---------- 24 pages of PostgreSQL, and nine of ten keys go ---------- */
const PAGES = 24, lazy = () => { const r = dice(11), left = Array.from({ length: PAGES }, () => { let n = 0; for (let i = 0; i < FULL; i++) if (r() >= .9) n++; return n; }); return { left, sum: left.reduce((a, b) => a + b, 0), stay: left.filter((n) => n > 0).length }; }, LAZY = lazy(), TIGHT = Math.ceil(LAZY.sum / FULL);
const pour = (x, dt) => { if (!x.lazy) { work(x, dt); return; } if (x.fall && x.level > 0) { x.level = Math.max(0, x.level - dt / 1.8); if (Math.floor(x.level * 8) !== x.beat) { x.beat = Math.floor(x.level * 8); x.ring('step', x.level, 'soft'); } } };

/* ---------- the story ---------- */
const FIRST = [40, 10, 30, 20], MORE = [60, 15, 70, 50, 80, 90, 75], BEFORE = [...FIRST, 25, 35, ...MORE], ALL = [...BEFORE, 85], tree = (l) => grown(4, l), add = (...l) => l.map((k) => ['add', k]);
const near = (v, list) => list.map((q, i) => [Math.abs(v - q), i]).sort((a, b) => a[0] - b[0])[0][1], pct = (v) => `${Math.round(v * 100)}%`;
const CHAPTERS = [
  { name: 'Four keys on a page', hook: 'A page has room for four keys. What happens when the fifth one comes?', live: work, start: () => fresh(new BTree(4)), steps: [
    { t: 'One page, in order', s: 'A database reads and writes whole pages. This one has room for four keys, and it keeps them in order.', do: [[.1, (x) => go(x, 1.5, ...add(...FIRST))]], until: idle, is: (x) => x.tree.levels.length === 1 && x.tree.keys.join() === '10,20,30,40' },
    { t: 'Number five', key: 1, s: '**Three.** The full page, a new one for half of the keys, and one above with a sign: from 25 on, go right.', do: [[.2, (x) => go(x, .9, ['add', 25])]], until: idle, is: (x) => x.writes === 3 && x.tree.levels.length === 2 && x.tree.root.keys.join() === '25',
      ask: { q: 'The page is full, and 25 comes. How many pages have to be written?', options: [{ t: 'One', no: 'It has no room left. 25 has to go somewhere else.' }, { t: 'Two', no: 'Then nobody would know which page has which keys.' }, 'Three'], right: () => [1, 2, 3].indexOf(tree(FIRST).put(25).writes) } },
    { t: 'Follow the sign', s: '35 is more than 25, so it goes right. Two pages read, one written. The page on the left is not touched.', do: [[.2, (x) => go(x, .9, ['add', 35])]], until: idle, is: (x) => x.reads === 2 && x.writes === 1 && x.tree.leaves[1].keys.includes(35) },
    { t: 'Seven more keys', s: 'Each page that is full splits in two and sends a sign up. Now the root has four signs, so it is full too.', do: [[.1, (x) => go(x, 1.9, ...add(...MORE))]], until: idle, is: (x) => x.tree.root.keys.length === 4 && x.tree.levels.length === 2 && x.tree.size === 13 },
    { t: 'The root is full', key: 1, s: '**At the top.** The root splits like every other page, and a new root goes above it. So all leaves stay equally deep.', do: [[.2, (x) => go(x, .9, ['add', 85])]], until: idle, is: (x) => x.tree.levels.length === 3 && x.tree.root.keys.join() === '50' && !x.tree.check(),
      ask: { q: 'A leaf splits, and the root has no room for one more sign. Where does the tree get a new level?', options: [{ t: 'At the bottom', no: 'Then some keys would lie deeper than others.' }, 'At the top', { t: 'Nowhere, the root gets wider', no: 'A page has a fixed size.' }], right: () => { const t = tree(BEFORE), low = t.leaves[0], r = t.put(85); return r.root && t.root === r.root && t.leaves[0] === low ? 1 : 0; } } },
    { t: 'From 30 to 60', s: 'Down once, then along the bottom: every leaf knows the next one. So a range is read in order.', do: [[.2, (x) => go(x, 1, ['range', 30, 60])]], until: idle, is: (x) => x.got.join() === '30,35,40,50,60' && x.reads === 5 },
  ] },
  { name: 'One of a billion', hook: 'Now the pages are as big as real ones. How deep is a tree with a billion keys?', live: zoom, start: () => billion(), steps: [
    { t: 'A page of real size', s: `A real page often has 8 KB. With keys of 8 bytes and their pointers there is room for **${EACH}**, not for four.`, do: [[.2, (x) => { x.goal = 1; x.ring('step', .9); }]], secs: 1.7, is: () => EACH === 407 && EACH * 20 + 40 <= PAGE && (EACH + 1) * 20 + 40 > PAGE },
    { t: 'Find one key', key: 1, s: `**Four.** After the first page ${Math.round(EACH ** 3 / 1e6)} million keys are left, then ${count(EACH ** 2)}, then ${EACH}, then one.`, do: [[.2, (x) => { x.goal = 4; }]], until: (x) => x.open >= 4, secs: 3.6, is: (x) => x.open === levels(BILLION, EACH).length && EACH ** 3 >= BILLION / EACH,
      ask: { q: `A billion keys, and ${EACH} of them fit on a page. How many pages do you read to find one?`, options: ['Four', { t: 'About 30', no: 'That is a tree with only two ways on each page.' }, { t: 'About 1,000', no: `Each page you read leaves one part in ${EACH}.` }], right: () => [4, 30, 1000].indexOf(levels(BILLION, EACH).length) } },
    { t: 'Most of it is in memory', key: 1, s: `All pages above the leaves have only **${bytes(above(BILLION))}** together. They stay in memory, and one read goes to the disk.`, do: [[.3, (x) => { x.mem = 1; x.ring('hit'); }]], secs: 1.8, is: (x) => x.mem && bytes(above(BILLION)) === '50 MB' },
    { t: 'Room for more', s: `The root has only ${levels(BILLION, EACH)[1]} of ${EACH} places taken. A fifth level comes after **${Math.floor(MOST / 1e9)} billion** keys.`, do: [[.3, (x) => { x.more = 1; }]], until: (x) => x.n >= MOST, is: (x) => x.n === MOST && levels(MOST, EACH).length === 4 && levels(MOST + 1, EACH).length === 5 },
  ] },
  { name: 'In order or shuffled', hook: `The same ${N} keys, once in order and once shuffled. Do they make the same tree?`, live: race, start: () => ({ rows: [] }), steps: [
    { t: 'Keys in order', key: 1, s: '**Half full.** Every new key is the largest so far. It goes to the right half, and the left half never gets another one.', do: [[.1, enter(0)]], until: still, is: (x) => Math.abs(x.rows[0].T.full - .5) < .03,
      ask: { q: 'Keys come in order: 1, 2, 3 and so on. A full page splits in the middle. How full are the pages in the end?', options: ['About half', { t: 'About 70%', no: 'That is what shuffled keys give.' }, { t: 'Almost full', no: 'A page that has split never gets another key here.' }], right: () => near(DONE[0].T.full, [.5, .7, .95]) } },
    { t: 'The same keys, shuffled', s: () => `Now a key can go to any page, and the halves fill up again. The pages are ${pct(DONE[1].T.full)} full, and there are fewer of them.`, do: [[.1, enter(1)]], until: still, is: (x) => Math.abs(x.rows[1].T.full - .7) < .03 && x.rows[1].T.leaves.length < x.rows[0].T.leaves.length },
    { t: 'A better split', key: 1, s: 'When a new largest key splits the last page, PostgreSQL leaves 90% behind. Now keys in order fill their pages.', do: [[.1, enter(2)]], until: still, is: (x) => x.rows[2].T.full > .86 && x.rows[2].T.full <= .92 },
    { t: `Where the last ${LAST} went`, s: () => `In order, the last ${LAST} keys went to a few pages at the end. Shuffled, they went to **${touched(DONE[1])}** pages all over the tree.`, do: [[.3, (x) => { x.mark = 1; x.ring('hit'); }]], secs: 1.8, is: (x) => touched(x.rows[1]) === touched(DONE[1]) && touched(x.rows[1]) > 3 * touched(x.rows[2]) && touched(x.rows[0]) < 9 },
  ] },
  { name: 'Keys go, pages stay', hook: 'Keys get deleted again. Does the tree get smaller?', live: pour, start: () => fresh(tree(ALL)), steps: [
    { t: '15 goes', s: '15 goes, and its page still has two of four. Half full is enough, so nothing else happens.', do: [[.2, (x) => go(x, 1, ['drop', 15])]], until: idle, is: (x) => x.tree.leaves[0].keys.join() === '10,20' && x.writes === 1 },
    { t: 'A neighbour helps', s: '75 goes, and 70 is alone. The page to its right has three keys and gives one. The sign above changes too.', do: [[.2, (x) => go(x, .9, ['drop', 75])]], until: idle, is: (x) => x.tree.leaves.some((p) => p.keys.join() === '70,80') && x.tree.levels[1][1].keys.join() === '70,85' && x.writes === 3 },
    { t: 'Nobody has one to give', key: 1, s: '25 goes. No neighbour can give a key, so two pages join. The same happens above, and the old root is gone.', do: [[.2, (x) => go(x, .85, ['drop', 25])]], until: idle, is: (x) => x.tree.levels.length === 2 && !x.tree.check() && x.tree.root.keys.length === 4 },
    { t: 'What PostgreSQL does', key: 1, s: `**Not at all.** PostgreSQL gives a page back only when it is empty. Here every page keeps some, about ${Math.round(FULL / 10)} of ${FULL} keys.`, do: [[.1, (x) => { x.lazy = 1; x.level = 1; x.pages = PAGES; }], [1.1, (x) => { x.fall = 1; }]], until: (x) => x.level <= 0, secs: 3.2, is: (x) => x.level === 0 && LAZY.stay === PAGES && Math.abs(LAZY.sum / PAGES - FULL / 10) < 1.5,
      ask: { q: 'An index in PostgreSQL. 90% of the rows get deleted, here and there. How much smaller does it get?', options: [{ t: '90% smaller', no: 'The keys go, but the pages stay.' }, { t: 'About half', no: 'A page is given back only when its last key is gone.' }, 'Not at all'], right: () => near(1 - LAZY.stay / PAGES, [.9, .5, 0]) } },
    { t: 'Build it again', s: `A new index packs the keys that are left: **${TIGHT} pages** instead of ${PAGES}. PostgreSQL calls that reindex.`, do: [[.4, (x) => { x.pages = TIGHT; x.ring('hit'); }]], secs: 1.9, is: (x) => x.pages === TIGHT && TIGHT * FULL >= LAZY.sum && (TIGHT - 1) * FULL < LAZY.sum },
  ] },
];
export const story = proves(CHAPTERS);

/* ---------- the mission: rising ids and random ones, with little memory ---------- */
const ROOM = 4, duel = (q) => ({ duel: 1, mem: q.mem, sides: [upto(q.n), shuffle(upto(q.n), dice(7))].map((keys) => ({ T: new BTree(ROOM, { end: .9 }), M: new Memory(q.mem), keys, i: 0, hot: new Map() })) });
const step = (s, now = 0) => { const r = insert(s.T, s.M, s.keys[s.i++]); s.way = new Set(r.path); for (const p of r.read) s.hot.set(p.id, now); return r.read.length; }, result = (q) => duel(q).sides.map((s) => { while (s.i < s.keys.length) step(s); return { reads: s.M.reads, pages: s.T.levels.flat().length }; });

const POOL = shuffle(upto(99), dice(21)), want = (v) => (v.order === 'mixed' ? POOL.slice(0, v.keys) : upto(v.keys));
export default {
  id: 'b-tree-fundamentals', rule: 'Wide pages make a flat tree: four page reads find one key in a billion.', made: 'A real B+ tree in slow motion, with room for four keys on a page instead of 407',
  create({ ring, mini }) {
    const st = createStory(CHAPTERS, { ring }); let v = {}, G = null;
    /* break it: what is not in the tree yet comes in fast, then somebody searches from time to time */
    const roam = (x, dt) => {
      if (x.bulk.length) { x.owe += dt * x.rush; while (x.owe >= 1 && x.bulk.length) { x.owe--; const [what, k] = x.bulk.shift(); if (what === 'add') { x.tree.put(k); x.young.set(k, x.t); } else x.tree.drop(k); if (x.bulk.length % 6 === 0) x.ring('step', x.tree.size / 60, 'soft'); } return; }
      work(x, dt); if (!idle(x)) { x.rest = x.mine ? 5 : .7; return; } if ((x.rest -= dt) > 0 || !x.tree.size) return; x.mine = 0; const l = x.tree.keys; go(x, 1, ['find', l[x.r() * l.length | 0]]);
    };
    const load = (x, l) => { const have = new Set(x.tree.keys), to = new Set(l); x.bulk = [...[...have].filter((k) => !to.has(k)).map((k) => ['drop', k]), ...l.filter((k) => !have.has(k)).map((k) => ['add', k])]; x.rush = Math.max(24, x.bulk.length / .9); x.owe = 0; x.line = []; x.op = null; x.mine = 0; x.rest = .4; Object.assign(x, { path: [], wrote: [], got: [] }); };
    const open = () => { const x = fresh(new BTree(v.room, { end: v.order === 'end' ? .9 : 0 }), { free: 1, bulk: [], young: new Map(), rest: 1, r: dice(3), marks: 0 }); st.open(x, roam); load(x, want(v)); };
    if (mini) { const keys = shuffle(upto(60).map((k) => k), dice(9)); let i = 5; const x = fresh(tree(keys.slice(0, 5)), { marks: 0 }); st.open(x, (x, dt) => { work(x, dt); if (idle(x)) { if (i > 24) { i = 5; x.tree = tree(keys.slice(0, 5)); x.path = []; x.wrote = []; } go(x, 1.15, ['add', keys[i++]]); } }); }

    const own = /^\s*(insert|add|put|delete|remove|find|get)?\s*(\d{1,3})(?:\s*(?:to|-)\s*(\d{1,3}))?\s*$/i, depth = (x) => x.tree.levels.length;
    const scene = {
      chapters: st.chapters, follow: st.follow, tick: st.tick, get rest() { return st.rest; }, close: 'Four reads for one key in a billion, and three of them from memory. That is why almost every database has this tree.',
      facts() { const x = st.x; if (x.big) return [['Pages read', Math.floor(x.open)], ['Rows', count(x.n)]]; if (x.rows) { const r = x.rows.at(-1); return r ? [['Pages', r.T.leaves.length], ['How full', pct(r.T.full)]] : [['Pages', 0]]; } if (x.duel) return x.sides.map((s, i) => [i ? 'Disk reads, random' : 'Disk reads, rising', s.M.reads]); if (x.lazy) return [['Pages', x.pages], ['Keys', count(lerp(LAZY.sum, PAGES * FULL, x.level))]]; return [['Pages read', x.reads], ['Pages written', x.writes]]; },

      lead: 'Give the tree more keys, wider pages, or keys in another order. Somebody searches all the time.',
      knobs: [
        { kind: 'dial', id: 'keys', name: 'Keys', value: 40, list: [0, 4, 8, 12, 16, 20, 25, 30, 35, 40, 50, 60] },
        { kind: 'dial', id: 'room', name: 'Page size', value: 4, min: 3, max: 10, step: 1, show: (n) => `${n} keys` },
        { kind: 'pick', id: 'order', name: 'The keys come', value: 'mixed', options: [['mixed', 'shuffled'], ['up', 'in order'], ['end', 'in order, 90% stay']], what: '90% stay: how PostgreSQL splits the last page.' },
        { kind: 'try', name: 'Small pages', what: '60 keys, three on a page', set: { keys: 60, room: 3 } }, { kind: 'try', name: 'Wide pages', what: '60 keys, ten on a page', set: { keys: 60, room: 10 } },
        { kind: 'try', name: 'Delete nearly everything', what: 'pages join, and the tree gets lower', set: { keys: 4 } },
      ],
      own: { label: 'Your turn', value: `insert ${POOL[44]}`, go: 'Do it', run(text) { const m = own.exec(text), x = st.x; if (!m) return 'Type insert, delete or find and a number, for example: insert 42. Or a range: 10 to 40'; const a = +m[2], b = m[3] ? +m[3] : 0; if (a < 1 || a > 99 || (b && (b < a || b > 99))) return 'Please take numbers from 1 to 99, the smaller one first.'; const what = b ? 'range' : /delete|remove/i.test(m[1]) ? 'drop' : /find|get/i.test(m[1]) ? 'find' : 'add'; if (what === 'add' && x.tree.size > 71) return 'The picture is full. Delete a few keys first.'; while (x.bulk.length) { const [w, k] = x.bulk.shift(); if (w === 'add') x.tree.put(k); else x.tree.drop(k); } x.op = null; x.line = []; x.mine = 1; go(x, .9, b ? [what, a, b] : [what, a]); return ''; } },
      free(q) { v = { ...q }; open(); }, set(q) { const only = st.x?.free && q.room === v.room && q.order === v.order; v = { ...q }; if (only) load(st.x, want(v)); else open(); },
      press(id) {
        const x = st.x, q = x.tree.levels.flat().find((p) => p.id === +id); if (!q) return undefined; const act = (what, k) => () => { x.op = null; x.line = []; x.mine = 1; go(x, .9, [what, k]); }, l = q.keys;
        if (!q.leaf) return { name: q === x.tree.root ? 'The root' : 'A page with signs', what: `${l.length === 1 ? `Its sign ${l[0]} shows` : `Its ${l.length} signs show`} the way to ${q.kids.length} pages. No row lies here, only the way to it.`, acts: [[`Find ${l[0]}`, act('find', l[0])]] };
        return { name: 'A leaf', what: `${l.length} of ${x.tree.room} places are taken. ${q.next ? 'It knows the leaf to its right, for reading ranges.' : 'It is the last one: the largest keys are here.'}`, acts: l.length ? [[`Find ${l[0]}`, act('find', l[0])], [`Delete ${l.at(-1)}`, act('drop', l.at(-1))]] : [] };
      },
      tell() {
        const x = st.x, T = x.tree, d = depth(x), n = T.leaves.length, f = T.full, w = (k) => `${k} ${k === 1 ? 'page' : 'pages'}`, o = x.op, k = x.key;
        if (x.mine && o) return { text: `${{ add: `Where does **${k}** belong?`, drop: `**${k}** has to go.`, find: `Where is **${k}**?`, range: `Everything from **${k}** to **${o.to}**.` }[o.what]} ${w(x.reads)} read so far${x.writes ? `, ${x.writes} written` : ''}.` };
        if (x.mine) return { text: { new: `${k} is in. ${w(x.reads)} read, **${x.writes} written**.${x.writes > 1 ? ' A page was full and had to split.' : ''}`, known: `${k} was there already. ${w(x.reads)} read, nothing written.`, gone: `${k} is gone. ${w(x.reads)} read, ${x.writes} written.${x.writes > 1 ? ' A page had too few keys left.' : ''}`, missing: `${k} is not there. It took ${w(x.reads)} to know that.`, found: x.to ? `${x.got.length} ${x.got.length === 1 ? 'key' : 'keys'} from ${k} to ${x.to}. Down once, then along the bottom: ${w(x.reads)} read.` : `${k} is there. ${w(x.reads)} read, like for every other key.` }[x.said] || '' };
        if (!T.size) return { text: 'Nothing is in the tree yet. It is one empty page.', acts: [['Insert 20 keys', (q) => q.put('keys', 20)]] };
        if (v.order === 'up' && T.size > 8) return { text: `Every new key goes to the last page. The others stay as they are after their split: **${pct(f)} full**.`, bad: f < .56, acts: [['Leave 90% behind', (q) => q.put('order', 'end')], ['Shuffle the keys', (q) => q.put('order', 'mixed')]] };
        if (v.order === 'end' && T.size > 8) return { text: `The last page leaves its keys behind when it splits, and only the new one moves on. The pages are **${pct(f)} full**.`, acts: [['Shuffle the keys', (q) => q.put('order', 'mixed')]] };
        return { text: `Every search reads **${w(d)}**: ${T.size} keys on ${n === 1 ? 'one leaf' : `${n} leaves`}, ${pct(f)} full. ${d > 3 ? 'Wider pages would make the tree flatter.' : v.room > 7 ? `Real pages have room for about 400: three levels hold ${Math.round(EACH ** 3 / 1e6)} million.` : ''}`, bad: d > 4, acts: v.room < 8 ? [['Take wider pages', (q) => q.put('room', 10)]] : [['Take small pages', (q) => q.put('room', 3)]] };
      },
      meters() { const T = st.x.tree; return [['Pages read for a search', depth(st.x)], ['Leaves', T.leaves.length], ['How full they are', pct(T.full), T.size > 8 && T.full < .55]]; },
      spots: () => (G && st.x?.free && G.pw > 13 ? G.L.flat().map((q) => { const a = G.at.get(q); return { id: q.id, label: q.leaf ? `Leaf with ${q.keys.join(', ') || 'no keys'}` : `${q === st.x.tree.root ? 'Root' : 'Page'} with ${q.keys.length === 1 ? 'the sign' : 'the signs'} ${q.keys.slice(0, 10).join(', ')}`, x: a.x, y: a.y, w: a.w, h: a.h, round: 6 }; }) : []),

      mission: {
        name: 'Random ids', say: 'A new table needs ids. Somebody wants random ones, because they are hard to guess.', tempt: 'A B-tree is always balanced. So random ids are **as good as rising ones**: every insert reads the same two or three pages.', goal: 'Find a table where the random ids need **at least ten more reads** from the disk.',
        knobs: [{ kind: 'pick', id: 'n', name: 'Rows', value: 8, options: [[8, '8'], [16, '16'], [24, '24'], [40, '40'], [60, '60']] }, { kind: 'pick', id: 'mem', name: 'Pages that fit into memory', value: 6, options: [[6, '6'], [10, '10'], [20, '20']] }],
        check(q) { const [a, b] = result(q), w = (k) => `${k} ${k === 1 ? 'read' : 'reads'}`; if (b.reads - a.reads >= 10) return { ok: 'broken', said: `Rising ids: ${w(a.reads)} from the disk. Random ids: **${b.reads}**. Their tree has ${b.pages} pages, and only ${q.mem} of them fit into memory.` }; return { ok: 'same', said: `Rising ids: ${w(a.reads)} from the disk. Random ids: ${b.reads}. ${b.pages <= q.mem ? `All ${b.pages} pages fit into memory, so it makes no difference.` : 'That is not much of a difference yet.'}` }; },
        watch: (q) => `The same ${q.n} ids go into two trees, on one side rising and on the other in random order. Bright pages are in memory.`, hint: 'What happens when the tree has more pages than the memory has room for?',
        why: 'Rising ids always go to the last page, and that one is still in memory. A random id can need any page, and most pages lie on the disk. The tree is balanced, but it does not save you that read. UUIDs of version 7 start with the time, so they rise.', breaks: { n: 60, mem: 6 },
      },
      stand(q) { st.open(duel(q), () => {}); },
      trial(q, instant) { const gap = clamp(6.5 / q.n, .1, .32); st.play(duel(q), { secs: 1, live(x, dt) { x.wait = (x.wait ?? .4) - dt; if (x.wait > 0) return; x.wait += gap; let miss = 0; x.sides.forEach((s) => { if (s.i < s.keys.length) miss += step(s, x.t); }); x.ring(miss ? 'step' : 'add', miss ? .2 : .5, 'soft'); }, until: (x) => x.sides.every((s) => s.i >= s.keys.length) && x.wait < gap * .3 }, instant); },
      draw(p) { const x = st.x; if (!x) return; if (x.big) drawBig(p, x); else if (x.rows) drawRace(p, x); else if (x.duel) drawDuel(p, x); else if (x.lazy) drawLazy(p, x); else { const S = p.slim, M = p.mini; G = drawTree(p, '', x, { x: M ? 5 : S ? 4 : 18, y: M ? 14 : S ? 24 : 46, w: p.w - (M ? 10 : S ? 8 : 36), h: p.h - (M ? 17 : S ? 28 : 58) }, M ? 'M' : S ? 'S' : 'L'); } },
    };

    /* ---------- a tree: leaves are pages that stand, the pages above lie over their children, and a sign stands over the gap between two of them ---------- */
    const SIZE = { L: { sh: 38, gv: 36, pad: 7, rh: 38, pitch: 122, e: 36, gap: .2, cut: 5 }, S: { sh: 23, gv: 17, pad: 2.6, rh: 25, pitch: 60, e: 20, gap: .13, cut: 3 }, M: { sh: 11, gv: 9, pad: 2, rh: 11, pitch: 36, e: 9, gap: .2, cut: 1.6 }, D: { sh: 16, gv: 24, pad: 3, rh: 24, pitch: 44, e: 12, gap: .2, cut: 2.4 }, d: { sh: 8, gv: 8, pad: 1.6, rh: 11, pitch: 34, e: 8, gap: .2, cut: 1.4 } };
    const KEY = [44, 86, 128], SIGN = [104, 86, 164], NONE = [24, 36, 50];
    function plan(T, R, z) {
      const L = T.levels, D = L.length, n = L.at(-1).length, { sh, gv, pad, e: ends, gap } = SIZE[z], few = z === 'L' || z === 'S' ? clamp((4.2 - n) / 3.2) * (D < 3 ? 1 : 0) : z === 'M' ? clamp((7 - n) / 5) * 1.3 : 0, rh = Math.min(SIZE[z].rh * (1 + few * .6), (R.h - (D - 1) * (sh + gv) - pad * 2) / (T.room + (z === 'M' ? 1.35 : T.over?.leaf ? 1 : .35))), pitch = Math.min(SIZE[z].pitch * (1 + few * .55), R.w / n), pw = pitch - clamp(pitch * gap, 1.4, 22), H = T.room * rh + pad * 2, y0 = R.y + Math.max(0, R.h - (D - 1) * (sh + gv) - H - (z === 'M' ? rh * 1.2 : 0)) * .42, x0 = R.x + (R.w - pitch * n) / 2, at = new Map(), y = (d) => y0 + d * (sh + gv), e = Math.min(pw / 2, ends);
      L.at(-1).forEach((q, i) => at.set(q, { x: x0 + pitch * i + (pitch - pw) / 2, y: y(D - 1), w: pw, h: H + (q.keys.length > T.room ? rh : 0), cx: x0 + pitch * (i + .5), hi: i }));
      for (let d = D - 2; d >= 0; d--) for (const q of L[d]) { const a = at.get(q.kids[0]), b = at.get(q.kids.at(-1)); at.set(q, { x: a.cx - e, y: y(d), w: b.cx - a.cx + e * 2, h: sh, cx: (a.cx + b.cx) / 2, hi: b.hi }); }
      return { at, L, D, n, rh, pitch, pw, H, sh, pad, few, cut: SIZE[z].cut, bottom: y(D - 1) + H, sign: (q, i) => x0 + pitch * (at.get(q.kids[i]).hi + 1) };
    }
    /* x.path are the pages that were read, x.wrote the ones that were written, x.got the keys that were found */
    function drawTree(p, key, x, R, z, mem = null) {
      const T = x.tree || x.T, g = plan(T, R, z), { at, L, rh, pw, pad, cut } = g, cw = pw - pad * 2, ch = rh - cut, S = p.slim, words = z === 'L' ? cw >= 21 && ch >= 17 : z === 'S' && cw >= 17 && ch >= 15, sw = Math.min(g.pitch * .8, z === 'L' ? 46 : z === 'S' ? 30 : z === 'D' ? 20 : 12), sg = words && sw >= 18, o = x.op, seen = new Set(x.path || []), size = z === 'L' ? Math.min(20 + g.few * 9, ch * .6) : 15 + g.few * 5, bright = (q) => (mem ? mem.has(q.id) : true), now = o?.phase === 'down' ? o.path[o.i] : o?.phase === 'along' ? o.leaf : null;
      for (const l of L) for (const q of l) if (!q.leaf) { const a = at.get(q); q.kids.forEach((k) => { const b = at.get(k), on = seen.has(k) && seen.has(q); p.edge(`${key}e${k.id}`, b.cx, a.y + a.h - 2, b.cx, b.y + 2, { width: z === 'L' ? 3 : z === 'S' || z === 'D' ? 2 : 1.3, warm: on ? 1 : 0, tint: [92, 108, 126], dim: bright(k) ? 0 : .5 }); }); }
      L.at(-1).forEach((q) => { const a = at.get(q), b = q.next && at.get(q.next); if (b) p.edge(`${key}n${q.id}`, a.x + a.w - 2, a.y + g.H - rh * .45, b.x + 2, b.y + g.H - rh * .45, { width: z === 'L' ? 4 : 2, warm: x.op?.to || x.got?.length > 1 ? (seen.has(q) && seen.has(q.next) ? 1 : 0) : 0, tint: [70, 86, 104] }); });
      for (const l of L) for (const q of l) {
        const a = at.get(q), hot = now === q ? 1 : x.wrote?.includes(q) ? .85 : seen.has(q) ? .4 : mem && x.way?.has(q) ? .8 : 0, over = q.keys.length > T.room;
        p.plate(`${key}p${q.id}`, a.x, a.y, a.w, a.h, { fill: q.leaf ? [21, 33, 46] : [27, 27, 50], see: bright(q) ? .97 : .4, r: z === 'L' ? 9 : z === 'M' || z === 'd' ? 3 : 6, warm: hot, bad: over ? 1 : 0, dim: 0, stiff: 170 });
        if (q.leaf) { if (z !== 'M' && z !== 'd') p.raw((c) => { const s = p.at(`${key}p${q.id}`); if (!s) return; c.strokeStyle = 'rgba(125,137,148,.3)'; c.lineWidth = 1; c.setLineDash([3, 3]); for (let i = q.keys.length; i < T.room; i++) { c.beginPath(); c.roundRect(s.x + pad, s.y + pad + i * rh, Math.max(1, s.w - pad * 2), ch, 4); c.stroke(); } c.setLineDash([]); }); }
        else q.kids.forEach((k) => { const b = at.get(k), on = seen.has(k) && seen.has(q); p.raw((c) => { const y = (p.at(`${key}p${q.id}`)?.y ?? a.y) + a.h, r = z === 'L' ? 6 : z === 'S' ? 4 : 2.4, X = p.at(`${key}e${k.id}`)?.x1 ?? b.cx; c.fillStyle = css(on ? YELLOW : [120, 134, 148]); c.beginPath(); c.moveTo(X - r, y - r - 1); c.lineTo(X + r, y - r - 1); c.lineTo(X, y + 1); c.fill(); }); });
      }
      for (const l of L) for (const q of l) {
        const a = at.get(q), dim = 0; if (q.leaf) q.keys.forEach((k, j) => { const got = x.got?.includes(k), young = x.young && x.t - x.young.get(k) < .5; p.cell(`${key}k${k}`, a.x + pad, a.y + pad + j * rh, cw, ch, words ? k : '', { tint: mem ? (bright(q) ? [92, 158, 220] : [27, 42, 57]) : KEY, heat: got ? 1 : young ? .7 : 0, warm: o?.what === 'add' && o.key === k ? .9 : 0, dim, r: z === 'L' ? 5 : z === 'S' ? 4 : 2, size, thick: z === 'L' ? 4 : z === 'S' ? 2.5 : z === 'D' ? 2 : 1, out: [0, 34], stiff: 190 }); });
        else q.keys.forEach((k, i) => p.cell(`${key}s${k}`, g.sign(q, i) - sw / 2, a.y + (a.h - (a.h - pad * 1.4)) / 2, sw, a.h - pad * 1.4, sg ? k : '', { tint: mem ? (bright(q) ? [158, 136, 224] : [46, 42, 68]) : SIGN, dim, r: 99, size: z === 'L' ? 18 : 15, thick: 0, stiff: 170, warm: 0 }));
      }
      if (o && (o.phase === 'down' || (o.what !== 'add' && o.phase !== 'end') || o.what === 'range')) {      // the key on its way
        const q = now || (o.what === 'range' ? o.leaf : null), a = q && at.get(q), kid = o.phase === 'down' && o.path[o.i + 1], b = kid && at.get(kid), h = (z === 'L' ? 32 : z === 'S' ? 21 : 8) * (1 + g.few * .45), w = o.to ? (z === 'L' ? 92 : 68) : Math.max(cw, z === 'L' ? 44 : z === 'S' ? 28 : 12);
        if (a) { const X = b && o.u > LEVEL * .42 ? b.cx : a.cx, Y = q.leaf ? a.y - h - (z === 'L' ? 5 : 2) : a.y - h * .72, name = o.to ? `${o.key} to ${o.to}` : o.key, k = o.what === 'add' ? `${key}k${o.key}` : `${key}ask`; if (!(o.what === 'add' && T.has(o.key))) p.cell(k, clamp(X - w / 2, 2, p.w - w - 2), Math.max(1, Y), w, h, z === 'M' ? '' : name, { warm: 1, size: z === 'L' ? 20 + g.few * 9 : 15 + g.few * 5, weight: 750, r: 6, thick: z === 'L' ? 4 : 2, stiff: 230, from: { x: a.cx - w / 2, y: a.y - h * 2 } }); }
      }
      if (x.marks && z !== 'M' && x.wrote.length > 1 && !(o && o.phase === 'down')) x.wrote.forEach((q, i) => { const a = at.get(q); if (a) p.disc(`${key}w${i}`, a.x + a.w - (z === 'L' ? 3 : 1), a.y + (z === 'L' ? 1 : 0), z === 'L' ? 13 : 9.5, i + 1, { warm: 1, size: z === 'L' ? 16 : 14, weight: 800, thick: 2, stiff: 260 }); });
      if (z === 'L' || z === 'S') { const s = small(p), a = at.get(T.root); if (g.D > 1 && a.x + a.w + 50 < p.w) p.word(`${key}root`, a.x + a.w + (S ? 9 : 16), a.y + a.h / 2 + s * .36, 'root', { size: s }); if (g.D > 1 && !S && g.at.get(L.at(-1)[0]).x > 62) p.word(`${key}leaves`, g.at.get(L.at(-1)[0]).x - 14, g.bottom - g.H / 2, 'leaves', { size: s, align: 'right' }); }
      return g;
    }

    /* ---------- pages of real size: 11 columns of 37 keys, and from one key the light falls on the next page ---------- */
    const COLS = 11, LINES = EACH / COLS;
    function drawBig(p, x) {
      const { w, h, slim: S } = p, s = small(p), L = levels(x.n, EACH), at = slots(ROW, 4), top = S ? 49 : 106, foot = S ? 40 : 58, pw = S ? 52 : Math.min(132, w * .15), ph = h - top - foot, side = S ? 10 : 36, gap = (w - side * 2 - pw * 4) / 3, X = (i) => side + i * (pw + gap), cell = (i, k) => [X(i) + (k % COLS) * pw / COLS, top + Math.floor(k / COLS) * ph / LINES], cw = pw / COLS, ch = ph / LINES, near = ease(x.near), kids = [Math.round(lerp(L[1], EACH, near)), EACH, EACH, EACH], zw = S ? 138 : 290, zy = S ? 26 : 50, zh = h - zy - (S ? 30 : 62), solo = [w / 2 + (S ? 18 : 54), zy, zw, zh];
      if (x.goal < 2) {      // the page of the first chapter next to it
        const sx = w / 2 - zw - (S ? 18 : 54), rh = zh / 4, my = h - (S ? 8 : 20), o = { size: S ? 15 : 21, weight: 700, align: 'center', color: PAPER };
        p.plate('four', sx - 5, zy - 5, zw + 10, zh + 10, { fill: [21, 33, 46], see: .97, r: 9 }); FIRST.slice().sort((a, b) => a - b).forEach((k, i) => p.cell('f' + k, sx + 3, zy + i * rh + 3, zw - 6, rh - (S ? 7 : 10), k, { tint: KEY, size: S ? 21 : 32, r: 6 })); p.word('mine', sx + zw / 2, my, S ? 'so far: 4 keys' : 'the page so far: 4 keys', o); if (x.open > .6) p.word('real', solo[0] + zw / 2, my, S ? `real: ${EACH} keys` : `a real one: ${EACH} keys`, { ...o, color: YELLOW });
      } else p.word('n', S ? 5 : side, S ? 14 : 28, `${count(x.n)} keys`, { size: S ? 15 : 21, weight: 700, color: x.more ? YELLOW : PAPER }); if (x.goal > 1) p.word('find', w - (S ? 5 : side), S ? 14 : 28, S ? `find ${count(ROW)}` : `looking for key ${count(ROW)}`, { size: S ? 14 : 18, align: 'right', color: PAPER });
      if (x.mem) { const y = S ? 22 : 42, H = h - y - 2, m = X(2) + pw + gap * .5; p.plate('mem', S ? 1 : 10, y, m - (S ? 1 : 10) - (S ? 4 : 10), H, { fill: [22, 52, 84], see: .55, r: 10 }); p.plate('disk', m + (S ? 4 : 10), y, w - m - (S ? 5 : 20), H, { fill: [14, 20, 28], see: .8, r: 10 }); p.word('mem1', S ? 8 : 26, y + (S ? 16 : 24), S ? `memory: ${bytes(above(BILLION))}` : `in memory: ${bytes(above(BILLION))}`, { size: S ? 14 : 17, weight: 700, color: BLUE }); p.word('disk1', w - (S ? 8 : 26), y + (S ? 16 : 24), S ? `disk: ${bytes(L.at(-1) * PAGE)}` : `on the disk: ${bytes(levels(BILLION, EACH).at(-1) * PAGE)}`, { size: S ? 14 : 17, weight: 700, align: 'right', color: PAPER }); }
      for (let i = 0; i < 4; i++) {
        const u = ease(clamp(x.open - i)); if (u <= 0) continue; const lit = at[i], show = clamp((x.open - i) * 3 - 2);
        p.raw((c) => {
          const full = i ? [X(i), top, pw, ph] : [X(0), top, pw, ph].map((v, k) => lerp(v, solo[k], near)); let r = full; if (!i && u < 1) r = [full[0] + full[2] * (1 - u) / 2, full[1] + full[3] * (1 - u) / 2, full[2] * u, full[3] * u]; if (i) { const [a, b] = cell(i - 1, at[i - 1]), z = [a, b, cw, ch]; r = full.map((v, k) => lerp(z[k], v, u)); const f = c.createLinearGradient(a, 0, r[0], 0); f.addColorStop(0, css(YELLOW, .5)); f.addColorStop(1, css(YELLOW, .07)); c.fillStyle = f; c.beginPath(); c.moveTo(a + cw, b); c.lineTo(r[0], r[1]); c.lineTo(r[0], r[1] + r[3]); c.lineTo(a + cw, b + ch); c.fill(); }
          const [a, b, W, H] = r, qw = W / COLS, qh = H / LINES, gx = Math.min(1.6, qw * .22), gy = Math.min(1.8, qh * .3), leaf = i === 3; c.fillStyle = 'rgba(12,20,29,.97)'; c.strokeStyle = css(show > .5 ? YELLOW : GREY, .75); c.lineWidth = 1.4; c.beginPath(); c.roundRect(a - 5, b - 5, W + 10, H + 10, 7); c.fill(); c.stroke();
          const on = Math.min(kids[i], EACH), tone = leaf ? [70, 128, 190] : blend([120, 102, 186], [70, 128, 190], i ? 0 : near); for (let k = 0; k < EACH; k++) { c.fillStyle = k < on ? css(tone, .72 + .2 * Math.sin(k * 7.7 + p.t * 1.3)) : 'rgba(52,66,82,.42)'; c.fillRect(a + (k % COLS) * qw + gx / 2, b + Math.floor(k / COLS) * qh + gy / 2, qw - gx, qh - gy); }
          if (show > 0 && x.goal > 1 && !x.near) { const lx = a + (lit % COLS) * qw, ly = b + Math.floor(lit / COLS) * qh; c.fillStyle = css(YELLOW, show); c.fillRect(lx - 1.5, ly - 1.5, qw + 3, qh + 3); }
        });
        if (show > 0 && x.goal > 1 && !x.near) { const [a, b] = cell(i, lit); p.light(a + cw / 2, b + ch / 2, S ? 13 : 24, YELLOW, .8 * show); }
        if (u > .75 && !x.near) {
          const mid = S && !i ? 43 : X(i) + pw / 2, left = EACH ** (3 - i); if (!S) p.word('t' + i, mid, top - 14, i ? `1 of ${count(L[i] ?? 0)} pages` : 'the root', { size: s, align: 'center', color: PAPER, weight: 600 });
          p.word('l' + i, mid, h - foot + (S ? 21 : 26), count(left), { size: S ? 14 : 20, weight: 750, align: 'center', color: i === 3 ? BLUE : PAPER }); p.word('m' + i, mid, h - foot + (S ? 36 : 45), left === 1 ? 'row' : 'rows left', { size: S ? 14 : 15, align: 'center' });
        }
      }
    }

    /* ---------- a page as a glass: how full is it? ---------- */
    const glass = (p, k, x, y, w, h, u, o = {}) => { p.bar(k + 'g', x, y, w, h, { color: [30, 44, 60], r: Math.min(4, w * .25), stiff: 260 }); const f = Math.max(1, h * u); p.bar(k + 'f', x, y + h - f, w, f, { color: o.color || KEY.map((v) => v * 1.45), r: Math.min(4, w * .25), warm: o.warm || 0, bad: o.bad || 0, stiff: 260 }); };
    function drawRace(p, x) {
      const { w, h, slim: S } = p, n = x.rows.length, s = small(p), head = S ? 20 : 0, left = S ? 5 : 200, W = w - left - (S ? 5 : 22), RH = (h - (S ? 4 : 24)) / Math.max(1, n), gh = Math.min(S ? 120 : 230, RH - head - (S ? 8 : 26)), most = Math.max(...DONE.map((r) => r.T.leaves.length)), pitch = W / most;
      x.rows.forEach((r, i) => {
        const L = r.T.leaves, y = (S ? 2 : 12) + RH * i + head + (RH - head - gh) / 2, name = NAMES[r.kind], hits = new Set(x.mark ? r.hit : r.i < N ? r.hit.slice(-3) : []), f = pct(r.T.full), low = r.T.full < .56 && r.i >= N;
        if (S) { p.word('n' + i, 5, y - 6, name, { size: s, weight: 650, color: PAPER }); p.word('f' + i, w - 5, y - 6, `${L.length} pages, ${f} full`, { size: s, align: 'right', color: low ? CORAL : PAPER, weight: 650 }); }
        else { p.word('n' + i, 20, y + gh / 2 - 26, name, { size: 16.5, weight: 650, color: PAPER, max: 170 }); p.word('f' + i, 20, y + gh / 2 + 10, `${f} full`, { size: 27, weight: 780, color: low ? CORAL : r.i >= N ? BLUE : PAPER }); p.word('l' + i, 20, y + gh / 2 + 33, `${L.length} pages`, { size: 15 }); }
        L.forEach((q, j) => glass(p, `r${r.kind}:${q.id}`, left + j * pitch, y, pitch * .78, gh, q.keys.length / TEN, { warm: hits.has(q.id) ? 1 : 0 }));
      });
    }
    function drawLazy(p, x) {
      const { w, h, slim: S } = p, side = S ? 5 : 22, pitch = (w - side * 2) / PAGES, y = S ? 48 : 104, H = h - y - (S ? 8 : 26), tight = x.pages < PAGES, keys = (i) => (tight ? Math.min(FULL, LAZY.sum - i * FULL) : lerp(LAZY.left[i], FULL, ease(x.level))), all = tight ? LAZY.sum : LAZY.left.reduce((a, _, i) => a + keys(i), 0);
      p.word('a', side, S ? 20 : 48, `${x.pages} pages`, { size: S ? 21 : 38, weight: 780, color: tight ? BLUE : PAPER }); p.word('b', w - side, S ? 20 : 48, `${count(all)} keys`, { size: S ? 21 : 38, weight: 780, align: 'right', color: PAPER }); p.word('c', side, S ? 38 : 78, `${pct(all / (x.pages * EACH))} full`, { size: S ? 14 : 18, color: all / (x.pages * EACH) < .5 ? CORAL : SUB, weight: 600 }); p.word('d', w - side, S ? 38 : 78, tight ? 'a new index' : x.fall ? '90% of the rows are deleted' : 'an index in PostgreSQL', { size: S ? 14 : 18, align: 'right' });
      for (let i = 0; i < x.pages; i++) { const X = side + i * pitch + pitch * .09, W = pitch * .82; glass(p, 'z' + i, X, y, W, H, keys(i) / EACH, { bad: !tight && x.level < .3 ? .75 : 0 }); if (!S && (x.level <= 0 || x.level >= 1)) p.word('k' + i, X + W / 2, y + H - H * keys(i) / EACH - 8, Math.round(keys(i)), { size: 14, align: 'center', color: PAPER, weight: 600 }); }
      if (tight) p.raw((c) => { c.setLineDash([4, 5]); c.strokeStyle = 'rgba(125,137,148,.35)'; c.lineWidth = 1.2; for (let i = x.pages; i < PAGES; i++) { c.beginPath(); c.roundRect(side + i * pitch + pitch * .09, y, pitch * .82, H, 4); c.stroke(); } });
    }

    /* ---------- the mission: two trees, and the pages that are in memory are bright ---------- */
    function drawDuel(p, x) {
      const { w, h, slim: S } = p, s = small(p);
      x.sides.forEach((q, i) => {
        const R = S ? { x: 4, y: 2 + i * (h - 20) / 2, w: w - 8, h: (h - 20) / 2 - 5 } : { x: 14 + i * (w / 2 - 4), y: 12, w: w / 2 - 24, h: h - 52 }, bad = q.M.reads >= 10, name = i ? 'Random ids' : 'Rising ids', reads = q.M.reads === 1 ? 'read from the disk' : 'reads from the disk';
        p.plate('d' + i, R.x, R.y, R.w, R.h, { see: .45, r: 11 }); if (S) { p.word('t' + i, R.x + 8, R.y + 17, name, { size: 14, weight: 650, color: PAPER }); p.word('r' + i, R.x + R.w - 8, R.y + 17, `${q.M.reads} ${reads}`, { size: 14, weight: 700, align: 'right', color: bad ? CORAL : BLUE }); } else { p.word('t' + i, R.x + 18, R.y + 31, name, { size: 18, weight: 700, color: PAPER }); p.num('r' + i, R.x + 18, R.y + 70, q.M.reads, { size: 32, weight: 780, color: bad ? CORAL : BLUE, stiff: 900 }); p.word('q' + i, R.x + 26 + p.text(String(q.M.reads), 32, 780), R.y + 69, reads, { size: 16 }); p.word('g' + i, R.x + R.w - 18, R.y + 31, `${q.i} of ${q.keys.length} rows`, { size: 15, align: 'right' }); }
        const box = S ? { x: R.x + 5, y: R.y + 24, w: R.w - 10, h: R.h - 28 } : { x: R.x + 12, y: R.y + 92, w: R.w - 24, h: R.h - 104 }, g = drawTree(p, 't' + i, q, box, S ? 'd' : 'D', q.M);
        for (const [id, t] of q.hot) { const age = (x.t - t) / .5, page = g.L.flat().find((l) => l.id === id), a = page && g.at.get(page); if (!a || age > 1 || age < 0) continue; const to = [a.cx, a.y + a.h / 2]; p.comet((u) => [lerp(R.x + R.w / 2, to[0], u), lerp(R.y + R.h, to[1], u)], ease(age), BLUE, { r: S ? 8 : 13, tail: .4 }); }
      });
      const a = legend(p, 'lg', S ? 8 : 24, h - (S ? 4 : 13), [[`in memory, at most ${x.mem} pages`, [64, 122, 178]], ['on the disk', [34, 50, 68]]]); if (!S && a < w * .6) p.word('lg2', w - 24, h - 13, 'four keys on a page', { size: s, align: 'right' });
    }
    return scene;
  },
};
