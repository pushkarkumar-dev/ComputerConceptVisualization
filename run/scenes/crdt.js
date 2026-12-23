/* CRDTs: phones that change the same thing without a network and merge later, without asking anybody. A counter with a box for each phone,
   a list with a label for each add, and an account that shows what this cannot do. The rules are in run/sims/merge.js. */
import { createStory, proves, unit, badge, small } from '../kit.js';
import { clamp, css, arc, dice, count, YELLOW, BLUE, CORAL, PAPER, SUB, GREY } from '../pen.js';
import { sum, larger, List, mixed, week } from '../sims/merge.js';

const HUE = [[26, 112, 104], [104, 82, 168], [150, 96, 44]], SOFT = [[96, 214, 200], [193, 170, 255], [246, 186, 116]], NAME = ['Anna', 'Ben', 'Cleo'], LIKES = [2, 3, 1], RUNS = 1000;
const list = (l) => (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' and ' + l.at(-1));

/* ---------- a counter on three phones. rule: max, one number and the larger wins; plus, every press is sent as a number to add; boxes ---------- */
const phones = (rule, o = {}) => ({ kind: 'likes', rule, real: 0, ph: [0, 1, 2].map(() => ({ one: 0, box: [0, 0, 0], off: 1, pops: [], lit: [-9, -9, -9], got: -9, lost: 0, extra: 0, wait: 0 })), ...o });
const shows = (x, i) => (x.rule === 'boxes' ? sum(x.ph[i].box) : x.ph[i].one);
function press(x, i) { const q = x.ph[i]; x.real++; if (x.rule === 'boxes') { q.box = q.box.map((v, k) => v + (k === i ? 1 : 0)); q.lit[i] = x.t; } else q.one++; q.pops = [...q.pops.filter((t) => x.t - t < 1), x.t]; x.ring('step', .25 + i * .2 + (q.one + q.box[i]) * .04, 'soft'); }
/* what a phone has goes to another one. A copy is made when it leaves, not when it arrives */
function copy(x, i, j, o = {}) {
  const box = [...x.ph[i].box], one = o.n ?? x.ph[i].one, again = o.again;
  x.send(i, j, x.rule === 'plus' ? `+${one}` : String(one), { secs: 1.1, ...o, box: x.rule === 'boxes' ? box : null, then: (x) => {
    const q = x.ph[j]; if (q.off && x.free) { q.lost += x.rule === 'plus' ? one : 0; return; } q.got = x.t; if (x.rule === 'boxes') { const m = larger(q.box, box); m.forEach((v, k) => { if (v !== q.box[k]) q.lit[k] = x.t; }); q.box = m; } else if (x.rule === 'max') q.one = Math.max(q.one, one); else { q.one += one; if (again) q.extra += one; } x.ring('hit');
  } });
}
const pressAll = [[.5, 0], [.8, 1], [1.2, 2], [1.5, 1], [1.8, 0], [2.2, 1]].map(([t, i]) => [t, (x) => press(x, i)]), online = (x) => x.ph.forEach((q) => { q.off = 0; });
const all = (x, o = {}) => { for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) if (i !== j) copy(x, i, j, o); };
const pressed = (rule, o) => { const x = phones(rule, o); LIKES.forEach((n, i) => { x.ph[i].one = n; x.ph[i].box[i] = n; x.real += n; }); return x; };
/* the numbers of a real run, for the guesses */
const after = (rule, twice) => { const s = createStory([]); s.play(pressed(rule), { do: [[0, (x) => { online(x); all(x); }], ...(twice ? [[1.6, (x) => copy(x, 1, 0, { n: 3, again: 1 })]] : [])] }, true); return s.x; };
/* many random orders, really run, a few in every moment */
const shuffle = (x) => { for (let k = 0; k < 9 && x.tried < RUNS; k++) { x.tried++; mixed(x.tried, [[2, 0, 0], [0, 3, 0], [0, 0, 1]]).forEach((s) => x.found.add(s.join())); } if (x.tried < RUNS && x.t - (x.last || 0) > .11) { x.last = x.t; const r = dice(Math.round(x.t * 997)), i = Math.floor(r() * 3); copy(x, i, (i + 1 + Math.floor(r() * 2)) % 3, { secs: .5 + r() * .8 }); } };

/* ---------- one shopping list on two phones ---------- */
const basket = (how, o = {}) => { const a = new List('A', how), b = new List('B', how); a.add('milk'); a.add('eggs'); b.take(a); return { kind: 'list', how, l: [a, b], off: 1, got: [-9, -9], did: [], ...o }; };
const act = (i, what, item) => (x) => { const q = x.l[i], a = what === 'add' ? [q.add(item)] : q.drop(item); x.did = [...x.did.filter((d) => d.i !== i), { i, what, item, t: x.t, tag: a[0]?.tag }]; x.ring(what === 'add' ? 'add' : 'off'); };
const swap = (x) => { x.off = 0; [[0, 1], [1, 0]].forEach(([i, j]) => { const c = x.l[i].copy(); x.send(i, j, 'my list', { secs: 1.3, card: c, then: (x) => { x.l[j].take(c); x.got[j] = x.t; x.ring('hit'); } }); }); };
const both = (x, item) => x.l.every((q) => q.has(item)), joined = (how, ...acts) => { const x = { ...basket(how), t: 0, ring() {} }; acts.forEach((f) => f(x)); const [a, b] = x.l, c = a.copy(); a.take(b); b.take(c); return a; };

