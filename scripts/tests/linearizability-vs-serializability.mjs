/* Two promises: the small programs that look for an order are compared with a program that tries every order, and with histories worked out by hand. */
import { dice } from '../../run/pen.js';
import { moments, linear, orders, alone, bank, judge, ward, START } from '../../run/sims/history.js';
import scene, { plan } from '../../run/scenes/linearizability-vs-serializability.js';

const perms = (l) => (l.length < 2 ? [l] : l.flatMap((x, i) => perms([...l.slice(0, i), ...l.slice(i + 1)]).map((r) => [x, ...r])));
const keeps = (p) => p.every((a, i) => p.slice(i + 1).every((b) => b.to >= a.from)), plays = (p, first) => { const s = { ...first }; return p.every((t) => t.ops.every((o) => { const v = s[o.key]; if (o.kind === 'w') { s[o.key] = o.val; return true; } return o.val === v; })); };
const some = (n, r) => { let w = 0; return Array.from({ length: n }, (_, i) => { const from = r() * 8, kind = r() < .45 ? 'w' : 'r'; return { id: 'o' + i, key: 'x', kind, val: kind === 'w' ? ++w : Math.floor(r() * 3), from, to: from + .3 + r() * 4 }; }); };
/* transactions with one to three requests on two things */
const mixed = (n, r) => { let w = 0; return Array.from({ length: n }, (_, i) => { const from = r() * 8, to = from + .3 + r() * 5; return { id: 't' + i, from, to, ops: Array.from({ length: 1 + Math.floor(r() * 3) }, () => { const kind = r() < .5 ? 'w' : 'r'; return { key: r() < .5 ? 'x' : 'y', kind, val: kind === 'w' ? ++w : Math.floor(r() * 3) }; }) }; }); };
const w = (id, key, val, from, to) => ({ id, from, to, ops: [{ id, key, kind: 'w', val, from, to }] }), rd = (id, from, to, ...ops) => ({ id, from, to, ops: ops.map(([key, val], i) => ({ id: id + i, key, kind: 'r', val, from, to })) }), O = { x: 0, y: 0 };
const face = (txs, first) => [linear(txs, first).ok, orders(txs, first).ok, orders(txs, first, { clock: true }).ok];

export default () => {
  const t = []; let bad = 0, yes = 0; for (let k = 0; k < 700; k++) { const r = dice(k), ops = some(3 + Math.floor(r() * 3), r), as = ops.map((o) => ({ id: o.id, from: o.from, to: o.to, ops: [o] })), truth = perms(as).some((p) => keeps(p) && plays(p, { x: 0 })), m = moments(ops, 0); if (m.ok) yes++; if (m.ok !== truth || orders(as, { x: 0 }, { clock: true }).ok !== truth) bad++; if (m.ok) { let v = 0, last = -1; for (const id of m.order) { const o = ops.find((q) => q.id === id), at = m.at[id]; if (at < last || at < o.from || at > o.to || (o.kind === 'r' && o.val !== v)) bad++; if (o.kind === 'w') v = o.val; last = at; } } }
  t.push(['700 random histories of one number, against every order', [bad, yes > 100 && yes < 600], [0, true]]);
  let off = 0, up = 0; const seen = new Set(); for (let k = 0; k < 900; k++) { const r = dice(k + 5000), x = mixed(3 + Math.floor(r() * 2), r), l = perms(x), s = l.some((p) => plays(p, O)), c = l.some((p) => keeps(p) && plays(p, O)), [a, b, d] = face(x, O); if (s !== b || c !== d) off++; if (d && !(a && b)) up++; seen.add([a, b, d].map(Number).join('')); }
  t.push(['900 random histories of transactions, against every order', off, 0], ['strict serializable always brings the two others', up, 0], ['each of the two is there without the other', [seen.has('100'), seen.has('010')], [true, true]]);
  /* by hand */
  t.push(['a read of the old number after the write was answered', face([w('w', 'x', 1, 0, 1), rd('r', 2, 3, ['x', 0])], O), [false, true, false]]);
  t.push(['the same read while the write is still running', face([w('w', 'x', 1, 0, 4), rd('r', 2, 3, ['x', 0])], O), [true, true, true]]);
  t.push(['Cleo sees 1, and later Ben sees 0', face([w('w', 'x', 1, 0, 9), rd('c', 1, 2, ['x', 1]), rd('b', 3, 4, ['x', 0])], O), [false, true, false]]);
  t.push(['one reads old and new, the other new and old', face([{ id: 'w', from: 0, to: 9, ops: [{ key: 'x', kind: 'w', val: 1 }, { key: 'y', kind: 'w', val: 1 }] }, rd('a', 1, 8, ['x', 1], ['y', 0])], O), [true, false, false]]);
  t.push(['both promises, and still not strict: x was written before y, and somebody sees only y', face([w('a', 'x', 1, 1, 2), w('b', 'y', 1, 3, 4), rd('c', 0, 9, ['x', 0], ['y', 1])], O), [true, true, false]]);
  /* what each kind of database promises, in 200 runs, with a gap and a copy that make trouble */
  const tally = (how) => { const c = [0, 0, 0]; let sum = 0; for (let k = 0; k < 200; k++) { const b = bank(plan(k, 3), { how, lag: 2, gap: 1, len: .7 }), j = judge(b.txs); [j.line, j.some, j.clock].forEach((q, i) => { c[i] += q; }); for (const q of b.txs) if (q.kind === 'look' && how !== 'newest' && q.ops[0].val + q.ops[1].val !== 200) sum++; } return [...c, sum]; }, A = tally('newest'), B = tally('copy'), C = tally('wait');
  t.push(['always the newest: linearizable in all 200, serializable not always', [A[0], A[1] < 150 && A[1] > 0], [200, true]], ['from a copy: serializable in all 200, linearizable not always', [B[1], B[0] < 150 && B[0] > 0], [200, true]], ['one after the other: both, always', C, [200, 200, 200, 0]], ['from a copy the sum is always 200', B[3], 0]);
  t.push(['Anna, then Ben', alone({ ops: [{ key: 'A', kind: 'r' }, { key: 'B', kind: 'r' }] }, alone({ ops: [{ key: 'A', kind: 'w', val: 50, base: 100 }, { key: 'B', kind: 'w', val: 150, base: 100 }] }, START).state).got, [50, 150]]);
  /* the doctors: nobody is left when the one starts before the other is done. Every setting of the mission, and the run in the picture */
  const s = scene.create({ ring() {}, mini: false, calm: false }), wrong = []; for (let ben = 0; ben <= 8; ben++) for (let len = 1; len <= 4; len++) { const q = { ben, len }, r = ward(q), over = ben < 1 + len && 1 < ben + len; s.trial(q, true); if ((r.left.length === 0) !== over || r.some === over || ward(q, 'alone').left.length !== 1 || s.facts()[0][1] !== r.left.length) wrong.push(q); }
  t.push(['36 settings of the mission', wrong, []]);
  return t;
};
