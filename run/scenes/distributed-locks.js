/* A lock that opens by itself after a while, two workers and one file. What happens comes from run/sims/lease.js.
   Above: what everybody does, and what each worker believes. Below: the same on a line of time, where belief and truth can be compared. */
import { createStory, proves, played, unit, cable, parcel, padlock, small } from '../kit.js';
import { clamp, ease, css, arc, YELLOW, BLUE, CORAL, GREY, PAPER, SUB, INK } from '../pen.js';
import { Lease } from '../sims/lease.js';

const HIS = [[26, 112, 104], [104, 82, 168]], ICE = [196, 222, 244], MILD = [206, 214, 222], W = (i) => `Worker ${i + 1}`, w1 = (i) => `worker ${i + 1}`, letters = (l) => (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' and ' + l.at(-1)), secs = (n) => `${n} second${n === 1 ? '' : 's'}`;
const FROM = -.5, STILL = { who: 0, at: 2, freeze: 15 };

/* ---------- a world: the simulation, how many of its seconds pass in one of ours, and the part of time that the strip shows ---------- */
const calm = () => ({ cold: [0, 0], mind: [0, 0], wrong: [0, 0] });                 // how deep in the ice, how sure of its lock, and how wrong about it
const world = (o = {}, more = {}) => { const s = new Lease({ from: FROM, ...o }); s.begin(0, 'C'); if (!more.apart) s.begin(1, 'D'); return { sim: s, pace: 2.4, heard: 0, span: [0, 22], ...calm(), ...more }; };
const swap = (x, o, more = {}) => { const y = world(o, more); Object.assign(x, { pace: 2.4, num: 0, ...y }); };
const NOTES = { grant: ['step', .5, 'plain'], wrote: ['step', .85, 'bright'], lost: ['no'], refused: ['hit'], frozen: ['off'], crash: ['off'], expired: ['quiet'], awake: ['add'] };
function flow(x, dt) {
  const s = x.sim; if (x.late !== undefined && s.t >= x.late) { s.begin(1, 'D'); x.late = undefined; } s.run(dt * x.pace); s.workers.forEach((w, i) => { x.cold[i] = clamp(x.cold[i] + (w.frozen > 0 ? 3.2 : -2.6) * dt); x.mind[i] = clamp(x.mind[i] + (w.thinks ? 4 : -5) * dt); if (w.thinks) x.wrong[i] = s.owner === i ? 0 : 1; }); const news = new Set();
  for (; x.heard < s.events.length; x.heard++) news.add(s.events[x.heard].kind); for (const k of ['lost', 'refused', 'frozen', 'crash', 'awake', 'wrote', 'grant', 'expired']) if (news.has(k)) { x.ring(...NOTES[k]); break; }
}
const at = (t) => (x) => x.sim.t >= t - 1e-9, saw = (s, kind, who) => s.events.find((e) => e.kind === kind && (who === undefined || e.who === who)), ended = (o, more, t = 60) => played(world(o, more), { live: (x, dt) => flow(x, dt * 8), until: (x) => x.sim.t >= t }).sim;
const text = (s) => s.file.join(''), BOTH = { lock: false }, FENCE = { fence: 'all' }, turns = (s) => s.workers.every((w) => w.phase === 'done' && !w.thinks) && !s.messages.length;

