/* Deadlock: the same rules once more, written differently, and random banks. */
import { Locks, Bank, PAYER, smaller, ways, lost } from '../../run/sims/locks.js';
import scene from '../../run/scenes/deadlock.js';
import { dice } from '../../run/pen.js';

/* Every order of turns, as words like 1212. A thread has four lines: first lock, second lock, pay, unlock. No objects, only who has what */
function words(plans) {
  const ends = []; const go = (word, pc, who, line) => {
    const can = plans.map((_, i) => i).filter((i) => pc[i] < 4 && !line.includes(i)); if (!can.length) { ends.push([word, line.length > 0]); return; }
    for (const i of can) { const p = [...pc], w = { ...who }, l = [...line]; if (p[i] < 2) { const a = plans[i][p[i]]; if (w[a] === undefined) { w[a] = i; p[i]++; } else l.push(i); } else if (p[i] === 2) p[i]++; else { p[i]++; for (const a of plans[i]) { const n = l.findIndex((j) => plans[j][p[j]] === a); if (n < 0) delete w[a]; else { const [j] = l.splice(n, 1); w[a] = j; p[j]++; } } } go(word + (i + 1), p, w, l); }
  }; go('', plans.map(() => 0), {}, []); return [ends.length, ends.filter((e) => e[1]).length, new Set(ends.map((e) => e[0])).size];
}
/* Who can never go on? Let everybody finish who is not blocked, again and again. Whoever is left is stuck: another way to find it than following the arrows */
function left(k) { const have = k.owner.slice(), t = k.t.filter((x) => x.state === 'run' || x.state === 'wait').map((x) => ({ i: x.i, need: x.plan.slice(x.pc) })); for (;;) { const n = t.findIndex((x) => k.t[x.i].state === 'run' || x.need.every((a) => have[a] === null)); if (n < 0) return t.map((x) => x.i); const [x] = t.splice(n, 1); have.forEach((o, a) => { if (o === x.i) have[a] = null; }); for (const y of t) if (k.t[y.i].state === 'run') y.free = 1; } }
function wild(runs) {
  const r = dice(9); let wrong = 0; for (let n = 0; n < runs; n++) {
    const b = new Bank({ accounts: 2 + Math.floor(r() * 7), threads: 2 + Math.floor(r() * 7), rule: ['payer', 'small', 'back'][n % 3], seed: n + 1 });
    for (let z = 0; z < 600 && b.able.length; z++) {
      b.turn(b.any()); const ring = b.ring; for (const [a, o] of b.owner.entries()) if (o !== null && !b.t[o].holds.includes(a)) wrong++; if (b.t.some((t) => t.holds.some((a) => b.owner[a] !== t.i))) wrong++;
      if (ring && (n % 3 || !ring.every((i, q) => b.owner[b.t[i].wants] === ring[(q + 1) % ring.length]) || !ring.every((i) => b.waiting.some((t) => t.i === i)))) wrong++;
      if (b.stuck !== (b.able.length === 0) || (b.stuck && !ring)) wrong++;
    } if (n % 3 && (b.stuck || !b.done)) wrong++;
  } return wrong;
}
const TWO = [[0, 1], [1, 0]], both = (f) => { const w = ways(new Locks(TWO, { first: f })); return [w.all, w.stuck, w.all]; }, id = (a) => a;

export default () => {
  const t = [], ring3 = [[0, 1], [1, 2], [2, 0]], k = new Locks(TWO), M = scene.create({ ring() {} }).mission;
  t.push(['who pays first: every order of turns, counted twice', both(PAYER), words([[0, 1], [1, 0]])], ['the smaller number first', both(smaller(id)), words([[0, 1], [0, 1]])], ['by hand: one after the other 2, mixed after both locks 6 that end well and 4 that do not', words([[0, 1], [1, 0]]).slice(0, 2), [10, 4]]);
  const w3 = ways(new Locks(ring3, { locks: 3 })); t.push(['three in a circle', [w3.all, w3.stuck, w3.all], words(ring3)]);
  t.push(['at the start they can be saved', lost(k), false]); k.step(0); t.push(['after the first lock too', lost(k), false]); k.step(1); t.push(['when both have one it is too late', lost(k), true], ['and nobody waits yet', k.waiting.length, 0]); k.run([0, 1]); t.push(['the circle', k.ring, [0, 1]], ['all four conditions', k.four, [true, true, true, true]]);
  t.push(['with one order the second one waits with empty hands', new Locks(TWO, { first: smaller(id) }).run([0, 1]).four, [true, false, true, false]]);
  let odd = 0; for (let a = 11; a < 40; a++) for (let b = 11; b < 40; b++) { const v = M.check({ a, b }).ok; if (v !== (a === b ? 'illegal' : a % 10 === b % 10 ? 'broken' : 'same')) odd++; } t.push(['the last digit: only a tie breaks it', odd, 0]);
  t.push(['150 random banks: every lock has one owner, the circle is a circle, and only "who pays first" gets stuck', wild(150), 0]); return t;
};
