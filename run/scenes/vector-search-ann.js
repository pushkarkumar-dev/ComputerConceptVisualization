/* Vector search under a night sky: 5,000 points on a map, so that everybody sees what "close" means. Every light is a comparison that a search in
   run/sims/hnsw.js really makes. The map can be seen from above, close up, through a lens, and tilted, with the floors of the graph above it.
   For points with 128 numbers there is no map. There the picture shows the only thing that counts: how far away each one is. */
import { clamp, lerp, ease, count, dice, glow, css, PAPER, SUB, YELLOW, BLUE, TEAL, CORAL, GREY } from '../pen.js';
import { small, plot } from '../kit.js';
import { SPOTS, sky, cloud, growing, exact, hits, Graph, Cells, Squeeze, fields, bytes, scan, ask as questions } from '../sims/hnsw.js';

const N = 5000, K = 10, HERE = [1.632, .256], CORNER = [.08, .93], CELLS = 64, LISTS = [10, 20, 40, 80, 160, 320], OPENS = [1, 2, 3, 4, 6, 10], DIM = 128, MANY = 1000, ASKED = 60, BIG = 768, TWICE = 30;
const NAMES = [['cats', .42, .15], ['birds', .92, .095], ['planes', 1.5, .1], ['dogs', .3, .585], ['horses', .86, .55], ['cars', 1.36, .55], ['bikes', 1.76, .51]];

/* ---------- the data. Nothing is built before somebody needs it, and the graphs grow in small pieces while the first chapter runs ---------- */
const once = (f) => { let v, there = false; return () => { if (!there) { v = f(); there = true; } return v; }; }, keep = (f) => { const m = new Map(); return (...a) => { const k = a.join(); if (!m.has(k)) m.set(k, f(...a)); return m.get(k); }; }, grown = (g) => { g.grow(); return g; };
const map = once(() => sky(N)), young = once(() => new Graph(map().pts, { m: 16, seed: 13, wait: true })), graph = () => grown(young()), cells = once(() => new Cells(map().pts, CELLS, { keep: true })), short = once(() => new Squeeze(map().pts)), QS = once(() => questions(200));
const world = (hidden) => once(() => { const all = cloud(MANY + ASKED, DIM, { hidden }), pts = all.slice(0, MANY * DIM); return { pts, qs: Array.from({ length: ASKED }, (_, i) => all.slice((MANY + i) * DIM, (MANY + i + 1) * DIM)), young: new Graph(pts, { dim: DIM, m: 16, wait: true }), cells: once(() => new Cells(pts, 32, { dim: DIM })) }; }), WORLD = { chance: world(0), pattern: world(20) };
function later(ms) { const t = performance.now(); for (const g of [young, () => WORLD.chance().young, () => WORLD.pattern().young]) while (!g().grow(6)) if (performance.now() - t > ms) return; }

/* the right ten, on the map and for question number i of the other worlds */
const right = keep((x, y) => exact(map().pts, [x, y], K)), truth = keep((w, i) => exact(WORLD[w]().pts, WORLD[w]().qs[i], K, { dim: DIM })), ids = (l) => l.map((x) => x[1]);
/* one search: { list, looked, steps } or { list, looked, open } */
const far = once(() => exact(map().pts, CORNER, 1)[0][1]), LONG = once(() => graph().search(HERE, K, K, { from: far(), path: true })), TOP = once(() => graph().search(HERE, K, K, { path: true })), CELL = keep((n) => cells().search(HERE, K, n)), CODE = keep((n, again) => short().search(HERE, n, again)), GOOD = once(() => QS().map((q) => hits(right(...q), graph().search(q, K, K).list) === K)), other = keep((w, i, list) => grown(WORLD[w]().young).search(WORLD[w]().qs[i], K, list, { path: true }));
const found = (r, l) => hits(r, l.list || l), pct = (x) => `${Math.round(x * 100)}%`, of10 = (n) => `${n} of 10`;
/* many questions: the share of the right ones, and the comparisons for each question */
const mean = keep((w, how, wide, floors = 1) => {
  const on = w === 'map', qs = on ? QS() : WORLD[w]().qs, start = on ? graph().start : 0; let h = 0, c = 0;
  qs.forEach((q, i) => { const r = on ? right(...q) : truth(w, i), x = how === 'all' ? { list: r, looked: on ? N : MANY } : how === 'cells' ? (on ? cells() : WORLD[w]().cells()).search(q, K, OPENS[wide]) : (on ? graph() : grown(WORLD[w]().young)).search(q, K, LISTS[wide], floors ? {} : { from: on ? start : WORLD[w]().young.start }); h += hits(r, x.list); c += x.looked; });
  return { recall: h / qs.length / K, looked: c / qs.length };
});
const HARD = 1, SOFT = 10, links = once(() => graph().links[0].reduce((s, l) => s + l.length, 0)), size = (f) => graph().links[f].filter(Boolean).length, spread = (f) => { const { pts } = map(); let s = 0, n = 0; graph().links[f].forEach((l, i) => l.forEach((j) => { s += Math.hypot(pts[i * 2] - pts[j * 2], pts[i * 2 + 1] - pts[j * 2 + 1]); n++; })); return s / n; };
const gb = (piece) => 1e8 * bytes(BIG, piece) / 1e9, closest = (l, x) => l.reduce((b, y, i) => (Math.abs(Math.log(y / x)) < Math.abs(Math.log(l[b] / x)) ? i : b), 0), sec = (t) => (t < 10 ? t.toFixed(1) : String(Math.round(t)));
/* distances from question i, as a part of the average distance, if only the first d numbers count */
const rows = keep((w, i) => growing(WORLD[w]().pts, WORLD[w]().qs[i], DIM)), turn = keep((w, i) => { const { pts, qs } = WORLD[w](), q = qs[i]; return Float64Array.from({ length: MANY }, (_, k) => Math.atan2(pts[k * DIM + 1] - q[1], pts[k * DIM] - q[0])); });
function away(w, i, d) { const r = rows(w, i), a = Math.min(DIM, Math.floor(d)), b = Math.min(DIM, a + 1), z = d - Math.floor(d), out = new Float64Array(MANY); let s = 0; for (let k = 0; k < MANY; k++) s += out[k] = Math.sqrt(lerp(r[k * DIM + a - 1], r[k * DIM + b - 1], z)); for (let k = 0; k < MANY; k++) out[k] *= MANY / s; return out; }
const nearest = (w, i, d) => Math.min(...away(w, i, d));
/* the best ten so far, while all points are compared in the order in which they are stored: [how many, ids] */
const looks = once(() => { const { pts } = map(), l = [], out = []; for (let i = 0; i < N; i++) { const d = (pts[i * 2] - HERE[0]) ** 2 + (pts[i * 2 + 1] - HERE[1]) ** 2; if (l.length < K || d < l[K - 1][0]) { l.push([d, i]); l.sort((a, b) => a[0] - b[0]); if (l.length > K) l.pop(); out.push([i + 1, l.map((x) => x[1])]); } } return out; });
const bestAt = (n) => { const l = looks(); let k = -1; while (k + 1 < l.length && l[k + 1][0] <= n) k++; return k < 0 ? [] : l[k][1]; };

