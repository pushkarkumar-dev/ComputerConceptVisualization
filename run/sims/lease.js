/* A lock with a time limit (a lease), workers that share it, and the file that it guards. Time is in seconds, one step is .05 s.
   No imports, no page: run(seconds) moves the time on. Nobody knows more than what he has been told: a worker that stands still
   reads nothing, and its timers stand still with it.

     const s = new Lease({ ttl: 10, plan: [{ who: 0, at: 2.5, freeze: 15 }] }); s.begin(0, 'C'); s.run(1); s.begin(1, 'D'); s.run(30); s.file // ['A', 'B', 'C'], and D is in s.lost

   one job of a worker    ask for the lock, read the whole file, work, add its item, write the whole file back, give the lock back
   the lock service       gives the lock to one worker at a time, with a number that only grows. After ttl seconds the lock is free again
   plan                   what happens to whom: { who, at, freeze: seconds } or { who, at, crash: 1 }
   check                  a worker asks "is it still mine?" right before it writes            slow   a write needs so many seconds more on its way
   renew                  a worker asks for more time while it runs
   fence                  the storage refuses a write with a number below the highest it has seen. 'write': it looks at the numbers of writes only,
                          'all': of reads too. Only then a late write cannot slip in between the read and the write of the next worker */
const STEP = .05;

export class Lease {
  constructor({ ttl = 10, trip = .5, work = 3, lock = true, fence = false, check = false, renew = false, slow = 0, file = ['A', 'B'], number = 33, workers = 2, retry = true, plan = [], from = 0 } = {}) {
    Object.assign(this, { ttl, trip, work, guarded: lock, fence, check, renew, slow, retry, plan: plan.map((p) => ({ ...p })) }); this.t = from; this.over = 0; this.ids = 0; this.next = number; this.messages = []; this.events = []; this.lost = []; this.refused = 0; this.saved = 0; this.early = 0;
    this.first = [...file]; this.file = [...file]; this.seen = 0; this.writer = null; this.lock = { holder: null, number: 0, until: 0, line: [] };
    this.workers = Array.from({ length: workers }, (_, id) => ({ id, up: true, frozen: 0, phase: 'idle', item: null, copy: null, number: 0, thinks: false, left: 0, box: [], again: 0 }));
  }
  say(kind, more) { this.events.push({ t: this.t, kind, ...more }); }
  send(kind, who, up, more = {}, extra = 0) { const long = this.trip + extra; this.messages.push({ id: this.ids++, kind, who, up, long, left: long, ...more }); }
  /* whom the lock belongs to, and who believes that it is his */
  get owner() { return this.lock.holder; }
  get both() { return this.workers.filter((w) => w.thinks).length > 1; }

  /* ---------- time ---------- */
  run(s) { this.over += s; while (this.over >= STEP - 1e-9) { this.over -= STEP; this.step(); } return this; }
  step() {
    this.t = Math.round((this.t + STEP) * 100) / 100; const here = []; for (const m of this.messages) if ((m.left -= STEP) <= 1e-9) here.push(m); if (here.length) { this.messages = this.messages.filter((m) => !here.includes(m)); for (const m of here) if (m.up) this.serve(m); else this.workers[m.who].box.push(m); }
    const l = this.lock; if (l.holder !== null && this.t >= l.until - 1e-9) { this.early++; this.say('expired', { who: l.holder, number: l.number }); l.holder = null; this.grant(); }
    for (const w of this.workers) { if (!w.up) continue; const stood = w.frozen > 0; if (stood) { w.frozen -= STEP; if (w.frozen > 1e-9) continue; w.frozen = 0; this.say('awake', { who: w.id }); } this.live(w, stood); }
    for (const p of this.plan) if (!p.done && this.t >= p.at - 1e-9) { p.done = 1; if (p.crash) this.crash(p.who); else if (p.freeze > 0) this.freeze(p.who, p.freeze); }
  }

