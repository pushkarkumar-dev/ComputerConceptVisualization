/* QUIC against TCP with TLS: time runs to the right, the server is the upper line and the phone the lower one. What travels between them draws its own way.
   When something arrives, who has to wait and what a new address costs comes from run/sims/ladder.js. */
import { createStory, proves, unit, cable, badge, padlock, small } from '../kit.js';
import { clamp, lerp, ease, css, blend, YELLOW, BLUE, TEAL, VIOLET, CORAL, PAPER, SUB, INK, GREY } from '../pen.js';
import { Ladder, firstByte, strike, FILES } from '../sims/ladder.js';

const RATE = 50, TINT = [BLUE, VIOLET, TEAL, [226, 180, 120], [150, 170, 190]], SAY = { tcp: 'TCP + TLS 1.3', tcp12: 'TCP + TLS 1.2', quic: 'QUIC' };
const two = (o, rest = {}) => ({ up: new Ladder({ way: 'tcp', ...o, blocked: false }), low: new Ladder({ way: 'quic', ...o }), ms: 0, to: 0, rate: RATE, span: 330, ...rest });
const go = (to) => (x) => { x.to = to; }, there = (x) => x.ms >= x.to - 1e-6, put = (x, o, rest) => { const n = two(o, rest); Object.assign(x, { up: n.up, low: n.low, ms: 0, to: 0, span: n.span, rate: n.rate, ...rest }); };
function flow(x, dt) {
  if (x.ms >= x.to) return; const a = x.ms, b = x.ms = Math.min(x.to, a + dt * x.rate), now = (t) => t !== null && t > a && t <= b;
  for (const [i, l] of [x.up, x.low].entries()) {
    if (!l || (i && x.solo)) continue;     if (now(l.first)) x.ring('add'); for (const f of l.flights) { if (f.name === 'data') { if (f.lost && now(f.at + l.o.rtt / 4)) x.ring('no'); else if (i && now(f.till) && !f.nobody && f.part % 3 === 0) x.ring('step', .2 + f.part / l.total * .6, 'soft'); } else if (now(f.till)) x.ring('step', f.from === 'phone' ? .3 : .6, 'soft'); }
    const free = l.used.filter((t, n) => t > (l.arrive[n] ?? 0) && now(t)).length; if (free) x.ring('hit'); if (now(l.back)) x.ring('add');
  }
}
const step = (t, s, o) => ({ t, s, secs: .8, until: there, ...o });
const LOSS = { open: true, files: 3, lost: [4] }, WALK = { open: true, files: 3, move: 130 }, names = (l) => l.stopped().map((k) => FILES[k]), lossOf = (way) => new Ladder({ way, ...LOSS });
/* what a packet says about itself, before and after the change of the network. The server knows a number when it has given it to this connection */
const LABEL = { before: { address: '10.0.0.7', number: 'c41' }, after: { address: '100.64.3.9', number: 'e90' }, given: ['c41', 'e90', '77a'] }, known = (q) => (q === 'address' ? LABEL.after.address === LABEL.before.address : LABEL.given.includes(LABEL.after.number));

