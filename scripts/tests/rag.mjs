/* RAG: the manual, the two searches and their sum, by hand and with random questions */
import { MANUAL, QUESTIONS, WORDS, GROUPS, Index, cut, given, groups, needs, place, where } from '../../run/sims/manual.js';
const near = (a, b) => Math.abs(a - b) < 1e-9;
export default () => {
  const out = [], P = cut(60), I = new Index(P), of = (id, how, size = 60, lap = 0) => { const p = cut(size, lap), l = new Index(p).ask(QUESTIONS[id][0], how).list; return place(needs(id), l, p); };
  out.push(['twelve sections of 60 words', MANUAL.map((_, i) => WORDS.filter((w) => w.s === i).length).join(), Array(12).fill(60).join()]);
  out.push(['every needed sentence stands in the manual', Object.values(QUESTIONS).flatMap(([, l]) => l).every((s) => where(s)), true]);
  /* every word is in a piece, and neighbours repeat exactly the overlap */
  let whole = true, laps = true; for (const [size, lap] of [[10, 0], [20, 10], [30, 7], [250, 0], [250, 125]]) { const l = cut(size, lap), seen = new Set(); l.forEach((x, i) => { for (let k = x.from; k < x.to; k++) seen.add(k); if (i && l[i - 1].to - x.from !== lap) laps = false; if (x.to - x.from > size) laps = false; }); if (seen.size !== WORDS.length) whole = false; }
  out.push(['a cut loses no word', whole, true], ['neighbours repeat the overlap', laps, true]);
  /* BM25 by hand: "back" stands in 1 of 12 pieces, once, and the piece has its own length */
  const i = P.findIndex((x) => x.name === 'Sending back'), n = I.tf[i].get('send'), len = I.long[i], idf = (d) => Math.log(1 + (12 - d + .5) / (d + .5)), bm = (d, t) => idf(d) * t / (t + 1.2 * (.25 + .75 * len / I.mean));
  out.push(['BM25 of the best piece', near(I.words('send back').score[i], bm(I.df.get('send'), n) + bm(I.df.get('back'), I.tf[i].get('back'))), true]);
  /* the parts of the words add up to the score, in both searches */
  let sums = true; for (const id of Object.keys(QUESTIONS)) for (const how of ['words', 'likeness']) { const r = I.ask(QUESTIONS[id][0], how); P.forEach((x, k) => { let s = 0; for (let w = x.from; w < x.to; w++) s += r.part(w, k); if (Math.abs(s - r.score[k]) > 1e-9) sums = false; }); }
  out.push(['the parts add up to the score', sums, true]);
  /* cosine by hand: a piece compared with its own words is 1 */
  out.push(['a text is completely like itself', near(I.likeness(WORDS.slice(P[3].from, P[3].to).map((w) => w.t).join(' ')).score[3], 1), true]);
  out.push(['descale and descaling share 5 of 7 groups', groups('descale').filter((g) => groups('descaling').includes(g)).length + '/' + groups('descale').length, '5/7'], ['the list of numbers', GROUPS.length, 788]);
  /* both lists: 1/(60+2) + 1/(60+7) for the message E51 */
  const b = I.both(QUESTIONS.hot[0]), m = P.findIndex((x) => x.name === 'Messages'); out.push(['1/62 + 1/67', near(b.list.find(([, k]) => k === m)[0], 1 / 62 + 1 / 67), true]);
  out.push(['the places in the story', [of('back', 'words'), of('code', 'words', 20), of('code', 'words', 20, 10), of('scale', 'words'), of('scale', 'likeness'), of('hot', 'words'), of('hot', 'likeness'), of('hot', 'both')].join(), '1,0,1,0,1,2,7,2']);
  out.push(['half a sentence is not enough', [given([5, 9], [{ from: 0, to: 7 }]), given([5, 9], [{ from: 0, to: 7 }, { from: 7, to: 12 }])].join(), 'false,true']);
  /* random questions: scores stay numbers, lists are in order, nobody is there twice */
  let x = 7, fine = true; const rnd = () => (x = (x * 16807) % 2147483647) / 2147483647; for (let r = 0; r < 60; r++) { const q = Array.from({ length: 1 + Math.floor(rnd() * 8) }, () => (rnd() < .2 ? 'xyzzy?' : WORDS[Math.floor(rnd() * WORDS.length)].t)).join(' '); for (const how of ['words', 'likeness', 'both']) { const l = I.ask(q, how).list; if (new Set(l.map(([, k]) => k)).size !== l.length || l.some(([s], k) => !(s > 0) || !Number.isFinite(s) || (k && l[k - 1][0] < s))) fine = false; } }
  out.push(['60 random questions', fine, true]);
  return out;
};
