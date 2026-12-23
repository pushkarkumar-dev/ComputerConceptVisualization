/* Messages between a phone and a server over time, once with TCP and TLS, once with QUIC. Each side reacts to what arrives, nothing else:
   how many round trips a page needs, who waits for a lost packet and what a new address costs follows from that.
     way     'tcp' TCP with TLS 1.3   'tcp12' TCP with TLS 1.2   'quic'         ticket   the phone was here before and may ask at once
     files   so many files come over the one connection, each in `each` packets, one packet every `gap` ms         mix   every packet carries a piece of every file
     lost    the packets that vanish half way, counted from 0 without those that are sent again         move   at this moment the phone changes from wifi to mobile         blocked   the network throws UDP away, after `wait` ms the browser takes TCP
     open    the connection is there already, and the request arrives at 0 ms
   Simplified: no loss but the chosen one, a constant way, the network change is noticed at once, and what was on its way to the old address is sent again at once. */
export const FILES = ['text', 'style', 'photo', 'font', 'code'];
const LATER = 3;      // three later packets have arrived: then the one before them is lost (RFC 5681 for TCP, RFC 9002 for QUIC)
export class Ladder {
  constructor(o = {}) {
    this.o = { way: 'quic', ticket: false, rtt: 100, files: 1, each: 8, gap: 12, lost: [], mix: false, move: null, blocked: false, wait: 150, open: false, ...o };
    Object.assign(this, { flights: [], q: [], now: 0, seq: 0, way: this.o.way, net: 'wifi', peer: 'wifi', count: 0, fresh: 0, arrive: [], known: new Set(), left: [], credit: Infinity, first: null, here: null, asked: null, idle: true, line: 0, moved: null, back: null });
    this.total = this.o.files * this.o.each; if (this.o.move !== null) this.later(this.o.move, () => this.leave());
    if (this.o.open) this.later(0, () => { this.asked = 0; this.serve(); }); else this.later(0, () => this.start());
    let n = 0; while (this.q.length && n++ < 9000) { this.q.sort((a, b) => a.at - b.at || a.n - b.n); const e = this.q.shift(); this.now = e.at; e.fn(); }
    /* here: the first piece arrives. first: the browser can use one, which is later when TCP waits for the piece before it */
    this.used = this.order(); const first = Math.min(...this.used); if (Number.isFinite(first)) this.first = first; this.end = Math.max(...this.flights.map((f) => f.till), ...this.used.filter(Number.isFinite));
  }
  later(at, fn) { this.q.push({ at, fn, n: this.seq++ }); }
  send(from, name, more = {}) {
    const f = { id: this.flights.length, from, name, at: this.now, till: this.now + this.o.rtt / 2, net: from === 'phone' ? this.net : this.peer, way: this.way, line: this.line, ...more }; this.flights.push(f);
    if (this.way === 'quic' && this.o.blocked) f.lost = 1; if (!f.lost) this.later(f.till, () => { if (from === 'server' && f.net !== this.net) f.nobody = 1; else if (f.line === this.line || from === 'phone') this[from === 'phone' ? 'server' : 'phone'](f); }); return f;
  }

  /* ---------- the handshake: what each side does when a message arrives ---------- */
  start() {
    if (this.way !== 'quic') { this.send('phone', 'knock'); return; } this.send('phone', 'hello', { half: 1, ask: +this.o.ticket }); if (this.o.ticket) this.asked = this.now;
    if (this.o.blocked) this.later(this.now + this.o.wait, () => { this.way = 'tcp'; this.start(); });
  }
  server(f) {
    if (f.line !== this.line) return;      // from a line that is dead already
    if (f.name === 'knock') this.send('server', 'come in'); else if (f.name === 'hello') { this.send('server', this.way === 'tcp12' ? 'certificate' : 'half and certificate', { half: +(this.way !== 'tcp12') }); if (f.ask) this.serve(); } else if (f.name === 'half') this.send('server', 'Finished'); else if (f.name === 'request') this.serve();
    else if (f.name === 'moved') { this.peer = f.net; this.credit = LATER; this.send('server', 'question'); const gone = this.flights.filter((g) => g.name === 'data' && g.net !== f.net && !this.known.has(g.part) && this.arrive[g.part] === undefined).map((g) => g.part); this.left = [...new Set(gone)].sort((a, b) => a - b).map((part) => ({ part, again: 1 })).concat(this.left.filter((l) => !gone.includes(l.part))); this.pump(); } else if (f.name === 'answer') { this.credit = Infinity; this.pump(); }
  }
  phone(f) {
    if (f.half) this.ready = true;
    if (f.name === 'come in') { this.send('phone', 'hello', { half: +(this.way === 'tcp'), ask: +(this.o.ticket && this.way === 'tcp') }); if (this.o.ticket && this.way === 'tcp') this.asked ??= this.now; } else if (f.name === 'certificate') this.send('phone', 'half', { half: 1 }); else if (f.name === 'half and certificate' || f.name === 'Finished') { if (this.asked === null || this.moved !== null) this.send('phone', 'request'); this.asked ??= this.now; } else if (f.name === 'question') this.send('phone', 'answer');
    else if (f.name === 'data') { this.here ??= this.now; if (this.moved !== null) this.back ??= this.now; this.arrive[f.part] ??= this.now; this.later(this.now + this.o.rtt / 2, () => this.acked(f)); }
  }

