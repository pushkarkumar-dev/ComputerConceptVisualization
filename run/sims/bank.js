/* One account, two cash machines and a line between them. Time is in milliseconds, exact to the event: a message that is sent at t arrives at
   t + ms. On a normal day a machine asks the other side before it pays (ask), or it pays at once and tells it later. When the line is broken
   it follows its plan: pay | limit | refuse | wait, or one for each side: [left, right]. The left side keeps the order, so two payments never pass each other unseen. */
export class Bank {
  constructor({ start = 100, ms = 40, ask = true, plan = 'pay', limit = 40, line = true, five = false } = {}) {
    Object.assign(this, { t: 0, start, ms, ask, plan, limit, line, five, air: [], jobs: [], owed: [], events: [], cutAt: line ? null : 0 });
    this.sides = [0, 1].map((i) => ({ i, seen: start, alone: 0 }));
  }
  get truth() { return this.start - this.jobs.reduce((a, j) => a + (j.got || 0), 0); }
  /* does everybody know everything? */
  get known() { return this.line && !this.air.length && !this.jobs.some((j) => ['asks', 'waits'].includes(j.state)) && this.sides.every((q) => q.seen === this.truth); }
  get busy() { return this.air.length > 0 || this.jobs.some((j) => j.state === 'asks'); }
  last(i) { return this.jobs.filter((j) => j.side === i).at(-1); }

  take(side, want) { const j = { id: this.jobs.length, side, want, got: 0, at: this.t, state: 'asks', on: [0, 0], votes: [], wait: 0 }; this.jobs.push(j); this.events.push({ kind: 'come', side, j }); this.start1(j); return j; }
  start1(j) {
    if (this.five) { [0, 1, 2, 3, 4].forEach((k) => { const far = (k < 2 ? 0 : 1) !== j.side; if (!far || this.line) this.send({ kind: 'vote', from: j.side, k, j, ms: far ? this.ms : 6, far }); }); return; }
    if (!this.line) { this.alone(j); return; } if (!this.ask) { if (this.sides[j.side].seen >= j.want) this.settle(j, j.want); else this.refuse(j, 'short'); return; }
    if (j.side === 0) { j.held = 0; if (this.free() < j.want) { this.refuse(j, 'short'); return; } j.held = 1; } this.send({ kind: 'ask', from: j.side, to: 1 - j.side, j, ms: this.ms });
  }
  /* what the left side can still give away: not what somebody else has asked for already */
  free() { return this.sides[0].seen - this.jobs.reduce((a, j) => a + (j.held && j.state === 'asks' && !j.on[0] ? j.want : 0), 0); }
  /* without the other side */
  alone(j) {
    const s = this.sides[j.side], p = Array.isArray(this.plan) ? this.plan[j.side] : this.plan; if (p === 'wait') { j.state = 'waits'; return; } if (p === 'refuse') { this.refuse(j, 'alone'); return; }
    const most = p === 'limit' ? Math.min(j.want, Math.max(0, this.limit - s.alone)) : j.want, got = Math.min(most, s.seen + j.on[j.side]) < most ? 0 : most; if (!got) { this.refuse(j, p === 'limit' && s.alone >= this.limit ? 'alone' : 'short'); return; } s.alone += got; this.settle(j, got);
  }
  /* both sides have to know what was paid: here at once, over there by message */
  settle(j, got) { this.even(j, got); this.done(j, got, 'paid'); }
  refuse(j, why) { this.even(j, 0); this.done(j, 0, 'refused', why); }
  even(j, got) { const o = 1 - j.side; this.sides[j.side].seen -= got - j.on[j.side]; j.on[j.side] = got; const d = got - j.on[o]; if (d) { j.on[o] = got; const m = { kind: 'tell', from: j.side, to: o, amount: d, j, ms: this.ms }; if (this.line) this.send(m); else this.owed.push(m); } }
  send(m) { this.air.push({ ...m, sent: this.t, due: this.t + m.ms }); }
  arrive(m) {
    const j = m.j, s = this.sides[m.to];
    if (m.kind === 'tell') { if (m.sync) s.seen = this.truth; else s.seen -= m.amount; this.events.push({ kind: 'told', side: m.to }); return; }
    if (m.kind === 'vote') { this.send({ kind: 'yes', from: j.side, k: m.k, j, ms: m.ms, far: m.far }); return; }
    if (m.kind === 'yes') { if (j.state !== 'asks') return; j.votes.push(m.k); if (j.votes.length === 3) this.agreed(j); else this.giveUp(j); return; }
    if (j.state !== 'asks') return;
    if (m.kind === 'ask') { if (m.to === 0 && this.free() + j.on[0] < j.want) { this.send({ kind: 'no', from: 0, to: 1, j, ms: this.ms }); return; } s.seen -= j.want - j.on[m.to]; j.on[m.to] = j.want; this.send({ kind: 'ok', from: m.to, to: j.side, j, ms: this.ms }); return; }
    if (m.kind === 'ok') this.settle(j, j.want); else this.refuse(j, 'short');
  }
  run(ms) {
    const end = this.t + ms; for (;;) { const m = this.air.filter((q) => q.due <= end + 1e-9 && !(q.lost && q.due > end)).sort((a, b) => a.due - b.due)[0]; if (!m) break; this.air.splice(this.air.indexOf(m), 1); this.t = Math.max(this.t, m.due); if (!m.lost) this.arrive(m); }
    this.t = end; for (const j of this.jobs) if (j.state === 'waits' || j.state === 'asks') j.wait = this.t - j.at;
    return this;
  }
  /* three of five have said yes. Two groups of three always share a computer, so among these three somebody knows the newest balance */
  agreed(j) {
    if (this.truth < j.want) { this.done(j, 0, 'refused', 'short'); return; } this.done(j, j.want, 'paid'); for (const q of this.sides) if (q.i === j.side || this.line) q.seen = this.truth;
  }
  giveUp(j) { if (this.five && j.state === 'asks' && !this.air.some((m) => m.j === j)) this.done(j, 0, 'refused', 'alone'); }
  done(j, got, state, why) { Object.assign(j, { got, state, why, wait: Math.max(1, this.t - j.at), done: this.t }); this.events.push({ kind: state, side: j.side, j }); }
  /* what is on the line is lost. A machine that was waiting for an answer goes on by its plan */
  cut() {
    if (!this.line) return; this.line = false; this.cutAt = this.t; const lost = this.air.filter((m) => m.kind === 'vote' || m.kind === 'yes' ? m.far : 1); this.air = this.air.filter((m) => !lost.includes(m)); this.events.push({ kind: 'cut' });
    for (const m of lost) if (m.kind === 'tell' && !this.five) this.owed.push({ kind: 'tell', from: m.from, to: m.to, amount: m.amount, j: m.j, ms: m.ms }); for (const j of this.jobs) if (j.state === 'asks') { if (this.five) this.giveUp(j); else this.alone(j); }
  }
  mend() { if (this.line) return; this.line = true; this.sides.forEach((s) => { s.alone = 0; }); this.events.push({ kind: 'mend' }); if (this.five) for (const q of this.sides) if (q.seen !== this.truth) this.send({ kind: 'tell', sync: 1, from: 1 - q.i, to: q.i, amount: q.seen - this.truth, j: null, ms: this.ms }); for (const m of this.owed.splice(0)) this.send({ ...m, ms: this.ms }); for (const j of this.jobs) if (j.state === 'waits') { j.state = 'asks'; this.start1(j); } }
}

