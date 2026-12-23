/* A manual that we made up, and two ways to search it. Both run for real:
   by words: BM25 with the formula, the constants (1.2 and 0.75) and the 33 stop words of Lucene. No stemming: "descale" is not "descaling"
   by likeness: every piece becomes a long list of numbers: how often does each group of three letters stand in it? The cosine says how alike
   two lists are. A real system gets such a list from a trained model, and that one also knows that "wash" is close to "clean" */
export const MANUAL = [
  ['Setting up', 'Put the machine on a flat, dry table, ten centimetres away from the wall. Rinse the tank, fill it with fresh cold water and push it in until it clicks. Switch the machine on and let one large cup of hot water run through. Now it is ready for coffee. Keep the box in case the machine travels.'],
  ['Beans', 'Fill in whole beans only, never ground coffee or sugar. The container holds 250 grams. Keep the lid closed, so the beans stay fresh. The wheel next to the lid sets the grinder. Turn it only while the grinder runs, one step at a time. Fine powder makes strong coffee, but if it only drips, choose a coarser step.'],
  ['Coffee', 'Put a cup under the spout and press the button with one cup or with two cups. To change the amount of coffee, hold the button for three seconds and let go when there is enough in the cup. The machine remembers this amount until you change it again. To stop early, press the same button a second time.'],
  ['Milk', 'Put the hose into cold milk from the fridge. Press the button with the glass: foam comes first, then coffee. Milk with a lot of fat makes soft foam, milk with a lot of protein makes firm foam. After every milk drink the machine asks you to rinse the hose. Do it at once, because dry milk blocks it.'],
  ['Every day', 'Empty the drawer for used coffee and the drip tray every evening. Wash both by hand with warm water, not in the dishwasher. Wipe the spout with a damp cloth. The brewing unit behind the side door comes out with one click. Rinse it under the tap once a week, without any soap, and let it dry well.'],
  ['Descaling', 'Water leaves limescale in the pipes. Descaling is due every three months, or every six weeks where the water is hard. Use only the descaling powder from our shop, never vinegar, because vinegar attacks the seals. The program takes 25 minutes, and you should not stop it halfway. Afterwards fill the tank with fresh water and rinse it twice.'],
  ['Water filter', 'The filter sits in the tank and keeps limescale away. A new one has to lie in cold water for five minutes before you push it in. Change it after two months or 50 litres, whatever comes first. Without a filter the machine works too, but the pipes need more care. Write the date on the new filter.'],
  ['Messages', 'E17: the tank is empty. Fill it and press any button. E18: the drawer for used coffee is full. E24: the grinder is blocked. Switch off, take the beans out and look for a stone. E42: the side door is open. Close it until it clicks. E51: the machine is too hot. Wait for ten minutes, then try again.'],
  ['Saving power', 'After 30 minutes without coffee the machine goes to sleep by itself. Then it needs half a watt. You can choose a shorter or longer time in the menu, from 5 minutes to 3 hours. It does not wake up by itself, unless you set the clock. Pull the plug before a long holiday: then it needs nothing.'],
  ['Winter', 'Water that freezes breaks the pipes. Before you leave the machine in a cold room, run the program for emptying: it blows the pipes dry with steam. Take the beans out too, because old oil turns bad. In spring, fill the tank and let two cups of hot water run through. After that the first coffee tastes fresh again.'],
  ['Sending back', 'You can send back anything you bought from us within 30 days, and you get the full price. The only exception is whatever touches food or water: once its bag is open, we cannot take it. Put everything into the box, write your order number on it and bring it to a post office. The money follows soon.'],
  ['Guarantee', 'The guarantee covers two years from the day of the bill. It does not cover damage from limescale, from vinegar or from a fall. Call us before you send the machine in: we solve many problems on the phone. Never open the housing yourself: there is high voltage inside, even when the plug is out. Repairs take ten days.'],
];
/* questions, and what the manual says to each of them: the words that an answer needs, no more. Nothing: the manual does not say it */
export const QUESTIONS = {
  back: ['Can I send back the filter?', ['You can send back anything you bought from us within 30 days, and you get the full price.', 'The only exception is whatever touches food or water: once its bag is open, we cannot take it.']],
  code: ['What does the message E42 mean?', ['E42: the side door is open.']],
  scale: ['How often must I descale it?', ['Descaling is due every three months, or every six weeks where the water is hard.']],
  change: ['When do I change the filter?', ['Change it after two months or 50 litres, whatever comes first.']],
  dish: ['Is the drip tray dishwasher safe?', ['Empty the drawer for used coffee and the drip tray every evening.', 'Wash both by hand with warm water, not in the dishwasher.']],
  sleep: ['Does it switch itself off?', ['After 30 minutes without coffee the machine goes to sleep by itself.']],
  drips: ['Why does the coffee only drip out?', ['if it only drips, choose a coarser step.']],
  years: ['How long is the guarantee?', ['The guarantee covers two years from the day of the bill.']],
  foam: ['Which milk makes firm foam?', ['milk with a lot of protein makes firm foam.']],
  hot: ['The display says E51. What now?', ['E51: the machine is too hot.', 'Wait for ten minutes, then try again.']],
  frost: ['What if the room freezes?', ['Before you leave the machine in a cold room, run the program for emptying: it blows the pipes dry with steam.']],
  vinegar: ['Can I descale it with vinegar?', ['never vinegar, because vinegar attacks the seals.']],
  oat: ['Does it work with oat milk?', []],
  tea: ['Can I make tea with it?', []],
};
const STOP = new Set('a an and are as at be but by for if in into is it no not of on or such that the their then there these they this to was will with'.split(' '));
export const plain = (t) => t.toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]/gu, ''), groups = (w) => { const s = `_${w}_`; return Array.from({ length: Math.max(1, s.length - 2) }, (_, i) => s.slice(i, i + 3)); };
const count3 = (words) => { const m = new Map(); for (const w of words) if (w) for (const g of groups(w)) m.set(g, (m.get(g) || 0) + 1); return m; };
/* the manual word by word: t as it is printed, n as it is searched, s the section */
export const WORDS = MANUAL.flatMap(([name, text], s) => [...name.split(' ').map((t) => ({ t, head: 1 })), ...text.split(' ').map((t) => ({ t, head: 0 }))].map((w) => ({ ...w, n: plain(w.t), s })));
/* where a sentence stands: [first word, last word + 1] */
export function where(sentence) { const l = sentence.split(' '); for (let i = 0; i + l.length <= WORDS.length; i++) if (l.every((t, k) => WORDS[i + k].t === t && !WORDS[i + k].head)) return [i, i + l.length]; return null; }
export const GROUPS = [...count3(WORDS.map((w) => w.n)).keys()].sort(), numbers = (words) => { const m = count3(words); return GROUPS.map((g) => m.get(g) || 0); };
export const needs = (id) => QUESTIONS[id][1].map(where);

