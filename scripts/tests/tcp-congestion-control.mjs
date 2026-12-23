/* TCP congestion control: values worked out by hand for a line of 12 Mbit/s (one packet of 1,500 bytes in each millisecond), a round trip
   of 16 ms and a queue of 8 places, and random runs in which no packet may appear or vanish. */
import { Pipe } from '../../run/sims/pipe.js';
import { dice } from '../../run/pen.js';

const near = (got, want, part) => Math.abs(got - want) <= part * Math.abs(want);
/* one sender alone: the window at the end of each round trip, the first loss, the teeth of the saw */
function alone() {
  const s = new Pipe({ flows: [{ rtt: 16 }] }), f = s.flows[0], at = [], cuts = []; for (const t of [15, 31, 47, 63, 79]) { s.run(t - s.t); at.push(f.w); }
  s.hear = (k) => { if (k === 'cut') cuts.push([s.t, f.before, f.w, s.drops]); }; s.run(3000); const [a, b, c] = cuts.slice(-3), tooth = c[0] - b[0]; return { at, cuts, tooth, last: [c[1], c[2]], each: c[3] - b[3], same: near(tooth, b[0] - a[0], .01), f, s };
}
/* a tooth by hand: from 12 up to 25 the window adds one for each round trip, which takes 16 ms, and one more for each packet above 16. Then the news of
   the loss needs a round trip of 24 ms and three more answers, and the packet that is sent again one more round trip */
const tooth = () => { let t = 0; for (let w = 12; w < 25; w++) t += Math.max(16, w); return t + 24 + 3 + 24; };
/* no answer at all: the timer rings after the round trip and at least 200 ms */
function silent() { const s = new Pipe({ flows: [{ rtt: 16 }] }).run(1200), f = s.flows[0]; let last = 0, woke = 0, w = 0; s.hear = (k) => { if (k === 'answer' && !woke) last = s.t; if (k === 'silence') { woke = s.t; w = f.w; } }; s.close(60); s.run(300); return [woke - last > 200 && woke - last < 240, w]; }
/* CUBIC on a wide road, cut at 100 packets: W(t) = 0.4 (t - K)^3 + 100, and K is the cube root of 30 / 0.4 = 4.217 seconds. By hand after half a second, 1 and 2 s: 79.5, 86.7, 95.6 */
function cubic() { const s = new Pipe({ flows: [{ rtt: 40, rule: 'cubic', window: 60 }], rate: 24, room: 400 }), f = s.flows[0]; f.limit = 60; s.run(300); f.w = 100; s.run(200); f.wmax = 0; s.less(f, 100); const w = f.w, l = [[500, 79.5], [500, 86.7], [1000, 95.6]].map(([ms, x]) => { s.run(ms); return near(f.w, x, .002); }); return [w, near(f.K, 4.217, 1e-3), l.every(Boolean)]; }
/* random loss: a Reno window is about 1.22 divided by the square root of the loss, on average (Mathis and others, 1997) */
function mathis(p) { const s = new Pipe({ flows: [{ rtt: 64 }], loss: p * 100, room: 64, seed: 5 }).run(2000).mark().run(40000); return near(s.speed(s.flows[0]), Math.sqrt(1.5 / p) * 12000 / 64 / 1000, .25); }
/* random lines and senders: count everything again from the outside */
function wild(runs) {
  const r = dice(11), pick = (l) => l[Math.floor(r() * l.length)]; let wrong = 0;
  for (let k = 0; k < runs; k++) {
    const flows = Array.from({ length: 1 + Math.floor(r() * 3) }, () => ({ rtt: pick([8, 16, 40]), rule: pick(['reno', 'cubic', 'reno']), start: r() * 200 })), s = new Pipe({ flows, room: pick([1, 3, 8, 30]), how: pick(['tail', 'tail', 'codel', 'fq']), loss: pick([0, 0, 1, 5]), jitter: pick([0, 1]), seed: k + 1 });
    let sent = 0, gone = 0, home = 0; const send = s.send.bind(s); s.send = (f, q) => { sent++; send(f, q); }; s.hear = (w, p) => { if (w === 'drop') gone++; if (w === 'reach') home++; if (s.how === 'tail' && s.waiting > s.room) wrong++; if (w === 'answer' && p.f.flight > Math.max(p.f.w, p.f.before || 0) + 1) wrong++; };
    if (k % 5 === 0) s.after(700, () => s.close(50)); s.run(2500); const road = [...s.live].filter((p) => p.st !== 'back').length;
    if (sent !== gone + home + road) wrong++; if (s.came * 8 / 1000 > s.t * s.rate + 12) wrong++; for (const f of s.flows) if (f.got !== f.next + f.have.size || f.next > f.high || f.w < 1) wrong++;
  } return wrong;
}
export default () => {
  const a = alone(), [quiet, one] = silent(), [cut, K, back] = cubic();
  return [
    ['the window after 1 to 5 round trips', a.at, [1, 2, 4, 8, 16]],
    ['the first cut: window before', a.cuts[0][1], 48], ['the first cut: window after', a.cuts[0][2], 24], ['packets lost before the sender hears of it', a.cuts[0][3], 20],
    ['16 on the road and 8 in the queue: the 25th is lost, and the window falls to 12', a.last, [25, 12]], ['one packet for each tooth', a.each, 1], ['every tooth is the same', a.same, true], ['length of a tooth in ms', near(a.tooth, tooth(), .03), true],
    ['no answer: more than 200 ms, less than 240', quiet, true], ['then a window of', one, 1],
    ['CUBIC keeps 70 of 100', cut, 70], ['K, in seconds', K, true], ['the curve back to 100', back, true],
    ['1% random loss', mathis(.01), true], ['0.25% random loss', mathis(.0025), true],
    ['random runs: nothing appears, nothing vanishes', wild(24), 0],
  ];
};
