/* Write amplification: how many bytes reach the disk for one byte of yours. One little square is 100 bytes, everywhere in the picture, and the
   heap on the right counts them. The numbers come out of run/sims/bytes.js: a page that is saved whole, an LSM tree of 400 files, a small flash disk. */
import { createStory, proves, unit, badge, air, small } from '../kit.js';
import { clamp, ease, lerp, css, blend, count, YELLOW, BLUE, CORAL, PAPER, SUB, GREY } from '../pen.js';
import { Tree, measure, pages, Flash } from '../sims/bytes.js';

const ROW = 100, PIECES = 8192 / ROW, N = Math.ceil(PIECES), COLS = 14, LEVEL = { data: 400, step: 10 }, LAZY = { ...LEVEL, style: 'pile' }, SPARE = .25;
const LV = [[34, 142, 130], [122, 96, 200], [62, 122, 194], [96, 110, 128], [112, 128, 146], [128, 142, 160], [140, 154, 172], [150, 164, 182], [160, 172, 190]];
const HUE = { log: [146, 158, 170], page: [62, 130, 200], copy: [140, 108, 214], flush: LV[0], l1: LV[1], l2: LV[2], l3: LV[3], l4: LV[4], l5: LV[5], l6: LV[6], l7: LV[7], l8: LV[8], disk: [150, 118, 214] }, KEYS = Object.keys(HUE);
const short2 = (n) => n.toFixed(1), short = (n) => (n >= 9.95 ? String(Math.round(n)) : n.toFixed(1)), add = (l) => l.reduce((a, b) => a + b, 0), bytes = (n) => `${count(n * ROW)} bytes`;
/* the parts of a tree by name: how often a byte is written to the log, out of memory, into level 1, 2, … */
const parts = (m) => Object.fromEntries(m.parts.map((n, i) => [i ? (i > 1 ? 'l' + (i - 1) : 'flush') : 'log', n]));
let kept = {}; const once = (k, f) => (k in kept ? kept[k] : (kept[k] = f())), deep = () => measure(LEVEL), lazy = () => measure(LAZY), flashes = () => once('flash', () => new Flash({ spare: SPARE }).fill().run(1000).reset().run(4000).total);
const spread = () => pages({ data: 25e9 }), one = () => pages({ data: 8192, changes: 1 }).page, base = () => 1 + PIECES;                               // the log and the page, for a row that is alone in its page

/* ---------- what takes time ---------- */
const fresh = (kind, o = {}) => ({ kind, of: 0, bill: {}, view: {}, fit: N + 1, ...o });
const settle = (x, dt) => { for (const k of KEYS) { const to = x.bill[k] || 0, v = x.view[k] || 0; if (to !== v) x.view[k] = Math.abs(to - v) < .004 ? to : v + (to - v) * (1 - Math.exp(-dt * (x.slowly || 8))); } };
const row = (x, sheet, i) => { x.send('me', 'log', '', { secs: .6, then: (x) => { x.logs++; x.bill.log = (x.bill.log || 0) + 1; } }); x.send('me', `s${sheet}.${i}`, x.many || x.crowd ? '' : '100 bytes', { secs: .85, then: (x) => { x.of++; x.hit[sheet].push(i); x.lit = 1; x.ring('add'); } }); };
const save = (x, to = 'disk') => { x.fly = { to, u: 0, n: 0 }; };
/* a piece of a page falls: the lowest row first */
const fallen = (u, i, sheet = 0, many = 0) => clamp((u * (many ? 2.2 : 1.7) - (.5 - Math.floor(i / COLS) * .09 + ((i * 37) % 11) * .012) - (many ? (sheet % 5) * .1 + Math.floor(sheet / 5) * .05 : 0)) / .62);
function page(x, dt) {
  x.lit = Math.max(0, (x.lit || 0) - dt * 1.6); const f = x.fly; if (f) { const all = x.hit.length * N; f.u += dt / (x.many ? 2 : 1.5); let n = 0; for (let s = 0; s < x.hit.length; s++) for (let i = 0; i < N; i++) if (fallen(f.u, i, s, x.many) >= 1) n++; const k = f.to === 'log' ? 'copy' : 'page'; if (n !== f.n && Math.floor(n / all * 5) !== Math.floor(f.n / all * 5)) x.ring('step', n / all, 'soft'); x.bill[k] = (f.from ??= x.bill[k] || 0) + PIECES * x.hit.length * n / all; f.n = n; if (f.u >= 1) { x[f.to === 'log' ? 'copied' : 'saved'] = 1; x.fly = null; x.ring('hit'); } }
  settle(x, dt); if (x.auto) x.auto(x, dt);
}
/* the tree: x.plan is what is about to happen, for a moment, so that one can see it before it does */
function act(x) {
  const q = x.tree.act(x.plan), m = x.mine; x.plan = null; for (const f of q.wrote) f.at = x.t; x.files += q.wrote.length; x.last = q;
  if (m) { const has = (l) => l.some((f) => f.k.includes(m.k)); if (m.at === q.from && has(q.up)) { m.at = q.to; m.n++; } else if (m.at === q.to && has(q.near)) m.n++; } if (x.cost) x.cost(x, q); if ((x.hush = (x.hush || 0) - 1) <= 0) { x.ring(q.kind === 'flush' ? 'add' : 'step', .8 - q.to * .2, 'soft'); x.hush = x.run > 0 ? 5 : 0; }
}
const go = (x, wait = .9) => { x.plan = x.tree.plan(); x.wait = wait; };
function tree(x, dt) { settle(x, dt); if (x.full > 0) x.full = Math.max(0, x.full - dt * 2.5); if (x.plan) { if ((x.wait -= dt) <= 0) act(x); return; } if (x.run > 0) { x.run -= dt; x.due = (x.due || 0) + dt * x.fast; while (x.due >= 1) { x.due--; if (x.goal?.(x.tree)) { x.run = 0; break; } x.plan = x.tree.plan(); act(x); } } }
const calm = (x) => !x.plan && !(x.run > 0);
/* flash: one page after the other, and in between the disk makes room for itself */
function flash(x, dt) {
  settle(x, dt); for (const h of x.hops) h.t += dt; if (x.hops.length) x.hops = x.hops.filter((h) => h.t < h.secs); if (x.gone > 0) x.gone = Math.max(0, x.gone - dt * 1.6); if (!(x.left > 0 || x.tidy) || (x.wait -= dt) > 0) return; const f = x.f, near = x.pace > .1; x.wait += x.pace; if (x.wait < 0) x.wait = 0;
  if (f.need) { f.pick(); x.wait = near ? 1 : 0; x.save = f.job.save.length; return; }
  if (f.job) { const i = f.job.b.i, h = f.clean(); if (h) hop(x, h, 'move'); else { x.gone = 1; x.which = i; x.tidy = 0; x.ring('off'); } return; }
  const l = Math.floor(f.r() * f.user), h = f.put(l); f.you++; x.left--; hop(x, h, 'new');
}
const hop = (x, h, kind) => { x.hops.push({ kind, a: h.old && { b: h.old.b.i, i: h.old.i }, b: { b: h.now.b.i, i: h.now.i }, t: 0, secs: x.pace > .1 ? .55 : .22 }); if (x.pace > .1 || x.hops.length % 7 === 0) x.ring(kind === 'new' ? 'add' : 'step', .5, 'soft'); };

