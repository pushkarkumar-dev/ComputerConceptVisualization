/* One machine takes the orders, two copy them, and one day it is silent. What happens comes from run/sims/leader.js.
   Every machine is a row, and the same number stands in the same column: a gap is an order that has not been copied, and two different names
   in one column are one number that was given twice. A crown marks everybody who believes that he leads. */
import { createStory, proves, played, unit, parcel, crack, screen, small } from '../kit.js';
import { clamp, lerp, ease, outBack, css, arc, blend, YELLOW, BLUE, CORAL, PAPER, SUB } from '../pen.js';
import { Group } from '../sims/leader.js';

const NAMES = 'Ana Ben Cem Dua Eli Fay Gil Hal Ida Jon Kim Leo Mia Noa Ola Pia Quy Ray Sue Tom Uma Vic Wes Xan Yan Zoe'.split(' '), ERA = [[26, 112, 104], [104, 82, 168], [44, 86, 146], [122, 70, 106]], MILD = [206, 214, 222];
const M = (i) => 'ABC'[i], all = (l) => (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' and ' + l.at(-1)), secs = (n) => `${n} second${n === 1 ? '' : 's'}`, orders = (n) => `${n} order${n === 1 ? '' : 's'}`, others = (i) => [0, 1, 2].filter((j) => j !== i);

/* ---------- a world: the simulation, how many of its seconds pass in one of ours, and what the picture remembers ---------- */
const world = (had, o = {}, more = {}) => ({ sim: new Group(o).fill(NAMES.slice(0, Math.max(...had)), had), pace: 1, heard: 0, crown: [1, 0, 0], split: [0, 0], fall: [], door: 0, front: had[0], ...more });
const swap = (x, y) => Object.assign(x, { phone: null, visits: null, ...y });
/* a customer sends an order to machine i, and hears what it answers */
const order = (x, i, name) => x.send('p' + i, 'b' + i, name, { secs: .7, col: x.sim.nodes[i].log.length + 1 + x.air.filter((f) => f.to === 'b' + i).length, then: (x) => reply(x, i, name) });
const reply = (x, i, name) => { const n = x.sim.nodes[i], e = x.sim.write(i, name); x.send('b' + i, 'p' + i, e ? `saved, ${e.n}` : n.up && n.frozen <= 0 ? 'no leader' : 'no answer', { secs: .7, col: e ? e.n : n.log.length + 1, tint: MILD, bad: e ? 0 : 1 }); };
/* where the customers stand: at the leader. When a cable is broken, some of them reach only the machine that is cut off */
const lone = (s) => s.side.findIndex((k) => k > 0), first = (s, ids) => ids.map((i) => s.nodes[i]).filter((n) => n.up && n.lead).sort((a, b) => b.term - a.term)[0]?.id;
function doors(x) { const s = x.sim, i = lone(s); if (i < 0) return [first(s, [0, 1, 2]) ?? x.door]; const rest = others(i); return [first(s, rest) ?? (rest.includes(x.door) ? x.door : rest[0]), i]; }

const NOTES = { crash: ['off'], picked: ['add'], alone: ['off'], cut: ['hit'], healed: ['hum'], frozen: ['off'], awake: ['add'], refused: ['no'] };
function flow(x, dt) {
  const s = x.sim; if (x.visits) pilot(x); s.run(dt * x.pace); x.door = doors(x)[0]; const heads = s.leaders().map((n) => n.log.length); if (heads.length) x.front = Math.min(...heads);
  s.nodes.forEach((n, i) => { x.crown[i] = clamp(x.crown[i] + (n.up && n.lead ? 2.6 : -3.4) * dt); }); [0, 1].forEach((i) => { x.split[i] = clamp(x.split[i] + (s.reach(i, i + 1) ? -3 : 2.6) * dt); }); x.fall = x.fall.filter((f) => (f.left -= dt) > 0);
  for (; x.heard < s.events.length; x.heard++) {
    const e = s.events[x.heard]; if (e.kind === 'saved') x.ring('step', clamp(e.n / 14), 'plain'); else if (e.kind === 'copied') x.ring('note', clamp(e.n / 14), 'soft'); else if (NOTES[e.kind]) x.ring(...NOTES[e.kind]);
    if (e.kind === 'joins' && e.gone.length) { x.ring('no'); x.fall.push(...e.gone.map((g) => ({ i: e.who, e: g, left: x.keep || 7 }))); } if (e.kind === 'joins' && s.back === 'ask' && e.who === 0) x.send('m0', 'm1', `what comes after ${s.nodes[0].log.length}?`, { secs: 1.5 });
  }
}
const at = (t) => (x) => x.sim.t >= t - 1e-9, quiet = (x) => !x.sim.messages.some((m) => m.kind === 'copy') && x.sim.leaders().every((l) => x.sim.nodes.every((n) => !n.up || n.lead || n.follows !== l.id || !x.sim.reach(l.id, n.id) || n.log.length === l.log.length)), who = (l) => l.map((e) => e.name), names = (s, i) => who(s.nodes[i].log), lost = (s) => who(s.lost());

/* ---------- the same moments without a picture: the answers to the questions ---------- */
const DEAD = [7, 6, 5], EVEN = [5, 5, 5], dead = () => { const s = new Group().fill(NAMES.slice(0, 7), DEAD); s.run(.5); s.crash(0); return s.run(10); }, broken = (o) => { const s = new Group(o).fill(NAMES.slice(0, 5), EVEN); s.run(.5); s.cut(0); return s.run(11); };
const healed = () => { const s = broken(); s.write(0, 'Fay'); s.write(0, 'Gil'); s.write(1, 'Hal'); s.write(1, 'Ida'); s.run(4); s.heal(); return s.run(4); }, slow = (patience) => { const s = new Group({ vote: true, patience }).fill(NAMES.slice(0, 5), EVEN); s.run(.5); s.freeze(0, 12); return s.run(16); }, standstill = (patience) => { const s = new Group({ vote: true, patience }).fill(NAMES.slice(0, 5), EVEN); s.run(.5); s.crash(0); return s.run(patience + 3); };

