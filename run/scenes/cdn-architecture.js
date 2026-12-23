/* The world as dots, and light that crosses it. Cities, distances and the speed of light in glass are real, so every time is the least that
   is possible. run/sims/cdn.js decides who asks whom and which copy is still good; this file only shows it. */
import { createFlow, provesFlow } from '../sims/flow.js';
import { MAP, CITIES, city, land, vec, km, oneWay, route, circle, FIBRE } from '../sims/earth.js';
import { Net, Browsers, measure, places, TEN, SYDNEY } from '../sims/cdn.js';
import { small, legend } from '../kit.js';
import { clamp, lerp, ease, count, dice, css, blend, glow, PAPER, SUB, YELLOW, BLUE, TEAL, CORAL, VIOLET, GREY } from '../pen.js';

const F = 'Frankfurt', HOME = city(F), TENS = places(10), KM = Math.round(km(TENS[SYDNEY], HOME)), away = (n) => 2 * oneWay(TENS[TEN.indexOf(n)], HOME), LAPS = 3, ms = (n) => (n > 0 && n < 1 ? 'under 1 ms' : `${count(n)} ms`), FILE = 'style.css';

/* ---------- the state of the picture: a net of cities, and how much slower than life we watch it ---------- */
const world = (o = {}, more = {}) => link({ slow: 12, heat: 0, sparks: [], has: [], live, ...more }, new Net(o));
function link(x, net) { x.net = net; net.onTop = (t) => { x.sparks.push({ i: t.i, own: t.own, t: 0 }); if (x.beep !== undefined && x.t - x.beep < .14) return; x.beep = x.t; x.ring?.('step', .25 + .5 * (t.i % 10) / 10, 'soft'); }; return x; }
function live(x, dt) { x.net.run(dt * 1000 / x.slow); for (const q of x.sparks) q.t += dt; if (x.sparks.length) x.sparks = x.sparks.filter((q) => q.t < .5).slice(-80); if (x.hop && (x.hop.t += dt) > 1) x.hop = null; x.every?.(x, dt); }

/* readers who ask again and again, without any copies */
const asking = (x) => { for (let i = 0; i < 10; i++) { const w = (x.turn ||= [])[i] ||= { next: 2 + i * 6, n: 0 }; if (w.on || x.net.now < w.next) continue; w.on = 1; x.net.visit(i, 1, () => { w.on = 0; w.n++; w.next = x.net.now + 14; }); } };
const clock = (...names) => (x) => { x.every = null; x.net.visits = []; x.lone = 1; x.got = null; x.clock = { t: x.net.now, names }; x.net.visit(SYDNEY, names.length, (n) => { x.got = n; x.ring('hit'); }); };
const spread = (x) => { x.lone = 0; x.clock = null; x.heat = 1; x.front = x.net.now; TENS.forEach((c, i) => x.net.visit(i, LAPS, (n) => { x.has[i] = n; x.ring('step', n / 500); if (x.has.filter(Boolean).length === 10) { x.turn = []; x.every = asking; } })); };
/* the first reader of an edge, and the next one */
const open = (x) => { x.net.only = new Set([SYDNEY]); x.net.place(); x.ring('add'); }, hop = (who) => (x) => { x.hop = { who, t: 0 }; x.ring('step', .4, 'soft'); };
const again2 = (x) => { if (!x.hop && x.t > (x.nextHop ?? 0)) { x.hop = { who: 'b', t: 0 }; x.nextHop = x.t + 1.7; x.net.ask(SYDNEY, 'page'); } };
const ask = (who, o = {}) => (x) => { x.desk[who] = { t: x.net.now }; x.net.ask(SYDNEY, 'page', { ...o, done: (v, n, how) => { x.desk[who] = { n, how, v }; x.ring(how === 'near' ? 'yes' : 'hit'); } }); };
/* 50 files, 1,000 requests in each of ten cities: first in slow motion, then faster */
const files = (shield) => (x) => { link(x, new Net({ files: 50, rate: 10000, limit: 10000, ttl: Infinity, shield })); Object.assign(x, { desk: null, lone: 0, heat: 0, slow: 8, board: 'files', every: (y) => { y.slow = y.net.now > 420 ? 2 : 8; } }); }, quiet = (x) => x.net.asked >= 10000 && !x.net.trips.size;
const crowd = (o) => { const n = new Net({ rate: 10000, warm: true, ...o }); n.run(1200); return n; };
const privately = (x) => { if (x.net.now < (x.nextOwn ??= x.net.now)) return; x.nextOwn = x.net.now + 45; x.k = ((x.k ?? 0) + 3) % 10; x.net.ask(x.k, 'account', { own: true, done: () => { x.owned = (x.owned || 0) + 1; } }); };
/* browsers open the page again and again */
const browse = (x, dt) => { x.due = (x.due || 0) + dt; while (x.due > .045) { x.due -= .045; x.b = ((x.b ?? 0) + 37) % x.folk.list.length; x.folk.open(x.folk.list[x.b]); } };
const wrong = () => { const x = world({ ttl: 1000 }, { slow: 20, board: 'old' }); x.folk = new Browsers(x.net, 8, { name: FILE }); x.folk.list.forEach((b) => x.folk.open(b)); x.net.run(400); x.net.publish(); x.every = browse; return x; };
const purge = (x) => { x.net.purge((i) => { x.ring('step', 1 - i / 14, 'soft'); x.net.ask(i, FILE, { ttl: Infinity }); }); x.ring('add'); }, copyOf = (x, f) => x.net.at.filter((c) => c.copies.get(f)?.v === x.net.v).length;

const afterPurge = () => { const x = wrong(); x.net.purge(); x.net.run(300); x.folk.list.forEach((b) => x.folk.open(b)); x.net.run(400); return x; };

/* what the runs below come to, for the sentences and the answers. They run only when somebody gets there */
const once = (f) => { let v; return () => (v ??= f()); }, loose = once(() => measure({ edges: 200, rate: 10000, join: false }).top), fifty = (shield) => once(() => { const n = new Net({ files: 50, rate: 10000, limit: 10000, ttl: Infinity, shield }); n.run(2000); return n.top; }), one = fifty(false), two = fifty(true);
const SYD = away('Sydney'), MAD = away('Madrid');

