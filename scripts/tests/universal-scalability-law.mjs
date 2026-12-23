/* The Universal Scalability Law: values worked out by hand, the rounds once more message by message, and the fit on curves with known numbers. */
import { shop, crews, pairs, messages, line, chat, round, times, message, now, law, alpha, beta, top, best, fit, tests, measure } from '../../run/sims/rounds.js';
import { dice } from '../../run/pen.js';

const told = (n, o = {}) => shop({ n, tell: .4, ...o }), A = alpha(told(1)), B = beta(told(1));
/* does everybody tell everybody else exactly once? */
const once = (m) => { const seen = new Set(Array.from({ length: m * (m - 1) }, (_, k) => message(k, m).join())); return seen.size === m * (m - 1) && [...seen].every((k) => { const [a, b] = k.split(','); return a !== b && +a < m && +b < m; }); };
/* a round of a random shop, event by event: selling, then the line at the book, then the messages */
function byHand(s) { let end = 0; for (const m of crews(s)) { let t = s.sell; for (let i = 0; i < m; i++) t += s.write; for (let i = 0; i < m; i++) for (let j = 0; j < m; j++) if (i !== j) t += s.tell; end = Math.max(end, t); } return end; }
function wild(runs) { const r = dice(8); let wrong = 0; for (let k = 0; k < runs; k++) { const s = shop({ n: 1 + Math.floor(r() * 64), write: r() * 9, tell: r(), group: [0, 4, 8][Math.floor(r() * 3)] }); if (Math.abs(byHand(s) - round(s)) > 1e-6) wrong++; if (crews(s).reduce((a, b) => a + b, 0) !== s.n) wrong++; const q = now(s, round(s)); if (q.sold !== 1 || Math.abs(q.wrote - crews(s)[0]) > 1e-9) wrong++; } return wrong; }
/* curves with known numbers: does the fit find them again? */
function found(runs) { const r = dice(5); let worst = 0; for (let k = 0; k < runs; k++) { const a = r() * .1, b = r() * .01, q = fit([1, 2, 3, 4, 6, 8].map((n) => [n, law(n, a, b)])); worst = Math.max(worst, Math.abs(q.a - a), Math.abs(q.b - b)); } return worst < 1e-9; }

export default () => [
  ['one machine: 100 + 2', round(shop({ n: 1 })), 102], ['eight and the book: 100 + 16', round(shop({ n: 8 })), 116], ['64 in line', line(shop({ n: 64 })), 128], ['64 machines: 64 x 102 / 228', times(shop({ n: 64 })), 28.6316],
  ['pairs of 8: 8 x 7 / 2', pairs(told(8)), 28], ['of 32', pairs(told(32)), 496], ['messages of 32', messages(told(32)), 992], ['they take 992 x 0.4', chat(told(32)), 396.8], ['everybody tells everybody once', [2, 3, 8, 13, 32].every(once), true],
  ['8 machines: 8 x 102 / 138.4', times(told(8)), 5.89595], ['32 machines: 3,264 / 560.8', times(told(32)), 5.82026], ['64: 6,528 / 1,840.8', times(told(64)), 3.54629], ['4: 408 / 112.8', times(told(4)), 3.61702],
  ['a round is the law', [1, 5, 17, 40, 64].every((n) => Math.abs(times(told(n)) - law(n, A, B)) < 1e-9), true], ['the top by the formula', top(A, B), 15.8114], ['and by trying', best(told(1)), 16], ['without messages there is none', top(A, 0) === Infinity, true], ['the wall of the book: 102 / 2', 1 / A, 51],
  ['100 machines with b = 0.0001 do 50 times', law(100, 0, .0001), 50.2513], ['200 machines do less', Math.round(law(200, 0, .0001)), 40],
  ['32 machines in fours: 8 x 408 / 112.8', times(told(32, { group: 4 })), 28.9362], ['pairs that are left', pairs(told(32, { group: 4 })), 48], ['ten machines in fours', crews(told(10, { group: 4 })).join(), '4,4,2'],
  ['one plan, 48 machines: 100 + 240', round(shop({ n: 48, write: 5 })), 340], ['48 copies: 100 + 2,256 x 0.2', round(shop({ n: 48, write: 0, tell: .2 })), 551.2],
  ['200 random shops', wild(200), 0], ['the fit finds 200 known curves', found(200), true],
  ['a test of 300 rounds is within 2% of the sum', [4, 8, 16, 32].every((n) => Math.abs(measure(told(n)) * round(told(n)) / n / 1000 - 1) < .02), true],
  ['six even tests see the top near 16', [1, 2, 3, 4, 5, 6].every((seed) => { const q = fit(tests([1, 2, 3, 4, 6, 8], told(1), { seed })); return Math.abs(top(q.a, q.b) - 16) < 1.5; }), true],
  ['six uneven tests see none', [1, 2, 3, 4, 5, 6].every((seed) => { const q = fit(tests([1, 2, 3, 4, 6, 8], told(1), { seed, uneven: .2 })); return top(q.a, q.b) > 40; }), true],
];
