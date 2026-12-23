/* One counter and a few threads that add 1 to it. Every thread runs around its loop: read, add, swap. What it reads flies down, its swap flies up,
   and a no sends it back to the start. Who runs next decides everything, so the visitor may decide it. The steps come from run/sims/cas.js. */
import { createStory, proves, small, padlock, badge } from '../kit.js';
import { clamp, lerp, ease, count, css, blend, arc, PAPER, SUB, YELLOW, BLUE, CORAL, GREY } from '../pen.js';
import { Race, Stack, byDice, enemy, stats, need, paused } from '../sims/cas.js';

/* ---------- the story ---------- */
const LEN = { key: .8, read: .8, add: .5, write: .8, back: .7, swap: 1.1, fetch: 1, tell: .8, look: .8 }, HIT = .5;                            // seconds a step is shown, and when it happens
const fresh = (how, o = {}, y = {}) => ({ m: new Race({ how, value: 4, ...o }), order: [], beat: 1, off: new Set(), ...y }), go = (order, beat = 1, off = []) => (x) => { x.order = [...order]; x.beat = beat; x.off = new Set(off); }, idle = (x) => !x.act && !x.order.length;
function flow(x, dt) {
  if (x.s || x.table !== undefined) return; const m = x.m;
  if (x.burst) { x.debt = (x.debt ?? 0) + dt * x.burst; for (; x.debt >= 1; x.debt--) { const i = x.who(m); if (i === null || i === undefined) break; const e = m.step(i); (x.sparks ??= []).push({ ...e, t: x.t }); if (x.sparks.length > 60) x.sparks.shift(); if (e.op === 'swap' && e.ok && x.t - (x.last ?? -1) > .15) { x.last = x.t; x.ring('step', .6, 'soft'); } } return; }
  const a = x.act; if (a) { a.u += dt / a.secs; if (!a.e && a.u >= HIT) { a.e = m.step(a.i); const e = a.e, done = e.ok && (e.op === 'swap' || e.op === 'write' || e.op === 'fetch'); if (done) x.flash = x.t; if (!x.mute || done) x.ring(e.ok ? 'step' : 'no', ...(e.ok ? [done ? .8 : .3 + a.i * .1, done ? 'bright' : 'soft'] : [])); } if (a.u >= 1) x.act = null; }
  if (!x.act) { const i = x.order.length ? x.order.shift() : x.who ? x.who(m) : null; if (i !== null && i !== undefined) { const t = m.t[i], op = m.op(i); x.act = { i, op, u: 0, secs: LEN[op] * x.beat, saw: t.saw?.value, next: t.next, was: m.value, plan: t.plan }; } }
}
const TRIED = ['13 quadrillion', '11,900'], pick = (l, v) => l.indexOf(v), done = (x) => x.m.t.map((t) => t.fin).join(), GROUPS = [1, 2, 3, 4];
const CHAPTERS = [
  { name: 'One key', hook: 'Three threads add 1 to the same counter, with a lock. What if the one with the key stops?', start: () => fresh('lock'), live: flow, steps: [
    { t: 'Take the key', s: 'To add 1, a thread takes the key, reads, adds, writes and gives the key back. Without the key you wait.', do: [[.5, go([0, 0, 1, 0, 0, 0], .85)]], until: idle, is: (x) => x.m.value === 5 && x.m.key === null && x.m.t[1].waits },
    { t: 'One after the other', s: 'So only one of them works at a time, and no addition gets lost. The others wait for their turn.', do: [[0, go([1, 2, 1, 1, 1, 1, 2, 2, 2, 2, 2], .62)]], until: idle, is: (x) => x.m.value === 7 && done(x) === '1,1,1' },
    { t: 'The one with the key stops', s: '**Nothing**. Thread 1 has the key and does not run. One thread that is paused stops all the others.', key: 1, bad: 1, do: [[0, go([0, 0], .8)], [1.5, go([1, 2, 1, 2, 1, 2], .75, [0])]], until: idle, is: (x) => x.m.value === 7 && x.m.key === 0 && !x.m.able(1) && !x.m.able(2),
      ask: { q: 'Thread 1 has the key. Now the system gives its core to another program. What do threads 2 and 3 get done?', options: [{ t: 'Nothing' }, { t: 'Half as much', no: 'every addition needs the key' }, { t: 'As much as before', no: 'they cannot get in without the key' }], right: () => { const s = stats({ how: 'lock', n: 3, who: 'enemy' }); return pick([true, false], s.stuck && s.added === 0); } } },
  ] },
  { name: 'Look, then swap', hook: 'What if nobody holds anything? Then everybody may try at any time.', start: () => fresh('cas'), live: flow, steps: [
    { t: 'Compare and swap', s: 'No key. Thread 1 reads 4 and makes 5. Then it says in one step: **if it is still 4, make it 5**.', do: [[.4, go([0, 0, 0], 1.2)]], until: idle, is: (x) => x.m.value === 5 && x.m.lost === 0 },
    { t: 'Somebody was faster', s: 'Threads 2 and 3 both read 5, and thread 2 swaps first. Thread 3 hears **no**. It reads again and tries again.', key: 1, do: [[0, go([1, 2, 1, 2, 1, 2, 2, 2, 2], .85)]], until: idle, is: (x) => x.m.value === 7 && x.m.lost === 1 && x.m.t[2].lost === 1 },
    { t: 'Nobody is in the way', s: '**As much as before**. A swap fails only when another one works. Somebody always gets done: that is **lock-free**.', key: 1, do: [[0, go([0, 0], .8)], [1.1, go([1, 1, 1, 2, 1, 2, 1, 1, 2, 2, 2, 2, 1, 1, 1], .42, [0])]], until: idle, is: (x) => x.m.t[0].fin === 1 && x.m.t[0].pc === 2 && x.m.t[1].fin + x.m.t[2].fin - 2 >= 4,
      ask: { q: 'Thread 1 is paused again, right before its swap. What do threads 2 and 3 get done now?', options: [{ t: 'Nothing', no: 'thread 1 has no key that it could keep' }, { t: 'One addition each', no: 'nothing stops them after that' }, { t: 'As much as before' }], right: () => { const m = new Race({ how: 'cas' }); m.step(0); m.step(0); const r = byDice(4, (i) => !i); for (let k = 0; k < 600; k++) m.step(r(m)); return m.added === 0 ? 0 : m.added <= 2 ? 1 : 2; } } },
  ] },
  { name: 'Always second', hook: 'Somebody always gets done. But will it ever be you?', start: () => fresh('cas'), live: flow, steps: [
    { t: 'An unlucky thread', s: 'There is **no limit**. Each time somebody else is a little faster. The others get done, thread 1 never does.', key: 1, bad: 1, do: [[.2, (x) => { x.who = enemy(); x.beat = .42; x.mute = 1; }], [7.4, (x) => { x.who = null; }]], until: (x) => idle(x), is: (x) => x.m.t[0].fin === 0 && x.m.t[0].lost >= 3 && x.m.added >= 3,
      ask: { q: 'Thread 1 is unlucky: right before each of its swaps, somebody else gets through. How often can it lose?', options: [{ t: 'Once or twice', no: 'nobody lets it go first after that' }, { t: 'Once for each other thread', no: 'the others can come again and again' }, { t: 'There is no limit' }], right: () => { const s = stats({ how: 'cas', n: 3, who: 'enemy' }); return s.first ? 0 : 2; } } },
    { t: 'All in one step', s: 'For a counter there is a better instruction: **fetch and add**. It reads, adds and writes in one single step.', do: [[0, (x) => { x.m = new Race({ how: 'faa', value: x.m.value }); x.mute = 0; x.who = null; }], [.5, go([1, 2, 0], 1.05)]], until: idle, is: (x) => done(x) === '1,1,1' && x.m.lost === 0 },
    { t: 'Everybody gets done', s: 'Nobody can come second now. Each one is done after a **fixed number** of its own steps: that is **wait-free**.', key: 1, do: [[0, go([1, 2, 0, 1, 2, 0, 2, 1, 0], .55)]], until: idle, is: (x) => x.m.t.every((t) => t.most === 1 && t.fin === 4) },
  ] },
  { name: 'Help each other', hook: 'Most things are bigger than one number, and no instruction can do them in one step. What then?', start: () => fresh('help'), live: flow, steps: [
    { t: 'Tell what you want', s: 'First every thread **tells** the others what it wants. Then it reads, looks at all the wishes, and swaps.', do: [[.4, go([1, 1, 1, 0], 1)]], until: idle, is: (x) => x.m.wish[0] > x.m.served[0] && x.m.wish[1] > x.m.served[1] && x.m.op(1) === 'swap' },
    { t: 'Somebody does it for you', s: 'Thread 1 loses twice. But thread 3 has seen its wish, and one swap adds 1 for **both of them**.', key: 1, do: [[0, go([0, 0, 1, 0, 2, 2, 2, 0, 0, 2, 0, 0], .66)]], until: idle, is: (x) => x.m.t[0].given === 1 && x.m.t[0].most === 8 && x.m.t[0].lost === 2 && x.m.value === 7 && done(x) === '1,1,1' },
    { t: 'Every order there is', s: '**8 steps.** A program has gone through every order there is. With help it is never more. Without help it grows and grows.', key: 1, do: [[0, (x) => { x.table = x.t; x.ring('add'); }]], secs: 3.2, is: () => GROUPS.every((k) => need('help', k) === 8 && need('cas', k) === 3 * (2 * k + 1)),
      ask: { q: 'With help: the others are as nasty as they can be, and add 8 times. How many steps does thread 1 need at most?', options: [{ t: '8' }, { t: '15', no: 'after two lost swaps somebody has helped' }, { t: '27', no: 'that is the way without help' }], right: () => pick([8, 15, 27], need('help', 4)) } },
  ] },
];
export const story = proves(CHAPTERS), tried = TRIED;                                                // the tests count the orders of the last step again

