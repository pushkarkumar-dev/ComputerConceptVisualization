/* Load shedding: the same shop, written a second time with a clock that ticks 600 times a second, and values worked out by hand. */
import { Shop, level, longest } from '../../run/sims/shed.js';
import scene from '../../run/scenes/load-shedding.js';

/* nothing clever: in every tick, first whoever is ready leaves, then somebody may come, then free counters take the next one */
function slow({ rate, secs, room = 1e9, order = 'old', no = 0, vip = 0, keep = 0 }) {
  const T = 600, every = T / rate, work = T / 2, wait = 2 * T, desk = Array(5).fill(null), line = [], nos = [], c = { came: 0, ok: 0, late: 0, no: 0, pay: 0 };
  const serve = () => { for (let i = 0; i < 5; i++) if (!desk[i]) { if (nos.length) { nos.shift(); desk[i] = { left: no * T, no: 1 }; } else if (line.length) { const at = order === 'new' ? line.pop() : line.shift(); desk[i] = { left: work, at }; } } };
  for (let t = 0; t <= secs * T; t++) {
    for (let i = 0; i < 5; i++) { const d = desk[i]; if (d && --d.left === 0) { if (!d.no) c[t - d.at <= wait ? 'ok' : 'late']++; desk[i] = null; } } serve();
    if (t % every === 0) { const pays = vip && c.came % vip === vip - 1, full = line.length >= room - (pays ? 0 : keep), free = desk.includes(null) && !line.length && !nos.length; c.came++; if (full && !free) { c.no++; if (pays) c.pay++; if (no) nos.push(1); } else line.push(t); serve(); }
  } return [c.came, c.ok, c.late, c.no, c.pay];
}
const quick = ({ secs, ...o }) => { const s = new Shop(o).to(secs); return [s.sum.came, s.sum.ok, s.sum.late, s.sum.no, s.pay.no]; };
/* every customer is somewhere, once: and nobody is served by two */
function lost(o) { const s = new Shop({ ...o, chance: 1, seed: 7 }); let bad = 0; for (let i = 0; i < 200; i++) { s.run(.173); const in5 = s.at.filter((j) => j && !j.no).length; if (s.sum.came !== s.sum.ok + s.sum.late + s.sum.no + s.sum.held + s.sum.swept + s.line.length + in5) bad++; if (s.line.length > (o.room ?? 1e9) || s.busy > 5) bad++; if (s.line.length && s.at.includes(null)) bad++; } return bad; }

export default () => {
  const t = [], M = scene.create({ ring() {} }).mission;
  for (const o of [{ rate: 8, secs: 20 }, { rate: 12, secs: 30 }, { rate: 12, secs: 30, room: 10 }, { rate: 20, secs: 30, room: 10 }, { rate: 20, secs: 30, room: 10, no: .25 }, { rate: 12, secs: 30, room: 10, no: .25 }, { rate: 15, secs: 20, order: 'new' }, { rate: 20, secs: 30, room: 10, vip: 4 }, { rate: 20, secs: 30, room: 10, vip: 4, keep: 4 }, { rate: 30, secs: 20, room: 15 }]) t.push([`counted by a second shop: ${JSON.stringify(o)}`, quick(o), slow(o)]);
  t.push(['5 counters, half a second each: 10 a second', [level(10), level(8), level(4)], [10, 8, 4]], ['above that, nobody is in time', [level(11), level(12), level(24)], [0, 0, 0]]);
  t.push(['a line of 15: (2 - 0.5) x 10', longest(new Shop()), 15], ['15 places are fine, 16 are too many', [level(12, { room: 15 }), level(12, { room: 16 })], [10, 0]]);
  const s = new Shop({ rate: 8 }).to(5); s.set({ rate: 12 }).to(65); t.push(['one minute with 2 too many leaves 120', s.line.length, 120]);
  t.push(['a line of 120 minus 2 a second needs 52.5 seconds until 15 are left', (120 - 15) / 2, 52.5]); s.set({ rate: 8 }).to(65 + 52); t.push(['until then nobody is in time', s.last().ok, 0]); s.to(65 + 57); t.push(['soon after that all are, and it still works at full speed', s.last().ok, 10]); s.to(65 + 62); t.push(['after 60 seconds the line is empty: 120 minus 2 a second', [s.last().ok, s.line.length], [8, 0]]);
  t.push(['a no for half of the work: 20 of them are 5 counters', [20 * .25, level(20, { room: 10, no: .25 })], [5, 0]], ['with a free no: 10', level(20, { room: 10 }), 10]);
  for (const o of [{ rate: 9 }, { rate: 14 }, { rate: 14, room: 10 }, { rate: 14, room: 10, order: 'new', sweep: true }, { rate: 25, room: 20, no: .25 }]) t.push([`nobody gets lost: ${JSON.stringify(o)}`, lost(o), 0]);
  const hold = new Shop({ rate: 40, room: 10, no: .1, clients: 'hold' }).to(60), push = new Shop({ rate: 40, room: 10, no: .1 }).to(60); t.push(['clients that hold back get more answers', hold.sum.ok > push.sum.ok * 10, true]);
  t.push(['the mission: a short rush holds, a long one breaks', [M.check({ secs: 3, room: 40 }).ok, M.check({ secs: 10, room: 40 }).ok, M.check({ secs: 30, room: 15 }).ok], ['same', 'broken', 'same']]);
  return t;
};
