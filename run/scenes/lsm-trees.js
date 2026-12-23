/* LSM trees: writes go to memory, full tables go to disk as sorted files, merges push them down level by level. The tree is real
   (run/sims/lsm.js), only small: files of four keys. A cell is one version of one key: C2 is what the second write to C has left. */
import { createStory, proves, played, unit, air, badge, panel, small } from '../kit.js';
import { clamp, ease, lerp, css, dice, YELLOW, BLUE, CORAL, PAPER, SUB, GREY } from '../pen.js';
import { LSM, plant } from '../sims/lsm.js';

const KEYS = 'ABCDEFGHJKMNPRST', NOBODY = 'Q', TINT = { mem: [34, 98, 164], 0: [22, 112, 104], 1: [88, 74, 150], 2: [70, 86, 106] };
const name = (e) => (e.dead ? `${e.k}×` : `${e.k}${e.v}`);

/* ---------- what takes time: a write on its way, a merge key by key, a read file by file ---------- */
const fresh = (db, o = {}) => ({ db, cols: 16, fall: [], look: null, wait: 0, done: 0, pace: .2, mark: 0, ...o });
const idle = (x) => !x.db.job && !x.look?.on && !x.fall.length;
const write = (x, k, dead) => { const v = dead ? '×' : (x.db.times.get(k) || 0) + 1, o = { secs: .62 }; x.send('me', 'log', '', o); x.send('me', 'mem', k + v, { ...o, tint: dead ? CORAL : BLUE, then: (x) => { x.last = x.db.write(k, dead); x.lit = .7; x.ring('add'); } }); };
const flush = (x) => { x.db.flush(); x.lit = 0; x.ring('hit'); };
const merge = (x, n) => { if (x.db.begin(n)) { x.wait = .45; x.done = 0; } };
/* the stops of a read: memory, then for each file the question to its filter, if there are filters, and the file itself if it has to be opened */
function read(x, k) {
  const l = x.db.look(k), stops = []; for (const s of l.path) { if (s.at === 'mem') stops.push(s); else { if (x.db.o.bits) stops.push({ ...s, at: 'ask', hit: null }); if (s.open) stops.push(s); } }
  x.look = { ...l, stops, i: 0, u: 0, stay: 0, on: 1, seen: 0 };
}
function work(x, dt) {
  x.lit = Math.max(0, (x.lit || 0) - dt); for (const f of x.fall) f.t += dt; if (x.fall.length) x.fall = x.fall.filter((f) => f.t < .32); const t = x.db, l = x.look;
  if (t.job && (x.wait -= dt) <= 0) {
    if (x.done) { t.end(); x.done = 0; x.ring('hit'); } else { const r = t.next(); if (!r) { x.done = 1; x.wait = .4; } else { x.fall.push(...r.gone.map((e) => ({ e, t: 0 }))); x.wait = r.gone.length ? x.pace * 1.25 : x.pace; if (r.gone.length) x.ring('off'); else x.ring('step', KEYS.indexOf(r.k) / 16, 'soft'); } }
  }
  if (l?.on) {
    const s = l.stops[l.i]; if (l.u < 1) { l.u = Math.min(1, l.u + dt / (s.at === 'ask' ? .16 : l.stops.length > 7 ? .2 : .42)); if (l.u >= 1) { if (s.at === 'file') l.seen++; x.ring(s.hit ? 'hit' : 'step', .7 - l.i * .09, 'soft'); } } else if ((l.stay += dt) > (s.at === 'ask' ? .1 : l.stops.length > 7 ? .1 : .34)) {
      if (l.i < l.stops.length - 1) { l.i++; l.u = 0; l.stay = 0; } else { l.on = 0; const e = l.e; x.send('stop', 'me', e && !e.dead ? name(e) : 'not there', { secs: .8, tint: e && !e.dead ? (x.wrong ? CORAL : YELLOW) : [176, 188, 199] }); }
    }
  }
}

