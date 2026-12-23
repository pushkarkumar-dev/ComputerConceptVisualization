/* The tree against values worked out by hand, and thousands of random inserts and deletes: after every single one, all keys are there and in order,
   all leaves lie on one level, and every page is at least half full. */
import { BTree, Memory, grown, insert, levels, shuffle, upto } from '../../run/sims/btree.js';
import { dice } from '../../run/pen.js';

const show = (t) => t.levels.map((l) => l.map((p) => p.keys.join(',')).join(' | ')).join(' / ');
export default () => {
  let ops = 0, wrong = [], lost = 0, left = 0;
  for (let s = 1; s <= 24; s++) {
    const r = dice(s), t = new BTree(2 + s % 9), has = new Set();
    for (let i = 0; i < 500; i++) { const k = Math.floor(r() * 300), add = r() < (i < 260 ? .75 : .3); if (add) { const l = t.put(k); if (l.known !== has.has(k)) lost++; has.add(k); } else if (t.drop(k).known !== has.delete(k)) lost++; ops++; const e = t.check(); if (e) wrong.push(`${s}/${i}: ${e}`); }
    if (t.keys.join() !== [...has].sort((a, b) => a - b).join()) lost++; for (const k of t.keys) if (!t.has(k)) lost++; for (const k of shuffle(t.keys, r)) { t.drop(k); if (t.check()) wrong.push(`${s}: emptying`); } left += t.size + (t.root.leaf ? 0 : 1);
  }
  const t = grown(4, [40, 10, 30, 20]), five = t.put(25), two = show(t); [35, 60, 15, 70, 50, 80, 90, 75].forEach((k) => t.put(k)); const wide = show(t), top = t.put(85), three = show(t), range = t.range(30, 60); t.drop(15); t.drop(75); const lent = show(t), join = t.drop(25), flat = show(t);
  const m = new Memory(2); ['a', 'b', 'a', 'c', 'b'].forEach((id) => m.need(id)); const disk = (keys, size) => { const t = new BTree(4, { end: .9 }), m = new Memory(size); keys.forEach((k) => insert(t, m, k)); return m.reads; };
  const full = (keys, end) => grown(10, keys, { end }).full, mean = Array.from({ length: 12 }, (_, i) => full(shuffle(upto(300), dice(i + 1)))).reduce((a, b) => a + b, 0) / 12;
  return [
    [`${ops} random inserts and deletes, and what was wrong after one of them`, wrong.slice(0, 3), []], ['keys that got lost or came twice', lost, 0], ['trees that were emptied and are not empty', left, 0],
    ['four keys fill one page, and 25 splits it', two, '25 / 10,20 | 25,30,40'], ['three pages are written for that', five.writes, 3], ['the root is full', wide, '25,35,50,70 / 10,15,20 | 25,30 | 35,40 | 50,60 | 70,75,80,90'],
    ['85 splits a leaf and the root', three, '50 / 25,35 | 70,80 / 10,15,20 | 25,30 | 35,40 | 50,60 | 70,75 | 80,85,90'], ['five pages are written: two leaves, both halves of the old root, the new root', top.writes, 5],
    ['from 30 to 60', range.keys, [30, 35, 40, 50, 60]], ['on three leaves', range.leaves.length, 3], ['70 borrows 80', lent, '50 / 25,35 | 70,85 / 10,20 | 25,30 | 35,40 | 50,60 | 70,80 | 85,90'], ['25 goes: join, join, and the root goes', join.fixes.map((f) => f.what), ['join', 'join', 'root']], ['the tree is one level lower', flat, '35,50,70,85 / 10,20,30 | 35,40 | 50,60 | 70,80 | 85,90'],
    ['a memory for two pages: a, b, a, c, b are four reads', m.reads, 4], ['60 rising ids, six pages in memory', disk(upto(60), 6), 0], ['60 random ids need the disk again and again', disk(shuffle(upto(60), dice(7)), 6) > 30, true], ['with room for all pages they do not', disk(shuffle(upto(60), dice(7)), 40), 0],
    ['keys of 8 bytes on a page of 8 KB: (8,192 - 40) / 20', Math.floor((8192 - 40) / 20), 407], ['a billion rows: pages on each level', levels(1e9, 407), [1, 15, 6037, 2457003]], ['407 to the power of 4', 407 ** 4, 27439591201], ['five rows, two on a page', levels(5, 2), [1, 2, 3]], ['texts of 100 bytes: about 70 on a page', Math.floor((8192 - 40) / (8 + 104 + 4)), 70],
    ['300 keys in order, split in the middle: 5 of 10 stay behind', full(upto(300), 0) < .52, true], ['300 shuffled keys, twelve times: about 69% (ln 2)', Math.abs(mean - Math.LN2) < .02, true], ['in order, 90% stay behind', full(upto(300), .9) > .87, true],
  ];
};
