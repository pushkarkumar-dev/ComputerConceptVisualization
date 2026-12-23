/* CAP and PACELC: one account and two cash machines, on two sides of a gorge, with a cable between them. The cable snaps, and each side has to
   choose: pay or refuse. Every payment, every message and every balance comes from run/sims/bank.js. */
import { createStory, proves, badge, parcel, crack, sum, small } from '../kit.js';
import { clamp, lerp, ease, css, blend, dice, PAPER, SUB, YELLOW, BLUE, CORAL } from '../pen.js';
import { Bank, hundred, twoReaders } from '../sims/bank.js';

const NOTE = 10, MONEY = [58, 104, 98], ANA = [112, 156, 192], BEN = [186, 146, 118], span = (ms) => (ms >= 1000 ? `${(ms / 1000).toFixed(1)} s` : `${Math.round(ms)} ms`);

/* ---------- people come, take money and go. The cable snaps and is mended ---------- */
const come = (x, side, want) => { x.folk.forEach((f) => { if (f.side === side) f.go ||= .001; }); x.folk.push({ id: x.next++, side, want, who: side ? 'Ben' : 'Ana', in: 0, go: 0, job: null, notes: [] }); };
const leave = (x) => x.folk.forEach((f) => { f.go ||= .001; });
const snap = (x) => { if (!x.sim.line) return; x.sim.cut(); x.open = 1; x.swing = 0; x.bolt = 0; }, join = (x) => x.sim.mend();
const fresh = (o = {}, more = {}) => { const x = { sim: new Bank(o), folk: [], next: 100, pace: 60, open: o.line === false ? 1 : 0, swing: 9, bolt: 9, heard: 0, purse: [[], []], ...more }; count(x); return x; };
const again = (x, o) => { x.sim = new Bank(o); x.heard = 0; if (o.line === false) x.open = 1; };
/* every note is one ten. Notes that a side has paid go to the person, notes that it hears about are gone */
function count(x) {
  const s = x.sim; for (const i of [0, 1]) { const l = x.purse[i], want = s.five ? 0 : Math.max(0, s.sides[i].seen / NOTE), due = x.folk.find((f) => f.side === i && f.job && f.job.got / NOTE > f.notes.length); while (l.length > want) { const id = l.pop(); if (due && due.job.got / NOTE > due.notes.length) due.notes.push(id); } while (l.length < want) l.push(x.next++); if (s.five && due) while (due.job.got / NOTE > due.notes.length) due.notes.push(x.next++); }
}
function live(x, dt) {
  const s = x.sim; s.run(dt * x.pace); x.swing += dt; x.bolt += dt; if (s.line) x.open = Math.max(0, x.open - dt / .6);
  for (const f of [...x.folk]) { if (f.go) { f.go += dt / .9; if (f.go >= 1) x.folk.splice(x.folk.indexOf(f), 1); } else if (f.in < 1) { f.in = Math.min(1, f.in + dt / .75); if (f.in === 1) f.job = s.take(f.side, f.want); } }
  count(x); for (; x.heard < s.events.length; x.heard++) { const e = s.events[x.heard]; if (e.kind === 'paid') x.ring('hit'); if (e.kind === 'refused') x.ring('no'); if (e.kind === 'cut') x.ring('off'); if (e.kind === 'mend') x.ring('add'); if (e.kind === 'told') x.ring('step', .35, 'soft'); }
}
const done = (n) => (x) => x.sim.jobs.length >= n && x.folk.every((f) => f.go || f.job) && x.sim.jobs.every((j) => j.state === 'paid' || j.state === 'refused'), settled = (n) => (x) => done(n)(x) && !x.sim.air.length;
const seen = (x) => x.sim.sides.map((q) => q.seen).join(), ends = new Map(), after = (c, i) => { const k = c * 10 + i; if (!ends.has(k)) { const y = createStory(CHAPTERS); y.follow(c, i, true); ends.set(k, y.x); } return ends.get(k); };
const both = [[.5, (x) => come(x, 0, 80)], [.8, (x) => come(x, 1, 80)]], minus = (n) => (n < 0 ? `minus ${-n}` : `${n}`);

