/* The switch by hand, and the shop around it: 20 threads, 20 requests a second, every second one is a product page that calls the reviews. */
import { Calls, Breaker } from '../../run/sims/calls.js';

export default () => {
  const call = (n) => ({ r: { n } }), feed = (b, list, t = 0) => { [...list].forEach((k, i) => b.note({ o: 'ok', x: 'cut', e: 'error', m: 'missing' }[k], t + i / 10, call(i))); return b.state; };
  const made = (o, list) => { const b = new Breaker(o); return feed(b, list); };
  /* open since 1.0 (ten bad calls from 0.1 on), pause of 5 seconds */
  const b = new Breaker(); feed(b, 'xxxxxxxxxx', .1); const at = b.since, early = b.may(at + 4.9, call(20)), one = call(21), first = b.may(at + 5, one), half = b.state, second = b.may(at + 5.1, call(22)); b.note('cut', at + 8, one); const again = b.state, late = b.may(at + 12.9, call(23)), two = call(24), third = b.may(at + 13, two); b.note('ok', at + 13.4, two);
  const DAY = { rate: 20, limit: 3, slow: 4, workers: 10, room: 20, brief: .1, most: 12, other: (n) => n % 2 === 1 }, shop = (sw, seed = 3) => { const c = new Calls({ ...DAY, seed, gate: sw ? new Breaker(sw) : null }).run(11); c.hush(); return c; }, waits = (c) => c.lanes.filter((l) => l.call && !l.call.r.other).length;
  const stuck = (seed) => { const c = shop(null, seed); let t = 0; while (waits(c) < 20 && t < 9) { c.run(.05); t += .05; } return t; }, opens = (seed) => { const c = shop({}, seed); let t = 0; while (c.gate.state === 'closed' && t < 9) { c.run(.05); t += .05; } return t; }, seeds = Array.from({ length: 12 }, (_, i) => i + 1);
  const calm = shop({}); calm.run(8); const bare = shop(null); bare.run(8);
  /* random switches in random shops: no call while open, never more tests than allowed, and it opens only for a reason */
  let bad = 0; for (let s = 1; s <= 60; s++) {
    const o = { limit: [.1, .3, .5, .9][s % 4], size: 4 + s % 17, pause: .5 + s % 5, trials: 1 + s % 3 }; o.least = 1 + (s * 7) % o.size; const g = new Breaker(o), c = new Calls({ ...DAY, seed: s, limit: .4 + s % 3, gate: g, fate: (q) => ((q.r.n * 13 + s) % 10 < s % 9 ? ['error', 'hang', 'missing'][s % 3] : null) });
    g.onchange = (now) => { if (now === 'open' && g.past.at(-2)[1] === 'closed' && (g.last.length < o.least || g.bad / g.last.length < o.limit - 1e-9)) bad++; }; const may = g.may.bind(g); g.may = (t, q) => { const r = may(t, q); if (r && g.state === 'open') bad++; if (g.out > o.trials) bad++; return r; };
    for (let k = 0; k < 60; k++) { c.run(.2); if (k === 30 && s % 2) c.hush(); if (k === 45) c.hush(0); if (g.last.length > o.size) bad++; } if (s % 3 === 2 && s % 2 === 0 && g.opened && !c.cuts) bad++; if (c.asked !== c.ok + c.failed + c.shed + c.busy + c.line.length + c.noes + c.spared + c.log.filter((q) => q.what === 'other').length && c.keep === Infinity) bad++;
  }
  return [
    ['4 bad of 10: closed', made({}, 'ooooooxxxx'), 'closed'], ['5 bad of 10: open', made({}, 'oooooxxxxx'), 'open'], ['9 calls, all bad: it does not judge yet', made({}, 'xxxxxxxxx'), 'closed'], ['the tenth opens it', made({}, 'xxxxxxxxxx'), 'open'],
    ['from 1 call on: 1 bad is 100%', made({ least: 1 }, 'x'), 'open'], ['the first bad one has left the ten', made({}, 'xooooooxxxx'), 'closed'], ['its own errors count', made({}, 'oooooeeeee'), 'open'], ['"not found" does not', made({}, 'mmmmmmmmmm'), 'closed'], ['unless all that is not ok counts', made({ ill: (w) => w !== 'ok' }, 'omomomomom'), 'open'],
    ['nobody before the pause is over', early, false], ['then one', [first, half, second], [true, 'half', false]], ['it fails: open for a new pause', [again, late, third], ['open', false, true]], ['it comes back: closed, with an empty memory', [b.state, b.last.length, b.opened], ['closed', 0, 2]],
    ['10 pages a second × 3 seconds = 30 threads, and there are 20', DAY.rate / 2 * DAY.limit > 20, true], ['about two seconds until all threads wait', seeds.every((s) => stuck(s) > 1.2 && stuck(s) < 2), true], ['it opens when the calls run into the timeout of 3 seconds', seeds.every((s) => opens(s) > 2.7 && opens(s) < 3.3), true],
    ['8 seconds later without a switch: people cannot pay as before', bare.lately('other', 2) < 18 && bare.shed > 20, true], ['with it they can', [calm.lately('other', 2) >= 19, calm.lately('shed', 2), calm.line.length], [true, 0, 0]], ['random switches', bad, 0],
  ];
};