/* ---------- the story. see: the picture of a step, secs: how long it takes, is: true when the sentence is true ---------- */
const CHAPTERS = [
  { name: 'Close means alike', hook: '5,000 photos on one map. A new photo comes in. Which ten look most like it?', steps: [
    { t: 'A map of photos', s: 'Every point is a photo. What looks alike lies close together: cats here, planes there.', see: 'born', secs: 4.4, is: () => { const { pts, home } = map(); let same = 0; for (let i = 0; i < 200; i++) same += home[exact(pts, [pts[i * 2], pts[i * 2 + 1]], 2)[1][1]] === home[i]; return same > 180; } },
    { t: 'One question', s: 'A new photo comes in and gets its place too. Which ten photos are closest to it?', see: 'asked', secs: 3.8, is: () => right(...HERE).length === K },
    { t: 'Look at every one', s: 'The sure way: compare it with all 5,000 and keep the ten closest ones. That never misses.', see: 'every', secs: 5.4, is: () => found(right(...HERE), bestAt(N).map((i) => [0, i])) === K },
    { t: 'A million photos', s: () => `**${sec(scan(1e6, BIG))} seconds** on one core of a computer, and it never misses. Up to here, that is often all you need.`, key: 1, see: 'million', secs: 4.6, is: () => scan(1e6, BIG) < .25, ask: { q: `Now a million photos, with ${BIG} numbers for each. How long does one core need to compare them all?`, options: ['About 0.2 seconds', { t: 'About 20 seconds', no: 'It is only 3 GB to read.' }, { t: 'About 20 minutes', no: 'It is only 3 GB to read.' }], right: () => closest([.2, 20, 1200], scan(1e6, BIG)) } },
    { t: 'A hundred million', s: () => `Now it takes ${sec(scan(1e8, BIG))} seconds, for every single question. We need a way to look at fewer.`, bad: 1, see: 'hundred', secs: 8.4, is: () => Math.abs(scan(1e8, BIG) / scan(1e6, BIG) - 100) < 1e-6 },
  ] },
  { name: 'Hop to the answer', hook: 'What if every point knew a few others? Then the points themselves could show the way.', steps: [
    { t: 'Links', s: () => `Every point gets links to a few close ones, in all directions. Here it is about ${Math.round(links() / N)} for each.`, see: 'links', secs: 5, is: () => Math.round(links() / N) === 6 && graph().islands().size.length === 1 },
    { t: 'Hop by hop', s: 'Start anywhere. Compare the linked points with the new photo and hop to the closest one. Again and again.', see: 'walk', secs: 6.6, is: () => LONG().steps.every((s, k, l) => !k || l.slice(0, k).some((o) => graph().links[0][o.at].includes(s.at))) && found(right(...HERE), LONG()) === K },
    { t: 'The ten best so far', s: 'It keeps a list of the ten closest. When all of them have shown their links and nothing closer came, it stops.', see: 'ten', secs: 6.4, is: () => { const w = LONG(), seen = new Set(w.steps.map((s) => s.at)), last = w.list.at(-1)[0], { pts } = map(); return w.list.every(([, i]) => seen.has(i) && graph().links[0][i].every((j) => ids(w.list).includes(j) || (pts[j * 2] - HERE[0]) ** 2 + (pts[j * 2 + 1] - HERE[1]) ** 2 >= last)); } },
    { t: 'Floors', s: () => `One point in 16 also stands on a floor above, and ${size(2)} of those one floor higher. Up there the links are long.`, see: 'floors', secs: 5.6, is: () => Math.abs(size(1) * 16 / N - 1) < .1 && Math.abs(size(2) * 16 / size(1) - 1) < .1 && spread(2) > 3 * spread(1) && spread(1) > 3 * spread(0) },
    { t: 'From the top', s: () => `**${TOP().looked} comparisons.** Long hops first, then down, then small steps: that is **HNSW**. And it finds the right ten.`, key: 1, see: 'top', secs: 9, is: () => found(right(...HERE), TOP()) === K && TOP().looked === 58, ask: { q: 'The same question, but now from the top floor. After how many comparisons does it know the ten closest?', options: ['58', { t: '580', no: 'Ten times too many.' }, { t: '2,500', no: 'It does not look at half of the map.' }], right: () => closest([58, 580, 2500], TOP().looked) } },
  ] },
  { name: 'Nearly right', hook: 'On this map two numbers are enough for a photo. A real one is described by hundreds of them.', steps: [
    { t: 'Recall', s: () => `How many of the right ten does a search find? That is its **recall**. On this map, over 200 questions: ${pct(mean('map', 'graph', 0).recall)}.`, see: 'recall', secs: 5.2, is: () => mean('map', 'graph', 0).recall === 1 },
    { t: 'More numbers', s: () => `Now ${count(MANY)} points of pure chance. With every number more, all of them get about equally far away.`, see: 'numbers', secs: 7.4, is: () => nearest('chance', HARD, 2) < .1 && nearest('chance', HARD, DIM) > .8 },
    { t: 'The same search', s: () => `**About ${Math.round(mean('chance', 'graph', 0).recall * K)}**, over ${ASKED} questions. And it compares ${count(mean('chance', 'graph', 0).looked)} of the ${count(MANY)} points. On the map it was ${TOP().looked} of 5,000.`, key: 1, bad: 1, see: 'same', secs: 6.6, is: () => found(truth('chance', HARD), other('chance', HARD, K)) === 7 && Math.round(mean('chance', 'graph', 0).recall * K) === 7, ask: { q: `Now with ${DIM} numbers for each point. How many of the right ten does the same search find, with the same list of ten?`, options: [{ t: 'All ten', no: 'That was with two numbers.' }, 'About 7', { t: 'None', no: 'It is not that bad.' }], right: () => closest([10, 7, .1], mean('chance', 'graph', 0).recall * K) } },
    { t: 'A longer list', s: () => `A list of ${LISTS[3]} finds ${pct(mean('chance', 'graph', 3).recall)}, but it compares ${count(mean('chance', 'graph', 3).looked)} of the ${count(MANY)}. More work, fewer misses: you choose.`, key: 1, see: 'wider', secs: 7, is: () => LISTS.every((_, i) => !i || (mean('chance', 'graph', i).recall >= mean('chance', 'graph', i - 1).recall && mean('chance', 'graph', i).looked > mean('chance', 'graph', i - 1).looked)) },
    { t: 'Patterns help', s: () => `Real vectors have patterns. Here 20 hidden numbers make all ${DIM}, and the list of ten already finds ${pct(mean('pattern', 'graph', 0).recall)}.`, see: 'pattern', secs: 6, is: () => mean('pattern', 'graph', 0).recall > mean('chance', 'graph', 0).recall + .2 && mean('pattern', 'graph', 0).looked < mean('chance', 'graph', 0).looked },
  ] },
  { name: 'Less memory', hook: 'The graph wants every vector and every link in memory. What if they do not fit?', steps: [
    { t: 'Cells', s: `Another way: ${CELLS} cells. Their middles move until each one stands in the centre of its own points.`, see: 'cells', secs: 5.6, is: () => cells().lists.every((l) => l.length > 0) && cells().lists.reduce((s, l) => s + l.length, 0) === N },
    { t: 'Only one cell', s: () => `**${found(right(...HERE), CELL(1))} of ten.** The others lie right behind the border, in cells that nobody opened.`, key: 1, bad: 1, see: 'one', secs: 4.6, is: () => found(right(...HERE), CELL(1)) === 4 && right(...HERE).filter(([, i]) => cells().of[i] !== CELL(1).open[0]).length === 6, ask: { q: 'The new photo lies close to a border, and only its own cell gets searched. How many of the right ten?', options: [{ t: 'All ten', no: 'Some lie behind the border.' }, '4', { t: 'None', no: 'Some of them are in its own cell.' }], right: () => closest([10, 4, .1], found(right(...HERE), CELL(1))) } },
    { t: 'Open more of them', s: () => `Three cells hold all ten, for ${CELL(3).looked} comparisons. Here too: more work, fewer misses.`, see: 'three', secs: 4.2, is: () => found(right(...HERE), CELL(3)) === K && found(right(...HERE), CELL(2)) < K },
    { t: 'Fewer bytes', s: 'Now 16 values for x and 16 for y. Every point moves to a crossing, and takes 1 byte instead of 8.', see: 'byte', secs: 5.4, is: () => short().x.length * short().y.length === 256 && short().code.BYTES_PER_ELEMENT === 1 && new Set(short().code).size > 200 },
    { t: 'Look twice', s: () => `By these bytes only ${found(right(...HERE), CODE(K, 0))} of the ten are right. So take the best ${TWICE} and compare them again, with the real numbers: all ten.`, key: 1, see: 'again', secs: 6.6, is: () => found(right(...HERE), CODE(K, 0)) === 2 && found(right(...HERE), CODE(K, TWICE)) === K },
    { t: 'The memory', s: () => `**${Math.round(gb(0))} GB**. With one byte for every 8 numbers it is ${gb(8).toFixed(1)} GB, and that fits into a laptop.`, key: 1, see: 'memory', secs: 6.4, is: () => gb(0) === 307.2 && gb(8) === 9.6, ask: { q: `A hundred million photos, ${BIG} numbers for each, 4 bytes for each number. How much memory is that?`, options: [{ t: '3 GB', no: 'That is one million photos.' }, { t: '31 GB', no: 'That is ten million photos.' }, '307 GB'], right: () => closest([3.07, 30.7, 307], gb(0)) } },
  ] },
];
export const story = (c, i) => CHAPTERS[c].steps[i].is();

/* ---------- a search in time ---------- */
/* when does it reach each point, and which point led there? hop: seconds for a hop on each floor, fall: from one floor to the next, skip: so many hops are over already */
function timed(w, { t0 = .5, hop = [.2, .5, .7], fall = .6, skip = 0 } = {}) {
  const start = [], led = [], by = new Map(); let t = t0, f = w.steps[0].f; w.steps.forEach((s, j) => { const h = hop[Math.min(s.f, 2)]; if (s.f !== f) { if (j >= skip) t += fall; f = s.f; by.clear(); } start.push(j < skip ? -9 : t); if (j >= skip) t += h; led.push(by.get(s.at) ?? -1); for (const e of s.now) if (!by.has(e)) by.set(e, s.at); }); return { ...w, start, led, hop, end: t };
}
function now(w, u) { let k = -1; while (k + 1 < w.start.length && u >= w.start[k + 1]) k++; const s = w.steps[Math.max(0, k)]; return { k, s, part: k < 0 ? 0 : clamp((u - w.start[k]) / w.hop[Math.min(s.f, 2)]) }; }
const compared = (w, u) => { const { k, s, part } = now(w, u); return k < 0 ? 0 : Math.round(lerp(k ? w.steps[k - 1].looked : 1, s.looked, clamp((part - .35) / .45))); };

/* ---------- the colours of the sky ---------- */
const TINT = [[132, 186, 180], [172, 162, 214], [136, 168, 208], [150, 190, 146], [204, 162, 190], [188, 182, 168], [146, 186, 200]], SIZE = [.8, 1.12, 1.62], SHINE = [.5, .72, .95], PALE = [222, 232, 242];
const sorted = once(() => { const r = dice(41), b = Array.from({ length: 21 }, () => []); map().home.forEach((h, i) => { const z = r(); b[h * 3 + (z < .6 ? 0 : z < .9 ? 1 : 2)].push(i); }); return b; });
const disc = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
function shine(g, x, y, r, c, a) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = a; g.drawImage(glow(c), x - r, y - r, r * 2, r * 2); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; }
/* found: full and blue. Missed: hollow, coral, with a cross */
function hit(g, x, y, r, a = 1) { shine(g, x, y, r * 3.2, BLUE, .5 * a); g.globalAlpha = a; g.fillStyle = 'rgba(6,11,17,.9)'; disc(g, x, y, r + 1.3); g.fillStyle = css(BLUE); disc(g, x, y, r); g.globalAlpha = 1; }
function miss(g, x, y, r, a = 1) { g.globalAlpha = a; g.fillStyle = 'rgba(6,11,17,.88)'; disc(g, x, y, r + 1.6); g.strokeStyle = css(CORAL); g.lineWidth = Math.max(1.3, r * .34); g.beginPath(); g.arc(x, y, r, 0, 7); const d = r * .5; g.moveTo(x - d, y - d); g.lineTo(x + d, y + d); g.moveTo(x + d, y - d); g.lineTo(x - d, y + d); g.stroke(); g.globalAlpha = 1; }
/* the new photo */
function star(g, x, y, r, t, a = 1) { const z = (t * .6) % 1; shine(g, x, y, r * 4, YELLOW, .5 * a); g.globalAlpha = a * (1 - z) * .8; g.strokeStyle = css(YELLOW); g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, r * (1.6 + 2.4 * z), 0, 7); g.stroke(); g.globalAlpha = a; g.fillStyle = 'rgba(6,11,17,.92)'; disc(g, x, y, r + 2); g.fillStyle = css(YELLOW); disc(g, x, y, r); g.globalAlpha = 1; }