/* ---------- the story ---------- */
const BIG = 'A C D F | G H K N | >0 >1 B E J M | P R S T | >0 >1 C E H M | B N P S | >0 C G J S | A D N R |', OLD = 'A C D F | G H K N | >0 >1 B C E J | M P R S | >0 D G K R | B F P';
const big = (o) => { const t = plant(BIG, o); t.bill = { you: 8, log: 8, flush: 8, merge: [], opened: 0, reads: 0 }; return t; }, early = (x) => { const t = plant(`${OLD} -C |`, { marks: 'first' }); t.merge(0); return t; };
const little = () => fresh(plant('D A F C | C G B H | C'), { cols: 8, reads: 1 }), has = (x, k, n) => x.db.copies(k) === n, sum = (x) => x.db.wrote;
/* three ways to delete: what does the next read find, and how many entries go to disk for it? */
const ways = () => { const a = plant(OLD), files = a.levels.flat().filter((r) => r.items.some((e) => e.k === 'C')).reduce((n, r) => n + a.file(r, a.fileOf(r, 'C')).length, 0), b = plant(OLD); b.del('C'); const c = plant(OLD); c.mem = c.mem.filter((e) => e.k !== 'C'); return [[null, files], [b.get('C'), 1], [c.get('C'), 0]]; };
const CHAPTERS = [
  { name: 'Never look for the old one', hook: 'A write does not search for the place of the old value. Where does it go?', live: work, start: () => fresh(new LSM(), { cols: 8 }), steps: [
    { t: 'Two places at once', s: 'A write goes to two places: the end of a log on disk, and a small table in memory.', do: [[.3, (x) => write(x, 'D')]], is: (x) => x.db.log.length === 1 && x.db.mem.length === 1 },
    { t: 'Always in order', s: 'They came as D, A, F, C. The log keeps that order. The table in memory is always sorted.', do: [[.2, (x) => write(x, 'A')], [.9, (x) => write(x, 'F')], [1.6, (x) => write(x, 'C')]], is: (x) => x.db.log.map((e) => e.k).join('') === 'DAFC' && x.db.mem.map((e) => e.k).join('') === 'ACDF' },
    { t: 'Memory is full', key: 1, s: 'The whole table goes to disk as one sorted file. Its log is not needed any more.', do: [[.5, flush]], secs: 1.7, is: (x) => !x.db.mem.length && !x.db.log.length && x.db.levels[0].length === 1 },
    { t: 'C changes', key: 1, s: 'It stays. A file is never changed. C2 goes to memory, and C1 stays where it is.', do: [[.3, (x) => write(x, 'C')]], is: (x) => has(x, 'C', 2),
      ask: { q: 'C is written a second time. What happens to the C1 on disk?', options: [{ t: 'C2 replaces it in the file', no: 'finding and changing it would be the slow way' }, { t: 'It is deleted first', no: 'nobody even looks for it' }, 'It stays there'], right: () => { const t = plant('D A F C | C'), e = t.levels[0][0].items.find((e) => e.k === 'C'); return e?.v === 1 ? 2 : e ? 0 : 1; } } },
    { t: 'Three times C', s: 'A second file, and one more change. Now there are C1, C2 and C3. Which one is right?', do: [[.2, (x) => write(x, 'G')], [.6, (x) => write(x, 'B')], [1, (x) => write(x, 'H')], [2.1, flush], [2.8, (x) => write(x, 'C')]], is: (x) => has(x, 'C', 3) && x.db.get('C') === 3 },
  ] },
  { name: 'Where is C?', hook: 'C is there three times. How does a read find the right one?', live: work, start: little, steps: [
    { t: 'From new to old', s: 'A read starts with what is newest and stops at the first C. Memory has it: no file is opened.', do: [[.3, (x) => read(x, 'C')]], until: idle, is: (x) => x.look.e.v === 3 && x.look.opened === 0 },
    { t: 'One file, then the next', s: 'D is not in memory and not in the newer file. The older one has it: two files opened.', do: [[.3, (x) => read(x, 'D')]], until: idle, is: (x) => x.look.e.k === 'D' && x.look.opened === 2 },
    { t: 'An hour later', s: 'Now there are 8 files on three levels. Below level 0, no two files of a level share a key.', do: [[.3, (x) => { x.look = null; x.db = big(); x.cols = 16; x.ring('add'); }]], secs: 2, is: (x) => x.db.fileCount === 8 && [1, 2].every((n) => { const l = x.db.levels[n][0].items.map((e) => e.k); return new Set(l).size === l.length; }) },
    { t: 'Q was never written', key: 1, s: 'Four: both on level 0, and one on each level below. Only then is it sure that Q is not there.', do: [[.3, (x) => read(x, NOBODY)]], until: idle, is: (x) => x.look.opened === 4 && !x.look.e,
      ask: { q: 'Nobody ever wrote Q. How many of the 8 files does a read open before it knows?', options: [{ t: 'One, the newest', no: 'an older file could still have it' }, 'Four', { t: 'All eight', no: 'below level 0 only one file of a level can have it' }], right: () => [1, 4, 8].indexOf(big().look(NOBODY).opened) } },
    { t: 'Ask the filters', key: 1, s: 'Each file has a small **Bloom filter** in memory. It says "not here" or "maybe". This time: no file.', do: [[.2, (x) => { x.look = null; x.db.o.bits = 10; x.ring('add'); }], [1, (x) => read(x, NOBODY)]], until: idle, is: (x) => x.look.opened === 0 && x.look.asked === 4 },
  ] },
  { name: 'Somebody has to tidy up', hook: 'Files pile up, and old versions with them. When do they go?', live: work, start: () => fresh(big(), { bill: 1 }), steps: [
    { t: 'Level 0 is full', s: 'Level 0 may hold two files. Now they have to go down, together with all of level 1.', do: [[.4, (x) => { x.mark = 1; x.ring('step', .6); }]], secs: 1.6, is: (x) => x.db.need() === 0 && x.db.levels[0].length === 2 },
    { t: 'The merge', key: 1, s: '13 keys. Smallest first, and only the newest version goes on. Level 1 is written again as well.', do: [[.2, (x) => { x.mark = 0; merge(x, 0); }]], until: idle, is: (x) => x.db.bill.merge[1] === 13 && x.db.size(0) === 0,
      ask: { q: 'You wrote 8 keys since the last merge. How many keys does this merge write to disk?', options: [{ t: '8, the new ones', no: 'the keys of level 1 are written again too' }, '13', { t: '32, all of them', no: 'level 2 is not touched yet' }], right: () => { const t = big(); return [8, 13, 32].indexOf(t.merge(0).out.length); } } },
    { t: 'One level down', s: 'Level 1 has room for 8 keys, not for 13. So it goes on into level 2, and all of that is written again.', do: [[.3, (x) => { x.pace = .15; merge(x, 1); }]], until: idle, is: (x) => x.db.need() < 0 && x.db.size(1) === 0 && x.db.size(2) === 16 },
    { t: 'The bill', key: 1, s: (x) => `Every key is there once. For ${x.db.bill.you} keys of yours, the disk has written ${sum(x)}. That is the price.`, do: [[.2, (x) => x.ring('step', .9, 'bright')]], secs: 1.6, is: (x) => sum(x) === 45 && x.db.bill.you === 8 && [...KEYS].every((k) => has(x, k, 1)) },
  ] },
  { name: 'Deleting is writing', hook: 'C has to go. But a file is never changed. What now?', live: work, start: () => fresh(plant(OLD), { reads: 1 }), steps: [
    { t: 'Delete C', key: 1, s: 'A marker, **C×**. It is written like any other key, and it is newer than every C on disk.', do: [[.3, (x) => write(x, 'C', true)]], is: (x) => x.db.look('C').e.dead && has(x, 'C', 3),
      ask: { q: 'C2 and C1 lie in files that never change. What does a delete write?', options: [{ t: 'Both files again, without C', no: 'eight keys, to get rid of one' }, 'A marker: C is gone', { t: 'Nothing, it clears memory', no: 'the next read would find C2 on disk' }], right: () => { const w = ways(), ok = w.map(([v, n], i) => [v, n, i]).filter(([v]) => v === null); return ok.sort((a, b) => a[1] - b[1])[0][2]; } } },
    { t: 'The first hit counts', s: 'A read meets the marker first and stops. C is gone, although two copies still lie on disk.', do: [[.3, (x) => read(x, 'C')]], until: idle, is: (x) => x.look.e.dead && x.db.get('C') === null && has(x, 'C', 3) },
    { t: 'The marker goes down', s: 'The merge drops C2, but it keeps the marker: on level 2 there is still a C1.', do: [[.3, (x) => { x.look = null; flush(x); }], [1.2, (x) => merge(x, 0)]], until: idle, is: (x) => x.db.look('C').e.dead && x.db.levels[1][0].items.some((e) => e.dead) && has(x, 'C', 2) },
    { t: 'What if it went too?', key: 1, bad: 1, s: 'C1. With the marker gone, nothing hides it any more. **What was deleted is back.**', do: [[.4, (x) => { x.keep = x.db; x.db = early(); x.wrong = 1; x.ring('off'); }], [1.3, (x) => read(x, 'C')]], until: idle, is: (x) => x.look.e.v === 1 && !x.look.e.dead,
      ask: { q: 'Say this merge had dropped the marker too. What does the next read of C find?', options: [{ t: 'Nothing, C is deleted', no: 'the marker was the only one who knew that' }, 'C1', { t: 'C2', no: 'the merge has dropped that one' }], right: () => { const v = early().get('C'); return v === null ? 0 : v === 1 ? 1 : 2; } } },
    { t: 'Both go', key: 1, s: 'On the last level the marker meets C1. Nothing older can be left, so both go. Now C is really gone.', do: [[.1, (x) => { x.db = x.keep; x.wrong = 0; x.look = null; }], [.8, (x) => { x.pace = .15; merge(x, 1); }]], until: idle, is: (x) => has(x, 'C', 0) && x.db.get('C') === null },
  ] },
];
export const story = proves(CHAPTERS);

