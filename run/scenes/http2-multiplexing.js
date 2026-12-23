/* HTTP/2: a page of 36 little pictures comes over six connections with HTTP/1.1, and over one with HTTP/2. Every block in a pipe is a packet of run/sims/page-load.js,
   which plays TCP packet by packet. What lies in front of the page has arrived, but TCP does not hand it over yet, because an earlier packet is missing. */
import { createStory, proves, unit, badge, plot, small } from '../kit.js';
import { clamp, lerp, ease, css, blend, YELLOW, BLUE, TEAL, CORAL, PAPER, SUB, GREY } from '../pen.js';
import { Load, Mean, seedOf, nextOf } from '../sims/page-load.js';

const RATE = 120, PAGE = { files: 36, size: 3, rtt: 100 }, NAME = { 1: 'HTTP/1.1', 2: 'HTTP/2', 3: 'HTTP/3' }, LOSSES = [0, 1, 2, 3, 4, 5, 6, 8], RUNS = 40, ms = (n) => `${Math.round(n).toLocaleString('en-US')} ms`;
const h1 = (o) => new Load({ ...PAGE, http: 1, ...o }), h2 = (o) => new Load({ ...PAGE, http: 2, ...o }), h3 = (o) => new Load({ ...PAGE, http: 3, ...o }), on = (a, b, rest = {}) => ({ a, b, ms: 0, to: 0, rate: RATE, ...rest });
const go = (to) => (x) => { x.to = to; }, there = (x) => x.ms >= x.to - 1e-6, ready = (l, at) => l.done.filter((t) => t <= at + 1e-6).length;
/* the mean of 40 page loads, for a loss in percent */
const mean = (http, loss, o = {}) => Mean.of({ ...PAGE, ...o, http, loss: loss / 100 }, RUNS), HIT = { a: 22, b: 20 };
function flow(x, dt) {
  if (x.curve) { chart(x, dt); return; } if (x.ms >= x.to) return; const a = x.ms, b = x.ms = Math.min(x.to, a + dt * x.rate), now = (t) => t > a && t <= b;
  for (const l of [x.b, x.a]) { if (!l) continue; if (l === (x.b || x.a)) { const n = l.done.filter(now).length, all = ready(l, b); if (n && Math.floor(all / 5) > Math.floor((all - n) / 5)) x.ring('step', .2 + all / l.o.files * .7, 'soft'); } if (l.packets.some((q) => q.lost && now(q.at + l.o.rtt / 4))) x.ring('no'); if (l.packets.some((q) => q.again && now(q.use))) x.ring('hit'); if (now(l.end)) x.ring('add'); }
}
/* the curve: one point after the other, each the mean of 40 loads that are really played. Next to it, single loads run in fast motion */
const crossing = (pts) => { for (let i = 1; i < pts.length; i++) { const p = pts[i - 1], q = pts[i], d0 = p.a - p.b, d1 = q.a - q.b; if (d0 > 0 && d1 <= 0) return p.loss + (q.loss - p.loss) * d0 / (d0 - d1); } return null; };
function chart(x, dt) {
  const c = x.curve; if (c.pts.length < c.want) { const loss = LOSSES[c.pts.length]; if (!c.now || c.now.loss !== loss) c.now = { loss, a: new Mean({ ...c.page, http: 1, loss: loss / 100 }, RUNS), b: new Mean({ ...c.page, http: 2, loss: loss / 100 }, RUNS) }; c.now.a.step(); if (c.now.b.step()) { c.pts.push({ loss, a: c.now.a.value, b: c.now.b.value }); c.now = null; x.ring('step', .25 + c.pts.length / LOSSES.length * .5, 'soft'); } }
  if (!c.solo) return; x.ms += dt * 520; if (!x.a || x.ms > Math.max(x.a.end, x.b.end) + 200) { const loss = (c.now?.loss ?? c.pts.at(-1)?.loss ?? 0) / 100, seed = seedOf(c.n++); x.a = new Load({ ...c.page, http: 1, loss, seed }); x.b = new Load({ ...c.page, http: 2, loss, seed }); x.ms = 0; }
}
const drawn = (n) => (x) => { x.curve.want = n; }, full = (x) => x.curve.pts.length >= x.curve.want, at = (x, loss) => x.curve.pts.find((q) => q.loss === loss);
const step = (t, s, o) => ({ t, s, secs: .8, until: there, ...o }), near = (list, v) => list.reduce((b, q, i) => (Math.abs(q - v) < Math.abs(list[b] - v) ? i : b), 0);
const room = (l) => Math.round(l.end / l.o.gap);

