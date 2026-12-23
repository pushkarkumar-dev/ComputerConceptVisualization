/* Vector clocks: three servers, what happens on them, and what one event could know of another. Time runs to the right, a message is a
   slanted line. The labels, and the truth behind them, come from run/sims/clocks.js. The second picture is one stored cart in several versions. */
import { createStory, proves, badge, small } from '../kit.js';
import { clamp, lerp, css, line, YELLOW, BLUE, CORAL, PAPER, SUB } from '../pen.js';
import { machine } from '../machines.js';
import { NAME, run, past, truth, compare, pairs, wild, write, join, made, chain, listed } from '../sims/clocks.js';

const HUE = [[26, 112, 104], [104, 82, 168], [150, 96, 44]], SOFT = [[96, 214, 200], [193, 170, 255], [246, 186, 116]], FOOD = { milk: [72, 92, 114], bread: [128, 88, 40], eggs: [92, 104, 52] };
const clock = (s) => { s = Math.floor(s + 1e-6); return s < 0 ? `11:59:${60 + s}` : `12:00:${String(s).padStart(2, '0')}`; }, says = (v) => v.join(', '), list = (l) => (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' and ' + l.at(-1));
const event = (n) => `${n} event${n === 1 ? '' : 's'}`;

/* ---------- first picture: events and messages ---------- */
const SHOW = [{ at: 1, who: 0 }, { at: 2, who: 1 }, { at: 2.5, who: 2 }, { at: 3, who: 0, to: 1, secs: 1 }, { at: 6, who: 1, to: 2, secs: 1 }, { at: 7, who: 0 }], OFF = [0, -2, 0];
const dots = (o = {}) => ({ kind: 'dots', r: run(SHOW, { off: OFF }), by: 'wall', clock: 0, goal: 0, from: .4, to: 7.5, pick: [], since: 0, panel: 0, ...o });
const E = (x, id) => x.r.at[id], there = (x) => x.r.ev.filter((e) => e.at <= x.clock + 1e-6), choose = (...ids) => (x) => { x.pick = ids; x.since = x.t; x.panel = ids.length > 1 ? 1 : 0; x.ring('add'); };
function flow(x, dt) {
  if (x.clock >= x.goal) return; const a = x.clock; x.clock = Math.min(x.goal, a + dt * 1.2); const l = x.kind === 'cart' ? x.cards.map((c) => ({ at: c.t, who: c.lane, from: c.from })) : x.r.ev;
  for (const e of l) if (e.at > a && e.at <= x.clock) { if (e.from) x.ring('step', .35 + e.who * .22, 'bright'); else x.ring('step', .2 + e.who * .22); }
}
const to = (t, o = {}) => (x) => { Object.assign(x, o); x.goal = t; }, due = (x) => x.clock >= x.goal - 1e-9;
const seen = (e) => NAME.slice(0, 3).split('').map((_, k) => [...past(e).keys()].filter((q) => q.who === k).length);

/* ---------- second picture: versions of one cart ---------- */
/* B saves a cart, A and C get a copy, both change it, and both versions come back to B */
function shop({ start = ['milk'], anna = (l) => [...l, 'bread'], ben = (l) => [...l, 'eggs'], off = -2 } = {}) {
  const v0 = write(1, [], start, 1), a = write(0, [v0], anna(start), 5), c = write(2, [v0], ben(start), 6, off), all = write(1, [a, c], join([a, c]), 9), later = a.wall > c.wall ? a : c;
  return { v0, a, c, all, later, lost: later === a ? 'c2' : 'a2' };
}
const card = (k, t, lane, v, from = null) => ({ k, t, lane, v, from });
const film = (s, end) => [card('v0', .45, 1, s.v0), card('v0a', 1.45, 0, s.v0, 'v0'), card('v0c', 1.45, 2, s.v0, 'v0'), card('a', 2.5, 0, s.a), card('c', 3, 2, s.c), card('a2', 3.95, 1, s.a, 'a'), card('c2', 4.95, 1, s.c, 'c'), card('end', 5.95, 1, end)];
const cart = (o = {}, x = {}) => { const s = shop(o); return { kind: 'cart', s, cards: film(s, s.later), by: 'wall', who: ['Anna', '', 'Ben'], off: [0, 0, o.off ?? -2], clock: 0, goal: 0, from: 0, to: 6.4, lost: '', pick: [], panel: 0, since: 0, lanes: 3, ...x }; };
const wins = (off) => (x) => { x.s = shop({ off }); x.off = [0, 0, off]; x.cards = film(x.s, x.s.later); x.lost = ''; x.keep = 0; x.clock = 5.2; x.goal = 6.1; };
const drop = (x) => { x.lost = x.s.lost; x.ring('off'); };