/* ---------- where things stand ---------- */
const WORDS = { lock: ['key', 'read', 'add 1', 'write', 'give back'], cas: ['read', 'add 1', 'swap'], faa: ['fetch and add'], help: ['tell', 'read', 'look', 'swap'] };
const turn = (how, pc) => { const k = WORDS[how].length; return k === 1 ? -90 : 205 - 230 * pc / (k - 1); }, rad = (d) => d * Math.PI / 180;
/* low: a laptop with little height. Everything is closer together, and the name of a thread and what it does stand in one line */
const isLow = (p) => !p.slim && !p.mini && p.h < 370, say1 = (p, t, x, y, o) => badge(p, t, x, y, { size: Math.max(p.slim ? 14 : 14.5, 13.1 / p.k), ...o });
function place(p, n, how) {
  const { w, h, slim: S, mini: M } = p, L = isLow(p), by = (mini, phone, low, wide) => (M ? mini : S ? phone : L ? low : wide), big = n <= 4, per = big ? n : S ? (n > 8 ? 6 : 4) : 8, rows = Math.ceil(n / per), cw = by(44, 62, 112, 136), ch = by(26, 40, 48, 80), cy = by(7, 7, 10, 18), top = cy + ch;
  const col = w / per, foot = M ? 8 : big ? by(8, 58, 84, 100) : S ? 21 : 26, lead = by(10, 12, 20, 30), rh = (h - top - lead - (big || M ? 0 : S ? 15 : 20)) / rows, lock = how === 'lock';
  const R = M ? 19 : big ? Math.min(by(0, 31, lock ? 54 : 82, lock ? 66 : 82), col * (S ? .29 : lock ? .225 : .275), (h - top - foot - by(0, 16, 22, 60)) / 2) : Math.min(S ? 17 : 34, col * .3, (rh - foot - (S ? 2 : 8)) / 2);
  return { S, M, L, W: !S && !M, big, n, R, cx: w / 2, cy, cw, ch, top, by, hub: [w / 2, cy + ch / 2], at: (i) => { const r = Math.floor(i / per), l = r === rows - 1 ? n - r * per : per; return [w / 2 + ((i % per) - (l - 1) / 2) * col, big && !M ? h - foot - R : top + lead + rh * r + (rh - foot) / 2 + (M ? 4 : 0)]; }, foot, col };
}

