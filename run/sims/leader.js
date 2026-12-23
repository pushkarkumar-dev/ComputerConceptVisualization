/* One leader, some followers and a list that all of them keep. Time is in seconds, one step is .05 s. No imports, no page.
   The leader never waits for its followers: it writes an entry down, answers "saved" and sends the copies afterwards. copy says after
   how many seconds an entry is in the list of each machine. The last .5 s of that it is on its way, and it arrives even if the leader dies.

     const s = new Group(); s.write(0, 'Ana'); s.run(2); s.crash(0); s.run(12); s.chief().id // 1

   signs      a leader sends one every second. Whoever hears nothing for patience seconds takes it for dead, and those who can hear
              each other pick a new leader. Nobody can tell dead from slow, or from cut off
   choose     'longest': the longest list takes over; or the number of the machine that is picked
   vote       a leader needs a majority behind it. Nobody votes who has heard a leader within patience, and a leader without enough answers
              stops by itself after .8 of it. It counts from the moment when it asked: an old answer in its inbox proves nothing.
              Without vote whoever hears nothing takes over, even alone
   back       what a machine does that finds another leader. 'cut': it drops everything that this leader does not have, then it copies.
              'ask': it only asks for the numbers after its own last one. That is the shortcut of the mission */
const STEP = .05, TRIP = .3, FLY = .5;

export class Group {
  constructor({ n = 3, copy = [1.5, 1.5, 2.5], patience = 10, vote = false, choose = 'longest', back = 'cut', from = 0 } = {}) {
    Object.assign(this, { n, copy, patience, vote, choose, back }); this.t = from; this.over = 0; this.ids = 0; this.term = 1; this.messages = []; this.events = []; this.saved = []; this.missing = []; this.refused = 0; this.dark = 0; this.twice = 0; this.changes = 0; this.side = Array(n).fill(0);
    this.nodes = Array.from({ length: n }, (_, id) => ({ id, up: true, lead: id === 0, term: 1, follows: 0, log: [], heard: from, frozen: 0, beat: 1, sent: Array(n).fill(0), last: Array(n).fill(-99), seen: Array(n).fill(from), dropped: [], box: [] }));
  }
  get majority() { return Math.floor(this.n / 2) + 1; }
  say(kind, more) { this.events.push({ t: this.t, kind, ...more }); }
  reach(a, b) { return this.side[a] === this.side[b]; }
  /* those who lead right now. One that stands still does not count: from the outside it is the same as a dead one */
  leaders() { return this.nodes.filter((x) => x.up && x.lead && x.frozen <= 0); }
  /* the leader that was picked last */
  chief() { return this.leaders().sort((a, b) => b.term - a.term)[0] || null; }
  /* for how long a follower has heard no sign, and a leader no answer from enough others */
  silence(id) { const x = this.nodes[id]; return this.t - (x.lead ? [...x.seen].map((t, i) => (i === id ? this.t : t)).sort((a, b) => b - a)[this.majority - 1] : x.heard); }
  get limit() { return this.patience * .8; }
  has(x, e) { return x.log[e.n - 1] === e; }
  /* orders whose customers were told "saved", and that no leader has any more */
  lost() { const l = this.leaders(); if (l.length) this.missing = this.saved.filter((e) => !l.some((x) => this.has(x, e))); return this.missing; }
  /* orders that only the leader has: they are gone if it dies now. A copy that has left already arrives in any case */
  risk() { const l = this.chief(); return l ? l.log.filter((e) => !this.nodes.some((y) => y !== l && y.up && (this.has(y, e) || this.messages.some((m) => m.kind === 'copy' && m.to === y.id && m.entry === e)))).length : 0; }
  /* how many numbers stand for two different orders */
  double() { return this.saved.length - new Set(this.saved.map((e) => e.n)).size; }
  /* the places where two lists are not the same */
  apart(a, b) { const x = this.nodes[a].log, y = this.nodes[b].log; return Array.from({ length: Math.max(x.length, y.length) }, (_, i) => (x[i] !== y[i] ? i + 1 : 0)).filter(Boolean); }

  /* start with lists of these lengths, all from the first leader. What a follower does not have yet was written a moment ago */
  fill(names, lengths) { const all = names.map((name, i) => ({ id: this.ids++, n: i + 1, term: 1, name, t: i < Math.min(...lengths) ? -99 : this.t })); this.nodes.forEach((x, i) => { x.log = all.slice(0, lengths[i]); }); this.nodes[0].sent = lengths.map((l, i) => (i ? l : 0)); this.saved.push(...all.slice(0, lengths[0])); return this; }

  /* ---------- time ---------- */
  run(s) { this.over += s; while (this.over >= STEP - 1e-9) { this.over -= STEP; this.step(); } return this; }
  step() {
    this.t = Math.round((this.t + STEP) * 100) / 100; const here = []; for (const m of this.messages) { m.left -= STEP; if (m.left <= 1e-9 || !this.reach(m.from, m.to)) here.push(m); }
    if (here.length) { this.messages = this.messages.filter((m) => !here.includes(m)); for (const m of here) if (this.reach(m.from, m.to) && this.nodes[m.to].up) this.nodes[m.to].box.push(m); }
    for (const x of this.nodes) {
      if (!x.up) continue; if (x.frozen > 0) { x.frozen -= STEP; if (x.frozen > 1e-9) continue; x.frozen = 0; this.say('awake', { who: x.id }); } for (const m of x.box.splice(0)) this.hear(x, m);
      if (x.lead) this.leads(x); else if (this.t - x.heard >= this.patience - 1e-9) this.pick(x);
    }
    const l = this.leaders().length; if (!l) this.dark += STEP; else if (l > 1) this.twice += STEP;
  }
  send(kind, from, to, more = {}, long = TRIP) { if (this.reach(from, to)) this.messages.push({ id: this.ids++, kind, from, to, long, left: long, ...more }); }