/* ---------- the story ---------- */
const CHAPTERS = [
  { name: 'One writes, the others copy', hook: 'Three machines keep the same list of orders. How do they stay the same?', live: flow, start: () => world([3, 3, 3]), steps: [
    { t: 'Only A takes orders', s: 'All orders go to A, the leader. It writes them down, gives each one the next number and answers: saved.', do: [[.3, (x) => order(x, 0, 'Dua')]], is: (x) => names(x.sim, 0).at(-1) === 'Dua' && x.sim.nodes[0].log.length === 4 && x.sim.nodes[1].log.length === 3 },
    { t: 'B and C copy', s: 'B and C take no orders. They copy what A has written, in the same order, a moment later.', until: (x) => x.sim.nodes.every((n) => n.log.length === 4), secs: 1, is: (x) => !x.sim.apart(0, 1).length && !x.sim.apart(0, 2).length },
    { t: 'A moment behind', key: 1, s: 'Three quick orders. Now A has 7, B has 6 and C has 5. A does not wait for them, so this is normal.', do: [[.2, (x) => order(x, 0, 'Eli')], [1.2, (x) => order(x, 0, 'Fay')], [2.2, (x) => order(x, 0, 'Gil')]], is: (x) => x.sim.nodes.map((n) => n.log.length).join() === DEAD.join() },
  ] },
  { name: 'The leader dies', hook: 'Gil has heard "saved, number 7". Only A has his order, and now A dies.', live: flow, start: () => world(DEAD, {}, { phone: { n: 7 } }), steps: [
    { t: 'Silence', bad: 1, s: 'A dies. B and C hear nothing from it, but it could also be slow. So they wait, for 10 seconds.', do: [[.5, (x) => { x.sim.crash(0); x.pace = 2.6; }], [1.7, (x) => order(x, 0, 'Hal')]], until: at(9.6), is: (x) => !x.sim.nodes[0].up && !x.sim.leaders().length && x.sim.refused === 1 },
    { t: 'Who takes over?', key: 1, s: 'B takes over. It has 6 orders and C only 5. This way the least gets lost: the order of Gil.', do: [[.05, (x) => { x.pace = 1.3; }]], secs: 2.2, until: quiet, is: (x) => x.sim.chief()?.id === 1 && lost(x.sim).join() === 'Gil',
      ask: { q: 'A is dead. B has the orders 1 to 6, C has 1 to 5. Who should lead now?', options: [{ t: 'C', no: 'then number 6 would be lost as well' }, { t: 'B' }, { t: 'Nobody, until A is back', no: 'that can take hours, and nobody could order' }], right: () => [2, 1].indexOf(dead().chief().id) } },
    { t: 'The next number', key: 1, s: 'The 7, again. B has never seen the order of Gil. Its list ends at 6, so the next number is 7.', do: [[.05, (x) => { x.pace = 1; }], [.3, (x) => order(x, 1, 'Hal')]], is: (x) => x.sim.nodes[1].log[6]?.name === 'Hal' && x.sim.nodes[0].log[6].name === 'Gil',
      ask: { q: 'Now Hal sends an order to B. Which number does it get?', options: [{ t: '7' }, { t: '8', no: 'B does not know that there was a 7' }, { t: 'None, B asks Gil first', no: 'B has never heard of Gil' }], right: () => { const s = dead(); return s.write(1, 'Hal').n - 7; } } },
    { t: 'Gil opens number 7', key: 1, bad: 1, s: 'Gil opens his order, number 7. He sees the order of Hal. And no machine reports an error.', do: [[.3, (x) => x.send('f', 'b1', 'number 7?', { secs: .8, col: 7, then: (x) => { const e = x.sim.nodes[1].log[6]; x.send('b1', 'f', e.name, { secs: .8, col: 7, tint: MILD, then: (x) => { x.phone.shows = e.name; x.ring('no'); } }); } })]], secs: 2.6, is: (x) => x.phone.shows === 'Hal' },
    { t: 'It really happened', bad: 1, s: 'GitHub, 2012: an outdated copy took over. For seven minutes, 16 private repositories were open to the wrong people.', secs: 2, is: (x) => x.sim.double() === 1 },
  ] },
  { name: 'Two leaders at once', hook: 'This time A is not dead. Only its cable is broken.', live: flow, start: () => world(EVEN), steps: [
    { t: 'A is cut off', s: 'B and C hear nothing from A. But A runs, and some customers still reach it. Fay gets number 6.', do: [[.5, (x) => { x.sim.cut(0); x.pace = 2.3; }], [1.4, (x) => order(x, 0, 'Fay')]], until: at(9.6), is: (x) => x.sim.leaders().length === 1 && x.sim.nodes[0].log[5].name === 'Fay' && !x.sim.reach(0, 1) },
    { t: 'How many leaders?', key: 1, bad: 1, s: 'Two. B takes over, as before. But nobody can tell A about it, so A goes on.', do: [[.05, (x) => { x.pace = 1.2; }]], secs: 2, is: (x) => x.sim.leaders().length === 2,
      ask: { q: 'B and C have heard nothing for 10 seconds, but A still runs. How many leaders are there now?', options: [{ t: 'One: A', no: 'B and C take A for dead and pick a new one' }, { t: 'One: B', no: 'nobody can reach A to stop it' }, { t: 'Two: A and B' }], right: () => { const l = broken().leaders(); return l.length === 2 ? 2 : l[0].id; } } },
    { t: 'The same numbers', bad: 1, s: 'A gives 6 to Fay and 7 to Gil. B gives 6 to Hal and 7 to Ida. All four hear: saved.', do: [[.05, (x) => { x.pace = 1; }], [.3, (x) => order(x, 0, 'Gil')], [.9, (x) => order(x, 1, 'Hal')], [2.1, (x) => order(x, 1, 'Ida')]], until: quiet, is: (x) => x.sim.apart(0, 1).join() === '6,7' && x.sim.double() === 2 },
    { t: 'The cable is back', key: 1, bad: 1, s: 'It throws them away. A has to follow B now, and a number can stand for only one order. Fay and Gil are lost.', do: [[.4, (x) => { x.sim.heal(); }]], secs: 3, until: (x) => !x.sim.nodes[0].lead && quiet(x), is: (x) => lost(x.sim).join() === 'Fay,Gil' && !x.sim.apart(0, 1).length,
      ask: { q: 'The cable is back. A hears that B leads now, with other orders under 6 and 7. What does A do with its own?', options: [{ t: 'It throws them away' }, { t: 'It adds them to the list of B', no: 'they could contradict what B has saved since' }, { t: 'It keeps them, and B drops its own', no: 'C and most customers already follow B' }], right: () => { const s = healed(), d = s.nodes[0].dropped.length; return d === 2 && !s.apart(0, 1).length ? 0 : s.chief().id === 1 ? 1 : 2; } } },
  ] },
  { name: 'Only one may lead', hook: 'Nobody can reach A to stop it. So A has to notice by itself.', live: flow, start: () => world(EVEN, { vote: true }), steps: [
    { t: 'A stops by itself', key: 1, s: 'New rule: a leader needs answers from more than half, itself included. A hears none for 8 seconds, and it steps down.', do: [[.5, (x) => { x.sim.cut(0); x.pace = 2.3; }]], until: (x) => !x.sim.nodes[0].lead, secs: 1, is: (x) => !x.sim.leaders().length && x.sim.t >= 8 && x.sim.t < 8.6 },
    { t: 'An honest answer', s: 'B takes over after 10 seconds, so there are never two. A sends Fay away, and does not promise what it cannot keep.', do: [[.05, (x) => { x.pace = 1.6; }], [.3, (x) => order(x, 0, 'Fay')], [2, (x) => order(x, 1, 'Hal')]], until: quiet, is: (x) => x.sim.twice === 0 && x.sim.chief().id === 1 && x.sim.refused === 1 && !x.sim.lost().length },
    { t: 'Only slow', key: 1, s: 'They make B the leader, after 10 seconds. Then A is back: it was only slow. The change was for nothing.', do: [[.05, (x) => swap(x, world(EVEN, { vote: true }))], [.5, (x) => { x.sim.freeze(0, 12); x.pace = 2.3; }]], secs: 2, until: at(14.6), is: (x) => x.sim.changes === 1 && x.sim.nodes[0].up && x.sim.chief().id === 1 && x.sim.nodes[0].frozen <= 0,
      ask: { q: 'Next day: the cable is fine, but A is so busy that it answers nobody for 12 seconds. What do B and C do?', options: [{ t: 'They wait until A is back', no: 'they cannot see that it is only busy' }, { t: 'They pick a new leader' }, { t: 'They ask A if it is alive', no: 'they do all the time, and it does not answer' }], right: () => (slow(10).changes ? 1 : 0) } },
    { t: 'More patience?', s: 'With 30 seconds of patience, that change does not happen. But when A really dies, nobody takes orders for 30 seconds.', do: [[.05, (x) => swap(x, world(EVEN, { vote: true, patience: 30 }))], [.5, (x) => { x.sim.crash(0); x.pace = 6; }], [2, (x) => order(x, 0, 'Fay')], [3.6, (x) => order(x, 0, 'Gil')]], until: (x) => x.sim.chief()?.id === 1, secs: 2, is: (x) => !slow(30).changes && Math.abs(x.sim.dark - 30) < 1 && Math.abs(standstill(30).dark - 30) < 1 },
  ] },
];
export const story = proves(CHAPTERS);

