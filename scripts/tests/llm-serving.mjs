/* Serving a language model: values worked out by hand, and the same rules once more, written differently.
   Sizes: the config files of Qwen3 8B, 14B and 32B (36, 40 and 64 layers, 8 key-value heads of 128 numbers, 2 bytes each). */
import { MODELS, CARDS, LENGTHS, room, perToken, pagesFor, fit, reads, Server, crowd, finish, lanes, mixed, share, still } from '../../run/sims/serving.js';
import { dice } from '../../run/pen.js';

/* Only sums: how many tokens has everybody, and how many pages of 16 is that? No page has a number here.
   first: what the first step may read */
function plain({ n, ask, answer, pages, seats = Infinity, budget = 2048, first = budget }) {
  const line = Array.from({ length: n }, (_, i) => ({ id: i + 1, made: 0, read: 0, need: ask, last: 0, gap: 0 })), run = [], ends = []; let t = 0, thrown = 0, again = 0, start = 0;
  const holds = (r) => Math.ceil(Math.max(r.need + 1, ask + r.made) / 16), free = () => pages - run.reduce((sum, r) => sum + holds(r), 0);
  const say = (r) => { r.made++; if (r.last) r.gap = Math.max(r.gap, t - r.last); r.last = t; };
  while (line.length || run.length) {
    t++; let left = t === 1 ? first : budget, out = 0;
    for (const r of [...run]) {
      if (!run.includes(r) || r.read < r.need) continue; left--;
      if ((ask + r.made) % 16 === 0) while (free() < 1 && run.includes(r)) { const x = run.pop(); out++; thrown++; again += x.read; x.need = ask + x.made; x.read = 0; line.unshift(x); start ||= t; }
      if (run.includes(r)) say(r);
    }
    if (!out) { let open = left - run.reduce((sum, r) => sum + r.need - r.read, 0); while (line.length && run.length < seats && open > 0 && free() >= Math.ceil((line[0].need + 1) / 16)) { const r = line.shift(); run.push(r); open -= r.need; } }
    for (const r of [...run]) if (r.read < r.need && left > 0) { const k = Math.min(left, r.need - r.read); r.read += k; left -= k; if (r.read === r.need) say(r); }
    for (const r of run.filter((x) => x.made >= answer)) { run.splice(run.indexOf(r), 1); ends.push(r); }
  }
  return [t, thrown, again, Math.max(...ends.map((r) => r.gap)), start];
}
const all = (s, start = 0) => [s.t, s.thrown, s.again, Math.max(...s.done.map((r) => r.gap)), start], begin = (s) => { const b = s.budget; s.budget = Infinity; s.step(); s.budget = b; return s; };
/* one seat too many: somebody has to go */
const house = (o, seats) => { const s = new Server({ pages: 6912, stay: true, every: 2, seats, ...o }); for (let i = 0; i < 400; i++) s.add(600, 400); for (let k = 0; k < 900; k++) s.step(); return [s.running.filter((r) => r.state === 'done').length, s.thrown > 0]; };
/* random loads: every page has one owner, the sums are right, nobody writes too much, and all get done */
function wild(runs) {
  const r = dice(5); let wrong = 0; for (let run = 0; run < runs; run++) {
    const pages = 60 + Math.floor(r() * 300), shared = r() < .4 ? 64 : 0, s = new Server({ pages, batch: r() < .5 ? 'fixed' : 'continuous', memory: 'pages', keep: r() < .5 ? 0 : 8, shared, budget: 128 }), n = 5 + Math.floor(r() * 40); for (let i = 0; i < n; i++) s.add(65 + Math.floor(r() * 200), 1 + Math.floor(r() * 300));
    while (!s.idle && s.t < 40000) { s.step(); const own = new Map(); for (const o of s.owner) if (o) own.set(o, (own.get(o) || 0) + 1); if (s.owner.filter((o) => !o).length !== s.free || s.running.some((x) => (own.get(x.id) || 0) !== x.pages.length || x.pages.length * 16 + s.common * 16 < s.size(x) || x.wrote > x.answer) || s.full.reduce((a, b) => a + b, 0) !== s.used || own.size !== s.running.filter((x) => x.pages.length).length + (s.common ? 1 : 0)) wrong++; }
    if (s.done.length !== n || s.done.some((x) => x.wrote !== x.answer) || s.free !== pages - s.common) wrong++;
  } return wrong;
}