/* ---------- the story ---------- */
const TEN = [3, 12, 18, 29, 33, 41, 52, 60, 67, 77], first = () => fresh('page', { hit: [[]], logs: 0, saved: 0, copied: 0, fit: 830 }), born = () => { const t = new Tree({ ...LEVEL, zero: 3, seed: 142 }); t.at[0] = 2000; return t; };
/* a key that goes down with the first two merges, to follow one row */
const mine = () => once('mine', () => { const t = born(), f = t.next().wrote[0]; t.next(); const q = t.plan().up[0]; return f.k.find((k) => q.k.includes(k)) ?? f.k[0]; }), falls = () => once('falls', () => { const t = born(); t.next(); t.next(); return t.next().wrote.length; });
const piled = () => { const t = new Tree(LAZY); while (!(t.levels[0].length === 7 && !t.zero.length && t.levels[1].length > 3 && t.levels[1].length < 7)) t.next(); return t; }, full = (t) => t.plan().n === 0;
const worn = () => { const f = new Flash({ spare: SPARE }).fill().run(900); while (!(f.free.length === 1 && f.open.p.length === 12)) f.write(); return f.reset(); }, job = () => once('job', () => { const f = worn(); while (!f.need) { f.put(Math.floor(f.r() * f.user)); f.you++; } return f.pick().save.length; });
const both = () => base() * flashes(), near = (v, l) => l.reduce((b, n, i) => (Math.abs(n - v) < Math.abs(l[b] - v) ? i : b), 0);
const CHAPTERS = [
  { name: 'One row, one page', hook: 'You change 100 bytes. How much does a B-tree write to the disk for that?', live: page, start: first, steps: [
    { t: 'One small change', s: 'You change one row. 100 bytes go to the log, and one small piece of a page in memory is new.', do: [[.3, (x) => row(x, 0, 33)]], secs: 1.8, is: (x) => x.of === 1 && x.bill.log === 1 && x.hit[0].length === 1 },
    { t: 'The page is saved', key: 1, s: `8,192 bytes. The disk gets the whole page, ${Math.round(PIECES)} times as much as you changed.`, do: [[.3, (x) => save(x)]], secs: 2.4, is: (x) => Math.round(x.bill.page * ROW) === 8192 && Math.round(one()) === 82,
      ask: { q: 'The page has 8 KB, and 100 bytes in it are new. How many bytes go to disk when it is saved?', get options() { return [{ t: '100 bytes', no: 'a page is always written as a whole' }, '8,192 bytes', { t: '4,096 bytes', no: 'the page has 8 KB, and all of it goes' }]; }, right: () => [100, 8192, 4096].indexOf(Math.round(one() * ROW)) } },
    { t: 'And once more', key: 1, bad: 1, s: () => `PostgreSQL puts the whole page into its log too, at the first change after a checkpoint. Now it is ${short(1 + 2 * one())} times.`, do: [[.3, (x) => save(x, 'log')]], secs: 2.4, is: (x) => Math.round(add(Object.values(x.bill))) === 165 },
    { t: 'Ten rows, one page', s: () => `If ten of your rows are in that page, it is still saved once. Each row costs ${short((TEN.length + one()) / TEN.length)} times now, not ${short(base())}.`, do: [[.05, (x) => { Object.assign(x, first(), { view: x.view, crowd: 1 }); }], ...TEN.map((i, k) => [.25 + k * .1, (x) => row(x, 0, i)]), [2.3, (x) => save(x)]], secs: 4.2, is: (x) => x.of === 10 && Math.abs(add(Object.values(x.bill)) / 10 - 9.2) < .05 },
    { t: 'Ten rows, ten pages', key: 1, s: `But rows lie all over the data. 100,000 changes in 25 GB touch ${count(Math.floor(spread().pages / 1000) * 1000)} pages: hardly any two share one.`, do: [[.05, (x) => { Object.assign(x, first(), { view: x.view, hit: TEN.map(() => []), many: 1 }); }], ...TEN.map((i, k) => [.25 + k * .1, (x) => row(x, k, i)]), [2.3, (x) => save(x)]], secs: 4.8, is: (x) => x.of === 10 && Math.round(add(Object.values(x.bill)) / 10) === 83 && spread().share < 1.02 },
  ] },
  { name: 'Written now, and again later', hook: 'A leveled LSM tree never changes a page. It writes new files. Is that cheaper?', live: tree, start: () => fresh('tree', { tree: born(), fit: 20, files: 0, cool: 1.5, full: .8 }), steps: [
    { t: 'Twice so far', s: 'A new row goes to the log and into memory. When memory is full, all of it goes to disk as one file.', do: [[.2, (x) => { x.send('me', 'log', '', { secs: .6, then: (x) => { x.bill.log = 1; x.of = 1; } }); x.send('me', 'mem', 'your row', { secs: .8, tint: YELLOW, then: (x) => { x.full = 0; x.fill = 1; } }); }], [1.6, (x) => { x.fill = 0; go(x, 0); }], [1.7, (x) => { x.mine = { k: mine(), at: 0, n: 2 }; x.bill.flush = 1; }]], secs: 2.8, is: (x) => x.tree.zero.length === 4 && x.tree.zero.at(-1).k.includes(mine()) && x.files === 1 },
    { t: 'Level 1 is written again', s: 'Four new files go down. Their keys lie all over level 1, so its four files are written again too.', do: [[.2, (x) => { x.cost = (x, q) => { x.bill['l' + q.to] = q.cost / q.up.length; }; go(x, 1.3); }]], until: calm, secs: 2.4, is: (x) => x.last.up.length === 4 && x.last.near.length === 4 && x.last.to === 1 },
    { t: 'One file goes down', key: 1, s: (x) => `${falls()} files. It is merged with every file that has keys in its range, although nothing in those has changed.`, do: [[.2, (x) => go(x, 1.6)]], until: calm, secs: 2.8, is: (x) => x.last.up.length === 1 && x.last.wrote.length === falls() && x.mine.at === 2,
      ask: { q: 'One file goes down to level 2, where 40 files lie. How many files are written for it?', get options() { return [{ t: 'One', no: 'it has to be merged with those that share its keys' }, { t: String(falls()) }, { t: 'All of level 2', no: 'only those with keys in the same range' }]; }, right: () => { const n = falls(); return n < 2 ? 0 : n < 30 ? 1 : 2; } } },
    { t: 'A long time later', key: 1, s: () => `So it goes on, level after level. In the long run, the disk writes **${short(deep().total)} bytes** for each byte of yours.`, do: [[.2, (x) => { x.cost = null; x.cool = .55; x.fast = 17; x.run = 6; x.fill = .6; }], [2, (x) => { x.slowly = 1.6; x.bill = parts(deep()); }]], secs: 7, until: calm, is: (x) => Math.abs(deep().total - 15) < .6 && deep().parts.slice(2).reduce((a, b) => a + b) > 10 },
  ] },
  { name: 'Leave the old files alone', hook: 'A tiered tree never touches the level below. Then every byte is written less often.', live: tree, start: () => fresh('tree', { tree: piled(), fit: 20, files: 0, cool: .9, of: 1, bill: { log: 1, flush: 1 }, view: { log: 1, flush: 1 }, full: 0, fill: .5 }), steps: [
    { t: 'Side by side', s: 'This tree is **tiered**. New files lie down next to the old ones, and what is there is not written again.', do: [[.2, (x) => { x.goal = full; x.fast = 4.6; x.run = 9; }], [1.4, (x) => { x.bill.l1 = 1; }]], until: calm, is: (x) => x.tree.levels[0].length === 10 && full(x.tree) },
    { t: 'Ten become one', key: 1, s: 'Only when there are ten of them, they are merged and go down as one. What lies there stays as it is.', do: [[.2, (x) => { x.goal = null; go(x, 1.7); }], [2.2, (x) => { x.bill.l2 = 1; }]], until: calm, secs: 3, is: (x) => x.last.up.length === 40 && x.last.near.length === 0 && !x.tree.levels[0].length },
    { t: 'The bill', key: 1, s: () => `About ${Math.round(lazy().total)}. Most bytes are written only once on each level, not again and again.`, do: [[.2, (x) => { x.cool = .55; x.fast = 17; x.run = 5.5; x.than = [deep().total, 'leveled']; }], [1.6, (x) => { x.slowly = 1.6; x.bill = parts(lazy()); }]], until: calm, secs: 6.2, is: () => Math.abs(lazy().total - 5) < .4,
      ask: { q: () => `The leveled tree writes ${short(deep().total)} bytes for each byte of yours. How many does the tiered one write?`, get options() { return [{ t: 'About as many', no: 'it leaves the level below alone' }, { t: `About ${Math.round(lazy().total)}` }, { t: 'About 2', no: 'merges still happen, once for each level' }]; }, right: () => near(lazy().total, [deep().total, lazy().total, 2]) } },
    { t: 'The price', key: 1, bad: 1, s: () => `On average a read may have to look into ${Math.round(lazy().runs)} runs, not ${Math.round(deep().runs)}. And old versions fill the disk: ${lazy().room.toFixed(1)} times the data, not ${deep().room.toFixed(1)}.`, do: [[.3, (x) => { x.probe = 0.001; }]], live: (x, dt) => { tree(x, dt); if (x.probe) x.probe = Math.min(1, x.probe + dt / 2.2); }, secs: 3.2, is: () => lazy().runs > deep().runs * 1.8 && lazy().room > deep().room * 1.2 },
  ] },
  { name: 'The disk does it too', hook: 'Below the database there is a flash disk. It copies pages that nobody has touched.', live: flash, start: () => fresh('flash', { f: worn(), hops: [], left: 0, wait: 0, pace: .5, of: 0, fit: 250, unit: 'page' }), steps: [
    { t: 'Never the same place twice', s: 'A flash disk cannot overwrite a page. The new version goes to a free place, and the old one is garbage.', do: [[.3, (x) => { x.left = 4; x.of = 1; x.bill.page = 1; }]], until: (x) => !x.left && !x.hops.length, is: (x) => x.f.you === 4 && x.f.need },
    { t: 'Only whole blocks', key: 1, s: () => `${job()} pages. Only a whole block can be erased, so everything that is still needed in it has to move first.`, do: [[.2, (x) => { x.pace = .2; x.tidy = 1; }]], until: (x) => !x.tidy && !x.hops.length, is: (x) => x.f.moved === job() && x.f.erased === 1,
      ask: { q: 'The disk needs room and takes the block with the most garbage. How many of its 16 pages must be copied first?', get options() { return [{ t: 'None, it is all garbage', no: 'the garbage is spread over all blocks' }, { t: String(job()) }, { t: 'All 16', no: 'the old versions can go' }]; }, right: () => { const n = job(); return n === 0 ? 0 : n < 16 ? 1 : 2; } } },
    { t: 'It never stops', s: () => `With a quarter of spare room, this disk writes ${short(flashes())} pages for each page that it gets.`, do: [[.2, (x) => { x.pace = .028; x.left = 58; x.wait = 0; }], [1.4, (x) => { x.slowly = 2.5; x.bill.disk = flashes() - 1; }]], until: (x) => !x.left && !x.hops.length, is: () => Math.abs(flashes() - 2.8) < .25 },
    { t: 'Both together', key: 1, bad: 1, s: () => `${short(both())} times. The two are multiplied: for your 100 bytes, the flash has written ${short(both() / 10)} KB.`, do: [[.3, (x) => { x.unit = ''; x.bill = { log: 1, page: base() - 1 }; x.slowly = 5; }], [1.5, (x) => { x.bill.disk = both() - base(); x.slowly = 2.4; x.left = 34; x.wait = 0; x.ring('no'); }]], until: (x) => !x.left && !x.hops.length, secs: 4.5, is: () => both() > 220 && both() < 250,
      ask: { q: () => `The database writes ${short(base())} times what you send, the flash ${short(flashes())} times what it gets. And together?`, get options() { return [{ t: () => `${short(base() + flashes())} times`, no: 'the flash copies all that the database writes' }, { t: () => `${short(both())} times` }, { t: () => `${short(base())} times`, no: 'the flash adds its own copies' }].map((o) => ({ ...o, t: o.t() })); }, right: () => near(both(), [base() + flashes(), both(), base()]) } },
  ] },
];
export const story = proves(CHAPTERS);