/* ---------- the story ---------- */
const CHAPTERS = [
  { name: 'Waiting in line', hook: 'A page needs 36 small files. Why does a faster line hardly help?', start: () => on(h1({ conns: 1 }), null), live: flow, steps: [
    step('One after the other', 'One connection with HTTP/1.1: the browser asks for a file, waits until it is there, and only then asks for the next.', { do: [[.3, go(330)]], is: (x) => x.a.asks[1].at >= x.a.done[0] && x.a.asks[2].at >= x.a.done[1] }),
    step('Six connections', 'So browsers open up to six connections to one server. Now six files come at a time, and 30 have to wait.', { do: [[0, (x) => { x.a = h1(); x.ms = 0; x.to = 0; }], [.4, go(112)]], is: (x) => x.a.asks.filter((q) => q.at === 0).length === 6 }),
    step('Six rounds', (x) => `After **${ms(x.a.end)}**. Every round trip brings six files, so 36 files take six rounds.`, { key: 1, do: [[.2, go(680)]], is: (x) => new Set(x.a.asks.map((q) => q.at)).size >= 6 && ready(x.a, x.ms) === 36 && x.a.rounds().filter(Boolean).length === 6,
      ask: { q: '36 small files, six connections, 100 ms for there and back. When is the page complete?', options: [{ t: 'After about 100 ms', no: 'Each connection asks for one file at a time.' }, { t: 'After about 650 ms' }, { t: 'After more than three seconds', no: 'That is what a single connection needs.' }], right: () => near([100, 650, 3700], h1().end) } }),
    step('An empty line', (x) => `In this time, the line had room for ${room(x.a)} packets. It carried ${x.a.packets.length}. The rest of the time it waited for questions.`, { secs: 2.2, is: (x) => room(x.a) === 327 && x.a.packets.length === 108 }),
  ] },
  { name: 'Everything at once', hook: 'What if the browser did not have to wait before it asks again?', start: () => on(h1(), h2()), live: flow, steps: [
    step('36 questions', 'Below, HTTP/2 uses one connection, and all 36 questions leave at the same moment.', { do: [[.4, go(50)]], is: (x) => x.b.asks.length === 36 && x.b.asks.every((q) => q.at === 0) && x.b.c.length === 1 }),
    step('Cut and mixed', 'The server cuts every file into frames and mixes them. A number on each frame says which file it belongs to.', { do: [[.2, go(130)]], is: (x) => new Set(x.b.packets.slice(0, 10).map((q) => q.file)).size === 10 }),
    step('A slow start', 'TCP begins with ten packets and doubles them with every round trip: 10, 20, 40.', { do: [[.2, go(330)]], is: (x) => x.b.rounds().slice(0, 3).join() === '10,20,40' }),
    step('Complete', (x) => `**${ms(x.b.end)}**. The page is complete ${ms(x.a.end - x.b.end)} earlier, over one connection instead of six.`, { key: 1, do: [[.2, go(500)]], is: (x) => x.b.end < x.a.end && ready(x.b, x.ms) === 36 && ready(x.a, x.ms) < 36,
      ask: { q: 'With HTTP/1.1, this page takes 654 ms. How long does it take with HTTP/2?', options: [{ t: 'About 100 ms', no: 'TCP starts with ten packets, not with all 108.' }, { t: 'About 470 ms' }, { t: 'About 650 ms as well', no: 'It saves the waiting between the questions.' }], right: () => near([100, 470, 650], h2().end) } }),
  ] },
  { name: 'One packet gets lost', hook: 'Now all 36 files share one connection. What does a single lost packet do?', start: () => on(h1({ lose: [HIT.a] }), h2({ lose: [HIT.b] }), { ms: 120, to: 120, rate: 70 }), live: flow, steps: [
    step('It vanishes', 'Now each side loses one packet of one picture. Nobody knows about it yet.', { bad: 1, do: [[.3, go(212)]], is: (x) => [x.a, x.b].every((l) => l.packets.filter((q) => q.lost).length === 1 && l.packets.every((q) => !q.again || q.at > 212)) }),
    step('Behind the gap', (x) => `${x.b.late().others} of them have to wait. Their packets are here, but TCP hands over nothing behind a gap.`, { key: 1, bad: 1, do: [[.2, go(345)]], is: (x) => x.b.late().others === 33 && x.b.held(x.ms).length > 30 && x.a.late().others === 0,
      ask: { q: 'HTTP/2 has lost one packet of one picture. What happens to the other 35?', options: [{ t: 'They go on', no: 'HTTP/2 tells the files apart, but TCP below it does not.' }, { t: 'About half of them wait', no: 'Nearly all have a packet behind the gap.' }, { t: 'Almost all of them wait' }], right: () => { const n = h2({ lose: [HIT.b] }).late().others; return n === 0 ? 0 : n < 24 ? 1 : 2; } } }),
    step('In one go', (x) => { const q = x.b.packets.find((q) => q.again), l = x.b.packets.find((q) => q.lost); return `${ms(q.till - l.till)} late, the packet comes again, and everything behind it is handed over in one go.`; }, { do: [[.3, go(400)]], is: (x) => { const q = x.b.packets.find((q) => q.again), l = x.b.packets.find((q) => q.lost); return q.till - l.till === 128 && x.b.packets.filter((r) => r.use === q.till).length > 30; } }),
    step('Half the speed', (x) => { const c = x.b.cuts[0]; return `TCP takes a loss for a jam and makes its window smaller, here from ${Math.floor(c.from)} packets to ${Math.floor(c.to)}. Above, only one of six does that.`; }, { bad: 1, do: [[.2, go(560)]], is: (x) => x.b.cuts.length === 1 && x.b.cuts[0].to === x.b.cuts[0].from / 2 && new Set(x.a.cuts.map((c) => c.c)).size === 1 }),
    step('What it cost', (x) => `One lost packet cost HTTP/2 ${ms(x.b.end - h2().end)}, and the six connections ${ms(x.a.end - h1().end)}. HTTP/2 is still ahead.`, { key: 1, do: [[.2, go(760)]], is: (x) => x.b.end - h2().end > x.a.end - h1().end && x.b.end < x.a.end }),
  ] },
  { name: 'Where six win again', hook: 'On a bad line, many packets get lost. Which of the two would you take then?', start: () => ({ curve: { pts: [], want: 0, now: null, n: 0, page: PAGE, solo: 1 }, ms: 0, to: 0, a: null, b: null }), live: flow, steps: [
    step('Many page loads', 'Now chance loses packets. Every point is the mean of 40 page loads, and with little loss, HTTP/2 is ahead.', { do: [[.2, drawn(3)]], until: full, is: (x) => x.curve.pts.length === 3 && x.curve.pts.every((q) => q.b < q.a) }),
    step('A bad line', (x) => { const q = at(x, 5) || { a: mean(1, 5), b: mean(2, 5) }; return `The six connections: **${ms(q.a)}** against ${ms(q.b)}. A loss slows one of the six, but all of HTTP/2.`; }, { key: 1, do: [[.2, drawn(6)]], until: full, is: (x) => at(x, 5).a < at(x, 5).b,
      ask: { q: 'Now 5 of 100 packets get lost. Which page is complete first, on average?', options: [{ t: 'HTTP/2, one connection', no: 'Every loss stops and slows the whole page.' }, { t: 'HTTP/1.1, six connections' }], right: () => +(mean(1, 5) < mean(2, 5)) } }),
    step('The crossing', (x) => `The curves cross at about ${(crossing(x.curve.pts) ?? crossing(LOSSES.map((loss) => ({ loss, a: mean(1, loss), b: mean(2, loss) })))).toFixed(1)}% loss. With larger files, the six win earlier.`, { do: [[.2, drawn(8)]], until: full, is: (x) => { const c = crossing(x.curve.pts); return c > 3 && c < 4 && mean(1, 2, { size: 4 }) < mean(2, 2, { size: 4 }); } }),
    step('What HTTP/3 changes', 'HTTP/3 has an order for each file. The page is complete at the same moment, but 33 pictures do not have to wait.', { key: 1, do: [[0, (x) => { Object.assign(x, on(h2({ lose: [HIT.b] }), h3({ lose: [HIT.b] }), { ms: 120, to: 120, rate: 90, curve: null })); }], [.5, go(660)]], is: (x) => x.a.end === x.b.end && x.a.late().others === 33 && x.b.late().others === 0 }),
  ] },
];
export const story = proves(CHAPTERS);

