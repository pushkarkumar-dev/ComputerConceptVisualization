/* Finding the nearest points without looking at all of them. No picture here: the same code runs in the page, in the checker and in the tests.
     exact      compares the question with every point
     Graph      HNSW as in the paper of Malkov and Yashunin, https://arxiv.org/abs/1603.09320: algorithm 1 to add a point, 2 to search one floor,
                4 to choose the links (as hnswlib does it, without putting rejected ones back), 5 to search. mL = 1 / ln(M), twice as many links on the ground floor
     Cells      k-means, then only the points of the nearest cells are compared: an inverted file, IVF
     Squeeze    product quantization in two dimensions: 16 values for x times 16 values for y, so one byte for each point
   A distance is always squared: the order stays the same. looked counts the points that were compared with the question, each of them once. */
import { dice } from '../pen.js';

/* ---------- points ---------- */
/* a map of 2 by 1, with places where many points are close to each other. spots: [x, y, width, height, turned, share] */
export const SPOTS = [[.42, .3, .15, .085, .5, 15], [.92, .22, .16, .075, -.25, 13], [1.52, .27, .17, .095, .3, 17], [.3, .74, .13, .1, -.4, 13], [.86, .7, .19, .095, .15, 17], [1.36, .72, .1, .1, 0, 11], [1.76, .7, .1, .13, .2, 12]];
const bell = (r) => Math.sqrt(-2 * Math.log(1 - r() * .9999)) * Math.cos(6.283185307 * r());
export function sky(n, { seed = 7, loose = .13, edge = .025 } = {}) {
  const r = dice(seed), pts = new Float64Array(n * 2), home = new Uint8Array(n), all = SPOTS.reduce((s, q) => s + q[5], 0);
  for (let i = 0; i < n; i++) for (;;) {
    let x, y, h = 0; if (r() < loose) { x = r() * 2; y = r(); h = -1; } else { let u = r() * all; while (u > SPOTS[h][5]) u -= SPOTS[h++][5]; const [cx, cy, w, t, a] = SPOTS[h], p = bell(r) * w, q = bell(r) * t; x = cx + p * Math.cos(a) - q * Math.sin(a); y = cy + p * Math.sin(a) + q * Math.cos(a); }
    if (x < edge || y < edge || x > 2 - edge || y > 1 - edge) continue; if (h < 0) h = SPOTS.reduce((b, q, k) => ((q[0] - x) ** 2 + (q[1] - y) ** 2 < (SPOTS[b][0] - x) ** 2 + (SPOTS[b][1] - y) ** 2 ? k : b), 0); pts[i * 2] = x; pts[i * 2 + 1] = y; home[i] = h; break;
  }
  return { pts, home, n };
}
/* points with many numbers. hidden: so many numbers decide about all of them, like the patterns in real vectors: SIFT has 128 numbers and behaves like about 22,
   other well-known sets with 100 to 784 numbers behave like 14 to 26 (table 1 of https://arxiv.org/abs/1907.07387). Without it every number is pure chance: the hardest case */
export function cloud(n, dim, { hidden = 0, seed = 5 } = {}) {
  const r = dice(seed), pts = new Float64Array(n * dim); if (!hidden || hidden >= dim) { for (let i = 0; i < pts.length; i++) pts[i] = bell(r); return pts; }
  const mix = Float64Array.from({ length: hidden * dim }, () => bell(r) / Math.sqrt(hidden)), z = new Float64Array(hidden); for (let i = 0; i < n; i++) { for (let h = 0; h < hidden; h++) z[h] = bell(r); for (let d = 0; d < dim; d++) { let s = 0; for (let h = 0; h < hidden; h++) s += z[h] * mix[h * dim + d]; pts[i * dim + d] = s; } } return pts;
}
/* how far is every point from the question, if only the first 1, 2, 3, … numbers count? One row for each point, squared */
export function growing(pts, q, dim) { const n = pts.length / dim, out = new Float64Array(n * dim); for (let i = 0; i < n; i++) for (let d = 0, s = 0; d < dim; d++) { s += (pts[i * dim + d] - q[d]) ** 2; out[i * dim + d] = s; } return out; }