/* ---------- break it: the same rows into three disks. Which one is worn out first? ---------- */
const RATE = 1e6, LIFE = 600e12, FILES = { 1: 16, 5: 80, 25: 400, 100: 1600 }, WHO = [['b', 'B-tree'], ['l', 'Leveled LSM', 'Leveled'], ['t', 'Tiered LSM', 'Tiered']];
export function bills(v) { const b = pages({ data: v.data * 1e9, row: v.row }).page, o = { data: FILES[v.data], step: v.step }; return { b: { log: 1, page: b, ...(v.safe ? { copy: b } : {}) }, l: parts(measure(o)), t: parts(measure({ ...o, style: 'pile' })) }; }
const total = (q) => add(Object.values(q)), days = (n) => LIFE / (RATE * n * 86400), time = (d) => (d < 100 ? `${Math.round(d)} days` : d < 700 ? `${Math.round(d / 30.4)} months` : `${(d / 365).toFixed(1)} years`);
const race = (v) => { const b = bills(v), end = Math.min(...WHO.map(([k]) => days(total(b[k])))); return { kind: 'race', v, b, day: 0, over: 0, speed: end / 9, end, wide: Object.fromEntries(WHO.map(([k]) => [k, {}])) }; };
function wear(x, dt) { if (x.day < x.end * 1.55) x.day += dt * x.speed; else if ((x.over += dt) > 2) { x.day = 0; x.over = 0; } if (x.day >= x.end && !x.rang) { x.rang = 1; x.ring('off'); } if (x.day < x.end) x.rang = 0; for (const [k] of WHO) for (const q of KEYS) { const to = x.b[k][q] || 0, v = x.wide[k][q] || 0; if (to !== v) x.wide[k][q] = Math.abs(to - v) < .002 ? to : v + (to - v) * (1 - Math.exp(-dt * 7)); } }