/* the map from straight above. c: { x, y, z } what is in the middle and how close, z 1 shows all of it. On a phone the whole map stands at the top */
function above(p, c = { x: 1, y: .5, z: 1 }) { const s = Math.min(p.w / 2, p.h) * c.z, my = p.slim ? lerp(p.w / 4 + 2, p.h / 2, ease((c.z - 1) / 2)) : p.h / 2; return { s, ax: p.w / 2 - c.x * s, ay: my - c.y * s, x0: -8, x1: p.w + 8, y0: -8, y1: p.h + 8, r: (p.slim ? .64 : .98) * c.z ** .5 }; }
const spot = (V) => { const P = map().pts; return (i) => [V.ax + P[i * 2] * V.s, V.ay + P[i * 2 + 1] * V.s]; }, put = (V, x, y) => [V.ax + x * V.s, V.ay + y * V.s];
function mist(g, V, a = 1) { g.globalCompositeOperation = 'lighter'; SPOTS.forEach(([x, y, w, h, t], c) => { g.save(); g.globalAlpha = .12 * a; g.translate(V.ax + x * V.s, V.ay + y * V.s); g.rotate(t); g.scale(w * 3.2 * V.s / 32, h * 3.2 * V.s / 32); g.drawImage(glow(TINT[c]), -32, -32); g.restore(); }); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; }
/* all points, one path for each colour and size. may, want: only some of them. most: only the first so many. at: another place for each point */
function stars(g, V, { a = 1, may = null, want = 1, most = N, at = null } = {}) {
  const P = map().pts; sorted().forEach((l, c) => { const z = c % 3, r = V.r * SIZE[z]; g.fillStyle = css(TINT[(c / 3) | 0], a * SHINE[z]); g.beginPath(); for (const i of l) { if (i >= most) break; if (may && may[i] !== want) continue; let x = P[i * 2], y = P[i * 2 + 1]; if (at) [x, y] = at(i, x, y); x = V.ax + x * V.s; y = V.ay + y * V.s; if (x < V.x0 || x > V.x1 || y < V.y0 || y > V.y1) continue; if (r < 1.7) g.rect(x - r, y - r, r * 2, r * 2); else { g.moveTo(x + r, y); g.arc(x, y, r, 0, 7); } } g.fill(); });
}
/* points that were touched a moment ago: the numbers from..to in the order in which they are stored */
function sparks(g, V, to, span, r, c = PALE) { const at = spot(V); for (let q = 0; q < 4; q++) { g.fillStyle = css(c, .25 + q * .24); g.beginPath(); for (let i = Math.max(0, Math.floor(to - span * (1 - q / 4))); i < Math.min(to, to - span * (1 - (q + 1) / 4)); i++) { const [x, y] = at(i); g.rect(x - r, y - r, r * 2, r * 2); } g.fill(); } }
/* the links that are in the picture. open: how far they have grown, from both ends. may: only between these points, the others are faint */
function net(g, V, { a = .34, open = 1, may = null, width = 1 } = {}) {
  const L = graph().links[0], at = spot(V), lines = (ok) => { g.beginPath(); for (let i = 0; i < N; i++) { const [x, y] = at(i); if (x < V.x0 - 70 || x > V.x1 + 70 || y < V.y0 - 70 || y > V.y1 + 70) continue; for (const j of L[i]) { if (j < i && L[j].includes(i)) continue; if (may && !(may[i] && may[j]) === ok) continue; const [u, v] = at(j); if (open >= 1) { g.moveTo(x, y); g.lineTo(u, v); } else { const z = open / 2; g.moveTo(x, y); g.lineTo(lerp(x, u, z), lerp(y, v, z)); g.moveTo(u, v); g.lineTo(lerp(u, x, z), lerp(v, y, z)); } } } g.stroke(); };
  g.lineWidth = width; if (may) { g.strokeStyle = `rgba(150,176,204,${a * .3})`; g.setLineDash([3, 4]); lines(false); g.setLineDash([]); } g.strokeStyle = `rgba(150,180,212,${may ? Math.min(1, a * 1.7) : a})`; lines(true);
}
/* a walk over the links. at(i, floor): where a point is in the picture, r: size of the points, keepers: the list so far in blue */
function way(g, at, w, u, { r = 1.7, keepers = 1, line = 1.9 } = {}) {
  const { k, s: last, part } = now(w, u); if (k < 0) return null; const grow = (j) => (j < k ? 1 : ease((part - .35) / .45));
  g.strokeStyle = css([186, 204, 222], r > 2.4 ? .6 : .34); g.lineWidth = r > 2.4 ? 1.2 : .8; g.beginPath(); for (let j = 0; j <= k; j++) { const s = w.steps[j], z = grow(j); if (z <= 0) continue; const [a, b] = at(s.at, s.f); for (const e of s.now) { const [x, y] = at(e, s.f); g.moveTo(a, b); g.lineTo(lerp(a, x, z), lerp(b, y, z)); } } g.stroke();
  g.fillStyle = css(PALE); g.beginPath(); for (let j = 0; j <= k; j++) { if (grow(j) < .95) continue; const s = w.steps[j]; for (const e of s.now) { const [x, y] = at(e, s.f); g.moveTo(x + r, y); g.arc(x, y, r, 0, 7); } } g.fill();
  const tip = (j) => (j < k ? 1 : ease(part / .4)); for (const [wide, a] of [[line * 3.4, .2], [line, .95]]) { g.strokeStyle = css(YELLOW, a); g.lineWidth = wide; g.beginPath(); for (let j = 0; j <= k; j++) { if (w.led[j] < 0) continue; const s = w.steps[j], [x, y] = at(w.led[j], s.f), [a2, b2] = at(s.at, s.f), z = tip(j); g.moveTo(x, y); g.lineTo(lerp(x, a2, z), lerp(y, b2, z)); } g.stroke(); }
  if (keepers) for (const e of last.best) { const [x, y] = at(e, last.f); hit(g, x, y, r * 1.3, last.f ? .5 : 1); }
  const here = at(last.at, last.f), z = tip(k), from = w.led[k] < 0 ? here : at(w.led[k], last.f), x = lerp(from[0], here[0], z), y = lerp(from[1], here[1], z), over = u > w.end + .15; if (!over) { shine(g, x, y, r * 5.5, YELLOW, .85); g.fillStyle = css(YELLOW); disc(g, x, y, r * 1.35); } return { x, y, over, k, s: last };
}
/* the lens: a small part of the map, much bigger. o: { x, y, w } the middle and how far it sees, { cx, cy, r } where it hangs */
function lens(g, p, from, o, inside) {
  const s = o.r / o.w, [a, b] = put(from, o.x, o.y), q = Math.max(p.slim ? 3 : 5, o.w * from.s), d = Math.hypot(o.cx - a, o.cy - b), t = Math.atan2(o.cy - b, o.cx - a), f = Math.acos(clamp((q - o.r) / Math.max(1, d), -1, 1));
  if (d > o.r + q) { g.beginPath(); g.moveTo(a + q * Math.cos(t + f), b + q * Math.sin(t + f)); g.lineTo(o.cx + o.r * Math.cos(t + f), o.cy + o.r * Math.sin(t + f)); g.lineTo(o.cx + o.r * Math.cos(t - f), o.cy + o.r * Math.sin(t - f)); g.lineTo(a + q * Math.cos(t - f), b + q * Math.sin(t - f)); g.closePath(); g.fillStyle = 'rgba(180,204,228,.07)'; g.fill(); g.strokeStyle = 'rgba(200,216,232,.3)'; g.lineWidth = 1; g.stroke(); }
  g.strokeStyle = 'rgba(214,226,238,.8)'; g.lineWidth = 1.3; g.beginPath(); g.arc(a, b, q, 0, 7); g.stroke(); g.fillStyle = 'rgba(4,8,13,.5)'; disc(g, o.cx, o.cy + 4, o.r + 3); g.fillStyle = 'rgb(11,19,29)'; disc(g, o.cx, o.cy, o.r);
  g.save(); g.beginPath(); g.arc(o.cx, o.cy, o.r, 0, 7); g.clip(); inside({ s, ax: o.cx - o.x * s, ay: o.cy - o.y * s, x0: o.cx - o.r - 6, x1: o.cx + o.r + 6, y0: o.cy - o.r - 6, y1: o.cy + o.r + 6, r: p.slim ? 1.7 : 2.6 }); g.restore(); g.strokeStyle = 'rgba(214,226,238,.75)'; g.lineWidth = 2; g.beginPath(); g.arc(o.cx, o.cy, o.r, 0, 7); g.stroke();
}
/* the lens hangs in a corner that the question leaves free */
const corner = (p, q = HERE) => { const r = p.slim ? 57 : 106, left = q[0] > (p.slim ? 1.15 : 1.25) && q[1] > .36; return { r, cx: left ? r + (p.slim ? 5 : 26) : p.w - r - (p.slim ? 5 : 26), cy: p.h - r - (p.slim ? 5 : 14) }; };
const REACH = .05;
/* names on the map, except where the lens hangs */
function names(p, V, a = 1, free = null) { if (a < .02) return; for (const [t, x, y] of NAMES) { const [X, Y] = put(V, x, y); if (free && Math.hypot(X - free.cx, Y - free.cy) < free.r + (p.slim ? 20 : 34)) continue; p.word('name' + t, X, Math.max(15, Y), t, { size: p.slim ? 14 : 17, weight: 650, color: PAPER, align: 'center', a }); } }

/* the map tilted, floors above it. t: 0 from above, 1 tilted; up: how high the two floors are */
function slope(p, t, up, room = 0) {
  const flat = above(p), th = t * 1.08, c = Math.cos(th), n = Math.sin(th), e = ease(t), s = lerp(flat.s, p.slim ? 118 : p.h * .66, e), cx = lerp(p.w / 2, p.slim ? lerp(p.w / 2 + 16, 164, room) : lerp(p.w / 2 + 44, p.w * .445, room), e), cy = lerp(flat.ay + flat.s / 2, p.slim ? p.h - 40 : p.h * .805, e), H = [0, up[0] * (p.slim ? .74 : .5), up[1] * (p.slim ? 1.48 : 1)];
  return { s, at(x, y, f = 0) { const dx = x - 1, dy = y - .5, h = H[f], d = 7 / (7 - dy * n - h * c); return [cx + dx * s * d, cy + (dy * c - h * n) * s * d]; } };
}
/* pictures of the whole sky, for the moment when there are a hundred million points */
const small1 = once(() => { const c = document.createElement('canvas'); c.width = 840; c.height = 420; const g = c.getContext('2d'), V = { s: 420, ax: 0, ay: 0, x0: 0, x1: 840, y0: 0, y1: 420, r: 1.25 }; mist(g, V, 1.6); stars(g, V); return c; }), small2 = once(() => { const c = document.createElement('canvas'); c.width = 1680; c.height = 420; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; for (let i = 0; i < 200; i++) g.drawImage(small1(), (i % 20) * 84 + 1, Math.floor(i / 20) * 42 + 1, 82, 40); return c; });

