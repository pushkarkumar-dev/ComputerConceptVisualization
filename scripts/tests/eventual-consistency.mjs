/* The rumor, against the numbers of Demers and others (1987): push needs about log2(n) + ln(n) rounds, and a copy that stops after
   one, two or three useless talks leaves about 18, 4 and 1 percent of 1,000 copies without the news. */
import { Rumor, spread, residue } from '../../run/sims/rumor.js';
import { dice } from '../../run/pen.js';
import scene from '../../run/scenes/eventual-consistency.js';

export default () => {
  const t24 = spread(24, 15), t1000 = spread(1000, 1), near = (v, w, d) => Math.abs(v - w) <= d, left = [1, 2, 3].map((k) => residue(400, k, 5)[0]);
  /* random days: lost messages, a cut that heals, writes at any copy, slow clocks. When the writing stops and everybody compares, all end up the same, on the newest stamp */
  const d = dice(8); let apart = 0, wrong = 0, bothLost = 0, bothAgree = 0;
  for (let k = 0; k < 24; k++) {
    const both = k % 2 === 1, s = new Rumor({ n: 5 + Math.floor(d() * 14), loss: d() * .6, stop: 1 + Math.floor(d() * 2), compare: 1.5, both, seed: k }), step = 1 / 20; s.copies.forEach((c) => { c.skew = (d() - .5) * 6; });
    for (let j = 0; j < 6; j++) { if (j === 2) s.cut([0, 1]); if (j === 4) s.cut([]); s.write(Math.floor(d() * s.n), `line ${j}`); s.run(d() * 3, step); } s.cut([]); s.loss = 0; s.run(40, step);
    if (!s.agree) apart++; if (!both && s.copies[0].has[0] !== s.newest) wrong++;
    /* keeping both: what is left was never replaced by somebody who had seen it, and nothing else is missing */
    if (both) { const over = new Set(s.all.flatMap((v) => v.over)), should = s.all.map((v) => v.id).filter((v) => !over.has(v)); if (!s.agree) bothAgree++; if (JSON.stringify(s.copies[0].has) !== JSON.stringify(should)) bothLost++; }
  }
  const m = scene.create({ ring() {} }).mission, go = (off, gap) => m.check({ off, gap }).ok;
  return [
    ['24 copies: log2 + ln is 7.8, and a bit', near(t24, 7.8, 1.8), true], ['1,000 copies: log2 + ln is 16.9, and a bit', near(t1000, 16.9, 4), true], ['40 times as many copies, less than 3 times as long', t1000 / t24 < 3, true],
    ['who never hears of it: 18, 4, 1 percent in the paper', [near(left[0], .18, .06), near(left[1], .037, .03), near(left[2], .011, .015)], [true, true, true]],
    ['24 random days: all end up the same', apart, 0], ['on the newest time stamp', wrong, 0], ['keeping both: all agree', bothAgree, 0], ['and nothing is lost that nobody replaced', bothLost, 0],
    ['the mission: right clock, 5 s slow after 2 s, 1 s slow after 2 s, 3 s slow after 4 s, fast clock', [go(0, 2), go(-5, 2), go(-1, 2), go(-3, 4), go(5, 2)], ['same', 'broken', 'same', 'same', 'same']],
  ];
};