export const CHAPTERS = [
  { name: 'Distance is time', hook: 'One server in Frankfurt, readers everywhere. How fast can the page get to Sydney?', start: () => world({ cdn: false }, { every: asking, legend: 1 }), steps: [
    { t: 'One server for the world', s: `The page is on one server, in ${F}. Readers in ten cities ask for it, and every question is light in a glass fibre.`, secs: 3.4, until: (x) => x.turn.every((w) => w.n > 0), is: (x) => x.turn.length === 10 && x.turn.every((w) => w.n > 0) },
    { t: 'There and back', key: 1, s: `${ms(SYD)}. There and back are ${count(KM * 2)} km, and light in a fibre runs 200,000 km a second. A faster server changes nothing.`, do: [[0, (x) => { x.every = null; x.net.visits = []; x.lone = 1; x.legend = 0; }], [.35, clock('There and back')]], secs: 2.6, until: (x) => x.got, is: (x) => Math.round(x.got) === 165 && KM * 2 === 32968,
      ask: { q: `Sydney is ${count(KM)} km from ${F}. Light in a fibre runs 200,000 km a second. How long until the answer is back, at best?`, options: [{ t: '16 ms', no: 'Light needs 5 ms for every 1,000 km.' }, { t: '82 ms', no: 'That is the way there. The answer has to come back.' }, { t: '165 ms' }], right: () => [16, 82, 165].indexOf(Math.round(SYD)) } },
    { t: 'Three times', bad: 1, s: `A browser first says hello, then sets up encryption, and only then asks. That is three times there and back: ${ms(SYD * LAPS)}.`, do: [[.3, clock('Hello', 'Encryption', 'Question')]], secs: 2, until: (x) => x.got, is: (x) => Math.round(x.got) === 495 },
    { t: 'The world in milliseconds', key: 1, s: `So the page spreads like a wave: Madrid has it after ${ms(MAD * LAPS)}, Sydney after ${count(SYD * LAPS)}. Only a shorter way can help.`, do: [[.2, spread]], secs: 3, until: (x) => x.has.filter(Boolean).length === 10, is: (x) => Math.round(x.has[3]) === 43 && Math.round(x.has[SYDNEY]) === 495 && Math.max(...x.has) === x.has[SYDNEY] },
  ] },
  { name: 'A copy nearby', hook: 'Light cannot get faster. Can the page come closer?', start: () => world({ only: new Set(), ttl: Infinity }, { heat: 1, lone: 1, desk: {} }), steps: [
    { t: 'The first one waits', s: `Now there is a server in Sydney. It answers the hellos itself, asks ${F} once, ${ms(SYD)}, and keeps a copy.`, do: [[.3, open], [1.2, hop('a')], [1.6, ask('a')]], until: (x) => x.desk.a?.n && x.desk.a.how === 'far', secs: 4, is: (x) => x.desk.a.how === 'far' && Math.round(x.desk.a.n) === 165 && x.net.at[SYDNEY].copies.size === 1 },
    { t: 'The next one does not', key: 1, s: 'The next reader in Sydney gets the copy from there. On the fibre that takes less than 1 ms.', do: [[.3, hop('b')], [.7, ask('b')], [2, (x) => { x.every = again2; }]], secs: 2.4, until: (x) => x.desk.b?.n, is: (x) => x.desk.b.how === 'near' && x.desk.b.n < 1 && x.net.top === 1 },
    { t: 'Every city for itself', s: () => `Ten cities, 50 files, 1,000 requests in each city. Every city has to fetch every file once: ${count(one())} trips to ${F}.`, do: [[0, files(false)]], secs: 3, until: quiet, is: (x) => x.net.top === 500 && x.net.asked === 10000 && x.net.at.every((c) => c.copies.size === 50 && c.asked === 1000) },
    { t: 'A shield in front', key: 1, s: () => `${count(two())}, one for each file. The cities let 5% through, and the shield 10% of that. Together that is 0.5%.`, do: [[0, files(true)], [.1, (x) => x.ring('add')]], secs: 3, until: quiet, is: (x) => x.net.top === 50 && x.net.up / x.net.asked === .05 && x.net.top / x.net.up === .1,
      ask: { q: `Now the ten cities ask a shield first, one big cache next to ${F}. How many of the 10,000 requests still reach the server there?`, options: [{ t: '500', no: 'That was without a shield: ten cities, 50 files each.' }, { t: '50' }, { t: '5', no: 'Each of the 50 files has to be fetched once.' }], right: () => [500, 50, 5].indexOf(two()) } },
  ] },
  { name: 'How old may it be?', hook: 'A copy is as old as its last trip. How long may a city keep it?', start: () => { const x = world({}, { slow: 5, board: 'rate', left: 1 }); return link(x, crowd({ edges: 10, rate: 500 })); }, steps: [
    { t: 'One second', s: 'This page changes often. So a copy may live for 1 second, and then the city has to ask again.', secs: 5.2, is: (x) => x.net.ttl === 1000 && x.net.last('top') >= 8 && x.net.last('top') <= 10 },
    { t: '200 cities', key: 1, s: 'Up to 200, one from each city. No city knows what the others have.', do: [[0, (x) => { x.left = 0; link(x, crowd({ edges: 200 })); }]], secs: 4.4, is: (x) => x.net.last('top') > 150 && x.net.last('top') <= 200,
      ask: { q: `10,000 requests a second want this one page, in 200 cities. A copy lives 1 second. How many requests a second can reach ${F}?`, options: [{ t: 'Only 1', no: 'Each city has a copy of its own.' }, { t: 'Up to 200' }, { t: 'All 10,000', no: 'A copy answers everybody in its city.' }], right: () => (measure({ edges: 200, rate: 10000 }).top > 200 ? 2 : measure({ edges: 200, rate: 10000 }).top > 1 ? 1 : 0) } },
    { t: 'Nobody waits', bad: 1, s: () => `While an answer is on its way, others in the same city ask too. If all of them go to ${F}, it gets about ${count(Math.round(loose() / 100) * 100)} a second.`, do: [[0, (x) => { x.net.join = false; }], [.6, (x) => x.ring('no')]], secs: 5.6, is: (x) => Math.abs(x.net.last('top') - loose()) <= 60 },
    { t: 'Join, and a shield', key: 1, s: `So equal requests wait for the first one, in every city and in the shield. Now ${F} answers this page once a second.`, do: [[0, (x) => { x.net.join = true; x.net.shield = true; x.slow = 4; x.ring('add'); }]], secs: 8.2, is: (x) => x.net.last('top') === 1 && x.net.last('asked') >= 9900 },
    { t: 'Not for everybody', s: 'A page with your name on it says **private**. No city and no shield may keep it, so it goes all the way, every time.', do: [[0, (x) => { x.every = privately; x.owns = 1; }]], secs: 5, is: (x) => x.owned > 10 && x.net.at.every((c) => !c.copies.has('account')) && !x.net.store.has('account') },
  ] },
  { name: 'A new version', hook: `${FILE} may live for a year. Today it has a mistake.`, start: wrong, steps: [
    { t: 'Old everywhere', bad: 1, s: `${F} has a new ${FILE}. But ten cities and 80 browsers have the old one, and it may live for a year.`, secs: 3.4, is: (x) => x.folk.old === 80 && x.net.old === 10 && x.net.v === 2 },
    { t: 'Purge', key: 1, s: `A purge tells every city to drop its copy. The word has to travel as well: Madrid hears it after ${count(MAD / 2)} ms, Sydney after ${count(SYD / 2)}.`, do: [[.4, purge]], secs: 3, until: (x) => x.net.purges && copyOf(x, FILE) === 10, is: (x) => x.net.old === 0 && Math.round(x.net.at[SYDNEY].dropped - x.net.wave.t) === 82 && Math.round(x.net.at[3].dropped - x.net.wave.t) === 7 },
    { t: 'The browsers', key: 1, bad: 1, s: 'All 80 browsers that have it saved. They may use it for a year, so they do not even ask, and no purge reaches them.', do: [[.1, (x) => { x.look = x.t; x.ring('no'); }]], secs: 4, is: (x) => x.folk.old === 80 && x.net.old === 0,
      ask: { q: 'Every city has dropped the old file and has the new one. Who still shows the old style?', options: [{ t: 'Nobody', no: 'A browser keeps a copy of its own.' }, { t: 'Everybody who has it saved' }, { t: 'Only Sydney', no: 'Sydney heard it after 82 ms.' }], right: () => { const x = afterPurge(); return x.folk.old === 80 && !x.net.old ? 1 : 0; } } },
    { t: 'A new name', key: 1, s: 'So the new file gets a new name, style.v2.css. The page asks for that name, and nobody has an old copy of it.', do: [[.3, (x) => { x.folk.named = true; x.look = null; x.ring('add'); }]], secs: 3, until: (x) => x.folk.named && x.folk.old === 0, is: (x) => x.folk.old === 0 && x.folk.file === 'style.v2.css' && copyOf(x, 'style.v2.css') === 10 },
  ] },
];
export const story = provesFlow(CHAPTERS);

