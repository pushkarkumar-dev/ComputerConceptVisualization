/* A phone, a shop and an account. The phone sends "pay 50", and the shop works through its plan, line by line. Messages can get lost,
   and the shop can crash between two lines. What is written in ink stays. What is in pencil (a transaction that is still open) is gone after a crash.
   It goes from event to event, so 1,000 orders take a few milliseconds. No picture in here: the scene draws it, and Node can test it. */
import { dice } from '../pen.js';

/* what the shop does for one request, in this order. look: is this key in the book? note: write it down. take: move the money. say: answer the phone.
   [ and ]: what stands between them becomes permanent in one moment. ask, keep: the money moves at a bank, and its answer is saved.
   guess is a shop without keys: it looks for the same customer with the same amount */
export const PLANS = { bare: ['take', 'say'], key: ['look', 'note', 'take', 'say'], money: ['look', 'take', 'note', 'say'], both: ['look', '[', 'note', 'take', ']', 'say'], bank: ['look', 'note', 'ask', 'keep', 'say'], guess: ['look', 'take', 'note', 'say'] };
const HOOKS = ['onsend', 'onlost', 'onhear', 'onfind', 'onmiss', 'onnote', 'ontake', 'oncommit', 'onwait', 'oncrash', 'onup', 'onquiet', 'onorder', 'onbank'];

export class Shop {
  /* once: the book takes a key only once. fresh: the app makes a new key for every try. keep: hours until a key is thrown away. memory: hours in which "guess" takes the same for the same.
     loss: share of messages that get lost. crash: share of requests in which the shop crashes. auto: orders by itself, one after the other, and tries again until it hears an answer */
  constructor(o = {}) {
    Object.assign(this, { plan: 'bare', op: .4, fly: .55, patience: 3.2, rest: .5, sleep: 1, once: null, fresh: 0, keep: Infinity, memory: Infinity, loss: 0, crash: 0, auto: 0, seed: 1 }, o); this.once ??= this.plan === 'both' || this.plan === 'bank';
    this.t = 0; this.day = 0; this.ids = 0; this.roll = dice(this.seed); this.msgs = []; this.work = []; this.rows = []; this.pays = []; this.orders = []; this.knows = []; this.tally = []; this.upAt = Infinity; this.up = true; this.trap = null; this.lose = null; this.next = this.auto ? this.t : Infinity; for (const h of HOOKS) this[h] ??= () => {};
  }
  get lines() { return PLANS[this.plan]; }
  /* a random key: 12 signs, so that two of them are never the same by chance. The picture shows the first four */
  name() { let s = ''; do { s = ''; for (let i = 0; i < 12; i++) s += '0123456789abcdef'[Math.floor(this.roll() * 16)]; } while (!/\d/.test(s.slice(0, 4)) || !/[a-f]/.test(s.slice(0, 4))); return s; }

  /* ---------- the phone ---------- */
  order(o = {}) { const q = { n: this.count = (this.count || 0) + 1, who: 'Anna', amount: 50, tries: 0, state: 'new', deadline: Infinity, again: 0, ...o }; q.key ??= this.name(); this.orders.push(q); this.onorder(q); return q; }
  send(o, { key, amount, lost } = {}) {
    o.tries++; if (this.fresh && o.tries > 1 && key === undefined) o.key = this.name(); if (!o.done) { o.state = 'waiting'; o.deadline = this.t + this.patience; }      // a late repeat of an order that is over: nobody waits for its answer
    this.post({ kind: 'pay', to: 'shop', o, no: o.tries, key: key ?? o.key, amount: amount ?? o.amount, who: o.who }, lost); return o;
  }
  post(m, lost) { if (lost === undefined) { if (this.lose === m.kind) { lost = true; this.lose = null; } else lost = m.to !== 'bank' && m.kind !== 'said' && this.loss > 0 && this.roll() < this.loss; } const secs = m.to === 'bank' || m.kind === 'said' ? this.fly * .75 : this.fly; Object.assign(m, { id: ++this.ids, lost: !!lost, at: this.t, secs, end: this.t + secs * (lost ? .55 : 1) }); this.msgs.push(m); this.onsend(m); return m; }
  hear(o, what, again) {
    if (o.done) return; o.state = what; o.again = again; o.deadline = what === 'not ready' && this.auto ? this.t + this.op * 2 : Infinity; this.onhear(o, what, again);
    if (this.auto && what !== 'not ready') { o.done = 1; this.next = this.t + this.rest; }
  }
  /* orders by themselves: the last but one is over for good, so count its notes and forget it */
  another() { this.next = Infinity; const o = this.orders.at(-2); if (o) { this.tally.push({ n: o.n, taken: this.taken(o), tries: o.tries }); this.rows = this.rows.filter((k) => k.o > o.n); this.pays = this.pays.filter((k) => k.o > o.n); } this.send(this.order()); if (this.orders.length > 40) this.orders.splice(0, 20); }
  quiet(o) { o.deadline = Infinity; o.state = 'silent'; this.onquiet(o); if (this.auto) this.send(o); }

