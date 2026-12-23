/* One server with a thousand open connections, and five ways to find out who has sent something. The wall is the kernel's side, the program
   stands below, and whatever crosses the line between them is a system call. What is counted comes from run/sims/io.js. */
import { createStory, proves, small, air, unit, badge } from '../kit.js';
import { clamp, lerp, ease, count, css, blend, PAPER, SUB, YELLOW, BLUE, CORAL, GREY } from '../pen.js';
import { Io, Bell, tally, listen } from '../sims/io.js';

/* ---------- the story ---------- */
const N = 1000, MANY = 32, fresh = (o) => ({ io: new Io({ n: N, ...o }) }), sum = (a) => a.reduce((x, y) => x + y, 0);
const go = (kind, skip) => (x) => { x.io.run(kind, skip); }, data = (k) => (x) => { x.io.data(x.io.pick(k)); x.ring('step', .85, 'soft'); }, paused = (x) => x.io.paused;
function flow(x, dt) { const { calls, fin } = x.io; x.io.step(dt); if ((x.io.calls > calls || x.io.fin > fin) && x.t - (x.last ?? -1) > .14) { x.last = x.t; x.ring('step', x.io.calls > calls ? .3 : .7, x.io.calls > calls ? 'plain' : 'soft'); } }
const costs = (() => { const m = {}; return (how, ready, n = N) => (m[[how, ready, n]] ||= tally({ how, ready, n })); })();
const FILE = { poll: 'It is always ready', epoll: 'It refuses' }, pick = (l, v) => l.indexOf(v);                      // poll(2) and epoll_ctl(2) on a regular file
const CHAPTERS = [
  { name: 'A thread for each', hook: 'A thousand connections are open, and nearly all of them are silent. Who listens?', start: () => fresh({ seed: 5 }), live: flow, steps: [
    { t: 'A wall of connections', s: 'A server holds **1,000** open connections. A blue one has data to read. Most of them are silent.', do: [[.3, data(1)], [.8, data(1)], [1.3, data(2)], [2, data(1)]], secs: 3.2, is: (x) => x.io.n === 1000 && sum(x.io.has) === 5 },
    { t: 'One thread gets stuck', s: 'It goes to sleep, until data comes on connection 1. All the others have to wait, data or not.', key: 1, bad: 1, do: [[0, (x) => x.io.use('one')], [1.5, data(1)], [2.1, data(2)], [2.8, data(1)]], secs: 4.4, is: (x) => x.io.doing === 'sleep' && x.io.reads === 0 && sum(x.io.has) === 9,
      ask: { q: 'One thread calls read on connection 1, and no data has come yet. What happens?', options: [{ t: 'It gets an empty answer', no: 'that means the other side has hung up' }, { t: 'It goes to sleep' }, { t: 'It takes the next one', no: 'read knows only this one connection' }], right: () => { const io = new Io({ n: 3, how: 'one' }); for (let i = 0; i < 90; i++) io.step(1 / 30); return pick(['copy', 'sleep', 'call'], io.doing); } } },
    { t: 'A thread for each', s: 'So every connection gets a thread of its own. **1,000** threads, and nearly all of them sleep.', do: [[0, (x) => x.io.use('threads')], [1.8, data(2)], [2.5, data(1)], [3.2, data(3)]], secs: 4.4, until: (x) => !x.io.busy.size, is: (x) => x.io.reads === 15 && x.io.calls === 15 && !x.io.any() },
  ] },
  { name: 'Ask about everybody', hook: 'One thread would be enough, if somebody told it where to look.', start: () => { const x = fresh({ how: 'poll', seed: 9 }); x.io.data(x.io.pick(3)); x.io.run('call'); return x; }, live: flow, steps: [
    { t: 'Hand over a list', s: 'With **poll**, one thread hands the kernel a list of all 1,000 connections. Does any of them have data?', do: [[0, go('scan')]], secs: 1.8, until: paused, is: (x) => x.io.calls === 1 && x.io.looks === 0 },
    { t: 'The kernel looks', s: '**1,000 connections.** It goes through the whole list, because nobody has noted who has something.', key: 1, do: [[0, go('back')]], until: paused, is: (x) => x.io.looks === 1000,
      ask: { q: '3 connections have data. How many of them does the kernel look at?', options: [{ t: '3', no: 'it does not know them yet' }, { t: 'About 500', no: 'it does not stop halfway' }, { t: '1,000' }], right: () => pick(['3', '500', '1,000'], count(costs('poll', 3).looks)) } },
    { t: 'And again', s: 'It reads these 3 and asks again. Another **1,000** looks, and this time nobody has anything.', do: [[0, go('sleep')]], until: paused, is: (x) => x.io.looks === 2000 && x.io.reads === 3 && x.io.calls === 5 },
  ] },
  { name: 'Only the ready ones', hook: 'What if the kernel keeps the list, and notes who has something?', start: () => { const x = fresh({ how: 'epoll', seed: 14 }); x.io.run('add'); return x; }, live: flow, steps: [
    { t: 'Add them once', s: 'With **epoll** you add every connection once. After that, the list stays in the kernel.', do: [[0, go('call')]], until: paused, is: (x) => x.io.setup === 1000 && x.io.calls === 0 },
    { t: 'The ready list', s: 'When data comes in, that connection goes on the **ready list** by itself. Nobody has to search.', do: [[.4, data(1)], [1, data(1)], [1.6, data(1)]], secs: 3, is: (x) => x.io.ready.length === 3 && x.io.looks === 0 },
    { t: 'Three names', s: 'epoll_wait hands over these **3** names. The other 997 are not even looked at.', do: [[0, go('read')]], until: paused, is: (x) => x.io.looks === 3 && x.io.names.length === 3 && x.io.calls === 1 },
    { t: 'A busy moment', s: '**33 calls.** One asks who is ready, then 32 read. epoll saves threads and looks, not calls.', key: 1, do: [[0, (x) => { x.io = new Io({ n: N, how: 'epoll', added: 1, seed: 21 }); x.io.data(x.io.pick(MANY)); x.io.run('call'); }], [1, go('call')]], secs: 1.6, until: (x) => paused(x) && x.io.reads === MANY, is: (x) => x.io.calls === 33 && x.io.reads === 32,
      ask: { q: 'Now 32 connections have data. How many system calls until all of it is read?', options: [{ t: '1', no: 'epoll gives you names, not data' }, { t: '32', no: 'one more, to ask who is ready' }, { t: '33' }], right: () => pick(['1', '32', '33'], count(costs('epoll', MANY).calls)) } },
    { t: 'A file on the disk', s: 'It refuses. For a file, "ready" means nothing: a read can still make you wait for the disk.', key: 1, bad: 1, do: [[0, (x) => { x.file = 1; }], [.5, (x) => x.send('me', 'list', 'add a file', { secs: .9, tint: YELLOW, then: (y) => { y.no = 1; y.ring('no'); y.send('list', 'me', 'EPERM', { secs: .9, bad: 1 }); } })]], secs: 3, is: (x) => x.no === 1,
      ask: { q: 'Now you add a file on the disk to epoll. What does it answer?', options: [{ t: 'It waits for the disk', no: 'that would be useful, but no' }, { t: 'It is always ready', no: 'that is what poll says' }, { t: 'It refuses' }], right: () => pick(['It waits for the disk', FILE.poll, 'It refuses'], FILE.epoll) } },
  ] },
  { name: 'Two rings', hook: 'Every call has to cross the border. What if program and kernel share some memory?', start: () => { const x = fresh({ how: 'uring', want: MANY, seed: 4 }); x.io.run('write'); return x; }, live: flow, steps: [
    { t: 'Shared memory', s: '**io_uring** lays two rings of memory on the border. Your program and the kernel both use them.', secs: 2.4, is: (x) => x.io.put === 0 && x.io.calls === 0 },
    { t: 'Write down what you want', s: 'You write 32 reads on the left ring. That is only memory, so there is no call yet.', do: [[0, go('call')]], until: paused, is: (x) => x.io.sq.length === 32 && x.io.calls === 0 },
    { t: 'Hand them over', s: '**1**. io_uring_enter hands over all 32 at once, and it can wait for the answers too.', key: 1, do: [[0, go('sleep')]], until: paused, is: (x) => x.io.calls === 1 && sum(x.io.asked) === 32,
      ask: { q: '32 reads are on the ring. How many system calls does it take to start them all?', options: [{ t: '1' }, { t: '2', no: 'one is enough for the whole ring' }, { t: '32', no: 'that was the old way' }], right: () => pick(['1', '2', '32'], count(costs('uring', MANY).calls)) } },
    { t: 'Done, not ready', s: 'The kernel copies the data into your buffers, then writes "done" on the right ring. It is **already there**.', key: 1, do: [[0, (x) => { x.io.rate = 22; x.io.run('work'); }]], until: paused, is: (x) => x.io.reads === 32 && x.io.calls === 1 && x.io.looks === 32 },
    { t: 'No call at all', s: 'With SQPOLL a thread of the kernel watches the left ring: **0** calls. It never rests while there is work.', do: [[0, (x) => { x.io = new Io({ n: N, how: 'sqpoll', want: MANY, seed: 8, slow: .55 }); x.io.rate = 40; x.io.run('work', 1); }]], until: paused, is: (x) => x.io.reads === 64 && x.io.calls === 0 },
    { t: 'Ready or done', s: 'The same 32 reads. epoll tells you who is **ready**, and you read. The ring tells you what is **done**.', key: 1, do: [[0, (x) => { x.table = x.t; x.ring('add'); }]], secs: 3, is: () => ['threads', 'poll', 'epoll', 'uring', 'sqpoll'].map((h) => costs(h, MANY).calls).join() === '32,33,33,1,0' },
  ] },
];
export const story = proves(CHAPTERS);