/* ---------- the mission: one reader after the other asks Sydney for a page that depends on the language ---------- */
const HELLO = { en: ['English', 'Hello'], de: ['German', 'Guten Tag'], fr: ['French', 'Bonjour'], hi: ['Hindi', 'Namaste'] };
export function visitTwo(q) { const n = new Net({ only: new Set([SYDNEY]), ttl: 1000 }), out = {}; n.ask(SYDNEY, 'page', { make: q.one, done: (v) => { out.one = v; } }); n.run(q.gap * 1000); n.ask(SYDNEY, 'page', { make: q.two, done: (v, t, how) => { out.two = v; out.how = how; } }); n.run(1000); return out; }

/* ---------- the land: how long the nearest server lets every dot wait ---------- */
const DOTS = land(), UV = DOTS.map(([lat, lon]) => vec({ lat, lon })), PLAIN = [58, 79, 100], WORST = SYD * LAPS;
const TONES = [[0, [72, 190, 174]], [60, [70, 140, 156]], [150, [84, 110, 140]], [280, [142, 102, 110]], [400, [190, 96, 82]], [500, [222, 100, 78]]];
const tone = (t) => { let i = 1; while (i < TONES.length - 1 && TONES[i][0] < t) i++; const [a, A] = TONES[i - 1], [b, B] = TONES[i]; return blend(A, B, clamp((t - a) / (b - a))); };
function waits(homes) { const H = homes.map(vec); return Float32Array.from(UV, (u) => { let m = -1; for (const h of H) { const d = u[0] * h[0] + u[1] * h[1] + u[2] * h[2]; if (d > m) m = d; } return Math.acos(clamp(m, -1, 1)) * 6371 * 2 * LAPS / FIBRE; }); }

/* a rate that a reader can check: 2 a second, 10 a minute */
const pace = (k) => { const slow = k < .95, n = slow ? k * 60 : k; return [n >= 3 || Math.abs(n - Math.round(n)) < .08 ? count(Math.round(n)) : n.toFixed(1), slow ? 'minute' : 'second']; }, rate = (k) => { const [n, w] = pace(k); return `${n}/${w === 'minute' ? 'min' : 's'}`; }, asks = (k) => { const [n, w] = pace(k); return `${n} ${n === '1' ? 'request' : 'requests'} a ${w}`; };
const WAYS = [['none', 'One server'], ['edge', 'Copies in cities'], ['join', '+ equal ones wait'], ['shield', '+ a shield']], KEYS = [['path', 'The address'], ['lang', '+ language'], ['cookie', '+ cookie']];