/* ---------- the mission. The same moments for the picture and for the verdict: orders at fixed seconds, a crash, a new leader, a return ---------- */
const COME = [[0, 'Eli'], [3, 'Fay'], [6, 'Gil']], OLD = 4;
const plan = (q, more = {}) => world([OLD, OLD, OLD], { back: 'ask', patience: 3, copy: [q.copy, q.copy, q.copy], from: -1.2 }, { q, keep: 0, visits: [...COME.filter(([t]) => t <= q.at).map(([t, name]) => ({ t, i: 0, name })), { t: q.at, go: (x) => x.sim.crash(0) }], ...more });
function pilot(x) {
  const s = x.sim; for (const v of x.visits) if (!v.done && s.t >= v.t - 1e-9) { v.done = 1; if (v.go) v.go(x); else reply(x, v.i, v.name); }
  const p = !x.next && s.events.find((e) => e.kind === 'picked'); if (p) { x.next = 1; x.visits.push({ t: p.t + 1.4, i: 1, name: 'Hal' }, { t: p.t + 2.6, i: 1, name: 'Ida' }, { t: p.t + 3.4, go: (x) => s.start(0) }); }
}
const over = (x) => x.visits.every((v) => v.done) && x.next && x.sim.nodes[0].follows === 1 && x.sim.nodes[0].up && x.sim.nodes[0].log.length >= x.sim.nodes[1].log.length && quiet(x);
const run = (q) => played(plan(q), { live: (x, dt) => { for (let k = 0; k < 6; k++) flow(x, dt); }, until: over }).sim;

