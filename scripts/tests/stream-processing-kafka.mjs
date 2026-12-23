/* The small Kafka against the test values of the real one, against numbers worked out by hand, and against its own promises in random runs. */
import { Topic, Group, murmur2, partitionOf } from '../../run/sims/kafka.js';
import scene from '../../run/scenes/stream-processing-kafka.js';
import { dice } from '../../run/pen.js';

/* one partition with ten messages. The consumer falls over when `stop` of them are done, and another one joins */
function crash(o, stop) {
  const k = new Topic(1); for (let i = 0; i < 10; i++) k.add('Ada'); const g = new Group(k, { every: 4, cost: .5, notice: 1, ...o }).join('C1'); let gone = false;
  for (let i = 0; i < 1200; i++) { g.tick(1 / 60); if (!gone && g.at[0] === stop) { gone = true; g.crash('C1'); g.join('C2'); } } return [g.log.map((m) => m.at).join(''), g.twice, g.lost, g.saved[0]];
}
/* anything can happen: messages, consumers that come, go and fall over, a new partition */
function wild(first, notes, runs) {
  const r = dice(first === 'work' ? 5 : 8), bad = { owner: 0, share: 0, order: 0, lost: 0, twice: 0, ahead: 0 }; let done = 0, crashes = 0;
  for (let n = 0; n < runs; n++) {
    const k = new Topic(1 + Math.floor(r() * 5)), g = new Group(k, { first, notes, every: 1 + Math.floor(r() * 5), cost: .1 + r() * .3, notice: .4 + r() }), seen = new Map(); let name = 0; g.join('C0');
    for (let t = 0; t < 420; t++) {
      const q = r(), up = g.list.filter((c) => c.up); if (q < .3) k.add('key ' + Math.floor(r() * 40)); else if (q < .315 && g.list.length < 7) g.join('C' + ++name); else if (q < .325 && up.length > 1) g.leave(up[Math.floor(r() * up.length)].name); else if (q < .335 && up.length > 1) { g.crash(up[Math.floor(r() * up.length)].name); crashes++; } else if (q < .338 && k.parts.length < 7) { k.grow(k.parts.length + 1); g.share(); }
      g.tick(.05); const here = g.list.filter((c) => c.seen), load = here.map((c) => g.owns(c.name).length); if (g.owner.some((o) => !here.find((c) => c.name === o))) bad.owner++; if (Math.max(...load) - Math.min(...load) > 1) bad.share++;
      /* the first time a message is done, all before it in its partition have been done or passed */
      for (const m of g.log.splice(0)) { done++; const last = seen.get(m.p) ?? -1; if (m.at > last) { if (first === 'work' && m.at !== last + 1) bad.order++; seen.set(m.p, m.at); } else if (first === 'save') bad.order++; }
      if (first === 'work' && g.lost) bad.lost++; if ((first === 'save' || notes) && g.twice) bad.twice++; if (first === 'work' && g.saved.some((s, p) => s > g.at[p])) bad.ahead++;
    }
  }
  return [bad, done > 1000 * runs / 40, crashes > runs / 3];
}

export default () => {
  const none = { owner: 0, share: 0, order: 0, lost: 0, twice: 0, ahead: 0 }, k = new Topic(3); for (const w of ['Ada', 'Ben', 'Fay', 'Dan', 'Hugo', 'Gita']) k.add(w); const four = new Group(k).join('C1', 'C2', 'C3', 'C4'), two = new Group(k).join('C1', 'C2');
  const M = scene.create({ ring() {} }).mission, who = ['Ada', 'Ben', 'Fay', 'Dan', 'Hugo', 'Gita'], moves = who.filter((w) => partitionOf(w, 3) !== partitionOf(w, 4)), broken = []; for (const w of who) for (let lag = 0; lag <= 6; lag++) if (M.check({ who: w, lag }).ok === 'broken') broken.push(w + lag);
  return [
    ['the hash against the values in UtilsTest.java of Kafka', ['21', 'foobar', 'a-little-bit-long-string', 'a-little-bit-longer-string', 'lkjh234lh9fiuh90y23oiuhsafujhadof229phr9h19h89h8', 'abc'].map(murmur2), [-973932308, -790332482, -985981536, -1486304829, -58897971, 479470107]],
    ['customers in three partitions', who.map((w) => partitionOf(w, 3)), [0, 1, 2, 0, 1, 2]],
    ['customers in four partitions', who.map((w) => partitionOf(w, 4)), [3, 1, 3, 2, 3, 2]],
    ['three partitions, four consumers: the fourth has none', ['C1', 'C2', 'C3', 'C4'].map((c) => four.owns(c).length), [1, 1, 1, 0]],
    ['three partitions, two consumers', ['C1', 'C2'].map((c) => two.owns(c).length).sort().join(), '1,2'],
    ['work first, saved at 4, crash after 6: 4, 5 and 6 come again', crash({ first: 'work' }, 7), ['0123456456789', 3, 0, 10]],
    ['save first, saved at 8, crash after 4: 5, 6 and 7 are never done', crash({ first: 'save' }, 5), ['0123489', 0, 3, 10]],
    ['work first with notes: nothing twice, nothing lost', crash({ first: 'work', notes: true }, 7), ['0123456789', 0, 0, 10]],
    ['saved after every message: a crash between two messages repeats nothing', crash({ first: 'work', every: 1 }, 7), ['0123456789', 0, 0, 10]],
    ['60 random runs, work first: one owner, even shares, in order, nothing lost', wild('work', false, 60), [none, true, true]],
    ['60 random runs, save first: nothing twice', wild('save', false, 60), [none, true, true]],
    ['60 random runs, work first with notes: nothing lost, nothing twice', wild('work', true, 60), [none, true, true]],
    /* the new message is done 2.4 seconds after the start, the old one after 0.9 seconds for itself and each one before it: later from two on */
    ['mission: broken for everybody who moves, from two waiting messages on', broken, moves.flatMap((w) => [2, 3, 4, 5, 6].map((n) => w + n))],
    ['mission: four of six customers move', moves, ['Ada', 'Fay', 'Dan', 'Hugo']],
  ];
};
