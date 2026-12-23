/* Kafka: partitions as tapes. New messages arrive on the right and push the tape to the left, consumers sit on it and move to the right. How far
   they are behind can be seen as a distance. Everything that is read, saved, done twice or lost comes from run/sims/kafka.js. */
import { createStory, proves, played, air, sum, unit, small } from '../kit.js';
import { clamp, dice, css, blend, count, PAPER, SUB, YELLOW, CORAL, GREY } from '../pen.js';
import { Topic, Group, hashOf, partitionOf } from '../sims/kafka.js';

const WHO = ['Ada', 'Ben', 'Fay', 'Dan', 'Hugo', 'Gita'], TINT = { Ada: [44, 86, 128], Ben: [40, 100, 94], Fay: [98, 80, 126], Dan: [104, 92, 56], Hugo: [70, 98, 60], Gita: [110, 72, 86] };
/* ---------- what happens ---------- */
const world = (n, o = {}, g = {}) => { const k = new Topic(n); return { k, g: new Group(k, g), h: null, shop: 1, flow: 0, rate: 3, due: 0, turn: 0, hash: '', plain: 0, sent: 0, fall: {}, ...o }; };
const send = (x, key, secs = .55) => { x.sent++; const p = partitionOf(key, x.k.parts.length); x.send('shop', 'p' + p, key[0] + ((x.k.nr[key] || 0) + 1 + x.air.filter((f) => f.key === key).length), { secs, bend: 0, key, then: (x) => { const m = x.k.add(key); x.fresh = m.id; x.ring('step', .2 + p * .25); } }); };
function work(x, dt) { for (const g of [x.g, x.h]) if (g) for (const e of g.tick(dt)) { if (e.gone) { x.gone = e.gone; x.ring('add'); } else if (e.m) { x.last = e.m; if (g === x.g && (x.rate <= 4 || x.g.log.length % 3 === 0)) x.ring(g.done.get(e.m.id) > 1 ? 'no' : 'step', .55, 'soft'); } } }
function live(x, dt) { if (x.flow > 0) { x.flow -= dt; if ((x.due -= dt) <= 0) { x.due += 1 / x.rate; send(x, WHO[x.turn++ % WHO.length]); } } work(x, dt); }
const crash = (x, name) => { x.fall[name] = x.t; x.g.crash(name); x.ring('off'); };
const filled = (x, list) => { list.forEach((key) => x.k.add(key)); return x; }, all = (n) => Array.from({ length: n }, (_, i) => WHO[i % WHO.length]);

/* one partition, ten messages. The consumer falls over when it has done `stop` of them */
const near = (g, stop) => { const x = filled(world(1, { shop: 0, plain: 1, stop }, { every: 4, cost: .62, notice: 1.1, ...g }), Array(10).fill('Ada')); x.g.join('C1'); return x; };
function fragile(x, dt) { work(x, dt); if (x.stop && x.g.at[0] === x.stop && x.g.who('C1').up && x.go) { crash(x, 'C1'); x.go = 0; x.g.list.push({ name: 'C2', up: true, seen: true, job: null, turn: 0, out: 0, quiet: 0 }); } }
const twice = (x) => x.k.parts[0].filter((m) => x.g.done.get(m.id) > 1).map((m) => m.at).join(), lost = (x) => x.k.parts[0].filter((m) => x.g.missed(m)).map((m) => m.at).join();

/* the mission: a message waits behind `lag` others, then there is one partition more, and the same customer sends again */
const moved = (q) => { const x = world(3, {}, { every: 1, cost: .9 }), p = partitionOf(q.who, 3); for (let i = 0; i < q.lag; i++) x.k.add(WHO.find((w) => w !== q.who && partitionOf(w, 3) === p)); x.old = x.k.add(q.who); x.star = q.who; x.g.join('C1', 'C2', 'C3'); return x; };
const trip = { do: [[.35, (x) => { x.k.grow(4); x.g.join('C4'); x.ring('add'); }], [1, (x) => send(x, x.star, .5)]], live: work, until: (x) => x.g.log.filter((m) => m.key === x.star).length > 1, secs: 2.4 };
const readFirst = (x) => x.g.log.find((m) => m.key === x.star);