/* ---------- the pictures on the page: sky, hill, sun ---------- */
const LAND = [[[70, 132, 190], [30, 66, 94], [246, 208, 138]], [[74, 160, 150], [28, 78, 74], [244, 228, 178]], [[138, 122, 198], [62, 52, 104], [244, 190, 170]], [[196, 140, 112], [98, 62, 50], [250, 220, 150]], [[104, 140, 172], [46, 68, 92], [238, 240, 243]], [[146, 164, 104], [68, 86, 48], [246, 232, 170]]], land = (f) => LAND[(f * 5 + Math.floor(f / 6)) % 6];
function tile(g, X, Y, W, H, f, l, now) {
  const [sky, hill, sun] = land(f), list = l.pieces(f), n = l.o.size, done = l.done[f] <= now, u = done ? clamp((now - l.done[f]) / (l.o.rtt * .3)) : 0, r = Math.min(3, H * .15); let held = 0; g.fillStyle = 'rgba(125,137,148,.14)'; g.beginPath(); g.roundRect(X, Y, W, H, r); g.fill();
  for (let i = 0; i < n; i++) { const q = list[i]; if (!q || q.till > now) continue; const may = q.use <= now; if (!may) held = 1; g.save(); g.beginPath(); g.rect(X, Y + H * i / n, W, H / n + .4); g.clip(); g.globalAlpha = may ? 1 : .22; g.fillStyle = css(sky); g.beginPath(); g.roundRect(X, Y, W, H, r); g.fill(); g.fillStyle = css(sun); g.beginPath(); g.arc(X + W * (.25 + f % 5 * .12), Y + H * .32, Math.min(W, H) * .15, 0, 7); g.fill(); g.fillStyle = css(hill); g.beginPath(); g.moveTo(X, Y + H); g.lineTo(X, Y + H * .78); g.lineTo(X + W * (.3 + f % 3 * .1), Y + H * .46); g.lineTo(X + W * .62, Y + H * .74); g.lineTo(X + W * .8, Y + H * .58); g.lineTo(X + W, Y + H * .8); g.lineTo(X + W, Y + H); g.fill(); g.restore(); }
  if (held) { g.strokeStyle = css(CORAL); g.lineWidth = 1.5; g.beginPath(); g.roundRect(X + .5, Y + .5, W - 1, H - 1, r); g.stroke(); } else if (done && u < 1) { g.strokeStyle = css(PAPER, 1 - u); g.lineWidth = 2; g.beginPath(); g.roundRect(X - u * 2, Y - u * 2, W + u * 4, H + u * 4, r + 1); g.stroke(); }
}

