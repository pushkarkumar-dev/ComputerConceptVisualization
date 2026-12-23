/* The write-ahead log. Boxes move between shelves, a shelf is a page, and a move changes two of them. Three places from top to bottom: the
   database's memory, the operating system's memory, the disk. When the power goes off, only the bottom is left (run/sims/wal.js decides what). */
import { createStory, proves, played, unit, badge, air, small } from '../kit.js';
import { clamp, ease, lerp, css, blend, count, YELLOW, BLUE, CORAL, PAPER, SUB, GREY } from '../pen.js';
import { Store, Shop, checkpoint } from '../sims/wal.js';

const CRATE = [166, 134, 96], SET = [46, 84, 126], SEAL = [34, 128, 118], NEVER = 1e9;

/* ---------- what takes time ---------- */
const state = (s, o = {}) => ({ s, dark: 0, hop: null, bar: null, head: null, lit: {}, n0: 0, told: 0, ids: 0, ...o });
const box = (x, a, b) => { x.s.move(a, b); x.hop = { a, b, u: 0 }; x.ring('add'); };
const write = (x) => { x.s.write(); x.ring('step', .7); };
const land = (x, l) => { l.forEach((q, i) => { q.at = x.t; q.i = i; }); if (l.length) x.ring('hit'); };
const fsync = (x, secs, then) => { x.bar = { u: 0, secs, then }; };
const save = (x, i, secs = .8) => { if (!x.s.may(i)) { x.no = { i, t: 1.5 }; x.ring('no'); return; } x.send(`m${i}`, `d${i}`, '', { secs, card: x.s.mem[i], page: i, then: (x) => { if (x.s.up) x.s.save(i); x.lit['d' + i] = 1; x.ring('hit'); } }); };
const off = (x) => { x.air = []; x.bar = null; x.hop = null; x.no = null; x.gone = { mem: x.s.mem && [...x.s.mem] }; x.s.off(); x.ring('off'); };
/* the restart: the reading head goes along the log and does again what has a commit line */
const on = (x, pace = .4) => { const plan = x.s.plan(); x.s.wake(); x.head = { plan, i: 0, t: .7, pace }; x.ring('add'); };
function run(x, dt) {
  const s = x.s; x.dark = clamp(x.dark + (s.up ? -dt * 2.2 : dt * 5)); for (const k in x.lit) x.lit[k] = Math.max(0, x.lit[k] - dt * 1.4); for (const l of [s.buf, s.os, s.log]) for (const q of l) q.id ??= ++x.ids;
  if (x.hop && (x.hop.u += dt / .7) >= 1) { x.lit['m' + x.hop.b] = 1; x.hop = null; } if (x.no && (x.no.t -= dt) <= 0) x.no = null; if (x.told > 0 && x.told < 1) x.told = Math.min(1, x.told + dt * 4);
  if (x.bar && (x.bar.u += dt / x.bar.secs) >= 1) { const f = x.bar.then; x.bar = null; f?.(x); }
  if (x.head) { const h = x.head; h.t -= dt; while (h && h.t <= 0) { const l = h.plan[h.i++]; if (!l) { x.head = null; x.read = h.plan.length; break; } h.t += h.pace; if (l.redo) { s.redo(l); x.lit['m' + l.page] = 1; if (h.pace > .1) x.send(`l${l.n}`, `m${l.page}`, String(l.to), { secs: .5 }); } if (h.pace > .1) x.ring(l.drop ? 'no' : 'step', .5 + h.i * .08); else if (h.i % 8 === 0) x.ring('step', h.i / h.plan.length, 'soft'); } }
  const first = s.log[0]?.n ?? s.safe, last = s.safe, to = Math.max(first, last - (x.cap || 90)); x.n0 += (to - x.n0) * (1 - Math.exp(-dt * 7)); if (Math.abs(to - x.n0) < .02) x.n0 = to;
}
const calm = (x) => !x.head && !x.bar && !x.hop && !x.no;
/* many customers: the simulation runs in slow motion, x.scale milliseconds in a second */
function trade(x, dt) {
  const q = x.shop; run(x, dt); if (!q || x.stop) return; if (x.phase === 'run') { if (x.after > 0) x.after -= dt; const f = q.fell, v = q.saved, n = q.per.length; q.step(dt * x.scale); if (q.fell !== f) land(x, q.fell); else if (q.o.log === 0 && q.per.length !== n) x.ring('step', .5, 'soft'); if (q.saved !== v && q.s.mem) x.send(`m${q.saved.i}`, `d${q.saved.i}`, '', { secs: .45, card: q.s.disk[q.saved.i], page: q.saved.i, then: (x) => { x.lit['d' + q.saved.i] = 1; } }); }
  else if (x.phase === 'dark') { if ((x.wait -= dt) <= 0) { on(x, Math.min(.06, 1.8 / Math.max(1, x.shop.crash.plan.length))); x.phase = 'read'; } } else if (!x.head) { q.again(); x.phase = 'run'; x.after = 9; if (x.auto) x.next = 5; }
  if (x.auto && x.phase === 'run' && (x.next -= dt) <= 0) cutPower(x);
}
const cutPower = (x) => { if (x.phase !== 'run') return; x.shop.off(); x.air = []; x.gone = { mem: null }; x.phase = 'dark'; x.wait = 1.1; x.ring('off'); };
const shop = (o, x = {}) => { const q = new Shop(o); return state(q.s, { shop: q, phase: 'run', layers: 3, scale: 5, ticks: 1, after: 0, ...x }); };
const alone = { clients: 40, together: 0, fsync: 5, every: NEVER }, group = { ...alone, together: 1 }, kept = {}, speed = (o) => (kept[JSON.stringify(o)] ??= (() => { const ms = o.early ? 60 : 400, q = new Shop(o).step(100), n = q.done; q.step(ms); return { rate: (q.done - n) / ms * 1000, share: q.share, risk: q.risk }; })()), tens = (n) => Math.round(n / 100) * 100;