const CHAPTERS = [
  { name: 'The line breaks', hook: 'One account, two cash machines, and a line between them. Then the line breaks.', start: () => fresh({ start: 120 }), live, steps: [
    { t: 'One account', s: 'Two machines, one account. Ana takes 20. The left machine asks the right one first, so both know it.', do: [[.3, (x) => come(x, 0, 20)]], until: settled(1), is: (x) => seen(x) === '100,100' && x.sim.truth === 100 && x.sim.known },
    { t: 'The line breaks', key: 1, bad: 1, s: 'The line breaks. Both machines still run, and people still come. They only cannot ask each other.', do: [[0, leave], [.7, snap]], secs: 2.8, is: (x) => !x.sim.line && seen(x) === '100,100' },
    { t: 'Both pay', key: 1, bad: 1, s: () => { const s = after(0, 2).sim; return `${s.sides[0].seen} on both. Each machine knows only its own payment. Really the account is at ${minus(s.truth)}.`; }, do: both, until: done(3), secs: 3.4, is: (x) => seen(x) === '20,20' && x.sim.truth === -60,
      ask: { q: 'Both screens say 100. Ana takes 80 on the left, Ben takes 80 on the right, and both machines pay. What do the screens say now?', options: ['20 on both', { t: 'minus 60 on both', no: 'For that, each machine would have to know about the other payment.' }, { t: '20 on one, an error on the other', no: 'Each machine sees 100 and has no reason to stop.' }], right: () => { const [a, b] = after(0, 2).sim.sides; return a.seen !== b.seen ? 2 : a.seen < 0 ? 1 : 0; } } },
    { t: 'The line is back', s: () => { const s = after(0, 3).sim, out = s.jobs.slice(1).reduce((a, j) => a + j.got, 0); return `The line is back, and now both sides find out: ${minus(s.truth)}. They have paid ${out}, and only 100 was there.`; }, do: [[.3, join]], until: (x) => x.sim.known, secs: 2.6, is: (x) => seen(x) === '-60,-60' && x.sim.known },
  ] },
  { name: 'Answer or refuse', hook: 'The same broken line. This time the machines want to be right.', start: () => fresh({ line: false, plan: 'refuse' }), live, steps: [
    { t: 'No answer, no money', key: 1, s: 'Now a machine pays only after it has asked. It cannot ask, so it refuses. The balance is right, and nobody gets money.', do: both, until: done(2), secs: 3, is: (x) => x.sim.jobs.every((j) => j.why === 'alone') && x.sim.truth === 100 },
    { t: 'Why not wait?', s: 'Waiting is no way out. Nobody knows how long the line stays broken, and until then Ben has no answer.', do: [[0, (x) => { leave(x); again(x, { line: false, plan: 'wait' }); x.pace = 420; x.ms = 1; }], [.5, (x) => come(x, 1, 80)]], secs: 5.6, is: (x) => x.sim.jobs.at(-1).state === 'waits' && x.sim.jobs.at(-1).wait > 1000 },
    { t: 'A little on trust', key: 1, s: 'A way between: alone, each side pays 40 at most. Two times 40 is 80, so the account cannot go below zero.', do: [[0, (x) => { leave(x); again(x, { line: false, plan: 'limit', limit: 40 }); x.pace = 60; x.ms = 0; }], ...both], until: done(2), secs: 3.4, is: (x) => x.sim.jobs.every((j) => j.got === 40) && x.sim.truth === 20 && x.sim.limit * 2 <= 100 },
    { t: 'Pick two of three?', key: 1, s: 'It has to pay or refuse, like all the others. Nobody can pick whether a line breaks, only what happens then.', do: [[0, (x) => { leave(x); again(x, { plan: ['pay', 'refuse'] }); }], [1.3, snap], [2.1, (x) => come(x, 0, 80)], [2.4, (x) => come(x, 1, 80)]], until: done(2), secs: 5, is: (x) => !x.sim.line && x.sim.jobs[0].state === 'paid' && x.sim.jobs[1].why === 'alone',
      ask: { q: 'A bank says: "Right, always open, safe from breaks: pick two. We take the first two." Then its line breaks. What now?', options: ['it has to pay or refuse', { t: 'nothing, it did not pick breaks', no: 'The line breaks all the same. Nobody asks what the bank has picked.' }, { t: 'it stays right and open', no: 'Without the other side it cannot know the balance, whatever it promises.' }], right: () => (after(1, 3).sim.jobs.every((j) => j.state === 'paid' || j.why === 'alone') ? 0 : 1) } },
  ] },
  { name: 'Three of five', hook: 'Can one side go on while the other one waits? Then it has to be clear which one.', start: () => fresh({ start: 120, five: true }), live, steps: [
    { t: 'Five computers', s: 'Now five computers keep the balance, two on the left, three on the right. A payment needs a yes from three.', do: [[.3, (x) => come(x, 0, 20)]], until: settled(1), is: (x) => x.sim.jobs[0].votes.length >= 3 && x.sim.jobs[0].state === 'paid' && x.sim.truth === 100 },
    { t: 'Two against three', key: 1, s: 'Only the right side. It still has three computers, so it pays. The left side has two, so it refuses.', do: [[0, leave], [.7, snap], [1.6, (x) => come(x, 0, 80)], [1.9, (x) => come(x, 1, 80)]], until: done(3), secs: 4.2, is: (x) => x.sim.jobs[1].why === 'alone' && x.sim.jobs[2].state === 'paid' && x.sim.truth === 20,
      ask: { q: 'The line breaks between the two and the three. A payment still needs three. Who can pay now?', options: [{ t: 'both sides', no: 'The left side reaches two computers, and it needs three.' }, { t: 'nobody', no: 'The right side still reaches three of the five.' }, 'only the right side'], right: () => { const [, a, b] = after(2, 1).sim.jobs; return a.got && b.got ? 0 : b.got && !a.got ? 2 : 1; } } },
    { t: 'Never both', s: 'Two groups of three need six computers, and there are only five. So at most one side can pay, wherever the line breaks.', do: [[.2, (x) => { x.sum = 1; }]], secs: 3, is: (x) => 3 + 3 > 5 && x.sim.jobs.slice(1).filter((j) => j.got).length === 1 },
    { t: 'Is that available?', s: 'Not in the words of CAP. There, every machine that still runs has to answer, and the left one says no.', do: [[0, (x) => { x.sum = 0; leave(x); }], [.6, (x) => come(x, 0, 20)], [.9, (x) => come(x, 1, 20)]], until: done(5), secs: 3.6, is: (x) => x.sim.jobs[3].why === 'alone' && x.sim.jobs[4].state === 'paid' && x.sim.truth === 0 },
  ] },
  { name: 'And on a normal day', hook: 'The line holds for months. Do the machines still have to choose?', start: () => fresh({}, { ms: 1 }), live, steps: [
    { t: 'Ask first', key: 1, s: () => `About ${Math.round(after(3, 0).sim.jobs[0].wait)} ms. The question needs 40 to get there, and the answer 40 to get back. Every payment waits like this.`, do: [[.4, (x) => come(x, 0, 80)]], until: settled(1), is: (x) => Math.round(x.sim.jobs[0].wait) === 80 && x.sim.known,
      ask: { q: 'The line is fine. A message needs 40 ms from one side to the other, and the machine asks before it pays. How long does Ana wait?', options: [{ t: 'about 40 ms', no: 'That is only the way there. The answer has to come back too.' }, 'about 80 ms', { t: 'not at all, the line is fine', no: 'A message needs time on a good line too.' }], right: () => { const w = after(3, 0).sim.jobs[0].wait; return [40, 80, 0].reduce((b, v, i, l) => (Math.abs(v - w) < Math.abs(l[b] - w) ? i : b), 0); } } },
    { t: 'Or pay at once', s: 'Or it pays at once and tells the other side later. Ana waits 1 ms, and the right side hears of it 40 ms later.', do: [[0, (x) => { leave(x); again(x, { ask: false }); }], [.6, (x) => come(x, 0, 80)]], until: settled(1), secs: 3, is: (x) => x.sim.jobs[0].wait === 1 && seen(x) === '20,20' && x.sim.truth === 20 },
    { t: 'In the same moment', key: 1, bad: 1, s: () => { const s = after(3, 2).sim; return `Yes, ${minus(s.truth)} again, and no line is broken. Ben came ${Math.round(s.jobs[1].at - s.jobs[0].at)} ms after Ana, and the news needs 40.`; }, do: [[0, (x) => { leave(x); again(x, { ask: false }); }], [.6, (x) => come(x, 0, 80)], [.8, (x) => come(x, 1, 80)]], until: settled(2), secs: 3.6, is: (x) => x.sim.truth === -60 && x.sim.line && x.sim.jobs[1].at - x.sim.jobs[0].at < 40,
      ask: { q: 'The machines pay at once and tell each other later. The line is fine. Can the account still go below zero?', options: [{ t: 'no, the line is fine', no: 'The news needs 40 ms. Until then the other side does not know it.' }, 'yes, when Ana and Ben come together'], right: () => (after(3, 2).sim.truth < 0 ? 1 : 0) } },
    { t: 'Two choices', key: 1, s: 'So there are two choices. Line broken: answer, or be right. Else: be fast, or be right. That is PACELC.', do: [[0, (x) => { leave(x); x.board = 1; }]], secs: 4, is: (x) => x.board === 1 && hundred({ line: false, plan: 'pay' }).below > 0 && hundred({ line: false, plan: 'refuse' }).sent > 0 && hundred({ ask: false }).below > 0 && hundred({}).wait > 40 },
    { t: 'Four kinds', s: 'Daniel Abadi sorted databases like this in 2012, as they come out of the box. Some can be set to another field.', do: [[0, (x) => { x.board = 2; }]], secs: 3, is: (x) => x.board === 2 },
  ] },
];
export const story = proves(CHAPTERS);

