/* Database indexes: a wall of table pages, and next to it the index, a sorted copy of one or two columns. A query runs, and every page it reads is
   counted. The tables, the indexes and the planner are in run/sims/planner.js, the indexes are real B+ trees (run/sims/btree.js). */
import { createStory, proves, air, small } from '../kit.js';
import { clamp, lerp, ease, css, blend, count, YELLOW, BLUE, CORAL, PAPER, SUB, INK } from '../pen.js';
import { Table, Index, LANDS, ways, plan, spread, fits } from '../sims/planner.js';

const TINT = { France: [96, 82, 158], Germany: [48, 92, 140], Italy: [142, 84, 108], Malta: [112, 98, 78], Norway: [66, 104, 62], Spain: [40, 104, 100] }, PLAIN = [58, 84, 112], DARK = [15, 23, 32];
const ALL = ['name', 'country', 'age'], TABLE = new Table(), made = new Map(), index = (cols, T = TABLE) => { if (T !== TABLE) return new Index(T, cols.split(',')); if (!made.has(cols)) made.set(cols, new Index(T, cols.split(','))); return made.get(cols); };
const P = TABLE.pages, THIRTY = [30, 30], rowsOf = (q, T = TABLE) => T.rows.filter((r) => fits(r, q));

/* ---------- what takes time: a light goes from page to page, and from every entry that fits to its row ---------- */
const fresh = (o = {}) => ({ T: TABLE, ix: [], q: {}, need: ALL, read: new Set(), seen: new Set(), lit: new Set(), found: new Set(), count: 0, how: '', job: null, build: 1, known: {}, ...o });
const wipe = (x) => Object.assign(x, { read: new Set(), seen: new Set(), lit: new Set(), found: new Set(), count: 0, how: '', only: 0, show: null, job: null }), idle = (x) => !x.job && x.build >= 1;
const build = (x, ...cols) => { wipe(x); x.ix = cols.map((c) => index(c, x.T)); x.build = 0; x.known = {}; x.ring('add'); };
/* takes one way: the one that the planner picks, or the one that is asked for */
function take(x, how) {
  const all = ways(x.T, x.ix, x.q, x.need), w = how === 'table' ? all[0] : how ? all.slice(1).sort((a, b) => a.cost - b.cost).find((a) => how === 'index' || a.how === how) || all[0] : plan(x.T, x.ix, x.q, x.need); wipe(x); const l = []; let t = .1, from = 'q'; const ix = x.ix[w.ix], hits = new Set(w.hits);
  const gap = Math.min(.36, 1.7 / Math.max(1, w.leaves.length)); for (const p of w.leaves) { const to = `p${w.ix}:${p.id}`; l.push({ at: t, page: p, ix: w.ix, from, to, hits }); from = to; t += gap; } t += w.leaves.length ? .25 : 0;
  if (w.how === 'table') w.tabs.forEach((n) => l.push({ at: t += 2 / w.tabs.length, tab: n })); else if (!w.only) { const g = Math.min(.16, 1.9 / Math.max(1, w.hits.length)); for (const k of w.hits) { const r = ix.row.get(k); l.push({ at: t += g, tab: x.T.page(r), id: r.id, from: `e${w.ix}:${k}`, to: `r${r.id}` }); } }
  x.job = { l, i: 0, t: 0 }; x.how = w.how; x.only = w.only; x.cost = w.cost;
}
function land(x, v) {
  if (v.page) { x.seen.add(`${v.ix}:${v.page.id}`); x.count++; if (v.page.leaf) for (const k of v.page.keys) if (v.hits.has(k)) x.lit.add(k); x.ring('step', .85 - Math.min(.5, x.count * .1)); return; }
  if (!x.read.has(v.tab)) { x.read.add(v.tab); x.count++; if (x.how === 'table' ? x.count % 6 === 0 : x.read.size < 12 || x.count % 4 === 0) x.ring('step', .2 + x.count / x.T.pages * .6, 'soft'); } if (v.id) { if (fits(x.T.rows[v.id - 1], x.q)) x.found.add(v.id); } else for (const r of x.T.on(v.tab)) if (fits(r, x.q)) x.found.add(r.id);
}
function work(x, dt) {
  if (x.build < 1) { x.build = Math.min(1, x.build + dt / 1.5); if (x.build >= 1) x.ring('hit'); } const j = x.job; if (!j || x.build < 1) return; j.t += dt;
  while (j.i < j.l.length && j.t >= j.l[j.i].at) { const v = j.l[j.i++]; if (v.from) x.send(v.from, v.to, '', { secs: v.page ? .22 : .4, tint: YELLOW, then: (x) => land(x, v) }); else land(x, v); }
  if (j.i >= j.l.length && !x.air.length) { x.job = null; x.known[x.how === 'table' ? 'table' : 'index'] = x.count; x.ring('hit'); }
}

/* ---------- writing: the table, and then every index ---------- */
const FIVE = ['id', 'name', 'country', 'age', 'country,age'];
const books = () => { const T = new Table(); return fresh({ T, write: 1, ix: [], q: null }); };
const change = (x) => { x.read = new Set(); x.seen = new Set(); x.lit = new Set(); x.found = new Set(); x.count = 0; };
const said = (r) => `('${r.name}', '${r.country}', ${r.age})`;
function add(x, row) {
  change(x); x.sql = ['insert', said(row)]; const r = { ...row, id: x.T.rows.length + 1 }; x.T.rows.push(r); x.read.add(x.T.page(r)); x.found.add(r.id); x.count++; x.ring('add');
  x.ix.forEach((ix, i) => { const { path } = ix.put(r), k = ix.key(r), p = path.at(-1); x.send(`r${r.id}`, `e${i}:${k}`, '', { secs: .75 + i * .16, tint: BLUE, then: (x) => { x.seen.add(`${i}:${p.id}`); x.lit.add(k); x.count++; x.ring('step', .3 + i * .15); } }); }); return r;
}
const NEW = { name: 'Nora', country: 'Spain', age: 41 };