/* ---------- where things stand ---------- */
const SHAPE = (n) => (n >= 1000 ? [50, 20] : n >= 200 ? [25, 8] : n >= 100 ? [20, 5] : [10, 1]);
/* low: a laptop with little height. The wall gives way first, the thread always has its place */
const isLow = (p) => !p.slim && !p.mini && p.h < 412;
function place(p, io) {
  const { w, h, slim: S, mini: M } = p, L = isLow(p), x0 = M ? 9 : S ? 6 : 16, alone = io.how === 'none', side = S || M || alone ? 0 : 190, w1 = w - x0 * 2 - side, top = M ? 8 : S ? 24 : L ? 28 : 34, all = io.how === 'threads', h1 = M ? 50 : alone ? h - top - (S ? 8 : 18) : S ? Math.min(92, all ? (h - 64) / 2 : h - 164) : Math.min(h * .4, all ? (h - 85) / 2 : L ? h - 204 : h);
  p.disc('wl', w1, h1, 1, '', { a: 0 }); const { x: ww, y: wh } = p.at('wl') ?? { x: w1, y: h1 }, yb = top + wh + (M ? 14 : alone ? 30 : all ? (S ? 9 : 14) : S ? 37 : L ? 46 : 56);
  p.disc('yb', 0, yb, 1, '', { a: 0 }); const y = p.at('yb')?.y ?? yb, [c, r] = SHAPE(io.n), px = ww / c, py = wh / r, cw = Math.min(px * .82, 40), ch = Math.min(py * .76, 26), X = (i) => x0 + px * (i % c + .5), Y = (i) => top + py * (Math.floor(i / c) + .5);
  const me = [M ? w / 2 : x0 + ww * .5, y + (M ? 20 : S ? 44 : L ? 57 : 78)], R = M ? 0 : S ? 23 : L ? 31 : 41, left = [x0 + ww * (S ? .15 : .13), y], right = [x0 + ww * (S ? .66 : .87), y], bw = Math.min(S ? 9 : 17, (ww - 40) / MANY - 3);
  return { S, M, L, W: !S && !M, x0, ww, top, wh, y, px, py, cw, ch, X, Y, me, R, left, right, bw, buf: (k) => [me[0] - (MANY * (bw + (S ? 1.4 : 3))) / 2 + (k % MANY) * (bw + (S ? 1.4 : 3)), S ? y + 74 : L ? h - 51 : Math.min(y + 134, h - 50)], low: (i) => [X(i), y + (S ? 9 : 14) + (Y(i) - top)] };
}

