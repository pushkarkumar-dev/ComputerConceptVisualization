/* Deadlock: transfers between accounts, and every transfer has to lock two of them. Accounts and threads stand on a ring, with an arrow from
   a lock to the thread that has it, and from a thread to the lock it waits for. When the arrows close, nobody moves any more.
   The rules are in run/sims/locks.js, and the circle is found there, by following the arrows. */
import { createStory, proves, small, code, badge, padlock } from '../kit.js';
import { clamp, lerp, ease, css, blend, dice, count, PAPER, SUB, YELLOW, BLUE, CORAL, GREY } from '../pen.js';
import { Locks, Bank, PAYER, smaller, ways, runs, lost, luck } from '../sims/locks.js';

const NAMES = ['Anna', 'Ben', 'Cleo', 'Dan', 'Eva', 'Finn', 'Gina', 'Hugo'], NUMBER = [17, 42, 58, 63, 71, 84, 90, 96], number = (a) => NUMBER[a], TINT = [[26, 112, 104], [104, 82, 168], [40, 92, 150], [150, 96, 44], [128, 62, 106], [58, 108, 62], [104, 96, 40], [70, 86, 112]];
const TWO = [[0, 1], [1, 0]], FIVE = [0, 1, 2, 3, 4].map((i) => [i, (i + 1) % 5]), FOUR = [0, 1, 2, 3].map((i) => [i, (i + 1) % 4]), CASH = [500, 200, 300, 400, 250, 350, 150, 450];
const fresh = (jobs, o = {}, more = {}) => ({ k: new Locks(jobs, { locks: jobs.length, ...o }), cash: [...CASH], shook: {}, rule: o.back ? 'back' : o.first ? 'small' : 'payer', gap: 0, tries: 0, ...more });
const held = (k) => k.owner.filter((o) => o !== null).length, all = (x) => x.k.done === x.k.t.length;

/* a thread runs its next line. A light flies to the lock, and the lock decides */
function turn(x, i, secs = .55) {
  const k = x.k, t = k.t[i], l = k.next(i); if (t.state !== 'run' || x.air.some((f) => f.from === 't' + i || f.who === i)) return;
  if (l !== null) x.send('t' + i, 'a' + l, '', { secs, then: (x) => line(x, i, l) });
  else if (t.pc === 2) x.send('a' + t.from, 'a' + t.to, '100', { secs: secs * 1.5, who: i, tint: YELLOW, then: (x) => { x.cash[t.from] -= 100; x.cash[t.to] += 100; line(x, i); } });
  else line(x, i);
}
function line(x, i, l) { const had = !!x.k.ring, what = x.k.turn ? x.k.turn(i) : x.k.step(i); if (what === 'waits' || what === 'gave') x.shook[l] = x.now; if (!had && x.k.ring) { x.ring('no'); x.closed = x.t; } else if (what === 'took') x.ring('step', .25 + .5 * i / x.k.t.length, 'plain'); else if (what === 'moved') x.ring('hit'); else if (what === 'gave') x.ring('step', .05, 'soft'); return what; }
/* whoever can run does, one line every .3 seconds */
const flow = (x, dt) => { if (x.air.length || (x.gap -= dt) > 0) return; const [i] = x.k.able; if (i !== undefined) { x.gap = .22; turn(x, i, .4); } };
const at = (list, gap = .85, from = .25, secs) => list.map((i, n) => [from + n * gap, (x) => turn(x, i, secs)]);
/* both run at the same moment, again and again: with pauses, each one waits a random time after it gave its lock back */
function step2(x, dt) {
  if ((x.gap -= dt) > 0 || x.over) return; x.gap = x.beat = Math.max(.1, (x.beat || .72) * .9); const k = x.k; x.pause ||= [0, 0]; const go = [0, 1].filter((i) => { if (x.pause[i] > 0) { x.pause[i]--; return false; } return k.t[i].state === 'run'; });
  if (!x.dice && k.t.every((t) => t.pc === 1)) { for (const i of go) { x.shook[k.t[i].plan[1]] = x.now; k.t[i].tries++; k.free(k.t[i]); k.t[i].pc = 0; } x.tries++; x.ring('step', .1, 'soft'); return; }       // the same moment: both ask before either has given back
  if (x.dice && !x.first && k.t.every((t) => t.pc === 1)) { const r = dice(x.dice); for (const i of go) { x.shook[k.t[i].plan[1]] = x.now; k.free(k.t[i]); k.t[i].pc = 0; x.pause[i] = 1 + Math.floor(r() * 6); } x.first = [...x.pause]; x.tries++; x.ring('step', .1, 'soft'); return; }
  for (const i of go) line(x, i, k.next(i));
}

/* what the questions ask. The program tries it */
const from = (turns, jobs = TWO) => new Locks(jobs, { locks: jobs.length }).run(turns);
const sentence = [0, 1, 0, 1], doomed = [1, 2, 3, 4].find((n) => lost(from(sentence.slice(0, n)))), odds = ways(new Locks(TWO)), good = ways(new Locks(TWO, { first: smaller(number) }));
const enough = () => { const k = from([0, 1, 2, 3, 4, 0, 1, 2, 3, 4], FIVE); let n = 0; while (k.stuck) { k.end(k.ring[0]); n++; while (k.able.length) k.step(k.able[0]); } return n; };
/* in step for a thousand rounds: does anybody ever get both locks? */
const dance = () => { const x = { ...fresh(TWO, { back: true }), ring() {}, now: 0, air: [] }; for (let n = 0; n < 2000; n++) { x.gap = 0; step2(x, 0); } return x.k.done; };
const four = (x) => x.k.four, open = (k) => { const w = ways(k); return [w.all - w.stuck, w.all]; };