/* ---------- the picture ---------- */
/* where the marker of a thread stands. It only ever runs forward, over the top when it starts again */
function marker(p, x, i, how) {
  const v = ((x.view ??= {})[i] ??= { how, pc: 0, lap: 0, a: null }), pc = x.m.t[i].pc; if (v.how !== how) Object.assign(v, { how, pc, lap: 0, a: null }); if (how === 'faa') { if (v.fin !== undefined && x.m.t[i].fin > v.fin) v.lap++; v.fin = x.m.t[i].fin; } else if (pc < v.pc) v.lap++; v.pc = pc;
  const want = turn(how, pc) - 360 * v.lap; if (v.a === null || p.still) v.a = want; else v.a += (want - v.a) * (1 - Math.exp(-p.dt * (x.burst ? 22 : 8.5))); return v.a;
}
function loop(p, x, G, i) {
  const { S, M, L, W, R, big, by } = G, m = x.m, t = m.t[i], how = m.how, [X, Y] = G.at(i), words = WORDS[how], off = x.off?.has(i), act = x.act?.i === i ? x.act : null, a = marker(p, x, i, how), s = small(p), stale = t.saw && t.saw.ver !== m.ver && how !== 'lock', lost = act?.e && !act.e.ok ? 1 - (act.u - HIT) / (1 - HIT) : 0;
  p.raw((g) => {
    g.globalAlpha = off ? .55 : 1; g.fillStyle = 'rgba(9,16,24,.72)'; g.beginPath(); g.arc(X, Y, R, 0, 7); g.fill(); g.lineWidth = M ? 2 : S ? 3 : big ? 5 : 3; g.strokeStyle = 'rgba(96,120,146,.75)'; g.beginPath(); if (how === 'faa') g.arc(X, Y, R, 0, 7); else g.arc(X, Y, R, rad(-25), rad(205)); g.stroke();
    if (how !== 'faa') { g.setLineDash(M ? [2, 3] : [5, 6]); g.strokeStyle = lost ? css(CORAL, .4 + .6 * lost) : 'rgba(96,120,146,.6)'; g.beginPath(); g.arc(X, Y, R, rad(205), rad(335)); g.stroke(); g.setLineDash([]); }
    words.forEach((_, k) => { const d = rad(turn(how, k)), on = t.pc === k; g.fillStyle = on ? css(YELLOW) : css([112, 136, 162]); g.beginPath(); g.arc(X + Math.cos(d) * R, Y + Math.sin(d) * R, M ? 2.4 : S ? 3.6 : big ? 6.5 : 4, 0, 7); g.fill(); });
  });
  const mx = X + Math.cos(rad(a)) * R, my = Y + Math.sin(rad(a)) * R; if (!off) p.light(mx, my, M ? 9 : S ? 14 : big ? 28 : 16, lost ? CORAL : YELLOW, act || x.burst ? 1 : .5); p.raw((g) => { g.fillStyle = css(off ? GREY : lost ? CORAL : YELLOW); g.strokeStyle = 'rgba(6,11,17,.9)'; g.lineWidth = M ? 1 : 2; g.beginPath(); g.arc(mx, my, M ? 3.6 : S ? 5.5 : big ? 9 : 5.5, 0, 7); g.fill(); g.stroke(); });
  if (M) return;
  if (!big) { p.word('n' + i, X, Y + 5, i + 1, { size: S ? 14 : 18, weight: 700, align: 'center', color: off ? SUB : stale ? CORAL : PAPER }); p.word('f' + i, X, Y + R + by(0, 16, 20, 23), off ? 'paused' : count(t.fin), { size: s, align: 'center', color: i || t.fin ? PAPER : CORAL, weight: 600 }); return; }
  /* its stations, and what it knows */
  if (W && G.n < 4) words.forEach((q, k) => { const d = rad(turn(how, k)), c = Math.cos(d), side = Math.abs(c) < .2 ? 'center' : c < 0 ? 'right' : 'left', b = Math.sin(d); p.word(`w${i}${k}`, X + c * R + (side === 'left' ? 15 : side === 'right' ? -15 : 0), Y + b * R + (side === 'center' ? (b < 0 ? -16 : L ? 22 : 25) : 5), q, { size: s, align: side, weight: t.pc === k && !off ? 700 : 500, color: t.pc === k && !off ? YELLOW : SUB }); });
  const two = t.next !== null, z = S ? 22 : 42, hh = S ? 21 : 38, g2 = S ? 2 : 6; if (t.saw) { p.cell('saw' + i, X - (two ? z + g2 / 2 : z / 2), Y - hh / 2 + (S ? 0 : 7), z, hh, t.saw.value, { size: S ? 14.5 : 21, weight: 700, tint: BLUE, bad: stale ? 1 : 0, r: 5, thick: 2 }); if (two) p.cell('new' + i, X + g2 / 2, Y - hh / 2 + (S ? 0 : 7), z, hh, t.next, { size: S ? 14.5 : 21, weight: 700, on: 1, r: 5, thick: 2 }); if (W) { p.word('sl' + i, X - (two ? (z + g2) / 2 : 0), Y - 18, stale ? 'old' : 'read', { size: 14, align: 'center', color: stale ? CORAL : SUB }); if (two) p.word('nl' + i, X + (z + g2) / 2, Y - 18, 'new', { size: 14, align: 'center' }); } }
  else p.word('num' + i, X, Y + (S ? 5 : 9), i + 1, { size: S ? 17 : 26, weight: 700, align: 'center', color: off ? SUB : PAPER });
  const base = Y + R + (S ? 18 : 48), waits = how === 'lock' && t.waits && m.key !== null && m.key !== i, open = how === 'help' && m.wish[i] > m.served[i], holds = how === 'lock' && m.key === i, tight = S || L, state = off ? (holds && !tight ? 'paused, with the key' : 'paused') : waits ? (tight ? 'waits' : 'waits for the key') : t.row > 1 ? `lost ${t.row} ${tight ? 'times' : 'times in a row'}` : lost ? 'lost' : S ? (act ? words[t.pc < words.length ? pick(Object.keys(LEN), act.op) >= 0 ? wordOf(how, act.op) : 0 : 0] : 'ready') : holds ? 'has the key' : act ? 'runs' : t.saw ? (L ? 'not done yet' : 'in the middle of it') : open ? (L ? 'has told' : 'has told its wish') : 'ready';
  p.word('n' + i, L ? X - 5 : X, base, `Thread ${i + 1}`, { size: S ? 14.5 : 16, weight: 650, align: L ? 'right' : 'center', color: off ? SUB : PAPER }); p.word('st' + i, L ? X + 5 : X, base + by(0, 16, 0, 21), state, { size: s, weight: 600, align: L ? 'left' : 'center', color: off || waits || lost || t.row > 1 ? CORAL : act || holds ? YELLOW : SUB, max: L ? G.col / 2 - 8 : G.col - 4 });
  /* what it has got done */
  const f = Math.min(t.fin, S ? 9 : 14), b = S ? 8 : 13, dy = by(0, 23, 11, 32); for (let k = 0; k < f; k++) p.cell(`d${i}-${k}`, X - f * (b + 3) / 2 + k * (b + 3) + 1.5, base + dy, b, b, '', { tint: YELLOW, r: 2.5, thick: 1, from: { x: X - f * (b + 3) / 2 + k * (b + 3) + 1.5 + b / 2, y: base + dy + b / 2, w: 1, h: 1, quick: 1 } }); if (t.fin > f) p.word('more' + i, X + f * (b + 3) / 2 + 6, base + dy + (S ? 8 : 11), `+${count(t.fin - f)}`, { size: 14 });
}
const wordOf = (how, op) => ({ lock: ['key', 'read', 'add', 'write', 'back'], cas: ['read', 'add', 'swap'], faa: ['fetch'], help: ['tell', 'read', 'look', 'swap'] })[how].indexOf(op);
function race(p, x) {
  const m = x.m, G = place(p, m.n, m.how), { S, M, L, W, by, hub, cx, cy, cw, ch, top } = G, s = small(p), how = m.how, hot = clamp(1 - (x.t - (x.flash ?? -9)) / .7), a = x.act, side = [cx + cw / 2 + by(26, 26, 42, 52), cy + ch / 2];
  for (let i = 0; i < m.n; i++) if (!M || i < 3) p.edge('c' + i, cx, top, G.at(i)[0], G.at(i)[1] - G.R, { a: .35 });
  if (hot) p.light(...hub, by(40, 60, 90, 130) * (.7 + hot * .3), YELLOW, hot * .8); p.cell('counter', cx - cw / 2, cy, cw, ch, count(m.value), { size: by(15, 23, 31, 44), weight: 750, on: x.burst ? .5 : hot > .2 ? 1 : 0, thick: M ? 2 : 5, r: M ? 5 : 9 }); if (!M) p.word('cn', cx - cw / 2 - (S ? 8 : 18), cy + ch / 2 + 5, 'The counter', { size: S ? 14 : 17, weight: 650, align: 'right', color: PAPER });
  if (how === 'lock') { padlock(p, side[0], side[1] - (S ? 2 : 4), m.key === null ? 0 : 1, { z: by(.8, 1, 1.25, 1.9) }); if (!M) p.word('key', side[0] + by(0, 14, 22, 30), side[1] + 5, m.key === null ? (S ? 'free' : 'the key is free') : `thread ${m.key + 1} has ${S ? 'it' : 'the key'}`, { size: S ? 14 : 16, color: m.key === null ? SUB : x.off?.has(m.key) ? CORAL : YELLOW, weight: 600, max: p.w - side[0] - (S ? 18 : 40) }); }
  if (how === 'help' && !M && G.big) { const z = by(0, 20, 32, 38), x1 = side[0] - by(0, 14, 16, 24), dx = L ? p.text('Wishes', 16, 650) + 10 : 0, y1 = cy + by(0, 18, 8, 30); p.word('wn', x1, L ? cy + ch / 2 + 6 : S ? cy + 12 : cy + 18, 'Wishes', { size: S ? 14 : 16, weight: 650, color: PAPER }); m.wish.forEach((q, i) => { const on = q > m.served[i]; p.cell('wish' + i, x1 + dx + i * (z + 6), y1, z, S ? 21 : z, i + 1, { size: S ? 14 : 18, on: on ? 1 : 0, dim: on ? 0 : .5, r: 5, thick: 2 }); }); }
  if (x.sparks) p.raw((g) => { for (const e of x.sparks) { const u = (x.t - e.t) / .32; if (u > 1 || e.op === 'add') continue; const [X, Y] = G.at(e.i), c = !e.ok ? CORAL : e.op === 'read' ? BLUE : YELLOW, main = e.op !== 'read'; g.strokeStyle = css(c, (1 - u) * (main ? .95 : .5)); g.lineWidth = main ? (S || M ? 1.8 : 3) : 1.1; g.beginPath(); g.moveTo(X, Y - G.R); g.lineTo(cx + (X - cx) * .1, top); g.stroke(); } });
  for (let i = 0; i < m.n; i++) loop(p, x, G, i);
  if (!G.big && !M) p.word('cap', p.w / 2, p.h - by(0, 5, 7, 11), S ? 'Below each thread: its additions' : 'Below each thread: how many additions it has got done', { size: s, align: 'center' });
  if (!a) return G; const [X, Y] = G.at(a.i), me = [X, Y - G.R * .2], up = clamp(a.u / HIT), down = clamp((a.u - HIT) / (1 - HIT)), e = a.e, calm = M || x.beat < .4, sign = X < cx ? -1 : X > cx ? 1 : 0, target = a.op === 'key' || a.op === 'back' ? side : a.op === 'tell' || a.op === 'look' ? [side[0] + by(18, 18, 92, 40), cy + ch * .7] : [cx + sign * cw * .3, top - 4], path = arc(me, target, (S ? 14 : 34) * (sign || 1)), R = M ? 7 : S ? 10 : 16;
  const say = (t, u, back, from = .12) => { if (!calm && t) say1(p, t, ...path(lerp(from, .8, ease(u))), { back }); };
  if (a.op === 'read') { if (e) { p.comet((u) => path(1 - u), ease(down), e.given ? YELLOW : BLUE, { r: R, tail: .35 }); say(e.given ? 'already done' : String(a.was), 1 - down, e.given ? YELLOW : BLUE); } else p.comet(path, ease(up), [150, 170, 190], { r: R * .6, tail: .3 }); }
  else if (a.op === 'swap') { if (!e) { p.comet(path, ease(up), YELLOW, { r: R, tail: .35 }); say(S ? `${a.saw}? then ${a.next}` : `still ${a.saw}? then ${a.next}`, up, YELLOW); } else { p.comet((u) => path(1 - u), ease(down), e.ok ? YELLOW : CORAL, { r: R * .8, tail: .3 }); say(e.ok ? 'yes' : S ? 'no' : `no, it is ${e.now}`, 1 - down, e.ok ? YELLOW : CORAL); } }
  else if (a.op === 'write') { p.comet(path, ease(a.u), YELLOW, { r: R, tail: .35 }); say(String(a.next), a.u, YELLOW); }
  else if (a.op === 'fetch') { if (!e) { p.comet(path, ease(up), YELLOW, { r: R, tail: .35 }); say('+1', up, YELLOW); } else { p.comet((u) => path(1 - u), ease(down), YELLOW, { r: R * .7, tail: .3 }); say(`it was ${a.was}`, 1 - down, YELLOW); } }
  else if (a.op === 'key') { if (!e) { p.comet(path, ease(up), YELLOW, { r: R * .8, tail: .3 }); say('key?', up, YELLOW); } else { p.comet((u) => path(1 - u), ease(down), e.ok ? YELLOW : CORAL, { r: R * .8, tail: .3 }); say(e.ok ? 'here' : 'taken', 1 - down, e.ok ? YELLOW : CORAL); } }
  else if (a.op === 'back') { p.comet(path, ease(a.u), YELLOW, { r: R * .8, tail: .3 }); say('key back', a.u, YELLOW); }
  else if (a.op === 'tell') { p.comet(path, ease(a.u), YELLOW, { r: R * .8, tail: .3 }); say('add 1 for me', a.u, YELLOW, !S && p.k < 1 ? .45 : .12); }
  else if (a.op === 'look') { if (!e) p.comet(path, ease(up), [150, 170, 190], { r: R * .6, tail: .3 }); else { p.comet((u) => path(1 - u), ease(down), BLUE, { r: R * .8, tail: .3 }); const l = m.t[a.i].plan ?? []; say(l.length > 1 ? `${l.map((j) => j + 1).join(' and ')} want 1` : 'only mine', 1 - down, BLUE); } }
  return G;
}

