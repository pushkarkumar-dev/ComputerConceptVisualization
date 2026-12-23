/* The USE method: a slow machine with closed shutters. Every question opens one of them: how busy a part is, what waits for it, what fails.
   The requests run through a simulation, run/sims/machine.js, and the gauges show its counters. */
import { createStory, proves, small, badge } from '../kit.js';
import { clamp, lerp, ease, css, blend, count, PAPER, SUB, YELLOW, BLUE, CORAL, TEAL } from '../pen.js';
import { Machine, PARTS, FAULTS, FIX, FINE, fiveMinutes, over } from '../sims/machine.js';

const FOUR = ['net', 'cpu', 'mem', 'disk'], NAME = { net: 'Network', cpu: 'Processor', lock: 'Lock', mem: 'Memory', disk: 'Disk' }, ROWS = [['How busy?', 'Utilization', 'Busy'], ['What waits?', 'Saturation', 'Waits'], ['What fails?', 'Errors', 'Errors']];
const sec = (n) => (n === null ? '?' : n < .995 ? n.toFixed(2) : n.toFixed(1)), pct = (n) => `${Math.round(n * 100)}%`, all = (list, rows = [0, 1, 2]) => new Set(list.flatMap((k) => rows.map((i) => k + i))), near = (n, list) => list.reduce((b, y, i) => (Math.abs(y - n) < Math.abs(list[b] - n) ? i : b), 0), waits = (x, k) => Math.round(x.m.use(k).line);
/* a question: one shutter goes up, and the number is there */
const ask = (x, key) => { if (x.open.has(key)) return; const k = key.slice(0, -1), u = x.m.use(k, x.win || 5); x.open.add(key); x.when[key] = x.now; x.focus = k; const bad = key.at(-1) !== '0' && (key.at(-1) === '1' ? u.line : u.errors) > 1; x.ring(bad ? 'hit' : 'step', .3 + .4 * PARTS.indexOf(k) / 4, 'soft'); };
/* the machine runs from one moment of its clock to another one, while somebody watches for so many seconds, and asks */
const go = (to, time, first, asks = []) => ({ secs: .3, do: [[0, (x) => { first?.(x); x.from = x.m.t / 1000; x.u = 0; }], ...asks.map(([t, key]) => [t, (x) => ask(x, key)])], live: (x, dt) => { x.u = Math.min(1, x.u + dt / time); x.m.to(x.u >= 1 ? to : lerp(x.from, to, x.u)); }, until: (x) => x.u >= 1 });
const box = (m, o = {}) => ({ m, list: FOUR, open: new Set(), when: {}, fix: {}, focus: null, ...o }), calm = (x, list, but = '') => list.every((k) => { const u = x.m.use(k); return u.busy < .7 && u.line < 1 && (k === but || u.errors === 0); });

/* what the questions ask */
const FIVE = fiveMinutes({ seed: 1 }), AVG = Object.fromEntries([300, 60, 1].map((win) => [win, ['busy', 'line'].map((n) => FIVE[n].map((_, s) => over(FIVE[n], s, win)))])), PEAK = Math.max(...FIVE.line), FULL = FIVE.busy.filter((b) => b > .99).length;
const NEW = FOUR.reduce((o, k) => FIX[k](o), { ...FINE, ...FAULTS.lock }), page = (o, at) => new Machine(o).to(at).page();
const look = (win) => ({ secs: 2.6, do: [[0, (x) => { x.was = x.win; x.win = win; x.sweep = 0; x.ring('step', .5, 'soft'); }]], live: (x, dt) => { x.sweep = Math.min(1, x.sweep + dt / 1.3); } });

