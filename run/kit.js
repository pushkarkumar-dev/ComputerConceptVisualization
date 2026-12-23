/* Pieces that many concepts share: a story made of moments, machines and cables, parcels that travel, screens, tapes of cells, lanes over
   time, a curve with a live point, a sum of chips, lines of code. A scene uses what fits and draws the rest with the pen (run/pen.js). */
import { machine } from './machines.js';
import { clamp, lerp, ease, css, arc, blend, INK, PAPER, SUB, YELLOW, BLUE, CORAL, GREY } from './pen.js';

/* ---------- a story: chapters of steps, and every step is a few moments in time ----------
   chapter  { name, hook, start: () => state, live(x, dt)?, steps }        the state is a plain object of your own, live runs 60 times a second of the story
   step     { t, s: 'text' or (x) => 'text', key, bad, ask,
              do: [[seconds, (x) => { … }], …]     what happens, and when
              secs, until(x)                       how long it lasts at least, and what it waits for (default: the last moment + 0.8)
              live(x, dt)                          instead of the chapter's
              is(x) }                              true when the sentence is true at the end of the step. The checker asks
   Every state can x.send(from, to, 'words', { secs, tint, bad, bend, then(x), lost: 0..1, gone(x) }): a parcel in x.air that arrives by itself.
   x.t is the time of the story, x.now runs on for ever (for things that only breathe), x.ring(…) is the sound. A step ends when nothing is flying any more.
   The same dice every time: a step always starts from its chapter's beginning, played through without drawing. */
const TICK = 1 / 60;
export function createStory(chapters, { ring = () => {} } = {}) {
  let x = null, now = null, clock = 0, debt = 0, real = 0, quiet = false;
  function ready(state) { x = state; x.t = 0; x.now = real; x.air = []; x.ring = (...a) => { if (!quiet) ring(...a); }; x.send = (from, to, label = '', o = {}) => { x.air.push({ secs: .8, ...o, from, to, label, u: 0 }); }; return x; }
  const load = (s) => { now = { ...s, todo: [...(s.do || [])].sort((a, b) => a[0] - b[0]), secs: s.secs ?? Math.max(1, ...(s.do || []).map(([t]) => t + .8)) }; clock = 0; };
  const still = () => !now.todo.length && clock >= now.secs - 1e-6 && !x.air.length && !(now.until && !now.until(x));
  function beat() {
    clock += TICK; x.t += TICK; while (now.todo.length && now.todo[0][0] <= clock) now.todo.shift()[1](x);
    for (const f of [...x.air]) { f.u += TICK / f.secs; const lost = f.lost && f.u >= f.lost; if (lost || f.u >= 1) { x.air.splice(x.air.indexOf(f), 1); (lost ? f.gone : f.then)?.(x); } } now.live?.(x, TICK);
  }
  const rush = () => { quiet = true; for (let k = 0; k < 3600 && !still(); k++) beat(); quiet = false; };
  return {
    get x() { return x; }, get rest() { return !!now && !now.open && still(); },
    chapters: chapters.map((c) => ({ ...c, steps: c.steps.map((s) => ({ ...s, s: typeof s.s === 'function' ? () => s.s(x) : s.s })) })),
    follow(c, i, instant) { const ch = chapters[c]; ready(ch.start()); for (let k = 0; k < i; k++) { load({ live: ch.live, ...ch.steps[k] }); rush(); } load({ live: ch.live, ...ch.steps[i] }); if (instant) rush(); },
    /* goes on for ever: Break it, a tile on the front page */
    open(state, live) { ready(state); load({ live, secs: 0 }); now.open = true; },
    /* one run with an end: a mission. run = { do, secs, until, live } */
    play(state, run, instant) { ready(state); load(run); if (instant) rush(); },
    tick(dt) { real += dt; if (!x) return; x.now = real; debt = Math.min(debt + dt, .25); while (debt >= TICK) { debt -= TICK; if (now.open || !still()) beat(); } },
  };
}
/* a run without a picture, for an answer or a verdict: played(state, { live, until }) gives back the state at its end */
export const played = (state, run) => { const s = createStory([]); s.play(state, run, true); return s.x; };
/* export const story = proves(CHAPTERS): is the sentence of this step true when it is over? */
export const proves = (chapters) => (c, i) => { const s = createStory(chapters); s.follow(c, i, true); const f = chapters[c].steps[i].is; return f ? !!f(s.x) : null; };

