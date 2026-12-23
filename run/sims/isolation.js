/* PostgreSQL and MySQL (InnoDB) in small: two transactions, every level, every order of their steps. What a statement may see, what it waits
   for and when it fails follows the manuals (postgresql.org/docs/current/transaction-iso.html, MySQL 8.4: InnoDB transaction isolation levels,
   locking, next-key locking). No picture in here, it runs in Node too. */
export const LEVELS = { pg: ['rc', 'rr', 'ser'], my: ['ru', 'rc', 'rr', 'ser'] };

export class Db {
  /* rows: { beds: 10, anna: 'on' }. Every row keeps its committed versions: v is the value, at is the number of the commit */
  constructor(kind, level, rows) { this.kind = kind; this.level = kind === 'pg' && level === 'ru' ? 'rc' : level; this.clock = 0; this.tx = {}; this.row = {}; for (const k in rows) this.row[k] = [{ v: rows[k], at: 0 }]; }
  begin(id) { return (this.tx[id] = { id, state: 'open', snap: null, now: null, mine: {}, locks: new Set(), share: new Set(), gaps: [], read: new Set(), ranges: [], in: new Set(), out: new Set(), got: {}, waits: null, doomed: 0, error: '', end: 1e9, changes: 0 }); }
  newest(k) { return this.row[k]?.at(-1)?.v; }
  asOf(k, at) { return this.row[k]?.findLast((x) => x.at <= at)?.v; }
  others(t) { return Object.values(this.tx).filter((o) => o !== t); }
  open(t) { return this.others(t).filter((o) => o.state === 'open'); }
  get strict() { return this.level === 'rr' || this.level === 'ser'; }

  /* the moment a statement looks at: read committed takes a new one for every statement, the levels above keep the first one */
  moment(t, locking) {
    if (!this.strict) return (t.now ??= this.clock); if (t.snap === null && (this.kind === 'pg' || !locking)) { t.snap = this.clock; t.fresh = 1; } return t.snap;
  }
  /* one statement. Gives { waits }, { error }, or what came out of it */
  step(id, op) {
    const t = this.tx[id] || this.begin(id); if (t.state !== 'open') return { idle: 1 }; t.fresh = 0; if (t.doomed) return this.fail(t, 'serial');
    const r = this[op.do](t, op); if (r.error) return r; if (r.waits) { t.waits = r.waits; return this.knot(t, op) || r; } t.waits = null; if (t.now !== null) { t.now = null; t.fresh = 1; } return { ...r, photo: t.fresh };
  }
  /* everybody waits for somebody in a circle: the one with the fewest changes has to go, or the one that closed the circle */
  knot(t, op) { const ring = [t]; let o = this.tx[t.waits]; while (o && o !== t && o.waits && !ring.includes(o)) { ring.push(o); o = this.tx[o.waits]; } if (o !== t) return null; const least = Math.min(...ring.map((x) => x.changes)), v = ring.find((x) => x.changes === least); if (v === t) return this.fail(t, 'deadlock'); this.fail(v, 'deadlock'); return this.step(t.id, op); }
  fail(t, why) { t.state = 'error'; t.error = why; t.waits = null; this.free(t); return { error: why }; }
  free(t) { t.mine = {}; t.locks.clear(); t.share.clear(); t.gaps = []; }
  holder(k, t, mode) { return this.open(t).find((o) => o.locks.has(k) || (mode === 'x' && o.share.has(k))); }