/* ---------- the scene ---------- */
export default {
  id: 'write-amplification', rule: 'Count what the disk writes, not what you send. One small change can become a hundred.', made: 'Simulated: one page of 8 KB, a tree of 400 files, a small flash disk',
  create({ ring, mini }) {
    const st = createStory(CHAPTERS, { ring }); let v = {}, spot = [];
    if (mini) st.open(fresh('page', { hit: [[]], logs: 0, saved: 0, fit: 500, gap: 0, turn: 0, auto(x, dt) { x.gap -= dt; if (x.gap > 0 || x.fly) return; if (!x.hit[0].length) { if (x.turn >= 6) { x.turn = 0; x.bill = {}; x.of = 0; } const i = (x.turn * 31 + 17) % 78; x.send('me', `s0.${i}`, '', { secs: .45, tint: YELLOW, then: (x) => { x.hit[0].push(i); x.lit = 1; } }); x.gap = .6; } else if (!x.saved) { save(x); x.gap = .1; } else { x.saved = 0; x.hit = [[]]; x.turn++; x.gap = .15; } } }), page);
    const scene = {
      chapters: st.chapters, follow: st.follow, tick: st.tick, get rest() { return st.rest; }, close: 'Never ask only how much you write. Ask how much the disk writes, and who should pay: writes, reads or space.',
      facts() { const x = st.x; if (x.kind === 'page') return [['You wrote', bytes(x.of)], ['The disk wrote', bytes(add(KEYS.map((k) => x.bill[k] || 0)))]]; if (x.kind === 'tree') return x.mine ? [['Your row was written', `${x.mine.n} times`], ['Files written', x.files]] : [['Runs a read may need', x.tree.runs], ['Files written', x.files]]; if (x.kind === 'flash') return [['Pages it got', x.f.you], ['Pages it copied', x.f.moved]]; return [['Day', Math.floor(x.day)], ['Rows for each disk', '1 MB a second']]; },

      lead: '1 MB of rows a second, stored in three ways. Which disk uses up its 600 TB first?',
      knobs: [
        { kind: 'dial', id: 'row', name: 'Row', value: 100, list: [50, 100, 200, 500, 1000, 2000, 8000], show: (n) => `${count(n)} bytes` },
        { kind: 'dial', id: 'data', name: 'Data', value: 25, list: [1, 5, 25, 100], show: (n) => `${n} GB` },
        { kind: 'dial', id: 'step', name: 'Level step', value: 10, list: [4, 10, 20, 32], show: (n) => `${n}×` },
        { kind: 'pick', id: 'safe', name: 'B-tree: protect half-written pages', value: 1, options: [[1, 'page in the log too'], [0, 'off']] },
      ],
      free(q) { v = { ...q }; st.open(race(v), wear); },
      set(q) { v = { ...q }; const x = st.x; if (x.kind !== 'race') { st.open(race(v), wear); return; } const n = race(v); Object.assign(x, { b: n.b, end: n.end, speed: n.speed, day: 0, over: 0 }); },
      press(id) {
        const b = st.x.b, q = b[id], g = (k) => short(q[k] || 0); if (!q) return undefined;
        const acts = [[st.x.open === id ? 'Hide the parts' : 'Show the parts', () => { st.x.open = st.x.open === id ? '' : id; }], ['Start again', () => { st.x.day = 0; st.x.over = 0; }]];
        if (id === 'b') return { name: 'B-tree', what: `For each byte of yours: 1 in the log, ${g('page')} because whole pages are saved${q.copy ? `, and ${g('copy')} more because the page goes into the log too` : ''}.`, acts };
        const m = Object.entries(q).filter(([k]) => /^l\d/.test(k)); return { name: id === 'l' ? 'Leveled LSM tree' : 'Tiered LSM tree', what: `For each byte of yours: 1 in the log, 1 out of memory, and ${short(add(m.map(([, n]) => n)))} in the merges of ${m.length} ${m.length === 1 ? 'level' : 'levels'}.${id === 't' ? ' A read has more runs to look into.' : ''}`, acts };
      },
      tell() {
        const b = st.x.b, [B, L] = ['b', 'l'].map((k) => total(b[k])), first = B >= L ? 'The B-tree' : 'The leveled LSM tree', worst = Math.max(B, L), ways = [];
        if (v.row < 2000) ways.push(['Rows of 2,000 bytes', (d) => d.put('row', 2000)]); else ways.push(['Rows of 100 bytes', (d) => d.put('row', 100)]); if (v.step < 32) ways.push(['Steps of 32', (d) => d.put('step', 32)]); else ways.push(['Steps of 10', (d) => d.put('step', 10)]);
        return { text: `${first} writes ${short(worst)} bytes for each byte of yours: 600 TB in ${time(days(worst))}. ${B >= L ? `The leveled tree takes ${time(days(L))}.` : 'Large rows fill their page, so the B-tree wastes little.'}`, bad: worst > 50 ? 1 : 0, acts: ways };
      },
      meters() { const b = st.x.b; return WHO.map(([k, n, m]) => [m || n, `${short(total(b[k]))}×`, total(b[k]) > 50]); },
      spots: () => spot,

      mission: {
        name: 'Fewer levels, fewer writes?', say: 'Each level is twice as large as the one above, so this tree needs 8 levels. Can larger steps make the disk write less?', tempt: 'Every level writes the same rows again. So make each level **much larger** than the one above: fewer levels, less to write.', goal: 'Find a step that needs fewer levels and still writes **more** than steps of 2.',
        knobs: [{ kind: 'pick', id: 'step', name: 'Each level is larger by', value: 4, options: [[4, '4 times'], [10, '10 times'], [20, '20 times'], [32, '32 times']] }],
        check(q) { const m = measure({ ...LEVEL, step: q.step }), b = measure({ ...LEVEL, step: 2 }); return m.total <= b.total ? { ok: 'same', said: `Steps of ${q.step}: ${m.levels} levels, not ${b.levels}, and ${short2(m.total)} bytes for each byte. That is less than ${short2(b.total)}.` } : { ok: 'broken', said: `Steps of ${q.step}: only ${m.levels} levels, but ${short2(m.total)} bytes for each byte of yours. Steps of 2 wrote ${short2(b.total)}.` }; },
        watch: (q) => `Each level is ${q.step} times as large as the one above. Look at how many files a merge has to write.`,
        hint: 'One file goes down. How many files of the next level have keys in the same range?', why: 'With large steps, one file that goes down meets many files of the next level, and all of them are written again. Fewer levels, but each one costs more. The best step lies in between. RocksDB takes 10 unless you change it.', breaks: { step: 20 },
      },
      stand(q) { st.open(fresh('tree', { tree: new Tree({ ...LEVEL, step: q.step }), fit: 30, files: 0, cool: 1, of: 1, fill: .5, than: [measure({ ...LEVEL, step: 2 }).total, 'steps of 2'] }), tree); },
      trial(q, instant) { st.play(fresh('tree', { tree: new Tree({ ...LEVEL, step: q.step, zero: 3 }), fit: 30, files: 0, cool: .8, of: 1, fill: .5, than: [measure({ ...LEVEL, step: 2 }).total, 'steps of 2'] }), { live: tree, do: [[.2, (x) => go(x, .2)], [.7, (x) => go(x, .7)], [1.7, (x) => go(x, 1.2)], [3.2, (x) => { x.cool = .55; x.fast = 15; x.run = 4.6; x.slowly = 1.6; x.bill = parts(measure({ ...LEVEL, step: q.step })); }]], secs: 8, until: calm }, instant); },
      draw,
    };

    /* ---------- the picture ---------- */
    const bill = (p) => (p.slim ? { x: p.w - 103, y: 1, w: 98, h: p.h - 5 } : { x: p.w - 200, y: 10, w: 184, h: p.h - 24 });
    /* the largest square with which n of them fit into w times h */
    const fits = (n, w, h, most) => { let g = most; while (g > 2 && Math.ceil(n / Math.floor(w / g)) * g > h) g -= .2; return g; };
    /* the heap on the right: what you wrote, and what the disk wrote, in the same little squares */
    function heap(p, x) {
      const S = p.slim, b = bill(p), s = small(p), l = KEYS.map((k) => [k, x.view[k] || 0]).filter(([, n]) => n > .03), n = add(l.map(([, q]) => q)), of = x.of || 0, pg = x.unit === 'page', say = (n) => (pg ? `${n > 1 ? short(n) : n ? 1 : 0} ${n > 1 ? 'pages' : 'page'}` : bytes(n)), top = b.y + (S ? 108 : 158), g = fits(x.fit, b.w, b.y + b.h - top - (x.than ? s + 8 : 0), S ? 11 : 17), cols = Math.floor(b.w / g), hole = g > 8 ? 2 : g > 5 ? 1.2 : .7, small1 = Math.min(g, S ? 7 : 10);
      p.plate('bill', b.x - (S ? 5 : 13), b.y, b.w + (S ? 8 : 24), b.h, { see: .5, r: S ? 7 : 10 });
      p.word('b1', b.x, b.y + s + 3, pg ? 'The database' : 'You write', { size: s }); p.word('b2', b.x, b.y + s * 2.35 + 1, say(of), { size: S ? 14 : 16, weight: 650, color: PAPER }); p.word('b3', b.x, b.y + s * (S ? 3.75 : 4) + 4, pg ? 'The flash' : 'The disk writes', { size: s, max: b.w }); p.word('b4', b.x, b.y + s * (S ? 5.05 : 5.4) + 3, say(n), { size: S ? 14 : 16, weight: 650, color: PAPER });
      p.word('b5', b.x, top - (S ? 9 : 14), of ? `${short(n / of)}×` : '0×', { size: S ? 25 : 38, weight: 750, color: n / Math.max(1, of) > 50 ? CORAL : PAPER });
      if (x.than) p.word('b6', b.x, top + Math.ceil(Math.max(x.than[0], n) / cols) * g + s, x.than[1], { size: s, max: b.w });
      p.raw((c) => {
        const box = (i, w = 1) => { c.fillRect(b.x + (i % cols) * g, top + Math.floor(i / cols) * g, (g - hole) * w, g - hole); }; c.fillStyle = css(YELLOW); const wide = p.text(say(of), S ? 14 : 16, 650) + 7, room = Math.max(1, Math.floor((b.w - wide) / small1)); for (let i = 0; i < of; i++) c.fillRect(b.x + wide + (i % room) * small1, b.y + s * 2.35 - small1 + 2 - Math.floor(i / room) * small1, small1 - Math.min(hole, 1.4), small1 - Math.min(hole, 1.4));
        if (x.than) { c.strokeStyle = css(GREY, .75); c.lineWidth = 1.2; c.setLineDash([3, 3]); for (let i = 0; i < x.than[0]; i++) { const w = Math.min(1, x.than[0] - i); c.strokeRect(b.x + (i % cols) * g + .6, top + Math.floor(i / cols) * g + .6, (g - hole - 1) * w, g - hole - 1); } c.setLineDash([]); }
        let i = 0; for (const [k, q] of l) { c.fillStyle = css(HUE[k]); for (let j = 0; j < q - .02; j++) box(i++, Math.min(1, q - j)); }
      });
    }
    const night = (p, sea, w) => p.raw((g) => { const q = g.createLinearGradient(0, sea, 0, p.h); q.addColorStop(0, 'rgba(5,11,18,.5)'); q.addColorStop(1, 'rgba(3,7,12,.78)'); g.fillStyle = q; g.fillRect(0, sea, w, p.h - sea); g.strokeStyle = 'rgba(124,188,255,.34)'; g.lineWidth = p.mini ? .8 : 1.4; g.setLineDash([2, 5]); g.beginPath(); g.moveTo(0, sea); g.lineTo(w, sea); g.stroke(); });
    function draw(p) { const x = st.x; spot = []; if (x?.kind) ({ page: drawPage, tree: drawTree, flash: drawFlash, race: drawRace })[x.kind](p, x); }

    /* pages in memory, above their places on disk. A saved page falls, all of it */
    function drawPage(p, x) {
      const { slim: S, mini: M, w, h } = p, s = small(p), W = M ? w * .54 : bill(p).x - (S ? 9 : 27), many = x.many, sea = M ? h * .5 : S ? h * .47 : h * .49, g = many ? (S ? 2.6 : Math.min(6.4, W / 104)) : M ? Math.min(W / 15, h * .42 / 6) : Math.min(S ? 8.2 : 26, (W - (S ? 14 : 40)) / 28.8), bw = g * COLS, bh = g * 6, cut = g > 9 ? 2.4 : g > 6 ? 1.4 : .8;
      night(p, sea, M ? w : W + (S ? 2 : 10)); const px = W - bw - (S ? 1 : 14), y0 = M ? (sea - bh) / 2 : S ? (sea - bh) / 2 + 9 : (sea - bh) / 2 + 12, y1 = M ? sea + (h - sea - bh) / 2 : S ? sea + (h - sea - bh) / 2 + 9 : sea + (h - sea - bh) / 2 + 10, lx = S ? 3 : 14, step = (W - (S ? 42 : 152)) / 5;
      const sheets = x.hit.map((_, i) => { if (!many) return M ? { x: (W - bw) / 2, y: y0, z: y1 } : { x: px, y: y0, z: y1 }; const a = (S ? 40 : 152) + (i % 5) * step + (step - bw) / 2, r = Math.floor(i / 5); return { x: a, y: (S ? 30 : 48) + r * (bh + (S ? 12 : 24)), z: sea + (S ? 30 : 48) + r * (bh + (S ? 12 : 24)) }; });
      const at = (q, i, k = 'y') => [q.x + (i % COLS) * g, q[k] + Math.floor(i / COLS) * g], f = x.fly, me = M ? [4, -6] : S ? [26, 47] : [62, sea * .62];
      if (!M) unit(p, 'me', 'people', me[0], me[1], { z: S ? .56 : .95, act: 0, pulse: 0 });
      const logAt = (i) => (many ? [lx + (i % 5) * g, sheets[0].z + Math.floor(i / 5) * g] : [lx + (i % COLS) * g, y1 + Math.floor(i / COLS) * g]);
      p.raw((c) => {
        const sq = (a, b, col, o = 1) => { c.globalAlpha = o; c.fillStyle = col; c.beginPath(); c.roundRect(a, b, g - cut, g - cut, Math.min(3, g * .16)); c.fill(); }; const old = css([44, 62, 82]), cold = css([30, 44, 60]), done = css(blend(HUE.page, [30, 44, 60], .25));
        sheets.forEach((q, k) => { for (let i = 0; i < N; i++) { const hit = x.hit[k].includes(i), [a, b] = at(q, i), [, z] = at(q, i, 'z'), u = f && f.to === 'disk' ? fallen(f.u, i, k, many) : x.saved ? 1 : 0; sq(a, b, hit ? css(YELLOW) : old); sq(a, z, u >= 1 ? (hit ? css(YELLOW) : done) : cold); if (u > 0 && u < 1) sq(a, lerp(b, z, u * u), hit ? css(YELLOW) : css(HUE.page)); } });
        if (!M) { for (let i = 0; i < (many ? 10 : N); i++) sq(...logAt(i), cold, .55); const co = f && f.to === 'log'; for (let i = 0; i < N && (co || x.copied); i++) { const j = i + 1, u = co ? fallen(f.u, i) : 1, [a, b] = at(sheets[0], i), [d, e] = logAt(j); if (u > 0) sq(lerp(a, d, u), lerp(b, e, u * u), css(x.hit[0].includes(i) ? YELLOW : HUE.copy)); } for (let i = 0; i < x.logs; i++) sq(...logAt(i), css(YELLOW)); } c.globalAlpha = 1;
      });
      if (!M) { p.word('pt', many ? sheets[0].x : px, sheets[0].y - (S ? 6 : 10), many ? 'Ten pages in memory' : S ? 'Page in memory' : 'One page in memory, 8 KB', { size: s, weight: 650, color: PAPER }); p.word('dt', many ? sheets[0].x : px, sheets[0].z - (S ? 6 : 10), many ? 'The same pages on disk' : 'Page on disk', { size: s, weight: 650, color: PAPER }); p.word('lt', lx, sheets[0].z - (S ? 6 : 10), 'Log', { size: s, weight: 650, color: PAPER }); }
      const where = { me: M ? me : [me[0] + (S ? 13 : 30), me[1] - (S ? 9 : 20)], log: logAt(Math.max(0, x.logs)).map((q) => q + g / 2) }; sheets.forEach((q, k) => { for (const a of x.air) if (a.to.startsWith(`s${k}.`)) where[a.to] = at(q, +a.to.split('.')[1]).map((v) => v + g / 2); }); if (x.lit > 0) for (const [k, q] of sheets.entries()) { const i = x.hit[k].at(-1); if (i !== undefined && (!many || k === x.hit.findLastIndex((l) => l.length))) { const [a, b] = at(q, i); p.light(a + g / 2, b + g / 2, (M ? 16 : S ? 18 : 40) * x.lit, YELLOW, x.lit); } } air(p, x, where, { bend: S ? -6 : -16 });
      if (M) { const n = add(Object.values(x.view)) || 0, q = Math.min(4.6, (w - W - 10) / 21), cols = Math.floor((w - W - 10) / q); p.raw((c) => { c.fillStyle = css(HUE.page); for (let i = 0; i < Math.min(n, cols * Math.floor((h - 10) / q)); i++) c.fillRect(W + 4 + (i % cols) * q, h - 6 - (Math.floor(i / cols) + 1) * q, q - .9, q - .9); c.fillStyle = css(YELLOW); for (let i = 0; i < x.of + x.turn; i++) c.fillRect(W + 4 + i * q * 1.6, 5, q, q); }); } else heap(p, x);
    }

    /* the tree. Keys run from left to right, so a file lies above the files it has to be merged with. Every square is one file of the same size */
    function drawTree(p, x) {
      const t = x.tree, S = p.slim, s = small(p), pile = t.o.style === 'pile', b = bill(p), X0 = S ? 5 : 104, W = b.x - (S ? 12 : 34) - X0, pitch = W / 50, cw = pitch - (S ? .8 : 1.6), sub = (n) => Math.max(1, Math.round(n / 50)), D = t.levels.length;
      const secs = [{ name: 'Level 0', runs: t.zero.map((f) => [f]), max: 1, note: `${t.zero.length} ${t.zero.length === 1 ? 'file' : 'files'}` }, ...t.levels.map((l, i) => { const last = i === D - 1, max = pile ? (last ? t.o.step - 1 + sub(t.o.data) : t.o.step) : sub(t.want[i]) + (sub(t.want[i]) > 1 ? 1 : 0); return { name: `Level ${i + 1}`, runs: pile ? l : [l], max, note: pile ? `${l.length} ${l.length === 1 ? 'run' : 'runs'}` : `${Math.round(t.want[i])} files` }; })];
      const top = S ? 40 : 78, end = p.h - (S ? 2 : 10), head = S ? 15 : 0, R = add(secs.map((q) => q.max)), room = end - top - head * secs.length, rh = Math.min(S ? 8 : 15, (room - secs.length * (S ? 1.5 : pile ? 9 : 16)) / R), gap = (room - R * rh) / secs.length, ch = rh - (S ? .9 : 1.8), pos = new Map(), KX = (k) => X0 + k / t.keys * W; let y = top; night(p, top - (S ? 3 : 8), b.x - (S ? 7 : 17));
      secs.forEach((q, n) => { q.y = y + head + gap * (S ? .7 : .55); q.h = q.max * rh; y += head + gap + q.h; let line = q.max; for (let r = q.runs.length - 1; r >= 0; r--) { const run = q.runs[r], m = run.length; if (n === 0) { pos.set(run[0].id, [X0 + W / 2 + (r - (q.runs.length - 1) / 2) * cw * 2 - cw / 2, q.y, n]); continue; } if (sub(m) === 1) { line--; let at = X0 - pitch; const xs = run.map((f) => { at = Math.max(at + cw + .6, (KX(f.k[0]) + KX(f.k.at(-1))) / 2 - cw / 2); return at; }); let lim = X0 + W - cw; for (let i = xs.length - 1; i >= 0; i--) { xs[i] = Math.min(xs[i], lim); lim = xs[i] - cw - .6; } run.forEach((f, i) => pos.set(f.id, [xs[i], q.y + line * rh, n])); } else { const k = pile ? sub(m) : q.max; line -= k; run.forEach((f, i) => { const c = Math.floor(i * 50 / m), j = i - Math.ceil(c * m / 50); pos.set(f.id, [X0 + c * pitch, q.y + (line + j) * rh, n]); }); } } });
      const plan = x.plan, up = new Set(plan?.up.map((f) => f.id)), by = new Set(plan?.near.map((f) => f.id)), memX = X0 + W / 2, memY = S ? 6 : 16, mw = S ? 84 : 150, mh = S ? 25 : 44;
      p.raw((g) => {
        /* what goes down, and how far it reaches */
        if (plan?.up.length) { const from = plan.up.map((f) => pos.get(f.id)).filter(Boolean), to = plan.near.map((f) => pos.get(f.id)).filter(Boolean), a = Math.min(...from.map((q) => q[0])), c = Math.max(...from.map((q) => q[0])) + cw, d = Math.max(...from.map((q) => q[1])) + ch, q = secs[plan.to], e = to.length ? Math.min(...to.map((q) => q[0])) : X0, f = to.length ? Math.max(...to.map((q) => q[0])) + cw : X0 + W, z = to.length ? Math.min(...to.map((q) => q[1])) : q.y + (q.max - 1) * rh - (pile ? add(q.runs.map((r) => sub(r.length))) * rh : 0), l = g.createLinearGradient(0, d, 0, z); l.addColorStop(0, css(YELLOW, .5)); l.addColorStop(1, css(YELLOW, .14)); g.fillStyle = l; g.beginPath(); g.moveTo(a, d); g.lineTo(c, d); g.lineTo(f, z); g.lineTo(e, z); g.fill(); }
        for (const q of secs) for (const run of q.runs) { const sparse = run.length < 26 && q !== secs[0]; for (const f of run) { const [a, b, n] = pos.get(f.id), hot = f.at === undefined ? 0 : clamp(1 - (x.t - f.at) / x.cool), c = up.has(f.id) ? YELLOW : by.has(f.id) ? blend(LV[n], BLUE, .75) : blend(LV[n], YELLOW, hot * .95), born = n === 0 && f.at !== undefined ? ease((x.t - f.at) / .35) : 1, Y = lerp(memY + mh / 2, b, born), Xc = lerp(memX, a, born); if (sparse) { g.strokeStyle = css(LV[n], .65); g.lineWidth = S ? 1 : 1.6; g.beginPath(); g.moveTo(KX(f.k[0]) + 1, b + ch / 2); g.lineTo(KX(f.k.at(-1)) - 1, b + ch / 2); g.stroke(); } g.fillStyle = css(c); g.fillRect(Xc, Y, cw, ch); } }
      });
      /* names */
      secs.forEach((q, n) => { if (S) p.word('n' + n, X0, q.y - 4, q.name, { size: s, weight: 650, color: PAPER }); else { const m = q.y + Math.min(q.h / 2, 60); p.word('n' + n, 14, m + 1, q.name, { size: 15.5, weight: 650, color: PAPER }); p.word('m' + n, 14, m + 19, q.note, { size: s, max: 84 }); } });
      /* memory, the log, and the row that is followed */
      const me = S ? [22, 27] : [56, 50], full = x.fill || 0, lx = S ? X0 + W - 46 : X0 + W - 92; unit(p, 'me', 'people', me[0], me[1], { z: S ? .46 : .78, act: 0, pulse: 0 }); p.plate('mem', memX - mw / 2, memY, mw, mh, { see: .7, r: S ? 5 : 8, warm: x.plan?.kind === 'flush' ? 1 : 0 }); p.bar('fill', memX - mw / 2 + 2, memY + 2, Math.max(2, (mw - 4) * (x.run > 0 ? (x.t * 1.7) % 1 : full)), mh - 4, { color: blend(LV[0], [12, 20, 28], .45), r: S ? 4 : 6 }); p.word('memn', memX, memY + mh / 2 + s * .36, 'Memory', { size: s, align: 'center', color: PAPER, weight: 650 });
      p.plate('log', lx, memY + (S ? 3 : 8), S ? 44 : 92, S ? 19 : 28, { see: .7, r: 5 }); p.word('logn', lx + (S ? 22 : 46), memY + mh / 2 + s * .36, 'Log', { size: s, align: 'center', color: PAPER, weight: 650 });
      const where = { me: [me[0] + (S ? 11 : 24), me[1] - (S ? 7 : 16)], mem: [memX - mw / 2, memY + mh / 2], log: [lx, memY + (S ? 8 : 14)] }; if (x.run > 0 && !p.still) for (let i = 0; i < 3; i++) { const u = (x.now * 1.4 + i / 3) % 1; p.comet((q) => [lerp(where.me[0], where.mem[0], q), lerp(where.me[1], where.mem[1], q)], u, BLUE, { r: S ? 7 : 10, tail: .2 }); } air(p, x, where, { bend: S ? 4 : 0 });
      if (x.mine) { const run = secs[x.mine.at]?.runs.flat().find((f) => f.k.includes(x.mine.k)), a = run && pos.get(run.id); if (a) { p.raw((g) => { g.strokeStyle = css(PAPER); g.lineWidth = S ? 1.6 : 2.4; g.strokeRect(a[0] - 1.5, a[1] - 1.5, cw + 3, ch + 3); }); if (!S || !(x.run > 0)) p.tag('mine', a[0] + cw / 2, a[1] - 2, 'your row', { up: 1, a: x.air.length ? 0 : 1 }); } }
      if (x.probe) { const X = X0 + W * .63, u = ease(x.probe), d = lerp(top, end, u); p.raw((g) => { g.strokeStyle = css(BLUE, .9); g.lineWidth = S ? 1.6 : 2.4; g.beginPath(); g.moveTo(X, top - 6); g.lineTo(X, d); g.stroke(); let n = 0; for (const q of secs) for (const run of q.runs) { const f = run.find((f) => f.k.at(-1) / t.keys >= .63), a = f && pos.get(f.id); if (a && a[1] < d) { n++; g.strokeStyle = css(BLUE); g.lineWidth = 2; g.strokeRect(a[0] - 1, a[1] - 1, cw + 2, ch + 2); } } x.met = n; }); badge(p, 'read', X + (S ? 26 : 34), top + (S ? 4 : 2), { back: BLUE }); }
      heap(p, x);
    }

    /* a flash disk: blocks of 16 pages */
    function drawFlash(p, x) {
      const S = p.slim, s = small(p), f = x.f, b = bill(p), X0 = S ? 4 : 16, W = b.x - (S ? 11 : 32) - X0, top = S ? 50 : 88, bot = p.h - (S ? 19 : 34), bw = W / 8, bh = (bot - top) / 3, gx = S ? 3.4 : 11, gy = S ? 5 : 13, cw = (bw - gx - (S ? 2 : 6)) / 4, ch = (bh - gy - (S ? 2 : 6)) / 4, box = (i) => [X0 + (i % 8) * bw + gx / 2, top + Math.floor(i / 8) * bh + gy / 2], at = (q) => { const [a, c] = box(q.b); return [a + (S ? 1 : 3) + (q.i % 4) * cw, c + (S ? 1 : 3) + Math.floor(q.i / 4) * ch]; }, hot = new Map(); for (const h of x.hops) hot.set(`${h.b.b}.${h.b.i}`, 1 - h.t / h.secs * .7);
      for (const q of f.blocks) { const [a, c] = box(q.i), job = f.job?.b === q, just = x.gone > 0 && x.which === q.i; p.plate('k' + q.i, a, c, bw - gx, bh - gy, { see: .55, r: S ? 3 : 6, warm: job ? 1 : just ? x.gone : q === f.open ? .35 : 0 }); }
      p.raw((g) => { for (const q of f.blocks) for (let i = 0; i < f.per; i++) { const [a, c] = at({ b: q.i, i }), l = q.p[i], w = cw - (S ? 1 : 2.4), h = ch - (S ? 1 : 2.4), k = hot.get(`${q.i}.${i}`); if (i >= q.p.length) { g.strokeStyle = 'rgba(125,137,148,.35)'; g.lineWidth = 1; g.strokeRect(a + .5, c + .5, w - 1, h - 1); } else if (l === null) { g.fillStyle = css([58, 40, 42]); g.fillRect(a, c, w, h); g.strokeStyle = css([150, 88, 80], .8); g.lineWidth = S ? .8 : 1.3; g.beginPath(); g.moveTo(a + w * .25, c + h * .25); g.lineTo(a + w * .75, c + h * .75); g.moveTo(a + w * .75, c + h * .25); g.lineTo(a + w * .25, c + h * .75); g.stroke(); } else { g.fillStyle = css(k ? blend(HUE.page, YELLOW, k) : HUE.page); g.fillRect(a, c, w, h); } } });
      const me = S ? [24, 31] : [54, 46]; unit(p, 'dbase', 'db', me[0], me[1], { z: S ? .5 : .72, act: .4, pulse: 0 }); p.word('dbn', me[0] + (S ? 22 : 40), me[1] - (S ? 6 : 6), S ? 'Database' : 'The database saves pages', { size: s, weight: 650, color: PAPER }); if (!S) p.word('dbs', me[0] + 40, me[1] + 14, `${f.blocks.length} blocks of ${f.per} pages on the flash disk`, { size: s });
      for (const h of x.hops) { const e = at(h.b).map((v, i) => v + (i ? ch : cw) / 2), a = h.kind === 'move' && h.a ? at(h.a).map((v, i) => v + (i ? ch : cw) / 2) : [me[0] + (S ? 8 : 18), me[1] - 4]; p.comet((u) => [lerp(a[0], e[0], u), lerp(a[1], e[1], u) - Math.sin(u * Math.PI) * (h.kind === 'move' ? (S ? 8 : 18) : 0)], ease(Math.min(1, h.t / h.secs * 1.2)), h.kind === 'move' ? YELLOW : BLUE, { r: x.pace > .1 ? (S ? 8 : 13) : S ? 5 : 8, tail: .3 }); }
      if (f.job && x.pace > .1) { const [a, c] = box(f.job.b.i); badge(p, f.job.save.length ? `${f.job.save.length} to move` : 'erase', a + (bw - gx) / 2, c - (S ? 5 : 3), { back: YELLOW }); }
      const ly = p.h - (S ? 5 : 11), g = [['needed', HUE.page], ['garbage', [150, 88, 80]], ['free', [74, 86, 98]]]; let lx = X0 + 2; g.forEach(([t, c], i) => { p.bar('g' + i, lx, ly - s * .7, s * .7, s * .7, { color: c, r: 2 }); p.word('gw' + i, lx + s, ly, t, { size: s }); lx += p.text(t, s) + s * (S ? 1.7 : 2.4); });
      heap(p, x);
    }

    /* three rivers: the same thin stream goes in at the top. A river is as wide as what comes out */
    function drawRace(p, x) {
      const { w, h, slim: S } = p, s = small(p), cx = (i) => w * (i + .5) / 3 + (S ? 0 : [6, 0, -6][i]), y0 = S ? 44 : 88, y1 = h - (S ? 64 : 92), most = Math.max(8, ...WHO.map(([k]) => add(Object.values(x.wide[k])))), k1 = Math.min(S ? 7 : 15, (w / 3 - (S ? 22 : 60)) / most), g0 = S ? 5 : 8, now = x.now, yT = S ? 9 : 30;
      p.raw((g) => { const drops = (a, b, u0, u1, tint, sp, one) => { const n = one || Math.max(1, Math.round((b - a) / g0)), cw = (b - a) / n, gap = g0 * 1.9, q = Math.min(cw - .6, g0 - 1.6); g.fillStyle = css(tint); for (let c = 0; c < n; c++) { const ph = (c * .618 + .37) % 1; for (let y = u0 + ((now * sp + ph * gap * 7) % gap); y < u1 - 2; y += gap) g.fillRect(a + c * cw + (cw - q) / 2, y, Math.max(.9, q), Math.min(g0 - 2, u1 - y)); } };
        /* your rows: one thin stream, three times */
        g.fillStyle = css(YELLOW, .9); const thin = Math.max(1.4, k1); for (let a = (now * (S ? 40 : 70)) % 14; a < cx(2); a += 14) g.fillRect(a, yT - thin / 2, S ? 4 : 6, Math.max(1.6, Math.min(thin, g0))); WHO.forEach((_, i) => drops(cx(i) - thin / 2, cx(i) + thin / 2, yT, y0 - (S ? 20 : 32), YELLOW, S ? 40 : 70, 1));
        WHO.forEach(([k], i) => { const l = KEYS.map((q) => [q, x.wide[k][q] || 0]).filter(([, n]) => n > .01), all = add(l.map(([, n]) => n)) * k1, dead = x.day >= days(total(x.b[k])); let a = cx(i) - all / 2; g.globalAlpha = 1; g.fillStyle = 'rgba(8,16,25,.75)'; g.fillRect(a - 3, y0, all + 6, y1 - y0); for (const [q, n] of l) { const b = a + n * k1; g.fillStyle = css(HUE[q], dead ? .1 : .24); g.fillRect(a, y0, b - a, y1 - y0); if (!dead) drops(a, b, y0, y1, HUE[q], S ? 70 : 130); a = b; } });
      });
      WHO.forEach(([k, name, tiny], i) => {
        const n = total(x.b[k]), end = days(n), dead = x.day >= end, used = Math.min(600, x.day * 86400 * RATE * n / 1e12), c = cx(i), bw = S ? 96 : 200, wide = add(Object.values(x.wide[k])) * k1; p.cell('e' + k, c - (S ? 40 : 74), y0 - (S ? 22 : 34), S ? 80 : 148, S ? 24 : 34, S ? tiny || name : name, { size: S ? 14 : 17, tint: [38, 58, 80], thick: S ? 2 : 4 });
        const beside = !S && wide < bw * .45; p.word('x' + k, beside ? c + wide / 2 + 14 : c, (y0 + y1) / 2 + (S ? 8 : 14), `${short(add(Object.values(x.wide[k])))}×`, { size: S ? 24 : 42, weight: 750, align: beside ? 'left' : 'center', color: n > 50 ? CORAL : PAPER });
        p.plate('d' + k, c - bw / 2, y1, bw, S ? 40 : 54, { see: .85, r: S ? 6 : 10, bad: dead ? 1 : 0 }); p.bar('w' + k, c - bw / 2 + 3, y1 + 3, Math.max(3, (bw - 6) * used / 600), S ? 14 : 20, { color: [62, 130, 200], bad: used > 480 ? 1 : 0, r: S ? 4 : 6 }); p.word('u' + k, c, y1 + (S ? 33 : 43), dead ? (S ? 'used up' : `used up on day ${Math.ceil(end)}`) : `${Math.round(used)} of 600 TB`, { size: s, align: 'center', color: dead ? CORAL : PAPER, weight: 600, max: bw - 8 });
        p.word('t' + k, c, h - (S ? 6 : 12), `${S ? '' : 'lasts '}${time(end)}`, { size: s, align: 'center', color: end < 100 ? CORAL : SUB }); spot.push({ id: k, label: `${name}: writes ${short(n)} bytes for each byte`, x: Math.max(0, c - w / 6 + 4), y: y0 - (S ? 22 : 34), w: w / 3 - 8, h: y1 - y0 + (S ? 60 : 88) });
      });
      if (WHO.some(([k]) => k === x.open)) { const i = WHO.findIndex(([k]) => k === x.open), l = KEYS.map((q) => [q, x.wide[x.open][q] || 0]).filter(([, n]) => n > .01), all = add(l.map(([, n]) => n)) * k1, NAME = { log: 'log', page: 'pages', copy: 'pages in the log', flush: 'out of memory' }, right = cx(i) + all / 2 + 160 < w && all < w / 7; let a = cx(i) - all / 2; l.forEach(([q, n], j) => { const b = a + n * k1, y = y0 + 22 + j * (S ? 16 : 20), t = `${NAME[q] || `level ${q.slice(1)}`} ${short(n)}`; p.word('part' + q, right ? cx(i) + all / 2 + 14 : cx(i), y, t, { size: s, color: PAPER, align: right ? 'left' : 'center', weight: 600 }); if (right) p.edge('pe' + q, (a + b) / 2, y - 5, cx(i) + all / 2 + 11, y - 5, { width: 1.2 }); a = b; }); }
      if (!S) p.word('you', 12, yT - 9, 'Your rows', { size: s, weight: 650, color: YELLOW });
    }
    return scene;
  },
};
