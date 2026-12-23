/* Threads run one line of code at a time, and somebody decides who is next. The rules are in run/sims/threads.js. On the left the
   code, with every thread at the line it runs next; on the right where the threads are: outside, in line for the key, in the room, asleep. */
import { clamp, ease, css, arc, dice, INK, PAPER, SUB, YELLOW, BLUE, CORAL } from '../pen.js';
import { Threads, trio, order } from '../sims/threads.js';

const TINT = { A: [26, 112, 104], B: [104, 82, 168], P: [26, 112, 104], C1: [40, 92, 150], C2: [104, 82, 168] }, tint = (n) => TINT[n] || [40, 92, 150], NAMES = { P: 'Producer', take: 'Consumer', put: 'Producer', add: 'Both threads', safe: 'Both threads', use: 'Every thread' };
const two = (kind) => () => new Threads({ threads: [['A', kind], ['B', kind]], once: true }), six = () => new Threads({ threads: '123456'.split('').map((n) => [n, 'use']), places: 3, once: true }), T = (s) => s.split(' ');
/* how often is one of the two lost, if chance decides who runs next? */
const lost = (() => { let n = 0; for (let k = 1; k <= 1000; k++) { const s = two('add')(), r = dice(k); while (s.able.length) s.step(s.able[Math.floor(r() * s.able.length)]); if (s.count !== 7) n++; } return n; })();
const at = (s, n) => s.t[s.id(n)], inside = (s) => s.t.filter((t) => t.state === 'in').length, waits = (s) => s.t.filter((t) => t.state === 'line').length, sleeps = (s) => s.t.filter((t) => t.state === 'asleep').length;