/* ---------- the story ---------- */
/* the same moment with a log: page 1 is saved, page 2 is not. What does the restart make of it? */
const again = (cut) => { const s = new Store(); s.move(0, 1); s.write(); if (cut) s.sync(1); else { s.sync(); s.save(0); } s.off(); s.on(); return s; };
const moves = [[0, 1], [2, 3], [1, 2], [3, 0], [0, 2], [2, 1], [1, 3], [3, 2]], day = () => { const s = new Store({ pages: [7, 3, 6, 4] }); for (let i = 0; i < 40; i++) { const [a, b] = moves[i % 8]; s.move(s.mem[a] > 1 ? a : b, s.mem[a] > 1 ? b : a); s.write(); s.sync(); if (i === 12) s.save(1); if (i === 25) s.save(3); } return s; }, more = (x, k) => { const [a, b] = moves[k]; box(x, a, b); x.s.write(); land(x, x.s.sync()); };
const point = (x) => { const at = x.s.safe; x.point = at; let t = 0; [0, 1, 2, 3].forEach((i) => { x.todo.push([t, i]); t += .62; }); x.todo.push([t + .35, () => { x.s.cut(at); x.ring('off'); }]); };
const days = (x, dt) => { run(x, dt); for (const q of [...x.todo]) { q[0] -= dt; if (q[0] <= 0) { x.todo.splice(x.todo.indexOf(q), 1); if (typeof q[1] === 'function') q[1](x); else save(x, q[1], .5); } } };
const after = () => { const s = day(), at = s.safe; for (let i = 0; i < 4; i++) s.save(i); s.cut(at); for (const k of [0, 1, 3]) { s.move(...moves[k]); s.write(); s.sync(); } return s.plan().length; };
const CHAPTERS = [
  { name: 'Two pages, one move', hook: 'One box goes from shelf 1 to shelf 2. That is two changes, and the disk takes one at a time.', live: run, start: () => state(new Store({ log: false })), steps: [
    { t: 'One box moves', s: 'A box goes from shelf 1 to shelf 2. Each shelf is a page, and so far both changed only in memory.', do: [[.5, (x) => box(x, 0, 1)]], until: calm, is: (x) => x.s.mem.join() === '6,4' && x.s.disk.join() === '7,3' },
    { t: 'One page after the other', s: 'Now the pages have to be saved. Shelf 1 goes first. Shelf 2 is next in line.', do: [[.4, (x) => save(x, 0)]], secs: 1.8, is: (x) => x.s.disk.join() === '6,3' },
    { t: 'The power goes off', key: 1, bad: 1, s: 'Only 9. Shelf 1 was saved, shelf 2 was not. **One box is gone**, and nobody can tell where it was going.', do: [[.3, off], [1.8, (x) => on(x)]], secs: 3.6, until: calm, is: (x) => x.s.sum() === 9,
      ask: { q: 'Right now the power goes off. How many of the 10 boxes are there after the restart?', options: [{ t: '10', no: 'shelf 2 never got its box' }, '9', { t: '11', no: 'that would need shelf 2 to be saved first' }], right: () => { const s = new Store({ log: false }); s.move(0, 1); s.save(0); s.off(); s.on(); return [10, 9, 11].indexOf(s.sum()); } } },
  ] },
  { name: 'Write it down first', hook: 'What if the database made a note before it touches any page on the disk?', live: run, start: () => state(new Store()), steps: [
    { t: 'First the log', s: 'This time the change goes to the end of a **log** first: both new numbers, and a line that says commit.', do: [[.4, (x) => box(x, 0, 1)], [1.5, write], [1.9, (x) => land(x, x.s.sync())]], secs: 3, until: calm, is: (x) => x.s.log.length === 3 && x.s.disk.join() === '7,3' },
    { t: 'The pages can wait', s: 'The log is on the disk, so the move cannot get lost. The pages may follow whenever it suits.', do: [[.4, (x) => save(x, 0)]], secs: 1.8, is: (x) => x.s.disk.join() === '6,3' && x.s.may(1) },
    { t: 'The same bad moment', key: 1, s: 'It finishes the move. The log says that shelf 2 gets 4, and there is a commit line. All 10 boxes are there.', do: [[.3, off], [1.8, (x) => on(x)]], secs: 4, until: calm, is: (x) => x.s.sum() === 10 && x.s.mem.join() === '6,4',
      ask: { q: 'Power off, at the same moment as before: shelf 1 is saved, shelf 2 is not. What does the restart do?', options: [{ t: 'It takes the box back', no: 'the commit line says that the move counts' }, 'It finishes the move', { t: 'It cannot know what to do', no: 'both new numbers are in the log' }], right: () => { const m = again().mem.join(); return m === '7,3' ? 0 : m === '6,4' ? 1 : 2; } } },
    { t: 'Who goes first', s: 'That works because of one rule: a page has to wait until its lines are on the disk. The log is **ahead**.', do: [[.1, (x) => { const s = new Store(); Object.assign(x, { s, head: null, n0: 0, lit: {} }); }], [.7, (x) => box(x, 0, 1)], [1.9, (x) => save(x, 0)]], secs: 3.4, until: calm, is: (x) => !x.s.may(0) && x.s.disk.join() === '7,3' },
    { t: 'No commit line', key: 1, s: 'Power off before the commit line gets there. The restart finds half a move and drops it: 7 and 3, still 10.', do: [[.2, write], [.6, (x) => land(x, x.s.sync(1))], [1.7, off], [3.1, (x) => on(x)]], secs: 4.6, until: calm, is: (x) => x.s.mem.join() === '7,3' && x.s.log.length === 1 && again(1).mem.join() === '7,3' },
  ] },
  { name: 'Written is not saved', hook: 'write() comes back without an error. Is the line on the disk now?', live: run, start: () => state(new Store(), { layers: 3 }), steps: [
    { t: 'write() is quick', s: 'write() comes back at once, and the customer reads "done". But only the operating system has the lines.', do: [[.4, (x) => box(x, 0, 1)], [1.5, write], [2.2, (x) => { x.told = .01; x.ring('win'); }]], secs: 3.2, until: calm, is: (x) => x.s.os.length === 3 && !x.s.log.length && x.told === 1 },
    { t: 'Power off again', key: 1, bad: 1, s: 'Nowhere. The operating system had them in memory too. The customer read "done" for a move that never was.', do: [[.3, off], [1.8, (x) => on(x)], [2.4, (x) => { x.told = 2; x.ring('no'); }]], secs: 3.6, until: calm, is: (x) => x.s.mem.join() === '7,3' && !x.s.log.length,
      ask: { q: 'The customer has read "done". Now the power goes off. Where are the three lines?', options: [{ t: 'In the log on the disk', no: 'write() only hands them to the operating system' }, 'Nowhere', { t: 'In the pages', no: 'no page was saved yet' }], right: () => { const s = new Store(); s.move(0, 1); s.write(); s.off(); return s.log.length ? 0 : s.disk.join() === '7,3' ? 1 : 2; } } },
    { t: 'fsync waits', s: '**fsync** comes back only when the disk has the lines. Only then may anybody read "done". Here it takes 5 ms.', do: [[.1, (x) => Object.assign(x, { s: new Store(), told: 0, head: null, n0: 0, lit: {} })], [.6, (x) => box(x, 0, 1)], [1.5, write], [2, (x) => fsync(x, 1.7, (x) => { land(x, x.s.sync()); x.told = .01; })]], secs: 4.4, until: calm, is: (x) => x.s.log.length === 3 && x.told === 1 },
    { t: 'One by one', key: 1, s: () => `About ${tens(speed(alone).rate)}. The disk has hardly anything to write. Everybody waits in line for an fsync of their own.`, do: [[.05, (x) => { const n = shop(alone, { scale: 7 }); delete n.s; Object.assign(x, n, { s: n.shop.s, told: 0, n0: 0, dark: 0, lit: {} }); }], [6, (x) => { x.stop = 1; }]], live: trade, secs: 6.2, until: (x) => x.stop, is: () => tens(speed(alone).rate) === 200,
      ask: { q: 'One fsync takes 5 ms, and every commit needs one. 40 customers want to commit all the time. How many commits a second?', options: ['About 200', { t: 'About 8,000', no: 'they wait for each other, one after the other' }, { t: 'About 40,000', no: 'a second has room for 200 fsyncs' }], right: () => [200, 8000, 40000].indexOf(tens(speed(alone).rate)) } },
    { t: 'All together', key: 1, s: () => `While one fsync runs, the others gather, and the next one takes them all. ${count(tens(speed(group).rate))} a second, and nobody is less safe.`, do: [[.05, (x) => { const n = shop(group, { scale: 7, stop: 0 }); delete n.s; Object.assign(x, n, { s: n.shop.s, n0: 0, lit: {} }); }], [6.4, (x) => { x.stop = 1; }]], live: trade, secs: 6.6, until: (x) => x.stop, is: () => speed(group).rate > 18 * speed(alone).rate && speed(group).risk.size === 0 },
  ] },
  { name: 'The log cannot grow for ever', hook: 'The log is long by now, and a restart has to read all of it. How does it get short again?', live: days, start: () => state(day(), { ticks: 1, todo: [], n0: 0 }), steps: [
    { t: 'A long way back', s: (x) => `The log has ${x.s.log.length} lines now, and most pages on the disk are old. A restart would have to read every line.`, do: [[.4, (x) => { x.scan = .001; }]], live: (x, dt) => { days(x, dt); if (x.scan) x.scan = Math.min(1, x.scan + dt / 1.6); }, secs: 2.6, is: (x) => x.s.log.length === 120 && [0, 1, 2, 3].filter((i) => x.s.dirty(i)).length >= 3 },
    { t: 'A checkpoint', key: 1, s: 'Now and then, the database saves every page that has changed: a **checkpoint**. The log before it can go.', do: [[.1, (x) => { x.scan = 0; }], [.4, point]], secs: 4.2, until: (x) => !x.todo.length && calm(x), is: (x) => !x.s.log.length && [0, 1, 2, 3].every((i) => !x.s.dirty(i)) },
    { t: 'A short way back', key: 1, s: () => `${after()} lines. All that is older lies in the pages already. The log has only what came after the checkpoint began.`, do: [[.2, (x) => more(x, 0)], [.9, (x) => more(x, 1)], [1.6, (x) => more(x, 3)], [2.9, (x) => { x.want = [...x.s.mem]; off(x); }], [4.2, (x) => on(x, .28)]], secs: 6, until: calm, is: (x) => x.read === after() && x.s.mem.join() === x.want.join(),
      ask: { q: 'Three more moves, three lines each. Then the power goes off. How many lines does the restart read?', options: [{ t: '129', no: 'the first 120 are gone, the pages have it all' }, { t: String(after()) }, { t: 'None', no: 'the three moves are only in the log' }], right: () => [129, 9, 0].indexOf(after()) } },
    { t: 'Somebody is behind', bad: 1, s: 'A second server reads the log too. If it falls behind, the log has to wait for it, and can fill the disk.', do: [[.1, (x) => { x.want = null; x.s.hold = x.s.safe; x.behind = x.s.safe; }], ...Array.from({ length: 30 }, (_, i) => [.5 + i * .1, (x) => { const [a, b] = moves[i % 8], s = x.s; s.move(s.mem[a] > 1 ? a : b, s.mem[a] > 1 ? b : a); s.write(); for (const l of s.sync()) l.at = x.t; if (i % 6 === 0) x.ring('step', i / 30, 'soft'); }]), [3.7, point]], secs: 7, until: (x) => !x.todo.length && calm(x), is: (x) => x.s.log.length === 90 && [0, 1, 2, 3].every((i) => !x.s.dirty(i)) },
  ] },
];
export const story = proves(CHAPTERS);

