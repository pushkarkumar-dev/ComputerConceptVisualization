/* Two ends of a TCP connection, a and b: small pieces that wait in a tray (Nagle, RFC 896), and an answer that waits for a stopwatch
   (delayed ACK, RFC 1122, 4.2.3.2). Milliseconds and bytes. No packet is lost here.
   As in Linux: a small packet stays in the tray while another small one has no answer yet (tcp_nagle_check with the change by Minshall), a full one
   always leaves. The receiver answers at once when it has got more than one full packet, otherwise when it sends something itself, or after 40 ms
   (TCP_DELACK_MIN). Left out: at the start of a connection Linux answers at once, and it can stretch the 40 ms up to 200. */
export const HEAD = 40, MSS = 1460;                       // a header: 20 bytes for IP and 20 for TCP, without options
const end = (id) => ({ id, tray: [], next: 0, una: 0, small: 0, got: 0, told: 0, clock: null, free: 0 });

export class Wire {
  constructor({ rtt = 1, wait = 40, nagle = true, rate = 100 } = {}) { Object.assign(this, { rtt, wait, nagle, rate, t: 0, k: 0, todo: [], a: end('a'), b: end('b'), fly: new Set(), log: [], holds: [], clocks: [], packets: 0, bytes: 0, data: 0, hear: (k, p) => this.tell?.(k, p) }); }
  after(ms, fn) { const e = { at: this.t + ms, k: this.k++, fn }, q = this.todo; let i = q.length; while (i && q[i - 1].at > e.at) i--; q.splice(i, 0, e); }
  run(ms) { const stop = this.t + ms; while (this.todo.length && this.todo[0].at <= stop) { const e = this.todo.shift(); this.t = e.at; e.fn(); } this.t = stop; return this; }
  until(ok, most = 5000) { const stop = this.t + most; while (!ok(this) && this.t < stop && this.todo.length) { const e = this.todo.shift(); this.t = e.at; e.fn(); } return this; }
  mark() { this.packets = this.bytes = this.data = 0; return this; }

  /* the program writes n bytes */
  write(side, n, tag = '') { const e = this[side]; e.tray.push({ n, tag, at: this.t }); this.hear('write', { side, n, tag }); this.push(side); if (e.tray.length && !e.hold) { e.hold = { side, from: this.t, to: null }; this.holds.push(e.hold); } }
  /* what may leave the tray? */
  push(side) {
    const e = this[side], nagle = side === 'a' ? this.nagle : true; for (;;) { const have = e.tray.reduce((n, q) => n + q.n, 0); if (!have) break; if (have < MSS && nagle && e.small > e.una) break; this.send(side, Math.min(have, MSS)); }
    if (!e.tray.length && e.hold) { e.hold.to = this.t; e.hold = null; }
  }
  send(side, n) {
    const e = this[side], parts = []; let left = n; while (left > 0) { const q = e.tray[0], m = Math.min(left, q.n); parts.push({ n: m, tag: q.tag, at: q.at }); q.n -= m; left -= m; if (!q.n) e.tray.shift(); }
    e.next += n; if (n && n < MSS) e.small = e.next; e.told = e.got; if (e.clock) { e.clock.to = this.t; e.clock.rode = n > 0; e.clock = null; }      // the answer rides along
    const p = { side, n, parts, ack: e.got, at: this.t, k: this.packets }; p.go = Math.max(this.t, e.free); e.free = p.go + (n + HEAD) * 8 / (this.rate * 1000); p.in = e.free + this.rtt / 2; this.packets++; this.bytes += n + HEAD; this.data += n; this.fly.add(p); this.log.push(p); if (this.log.length > 1500) this.log.splice(0, 500); this.hear('send', p); this.after(p.in - this.t, () => this.arrive(p));
  }
  arrive(p) {
    const to = p.side === 'a' ? 'b' : 'a', e = this[to]; this.fly.delete(p); if (p.ack > e.una) e.una = p.ack; if (p.n) e.got += p.n; this.push(to); this.hear('arrive', p); if (!p.n || e.told === e.got) return;
    if (e.got - e.told > MSS || !this.wait) { this.send(to, 0); return; } if (e.clock) return; const c = e.clock = { side: to, from: this.t, to: null, end: this.t + this.wait }; this.clocks.push(c); if (this.clocks.length > 400) this.clocks.splice(0, 100); this.after(this.wait, () => { if (e.clock === c) { c.rang = true; this.hear('ring', c); this.send(to, 0); } });
  }

  /* a program that asks: pieces, one write for each; when all have arrived, the server sends its reply; then the next request */
  ask({ pieces = [100, 100], names = ['part 1', 'part 2'], reply = 200, times = Infinity, every = 0 } = {}) {
    const all = pieces.reduce((a, b) => a + b, 0); this.done = 0; this.took = []; let have = 0, back = 0, from = 0;
    const start = () => { from = this.t; this.line = 0; pieces.forEach((n, i) => { const go = () => { this.line = i; this.write('a', n, names[i] ?? `piece ${i + 1}`); }; if (every && i) this.after(every * i, go); else go(); }); this.line = pieces.length; };
    this.hear = (k, p) => { this.tell?.(k, p); if (k !== 'arrive' || !p.n) return; if (p.side === 'a') { have += p.n; if (have >= all) { have -= all; this.write('b', reply, 'reply'); } } else { back += p.n; if (back >= reply) { back -= reply; this.done++; this.took.push(this.t - from); this.tell?.('done', this.took.at(-1)); if (this.done < times) start(); else this.line = -1; } } };
    start(); return this;
  }
  /* somebody types: one byte for each letter */
  type(text, every) { [...text].forEach((c, i) => this.after(i * every + 1e-6, () => { this.typed = i + 1; this.write('a', 1, c); })); return this; }
}
