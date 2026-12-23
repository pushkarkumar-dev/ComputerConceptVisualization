/* TLS between a browser and a server, with somebody in the middle. Everybody is a small machine that knows only what has arrived and says
   the next thing as soon as it may. The arithmetic is real: Diffie-Hellman with 5 and 23, only the numbers are tiny. Time is in milliseconds
   and comes from the distance alone, so the round trips are counted and never typed in.
     version  'none' no TLS   'ticket' the end of an earlier visit   '1.2'   'rsa' 1.2 with the old key exchange   '1.3'   '0rtt' 1.3 with a ticket from the last visit
     middle   'copies' keeps a copy of everything   'answers' plays the server for the browser and the browser for the server
     shows    'own' a certificate it made itself   'copy' the real one, which is public   check  does the browser look at it?
     ask      'page' reads a page   'pay' pays 20   careful  the browser sends a payment only with a fresh key   retry  the server wants another kind of key */
export const P = 23, G = 5, SITE = 'shop.example', WORD = 'tulip42';
export const power = (b, n) => { let r = 1; for (let i = 0; i < n; i++) r = r * b % P; return r; };
const AT = { browser: 0, middle: .5, server: 1, second: 1 };

export class Talk {
  constructor(o = {}) {
    this.o = { version: '1.3', rtt: 100, middle: 'copies', shows: 'own', check: true, retry: false, ask: 'page', careful: false, ...o };
    this.secret = { browser: 6, server: 15, middle: 9 }; this.ticket = 7; this.flights = []; this.notes = []; this.news = []; this.paid = []; this.met = { server: new Set(), second: new Set() };
    this.todo = []; this.n = 0; this.now = 0; this.mark = {}; this.b = {}; this.s = {}; this.m = {}; this.begin(); this.run();
  }
  later(at, fn) { this.todo.push([at, this.n++, fn]); }
  run() { while (this.todo.length) { this.todo.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const [at, , fn] = this.todo.shift(); this.now = at; fn(); } this.end = Math.max(this.now, this.end || 0); return this; }
  tell(who, what, v) { this.news.push({ at: this.now, who, what, v }); return v; }
  /* what somebody knows at a moment */
  know(who, what, ms = Infinity) { return this.news.findLast((n) => n.who === who && n.what === what && n.at <= ms + 1e-6)?.v; }

  /* a letter is open, so everybody on the way can read it, or it is sealed with a key */
  open(name, long, short, o) { return { name, open: true, long, short, ...o }; }
  shut(name, key, o) { return { name, open: false, key, ...o }; }
  send(from, to, list) {
    const way = Math.abs(AT[to] - AT[from]), f = { id: this.flights.length, from, to, at: this.now, till: this.now + way * this.o.rtt / 2, list: list.filter(Boolean), gap: way > .6 ? .13 : .2 }; this.flights.push(f);
    if (from !== 'middle') f.list.forEach((l, i) => this.later(Talk.when(f, i, to === 'middle' ? 1 : .5), () => this.notes.push({ at: this.now, flight: f.id, i, from, ...l }))); this.later(f.till, () => this[to](f)); return f;
  }
  /* a flight is a train of letters: one leaves behind the other, and the last one arrives at till. How far is letter i, 0..1? And when has it got as far as u? */
  static where(f, i, ms) { return ((ms - f.at) / (f.till - f.at) - i * f.gap) / (1 - (f.list.length - 1) * f.gap); }
  static when(f, i, u) { return f.at + (f.till - f.at) * (i * f.gap + u * (1 - (f.list.length - 1) * f.gap)); }
  /* can the one in the middle read this, with what it knows at that moment? */
  reads(l, ms = Infinity) {
    if (l.open) return true; const keys = this.news.filter((n) => n.who === 'middle' && /^key/.test(n.what) && n.at <= ms + 1e-6).map((n) => n.v); if (keys.includes(l.key)) return true;
    return this.know('middle', 'private', ms) === true && (l.key === 'private' || (this.o.version === 'rsa' && l.key === this.b.key));
  }
  /* has it read the password? */
  leaked(ms = Infinity) { return this.notes.some((n) => n.at <= ms + 1e-6 && n.word && this.reads(n, ms)); }

  request() { const { ask } = this.o; this.mark.request ??= this.now; return { word: ask === 'page', pay: ask === 'pay' }; }
  begin() {
    const { version: v, ask, careful } = this.o, half = power(G, this.secret.browser), to = this.o.middle === 'answers' ? 'middle' : 'server', hello = (o = {}) => this.open('hello', `${SITE}, half ${half}`, `hello, ${half}`, { hello: 1, half, ...o });
    if (v === 'none') { const q = this.request(); this.send('browser', 'server', [this.open('request', `password ${WORD}`, WORD, q)]); return; }
    if (v === 'ticket') { this.tell('browser', 'key', 2); this.tell('server', 'key', 2); this.tell('server', 'ticket', this.ticket); this.send('server', 'browser', [this.shut('ticket', 2, { ticket: this.ticket })]); return; }      // the end of an earlier visit
    if (v !== 'rsa') { this.tell('browser', 'secret', this.secret.browser); this.tell('browser', 'half', half); }
    if (v === '0rtt') { this.tell('browser', 'ticket', this.ticket); this.tell('server', 'ticket', this.ticket); const wait = ask === 'pay' && careful; this.send('browser', to, [hello({ ticket: 1, id: 'first' }), this.shut(wait ? 'GET' : 'request', this.ticket, wait ? {} : this.request())]); return; }
    this.send('browser', to, [v === '1.3' ? hello({ unknown: this.o.retry }) : this.open('hello', SITE, 'hello', { hello: 1 })]);
  }

