/* TLS: two computers, one wire, and somebody in the middle who reads along. An open letter is a postcard, a sealed one shows only its lock.
   Who knows what, and when, comes from run/sims/tls.js: there both sides really compute their key, and the picture reads it. */
import { createStory, proves, unit, cable, badge, padlock, panel, lanes, small } from '../kit.js';
import { clamp, lerp, ease, css, blend, arc, YELLOW, BLUE, TEAL, VIOLET, CORAL, PAPER, SUB, INK, GREY } from '../pen.js';
import { Talk, trips, power, WORD, SITE, P, G } from '../sims/tls.js';

/* ---------- the clock of the wire ---------- */
const RATE = 40;      // so many milliseconds pass in one second of the picture
const on = (o, rest = {}) => ({ run: new Talk(o), ms: 0, to: 0, rate: RATE, ...rest }), put = (x, o, rest = {}) => { x.run = new Talk(o); x.ms = 0; x.to = 0; Object.assign(x, rest); };
const go = (to) => (x) => { x.to = to; }, there = (x) => x.ms >= x.to - 1e-6, knows = (x, who, what) => x.run.know(who, what, x.ms), refused = (x) => (knows(x, 'server', 'refused') || knows(x, 'second', 'refused') ? 1 : 0), paid = (x) => x.run.paid.filter((q) => q.at <= x.ms + 1e-6).length * 20;
const seen = (x, run = x.run) => run.notes.filter((n) => n.at <= x.ms + 1e-6), readable = (x, run = x.run) => seen(x, run).filter((n) => run.reads(n, x.ms)), spelled = (n) => ['none', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'][n] ?? String(n);
function flow(x, dt) {
  if (x.ms >= x.to) return; const a = x.ms, b = x.ms = Math.min(x.to, a + dt * x.rate), now = (n) => n.at > a && n.at <= b;
  for (const run of [x.run, x.old]) { if (!run) continue; for (const n of run.notes) if (now(n)) x.ring('step', n.open ? .55 : .15, 'soft'); for (const n of run.news) if (now(n)) { if (/^key/.test(n.what)) x.ring('hit'); if (n.what === 'cert') x.ring(n.v === 'fits' ? 'add' : 'no'); if (n.what === 'word' || n.what === 'refused') x.ring('no'); if (n.what === 'paid' && n.v) x.ring(n.v > 20 ? 'no' : 'add'); } }
}
const step = (t, s, o) => ({ t, s, secs: 1, until: there, ...o });
/* the three things somebody can do with a copy of a sealed first packet: is the shop paid more often than once? */
const harm = () => [(t) => t, (t) => t.replay(150, 0, 'second', true), (t) => t.replay(150, 0, 'second')].findIndex((f) => f(new Talk({ version: '0rtt', ask: 'pay' })).paid.length > 1);
const both = (o) => new Talk({ middle: 'answers', ...o });

/* ---------- the story ---------- */
const CHAPTERS = [
  { name: 'A key nobody sends', hook: 'Two computers agree on a key while somebody reads every word. How?', start: () => on({ version: 'none' }), live: flow, steps: [
    step('Without TLS', `Every packet passes machines of other people. Without TLS, this one now has your password: **${WORD}**.`, { bad: 1, do: [[.4, go(100)]], is: (x) => x.run.leaked(x.ms) && knows(x, 'browser', 'page') === 1 }),
    step('Half a key', 'With TLS, the browser thinks of a secret, 6. It sends only what it makes of it: 5⁶ mod 23 = **8**.', { do: [[0, (x) => put(x, {})], [.7, go(50)]], is: (x) => knows(x, 'browser', 'half') === 5 ** 6 % 23 && x.run.flights[0].list[0].half === 8 && knows(x, 'server', 'key') === 2 }),
    step('The answer', 'Only that a sealed letter went by. The server has made its key already, so even the certificate is sealed.', { key: 1, do: [[.3, go(100)]], is: (x) => seen(x).some((n) => n.cert && !x.run.reads(n, x.ms)),
      ask: { q: 'The server answers with its half, 19, and its certificate. What does the listener see of the certificate?', options: [{ t: 'Whose it is and who signed it', no: 'That was so in TLS 1.2.' }, { t: 'Only a sealed letter' }], right: () => { const t = new Talk(); return +!t.reads(t.notes.find((n) => n.cert)); } } }),
    step('The same number', (x) => `Both have made the same key: **${x.run.know('browser', 'key')}**. It was never on the wire. Now the password leaves, sealed.`, { key: 1, do: [[.5, go(150)]], is: (x) => knows(x, 'browser', 'key') === knows(x, 'server', 'key') && !x.run.leaked(x.ms) && knows(x, 'server', 'got') === 1 && !seen(x).some((n) => n.open && n.half === knows(x, 'server', 'key')) }),
    step('What the listener knows', (x) => `It can read ${spelled(x.run.notes.filter((n) => x.run.reads(n)).length)} of ${spelled(x.run.notes.length)} letters. It knows which shop you visit, but not what you do there.`, { do: [[.2, go(200)]], is: (x) => readable(x).length === 2 && seen(x).length === 7 && readable(x)[0].long.includes(SITE) && !x.run.leaked(x.ms) }),
  ] },
  { name: 'Who has the other half?', hook: 'The listener stops listening and starts to answer. Would anybody notice?', start: () => on({ middle: 'answers', check: false }, { rate: 26 }), live: flow, steps: [
    step('It answers itself', (x) => `The machine in the middle answers with its own half, 11. Now the browser shares a key with a stranger: **${x.run.know('browser', 'key')}**.`, { bad: 1, do: [[.4, go(50)]], is: (x) => knows(x, 'browser', 'key') === 9 && knows(x, 'middle', 'keyLeft') === 9 }),
    step('Sealed, and still read', 'Yes. Both wires are sealed, but it opens every letter in between, reads it and seals it again.', { bad: 1, key: 1, do: [[.3, go(150)]], is: (x) => x.run.leaked(x.ms) && x.run.flights.every((f) => f.list.every((l) => l.name !== 'request' || !l.open)) && knows(x, 'browser', 'page') === 1,
      ask: { q: 'The password now leaves in a sealed letter. Can the one in the middle read it?', options: [{ t: 'No, the letter is sealed', no: 'It is sealed with a key that the one in the middle made.' }, { t: 'Yes' }], right: () => +both({ check: false }).leaked() } }),
    step('A borrowed certificate', 'No. The server has to sign both halves, and the private key for that never leaves it. This signature does not fit.', { key: 1, do: [[0, (x) => put(x, { middle: 'answers', shows: 'copy' })], [.7, go(50)]], secs: 2, is: (x) => knows(x, 'browser', 'cert') === 'signature' && !x.run.leaked(),
      ask: { q: 'Now the browser checks. The stranger shows the real certificate of the shop, which is public. Is that enough?', options: [{ t: 'Yes, it is the real one', no: 'Everybody can get it, so alone it proves nothing.' }, { t: 'No' }], right: () => +(both({ shows: 'copy' }).know('browser', 'cert') !== 'fits') } }),
    step('One it made itself', 'So it makes a certificate with the name of the shop. No authority has signed it, and the browser stops again.', { do: [[0, (x) => put(x, { middle: 'answers' })], [.7, go(50)]], secs: 2, is: (x) => knows(x, 'browser', 'cert') === 'signer' && !x.run.leaked() }),
    step('Only the real one', 'Only the real server has both: a certificate that an authority signed, and the key to sign these two halves.', { do: [[0, (x) => put(x, {}, { rate: RATE })], [.6, go(100)]], secs: 2.4, is: (x) => knows(x, 'browser', 'cert') === 'fits' }),
  ] },
  { name: 'One round trip less', hook: 'The older TLS 1.2 does the same and needs longer. Where does the time go?', start: () => on({}, { old: new Talk({ version: '1.2' }) }), live: flow, steps: [
    step('Two hellos', 'Same distance, same moment. Only the new hello carries half of the key already.', { do: [[.4, go(50)]], is: (x) => x.run.flights[0].list[0].half === 8 && !x.old.flights[0].list[0].half }),
    step('The first request', (x) => `After one round trip, ${x.run.mark.request} ms, TLS 1.3 sends the request. The old one sends only its half of the key.`, { key: 1, do: [[.3, go(150)]], is: (x) => x.run.mark.request === 100 && x.old.flights[2].at === 100 && x.old.flights[2].list[0].half === 8 }),
    step('The second round trip', (x) => `After ${x.old.mark.request} ms. The server has to confirm the key first, and that takes a second round trip.`, { key: 1, do: [[.3, go(250)]], is: (x) => x.old.mark.request === 200 && trips({ version: '1.2' }) === 2,
      ask: { q: 'TLS 1.2 has sent its half of the key after 100 ms. When does its first request leave?', options: [{ t: 'After 150 ms', no: 'Then the server has the half, but the browser does not know that.' }, { t: 'After 200 ms' }, { t: 'After 300 ms', no: 'That is when the page arrives.' }], right: () => [150, 200, 300].indexOf(trips({ version: '1.2' }) * 100) } }),
    step('Open or sealed', (x) => `The old one sent ${spelled(x.old.notes.filter((n) => n.open).length)} letters open, even its certificate. The new one sent ${spelled(x.run.notes.filter((n) => n.open).length)}.`, { do: [[.3, go(300)]], is: (x) => readable(x, x.old).length === 5 && readable(x).length === 2 && readable(x, x.old).some((n) => n.cert) }),
    step('A wrong guess', 'The browser guesses which kind of key the server takes. A wrong guess costs TLS 1.3 its lead: a second round trip.', { bad: 1, do: [[0, (x) => put(x, { retry: true })], [.6, go(250)]], is: (x) => x.run.mark.request === 200 && x.old.mark.request === 200 }),
  ] },
  { name: 'No round trip at all', hook: 'You were here yesterday. Can a request leave with the very first packet?', start: () => on({ version: 'ticket', ask: 'pay' }, { two: 1 }), live: flow, steps: [
    step('A ticket', 'At the end of your last visit, the server sends a ticket: a number for next time, 7. Both keep it.', { do: [[.4, go(50)]], is: (x) => knows(x, 'browser', 'ticket') === 7 && knows(x, 'server', 'ticket') === 7 }),
    step('Paid at once', 'Today the payment leaves with the hello, sealed with the ticket. After half a round trip, the shop has its 20.', { key: 1, do: [[0, (x) => put(x, { version: '0rtt', ask: 'pay' })], [.6, go(100)]], is: (x) => x.run.mark.request === 0 && x.run.paid[0].at === 50 && paid(x) === 20 }),
    step('The same letter again', () => `It sends it once more. A second server of the shop opens the copy, and you have paid **${new Talk({ version: '0rtt', ask: 'pay' }).replay(112).paid.length * 20}**.`, { key: 1, bad: 1, do: [[.2, (x) => { x.run.replay(112); x.to = 142; }]], secs: 1.6, is: (x) => paid(x) === 40 && x.run.paid[1].by === 'copy',
      ask: { q: 'The listener has a copy of that first letter and cannot open it. What can it still do?', options: [{ t: 'Nothing, it is sealed', no: 'It does not have to open it.' }, { t: 'Turn the 20 into 200', no: 'A changed letter does not open any more.' }, { t: 'Send it once more' }], right: harm } }),
    step('Only harmless requests', 'So browsers send only harmless requests this early, like reading a page. Paying waits for a fresh key.', { do: [[0, (x) => put(x, { version: '0rtt', ask: 'pay', careful: true })], [.6, go(150)]], is: (x) => x.run.flights[0].list[1].name === 'GET' && x.run.mark.request === 100 && paid(x) === 20 }),
    step('A useless copy', 'The listener tries it again. This letter was sealed with the key of one connection, so no server can open the copy.', { do: [[.2, (x) => { x.run.replay(x.ms + 14, 2); x.to = x.ms + 60; }]], secs: 1.8, is: (x) => refused(x) === 1 && paid(x) === 20 }),
  ] },
];
export const story = proves(CHAPTERS);

/* ---------- small things of the picture ---------- */
const FONT = (g, weight, size) => { g.font = `${weight} ${size}px Archivo, system-ui, sans-serif`; }, up = (n) => String(n).replace(/\d/g, (d) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[d]), sum = (b, n, r) => `${b}${up(n)} mod ${P} = ${r}`;
const INSIDE = { request: ['password', 'password'], GET: ['read a page', 'a page'], page: ['page', 'page'], certificate: ['certificate', 'certificate'], Finished: ['Finished', 'Finished'], key: ['the key itself', 'the key'], ticket: ['ticket', 'ticket'] };
const what = (l, S) => (l.pay ? 'pay 20' : INSIDE[l.name]?.[+S] || l.name), opened = (l, S) => (l.word ? (S ? WORD : `password ${WORD}`) : l.name === 'key' ? `key ${l.inside}` : l.pay ? 'pay 20' : what(l, S));
function card(g, x, y, w, h, t, size, bad = 0) {      // an open letter: everybody can read it
  g.fillStyle = 'rgba(4,8,13,.5)'; g.beginPath(); g.roundRect(x - w / 2 - 1.5, y - h / 2 + 1, w + 3, h + 3, 5); g.fill(); g.fillStyle = bad ? '#FFD3CA' : '#DCE8F4'; g.beginPath(); g.roundRect(x - w / 2, y - h / 2, w, h, 4); g.fill(); g.fillStyle = css(bad ? CORAL : BLUE); g.beginPath(); g.roundRect(x - w / 2, y - h / 2, Math.min(5, w * .14), h, [4, 0, 0, 4]); g.fill();
  if (t) { FONT(g, 700, size); g.textAlign = 'center'; g.fillStyle = css(INK); g.fillText(t, x + 2, y + size * .36); } else { g.fillStyle = 'rgba(21,32,43,.45)'; for (const k of [-.16, .16]) g.fillRect(x - w * .24, y + h * k - 1, w * .56, 2); }
}
function shut(g, x, y, w, h, tint) {      // a sealed one: only its lock can be seen
  g.fillStyle = 'rgba(4,8,13,.5)'; g.beginPath(); g.roundRect(x - w / 2 - 1.5, y - h / 2 + 1, w + 3, h + 3, 5); g.fill(); g.fillStyle = css(blend(tint, [12, 22, 32], .62)); g.strokeStyle = css(tint, .95); g.lineWidth = Math.max(1.1, h * .05); g.beginPath(); g.roundRect(x - w / 2, y - h / 2, w, h, 4); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(x - w / 2 + 2, y - h / 2 + 2); g.lineTo(x, y + h * .06); g.lineTo(x + w / 2 - 2, y - h / 2 + 2); g.stroke();
}
const lock = (p, x, y, z) => padlock(p, x, y, 1, { z });
const keyShape = (p, x, y, z, a = 1) => p.raw((g) => { g.globalAlpha = a; g.translate(x, y); g.scale(z, z); g.lineCap = 'round'; for (const [c, w] of [['rgba(6,11,17,.9)', 7], [css(YELLOW), 3.6]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(-10, 0, 6.5, 0, 7); g.moveTo(-3, 0); g.lineTo(14, 0); g.moveTo(8, 0); g.lineTo(8, 5.5); g.moveTo(14, 0); g.lineTo(14, 7); g.stroke(); } });
const mark = (p, x, y, ok, z = 1) => p.raw((g) => { g.translate(x, y); g.scale(z, z); g.lineCap = g.lineJoin = 'round'; for (const [c, w] of [['rgba(6,11,17,.9)', 6], [css(ok ? TEAL : CORAL), 2.8]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); if (ok) { g.moveTo(-5, 0); g.lineTo(-1.5, 4); g.lineTo(6, -5); } else { g.moveTo(-5, -5); g.lineTo(5, 5); g.moveTo(5, -5); g.lineTo(-5, 5); } g.stroke(); } });
/* the eye looks at what goes by: wide open at a postcard, narrow at a sealed letter */
function eye(p, x, y, z, to, lid, bad = 0) {
  const d = to ? Math.hypot(to[0] - x, to[1] - y) || 1 : 1, lx = to ? (to[0] - x) / d * 10 : Math.sin(p.t * .7) * 7, ly = to ? (to[1] - y) / d * 5 : 1, wink = !to && p.t % 4.3 < .14 ? .15 : 1, H = 15 * lid * wink, c = bad ? CORAL : BLUE;
  p.raw((g) => {
    g.translate(x, y); g.scale(z, z); g.fillStyle = 'rgba(4,8,13,.72)'; g.beginPath(); g.ellipse(0, 0, 36, 22, 0, 0, 7); g.fill(); const shape = () => { g.beginPath(); g.moveTo(-27, 0); g.quadraticCurveTo(0, -H * 2, 27, 0); g.quadraticCurveTo(0, H * 2, -27, 0); g.closePath(); }; shape(); g.fillStyle = '#DCE8F2'; g.fill();
    g.save(); shape(); g.clip(); g.fillStyle = css(blend(c, [10, 30, 60], .25)); g.beginPath(); g.arc(lx, ly, 10, 0, 7); g.fill(); g.fillStyle = css(INK); g.beginPath(); g.arc(lx, ly, 5, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(lx - 3, ly - 3.4, 2, 0, 7); g.fill(); g.restore(); shape(); g.strokeStyle = css(c); g.lineWidth = 2.6; g.stroke();
  });
}

/* ---------- the scene ---------- */
export default {
  id: 'tls-handshake', rule: 'Both sides send half a key in the open. Only they can put the whole one together.', made: '25 to 40 times slower than life, with tiny numbers. Real ones have 77 digits or more',
  create({ ring, mini }) {
    const st = createStory(CHAPTERS, { ring }), NAMES = { copies: 'copies every packet', again: 'sends old packets again', answers: 'answers like a server' }; let v = {}, idle = 0, spot = null, calm = 0;
    const fresh = (v) => on({ version: v.version, rtt: v.rtt, middle: v.middle, check: v.check !== 'no', ask: v.version === '0rtt' ? 'pay' : 'page' }, { two: v.version === '0rtt' ? 1 : 0 });
    const loop = (x, dt) => { if (x.year) { flow(x, dt); return; } x.to = x.run.end + 30; flow(x, dt); if (there(x) && (idle += dt) > 2.6) { idle = 0; st.open(fresh(v), loop); } }, begin = () => { idle = 0; st.open(fresh(v), loop); };
    if (mini) { const round = (x, dt) => { x.to = 235; x.rate = 62; flow(x, dt); if (there(x)) st.open(on({}), round); }; st.open(on({}), round); }
    const verdict = (q) => { const t = new Talk({ version: q.version, middle: q.who === 'answers' ? 'answers' : 'copies', check: false }); if (q.who === 'again') t.replay(t.end + 15, t.flights.findIndex((f) => f.list.some((l) => l.name === 'request')), 'server'); return t; };
    const scene = {
      chapters: st.chapters, follow: st.follow, tick: st.tick, get rest() { return st.rest; }, close: 'Two halves travel open, and the key never travels at all. The certificate says whose half it is.',
      facts() { const x = st.x, wait = (r) => `${Math.round(Math.min(x.ms, r.mark.request ?? x.ms))} ms`; return x.old ? [['TLS 1.2 waits', wait(x.old)], ['TLS 1.3 waits', wait(x.run)]] : x.two ? [['Time', `${Math.round(x.ms)} ms`], ['Paid', paid(x)]] : [['Time', `${Math.round(x.ms)} ms`], ['Read in the middle', `${readable(x).length} of ${seen(x).length}`]]; },

      /* ---------- break it ---------- */
      lead: 'Choose what the two speak, and what the one in the middle does.',
      knobs: [
        { kind: 'dial', id: 'rtt', name: 'Round trip', value: 100, list: [20, 50, 100, 150, 200, 300], show: (n) => `${n} ms` },
        { kind: 'pick', id: 'version', name: 'They speak', value: '1.3', options: [['1.3', 'TLS 1.3'], ['0rtt', '1.3 with a ticket'], ['1.2', 'TLS 1.2'], ['rsa', '1.2, old keys']] },
        { kind: 'pick', id: 'middle', name: 'The one in the middle', value: 'copies', options: [['copies', 'copies everything'], ['answers', 'answers itself']] },
        { kind: 'pick', id: 'check', name: 'The browser checks the certificate', value: 'yes', options: [['yes', 'yes'], ['no', 'no']] },
        { kind: 'do', id: 'again', head: 'Afterwards', name: 'Send the copies again', what: 'the same packets, once more' }, { kind: 'do', id: 'steal', name: 'Steal the private key', what: 'one year later' },
      ],
      free(q) { v = { ...q }; begin(); }, set(q) { v = { ...q }; begin(); },
      press(id) {
        const x = st.x, t = x.run, request = t.flights.findIndex((f) => f.from === 'browser' && f.list.some((l) => l.name === 'request'));
        const again = () => { if (request < 0) return; const at = Math.max(x.ms, t.end) + 8; x.ms = Math.max(x.ms, t.end); t.replay(at, request, x.two ? 'second' : 'server'); x.year = 1; x.to = t.end + 40; }, steal = () => { x.ms = Math.max(x.ms, t.end); t.steal(x.ms + 4); x.year = 2; x.to = x.ms + 40; };
        if (id === 'again') { again(); return undefined; } if (id === 'steal') { steal(); return undefined; }
        if (id === 'eye') return { name: 'The one in the middle', what: t.leaked(x.ms) ? `It has read the password: ${WORD}.` : `It has ${seen(x).length} letters and can read ${readable(x).length} of them.`, acts: [['Send the copies again', again], ['Steal the private key', steal]] };
        if (id === 'browser') return { name: 'The browser', what: knows(x, 'browser', 'key') ? `Its secret is made up for this connection only. The key is ${knows(x, 'browser', 'key')}.` : 'It has no key yet, so it cannot send anything secret.', acts: [] };
        return { name: SITE, what: 'It has a private key for its certificate. With that it signs, and nobody else can.', acts: [['Steal that private key', steal]] };
      },
      tell() {
        const x = st.x, t = x.run, m = t.mark.request, pays = v.version === '0rtt', read = x.ms >= (t.mark.read ?? Infinity), n = trips({ version: v.version }), done = x.ms >= t.end, wait = m === 0 ? 'The first request leaves at once' : `The first request leaves after ${m} ms, ${n === 1 ? 'one round trip' : `${spelled(n)} round trips`}`;
        if (x.year === 2) { const has = knows(x, 'middle', 'private'); if (v.middle === 'answers' && v.check === 'no') return { text: 'It has read everything long ago. Nobody looked at the certificate.', bad: 1, acts: [['Check the certificate', (d) => d.put('check', 'yes')]] }; if (v.version === 'rsa' && has && t.leaked(x.ms)) return { text: `The stolen key opens the old copy, and in it lies the key of the connection. The password is **${WORD}**.`, bad: 1, acts: [['Use TLS 1.3', (d) => d.put('version', '1.3')]] }; if (t.mark.stop !== undefined && !pays) return { text: 'There is nothing to open. The browser had stopped before it sent anything secret.', acts: [['Let the listener only copy', (d) => d.put('middle', 'copies')]] }; return { text: 'The stolen key can sign, but it opens nothing. The secrets behind the two halves were thrown away a year ago.', acts: [['Try it with the old keys', (d) => d.put('version', 'rsa')]] }; }
        if (x.year === 1) { if (paid(x) > 20) return { text: `A second server of the shop opened the copy. You have paid **${paid(x)}** instead of 20.`, bad: 1, acts: [['Do without the ticket', (d) => d.put('version', '1.3')]] }; if (pays && v.middle === 'answers' && paid(x)) return { text: 'The one in the middle cannot open the early letter, but it can deliver it. The shop opened the copy and booked 20.', bad: 1, acts: [['Do without the ticket', (d) => d.put('version', '1.3')]] }; return { text: refused(x) ? 'The copy does not open any more. It was sealed with the key of another connection.' : t.mark.stop !== undefined ? 'There is no request to copy. The browser has stopped.' : 'The copy is on its way.', acts: [['What if it had a ticket?', (d) => d.put('version', '0rtt')]] }; }
        if (v.middle === 'answers') { if (v.check === 'no') return { text: pays ? (read ? 'The one in the middle has no use for the ticket. So the browser sends the payment again, with the wrong key, and it is read.' : 'The one in the middle does not know the ticket. It answers with its own half, and nobody looks who it is.') : t.leaked(x.ms) ? `Every letter was sealed, and the one in the middle has read **${WORD}**.` : 'The one in the middle makes one key with each side. The browser does not look who it is.', bad: 1, acts: [['Check the certificate', (d) => d.put('check', 'yes')]] }; return { text: knows(x, 'browser', 'cert') ? `The browser stops after ${t.mark.stop} ms: no authority has signed this certificate. ${pays ? 'The payment has left already, but only the shop can open that letter.' : 'The password stays where it is.'}` : v.version === 'rsa' ? 'The one in the middle answers with a certificate that it made itself.' : 'The one in the middle answers with its own half of a key.', acts: [['Do not check it', (d) => d.put('check', 'no')]] }; }
        if (v.check === 'no' && !pays) return { text: 'Nobody looks at the certificate. It goes well this time, because the one in the middle only copies.', acts: [['Let it answer itself', (d) => d.put('middle', 'answers')]] };
        if (v.version === '0rtt') return { text: `${wait}, sealed with the ticket. But the listener can send that packet again.`, acts: done ? [['Send the copy again', () => scene.press('again')]] : [] };
        if (v.version === 'rsa') return { text: `${wait}. The browser sends the key itself, sealed for the private key of the server.`, acts: done ? [['Steal that private key', () => scene.press('steal')]] : [] };
        if (v.version === '1.2') return { text: `${wait}. The certificate crosses the wire open.`, acts: [['Compare with TLS 1.3', (d) => d.put('version', '1.3')]] };
        return { text: `${wait}. The listener can read two letters: the shop’s name and both halves.`, acts: [['Compare with TLS 1.2', (d) => d.put('version', '1.2')]] };
      },
      meters() { const x = st.x, t = x.run; return [['Waiting', t.mark.request === undefined ? 'for ever' : `${v.version === '0rtt' ? 0 : trips({ version: v.version }) * v.rtt} ms`], ['Read in the middle', `${readable(x).length} of ${seen(x).length}`], v.version === '0rtt' ? ['The payment', paid(x) > 20 ? 'came twice' : x.ms >= (t.mark.read ?? Infinity) ? 'is known' : 'is safe', paid(x) > 20 || x.ms >= (t.mark.read ?? Infinity)] : ['The password', t.leaked(x.ms) ? 'is known' : 'is safe', t.leaked(x.ms)]]; },
      spots: () => spot || [],

      /* ---------- mission ---------- */
      mission: {
        name: 'Sealed is enough', say: 'In the test system, somebody has switched off the certificate check.', tempt: 'The certificate check only makes trouble in the test system, so it is off. The traffic is still encrypted, so nobody can read the password.', goal: 'Decide what the one in the middle does, until it has read the password.',
        knobs: [{ kind: 'pick', id: 'who', name: 'The one in the middle', value: 'copies', options: Object.entries(NAMES) }, { kind: 'pick', id: 'version', name: 'They speak', value: '1.3', options: [['1.3', 'TLS 1.3'], ['1.2', 'TLS 1.2']] }],
        check(q) {
          const t = verdict(q), sealed = t.notes.filter((n) => !n.open).length; if (t.leaked()) return { ok: 'broken', said: `Every letter with a secret in it was sealed. The one in the middle opened it with a key of its own and read ${WORD}.` };
          return { ok: 'same', said: q.who === 'again' ? 'The server cannot open the old letters. They were sealed with the key of another connection.' : `It has copied ${sealed} sealed letters and can open none of them. The two halves are not enough to make the key.` };
        },
        watch: (q) => `The browser does not check anything. The one in the middle ${NAMES[q.who]}.`, hint: 'The browser has a key with somebody. Does it know with whom?', why: 'A key only says that nobody else can read along. It does not say who is at the other end. That is the job of the certificate and its signature, so for a test system, add your own authority instead of switching the check off.', breaks: { who: 'answers' },
      },
      stand(q) { st.open({ ...on({ version: q.version, middle: q.who === 'answers' ? 'answers' : 'copies', check: false }) }, () => {}); },
      trial(q, instant) { const run = verdict(q); st.play({ run, ms: 0, to: run.end + 24, rate: q.who === 'answers' ? 26 : RATE }, { live: flow, secs: 1, until: there }, instant); },
      draw,
    };

    /* ---------- the picture ---------- */
    function draw(p) { const x = st.x; if (!x) return; if (p.mini) tile(p, x); else if (x.old) race(p, x); else wire(p, x); }
    const tint = (l) => (l.key === 10 || l.key === 21 ? VIOLET : l.key === 7 ? [255, 170, 110] : TEAL);
    /* the letters of a flight, one behind the other. focus: on a phone only the letter under the eye shows its words */
    function letters(p, run, ms, at, { size, side = 0, words = 1 }) {
      let near = null; const S = p.slim, M = p.mini;
      for (const f of run.flights) {
        if (ms < f.at || ms >= f.till) continue; const end = (who, other) => (who === 'middle' && at.sides ? at.sides[+(other !== 'browser')] : at[who]), a = end(f.from, f.to), b = end(f.to, f.from), path = arc(a, b, 0), us = f.list.map((_, i) => Talk.where(f, i, ms)), hot = us.reduce((q, u, i) => (Math.abs(u - .5) < Math.abs(us[q] - .5) ? i : q), 0);
        f.list.forEach((l, i) => {
          const u = us[i]; if (u <= 0 || u >= 1) return; const [X, Y] = path(u), full = words && !M && (!S || f.list.length === 1 || i === hot), t = l.open ? (S || f.list.length > 1 || a[0] > at.browser[0] + 1 || f.to === 'middle' ? l.short : l.long) : '', fade = clamp(Math.min(u, 1 - u) * (at.sides ? 7 : 14)), h = size * 1.95; if (!near || Math.abs(u - .5) < near.d) near = { d: Math.abs(u - .5), x: X, y: Y, open: l.open, f };
          if (l.open) { const w = full ? p.text(t, size, 700) + size * 1.25 : size * 2.2; p.raw((g) => { g.globalAlpha = fade; card(g, X, Y, w, h, full ? t : '', size); }); } else { const w = size * 3.1; p.raw((g) => { g.globalAlpha = fade; shut(g, X, Y, w, h, tint(l)); }); padlock(p, X, Y - size * .06, 1, { z: size / 13.5, a: fade }); if (full) { const below = side > 0; p.raw((g) => { FONT(g, 650, size); g.textAlign = 'center'; g.globalAlpha = fade; g.lineWidth = size * .28; g.strokeStyle = 'rgba(6,11,17,.9)'; const q = what(l, S), y = below ? Y + h / 2 + size * 1.05 : Y - h / 2 - size * (S ? .3 : .5); g.strokeText(q, X, y); g.fillStyle = css(PAPER); g.fillText(q, X, y); }); } }
        });
      }
      return near;
    }
    /* what lies on the table of the listener: every copy falls from the wire to its own place */
    function pile(p, x, from, X, Y, W, size) {
      let cx = X, cy = Y, rows = 1; const S = p.slim, h = size * 1.95, all = x.run.notes, spots = all.map((n) => { const w = n.open ? p.text(S ? n.short : n.long, size, 700) + size * (S ? .95 : 1.25) : S ? 26 : size * 2.75; if (cx + w > X + W + 1) { cx = X; cy += h + (S ? 5 : 8); rows++; } const q = [cx + w / 2, cy + h / 2, w]; cx += w + (S ? 4 : 7); return q; });
      all.forEach((n, i) => {
        if (n.at > x.ms) return; const u = ease(clamp((x.ms - n.at) / 15)), [tx, ty, w] = spots[i], X1 = lerp(from[0], tx, u), Y1 = lerp(from[1], ty, u * u), read = !n.open && x.run.reads(n, x.ms);
        if (n.open || read) { const t = read ? opened(n, S) : S ? n.short : n.long, w1 = read ? p.text(t, size, 700) + size * 1.25 : w; p.raw((g) => { g.globalAlpha = .35 + .65 * u; card(g, X1 + (read ? Math.max(0, (w1 - w) / 2) : 0), Y1, w1, h, u > (S ? .95 : .7) ? t : '', size, n.word || read); }); } else { p.raw((g) => { g.globalAlpha = .35 + .65 * u; shut(g, X1, Y1, w, h, tint(n)); }); padlock(p, X1, Y1 - size * .05, 1, { z: size / 14.5, a: .35 + .65 * u }); }
      });
      return rows;
    }
    const flash = (x, who, k) => { const n = x.run.news.findLast((q) => q.who === who && q.what === k && q.at <= x.ms + 1e-6); return n ? clamp(1 - (x.ms - n.at) / 22) : 0; };

    function wire(p, x) {
      const { w, h, slim: S } = p, run = x.run, s = small(p), me = (k) => knows(x, 'browser', k), you = (k) => knows(x, 'server', k), mid = (k) => knows(x, 'middle', k), active = run.o.middle === 'answers', plain = run.o.version === 'none', none = run.o.version === 'none' || run.o.version === 'ticket';
      const cy = S ? Math.min(66, h * .26) : h * .285, L = S ? 97 : 208, R = w - (S ? 42 : 124), two = x.two, y1 = two ? cy - (S ? 16 : 24) : cy, y2 = cy + (S ? 26 : 52), C = [(L + R) / 2, (cy + y1) / 2], top = S ? Math.min(108, h * .43) : h * .485, H = h - top - (S ? 4 : 12), gap = S ? 5 : 12, W = (w - (S ? 8 : 28) - gap * 2) / 3, X = (i) => (S ? 4 : 14) + i * (W + gap), pad = S ? 6 : 13, stop = me('cert') && me('cert') !== 'fits', safe = me('safe'), size = S ? 14 : 15;
      const at = { browser: [L, cy], server: [R, y1], middle: C, second: [R, y2] }, bw = S ? 48 : 92, bh = S ? 40 : 62;

      /* the wire, and who sits at its ends */
      const busy = run.flights.some((f) => x.ms >= f.at && x.ms < f.till && !f.again), again = run.flights.some((f) => f.again && x.ms >= f.at && x.ms < f.till);
      if (active) { cable(p, 'w1', at.browser, [C[0] - bw / 2, C[1]], { warm: busy ? .6 : 0 }); cable(p, 'w2', [C[0] + bw / 2, C[1]], at.server, { warm: busy ? .6 : 0 }); } else cable(p, 'w', at.browser, at.server, { warm: busy ? .6 : 0 });
      if (two) cable(p, 'w3', [C[0], C[1]], at.second, { warm: again ? 1 : 0, dim: again ? 0 : 1 });
      const ux = w - (S ? 24 : 78), uz = two ? (S ? .42 : .74) : S ? .6 : 1.2, got = you('got') || you('key'), pay2 = knows(x, 'second', 'paid') > 20;
      unit(p, 'srv', 'app', ux, y1 + (two ? (S ? 8 : 18) : S ? 13 : 32), { z: uz, on: you('key') && !plain ? 1 : 0, act: busy ? .8 : .3, name: two || S ? '' : SITE }); if (two) unit(p, 'srv2', 'app', ux, y2 + (S ? 12 : 20), { z: uz, bad: pay2 ? 1 : 0, act: again ? .9 : .2 }); if (two && !S) { p.word('sn1', ux + 34, y1 + 10, 'one', { size: s, color: SUB }); p.word('sn2', ux + 34, y2 + 12, 'two', { size: s, color: SUB }); }
      const wx = S ? 4 : 14, wy = S ? 14 : cy - 80, ww = S ? 92 : 194, wh = S ? Math.min(86, top - 24) : 150, bar = S ? 23 : 32, bad = stop || (plain && x.ms > 25); p.plate('win', wx, wy, ww, wh, { fill: [18, 29, 41], see: .97, r: S ? 7 : 11, warm: safe && !stop ? .8 : 0, bad: bad ? 1 : 0 }); p.bar('winb', wx + 1.5, wy + 1.5, ww - 3, bar, { color: [32, 48, 65], r: S ? 6 : 9 });
      if (!plain) padlock(p, wx + (S ? 12 : 20), wy + bar / 2 - 1, safe && !stop ? 1 : 0, { z: S ? .72 : .95 }); p.word('wint', wx + (plain ? (S ? 7 : 12) : S ? 23 : 36), wy + bar / 2 + s * .38, S ? 'shop' : SITE, { size: s, weight: 650, color: PAPER, max: ww - 40 });
      const pg = me('page') || (run.mark.page !== undefined && x.ms >= run.mark.page), [a, b] = stop ? ['Stopped', me('cert') === 'signer' ? 'unknown signer' : 'wrong signature'] : run.o.version === 'ticket' ? ['See you soon', me('ticket') ? 'ticket kept' : ''] : pg ? [run.o.ask === 'pay' ? 'Thank you' : 'Your orders', run.o.ask === 'pay' ? 'paid 20' : 'one lamp'] : safe || plain ? [run.o.ask === 'pay' ? 'Paying' : 'Logging in', plain ? WORD : 'sealed'] : [me('ticket') ? 'Paying' : 'Connecting', me('ticket') ? 'sealed' : 'please wait'];
      p.word('winA', wx + (S ? 7 : 14), wy + bar + (S ? 20 : 34), a, { size: S ? 14 : 19, weight: 700, color: stop ? CORAL : PAPER, max: ww - (S ? 12 : 26) }); if (!S || wh > 62) p.word('winB', wx + (S ? 7 : 14), wy + bar + (S ? 38 : 58), b, { size: s, color: stop || (plain && !pg) ? CORAL : SUB, max: ww - (S ? 12 : 26) });
      if (!S) p.raw((g) => { g.fillStyle = 'rgba(125,137,148,.22)'; const n = pg ? 1 : clamp(x.ms / (run.mark.page || run.end || 100)); g.beginPath(); g.roundRect(wx + 14, wy + bar + 78, ww - 28, 7, 3.5); g.fill(); g.fillStyle = css(stop ? CORAL : pg ? TEAL : BLUE, .9); g.beginPath(); g.roundRect(wx + 14, wy + bar + 78, Math.max(7, (ww - 28) * (stop ? 1 : n)), 7, 3.5); g.fill(); });

      /* three notebooks: who knows what */
      const key = me('key'), fits = me('cert'), ticketed = run.o.version === '0rtt' || run.o.version === 'ticket', r1 = top + (S ? 24 : 35), h1 = S ? 38 : 50, r2 = r1 + h1 + (S ? 7 : 11), h2 = S ? 42 : 56, r3 = r2 + h2 + (S ? 18 : 30), room = (y) => y < top + H - 4;
      const chips = (k, x0, list) => { const g = S ? 5 : 8, all = list.reduce((q, l) => q + l[3], 0); let at = x0 + pad; list.forEach(([n, name, t, part, o = {}]) => { const wd = (W - pad * 2 - g * (list.length - 1)) * part / all; p.chip(k + n, at, r1, wd, h1, name, t, { size: S ? 15 : 18, ...o }); at += wd + g; }); };
      panel(p, 'pl', X(0), top, W, H, S ? 'Browser' : 'The browser knows', { warm: key && !stop && !plain ? .6 : 0, bad: stop ? 1 : 0 }); panel(p, 'pr', X(2), top, W, H, S ? 'Server' : two ? 'The shop knows' : 'The server knows', { warm: you('key') && !plain && !two ? .6 : 0, bad: paid(x) > 20 ? 1 : 0 });
      if (plain) { [[0, 1], [2, x.ms >= 50]].forEach(([i, yes]) => { if (yes) p.chip('pw' + i, X(i) + pad, r1, W - pad * 2, h2, 'password', WORD, { size: S ? 16 : 22 }); }); }
      else {
        const mine = me('half'), own = run.secret, theirs = power(G, own[active ? 'middle' : 'server']), long = !S && !ticketed; if (me('ticket')) chips('l', X(0), [['t', 'ticket', me('ticket'), 1, { on: 1, warm: flash(x, 'browser', 'ticket') }], ...(mine ? [['h', S ? 'half' : 'half, sent', mine, 1.3]] : [])]); else if (mine) chips('l', X(0), [['s', 'secret', me('secret'), S ? 1.15 : .62], ['h', S ? 'half' : 'its half, sent', long ? sum(G, own.browser, mine) : mine, S ? 1 : 1.55]]);
        if (key && run.o.version !== 'ticket') { p.chip('lk', X(0) + pad, r2, W - pad * 2, h2, 'key', me('secret') && !S ? sum(theirs, own.browser, key) : key, { on: 1, warm: flash(x, 'browser', 'key'), size: S ? 18 : 22 }); keyShape(p, X(0) + W - pad - (S ? 22 : 34), r2 + h2 * .56, S ? .85 : 1.3); }
        if (run.o.version === 'rsa' && key) p.word('lrsa', X(0) + pad, r1 + (S ? 14 : 24), S ? 'made it alone' : 'thought of the key itself', { size: s, max: W - pad * 2 });
        if (fits) [['by an authority', 'authority', fits !== 'signer'], ['signs both halves', 'signature', fits !== 'signature']].forEach(([l1, l2, ok], i) => { const y = r3 + i * (S ? 17 : 25); if (!room(y) || (i && run.o.version === 'rsa')) return; mark(p, X(0) + pad + (S ? 5 : 7), y - s * .34, ok, S ? .8 : 1); p.word('chk' + i, X(0) + pad + (S ? 15 : 21), y, S ? l2 : i ? l1 : `signed ${l1}`, { size: s, color: ok ? PAPER : CORAL, weight: ok ? 500 : 650, max: W - pad - (S ? 18 : 32) }); });
        else if (!run.o.check && key) { mark(p, X(0) + pad + (S ? 5 : 7), r3 - s * .34, false, S ? .8 : 1); p.word('chk0', X(0) + pad + (S ? 15 : 21), r3, S ? 'not checked' : 'certificate not checked', { size: s, color: CORAL, weight: 650, max: W - pad - (S ? 18 : 32) }); }
        /* the server, or the shop with its till */
        if (ticketed) { if (you('ticket')) chips('r', X(2), [['t', 'ticket', you('ticket'), 1, { on: 1 }], ...(you('key') && run.o.version === '0rtt' ? [['k', S ? 'key' : 'fresh key', you('key'), 1.3, { warm: flash(x, 'server', 'key') }]] : [])]); if (run.o.version === '0rtt') p.chip('paid', X(2) + pad, r2, W - pad * 2, h2, 'paid', paid(x), { size: S ? 20 : 28, bad: paid(x) > 20 ? 1 : 0, on: paid(x) === 20 ? 1 : 0, warm: 0 }); }
        else { const yk = you('key'), sh = you('half'); if (sh) chips('r', X(2), [['s', 'secret', you('secret'), S ? 1.15 : .62], ['h', S ? 'half' : 'its half, sent', S ? sh : sum(G, run.secret.server, sh), S ? 1 : 1.55]]); if (yk) { p.chip('rk', X(2) + pad, r2, W - pad * 2, h2, 'key', S || run.o.version === 'rsa' ? yk : sum(power(G, run.secret[active ? 'middle' : 'browser']), run.secret.server, yk), { on: 1, warm: flash(x, 'server', 'key'), size: S ? 18 : 22 }); keyShape(p, X(2) + W - pad - (S ? 22 : 34), r2 + h2 * .56, S ? .85 : 1.3); } if (you('got') && room(r3)) p.word('rgot', X(2) + pad, r3, S ? WORD : `password ${WORD}`, { size: s, color: PAPER, max: W - pad * 2 }); }
      }

      /* the one in the middle */
      const leak = run.leaked(x.ms), size2 = S ? 14 : 14.5; panel(p, 'pm', X(1), top, W, H, active ? (S ? 'In the middle' : 'The one in the middle knows') : S ? 'Listener' : 'The listener has', { bad: leak ? 1 : 0 });
      if (active) {
        if (mid('half')) chips('m', X(1), [['s', 'secret', mid('secret'), S ? 1.15 : .62], ['h', S ? 'half' : 'its half, sent', S ? mid('half') : sum(G, run.secret.middle, mid('half')), S ? 1 : 1.55]]); const kw = (W - pad * 2 - 6) / 2; [['keyLeft', 'with browser', 0], ['keyRight', 'with server', 1]].forEach(([k, n, i]) => { if (mid(k)) p.chip('m' + k, X(1) + pad + i * (kw + 6), r2, kw, h2, S ? 'key' : 'key ' + n, mid(k), { on: 1, warm: flash(x, 'middle', k), size: S ? 18 : 22 }); });
        if (mid('word')) p.raw((g) => { const t = run.o.ask === 'pay' ? 'pay 20' : S ? WORD : `password ${WORD}`, u = ease(clamp((x.ms - run.mark.read) / 12)); card(g, lerp(C[0], X(1) + W / 2, u), lerp(C[1], Math.min(r3 + (S ? 2 : 6), top + H - (S ? 15 : 20)), u), p.text(t, size, 700) + size * 1.4, size * 1.95, t, size, 1); });
      } else {
        const rows = run.notes.length ? pile(p, x, C, X(1) + pad, top + (S ? 25 : 36), W - pad * 2, size2) : 0, yk = top + H - (S ? 44 : 61), clear = top + (S ? 25 : 36) + rows * (size2 * 1.95 + (S ? 5 : 8)) < yk + 2, priv = mid('private');
        if (!none && clear) { const k17 = run.o.version === 'rsa' && priv; p.chip('mk', X(1) + pad, yk, W - pad * 2, S ? 38 : 50, priv && !k17 ? (S ? 'stolen' : 'stolen, but only signs') : 'key', k17 ? run.b.key : priv ? (S ? 'signs' : 'the private key') : S ? '?' : ticketed ? '?' : '? to the ? mod 23', { dim: priv ? 0 : 1, bad: k17 ? 1 : 0, size: S ? 17 : 18 }); }
      }

      /* letters on the wire, and the eye that follows them */
      const ends = active ? { ...at, sides: [[C[0] - bw / 2 - (S ? 8 : 16), C[1]], [C[0] + bw / 2 + (S ? 8 : 16), C[1]]] } : at, near = letters(p, run, x.ms, ends, { size, side: 0 }), spy = near && !near.f.again && Math.abs(near.x - C[0]) < (S ? 90 : 190) ? near : null, ey = active ? C[1] : C[1] - (S ? 44 : 68);
      if (active) { p.plate('box', C[0] - bw / 2, C[1] - bh / 2, bw, bh, { fill: [40, 24, 26], see: .98, bad: 1, r: 9 }); eye(p, C[0], ey, S ? .68 : 1.25, near ? [near.x, near.y + 1] : null, leak ? 1.05 : .85, 1); } else { if (spy) p.raw((g) => { const r = 1 - clamp(Math.abs(spy.x - C[0]) / (S ? 90 : 190)), q = g.createLinearGradient(0, ey, 0, C[1]); q.addColorStop(0, css(spy.open ? YELLOW : BLUE, .34 * r)); q.addColorStop(1, css(spy.open ? YELLOW : BLUE, .05 * r)); g.fillStyle = q; g.beginPath(); g.moveTo(C[0] - 6, ey + 8); g.lineTo(spy.x - (S ? 16 : 34), C[1] - 8); g.lineTo(spy.x + (S ? 16 : 34), C[1] - 8); g.lineTo(C[0] + 6, ey + 8); g.fill(); }); eye(p, C[0], ey, S ? .66 : 1.15, spy ? [spy.x, spy.y] : null, spy ? (spy.open ? 1.1 : .5) : .85, leak); }
      if (!S) p.word('eyeN', C[0] + (active ? 0 : 50), active ? C[1] + bh / 2 + 22 : ey + 5, active ? 'answers itself' : 'copies everything', { size: s, color: active ? CORAL : SUB, weight: active ? 650 : 500, align: active ? 'center' : 'left' });
      if (refused(x)) { const q = run.news.findLast((n) => n.what === 'refused' && n.at <= x.ms + 1e-6), e = q.who === 'second' ? at.second : at.server; badge(p, S ? 'does not open' : 'does not open', e[0] - (S ? 24 : 58), e[1] + (S ? 0 : 0), { back: CORAL }); }
      if (pay2) badge(p, S ? '20 more' : 'opened: pay 20', at.second[0] - (S ? 24 : 58), at.second[1], { back: CORAL }); if (x.year === 2) badge(p, 'one year later', C[0], S ? 10 : 18, { back: YELLOW });
      spot = [{ id: 'eye', label: 'The one in the middle', x: C[0] - (S ? 26 : 48), y: ey - (S ? 18 : 30), w: S ? 52 : 96, h: S ? 36 : 60 }, { id: 'browser', label: 'The browser', x: wx, y: wy, w: ww, h: wh }, { id: 'server', label: 'The server', x: ux - (S ? 24 : 46), y: y1 - (S ? 32 : 52), w: S ? 46 : 92, h: S ? 50 : 104 }].map((q) => ({ ...q, y: Math.max(0, q.y) }));
    }

    /* old and new next to each other, and below how the time adds up */
    function race(p, x) {
      const { w, h, slim: S } = p, s = small(p), L = S ? 42 : 176, R = w - (S ? 38 : 104), ys = S ? [38, 92] : [h * .16, h * .4], C = (L + R) / 2, top = S ? 126 : h * .55, size = S ? 14 : 14.5; let look = null;
      [['TLS 1.2', x.old], ['TLS 1.3', x.run]].forEach(([n, run], i) => {
        const y = ys[i], key = run.know('browser', 'key', x.ms), sk = run.know('server', 'key', x.ms), busy = run.flights.some((f) => x.ms >= f.at && x.ms < f.till), left = x.ms >= run.mark.request; cable(p, 'c' + i, [L, y], [R, y], { warm: busy ? .6 : 0 }); unit(p, 'u' + i, 'people', S ? 20 : 142, y + (S ? 8 : 18), { z: S ? .4 : .78, on: key ? 1 : 0 }); unit(p, 'v' + i, 'app', w - (S ? 20 : 66), y + (S ? 11 : 24), { z: S ? .4 : .78, on: sk ? 1 : 0, act: busy ? .8 : .2 });
        p.word('n' + i, S ? 44 : 16, S ? y - 19 : y + 2, n, { size: S ? 14 : 19, weight: 750, color: PAPER }); if (!S) p.word('m' + i, 16, y + 23, left ? 'asks' : key ? 'has a key' : 'waits', { size: s, color: left ? YELLOW : SUB }); if (key) keyShape(p, S ? 114 : 142, S ? y - 24 : y + 48, S ? .6 : .8); if (sk) keyShape(p, w - (S ? 20 : 66), S ? y - 27 : y + 48, S ? .6 : .8);
        const near = letters(p, run, x.ms, { browser: [L, y], server: [R, y], middle: [C, y] }, { size, side: S ? (i ? 1 : 0) : i ? 1 : 0 }); if (near && (!look || near.d < look.d)) look = near;
      });
      eye(p, C, (ys[0] + ys[1]) / 2, S ? .44 : .95, look ? [look.x, look.y] : null, look ? (look.open ? 1.1 : .55) : .85); const most = Math.max(300, x.run.mark.page), names = (run, f) => { const l = f.list, a = l[0]; return l.some((q) => q.name === 'request') ? 'request' : l.some((q) => q.page) ? 'page' : a.again ? 'wrong kind' : f.from === 'server' ? (l.some((q) => q.cert) ? 'certificate' : a.name) : a.half ? (a.name === 'hello' ? 'hello, half' : 'half') : a.name; };
      const rows = [['TLS 1.2', x.old], ['TLS 1.3', x.run]].map(([name, run]) => ({ name, blocks: run.flights.map((f) => { const t = names(run, f), ask = t === 'request'; return { from: f.at, to: f.till, t, tint: ask ? undefined : f.from === 'browser' ? [40, 92, 150] : t === 'page' ? [62, 74, 88] : [26, 112, 104], on: ask ? 1 : 0 }; }) }));
      const q = lanes(p, 'lane', S ? 4 : 14, top, w - (S ? 14 : 38), h - top - (S ? 4 : 12), rows, { span: [0, most], now: x.ms, head: S ? 58 : 84, ticks: S ? [0, 100, 200, 300] : [0, 50, 100, 150, 200, 250, 300], unit: ' ms' });
      if (!S) [x.old, x.run].forEach((run, i) => { if (x.ms >= run.mark.request) p.tag('tg' + i, q.x(run.mark.request) + 4, q.y(i) - 24, `${run.mark.request} ms`, { up: 1, tint: YELLOW }); });
    }

    /* the tile: open cards go out and back, then everything is sealed, and a key appears on both sides */
    function tile(p, x) {
      const { w, h } = p, cy = 40, L = 42, R = w - 42, C = w / 2, run = x.run, at = { browser: [L, cy], server: [R, cy], middle: [C, cy] }, bk = knows(x, 'browser', 'key'), sk = knows(x, 'server', 'key'); cable(p, 'w', at.browser, at.server, { warm: .4 }); unit(p, 'b', 'people', 24, cy + 10, { z: .56, on: bk ? 1 : 0 }); unit(p, 's', 'app', w - 24, cy + 14, { z: .56, on: sk ? 1 : 0, act: .7 }); if (bk) keyShape(p, 25, cy + 40, .95); if (sk) keyShape(p, w - 23, cy + 40, .95);
      const near = letters(p, run, x.ms, at, { size: 10 }); eye(p, C, 14, .5, near ? [near.x, near.y] : null, near ? (near.open ? 1.1 : .55) : .85); let k = 0; const n = run.notes.length, d = 23; run.notes.forEach((l, i) => { if (l.at > x.ms) return; const u = ease(clamp((x.ms - l.at) / 20)), X = lerp(C, C + (i - (n - 1) / 2) * d, u), Y = lerp(cy, h - 20, u * u); k++; if (l.open) p.raw((g) => { g.globalAlpha = .3 + .7 * u; card(g, X, Y, 19, 15, '', 9); }); else { p.raw((g) => { g.globalAlpha = .3 + .7 * u; shut(g, X, Y, 19, 15, TEAL); }); padlock(p, X, Y, 1, { z: .5, a: .3 + .7 * u }); } });
    }
    return scene;
  },
};
