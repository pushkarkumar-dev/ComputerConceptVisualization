/* Values worked out by hand, every order of small cases, and random runs. */
import { Race, byDice, runs, stats, need, worst, orders, paused } from '../../run/sims/cas.js';
import scene, { tried } from '../../run/scenes/lock-free-vs-wait-free.js';
const play = (how, order) => { const m = new Race({ how, value: 4 }); for (const i of order) m.step(i); return m; }, fin = (m) => m.t.map((t) => t.fin).join();
const MOVES = ['wait', 'take', 'put A', 'put B', 'put C'], FOUR = MOVES.flatMap((a) => MOVES.flatMap((b) => MOVES.flatMap((c) => MOVES.map((d) => [a, b, c, d]))));
/* the stack after these moves, worked out a second time with plain lists */
const after = (ops) => { let s = ['A', 'B', 'C'], h = []; for (const o of ops) { if (o === 'take' && s.length) h.push(s.shift()); else if (o.startsWith('put') && h.includes(o.at(-1))) { h = h.filter((x) => x !== o.at(-1)); s = [o.at(-1), ...s]; } } return s.join(''); };
const mixed = (how, n, seed) => { const m = runs(new Race({ how, n }), byDice(seed), 900), sum = (l) => l.reduce((a, b) => a + b, 0), got = how === 'help' ? sum(m.served) : sum(m.t.map((t) => t.fin)) + (how === 'lock' && m.key !== null && m.op(m.key) === 'back' ? 1 : 0); return m.value === got && m.added === got && (how === 'help' ? m.t.every((t) => t.most <= 8) : how === 'cas' || !m.lost) && (how !== 'cas' || m.swaps - m.lost === m.added); };
/* Break it for 20 seconds: what the page counts. pause: this thread is pressed after two seconds */
const live = (v, pause) => { const s = scene.create({ ring: () => {} }); s.free(v); for (let i = 0; i < 600; i++) { s.tick(1 / 30); if (i === 60 && pause !== undefined) s.press('thread' + pause); } const m = s.meters(); return { added: +m[0][1].replace(/,/g, ''), first: +m[3][1].replace(/,/g, '') }; };
export default () => [
  ['two threads read 4, both make 5: the second swap fails, and the counter says 5', [play('cas', [0, 1, 0, 1, 0, 1]).value, play('cas', [0, 1, 0, 1, 0, 1]).lost], [5, 1]],
  ['after three more steps the second one is done too', [play('cas', [0, 1, 0, 1, 0, 1, 1, 1, 1]).value, fin(play('cas', [0, 1, 0, 1, 0, 1, 1, 1, 1]))], [6, '1,1,0']],
  ['the thread with the key is paused: the others ask 50 times and get nothing', play('lock', [0, 0, ...Array(100).fill().map((_, i) => 1 + i % 2)]).value, 4],
  ['without a key: thread 1 is paused before its swap, thread 2 adds 10 times in 30 steps', play('cas', [0, 0, ...Array(30).fill(1)]).value, 14],
  ['fetch and add: nine steps, nine additions', play('faa', [2, 0, 1, 1, 0, 2, 0, 0, 0]).value, 13],
  ['help: thread 1 tells, 2 and 3 get through before it, and 3 has done the work of 1', (() => { const m = play('help', [1, 1, 1, 0, 0, 0, 1, 0, 2, 2, 2, 0, 0, 2, 0, 0]); return [m.value, fin(m), m.t[0].most, m.t[0].given, m.t[0].lost]; })(), [7, '1,1,1', 8, 1, 2]],

  ['orders by hand: 6 over 3 for two swaps, 6! / (2! 2! 2!) for three threads that fetch and add twice, and with a lock only who comes first', [orders('cas', 2, 1).orders, orders('faa', 3, 2).orders, orders('lock', 3, 2).orders, orders('lock', 2, 1).orders], [20, 90, 90, 2]],
  ['three threads, every order there is: never a wrong number, nobody stuck', ['lock', 'cas', 'faa', 'help'].map((how) => { const o = orders(how, 3, 1); return o.wrong + o.stuck; }), [0, 0, 0, 0]],
  ['alone, in the worst of all orders: three steps for each time that another one gets through, and three more', [1, 2, 3, 4].map((k) => worst('cas', 2, k).most), [9, 15, 21, 27]],
  ['with help, in the worst of all orders, up to four additions by each of the others', worst('help', 2, 4).most, 8],
  ['so many orders are in that, and so few different situations: never a wrong number, nobody stuck', (() => { const o = orders('help', 3, [1, 4, 4]); return [`${Math.floor(o.orders / 1e15)} quadrillion`, o.situations.toLocaleString('en-US'), o.wrong, o.stuck]; })(), [...tried, 0, 0]],
  ['the enemy on the page finds the worst order', [1, 2, 3, 4].map((k) => [need('cas', k), need('help', k), need('faa', k)].join()), ['9,8,1', '15,8,1', '21,8,1', '27,8,1']],

  ['240 random runs: no addition lost, none counted twice, never more than 8 steps with help', ['lock', 'cas', 'faa', 'help'].flatMap((how) => [2, 3, 5, 16].flatMap((n) => Array.from({ length: 15 }, (_, s) => mixed(how, n, s + 1)))).filter((ok) => !ok).length, 0],
  ['an enemy: with a lock nothing goes on, with a swap the others do and thread 1 never, with help everybody does', ['lock', 'cas', 'help'].map((how) => { const s = stats({ how, n: 3, who: 'enemy', steps: 3000 }); return [s.stuck, s.added > 0, s.first > 0].join(); }), ['true,false,false', 'false,true,false', 'false,true,true']],
  ['Break it does what its sentence says: lock and enemy, nobody adds anything. Swap and enemy, thread 1 never', [3, 16].flatMap((n) => [live({ n, how: 'lock', who: 'enemy' }).added, live({ n, how: 'cas', who: 'enemy' }).first]), [0, 0, 0, 0]],
  ['and with a swap, pausing thread 1 stops nobody', (() => { const a = live({ n: 3, how: 'cas', who: 'dice' }, 0); return a.added > 5; })(), true],
  ['16 threads and dice: 83 of 100 swaps fail, as the answers say', Math.round(stats({ how: 'cas', n: 16, who: 'dice', steps: 12000 }).fail * 100), 83],
  ['the more threads, the more swaps fail', (() => { const l = [2, 3, 4, 8, 16].map((n) => stats({ how: 'cas', n, who: 'dice', steps: 6000 }).fail); return l.every((v, i) => !i || v > l[i - 1]) && l[4] > .75; })(), true],

  ['ABA: take A, take B, put A back. The swap works, and B is on top although thread 2 has it', (() => { const s = paused({ ops: ['take', 'take', 'put A', 'wait'] }); return [s.swap.ok, s.top, s.hand.join(), s.wrong]; })(), [true, 'B', 'B', true]],
  ['A off and on again: B is still below it, the swap is right', (() => { const s = paused({ ops: ['take', 'put A', 'wait', 'wait'] }); return [s.swap.ok, s.top, s.wrong]; })(), [true, 'B', false]],
  ['all 625 pauses: it goes wrong when A is on top again and the rest is not B on C', FOUR.filter((ops) => paused({ ops }).wrong !== (after(ops)[0] === 'A' && after(ops) !== 'ABC')).length, 0],
  ['and with a number that counts every change it never does', [0, 1, 2, 3, 4].flatMap((rounds) => FOUR.filter((ops) => paused({ ops, ver: 'all', rounds }).wrong)).length, 0],
  ['with three bits the number is 0 again after 8 changes, and it goes wrong', (() => { const s = paused({ ops: ['take', 'take', 'take', 'put A'], ver: 'three', rounds: 2 }); return [s.n, s.tag(s.n), s.wrong]; })(), [8, 0, true]],
];