/* ---------- the picture ---------- */
const NOW = { call: 'asks', scan: 'waits in poll', sleep: 'asleep', back: 'gets the names', read: 'reads', copy: 'reads', work: 'works', add: 'adds them', write: 'writes', take: 'hands over', reap: 'collects', watch: 'watches the ring' };
function wall(p, io, G) {
  const { X, Y, cw, ch, M } = G, t = io.t, stuck = io.how === 'one', rest = [52, 76, 101], known = [70, 104, 138], lights = [];
  p.raw((g) => {
    for (let i = 0; i < io.n; i++) {
      let c = io.asked[i] || io.added ? known : rest; const wait = io.has[i], late = stuck && wait && t - io.since[i] > 1.3, k = Math.exp(-(t - io.seen[i]) * (io.how === 'poll' ? 6 : 3.4)); if (wait) { c = late ? CORAL : BLUE; if (lights.length < 70) lights.push([X(i), Y(i), c]); } if (k > .02) c = blend(c, YELLOW, k * (wait ? .35 : .8));
      g.fillStyle = css(c, wait ? 1 : .92); g.beginPath(); g.roundRect(X(i) - cw / 2, Y(i) - ch / 2, cw, ch, Math.min(2.4, ch / 3)); g.fill();
    }
  });
  for (const [x, y, c] of lights) p.light(x, y, M ? 10 : G.S ? 9 : 25, c, .95);
}
/* the line between the kernel and the program. A call that crosses it leaves a mark */
function border(p, G, x) { const { y, W, S, M } = G; p.raw((g) => { const f = g.createLinearGradient(0, y, 0, p.h); f.addColorStop(0, 'rgba(124,188,255,.07)'); f.addColorStop(1, 'rgba(124,188,255,0)'); g.fillStyle = f; g.fillRect(0, y, p.w, p.h - y); g.strokeStyle = 'rgba(150,176,204,.65)'; g.lineWidth = M ? 1 : 1.6; g.setLineDash(M ? [4, 4] : [9, 7]); g.beginPath(); g.moveTo(M ? 6 : 0, y); g.lineTo(p.w - (M ? 6 : 0), y); g.stroke(); }); }
const hit = (p, x, y, a) => p.raw((g) => { g.strokeStyle = css(YELLOW, a); g.lineWidth = 2.4; g.beginPath(); g.moveTo(x - 9 - (1 - a) * 16, y); g.lineTo(x + 9 + (1 - a) * 16, y); g.stroke(); });
/* data that has been read, on its way down */
function beams(p, io, G, to) {
  const l = io.trail, many = l.length > 14; for (const m of l) { const age = (io.t - m.t) / (many ? .4 : .5); if (age > 1) continue; const a = [G.X(m.i), G.Y(m.i)], b = to(m), path = (u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u)]; if (!many) { p.comet(path, ease(age), BLUE, { r: G.M ? 6 : G.S ? 8 : 11, tail: .4 }); } else p.raw((g) => { g.strokeStyle = css(BLUE, .5 * (1 - age)); g.lineWidth = G.S || G.M ? 1 : 1.5; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); const [x, y] = path(ease(age)); g.fillStyle = css(blend(BLUE, [255, 255, 255], .4), 1 - age * .5); g.beginPath(); g.arc(x, y, G.M ? 1.4 : G.S ? 1.8 : 2.6, 0, 7); g.fill(); }); }
}
/* one thread: a disc with a ring that turns while it runs */
function thread(p, k, x, y, r, runs, name) { p.disc(k, x, y, r, name, { tint: runs ? YELLOW : [84, 104, 126], thick: p.mini ? 2 : 4, size: r * .72, weight: 750 }); const c = p.at(k) || { x, y }; if (runs) p.raw((g) => { g.strokeStyle = css(YELLOW, .9); g.lineWidth = p.mini ? 1.6 : 2.6; const a = p.t * 5; g.beginPath(); g.arc(c.x, c.y, r + (p.mini ? 3 : 6), a, a + 1.9); g.stroke(); g.beginPath(); g.arc(c.x, c.y, r + (p.mini ? 3 : 6), a + Math.PI, a + Math.PI + 1.9); g.stroke(); }); }
/* a ring in shared memory: entries go in at one end and come out at the other */
function ring(p, k, [x, y], R, from, to, c, G) {
  const f = new Set(); for (let i = from; i < Math.min(to, from + MANY); i++) f.add(i % MANY); const w = R * .3; p.raw((g) => { g.fillStyle = 'rgba(9,16,24,.94)'; g.beginPath(); g.arc(x, y, R + w * .75, 0, 7); g.fill(); g.strokeStyle = 'rgba(150,176,204,.4)'; g.lineWidth = 1; g.stroke(); g.lineCap = 'butt'; g.lineWidth = w; for (let i = 0; i < MANY; i++) { const a = i / MANY * Math.PI * 2 - Math.PI / 2, on = f.has(i); g.strokeStyle = on ? css(c) : 'rgba(58,82,108,.75)'; g.beginPath(); g.arc(x, y, R, a + .025, a + Math.PI * 2 / MANY - .025); g.stroke(); } });
  if (!p.mini) p.word(k, x, y + (G.S ? 5 : 8), count(to - from), { size: G.S ? 14 : 22, weight: 750, align: 'center', color: to > from ? PAPER : SUB });
}
/* the names of the connections that have data: on the ready list first, then with the program. A name keeps its cell */
function names(p, io, G, { x, y, w, h, list, on }) { const many = list.length > (G.S ? 5 : 9), c = many ? Math.min(G.S ? 7 : 14, w / Math.min(list.length, 40) - 3) : Math.min(G.S ? 40 : 54, w / Math.max(1, list.length) - 4); list.slice(0, 40).forEach((i, k) => p.cell('e' + i, x + k * (c + (G.S ? 2 : 4)), y, c, h, many || G.M ? '' : String(i + 1), { size: 14, tint: BLUE, on, thick: 2, r: 3, from: { x: G.X(i) - 5, y: G.Y(i) - 4, w: 10, h: 8, quick: 1 } })); }

