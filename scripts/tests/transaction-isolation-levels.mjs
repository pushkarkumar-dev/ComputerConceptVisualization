/* The two small databases against the published results (Hermitage by Martin Kleppmann, github.com/ept/hermitage, the manuals of PostgreSQL 19
   and MySQL 8.4) and against a count that knows nothing about databases: it only looks at who comes before whom in each of the 20 orders. */
import { Run, SCENES, LEVELS, every, bad, orders } from '../../run/sims/isolation.js';
import scene from '../../run/scenes/transaction-isolation-levels.js';

const FIVE = ['dirty', 'changed', 'phantom', 'lost', 'skew'], all = orders();
/* where the first, second and third step of A and of B stand in an order */
const at = (o) => { const p = { a: [], b: [] }; o.split('').forEach((c, i) => p[c].push(i)); return [...p.a, ...p.b]; }, tally = (f) => all.filter((o) => f(...at(o))).length;
const log = (s, k, l, o) => { const r = new Run(s, k, l).all(o); return r.log.map((e) => `${e.id}${e.i + 1}${e.waits ? ' waits' : e.error ? ` ${e.error}` : ''}`).join(', '); };

export default () => {
  const t = [];
  t.push(['20 orders, all different', [all.length, new Set(all).size, all[0], all[19]], [20, 20, 'aaabbb', 'bbbaaa']]);
  /* can it happen at all? dirty, changed, phantom, lost, skew */
  const can = (k, l) => FIVE.map((f) => (bad(f, k, l) ? 1 : 0)).join('');
  t.push(['PostgreSQL: read committed, repeatable read, serializable', LEVELS.pg.map((l) => can('pg', l)), ['01111', '00001', '00000']], ['MySQL: read uncommitted, read committed, repeatable read, serializable', LEVELS.my.map((l) => can('my', l)), ['11111', '01111', '00011', '00000']]);
  /* the same numbers, counted from the places of the steps alone. a1 reads, a2 writes, a3 commits or takes back */
  const serial = tally((a1, a2, a3, b1, b2, b3) => !(a3 < b1 || b3 < a1)), between = tally((a1, a2, a3, b1, b2) => b1 < a3 && a3 < b2);
  t.push(['orders that are not one after the other', serial, 18], ['commit between two reads', between, 3], ['read committed, by the places', ['pg', 'my'].map((k) => FIVE.map((f) => bad(f, k, 'rc'))), [[0, between, between, serial, serial], [0, between, between, serial, serial]]]);
  t.push(['read uncommitted, by the places', FIVE.map((f) => bad(f, 'my', 'ru')), [tally((a1, a2, a3, b1, b2) => (b1 > a2 && b1 < a3) || (b2 > a2 && b2 < a3)), tally((a1, a2, a3, b1, b2) => b1 < a2 && a2 < b2), tally((a1, a2, a3, b1, b2) => b1 < a2 && a2 < b2), tally((a1, a2, a3, b1, b2) => a1 < b2 && b1 < a2), tally((a1, a2, a3, b1, b2) => a1 < b2 && b1 < a2)]]);
  /* one order in detail, as in Hermitage: who waits, who gets which error */
  t.push(['lost update, PostgreSQL repeatable read', log('lost', 'pg', 'rr', 'ababab'), 'a1, b1, a2, b2 waits, a3, b2 update'], ['lost update, MySQL repeatable read', log('lost', 'my', 'rr', 'ababab'), 'a1, b1, a2, b2 waits, a3, b2, b3'], ['lost update, MySQL serializable', log('lost', 'my', 'ser', 'ababab'), 'a1, b1, a2 waits, b2 deadlock, a2, a3'], ['write skew, PostgreSQL serializable, both write first', log('skew', 'pg', 'ser', 'ababab'), 'a1, b1, a2, b2, a3, b3 serial'], ['write skew, PostgreSQL serializable, A commits first', log('skew', 'pg', 'ser', 'abaabb'), 'a1, b1, a2, a3, b2 serial'], ['write skew, MySQL serializable', log('skew', 'my', 'ser', 'ababab'), 'a1, b1, a2 waits, b2 deadlock, a2, a3']);
  /* one statement that reads and writes: never lost. Under repeatable read PostgreSQL answers with an error */
  t.push(['beds less one', ['pg', 'my'].flatMap((k) => LEVELS[k].map((l) => bad('atomic', k, l))), [0, 0, 0, 0, 0, 0, 0]]);
  /* SELECT FOR UPDATE: rows that exist are safe everywhere, a booking that does not exist yet is not, except behind the gap locks of MySQL */
  const lock = (s) => [['pg', 'rc'], ['pg', 'rr'], ['my', 'rc'], ['my', 'rr']].map(([k, l]) => (bad(s, k, l) ? 1 : 0)).join(''); t.push(['for update: doctors, beds, rooms', ['skewLock', 'lostLock', 'roomLock'].map(lock), ['0000', '0000', '1110']]);
  /* nothing hangs, and whoever is alone in time never gets an error */
  t.push(['every run comes to an end', Object.keys(SCENES).every((s) => ['pg', 'my'].every((k) => LEVELS[k].every((l) => every(s, k, l).every((r) => r.done)))), true], ['one after the other: no error, no waiting, nothing wrong', Object.keys(SCENES).every((s) => ['pg', 'my'].every((k) => LEVELS[k].every((l) => { const e = every(s, k, l); return [e[0], e.at(-1)].every((r) => !r.error && !r.waited && !r.wrong); }))), true]);
  /* at serializable every order that ends without an error gives what one after the other gives */
  const state = (r) => JSON.stringify(Object.keys(r.db.row).sort().map((k) => [k, r.db.newest(k)])); t.push(['serializable: the same table as one after the other', ['lost', 'skew', 'phantom'].every((s) => ['pg', 'my'].every((k) => { const fine = ['aaabbb', 'bbbaaa'].map((o) => state(new Run(s, k, 'ser').all(o))); return all.every((o) => { const r = new Run(s, k, 'ser').all(o); return !r.both || fine.includes(state(r)); }); })), true]);
  /* all 12 settings of the mission */
  const M = scene.create({ ring() {} }).mission, out = []; for (const what of ['skew', 'lost', 'room']) for (const kind of ['pg', 'my']) for (const level of ['rc', 'rr']) if (M.check({ what, kind, level }).ok === 'broken') out.push(`${what} ${kind} ${level}`); t.push(['what breaks the mission', out, ['room pg rc', 'room pg rr', 'room my rc']]);
  return t;
};
