/* Power cuts at random moments, the rule of the log, and the rates that the texts quote. */
import { Store, Shop, checkpoint } from '../../run/sims/wal.js';
import { dice } from '../../run/pen.js';
/* cut the power again and again: the shelves must be what all safe moves make of them, and nobody may believe in a lost move */
function cuts(o, n) { const r = dice(11); let wrong = 0, lost = 0, boxes = 0; for (let k = 0; k < n; k++) { const q = new Shop({ seed: k + 1, clients: 1 + Math.floor(r() * 30), fsync: [.5, 2, 5][Math.floor(r() * 3)], every: [12, 60, 1e9][Math.floor(r() * 3)], ...o }); for (let c = 0; c < 2; c++) { q.step(5 + r() * 60); const want = q.should.join(), l = q.off().lost.length; q.on(); if (q.crash.missing) boxes++; if (q.s.mem.join() !== want) wrong++; if (l) lost++; } } return { wrong, lost, boxes }; }
/* cut after every single thing that a store can do: what has a commit line on the disk is there, what has none is not */
function every() { let bad = 0; for (let stop = 0; stop <= 6; stop++) for (const lines of [0, 1, 2, 3]) { const s = new Store(); s.move(0, 1); if (stop > 0) s.write(); if (stop > 1) s.sync(lines); if (stop > 2) s.save(0); if (stop > 3) s.save(1); s.off(); s.on(); const want = stop > 1 && lines === 3 ? '6,4' : '7,3'; if (s.mem.join() !== want) bad++; } return bad; }
const rate = (o) => new Shop({ clients: 40, fsync: 5, every: 1e9, ...o }).step(1000).rate, near = (a, b, d) => Math.abs(a - b) <= d;
export default () => {
  const s = new Store({ log: false }); s.move(0, 1); s.save(0); s.off(); s.on(); const w = new Store(); w.move(0, 1); const early = w.save(0); w.write(); w.sync(); const late = w.save(0), twice = new Store(); twice.move(0, 1); twice.write(); twice.sync(); twice.off(); twice.on(); twice.off(); twice.on();
  const holes = [0, 1, 2].map((pair) => [0, 1, 2, 3, 4].map((when) => (checkpoint({ pair, when }).got.join() === checkpoint({ pair, when }).want.join() ? '.' : 'x')).join('')), fine = [0, 1, 2].every((pair) => [0, 1, 2, 3, 4].every((when) => { const r = checkpoint({ pair, when, cut: 'start' }); return r.got.join() === r.want.join(); }));
  const safe = cuts({}, 150), soon = cuts({ early: 1 }, 60), none = cuts({ log: 0, clients: 5 }, 60);
  return [
    ['no log, one of two pages saved: a box is gone', s.sum(), 9], ['a page may not overtake its lines', [early, late], [false, true]], ['cut after every step, with 0 to 3 lines on the disk', every(), 0], ['a restart that is cut too: reading twice changes nothing', twice.mem.join(), '6,4'],
    ['300 power cuts with a log: wrong shelves, broken promises, missing boxes', safe, { wrong: 0, lost: 0, boxes: 0 }], ['"done" after write(): promises are broken, but the boxes add up', [soon.wrong, soon.lost > 30, soon.boxes], [0, true, 0]], ['no log: boxes come or go', none.boxes > 20, true],
    ['one by one: 1,000 ms / 5 ms', near(rate({ together: 0 }), 200, 3), true], ['40 share: about 20 with each fsync', near(new Shop({ clients: 40, every: 1e9 }).step(1000).share, 20, 1), true], ['which makes 4,000', near(rate({}), 4000, 60), true], ['no log: two pages for each move, half as many', near(rate({ log: 0 }), 100, 3), true],
    ['mission: the log is thrown away up to the end of the checkpoint', holes, ['.xxx.', '..xx.', '...x.']], ['thrown away only up to its start: always right', fine, true],
  ];
};
