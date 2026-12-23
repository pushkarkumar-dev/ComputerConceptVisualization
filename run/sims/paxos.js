/* Paxos for one value, after "Paxos Made Simple" (Leslie Lamport, 2001: https://lamport.azurewebsites.net/pubs/paxos-simple.pdf).
   No imports, no page, no clock of its own: run(ms) moves the simulated time on in steps of 5 ms. The same seed gives the same run.

     const s = new Paxos({ wants: ['tea', 'coffee'], seed: 3 }); s.ask(0); s.run(400); s.chosen[0] // { n: 1, v: 'tea', by: [0, 1, 2], … }

   proposers  0, 1, …   each takes numbers nobody else takes: with two of them 1, 3, 5, … and 2, 4, 6, …
   servers    the acceptors. Each remembers two things on its disk: the highest number it promised, and the last thing it accepted
   rules      follow  what a proposer does with a value it hears of: 'highest' (Paxos), 'own' (its own wish anyway), 'most' (only if most of its answers have it)
              check   servers refuse numbers below their promise           keep  a server still knows its promise and its value after a restart
   chosen     every (number, value) that a majority of the servers has accepted. broken: two different values were chosen */
const STEP = 5;
const dice = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

export class Paxos {
  constructor({ n = 5, wants = ['tea', 'coffee'], seed = 1, delay = [50, 50], loss = 0, twice = 0, think = 0, wait = [100, 300], limit = 500, auto = true, again = true, rules = {} } = {}) {
    this.n = n; this.roll = dice(seed); this.delay = delay; this.loss = loss; this.twice = twice; this.think = think; this.wait = wait; this.limit = limit; this.auto = auto; this.again = again; this.rules = { follow: 'highest', check: true, keep: true, ...rules };
    this.t = 0; this.over = 0; this.ids = 0; this.messages = []; this.events = []; this.chosen = []; this.votes = new Map(); this.link = new Map(); this.lost = 0; this.cutoff = 0; this.top = 0;
    this.servers = Array.from({ length: n }, (_, id) => ({ id, up: true, promised: 0, has: null }));
    this.proposers = wants.map((want, id) => ({ id, up: true, want, n: 0, seen: 0, phase: 'idle', value: null, heard: new Map(), oks: new Set(), timer: Infinity, next: Infinity, knows: null }));
  }
  get majority() { return Math.floor(this.n / 2) + 1; }
  get broken() { return new Set(this.chosen.map((c) => c.v)).size > 1; }
  get value() { return this.chosen[0]?.v ?? null; }
  say(kind, more) { this.events.push({ t: this.t, kind, ...more }); }

  /* ---------- the network: messages can be late, lost or come twice ---------- */
  /* link(p, s): { late: ms more, cut: nothing gets through }, for one proposer and one server */
  set(p, s, o) { this.link.set(`${p}:${s}`, { ...this.link.get(`${p}:${s}`), ...o }); }
  send(m) {
    const [a, b] = this.delay, l = this.link.get(`${m.p}:${m.s}`) || {}, long = a + (b > a ? this.roll() * (b - a) : 0) + (l.late || 0), lost = l.cut || (this.loss && this.roll() < this.loss) ? .35 + .3 * this.roll() : 0;
    this.messages.push({ id: this.ids++, long, left: long, lost, ...m }); if (this.twice && this.roll() < this.twice) this.messages.push({ id: this.ids++, long: long * 3, left: long * 3, lost: 0, ...m });
  }
  flying(kind) { return this.messages.filter((m) => !kind || m.kind === kind).length; }

  /* ---------- time ---------- */
  run(ms) { this.over += ms; while (this.over >= STEP - 1e-9) { this.over -= STEP; this.step(); } return this; }
  step() {
    this.t += STEP; let due = false; const lost = (m) => m.lost && 1 - m.left / m.long >= m.lost; for (const m of this.messages) { m.left -= STEP; if (m.left <= 0 || lost(m)) due = true; }
    if (due) {
      const here = [], stay = []; for (const m of this.messages) if (lost(m)) { this.lost++; this.say('lost', m); } else (m.left <= 0 ? here : stay).push(m);
      this.messages = stay; for (const m of here.sort((x, y) => x.left - y.left || x.id - y.id)) this.receive(m);
    }
    for (const p of this.proposers) { if (!p.up) continue; if ((p.next -= STEP) <= 0) { p.next = Infinity; if (p.phase === 'ready') this.propose(p.id); else if (p.phase !== 'done') this.ask(p.id); } if ((p.timer -= STEP) <= 0) { p.timer = Infinity; if (p.phase === 'ask' || p.phase === 'accept') this.stop(p, 0); } }
  }