export default {
  id: 'vector-search-ann', rule: 'Do not compare with everything. Walk towards the answer, and decide how many misses you accept.', made: 'A made-up map. The searches are real and run in your browser',
  create({ ring = () => {}, mini = false } = {}) {
    if (mini) return tile();
    let mode = 'follow', at = [0, 0], clock = 0, real = 0, heard = -1, pen = { w: 880, h: 420, slim: false };
    const step = () => CHAPTERS[at[0]].steps[at[1]], U = () => Math.min(clock, step().secs);

    /* the walks of the story, with their times */
    const W = { walk: once(() => timed(LONG(), { t0: .8, hop: [.19, 0, 0] })), ten: once(() => { const w = LONG(), { pts } = map(), k = w.steps.findIndex((s) => Math.hypot(pts[s.at * 2] - HERE[0], pts[s.at * 2 + 1] - HERE[1]) < REACH * 1.2); return timed(w, { t0: 1.3, skip: k, hop: [3.9 / (w.steps.length - k), 0, 0] }); }), top: once(() => timed(TOP(), { t0: .9, hop: [.25, .5, .75], fall: .55 })), same: once(() => { const w = other('chance', HARD, K); return timed(w, { t0: .6, hop: [4.4 / w.steps.length, 4.4 / w.steps.length, 4.4 / w.steps.length], fall: 0 }); }), pattern: once(() => { const w = other('pattern', SOFT, K); return timed(w, { t0: 2, hop: [2.8 / w.steps.length, 2.8 / w.steps.length, 2.8 / w.steps.length], fall: 0 }); }) };
    const EVERY = (u) => Math.round(N * clamp((u - .5) / 4) ** 2.4), BORN = (u) => Math.round(N * clamp((u - .1) / 3) ** 1.5), NUMBERS = (u) => 2 * 64 ** ease((u - 2) / 4.4), WIDE = (u) => clamp(Math.floor((u - .7) / 1.35), 0, 3), ROUND = (u) => clamp((u - 1) / .3, 0, cells().past.length - 1), AGAIN = (u) => ease((u - 3.3) / 1.3);

    const scene = {
      chapters: CHAPTERS, close: 'Looking at everything is always right. An index needs less work and less memory, and pays with a few misses. You choose how many.',
      follow(c, i, instant) { mode = 'follow'; at = [c, i]; clock = instant ? 99 : 0; heard = -1; },
      get rest() { return mode === 'follow' ? clock >= step().secs : mode === 'trial' ? clock >= run.secs : true; },
      tick(dt) { real += dt; clock += dt; later(mode === 'follow' && at[0] ? 9 : 5); sing(); },
      facts() { if (mode === 'free') return []; if (mode !== 'follow') return [['Compared', count(mode === 'trial' ? compared(run.w, clock) : 0)], ['Found', of10(mode === 'trial' && clock >= run.w.end ? run.found : 0)]]; return FACTS[step().see](U()); },

      /* ---------- break it ---------- */
      lead: 'Press anywhere on the map to ask there. Then search another way, or search wider.',
      knobs: [
        { kind: 'dial', id: 'wide', name: 'Search', value: 0, min: 0, max: 5, step: 1, show: (x) => (v.how === 'all' ? 'all of them' : v.how === 'cells' ? (x ? `${OPENS[x]} cells` : '1 cell') : `list of ${LISTS[x]}`) },
        { kind: 'pick', id: 'how', name: 'Search with', value: 'graph', options: [['graph', 'The graph'], ['cells', 'Cells'], ['all', 'Look at all']] },
        { kind: 'pick', id: 'world', name: 'The points', value: 'map', options: [['map', '5,000 on the map'], ['chance', `${count(MANY)} by chance, ${DIM} numbers`], ['pattern', `${count(MANY)} with patterns, ${DIM} numbers`]] },
        { kind: 'pick', id: 'floors', name: 'The graph has', value: 1, options: [[1, 'All floors'], [0, 'Only the ground floor']] },
        { kind: 'do', id: 'next', head: 'The question', name: 'Another one' },
      ],
      free(x) { mode = 'free'; v = { ...x }; q = HERE; which = 0; look(); }, set(x) { v = { ...x }; look(); },
      press(id) { if (id === 'map' && aim && performance.now() - aim.t < 700) q = [clamp(aim.x * 2, .01, 1.99), clamp(aim.y, .01, .99)]; else { which++; q = QS()[(which * 7) % 200]; } aim = null; look(); },
      spots() { if (v.world !== 'map') return []; const V = above(pen); return [{ id: 'map', label: 'The map. Press anywhere to ask there', x: V.ax, y: V.ay, w: V.s * 2, h: V.s }]; },
      tell() {
        const n = found(r.right, r), all = v.world === 'map' ? N : MANY, m = mean(v.world, v.how, v.wide, v.floors), more = [v.how === 'cells' ? 'Open more cells' : 'A longer list', (d) => d.put('wide', v.wide + 1)];
        if (v.how === 'all') return { text: `All **${count(all)}** compared, so it never misses. That is the measure for every other way.`, acts: [['Back to the graph', (d) => d.put('how', 'graph')]] };
        if (v.how === 'cells') return n < K ? { bad: 1, text: `${v.wide ? `${OPENS[v.wide]} cells are` : 'One cell is'} open, and **${n || 'none'} of the right ten** ${n === 1 ? 'is' : 'are'} in there. ${n ? 'The others lie' : 'They all lie'} behind a border.`, acts: v.wide < 5 ? [more] : [] } : { text: `**All ten**, for ${count(r.looked)} comparisons in ${OPENS[v.wide] === 1 ? 'one cell' : `${OPENS[v.wide]} cells`}. ${m.recall < .995 ? `Over many questions it is ${pct(m.recall)}.` : 'It nearly always finds them all.'}`, acts: v.world === 'map' ? [] : [['Take the graph', (d) => d.put('how', 'graph')]] };
        if (v.world !== 'map') return m.recall < .97 ? { bad: 1, text: `The list of ${LISTS[v.wide]} finds **${pct(m.recall)}** of the right ones, for ${count(m.looked)} comparisons. A longer list finds more, and costs more.`, acts: [more] } : { text: `**${pct(m.recall)}** of the right ones, but now it compares ${count(m.looked)} of the ${count(MANY)} points for every question.`, acts: v.world === 'chance' ? [['Points with patterns', (d) => d.put('world', 'pattern')]] : [] };
        if (!v.floors) return { bad: 1, text: `It starts at the same point, but now it has to walk on the ground floor. On average **${count(m.looked)}** comparisons, and with floors ${count(mean('map', 'graph', v.wide, 1).looked)}.`, acts: [['Use the floors', (d) => d.put('floors', 1)]] };
        return v.wide ? { text: `A list of ${LISTS[v.wide]} compares **${count(r.looked)}** points. On a map that gains nothing: the list of 10 finds all ten already.`, acts: [[`Take ${DIM} numbers`, (d) => d.put('world', 'chance')]] } : { text: `**${count(r.looked)} of ${count(N)}** points compared, and ${n === K ? 'all ten are right' : `${n} of the ten are right`}. With two numbers for each point the shortest list is enough.`, acts: [[`Take ${DIM} numbers`, (d) => d.put('world', 'chance')]] };
      },
      meters() { const m = mean(v.world, v.how, v.wide, v.floors), n = found(r.right, r); return [['compared', count(r.looked)], ['found', of10(n), n < K], [`recall, ${v.world === 'map' ? 200 : ASKED} questions`, pct(m.recall), m.recall < .9], ['compared on average', count(m.looked)]]; },

      /* ---------- mission: a filter that takes the links away ---------- */
      mission: {
        name: 'Break the shortcut', say: 'The search may only find photos of one customer. 80% of all photos are his, everywhere on the map.',
        tempt: '"The photos of the others may not be found anyway. So **skip them in the graph** as well. Fewer points to compare, and the search gets faster."',
        goal: 'With 80% that is true. Find a customer for whom this search misses some of his ten closest photos.',
        knobs: [{ kind: 'dial', id: 'share', name: 'Photos that are his', value: 80, list: [80, 60, 50, 40, 30, 20, 10, 5], show: (x) => `${x}%` }, { kind: 'dial', id: 'list', name: 'Length of the list', value: 40, list: [10, 20, 40, 100, 200], show: count }],
        check(x) { const t = filter(x.share, x.list), l = t.skip.list.length; const n = t.may.reduce((q2, y) => q2 + y, 0); return t.found === K ? { ok: 'same', said: `All ten, for ${count(t.skip.looked)} comparisons. With the photos of the others it would be ${count(t.over.looked)}. So far the shortcut is faster, and right.` } : { ok: 'broken', said: `It ${l < K ? `finds only ${l ? `${l} of his photos` : 'nothing'}` : 'brings ten of his photos'}, and **${t.found ? `only ${t.found}` : 'none'}** of the right ten. Without the others the graph is ${count(t.isles)} islands. ${n < t.over.looked ? `To compare all ${count(n)} of his would be cheap, and right.` : `Walking over the others finds all ten, with ${count(t.over.looked)}.`}` }; },
        watch: (x) => `${x.share}% of the photos are his. The others are dark, and nobody may step on them. Watch where the way ends.`, hint: 'A point that is skipped takes its links with it. How many can you take away before the way ends?',
        why: 'The others have to stay as stepping stones: walk over them, but do not put them on the list. That costs more, the fewer photos are his. So when only a few match, leave the graph alone and compare all of those: with 5% they are about 250 photos.', breaks: { share: 20, list: 40 },
      },
      stand(x) { mode = 'stand'; clock = 0; run = plan(x); }, trial(x, instant) { mode = 'trial'; heard = -1; run = plan(x); clock = instant ? 99 : 0; },
      draw(p) { pen = p; if (mode === 'free') sandbox(p); else if (mode !== 'follow') customer(p); else SEE[step().see](p, U()); },
    };

    /* ---------- the sandbox: v the controls, q the question on the map, which the number of a question elsewhere, r what the search found ---------- */
    let v = { wide: 0, how: 'graph', world: 'map', floors: 1 }, q = HERE, which = 0, r = null, aim = null, since = 0; if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('pointerdown', (e) => { const b = e.target.closest?.('#holds button'); if (!b) return; const k = b.getBoundingClientRect(); aim = { x: (e.clientX - k.left) / k.width, y: (e.clientY - k.top) / k.height, t: performance.now() }; }, true);
    function look() {
      const on = v.world === 'map', i = (HARD + which) % ASKED, w = on ? null : WORLD[v.world](), Q = on ? q : w.qs[i], G = on ? graph() : grown(w.young), ok = on ? right(...q) : truth(v.world, i); since = real; heard = -1;
      const x = v.how === 'all' ? { list: ok, looked: on ? N : MANY } : v.how === 'cells' ? (on ? cells() : w.cells()).search(Q, K, OPENS[v.wide]) : G.search(Q, K, LISTS[v.wide], { path: true, from: v.floors ? -1 : G.start }); if (x.steps) { const h = clamp(1.7 / x.steps.length, .004, .2); Object.assign(x, timed(x, { t0: .25, hop: [h, h, h], fall: 0 })); } r = { ...x, right: ok, i };
    }
    /* one customer: which photos are his, what the shortcut finds, what the right way costs */
    const roll = once(() => { const d = dice(2); return Float64Array.from({ length: N }, () => d()); }), his = keep((share) => Uint8Array.from(roll(), (x) => (x < share / 100 ? 1 : 0)));
    const filter = keep((share, list) => { const may = his(share), ok = exact(map().pts, HERE, K, { may }), skip = graph().search(HERE, K, list, { may, strict: true, path: true }), over = graph().search(HERE, K, list, { may }); return { may, ok, skip, over, found: hits(ok, skip.list), isles: graph().islands(may).size.length }; });
    let run = null; function plan(x) { const t = filter(x.share, x.list), h = clamp(3.6 / t.skip.steps.length, .02, .5), w = timed(t.skip, { t0: 1, hop: [h, Math.max(h, .3), Math.max(h, .3)], fall: .1 }); return { ...t, w, x, secs: w.end + 1.6 }; }

    /* ---------- sound: a note for every hop, for a search that is over, and for what it missed ---------- */
    function sing() {
      const w = mode === 'free' ? r?.start && r : mode === 'trial' ? run.w : mode === 'follow' ? W[step().see]?.() : null, u = mode === 'free' ? real - since : clock; if (w) { const { k } = now(w, u), done = u >= w.end ? 1e6 : k; if (done === heard) return; const was = heard; heard = done; if (was < 0 && k < 0) return; if (done === 1e6) { if (was < 1e6) ring(mode === 'trial' && run.found < K ? 'no' : 'step', .92, 'bright'); } else if (mode !== 'free' && (w.hop[0] > .12 || k % 3 === 0)) ring('step', clamp(.2 + .6 * k / w.steps.length), 'soft'); return; }
      if (mode !== 'follow') return; const beats = { born: [.5, 1.1, 1.7, 2.3, 2.9], asked: [1.1], every: [.7, 1.4, 2, 2.6, 3.1, 3.6, 4], million: [3.1], hundred: [2.3, 3.4, 4.5, 5.6, 6.7], links: [1.4, 2.6], floors: [.6, 1.8, 2.6], recall: [.6, 1.2, 1.8, 2.4, 3, 3.6], numbers: [2.4, 3.2, 4, 4.8, 5.6], wider: [.7, 2.05, 3.4, 4.75], cells: [1, 1.6, 2.2, 2.8, 3.4, 4], one: [1.8], three: [1.2, 1.7], byte: [1.2, 2.7], again: [1.2, 3.4], memory: [1, 3.4] }[step().see] || []; let k = -1; while (k + 1 < beats.length && clock >= beats[k + 1]) k++; if (k > heard && clock < 50) { heard = k; ring('step', .25 + .6 * k / Math.max(1, beats.length - 1), k === beats.length - 1 ? 'bright' : 'soft'); }
    }

    /* ---------- what stands next to the title ---------- */
    const search = (w) => (u) => { const { k, s } = now(w(), u); return [['Compared', count(compared(w(), u))], ['Found', of10(k < 0 || s.f ? 0 : s.best.filter((i) => ids(right(...HERE)).includes(i)).length)]]; }, elsewhere = (name, i, w) => (u) => { const { k, s } = now(w(), u); return [['Compared', count(compared(w(), u))], ['Found', of10(k < 0 || s.f ? 0 : s.best.filter((e) => ids(truth(name, i)).includes(e)).length)]]; };
    const FACTS = {
      born: (u) => [['Photos', count(BORN(u))]], asked: () => [['Photos', count(N)]], every: (u) => [['Compared', count(EVERY(u))], ['Found', of10(hits(right(...HERE), bestAt(EVERY(u)).map((i) => [0, i])))]],
      million: (u) => [['Photos', '1,000,000'], ['Time', `${Math.min(Math.max(0, u - 3), scan(1e6, BIG)).toFixed(2)} s`]], hundred: (u) => [['Photos', '100,000,000'], ['Time so far', `${Math.min(Math.max(0, u - 2.2), scan(1e8, BIG)).toFixed(1)} s`]],
      links: () => [['Points', count(N)], ['Links for each', (links() / N).toFixed(1)]], walk: (u) => [['Compared', count(compared(W.walk(), u))], ['Hops', count(Math.max(0, now(W.walk(), u).k))]], ten: search(W.ten), floors: () => [['Floors', '3'], ['On the top floor', `${size(2)} points`]], top: search(W.top),
      recall: (u) => [['Questions', count(clamp((u - .5) / 3.4) * 200)], ['Recall', pct(mean('map', 'graph', 0).recall)]], numbers: (u) => [['Numbers', count(NUMBERS(u))], ['The closest point', `${pct(nearest('chance', HARD, NUMBERS(u)))} of average`]], same: elsewhere('chance', HARD, W.same), wider: (u) => [['List', String(LISTS[WIDE(u)])], ['Recall', pct(mean('chance', 'graph', WIDE(u)).recall)]], pattern: elsewhere('pattern', SOFT, W.pattern),
      cells: (u) => [['Cells', String(CELLS)], ['Rounds', String(Math.floor(ROUND(u)))]], one: () => [['Compared', count(CELL(1).looked)], ['Found', of10(found(right(...HERE), CELL(1)))]], three: () => [['Compared', count(CELL(3).looked)], ['Found', of10(found(right(...HERE), CELL(3)))]],
      byte: (u) => [['Bytes for each point', u > 3.9 ? '1' : '8']], again: (u) => [['Compared again', String(AGAIN(u) > .5 ? TWICE : 0)], ['Found', of10(found(right(...HERE), CODE(K, u > 4.7 ? TWICE : 0)))]], memory: (u) => [['100 million photos', u > 4.4 ? `${gb(8).toFixed(1)} GB` : `${Math.round(gb(0))} GB`]],
    };

    /* ---------- the pictures ---------- */
    const wide = { x: 1, y: .5, z: 1 }, zoom = (a, b, t) => { const e = ease(t), z = a.z * (b.z / a.z) ** e, k = Math.abs(1 / b.z - 1 / a.z) < 1e-6 ? e : (1 / z - 1 / a.z) / (1 / b.z - 1 / a.z); return { x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), z }; }, near = (p, z = 9.6) => ({ x: HERE[0], y: HERE[1], z: p.slim ? z * 1.25 : z });
    const marks = (g, V, l, ok, r2, a = 1) => { const at2 = spot(V), have = new Set(l); for (const i of ok) if (!have.has(i)) { const [x, y] = at2(i); miss(g, x, y, r2 * 1.15, a); } for (const i of l) { const [x, y] = at2(i); hit(g, x, y, r2, a); } };
    const SEE = {
      born(p, u) { const V = above(p), n = BORN(u); p.raw((g) => { mist(g, V, clamp(n / N)); stars(g, V, { most: n }); if (n < N) sparks(g, V, n, 90, p.slim ? 1.3 : 2, BLUE); }); names(p, V, ease((u - 2.4) / .9)); },
      asked(p, u) {
        const V = above(p), [x, y] = put(V, ...HERE), z = ease((u - 1.5) / .8), c = corner(p); p.raw((g) => { mist(g, V); stars(g, V); }); names(p, V, 1, z > .4 ? c : null);
        p.comet((t) => [lerp(p.w + 20, x, t), lerp(-30, y, t) + Math.sin(t * 3.1) * 34], (u - .2) / .9, YELLOW, { r: p.slim ? 9 : 14, tail: .3 }); p.raw((g) => { if (z > 0) lens(g, p, V, { x: HERE[0], y: HERE[1], w: REACH, ...c, r: c.r * z }, (L) => { stars(g, L, { a: .95 }); star(g, ...put(L, ...HERE), p.slim ? 4 : 6, p.t); }); if (u > 1.05) star(g, x, y, p.slim ? 3.4 : 5, p.t); });
      },
      every(p, u) {
        const V = above(p), n = EVERY(u), l = bestAt(n), c = corner(p); p.raw((g) => {
          mist(g, V, .6); stars(g, V, { a: .42 }); stars(g, V, { most: n }); if (n < N) sparks(g, V, n, Math.max(12, n * .06), p.slim ? 1.3 : 2); const at2 = spot(V), [x, y] = put(V, ...HERE); g.strokeStyle = css(BLUE, .75); g.lineWidth = 1.4; g.beginPath(); for (const i of l) { g.moveTo(x, y); g.lineTo(...at2(i)); } g.stroke(); for (const i of l) hit(g, ...at2(i), p.slim ? 1.7 : 2.6);
          lens(g, p, V, { x: HERE[0], y: HERE[1], w: REACH, ...c }, (L) => { stars(g, L, { a: .4 }); stars(g, L, { most: n }); const at3 = spot(L), [a, b] = put(L, ...HERE); g.strokeStyle = css(BLUE, .55); g.lineWidth = 1.3; g.beginPath(); for (const i of l) { g.moveTo(a, b); g.lineTo(...at3(i)); } g.stroke(); for (const i of l) hit(g, ...at3(i), p.slim ? 3 : 4.6); star(g, a, b, p.slim ? 4 : 6, p.t); }); star(g, x, y, p.slim ? 3.4 : 5, p.t);
        }); names(p, V, .9, c);
      },
      million: (p, u) => crowd(p, u, 0), hundred: (p, u) => crowd(p, u, 1),
      links(p, u) {
        const to = { x: 1.5, y: .3, z: p.slim ? 7.5 : 6.2 }, V = above(p, zoom(wide, to, u / 1.9)), grow = ease((u - 1.3) / 1.5), i = exact(map().pts, [1.5, .3], 1)[0][1], e = ease((u - 3) / .8); p.raw((g) => { mist(g, V, 1 - .4 * clamp(V.s / 1200)); if (V.s > 900) net(g, V, { open: grow, a: .5 }); stars(g, V); if (e > 0) { const at2 = spot(V), [x, y] = at2(i), l = graph().links[0][i]; for (const [w, a] of [[7, .2], [2.4, 1]]) { g.strokeStyle = css(YELLOW, a); g.lineWidth = w; g.beginPath(); for (const j of l) { const [a2, b2] = at2(j); g.moveTo(x, y); g.lineTo(lerp(x, a2, e), lerp(y, b2, e)); } g.stroke(); } for (const j of l) { const [a2, b2] = at2(j); g.globalAlpha = e; g.fillStyle = css(PAPER); disc(g, a2, b2, p.slim ? 3.4 : 5); } g.globalAlpha = 1; shine(g, x, y, 22, YELLOW, .7 * e); g.fillStyle = css(YELLOW); disc(g, x, y, p.slim ? 4 : 6); } }); names(p, V, 1 - ease(u / .8));
        if (e > .5) { const at2 = spot(V), l = graph().links[0][i], low = Math.max(...l.map((j) => at2(j)[1])); p.tag('links', at2(l.find((j) => at2(j)[1] === low))[0], low + (p.slim ? 6 : 9), `${l.length} links`, { warm: 1 }); }
      },
      walk(p, u) {
        const V = above(p), w = W.walk(), c = corner(p), P = map().pts, m = now(w, u), from = m.k < 0 || w.led[m.k] < 0 ? (m.s || w.steps[0]).at : w.led[m.k], to = m.s.at, z = ease(m.part / .4), x = lerp(P[from * 2], P[to * 2], z), y = lerp(P[from * 2 + 1], P[to * 2 + 1], z); p.raw((g) => {
          mist(g, V, .7); stars(g, V, { a: .7 }); way(g, spot(V), w, u, { r: p.slim ? 1.3 : 1.9, keepers: 0 }); if (m.k < 0) { const [a, b] = spot(V)(far()); star(g, a, b, p.slim ? 2.4 : 3.4, p.t); } lens(g, p, V, { x, y, w: REACH * 1.25, ...c }, (L) => { net(g, L, { a: .34 }); stars(g, L); way(g, spot(L), w, u, { r: p.slim ? 2.4 : 3.6, keepers: 0, line: 2.6 }); star(g, ...put(L, ...HERE), p.slim ? 4 : 6, p.t); }); star(g, ...put(V, ...HERE), p.slim ? 3.4 : 5, p.t);
        }); names(p, V, .8, c); if (u < 1.6) { const [a, b] = spot(V)(far()); p.tag('start', a, b - (p.slim ? 6 : 9), 'start', { up: 1 }); }
      },
      ten(p, u) {
        const to = near(p), V = above(p, zoom(wide, to, u / 1.2)), w = W.ten(), m = now(w, u), R = Math.sqrt(m.s.wide) * V.s; p.raw((g) => { mist(g, V, .4); net(g, V, { a: .4 * clamp((V.s - 900) / 900) }); stars(g, V, { a: .8 }); way(g, spot(V), w, u, { r: V.s > 1500 ? (p.slim ? 3.6 : 5) : 2, line: 3 }); const [x, y] = put(V, ...HERE); if (u > 1.2 && m.k >= 0) { g.strokeStyle = css(PAPER, .75); g.lineWidth = 1.6; g.setLineDash([6, 5]); g.beginPath(); g.arc(x, y, R, 0, 7); g.stroke(); g.setLineDash([]); } star(g, x, y, p.slim ? 5 : 7.5, p.t); });
        if (u > 1.4) { const [x, y] = put(V, ...HERE); p.tag('list', x, Math.max(30, y - R - 3), 'the ten closest so far', { up: 1 }); }
      },
      floors: (p, u) => storeys(p, u, ease((u - .3) / 1.3), [ease((u - 1.5) / 1.3), ease((u - 1.9) / 1.6)], ease((u - 3) / 1.1), 0, null, 0),
      top: (p, u) => storeys(p, u, 1, [1, 1], 1, ease(u / .8), W.top(), u),
      recall(p, u) { const V = above(p), n = Math.round(clamp((u - .5) / 3.4) * 200), l = QS(); p.raw((g) => { mist(g, V, .6); stars(g, V, { a: .55 }); for (let i = 0; i < n; i++) { const [x, y] = put(V, ...l[i]), age = n >= 200 ? 9 : n - i, all = GOOD()[i], z = p.slim ? 2.2 : 3.4; if (age < 5) star(g, x, y, z * 1.3, 0); else if (all) hit(g, x, y, z); else miss(g, x, y, z * 1.4); } }); names(p, V, .9); },
      numbers: (p, u) => away2(p, u, { d: NUMBERS(u), come: ease((u - .4) / 1.5) }), same: (p, u) => away2(p, u, { d: DIM, w: W.same() }),
      wider: (p, u) => away2(p, u, { d: DIM, side: ease(u / .8), end: other('chance', HARD, LISTS[WIDE(u)]), wide: WIDE(u), curve: 1 }), pattern: (p, u) => away2(p, u, { d: DIM, side: 1, soft: ease((u - .4) / 1.3), w: u > 1.6 ? W.pattern() : null, curve: 2, wide: 0 }),
      cells(p, u) { const V = above(p), k = ROUND(u), a = Math.floor(k), past = cells().past, A = past[a], B = past[Math.min(past.length - 1, a + 1)], mid = A.map((x, i) => lerp(x, B[i], ease(k - a))), z = ease((u - .3) / .7); p.raw((g) => { mist(g, V, .8); stars(g, V, { a: .8 }); areas(g, V, fields(mid), { a: z }); for (let c = 0; c < CELLS; c++) middle(g, ...put(V, mid[c * 2], mid[c * 2 + 1]), (p.slim ? 2.6 : 4) * z); }); names(p, V, 1 - z); },
      one: (p, u) => border(p, u, 1), three: (p, u) => border(p, u, 3),
      byte(p, u) {
        const V = above(p), S = short(), a = ease((u - 1.1) / 1.1), b = ease((u - 2.6) / 1.1), k = S.k; p.raw((g) => {
          mist(g, V, 1 - .6 * b); g.lineWidth = 1; g.strokeStyle = css(TEAL, .55 * ease((u - .2) / .8)); g.beginPath(); for (const x of S.x) { g.moveTo(V.ax + x * V.s, V.ay); g.lineTo(V.ax + x * V.s, V.ay + V.s); } g.stroke(); g.strokeStyle = css(TEAL, .55 * ease((u - 1.9) / .7)); g.beginPath(); for (const y of S.y) { g.moveTo(V.ax, V.ay + y * V.s); g.lineTo(V.ax + 2 * V.s, V.ay + y * V.s); } g.stroke();
          stars(g, V, { a: 1 - .5 * b, at: (i, x, y) => [lerp(x, S.x[Math.floor(S.code[i] / k)], a), lerp(y, S.y[S.code[i] % k], b)] }); if (b > .6) { const e = clamp((b - .6) / .4); g.fillStyle = css(PALE, .92 * e); g.beginPath(); crossings().forEach((n, c) => { if (!n) return; const [x, y] = put(V, S.x[Math.floor(c / k)], S.y[c % k]), z = Math.sqrt(n) * (p.slim ? .42 : .92) * e; g.moveTo(x + z, y); g.arc(x, y, z, 0, 7); }); g.fill(); }
        }); names(p, V, 1 - ease(u / .8));
      },
      again(p, u) {
        const S = short(), P = map().pts, V = above(p, zoom(wide, near(p, 9.4), u / 1.3)), k = S.k, back = AGAIN(u), first = ids(CODE(TWICE, 0)), ok = ids(right(...HERE)), ten = u > 4.7 ? ids(CODE(K, TWICE)) : first.slice(0, K), z = ease((u - 1) / .5), step2 = p.slim ? 7.6 : 12.5; p.raw((g) => {
          g.lineWidth = 1; g.strokeStyle = css(TEAL, .5); g.beginPath(); for (const x of S.x) { g.moveTo(V.ax + x * V.s, V.ay); g.lineTo(V.ax + x * V.s, V.ay + V.s); } for (const y of S.y) { g.moveTo(V.ax, V.ay + y * V.s); g.lineTo(V.ax + 2 * V.s, V.ay + y * V.s); } g.stroke(); stars(g, { ...V, r: V.r * .8 }, { a: .2 });
          crossings().forEach((n, c) => { if (!n) return; const [x, y] = put(V, S.x[Math.floor(c / k)], S.y[c % k]); if (x < -20 || x > p.w + 20 || y < -20 || y > p.h + 20) return; g.fillStyle = css(PALE, .28 * z); disc(g, x, y, Math.sqrt(n) * (p.slim ? 1.3 : 2)); });
          const place = new Map(first.map((i, n) => { const [x, y] = S.back(i), t = n * 2.39996, r2 = Math.sqrt(n + 2.4) * step2; return [i, [lerp(V.ax + x * V.s + Math.cos(t) * r2, V.ax + P[i * 2] * V.s, back), lerp(V.ay + y * V.s + Math.sin(t) * r2, V.ay + P[i * 2 + 1] * V.s, back)]]; })), have = new Set(ten);
          for (const i of first) if (!have.has(i) && !ok.includes(i)) { g.fillStyle = css(PALE, .9 * z); disc(g, ...place.get(i), p.slim ? 2.4 : 3.6); } for (const i of ok) if (!have.has(i) && place.has(i)) miss(g, ...place.get(i), p.slim ? 3.6 : 5.6, z); for (const i of ten) hit(g, ...place.get(i), p.slim ? 3.4 : 5.4, z); star(g, ...put(V, ...HERE), p.slim ? 4.4 : 6.5, p.t);
        }); if (u > 1.4) p.tag('again', p.w / 2, p.h - (p.slim ? 27 : 38), back < .5 ? (p.slim ? 'the ten closest, by their bytes' : `${K} chosen by their bytes, and the right ones that are missing`) : u > 4.7 ? 'the ten closest, by their real numbers' : `the best ${TWICE}, each at its real place`);
      },
      memory: (p, u) => shelf(p, u),
    };
    const crossings = once(() => { const n = new Array(256).fill(0); for (const c of short().code) n[c]++; return n; });
    const middle = (g, x, y, r2) => { if (r2 < .4) return; g.fillStyle = 'rgba(6,11,17,.9)'; g.beginPath(); g.moveTo(x, y - r2 - 2); g.lineTo(x + r2 + 2, y); g.lineTo(x, y + r2 + 2); g.lineTo(x - r2 - 2, y); g.fill(); g.fillStyle = css(PAPER); g.beginPath(); g.moveTo(x, y - r2); g.lineTo(x + r2, y); g.lineTo(x, y + r2); g.lineTo(x - r2, y); g.fill(); };
    /* cells with their borders. open: the ones that are searched, the rest gets darker */
    function areas(g, V, polys, { a = 1, open = null } = {}) {
      const trace = (l) => { l.forEach(([x, y], i) => { const [u, w] = put(V, x, y); if (i) g.lineTo(u, w); else g.moveTo(u, w); }); g.closePath(); }; if (open) { g.fillStyle = `rgba(7,12,19,${.62 * a})`; g.beginPath(); polys.forEach((l, c) => { if (!open.has(c)) trace(l); }); g.fill(); g.fillStyle = css(YELLOW, .07 * a); g.beginPath(); open.forEach((c) => trace(polys[c])); g.fill(); }
      g.strokeStyle = css(TEAL, .62 * a); g.lineWidth = 1.3; g.beginPath(); polys.forEach(trace); g.stroke(); if (open) { g.strokeStyle = css(YELLOW, .9 * a); g.lineWidth = 2.2; g.beginPath(); open.forEach((c) => trace(polys[c])); g.stroke(); }
    }
    const POLYS = once(() => fields(cells().mid));
    function border(p, u, n) {
      const from = n === 1 ? wide : { x: 1.6, y: .27, z: 2.9 }, to = { x: 1.6, y: .27, z: 2.9 }, V = above(p, n === 1 ? zoom(from, to, u / 1.3) : to), s = CELL(n), first = n === 1 ? 1 : 1 + clamp(Math.floor((u - .5) / .6), 0, 2), open = new Set(s.open.slice(0, first)), e = n === 1 ? ease((u - 1) / .6) : 1, ok = ids(right(...HERE)), have = ids(CELL(first).list).filter((i) => ok.includes(i)), show = n === 1 ? ease((u - 1.7) / .6) : 1, c = corner(p, [.5, .5]); p.raw((g) => {
        mist(g, V, .6); stars(g, V); areas(g, V, POLYS(), { open, a: e }); for (let k = 0; k < CELLS; k++) middle(g, ...put(V, cells().mid[k * 2], cells().mid[k * 2 + 1]), p.slim ? 3 : 5); marks(g, V, have, ok, p.slim ? 2.4 : 3.6, show); star(g, ...put(V, ...HERE), p.slim ? 4 : 6, p.t);
        lens(g, p, V, { x: HERE[0], y: HERE[1], w: REACH * .8, ...c, r: c.r * ease((u + (n - 1)) / 1.4) }, (L) => { stars(g, L); areas(g, L, POLYS(), { open, a: e }); marks(g, L, have, ok, p.slim ? 3.6 : 5.6, show); star(g, ...put(L, ...HERE), p.slim ? 4 : 6.5, p.t); });
      });
    }

    /* a million, and a hundred million: the same sky again and again. The light runs over them as fast as one core really is */
    function crowd(p, u, big) {
      const s1 = (p.w - (p.slim ? 8 : 40)) / 40, V0 = above(p), F = [V0.s, s1, s1 / 10], e = ease((u - .2) / 1.9), a = F[big], b = F[big + 1], s = a * (b / a) ** e, k = (1 / s - 1 / a) / (1 / b - 1 / a), my = lerp(big || p.slim ? 0 : 0, 0, e) + (big ? p.h / 2 : lerp(V0.ay + V0.s / 2, p.h / 2, k)), T = scan(big ? 1e8 : 1e6, BIG), t = Math.max(0, u - (big ? 2.2 : 3)), done = clamp(t / T);
      p.raw((g) => {
        const [cw, ch, nx, ny, mx, py] = big ? [40, 10, 10, 10, lerp(4.5 * 40, 200, k), lerp(4.5 * 10, 50, k)] : [2, 1, 20, 10, lerp(19, 20, k), lerp(4.5, 5, k)], lit = done * nx * ny; g.imageSmoothingQuality = 'high';
        for (let i = 0; i < nx * ny; i++) { const x = p.w / 2 + ((i % nx) * cw - mx) * s, y = my + (Math.floor(i / nx) * ch - py) * s, w = cw * s, h = ch * s; if (x > p.w || y > p.h || x + w < 0 || y + h < 0) continue; const on = clamp(lit - i), pad = Math.min(1.2, w * .02); g.globalAlpha = .62 + .38 * on; if (!big && s > 60 && i === 89) { const V = { ...V0, s, ax: x, ay: y, r: V0.r * Math.max(.5, (s / V0.s) ** .5) }; mist(g, V); stars(g, V); } else g.drawImage(big ? small2() : small1(), x + pad, y + pad, w - pad * 2, h - pad * 2); if (on > 0) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = .26; g.fillStyle = css(BLUE); g.fillRect(x + pad, y + pad, (w - pad * 2) * (big ? on : 1), h - pad * 2); g.globalCompositeOperation = 'source-over'; } }
        g.globalAlpha = .5 * ease((u - 1) / 1); g.strokeStyle = css(SUB); g.lineWidth = 1; g.strokeRect(p.w / 2 - mx * s, my - py * s, cw * nx * s, ch * ny * s); g.globalAlpha = 1;
      });
      const z = ease((u - 1.7) / .6), top = my - 5 * s1 - (p.slim ? 14 : 24), under = my + 5 * s1 + (p.slim ? 22 : 34), L = p.w / 2 - 20 * s1, R = p.w / 2 + 20 * s1; if (z > .05) { p.word('crowd', L, top, big ? '100 million photos' : '1 million photos', { size: p.slim ? 17 : 24, weight: 700, color: PAPER, a: z }); p.word('clock', R, top, `${(big ? t : Math.min(t, T)).toFixed(big ? 1 : 2)} s`, { size: p.slim ? 20 : 32, weight: 750, color: done >= 1 || !big ? YELLOW : CORAL, align: 'right', a: z }); p.word('read', L, under, big ? `${count(done * 100)} million done, ${Math.round(gb(0))} GB to read` : `${BIG} numbers for each photo, 3 GB to read`, { size: small(p), color: SUB, a: z }); }
    }

    /* the map tilted, and the floors above it. on: how far the links up there have grown, w and time: a search that comes down */
    function storeys(p, u, t, up, on, room, w, time) {
      const H = slope(p, t, up, room), P = map().pts, G = graph(), at3 = (i, f = 0) => H.at(P[i * 2], P[i * 2 + 1], f), c = p.slim ? { r: 45, cx: p.w - 49, cy: p.h - 50 } : { r: 92, cx: p.w - 108, cy: p.h - 112 }, m = w && now(w, time), dive = w ? ease((time - (w.start[w.steps.findIndex((s) => !s.f)] - .5)) / .6) : 0;
      p.raw((g) => {
        const plane = (f, a) => { g.beginPath(); [[0, 0], [2, 0], [2, 1], [0, 1]].forEach(([x, y], i) => { const [X, Y] = H.at(x, y, f); if (i) g.lineTo(X, Y); else g.moveTo(X, Y); }); g.closePath(); g.fillStyle = `rgba(${f ? '26,42,60' : '12,20,30'},${a})`; g.fill(); g.strokeStyle = `rgba(150,172,196,${.5 * clamp(a * 2)})`; g.lineWidth = 1.2; g.stroke(); };
        if (t < .98) mist(g, above(p), 1 - t); plane(0, .55 * t); sorted().forEach((l, k) => { const z = k % 3, r2 = (p.slim ? .6 : .9) * SIZE[z]; g.fillStyle = css(TINT[(k / 3) | 0], SHINE[z] * .85); g.beginPath(); for (const i of l) { const [x, y] = at3(i); g.rect(x - r2, y - r2, r2 * 2, r2 * 2); } g.fill(); });
        for (const f of [1, 2]) {
          const h = up[f - 1], l = G.links[f]; if (h > .02) plane(f, .5 * h); if (f === 2 && on > 0) { g.strokeStyle = `rgba(160,184,210,${.3 * on})`; g.lineWidth = 1; g.setLineDash([2, 4]); g.beginPath(); l.forEach((x, i) => { if (!x) return; g.moveTo(...at3(i, 2)); g.lineTo(...at3(i, 1)); }); g.stroke(); g.setLineDash([]); }
          if (on > 0) { g.strokeStyle = `rgba(160,188,216,${(f === 1 ? .38 : .7) * on})`; g.lineWidth = f === 1 ? .8 : 1.3; g.beginPath(); l.forEach((x, i) => x?.forEach((j) => { if (j < i && l[j]?.includes(i)) return; const [a, b] = at3(i, f), [c2, d] = at3(j, f); g.moveTo(a, b); g.lineTo(lerp(a, c2, on), lerp(b, d, on)); })); g.stroke(); }
          const r2 = (f === 1 ? 1.7 : 3.4) * (p.slim ? .75 : 1), z = Math.max(ease(u / .6), w ? 1 : 0); g.fillStyle = css(f === 1 ? PALE : PAPER, z); g.beginPath(); l.forEach((x, i) => { if (!x) return; const [a, b] = at3(i, f); g.moveTo(a + r2, b); g.arc(a, b, r2, 0, 7); }); g.fill();
        }
        const [qx, qy] = H.at(...HERE, 0); if (w) {
          const [tx, ty] = H.at(...HERE, 2); g.strokeStyle = css(YELLOW, .35); g.lineWidth = 1.2; g.setLineDash([4, 5]); g.beginPath(); g.moveTo(tx, ty); g.lineTo(qx, qy); g.stroke(); g.setLineDash([]);
          for (let j = 1; j <= m.k + 1 && j < w.steps.length; j++) { const a = w.steps[j - 1], b = w.steps[j]; if (a.f === b.f) continue; const z = clamp((time - (w.start[j] - .55)) / .5); if (z <= 0) continue; const [x, y] = at3(b.at, a.f), [x2, y2] = at3(b.at, b.f), e = ease(z); for (const [wd, al] of [[7, .2], [2, .95]]) { g.strokeStyle = css(YELLOW, al); g.lineWidth = wd; g.beginPath(); g.moveTo(x, y); g.lineTo(lerp(x, x2, e), lerp(y, y2, e)); g.stroke(); } if (z < 1) shine(g, lerp(x, x2, e), lerp(y, y2, e), 16, YELLOW, .9); }
          way(g, at3, w, time, { r: p.slim ? 1.4 : 2.1, keepers: m.s.f ? 0 : 1, line: p.slim ? 1.8 : 2.4 });
          if (dive > 0) { const V = { s: H.s, ax: qx - HERE[0] * H.s, ay: qy - HERE[1] * H.s }; lens(g, p, V, { x: HERE[0], y: HERE[1], w: REACH, ...c, r: c.r * dive }, (L) => { net(g, L, { a: .3 }); stars(g, L, { a: .9 }); way(g, spot(L), { ...w, led: w.led.map((x, j) => (w.steps[j].f ? -1 : x)), steps: w.steps.map((s) => (s.f ? { ...s, now: [], best: [] } : s)) }, time, { r: p.slim ? 2.4 : 3.6, line: 2.4 }); star(g, ...put(L, ...HERE), p.slim ? 4 : 6, p.t); }); }
        } if (w || t < .5) star(g, qx, qy, p.slim ? 3.2 : 5, p.t, w ? 1 : 1 - t * 2);
      });
      for (const f of [0, 1, 2]) { const z = f ? ease((up[f - 1] - .5) * 2) : ease((t - .6) * 2.5); if (z < .05) continue; const [x, y] = H.at(0, .1, f); p.word('floor' + f, Math.max(p.slim ? 40 : 96, x - (p.slim ? 5 : 12)), y + 5, p.slim ? count(size(f)) : `${count(size(f))} points`, { size: small(p), weight: 650, color: PAPER, align: 'right', a: z }); }
    }

    /* no map any more: every point as far from the middle as it is from the question, measured in average distances.
       d: so many numbers count, come: the points of the map glide here, w: a search, end: how it ends, side: the picture makes room for the curves */
    function away2(p, u, { d, come = 1, w = null, end = null, side = 0, soft = 0, curve = 0, wide: at2 = 0, name = 'chance', i = HARD, time = u, alone = 0 }) {
      const slim = p.slim, e = ease(side), R = lerp(slim ? 88 : p.h * .385, slim ? 62 : Math.min(p.h * .385, p.w * .2), e), cx = lerp(p.w / 2, slim ? 80 : p.w * .262, e), cy = lerp(p.h / 2 + (slim ? 8 : 0), p.h / 2 + (slim ? 12 : 4), e), a = away(name, i, d), b = soft ? away('pattern', SOFT, DIM) : null, A = turn(name, i), B = soft ? turn('pattern', SOFT) : null, V = above(p), P = map().pts, who = soft > .5 ? ['pattern', SOFT] : [name, i];
      const place = (k) => { const r2 = (b ? lerp(a[k], b[k], soft) : a[k]) * R, t = b ? lerp(A[k], B[k], soft) : A[k], x = cx + Math.cos(t) * r2, y = cy + Math.sin(t) * r2; return come >= 1 ? [x, y] : [lerp(V.ax + P[k * 2] * V.s, x, come), lerp(V.ay + P[k * 2 + 1] * V.s, y, come)]; }, ok = ids(truth(...who)), low = Math.min(...(b && soft > .5 ? b : a)), z = ease((d - 40) / 60) * (come >= 1 ? 1 : 0);
      p.raw((g) => {
        if (come < 1) { g.globalAlpha = 1 - come; mist(g, V, 1 - come); stars(g, V, { a: 1 - come }); g.globalAlpha = 1; } if (come > .6) { g.strokeStyle = css(SUB, .55 * (come - .6) * 2.5); g.lineWidth = 1.2; g.setLineDash([5, 6]); g.beginPath(); g.arc(cx, cy, R, 0, 7); g.stroke(); g.setLineDash([]); }
        const lit = end ? [...end.known.keys()] : null, r2 = slim ? 1 : 1.6; for (let c = 0; c < 3; c++) { g.fillStyle = css([TINT[2], TINT[6], TINT[1]][c], (end || w ? .5 : .85) * Math.max(.2, come)); g.beginPath(); for (let k = c; k < MANY; k += 3) { const [x, y] = place(k); if (x < -4 || y < -4 || x > p.w + 4 || y > p.h + 4) continue; g.rect(x - r2, y - r2, r2 * 2, r2 * 2); } g.fill(); }
        if (lit) { g.fillStyle = css(PALE); g.beginPath(); for (const k of lit) { const [x, y] = place(k), q2 = slim ? 1.3 : 2; g.moveTo(x + q2, y); g.arc(x, y, q2, 0, 7); } g.fill(); } if (w) way(g, place, w, time, { r: slim ? 1.3 : 2, keepers: 0, line: slim ? 1.5 : 2 }); else if (!end && z > 0) for (const k of ok) hit(g, ...place(k), slim ? 2.4 : 3.8, z);
        if ((end || (w && time >= w.end))) { const have = new Set(ids((end || w).list)); for (const k of ok) { const [x, y] = place(k); if (have.has(k)) hit(g, x, y, slim ? 2.8 : 4.4); else miss(g, x, y, slim ? 3.6 : 5.4); } } if (alone) { g.strokeStyle = css(SUB, .8); g.lineWidth = 1.2; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + R, cy); g.stroke(); } star(g, cx, cy, slim ? 4 : 6.5, p.t, come);
        if (z > .5 && !curve && !alone) { g.strokeStyle = css(PAPER, .6); g.lineWidth = 1.2; g.beginPath(); g.moveTo(cx - low * R, cy); g.lineTo(cx - R * 1.27, cy); g.moveTo(cx + R, cy); g.lineTo(cx + R * 1.27, cy); g.stroke(); }
      });
      if (come >= 1 && !curve && !alone) { p.word('dims', slim ? 6 : 18, slim ? 22 : 44, count(d), { size: slim ? 22 : 34, weight: 750, color: PAPER }); p.word('dimw', slim ? 6 : 18, slim ? 39 : 66, 'numbers', { size: small(p), color: SUB }); if (!slim) p.word('dimv', 18, 86, 'for each point', { size: 15, color: SUB }); }
      if (z > .5 && !curve && !alone) { const X = R * 1.27 + 6; if (slim) { p.word('nearA', cx - X, cy - 3, pct(low), { size: 14, weight: 650, color: PAPER, align: 'right' }); p.word('nearB', cx - X, cy + 14, 'closest', { size: 14, color: SUB, align: 'right' }); p.word('meanA', cx + X, cy + 5, 'average', { size: 14, color: SUB }); } else { p.word('nearA', cx - X, cy - 2, `the closest one: ${pct(low)}`, { size: 15, weight: 650, color: PAPER, align: 'right' }); p.word('nearB', cx - X, cy + 18, 'of the average distance', { size: 15, color: SUB, align: 'right' }); p.word('meanA', cx + X, cy + 5, 'the average distance', { size: 15, color: SUB }); } }
      if (alone && !slim) p.word('ringm', cx + R * .53, cy - 7, 'average distance', { size: 14, color: SUB, align: 'center' });
      if (curve && e > .3) curves(p, at2, curve, soft, name);
    }
    /* recall against work: one point for every length of the list. n 1: the curve grows up to the dot, 2: both kinds of points. free: in Break it */
    function curves(p, at2, n, soft, on = 'chance', how = 'graph', free = 0) {
      const slim = p.slim, pts = (w) => LISTS.map((_, i) => { const m = mean(w, how, i); return [m.looked, m.recall * 100]; }), x = slim ? 168 : p.w * .535, w = p.w - x - (slim ? 5 : 18), top = slim ? 6 : 26, h = p.h - top - (slim ? 4 : 22), a = pts('chance'), b = pts('pattern'), low = Math.min(60, Math.floor(Math.min(a[0][1], b[0][1]) / 20) * 20), main = free ? (on === 'pattern' ? b : a) : soft > .5 ? b : a, dot = at2 < 0 ? [MANY, 100] : main[at2], ca = n === 2 && main === b ? GREY : BLUE, cb = main === b ? TEAL : GREY, sets = [[a, ca, 1], ...(n === 2 ? [[b, cb, Math.max(.15, soft)]] : [])];
      const q2 = plot(p, 'plot', x, top, w, h, { xs: [0, MANY * 1.02], ys: [low, 103], names: [slim ? 'compared' : `compared, of ${count(MANY)}`, 'recall'], tx: slim ? [[500, '500'], [1000, '1,000']] : [[250, '250'], [500, '500'], [750, '750'], [1000, '1,000']], ty: [low, (low + 100) / 2, 100].map((y) => [y, `${y}%`]), curves: sets.map(([l, color, o]) => ({ pts: l, color, a: o, to: n === 1 ? dot[0] : undefined })), dot });
      p.raw((g) => { for (const [l, c, o] of sets) { g.globalAlpha = o; g.fillStyle = css(c); for (const [u, y] of l) if ((n === 2 || u < dot[0]) && u !== dot[0]) disc(g, q2.x(u), q2.y(y), slim ? 2.6 : 4); } g.globalAlpha = 1; });
      if (n === 1 && !slim) p.word('listn', clamp(q2.x(dot[0]) + 14, x + 60, p.w - 100), Math.min(p.h - 70, q2.y(dot[1]) + 32), `list of ${LISTS[at2]}`, { size: 15, weight: 650, color: PAPER });
      if (n === 2) { const mid = (l) => { const i = how === 'cells' ? 3 : 1; return [q2.x(l[i][0]), q2.y(l[i][1])]; }, [x1, y1] = mid(a), [x2, y2] = mid(b), m = (t) => p.w - (slim ? 8 : 24) - p.text(t, small(p), 600); p.word('cA', Math.min(m('chance'), x1 + (slim ? 5 : 14)), y1 + (slim ? 24 : 26), 'chance', { size: small(p), color: main === a ? PAPER : SUB, weight: 600 }); if (soft > .5) p.word('cB', Math.min(m('patterns'), x2 + (slim ? 3 : 20)), y2 + (slim ? 20 : 26), 'patterns', { size: small(p), color: main === b ? TEAL : SUB, weight: 600 }); }
    }

    /* one vector with 768 numbers, one byte for every 8 of them, and what that means for a hundred million */
    const bars = once(() => { const d = dice(9); return Float64Array.from({ length: BIG }, () => d()); });
    function shelf(p, u) {
      const slim = p.slim, cols = 16, n = BIG / 8, lines = n / cols, x0 = slim ? 6 : 20, w = p.w - x0 * 2, gw = w / cols, H = slim ? 26 : Math.round(p.h * .125), foot = slim ? 8 : 24, low = p.h - foot - H, top = slim ? 27 : 46, rh = (low - (slim ? 28 : 44) - top) / lines, gap = slim ? 3 : 7, bw = gw - gap, bh = rh - gap, k = clamp((u - 1) / 1.8) * n, pack = ease((u - 3) / 1), B = Math.sqrt(bw * bh / 32), z = ease((u - 4.1) / 1.3);
      p.raw((g) => {
        g.fillStyle = 'rgba(28,42,57,.5)'; for (let i = 0; i < n; i++) g.fillRect(x0 + (i % cols) * gw, top + Math.floor(i / cols) * rh, bw, bh);
        for (let i = 0; i < n; i++) { const X = x0 + (i % cols) * gw, Y = top + Math.floor(i / cols) * rh, t = ease(clamp(k - i, 0, 1)); let s = 0; for (let j = 0; j < 8; j++) { const v2 = bars()[i * 8 + j]; s += v2; if (t < 1) { g.globalAlpha = 1 - t; g.fillStyle = css([lerp(52, 170, v2), lerp(92, 206, v2), lerp(140, 240, v2)]); g.fillRect(lerp(X + j * bw / 8, X + bw / 2, t), Y, bw / 8 - (slim ? .4 : 1), bh); } } if (t > 0) { const q2 = lerp(B * 1.6, B, pack), X1 = X + bw / 2 - q2 / 2, Y1 = Y + bh / 2 - q2 / 2, X2 = x0 + (i % cols) * (B + 1), Y2 = top + Math.floor(i / cols) * (B + 1); g.globalAlpha = t; g.fillStyle = css(YELLOW, .5 + .5 * s / 8); g.fillRect(lerp(X1, X2, pack), lerp(Y1, Y2, pack), q2, q2); } } g.globalAlpha = 1;
      });
      const less = w * gb(8) / gb(0), wd = lerp(w, less, z), size = slim ? 14 : 18; p.word('vec', x0, top - (slim ? 9 : 14), u < 3.2 ? `one photo: ${BIG} numbers, ${count(bytes(BIG))} bytes` : `one photo: ${bytes(BIG, 8)} bytes`, { size, weight: 650, color: PAPER });
      p.word('mem', x0, low - (slim ? 8 : 13), '100 million photos', { size, weight: 650, color: PAPER }); p.bar('memb', x0, low, w, H, { color: [28, 42, 57], r: 5 }); p.bar('mema', x0, low, Math.max(3, wd), H, { color: BLUE, r: 5, stiff: 900 }); p.word('memn', z > .5 ? x0 + less + 14 : x0 + 14, low + H / 2 + (slim ? 6 : 9), `${z > .5 ? gb(8).toFixed(1) : Math.round(gb(0))} GB`, { size: slim ? 18 : 27, weight: 750, color: PAPER });
    }

    /* ---------- break it, and the mission ---------- */
    function sandbox(p) {
      const u = real - since; if (v.world !== 'map') { const name = v.world, i = r.i; away2(p, u, { d: DIM, side: 1, name, i, w: r.steps ? r : null, end: r.steps ? null : { list: r.list, known: { keys: () => (v.how === 'all' ? Array.from({ length: MANY }, (_, k) => k) : r.open.flatMap((c) => WORLD[name]().cells().lists[c])) } }, alone: 1, time: u }); mapless(p, name); return; }
      const V = above(p), c = corner(p, q), ok = ids(r.right), l = ids(r.list), Q = () => put(V, ...q), all = v.how === 'all', n = all ? Math.round(N * clamp((u - .2) / 1.3)) : 0, over = r.steps ? u >= r.end : u > (all ? 1.5 : .7), wide2 = Math.sqrt(r.right.at(-1)[0]) * 2.1, open = v.how === 'cells' ? new Set(r.open.slice(0, Math.ceil(clamp((u - .1) / .6) * r.open.length))) : null; p.raw((g) => {
        mist(g, V, .7); stars(g, V, { a: all || !open ? .72 : 1 }); if (all) { stars(g, V, { most: n }); if (n < N) sparks(g, V, n, 200, p.slim ? 1.3 : 2); } if (open) { areas(g, V, POLYS(), { open }); for (let k = 0; k < CELLS; k++) middle(g, ...put(V, cells().mid[k * 2], cells().mid[k * 2 + 1]), p.slim ? 2 : 3); }
        if (r.steps) way(g, spot(V), r, u, { r: p.slim ? 1.3 : 1.9, keepers: 0 }); if (over) marks(g, V, l, ok, p.slim ? 1.7 : 2.5); star(g, ...Q(), p.slim ? 3.4 : 5, p.t);
        lens(g, p, V, { x: q[0], y: q[1], w: wide2, ...c }, (L) => { if (!open && !all) net(g, L, { a: .32 }); stars(g, L); if (open) areas(g, L, POLYS(), { open }); if (r.steps) way(g, spot(L), r, u, { r: p.slim ? 2.2 : 3.4, keepers: 0, line: 2.4 }); if (over) marks(g, L, l, ok, p.slim ? 3.4 : 5.2); star(g, ...put(L, ...q), p.slim ? 4 : 6, p.t); });
      }); names(p, V, open ? 0 : .8, c);
    }
    const mapless = (p, name) => curves(p, v.how === 'all' ? -1 : v.wide, 2, 1, name, v.how === 'all' ? 'graph' : v.how, 1);
    /* the photos of one customer. The others are dark */
    function customer(p) {
      const V = above(p), t = run, u = mode === 'trial' ? clock : 0, c = corner(p), w = t.w, over = mode === 'trial' && u >= w.end + .2, ok = ids(t.ok), l = ids(t.skip.list); p.raw((g) => {
        mist(g, V, .35); stars(g, V, { a: .16, may: t.may, want: 0 }); stars(g, { ...V, r: V.r * 1.25 }, { a: 1.05, may: t.may }); if (u > 0) way(g, spot(V), w, u, { r: p.slim ? 1.4 : 2.1, keepers: 0, line: p.slim ? 1.8 : 2.4 }); if (over) marks(g, V, l, ok, p.slim ? 2 : 3);
        star(g, ...put(V, ...HERE), p.slim ? 3.4 : 5, p.t); lens(g, p, V, { x: HERE[0], y: HERE[1], w: Math.min(.16, Math.sqrt(t.ok.at(-1)[0]) * 1.5), ...c }, (L) => { net(g, L, { a: .5, may: t.may, width: 1.1 }); stars(g, L, { a: .22, may: t.may, want: 0 }); stars(g, L, { may: t.may }); if (u > 0) way(g, spot(L), w, u, { r: p.slim ? 2.4 : 3.6, keepers: 0, line: 2.4 }); if (over) marks(g, L, l, ok, p.slim ? 3.4 : 5.2); star(g, ...put(L, ...HERE), p.slim ? 4 : 6, p.t); });
      }); if (over && t.found < K) { const last = w.steps.at(-1).at, [x, y] = spot(V)(last); p.tag('end', x, y - (p.slim ? 5 : 8), 'no way on', { tint: CORAL, up: 1 }); }
    }
    return scene;
  },
};