/* ---------- the story ---------- */
const CHAPTERS = [
  { name: 'One file, two workers', hook: 'Each worker adds one letter to the same file. What can go wrong?', live: flow, start: () => world(BOTH, { apart: 1, late: .3, pace: 1.3, span: [0, 16] }), steps: [
    { t: 'Both read the file', s: 'Worker 1 wants to add a C, worker 2 a D. Both read the whole file first: A and B.', until: at(2.6), is: (x) => x.sim.workers.every((w) => w.copy?.join('') === 'AB') },
    { t: 'Both write it back', key: 1, bad: 1, s: 'A, B and D. Worker 2 had read the file before the C was in it, and its copy wrote the C away.', until: (x) => turns(x.sim), is: (x) => text(x.sim) === 'ABD' && x.sim.lost.join('') === 'C',
      ask: { q: 'Each one adds its letter to its own copy and writes the whole file back. What is in the file at the end?', options: [{ t: 'A, B, C and D', no: 'worker 2 has never seen the C' }, { t: 'A, B and C', no: 'worker 2 writes last' }, { t: 'A, B and D' }], right: () => ['ABCD', 'ABC', 'ABD'].indexOf(text(ended(BOTH, { apart: 1, late: .3 }))) } },
    { t: 'With a lock', s: 'Now a lock lets in one at a time. Worker 2 waits, then it reads A, B and C and adds its D. Nothing is lost.', do: [[.05, (x) => swap(x, {}, { span: [0, 16], pace: 2.6 })]], secs: 1, until: (x) => turns(x.sim), is: (x) => text(x.sim) === 'ABCD' && !x.sim.lost.length },
    { t: 'It opens by itself', s: 'A dead owner must not keep the file shut for ever. So the lock opens by itself, here after 10 seconds.', do: [[.05, (x) => swap(x, { plan: [{ who: 0, at: 2, crash: 1 }] }, { span: [0, 16], pace: 3 })]], secs: 1, until: at(12), is: (x) => saw(x.sim, 'expired').t === 10 && x.sim.owner === 1 && !x.sim.workers[0].up },
  ] },
  { name: 'Not dead, only frozen', hook: 'A process can stand still for seconds. It does not notice that itself.', live: flow, start: () => world({ plan: [STILL] }), steps: [
    { t: 'Worker 1 stands still', s: 'Worker 1 has the lock and has read the file. Then its whole process stands still, for 15 seconds.', until: at(6), is: (x) => Math.round(x.sim.workers[0].frozen) === 11 && x.sim.owner === 0 },
    { t: 'The lock moves on', s: 'After 10 seconds the lock opens, and worker 2 gets it. It reads A and B, adds its D and saves. All is well.', until: at(16), is: (x) => text(x.sim) === 'ABD' && saw(x.sim, 'grant', 1).t === 10 && x.sim.workers[0].frozen > 0 },
    { t: 'It wakes up', key: 1, bad: 1, s: 'It writes its old copy: A, B and C. The D of worker 2 is gone, and nobody sees an error.', until: (x) => x.sim.lost.length && turns(x.sim), is: (x) => text(x.sim) === 'ABC' && x.sim.lost.join('') === 'D' && !x.sim.refused,
      ask: { q: 'Worker 1 wakes up. For itself, no time has passed. What does it do next?', options: [{ t: 'It asks for a new lock', no: 'it believes that it still has the old one' }, { t: 'It saves its work' }, { t: 'It stops, its time is up', no: 'nobody has told it, and it does not know' }], right: () => { const s = ended({ plan: [STILL] }); return s.lost.length ? 1 : s.workers[0].number > 33 ? 0 : 2; } } },
    { t: 'Two owners', s: 'For five seconds both believed that the lock was theirs. A lock can say who is right, but it cannot stop the other one.', do: [[.3, (x) => { x.mark = 1; x.ring('hum'); }]], secs: 2.6, is: (x) => saw(x.sim, 'done', 1).t - saw(x.sim, 'got', 1).t === 5 && saw(x.sim, 'done', 0).t > saw(x.sim, 'done', 1).t },
  ] },
  { name: 'A number for every lock', hook: 'The lock cannot stop a late write. But the storage can.', live: flow, start: () => world({ ...FENCE, plan: [STILL] }, { num: 1, span: [0, 28] }), steps: [
    { t: 'Number 33', s: 'Now every lock comes with a number, always higher than the last. Worker 1 gets 33, and it freezes again.', until: at(6), is: (x) => x.sim.workers[0].number === 33 && x.sim.workers[0].frozen > 0 },
    { t: 'Number 34', s: 'Worker 2 gets 34 and shows it at every read and write. The storage keeps the highest number it has seen.', until: at(16.5), is: (x) => x.sim.seen === 34 && text(x.sim) === 'ABD' },
    { t: 'Too low', key: 1, s: 'It refuses it. It has seen 34, so the lock with 33 must be over. The D is safe.', until: (x) => x.sim.refused, secs: .5, is: (x) => x.sim.refused === 1 && text(x.sim) === 'ABD' && !x.sim.lost.length,
      ask: { q: 'Worker 1 wakes up and sends its old copy, with number 33. What does the storage do?', options: [{ t: 'It saves it, 33 was first', no: 'that is how the D got lost before' }, { t: 'It asks the lock service', no: 'it does not have to: 33 is below 34' }, { t: 'It refuses it' }], right: () => { const s = ended({ ...FENCE, plan: [STILL] }); return s.refused ? 2 : 0; } } },
    { t: 'Once more, with 35', s: 'Worker 1 hears no and begins again. It gets 35, reads A, B and D, and adds its C. Nothing is lost.', until: (x) => turns(x.sim), is: (x) => text(x.sim) === 'ABDC' && x.sim.workers[0].number === 35 && !x.sim.lost.length },
  ] },
  { name: 'How long should it last?', hook: 'Could a much longer limit do the job, without any numbers?', live: flow, start: () => world({ ttl: 60, plan: [STILL] }, { span: [0, 66], pace: 5 }), steps: [
    { t: 'Sixty seconds', s: 'With a limit of 60 seconds, a freeze of 15 does no harm. Worker 1 wakes up, and the lock is still its own.', until: (x) => turns(x.sim), is: (x) => text(x.sim) === 'ABCD' && !x.sim.early },
    { t: 'A dead owner', key: 1, bad: 1, s: () => `After ${secs(58)}. The lock cannot see that its owner is dead. A long limit makes every crash expensive.`, do: [[.05, (x) => swap(x, { ttl: 60, plan: [{ who: 0, at: 2, crash: 1 }] }, { span: [0, 66], pace: 13 })]], secs: 1, until: at(64), is: (x) => saw(x.sim, 'grant', 1).t === 60 && saw(x.sim, 'crash').t === 2,
      ask: { q: 'The limit is 60 seconds, and worker 1 dies at second 2. How long until worker 2 gets the lock?', options: [{ t: 'It gets it at once', no: 'dead or only slow: the lock service cannot tell' }, { t: '10 seconds', no: 'that was the limit before' }, { t: '58 seconds' }], right: () => [0, 10, 58].indexOf(saw(ended({ ttl: 60, plan: [{ who: 0, at: 2, crash: 1 }] }, {}, 70), 'grant', 1).t - 2) } },
    { t: 'Short, and renewed', s: 'A better way: a short limit, and a running worker asks for more time. So 25 seconds of work fit into a limit of 10.', do: [[.05, (x) => swap(x, { renew: true, work: 25 }, { span: [0, 40], pace: 5 })]], secs: 1, until: at(29), is: (x) => saw(x.sim, 'done', 0).t > 25 && !x.sim.early && x.sim.events.filter((e) => e.kind === 'longer' && e.who === 0).length > 5 },
    { t: 'And still the number', s: 'But a frozen worker cannot ask for more time. Where a lost letter would hurt, the storage has to check the number.', do: [[.05, (x) => swap(x, { renew: true, ...FENCE, plan: [STILL] }, { num: 1, span: [0, 28], pace: 4 })]], secs: 1, until: (x) => x.sim.refused && turns(x.sim), is: (x) => x.sim.refused === 1 && !x.sim.lost.length && text(x.sim) === 'ABDC' && x.sim.early === 1 },
  ] },
];
export const story = proves(CHAPTERS);

