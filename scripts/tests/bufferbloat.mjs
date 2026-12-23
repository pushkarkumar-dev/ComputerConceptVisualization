/* Bufferbloat: 1,500 bytes at 10 Mbit/s are 1.2 ms. The laws of RFC 8289 (CoDel) and RFC 8290 (FQ-CoDel) by hand, and random queues. */
import { Pipe } from '../../run/sims/pipe.js';
import { dice } from '../../run/pen.js';

const r1 = (n) => Math.round(n * 10) / 10, CALL = { every: 20, size: 200, rtt: 40 }, line = (o) => new Pipe({ rate: 10, room: 1000, fast: 10, ...o });
/* a sender that never slows down, 20 Mbit/s into 10: the queue is over 5 ms from some moment on. 100 ms later the first packet goes, and the next ones
   after 100 / sqrt(1), 100 / sqrt(2), 100 / sqrt(3), … ms, each at the next packet that leaves (1.2 ms) */
function law() { const s = line({ how: 'codel', flows: [{ rule: 'deaf', speed: 20, rtt: 40 }] }), at = []; let over = 0; s.hear = (k, p) => { if (k === 'drop') at.push(s.t); if (k === 'serve' && !over && p.on - p.in >= 5) over = s.t; }; s.run(700); const gaps = [at[0] - over, ...at.slice(1, 6).map((t, i) => t - at[i])]; return [100, 100, 70.7, 57.7, 50, 44.7].every((g, i) => Math.abs(gaps[i] - g) < 1.3); }
/* four senders with 10 Mbit/s each on a line of 10: a queue for each gives each a quarter, also when the packets of one are small */
function fair(sizes) { const s = line({ how: 'fq', flows: sizes.map((size) => ({ rule: 'deaf', speed: 10, rtt: 40, size })) }).run(1500).mark().run(4000); return s.flows.map((f) => r1(s.speed(f))); }
const words = (o, from, ms) => { const s = line(o).run(from), w = []; s.hear = (k, p) => { if (k === 'serve' && p.f.every) w.push(p.on - p.in); }; s.run(ms); return Math.max(...w); }, UP = { rtt: 40, window: 10, rule: 'cubic', start: 200 };
/* a crowd of 40 packets at once needs 40 times 1.2 ms */
function crowd() { const s = line({ flows: [{ rtt: 40, window: 40, end: 40 }] }), t = []; s.hear = (k) => { if (k === 'serve') t.push(s.t); }; s.run(400); return [t.length, r1(t.at(-1) + 1.2 - t[0])]; }
/* whatever happens to the rule of the queue while packets wait, none is lost or doubled */
function wild(runs) {
  const r = dice(5), pick = (l) => l[Math.floor(r() * l.length)]; let wrong = 0;
  for (let k = 0; k < runs; k++) {
    const s = line({ rate: pick([2, 10, 30]), room: pick([5, 60, 400]), how: pick(['tail', 'codel', 'fq']), flows: [CALL, ...Array.from({ length: 1 + Math.floor(r() * 3) }, () => ({ ...UP, start: r() * 100 }))], seed: k + 1 }); let sent = 0, gone = 0, home = 0; const send = s.send.bind(s); s.send = (f, q) => { sent++; send(f, q); }; s.hear = (w) => { if (w === 'drop') gone++; if (w === 'reach') home++; };
    for (let i = 0; i < 8; i++) { s.run(220); s.change(pick(['tail', 'codel', 'fq']), r() < .3); const q = [s.one, ...s.flows.map((f) => f.q)]; if (q.some((a) => a.bytes !== a.list.reduce((n, p) => n + p.size, 0) || a.list.some((p, j) => j && p.in < a.list[j - 1].in))) wrong++; if (sent !== gone + home + [...s.live].filter((p) => p.st !== 'back').length) wrong++; }
  } return wrong;
}
export default () => [
  ['1,000 packets of 1,500 bytes at 10 Mbit/s, in ms', line({}).time(1500) * 1000, 1200],
  ['the longest wait of a word behind 1,000 places, about 1.2 s', Math.round(words({ flows: [CALL, UP] }, 2000, 1500) / 100) / 10, 1.2],
  ['with 50 places never more than 50 times 1.2 ms', words({ room: 50, flows: [CALL, UP] }, 1000, 5000) <= 60, true],
  ['CoDel: when the packets go', law(), true],
  ['a queue for each: a word waits for the packet that is leaving', words({ how: 'fq', flows: [CALL, UP] }, 500, 5000) <= 1.2 + 1e-6, true], ['with three uploads: for one more of each at most', words({ how: 'fq', flows: [CALL, UP, UP, UP] }, 500, 5000) <= 4.8 + 1e-6, true],
  ['four equal senders', fair([1500, 1500, 1500, 1500]), [2.5, 2.5, 2.5, 2.5]], ['three, one with small packets', fair([1500, 1500, 500]), [3.3, 3.3, 3.3]],
  ['40 packets at once: how many, and for how long', crowd(), [40, 48]],
  ['random queues: nothing appears, nothing vanishes', wild(20), 0],
];