function server(p, x) {
  const io = x.io, G = place(p, io), { S, M, L, W, y, me, x0, ww } = G, s = small(p), doing = io.doing, a = io.act, how = io.how, solo = how !== 'none' && how !== 'threads', asleep = doing === 'sleep' || !solo, ringy = how === 'uring' || how === 'sqpoll', r = M ? 8 : S ? 15 : L ? 23 : 29;
  border(p, G, x); wall(p, io, G);
  if (W) { p.word('kern', x0, L ? 20 : 23, `Kernel: ${count(io.n)} connections`, { size: s, weight: 650, color: PAPER }); if (how !== 'none') { p.chip('calls', p.w - 184, G.top, 168, 54, 'System calls', count(io.calls), { warm: 0, on: 1, size: 25 }); p.chip('looks', p.w - 184, G.top + 66, 168, 54, 'Connections checked', count(io.looks), { size: 25 }); if (io.setup) p.chip('setup', p.w - 184, G.top + 132, 168, 54, 'Calls to add them, once', count(io.setup), { size: 25 }); } }
  if (S) { p.word('calls', 6, 16, how === 'none' ? `${count(io.n)} connections` : `${count(io.calls)} ${io.calls === 1 ? 'call' : 'calls'}`, { size: 14.5, weight: 700, color: how === 'none' ? PAPER : YELLOW }); if (how !== 'none') p.word('looks', p.w - 6, 16, io.setup && !io.calls ? `${count(io.setup)} added` : `${count(io.looks)} checked`, { size: 14.5, weight: 700, align: 'right', color: PAPER }); }

  /* a thread for each connection stands right below it */
  if (how === 'threads') {
    p.raw((g) => { for (let i = 0; i < io.n; i++) { const [u, v] = G.low(i), up = io.busy.get(i) >= 0; g.fillStyle = up ? css(YELLOW) : 'rgba(70,90,112,.85)'; g.beginPath(); g.arc(u, v, Math.min(G.cw, G.ch) * (up ? .62 : .42), 0, 7); g.fill(); } }); for (const [i, b] of io.busy) if (b >= 0 && io.busy.size < 60) p.light(...G.low(i), S || M ? 8 : 14, YELLOW, .8); beams(p, io, G, (m) => G.low(m.i));
    if (!M) { const up = [...io.busy.values()].filter((b) => b >= 0).length; p.word('mine', x0, y + (S ? 9 + G.wh + 17 : 14 + G.wh + 21), `Your program: ${count(io.n)} threads${S ? '' : `, ${count(up)} awake, ${count(io.n - up)} asleep`}`, { size: s, weight: 650, color: PAPER }); } return G;
  }
  if (!solo || me[1] + (M ? 0 : 24) > p.h) return G;
  if (W) p.word('mine', x0, p.h - (L ? 9 : 14), 'Your program', { size: s, weight: 650, color: PAPER }); if (S && !x.file) { if (how !== 'epoll') p.word('kern', p.w - 6, y - 6, 'kernel', { size: 14, align: 'right' }); p.word('mine', p.w - 6, y + 17, 'program', { size: 14, align: 'right' }); }

  /* data on its way, behind everything else */
  beams(p, io, G, (m) => (ringy && m.k !== undefined ? (M ? [p.w - 40, y] : [G.buf(m.k)[0] + G.bw / 2, G.buf(m.k)[1]]) : me));

  /* what the kernel keeps: a ready list, or two rings */
  const ty = y - (S ? 28 : 42), th = S ? 21 : 30, tx = x0 + (S ? 62 : 96); if (how === 'epoll') { if (!M) { p.plate('tray', x0, ty, ww, th, { r: 6, see: .8, warm: io.ready.length ? .7 : 0 }); p.word('trayn', x0 + 7, ty + th / 2 + 5, S ? 'Ready:' : 'Ready list', { size: s, weight: 650, color: PAPER }); } names(p, io, G, { x: M ? 14 : tx, y: M ? y - 11 : ty + (S ? 3 : 5), w: ww - 110, h: M ? 7 : th - (S ? 8 : 12), list: io.ready, on: 0 }); }
  if (!ringy) names(p, io, G, { x: M ? 14 : tx, y: y + (M ? 4 : S ? 5 : 12), w: ww - 110, h: M ? 7 : S ? 16 : 20, list: io.names, on: 1 });
  if (ringy) {
    const R = M ? 9 : G.R; ring(p, 'sq', M ? [40, y] : G.left, R, io.took, io.put, YELLOW, G); ring(p, 'cq', M ? [p.w - 40, y] : G.right, R, io.reads, io.fin, BLUE, G); if (!M) { p.word('sqn', G.left[0], y + R + (S ? 21 : L ? 22 : 27), S ? 'to do' : 'what you want', { size: s, align: 'center', color: PAPER, weight: 600 }); p.word('cqn', G.right[0], y + R + (S ? 21 : L ? 22 : 27), S ? 'done' : 'what is done', { size: s, align: 'center', color: PAPER, weight: 600 }); }
    if (!M) { p.raw((g) => { for (let k = 0; k < MANY; k++) { const [u, v] = G.buf(k), full = k < io.fin - io.reads || (io.fin > io.reads && [...Array(Math.min(MANY, io.fin - io.reads))].some((_, j) => (io.reads + j) % MANY === k)); g.fillStyle = full ? css(BLUE) : 'rgba(42,60,80,.95)'; g.beginPath(); g.roundRect(u, v, G.bw, S ? 10 : 18, 2.5); g.fill(); } }); p.word('bufn', me[0], G.buf(0)[1] + (S ? 24 : L ? 34 : 36), S ? 'your buffers' : 'Your buffers', { size: s, align: 'center', color: PAPER, weight: 600 }); }
    if (how === 'sqpoll') { const c = M ? [20, y - 9] : S ? [G.left[0] + 48, y - 15] : [G.left[0] + 82, y - 24]; thread(p, 'kt', ...c, M ? 5 : S ? 9 : 14, true, ''); if (!M) p.word('ktn', c[0] + (S ? 17 : 27), c[1] + 5, 'kernel thread', { size: s, color: PAPER }); }
  }

  /* the one thread, and what it does right now */
  thread(p, 'me', ...me, r, !asleep, M ? '' : '1'); if (!M && !(S && ringy)) p.word('do', me[0] + (S ? 26 : 47), me[1] + 5, x.file ? 'adds a file' : how === 'poll' && asleep ? 'asleep in poll' : io.paused && doing === 'call' ? 'does other work' : NOW[doing] || '', { size: S ? 14 : 16, weight: 600, color: asleep ? SUB : YELLOW }); if (W) p.word('men', me[0] - 47, me[1] + 5, 'One thread', { size: 16, weight: 650, align: 'right', color: PAPER });
  if (how === 'one' && doing === 'sleep') p.raw((g) => { g.strokeStyle = css(GREY, .8); g.lineWidth = 1.6; g.setLineDash([5, 6]); g.beginPath(); g.moveTo(me[0], me[1] - r); g.lineTo(G.X(0), G.Y(0)); g.stroke(); });
  if (a && a.kind === 'call') { const to = how === 'one' ? [G.X(a.i), G.Y(a.i)] : how === 'poll' ? [me[0], G.top + G.wh - 4] : how === 'epoll' ? [M ? 40 : tx + 40, y - (S ? 18 : 26)] : M ? [40, y] : G.left, path = (u) => [lerp(me[0], to[0], u), lerp(me[1], to[1], u)], at = (me[1] - y) / (me[1] - to[1] || 1), u = ease(a.u); p.comet(path, u, YELLOW, { r: M ? 7 : S ? 9 : 14, tail: .4 }); if (u > at) hit(p, path(at)[0], y, clamp(1 - (u - at) * 2)); if (!M) badge(p, a.name === 'poll' ? `poll, ${count(io.n)} entries` : a.name, ...path(u * .55 + .1), { back: YELLOW }); }
  if (a && a.kind === 'read' && a.u < .5 && a.secs > .05) { const to = [G.X(a.i), G.Y(a.i)], path = (u) => [lerp(me[0], to[0], u), lerp(me[1], to[1], u)], at = (me[1] - y) / (me[1] - to[1]); p.comet(path, a.u * 2, YELLOW, { r: M ? 5 : S ? 7 : 10, tail: .4 }); hit(p, path(at)[0], y, 1 - a.u * 2); }
  if (a && a.kind === 'read' && a.secs <= .05) hit(p, lerp(G.X(a.i), me[0], .5), y, .7);
  if (a && a.kind === 'write') { const to = M ? [40, y] : G.left, path = (u) => [lerp(me[0], to[0], u), lerp(me[1], to[1], u)]; p.comet(path, clamp(a.u), YELLOW, { r: M ? 5 : S ? 7 : 9, tail: .5 }); }
  if (a && a.kind === 'reap') { const c = M ? [p.w - 40, y] : G.right, path = (u) => [lerp(c[0], me[0], u), lerp(c[1], me[1], u)]; p.comet(path, clamp(a.u), BLUE, { r: M ? 5 : S ? 7 : 9, tail: .5 }); }
  if (x.file) { const f = [x0 + ww * (S ? .84 : .86), y + (S ? 52 : L ? 54 : 74)]; unit(p, 'file', 'files', ...f, { name: S ? 'A file' : 'A file on the disk', z: S ? .5 : L ? .8 : 1, bad: x.no ? 1 : 0 }); air(p, x, { me: [me[0], me[1] - r], list: [x0 + ww * .62, y - (S ? 18 : 26)] }); }
  return G;
}

