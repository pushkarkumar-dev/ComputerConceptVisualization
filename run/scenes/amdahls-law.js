/* Amdahl's law: a crew paints a picture. One worker sets up the scene while the others wait, then everybody takes tiles. The picture, the
   rows over time, the crew and the curve all show the same run. The sums are in run/sims/crew.js. */
import { createStory, proves, played, plot, sum, badge, small } from '../kit.js';
import { clamp, lerp, ease, css, blend, count, PAPER, SUB, YELLOW, BLUE, CORAL } from '../pen.js';
import { COLS, ROWS, ONE, MOON, SHORE, RIDGES, view, job, lead, paint, total, times, tiles, paid, used, amdahl, gustafson } from '../sims/crew.js';

const num = (v) => (v >= 99.5 ? count(v) : String(Math.round(v * 10) / 10)), mins = (m) => (m && m < .995 ? `${Math.round(m * 60)} s` : `${num(m)} min`), pct = (v) => (v < .01 ? 'under 1%' : `${Math.round(v * 100)}%`), crowd = (n) => (n === 1 ? '1 worker' : `${count(n)} workers`);
/* close to the wall two more digits: 1.98 times is not 2 times */
const far = (j, v = times(j)) => { const w = lead(j) ? ONE / lead(j) : Infinity; return !j.grow && v < w && num(v) === num(w) ? (Math.floor(v * 100) / 100).toFixed(2) : num(v); };
const TILE = [58, 128, 212], WAIT = [112, 52, 46], IDLE = [86, 100, 116];

/* ---------- a run: one job, or two next to each other, on one clock ---------- */
const fresh = (o = {}) => ({ jobs: [job()], clock: 0, over: 1, pace: 0, last: 1, dot: [1, 1], span: 100, to: 100, past: [], pts: [], look: 'time', mark: 0, wall: 0, ...o });
function go(x, jobs, secs, o = {}) { Object.assign(x, { jobs: [jobs].flat().map(job), clock: 0, over: 0, mark: 0 }, o); x.pace = Math.max(...x.jobs.map(total)) / secs; x.ring('step', .3); }
function roll(x, dt) {
  x.span += (x.to - x.span) * (1 - Math.exp(-dt * 5)); if (Math.abs(x.span - x.to) < .02) x.span = x.to; if (x.over) { x.idle = (x.idle || 0) + dt; return; }
  const end = Math.max(...x.jobs.map(total)), was = x.clock, L = lead(x.jobs[0]), P = end - L, slow = was >= L && P / x.pace < .55 ? P / .55 : x.pace;      // the flash of a thousand workers lasts half a second, so that it can be seen
  x.clock = Math.min(end, was < L ? Math.min(L, was + dt * x.pace) : was + dt * slow); if (was < L && x.clock >= L) x.ring('add');
  if (x.clock >= end) { x.over = 1; x.idle = 0; x.ring('hit'); const j = x.jobs[0]; x.last = times(j); if (x.jobs.length === 1) { x.dot = [j.crew, x.last]; x.past.push(j); if (!x.pts.some(([n]) => n === j.crew)) x.pts.push([j.crew, times(j)]); } }
}
const done = (x) => x.over && x.span === x.to, is = (x, crew, min, o = {}) => x.over && x.jobs[0].crew === crew && Math.abs(total(job({ crew, ...o })) - min) < .06;
const near = (list, v) => list.reduce((b, y, i) => (Math.abs(y - v) < Math.abs(list[b] - v) ? i : b), 0), ran = (...l) => ({ past: l.map((crew) => job({ crew })), pts: l.map((crew) => [crew, times(job({ crew }))]), jobs: [job({ crew: l.at(-1) })], clock: 999, last: times(job({ crew: l.at(-1) })), dot: [l.at(-1), times(job({ crew: l.at(-1) }))] });