export default {
  id: 'cdn-architecture',
  rule: 'Light in a fibre needs time for every kilometre. A copy nearby saves the trip, until it gets old.',
  made: 'Real places and distances, light in fibre, in slow motion. Real networks are slower',
  create({ ring, mini }) {
    const st = createFlow(CHAPTERS, { ring }); let mode = 'follow', v = null, off = new Set(), origin = F, you = null;
    const opts = () => ({ origin, cdn: v.way !== 'none' && off.size < v.edges, join: v.way !== 'edge', shield: v.way === 'shield', ttl: v.ttl * 1000, rate: v.rate, edges: v.edges, readers: 200, key: v.key, off: off.size ? new Set(off) : null, warm: true });
    const again = () => { const n = new Net(opts()); n.run(v.way === 'none' || v.key === 'cookie' ? 200 : 700); link(st.x, n); st.x.m = measure(opts()); };
    const names = (l) => Object.entries(HELLO).map(([k, [n]]) => [k, n]), twoOf = (q) => world({ only: new Set([SYDNEY]), ttl: 1000 }, { slow: 4, lone: 1, desk: { lang: q } });

    const scene = {
      chapters: st.chapters, close: 'New names for files, a short life for pages, and no shared copy of what is private.', get x() { return st.x; }, get rest() { return st.rest; }, tick: st.tick,
      follow(c, i, instant) { mode = 'follow'; st.follow(c, i, instant); },
      facts() {
        const x = st.x; if (!x) return []; const n = x.net; if (mode === 'free') { const on = n.cdn ? n.at.filter((c) => c.on).length : 0; return [['Find a copy', `${(x.m.near * 100).toFixed(1)}%`], ['Cities with copies', count(on)]]; } if (mode === 'quest') return [['A copy lives', '1 s'], ['Trips', count(n.top)]];
        const part = (a, b) => (b ? `${(a / b * 100).toFixed(a && a / b < .01 ? 1 : 0)}%` : '0%'); if (x.folk) return [['The page asks for', x.folk.file], ['It may live', '1 year']];
        if (x.board === 'rate') return [['Find a copy', part(n.last('near'), n.last('done'))], ['Average wait', ms(n.last('ms') / Math.max(1, n.last('done')))]]; if (x.board) return [['Cities let through', part(n.up, n.asked)], ...(n.shield ? [['The shield lets through', part(n.top, n.up)]] : [])];
        if (x.desk) return [['First reader', x.desk.a?.n ? ms(x.desk.a.n) : 'waits'], ['Next reader', x.desk.b?.n ? ms(x.desk.b.n) : 'waits']]; if (x.front !== undefined) return [['Cities with the page', `${x.has.filter(Boolean).length} of 10`], ['Time', ms(Math.min(WORST, n.now - x.front))]];
        return x.clock ? [[`Sydney to ${F}`, `${count(KM)} km`], ['Time', ms(x.got ?? n.now - x.clock.t)]] : [['Light in fibre', '200,000 km/s'], ['Cities', '10']];
      },

      lead: 'Give the cities copies, add a shield, spoil the key. Press a city, or look for your own.',
      knobs: [
        { kind: 'pick', id: 'way', name: 'Who answers', value: 'edge', options: WAYS }, { kind: 'pick', id: 'key', name: 'What a copy is filed under', value: 'path', options: KEYS },
        { kind: 'do', id: 'change', name: 'Change the page', what: 'Who still gives out the old one?', head: 'Do something' }, { kind: 'do', id: 'purge', name: 'Purge', what: 'Tell all cities to drop their copies' },
        { kind: 'dial', id: 'edges', name: 'Cities', value: 50, list: [10, 25, 50, 100, 200] }, { kind: 'dial', id: 'ttl', name: 'A copy lives', value: 1, list: [1, 2, 5, 10, 60], show: (n) => `${n} s` }, { kind: 'dial', id: 'rate', name: 'Requests', value: 10000, list: [1000, 5000, 10000, 20000], show: (n) => `${n / 1000}k/s` },
      ],
      own: { label: 'Your city', value: 'Pune', go: 'Show it', run(t) { const c = city(t); if (!c) return `I only know the ${count(CITIES.length)} biggest cities, in English. Please try one near you.`; you = c; ring('add'); return ''; } },
      free(q) { mode = 'free'; v = { ...q }; off = new Set(); origin = F; you = null; st.open(world(opts(), { slow: 5, heat: 1, free: 1, every: (x) => { x.slow = x.net.wave && x.net.now < x.net.wave.end + 10 ? 24 : 5; } })); again(); },
      set(q, id) { v = { ...q }; if (id === 'edges' || id === '*' || off.size >= v.edges) off.clear(); if (id !== 'own') you = null; again(); },
      press(id) {
        const x = st.x, n = x.net; you = null; if (id === 'change') { n.publish(); x.changed = 1; ring('hit'); return; } if (id === 'purge') { if (n.cdn) { n.purge(); ring('add'); } return; }
        const i = +String(id).slice(1), c = n.at[i], dead = off.has(i); if (!c) return; const e = n.at[c.via];
        if (c.name === n.origin) return { name: c.name, what: 'The server that makes the page is here.', acts: [[`Back to ${F}`, () => { origin = F; again(); }]] };
        return { name: c.name, what: `${ms(2 * c.d)} to ${n.origin} and back.${!n.cdn ? '' : c.on ? ' It has copies of its own.' : ` The nearest copy is in ${e.name}, ${ms(c.hop)} away.`}`, acts: [[dead ? 'Turn it on' : 'Turn it off', () => { if (dead) off.delete(i); else { off.add(i); ring('off'); } again(); }], ['Put the server here', () => { origin = c.name; off.clear(); ring('add'); again(); }]] };
      },
      tell() {
        const x = st.x, n = x.net, m = x.m, H = n.origin, on = n.at.filter((c) => c.on), put = (w, id, q) => [w, (d) => d.put(id, q)];
        if (you?.name === H) return { text: `The server stands in ${H} itself. Nobody has a shorter way to it.`, acts: [[`Somebody in ${H === 'Sydney' ? F : 'Sydney'}`, () => scene.own.run(H === 'Sydney' ? F : 'Sydney')]] };
        if (you) { const far = 2 * oneWay(you, n.home), e = n.cdn && on.length ? on.reduce((a, b) => (km(you, a) < km(you, b) ? a : b)) : null; return { text: `From ${you.name} light needs ${ms(far)} to ${H} and back.${!e || e.name === H ? ' There is no copy that is nearer.' : e.name === you.name ? ' But there are copies in the city itself: under 1 ms.' : ` The nearest copy is in ${e.name}: ${ms(Math.max(.2, 2 * oneWay(you, e)))}.`}`, acts: n.cdn ? v.edges < 200 ? [put('200 cities', 'edges', 200)] : [] : [put('Copies in cities', 'way', 'edge')] }; }
        if (n.wave && n.now < n.wave.end) return { text: `The purge is on its way, as fast as light: ${n.at.filter((c) => c.on && c.dropped >= n.wave.t).length} of ${on.length} cities have heard it.` }; if (n.wave && n.now < n.wave.end + 900) return { text: `After ${ms(n.wave.end - n.wave.t)} all ${on.length} cities have dropped their copies. Now each of them has to fetch the page again.` };
        const old = n.cdn ? n.old : 0; if (old) return { text: `The page has changed. ${old} of ${on.length} cities still give out the old one, for ${v.ttl === 1 ? 'at most 1 second' : `up to ${v.ttl} seconds`}.`, bad: 1, acts: [['Purge', () => scene.press('purge')]] };
        if (!n.cdn && v.way !== 'none') return { text: `All ten cities are off. So all ${count(v.rate)} requests a second go to ${H}, as if there were no CDN.`, bad: 1, acts: [['Turn them on', () => { off.clear(); again(); }]] };
        if (!n.cdn) return { text: `All ${count(v.rate)} requests a second go to ${H}. Light alone lets a reader wait ${ms(m.ms)} on average.`, bad: 1, acts: [put('Copies in cities', 'way', 'edge')] };
        if (v.key === 'cookie') return { text: `Every reader has another cookie, so no copy fits the next reader. All ${count(v.rate)} requests a second go to ${H}.`, bad: 1, acts: [put('Take the cookie out', 'key', 'path')] };
        const langs = v.key === 'lang' ? 5 : 1, hits = `${(m.near * 100).toFixed(1)}%`;
        if (v.way === 'shield') return { text: `The shield asks ${H} ${langs === 1 ? 'once' : 'five times, once for each language,'} every ${v.ttl === 1 ? 'second' : `${v.ttl} seconds`}. ${hits} find a copy in a city.`, acts: langs === 1 ? [put('Add the cookie to the key', 'key', 'cookie')] : [put('Only the address', 'key', 'path')] };
        if (v.way === 'join') return { text: `${hits} find a copy. The cities send ${asks(m.top)} to ${H}, at most one for each copy that got old.`, acts: [put('Add a shield', 'way', 'shield')] };
        return { text: `${hits} find a copy. But whoever comes while one is fetched goes to ${H} too: ${asks(m.top)}.`, bad: m.top > 400, acts: [put('Equal ones wait', 'way', 'join')] };
      },
      meters() { const { m, net: n } = st.x; return [[`Reach ${n.origin}`, rate(m.top), m.top > 400], ['Average wait', m.ms < 10 ? `${m.ms.toFixed(1)} ms` : ms(m.ms), m.ms > 50]]; },
      spots: () => (mode === 'free' && geo ? TEN.map((name, i) => { const c = st.x.net.at.findIndex((q) => q.name === name); if (c < 0) return null; const [a, b] = geo.at(st.x.net.at[c]); return { id: `c${c}`, label: name, x: a - 14, y: b - 14, w: 28, h: 28, round: 1, off: off.has(c) }; }).filter(Boolean) : []),

      mission: {
        name: 'A short key', say: 'The page /home greets every reader in their language. Sydney files its copy under the address only, for 1 second.', tempt: 'One address, one copy, so nearly everybody gets a hit. Whatever else you file it under only splits the copies and sends more requests to the origin.',
        goal: 'Choose two readers so that the second one gets the wrong page.', hint: 'Frankfurt looks at the language. Does Sydney?',
        knobs: [{ kind: 'pick', id: 'one', name: 'The first reader wants', value: 'en', options: names() }, { kind: 'pick', id: 'two', name: 'The second one wants', value: 'en', options: names() }, { kind: 'dial', id: 'gap', name: 'The second one comes', value: .5, list: [.2, .5, 1.5, 2.5], show: (n) => `${n} s later` }],
        watch: (q) => `The first reader wants ${HELLO[q.one][0]}. The second one wants ${HELLO[q.two][0]}, ${q.gap} seconds later.`,
        check(q) { const r = visitTwo(q); return r.two !== q.two ? { ok: 'broken', said: `The second reader wants ${HELLO[q.two][0]} and gets "${HELLO[r.two][1]}". Sydney only compared the address, and for that it had a copy.` } : { ok: 'same', said: q.one === q.two ? `Both want ${HELLO[q.one][0]}, and both get it. Nothing is wrong yet.` : 'The copy was older than 1 second, so Sydney asked again. Both readers got their own language.' }; },
        why: 'A copy has to be filed under everything that changes the answer, and nothing else. The language is missing here. An attacker can use the same hole: a header that changes the page but is not in the key. Everybody after that gets the page of the attacker. It is called cache poisoning.',
        breaks: { one: 'de', two: 'en', gap: .5 },
      },
      stand(q) { mode = 'quest'; st.open(twoOf(q)); },
      trial(q, instant) { mode = 'quest'; const at = 1 + q.gap * 1000 / 1000 * 4; st.play(twoOf(q), { do: [[.5, hop('a')], [1, ask('a', { make: q.one })], [at - .5, hop('b')], [at, ask('b', { make: q.two })], [at + 1.3, (x) => { const bad = x.desk.b?.v !== q.two; x.desk.end = 1; x.ring(bad ? 'no' : 'yes'); }]], secs: at + 1.9, until: (x) => x.desk.b?.n }, instant); },
      draw(p) { if (st.x) paint(p, st.x); },
    };

    /* ---------- the picture ---------- */
    let geo = null; const earth = { sig: null, time: new Float32Array(DOTS.length), level: new Float32Array(DOTS.length), goal: null, stamp: 0, moving: true, sheet: null, key: '' }, routes = { key: '', l: [], cut: [] };
    /* every dot goes smoothly to the colour of its waiting time. When all are there, the land is one picture and costs nothing */
    function ground(p, x, homes) {
      const sig = x.heat ? homes.map((h) => h.name).join() : ''; if (sig !== earth.sig) { earth.sig = sig; if (sig) earth.goal = waits(homes); earth.moving = true; } const front = x.front !== undefined && x.heat ? x.net.now - x.front : null; if (front !== earth.front) { earth.front = front; if (front === null || front < WORST + 60) earth.moving = true; }
      if (earth.moving) { const { time, level, goal } = earth, k = p.still ? 1 : 1 - Math.exp(-p.dt * 5); let left = 0; for (let i = 0; i < time.length; i++) { const want = !sig ? 0 : front !== null && goal[i] > front ? 0 : x.free ? .5 : 1; if (goal) { if (level[i] < .03) time[i] = goal[i]; else time[i] += (goal[i] - time[i]) * k; left = Math.max(left, Math.abs(goal[i] - time[i]) / 300); } level[i] += (want - level[i]) * k; left = Math.max(left, Math.abs(want - level[i])); } if (left < .012 && (front === null || front > WORST)) { earth.moving = false; earth.stamp++; } }
    }
    function dots(g, p, G) {
      const groups = new Map(), { time, level } = earth,  R = G.sx * MAP.step * (p.mini ? .72 : p.slim ? .66 : .335); for (let i = 0; i < DOTS.length; i++) { const d = DOTS[i]; if (G.half && (d[3] % 2 || (d[2] + (d[3] >> 1)) % 2)) continue; const c = Math.round(level[i] * 5) * 20 + Math.round(clamp(time[i] / WORST) * 19); let l = groups.get(c); if (!l) groups.set(c, l = []); l.push(d); }
      for (const [c, l] of groups) { g.fillStyle = css(blend(PLAIN, tone((c % 20) / 19 * WORST), Math.floor(c / 20) / 5)); g.beginPath(); for (const d of l) { const a = G.X(d[1]), b = G.Y(d[0]); g.moveTo(a + R, b); g.arc(a, b, R, 0, 7); } g.fill(); }
    }
    function paint(p, x) {
      const M = p.mini, S = p.slim, z = small(p), W = p.w, H = p.h, n = x.net, now = n.now, wide = MAP.east - MAP.west, tall = MAP.north - MAP.south, mh = S ? Math.min(H - 84, W / wide * tall * 1.1) : H, sy = mh / tall, sx = Math.min(W / wide, sy * 1.05), x0 = (W - sx * wide) / 2;
      const X = (lon) => x0 + (lon - MAP.west) * sx, Y = (lat) => (MAP.north - lat) * sy, at = (c) => [X(c.lon), Y(c.lat)], G = { X, Y, sx, half: M || S }, home = at(n.home), rs = n.shield && n.cdn ? (M ? 8 : S ? 12 : 24) : 0; geo = { at };
      const key = [n.origin, n.at.length, W, H, rs].join(); if (routes.key !== key) { routes.key = key; routes.l = n.at.map((c) => route(c, n.home, c.d > 12 ? 36 : 10).map(at)); routes.cut = routes.l.map((l) => { if (!rs) return 1; let k = l.length - 1; while (k > 0 && Math.hypot(l[k][0] - home[0], l[k][1] - home[1]) < rs) k--; return clamp((k + .5) / (l.length - 1)); }); }
      const on = (i, u) => { const l = routes.l[i], f = clamp(u) * routes.cut[i] * (l.length - 1), k = Math.min(l.length - 2, f | 0), a = l[k], b = l[k + 1]; return Math.abs(a[0] - b[0]) > W / 2 ? a : [lerp(a[0], b[0], f - k), lerp(a[1], b[1], f - k)]; };
      ground(p, x, n.cdn ? [...n.at.filter((c) => c.on), ...(x.desk && !x.desk.lang ? [n.home] : [])] : [n.home]);

      /* the land */
      p.raw((g) => {
        const D = Math.min(2, globalThis.devicePixelRatio || 1) * p.k, a = Math.ceil(W * D), b = Math.ceil(H * D), k = [a, b, earth.stamp].join(); if (earth.moving) return dots(g, p, G);
        if (earth.key !== k) { earth.key = k; const s = earth.sheet ||= document.createElement('canvas'); s.width = a; s.height = b; const q = s.getContext('2d'); q.setTransform(D, 0, 0, D, 0, 0); q.clearRect(0, 0, W, H); dots(q, p, G); } g.drawImage(earth.sheet, 0, 0, a / D, b / D);
      });
      const path = (g, l) => { let u = null; g.beginPath(); for (const [a, b] of l) { if (u === null || Math.abs(a - u) > W / 3) g.moveTo(a, b); else g.lineTo(a, b); u = a; } }, circ = (far) => circle(n.home, far, 160).map(at);
      const shown = (i) => !x.lone || i === SYDNEY, named = n.at.map((c, i) => (TEN.includes(c.name) && c.name !== n.origin && shown(i) ? i : -1)).filter((i) => i >= 0), few = n.at.length <= 10 || x.free;
      p.raw((g) => {
        /* who goes to the next city, because there is no copy in this one */
        if (x.free && n.cdn) { g.strokeStyle = css([150, 190, 230], M ? .2 : .26); g.lineWidth = 1; for (const c of n.at) if (!c.on) { const [a, b] = at(c), [e, d] = at(n.at[c.via]); if (Math.abs(a - e) > W / 2) continue; g.beginPath(); g.moveTo(a, b); g.lineTo(e, d); g.stroke(); } }
        /* the ways to the origin */
        g.lineWidth = M ? .7 : 1.1; if (!x.free || !n.cdn) for (const i of M ? [] : named) { g.strokeStyle = css([150, 190, 230], .3); path(g, routes.l[i]); g.stroke(); }
        /* a wave: the page that spreads, or the word that all copies are old */
        const wave = (far, c, a, w) => { path(g, circ(far)); g.strokeStyle = css(c, a * .3); g.lineWidth = w * 3.4; g.stroke(); g.strokeStyle = css(c, a); g.lineWidth = w; g.stroke(); };
        if (x.front !== undefined) { const t = now - x.front; if (t < WORST + 30) wave(t / (2 * LAPS) * FIBRE, YELLOW, .9 * clamp((WORST + 30 - t) / 60), M ? 1 : 1.8); g.setLineDash([3, 5]); for (const q of [150, 300, 450]) if (t > q) { path(g, circ(q / (2 * LAPS) * FIBRE)); g.strokeStyle = css(PAPER, .5); g.lineWidth = 1.1; g.stroke(); } g.setLineDash([]); }
        if (n.wave && now < n.wave.end + 12) wave((now - n.wave.t) * FIBRE, YELLOW, .95 * clamp((n.wave.end + 12 - now) / 12), M ? 1.2 : 2.2);
      });

      /* the light that is on its way */
      const lights = [], sharp = (i, u, back, c) => lights.push([i, u, back, c]);
      for (const q of n.visits) { if (!shown(q.i)) continue; const f = (now - q.t0) / q.d, leg = Math.floor(f); if (leg >= q.laps * 2) continue; sharp(q.i, f - leg, leg % 2, leg % 2 ? TEAL : BLUE); }
      const skip = Math.max(1, Math.ceil(n.trips.size / (M ? 70 : 240))); for (const t of n.trips) { if (t.id % skip || t.d < .05) continue; const c = t.own ? VIOLET : null; if (now < t.t1) sharp(t.i, (now - t.t0) / t.d, 0, c || BLUE); else if (t.t2 < Infinity) sharp(t.i, 1 - clamp((t.t2 - now) / t.d), 1, c || TEAL); }
      const go = (i, back) => (back ? (s) => on(i, 1 - s) : (s) => on(i, s)), jumps = (i, a, b) => Math.abs(on(i, a)[0] - on(i, b)[0]) > W / 4;
      if (lights.length <= (M ? 14 : 34)) for (const [i, u, back, c] of lights) p.comet(go(i, back), u, c, { r: M ? 5 : S ? 8 : 12, tail: jumps(i, back ? 1 - u : u, back ? 1 - Math.max(0, u - .1) : Math.max(0, u - .1)) ? 0 : clamp(900 / (n.at[i].d * 12 + 1) * .1, .08, .4) });
      else p.raw((g) => { const sets = new Map(); for (const l of lights) { const k = l[3].join(); if (!sets.has(k)) sets.set(k, [l[3], []]); sets.get(k)[1].push(l); } g.lineCap = 'round'; for (const [c, l] of sets.values()) { g.beginPath(); for (const [i, u, back] of l) { const f = go(i, back), [a, b] = f(u), [e, d] = f(Math.max(0, u - clamp(4 / n.at[i].d, .05, .3))); if (Math.abs(a - e) > W / 4) continue; g.moveTo(e, d); g.lineTo(a, b); } g.strokeStyle = css(c, .55); g.lineWidth = M ? 1 : S ? 1.4 : 2; g.stroke(); g.beginPath(); for (const [i, u, back] of l) { const [a, b] = go(i, back)(u), r = M ? 1.1 : S ? 1.5 : 2.3; g.moveTo(a + r, b); g.arc(a, b, r, 0, 7); } g.fillStyle = css(blend(c, [255, 255, 255], .4)); g.fill(); } });

      /* the shield, and what gets through it */
      const [hx, hy] = home, busy = n.last('top') > 400 && x.board !== 'files';
      if (rs) { p.light(hx, hy, rs * 2.1, TEAL, .3); p.raw((g) => { g.fillStyle = 'rgba(8,15,23,.86)'; g.beginPath(); g.arc(hx, hy, rs, 0, 7); g.fill(); g.strokeStyle = css(TEAL); g.lineWidth = M ? 1.4 : S ? 2 : 3; g.stroke(); }); }
      p.raw((g) => {
        for (const q of x.sparks) { const u = q.t / .5; if (rs) { const l = routes.l[q.i], e = on(q.i, 1), d = Math.hypot(e[0] - hx, e[1] - hy) || 1, a = hx + (e[0] - hx) / d * rs, b = hy + (e[1] - hy) / d * rs, s = Math.min(1, u * 2.2); g.strokeStyle = css(q.own ? VIOLET : YELLOW, 1 - u); g.lineWidth = M ? 1 : 2.2; g.beginPath(); g.moveTo(a, b); g.lineTo(lerp(a, hx, s), lerp(b, hy, s)); g.stroke(); } if (!rs || u > .3) { const w = rs ? (u - .3) / .7 : u; g.strokeStyle = css(q.own ? VIOLET : busy ? CORAL : YELLOW, (1 - u) * .5); g.lineWidth = 1.4; g.beginPath(); g.arc(hx, hy, (M ? 3 : S ? 5 : 8) + w * (M ? 6 : rs ? 8 : 16), 0, 7); g.stroke(); } }
        /* the server where the page is made */
        const q = M ? 3 : S ? 5 : 8.5; g.fillStyle = 'rgba(6,11,17,.9)'; g.beginPath(); g.roundRect(hx - q - 1.5, hy - q - 1.5, q * 2 + 3, q * 2 + 3, 3); g.fill(); const c = busy ? CORAL : PAPER; g.fillStyle = css(c); for (let i = 0; i < 3; i++) { g.beginPath(); g.roundRect(hx - q, hy - q + i * q * .7, q * 2, q * .52, 1); g.fill(); }
      });

      /* the cities */
      const file = x.folk ? x.folk.file : null, look = (c) => { const q = x.folk ? c.copies.get(file) || c.copies.get(FILE) : n.key === 'lang' ? c.copies.get('0|en') : x.desk ? c.copies.get('page') : c.copies.get('0'); return q && q.until > now ? q : null; };
      p.raw((g) => {
        n.at.forEach((c, i) => {
          if (!shown(i)) return; const big = TEN.includes(c.name) && !M, [a, b] = at(c), r = M ? 1.5 : big ? (S ? 4 : 6) : S ? 1.7 : 2.7; if (c.name === n.origin || (rs && Math.hypot(a - hx, b - hy) < rs + r)) return;
          if (!n.cdn) { const got = x.has[i]; g.fillStyle = 'rgba(6,11,17,.9)'; g.beginPath(); g.arc(a, b, r + 1.6, 0, 7); g.fill(); g.fillStyle = css(got ? YELLOW : x.free ? [170, 190, 210] : PAPER); g.beginPath(); g.arc(a, b, r * .85, 0, 7); g.fill(); return; }
          if (!c.on) { g.fillStyle = css(off.has(i) ? CORAL : [170, 190, 210], off.has(i) ? 1 : .75); g.beginPath(); g.arc(a, b, off.has(i) ? r * .8 : M ? .8 : 1.5, 0, 7); g.fill(); return; }
          const q = look(c), old = q && typeof q.v === 'number' && q.v < n.v, wait = !q && now - c.last < 400, part = n.files > 1 ? c.copies.size / n.files : q ? (Number.isFinite(q.until) ? clamp((q.until - now) / n.ttl) : 1) : 0, col = old ? CORAL : x.free ? [150, 246, 230] : TEAL;
          g.fillStyle = 'rgba(6,11,17,.92)'; g.beginPath(); g.arc(a, b, r + (big ? 2.4 : x.free && !M ? 2 : 1), 0, 7); g.fill(); if (part > 0) { g.fillStyle = css(blend([34, 62, 72], col, .35 + .65 * part)); g.beginPath(); g.arc(a, b, r * (big ? .72 : 1), 0, 7); g.fill(); }
          if (big) { g.lineWidth = S ? 1.8 : 2.6; g.strokeStyle = css(wait ? BLUE : GREY, wait ? .95 : .55); g.beginPath(); g.arc(a, b, r + 1, 0, 7); g.stroke(); if (part > 0) { g.strokeStyle = css(blend(col, [255, 255, 255], .2)); g.beginPath(); g.arc(a, b, r + 1, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * part); g.stroke(); } } else if (!part) { g.strokeStyle = css(BLUE, .9); g.lineWidth = 1; g.beginPath(); g.arc(a, b, r, 0, 7); g.stroke(); }
        });
        /* readers who get their page in their own city */
        if (n.cdn && n.rate && !x.folk && !M) for (const i of named) { const c = n.at[i]; if (!c.on || n.asked >= n.limit) continue; const [a, b] = at(c); g.fillStyle = css(PAPER, .85); for (let j = 0; j < (S ? 3 : 5); j++) { const u = (p.t * 1.5 + j / 5 + i * .13) % 1, w = i * 2.4 + j * 1.9 + Math.floor(p.t * 1.5 + j / 5 + i * .13) * 2.1, R = lerp(S ? 11 : 20, S ? 5 : 8, u); g.globalAlpha = Math.min(1, u * 4); g.beginPath(); g.arc(a + Math.cos(w) * R, b + Math.sin(w) * R, S ? .9 : 1.3, 0, 7); g.fill(); } g.globalAlpha = 1; }
        /* the browsers around every city */
        if (x.folk) for (const q of x.folk.list) { const [a, b] = at(n.at[q.i]), w = q.j / x.folk.each * Math.PI * 2 + .4, R = S ? 11 : 21, u = Math.max(S ? 5 : 8, a + Math.cos(w) * R), e = b + Math.sin(w) * R, old = q.shows && q.shows < n.v, hot = Math.max(0, 1 - (now - q.at) / 90), beat = x.look && old ? .5 + .5 * Math.sin((x.t - x.look) * 6) : 0, k = (S ? 2.5 : 5) * (1 + .35 * hot + .25 * beat); g.fillStyle = 'rgba(6,11,17,.9)'; g.fillRect(u - k - 1, e - k * .8 - 1, k * 2 + 2, k * 1.6 + 2); g.fillStyle = css(blend(q.shows ? (old ? CORAL : TEAL) : GREY, [255, 255, 255], .5 * hot)); g.fillRect(u - k, e - k * .8, k * 2, k * 1.6); if (!S) { g.fillStyle = 'rgba(8,14,21,.6)'; g.fillRect(u - k + 1, e - k * .8 + 1, k * 2 - 2, 1.6); } }
        /* your own city */
        if (x.free && you && you.name !== n.origin) { const [a, b] = at(you), e = n.cdn ? n.at.filter((c) => c.on).reduce((u, c) => (!u || km(you, c) < km(you, u) ? c : u), null) : null; g.lineWidth = 2; g.strokeStyle = css(YELLOW, .9); path(g, route(you, n.home, 40).map(at)); g.stroke(); if (e) { g.strokeStyle = css(TEAL); path(g, route(you, e, 12).map(at)); g.stroke(); } g.fillStyle = css(INKY); g.beginPath(); g.arc(a, b, 8, 0, 7); g.fill(); g.fillStyle = css(YELLOW); g.beginPath(); g.arc(a, b, 5, 0, 7); g.fill(); }
      });
      if (M) return;

      /* names, and how long each city waits */
      const side = { 'San Francisco': 1, 'New York': 1, 'Sao Paulo': 1, Madrid: -1, Lagos: -1, Johannesburg: 1, Mumbai: -1, Singapore: -1, Tokyo: 1, Sydney: S ? -1 : 1 }, gapx = (S ? 8 : 11) + (x.folk ? (S ? 8 : 16) : 0), own = x.free && you ? you : null, taken = [], wideOf = (t) => p.text(t, z, 600), close = x.folk && !S && at(n.at[3])[0] - at(n.at[1])[0] < 2 * gapx + wideOf('New York') + wideOf('Madrid') + 8;
      const name = (key, a, b, t, o) => { const w = p.text(t, o.size, o.weight), l = o.align === 'right' ? a - w : a; taken.push([l, b - o.size * .8, l + w, b + o.size * .25]); p.word(key, a, b, t, o); };
      if (few) for (const i of named) { const c = n.at[i], [a, b] = at(c), k = side[c.name], life = x.left ? look(c) : null, t = x.front !== undefined ? (x.has[i] ? ms(x.has[i]) : '') : x.left ? (life ? `${((life.until - now) / 1000).toFixed(1)} s` : 'asks') : '', tc = x.left ? (life ? TEAL : BLUE) : YELLOW; if (c.name === 'Sao Paulo') c.label = 'São Paulo'; const nm = c.label || c.name, low = x.folk && (i === 0 || (close && i === 1)); if (!S && c.name !== own?.name) name('n' + c.name, low ? (i ? a - wideOf(nm) / 2 : 8) : a + k * gapx, b + (low ? 42 : t ? -1 : 5), nm, { size: z, weight: 600, align: k > 0 ? 'left' : 'right', color: off.has(i) ? CORAL : PAPER }); else if (S && x.lone) p.word('n' + c.name, a + k * gapx, b + 5, nm, { size: z, weight: 600, align: k > 0 ? 'left' : 'right', color: PAPER }); if (t) p.word('t' + c.name, a + k * gapx, b + (S ? (c.name === 'Madrid' ? 1 : 5) : 16), S && !x.left ? count(x.has[i]) : t, { size: z, weight: 700, align: k > 0 ? 'left' : 'right', color: tc }); }
      const nm = n.origin === 'Sao Paulo' ? 'São Paulo' : n.origin, l1 = S ? 14 : 16, l2 = x.folk ? (S ? (x.folk.named ? 'style.v2.css' : 'new file') : `new ${file}`) : rs ? 'behind a shield' : '', need = Math.max(p.text(nm, l1, 700), l2 ? p.text(l2, z, 600) : 0), away = (rs || (S ? 7 : 11)) + (S ? 5 : 7), [ox, oy] = own ? at(own) : [-99, 0], under = ox > hx + away - 8 && ox < hx + away + need + 10 && Math.abs(oy - hy) < 24 && hx - away - need > 4, dir = hx + away + need > W - 4 || under ? -1 : 1, fx = hx + dir * away, al = dir > 0 ? 'left' : 'right';
      if (!(S && x.front !== undefined)) name('origin', fx, hy - (S ? 3 : l2 ? 4 : -5), nm, { size: l1, weight: 700, color: PAPER, align: al }); if (l2) name('oline', fx, hy + (S ? 12 : 14), l2, { size: z, weight: 600, color: TEAL, align: al });
      if (x.front !== undefined) { const t = now - x.front, spot = { 150: [27, -44], 300: [-37, -6], 450: [-46, 108] }; for (const q of [150, 300, 450]) if (t > q) { const l = circle(n.home, q / (2 * LAPS) * FIBRE, 160), [la, lo] = spot[q], c = l.reduce((u, w) => (Math.hypot(w.lat - la, w.lon - lo) < Math.hypot(u.lat - la, u.lon - lo) ? w : u)), [a, b] = at(c); if (!S || q !== 150) p.word('r' + q, a, b + 5, `${q} ms`, { size: z, align: 'center', color: PAPER }); } }

      if (x.heat && !x.free && !S && !x.lang) { const w = 74, a = 50, b = H - (x.desk ? 26 : 96); p.word('hn', a - 7, b + 8, 'near', { size: z, align: 'right' }); p.word('hf', a + w + 7, b + 8, 'far', { size: z }); p.raw((g) => { const q = g.createLinearGradient(a, 0, a + w, 0); for (let i = 0; i <= 8; i++) q.addColorStop(i / 8, css(tone(i / 8 * WORST))); g.fillStyle = q; g.beginPath(); g.roundRect(a, b, w, 8, 4); g.fill(); }); }

      /* the numbers: in the ocean on a big screen, under the map on a phone */
      const chips = [], C = (name, t, o) => chips.push([name, t, o]);
      if (x.clock) { const t = now - x.clock.t, each = SYD; x.clock.names.forEach((q, i) => { const from = i * each, end = (i + 1) * each, here = x.got === null || x.got === undefined ? t : 1e9; C(q, here < from ? '' : ms(Math.min(here, end)), { on: here >= from && here < end ? 1 : 0, warm: here >= end && i === x.clock.names.length - 1 ? 1 : 0 }); }); } else if (x.front !== undefined) C('Time', ms(Math.min(WORST, now - x.front)), { on: 1 });
      if (x.board === 'files') { C('Requests', count(n.asked)); if (rs) C('Reach the shield', count(n.up)); C(`Reach ${F}`, count(n.top), { on: 1 }); } if (x.board === 'rate') { C('Requests', `${count(n.rate)}/s`); C(`Reach ${F}`, `${count(n.last('top'))}/s`, { on: busy ? 0 : 1, bad: busy ? 1 : 0 }); if (x.owns) C('Private pages', `${count(n.last('own'))}/s`, { tint: [66, 52, 104] }); }
      if (x.board === 'old') { C('Old in cities', `${n.old} of 10`, { bad: n.old ? 1 : 0 }); C('Old in browsers', `${x.folk.old} of 80`, { bad: x.folk.old ? 1 : 0 }); }
      if (S) { const w = Math.min(168, (W - 16 - (chips.length - 1) * 8) / Math.max(1, chips.length)), x1 = (W - chips.length * w - (chips.length - 1) * 8) / 2; chips.forEach(([a, t, o], i) => p.chip('c' + a, x1 + i * (w + 8), mh + (H - mh - 48) / 2, w, 46, a, t, { size: 19, ...o })); } else { const h = 54, w = 138; chips.forEach(([a, t, o], i) => p.chip('c' + a, 12, H - 18 - (chips.length - i) * (h + 9), w, h, a, t, { size: 24, ...o })); }
      if (x.legend || (x.free && n.cdn)) { const l = x.free ? [['has a copy', TEAL], [S ? 'fetches it' : 'is fetching one', BLUE], [S ? 'old copy' : 'has an old one', CORAL]] : [['question', BLUE], ['answer', TEAL]]; legend(p, 'lg', S ? (x.free ? 30 : 84) : 16, S ? mh + (H - mh) / 2 : H - 24, l); }

      /* a close look at Sydney: one reader, the copy, the next reader */
      const d = x.desk; if (d) {
        const w = S ? (W - 28) / 3 : 142, h = S ? 48 : 58, gap = S ? 6 : 34, x1 = S ? 8 : 214, y1 = S ? mh + (H - mh - h) / 2 : H - h - 24, [cx, cy] = at(n.at[SYDNEY]), lang = d.lang, c = look(n.at[SYDNEY]), run = (q) => (q ? (q.n ? ms(q.n) : ms(now - q.t)) : ''), X1 = (i) => x1 + i * (w + gap), tip = S ? [X1(1) + w * .5, y1 - 7] : [X1(2) + w + 14, y1 + h / 2];
        p.raw((g) => { g.fillStyle = 'rgba(9,16,24,.9)'; g.strokeStyle = css([120, 150, 180], .6); g.lineWidth = 1.2; g.beginPath(); const a = x1 - (S ? 5 : 14), b = y1 - (S ? 7 : 14), e = X1(2) + w + (S ? 5 : 14), q = y1 + h + (S ? 8 : 14); if (S) { g.moveTo(a, b); g.lineTo(cx - 14, b); g.lineTo(cx, cy + 9); g.lineTo(cx + 6, b); g.lineTo(e, b); g.lineTo(e, q); g.lineTo(a, q); } else { g.moveTo(a, b); g.lineTo(e, b); g.lineTo(e, y1 + 6); g.lineTo(cx - 9, cy + 2); g.lineTo(e, y1 + 32); g.lineTo(e, q); g.lineTo(a, q); } g.closePath(); g.fill(); g.stroke(); });
        const is = (q, k) => (lang ? (q?.v ? HELLO[q.v][1] : q ? 'waits' : '') : run(q)), off1 = lang && d.b?.v && d.b.v !== lang.two;
        p.chip('da', X1(0), y1, w, h, lang ? `${S ? '1st' : 'First'}: ${HELLO[lang.one][0]}` : 'First reader', is(d.a), { size: S ? 17 : 23, on: d.a && !d.a.n ? 1 : 0 }); p.chip('dc', X1(1), y1, w, h, lang ? (S ? '/home' : 'Copy of /home') : S ? 'In Sydney' : 'Server in Sydney', n.at[SYDNEY].on ? (c ? (lang ? HELLO[c.v][1] : 'has a copy') : 'no copy') : '', { size: S ? 17 : 23, tint: c ? [28, 84, 82] : undefined, dash: 1 }); p.chip('db', X1(2), y1, w, h, lang ? `${S ? '2nd' : 'Second'}: ${HELLO[lang.two][0]}` : 'Next reader', is(d.b), { size: S ? 17 : 23, bad: off1 ? 1 : 0, warm: !lang && d.b?.n ? 1 : 0 });
        if (x.hop) { const a = x.hop.who === 'a' ? [X1(0) + w * .7, y1 + h * .5] : [X1(2) + w * .3, y1 + h * .5], b = x.hop.who === 'a' ? [X1(1) + 14, y1 + h * .5] : [X1(1) + w - 14, y1 + h * .5]; p.comet((s) => [lerp(a[0], b[0], s), lerp(a[1], b[1], s)], clamp(x.hop.t / .45), BLUE, { r: S ? 8 : 12, tail: .4 }); }
      }
      if (own && own.name !== n.origin) {
        const [a, b] = at(own), h = z + 1, w = p.text(own.name, h, 700), r = (rs || 11) + 2; taken.push([a - 8, b - 8, a + 8, b + 8], [hx - r, hy - r, hx + r, hy + r]); if (!S) taken.push([0, H - 42, 350, H]);
        const lies = (l, y) => taken.reduce((sum, q) => sum + Math.max(0, Math.min(l + w + 3, q[2]) - Math.max(l - 3, q[0])) * Math.max(0, Math.min(y + h * .25, q[3]) - Math.max(y - h * .8, q[1])), 0);
        const [, l, y] = [[a + 12, b - 8], [a - 12 - w, b - 8], [a + 12, b + 18], [a - 12 - w, b + 18], [a - w / 2, b - 15], [a - w / 2, b + 26]].map(([l, y], i) => { const q = clamp(l, 4, W - 4 - w); return [lies(q, y) + i + (y < h + 2 || y > H - 4 ? 900 : 0), q, y]; }).reduce((u, q) => (q[0] < u[0] ? q : u)); p.word('you', l, y, own.name, { size: h, weight: 700, color: YELLOW });
      }
    }
    if (mini) { const base = { edges: 90, rate: 4000, ttl: 800, warm: true, files: 5 }; let k = 0; const x = world(base, { slow: 5 }); const turn = (y) => { if (y.t < (y.turnAt ||= 3)) return; y.turnAt = y.t + 3.4; k = (k + 1) % 2; const m = new Net({ ...base, shield: !!k }); m.run(300); link(y, m); }; x.every = turn; x.net.run(300); st.open(x); for (let i = 0; i < 60; i++) st.tick(1 / 60); }
    return scene;
  },
};
const INKY = [8, 14, 21];
