/* The version store against values worked out by hand, and against a slow one that keeps a whole copy of the table for every commit. */
import { Mvcc } from '../../run/sims/mvcc.js';
import mvcc from '../../run/scenes/mvcc.js';
import { dice } from '../../run/pen.js';

const val = (db, t, k) => db.read(t, k)?.value ?? null;

/* random transactions: readers with one moment, writers that commit, give up or wait, and a broom now and then */
function wild(runs) {
  const r = dice(11), any = (l) => l[Math.floor(r() * l.length)], keys = ['a', 'b', 'c']; let wrong = 0, reads = 0, removed = 0, waits = 0, refused = 0;
  for (let n = 0; n < runs; n++) {
    const db = new Mvcc({ a: 100, b: 100, c: 100 }), readers = [], writers = []; let truth = { a: 100, b: 100, c: 100 };
    for (let k = 0; k < 160; k++) {
      const q = r();
      if (q < .15 && readers.length < 4) { const t = db.begin(); db.moment(t); readers.push({ t, copy: { ...truth } }); }
      else if (q < .22 && readers.length) db.commit(readers.splice(Math.floor(r() * readers.length), 1)[0].t);
      else if (q < .42 && writers.length < 3) { const t = db.begin(any(['moment', 'each'])); writers.push({ t, copy: { ...truth }, mine: {}, want: [any(keys), Math.floor(r() * 9) + 1] }); }
      else if (q < .72 && writers.length) { const w = any(writers), [key, d] = w.want, before = db.last(key), taken = before.to && before.to !== w.t.xid && db.state[before.to] === 'open', x = db.write(w.t, key, (v) => v + d);
        if (!!x.waits !== !!taken) wrong++; if (x.waits) waits++; else if (x.error) { refused++; if (w.t.level !== 'moment' || truth[key] === w.copy[key]) wrong++; writers.splice(writers.indexOf(w), 1); } else { const base = key in w.mine ? w.mine[key] : truth[key]; if (x.ok.value !== base + d) wrong++; w.mine[key] = base + d; w.want = [any(keys), 3]; } }
      else if (q < .85 && writers.length) { const w = writers.splice(Math.floor(r() * writers.length), 1)[0]; if (r() < .3) db.abort(w.t); else { db.commit(w.t); truth = { ...truth, ...w.mine }; } }
      else if (q < .95) removed += db.vacuum();
      for (const x of readers) for (const key of keys) { reads++; if (val(db, x.t, key) !== x.copy[key]) wrong++; } const t = db.begin(); for (const key of keys) if (val(db, t, key) !== truth[key]) wrong++; db.commit(t);
      if (new Set(db.versions.map((v) => v.slot)).size !== db.versions.length || db.versions.some((v) => db.file[v.slot] !== v)) wrong++;
    }
    readers.forEach((x) => db.commit(x.t)); writers.forEach((x) => db.abort(x.t)); db.vacuum(); if (db.versions.length !== 3) wrong++;
  } return [wrong, reads > 10000, removed > 300, waits > 50, refused > 20];
}

export default () => {
  const t = [];
  /* 500 from 10. 11 writes 400 */
  { const db = new Mvcc({ a: 500 }), R = db.begin(), W = db.begin('each'); const first = val(db, R, 'a'); db.write(W, 'a', 400); const mid = [val(db, R, 'a'), val(db, W, 'a'), val(db, db.begin(), 'a')]; db.commit(W); t.push(['before, during and after transaction 11', [first, ...mid, val(db, R, 'a'), val(db, db.begin(), 'a')], [500, 500, 400, 500, 500, 400]], ['the two versions', db.versions.map((v) => [v.value, v.from, v.to]), [[500, 10, 11], [400, 11, 0]]], ['a reader never gets a number', [R.xid, W.xid, db.next], [0, 11, 12]]); }
  /* a small number is not enough: 11 is older than 12, but it was still open when the reader came */
  { const db = new Mvcc({ a: 1, b: 1 }), A = db.begin('each'), B = db.begin('each'); db.write(A, 'a', 2); db.write(B, 'b', 2); db.commit(B); const R = db.begin(); const x = [val(db, R, 'a'), val(db, R, 'b')]; db.commit(A); t.push(['12 has committed, 11 has not', [...x, val(db, R, 'a'), R.snap.next, R.snap.busy], [1, 2, 1, 13, [11]]]); }
  /* taken back: nobody ever sees it, and vacuum may take it although a reader is open */
  { const db = new Mvcc({ a: 1 }), R = db.begin(); db.read(R, 'a'); const W = db.begin('each'); db.write(W, 'a', 2); db.abort(W); t.push(['a version that was taken back', [val(db, db.begin(), 'a'), db.vacuum(), db.versions.length], [1, 1, 1]]); }
  /* two writers: the second one waits, and what it gets depends on its level and on how the first one ends */
  const two = (level, end) => { const db = new Mvcc({ a: 500 }), A = db.begin('each'), B = db.begin(level); db.write(A, 'a', (v) => v - 100); const w = db.write(B, 'a', (v) => v - 50).waits; db[end](A); const r = db.write(B, 'a', (v) => v - 50); if (r.ok) db.commit(B); return [w, r.error ? 'error' : 'ok', val(db, db.begin(), 'a')]; };
  t.push(['read committed, the first commits', two('each', 'commit'), [11, 'ok', 350]], ['read committed, the first gives up', two('each', 'abort'), [11, 'ok', 450]], ['repeatable read, the first commits', two('moment', 'commit'), [11, 'error', 400]], ['repeatable read, the first gives up', two('moment', 'abort'), [11, 'ok', 450]]);
  /* one open reader, 1,000 changes of one row: 999 versions that nobody can see, and vacuum takes none */
  { const db = new Mvcc({ a: 0 }), R = db.begin(); db.read(R, 'a'); for (let i = 0; i < 1000; i++) { const W = db.begin('each'); db.write(W, 'a', i); db.commit(W); } const s = db.snapshot(), hidden = db.versions.filter((v) => !db.seen(v, s)).length, n = db.vacuum(); db.commit(R); t.push(['1,000 changes under an open reader', [hidden, n, db.vacuum(), db.versions.length, db.file.length], [999, 0, 1000, 1, 1001]]); }
  /* the mission: the total is wrong when the report has read exactly one of the two accounts before the payment commits */
  const M = mvcc.create({ ring() {} }).mission, R = ['anna', 'ben', 'cleo', 'dan']; let odd = 0, broken = 0; for (const when of [0, 1, 2, 3, 4]) for (const from of R) for (const to of R) { const x = M.check({ when, from, to }).ok, a = R.indexOf(from) < when, b = R.indexOf(to) < when; if (x === 'broken') broken++; if (x !== (from === to ? 'illegal' : a !== b ? 'broken' : 'same')) odd++; }
  t.push(['all 80 payments of the mission', [odd, broken], [0, 20]], ['60 random histories: wrong, enough reads, removed, waits, errors', wild(60), [0, true, true, true, true]]);
  return t;
};
