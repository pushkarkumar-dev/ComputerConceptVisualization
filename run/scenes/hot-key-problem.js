/* A hot key: traffic as rivers that are as wide as their number of requests. Every key goes to the server that its name decides, by the
   real formula of a Redis cluster (run/sims/hotkey.js), so a famous key is one broad river into one server. */
import { createFlow, provesFlow } from '../sims/flow.js';
import { traffic, Programs, parts, slot, home, chosen } from '../sims/hotkey.js';
import { small } from '../kit.js';
import { clamp, lerp, ease, count, dice, css, blend, INK, PAPER, SUB, YELLOW, BLUE, TEAL, CORAL, GREY } from '../pen.js';

const MOST = 100, KEY = 'post:42', BASE = { servers: 10, total: 100000, share: .5, key: KEY, way: 'one', limit: 30000 }, list = (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l.at(-1)}`), say = (n) => ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'][n] || count(n);

/* ---------- what flows. The numbers come from traffic(), and `v` follows them smoothly: that is what the picture shows ---------- */
function world(o = {}, more = {}) { const x = { o: { ...BASE, ...o }, dots: [], due: 0, d: dice(7), wave: null, v: null, live, ...more }; x.programs = new Programs({ dice: dice(3) }); aim(x); x.v = view(x); return x; }
const aim = (x, o = {}) => { x.o = { ...x.o, ...o }; x.f = traffic(x.o); };
const view = (x) => { const z = { rest: Array(MOST).fill(0), hot: Array(MOST).fill(0), on: Array(MOST).fill(0), fan: 0, near: 0, R: 0, H: 0 }; follow(z, x, 1); return z; };
function follow(z, x, k) { const to = (a, b) => a + (b - a) * k, { o, f } = x; for (let i = 0; i < MOST; i++) { z.rest[i] = to(z.rest[i], f.rest[i] || 0); z.hot[i] = to(z.hot[i], f.hot[i] || 0); z.on[i] = to(z.on[i], i < o.servers ? 1 : 0); } z.fan = to(z.fan, o.way === 'every' ? 1 : 0); z.near = to(z.near, o.way === 'near' ? 1 : 0); z.R = to(z.R, o.total * (1 - o.share)); z.H = to(z.H, f.asked); }
const LEAD = .8, RUN = 1.5;
function live(x, dt) {
  follow(x.v, x, 1 - Math.exp(-dt * 3.6)); x.programs.run(dt * (x.slow || 1));
  /* one dot is 1,000 requests. Each one takes a key by chance, and the key decides where it goes */
  const { o, f, d } = x; x.due += dt * o.total / 1000; while (x.due >= 1) { x.due--; const hot = d() < o.share; let i = Math.floor(d() * o.servers); if (hot) { let r = d() * (f.sent || 1); i = f.hot.findIndex((h) => (r -= h) < 0); if (i < 0) i = f.at; } else i = (o.off?.has(i) ? f.rest.findIndex((r, j) => j > i && r > 0) + 1 || 1 + f.rest.findIndex((r) => r > 0) : i + 1) - 1; if (x.dots.length < 700) x.dots.push({ hot, i, u: 0, v: d(), t: 0, no: d() * f.load[i] > o.limit, near: hot && o.way === 'near' }); if (hot && o.way === 'every') for (let k = 0; k < 2; k++) x.dots.push({ hot, i: Math.floor(d() * o.servers), u: 0, v: d(), t: 0, no: d() > o.limit / f.busiest }); }
  for (const q of x.dots) { q.t += dt; q.u = q.t < LEAD ? q.t / LEAD : 1 + (q.t - LEAD) / RUN; } x.dots = x.dots.filter((q) => (q.near ? q.u < 1.04 : q.u < (q.no ? 2.6 : 2)));
  const w = x.wave; if (!w) return; w.t += dt; while (w.kind === 'write' && w.n < w.to.length && w.t >= w.gap * (w.n + 1)) { w.done.add(w.to[w.n++]); x.ring('step', w.n / w.to.length, 'soft'); } if (w.kind === 'call') { const l = x.programs.list, n = Math.min(l.length, Math.floor(clamp((w.t - .7) / 1.1) * l.length)); while (w.n < n) x.programs.forget(w.n++); }
}
const go = (o) => (x) => { aim(x, o); }, settled = (x) => x.v.rest.every((r, i) => Math.abs(r - (x.f.rest[i] || 0)) < 60) && x.v.hot.every((r, i) => Math.abs(r - (x.f.hot[i] || 0)) < 120);
const write = (x) => { x.wave = { kind: 'write', t: 0, n: 0, gap: .42, done: new Set(), to: x.f.hot.map((h, i) => (h > 0 ? i : -1)).filter((i) => i >= 0) }; };

/* ---------- the numbers of the story, all from the same function ---------- */
const at = (o) => traffic({ ...BASE, ...o }), one = at({}), more = at({ servers: 20 }), ten = at({ way: 'copies' }), good = at({ way: 'chosen' }), every = at({ way: 'every' }), split = at({ way: 'split' }), near = at({ way: 'near' }), names = chosen(KEY, 10), likes = parts(50000, 10, dice(11)), HOT = one.at + 1;
export const CHAPTERS = [
  { name: 'One key, one server', hook: 'Ten servers share 100,000 requests a second. Then one post gets famous.', start: () => world({ share: 0 }), steps: [
    { t: 'The name decides', s: `The name of a key decides which server has it. Many keys, ten servers: each one gets ${count(at({ share: 0 }).busiest)} requests a second.`, secs: 3.6, is: (x) => x.f.load.every((l) => Math.abs(l - 10000) < 1) },
    { t: 'One gets famous', key: 1, s: `Now half of all requests want **one** key, ${KEY}. It is on server ${HOT}, so that one gets ${count(one.busiest)}.`, do: [[0, go({ share: .5 })], [.2, (x) => x.ring('add')]], secs: 3.4, until: settled, is: (x) => x.f.at === HOT - 1 && x.f.busiest === 55000 && home(KEY, 10) === HOT - 1 },
    { t: 'Too much for one', bad: 1, s: `A server here can answer 30,000 a second. So ${count(one.fail)} fail, and the nine others are hardly busy.`, do: [[.1, (x) => { x.limit = 1; x.ring('no'); }]], secs: 3, is: (x) => x.f.fail === 25000 && x.f.over === 1 },
    { t: 'Ten servers more', key: 1, bad: 1, s: `Still ${count(more.busiest)}. Only the other keys move to the new servers. The famous one is still one key, on one server.`, do: [[0, go({ servers: 20 })], [.2, (x) => x.ring('step', .6)]], secs: 3.4, until: settled, is: (x) => x.f.busiest === 52500 && x.f.over === 1,
      ask: { q: 'We add ten servers, so now there are twenty. How much does the busiest one get?', options: [{ t: '27,500, half as much', no: 'That would need half of the famous key to move.' }, { t: '52,500, almost the same' }, { t: '5,000, like the others', no: 'All 50,000 still ask for the same key.' }], right: () => [27500, 52500, 5000].indexOf(more.busiest) } },
  ] },
  { name: 'Ten copies', hook: 'One server cannot carry the key. Can ten servers carry ten copies?', start: () => world({}, { limit: 1 }), steps: [
    { t: 'Ten names', key: 1, s: `${say(ten.holders)[0].toUpperCase()}${say(ten.holders).slice(1)}. The names differ only in the last digit, and the formula of Redis keeps such names close together.`, do: [[0, go({ way: 'copies' })], [.2, (x) => x.ring('add')]], secs: 3.4, until: settled, is: (x) => x.f.holders === 4,
      ask: { q: 'We save the post ten times, as post:42:0 to post:42:9. Each reader takes one by chance. How many of the ten servers get a copy?', options: [{ t: 'All ten', no: 'Nobody hands them out. The name decides.' }, { t: 'Six or seven', no: 'Pure chance would do that. These names are too much alike.' }, { t: 'Four' }], right: () => (ten.holders === 10 ? 0 : ten.holders === 4 ? 2 : 1) } },
    { t: 'Not a tenth', s: `Server ${ten.at + 1} has the copies ${list(ten.ends[ten.at])}. It gets ${count(ten.busiest)} a second, twice as much as in an even spread.`, secs: 3, is: (x) => x.f.busiest === 20000 && x.f.ends[x.f.at].length === 3 && good.busiest === 10000 },
    { t: 'Choose the endings', key: 1, s: `So try endings until each server has one: ${list(names)}. Now each server gets ${count(good.busiest)}.`, do: [[0, go({ way: 'chosen' })], [.2, (x) => x.ring('step', .8)]], secs: 3.4, until: settled, is: (x) => x.f.holders === 10 && Math.abs(x.f.busiest - 10000) < 1 && x.f.ends.every((e) => e.length === 1) },
    { t: 'Ten writes for one change', s: 'The price: a change must be written ten times. Until the last one is done, some readers still get the old post.', do: [[.3, write]], secs: 3, until: (x) => x.wave && x.wave.n === 10, is: (x) => x.wave.done.size === 10 },
  ] },
  { name: 'When everybody writes', hook: 'Copies help readers. But what if the key is a counter, and everybody adds 1?', start: () => world({}, { limit: 1, count: 1 }), steps: [
    { t: 'A counter', bad: 1, s: 'Now the key counts likes. 50,000 a second want to add 1, and all of them go to one server.', secs: 3, is: (x) => x.f.busiest === 55000 && x.f.asked === 50000 },
    { t: 'Copies of a counter', key: 1, bad: 1, s: `All ${count(every.hot[0])}. A copy must hear of every like, or it is wrong. So now ${say(every.over)} servers have too much, not one.`, do: [[0, go({ way: 'every' })], [.3, (x) => x.ring('no')]], secs: 3.4, until: settled, is: (x) => x.f.over === 10 && x.f.hot.every((h) => h === 50000),
      ask: { q: 'We keep ten copies of the counter, one on each server. How many likes a second must each server write?', options: [{ t: '5,000, a tenth', no: 'Then each copy would know only a tenth of the likes.' }, { t: '50,000, all of them' }, { t: '25,000, a half', no: 'Which half could a copy leave out?' }], right: () => [5000, 50000, 25000].indexOf(every.hot[0]) } },
    { t: 'Split it', key: 1, s: `So split it: ten parts, and each like goes to only **one** of them. Now each server writes ${count(split.hot[0])} likes a second.`, do: [[0, go({ way: 'split' })], [.2, (x) => x.ring('step', .8)]], secs: 3.4, until: settled, is: (x) => x.f.over === 0 && x.f.hot.every((h) => h === 5000) },
    { t: 'Who knows the sum?', s: `The price: whoever wants the number must read all ten parts and add them up. After one second: ${count(likes.reduce((a, b) => a + b))}.`, do: [[.2, (x) => { x.sum = x.t; }], ...[0, 1, 2, 3, 4].map((k) => [.5 + k * .24, (x) => x.ring('step', k / 5, 'soft')])], secs: 3.4, is: (x) => x.sum && likes.length === 10 && likes.reduce((a, b) => a + b) === 50000 },
  ] },
  { name: 'Do not ask at all', hook: 'The fastest request is one that nobody has to send. Can a program remember the answer?', start: () => world({}, { limit: 1 }), steps: [
    { t: 'A small memory', key: 1, s: `${count(near.sent)}, one for each program. All the others get their answer inside the program. It was ${count(one.hot[one.at])}.`, do: [[0, go({ way: 'near' })], [.2, (x) => x.ring('add')]], secs: 3.4, until: settled, is: (x) => x.f.sent === 100 && x.f.over === 0,
      ask: { q: 'There are 100 programs. Each one now remembers the post for 1 second. How many requests a second still ask the server for it?', options: [{ t: 'About 25,000', no: 'A program asks once, and then not again for a second.' }, { t: 'About 5,000', no: 'Count the programs, not the readers.' }, { t: '100' }], right: () => [25000, 5000, 100].indexOf(near.sent) } },
    { t: 'Old for one second', key: 1, bad: 1, s: 'The price: the post changes, and each program gives out the old one until its second is over. Here in slow motion.', do: [[.2, (x) => { x.slow = .28; x.programs.write(); x.began = x.programs.old; x.ring('hit'); }]], secs: 3, until: (x) => x.began && x.programs.old === 0, is: (x) => x.began === 100 && x.programs.old === 0 },
    { t: 'The server calls', s: `Redis can also remember who has the key, and tell these programs when it changes. Then the old post is gone at once.`, do: [[0, (x) => { x.programs.write(); x.slow = .02; }], [.3, (x) => { x.wave = { kind: 'call', t: 0, n: 0 }; x.ring('add'); }]], secs: 3, until: (x) => x.wave?.n === 100 && x.wave.t > 2.6, is: (x) => x.programs.old === 0 },
  ] },
];
export const story = provesFlow(CHAPTERS);

const WAYS = [['one', 'One key'], ['copies', 'Endings 0 to 9'], ['chosen', 'Chosen endings'], ['near', 'Programs remember it']], THOUSANDS = [50000, 100000, 150000, 200000, 250000, 300000], k1000 = (n) => `${count(n / 1000)}k/s`;

export default {
  id: 'hot-key-problem',
  rule: 'A key lives on one server. When everybody wants the same key, more servers do not help.',
  made: 'A simulation with the key formula of Redis. One dot stands for 1,000 requests',
  create({ ring, mini }) {
    const st = createFlow(CHAPTERS, { ring }); let mode = 'follow', v = null, off = new Set(), key = KEY;
    const set = () => ({ servers: v.servers, share: v.share / 100, total: v.total, way: v.way, key, off: off.size ? new Set(off) : null });
    const loud = (x) => { if (x.f.over && !x.was) x.ring('no'); else if (!x.f.over && x.was) x.ring('win'); x.was = x.f.over; };
    const TRY = { way: 'copies', servers: 10, share: .5 };

    const scene = {
      chapters: st.chapters, close: 'First find the hot key. Then remember it in the programs, copy it for readers, or split it for writers.', get x() { return st.x; }, get rest() { return st.rest; }, tick: st.tick,
      follow(c, i, instant) { mode = 'follow'; st.follow(c, i, instant); },
      facts() { const x = st.x; if (!x) return []; const { f, o } = x, n = o.servers - (o.off?.size || 0); return [['Busiest server', count(f.busiest)], ['An even share', count(f.load.reduce((a, b) => a + b, 0) / n)]]; },

      lead: 'Make a key famous, add servers, pick a cure. Press a server to turn it off.',
      knobs: [
        { kind: 'pick', id: 'way', name: 'The famous key', value: 'one', options: WAYS }, { kind: 'do', id: 'change', name: 'Change the post', what: 'How many writes does it take?', head: 'Do something' },
        { kind: 'dial', id: 'share', name: 'Hot key', value: 50, list: [0, 10, 25, 50, 75, 90], show: (n) => `${n}%` }, { kind: 'dial', id: 'servers', name: 'Servers', value: 10, list: [5, 10, 20, 50, 100] }, { kind: 'dial', id: 'total', name: 'Traffic', value: 100000, list: THOUSANDS, show: k1000 },
      ],
      own: { label: 'Name of the famous key', value: KEY, go: 'Hash it', run(t) { const s = t.trim(); if (!s) return 'Type a name first.'; if (s.length > 24) return 'Please take at most 24 characters.'; key = s; aim(st.x, { key }); st.x.wave = null; loud(st.x); return ''; } },
      free(q) { mode = 'free'; v = { ...q }; off = new Set(); key = KEY; st.open(world(set(), { limit: 1 })); st.x.was = st.x.f.over; },
      set(q, id) { v = { ...q }; if (id === 'servers' || id === '*') off.clear(); st.x.wave = null; aim(st.x, set()); loud(st.x); },
      press(id) {
        const x = st.x; if (id === 'change') { if (v.way === 'near') { x.slow = .28; x.programs.write(); x.began = 100; x.ring('hit'); } else write(x); return; }
        const i = +String(id).slice(1); if (off.has(i)) off.delete(i); else if (off.size < v.servers - 2) { off.add(i); x.ring('off'); } x.wave = null; aim(x, set()); loud(x);
      },
      tell() {
        const x = st.x, { f, o } = x, w = x.wave, hot = f.hot[f.at] > 0; if (v.way === 'near' && x.programs.old) return { text: `${x.programs.old} of 100 programs still give out the old post. The last one stops 1 second after the change.`, bad: 1 };
        if (w?.kind === 'write') return w.n < w.to.length ? { text: `${w.n} of ${w.to.length} ${w.to.length === 1 ? 'write is' : 'writes are'} done. Whoever reads another copy still gets the old post.`, bad: 1 } : { text: w.to.length === 1 ? 'One write, and everybody sees the new post.' : `The change took ${f.ends.reduce((s, e) => s + e.length, 0)} writes, one for each copy.` };
        if (f.over) return { text: `Server ${f.at + 1} gets ${count(f.busiest)} a second and can answer 30,000. ${off.size && hot ? 'The keys of a dead server go to the next one, the famous key as well.' : o.share ? `${count(f.fail)} fail.` : `So do ${count(f.over - 1)} others.`}`, bad: 1, acts: v.way === 'one' && v.share ? [['Remember it', (d) => d.put('way', 'near')], v.servers < 100 ? ['100 servers', (d) => d.put('servers', 100)] : ['Ten copies', (d) => d.put('way', 'copies')]] : v.way === 'copies' ? [['Choose the endings', (d) => d.put('way', 'chosen')]] : [] };
        if (v.way === 'copies') return { text: `Ten copies are on ${say(f.holders)} servers. The busiest one holds the endings ${list(f.ends[f.at])} and gets ${count(f.busiest)}.`, acts: [['Choose the endings', (d) => d.put('way', 'chosen')], ['Double the traffic', (d) => d.put('total', Math.min(300000, v.total * 2))]] };
        if (v.way === 'chosen') return { text: `${say(f.ends.reduce((s, e) => s + e.length, 0))[0].toUpperCase()}${say(f.ends.reduce((s, e) => s + e.length, 0)).slice(1)} copies with the endings ${list(f.ends.flat().sort((a, b) => a - b))}. The busiest server gets ${count(f.busiest)}.`, acts: [['Change the post', () => scene.press('change')]] };
        if (v.way === 'near') return { text: `Each of 100 programs asks once a second. That is ${count(f.sent)} a second for the famous key, not ${count(f.asked)}.`, acts: [['Change the post', () => scene.press('change')]] };
        return { text: `The busiest server gets ${count(f.busiest)} a second. It can answer 30,000, so all is well.`, acts: v.share < 90 ? [['Make the key more famous', (d) => d.put('share', 75)]] : [] };
      },
      meters() { const { f, o } = st.x; return [['Busiest server', count(f.busiest), f.over > 0], ['Fail each second', count(f.fail), f.fail > 0], ['Writes for a change', count(o.way === 'near' || o.way === 'one' ? 1 : f.ends.reduce((s, e) => s + e.length, 0))]]; },
      spots: () => (mode === 'free' && geo && v.servers <= 10 ? geo.nodes.slice(0, v.servers).map((n, i) => ({ id: `s${i}`, label: `Server ${i + 1}`, x: geo.xs - 3, y: n.y - 2, w: geo.nw + 6, h: Math.max(14, n.h + 4), off: off.has(i) })) : []),

      mission: {
        name: 'A tenth for each', say: 'Half of the traffic wants one key. There are ten servers, and ten copies with the endings 0 to 9.', tempt: 'Ten copies on ten servers, so each server gets a tenth of everything. Each can answer 30,000 a second, so all goes well up to 300,000.',
        goal: 'Find a traffic of at most 300,000 a second that is already too much for one server.', hint: 'Look where the endings 0, 4 and 8 go.',
        knobs: [{ kind: 'dial', id: 'total', name: 'Traffic', value: 100000, list: THOUSANDS, show: (n) => `${count(n)} a second` }, { kind: 'pick', id: 'key', name: 'The famous key', value: KEY, options: [[KEY, KEY], ['video:7', 'video:7'], ['shoe:42', 'shoe:42']] }],
        watch: (q) => `${count(q.total)} a second, and ${count(q.total / 2)} of them want ${q.key}. A tenth of everything is ${count(q.total / 10)}.`,
        check(q) { const f = at({ ...TRY, total: q.total, key: q.key }); return f.over ? { ok: 'broken', said: `Server ${f.at + 1} gets ${count(f.busiest)} a second, not ${count(q.total / 10)}. It has ${say(f.ends[f.at].length)} of the ten copies, and ${count(f.fail)} requests fail each second.` } : { ok: 'same', said: `The busiest server gets ${count(f.busiest)}, more than a tenth, but it can answer 30,000. Nothing fails yet.` }; },
        why: 'The endings 0 to 9 change only the last digit, and CRC16, the formula of Redis, turns them into four groups of numbers that lie close together. So one server gets three copies, for every key. Copies are a cure only when you look where each name lands, and choose the endings.',
        breaks: { total: 200000, key: KEY },
      },
      stand(q) { mode = 'quest'; st.open(world({ ...TRY, way: 'one', total: q.total, key: q.key }, { limit: 1 })); },
      trial(q, instant) { mode = 'quest'; const x = world({ ...TRY, way: 'one', total: q.total, key: q.key }, { limit: 1 }); st.play(x, { do: [[.5, (y) => { aim(y, { way: 'copies' }); y.ring('add'); }], [2.6, (y) => y.ring(y.f.over ? 'no' : 'yes')]], secs: 3.8 }, instant); },
      draw(p) { if (st.x) paint(p, st.x); },
    };

    /* ---------- the picture ---------- */
    let geo = null; const TINT = { rest: [84, 146, 212], hot: YELLOW };
    function paint(p, x) {
      const M = p.mini, S = p.slim, z = small(p), { v: s, o, f } = x, n = s.on.reduce((a, b) => a + b, 0), top = M ? 7 : S ? 9 : 16, H = p.h - top * 2, gap = clamp(H * .27 / Math.max(1, n - 1), .7, M ? 4.5 : S ? 9 : 14), load = s.rest.map((r, i) => r + s.hot[i]), T = Math.max(load.reduce((a, b) => a + b, 0), s.R + s.H), river = M ? 5 : S ? 9 : 16;
      const k = (H - gap * Math.max(0, n - 1)) / T, xw = M ? 44 : S ? 88 : 168, cw = M ? 4 : S ? 8.6 : 14.4, xf = xw + cw * 4 + (M ? 3 : 5), nw = M ? 9 : S ? 20 : 26, xs = p.w - (M ? 14 : S ? 90 : 182) - (M ? 0 : 4), nodes = []; let y = top + (H - (load.reduce((a, b) => a + b, 0) * k + gap * Math.max(0, n - 1))) / 2;
      for (let i = 0; i < MOST; i++) { const h = load[i] * k; nodes.push({ y, h }); y += h + gap * (s.on[i] > .999 ? 1 : s.on[i]); } geo = { nodes, xs, nw };
      const hs = (s.R + s.H) * k + river, ys = (p.h - hs) / 2, rTop = ys, hTop = ys + s.R * k + river, dx = xs - xf, side = (a, b, t) => a + (b - a) * (3 * t * t - 2 * t * t * t), X = (t) => xf + dx * (1.5 * t * (1 - t) + t * t * t);
      const seg = []; let ra = rTop, ha = hTop; for (let i = 0; i < MOST; i++) { const r = s.rest[i] * k, h = s.hot[i] * k, full = s.H * k; seg.push({ r: [ra, r, nodes[i].y, r], h: [lerp(ha, hTop, s.fan), lerp(h, full, s.fan), nodes[i].y + r, h] }); ra += r; ha += h; }
      const lim = o.limit * k, tint = (c, a) => css(c, a);
      p.raw((g) => {
        const band = ([a, h0, b, h1], c, al) => { if (h1 < .02 && h0 < .02) return; const m = xf + dx / 2, thin = c === TINT.hot && s.near > .5 ? 1.8 : .5, u = Math.max(h0, thin), w = Math.max(h1, thin); if (thin > 1) al = .9; const q = g.createLinearGradient(xf, 0, xs, 0); q.addColorStop(0, tint(c, al * .62)); q.addColorStop(1, tint(c, al)); g.fillStyle = q; g.beginPath(); g.moveTo(xf, a); g.bezierCurveTo(m, a, m, b, xs, b); g.lineTo(xs, b + w); g.bezierCurveTo(m, b + w, m, a + u, xf, a + u); g.closePath(); g.fill(); if (w > (M ? 2 : 4)) { g.strokeStyle = tint(blend(c, [255, 255, 255], .25), al * .8); g.lineWidth = M ? .6 : 1; g.stroke(); } };
        /* the two rivers, from the left to the programs */
        for (const [c, a, h] of [[TINT.rest, rTop, s.R * k], [TINT.hot, hTop, s.H * k]]) { if (h < .3) continue; const q = g.createLinearGradient(0, 0, xf, 0); q.addColorStop(0, tint(c, .1)); q.addColorStop(1, tint(c, .3)); g.fillStyle = q; g.fillRect(0, a, xf, h); }
        for (let i = 0; i < MOST; i++) if (load[i] * k > .02 || s.on[i] > .02) band(seg[i].r, TINT.rest, .4); for (let i = 0; i < MOST; i++) if (s.hot[i] * k > .02) band(seg[i].h, TINT.hot, .5);
        /* what is over the limit of a server turns red just before it */
        for (let i = 0; i < MOST; i++) { const too = load[i] - o.limit; if (too * k < .4) continue; const b = nodes[i].y + lim, q = g.createLinearGradient(xs - dx * .3, 0, xs, 0); q.addColorStop(0, tint(CORAL, 0)); q.addColorStop(1, tint(CORAL, .75)); g.fillStyle = q; g.save(); g.beginPath(); const [a, h0, bb, h1] = seg[i].h, m = xf + dx / 2; g.moveTo(xf, a); g.bezierCurveTo(m, a, m, bb, xs, bb); g.lineTo(xs, bb + h1); g.bezierCurveTo(m, bb + h1, m, a + h0, xf, a + h0); g.clip(); g.fillRect(xs - dx * .3, b, dx * .3, too * k + 1); g.restore(); }
        /* the requests */
        const R = M ? 1.3 : S ? 1.7 : 2.3, runs = [[[], blend(BLUE, [255, 255, 255], .35)], [[], blend(YELLOW, [255, 255, 255], .3)], [[], CORAL]];
        for (const q of x.dots) { const e = q.hot ? seg[q.i].h : seg[q.i].r; let a, b, l = M ? 3 : S ? 4.5 : 7; if (q.u < 1) { a = lerp(-8, xf, q.u); b = q.hot ? hTop + s.H * k * q.v : rTop + s.R * k * q.v; runs[+q.hot][0].push([a, b, l, 0]); } else if (q.near) continue; else if (q.u < 2) { const t = q.u - 1, i = q.no ? .35 + .65 * q.v : q.v, y0 = side(e[0] + e[1] * i, e[2] + e[3] * i, t), t2 = Math.min(1, t + .02), y1 = side(e[0] + e[1] * i, e[2] + e[3] * i, t2), d = Math.hypot(X(t2) - X(t), y1 - y0) || 1; runs[q.no && t > .86 ? 2 : +q.hot][0].push([X(t), y0, (X(t2) - X(t)) / d * l, (y1 - y0) / d * l]); } else { const t = (q.u - 2) * RUN, y0 = e[2] + e[3] * (.35 + .65 * q.v); runs[2][0].push([xs - 8 - t * (M ? 30 : 95) * (.5 + q.v), y0 + t * t * (M ? 26 : 90) - t * 24, -l * .8, l * .4]); } }
        g.lineCap = 'round'; g.lineWidth = R * 1.6; for (const [l, c] of runs) { if (!l.length) continue; g.strokeStyle = css(c, .95); g.beginPath(); for (const [a, b, u, w] of l) { g.moveTo(a - u, b - w); g.lineTo(a, b); } g.stroke(); }
        /* a hundred programs. One that remembers the post is lit */
        const rows = 25, wall = top + (M ? 0 : z + 7), ph = (p.h - top - wall) / rows, call = x.wave?.kind === 'call' ? x.wave : null; for (let i = 0; i < 100; i++) { const q = x.programs.list[i], a = xw + (i % 4) * cw, b = wall + Math.floor(i / 4) * ph, old = q.v !== null && q.v !== x.programs.version, c = s.near > .4 ? (q.v === null ? GREY : old ? CORAL : YELLOW) : [96, 116, 136], fresh = s.near > .4 ? Math.exp(-(x.programs.t - q.at) / (x.slow || 1) * 3) : 0; g.fillStyle = 'rgba(8,14,21,.85)'; g.fillRect(a - 1, b, cw - (M ? .8 : 1.4), ph - (M ? .8 : 1.4)); g.fillStyle = css(blend(c, [255, 255, 255], fresh * .6), s.near > .4 ? (q.v === null ? .3 : .55 + .45 * fresh) : .5); g.fillRect(a, b + 1, cw - (M ? 1.6 : 3.4), ph - (M ? 1.6 : 3.4)); }
        if (call && call.t < 2) { const n9 = nodes[f.at], a0 = [xs, n9.y + n9.h * .5]; for (let i = 0; i < 100; i += M ? 8 : 3) { const t = clamp((call.t - i / 100 * 1.1) / .7); if (t <= 0 || t >= 1) continue; const b0 = [xw + (i % 4) * cw + cw / 2, wall + Math.floor(i / 4) * ph + ph / 2], e = ease(t), u = side(a0[1], b0[1], e); g.fillStyle = css(TEAL); g.beginPath(); g.arc(lerp(a0[0], b0[0], e), u, M ? 1.6 : 3, 0, 7); g.fill(); } }
      });
      /* the servers */
      p.raw((g) => {
        for (let i = 0; i < MOST; i++) { if (s.on[i] < .02) continue; const { y: a, h } = nodes[i], dead = o.off?.has(i), hh = Math.max(h, dead ? 6 : .9), okH = Math.min(hh, lim), r = Math.min(M ? 2 : 5, hh / 2); g.globalAlpha = s.on[i]; g.fillStyle = css(dead ? [40, 30, 34] : [52, 78, 104]); g.beginPath(); g.roundRect(xs, a, nw, hh, r); g.fill(); if (s.hot[i] * k > .3) { g.save(); g.beginPath(); g.roundRect(xs, a, nw, hh, r); g.clip(); g.fillStyle = css([158, 122, 26]); g.fillRect(xs, a + s.rest[i] * k, nw, s.hot[i] * k); if (hh > okH + .3) { g.fillStyle = css([176, 66, 50]); g.fillRect(xs, a + okH, nw, hh - okH); g.strokeStyle = css([255, 150, 130], .5); g.lineWidth = M ? 1 : 1.6; for (let q = -hh; q < nw + hh; q += M ? 4 : 8) { g.beginPath(); g.moveTo(xs + q, a + hh); g.lineTo(xs + q + (hh - okH), a + okH); g.stroke(); } } g.restore(); }
          if (hh > 3) { g.strokeStyle = css(dead ? CORAL : load[i] > o.limit + 1 ? CORAL : [150, 180, 208], .9); g.lineWidth = M ? .8 : 1.3; g.beginPath(); g.roundRect(xs, a, nw, hh, r); g.stroke(); } g.globalAlpha = 1; }
      });
      if (M) return;
      p.word('pw', xw + cw * 2, top + z * .8, '100 programs', { size: z, align: 'center', color: s.near > .4 ? YELLOW : SUB, weight: 600 });
      /* the words on the left: what the rivers are */
      const left = S ? 8 : 16, tell = (id, a, h, num, t1, c, up) => {
        if (h < 1) return; const big = S ? 18 : 25, two = h > big + z * 1.9, W = Math.min(xw - left - 4, Math.max(p.text(count(num), big, 750), p.text(t1, z, 600))), over = a - z * 1.9 >= big, under = a + h + big + z * 1.6 <= p.h, high = up ? over : !under, yy = two ? a + h / 2 + 2 : high ? a - z * 1.9 : a + h + big; if (two || (up ? !over : !under)) p.raw((g) => { const q = g.createLinearGradient(left - 8, 0, left + W + 14, 0); q.addColorStop(0, 'rgba(9,15,22,.78)'); q.addColorStop(.8, 'rgba(9,15,22,.7)'); q.addColorStop(1, 'rgba(9,15,22,0)'); g.fillStyle = q; g.beginPath(); g.roundRect(left - 8, yy - big, W + 22, big + z * 1.75, 6); g.fill(); });
        p.num(id, left, yy, num, { size: big, color: PAPER, stiff: 260 }); p.word(id + 't', left, yy + z * 1.3, t1, { size: z, color: c, weight: 600, max: xw - left - 6 });
      };
      tell('nr', rTop, s.R * k, o.total * (1 - o.share), S ? 'other keys' : 'for all other keys', [176, 208, 240], 1); if (o.share) tell('nh', hTop, s.H * k, o.total * o.share, x.count ? (S ? 'likes' : `likes for ${o.key}`) : S ? o.key : `for ${o.key}`, [255, 220, 130], 0);
      /* the words on the right: how much each server gets */
      const tx = xs + nw + (S ? 6 : 10), N = o.servers, small1 = N <= 10, hotI = f.at, over = f.over === 1 && x.limit, sum = x.sum ? likes : null, pitch = (i) => nodes[i].h + gap, rows = small1 && f.load.every((l, i) => i >= N || pitch(i) >= 12.5);
      for (let i = 0; i < Math.min(N, 20); i++) {
        const m = nodes[i].y + nodes[i].h / 2, dead = o.off?.has(i); if (small1 && nodes[i].h > (S ? 11 : 13)) p.word('i' + i, xs + nw / 2, (over && i === hotI ? nodes[i].y + 16 : m + z * .36), String(i + 1), { size: S ? 14 : 14.5, weight: 750, align: 'center', color: PAPER, stiff: 900 });
        if (!rows || (over && i === hotI)) continue; const wv = x.wave?.kind === 'write' && f.hot[i] > 0 ? (x.wave.done.has(i) ? 'new' : 'old') : '', t = dead ? 'off' : count(sum ? sum[i] : f.load[i]);
        p.word('l' + i, tx, m + z * .36, t, { size: z, weight: 650, color: dead ? CORAL : f.load[i] > o.limit ? [255, 160, 142] : PAPER, stiff: 900 }); const wx = tx + (S ? 51 : 58); if (wv && !S) p.word('w' + i, wx, m + z * .36, wv, { size: z, weight: 700, color: wv === 'new' ? TEAL : CORAL, stiff: 900 }); else if (wv) { p.raw((g) => { g.fillStyle = css(wv === 'new' ? TEAL : CORAL); g.beginPath(); g.arc(p.w - 6, m, 4, 0, 7); g.fill(); }); } else if (!S && f.ends[i].length && !sum && o.way !== 'every') p.word('e' + i, wx, m + z * .36, f.ends[i].map((e) => `:${e}`).join(' '), { size: z, font: 'mono', color: YELLOW, max: p.w - wx - 6, stiff: 900 });
      }
      if (over) {
        const a = nodes[hotI].y, h = nodes[hotI].h, cut = a + lim, big = S ? 19 : 27, up = clamp(a + big * .9, top + big * .8, p.h - 60); p.num('big', tx, h > (S ? 60 : 84) ? up : a + h / 2 - 4, f.busiest, { size: big, color: [255, 160, 142], stiff: 260, max: p.w - tx - 4 });
        if (h > (S ? 60 : 84)) { if (lim > (S ? 40 : 56)) { p.word('fit', tx, cut - (S ? 5 : 8), S ? '30,000 fit' : 'room for 30,000', { size: z, color: PAPER, max: p.w - tx - 4 }); } p.word('bad', tx, Math.max(cut + z * 1.25, up + z * 1.35), `${count(f.fail)} fail`, { size: z, weight: 700, color: CORAL, max: p.w - tx - 4 }); p.raw((g) => { g.strokeStyle = css(PAPER, .85); g.lineWidth = 1.6; g.setLineDash([5, 4]); g.beginPath(); g.moveTo(xs - 6, cut); g.lineTo(p.w - 6, cut); g.stroke(); g.setLineDash([]); }); }
      }
      if (!rows) { const above = hotI > N / 2, m = above ? (nodes[0].y + nodes[hotI].y) / 2 : (nodes[hotI].y + nodes[hotI].h + nodes[N - 1].y) / 2, rest = f.load.filter((l, i) => i !== hotI && !o.off?.has(i)), other = Math.min(...rest), all = rest.every((l) => Math.abs(l - other) < 1), who = all ? (S ? 'the others' : 'each of the others') : S ? 'the rest' : x.count ? 'each without a part' : 'each without a copy'; if (!over) p.word('big1', tx, nodes[hotI].y + nodes[hotI].h / 2 + z * .36, count(f.busiest), { size: z, weight: 700, color: f.over ? CORAL : PAPER }); if (Math.abs(m - nodes[hotI].y) > 40) { p.word('oth', tx, m, count(other), { size: S ? 17 : 21, weight: 750, color: PAPER }); p.word('ot2', tx, m + z * 1.35, who, { size: z, max: p.w - tx - 4 }); } }
      if (sum) { const w = S ? 126 : 214, h = S ? 48 : 62, cx = xf + (dx - w) / 2, cy = p.h / 2 - h / 2; p.plate('sm', cx, cy, w, h, { see: .93, warm: 1 }); p.word('sm1', cx + (S ? 9 : 14), cy + z + (S ? 4 : 8), S ? 'Ten parts' : 'Ten parts added up', { size: z }); p.num('sm2', cx + (S ? 9 : 14), cy + h - (S ? 8 : 11), sum.reduce((a, b) => a + b), { size: S ? 20 : 26, color: YELLOW, from: { n: 0 } }); }
      if (s.near > .5) { const old = x.programs.old, w = S ? 0 : 0; p.word('p1', xf + (S ? 5 : 12), hTop + s.H * k / 2 - 2, `${count(f.sent)}/s`, { size: S ? 17 : 24, weight: 750, color: YELLOW }); p.word('p2', xf + (S ? 5 : 12), hTop + s.H * k / 2 + z * 1.2, 'still ask', { size: z }); if (x.began || old) p.word('p3', xf + (S ? 5 : 12), hTop + s.H * k / 2 + z * 2.7, S ? `${old} old` : `${old} of 100 have the old post`, { size: z, weight: 650, color: old ? CORAL : TEAL }); }
    }
    if (mini) { const x = world({}, { limit: 1 }); let k = 0; st.open(x); const base = x.live; x.live = (y, dt) => { base(y, dt); if (y.t > (y.turn || 2.6)) { y.turn = y.t + 3.2; k = (k + 1) % 4; aim(y, [{ way: 'one', servers: 10 }, { way: 'one', servers: 20 }, { way: 'copies', servers: 10 }, { way: 'chosen', servers: 10 }][k]); } }; for (let i = 0; i < 100; i++) st.tick(1 / 60); }
    return scene;
  },
};
