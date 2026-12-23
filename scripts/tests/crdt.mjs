/* CRDTs: merges worked out by hand, and random orders: copies come late, twice, in the wrong order or not at all, and one last copy of each. */
import { dice } from '../../run/pen.js';
import { sum, larger, List, mixed, week } from '../../run/sims/merge.js';
import scene from '../../run/scenes/crdt.js';

const same = (l) => new Set(l.map((x) => JSON.stringify(x))).size === 1, face = (l) => [l.items, [...l.gone].sort()];
/* three phones change a list for a while, without a network, each from the same start */
const lists = (seed, how) => { const r = dice(seed), base = new List('Z', how); base.add('milk'); base.add('eggs'); return ['A', 'B', 'C'].map((me) => { const l = new List(me, how); l.take(base); for (let k = 0; k < 5; k++) { const item = ['milk', 'eggs', 'bread'][Math.floor(r() * 3)]; if (r() < .5) l.add(item); else l.drop(item); } return l; }); };
const merge = { copy: (l) => l.copy(), take: (a, b) => a.take(b) };

export default () => {
  const t = [], a = [2, 0, 0], b = [0, 3, 0], c = [0, 0, 1];
  t.push(['Ben arrives at Anna', larger(a, b), [2, 3, 0]], ['the sum', sum(larger(a, b)), 5], ['a second time', larger(larger(a, b), b), [2, 3, 0]], ['all three', larger(larger(a, b), c), [2, 3, 1]], ['one number, the larger wins: 3 of 6', Math.max(2, 3, 1), 3], ['one number, added up, and the 3 comes twice', 2 + 3 + 1 + 3, 9]);
  let laws = 0; const r = dice(5), vec = () => [0, 1, 2].map(() => Math.floor(r() * 9)), eq = (x, y) => JSON.stringify(x) === JSON.stringify(y); for (let k = 0; k < 500; k++) { const x = vec(), y = vec(), z = vec(); if (!eq(larger(x, y), larger(y, x)) || !eq(larger(larger(x, y), z), larger(x, larger(y, z))) || !eq(larger(x, x), x)) laws++; } t.push(['500 times: order, grouping and repeats do not matter', laws, 0]);
  const all = new Set(), adds = new Set(); for (let k = 1; k <= 1000; k++) { mixed(k, [a, b, c]).forEach((s) => all.add(s.join())); if (k <= 200) mixed(k, [2, 3, 1], { copy: (n) => n, take: (n, m) => n + m }).forEach((s) => adds.add(s)); } t.push(['1,000 random orders of the boxes, one result', [...all], ['2,3,1']], ['adding up in random orders gives many results', adds.size > 50, true]);
  /* the list of the third chapter */
  const x = new List('A'), y = new List('B'); x.add('milk'); x.add('eggs'); y.take(x); x.drop('milk'); const early = y.copy().take(x); t.push(['Anna takes the milk off, Ben has done nothing', face(early), [['eggs'], ['A1']]]); y.add('milk'); const p = x.copy().take(y), q = y.copy().take(x); t.push(['Ben adds milk at the same time: B1 stays', [face(p), p.shown.map((l) => l.tag)], [[['eggs', 'milk'], ['A1']], ['A2', 'B1']]], ['both phones say the same', face(p), face(q)]);
  const u = new List('A', 'plain'), v = new List('B', 'plain'); u.add('milk'); v.take(u); u.drop('milk'); t.push(['without a note the milk comes back', u.copy().take(v).items, ['milk']]);
  let bad = 0, kept = 0; for (let k = 0; k < 300; k++) { const s = lists(k, 'labels'), end = mixed(k + 7, s, merge); if (!same(end.map(face))) bad++; /* an add that nobody has seen is still there */ for (const l of s) for (const m of l.shown) if (l.me === m.tag[0] && !end[0].shown.some((n) => n.tag === m.tag)) kept++; } t.push(['300 random lists: all phones end the same', bad, 0], ['nothing that somebody still has of his own is lost', kept, 0]);
  /* the mission: all 81 weeks */
  const O = ['add milk', 'take it off', 'nothing'], wrong = [], lab = []; for (const d1 of O) for (const d2 of O) for (const d3 of O) for (const d4 of O) { const w = [d1, d2, d3, d4], n = week(w), l = week(w, 'labels'), on = []; let has = false, took = false, want = false; w.forEach((d) => { if (d === O[0]) { has = true; want = true; } if (d === O[1]) { if (has) took = true; has = false; want = false; } on.push(want); }); if ((n.on !== n.want) !== (took && want)) wrong.push(w.join()); if (l.on !== l.want || !l.same || !n.same) lab.push(w.join()); }
  /* the run in the picture ends like the simulation that gives the verdict */
  const pic = scene.create({ ring() {}, mini: false, calm: false }), off = []; for (const d1 of O) for (const d2 of O) for (const d3 of O) for (const d4 of O) { const days = [d1, d2, d3, d4], r2 = week(days); pic.trial({ days }, true); const [[, want], [, on]] = pic.facts(); if ((want === 'yes') !== r2.want || (on === 'yes') !== r2.on) off.push(days.join()); }
  t.push(['81 weeks: the picture and the verdict agree', off, []]);
  t.push(['names: wrong exactly when milk is wanted after it was once taken off', wrong, []], ['labels: right in all 81 weeks', lab, []], ['the account: 100, two payments of 80 without a network', (([i, m, n]) => i - m - n)(larger([100, 80, 0], [100, 0, 80])), -60]);
  return t;
};