/* ---------- the story ---------- */
const CHAPTERS = [
  { name: 'The race to the first byte', hook: 'Two phones, one server, the same distance. Why does one of them wait longer?', start: () => two(), live: flow, steps: [
    step('Two hellos leave', 'Both phones want the same page. Every message needs 50 ms to the server, and 50 ms back.', { do: [[.4, go(50)]], is: (x) => x.up.flights[0].till === 50 && x.low.flights[0].till === 50 }),
    step('What a hello brings', 'TCP only knocks. QUIC brings half of a key along, so the server answers with its half and its certificate.', { do: [[.2, go(100)]], is: (x) => !x.up.flights[0].half && !!x.low.flights[0].half && x.low.flights[1].name === 'half and certificate' && x.up.flights[1].name === 'come in' }),
    step('The second hello', 'After one round trip, QUIC asks for the page. TCP is open now, so TLS can start, with a hello of its own.', { key: 1, do: [[.2, go(200)]], is: (x) => x.low.asked === 100 && x.low.first === 200 && x.up.flights[2].name === 'hello' && x.up.flights[2].at === 100 }),
    step('The first byte', (x) => `After **${x.up.first} ms**: one round trip for TCP, one for TLS and one for the page. QUIC needed ${x.low.first} ms.`, { key: 1, do: [[.2, go(320)]], is: (x) => x.up.first === 300 && x.low.first === 200,
      ask: { q: 'With QUIC, the first byte of the page is there after 200 ms. When does it come with TCP and TLS 1.3?', options: [{ t: 'After 200 ms as well', no: 'TLS had to wait until TCP was open.' }, { t: 'After 300 ms' }, { t: 'After 400 ms', no: 'That is what the older TLS 1.2 needs.' }], right: () => [200, 300, 400].indexOf(firstByte({ way: 'tcp' })) } }),
    step('Three times as far', () => `Now a round trip takes 300 ms, and the wait grows with it: ${firstByte({ way: 'tcp', rtt: 300 })} ms against ${firstByte({ rtt: 300 })} ms.`, { do: [[0, (x) => put(x, { rtt: 300 }, { span: 990, rate: 190 })], [.5, go(960)]], is: (x) => x.up.first === 900 && x.low.first === 600 }),
  ] },
  { name: 'One packet gets lost', hook: 'Three files share one connection, and one packet vanishes. Who has to wait?', start: () => two(LOSS, { span: 345 }), live: flow, steps: [
    step('Three files, one line', 'Now both are connected. A text, a style sheet and a photo travel together, and every packet carries a piece of one of them.', { do: [[.4, go(66)]], is: (x) => x.up.o.files === 3 && x.up.first === 50 && x.low.first === 50 }),
    step('It never arrives', 'One packet of the **style sheet** gets lost in both races. Nobody knows about it yet.', { bad: 1, do: [[.2, go(97)]], is: (x) => [x.up, x.low].every((l) => l.flights[4].lost && l.flights[4].part % 3 === 1 && !l.known.has(-1) && l.flights.every((f) => !f.again || f.at > 97)) }),
    step('Who has to wait?', 'All three. TCP hands over its bytes only in order, so text and photo wait for a packet that is not theirs.', { key: 1, bad: 1, do: [[.2, go(160)]], is: (x) => x.up.stopped().length === 3 && [0, 2].every((k) => x.up.file(k, x.ms).some((q) => q.state === 'held')),
      ask: { q: 'A packet of the style sheet is missing. Which files stop with TCP?', options: [{ t: 'Only the style sheet', no: 'TCP does not know that there are three files.' }, { t: 'The style sheet and the photo', no: 'The text waits in the same line.' }, { t: 'All three' }], right: () => [['style'], ['style', 'photo'], ['text', 'style', 'photo']].findIndex((l) => l.join() === names(lossOf('tcp')).join()) } }),
    step('A line for each file', 'QUIC keeps a separate order for each file. Text and photo go on, and only the style sheet waits.', { key: 1, do: [[.2, go(200)]], is: (x) => names(x.low).join() === 'style' && [0, 2].every((k) => x.low.file(k, x.ms).every((q) => q.state === 'used')) }),
    step('Sent once more', 'When three later packets have arrived, the server sends the lost one again. That takes both equally long.', { do: [[.2, go(262)]], is: (x) => { const a = [x.up, x.low].map((l) => l.flights.find((f) => f.again)); return a[0].at === a[1].at && a[0].till === 234 && x.up.file(0, x.ms).every((q) => q.state === 'used'); } }),
    step('The difference', (x) => `With TCP, text and photo lay there for up to ${Math.max(x.up.waited(0), x.up.waited(2))} ms and could not be used. With QUIC they did not wait at all.`, { do: [[.2, go(335)]], is: (x) => Math.max(x.up.waited(0), x.up.waited(2)) === 124 && !x.low.waited(0) && !x.low.waited(2) }),
  ] },
  { name: 'Out of the door', hook: 'You leave the house, and the phone changes from wifi to mobile. Does the download live?', start: () => two(WALK, { span: 520 }), live: flow, steps: [
    step('A new address', 'In the middle of the download, the phone gets a new address. What was on its way to the old one finds nobody.', { bad: 1, do: [[.4, go(172)]], is: (x) => x.up.moved === 130 && x.low.moved === 130 && x.low.flights.some((f) => f.nobody && f.till <= x.ms) }),
    step('Who is this?', 'By a number. The server gave the phone a few **connection IDs** earlier, and the phone now uses a fresh one.', { key: 1, do: [[.2, go(184)]], is: (x) => x.low.flights.find((f) => f.name === 'moved').till === 180 && known('number') && !known('address') && LABEL.before.number !== LABEL.after.number,
      ask: { q: 'A QUIC packet reaches the server from an address it has never seen. How does it know the phone?', options: [{ t: 'By the address', no: 'That is exactly what has changed.' }, { t: 'By a number in the packet' }, { t: 'Not at all, it starts again', no: 'That is what TCP has to do.' }], right: () => (known('address') ? 0 : known('number') ? 1 : 2) } }),
    step('A small check', 'The server asks a question at the new address. Until it is answered, it sends there at most three times what it got from there.', { do: [[.2, go(278)]], is: (x) => { const [a, b] = ['question', 'answer'].map((n) => x.low.flights.find((f) => f.name === n)); return a.at === 180 && b.till === 280 && x.low.flights.filter((f) => f.name === 'data' && f.at >= 180 && f.at < 280).length === 3; } }),
    step('TCP begins again', 'For TCP, a connection **is** its two addresses. The old one is dead, so the phone knocks again and does everything twice.', { bad: 1, do: [[.2, go(400)]], is: (x) => x.up.flights.filter((f) => f.name === 'knock').length === 1 && x.up.flights.find((f) => f.name === 'knock').at === 130 && x.up.flights.find((f) => f.name === 'request').till === 380 }),
    step('The silence', (x) => `QUIC was silent for ${x.low.silent()} ms, one round trip. TCP was silent for **${x.up.silent()} ms**.`, { key: 1, do: [[.2, go(505)]], is: (x) => x.low.silent() === 100 && x.up.silent() === 300 }),
  ] },
  { name: 'Why TCP stays', hook: 'If QUIC is faster, why does your browser still speak TCP?', start: () => ({ ...two({}, { span: 520, wait: 1 }), up: new Ladder({ way: 'tcp' }), low: new Ladder({ blocked: true }) }), live: flow, steps: [
    step('Nobody answers', 'QUIC travels in UDP packets, and some networks throw UDP away. Its hello gets lost, and no answer will ever come.', { bad: 1, do: [[.4, go(130)]], is: (x) => !!x.low.flights[0].lost && x.low.flights.every((f) => f.from === 'phone' || f.at > 130) }),
    step('The way back', (x) => `It takes TCP. Here it waits ${x.low.o.wait} ms first, and then it needs its three round trips: first byte after ${x.low.first} ms.`, { key: 1, do: [[.2, go(470)]], is: (x) => x.low.first === x.low.o.wait + 300 && x.low.flights[1].name === 'knock',
      ask: { q: 'The network blocks UDP, so QUIC gets no answer. What does the browser do?', options: [{ t: 'It shows an error', no: 'There is another way to the same page.' }, { t: 'It takes TCP' }, { t: 'It asks until QUIC works', no: 'UDP never gets through here.' }], right: () => ['error', 'tcp', 'quic'].indexOf(new Ladder({ blocked: true }).way) } }),
    step('The first visit', 'A browser cannot see from a name that a server speaks QUIC. The server says so in an answer over TCP, or in DNS.', { do: [[0, (x) => { put(x, {}, { span: 330, rate: RATE }); x.first = 1; x.solo = 1; x.low = new Ladder({ ticket: true }); }], [.5, go(320)]], is: (x) => x.up.first === 300 && x.solo === 1 }),
    step('The next visit', (x) => `Next time it knows, and it has a ticket too. The request leaves with the first hello, and the page starts after **${x.low.first} ms**.`, { key: 1, do: [[0, (x) => { x.solo = 0; x.ms = 0; x.to = 0; }], [.5, go(320)]], is: (x) => x.low.first === 100 && x.low.asked === 0 }),
  ] },
];
export const story = proves(CHAPTERS);