/* ---------- the front page: a small sky, one question after the other ---------- */
const tiny = once(() => { const s = sky(420, { seed: 12, loose: .3, edge: .05 }), g = new Graph(s.pts, { m: 5, seed: 4 }), d = dice(5), qs = Array.from({ length: 9 }, () => [.16 + d() * 1.68, .16 + d() * .68]); return { ...s, g, runs: qs.map((q) => { const x = g.search(q, 6, 6, { path: true }), h = Math.min(.24, 1.9 / x.steps.length); return { q, w: timed(x, { t0: .45, hop: [h, h, h], fall: 0 }) }; }) }; });
function tile() {
  let t = 0; const LAST = 4; return { tick(dt) { t += dt; }, get rest() { return true; }, draw(p) {
    const T = tiny(), { q, w } = T.runs[Math.floor(t / LAST) % T.runs.length], u = t % LAST, s = Math.min(p.w / 1.9, p.h / .92), ax = p.w / 2 - s, ay = p.h / 2 - s / 2, at = (i) => [ax + T.pts[i * 2] * s, ay + T.pts[i * 2 + 1] * s], fade = 1 - ease((u - LAST + .45) / .4); p.raw((g) => {
      g.strokeStyle = 'rgba(140,168,198,.24)'; g.lineWidth = .7; g.beginPath(); T.g.links[0].forEach((l, i) => { const [x, y] = at(i); for (const j of l) if (j > i || !T.g.links[0][j].includes(i)) { g.moveTo(x, y); g.lineTo(...at(j)); } }); g.stroke(); for (let c = 0; c < 7; c++) { g.fillStyle = css(TINT[c], .95); g.beginPath(); for (let i = 0; i < T.n; i++) if (T.home[i] === c) { const [x, y] = at(i), r = i % 5 ? .95 : 1.5; g.moveTo(x + r, y); g.arc(x, y, r, 0, 7); } g.fill(); }
      g.save(); g.globalAlpha = fade; const X = ax + q[0] * s, Y = ay + q[1] * s; if (fade > .02) { if (u < w.end + .2) way(g, at, w, u, { r: 1.4, keepers: 0, line: 1.7 }); else { way(g, at, w, 99, { r: 1.2, keepers: 0, line: 1.3 }); for (const [, i] of w.list) hit(g, ...at(i), 2.7, fade); } star(g, X, Y, 3, t, fade * ease(u / .3)); } g.restore();
    });
  } };
}