/* ---------- drawing. Every function takes the pen and a key that is its own ---------- */
export const small = (p) => (p.slim ? 14 : 15);                                                       // the smallest text of a layout

/* a machine on the floor with its name under it. kind: people edge door app worker cache db files queue brain clock outside
   act 0..1 how busy it looks, pulse 0..1 just touched, hot 0..1 over its limit, fill 0..1 for a queue, off, on: a yellow ring for the one that counts */
export function unit(p, k, kind, x, y, { name, sub, z = p.mini ? .5 : p.slim ? .62 : 1.05, act = .3, pulse = 0, hot = 0, fill = 0, off = 0, on = 0, bad = 0, dim = 0, max } = {}) {
  p.disc('u' + k, x, y, 1, '', { a: 0 }); const s = p.slim ? 14 : 15.5;
  p.raw((g) => {
    const c = p.at('u' + k) || { x, y }; g.globalAlpha = dim ? .4 : 1; g.fillStyle = 'rgba(4,8,13,.5)'; g.beginPath(); g.ellipse(c.x, c.y + 3 * z, 41 * z, 20 * z, 0, 0, 7); g.fill();
    if (on || bad) { g.strokeStyle = css(bad ? CORAL : YELLOW, .95 * Math.max(on, bad)); g.lineWidth = p.mini ? 1.4 : 2.2; g.beginPath(); g.ellipse(c.x, c.y + 3 * z, 44 * z, 22 * z, 0, 0, 7); g.stroke(); }
    g.translate(c.x, c.y); g.scale(z, z); machine(g, kind, 0, 0, { t: p.t, act, pulse, off, fill, hot });
  });
  if (p.mini) return; if (name) p.word(k + ':n', x, y + 25 * z + s, name, { size: s, weight: 650, align: 'center', color: off ? GREY : PAPER, max }); if (sub) p.word(k + ':s', x, y + 25 * z + s * 2.2, sub, { size: small(p), align: 'center', color: bad ? CORAL : SUB, max });
}
/* a cable between two points. cut: nothing gets through, drawn as a gap with a cross */
export function cable(p, k, a, b, { bend = 0, cut = 0, warm = 0, dim = 0, bad = 0 } = {}) {
  p.edge(k, a[0], a[1], b[0], b[1], { bend, cable: 1, warm, dim, bad: cut ? 1 : bad }); if (!cut) return; const [x, y] = arc(a, b, bend)(.5), r = p.mini ? 4 : p.slim ? 7 : 10;
  p.raw((g) => { g.fillStyle = '#0B141D'; g.beginPath(); g.arc(x, y, r * 1.7, 0, 7); g.fill(); g.strokeStyle = css(CORAL); g.lineWidth = p.mini ? 2 : 3.4; g.lineCap = 'round'; g.beginPath(); g.moveTo(x - r * .7, y - r * .7); g.lineTo(x + r * .7, y + r * .7); g.moveTo(x + r * .7, y - r * .7); g.lineTo(x - r * .7, y + r * .7); g.stroke(); });
}
/* a padlock, shut 0..1 */
export function padlock(p, x, y, shut = 1, { z = p.mini ? .7 : 1, color = YELLOW, a = 1 } = {}) {
  p.raw((g) => { const c = shut > .5 ? color : GREY, up = (1 - shut) * 4; g.globalAlpha = a; g.translate(x, y); g.scale(z, z); g.lineCap = 'round'; for (const [col, w] of [['rgba(6,11,17,.9)', 6], [css(blend(c, [255, 255, 255], .25)), 2.8]]) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(-5, -1); g.lineTo(-5, -5 - up); g.arc(0, -5 - up, 5, Math.PI, 0); if (shut > .5) g.lineTo(5, -1); g.stroke(); } g.fillStyle = 'rgba(6,11,17,.9)'; g.beginPath(); g.roundRect(-9.5, -3.5, 19, 15, 4); g.fill(); g.fillStyle = css(c); g.beginPath(); g.roundRect(-8, -2, 16, 12, 2.6); g.fill(); g.fillStyle = css(INK); g.beginPath(); g.arc(0, 2.6, 1.9, 0, 7); g.fill(); g.fillRect(-.9, 3, 1.8, 4); });
}
/* words on a small plate that follows its thing at once */
export function badge(p, t, x, y, { back = BLUE, ink = null, a = 1, size = p.slim ? 14 : 14.5 } = {}) {
  const w = p.text(t, size, 700) + (p.slim ? 11 : 15), h = size + 8, X = clamp(x, w / 2 + 3, Math.max(w / 2 + 3, p.w - w / 2 - 3)), Y = clamp(y, h / 2 + 3, p.h - h / 2 - 3), light = (back[0] * .3 + back[1] * .59 + back[2] * .11) > 120;
  p.raw((g) => { g.globalAlpha = a; g.fillStyle = 'rgba(6,11,17,.85)'; g.beginPath(); g.roundRect(X - w / 2 - 2, Y - h / 2 - 2, w + 4, h + 4, 7); g.fill(); g.fillStyle = css(back); g.beginPath(); g.roundRect(X - w / 2, Y - h / 2, w, h, 5); g.fill(); g.fillStyle = css(ink || (light ? INK : PAPER)); g.font = `700 ${size}px Archivo, system-ui, sans-serif`; g.textAlign = 'center'; g.fillText(t, X, Y + size * .36); });
}
/* one parcel: a light, and its words if it has any. path: (0..1) => [x, y] */
export function parcel(p, path, u, label = '', { tint = BLUE, bad = 0, ink = null } = {}) { const t = ease(u), c = bad ? CORAL : tint, [x, y] = path(t); p.comet(path, t, c, { r: p.mini ? 7 : p.slim ? 9 : 13, tail: .22 }); if (label && !p.mini) badge(p, String(label), x, y, { back: c, ink }); }
/* everything in x.air. where: { name: [x, y] }; there and back do not run on top of each other, and a parcel shows its words where there is room for them */
export function air(p, x, where, { bend = 12 } = {}) {
  const taken = [], s = p.slim ? 14 : 14.5;
  for (const f of x.air) {
    const a = where[f.from], b = where[f.to]; if (!a || !b) continue; const back = a[0] > b[0] + 1 || (Math.abs(a[0] - b[0]) <= 1 && a[1] > b[1]), path = arc(a, b, (f.bend ?? bend) * (back ? -1 : 1)), w = f.label && !p.mini ? p.text(String(f.label), s, 700) + 15 : 0, [X, Y] = path(ease(f.u)), full = w && taken.some(([u, v, l]) => Math.abs(u - X) < (w + l) / 2 && Math.abs(v - Y) < s + 11);
    if (w && !full) taken.push([X, Y, w]); parcel(p, path, f.u, full ? '' : f.label, f);
  }
}
/* what somebody sees: a phone or a window with a title and a few lines. lines: 'text' or { t, color, weight } */
export function screen(p, k, x, y, w, h, title, lines = [], { on = 0, bad = 0, dim = 0 } = {}) {
  const s = small(p), pad = p.slim ? 8 : 13; p.plate(k, x, y, w, h, { fill: [18, 29, 41], see: .96, r: p.mini ? 5 : 11, warm: on, bad, a: dim ? .5 : 1 }); if (p.mini) return;
  p.bar(k + ':b', x + 1.5, y + 1.5, w - 3, s + (p.slim ? 8 : 13), { color: [30, 45, 61], r: p.slim ? 8 : 9 }); p.word(k + ':t', x + pad, y + s + (p.slim ? 3 : 6), title, { size: s, weight: 650, color: PAPER, max: w - pad * 2 });
  lines.forEach((l, i) => { const q = typeof l === 'object' ? l : { t: l }; p.word(k + ':' + i, x + pad, y + s * 2 + (p.slim ? 12 : 22) + i * s * 1.42, q.t, { size: s, color: q.color || PAPER, weight: q.weight || 500, max: w - pad * 2 }); });
}
/* a row of cells: a log, a tape, an array. items: text, or { t, k, tint, on, warm, heat, bad, dim, dash, sub }. k keeps a cell itself when it moves */
export function tape(p, k, x, y, w, h, items, { gap = p.slim ? 3 : 5, size = Math.min(19, h * .5), ...all } = {}) { items.forEach((q, i) => { const c = q !== null && typeof q === 'object' ? q : { t: q }; p.cell(k + ':' + (c.k ?? i), x + i * (w + gap), y, w, h, c.t ?? '', { size, ...all, ...c }); }); }
/* a titled area */
export function panel(p, k, x, y, w, h, title, o = {}) { p.plate(k, x, y, w, h, { see: .6, r: p.mini ? 6 : 10, ...o }); if (title && !p.mini) p.word(k + ':t', x + (p.slim ? 8 : 13), y + (p.slim ? 18 : 23), title, { size: small(p), weight: 650, color: PAPER, max: w - (p.slim ? 14 : 24) }); }
/* what the colours mean: [[words, colour], …], from left to right. Gives back the x where it ends */
export function legend(p, k, x, y, list, { size = small(p) } = {}) { list.forEach(([t, c], i) => { p.bar(`${k}:${i}b`, x, y - size * .72, size * .72, size * .72, { color: c, r: 2.5 }); p.word(`${k}:${i}`, x + size * 1.05, y, t, { size, color: SUB }); x += p.text(t, size) + size * 2.1; }); return x; }
/* how full, with a mark where it gets too much. value, limit: 0..max */
export function gauge(p, k, x, y, w, h, value, { max = 1, limit, color = BLUE, bad = 0 } = {}) { p.bar(k + ':b', x, y, w, h, { color: [24, 36, 50], r: h / 2 }); p.bar(k, x, y, Math.max(h * .6, w * clamp(value / max)), h, { color, bad, r: h / 2 }); if (limit !== undefined) { const at = x + w * clamp(limit / max); p.raw((g) => { g.strokeStyle = css(PAPER); g.lineWidth = 2; g.beginPath(); g.moveTo(at, y - 4); g.lineTo(at, y + h + 4); g.stroke(); }); } }