export default {
  id: 'http2-multiplexing', rule: 'One connection for all files saves the waiting, and lets them share every loss.', made: 'A simulation of TCP, 8 to 14 times slower than life. Every picture is three packets',
  create({ ring, mini }) {
    const st = createStory(CHAPTERS, { ring }); let v = {}, idle = 0, lose = { a: [], b: [] }, seed = 0, spot = [];
    const page = () => ({ files: 36, size: v.size, rtt: v.rtt }), build = () => { const o = { ...page(), loss: v.loss / 100, seed: seedOf(seed) }; return { a: new Load({ ...o, http: 1, conns: v.conns, lose: lose.a }), b: new Load({ ...o, http: v.http, lose: lose.b }) }; };
    const fresh = () => { const b = build(); return { ...b, ms: 0, to: 0, rate: Math.max(60, Math.max(b.a.end, b.b.end) / 7), live: 1, ma: new Mean({ ...page(), http: 1, conns: v.conns, loss: v.loss / 100 }, RUNS), mb: new Mean({ ...page(), http: 2, loss: v.loss / 100 }, RUNS), side: { pts: [], want: LOSSES.length, now: null, page: { ...page(), conns: v.conns } } }; };
    const loop = (x, dt) => { x.to = Math.max(x.a.end, x.b.end) + 20; flow(x, dt); if (x.ma.step()) if (x.mb.step() && x.side.pts.length < x.side.want) chart({ curve: x.side, ring() {} }, dt); if (there(x) && (idle += dt) > 1.6) { idle = 0; seed++; lose = { a: [], b: [] }; const b = build(); Object.assign(x, b, { ms: 0, to: 0, rate: Math.max(60, Math.max(b.a.end, b.b.end) / 7) }); } }, begin = () => { idle = 0; seed = 0; lose = { a: [], b: [] }; st.open(fresh(), loop); }, hit = () => { begin(); lose = { a: [HIT.a], b: [HIT.b] }; Object.assign(st.x, build()); };
    if (mini) { let n = 0; const round = (x, dt) => { x.to = 690; x.rate = 150; flow(x, dt); if (there(x) && (n += dt) > .8) { n = 0; st.open(on(h1(), h2()), round); } }; st.open(on(h1(), h2()), round); }
    const both = (q) => { const o = { files: 36, size: q.size, rtt: q.rtt, loss: q.loss / 100 }; return { a: Mean.of({ ...o, http: 1 }, RUNS), b: Mean.of({ ...o, http: 2 }, RUNS) }; };
    /* one load of the forty whose result is close to the mean: this one is shown */
    const typical = (q) => { const m = both(q), o = { files: 36, size: q.size, rtt: q.rtt, loss: q.loss / 100 }; let best = null; for (let k = 0; k < (q.loss ? RUNS : 1); k++) { const a = new Load({ ...o, http: 1, seed: seedOf(k) }), b = new Load({ ...o, http: 2, seed: seedOf(k) }), off = Math.abs(a.end - m.a) + Math.abs(b.end - m.b) + (Math.sign(a.end - b.end) === Math.sign(m.a - m.b) ? 0 : 1e6); if (!best || off < best.off) best = { a, b, off }; } return best; };
    const scene = {
      chapters: st.chapters, follow: st.follow, tick: st.tick, get rest() { return st.rest; }, close: 'One connection saves the waiting between the questions. The price: the files on it share their bad luck.',
      facts() {
        const x = st.x; if (x.curve) { const q = x.curve.pts.at(-1); return [['HTTP/1.1, mean', q ? ms(q.a) : 'counting'], [q ? `HTTP/2, ${q.loss}% loss` : 'HTTP/2', q ? ms(q.b) : 'counting']]; }
        const n = (l) => (x.ms >= l.end ? ms(l.end) : `${ready(l, x.ms)} of ${l.o.files}`); return x.b ? [[NAME[x.a.o.http], n(x.a)], [NAME[x.b.o.http], n(x.b)]] : [['Files', `${ready(x.a, x.ms)} of 36`], ['Time', ms(Math.min(x.ms, x.a.end))]];
      },

      /* ---------- break it ---------- */
      lead: 'Make the line worse, until the six connections above are faster than the one below.',
      knobs: [
        { kind: 'dial', id: 'loss', name: 'Loss', value: 0, list: [0, .5, 1, 2, 3, 4, 5, 6, 8], show: (n) => `${n}%` }, { kind: 'dial', id: 'rtt', name: 'Round trip', value: 100, list: [20, 50, 100, 200], show: (n) => `${n} ms` }, { kind: 'dial', id: 'size', name: 'Packets a file', value: 3, min: 1, max: 6, step: 1 },
        { kind: 'pick', id: 'http', name: 'The one connection speaks', value: 2, options: [[2, 'HTTP/2'], [3, 'HTTP/3']] }, { kind: 'pick', id: 'conns', name: 'HTTP/1.1 opens', value: 6, options: [[1, 'one connection'], [2, 'two'], [6, 'six']] }, { kind: 'do', id: 'lose', name: 'Lose the next packet', what: 'one on each side' },
      ],
      free(q) { v = { ...q }; begin(); }, set(q) { v = { ...q }; begin(); },
      press(id) {
        const x = st.x; if (id === 'a' || id === 'b') { const l = x[id], w = id === 'a' ? `${l.c.length} ${l.c.length > 1 ? 'connections, each with a window of its own' : 'connection'}` : `One connection. ${l.window(0, x.ms)} packets may be on the way at a time`; return { name: NAME[l.o.http], what: `${w}. ${ready(l, x.ms)} of 36 pictures are complete.`, acts: [['Lose the next packet', () => scene.press('lose')]] }; }
        const next = ['a', 'b'].map((k) => nextOf(x[k], x.ms)); if (next.every((n) => n === null)) { hit(); return undefined; } lose = { a: next[0] === null ? lose.a : [...lose.a, next[0]], b: next[1] === null ? lose.b : [...lose.b, next[1]] }; Object.assign(x, build()); idle = 0; return undefined;
      },
      tell() {
        const x = st.x, a = x.ma, b = x.mb, hand = Math.max(lose.a.length, lose.b.length);
        if (hand) { const o = x.b.late().others, other = v.http === 2 ? 3 : 2; return { text: `You lost ${hand === 1 ? 'one packet' : `${hand} packets`} ${lose.a.length && lose.b.length ? 'on each side' : lose.a.length ? 'above' : 'below'}. This page takes ${ms(x.a.end)} with HTTP/1.1. With ${NAME[v.http]} it takes ${ms(x.b.end)}${v.loss || !lose.b.length ? '' : o ? `, and ${o} other ${o === 1 ? 'picture waits' : 'pictures wait'}` : ', and no other picture waits'}.`, bad: o > 5, acts: [[`The same with ${NAME[other]}`, (d) => { d.put('http', other); hit(); }]] }; }
        if (b.k < b.n) return { text: `Playing 40 page loads for each side, with ${v.loss}% loss. ${a.k + b.k} of 80 are done.` }; const cut = b.value > a.value * 1.005, same = Math.abs(a.value - b.value) <= a.value * .005, who = v.conns === 1 ? 'one connection' : v.conns === 2 ? 'two connections' : 'six connections', cross = x.side.pts.length === LOSSES.length ? crossing(x.side.pts) : null;
        const text = `${v.loss ? `Mean of 40 loads with ${v.loss}% loss: ` : 'Without loss, a page takes '}${ms(a.value)} with HTTP/1.1 over ${who}, ${ms(b.value)} with ${NAME[v.http]}.${same ? ' No difference.' : cut ? ` HTTP/1.1 ${v.conns > 1 ? 'wins' : 'is ahead'}.` : ''}`;
        if (v.http === 3 && v.loss) return { text: `${text} But no picture waits for the packet of another.`, bad: cut, acts: [['Compare with HTTP/2', (d) => d.put('http', 2)]] };
        return { text, bad: cut, acts: cut ? [['See what HTTP/3 does', (d) => d.put('http', 3)]] : v.loss < 5 ? [[cross && v.http === 2 && v.loss < cross ? `Where they cross: ${cross.toFixed(1)}%` : 'Make the line worse', (d) => d.put('loss', cross && v.http === 2 ? LOSSES.find((q) => q > cross) : 5)]] : [] };
      },
      meters() { const x = st.x, a = x.ma.value, b = x.mb.value, cut = x.mb.k === x.mb.n && b > a * 1.005; return [['HTTP/1.1, mean', a ? ms(a) : 'counting'], [`${NAME[v.http]}, mean`, b ? ms(b) : 'counting', cut]]; },
      spots: () => spot,

      /* ---------- mission ---------- */
      mission: {
        name: 'Always the one connection', say: 'Your page has 36 files. Today they come over six connections with HTTP/1.1.', tempt: 'HTTP/2 asks for everything at once and needs a single connection. So it is faster on every line, and we can switch HTTP/1.1 off today.', goal: 'Find a line on which the six connections bring the page faster, on average over 40 page loads.',
        knobs: [{ kind: 'dial', id: 'loss', name: 'Packets that get lost', value: 0, list: [0, 1, 2, 3, 4, 5, 6, 8], show: (n) => `${n}%` }, { kind: 'dial', id: 'rtt', name: 'Round trip', value: 100, list: [20, 50, 100, 200], show: (n) => `${n} ms` }, { kind: 'dial', id: 'size', name: 'Packets for each file', value: 3, min: 1, max: 8, step: 1 }],
        check(q) { const { a, b } = both(q), t = `${ms(b)} with HTTP/2 and ${ms(a)} with six connections`; if (b > a * 1.005) return { ok: 'broken', said: `On average ${t}. ${q.loss ? 'Every loss stops the one connection and cuts its speed.' : 'Six connections start with 60 packets on the way, the one with ten.'}` }; return { ok: 'same', said: `On average ${t}. ${b < a * .995 ? 'HTTP/2 is ahead.' : 'There is no difference.'}` }; },
        watch: (q) => (q.loss ? `Round trip ${q.rtt} ms, ${q.loss}% loss. One of the 40 loads, close to the average.` : `Round trip ${q.rtt} ms, and nothing gets lost. So every load takes the same time.`), hint: 'What do six connections have six of, when a packet gets lost?', why: 'One connection means one window and one order. A loss cuts the whole speed and stops every file behind the gap. With six connections, five go on. So measure on the lines of your visitors, and look at HTTP/3, which keeps the order for each file.', breaks: { loss: 6 },
      },
      stand(q) { const { a, b } = typical(q); st.open(on(a, b), () => {}); },
      trial(q, instant) { const { a, b } = typical(q), end = Math.max(a.end, b.end) + 20; st.play(on(a, b, { to: end, rate: Math.max(60, end / 6.5) }), { live: flow, secs: 1, until: there }, instant); },
      draw,
    };

    /* ---------- the picture ---------- */
    function draw(p) {
      const x = st.x; if (!x) return; const { w, h, slim: S } = p; spot = []; if (p.mini) { row(p, 'a', x.a, x.ms, 3, h * .56); row(p, 'b', x.b, x.ms, h * .6, h * .37); return; } if (x.curve) { curves(p, x); return; }
      if (!x.b) { row(p, 'a', x.a, x.ms, S ? h * .1 : h * .06, S ? h * .8 : h * .86); return; } if (x.side && !S) { const H = Math.min(154, h * .345); row(p, 'a', x.a, x.ms, 0, H); row(p, 'b', x.b, x.ms, H, H); side(p, x, H * 2 + 4, h - H * 2 - 8); return; }
      row(p, 'a', x.a, x.ms, 0, h / 2 - 2); row(p, 'b', x.b, x.ms, h / 2, h / 2 - 2);
    }
    /* one way for the page: the server, its pipes, the room in front of the door, the browser */
    function row(p, k, l, now, Y0, H) {
      const { w, slim: S, mini: M } = p, s = small(p), many = l.c.length, wall = l.o.http !== 3, L = M ? 27 : S ? 8 : 128, W = M ? 48 : S ? 112 : Math.min(236, w * .265), px = w - W - (M ? 4 : S ? 5 : 14), rm = M ? 17 : S ? 25 : 66, R = px - rm - (M ? 2 : S ? 4 : 10), top = Y0 + (M ? 2 : S ? 22 : 10), low = Y0 + H - (M ? 2 : S ? 3 : 8), mid = (top + low) / 2, half = l.o.rtt / 2;
      const lh = many === 1 ? Math.min(M ? 17 : S ? 34 : 58, low - top) : (low - top) / many, y = (c) => (many === 1 ? mid : top + lh * (c + .5)), th = Math.max(4, Math.min(lh - (M ? 1.4 : S ? 3 : 6), many === 1 ? 99 : 22)), X = (u) => lerp(L, R, u), bw = clamp((R - L) / half * l.o.gap * .82, M ? 3 : 4, M ? 5 : 17), busy = now < l.end;
      if (!M) { p.word(k + 'n', S ? 6 : 16, Y0 + (S ? 15 : 28), NAME[l.o.http], { size: S ? 14 : 18, weight: 750, color: PAPER }); const info = many > 1 ? `${many === 6 ? 'six' : 'two'} connections` : S ? 'one connection' : 'one connection'; p.word(k + 'i', S ? 76 : 16, Y0 + (S ? 15 : 48), info, { size: s, color: SUB, weight: 500 }); if (!S) { unit(p, k + 's', 'app', 58, Math.min(low - 22, mid + 34), { z: H < 170 ? .62 : .9, act: busy ? .8 : .2 }); if (many === 1 && H > 170) p.word(k + 'w', 16, low - 2, `window: ${l.window(0, now)}`, { size: s, color: SUB, weight: 500 }); } } else unit(p, k + 's', 'app', 13, mid + 5, { z: .42, act: .7 });
      p.raw((g) => {
        for (let c = 0; c < many; c++) { const yy = y(c); g.fillStyle = 'rgba(28,42,57,.78)'; g.strokeStyle = 'rgba(112,134,158,.42)'; g.lineWidth = 1; g.beginPath(); g.roundRect(L, yy - th / 2, R - L, th, Math.min(8, th / 2)); g.fill(); g.stroke(); }
        /* the questions go to the server, yellow */
        for (const c of l.c) { const list = l.asks.filter((q) => q.c === c.id && q.at <= now && now < q.till); list.forEach((q, i) => { const u = (now - q.at) / half, cloud = list.length > 1, cols = 9, dx = cloud ? (i % cols - 4) * (M ? 2.6 : S ? 6 : 11) : 0, dy = cloud ? (Math.floor(i / cols) - 1.5) * th * .21 : 0, xx = clamp(lerp(R, L, u) + dx, L + 3, R - 3); g.fillStyle = 'rgba(5,10,16,.85)'; g.beginPath(); g.arc(xx, y(c.id) + dy, (M ? 1.6 : S ? 2.6 : 4) + 1.2, 0, 7); g.fill(); g.fillStyle = css(YELLOW); g.beginPath(); g.arc(xx, y(c.id) + dy, M ? 1.6 : S ? 2.6 : 4, 0, 7); g.fill(); }); }
        /* the packets come back, each in the colour of its picture */
        for (const q of l.packets) { if (q.at > now) continue; const u = (now - q.at) / half, hh = th * .66; if (q.lost) { if (u < .5) block(g, X(u), y(q.c), bw, hh, land(q.file)[0], q.again); else if (u < 2.2) { const z = Math.min(M ? 3 : 7, hh * .5), a = clamp((2.2 - u) * 2); for (const [c, d] of [['rgba(5,10,16,.9)', 5.4], [css(CORAL), 2.6]]) { g.globalAlpha = a; g.strokeStyle = c; g.lineWidth = M ? d * .6 : d; g.lineCap = 'round'; g.beginPath(); g.moveTo(X(.5) - z, y(q.c) - z); g.lineTo(X(.5) + z, y(q.c) + z); g.moveTo(X(.5) + z, y(q.c) - z); g.lineTo(X(.5) - z, y(q.c) + z); g.stroke(); } g.globalAlpha = 1; } continue; } if (u < 1) block(g, X(u), y(q.c), bw, hh, land(q.file)[0], q.again); }
        /* the door: what has come too early lies in front of it */
        const dx = R + rm + (M ? 0 : S ? 1 : 4); if (wall) { g.fillStyle = 'rgba(112,134,158,.5)'; g.fillRect(dx, top, M ? 1.4 : 2.4, low - top); }
      });
      const held = l.held(now); if (held.length) { const cell = M ? 4.4 : S ? 7.4 : 12, cols = Math.max(1, Math.floor(rm / cell)), rows = Math.ceil(held.length / cols), y0 = many === 1 ? clamp(mid - rows * cell / 2, top, low) : null, seen = {}; p.raw((g) => { held.forEach((q, i) => { const c = many === 1 ? i : (seen[q.c] = (seen[q.c] ?? -1) + 1), xx = R + rm - (c % cols + 1) * cell + 1, yy = many === 1 ? y0 + Math.floor(c / cols) * cell : y(q.c) - cell / 2, u = ease(clamp((now - q.till) / (l.o.rtt * .08))); if (yy + cell > low + 4) return; g.fillStyle = css(land(q.file)[0], .85); g.beginPath(); g.roundRect(lerp(R, xx, u), yy + 1, cell - 2, cell - 2, 1.6); g.fill(); g.strokeStyle = css(CORAL); g.lineWidth = M ? .8 : 1.2; g.stroke(); }); }); if (!M && many === 1 && held.length > 2) badge(p, S ? `${held.length} wait` : `${held.length} packets wait`, S ? R - 36 : R + rm / 2 - 34, S ? mid + lh / 2 + 13 : Math.max(top + 12, y0 - 14), { back: CORAL }); }

      /* the browser with its page */
      const done = now >= l.end, bar = M ? 5 : S ? 17 : 24, py = Y0 + (M ? 1 : S ? 3 : 7), ph = H - (M ? 2 : S ? 6 : 14); p.plate(k + 'p', px, py, W, ph, { fill: [18, 29, 41], see: .97, r: M ? 4 : S ? 7 : 11, warm: done && !M ? .9 : 0, bad: held.length > 4 && !M ? .8 : 0 });
      p.raw((g) => { g.fillStyle = 'rgba(125,137,148,.2)'; g.beginPath(); g.roundRect(px + 1.4, py + 1.4, W - 2.8, bar, M ? 3 : S ? 6 : 9); g.fill(); g.fillStyle = 'rgba(159,176,193,.6)'; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(px + (M ? 5 : S ? 10 : 15) + i * (M ? 4 : S ? 7 : 10), py + bar / 2 + 1, M ? 1 : S ? 2 : 3, 0, 7); g.fill(); } const cols = 6, rows = 6, m = M ? 3 : S ? 5 : 9, gp = M ? 1.2 : S ? 2.4 : 4.5, tw = (W - m * 2 - gp * (cols - 1)) / cols, tt = (ph - bar - m * 1.6 - gp * (rows - 1)) / rows; for (let f = 0; f < l.o.files; f++) tile(g, px + m + f % cols * (tw + gp), py + bar + m * .8 + Math.floor(f / cols) * (tt + gp), tw, tt, f, l, now); });
      if (!M) { p.word(k + 't', px + W - (S ? 6 : 12), py + bar / 2 + s * .4, done ? ms(l.end) : `${ready(l, now)} of ${l.o.files}`, { size: s, weight: done ? 750 : 600, color: done ? YELLOW : PAPER, align: 'right' }); spot.push({ id: k, label: NAME[l.o.http], x: px, y: py, w: W, h: ph }); }
    }
    function block(g, X, Y, W, H, c, again) { g.fillStyle = 'rgba(5,10,16,.7)'; g.beginPath(); g.roundRect(X - W / 2 - 1, Y - H / 2 - 1, W + 2, H + 2, 3); g.fill(); g.fillStyle = css(blend(c, PAPER, .12)); g.beginPath(); g.roundRect(X - W / 2, Y - H / 2, W, H, 2.4); g.fill(); if (again) { g.strokeStyle = css(YELLOW); g.lineWidth = 2; g.stroke(); } }

    const lines = (c) => ['a', 'b'].map((k, i) => { const pts = c.pts.map((q) => [q.loss, q[k]]); if (c.now && c.now[k].k > 0 && c.pts.length) pts.push([c.now.loss, c.now[k].value]); return { pts, color: i ? BLUE : [214, 176, 118] }; });
    /* chapter four: the two curves, and single loads next to them */
    function curves(p, x) {
      const { w, h, slim: S } = p, c = x.curve, cw = S ? w - 12 : w * .6, G = plot(p, 'cv', S ? 4 : 14, S ? 2 : 12, cw, h - (S ? 6 : 24), { xs: [0, 8], ys: [300, 1900], curves: lines(c), names: ['packets lost', S ? 'page complete after' : 'the page is complete after'], tx: [[0, '0%'], [2, '2%'], [4, '4%'], [6, '6%'], [8, '8%']], ty: S ? [[500, '0.5 s'], [1000, '1 s'], [1500, '1.5 s']] : [[500, '500 ms'], [1000, '1,000 ms'], [1500, '1,500 ms']] }), cross = crossing(c.pts);
      p.raw((g) => { for (const l of lines(c)) for (const [i, q] of l.pts.entries()) { const live = i >= c.pts.length; g.fillStyle = 'rgba(5,10,16,.9)'; g.beginPath(); g.arc(G.x(q[0]), G.y(q[1]), S ? 5 : 7, 0, 7); g.fill(); g.fillStyle = css(live ? YELLOW : l.color); g.beginPath(); g.arc(G.x(q[0]), G.y(q[1]), S ? 3.4 : 5, 0, 7); g.fill(); } if (c.now && !c.pts.length) for (const k of ['a', 'b']) if (c.now[k].k) { g.fillStyle = css(YELLOW); g.beginPath(); g.arc(G.x(c.now.loss) + 3, G.y(c.now[k].value), S ? 3.4 : 5, 0, 7); g.fill(); } });
      const last = c.pts.at(-1); if (last && last.loss) [['a', 'HTTP/1.1', [214, 176, 118]], ['b', 'HTTP/2', BLUE]].forEach(([k, n, col], i) => { const up = last[k] > last[i ? 'a' : 'b'], right = last.loss > 4; p.word('ln' + k, G.x(last.loss) + (right ? -10 : 12), G.y(last[k]) + (up ? (right ? -10 : -6) : right ? 26 : 20), n, { size: S ? 14 : 16, weight: 700, color: col, align: right ? 'right' : 'left' }); });
      if (cross) p.tag('cr', G.x(cross), G.y(lerpAt(c.pts, cross)) - (S ? 5 : 8), `${cross.toFixed(1)}%`, { tint: YELLOW, up: 1 });
      if (!S && x.a) { const X0 = w * .6 + 34, W = w - X0 - 16, H = (h - 40) / 2; [['a', x.a], ['b', x.b]].forEach(([k, l], i) => { const Y0 = 14 + i * (H + 10), bar = 25; p.plate('mp' + k, X0, Y0, W, H, { fill: [18, 29, 41], see: .97, r: 11, warm: x.ms >= l.end ? .8 : 0 }); p.word('mn' + k, X0 + 12, Y0 + 19, NAME[l.o.http], { size: 15, weight: 700, color: i ? BLUE : [214, 176, 118] }); p.word('mt' + k, X0 + W - 12, Y0 + 19, ms(Math.min(x.ms, l.end)), { size: 15, weight: 650, align: 'right', color: x.ms >= l.end ? YELLOW : PAPER }); p.raw((g) => { const cols = 9, rows = 4, gp = 5, m = 12, tw = (W - m * 2 - gp * 8) / 9, tt = (H - bar - m * 1.7 - gp * 3) / 4; for (let f = 0; f < 36; f++) tile(g, X0 + m + f % cols * (tw + gp), Y0 + bar + m * .7 + Math.floor(f / cols) * (tt + gp), tw, tt, f, l, x.ms); }); }); }
    }
    const lerpAt = (pts, v2) => { for (let i = 1; i < pts.length; i++) if (pts[i].loss >= v2) { const a = pts[i - 1], b = pts[i], u = (v2 - a.loss) / (b.loss - a.loss); return lerp(a.a, b.a, u); } return pts.at(-1).a; };
    /* Break it: the same curves, small, with the value of the slider */
    function side(p, x, Y0, H) {
      const { w } = p, c = x.side, top = Math.max(600, ...c.pts.map((q) => Math.max(q.a, q.b)), ...(c.now ? [c.now.a.value || 0, c.now.b.value || 0] : [])) * 1.32, mid = [100, 200, 250, 500, 1000, 2000, 5000].find((t) => top / t < 3.6) || 10000, G = plot(p, 'sd', 14, Y0, w - 28, H, { xs: [0, 8], ys: [0, top], curves: lines(c), names: ['packets lost', ''], tx: [[0, '0%'], [2, '2%'], [4, '4%'], [6, '6%'], [8, '8%']], ty: [mid, mid * 2, mid * 3].filter((t) => t < top).map((t) => [t, ms(t)]), lines: [{ x: v.loss, color: YELLOW }] }), last = c.pts.at(-1);
      if (last && last.loss >= 2) [['a', 'HTTP/1.1', [214, 176, 118]], ['b', NAME[v.http], BLUE]].forEach(([k, n, col]) => { const up = last[k] >= last[k === 'a' ? 'b' : 'a']; p.word('sn' + k, G.x(last.loss) - 12, G.y(last[k]) + (up ? -7 : 21), n, { size: 15, weight: 700, color: col, align: 'right' }); });
    }
    return scene;
  },
};