/* a hundred days: 100 in the account, Ana wants 80 on the left, Ben wants 80 on the right, and they come within 60 ms of each other */
export function hundred(o) {
  const r = { below: 0, sent: 0, short: 0, wait: 0, worst: 0 }; for (let k = 0; k < 100; k++) { const s = new Bank(o), gap = -59.4 + k * 1.2, first = gap < 0 ? 1 : 0; s.take(first, 80); s.run(Math.abs(gap)); s.take(1 - first, 80); s.run(1000); if (s.truth < 0) r.below++; r.worst = Math.min(r.worst, s.truth); for (const j of s.jobs) { if (j.state === 'refused') r[j.why === 'alone' ? 'sent' : 'short']++; if (j.state === 'waits') r.sent++; r.wait += j.wait / 200; } } return r;
}

/* three computers keep the balance, and a new one is on its way: it reaches A after 10 ms, B and C after `slow`. A reader asks two of them, each
   way takes 10 ms, and believes the newer answer. The second reader starts when the first one is done. back: the first one brings what it has read to two of them before it answers */
export function twoReaders({ one = 'AB', two = 'AB', slow = 120, back = false } = {}) {
  const has = { A: 10, B: slow, C: slow }, read = (start, who) => { const got = [...who].map((c) => has[c] <= start + 10 + 1e-9); return { start, look: start + 10, end: start + 20, got, fresh: got.some(Boolean) }; };
  const a = read(20, one); if (back && a.fresh) { for (const c of one) has[c] = Math.min(has[c], a.end + 10); a.end += 20; } const b = read(a.end + 10, two); return { a, b, has, backwards: a.fresh && !b.fresh };
}
