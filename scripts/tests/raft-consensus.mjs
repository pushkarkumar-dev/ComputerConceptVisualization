/* Raft: random crashes, cuts and writes. The safety rules of the paper must hold in every run, and must fail when one rule is taken away. */
import { Raft } from '../../run/sims/raft.js';
import { cases } from '../../run/scenes/raft-consensus.js';
import { dice } from '../../run/pen.js';
const ALL = { check: true, keep: true, own: true, empty: true };
function chaos(seed, rules = ALL, { n = 5, delay = [10, 120], ms = 9000, gap = 120 } = {}) {
  const r = new Raft({ n, seed, delay, rules }), d = dice(seed * 7919 + 13); let w = 0, unlike = 0;
  for (let t = 0; t < ms; t += gap) {
    r.run(gap); const x = d(), i = Math.floor(d() * n); if (x < .1) r.crash(i); else if (x < .3) r.start(i); else if (x < .36) r.cut(Array.from({ length: n }, (_, k) => k).filter(() => d() < .4)); else if (x < .5) r.heal(); else if (x < .9) for (const l of r.leaders()) r.write(l.id, `v${++w}`);
    // the same place with the same term: then everything before it is the same too
    for (const a of r.servers) for (const b of r.servers) if (a.id < b.id) for (let k = Math.min(a.log.length, b.log.length) - 1; k >= 0; k--) if (a.log[k].term === b.log[k].term) { for (let q = 0; q <= k; q++) if (a.log[q].term !== b.log[q].term || a.log[q].value !== b.log[q].value) unlike++; break; }
  }
  r.heal(); for (let i = 0; i < n; i++) r.start(i); r.run(3000); const c = r.chief(); if (c) { r.write(c.id, 'last'); r.run(600); }
  return { two: r.broken.filter((b) => b.kind === 'two').length, lost: r.broken.filter((b) => b.kind !== 'two').length, unlike, alive: r.saved.at(-1)?.value === 'last' };
}
function many(runs, rules, o) { const s = { two: 0, lost: 0, unlike: 0, dead: 0 }; for (let i = 1; i <= runs; i++) { const x = chaos(i, rules, o); s.two += x.two > 0; s.lost += x.lost > 0; s.unlike += x.unlike > 0; s.dead += !x.alive; } return s; }
/* how many servers may be down, and a write is still saved? By hand: 3 servers 1, 4 servers 1, 5 servers 2, 7 servers 3 */
function spare(n) { let ok = 0; for (let down = 1; down < n; down++) { const r = new Raft({ n, seed: 3 }); r.run(2000); for (let i = 0, k = 0; k < down; i++) if (!r.servers[i].lead && r.servers[i] !== r.chief()) { r.crash(i); k++; } r.run(1500); const c = r.chief(); if (!c) break; r.write(c.id, 'x'); r.run(800); if (r.saved.at(-1)?.value !== 'x') break; ok = down; } return ok; }
export default () => [
  ['200 random runs: two leaders in one term, saved entries lost, logs that differ, clusters that never come back', many(200), { two: 0, lost: 0, unlike: 0, dead: 0 }],
  ['60 random runs with four servers', many(60, ALL, { n: 4 }), { two: 0, lost: 0, unlike: 0, dead: 0 }],
  /* the same runs without one rule: a server votes for anybody, whatever is in their log. Then saved entries do get lost */
  ['voters that do not compare logs: saved entries lost in at least 15 of 40 runs', many(40, { ...ALL, check: false }).lost >= 15, true],
  ['a forgotten vote gives two leaders in one term, and an old entry that is counted too early gets lost', cases(), [['forget', true], ['old', true]]],
  ['servers that may be down', [3, 4, 5, 7].map(spare), [1, 1, 2, 3]],
];
