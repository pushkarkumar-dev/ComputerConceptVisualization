/* Distributed locks. By hand: every trip takes .5 s and the work 3, so one turn is easy to add up. Then random freezes, crashes and
   slow writes: with a number that is checked at reads and writes nothing is ever lost. With anything less, something is. */
import { Lease } from '../../run/sims/lease.js';
import { dice } from '../../run/pen.js';
import scene from '../../run/scenes/distributed-locks.js';

const two = (o, more = 80) => { const s = new Lease({ from: -.5, ...o }); s.begin(0, 'C'); s.begin(1, 'D'); s.run(more); return s; }, when = (s, kind, who) => s.events.find((e) => e.kind === kind && e.who === who)?.t, ends = (s) => [s.file.join(''), s.lost.join('')], STILL = (at, freeze) => ({ plan: [{ who: 0, at, freeze }] });

function wild(seed, o) {
  const r = dice(seed * 13), s = new Lease({ ...o, ttl: 2 + r() * 12, work: .5 + r() * 5, workers: 3, file: [0], slow: r() < .5 ? { who: 0, secs: r() * 20 } : 0 }); let n = 1;
  for (let i = 0; i < 800; i++) { s.run(.1); for (const w of s.workers) if (w.up && !w.frozen && (w.phase === 'idle' || w.phase === 'done') && r() < .2) s.begin(w.id, n++); const x = r(), who = Math.floor(r() * 3); if (x < .02) s.freeze(who, r() * 25); else if (x < .024) s.crash(who); else if (x < .05) s.start(who); }
  return s;
}
const kept = (s) => s.events.filter((e) => e.kind === 'done').every((e) => s.file.includes(e.item));

export default () => {
  const t = [], M = scene.create({ ring() {} }).mission, a = two({});
  t.push(['one turn: lock at 0, known at .5, read at 1.5, sent at 4.5, saved at 5, known at 5.5', ['grant', 'got', 'read', 'sent', 'wrote', 'done'].map((k) => when(a, k, 0)), [0, .5, 1.5, 4.5, 5, 5.5]], ['then worker 2, at 6, and nothing is lost', [when(a, 'grant', 1), ...ends(a)], [6, 'ABCD', '']]);
  const b = new Lease({ lock: false }); b.begin(0, 'C'); b.run(.8); b.begin(1, 'D'); b.run(20); t.push(['no lock: the last one wins', ends(b), ['ABD', 'C']]);
  t.push(['a dead owner: the lock opens after 10 seconds', when(two({ plan: [{ who: 0, at: 2, crash: 1 }] }), 'grant', 1), 10], ['or after 60, 58 after its death', when(two({ ttl: 60, plan: [{ who: 0, at: 2, crash: 1 }] }), 'grant', 1) - 2, 58]);
  t.push(['frozen for 15: D is gone', ends(two(STILL(2, 15))), ['ABC', 'D']], ['frozen for 5, less than the lock lasts: nothing is gone', ends(two(STILL(2, 5))), ['ABCD', '']]);
  const c = two({ ...STILL(2, 15), fence: 'all' }); t.push(['with numbers: 33 is refused after 34, and 35 is saved', [...ends(c), c.refused, c.seen], ['ABDC', '', 1, 35]]);
  t.push(['numbers at writes only: a late write slips in between a read and a write', ends(two({ ...STILL(2, 10), fence: 'write' })), ['ABD', 'C']], ['at reads as well: it does not', ends(two({ ...STILL(2, 10), fence: 'all' })), ['ABDC', '']]);
  t.push(['no freeze, only a write that is 15 seconds late: lost, although it had asked', ends(two({ check: true, slow: { who: 0, secs: 15 } })), ['ABC', 'D']]);
  const d = two({ renew: true, work: 25 }, 120); t.push(['25 seconds of work with a limit of 10, and more time every now and then', [...ends(d), d.early], ['ABCD', '', 0]], ['a frozen worker cannot ask for more', ends(two({ renew: true, ...STILL(2, 15) })), ['ABC', 'D']]);
  t.push(['the mission: only a freeze between the question and the write', [1, 2, 4, 4.5, 5, 5.5, 7].map((at) => M.check({ at, freeze: 15 }).ok), ['same', 'same', 'same', 'broken', 'broken', 'same', 'same']], ['and it has to be long', [2, 5, 10, 20].map((freeze) => M.check({ at: 5, freeze }).ok), ['same', 'same', 'broken', 'broken']]);
  const runs = (o, n = 40) => Array.from({ length: n }, (_, i) => wild(i + 1, o)), safe = runs({ fence: 'all' }); t.push(['40 wild runs with numbers: nothing is lost, everything that was confirmed is there', [safe.reduce((n, s) => n + s.lost.length, 0), safe.every(kept)], [0, true]], ['although many writes came too late', safe.reduce((n, s) => n + s.refused, 0) > 50, true]);
  t.push(['no numbers, only asking, numbers at writes only: letters are lost', [{}, { check: true }, { fence: 'write' }].map((o) => runs(o, 25).some((s) => s.lost.length)), [true, true, true]]);
  return t;
};