  /* ---------- a proposer ---------- */
  /* phase 1: a new number, higher than all it has seen, and never used by anybody else */
  ask(id, to = null) {
    const p = this.proposers[id], k = this.proposers.length; if (!p.up) return 0; let n = p.id + 1; while (n <= Math.max(p.n, p.seen)) n += k; Object.assign(p, { n, seen: n, phase: 'ask', value: null, heard: new Map(), oks: new Set(), timer: this.limit, next: Infinity, only: to }); this.top = Math.max(this.top, n);
    this.say('ask', { p: id, n }); for (const s of to || this.servers.map((x) => x.id)) this.send({ kind: 'prepare', p: id, s, n }); return n;
  }
  /* which value may it send now? Its own wish, but only if nobody has told it of another one */
  pick(p) {
    const said = [...p.heard.values()].filter(Boolean).sort((a, b) => b.n - a.n); if (!said.length || this.rules.follow === 'own') return p.want; if (this.rules.follow === 'highest') return said[0].v;
    const same = said.filter((h) => h.v === said[0].v).length; return same > p.heard.size / 2 ? said[0].v : p.want;
  }
  /* phase 2: the same number again, now with a value */
  propose(id) { const p = this.proposers[id]; if (!p.up || p.phase !== 'ready') return; p.phase = 'accept'; p.value = this.pick(p); p.timer = this.limit; this.say('propose', { p: id, n: p.n, v: p.value }); for (const s of p.only || this.servers.map((x) => x.id)) this.send({ kind: 'accept', p: id, s, n: p.n, v: p.value }); }
  /* cut off by a higher number, or nobody answers: try again later, with a new number */
  stop(p, higher) { p.seen = Math.max(p.seen, higher); if (p.phase === 'done' || p.phase === 'out') return; p.phase = 'out'; p.timer = Infinity; this.cutoff++; this.say('out', { p: p.id, n: p.n, higher }); if (this.again) p.next = this.wait[0] + this.roll() * (this.wait[1] - this.wait[0]); }

  receive(m) {
    const s = this.servers[m.s], p = this.proposers[m.p];
    if (m.kind === 'prepare' || m.kind === 'accept') {
      if (!s.up || (m.kind === 'prepare' && m.n === s.promised)) return; const low = m.n < s.promised && (m.kind === 'prepare' || this.rules.check);
      if (low) { this.say('refuse', { s: s.id, p: p.id, n: m.n, promised: s.promised, what: m.kind }); this.send({ kind: 'no', p: p.id, s: s.id, n: m.n, promised: s.promised }); return; }
      if (m.kind === 'prepare') { s.promised = m.n; this.say('promise', { s: s.id, n: m.n }); this.send({ kind: 'promise', p: p.id, s: s.id, n: m.n, has: s.has && { ...s.has } }); return; }
      s.promised = Math.max(s.promised, m.n); s.has = { n: m.n, v: m.v }; this.say('accept', { s: s.id, n: m.n, v: m.v }); this.count(s.id, m); this.send({ kind: 'ok', p: p.id, s: s.id, n: m.n }); return;
    }
    if (!p.up || m.n !== p.n) { if (m.kind === 'no') p.seen = Math.max(p.seen, m.promised); return; }                              // an answer to an old round
    if (m.kind === 'promise' && p.phase === 'ask') { p.heard.set(m.s, m.has); if (p.heard.size >= this.majority) { p.phase = 'ready'; p.timer = Infinity; if (this.auto) { if (this.think) p.next = this.think; else this.propose(p.id); } } }
    else if (m.kind === 'ok' && p.phase === 'accept') { p.oks.add(m.s); if (p.oks.size >= this.majority) { p.phase = 'done'; p.knows = p.value; p.timer = Infinity; this.say('knows', { p: p.id, n: p.n, v: p.value }); } }
    else if (m.kind === 'no') this.stop(p, m.promised);
  }
  /* chosen: one number, accepted by a majority. Nobody in the picture sees this but us */
  count(id, { n, v }) { const c = this.votes.get(n) || { n, v, by: [] }; this.votes.set(n, c); if (!c.by.includes(id)) c.by.push(id); if (c.by.length === this.majority) { this.chosen.push({ n, v, by: c.by, t: this.t }); this.say('chosen', { n, v }); } }

  /* ---------- what can go wrong ---------- */
  crash(id) { const s = this.servers[id]; if (s.up) { s.up = false; this.say('crash', { s: id }); } }
  start(id) { const s = this.servers[id]; if (s.up) return; s.up = true; if (!this.rules.keep) { s.promised = 0; s.has = null; } this.say('start', { s: id }); }
  /* a proposer that comes back remembers its last number, and nothing else */
  kill(id) { const p = this.proposers[id]; p.up = false; p.phase = 'idle'; p.next = p.timer = Infinity; this.say('kill', { p: id }); }
  wake(id) { const p = this.proposers[id]; if (p.up) return; p.up = true; p.value = null; this.say('wake', { p: id }); }
}