/* four sums next to each other: a loop with one sum waits for itself */
function far(a, i, b, j, dim) {
  i *= dim; j *= dim; if (dim === 2) { const x = a[i] - b[j], y = a[i + 1] - b[j + 1]; return x * x + y * y; }
  let s = 0, t = 0, u = 0, v = 0; for (const e = i + dim; i < e; i += 4, j += 4) { const w = a[i] - b[j], x = a[i + 1] - b[j + 1], y = a[i + 2] - b[j + 2], z = a[i + 3] - b[j + 3]; s += w * w; t += x * x; u += y * y; v += z * z; } return s + t + u + v;
}
/* a list that stays sorted: [distance, point] with the nearest first */
const put = (l, d, i) => { let a = 0, b = l.length; while (a < b) { const m = (a + b) >> 1; if (l[m][0] < d) a = m + 1; else b = m; } l.splice(a, 0, [d, i]); return a; };

/* the k nearest, for sure. may(i): only these count */
export function exact(pts, q, k, { dim = 2, n = pts.length / dim, may = null } = {}) { const l = []; for (let i = 0; i < n; i++) { if (may && !may[i]) continue; const d = far(pts, i, q, 0, dim); if (l.length < k || d < l.at(-1)[0]) { put(l, d, i); if (l.length > k) l.pop(); } } return l; }
/* how many of the right ones are in the list? */
export const hits = (right, l) => { const s = new Set(l.map((x) => x[1])); return right.filter((x) => s.has(x[1])).length; };

/* ---------- the graph ---------- */
/* what a search on one floor remembers: the best ef points in their order, and whose neighbours it has compared already */
class Best {
  constructor(ef) { this.ef = ef; this.n = 0; this.d = new Float64Array(ef + 1); this.i = new Int32Array(ef + 1); this.open = new Uint8Array(ef + 1); }
  get worst() { return this.n < this.ef ? Infinity : this.d[this.n - 1]; }
  put(d, i, open = 0) { if (d >= this.worst) return; let k = this.n; while (k > 0 && this.d[k - 1] > d) { this.d[k] = this.d[k - 1]; this.i[k] = this.i[k - 1]; this.open[k] = this.open[k - 1]; k--; } this.d[k] = d; this.i[k] = i; this.open[k] = open; if (this.n < this.ef) this.n++; }
  next() { for (let k = 0; k < this.n; k++) if (!this.open[k]) { this.open[k] = 1; return k; } return -1; }
  get list() { return Array.from({ length: this.n }, (_, k) => [this.d[k], this.i[k]]); }
}
export class Graph {
  constructor(pts, { dim = 2, m = 5, build = 40, seed = 1, floors = true, n = pts.length / dim, wait = false } = {}) {
    Object.assign(this, { pts, dim, m, build, size: n, n: 0 }); this.roll = dice(seed); this.mL = floors ? 1 / Math.log(m) : 0; this.links = [[]]; this.top = -1; this.start = -1; this.level = new Uint8Array(n); this.seen = new Int32Array(n); this.stamp = 0; if (!wait) this.grow();
  }
  /* adds the points that are still missing, at most so many of them */
  grow(most = Infinity) { for (let k = 0; k < most && this.n < this.size; k++) this.add(this.n); return this.n === this.size; }
  most(f) { return f ? this.m : this.m * 2; }
  /* algorithm 1 */
  add(i) {
    const { pts, dim } = this, l = Math.floor(-Math.log(1 - this.roll()) * this.mL); this.level[i] = l; this.n++; while (this.links.length <= l) this.links.push([]); for (let f = 0; f <= l; f++) this.links[f][i] = [];
    if (this.start < 0) { this.start = i; this.top = l; return; } const to = (j) => far(pts, j, pts, i, dim); let near = [[to(this.start), this.start]];
    for (let f = this.top; f > l; f--) near = this.floor(to, near, 1, f);
    for (let f = Math.min(this.top, l); f >= 0; f--) {
      near = this.floor(to, near, this.build, f); const mine = this.choose(near, this.m), links = this.links[f]; links[i] = mine.map((x) => x[1]);
      for (const [d, j] of mine) { const his = links[j]; his.push(i); if (his.length > this.most(f)) links[j] = this.choose(his.map((x) => [x === i ? d : far(pts, x, pts, j, dim), x]).sort((a, b) => a[0] - b[0]), this.most(f)).map((x) => x[1]); }
    }
    if (l > this.top) { this.top = l; this.start = i; }
  }
  /* algorithm 4: a point becomes a neighbour only when it is nearer to the new one than to every neighbour chosen before. So links go in all directions */
  choose(l, m) { const { pts, dim } = this, out = []; if (l.length < m) return l; next: for (const x of l) { if (out.length >= m) break; for (const y of out) if (far(pts, x[1], pts, y[1], dim) < x[0]) continue next; out.push(x); } return out; }
  /* algorithm 2: from the points in near, find the ef nearest on this floor. It stops when all of the best ef have shown their neighbours */
  floor(to, near, ef, f, note) {
    const { seen } = this, mark = ++this.stamp, links = this.links[f], best = new Best(ef); for (const [d, i] of near) { seen[i] = mark; best.put(d, i); }
    for (let k; (k = best.next()) >= 0;) { const at = best.i[k], now = note && []; for (const e of links[at]) { if (seen[e] === mark) continue; seen[e] = mark; now?.push(e); best.put(to(e), e); } note?.(f, at, now, best); }
    return best.list;
  }
  /* the same when only some points count. strict: the others may not even be stepped on */
  sieve(to, near, ef, f, may, strict, note) {
    const seen = new Set(), todo = [], best = new Best(ef), links = this.links[f], look = (e, d) => { seen.add(e); if (d < best.worst) put(todo, d, e); if (may[e]) best.put(d, e); }; for (const [d, i] of near) look(i, d);
    while (todo.length && todo[0][0] <= best.worst) { const at = todo.shift()[1], now = []; for (const e of links[at]) if (!seen.has(e) && (!strict || may[e])) { now.push(e); look(e, to(e)); } note?.(f, at, now, best); }
    return best.list;
  }
  /* algorithm 5. path: what happened, one entry for every point that showed its neighbours. from: begin at this point on the ground floor */
  search(q, k, ef, { may = null, strict = false, from = -1, path = false } = {}) {
    const known = new Map(), steps = [], to = (i) => { let d = known.get(i); if (d === undefined) known.set(i, d = far(this.pts, i, q, 0, this.dim)); return d; };
    const note = path ? (f, at, now, best) => steps.push({ f, at, now, best: Array.from(best.i.subarray(0, best.n)), wide: best.n ? best.d[best.n - 1] : 0, looked: known.size }) : undefined, s = from >= 0 ? from : this.start; let near = [[to(s), s]];
    if (from < 0) for (let f = this.top; f > 0; f--) { const l = strict ? this.sieve(to, near, 1, f, may, true, note) : this.floor(to, near, 1, f, note); if (l.length) near = l; }
    ef = Math.max(ef, k); const l = may ? this.sieve(to, near, ef, 0, may, strict, note) : this.floor(to, near, ef, 0, note); return { list: l.slice(0, k), looked: known.size, steps, known };
  }
  /* the ground floor without the points that do not count: which island does each one stand on, and how big is it? */
  islands(may = null) { const id = new Int32Array(this.n).fill(-1), size = [], both = Array.from({ length: this.n }, () => []); this.links[0].forEach((l, i) => l.forEach((j) => { both[i].push(j); both[j].push(i); })); for (let i = 0; i < this.n; i++) { if (id[i] >= 0 || (may && !may[i])) continue; const s = size.length, todo = [i]; size.push(0); id[i] = s; while (todo.length) { const c = todo.pop(); size[s]++; for (const e of both[c]) if (id[e] < 0 && (!may || may[e])) { id[e] = s; todo.push(e); } } } return { id, size }; }
}