/* ---------- the past, as blocks on a line of time ---------- */
const past = new WeakMap();
function history(s) {
  const old = past.get(s); if (old?.n === s.events.length) return old; const none = Infinity, lock = [], own = s.workers.map(() => []), ice = s.workers.map(() => []), dead = s.workers.map(() => []), asks = s.workers.map(() => []), file = [{ k: 0, from: -99, to: none, items: s.first }], end = new Map(), shut = (l, t) => { const b = l.at(-1); if (b && b.to === none) b.to = t; };
  s.events.forEach((e, n) => {
    const { t, kind, who } = e; if (kind === 'grant') lock.push({ k: e.number, from: t, to: none, who, number: e.number }); else if (kind === 'expired' || kind === 'free') { end.set(lock.at(-1).number, t); shut(lock, t); }
    else if (kind === 'got') own[who].push({ k: e.number, from: t, to: none, number: e.number }); else if (kind === 'done' || kind === 'stale') shut(own[who], t); else if (kind === 'crash') { shut(own[who], t); shut(ice[who], t); dead[who].push({ k: n, from: t, to: none }); } else if (kind === 'start') shut(dead[who], t);
    else if (kind === 'frozen') { shut(ice[who], t); ice[who].push({ k: n, from: t, to: none }); } else if (kind === 'awake') shut(ice[who], t); else if (kind === 'asks') asks[who].push({ k: n, from: t, to: none }); else if (kind === 'told' || (kind === 'stale' && asks[who].length)) shut(asks[who], t);
    else if (kind === 'wrote') { shut(file, t); file.push({ k: n + 1, from: t, to: none, items: e.items, gone: e.gone.length }); }
  });
  const h = { n: s.events.length, lock, own, ice, dead, asks, file, end }; past.set(s, h); return h;
}