  read(t, op) { const r = this.fetch(t, op, [op.key]); if (r.waits || r.error) return r; const v = r.list[0]?.[1]; t.got[op.key] = v; return { ...r, value: v }; }
  count(t, op) { const r = this.fetch(t, op, null); if (r.waits || r.error) return r; t.got.n = r.list.length; return { ...r, value: r.list.length }; }
  /* list of [row, value]. keys: these rows, or all rows for which op.range(row) and op.where(value) hold */
  fetch(t, op, keys) {
    const { kind, level } = this, lock = op.lock ? 'x' : kind === 'my' && level === 'ser' ? 's' : '', names = (keys || Object.keys({ ...this.row, ...Object.assign({}, ...Object.values(this.tx).map((o) => o.mine)) }).filter((k) => op.range(k))), good = (v) => v !== undefined && (keys || op.where(v)), at = lock && kind === 'my' ? this.clock : level === 'ru' ? null : this.moment(t, lock);
    if (!lock) {
      const dirty = []; const list = names.map((k) => { if (k in t.mine) return [k, t.mine[k]]; if (level === 'ru') { const o = this.open(t).find((q) => k in q.mine); if (o) { dirty.push(k); return [k, o.mine[k]]; } return [k, this.newest(k)]; } return [k, this.asOf(k, at)]; }).filter(([, v]) => good(v)); const bad = this.watch(t, op, keys); return bad || { list, dirty, from: level === 'ru' ? 'live' : 'photo' };
    }
    const list = []; for (const k of names.filter((q) => q in t.mine || good(kind === 'pg' ? this.asOf(q, at) : this.newest(q)) || (kind === 'my' && this.holder(q, t, lock)))) {
      const o = this.holder(k, t, lock); if (o) return { waits: o.id, row: k }; const v = k in t.mine ? t.mine[k] : this.newest(k); if (kind === 'pg' && this.strict && !(k in t.mine) && this.row[k].at(-1).at > at) return this.fail(t, 'update'); (lock === 'x' ? t.locks : t.share).add(k); if (good(v)) list.push([k, v]);
    }
    if (kind === 'my' && this.strict && (!keys || !list.length)) t.gaps.push(op.range || ((k) => keys.includes(k))); return this.watch(t, op, keys) || { list, dirty: [], from: 'table', lock };
  }
  set(t, op) {
    if (op.when && !op.when(t.got)) return { skip: 1 }; const k = op.key, at = this.moment(t, 1), o = this.holder(k, t, 'x'); if (o) return { waits: o.id, row: k };
    if (this.kind === 'pg' && this.strict && !(k in t.mine) && this.row[k].at(-1).at > at) return this.fail(t, 'update'); const old = k in t.mine ? t.mine[k] : this.newest(k); t.locks.add(k); t.mine[k] = op.to(t.got, old); t.changes++; return this.touched(t, k, old) || { value: t.mine[k], row: k, from: 'table' };
  }
  add(t, op) {
    if (op.when && !op.when(t.got)) return { skip: 1 }; const k = op.key; this.moment(t, 1); const o = this.kind === 'my' && this.strict && this.open(t).find((q) => q.gaps.some((g) => g(k))); if (o) return { waits: o.id, row: k, gap: 1 };
    t.locks.add(k); t.mine[k] = op.to(t.got); t.changes++; return this.touched(t, k, undefined) || { value: t.mine[k], row: k, from: 'table' };
  }
  undo(t) { t.state = 'undone'; this.free(t); return { value: 'undone' }; }
  commit(t) {
    if (this.kind === 'pg' && this.level === 'ser') for (const near of t.in) if (near.state === 'open' && !near.doomed && [...near.in].some((far) => far === t || (far.state === 'open' && !far.doomed))) near.doomed = 1;
    if (t.changes) this.clock++; for (const k in t.mine) (this.row[k] ||= []).push({ v: t.mine[k], at: this.clock, by: t.id }); t.state = 'done'; t.end = this.clock; const rows = Object.keys(t.mine); this.free(t); return { value: 'done', rows };
  }

  /* serializable in PostgreSQL: remember who has read what. An arrow goes from the reader to the one that changed what it had read */
  get ssi() { return this.kind === 'pg' && this.level === 'ser'; }
  watch(t, op, keys) {
    if (!this.ssi) return null; if (keys) keys.forEach((k) => t.read.add(k)); else t.ranges.push(op);
    for (const o of this.others(t)) { const hit = (k, v) => (keys ? keys.includes(k) : op.range(k) && (op.where(v) || op.where(this.asOf(k, t.snap)))), wrote = o.state === 'open' ? Object.entries(o.mine) : o.state === 'done' && o.end > t.snap ? Object.entries(this.row).flatMap(([k, l]) => l.filter((x) => x.by === o.id && x.at > t.snap).map((x) => [k, x.v])) : []; if (wrote.some(([k, v]) => hit(k, v))) { const bad = this.arrow(t, o, t); if (bad) return bad; } } return null;
  }
  touched(t, k, old) { if (!this.ssi) return null; for (const o of this.others(t)) if ((o.state === 'open' || (o.state === 'done' && o.end > t.snap)) && (o.read.has(k) || o.ranges.some((g) => g.range(k) && (g.where(t.mine[k]) || (old !== undefined && g.where(old)))))) { const bad = this.arrow(o, t, t); if (bad) return bad; } return null; }
  /* in, middle, out: two arrows in a row, and the last one has committed first. Then the one that is speaking has to go */
  arrow(from, to, me) {
    from.out.add(to); to.in.add(from); const first = (o, ...l) => o.state === 'done' && l.every((x) => x.state === 'open' || o.end <= x.end); const bad = [...to.out].some((o) => first(o, from === o ? to : from, to)) || (to.state === 'done' && [...from.in].some((i) => first(to, i === to ? from : i, from))); return bad ? this.fail(me, 'serial') : null;
  }
}