/* ---------- cells ---------- */
export class Cells {
  constructor(pts, k, { dim = 2, seed = 2, rounds = 12, n = pts.length / dim, keep = false } = {}) {
    const r = dice(seed), mid = new Float64Array(k * dim), taken = new Set(); while (taken.size < k) taken.add(Math.floor(r() * n)); [...taken].forEach((i, c) => { for (let d = 0; d < dim; d++) mid[c * dim + d] = pts[i * dim + d]; }); Object.assign(this, { pts, dim, k, n, mid, of: new Int32Array(n), past: keep ? [mid.slice()] : [] });
    for (let t = 0; t <= rounds; t++) { this.sort(); if (t === rounds) break; const sum = new Float64Array(k * dim), many = new Int32Array(k); for (let i = 0; i < n; i++) { many[this.of[i]]++; for (let d = 0; d < dim; d++) sum[this.of[i] * dim + d] += pts[i * dim + d]; } for (let c = 0; c < k; c++) if (many[c]) for (let d = 0; d < dim; d++) mid[c * dim + d] = sum[c * dim + d] / many[c]; if (keep) this.past.push(mid.slice()); }
    this.lists = Array.from({ length: k }, () => []); for (let i = 0; i < n; i++) this.lists[this.of[i]].push(i);
  }
  sort() { const { pts, mid, dim, k, n } = this; for (let i = 0; i < n; i++) { let b = 0, best = Infinity; for (let c = 0; c < k; c++) { const d = far(pts, i, mid, c, dim); if (d < best) { best = d; b = c; } } this.of[i] = b; } }
  /* the question is compared with every centre, then with every point in the nearest cells */
  search(q, k, probes) { const open = exact(this.mid, q, probes, { dim: this.dim }).map((x) => x[1]), l = []; let looked = this.k; for (const c of open) for (const i of this.lists[c]) { looked++; const d = far(this.pts, i, q, 0, this.dim); if (l.length < k || d < l.at(-1)[0]) { put(l, d, i); if (l.length > k) l.pop(); } } return { list: l, looked, open }; }
}

