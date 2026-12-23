/* A write every 1.5 s, number 40 at second 0. A copy that is L seconds behind has everything that is at least L seconds old. */
import { Pages, LEADER, day } from '../../run/sims/pages.js';
import { dice } from '../../run/pen.js';
import scene from '../../run/scenes/read-your-writes.js';

export default () => {
  const s = new Pages(), begin = [s.has(0), s.has(1), s.has(LEADER)]; s.run(3.2); const later = [s.has(0), s.has(1), s.has(LEADER)]; s.post(); s.run(1.2); const n = s.account, seen = [!s.missing()]; for (const to of [0, 1, LEADER]) { s.reload(to); s.run(1.1); seen.push(!s.missing()); }
  /* you ask with your number: the reload waits until copy B has it */
  const w = new Pages({ lag: [6, 3], rule: 'number' }); w.post(); w.run(1.05); w.reload(); w.run(6); const [r] = w.reads;
  /* random delays, random moments: what a copy has is what is old enough, and it never has a hole */
  const d = dice(5); let holes = 0, wrong = 0, back = 0, over = 0, early = 0; for (let k = 0; k < 40; k++) {
    const lag = [.2 + d() * 9, .2 + d() * 9], q = new Pages({ lag, gap: .4 + d() * 2 }); q.run(2 + d() * 14); q.copies.forEach((c) => { const old = [...q.log.values()].filter((e) => e.at + c.lag <= q.t - .03).at(-1)?.n ?? 0, most = [...q.log.values()].filter((e) => e.at + c.lag <= q.t + .03).at(-1)?.n ?? 0; if (c.has < old || c.has > most) holes++; });
    const o = { lag, secs: 40, seed: k }; if (day({ ...o, rule: 'number' }).miss) wrong++; if (day({ ...o, rule: 'same' }).back) back++; const l = day({ ...o, rule: 'leader', lag: lag.map((v) => v / 5) }).miss; if (l) over++; if (day({ ...o, rule: 'leader', lag: [4, 4] }).miss) early++;
  }
  const m = scene.create({ ring() {} }).mission, go = (a, b, dies = 0) => m.check({ a, b, dies }).ok;
  return [
    ['at second 0: 40 is new, 36 is 6 s old, 39 is 1.5 s old', begin, [36, 39, 40]], ['3.2 s later the leader has two more, and both copies have moved by two or three', later, [38, 41, 42]],
    ['your comment is the next number', n, 43], ['on the page after the post, not from copy A, from copy B, from the leader', seen, [true, false, true, true]],
    ['a reload 0.05 s after the answer: there at 1.55, copy B has it at 3.5, so it waits 1.95 s', [r.ok, r.from, Math.round(r.wait * 100) / 100], [true, 1, 1.95]],
    ['40 random copies have what is old enough and nothing else', holes, 0], ['whoever asks with his number never misses his comment', wrong, 0], ['one copy for good: two reloads never go back in time', back, 0], ['two seconds are enough for copies that are less than 2 s behind', over, 0], ['and not enough for 4 s', early, 40],
    ['the mission: fast copy, slow copy, dead copy, dead copy with a fast twin', [go(.5, 1), go(8, 1), go(.5, 8, 1), go(.5, .5, 1)], ['same', 'broken', 'broken', 'same']],
  ];
};
