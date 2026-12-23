/* Worked out by hand: 0.5 ms from the client to the leader and 0.5 back, plus the trip to the copy that has to answer, there and back. */
import { Copies, waitOf } from '../../run/sims/copies.js';
import { dice } from '../../run/pen.js';
const round = (v) => Math.round(v * 100) / 100;

function five(o) { const s = new Copies(o); s.write(); s.run(200); for (let k = 0; k < 4; k++) { s.write(); s.run(12); } s.dark(); s.run(500); s.promote(); return s; }
/* a leader that waits at most 500 ms: writes every 100 ms, the copy is gone from 300 ms on */
function limit(away, dies) { const s = new Copies({ away: [45], need: 1, patience: 500 }); for (let t = 0; t < 6000; t += 10) { if (t % 100 === 0 && s.up && t < dies) s.write(); if (t === 300) s.stop(0); if (t === 300 + away) s.start(0); if (t === dies) s.crash(); s.run(10); } s.promote(); return s; }
/* hundreds of random days: whoever waited for a copy that is still alive has lost nothing, and the risk that is shown is the loss that comes */
function random(runs) {
  const r = dice(11), bad = { survivor: 0, both: 0, risk: 0, order: 0 }; let losses = 0;
  for (let k = 0; k < runs; k++) {
    const need = Math.floor(r() * 3), away = [1 + r() * 9, 10 + r() * 60], home = r() < .5 ? [0] : [], make = (seed) => { const d = dice(seed), s = new Copies({ need, away, home }); for (let i = 0; i < 40; i++) { s.write(); s.run(d() * 25); } return s; }, seed = 100 + k;
    const a = make(seed), risk = a.risk(true); a.dark(); a.run(500); a.promote(); if (a.lost().length !== risk) bad.risk++; losses += a.lost().length; if (need === 2 && a.lost().length) bad.both++;
    const b = make(seed), alone = b.risk(false); b.crash(); b.run(500); b.promote(); if (need && b.lost().length) bad.survivor++; if (b.lost().length !== alone) bad.risk++;
    if (a.told.some((m, i, l) => i && m.n < l[i - 1].n)) bad.order++;
  }
  return [bad, losses > 0];
}
export default () => {
  const six = new Copies({ away: [45], need: 1 }); for (let k = 0; k < 6; k++) six.write(); six.run(500); const quick = five({ away: [45] }), semi = five({ away: [1, 45], home: [0], need: 1 }), apart = five({ away: [5, 45], need: 1 });
  const stuck = new Copies({ away: [45], need: 1 }); stuck.stop(0); stuck.write(); stuck.run(60000); const back = limit(300, 1500), gone = limit(2000, 1500), late = limit(2000, 700), [bad, some] = random(150);
  return [
    ['asynchronous: 0.5 there and 0.5 back', round(waitOf({ away: [45] })), 1], ['one copy, 45 ms away: 1 + 90', round(waitOf({ away: [45], need: 1 })), 91], ['the first of two: 1 + 2', round(waitOf({ away: [1, 45], need: 1 })), 3], ['both: 1 + 90', round(waitOf({ away: [1, 45], need: 2 })), 91], ['next city: 1 + 10', round(waitOf({ away: [5, 45], need: 1 })), 11],
    ['six at the same moment all wait 91', six.told.map((m) => round(m.wait)), [91, 91, 91, 91, 91, 91]],
    ['asynchronous, five writes 12 ms apart, dark at 48 ms: number 2 has left, 3 to 5 have not', [quick.told.length, quick.copies[0].has, quick.lost()], [5, 2, [3, 4, 5]]], ['semi-synchronous in one city: the far copy has the same two', [semi.told.length, semi.copies[1].has, semi.lost()], [5, 2, [3, 4, 5]]], ['with the copy in the next city nothing confirmed is lost', apart.lost(), []],
    ['one dead copy that must answer: nobody ever hears saved', [stuck.told.length, stuck.waiting()], [0, 1]],
    ['the copy is away for 300 ms: write 4 is sent at 300, the copy says hello at 645 and has it at 690, saved at 735.5 is heard at 736', [back.lost().length, Math.round(Math.max(...back.told.map((m) => m.wait)))], [0, 436]],
    ['away for 2 s, dead at 1.5 s: writes 4 to 15 went out alone', [gone.lost()[0], gone.lost().length, round(Math.max(...gone.told.map((m) => m.wait)))], [4, 12, 501]], ['dead at 700 ms: still waiting for the first 500, so nothing false was said', late.lost(), []],
    ['150 random days', bad, { survivor: 0, both: 0, risk: 0, order: 0 }], ['and some of them do lose writes', some, true],
  ];
};