  /* ---------- a worker ---------- */
  begin(id, item) { const w = this.workers[id]; w.item = item; w.copy = null; w.thinks = false; if (!this.guarded) { w.phase = 'read'; this.send('read', id, 1, { number: 0 }); return; } w.phase = 'wait'; this.send('lock?', id, 1); }
  live(w, stood) {
    const busy = w.phase === 'work' && !stood; for (const m of w.box.splice(0)) this.hear(w, m);
    if (busy && w.phase === 'work' && (w.left -= STEP) <= 1e-9) { if (!w.copy.includes(w.item)) w.copy = [...w.copy, w.item]; if (this.check) { w.phase = 'check'; this.say('asks', { who: w.id }); this.send('mine?', w.id, 1, { number: w.number }); } else this.write(w); }
    if (this.renew && w.thinks && (w.again -= STEP) <= 1e-9) { w.again = this.ttl / 3; this.send('more', w.id, 1, { number: w.number }); }
  }
  write(w) { w.phase = 'write'; this.say('sent', { who: w.id, items: w.copy }); this.send('write', w.id, 1, { items: w.copy, item: w.item, number: w.number }, this.slow && (this.slow.who ?? 0) === w.id ? this.slow.secs : 0); }
  hear(w, m) {
    if (m.kind === 'yours' && w.phase === 'wait') { w.thinks = true; w.number = m.number; w.phase = 'read'; w.again = this.ttl / 3; this.say('got', { who: w.id, number: m.number }); this.send('read', w.id, 1, { number: m.number }); }
    else if (m.kind === 'copy' && w.phase === 'read') { w.copy = [...m.items]; w.phase = 'work'; w.left = this.work; this.say('read', { who: w.id }); }
    else if (m.kind === 'yes' && w.phase === 'check') { this.say('told', { who: w.id }); this.write(w); }
    else if (m.kind === 'gone' && w.thinks && m.number === w.number) this.over_(w, 'gone');
    else if (m.kind === 'no' && w.phase === 'write') this.over_(w, 'no');
    else if (m.kind === 'ok' && w.phase === 'write') { this.saved++; w.phase = 'done'; w.thinks = false; w.copy = null; this.say('done', { who: w.id, item: w.item }); if (this.guarded) this.send('back', w.id, 1, { number: w.number }); }
  }
  /* it hears that the lock is not its own any more: its copy is old, so it begins again, or stops */
  over_(w, why) { w.thinks = false; w.copy = null; this.say('stale', { who: w.id, why }); if (this.retry) this.begin(w.id, w.item); else w.phase = 'done'; }

  /* ---------- the lock service and the storage. They never stand still ---------- */
  serve(m) {
    const l = this.lock, id = m.who, mine = l.holder === id && m.number === l.number;
    if (m.kind === 'lock?') { l.line.push(id); this.grant(); } else if (m.kind === 'mine?') this.send(mine ? 'yes' : 'gone', id, 0, { number: m.number }); else if (m.kind === 'more') { if (mine) { l.until = this.t + this.ttl; this.say('longer', { who: id }); } else this.send('gone', id, 0, { number: m.number }); }
    else if (m.kind === 'back') { if (mine) { l.holder = null; this.say('free', { who: id }); this.grant(); } }
    else if (m.kind === 'read') { if (this.fence === 'all') this.seen = Math.max(this.seen, m.number || 0); this.send('copy', id, 0, { items: [...this.file] }); }
    else if (m.kind === 'write') {
      if (this.fence && m.number < this.seen) { this.refused++; this.say('refused', { who: id, number: m.number, seen: this.seen }); this.send('no', id, 0); return; }
      if (this.fence) this.seen = Math.max(this.seen, m.number || 0); const gone = this.file.filter((i) => !m.items.includes(i)); this.file = [...m.items]; this.writer = id; this.say('wrote', { who: id, items: this.file, gone }); if (gone.length) { this.lost.push(...gone); this.say('lost', { who: id, gone, late: this.guarded && !mine }); } this.send('ok', id, 0);
    }
  }
  grant() { const l = this.lock; if (l.holder !== null || !l.line.length) return; l.holder = l.line.shift(); l.number = this.next++; l.until = this.t + this.ttl; this.say('grant', { who: l.holder, number: l.number }); this.send('yours', l.holder, 0, { number: l.number }); }

  /* ---------- what can happen to a worker ---------- */
  freeze(id, secs) { const w = this.workers[id]; if (!w.up) return; w.frozen = Math.max(w.frozen, secs); this.say('frozen', { who: id, secs }); }
  crash(id) { const w = this.workers[id]; if (!w.up) return; w.up = false; w.frozen = 0; w.box = []; w.thinks = false; w.copy = null; w.phase = 'dead'; this.say('crash', { who: id }); }
  start(id) { const w = this.workers[id]; if (w.up) return; w.up = true; w.phase = 'idle'; w.box = []; this.say('start', { who: id }); }
}