/* the same 32 reads, five times. Every number comes from a run of the simulation */
const ROWS = [['threads', 'A thread for each', 'A thread each', 'its read brings the data'], ['poll', 'poll', 'poll', 'says who is ready'], ['epoll', 'epoll', 'epoll', 'says who is ready'], ['uring', 'io_uring', 'io_uring', 'says what is done'], ['sqpoll', 'io_uring with SQPOLL', 'with SQPOLL', 'a kernel thread helps']];
function chart(p, x) {
  const { w, h, slim: S } = p, L = isLow(p), s = small(p), top = S ? 30 : L ? 44 : 62, rh = (h - top - (S ? 4 : L ? 8 : 14)) / 5, u = clamp((x.now - x.table) / 1.1), C = S ? [178, 246, 346] : [w * .36, w * .43, w * .7], full = S ? 0 : w * .18;
  [['Threads', 0], [S ? 'Calls' : 'System calls', 1], [S ? 'Checked' : 'Connections checked', 2]].forEach(([t, i]) => p.word('h' + i, C[i], S ? 18 : L ? 28 : 40, t, { size: s, weight: 650, align: S || !i ? 'right' : 'left', color: PAPER }));
  ROWS.forEach(([how, long, short, what], i) => { const c = costs(how, MANY), y = top + rh * (i + .5), v = [c.threads, c.calls, c.looks], bad = [c.threads > 100, false, c.looks > 100]; p.plate('row' + i, S ? 2 : 10, y - rh / 2 + 3, w - (S ? 4 : 20), rh - 6, { r: 7, see: .5 }); p.word('rn' + i, S ? 9 : 26, y + (S ? 5 : L ? 6 : -2), S ? short : long, { size: S ? 14 : 17, weight: 650, color: PAPER }); if (!S && !L) p.word('rw' + i, 26, y + 18, what, { size: s });
    v.forEach((n, j) => { const len = full * (j === 1 ? n / 33 : n / N) * ease(clamp(u * 1.6 - i * .1)); if (!S && j) p.bar(`rb${i}${j}`, C[j], y - 9, Math.max(2, len), 18, { color: j === 1 ? YELLOW : BLUE, bad: bad[j] ? 1 : 0, r: 4 }); p.word(`rv${i}${j}`, S || !j ? C[j] : C[j] + Math.max(2, len) + 9, y + 7, count(n), { size: S ? 15 : 20, weight: 750, align: S || !j ? 'right' : 'left', color: bad[j] ? CORAL : PAPER }); }); });
}