/* run: who runs, one line of code for each name; is: when the sentence is true */
const CHAPTERS = [
  { name: 'Two threads, one number', hook: 'count is 5, and two threads both add 1. What can go wrong?', make: two('add'), steps: [
    { t: 'A reads', s: 'A wants to add 1 to count. First it reads the number: **5**.', run: T('A'), is: (s) => at(s, 'A').v === 5 },
    { t: 'B reads too', s: 'Then the computer lets B run. A has not written anything yet, so B reads **5** as well.', run: T('B'), is: (s) => at(s, 'B').v === 5 && s.count === 5 },
    { t: 'Both write', s: () => `Only 6. Both added 1 to the same 5, so one of the two is lost. With 1,000 random orders that happened ${lost} times.`, run: T('A B A B'), key: 1, bad: 1, is: (s) => s.count === 6, ask: { q: 'Both add 1 to what they have read and write it back. What is count now?', options: [{ t: 'count is 7', no: 'It should be.' }, 'count is 6'], right: () => { const s = two('add')(); for (const n of T('A B A B A B')) s.step(s.id(n)); return [7, 6].indexOf(s.count); } } },
    { t: 'One key', s: 'Now there is a **mutex**: one key for the room. A has it, so B has to wait in front of the door.', fresh: two('safe'), run: T('A A B'), is: (s) => s.key === s.id('A') && at(s, 'B').state === 'line' },
    { t: 'One after the other', s: 'A writes 6 and gives the key back. Only now B may look, and it sees 6. count is **7**.', run: T('A A A B B B B B'), key: 1, is: (s) => s.count === 7 },
  ] },
  { name: 'More than one place', hook: 'Six threads share three database connections. One key would be too few.', make: six, steps: [
    { t: 'Three places', s: 'A **semaphore** counts free places. It starts at 3, and every thread that goes in takes one.', run: T('1 2'), is: (s) => s.places === 1 && inside(s) === 2 },
    { t: 'Six want in', s: 'Three. The counter is at 0, so the next ones have to wait until a place is free again.', run: T('3 4 5 6'), key: 1, is: (s) => !s.places && waits(s) === 3, ask: { q: 'All six threads want a connection now. How many have to wait?', options: [{ t: 'None', no: 'There are only three connections.' }, 'Three', { t: 'Five', no: 'That would be a mutex: one place.' }], right: () => { const s = six(); for (const n of T('1 2 3 4 5 6')) s.step(s.id(n)); return { 0: 0, 3: 1, 5: 2 }[waits(s)]; } } },
    { t: 'One leaves', s: 'Thread 2 is done and gives its place back, and thread 4 goes in. There are never more than three inside.', run: T('2 2 4'), key: 1, is: (s) => inside(s) === 3 && at(s, '4').state === 'in' && at(s, '2').state === 'done' },
    { t: 'Nobody owns a place', s: 'A mutex has an owner: who took the key gives it back. A semaphore has none. **Any** thread may add a place.', run: T('1 1 5 3 3 6'), is: (s) => inside(s) === 3 && !waits(s) },
  ] },
  { name: 'Sleep until there is something', hook: 'A consumer finds nothing to take. Should it keep the key and wait?', make: () => trio({ size: 3 }), steps: [
    { t: 'Nothing there', s: 'C1 has the key, but the buffer is empty. It gives the key back and goes to **sleep**, in one move.', run: T('C1 C1 C1'), is: (s) => at(s, 'C1').state === 'asleep' && s.key === null },
    { t: 'Something new', s: 'P puts in an item and signals. C1 wakes up, but it cannot go on yet: it needs the key first.', run: T('P P P P'), key: 1, is: (s) => at(s, 'C1').state === 'line' && s.items.length === 1 && s.key === s.id('P') },
    { t: 'C2 is faster', s: 'An empty buffer. C2 has taken the item. The signal meant "look again", not "it is yours".', run: T('P C2 C2 C2 C2 C2 C1'), key: 1, bad: 1, is: (s) => at(s, 'C1').state === 'in' && !s.items.length && s.taken === 1, ask: { q: 'P gives the key back, and **C2** comes along and gets it before C1 does. What will C1 find?', options: [{ t: 'Its item', no: 'Nobody kept it for C1.' }, 'An empty buffer'], right: () => { const s = trio({}); for (const n of T('C1 C1 C1 P P P P P C2 C2 C2 C2 C2 C1')) s.step(s.id(n)); return +!s.items.length; } } },
    { t: 'Look again', s: '**while** makes C1 look again, so it goes back to sleep. With **if** it would take something that is not there.', run: T('C1 C1'), key: 1, is: (s) => at(s, 'C1').state === 'asleep' && !s.error },
  ] },
  { name: 'Everybody sleeps', hook: 'One waiting room for producers and consumers. Who hears the signal?', make: () => trio({ size: 1, rooms: 1 }), steps: [
    { t: 'Two are waiting', s: 'This buffer has one place, and there is one waiting room for all. C1 and C2 find nothing and sleep.', run: T('C1 C1 C1 C2 C2 C2'), gap: .42, is: (s) => sleeps(s) === 2 },
    { t: 'P joins them', s: 'P puts an item in and wakes C1. P wants to put in one more, but the buffer is full, so P sleeps too.', run: T('P P P P P P P P'), gap: .42, is: (s) => at(s, 'P').state === 'asleep' && at(s, 'C1').state === 'line' && s.items.length === 1 },
    { t: 'The wrong one', s: 'C2, which has waited longer. It finds nothing and sleeps again, and so does C1. Now all three sleep, **for ever**.', run: T('C1 C1 C1 C1 C1 C2 C2 C2 C1 C1 C1'), gap: .42, key: 1, bad: 1, is: (s) => s.stuck && sleeps(s) === 3, ask: { q: 'C1 takes the item and signals. That wakes **one** sleeper, here the one who waits longest. Who is it?', options: [{ t: 'P, who can fill the buffer', no: 'That would help. But a signal does not know who is needed.' }, 'C2, who also wants to take'], right: () => { const s = trio({ size: 1, rooms: 1 }); for (const n of T('C1 C1 C1 C2 C2 C2 P P P P P P P P C1 C1 C1')) s.step(s.id(n)); return +(s.step(s.id('C1')).woke === s.id('C2')); } } },
    { t: 'Two waiting rooms', s: 'One room for "there is an item", one for "there is a place". The same signal now wakes P, and it goes on.', fresh: () => { const s = trio({ size: 1, rooms: 2 }); for (const n of T('C1 C1 C1 C2 C2 C2 P P P P P P P P')) s.step(s.id(n)); return s; }, run: T('C1 C1 C1 C1 C1 P P P P'), gap: .42, key: 1, is: (s) => !s.stuck && at(s, 'P').state === 'in' && s.made === 2 },
  ] },
];
const ran = (c, upto) => { let s = CHAPTERS[c].make(); for (let k = 0; k < upto; k++) { const st = CHAPTERS[c].steps[k]; if (st.fresh) s = st.fresh(); for (const n of st.run) s.step(s.id(n)); } return s; };
/* for the checker: is the sentence of this step true when it is over? */
export const story = (c, i) => CHAPTERS[c].steps[i].is(ran(c, i + 1));

