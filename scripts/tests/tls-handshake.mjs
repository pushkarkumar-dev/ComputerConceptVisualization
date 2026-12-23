/* Worked out by hand: 5^6 = 15,625 = 679 x 23 + 8. 8^2 = 18, 8^4 = 2, 8^8 = 4 (mod 23), so 8^15 = 4 x 2 x 18 x 8 = 1,152 = 50 x 23 + 2.
   19 is -4: 4^2 = 16, 4^3 = 18, 4^6 = 324 = 14 x 23 + 2. Both sides get 2. */
import { Talk, trips, power, WORD } from '../../run/sims/tls.js';
import { dice } from '../../run/pen.js';
import scene from '../../run/scenes/tls-handshake.js';
export default () => {
  const T = (o) => new Talk(o), t = T(), old = T({ version: '1.2' }), early = () => T({ version: '0rtt', ask: 'pay' }), roll = dice(7), any = (l) => l[Math.floor(roll() * l.length)];
  let same = 0, wrong = 0, late = 0; for (let i = 0; i < 200; i++) { const a = 1 + Math.floor(roll() * 21), b = 1 + Math.floor(roll() * 21); if (power(power(5, a), b) === power(power(5, b), a)) same++; }
  /* chance builds 300 connections: the password leaks exactly when nobody checks and somebody answers in between. Everything travels in quarters of a round trip */
  for (let i = 0; i < 300; i++) { const o = { version: any(['1.3', '1.2', 'rsa', '0rtt']), middle: any(['copies', 'answers']), shows: any(['own', 'copy']), check: any([true, false]), rtt: any([20, 100, 300]) }; if (o.version === 'rsa' && o.shows === 'copy') continue; const x = T(o); if (x.leaked() !== (o.middle === 'answers' && !o.check)) wrong++; if (x.flights.some((f) => f.at % (o.rtt / 4))) late++; }
  /* every equation that the picture shows, in every setting of Break it, worked out again */
  const seen = new Map(), g = new Proxy({}, { get: (_, k) => (k === 'measureText' ? (t) => ({ width: String(t).length * 8 }) : () => ({ addColorStop() {} })), set: () => true });
  const p = new Proxy({ w: 880, h: 444, t: 0, slim: false, mini: false, raw: (f) => f(g), text: (t, size = 14) => String(t).length * size * .55 }, { get: (o, k) => (k in o ? o[k] : (...a) => { for (const t of a) if (typeof t === 'string') for (const [all, b, n, r] of t.matchAll(/(\d+)([⁰¹²³⁴⁵⁶⁷⁸⁹]+) mod 23 = (\d+)/g)) seen.set(all, power(+b, +[...n].map((c) => '⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(c)).join('')) === +r); }) });
  const s = scene.create({ ring() {} }); for (const version of ['1.3', '0rtt', '1.2', 'rsa']) for (const middle of ['copies', 'answers']) for (const check of ['yes', 'no']) { s.free({ rtt: 100, version, middle, check }); for (let i = 0; i < 260; i++) { s.tick(1 / 60); if (i % 20 === 0) s.draw(p); } }
  return [
    ['equations in the picture that are wrong', [...seen].filter(([, ok]) => !ok).map(([t]) => t), []], ['and there are some', seen.size >= 6, true],
    ['5^6 mod 23', power(5, 6), 8], ['5^15 mod 23', power(5, 15), 19], ['the key at the browser', t.know('browser', 'key'), 2], ['the key at the server', t.know('server', 'key'), 2], ['the server has it after half a round trip', t.news.find((n) => n.who === 'server' && n.what === 'key').at, 50], ['200 pairs of secrets, the same key on both sides', same, 200],
    ['round trips: 1.3, 1.2, old keys, ticket, wrong guess', [trips({}), trips({ version: '1.2' }), trips({ version: 'rsa' }), trips({ version: '0rtt' }), trips({ retry: true })], [1, 2, 2, 0, 2]], ['at 300 ms: 1.2 asks after 600', T({ version: '1.2', rtt: 300 }).mark.request, 600],
    ['open letters: 1.3 and 1.2', [t.notes.filter((n) => n.open).length, old.notes.filter((n) => n.open).length], [2, 5]], ['the certificate: sealed in 1.3, open in 1.2', [t, old].map((x) => x.notes.find((n) => n.cert).open), [false, true]],
    ['no TLS: the password is read', T({ version: 'none' }).leaked(), true], ['300 connections by chance: leaks where they should not, or the other way round', wrong, 0], ['a letter that leaves at an odd moment', late, 0],
    ['a stolen private key opens: 1.3, 1.2, old keys', ['1.3', '1.2', 'rsa'].map((version) => T({ version }).steal(900).leaked()), [false, false, true]], ['in between: both keys', [T({ middle: 'answers', check: false }).know('middle', 'keyLeft'), T({ middle: 'answers', check: false }).know('middle', 'keyRight')], [9, 10]],
    ['why the browser stops: own certificate, copied one', ['own', 'copy'].map((shows) => T({ middle: 'answers', shows }).know('browser', 'cert')), ['signer', 'signature']], ['the word in the middle', T({ middle: 'answers', check: false }).know('middle', 'word'), WORD],
    ['paid: alone, copy to the same server, to another one, changed', [early(), early().replay(150, 0, 'server'), early().replay(150), early().replay(150, 0, 'second', true)].map((x) => x.paid.length), [1, 1, 2, 1]], ['ten copies to the second server count once', (() => { const x = early(); for (let i = 0; i < 10; i++) x.replay(150 + i * 10); return x.paid.length; })(), 2],
    ['careful: paid once, whatever is copied', T({ version: '0rtt', ask: 'pay', careful: true }).replay(200, 0).replay(250, 2).paid.length, 1],
    /* a ticket that the one in the middle does not know: the early letter stays shut, and a browser that checks nothing sends its request again with the new key (RFC 8470, section 4) */
    ...[true, false].map((check) => { const t = new Talk({ version: '0rtt', ask: 'pay', middle: 'answers', check }), mine = t.notes.filter((n) => n.from === 'browser' && n.pay); return [`a ticket, somebody else answers, the browser ${check ? 'checks' : 'does not check'}: payments sent, read, booked`, [mine.length, mine.filter((n) => t.reads(n)).length, t.paid.length], check ? [1, 0, 0] : [2, 1, 1]]; }),
  ];
};
