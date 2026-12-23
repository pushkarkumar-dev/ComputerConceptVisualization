/* Worked out by hand, 36 files of 3 packets, 100 ms for there and back, a packet every 2 ms.
   HTTP/1.1, one connection: the question needs 50 ms, the third packet leaves 4 ms after the first and needs 50 ms: 104 ms for a file, 36 x 104 = 3,744.
   HTTP/2: the questions arrive at 50. 10 packets leave, their receipts come from 150 on, one every 2 ms, and each lets two go: 20, then 40, then the last 38 from 350 on. The last one leaves at 350 + 37 x 2 = 424 and arrives at 474. */
import { Load, Mean, nextOf } from '../../run/sims/page-load.js';
import { dice } from '../../run/pen.js';
export default () => {
  const P = { files: 36, size: 3 }, L = (o) => new Load({ ...P, ...o }), roll = dice(5), any = (l) => l[Math.floor(roll() * l.length)], one = L({ http: 1, conns: 1 }), six = L({ http: 1 }), two = L({}), hit = L({ lose: [20] }), safe = L({ lose: [20], http: 3 }); let open = 0, early = 0, fast = 0, order = 0, same = 0;
  for (let i = 0; i < 150; i++) {
    const o = { files: 2 + Math.floor(roll() * 30), size: 1 + Math.floor(roll() * 6), rtt: any([20, 50, 100, 200]), loss: any([0, .01, .05, .15]), seed: i + 1 }, l = new Load({ ...o, http: any([1, 2, 3]) }), least = o.rtt + (o.files * o.size - 1) * 2;
    if (!Number.isFinite(l.end)) open++; if (l.packets.some((q) => !q.lost && q.use < q.till - 1e-6)) early++; if (l.end < least - 1e-6) fast++;      // no page is faster than the line can carry it
    if (l.o.http !== 3) for (const c of l.c) { const got = l.packets.filter((q) => q.c === c.id && !q.lost && Number.isFinite(q.use)).sort((a, b) => a.number - b.number || a.use - b.use), first = new Map(); for (const q of got) if (!first.has(q.number)) first.set(q.number, q.use); const t = [...first.values()]; if (t.some((x, k) => k && x < t[k - 1] - 1e-6)) order++; }      // handed over in the order of the connection
    const a = new Load({ ...o, http: 2 }), b = new Load({ ...o, http: 3 }); if (Math.abs(a.end - b.end) > 1e-6 || b.done.some((t, f) => t > a.done[f] + 1e-6)) same++;      // HTTP/3 ends at the same moment, and no file comes later
  }
  /* somebody presses "lose the next packet" at any moment, twice: what has happened stays as it was */
  let past = 0, dead = 0; const story = (l, ms) => JSON.stringify(l.packets.filter((q) => q.at <= ms).map((q) => [q.at, q.file, q.i, q.at + l.o.rtt / 4 <= ms && !!q.lost]));
  for (let i = 0; i < 60; i++) { const o = { files: 36, size: 1 + Math.floor(roll() * 6), rtt: any([20, 50, 100, 200]), loss: any([0, 0, .05]), seed: i + 1, http: any([1, 2, 3]) }; let l = new Load(o), ms = 0, lose = []; for (let press = 0; press < 2; press++) { ms += roll() * l.end * .6; const n = nextOf(l, ms), before = story(l, ms); if (n === null) break; lose = [...lose, n]; l = new Load({ ...o, lose }); if (story(l, ms) !== before) past++; if (!l.packets.find((q) => q.n === n).lost) dead++; } }
  return [
    ['one connection, HTTP/1.1', one.end, 3744], ['its second question waits for the first file', one.asks[1].at, one.done[0]], ['HTTP/2', two.end, 474], ['packets in each round trip', two.rounds(), [10, 20, 40, 38]], ['six connections: six rounds of 18', six.rounds(), [18, 18, 18, 18, 18, 18]], ['six connections', six.end, 654],
    ['every packet is sent once when nothing is lost', [one, six, two].map((l) => l.packets.length), [108, 108, 108]], ['one lost packet: 33 other files wait, with HTTP/3 none', [hit.late(), safe.late()], [{ own: 1, others: 33 }, { own: 1, others: 0 }]], ['the window is halved once', hit.cuts.map((c) => c.from / c.to), [2]], ['over six connections, only one of them', L({ http: 1, lose: [22] }).cuts.length, 1],
    ['120 presses at any moment: something past has changed', past, 0], ['a press that loses nothing', dead, 0], ['all packets have passed: nothing to lose', nextOf(two, 999), null],
    ['0% and 5% loss: who is ahead?', [0, .05].map((loss) => (Mean.of({ ...P, http: 1, loss }, 40) < Mean.of({ ...P, http: 2, loss }, 40) ? 'six' : 'one')), ['one', 'six']], ['150 pages by chance: one never ends', open, 0], ['used before it is there', early, 0], ['faster than the line', fast, 0], ['out of order', order, 0], ['HTTP/3 against HTTP/2', same, 0],
  ];
};