/* ---------- break it ---------- */
const opts = (v) => ({ clients: v.clients, fsync: v.fsync, together: v.who, early: v.when, log: v.log, every: v.every }), slow = (v) => Math.max(v.fsync, .55) / .85, open = (v) => shop(opts(v), { scale: slow(v), live: 1 });

/* ---------- the scene ---------- */
export default {
  id: 'wal', rule: 'First write down what you are going to do, on the disk. Then do it.', made: 'A real log in a small database, in slow motion',
  create({ ring, mini }) {
    const st = createStory(CHAPTERS, { ring }); let v = {}, spot = [];
    if (mini) st.open(shop({ clients: 14, fsync: 5, every: 60, pages: 4, boxes: 8 }, { layers: 2, scale: 9, auto: 1, next: 4 }), trade);
    const lost = (x) => x.shop.crash?.lost.length || 0;
    const scene = {
      chapters: st.chapters, follow: st.follow, tick: st.tick, get rest() { return st.rest; }, close: 'The log goes first, and fsync makes it real. Everything else may come later, or be done again.',
      facts() { const x = st.x, s = x.s; if (x.shop) return x.live ? [['Boxes', `${s.sum()} of ${x.shop.o.pages * x.shop.o.boxes}`], ['Time', `${Math.floor(x.shop.ms)} ms`]] : [['Commits', x.shop.done], ['Time', `${Math.floor(x.shop.ms)} ms`]]; const all = x.gone?.all ?? s.total, n = s.up ? s.sum() : s.sum(s.disk); return [['Boxes', s.up && !x.head ? `${n} of ${all}` : '?'], s.useLog ? ['Lines on the disk', s.log.length] : ['Pages to save', s.up ? s.dirt.filter(Boolean).length : 0]]; },

      lead: 'Customers move boxes all the time. Cut the power whenever you like, and see what is left.',
      knobs: [
        { kind: 'dial', id: 'clients', name: 'Customers', value: 40, list: [1, 5, 20, 40, 100] },
        { kind: 'dial', id: 'fsync', name: 'fsync', value: 5, list: [.1, 1, 5, 10], show: (n) => `${n} ms` },
        { kind: 'dial', id: 'every', name: 'Checkpoint', value: 300, list: [60, 300, 900, NEVER], show: (n) => (n === NEVER ? 'never' : `${n} lines`) },
        { kind: 'do', id: 'off', name: 'Power off', what: 'now, whatever is going on', head: 'Break it' },
        { kind: 'pick', id: 'when', name: 'A customer reads "done"', value: 0, options: [[0, 'after fsync'], [1, 'after write()']] },
        { kind: 'pick', id: 'who', name: 'One fsync is for', value: 1, options: [[1, 'all who wait'], [0, 'one customer']] },
        { kind: 'pick', id: 'log', name: 'Before a page is saved', value: 1, options: [[1, 'write the log'], [0, 'no log at all']] },
      ],
      free(q) { v = { ...q }; st.open(open(v), trade); },
      set(q, id) { v = { ...q }; const x = st.x; if (!x.live || id !== 'every' || !v.log) { st.open(open(v), trade); return; } x.shop.o.every = v.every; if (v.every < 200) x.shop.mark = Math.min(x.shop.mark, x.s.safe - v.every); x.lit.d0 = 1; },
      press(id) { const x = st.x; if (id === 'off') { cutPower(x); return undefined; } if (id === 'power') return { name: 'The disk', what: `${x.s.log.length} lines of the log and ${x.s.disk.length} pages. This is all that is left when the power goes off.`, acts: [['Power off', () => cutPower(x)]] }; return undefined; },
      tell() {
        const x = st.x, q = x.shop, c = q.crash, r = speed(opts(v)), rate = count(r.rate >= 1000 ? tens(r.rate) : Math.round(r.rate)), cut = ['Power off', () => cutPower(x)];
        if (x.phase !== 'run') return { text: x.phase === 'dark' ? 'No power. Everything above the disk is gone.' : v.log ? `The restart reads ${s1(c.plan.length)} of the log and does them again.` : 'The power is back. There is no log to read, so the pages stay as they are.', bad: x.phase === 'dark' ? 1 : 0 };
        if (c && x.after > 0) { if (c.missing) return { text: `${c.boxes} boxes, not ${c.boxes - c.missing}. One page was saved, the other was not, and there is no log to look it up.`, bad: 1, acts: [['Write a log', (d) => d.put('log', 1)], cut] }; if (c.lost.length) return { text: `${c.lost.length} moves are gone, although customers had read "done". Their lines were only in memory.`, bad: 1, acts: [['Say done after fsync', (d) => d.put('when', 0)], cut] }; return { text: `Nothing is lost: all ${c.boxes} boxes, and every move that somebody read "done" for. The restart read ${s1(c.plan.length)}.`, acts: [cut, ...(v.log && !v.when ? [['Say done after write()', (d) => d.put('when', 1)]] : [])] }; }
        if (!v.log) return { text: `No log: a move is done when both pages are saved, ${rate} a second. Cut the power between the two pages.`, acts: [cut] };
        if (v.when) return { text: `${rate} moves a second, because nobody waits for the disk. Right now ${q.risk.size} of them could still get lost.`, bad: q.risk.size > 0 ? 1 : 0, acts: [cut, ['Say done after fsync', (d) => d.put('when', 0)]] };
        return { text: `${rate} moves a second: one fsync is for ${v.clients === 1 ? 'the only customer' : `${v.who ? `about ${Math.max(1, Math.round(r.share))}` : 'one'} of ${v.clients} customers`}. ${s1(x.s.log.length)} to read if the power goes off now.`, acts: [cut, v.who ? ['An fsync for each one', (d) => d.put('who', 0)] : ['Share an fsync', (d) => d.put('who', 1)]] };
      },
      meters() { const x = st.x, r = speed(opts(v)); return [['Moves a second', count(r.rate >= 1000 ? tens(r.rate) : Math.round(r.rate))], ['Lines to read', count(x.s.log.length), x.s.log.length > 1000], ['Could get lost', x.shop.risk.size, x.shop.risk.size > 0]]; },
      spots: () => spot,

      mission: {
        name: 'When can the log go?', say: 'A checkpoint saves four pages, one after the other. While it is at work, a customer moves one more box.', tempt: 'When the last page is saved, everything is on the disk. So **all of the log up to now** can be thrown away.', goal: 'Find a move that is wrong or gone after a power cut.',
        knobs: [{ kind: 'pick', id: 'pair', name: 'The box moves from shelf', value: 2, options: [[0, '1 to 2'], [1, '2 to 3'], [2, '3 to 4']] }, { kind: 'pick', id: 'when', name: 'It moves when so many pages are saved', value: 2, options: [[0, 'none'], [1, '1'], [2, '2'], [3, '3'], [4, 'all 4']] }],
        check(q) { const r = checkpoint(q), a = q.pair + 1, b = q.pair + 2; if (r.got.join() === r.want.join()) return { ok: 'same', said: `All ${r.sum} boxes are there, and the last move counts. ${q.when === 4 ? 'It came later, so its lines are still in the log.' : 'Both pages were saved after it.'}` }; return { ok: 'broken', said: r.sum !== r.total ? `${r.sum} boxes after the restart, not ${r.total}. Shelf ${a} was saved before the move, shelf ${b} after it.` : `Still ${r.sum} boxes, but the last move is gone. Both pages were saved before it, and its lines were thrown away.` }; },
        watch: (q) => `The checkpoint saves page after page. The box moves when ${['none is', 'one is', 'two are', 'three are', 'all are'][q.when]} saved. Then the log goes, and then the power.`,
        hint: 'Look at the two shelves of the move. Which of them were saved before it?', why: 'A checkpoint takes time, and a page that was saved early does not have what came later. So only the log from before the checkpoint **began** may go. PostgreSQL starts to read at that place too, and calls it the redo point.', breaks: { pair: 0, when: 1 },
      },
      stand() { st.open(state(four(), { ticks: 0 }), run); },
      trial(q, instant) {
        const l = []; let t = .4; const late = () => { l.push([t, (x) => { box(x, q.pair, q.pair + 1); x.s.write(); }], [t + .75, (x) => land(x, x.s.sync())]); t += 1.25; };
        for (let i = 0; i < 4; i++) { if (q.when === i) late(); const at = t; l.push([at, (x) => save(x, i, .55)]); t += .72; } t += .2; l.push([t, (x) => { x.s.cut(x.s.safe); x.ring('off'); }]); t += .7; if (q.when === 4) late(); l.push([t, (x) => { x.want = [...x.s.mem]; off(x); }], [t + 1.1, (x) => on(x, .3)]);
        st.play(state(four(), { ticks: 0 }), { live: run, do: l, secs: t + 2.4, until: calm }, instant);
      },
      draw,
    };
    const s1 = (n) => `${count(n)} ${n === 1 ? 'line' : 'lines'}`, four = () => { const s = new Store({ pages: [7, 3, 6, 4] }); for (const [a, b] of [[0, 1], [2, 3]]) { s.move(a, b); s.write(); s.sync(); } return s; };

    /* ---------- the picture ---------- */
    function places(p, x) {
      const { w, h, slim: S, mini: M } = p, n = x.s.disk.length, three = x.layers === 3, yO = M ? h * .46 : h * (three ? .375 : .475), yD = three ? h * (S ? .525 : .52) : yO, sw = M ? 27 : n === 2 ? (S ? 98 : clamp(w * .262, 184, 262)) : n === 4 ? (S ? 63 : 132) : S ? 35 : 86, gap = M ? 4 : S ? 5 : n === 2 ? 22 : 12, sh = M ? 22 : S ? 60 : three ? 112 : 122, sx = w - (M ? 6 : S ? 5 : 18) - n * sw - (n - 1) * gap, my = M ? 14 : S ? Math.max(4, (yO - sh) / 2 + 1) : (yO - sh) / 2 + 2, dy = h - sh - (M ? 5 : S ? 5 : 14), lh = M ? 9 : S ? 20 : 34;
      const G = { n, sw, sh, sx, my, dy, yO, yD, lh, X: (i) => sx + i * (sw + gap), tx: M ? 6 : S ? 36 : 66, ty: yD + (M ? 6 : S ? 7 : 17), bx: M ? 6 : S ? 6 : 150, by: S ? yO - 24 : my + sh / 2 - 17, oy: (yO + yD) / 2 - lh / 2, at: new Map(), tick: M ? 1.7 : S ? 2.5 : 4.5 }; G.tw = w - G.tx - (M ? 6 : S ? 5 : 18); G.many = !!x.ticks; return G;
    }
    const wide = (l, S, old) => (old ? 11 : l.commit ? (S ? 54 : 82) : S ? 31 : 58);
    function draw(p) {
      const x = st.x; if (!x?.s) return; const { w, h, slim: S, mini: M } = p, s = x.s, G = places(p, x), z = small(p), { yO, yD, sw, sh, X } = G, off = x.dark; x.cap = Math.floor(G.tw / G.tick) - 2;
      p.raw((g) => { if (yD > yO) { g.fillStyle = 'rgba(70,104,140,.16)'; g.fillRect(0, yO, w, yD - yO); } const q = g.createLinearGradient(0, yD, 0, h); q.addColorStop(0, 'rgba(4,9,15,.62)'); q.addColorStop(1, 'rgba(2,5,9,.86)'); g.fillStyle = q; g.fillRect(0, yD, w, h - yD); g.strokeStyle = 'rgba(124,188,255,.3)'; g.lineWidth = M ? .8 : 1.3; g.setLineDash([2, 5]); g.beginPath(); if (yD > yO) { g.moveTo(0, yO); g.lineTo(w, yO); } g.moveTo(0, yD); g.lineTo(w, yD); g.stroke(); });
      if (!M) { p.word('zm', S ? 6 : 16, S ? 15 : 25, S ? 'Memory' : 'The database, in memory', { size: z }); if (yD > yO) { if (S) p.word('zo', w - 6, (yO + yD) / 2 + z * .36, 'Operating system', { size: z, align: 'right' }); else ['Operating system,', 'in memory too'].forEach((q, i) => p.word('zo' + i, 16, (yO + yD) / 2 - 3 + i * 17, q, { size: z })); } p.word('zd', S ? 6 : 16, h - (S ? 7 : 15), S ? 'Disk' : 'The disk', { size: z }); }

      /* the shelves: in memory, and on the disk below */
      const crate = (g, a, b, q, c) => { g.fillStyle = css(c.map((v) => v * .78)); g.fillRect(a, b, q, q); g.fillStyle = css(c.map((v) => Math.min(255, v * 1.12))); g.fillRect(a, b, q, q * .3); if (q > 12) { g.fillStyle = css(c.map((v) => Math.min(255, v * 1.34))); g.fillRect(a + q * .38, b, q * .24, q * .46); } };
      const shelf = (k, i, a, b, v, o = {}) => {
        const lit = x.lit[k] || 0, pad = M ? 3 : S ? 6 : 12, tiny = M || (S && G.n === 6), bs = M ? 5 : G.n === 6 ? 8.4 : S ? (G.n === 4 ? 9.4 : 12) : G.n === 2 ? 25 : 20, per = Math.max(1, Math.floor((sw - pad * 2 + 2) / bs)), top = b + (tiny ? (M ? 4 : 30) : S ? 24 : G.n === 6 ? 58 : 44); p.plate(k, a, b, sw, sh, { see: .82, fill: k[0] === 'm' ? [18, 36, 56] : [16, 26, 36], r: M ? 3 : S ? 6 : 10, warm: lit * .9, bad: o.bad ? 1 : 0, out: o.out, slow: o.out ? 1 : 0 });
        if (!M) { p.word(k + 't', tiny ? a + sw / 2 : a + pad, b + (S ? 17 : 27), tiny || (S && G.n === 4) ? `${i + 1}` : `Shelf ${i + 1}`, { size: z, align: tiny ? 'center' : 'left', max: sw - pad * 2 }); p.word(k + 'v', tiny ? a + sw / 2 : a + sw - pad, tiny ? b + 42 : b + (S ? 19 : G.n === 6 ? 50 : 32), String(v), { size: tiny ? 17 : S ? 19 : G.n === 6 ? 21 : 28, weight: 750, align: tiny ? 'center' : 'right', color: o.bad ? CORAL : PAPER }); }
        if (!tiny || M) p.raw((g) => { for (let j = 0; j < Math.min(v, per * 4); j++) crate(g, a + pad + (j % per) * bs, top + Math.floor(j / per) * (bs + (M ? 0 : 1)), bs - (S || M || G.n === 6 ? 1.6 : 3), blend(CRATE, YELLOW, j === v - 1 ? lit : 0)); });
      };
      for (const f of x.air) if (f.card !== undefined) { const u = f.u * f.u, a = X(f.page), b = lerp(G.my, G.dy, u); p.raw((g) => { g.fillStyle = 'rgba(38,78,120,.72)'; g.strokeStyle = css(BLUE, .9); g.lineWidth = M ? 1 : 1.8; g.beginPath(); g.roundRect(a, b, sw, sh, M ? 3 : S ? 6 : 10); g.fill(); g.stroke(); const q = S || M || G.n === 6 ? 8 : G.n === 2 ? 25 : 20, per = Math.max(1, Math.floor((sw - (S ? 10 : 24)) / q)); if (!M) for (let j = 0; j < Math.min(f.card, per * 3); j++) crate(g, a + (S ? 6 : 12) + (j % per) * q, b + sh * .38 + Math.floor(j / per) * q, q - (q > 12 ? 3 : 2), CRATE); }); }
      for (let i = 0; i < G.n; i++) { if (s.mem) { const hop = x.hop && x.hop.b === i ? 1 : 0, bad = x.want && s.up && !x.head && !x.air.length && s.mem[i] !== x.want[i]; shelf('m' + i, i, X(i), G.my, s.mem[i] - hop, { bad, out: [0, 30] }); } shelf('d' + i, i, X(i), G.dy, s.disk[i]); if (!M && s.up && s.dirty(i) && !x.shop && !x.head) p.word('o' + i, X(i) + sw / 2, G.dy - (S ? 4 : 8), S ? (G.n === 2 ? 'old' : '') : 'not saved yet', { size: z, align: 'center', color: SUB }); }
      if (x.hop) { const u = ease(x.hop.u), a = X(x.hop.a) + sw / 2, b = X(x.hop.b) + sw / 2, q = S ? 11 : 20; p.raw((g) => crate(g, lerp(a, b, u) - q / 2, G.my + sh * .55 - Math.sin(u * Math.PI) * sh * .5 - q / 2, q, YELLOW)); p.light(lerp(a, b, u), G.my + sh * .55 - Math.sin(u * Math.PI) * sh * .5, S ? 15 : 28, YELLOW, .5); }
      if (x.no) { const a = X(x.no.i), u = clamp((1.5 - x.no.t) / .5), d = Math.sin(Math.min(1, u) * Math.PI) * (yD - G.my - sh); p.raw((g) => { g.globalAlpha = .8; g.strokeStyle = css(CORAL); g.lineWidth = 2; g.setLineDash([6, 5]); g.beginPath(); g.roundRect(a, G.my + d, sw, sh, S ? 6 : 10); g.stroke(); }); badge(p, S ? 'wait' : 'wait for the log', a + sw / 2, yD - (S ? 12 : 18), { back: CORAL }); }

      /* the lines of the log: on their way down, and on the disk in the order in which they came */
      const say = (l) => (l.commit ? 'commit' : `${l.page + 1}: ${l.to}`), now = x.head ? x.head.plan[Math.max(0, x.head.i - 1)] : null, where = { me: [S ? 40 : 100, S ? 40 : G.my + 50] };
      if (!G.many) {
        const rowOf = (l, a, b, k) => l.forEach((q) => { const old = S && l.length > 6 && q.n < l.at(-1).n - 2, c = wide(q, S, old), here = now && k === 'log' && x.head.i > 0 && now.n === q.n, drop = x.head && k === 'log' && x.head.plan.some((d, i) => d.n === q.n && d.drop && i < x.head.i); where['l' + q.n] = [a + c / 2, b + G.lh / 2]; p.cell('L' + (q.id ?? 'n' + q.n), a, b, c, G.lh, old ? '' : say(q), { size: S ? 14 : 16.5, tint: q.commit ? SEAL : SET, warm: here && !drop ? 1 : 0, bad: drop ? 1 : 0, dash: k !== 'log', thick: k === 'log' ? (S ? 2.5 : 4) : 0, stiff: 90, out: [-14, 44], slow: 1, from: { x: a, y: b - (S ? 12 : 24) } }); a += c + (S ? 3 : 6); });
        rowOf(s.buf, G.bx, G.by, 'buf'); rowOf(s.os, G.bx, G.oy, 'os'); rowOf(s.log, G.tx, G.ty, 'log'); if (!s.log.length && s.useLog) p.plate('tape', G.tx, G.ty, S ? 122 : 208, G.lh, { dash: 1, see: .2, r: 5 });
      } else {
        const T = G.tick, y = G.ty, X1 = (n) => G.tx + (n - x.n0) * T, tall = G.lh, base = [70, 108, 150]; if (s.useLog) p.plate('tape', G.tx - 3, y - 3, G.tw + 6, tall + 6, { see: .5, r: M ? 3 : 6 });
        p.raw((g) => { const tick = (a, b, l, c, o = 1) => { g.globalAlpha = o; g.fillStyle = css(c); g.fillRect(a, b + (l.commit ? 0 : tall * .18), T - (T > 3 ? 1.3 : .7), l.commit ? tall : tall * .64); }; g.save(); g.beginPath(); g.rect(G.tx - 2, 0, G.tw + 4, h); g.clip(); for (const l of s.log) { const a = X1(l.n), hot = l.at === undefined ? 0 : clamp(1 - (x.t - l.at) / .7), u = l.at === undefined ? 1 : ease((x.t - l.at) / .34), from = G.bx + Math.min(l.i || 0, 60) * T, seen = x.head && x.head.plan.length && x.head.i > 0 && l.n <= x.head.plan[Math.min(x.head.i, x.head.plan.length) - 1].n, scan = x.scan && l.n <= lerp(s.log[0].n, s.safe, x.scan); if (a > G.tx - T) tick(yD > yO ? lerp(from, a, u) : a, lerp(yD > yO ? G.oy : G.my + sh, y, u), l, blend(l.commit ? SEAL : base, YELLOW, Math.max(hot, seen || scan ? .85 : 0))); } g.restore(); if (yD > yO) { const max = Math.floor((w - G.bx - (S ? 128 : 24)) / T), l = s.os.slice(0, max); l.forEach((q, i) => tick(G.bx + i * T, G.oy, q, blend(q.commit ? SEAL : base, [150, 180, 210], .25), .75)); } g.globalAlpha = 1; });
        if (s.os.length && yD > yO && !M && Math.floor((w - G.bx - (S ? 128 : 24)) / T) < s.os.length) p.word('osn', G.bx, G.oy - (S ? 2 : 4), `${s.os.length} lines wait`, { size: z, color: PAPER });
        if (x.head && x.head.i > 0) { const a = X1(x.head.plan[Math.min(x.head.i, x.head.plan.length) - 1]?.n ?? s.safe); if (a > G.tx) p.light(a, y + tall / 2, M ? 12 : S ? 20 : 34, YELLOW, .9); } where.l = [G.tx, y];
        if (!M && x.point !== undefined && x.todo?.length) { const a = clamp(X1(x.point), G.tx + 4, G.tx + G.tw); p.raw((g) => { g.strokeStyle = css(BLUE); g.lineWidth = 2.4; g.beginPath(); g.moveTo(a, y - 6); g.lineTo(a, y + tall + 6); g.stroke(); }); badge(p, 'checkpoint', a - (S ? 40 : 52), y + tall + (S ? 11 : 15), { back: BLUE }); }
        if (!M && x.behind !== undefined) { const a = clamp(X1(x.behind), G.tx + 2, G.tx + G.tw); p.raw((g) => { g.strokeStyle = css(CORAL); g.lineWidth = 2.4; g.beginPath(); g.moveTo(a, y - 6); g.lineTo(a, y + tall + 6); g.stroke(); }); badge(p, S ? 'the other is here' : 'the second server has read up to here', a + (S ? 54 : 136), y + tall + (S ? 11 : 15), { back: CORAL }); }
      }
      if (!M) { if (s.useLog) p.word('zl', S ? 6 : 16, G.ty + G.lh / 2 + z * .36, 'Log', { size: S ? 14 : 16, weight: 650, color: PAPER }); else p.word('zl', S ? 6 : 16, G.ty + G.lh / 2 + z * .36, 'No log', { size: S ? 14 : 16, weight: 650, color: GREY }); }

      /* fsync: the gate between the operating system and the disk */
      const bar = x.bar ? x.bar.u : x.shop && x.phase === 'run' && x.shop.sync ? clamp((x.shop.ms - x.shop.sync.from) / x.shop.o.fsync) : null; if (bar !== null && (x.bar || x.shop?.o.log) && !M) { const a = G.bx, b = S ? 92 : 190; p.raw((g) => { g.fillStyle = '#0A121A'; g.beginPath(); g.roundRect(a, yD - (S ? 4 : 5), b, S ? 8 : 10, 5); g.fill(); g.fillStyle = css(YELLOW); g.beginPath(); g.roundRect(a, yD - (S ? 4 : 5), Math.max(4, b * bar), S ? 8 : 10, 5); g.fill(); }); p.word('fs', a + b + (S ? 6 : 10), yD + z * .36, `fsync${x.shop && !S ? `, for ${x.shop.sync?.who.length || 1}` : ''}`, { size: z, weight: 650, color: YELLOW }); }

      /* the customers */
      if (x.shop) {
        const l = x.shop.who, box = M ? [6, 13, 62, 26] : S ? [6, 22, 100, yO - 27] : [16, 40, 124, yO - 52], cols = Math.ceil(Math.sqrt(l.length * box[2] / box[3])), rows = Math.ceil(l.length / cols), d = Math.min(box[2] / cols, box[3] / rows, M ? 9 : S ? 14 : 24), bad = new Set(x.shop.crash && (x.phase !== 'run' || x.after > 5) ? x.shop.crash.lost : []);
        p.raw((g) => l.forEach((c, i) => { const a = box[0] + (i % cols + .5) * d, b = box[1] + (Math.floor(i / cols) + .5) * d, hot = c.said === undefined ? 0 : clamp(1 - (x.shop.ms - c.said) / (x.scale * .45)), col = bad.has(i) ? CORAL : x.phase === 'run' && c.state === 'wait' && !x.shop.o.early ? blend(BLUE, YELLOW, hot) : blend([104, 120, 136], YELLOW, hot), r = d * .36; g.fillStyle = css(col); g.beginPath(); g.arc(a, b - r * .5, r * .52, 0, 7); g.fill(); g.beginPath(); g.arc(a, b + r * .75, r * .85, Math.PI, 0); g.fill(); }));
      } else if (!M) { unit(p, 'me', 'people', S ? 28 : 70, S ? 48 : G.my + 66, { z: S ? .54 : 1, act: 0, pulse: 0 }); if (x.told) badge(p, x.told === 2 ? 'done?' : 'done', S ? 62 : 74, S ? 28 : G.my + 8, { back: x.told === 2 ? CORAL : YELLOW }); }

      /* no power: everything above the disk is dark */
      if (off > .01) { p.raw((g) => { g.fillStyle = `rgba(1,2,4,${.86 * off})`; g.fillRect(0, 0, w, yD - 1); }); if (off > .55 && !M) badge(p, 'no power', w / 2, yD * .5, { back: CORAL, a: clamp((off - .55) * 4) }); }
      for (let i = 0; i < G.n; i++) { where['m' + i] = [X(i) + sw / 2, G.my + sh * .6]; where['d' + i] = [X(i) + sw / 2, G.dy + sh / 2]; } air(p, { ...x, air: x.air.filter((f) => f.card === undefined) }, where, { bend: S ? 6 : 16 });
      spot = x.live && !M ? [{ id: 'power', label: 'The disk, with the log and the pages', x: S ? 2 : 6, y: yD + 2, w: w - (S ? 4 : 12), h: h - yD - 4 }] : [];
    }
    return scene;
  },
};
