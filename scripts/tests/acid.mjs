/* Each letter alone, worked out by hand, and a busy bank whose books must agree with the accounts, whatever is switched off. */
import { Bank, PAY, pay, two, Day } from '../../run/sims/acid.js';
const all = (o, p, upto = 4) => { const b = new Bank(o); for (let i = 0; i < upto; i++) if (pay(b, 1, p, i).no) break; return b; }, after = (b, flush) => { if (flush) b.flush(); const gone = b.crash(); b.wake(); return [b.now.anna, b.now.ben, gone.length]; };
/* a day at the bank with crashes: accounts = 700, less what A has cost, plus what I has cost, and nothing is ever booked under a letter that is on */
function days(o) {
  let wrong = 0, count = 0; const cost = { A: 0, C: 0, I: 0, D: 0 }; for (let seed = 1; seed <= 5; seed++) { const d = new Day({ ...o, seed, many: 5, most: 160 }); for (let k = 0; k < 2; k++) { for (let t = 0; t < 7 + seed * .37; t += 1 / 20) { d.step(1 / 20); d.low(); const c = d.cost; if (d.b.sum() !== 700 + c.A - d.air + c.I) wrong++; } d.crash(); d.wake(); const c = d.cost; if (d.b.sum() !== 700 + c.A + c.I) wrong++; for (const L in cost) if (c[L]) cost[L] = 1; } count += d.count; } return { wrong, cost, count };
}
export default () => {
  const cfg = Array.from({ length: 16 }, (_, i) => ({ A: i & 1, C: i >> 1 & 1, I: i >> 2 & 1, D: i >> 3 & 1 })), runs = cfg.map((o) => [o, days(o)]), T = PAY('anna', 'ben', 100), gaps = (way) => [0, 1, 2, 3, 4].map((gap) => two({ gap, way }).sum).join();
  return [
    ['A off, crash between the two changes', after(all({ A: 0 }, T, 2), 1), [400, 200, 0]], ['A on, the same crash', after(all({}, T, 2), 1), [500, 200, 0]], ['A on, crash before the commit', after(all({}, T, 3), 1), [500, 200, 0]],
    ['C on, 600 of 500, Ben first: both are taken back', all({}, PAY('anna', 'ben', 600, 600, 'give')).now, { anna: 500, ben: 200 }], ['C on, but A off: Ben keeps the money', all({ A: 0 }, PAY('anna', 'ben', 600, 600, 'give')).now, { anna: 500, ben: 800 }], ['C off: below 0', all({ C: 0 }, PAY('anna', 'ben', 600)).now, { anna: -100, ben: 800 }], ['100 taken, 110 given: no rule is broken', all({}, PAY('anna', 'ben', 100, 110)).sum(), 710],
    ['D off: read "done", then the power goes', after(all({ D: 0 }, T)), [500, 200, 1]], ['D on', after(all({}, T), 1), [400, 300, 0]], ['a draft is invisible to others', (() => { const b = all({}, T, 3); b.begin(2); return [b.see(1, 'ben'), b.see(2, 'ben')]; })(), [300, 200]],
    ['two withdrawals of 80, read committed: left + paid, by the steps between them', gaps('read'), '180,180,180,100,100'], ['with a lock on the row', gaps('lock'), '100,100,100,100,100'], ['in one statement', gaps('one'), '100,100,100,100,100'], ['serializable', gaps('serial'), '100,100,100,100,100'], ['serializable stops the second one once', two({ way: 'serial' }).log.filter((e) => e.what === 'again').length, 1],
    ['the books of all 16 banks agree with the accounts', runs.reduce((n, [, r]) => n + r.wrong, 0), 0], ['nothing is lost under a letter that is on', runs.every(([o, r]) => ['A', 'C', 'I', 'D'].every((L) => !o[L] || !r.cost[L])), true], ['and all four can be lost', ['A', 'C', 'I', 'D'].map((L) => runs.some(([o, r]) => !o[L] && r.cost[L])), [true, true, true, true]], ['no bank stands still', runs.every(([, r]) => r.count > 25), true],
  ];
};