/* ---------- a table with 100 rows on a page, and one with 200 countries ---------- */
const REAL = new Table({ rows: 6000, per: 100, german: .02, seed: 9 }), realPages = [...new Set(rowsOf({ country: 'Germany' }, REAL).map((r) => REAL.page(r)))], MANY = new Table({ lands: 200 }), manyIx = new Index(MANY, ['country', 'age']), jump = (T, ix) => ways(T, [ix], { age: THIRTY }, []).find((w) => w.how === 'skip').cost;
const cost = (cols, q, need = ALL, how = '') => ways(TABLE, [index(cols)], q, need).find((w) => (how ? w.how === how : w.how !== 'table')).cost, near = (v, list) => list.map((q, i) => [Math.abs(v - q), i]).sort((a, b) => a[0] - b[0])[0][1], pct = (v) => `${v < .1 && v > 0 ? +(v * 100).toFixed(1) : Math.round(v * 100)}%`;
/* in how many places of the index do the entries of a query stand? */
const places = (ix, q) => { const on = ix.tree.keys.map((k) => fits(ix.row.get(k), q)); return on.filter((v, i) => v && !on[i - 1]).length; }, NORWAY = rowsOf({ country: 'Norway' }), LIE = new Set(NORWAY.map((r) => TABLE.page(r))).size;

/* ---------- the story ---------- */
const CHAPTERS = [
  { name: 'Where is Mara?', hook: `${TABLE.rows.length} customers on ${P} pages, in the order they came. How do you find one of them?`, live: work, start: () => fresh({ q: { name: 'Mara' }, plain: 1 }), steps: [
    { t: 'Read everything', s: `Nobody knows where Mara lies, or whether there are two of her. So the database reads **all ${P} pages**.`, do: [[.2, (x) => take(x, 'table')]], until: idle, is: (x) => x.count === P && x.found.size === 1 },
    { t: 'A sorted copy', s: 'An index is a second, smaller copy: only the names, in order, and next to each name the place of its row.', do: [[.2, (x) => build(x, 'name')]], until: idle, secs: 1.8, is: (x) => { const l = x.ix[0].tree.keys; return l.length === TABLE.rows.length && l.every((k, i) => !i || l[i - 1] < k); } },
    { t: 'Three pages', key: 1, s: `One page shows the way, the next one has the name, and the third one has the row. **3 pages** instead of ${P}.`, do: [[.2, (x) => take(x)]], until: idle, is: (x) => x.count === 3 && x.seen.size === 2 && x.found.size === 1 },
    { t: 'Everybody from Norway', s: `Now an index on the country. The ${NORWAY.length} entries for Norway stand together, but their rows lie on **${LIE} pages**.`, do: [[.1, (x) => { x.q = { country: 'Norway' }; x.plain = 0; build(x, 'country'); }], [1.9, (x) => take(x, 'index')]], until: idle, secs: 2.4, is: (x) => x.read.size === LIE && x.found.size === NORWAY.length && places(x.ix[0], x.q) === 1 },
  ] },
  { name: 'Too many rows', hook: 'For Norway the index was a bargain. What if half of all rows match?', live: work, start: () => fresh({ q: { country: 'Germany' }, ix: [index('country')] }), steps: [
    { t: 'Everybody from Germany', key: 1, bad: 1, s: `**About 70.** First 10 pages of the index, and then every page of the table. The table alone would be ${P}.`, do: [[.2, (x) => take(x, 'index')]], until: idle, is: (x) => x.count === 70 && x.seen.size === 10 && x.read.size === P,
      ask: { q: `Half of all customers live in Germany. The table has ${P} pages. How many are read with the index?`, options: [{ t: 'About 30', no: 'Half of the rows are not half of the pages. They lie everywhere.' }, { t: 'About 45', no: 'With 8 rows on a page, each page has somebody from Germany.' }, 'About 70'], right: () => near(cost('country', { country: 'Germany' }), [30, 45, 70]) } },
    { t: 'The planner counts first', s: 'Before a query runs, the planner estimates both ways and takes the cheaper one. Here it leaves the index alone.', do: [[.2, (x) => take(x)]], until: idle, is: (x) => x.how === 'table' && plan(x.T, x.ix, x.q).how === 'table' },
    { t: 'Pages of real size', key: 1, s: `**On about ${Math.round(spread(.02, 100) * 100)}%.** With 100 rows on a page, nearly every page has at least one of them. An index is for few rows.`, do: [[.1, (x) => { wipe(x); x.T = REAL; x.ix = []; x.known = {}; x.dots = 1; }], [.9, (x) => { x.job = { l: realPages.map((n, i) => ({ at: i * .035, tab: n })), i: 0, t: 0 }; x.how = 'dots'; }]], until: idle, secs: 1.6, is: (x) => x.read.size === realPages.length && Math.abs(realPages.length / REAL.pages - spread(.02, 100)) < .01,
      ask: { q: 'Real pages often have 100 rows. A query wants 2% of the rows. On how many pages of the table do they lie?', options: [{ t: 'On about 2%', no: 'Only if they lay next to each other.' }, { t: 'On about 20%', no: 'It is much worse.' }, 'On about 87%'], right: () => near(spread(.02, 100), [.02, .2, .87]) } },
    { t: 'Do not go to the table', key: 1, s: `The query only wants the average age. With country **and age** in the index, ${cost('country,age', { country: 'Germany' }, ['age'])} pages are enough: a covering index.`, do: [[.1, (x) => { x.dots = 0; x.T = TABLE; x.need = ['age']; build(x, 'country,age'); }], [1.9, (x) => take(x)]], until: idle, secs: 2.4, is: (x) => x.how === 'only' && x.count === 10 && !x.read.size },
  ] },
  { name: 'Left first', hook: 'An index on country and age is sorted by the country first. Which queries does that help?', live: work, start: () => fresh({ reg: 1, need: [], q: { country: 'France', age: THIRTY }, ix: [index('country,age')] }), steps: [
    { t: 'France, age 30', s: 'Country first, and inside each country the age. So everybody from France who is 30 stands in one place.', do: [[.3, (x) => take(x)]], until: idle, secs: 1.6, is: (x) => x.count === 2 && x.lit.size === rowsOf(x.q).length && x.lit.size > 1 && places(x.ix[0], x.q) === 1 },
    { t: 'Only age 30', key: 1, s: '**In every country a few.** It is like looking for all Annas in a phone book, which is sorted by the last name.', do: [[.2, (x) => { wipe(x); x.q = { age: THIRTY }; }], [.7, (x) => { x.show = { age: THIRTY }; x.ring('hit'); }]], secs: 1.7, is: (x) => places(x.ix[0], { age: THIRTY }) === LANDS.length,
      ask: { q: 'The same index, but now the query only says **age = 30**. Where in the index are these customers?', options: [{ t: 'In one place', no: 'That is only true inside of one country.' }, 'In every country a few', { t: 'They are not in there', no: 'They are, but not next to each other.' }], right: () => { const n = places(index('country,age'), { age: THIRTY }); return n === 1 ? 0 : n > 1 ? 1 : 2; } } },
    { t: 'From country to country', s: `With six countries, PostgreSQL can jump from one to the next: ${cost('country,age', { age: THIRTY }, [], 'skip')} pages. With 200 countries it would read all ${manyIx.pages}.`, do: [[.2, (x) => take(x, 'skip')]], until: idle, is: (x) => x.how === 'skip' && x.count === 7 && jump(MANY, manyIx) === manyIx.pages },
    { t: 'The other order', key: 1, s: `With the age first, everybody who is 30 stands together: ${cost('age,country', { age: THIRTY }, [])} pages. But now every country is scattered over the whole index.`, do: [[.1, (x) => build(x, 'age,country')], [1.9, (x) => take(x)]], until: idle, secs: 2.4, is: (x) => x.how === 'only' && x.count === 2 && places(x.ix[0], { age: THIRTY }) === 1 && places(x.ix[0], { country: 'Germany' }) > 50 },
  ] },
  { name: 'Every index has its price', hook: 'If an index helps so much, why not one for every column?', live: work, start: books, steps: [
    { t: 'One new customer', s: 'A table without an index. A new customer goes to the last page, and that is the only page that is written.', do: [[.4, (x) => add(x, NEW)]], secs: 1.5, is: (x) => x.count === 1 },
    { t: 'Now with five indexes', key: 1, s: '**Six.** One page of the table and one page in every index, each time in another place.', do: [[.1, (x) => { build(x, ...FIVE); }], [1.9, (x) => add(x, { name: 'Omar', country: 'Italy', age: 63 })]], secs: 3.6, is: (x) => x.count === 6 && x.seen.size === 5,
      ask: { q: 'Now the table has five indexes. One new customer comes. How many pages have to be written?', options: [{ t: 'One', no: 'Then the indexes would not know the new row.' }, { t: 'Two', no: 'Each index is a tree of its own.' }, 'Six'], right: () => { const T = new Table(), l = FIVE.map((c) => new Index(T, c.split(','))), r = { ...NEW, id: T.rows.length + 1 }; return [1, 2, 6].indexOf(1 + l.reduce((n, ix) => n + ix.put(r).writes, 0)); } } },
    { t: 'A birthday', key: 1, s: 'One age changes. PostgreSQL writes a new version of the row, and now **all five** indexes need an entry for it.', do: [[.3, (x) => { const old = x.T.rows.find((r) => r.name === 'Mara'); x.dead = old.id; const p = x.T.page(old); add(x, { ...old, no: old.id, age: old.age + 1 }); x.sql = ['update', `set age = ${old.age + 1} where name = '${old.name}'`]; x.read.add(p); x.count++; }]], secs: 2.2, is: (x) => { const l = x.ix[0].tree.keys, at = l.findIndex((k) => x.lit.has(k)); return x.seen.size === 5 && x.read.size === 2 && l[at].slice(0, 4) === l[at - 1].slice(0, 4); } },
    { t: 'A new phone number', s: 'No index has the phone number, so PostgreSQL can leave all five alone. Keep only the indexes that queries use.', do: [[.4, (x) => { change(x); const r = x.T.rows.find((r) => r.name === 'Omar'); x.read.add(x.T.page(r)); x.found.add(r.id); x.count = 1; x.sql = ['update', `set phone = '555 0142' where name = '${r.name}'`]; x.ring('add'); }]], secs: 1.6, is: (x) => x.count === 1 && !x.seen.size },
  ] },
];
export const story = proves(CHAPTERS);