/* ---------- an account on two phones ---------- */
const money = (o = {}) => ({ kind: 'money', box: [[100, 0, 0], [100, 0, 0]], off: 1, bank: 0, got: [-9, -9], lit: [-9, -9], say: ['', ''], ...o }), left = (b) => b[0] - b[1] - b[2];
const pay = (i, n) => (x) => { if (left(x.box[i]) < n) { x.say[i] = 'not enough'; x.ring('no'); return; } x.box[i][i + 1] += n; x.lit[i] = x.t; x.say[i] = `pays ${n}`; x.ring('step', .4 + i * .2); };
const settle = (x) => { x.off = 0; [[0, 1], [1, 0]].forEach(([i, j]) => { const c = [...x.box[i]]; x.send(i, j, c.join(', '), { secs: 1.2, then: (x) => { x.box[j] = larger(x.box[j], c); x.got[j] = x.t; x.ring('hit'); } }); }); };
/* with a bank that is asked first: it has the only number that counts */
const wish = (i, n) => (x) => x.send(i, 'bank', `pay ${n}?`, { secs: 1, then: (x) => { const yes = left(x.truth) >= n; if (yes) x.truth[i + 1] += n; x.ring(yes ? 'hit' : 'no'); const c = [...x.truth]; [0, 1].forEach((j) => x.send('bank', j, j === i ? (yes ? 'yes' : 'no') : `${left(c)} left`, { secs: 1, bad: j === i && !yes, tint: yes ? YELLOW : BLUE, then: (x) => { x.box[j] = larger(x.box[j], c); if (j === i) { x.say[i] = yes ? `paid ${n}` : 'refused'; x.lit[i] = x.t; } } })); } });
const spent = () => { const x = { ...money(), t: 0, ring() {} }; pay(0, 80)(x); pay(1, 80)(x); return left(larger(x.box[0], x.box[1])); };

const CHAPTERS = [
  { name: 'One number is not enough', hook: 'Three phones count likes without a network. Who has the right number?', start: () => phones('max'), steps: [
    { t: 'Everybody counts', s: 'Three phones, one photo, no network. People press like on all of them: 2, 3 and 1.', do: pressAll, is: (x) => x.real === 6 && x.ph.map((q) => q.one).join() === '2,3,1' },
    { t: 'The larger one wins?', key: 1, bad: 1, s: '**3 likes.** But six people pressed the button, so three likes are gone.', do: [[.2, online], [.6, all]], is: (x) => [0, 1, 2].every((i) => shows(x, i) === 3) && x.real === 6,
      ask: { q: 'The network is back. Each phone sends its number, and every phone keeps the largest. What do they show?', options: [{ t: '6', no: 'nobody adds anything up' }, { t: '3' }, { t: '2, 3 and 1', no: 'each of them has heard the others' }], right: () => { const x = after('max'), l = [0, 1, 2].map((i) => shows(x, i)); return l.every((v) => v === 6) ? 0 : l.every((v) => v === 3) ? 1 : 2; } } },
    { t: 'Add them up?', s: 'Then add what arrives: 2 + 3 + 1 makes **6** on every phone. That looks right.', do: [[0, (x) => Object.assign(x, pressed('plus'))], [.9, (x) => { online(x); all(x); }]], is: (x) => [0, 1, 2].every((i) => shows(x, i) === 6) },
    { t: 'The same message twice', key: 1, bad: 1, s: 'Ben’s phone does not hear that its message arrived, so it sends it again. Now Anna’s phone shows **9**.', do: [[.4, (x) => copy(x, 1, 0, { n: 3, again: 1, secs: 1.4 })]], secs: 2.6, is: (x) => shows(x, 0) === 9 && shows(after('plus', 1), 0) === 9 && x.real === 6 },
  ] },
  { name: 'A box for each phone', hook: 'What if every phone counts only its own presses?', start: () => phones('boxes'), steps: [
    { t: 'Three boxes', s: 'Now each phone has three boxes, and it adds only in its own one. What you see is the sum.', do: pressAll, is: (x) => x.ph.map((q) => q.box.join('')).join() === '200,030,001' },
    { t: 'Box by box', s: 'Ben’s boxes arrive at Anna’s phone. In every box it keeps the larger number: 2, 3, 0. That makes **5**.', do: [[.2, online], [.6, (x) => copy(x, 1, 0, { secs: 1.6 })]], secs: 3, is: (x) => x.ph[0].box.join() === '2,3,0' && shows(x, 0) === 5 },
    { t: 'The same message twice', key: 1, s: 'Still **5**. The larger one of 3 and 3 is 3, so a second copy changes nothing.', do: [[.4, (x) => copy(x, 1, 0, { secs: 1.6 })]], secs: 2.8, is: (x) => shows(x, 0) === 5 && x.ph[0].box.join() === '2,3,0',
      ask: { q: 'Ben’s phone sends the same boxes a second time. What does Anna’s phone show then?', options: [{ t: '8', no: 'nothing is added up between the phones' }, { t: '5' }, { t: '3', no: 'her own two are in another box' }], right: () => { const b = [0, 3, 0], n = sum(larger(larger([2, 0, 0], b), b)); return [8, 5, 3].indexOf(n); } } },
    { t: 'In any order', key: 1, s: 'Late, twice or in the wrong order: after each of 1,000 random deliveries, all three phones show **6**.', do: [[0, (x) => { x.tried = 0; x.found = new Set(); x.swarm = 1; }], [3.6, all]], live: (x) => { if (x.swarm) shuffle(x); }, secs: 4.4, until: (x) => x.tried === RUNS, is: (x) => x.tried === 1000 && x.found.size === 1 && [...x.found][0] === '2,3,1' && [0, 1, 2].every((i) => shows(x, i) === 6) },
  ] },
  { name: 'A list that forgets', hook: 'Numbers only grow. On a shopping list, things also get taken off.', start: () => basket('plain'), steps: [
    { t: 'Anna buys the milk', s: 'One shopping list on two phones, no network. Anna buys the milk and takes it off her list.', do: [[1, act(0, 'drop', 'milk')]], secs: 2.4, is: (x) => !x.l[0].has('milk') && x.l[1].has('milk') },
    { t: 'Put them together', key: 1, bad: 1, s: 'Yes, it is **back**. A list cannot tell "taken off" from "never had it".', do: [[.3, swap]], secs: 2.4, is: (x) => both(x, 'milk'),
      ask: { q: 'The network is back, and the phones put both lists together. Is milk still on the list?', options: [{ t: 'No, Anna took it off', no: 'nobody told Ben’s phone' }, { t: 'Yes' }], right: () => (joined('plain', act(0, 'drop', 'milk')).has('milk') ? 1 : 0) } },
    { t: 'Labels', s: 'Now every add gets a **label**, and a removed label is written down. Milk was A1, so A1 stays off.', do: [[0, (x) => Object.assign(x, basket('labels'))], [1, act(0, 'drop', 'milk')], [2.1, swap]], secs: 4, is: (x) => !x.l[0].has('milk') && !x.l[1].has('milk') && both(x, 'eggs') && x.l[1].gone.join() === 'A1' },
    { t: 'Off and on', s: 'Another day without a network. Anna takes the milk off. Ben adds more milk, and it gets a new label: **B1**.', do: [[0, (x) => Object.assign(x, basket('labels'))], [.9, act(0, 'drop', 'milk')], [1.8, act(1, 'add', 'milk')]], secs: 3, is: (x) => !x.l[0].has('milk') && x.l[1].adds.some((a) => a.tag === 'B1' && a.item === 'milk') },
    { t: 'They meet', key: 1, s: 'Yes. Anna took off A1. She has never seen **B1**, so that milk stays, on both phones.', do: [[.3, swap]], secs: 2.6, is: (x) => both(x, 'milk') && x.l.every((q) => q.gone.join() === 'A1' && q.shown.some((a) => a.tag === 'B1')),
      ask: { q: 'Anna took milk off, and Ben added milk at the same time. They merge. Is milk on the list?', options: [{ t: 'No, taken off is off', no: 'Ben’s milk has another label' }, { t: 'Yes' }, { t: 'Only on Ben’s phone', no: 'after a merge both are the same' }], right: () => (joined('labels', act(0, 'drop', 'milk'), act(1, 'add', 'milk')).has('milk') ? 1 : 0) } },
  ] },
  { name: 'What it cannot do', hook: 'No waiting, no conflicts. So why not use it for everything?', start: () => money(), steps: [
    { t: 'An account with 100', s: 'The same trick for money: a box for what came in, and one for what each phone has paid.', do: [[.4, (x) => x.ring('add')]], secs: 1.8, is: (x) => x.box.every((b) => left(b) === 100) },
    { t: 'Two payments', key: 1, bad: 1, s: '**-60**. The merge is right, both payments count. But nobody could see both of them in time.', do: [[.4, pay(0, 80)], [1.1, pay(1, 80)], [2.2, settle]], secs: 4, is: (x) => x.box.every((b) => left(b) === -60),
      ask: { q: 'No network, and both phones show 100. Anna pays 80, and Ben pays 80. What is left after the merge?', options: [{ t: '20', no: 'then one payment would be lost' }, { t: '-60' }, { t: 'The second one is refused', no: 'each phone sees enough money' }], right: () => { const n = spent(); return n === 20 ? 0 : n === -60 ? 1 : 2; } } },
    { t: 'Ask first', key: 1, s: '"Never below zero" needs somebody who is asked **before** you pay. Here the second payment is refused.', do: [[0, (x) => Object.assign(x, money({ off: 0, bank: 1, truth: [100, 0, 0] }))], [.7, wish(0, 80)], [1.3, wish(1, 80)]], secs: 4.4, is: (x) => x.box.every((b) => left(b) === 20) && x.say[1] === 'refused' },
  ] },
];
export const story = proves(CHAPTERS);