/* rows over time, time runs to the right. rows: [{ name, blocks: [{ from, to, t, tint, bad, dim, dash, on }], dots: [{ at, color, t }] }]
   span: [from, to]; now: later things are not there yet; ticks: [times]. Gives back x(time) and y(row) */
export function lanes(p, k, x, y, w, h, rows, { span, now = Infinity, head = p.mini ? 0 : p.slim ? 56 : 112, ticks = [], unit: u = '' } = {}) {
  const s = small(p), foot = ticks.length && !p.mini ? s + 7 : 0, rh = (h - foot) / rows.length, X = (t) => x + head + (w - head) * clamp((t - span[0]) / (span[1] - span[0])), Y = (i) => y + rh * (i + .5), bh = Math.min(rh * .66, p.slim ? 26 : 38);
  p.raw((g) => { g.lineWidth = 1; for (const t of ticks) { g.strokeStyle = 'rgba(125,137,148,.2)'; g.beginPath(); g.moveTo(X(t), y); g.lineTo(X(t), y + h - foot); g.stroke(); } rows.forEach((r, i) => { g.strokeStyle = 'rgba(125,137,148,.32)'; g.beginPath(); g.moveTo(x + head, Y(i)); g.lineTo(x + w, Y(i)); g.stroke(); }); });
  if (!p.mini) { rows.forEach((r, i) => p.word(`${k}:n${i}`, x, Y(i) + s * .36, r.name, { size: s, weight: 650, color: r.color || PAPER, max: head - 8 })); ticks.forEach((t, i) => p.word(`${k}:t${i}`, X(t), y + h - 2, `${t}${u}`, { size: s - 1, align: i === ticks.length - 1 && X(t) > x + w - 20 ? 'right' : 'center' })); }
  rows.forEach((r, i) => { (r.blocks || []).forEach((b, j) => { if (b.from >= now) return; const a = X(b.from), e = X(Math.min(b.to, now)), wide = Math.max(2, e - a - 1.5), t = b.t !== undefined && !p.mini && p.text(String(b.t), s, 650) < wide - 8 ? b.t : ''; p.cell(`${k}:${i}:${b.k ?? j}`, a, Y(i) - bh / 2, wide, bh, t, { size: s, r: 5, thick: p.mini ? 0 : 3, stiff: 2600, tint: b.tint, bad: b.bad, dim: b.dim, dash: b.dash, on: b.on }); }); for (const d of r.dots || []) if (d.at <= now) p.light(X(d.at), Y(i), p.mini ? 5 : 11, d.color || YELLOW); });
  if (now > span[0] && now < span[1]) p.raw((g) => { g.strokeStyle = css(YELLOW, .9); g.lineWidth = 2; g.beginPath(); g.moveTo(X(now), y); g.lineTo(X(now), y + h - foot); g.stroke(); }); return { x: X, y: Y };
}

