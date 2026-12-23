/* Change data capture: the table, the log, the reader and the followers. Values worked out by hand, all orders of two writers, and random runs */
import { Base, Follower, Reader, mixes, copyTable, storm, GOODS } from '../../run/sims/follow.js';
import scene, { story } from '../../run/scenes/change-data-capture.js';

export default () => {
  const out = [], is = (what, got, wanted) => out.push([what, got, wanted]);

  /* by hand: four changes, a reader that notes its place after every two */
  const base = new Base(), rd = new Reader(2), all = [new Follower(), new Follower('sum'), new Follower('sum', true)], pass = () => { const e = rd.next(base); if (!e) return null; all.forEach((f) => f.take(e)); return e.n; };
  base.write(0, 35); base.write(1, 55); base.write(0, 40); is('the table has the last price', [...base.rows], [40, 55, 70, 90]); is('the log has all of them', base.log.map((e) => e.val), [35, 55, 40]);
  is('the reader goes one by one', [pass(), pass(), rd.jot(null), pass(), rd.jot(null)], [1, 2, true, 3, false]); is('note and place', [rd.note, rd.at], [2, 3]); is('nothing more to read', pass(), null);
  rd.stop(); base.write(3, 95); is('a stopped reader reads nothing', pass(), null); rd.start(); is('it goes on after its note, so 3 comes twice', [pass(), pass(), pass()], [3, 4, null]);
  is('prices are right', [...all[0].rows], [40, 55, 70, 95]); is('who adds up counts 5 instead of 4', [all[1].sum, all[1].twice], [5, 1]); is('who remembers the number counts 4', [all[2].sum, all[2].skipped], [4, 1]);
  base.trim(rd.at - 1); is('the log keeps what is not noted', base.log.map((e) => e.n), [4]); base.dead = true; is('a full disk takes no change', [base.write(0, 1), base.rows[0]], [null, 40]);

  /* two writers, four writes: 4! / (2! 2!) = 6 orders */
  const m = mixes(45, 50), odd = m.filter((q) => q.db !== q.se); is('six orders', [m.length, new Set(m.map((q) => q.list.join())).size], [6, 6]); is('two of them end different', odd.map((q) => q.list.join(' ')).sort(), ['Ad Bd Bs As', 'Bd Ad As Bs']); is('everybody writes to the database first', m.every((q) => q.list.indexOf('Ad') < q.list.indexOf('As') && q.list.indexOf('Bd') < q.list.indexOf('Bs')), true);

  /* the copy: row i is read in second i + 2.5, the reader starts in second 5.9 */
  const lost = (first) => GOODS.map((_, row) => [1, 2, 3, 4, 5, 6, 7].filter((at) => copyTable({ row, at }, first).wrong > 0).join('')); is('changes that nobody sees', lost(false), ['345', '45', '5', '']); is('with the place noted before the copy: none', lost(true), ['', '', '', '']);
  is('noted first, a change before its row is copied comes twice', [copyTable({ row: 3, at: 4 }, true).twice, copyTable({ row: 0, at: 4 }, true).twice], [1, 0]);

  /* 150 long random runs with crashes of the reader; then two applications that write everywhere themselves */
  let wrong = 0, over = 0, careful = 0, sum = 0, crashes = 0, both = 0, calm = 0; for (let s = 1; s <= 150; s++) { const l = storm(s), c = storm(s, { careful: true }); wrong += l.wrong[0] + l.wrong[1]; over += l.wrong[2] === l.twice && l.twice > 0 ? 1 : 0; careful += c.wrong[0] + c.wrong[1] + c.wrong[2]; sum += l.base.count; crashes += l.crashes; both += storm(s, { how: 'both' }).wrong.some((n) => n > 0) ? 1 : 0; calm += storm(s, { how: 'both', crash: 0 }).wrong.slice(0, 2).some((n) => n > 0) ? 1 : 0; }
  is('60 changes in every run', sum, 9000); is('the reader has crashed often', crashes > 1000, true); is('with the log no price is ever wrong', wrong, 0); is('the plain report is wrong by exactly what came twice', over, 150); is('the careful report is always right', careful, 0); is('writing everywhere goes wrong with crashes', both > 100, true); is('and even without a crash', calm > 10, true);

  /* the mission: the picture ends with what the verdict says, for all 28 choices */
  const sc = scene.create({ ring() {}, mini: false, calm: false }), bad = []; for (let row = 0; row < 4; row++) for (let at = 1; at <= 7; at++) { sc.trial({ row, at }, true); const said = sc.mission.check({ row, at }).ok, seen = sc.facts().find(([n]) => n === 'Wrong prices')[1]; if ((said === 'broken') !== (seen > 0) || !sc.rest) bad.push([row, at, said, seen]); } is('picture and verdict say the same', bad, []);

  /* Break it: whatever is switched off, with the log the prices are right in the end */
  const end = []; for (const how of ['log', 'both']) { sc.free({ rate: 4, speed: 8, every: 4, how }); const run = (n) => { for (let i = 0; i < n * 30; i++) sc.tick(1 / 30); }; run(3); sc.press('off'); run(3); if (how === 'log') sc.press('reader'); sc.press('crash'); run(4); sc.press('off'); run(2); sc.set({ rate: 0, speed: 8, every: 4, how }, 'rate'); run(8); end.push(sc.meters()[0][1] > 0); } is('after a bad day: right with the log, wrong without', end, [false, true]);

  const steps = sc.chapters.map((c) => c.steps.length); is('every sentence is true', steps.flatMap((n, c) => Array.from({ length: n }, (_, i) => story(c, i))).filter((q) => q !== true), []);
  return out;
};
