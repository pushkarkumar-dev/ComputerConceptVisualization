/* A small Kafka: a topic with partitions, messages with keys, and groups of consumers that remember one number for each partition.
   The hash is the one of the Kafka client (org.apache.kafka.common.utils.Utils.murmur2). No picture in here, it runs in Node too. */
const enc = new TextEncoder();
export function murmur2(text) {
  const d = enc.encode(text), m = 0x5bd1e995; let h = 0x9747b28c ^ d.length, i = 0;
  for (; i + 4 <= d.length; i += 4) { let k = d[i] | (d[i + 1] << 8) | (d[i + 2] << 16) | (d[i + 3] << 24); k = Math.imul(k, m); k ^= k >>> 24; k = Math.imul(k, m); h = Math.imul(h, m) ^ k; }
  const r = d.length - i; if (r > 2) h ^= d[i + 2] << 16; if (r > 1) h ^= d[i + 1] << 8; if (r > 0) h = Math.imul(h ^ d[i], m); h ^= h >>> 13; h = Math.imul(h, m); return (h ^ (h >>> 15)) | 0;
}
export const hashOf = (key) => murmur2(key) & 0x7fffffff;
export const partitionOf = (key, n) => hashOf(key) % n;

export class Topic {
  constructor(n = 3) { this.parts = Array.from({ length: n }, () => []); this.nr = {}; this.total = 0; }
  /* the key decides which partition, and the message goes to its end. at: its number there, for ever */
  add(key) { const p = partitionOf(key, this.parts.length), m = { id: ++this.total, key, nr: (this.nr[key] = (this.nr[key] || 0) + 1), p, at: this.parts[p].length }; this.parts[p].push(m); return m; }
  /* more partitions: what is already there stays where it is */
  grow(n) { while (this.parts.length < n) this.parts.push([]); }
}

/* a group. first: 'work' does the work and then saves its position, 'save' saves first. every: it saves after so many messages,
   and when there has been nothing to read for a moment.
   cost: seconds for one message. notice: seconds until the group sees that somebody is gone. notes: it writes down what is done, and skips that */
export class Group {
  constructor(topic, { first = 'work', every = 3, cost = .5, notice = 1.5, notes = false } = {}) { Object.assign(this, { topic, first, every, cost, notice, notes }); this.at = []; this.saved = []; this.owner = []; this.done = new Map(); this.list = []; this.log = []; this.skipped = 0; this.fit(); }
  fit() { const n = this.topic.parts.length; while (this.at.length < n) { this.at.push(0); this.saved.push(0); this.owner.push(null); } }
  who(name) { return this.list.find((c) => c.name === name); }
  join(...names) { for (const name of names) this.list.push({ name, up: true, seen: true, job: null, turn: 0, out: 0, quiet: 0 }); this.share(); return this; }
  /* it says goodbye: it finishes nothing new and saves what it has done */
  leave(name) { const c = this.who(name); this.owner.forEach((o, p) => { if (o === name) this.saved[p] = this.at[p]; }); this.list = this.list.filter((q) => q !== c); this.share(); }
  /* it falls over, and nobody knows it yet */
  crash(name) { const c = this.who(name); if (!c?.up) return; c.fell = c.job?.p; c.up = false; c.job = null; c.out = 0; }
  /* every partition gets one consumer. Whoever has one keeps it, as long as the shares stay even. A consumer that hands one over saves how far it has come */
  share() {
    this.fit(); const here = this.list.filter((c) => c.seen), n = this.owner.length; if (!here.length) { this.owner.fill(null); return; } const low = Math.floor(n / here.length), more = n - low * here.length, load = new Map(here.map((c) => [c.name, 0])); let big = 0; const next = this.owner.map((o) => { if (!load.has(o)) return null; const k = load.get(o); if (k < low) { load.set(o, k + 1); return o; } if (k === low && big < more) { big++; load.set(o, k + 1); return o; } return null; });
    next.forEach((o, p) => { if (o) return; const c = [...load].reduce((x, y) => (y[1] < x[1] ? y : x)); next[p] = c[0]; load.set(c[0], c[1] + 1); });
    next.forEach((o, p) => { const old = this.owner[p]; if (o === old) return; const c = this.who(old); if (c?.up) { this.saved[p] = this.at[p]; if (c.job?.p === p) c.job = null; } this.owner[p] = o; this.at[p] = this.saved[p]; });
  }
  owns(name) { return this.owner.flatMap((o, p) => (o === name ? [p] : [])); }
  begin(c) {
    const mine = this.owns(c.name), i = mine.findIndex((p) => p >= c.turn), p = [...mine.slice(Math.max(0, i)), ...mine.slice(0, Math.max(0, i))].find((q) => this.at[q] < this.topic.parts[q].length); if (p === undefined) return false;
    if (this.first === 'save' && this.at[p] >= this.saved[p]) this.saved[p] = Math.min(this.topic.parts[p].length, this.at[p] + this.every); const m = this.topic.parts[p][this.at[p]], known = this.notes && this.done.has(m.id); c.job = { p, m, left: known ? this.cost * .35 : this.cost, known }; return true;
  }
  finish(c) {
    const { p, m, known } = c.job; c.job = null; c.turn = p + 1; if (known) this.skipped++; else { this.done.set(m.id, (this.done.get(m.id) || 0) + 1); this.log.push(m); } this.at[p] = m.at + 1;
    if (this.first === 'work' && this.at[p] - this.saved[p] >= this.every) this.saved[p] = this.at[p]; return m;
  }
  tick(dt) {
    const out = []; for (const c of this.list) { if (!c.up) { if (c.seen && (c.out += dt) >= this.notice) { c.seen = false; this.share(); out.push({ gone: c.name }); } continue; } if (!c.job && !this.begin(c)) { if ((c.quiet += dt) >= .8 && this.first === 'work') for (const p of this.owns(c.name)) this.saved[p] = this.at[p]; } else c.quiet = 0; if (c.job && (c.job.left -= dt) <= 1e-9) out.push({ name: c.name, known: c.job.known, m: this.finish(c) }); } return out;
  }
  lag(p) { return this.topic.parts[p].length - this.at[p]; }
  get behind() { return this.topic.parts.reduce((s, l, p) => s + l.length - this.at[p], 0); }
  /* done more than once, and: passed by, but never done */
  get twice() { let n = 0; for (const v of this.done.values()) if (v > 1) n++; return n; }
  missed(m) { return m.at < this.at[m.p] && !this.done.has(m.id); }
  get lost() { return this.topic.parts.reduce((s, l) => s + l.filter((m) => this.missed(m)).length, 0); }
}