const CHAPTERS = [
  { name: 'Which came first?', hook: 'Three servers, three clocks, one message. What happened first?', start: () => dots(), live: flow, steps: [
    { t: 'Three clocks', s: 'Time runs to the right. Every server has a clock of its own, and A sends a message at 12:00:03.', do: [[0, to(3.55)]], until: due, is: (x) => clock(E(x, 'A2').wall) === '12:00:03' && E(x, 'A2').sent.at > x.clock },
    { t: 'It arrives', key: 1, bad: 1, s: 'At **12:00:02**. The clock of B is two seconds behind, so the message arrives before it was sent.', do: [[0, to(4.4)]], secs: 2, until: due, is: (x) => clock(E(x, 'B2').wall) === '12:00:02' && E(x, 'B2').wall < E(x, 'A2').wall && OFF[1] === -2,
      ask: { q: 'The message left at 12:00:03 and needs one second. What does the clock of B say when it arrives?', options: [{ t: '12:00:04', no: 'only if both clocks agree' }, { t: '12:00:03', no: 'then it would need no time at all' }, { t: '12:00:02' }], right: () => ['12:00:04', '12:00:03', '12:00:02'].indexOf(clock(run(SHOW, { off: OFF }).at.B2.wall)) } },
    { t: 'Count instead', s: 'Leslie Lamport’s idea from 1978: forget the time and count. Every event is one more than the one before.', do: [[0, to(3.55, { by: 'count', clock: .3 })]], until: due, is: (x) => E(x, 'A2').one === 2 && E(x, 'B1').one === 1 },
    { t: 'The number travels', s: 'The message brings a 2, and B stands at 1. It takes the larger one and adds one: **3**.', do: [[0, to(4.4)]], secs: 2, until: due, is: (x) => E(x, 'B2').one === 3 && E(x, 'B1').one === 1 && E(x, 'A2').one === 2 },
    { t: 'Always larger', s: 'Along every message the number grows. Whatever could be the cause has the smaller number.', do: [[0, to(7.4)]], until: due, is: (x) => x.r.ev.every((b) => [...past(b).keys()].every((a) => a === b || a.one < b.one)) && there(x).length === x.r.ev.length },
    { t: 'Smaller, so earlier?', key: 1, s: 'B3. No message connects them, so the two numbers say nothing about the order.', do: [[.2, choose('A3', 'B3')]], secs: 2, is: (x) => E(x, 'A3').one === 3 && E(x, 'B3').one === 4 && E(x, 'B3').at < E(x, 'A3').at && truth(E(x, 'A3'), E(x, 'B3')) === 'apart',
      ask: { q: 'A3 has the number 3, and B3 has the number 4. Which of the two really happened first?', options: [{ t: 'A3', no: 'a smaller number is no proof' }, { t: 'B3' }], right: () => { const r = run(SHOW).at; return r.A3.at < r.B3.at ? 0 : 1; } } },
  ] },
  { name: 'A number for each server', hook: 'One number hides too much. What if every event carries three?', start: () => dots({ by: 'vec' }), live: flow, steps: [
    { t: 'Three places', s: 'Now every event has three numbers, one place for each server. It adds one in its own place.', do: [[0, to(3.55)]], until: due, is: (x) => says(E(x, 'A2').vec) === '2, 0, 0' && says(E(x, 'B1').vec) === '0, 1, 0' && says(E(x, 'C1').vec) === '0, 0, 1' },
    { t: 'Place by place', s: 'The message brings 2, 0, 0. B takes the larger number in each place, then adds one for itself.', do: [[0, to(4.4)]], secs: 2, until: due, is: (x) => says(E(x, 'B2').vec) === '2, 2, 0' },
    { t: 'What B2 knows', key: 1, s: '**2, 2, 0** is what B2 knows: two events of A, two of B with itself, and none of C.', do: [[.2, choose('B2')]], secs: 2.6, is: (x) => says(seen(E(x, 'B2'))) === '2, 2, 0' && says(E(x, 'B2').vec) === '2, 2, 0' },
    { t: 'Passed on', s: 'A never wrote to C. But B passed on what it knew, so C2 counts two events of A as well.', do: [[0, (x) => { x.pick = []; x.goal = 7.4; }], [3.2, choose('C2')]], secs: 5.4, until: due, is: (x) => E(x, 'C2').vec[0] === 2 && says(seen(E(x, 'C2'))) === says(E(x, 'C2').vec) && !x.r.ev.some((e) => e.who === 2 && e.from?.who === 0) },
    { t: 'Neither was first', key: 1, s: 'Neither. Each is larger in one place, so they happened **at the same time**: no one could know of the other.', do: [[.2, choose('A3', 'B3')]], secs: 2, is: (x) => compare(E(x, 'A3').vec, E(x, 'B3').vec) === 'apart' && says(E(x, 'A3').vec) === '3, 0, 0' && says(E(x, 'B3').vec) === '2, 3, 0',
      ask: { q: 'A3 says 3, 0, 0 and B3 says 2, 3, 0. Which one could know of the other?', options: [{ t: 'B3 knows of A3', no: 'it has seen two events of A, not three' }, { t: 'A3 knows of B3', no: 'it has seen no event of B' }, { t: 'Neither' }], right: () => { const r = run(SHOW).at; return ['before', 'after', 'apart'].indexOf(compare(r.A3.vec, r.B3.vec)); } } },
  ] },
  { name: 'One cart, two versions', hook: 'Two servers change the same cart. Which version do you keep?', start: () => cart(), live: flow, steps: [
    { t: 'Three copies', s: 'B saves a cart with milk. A and C each get a copy.', do: [[0, to(1.75)]], secs: 2, until: due, is: (x) => says(x.s.v0.items) === 'milk' },
    { t: 'Two changes', s: 'Anna adds bread on A. A second later Ben adds eggs on C. Neither has heard of the other.', do: [[0, to(3.3)]], secs: 2.2, until: due, is: (x) => x.s.c.at - x.s.a.at === 1 && truthOf(x.s.a, x.s.c) === 'apart' },
    { t: 'The later one wins', key: 1, bad: 1, s: 'Milk and bread. Ben was later, but his clock is behind. The eggs are gone, and nobody is told.', do: [[0, to(5.3)], [2.6, drop], [3.2, to(6.1)]], until: due, is: (x) => says(x.s.later.items) === 'milk, bread' && x.s.c.at > x.s.a.at && x.lost === 'c2',
      ask: { q: 'B keeps the version with the later time on it. The clock of C is two seconds behind. What is left in the cart?', options: [{ t: 'Milk, bread and eggs', no: 'it keeps one version and joins nothing' }, { t: 'Milk and eggs', no: 'Ben was later, but his clock says earlier' }, { t: 'Milk and bread' }], right: () => ['milk, bread, eggs', 'milk, eggs', 'milk, bread'].indexOf(says(shop({ off: -2 }).later.items)) } },
    { t: 'With perfect clocks', bad: 1, s: 'With perfect clocks it is the bread that is lost. A time cannot tell you that **both** are new.', do: [[0, wins(0)], [.5, drop]], secs: 2.4, until: due, is: (x) => says(x.s.later.items) === 'milk, eggs' && x.lost === 'a2' && !x.off[2] },
    { t: 'The numbers see it', key: 1, s: '1, 1, 0 and 0, 1, 1: each is larger in one place. Neither knows of the other, so B keeps **both**.', do: [[0, (x) => { x.by = 'vec'; x.lost = ''; x.keep = 1; x.clock = x.goal = 5.3; }], [.5, (x) => { x.panel = 1; x.pick = ['a2', 'c2']; x.since = x.t; x.ring('hit'); }]], secs: 2.4, is: (x) => says(x.s.a.vec) === '1, 1, 0' && says(x.s.c.vec) === '0, 1, 1' && compare(x.s.a.vec, x.s.c.vec) === 'apart' },
    { t: 'Joined', s: 'The shop joins them and saves: 1, 2, 1. This version knows both, so it may replace both.', do: [[0, (x) => { x.cards = film(x.s, x.s.all); x.goal = 6.1; }]], secs: 2, until: due, is: (x) => says(x.s.all.vec) === '1, 2, 1' && says(x.s.all.items) === 'milk, bread, eggs' && compare(x.s.a.vec, x.s.all.vec) === 'before' && compare(x.s.c.vec, x.s.all.vec) === 'before' },
  ] },
  { name: 'What it costs', hook: 'No change gets lost any more. So what is the price?', start: () => cart({ start: ['milk', 'eggs'], ben: (l) => l.filter((i) => i !== 'milk'), off: 0 }, { by: 'vec', keep: 1 }), live: flow, steps: [
    { t: 'Ben takes the milk out', s: 'Another cart. Anna adds bread on A, and Ben takes the milk **out** on C, before they hear of each other.', do: [[0, to(3.3, { clock: .5 })]], secs: 2.4, until: due, is: (x) => !x.s.c.items.includes('milk') && x.s.a.items.includes('milk') && truthOf(x.s.a, x.s.c) === 'apart' },
    { t: 'It is back', key: 1, bad: 1, s: 'No. A still had it, and a cart does not say what was taken out. So the milk is **back**.', do: [[0, (x) => { x.cards = film(x.s, x.s.all); x.goal = 6.1; }], [2.9, (x) => { x.again = 'milk'; x.ring('no'); }]], secs: 3.6, until: due, is: (x) => x.s.all.items.includes('milk') && !x.s.c.items.includes('milk'),
      ask: { q: 'Both versions meet, and the shop joins them. Is the milk still gone?', options: [{ t: 'Yes, Ben took it out', no: 'that is only true for his version' }, { t: 'No' }], right: () => { const s = shop({ start: ['milk', 'eggs'], ben: (l) => l.filter((i) => i !== 'milk') }); return s.all.items.includes('milk') ? 1 : 0; } } },
    { t: 'A place for each server', s: 'Every server that writes needs a place. After 12 servers, each version of the cart carries 12 numbers.', do: [[0, (x) => { x.kind = 'long'; x.count = 1; x.most = Infinity; x.panel = 0; }], ...Array.from({ length: 11 }, (_, k) => [.4 + k * .22, (x) => { x.count = k + 2; x.ring('step', k / 12, 'soft'); }])], secs: 3.6, is: (x) => chain(x.count, x.most).at(-1).length === 12 },
    { t: 'The oldest is dropped', key: 1, s: 'Amazon’s Dynamo cut the list at about ten. Then even the very first version looks like a conflict.', do: [[.4, (x) => { x.most = 10; x.ring('off'); }], [1.5, (x) => { x.first = 1; x.ring('no'); }]], secs: 2.8, is: (x) => { const l = chain(12, 10); return compare(listed(l[0]), listed(l.at(-1))) === 'apart' && compare(listed(chain(12)[0]), listed(chain(12).at(-1))) === 'before'; } },
  ] },
];
function truthOf(a, b) { return made(b, a) ? 'before' : made(a, b) ? 'after' : 'apart'; }
export const story = proves(CHAPTERS);