  /* ---------- the leader ---------- */
  leads(x) {
    if ((x.beat -= STEP) <= 1e-9) { x.beat = 1; for (const y of this.nodes) if (y !== x) this.send('sign', x.id, y.id, { term: x.term, at: this.t }); }
    for (const y of this.nodes) if (y !== x && y.up && y.follows === x.id && !y.lead && this.reach(x.id, y.id) && x.sent[y.id] < x.log.length && this.t >= x.log[x.sent[y.id]].t + this.copy[y.id] - FLY - 1e-9 && this.t - x.last[y.id] >= .2 - 1e-9) { const entry = x.log[x.sent[y.id]++]; x.last[y.id] = this.t; this.send('copy', x.id, y.id, { entry, term: x.term }, FLY); }
    if (this.vote && this.silence(x.id) >= this.limit - 1e-9) { x.lead = false; x.heard = this.t; x.follows = null; this.say('alone', { who: x.id }); }
  }
  /* a customer sends an entry to this machine */
  write(to, name) { const x = this.nodes[to]; if (!x.up || !x.lead || x.frozen > 0) { this.refused++; this.say('refused', { who: to, name }); return null; } const e = { id: this.ids++, n: x.log.length + 1, term: x.term, name, t: this.t }; x.log.push(e); this.saved.push(e); this.say('saved', { who: to, n: e.n, name }); return e; }

  /* ---------- a follower ---------- */
  hear(x, m) {
    if (m.kind === 'here') { if (x.lead) { x.seen[m.from] = Math.max(x.seen[m.from], m.at); if (!this.messages.some((q) => q.kind === 'copy' && q.from === x.id && q.to === m.from)) x.sent[m.from] = Math.min(x.sent[m.from], m.have); } return; }
    if (x.lead ? m.term <= x.term : m.term < x.term && x.follows !== null && this.t - x.heard < this.patience) return; if (m.term > x.term || x.follows !== m.from) this.join(x, this.nodes[m.from]); x.heard = this.t;
    if (m.kind === 'sign') this.send('here', x.id, m.from, { have: x.log.length, at: m.at }); else if (m.kind === 'copy' && m.entry.n === x.log.length + 1) { x.log.push(m.entry); this.say('copied', { who: x.id, n: m.entry.n }); }
  }
  join(x, l) {
    const led = x.lead; let k = 0; while (k < x.log.length && k < l.log.length && x.log[k] === l.log[k]) k++; x.lead = false; x.term = l.term; x.follows = l.id; const gone = this.back === 'cut' ? x.log.splice(k) : []; x.dropped.push(...gone); l.sent[x.id] = x.log.length; this.say('joins', { who: x.id, to: l.id, gone, led });
  }
  /* silence for too long: those who hear each other, and no leader, pick a new one */
  pick(x) {
    const free = this.nodes.filter((y) => y.up && y.frozen <= 0 && !y.lead && this.reach(x.id, y.id) && this.t - y.heard >= (this.vote ? this.patience - STEP : this.patience * .6) - 1e-9); if (this.vote && free.length < this.majority) return; if (this.nodes.some((y) => y.up && y.lead && y.frozen <= 0 && this.reach(x.id, y.id))) return;
    const old = x.follows, end = (y) => y.log.at(-1)?.term || 0, l = this.choose === 'longest' ? [...free].sort((a, b) => end(b) - end(a) || b.log.length - a.log.length || a.id - b.id)[0] : free.find((y) => y.id === this.choose) || free[0]; l.lead = true; l.term = ++this.term; l.beat = 0; l.follows = l.id; l.seen = l.seen.map(() => this.t); l.last = l.last.map(() => -99); this.changes++;
    for (const y of free) if (y !== l) { this.join(y, l); y.heard = this.t; } this.say('picked', { who: l.id, old });
  }

  /* ---------- what can happen ---------- */
  crash(id) { const x = this.nodes[id]; if (!x.up) return; x.up = false; x.frozen = 0; x.box = []; this.messages = this.messages.filter((m) => m.to !== id); this.say('crash', { who: id, led: x.lead }); x.lead = false; }
  /* whoever comes back does not lead. It waits for a sign */
  start(id) { const x = this.nodes[id]; if (x.up) return; x.up = true; x.heard = this.t; x.follows = null; this.say('start', { who: id }); }
  freeze(id, secs) { const x = this.nodes[id]; if (x.up) { x.frozen = secs; this.say('frozen', { who: id, secs }); } }
  cut(id) { this.side[id] = id + 1; this.say('cut', { who: id }); }
  heal() { this.side.fill(0); this.say('healed', {}); }
}