/* ---------- Break it: people press for ever, and the network is bad ---------- */
function crowd(x, dt) {
  const r = x.dice, v = x.v; if (r() < v.rate * dt) { const i = Math.floor(r() * 3); press(x, i); if (x.rule === 'plus') for (const j of [0, 1, 2]) if (j !== i) x.ph[i].off ? (x.ph[i].wait += .5) : post(x, i, j, 1); }
  if (x.rule !== 'plus') x.ph.forEach((q, i) => { if (q.off || (q.next = (q.next ?? i * .35) - dt) > 0) return; q.next = .95; q.turn = 3 - (q.turn || 1); post(x, i, (i + q.turn) % 3); });
}
function post(x, i, j, n) {
  const r = x.dice, one = (again) => { const gone = r() < x.v.lost; copy(x, i, j, { n, again, secs: .7 + r() * .8, ...(gone ? { lost: .35 + r() * .3, gone: (y) => { if (x.rule === 'plus' && !again) y.ph[j].lost += n; } } : {}) }); }; one(0); if (r() < x.v.twice) one(1);
}

/* ---------- the mission: remember names instead of labels ---------- */
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday'], CHOICE = ['add milk', 'take it off', 'nothing'];
const names = (days) => ({ ...basket('names'), l: [new List('A', 'names'), new List('B', 'names')], off: 0, days, day: '', want: null });
const DAY = 2.3;                                                                                      // a merge takes 1.3 s and has to be over before the next day
const mission = (q) => [...q.days.flatMap((d, k) => [[k * DAY + .1, (x) => { x.day = DAYS[k]; x.did = []; if (d === 'nothing') return; const on = x.l[k % 2].has('milk'); act(k % 2, d === 'add milk' ? 'add' : 'drop', 'milk')(x); x.want = d === 'add milk'; if (d !== 'add milk' && !on) x.did = []; }], [k * DAY + .7, swap]]), [q.days.length * DAY + .1, (x) => { x.over = 1; x.ring(x.l[0].has('milk') === !!x.want ? 'hit' : 'no'); }]];

