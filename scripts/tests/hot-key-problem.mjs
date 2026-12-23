/* Hot keys: the formula of Redis against the examples of its manual, loads worked out by hand, and many names. */
import { crc16, slot, home, traffic, chosen, endings, parts, Programs } from '../../run/sims/hotkey.js';
import { dice } from '../../run/pen.js';

const sum = (l) => l.reduce((a, b) => a + b, 0), hold = (key, n) => { const c = {}; for (const e of endings()) { const h = home(`${key}:${e}`, n); c[h] = (c[h] || 0) + 1; } return Object.values(c); };
const many = Array.from({ length: 1500 }, (_, i) => hold(`post:${i}`, 10)), pro = (secs) => { const p = new Programs({ dice: dice(5) }); p.run(secs); return p; };
export default () => [
  ['CRC16 of "123456789", from the Redis manual', crc16('123456789').toString(16), '31c3'],
  ['CLUSTER KEYSLOT somekey, from the Redis manual', slot('somekey'), 11058],
  ['and foo{hash_tag}, bar{hash_tag}: only what is in the braces counts', [slot('foo{hash_tag}'), slot('bar{hash_tag}')], [2515, 2515]],
  ['10 servers: 50,000 + 50,000 / 10', traffic().busiest, 55000],
  ['20 servers: 50,000 + 50,000 / 20', traffic({ servers: 20 }).busiest, 52500],
  ['100 servers: 50,000 + 50,000 / 100', traffic({ servers: 100 }).busiest, 50500],
  ['one server can do 30,000, so 25,000 of 55,000 fail', traffic().fail, 25000],
  ['endings 0 to 9 of post:42 on ten servers: 2, 2, 3 and 3 copies', hold('post:42', 10).sort(), [2, 2, 3, 3]],
  ['three of ten copies: 5,000 + 3 x 5,000', traffic({ way: 'copies' }).busiest, 20000],
  ['the last digit moves a name by 0x1021, 0x2042, 0x3063 and so on, so 0, 4 and 8 stay within 264 numbers', [0, 4, 8].map((e) => Math.abs(slot(`post:42:${e}`) - slot('post:42:0')) <= 264), [true, true, true]],
  ['1,500 names on ten servers: the busiest one always has three copies', [Math.min(...many.map((l) => Math.max(...l))), Math.max(...many.map((l) => Math.max(...l)))], [3, 3]],
  ['and four to six servers have a copy, 4.5 on average', [Math.min(...many.map((l) => l.length)), Math.max(...many.map((l) => l.length)), Math.round(sum(many.map((l) => l.length)) / 150) / 10], [4, 6, 4.5]],
  ['chosen endings: one copy on each server, for 200 names', Array.from({ length: 200 }, (_, i) => new Set(chosen(`song:${i}`, 10).map((e) => home(`song:${i}:${e}`, 10))).size).every((n) => n === 10), true],
  ['a counter with ten copies: every server writes everything', traffic({ way: 'every' }).hot, Array(10).fill(50000)],
  ['in ten parts: a tenth each', traffic({ way: 'split' }).hot, Array(10).fill(5000)],
  ['the parts of 50,000 likes add up to 50,000', sum(parts(50000, 10, dice(4))), 50000],
  ['100 programs that remember for 1 second ask 100 times a second', [traffic({ way: 'near' }).sent, pro(10).fetches], [100, 1000]],
  ['after a change everybody has the new post within 1 second, and not before', (() => { const p = pro(5); p.write(); const a = p.old; p.run(.5); const b = p.old; p.run(.5); return [a, b > 30 && b < 70, p.old]; })(), [100, true, 0]],
  ['nothing gets lost, whatever is switched off', [[], [8], [8, 9], [0, 3, 8]].map((l) => Math.round(sum(traffic({ off: new Set(l) }).load))), [100000, 100000, 100000, 100000]],
  ['the famous key of a dead server goes to the next one', [traffic({ off: new Set([8]) }).at, traffic({ off: new Set([8]) }).busiest], [9, 60000]],
];
