/* Synchronous and asynchronous replication: cities at night, and in each one a database that grows by one disk for every write it has.
   The distance in the picture is the distance in milliseconds. What happens is decided by run/sims/copies.js. */
import { createStory, proves, parcel, unit, legend, small } from '../kit.js';
import { clamp, ease, css, blend, arc, dice, INK, PAPER, SUB, YELLOW, BLUE, TEAL, CORAL } from '../pen.js';
import { Copies, waitOf } from '../sims/copies.js';

const msOf = (v) => (v < 10 && v % 1 ? v.toFixed(1) : Math.round(v).toLocaleString('en-US')), WORDS = ['none', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'], say = (n) => WORDS[n] || String(n), big = (t) => t[0].toUpperCase() + t.slice(1);
const near = (a, b) => Math.abs(a - b) < .01, plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

/* ---------- time: slow while something short is on its way, faster while everybody waits ---------- */
const short = (s) => Math.min(...s.air.filter((m) => m.kind !== 'timer').map((m) => m.ms)), pace = (x) => (x.steady || clamp(short(x.sim) / .5, 1, 36) * (x.hurry || 1));
function live(x, dt) {
  const s = x.sim; let ms = pace(x) * dt; while (x.todo?.length && x.todo[0][0] <= s.t + (x.steady ? pace(x) * dt : ms)) { const [at, f] = x.todo.shift(); s.run(Math.max(0, at - s.t)); f(x); ms = 0; } s.run(ms);
  for (; x.heard < s.events.length; x.heard++) { const e = s.events[x.heard]; if (['write', 'copy', 'saved'].includes(e.kind)) { if (x.now - (x.rang ?? -1) < .13) continue; x.rang = x.now; } if (e.kind === 'write') x.ring('step', .25); if (e.kind === 'copy') x.ring('step', .5 + .15 * e.i, 'soft'); if (e.kind === 'saved') x.ring('step', .9, 'bright'); if (e.kind === 'crash' || e.kind === 'stop') x.ring('no'); if (e.kind === 'lead' || e.kind === 'start') x.ring('add'); if (e.kind === 'alone') x.ring('off'); }
}
const fresh = (o, more = {}) => ({ sim: new Copies(o), heard: 0, todo: [], ...more });
/* writes that come in quickly, one every 12 ms */
const quick = (x, n, gap = 12) => { const t = x.sim.t; for (let k = 0; k < n; k++) x.todo.push([t + k * gap, (x) => x.sim.write()]); };
const repair = (x) => { const s = x.sim; s.up = true; s.leader = -1; s.darkAt = null; s.copies.forEach((c) => { if (!c.up) c.up = true; c.has = c.sure = s.log.length; c.busy = false; }); s.log.forEach((e) => { e.ok ??= s.t; e.told ??= s.t; }); s.air = []; };
const told = (n) => (x) => x.sim.told.length >= n && !x.todo.length, took = (x) => x.sim.told.at(-1)?.wait;

/* ---------- the story ---------- */
const ONE = { away: [45] }, TWO = { away: [1, 45], home: [0], need: 1 }, APART = { away: [5, 45], need: 1 };
const together = (n) => { const s = new Copies({ ...ONE, need: 1 }); for (let k = 0; k < n; k++) s.write(); s.run(2000); return Math.max(...s.told.map((m) => m.wait)); }, inLine = (n, o) => { const s = new Copies(o); for (let k = 0; k < n; k++) { s.write(); while (s.told.length <= k) s.run(.5); } return s.t; };
/* the simulation at the end of a step: sentences and answers read from it */
const ends = new Map(), after = (c, i) => { const k = c * 10 + i; if (!ends.has(k)) { const y = createStory(CHAPTERS); y.follow(c, i, true); ends.set(k, y.x.sim); } return ends.get(k); }, last = (c, i) => msOf(after(c, i).told.at(-1).wait);
const CHAPTERS = [
  { name: 'Answer first', hook: 'A client hears saved. On how many machines is its write by then?', start: () => fresh(ONE), live, steps: [
    { t: 'Saved, after 1 ms', s: 'The leader puts the write on its own disk and answers at once. The client has waited 1 ms.', do: [[.25, (x) => x.sim.write()]], until: told(1), is: (x) => near(took(x), 1) && x.sim.copies[0].has === 0 },
    { t: 'The copy comes later', s: 'The copy is 45 ms away and gets it later. Nobody waits for that. This is **asynchronous** replication.', until: (x) => x.sim.copies[0].sure === 1, is: (x) => x.sim.copies[0].has === 1 && near(x.sim.events.find((e) => e.kind === 'copy').t - x.sim.log[0].at, 45) },
    { t: 'Four quick writes', s: 'Four more come in quickly, and every client hears **saved** after 1 ms. The second one is on its way to the copy.', do: [[.2, (x) => { x.hurry = 2.4; quick(x, 4); }]], until: told(5), is: (x) => x.sim.told.every((m) => near(m.wait, 1)) && x.sim.copies[0].has === 1 && x.sim.air.some((m) => m.kind === 'batch' && m.hi === 2) },
    { t: 'Lights out', key: 1, bad: 1, s: () => `${big(say(after(0, 3).copies[0].has))}. What was on its way still arrives. The other ${say(after(0, 3).lost().length)} are gone, and their clients were told **saved**.`, do: [[.4, (x) => { x.hurry = 1; x.sim.dark(); }], [2, (x) => x.sim.promote()]], secs: 3, is: (x) => x.sim.lost().join() === '3,4,5' && x.sim.told.length === 5,
      ask: { q: 'The city goes dark, and the copy takes over. The client heard **saved** five times. How many of the writes does the copy have?', options: [{ t: 'One', no: 'the second was already on its way' }, { t: 'Two' }, { t: 'All five', no: 'three had not left the city yet' }], right: () => [1, 2, 5].indexOf(after(0, 3).copies[0].has) } },
  ] },
  { name: 'Answer last', hook: 'What if the leader waits for the copy before it says saved?', start: () => fresh({ ...ONE, need: 1 }), live, steps: [
    { t: 'There and back', key: 1, s: () => `${last(1, 0)} ms: 45 there, 45 back, and 1 for the client itself. This is **synchronous** replication.`, do: [[.25, (x) => x.sim.write()]], until: told(1), is: (x) => near(took(x), 91),
      ask: { q: 'Now the leader waits until the copy has the write. The copy is **45 ms** away. How long does the client wait?', options: [{ t: '1 ms', no: 'the leader may not answer alone any more' }, { t: '46 ms', no: 'the answer has to come back too' }, { t: '91 ms' }], right: () => [1, 46, 91].indexOf(waitOf({ ...ONE, need: 1 })) } },
    { t: 'Six at once', key: 1, s: () => `${last(1, 1)} ms. All six travel together. Only somebody who sends one write after the other pays six times.`, do: [[.25, (x) => { for (let k = 0; k < 6; k++) x.sim.write(); }]], until: told(7), is: (x) => x.sim.told.slice(1).every((m) => near(m.wait, 91)) && near(inLine(6, { ...ONE, need: 1 }), 546),
      ask: { q: 'Six clients write at the same moment. How long until **all six** have heard saved?', options: [{ t: '91 ms' }, { t: '546 ms', no: 'that would be one after the other' }], right: () => [91, 546].indexOf(together(6)) } },
    { t: 'Lights out again', key: 1, s: 'Nothing confirmed is lost. Write 8 arrived as well, but its client never heard a word, and does not know.', do: [[.25, (x) => { x.sim.write(); const t = x.sim.t; x.todo.push([t + 26, (x) => x.sim.dark()]); }], [3.2, (x) => x.sim.promote()]], secs: 3.8, is: (x) => !x.sim.lost().length && x.sim.copies[0].has === 8 && x.sim.told.length === 7 && !x.sim.up },
    { t: 'The copy goes dark', key: 1, bad: 1, s: 'It waits, and so does everybody else. The leader may not answer alone, so a dead **copy** stops the shop.', do: [[.05, repair], [1.1, (x) => x.sim.stop(0)], [1.9, (x) => { x.hurry = 1; x.sim.write(); }], [2.5, (x) => { x.hurry = 5; }]], secs: 5, is: (x) => x.sim.up && x.sim.waiting() === 1 && x.sim.t - x.sim.log.at(-1).sentAt > 300,
      ask: { q: 'The lights are back. Now the **copy** fails, and the leader is fine. What happens to the next write?', options: [{ t: 'The leader saves it alone', no: 'then saved would mean nothing' }, { t: 'It waits' }], right: () => { const s = new Copies({ ...ONE, need: 1 }); s.stop(0); s.write(); s.run(60000); return +!s.told.length; } } },
  ] },
  { name: 'One of two', hook: 'Two copies, and one answer is enough. Fast and safe at once?', start: () => fresh(TWO), live, steps: [
    { t: 'The first one counts', s: () => `A second copy, 1 ms away in the same city. It answers first, so the client waits ${last(2, 0)} ms.`, do: [[.25, (x) => x.sim.write()]], until: told(1), is: (x) => near(took(x), 3) && x.sim.copies[0].has === 1 && x.sim.copies[1].has === 0 },
    { t: 'A dead copy', s: 'The far copy goes dark, and nobody has to wait for it. This is called **semi-synchronous**.', do: [[.3, (x) => { x.sim.stop(1); }], [1.2, (x) => { x.hurry = 1.6; quick(x, 2); }]], until: told(3), is: (x) => x.sim.told.every((m) => near(m.wait, 3)) && !x.sim.copies[1].up },
    { t: 'A dead leader', s: 'The leader’s machine dies. The near copy has everything that was confirmed, and it takes over.', do: [[.5, (x) => x.sim.crash()], [1.7, (x) => x.sim.promote()]], secs: 2.6, is: (x) => !x.sim.lost().length && x.sim.leader === 0 && x.sim.copies[0].has === 3 },
    { t: 'The whole city', key: 1, bad: 1, s: () => `No. The leader and its near copy stood in one city. The far copy has ${say(after(2, 3).copies[1].has - 3)} of the four.`, do: [[.05, repair], [1, (x) => { x.hurry = 1.8; quick(x, 4); x.todo.push([x.sim.t + 40, (x) => { x.hurry = 1; x.sim.dark(); }]); }], [7, (x) => x.sim.promote()]], secs: 7.8, is: (x) => x.sim.told.length === 7 && x.sim.lost().length === 3 && x.sim.leader === 1,
      ask: { q: 'All is repaired. Four more writes get **saved**, each on two machines. Then the whole city goes dark. Are the four safe?', options: [{ t: 'Yes, each is on two machines', no: 'both machines stood in the same city' }, { t: 'No' }], right: () => +(after(2, 3).lost().length > 0) } },
  ] },
  { name: 'Far enough, near enough', hook: 'A copy must survive what kills the leader. And every write waits for it.', start: () => fresh(APART), live, steps: [
    { t: 'A city of its own', s: () => `The near copy moves to the next city, 5 ms away. Now each write waits ${last(3, 0)} ms.`, do: [[.9, (x) => x.sim.write()]], until: told(1), is: (x) => near(took(x), 11) },
    { t: 'The same blackout', key: 1, s: 'Four quick writes and the same blackout. This time nothing confirmed is lost.', do: [[.2, (x) => { x.hurry = 1.8; quick(x, 4); x.todo.push([x.sim.t + 58, (x) => { x.hurry = 1; x.sim.dark(); }]); }], [5.4, (x) => x.sim.promote()]], secs: 6.2, is: (x) => !x.sim.lost().length && x.sim.told.length === 5 && x.sim.leader === 0 },
    { t: 'The price', s: 'One script, 100 writes, each after the last answer: 1.1 seconds instead of 0.1. That is what the 5 ms cost.', do: [[.05, repair], [.8, (x) => { const from = x.sim.told.length; x.hurry = 1; x.steady = 210; x.line = { from, left: 100, t: x.sim.t }; }]], live: (x, dt) => { const l = x.line, s = x.sim; if (l && l.left && s.told.length + l.left === l.from + 100 && !s.air.some((m) => m.kind === 'write')) { s.write(); l.left--; } live(x, dt); if (l && !l.end && s.told.length === l.from + 100) l.end = l.t + s.told.slice(l.from).reduce((a, m) => a + m.wait, 0); }, until: (x) => x.line && x.sim.told.length === x.line.from + 100, is: (x) => x.sim.told.length === 105 && x.sim.told.slice(5).every((m) => near(m.wait, 11)) && near(inLine(100, APART), 1100) && near(inLine(100, ONE), 100) },
  ] },
];
export const story = proves(CHAPTERS);

/* ---------- one disk of a database, and the socket it grows out of ---------- */
const FLAT = .34, NIGHT = [40, 48, 57];
function disk(g, x, y, rx, h, { tint = null, k = .62, off = 0, ghost = 0, edge = null, t = '', size = 15 } = {}) {
  const ry = rx * FLAT, tone = (c) => { const q = tint ? blend(c, tint, k) : c; return css(off ? blend(q, NIGHT, .82 * off) : q); };
  g.beginPath(); g.moveTo(x - rx, y); g.lineTo(x - rx, y + h); g.ellipse(x, y + h, rx, ry, 0, Math.PI, 0, true); g.lineTo(x + rx, y); g.ellipse(x, y, rx, ry, 0, 0, Math.PI); g.closePath();
  if (ghost) { g.setLineDash([4, 4]); g.lineWidth = 1.5; g.strokeStyle = css(CORAL, .95); g.fillStyle = css(CORAL, .1); g.fill(); g.stroke(); g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.stroke(); g.setLineDash([]); }
  else {
    const q = g.createLinearGradient(x - rx, 0, x + rx, 0); q.addColorStop(0, tone([22, 34, 46])); q.addColorStop(.42, tone([44, 65, 88])); q.addColorStop(1, tone([18, 28, 39])); g.fillStyle = q; g.fill(); g.lineWidth = edge ? 1.8 : 1; g.strokeStyle = edge ? css(edge) : `rgba(150,176,204,${off ? .16 : .38})`; g.stroke();
    g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fillStyle = tone([62, 88, 116]); g.fill(); g.stroke();
  }
  if (t === '') return; g.font = `700 ${size}px Archivo, system-ui, sans-serif`; g.textAlign = 'center'; g.lineWidth = size * .22; g.strokeStyle = 'rgba(6,11,17,.8)'; const by = y + ry + h / 2 + size * .3; g.strokeText(t, x, by); g.fillStyle = css(ghost ? blend(CORAL, [255, 255, 255], .35) : off ? [176, 186, 196] : PAPER); g.fillText(t, x, by);
}
/* houses with lit windows, always the same ones for a city. lit: 0..1 */
const HOUSES = new Map(); const houses = (seed) => { if (!HOUSES.has(seed)) { const r = dice(seed); HOUSES.set(seed, Array.from({ length: 13 }, (_, i) => ({ u: (i + .5 + (r() - .5) * .5) / 13, h: .35 + .65 * r() * (1 - Math.abs(i - 6) / 11), w: .7 + .5 * r(), win: Array.from({ length: 40 }, () => [r(), r()]) }))); } return HOUSES.get(seed); };
function city(g, seed, x, y, rx, tall, lit, t) {
  const ry = rx * .3, q = g.createRadialGradient(x, y, 4, x, y, rx); q.addColorStop(0, `rgba(150,180,214,${.05 + .2 * lit})`); q.addColorStop(1, 'rgba(150,180,214,0)'); g.save(); g.translate(0, y); g.scale(1, ry / rx * 1.5); g.translate(0, -y); g.fillStyle = q; g.beginPath(); g.arc(x, y, rx, 0, 7); g.fill(); g.restore();
  for (const b of houses(seed)) {
    const w = rx * 2 / 13 * b.w, bx = x - rx * .94 + b.u * rx * 1.88 - w / 2, edge = Math.abs(b.u - .5) * 2, by = y - ry * .35 * (1 - edge * edge), h = tall * b.h; g.fillStyle = css(blend([13, 21, 30], [24, 38, 53], .35 + .65 * lit)); g.fillRect(bx, by - h, w, h + 3); g.strokeStyle = `rgba(150,176,204,${.07 + .13 * lit})`; g.lineWidth = 1; g.strokeRect(bx, by - h, w, h + 3);
    const cols = Math.max(1, Math.floor((w - 3) / 5.5)), lines = Math.floor((h - 5) / 7); for (let r = 0; r < lines; r++) for (let c = 0; c < cols; c++) { const [a, z] = b.win[(r * cols + c) % 40]; if (a < .42) continue; const on = lit > z * .9 ? .32 + .4 * z + .1 * Math.sin(t * (.6 + z) + a * 30) : .03; g.fillStyle = `rgba(236,238,239,${on})`; g.fillRect(bx + 3 + c * 5.5, by - h + 5 + r * 7, 2.6, 3.2); }
  }
}

/* ---------- the scene ---------- */
const place = (ms) => (ms <= 2 ? 'the same city' : ms <= 15 ? 'the next city' : ms <= 30 ? 'the same continent' : 'another continent');
export default {
  id: 'sync-async-replication', rule: 'A write is as safe as the machines that have it when the client hears saved.', made: 'In slow motion. Only distance costs time here, and one batch at a time is on its way',
  create({ ring, mini }) {
    const st = createStory(CHAPTERS, { ring }), roll = dice(7); let v = {}, spot = [];

    /* Break it: writes come in for ever */
    const stream = (x, dt) => { const s = x.sim; if (s.up) { x.due -= x.steady * dt; while (x.due <= 0) { s.write(); x.due += 1000 / x.rate * (.6 + .8 * roll()); } } else { x.gone += dt; if (x.gone > 1.6 && s.leader < 0) s.promote(); } live(x, dt); };
    const begin = () => st.open(fresh({ away: [v.near, v.far], home: v.near <= 2 ? [0] : [], need: v.need }, { steady: 34, rate: v.rate, due: 0, gone: 0, free: 1 }), stream);
    /* a mission: a copy that is away for a while, and a leader that does not wait for ever */
    const TRY = { away: [45], need: 1, patience: 500 }, plan = (q) => [[300, (x) => x.sim.stop(0)], [300 + q.away, (x) => x.sim.start(0)], [q.dies, (x) => x.sim.crash()]].sort((a, b) => a[0] - b[0]);
    const test = (q, look) => fresh(TRY, { todo: [...Array.from({ length: Math.ceil(q.dies / 100) }, (_, k) => [k * 100, (x) => x.sim.write()]), ...plan(q)].sort((a, b) => a[0] - b[0]), steady: 330, trial: q, end: 0, ...look });
    const judge = (x, dt) => { live(x, dt); if (!x.sim.up && !x.todo.length && x.sim.copies[0].up && !x.sim.air.some((m) => m.kind !== 'timer')) { x.end += dt; if (x.end > .5) x.sim.promote(); } };
    const outcome = (q) => { const x = test(q); x.ring = () => {}; for (let k = 0; k < 4000 && x.sim.leader < 0; k++) judge(x, 1 / 60); return x.sim; };
    if (mini) { let n = 0; const loop = (x, dt) => { stream(x, dt); if (x.gone > 4.2) { n++; st.open(start(), loop); } else if (x.sim.up && x.t > 4.5) x.sim.dark(); }, start = () => fresh({ away: [45], need: n % 2 }, { steady: 34, rate: 46, due: 0, gone: 0, free: 1 }); st.open(start(), loop); }

    const waits = (x) => { const s = x.sim, l = s.log.filter((e) => e.told === null), first = s.up || !s.told.length ? l[0]?.sentAt ?? s.air.find((m) => m.kind === 'write')?.at : undefined; return first !== undefined && s.up ? s.t - first : null; };
    const scene = {
      chapters: st.chapters, follow: st.follow, tick: st.tick, get rest() { return st.rest; }, close: 'Who has to answer decides two things: how long everybody waits, and what may burn down.',
      facts() { const x = st.x, s = x.sim, lost = s.lost().length, w = x.free ? s.mean() : s.told.at(-1)?.wait ?? 0, now = waits(x); return [['A client waits', `${msOf(!x.free && now !== null && now > w ? now : w)} ms`], s.leader >= 0 ? ['Confirmed and lost', lost] : ['Confirmed', s.told.length]]; },

      lead: 'Writes come in all the time. Decide who has to answer, then switch off a city.',
      knobs: [
        { kind: 'dial', id: 'need', name: 'Wait for', value: 0, list: [0, 1, 2], show: (n) => ['no copy', 'one copy', 'both copies'][n] },
        { kind: 'dial', id: 'far', name: 'Far copy', value: 45, list: [10, 20, 30, 45, 60, 75], show: (n) => `${n} ms` },
        { kind: 'dial', id: 'rate', name: 'Writes a second', value: 50, list: [10, 25, 50, 75, 100] },
        { kind: 'pick', id: 'near', name: 'The near copy stands in', value: 1, options: [[1, 'the same city'], [5, 'the next city']] },
        { kind: 'do', id: 'dark', head: 'Switch something off', name: 'The city goes dark', what: 'the leader, and all that stands next to it' }, { kind: 'do', id: 'stop0', name: 'The near copy fails', what: 'only this machine' }, { kind: 'do', id: 'stop1', name: 'The far copy fails', what: 'only this machine' }, { kind: 'do', id: 'again', name: 'Repair everything', what: 'and start again' },
      ],
      free(x) { v = { ...x }; begin(); }, set(x, id) { const s = st.x?.sim; v = { ...x }; if (id === '*' || !s?.up || !st.x.free) { begin(); return; } s.need = v.need; st.x.rate = v.rate; s.copies[1].ms = v.far; s.copies[0].ms = v.near; s.copies[0].home = v.near <= 2; s.confirm(); },
      press(id) {
        const x = st.x, s = x.sim, i = id === 'near' || id === 'stop0' ? 0 : 1; if (id === 'again') { begin(); return undefined; } if (id === 'dark') { s.dark(); return undefined; } if (id === 'stop0' || id === 'stop1') { if (s.copies[i].up) s.stop(i); else s.start(i); return undefined; }
        if (id === 'leader') return { name: 'The leader', what: s.up ? `It has ${plural(s.log.length, 'write')}. ${s.need ? `It says saved when ${say(s.need)} of the copies ${s.need === 1 ? 'has' : 'have'} answered.` : 'It says saved at once.'}` : 'It is dark. What only the leader had is gone.', acts: s.up ? [['Only this machine dies', () => s.crash()], ['The city goes dark', () => s.dark()]] : [['Repair everything', begin]] };
        const c = s.copies[i]; return { name: i ? 'The far copy' : 'The near copy', what: c.up ? `${msOf(c.ms)} ms away, in ${place(c.ms)}. It has ${c.has} of ${plural(s.log.length, 'write')}.` : `It is dark. It stopped at write ${c.has}.`, acts: [c.up ? ['Switch it off', () => s.stop(i)] : ['Start it again', () => s.start(i)]] };
      },
      tell() {
        const x = st.x, s = x.sim, lost = s.lost().length, up = s.copies.filter((c) => c.up).length, w = msOf(s.mean()), city = s.risk(true), alone = s.risk(false);
        if (!s.up) { const c = s.leader >= 0 ? s.copies[s.leader] : null, who = c ? (c.i ? 'the far copy' : 'the near copy') : ''; if (!c) return { text: up ? 'The leader is gone. What is still on its way arrives, then the best copy takes over.' : 'Everything is dark.', bad: 1 }; return lost ? { text: `${big(who)} takes over. **${plural(lost, 'confirmed write')}** ${lost === 1 ? 'is' : 'are'} gone, and nobody told the clients.`, bad: 1, acts: [s.need ? ['Move the near copy out', (d) => d.put('near', 5)] : ['Wait for one copy', (d) => d.put('need', 1)], ['Start again', begin]] } : { text: `${big(who)} takes over, and nothing confirmed is lost.`, acts: [['Start again', begin]] }; }
        if (s.need > up) { const o = waits(x) || 0; return { text: `Nobody gets an answer. The leader waits for ${say(s.need)}, but ${up ? `only ${say(up)} ${up === 1 ? 'copy is' : 'copies are'}` : 'no copy is'} there. The first client has waited ${msOf(o)} ms.`, bad: 1, acts: [['Ask for fewer answers', (d) => d.put('need', up)], ['Start it again', () => s.copies.forEach((c) => s.start(c.i))]] }; }
        if (!s.need) return { text: `Each client waits ${w} ms. ${city ? `But ${plural(city, 'confirmed write')} ${city === 1 ? 'has' : 'have'} not left ${s.copies[0].home ? 'the city' : 'the leader'} yet.` : 'Right now every confirmed write has reached another city.'}`, acts: [['Switch the city off', () => s.dark()], ['Wait for one copy', (d) => d.put('need', 1)]] };
        if (s.need === 1) return { text: `Each client waits ${w} ms, for the faster copy. ${city ? `If the whole city goes dark now, ${plural(city, 'confirmed write')} ${city === 1 ? 'is' : 'are'} gone.` : alone ? '' : 'Whatever is confirmed has left the city.'}`, acts: [['Switch the city off', () => s.dark()], s.copies[0].home ? ['Move the near copy out', (d) => d.put('near', 5)] : ['Wait for both', (d) => d.put('need', 2)]] };
        return { text: `Each client waits ${s.mean() ? `${w} ms, ` : ''}for the slowest copy: at least one trip there and back. If one copy fails, everybody waits.`, acts: [['The far copy fails', () => s.stop(1)], ['One is enough', (d) => d.put('need', 1)]] };
      },
      meters() { const s = st.x.sim, stuck = s.up && s.need > s.copies.filter((c) => c.up).length; return [['A client waits', stuck ? 'no answer' : `${msOf(s.mean())} ms`, stuck], ['Confirmed', s.told.length], s.up ? ['Not out of the city', s.risk(true), s.risk(true) > 0] : ['Confirmed and lost', s.lost().length, s.lost().length > 0]]; },
      spots: () => spot,

      mission: {
        name: 'Half a second is enough', say: 'A shop must not stand still because of a copy, so the leader gets a time limit.', tempt: 'The leader waits for its copy before it says saved, but **at most 500 ms**. After that it goes on alone, until the copy is back. So nobody waits long, and a confirmed write is always on two machines.', goal: 'Find a case where a client heard saved and the write is gone.',
        knobs: [{ kind: 'dial', id: 'away', name: 'The copy is away for', value: 300, min: 100, max: 2500, step: 100, show: (n) => `${n.toLocaleString('en-US')} ms` }, { kind: 'dial', id: 'dies', name: 'The leader dies after', value: 1500, min: 500, max: 2500, step: 100, show: (n) => `${n.toLocaleString('en-US')} ms` }],
        check(q) { const s = outcome(q), n = s.lost().length, slow = Math.max(0, ...s.told.map((m) => m.wait)); return n ? { ok: 'broken', said: `${plural(n, 'write')} ${n === 1 ? 'was' : 'were'} confirmed by the leader alone, after its 500 ms. The copy takes over without ${n === 1 ? 'it' : 'them'}.` } : { ok: 'same', said: `All ${plural(s.told.length, 'confirmed write')} ${s.told.length === 1 ? 'is' : 'are'} on the copy. The slowest client waited ${msOf(slow)} ms.` }; },
        watch: (q) => `Ten writes a second. The copy is gone at 300 ms, for ${q.away.toLocaleString('en-US')} ms. The leader dies at ${q.dies.toLocaleString('en-US')} ms.`,
        hint: 'When does the leader stop waiting? The copy has to be away for longer than that.',
        why: 'After the time limit, saved means saved on one machine, and nobody tells the client. MySQL can work like this. GitHub wrote in 2018 that its limit is 500 ms, and that it expects a failover without loss, but does not enforce it.', breaks: { away: 2000 },
      },
      stand(q) { const x = test(q, { todo: [] }); st.open(x, () => {}); }, trial(q, instant) { st.play(test(q), { live: judge, until: (x) => x.sim.leader >= 0, secs: 1 }, instant); },
      draw,
    };

    function draw(p) {
      const x = st.x; if (!x) return; const s = x.sim, { w, h, slim: S } = p, M = p.mini, sm = small(p), pair = s.copies.length > 1, home = pair && s.copies[0].home, dead = s.leader >= 0;
      /* sizes: rx, pitch and G are the disks and the ground they stand on. The way is drawn as the root of its length, so 1 ms and 75 ms both fit */
      const rx = M ? 18 : S ? 24 : 50, ry = rx * FLAT, pitch = M ? 9 : S ? 16.5 : 29, hp = M ? 5 : S ? 10 : 20, G = M ? h - 17 : S ? h - 57 : h - 102, F = Math.max(4, Math.floor((G - (M ? 20 : S ? (x.trial ? 52 : x.line ? 76 : 46) : 100)) / pitch));
      const cx = { client: M ? 23 : S ? 30 : 72, leader: M ? 76 : S ? 98 : 226 }, X1 = cx.leader + rx * 2 + (S ? 8 : 18), X75 = w - rx - (M ? 9 : S ? 8 : 26), way = (ms) => X1 + (X75 - X1) * (Math.sqrt(ms) - 1) / (Math.sqrt(75) - 1); s.copies.forEach((c) => { cx[c.i] = c.home ? X1 : way(c.ms); }); if (pair && !home) cx[1] = Math.max(cx[1], cx[0] + rx * 2 + 12);
      const len = s.log.length, base = Math.max(0, len - F), at = (n) => G - (n - base) * pitch, hx = home ? (cx.leader + cx[0]) / 2 : cx.leader;

      /* the cities, and how much light is left in them */
      const blackout = !s.up && !x.alive && !(home && s.copies[0].up), lit = (k, on, X) => p.bar('lit' + k, X, 0, 1, 1, { a: 0, warm: on ? 1 : 0 }), glow = (k) => p.at('lit' + k)?.warm ?? 1, spotOf = (k, X) => p.at('lit' + k)?.x ?? X;
      lit('L', !blackout, hx); s.copies.forEach((c) => { if (!c.home) lit(c.i, c.up || x.trial, cx[c.i]); });
      const tall = M ? 34 : S ? 62 : 138, RL = M ? 32 : S ? (home ? 60 : 37) : home ? 156 : 92, RC = (c) => (M ? 30 : S ? 34 : pair && !home && c.i === 0 ? 78 : 96);
      p.raw((g) => { city(g, 5, spotOf('L', hx), G + ry * .3, RL, tall, glow('L'), p.t); s.copies.forEach((c) => { if (!c.home) city(g, 11 + c.i * 6, spotOf(c.i, cx[c.i]), G + ry * .3, RC(c), tall * .86, glow(c.i), p.t); }); });

      /* the way over land and sea, with its length */
      if (!M) { const Y = G + (S ? 2 : 8), sea = (k, a, b, t) => { const tw = p.text(t, sm, 650), m = (a + b) / 2; if (b - a < tw + 2) return; if (b - a > tw + 34) p.raw((g) => { g.strokeStyle = 'rgba(169,180,191,.6)'; g.lineWidth = 1.3; g.beginPath(); g.moveTo(a, Y); g.lineTo(m - tw / 2 - 8, Y); g.moveTo(m + tw / 2 + 8, Y); g.lineTo(b, Y); g.moveTo(a, Y - 5); g.lineTo(a, Y + 5); g.moveTo(b, Y - 5); g.lineTo(b, Y + 5); g.stroke(); }); p.word(k, m, Y + sm * .36, t, { size: sm, weight: 650, align: 'center', color: PAPER }); };
        const gap = rx + (S ? 7 : 14), far = s.copies.at(-1); if (pair && !home) sea('sea0', cx.leader + gap, cx[0] - gap, `${msOf(s.copies[0].ms)} ms`); sea('sea1', (pair ? cx[0] : cx.leader) + gap, cx[far.i] - gap, `${msOf(far.ms)} ms`); if (pair && !home && !S && cx[1] - cx[0] > rx * 2 + 124) p.word('sea2', (cx[0] + cx[1]) / 2, Y + sm * 1.6, 'to the leader', { size: sm, align: 'center' }); }

      /* a tower for each machine: socket, disks, and what is missing on top */
      const gone = new Set(s.lost()), tower = (k, X, has, { off, lead, unsure = () => 0, was = [] }) => {
        p.bar('tx' + k, X, 0, 1, 1, { a: 0 }); const list = []; for (let n = Math.max(1, base); n <= Math.max(has, ...was, 0); n++) { const ghost = n > has; if (ghost && !was.includes(n)) continue; p.disc(`d${k}:${n}`, X, at(n), 1, '', { a: 0, from: ghost ? undefined : { x: X, y: at(n) - pitch * (M ? 2 : 1.6) } }); list.push([n, ghost]); }
        p.raw((g) => {
          const bx = p.at('tx' + k)?.x ?? X, a = rx + (S || M ? 4 : 6), b = ry + 2; g.fillStyle = 'rgba(4,8,13,.6)'; g.beginPath(); g.ellipse(bx, G + hp + ry * .5, rx * 1.32, ry * 1.7, 0, 0, 7); g.fill(); if (lead && !off) { g.strokeStyle = css(YELLOW, .95); g.lineWidth = M ? 1.4 : 2.4; g.beginPath(); g.ellipse(bx, G + hp, rx * 1.3, ry * 1.6, 0, 0, 7); g.stroke(); }
          g.fillStyle = off ? '#1B232B' : '#22354A'; g.beginPath(); g.ellipse(bx, G, a, b, 0, 0, 7); g.fill(); g.save(); g.beginPath(); g.rect(bx - rx - 9, -40, rx * 2 + 18, G + ry + 42); g.clip();
          for (const [n, ghost] of list) { const c = p.at(`d${k}:${n}`); if (c) disk(g, c.x, c.y, rx, pitch - (M ? 1 : 2), { off: off ? 1 : 0, ghost, tint: !off && unsure(n) ? BLUE : null, t: M ? '' : String(n), size: S ? 14 : 17 }); } g.restore();
          const q = g.createLinearGradient(bx - a, 0, bx + a, 0); q.addColorStop(0, off ? '#161D24' : '#152230'); q.addColorStop(.45, off ? '#222B34' : '#2F4760'); q.addColorStop(1, off ? '#12181E' : '#101A25'); g.beginPath(); g.moveTo(bx - a, G); g.lineTo(bx - a, G + hp); g.ellipse(bx, G + hp, a, b, 0, Math.PI, 0, true); g.lineTo(bx + a, G); g.ellipse(bx, G, a, b, 0, 0, Math.PI); g.closePath(); g.fillStyle = q; g.fill(); g.strokeStyle = `rgba(150,176,204,${off ? .15 : .36})`; g.lineWidth = 1; g.stroke();
          if (!off) for (let i = 0; i < 5; i++) { const u = .35 + i * .18 + Math.PI / 5, on = .25 + .6 * (Math.sin(p.t * (3 + i) + i * 2 + bx) > .1 ? 1 : 0); g.fillStyle = css(BLUE, on); g.beginPath(); g.arc(bx + Math.cos(u) * a * .97, G + hp * .55 + Math.sin(u) * b, M ? .9 : S ? 1.3 : 2.2, 0, 7); g.fill(); }
        });
      };
      tower('L', cx.leader, len, { off: !s.up, lead: s.up, unsure: (n) => s.log[n - 1]?.ok === null });
      s.copies.forEach((c) => tower(c.i, cx[c.i], c.has, { off: !c.up, lead: s.leader === c.i, unsure: (n) => (s.log[n - 1]?.ok ?? null) === null && !dead, was: s.leader === c.i ? [...gone].slice(-F) : [] }));

      /* the client, and a slip for every "saved" it was told */
      const cw = M ? 26 : S ? 46 : 92; unit(p, 'client', 'people', cx.client, G + hp + ry * .4, { z: M ? .3 : S ? .42 : .78 });
      s.log.forEach((e) => { if (e.told === null || e.n <= base) return; const lost = gone.has(e.n) && dead, y = at(e.n) - (M ? 3 : S ? 9 : 14); p.cell('slip' + e.n, cx.client - cw / 2, y, cw, pitch - (M ? 2 : 4), M ? '' : S ? `${e.n}${e.n > 9 ? '     ' : '  '}` : `${e.n}  ${lost ? 'lost' : 'saved'}`, { tint: lost ? null : [214, 220, 226], bad: lost ? 1 : 0, flat: 1, size: S ? 14 : 16, weight: 700, r: M ? 2 : 4, from: { x: cx.client - cw / 2 + 14, y: y - pitch } }); });
      if (S) p.raw((g) => { g.lineWidth = 2; g.lineCap = 'round'; s.log.forEach((e) => { if (e.told === null || e.n <= base) return; const c = p.at('slip' + e.n); if (!c) return; const X = c.x + cw - 9, Y = c.y + c.h / 2, lost = gone.has(e.n) && dead; g.strokeStyle = lost ? css(CORAL) : css(INK); g.beginPath(); if (lost) { g.moveTo(X - 3, Y - 3); g.lineTo(X + 3, Y + 3); g.moveTo(X + 3, Y - 3); g.lineTo(X - 3, Y + 3); } else { g.moveTo(X - 4, Y); g.lineTo(X - 1, Y + 3); g.lineTo(X + 4, Y - 3); } g.stroke(); }); });

      const now = waits(x), mean = x.free ? s.mean() : s.told.at(-1)?.wait ?? null, stuck = now !== null && now > 200;
      if (!M) {
        const y1 = G + ry * 2 + hp + (S ? 10 : 18), y2 = y1 + (S ? 17 : 21), line = (k, X, name, sub, color) => { p.word('n' + k, X, y1, name, { size: S ? 14 : 15.5, weight: 650, align: 'center', color: PAPER }); if (sub) p.word('s' + k, X, y2, sub, { size: sm, align: 'center', color: color || SUB }); };
        line('C', cx.client, 'Client', s.told.length ? (S ? 'heard' : 'heard saved') : S ? '' : 'writes'); line('L', cx.leader, 'Leader', s.up ? (s.alone ? (S ? 'alone' : 'goes on alone') : S ? `has ${len}` : plural(len, 'write')) : 'dark', s.up && !s.alone ? SUB : CORAL);
        s.copies.forEach((c) => line(c.i, cx[c.i], pair ? (c.i ? (S ? 'Far' : 'Far copy') : S ? 'Near' : 'Near copy') : 'Copy', !c.up ? (x.trial ? 'away' : 'dark') : s.leader === c.i ? (S ? 'leads' : 'leads now') : S ? `has ${c.has}` : plural(c.has, 'write'), !c.up ? CORAL : s.leader === c.i ? YELLOW : SUB));
        /* the clock of the client, large */
        if (!x.trial) { const l = x.line, v = l ? (l.end ?? s.t) - l.t : now !== null && (!x.free || stuck) ? now : mean, big = S ? 21 : 38, y = S ? 19 : 48, t = l ? 'the script runs' : x.free && !stuck ? 'each client waits' : now !== null ? 'the client waits' : s.up || mean !== null ? 'the client waited' : ''; if (v !== null && t) { const n = `${msOf(v)} ms`, tw = p.text(t, S ? 14 : 16), nw = p.text(l ? '0,000 ms' : '000 ms', big, 750), a = S ? 8 : (cx.leader + X75) / 2 - (tw + nw + 14) / 2; p.word('ck', a, y - (S ? 1 : 4), t, { size: S ? 14 : 16 }); p.word('cn', a + tw + (S ? 8 : 14), y, n, { size: big, weight: 750, color: stuck ? CORAL : now !== null && !x.free ? YELLOW : PAPER }); } }
        if (!x.trial && s.need && !S && s.up) legend(p, 'lg', w - 158, 26, [['not confirmed yet', [72, 128, 184]]]);
      }

      /* a mission has a clock of its own */
      if (x.trial && !M) {
        const q = x.trial, a = S ? 74 : 190, b = w - (S ? 10 : 30), y = S ? 8 : 26, T = (t) => a + (b - a) * clamp(t / 2800), bh = S ? 11 : 17, nx = T(s.t); p.word('t0', a - (S ? 6 : 12), y + bh - (S ? 0 : 3), S ? 'Away' : 'The copy is away', { size: sm, align: 'right' });
        p.bar('tb', a, y, b - a, bh, { color: [24, 36, 50], r: 4 }); p.bar('ta', T(300), y, T(300 + q.away) - T(300), bh, { color: [112, 60, 52], r: 4 }); if (q.away > 500) p.bar('tc', T(800), y, T(300 + q.away) - T(800), bh, { color: CORAL, r: 4 });
        p.raw((g) => { const dx = T(q.dies); g.lineWidth = S ? 2.2 : 3; g.lineCap = 'round'; for (const [c, z] of [['rgba(6,11,17,.9)', 3], [css(PAPER), 0]]) { g.strokeStyle = c; g.lineWidth = (S ? 2.2 : 3) + z; g.beginPath(); g.moveTo(dx - 6, y - 1); g.lineTo(dx + 6, y + bh + 1); g.moveTo(dx + 6, y - 1); g.lineTo(dx - 6, y + bh + 1); g.stroke(); } if (s.t > 0) { g.strokeStyle = css(YELLOW); g.lineWidth = 2; g.beginPath(); g.moveTo(nx, y - 6); g.lineTo(nx, y + bh + 6); g.stroke(); } });
        const dt = S ? 'leader dies' : 'the leader dies', dw = p.text(dt, sm) / 2; p.word('td', clamp(T(q.dies), a + dw, b - dw), y + bh + sm + 4, dt, { size: sm, align: 'center', color: PAPER }); if (q.away > 500 && !S && Math.abs(T(800) + 50 - T(q.dies)) > dw + 60) p.word('te', T(800), y + bh + sm + 4, 'goes on alone', { size: sm, color: CORAL });
      }

      /* everything that is on its way flies over the towers */
      p.bar('fly', 0, Math.max(at(Math.max(len, 1)) - (M ? 8 : S ? 17 : 30), M ? 9 : S ? (x.trial ? 42 : 36) : 84), 1, 1, { a: 0 }); const Y = p.at('fly')?.y ?? at(1), pos = (k) => [k === 'client' ? cx.client : k === 'leader' ? cx.leader : cx[k], Y], taken = [];
      const fly = (path, u, t, o) => { const [X] = path(ease(u)), tw = p.text(t, S ? 14 : 14.5, 700) + 18, full = taken.some(([a, b]) => Math.abs(a - X) < (b + tw) / 2); if (!full) taken.push([X, tw]); parcel(p, path, u, full ? '' : t, o); };
      for (const m of s.air) {
        if (m.kind === 'timer') continue; const u = clamp((s.t - m.at) / m.ms), fast = x.free || x.steady; if (m.kind === 'write' || m.kind === 'saved') { if (fast) continue; const path = m.kind === 'write' ? arc(pos('client'), pos('leader'), S ? -7 : -14) : arc(pos('leader'), pos('client'), S ? 7 : 12); fly(path, u, m.kind === 'write' ? 'write' : 'saved', m.kind === 'write' ? {} : { tint: PAPER }); continue; }
        if (m.ms <= 2 && fast) continue; const to = m.kind === 'batch', c = to ? m.to : m.from, d = Math.abs(cx[c] - cx.leader), bend = Math.min(M ? 5 : S ? 9 : 18, d * .07), path = to ? arc(pos('leader'), pos(c), -bend) : arc(pos(c), pos('leader'), bend * .9); fly(path, u, to ? (m.lo === m.hi ? (S ? `${m.lo}` : `write ${m.lo}`) : `${m.lo} to ${m.hi}`) : S ? `${m.hi}` : `has ${m.hi}`, { tint: to ? BLUE : TEAL, bad: s.copies[c].up ? 0 : 1 });
      }
      if (M) return; const box = (id, X, label) => ({ id, label, x: clamp(X - rx - 6, 0, w - rx * 2 - 12), y: G - pitch * F, w: rx * 2 + 12, h: pitch * F + hp + ry * 2 }); spot = x.free ? [box('leader', cx.leader, `The leader: ${plural(len, 'write')}`), ...s.copies.map((c) => box(c.i ? 'far' : 'near', cx[c.i], `${c.i ? 'The far copy' : 'The near copy'}: ${c.up ? plural(c.has, 'write') : 'dark'}`))] : [];
    }
    return scene;
  },
};