/* ---------- what the two do ---------- */
const DOC = ['anna', 'ben', 'cleo'], doctors = { range: (k) => DOC.includes(k), where: (v) => v === 'on' }, bookings = { range: (k) => k === 'x' || k === 'y', where: (v) => !!v };
const read = (key = 'beds') => ({ do: 'read', key }), count = { do: 'count', ...doctors }, commit = { do: 'commit' }, undo = { do: 'undo' }, less = { do: 'set', key: 'beds', to: (g) => g.beds - 1 }, off = (key) => ({ do: 'set', key, when: (g) => g.n >= 2, to: () => 'off' }), book = (key) => ({ do: 'add', key, when: (g) => g.n === 0, to: () => 'booked' }), locked = (op) => ({ ...op, lock: 1 });
const ward = { beds: 10, anna: 'on', ben: 'on' };
/* every one has three steps for A and three for B, so there are 20 orders. wrong: what must not happen, whatever the order */
export const SCENES = {
  dirty: { rows: ward, a: [read(), less, undo], b: [read(), read(), commit], wrong: (r) => r.seen.b.includes(9) },
  changed: { rows: ward, a: [read(), less, commit], b: [read(), read(), commit], wrong: (r) => r.seen.b.length > 1 && r.seen.b[0] !== r.seen.b[1] },
  phantom: { rows: ward, a: [count, { do: 'add', key: 'cleo', to: () => 'on' }, commit], b: [count, count, commit], wrong: (r) => r.seen.b.length > 1 && r.seen.b[0] !== r.seen.b[1] },
  lost: { rows: ward, a: [read(), less, commit], b: [read(), less, commit], wrong: (r) => r.both && r.db.newest('beds') !== 8 },
  skew: { rows: ward, a: [count, off('anna'), commit], b: [count, off('ben'), commit], wrong: (r) => r.db.newest('anna') === 'off' && r.db.newest('ben') === 'off' },
  /* one statement that reads and writes in one go */
  atomic: { rows: ward, a: [{ do: 'set', key: 'beds', to: (g, old) => old - 1 }, commit], b: [{ do: 'set', key: 'beds', to: (g, old) => old - 1 }, commit], wrong: (r) => r.both && r.db.newest('beds') !== 8 },
  /* the same with SELECT ... FOR UPDATE */
  lostLock: { rows: ward, a: [locked(read()), less, commit], b: [locked(read()), less, commit], wrong: (r) => r.both && r.db.newest('beds') !== 8 },
  skewLock: { rows: ward, a: [locked(count), off('anna'), commit], b: [locked(count), off('ben'), commit], wrong: (r) => r.db.newest('anna') === 'off' && r.db.newest('ben') === 'off' },
  roomLock: { rows: {}, a: [locked({ do: 'count', ...bookings }), book('x'), commit], b: [locked({ do: 'count', ...bookings }), book('y'), commit], wrong: (r) => !!r.db.newest('x') && !!r.db.newest('y') },
};

/* one run: whoever is told to makes its next step. Who waits goes on by itself as soon as it can */
export class Run {
  constructor(scene, kind, level) { this.name = scene; this.scene = SCENES[scene]; this.db = new Db(kind, level, this.scene.rows); this.at = { a: 0, b: 0 }; this.want = { a: 0, b: 0 }; this.seen = { a: [], b: [] }; this.log = []; this.db.begin('a'); this.db.begin('b'); }
  tx(id) { return this.db.tx[id]; }
  over(id) { return this.tx(id).state !== 'open'; }
  get done() { return this.over('a') && this.over('b'); }
  get both() { return this.tx('a').state === 'done' && this.tx('b').state === 'done'; }
  get wrong() { return !!this.scene.wrong(this); }
  /* gives what happened: a list of { id, i, op, … }, the own step first, then the steps of the other one that could go on */
  next(id, quiet) {
    if (this.over(id)) return []; const t = this.tx(id); if (t.waits) { if (!quiet) this.want[id]++; return []; } return this.go(id);
  }
  go(id) {
    const i = this.at[id], op = this.scene[id][i], r = this.db.step(id, op), e = { id, i, op, ...r }, out = [e]; if (r.waits) { this.log.push(e); return out; } if (!r.error) { this.at[id]++; if (op.do === 'read' || op.do === 'count') this.seen[id].push(r.value); } this.log.push(e);
    const o = id === 'a' ? 'b' : 'a'; if (this.tx(o).error && !this.log.some((q) => q.id === o && q.error)) { const f = { id: o, i: this.at[o], op: this.scene[o][this.at[o]], error: this.tx(o).error }; this.log.push(f); out.push(f); }
    if (this.tx(o).waits && (r.error || op.do === 'commit' || op.do === 'undo')) { this.tx(o).waits = null; out.push(...this.go(o)); while (this.want[o] > 0 && !this.over(o) && !this.tx(o).waits) { this.want[o]--; out.push(...this.go(o)); } } return out;
  }
  all(order) { for (const c of order) this.next(c); return this; }
}

/* every order of n steps of A and m steps of B, as words: aaabbb first, bbbaaa last */
export const orders = (n = 3, m = 3) => (n + m ? [...(n ? orders(n - 1, m).map((w) => 'a' + w) : []), ...(m ? orders(n, m - 1).map((w) => 'b' + w) : [])] : ['']);
const known = {};
/* try all orders: [{ order, wrong, error, waited }] */
export function every(scene, kind, level) { return (known[`${scene} ${kind} ${level}`] ||= orders(SCENES[scene].a.length, SCENES[scene].b.length).map((order) => { const r = new Run(scene, kind, level).all(order); return { order, wrong: r.wrong, error: !!(r.tx('a').error || r.tx('b').error), waited: r.log.some((e) => e.waits), done: r.done }; })); }
export const bad = (scene, kind, level) => every(scene, kind, level).filter((r) => r.wrong).length;