/* ---------- break it: writes and reads without an end ---------- */
const NEVER = 99, ROOM = 64;
const free = (v) => fresh(new LSM({ mem: v.mem, runs: v.runs, bits: v.bits }), { live: 1, r: dice(4), rate: v.rate, line: [], gap: 0, due: .6, reads: 1, next: 2.4, turn: 0, stall: 0, pace: .1, full: 0 });
/* files a read for a key that does not exist has to open, on average, as things are now */
const missing = (t) => { const l = ['I', 'L', 'O', 'Q'].map((k) => t.look(k).opened); return l.reduce((a, b) => a + b, 0) / l.length; };
function traffic(x, dt) {
  work(x, dt); const t = x.db, coming = x.air.filter((f) => f.to === 'mem').length; x.due -= dt * (x.full ? 0 : x.rate); while (x.due <= 0) { x.due += 1; if (x.line.length < 12) x.line.push(x.r() < .06 ? ['-', KEYS[x.r() * 16 | 0]] : ['+', KEYS[x.r() ** 1.25 * 16 | 0]]); }
  x.full = t.onDisk + t.o.mem > ROOM && t.o.runs === NEVER ? 1 : 0; x.gap -= dt;
  if (t.full && !coming && x.gap <= 0) { if (!x.full && t.levels[0].length < t.o.runs + 1) { flush(x); x.gap = .3; x.stall = 0; } else x.stall += dt; }
  if (!t.job && t.need() >= 0) merge(x, t.need());
  if (x.line.length && t.mem.length + coming < t.o.mem && x.gap <= 0) { const [op, k] = x.line.shift(); write(x, k, op === '-'); x.gap = Math.min(.24, .6 / x.rate); }
  if (!x.look?.on && (x.next -= dt) <= 0) { read(x, x.turn++ % 2 ? NOBODY : KEYS[x.r() * 16 | 0]); x.next = 2.2; }
}

/* ---------- the mission: any two files? ---------- */
const FOUR = 'A C D F | B C E G | A D H J | B C E K |', LETTERS = [...KEYS], FOUND = [...'ABCDEFGHJK'];
function pairOf(v) { const t = plant(FOUR), was = LETTERS.map((k) => t.look(k).e?.v ?? null), a = 4 - v.a, b = 4 - v.b; if (a === b) return null; t.pair(a, b); while (t.next()); t.end(); const bad = LETTERS.filter((k, i) => (t.look(k).e?.v ?? null) !== was[i]); return { t, was, bad }; }