/* ---------- the story ---------- */
const end = (c, i) => { const s = createStory(CHAPTERS); s.follow(c, i, true); return s.x; };
/* two groups read the same three partitions. In the second one the consumer of partition 1 falls over at once, and another has to take over */
const firsts = () => [0, 1].map((late) => { const x = end(0, 2), g = new Group(x.k, { cost: .5 }).join('C1', 'C2', 'C3'); if (late) g.crash('C2'); for (let i = 0; i < 900; i++) g.tick(1 / 60); return g.log.find((m) => (m.key === 'Ben' && m.nr === 2) || (m.key === 'Ada' && m.nr === 3)).key; });
const CHAPTERS = [
  { name: 'A place for every key', hook: 'A shop writes down everything that happens. Where does it go, and in which order?', start: () => world(3), steps: [
    { t: 'To the end', s: 'A shop writes down what happens. A message goes to the end of a **partition**, gets a number, and stays there.', do: [[.4, (x) => send(x, 'Ada', .9)], [1.7, (x) => send(x, 'Ben', .9)]], is: (x) => x.k.parts.map((l) => l.length).join() === '1,1,0' },
    { t: 'Where to?', key: 1, s: 'Partition 0 again. The same key gives the same **hash**, and so the same rest: always the same partition.', do: [[.2, (x) => { x.hash = 'Ada'; }], [1.4, (x) => send(x, 'Ada', .9)]], secs: 3, is: (x) => x.k.parts[0].map((m) => m.key + m.nr).join() === 'Ada1,Ada2',
      ask: { q: 'The key is the customer. The first message of Ada went to partition 0. Where does her **next** one go?', options: [{ t: 'to the shortest partition', no: 'then her messages would get mixed up' }, 'to partition 0 again', { t: 'to the next one in turn', no: 'only messages without a key are spread' }], right: () => (end(0, 1).k.parts[0].filter((m) => m.key === 'Ada').length === 2 ? 1 : 0) } },
    { t: 'What is in order?', key: 1, s: 'No. There is an order inside a partition, but none between two. That is what the key is for: A1, A2, A3.', do: [[0, (x) => { x.hash = ''; }], ...['Fay', 'Dan', 'Ben', 'Gita', 'Ada', 'Hugo'].map((k, i) => [.3 + i * .42, (x) => send(x, k, .7)]), [3.6, (x) => { x.star = 'Ada'; }]], is: (x) => { const m = (key, nr) => x.k.parts.flat().find((q) => q.key === key && q.nr === nr); return m('Ben', 2).id < m('Ada', 3).id && m('Ben', 2).p !== m('Ada', 3).p && x.k.parts[0].filter((q) => q.key === 'Ada').map((q) => q.nr).join() === '1,2,3'; },
      ask: { q: 'B2 was sent before A3, and they are in **different** partitions. Will everybody read B2 first?', options: [{ t: 'Yes, it is older', no: 'nobody compares two partitions' }, 'No'], right: () => (firsts().every((k) => k === 'Ben') ? 0 : 1) } },
    { t: 'Read twice', key: 1, s: 'Everything. Reading takes nothing away. Each group only remembers one number per partition: its **position**.', do: [[0, (x) => { x.star = null; x.g = new Group(x.k, { cost: .16, every: 1 }).join('M'); }], [2.2, (x) => { x.h = new Group(x.k, { cost: .3, every: 1 }).join('R'); x.ring('add'); }]], live: work, until: (x) => x.h && !x.h.behind && !x.g.behind, is: (x) => x.g.done.size === x.k.total && x.h.done.size === x.k.total && x.k.total === 9,
      ask: { q: 'The group "mail" has read everything. Now a second group, "report", starts from the beginning. What does it find?', options: [{ t: 'Nothing, it has been read', no: 'reading does not delete anything' }, { t: 'Only what is new', no: 'it may start wherever it wants' }, 'Everything'], right: () => { const x = end(0, 3); return x.h.done.size === x.k.total ? 2 : x.h.done.size ? 1 : 0; } } },
  ] },
  { name: 'More hands', hook: 'The messages come in faster than one can read them. What helps?', start: () => { const x = filled(world(3, {}, { cost: .5 }), all(9)); x.g.at = [3, 3, 3]; x.g.saved = [3, 3, 3]; x.k.parts.flat().forEach((m) => x.g.done.set(m.id, 1)); x.g.join('C1'); return x; }, live, steps: [
    { t: 'One for all', bad: 1, s: 'One **consumer** reads all three partitions. Three messages a second come in, it can do two. The **lag** grows.', do: [[.1, (x) => { x.flow = 6; }]], secs: 6.6, is: (x) => x.g.behind >= 5 && x.g.owns('C1').length === 3 },
    { t: 'Two more', s: 'Two more join the **group**. Kafka shares the partitions out again, one for each, and the lag melts away.', do: [[.5, (x) => { x.g.join('C2', 'C3'); x.ring('add'); x.flow = 4; }]], secs: 4.4, until: (x) => x.g.behind <= 1, is: (x) => new Set(x.g.owner).size === 3 && x.g.behind <= 1 },
    { t: 'And a fourth?', key: 1, s: 'Nothing. In a group every partition has exactly **one** consumer, or the order would be gone. More need more partitions.', do: [[.5, (x) => { x.g.join('C4'); x.ring('add'); x.flow = 3; }]], secs: 3.6, until: (x) => x.g.behind <= 1, is: (x) => x.g.owns('C4').length === 0 && new Set(x.g.owner).size === 3,
      ask: { q: 'Three partitions, three consumers. We add a **fourth** consumer to the group. What does it do?', options: [{ t: 'It helps the slowest one', no: 'two in one partition would mix up the order' }, 'Nothing', { t: 'It takes every fourth message', no: 'a group shares partitions, not messages' }], right: () => (end(1, 2).g.owns('C4').length ? 0 : 1) } },
    { t: 'One falls over', key: 1, s: 'C2 is gone. Partition 1 stands still until the group notices. Then C4 goes on at the **saved** position.', do: [[.6, (x) => { x.flow = 5; }], [1.2, (x) => crash(x, 'C2')]], secs: 5.8, until: (x) => x.g.behind <= 1, is: (x) => x.g.owner[1] === 'C4' && !x.g.who('C2').up && x.g.lost === 0 },
  ] },
  { name: 'A crash in between', hook: 'Doing the work and saving the position are two steps. What if it falls over in between?', start: () => near({ first: 'work' }, 7), live: fragile, steps: [
    { t: 'Work, then save', s: 'For every message the consumer sends a mail. After four of them it saves its position: next is 4.', until: (x) => x.g.saved[0] === 4, secs: 2.6, is: (x) => x.g.saved[0] === 4 && x.g.done.size === 4 },
    { t: 'The crash', key: 1, bad: 1, s: 'They are sent **twice**. The next one starts where the last one saved. This is called **at least once**.', do: [[0, (x) => { x.go = 1; }]], until: (x) => x.g.saved[0] === 10 && x.g.at[0] === 10, is: (x) => twice(x) === '4,5,6' && lost(x) === '',
      ask: { q: 'It has sent mails for 4, 5 and 6, and falls over **before** it saves. The saved position is 4. What happens to the three?', options: [{ t: 'Nothing, C2 goes on with 7', no: 'nobody knows that they are done' }, { t: 'Their mails get lost', no: 'they have been sent already' }, 'Their mails are sent twice'], right: () => { const x = end(2, 1); return twice(x) === '4,5,6' ? 2 : lost(x) ? 1 : 0; } } },
    { t: 'Save first?', key: 1, bad: 1, s: 'They are **lost**. Saved, but never done, and nobody will look at them again. This is called **at most once**.', do: [[0, (x) => { Object.assign(x, near({ first: 'save' }, 5), { go: 1, fall: {} }); }]], until: (x) => x.g.saved[0] === 10 && x.g.at[0] === 10, is: (x) => lost(x) === '5,6,7' && twice(x) === '',
      ask: { q: 'Then **save first**, work later. It has saved that 8 is next, has done 4, and falls over. What about 5, 6 and 7?', options: [{ t: 'They are done twice', no: 'they have not been done once' }, 'They are never done', { t: 'C2 does them', no: 'C2 starts at 8' }], right: () => { const x = end(2, 2); return lost(x) === '5,6,7' ? 1 : twice(x) ? 0 : 2; } } },
    { t: 'Twice is the same as once', s: 'What helps: work first, and note for each mail which message it was. C2 finds 4, 5 and 6 in the notes and skips them.', do: [[0, (x) => { Object.assign(x, near({ first: 'work', notes: true }, 7), { go: 1, fall: {} }); }]], until: (x) => x.g.saved[0] === 10 && x.g.at[0] === 10, is: (x) => !twice(x) && !lost(x) && x.g.skipped === 3 && x.g.done.size === 10 },
  ] },
];
export const story = proves(CHAPTERS);