/* ---------- the story ---------- */
const CHAPTERS = [
  { name: 'Share the work', hook: 'One worker paints a picture in 100 minutes. Are ten workers done in ten?', live: roll, start: () => fresh(), steps: [
    { t: 'One worker', s: 'First the scene is set up: 10 minutes. Then 5,400 tiles are painted, one second each. 100 minutes in all.', do: [[0, (x) => go(x, { crew: 1 }, 6)]], until: done, is: (x) => is(x, 1, 100) && tiles(x.jobs[0]) === 5400 },
    { t: 'Two workers', s: 'Two can share the tiles, because no tile needs another one. The scene is still for one: 55 minutes, not 50.', do: [[0, (x) => go(x, { crew: 2 }, 4.4)]], until: done, is: (x) => is(x, 2, 55) },
    { t: 'Ten workers', key: 1, s: '19 minutes. The tiles shrink from 90 minutes to 9, but the scene still takes 10.', do: [[0, (x) => go(x, { crew: 10 }, 3.6)]], until: done, is: (x) => is(x, 10, 19) && paint(x.jobs[0]) === 9,
      ask: { q: 'One worker needed 100 minutes. How long do **ten** need?', options: [{ t: '10 minutes', no: 'The scene alone takes 10.' }, { t: '19 minutes' }, { t: '50 minutes', no: 'The tiles are done ten times sooner.' }], right: () => near([10, 19, 50], total(job({ crew: 10 }))) } },
    { t: 'Nine of them wait', bad: 1, s: () => `While one sets up the scene, nine stand around. You pay for ${num(paid(job({ crew: 10 })))} minutes of work and get 100.`, do: [[.2, (x) => { x.mark = 1; x.ring('no'); }]], secs: 2.8, is: () => Math.round(paid(job({ crew: 10 }))) === 190 && Math.abs(used(job({ crew: 10 })) * 190 - 100) < .1 },
  ] },
  { name: 'The wall', hook: 'Money is no problem. What do a thousand workers do for you?', live: roll, start: () => fresh({ ...ran(1, 2, 10), look: 'curve' }), steps: [
    { t: '16 workers', s: () => `16 workers are done in ${mins(total(job({ crew: 16 })))}. That is ${num(times(job({ crew: 16 })))} times faster than one.`, do: [[0, (x) => go(x, { crew: 16 }, 3)]], until: done, is: (x) => is(x, 16, 15.6) && num(x.last) === '6.4' },
    { t: 'Sixteen more', s: () => `32 workers: ${mins(total(job({ crew: 32 })))}. Sixteen more of them, and you save less than three minutes.`, do: [[0, (x) => go(x, { crew: 32 }, 3)]], until: done, is: (x) => is(x, 32, 12.8) && total(job({ crew: 16 })) - total(job({ crew: 32 })) < 3 },
    { t: 'A thousand', key: 1, s: () => `${num(times(job({ crew: 1024 })))} times. The tiles are done in ${mins(paint(job({ crew: 1024 })))}, and the scene still takes 10 minutes.`, do: [[0, (x) => go(x, { crew: 1024 }, 3.2)]], until: done, is: (x) => is(x, 1024, 10.1) && num(x.last) === '9.9',
      ask: { q: 'Now **1,024** workers. How many times faster than one worker are they?', options: [{ t: '9.9 times' }, { t: 'About 100 times', no: 'One of them still sets up the scene.' }, { t: '922 times', no: 'That would leave the scene out.' }], right: () => near([9.9, 100, 922], times(job({ crew: 1024 }))) } },
    { t: 'Look closer', key: 1, bad: 1, s: () => `Zoom in: ${pct(lead(job()) / total(job({ crew: 1024 })))} of the time is the part for one. The other 1,023 stand and wait.`, do: [[.1, (x) => { x.to = 11; x.mark = 1; x.ring('step', .8); }]], secs: 2.8, until: done, is: (x) => x.span === 11 && lead(x.jobs[0]) / total(x.jobs[0]) > .985 },
    { t: 'The wall', s: 'One worker needs 100 minutes, and 10 of them cannot be shared. 100 / 10: nobody gets past **10 times**.', do: [[.3, (x) => { x.wall = 1; x.ring('hit'); }]], secs: 2.4, is: (x) => x.wall === 1 && ONE / lead(job()) === 10 && times(job({ crew: 5400 })) < 10 },
  ] },
  { name: 'The longer bar', hook: '16 workers, and you may change one thing. What do you change?', live: roll, start: () => fresh({ ...ran(1, 2, 10, 16), look: 'time' }), steps: [
    { t: 'Two bars', s: () => `16 workers: ${mins(10)} for the scene, then ${mins(paint(job({ crew: 16 })))} for the tiles. You can halve one of the two.`, do: [[0, (x) => go(x, { crew: 16 }, 3.2, { to: 20 })]], until: done, is: (x) => is(x, 16, 15.6) },
    { t: 'The race', key: 1, s: () => `The faster scene: ${mins(total(job({ crew: 16, fast: 2 })))}. With 16 more workers it takes ${mins(total(job({ crew: 32 })))}.`, do: [[0, (x) => go(x, [{ crew: 32 }, { crew: 16, fast: 2 }], 4.6, { to: 17, span: 17 })]], until: done, is: () => total(job({ crew: 16, fast: 2 })) < total(job({ crew: 32 })),
      ask: { q: 'What helps more: **16 more workers**, or a scene that is set up **twice as fast**?', options: [{ t: '16 more workers', no: 'They only make the short bar shorter.' }, { t: 'The faster scene' }, { t: 'Both the same', no: 'The scene is the longer bar.' }], right: () => { const a = total(job({ crew: 32 })), b = total(job({ crew: 16, fast: 2 })); return Math.abs(a - b) < .1 ? 2 : +(b < a); } } },
    { t: 'With four it is the tiles', s: 'Halve the longer bar. With four workers that is the tiles: there, four more workers win.', key: 1, do: [[0, (x) => go(x, [{ crew: 8 }, { crew: 4, fast: 2 }], 4.6, { to: 36, span: 36 })]], until: done, is: () => total(job({ crew: 8 })) < total(job({ crew: 4, fast: 2 })) && paint(job({ crew: 4 })) > lead(job()) },
  ] },
  { name: 'A sharper picture', hook: 'Then why does anybody buy a machine with a thousand cores?', live: roll, start: () => fresh({ ...ran(1, 2, 4, 8, 16), look: 'both' }), steps: [
    { t: 'Why the same picture?', s: '5,400 tiles make a rough picture. With 16 workers it could have 16 times as many.', do: [[0, (x) => go(x, { crew: 16 }, 2.6)]], until: done, is: () => tiles(job({ crew: 16, grow: 1 })) === 16 * 5400 },
    { t: 'Same time, more tiles', key: 1, s: () => `${num(times(job({ crew: 16, grow: 1 })))} times. The scene did not grow, so it is ${pct(10 / (times(job({ crew: 16, grow: 1 })) * 100))} of the work now.`, do: [[0, (x) => go(x, { crew: 16, grow: 1 }, 5.4)]], until: done, is: (x) => is(x, 16, 100, { grow: 1 }) && num(x.last) === '14.5',
      ask: { q: 'Each of the 16 paints 5,400 tiles, so all need 100 minutes. How much more is that than one worker does?', options: [{ t: '6.4 times', no: 'That was the small picture.' }, { t: '14.5 times' }, { t: '16 times', no: 'The scene is set up only once.' }], right: () => near([6.4, 14.5, 16], times(job({ crew: 16, grow: 1 }))) } },
    { t: 'No wall', key: 1, s: () => `1,024 workers do ${num(times(job({ crew: 1024, grow: 1 })))} times as much. While the picture grows with the crew, there is no wall.`, do: [[0, (x) => go(x, { crew: 1024, grow: 1 }, 4)]], until: done, is: (x) => is(x, 1024, 100, { grow: 1 }) && num(x.last) === '922' },
    { t: 'Two questions', s: 'The same picture sooner: Amdahl’s law, and a wall. A bigger picture in the same time: Gustafson’s law, and none.', do: [[.3, (x) => { x.mark = 1; x.ring('step', .8); }]], secs: 2.4, is: () => amdahl(.1, 1e9) < 10 && gustafson(.1, 1e6) > 1e5 },
  ] },
];
export const story = proves(CHAPTERS);

