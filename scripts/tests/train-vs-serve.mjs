/* Training and serving: values worked out by hand, the gradient against small steps, and the batches once more, written differently. */
import { SIZE, BATCH, RATE, Course, rides, seen, score, reach, right, fresh, copy, back, adam, half, memory, valleys } from '../../run/sims/tinynet.js';
import { Batcher, pass, most, lag, rank } from '../../run/sims/batcher.js';
import { dice } from '../../run/pen.js';

/* the error of a batch, without any gradient */
const loss = (w, batch) => batch.reduce((n, q) => { const p = 1 / (1 + Math.exp(-score(w, q.h, q.km))); return n - Math.log(q.y ? p : 1 - p); }, 0) / batch.length;
/* move one weight a little up and a little down: does the error change as the gradient says? The biggest difference of all 33 */
function slopes(seed) { const net = fresh(seed), batch = rides(20, seed + 40), e = 1e-5; back(net, batch); return Math.max(...[...net.w].map((v, i) => { const a = net.w.slice(), b = net.w.slice(); a[i] += e; b[i] -= e; return Math.abs((loss(a, batch) - loss(b, batch)) / (2 * e) - net.g[i]); })); }

/* one GPU, without events: when does the next batch leave, who is in it, when is it done? */
function plain({ rate, most, wait, seed }, n) {
  const r = dice(seed), at = []; for (let t = 0; at.length < n + most; at.push(t)) t += -Math.log(1 - r()) * 1000 / rate; const out = []; let i = 0, free = 0;
  while (i < n) { const t = Math.max(free, Math.min(at[i + most - 1], at[i] + wait)); let k = 0; while (k < most && at[i + k] <= t) k++; free = t + 6.3 + 10.3 * (k - 1) / 31; for (let j = 0; j < k; j++) out.push(+(free - at[i + j]).toFixed(6)); i += k; } return out.slice(0, n);
}
const events = (o, n) => { const s = new Batcher(o), l = []; while (l.length < n) { s.run(s.t + 1000 * n / o.rate / 7 + 1); for (const e of s.events) if (e.kind === 'done') for (const q of e.box.l) l.push(+lag(q).toFixed(6)); s.events = []; } return l.slice(0, n); };
/* random servers: the same waits in both, and nobody is in a batch that is too big */
function wild(runs) { const r = dice(9); let wrong = 0; for (let k = 0; k < runs; k++) { const o = { rate: 5 * 600 ** r(), most: 1 + Math.floor(r() * 64), wait: r() < .2 ? Infinity : r() * 60, seed: 100 + k }, a = events(o, 400), b = plain(o, 400); if (JSON.stringify(a) !== JSON.stringify(b)) wrong++; } return wrong; }

export default () => {
  const t = [], train = rides(320, 11), test = rides(1000, 12), course = new Course(train), w = course.at(600).w, one = fresh(4), was = one.w.slice();
  t.push(['two weights in, a bias and a weight out for 8 neurons, and one bias', SIZE, 33], ['Adam: 33 x 4 numbers x 4 bytes', memory(33, true), 528], ['only weights: 33 x 2 bytes', memory(33, false), 66], ['GPT-2: 1.5 billion x 16 bytes', memory(1.5e9, true), 24e9], ['x 2 bytes', memory(1.5e9, false), 3e9]);
  const w1 = new Float64Array(33); w1[0] = 1; w1[3] = 2; t.push(['one neuron: 2 tanh((18 - 12) / 6)', score(w1, 18, 10), 1.52319]); w1[32] = -.5; t.push(['and a bias of -0.5', score(w1, 18, 10), 1.02319]);
  t.push(['at 8 o\'clock: (40 - 25 - 5 e^-0.6944) x 20 / 60 km', reach(8), 4.1677], ['22 o\'clock and five hours', seen({ h: 22, km: 3 }, { ahead: 5 }).h, 3], ['16.09344 km are 10 miles', +seen({ h: 1, km: 16.09344 }, { miles: 1 }).km.toFixed(9), 10], ['0.1 in 16 bits', half(.1), .0999755859375], ['1 stays 1', half(1), 1]);
  t.push(['the gradient fits small steps, three networks', [1, 2, 3].every((s) => slopes(s) < 1e-7), true]); adam(back(one, train.slice(0, 64))); t.push(['the first step of Adam moves every weight by its rate', [...one.w].every((v, i) => Math.abs(Math.abs(v - was[i]) - RATE) < 1e-4 && Math.sign(was[i] - v) === Math.sign(one.g[i])), true]);
  t.push(['five batches of 64: every ride once', [0, 1, 2, 3, 4].flatMap((k) => course.box(k)).sort((a, b) => a - b).every((v, i) => v === i), true], ['a batch', course.box(7).length, BATCH], ['the network after 600 steps in one go is the same', (() => { const n = copy(fresh(2)); for (let k = 0; k < 600; k++) adam(back(n, course.box(k).map((i) => train[i]))); return n.w.every((v, i) => Math.abs(v - w[i]) < 1e-9); })(), true]);
  t.push(['it has two dips, near 8 and 18 o\'clock', valleys(w).map((h) => Math.round(h)), [8, 18]], ['in 16 bits it gives the same answers', right(w.map(half), test), right(w, test)]);
  t.push(['one: 6.3 ms', pass(1), 6.3], ['32: 16.6 ms', pass(32), 16.6], ['64: 6.3 + 10.3 x 63 / 31', pass(64), 27.2323], ['one by one: 1,000 / 6.3', most(1), 158.73], ['32 in 16.6 ms', most(32), 1927.7], ['64 in 27.2 ms', most(64), 2350.15], ['the 99th of 100', rank(Array.from({ length: 100 }, (_, i) => i + 1), 99), 99]);
  /* 10 a second, 10 ms: the first one opens the batch, and on average 0.1 others come in time */
  const night = new Batcher({ rate: 10, most: 32, wait: 10, seed: 1 }); night.run(6e5); t.push(['at night: 1 + 10 x 0.01 in a batch', Math.abs(night.count / night.boxes - 1.1) < .02, true]);
  const full = new Batcher({ rate: 10, most: 64, wait: Infinity, seed: 1 }); full.run(2e6); const firsts = full.events.filter((e) => e.kind === 'go').map((e) => e.box.l[0].left - e.box.l[0].at); t.push(['waiting for 64: the first one of a batch waits 63 x 0.1 s on average', firsts.length > 290 && Math.abs(firsts.reduce((a, b) => a + b, 0) / firsts.length / 6300 - 1) < .02, true]);
  t.push(['40 random servers, written differently: other waits', wild(40), 0]); return t;
};