/* ---------- the scene ---------- */
const CAN = 2, NAMES = ['C1', 'C2', 'C3', 'C4', 'C5', 'C6'];
export default {
  id: 'stream-processing-kafka', rule: 'The key chooses the partition. Inside a partition there is an order, and one consumer of a group.', made: 'A small Kafka in your browser, in slow motion, with the real hash of its client',
  create({ ring, mini }) {
    const st = createStory(CHAPTERS, { ring }); let v = {}, spot = [], roll = dice(4);

    /* ---------- it runs for ever ---------- */
    const open = () => { const x = world(v.parts, { rate: v.rate, past: [], back: {} }, { first: v.first, cost: 1 / CAN, every: 4, notice: 2 }); filled(x, all(v.parts * 3)); x.g.at = x.k.parts.map((l) => l.length); x.g.saved = [...x.g.at]; x.k.parts.flat().forEach((m) => x.g.done.set(m.id, 1)); x.base = x.k.total; x.g.join(...NAMES.slice(0, v.cons)); return x; };
    function run(x, dt) {
      if ((x.due -= dt) <= 0) { x.due += 1 / v.rate; send(x, v.keys === 'one' && roll() < .8 ? 'Ada' : WHO[Math.floor(roll() * WHO.length)], .5); } work(x, dt); x.past.push([x.t, x.g.log.length]); while (x.past.length > 1 && x.past[0][0] < x.t - 3) x.past.shift();
      for (const n in x.back) if ((x.back[n] -= dt) <= 0) { delete x.back[n]; delete x.fall[n]; x.g.list = x.g.list.filter((c) => c.name !== n); x.g.join(n); x.ring('add'); }
    }
    /* messages a second for each partition: the keys decide, not the number of partitions */
    const inflow = () => { const l = Array(v.parts).fill(0); WHO.forEach((w) => { l[partitionOf(w, v.parts)] += v.rate * (v.keys === 'one' ? .2 / 6 + (w === 'Ada' ? .8 : 0) : 1 / 6); }); return l; }, neat = (n) => (Math.abs(n - Math.round(n)) < .05 ? String(Math.round(n)) : n.toFixed(1));
    const pace = (x) => { const a = x.past?.[0]; return a && x.t - a[0] > .5 ? (x.g.log.length - a[1]) / (x.t - a[0]) : 0; }, start = () => { roll = dice(4); st.open(open(), run); }, unsaved = (x, c) => x.g.owns(c.name).reduce((n, p) => n + Math.abs(x.g.at[p] - x.g.saved[p]), 0), fall = (x) => { const c = x.g.list.filter((q) => q.up && x.g.owns(q.name).length).sort((a, b) => unsaved(x, b) - unsaved(x, a))[0]; if (c && x.g.list.filter((q) => q.up).length > 1) { crash(x, c.name); x.back[c.name] = 5; x.hurt = c.name; } };
    if (mini) { v = { rate: 3, parts: 3, cons: 3, keys: 'many', first: 'work' }; start(); for (let i = 0; i < 130; i++) st.tick(1 / 60); }

    const scene = {
      chapters: st.chapters, follow: st.follow, tick: st.tick, get rest() { return st.rest; }, close: 'The log keeps every message and the group keeps one number. Whether something happens twice or never is up to your code.',
      facts() { const x = st.x; return [['Messages', x.k.total], ...(x.plain ? [['Saved position', x.g.saved[0]]] : x.g.list.length && !x.h ? [['Lag', x.g.behind]] : [])]; },

      lead: 'Every consumer here can do two messages a second. Keep the lag small, then make one of them fall over.',
      knobs: [
        { kind: 'dial', id: 'rate', name: 'Per second', value: 4, list: [1, 2, 4, 6, 8, 12] }, { kind: 'dial', id: 'parts', name: 'Partitions', value: 3, min: 1, max: 6, step: 1 }, { kind: 'dial', id: 'cons', name: 'Consumers', value: 3, min: 1, max: 6, step: 1 },
        { kind: 'pick', id: 'keys', name: 'Who sends', value: 'many', options: [['many', 'six customers'], ['one', 'nearly always Ada']] }, { kind: 'pick', id: 'first', name: 'The consumer', value: 'work', options: [['work', 'works, then saves'], ['save', 'saves, then works']] },
        { kind: 'do', id: 'fall', name: 'One falls over', what: 'it comes back after five seconds' }, { kind: 'do', id: 'back', name: 'Read all of it again', what: 'every position goes back to 0' },
      ],
      free(x) { v = { ...x }; start(); },
      set(x, id) { v = { ...x }; const q = st.x; q.rate = v.rate; if (id === 'rate' || id === 'keys') return; if (id === 'cons' && !Object.keys(q.back).length) { NAMES.forEach((n, i) => { const c = q.g.who(n); if (i < v.cons && !c) q.g.join(n); else if (i >= v.cons && c) q.g.leave(n); }); return; } if (id === 'parts' && v.parts > q.k.parts.length) { q.k.grow(v.parts); q.g.share(); return; } if (id === 'first') { q.g.first = v.first; q.g.saved = [...q.g.at]; q.g.done = new Map(q.k.parts.flatMap((l, p) => l.slice(0, q.g.at[p]).map((m) => [m.id, 1]))); q.hurt = ''; return; } start(); },
      press(id) {
        const x = st.x; if (!x?.past) return undefined; if (id === 'fall') { fall(x); return undefined; } if (id === 'back') { x.g.at = x.g.at.map(() => 0); x.g.saved = x.g.at.map(() => 0); x.g.list.forEach((c) => { c.job = null; }); x.g.done.clear(); x.past = []; return undefined; }
        const c = x.g.who(id), own = c ? x.g.owns(id) : []; if (!c) return undefined; return { name: `Consumer ${id}`, what: !c.up ? 'It has fallen over. It comes back in a moment.' : own.length ? `It reads partition ${own.join(' and ')}, and nobody else in this group does.` : 'There is no partition left for it. It waits until somebody falls over.', acts: c.up && x.g.list.filter((q) => q.up).length > 1 ? [['Make it fall over', () => { crash(x, id); x.back[id] = 5; x.hurt = id; }]] : [] };
      },
      tell() {
        const x = st.x, lag = x.g.behind, idle = x.g.list.filter((c) => c.up && !x.g.owns(c.name).length).length, hurt = v.first === 'work' ? x.g.twice : x.g.lost, down = x.g.list.find((c) => !c.up && c.seen), sent = Math.min(v.cons, v.parts) * CAN, l = inflow(), late = lag > v.parts * 2 + 4;
        const most = x.g.list.map((c) => ({ c: c.name, own: x.g.owns(c.name), n: x.g.owns(c.name).reduce((q, p) => q + (l[p] || 0), 0) })).sort((q, r) => r.n - q.n)[0], over = most && most.n > CAN + .01, less = ['Fewer messages', (d) => d.put('rate', [8, 6, 4, 2, 1].find((r) => r < v.rate) || 1)], part = ['One more partition', (d) => d.put('parts', v.parts + 1)], cons = ['One more consumer', (d) => d.put('cons', v.cons + 1)];
        if (down) return { text: `${down.name} has fallen over, and nobody has noticed yet. What it was reading stands still.`, bad: 1 };
        if (late && v.keys === 'one' && over) return { text: `Eight of ten messages are from Ada. They all go to one partition, and only one consumer may read it. The lag is ${count(lag)}.`, bad: 1, acts: [['Six customers again', (d) => d.put('keys', 'many')]] };
        if (late && v.rate > sent) return { text: `${v.rate} messages a second come in, ${Math.min(v.cons, v.parts) === 1 ? 'one consumer' : `${Math.min(v.cons, v.parts)} consumers`} can do ${sent}. The lag is ${count(lag)} and grows.`, bad: 1, acts: [v.cons < v.parts ? cons : v.parts < 6 ? part : less] };
        if (late && over) { const one = most.own.length === 1, k = WHO.filter((w) => partitionOf(w, v.parts) === most.own[0]).length; return { text: one ? `${['None', 'One', 'Two', 'Three', 'Four', 'Five', 'All'][k]} of the six customers land in partition ${most.own[0]}: ${neat(most.n)} messages a second, but its one consumer can do ${CAN}. The lag is ${count(lag)}.` : `${most.c} has ${most.own.length} partitions with ${neat(most.n)} messages a second, and can do ${CAN}. The lag is ${count(lag)}.`, bad: 1, acts: [!one && v.cons < 6 ? cons : v.parts < 6 ? part : less] }; }
        if (hurt && x.hurt) return { text: v.first === 'work' ? `${x.hurt} fell over before it had saved. ${hurt} ${hurt === 1 ? 'message was' : 'messages were'} done twice, none is lost.` : `${x.hurt} fell over after it had saved. ${hurt} ${hurt === 1 ? 'message is' : 'messages are'} lost for ever, none is done twice.`, bad: 1, acts: [v.first === 'work' ? ['Save first instead', (d) => d.put('first', 'save')] : ['Work first instead', (d) => d.put('first', 'work')]] };
        if (idle) return { text: `${idle} of ${v.cons} consumers ${idle === 1 ? 'has' : 'have'} nothing to do: there ${v.parts === 1 ? 'is only one partition' : `are only ${v.parts} partitions`}, and each has one reader.`, acts: v.parts < 6 ? [part] : [['One consumer less', (d) => d.put('cons', v.cons - 1)]] };
        return { text: `${v.rate} ${v.rate === 1 ? 'message comes' : 'messages come'} in every second, and ${v.cons === 1 ? 'one consumer' : `${v.cons} consumers`} can do ${sent}. ${v.rate > sent ? 'So the lag grows.' : lag > v.parts * 2 + 2 ? 'There is still a lag to work off.' : 'Nothing piles up.'}`, acts: v.rate > sent ? [v.cons < v.parts ? cons : v.parts < 6 ? part : less] : [v.rate < 12 ? ['More messages', (d) => d.put('rate', [2, 4, 6, 8, 12].find((r) => r > v.rate))] : less, ['One falls over', () => scene.press('fall')]] };
      },
      meters() { const x = st.x, l = x.g.behind; return [['Done in a second', pace(x).toFixed(1)], ['Lag', count(l), l > v.parts * 3 + 4], ['Done twice', x.g.twice, x.g.twice > 0], ['Lost', x.g.lost, x.g.lost > 0]]; },
      spots: () => spot,

      mission: {
        name: 'One more partition', say: 'Three partitions are too few, so somebody adds a fourth while messages are waiting.', tempt: 'More partitions, more consumers, more speed. And the order is safe: the **key** still decides, so all messages of one customer stay in one partition.', goal: 'For this customer it holds. Find one whose new message is read before the old one.',
        knobs: [{ kind: 'dial', id: 'lag', name: 'Messages waiting before the old one', value: 4, min: 0, max: 6, step: 1 }, { kind: 'pick', id: 'who', name: 'The customer', value: 'Ben', options: WHO.map((w) => [w, w]) }],
        check(q) {
          const a = partitionOf(q.who, 3), b = partitionOf(q.who, 4), x = played(moved(q), trip), bad = readFirst(x).nr > 1; if (bad) return { ok: 'broken', said: `${q.who} moves from partition ${a} to partition ${b}. The new message is read at once, the old one still waits behind ${q.lag} others.` };
          return { ok: 'same', said: a === b ? `${q.who} stays in partition ${a}: the hash leaves the same rest with 3 and with 4. The old message is read first.` : `${q.who} moves to partition ${b}, but the old message was read before the new one came. That was luck.` };
        },
        watch: (q) => `An old message of ${q.who} waits behind ${q.lag === 1 ? 'one other' : `${q.lag} others`}. A fourth partition comes, and ${q.who} sends again.`,
        hint: 'Not every customer moves. And the old message must still be waiting when the new one comes.', why: 'The partition is the hash divided by the number of partitions, and that number has changed. What is already there stays where it is. So plan enough partitions from the start, or move everything to a new topic.', breaks: { who: 'Ada', lag: 4 },
      },
      stand(q) { v = { ...v, ...q }; st.open(moved(q), () => {}); }, trial(q, instant) { st.play(moved(q), trip, instant); }, draw,
    };

    /* ---------- the picture ---------- */
    const ringOf = (q, o, r, c, cost, M) => { q.strokeStyle = css(YELLOW); q.lineWidth = M ? 1.4 : 2.6; q.beginPath(); q.arc(o.x, o.y, r + (M ? 1.6 : 3), -Math.PI / 2, -Math.PI / 2 + (1 - clamp(c.job.left / cost)) * Math.PI * 2); q.stroke(); };
    const cross = (q, o, r, M) => { q.strokeStyle = css(CORAL); q.lineWidth = M ? 1.6 : 3; const z = r * .8; q.beginPath(); q.moveTo(o.x - z, o.y - z); q.lineTo(o.x + z, o.y + z); q.stroke(); };
    const flag = (p, at, y0, y1, big) => { const o = p.at(at); if (o) p.raw((q) => { q.strokeStyle = q.fillStyle = css(YELLOW); q.lineWidth = big ? 3 : 2.2; q.beginPath(); q.moveTo(o.x, y0); q.lineTo(o.x, y1); q.stroke(); q.beginPath(); q.moveTo(o.x, y0); q.lineTo(o.x - (big ? 13 : 8), y0 + (big ? 6 : 3.5)); q.lineTo(o.x, y0 + (big ? 12 : 7)); q.fill(); }); };

    function draw(p) {
      const x = st.x; if (!x) return; spot = []; if (x.plain) { single(p, x); return; }
      const { k, g, h: g2 } = x, { w, h, slim: S, mini: M } = p, s = small(p), n = k.parts.length, out = g.list.filter((c) => !g.owns(c.name).length), row = out.length || g.list.length > n || g2, foot = M ? 2 : x.hash ? (S ? 52 : 82) : row ? (S ? 30 : 54) : S ? 4 : 14, top = M ? 4 : S ? 4 : 14, L = M ? 6 : S ? 42 : 112, R = M ? 30 : S ? 50 : 122;
      const pitch = Math.min((h - top - foot) / n, M ? 40 : S ? 84 : 132), y0 = top + (h - top - foot - pitch * n) / 2, long = Math.max(M ? 6 : S ? 7 : 10, Math.floor((w - L - R) / (M ? 21 : S ? 33 : 56))), cw = (w - L - R) / long, gap = M ? 2 : S ? 3 : 5, big = pitch > (S ? 56 : 92), head = M ? 6 : clamp(pitch * .135, S ? 8 : 10, S ? 11 : 17), ch = M ? 15 : Math.min(pitch * .4, S ? 34 : 56, cw * 1.05), Y = (i) => y0 + pitch * i + head * 2 + (M ? 2 : S ? 3 : 7) + (pitch - head * 2 - ch - (big && !M ? (S ? 16 : 24) : 4)) / 2, end = w - R;
      const X = (i, at) => end - (k.parts[i].length - at + 1) * cw, where = { shop: [w - (M ? 13 : S ? 24 : 58), y0 + pitch * n / 2 - (M ? 0 : S ? 6 : 12)] }, jobs = new Set([...g.list, ...(g2 ? g2.list : [])].map((c) => c.job?.m));
      unit(p, 'shop', 'app', where.shop[0], where.shop[1] + (M ? 4 : 8), { name: M ? '' : 'Shop', act: x.air.length ? .9 : .2, pulse: clamp(x.air.length / 3) });

      /* the tapes. The last place is free: the next message lands there, and the tape moves on by one */
      k.parts.forEach((list, i) => {
        const y = Y(i), lag = g.list.length ? g.lag(i) : 0; where['p' + i] = [end - cw / 2, y + ch / 2]; p.plate('tape' + i, L - (M ? 2 : 5), y - (M ? 2 : 5), end - L + (M ? 4 : 10) - gap / 2, ch + (M ? 4 : 10), { see: .5, r: M ? 4 : 9 }); p.cell('next' + i, end - cw + gap / 2, y, cw - gap, ch, '', { dash: 1, dim: .9, a: .8, flat: 1, r: M ? 3 : 6 });
        if (!M) { const two = g.list.length && !g2 && (big || !S); p.word('pn' + i, S ? 3 : 12, y + ch / 2 + (two ? -3 : 5), S ? `P${i}` : `Partition ${i}`, { size: S ? 14 : 15.5, weight: 650, color: PAPER, max: L - 14 }); if (two) p.word('lag' + i, S ? 3 : 12, y + ch / 2 + (S ? 13 : 17), `lag ${count(lag)}`, { size: s, color: lag > 5 ? CORAL : SUB, weight: lag > 5 ? 700 : 500, max: L - 8 }); if (!list.length) p.word('none' + i, (L + end - cw) / 2, y + ch / 2 + 5, 'empty', { size: s, align: 'center' }); }
        for (let a = Math.max(0, list.length - long + 1); a < list.length; a++) {
          const m = list[a], X0 = X(i, a), prev = a && p.at('m' + list[a - 1].id), job = jobs.has(m), read = g.list.length ? a < g.at[i] : 0, mine = x.star === m.key;
          p.cell('m' + m.id, X0 + gap / 2, y, cw - gap, ch, M ? '' : m.key[0] + m.nr, { tint: TINT[m.key], dim: read && !job ? .72 : 0, heat: job ? .9 : 0, bold: mine, warm: mine && !read ? .55 : 0, size: S ? 14 : Math.min(20, ch * .44), weight: 750, r: M ? 3 : 6, thick: M ? 1.5 : S ? 3 : 4, stiff: 150, from: { x: prev ? Math.max(X0, prev.x + cw) : X0 + cw + gap / 2, y, w: cw - gap, h: ch } });
          if (big && !M && !S && !x.hash && !(g2 && g2.owner[i] && g2.at[i] === a)) p.word('at' + m.id, X0 + cw / 2, y + ch + 21, a, { size: 14, align: 'center', stiff: 150 });
        }
        if (g.list.length && !g2 && !M && big) { p.disc('bm' + i, Math.max(L, X(i, g.saved[i])), y, 1, '', { a: 0, stiff: 150 }); flag(p, 'bm' + i, y - (S ? 5 : 9), y + ch + 6); }
      });
      air(p, x, where, { bend: 0 });

      /* one disc for each consumer, and it runs between its tapes. Where it is not, a dashed one keeps its position */
      const place = (grp, i, below) => [clamp(X(i, grp.at[i]) + cw / 2, L + head, end), below ? Y(i) + ch + head + (M ? 2 : S ? 2 : 5) : Y(i) - head - (M ? 2 : S ? 4 : 8)], name = (c) => (M ? '' : S && pitch < 45 ? c.name.slice(-1) : c.name), text = { size: S ? 13 : 15, weight: 800 }; let q = S ? 14 : 30;
      const heads = (grp, below) => grp.list.forEach((c) => {
        const own = grp.owns(c.name), down = !c.up, here = own.includes(c.job?.p) ? c.job.p : down && own.includes(c.fell) ? c.fell : own.includes(c.turn - 1) ? c.turn - 1 : own[0], key = (below ? 'r' : 'c') + c.name; let a, b;
        own.filter((i) => i !== here).forEach((i) => { const [u, v] = place(grp, i, below); p.disc(`${key}.${i}`, u, v, head * .86, name(c), { ghost: 1, stiff: 150, ...text }); });
        if (own.length) [a, b] = place(grp, here, below); else { if (M) return; a = q; b = h - foot / 2 - (S ? 1 : 4); q += head * 2 + 8; }
        p.disc(key, a, b, head, name(c), { on: c.job ? 1 : 0, bad: down ? 1 : 0, heat: c.job ? .35 : 0, dim: down ? .3 : 0, thick: M ? 1 : 3, stiff: own.length > 1 ? 260 : 130, ...text }); const o = p.at(key) || { x: a, y: b };
        p.raw((z) => { if (own.length) { z.fillStyle = css(down ? CORAL : c.job ? YELLOW : GREY); z.beginPath(); const d = below ? -1 : 1, t = head * .42; z.moveTo(o.x - t, o.y + d * (head + 1)); z.lineTo(o.x + t, o.y + d * (head + 1)); z.lineTo(o.x, o.y + d * (head + 1 + t)); z.fill(); } if (c.job) ringOf(z, o, head, c, grp.cost, M); if (down) cross(z, o, head, M); });
        if (x.past && !below) spot.push({ id: c.name, label: `Consumer ${c.name}`, x: a - 22, y: b - 22, w: 44, h: 44, round: 1 });
      });
      heads(g, 0); if (g2) heads(g2, 1); if (M) return;

      const waits = out.filter((c) => c.up).length, yf = h - foot / 2 + (S ? 4 : 1); if (out.length) p.word('idle', q + 2, yf, waits ? (waits === 1 && out.length === 1 ? 'has no partition and waits' : `${waits} without a partition ${waits === 1 ? 'waits' : 'wait'}`) : 'has fallen over', { size: S ? 14 : 16, color: PAPER });
      if (g2) [[g, 'M', 'mail'], [g2, 'R', 'report']].forEach(([grp, c, t], i) => { const u = i * w * .5 + (S ? 14 : 30); p.disc('lg' + c, u, yf - 5, head, c, { ...text, thick: 2 }); p.word('lt' + c, u + head + 8, yf, S ? `${t}: ${grp.done.size} of ${k.total}` : `Group "${t}" has read ${grp.done.size} of ${k.total}`, { size: S ? 14 : 16, color: PAPER }); });
      if (x.hash) sum(p, 'hash', h - (S ? 49 : 70), [['key', x.hash], ['its hash', count(hashOf(x.hash))], ['rest by 3', hashOf(x.hash) % 3, { on: 1 }]], ['', '']);
    }

    /* one partition and the mails that are sent for its messages: each one flies to its place, some twice, some never */
    function single(p, x) {
      const { k, g } = x, list = k.parts[0], { w, h, slim: S } = p, s = small(p), L = S ? 8 : 26, cw = (w - L * 2) / 10, gap = S ? 3 : 6, ch = Math.min(h * .18, cw * .95), y = h * .37, ym = h * (S ? .74 : .75), head = S ? 11 : 18, z = S ? .92 : 1.55, X = (at) => L + at * cw, hy = y - head - (S ? 4 : 8), t = S ? 14 : 16;
      p.plate('tape', L - (S ? 3 : 7), y - (S ? 4 : 7), w - L * 2 + (S ? 6 : 14), ch + (S ? 8 : 14), { see: .5, r: 9 });
      list.forEach((m) => {
        const cx = X(m.at) + cw / 2, job = g.list.some((c) => c.job?.m === m), times = g.done.get(m.id) || 0, gone = g.missed(m), over = times > 1; p.cell('o' + m.at, X(m.at) + gap / 2, y, cw - gap, ch, m.at, { tint: [44, 74, 106], dim: m.at < g.at[0] && !job ? .72 : 0, heat: job ? .9 : 0, size: S ? 16 : 26, weight: 750, r: 6, thick: S ? 3 : 4 });
        for (let i = 0; i < times; i++) p.disc(`ml${m.at}.${i}`, cx + (over ? (i ? 5 : -4) * z : 0), ym + (over ? (i ? -5 : 4) * z : 0), 1, '', { a: 0, stiff: 60, from: { x: cx, y: y + ch / 2 } });
        const at = Array.from({ length: times }, (_, i) => p.at(`ml${m.at}.${i}`) || { x: cx, y: ym });
        p.raw((c) => { const env = (o, col, empty) => { c.save(); c.translate(o.x, o.y); c.scale(z, z); c.lineWidth = 1.7; c.strokeStyle = css(col, empty === 1 ? .5 : 1); c.fillStyle = css(blend(col, [18, 30, 43], .72)); if (empty) c.setLineDash([3.4, 3]); c.beginPath(); c.roundRect(-14, -9.5, 28, 19, 2.6); if (!empty) c.fill(); c.stroke(); if (!empty) { c.beginPath(); c.moveTo(-13, -8); c.lineTo(0, 2.6); c.lineTo(13, -8); c.stroke(); } c.restore(); }; if (!times) env({ x: cx, y: ym }, gone ? CORAL : GREY, gone ? 2 : 1); at.forEach((o) => env(o, over ? CORAL : [176, 202, 226])); });
        if (g.notes && times) p.word('nr' + m.at, cx, ym + 9.5 * z + (S ? 17 : 24), `nr ${m.at}`.slice(S ? 3 : 0), { size: S ? 14 : 15.5, align: 'center', color: PAPER });
      });
      /* what went wrong, said once for all that stand next to each other */
      const kind = (m) => (g.missed(m) ? 'never sent' : g.done.get(m.id) > 1 ? 'sent twice' : ''); for (let a = 0, b; a < list.length; a = b + 1) { const q = kind(list[a]); b = a; while (b + 1 < list.length && kind(list[b + 1]) === q) b++; if (!q) continue; const u = X(a) + gap, v = X(b + 1) - gap, yb = ym + 16 * z; p.raw((c) => { c.strokeStyle = css(CORAL); c.lineWidth = 2; c.beginPath(); c.moveTo(u, yb); c.lineTo(u, yb + 5); c.lineTo(v, yb + 5); c.lineTo(v, yb); c.stroke(); }); p.word('run' + a, (u + v) / 2, yb + (S ? 20 : 25), q, { size: S ? 15 : 18, weight: 750, align: 'center', color: CORAL }); }
      p.word('mails', S ? 5 : L, ym + 16 * z + (S ? 20 : 25) + (g.notes ? (S ? 16 : 14) : 0), g.notes ? 'Mails to Ada, each with a number' : 'Mails to Ada', { size: t });

      p.disc('bm', X(g.saved[0]), y, 1, '', { a: 0, stiff: 150 }); const o = p.at('bm') || { x: X(g.saved[0]) }, u = S ? 22 : 36, label = `saved: next is ${g.saved[0]}`, tw = p.text(label, t, 700); flag(p, 'bm', y - u, y + ch + 5, 1); p.word('saved', clamp(X(g.saved[0]), tw / 2 + 4, w - tw / 2 - 4), y - (S ? 58 : 92), label, { size: t, weight: 700, align: 'center', color: YELLOW, stiff: 150 }); p.raw((c) => { c.strokeStyle = css(YELLOW, .6); c.setLineDash([3, 4]); c.lineWidth = 1.5; c.beginPath(); c.moveTo(o.x, y - u - 3); c.lineTo(o.x, y - (S ? 53 : 85)); c.stroke(); });
      g.list.forEach((c) => {
        const own = g.owner[0] === c.name, down = !c.up; if (!own && down) { p.disc('c' + c.name, X(Math.min(9, x.stop)) + cw / 2, y - (S ? 40 : 66), head * .8, c.name, { bad: 1, dim: .4, size: S ? 13 : 15, weight: 800 }); const f = p.at('c' + c.name); p.raw((q) => { if (f) cross(q, f, head * .8); }); return; }
        const a = own ? X(Math.min(9.5, g.at[0])) + (g.at[0] > 9 ? 0 : cw / 2) : w - (S ? 20 : 56), b = own ? hy : S ? 16 : 34, say = !own ? 'waits' : down ? 'has fallen over' : c.job?.known ? 'already done, skipped' : c.job ? 'sends a mail' : ''; p.disc('c' + c.name, a, b, head, c.name, { on: c.job ? 1 : 0, bad: down ? 1 : 0, heat: c.job ? .35 : 0, size: S ? 13 : 16, weight: 800, thick: 3, stiff: 130 }); const f = p.at('c' + c.name) || { x: a, y: b };
        p.raw((q) => { if (own) { q.fillStyle = css(down ? CORAL : c.job ? YELLOW : GREY); q.beginPath(); q.moveTo(f.x - head * .42, f.y + head + 1); q.lineTo(f.x + head * .42, f.y + head + 1); q.lineTo(f.x, f.y + head * 1.42 + 1); q.fill(); } if (c.job) ringOf(q, f, head, c, c.job.known ? g.cost * .35 : g.cost); if (down) cross(q, f, head); });
        if (say && (!S || !own || c.job?.known)) { const wide = p.text(say, S ? 14 : 16), left = a + head + 12 + wide > w - 6 || !own; p.word('say' + c.name, left ? a - head - 10 : a + head + 10, b + 5, say, { size: S ? 14 : 16, align: left ? 'right' : 'left', color: down ? CORAL : PAPER, stiff: 130 }); }
      });
    }
    return scene;
  },
};