/* the most steps for one addition of thread 1, against the worst enemy. Two bars for each group: alone and with help */
function chart(p, x) {
  const { w, h, slim: S } = p, L = isLow(p), s = small(p), x0 = S ? 8 : 40, W = w - x0 * 2, top = S ? 62 : L ? 80 : 104, base = h - (S ? 40 : L ? 34 : 62), max = need('cas', GROUPS.at(-1)), gw = W / GROUPS.length, bw = Math.min(S ? 27 : 72, gw * .36), u = ease((x.t - x.table) / 1.6), H = (v) => (base - top) * v / max * u;
  p.word('h1', x0, S ? 18 : L ? 25 : 34, S ? 'Steps for one addition, at most' : 'Steps that thread 1 needs for one addition, in the worst order', { size: S ? 15 : 19, weight: 650, color: PAPER }); const leg = [['compare and swap alone', 'swap alone', CORAL], ['with help', 'with help', BLUE]]; let X = x0; leg.forEach(([a, b, c], i) => { p.bar('lg' + i, X, S ? 31 : L ? 38 : 56, 11, 11, { color: c, r: 2.5 }); p.word('ll' + i, X + 17, S ? 41 : L ? 48 : 66, S ? b : a, { size: s, color: PAPER }); X += p.text(S ? b : a, s) + (S ? 34 : 48); });
  GROUPS.forEach((k, i) => { const c = x0 + gw * (i + .5); [['cas', CORAL, -1], ['help', BLUE, 1]].forEach(([how, col, d]) => { const v = need(how, k), y = base - H(v), X = c + (d < 0 ? -bw - 3 : 3); p.bar(`b${how}${k}`, X, y, bw, Math.max(2, base - y), { color: blend(col, [18, 30, 44], .25), r: 4 }); p.word(`v${how}${k}`, X + bw / 2, y - 7, Math.round(v * u), { size: S ? 15 : 21, weight: 700, align: 'center', color: PAPER }); }); p.word('g' + k, c, base + (S ? 18 : 24), S ? `${2 * k} times` : `the others add ${2 * k} times`, { size: s, align: 'center', color: PAPER, max: gw - 4 }); });
  p.raw((g) => { g.strokeStyle = 'rgba(150,176,204,.6)'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(x0, base + .5); g.lineTo(x0 + W, base + .5); g.stroke(); }); if (S) p.word('gx', x0, h - 5, 'How often the others add', { size: 14 });
}

