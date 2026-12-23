/* The pen every concept draws with. In every frame a scene says what should be there now. The pen moves things to where
   they belong, fades in what is new and lets go of what is gone. Colours, cells and light come from
   pushkar1005.github.io/dsa-assets/run/scene.js and system-design/src/live/stage.js. Words never glow. */

export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const ease = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
export const outBack = (t) => { t = clamp(t) - 1; return 1 + 2.2 * t * t * t + 1.2 * t * t; };
export const count = (n) => Math.round(n).toLocaleString('en-US');
/* the same dice for the page and for the checker */
export function dice(seed = 1) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export const INK = [21, 32, 43], PAPER = [236, 238, 239], SUB = [169, 180, 191], YELLOW = [255, 198, 40], BLUE = [124, 188, 255], TEAL = [96, 214, 200], CORAL = [255, 122, 102], VIOLET = [183, 156, 255], GREY = [125, 137, 148];
const FACE = [24, 36, 50], DEEP = [9, 14, 21], EDGE = [74, 88, 102], READ = [28, 74, 122], RLINE = [104, 176, 255], ONFACE = [74, 62, 22], BADFACE = [96, 38, 30];
export const css = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
export const blend = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const shine = (c) => (c[0] * .299 + c[1] * .587 + c[2] * .114) / 255;
const FONT = 'Archivo, system-ui, sans-serif', MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';

/* Two promises about every word the pen writes, whatever a scene asks for: on the screen it is never smaller than SMALL pixels, and it
   stands out from what is behind it by at least CLEAR to 1. A scene may dim a thing, but its name stays readable. */
const SMALL = 13, CLEAR = 4.6, FLOOR = [23, 40, 58], DARK = [10, 17, 25];
const LIN = Array.from({ length: 256 }, (_, v) => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; });
const lum = (c) => .2126 * LIN[clamp(c[0], 0, 255) | 0] + .7152 * LIN[clamp(c[1], 0, 255) | 0] + .0722 * LIN[clamp(c[2], 0, 255) | 0];
export const apart = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
/* how strong must this colour be over that ground? */
function strong(col, ground, a) { if (apart(blend(ground, col, a), ground) >= CLEAR) return a; let lo = a, hi = 1; for (let i = 0; i < 6; i++) { const m = (lo + hi) / 2; if (apart(blend(ground, col, m), ground) >= CLEAR) hi = m; else lo = m; } return hi; }

/* soft dots of light, one picture for each colour */
const dots = new Map();
export function glow(c) {
  const k = c.join(); if (dots.has(k)) return dots.get(k); const s = document.createElement('canvas'); s.width = s.height = 64; const g = s.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, css(blend(c, [255, 255, 255], .6))); r.addColorStop(.2, css(c, .92)); r.addColorStop(.45, css(c, .28)); r.addColorStop(1, css(c, 0)); g.fillStyle = r; g.fillRect(0, 0, 64, 64); dots.set(k, s); return s;
}

const MOVES = new Set(['x', 'y', 'w', 'h', 'x1', 'y1', 'x2', 'y2', 'bend', 'r', 'n']);      // these spring; everything else fades