export default () => {
  const [small, big, huge] = MODELS, card = CARDS[0], a = room(small, 16, card), b = room(big, 16, card), rows = lanes('continuous'), t = [];
  t.push(['bytes for a token, 8B: 2 x 36 x 8 x 128 x 2', perToken(small), 147456], ['14B: 2 x 40 x 8 x 128 x 2', perToken(big), 163840], ['32B: 2 x 64 x 8 x 128 x 2', perToken(huge), 262144]);
  t.push(['pages, 8B: (34,190,000,000 - 1,500,000,000 - 16,381,470,720) / 147,456 / 16', a.pages, 6912], ['pages, 14B: (34,190,000,000 - 1,500,000,000 - 29,536,614,400) / 163,840 / 16', b.pages, 1202], ['32B in 16 bits does not fit', room(huge, 16, card).pages, 0]);
  t.push(['1,000 tokens are 62.5 pages', pagesFor(1000), 63], ['room for the longest: 6,912 / 256', fit(6912, 1000, { memory: 'reserve' }), 27], ['page by page: 6,912 / 63', fit(6912, 1000), 109], ['512 tokens kept once: (6,912 - 32) / (63 - 32)', fit(6912, 1000, { shared: 512 }), 221]);
  t.push(['a server holds 27', house({ memory: 'reserve' }, 27), [27, false]], ['109', house({}, 109), [109, false]], ['221', house({ shared: 512 }, 221), [221, false]], ['110 are one too many', house({}, 110)[1], true], ['222 too', house({ shared: 512 }, 222)[1], true]);
  t.push(['with the cache: 5 + 8', reads(5, 9), 13], ['without it: 5 + 6 + … + 13', reads(5, 9, false), 81], ['600 + 399', reads(600, 400), 999], ['600 + 601 + … + 999', reads(600, 400, false), 319800]);
  t.push(['fixed: 10 + 9 + 8 steps', lanes('fixed').length, 27], ['one after the other: the seats are done after 15, 14, 17 and 16 steps', [0, 1, 2, 3].map((q) => rows.findLastIndex((row) => row[q]) + 1), [15, 14, 17, 16]], ['tokens of the twelve', LENGTHS.reduce((x, y) => x + y), 62], ['seats in use: 62 / 108', share(lanes('fixed')), .57407], ['62 / 68', share(rows), .91176], ['in one go they stand still', still(mixed(false)), 8], ['in pieces', still(mixed(true)), 0]);
  /* 300 tokens and the first word are 19 pages: 63 x 19 = 1,197 of 1,202. The fifth word needs page 20, and only five are free */
  t.push(['questions of 300 tokens: 1,202 / 19', Math.floor(b.pages / pagesFor(301)), 63], ['with their answers: 1,202 / 50', fit(b.pages, 800), 24]); const s = begin(crowd({ n: 63, answer: 500, pages: 1202 })); while (!s.thrown) s.step(); t.push(['the first one has to go in step 5', s.t, 5]);
  const calm = begin(crowd({ n: 63, answer: 500, pages: 1202, seats: 24 })); while (calm.t < 900) calm.step(); t.push(['24 at once: 63 - 24 - 24 are in line after 900 steps', [calm.line.length, calm.thrown], [15, 0]]);
  for (const [n, answer, seats] of [[63, 500], [63, 500, 24], [63, 500, 40], [16, 200], [16, 1000], [16, 1600], [12, 1600], [10, 1600]]) { const start = (x) => { while (!x.thrown && !x.idle) x.step(); return x.thrown ? x.t : 0; }; t.push([`the same rules, written differently: ${n} x ${answer}${seats ? `, ${seats} at once` : ''}`, all(finish(crowd({ n, answer, pages: 1202, seats })), start(crowd({ n, answer, pages: 1202, seats }))), plain({ n, ask: 300, answer, pages: 1202, seats })]); }
  t.push(['the crowd of the fourth chapter', all(finish(begin(crowd({ n: 63, answer: 500, pages: 1202 }))), 5), plain({ n: 63, ask: 300, answer: 500, pages: 1202, first: Infinity })], ['30 random loads, broken rules', wild(30), 0]);
  return t;
};