/* ---------- the mission: one number is enough ---------- */
/* Anna writes on A in second 1. The copy needs a while to B, and Ben writes on B when he likes. B keeps the version with the larger number, and with equal numbers its own */
export function race({ late, ben }) {
  const v0 = write(1, [], ['milk'], 0), a = write(0, [v0], ['milk', 'bread'], 1), here = 1 + late <= ben, base = here ? a : v0, b = write(1, [base], [...base.items, 'eggs'], ben), kept = a.one > b.one ? a : b, lost = kept === a ? b : a;
  return { v0, a, b, here, kept, lost, wrong: !made(kept, lost) };
}
const duel = (q) => {
  const r = race(q), l = [card('v0a', .45, 0, r.v0), card('v0', .45, 1, r.v0), card('a', 1.6, 0, r.a)]; if (r.here) l.push(card('a2', 2.8, 1, r.a, 'a'), card('b', 4, 1, r.b), card('end', 5.4, 1, r.kept)); else l.push(card('b', 2.8, 1, r.b), card('a2', 4, 1, r.a, 'a'), card('end', 5.4, 1, r.kept));
  return { kind: 'cart', s: r, cards: l, by: 'count', who: ['Anna', 'Ben'], off: [0, 0], clock: .5, goal: .5, from: 0, to: 5.9, lost: '', pick: [], panel: 0, since: 0, lanes: 2 };
};