export function createPen(canvas, { mini = false } = {}) {
  const g = canvas.getContext('2d'), live = new Map(); let list = [], W = 0, H = 0, D = 1, leap = true, painting = false, low = 0;      // low: the smallest size of a word, in units of the picture
  const p = { g, w: 0, h: 0, k: 1, t: 0, dt: 0, still: false, mini, slim: false, busy: true };

  /* the picture grows with the window; on a phone it is laid out again instead of made small */
  p.fit = () => {
    const r = canvas.getBoundingClientRect(); if (!r.width || !r.height) return false; const d = Math.min(2, globalThis.devicePixelRatio || 1), a = Math.round(r.width * d), b = Math.round(r.height * d);
    if (canvas.width !== a || canvas.height !== b) { canvas.width = a; canvas.height = b; leap = true; } W = r.width; H = r.height; D = d; p.slim = !mini && W < 620;
    p.k = mini ? clamp(Math.min(W / 230, H / 116), .7, 2.2) : p.slim ? clamp(Math.min(W / 356, H / 236), .94, 1.3) : clamp(Math.min(W / 880, H / 420), .72, 2.3); p.w = W / p.k; p.h = H / p.k; low = mini ? 0 : SMALL / p.k; return true;
  };
  p.jump = () => { leap = true; };
  p.begin = (dt, still = false) => { painting = false; list = []; p.dt = dt; if (!still) p.t += dt; p.still = still || leap; leap = false; };
  const put = (type, k, c, o) => { if (painting) throw new Error(`${k}: say what is there before raw() paints, not inside it`); list.push({ type, k, c, o }); };
  const W01 = ['heat', 'warm', 'on', 'dim', 'bad', 'a', 'tint'];
  const soft = (c, o) => { for (const n of W01) if (o[n] !== undefined) c[n] = +o[n]; if (o.tint) { c.tint = 1; c.tr = o.tint[0]; c.tg = o.tint[1]; c.tb = o.tint[2]; } return c; };

  /* a key cap with something on it: the building block of the DSA page */
  p.cell = (k, x, y, w, h, t, o = {}) => put('cell', k, soft({ x, y, w, h, r: o.r ?? 5, heat: 0, warm: 0, on: 0, dim: 0, bad: 0, a: 1 }, o), { t: t === undefined || t === null ? '' : String(t), ...o });
  /* a small label with a big value under it */
  p.chip = (k, x, y, w, h, name, t, o = {}) => put('chip', k, soft({ x, y, w, h, r: 6, heat: 0, warm: 0, on: 0, dim: 0, bad: 0, a: 1 }, o), { t: String(t), name, ...o });
  p.word = (k, x, y, t, o = {}) => put('word', k, soft({ x, y, a: 1 }, o), { t: String(t), ...o });
  /* a number that counts to its new value */
  p.num = (k, x, y, n, o = {}) => put('num', k, soft({ x, y, n, a: 1 }, o), o);
  p.tag = (k, x, y, t, o = {}) => put('tag', k, soft({ x, y, warm: 0, a: 1 }, o), { t: String(t), ...o });
  p.edge = (k, x1, y1, x2, y2, o = {}) => put('edge', k, soft({ x1, y1, x2, y2, bend: o.bend || 0, warm: 0, dim: 0, bad: 0, a: 1 }, o), o);
  p.plate = (k, x, y, w, h, o = {}) => put('plate', k, soft({ x, y, w, h, r: o.r ?? 10, warm: 0, dim: 0, bad: 0, a: 1 }, o), o);
  p.disc = (k, x, y, r, t, o = {}) => put('disc', k, soft({ x, y, r, heat: 0, warm: 0, on: 0, dim: 0, bad: 0, a: 1 }, o), { t: t === undefined ? '' : String(t), ...o });
  p.bar = (k, x, y, w, h, o = {}) => put('bar', k, soft({ x, y, w, h, r: o.r ?? 3, warm: 0, dim: 0, bad: 0, a: 1 }, o), o);
  /* words a scene writes itself, inside raw(): on a narrow phone and in a low window, where everything is a little smaller, they keep their 13 pixels too */
  let own = false; if (!mini && g.getTransform) for (const how of ['fillText', 'strokeText']) { const plain = g[how]; g[how] = (t, x, y, ...max) => {
    if (own && p.k < 1) { const f = g.font, size = parseFloat(/([\d.]+)px/.exec(f)?.[1]), m = g.getTransform(), z = size * Math.hypot(m.c, m.d) / D; if (z < SMALL && z > SMALL * p.k * .93) { g.font = f.replace(/[\d.]+px/, `${size * SMALL / z}px`); plain.call(g, t, x, y, ...max); g.font = f; return; } }
    plain.call(g, t, x, y, ...max);
  }; }
  /* drawn at once, not remembered */
  p.raw = (fn) => list.push({ fn });
  p.light = (x, y, r, c = BLUE, a = 1) => list.push({ fn: () => dot(x, y, r, c, a) });
  p.comet = (path, t, c = BLUE, o = {}) => list.push({ fn: () => comet(path, t, c, o) });
  /* where something is on the screen right now, while it still moves */
  p.at = (k) => live.get(k)?.c;
  p.text = (t, size, weight = 500, font) => { g.font = `${weight} ${Math.max(size, low)}px ${font === 'mono' ? MONO : FONT}`; return g.measureText(t).width; };

  function dot(x, y, r, c, a) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = a; g.drawImage(glow(c), x - r, y - r, r * 2, r * 2); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
  /* a head of light and a tail that gets thinner behind it: one shape, so it has no beads */
  function comet(path, t, c, { r = 9, tail = .16, a = 1, n = 9 } = {}) {
    if (t < 0 || t > 1.0001) return; const from = Math.max(0, t - tail), q = []; for (let i = 0; i <= n; i++) q.push(path(lerp(from, t, i / n))); const [x, y] = q[n], [x0, y0] = q[0], s = glow(c), z = r * 1.7; g.globalCompositeOperation = 'lighter';
    if (Math.hypot(x - x0, y - y0) > 2) {
      const f = g.createLinearGradient(x0, y0, x, y), side = (k) => q.map(([u, v], i) => { const [m, w] = q[Math.max(0, i - 1)], [e, d] = q[Math.min(n, i + 1)], l = Math.hypot(e - m, d - w) || 1, h = r * .34 * (i / n) * k; return [u - (d - w) / l * h, v + (e - m) / l * h]; });
      f.addColorStop(0, css(c, 0)); f.addColorStop(1, css(c, a * .8)); g.fillStyle = f; g.beginPath(); side(1).forEach(([u, v], i) => (i ? g.lineTo(u, v) : g.moveTo(u, v))); side(-1).reverse().forEach(([u, v]) => g.lineTo(u, v)); g.fill();
    }
    g.globalAlpha = a; g.drawImage(s, x - z, y - z, z * 2, z * 2); g.globalCompositeOperation = 'source-over'; g.fillStyle = css(blend(c, [255, 255, 255], .6)); g.beginPath(); g.arc(x, y, r * .3, 0, 7); g.fill(); g.globalAlpha = 1;
  }

  function move(o, c, it) {
    const dt = Math.min(.05, p.dt), K = it.o?.stiff ?? 210, damp = 2 * Math.sqrt(K) * .86;
    for (const n in c) {
      const to = c[n]; if (o.c[n] === undefined || p.still) { o.c[n] = to; o.v[n] = 0; continue; }
      if (MOVES.has(n)) { let x = o.c[n], v = o.v[n] || 0; for (let i = 0; i < 4; i++) { v += (-K * (x - to) - damp * v) * dt / 4; x += v * dt / 4; } if (Math.abs(x - to) < .02 && Math.abs(v) < .4) { x = to; v = 0; } else p.busy = true; o.c[n] = x; o.v[n] = v; }
      else { const d = to - o.c[n]; if (d) p.busy = true; o.c[n] = Math.abs(d) < .003 ? to : o.c[n] + d * (1 - Math.exp(-dt * (n === 'heat' || n === 'warm' ? (d > 0 ? 18 : 3.4) : 9))); }
    }
  }
  /* paints the frame; busy says that something is still on its way */
  p.end = () => {
    const seen = new Set(); p.busy = false;
    for (const it of list) {
      if (!it.k) continue; seen.add(it.k); let o = live.get(it.k);
      if (!o) { o = { c: {}, v: {}, in: p.still ? 1 : 0, flip: 0 }; live.set(it.k, o); if (!p.still && it.o.from) { const f = it.o.from; for (const n in it.c) o.c[n] = n in f ? f[n] : it.c[n]; if (f.quick) o.in = 1; } }
      if (o.it && o.it.o.t !== it.o.t && it.type !== 'word') o.flip = p.still ? 0 : 1; o.it = it; o.gone = false; move(o, it.c, it); o.in = p.still ? 1 : Math.min(1, o.in + p.dt * 5.5); if (o.flip) o.flip = Math.max(0, o.flip - p.dt * 5); if (o.in < 1 || o.flip) p.busy = true;
    }
    const left = []; for (const [k, o] of live) if (!seen.has(k)) { o.in -= p.dt * (o.it.o.slow ? 1.4 : 5); if (p.still || o.in <= 0) { live.delete(k); continue; } const q = o.it.o.out; if (q) { o.v.oy = (o.v.oy || 0) + p.dt * (q[1] || 0) * 7; o.c.x += (q[0] || 0) * p.dt; o.c.y += o.v.oy * p.dt; } left.push(o); p.busy = true; }
    g.setTransform(D * p.k, 0, 0, D * p.k, 0, 0); g.clearRect(0, 0, p.w + 1, p.h + 1); g.lineJoin = 'round'; g.lineCap = 'round'; g.textBaseline = 'alphabetic'; g.globalAlpha = 1; painting = true;
    for (const o of left) paint(o); for (const it of list) { if (it.fn) { g.save(); g.globalAlpha = 1; own = true; it.fn(g); own = false; g.restore(); } else paint(live.get(it.k)); } g.globalAlpha = 1; painting = false;
  };
  p.clear = () => { live.clear(); leap = true; };

  const box = (x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, Math.max(0, w), Math.max(0, h), Math.max(0, Math.min(r, w / 2, h / 2))); };
  const font = (weight, size, f) => { g.font = `${weight} ${size}px ${f === 'mono' ? MONO : FONT}`; };
  function face(c) { let f = blend(FACE, DEEP, .55 * c.dim); if (c.tint) f = blend(f, [c.tr, c.tg, c.tb], c.tint * (1 - .72 * c.dim)); f = blend(f, ONFACE, c.on * .9); f = blend(f, READ, c.heat); f = blend(f, BADFACE, c.bad); return blend(f, YELLOW, c.warm); }
  /* text that is still too wide at its smallest size gets narrower letters, around the point where it is anchored */
  function put1(t, x, y, w, max, edge) { const sx = max && w > max ? Math.max(.74, max / w) : 1; if (sx < 1) { g.save(); g.translate(x, 0); g.scale(sx, 1); g.translate(-x, 0); } if (edge) g.strokeText(t, x, y); g.fillText(t, x, y); if (sx < 1) g.restore(); }
  /* a word stands on its own dark edge, so it can be read over anything */
  function write(t, x, y, size, weight, color, align, max, f) {
    size = Math.max(size, low); font(weight, size, f); g.textAlign = align; let w = g.measureText(t).width; if (max && w > max) { size = Math.max(low, size * .7, size * max / w); font(weight, size, f); w = g.measureText(t).width; }
    g.lineWidth = size * .24; g.strokeStyle = 'rgba(6,11,17,.82)'; g.fillStyle = css(color); put1(t, x, y, w, max, true);
  }
  /* the colour and the strength of a word that belongs to a thing: lighter when it is too dark, stronger when the thing is dimmed */
  function legible(o, color, ground, a) { let col = color; for (let i = 0; i < 6 && apart(col, ground) < CLEAR; i++) col = blend(col, lum(ground) > .2 ? [0, 0, 0] : PAPER, .22); if (o.c.a >= .3) g.globalAlpha = ease(o.in) * strong(col, ground, a); return col; }
  function paint(o) {
    const c = o.c, { type, o: it } = o.it, al = ease(o.in) * c.a; if (al < .01) return; g.globalAlpha = al;
    if (type === 'cell' || type === 'disc') {
      const round = type === 'disc', speed = Math.min(1, Math.hypot(o.v.x || 0, o.v.y || 0) / 900), lift = 4 * c.warm + 2 * c.heat + 5 * speed, w = round ? c.r * 2 : c.w, h = round ? c.r * 2 : c.h, x = round ? c.x - c.r : c.x, y = (round ? c.y - c.r : c.y) - lift, rr = round ? c.r : c.r, f = face(c), pop = o.gone ? 1 : .86 + .14 * outBack(o.in), cx = x + w / 2, cy = y + h / 2;
      if (pop !== 1) { g.save(); g.translate(cx, cy); g.scale(pop, pop); g.translate(-cx, -cy); }
      if (c.heat > .04) { const s = glow([90, 165, 255]); g.globalAlpha = al * c.heat * .5; g.globalCompositeOperation = 'lighter'; g.drawImage(s, x - 26, y - 26, w + 52, h + 52); g.globalCompositeOperation = 'source-over'; g.globalAlpha = al; }
      if (it.ghost) { g.setLineDash([4, 4]); g.strokeStyle = css(it.tint || SUB, .55); g.lineWidth = 1.3; box(x, y, w, h, rr); g.stroke(); g.setLineDash([]); }
      else {
        const thick = it.flat ? 0 : it.thick ?? 4; if (thick) { g.fillStyle = css(f.map((v) => v * .5)); box(x, y + thick + lift * .6, w, h, rr); g.fill(); } g.fillStyle = css(f); box(x, y, w, h, rr); g.fill();
        g.globalAlpha = al * (1 - .5 * c.dim); g.strokeStyle = css(blend(c.tint ? blend([c.tr, c.tg, c.tb], [255, 255, 255], .25) : c.on > .5 ? YELLOW : EDGE, c.bad > .4 ? CORAL : c.warm > .3 ? YELLOW : RLINE, Math.max(c.heat, c.warm, c.bad))); g.lineWidth = it.bold ? 2.4 : 1.3; if (it.dash) g.setLineDash([4, 3.4]); box(x, y, w, h, rr); g.stroke(); g.setLineDash([]); g.globalAlpha = al;
      }
      if (it.t) {
        const bright = !it.ghost && shine(f) > .46; let s = Math.max(low, it.size ?? (round ? c.r * .8 : 18)); font(it.weight ?? 650, s, it.font); g.textAlign = 'center'; let tw = g.measureText(it.t).width; if (tw > w - 6) { s = Math.max(low, 8, s * (w - 6) / tw); font(it.weight ?? 650, s, it.font); tw = g.measureText(it.t).width; }
        const ground = it.ghost ? FLOOR : blend(FLOOR, f, c.a); let col = it.color || (bright ? INK : PAPER); const edge = !it.color && apart(col, ground) < CLEAR; if (edge) { col = PAPER; g.lineWidth = s * .2; g.strokeStyle = 'rgba(6,11,17,.6)'; }
        g.globalAlpha = al * (1 - .42 * c.dim * (1 - c.heat)) * (it.ghost ? .75 : 1); col = legible(o, col, edge ? blend(ground, DARK, .6) : ground, c.a * (1 - .42 * c.dim * (1 - c.heat)) * (it.ghost ? .75 : 1)); g.fillStyle = css(col); put1(it.t, cx, cy + s * .355 - o.flip * 5, tw, w - 3, edge); g.globalAlpha = al;
      }
      if (pop !== 1) g.restore();
      if (it.sub !== undefined && it.sub !== '') { font(500, Math.max(13, low)); g.textAlign = 'center'; g.fillStyle = css(legible(o, it.subColor || SUB, FLOOR, c.a)); g.fillText(it.sub, cx, (round ? c.y + c.r : c.y + c.h) + 18); g.globalAlpha = al; }
    } else if (type === 'chip') {
      const f = face(c), lift = 3 * c.warm; g.fillStyle = css(f.map((v) => v * .5)); box(c.x, c.y + 4, c.w, c.h, c.r); g.fill(); g.fillStyle = css(f); box(c.x, c.y - lift, c.w, c.h, c.r); g.fill(); g.strokeStyle = css(blend(c.on > .5 ? YELLOW : EDGE, c.bad > .4 ? CORAL : YELLOW, Math.max(c.warm, c.bad))); g.lineWidth = 1.3; g.stroke();
      const bright = shine(f) > .46, col = css(bright ? INK : PAPER), big = Math.max(low, it.size ?? 22), flat = c.h < 48, px = flat ? 9 : 11, wide = c.w - px * 2; font(500, Math.max(13, low)); g.textAlign = 'left'; g.fillStyle = bright ? css(INK) : css(SUB); put1(it.name, c.x + px, c.y - lift + (flat ? 15 : 19), g.measureText(it.name).width, wide);
      font(700, big); let s = big, tw = g.measureText(it.t).width; if (tw > wide) { s = Math.max(low, big * wide / tw); font(700, s); tw = g.measureText(it.t).width; } g.fillStyle = col; put1(it.t, c.x + px, c.y - lift + c.h - (flat ? 8 : 11), tw, wide);
    } else if (type === 'word') write(it.t, c.x, c.y, it.size ?? 14, it.weight ?? 500, legible(o, it.color || SUB, DARK, c.a), it.align || 'left', it.max, it.font);
    else if (type === 'num') write((it.pre || '') + (it.as || count)(c.n) + (it.post || ''), c.x, c.y, it.size ?? 24, it.weight ?? 750, legible(o, it.color || PAPER, DARK, c.a), it.align || 'left', it.max);
    else if (type === 'tag') {
      const s = Math.max(13.5, low), z = s / 13.5; font(650, s); const w = g.measureText(it.t).width + 14, x = clamp(c.x, w / 2 + 1, p.w - w / 2 - 1), up = it.up; g.fillStyle = css(blend([199, 208, 216], it.tint || YELLOW, it.tint ? 1 : c.warm)); g.beginPath(); if (up) { g.moveTo(c.x, c.y); g.lineTo(c.x - 5, c.y - 6); g.lineTo(c.x + 5, c.y - 6); } else { g.moveTo(c.x, c.y); g.lineTo(c.x - 5, c.y + 6); g.lineTo(c.x + 5, c.y + 6); } g.fill(); const y = up ? c.y - 6 - 19 * z : c.y + 6; box(x - w / 2, y, w, 19 * z, 4); g.fill();
      g.fillStyle = css(INK); g.textAlign = 'center'; g.fillText(it.t, x, y + 14 * z);
    } else if (type === 'edge') {
      const mx = (c.x1 + c.x2) / 2, my = (c.y1 + c.y2) / 2 + c.bend * 1.6; g.globalAlpha = al * (1 - .6 * c.dim); const col = blend(blend(it.tint || [120, 134, 148], YELLOW, c.warm), CORAL, c.bad), line = () => { g.beginPath(); g.moveTo(c.x1, c.y1); g.quadraticCurveTo(mx, my, c.x2, c.y2); g.stroke(); };
      if (it.cable) { g.lineWidth = 8; g.strokeStyle = 'rgba(5,10,15,.9)'; line(); g.lineWidth = 4; g.strokeStyle = c.bad > .5 ? '#3A2A2A' : '#263A4D'; line(); } g.lineWidth = (it.width ?? 1.6) + c.warm * 1.2; g.strokeStyle = css(col, it.cable ? .55 : 1); if (it.dash) g.setLineDash([5, 6]); line(); g.setLineDash([]);
      if (it.arrow) { const a = Math.atan2(c.y2 - my, c.x2 - mx); g.fillStyle = css(col); g.beginPath(); g.moveTo(c.x2, c.y2); g.lineTo(c.x2 - Math.cos(a - .42) * 10, c.y2 - Math.sin(a - .42) * 10); g.lineTo(c.x2 - Math.cos(a + .42) * 10, c.y2 - Math.sin(a + .42) * 10); g.fill(); }
    } else if (type === 'plate') {
      const f = it.fill || [10, 17, 25]; g.fillStyle = css(f, it.see ?? .62); box(c.x, c.y, c.w, c.h, c.r); g.fill(); g.strokeStyle = css(blend(blend([96, 112, 128], YELLOW, c.warm), CORAL, c.bad), .5 + .5 * Math.max(c.warm, c.bad)); g.lineWidth = 1.2 + .8 * Math.max(c.warm, c.bad); if (it.dash) g.setLineDash([5, 5]); g.stroke(); g.setLineDash([]);
      if (it.t) write(it.t, c.x + (it.pad ?? 12), c.y + 21, it.size ?? 14, 650, legible(o, it.color || PAPER, DARK, c.a), 'left', c.w - 20);
    } else if (type === 'bar') { const f = blend(blend(it.color || BLUE, YELLOW, c.warm), CORAL, c.bad); g.globalAlpha = al * (1 - .55 * c.dim); g.fillStyle = css(f); box(c.x, c.y, c.w, c.h, c.r); g.fill(); }
  }
  return p;
}

/* paths for light: straight, or with a bend like the cables */
export const line = (a, b) => (t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
export const arc = (a, b, bend = 0) => { const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + bend * 1.6]; return (t) => { const u = 1 - t; return [u * u * a[0] + 2 * u * t * m[0] + t * t * b[0], u * u * a[1] + 2 * u * t * m[1] + t * t * b[1]]; }; };
