/* A crew paints a picture. First one worker sets up the scene, and nobody can help. Then the picture is cut into tiles, one second of work
   each, and everybody takes tiles until none is left. Times are in minutes. One worker needs 100: that is the measure for all the others. */
export const COLS = 90, ROWS = 60, ONE = 100;                                                               // 5,400 tiles are 90 minutes of work

/* alone: minutes of the 100 that only one can do. fast: the scene is set up so many times faster. grow: a picture for every worker instead of one for all */
export const job = (o = {}) => ({ crew: 1, alone: 10, fast: 1, grow: 0, ...o });
export const lead = (j) => j.alone / j.fast, tiles = (j) => Math.round((ONE - j.alone) * 60) * (j.grow ? j.crew : 1);
/* the last tile is ready when the worker with the most tiles is ready */
export const paint = (j) => Math.ceil(tiles(j) / j.crew) / 60, total = (j) => lead(j) + paint(j);
/* how many times faster than one worker, or with a picture that grows: how many times as much work in the time it takes */
export const times = (j) => (j.grow ? (j.alone + tiles(j) / 60) / total(j) : ONE / total(j));
/* the minutes you pay for, and the part of them in which somebody works */
export const paid = (j) => j.crew * total(j), used = (j) => (lead(j) + tiles(j) / 60) / paid(j);
/* the two laws. s: the part for one, 0..1 */
export const amdahl = (s, n) => 1 / (s + (1 - s) / n), gustafson = (s, n) => s + (1 - s) * n;

/* the same once more, step by step: everybody takes the next tile from the pile when the last one is ready. For the tests */
export function byHand(j) {
  let pile = tiles(j); const free = Array(j.crew).fill(lead(j) * 60); let end = lead(j) * 60;
  while (pile > 0) { let k = 0; for (let i = 1; i < free.length; i++) if (free[i] < free[k]) k = i; free[k] += 1; pile--; end = Math.max(end, free[k]); } return end / 60;
}

/* ---------- what they paint: a lake at night. u, v: 0..1 from the left and from the top ---------- */
const mix = (a, b, t) => [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * Math.max(0, Math.min(1, t))), spike = (x) => 1 - Math.abs(((x % 2) + 2) % 2 - 1);
export const MOON = [.7, .235, .085], SHORE = .73;
const hill = (base, high, f, s) => (u) => base - high * (.62 * spike(u * f + s) + .24 * spike(u * f * 2.7 + s * 3.1) + .1 * spike(u * f * 6.3 + s * 5.7) + .05 * spike(u * f * 17 + s));
export const RIDGES = [hill(.7, .36, 2.3, .55), hill(.735, .25, 3.1, 1.32), hill(.76, .13, 4.7, .2)];
const STONE = [[[92, 108, 168], [58, 74, 128]], [[52, 76, 122], [32, 52, 92]], [[22, 42, 66], [14, 28, 46]]];
function land(u, v) {
  const [mx, my, mr] = MOON, d = Math.hypot((u - mx) * 1.5, v - my); for (let i = 2; i >= 0; i--) { const top = RIDGES[i](u); if (v > top) { const a = u - (v - top) * .55, lit = Math.max(0, RIDGES[i](a + .03) - RIDGES[i](a)) * 9 * (1 - i * .3); return mix(mix(STONE[i][0], STONE[i][1], (v - top) / .22), [178, 196, 236], Math.min(.42, lit) * Math.max(0, 1 - (v - top) / .2)); } }
  if (d < mr) return mix([255, 246, 214], [236, 214, 168], spike(u * 41) * spike(v * 37) * .8); let c = v < .4 ? mix([14, 24, 58], [40, 62, 128], v / .4) : mix([40, 62, 128], [150, 176, 226], (v - .4) / .3);
  const p = u * 90, q = v * 60, n = Math.abs(Math.sin(Math.floor(p) * 127.1 + Math.floor(q) * 311.7) * 43758.5) % 1; if (n > .985 && v < .42 && Math.hypot(p % 1 - .5, q % 1 - .5) < .3) c = mix(c, [236, 242, 255], .8); return mix(c, [255, 232, 186], .85 * Math.exp(-(d - mr) * 13));
}
/* the lake shows it all once more, upside down and broken by the waves */
export function view(u, v) {
  if (v <= SHORE) return land(u, v); const d = v - SHORE, w = Math.sin(v * 190 + Math.sin(u * 31) * 1.6), c = mix(land(u + w * (.004 + d * .04), SHORE - d * 1.7 - .004), [18, 34, 66], .34 + d), path = Math.max(0, 1 - Math.abs(u - MOON[0]) * (17 - d * 34)); return mix(c, [255, 236, 190], path * (.35 + .4 * w));
}