  /* ---------- the server. A shop has more than one of them, and each remembers only its own visitors ---------- */
  server(f) { this.serve(f, 'server'); }
  second(f) { this.serve(f, 'second'); }
  serve(f, me) {
    const first = f.list[0], v = this.o.version, s = this.s, half = power(G, this.secret.server), say = (list) => this.send(me, f.from === 'middle' && !f.again ? 'middle' : f.again ? 'middle' : 'browser', list), cert = { name: SITE, by: 'authority', key: 'shop' };
    const sign = (a, b) => ({ by: 'shop', over: [a, b] });
    if (first.hello) {
      if (first.unknown) { say([this.open('again', 'another kind of key, please', 'again', { again: 1 })]); return; }
      if (first.ticket) {      // a ticket: the request that came with it can be opened at once
        const twice = this.met[me].has(first.id); this.met[me].add(first.id); if (twice) { this.tell(me, 'refused', this.now); return; }
        const q = f.list[1]; if (q.pay) this.paid.push({ at: this.now, by: f.again ? 'copy' : 'browser', at2: me }); this.tell(me, 'paid', this.paid.length * 20); if (f.again) return;
        s.key = this.tell('server', 'key', power(first.half, this.secret.server)); this.tell('server', 'secret', this.secret.server); this.tell('server', 'half', half); say([this.open('hello', `half ${half}`, `${half}`, { half }), this.shut('Finished', s.key), this.shut('page', s.key, { page: 1 })]); return;
      }
      if (v === '1.3' || v === '0rtt') { this.tell('server', 'secret', this.secret.server); this.tell('server', 'half', half); s.key = this.tell('server', 'key', power(first.half, this.secret.server)); say([this.open('hello', `half ${half}`, `${half}`, { half }), this.shut('certificate', s.key, { cert, sign: sign(first.half, half) }), this.shut('Finished', s.key)]); return; }
      if (v === '1.2') { this.tell('server', 'secret', this.secret.server); this.tell('server', 'half', half); say([this.open('hello', 'hello', 'hello'), this.open('certificate', `certificate, ${SITE}`, 'certificate', { cert }), this.open('half', `half ${half}, signed`, `${half}`, { half, sign: sign(null, half) })]); return; }
      say([this.open('hello', 'hello', 'hello'), this.open('certificate', `certificate, ${SITE}`, 'certificate', { cert })]); return;
    }
    if (first.name === 'half') { s.key = this.tell('server', 'key', power(first.half, this.secret.server)); say([this.shut('Finished', s.key)]); return; }
    if (first.name === 'key') { s.key = this.tell('server', 'key', first.inside); say([this.shut('Finished', s.key)]); return; }
    const q = f.list.find((l) => l.name === 'request'); if (!q) return; if (!q.open && q.key !== s.key) return; if (f.again) { this.tell(me, 'refused', this.now); return; }      // an old letter belongs to an old key
    if (q.pay) { this.paid.push({ at: this.now, by: 'browser', at2: me }); this.tell(me, 'paid', this.paid.length * 20); } else this.tell(me, 'got', 1); say([q.open ? this.open('page', 'your orders', 'orders', { page: 1 }) : this.shut('page', s.key, { page: 1 })]);
  }

