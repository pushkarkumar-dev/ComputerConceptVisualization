/* OLTP and OLAP: one table of orders, stored twice. Above the table as people see it, below the two files as the disk has them, one long line each: row after row,
   and column after column. What is read, written and folded is worked out in run/sims/columns.js. */
import { createStory, proves, small } from '../kit.js';
import { clamp, lerp, ease, css, blend, count, YELLOW, BLUE, CORAL, PAPER, SUB, INK } from '../pen.js';
import { COLS, LANDS, VALUE, BLOCK, lay, touch, big, orders, sorted, runs, folded, tied, torn, answer } from '../sims/columns.js';

const HUE = [[66, 92, 136], [44, 104, 116], [98, 84, 152], [58, 106, 84], [84, 106, 62], [124, 94, 62], [124, 78, 106], [80, 100, 120], [142, 88, 72], [92, 90, 114]], LAND = { France: [104, 86, 164], Germany: [58, 100, 150], Italy: [146, 84, 112], Malta: [128, 108, 80], Norway: [78, 122, 72], Spain: [48, 118, 114] };
const DARK = [15, 23, 32], WASTE = [150, 78, 72], SLOT = [13, 21, 30], PRICE = COLS.indexOf('price'), COUNTRY = COLS.indexOf('country'), all = (n, from = 0) => Array.from({ length: n }, (_, i) => from + i), BY = { a: 'rows', b: 'columns' };
const FEW = orders(40), SHOP = orders(240, 2), SIXTY = orders(60, 3), ONE = 4, EVERY = new Set(all(10)), sum = (l) => l.reduce((a, b) => a + b, 0), plural = (n, w) => `${count(n)} ${w}${n === 1 ? '' : 's'}`;
const size = (n) => { for (const [d, t] of [[1e12, 'TB'], [1e9, 'GB'], [1e6, 'MB']]) if (n >= d) return `${+(n / d).toFixed(n / d < 10 ? 1 : 0)} ${t}`; return `${+(n / 1024).toFixed(n < 10240 ? 1 : 0)} KB`; };

/* ---------- the two files. Values fly from the table to their places, and a light goes from block to block ---------- */
const file = (groups, laid = 1) => ({ was: laid ? groups : [], groups, u: laid, off: !laid, secs: 1.9, todo: [], got: new Set(), next: 0, head: -1 });
const fresh = (o = {}) => ({ view: 'files', first: 0, shown: 10, f: { a: file([10]), b: file([10]) }, q: null, write: 0, ...o }), idle = (x) => Object.values(x.f).every((f) => f.u >= 1 && !f.todo.length) && (x.view !== 'wall' || x.wt >= x.last) && (x.view !== 'fold' || x.mix >= 1);
const put = (x, k, groups, secs = 1.9) => { const f = x.f[k]; Object.assign(f, { was: f.off ? [] : f.groups, groups, u: 0, off: 0, secs }); x.ring('add'); }, calm0 = (x) => { x.q = null; x.write = 0; for (const f of Object.values(x.f)) Object.assign(f, { got: new Set(), todo: [], head: -1 }); };
function seek(x, q, which = 'ab') { x.q = { rows: new Set(q.rows), cols: new Set(q.cols) }; x.write = 0; for (const k of which) { const f = x.f[k]; f.todo = touch(lay(BY[k], f.groups), x.q.rows, x.q.cols); f.got = new Set(); f.next = .12; f.head = -1; } }
/* new orders: the blocks that change are the ones where their values lie */
function write(x, k, groups, secs) { const f = x.f[k], from = sum(f.groups), n = sum(groups) - from; x.write = 1; x.q = null; put(x, k, groups, secs); f.got = new Set(); f.later = touch(lay(BY[k], groups), new Set(all(n, from)), EVERY); }
function work(x, dt) {
  for (const f of Object.values(x.f)) {
    if (f.u < 1 && !f.off) { f.u = Math.min(1, f.u + dt / f.secs); if (f.u >= 1) { if (f.later) { f.got = new Set(f.later); f.later = null; } x.ring('hit'); } }
    if (f.todo.length && (f.next -= dt) <= 0) { f.head = f.todo.shift(); f.got.add(f.head); f.next = .17; x.ring('step', .25 + f.head / 14, 'soft'); }
  }
  if (x.view === 'wall') { const was = x.wt; x.wt = Math.min(x.last, x.wt + dt); if (was < x.last && Math.floor(was * 6) !== Math.floor(x.wt * 6)) x.ring('step', .2 + x.wt / 5, 'soft'); if (was < x.last && x.wt >= x.last) x.ring('hit'); }
  if (x.view === 'fold' && x.mix < 1) { x.mix = Math.min(1, x.mix + dt / 1.15); if (x.mix >= 1) x.ring('hit'); }
}
/* a table of any size: how much of each file has to be read. Both are read at the same speed, a whole file takes 2.6 seconds */
const RACE = 2.6, need = (o) => (o.lit ? [...o.lit] : [PRICE, 7, COUNTRY, 1, 5, 0, 2, 4, 6, 9].slice(0, o.need || 1)).sort((a, b) => a - b);
const race = (x, o) => { const w = { rows: 1e6, cols: 10, need: 1, ask: 'sum', ...o }; if (w.ask === 'land') w.need = 1; w.fold = w.sort && w.ask === 'sum' && need(w).includes(COUNTRY) ? 1 : 0; Object.assign(x, { view: 'wall', w, wt: 0, r: { a: big('rows', w), b: big('columns', w) } }); x.whole = w.rows * w.cols * VALUE; x.last = ['one', 'add'].includes(w.ask) ? 1 : Math.max(x.r.a.read, x.r.b.read) / x.whole * RACE + .2; };
const turn = (x, kind) => { x.view = 'fold'; x.old = x.kind; x.kind = kind; x.mix = 0; x.ring('add'); };

/* ---------- folding: which place has every value, before and after ---------- */
const CAME = SHOP, SORT = sorted(SHOP, 'country', 'day'), line = (list, col, fold) => { const at = new Map(), pairs = []; let n = 0; if (!fold) list.forEach((o, i) => at.set(o.nr, i)); else { let i = 0; for (const [v, k] of runs(list.map((o) => o[col]))) { for (let j = 0; j < k; j++) at.set(list[i++].nr, n); pairs.push([n + 1, k, v]); n += 2; } } return { at, pairs, total: fold ? n : list.length }; };
const KIND = { came: line(CAME, 'country', 0), tight: line(CAME, 'country', 1), land: line(SORT, 'country', 0), six: line(SORT, 'country', 1) }, DAY = line(SORT, 'day', 1), COST = line(SORT, 'price', 0), NORWAY = runs(SORT.map((o) => o.country)).find(([l]) => l === 'Norway')[1];
const grown = (o, more) => big('rows', { rows: 1e6, cols: 10, ...more }).read && ['rows', 'columns'].map((by) => big(by, { rows: 1e6, cols: 10, ...more }).read / big(by, { rows: 1e6, cols: 10, ...o }).read);