/* ---------- the scene ---------- */
export default {
  id: 'lsm-trees', rule: 'Never look for the old value. Write the new one, and tidy up later.', made: 'A real LSM tree, but a small one: four keys in a file, not a million',
  create({ ring, mini }) {
    const st = createStory(CHAPTERS, { ring }); let v = {}, spot = [], say = null;
    const begin = () => { st.open(free(v), traffic); say = null; };
    if (mini) { const x = free({ mem: 4, runs: 2, bits: 0, rate: 3.4 }); x.pace = .085; for (const k of 'CAFDKBHEPJNGTMRS') { x.db.put(k); } for (const k of 'BDPT') x.db.put(k); st.open(x, traffic); }
    const scene = {
      chapters: st.chapters, follow: st.follow, tick: st.tick, get rest() { return st.rest; }, close: 'An LSM tree writes first and tidies up later. Reads and merges pay for it, and filters keep the reads cheap.',
      facts() { const x = st.x, t = x.db; if (x.bill || x.live) return [['Keys you wrote', t.bill.you], ['Keys the disk wrote', t.wrote]]; if (x.pair) return [['Files on level 0', t.levels[0].length], ['Old values that came back', x.pair.over ? x.pair.bad.length : 0]]; return x.reads ? [['Files opened', x.look?.seen ?? 0], ['Files on disk', t.fileCount]] : [['Keys in memory', `${t.mem.length} of ${t.o.mem}`], ['Files on disk', t.fileCount]]; },

      lead: 'Writes and reads run without an end. Stop tidying up, or turn off the filters, and see who pays.',
      knobs: [
        { kind: 'dial', id: 'runs', name: 'Merge at', value: 2, list: [1, 2, 3, 4, 6, 8, NEVER], show: (n) => (n === NEVER ? 'never' : `${n} ${n === 1 ? 'file' : 'files'}`) },
        { kind: 'dial', id: 'mem', name: 'Memory', value: 4, list: [2, 4, 8], show: (n) => `${n} keys` },
        { kind: 'dial', id: 'rate', name: 'Writes', value: 2, list: [1, 2, 3, 5, 8], show: (n) => `${n}/s` },
        { kind: 'pick', id: 'bits', name: 'Bloom filters', value: 10, options: [[10, 'on, 10 bits a key'], [0, 'off']] },
        { kind: 'do', id: 'miss', name: 'Read Q', what: 'a key that nobody ever wrote' }, { kind: 'do', id: 'del', name: 'Delete C', what: 'and watch the marker go down' },
      ],
      own: { label: 'Your turn', value: 'get C', go: 'Do it', run(text) { const m = /^\s*(put|get|del|delete|read|write)\s+([a-z])\s*$/i.exec(text); if (!m) return 'Type put, get or del and one letter, for example: put C'; const x = st.x, k = m[2].toUpperCase(); if (/get|read/i.test(m[1])) read(x, k); else x.line.unshift([/put|write/i.test(m[1]) ? '+' : '-', k]); return ''; } },
      free(x) { v = { ...x }; begin(); },
      set(q, id) { v = { ...q }; const x = st.x; if (!x.live || id === '*') { begin(); return; } const o = x.db.o; o.mem = v.mem; o.runs = v.runs; o.bits = v.bits; x.rate = v.rate; for (const l of x.db.levels) for (const r of l) r.filters = null; x.db.bill = { you: 0, log: 0, flush: 0, merge: [], opened: 0, reads: 0 }; if (id === 'bits') { read(x, NOBODY); x.next = 3; } if (id === 'mem' && x.db.full) flush(x); },
      press(id) {
        const x = st.x; if (id === 'miss') { read(x, NOBODY); return undefined; } if (id === 'del') { x.line.unshift(['-', 'C']); return undefined; }
        const [n, rid, i] = id.split('.').map(Number), t = x.db, r = t.levels[n]?.find((r) => r.id === rid); if (!r) return undefined; const f = t.file(r, i); if (!f.length) return undefined;
        return { name: `A file on level ${n}`, what: `${f.length} ${f.length === 1 ? 'entry' : 'entries'}, from ${f[0].k} to ${f.at(-1).k}. ${n ? 'A merge wrote it.' : 'It came out of memory as it is.'} It will never change, only a merge can replace it.`, acts: [[`Read ${f[0].k}`, () => read(x, f[0].k)], ...(t.job || t.o.runs === NEVER ? [] : [[`Merge level ${Math.min(n, 1)} now`, () => merge(x, Math.min(n, 1))]])] };
      },
      tell() {
        const x = st.x, t = x.db, b = t.bill, miss = missing(t), wa = b.you > 7 ? t.wrote / b.you : 0, m = miss === 1 ? '1 file' : `${+miss.toFixed(1)} files`;
        if (x.full) return { text: `The disk is full: ${t.onDisk} entries for 16 keys. Nobody has thrown the old versions away.`, bad: 1, acts: [['Merge at 2 files', (d) => d.put('runs', 2)]] };
        if (t.o.runs === NEVER) return { text: `${t.levels[0].length} files on level 0, and they only get more. ${t.o.bits ? 'The filters still keep the reads short.' : `A read for a key that is not there opens ${m}.`}`, bad: t.levels[0].length > 5 ? 1 : 0, acts: [['Merge at 2 files', (d) => d.put('runs', 2)], ...(t.o.bits ? [['Filters off', (d) => d.put('bits', 0)]] : [])] };
        if (x.stall > .3 || x.line.length > 5) return { text: `Writes have to wait: ${x.line.length} in line. Memory is full, level 0 is full, and the merge is not done yet.`, bad: 1, acts: [['Fewer writes', (d) => d.put('rate', 1)], ['More room in memory', (d) => d.put('mem', 8)]] };
        if (!t.o.bits) return { text: `Without filters, a read for a key that is not there ${/^0 /.test(m) ? 'has to look into every file' : `opens ${m} on average. It has to look everywhere`}.`, acts: [['Filters on', (d) => d.put('bits', 10)]] };
        return { text: `${wa ? `For each key of yours the disk writes ${wa.toFixed(1)}.` : 'Every write goes to the log and to memory.'} ${miss < .01 ? 'A key that is not there costs no file at all: the filters know.' : `A key that is not there costs ${m}: a filter was wrong.`}`, acts: t.o.runs < 6 ? [['Merge later, at 6 files', (d) => d.put('runs', 6)]] : [['Merge earlier', (d) => d.put('runs', 2)]] };
      },
      meters() { const x = st.x, t = x.db, b = t.bill, live = new Set([...t.mem, ...t.levels.flat().flatMap((r) => r.items)].map((e) => e.k)).size; return [['Written per key', b.you > 7 ? `${(t.wrote / b.you).toFixed(1)}×` : 'counting'], ['Files on disk', t.fileCount, t.fileCount > 12], ['Versions of a key', live ? (t.onDisk / live).toFixed(1) : '0', live && t.onDisk / live > 3]]; },
      spots: () => spot,

      mission: {
        name: 'Any two files?', say: 'Level 0 has four files, and a read may have to open all of them. Two should become one.', tempt: 'A merge always keeps the newest version. So take **any two files** and put the result in the place of the newer one. Nothing can get lost.', goal: 'Find two files whose merge brings an **old value** back.',
        knobs: [{ kind: 'pick', id: 'a', name: 'One file', value: 4, options: [[4, '4, newest'], [3, '3'], [2, '2'], [1, '1, oldest']] }, { kind: 'pick', id: 'b', name: 'And the other', value: 3, options: [[4, '4, newest'], [3, '3'], [2, '2'], [1, '1, oldest']] }],
        check(q) { const r = pairOf(q); if (!r) return { ok: 'illegal', said: 'Pick two different files.' }; if (!r.bad.length) return { ok: 'same', said: `Every key still reads as before. With files ${Math.max(q.a, q.b)} and ${Math.min(q.a, q.b)}, nothing old comes back.` }; const k = r.bad[0], i = LETTERS.indexOf(k); return { ok: 'broken', said: `A read of ${k} used to find ${k}${r.was[i]}. Now it finds ${k}${r.t.look(k).e.v}, an older value.` }; },
        watch: (q) => `Files ${Math.max(q.a, q.b)} and ${Math.min(q.a, q.b)} become one, in the place of file ${Math.max(q.a, q.b)}. Then a read goes from new to old.`,
        hint: 'The result jumps over every file that lies between the two. What do those files know?',
        why: 'A1 travelled up with the newer file and now lies in front of A2. The order of the files is their age, so only neighbours may be merged. RocksDB keeps to that as well.', breaks: { a: 4, b: 1 },
      },
      stand(q) { st.open(fresh(plant(FOUR, { runs: 4, file: 8 }), { deep: 0, pick: [4 - q.a, 4 - q.b], pair: { bad: [] } }), work); },
      trial(q, instant) { const r = pairOf(q) || pairOf({ a: 4, b: 3 }), k = r.bad[0] || 'A', two = [4 - q.a, 4 - q.b]; st.play(fresh(plant(FOUR, { runs: 4, file: 8 }), { deep: 0, pick: two, pair: { bad: r.bad }, pace: .3, wrong: r.bad.length ? 1 : 0 }), { live(x, dt) { work(x, dt); if (!x.db.job && !x.pair.read && x.pair.go && !x.fall.length) { x.pair.read = 1; x.pair.over = 1; read(x, k); } }, do: [[.6, (x) => { x.pick = null; x.db.pair(...two); x.wait = .5; x.done = 0; x.pair.go = 1; }]], secs: 2, until: (x) => idle(x) && x.pair.read }, instant); },
      draw,
    };

    /* ---------- the picture ---------- */
    /* where everything is: one row for memory, one for each level, and one for the files a merge is writing */
    function places(p, x) {
      const t = x.db, { w, h, slim: S, mini: M } = p, F = t.o.file, cols = x.cols, deep = x.deep ?? (cols < 16 ? 0 : 2), left = M ? 5 : S ? 7 : 100, right = M ? 5 : S ? 7 : 16, gf = M ? 4 : S ? 6 : 13, W = w - left - right, pitch = Math.min((W - gf * (cols / 4 - 1)) / cols, M ? 60 : S ? 42 : 76), gap = M ? 1.6 : S ? 1.8 : 4, cw = pitch - gap, mid = left + W / 2, j = t.job;
      const span = (n) => n * pitch - gap + Math.floor((n - 1) / F) * gf, X = (from, i) => from + i * pitch + Math.floor(i / F) * gf, all = cols * pitch - gap + (cols / 4 - 1) * gf;
      /* level 0: the oldest file at the right end of the last line, every newer one to the left of it */
      const l0 = t.levels[0], one = span(Math.max(2, t.o.mem)) + gf, per = Math.max(1, Math.floor((all + gf + 1) / one)), most0 = t.o.runs === NEVER ? 0 : t.o.runs, wide = Math.min(per, Math.max(most0, l0.length, 2)), lines = [[]]; let room = all; for (let i = l0.length - 1; i >= 0; i--) { const q = span(l0[i].items.length); if (q > room + 1) { lines.push([]); room = all; } lines.at(-1).push([l0[i], q]); room -= q + gf; } const need0 = Math.max(lines.length, Math.ceil(most0 / per));
      const rows = ['mem', ...(cols < 16 ? ['log'] : [])]; for (let i = 0; i < need0; i++) rows.push(`0.${i}`); if (j?.to === 0) rows.push('new'); for (let n = 1; n <= deep; n++) { rows.push(`${n}`); if (j?.to === n) rows.push('new'); } if (x.pair) rows.push('find');
      const top = M ? 3 : S ? 14 : 10, R = Math.min((h - top - (M ? 3 : S ? 4 : 8)) / rows.length, M ? 40 : S ? 76 : 126), pad = M ? 2.4 : S ? 4 : 8, ch = Math.max(8, Math.min(R - pad * 2 - (M ? 2 : S ? 15 : 14), cw * (M ? 1.3 : S ? 1.55 : 1.02), 60)), y0 = top + Math.max(0, (h - top - (M ? 3 : S ? 4 : 8) - R * rows.length) / 2), Y = Object.fromEntries(rows.map((r, i) => [r, y0 + R * i + (R - ch) / 2])), G = { t, F, cw, ch, pitch, pad, gf, mid, left, right, Y, R, rows, deep, at: new Map(), files: [], lane: null, hole: [], span, X };
      const put = (items, from, y, n, run, level) => { items.forEach((e, i) => G.at.set(e.id, [X(from, i), y, n])); if (run) for (let f = 0; f * F < items.length; f++) { const c = Math.min(F, items.length - f * F); G.files.push({ run, file: f, level, x: X(from, f * F) - pad, y: y - pad, w: c * pitch - gap + pad * 2, h: ch + pad * 2 }); } };
      const m = Math.max(t.o.mem, t.mem.length); G.memX = mid - span(m) / 2; G.memW = span(m); put(t.mem, G.memX, Y.mem, 'mem'); for (let i = 0; i < m; i++) G.hole.push(['m' + i, X(G.memX, i), Y.mem]);
      const line = Math.min(all, Math.max(wide * one - gf, ...lines.map((l) => l.reduce((a, [, q]) => a + q + gf, -gf)))), end = mid + line / 2; G.zero = [mid - line / 2, line]; G.wait = [];
      lines.forEach((l, i) => { let at = end; const y = Y[`0.${need0 - 1 - i}`]; for (const [r, q] of l) { put(r.items, at - q, y, 0, r, 0); at -= q + gf; } if (i === lines.length - 1) for (let k = l0.length; k < Math.min(most0, per); k++) { const q = span(t.o.mem); if (at - q < mid - line / 2 - 2) break; G.wait.push([at - q - pad, y - pad, q + pad * 2, ch + pad * 2]); at -= q + gf; } });
      for (let n = 1; n <= deep; n++) { const r = t.levels[n]?.[0], most = n < t.o.deep ? t.most(n) : KEYS.length, c = Math.min(cols, Math.max(most, r?.items.length || 0)), from = mid - span(c) / 2; if (r) put(r.items, from, Y[n], n, r, n); for (let i = r?.items.length || 0; i < Math.min(most, cols); i++) G.hole.push([`${n}.${i}`, X(from, i), Y[n]]); G[`x${n}`] = from - pad; }
      if (j) { const guess = Math.min(cols, Math.max(j.out.length, j.reads - j.dropped)), from = mid - span(guess) / 2; j.out.forEach((e, i) => G.at.set(e.id, [X(from, i), Y.new, j.to])); G.lane = [from - pad, Y.new - pad, span(guess) + pad * 2, ch + pad * 2]; }
      G.me = M ? [w / 2, -14] : S ? [22, Y.mem + ch * .8] : [54, Y.mem + ch * .62]; G.logX = null; const free = w - right - end;
      if (cols < 16) G.logX = [mid - pitch * 1.48, Y.log + ch * .1, pitch * .74, ch * .78]; else if (!M && free > (S ? 78 : 160)) G.logX = [w - right - (S ? 72 : 146), Y['0.0'] + (S ? ch * .18 : ch * .16), S ? 18 : 36.5, S ? ch * .8 : ch * .8];
      G.sea = (Y.mem + ch + pad + Y[rows[1]] - pad) / 2 - (S ? 4 : 0); return G;
    }

    function draw(p) {
      const x = st.x; if (!x?.db) return; const G = places(p, x), { t, cw, ch, pad, Y, F } = G, { w, h, slim: S, mini: M } = p, s = small(p), size = M ? 9 : S ? Math.min(17, cw * .62) : Math.min(24, cw * .46), l = x.look, j = t.job;
      /* memory above, disk below */
      p.raw((g) => { const q = g.createLinearGradient(0, G.sea, 0, h); q.addColorStop(0, 'rgba(5,11,18,.5)'); q.addColorStop(1, 'rgba(3,7,12,.78)'); g.fillStyle = q; g.fillRect(0, G.sea, w, h - G.sea); g.strokeStyle = 'rgba(124,188,255,.34)'; g.lineWidth = M ? .8 : 1.4; g.setLineDash([2, 5]); g.beginPath(); g.moveTo(0, G.sea); g.lineTo(w, G.sea); g.stroke(); });
      const bits = t.o.bits && !M, fx = S ? G.memX + G.memW + 20 : G.memX + G.memW + 92, fw = w - G.right - fx - (S ? 0 : 6);
      if (!M && !(bits && fw > 60)) { p.word('mem', w - G.right, G.sea - (S ? 5 : 8), 'memory', { size: s, align: 'right' }); } if (!M && !(S && G.logX && x.cols === 16)) p.word('disk', w - G.right, G.sea + s + (S ? 2 : 5), 'disk', { size: s, align: 'right' });

      /* plates and empty places */
      p.plate('memory', G.memX - pad, Y.mem - pad, G.memW + pad * 2, ch + pad * 2, { warm: t.full ? 1 : x.lit > .3 ? .5 : 0, see: .5, r: M ? 4 : 9 }); for (const [k, a, b] of G.hole) p.cell('h' + k, a, b, cw, ch, '', { ghost: 1, a: .5, tint: GREY, r: M ? 2 : 5 });
      const seen = new Map(); if (l) l.stops.forEach((q, i) => { if (q.at === 'file' && (i < l.i || (i === l.i && l.u >= 1))) seen.set(`${q.run.id}.${q.file}`, q.hit ? 2 : 1); });
      for (const f of G.files) { const q = seen.get(`${f.run.id}.${f.file}`), i = t.levels[0].indexOf(f.run), on = x.mark && f.level < 2, pick = x.pick?.includes(i); p.plate(`f${f.run.id}.${f.file}`, f.x, f.y, f.w, f.h, { warm: q || on || pick ? 1 : j?.runs.includes(f.run) ? .45 : 0, see: .55, r: M ? 4 : 9, from: { x: f.x, y: f.y - (f.level ? 0 : G.R * .6), quick: 0 } }); if (q === 1 && !S && !M) p.word(`no${f.run.id}.${f.file}`, f.x + f.w / 2, f.y + f.h + 15, `no ${l.k} here`, { size: s, align: 'center', color: PAPER }); }
      if (G.lane) p.plate('lane', ...G.lane, { dash: 1, warm: .8, see: .3, r: M ? 4 : 9 });

      /* the entries: a merge takes the smallest key of all inputs, so the next one of every input is lit */
      const heads = new Set(); if (j && !x.done) j.runs.forEach((r, i) => { const e = r.items[j.heads[i]]; if (e) heads.add(e.id); }); const hitId = l && l.e && (l.i === l.stops.length - 1 && l.u >= 1) ? l.e.id : 0;
      const cell = (e, q, o = {}) => p.cell('e' + e.id, q[0], q[1], cw, ch, M ? '' : name(e), { size, tint: e.dead ? [112, 44, 38] : TINT[q[2]], dash: e.dead, r: M ? 2 : 5, thick: M ? 1.5 : S ? 2.5 : 4, warm: e.id === hitId || (x.lit > .35 && x.last?.id === e.id) ? 1 : 0, on: heads.has(e.id) ? .9 : 0, stiff: 170, ...o });
      const taken = new Set(j ? j.out.map((e) => e.id) : []); x.fall.forEach(({ e }) => taken.add(e.id)); if (j) j.runs.forEach((r, i) => r.items.slice(0, j.heads[i]).forEach((e) => taken.add(e.id)));
      for (const lv of [t.mem, ...t.levels.flat().map((r) => r.items)]) for (const e of lv) if (!taken.has(e.id)) cell(e, G.at.get(e.id), lv === t.mem && !M ? { from: { x: G.at.get(e.id)[0], y: G.at.get(e.id)[1] - 10 } } : {}); if (j) { j.out.forEach((e) => cell(e, G.at.get(e.id))); }
for (const f of x.fall) { const q = G.at.get(f.e.id); if (q) p.cell('e' + f.e.id, q[0], q[1], cw, ch, M ? '' : name(f.e), { size, bad: 1, r: M ? 2 : 5, thick: M ? 1.5 : 3, out: [f.e.id % 2 ? 26 : -26, M ? 40 : 90], slow: 1 }); }

      /* the log: in the order in which things came */
      if (G.logX) { const [a, b, c, d] = G.logX; for (let i = 0; i < 4; i++) { const e = t.log[i]; if (e) p.cell('l' + e.id, a + i * c, b, c - (S ? 1.5 : 3), d, name(e), { size: size * .82, tint: [48, 60, 74], thick: 2, dim: .1 }); else p.cell('lh' + i, a + i * c, b, c - (S ? 1.5 : 3), d, '', { ghost: 1, a: .35 }); } if (x.cols === 16) p.word('logn', a, b - (S ? 5 : 8), 'Log', { size: s, color: PAPER, weight: 650 }); } for (const [i, q] of G.wait.entries()) p.plate('w' + i, ...q, { dash: 1, see: .2, r: M ? 4 : 9, a: .6 });

      /* the mission: what a read of every key finds now */
      if (x.pair) { const l = FOUND.map((k) => t.look(k).e), n = l.length, from = G.mid - (n * G.pitch - (G.pitch - cw)) / 2; l.forEach((e, i) => { const old = x.pair.over && x.pair.bad.includes(e.k); p.cell('r' + e.k, from + i * G.pitch, Y.find, cw, ch, name(e), { size, bad: old ? 1 : 0, tint: [48, 62, 78], thick: S ? 2.5 : 4 }); }); if (S) p.word('nfind', from, Y.find - pad - 4, 'What a read finds', { size: s, weight: 650, color: PAPER }); else { p.word('nfind', 14, Y.find + ch / 2 - 2, 'A read finds', { size: 15.5, weight: 650, color: PAPER, max: 84 }); p.word('sfind', 14, Y.find + ch / 2 + 17, x.pair.over && x.pair.bad.length ? `${x.pair.bad.length} old` : 'the newest', { size: s, color: x.pair.over && x.pair.bad.length ? CORAL : SUB, max: 84 }); } }

      /* names */
      if (!M) {
        const lab = (k, n, sub, bad, at) => { const y = Y[k] + ch / 2; if (S) { p.word('n' + k, Math.max(7, at), Y[k] - pad - 4, n, { size: s, weight: 650, color: PAPER }); return; } p.word('n' + k, 14, y + (sub ? -2 : 5), n, { size: 15.5, weight: 650, color: PAPER }); if (sub) p.word('s' + k, 14, y + 17, sub, { size: s, color: bad ? CORAL : SUB, max: 84 }); }, n = t.levels[0].length, z0 = G.zero[0] - pad;
        if (S) lab('mem', 'Memory', '', 0, G.memX - pad); if (x.cols < 16) { lab('log', 'Log', 'as they came', 0, G.logX[0]); lab('0.0', 'Level 0', `${n} of 2 files`, 0, z0); }
        else { lab('0.0', 'Level 0', `${n} ${n === 1 ? 'file' : 'files'}`, n > t.o.runs, z0); if (G.deep) { const n1 = t.size(1); lab('1', 'Level 1', `${n1} of ${t.most(1)}`, n1 > t.most(1), G.x1); lab('2', 'Level 2', `${t.size(2)} keys`, 0, G.x2); } if (Y.new !== undefined) lab('new', S ? `New files: ${j.out.length}` : 'New files', `${j.out.length} written`, 0, G.lane[0]); }
        const line = x.line?.length || 0; unit(p, 'me', 'people', G.me[0], G.me[1], { z: S ? .5 : .86, act: 0, pulse: 0, bad: line > 5 ? 1 : 0 }); if (line > 1) badge(p, S ? `${line}` : `${line} wait`, G.me[0] + (S ? 26 : 34), G.me[1] - (S ? 26 : 50), { back: line > 5 ? CORAL : [70, 86, 106] });
      }

      /* filters: a line of bits for each file, in memory */
      const lines = new Map(); if (bits && fw > 60) {
        const all = G.files.slice().sort((a, b) => a.level - b.level || t.levels[a.level].indexOf(a.run) - t.levels[b.level].indexOf(b.run) || a.file - b.file), fy = S ? 3 : 8, fh = G.sea - fy - (S ? 3 : 7), head = S ? 17 : 23, step = Math.min(S ? 6.5 : 11, (fh - head) / Math.max(1, all.length)); p.word('ft', fx, fy + (S ? 11 : 14), 'Filters', { size: s, weight: 650, color: PAPER }); if (!S) p.word('ft2', fx + p.text('Filters', s, 650) + 7, fy + 14, 'in memory', { size: s }); const cur = l?.on ? l.stops[l.i] : null, no = new Set(), yes = new Set(); if (l) l.stops.forEach((q, i) => { if (q.at === 'ask' && i <= l.i) (q.open ? yes : no).add(`${q.run.id}.${q.file}`); });
        p.raw((g) => all.forEach((f, i) => { const y = fy + head + i * step, k = `${f.run.id}.${f.file}`, q = t.filter(f.run, f.file), bw = Math.min(fw / q.m, S ? 3 : 6), now = cur && cur.at === 'ask' && `${cur.run.id}.${cur.file}` === k, c = yes.has(k) ? YELLOW : no.has(k) ? [132, 146, 160] : [104, 176, 255]; for (let b = 0; b < q.m; b++) { g.fillStyle = css(q.on[b] ? c : [44, 58, 74], q.on[b] ? (now || yes.has(k) || no.has(k) ? 1 : .6) : .8); g.fillRect(fx + b * bw, y, bw - (S ? .5 : 1), step - (S ? 1.4 : 2.4)); } if (now) { g.strokeStyle = css(PAPER); g.lineWidth = 1.4; g.strokeRect(fx - 2, y - 1.6, q.m * bw + 3, step + (S ? 1.2 : .8)); } }));
        all.forEach((f, i) => lines.set(`${f.run.id}.${f.file}`, [fx - (S ? 7 : 41), fy + head + (i + .4) * step]));
      }

      /* the read: a light that goes from new to old and stops at the first hit */
      const where = { me: [G.me[0] + (S ? 12 : 24), G.me[1] - (S ? 8 : 18)], mem: [G.memX - pad - (S ? 8 : 18), Y.mem + ch / 2], log: G.logX ? [G.logX[0] + Math.min(3, t.log.length) * G.logX[2] + G.logX[2] / 2, G.logX[1] + G.logX[3] / 2] : [w - 40, Y['0.0']] };
      if (l) {
        const names = S ? { 0: G.zero[0] - pad, 1: G.x1, 2: G.x2 } : {}, free = (f, X) => (f && S && names[f.level] !== undefined && (f.level || f.y + pad === Y['0.0']) ? Math.max(X, Math.max(7, names[f.level]) + p.text('Level 0', s, 650) + 17) : X), inside = [G.memX + G.memW / 2, Y.mem + ch + pad + (S ? 1 : 5)], stop = (q) => { if (q.at === 'ask') return lines.get(`${q.run.id}.${q.file}`) || inside; const f = G.files.find((f) => f.run === q.run && f.file === q.file); if (q.hit) { const a = G.at.get(q.hit.id); if (a) return q.at === 'mem' ? [a[0] + cw / 2, inside[1]] : [free(f, a[0] + cw / 2), a[1] - (S ? 5 : 9)]; } return f && q.at !== 'mem' ? [free(f, f.x + f.w / 2), f.y - (S ? 2 : 4)] : inside; };
        where.stop = stop(l.stops[l.i]); if (l.on && !M) { const a = l.i ? stop(l.stops[l.i - 1]) : [G.me[0] + (S ? 16 : 34), inside[1]], b = where.stop, u = ease(l.u), X = lerp(a[0], b[0], u), Y1 = lerp(a[1], b[1], u); p.comet((q) => [lerp(a[0], b[0], q), lerp(a[1], b[1], q)], u, BLUE, { r: S ? 10 : 15, tail: .4 }); const q = l.stops[l.i], ask = q.at === 'ask'; if (!ask || !S) badge(p, ask && l.u >= 1 ? `${l.k}? ${q.open ? 'maybe' : 'no'}` : `${l.k}?`, X, Y1, { back: ask && l.u >= 1 && !q.open ? [150, 164, 178] : BLUE }); } if (l.on && M) p.light(where.stop[0], where.stop[1], 13, BLUE);
      }
      air(p, x, where, { bend: S ? 6 : 14 });
      if (x.full && !M) badge(p, 'disk full', w / 2, G.sea + (S ? 0 : 0), { back: CORAL });
      spot = M ? [] : G.files.map((f) => ({ id: `${f.level}.${f.run.id}.${f.file}`, label: `File on level ${f.level}: ${t.file(f.run, f.file).map(name).join(', ')}`, x: clamp(f.x, 0, w - 10), y: clamp(f.y, 0, h - 10), w: Math.min(f.w, w - f.x), h: Math.min(f.h, h - f.y) }));
    }
    return scene;
  },
};