const CHAPTERS = [
  { name: 'Three questions', hook: 'A page took 0.07 seconds. Today it takes about ten times as long. Which part is it?', start: () => box(new Machine().to(3), { open: all(FOUR) }), steps: [
    { t: 'A machine at work', s: '40 people a second ask for a page. Each request needs these four parts, and the page is there after 0.07 seconds.', ...go(9, 5.5), is: (x) => sec(x.m.page()) === '0.07' && calm(x, FOUR) },
    { t: 'Today it is slow', bad: 1, s: 'Today the same page takes about 0.7 seconds. The machine is closed, and from the outside nobody can see why.', ...go(26, 5, (x) => { x.m.set(FAULTS.net); x.open.clear(); x.ring('off'); }), is: (x) => x.m.page().toFixed(1) === '0.7' && !x.open.size },
    { t: 'Ask every part', key: 1, s: 'So ask each part: how busy are you, what waits for you, what fails? Here are eleven answers, and all of them are calm.', ...go(33, 6.4, null, ['cpu0', 'cpu1', 'cpu2', 'mem0', 'mem1', 'mem2', 'disk0', 'disk1', 'disk2', 'net0', 'net1'].map((k, i) => [.3 + i * .48 + Math.floor(i / 3) * .15, k])), is: (x) => x.open.size === 11 && calm(x, FOUR, 'net') },
    { t: 'The twelfth answer', key: 1, bad: 1, s: 'Yes. It damages about 20 answers a second. Each of them is sent again, a second later or more, and no other gauge shows it.', ...go(42, 5, null, [[.35, 'net2']]), is: (x) => Math.abs(x.m.use('net').errors - 20) < 3 && x.m.use('net').busy < .3 && calm(x, FOUR, 'net'),
      ask: { q: 'One answer is missing. The network is only a quarter busy, and nobody waits for it. Can it be the cause?', options: [{ t: 'No, it has time to spare', no: 'It has. But the third question is still open.' }, { t: 'Yes' }, { t: 'Only when pages are very big', no: 'Then it would be busy, and it is not.' }], right: () => (page(FIX.net({ ...FINE, ...FAULTS.net }), 30) < .1 ? 1 : 0) } },
    { t: 'A new cable', s: 'A new cable, and the page is as fast as before. Errors are quick to read, so you can begin with them.', ...go(66, 5.5, (x) => { x.m.set({ loss: 0 }); x.fix = { net: ['new cable', 'new'] }; x.ring('add'); }), is: (x) => x.m.page() < .075 && x.m.use('net').errors === 0 },
  ] },
  { name: 'The chart says 60 percent', hook: 'Next week people wait again. The chart of the processor looks calm. Can you trust it?', start: () => ({ view: 'chart', win: 300, was: 300, sweep: 1, u: 0 }), steps: [
    { t: 'One number', s: `The chart has one number for the last five minutes: the processor was ${pct(AVG[300][0][0])} busy. That looks calm.`, secs: 3, live: (x, dt) => { x.u = Math.min(1, x.u + dt / 2.2); }, is: () => pct(AVG[300][0][9]) === '60%' },
    { t: 'Minute by minute', key: 1, s: 'Now one number for each minute. In two of them it was 100% busy, and in the last one it had little to do.', ...look(60), is: () => AVG[60][0][70] > .995 && AVG[60][0][130] > .995 && AVG[60][0][290] < .25 },
    { t: 'What waited for it?', key: 1, bad: 1, s: () => `About 1,000. For more than two minutes more work came than it can do, and a page took up to ${Math.round(Math.max(...FIVE.page))} seconds.`, ...look(1), is: () => PEAK > 900 && PEAK < 1100 && Math.max(...FIVE.page) > 11.5 && FULL > 125,
      ask: { q: 'On average it was **60 percent** busy. How many requests waited for it at the worst moment?', options: [{ t: 'None, 40 percent were free', no: 'Free later. That did not help anybody who waited.' }, { t: 'About 10', no: 'The line grew for more than two minutes.' }, { t: 'About 1,000' }], right: () => near(PEAK, [0, 10, 1000]) } },
    { t: 'A line cannot hide', key: 1, s: () => `Back to one number for five minutes. Busy looks calm again. But on average ${Math.round(AVG[300][1][0])} requests waited, and that does not look calm.`, ...look(300), is: () => AVG[300][1][0] > 200 },
  ] },
  { name: 'A problem, or the problem?', hook: 'The disk is full of work, and a long line waits for it. Case closed?', start: () => box(new Machine(FAULTS.mem).to(5)), steps: [
    { t: 'A clear case', bad: 1, s: 'A page takes 5 seconds. The disk is 100% busy, and about 200 reads wait for it. That must be it.', ...go(9, 4.5, null, [[.5, 'disk0'], [1.1, 'disk1'], [1.7, 'disk2']]), is: (x) => x.m.use('disk').busy > .995 && Math.abs(waits(x, 'disk') - 200) < 20 && Math.round(x.m.page()) === 5 },
    { t: 'What does it read?', key: 1, s: 'Only 1. The other 7 bring memory back: the programs need 12 GB, there are 8, and the rest lies on the disk.', ...go(12, 5, null, [[.35, 'mem0'], [.95, 'mem1'], [1.55, 'mem2']]), is: (x) => Math.round(x.m.back) === 7 && x.m.o.need === 12 && x.m.o.have === 8,
      ask: { q: 'For every page the disk does **8 reads**. How many of them fetch something that is on the page?', options: [{ t: 'All 8', no: 'Then a quick page would need 8 as well.' }, { t: 'About half', no: 'It is worse. Ask who else uses the disk.' }, { t: 'Only 1' }], right: () => { const back = new Machine(FAULTS.mem).back; return near(8 / (1 + back), [8, 4, 1]); } } },
    { t: 'So buy a faster disk?', bad: 1, s: 'A disk that is twice as fast does not save us. The line still grows, because the memory keeps sending work.', ...go(18, 5, (x) => { x.before = x.m.p.disk.line.length; x.m.set({ disk: FINE.disk / 2 }); x.fix = { disk: ['twice as fast', '2x'] }; x.focus = 'disk'; x.ring('add'); }), is: (x) => x.m.p.disk.line.length > x.before * 1.3 && x.m.page() > 5 },
    { t: 'The cause', key: 1, s: 'With 16 GB the old disk is a quarter busy, and nobody waits. The disk was a problem, and the memory was the cause.', ...go(38, 6, (x) => { x.m.set({ disk: FINE.disk, have: 16 }); x.fix = { mem: ['now 16 GB', '16 GB'] }; x.focus = 'mem'; x.ring('add'); }), is: (x) => Math.abs(x.m.use('disk').busy - .25) < .04 && x.m.use('disk').line < .5 && x.m.page() < .08 },
  ] },
  { name: 'All four are calm', hook: 'Twelve questions, twelve calm answers. And a page takes 2 seconds. What now?', start: () => box(new Machine(FAULTS.lock).to(14), { open: all(FOUR) }), steps: [
    { t: 'Nothing to find', bad: 1, s: 'A page takes 2.4 seconds, and more than 100 requests are inside. But nobody waits for one of these parts. Where are they?', ...go(20, 5), is: (x) => calm(x, FOUR) && x.m.inside > 100 && sec(x.m.page()) === '2.4' },
    { t: 'A new machine', key: 1, bad: 1, s: 'About 2.4 seconds, as before. The time was not spent in these four parts, so faster ones change nothing.', ...go(20, 5, (x) => { x.m = new Machine(NEW).to(14); x.fix = Object.fromEntries(FOUR.map((k) => [k, ['twice as fast', '2x']])); x.ring('add'); }), is: (x) => sec(x.m.page()) === '2.4' && sec(page(FAULTS.lock, 20)) === '2.4',
      ask: { q: 'We buy a new machine. All four parts are **twice as fast**. What does a page take on the same morning?', options: [{ t: 'About 1.2 seconds', no: 'Only if the time were spent in these parts.' }, { t: 'About 1.8 seconds', no: 'Nobody waits for them. So what can they save?' }, { t: 'About 2.4 seconds' }], right: () => near(page(NEW, 20), [1.2, 1.8, 2.4]) } },
    { t: 'Not on the list', key: 1, s: 'The program has a lock. A request holds it for 28 milliseconds, while it asks another server. All others have to wait.', ...go(23, 5, (x) => { x.m = new Machine(FAULTS.lock).to(18); x.fix = {}; x.list = PARTS; x.focus = 'lock'; x.ring('hit'); }, [[1.2, 'lock0']]), is: (x) => x.m.o.lock === 28 && x.m.use('lock').busy > .99 },
    { t: 'Ask it too', key: 1, bad: 1, s: 'There they are: more than 100 requests wait for the lock. Locks, thread pools and connections need the same questions.', ...go(25, 4.5, null, [[.35, 'lock1'], [1, 'lock2']]), is: (x) => x.m.use('lock').line > 100 },
    { t: 'Hold it for half as long', s: 'Held for 14 milliseconds, and a page takes less than 0.1 seconds again. On the old machine.', ...go(42, 5.5, (x) => { x.m.set({ lock: 14 }); x.fix = { lock: ['half as long', '14 ms'] }; x.ring('add'); }), is: (x) => x.m.page() < .1 },
  ] },
];
export const story = proves(CHAPTERS);

/* ---------- mission: the busiest part of the chart gets twice as fast. The disk does many reads at once, and there is a lock ---------- */
const AT = 12, END = 24, kept = new Map(), course = (q, k = '') => { const id = [q.lanes, q.lock, k].join(); if (!kept.has(id)) { const m = new Machine({ disk: 118, lanes: q.lanes, lock: q.lock }).to(AT); if (k) m.set(FIX[k](m.o)).to(END); kept.set(id, m); } return kept.get(id); };
const busiest = (m) => FOUR.reduce((b, k) => (m.use(k, 10).busy > m.use(b, 10).busy ? k : b)), best = (q) => PARTS.reduce((b, k) => (course(q, k).page() < course(q, b).page() ? k : b));

/* where to look on Linux: the list of Brendan Gregg */
const TOOL = {
  net0: 'sar -n DEV 1: bytes a second, divided by what the line can carry.', net1: 'ip -s link counts dropped packets, netstat -s what was sent again.', net2: 'ip -s link, the column errors.', cpu0: 'vmstat 1: us, sy and st together.', cpu1: 'vmstat 1, column r: more than there are cores means a line.', cpu2: 'perf, if this processor counts its errors.',
  mem0: 'free -m. Do not count the page cache, it comes back when it is needed.', mem1: 'vmstat 1, si and so: memory that goes to the disk and back.', mem2: 'dmesg shows memory that fails.', disk0: 'iostat -xz 1, %util: the time with at least one read under way.', disk1: 'iostat -xz 1, aqu-sz: the average line.', disk2: 'smartctl shows what the disk has counted.',
  lock0: 'valgrind --tool=drd reports locks that are held for long.', lock1: 'A dump of all threads shows how many stand at the same lock.', lock2: 'valgrind --tool=drd finds locks that are used in a wrong way.',
};
const HIDDEN = ['disk', 'cpu', 'net', 'lock', 'mem'], num = (n, one, more = one + 's') => `${n} ${n === 1 ? one : more}`;