/* what Abadi writes in his paper: line broken (answers or right), line works (fast or right) */
const KINDS = [['PA/EL', 'answers, fast', ['Dynamo, Cassandra,', 'Riak']], ['PA/EC', 'answers, right', ['MongoDB']], ['PC/EL', 'right, fast', ['PNUTS by Yahoo']], ['PC/EC', 'right, right', ['BigTable, HBase,', 'Megastore, VoltDB']]];
const HUNDRED = new Map(), days = (v) => { const o = { ms: v.ms, ask: !!v.ask, plan: v.plan, line: !!v.line }, k = JSON.stringify(o); if (!HUNDRED.has(k)) HUNDRED.set(k, hundred(o)); return HUNDRED.get(k); };

/* ---------- the scene ---------- */
export default {
  id: 'cap-pacelc', rule: 'When the line is broken, each side has to choose: answer and maybe be wrong, or refuse.', made: 'A simulation, slowed down: one second here is 60 ms on the line',
  create({ ring, mini }) {
    const st = createStory(CHAPTERS, { ring }), roll = dice(5), STARS = Array.from({ length: 46 }, () => [roll(), roll() * .5, .5 + roll(), roll() * 6]); let v = {}, spot = [], hand = '';

    /* Break it: one day after the other. 100 in the account, Ana and Ben want 80 each, within 60 ms of each other */
    const today = (x, cut) => { const gap = -59.4 + x.no * 37 % 100 * 1.2, wait = cut ? 1.1 : .35; x.no++; leave(x); again(x, { ms: v.ms, ask: !!v.ask, plan: v.plan, line: cut ? true : !!v.line }); x.todo = [...(cut ? [[.15, snap]] : []), [wait, (y) => come(y, gap < 0 ? 1 : 0, 80)], [wait + Math.abs(gap) / x.pace, (y) => come(y, gap < 0 ? 0 : 1, 80)]]; x.day = 0; x.over = 0; };
    const free = (x, dt) => { live(x, dt); x.day += dt; while (x.todo.length && x.todo[0][0] <= x.day) x.todo.shift()[1](x); const s = x.sim; if (x.todo.length || !s.jobs.length || !x.folk.every((f) => f.go || f.job) || s.busy) return; x.over += dt; if (x.over < 2) return; x.book.push(s.truth < 0 ? 2 : s.jobs.some((j) => j.why === 'alone') ? 1 : 0); x.said = s.truth; today(x); };
    const begin = (cut) => { st.open(fresh({ ms: v.ms, ask: !!v.ask, plan: v.plan, line: !!v.line }, { free: 1, ms: 1, no: 3, book: [], todo: [], pace: 60 }), free); today(st.x, cut); };
    const TILE = [[.15, snap], [.45, (x) => come(x, 0, 80)], [.7, (x) => come(x, 1, 80)], [2.5, join], [4.3, leave]], loop = (x, dt) => { live(x, dt); x.day += dt; while (x.todo.length && x.todo[0][0] <= x.day) x.todo.shift()[1](x); if (x.day > 5.3) { again(x, {}); x.day = 0; x.todo = [...TILE]; } };
    if (mini) st.open(fresh({}, { day: 0, todo: [...TILE] }), loop);

    /* the mission: three computers, a payment on its way to them, and two people who ask two of them each */
    const TRY = (q) => ({ ...fresh(), trial: { q, t: 0, r: twoReaders(q) } }), GO = { live: (x, dt) => { const m = x.trial, a = m.t; m.t += dt * 17; for (const at of [10, m.r.a.end, m.r.b.end]) if (a < at && m.t >= at) x.ring('step', at === 10 ? .7 : .45, 'bright'); }, until: (x) => x.trial.t >= x.trial.r.b.end + 16 };

    const scene = {
      chapters: st.chapters, follow: st.follow, tick: st.tick, get rest() { return st.rest; }, close: 'A broken line makes you choose: answer, or be right. A line that works makes you choose too: be fast, or be right.',
      facts() { const x = st.x; if (x.board) return []; if (x.trial) { const { t, r } = x.trial; return [['Ana has seen', t >= r.a.end ? (r.a.fresh ? '20' : '100') : 'nothing'], ['Ben has seen', t >= r.b.end ? (r.b.fresh ? '20' : '100') : 'nothing']]; } return [['Screens right', shown(x, 0) !== null && shown(x, 0) !== x.sim.truth || shown(x, 1) !== x.sim.truth ? 'no' : 'yes'], ['All get an answer', x.sim.jobs.some((j) => j.why === 'alone' || j.state === 'waits') ? 'no' : 'yes']]; },

      lead: 'Every day Ana and Ben want 80 each, and only 100 is there. Break the line and choose what the machines do.',
      knobs: [
        { kind: 'dial', id: 'ms', name: 'Way to the other side', value: 40, list: [1, 5, 20, 40, 75, 150], show: (n) => `${n} ms` },
        { kind: 'pick', id: 'line', name: 'The line', value: 1, options: [[1, 'works'], [0, 'is broken']] },
        { kind: 'pick', id: 'plan', name: 'When it is broken, a machine', value: 'pay', options: [['pay', 'pays'], ['limit', 'pays up to 40'], ['refuse', 'refuses']] },
        { kind: 'pick', id: 'ask', name: 'When it works, a machine', value: 1, options: [[1, 'asks first'], [0, 'pays at once']] },
      ],
      free(x) { v = { ...x }; hand = ''; begin(); }, set(x, id) { const was = v.line; v = { ...x }; hand = id; const y = st.x; if (id === '*' || !y?.free) { begin(); return; } if (id === 'line' && was !== v.line) { if (v.line) { join(y); y.todo = []; y.over = 1; } else today(y, true); } else today(y); y.book = []; },
      press(id) { const x = st.x; if (x?.free && (id === 'm0' || id === 'm1')) { x.todo = []; x.over = 0; come(x, +id[1], 80); } return undefined; },
      tell() {
        const r = days(v), way = `${v.ms} ms`;
        if (hand === 'plan' && v.line) return { text: 'This counts only while the line is broken. Now it works, so the days look the same.', acts: [['Break the line', (d) => d.put('line', 0)]] };
        if (hand === 'ask' && !v.line) return { text: 'This counts only while the line works. Now it is broken, so the days look the same.', acts: [['Mend the line', (d) => d.put('line', 1)]] };
        if (!v.line) {
          if (v.plan === 'pay') return { text: `Everybody gets an answer, and it is wrong: on **${r.below} of 100 days** both get 80, and the account ends at ${minus(r.worst)}.`, bad: 1, acts: [['Refuse instead', (d) => d.put('plan', 'refuse')], ['Pay up to 40', (d) => d.put('plan', 'limit')]] };
          if (v.plan === 'limit') return { text: `Alone, each side pays 40 at most. Everybody gets something, and in 100 days the account never goes below zero.`, acts: [['Mend the line', (d) => d.put('line', 1)]] };
          return { text: `The balance is right on all 100 days. But **${r.sent} of 200 people** go home without money, although 100 was there.`, bad: 1, acts: [['Pay anyway', (d) => d.put('plan', 'pay')], ['Mend the line', (d) => d.put('line', 1)]] };
        }
        if (v.ask) return { text: `Never below zero in 100 days. The price: a question and an answer, ${way} each, so a payment waits up to **${v.ms * 2} ms**.`, acts: [['Pay at once', (d) => d.put('ask', 0)], ['Break the line', (d) => d.put('line', 0)]] };
        return { text: `Nobody waits. But the news needs ${way}, and on **${r.below} of 100 days** the second one comes earlier than that. Then both get 80.`, bad: r.below ? 1 : 0, acts: [['Ask first', (d) => d.put('ask', 1)], v.ms > 5 ? ['Move them closer', (d) => d.put('ms', 5)] : ['Move them apart', (d) => d.put('ms', 75)]] };
      },
      meters() { const r = days(v); return [['Below zero', `${r.below} of 100 days`, r.below > 0], ['Sent away', `${r.sent} of 200`, r.sent > 0], ['A payment waits', v.line && v.ask ? `${v.ms * 2} ms` : v.line || v.plan !== 'refuse' ? '1 ms' : 'no payment']]; },
      spots: () => spot,

      mission: {
        name: 'Two of three', say: 'Three computers keep the balance. A payment goes to all three, and who reads asks two of them.', tempt: '"Whoever reads asks two of three and believes the newer answer. A payment is done when two have it, and **2 + 2 is more than 3**. So after one person has seen the new balance, nobody sees the old one."', goal: 'Ana sees the new balance, 20. Find a case where Ben asks after her and still gets 100.',
        knobs: [{ kind: 'pick', id: 'two', name: 'Ben asks', value: 'AB', options: [['AB', 'A and B'], ['AC', 'A and C'], ['BC', 'B and C']] }, { kind: 'dial', id: 'slow', name: 'B and C hear it after', value: 120, list: [10, 30, 60, 120, 200], show: (n) => `${n} ms` }],
        check(q) { const r = twoReaders(q); return r.backwards ? { ok: 'broken', said: `Ana saw 20. Ben asked ${r.b.start - r.a.end} ms later, and got 100. B and C hear of the payment after ${q.slow} ms, and he asked only them. For him, the money is back.` } : { ok: 'same', said: q.two === 'BC' ? `Ben sees 20 too. B and C heard of the payment after ${q.slow} ms, before he asked them.` : 'Ben sees 20 too. He also asked A, and A has the payment already.' }; },
        watch: (q) => `Ana takes 80. A hears it after 10 ms, B and C after ${q.slow} ms. First Ana asks A and B, then Ben asks ${q.two[0]} and ${q.two[1]}.`,
        hint: 'For a while only A has the payment. Which two computers do not have it yet?',
        why: 'Two of three always meet a payment that is done. This one was still on its way: A had it, B and C did not. The cure costs one more round trip: whoever reads a new balance first brings it to a second computer, and only then believes it. Without that, "2 + 2 is more than 3" does not mean that everybody sees the newest value.', breaks: { two: 'BC' },
      },
      stand(q) { st.open(TRY(q), () => {}); }, trial(q, instant) { st.play(TRY(q), GO, instant); },
      draw,
    };

    /* what stands on a screen: a side that has lost the majority says nothing at all */
    const shown = (x, i) => (x.sim.five && !x.sim.line && !i ? null : x.sim.sides[i].seen);

    function person(g, x, y, h, c, step, back) { const w = h * .5; g.save(); g.translate(x, y - Math.abs(Math.sin(step)) * h * .07); g.fillStyle = 'rgba(4,8,13,.45)'; g.beginPath(); g.ellipse(0, 1, w * .62, h * .07, 0, 0, 7); g.fill(); const f = g.createLinearGradient(-w / 2, 0, w / 2, 0); f.addColorStop(back ? 1 : 0, css(blend(c, [255, 255, 255], .18))); f.addColorStop(back ? 0 : 1, css(blend(c, [0, 0, 0], .3))); g.fillStyle = f; g.beginPath(); g.moveTo(-w * .42, 0); g.lineTo(-w * .5, -h * .4); g.quadraticCurveTo(-w * .48, -h * .62, 0, -h * .62); g.quadraticCurveTo(w * .48, -h * .62, w * .5, -h * .4); g.lineTo(w * .42, 0); g.closePath(); g.fill(); g.beginPath(); g.arc(0, -h * .79, h * .19, 0, 7); g.fill(); g.restore(); }

    function draw(p) {
      const x = st.x; if (!x) return; if (x.trial) { trial(p, x); return; } const s = x.sim, S = p.slim, M = p.mini, sm = small(p), W = p.w, H = p.h, T = x.now;
      const wide = W * (M ? .365 : S ? .366 : .362), G = Math.round(H * (M ? .64 : S ? .61 : .665)), drift = x.open * (M ? 2 : S ? 3 : 8) + (x.bolt < .5 ? Math.sin(x.bolt * 75) * (1 - x.bolt * 2) * (M ? 1 : S ? 1.6 : 4) : 0), X = (i, u) => (i ? W - u + drift : u - drift), dir = (i) => (i ? -1 : 1);
      const mw = M ? 29 : S ? 65 : 128, mh = M ? 46 : S ? 96 : 184, mu = wide - (M ? 24 : S ? 42 : 108), pu = mu - mw / 2 - (M ? 9 : S ? 15 : 40), ph = M ? 28 : S ? 50 : 92, mast = wide - (M ? 3 : S ? 5 : 15), top = G - (M ? 54 : S ? 114 : 212), nw = M ? 9 : S ? 19 : 44, nh = M ? 6 : S ? 13 : 26, hu = pu - (M ? 13 : S ? 24 : 60), flash = x.bolt < .35 ? 1 - x.bolt / .35 : 0;

      /* the night, the gorge, the river, the two sides */
      p.light(W * (S ? .1 : .085), H * (S ? .13 : .14), M ? 15 : S ? 30 : 62, [176, 194, 214], .3);
      p.raw((g) => {
        for (const [a, b, r, f] of STARS) { g.fillStyle = css(PAPER, (.16 + .16 * Math.sin(T * 1.3 + f)) * (M ? .8 : 1)); g.beginPath(); g.arc(a * W, b * H, r * (M ? .6 : 1), 0, 7); g.fill(); }
        const mo = [W * (S ? .1 : .085), H * (S ? .13 : .14)], mr = M ? 6 : S ? 11 : 21; g.fillStyle = css([226, 230, 222], .8); g.beginPath(); g.arc(mo[0], mo[1], mr, 0, 7); g.fill(); g.fillStyle = css([176, 186, 188], .6); for (const [a, b, c] of [[-.3, -.2, .24], [.3, .25, .3], [.1, -.5, .14]]) { g.beginPath(); g.arc(mo[0] + a * mr, mo[1] + b * mr, c * mr, 0, 7); g.fill(); }
        const storm = ease(x.open), z = M ? .3 : S ? .46 : 1, far = Math.sin(T * 2.3) * Math.sin(T * 3.7) > .8 && storm > .9 ? 1 : 0; for (const [a, b, u, w] of [[-86, 6, 52, 21], [-34, -8, 58, 29], [34, -4, 62, 27], [92, 8, 46, 19], [0, 13, 104, 17]]) { g.fillStyle = css(blend(blend([62, 80, 100], [34, 46, 62], storm), [150, 172, 214], far * .34), .3 + .62 * storm); g.beginPath(); g.ellipse(W / 2 + (a + Math.sin(T * .23) * 26) * z, H * (S ? .09 : .1) + b * z, u * z, w * z, 0, 0, 7); g.fill(); }
        if (storm > .02) { g.strokeStyle = css([150, 184, 214], .2 * storm); g.lineWidth = M ? .7 : 1.1; g.beginPath(); for (let k = 0; k < (M ? 16 : S ? 26 : 60); k++) { const q = (T * (.95 + (k % 5) * .09) + k * .377) % 1, a = ((k * 97) % 101) / 101 * (W + 40) - 10 * q, b = H * .1 + (G - H * .1) * q, l = M ? 4 : S ? 8 : 15; g.moveTo(a, b); g.lineTo(a - l * .22, b + l); } g.stroke(); }
        if (flash) { g.fillStyle = css([210, 226, 255], flash * .16); g.fillRect(0, 0, W, H); }
        const wy = H - (M ? 9 : S ? 15 : 30); g.fillStyle = css([18, 44, 66]); g.fillRect(wide - 12, wy, W - wide * 2 + 24, H - wy); g.strokeStyle = css([96, 150, 190], .5); g.lineWidth = M ? 1 : 1.6; for (let k = 0; k < (M ? 2 : 4); k++) { const y = wy + (M ? 3 : S ? 4 : 7) * (k + .6), l = (W - wide * 2) * .2, a = wide + ((T * (9 + k * 5) + k * 61) % (W - wide * 2 - l)); g.beginPath(); g.moveTo(a, y); g.quadraticCurveTo(a + l / 2, y + 2 * Math.sin(T * 2 + k), a + l, y); g.stroke(); }
        for (const i of [0, 1]) {
          const e = [[0, 0], [2, .12], [-7, .22], [-2, .4], [-13, .55], [-6, .74], [-16, 1.02]].map(([a, b]) => [X(i, wide + a * (M ? .3 : S ? .5 : 1)), G + (H - G) * b]), f = g.createLinearGradient(0, G, 0, H); f.addColorStop(0, css([37, 54, 71])); f.addColorStop(1, css([15, 24, 34])); g.fillStyle = f; g.beginPath(); g.moveTo(i ? W + 20 : -20, G); e.forEach(([a, b]) => g.lineTo(a, b)); g.lineTo(i ? W + 20 : -20, H + 2); g.closePath(); g.fill();
          g.strokeStyle = css([116, 144, 166], .9); g.lineWidth = M ? 1.5 : S ? 2 : 3; g.beginPath(); g.moveTo(i ? W + 20 : -20, G); g.lineTo(...e[0]); g.stroke(); g.strokeStyle = css([80, 102, 122], .8); g.lineWidth = 1.2; g.beginPath(); e.forEach(([a, b], k) => (k ? g.lineTo(a, b) : g.moveTo(a, b))); g.stroke();
          /* the mast */ g.strokeStyle = css([104, 124, 144]); g.lineWidth = M ? 1.6 : S ? 2.4 : 4; g.beginPath(); g.moveTo(X(i, mast), G); g.lineTo(X(i, mast), top); g.stroke(); g.fillStyle = css(s.line ? BLUE : CORAL, .6 + .4 * Math.sin(T * 5 + i)); g.beginPath(); g.arc(X(i, mast), top - (M ? 2 : 4), M ? 1.5 : S ? 2.4 : 3.6, 0, 7); g.fill();
        }
      });

      if (x.board) { board(p, x.board); spot = []; return; }

      /* the cable: it hangs, it swings when it snaps, it comes back together */
      const A = [X(0, mast), top], B = [X(1, mast), top], sag = (M ? 6 : S ? 13 : 26) + Math.sin(T * 1.1) * (M ? .5 : 1.6), mid = [(A[0] + B[0]) / 2, top + sag], bez = (u) => [lerp(A[0], B[0], u), top + sag * 4 * u * (1 - u)], len = Math.hypot(mid[0] - A[0], sag), swing = Math.cos(x.swing * 5.4) * Math.exp(-x.swing * 1.25), hold = ease(x.open), tip = (i) => { const o = 1.42 * swing + .05 * Math.sin(T * 1.4 + i * 2), q = i ? B : A, h = [q[0] + Math.sin(o) * len * dir(i), q[1] + Math.cos(o) * len]; return [lerp(mid[0], h[0], hold), lerp(mid[1], h[1], hold)]; };
      p.raw((g) => {
        for (const [c, w] of [['rgba(6,11,17,.9)', 7], [css([128, 150, 172]), 3]]) {
          g.strokeStyle = c; g.lineWidth = w * (M ? .5 : S ? .7 : 1); for (const i of [0, 1]) { const q = i ? B : A, m = [X(i, mu), G - mh]; g.beginPath(); g.moveTo(...m); g.quadraticCurveTo((m[0] + q[0]) / 2, Math.max(m[1], q[1]) - 1, ...q); g.stroke(); }
          if (x.open <= 0) { g.beginPath(); for (let k = 0; k <= 24; k++) g.lineTo(...bez(k / 24)); g.stroke(); } else for (const i of [0, 1]) { const q = i ? B : A, e = tip(i); g.beginPath(); g.moveTo(...q); g.quadraticCurveTo(lerp(q[0], e[0], .5), lerp(q[1], e[1], .5) + sag * (.9 - .6 * hold), ...e); g.stroke(); }
        }
        if (x.open > 0 && !s.line === true) for (const i of [0, 1]) { const e = tip(i), on = x.swing < .8 || Math.sin(T * 3.1 + i * 2) > .72; if (!on) continue; g.strokeStyle = css(YELLOW, .9); g.lineWidth = M ? 1 : 1.8; for (let k = 0; k < 5; k++) { const a = k * 1.26 + T * 9, r = (M ? 3 : S ? 6 : 11) * (.6 + .4 * Math.sin(T * 31 + k * 2)); g.beginPath(); g.moveTo(e[0] + Math.cos(a) * 2, e[1] + Math.sin(a) * 2); g.lineTo(e[0] + Math.cos(a) * r, e[1] + Math.sin(a) * r); g.stroke(); } }
      });
      if (x.bolt < .38) { const z = W * .035; crack(p, [[mid[0] + z * 2, -6], [mid[0] - z * .6, top * .35], [mid[0] + z * .7, top * .62], [mid[0], mid[1]]], { a: 1 - x.bolt / .38 }); p.light(mid[0], mid[1], M ? 22 : S ? 46 : 100, [220, 232, 255], 1 - x.bolt / .38); }

      /* the machines */
      const last = [0, 1].map((i) => x.folk.filter((f) => f.side === i && !f.go).at(-1)?.job ?? null), mood = last.map((j) => (!j ? 0 : j.state === 'asks' || j.state === 'waits' ? 1 : j.state === 'paid' ? 2 : 3)), hue = [[96, 132, 160], BLUE, YELLOW, CORAL];
      for (const i of [0, 1]) {
        const cx = X(i, mu), a = cx - mw / 2, b = G - mh, r = M ? 3 : S ? 6 : 10, sh = mh * (M ? .4 : .43), c = hue[mood[i]], in1 = M ? 3 : S ? 4 : 10;
        p.raw((g) => {
          g.fillStyle = 'rgba(4,8,13,.5)'; g.beginPath(); g.ellipse(cx, G + 1, mw * .62, M ? 2 : S ? 3 : 6, 0, 0, 7); g.fill(); const f = g.createLinearGradient(a, 0, a + mw, 0); f.addColorStop(0, css([86, 108, 130])); f.addColorStop(.18, css([62, 82, 102])); f.addColorStop(1, css([38, 53, 69])); g.fillStyle = f; g.beginPath(); g.roundRect(a, b, mw, mh, [r, r, 2, 2]); g.fill(); g.strokeStyle = css([140, 164, 186], .55); g.lineWidth = 1; g.stroke();
          g.fillStyle = css([9, 17, 26]); g.beginPath(); g.roundRect(a + in1, b + in1, mw - in1 * 2, sh, r * .6); g.fill(); g.strokeStyle = css(c, mood[i] === 1 ? .55 + .45 * Math.sin(T * 7) : .95); g.lineWidth = M ? 1.2 : S ? 1.8 : 2.6; g.stroke();
          g.fillStyle = css([12, 19, 28]); g.beginPath(); g.roundRect(a + mw * .16, b + in1 + sh + mh * .08, mw * .68, mh * .06, 2); g.fill(); g.fillStyle = css([112, 134, 156], .8); for (let k = 0; k < (M ? 3 : 6); k++) { const q = M ? k : k % 3, z = M ? 0 : k / 3 | 0; g.beginPath(); g.roundRect(a + mw * (.27 + .18 * q), b + in1 + sh + mh * (.21 + .09 * z), mw * .1, mh * .05, 1.5); g.fill(); }
          if (M) { g.fillStyle = css(c); g.fillRect(a + in1 + 4, b + in1 + sh * .4, (mw - in1 * 2 - 8) * clamp(s.sides[i].seen / 100, .12), 3.4); }
        });
        if (!M) { const j = last[i], n = shown(x, i), word = !j ? 'balance' : j.state === 'asks' ? (s.five ? `${j.votes.length} of 3 yes` : 'asks') : j.state === 'waits' ? 'waits' : j.state === 'paid' ? `paid ${j.got}` : j.why === 'alone' ? 'says no' : 'too little'; p.word('bn' + i, cx, b + in1 + sh * (S ? .53 : .56), n === null ? '?' : `${n}`, { size: S ? 20 : 34, weight: 750, align: 'center', color: n === null || n < 0 ? blend(CORAL, [255, 255, 255], .15) : PAPER, stiff: 3000, max: mw - in1 * 2 - 6 }); p.word('bw' + i, cx, b + in1 + sh * (S ? .92 : .87), word, { size: sm, weight: 600, align: 'center', color: mood[i] ? blend(c, [255, 255, 255], .15) : SUB, stiff: 3000, max: mw - in1 * 2 - 4 }); }
      }

      /* what each side knows: notes of ten, or the computers of the majority */
      const col = (k) => k % 5, per = (nw + (M ? 2.5 : S ? 3 : 7)), n0 = (wide - per * 5 + (per - nw)) / 2 - (M ? 1 : S ? 1 : 4), slot = (i, k) => [(i ? X(1, n0 + per * (4 - col(k)) + nw) : X(0, n0 + per * col(k))), G + (M ? 6 : S ? 9 : 40) + Math.floor(k / 5) * (nh + (M ? 3 : S ? 5 : 8))];
      if (!M && !S) for (const i of [0, 1]) p.word('kn' + i, X(i, n0), G + 26, s.five ? (i ? 'three computers' : 'two computers') : i ? 'What the right side knows' : 'What the left side knows', { size: sm, weight: 650, align: i ? 'right' : 'left', color: PAPER, stiff: 3000 });
      if (s.five && !M) {
        const cw = S ? 35 : 82, ch = S ? 40 : 66, y = G + (S ? 14 : 42), at = (k) => { const i = k < 2 ? 0 : 1, n = i ? 3 : 2, q = i ? k - 2 : k, g = S ? 5 : 14, o = (wide - n * cw - (n - 1) * g) / 2 - (S ? 1 : 4); return [i ? X(1, o + (n - 1 - q) * (cw + g) + cw) : X(0, o + q * (cw + g)), y]; };
        for (let k = 0; k < 5; k++) { const i = k < 2 ? 0 : 1, [a, b] = at(k), j = s.jobs.filter((q) => q.state === 'asks' || q.state === 'paid' || q.side === i).at(-1), yes = !!last[i === (last[0] ? 0 : 1) ? i : i] && last[i].votes.includes(k) || !!last[1 - i] && last[1 - i].votes.includes(k), lost = shown(x, i) === null; p.cell('pc' + k, a, b, cw, ch, lost ? '?' : `${s.sides[i].seen}`, { size: S ? 15 : 24, weight: 700, tint: [44, 66, 88], on: yes && j ? 1 : 0, thick: S ? 3 : 6, r: 7, stiff: 3000 }); }
        const where = (m) => { const near = (m.k < 2 ? 0 : 1) === m.from, [a, b] = at(m.k), c = [a + cw / 2, b + 4], q = [X(m.from, mu), G - mh * .1], o = m.k < 2 ? 0 : 1, line = near ? [q, c] : [[X(m.from, mu), G - mh], m.from ? B : A, m.from ? A : B, [X(o, mu), G - mh * .5], c], cut = near ? [0, 1] : [0, .1, .72, .86, 1], go = (u) => { const z = Math.max(1, cut.findIndex((e) => u <= e + 1e-9)), w = clamp((u - cut[z - 1]) / (cut[z] - cut[z - 1])), [a1, b1] = line[z - 1], [a2, b2] = line[z]; return !near && z === 2 ? bez(m.from ? 1 - w : w) : [lerp(a1, a2, w), lerp(b1, b2, w)]; }; return m.kind === 'yes' ? (u) => go(1 - u) : go; };
        for (const m of s.air) if (m.sync) parcel(p, (q) => bez(m.from ? 1 - q : q), clamp((s.t - m.sent) / m.ms), 'news', { tint: BLUE }); else p.comet(where(m), clamp((s.t - m.sent) / m.ms), m.kind === 'yes' ? YELLOW : BLUE, { r: S ? 7 : 11, tail: .16 });
        if (!S) for (const i of [0, 1]) p.word('mj' + i, X(i, n0), G + 138, s.line ? '' : i ? '3 of 5 are enough' : '2 of 5 are too few', { size: sm, align: i ? 'right' : 'left', color: i ? SUB : blend(CORAL, [255, 255, 255], .2), stiff: 3000 });
      } else if (!s.five) {
        p.raw((g) => { g.strokeStyle = css([132, 156, 176], .38); g.lineWidth = 1.1; g.setLineDash(M ? [2, 2] : [4, 4]); for (const i of [0, 1]) for (let k = 0; k < 10; k++) { const [a, b] = slot(i, k); g.beginPath(); g.roundRect(a, b, nw, nh, 3); g.stroke(); } });
        for (const i of [0, 1]) { x.purse[i].forEach((id, k) => { const [a, b] = slot(i, k); p.cell('n' + id, a, b, nw, nh, M || S ? '' : '10', { tint: MONEY, size: 15, thick: M ? 1 : S ? 2 : 4, r: M ? 2 : 4, stiff: 150 }); }); for (let k = 0; k < -s.sides[i].seen / NOTE; k++) { const [a, b] = slot(i, k); p.cell(`d${i}:${k}`, a, b, nw, nh, M || S ? '' : '-10', { bad: 1, size: 15, thick: M ? 1 : S ? 2 : 4, r: M ? 2 : 4, from: { y: b - (M ? 6 : 24) } }); } }
      }
      if (S && !M) for (const i of [0, 1]) p.word('kn' + i, X(i, wide / 2 - 1), H - 7, s.five ? (i ? '3 of 5' : '2 of 5') : 'what it knows', { size: sm, align: 'center', color: s.five && !i && !s.line ? blend(CORAL, [255, 255, 255], .2) : SUB, stiff: 3000 });

      /* messages on the cable */
      if (!s.five) for (const m of s.air) { const u = clamp((s.t - m.sent) / Math.max(1, m.ms)); parcel(p, (q) => bez(m.from ? 1 - q : q), u, m.kind === 'ask' ? `${m.j.want}?` : m.kind === 'tell' ? (m.amount < 0 ? 'back' : S ? `${m.amount}` : `paid ${m.amount}`) : m.kind, { tint: m.kind === 'ok' ? YELLOW : BLUE, bad: m.kind === 'no' }); }

      /* people, and what they carry */
      for (const f of x.folk) {
        const i = f.side, a = X(i, M ? -12 : S ? -22 : -44), b = X(i, pu), at = f.go ? lerp(b, a, ease(f.go)) : lerp(a, b, ease(f.in)), step = f.go || f.in < 1 ? T * 11 : 0, j = f.job, off = at - b;
        p.raw((g) => person(g, at, G, ph, i ? BEN : ANA, step, i)); const h = (j?.got ?? 0) / NOTE;
        f.notes.forEach((id, k) => p.cell('n' + id, X(i, hu) + off - nw / 2, G - nh - (M ? 1 : S ? 3 : 5) - k * (M ? 2.6 : S ? 5 : 9), nw, nh, M || S || k < f.notes.length - 1 ? '' : '10', { tint: YELLOW, size: 15, thick: M ? 1 : S ? 2 : 3, r: M ? 2 : 4, stiff: 90 + k * 14, from: { x: X(i, mu) - nw / 2, y: G - mh * .45 } }));
        if (M || f.go > .5) continue; const y = G - ph - (S ? 7 : 14), no = j?.state === 'refused', nx = X(i, mu - mw / 2 - (S ? 5 : 9)) + off, al = i ? 'left' : 'right'; p.word('fn' + f.id, nx, y, S ? f.who : h ? `${f.who} has ${j.got}` : no ? `${f.who} gets 0` : f.who, { size: S ? 14 : 17, weight: 650, align: al, color: no ? blend(CORAL, [255, 255, 255], .2) : PAPER, stiff: 3000 });
        if (x.ms && j && !no) p.word('fw' + f.id, nx, y - (S ? 16 : 23), span(Math.max(1, j.wait)), { size: S ? 14 : 20, weight: 700, align: al, color: j.state === 'paid' && j.wait <= 1 ? PAPER : YELLOW, stiff: 3000 }); else if (no && S) p.word('fw' + f.id, nx, y - 16, 'gets 0', { size: sm, align: al, color: blend(CORAL, [255, 255, 255], .2), stiff: 3000 });
      }

      /* the truth, in the middle where nobody of them can look */
      const tx = W / 2, ty = S ? G - 34 : G - 84, wrong = s.truth < 0;
      if (M) return;
      if (!s.line) p.word('br', tx, S ? top + 22 : top + 50, S ? 'broken' : 'the line is broken', { size: sm, weight: 650, align: 'center', color: blend(CORAL, [255, 255, 255], .2) });
      if (!S) p.plate('tr', tx - 82, ty - 6, 164, 98, { see: .82, bad: wrong ? 1 : 0 }); p.word('trw', tx, ty + (S ? 0 : 19), S ? 'really' : 'Really left', { size: sm, weight: 650, align: 'center', color: PAPER }); p.word('trn', tx, ty + (S ? 27 : 60), `${s.truth}`, { size: S ? 25 : 40, weight: 780, align: 'center', color: wrong ? blend(CORAL, [255, 255, 255], .15) : PAPER }); if (!S) p.word('trs', tx, ty + 82, s.known ? 'and both sides know it' : 'only you can see this', { size: sm, align: 'center', color: SUB });
      if (x.sum) sum(p, 'sm', S ? 6 : 10, [['left', '3'], ['right', '3'], ['there are', '5']], ['+', '>'], S ? { w: 74, h: 38, gap: 22 } : { w: 104, h: 50, gap: 34 });
      if (x.free) { const l = x.book.slice(S ? -10 : -16), n = S ? 5 : 8, z = S ? 11 : 15, g = S ? 4 : 5, o = x.book.length - l.length; l.forEach((q, k) => p.cell('day' + (o + k), tx - (n * z + (n - 1) * g) / 2 + (k % n) * (z + g), (S ? G + 14 : G + 44) + Math.floor(k / n) * (z + g + 2), z, z, '', { tint: [52, 78, 100], bad: q === 2 ? 1 : 0, ghost: q === 1, r: 3, thick: 2 })); p.word('dayw', tx, S ? G + 8 : G + 36, S ? 'days' : l.length ? 'the last days' : '', { size: sm, align: 'center', color: SUB }); }
      spot = !x.free ? [] : [0, 1].map((i) => ({ id: 'm' + i, label: `${i ? 'Right' : 'Left'} machine: somebody takes 80 here`, x: X(i, mu) - mw / 2, y: G - mh, w: mw, h: mh }));
    }

    /* the word PACELC, letter by letter, and then the four kinds of databases */
    function board(p, n) {
      const S = p.slim, W = p.w, H = p.h, sm = small(p), pad = S ? 6 : 30, C = { ms: 40, ask: 1, plan: 'pay', line: 1 }; p.plate('bd', -6, -6, W + 12, H + 12, { see: .97, fill: [12, 20, 29], r: 0 });
      if (n === 1) [['P', S ? 'line broken' : 'Line broken', [], 'A', 'answer', ['below zero on', `${days({ ...C, line: 0 }).below} of 100 days`], 'C', 'be right', [`${days({ ...C, line: 0, plan: 'refuse' }).sent} of 200`, 'get nothing']], ['E', S ? 'else' : 'Else, it works', [], 'L', 'be fast', ['1 ms, below zero', `on ${days({ ...C, ask: 0 }).below} of 100 days`], 'C', 'be right', ['80 ms for', 'each payment']]].forEach((row, r) => {
        const z = S ? 38 : 84, rh = H / 2, y = S ? 8 + r * (rh - 2) : r * rh + (rh - z) / 2 + (r ? -10 : 10), col = S ? [8, W * .335, W * .69] : [W * .045, W * .375, W * .715];
        for (const k of [0, 1, 2]) {
          const [l, q, more] = row.slice(k * 3, k * 3 + 3), a = S ? col[k] : col[k] + z + 16, b = S ? y + z + 21 : more.length ? y + 22 : y + z / 2 + 8;
          p.cell(`lt${r}${k}`, col[k], y, z, z, l, { size: S ? 24 : 50, weight: 800, tint: k ? [50, 76, 100] : r ? [44, 74, 96] : [120, 58, 50], on: k ? 1 : 0, thick: S ? 4 : 7, r: 9, from: { y: y - 80 - k * 50 - r * 70 }, stiff: 110 - k * 20 });
          p.word(`lw${r}${k}`, a, b, q, { size: S ? 15 : 21, weight: 680, color: PAPER }); more.forEach((m, i) => p.word(`lm${r}${k}${i}`, a, b + (S ? 18 : 25) + i * (S ? 17 : 21), m, { size: S ? 14 : 16, color: SUB }));
        }
        p.word('or' + r, S ? W * .625 : W * .69, y + z / 2 + (S ? 5 : 6), 'or', { size: S ? 15 : 18, color: SUB, align: 'center' });
      });
      else { const g = S ? 6 : 16, top = S ? 8 : 26, w = (W - pad * 2 - g) / 2, h = (H - top * 2 - g) / 2; KINDS.forEach(([t, what, names], k) => { const a = pad + (k % 2) * (w + g), b = top + (k >> 1) * (h + g), q = S ? 9 : 22; p.plate('kd' + k, a, b, w, h, { see: .9, fill: [24, 38, 53], r: 10 }); p.word(`kt${k}`, a + q, b + (S ? 24 : 42), t, { size: S ? 19 : 30, weight: 800, color: YELLOW }); if (S) p.word(`kw${k}`, a + q, b + 43, what, { size: sm, color: SUB, max: w - q * 2 }); else p.word(`kw${k}`, a + w - q, b + 40, [`broken: ${what.split(', ')[0] === 'right' ? 'is right' : 'answers'}`, `else: ${what.split(', ')[1] === 'right' ? 'is right' : 'is fast'}`].join(', '), { size: sm + 1, color: SUB, align: 'right', max: w - 150 }); names.forEach((l, i) => p.word(`kn${k}${i}`, a + q, b + (S ? 68 + i * 19 : 92 + i * 30), l, { size: S ? 15 : 22, weight: 600, color: PAPER, max: w - q * 2 })); }); }
    }

    /* three computers, and a payment that has reached only one of them */
    function trial(p, x) {
      const { q, t, r } = x.trial, S = p.slim, W = p.w, H = p.h, sm = small(p), cw = S ? 86 : 164, ch = S ? 52 : 98, y = S ? H * .36 : H * .33, cx = { A: W * (S ? .15 : .2), B: W * .5, C: W * (S ? .85 : .8) }, src = [W / 2, S ? 18 : 34], who = [['Ana', r.a, 'AB', W * (S ? .12 : .27), ANA], ['Ben', r.b, q.two, W * (S ? .88 : .73), BEN]], py = S ? H - 16 : H - 26, ph = S ? 46 : 88;
      p.word('tm', S ? 4 : 14, S ? 16 : 28, `${Math.round(t)} ms`, { size: S ? 16 : 24, weight: 750, color: PAPER });
      for (const k of 'ABC') { const at = r.has[k], got = t >= at; p.edge('w' + k, src[0], src[1] + 10, cx[k], y, { cable: 1, warm: 0, dim: got ? 1 : 0 }); if (!got) p.comet((u) => [lerp(src[0], cx[k], u), lerp(src[1] + 10, y, u)], clamp(t / at), BLUE, { r: S ? 8 : 12, tail: .2 }); }
      badge(p, S ? 'now 20' : 'Ana takes 80: the balance is now 20', src[0], src[1], { back: [38, 58, 78], ink: PAPER });
      for (const [n, m, from, px] of who) for (const k of from) { const on = t >= m.start && t <= m.end; p.edge(`r${n}${k}`, px, py - ph - (S ? 2 : 6), cx[k], y + ch + 5, { dim: on ? 0 : 1, warm: on ? 1 : 0, bend: n === 'Ana' ? 8 : -8 }); if (!on) continue; const a = [px, py - ph - (S ? 2 : 6)], b = [cx[k], y + ch + 5], go = t < m.look, u = go ? (t - m.start) / (m.look - m.start) : (t - m.look) / (m.end - m.look), fresh1 = r.has[k] <= m.look + 1e-9; parcel(p, (w) => (go ? [lerp(a[0], b[0], w), lerp(a[1], b[1], w)] : [lerp(b[0], a[0], w), lerp(b[1], a[1], w)]), clamp(u), go ? '' : fresh1 ? '20' : '100', { tint: go ? BLUE : fresh1 ? YELLOW : [150, 168, 186] }); }
      for (const k of 'ABC') { const got = t >= r.has[k]; p.cell('c' + k, cx[k] - cw / 2, y, cw, ch, got ? '20' : '100', { size: S ? 22 : 36, weight: 750, tint: got ? null : [48, 70, 92], on: got ? 1 : 0, thick: S ? 4 : 7, r: 9 }); p.word('cn' + k, cx[k] - cw / 2 + (S ? 6 : 11), y + (S ? 16 : 23), k, { size: sm, weight: 700, color: PAPER }); }
      for (const [n, m, , px, c] of who) { const has = t >= m.end; p.raw((g) => person(g, px, py, ph, c, 0, n === 'Ben')); const s = (n === 'Ana' ? -1 : 1) * (S ? -1 : 1), a = px + s * (S ? 20 : 40), txt = has ? (m.fresh ? 'sees 20' : 'sees 100') : t >= m.start ? 'asks' : n === 'Ben' ? (S ? 'later' : 'asks later') : 'asks'; p.word('pn' + n, a, py - ph * .55, n, { size: S ? 15 : 18, weight: 700, align: s < 0 ? 'right' : 'left', color: PAPER }); p.word('ps' + n, a, py - ph * .55 + (S ? 18 : 25), txt, { size: S ? 15 : 20, weight: 700, align: s < 0 ? 'right' : 'left', color: has ? (m.fresh ? YELLOW : blend(CORAL, [255, 255, 255], .15)) : SUB }); }
    }
    return scene;
  },
};