/* ---------- the picture they paint ---------- */
const SHEETS = new Map(), SKETCH = [[[0, SHORE], [1, SHORE]], ...RIDGES.map((f) => Array.from({ length: 91 }, (_, i) => [i / 90, Math.min(SHORE, f(i / 90))])), Array.from({ length: 41 }, (_, i) => [MOON[0] + Math.sin(i * Math.PI / 20) * MOON[2] / 1.5, MOON[1] - Math.cos(i * Math.PI / 20) * MOON[2]])], STROKES = SKETCH.reduce((n, l) => n + l.length, 0);
function sheet(k) {
  if (SHEETS.has(k)) return SHEETS.get(k); const w = COLS * k, h = ROWS * k, c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), d = g.createImageData(w, h);
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) { const q = view((x + .5) / w, (y + .5) / h); d.data[i] = q[0]; d.data[i + 1] = q[1]; d.data[i + 2] = q[2]; d.data[i + 3] = 255; } g.putImageData(d, 0, 0); SHEETS.set(k, c); return c;
}
/* the sketch in yellow is the scene, the tiles are the shared work. Every worker has a piece of the picture */
function easel(p, j, clock, b) {
  const L = lead(j), k = j.grow ? clamp(Math.round(Math.sqrt(j.crew)), 1, 4) : 1, img = sheet(k), cols = COLS * k, all = cols * ROWS * k, n = Math.min(j.crew, all), drawn = L ? clamp(clock / L) : 1, part = clamp((clock - L) / paint(j)), cw = b.w / cols, ch = b.h / (ROWS * k), heads = [];
  p.raw((g) => {
    g.fillStyle = '#0A121B'; g.fillRect(b.x, b.y, b.w, b.h); g.imageSmoothingEnabled = false;
    if (part < 1) { let left = Math.ceil(drawn * STROKES), tip = null; g.strokeStyle = css(YELLOW, part ? .3 : .85); g.lineWidth = p.mini ? 1 : 1.7; for (const l of SKETCH) { if (left < 1) break; g.beginPath(); l.slice(0, left).forEach(([u, v], i) => { tip = [b.x + u * b.w, b.y + v * b.h]; if (i) g.lineTo(...tip); else g.moveTo(...tip); }); g.stroke(); left -= l.length; } if (tip && drawn < 1) heads.push([tip, YELLOW]); }
    if (part >= 1) g.drawImage(img, b.x, b.y, b.w, b.h); else if (part > 0) for (let i = 0; i < n; i++) {
      let at = Math.floor(i * all / n), d = Math.round(part * (Math.floor((i + 1) * all / n) - at)); while (d > 0) { const r = Math.floor(at / cols), c = at % cols, m = Math.min(d, cols - c); g.drawImage(img, c, r, m, 1, b.x + c * cw, b.y + r * ch, m * cw + .3, ch + .3); at += m; d -= m; } if (n <= 64 && at < all) heads.push([[b.x + (at % cols + .5) * cw, b.y + (Math.floor(at / cols) + .5) * ch], BLUE]);
    }
    if (cw > 2.6) { g.strokeStyle = 'rgba(6,11,17,.28)'; g.lineWidth = .6; g.beginPath(); for (let c = 1; c < cols; c++) { g.moveTo(b.x + c * cw, b.y); g.lineTo(b.x + c * cw, b.y + b.h); } for (let r = 1; r < ROWS * k; r++) { g.moveTo(b.x, b.y + r * ch); g.lineTo(b.x + b.w, b.y + r * ch); } g.stroke(); }
    g.strokeStyle = 'rgba(150,176,204,.5)'; g.lineWidth = 1.2; g.strokeRect(b.x - .6, b.y - .6, b.w + 1.2, b.h + 1.2);
  });
  p.raw((g) => { g.fillStyle = '#fff'; heads.forEach(([[x, y]]) => g.fillRect(x - cw * .7, y - ch * .7, cw * 1.4, ch * 1.4)); });
}

