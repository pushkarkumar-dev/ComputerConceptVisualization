/* Worked out by hand. The way to the shop: 10 ms to the resolver and back, 20 to the root, 30 to .com, 90 to the owner: 150.
   120 resolvers asked evenly over the last hour, one every half minute: after 12 minutes 24 answers have run out, after 30 minutes 60, after 60 all. */
import { Resolver, Field, moved, world, OLD, NEW, SHOP, DAY } from '../../run/sims/names.js';
import { dice } from '../../run/pen.js';
import scene from '../../run/scenes/dns.js';
export default () => {
  const who = (q) => q.hops.map((h) => h.who), r = new Resolver(), first = r.ask(SHOP, 0), again = r.ask(SHOP, 59), mail = r.ask('mail.example.com', 1), late = r.ask(SHOP, 60), days = r.ask(SHOP, 3 * DAY), roll = dice(9);
  const z = world(), n = new Resolver(z), no = n.ask('new.example.com', 0); z['example.com'].names['new.example.com'] = [NEW, 60]; const still = n.ask('new.example.com', 14), then = n.ask('new.example.com', 15), f = new Field({ move: 0 }), at = [0, 12, 30, 59, 60].map((t) => f.to(t).old);
  let kept = 0, wrong = 0, bound = 0; for (let i = 0; i < 200; i++) {
    /* chance changes the address while a resolver asks again and again: it is never more than one time to live behind, and never invents anything */
    const zones = world(), q = new Resolver(zones); let t = 0, now = OLD, since = -1e9; for (let k = 0; k < 25; k++) { t += roll() * 40; if (roll() < .3) { now = `10.0.0.${k}`; since = t; zones['example.com'].names[SHOP] = [now, 60]; t += roll() * 5; } const a = q.ask(SHOP, t); if (a.address !== now && t - since > 60) kept++; if (!a.address) wrong++; }
    /* nobody keeps the old address longer than the old time to live, and lowering it early enough brings that down to a minute */
    const ttl = [5, 60, 240, DAY][Math.floor(roll() * 4)], before = [5, 30, 60, 240, DAY][Math.floor(roll() * 5)]; if (i < 40) { const m = moved({ ttl, before }); if (before >= ttl ? m.old > 0 : m.old === 0 || m.last > ttl - before + 1e-6) bound++; }
  }
  /* the old server is switched off at the move: before it nobody sees an error, and after it somebody does */
  const s = scene.create({ ring() {} }), wrongly = []; s.free({ ttl: 60, before: 60, old: 'off' }); for (let i = 0; i < 600; i++) { s.tick(1 / 60); wrongly.push([/^The shop is at its old/.test(s.tell().text), s.meters()[2][1]]); if (wrongly.length > 1 && !wrongly.at(-1)[0] && wrongly.at(-1)[1]) break; }
  return [
    ['errors before the move, and after it', [Math.max(...wrongly.filter((q) => q[0]).map((q) => q[1])), wrongly.at(-1)[1] > 0], [0, true]],
    ['the first time: root, .com, the owner', who(first), ['root', 'com', 'example']], ['and it takes', [first.address, first.ms], [OLD, 150]], ['59 minutes later: nobody is asked', [who(again), again.ms], [[], 10]], ['another name of the same owner', [who(mail), mail.ms], [['example'], 100]], ['after one hour: only the owner', who(late), ['example']], ['after three days: all three', who(days), ['root', 'com', 'example']],
    ['a name that does not exist, asked by a resolver that knows nothing yet', [no.address, who(no)], [null, ['root', 'com', 'example']]], ['created, but the no is kept for 15 minutes', [still.address, who(still)], [null, []]], ['and then', then.address, NEW],
    ['old addresses after 0, 12, 30, 59 and 60 minutes', at, [120, 96, 60, 2, 0]], ['lowered at the moment of the move: after 20 minutes', new Field({ start: -2, lowered: 0, move: 0 }).to(20).old, 80], ['one hour before: after one minute', moved({ ttl: 60, before: 60 }).old, 0], ['one day, lowered one hour before: at the most 23 hours', [moved({ ttl: DAY, before: 60 }).old > 100, moved({ ttl: DAY, before: 60 }).last <= 23 * 60], [true, true]],
    ['questions in one hour: kept for an hour, for a minute', [60, 1].map((ttl) => new Field({ ttl }).to(60).asked), [120, 7200]], ['200 resolvers by chance: an answer older than its time', kept, 0], ['an answer that nobody gave', wrong, 0], ['40 moves: longer than the old time allows', bound, 0],
  ];
};