/* ---------- the scene ---------- */
export default {
  id: 'vector-clocks', rule: 'One number for each server tells you what could know of what.', made: 'A simulation. A message takes a second here, and milliseconds in a real network',
  create({ ring, mini }) {
    const st = createStory(CHAPTERS, { ring }); let v = { talk: 3, off: -2, by: 'vec' }, seed = 5, more = [], spot = [];
    const open = () => { const l = [...wild(seed, v.talk), ...more], end = Math.max(9, ...l.map((h) => h.at + (h.secs || 0))), x = dots({ r: run(l, { off: [0, v.off, 0] }), by: v.by, clock: end + .4, goal: end + .4, from: end - 8.4, to: end + .4 }); return x; };
    /* a pair worth a look: at the same time, although the smaller number stands further right */
    const worth = (x) => { const l = x.r.ev.filter((e) => e.at >= x.from), all = l.flatMap((a) => l.map((b) => [a, b])), f = all.find(([a, b]) => a.one < b.one && a.at > b.at && truth(a, b) === 'apart' && b.n > 1) || all.find(([a, b]) => a !== b && truth(a, b) === 'apart') || all.find(([a, b]) => a !== b); return f.map((e) => e.id); };
    const begin = (keep) => { const old = keep ? st.x?.pick : null, x = open(); st.open(x, () => {}); const ids = old?.length && old.every((i) => x.r.at[i]) ? old : worth(x); x.pick = ids; x.panel = ids.length > 1 ? 1 : 0; x.since = 0; };
    if (mini) { const l = []; for (let k = 0; k < 12; k++) for (const h of wild(k * 7 + 3, 4, { most: 7, each: 2 })) l.push({ ...h, at: h.at * .8 + k * 6.4, ...(h.secs ? { secs: h.secs * .8 } : {}) }); const r = run(l); st.open(dots({ r, by: 'none', clock: 6, goal: 1e9 }), (x, dt) => { x.clock += dt * 1.05; if (x.clock > 74) x.clock = 6; x.from = x.clock - 5.6; x.to = x.clock + .5; const n = Math.floor(x.clock / 3.4); if (n !== x.turn) { x.turn = n; const e = there(x).filter((q) => q.at < x.clock - .2).sort((a, b) => past(b).size - past(a).size || b.at - a.at).slice(0, 6).sort((a, b) => b.at - a.at)[0]; if (e) { x.pick = [e.id]; x.since = x.t; } } }); }
    const known = (e) => `${event(e.vec[0])} of A, ${e.vec[1]} of B and ${e.vec[2]} of C`;
    const scene = {
      chapters: st.chapters, follow: st.follow, tick: st.tick, get rest() { return st.rest; }, close: 'One number gives everything an order, true or not. A number for each server tells you when there is none.',
      facts: () => { const x = st.x; if (x.kind === 'long') return [['Servers that wrote', x.count], ['Numbers to carry', chain(x.count, x.most).at(-1).length]]; if (x.kind === 'cart') { const l = x.cards.filter((c) => c.t <= x.clock), end = l.find((c) => c.k === 'end'); return [['Versions so far', new Set(l.map((c) => c.v)).size], ['In the cart', end ? end.v.items.length : Math.max(1, ...l.map((c) => c.v.items.length))]]; } const l = there(x); return [['Events', l.length], ['Messages', l.filter((e) => e.from).length]]; },

      lead: 'Press one dot to see what it could know of. Press a second one to compare the two.',
      knobs: [
        { kind: 'dial', id: 'talk', name: 'Messages', value: 3, list: [0, 1, 2, 3, 4, 5, 6] },
        { kind: 'dial', id: 'off', name: 'Clock of B', value: -2, list: [-4, -3, -2, -1, 0, 1, 2, 3, 4], show: (n) => (n ? `${Math.abs(n)} s ${n < 0 ? 'behind' : 'ahead'}` : 'right') },
        { kind: 'pick', id: 'by', name: 'Compare by', value: 'vec', options: [['wall', 'the time'], ['count', 'one number'], ['vec', 'three numbers']] },
        { kind: 'do', id: 'pair', name: 'Another pair', what: 'two events that are hard to order' }, { kind: 'do', id: 'new', name: 'Another run', what: 'other events, same settings' },
      ],
      free(x) { v = { ...x }; seed = 5; more = []; begin(); }, set(x, id) { v = { ...x }; if (id === 'talk') more = []; begin(id !== 'talk'); },
      press(id) {
        const x = st.x; if (id === 'new') { seed++; more = []; begin(); return undefined; }
        if (id === 'pair') { const l = x.r.ev.filter((e) => e.at >= x.from), all = l.flatMap((a, i) => l.slice(i + 1).filter((b) => b.who !== a.who).map((b) => [a.id, b.id])); x.turn = ((x.turn ?? -1) + 7) % all.length; choose(...all[x.turn])(x); return undefined; }
        if (id[0] === 'S') {
          const w = +id[1], last = x.r.ev.filter((e) => e.who === w).at(-1), add = (h) => () => { const at = Math.max(...st.x.r.ev.map((e) => e.at)) + 1; more.push({ at, who: w, ...h }); const y = open(); st.open(y, () => {}); const e = y.r.ev.at(-1); choose(e.id)(y); };
          return { name: `Server ${NAME[w]}`, what: last ? `It has seen ${known(last)}.` : 'Nothing has happened here yet.', acts: [['Something happens here', add({})], ...[0, 1, 2].filter((k) => k !== w).map((k) => [`Send a message to ${NAME[k]}`, add({ to: k, secs: 1 })])] };
        }
        choose(...(x.pick.length === 1 && x.pick[0] !== id ? [x.pick[0], id] : [id]))(x); return undefined;
      },
      tell() {
        const x = st.x, [a, b] = x.pick.map((i) => E(x, i)); if (!b) return { text: `${a.id} says ${says(a.vec)}. It knows ${known(a)}, itself included. Now press a second dot.`, acts: [['Pick one for me', (d) => { scene.press('pair'); }]] };
        const t = truth(a, b), first = t === 'before' ? a : t === 'after' ? b : null, other = first === a ? b : a, truly = first ? `${first.id} could influence ${other.id}` : 'neither could know of the other', key = v.by === 'wall' ? 'wall' : 'one', p = a[key], q = b[key], mine = v.by === 'wall' ? [clock(p), clock(q)] : [p, q];
        if (v.by === 'vec') return { text: first ? `**${first.id} came before ${other.id}.** ${says(first.vec)} is nowhere larger than ${says(other.vec)}.` : `**At the same time.** ${says(a.vec)} and ${says(b.vec)}: each is larger in one place, so neither could know of the other.`, acts: first ? [['Another pair', () => { scene.press('pair'); }]] : [['By the time?', (d) => d.put('by', 'wall')], ['By one number?', (d) => d.put('by', 'count')]] };
        const say = p === q ? null : p < q ? a : b, right = say === first, name = v.by === 'wall' ? 'time' : 'number';
        return { text: `${a.id} has the ${name} ${mine[0]}, ${b.id} has ${mine[1]}. ${say ? `So ${say.id} seems to be first.` : 'Both are the same.'} ${right ? (first ? `That is right: ${truly}.` : `That is right, ${truly}.`) : `But ${truly}.`}`, bad: !right, acts: [['By three numbers', (d) => d.put('by', 'vec')], ...(v.by === 'wall' && v.off ? [['Fix the clock', (d) => d.put('off', 0)]] : [])] };
      },
      meters() { const o = pairs(st.x.r); return [['Pairs of events', o.all], ['At the same time', o.apart], ['Clocks have it backwards', o.wall, o.wall > 0], ['One number misleads', o.one, o.one > 0]]; },
      spots: () => spot,

      mission: {
        name: 'One number is enough', say: 'A number for each server is a lot to carry, so somebody wants to keep only one.', tempt: 'Every write takes the largest number it has seen and adds one. So the version with the larger number is newer. Keep that one and throw the other away.', goal: 'Find a run in which the store throws away a change that nobody has replaced.',
        knobs: [{ kind: 'dial', id: 'late', name: 'The copy reaches B after', value: 1, list: [.5, 1, 2, 3, 4, 5, 6], show: (n) => `${n} s` }, { kind: 'dial', id: 'ben', name: 'Ben writes in second', value: 4, list: [2, 3, 4, 5, 6] }],
        check(q) { const r = race(q); return r.wrong ? { ok: 'broken', said: `Ben wrote before the copy was there. ${r.a.one === r.b.one ? `Both versions carry the number ${r.a.one}` : `The numbers are ${r.a.one} and ${r.b.one}`}, B keeps its own, and the ${r.lost === r.a ? 'bread is' : 'eggs are'} gone.` } : { ok: 'same', said: `Ben’s server had seen the bread. His version has the larger number, ${r.kept.one}, and holds everything.` }; },
        watch: (q) => `Anna writes on A in second 1, the copy needs ${q.late} s to B. Ben writes on B in second ${q.ben}.`,
        hint: 'A number only grows over what a server has already seen. What if Ben has not seen the bread yet?',
        why: 'One number always gives an answer, even when there is none. A number for each server would say 1, 1 against 0, 2: each is larger in one place. Then the store keeps both and lets the shop join them.', breaks: { late: 5 },
      },
      stand(q) { st.open(duel(q), () => {}); }, trial(q, instant) { const x = duel(q); st.play(x, { live: flow, do: [[0, to(4.4)], [3.9, (y) => { if (y.s.wrong) drop2(y); }], [4.4, to(5.5)]], secs: 5.6, until: due }, instant); },
      draw(p) { const x = st.x; if (!x) return; if (x.kind === 'cart') carts(p, x); else if (x.kind === 'long') long(p, x); else events(p, x); },
    };
    const drop2 = (x) => { x.lost = x.s.lost === x.s.a ? 'a2' : 'b'; x.ring('off'); };

    /* ---------- the drawing: a head for each server ---------- */
    function head(p, x, i, y, wide, under, tint = SUB) {
      const S = p.slim; if (p.mini) return; if (S) { p.word('hd' + i, 3, y + 6, NAME[i], { size: 17, weight: 750, color: SOFT[i] }); return; }
      p.raw((g) => { g.translate(wide / 2 + 9, y + 8); g.scale(.66, .66); machine(g, 'app', 0, 0, { t: p.t, act: .4, pulse: 0, off: 0, fill: 0, hot: 0 }); }); p.word('hd' + i, 10, y + 3, NAME[i], { size: 23, weight: 750, color: SOFT[i] }); if (under) p.word('hu' + i, wide / 2 + 4, y + 41, under, { size: 15, align: 'center', color: tint, weight: 600, max: wide + 6 });
    }
    /* two lists of numbers under each other, the larger one of every place lights up */
    function versus(p, A, B, y, ph, verdict, tint = PAPER) {
      const S = p.slim, cw = S ? 27 : 46, ch = S ? 22 : 32, gap = S ? 3 : 5, n = A.vec.length, words = p.text(verdict, S ? 14 : 18, 700), all = (S ? 26 : 62) + n * (cw + gap) + (S ? 8 : 26) + words, x0 = Math.max(S ? 4 : 20, (p.w - all) / 2), y0 = y + (ph - ch * 2 - gap) / 2;
      [A, B].forEach((q, r) => { const z = r ? A : B, cy = y0 + r * (ch + gap); p.word('vn' + r, x0, cy + ch / 2 + 5, q.name, { size: S ? 14 : 17, weight: 700, color: PAPER, max: S ? 24 : 58 }); q.vec.forEach((t, k) => p.cell(`v${r}${k}`, x0 + (S ? 26 : 62) + k * (cw + gap), cy, cw, ch, t, { size: S ? 15 : 19, tint: HUE[k], warm: t > z.vec[k] ? 1 : 0, dim: t < z.vec[k] ? .55 : 0, thick: S ? 2 : 3 })); });
      p.word('vv', x0 + (S ? 26 : 62) + n * (cw + gap) + (S ? 8 : 26), y0 + ch + gap / 2 + 6, verdict, { size: S ? 14 : 18, weight: 700, color: tint });
    }

    function events(p, x) {
      const { w, h, slim: S } = p, M = p.mini, ph = M || !x.panel || x.by !== 'vec' ? 0 : S ? 54 : 92, wide = M ? 0 : S ? 20 : 96, r = M ? 7 : S ? 11.5 : 22, lab = M ? 5 : S ? 20 : 36, y0 = (M ? 5 : S ? 3 : 14) + lab + r, y2 = h - ph - (M ? 5 : S ? 3 : 14) - lab - r, Y = (i) => lerp(y0, y2, i / 2), a = wide + r + (S ? 3 : 12), b = w - r - (M ? 2 : S ? 9 : 26), X = (t) => a + (t - x.from) / (x.to - x.from) * (b - a), cw = Math.min(30, ((b - a) / (x.to - x.from) - 5) / 3);
      const l = there(x).filter((e) => X(e.at) > a - r * (M ? 3 : .6)), [one, two] = x.pick.map((i) => E(x, i)), back = one && !two ? past(one) : null, lit = (e) => back && back.has(e) && x.t - x.since > back.get(e) * .3, at = (e) => { const c = p.at('e' + e.id); return c ? [c.x, c.y] : [X(e.at), Y(e.who)]; }, sec = small(p);
      /* the servers and their time */
      for (let i = 0; i < 3; i++) { const own = l.filter((e) => e.who === i).at(-1), now = x.clock + (x.kind === 'dots' ? OFF[i] * (x.by === 'wall') : 0); p.bar('lane' + i, M ? 0 : wide, Y(i) - (M ? 1 : 1.5), w - (M ? 0 : wide + (S ? 2 : 8)), M ? 2 : 3, { color: HUE[i].map((c) => c * .8), r: 2 }); head(p, x, i, Y(i), wide, x.by === 'wall' ? clock(x.clock + (x.r.ev.find((e) => e.who === i) ? x.r.ev.find((e) => e.who === i).wall - x.r.ev.find((e) => e.who === i).at : 0)) : x.by === 'count' ? `stands at ${own?.one || 0}` : says(own?.vec || [0, 0, 0]), x.by === 'wall' && i === 1 && now !== x.clock ? CORAL : SUB); }
      if (x.clock < x.to - .1 && !M) p.raw((g) => { g.strokeStyle = css(YELLOW, .5); g.lineWidth = 1.6; g.beginPath(); g.moveTo(X(x.clock), 3); g.lineTo(X(x.clock), h - ph - 3); g.stroke(); });
      /* messages: the line grows while the message is on its way, and it is exactly at the time that is now */
      for (const e of x.r.ev) { const s = e.from; if (!s || s.at > x.clock || X(e.at) < a - r) continue; const u = clamp((x.clock - s.at) / (e.at - s.at)), A = [X(s.at), Y(s.who)], B = [X(e.at), Y(e.who)], d = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, q = u < 1 ? u : 1 - (r + 3) / d, hot = lit(e) && lit(s); p.edge('m' + e.id, A[0], A[1], lerp(A[0], B[0], q), lerp(A[1], B[1], q), { stiff: 900, arrow: u >= 1 && !M, width: M ? 1.4 : 2.2, tint: hot ? BLUE : [132, 148, 164], dim: back && !hot ? .7 : 0 }); }
      if (two && x.by === 'vec' && truth(one, two) === 'apart') p.edge('vs', ...at(one), ...at(two), { dash: 1, warm: 1, width: 1.4 });
      /* how many events of each server have lit up: the numbers it carries */
      if (back && !M && x.clock < lerp(x.from, x.to, .62)) for (let i = 0; i < 3; i++) { const tx = lerp(X(x.clock), w, .5); p.num('k' + i, tx, Y(i) - (S ? 5 : 9), l.filter((e) => e.who === i && lit(e)).length, { size: S ? 30 : 58, align: 'right', color: SOFT[i], stiff: 900 }); p.word('kw' + i, tx + (S ? 6 : 12), Y(i) - (S ? 5 : 9), `of ${NAME[i]}`, { size: S ? 15 : 21, color: PAPER, weight: 650 }); }
      /* labels stand on the side where no message comes in */
      for (const e of l) {
        const on = e === one || e === two, near = e.from || e.sent, up = e.who === 0 || (e.who === 1 && !!near && near.who === 2), cx = X(e.at), cy = Y(e.who), ly = up ? cy - r - (S ? 7 : 9) : cy + r + (S ? 17 : 24), dim = (back && !lit(e)) || (two && !on) ? 1 : 0, wrong = x.by === 'wall' && e.from && e.wall <= e.from.wall, age = x.clock - e.at;
        p.disc('e' + e.id, cx, cy, r, M ? '' : e.id, { from: { r: r * .3 }, stiff: 300, tint: HUE[e.who], warm: on ? 1 : 0, heat: !on && lit(e) ? 1 : 0, dim: dim * .8, bad: wrong ? 1 : 0, size: S ? 14 : 19, weight: 750, thick: M ? 2 : S ? 2 : 4 }); if (M) continue;
        if (x.by === 'wall') p.word('t' + e.id, cx, ly, S && x.to - x.from > 7.5 ? clock(e.wall).slice(-3) : clock(e.wall), { size: S ? sec : 17, align: 'center', weight: 650, color: wrong ? CORAL : on ? YELLOW : PAPER }); else if (x.by === 'count') p.word('t' + e.id, cx, ly + (S ? 1 : up ? -1 : 3), e.one, { size: S ? 17 : 26, align: 'center', weight: 750, color: on ? YELLOW : PAPER });
        else if (S) e.vec.forEach((n, k) => p.word(`n${e.id}${k}`, cx + (k - 1) * 10.5, ly, n, { size: 14.5, align: 'center', weight: 750, color: on || (e.from && age < 1.4 && k === e.from.who) ? YELLOW : SOFT[k] }));
        else e.vec.forEach((n, k) => p.cell(`n${e.id}${k}`, cx + (k - 1.5) * cw, up ? cy - r - 34 : cy + r + 9, cw - 2, 25, n, { size: 17, weight: 750, r: 4, thick: 2, tint: HUE[k], warm: age < 1.5 && age < x.to && k === e.who && x.goal < 9 ? 1 : 0, heat: e.from && age < 1.5 && x.goal < 9 && k !== e.who && n === e.from.vec[k] && n > (e.prev?.vec[k] || 0) ? 1 : 0, dim: dim * .8 }));
      }
      /* what flows: messages on their way, and the light that runs from the past into the chosen event */
      for (const e of x.r.ev) { const s = e.from; if (!s || s.at > x.clock || e.at <= x.clock || X(e.at) < a) continue; const path = line([X(s.at), Y(s.who)], [X(e.at), Y(e.who)]), u = (x.clock - s.at) / (e.at - s.at); p.comet(path, u, BLUE, { r: M ? 8 : S ? 9 : 13, tail: .4 }); if (!M) { const [cx, cy] = path(u); badge(p, x.by === 'wall' ? `sent ${clock(s.wall)}` : x.by === 'count' ? `${s.one}` : says(s.vec), cx + (S ? 10 : 16), cy); } }
      if (back) for (const [e, d] of back) for (const s of [e.prev, e.from]) if (s && lit(s) && X(s.at) > a - r) p.comet(line(at(s), at(e)), (p.t * .62 + d * .33) % 1, BLUE, { r: M ? 6 : S ? 7 : 10, tail: .3, a: .9 });
      if (ph) { const t = compare(one.vec, two.vec); versus(p, { name: one.id, vec: one.vec }, { name: two.id, vec: two.vec }, h - ph, ph - (S ? 2 : 6), t === 'apart' ? 'at the same time' : t === 'before' ? `${one.id} came first` : `${two.id} came first`, YELLOW); }
      spot = M ? [] : [...l.map((e) => { const q = Math.max(r + 4, 14); return { id: e.id, label: `${e.id}: ${says(e.vec)}`, x: clamp(X(e.at) - q, 0, w - q * 2), y: Y(e.who) - q, w: q * 2, h: q * 2, round: 1 }; }), ...[0, 1, 2].map((i) => ({ id: 'S' + i, label: `Server ${NAME[i]}: add an event or send a message`, x: 0, y: Y(i) - (S ? 20 : 34), w: S ? 20 : wide - 8, h: S ? 40 : 82 }))];
    }

    function carts(p, x) {
      const { w, h, slim: S } = p, n = x.lanes, ph = S || !x.panel ? 0 : 92, wide = S ? 20 : 92, rows = Math.max(...x.cards.map((c) => c.v.items.length), 2), ih = S ? 18 : n === 2 ? 36 : 23, CW = S ? 47 : n === 2 ? 132 : 102, CH = rows * (ih + (S ? 1 : 3)) + (S ? 5 : 8), lab = S ? 17 : 31, rh = (h - ph - (S ? 2 : 14)) / n, Y = (i) => (S ? 1 : 7) + rh * (i + .5) - lab / 2, X = (t) => wide + (S ? 1 : 6) + CW / 2 + (t - .45) / (x.to - .95) * (w - wide - CW - (S ? 5 : 22)), C = Object.fromEntries(x.cards.map((c) => [c.k, c])), here = (k) => C[k] && C[k].t <= x.clock, end = here('end');
      for (let i = 0; i < n; i++) { p.bar('lane' + i, wide, Y(i) - 1.5, w - wide - (S ? 2 : 8), 3, { color: HUE[i].map((c) => c * .8), r: 2 }); head(p, x, i, Y(i), wide, x.who[i], PAPER); if (x.by === 'wall' && x.off[i] && !S) p.word('off' + i, 8, Y(i) + 58, `${-x.off[i]} s behind`, { size: 15, color: CORAL, weight: 600 }); }
      const box = (k) => [X(C[k].t), Y(C[k].lane)], cut = (A, B, under) => { const dx = B[0] - A[0], dy = B[1] - A[1]; return Math.min((CW / 2 + 4) / Math.max(1e-6, Math.abs(dx)), (CH / 2 + (under ? lab : 0) + 5) / Math.max(1e-6, Math.abs(dy))); };
      const way = (f, k) => { const A = box(f), B = box(k), o = cut(A, B, B[1] > A[1]), q = 1 - cut(A, B, B[1] < A[1]); p.edge('w' + f + k, lerp(A[0], B[0], o), lerp(A[1], B[1], o), lerp(A[0], B[0], q), lerp(A[1], B[1], q), { arrow: 1, width: S ? 1.6 : 2.2, tint: [132, 148, 164], bad: x.lost === k ? .8 : 0 }); };
      for (const c of x.cards) { if (c.from && here(c.k)) way(c.from, c.k); }
      if (end && C.end.v === x.s.all) { const A = box('c2'), B = box('end'); p.edge('j1', A[0] + CW / 2, A[1], B[0] - CW / 2, B[1], { warm: 1, width: 2 }); p.edge('j2', box('a2')[0] + CW / 2, A[1], A[0] - CW / 2, A[1], { warm: 1, width: 2 }); }
      for (const c of x.cards) {
        if (!here(c.k)) continue; const [cx, cy] = box(c.k), lost = x.lost === c.k, on = c.k === 'end' || (x.pick.includes(c.k) && !end), gone = (lost && end) || (end && c.k !== 'end' && c.lane === 1), L = cx - CW / 2, T = cy - CH / 2;
        p.plate('c' + c.k, L, T, CW, CH, { fill: [16, 26, 37], see: .97, r: S ? 6 : 9, warm: on ? 1 : 0, bad: lost ? 1 : 0, a: gone && !lost ? .8 : 1 }); c.v.items.forEach((t, k) => { const back = x.again === t && c.k === 'end'; p.cell(`i${c.k}${t}`, L + (S ? 3 : 5), T + (S ? 3 : 5) + k * (ih + (S ? 1 : 3)), CW - (S ? 6 : 10), ih, t, { size: S ? 14 : n === 2 ? 21 : 16.5, tint: FOOD[t], r: 4, thick: S ? 0 : 2, bad: back ? 1 : 0, dim: gone || lost ? .7 : 0, stiff: 500 }); });
        if (x.by === 'vec') c.v.vec.forEach((t, k) => (S ? p.word(`n${c.k}${k}`, cx + (k - 1) * 13, T + CH + 14, t, { size: 14.5, weight: 750, align: 'center', color: SOFT[k] }) : p.cell(`n${c.k}${k}`, cx - 44 + k * 30, T + CH + 6, 28, 23, t, { size: 15.5, weight: 750, r: 4, thick: 2, tint: HUE[k], warm: x.pick.includes(c.k) && !end && t > C[x.pick.find((q) => q !== c.k)].v.vec[k] ? 1 : 0, dim: gone ? .6 : 0 })));
        else p.word('l' + c.k, cx, T + CH + (S ? 14 : 21), x.by === 'count' ? (S ? `no. ${c.v.one}` : `number ${c.v.one}`) : S ? clock(c.v.wall).slice(-3) : clock(c.v.wall), { size: S ? 14 : n === 2 ? 18 : 15.5, align: 'center', weight: 650, color: lost ? CORAL : on ? YELLOW : PAPER });
        if (lost) { p.raw((g) => { g.strokeStyle = css(CORAL); g.lineWidth = S ? 2.4 : 4; g.lineCap = 'round'; g.beginPath(); g.moveTo(L + 6, T + 6); g.lineTo(L + CW - 6, T + CH - 6); g.moveTo(L + CW - 6, T + 6); g.lineTo(L + 6, T + CH - 6); g.stroke(); }); }
      }
      /* a copy on its way */
      for (const c of x.cards) { if (!c.from || here(c.k) || C[c.from].t > x.clock) continue; const A = box(c.from), B = box(c.k), u = clamp((x.clock - C[c.from].t) / (c.t - C[c.from].t)), path = line(A, B); p.comet(path, u, BLUE, { r: S ? 9 : 13, tail: .35 }); if (u > .34 && u < .82 && !S) { const [cx, cy] = path(u); badge(p, c.v.items.at(-1) === 'milk' || c.from === 'v0' ? 'copy' : says(c.v.items), cx, cy); } }
      if (ph) versus(p, { name: 'Anna', vec: x.s.a.vec }, { name: 'Ben', vec: x.s.c.vec }, h - ph, ph - 6, end ? `joined: ${says(x.s.all.vec)}` : 'at the same time: keep both', YELLOW);
      spot = [];
    }

    /* the list grows with every server that writes */
    function long(p, x) {
      const { w, h, slim: S } = p, l = chain(x.count, x.most).at(-1), per = S ? 6 : 12, cw = S ? (w - 16) / 6 - 5 : Math.min(62, (w - 40) / 12 - 7), ch = S ? 27 : 46, gap = S ? 5 : 7, x0 = (w - per * (cw + gap) + gap) / 2, top = S ? 46 : 104, put = (k) => [x0 + (k % per) * (cw + gap), top + Math.floor(k / per) * (ch + (S ? 27 : 32))];
      p.word('lt', S ? 6 : x0, S ? 22 : 62, S ? 'What the newest version carries' : 'What the newest version of the cart carries', { size: S ? 15 : 18, weight: 700, color: PAPER });
      for (const [k, c] of l) { const [cx, cy] = put(k); p.cell('g' + k, cx, cy, cw, ch, c, { size: S ? 16 : 21, weight: 750, tint: HUE[k % 3], warm: k === x.count - 1 && !x.first ? 1 : 0, sub: `S${k + 1}`, out: [0, 34], slow: 1, from: { y: cy - 16 }, thick: S ? 2 : 4 }); }
      if (x.most < 99) for (let k = 0; k < x.count - x.most; k++) { const [cx, cy] = put(k); p.cell('q' + k, cx, cy, cw, ch, '', { ghost: 1, tint: CORAL }); }
      if (x.first) {
        const y = S ? top + 2 * (ch + 27) + 8 : 268; p.word('ft', S ? 6 : x0, y, 'The very first version', { size: S ? 15 : 18, weight: 700, color: PAPER }); if (!S) for (let k = 1; k < 12; k++) p.cell('fg' + k, put(k)[0], y + 22, cw, ch, '', { ghost: 1 });
        p.cell('f0', x0, y + (S ? 9 : 22), cw, ch, 1, { size: S ? 16 : 21, weight: 750, tint: HUE[0], warm: 1, thick: S ? 2 : 4 });
        p.word('fv', S ? x0 + cw + 10 : w / 2, S ? y + 28 : y + ch + 56, S ? 'larger for S1: a conflict?' : 'Larger for S1, smaller for the others. So it looks like a conflict, and it is none.', { size: S ? 14 : 17, weight: 650, color: CORAL, align: S ? 'left' : 'center', max: S ? w - x0 - cw - 14 : w - 30 });
      } spot = [];
    }
    return scene;
  },
};