export default {
  id: 'amdahls-law', rule: 'More workers make only the shared part shorter. The part for one is your wall.', made: 'A simulation in fast motion: every tile is one second of work',
  create({ ring, mini }) {
    const st = createStory(CHAPTERS, { ring }); let v = {}, spot = [];
    const jobOf = (q) => job({ crew: q.crew, alone: q.alone, fast: q.fast || 1, grow: q.grow || 0 }), wide = (j) => (total(j) > 60 ? 100 : total(j) > 30 ? 60 : total(j) > 14 ? 30 : 14);
    /* the same run again and again */
    const again = (secs) => (x, dt) => { roll(x, dt); if (x.over && x.idle > 2.6) go(x, x.jobs, secs); };
    if (mini) { const N = [1, 4, 16, 64]; let k = 0; st.open(fresh({ jobs: [job()], over: 1, idle: 9 }), (x, dt) => { roll(x, dt); if (x.over && x.idle > .7) { go(x, { crew: N[k % 4] }, [3, 2.1, 1.6, 1.5][k % 4]); k++; } }); }

    const scene = {
      chapters: st.chapters, follow: st.follow, tick: st.tick, get rest() { return st.rest; }, close: 'Find the part that only one can do, and see how long it takes. That is your wall.',
      facts() { const x = st.x, [a, b] = x.jobs; return b ? [['More workers', mins(Math.min(x.clock, total(a)))], ['Faster scene', mins(Math.min(x.clock, total(b)))]] : [['Clock', mins(Math.min(x.clock, total(a)))], [a.grow ? 'Times as much' : 'Times faster', far(a, x.last)]]; },

      /* ---------- break it ---------- */
      lead: 'Two buttons compete: twice the workers, or a scene that is ready twice as fast.',
      knobs: [
        { kind: 'dial', id: 'crew', name: 'Workers', value: 8, list: [1, 2, 4, 8, 16, 32, 64, 128, 256, 512, 1024], show: count },
        { kind: 'dial', id: 'alone', name: 'Part for one', value: 10, list: [0, 1, 2, 5, 10, 20, 30, 50], show: (a) => `${a}%` },
        { kind: 'pick', id: 'fast', name: 'The scene is set up', value: 1, options: [[1, 'as before'], [2, '2 times faster'], [4, '4 times faster'], [8, '8 times faster']] },
        { kind: 'pick', id: 'grow', name: 'The picture', value: 0, options: [[0, 'stays the same'], [1, 'grows with the crew']] },
        { kind: 'try', name: 'A tiny part for one', what: '1%, and 128 workers', set: { alone: 1, crew: 128 } }, { kind: 'try', name: 'Half of it for one', what: '50%, and 128 workers', set: { alone: 50, crew: 128 } },
      ],
      free(q) { v = { ...q }; const j = jobOf(v); st.open(fresh({ look: 'curve', wall: 1, last: times(j), dot: [j.crew, times(j)], span: wide(j), to: wide(j) }), again(3.4)); go(st.x, j, 3.4); },
      set(q, id) { const old = v, j = jobOf(q); v = { ...q }; const x = st.x; if (old.alone !== v.alone || old.fast !== v.fast || old.grow !== v.grow) x.pts = []; x.to = wide(j); x.last = times(j); go(x, j, id === 'crew' ? 2.6 : 3.4); x.last = times(j); x.dot = [j.crew, x.last]; },
      press(id) { const j = jobOf(v), more = (d) => scene.set({ ...v, ...d }, 'crew'); if (id === 'one') return { name: 'The scene', what: `Only one worker can set it up. It takes ${mins(lead(j))}, whatever you pay for the others.`, acts: [] }; if (id === 'all') return { name: 'The tiles', what: `${count(tiles(j))} tiles, one second each. ${crowd(j.crew)} ${j.crew === 1 ? 'needs' : 'share them and need'} ${mins(paint(j))}.`, acts: [] }; return more({}); },
      tell() {
        const j = jobOf(v), T = total(j), n = j.crew, a = T - total({ ...j, crew: n * 2 }), b = T - total({ ...j, fast: j.fast * 2 }), more = n < 1024 ? [['Twice the workers', (d) => d.put('crew', n * 2)]] : [], quick = j.fast < 8 && j.alone ? [['A scene twice as fast', (d) => d.put('fast', j.fast * 2)]] : [];
        if (j.grow) return { text: `A picture that grows: ${crowd(n)} ${n === 1 ? 'does' : 'do'} **${num(times(j))} times** as much as one, in ${mins(T)}. The same picture would be done ${num(times({ ...j, grow: 0 }))} times faster.`, acts: more };
        if (!j.alone) return { text: `Nothing is for one alone, so nobody waits. ${crowd(n)}: ${mins(T)}. That is **${far(j)} times** faster, and there is no wall.`, acts: more };
        const best = Math.abs(a - b) < .05 ? 'Both would save the same' : a > b ? 'More workers would save more' : 'The faster scene would save more'; return { text: `${mins(T)}, ${j.crew > 1 || j.fast > 1 ? `**${far(j)} times** faster` : 'all by one worker'}. ${best}: ${mins(Math.max(a, .001))} with twice the workers, ${mins(b)} with a scene twice as fast.`, bad: used(j) < .2, acts: [...more, ...quick] };
      },
      meters() { const j = jobOf(v); return [['Done in', mins(total(j))], [j.grow ? 'Times as much' : 'Times faster', far(j)], ['The wall', j.grow || !j.alone ? 'none' : `${num(ONE / lead(j))} times`], ['Paid time that is work', pct(used(j)), used(j) < .5]]; },
      spots: () => spot,

      /* ---------- mission ---------- */
      mission: {
        name: 'One percent is nothing', say: 'Here only 1% of the job is for one worker. Somebody wants to buy a big crew.',
        tempt: '"One percent is nothing. So every worker we add is worth the money: n workers are nearly n times faster."', goal: 'Keep the part for one at 1% or less. Find a crew that stands and waits for **more than half** of the time you pay for.',
        knobs: [{ kind: 'dial', id: 'crew', name: 'Workers', value: 8, list: [2, 4, 8, 16, 32, 64, 128, 256, 512, 1024], show: count }, { kind: 'dial', id: 'alone', name: 'Part for one', value: 1, list: [.1, .2, .5, 1], show: (a) => `${a}%` }],
        check(q) { const j = jobOf(q), t = times(j), u = used(j); return u < .5 ? { ok: 'broken', said: `${crowd(q.crew)} are only **${num(t)} times** faster. Of ${num(paid(j))} paid minutes, 100 are work. The rest is waiting for one.` } : { ok: 'same', said: `${crowd(q.crew)} are ${num(t)} times faster. ${pct(u)} of the time you pay for is work.` }; },
        watch: (q) => `${crowd(q.crew)}, and ${q.alone}% of the job is for one of them. Watch how long the others wait.`,
        hint: 'One minute of 100 is for one worker. How many workers does it take until the other 99 minutes are done in one minute too?',
        why: '100 workers do the shared 99 minutes in one minute, and before that they have waited one minute for the scene. From there on, waiting is more than half. The smaller the part for one, the later it comes, but it comes.', breaks: { crew: 256, alone: 1 },
      },
      stand(q) { const j = jobOf(q); st.open(fresh({ jobs: [j], look: 'curve', last: 1, dot: [j.crew, times(j)], span: wide(j), to: wide(j), paid: 1 }), () => {}); },
      trial(q, instant) { const j = jobOf(q); st.play(fresh({ jobs: [j], look: 'curve', last: 1, span: wide(j), to: Math.min(wide(j), Math.max(3, total(j) * 1.3)), paid: 1 }), { do: [[0, (x) => go(x, j, 3.6)]], secs: 4.2, live: roll, until: done }, instant); },
      draw,
    };

    /* ---------- the drawing ---------- */
    /* time runs to the right, a row for each worker */
    function rows(p, k, j, clock, b, span, { lit = 0, plain = 0 } = {}) {
      const S = p.slim, M = p.mini, s = small(p), n = j.crew, L = lead(j), T = total(j), now = Math.min(clock, T), X = (m) => b.x + b.w * clamp(m / span), few = n <= 16, one = few ? Math.min(M ? 20 : S ? 34 : 104, b.h * (n < 4 ? .62 : 1) / n) : M ? 8 : S ? 17 : 27, top = few ? b.y + (b.h - one * n) / 2 : b.y, rest = few ? one * (n - 1) : b.h - one, gap = few ? Math.min(4, one * .14) : 0, pitch = few ? one : Math.max(M ? 2.4 : 3.4, rest / (n - 1)), r = Math.min(5, one * .2), lead1 = X(Math.min(now, L));
      p.raw((g) => {
        g.fillStyle = 'rgba(8,14,21,.55)'; g.fillRect(b.x, b.y, b.w, b.h); g.save(); g.beginPath(); g.rect(b.x, b.y - 2, b.w + 1, b.h + 4); g.clip();
        const bar = (x, y, w, h, c) => { if (w <= 0) return; g.fillStyle = css(c.map((q) => q * .55)); g.beginPath(); g.roundRect(x, y, w, h, Math.min(r, w / 2)); g.fill(); g.fillStyle = css(c); g.beginPath(); g.roundRect(x, y, w, h - Math.min(3, h * .12), Math.min(r, w / 2)); g.fill(); };
        if (n > 1 && lead1 > b.x) { const y = top + one, h = rest - gap; g.fillStyle = css(WAIT, lit ? .62 : .4); if (few) for (let i = 1; i < n; i++) g.fillRect(b.x, top + i * one, lead1 - b.x, one - gap); else g.fillRect(b.x, y + 1, lead1 - b.x, h - 1); g.save(); g.beginPath(); if (few) for (let i = 1; i < n; i++) g.rect(b.x, top + i * one, lead1 - b.x, one - gap); else g.rect(b.x, y + 1, lead1 - b.x, h - 1); g.clip(); g.strokeStyle = css(CORAL, lit ? .5 : .24); g.lineWidth = 1; const d = M ? 7 : 11, o = (p.t * (clock < L ? 16 : 5)) % d; g.beginPath(); for (let q = -h; q < lead1 - b.x + d; q += d) { g.moveTo(b.x + q + o, y + h); g.lineTo(b.x + q + o + h, y); } g.stroke(); g.restore(); }
        bar(b.x, top, lead1 - b.x, one - gap, YELLOW); if (now > L) { const a = X(L), w = X(now) - a; if (few) for (let i = 0; i < n; i++) bar(a, top + i * one, w, one - gap, TILE); else { bar(a, top, w, one, TILE); g.fillStyle = css(TILE); g.fillRect(a, top + one + 1, w, rest - 1); g.fillStyle = 'rgba(8,14,21,.4)'; for (let y = top + one + pitch; y < b.y + b.h; y += pitch) g.fillRect(a, y, w, Math.min(1, pitch * .25)); } }
        g.restore(); if (clock < T) { g.strokeStyle = css(PAPER, .95); g.lineWidth = M ? 1.4 : 2; g.beginPath(); g.moveTo(X(now), b.y - 3); g.lineTo(X(now), b.y + b.h + 3); g.stroke(); }
      });
      if (M) return X; const yw = lead1 - b.x, ty = top + (one - gap) / 2 + s * .36, wait = few ? rest - gap : rest, tall = one - gap > s + 5, name = [`the scene, ${mins(L)}`, 'the scene', 'scene'].find((q) => p.text(q, s, 700) < yw - 14) || '', tw = X(now) - X(L), tn = now > L && !plain ? [`tiles, ${mins(now - L)}`, 'tiles'].find((q) => p.text(q, s, 700) < tw - 18) || '' : '', mid = few ? top + one * n / 2 : b.y + b.h / 2;
      p.raw((g) => { g.font = `700 ${s}px Archivo, system-ui, sans-serif`; if (name && tall) { g.fillStyle = '#15202B'; g.fillText(name, b.x + 9, ty); } if (tn && few && tall) { g.fillStyle = '#fff'; g.textAlign = 'center'; g.fillText(tn, X(L) + tw / 2, top + Math.floor((n - 1) / 2) * one + (one - gap) / 2 + s * .36); } });
      if (tn && !(few && tall)) badge(p, tn, X(L) + tw / 2, mid, { back: TILE, ink: PAPER }); if (L && !name && top - s - 8 > b.y) p.word(k + ':one', b.x + 1, top - 8, 'the scene', { size: s, weight: 650, color: YELLOW });
      if (n > 1 && yw > 60 && wait > s + 8) { const t = n === 2 ? 'one waits' : `${count(n - 1)} wait`; badge(p, lit && !S ? `${t}: ${num((n - 1) * L)} minutes paid for nothing` : t, b.x + Math.max(yw / 2, 0), top + one + rest / 2, { back: lit ? CORAL : [62, 34, 34], ink: lit ? null : [255, 190, 178] }); }
      return X;
    }
    function axis(p, k, b, X, span) { const s = small(p) - 1, step = span > 60 ? 25 : span > 32 ? 10 : span > 16 ? 5 : span > 6 ? 2 : 1; const last = Math.floor(span / step + .001) * step, unit = `${last} min`, edge = X(last) - p.text(unit, s) - 6; for (let m = 0; m <= last; m += step) { const t = m === last ? unit : String(m), x = X(m); if (m < last && x + p.text(t, s) / 2 > edge) continue; p.word(`${k}:${m}`, x, b.y + b.h + s + 5, t, { size: s, align: m === 0 ? 'left' : m === last ? 'right' : 'center' }); } }
    /* one figure for each worker: yellow sets up the scene, blue paints, grey waits */
    function people(p, j, clock, b) {
      const n = j.crew; let c = 1, d = 0; for (let k = 1; k <= n; k++) { const q = Math.min(b.w / k, b.h / Math.ceil(n / k)); if (q > d + .01) { d = q; c = k; } } d = Math.min(d, p.slim ? 24 : 40); c = Math.min(n, Math.floor(b.w / d)); const L = lead(j), T = total(j), set = clock < L, busy = clock < T, tops = Math.ceil(n / c), x0 = b.x + d / 2, y0 = b.y + (b.h - tops * d) / 2 + d / 2;
      p.raw((g) => { for (let i = 0; i < n; i++) { const me = set ? (i ? IDLE : YELLOW) : busy ? BLUE : [118, 146, 176], on = busy && (!set || !i), x = x0 + (i % c) * d, y = y0 + Math.floor(i / c) * d + (on && d > 8 ? Math.sin(p.t * 9 + i * 1.7) * d * .05 : 0); g.fillStyle = css(me); if (d < 8) { g.fillRect(x - d * .32, y - d * .32, d * .64, d * .64); continue; } g.beginPath(); g.arc(x, y - d * .2, d * .17, 0, 7); g.fill(); g.beginPath(); g.moveTo(x - d * .29, y + d * .36); g.quadraticCurveTo(x - d * .27, y + d * .02, x, y + d * .02); g.quadraticCurveTo(x + d * .27, y + d * .02, x + d * .29, y + d * .36); g.closePath(); g.fill(); } }); if (set && clock > 0) p.light(x0, y0 - d * .1, d * .9, YELLOW, .5);
    }
    function curve(p, x, b) {
      const j = x.jobs[0], s = j.alone / 100, both = x.look === 'both' || j.grow, L = lead(j), wall = L ? ONE / L : Infinity, f = (n) => ONE / (L + (ONE - j.alone) / n), at = x.dot, S = p.slim, tx = (S ? [1, 8, 64, 1024] : [1, 4, 16, 64, 256, 1024]).map((n) => [n, count(n)]);
      if (both || !L) { const lg = Math.log10, g = plot(p, 'pb', b.x, b.y, b.w, b.h, { xs: [1, 1024], ys: [0, 3.15], log: true, tx, ty: [[0, '1'], [1, '10'], [2, '100'], [3, '1,000']], names: ['workers', both ? (S ? 'times as much' : 'times as much work in the same time') : 'times faster'], curves: [{ f: (n) => lg(f(n)), color: BLUE }, { f: (n) => lg(gustafson(s, n)), color: YELLOW, to: both && (j.grow || x.mark) ? 1024 : 1 }], dot: [at[0], lg(at[1])] }); if (both && (!S || x.mark)) { p.word('pb1', g.x(1024) - 8, g.y(1) - 8, 'the same picture', { size: small(p), align: 'right', color: BLUE }); if (j.grow || x.mark) p.word('pb2', g.x(70), g.y(lg(gustafson(s, 90))) - (S ? 0 : 6), 'a bigger picture', { size: small(p), align: 'right', color: YELLOW }); } return; }
      const most = Math.min(wall, 1024) * 1.12, ty = L ? [[0, '0'], [wall / 2, num(wall / 2)], [wall, num(wall)]] : [[0, '0'], [512, '512'], [1024, '1,024']], g = plot(p, 'pa', b.x, b.y, b.w, b.h, { xs: [1, 1024], ys: [0, most], log: true, tx, ty, names: ['workers', 'times faster'], curves: [{ f, color: BLUE, fill: 1, to: x.wall || x.paid ? 1024 : Math.max(...x.pts.map(([n]) => n), 1) }], dot: at, lines: x.wall && L ? [{ y: wall, color: YELLOW }] : [] });
      p.raw((c) => { for (const [n, t] of x.pts) { c.fillStyle = css(PAPER); c.beginPath(); c.arc(g.x(n), g.y(t), S ? 3 : 4, 0, 7); c.fill(); } }); if (x.wall && L) p.word('wall', g.x(1) + 8, g.y(wall) + small(p) + 5, `the wall: ${num(wall)} times`, { size: small(p), color: YELLOW, weight: 650 });
    }

    function draw(p) {
      const x = st.x; if (!x) return; const { w, h, slim: S, mini: M } = p, j = x.jobs[0], s = small(p); spot = [];
      if (M) { const ph = h - 18, pw = Math.min(ph * 1.5, w * .56), b = { x: 9, y: (h - pw / 1.5) / 2, w: pw, h: pw / 1.5 }; easel(p, j, x.clock, b); rows(p, 'm', j, x.clock, { x: b.x + pw + 12, y: b.y, w: w - pw - 30, h: b.h }, j.crew === 1 ? 100 : 50); return; }
      if (x.jobs.length > 1) { race(p, x); return; }
      const curveOn = x.look !== 'time', pw = S ? (curveOn ? 144 : 171) : Math.min(w * .42, (h - 176) * 1.5), ph = pw / 1.5, X0 = S ? 6 : 14, Y0 = S ? 6 : 13, rx = X0 + pw + (S ? 12 : 26), rw = w - rx - (S ? 8 : 16), rh = S ? ph - 16 : curveOn ? h * .4 : h - 58, box = { x: rx, y: Y0, w: rw, h: rh };
      easel(p, j, x.clock, { x: X0, y: Y0, w: pw, h: ph }); const X = rows(p, 'r', j, x.clock, box, x.span, { lit: x.mark && !j.grow && x.look !== 'both' }); axis(p, 'ax', box, X, x.span);
      if (x.look === 'time') { const l = x.past.filter((q) => q.crew !== j.crew && total(q) <= x.span), at = l.map(total); p.raw((g) => { g.setLineDash([4, 4]); g.strokeStyle = css(SUB, .55); g.lineWidth = 1.2; for (const m of at) { g.beginPath(); g.moveTo(X(m), box.y); g.lineTo(X(m), box.y + box.h); g.stroke(); } }); if (!S) l.forEach((q) => { const e = X(total(q)); p.word('pa' + q.crew, e - 6, box.y + s + 4, crowd(q.crew), { size: s, align: 'right' }); }); }
      const T = total(j), now = Math.min(x.clock, T), a = Math.min(now, lead(j)), c = Math.max(0, now - lead(j)), cy = Y0 + ph + (S ? 13 : 22), cw = (pw - (S ? 0 : 48)) / 3, parts = x.paid && x.over ? [['you pay for', `${num(paid(j))} min`], ['work', '100 min'], ['of it is work', pct(used(j)), { bad: used(j) < .5 ? 1 : 0, on: used(j) < .5 ? 0 : 1 }]] : x.wall && !x.paid && curveOn && x.span < 12 && j.crew === 1024 && x.look === 'curve' && x.mark ? [['one worker', '100 min'], ['for one alone', '10 min'], ['the wall', '10 times', { on: 1 }]] : [['the scene', mins(a), { warm: 0, on: now < lead(j) ? 1 : 0 }], [j.crew === 1 ? 'tiles' : `tiles, by ${count(j.crew)}`, mins(c), { heat: c && now < T ? .7 : 0 }], [x.over ? 'done in' : 'clock', mins(now), { on: x.over ? 1 : 0 }]], signs = x.paid && x.over ? ['', ''] : parts[0][0] === 'one worker' ? ['/', '='] : ['+', '='];
      if (S) { if (!curveOn) { sum(p, 'c', cy + 6, parts, signs, { w: 96, h: 43 }); people(p, j, x.clock, { x: 14, y: cy + 62, w: w - 28, h: h - cy - 70 }); } else curve(p, x, { x: 6, y: cy + 4, w: w - 14, h: h - cy - 8 }); }
      else { sum(p, 'c', cy, parts, signs, { w: cw, h: 54, gap: 24, x: X0 }); const py = cy + 74; p.word('crew', X0, py + s, crowd(j.crew), { size: s, weight: 650, color: PAPER }); people(p, j, x.clock, { x: X0, y: py + s + 7, w: pw, h: h - py - s - 16 }); if (curveOn) curve(p, x, { x: rx - 8, y: box.y + box.h + 34, w: rw + 8, h: h - box.y - box.h - 42 }); }
      const one = j.crew <= 16 ? Math.min(S ? 34 : 104, rh * (j.crew < 4 ? .62 : 1) / j.crew) : S ? 17 : 27; if (lead(j)) spot.push({ id: 'one', label: 'The scene, for one worker', x: rx, y: rh / 2 > one && j.crew <= 16 ? Y0 + (rh - one * j.crew) / 2 : Y0, w: Math.max(26, X(lead(j)) - rx), h: Math.max(24, one) }); spot.push({ id: 'all', label: 'The tiles, for everybody', x: X0, y: Y0, w: pw, h: ph });
    }
    /* two crews on one clock */
    function race(p, x) {
      const { w, h, slim: S } = p, s = small(p), foot = S ? 20 : 26, H = (h - foot) / 2, X0 = S ? 6 : 14, best = x.over ? (total(x.jobs[0]) < total(x.jobs[1]) ? 0 : 1) : -1;
      x.jobs.forEach((j, i) => {
        const y = i * H + (S ? 20 : 30), ph = H - (S ? 27 : 42), pw = ph * 1.5, b = { x: X0 + pw + (S ? 10 : 22), y, w: 0, h: ph }; b.w = w - b.x - (S ? 8 : 16); p.word('t' + i, X0, y - (S ? 6 : 9), `${crowd(j.crew)}${j.fast > 1 ? ', the scene twice as fast' : ''}`, { size: s, weight: 650, color: best === i ? YELLOW : PAPER }); easel(p, j, x.clock, { x: X0, y, w: pw, h: ph }); const X = rows(p, 'r' + i, j, x.clock, b, x.span, { plain: S || x.clock >= total(j) && X0 + pw + total(j) / x.span * b.w > w - 60 }); if (i) axis(p, 'ax', b, X, x.span);
        if (x.clock >= total(j)) badge(p, mins(total(j)), Math.min(X(total(j)) + (S ? 34 : 46), w - 40), y + ph / 2, { back: best === i || (best < 0) ? YELLOW : [150, 166, 182], size: S ? 14.5 : 19 });
      });
    }
    return scene;
  },
};