const CHAPTERS = [
  { name: 'The circle closes', hook: 'Two transfers at the same moment, and two accounts. What can go wrong?', start: () => fresh(TWO, {}, { ends: 1 }), steps: [
    { t: 'Two transfers', s: 'Anna pays Ben, and Ben pays Anna, at the same moment. Each transfer has to lock both accounts.', do: [[.2, (x) => x.ring('add')]], secs: 2.2, is: (x) => x.k.able.length === 2 && !held(x.k) },
    { t: 'Who pays comes first', s: 'Thread 1 locks Anna, because she pays. Now nobody else can touch her account.', do: at([0]), is: (x) => x.k.owner[0] === 0 },
    { t: 'Thread 2 does the same', s: 'Thread 2 locks Ben, because he pays. Nobody has had to wait so far.', do: at([1]), is: (x) => x.k.owner[1] === 1 && !x.k.waiting.length },
    { t: 'Thread 1 waits', s: 'Thread 1 needs Ben as well. Thread 2 has that lock, so thread 1 waits, and it keeps Anna.', do: at([0]), is: (x) => x.k.t[0].state === 'wait' && x.k.owner[0] === 0 && !x.k.ring },
    { t: 'The circle closes', key: 1, bad: 1, s: 'Thread 2 needs Anna. Now each one waits for the other. Nobody will ever move again: a **deadlock**.', do: at([1]), secs: 3.4, is: (x) => x.k.stuck && x.k.ring.length === 2 && four(x).every(Boolean) },
    { t: 'Too late since here', key: 1, s: 'When thread 2 took its first lock. From there on, both orders of turns end in the circle.', secs: 6.6,
      do: [[.3, (x) => { x.k = from([0, 1]); x.note = 'Both have one lock'; }], [1.5, (x) => { x.note = 'If thread 2 is next'; turn(x, 1, .4); }], [2.3, (x) => turn(x, 0, .4)], [4, (x) => { x.k = from([0, 1]); x.note = 'If thread 1 is next'; }], [4.7, (x) => turn(x, 0, .4)], [5.4, (x) => turn(x, 1, .4)]], is: (x) => x.k.stuck && doomed === 2,
      ask: { q: 'From which moment on could nothing save them any more?', options: [{ t: 'When thread 2 asked for Anna', no: 'By then it was decided.' }, { t: 'When thread 1 began to wait', no: 'Thread 2 had its first lock before that.' }, { t: 'When thread 2 took its first lock' }], right: () => 4 - doomed } },
  ] },
  { name: 'One order for all', hook: 'A deadlock needs four things at the same time. Which one can you take away?', start: () => fresh(TWO, {}, { k: from(sentence), ends: 1 }), steps: [
    { t: 'Four things at once', s: 'All four are true here. Take away **one** of them, no matter which, and there is no deadlock.', do: [0, 1, 2, 3].map((n) => [.4 + n * .55, (x) => { x.lamp = n; x.ring('step', n / 4, 'bright'); }]), secs: 3.2, is: (x) => four(x).every(Boolean) },
    { t: 'A new rule', s: 'Accounts have numbers. From now on, everybody locks the **smaller number** first, no matter who pays.', do: [[.2, (x) => { Object.assign(x, fresh(TWO, { first: smaller(number) }), { ends: 1, lamp: undefined, fresh: x.t }); x.ring('add'); }], [1.9, (x) => turn(x, 0)]], secs: 3, is: (x) => x.k.owner[0] === 0 && x.k.t[1].plan[0] === 0 },
    { t: 'Empty hands', key: 1, s: 'It waits for Anna, and it holds nothing. Nobody needs anything from thread 2, so thread 1 can go on.', do: at([1]), secs: 2, is: (x) => x.k.t[1].state === 'wait' && !x.k.t[1].holds.length && !lost(x.k),
      ask: { q: 'Ben pays Anna again, at the same moment. What does thread 2 do now?', options: [{ t: 'It locks Ben, as before', no: '42 is the larger number, so Ben comes second.' }, { t: 'It waits, with empty hands' }, { t: 'It takes Anna from thread 1', no: 'Nobody can take a lock away.' }], right: () => { const k = new Locks(TWO, { first: smaller(number) }).run([0, 1]), t = k.t[1]; return t.state === 'wait' ? (t.holds.length ? 0 : 1) : 0; } } },
    { t: 'Both get through', s: 'Thread 1 gets both, pays and unlocks. Then it is thread 2’s turn. The circle cannot close.', live: flow, until: all, is: (x) => all(x) && x.cash[0] === 500 && x.cash[1] === 200 },
    { t: 'Every order of turns', key: 1, s: `${odds.stuck} of ${odds.all}. The program has tried them all. With the new rule there are ${good.all} orders, and ${good.stuck || 'none'} of them ${good.stuck > 1 ? 'get' : 'gets'} stuck.`, do: [[.1, (x) => { x.strips = x.t; }], ...Array.from({ length: 8 }, (_, n) => [.5 + n * .3, (x) => x.ring(n === 4 ? 'no' : 'step', n / 8, 'soft')])], secs: 4, is: () => odds.stuck === 4 && odds.all === 10 && good.stuck === 0 && good.all === 8,
      ask: { q: 'Two threads can take their turns in 10 different orders. With the old rule, how many get stuck?', options: [{ t: '1 of 10', no: 'It is not that rare.' }, { t: '4 of 10' }, { t: 'All 10', no: 'One after the other, both get through.' }], right: () => [1, 4, 10].indexOf(odds.stuck) } },
  ] },
  { name: 'Ask, and give back', hook: 'Sometimes nobody knows the second lock in advance. What then?', start: () => fresh(TWO, { back: true }, { k: new Locks(TWO, { back: true }).run([0, 1]) }), steps: [
    { t: 'Never wait with a lock', s: 'Another way out: only **ask** for the second lock. If it is taken, give the first one back and begin again.', do: at([0], .85, .5), secs: 2.4, is: (x) => !x.k.t[0].holds.length && x.k.t[0].tries === 1 },
    { t: 'One steps back', s: 'Thread 1 has stepped back, so thread 2 gets both. After that, thread 1 gets through as well.', live: (x, dt) => { if (x.air.length || (x.gap -= dt) > 0) return; const i = x.k.t[1].state === 'run' ? 1 : 0; if (x.k.t[i].state === 'run') { x.gap = .22; turn(x, i, .4); } }, until: all, is: all },
    { t: 'In step', key: 1, bad: 1, s: 'They do it for ever. Both are busy, and nothing gets done. This is called a **livelock**.', do: [[0, (x) => { Object.assign(x, fresh(TWO, { back: true }), { gap: .5, beat: .72, tries: 0 }); }]], live: step2, until: (x) => x.tries >= 14, is: (x) => x.tries >= 14 && !x.k.done && !dance(),
      ask: { q: 'Now both ask, fail, give back and begin again at the same moment, every time. What happens?', options: [{ t: 'One of them wins in the end', no: 'They run in step, so nobody is ever ahead.' }, { t: 'They do it for ever' }], right: () => +!dance() } },
    { t: 'Roll the dice', key: 1, s: (x) => `Each one now waits a **random** time first: ${x.first ? x.first.map((n) => `${n} ${n === 1 ? 'turn' : 'turns'}`).join(' and ') : 'a few turns'}. One is back earlier, alone, and gets both.`, do: [[0, (x) => { Object.assign(x, { dice: 4, gap: .3, beat: .8, tries: 0 }); x.k = new Locks(TWO, { back: true }).run([0, 1]); }]], live: (x, dt) => { x.beat = .5; step2(x, dt); }, until: all, is: (x) => all(x) && x.first[0] !== x.first[1] },
  ] },
  { name: 'Let one of them go', hook: 'A database cannot tell its users what to lock first. What does it do?', start: () => fresh(FIVE), steps: [
    { t: 'Five in a circle', bad: 1, s: 'Five transfers. Each one holds an account that the next one needs. It is the same trap, only bigger.', do: [...at([0, 1, 2, 3, 4], .16, .2, .4), ...at([0, 1, 2, 3, 4], .22, 1.5, .4)], secs: 4, is: (x) => x.k.stuck && x.k.ring.length === 5 },
    { t: 'Follow the arrows', key: 1, s: 'PostgreSQL waits for a second. Then it follows the arrows, and comes back to where it began: a circle.', do: [[.1, (x) => { x.walk = [0]; x.clock = 0; }]], live: (x, dt) => { x.clock += dt; const n = Math.floor((x.clock - 1.1) / .5); if (n >= 1 && x.walk.length <= Math.min(n, 5)) { const last = x.walk.at(-1), next = x.k.owner[x.k.t[last].wants]; x.walk.push(next); x.ring(next === x.walk[0] ? 'hit' : 'step', x.walk.length / 6, 'bright'); } }, secs: 4.6, is: (x) => x.walk.length === 6 && x.walk[5] === x.walk[0] && x.k.trail(0).ring.length === 5 },
    { t: 'One is enough', key: 1, s: 'One. Its lock goes to the thread that waited for it, and that one can finish.', do: [[.5, (x) => { x.walk = null; x.killed = 0; x.k.end(0); x.ring('off'); }]], secs: 2.6, is: (x) => x.k.t[0].state === 'out' && !x.k.ring && x.k.able.length === 1 && enough() === 1,
      ask: { q: 'Five transfers are stuck. How many does it have to end, so that the others get through?', options: [{ t: 'One' }, { t: 'Two', no: 'The circle is open after the first one.' }, { t: 'All five', no: 'The circle is open after the first one.' }], right: () => [1, 2, 5].indexOf(enough()) } },
    { t: 'One after the other', s: 'Whoever finishes hands both locks on. Four transfers get through, one after the other.', live: flow, until: (x) => x.k.done === 4, is: (x) => x.k.done === 4 },
    { t: 'The one that was ended', s: 'It has changed nothing, and its program gets an error. The program has to **start it again**.', do: [[.7, (x) => { x.k.t[0] = x.k.fresh(0, FIVE[0]); x.killed = null; x.ring('add'); x.gap = .6; }]], live: flow, until: (x) => x.k.done === 5, is: (x) => x.k.done === 5 && x.cash.join() === CASH.join() },
  ] },
];
export const story = proves(CHAPTERS);