export default {
  id: 'mutexes-semaphores', rule: 'One key lets one thread in. A waiting room lets it sleep until there is something to do.', made: 'One line of code for each turn. On a real computer the system decides who runs next',
  create({ ring = () => {}, mini = false } = {}) {
    let s = CHAPTERS[0].make(), todo = [], gap = .62, clock = 0, tail = 0, real = 0, flights = [], active = null, where = null, free = false, kept = { who: 'chance', check: 'while', rooms: 2, size: 3, pace: 3 }, roll = dice(3), told = null, geo = null, shake = -9, trialing = null, kind = 'add', pos = {}, still = 0;
    const load = (x) => { s = x; flights = []; active = null; shake = -9; };
    /* one line of code, with its light and its note */
    function line(i) {
      const e = s.step(i); if (!e) return null; active = { i, line: e.line, t: real }; if (e.woke !== undefined) { flights.push({ from: i, to: e.woke, t: real }); ring('hit'); } else if (e.bad) { shake = real; ring('no'); } else if (e.blocked) ring('step', .1, 'soft'); else if (e.op === 'wait') ring('step', .05, 'plain'); else if (e.op === 'put' || e.op === 'take' || e.op === 'write' || e.op === 'use') ring('step', .7, 'bright'); else ring('step', .3 + e.line * .06, 'soft'); return e;
    }
    const run = (l, g) => { todo = [...l]; gap = g || .62; clock = .32; tail = .55; };
    const scene = {
      chapters: CHAPTERS, close: 'A mutex for one, a semaphore for a few, a condition to sleep on. And after waking up: look again.',
      follow(c, i, instant) { free = false; trialing = null; where = [c, i]; const st = CHAPTERS[c].steps[i]; load(st.fresh ? st.fresh() : ran(c, i)); kind = s.t[0].kind; run(st.run, st.gap); if (instant) { for (const n of todo) s.step(s.id(n)); todo = []; tail = 0; } },
      get rest() { return !todo.length && tail <= 0; },
      tick(dt) {
        real += dt; flights = flights.filter((f) => real - f.t < .55); if (free) return play(dt); if (todo.length) { if ((clock -= dt) <= 0) { clock = gap; const n = todo.shift(); if (trialing) { const e = line(s.id(n)); if (e && !(e.blocked || e.bad || e.op === 'wait' || e.op === 'unlock')) todo.unshift(n); if (s.error) todo = []; } else line(s.id(n)); } } else if (tail > 0) tail -= dt;
      },
      facts() { return kind === 'use' ? [['Free places', String(s.places)], ['Threads waiting', String(waits(s))]] : kind === 'add' || kind === 'safe' ? [['count', String(s.count)], ['Threads inside', String(inside(s))]] : [['Items in the buffer', `${s.items.length} of ${s.size}`], ['Threads asleep', String(sleeps(s))]]; },

      /* ---------- break it ---------- */
      lead: 'One producer P, two consumers. Change one word of the code and wait.',
      knobs: [
        { kind: 'pick', id: 'check', name: 'After waking up', value: 'while', options: [['while', 'while: look again'], ['if', 'if: go on']] }, { kind: 'pick', id: 'rooms', name: 'Waiting rooms', value: 2, options: [[2, 'One for each reason'], [1, 'One for all']] }, { kind: 'pick', id: 'who', name: 'Who runs next', value: 'chance', options: [['chance', 'Chance'], ['me', 'I decide']] },
        { kind: 'dial', id: 'size', name: 'Places in the buffer', value: 3, min: 1, max: 4, step: 1 }, { kind: 'dial', id: 'pace', name: 'Lines a second', value: 3, list: [1, 2, 3, 6, 12, 25] },
      ],
      free(v) { free = true; trialing = null; where = null; kept = v; load(trio(v)); kind = 'take'; clock = .3; told = null; still = 0; },
      set(v, id) { kept = v; if (id === 'who' || id === 'pace') { clock = 0; return; } const who = v.who; scene.free(v); kept.who = who; },
      press(id) { if (/^t\d/.test(id)) { const i = +id.slice(1); if (kept.who !== 'me') { told = { until: real + 3.5, text: `Chance decides now. Choose **I decide**, and a press on ${s.t[i].name} runs its next line.` }; return null; } if (!line(i)) told = { until: real + 3, text: s.t[i].state === 'asleep' ? `${s.t[i].name} is asleep. Only a signal can wake it.` : `${s.t[i].name} has to wait for the key.` }; else told = null; } return null; },
      spots() { return geo && free ? s.t.map((t, i) => { const [x, y] = pos[t.name] || [0, 0], r = geo.r + 6; return { id: 't' + i, label: `${t.name}: run its next line`, x: x - r, y: y - r, w: r * 2, h: r * 2, round: 1 }; }) : []; },
      tell() {
        if (s.error) { const n = s.t[s.error.i].name; return { bad: 1, text: s.error.kind === 'empty' ? `**${n}** woke up and took from an empty buffer, after ${s.turns} lines. Somebody else had been faster.` : `**${n}** woke up and put an item into a full buffer, after ${s.turns} lines.`, acts: [['Look again: while', (d) => d.put('check', 'while')], ['Once more', () => scene.free(kept)]] }; }
        if (s.stuck) return { bad: 1, text: `All three sleep, after ${s.turns} lines. Nobody is left to send a signal.`, acts: [['Two waiting rooms', (d) => d.put('rooms', 2)], ['Once more', () => scene.free(kept)]] };
        if (told && real < told.until) return told; if (kept.who === 'me') { const l = s.able.map((i) => s.t[i].name); return { text: `You decide. ${l.length > 1 ? `**${l.slice(0, -1).join(', ')}** or **${l.at(-1)}**` : `Only **${l[0]}**`} can run now. Press one, and it runs one line.` }; }
        const risk = kept.check === 'if' ? 'With **if**, a thread goes on after waking up without another look. Wait for it.' : kept.rooms === 1 && kept.size === 1 ? 'One waiting room, and one place in the buffer. Sooner or later a signal wakes the wrong one.' : kept.rooms === 1 ? `One waiting room for all. With ${kept.size} places these three get away with it. Try **one place**.` : s.taken < 2 ? 'Chance decides who runs the next line. With **while** and two waiting rooms it should hold.' : `It holds: ${s.taken} items taken, none lost, none taken twice.`; return { text: risk };
      },
      meters: () => [['items made', String(s.made)], ['items taken', String(s.taken)], ['lines run', String(s.turns)]],

      /* ---------- mission ---------- */
      mission: {
        name: 'Break the shortcut', say: 'Four turns, and you decide who gets them. Make a thread take something that is not there.', tempt: '"A thread sleeps until somebody signals: there is an item. So when it wakes up, there **is** an item. One look is enough: **if**."',
        goal: 'With this order it is true. Find an order of turns in which somebody takes from an empty buffer.',
        knobs: [{ kind: 'turns', id: 'turns', name: 'Who gets the turns. Press one to change it', value: ['C1', 'P', 'C1', 'C2'], options: ['P', 'C1', 'C2'], what: 'In a turn, a thread runs until it sleeps or is out of the room again.' }],
        check(v) { const x = order(v.turns, { check: 'if' }); return x.error ? { ok: 'broken', said: `**${x.t[x.error.i].name}** wakes up, goes on without another look and takes from an empty buffer.` } : { ok: 'same', said: x.taken ? `${x.taken === 1 ? 'One item was' : `${x.taken} items were`} taken, and every one was really there.` : 'Nobody took anything, so nothing went wrong.' }; },
        watch: (v) => `${v.turns.join(', then ')}. Each one runs until it sleeps or leaves.`, hint: 'Between the signal and the moment when the sleeper has the key again, somebody else can run.', why: 'A signal only says: look again. Until the sleeper gets the key, another thread may come in and take the item. With while it looks again and sleeps on.', breaks: { turns: ['C1', 'P', 'C2', 'C1'] },
      },
      stand() { free = false; where = null; trialing = null; load(trio({ check: 'if' })); kind = 'take'; todo = []; tail = 0; },
      trial(v, instant) { scene.stand(); if (instant) { load(order(v.turns, { check: 'if' })); return; } trialing = true; run(v.turns, .4); tail = 1; }, draw,
      get sim() { return s; },
    };
    /* chance decides, as long as somebody can run */
    function play(dt) { if (kept.who !== 'chance' || s.error || s.stuck) return; clock -= dt; let n = 0; while (clock <= 0 && n++ < 4) { clock += 1 / kept.pace; const l = s.able; if (!l.length) return; line(l[Math.floor(roll() * l.length)]); if (s.error || s.stuck) return; } }
    if (mini) { load(trio({ size: 3 })); kind = 'take'; const r = dice(8); scene.tick = (dt) => { real += dt; flights = flights.filter((f) => real - f.t < .55); if ((clock -= dt) <= 0) { clock = .34; const l = s.able; line(l[Math.floor(r() * l.length)]); if (s.made > 400) load(trio({ size: 3 })); } }; }

    /* ---------- the picture ---------- */
    function draw(p) {
      const wide = !p.slim && !p.mini, m = p.mini, shared = kind === 'add' || kind === 'safe', pool = kind === 'use', H = p.h, r = m ? 10 : wide ? (pool ? 20 : 23) : pool ? 11 : 12.5, x0 = wide ? 312 : 3, W = p.w - x0 - (wide ? 14 : 3), top = wide ? 14 : m ? 6 : 29, gapY = wide ? 12 : 5, h1 = m ? 0 : wide ? 94 : 54, open = kind === 'add';
      const lone = shared || pool, h3 = m || lone ? 0 : wide ? 100 : 55, ry = m ? top : top + h1 + gapY, rh = H - ry - (h3 ? h3 + gapY : 0) - (wide ? 14 : m ? 6 : 3), sy = ry + rh + gapY; geo = m ? null : { r };
      if (wide) code(p, H); else if (!m) strip(p);
      /* outside, and the line in front of the door */
      const split = m ? 0 : W * (pool ? .5 : .44), px = wide ? 14 : 8, ty = wide ? 23 : 16, tz = wide ? 15 : 13; let rx = x0, rw = W;
      if (m) { rx = 62; rw = p.w - 124; } else { p.plate('out', x0, top, split - gapY / 2, h1, { see: .5 }); p.word('outn', x0 + px, top + ty, s.once && s.t.some((t) => t.state === 'done') ? 'Outside, or done' : 'Outside', { size: tz, weight: 650, color: PAPER }); if (!open) { p.plate('line', x0 + split + gapY / 2, top, W - split - gapY / 2, h1, { see: .5 }); p.word('linen', x0 + split + gapY / 2 + px, top + ty, pool ? 'Waiting for a place' : wide ? 'In line for the key' : 'In line', { size: tz, weight: 650, color: PAPER }); } }
      const bad = clamp(1 - (real - shake) * .9), busy = s.key !== null || (pool && !s.places); p.plate('room', rx, ry, rw, rh, { warm: busy && !open ? .55 : 0, bad: s.error ? .9 : bad, dash: open, see: .72 }); if (!m) p.word('roomn', rx + px, ry + ty + (wide ? 2 : 0), open ? 'No key, no door' : pool ? 'Three connections' : wide ? 'The room: one thread at a time' : 'Room for one', { size: tz, weight: 650, color: PAPER });
      if (h3) { const two2 = s.rooms === 2, w = two2 ? (W - gapY) / 2 : W; p.plate('sl1', x0, sy, w, h3, { see: .5, bad: s.stuck ? .8 : 0 }); p.word('sl1n', x0 + px, sy + ty, two2 ? (wide ? 'Asleep until there is an item' : 'Asleep: no item') : 'Asleep, all in one waiting room', { size: tz, weight: 650, color: PAPER }); if (two2) { p.plate('sl2', x0 + w + gapY, sy, w, h3, { see: .5, bad: s.stuck ? .8 : 0 }); p.word('sl2n', x0 + w + gapY + px, sy + ty, wide ? 'Asleep until there is a place' : 'Asleep: no place', { size: tz, weight: 650, color: PAPER }); } }

      /* where everybody stands */
      const step = m ? 24 : r * 2 + (wide ? 16 : 7), first = r + (wide ? 16 : 8), rowY = top + h1 - r - (wide ? 9 : 7), mid = ry + rh / 2 + (m ? 0 : wide ? 12 : 7), outs = s.t.filter((t) => t.state === 'out' || t.state === 'done'), ins = s.t.filter((t) => t.state === 'in'); pos = {};
      outs.forEach((t, k) => { pos[t.name] = m ? [18, 22 + s.id(t.name) * 33] : [x0 + first + k * step, rowY]; }); s.line.forEach((i, k) => { pos[s.t[i].name] = m ? [46, 22 + i * 33] : [x0 + split + gapY / 2 + first + k * step, rowY]; });
      const seat = (k) => (pool ? [rx + rw * (k + .5) / 3, mid + (wide ? 8 : 4)] : open ? [rx + (wide ? 92 : 46) + (k ? rw - (wide ? 184 : 92) : 0), mid] : [rx + (m ? 24 : wide ? 74 : 38), mid]); if (pool) { seats = seats.map((n) => (n && at(s, n)?.state === 'in' ? n : null)); for (const t of ins) if (!seats.includes(t.name)) seats[seats.indexOf(null)] = t.name; } ins.forEach((t) => { pos[t.name] = seat(pool ? seats.indexOf(t.name) : open ? s.id(t.name) : 0); });
      for (const [k, l] of Object.entries(s.asleep)) l.forEach((i, n) => { const w = (W - gapY) / 2, x = k === 'place' ? x0 + w + gapY : x0; pos[s.t[i].name] = m ? [p.w - 28, 22 + i * 33] : [x + first + n * step, sy + h3 - r - (wide ? 9 : 7)]; });

      /* what they share: a number, places, or a buffer */
      if (shared) { const c = wide ? 104 : 58, cx = rx + rw / 2 - c / 2, cy = mid - c / 2 - (wide ? 4 : 2); p.cell('count', cx, cy, c, c, s.count, { size: wide ? 52 : 28, weight: 800, on: 1, warm: active && s.last?.op === 'write' ? clamp(1.1 - (real - active.t) * 1.6) : 0, r: 9, thick: 6 }); p.word('countn', rx + rw / 2, cy - (wide ? 11 : 6), 'count', { size: wide ? 16 : 13, align: 'center', font: 'mono', weight: 650, color: PAPER }); }
      else if (pool) { for (let k = 0; k < 3; k++) { const [x, y] = seat(k), a = wide ? 64 : 34, b = wide ? 44 : 23; p.cell('seat' + k, x - a, y - b, a * 2, b * 2, '', { dash: 1, thick: 0, r: 9, on: seats[k] ? 1 : 0 }); if (wide) p.word('seatn' + k, x, y + b + 20, seats[k] ? 'in use' : 'free', { size: 14, align: 'center', color: seats[k] ? YELLOW : SUB }); } for (let k = 0; k < s.places; k++) p.disc('free' + k, x0 + W - (wide ? 26 : 14) - k * (wide ? 26 : 16), ry + (wide ? 21 : 12), wide ? 9 : 5.5, '', { warm: 1, thick: 2 }); if (wide) p.word('freen', x0 + W - 26 - Math.max(s.places, 0) * 26 + (s.places ? 6 : 14), ry + 26, s.places ? 'free places' : 'no free place', { size: 14, align: 'right', color: s.places ? SUB : CORAL }); }
      else { const n = s.size, c = m ? 23 : wide ? Math.min(66, (rw - 230) / n - 8) : Math.min(38, (rw - 130) / n - 5), g = m ? 4 : wide ? 9 : 5, bx = m ? rx + rw - n * (c + g) - 4 : wide ? rx + rw - n * (c + g) - 60 : rx + rw - n * (c + g) - 30, by = mid - c / 2 - (m ? 1 : 3), empty = s.error?.kind === 'empty'; for (let k = 0; k < n; k++) p.cell('slot' + k, bx + k * (c + g), by, c, c, '', { dash: 1, thick: 0, r: m ? 4 : 8, bad: empty && k === 0 ? 1 : 0 }); if (!m) p.word('bufn', bx, by - (wide ? 10 : 5), wide ? `Buffer, ${n === 1 ? 'one place' : `${n} places`}` : 'Buffer', { size: wide ? 14 : 13 });
        s.items.forEach((v, k) => p.cell('i' + v, bx + k * (c + g), by, c, c, m ? '' : v, { tint: [150, 96, 44], size: c * .42, weight: 750, r: m ? 4 : 8, thick: m ? 2 : 5, from: pos.P ? { x: pos.P[0], y: pos.P[1] - r, quick: 1 } : undefined })); s.t.forEach((t) => { if (t.hold) { const [x, y] = pos[t.name], z = m ? 12 : wide ? 34 : 20; p.cell('i' + t.hold, x + r * .55, y - r - z * .55, z, z, m ? '' : t.hold, { tint: [150, 96, 44], size: z * .5, weight: 750, r: 5, thick: 3 }); } }); if (empty && !m) p.word('emp', bx + c / 2, by + c / 2 + 5, wide ? 'nothing' : '', { size: 13.5, weight: 700, align: 'center', color: PAPER }); }
      /* the key hangs at the door, or somebody has it */
      if (!open && !pool) { const o = s.key === null ? null : pos[s.t[s.key].name], kx = o ? o[0] - r - (m ? 1 : wide ? 6 : 3) : rx + rw - (m ? 12 : wide ? 34 : 17), ky = o ? o[1] + r * .72 : ry + (m ? 12 : wide ? 25 : 13); p.disc('key', kx, ky, 8, '', { a: 0 }); const k = p.at('key') || { x: kx, y: ky }, z = m ? .62 : wide ? 1.15 : .75; p.raw((g) => { g.translate(k.x, k.y); g.scale(z, z); g.lineCap = 'round'; for (const [col, w] of [['rgba(6,11,17,.9)', 7.5], [css(YELLOW), 3.4]]) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.arc(-7, 0, 5.2, 0, 7); g.moveTo(-1.6, 0); g.lineTo(12, 0); g.moveTo(8, 0); g.lineTo(8, 5); g.moveTo(12, 0); g.lineTo(12, 5); g.stroke(); } }); }
      /* the threads */
      s.t.forEach((t, i) => {
        const [x, y] = pos[t.name], now = active?.i === i, hot = now ? clamp(1.15 - (real - active.t) * 1.5) : 0, down = t.state === 'asleep'; p.disc('t' + t.name, x, y, r, m ? '' : t.name, { tint: tint(t.name), warm: hot * .92, dim: down || t.state === 'done' ? .75 : 0, bad: s.error?.i === i ? 1 : 0, size: r * .82, weight: 800, thick: m ? 2 : 4, stiff: 150 }); const c = p.at('t' + t.name) || { x, y };
        if (shared && !m && t.v !== null && t.state === 'in') p.word('v' + t.name, x, y + r + (wide ? 25 : 18), `v = ${t.v}`, { size: wide ? 17 : 13, font: 'mono', weight: 700, align: 'center', color: YELLOW });
        if (down) p.raw((g) => { g.textAlign = 'left'; for (let k = 0; k < 2; k++) { const u = (real * .38 + k * .5 + i * .23) % 1, z = m ? 10 : 13 / Math.min(1, p.k) + (wide ? u * 4 : 0); g.globalAlpha = Math.sin(u * Math.PI) * .85; g.fillStyle = css(SUB); g.font = `700 ${z}px Archivo, system-ui, sans-serif`; g.fillText('z', c.x + r * (wide ? .7 : .85) + u * (wide ? 9 : 5), c.y - r * (wide ? .5 : .3) - u * (m ? 9 : wide ? 17 : 6)); } });
      });
      for (const f of flights) { const a = p.at('t' + s.t[f.from].name), b = p.at('t' + s.t[f.to].name); if (a && b) { const d = Math.hypot(b.x - a.x, b.y - a.y) || 1, e = (r + 5) / d; p.comet(arc([a.x + (b.x - a.x) * e, a.y + (b.y - a.y) * e], [b.x - (b.x - a.x) * e, b.y - (b.y - a.y) * e], -18), ease((real - f.t) / .55), YELLOW, { r: m ? 7 : wide ? 15 : 10, tail: .3 }); } }
    }
    let seats = [null, null, null];

    /* the code on the left: every thread stands at the line it runs next */
    function code(p, H) {
      p.plate('code', 14, 14, 286, H - 28, { see: .72 }); const kinds = [...new Set(s.t.map((t) => t.kind))], z = Math.min(1, (H - 68) / 356), pitch = kinds.length > 1 ? 26 * z : kind === 'use' ? 40 : 38, big = kinds.length > 1 ? 15.5 : 18; let y = 14 + 28;
      for (const kd of kinds) {
        p.word('cn' + kd, 30, y, NAMES[kd], { size: 15, weight: 650, color: PAPER }); y += kinds.length > 1 ? 27 * z : 40; s.code(kd).forEach((l, n) => {
          const by = y + n * pitch, now = active && s.t[active.i].kind === kd && active.line === n, hot = now ? clamp(1.25 - (real - active.t) * 1.1) : 0; if (now) p.bar('now', 22, by - big * 1.12, 270, big * 1.62, { color: [74, 62, 22], r: 5, stiff: 420 }); p.word(`c${kd}${n}`, 32, by, l.text, { size: big, font: 'mono', weight: now ? 700 : 500, color: now ? YELLOW : l.op === 'test' ? PAPER : [200, 208, 216] });
          s.t.filter((t) => t.kind === kd && t.pc === n && t.state !== 'done').forEach((t, k) => p.disc('c' + t.name, 14 + 286 - 20 - k * 27, by - big * .34, 12, t.name, { tint: tint(t.name), size: 13, weight: 800, thick: 2, dim: t.state === 'asleep' ? .7 : 0, warm: hot > .3 && s.t[active.i] === t ? .5 : 0, stiff: 300 }));
        }); y += s.code(kd).length * pitch + 16 * z;
      }
    }
    /* on a phone there is room for one line: the one that has just run */
    function strip(p) { p.plate('code', 3, 3, p.w - 6, 22, { see: .8, r: 6 }); const t = active && s.t[active.i], l = t && s.code(t.kind)[active.line].text.trim(); p.word('now', 10, 19, t ? `${/^\d/.test(t.name) ? 'Thread ' + t.name : t.name}:` : 'One line of code for each turn', { size: 13, weight: 700, color: PAPER }); if (t) p.word('nowc', 10 + p.text(`${/^\d/.test(t.name) ? 'Thread ' + t.name : t.name}: `, 13, 700) + 4, 19, l, { size: 13.5, font: 'mono', weight: 650, color: YELLOW }); }
    return scene;
  },
};