/* cut after every `size` words, wherever that is. lap: so many words of the piece before are repeated */
export function cut(size, lap = 0) {
  const out = []; for (let a = 0; ; a += size - lap) { const b = Math.min(WORDS.length, a + size); out.push({ from: a, to: b }); if (b === WORDS.length) break; }
  const many = MANUAL.map(() => 0); for (const p of out) { const n = MANUAL.map(() => 0); for (let i = p.from; i < p.to; i++) n[WORDS[i].s]++; p.s = n.indexOf(Math.max(...n)); p.nr = ++many[p.s]; } out.forEach((p, i) => { p.i = i; p.name = MANUAL[p.s][0] + (many[p.s] > 1 ? ` ${p.nr}` : ''); }); return out;
}
/* an index over the pieces. words(q), likeness(q): { list: [[score, piece], …] best first, part(word number, piece): what this word adds to the score of its piece } */
export class Index {
  constructor(pieces) {
    this.pieces = pieces; const N = pieces.length; this.tf = pieces.map((p) => { const m = new Map(); for (let i = p.from; i < p.to; i++) { const w = WORDS[i].n; if (w && !STOP.has(w)) m.set(w, (m.get(w) || 0) + 1); } return m; }); this.long = this.tf.map((m) => [...m.values()].reduce((s, x) => s + x, 0)); this.mean = this.long.reduce((s, x) => s + x, 0) / N;
    this.df = new Map(); for (const m of this.tf) for (const w of m.keys()) this.df.set(w, (this.df.get(w) || 0) + 1);
    this.gf = pieces.map((p) => { const m = new Map(); for (let i = p.from; i < p.to; i++) if (WORDS[i].n) for (const g of groups(WORDS[i].n)) m.set(g, (m.get(g) || 0) + 1); return m; }); this.size = this.gf.map((m) => Math.sqrt([...m.values()].reduce((s, n) => s + n * n, 0)));
  }
  idf(w) { const n = this.df.get(w) || 0; return n ? Math.log(1 + (this.pieces.length - n + .5) / (n + .5)) : 0; }
  /* what one occurrence of a word adds in a piece, by the formula of BM25 */
  one(w, i) { const n = this.tf[i].get(w) || 0; return n ? this.idf(w) / (n + 1.2 * (1 - .75 + .75 * this.long[i] / this.mean)) : 0; }
  words(q) {
    const asked = q.split(/\s+/).map(plain).filter((w) => w && !STOP.has(w)), score = this.pieces.map((_, i) => asked.reduce((s, w) => s + (this.tf[i].get(w) || 0) * this.one(w, i), 0));
    return { asked, score, list: score.map((s, i) => [s, i]).filter(([s]) => s > 0).sort((a, b) => b[0] - a[0] || a[1] - b[1]), part: (k, i) => asked.reduce((s, w) => s + (w === WORDS[k].n ? this.one(w, i) : 0), 0) };
  }
  likeness(q) {
    const m = count3(q.split(/\s+/).map(plain)), len = Math.sqrt([...m.values()].reduce((s, x) => s + x * x, 0)) || 1, score = this.pieces.map((_, i) => [...m].reduce((s, [g, x]) => s + x * (this.gf[i].get(g) || 0), 0) / len / this.size[i]);
    return { score, list: score.map((s, i) => [s, i]).filter(([s]) => s > 0).sort((a, b) => b[0] - a[0] || a[1] - b[1]), part: (k, i) => (WORDS[k].n ? groups(WORDS[k].n).reduce((s, g) => s + (m.get(g) || 0), 0) / len / this.size[i] : 0) };
  }
  /* both lists, by places and not by scores: 1 / (60 + place) from each (Cormack, Clarke and Büttcher, 2009) */
  both(q, k = 60) { const a = this.words(q), b = this.likeness(q), s = this.pieces.map(() => 0); for (const l of [a, b]) l.list.forEach(([, i], n) => { s[i] += 1 / (k + n + 1); }); return { a, b, score: s, list: s.map((x, i) => [x, i]).filter(([x]) => x > 0).sort((x, y) => y[0] - x[0] || x[1] - y[1]), part: (n, i) => (a.list.length ? a.part(n, i) / a.list[0][0] : 0) / 2 + (b.list.length ? b.part(n, i) / b.list[0][0] : 0) / 2 }; }
  ask(q, how) { return how === 'words' ? this.words(q) : how === 'likeness' ? this.likeness(q) : this.both(q); }
}
/* are all words of a sentence in the chosen pieces? */
export const given = (range, chosen) => { for (let i = range[0]; i < range[1]; i++) if (!chosen.some((p) => i >= p.from && i < p.to)) return false; return true; };
/* so many pieces from the top of the list are needed until everything is there. 0: never */
export function place(range, list, pieces) { for (let k = 1; k <= list.length; k++) if (range.every((r) => given(r, list.slice(0, k).map(([, i]) => pieces[i])))) return k; return 0; }