/* the borders on the map: for every middle the corners of the area that is closer to it than to any other. Cut out of the whole map, one middle after the other */
export function fields(mid, box = [0, 0, 2, 1]) {
  const k = mid.length / 2, out = []; for (let c = 0; c < k; c++) {
    let l = [[box[0], box[1]], [box[2], box[1]], [box[2], box[3]], [box[0], box[3]]]; const x = mid[c * 2], y = mid[c * 2 + 1];
    for (let o = 0; o < k && l.length; o++) { if (o === c) continue; const u = mid[o * 2], v = mid[o * 2 + 1], a = u - x, b = v - y, m = (u * u + v * v - x * x - y * y) / 2, side = (p) => p[0] * a + p[1] * b - m, next = []; for (let i = 0; i < l.length; i++) { const p = l[i], q = l[(i + 1) % l.length], s = side(p), t = side(q); if (s <= 0) next.push(p); if ((s < 0 && t > 0) || (s > 0 && t < 0)) { const f = s / (s - t); next.push([p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f]); } } l = next; }
    out.push(l);
  } return out;
}

/* ---------- smaller vectors ---------- */
/* the best k values for these numbers: k-means in one dimension */
function values(l, k) { const s = [...l].sort((a, b) => a - b); let mid = Array.from({ length: k }, (_, c) => s[Math.floor((c + .5) * s.length / k)]); for (let t = 0; t < 25; t++) { const sum = new Array(k).fill(0), many = new Array(k).fill(0); let c = 0; for (const x of s) { while (c < k - 1 && Math.abs(mid[c + 1] - x) <= Math.abs(mid[c] - x)) c++; sum[c] += x; many[c]++; } mid = mid.map((m, i) => (many[i] ? sum[i] / many[i] : m)); } return mid; }
const nearest = (l, x) => l.reduce((b, v, i) => (Math.abs(v - x) < Math.abs(l[b] - x) ? i : b), 0);
export class Squeeze {
  constructor(pts, k = 16) { this.pts = pts; this.n = pts.length / 2; const xs = [], ys = []; for (let i = 0; i < this.n; i++) { xs.push(pts[i * 2]); ys.push(pts[i * 2 + 1]); } this.x = values(xs, k); this.y = values(ys, k); this.code = Uint8Array.from({ length: this.n }, (_, i) => nearest(this.x, xs[i]) * k + nearest(this.y, ys[i])); this.k = k; }
  /* what is left of a point: the crossing that its byte stands for */
  back(i) { return [this.x[Math.floor(this.code[i] / this.k)], this.y[this.code[i] % this.k]]; }
  /* by the bytes only; again: the best so many are compared once more, with their real numbers */
  search(q, k, again = 0) { const l = []; for (let i = 0; i < this.n; i++) { const [x, y] = this.back(i); l.push([(x - q[0]) ** 2 + (y - q[1]) ** 2, i]); } l.sort((a, b) => a[0] - b[0] || a[1] - b[1]); if (!again) return l.slice(0, k); return l.slice(0, again).map(([, i]) => [far(this.pts, i, q, 0, 2), i]).sort((a, b) => a[0] - b[0]).slice(0, k); }
}
/* bytes for one vector: as it is, with 4 bytes for each number, or with one byte for every `piece` numbers */
export const bytes = (dim, piece = 0) => (piece ? dim / piece : dim * 4);
/* bytes for the links of one point: numbers of 4 bytes, twice M on the ground floor and M on every floor above, as in section 4.2.3 of the paper */
export const linkBytes = (m) => (2 * m + m / Math.log(m)) * 4;

/* comparing one question with every vector means reading all of them. Measured: 40,000 vectors with 768 numbers of 4 bytes in 6.9 ms, with a loop in C on one core of an Apple M1 Ultra */
export const SPEED = 40000 * 768 * 4 / .0069;
export const scan = (n, dim) => n * bytes(dim) / SPEED;

/* many questions, for the share of the right answers that is found on average */
export function ask(n, seed = 11) { const r = dice(seed); return Array.from({ length: n }, () => [.08 + r() * 1.84, .08 + r() * .84]); }