/* ---------- the scene ---------- */
export default {
  id: 'leader-follower-model', rule: 'One machine takes every order, the others copy it. The hard part: is a silent leader dead, or only slow?', made: 'A simulation. Its seconds pass up to 6 times faster than yours',
  create({ ring, mini }) {
    const st = createStory(CHAPTERS, { ring }); let v = {}, spot = [], note = null, next = 0, due = 0;
    const roam = (x, dt) => { flow(x, dt); if (note && (note.left -= dt) < 0) note = null; if ((due -= dt * x.pace) <= 0) { due = 1.6; const d = doors(x); order(x, d[next % d.length], NAMES[next++ % NAMES.length]); } };
    const begin = () => { note = null; next = 3; due = .4; st.open(world([3, 3, 3], { patience: v.patience ?? 10, copy: [v.copy ?? 1.5, v.copy ?? 1.5, (v.copy ?? 1.5) * 1.5], vote: !!v.vote }, { pace: 1.6, live: 1, keep: 5 }), roam); };
    if (mini) { const loop = () => { next = 4; due = .3; let end = 0; st.open(world([4, 4, 3], { patience: 3, copy: [.8, .8, 1.6] }, { pace: 1.7, keep: 1.6 }), (x, dt) => { const s = x.sim; flow(x, dt); if ((due -= dt * x.pace) <= 0) { due = 1; order(x, doors(x)[0], NAMES[next++ % 26]); } if (s.t > 5.2 && !x.a) { x.a = 1; s.crash(0); } if (s.t > 12 && !x.b) { x.b = 1; s.start(0); } if (s.t > 18) loop(); }); }; loop(); }
    const quietFor = (l) => { const s = st.x.sim; return `${all(l.map((q) => M(q.id)))} ${l.length > 1 ? 'have' : 'has'} heard nothing for ${Math.floor(Math.max(0, ...l.map((q) => s.silence(q.id))))} of ${s.patience} seconds.`; };
    const lead = () => doors(st.x)[0], cutoff = (i) => { const s = st.x.sim; note = null; s.heal(); s.cut(i); }, repair = () => { const s = st.x.sim; note = null; if (lone(s) >= 0) s.heal(); s.nodes.forEach((n) => { n.frozen = 0; s.start(n.id); }); };

    const scene = {
      chapters: st.chapters, follow: st.follow, tick: st.tick, get rest() { return st.rest; }, close: 'Nobody can tell a dead leader from a slow one. So every change is a guess, and a majority makes sure that only one can lead.',
      facts: () => { const s = st.x.sim, l = s.leaders(), g = lost(s); return [['Leader', l.length ? all(l.map((n) => M(n.id))) : 'nobody'], ['Lost', g.length > 2 ? orders(g.length) : g.length ? all(g) : 'nothing']]; },

      lead: 'Orders keep coming. Crash the leader or cut it off, and see what gets lost. You can also press a machine.',
      knobs: [
        { kind: 'dial', id: 'patience', name: 'B and C wait for', value: 10, list: [2, 5, 10, 20, 30], show: (n) => `${n} s` },
        { kind: 'dial', id: 'copy', name: 'A copy arrives after', value: 1.5, list: [.5, 1.5, 3, 6], show: (n) => `${n} s` },
        { kind: 'pick', id: 'vote', name: 'A leader that hears from nobody', value: 0, options: [[0, 'goes on'], [1, 'steps down']] },
        { kind: 'do', id: 'crash', name: 'Crash the leader', what: 'it is gone, with everything on it' }, { kind: 'do', id: 'cut', name: 'Cut off the leader', what: 'it runs, but the others cannot hear it' }, { kind: 'do', id: 'fix', name: 'Repair everything', what: 'cables and machines' },
      ],
      free(q) { v = { ...q }; begin(); },
      set(q, id) {
        v = { ...q }; if (id === '*') return begin(); const s = st.x.sim; s.patience = v.patience; s.copy = [v.copy, v.copy, v.copy * 1.5]; s.vote = !!v.vote;
        note = { left: 4, text: { patience: `Whoever hears no sign for ${secs(v.patience)} now takes the leader for dead.${v.patience < 5 ? ' A short pause is enough for a change.' : v.patience > 10 ? ' After a crash, nobody takes orders for that long.' : ''}`, copy: `An order now reaches B after ${secs(v.copy)} and C after ${v.copy * 1.5}. Until then only the leader has it.`, vote: v.vote ? 'A leader now needs an answer from one other machine. Without one it steps down, and nobody can take over alone.' : 'Whoever hears nothing may lead now, even alone.' }[id] }; return undefined;
      },
      press(id) {
        const s = st.x.sim; if (id === 'crash') { note = null; s.crash(lead()); return undefined; } if (id === 'cut') { cutoff(lead()); return undefined; } if (id === 'fix') { repair(); return undefined; }
        const i = +id[1], n = s.nodes[i], off = lone(s) === i, has = orders(n.log.length); return { name: `Machine ${M(i)}`, what: !n.up ? `It is dead. ${has} are still on its disk.` : off ? `It runs, but the others cannot hear it. It ${n.lead ? 'leads' : 'does not lead'} and has ${has}.` : n.frozen > 0 ? `It is too busy to answer, for ${secs(Math.ceil(n.frozen))} more.` : n.lead ? `It leads. It has ${has}, and ${s.risk() ? `${s.risk()} of them only it has` : 'all of them are copied'}.` : `It copies. It has ${has}.`,
          acts: !n.up ? [['Start it again', () => { note = null; s.start(i); }]] : [['Crash it', () => { note = null; s.crash(i); }], off ? ['Repair the cable', () => { note = null; s.heal(); }] : ['Cut it off', () => cutoff(i)], ...(n.frozen > 0 ? [] : [['Keep it busy for 12 s', () => { note = null; s.freeze(i, 12); }]])] };
      },
      tell() {
        if (note) return note; const s = st.x.sim, l = s.leaders(), last = (k) => s.events.findLast((e) => e.kind === k), ago = (e) => (e ? s.t - e.t : 99), j = last('joins'), pk = last('picked'), al = last('alone'), n = s.lost().length, up = s.nodes.filter((q) => q.up), fix = [['Repair everything', repair]];
        if (l.length > 1) { const d = l[0].log.length && l[1].log.length ? s.apart(l[0].id, l[1].id).filter((k) => l[0].log[k - 1] && l[1].log[k - 1]).length : 0; return { bad: 1, text: `${all(l.map((q) => M(q.id)))} both lead. ${d ? `**${d} number${d === 1 ? ' stands' : 's stand'} for two orders** by now.` : 'Soon they give the same number to different orders.'}`, acts: [['Repair the cable', repair], ['A lonely leader steps down', (d) => d.put('vote', 1)]] }; }
        if (!l.length) {
          if (!up.length) return { bad: 1, text: 'All three are dead, and nobody takes orders.', acts: fix }; const wait = up.filter((q) => q.frozen <= 0 && !q.lead), side = [0, 1, 2].map((i) => wait.filter((q) => s.reach(q.id, i))).sort((a, b) => b.length - a.length)[0]; if (!side.length || (s.vote && side.length < 2)) return { bad: 1, text: 'No two machines can hear each other, so nobody may lead. That is safe, but nobody takes orders.', acts: fix };
          return { bad: 1, text: `${al && ago(al) < 6 && lone(s) === al.who ? `${M(al.who)} heard no answer and has stepped down. ` : ''}Nobody takes orders. ${quietFor(side)}` };
        }
        if (j?.gone.length && ago(j) < 8) return { bad: 1, text: `**${orders(j.gone.length)} thrown away.** ${M(j.who)} follows ${M(j.to)} now and dropped what ${M(j.to)} never had. ${j.gone.length > 1 ? 'Their customers' : 'Its customer'} had heard: saved.` };
        if (pk && ago(pk) < 6) return { text: `${M(pk.who)} leads now, with ${orders(s.nodes[pk.who].log.length)}. ${n ? `${n} saved ${n === 1 ? 'order is' : 'orders are'} missing on it.` : 'Nothing is lost.'}`, acts: up.length < 3 ? fix : [] };
        const r = s.risk(), c = l[0], cut = lone(s), rest = others(c.id).map((i) => s.nodes[i]).filter((q) => q.up); if (cut === c.id && rest.length) return { bad: 1, text: `${M(c.id)} is cut off but goes on. ${r ? `**${orders(r)}** ${r === 1 ? 'is' : 'are'} only there. ` : ''}${quietFor(rest)}`, acts: fix };
        return { text: `${M(c.id)} leads. ${r ? `**${orders(r)}** ${r === 1 ? 'is' : 'are'} only there and would be lost if it died now.` : 'Everything on it is copied or on its way.'}${cut >= 0 ? ` ${M(cut)} is cut off and gets no copies.` : ''}`, acts: up.length < 3 || cut >= 0 ? fix : [[`Crash ${M(c.id)}`, () => { note = null; s.crash(c.id); }]] };
      },
      meters() { const s = st.x.sim, n = s.lost().length, d = s.double(); return [['Orders saved', String(s.saved.length)], ['Lost', String(n), n > 0], ['Numbers used twice', String(d), d > 0], ['Without a leader', `${Math.round(s.dark)} s`]]; },
      spots: () => spot,

      mission: {
        name: 'Copy what is missing', say: 'Orders reach A at second 0, 3 and 6. Then A dies, B takes over, and later A comes back.', tempt: '"When A is back, it asks B only for **the orders after its own last number**. Every machine that was away for a moment catches up like that."', goal: 'Let A die at the wrong moment, so that the lists of A and B stay different.',
        knobs: [{ kind: 'dial', id: 'at', name: 'A dies at second', value: 5, list: [1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 5.5, 6, 6.5, 7, 7.5, 8] }, { kind: 'dial', id: 'copy', name: 'A copy arrives after', value: 1, list: [1, 2, 3], show: (n) => `${n} s` }],
        check(q) {
          const s = run(q), d = s.apart(0, 1); if (!d.length) return { ok: 'same', said: `Everything on A was copied before it died. So its ${s.nodes[1].log.length} orders are the same as those of B.` };
          const k = d[0] - 1, a = s.nodes[0].log[k], b = s.nodes[1].log[k]; return { ok: 'broken', said: `Number ${k + 1} is ${a.name} on A and ${b.name} on B. A only asked for what comes after ${k + 1}, so it never found out. Both lists have ${s.nodes[1].log.length} orders, and nobody sees an error.` };
        },
        watch: (q) => `A dies at second ${q.at}. An order is on B ${secs(q.copy)} after it is on A.`,
        hint: 'B must not have the last order of A. Then B gives the same number to somebody else. When does A have to die for that?', breaks: { at: 3, copy: 1 },
        why: 'A number says how long a list is, not what is in it. So A first has to find the last place where both lists are the same, drop everything after it, and copy from there. PostgreSQL has the tool pg_rewind for that, and MongoDB calls it a rollback.',
      },
      stand(q) { st.open(plan(q, { visits: null, sketch: 1 }), () => {}); },
      trial(q, instant) { st.play(plan(q, { pace: 1.9 }), { live: flow, until: over, secs: 1 }, instant); },
      draw,
    };

    /* a crown, k: 0..1 how much of it is there. It drops in, and it falls off */
    const crown = (p, x, y, z, k, up) => p.raw((g) => {
      if (k < .02) return; const e = up ? outBack(k) : k; g.globalAlpha = Math.min(1, k * 1.8); g.translate(x + (up ? 0 : (1 - k) * 26 * z), y + (up ? (e - 1) * 26 * z : (1 - k) * 30 * z)); g.rotate(up ? 0 : (1 - k) * 1.5); g.scale(z, z); g.lineJoin = 'round';
      const shape = () => { g.beginPath(); g.moveTo(-15, 8); g.lineTo(-17, -7); g.lineTo(-8, 0); g.lineTo(0, -12); g.lineTo(8, 0); g.lineTo(17, -7); g.lineTo(15, 8); g.closePath(); }; shape(); g.strokeStyle = 'rgba(6,11,17,.92)'; g.lineWidth = 6; g.stroke(); const f = g.createLinearGradient(0, -12, 0, 9); f.addColorStop(0, '#FFE28A'); f.addColorStop(1, '#F0A91C'); g.fillStyle = f; g.fill(); g.strokeStyle = '#FFF1BF'; g.lineWidth = 1.3; g.stroke();
      g.fillStyle = '#B97808'; g.fillRect(-14.4, 4.4, 28.8, 2.4); g.fillStyle = '#FFF1BF'; for (const [u, w] of [[-17, -8.4], [0, -13.6], [17, -8.4]]) { g.beginPath(); g.arc(u, w, 2.3, 0, 7); g.fill(); }
    });

    function draw(p) {
      const x = st.x; if (!x) return; const s = x.sim, { w, h, slim: S } = p, mini = p.mini, t = small(p), plan = x.q && !mini, strip = plan ? (S ? 40 : 62) : 0;
      const top = mini ? 6 : S ? 18 : 30, rh = (h - top - strip - (mini ? 0 : 4)) / 3, Y = (i) => top + rh * (i + .5), cols = mini ? 9 : S ? 7 : 9, x0 = mini ? 46 : S ? 66 : 176, side = mini ? 34 : S ? 58 : 158, gap = mini ? 2.5 : S ? 2.5 : 6, bw = (w - x0 - side + gap) / cols - gap, bh = mini ? rh * .56 : S ? 27 : Math.min(48, rh * .42), mx = mini ? 20 : S ? 29 : 70, bus = mini ? 38 : S ? 60 : 132, px = w - side / 2 + (mini ? -3 : S ? 2 : 6), z = mini ? .42 : S ? .5 : rh < 110 ? .78 : .92, my = (i) => Y(i) + (mini ? 3 : S ? -3 : -8);
      const from = Math.max(1, x.front + (S || mini ? 1 : 2) - cols + 1), last = from + cols - 1, X = (n) => x0 + (n - from) * (bw + gap), mid = (n) => X(clamp(n, from, last)) + bw / 2, seen = (e) => e.n >= from && e.n <= last, end = X(last) + bw, d = doors(x), gone = new Set(s.lost()), clash = [], most = Math.min(last, Math.max(...s.nodes.map((n) => n.log.length)));
      for (let n = from; n <= last; n++) if (new Set(s.nodes.map((q) => q.log[n - 1]).filter(Boolean)).size > 1) clash.push(n);

      /* the shelves, and the numbers above them */
      p.raw((g) => s.nodes.forEach((n, i) => { g.fillStyle = n.up ? 'rgba(10,18,27,.62)' : 'rgba(10,18,27,.34)'; g.strokeStyle = 'rgba(125,137,148,.2)'; g.lineWidth = 1; g.beginPath(); g.roundRect(X(from) - (mini ? 2 : 5), Y(i) - bh / 2 - (mini ? 2 : 5), cols * (bw + gap) - gap + (mini ? 4 : 10), bh + (mini ? 4 : S ? 11 : 14), mini ? 3 : 7); g.fill(); g.stroke(); }));
      if (!mini) for (let n = from; n <= most; n++) p.word('n' + n, mid(n), top - (S ? 4 : 6) + (S ? 0 : 4), String(n), { size: S ? 14 : 16, weight: 700, align: 'center', color: clash.includes(n) ? CORAL : SUB });

      /* the signs of life: a pulse along the line, from every leader to everybody who can hear it */
      p.raw((g) => { g.strokeStyle = 'rgba(125,137,148,.34)'; g.lineWidth = mini ? 1.4 : 3; [0, 1].forEach((i) => { g.beginPath(); g.moveTo(bus, Y(i)); g.lineTo(bus, Y(i + 1)); g.stroke(); }); [0, 1, 2].forEach((i) => { g.beginPath(); g.moveTo(mx + 30 * z, Y(i)); g.lineTo(bus, Y(i)); g.stroke(); }); });
      for (const l of s.leaders()) for (const i of others(l.id)) if (s.reach(l.id, i) && s.nodes[i].up) { const u = (x.now * .85 + l.id * .3) % 1, a = Y(l.id), b = Y(i); if (u < .75) p.light(bus, lerp(a, b, ease(u / .75)), mini ? 5 : S ? 9 : 14, YELLOW, .9); }

      /* the lists. A copy on its way is already the box that will stand in the other row */
      for (const m of s.messages) if (m.kind === 'copy' && seen(m.entry) && !s.has(s.nodes[m.to], m.entry)) { const y = lerp(Y(m.from), Y(m.to), ease(1 - m.left / m.long)), free = s.nodes.every((n, i) => i === m.to || !n.log[m.entry.n - 1] || Math.abs(y - Y(i)) > bh * .8); p.cell(`${m.to}:${m.entry.id}`, X(m.entry.n), y - bh / 2, bw, bh, mini || !free ? '' : m.entry.name, { size: S ? 14 : 19, tint: ERA[(m.entry.term - 1) % 4], thick: mini ? 0 : S ? 2 : 4, r: mini ? 2 : S ? 4 : 6, stiff: 1600, heat: .5, from: { x: X(m.entry.n), y: Y(m.from) - bh / 2 } }); }
      s.nodes.forEach((n, i) => { for (const e of n.log) if (seen(e)) p.cell(`${i}:${e.id}`, X(e.n), Y(i) - bh / 2, bw, bh, mini ? '' : e.name, { size: S ? 14 : 19, tint: ERA[(e.term - 1) % 4], thick: mini ? 0 : S ? 2 : 4, r: mini ? 2 : S ? 4 : 6, dim: n.up ? 0 : .6, bad: gone.has(e) ? 1 : 0, out: [0, .6] }); });
      for (const f of x.fall) if (seen(f.e)) p.cell(`${f.i}:${f.e.id}`, X(f.e.n), Y(f.i) + bh / 2 + (mini ? 2 : S ? 9 : 13), bw, mini ? 6 : S ? 18 : 24, mini ? '' : f.e.name, { size: S ? 14 : 15, bad: 1, dash: 1, thick: 0, r: 4, out: [0, 1.6], stiff: 90 });
      if (!mini) s.nodes.forEach((n, i) => {
        const out = x.fall.filter((f) => f.i === i), f = out.find((f) => seen(f.e)), over = n.log.length - last, y = Y(i) - bh / 2 - (S ? 7 : 11); if (f && X(f.e.n) - X(from) > p.text('thrown away', t, 650)) p.word('fw' + i, X(f.e.n) - (S ? 6 : 10), Y(i) + bh / 2 + (S ? 23 : 30), 'thrown away', { size: t, weight: 650, align: 'right', color: CORAL }); else if (out.length) p.word('fo' + i, end, y, `${out.length} thrown away`, { size: t, weight: 650, align: 'right', color: CORAL });
        else if (over > 0) p.word('mo' + i, end, y, `${over} more`, { size: t, weight: 650, align: 'right', color: gone.has(n.log.at(-1)) ? CORAL : SUB }); if (n.log.length < from) p.word('sh' + i, X(from) + 6, Y(i) + t * .36, `its list ends at ${n.log.length}`, { size: t, color: SUB });
      });
      /* one number, two orders */
      p.raw((g) => { g.strokeStyle = css(CORAL); g.lineWidth = mini ? 1.4 : 2.4; for (const k of clash) s.nodes.forEach((n, i) => { if (!n.log[k - 1]) return; g.beginPath(); g.roundRect(X(k) - 2, Y(i) - bh / 2 - 2, bw + 4, bh + (mini ? 4 : S ? 6 : 8), mini ? 3 : 7); g.stroke(); }); });

      /* the broken cable */
      [0, 1].forEach((i) => { if (x.split[i] > .02) { const y = Y(i) + rh / 2 + (S ? 4 : 6), k = ease(x.split[i]); crack(p, [[0, y], [w * k, y]]); } });

      /* the machines: who leads, who copies, and how long it has been quiet */
      s.nodes.forEach((n, i) => {
        const off = lone(s) === i, busy = n.up && n.frozen > 0, state = !n.up ? 'dead' : busy ? 'busy' : n.lead ? 'leads' : off ? 'cut off' : s.leaders().some((l) => s.reach(l.id, i)) ? 'copies' : 'waits', wrong = !n.up || busy;
        unit(p, 'm' + i, 'db', mx, my(i), { z, off: n.up ? 0 : 1, act: busy ? 1 : n.up ? .35 : 0, hot: busy ? 1 : 0, on: n.lead && n.up && !busy ? 1 : 0, bad: wrong ? 1 : 0, name: mini ? '' : S || plan ? `${M(i)} ${state}` : M(i), sub: S || plan ? '' : state, max: S ? 58 : undefined }); crown(p, mx, my(i) - (mini ? 14 : S ? 23 : 47 * z), mini ? .5 : S ? .62 : 1.05, x.crown[i], n.up && n.lead);
        const q = s.silence(i), limit = n.lead ? s.limit : s.patience; if (mini || !n.up || busy || q < 1.5 || (n.lead && !s.vote)) return; const y = Y(i) + bh / 2 + (S ? 11 : 17), a = X(from), b = S ? 74 : 190, k = clamp(q / limit), c = k > .7 ? CORAL : MILD;
        p.raw((g) => { g.fillStyle = 'rgba(125,137,148,.3)'; g.beginPath(); g.roundRect(a, y, b, S ? 5 : 7, 3); g.fill(); g.fillStyle = css(c); g.beginPath(); g.roundRect(a, y, Math.max(5, b * k), S ? 5 : 7, 3); g.fill(); }); p.word('q' + i, a + b + (S ? 6 : 10), y + (S ? 8 : 9), `${n.lead ? 'no answer' : 'no sign'} for ${Math.floor(q + 1e-6)} of ${Math.round(limit * 10) / 10} s`, { size: t, weight: 600, color: k > .7 ? [255, 176, 162] : PAPER });
      });

      /* the customers, and what they send */
      d.forEach((i, k) => unit(p, 'g' + k, 'people', px, Y(i) - (S || mini ? 0 : 6), { z: mini ? .42 : S ? .5 : .86, name: mini || S ? '' : d.length > 1 ? (k ? 'some' : 'the others') : 'customers', act: .4 }));
      if (x.phone && !mini) { const q = x.phone, pw = S ? 62 : 132, ph = S ? 66 : 88, a = w - pw - (S ? 2 : 14), y = Math.min(Y(2) - ph / 2 + (S ? 2 : 4), h - ph - 3); screen(p, 'ph', a, y, pw, ph, S ? 'Gil' : 'Gil\'s phone', [S ? `no. ${q.n}` : `order ${q.n}`, { t: q.shows ? (S ? q.shows : `from ${q.shows}`) : 'saved', color: q.shows ? CORAL : PAPER, weight: q.shows ? 700 : 500 }], { bad: q.shows ? 1 : 0 }); }
      const lane = mini ? 0 : S ? 12 : 15, words = (f) => (f.label && !mini ? p.text(String(f.label), S ? 14 : 14.5, 700) / 2 + 8 : 0), fon = [w - (S ? 34 : 84), Y(2) - (S ? 26 : 34)], door = (i, up) => [px - (mini ? 8 : S ? 12 : 34), Y(i) + (up ? -lane : lane)];
      const ways = (f) => { const i = +f.from[1], j = +f.to[1]; if (f.from[0] === 'm') return [[bus + words(f) + 6, Y(i)], [bus + words(f) + 6, Y(j)]]; const col = clamp(f.col || last, from, last); if (f.from[0] === 'b') return [[Math.min(X(col) + bw + words(f), door(j)[0] - words(f) + (S ? 6 : -14)), Y(i) + lane], f.to === 'f' ? fon : [door(j)[0] - words(f) + (S ? 10 : -6), Y(j) + lane]]; return [f.from === 'f' ? fon : door(i, 1), [mid(col), Y(j) - (f.u > .8 ? lane * (1 - f.u) * 5 : lane)]]; };
      for (const f of x.air) { const [a, b] = ways(f); parcel(p, arc(a, b, 0), f.u, f.label, f); }
      if (x.visits) for (const q of x.visits) if (q.name && !q.done && q.t - s.t < .7 * x.pace) { const u = clamp(1 - (q.t - s.t) / (.7 * x.pace)), [a, b] = ways({ from: 'p' + q.i, to: 'b' + q.i, col: s.nodes[q.i].log.length + 1, u, label: q.name }); parcel(p, arc(a, b, 0), u, q.name, {}); }
      if (plan) moments(p, x, h - strip, strip); spot = mini ? [] : [0, 1, 2].map((i) => ({ id: 'm' + i, label: `Machine ${M(i)}, ${!s.nodes[i].up ? 'dead' : s.nodes[i].lead ? 'leads' : 'copies'}`, x: Math.max(0, mx - 44 * z), y: my(i) - 40 * z, w: 88 * z, h: Math.min(rh - 4, 84 * z) }));
    }

    /* the mission: when orders come in, and when A dies */
    function moments(p, x, y0, h) {
      const s = x.sim, S = p.slim, t = small(p), a = S ? 66 : 176, b = p.w - (S ? 14 : 34), X = (u) => a + (b - a) * clamp((u + .5) / 9.5), y = y0 + (S ? 20 : 30), at = X(x.q.at) + (S ? 7 : 11);
      p.raw((g) => { g.fillStyle = 'rgba(7,12,18,.72)'; g.fillRect(0, y0, p.w, h); g.strokeStyle = 'rgba(125,137,148,.55)'; g.lineWidth = 2; g.beginPath(); g.moveTo(X(-.5), y); g.lineTo(X(9), y); g.stroke(); });
      p.word('mt', S ? 6 : 16, y0 + (S ? 13 : 20), 'Orders', { size: t, weight: 650, color: PAPER }); p.word('ms', S ? 6 : 16, y0 + h - (S ? 4 : 9), 'Second', { size: t, weight: 650, color: PAPER });
      for (let k = 0; k <= 9; k++) if (!S || k % 3 === 0) p.word('mk' + k, X(k), y0 + h - (S ? 4 : 9), String(k), { size: t, align: 'center', color: SUB }); for (const [k, name] of COME) p.word('mc' + k, X(k), y0 + (S ? 13 : 20), name, { size: S ? 14 : 16, weight: 650, align: 'center', color: k > x.q.at ? SUB : PAPER, a: k > x.q.at ? .55 : 1 });
      p.raw((g) => {
        for (const [k] of COME) { g.fillStyle = css(k > x.q.at ? [70, 82, 94] : [96, 214, 200]); g.beginPath(); g.arc(X(k), y, S ? 4 : 5.5, 0, 7); g.fill(); } if (!x.sketch && s.t > -.4 && s.t < 9) { g.strokeStyle = css(YELLOW); g.lineWidth = 2; g.beginPath(); g.moveTo(X(s.t), y0 + 2); g.lineTo(X(s.t), y0 + h - 2); g.stroke(); }
        const r = S ? 4.5 : 6.5; g.lineCap = 'round'; for (const [c, l] of [['rgba(6,11,17,.95)', 7], [css(CORAL), 3.2]]) { g.strokeStyle = c; g.lineWidth = l; g.beginPath(); g.moveTo(at - r, y - r); g.lineTo(at + r, y + r); g.moveTo(at + r, y - r); g.lineTo(at - r, y + r); g.stroke(); }
      });
    }
    return scene;
  },
};