/* ---------- the mission: a stack, a pause, and a top that looks the same ---------- */
/* the arrow from "top" to a thing. It swings over when it gets another target. side: 0 it comes from above, 1 from the left */
function pointer(p, x, from, to, side, bad) {
  const S = p.slim, a = (x.tip ??= [...to, side]), z = p.still ? 1 : 1 - Math.exp(-p.dt * 6.5); [...to, side].forEach((q, i) => { a[i] += (q - a[i]) * z; });
  const [X, Y, k] = a, d = Math.hypot(X - from[0], Y - from[1]) * .5, c1 = [from[0], from[1] + d * .8], c2 = [X - d * k, Y - d * (1 - k)], n = S ? 9 : 15, t = Math.atan2(Y - c2[1], X - c2[0]), at = (l, w) => [X - Math.cos(t) * l - Math.sin(t) * w, Y - Math.sin(t) * l + Math.cos(t) * w];
  p.raw((g) => { const line = () => { g.beginPath(); g.moveTo(...from); g.bezierCurveTo(...c1, ...c2, ...at(n * .8, 0)); g.stroke(); }; g.lineCap = 'round'; g.strokeStyle = 'rgba(6,11,17,.9)'; g.lineWidth = S ? 6 : 10; line(); g.strokeStyle = g.fillStyle = css(bad ? CORAL : YELLOW); g.lineWidth = S ? 2.4 : 4; line(); g.beginPath(); g.moveTo(X, Y); g.lineTo(...at(n, n * .55)); g.lineTo(...at(n, -n * .55)); g.closePath(); g.fill(); });
}
function pile(p, x) {
  const s = x.s, { w, h, slim: S } = p, L = isLow(p), sm = small(p), cx = w / 2, l1 = S ? 54 : 148, l2 = w - l1, cw = S ? 62 : 148, ch = S ? 35 : L ? 42 : 62, gap = S || L ? 8 : 14, floor = h - (S ? 23 : L ? 33 : 42), y1 = S ? 19 : L ? 22 : 34, end = !!s.swap, ok = end && s.swap.ok, wrong = end && s.wrong, H = s.hand, top = s.top, num = s.ver !== 'none', spot = {}, row = (X, k) => [X - cw / 2, floor - ch - k * (ch + gap)];
  const list = s.list, here = list.filter((q) => !H.includes(q)); here.forEach((q, k) => { spot[q] = row(cx, here.length - 1 - k); }); H.forEach((q, k) => { spot[q] = row(l2, k); }); if (s.mine) spot[s.mine] = row(l1, 0);
  /* three places: the stack, and what each thread has in its hands */
  p.raw((g) => { [[l1, s.mine], [cx, here.length], [l2, H.length]].forEach(([X, full], i) => { g.strokeStyle = i === 1 ? 'rgba(150,176,204,.7)' : 'rgba(120,142,166,.4)'; g.lineWidth = 2; g.beginPath(); g.moveTo(X - cw * .6, floor + 4); g.lineTo(X + cw * .6, floor + 4); g.stroke(); if (full) return; g.setLineDash([5, 6]); g.lineWidth = 1.3; g.beginPath(); g.roundRect(X - cw / 2, floor - ch, cw, ch - 3, 8); g.stroke(); g.setLineDash([]); }); });
  [[l1, S ? 'thread 1 has' : 'in the hands of thread 1'], [cx, 'The stack'], [l2, S ? 'thread 2 has' : 'in the hands of thread 2']].forEach(([X, t], i) => p.word('b' + i, X, floor + (S ? 18 : L ? 23 : 27), t, { size: sm, weight: i === 1 ? 650 : 500, align: 'center', color: i === 1 ? PAPER : SUB }));
  list.forEach((q, k) => { const n = list[k + 1]; if (!n) return; const a = spot[q], b = spot[n], same = a[0] === b[0], up = a[1] < b[1]; if (same) p.edge('l' + q, a[0] + cw / 2, up ? a[1] + ch : a[1], b[0] + cw / 2, up ? b[1] : b[1] + ch); else p.edge('l' + q, a[0], a[1] + ch * .8, b[0] + cw, b[1] + ch * .8); });
  const twice = s.twice ?? []; for (const q of ['A', 'B', 'C']) if (spot[q]) p.cell('q' + q, ...spot[q], cw, ch, q, { size: S ? 19 : L ? 24 : 30, weight: 750, on: q === top && !wrong ? 1 : 0, bad: twice.includes(q) ? 1 : 0, r: 8, thick: S ? 3 : L ? 4 : 5 });
  /* the top, and the number that is swapped with it */
  const tw = S ? 44 : 88, nw = S ? 50 : 116, th = S ? 25 : L ? 32 : 40, ty = S ? 8 : L ? 10 : 16, tx = cx - (num ? (tw + 4 + nw) / 2 : tw / 2), far = top && H.includes(top), miss = end && !ok && s.swap.same; p.cell('top', tx, ty, tw, th, 'top', { size: S ? 14.5 : 18, weight: 700, warm: wrong ? 0 : .6, bad: wrong ? 1 : 0, r: 7, thick: 3 }); if (num) p.cell('ver', tx + tw + 4, ty, nw, th, `${S ? 'no.' : 'number'} ${s.tag(s.n)}`, { size: S ? 14.5 : 17, weight: 650, warm: miss ? 0 : .6, bad: miss ? 1 : 0, r: 7, thick: 3 });
  pointer(p, x, [tx + tw / 2, ty + th + 2], !top ? [cx, floor] : far ? [spot[top][0] - 3, spot[top][1] + ch * .45] : [cx, spot[top][1] - 3], far ? 1 : 0, wrong);
  /* thread 1 and what it remembers, thread 2 and what it does */
  const who = (k, X, name, state, color) => { p.word(k + 'n', X, y1, name, { size: S ? 14.5 : 18, weight: 700, align: 'center', color: PAPER }); p.word(k + 's', X, y1 + (S ? 17 : L ? 20 : 23), state, { size: sm, weight: 600, align: 'center', color, max: S ? 100 : 250 }); };
  who('a', l1, 'Thread 1', !x.wakes ? 'paused' : !end ? 'swaps' : ok ? 'swap worked' : S ? 'reads again' : 'swap failed, reads again', !x.wakes ? SUB : wrong ? CORAL : end && !ok ? PAPER : YELLOW); who('b', l2, 'Thread 2', !x.run ? 'ready' : s.todo.length ? 'works' : 'done', x.run && s.todo.length ? YELLOW : SUB);
  const nW = S ? 96 : 214, nY = y1 + (S ? 25 : L ? 30 : 38), lh = S ? 18 : L ? 21 : 25, n1 = S ? 18 : L ? 42 : 51; p.plate('note', l1 - nW / 2, nY, nW, S ? 44 : L ? 76 : 96, { r: 8, see: .85, warm: x.wakes && !end ? 1 : 0 }); if (!S) p.word('n0', l1, nY + (L ? 20 : 24), 'has read:', { size: sm, align: 'center' }); [num ? (S ? 'top A, no. 0' : 'top is A, number 0') : 'top is A', 'next is B'].forEach((t, i) => p.word('n1' + i, l1, nY + n1 + i * lh, t, { size: S ? 14 : 17, align: 'center', color: PAPER, weight: 650 }));
  if (x.deed) say1(p, x.deed[1] ? NAMES(x.deed[0]) : `cannot ${x.deed[0]}`, l2, y1 + (S ? 38 : L ? 43 : 58), { back: x.deed[1] ? YELLOW : GREY });
  if (wrong) p.word('bad', l2, spot[H.at(-1)][1] - (S ? 7 : L ? 9 : 13), S ? 'used twice' : `${twice.length > 1 ? 'both ' : ''}in use, and in the stack`, { size: S ? 14.5 : 17, weight: 700, align: 'center', color: CORAL, max: S ? 104 : 260 });
  /* the swap goes up, and the answer comes back */
  const path = arc([l1 + nW / 2, nY + (S ? 22 : L ? 38 : 48)], [tx, ty + th / 2], S ? -8 : -24); if (x.wakes && !end) { const u = ease(clamp((x.t - x.wakes) / .85)); p.comet(path, u, YELLOW, { r: S ? 10 : 16, tail: .35 }); say1(p, num ? (S ? 'A, 0? then B' : 'still A and 0? then B') : S ? 'A? then B' : 'still A? then B', ...path(lerp(.1, .75, u)), { back: YELLOW }); }
  if (end && x.t - x.done < .9) { const u = 1 - ease((x.t - x.done) / .9); p.comet((q) => path(1 - q), 1 - u, ok ? YELLOW : CORAL, { r: S ? 8 : 13, tail: .3 }); say1(p, ok ? 'yes' : s.swap.same ? `no, ${S ? '' : 'number '}${s.tag(s.n)}` : `no, ${S ? '' : 'it is '}${top ?? 'empty'}`, ...path(lerp(.1, .75, u)), { back: ok ? YELLOW : CORAL }); }
}
const NAMES = (o) => (o === 'take' ? 'takes the top' : `puts ${o.at(-1)} back`);
function stackflow(x, dt) {
  const s = x.s; x.wait = (x.wait ?? .7) - dt; if (x.wait > 0) return; if (s.todo.length) { s.step(); x.deed = s.log.at(-1); x.wait = s.todo.length > 4 ? .32 : .9; x.ring(x.deed[1] ? 'step' : 'no', .3 + s.n * .05, 'plain'); return; }
  if (!x.wakes) { x.deed = null; x.wakes = x.t; x.wait = .9; return; } if (!s.swap) { s.finish(); x.done = x.t; x.ring(s.wrong ? 'hit' : s.swap.ok ? 'step' : 'no', .8, 'bright'); x.wait = 1.3; return; } x.over = 1;
}