/* ---------- the story ---------- */
const CHAPTERS = [
  { name: 'One long line', hook: 'Ten orders, ten columns. But a disk has no table, only one long line. What goes next to what?', live: work, start: () => fresh({ f: { a: file([10], 0), b: file([10], 0) } }), steps: [
    { t: 'Row after row', s: 'The first way: the first order with all its values, then the second order, and so on. Each order fills one block.', do: [[.4, (x) => put(x, 'a', [10], 2.2)]], until: (x) => x.f.a.u >= 1, secs: 2.8, is: (x) => lay('rows', x.f.a.groups).every((b, i) => b.cells.every(([r]) => r === i)) },
    { t: 'Column after column', s: 'The second way: all order numbers, then all days, and so on. The same 100 values, in another order.', do: [[.2, (x) => put(x, 'b', [10], 2.2)]], until: idle, secs: 2.6, is: (x) => lay('columns', x.f.b.groups).every((b, i) => b.cells.every(([, c]) => c === i)) && lay('columns', [10]).flatMap((b) => b.cells).length === 100 },
    { t: 'Open one order', key: 1, s: '**Ten.** By rows the whole order lies in one block. By columns each of its ten values lies in another block.', do: [[.2, (x) => seek(x, { rows: [ONE], cols: EVERY })]], until: idle, secs: 2.4, is: (x) => x.f.a.got.size === 1 && x.f.b.got.size === 10,
      ask: { q: `The shop opens order ${FEW[ONE].order}. By rows it is one block. How many blocks are read in the file by columns?`, options: [{ t: 'One', no: 'In one block there are only values of one column.' }, { t: 'Two', no: 'The order has ten values, and they do not lie together.' }, 'Ten'], right: () => [1, 2, 10].indexOf(touch(lay('columns', [10]), new Set([ONE]), EVERY).length) } },
  ] },
  { name: 'The sum of all prices', hook: 'The shop is happy with rows. Then somebody asks: how much did we sell?', live: work, start: () => fresh(), steps: [
    { t: 'By rows', bad: 1, s: 'The prices are spread over the whole file. All ten blocks are read, and nine values out of ten **for nothing**.', do: [[.3, (x) => seek(x, { rows: all(10), cols: [PRICE] }, 'a')]], until: idle, secs: 2.6, is: (x) => x.f.a.got.size === 10 && x.f.b.got.size === 0 },
    { t: 'By columns', key: 1, s: 'Here all prices lie side by side. **One block** is read, and every value in it is needed.', do: [[.3, (x) => seek(x, { rows: all(10), cols: [PRICE] }, 'b')]], until: idle, secs: 1.6, is: (x) => x.f.b.got.size === 1 && lay('columns', [10])[[...x.f.b.got][0]].cells.every(([, c]) => c === PRICE) },
    { t: 'A million orders', key: 1, s: 'The same question to a million orders. By columns **8 MB** are read, and by rows the whole file, **80 MB**.', do: [[.1, (x) => race(x, {})]], until: idle, secs: 3, is: (x) => x.r.a.read === 80e6 && x.r.b.read === 8e6 },
    { t: 'A wider table', key: 1, s: '**Only the one by rows.** Its file has 800 MB now, and all of it is read. By columns it is still 8 MB.', do: [[.1, (x) => race(x, { cols: 100 })]], until: idle, secs: 3, is: (x) => x.r.a.read === 800e6 && x.r.b.read === 8e6,
      ask: { q: 'Now the table gets 90 more columns. The sum still needs only the price. Which file takes longer to read than before?', options: [{ t: 'Both of them', no: 'The column with the prices has not become longer.' }, 'Only the one by rows', { t: 'Only the one by columns', no: 'It reads the same 8 MB as before.' }], right: () => { const [a, b] = grown({}, { cols: 100 }); return a > 1 && b > 1 ? 0 : a > 1 ? 1 : 2; } } },
  ] },
  { name: 'Equal values, side by side', hook: 'A column holds only one kind of value. Can it be made smaller?', live: work, start: () => fresh({ view: 'fold', kind: 'came', old: 'came', mix: 1 }), steps: [
    { t: 'The countries of 240 orders', s: 'One column with 240 values, in the order they came. There are only six countries, again and again.', do: [[.1, (x) => { x.old = 'none'; x.mix = 0; }]], until: idle, secs: 1.8, is: (x) => KIND[x.kind].total === 240 && new Set(CAME.map((o) => o.country)).size === 6 },
    { t: 'Fold equal neighbours', key: 1, bad: 1, s: `**It gets bigger.** Equal neighbours are rare here, and every pair takes two places: ${KIND.tight.total} instead of 240.`, do: [[.2, (x) => turn(x, 'tight')]], until: idle, secs: 2, is: (x) => KIND[x.kind].total === folded(CAME.map((o) => o.country)) && KIND[x.kind].total > 240,
      ask: { q: 'Equal neighbours become one pair: the value, and how often it comes. Does this column get smaller?', options: [{ t: 'Yes, about half', no: 'For that, equal values would have to be neighbours more often.' }, { t: 'It stays about the same', no: 'Most values stand alone, and a pair takes two places.' }, 'No, it gets bigger'], right: () => { const n = folded(CAME.map((o) => o.country)) / 240; return n < .75 ? 0 : n < 1.25 ? 1 : 2; } } },
    { t: 'Sort first', key: 1, s: 'Sorted by country, six pairs are enough: **12 places** instead of 240. For a million orders it would be 12 as well.', do: [[.2, (x) => turn(x, 'came')], [1.4, (x) => turn(x, 'land')], [2.9, (x) => turn(x, 'six')]], until: idle, secs: 4.3, is: (x) => KIND[x.kind].total === 12 && folded(sorted(orders(5000, 9), 'country').map((o) => o.country)) === 12 },
    { t: 'The other columns', s: `Inside each country the orders are sorted by day, so the days fold too: ${DAY.total} places. The prices do not fold at all.`, do: [[.2, (x) => { x.old = x.kind; x.kind = 'six'; x.three = 1; x.mix = 0; x.ring('add'); }]], until: idle, secs: 1.9, is: () => folded(SORT.map((o) => o.day)) === DAY.total && DAY.total < 120 && folded(SORT.map((o) => o.price)) > 240 },
    { t: 'The answer is in the pair', key: 1, s: `How many orders came from Norway? One pair has the answer, **${NORWAY}**, and nothing has to be unfolded.`, do: [[.2, (x) => { x.three = 0; x.old = x.kind; x.mix = 0; }], [1.5, (x) => { x.pick = 'Norway'; x.ring('hit'); }]], until: idle, secs: 2.4, is: () => NORWAY === SHOP.filter((o) => o.country === 'Norway').length },
  ] },
  { name: 'New orders', hook: 'Columns are so good at reading. Why does the shop not use them as well?', live: work, start: () => fresh(), steps: [
    { t: 'One new order', key: 1, bad: 1, s: 'By rows it goes to the end, into **one block**. By columns its ten values go to ten places: **ten blocks** change.', do: [[.3, (x) => { x.shown = 11; x.write = 1; x.ring('add'); }], [.9, (x) => { write(x, 'a', [11], 1.1); write(x, 'b', [11], 1.1); }]], until: idle, secs: 2.6, is: (x) => x.f.a.got.size === 1 && x.f.b.got.size === 10 },
    { t: 'Collect them first', key: 1, s: '**Ten.** In memory the orders are turned into columns, and each column is written in one piece. By rows it is ten too.', do: [[.1, (x) => { calm0(x); x.first = 11; x.shown = 0; x.memory = 1; x.write = 1; }], ...all(10).map((i) => [.3 + i * .14, (x) => { x.shown = i + 1; x.ring('step', .3 + i * .05, 'soft'); }]), [2.1, (x) => { write(x, 'a', [21], 1.5); write(x, 'b', [11, 10], 1.5); }]], until: idle, secs: 4, is: (x) => x.f.a.got.size === 10 && x.f.b.got.size === 10,
      ask: { q: 'Ten more orders. This time the file by columns collects them in memory first. How many blocks are written for all ten?', options: [{ t: '100', no: 'That is ten for each order, without collecting.' }, 'Ten', { t: 'One', no: 'Every column has a place of its own.' }], right: () => [100, 10, 1].indexOf(touch(lay('columns', [11, 10]), new Set(all(10, 11)), EVERY).length) } },
    { t: 'Keep both', key: 1, s: 'TiDB keeps both files. The shop works with the rows, and a copy by columns follows a moment later for the reports.', do: [[.1, (x) => { calm0(x); Object.assign(x, { memory: 0, first: 12, shown: 10, write: 1 }); x.ring('add'); }], [.5, (x) => write(x, 'a', [22], .7)], [1.5, (x) => write(x, 'b', [11, 11], .7)], [2.8, (x) => { calm0(x); x.two = 1; x.q = { rows: new Set([16]), cols: EVERY }; const f = x.f.a; f.todo = touch(lay('rows', f.groups), x.q.rows, x.q.cols); f.next = .2; }], [3.6, (x) => { const f = x.f.b; x.q2 = { rows: new Set(all(22)), cols: new Set([PRICE]) }; f.todo = touch(lay('columns', f.groups), x.q2.rows, x.q2.cols); f.next = .1; }]], until: idle, secs: 5, is: (x) => x.f.a.got.size === 1 && x.f.b.got.size === 2 && sum(x.f.a.groups) === sum(x.f.b.groups) },
  ] },
];
export const story = proves(CHAPTERS);