/* ---------- mission: the last digit decides ---------- */
const digit = (n) => n % 10, pair = (q) => new Locks(TWO, { first: smaller((a) => digit([q.a, q.b][a])) });

export default {
  id: 'deadlock', rule: 'Everybody holds one lock and waits for the next. When the waiting makes a circle, nobody moves again.', made: 'A simulation, one line of code for each turn. Real threads are far quicker',
  create({ ring, mini }) {
    const st = createStory(CHAPTERS, { ring }); let v = {}, mode = 'story', quest = null, soon = 0, spot = [], seed = 11;
    /* ---------- the bank that never closes ---------- */
    const roll = (x, dt) => {
      const k = x.k, busy = new Set(x.air.map((f) => (f.who !== undefined ? f.who : +f.from.slice(1)))), quick = v.pace > 12; x.gap -= dt * v.pace; let n = 0;
      while (x.gap <= 0 && n++ < 30) { x.gap += 1; const l = k.able.filter((i) => !busy.has(i)); if (!l.length) { x.gap = Math.max(x.gap, 0); break; } const i = k.any(l), t = k.t[i]; if (quick) { if (t.pc === 2) { x.cash[t.from] -= 10; x.cash[t.to] += 10; } line(x, i, k.next(i)); } else { turn(x, i, clamp(1.6 / v.pace, .16, .5)); busy.add(i); } }
      const r = k.ring; x.since = r ? (x.since || 0) + dt : 0; x.still = k.stuck ? (x.still || 0) + dt : 0; if (r && v.rule === 'find' && x.since > 1) { const i = r.at(-1); k.retry(i); x.ended = (x.ended || 0) + 1; x.ring('off'); x.since = 0; }
    };
    const begin = () => { mode = 'free'; soon = v.rule === 'payer' ? luck(v) : 0; st.open({ k: new Bank({ ...v, id: number, seed }), cash: CASH.map((c) => c * 10), shook: {}, rule: v.rule, gap: 0 }, roll); };
    /* the tile: everybody takes one lock, the circle closes, one of them is ended, the others get through, and it begins again */
    const rounds = (x, dt) => {
      const k = x.k; if (k.ring) { if ((x.since += dt) > 2.6) { x.since = 0; x.gap = .35; k.end(k.ring[x.round++ % 4]); } return; } if (x.air.length || (x.gap -= dt) > 0) return; x.gap = .06;
      const run = k.t.filter((t) => t.state === 'run').sort((a, b) => a.pc - b.pc || a.i - b.i)[0]; if (run) { turn(x, run.i, run.pc > 1 ? .42 : .3); return; }
      const out = k.t.find((t) => t.state === 'out'); if (out) k.t[out.i] = k.fresh(out.i, FOUR[out.i]); else { x.k = new Locks(FOUR, { locks: 4 }); x.gap = .5; }
    };
    if (mini) { mode = 'free'; st.open({ k: new Locks(FOUR, { locks: 4 }), cash: [...CASH], shook: {}, rule: 'find', gap: 0, since: 0, round: 0 }, rounds); for (let i = 0; i < 16; i++) st.tick(1 / 20); }
    const stuck = () => { const k = st.x.k, r = k.ring; if (!r) return [0, 0]; const behind = k.waiting.filter((t) => !r.includes(t.i)).length; return [r.length, behind]; };
    const chain = (r) => (r.length > 4 ? `${r.length} threads wait for each other` : `Thread ${r.map((i, n) => `${i + 1}${n ? '' : ' waits'} for ${r[(n + 1) % r.length] + 1}`).join(', ')}`.replace(/, ([^,]*)$/, ' and $1'));

    const scene = {
      chapters: st.chapters, follow(c, i, instant) { mode = 'story'; st.follow(c, i, instant); }, tick: st.tick, get rest() { return st.rest; }, close: 'No circle, no deadlock. One order for all locks is the cheapest way to get there, if everybody keeps to it.',
      facts() {
        const x = st.x, k = x.k; if (mode === 'free') return [['Transfers done', count(k.done)], ['Circles so far', count(k.rings)]]; if (mode === 'quest') return [['Orders of turns', quest.w.all], ['Of these get stuck', quest.w.stuck]];
        if (x.strips !== undefined) return [['Old rule, stuck', `${odds.stuck} of ${odds.all}`], ['New rule, stuck', `${good.stuck} of ${good.all}`]]; if (x.ends) { const [a, b] = open(k); return [['Orders that end well', `${a} of ${b}`], ['Threads that can run', k.able.length]]; }
        return x.rule === 'back' ? [['Tries for nothing', Math.max(x.tries, k.t.reduce((s, t) => s + t.tries, 0))], ['Transfers done', k.done]] : [['Threads that can run', k.able.length], ['Transfers done', k.done]];
      },

      lead: 'A bank that never closes, and chance decides who runs next. Choose a rule, and wait for a circle.',
      knobs: [
        { kind: 'dial', id: 'threads', name: 'Threads', value: 4, min: 2, max: 8, step: 1 }, { kind: 'dial', id: 'accounts', name: 'Accounts', value: 5, min: 2, max: 8, step: 1 }, { kind: 'dial', id: 'pace', name: 'Speed', value: 7, list: [2, 4, 7, 12, 40, 200], show: (n) => `${n} /s` },
        { kind: 'pick', id: 'rule', name: 'The rule', value: 'payer', options: [['payer', 'who pays comes first'], ['small', 'smaller number first'], ['back', 'ask, and give back'], ['find', 'a detector ends one']] },
        { kind: 'do', id: 'end', name: 'End one of them', what: 'it gives its locks back and starts again' }, { kind: 'do', id: 'again', name: 'Begin again', what: 'the threads run in another order' },
      ],
      free(x) { v = { ...x }; begin(); }, set(x, id) { v = { ...x }; if (id !== 'pace') begin(); },
      press(id) {
        const x = st.x, k = x.k; if (id === 'again') { seed += 8; begin(); return undefined; } const go = (i) => { x.air = x.air.filter((f) => f.from !== 't' + i && f.who !== i); k.retry(i); x.ring('off'); }; if (id === 'end') { const r = k.ring || k.waiting.map((t) => t.i); go(r.length ? r.at(-1) : 0); return undefined; }
        const t = k.t[+id.slice(1)], has = t.holds.map((l) => NAMES[l]).join(' and '), r = k.ring?.includes(t.i), who = t.wants === null ? 0 : k.owner[t.wants] + 1;
        return { name: `Thread ${t.i + 1}`, what: `${NAMES[t.from]} pays ${NAMES[t.to]}. ${has ? `It holds ${has}` : 'It holds nothing'}${who ? `, and waits for ${NAMES[t.wants]}, which thread ${who} has.` : ' and can go on.'}${r ? ' It is part of the circle.' : ''}`, acts: [['End it', () => go(t.i)]] };
      },
      tell() {
        const x = st.x, k = x.k, r = k.ring, [n, behind] = stuck(), done = `${count(k.done)} ${k.done === 1 ? 'transfer' : 'transfers'}`, dials = (id, val) => (d) => d.put(id, val);
        if (v.rule === 'find') return r ? { text: `A circle: ${chain(r).replace(/^T/, 't')}. The detector looks after one second, and ends one of them.`, bad: 1 } : { text: k.rings ? `${done}, and ${k.rings} ${k.rings === 1 ? 'circle' : 'circles'}. Each time one transfer had to start again, and the others went on.` : 'Who pays comes first, but a detector watches. Wait for the first circle.', acts: k.rings ? [['What if nobody looks?', dials('rule', 'payer')]] : [] };
        if (r) return { text: `${chain(r)}.${behind ? ` ${behind === 1 ? 'One more waits' : `${behind} more wait`} behind them.` : ''} ${k.stuck ? `The bank stands still, after ${done}.` : 'The others still run, until they need one of these locks.'}`, bad: 1, acts: [['Smaller number first', dials('rule', 'small')], ['End one of them', () => scene.press('end')]] };
        if (v.rule === 'small') return { text: `${done}, and no circle. Threads wait, but the arrows only ever point to larger numbers, so they cannot come back.`, acts: [['Take the rule away', dials('rule', 'payer')]] };
        if (v.rule === 'back') return { text: `${done}, no circle, and ${count(k.tries)} ${k.tries === 1 ? 'try' : 'tries'} for nothing. Chance keeps the threads out of step, so somebody always gets through.`, acts: v.accounts > 2 ? [['Only two accounts', dials('accounts', 2)]] : [] };
        return { text: `${done} so far, and no circle yet. With ${v.threads} threads and ${v.accounts} accounts, one closes after about **${soon < 10 ? Math.max(1, Math.round(soon)) : Math.round(soon / 5) * 5}** on average.`, acts: v.pace < 40 ? [['Faster', dials('pace', 40)]] : [] };
      },
      meters() { const k = st.x.k, [n, b] = stuck(); return [['Can run', k.able.length, !k.able.length], ['Waiting', k.waiting.length], ['In a circle', n, n > 0], ['Locks held', held(k)]]; },
      spots: () => spot,

      mission: {
        name: 'The last digit decides', say: 'One order for all locks, so nothing can happen. Or is it?', tempt: 'Account numbers can be long, so this team only compares the **last digit**. Everybody locks the account with the smaller digit first, whoever pays. One rule for all, so no circle can close.', goal: 'Two people pay each other at the same moment. Find two account numbers with which they get stuck.',
        knobs: [{ kind: 'dial', id: 'a', name: 'Anna’s account', value: 14, min: 11, max: 39, step: 1 }, { kind: 'dial', id: 'b', name: 'Ben’s account', value: 27, min: 11, max: 39, step: 1 }],
        check(q) {
          if (q.a === q.b) return { ok: 'illegal', said: 'Two people cannot have the same account number. Change one of them.' }; const w = ways(pair(q));
          if (w.stuck) return { ok: 'broken', said: `Both numbers end in ${digit(q.a)}, so the rule cannot decide. Each thread starts with its own payer, and ${w.stuck} of ${w.all} orders of turns get stuck.` };
          return { ok: 'same', said: `${digit(q.a)} and ${digit(q.b)}: both threads begin with ${digit(q.a) < digit(q.b) ? 'Anna' : 'Ben'}. The program has tried all ${w.all} orders of turns, and none gets stuck.` };
        },
        watch: (q) => `Account ${q.a} ends in ${digit(q.a)}, account ${q.b} ends in ${digit(q.b)}. The smaller digit comes first.`, hint: 'When does the rule "the smaller one first" have no answer?',
        why: 'A tie is not an order. Compare something that is never equal, like the whole account number. Java programs that sort locks by their hash code have the same problem, and need one extra lock for ties.', breaks: { a: 14, b: 24 },
      },
      stand(q) { mode = 'quest'; quest = { ...q, w: ways(pair(q)) }; st.open({ ...fresh(TWO), k: pair(q), rule: 'digit', quest }, () => {}); },
      trial(q, instant) { mode = 'quest'; quest = { ...q, w: ways(pair(q)) }; st.play({ ...fresh(TWO), k: pair(q), rule: 'digit', quest, last: 1 }, { live: (x, dt) => { if (x.air.length || (x.gap -= dt) > 0) return; const l = x.k.able, i = l.includes(1 - x.last) ? 1 - x.last : l[0]; if (i !== undefined) { x.gap = .3; x.last = i; turn(x, i, .5); } }, secs: 2, until: (x) => all(x) || (x.k.stuck && x.t > (x.closed || 0) + 1.6) }, instant); },
      draw,
    };

    /* ---------- the picture ---------- */
    const eased = new Map(), places = { key: '', at: [] };
    const soft = (p, k, to, speed = 9) => { let o = eased.get(k); if (o === undefined || p.still) o = p.still ? to : 0; o += (to - o) * (1 - Math.exp(-p.dt * speed)); if (Math.abs(to - o) < .004) o = to; eased.set(k, o); return o; };
    const CODE = { payer: ['first = who pays', 'second = who gets'], small: ['first = smaller number', 'second = larger number'], digit: ['first = smaller digit', 'second = the other one'], back: ['first = who pays', 'second = who gets'], find: ['first = who pays', 'second = who gets'] };
    const LAMPS = ['one owner for each lock', 'holds one, waits for one', 'nobody takes it away', 'a circle'], LAMPS2 = ['one owner', 'holds and waits', 'nobody takes it', 'a circle'];

    function draw(p) {
      const x = st.x; if (!x) return; if (x.strips !== undefined && mode === 'story') { eased.clear(); spot = []; strips(p, x); return; }
      const { w, h, slim: S, mini: M } = p, k = x.k, n = k.owner.length, T = k.t.length, bank = mode === 'free', wide = !S && !M, s = small(p), panelW = bank && wide ? 268 : 0;
      const box = [panelW + (wide ? 26 : 4), w - (wide ? 14 : 4)], tight = bank && n + T > 11, r = M ? 8.5 : S ? (n > 2 || bank ? 13 : 16) : bank ? 22 : n > 2 ? 23 : 28, pairs = n === 2 && !bank, cw = M ? 26 : S ? (bank ? 62 : pairs ? 92 : 62) : bank ? 92 : pairs ? 140 : 104, ch = M ? 17 : S ? (bank ? 25 : pairs ? 43 : 27) : bank ? 38 : pairs ? 66 : 46;
      const cx = (box[0] + box[1]) / 2, cy = h / 2 + (M ? 1 : n === 2 && !bank ? (S ? -1 : -2) : wide ? 4 : 2), rx = Math.min((box[1] - box[0] - cw) / 2 - (M ? 6 : S ? 3 : 6), wide ? (bank ? 262 : 372) : M ? 92 : 999), ry = h / 2 - (M ? 15 : S ? (n === 2 && !bank ? 38 : 21) : n === 2 && !bank ? 74 : bank ? 40 : 56);
      const turnOf = (a) => (n === 2 ? 180 + 180 * a : -90 + 360 * a / n) * Math.PI / 180, on = (g, q = 1) => [cx + rx * q * Math.cos(g), cy + ry * q * Math.sin(g)], half = Math.PI / n;

      /* where everybody stands: a transfer to the next account on the ring between the two, any other one inside */
      const key = `${n},${T},${w | 0},${h | 0},${k.t.map((t) => `${t.from}${t.to}`)}`;
      if (places.key !== key) {
        const acc = Array.from({ length: n }, (_, a) => on(turnOf(a))), pos = k.t.map((t, i) => { const d = (t.to - t.from + n) % n; if (d === 1) return on(turnOf(t.from) + half); if (d === n - 1) return on(turnOf(t.from) - half, .56); const a = acc[t.from], b = acc[t.to], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(a[0] + b[0]) / 2 + (b[1] - a[1]) / l * r * 1.6 + i * .7, (a[1] + b[1]) / 2 - (b[0] - a[0]) / l * r * 1.6 + i * .4]; });
        const story = !bank; if (!story) for (let z = 0; z < 60; z++) { for (let i = 0; i < T; i++) { for (let j = 0; j < i; j++) { const dx = pos[i][0] - pos[j][0] + (i - j) * .01, dy = pos[i][1] - pos[j][1], l = Math.hypot(dx, dy) || 1, need = r * 2 + (M ? 5 : S ? 10 : 16); if (l < need) { const q = (need - l) / l / 2; pos[i][0] += dx * q; pos[i][1] += dy * q; pos[j][0] -= dx * q; pos[j][1] -= dy * q; } } for (const a of acc) { const dx = pos[i][0] - a[0], dy = pos[i][1] - a[1], ex = cw / 2 + r + (M ? 3 : S ? 5 : 14), ey = ch / 2 + r + (M ? 3 : S ? 4 : 12), q = Math.hypot(dx / ex, dy / ey) || .1; if (q < 1) { pos[i][0] += dx * (1 / q - 1) * .5; pos[i][1] += dy * (1 / q - 1) * .5; } } pos[i][0] = clamp(pos[i][0], box[0] + r + 2, box[1] - r - 2); pos[i][1] = clamp(pos[i][1], r + 4, h - r - (M ? 4 : 6)); } }
        Object.assign(places, { key, at: pos, acc });
      }
      const acc = places.acc, thr = places.at; acc.forEach(([X, Y], a) => p.disc('pa' + a, X, Y, 1, '', { a: 0 })); thr.forEach(([X, Y], i) => p.disc('pt' + i, X, Y, 1, '', { a: 0, stiff: bank ? 120 : 210 }));
      const live = (key, d) => { const c = p.at(key); return c ? [c.x, c.y] : d; }, A = (a) => live('pa' + a, acc[a]), B = (i) => live('pt' + i, thr[i]);

      /* arrows are bent like the ring, and they end where the thing they point at begins */
      const curve = (a, b) => { const u = [(a[0] - cx) / rx, (a[1] - cy) / ry], q = [(b[0] - cx) / rx, (b[1] - cy) / ry], lu = Math.hypot(...u), lq = Math.hypot(...q); let c = 0; if (lu > .05 && lq > .05) { const ca = Math.sqrt((1 + clamp((u[0] * q[0] + u[1] * q[1]) / (lu * lq), -1, 1)) / 2); if (ca > .3) c = 2 * (1 / ca - 1) * clamp(lu * lq) ** 3; } const m = [(u[0] + q[0]) / 2 * (1 + c), (u[1] + q[1]) / 2 * (1 + c)]; return (t) => { const z = 1 - t; return [cx + rx * (z * z * u[0] + 2 * z * t * m[0] + t * t * q[0]), cy + ry * (z * z * u[1] + 2 * z * t * m[1] + t * t * q[1])]; }; };
      const cell = ([X, Y], pad) => ([u, q]) => Math.abs(u - X) < cw / 2 + pad && Math.abs(q - Y) < ch / 2 + pad, disc = ([X, Y], pad) => ([u, q]) => Math.hypot(u - X, q - Y) < r + pad;
      const cut = (f, a, b) => { let i = 0, j = 40; while (i < 20 && a(f(i / 40))) i++; while (j > 20 && b(f(j / 40))) j--; return (t) => f(lerp(i / 40, j / 40, t)); };
      const pad = M ? 2 : S ? 4 : 7, take = (l, i) => cut(curve(A(l), B(i)), cell(A(l), pad), disc(B(i), pad)), want = (i, l) => cut(curve(B(i), A(l)), disc(B(i), pad), cell(A(l), pad));
      const stroke = (g, f, { c, width, dash, head = 0, a = 1, to = 1, off = 0 }) => { if (a < .02) return; const N = 22, end = f(to), pre = f(Math.max(0, to - .09)), l = Math.hypot(end[0] - pre[0], end[1] - pre[1]) || 1, hd = head * (M ? 5 : S ? 8 : 13), draw = () => { g.beginPath(); for (let q = 0; q <= N; q++) { const [X, Y] = f(to * q / N); if (hd && Math.hypot(X - end[0], Y - end[1]) < hd * .75 && q) break; if (q) g.lineTo(X, Y); else g.moveTo(X, Y); } g.stroke(); }; g.globalAlpha = a; g.setLineDash([]); g.strokeStyle = 'rgba(6,11,17,.75)'; g.lineWidth = width + (M ? 2 : 4); draw(); g.strokeStyle = css(c); g.lineWidth = width; if (dash) { g.setLineDash(dash); g.lineDashOffset = -off; } draw(); g.setLineDash([]); if (hd) { const ux = (end[0] - pre[0]) / l, uy = (end[1] - pre[1]) / l; g.fillStyle = css(c); g.beginPath(); g.moveTo(end[0], end[1]); g.lineTo(end[0] - ux * hd - uy * hd * .55, end[1] - uy * hd + ux * hd * .55); g.lineTo(end[0] - ux * hd + uy * hd * .55, end[1] - uy * hd - ux * hd * .55); g.fill(); } };

      const R = k.ring || [], closed = soft(p, 'ring', R.length ? 1 : 0, 8), inRing = (i) => R.includes(i), wall = !bank && k.stuck, wide2 = M ? 2.2 : S ? 3 : 4.6;
      p.raw((g) => {
        g.strokeStyle = 'rgba(125,137,148,.16)'; g.lineWidth = M ? 1 : 1.6; g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, 7); g.stroke();
        for (const t of k.t) for (const l of [t.from, t.to]) { const has = k.owner[l] === t.i, wt = t.wants === l, id = `${l},${t.i}`, red = closed * (inRing(t.i) ? 1 : 0), H = soft(p, 'h' + id, has ? 1 : 0, 10), W = soft(p, 'w' + id, wt ? 1 : 0, 10), P = soft(p, 'p' + id, !has && !wt && t.state !== 'done' && t.state !== 'out' ? 1 : 0, 8);
          if (P > .02) stroke(g, take(l, t.i), { c: [140, 156, 172], width: M ? 1 : 1.6, dash: M ? [2, 4] : [2, 7], a: P * (M ? .5 : .62) });
          if (H > .02) { const e = has ? ease(H) : 1; stroke(g, take(l, t.i), { c: blend(YELLOW, CORAL, red), width: wide2, head: 1, a: has ? 1 : H, to: Math.max(.12, e) }); }
          if (W > .02) stroke(g, want(t.i, l), { c: blend([172, 190, 208], CORAL, red), width: wide2 * .72, dash: M ? [3, 3] : S ? [6, 5] : [10, 8], head: 1, a: W, off: p.t * (M ? 9 : 22) }); }
      });
      /* a light runs round the circle for ever, and it is the only thing that still moves */
      if (closed > .05 && R.length) { const parts = R.flatMap((i, q) => { const nx = R[(q + 1) % R.length], l = k.t[i].wants; return [curve(B(i), A(l)), curve(A(l), B(nx))]; }), m = parts.length, loop = (u) => { const q = ((u * 2) % 1) * m, e = Math.min(m - 1, Math.floor(q)); return parts[e](q - e); }, lap = 1.1 + m * .28; for (const z of R.length > 3 && !M ? [0, .5] : [0]) p.comet(loop, .5 + ((p.t / lap + z) % 1) / 2, CORAL, { r: M ? 9 : S ? 13 : 24, tail: .11, a: closed }); }

      /* the detector walks along the arrows */
      if (x.walk && x.walk.length) { x.walk.forEach((i, q) => { if (!q) return; const a = x.walk[q - 1], l = k.t[a].wants; for (const f of [curve(B(a), A(l)), curve(A(l), B(i))]) p.raw((g) => { g.strokeStyle = css(YELLOW, .5); g.lineWidth = S ? 9 : 15; g.beginPath(); for (let z = 0; z <= 16; z++) { const [X, Y] = f(z / 16); if (z) g.lineTo(X, Y); else g.moveTo(X, Y); } g.stroke(); }); }); }

      /* the accounts and their locks */
      acc.forEach((_, a) => {
        const [X, Y] = A(a), o = k.owner[a], shut = o !== null, hot = o !== null && inRing(o), sh = clamp(1 - (x.now - (x.shook[a] ?? -9)) * 2.2), dx = Math.sin(sh * 26) * sh * (M ? 2 : 5);
        p.cell('acc' + a, acc[a][0] - cw / 2 + dx, acc[a][1] - ch / 2, cw, ch, '', { on: shut ? 1 : 0, bad: hot ? closed : 0, r: M ? 4 : 8, thick: M ? 2 : S ? 3 : 5, stiff: 900 }); const lx = M ? X + dx : X - cw / 2 + (S ? 14 : bank ? 19 : 23) + dx;
        padlock(p, lx, Y - (M ? 1 : S ? 2 : 3), soft(p, 'k' + a, shut ? 1 : 0, 16), { z: M ? .62 : S ? .82 : bank ? 1.05 : pairs ? 1.45 : 1.3, color: hot ? CORAL : YELLOW }); if (M) return;
        const no = x.quest && [x.quest.a, x.quest.b][a], tx = X + (S ? 10 : bank ? 13 : pairs ? 17 : 16) + dx; p.word('name' + a, tx, Y + (pairs ? (S ? -3 : -5) : S ? 5 : bank ? 5.5 : 6.5), x.quest ? `${NAMES[a]} ${no}` : NAMES[a], { size: S ? 14 : bank ? 16 : 18, weight: 700, align: 'center', color: PAPER, max: cw - (S ? 26 : 40) });
        if (pairs) { const mark = x.quest || (x.rule === 'small' && x.k.done < 1); p.word('sub' + a, tx, Y + (S ? 14 : 18), x.quest ? `ends in ${digit(no)}` : mark ? `${S ? 'No.' : 'number'} ${NUMBER[a]}` : `has ${x.cash[a]}`, { size: s, align: 'center', color: mark ? YELLOW : SUB, weight: mark ? 650 : 500, max: cw - (S ? 26 : 40) }); }
        else if (wide && (x.rule === 'small')) p.word('num' + a, X, Y + ch / 2 + 20, `${NUMBER[a]}`, { size: 15, align: 'center', color: YELLOW, weight: 650 });
      });

      /* the threads. One that can run has a wheel that turns */
      k.t.forEach((t, i) => {
        const [X, Y] = B(i), rot = inRing(i), over = t.state === 'done', out = t.state === 'out', can = t.state === 'run', name = `${i + 1}`; p.disc('thr' + i, thr[i][0], thr[i][1], r, M ? '' : name, { tint: TINT[i], bad: rot ? closed * .92 : out ? .8 : 0, dim: over || out ? .75 : 0, size: r * .86, weight: 800, thick: M ? 2 : S ? 3 : 5, stiff: bank ? 120 : 210 }); const go = soft(p, 'go' + i, can ? 1 : 0, 6);
        if (go > .03) p.raw((g) => { g.globalAlpha = go * .85; g.strokeStyle = css(blend(TINT[i], [255, 255, 255], .55)); g.lineWidth = M ? 1.4 : S ? 2 : 2.8; g.lineCap = 'round'; const q = p.t * 1.9 + i; for (let z = 0; z < 3; z++) { g.beginPath(); g.arc(X, Y, r + (M ? 3 : S ? 4.5 : 7), q + z * 2.094, q + z * 2.094 + 1.15); g.stroke(); } });
        if (!bank && !M) { const say = out ? 'ended' : over ? 'done' : ''; if (n === 2) { const up = thr[i][1] < cy, who = `${NAMES[t.from]} pays ${NAMES[t.to]}`; p.word('job' + i, thr[i][0], thr[i][1] + (up ? -r - (S ? 9 : 15) : r + (S ? 20 : 29)), say ? `${who}: ${say}` : who, { size: S ? 14 : 16, weight: 650, align: 'center', color: PAPER }); } else if (say) badge(p, say, X, Y + (thr[i][1] < 60 ? r + 14 : -r - 12), { back: out ? CORAL : [66, 84, 102] }); }
      });

      /* what is on its way: a request to a lock, or money */
      for (const f of x.air) { const u = ease(f.u); if (f.who !== undefined) { const t = k.t[f.who], a = curve(A(t.from), B(f.who)), b = curve(B(f.who), A(t.to)), q = (z) => (z < .5 ? a(z * 2) : b(z * 2 - 1)); p.comet(q, u, YELLOW, { r: M ? 7 : S ? 10 : 15, tail: .25 }); if (!M && !bank) { const [X, Y] = q(u); badge(p, '100', X, Y - (S ? 0 : 0), { back: YELLOW }); } } else { const i = +f.from.slice(1), l = +f.to.slice(1); p.comet(curve(B(i), A(l)), u, BLUE, { r: M ? 7 : S ? 10 : 15, tail: .3 }); } }

      if (M) return; spot = bank ? thr.map(([X, Y], i) => ({ id: 't' + i, label: `Thread ${i + 1}`, x: clamp(X - r - 3, 0, w - r * 2 - 6), y: clamp(Y - r - 3, 0, h - r * 2 - 6), w: r * 2 + 6, h: r * 2 + 6, round: 1 })) : [];
      if (bank) { if (wide) lines(p, x, 14, h / 2 - 134, panelW, 268 + (x.rule === 'back' ? 18 : 0), true); return; }
      middle(p, x, { cx, cy, rx, ry, S, s, n });
    }

    /* the code, with every thread at the line it runs next */
    function lines(p, x, X, Y, W, H, plate) {
      const k = x.k, back = x.rule === 'back', L = [...CODE[x.rule], 'lock(first)', ...(back ? ['if taken(second):', '  unlock, begin again'] : ['lock(second)']), 'move the money', 'unlock both'], where = (t) => (t.state === 'done' || t.state === 'out' ? -1 : t.pc < 2 ? 2 + t.pc : t.pc + 2 + (back ? 1 : 0)), size = 16, pitch = plate ? 33 : 29, y0 = Y + (plate ? 58 : 26); if (plate) { p.plate('code', X, Y, W, H, { see: .7 }); } p.word('codet', X + (plate ? 16 : 0), Y + (plate ? 28 : 0), 'Every transfer', { size: 15, weight: 650, color: PAPER });
      const hot = x.fresh !== undefined ? clamp(1.6 - (x.t - x.fresh) * .5) : 0;
      L.forEach((t, i) => { const y = y0 + i * pitch, rule = i < 2, here = k.t.filter((q) => where(q) === i), ring2 = here.some((q) => k.ring?.includes(q.i)); if (here.length) p.bar('cl' + i, X + (plate ? 8 : -8), y - 18, W - (plate ? 16 : -4), 26, { color: ring2 ? [84, 38, 32] : [38, 52, 68], r: 5 }); if (rule && hot > .05) p.bar('ch' + i, X + (plate ? 8 : -8), y - 18, W - (plate ? 16 : -4), 26, { color: [74, 62, 22], r: 5, a: hot }); p.word('c' + i, X + (plate ? 16 : 0), y, t, { size, font: 'mono', weight: rule && (x.rule === 'small' || x.rule === 'digit') ? 700 : 500, color: rule && (x.rule === 'small' || x.rule === 'digit') ? YELLOW : [205, 213, 221] });
        const room = W - (plate ? 34 : 6) - p.text(t, size, 500, 'mono') - 12, gap = Math.min(24, room / Math.max(1, here.length)); here.forEach((q, j) => p.disc('cw' + q.i, X + W - (plate ? 22 : 8) - j * gap, y - 5, 11, `${q.i + 1}`, { tint: TINT[q.i], bad: k.ring?.includes(q.i) ? .9 : 0, size: 13, weight: 800, thick: 2, stiff: 260 })); });
    }

    /* inside the ring: the code, and the four things a deadlock needs. A phone has room for the four */
    function middle(p, x, { cx, cy, ry, S, s, n }) {
      const k = x.k; if (x.walk) { list(p, x, cx, cy, S, s); return; } if (x.note) { p.word('note', cx, cy + 6, x.note, { size: S ? 16 : 22, weight: 700, align: 'center', color: PAPER }); return; }
      if (x.rule === 'back' && x.tries > 1 && !x.dice) { p.num('tries', cx, cy + (S ? 6 : 12), x.tries * 2, { size: S ? 34 : 60, weight: 800, align: 'center', color: k.done ? PAPER : CORAL }); p.word('triesw', cx, cy + (S ? 26 : 42), S ? 'tries, no transfer' : 'tries, and not one transfer', { size: S ? 14 : 17, align: 'center', color: PAPER }); return; }
      const f = k.four, full = f.every(Boolean), lw = S ? 126 : 212, X = S ? cx - lw / 2 : n > 2 ? cx - lw / 2 : cx + 38, step = S ? 21 : 34, Y = cy - step * 1.5 + (S ? 5 : 8);
      if (x.quest && S) { const w = x.quest.w; p.word('qs', cx, cy + 5, w.stuck ? 'a tie: no order' : `first ${digit(x.quest.a) < digit(x.quest.b) ? x.quest.a : x.quest.b}`, { size: 16, weight: 700, align: 'center', color: PAPER }); return; }
      if (!S) p.word('needs', X, Y - step * 1.05, 'A deadlock needs all four', { size: 15, weight: 650, color: PAPER });
      f.forEach((on, i) => { const y = Y + i * step, c = full ? CORAL : YELLOW, z = S ? 5 : 7.5, me = x.lamp === i; p.disc('lamp' + i, X + z, y - s * .34, z + (me ? 2 : 0), '', { tint: on ? c : [34, 47, 62], thick: 0, warm: me && !full ? 1 : 0 }); if (on) p.light(X + z, y - s * .34, z * 3.1, c, .5); p.word('lw' + i, X + z * 2 + (S ? 7 : 11), y, (S ? LAMPS2 : LAMPS)[i], { size: S ? 14 : 16, color: on ? PAPER : [150, 162, 174], weight: on ? 650 : 500 }); });
      if (!S && n === 2) lines(p, x, cx - 246, cy - 84, 246, 0, false);
    }
    /* what the detector has found so far */
    function list(p, x, cx, cy, S, s) {
      const l = x.walk, done = l.length > 1 && l.at(-1) === l[0], step = S ? 20 : 31, y0 = cy - step * 2.2; if (l.length === 1) { const u = clamp(x.clock); p.word('wait', cx, cy - (S ? 6 : 10), u < 1 ? 'one second' : 'look', { size: S ? 16 : 20, weight: 700, align: 'center', color: PAPER }); p.bar('waitb', cx - (S ? 50 : 80), cy + 8, S ? 100 : 160, S ? 6 : 9, { color: [30, 44, 60], r: 5 }); p.bar('waitf', cx - (S ? 50 : 80), cy + 8, Math.max(4, (S ? 100 : 160) * u), S ? 6 : 9, { color: YELLOW, r: 5, stiff: 2000 }); return; }
      l.slice(1).forEach((i, q) => { const back = i === l[0]; p.word('wl' + q, cx, y0 + q * step, `${l[q] + 1} waits for ${i + 1}`, { size: S ? 14 : 18, weight: back ? 700 : 500, align: 'center', color: back ? YELLOW : PAPER }); }); if (done) p.word('wd', cx, y0 + 5 * step + (S ? 3 : 6), 'back at 1', { size: S ? 15 : 20, weight: 750, align: 'center', color: CORAL });
    }

    /* every order in which two threads can take their turns: a column for each one */
    const SETS = [['Who pays first', runs(new Locks(TWO))], ['Smaller number first', runs(new Locks(TWO, { first: smaller(number) }))]];
    function strips(p, x) {
      const { w, h, slim: S } = p, gap = S ? 6 : 14, m = S ? 3 : 14, W = (w - m * 2 - gap) / 2, now = (x.t - x.strips - .35) / .3, s = small(p);
      SETS.forEach(([name, l], z) => {
        const X = m + z * (W + gap), top = S ? 46 : 74, pw = (W - (S ? 10 : 28)) / l.length, ph = (h - m - top - (S ? 10 : 16)) / 8, r = Math.min(pw * .42, ph * .4), bad = l.filter((q) => q.stuck).length; p.plate('set' + z, X, m, W, h - m * 2, { see: .6, bad: z === 0 && now > 4.4 ? .8 : 0 }); p.word('sn' + z, X + (S ? 8 : 16), m + (S ? 18 : 25), name, { size: S ? 14 : 17, weight: 700, color: PAPER, max: W - 14 });
        p.word('ss' + z, X + (S ? 8 : 16), m + (S ? 35 : 47), now > 8 ? `${bad || 'none'} of ${l.length} ${bad === 1 || !bad ? 'gets' : 'get'} stuck` : `${l.length} orders of turns`, { size: s, color: now > 8 && bad ? CORAL : SUB, max: W - 14, weight: 600 });
        l.forEach((q, c) => { const cx = X + (S ? 5 : 14) + pw * (c + .5); q.turns.forEach((i, t) => { if (t < now) p.disc(`o${z}${c}${t}`, cx, top + ph * (t + .5) + m * .5, r, S ? '' : `${i + 1}`, { tint: TINT[i], size: r * 1.05, weight: 750, thick: 2 }); }); if (q.stuck && now > 4.3) { const y = top + ph * 4.5 + m * .5, a = clamp((now - 4.3) * 2); p.raw((g) => { g.globalAlpha = a; g.strokeStyle = css(CORAL); g.lineWidth = S ? 2.6 : 4; g.beginPath(); g.moveTo(cx - r * .6, y - r * .6); g.lineTo(cx + r * .6, y + r * .6); g.moveTo(cx + r * .6, y - r * .6); g.lineTo(cx - r * .6, y + r * .6); g.stroke(); }); } });
      });
    }
    return scene;
  },
};