/* ---------- the mission: which column goes first? ---------- */
const AGES = { one: THIRTY, ten: [30, 39], forty: [20, 59] }, two = (q) => { const c = { country: q.land, age: AGES[q.age] }; return ['age,country', 'country,age'].map((i) => ways(TABLE, [index(i)], c, []).find((w) => w.how === 'only')); };

const ASK = { c: { country: 'Germany' }, a: { age: THIRTY }, ca: { country: 'Germany', age: THIRTY } };
const sql = (q) => (q ? Object.entries(q).map(([c, w]) => (Array.isArray(w) ? (w[0] === w[1] ? `age = ${w[0]}` : `age ${w[0]} to ${w[1]}`) : `${c} = '${w}'`)).join(' and ') : ''), read = (t) => {
  const q = {}, l = LANDS.find((n) => new RegExp(`\\b${n}\\b`, 'i').test(t)), r = /\b(\d\d)\s*(?:to|-|and)\s*(\d\d)\b/.exec(t), m = /(?:>|over)\s*(\d\d)\b/.exec(t), u = /(?:<|under)\s*(\d\d)\b/.exec(t), o = /\b(\d\d)\b/.exec(t), n = TABLE.rows.find((c) => new RegExp(`\\b${c.name}\\b`, 'i').test(t));
  if (n) q.name = n.name; if (l) q.country = l; if (r) q.age = [Math.min(+r[1], +r[2]), Math.max(+r[1], +r[2])]; else if (m) q.age = [+m[1] + 1, 77]; else if (u) q.age = [18, +u[1] - 1]; else if (o) q.age = [+o[1], +o[1]]; return Object.keys(q).length && !(q.age && q.age[0] > q.age[1]) ? q : null;
};
export default {
  id: 'database-indexes', rule: 'An index is a sorted copy. It helps when few rows match, and every new row pays for it.', made: 'A small table with real B-trees. Each page that is read counts once',
  create({ ring, mini }) {
    const st = createStory(CHAPTERS, { ring }); let v = {}, T = TABLE; const memo = new WeakMap();
    const again = (x, dt) => { work(x, dt); if (idle(x) && x.T && (x.rest = (x.rest ?? 6) - dt) <= 0) { x.rest = 6; if (x.force) take(x, 'index'); else take(x); } };
    let typed = null;      // a query of somebody's own stays until they choose one again
    const open = (keep = 0) => { const q = typed || ASK[v.ask], x = fresh({ free: 1, T, ix: v.index ? [index(v.index, T)] : [], q, need: v.need === 'age' ? ['age'] : ALL, build: keep || !v.index ? 1 : .35, mine: typed ? 1 : 0, rest: 6 }); st.open(x, again); take(x); };
    if (mini) { const L = [['table', 'Norway'], ['index', 'Norway'], ['index', 'Malta'], ['index', 'Italy']]; let n = 0; st.open(fresh({ ix: [index('country')], q: { country: 'Norway' }, tile: 1 }), (x, dt) => { work(x, dt); if (!idle(x) || (x.rest = (x.rest ?? 0) - dt) > 0) return; const [how, l] = L[n++ % L.length]; x.rest = .8; x.q = { country: l }; take(x, how); }); }

    const scene = {
      chapters: st.chapters, follow: st.follow, tick: st.tick, get rest() { return st.rest; }, close: 'An index is a bet: fewer pages for some reads, and one more page to write for every new row.',
      facts() { const x = st.x; if (x.duel) return x.duel.map((w, i) => [i ? 'Pages, country first' : 'Pages, age first', x.n[i]]); return x.write ? [['Pages written', x.count], ['Indexes', x.ix.length]] : x.dots ? [['Pages with a match', x.read.size], ['Pages', x.T.pages]] : [['Pages read', x.count], ['Rows found', x.only ? x.lit.size : x.found.size]]; },

      lead: 'Choose an index and a query. The planner counts the pages of each way and takes the cheapest one.',
      knobs: [
        { kind: 'dial', id: 'german', name: 'Live in Germany', value: .1, list: [.01, .02, .05, .1, .2, .3, .5, .75, .9], show: pct },
        { kind: 'dial', id: 'per', name: 'Rows on a page', value: 8, list: [4, 8, 16, 32] },
        { kind: 'pick', id: 'index', name: 'Index on', value: 'country', options: [['', 'nothing'], ['country', 'country'], ['country,age', 'country, age'], ['age,country', 'age, country']] },
        { kind: 'pick', id: 'ask', name: 'The query asks for', value: 'c', options: [['c', 'Germany'], ['a', 'age 30'], ['ca', 'both']] },
        { kind: 'pick', id: 'need', name: 'And wants to see', value: 'all', options: [['all', 'whole rows'], ['age', 'only the ages']] },
      ],
      own: { label: 'Your query', value: 'Norway, age 30 to 40', go: 'Run it', instead: ['ask'], run(text) { const q = read(text); if (!q) return 'Name a country, an age or both. For example: Norway, age 30 to 40'; typed = q; open(1); return ''; } },
      free(q) { v = { ...q }; typed = null; T = new Table({ german: v.german, per: v.per }); open(); }, set(q, id) { if (id === 'ask' || id === '*') typed = null; const other = q.german !== v.german || q.per !== v.per; v = { ...q }; if (other) T = new Table({ german: v.german, per: v.per }); open(); },
      press(id) {
        const x = st.x, w = ways(x.T, x.ix, x.q, x.need).slice(1).sort((a, b) => a.cost - b.cost)[0];
        if (id === 'table') return { name: 'The table', what: `${x.T.rows.length} customers on ${x.T.pages} pages, ${x.T.per} on each, in the order they came. Nothing in here is sorted.`, acts: [['Read all of it', () => { x.force = 0; take(x, 'table'); }]] };
        return x.ix[0] ? { name: `The index on ${x.ix[0].cols.join(', ')}`, what: `${x.ix[0].pages} pages. It has only ${x.ix[0].cols.length === 1 ? 'one column' : 'two columns'} of each customer, in order, and the place of the row.`, acts: w ? [['Use it for this query', () => { x.force = 1; x.rest = 6; take(x, 'index'); }]] : [] } : undefined;
      },
      tell() {
        const x = st.x, W = ways(x.T, x.ix, x.q, x.need), w = W.slice(1).sort((a, b) => a.cost - b.cost)[0], n = x.T.pages, best = w && w.cost < n ? w : W[0], m = rowsOf(x.q, x.T).length, part = pct(m / x.T.rows.length), put = (id, val, t) => [t, (d) => d.put(id, val)], rows = `${count(m)} ${m === 1 ? 'row' : 'rows'}`;
        if (!x.ix.length) return { text: `There is no index, so every query reads all **${n} pages**, for one row or for all of them.`, acts: [put('index', 'country', 'Index on country')] };
        if (!w) return { text: `The index on ${x.ix[0].cols.join(' and ')} says nothing about ${Object.keys(x.q).filter((c) => !x.ix[0].cols.includes(c)).join(' and ')}. All **${n} pages** are read.`, acts: x.q.age ? [put('index', 'age,country', 'Index on age, country')] : [] };
        if (x.force && w.cost >= n) return { text: `You wanted it: **${w.cost} pages** with the index, and the table has only ${n}. The planner was right.`, bad: 1, acts: [['Let the planner choose', () => { x.force = 0; x.rest = 6; take(x); }]] };
        if (best === W[0]) return { text: `${part} of the rows match. With the index that is **${w.cost} pages**, and the table has only ${n}. So the planner reads the table.`, acts: [['Use the index anyway', () => { x.force = 1; x.rest = 6; take(x, 'index'); }], ...(v.index !== 'country,age' && !x.mine ? [['Ask only for the ages', (d) => { d.set({ index: 'country,age' }); d.put('need', 'age'); }]] : [])] };
        if (w.only) return { text: `Everything this query needs is in the index: **${w.cost} pages** for ${rows}, and none of the table.`, acts: v.need === 'age' ? [put('need', 'all', 'Ask for whole rows')] : [] };
        if (w.how === 'skip') return { text: `The index starts with the ${x.ix[0].cols[0]}, so it is one jump for each: ${w.leaves.length} of its pages and ${w.tabs.length} of the table. **${w.cost}** instead of ${n}.`, acts: [put('index', x.ix[0].cols[0] === 'age' ? 'country,age' : 'age,country', 'Turn the columns around')] };
        const gone = Object.keys(x.q).find((c) => !x.ix[0].cols.includes(c)); if (gone) return { text: `${rows} ${m === 1 ? 'matches' : 'match'}. But the index has no ${gone}, so it leads to ${count(w.hits.length)} rows, and only the table shows which ones are right: **${w.cost} pages**.`, acts: gone === 'age' && !x.mine ? [put('index', 'country,age', 'Put the age into the index')] : [] };
        return { text: `${rows} ${m === 1 ? 'matches' : 'match'}, ${part}. The index needs **${w.cost} pages** for ${m === 1 ? 'it' : 'them'}: ${w.leaves.length} of its own and ${w.tabs.length} of the table${x.need.length === 1 ? ', because it has no ages' : ''}.`, acts: x.need.length === 1 ? [put('index', 'country,age', 'Put the age into the index')] : v.german < .3 && !x.mine ? [put('german', .5, 'Half of all live in Germany')] : [] };
      },
      meters() { const x = st.x, W = ways(x.T, x.ix, x.q, x.need), w = W.slice(1).sort((a, b) => a.cost - b.cost)[0]; return [['Whole table', W[0].cost], ['With the index', w ? w.cost : 'no way', w && w.cost > W[0].cost], ['Rows that match', pct(rowsOf(x.q, x.T).length / x.T.rows.length)]]; },
      spots: () => (Z && st.x?.free ? [...(Z.ix[0] && st.x.ix[0] ? [{ id: 'index', label: `The index on ${st.x.ix[0].cols.join(', ')}`, ...Z.ix[0], round: 8 }] : []), { id: 'table', label: 'The table', ...Z.tab, round: 8 }] : []),

      mission: {
        name: 'Which column first?', say: 'Many queries ask for one country and some ages. An index on both columns is needed, but in which order?', tempt: 'Age has 60 different values, country only six. The column with **more different values goes first**, because it leaves fewer rows.', goal: 'Find a query where the other order, country first, reads **at most half as many pages** of the index.',
        knobs: [{ kind: 'pick', id: 'land', name: 'Country', value: 'Germany', options: ['Germany', 'France', 'Norway'].map((l) => [l, l]) }, { kind: 'pick', id: 'age', name: 'Age', value: 'one', options: [['one', 'exactly 30'], ['ten', '30 to 39'], ['forty', '20 to 59']] }],
        check(q) { const [a, b] = two(q), n = b.hits.length; if (b.cost * 2 <= a.cost) return { ok: 'broken', said: `Age first: **${a.cost} pages** of the index, for ${n === 1 ? 'one customer' : `${n} customers`}. Country first: **${b.cost}**, for the same ones.` }; return { ok: 'same', said: `Age first: ${a.cost} pages of the index. Country first: ${b.cost}. ${a.cost === b.cost ? 'The order makes no difference here.' : 'That is better, but not twice as good.'}` }; },
        watch: (q) => `Both indexes look for ${q.land}, ${{ one: 'age 30', ten: 'age 30 to 39', forty: 'age 20 to 59' }[q.age]}. Pale entries are read for nothing.`, hint: 'What does the index with age first have to read when many ages are allowed, but only one country?',
        why: 'With age first, the index reads everybody in that range, from all countries. With country first, the right entries stand next to each other. So a column that is compared with = goes first, and the range comes after it. How many different values a column has is not what decides.', breaks: { land: 'Norway', age: 'forty' },
      },
      stand(q) { st.open(fresh({ duel: two(q), n: [0, 0], ix: [index('age,country'), index('country,age')], q: { country: q.land, age: AGES[q.age] }, look: new Set() }), () => {}); },
      trial(q, instant) {
        const d = two(q), most = Math.max(...d.map((w) => w.leaves.length)), gap = Math.min(.45, 3.4 / most);
        st.play(fresh({ duel: d, n: [0, 0], ix: [index('age,country'), index('country,age')], q: { country: q.land, age: AGES[q.age] }, look: new Set() }), { do: d.flatMap((w, i) => { const hits = new Set(w.hits), all = new Set(w.seen); return w.leaves.map((pg, k) => [.4 + k * gap, (x) => { x.n[i]++; x.seen.add(`${i}:${pg.id}`); if (pg.leaf) for (const key of pg.keys) { if (hits.has(key)) x.lit.add(key); else if (all.has(key)) x.look.add(key); } if (!i || k >= d[0].leaves.length) x.ring('step', .8 - k * .04); }]); }), secs: 1.6 }, instant);
      },
      draw,
    };

    /* ---------- the picture ---------- */
    let Z = null;
    const grid = (n, R, shape) => { let b = null; for (let c = 1; c <= n; c++) { const l = Math.ceil(n / c), W = R.w / c, H = R.h / l, d = Math.abs(Math.log(W / H / shape)) + (l * c - n) / n * .8; if (!b || d < b.d) b = { c, W, H, d }; } const g = Math.min(b.W, b.H) * .14; return (i) => [R.x + (i % b.c) * b.W + g / 2, R.y + Math.floor(i / b.c) * b.H + g / 2, b.W - g, b.H - g]; };
    function place(p, x) {
      const { w, h, slim: S, mini: M } = p, side = M ? 5 : S ? 5 : 18, top = M ? 6 : S ? 24 : 56, foot = M ? 5 : S ? (x.write || x.dots || x.reg || x.duel ? 26 : 48) : x.write || x.dots || x.reg || x.duel ? 50 : 82, H = h - top - foot, W = w - side * 2;
      if (x.duel) { const t = S ? 19 : 34, bw = S ? W : (W - 26) / 2, bh = S ? (H + 18) / 2 - 2 : H; return { ix: [0, 1].map((i) => (S ? { x: side, y: 2 + t + i * (bh + 4), w: bw, h: bh - t - 3 } : { x: side + i * (bw + 26), y: top - 14 + t, w: bw, h: bh - t + 14 })), tab: null, t, top }; }
      if (x.reg) return { ix: [{ x: side, y: top, w: W, h: H }], tab: null, top };
      if (x.write && x.ix.length) { const g = S ? 6 : 16, bw = (W - g * 4) / 5, t = S ? 17 : 26, bh = H * (S ? .5 : .56); return { ix: x.ix.map((_, i) => ({ x: side + i * (bw + g), y: top + t - (S ? 2 : 6), w: bw, h: bh - t - (S ? 2 : 6) })), tab: { x: side, y: top + bh + (S ? 4 : 6), w: W, h: H - bh - (S ? 4 : 6) }, top }; }
      if (x.ix.length) { const bw = M ? w * .33 : S ? 122 : Math.min(300, w * .33), g = M ? 9 : S ? 10 : 30; return { ix: [{ x: side, y: top, w: bw, h: H }], tab: { x: side + bw + g, y: top - 2, w: W - bw - g, h: H + 4 }, top }; } return { ix: [], tab: { x: side, y: top - 2, w: W, h: H + 4 }, top };
    }
    /* where every entry of an index stands: its leaf and its place there */
    const spotsOf = (ix) => { let m = memo.get(ix); if (m?.n !== ix.tree.size) { m = { n: ix.tree.size, at: new Map(), levels: ix.tree.levels }; ix.tree.leaves.forEach((l, j) => l.keys.forEach((k, i) => m.at.set(k, [j, i]))); memo.set(ix, m); } return m; };
    const block = (p, R, ix) => { const m = spotsOf(ix), up = m.levels.slice(0, -1), n = m.levels.at(-1).length, us = p.mini ? 3 : p.slim ? 6 : 13, ug = p.mini ? 1.5 : p.slim ? 2.5 : 6, y0 = R.y + up.length * (us + ug), lh = Math.min(p.mini ? 9 : p.slim ? 13 : 24, (R.y + R.h - y0) / n), tw = R.w / ix.tree.room; return { m, up, n, us, ug, y0, lh, tw, R, at: (k) => { const [j, i] = m.at.get(k) || [0, 0]; return [R.x + i * tw, y0 + j * lh]; }, page: (id) => { for (let d = 0; d < m.levels.length; d++) { const j = m.levels[d].findIndex((q) => q.id === id); if (j >= 0) return d < up.length ? [R.x + R.w * (j + .5) / m.levels[d].length, R.y + d * (us + ug) + us / 2, R.x + R.w * j / m.levels[d].length, R.y + d * (us + ug), R.w / m.levels[d].length, us] : [R.x + R.w * .5, y0 + (j + .5) * lh, R.x, y0 + j * lh, R.w, lh]; } return null; } }; };

    function draw(p) {
      const x = st.x; if (!x?.T) return; const { w, h, slim: S, mini: M } = p, s = small(p); Z = place(p, x); const { T } = x, B = x.ix.map((ix, i) => block(p, Z.ix[i], ix)), active = x.how || x.show || x.count || x.duel, tint = (r) => (x.plain ? PLAIN : TINT[r.country] || PLAIN), tile = Z.tab && grid(T.pages, Z.tab, M ? 1 : S ? .95 : x.write ? 1.05 : 1.2);
      const cols = T.per > 40 ? 10 : T.per > 12 ? 2 : 1, lines = Math.ceil(T.per / cols), rowAt = (r) => { const n = T.page(r), c = p.at('t' + n); if (!c) return null; const k = (r.id - 1) % T.per, pad = M ? 1.6 : S ? 2.2 : 5, W = (c.w - pad * 2) / cols, H = (c.h - pad * 2) / lines; return [c.x + pad + (k % cols) * W, c.y + pad + Math.floor(k / cols) * H, W, H]; };

      /* the table: pages in the order they were filled, a line is a row */
      if (tile) {
        for (let n = 0; n < T.pages; n++) { const [a, b, c, d] = tile(n), on = x.read.has(n); p.plate('t' + n, a, b, c, d, { fill: on ? [36, 50, 66] : [14, 22, 31], see: .96, r: M ? 2 : S ? 3 : 6, warm: on ? .9 : 0, stiff: 230 }); }
        p.raw((g) => { for (const r of T.rows) { const q = rowAt(r); if (!q) continue; const [a, b, W, H] = q, on = x.found.has(r.id), dots = cols > 2, len = dots ? 1 : .6 + .4 * ((r.id * 37) % 11) / 10, gap = Math.min(H * .34, M ? .7 : 1.8), read = x.read.has(T.page(r)); g.fillStyle = on ? css(YELLOW) : r.id === x.dead ? css(CORAL, .8) : css(x.dots ? [66, 88, 112] : tint(r), active && !read ? .5 : read && !on ? .62 : .92); g.fillRect(a, b + gap / 2, Math.max(1, W * len - (dots ? 1 : 0)), Math.max(.8, H - gap)); } });
        for (const id of x.found) { const r = T.rows[id - 1], q = r && x.found.size < 200 && rowAt(r); if (q) p.light(q[0] + q[2] * (cols > 2 ? .5 : .4), q[1] + q[3] / 2, M ? 5 : S ? 8 : x.dots ? 11 : 17, YELLOW, .42); }
      }
      /* the indexes: every line is a page, a cell is an entry, and the thin lines above show the way */
      B.forEach((b, i) => drawIndex(p, x, i, b, active, tint, rowAt));

      const where = { q: M ? [w * .16, -8] : [S ? 40 : 90, S ? 12 : 26] }; for (const f of x.air) for (const k of [f.from, f.to]) { if (where[k]) continue; const [, what, i, rest] = /^([a-z])(\d+)(?::(.*))?$/.exec(k) || []; if (what === 'p') { const q = B[+i]?.page(+rest); if (q) where[k] = [q[0], q[1]]; } else if (what === 'e') { const q = B[+i]?.at(rest); if (q) where[k] = [q[0] + B[+i].tw / 2, q[1] + B[+i].lh / 2]; } else if (what === 'r') { const r = T.rows[+i - 1], q = r && rowAt(r); if (q) where[k] = [q[0] + q[2] / 2, q[1] + q[3] / 2]; } }
      air(p, x, where, { bend: M ? 4 : S ? 8 : 16 }); if (M) return;

      /* the query above, and below how many pages each way needs */
      if (x.duel) { ['Age first', 'Country first'].forEach((t, i) => { const R = Z.ix[i], y = R.y - (S ? 7 : 17), n = x.n[i]; p.word('d' + i, R.x, y, t, { size: S ? 14 : 18, weight: 700, color: PAPER }); p.word('dn' + i, R.x + R.w, y, `${n} ${n === 1 ? 'page' : 'pages'} read`, { size: S ? 14.5 : 21, weight: 750, align: 'right', color: i ? BLUE : x.n[0] >= x.n[1] * 2 && x.n[1] > 1 ? CORAL : PAPER }); }); p.word('dq', S ? 6 : 18, h - (S ? 5 : 15), `where ${sql(x.q)}`, { size: S ? 14 : 17, font: 'mono', color: PAPER }); return; }
      if (x.write) { p.word('w0', S ? 6 : 18, h - (S ? 6 : 15), `${x.count} ${x.count === 1 ? 'page' : 'pages'} written`, { size: S ? 17 : 27, weight: 780, color: x.count > 1 ? YELLOW : PAPER }); p.word('w1', w - (S ? 6 : 18), h - (S ? 6 : 15), x.ix.length ? 'five indexes, one table' : 'the table, no index', { size: S ? 14 : 17, align: 'right' }); B.forEach((b, i) => p.word('wt' + i, b.R.x, b.R.y - (S ? 6 : 14), x.ix[i].cols.join(', '), { size: S ? 14 : 16, weight: 650, color: PAPER, max: b.R.w })); if (x.sql) p.word('wq', S ? 6 : 18, S ? 16 : 32, `${S ? { insert: 'insert ', update: '' }[x.sql[0]] : { insert: 'insert into customers values ', update: 'update customers ' }[x.sql[0]]}${x.sql[1]}`, { size: S ? 14 : 18, font: 'mono', color: PAPER, max: w - (S ? 12 : 36) }); return; }
      const how = { table: 'reads the whole table', index: 'the index, then the table', only: 'only the index', skip: 'jumps through the index', whole: 'reads the whole index' }[x.only && x.how === 'index' ? 'only' : x.how];
      if (x.dots) { p.word('q', S ? 6 : 18, S ? 16 : 34, '100 rows on each page, 2% of them match', { size: S ? 14 : 18, color: PAPER, weight: 600 }); p.word('dt', S ? 6 : 18, h - (S ? 6 : 14), `${x.read.size} of ${T.pages} pages have at least one`, { size: S ? 17 : 26, weight: 780, color: x.read.size > 30 ? CORAL : PAPER }); return; }
      p.word('q', S ? 6 : 18, S ? 16 : 34, `${x.reg ? 'count(*) ' : x.need.length === 1 ? (S ? 'ages ' : x.free ? 'ages ' : 'avg(age) ') : ''}where ${sql(x.q)}`, { size: S ? 14 : 18, font: 'mono', color: PAPER, max: S ? w - 12 : w * .66 }); if (how && !S) p.word('how', w - 18, 34, how, { size: 16, align: 'right' });
      if (x.reg) { p.word('rg', S ? 6 : 18, h - (S ? 6 : 15), x.show ? `in ${places(x.ix[0], x.show)} places of the index` : `${x.count} of ${x.ix[0].pages} pages of the index`, { size: S ? 15 : 22, weight: 750, color: x.count || x.show ? YELLOW : PAPER }); if (!S) p.word('rg2', w - 18, h - 16, `an index on ${x.ix[0].cols.join(' and ')}: each number is one customer's age`, { size: 15.5, align: 'right', max: w * .6 }); return; }
      const bars = [['whole table', x.how === 'table' ? x.count : T.pages, x.how === 'table']]; if (x.ix.length) bars.push([x.only || (!x.how && x.need.length < 2) ? 'only the index' : 'with the index', x.how && x.how !== 'table' ? x.count : x.known.index || (x.free && ways(T, x.ix, x.q, x.need).slice(1).reduce((a, b) => Math.min(a, b.cost), Infinity)) || 0, x.how && x.how !== 'table']);
      const lx = S ? 6 : 18, bx = S ? 108 : 150, bw = w - bx - (S ? 34 : 70), most = T.pages * 1.32, bh = S ? 11 : 17, y1 = h - (S ? 34 : 58), dy = S ? 20 : 31, mark = bx + bw * T.pages / most;
      bars.forEach(([name, n, on], i) => { if (!Number.isFinite(n)) n = 0; const y = y1 + i * dy - (bars.length < 2 ? -dy / 2 : 0), over = i && n > T.pages; p.word('b' + i, lx, y + bh * .5 + s * .36, name, { size: s, color: on ? PAPER : SUB, weight: on ? 650 : 500 }); p.bar('bb' + i, bx, y, bw, bh, { color: [24, 36, 50], r: bh / 2 }); if (n) { p.bar('bf' + i, bx, y, Math.max(bh, bw * clamp(n / most)), bh, { color: i ? BLUE : [96, 122, 150], warm: on && !over ? 1 : 0, bad: over ? 1 : 0, r: bh / 2, stiff: 420 }); p.word('bn' + i, bx + Math.max(bh, bw * clamp(n / most)) + (S ? 5 : 10), y + bh * .5 + (S ? 5.4 : 7), count(n), { size: S ? 15 : 20, weight: 780, color: over ? CORAL : on ? YELLOW : PAPER }); } });
      if (bars.length > 1) p.raw((g) => { g.strokeStyle = css(PAPER, .8); g.lineWidth = S ? 1.4 : 2; g.beginPath(); g.moveTo(mark, y1 - 3); g.lineTo(mark, y1 + dy + bh + 3); g.stroke(); });
    }

    function drawIndex(p, x, i, b, active, tint, rowAt) {
      const { slim: S, mini: M } = p, ix = x.ix[i], { m, up, us, ug, y0, lh, tw, R } = b, nums = tw >= 17.5 && lh >= 14.4, first = ix.cols[0], fade = x.build < 1 ? ease(x.build * 1.4) : 1, z = Math.min(16, lh * .8);
      p.plate('ix' + i, R.x - (M ? 2 : S ? 3 : 7), R.y - (M ? 2 : S ? 3 : 7), R.w + (M ? 4 : S ? 6 : 14), y0 - R.y + b.n * lh + (M ? 4 : S ? 6 : 14), { fill: [11, 18, 26], see: .86, r: M ? 3 : S ? 6 : 10 });
      const labels = []; if (!M && x.build >= 1 && !x.write && !x.duel) { let last = null; m.levels.at(-1).forEach((l, j) => l.keys.forEach((k, c) => { const r = ix.row.get(k), t = first === 'age' ? (nums ? null : Math.floor(r.age / 10) * 10) : first === 'name' ? (c ? last : r.name) : r.country; if (t === null || t === last) return; last = t; if (first === 'name' && j % 2) return; const label = first === 'age' ? `age ${r.age}` : String(t), wide = p.text(label, S ? 14 : nums ? z : 14, 700) + 8; let [a, y] = b.at(k); if (nums || x.reg) a = Math.max(R.x, a - wide - 1); else if (a + wide > R.x + R.w) { a = R.x; y += lh; } if (y < y0 + b.n * lh - 1 && !labels.some(([, X, Y, W]) => Math.abs(y - Y) < (nums ? lh - 1 : 18) && a < X + W + 2 && X < a + wide + 2)) labels.push([label, a, y, wide, TINT[t] || PLAIN]); })); }
      const cover = (a, y) => labels.some(([, X, Y, W]) => Math.abs(y - Y) < 1 && a + tw > X + 1 && a < X + W - 1);
      p.raw((g) => {
        g.globalAlpha = fade; up.forEach((l, d) => l.forEach((q, j) => { const W = R.w / l.length, on = x.seen.has(`${i}:${q.id}`), y = R.y + d * (us + ug); g.fillStyle = on ? css(YELLOW) : 'rgba(104,86,164,.4)'; g.beginPath(); g.roundRect(R.x + j * W + .5, y, W - 1, us, us * .4); g.fill(); const n = q.keys.length; g.fillStyle = on ? css(INK, .75) : css([168, 150, 226], .9); for (let k = 0; k < n; k++) g.fillRect(R.x + j * W + W * (k + 1) / (n + 1) - (M ? .5 : 1), y + us * .2, M ? 1 : 2, us * .6); }));
        m.levels.at(-1).forEach((l, j) => { const on = x.seen.has(`${i}:${l.id}`), y = y0 + j * lh; if (on) { g.fillStyle = css(YELLOW, .3); g.fillRect(R.x - (M ? 1 : 3), y, R.w + (M ? 2 : 6), lh); }
          l.keys.forEach((k, c) => {
            const r = ix.row.get(k), lit = x.lit.has(k) || (x.show && fits(r, x.show)), pale = x.look?.has(k), g1 = Math.min(tw * .16, 1.8), g2 = Math.min(lh * .24, 2.6); let a = R.x + c * tw, b2 = y, W = tw, H = lh; if (x.build < 1) { const u = ease(clamp(x.build * 1.9 - (j * 29 + c) / m.n * .9)), q = rowAt(r); if (u <= 0) return; if (q && u < 1) { a = lerp(q[0], a, u); b2 = lerp(q[1], b2, u); W = lerp(q[2] * .7, W, u); H = lerp(q[3], H, u); } g.globalAlpha = 1; }
            const base = tint(r), col = lit ? YELLOW : pale ? [170, 184, 198] : active ? blend(base, DARK, on ? .3 : .5) : base; g.fillStyle = css(col); g.fillRect(a + g1 / 2, b2 + g2 / 2, W - g1, H - g2);
            if (nums && x.build >= 1 && !cover(a, y)) { g.font = `${lit ? 750 : 500} ${z}px Archivo, system-ui, sans-serif`; g.textAlign = 'center'; g.fillStyle = css(lit || pale ? INK : active ? [186, 196, 206] : PAPER); g.fillText(r.age, a + tw / 2, y + lh / 2 + z * .355); }
          });
          if (!nums && l.keys.length < ix.tree.room && !M) { g.fillStyle = 'rgba(52,66,82,.35)'; for (let c = l.keys.length; c < ix.tree.room; c++) g.fillRect(R.x + c * tw + .8, y + 1.2, Math.max(.6, tw - 1.6), lh - 2.4); }
        });
        for (const [, a, y, W, col] of labels) { g.fillStyle = css(blend(col, DARK, .35)); g.beginPath(); g.roundRect(a + .5, y + (nums ? .6 : lh / 2 - 9), W - 1, nums ? lh - 1.2 : 18, 3); g.fill(); }
      });
      labels.forEach(([t, a, y, W], k) => p.word(`l${i}:${k}`, a + W / 2, y + lh / 2 + (S ? 14 : nums ? z : 14) * .36, t, { size: S ? 14 : nums ? z : 14, weight: 700, align: 'center', color: PAPER }));
      if (x.lit.size && x.lit.size < 60 && !M) for (const k of x.lit) { if (!m.at.has(k)) continue; const [a, y] = b.at(k); p.light(a + tw / 2, y + lh / 2, S ? 8 : 15, YELLOW, .4); }
    }
    return scene;
  },
};
