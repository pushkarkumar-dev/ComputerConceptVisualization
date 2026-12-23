/* Paxos for one value. By hand: one round without trouble, what a second proposer may ask for, an old message, the duel.
   Then random runs with everything that can go wrong at once: messages that are lost, late or come twice, servers and proposers that
   crash and come back. Never two different values. And with one rule taken away, some of the same runs do break. */
import { Paxos } from '../../run/sims/paxos.js';
import { dice } from '../../run/pen.js';
import scene from '../../run/scenes/paxos-made-simple.js';

const hand = (o) => new Paxos({ auto: false, again: false, ...o }), ALL = [0, 1, 2, 3, 4], values = (s) => s.chosen.map((c) => [c.n, c.v]);
/* A brings tea to the servers in reach and dies, then B asks only these servers and goes on */
const relay = (reach, only, rules) => { const s = hand({ rules }); s.ask(0); s.run(105); ALL.forEach((i) => s.set(0, i, { cut: !reach.includes(i) })); s.propose(0); s.run(55); s.kill(0); s.ask(1, only); s.run(105); s.propose(1); s.run(105); return s; };

function wild(seed, rules) {
  const r = dice(seed * 7 + 1), np = 2 + Math.floor(r() * 2), n = r() < .7 ? 5 : 3, s = new Paxos({ n, wants: ['tea', 'coffee', 'milk'].slice(0, np), seed, delay: [5, 20 + r() * 300], loss: r() * .4, twice: r() * .3, think: r() * 60, wait: [0, 50 + r() * 500], limit: 100 + r() * 500, rules });
  s.proposers.forEach((p) => { p.next = r() * 300; });
  for (let k = 0; k < 250; k++) {
    s.run(20); const x = r(), i = Math.floor(r() * n), p = Math.floor(r() * np), q = s.proposers[p];
    if (x < .03) s.crash(i); else if (x < .1) s.start(i); else if (x < .12) s.kill(p); else if (x < .18) { s.wake(p); if (q.phase === 'idle') s.ask(p); } else if (x < .24 && q.up && q.phase === 'done') s.ask(p);
  }
  return s;
}

export default () => {
  const t = [], M = scene.create({ ring() {} }).mission;
  const a = hand(); a.ask(0); a.run(95); t.push(['two trips of 50 ms: nobody has answered after 95 ms', a.proposers[0].heard.size, 0]); a.run(5); t.push(['then three promises are enough', [a.proposers[0].phase, a.proposers[0].heard.size], ['ready', 3]]);
  a.propose(0); a.run(50); t.push(['tea is chosen after 150 ms, and A does not know it yet', [values(a), a.chosen[0].t, a.proposers[0].knows], [[[1, 'tea']], 150, null]]); a.run(50); t.push(['A knows it after 200 ms', a.proposers[0].knows, 'tea']);

  t.push(['tea on S1 to S3, B hears only S3 of them: it has to ask for tea', values(relay([0, 1, 2], [2, 3, 4])), [[1, 'tea'], [2, 'tea']]], ['tea on S1 and S2, B hears neither: coffee', values(relay([0, 1], [2, 3, 4])), [[2, 'coffee']]], ['tea on S1 alone, B hears it: tea, although it was never chosen before', values(relay([0], [0, 1, 2])), [[2, 'tea']]]);
  const two = hand({ wants: ['tea', 'coffee', 'milk'] }), only = (p, l) => { ALL.forEach((i) => two.set(p, i, { cut: !l.includes(i) })); two.propose(p); two.run(55); ALL.forEach((i) => two.set(p, i, { cut: 0 })); };
  two.ask(0); two.run(105); only(0, [0]); two.ask(1, [2, 3, 4]); two.run(105); only(1, [4]); two.ask(2, [0, 3, 4]); two.run(105); two.propose(2);
  t.push(['tea with 1 and coffee with 2 are reported: the higher number counts', [two.proposers[2].n, two.proposers[2].value], [3, 'coffee']]);

  const o = (check) => { const s = hand({ rules: { check } }); s.ask(0); s.run(105); ALL.forEach((i) => s.set(0, i, { late: 600 })); s.propose(0); s.ask(1); s.run(110); s.propose(1); s.run(900); return s; };
  t.push(['an old "tea, 1" after a promise for 2: five times no', [values(o(true)), o(true).events.filter((e) => e.kind === 'refuse').length], [[[2, 'coffee']], 5]], ['servers that take it all the same: two values', o(false).broken, true]);

  const d = new Paxos({ think: 120, wait: [0, 0] }); d.ask(0); d.run(150); d.ask(1); d.run(60000); t.push(['the duel: nothing after a minute', [d.chosen.length, d.top > 300], [0, true]]);
  const ends = Array.from({ length: 40 }, (_, i) => { const s = new Paxos({ think: 120, wait: [0, 400], seed: i + 1 }); s.ask(0); s.run(150); s.ask(1); while (!s.value && s.t < 20000) s.run(50); return s; }); t.push(['with a random pause all 40 end', ends.filter((s) => s.value && !s.broken).length, 40]);

  const grid = [1, 2, 3, 4].flatMap((reach) => [0, 1, 2].map((k) => M.check({ reach, only: k }).ok)), hold = 'same', bad = 'broken'; t.push(['the mission: it breaks only if tea was chosen and B hears of it once', grid, [hold, hold, hold, hold, hold, hold, hold, hold, bad, hold, hold, hold]]);
  t.push(['the real rule holds in all 12 cases', [1, 2, 3, 4].flatMap((n) => [0, 1, 2].map((k) => relay(ALL.slice(0, n), [k, k + 1, k + 2]).broken)).some(Boolean), false]);

  const runs = Array.from({ length: 300 }, (_, i) => wild(i + 1)), many = (rules) => Array.from({ length: 80 }, (_, i) => wild(i + 1, rules)).some((s) => s.broken);
  t.push(['300 wild runs: never two values', runs.filter((s) => s.broken).length, 0], ['most of them choose one, many of them again and again', [runs.filter((s) => s.value).length > 200, runs.filter((s) => s.chosen.length > 1).length > 150], [true, true]], ['whoever thinks it knows the answer is right', runs.every((s) => s.proposers.every((p) => !p.knows || p.knows === s.value)), true]);
  t.push(['one rule less, and it breaks: own wish, no check, no memory', [many({ follow: 'own' }), many({ check: false }), many({ keep: false })], [true, true, true]]);
  return t;
};