/* a curve with its axes. curves: [{ f: (x) => y or pts: [[x, y], …], color, dash, fill, width, to }], dot: [x, y] the point that is live
   xs, ys: [from, to]; names: [below, above]; tx, ty: [[value, words], …]; log: the x axis in powers. Gives back X and Y */
export function plot(p, k, x, y, w, h, { xs, ys, curves = [], dot = null, names = [], tx = [], ty = [], log = false, lines = [] }) {
  const s = small(p), left = ty.length && !p.mini ? Math.max(...ty.map(([, t]) => p.text(t, s))) + 9 : 0, foot = (tx.length || names[0]) && !p.mini ? s + 8 : 0, head = names[1] && !p.mini ? s + 9 : 0, a = x + left, b = y + head, W = w - left, H = h - foot - head;
  const L = (v) => (log ? Math.log(v) : v), X = (v) => a + W * clamp((L(v) - L(xs[0])) / (L(xs[1]) - L(xs[0]))), Y = (v) => b + H - H * clamp((v - ys[0]) / (ys[1] - ys[0]), -.02, 1.02);
  p.raw((g) => {
    g.fillStyle = 'rgba(8,14,21,.5)'; g.strokeStyle = 'rgba(125,137,148,.3)'; g.lineWidth = 1; g.beginPath(); g.roundRect(a, b, W, H, 6); g.fill(); g.stroke(); g.strokeStyle = 'rgba(125,137,148,.16)'; for (const [v] of ty) { g.beginPath(); g.moveTo(a, Y(v)); g.lineTo(a + W, Y(v)); g.stroke(); } for (const [v] of tx) { g.beginPath(); g.moveTo(X(v), b); g.lineTo(X(v), b + H); g.stroke(); }
    g.save(); g.beginPath(); g.rect(a, b, W, H); g.clip();
    for (const c of curves) { const pts = c.pts || Array.from({ length: 121 }, (_, i) => { const v = log ? Math.exp(lerp(L(xs[0]), L(xs[1]), i / 120)) : lerp(xs[0], xs[1], i / 120); return [v, c.f(v)]; }), q = pts.filter(([v, z]) => Number.isFinite(z) && v <= (c.to ?? Infinity)); if (q.length < 2) continue; g.beginPath(); q.forEach(([v, z], i) => (i ? g.lineTo(X(v), Y(z)) : g.moveTo(X(v), Y(z)))); g.strokeStyle = css(c.color || BLUE, c.a ?? 1); g.lineWidth = c.width ?? (p.mini ? 2 : 2.8); g.setLineDash(c.dash ? [7, 6] : []); g.stroke(); g.setLineDash([]); if (c.fill) { g.lineTo(X(q.at(-1)[0]), b + H); g.lineTo(X(q[0][0]), b + H); g.closePath(); g.fillStyle = css(c.color || BLUE, .13); g.fill(); } }
    for (const l of lines) { g.strokeStyle = css(l.color || YELLOW, .9); g.lineWidth = 1.8; g.setLineDash([7, 6]); g.beginPath(); if (l.x !== undefined) { g.moveTo(X(l.x), b); g.lineTo(X(l.x), b + H); } else { g.moveTo(a, Y(l.y)); g.lineTo(a + W, Y(l.y)); } g.stroke(); g.setLineDash([]); } g.restore();
  });
  if (!p.mini) { ty.forEach(([v, t], i) => p.word(`${k}:y${i}`, a - 7, Y(v) + s * .35, t, { size: s, align: 'right' })); tx.forEach(([v, t], i) => p.word(`${k}:x${i}`, clamp(X(v), a + p.text(t, s) / 2, a + W - p.text(t, s) / 2), y + h - 3, t, { size: s, align: 'center' })); if (names[0]) p.word(k + ':nx', a + W, b + H - 8, names[0], { size: s, align: 'right', color: PAPER, weight: 600 }); if (names[1]) p.word(k + ':ny', a, y + s, names[1], { size: s, color: PAPER, weight: 600 }); }
  if (dot) { p.disc(k + ':d', X(dot[0]), Y(dot[1]), p.mini ? 3.4 : 6.5, '', { warm: 1, thick: 0 }); const c = p.at(k + ':d'); p.light(c?.x ?? X(dot[0]), c?.y ?? Y(dot[1]), p.mini ? 9 : 20, YELLOW, .55); } return { x: X, y: Y };
}
/* a sum in chips: parts [[name, value, { on, bad }], …] with signs between them ('×', '+', '=', '<'). In the middle of the picture unless x says otherwise */
export function sum(p, k, y, parts, signs, { w = p.slim ? 96 : 146, h = p.slim ? 43 : 54, gap = p.slim ? 20 : 32, x } = {}) {
  let at = x ?? (p.w - parts.length * w - (parts.length - 1) * gap) / 2; parts.forEach(([name, t, o = {}], i) => { if (i) p.word(`${k}:s${i}`, at - gap / 2, y + h / 2 + (p.slim ? 5 : 8), signs[i - 1], { size: p.slim ? 17 : 24, weight: 700, align: 'center', color: PAPER }); p.chip(`${k}:${i}`, at, y, w, h, name, t, { size: p.slim ? 17 : 22, ...o }); at += w + gap; });
}
/* lines of code. now: the line that has just run (hot 0..1 while it is fresh); who: { line: [[name, tint], …] } marks the threads that stand there */
export function code(p, k, x, y, w, lines, { now = -1, hot = 1, size = p.slim ? 14 : 16, pitch = size * 1.75, title, who = {} } = {}) {
  if (title) { p.word(k + ':t', x + 9, y + size, title, { size: small(p), weight: 650, color: PAPER }); y += size * 1.9; }
  lines.forEach((t, i) => { const cy = y + i * pitch + size, on = i === now; if (on) p.bar(k + ':now', x, cy - size * 1.14, w, size * 1.66, { color: [74, 62, 22], r: 5, stiff: 420, a: .35 + .65 * hot }); p.word(`${k}:${i}`, x + 9, cy, t, { size, font: 'mono', weight: on ? 700 : 500, color: on ? YELLOW : [205, 213, 221], max: w - 18 }); (who[i] || []).forEach(([n, tint], j) => p.disc(`${k}:w${n}`, x + w - 14 - j * 25, cy - size * .34, 11.5, n, { tint, size: 13, weight: 800, thick: 2, stiff: 300 })); });
  return y + lines.length * pitch;
}
/* the network is broken: a jagged red line through these points */
export function crack(p, pts, { a = 1 } = {}) {
  const q = []; pts.forEach(([x, y], i) => { if (!i) { q.push([x, y]); return; } const [u, v] = pts[i - 1], l = Math.hypot(x - u, y - v) || 1, n = Math.max(2, Math.round(l / (p.mini ? 11 : p.slim ? 17 : 26))); for (let j = 1; j <= n; j++) { const z = j === n ? 0 : (j % 2 ? 1 : -1) * (.35 + (j * 37 + i * 17) % 13 / 20) * (p.mini ? 4 : p.slim ? 6 : 10); q.push([lerp(u, x, j / n) - (y - v) / l * z, lerp(v, y, j / n) + (x - u) / l * z]); } });
  p.raw((g) => { g.globalAlpha = a; for (const [c, w] of [['rgba(6,11,17,.95)', 11], [css(CORAL, .35), 8], [css(blend(CORAL, [255, 255, 255], .25)), 2.8]]) { g.strokeStyle = c; g.lineWidth = w * (p.mini ? .5 : p.slim ? .7 : 1); g.beginPath(); q.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); } });
}
