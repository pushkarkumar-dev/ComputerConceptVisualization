/* Raft, after Figure 2 of "In Search of an Understandable Consensus Algorithm" (Ongaro, Ousterhout: https://raft.github.io/raft.pdf).
   One file, no imports, no page and no clock of its own: run(ms) moves the simulated time on in steps of 5 ms, and the dice are
   seeded, so the same seed always gives the same run. The concept page and the labs use this file as it is.

     const r = new Raft({ n: 5, seed: 3 }); r.run(400); r.write(r.chief().id, 'x=1'); r.crash(0); r.start(0); r.cut([0, 1]); r.heal();

   rules  check  voters compare logs before they vote                     keep   a server remembers its vote after a restart
          own    a leader only counts copies of entries of its own term    empty  a new leader starts its term with an empty entry
   broken what must never happen: 'two' leaders in one term, a saved entry 'wiped' from a log, or two servers that 'differ' */
const STEP = 5;
const dice = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

export class Raft {
  constructor({ n = 5, seed = 1, delay = [40, 40], election = [150, 300], heartbeat = 50, rules = {} } = {}) {
    this.n = n; this.roll = dice(seed); this.delay = delay; this.election = election; this.heartbeat = heartbeat; this.rules = { check: true, keep: true, own: true, empty: true, ...rules };
    this.t = 0; this.over = 0; this.ids = 0; this.messages = []; this.events = []; this.saved = []; this.broken = []; this.ruled = new Map(); this.side = Array(n).fill(0);
    this.servers = Array.from({ length: n }, (_, id) => ({ id, up: true, role: 'follower', term: 0, voted: null, log: [], commit: 0, timer: 0, full: 1, beat: 0, votes: new Set(), next: [], match: [], leader: null })); this.servers.forEach((s) => this.wind(s));
  }
  get majority() { return Math.floor(this.n / 2) + 1; }
  say(kind, more) { this.events.push({ t: this.t, kind, ...more }); }
  /* a fresh random time to wait for a leader */
  wind(s) { const [a, b] = this.election; s.full = s.timer = a + this.roll() * (b - a); }
  reach(a, b) { return this.side[a] === this.side[b]; }
  leaders() { return this.servers.filter((s) => s.up && s.role === 'leader').sort((a, b) => b.term - a.term); }
  chief() { return this.leaders()[0] || null; }
  /* can any group still elect somebody and save something? */
  get able() { return [...new Set(this.side)].some((g) => this.servers.filter((s) => s.up && this.side[s.id] === g).length >= this.majority); }

  /* ---------- time ---------- */
  run(ms) { this.over += ms; while (this.over >= STEP) { this.over -= STEP; this.step(); } return this; }
  step() {
    this.t += STEP; for (const m of this.messages) m.left -= STEP; const here = this.messages.filter((m) => m.left <= 0).sort((a, b) => a.left - b.left || a.id - b.id); if (here.length) { this.messages = this.messages.filter((m) => m.left > 0); for (const m of here) if (!m.lost && this.servers[m.to].up) this.receive(this.servers[m.to], m); }
    for (const s of this.servers) { if (!s.up) continue; if (s.role === 'leader') { if ((s.beat -= STEP) <= 0) this.spread(s); } else if ((s.timer -= STEP) <= 0) this.campaign(s); }
  }
  /* a message to the other side of a cut leaves, but never arrives */
  send(from, to, m) { const [a, b] = this.delay, long = a + (b > a ? this.roll() * (b - a) : 0); this.messages.push({ id: this.ids++, from, to, long, left: long, term: this.servers[from].term, lost: !this.reach(from, to), ...m }); }

  /* ---------- choosing a leader ---------- */
  campaign(s) { s.role = 'candidate'; s.term++; s.voted = s.id; s.votes = new Set([s.id]); s.leader = null; this.wind(s); this.say('campaign', { id: s.id, term: s.term }); const last = s.log.at(-1)?.term ?? 0; for (const o of this.servers) if (o !== s) this.send(s.id, o.id, { kind: 'ask', last, size: s.log.length }); this.count(s); }
  count(s) { if (s.votes.size >= this.majority) this.lead(s); }
  lead(s) {
    s.role = 'leader'; s.leader = s.id; const other = this.ruled.get(s.term); if (other !== undefined && other !== s.id) this.broken.push({ kind: 'two', term: s.term, by: s.id, and: other, t: this.t }); else this.ruled.set(s.term, s.id);
    s.next = Array(this.n).fill(s.log.length); s.match = Array(this.n).fill(0); this.say('leader', { id: s.id, term: s.term }); if (this.rules.empty) s.log.push({ term: s.term, value: '' }); this.spread(s);
  }
  follow(s, term) { if (s.role === 'leader') { this.wind(s); this.say('down', { id: s.id, term }); } s.role = 'follower'; if (term > s.term) { s.term = term; s.voted = null; s.leader = null; } s.votes = new Set(); }