  /* ---------- the browser ---------- */
  browser(f) {
    const v = this.o.version, b = this.b, to = this.o.middle === 'answers' ? 'middle' : 'server', first = f.list[0], half = power(G, this.secret.browser), page = f.list.find((l) => l.page), get = (n) => f.list.find((l) => l[n])?.[n];
    if (first.name === 'ticket') { this.tell('browser', 'ticket', first.ticket); return; }
    if (first.again) { this.send('browser', to, [this.open('hello', `${SITE}, half ${half}`, `hello, ${half}`, { hello: 1, half })]); return; }
    if (first.name === 'hello') {
      const theirs = get('half'), cert = get('cert'), sign = get('sign');
      if (v === '0rtt' && !cert) { b.key = this.tell('browser', 'key', power(theirs, this.secret.browser)); this.tell('browser', 'safe', 1); this.mark.page = this.now; const wait = this.o.ask === 'pay' && this.o.careful; this.send('browser', 'server', [this.shut('Finished', b.key), wait && this.shut('request', b.key, this.request())]); return; }
      if (theirs) b.key = this.tell('browser', 'key', power(theirs, this.secret.browser));
      if (this.o.check) { const wrong = cert.by !== 'authority' ? 'signer' : sign && (sign.by !== cert.key || sign.over[1] !== theirs || (sign.over[0] !== null && sign.over[0] !== half)) ? 'signature' : ''; this.tell('browser', 'cert', wrong || 'fits'); if (wrong) { this.mark.stop = this.now; return; } }
      if (v === '1.3' || v === '0rtt') { this.tell('browser', 'safe', 1); this.send('browser', to, [this.shut('Finished', b.key), this.shut('request', b.key, this.request())]); return; }
      if (v === '1.2') { this.send('browser', to, [this.open('half', `half ${half}`, `${half}`, { half }), this.shut('Finished', b.key)]); return; }
      b.key = this.tell('browser', 'key', 17); this.send('browser', to, [this.shut('key', 'private', { inside: 17 }), this.shut('Finished', b.key)]); return;
    }
    if (page) { this.mark.page = this.now; this.tell('browser', 'page', 1); return; }
    if (first.name === 'Finished') { this.tell('browser', 'safe', 1); this.send('browser', to, [this.shut('request', b.key, this.request())]); }
  }

  /* ---------- the one in the middle, when it answers itself ---------- */
  middle(f) {
    if (f.from !== 'browser' && f.from !== 'server') return; if (this.o.middle !== 'answers') return; const { version: v, shows } = this.o, m = this.m, half = power(G, this.secret.middle), first = f.list[0];
    const fresh = v === '1.3' || v === '0rtt', cert = shows === 'copy' ? { name: SITE, by: 'authority', key: 'shop' } : { name: SITE, by: 'itself', key: 'middle' };
    if (f.from === 'browser') {
      if (first.hello) {
        this.tell('middle', 'secret', this.secret.middle); this.tell('middle', 'half', half); if (first.half) m.left = this.tell('middle', 'keyLeft', power(first.half, this.secret.middle)); const sign = { by: 'middle', over: [first.half ?? null, half] };
        if (fresh) this.send('middle', 'browser', [this.open('hello', `half ${half}`, `${half}`, { half }), this.shut('certificate', m.left, { cert, sign }), this.shut('Finished', m.left)]);
        else this.send('middle', 'browser', [this.open('hello', 'hello', 'hello'), this.open('certificate', `certificate, ${SITE}`, 'certificate', { cert }), v === '1.2' && this.open('half', `half ${half}, signed`, `${half}`, { half, sign })]);
        this.send('middle', 'server', [fresh ? this.open('hello', `${SITE}, half ${half}`, `hello, ${half}`, { hello: 1, half }) : this.open('hello', SITE, 'hello', { hello: 1 })]); return;
      }
      if (first.name === 'half' || first.name === 'key') { m.left = this.tell('middle', 'keyLeft', first.inside ?? power(first.half, this.secret.middle)); this.send('middle', 'browser', [this.shut('Finished', m.left)]); return; }
      const q = f.list.find((l) => l.name === 'request'); if (q) { m.want = q; this.tell('middle', 'word', WORD); this.mark.read = this.now; this.pass(); } return;
    }
    if (first.name === 'hello') {
      const theirs = f.list.find((l) => l.half)?.half; m.right = this.tell('middle', 'keyRight', theirs ? power(theirs, this.secret.middle) : 21); if (fresh) { m.ready = 1; this.pass(); return; }
      this.send('middle', 'server', [theirs ? this.open('half', `half ${half}`, `${half}`, { half }) : this.shut('key', 'private', { inside: 21 }), this.shut('Finished', m.right)]); return;
    }
    if (f.list.some((l) => l.page)) { this.send('middle', 'browser', [this.shut('page', m.left, { page: 1 })]); return; }
    if (first.name === 'Finished') { m.ready = 1; this.pass(); }
  }
  pass() { const m = this.m; if (m.ready && m.want && !m.sent) { m.sent = 1; this.send('middle', 'server', [/^(1.3|0rtt)$/.test(this.o.version) && this.shut('Finished', m.right), this.shut('request', m.right, { word: m.want.word, pay: m.want.pay })]); } }

  /* ---------- afterwards ---------- */
  /* the copy of a flight goes out once more, to the same server or to another one of the shop. change: with other bytes in it, so it does not open any more */
  replay(at, id = 0, to = 'second', change = false) {
    const f = this.flights[id]; this.later(at, () => { const c = { id: this.flights.length, from: 'middle', to, at: this.now, till: this.now + this.o.rtt / 4, list: f.list, again: 1, gap: .2 }; this.flights.push(c); this.later(c.till, () => { if (change || !c.list[0].ticket) this.tell(to, 'refused', this.now); else this.serve(c, to); }); }); return this.run();
  }
  /* the long key of the server is stolen */
  steal(at) { this.later(at, () => this.tell('middle', 'private', true)); return this.run(); }
}
/* how many round trips until the first request may leave */
export const trips = (o) => { const t = new Talk(o); return t.mark.request / t.o.rtt; };