/* ---------- the mission: may every column be sorted by itself? ---------- */
const RIGHT = tied(SIXTY), TORN = torn(SIXTY), both = (q) => [RIGHT, TORN].map((f) => answer(f, q)), ASKS = { sum: 'sum of the prices', count: 'number of orders', top: 'highest price' }, SQL = { sum: 'sum(price)', count: 'count(*)', top: 'max(price)' };

export default {
  id: 'oltp-vs-olap', rule: 'Rows keep an order together, columns keep the prices together. The question decides what is faster.', made: 'A simulation. Every value takes 8 bytes, and a disk is read in blocks',
  create({ ring, mini }) {
    const st = createStory(CHAPTERS, { ring }); let v = {}, Z = null;
    let typed = {};      // a query of somebody's own stays until they choose one again
    const run = (o = typed) => { const x = fresh({ free: 1 }); st.open(x, (x, dt) => { work(x, dt); if (idle(x) && (x.rest = (x.rest ?? 5) - dt) <= 0) { x.rest = 5; x.wt = 0; } }); race(x, { rows: v.rows, cols: v.cols, need: v.need, ask: v.ask, sort: v.sort === 'land', ...o }); };
    if (mini) { let n = 0; st.open(fresh(), (x, dt) => { work(x, dt); if (!idle(x) || (x.rest = (x.rest ?? 0) - dt) > 0) return; x.rest = 1.1; if (n++ % 2) seek(x, { rows: [(n * 3) % 10], cols: EVERY }); else seek(x, { rows: all(10), cols: [n % 4 === 1 ? PRICE : COUNTRY] }); }); }

    const scene = {
      chapters: st.chapters, follow: st.follow, tick: st.tick, get rest() { return st.rest; }, close: 'Rows for one order, columns for all of them. First ask what the question needs, then choose how the table lies on the disk.',
      facts() { const x = st.x; if (x.duel) return x.duel.map((a, i) => [i ? 'Sorted by itself' : 'The right answer', x.k >= 1 ? count(a.value) : '...']); if (x.view === 'fold') return [['Values', 240], ['Places', KIND[x.kind].total]]; if (x.view === 'wall') return [['By rows', size(x.r.a.read)], ['By columns', size(x.r.b.read)]]; return [['Blocks by rows', x.f.a.got.size], ['Blocks by columns', x.f.b.got.size]]; },

      lead: 'Choose a table and a question. Both files are read at the same speed, so the shorter way is done first.',
      knobs: [
        { kind: 'dial', id: 'cols', name: 'Columns', value: 10, list: [10, 20, 50, 100, 200] },
        { kind: 'dial', id: 'rows', name: 'Orders', value: 1e6, list: [1e4, 1e5, 1e6, 1e7, 1e8, 1e9], show: (n) => (n >= 1e9 ? `${n / 1e9} billion` : n >= 1e6 ? `${n / 1e6} million` : count(n)) },
        { kind: 'pick', id: 'ask', name: 'The question', value: 'sum', options: [['sum', 'add up prices'], ['land', 'only Norway'], ['one', 'open one order'], ['add', 'a new order']] },
        { kind: 'pick', id: 'need', name: 'Columns it needs', value: 1, options: [1, 2, 3, 5, 10].map((n) => [n, String(n)]) },
        { kind: 'pick', id: 'sort', name: 'The orders are stored', value: 'came', options: [['came', 'as they came'], ['land', 'sorted by country']] },
      ],
      own: { label: 'Your query', value: "sum(price) where color = 'red'", go: 'Run it', instead: ['ask', 'need'], run(text) { const t = text.toLowerCase().replace(/from\s+orders?/g, ' ').replace(/order\s+by/g, ' '), lit = COLS.map((c, i) => [c, i]).filter(([c]) => new RegExp(`\\b${c}s?\\b`).test(t.replace('count(', '('))).map(([, i]) => i); if (/order\s*=\s*\d/.test(t)) { run(typed = { ask: 'one', mine: 1 }); return ''; } if (/\*/.test(t) && !/\(\s*\*/.test(t)) lit.splice(0, 10, ...all(10)); if (!lit.length) return `Name a column of the orders: ${COLS.slice(2, 6).join(', ')}, price and so on.`; run(typed = { ask: 'sum', lit, need: lit.length, mine: 1 }); return ''; } },
      free(q) { v = { ...q }; typed = {}; run(); }, set(q, id) { if (['ask', 'need', '*'].includes(id)) typed = {}; v = { ...q }; run(); },
      press(id) { const { w } = st.x; return id === 'a' ? { name: 'The file by rows', what: `Order after order, each with all its ${w.cols} values. One block of 8 KB holds ${Math.floor(BLOCK / VALUE / w.cols)} orders.`, acts: [['Open one order', () => run({ ask: 'one' })]] } : { name: 'The file by columns', what: `First all order numbers, then all days, and so on. One block of 8 KB holds ${count(BLOCK / VALUE)} values of one column.`, acts: [['Add up the prices', () => run({ ask: 'sum', need: 1 })]] }; },
      tell() {
        const x = st.x, { w, r } = x, A = size(r.a.read), B = size(r.b.read), none = (1 - r.a.use / r.a.read) * 100, nothing = none > 99 && none < 100 ? 'over 99' : Math.round(none), to = (id, val, t) => [t, (d) => d.put(id, val)];
        if (w.ask === 'one') return { text: `By rows the order lies in **one block**. By columns its ${w.cols} values lie in **${w.cols} blocks**, each in another place.`, acts: [to('ask', 'sum', 'Add up the prices')] };
        if (w.ask === 'add') return { text: `By rows **one block** is written, by columns **${w.cols}**. So column stores collect many new orders first and write them together.`, acts: [to('ask', 'one', 'Open one order')] };
        if (w.ask === 'land' && w.sort) return { text: `All orders from Norway stand together, so by columns only their part is read: **${B}**. By rows, without an index, it is still **${A}**.`, acts: [to('sort', 'came', 'Not sorted')] };
        if (w.ask === 'land') return { text: `Norway can be anywhere. By columns the whole country column and the prices are read: **${B}**. By rows it is **${A}**.`, acts: [to('sort', 'land', 'Sort by country')] };
        if (w.need >= w.cols) return { text: `The question needs every column. Both files are read as a whole, ${A === B ? `**${A}**` : `**${A}** and **${B}**`}. Columns are ${A === B ? 'no' : 'little'} help here.`, acts: w.mine ? [] : [to('need', 1, 'Only one column')] };
        return { text: `${w.mine ? `Your query needs ${need(w).map((c) => COLS[c]).join(', ')}` : `The question needs ${plural(w.need, 'column')}`}: **${B}**, and by columns nothing else is read. By rows it is **${A}**, ${nothing}% of it for nothing.`, acts: w.mine ? [] : [...(w.cols < 100 ? [to('cols', 100, 'Take 100 columns')] : []), to('ask', 'one', 'Open one order')] };
      },
      meters() { const { w, r } = st.x; return [['Read by rows', size(r.a.read), r.a.read > r.b.read * 4], ['Read by columns', size(r.b.read), r.b.read > r.a.read], ['File by columns', size((w.rows * w.cols - (w.sort ? w.rows - 12 : 0)) * VALUE)]]; },
      spots: () => (Z?.a && st.x?.free ? [{ id: 'a', label: 'The file by rows', ...Z.a, round: 8 }, { id: 'b', label: 'The file by columns', ...Z.b, round: 8 }] : []),

      mission: {
        name: 'Sort them all?', say: 'Sorted columns fold best. But the orders can only be sorted by one column first. Or is there a way around it?', tempt: 'In a file by columns, every column stands alone. So sort **every column by itself**: then all of them have long runs, and nothing is lost.', goal: 'Find a question that gets a **wrong answer** from the file in which every column is sorted by itself.',
        knobs: [{ kind: 'pick', id: 'what', name: 'The question', value: 'sum', options: [['sum', 'sum of the prices'], ['count', 'number of orders'], ['top', 'highest price']] }, { kind: 'pick', id: 'land', name: 'For', value: '', options: [['', 'all countries'], ['France', 'France'], ['Norway', 'Norway'], ['Spain', 'Spain']] }],
        check(q) { const [a, b] = both(q), who = q.land || 'all countries', n = (t) => (q.what === 'count' ? count(t.value) : `$${count(t.value)}`); return a.value === b.value ? { ok: 'same', said: `${ASKS[q.what][0].toUpperCase()}${ASKS[q.what].slice(1)}, ${who}: **${n(a)}** from both files. Nothing is lost so far.` } : { ok: 'broken', said: `${ASKS[q.what][0].toUpperCase()}${ASKS[q.what].slice(1)}, ${who}: **${n(a)}** is right. The other file says **${n(b)}**. It adds up prices of other countries.`.replace('It adds up prices of other countries', q.what === 'top' ? 'It looks at prices of other countries' : 'It adds up prices of other countries') }; },
        watch: (q) => `Every bar is a price, and the colour under it is the country. Both files are asked for the ${ASKS[q.what]}${q.land ? `, ${q.land}` : ''}.`, hint: 'Some questions need one column, and some need two. What ties the price of an order to its country?',
        why: 'A file by columns does not say which values belong together. Only the place does: the fifth price belongs to the fifth country. If every column is sorted by itself, the orders are torn apart. So all columns share one order, and the first column of that order folds best.', breaks: { what: 'sum', land: 'Norway' },
      },
      stand(q) { st.open(fresh({ view: 'duel', duel: both(q), dq: q, k: 0 }), () => {}); },
      trial(q, instant) { st.play(fresh({ view: 'duel', duel: both(q), dq: q, k: 0 }), { live: (x, dt) => { const was = x.k; x.k = Math.min(1, x.k + dt / 2.4); if (Math.floor(was * 14) !== Math.floor(x.k * 14)) x.ring('step', .3 + x.k * .5, 'soft'); }, until: (x) => x.k >= 1, secs: 2.9 }, instant); },
      draw,
    };

    /* ---------- the picture ---------- */
    function draw(p) { const x = st.x; if (!x) return; Z = {}; ({ files, wall, fold, duel })[x.view](p, x); }
    const title = (p, t) => p.word('q', p.slim ? 6 : 18, p.slim ? 15 : 32, t, { size: p.slim ? 14 : 18, font: 'mono', color: PAPER, max: p.w - (p.slim ? 12 : 36) });

    /* the table, and the two files under it */
    function files(p, x) {
      const { w, h, slim: S, mini: M } = p, side = M ? 4 : S ? 5 : 18, W = w - side * 2, rh = S ? 9.2 : Math.min(26, (h - 222) / 10.4), ty = S ? 23 : 68, cw = W / 10, hs = M ? h * .37 : S ? 25 : 32, ya = M ? h * .08 : S ? h - 87 : h - 112, Y = { a: ya, b: ya + (M ? h * .47 : S ? 50 : 66) }, gap = M ? .8 : S ? 1.6 : 4, far = M ? 0 : S ? 5 : 14;
      const cellAt = (r, c) => [side + c * cw + 1, ty + (r - x.first) * rh, cw - 2, rh - (S ? 1 : 1.6)], shown = (r) => r >= x.first && r < x.first + x.shown;
      /* where every value stands in its file */
      const seats = (by, groups) => { const F = lay(by, groups), n = sum(groups) * 10 || 1, gs = F.length ? F.at(-1).g : 0, u = (W - gap * Math.max(0, F.length - 1) - far * gs) / n, m = new Map(), box = []; let at = side; F.forEach((b, i) => { if (i && b.g !== F[i - 1].g) at += far; box.push([at, u * b.cells.length]); b.cells.forEach(([r, c], j) => m.set(r * 10 + c, [at + j * u, u, i])); at += u * b.cells.length + gap; }); return { m, box, u }; };
      const F = Object.fromEntries(Object.entries(x.f).map(([k, f]) => [k, { f, now: seats(BY[k], f.groups), was: f.u < 1 && sum(f.was) ? seats(BY[k], f.was) : null, old: f.u < 1 ? sum(f.was) : 1e9, slide: ease(f.u * 2.2), order: lay(BY[k], f.groups).flatMap((b) => b.cells) }]));
      const tint = (c, r) => blend(HUE[c], DARK, r % 2 ? .16 : 0), qa = (k) => (k === 'b' && x.q2) || x.q, wants = (k, r, c) => { const q = qa(k); return q && q.rows.has(r) && q.cols.has(c); }, busy = !!(x.q || x.q2);

      if (!M) {
        title(p, x.memory ? 'in memory: ten new orders' : x.write ? 'insert into orders ...' : x.two ? (S ? `order = ${FEW[16].order}${x.q2 ? ', sum(price)' : ''}` : `select * where order = ${FEW[16].order}`) : x.q ? (x.q.rows.size === 1 ? `select * ${S ? '' : 'from orders '}where order = ${FEW[ONE].order}` : 'select sum(price) from orders') : 'orders');
        if (x.q2 && !S) p.word('q2', w - side, 32, 'select sum(price)', { size: 18, font: 'mono', color: PAPER, align: 'right' });
        if (!S) COLS.forEach((c, i) => p.word('h' + i, side + i * cw + cw / 2, ty - 8, c, { size: 14.5, align: 'center', color: busy && x.q?.rows.size > 1 && x.q.cols.has(i) ? YELLOW : SUB, weight: 600 }));
      }
      p.raw((g) => {
        /* thin lines from the values that are needed to their places */
        if (!M && busy) for (const k of 'ab') { const q = qa(k), { f, now } = F[k]; if (!q || (x.two && ((k === 'a') !== (q === x.q)))) continue; for (const r of q.rows) for (const c of q.cols) { const s = now.m.get(r * 10 + c); if (!s || !f.got.has(s[2]) || !shown(r)) continue; const [a, b, W1, H1] = cellAt(r, c), x1 = a + W1 / 2, y1 = b + H1, x2 = s[0] + s[1] / 2, y2 = Y[k]; g.strokeStyle = css(YELLOW, .34); g.lineWidth = S ? .8 : 1.3; g.beginPath(); g.moveTo(x1, y1); g.bezierCurveTo(x1, lerp(y1, y2, .5), x2, lerp(y1, y2, .45), x2, y2); g.stroke(); } }
        /* the table */
        if (!M) for (let i = 0; i < x.shown; i++) { const r = x.first + i, o = FEW[r], fresh1 = x.write && r >= (x.memory ? 11 : sum(x.f.b.was)); for (let c = 0; c < 10; c++) { const [a, b, W1, H1] = cellAt(r, c), on = wants('a', r, c) || (x.q2 && wants('b', r, c)); g.fillStyle = css(on ? YELLOW : fresh1 ? blend(BLUE, DARK, .22) : busy ? blend(tint(c, r), DARK, .42) : tint(c, r)); g.beginPath(); g.roundRect(a, b, W1, H1, S ? 1.5 : 3); g.fill(); if (!S) { g.font = `${on || fresh1 ? 650 : 500} ${Math.min(15, H1 * .84)}px Archivo, system-ui, sans-serif`; g.textAlign = 'center'; g.fillStyle = on || fresh1 ? css(INK) : css(PAPER, busy ? .82 : .95); g.fillText(String(o[COLS[c]]), a + W1 / 2, b + H1 / 2 + 5.1); } } }
        /* the files: empty places, then every value where it belongs, or on its way */
        for (const k of 'ab') {
          const { f, now, was, old, slide, order } = F[k], y = Y[k], tot = order.length; for (const [i, [a, W1]] of now.box.entries()) { const from = was?.box[i]?.[0] ?? a, w0 = was?.box[i]?.[1] ?? W1; if (was && !was.box[i] && f.u < .5) continue; g.fillStyle = css(SLOT); g.beginPath(); g.roundRect(lerp(from, a, slide) - 1, y - 2, lerp(w0, W1, slide) + 2, hs + 4, M ? 1 : 3); g.fill(); }
          let fly = 0; const late = order.filter(([r]) => r >= old).length;
          for (const [r, c] of order) {
            const [a, u, block] = now.m.get(r * 10 + c), got = f.got.has(block), q = qa(k), mine = wants(k, r, c), g1 = M ? 0 : Math.min(u * .16, 1.4); let X = a, Yy = y, W1 = u, H1 = hs;
            if (was && r < old) { const [a0, u0] = was.m.get(r * 10 + c); X = lerp(a0, a, slide); W1 = lerp(u0, u, slide); }
            if (r >= old) { const s = ease(clamp((f.u - fly++ / late * .55) / .45)); if (s <= 0) continue; if (s < 1 && shown(r)) { const [a0, b0, w0, h0] = cellAt(r, c); X = lerp(a0, a, s); Yy = lerp(b0, y, s); W1 = lerp(w0 - (S ? 1 : 3), u, s); H1 = lerp(h0 - (S ? .6 : 2), hs, s); } }
            const neu = x.write && (r >= old || (got && r >= sum(f.was))); g.fillStyle = css(neu ? BLUE : q && got && !x.write ? (mine ? YELLOW : WASTE) : (busy || x.write) && !M ? blend(tint(c, r), DARK, .45) : tint(c, r)); g.fillRect(X + g1 / 2, Yy, Math.max(.6, W1 - g1), H1);
          }
          for (const i of f.got) { const [a, W1] = now.box[i] || []; if (a === undefined) continue; g.strokeStyle = css(x.write ? BLUE : YELLOW); g.lineWidth = M ? 1 : S ? 1.4 : 2; g.beginPath(); g.roundRect(a - 1.5, y - 2.5, W1 + 3, hs + 5, M ? 1.5 : 4); g.stroke(); }
        }
      });
      for (const k of 'ab') { const { f, now } = F[k], b = now.box[f.head]; if (b && f.todo.length) p.light(b[0] + b[1] / 2, Y[k] + hs / 2, M ? 16 : S ? 26 : 46, YELLOW, .5); }
      if (M) return;
      for (const k of 'ab') { const { f } = F[k], n = f.got.size, y = Y[k] - (S ? 7 : 10); p.word('n' + k, side, y, k === 'a' ? 'by rows' : 'by columns', { size: S ? 14 : 16.5, weight: 650, color: PAPER }); if (n) p.word('c' + k, w - side, y, `${plural(n, 'block')} ${x.write ? 'written' : 'read'}`, { size: S ? 14.5 : 19, weight: 750, align: 'right', color: x.write ? BLUE : YELLOW }); }
    }

    /* a table of any size: the area of a wall is the whole file, and what is read lights up */
    function wall(p, x) {
      const { w, h, slim: S } = p, side = S ? 5 : 18, gapW = S ? 12 : 44, ww = (w - side * 2 - gapW) / 2, top = S ? 46 : 84, foot = S ? 28 : 52, wh = h - top - foot, nx = S ? 12 : 20, ny = Math.max(S ? 6 : 10, Math.round(wh / (ww / nx))), tw = ww / nx, th = wh / ny, N = nx * ny, o = x.w, R = { a: { x: side, y: top, w: ww, h: wh }, b: { x: side + ww + gapW, y: top, w: ww, h: wh } }, lit = need(o), dots = o.ask === 'one' || o.ask === 'add', speed = N / RACE, done = x.wt * speed; Z = R;
      const band = N / o.cols, small1 = o.sort ? .02 : 1, part = o.ask === 'land', nor = [4 / 6, 5 / 6];
      title(p, o.ask === 'one' ? `select * where order = 4705` : o.ask === 'add' ? 'insert into orders ...' : part ? `select sum(price) where country = 'Norway'` : o.mine ? `select ${lit.map((c) => COLS[c]).join(', ')}` : o.need > 1 ? `${o.need} of ${o.cols} columns` : 'select sum(price) from orders');
      const rect = (g, r, u0, u1, col) => { for (let i = Math.floor(u0 + 1e-6); i < u1 - 1e-6; i++) { const a = Math.max(u0, i) - i, b = Math.min(u1, i + 1) - i; if (b <= a) continue; g.fillStyle = col; g.fillRect(r.x + (i % nx + a) * tw + .5, r.y + Math.floor(i / nx) * th + .5, Math.max(.35, (b - a) * tw - (b - a > .9 ? 1 : 0)), th - 1); } };
      for (const k of 'ab') p.plate('w' + k, R[k].x - 4, R[k].y - 4, ww + 8, wh + 8, { fill: [10, 16, 24], see: .95, r: S ? 5 : 8 });
      p.raw((g) => {
        /* by rows: every little square holds whole orders, so every square has a bit of each column */
        const ra = R.a, show = Math.min(o.cols, 10), read = dots ? 0 : Math.min(N, done), hues = HUE.map((c) => css(blend(c, DARK, dots ? .4 : .5))), waste = css(blend(WASTE, DARK, .28)), yel = css(YELLOW);
        for (let i = 0; i < N; i++) { const a = ra.x + (i % nx) * tw + .5, b = ra.y + Math.floor(i / nx) * th + .5, W1 = tw - 1, H1 = th - 1; if (i < read) { g.fillStyle = waste; g.fillRect(a, b, W1, H1); g.fillStyle = yel; const m = part ? 1 / 6 : 1; for (const c of part ? [PRICE] : lit) g.fillRect(a + W1 * c / o.cols, b + (part ? H1 * ((i * 5) % 6) / 6 : 0), Math.max(.3, W1 / o.cols), H1 * m); } else for (let c = 0; c < show; c++) { g.fillStyle = hues[c]; g.fillRect(a + W1 * c / show, b, W1 / show, H1); } }
        /* by columns: one band after the other, and only the bands that are needed are read */
        const rb = R.b; for (let c = 0; c < o.cols; c++) { const u0 = c * band, u1 = u0 + (c === COUNTRY ? band * small1 : band); rect(g, rb, u0, u1, hues[c % 10]); }
        if (!dots) { let left = done; const list = part ? [COUNTRY, PRICE] : lit; for (const c of list) { if (left <= 0) break; const u0 = c * band; if (part && o.sort) { if (c === COUNTRY) { rect(g, rb, u0, u0 + band * small1, yel); continue; } const a = u0 + band * nor[0], b = u0 + band * nor[1]; rect(g, rb, a, Math.min(b, a + left), yel); left -= b - a; continue; } const e = Math.min(band, left); if (part && c === PRICE) { rect(g, rb, u0, u0 + e, waste); for (let i = 0; i < 24; i++) { const a = u0 + band * (i + (i * 7 % 5) / 6) / 24; if (a < u0 + e) rect(g, rb, a, Math.min(u0 + e, a + band / 144), yel); } } else rect(g, rb, u0, u0 + (o.sort && c === COUNTRY ? Math.min(e, band * small1) : e), yel); left -= band; } }
        else { const col = o.ask === 'add' ? BLUE : YELLOW, f = o.ask === 'add' ? .995 : .37, n = Math.min(1, x.wt / .8), dot = (r, u, z) => { const a = r.x + (u % nx) * tw, b = r.y + Math.floor(u / nx) * th; g.fillStyle = css(col); g.beginPath(); g.roundRect(a - z / 2, b + 1.5, z, th - 3, 1.5); g.fill(); }; const z = S ? 3 : 5; dot(ra, N * f, z); for (let c = 0; c < o.cols * n; c++) dot(rb, Math.min(N - .01, (c + f) * band), o.cols > 50 ? z * .6 : z); }
      });
      if (dots) { const f = o.ask === 'add' ? .995 : .37, col = o.ask === 'add' ? BLUE : YELLOW, at = (r, u) => [r.x + (u % nx) * tw, r.y + (Math.floor(u / nx) + .5) * th]; p.light(...at(R.a, N * f), S ? 12 : 24, col, .7); if (o.cols <= 50) for (let c = 0; c < o.cols * Math.min(1, x.wt / .8); c++) p.light(...at(R.b, Math.min(N - .01, (c + f) * band)), S ? 9 : 18, col, .5); }
      else if (x.wt < x.last) { const i = Math.min(N - 1, done); if (done < N) p.light(R.a.x + (i % nx) * tw, R.a.y + (Math.floor(i / nx) + .5) * th, S ? 22 : 44, YELLOW, .5); }
      for (const k of 'ab') { const r = R[k], total = x.r[k].read, n = dots ? total : Math.min(total, x.whole * done / N), less = total <= x.r[k === 'a' ? 'b' : 'a'].read; p.word('n' + k, r.x, r.y - (S ? 10 : 15), k === 'a' ? 'by rows' : 'by columns', { size: S ? 14 : 18, weight: 650, color: PAPER }); p.word('c' + k, r.x + r.w, r.y - (S ? 10 : 15), size(n), { size: S ? 15 : 25, weight: 780, align: 'right', color: o.ask === 'add' && less ? BLUE : less ? YELLOW : CORAL }); }
      if (!S && !dots && (o.cols <= 10 || (o.cols <= 20 && (part || lit.length < 3)))) for (const c of part ? [COUNTRY, PRICE] : lit) { const r = R.b, piece = part && o.sort && c === PRICE, u = (c + (piece ? nor[1] : .5)) * band, end = (u % nx) * tw, side1 = piece && end < ww - 60; p.word('bd' + c, piece ? r.x + (side1 ? end + 9 : ((c + nor[0]) * band % nx) * tw - 9) : r.x + ww / 2, r.y + (Math.floor((piece ? u - .01 : u) / nx) + .5) * th + 5.5, o.sort && c === COUNTRY ? 'country, folded: 6 pairs' : COLS[c], { size: 16, weight: 700, align: piece ? (side1 ? 'left' : 'right') : 'center', color: PAPER }); }
      const y = h - (S ? 7 : 16), W2 = S ? 14 : 16; [[o.ask === 'add' ? BLUE : YELLOW, o.ask === 'add' ? 'written' : 'needed'], ...(dots ? [] : [[WASTE, S ? 'for nothing' : 'read for nothing']])].reduce((a, [c, t], i) => { p.bar('l' + i, a, y - W2 * .74, W2 * .74, W2 * .74, { color: c, r: 2.5 }); p.word('lt' + i, a + W2 * 1.05, y, t, { size: W2, color: PAPER }); return a + W2 * 1.6 + p.text(t, W2) + W2; }, side);
      p.word('lx', w - side, y, `${o.rows >= 1e9 ? `${o.rows / 1e9} billion` : o.rows >= 1e6 ? `${o.rows / 1e6} million` : count(o.rows)} orders, ${o.cols} columns`, { size: W2, align: 'right', color: PAPER });
    }

    /* one column as a line of values, and what is left of it when equal neighbours are folded into pairs. The length of the line is the room it takes */
    function fold(p, x) {
      const { w, h, slim: S } = p, side = S ? 5 : 18, U = 30, W = w - side * 2, uw = W / U, top = S ? 26 : 56, lh = Math.min(S ? 12.4 : 99, (h - top - (S ? 28 : 50)) / 14), three = x.three ? ease(x.mix) : x.old === x.kind && x.kind === 'six' && !x.pick ? 1 - ease(x.mix) : 0, pos = (u, y0 = 0) => [side + (u % U) * uw, top + y0 + Math.floor(u / U) * lh], hd = Math.min(S ? 20 : 34, (h - top - (S ? 7 : 12) - lh * 12) / 3) * three;
      const A = KIND[x.old], B = KIND[x.kind], m = x.mix, nums = uw > 17, g0 = Math.min(1.6, uw * .12), y1 = lh + hd * 2, y2 = y1 + lh * 3 + hd, end = top + lh * 8;
      title(p, x.three ? 'sorted by country, then by day' : x.kind === 'came' || x.kind === 'tight' ? 'country, as the orders came' : 'country, sorted');
      p.raw((g) => {
        const pairs = (L, a, y0) => { for (const [u, k] of L.pairs) { const [X, Y] = pos(u, y0), over = u >= 240 && L === KIND.tight; g.globalAlpha = a; g.fillStyle = css(over ? [112, 50, 44] : [30, 44, 60]); g.fillRect(X, Y + g0, uw - g0, lh - g0 * 2); if (nums) { g.fillStyle = css(PAPER); g.font = `650 ${Math.min(15.5, lh * .7)}px Archivo, system-ui, sans-serif`; g.textAlign = 'center'; g.fillText(k, X + uw / 2 - g0 / 2, Y + lh / 2 + 5.4); } } g.globalAlpha = 1; };
        /* where the column ended before it was folded */
        if (x.kind === 'six' || x.kind === 'tight') { g.globalAlpha = ease(m) * (1 - three); g.strokeStyle = css(PAPER, .55); g.setLineDash([5, 5]); g.lineWidth = S ? 1.1 : 1.5; g.strokeRect(side - 2, top - 2, W + 3, lh * 8 + 4); g.setLineDash([]); g.globalAlpha = 1; }
        if (A && m < 1 && x.old !== x.kind) pairs(A, 1 - ease(m * 2), 0);
        const list = x.kind === 'came' || x.kind === 'tight' || x.old === 'came' ? CAME : SORT; list.forEach((o, i) => {
          const to = pos(B.at.get(o.nr), hd), col = LAND[o.country], dim = x.pick && o.country !== x.pick; let X = to[0], Y = to[1], a = 1; if (m < 1 && x.old === 'none') { const s = ease(clamp(m * 2.2 - i / 240 * 1.2)); a = s; Y -= (1 - s) * 16; } else if (m < 1 && A && x.old !== x.kind) { const s = ease(clamp(m * 1.7 - (i % U) / U * .7)), q = pos(A.at.get(o.nr), hd); X = lerp(q[0], X, s); Y = lerp(q[1], Y, s); }
          g.globalAlpha = a; g.fillStyle = css(x.pick === o.country ? YELLOW : dim ? blend(col, DARK, .5) : col); g.fillRect(X, Y + g0, uw - g0, lh - g0 * 2); }); g.globalAlpha = 1;
        if (B.pairs.length) pairs(B, x.old === x.kind ? 1 : ease(clamp(m * 2 - 1)), hd);
        /* two more columns of the same orders */
        if (three > .02) { g.globalAlpha = three; SORT.forEach((o) => { const [X, Y] = pos(DAY.at.get(o.nr), y1); g.fillStyle = css(blend([40, 92, 104], [92, 168, 176], 'MonTueWedThuFriSatSun'.indexOf(o.day) / 18)); g.fillRect(X, Y + g0, uw - g0, lh - g0 * 2); const [X2, Y2] = pos(COST.at.get(o.nr), y2); g.fillStyle = css(blend([92, 58, 50], [196, 128, 104], o.price / 99)); g.fillRect(X2, Y2 + g0, uw - g0, lh - g0 * 2); }); pairs(DAY, three, y1); }
      });
      if (three > .5) { const z = S ? 14 : 17; [['country, sorted first', B.total, hd], ['day, sorted second', DAY.total, y1], ['price, not sorted', COST.total, y2]].forEach(([t, n, y], i) => { p.word('t' + i, side, top + y - (S ? 4 : 8), t, { size: z, weight: 650, color: PAPER }); p.word('tn' + i, w - side, top + y - (S ? 4 : 8), `${n} places`, { size: z, weight: 700, align: 'right', color: n < 240 ? YELLOW : PAPER }); }); return; }
      if (x.three) return;
      /* the names of the colours, and the six pairs once more, large enough to read */
      const c = S ? 2 : 3, six = x.kind === 'six' && (m > .7 || x.old === x.kind), bh = (lh * 6.4 - (S ? 6 : 34)) / (S ? 3 : 2);
      if (six) B.pairs.forEach(([, k, v], i) => { const bw = (W - (S ? 12 : 40)) / c, on = x.pick === v; p.cell('six' + i, side + (S ? 6 : 20) + (i % c) * bw + (S ? 2 : 7), top + lh * 1.35 + Math.floor(i / c) * (bh + (S ? 1.5 : 12)), bw - (S ? 4 : 14), bh - (S ? 1 : 0), `${v}  ${k}`, { tint: LAND[v], size: S ? 15 : 26, weight: 700, warm: on ? 1 : 0, dim: x.pick && !on ? .6 : 0, flat: S, r: S ? 4 : 8 }); });
      else if (x.kind === 'came') LANDS.forEach((v, i) => { const n = S ? 3 : 6, bw = W / n, z = S ? 14 : 19, X = side + (i % n) * bw, Y = end + (S ? 22 : 46) + Math.floor(i / n) * 20; p.bar('lg' + i, X, Y - z * .78, z * .85, z * .85, { color: LAND[v], r: 3 }); p.word('lgt' + i, X + z * 1.25, Y, v, { size: z, color: PAPER, weight: 600 }); });
      const n = m < .5 && KIND[x.old] ? KIND[x.old].total : B.total, z = n > 240 ? (S ? 17 : 27) : S ? 24 : 44, y = n > 240 ? h - (S ? 7 : 16) : h - (S ? 12 : 34); p.word('n', side, y, `${n} places`, { size: z, weight: 780, color: n > 240 ? CORAL : n < 240 ? YELLOW : PAPER }); if (n !== 240) p.word('nb', w - side, y, 'before: 240', { size: S ? 14.5 : 20, align: 'right', color: PAPER });
    }

    /* the mission: the same question to a file in one order, and to one where every column was sorted by itself */
    function duel(p, x) {
      const { w, h, slim: S } = p, side = S ? 5 : 18, W = w - side * 2, top = S ? 24 : 50, ph = (h - top - (S ? 4 : 10)) / 2, uw = W / 60, q = x.dq, unit = (v) => (q.what === 'count' ? count(v) : `$${count(v)}`), names = ['all columns in one order', 'every column sorted by itself'];
      title(p, `select ${SQL[q.what]}${q.land ? ` where country = '${q.land}'` : ''}`);
      [RIGHT, TORN].forEach((f, i) => {
        const y = top + i * ph, a = x.duel[i], on = new Set(a.at), k = x.k * 60, wrong = x.k >= 1 && i && a.value !== x.duel[0].value, base = y + ph - (S ? 17 : 26), hb = ph - (S ? 38 : 62), so = answer({ land: f.land.slice(0, k), price: f.price }, q).value;
        p.word('m' + i, side, y + (S ? 13 : 20), names[i], { size: S ? 14 : 17, weight: 650, color: PAPER }); p.word('mv' + i, w - side, y + (S ? 13 : 22), x.k > 0 && so > 0 ? unit(so) : '', { size: S ? 16 : 27, weight: 780, align: 'right', color: wrong ? CORAL : YELLOW });
        p.raw((g) => { f.land.forEach((l, j) => { const X = side + j * uw, H = hb * (.08 + .92 * f.price[j] / 99), hit = on.has(j) && j < k, far = q.land && !on.has(j); g.fillStyle = css(hit ? (q.what === 'count' ? blend(HUE[8], [255, 255, 255], .1) : wrong ? CORAL : YELLOW) : blend(HUE[8], DARK, far ? .5 : .1)); g.beginPath(); g.roundRect(X + uw * .1, base - H, uw * .8, H, [Math.min(3, uw * .3), Math.min(3, uw * .3), 0, 0]); g.fill(); g.fillStyle = css(hit ? blend(LAND[l], [255, 255, 255], .28) : blend(LAND[l], DARK, far ? .45 : .05)); g.fillRect(X + .4, base + 3, uw - .8, S ? 11 : 16); }); if (x.k > 0 && x.k < 1) { const X = side + x.k * W; g.fillStyle = css(YELLOW, .8); g.fillRect(X - 1, base - hb, 2, hb + (S ? 14 : 19)); } });
      });
    }
    return scene;
  },
};