const FONT = (g, weight, size) => { g.font = `${weight} ${size}px Archivo, system-ui, sans-serif`; };
const CALL = { knock: ['TCP hello', 'TCP'], 'come in': ['TCP hello', 'TCP'], hello: ['TLS hello, half a key', 'TLS'], 'half and certificate': ['half a key, certificate', 'key'], certificate: ['certificate', 'cert.'], half: ['half a key', 'key'], Finished: ['Finished', 'ok'], request: ['request', 'ask'], moved: ['new address', 'here'], question: ['is it you?', '?'], answer: ['yes', 'yes'] };
const call = (f, S) => (f.name === 'hello' && f.way === 'quic' ? (f.ask ? (S ? 'hello, ask' : 'hello and request') : S ? 'hello' : 'hello, half a key') : f.name === 'hello' && !f.half ? (S ? 'TLS' : 'TLS hello') : CALL[f.name][+S]);

export default {
  id: 'quic-handshake', rule: 'QUIC opens the line and agrees on the key in one round trip. TCP and TLS need one each.', made: 'A simulation, 5 to 20 times slower than life, with nothing lost but what you see',
  create({ ring, mini }) {
    const st = createStory(CHAPTERS, { ring }); let v = {}, idle = 0, lost = [[], []], move = null, spot = [];
    const opts = () => ({ rtt: v.rtt, files: v.files, mix: v.mix === 'all', each: 6, move }), build = () => ({ up: new Ladder({ ...opts(), lost: lost[0], way: v.way }), low: new Ladder({ ...opts(), lost: lost[1], way: 'quic', blocked: v.udp === 'no' }) });
    const fresh = () => { const b = build(), end = Math.max(b.up.end, b.low.end); return { ...b, ms: 0, to: 0, rate: Math.max(60, end / 9), span: Math.max(b.up.first, b.low.first) + v.files * 6 * 12 + v.rtt * .9, live: 1 }; };
    const loop = (x, dt) => { x.to = Math.max(x.up.end, x.low.end) + 10; if (x.to > x.span * 1.02) x.span = x.to * 1.02; flow(x, dt); if (there(x) && (idle += dt) > 2.4) begin(); }, begin = () => { idle = 0; lost = [[], []]; move = null; st.open(fresh(), loop); };
    /* something happens now: the past stays as it was, only what comes later is worked out again */
    const change = () => { const x = st.x, b = build(); x.up = b.up; x.low = b.low; idle = 0; };
    if (mini) { let n = 0; const round = (x, dt) => { x.to = 330; x.rate = 95; flow(x, dt); if (there(x) && (n += dt) > .7) { n = 0; st.open(two(), round); } }; st.open(two(), round); }
    const verdict = (q) => new Ladder({ way: 'quic', open: true, files: 3, lost: [q.n], mix: q.mix === 'all' }), scene = {
      chapters: st.chapters, follow: st.follow, tick: st.tick, get rest() { return st.rest; }, close: 'One hello instead of two, files that do not wait for each other, and a line that outlives its address.',
      facts() {
        const x = st.x, f = (l) => (l ? (l.first !== null && x.ms >= l.first ? `${l.first} ms` : 'waits') : ''), wait = (l) => `${names(l).filter((n, i) => l.file(l.stopped()[i], x.ms).some((q) => q.state === 'held')).length} of ${l.o.files}`;
        if (!x.low && x.only) return [['Files that wait', wait(x.up)]]; if (x.up.o.lost.length && !x.live) return [['Files that wait, TCP', wait(x.up)], ['QUIC', wait(x.low)]]; if (x.up.o.move !== null && !x.live) { const s = (l) => (x.ms < l.moved ? 'loads' : `${Math.round(Math.min(x.ms, l.back) - l.moved)} ms`); return [['Silence, TCP', s(x.up)], ['QUIC', s(x.low)]]; }
        return x.low && !x.solo ? [['First byte, TCP', f(x.up)], [x.low.o.blocked ? 'QUIC blocked' : 'QUIC', f(x.low)]] : [['First visit', f(x.up)]];
      },

      /* ---------- break it ---------- */
      lead: 'Change the distance, lose packets, leave the wifi. Both races start again by themselves.',
      knobs: [
        { kind: 'dial', id: 'rtt', name: 'Round trip', value: 100, list: [20, 50, 100, 150, 200, 300], show: (n) => `${n} ms` }, { kind: 'dial', id: 'files', name: 'Files at once', value: 3, min: 1, max: 5, step: 1 },
        { kind: 'do', id: 'lose', head: 'Now', name: 'Lose the next packet', what: 'in both races' }, { kind: 'do', id: 'leave', name: 'Leave the wifi', what: 'the phone gets a new address' },
        { kind: 'pick', id: 'way', name: 'The upper phone speaks', value: 'tcp', options: [['tcp', 'TCP, TLS 1.3'], ['tcp12', 'TCP, TLS 1.2']] }, { kind: 'pick', id: 'mix', name: 'One packet carries', value: 'one', options: [['one', 'one file'], ['all', 'pieces of all files']] }, { kind: 'pick', id: 'udp', name: 'The network lets UDP', value: 'yes', options: [['yes', 'through'], ['no', 'not through']] },
      ],
      free(q) { v = { ...q }; begin(); }, set(q) { v = { ...q }; begin(); },
      press(id) {
        const x = st.x;
        if (id === 'lose' || id === 'line') { let hit = strike([x.up, x.low], x.ms); if (hit.every((k) => k === null)) { begin(); hit = [4, 4]; } lost = lost.map((l, i) => (hit[i] === null ? l : [...l, hit[i]])); change(); return undefined; }
        if (id === 'leave') { if (move === null) { move = Math.round(x.ms + 2); change(); } return undefined; }
        if (id === 'server') return { name: 'The server', what: 'It sends one packet every 12 ms. When three later ones have arrived, it sends a missing one again.', acts: [['Lose the next packet', () => scene.press('lose')]] };
        return { name: 'The phone', what: move === null ? 'It is in the wifi. Its address belongs to this network.' : 'It is in the mobile network now, with a new address.', acts: move === null ? [['Leave the wifi', () => scene.press('leave')]] : [] };
      },
      tell() {
        const x = st.x, { up, low } = x, a = up.first, b = low.first;
        if (move !== null) { const s = [up, low].map((l) => l.silent()); return s[0] === null || s[1] === null ? { text: 'The files were there already when the phone changed the network.', acts: [['Start again', () => begin()]] } : { text: `After the change, TCP is silent for ${Math.round(s[0])} ms and QUIC for ${Math.round(s[1])} ms.${v.udp === 'no' ? ' But QUIC is blocked here, so both speak TCP.' : ''}`, acts: [['Start again', () => begin()]] }; }
        if (lost[0].length + lost[1].length) {
          const n = Math.max(...lost.map((l) => l.length)), c = low.stopped().length, it = n === 1 ? 'it' : 'them', wait = (l) => { const q = l.stopped().length; return v.files === 1 ? `the file waits for ${it}` : `${q} of ${v.files} files ${q === 1 ? 'waits' : 'wait'} for ${it}`; };
          const who = !lost[1].length ? `With TCP, ${wait(up)}. QUIC had everything already.` : !lost[0].length ? `Below, ${wait(low)}. Above, everything was there already.` : v.files === 1 ? 'Inside one file the order counts, so QUIC waits like TCP.' : v.udp === 'no' ? `QUIC is blocked, so on both sides ${wait(low)}.` : `With TCP, ${wait(up)}, with QUIC ${c}.`;
          return { text: `${n === 1 ? 'One packet is lost and comes' : `${n} packets are lost and come up to`} ${Math.round(Math.max(up.late(), low.late()))} ms late. ${who}`, bad: c > 1, acts: v.mix === 'all' ? [['One file for each packet', (d) => d.put('mix', 'one')]] : [['Pieces of all files in each', (d) => d.put('mix', 'all')]] };
        }
        if (v.udp === 'no') return { text: `UDP does not get through. The browser waits ${low.o.wait} ms and takes TCP: first byte after ${b} ms instead of ${2 * v.rtt} ms.`, bad: 1, acts: [['Let UDP through', (d) => d.put('udp', 'yes')]] };
        if (v.mix === 'all') return { text: 'Now every packet carries a piece of each file. Lose one and see who has to wait.', acts: [['Lose the next packet', () => scene.press('lose')]] };
        return { text: `First byte after ${a} ms with TCP and ${b} ms with QUIC. That is ${(a - b) / v.rtt === 1 ? 'one round trip' : 'two round trips'} less.`, acts: [['Lose the next packet', () => scene.press('lose')], ['Leave the wifi', () => scene.press('leave')]] };
      },
      meters() { const { up, low } = st.x, a = up.stopped().length, b = low.stopped().length; return [['First byte, TCP', `${up.first} ms`], ['First byte, QUIC', `${low.first} ms`, low.first > up.first], ['Files that wait, TCP and QUIC', `${a} and ${b} of ${v.files}`, a > 0 || b > 1]]; },
      spots: () => spot,

      /* ---------- mission ---------- */
      mission: {
        name: 'Nobody waits for the others', say: 'Three files come over one QUIC connection, and one packet will get lost.', tempt: 'With QUIC every file has a line of its own. So one lost packet can stop one file, and never all of them.', goal: 'Choose how the server fills its packets, and lose one, so that a single lost packet stops all three files.',
        knobs: [{ kind: 'dial', id: 'n', name: 'This packet gets lost', value: 5, min: 2, max: 12, step: 1, show: (n) => `number ${n}` }, { kind: 'pick', id: 'mix', name: 'One packet carries', value: 'one', options: [['one', 'one file'], ['all', 'pieces of all files']] }],
        check(q) { const l = verdict({ ...q, n: q.n - 1 }), s = l.stopped(), most = Math.max(...s.map((k) => l.waited(k)), 0); return s.length > 1 ? { ok: 'broken', said: `Packet ${q.n} carried a piece of each file. All ${s.length} files had to wait for it, up to ${Math.round(most)} ms.` } : { ok: 'same', said: `Packet ${q.n} carried only a piece of the ${FILES[s[0]]}. The other two files went on.` }; },
        watch: (q) => `Packet ${q.n} will get lost. It carries ${q.mix === 'all' ? 'a piece of each file' : 'a piece of one file'}.`, hint: 'Who has to wait depends on what was in the lost packet.', why: 'QUIC keeps the files apart, but a packet is lost as a whole. When it carries pieces of several files, they all wait. So a server should put one file into a packet when it has enough to send. RFC 9000 advises the same.', breaks: { mix: 'all' },
      },
      stand(q) { st.open({ up: verdict({ ...q, n: q.n - 1 }), low: null, only: 1, ms: 0, to: 0, rate: RATE, span: 345 }, () => {}); },
      trial(q, instant) { const l = verdict({ ...q, n: q.n - 1 }); st.play({ up: l, low: null, only: 1, ms: 0, to: 335, rate: RATE, span: 345 }, { live: flow, secs: 1, until: there }, instant); },
      draw,
    };

    /* ---------- the picture ---------- */
    function draw(p) {
      const x = st.x; if (!x) return; const { w, h, slim: S } = p, M = p.mini; spot = []; if (M) { strip(p, 'u', x, x.up, 0, 4, w, h / 2 - 5); strip(p, 'l', x, x.low, 0, h / 2 + 1, w, h / 2 - 5); return; }
      const axis = S ? 20 : 26, H = (h - axis - (S ? 2 : 6)) / 2; if (x.low && !x.solo) { strip(p, 'u', x, x.up, 0, 0, w, H - (S ? 3 : 6), x.first ? 'First visit' : ''); strip(p, 'l', x, x.low, 0, H, w, H - (S ? 3 : 6), x.first ? 'Next visit' : ''); } else strip(p, x.only ? 'l' : 'u', x, x.up, 0, x.only ? (S ? 6 : H * .14) : S ? 24 : H * .4, w, x.only ? H * (S ? 1.7 : 1.62) : H - (S ? 3 : 6), x.first ? 'First visit' : '');
      const g0 = geo(p, x, 0, w), every = [20, 50, 100, 200, 300, 500, 1000, 2000].find((t) => t * g0.k > (S ? 58 : 74)); for (let t = 0, i = 0; t <= x.span; t += every, i++) { const X = g0.X(t); if (X > g0.R + 2) break; p.word('ax' + i, X, h - (S ? 5 : 8), i ? `${t} ms` : '0', { size: small(p), color: SUB, align: 'center', weight: 500 }); }
    }
    const geo = (p, x, X0, w) => { const S = p.slim, M = p.mini, L = X0 + (M ? 26 : S ? 10 : 126), R = w - (M ? 26 : S ? 84 : 216), k = (R - L) / x.span; return { L, R, k, X: (t) => L + t * k }; };

    function strip(p, key, x, l, X0, Y0, w, H, title) {
      const S = p.slim, M = p.mini, s = small(p), { L, R, k, X } = geo(p, x, X0, w), up = M ? Y0 + 5 : Y0 + (S ? 37 : 52), low = M ? Y0 + H - 5 : Y0 + H - (S ? 19 : 30), rtt = l.o.rtt, ms = x.ms, moved = l.moved !== null && ms >= l.moved, step2 = S ? 7 : 11, quic = l.way === 'quic', nowX = Math.min(R, X(ms)), D = M ? 4 : S ? 6.5 : 10.5;
      const level = (net) => (net === 'mobile' ? low + step2 : low), done = l.first !== null && ms >= l.first && !l.o.open;
      if (!M) {
        p.plate(key + 'bg', X0 + 1, Y0 + 1, w - 2, H - 2, { fill: quic ? [14, 30, 40] : [16, 24, 34], see: .55, r: S ? 8 : 12 }); const name = l.o.blocked && l.way === 'tcp' ? (ms < l.o.wait ? 'QUIC' : 'TCP + TLS 1.3') : SAY[l.o.way]; p.word(key + 'n', X0 + (S ? 9 : 16), Y0 + (S ? 14 : 27), title ? (S ? `${title}: ${name}` : `${title}, ${name}`) : name, { size: S ? 14 : 18, weight: 750, color: PAPER });
        if (!S) { unit(p, key + 'sv', 'app', X0 + 44, up + 23, { z: .54, act: ms < l.end ? .8 : .2 }); p.word(key + 'svn', X0 + 74, up + 5, 'server', { size: s, color: SUB }); p.word(key + 'phn', X0 + 74, low + 5, 'phone', { size: s, color: SUB }); p.raw((g) => { g.translate(X0 + 46, low - 1); g.fillStyle = 'rgb(38,55,73)'; g.strokeStyle = css(BLUE, .8); g.lineWidth = 1.6; g.beginPath(); g.roundRect(-8, -15, 16, 29, 3.5); g.fill(); g.stroke(); g.fillStyle = css(BLUE, .8); g.fillRect(-3, 9.5, 6, 1.6); }); }
      }
      /* the two lines, and the ways between them */
      p.raw((g) => {
        g.lineCap = 'round'; const line = (a, b, y, c, dash) => { if (b <= a) return; g.setLineDash(dash || []); g.strokeStyle = css(c, .9); g.lineWidth = M ? 1.4 : 2; g.beginPath(); g.moveTo(a, y); g.lineTo(b, y); g.stroke(); g.setLineDash([]); }; line(L, R, up, [92, 112, 134]); const cut = l.moved !== null && ms >= l.moved ? X(l.moved) : R; line(L, cut, low, [92, 112, 134]); if (moved) { line(cut, R, low, [92, 112, 134], [2, 6]); line(cut, R, low + step2, YELLOW); }
        for (const f of l.flights) {
          if (f.at > ms) continue; const down = f.from === 'server', y1 = down ? up : level(f.net), y2 = down ? level(f.net) : up, u = clamp((ms - f.at) / (f.till - f.at)), stop = f.lost ? .5 : 1, q = Math.min(u, stop), xa = X(f.at), xb = X(f.till), xe = lerp(xa, xb, q), ye = lerp(y1, y2, q); if (xa > R) continue;
          const data = f.name === 'data', file = l.o.mix ? null : f.part % l.o.files, c = f.lost || f.nobody ? CORAL : data ? (file === null ? PAPER : TINT[file]) : f.name === 'request' || f.ask ? YELLOW : down ? TEAL : BLUE, age = ms - f.till; g.strokeStyle = css(c, data ? (u < 1 ? .5 : f.again ? .55 : .17) : u < 1 ? .95 : .55); g.lineWidth = data ? (f.again ? 2.2 : 1.4) : M ? 1.8 : 2.6; if (f.again) g.setLineDash([5, 4]); g.beginPath(); g.moveTo(xa, y1); g.lineTo(xe, ye); g.stroke(); g.setLineDash([]);
          if (data && u < 1 && q === u && !M) { g.fillStyle = 'rgba(5,10,16,.8)'; g.beginPath(); g.roundRect(xe - D / 2 - 1.4, ye - D / 2 - 1.4, D + 2.8, D + 2.8, 3.4); g.fill(); piece(g, xe - D / 2, ye - D / 2, D, D, file, l.o.files); }
          if ((f.lost && u >= .5) || (f.nobody && u >= 1)) { const z = S ? 3.4 : 5, yc = f.lost ? ye : low; for (const [c2, wd] of [['rgba(5,10,16,.9)', 5], [css(CORAL), 2.4]]) { g.strokeStyle = c2; g.lineWidth = wd; g.beginPath(); g.moveTo(xe - z, yc - z); g.lineTo(xe + z, yc + z); g.moveTo(xe + z, yc - z); g.lineTo(xe - z, yc + z); g.stroke(); } }
        }
      });
      for (const f of l.flights) if (f.name !== 'data' && ms >= f.at && ms < f.till && !(f.lost && ms > (f.at + f.till) / 2)) { const down = f.from === 'server', y1 = down ? up : level(f.net), y2 = down ? level(f.net) : up, at = (q) => [lerp(X(f.at), X(f.till), q), lerp(y1, y2, q)]; if (X(f.till) <= R + 30) p.comet(at, (ms - f.at) / (f.till - f.at), f.name === 'request' || f.ask ? YELLOW : down ? TEAL : BLUE, { r: M ? 2.6 : S ? 3.2 : 4.6 }); }
      /* the words of the handshake stand where a message leaves */
      if (!M) { let last = { up: -99, low: -99 }; for (const f of l.flights) { if (f.name === 'data' || f.at > ms) continue; const down = f.from === 'server', t = call(f, S), size = S ? 14 : 14.5, wide = p.text(t, size, 650), side = down ? 'up' : 'low', xs = Math.max(X(f.at) - (S ? 4 : 8), last[side] + (S ? 5 : 10)); if (xs + wide > R + (S ? 4 : 10)) continue; last[side] = xs + wide; p.raw((g) => { FONT(g, 650, size); g.textAlign = 'left'; g.lineWidth = size * .28; g.strokeStyle = 'rgba(6,11,17,.92)'; const y = down ? up - (S ? 4 : 9) : low + (moved ? step2 : 0) + (S ? 14 : 20); g.globalAlpha = clamp((ms - f.at) / (rtt * .08)); g.strokeText(t, xs, y); g.fillStyle = css(f.lost ? CORAL : f.name === 'request' || f.ask ? YELLOW : PAPER); g.fillText(t, xs, y); }); } }
      if (moved && !M) p.tag(key + 'mv', X(l.moved), low - 1, S ? 'mobile' : 'wifi ends', { tint: YELLOW, up: 1 }); if (l.o.blocked && ms > rtt / 4 && !M) badge(p, S ? 'blocked' : 'UDP is blocked', X(rtt / 4) + (S ? 40 : 76), (up + low) / 2, { back: CORAL });
      /* pieces that have arrived and must wait lie on the line of the phone */
      if (l.o.files > 1 || l.o.lost.length) p.raw((g) => { for (let i = 0; i < l.total; i++) { const a = l.arrive[i] ?? Infinity; if (a > ms || l.used[i] <= ms) continue; const y = low + (a > (l.moved ?? Infinity) ? step2 : 0), xx = X(a); g.fillStyle = 'rgba(5,10,16,.9)'; g.beginPath(); g.roundRect(xx - D / 2 - 2, y - D / 2 - 2, D + 4, D + 4, 4); g.fill(); piece(g, xx - D / 2, y - D / 2, D, D, l.o.mix ? null : i % l.o.files, l.o.files, .55); g.strokeStyle = css(CORAL); g.lineWidth = 1.8; g.beginPath(); g.roundRect(xx - D / 2 - 1, y - D / 2 - 1, D + 2, D + 2, 3.4); g.stroke(); } });
      if (ms > 0 && nowX < R) p.raw((g) => { g.fillStyle = css(YELLOW, .85); g.fillRect(nowX - 1, up - 3, 2, low - up + 6 + (moved ? step2 : 0)); });
      if (done && !moved && !M && X(l.first) < R + 4) p.tag(key + 'fb', X(l.first), low + (moved ? step2 : 0) - 1, S ? `${l.first} ms` : `first byte, ${l.first} ms`, { tint: YELLOW, up: 1 });
      phone(p, key, x, l, w, Y0, H);
      if (!M) { spot.push({ id: key === 'u' ? 'server' : 'line', label: key === 'u' ? 'The server' : 'Lose the next packet', x: L, y: up + 4, w: R - L, h: low - up - 8 }); if (key === 'l' || x.only) spot.push({ id: 'phone', label: 'The phone', x: w - (S ? 78 : 198), y: Y0 + 6, w: S ? 70 : 184, h: H - 12 }); }
    }
    /* a piece of one file, or of all of them */
    function piece(g, X, Y, W, H, file, files, a = 1) { if (file !== null) { g.fillStyle = css(TINT[file], a); g.beginPath(); g.roundRect(X, Y, W, H, 2.4); g.fill(); return; } for (let i = 0; i < files; i++) { g.fillStyle = css(TINT[i], a); g.fillRect(X + W / files * i, Y, W / files - .5, H); } }

    /* what the owner of the phone sees */
    function phone(p, key, x, l, w, Y0, H) {
      const S = p.slim, M = p.mini, s = small(p), W = M ? 17 : S ? 70 : 184, X = w - (M ? 21 : S ? 77 : 198), Y = Y0 + (M ? 3 : S ? 5 : 9), Hh = H - (M ? 4 : S ? 10 : 18), ms = x.ms, first = l.first !== null && ms >= l.first, files = l.o.files, moved = l.moved !== null && ms >= l.moved, dead = moved && ms < l.back, load = l.o.open || files > 1 || l.o.lost.length;
      if (M) { p.raw((g) => { g.fillStyle = first ? css(TEAL) : 'rgb(30,44,59)'; g.strokeStyle = css(first ? PAPER : BLUE, .8); g.lineWidth = 1.4; g.beginPath(); g.roundRect(X, Y, W, Hh, 4); g.fill(); g.stroke(); if (first) { g.fillStyle = 'rgba(255,255,255,.85)'; for (let i = 0; i < 4; i++) g.fillRect(X + 3.5, Y + 8 + i * 6, (W - 7) * [1, .8, 1, .55][i], 2.4); } else { g.strokeStyle = css(YELLOW); g.lineWidth = 2; g.beginPath(); g.arc(X + W / 2, Y + Hh / 2, 4.5, p.t * 6, p.t * 6 + 4); g.stroke(); } }); return; }
      p.plate(key + 'ph', X, Y, W, Hh, { fill: [20, 32, 45], see: .98, r: S ? 9 : 15, warm: first && !load ? .7 : 0, bad: dead ? .9 : 0 }); p.raw((g) => { g.fillStyle = 'rgba(125,137,148,.4)'; g.beginPath(); g.roundRect(X + W / 2 - (S ? 9 : 18), Y + (S ? 4 : 6), S ? 18 : 36, S ? 2.5 : 4, 2); g.fill(); });
      if (!load || l.here === null || ms < l.here) {
        const ask = l.asked !== null && ms >= l.asked, word = first ? 'The page' : dead ? 'silent' : ask ? (S ? 'asks' : 'asks for the page') : S ? 'opens' : 'opens the line'; p.word(key + 'pw', X + W / 2, Y + (S ? 22 : 34), word, { size: S ? 14 : 16, weight: 700, align: 'center', color: first ? PAPER : SUB, max: W - 8 });
        if (first) p.raw((g) => { const u = clamp((ms - l.first) / (l.o.rtt * .25)), x0 = X + (S ? 10 : 20), y0 = Y + (S ? 31 : 48), ww = W - (S ? 20 : 40), hh = Hh - (S ? 40 : 66); g.beginPath(); g.rect(x0, y0, ww, hh * u); g.clip(); g.fillStyle = css(TEAL, .85); g.beginPath(); g.roundRect(x0, y0, ww, hh * .42, 4); g.fill(); g.fillStyle = 'rgba(220,232,244,.75)'; const n = S ? 3 : 4; for (let i = 0; i < n; i++) g.fillRect(x0, y0 + hh * (.54 + i * .46 / n), ww * [1, .86, .94, .5][i], Math.max(2, hh * .055)); });
        else p.raw((g) => { const cx = X + W / 2, cy = Y + Hh * (S ? .66 : .6), r = S ? 9 : 17; g.lineWidth = S ? 3 : 5; g.lineCap = 'round'; g.strokeStyle = 'rgba(125,137,148,.25)'; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.stroke(); g.strokeStyle = css(YELLOW); g.beginPath(); g.arc(cx, cy, r, ms * .03, ms * .03 + 1.7); g.stroke(); });
        return;
      }
      /* the files: full blocks can be used, hollow ones are here and wait, coral ones are lost */
      const top = Y + (S ? 11 : 20), room = (Hh - (S ? 16 : 30)) / files, x0 = X + (S ? 6 : 14), ww = W - (S ? 12 : 28); for (let i = 0; i < files; i++) {
        const y = top + i * room, list = l.file(i, ms), wait = list.some((q) => q.state === 'held'), own = list.some((q) => q.state === 'gone'), bh = Math.min(S ? 8 : 13, room - (S ? 15 : 21)), by = y + (S ? 15 : 20), n = l.o.each, tiny = room < (S ? 21 : 32); if ((!tiny || !S) && !dead) p.word(key + 'f' + i, x0, y + (S ? 12 : 14), FILES[i], { size: tiny ? 13 : S ? 14 : 15, weight: 650, color: S && (wait || own) ? CORAL : PAPER }); if ((wait || own) && !dead) { if (!S) p.word(key + 'fw' + i, X + W - 14, y + 14, 'waits', { size: tiny ? 13 : s, weight: 650, color: CORAL, align: 'right' }); }
        p.raw((g) => { const yb = tiny && S ? y + 4 : by, hb = Math.max(4, tiny && S ? room - 6 : bh); g.fillStyle = 'rgba(125,137,148,.16)'; g.beginPath(); g.roundRect(x0, yb, ww, hb, 2.5); g.fill(); for (const q of list) { const xx = x0 + q.from / n * ww, wx = Math.max(1.4, q.size / n * ww - 1.4), pop = q.state === 'used' ? clamp(1 - (ms - q.since) / 26) : 0; if (q.state === 'used') { g.fillStyle = css(blend(TINT[i], PAPER, pop * .7)); g.beginPath(); g.roundRect(xx, yb - pop * 2, wx, hb + pop * 4, 2); g.fill(); } else if (q.state === 'held') { g.fillStyle = css(TINT[i], .22); g.strokeStyle = css(CORAL); g.lineWidth = 1.3; g.beginPath(); g.roundRect(xx + .6, yb + .6, wx - 1.2, hb - 1.2, 2); g.fill(); g.stroke(); } else { g.strokeStyle = css(CORAL); g.lineWidth = S ? 1.5 : 2; g.beginPath(); g.moveTo(xx + 1, yb + 1); g.lineTo(xx + wx - 1, yb + hb - 1); g.moveTo(xx + wx - 1, yb + 1); g.lineTo(xx + 1, yb + hb - 1); g.stroke(); } } });
      }
      if (dead) badge(p, S ? 'silent' : 'nothing comes', X + W / 2, Y + Hh / 2, { back: CORAL });
    }
    return scene;
  },
};