  /* ---------- the files ---------- */
  serve() { this.left = Array.from({ length: this.total }, (_, part) => ({ part })).filter((l) => this.moved === null || this.order()[l.part] === Infinity); this.known.clear(); this.pump(); }
  pump() { if (!this.idle || !this.left.length || this.credit <= 0) return; this.data(this.left.shift()); this.idle = false; this.later(this.now + this.o.gap, () => { this.idle = true; this.pump(); }); }
  data({ part, again = 0 }) { this.credit--; const n = this.count++, k = again ? -1 : this.fresh++, f = this.send('server', 'data', { n, k, part, again, ...(this.o.lost.includes(k) ? { lost: 1 } : {}) }); this.later(this.now + this.o.rtt * 2, () => this.missing(f)); }
  acked(f) { if (f.line !== this.line) return; this.known.add(f.part); for (const g of this.flights) if (g.name === 'data' && g.line === f.line && g.net === f.net && g.n <= f.n - LATER) this.missing(g); }
  missing(g) { if (g.told !== undefined || this.known.has(g.part) || g.line !== this.line || g.net !== this.peer || (this.arrive[g.part] !== undefined && !g.lost)) return; g.told = this.now; this.data({ part: g.part, again: 1 }); }

  /* ---------- a new address ---------- */
  leave() {
    this.moved = this.now; this.net = 'mobile'; if (this.way === 'quic' && (this.ready || this.o.open)) { this.send('phone', 'moved', { id: 2 }); return; }      // before the handshake is over, QUIC cannot move either (RFC 9000, section 9)
    this.line++; this.peer = 'mobile'; const old = this.left; this.left = []; this.idle = true; let at = this.now; for (const l of old) { at += this.o.gap; if (at > this.now + this.o.rtt * 1.2) break; const t = at; this.later(t, () => this.flights.push({ id: this.flights.length, from: 'server', name: 'data', at: t, till: t + this.o.rtt / 2, net: 'wifi', way: this.way, line: this.line - 1, n: -1, part: l.part, nobody: 1 })); } this.start();
  }

  /* ---------- who may use what, and when: TCP hands over in the order of the connection, QUIC in the order of each file ---------- */
  pieces(part) { const F = this.o.files; return this.o.mix ? Array.from({ length: F }, (_, file) => ({ file, from: part / F, size: 1 / F })) : [{ file: part % F, from: Math.floor(part / F), size: 1 }]; }
  order() {
    const at = Array.from({ length: this.total }, (_, i) => this.arrive[i] ?? Infinity), quic = this.o.way === 'quic' && !this.o.blocked && !this.o.mix; let last = 0; const own = {};
    return at.map((t, i) => { if (!quic) return (last = Math.max(last, t)); const f = i % this.o.files; return (own[f] = Math.max(own[f] ?? 0, t)); });
  }
  /* the blocks of one file at this moment: [{ from, size, state: 'used' | 'held' | 'gone' }]. held: it is here, but has to wait for a lost one */
  file(k, ms) { const list = []; for (let i = 0; i < this.total; i++) for (const q of this.pieces(i)) if (q.file === k) { const here = (this.arrive[i] ?? Infinity) <= ms, may = this.used[i] <= ms; if (here) list.push({ ...q, part: i, state: may ? 'used' : 'held', since: this.used[i] }); else if (this.flights.some((f) => f.part === i && f.lost && f.at + this.o.rtt / 4 <= ms)) list.push({ ...q, part: i, state: 'gone' }); } return list; }
  /* the longest time that a piece of file k lay there and could not be used */
  waited(k) { let most = 0; for (let i = 0; i < this.total; i++) if (Number.isFinite(this.used[i]) && this.pieces(i).some((q) => q.file === k)) most = Math.max(most, this.used[i] - this.arrive[i]); return most; }
  /* the files that have to wait: a piece of them lies there and may not be used, or one of their own is lost and has to come again */
  stopped() { return Array.from({ length: this.o.files }, (_, k) => k).filter((k) => this.waited(k) > 0 || this.gone().some((f) => this.pieces(f.part).some((q) => q.file === k))); }
  gone() { return this.flights.filter((f) => f.name === 'data' && f.lost); }
  /* how much later than planned a lost packet arrives, at most */
  late() { return Math.max(0, ...this.gone().map((f) => this.arrive[f.part] - f.till)); }
  silent() { return this.back === null ? null : this.back - this.moved; }
}
export const firstByte = (o) => new Ladder(o).first;
/* the next packet gets lost: its number for each race, null when a race has nothing on its way any more. The same packet in both, if neither has it behind the middle yet: what has happened stays as it was */
export const strike = (races, ms) => {
  const coming = races.map((l) => l.flights.filter((f) => f.name === 'data' && f.k >= 0 && !f.lost && f.at + l.o.rtt / 4 > ms + 1)), part = Math.max(...coming.map((c) => c[0]?.part ?? -1));
  return coming.map((c) => (c.length ? (c.find((f) => f.part >= part) ?? c[0]).k : null));
};
