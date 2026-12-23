/* Rows with many versions, by the rules of PostgreSQL. A change never overwrites: it writes its own number as the end of the old version
   and puts a new one into the table file. Only a transaction that writes gets a number (its xid), with its first write.
     from, to   PostgreSQL's xmin and xmax: who made this version, who ended it. 0: nobody
     snapshot   who was finished at that moment: every number below next, except the ones that were busy. at: how many had committed
     level      'moment': one snapshot for the whole transaction (repeatable read), 'each': a new one for every read (read committed)
   heapam_visibility.c: "Tuples deleted by XIDs >= OldestXmin ... we can't remove them, even if we see that the deleting transaction has committed" */
export class Mvcc {
  constructor(rows, first = 10) { this.next = first; this.state = {}; this.busy = new Set(); this.order = []; this.file = []; this.open = new Set(); this.made = 0; const t = this.begin(); for (const k in rows) this.put(t, k, rows[k]); this.commit(t); }
  begin(level = 'moment') { const t = { level, xid: 0, snap: null, state: 'open', waits: 0 }; this.open.add(t); return t; }
  number(t) { if (!t.xid) { t.xid = this.next++; this.state[t.xid] = 'open'; this.busy.add(t.xid); } return t.xid; }
  snapshot() { return { next: this.next, busy: [...this.busy], at: this.order.length }; }
  moment(t) { if (!t.snap || t.level === 'each') t.snap = this.snapshot(); return t.snap; }
  finished(s, xid) { return xid < s.next && !s.busy.includes(xid) && this.state[xid] === 'done'; }
  sees(s, v, me = 0) { return ((me && v.from === me) || this.finished(s, v.from)) && !(v.to && ((me && v.to === me) || this.finished(s, v.to))); }

  get versions() { return this.file.filter(Boolean); }
  put(t, key, value) { let slot = this.file.indexOf(null); if (slot < 0) slot = this.file.length; return (this.file[slot] = { id: ++this.made, key, value, from: this.number(t), to: 0, slot }); }
  read(t, key) { const s = this.moment(t); return this.versions.find((v) => v.key === key && this.sees(s, v, t.xid)) || null; }
  /* the version a writer has to end: the last one that counts */
  last(key, me = 0) { return this.versions.find((v) => v.key === key && (this.state[v.from] === 'done' || (me && v.from === me)) && !(v.to && (this.state[v.to] === 'done' || (me && v.to === me)))) || null; }
  /* { ok, was }, { waits: number of the one it waits for }, or { error } when somebody has changed the row since my moment */
  write(t, key, to) {
    const me = this.number(t), s = this.moment(t), v = this.last(key, me); if (v.to && v.to !== me && this.state[v.to] === 'open') { t.waits = v.to; return { waits: v.to }; } t.waits = 0;
    if (t.level === 'moment' && v.from !== me && !this.finished(s, v.from)) { this.abort(t); return { error: 'changed since my moment' }; }
    v.to = me; return { ok: this.put(t, key, typeof to === 'function' ? to(v.value) : to), was: v };
  }
  commit(t) { if (t.xid) { this.state[t.xid] = 'done'; this.busy.delete(t.xid); this.order.push(t.xid); } t.state = 'done'; this.open.delete(t); }
  abort(t) { if (t.xid) { this.state[t.xid] = 'undone'; this.busy.delete(t.xid); } t.state = 'undone'; t.waits = 0; this.open.delete(t); }

  /* ---------- cleaning up ---------- */
  dead(v) { return this.state[v.from] === 'undone' || (v.to > 0 && this.state[v.to] === 'done'); }
  /* the oldest number that somebody may still take for unfinished */
  get horizon() { let low = this.next; for (const t of this.open) { if (t.xid) low = Math.min(low, t.xid); if (t.snap) low = Math.min(low, t.snap.next, ...t.snap.busy); } return low; }
  loose(v, low = this.horizon) { return this.state[v.from] === 'undone' || (this.dead(v) && v.to < low); }
  /* can anybody see it, somebody who is reading or somebody who starts now? */
  seen(v, s = this.snapshot()) { return this.sees(s, v) || [...this.open].some((t) => t.snap && this.sees(t.snap, v, t.xid)); }
  free(v) { this.file[v.slot] = null; }
  vacuum() { const low = this.horizon, l = this.versions.filter((v) => this.loose(v, low)); l.forEach((v) => this.free(v)); return l.length; }
}