/* ---------- the scene ---------- */
const LABEL = { 'lock?': 'lock?', read: 'read', ok: 'saved', back: 'done', 'mine?': 'still mine?', yes: 'yes', gone: 'no, too late', no: 'no', more: 'more time' };
const alphabet = (i) => String.fromCharCode(65 + (i % 26)) + (i < 26 ? '' : Math.floor(i / 26));
export default {
  id: 'distributed-locks', rule: 'A lock can end without its owner noticing. Only the storage can stop a write that comes too late.', made: 'A simulation. Its seconds pass up to 13 times faster than yours',
  create({ ring, mini }) {
    const st = createStory(CHAPTERS, { ring }); let v = {}, spot = [], note = null, next = 2;
    const need = 5.5;                                                                        // seconds from the moment the lock is given until the file is saved: .5 + 1 + 3 + .5, and .5 until the worker knows
    const roam = (x, dt) => {
      const s = x.sim; flow(x, dt); if (note && (note.left -= dt) < 0) note = null; s.workers.forEach((w, i) => { if (!w.up || w.frozen > 0 || (w.phase !== 'idle' && w.phase !== 'done')) return; if ((x.gap[i] -= dt * x.pace) <= 0) { x.gap[i] = .6 + 1.4 * i; s.begin(i, alphabet(next++)); } }); x.span = [Math.max(0, s.t - 24), Math.max(26, s.t + 2)];
    };
    const begin = () => { note = null; next = 2; const s = new Lease({ from: FROM, ttl: v.ttl ?? 10, fence: v.fence || 0, renew: !!v.renew }); st.open({ sim: s, pace: 2.6, heard: 0, span: [0, 26], ...calm(), gap: [0, .4], num: 1, live: 1 }, roam); };
    if (mini) { let n = 0; const loop = () => { const s = new Lease({ from: FROM, fence: 'all', plan: [{ who: 0, at: 2, freeze: 13 }] }); s.begin(0, 'C'); s.begin(1, 'D'); n++; st.open({ sim: s, pace: 3.4, heard: 0, span: [0, 28], ...calm(), num: 1 }, (x, dt) => { flow(x, dt); if (turns(s) && s.t > 20 && (x.end = (x.end || 0) + dt) > 1) loop(); }); }; loop(); }
    const plan = (q) => ({ check: true, plan: [{ who: 0, at: q.at, freeze: q.freeze }] }), run = (q) => ended(plan(q), {}, 60);

    const scene = {
      chapters: st.chapters, follow: st.follow, tick: st.tick, get rest() { return st.rest; }, close: 'A lock tells the workers whose turn it is. Only the storage can make sure that they keep to it.',
      facts: () => { const x = st.x, s = x.sim; return [['Whose lock', !s.guarded ? 'no lock' : s.owner === null ? 'nobody' : w1(s.owner)], ['Lost', s.lost.length > 3 ? `${s.lost.length} letters` : s.lost.length ? letters(s.lost) : 'nothing']]; },

      lead: 'Both workers keep adding letters. Press one, and freeze it for longer than its lock lasts.',
      knobs: [
        { kind: 'dial', id: 'ttl', name: 'The lock lasts', value: 10, list: [3, 6, 10, 20, 60], show: (n) => `${n} s` },
        { kind: 'dial', id: 'freeze', name: 'A freeze lasts', value: 15, list: [2, 5, 10, 15, 30], show: (n) => `${n} s` },
        { kind: 'pick', id: 'fence', name: 'The storage checks the number', value: 0, options: [[0, 'never'], ['write', 'at writes'], ['all', 'at reads and writes']] },
        { kind: 'pick', id: 'renew', name: 'A running worker', value: 0, options: [[0, 'keeps quiet'], [1, 'asks for more time']] },
        { kind: 'do', id: 'f0', name: 'Freeze worker 1', what: 'now, whatever it is doing' }, { kind: 'do', id: 'f1', name: 'Freeze worker 2', what: 'now, whatever it is doing' },
      ],
      free(x) { v = { ...x }; begin(); },
      set(x, id) {
        const s = st.x.sim; v = { ...x }; if (id === '*') return begin(); s.ttl = v.ttl; s.fence = v.fence; s.renew = !!v.renew; if (id === 'ttl' && s.owner !== null) s.lock.until = Math.min(s.lock.until, s.t + v.ttl);
        const words = { ttl: v.ttl < need ? `The lock now lasts ${secs(v.ttl)}, but one turn takes ${need}. Watch the two overlap.` : `The lock now opens by itself after ${secs(v.ttl)}. One turn takes ${need}.`, freeze: `The next freeze lasts ${secs(v.freeze)}. ${v.freeze >= v.ttl ? 'That is longer than the lock.' : `The lock lasts ${v.ttl}.`}`, fence: v.fence === 'all' ? 'The storage now looks at every number, and refuses a write with a lower one than it has seen.' : v.fence ? 'The storage now looks at the numbers of writes, but not at those of reads. Is that enough?' : 'The storage now saves whatever comes.', renew: v.renew ? 'A running worker now asks for more time, again and again. A frozen one cannot.' : 'Nobody asks for more time any more.' }[id];
        note = { left: 3.6, text: words, bad: id === 'ttl' && v.ttl < need }; return undefined;
      },
      press(id) {
        const x = st.x, s = x.sim, i = +id[1], w = s.workers[i]; if (id[0] === 'f') { note = null; s.start(i); s.freeze(i, v.freeze); return undefined; }
        return { name: W(i), what: !w.up ? 'It has crashed. Its lock opens by itself when the time is over.' : w.frozen > 0 ? `It stands still for ${secs(Math.ceil(w.frozen))} more${w.thinks ? ' and believes that it has the lock' : ''}.` : w.thinks ? `It has the lock with number ${w.number} and wants to add ${w.item}.` : w.phase === 'wait' ? 'It waits for the lock.' : 'It has nothing to do at the moment.', acts: w.up ? [[`Freeze it for ${v.freeze} s`, () => { note = null; s.freeze(i, v.freeze); }], ['Crash it', () => { note = null; s.crash(i); }]] : [['Start it again', () => s.start(i)]] };
      },
      tell() {
        if (note) return note; const s = st.x.sim, f = s.workers.find((w) => w.frozen > 0), last = s.events.findLast((e) => e.kind === 'lost' || e.kind === 'refused'), ago = last ? s.t - last.t : 99, n = s.lost.length;
        if (last?.kind === 'lost' && ago < 11) { const g = letters(last.gone), are = last.gone.length > 1 ? 'are' : 'is'; return last.late ? { bad: 1, text: `**${g}** ${are} gone. ${W(last.who)} wrote its old copy over it, although its lock was over.`, acts: [['Check the numbers', (d) => d.put('fence', 'all')]] } : { bad: 1, text: `**${g}** ${are} gone. It was saved late, after ${w1(last.who)} had read and before it wrote.`, acts: [['Check reads as well', (d) => d.put('fence', 'all')]] }; }
        if (last?.kind === 'refused' && ago < 8) return { text: `The storage has seen ${last.seen}, so it refuses the write with number ${last.number}. Nothing is lost, and ${w1(last.who)} begins again.` };
        if (f) { const l = Math.ceil(f.frozen), mine = s.owner === f.id, left = Math.ceil(s.lock.until - s.t); return mine ? { text: `${W(f.id)} stands still for ${secs(l)} more. Its lock opens in ${left}.` } : f.thinks ? { bad: 1, text: `The lock of ${w1(f.id)} is over, but it stands still and does not know. It wakes up in ${secs(l)}.` } : { text: `${W(f.id)} stands still, but it has no lock. The other one goes on alone.` }; }
        if (s.ttl < need && !s.renew) return { bad: 1, text: `The lock lasts ${secs(s.ttl)}, and one turn takes ${need}. So both work at the same time, again and again.`, acts: [['Give it 10 seconds', (d) => d.put('ttl', 10)]] };
        return { text: `One after the other. ${s.saved} letters saved, ${n ? `${n} lost` : 'none lost'}. The next freeze lasts ${secs(v.freeze)}, the lock ${s.ttl}.`, acts: [['Freeze worker 1', () => { note = null; s.start(0); s.freeze(0, v.freeze); }]] };
      },
      meters() { const s = st.x.sim; return [['Letters saved', String(s.saved)], ['Lost', String(s.lost.length), s.lost.length > 0], ['Refused', String(s.refused)], ['Locks that ran out', String(s.early)]]; },
      spots: () => spot,

      mission: {
        name: 'Ask once more', say: 'The lock lasts 10 seconds. Worker 1 needs 3 of them for its work, then it asks and writes.', tempt: '"Right before it writes, a worker asks the lock service: **is the lock still mine?** Only when it hears yes, it writes. So the storage does not have to check anything."', goal: 'Freeze worker 1 so that a letter gets lost all the same.',
        knobs: [{ kind: 'dial', id: 'at', name: 'Worker 1 freezes at second', value: 2, list: [1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 5.5, 6, 6.5, 7] }, { kind: 'dial', id: 'freeze', name: 'It stands still for', value: 15, list: [2, 5, 10, 15, 20], show: (n) => `${n} s` }],
        check(q) {
          const s = run(q), asked = saw(s, 'asks', 0).t, done = saw(s, 'done', 0)?.t; if (s.lost.length) return { ok: 'broken', said: `Worker 1 asked at second ${asked}, and the answer was yes. It used that yes at second ${saw(s, 'told', 0).t}, and the ${letters(s.lost)} is gone.` };
          const no = saw(s, 'stale', 0); return { ok: 'same', said: no ? `Worker 1 woke up, asked at second ${asked} and heard no. It began again with a new lock, and nothing is lost.` : q.at >= done || q.at + .01 > (saw(s, 'sent', 0)?.t ?? 99) ? 'Its write was on the way before the freeze. Nothing is lost.' : `Worker 1 asked at second ${asked}, and the lock was still its own. Nothing is lost.` };
        },
        watch: (q) => `Worker 1 stands still at second ${q.at}, for ${secs(q.freeze)}.`,
        hint: 'A yes is true at the moment when it is given. How old can it get before worker 1 uses it?', breaks: { at: 5, freeze: 15 },
        why: 'Between the question and the write there is always a gap, and a process can stand still exactly there. The write can also be slow on its way. Nobody can close that gap from the outside. The storage is the last one to see the write, so it has to check the number.',
      },
      stand(q) { const x = { sim: new Lease({ from: 0, check: true }), pace: 2.4, heard: 0, span: [0, 26], ...calm(), sketch: q }; st.open(x, () => {}); },
      trial(q, instant) { st.play(world(plan(q), { span: [0, 26], pace: 2.9, sketch: q }), { live: flow, until: (x) => x.sim.t > 8 && turns(x.sim) }, instant); },
      draw,
    };

    /* the ice around somebody who stands still, k: 0..1 */
    const ice = (p, x, y, a, b, k) => p.raw((g) => {
      if (k < .02) return; const e = ease(k), top = y - b * e, l = x - a / 2, r = x + a / 2; g.globalAlpha = Math.min(1, k * 1.6); const q = g.createLinearGradient(l, top, r, y); q.addColorStop(0, css(ICE, .5)); q.addColorStop(.5, css(ICE, .2)); q.addColorStop(1, css(ICE, .4));
      g.beginPath(); g.moveTo(l + a * .04, y); g.lineTo(l, top + b * .3 * e); g.lineTo(l + a * .16, top + b * .05 * e); g.lineTo(l + a * .58, top); g.lineTo(r - a * .08, top + b * .1 * e); g.lineTo(r, top + b * .42 * e); g.lineTo(r - a * .05, y); g.closePath(); g.fillStyle = q; g.fill(); g.strokeStyle = css([232, 244, 255], .85); g.lineWidth = M(p) ? 1 : 1.6; g.stroke();
      g.strokeStyle = css([240, 249, 255], .55); g.lineWidth = M(p) ? .8 : 1.2; for (const [u1, v1, u2, v2] of [[.16, .05, .3, .38], [.3, .38, .1, .7], [.58, 0, .66, .3], [.66, .3, .92, .1], [.66, .3, .74, .74]]) { g.beginPath(); g.moveTo(l + a * u1, top + b * v1 * e); g.lineTo(l + a * u2, top + b * v2 * e); g.stroke(); }
    });
    const M = (p) => p.mini;

    function draw(p) {
      const x = st.x; if (!x) return; const s = x.sim, { w, h, slim: S } = p, mini = p.mini, t = small(p), H = mini ? null : history(s), cx = w / 2, z = mini ? .62 : S ? .62 : 1.35, X = [0, 1].map((i) => { const a = mini ? 34 : S ? 42 : w * .125; return i ? w - a : a; }), dir = [1, -1];
      const strip = mini ? 0 : S ? 88 : 122, floor = h - strip, wy = mini ? h * .52 : S ? 58 : floor * .4, ly = mini ? 32 : S ? 32 : 70, r = mini ? 19 : S ? 25 : 52, fw = mini ? 92 : S ? 136 : x.num ? 336 : 250, fh = mini ? 24 : S ? 48 : 82, fx = cx - fw / 2, fy = mini ? h - fh - 8 : floor - fh - (S ? 6 : 10), c = mini ? 15 : S ? 24 : 40, gap = mini ? 4 : S ? 5 : 7;
      const own = s.owner, left = own === null ? 0 : clamp((s.lock.until - s.t) / s.ttl), hand = [0, 1].map((i) => [X[i] + dir[i] * 26 * z, wy - 16 * z]), lockAt = [0, 1].map((i) => [cx - dir[i] * (r + (mini ? 3 : 8)), ly + r * .25]), fileAt = [0, 1].map((i) => [cx - dir[i] * (fw / 2 + 4), fy + fh * .4]);

      [0, 1].forEach((i) => { const busy = (kinds) => (s.messages.some((m) => m.who === i && kinds.includes(m.kind)) ? 1 : 0); if (s.guarded) cable(p, 'l' + i, hand[i], lockAt[i], { warm: busy(['lock?', 'yours', 'back', 'mine?', 'yes', 'gone', 'more']), dim: s.workers[i].up ? 0 : 1 }); cable(p, 'f' + i, [hand[i][0], hand[i][1] + 20 * z], fileAt[i], { warm: busy(['read', 'copy', 'write', 'ok', 'no']), dim: s.workers[i].up ? 0 : 1 }); });

      /* the lock: a ring that runs empty */
      if (s.guarded) {
        p.raw((g) => { g.lineCap = 'round'; g.fillStyle = 'rgba(10,17,25,.9)'; g.beginPath(); g.arc(cx, ly, r, 0, 7); g.fill(); g.strokeStyle = 'rgba(125,137,148,.32)'; g.lineWidth = mini ? 3.4 : S ? 4 : 8; g.beginPath(); g.arc(cx, ly, r, 0, 7); g.stroke(); if (left > 0) { g.strokeStyle = css(left < .25 ? CORAL : YELLOW); g.beginPath(); g.arc(cx, ly, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * left); g.stroke(); } });
        padlock(p, cx, ly - (mini ? 1 : S ? 5 : 14), own === null ? 0 : 1, { z: mini ? 1 : S ? 1 : 2, color: YELLOW }); if (!mini) { p.word('sec', cx, ly + (S ? 18 : 32), own === null ? 'open' : `${Math.max(0, Math.ceil(s.lock.until - s.t - 1e-6))} s`, { size: S ? 14 : 19, weight: 700, align: 'center' }); p.word('who', cx, ly + r + (S ? 17 : 26), own === null ? 'nobody has it' : `${w1(own)} has it${x.num && !S ? `, number ${s.lock.number}` : ''}`, { size: t, weight: 600, align: 'center', color: own === null ? SUB : PAPER }); }
      }

      /* the file, and what the storage remembers */
      const many = mini || S || x.num ? 4 : 5, items = s.file.slice(-many), lost = s.lost.slice(-1), cells = items.length * (c + gap) - gap, room = x.num && !mini && !S ? fw - 128 : fw, bx = fx + (room - cells) / 2, by = mini ? fy + 4.5 : fy + (S ? 20 : 32), mine = (q) => { const f = s.events.find((e) => e.kind === 'wrote' && e.items.includes(q) && !s.first.includes(q)); return f ? HIS[makers(s, q)] : 0; };
      p.plate('file', fx, fy, fw, fh, { see: .9, fill: [14, 23, 33], r: mini ? 5 : 10, bad: s.events.at(-1)?.kind === 'lost' || (lost.length && s.t - s.events.findLast((e) => e.kind === 'lost').t < 2.5) ? 1 : 0 }); if (!mini) p.word('ft', fx + (S ? 8 : 14), fy + (S ? 15 : 22), s.file.length > many ? `the file, ${s.file.length} letters` : S && x.num ? `the file, seen ${s.seen || 'none'}` : 'the file', { size: t, weight: 650 });
      items.forEach((q, i) => p.cell('i' + q, bx + i * (c + gap), by, c, c - (S || mini ? 0 : 4), mini ? '' : q, { size: S ? 15 : 21, tint: mine(q), thick: mini ? 0 : S ? 2 : 4, out: [0, 1.4], r: mini ? 3 : 6 }));
      if (x.num && !mini && !S) p.chip('seen', fx + fw - 122, fy + 14, 108, fh - 30, 'highest number', s.fence ? s.seen || 'none yet' : 'not checked', { size: s.fence && s.seen ? 22 : 15, warm: 0, on: s.fence && s.seen ? 1 : 0, dim: s.fence ? 0 : 1 });
      if (lost.length && !mini && (!x.live || s.t - s.events.findLast((e) => e.kind === 'lost').t < 10)) { const a = S ? 20 : 32, lx = fx + fw + (S ? 6 : 16), y = by + (S ? -13 : 2); p.cell('lost' + lost[0], lx, y, a, a, lost[0], { size: S ? 14 : 18, bad: 1, thick: 0, dash: 1, from: { x: bx + cells - c, y: by } }); p.word('lw', lx + a / 2, y + a + (S ? 14 : 18), 'lost', { size: t, align: 'center', color: CORAL, weight: 650 }); }

      /* the workers: what each has in its hands, and what it believes */
      s.workers.forEach((q, i) => {
        const false_ = q.thinks && own !== i, act = q.up && q.frozen <= 0 && q.phase === 'work' ? .9 : .12; unit(p, 'w' + i, 'worker', X[i], wy, { z, act: q.frozen > 0 ? 0 : act, off: q.up ? 0 : 1, on: q.thinks && !false_ ? 1 : 0, bad: false_ || !q.up ? 1 : 0, name: mini ? '' : W(i) });
        ice(p, X[i], wy + 20 * z, 84 * z, 82 * z, x.cold[i]); if (q.frozen > 0 && !mini) p.word('fr' + i, X[i], wy - (S ? 21 : 36) * z + (S ? 4 : 0), `${Math.ceil(q.frozen - 1e-6)} s`, { size: S ? 15 : 20, weight: 700, align: 'center' });
        if (!mini && !q.up) p.word('dd' + i, X[i], wy - 26 * z, 'crashed', { size: t, weight: 650, align: 'center', color: CORAL });
        const a = mini ? 11 : S ? 19 : 30, g = mini ? 3 : S ? 3 : 5, cop = q.copy ? q.copy.slice(-(S || mini ? 4 : 5)) : [], y = mini ? wy + 27 : wy + (S ? 40 : 77), len = cop.length * (a + g) - g, sx = clamp(X[i] - len / 2, 3, w - len - 3); if (!mini && !S && cop.length) p.word('cw' + i, X[i], y - 8, 'its copy', { size: t, align: 'center', color: SUB });
        cop.forEach((l, j) => p.cell(`w${i}${l}`, sx + j * (a + g), y, a, a, mini ? '' : l, { size: S ? 14 : 17, thick: mini ? 0 : 2, r: mini ? 2 : 5, tint: l === q.item ? HIS[i] : mine(l), bad: false_ && !mini ? .35 : 0 }));
        const k = ease(x.mind[i]); if (k > .04) {                                            // a thought, right or wrong
          const words = x.num && q.number ? `mine, ${q.number}` : 'mine', bw = mini ? 20 : p.text(words, S ? 14 : 16, 650) + (S ? 30 : 46), bh = mini ? 17 : S ? 24 : 36, X0 = X[i] + dir[i] * (mini ? 34 : S ? 56 : 96), Y0 = mini ? 14 : S ? 15 : wy - 84, col = x.wrong[i] ? CORAL : YELLOW;
          p.raw((d) => { d.globalAlpha = k; d.fillStyle = 'rgba(21,32,44,.96)'; d.strokeStyle = css(col, .9); d.lineWidth = mini ? 1 : 1.6; for (const [u, R] of [[.32, mini ? 1.6 : S ? 2.4 : 4], [.62, mini ? 2.4 : S ? 3.4 : 6]]) { const a0 = [X[i] + dir[i] * 14 * z, wy - 42 * z], b0 = [X0 - dir[i] * bw * .3, Y0 + bh / 2]; d.beginPath(); d.arc(a0[0] + (b0[0] - a0[0]) * u, a0[1] + (b0[1] - a0[1]) * u, R, 0, 7); d.fill(); d.stroke(); } d.beginPath(); d.roundRect(X0 - bw / 2, Y0 - bh / 2, bw, bh, bh / 2); d.fill(); d.stroke(); });
          padlock(p, mini ? X0 : X0 - bw / 2 + (S ? 14 : 22), Y0 - (mini ? 1 : 2), 1, { z: mini ? .7 : S ? .7 : 1.05, color: col, a: k }); if (!mini && k > .5) p.word('th' + i, X0 - bw / 2 + (S ? 25 : 38), Y0 + (S ? 5 : 6), words, { size: S ? 14 : 16, weight: 650, color: x.wrong[i] ? [255, 176, 162] : PAPER });
        }
      });

      /* what is on its way */
      for (const m of s.messages) {
        const i = m.who, lock = ['lock?', 'yours', 'back', 'mine?', 'yes', 'gone', 'more'].includes(m.kind), a = lock ? hand[i] : [hand[i][0], hand[i][1] + 20 * z], b = lock ? lockAt[i] : fileAt[i], u = clamp(1 - m.left / m.long), path = m.up ? arc(a, b, 0) : arc(b, a, 0); if (u < .02) continue;
        const words = m.kind === 'yours' ? (x.num ? `yours, ${m.number}` : 'yours') : m.kind === 'copy' ? m.items.slice(-4).join(' ') : m.kind === 'write' ? `${m.items.slice(-4).join(' ')}${x.num && !S ? `, ${m.number}` : ''}` : LABEL[m.kind]; parcel(p, path, u, words, { tint: m.kind === 'yours' || m.kind === 'yes' ? YELLOW : m.kind === 'write' ? BLUE : MILD, bad: m.kind === 'no' || m.kind === 'gone' ? 1 : 0 });
      }
      if (!mini) timeline(p, x, H, 0, floor, w, strip); spot = mini ? [] : [0, 1].map((i) => ({ id: 'w' + i, label: `${W(i)}, ${s.workers[i].up ? (s.workers[i].frozen > 0 ? 'stands still' : 'runs') : 'crashed'}`, x: clamp(X[i] - 48 * z, 0, w - 96 * z), y: Math.max(0, wy - 56 * z), w: 96 * z, h: 84 * z }));
    }
    const makers = (s, q) => { const f = s.events.find((e) => e.kind === 'done' && e.item === q) || s.events.find((e) => e.kind === 'wrote' && e.items.includes(q)); return f ? f.who : s.workers.find((w) => w.item === q)?.id ?? 0; };

    /* the line of time: who has the lock, who believes that he has it, and what is in the file */
    function timeline(p, x, H, x0, y0, w, h) {
      const s = x.sim, S = p.slim, t = small(p), [from, to] = x.span, now = s.t, head = S ? 58 : 104, foot = t + (S ? 3 : 6), rh = (h - foot - 4) / 4, a0 = x0 + (S ? 6 : 14), A = x0 + head, B = x0 + w - (S ? 8 : 16), X = (u) => A + (B - A) * clamp((u - from) / (to - from)), Y = (i) => y0 + 2 + rh * i, bh = rh - (S ? 3 : 5), step = to - from > 45 ? 10 : S && to - from > 20 ? 10 : 5;
      p.raw((g) => { g.fillStyle = 'rgba(7,12,18,.62)'; g.fillRect(0, y0 - 1, w, h + 2); g.strokeStyle = 'rgba(125,137,148,.2)'; g.lineWidth = 1; for (let k = Math.ceil(from / step) * step; k <= to; k += step) { g.beginPath(); g.moveTo(X(k), y0 + 2); g.lineTo(X(k), y0 + h - foot); g.stroke(); } });
      for (let k = Math.ceil(from / step) * step; k <= to; k += step) p.word('tk' + k, X(k), y0 + h - 4, `${k} s`, { size: t, align: 'center', color: SUB });
      ['Lock', S ? '1 thinks' : 'Worker 1', S ? '2 thinks' : 'Worker 2', 'File'].forEach((n, i) => p.word('tn' + i, a0, Y(i) + bh / 2 + t * .36, S && i && i < 3 ? W(i - 1).replace('Worker ', 'W') : n, { size: t, weight: 650, color: i === 0 ? YELLOW : PAPER }));
      const block = (k, i, a, b, words, o = {}) => { const l = X(Math.max(a, from)), r = X(Math.min(b, now, to)); if (Math.min(b, now) <= from || a >= now || r - l < 1) return null; p.cell('b' + k, l, Y(i), Math.max(2, r - l - 1), bh, words && p.text(words, t, 650) < r - l - 8 ? words : '', { size: t, r: 4, thick: 0, stiff: 2600, ...o }); return [l, r]; };
      /* a time in which somebody stands still: ice over the line. The word has a dark ground of its own */
      const still = (k, a, b, i, free) => {
        const l = X(a), r = X(b), y = Y(i), n = p.text('stands still', t, 700), m = (Math.max(l, free || l) + r) / 2; if (r - l < 1) return; p.raw((g) => { g.save(); g.beginPath(); g.rect(l, y, r - l, bh); g.clip(); g.fillStyle = css(ICE, .3); g.fillRect(l, y, r - l, bh); g.strokeStyle = css(ICE, .75); g.lineWidth = 1.6; for (let u = l - bh; u < r; u += 9) { g.beginPath(); g.moveTo(u, y + bh); g.lineTo(u + bh, y); g.stroke(); } g.restore(); });
        if (r - Math.max(l, free || l) < n + 16) return; p.raw((g) => { g.fillStyle = 'rgba(7,12,18,.82)'; g.beginPath(); g.roundRect(m - n / 2 - 7, y + 1, n + 14, bh - 2, 4); g.fill(); }); p.word(k, m, y + bh / 2 + t * .36, 'stands still', { size: t, weight: 700, align: 'center' });
      };
      if (!s.guarded) p.word('nl', A + 6, Y(0) + bh / 2 + t * .36, 'there is none', { size: t, color: SUB });
      for (const b of H.lock) block('l' + b.k, 0, b.from, b.to, x.num ? `${S ? '' : w1(b.who) + ', '}${b.number}` : S ? `W${b.who + 1}` : w1(b.who), { tint: HIS[b.who] });
      s.workers.forEach((q, i) => {
        /* words stand where nothing else is: beside the ice, and beside a question */
        const taken = [...H.ice[i].map((b) => [X(b.from), X(Math.min(b.to, now))]), ...H.asks[i].map((b) => [X(b.from), X(b.from + 1)])], room = ([l, r]) => { let u = l, best = [l, l]; for (const [a, b] of [...taken.filter(([a, b]) => b > l && a < r).sort((a, b) => a[0] - b[0]), [r, r]]) { if (Math.min(a, r) - u > best[1] - best[0]) best = [u, Math.min(a, r)]; u = Math.max(u, b); } return best; };
        const label = (k, box, words) => { if (!box) return; const [l, r] = room(box); if (p.text(words, t, 650) < r - l - 8) p.word(k, (l + r) / 2, Y(i + 1) + bh / 2 + t * .36, words, { size: t, weight: 650, align: 'center' }); };
        for (const b of H.own[i]) { const end = H.end.get(b.number) ?? Infinity; label(`ol${i}${b.k}`, block(`o${i}${b.k}`, i + 1, b.from, Math.min(b.to, end), '', { tint: HIS[i] }), 'has the lock'); if (b.to > end) label(`xl${i}${b.k}`, block(`x${i}${b.k}`, i + 1, end, b.to, '', { bad: 1 }), S ? 'wrong' : 'believes that it still has it'); }
        for (const b of H.dead[i]) block(`d${i}${b.k}`, i + 1, b.from, b.to, 'crashed', { dim: 1 });
        for (const b of H.asks[i]) { const l = X(b.from), r = X(Math.min(b.to, now)); if (r - l > 2) p.raw((g) => { g.strokeStyle = css(YELLOW); g.lineWidth = 2; g.strokeRect(l, Y(i + 1) + 1, r - l, bh - 2); }); if (S) p.cell('q' + i + b.k, l, Y(i + 1), 13, bh, '?', { size: 14, r: 3, thick: 0, tint: YELLOW }); else p.tag('q' + i + b.k, (l + X(b.from + 1)) / 2, Y(i + 1) + bh, 'asks', { tint: YELLOW }); }
        for (const b of H.ice[i]) still(`zz${i}${b.k}`, Math.max(b.from, from), Math.min(b.to, now), i + 1, H.asks[i].filter((q) => q.from < b.to && q.from + 1.2 > b.from).map((q) => X(q.from + 1.2))[0]);
      });
      for (const b of H.file) block('c' + b.k, 3, Math.max(b.from, from), b.to, b.items.slice(S ? -3 : -6).join(' '), { bad: b.gone ? 1 : 0 });
      if (now > from && now < to) p.raw((g) => { g.strokeStyle = css(YELLOW, .9); g.lineWidth = 2; g.beginPath(); g.moveTo(X(now), y0 + 1); g.lineTo(X(now), y0 + h - foot); g.stroke(); });
      if (x.mark) { const a = X(10.5), b = X(15.5); p.raw((g) => { g.strokeStyle = css(CORAL); g.lineWidth = 2.6; g.beginPath(); g.roundRect(a - 2, Y(1) - 3, b - a + 4, rh * 2 + 2, 6); g.stroke(); }); }
      /* before a run: what worker 1 is going to do, and when it will stand still */
      if (x.sketch && !s.events.length) {
        const q = x.sketch, y = Y(1); p.cell('sk0', X(.5), y, X(4.5) - X(.5) - 1, bh, '', { size: t, r: 4, thick: 0, tint: HIS[0] }); p.cell('sk2', X(5.5), y, X(6) - X(5.5), bh, '', { r: 4, thick: 0, tint: HIS[0] }); if (S) p.cell('sk1', X(4.5), y, X(5.5) - X(4.5) - 1, bh, '?', { size: 14, r: 3, thick: 0, tint: YELLOW }); else { p.cell('sk1', X(4.5), y, X(5.5) - X(4.5) - 1, bh, '', { r: 4, thick: 0, tint: YELLOW }); p.tag('skt', X(5), y + bh, 'asks', { tint: YELLOW }); p.word('skw', X(2.4), y - 5, 'works', { size: t, align: 'center', color: SUB }); }
        still('skz', q.at, q.at + q.freeze, 1, X(Math.max(q.at, 6.2)));
      }
    }
    return scene;
  },
};
