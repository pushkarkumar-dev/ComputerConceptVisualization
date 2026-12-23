/* Vector clocks: labels worked out by hand, and random runs in which every label is measured with the truth: walking back along the
   servers and the messages. */
import { run, past, truth, compare, pairs, wild, write, join, made, chain, listed } from '../../run/sims/clocks.js';
import { race } from '../../run/scenes/vector-clocks.js';

/* the run of the first two chapters */
const SHOW = [{ at: 1, who: 0 }, { at: 2, who: 1 }, { at: 2.5, who: 2 }, { at: 3, who: 0, to: 1, secs: 1 }, { at: 6, who: 1, to: 2, secs: 1 }, { at: 7, who: 0 }];
/* the vector once more, written differently: how many events of each server can be reached by walking back */
const reach = (e) => { const seen = new Set(), go = (x) => { if (x && !seen.has(x)) { seen.add(x); go(x.prev); go(x.from); } }; go(e); return [0, 1, 2].map((k) => [...seen].filter((x) => x.who === k).length); };

export default () => {
  const r = run(SHOW, { off: [0, -2, 0] }), at = r.at, t = [];
  t.push(['A1', at.A1.vec, [1, 0, 0]], ['A2, the message leaves', at.A2.vec, [2, 0, 0]], ['B2, it arrives: larger of 0, 1, 0 and 2, 0, 0, then one more for B', at.B2.vec, [2, 2, 0]], ['B3', at.B3.vec, [2, 3, 0]], ['C2: larger of 0, 0, 1 and 2, 3, 0, then one more for C', at.C2.vec, [2, 3, 2]], ['A3', at.A3.vec, [3, 0, 0]]);
  t.push(['Lamport: A1 1, A2 2, B1 1, B2 max(1, 2) + 1, B3 4, C2 max(1, 4) + 1, A3 3', ['A1', 'A2', 'B1', 'B2', 'B3', 'C2', 'A3'].map((i) => at[i].one), [1, 2, 1, 3, 4, 5, 3]], ['the clock of B when the message arrives in second 4', at.B2.wall, 2], ['it was sent at', at.A2.wall, 3]);
  t.push(['2, 1, 0 and 1, 2, 0', compare([2, 1, 0], [1, 2, 0]), 'apart'], ['2, 0, 0 and 2, 3, 0', compare([2, 0, 0], [2, 3, 0]), 'before'], ['the other way round', compare([2, 3, 0], [2, 0, 0]), 'after'], ['twice the same', compare([1, 1, 1], [1, 1, 1]), 'same']);
  let vec = 0, count = 0, lies = 0, all = 0, wall = 0; for (let k = 0; k < 400; k++) { const q = run(wild(k, k % 7), { off: [0, 0, 0] }); for (const a of q.ev) { if (JSON.stringify(reach(a)) !== JSON.stringify(a.vec)) vec++; for (const b of q.ev) { if (a === b) continue; all++; const s = truth(a, b); if (compare(a.vec, b.vec) !== s) vec++; if (s === 'before' && a.one >= b.one) count++; if (s === 'apart' && a.one < b.one) lies++; } } wall += pairs(q).wall; }
  t.push(['400 random runs: a vector that says something else than the truth', vec, 0], ['a cause without a smaller number', count, 0], ['pairs that get an order from one number, although there is none: they exist', lies > 1000, true], ['clocks that are all right are never backwards', wall, 0]);
  const seconds = [-4, -2, 0, 2, 4].map((o) => { let n = 0; for (let k = 0; k < 60; k++) n += pairs(run(wild(k, 4), { off: [0, o, 0] })).wall; return n; }); t.push(['a wrong clock puts causes after their effects, and the more it is wrong the more of them', seconds[0] > seconds[1] && seconds[1] > 0 && seconds[2] === 0 && seconds[4] > seconds[3] && seconds[3] > 0, true]);
  const v0 = write(1, [], ['milk'], 1), a = write(0, [v0], ['milk', 'bread'], 5), c = write(2, [v0], ['milk', 'eggs'], 6), all2 = write(1, [a, c], join([a, c]), 9);
  t.push(['Anna', a.vec, [1, 1, 0]], ['Ben', c.vec, [0, 1, 1]], ['joined', [all2.vec, all2.items], [[1, 2, 1], ['milk', 'bread', 'eggs']]], ['the joined version replaces both', [compare(a.vec, all2.vec), compare(c.vec, all2.vec), made(all2, a), made(all2, c)], ['before', 'before', true, true]]);
  /* the mission: a change is lost exactly when Ben writes before the copy is there */
  const bad = []; for (const late of [.5, 1, 2, 3, 4, 5, 6]) for (const ben of [2, 3, 4, 5, 6]) { const q = race({ late, ben }); if (q.wrong !== (1 + late > ben)) bad.push([late, ben]); if (!q.wrong && q.kept.items.length !== 3) bad.push([late, ben]); } t.push(['35 settings of the mission', bad, []], ['equal numbers', [race({ late: 5, ben: 4 }).a.one, race({ late: 5, ben: 4 }).b.one], [2, 2]]);
  const l = chain(12, 10); t.push(['twelve servers, cut at ten: S1 and S2 are gone', [l.at(-1).length, l.at(-1)[0][0]], [10, 2]], ['the first version against the last one, all twelve kept', compare(listed(chain(12)[0]), listed(chain(12).at(-1))), 'before'], ['cut at ten it looks like a conflict', compare(listed(l[0]), listed(l.at(-1))), 'apart']);
  t.push(['walking back from C2', [...past(at.C2).keys()].map((e) => e.id).sort(), ['A1', 'A2', 'B1', 'B2', 'B3', 'C1', 'C2']]);
  return t;
};