/* ---------- the scene ---------- */
export default {
  id: 'crdt', rule: 'Build the data so that copies can be merged in any order, as often as you like.', made: 'A simulation in slow motion. The 1,000 random orders are really run',
  create({ ring, mini }) {
    const st = createStory(CHAPTERS, { ring }); let v = {}, spot = [], seed = 3;
    const begin = () => { const x = phones(v.rule, { free: 1, v: { ...v }, dice: dice(seed) }); online(x); st.open(x, crowd); };
    if (mini) { const x = phones('boxes', { free: 1, v: { rate: 2.6, lost: 0, twice: 0 }, dice: dice(9) }), some = (l) => x.ph.forEach((q, i) => { q.box = l.map((n, k) => (k === i ? n : n - 3)); }); online(x); some([9, 6, 11]); st.open(x, (y, dt) => { crowd(y, dt); if (y.real > 26) { y.real = 0; y.ph.forEach((q) => { q.box = [0, 0, 0]; }); y.air.length = 0; } }); }
    const scene = {
      chapters: st.chapters, follow: st.follow, tick: st.tick, get rest() { return st.rest; }, close: 'Merging without asking works as long as no change can be wrong. A limit needs a question first.',
      facts() { const x = st.x; if (x.kind === 'list') return x.want === undefined ? [['On Anna’s list', x.l[0].items.length], ['On Ben’s list', x.l[1].items.length]] : [['Somebody wants milk', x.want ? 'yes' : 'no'], ['Milk is on the list', x.l[0].has('milk') ? 'yes' : 'no']]; if (x.kind === 'money') return [['Anna’s phone shows', left(x.box[0])], ['Ben’s phone shows', left(x.box[1])]]; if (x.swarm) return [['Random orders', count(x.tried)], ['Different results', x.found.size]]; return [['Likes in truth', x.real], ['Phones that show it', `${x.ph.filter((q, i) => shows(x, i) === x.real).length} of 3`]]; },

      lead: 'Lose messages, send them twice, take a phone offline. Which counter survives it?',
      knobs: [
        { kind: 'dial', id: 'rate', name: 'Likes', value: 1, list: [0, .5, 1, 2, 4], show: (n) => (n ? `${n} / s` : 'none') },
        { kind: 'dial', id: 'lost', name: 'Lost', value: .2, list: [0, .2, .5, .8], show: (n) => `${n * 100}%` },
        { kind: 'dial', id: 'twice', name: 'Twice', value: .2, list: [0, .2, .5, 1], show: (n) => `${n * 100}%` },
        { kind: 'pick', id: 'rule', name: 'What a phone sends', value: 'boxes', options: [['max', 'one number, the larger wins'], ['plus', 'every press as +1'], ['boxes', 'a box for each phone']] },
        { kind: 'do', id: 'off', name: 'Cleo’s phone goes offline', what: 'or comes back' }, { kind: 'do', id: 'new', name: 'Start again', what: 'with no likes at all' },
      ],
      free(q) { v = { ...q }; seed = 3; begin(); }, set(q, id) { const old = v; v = { ...q }; if (id === '*' || old.rule !== v.rule) begin(); else st.x.v = { ...v }; },
      press(id) {
        const x = st.x; if (id === 'new') { seed++; begin(); return undefined; } const flip = (i) => { const q = x.ph[i]; q.off = q.off ? 0 : 1; x.ring(q.off ? 'off' : 'add'); if (!q.off && x.rule === 'plus') { const n = Math.round(q.wait); q.wait = 0; if (n) [0, 1, 2].filter((j) => j !== i).forEach((j) => post(x, i, j, n)); } }; if (id === 'off') { flip(2); return undefined; }
        const i = +id, q = x.ph[i]; return { name: `${NAME[i]}’s phone`, what: `${q.off ? 'It is offline. ' : ''}${x.rule === 'boxes' ? `${q.box[i]} likes were pressed here. The other boxes are what it has heard.` : 'It has one number and no idea where the likes came from.'}`, acts: [['Press like', () => { press(x, i); if (x.rule === 'plus') { if (q.off) q.wait++; else [0, 1, 2].filter((j) => j !== i).forEach((j) => post(x, i, j, 1)); } }], [q.off ? 'Bring it back online' : 'Take it offline', () => flip(i)]] };
      },
      tell() {
        const x = st.x, n = x.real, l = [0, 1, 2].map((i) => shows(x, i)), say = `The phones show ${list(l)}.`, most = x.ph.reduce((a, q, i) => (Math.abs(q.extra - q.lost) > Math.abs(x.ph[a].extra - x.ph[a].lost) ? i : a), 0), q = x.ph[most], box = ['A box for each phone', (d) => d.put('rule', 'boxes')];
        if (x.rule === 'max') return { text: `${n} people pressed like. ${say} The larger number wins, and the others are thrown away.`, bad: Math.max(...l) < n, acts: [box] };
        if (x.rule === 'plus') { const d = q.extra - q.lost; return { text: `${n} people pressed like. ${say} ${d > 0 ? `${NAME[most]} has ${d} too many, because messages came twice.` : d < 0 ? `${NAME[most]} has lost ${-d} for ever, because messages were lost.` : 'So far nothing was lost for good.'}`, bad: d !== 0, acts: [box, ...(v.lost || v.twice ? [['A perfect network', (d2) => { d2.put('lost', 0); d2.put('twice', 0); d2.put('rule', 'plus'); begin(); }]] : [])] }; }
        const away = x.ph.findIndex((q2) => q2.off); return { text: `${n} people pressed like. ${say} ${away >= 0 ? `${NAME[away]}’s phone is offline and counts on its own.` : l.every((k) => k === n) ? 'Everything has arrived.' : 'What is missing comes with one of the next messages.'}`, acts: v.lost < .8 ? [['Lose 80%', (d) => d.put('lost', .8)], ['Try one number', (d) => d.put('rule', 'max')]] : [['Try one number', (d) => d.put('rule', 'max')], ['Try +1', (d) => d.put('rule', 'plus')]] };
      },
      meters() { const x = st.x; return [['Likes in truth', x.real], ...[0, 1, 2].map((i) => [`${NAME[i]} shows`, shows(x, i), x.rule === 'plus' ? x.ph[i].extra !== x.ph[i].lost : x.rule === 'max' && shows(x, i) < x.real])]; },
      spots: () => spot,

      mission: {
        name: 'Names are enough', say: 'A label for every single add is a lot to remember, so somebody wants to save it.', tempt: 'Do not write down labels, write down **names**. Milk was taken off, so "milk" goes on a second list, and whatever stands there stays off. It can be merged in any order.', goal: 'Find a week after which somebody wants milk, and the list does not show it. The phones merge every evening.',
        knobs: [{ kind: 'turns', id: 'days', name: 'Anna, Ben, Anna, Ben: a day each', value: ['add milk', 'take it off', 'nothing', 'nothing'], options: CHOICE }],
        check(q) { const r = week(q.days); return r.want === r.on ? { ok: 'same', said: r.want ? 'Somebody wants milk, and it is on both lists.' : 'Nobody wants milk, and it is on no list.' } : { ok: 'broken', said: `"milk" was written down on ${DAYS[r.off]}, and there it stays. Later somebody adds milk again, and no phone will ever show it.` }; },
        watch: (q) => `The phones merge every evening. ${q.days.map((d, k) => `${DAYS[k].slice(0, 3)}: ${d}`).join(', ')}.`,
        hint: 'The second list only grows. What happens to milk that somebody needs again?',
        why: 'A name can never come back. With labels, only the milk that somebody saw is taken off: the next one has a new label, so it is a new thing. Both ways merge without a conflict. Only one of them does what people mean.', breaks: { days: ['add milk', 'take it off', 'add milk', 'nothing'] },
      },
      stand(q) { st.open(names(q.days), () => {}); }, trial(q, instant) { st.play(names(q.days), { do: mission(q), secs: q.days.length * DAY + 1.2 }, instant); },
      draw(p) { const x = st.x; if (!x) return; spot = []; if (x.kind === 'likes') likes(p, x); else if (x.kind === 'list') lists(p, x); else account(p, x); },
    };

    /* ---------- the drawing ---------- */
    /* one phone: gives back the middle of its screen and where its content may stand */
    function phone(p, i, cx, w, h, { off = 0, got = -9, name = NAME[i], x, on = 0, y = (p.h - h) / 2 }) {
      const S = p.slim, M = p.mini, b = M ? 2.5 : S ? 4 : 9, L = cx - w / 2, k = 'ph' + i, fresh = clamp(1 - (x.t - got) / .8);
      p.plate(k, L, y, w, h, { fill: [34, 48, 64], see: 1, r: M ? 8 : S ? 13 : 26, warm: Math.max(on, fresh * .9), bad: off && !M ? .55 : 0 }); p.plate(k + 's', L + b, y + b, w - b * 2, h - b * 2, { fill: [11, 19, 28], see: 1, r: M ? 6 : S ? 10 : 19 }); if (M) return { L, y, b };
      const ty = y + b + (S ? 17 : 30), pad = S ? 7 : 16; p.word(k + 'n', L + b + pad - (S ? 1 : 0), ty, name, { size: S ? 14 : 17, weight: 700, color: SOFT[i] });
      p.raw((g) => { const r = L + w - b - pad, q = S ? .8 : 1.15; for (let n = 0; n < 4; n++) { g.fillStyle = css(off ? GREY : PAPER, off ? .5 : .95); g.fillRect(r - (4 - n) * 5 * q, ty - (3 + n * 3) * q, 3.4 * q, (3 + n * 3) * q); } if (off) { g.strokeStyle = css(CORAL); g.lineWidth = 2.6 * q; g.lineCap = 'round'; g.beginPath(); g.moveTo(r - 21 * q, ty - 13 * q); g.lineTo(r + 1, ty + 1); g.stroke(); } });
      if (off && !S) p.word(k + 'o', L + w - b - pad - 29, ty, 'offline', { size: 15, align: 'right', color: CORAL, weight: 600 }); return { L, y, b, ty };
    }
    const heart = (g, x, y, r) => { g.beginPath(); g.moveTo(x, y + r * .95); g.bezierCurveTo(x - r * 1.7, y - r * .1, x - r * .95, y - r * 1.15, x, y - r * .42); g.bezierCurveTo(x + r * .95, y - r * 1.15, x + r * 1.7, y - r * .1, x, y + r * .95); g.fill(); };
    /* the photo that everybody likes: the same one on every phone. A press makes a heart on it */
    function photo(p, x, y, w, h, i, pop) {
      p.raw((g) => {
        g.save(); g.beginPath(); g.roundRect(x, y, w, h, p.slim ? 5 : 9); g.clip(); const sky = g.createLinearGradient(0, y, 0, y + h); [[0, '#24365F'], [.55, '#6A5A86'], [1, '#B98A84']].forEach(([s, c]) => sky.addColorStop(s, c)); g.fillStyle = sky; g.fillRect(x, y, w, h);
        g.fillStyle = '#EFE0C8'; g.beginPath(); g.arc(x + w * .7, y + h * .34, h * .13, 0, 7); g.fill(); const hill = (c, l) => { g.fillStyle = c; g.beginPath(); g.moveTo(x, y + h); l.forEach(([u, v]) => g.lineTo(x + w * u, y + h * v)); g.lineTo(x + w, y + h); g.fill(); };
        hill('#3C4A72', [[0, .74], [.2, .46], [.34, .62], [.52, .36], [.74, .68], [.88, .55], [1, .7]]); hill('#1E3348', [[0, .86], [.25, .74], [.5, .88], [.78, .72], [1, .84]]);
        if (pop > 0) { const e = Math.min(1, (1 - pop) * 4); g.globalAlpha = Math.min(1, pop * 1.8); g.fillStyle = css(SOFT[i]); g.shadowColor = 'rgba(6,11,17,.6)'; g.shadowBlur = 10; heart(g, x + w / 2, y + h * .5, h * (.16 + .15 * e)); } g.restore();
      });
    }
    /* what flies between the phones: a number, or a small copy of the boxes. behind: the ones between Anna and Cleo pass behind Ben's phone */
    function flying(p, x, at, over, behind) {
      const S = p.slim, M = p.mini, said = [];
      for (const f of x.air) {
        const a = at[f.from], b = at[f.to]; if (!a || !b) continue; const far = Math.abs(a[0] - b[0]) > p.w * .45 && at.length > 2; if (behind !== undefined && far !== behind) continue;
        const path = arc(a, b, far ? over * (a[0] < b[0] ? 1 : -1) : (a[0] < b[0] ? -1 : 1) * (S ? 12 : 26)), dying = f.lost && f.u > f.lost - .12, [X, Y] = path(f.u);
        p.comet(path, f.u, f.bad || dying ? CORAL : f.tint || BLUE, { r: M ? 8 : S ? 9 : 14, tail: .25 }); if (M) continue;
        if (f.box) { const c = S ? 17 : 25; p.raw((g) => { g.fillStyle = 'rgba(6,11,17,.9)'; g.beginPath(); g.roundRect(X - c * 1.5 - 3, Y - c / 2 - 3, c * 3 + 6, c + 6, 6); g.fill(); f.box.forEach((n, k) => { g.fillStyle = css(dying ? [110, 44, 36] : HUE[k]); g.beginPath(); g.roundRect(X + (k - 1.5) * c + 1, Y - c / 2, c - 2, c, 4); g.fill(); g.fillStyle = css(PAPER); g.font = `750 ${S ? 14 : 16}px Archivo, system-ui, sans-serif`; g.textAlign = 'center'; g.fillText(String(n), X + (k - 1) * c, Y + (S ? 5 : 6)); }); }); }
        /* a single press is a coin: many of them may fly over each other, and then only the first one shows its number */
        else if (x.free && x.rule === 'plus') { const word = !said.some(([u, v]) => Math.abs(u - X) < 30 && Math.abs(v - Y) < 24) && !(far && Math.abs(X - p.w / 2) < 120); if (word) said.push([X, Y]); p.raw((g) => { g.fillStyle = css(dying ? CORAL : f.tint || BLUE); g.beginPath(); g.arc(X, Y, S ? 12 : 17, 0, 7); g.fill(); g.strokeStyle = 'rgba(6,11,17,.85)'; g.lineWidth = 2; g.stroke(); if (!word) return; g.fillStyle = '#101A24'; g.font = `800 ${S ? 14 : 18}px Archivo, system-ui, sans-serif`; g.textAlign = 'center'; g.fillText(f.label, X - .5, Y + (S ? 5 : 6.5)); }); }
        else if (f.card) card(p, f, X, Y);
        else badge(p, f.label, X, Y, { back: f.bad || dying ? CORAL : f.tint || BLUE, size: S ? 14.5 : 18 });
        if (dying) p.raw((g) => { g.strokeStyle = css(CORAL); g.lineWidth = 3; g.lineCap = 'round'; const r = S ? 9 : 14; g.beginPath(); g.moveTo(X - r, Y - r); g.lineTo(X + r, Y + r); g.moveTo(X + r, Y - r); g.lineTo(X - r, Y + r); g.stroke(); });
      }
    }

    function likes(p, x) {
      const { w, h, slim: S } = p, M = p.mini, W = M ? 52 : S ? 109 : 196, H = M ? h - 16 : S ? h - 30 : Math.min(h - 74, 372), top = S ? 7 : (p.h - H) / 2, X = (i) => (M ? w * (.18 + i * .32) : S ? w / 2 + (i - 1) * (W + 9) : w * (.165 + i * .335)), mine = x.rule === 'boxes';
      const ph = S ? H * (mine ? .27 : .34) : H * (mine ? .29 : .37), size = S ? (mine ? 36 : 42) : mine ? 58 : 82, by = top + H - (S ? 42 : 98), bh = S ? 27 : 46, ny = top + (S ? 28 : 53) + ph + size * (S ? 1.02 : mine ? 1.02 : 1.1), at = [0, 1, 2].map((i) => [X(i), M ? top + H * .3 : mine ? (S ? by - 18 : by + bh / 2) : x.free ? ny + (S ? 25 : 57) : ny - size * .34]);
      if (!M) flying(p, x, at, 0, true);
      for (let i = 0; i < 3; i++) {
        const q = x.ph[i], cx = X(i), f = phone(p, i, cx, W, H, { off: q.off, got: q.got, x, y: top }), pop = Math.max(0, ...q.pops.map((t) => 1 - (x.t - t) / .55)), n = shows(x, i), right = n === x.real;
        if (M) { photo(p, f.L + 6, top + 6, W - 12, H * .37, i, pop); q.box.forEach((k2, k) => { const b = clamp(k2 / 22, .04, 1) * (H * .63 - 22), bw = 11; p.bar(`b${i}${k}`, cx + (k - 1.5) * (bw + 3) + 1.5, top + H - 9 - b, bw, b, { color: k === i ? SOFT[k] : HUE[k].map((c) => c * 1.25), r: 2, warm: clamp(1 - (x.t - q.lit[k]) / .6), stiff: 300 }); }); continue; }
        const pad = S ? 5 : 10, r = size * .23, tw = String(n).length * size * .6, x0 = cx - (r * 2.4 + size * .16 + tw) / 2; photo(p, f.L + f.b + pad, top + (S ? 28 : 53), W - (f.b + pad) * 2, ph, i, pop);
        p.raw((g) => { g.fillStyle = css(SOFT[i]); heart(g, x0 + r * 1.2, ny - size * .34, r * (1 + .35 * pop)); });
        p.num('n' + i, x0 + r * 2.4 + size * .16 + tw / 2, ny, n, { size, weight: 800, align: 'center', stiff: 600, color: !mine && !x.free && !right && q.got > -9 ? CORAL : right && x.real && !q.off ? YELLOW : PAPER }); if (!S) p.word('w' + i, cx, ny + (mine ? 24 : 31), n === 1 ? 'like' : 'likes', { size: 16, align: 'center' });
        if (mine) { const c = S ? 30 : 48, g = S ? 2 : 6; q.box.forEach((v2, k) => p.cell(`b${i}${k}`, cx + (k - 1.5) * (c + g) + g / 2, by, c, bh, v2, { size: S ? 16 : 22, weight: 750, tint: HUE[k], bold: k === i, warm: clamp(1.2 - (x.t - q.lit[k]) / .9), dim: k !== i && !v2 ? .45 : 0, thick: S ? 2 : 4, sub: S ? undefined : NAME[k], subColor: k === i ? PAPER : SUB })); }
        spot.push({ id: String(i), label: `${NAME[i]}’s phone: press like, or take it offline`, x: f.L, y: f.y, w: W, h: H });
      }
      if (!M && x.swarm) { const t = `${count(x.tried)} random orders, ${x.found.size === 1 ? 'one result' : `${x.found.size} results`}: ${sum([...x.found][0]?.split(',').map(Number) || [0])}`; p.word('sw', w / 2, S ? h - 5 : h - 9, t, { size: S ? 14 : 18, weight: 700, align: 'center', color: YELLOW }); }
      flying(p, x, at, M ? -34 : 0, M ? undefined : false);
    }

    /* what is on the list */
    const goods = {
      milk(g, x, y, s) { g.fillStyle = '#DCE7F1'; g.fillRect(x - s * .3, y - s * .12, s * .6, s * .6); g.fillStyle = '#B9CBDB'; g.beginPath(); g.moveTo(x - s * .3, y - s * .12); g.lineTo(x - s * .17, y - s * .4); g.lineTo(x + s * .17, y - s * .4); g.lineTo(x + s * .3, y - s * .12); g.fill(); g.fillStyle = '#EAF1F7'; g.fillRect(x - s * .19, y - s * .5, s * .38, s * .11); g.fillStyle = '#5E93C6'; g.fillRect(x - s * .3, y + s * .06, s * .6, s * .2); },
      eggs(g, x, y, s) { for (const [dx, c] of [[-.24, '#E9D3B4'], [.24, '#F4E6D0']]) { g.fillStyle = c; g.beginPath(); g.ellipse(x + s * dx, y - s * .04, s * .23, s * .32, 0, 0, 7); g.fill(); } g.fillStyle = '#7F94A8'; g.beginPath(); g.roundRect(x - s * .54, y + s * .08, s * 1.08, s * .36, s * .1); g.fill(); },
    };
    const picture = (p, item, x, y, s, a = 1) => p.raw((g) => { g.globalAlpha = a; goods[item]?.(g, x, y, s); });
    /* the copy of a list on its way: its labels, and below them, struck out, what was taken off */
    function card(p, f, X, Y) {
      const S = p.slim, c = f.card, own = c.how === 'labels', l = [...c.shown.map((a) => [own ? a.tag : a.item, a.tag, 0]), ...c.gone.map((t) => [t, t, 1])], w = own ? (S ? 34 : 46) : S ? 48 : 64, rh = S ? 21 : 27, h = Math.max(1, l.length) * rh + 8;
      p.raw((g) => { g.fillStyle = css(BLUE); g.beginPath(); g.roundRect(X - w / 2 - 6, Y - h / 2 - 3, w + 12, h + 6, 8); g.fill(); g.fillStyle = 'rgb(11,19,28)'; g.beginPath(); g.roundRect(X - w / 2 - 3, Y - h / 2, w + 6, h, 6); g.fill(); g.font = `700 ${S ? 14 : 16}px Archivo, system-ui, sans-serif`; g.textAlign = 'center'; l.forEach(([t, tag, off], n) => { const y = Y - h / 2 + 4 + n * rh; g.fillStyle = css(own ? HUE[tag[0] === 'A' ? 0 : 1] : [46, 64, 84], off ? .55 : 1); g.beginPath(); g.roundRect(X - w / 2, y + 1.5, w, rh - 3, 4); g.fill(); g.fillStyle = css(PAPER); g.fillText(t, X, y + rh / 2 + 5.5); if (off) { g.strokeStyle = css(CORAL); g.lineWidth = 2.4; g.beginPath(); g.moveTo(X - w / 2 - 1, y + rh / 2); g.lineTo(X + w / 2 + 1, y + rh / 2); g.stroke(); } }); });
    }

    function lists(p, x) {
      const { w, h, slim: S } = p, W = S ? 158 : 276, H = S ? h - 6 : Math.min(h - 32, 400), X = (i) => (S ? w / 2 + (i ? 1 : -1) * (W / 2 + 13) : w * (i ? .765 : .235)), at = [], labels = x.how === 'labels', gh = S ? 40 : 72, gap = S ? 3 : 7, room = H - (S ? 21 + 9 + 4 + 7 : 39 + 18 + 9 + 14) - (x.how === 'plain' ? 0 : gh), rh = S ? Math.min(34, (room - 26) / 3 - gap) : Math.min(62, (room - 44) / 3 - gap);
      for (let i = 0; i < 2; i++) {
        const q = x.l[i], cx = X(i), f = phone(p, i, cx, W, H, { off: x.off, got: x.got[i], x }), a = f.L + f.b + (S ? 5 : 14), rw = W - f.b * 2 - (S ? 10 : 28), y0 = f.ty + (S ? 9 : 18), did = x.did.find((d) => d.i === i), seen = q.shown, foot = f.y + H - f.b - (S ? 7 : 14);
        /* in the order of the adds, so a row stays where it is */
        seen.forEach((r, n) => {
          const own = r.tag[0] === 'A' ? 0 : 1, id = `r${i}${labels ? r.tag : r.item}`, back = x.how === 'plain' && r.item === 'milk' && !x.off && x.t - x.got[0] < 60 && x.did.length, y = y0 + n * (rh + gap); p.cell(id, a, y, rw, rh, '', { from: { x: a + (i ? 30 : -30) }, out: [i ? 60 : -60, 0], thick: S ? 2 : 4, warm: did && did.what === 'add' && did.tag === r.tag && x.t - did.t < 1.2 ? 1 : 0, bad: back ? 1 : 0 });
          const c = p.at(id) || { x: a, y }; picture(p, r.item, c.x + (S ? 17 : 34), y + rh / 2, S ? 21 : 34); p.word(id + 'w', a + (S ? 34 : 66), y + rh / 2 + (S ? 5 : 8), r.item, { size: S ? 16 : 23, weight: 700, color: PAPER }); if (labels) { const tw = S ? 30 : 46, th = S ? 22 : 32; p.cell(id + 't', a + rw - tw - (S ? 5 : 12), y + (rh - th) / 2, tw, th, r.tag, { tint: HUE[own], size: S ? 14 : 18, weight: 750, thick: 0, r: 5 }); }
        });
        if (!seen.length) p.word('none' + i, cx, y0 + rh * .75, 'nothing', { size: S ? 15 : 18, align: 'center' });
        if (x.how !== 'plain') { p.plate('g' + i, a, foot - gh, rw, gh, { fill: [38, 24, 24], see: .8, r: 7, bad: q.gone.length ? .5 : 0, dash: 1 }); p.word('gt' + i, a + (S ? 7 : 12), foot - gh + (S ? 16 : 24), 'taken off', { size: S ? 14 : 15.5, color: PAPER, weight: 600 }); q.gone.forEach((t, n) => { const tw = labels ? (S ? 28 : 40) : S ? 42 : 60, gx = S ? a + rw - (n + 1) * (tw + 3) - 3 : a + 12 + n * (tw + 6), gy = S ? foot - gh + 6 : foot - gh + 33, wh = S ? 26 : 28; p.cell(`g${i}${t}`, gx, gy, tw, wh, t, { tint: labels ? HUE[t[0] === 'A' ? 0 : 1] : [72, 92, 114], size: S ? 14 : 17, weight: 750, thick: 0, r: 4, bad: .5 }); const cy = gy + wh / 2; p.raw((g) => { g.strokeStyle = css(CORAL); g.lineWidth = 2; g.beginPath(); g.moveTo(gx - 2, cy); g.lineTo(gx + tw + 2, cy); g.stroke(); }); }); }
        const day = x.days && S ? DAYS.indexOf(x.day) : -1; if (day >= 0 && !did && day % 2 === i) badge(p, `${x.day.slice(0, 3)}: ${x.over ? (x.want ? 'wants milk' : 'no milk wanted') : 'nothing'}`, cx, foot - gh - 14, { back: x.over && x.l[0].has('milk') !== !!x.want ? CORAL : [104, 126, 148], size: 14.5 });
        if (did && x.t - did.t < 1.9) badge(p, (day >= 0 ? `${x.day.slice(0, 3)}: ` : '') + (did.what === 'add' ? `adds ${did.item}` : `takes ${did.item} off`), cx, Math.min(y0 + Math.max(1, seen.length) * (rh + gap) + (S ? 15 : 26), foot - (x.how === 'plain' ? 8 : gh) - (S ? 12 : 18)), { back: did.what === 'add' ? YELLOW : CORAL, size: S ? 14.5 : 18 });
        at.push([cx, y0 + rh * 1.2]);
      }
      if (x.days && !S) week4(p, x);
      flying(p, x, at, 0);
    }
    /* the week of the mission stands between the phones */
    function week4(p, x) {
      const { w, h } = p, n = DAYS.indexOf(x.day), ok = x.l[0].has('milk') === !!x.want;
      const cw = 150, ch = 46, y0 = h / 2 - 2 * (ch + 8) - 22; x.days.forEach((d, k) => p.chip('d' + k, w / 2 - cw / 2, y0 + k * (ch + 8), cw, ch, `${DAYS[k].slice(0, 3)}, ${NAME[k % 2]}`, d, { size: 16, on: k === n && !x.over ? 1 : 0, dim: k > n ? .5 : 0 }));
      if (x.over) { p.word('ov', w / 2, y0 + 4 * (ch + 8) + 26, x.want ? 'Somebody wants milk.' : 'Nobody wants milk.', { size: 16, align: 'center', color: PAPER, weight: 650 }); p.word('ov2', w / 2, y0 + 4 * (ch + 8) + 50, ok ? 'The list is right.' : 'The list says no.', { size: 16, align: 'center', color: ok ? SUB : CORAL, weight: 750 }); }
    }

    function account(p, x) {
      const { w, h, slim: S } = p, b = x.bank, W = S ? (b ? 128 : 158) : b ? 262 : 292, H = S ? h - 6 : Math.min(h - 32, 380), X = (i) => (S ? (i ? w - W / 2 - 4 : W / 2 + 4) : w * (i ? .775 : .225)), at = { bank: [w / 2, S ? h * .33 : h * .42] };
      if (b) { p.edge('e0', X(0), at.bank[1], X(1), at.bank[1], { cable: 1, dim: 1 }); unit(p, 'bank', 'db', at.bank[0], at.bank[1] + (S ? 22 : 34), { name: 'Bank', sub: S ? `${left(x.truth)}` : `${left(x.truth)} left`, on: 1, z: S ? .5 : 1.05 }); }
      for (let i = 0; i < 2; i++) {
        const cx = X(i), f = phone(p, i, cx, W, H, { off: x.off, got: x.got[i], x }), n = left(x.box[i]), ny = f.ty + (S ? 60 : 112), cw = (W - f.b * 2 - (S ? 12 : 34)) / 3 - (S ? 2 : 6), ch = S ? 44 : 62, by = f.y + H - f.b - ch - (S ? 9 : 22);
        p.num('m' + i, cx, ny, n, { size: S ? 42 : 82, weight: 800, align: 'center', color: n < 0 ? CORAL : PAPER, stiff: 500 }); p.word('ml' + i, cx, ny + (S ? 19 : 31), n < 0 ? 'below zero' : 'to spend', { size: S ? 14 : 17, align: 'center', color: n < 0 ? CORAL : SUB, weight: 600 });
        x.box[i].forEach((t, k) => { const X0 = cx + (k - 1.5) * (cw + (S ? 2 : 6)) + (S ? 1 : 3), o = { tint: k ? HUE[k - 1] : undefined, warm: k === i + 1 && x.t - x.lit[i] < 1.2 ? 1 : 0 }; if (S) { p.cell(`c${i}${k}`, X0, by, cw, 26, t, { ...o, size: 15.5, weight: 700, thick: 2 }); p.word(`cn${i}${k}`, X0 + cw / 2, by + 42, k ? NAME[k - 1] : 'in', { size: 14, align: 'center' }); } else p.chip(`c${i}${k}`, X0, by, cw, ch, k ? `${NAME[k - 1]} paid` : 'came in', t, { ...o, size: 24 }); });
        if (x.say[i]) badge(p, x.say[i], cx, S ? by - 16 : by - 34, { back: x.say[i] === 'refused' ? CORAL : YELLOW, size: S ? 14.5 : 18 }); at[i] = [cx + (b ? (i ? -1 : 1) * W * .3 : 0), b ? at.bank[1] : by + ch / 2];
      }
      flying(p, x, Object.assign([], at), 0);
    }
    return scene;
  },
};