/* ---------- the scene ---------- */
const HOWS = [['lock', 'a lock'], ['cas', 'compare and swap'], ['faa', 'fetch and add'], ['help', 'help each other']], WHO = [['dice', 'the dice'], ['enemy', 'an enemy of thread 1'], ['you', 'you: press a thread']], CHOICE = ['wait', 'take', 'put A', 'put B', 'put C'], VER = [['none', 'only the top'], ['all', 'and a number'], ['three', 'and 3 bits']], pct = (v) => `${Math.round(v * 100)}%`;
const said = {}; const long = (o) => (said[JSON.stringify(o)] ??= stats({ steps: 12000, ...o }));
export default {
  id: 'lock-free-vs-wait-free', rule: 'Lock-free: somebody always gets done. Wait-free: everybody does, whatever the others do.', made: 'A simulation, one step at a time and very slow',
  create({ ring: sound, mini }) {
    const st = createStory(CHAPTERS, { ring: sound }); let v = {}, spots = [], waiting = [];
    const begin = () => {
      const x = fresh(v.how, { n: v.n, value: 0 }, { beat: v.n > 2 ? .5 : .6, mute: 1 }), dice = byDice(11, (i) => x.off.has(i)), foe = enemy(); waiting = [];
      /* nobody can do anything useful, because of the key: the others go on asking for it, in vain */
      const ask = (m) => { const l = m.t.map((t) => t.i).filter((i) => !x.off.has(i) && i !== m.key); return m.how === 'lock' && l.length ? l[Math.floor(x.t * 1.4) % l.length] : null; };
      x.who = v.who === 'you' ? () => waiting.shift() ?? null : v.who === 'dice' ? (m) => dice(m) ?? ask(m) : (m) => { const i = foe(m); return i !== null && !x.off.has(i) ? i : m.how === 'lock' && m.key === 0 ? ask(m) : dice(m) ?? ask(m); };
      if (v.n > 4 && v.who !== 'you') x.burst = v.n * 4; st.open(x, flow);
    };
    if (mini) st.open(fresh('cas', { value: 0 }, { who: byDice(5), beat: .5, mute: 1 }), flow);
    return {
      chapters: st.chapters, follow: st.follow, tick: st.tick, get rest() { return st.rest; }, close: 'Lock-free: somebody gets done. Wait-free: everybody does. One trap is left, and it looks as if nothing had happened.',
      facts() { const x = st.x; if (!x) return []; if (x.s) return [['Changes in the pause', count(x.s.n)], ['The swap', x.s.swap ? (x.s.swap.ok ? 'worked' : 'failed') : 'not yet']]; if (x.table !== undefined) return [['Orders tried', TRIED[0]], ['Different situations', TRIED[1]]]; const m = x.m; return m.how === 'lock' ? [['Added', count(m.added)], ['Waiting', count(m.t.filter((t) => t.waits && m.key !== t.i).length)]] : [['Added', count(m.added)], ['Lost swaps', count(m.lost)]]; },
      draw(p) { const x = st.x; if (!x) return; spots = []; if (x.s) { pile(p, x); return; } if (x.table !== undefined) { chart(p, x); return; } const G = race(p, x); if (!v.how) return; const r = G.R + (p.slim ? 6 : 12); spots = x.m.t.map((t) => { const [X, Y] = G.at(t.i); return { id: 'thread' + t.i, label: v.who === 'you' ? `Next step of thread ${t.i + 1}` : x.off.has(t.i) ? `Let thread ${t.i + 1} go on` : `Pause thread ${t.i + 1}`, x: X - r, y: Y - r, w: r * 2, h: r * 2, round: 1 }; }); },

      lead: 'Press a thread to pause it, for as long as you like. Or decide yourself who runs next.',
      knobs: [
        { kind: 'dial', id: 'n', name: 'Threads', value: 3, list: [2, 3, 4, 8, 16], show: count },
        { kind: 'pick', id: 'how', name: 'They add with', value: 'cas', options: HOWS }, { kind: 'pick', id: 'who', name: 'Who runs next is decided by', value: 'dice', options: WHO },
        { kind: 'try', name: 'An unlucky thread', what: 'it always comes second', set: { who: 'enemy', how: 'cas' } }, { kind: 'try', name: 'A crowd of 16', what: 'how many swaps fail?', set: { n: 16, how: 'cas' } },
      ],
      free(q) { v = { ...q }; begin(); }, set(q) { v = { ...q }; begin(); }, spots: () => spots,
      press(id) { const i = +id.slice(6), x = st.x; if (!x?.m || Number.isNaN(i)) return; if (v.who === 'you') { if (waiting.length < 3) waiting.push(i); return; } if (x.off.has(i)) x.off.delete(i); else x.off.add(i); sound(x.off.has(i) ? 'off' : 'add'); },
      tell() {
        const x = st.x, m = x.m, off = [...x.off], stop = m.how === 'lock' && m.key !== null && x.off.has(m.key), put = (t, id, w) => [t, (d) => d.put(id, w)], on = ['Let it go on', () => { x.off.clear(); sound('add'); }], o = { how: v.how, n: v.n, who: v.who === 'enemy' ? 'enemy' : 'dice' };
        if (stop) return { text: `Thread ${m.key + 1} is paused and has the key. Nobody else can add anything, however long it takes.`, bad: true, acts: [on, put('Without a lock', 'how', 'cas')] };
        if (off.length) return { text: `${off.length > 1 ? `${off.length} threads are` : `Thread ${off[0] + 1} is`} paused. ${m.how === 'lock' ? `${off.length > 1 ? 'None of them has' : 'It does not have'} the key, so the others go on. Now pause the one that has it.` : off.length >= v.n ? 'Now nobody is left who could add anything.' : 'The others go on, because nobody holds anything that they need.'}`, acts: [on] };
        if (v.who === 'you') return { text: v.how === 'lock' ? 'Press a thread for its next step. Give one the key, and then only press the others.' : v.how === 'cas' ? 'Press a thread for its next step. Let two of them read the same number, then let both swap.' : v.how === 'faa' ? 'Press a thread for its next step. One step, and it is done. You cannot make anybody lose.' : 'Press a thread for its next step. Try to make thread 1 need more than 8 steps.', acts: [put('The dice again', 'who', 'dice')] };
        if (v.how === 'lock') return v.who === 'enemy' ? { text: 'The enemy gives thread 1 the key, and then never lets it run again. **Nothing** gets added any more.', bad: true, acts: [put('Without a lock', 'how', 'cas')] } : { text: 'One after the other, 5 steps for each addition. Press the thread that has the key, and look at the others.', acts: [put('Without a lock', 'how', 'cas'), put('An enemy', 'who', 'enemy')] };
        const s = long(o); if (v.how === 'cas') return v.who === 'enemy' ? { text: `The others have added ${count(s.added)} times in a long run, thread 1 **${s.first > 1 ? `${count(s.first)} times` : s.first ? 'once' : 'not once'}**. Lock-free only promises that somebody gets done.`, bad: true, acts: [put('Help each other', 'how', 'help'), put('Fetch and add', 'how', 'faa')] } : { text: `With ${v.n} threads and dice, **${pct(s.fail)}** of the swaps fail in a long run. Somebody always gets done, but many steps are for nothing.`, bad: s.fail > .6, acts: [v.n < 16 ? put('16 threads', 'n', 16) : put('Only 3 threads', 'n', 3), put('Fetch and add', 'how', 'faa')] };
        if (v.how === 'faa') return { text: 'One step for each addition. No swap can fail, and no enemy can stop thread 1. But it only works for simple things.', acts: [put('Bigger things: help', 'how', 'help'), v.who === 'enemy' ? put('The dice', 'who', 'dice') : put('Try an enemy', 'who', 'enemy')] };
        return { text: `Nobody needed more than **${s.most}** steps of its own for one addition${v.who === 'enemy' ? ', not even thread 1' : ', in a long run'}. Whoever gets through helps the others.`, acts: [put('Without help', 'how', 'cas'), v.who === 'enemy' ? put('The dice', 'who', 'dice') : put('Try an enemy', 'who', 'enemy')] };
      },
      meters() { const x = st.x, m = x?.m; if (!m) return []; const most = Math.max(...m.t.map((t) => Math.max(t.most, t.own))); return [['Added', count(m.added)], ['Swaps that fail', m.swaps ? pct(m.lost / m.swaps) : 'none', m.swaps > 9 && m.lost / m.swaps > .6], ['Most steps for one', count(most), most > 20], ['By thread 1', count(m.t[0].fin), m.added > 6 && !m.t[0].fin]]; },

      mission: {
        name: 'The top is still A', say: 'A stack: A on B on C. Thread 1 wants to take A. It has read that A is on top and B is next. Then it is paused.', tempt: '“When I wake up, I swap: if the top is still A, make it B. If it is still A, nothing has changed.”', goal: 'Thread 2 works in the pause. Choose its four steps so that the swap works, and the stack is wrong afterwards.',
        knobs: [{ kind: 'turns', id: 'ops', name: 'In the pause, thread 2 does', value: ['take', 'put A', 'wait', 'wait'], options: CHOICE, what: 'It takes the top, or puts back something that it has taken.' }, { kind: 'pick', id: 'ver', name: 'The swap compares', value: 'none', options: VER }, { kind: 'dial', id: 'rounds', name: 'First, A off and on again', value: 0, list: [0, 1, 2, 3, 4], show: (k) => (k === 1 ? 'once' : k ? `${k} times` : 'never') }],
        check(q) {
          const s = paused(q), num = q.ver === 'three' ? ` The number is ${s.tag(s.n)} again after ${s.n} changes.` : ''; if (s.wrong) return { ok: 'broken', said: `The top is A again, so the swap works.${num} But the top is now **B**, and thread 2 still has B in its hands. Two threads use the same thing.` };
          if (s.swap.ok) return { ok: 'same', said: s.n ? `The top is A again${q.ver === 'three' ? ' and the number fits' : ''}, and B is still the next one. This time the swap is right.` : 'Nothing has happened in the pause. The swap is right.' };
          return { ok: 'same', said: s.swap.same ? `The top is A again, but the number is ${s.tag(s.n)}, not 0. The swap fails, and thread 1 reads again. Nothing is broken.` : `The top is ${s.swap.top ?? 'empty'}. The swap fails, and thread 1 reads again. Nothing is broken.` };
        },
        watch: (q) => `Thread 1 is paused. Thread 2: ${q.rounds ? `A off and on ${q.rounds === 1 ? 'once' : `${q.rounds} times`}, then ` : ''}${q.ops.join(', ')}. Then thread 1 swaps.`, hint: 'A has to be on top again at the end. But what about B?',
        why: 'This is called the ABA problem. The swap compares a name, and A has the same name although the stack below it is another one. Give the top a number that counts every change, and swap both together. Three spare bits in the pointer are not enough for that: after 8 changes the number is the same again.', breaks: { ops: ['take', 'take', 'put A', 'wait'], ver: 'none', rounds: 0 },
      },
      stand(q) { v = {}; st.open({ s: new Stack(q) }, () => {}); }, trial(q, instant) { v = {}; st.play({ s: new Stack(q), run: 1 }, { live: stackflow, secs: 1, until: (x) => x.over }, instant); },
    };
  },
};