  /* ---------- the log ---------- */
  spread(s) { s.beat = this.heartbeat; for (const o of this.servers) if (o !== s) this.copy(s, o.id); }
  copy(s, to) { const at = s.next[to]; this.send(s.id, to, { kind: 'add', at, before: at ? s.log[at - 1].term : 0, entries: s.log.slice(at), commit: s.commit }); }
  settle(s) {
    for (let k = s.log.length; k > s.commit; k--) { if (this.rules.own && s.log[k - 1].term !== s.term) continue; let have = 1; for (const o of this.servers) if (o !== s && s.match[o.id] >= k) have++; if (have >= this.majority) { this.commit(s, k); return; } }
  }
  commit(s, upto) {
    for (let k = s.commit; k < upto; k++) { const e = s.log[k], was = this.saved[k]; if (!was) { this.saved[k] = { ...e }; this.say('saved', { id: s.id, at: k, ...e }); } else if (was.term !== e.term || was.value !== e.value) this.broken.push({ kind: 'differ', at: k, was, now: { ...e }, by: s.id, t: this.t }); } s.commit = Math.max(s.commit, upto);
  }

  receive(s, m) {
    if (m.term > s.term) this.follow(s, m.term);
    if (m.kind === 'ask') {
      const last = s.log.at(-1)?.term ?? 0, good = !this.rules.check || m.last > last || (m.last === last && m.size >= s.log.length), yes = m.term === s.term && s.role === 'follower' && (s.voted === null || s.voted === m.from) && good;
      if (yes) { s.voted = m.from; this.wind(s); } this.send(s.id, m.from, { kind: 'vote', yes, old: !good });
    } else if (m.kind === 'vote') { if (s.role === 'candidate' && m.term === s.term && m.yes) { s.votes.add(m.from); this.count(s); }
    } else if (m.kind === 'add') {
      if (m.term < s.term) { this.send(s.id, m.from, { kind: 'ok', yes: false, has: 0 }); return; } if (s.role === 'leader') return; s.role = 'follower'; s.votes = new Set(); s.leader = m.from; this.wind(s);
      if (m.at > s.log.length || (m.at && s.log[m.at - 1].term !== m.before)) { this.send(s.id, m.from, { kind: 'ok', yes: false, has: Math.min(s.log.length, m.at - 1) }); return; }
      m.entries.forEach((e, i) => { const k = m.at + i; if (s.log[k] && s.log[k].term !== e.term) this.cutLog(s, k); if (!s.log[k]) s.log.push({ ...e }); }); const end = m.at + m.entries.length; if (Math.min(m.commit, end) > s.commit) this.commit(s, Math.min(m.commit, end)); this.send(s.id, m.from, { kind: 'ok', yes: true, has: end });
    } else if (m.kind === 'ok' && s.role === 'leader' && m.term === s.term) { if (m.yes) { s.match[m.from] = Math.max(s.match[m.from], m.has); s.next[m.from] = Math.max(s.next[m.from], s.match[m.from]); this.settle(s); } else { s.next[m.from] = Math.max(s.match[m.from], Math.min(s.next[m.from] - 1, m.has), 0); this.copy(s, m.from); } }
  }
  /* only a real conflict cuts a log, and only what was never saved may go */
  cutLog(s, k) { const gone = s.log.splice(k); gone.forEach((e, i) => { const was = this.saved[k + i]; if (was && was.term === e.term && was.value === e.value) this.broken.push({ kind: 'wiped', at: k + i, was, by: s.id, t: this.t }); }); s.commit = Math.min(s.commit, k); this.say('cut', { id: s.id, at: k, gone }); }

  /* ---------- what a visitor can do ---------- */
  /* only a leader takes a write; the others know, or do not know, who leads */
  write(id, value) { const s = this.servers[id]; if (!s.up || s.role !== 'leader') return false; s.log.push({ term: s.term, value }); this.spread(s); return true; }
  crash(id) { const s = this.servers[id]; if (!s.up) return; s.up = false; s.role = 'follower'; s.votes = new Set(); s.leader = null; this.messages = this.messages.filter((m) => m.from !== id || m.left < m.long); this.say('crash', { id }); }
  /* term, vote and log were on the disk; what is committed it has to hear again */
  start(id) { const s = this.servers[id]; if (s.up) return; s.up = true; s.commit = 0; if (!this.rules.keep) s.voted = null; this.wind(s); this.say('start', { id }); }
  cut(ids) { this.side = this.side.map((_, i) => +ids.includes(i)); for (const m of this.messages) if (!this.reach(m.from, m.to)) m.lost = true; }
  heal() { this.side.fill(0); }
}