export default {
  id: 'use-method', rule: 'Ask every part the same three things: how busy are you, what waits for you, and what fails?', made: 'A simulation. The lights are slower than the requests in a real machine',
  create({ ring, mini }) {
    const st = createStory(CHAPTERS, { ring }); let v = {}, mode = 'story', turn = 0, spot = [];
    /* Break it: a hidden cause. The machine takes in 150 requests at the most, so nobody waits for ever */
    const begin = () => { mode = 'free'; const f = HIDDEN[turn % HIDDEN.length], o = { ...FAULTS[f], rate: v.rate, max: 150 }; st.open(box(new Machine({ ...FAULTS[f], max: 150 }, 3 + turn).to(63).set(o), { list: PARTS, cause: f, asked: 0, changed: 0, last: null, since: 0, win: v.win }), (x, dt) => { const u = dt * (x.since < 14 && Object.keys(x.fix).length ? 2 : .8); x.m.run(u); x.since += u; }); st.x.start = st.x.m.page(20); };
    const question = (key) => { const x = st.x; if (!x.open.has(key)) x.asked++; ask(x, key); x.last = key; x.say = 'gauge'; }, swap = (k) => { const x = st.x, m = x.m; if (x.fix[k]) { delete x.fix[k]; const old = { ...FINE, ...FAULTS[x.cause] }, own = { net: ['net', 'loss'], cpu: ['cpu', 'each'], lock: ['lock'], mem: ['have'], disk: ['disk'] }[k]; m.set(Object.fromEntries(own.map((n) => [n, old[n]]))); } else { m.set(FIX[k](m.o)); x.fix[k] = ['twice as good', '2x']; x.changed++; } x.focus = k; x.since = 0; x.last = k; x.say = 'part'; x.ring('add'); };
    /* the tile: a ring goes from part to part and asks, until it finds the one with the line */
    if (mini) { mode = 'tile'; const start = (n) => { const f = ['disk', 'lock', 'mem', 'cpu', 'net'][n % 5]; return { ...box(new Machine({ ...FAULTS[f], max: 70 }, 3 + n).to(f === 'cpu' ? 7.5 : 14), { list: PARTS, cause: f }), n, c: 0, k: -1 }; }; st.open(start(0), (x, dt) => { x.c += dt; x.m.run(dt * .8); const i = PARTS.indexOf(x.cause), k = Math.min(i, Math.floor((x.c - .35) / .62)); if (k > x.k) { x.k = k; for (const q of [0, 1, 2]) ask(x, PARTS[k] + q); } const found = .35 + i * .62 + 1.5; if (x.c > found && !x.fix[x.cause]) { x.m.set(FIX[x.cause](x.m.o)); x.fix[x.cause] = ['', '']; } if (x.c > found + 2.4) Object.assign(x, start(x.n + 1)); }); }

    const scene = {
      chapters: st.chapters, follow(c, i, instant) { mode = 'story'; st.follow(c, i, instant); }, tick: st.tick, get rest() { return st.rest; }, close: 'Do not begin with the part that you suspect. Begin with the list, and ask yourself what is missing on it.',
      facts() {
        const x = st.x; if (x.view === 'chart') return [['One number for', x.win === 300 ? '5 minutes' : x.win === 60 ? '1 minute' : '1 second'], ['Busy, on average', pct(AVG[300][0][0])]]; const a = ['A page takes', `${sec(x.m.page())} s`];
        return mode === 'free' ? [a, ['Questions asked', x.asked]] : [a, ['Requests inside', x.m.inside]];
      },

      lead: 'This machine is slow. Press a gauge to ask a question, and press a part to replace it.',
      knobs: [
        { kind: 'dial', id: 'rate', name: 'People a second', value: 40, list: [5, 10, 20, 30, 40, 50] }, { kind: 'dial', id: 'win', name: 'Average over', value: 5, list: [1, 5, 20, 60], show: (n) => `${n} s` },
        { kind: 'do', id: 'row2', head: 'Ask all five parts', name: 'What fails?', what: 'errors' }, { kind: 'do', id: 'row1', name: 'What waits for you?', what: 'saturation' }, { kind: 'do', id: 'row0', name: 'How busy are you?', what: 'utilization' },
        { kind: 'do', id: 'next', head: 'The machine', name: 'Another slow machine', what: 'a new hidden cause' }, { kind: 'do', id: 'old', name: 'Put the old parts back', what: 'and the old trouble' },
      ],
      free(x) { v = { ...x }; begin(); }, set(x, id) { v = { ...x }; if (id === 'win') { st.x.win = v.win; st.x.say = 'win'; } else if (id === 'rate') { st.x.m.set({ rate: v.rate }); st.x.since = 0; st.x.say = 'rate'; } else begin(); },
      press(id) {
        const x = st.x; if (id === 'next') { turn++; begin(); x.ring('off'); return undefined; } if (id === 'old') { for (const k of Object.keys(x.fix)) swap(k); x.say = 'old'; x.changed = 0; return undefined; } if (id.startsWith('row')) { for (const k of PARTS) question(k + id.at(-1)); x.say = id; return undefined; } if (TOOL[id]) { question(id); return undefined; }
        const left = [0, 1, 2].filter((q) => !x.open.has(id + q)); return { name: NAME[id], what: left.length ? `You can ask it ${left.length === 3 ? 'three things' : num(left.length, 'more thing')}, or replace it with one that is twice as good.` : 'You have asked it everything. Replace it?', acts: [[x.fix[id] ? 'Put the old one back' : 'Replace it', () => swap(id)], ...(left.length ? [['Ask all of it', () => left.forEach((q) => question(id + q))]] : [])] };
      },
      tell() {
        const x = st.x, m = x.m, f = Object.keys(x.fix), rush = x.cause === 'cpu', t = m.page(!rush ? 5 : f.length ? clamp(x.since - 2, 5, 20) : 20), good = t !== null && t < .3, one = (k) => (k === 'lock' ? 'the lock, held for half as long' : k === 'mem' ? 'twice the memory' : `a new ${NAME[k].toLowerCase()}`), u = (k) => m.use(k, x.win), put = (n) => (d) => d.put('rate', n), go2 = (w, id) => [w, () => scene.press(id)];
        /* a part was replaced: right, wrong, or too early to say */
        if (f.length && (x.say === 'part' || f.includes(x.cause))) {
          if (x.since < (rush ? 13 : 5) || (f.includes(x.cause) && !good)) return { text: `Now with ${f.map(one).join(' and ')}. Watch the page: ${sec(t)} seconds, before it was ${sec(x.start)}.` };
          if (f.includes(x.cause)) return { text: `Found: ${one(x.cause)}, and a page takes ${sec(t)} instead of ${sec(x.start)} seconds. You asked ${num(x.asked, 'question')} and replaced ${num(x.changed, 'part')}.`, acts: [go2('Another slow machine', 'next')] };
          if (x.cause === 'mem' && f.join() === 'disk') return { text: `A faster disk helps a little: a page takes ${sec(t)} instead of ${sec(x.start)} seconds. But who sends it so much work?`, bad: 1, acts: [go2('How busy is everybody?', 'row0')] };
          return { text: `Even with ${f.map(one).join(' and ')} a page takes ${sec(t)} seconds. ${f.length > 1 ? 'They were' : 'It was'} not the cause. Which gauge have you not opened?`, bad: 1, acts: [go2('Put it back', 'old'), go2('What waits, everywhere?', 'row1')] };
        }
        if (x.say === 'gauge') { const k = x.last.slice(0, -1), q = +x.last.at(-1), a = u(k), bad = q === 1 ? a.line > 1 : q === 2 && a.errors > 1; return { text: `${NAME[k]}, ${ROWS[q][0].toLowerCase()} ${value(m, k, q, a, true)}. ${k === 'lock' ? '' : 'On Linux: '}${TOOL[x.last]}`, bad, acts: bad ? [['Replace it', () => swap(k)]] : q === 0 && a.busy > .9 ? [['Does anything wait?', () => question(k + 1)]] : [] }; }
        if (x.say?.startsWith('row')) {
          const q = +x.say.at(-1), l = PARTS.filter((k) => (q === 0 ? u(k).busy > .9 : q === 1 ? u(k).line > 1 : u(k).errors > 1)).map((k) => NAME[k].toLowerCase()).join(' and the ');
          if (q === 0) return { text: l ? `Five answers: the ${l} ${l.includes(' and ') ? 'are' : 'is'} full. That alone is not a problem. Does anything wait for it?` : `Five answers: nobody is full, on average over ${num(x.win, 'second')}. Does anything wait?`, acts: [go2('What waits for you?', 'row1')] };
          if (q === 1) return { text: l ? `Five answers: work waits at the ${l}. Is that the cause, or does another part send it there?` : `Five answers: nobody waits, on average over ${num(x.win, 'second')}. So ask what fails.`, bad: !!l, acts: l ? [] : [go2('What fails?', 'row2')] };
          return { text: l ? `Five answers: the ${l} makes errors. What fails is done again, so the page takes longer.` : 'Five answers: nothing fails. That was quick to read. So ask the next question.', bad: !!l, acts: l ? [] : [go2('What waits for you?', 'row1')] };
        }
        if (x.say === 'win') return { text: `Every gauge now shows the average of the last ${num(x.win, 'second')}. ${x.win > 9 ? 'A short rush hardly moves such a number.' : 'So you see a short rush, if you look at the right moment.'}` };
        const more = x.say === 'rate' ? `Now ${m.o.rate} people a second. ` : ''; if (good) return { text: `${more}A page takes ${sec(t)} seconds. The weak part is still in there. It only shows when more people come.`, acts: [['40 people a second', put(40)]] };
        if (x.open.size) return { text: `${more}A page takes ${sec(t)} seconds. You have asked ${num(x.asked, 'question')}. Which part do you suspect? Press it to replace it.`, bad: 1 };
        return { text: `${more}A page takes ${sec(t)} seconds, and all shutters are closed. Find the cause with as few questions as you can. What do you ask first?`, bad: 1, acts: [go2('What fails?', 'row2'), go2('What waits?', 'row1')] };
      },
      meters() { const x = st.x, t = x.m.page(); return [['A page takes', `${sec(t)} s`, t > .3], ['Questions asked', `${x.asked} of 15`], ['Parts replaced', x.changed], ['Requests inside', x.m.inside >= 149 ? `${x.m.inside}, full` : x.m.inside, x.m.inside > 40]]; },
      spots: () => spot,

      mission: {
        name: 'Fix the busiest part', say: 'The chart shows how busy each part is. Is the highest bar always the one to replace?', tempt: 'Look at the four parts in the chart and take **the busiest one**. A part that holds everybody up has to be busy all the time. So make it twice as fast, and the page gets faster.', goal: 'Find a machine where the busiest of the four parts gets twice as fast, and another repair would have helped far more.',
        knobs: [{ kind: 'dial', id: 'lanes', name: 'Reads the disk does at once', value: 5, list: [5, 8, 16, 32] }, { kind: 'dial', id: 'lock', name: 'The program holds a lock for', value: 1, list: [1, 8, 16, 20, 24, 26, 28, 32], show: (n) => `${n} ms` }],
        check(q) {
          const a = course(q), k = busiest(a), b = course(q, k), u = a.use(k, 10), right = best(q), n = Math.round(u.line); if (right === k) return { ok: 'same', said: `The ${NAME[k].toLowerCase()} is the busiest of the four: ${pct(u.busy)}. Twice as fast, and a page takes ${sec(b.page())} seconds instead of ${sec(a.page())}. No other part would have helped more.` };
          return { ok: 'broken', said: `The ${NAME[k].toLowerCase()} is ${pct(u.busy)} busy, but ${n ? `only ${n} wait` : 'nobody waits'} for it. Twice as fast, and a page takes ${sec(b.page())} seconds, before ${sec(a.page())}. With the ${NAME[right].toLowerCase()} held for half as long: ${sec(course(q, right).page())}.` };
        },
        watch: (q) => `The disk does ${q.lanes} reads at once. After ${AT} seconds the busiest part gets twice as fast.`, hint: 'The chart shows four parts and one question. What else can a request wait for?',
        why: 'Busy means that a part had something to do. It does not mean that somebody waited. This disk does many reads at once: 100% busy, no line, and room for more. The line stood at the lock, which was not in the chart. So ask every part all three questions, and look for parts that are missing on the list.', breaks: { lanes: 32, lock: 28 },
      },
      stand(q) { mode = 'quest'; st.open(box(new Machine({ disk: 118, lanes: q.lanes, lock: q.lock }).to(4), { list: PARTS, open: all(FOUR, [0]), q }), (x, dt) => { if (x.m.t < 40000) x.m.run(dt * .8); }); },
      trial(q, instant) {
        mode = 'quest'; const k = busiest(course(q)), right = best(q);
        st.play(box(new Machine({ disk: 118, lanes: q.lanes, lock: q.lock }).to(3), { list: PARTS, open: all(FOUR, [0]), q, c: 0 }), { secs: 1, until: (x) => x.c >= 11.5, live: (x, dt) => {
          x.c += dt; if (x.c < 4) x.m.to(lerp(3, AT, x.c / 4)); else if (!x.fix[k]) { x.m.to(AT).set(FIX[k](x.m.o)); x.fix = { [k]: ['twice as fast', '2x'] }; x.focus = k; x.ring('add'); } else x.m.to(lerp(AT, END, clamp((x.c - 4.6) / 4.4)));
          const n = Math.floor((x.c - 9) / .22), row = [k + 1, k + 2, right + 0, right + 1, right + 2]; for (let i = 0; i <= Math.min(n, 4); i++) ask(x, row[i]);
        } }, instant);
      },
      draw,
    };
    /* the number of a gauge in words. long: for a sentence or a wide gauge */
    function value(m, k, q, u, long) { if (q === 0) return k === 'mem' ? `${m.o.need} of ${m.o.have}${long ? ' GB' : ''}` : pct(u.busy); if (q === 1) { const n = Math.round(u.line); return k === 'mem' ? (n ? `${count(n)}${long ? ' a second' : '/s'}` : long ? 'Nothing' : '0') : n ? `${count(n)}${long ? ' wait' : ''}` : long ? 'Nobody' : '0'; } const n = Math.round(u.errors); return n ? `${count(n)}${long ? ' a second' : '/s'}` : long ? 'Nothing' : '0'; }

    /* ---------- the picture ---------- */
    let up = {}, pile = {}, lit = [0, 0, 0, 0], held = 0, act = 0, arm = 0, fly = [], heard = -1, pick = new Map(), next = 0, storm = 0, load = 0, last = null, sparks = [], errors = 0, bars = null;
    const way = (q) => { const l = q.slice(1).map(([a, b], i) => Math.hypot(a - q[i][0], b - q[i][1])), sum = l.reduce((a, b) => a + b, 0) || 1; return Object.assign((u) => { let d = clamp(u) * sum, i = 0; while (i < l.length - 1 && d > l[i]) d -= l[i++]; const t = l[i] ? d / l[i] : 0; return [lerp(q[i][0], q[i + 1][0], t), lerp(q[i][1], q[i + 1][1], t)]; }, { sum }); };
    /* a shutter of slats that rolls up */
    function shutter(g, x, y, w, h, open, s) {
      const H = h * (1 - open); if (H < 1) return; g.save(); g.beginPath(); g.rect(x, y, w, H); g.clip(); const f = g.createLinearGradient(x, 0, x + w, 0); f.addColorStop(0, 'rgb(50,65,80)'); f.addColorStop(.3, 'rgb(72,89,106)'); f.addColorStop(1, 'rgb(46,60,74)'); g.fillStyle = f; g.fillRect(x, y, w, H);
      for (let q = y + H; q > y - s; q -= s) { g.fillStyle = 'rgba(0,0,0,.34)'; g.fillRect(x, q - 1.6, w, 1.6); g.fillStyle = 'rgba(255,255,255,.1)'; g.fillRect(x, q - s, w, 1.2); } g.fillStyle = 'rgb(112,130,148)'; g.fillRect(x, y + H - s * .5, w, s * .5); g.fillStyle = 'rgb(26,36,47)'; g.beginPath(); g.roundRect(x + w / 2 - s, y + H - s * .42, s * 2, s * .26, 2); g.fill(); g.restore();
    }
    /* the five parts, about 84 units wide and high, around the middle */
    const PART = {
      net(g, q) {
        g.fillStyle = 'rgb(62,79,96)'; g.strokeStyle = 'rgba(170,186,202,.65)'; g.lineWidth = 1.6; g.beginPath(); g.roundRect(-37, -38, 74, 56, 7); g.fill(); g.stroke(); g.fillStyle = 'rgb(9,14,21)'; g.fillRect(-23, -24, 46, 34); g.fillStyle = 'rgb(212,178,100)'; for (let i = 0; i < 8; i++) g.fillRect(-18 + i * 4.7, -24, 2.2, 9); g.fillStyle = css(TEAL); g.fillRect(-32, -33, 9, 5); g.fillStyle = css(YELLOW, .2 + .8 * q.act); g.fillRect(23, -33, 9, 5);
        g.save(); g.translate(0, 4); g.rotate(q.loose ? .17 : 0); g.strokeStyle = 'rgb(84,132,182)'; g.lineWidth = 7; g.beginPath(); g.moveTo(0, 14); g.lineTo(0, 46); g.stroke(); g.fillStyle = 'rgb(186,200,212)'; g.beginPath(); g.roundRect(-16, -9, 32, 26, 3); g.fill(); g.fillStyle = 'rgb(134,150,166)'; g.fillRect(-5, -9, 10, 14); g.restore();
      },
      cpu(g, q) {
        g.fillStyle = 'rgb(206,172,96)'; for (let i = 0; i < 6; i++) { const a = -28 + i * 10; g.fillRect(a, -42, 5, 8); g.fillRect(a, 34, 5, 8); g.fillRect(-42, a, 8, 5); g.fillRect(34, a, 8, 5); } g.fillStyle = 'rgb(52,69,86)'; g.strokeStyle = 'rgba(176,192,206,.75)'; g.lineWidth = 1.8; g.beginPath(); g.roundRect(-35, -35, 70, 70, 7); g.fill(); g.stroke();
        for (let i = 0; i < 4; i++) { const a = -27 + (i % 2) * 28, b = -27 + (i >> 1) * 28; g.fillStyle = css(blend([20, 30, 41], YELLOW, .06 + .86 * q.lit[i])); g.beginPath(); g.roundRect(a, b, 26, 26, 4); g.fill(); g.strokeStyle = 'rgba(150,168,184,.35)'; g.lineWidth = 1; g.stroke(); }
      },
      mem(g, q) {
        for (const r of [0, 1]) { const y = -34 + r * 37; g.fillStyle = 'rgb(206,172,96)'; for (let i = 0; i < 13; i++) g.fillRect(-38 + i * 6, y + 25, 3.6, 5); g.fillStyle = 'rgb(28,82,76)'; g.strokeStyle = 'rgba(120,190,176,.6)'; g.lineWidth = 1.4; g.beginPath(); g.roundRect(-43, y, 86, 26, 3); g.fill(); g.stroke(); for (let i = 0; i < 6; i++) { g.fillStyle = css(blend([14, 26, 32], q.fill > 1 ? CORAL : BLUE, .9 * clamp(q.fill * 12 - r * 6 - i))); g.beginPath(); g.roundRect(-38.5 + i * 13, y + 5, 11, 15, 1.6); g.fill(); } }
      },
      disk(g, q) {
        if (q.lanes > 1) { g.fillStyle = 'rgb(30,62,88)'; g.strokeStyle = 'rgba(140,184,220,.7)'; g.lineWidth = 1.6; g.beginPath(); g.roundRect(-43, -32, 86, 64, 6); g.fill(); g.stroke(); for (let i = 0; i < 8; i++) { g.fillStyle = css(blend([12, 22, 32], YELLOW, i < q.on ? .92 : .05)); g.beginPath(); g.roundRect(-36 + (i % 4) * 18.6, -25 + (i >> 2) * 27, 15.4, 22, 2.4); g.fill(); } return; }
        const f = g.createRadialGradient(-8, -10, 4, 0, 0, 40); f.addColorStop(0, 'rgb(164,182,198)'); f.addColorStop(1, 'rgb(76,94,112)'); g.fillStyle = f; g.beginPath(); g.arc(-2, -2, 39, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.13)'; for (const a of [q.spin, q.spin + Math.PI]) { g.beginPath(); g.moveTo(-2, -2); g.arc(-2, -2, 38, a, a + .55); g.fill(); } g.strokeStyle = 'rgba(12,20,28,.28)'; g.lineWidth = 1; for (const r of [16, 22, 28, 34]) { g.beginPath(); g.arc(-2, -2, r, 0, 7); g.stroke(); } g.fillStyle = 'rgb(30,42,54)'; g.beginPath(); g.arc(-2, -2, 9, 0, 7); g.fill();
        const r = 13 + 22 * q.arm, a = -2 + r * .82, b = -2 + r * .57; g.strokeStyle = 'rgb(214,224,232)'; g.lineWidth = 5.5; g.lineCap = 'round'; g.beginPath(); g.moveTo(38, 38); g.lineTo(a, b); g.stroke(); g.fillStyle = 'rgb(150,166,180)'; g.beginPath(); g.arc(38, 38, 6.5, 0, 7); g.fill(); g.fillStyle = q.on ? css(YELLOW) : 'rgb(120,136,150)'; g.beginPath(); g.arc(a, b, 5, 0, 7); g.fill();
      },
      lock(g, q) {
        const c = blend([112, 126, 140], YELLOW, q.held), y = (1 - q.held) * -7; g.lineCap = 'round'; g.strokeStyle = 'rgb(196,208,218)'; g.lineWidth = 8; g.beginPath(); g.moveTo(-17, 0); g.lineTo(-17, -16 + y); g.arc(0, -16 + y, 17, Math.PI, 0); if (q.held > .5) g.lineTo(17, 0); g.stroke(); g.fillStyle = css(c); g.beginPath(); g.roundRect(-29, -6, 58, 44, 8); g.fill(); g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(-24, -2, 48, 3); g.fillStyle = 'rgb(21,32,43)'; g.beginPath(); g.arc(0, 13, 6, 0, 7); g.fill(); g.fillRect(-2.6, 14, 5.2, 13);
      },
    };

    function draw(p) { const x = st.x; if (!x) return; if (x.view === 'chart') { spot = []; chart(p, x); return; } machine(p, x); }
    function machine(p, x) {
      const { w, h, slim: S, mini: M, still } = p, m = x.m, L = x.list, sm = small(p), soft = (a, b, k) => (still || a === undefined ? b : a + (b - a) * (1 - Math.exp(-p.dt * k))), A = M ? 0 : S ? 47 : 118, X0 = A + (M ? 5 : S ? 3 : 10), X1 = w - (M ? 5 : S ? 2 : 10), cw = (X1 - X0) / L.length, pad = M ? 2.5 : S ? 2.2 : 6, ww = cw - pad * 2, top = M ? 6 : S ? 3 : 10, bot = h - top, rh = M ? 0 : S ? 34 : 47, g0 = bot - rh * 3, wy = top + (M ? 3 : S ? 20 : 29), wh = g0 - wy - (M ? 3 : S ? 5 : 10), cut = wh * .585, bus = wy + wh - (M ? 6 : S ? 7 : 13), at = (k) => X0 + cw * (L.indexOf(k) + .5), r = M ? 4 : S ? 5 : 9, z = Math.min((cut - (M ? 5 : S ? 6 : 14)) / 88, (ww - (M ? 5 : S ? 5 : 16)) / 88), t = m.page(), slow = t !== null && t > .3;
      if (m !== last) { last = m; fly = []; pick.clear(); heard = m.t; errors = m.p.net.errors; sparks = []; if (still) up = {}; }

      /* the case */
      p.raw((g) => { const e = M ? 3 : S ? 2 : 7, f = g.createLinearGradient(0, top, 0, bot); f.addColorStop(0, 'rgb(48,63,79)'); f.addColorStop(1, 'rgb(24,34,45)'); g.fillStyle = f; g.strokeStyle = 'rgba(150,168,184,.55)'; g.lineWidth = M ? 1.2 : 1.6; g.beginPath(); g.roundRect(X0 - e, top - e, X1 - X0 + e * 2, bot - top + e * 2, M ? 8 : S ? 8 : 15); g.fill(); g.stroke(); if (M || S) return; for (const [a, b] of [[X0 + 5, top + 4], [X1 - 5, top + 4], [X0 + 5, bot - 1], [X1 - 5, bot - 1]]) { g.fillStyle = 'rgb(118,134,150)'; g.beginPath(); g.arc(a, b, 3.6, 0, 7); g.fill(); g.strokeStyle = 'rgb(38,50,62)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(a - 2.2, b - 1.4); g.lineTo(a + 2.2, b + 1.4); g.stroke(); } });
      /* the person outside: a window that loads as long as the page takes */
      const bx = S ? 2 : 8, by = S ? 5 : 14, bw = S ? 40 : 100, bh = S ? 34 : 82, cx = A - (S ? 1 : 3);
      if (!M) {
        load = still ? .5 : load + p.dt / clamp((t || .1) * 2.4, .35, 9); if (load > 1.4) load = 0;
        p.raw((g) => {
          g.strokeStyle = 'rgb(38,58,77)'; g.lineWidth = S ? 3.5 : 6; g.lineJoin = 'round'; g.beginPath(); g.moveTo(bx + bw, by + bh * .6); g.lineTo(cx, by + bh * .6); g.lineTo(cx, bus); g.lineTo(X0, bus); g.stroke(); g.strokeStyle = 'rgba(120,150,178,.7)'; g.lineWidth = S ? 1 : 1.6; g.stroke();
          g.fillStyle = 'rgb(17,27,38)'; g.strokeStyle = slow ? css(CORAL, .9) : 'rgba(150,168,184,.6)'; g.lineWidth = 1.5; g.beginPath(); g.roundRect(bx, by, bw, bh, S ? 4 : 7); g.fill(); g.stroke(); const k = S ? 7 : 15; g.fillStyle = 'rgb(40,55,71)'; g.beginPath(); g.roundRect(bx + 1, by + 1, bw - 2, k, [S ? 3 : 6, S ? 3 : 6, 0, 0]); g.fill(); g.fillStyle = 'rgb(130,146,162)'; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(bx + (S ? 5 : 10) + i * (S ? 5 : 9), by + k / 2 + 1, S ? 1.3 : 2.4, 0, 7); g.fill(); }
          const y = by + k + (S ? 5 : 11), W = bw - (S ? 10 : 20), done = clamp((load - 1) / .12); g.fillStyle = 'rgb(36,50,64)'; g.fillRect(bx + (S ? 5 : 10), y, W, S ? 3 : 5); g.fillStyle = css(slow ? CORAL : BLUE); g.fillRect(bx + (S ? 5 : 10), y, W * clamp(load), S ? 3 : 5); g.globalAlpha = .16 + .84 * done; g.fillStyle = 'rgb(96,116,136)'; g.fillRect(bx + (S ? 5 : 10), y + (S ? 6 : 12), W * .42, S ? 10 : 29); for (let i = 0; i < 3; i++) g.fillRect(bx + (S ? 5 : 10) + W * .5, y + (S ? 6 : 12) + i * (S ? 4 : 11), W * (i === 2 ? .3 : .5), S ? 2 : 6);
        });
        p.word('time', bx + bw / 2, by + bh + (S ? 17 : 31), `${sec(t)} s`, { size: S ? 14 : 25, weight: 750, align: 'center', color: slow ? CORAL : PAPER, max: S ? 45 : 104 }); if (!S) p.word('time2', bx + bw / 2, by + bh + 51, 'for a page', { size: sm, align: 'center' });
      }

      /* what is behind the shutters */
      for (const k of L) p.plate('w' + k, at(k) - ww / 2, wy, ww, wh, { fill: [8, 13, 20], see: 1, r, warm: x.focus === k || (M && x.k >= 0 && PARTS[x.k] === k) ? 1 : 0, bad: M && x.k >= 0 && PARTS[x.k] === k && k === x.cause && !x.fix[k] ? 1 : 0 });
      act = soft(act, m.p.net.on.length ? 1 : .1, 16); held = soft(held, m.p.lock.on.length ? 1 : 0, 24); lit = lit.map((a, i) => soft(a, m.p.cpu.on.length > i ? 1 : 0, 12)); const job = m.p.disk.on[0]; arm = soft(arm, job ? (job.from * 7.3 % 100) / 100 : arm, 22); const swaps = m.use('mem', 2).line, open = (k, q) => x.open.has(k + q);
      for (const k of L) { pile[k] = soft(pile[k], k === 'mem' ? 0 : m.p[k].line.filter((q) => !q.job).length, 9); for (const q of [0, 1]) up[k + q] = soft(up[k + q], open(k, q) ? 1 : 0, 7); }
      const R = M ? 1.8 : S ? 2.3 : 4.2, pitch = R * 2.55, across = Math.max(1, Math.floor((ww - R * 2 - 4) / pitch)), y1 = wy + cut + R + (M ? 2 : S ? 3 : 7), down = Math.max(1, Math.floor((bus - R - (M ? 2 : 4) - y1) / pitch) + 1);
      p.raw((g) => {
        g.strokeStyle = 'rgb(38,58,77)'; g.lineWidth = M ? 2.5 : S ? 3.5 : 6; g.beginPath(); g.moveTo(M ? 0 : X0, bus); g.lineTo(at(L.at(-1)), bus); g.stroke(); g.strokeStyle = 'rgba(120,150,178,.7)'; g.lineWidth = M ? .8 : S ? 1 : 1.6; g.stroke();
        for (const k of L) {
          const c = p.at('w' + k); if (!c) continue; const mx = c.x + c.w / 2; g.save(); g.beginPath(); g.roundRect(c.x + 1, c.y + 1, c.w - 2, c.h - 2, r); g.clip(); g.strokeStyle = 'rgb(38,58,77)'; g.lineWidth = M ? 2 : S ? 3 : 5; g.beginPath(); g.moveTo(mx, bus); g.lineTo(mx, wy + cut * .9); g.stroke();
          const n = Math.min(Math.round(pile[k]), across * down), hot = clamp((pile[k] - 2) / 8); g.fillStyle = css(blend(BLUE, CORAL, hot)); for (let i = 0; i < n; i++) { g.beginPath(); g.arc(mx + (i % across - (across - 1) / 2) * pitch, y1 + Math.floor(i / across) * pitch, R, 0, 7); g.fill(); }
          if (k === 'mem' && swaps > 1) for (let i = 0; i < across; i++) for (let j = 0; j < down; j++) { if ((i * 5 + j * 3) % 4) continue; const out = i % 2, H = down * pitch, y = y1 + (((j * pitch + (still ? 0 : p.t * (M ? 18 : S ? 26 : 52)) * (out ? 1 : -1)) % H) + H) % H; g.fillStyle = css(out ? CORAL : BLUE, .9); g.fillRect(mx + (i - (across - 1) / 2) * pitch - R * .8, y - R * .8, R * 1.6, R * 1.6); }
          g.translate(mx, c.y + cut / 2); g.scale(z, z); PART[k](g, { act, loose: m.o.loss > 0, lit, fill: m.o.need / m.o.have, lanes: m.o.lanes, on: m.o.lanes > 1 ? Math.ceil(m.p.disk.on.length / m.o.lanes * 8) : m.p.disk.on.length, spin: still ? 0 : p.t * 5, arm, held }); g.restore();
        }
      });

      /* some of the requests as lights: one after the other, from part to part */
      const real = (k) => (k === 'lock' && !L.includes('lock') ? 'cpu' : k), foot = (k) => (k === 'out' ? (M ? [[-4, bus]] : [[bx + bw, by + bh * .6], [cx, by + bh * .6], [cx, bus]]) : [[at(k), bus - (M ? 5 : S ? 6 : 12)], [at(k), bus]]), start = (a, b, id, c) => { const path = way([...foot(a), ...[...foot(b)].reverse()]), secs = .13 + path.sum / (M ? 330 : S ? 460 : 1150), t0 = Math.max(p.t, pick.get(id) ?? 0); pick.set(id, t0 + secs); fly.push({ path, secs, t: t0, c }); };
      if (!still) {
        for (const q of m.hops) { if (q.t <= heard) continue; const a = real(q.from), b = real(q.to); if (q.kind === 'swap') { if (p.t > storm) { storm = p.t + .09; fly.push({ path: way([...foot('disk'), ...[...foot('mem')].reverse()]), secs: .3, t: p.t, c: CORAL }); } } if (q.from === 'out' && p.t > next) { next = p.t + (M ? .34 : .3); pick.set(q.id, p.t); } if (pick.has(q.id) && a !== b) start(a, b, q.id, BLUE); if (q.to === 'out') pick.delete(q.id); }
        if (pick.size > 60) for (const [id, u] of pick) if (u < p.t - 12) pick.delete(id); heard = m.hops.length ? Math.max(heard, m.hops.at(-1).t) : heard; fly = fly.filter((f) => p.t < f.t + f.secs); for (const f of fly) if (p.t >= f.t) p.comet(f.path, (p.t - f.t) / f.secs, f.c, { r: M ? 4 : S ? 5 : 8.5, tail: .35 });
      }
      p.raw((g) => { for (const k of L) { const c = p.at('w' + k); if (!c) continue; g.save(); g.beginPath(); g.roundRect(c.x + 1, c.y + 1, c.w - 2, c.h - 2, r); g.clip(); const s = M ? 5 : S ? 6 : 11; shutter(g, c.x, wy, c.w, cut, up[k + 0] ?? 0, s); shutter(g, c.x, wy + cut, c.w, wh - cut, up[k + 1] ?? 0, s); g.fillStyle = 'rgb(38,51,65)'; g.fillRect(c.x, wy + cut - 1, c.w, M ? 1.5 : 2.5); g.restore(); } });

      /* what fails jumps out of the plug */
      if (open('net', 2)) { if (m.p.net.errors > errors && !still && p.t - (sparks.at(-1)?.t ?? -9) > .13) sparks.push({ t: p.t, a: m.p.net.errors * 2.4 }); sparks = sparks.filter((q) => p.t - q.t < .6); p.raw((g) => { const X = at('net'), Y = wy + cut * .56, l = M ? 9 : S ? 15 : 34; g.strokeStyle = css(CORAL); g.lineCap = 'round'; for (const q of still && m.o.loss ? [{ t: p.t - .2, a: 1 }, { t: p.t - .3, a: 3 }] : sparks) { const u = (p.t - q.t) / .6, a = X + Math.cos(q.a) * l * (.35 + u), b = Y + Math.sin(q.a) * l * .7 * (.35 + u), d = M ? 2 : S ? 3 : 5.5; g.globalAlpha = 1 - u * u; g.lineWidth = d * .5; g.beginPath(); g.moveTo(a - d, b - d); g.lineTo(a + d, b + d); g.moveTo(a + d, b - d); g.lineTo(a - d, b + d); g.stroke(); } }); } errors = m.p.net.errors;
      if (M) return;

      /* names, and three gauges for every part */
      L.forEach((k) => { p.word('n' + k, at(k), top + (S ? 14 : 20), S && k === 'cpu' ? 'CPU' : NAME[k], { size: sm + (S ? 0 : 1.5), weight: 700, align: 'center', color: PAPER, max: ww }); if (x.fix[k]) badge(p, x.fix[k][S ? 1 : 0], at(k), wy + (S ? 11 : 15), { back: YELLOW }); });
      ROWS.forEach(([a, b, c], q) => { const Y = g0 + q * rh; if (S) p.word('r' + q, 2, Y + 20, c, { size: 14, weight: 650, color: PAPER, max: 44 }); else { p.word('r' + q, 8, Y + 17, a, { size: 16, weight: 700, color: PAPER, max: 104 }); p.word('s' + q, 8, Y + 35, b, { size: sm, max: 104 }); } });
      for (const k of L) { const u = m.use(k, x.win || 5); for (const q of [0, 1, 2]) {
        const key = k + q, on = open(k, q), X = at(k) - ww / 2, Y = g0 + q * rh, H = rh - (S ? 4 : 7), bad = q === 1 ? u.line > 1 : q === 2 && u.errors > 1, fresh = on && !still && x.now - (x.when[key] ?? -9) < .3; p.cell('g' + key, X, Y, ww, H, on ? '' : '?', { thick: S ? 2 : 3, r: S ? 4 : 6, warm: fresh ? 1 : 0, dim: on ? 0 : .3, bad: on && bad ? .55 : 0, size: S ? 15 : 19, stiff: 300 }); if (!on) continue;
        const text = value(m, k, q, u, !S), y = q === 0 ? Y + (S ? 16 : 21) : Y + H / 2 + (S ? 5 : 6.5), lamp = q === 2; p.word('v' + key, at(k) + (lamp ? (S ? 5 : 9) : 0), y, text, { size: S ? 14 : 18, weight: 700, align: 'center', color: PAPER, max: ww - (lamp ? (S ? 19 : 34) : 6) }); if (q === 0) { const W = ww - (S ? 8 : 18); p.bar('b' + key, X + (S ? 4 : 9), Y + H - (S ? 8 : 11), W, S ? 4 : 5, { color: [12, 20, 29], r: 2.5, stiff: 300 }); p.bar('c' + key, X + (S ? 4 : 9), Y + H - (S ? 8 : 11), Math.max(3, W * clamp(k === 'mem' ? m.o.need / m.o.have : u.busy)), S ? 4 : 5, { color: BLUE, r: 2.5, stiff: 300 }); }
        if (lamp) { const lx = X + (S ? 8 : 17), ly = Y + H / 2, R2 = S ? 3.2 : 5.5; p.raw((g) => { g.fillStyle = css(bad ? CORAL : blend([20, 30, 40], TEAL, .55)); g.beginPath(); g.arc(lx, ly, R2, 0, 7); g.fill(); }); if (bad) p.light(lx, ly, R2 * 3.4, CORAL, .5 + .3 * Math.sin(p.t * 9)); }
      } }
      spot = mode === 'free' ? L.flatMap((k) => [{ id: k, label: `${NAME[k]}: ask or replace`, x: at(k) - ww / 2, y: wy, w: ww, h: wh }, ...[0, 1, 2].map((q) => ({ id: k + q, label: `${NAME[k]}: ${ROWS[q][0]}`, x: at(k) - ww / 2, y: g0 + q * rh, w: ww, h: rh - (S ? 4 : 7) }))]) : [];
    }

    /* five minutes of the processor. One number for all of them breaks into minutes, and then into seconds */
    function chart(p, x) {
      const { w, h, slim: S, still } = p, sm = small(p), A = S ? 47 : 118, X0 = A, X1 = w - (S ? 3 : 14), W = X1 - X0, top = S ? 5 : 12, foot = S ? 20 : 27, gap = S ? 9 : 16, H = (h - top - foot - gap) / 2, y2 = top + H + gap, k = W / 300, TOP = 1000;
      if (!bars || still) bars = [0, 1].map((n) => AVG[x.sweep >= 1 ? x.win : x.was][n].slice()); last = null; const e = 1 - Math.exp(-p.dt * 9); for (const n of [0, 1]) for (let s = 0; s < 300; s++) { const to = AVG[s / 300 < x.sweep ? x.win : x.was][n][s]; bars[n][s] = still ? to : bars[n][s] + (to - bars[n][s]) * e; } const asked = x.win === 1 || x.was === 1; up.chart = still || up.chart === undefined ? +asked : up.chart + (asked - up.chart) * (1 - Math.exp(-p.dt * 5));
      p.raw((g) => {
        for (const [n, y] of [[0, top], [1, y2]]) {
          g.fillStyle = 'rgb(9,15,22)'; g.strokeStyle = 'rgba(125,137,148,.4)'; g.lineWidth = 1; g.beginPath(); g.roundRect(X0, y, W, H, 6); g.fill(); g.stroke(); const till = 300 * (x.u ?? 1);
          for (let s = 0; s < till; s++) { const b = n ? clamp(bars[1][s] / TOP, 0, 1) : bars[0][s], q = b * (H - 3); if (q < .4) continue; g.fillStyle = css(n ? [236, 112, 94] : blend([72, 128, 190], YELLOW, clamp((b - .82) / .17))); g.fillRect(X0 + s * k, y + H - q - 1, Math.min(k + .9, X0 + W - X0 - s * k), q); }
          if (x.win > 1) { g.fillStyle = 'rgb(9,15,22)'; for (let s = x.win; s < 300 * x.sweep; s += x.win) g.fillRect(X0 + s * k - (S ? 1 : 1.5), y + 1, S ? 2 : 3, H - 2); }
        }
        g.strokeStyle = 'rgba(125,137,148,.35)'; g.lineWidth = 1; for (let i = 1; i < 5; i++) { g.beginPath(); g.moveTo(X0 + W * i / 5, y2 + H); g.lineTo(X0 + W * i / 5, y2 + H + 5); g.stroke(); } if (x.sweep < 1) { g.strokeStyle = css(YELLOW); g.lineWidth = 2; g.beginPath(); g.moveTo(X0 + W * x.sweep, top); g.lineTo(X0 + W * x.sweep, y2 + H); g.stroke(); }
        g.save(); g.beginPath(); g.roundRect(X0, y2, W, H, 6); g.clip(); shutter(g, X0, y2, W, H, up.chart, S ? 8 : 13); g.restore();
      });
      const side = (key, y, a, b, c, t) => { p.word(key + 't', A - 7, y + (S ? 11 : 13), t, { size: sm, align: 'right' }); p.word(key + '0', A - 7, y + H, '0', { size: sm, align: 'right' }); if (S) p.word(key + 'n', 2, y + H / 2 + 6, c, { size: 14, weight: 650, color: PAPER, max: 43 }); else { p.word(key + 'n', 8, y + H / 2 + 1, a, { size: 16, weight: 700, color: PAPER, max: 100 }); p.word(key + 's', 8, y + H / 2 + 20, b, { size: sm }); } };
      side('a', top, ...ROWS[0], '100%'); side('b', y2, ...ROWS[1], '1,000'); for (let i = 0; i < 5; i++) p.word('m' + i, X0 + W * (i + .5) / 5, h - (S ? 5 : 7), S ? `min ${i + 1}` : `minute ${i + 1}`, { size: sm, align: 'center' });
      const say = (key, X, y, t, size) => p.word(key, X, y, t, { size, weight: 750, align: 'center', color: PAPER }), done = x.sweep >= .98; if (x.win === 300 && done && (x.u ?? 1) > .55) { say('v300', X0 + W / 2, top + H * (1 - AVG[300][0][0] / 2) + (S ? 9 : 15), `${pct(AVG[300][0][0])} busy`, S ? 24 : 42); if (asked) say('l300', X0 + W / 2, y2 + H * (1 - AVG[300][1][0] / TOP / 2) + (S ? 6 : 9), `${Math.round(AVG[300][1][0])} waited, on average`, S ? 16 : 26); }
      if (x.win === 60 && done) for (let i = 0; i < 5; i++) { const b = AVG[60][0][i * 60]; say('v60' + i, X0 + W * (i + .5) / 5, top + H * (1 - b) + (S ? 18 : 29), pct(b), S ? 15 : 22); } if (x.win === 1 && done) { say('v1', X0 + W * .43, top + H * .55, `${S ? '' : 'full for '}${FULL} seconds${S ? ' full' : ''}`, S ? 15 : 22); const at = FIVE.line.indexOf(PEAK); say('l1', X0 + W * (at / 300) + (S ? 58 : 104), y2 + (S ? 20 : 34), `${count(PEAK)} wait`, S ? 16 : 24); }
    }
    return scene;
  },
};
