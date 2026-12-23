/* One leader and two followers. The values on the right are worked out by hand from the rules in run/sims/leader.js:
   a leader sends a sign every second, silence of 10 seconds means dead, the longest list takes over, a copy arrives 1.5 seconds later (C: 2.5). */
import { Group } from '../../run/sims/leader.js';
import { dice } from '../../run/pen.js';
import scene from '../../run/scenes/leader-follower-model.js';

const N = 'Ana Ben Cem Dua Eli Fay Gil Hal Ida Jon Kim Leo Mia Noa'.split(' '), had = (l, o) => new Group(o).fill(N.slice(0, Math.max(...l)), l), names = (l) => l.map((e) => e.name).join(' '), list = (s, i) => names(s.nodes[i].log);

/* A has 7, B 6, C 5. A dies half a second later */
const dead = had([7, 6, 5]); dead.run(.5); dead.crash(0); dead.run(9.4); const before = dead.leaders().length; dead.run(.2); const next = dead.chief(), lost = names(dead.lost()), hal = dead.write(1, 'Hal').n; dead.run(3); const all = list(dead, 2); dead.start(0); dead.run(3);

/* the cable of A breaks. Both sides take orders, then it is repaired */
const cut = had([5, 5, 5]); cut.run(.5); cut.cut(0); cut.run(11); const two = cut.leaders().length; for (const [i, n] of [[0, 'Fay'], [0, 'Gil'], [1, 'Hal'], [1, 'Ida']]) cut.write(i, n); cut.run(4); const apart = cut.apart(0, 1).join(' '), told = cut.saved.length; cut.heal(); cut.run(4);

/* the same with the majority rule. A gets its last answer to a sign that it never sent, so it counts from 0: 8 seconds, then it stops */
const rule = had([5, 5, 5], { vote: true }); rule.run(.5); rule.cut(0); rule.run(7.4); const still = rule.nodes[0].lead; rule.run(.2); const stopped = !rule.nodes[0].lead; const no = rule.write(0, 'Fay'); rule.run(3); const slow = (patience, secs) => { const s = had([5, 5, 5], { vote: true, patience }); s.run(.5); s.freeze(0, secs); s.run(40); return s.changes; };
const early = had([5, 5, 5], { vote: true }); early.run(.5); early.cut(0); early.run(2); early.write(0, 'Fay'); early.run(10); early.heal(); early.run(4);

/* wild runs: orders all the time, and again and again a machine crashes, stands still or is cut off. At the end everything is repaired */
function wild(seed, o) {
  const r = dice(seed), s = new Group({ patience: [2, 5, 10][seed % 3], copy: [1.5, .5 + r() * 4, .5 + r() * 4], ...o });
  for (let k = 0; k < 40; k++) { s.run(.3 + r() * 3); const i = Math.floor(r() * 3), u = r(); if (u < .13) s.crash(i); else if (u < .3) s.nodes.forEach((x) => s.start(x.id)); else if (u < .42) { s.heal(); s.cut(i); } else if (u < .56) s.heal(); else if (u < .64) s.freeze(i, 1 + r() * 14); const l = s.leaders(); if (l.length) s.write(l[Math.floor(r() * l.length)].id, N[k % 14]); }
  s.heal(); s.nodes.forEach((x) => s.start(x.id)); s.run(60); return s;
}
const runs = (o) => Array.from({ length: 40 }, (_, i) => wild(i + 1, o)), same = (s) => !s.apart(0, 1).length && !s.apart(1, 2).length, whole = (s) => s.chief().log.every((e, i) => e.n === i + 1), plain = runs({}), vote = runs({ vote: true }), ask = runs({ back: 'ask' });

/* what is only on the leader is exactly what gets lost when it dies: 80 crashes, one every tenth of a second, with an order every 1.3 seconds */
const risky = Array.from({ length: 80 }, (_, k) => { const s = had([5, 5, 5], { copy: [3, 3, 4.5] }); let n = 5; for (let i = 0; i <= k + 20; i++) { if (i % 13 === 0) s.write(0, N[n++ % 14]); s.run(.1); } const r = s.risk(); s.crash(0); s.run(14); return [r, s.lost().length]; });

/* the mission, all 45 settings: an order is only on A from the moment when it is saved until its copy has left, half a second before it arrives */
const m = scene.create({ ring() {}, mini: false, calm: false }).mission, grid = []; for (let at = 1; at <= 8; at += .5) for (const copy of [1, 2, 3]) grid.push({ at, copy }); const gap = (q) => [0, 3, 6].some((t) => q.at >= t && q.at < t + q.copy - .5);

export default () => [
  ['nobody takes over before 10 seconds', before, 0],
  ['then B leads, it has the longest list', next.id, 1],
  ['only the order of Gil is lost', lost, 'Gil'],
  ['the next order gets the 7 again', hal, 7],
  ['C has copied everything from B', all, 'Ana Ben Cem Dua Eli Fay Hal'],
  ['A comes back and drops the order of Gil', names(dead.nodes[0].dropped) + ', ' + (list(dead, 0) === list(dead, 1)), 'Gil, true'],
  ['a broken cable gives two leaders', two, 2],
  ['the same two numbers on both sides', apart, '6 7'],
  ['nine orders were saved, and seven are left', [told, cut.chief().log.length, names(cut.lost())].join(', '), '9, 7, Fay Gil'],
  ['with a majority A leads for less than 8 seconds more, then it stops', [still, stopped].join(), 'true,true'],
  ['it refuses orders, and there were never two leaders', [no, rule.refused, rule.twice, rule.chief().id].join(), ',1,0,1'],
  ['but what it took in these seconds is lost', names(early.lost()), 'Fay'],
  ['12 seconds of silence: a change with 10 seconds of patience, none with 30', [slow(10, 12), slow(30, 12)].join(), '1,0'],
  ['what is called at risk is what gets lost, in 80 crashes', risky.filter(([a, b]) => a !== b).length + ' of 80, up to ' + Math.max(...risky.map(([a]) => a)), '0 of 80, up to 2'],
  ['40 wild runs with a majority: never two leaders', vote.filter((s) => s.twice > 0).length, 0],
  ['40 wild runs without one: two leaders in most of them', plain.filter((s) => s.twice > 0).length > 20, true],
  ['after the repairs one leader is left, all lists are the same and have no holes', [...plain, ...vote].filter((s) => s.leaders().length !== 1 || !same(s) || !whole(s)).length, 0],
  ['an old leader that only asks for what comes after its last number: lists stay different', ask.filter((s) => !same(s)).length > 20, true],
  ['mission: it breaks exactly when an order was only on A', grid.filter((q) => (m.check(q).ok === 'broken') !== gap(q)).map((q) => JSON.stringify(q)).join(), ''],
  ['mission: with copies after 1 second only two of the 15 moments break it', grid.filter((q) => q.copy === 1 && m.check(q).ok === 'broken').map((q) => q.at).join(), '3,6'],
];