  /* ---------- a message arrives ---------- */
  land(m) {
    this.msgs.splice(this.msgs.indexOf(m), 1); if (m.lost) { this.onlost(m); return; }
    if (m.to === 'phone') { this.hear(m.o, m.what, m.again); return; }
    if (m.to === 'bank') { const known = this.knows.includes(m.key); if (!known) { this.knows.push(m.key); this.pays.push({ id: ++this.ids, o: m.o.n, amount: m.amount, pencil: 0 }); } this.onbank(m, known); this.post({ kind: 'said', to: 'shop', w: m.w, o: m.o, key: m.key, what: 'paid' }); return; }
    if (!this.up) { this.onlost(m); return; } if (m.kind === 'said') { const w = this.work.find((k) => k.id === m.w); if (w) this.step(w); return; }
    const w = { id: ++this.ids, no: m.no, o: m.o, key: m.key, amount: m.amount, who: m.who, i: -1, end: Infinity, wait: 0, what: 'paid', again: 0 }; if (this.crash) { const l = this.lines.length - 1; w.doom = this.roll() < this.crash ? Math.floor(this.roll() * (l + 1)) - 1 : null; } this.work.push(w); if (w.doom === -1) this.fall('', w); else this.step(w);
  }

  /* ---------- the shop, line by line ---------- */
  step(w) { w.i++; const op = this.lines[w.i]; if (op === '[') { w.open = 1; if (w.doom === w.i) this.fall(op, w); else this.step(w); return; } w.end = op === 'ask' ? Infinity : this.t + this.op * (op === 'say' ? .5 : 1); if (op === 'ask') this.post({ kind: 'ask', to: 'bank', w: w.id, o: w.o, key: w.key, amount: w.amount }); }
  row(w) { return this.plan === 'guess' ? this.rows.find((r) => r.who === w.who && r.amount === w.amount && this.day - r.day <= this.memory + 1e-9) : this.rows.find((r) => !r.pencil && r.key === w.key); }
  /* the key is known: other data under the same key are refused. "started" and nobody at work on it: go on where the crash was */
  found(w, r) {
    r.seen = this.t; this.onfind(w, r); this.rows = this.rows.filter((k) => k.pencil !== w.id); this.pays = this.pays.filter((k) => k.pencil !== w.id); w.open = 0;
    if (this.plan !== 'guess' && r.amount !== w.amount) w.what = 'refused'; else if (r.state !== 'started') w.again = 1; else if (this.work.some((k) => k !== w && k.key === w.key && k.i > 0)) w.what = 'not ready'; else { w.i = this.lines.indexOf('ask') - 1; this.step(w); return; } w.i = this.lines.length - 2; this.step(w);
  }
  finish(w) {
    const op = this.lines[w.i]; w.end = Infinity;
    if (op === 'look') { const r = this.row(w); if (r) { this.found(w, r); return; } this.onmiss(w); }
    if (op === 'note') {
      if (this.once) { const r = this.rows.find((k) => k.key === w.key); if (r?.pencil) { w.wait = r.pencil; this.onwait(w); return; } if (r) { this.found(w, r); return; } }
      this.rows.push({ id: ++this.ids, key: w.key, who: w.who, amount: w.amount, state: this.plan === 'bank' ? 'started' : 'paid', pencil: w.open ? w.id : 0, day: this.day, o: w.o.n }); this.onnote(w);
    }
    if (op === 'take') { this.pays.push({ id: ++this.ids, o: w.o.n, amount: w.amount, pencil: w.open ? w.id : 0 }); this.ontake(w); }
    if (op === ']') { for (const k of [...this.rows, ...this.pays]) if (k.pencil === w.id) k.pencil = 0; w.open = 0; this.oncommit(w); this.wake(w.id); }
    if (op === 'keep') { this.rows.find((k) => k.key === w.key).state = 'paid'; this.onnote(w); }
    if (op === 'say') { this.work.splice(this.work.indexOf(w), 1); this.post({ kind: 'say', to: 'phone', o: w.o, what: w.what, again: w.again, key: w.key }); return; }
    if (w.doom === w.i || (this.trap && this.trap === op)) { this.trap = null; this.fall(op, w); return; } this.step(w);
  }
  wake(id) { for (const k of this.work.filter((q) => q.wait === id)) { k.wait = 0; k.end = this.t; } }
  fall(after = '', w = null) { this.up = false; this.upAt = this.t + this.sleep; this.rows = this.rows.filter((k) => !k.pencil); this.pays = this.pays.filter((k) => !k.pencil); const lost = this.work; this.work = []; this.oncrash(after, w, lost); }
  leap(hours) { this.day += hours; this.rows = this.rows.filter((r) => this.day - r.day < this.keep); }

  run(dt) {
    const end = this.t + dt;
    for (let guard = 0; guard < 1e6; guard++) {
      let at = end + 1e-12, go = null; const see = (t, f) => { if (t < at) { at = t; go = f; } };
      for (const m of this.msgs) see(m.end, () => this.land(m)); for (const w of this.work) see(w.end, () => this.finish(w)); for (const o of this.orders.slice(-3)) see(o.deadline, () => this.quiet(o));
      see(this.upAt, () => { this.up = true; this.upAt = Infinity; this.onup(); }); see(this.next, () => this.another()); if (!go) break; this.t = Math.max(this.t, Math.min(at, end)); go();
    }
    this.t = end; return this;
  }
  /* how many notes have left the account for this order, for good */
  taken(o) { return this.pays.filter((k) => !k.pencil && (!o || k.o === o.n)).length; }
}

/* so many orders with the same accidents: how many are taken once, twice or more, and not at all although the phone heard "paid"? */
export function many(o, n = 1000) {
  const s = new Shop({ ...o, auto: 1, seed: o.seed ?? 7 }); for (let k = 0; k < 9000 && s.tally.length < n; k++) s.run(20); const l = s.tally.slice(0, n);
  return { n: l.length, once: l.filter((q) => q.taken === 1).length, twice: l.filter((q) => q.taken > 1).length, never: l.filter((q) => !q.taken).length, tries: l.reduce((a, q) => a + q.tries, 0) };
}
