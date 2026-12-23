import { Crowd } from '../../run/sims/crowd.js';

const lines = (s) => s.servers.map((q) => q.q.length), near = (a, b, part) => Math.abs(a - b) <= b * part, avg = (l) => l.reduce((a, b) => a + b, 0) / l.length;
/* the time in the system with d choices and very many servers, in units of the service time (Mitzenmacher 2001) */
const theory = (load, d) => { let s = 0; for (let i = 1; i < 40; i++) s += d === 1 ? load ** (i - 1) : load ** ((d ** i - d) / (d - 1)); return s; };

export default () => {
  const out = [];
  /* equal requests, equal servers, in turn: one each, and nobody ever waits */
  { const s = new Crowd({ n: 6, mean: 200, load: .75, even: true }).run(5000); out.push(['in turn, all equal: nobody waits', Math.round(Math.max(...s.took)), 200], ['and each server gets the same number', Math.max(...s.servers.map((q) => q.got)) - Math.min(...s.servers.map((q) => q.got)) <= 1, true]); }
  /* one server alone with random requests: 1 / (1 - load) times the service time */
  out.push(['one server, busy for 60% of the time: 2.5 times the service time', near(avg([1, 2, 3].map((seed) => new Crowd({ n: 1, mean: 1, load: .6, seed }).run(25000).average)), 2.5, .06), true]);
  /* the paper: two choices, and a third one that adds little */
  for (const [d, rule] of [[2, 'two'], [3, 'two']]) { const s = new Crowd({ n: 60, mean: 1, load: .8, d, rule }).run(30).mark().run(200); out.push([`${d} choices, busy for 80% of the time, as in the formula: ${theory(.8, d).toFixed(2)}`, near(s.average, theory(.8, d), .07), true]); }
  out.push(['the formula by hand, load .5: 1 + .25 + .5^6 + ...', near(theory(.5, 2), 1 + .25 + .5 ** 6 + .5 ** 14, .0001), true]);

  /* the rules do what they say */
  { const s = new Crowd({ n: 8, rule: 'least', load: .9 }); let bad = 0; s.hear = (k, r) => { if (k === 'came') { const l = lines(s); l[r.s]--; if (l[r.s] !== Math.min(...l)) bad++; } }; s.run(20000); out.push(['the shortest line is really the shortest', bad, 0]); }
  { const s = new Crowd({ n: 8, rule: 'two', load: .9 }); let bad = 0; const seen = Array(8).fill(0); s.hear = (k, r) => { if (k !== 'came') return; const l = lines(s); l[r.s]--; const [a, b] = r.asked; seen[a]++; seen[b]++; if (a === b || r.asked.length !== 2 || l[r.s] !== Math.min(l[a], l[b])) bad++; }; s.run(30000); out.push(['two different servers, and the shorter one gets it', bad, 0], ['every server is drawn equally often', Math.max(...seen) < 1.25 * Math.min(...seen), true]); }
  { const s = new Crowd({ n: 6, rule: 'least', old: 1000, load: .75 }); let bad = 0, table = Array(6).fill(0); s.hear = (k, r) => { if (k === 'board') table = [...r]; if (k === 'came' && table[r.s] !== Math.min(...table)) bad++; }; s.run(30000); out.push(['with a board, everybody follows the board', bad, 0]); }

  /* over many runs, not only in the one that is shown */
  const S = Array.from({ length: 21 }, (_, i) => i + 1), mid = (l) => [...l].sort((a, b) => a - b)[l.length >> 1];
  const slow = (seed, rule) => { const s = new Crowd({ n: 6, mean: 200, load: .75, seed }).run(3000).fault(2, 3).mark(); s.rule = rule; s.run(6000); return { line: s.open(2), share: 100 * s.servers[2].got / s.came }; };
  out.push(['a slow server in turn: its line after 6 seconds, in the middle of 21 runs', near(mid(S.map((s) => slow(s, 'turn').line)), 14, .25), true], ['the shortest line sends it 7 or 8 of 100', near(mid(S.map((s) => slow(s, 'least').share)), 7.5, .2), true]);
  const herd = (seed, rule) => { const s = new Crowd({ n: 6, mean: 200, load: .75, old: 1000, seed, rule: 'turn' }).run(2000); s.rule = rule; let top = 0; s.hear = () => { top = Math.max(top, s.longest); }; s.run(7000); return top; };
  const a = mid(S.map((s) => herd(s, 'least'))), b = mid(S.map((s) => herd(s, 'two'))); out.push(['old numbers: the longest line with the herd, and with two draws', a > 2 * b && a >= 18 && b <= 11, true]);
  const fails = (seed) => { const s = new Crowd({ n: 6, mean: 200, load: .75, seed, rule: 'least' }).run(1000).fault(2, 'error').mark().run(8000); return 100 * s.errors / s.came; }; out.push(['a server that fails at once pulls about 40% of all requests', near(mid(S.map(fails)), 39, .15), true]);

  /* nothing gets lost: what came is done or still in a line, and the first in is the first out */
  { let wrong = 0; for (const rule of ['turn', 'random', 'least', 'two']) for (const old of [0, 500]) { const s = new Crowd({ n: 7, rule, old, load: .92, seed: 3, faults: { 1: 4, 4: 'error' } }), last = Array(7).fill(-1); s.hear = (k, r) => { if (k === 'done') { if (r.id < last[r.s]) wrong++; last[r.s] = r.id; } }; s.run(30000); if (s.took.length + lines(s).reduce((x, y) => x + y, 0) !== s.came) wrong++; } out.push(['no request is lost, and each line keeps its order', wrong, 0]); }

  /* the text: hash modulo N, and a ring with one point for each of 10 servers */
  { let moved = 0; for (let h = 0; h < 110000; h++) if (h % 10 !== h % 11) moved++; out.push(['modulo 10 to 11: percent of the keys that move', Math.round(moved / 1100), 91]); }
  { let q = 77; const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647, most = []; for (let i = 0; i < 2500; i++) { const l = Array.from({ length: 10 }, rnd).sort((x, y) => x - y); most.push(10 * Math.max(...l.map((x, j) => (j ? x - l[j - 1] : x + 1 - l[9])))); } out.push(['a ring with one point each: the busiest of 10 has about 3 times the average', near(avg(most), 2.93, .03), true]); }
  return out;
};