/* the mission: one connection from near. Every cell is 1 kB */
function near(p, x) {
  const b = x.bell, { w, h, slim: S } = p, L = isLow(p), s = small(p), a = b.act, k = a?.kind, x0 = S ? 92 : 232, cw = S ? 27 : 58, gap = S ? 4 : 7, ch = S ? 27 : L ? 46 : 50, top = S ? 30 : L ? 54 : 74, line = h * (S || L ? .5 : .52), low = line + (S ? 30 : L ? 50 : 58), X = (i) => x0 + i * (cw + gap), swing = k === 'event' ? Math.sin(p.t * 26) * .3 * (1 - a.u) : 0, client = [S ? 40 : 100, S ? Math.min(54, line - 55) : L ? 56 : top + 34], me = [S ? 40 : 100, low + (S ? 14 : L ? 10 : 24)], bell = [S ? w - 26 : w - 92, S ? line - 26 : L ? 60 : top + 26];
  p.raw((g) => { g.strokeStyle = 'rgba(150,176,204,.65)'; g.lineWidth = 1.6; g.setLineDash([9, 7]); g.beginPath(); g.moveTo(0, line); g.lineTo(w, line); g.stroke(); });
  unit(p, 'cl', 'people', ...client, { name: 'Client', sub: S ? undefined : b.done ? 'has its answer' : b.left || b.got || k === 'send' ? 'waits for the answer' : ' ', on: b.done ? 1 : 0, bad: b.stuck && b.left ? 1 : 0, z: S ? .58 : L ? .8 : 1.05 });
  p.word('inn', x0, top - (S ? 9 : L ? 11 : 14), S ? 'In the connection' : 'What waits in the connection', { size: s, weight: 650, color: PAPER }); p.raw((g) => { g.strokeStyle = 'rgba(125,137,148,.4)'; g.setLineDash([4, 4]); for (let i = 0; i < 8; i++) { g.beginPath(); g.roundRect(X(i), top, cw, ch, 5); g.stroke(); } });
  p.word('bn', x0, low - (S ? 9 : L ? 11 : 14), `One read takes at most ${b.buf} kB`, { size: s, weight: 650, color: PAPER }); p.raw((g) => { g.strokeStyle = css(YELLOW, .5); for (let i = 0; i < b.buf; i++) { g.beginPath(); g.roundRect(X(i), low, cw, ch, 5); g.stroke(); } });
  const came = k === 'send' ? 0 : b.msg; for (let i = 0; i < came; i++) { const here = i >= b.got + b.take, last = Math.floor((b.got - 1) / b.buf) * b.buf, now = b.take ? i >= b.got : i >= last; if (!here && !now) continue; p.cell('kb' + i, X(here ? i - b.got - b.take : (b.take ? i - b.got : i - last)), here ? top : low, cw, ch, S ? '' : '1 kB', { size: 15, tint: BLUE, bad: b.stuck && here ? 1 : 0, from: { x: client[0], y: client[1] - 20, w: 8, h: 8, quick: 1 } }); }
  if (k === 'send') { const path = (u) => [lerp(client[0] + 20, X(0), u), lerp(client[1] - 14, top + ch / 2, u)]; p.comet(path, ease(a.u), BLUE, { r: S ? 10 : 15, tail: .3 }); badge(p, `${b.msg} kB`, ...path(ease(a.u)), { back: BLUE }); }
  if (k === 'answer') { const path = (u) => [me[0], lerp(me[1] - (S ? 30 : 24), client[1] + (S ? 42 : 60), u)]; p.comet(path, ease(a.u), YELLOW, { r: S ? 10 : 15, tail: .3 }); badge(p, 'answer', path(ease(a.u))[0] + (S ? 0 : 50), path(ease(a.u))[1], { back: YELLOW }); }
  p.raw((g) => { g.translate(bell[0], bell[1] - (S ? 12 : 22)); g.rotate(swing); const z = S ? .62 : 1.15, c = k === 'event' || b.bell ? YELLOW : b.stuck ? CORAL : GREY; g.scale(z, z); g.fillStyle = css(c); g.strokeStyle = 'rgba(6,11,17,.9)'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -4); g.bezierCurveTo(-15, -2, -13, 16, -20, 26); g.lineTo(20, 26); g.bezierCurveTo(13, 16, 15, -2, 0, -4); g.stroke(); g.fill(); g.beginPath(); g.arc(0, 30, 4.6, 0, 7); g.fill(); });
  const says = b.bell || k === 'event' ? 'data is there' : b.stuck && b.left ? 'nothing new' : 'silent'; p.word('ep', S ? w - 50 : bell[0], S ? line - 9 : bell[1] + (L ? 34 : 42), S ? `epoll: ${says}` : 'epoll says', { size: s, align: S ? 'right' : 'center', color: S && b.stuck ? CORAL : PAPER, weight: 600 }); if (!S) p.word('ep2', bell[0], bell[1] + (L ? 53 : 62), says, { size: s, align: 'center', color: b.stuck && b.left ? CORAL : b.bell || k === 'event' ? YELLOW : SUB, weight: 650 });
  const asleep = b.stuck || !a || k === 'send' || k === 'wait'; thread(p, 'me', me[0], me[1], S ? 14 : L ? 22 : 26, !asleep, '1'); p.word('do', me[0], me[1] + (S ? 33 : L ? 45 : 56), b.stuck ? (S ? 'asleep' : 'asleep, for ever') : asleep ? 'asleep' : k === 'read' ? 'reads' : k === 'answer' ? 'answers' : 'wakes up', { size: S ? 14 : 16, align: 'center', weight: 650, color: b.stuck ? CORAL : asleep ? SUB : YELLOW }); if (!S) p.word('men', me[0], me[1] + (L ? 64 : 76), 'One thread', { size: s, align: 'center' });
  if (b.stuck && b.left) p.word('stuck', S ? x0 : X(0), top + ch + (S ? 19 : L ? 22 : 30), S ? `${b.left} kB stay here` : `${b.left} kB stay here, and nobody comes for them`, { size: S ? 14 : 17, weight: 700, color: CORAL });
}

/* ---------- the scene ---------- */
const HOW = [['threads', 'a thread each'], ['poll', 'poll'], ['epoll', 'epoll'], ['uring', 'io_uring'], ['sqpoll', 'with SQPOLL']], KB = [1, 2, 4, 8];
export default {
  id: 'async-io-epoll-io-uring', rule: 'Do not ask a thousand connections. Let the kernel tell you who has something, or give you the data.', made: 'A simulation that counts every system call and every look, in slow motion',
  create({ ring: sound, mini }) {
    const st = createStory(CHAPTERS, { ring: sound }); let v = {}, spot = null;
    const begin = () => { const io = new Io({ n: v.n, how: v.how, added: v.how === 'epoll' ? 1 : 0, seed: 5 }); io.auto = Math.min(v.ready, v.n); io.data(io.pick(io.auto)); st.open({ io }, flow); };
    if (mini) { const WAYS = ['poll', 'epoll', 'uring', 'threads'], next = (x, k) => { x.k = k; x.t1 = 0; x.io = new Io({ n: 200, how: WAYS[k % 4], added: 1, seed: 3 + k, slow: .8 }); x.io.auto = 5; x.io.data(x.io.pick(5)); return x; }; st.open(next({}, 0), (x, dt) => { if ((x.t1 += dt) > 4.4) next(x, x.k + 1); x.io.step(dt); }); }
    return {
      chapters: st.chapters, follow: st.follow, tick: st.tick, get rest() { return st.rest; }, close: 'poll asks everybody, epoll names the ready ones, and the ring brings the data. Now let everybody talk at once.',
      facts() { const x = st.x; if (!x || x.bell) return []; if (x.table) return [['Reads', count(MANY)], ['Fewest calls', count(Math.min(...ROWS.map(([h]) => costs(h, MANY).calls)))]]; return x.io.how === 'none' ? [['Connections', count(x.io.n)], ['With data', count(sum(x.io.has))]] : [['Threads', x.io.how === 'threads' ? count(x.io.n) : x.io.how === 'sqpoll' ? '1 and 1 in the kernel' : '1'], ['Reads', count(x.io.reads)]]; },
      draw(p) { const x = st.x; if (!x) return; if (x.bell) { spot = null; near(p, x); return; } if (x.table) { chart(p, x); return; } const G = server(p, x); spot = { x: G.x0, y: G.top, w: G.ww, h: G.wh }; },

      lead: 'Choose how the server finds out who has sent something. Press the wall to send data yourself.',
      knobs: [
        { kind: 'dial', id: 'ready', name: 'Have data in each round', value: 3, list: [1, 3, 10, 32, 100, 300, 1000], show: count }, { kind: 'dial', id: 'n', name: 'Open connections', value: 1000, list: [10, 100, 1000], show: count },
        { kind: 'pick', id: 'how', name: 'The server uses', value: 'poll', options: HOW },
        { kind: 'try', name: 'Everybody talks at once', what: 'is poll still so bad?', set: { ready: 1000, how: 'poll' } }, { kind: 'try', name: '32 reads, one call', what: 'the whole batch goes on the ring', set: { ready: 32, how: 'uring' } },
      ],
      free(q) { v = { ...q }; begin(); }, set(q) { v = { ...q }; begin(); }, press(id) { if (id === 'wall') { const io = st.x.io; io.data(io.pick(1)); sound('add'); } },
      spots: () => (spot ? [{ id: 'wall', label: 'Send data to a connection', ...spot }] : []),
      tell() {
        const r = Math.min(v.ready, v.n), c = costs(v.how, r, v.n), n = count(v.n), R = r === 1 ? '1 read' : `${count(r)} reads`, calls = `**${count(c.calls)}** system ${c.calls === 1 ? 'call' : 'calls'}`, put = (t, how) => [t, (d) => d.put('how', how)];
        if (v.how === 'threads') return { text: `${R}, ${calls}. No calls are wasted, but it takes **${n}** threads, and ${v.n > r ? `${count(v.n - r)} of them sleep` : 'none of them sleeps'}.`, bad: v.n >= 1000, acts: [put('One thread and poll', 'poll'), put('One thread and epoll', 'epoll')] };
        if (v.how === 'poll') { const each = c.looks / r; return each > 1.5 ? { text: `To find ${count(r)}, poll checks all **${n}** connections, in every round. That is ${count(each)} looks for one read.`, bad: each >= 30, acts: [put('Take epoll', 'epoll'), ['Everybody talks', (d) => d.put('ready', 1000)]] } : { text: `Everybody has data. Now every look finds somebody, and poll is as good as epoll: ${calls} for ${R}.`, acts: [put('See epoll', 'epoll'), ['Only 3 talk', (d) => d.put('ready', 3)]] }; }
        if (v.how === 'epoll') return { text: `One call gives you ${r === 1 ? 'the name of the one that is ready' : `the names of the ${count(r)} that are ready`}, then ${R}: ${calls}. The silent ones cost nothing.`, acts: [put('Take io_uring', 'uring'), put('Back to poll', 'poll')] };
        if (v.how === 'uring') return { text: `One call hands over ${r === 1 ? 'the new request' : `${count(r)} new requests`} and waits for answers. The data is already in your buffers: ${calls} for ${R}.`, acts: [put('Without any call', 'sqpoll'), put('Back to epoll', 'epoll')] };
        return { text: `**0** system calls for ${R}. A second thread, inside the kernel, watches the ring. It never rests while there is work.`, acts: [put('Without that thread', 'uring'), put('A thread each', 'threads')] };
      },
      meters() { const r = Math.min(v.ready, v.n), c = costs(v.how, r, v.n); return [['Calls in a round', count(c.calls)], ['Checked in a round', count(c.looks), c.looks / r >= 30], ['Threads', v.how === 'sqpoll' ? '1 + 1' : count(c.threads), c.threads >= 1000]]; },

      mission: {
        name: 'One read for each event', say: 'epoll can speak up only once, when something new comes in. That is called edge-triggered, and it saves calls.', tempt: '“epoll says that data is there. I read once, and then I wait for the next event.”', goal: 'With a small message this works. Find a message and a buffer with which the program sleeps for ever, although data is there.',
        knobs: [{ kind: 'dial', id: 'msg', name: 'The client sends', value: 1, list: KB, show: (k) => `${k} kB` }, { kind: 'dial', id: 'buf', name: 'One read takes at most', value: 4, list: KB, show: (k) => `${k} kB` }, { kind: 'pick', id: 'mode', name: 'epoll speaks up', value: 'edge', options: [['edge', 'when something new comes'], ['level', 'as long as data is there']] }],
        check(q) { const b = listen(q); return b.stuck ? { ok: 'broken', said: `The read took ${b.got} kB, **${b.left} kB** are still there. Nothing new comes, so epoll says nothing. Client and program wait for each other.` } : { ok: 'same', said: b.rings > 1 ? `epoll spoke up ${b.rings} times, because something was still there. All ${b.got} kB were read.` : `One read took all of the ${b.got} kB. The client has its answer.` }; },
        watch: (q) => `The client sends ${q.msg} kB. ${q.mode === 'edge' ? 'epoll tells the program once.' : 'epoll repeats itself while data is there.'}`, hint: 'What happens to the part of a message that does not fit into one read?',
        why: 'What is left over is not new, so there is no second event. Read on until the kernel answers EAGAIN: nothing left. Or leave out EPOLLET, then epoll repeats itself as long as data is there. Big messages often come in several pieces, and each piece is an event. That can hide the bug for a long time.', breaks: { msg: 8, buf: 4, mode: 'edge' },
      },
      stand(q) { st.open({ bell: new Bell(q) }, () => {}); }, trial(q, instant) { let c = -1; st.play({ bell: new Bell(q) }, { live: (x, dt) => { x.bell.step(dt); if (x.bell.calls !== c) { c = x.bell.calls; x.ring('step', .3 + c * .1, 'plain'); } }, secs: 1, until: (x) => x.bell.over }, instant); },
    };
  },
};
