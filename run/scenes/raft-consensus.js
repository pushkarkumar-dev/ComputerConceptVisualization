/* Five servers that keep one log. A real Raft runs in run/sims/raft.js; here its time is slowed down until you can see a message fly.
   A step does something, and lasts until something is true. "is" says when its sentence is true: the checker asks for it. */
import { clamp, lerp, ease, css, count, blend, line, INK, PAPER, SUB, YELLOW, BLUE, CORAL } from '../pen.js';
import { Raft } from '../sims/raft.js';

const HUES = [[40, 92, 150], [26, 112, 104], [104, 82, 168], [150, 96, 44], [120, 56, 92]], hue = (term) => HUES[(term - 1 + 5 * 99) % 5], N = (i) => `N${i + 1}`, list = (l) => (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' and ' + l.at(-1));
const has = (s, id, v) => s.servers[id].log.some((e) => e.value === v), leads = (s, id, term) => s.servers[id].up && s.servers[id].role === 'leader' && s.servers[id].term === term, safe = (s, v) => s.saved.some((e) => e.value === v);
const loud = (m) => m.kind === 'ask' || m.kind === 'vote' || (m.kind === 'add' && m.entries.length > 0), first = (s) => s.servers.filter((x) => x.up).reduce((a, b) => (b.timer < a.timer ? b : a)), asked = (s) => s.events.filter((e) => e.kind === 'campaign').length, alike = (s) => { const l = s.servers.filter((x) => x.up).map((x) => x.log.map((e) => e.term + e.value).join()); return l.every((x) => x === l[0]); };
/* what really happens, asked from the simulation */
const settled = (o) => { const s = new Raft({ seed: 4, rules: { empty: false }, ...o }); while (!s.chief()) s.run(5); s.run(120); return s; };
const savedWith = (alive) => { const s = settled(), c = s.chief(); s.servers.filter((x) => x !== c).slice(alive - 1).forEach((x) => s.crash(x.id)); s.write(c.id, 'v'); s.run(4000); return safe(s, 'v'); };

const CHAPTERS = [
  { name: 'Who leads?', hook: 'Five servers, and nobody is in charge. How do they choose?', steps: [
    { t: 'Five clocks', s: 'Nobody leads yet. Each server waits for a random time, and the ring around it runs down.', until: (s) => first(s).timer < 14, is: (s) => !s.chief() && first(s).id === 2 && !asked(s) },
    { t: 'N3 is first', s: 'N3 has heard from no leader. It starts **term 1**, votes for itself and asks the others for their vote.', until: (s) => s.messages.some((m) => m.kind === 'vote'), hold: 1, is: (s) => s.servers[2].role === 'candidate' && s.servers[2].term === 1 && s.servers[2].votes.size === 1 && asked(s) === 1 },
    { t: 'Enough votes', s: 'Three of five. Two majorities always share a server, and each server has one vote per term. So a term never has two leaders.', until: (s) => s.chief(), after: 95, key: 1, is: (s) => leads(s, 2, 1) && asked(s) === 1, ask: { q: 'N3 has one vote, its own. How many does it need **in all** to lead five servers?', options: [{ t: '2 votes', no: 'Then two servers could both have enough.' }, '3 votes', { t: '5 votes', no: 'Then one dead server would stop every election.' }], right: () => [2, 3, 5].indexOf(new Raft().majority) } },
    { t: 'The heartbeat', s: 'N3 calls everybody, again and again. Each call winds up their clocks, so nobody else starts.', until: () => true, after: 170, is: (s) => leads(s, 2, 1) && s.leaders().length === 1 },
    { t: 'The leader dies', s: 'N3 crashes and the calls stop. Whose clock runs out first? That one starts **term 2**.', go: (x) => x.sim.crash(2), until: (s) => s.chief(), after: 70, key: 1, is: (s) => !s.servers[2].up && s.chief().term === 2 && asked(s) === 2 },
  ] },
  { name: 'When is a write safe?', hook: 'The leader has written it down. Is that enough?', lead: 0, steps: [
    { t: 'A write arrives', s: 'A client sends x=1 to N1, the leader. N1 writes it down. **Dashed** means: not safe yet.', go: (x) => x.client(0, 'x=1'), until: (s) => has(s, 0, 'x=1'), hold: 1, is: (s) => leads(s, 0, 1) && !safe(s, 'x=1') && asked(s) === 1 },
    { t: 'Copies go out', s: 'N1 sends it to everybody. Each one writes it down and answers.', until: (s) => s.servers.every((x) => has(s, x.id, 'x=1')), hold: 1, is: (s) => !safe(s, 'x=1') },
    { t: 'Saved', s: 'As soon as three of five have it. Now x=1 is **committed**, drawn solid, and every later leader will have it too.', until: (s) => safe(s, 'x=1'), after: 110, key: 1, is: (s) => s.servers.every((x) => x.commit === 1), ask: { q: 'When may N1 tell the client: **saved**?', options: [{ t: 'Right away', no: 'If N1 dies now, x=1 is gone.' }, 'When 3 have it', { t: 'When all 5 have it', no: 'Then one dead server would stop every write.' }], right: () => { const least = [1, 2, 3, 4, 5].find(savedWith); return { 1: 0, 3: 1, 5: 2 }[least]; } } },
    { t: 'Two servers crash', s: 'Two servers crash, and y=2 is saved all the same. Three are left, and three are enough.', go: (x) => { x.sim.crash(3); x.sim.crash(4); x.client(0, 'y=2', 60); }, until: (s) => safe(s, 'y=2'), after: 90, is: (s) => s.servers.filter((x) => x.up).length === 3 && s.servers[2].commit === 2 },
    { t: 'A third one crashes', s: 'It waits, dashed, until a third server is back. Raft would rather stop than lose a write.', go: (x) => { x.sim.crash(2); x.client(0, 'z=3', 60); }, until: (s) => has(s, 1, 'z=3'), after: 130, key: 1, bad: 1, is: (s) => !safe(s, 'z=3') && s.servers.filter((x) => x.up).length === 2, ask: { q: 'A third one crashes, so only **two of five** are left. What happens to the next write?', options: [{ t: 'Two copies will do', no: 'The other three could elect a leader that has never seen it.' }, 'It has to wait'], right: () => +!savedWith(2) } },
  ] },
  { name: 'The network breaks in two', hook: 'The leader ends up on the smaller side. Who is right?', lead: 0, steps: [
    { t: 'A cut', s: 'N1 leads, and the network breaks. N1 and N2 are on one side. The other three hear nothing any more.', go: (x) => x.sim.cut([0, 1]), until: () => true, after: 110, slow: 1, is: (s) => leads(s, 0, 1) && asked(s) === 1 },
    { t: 'Two leaders', s: 'Their clocks run out. Three servers are a majority, so **N4** leads in term 2. N1 still thinks that it leads.', until: (s) => s.chief()?.term > 1, after: 60, key: 1, is: (s) => leads(s, 3, 2) && leads(s, 0, 1) && asked(s) === 2 },
    { t: 'A write to N1', s: 'No. Only N1 and N2 have it, and two of five are no majority. This client never hears: saved.', go: (x) => x.client(0, 'x=1'), until: (s) => has(s, 1, 'x=1'), after: 70, key: 1, is: (s) => !safe(s, 'x=1'), ask: { q: 'You send x=1 to **N1**, which still thinks that it leads. Is x=1 ever saved?', options: [{ t: 'Yes', no: 'It looks like a leader, but it cannot reach enough servers.' }, 'No'], right: () => { const s = settled(), c = s.chief().id; s.cut([c, (c + 1) % 5]); s.write(c, 'v'); s.run(2000); s.heal(); s.run(2000); return +!safe(s, 'v'); } } },
    { t: 'A write to N4', s: 'y=2 goes to N4. Three servers write it down, so it is saved, although the network is still broken.', go: (x) => x.client(3, 'y=2'), until: (s) => safe(s, 'y=2'), after: 80, is: (s) => leads(s, 3, 2) && leads(s, 0, 1) },
    { t: 'The cable is back', s: 'N1 hears of term 2 and steps down. x=1 was never saved, so y=2 takes its place.', go: (x) => x.sim.heal(), until: (s) => alike(s) && s.servers.every((x) => x.commit === 1), after: 60, key: 1, is: (s) => !s.broken.length && leads(s, 3, 2) && s.servers.every((x) => x.log.length === 1 && x.log[0].value === 'y=2') },
  ] },
  { name: 'Four copies, and still not safe', hook: 'Figure 8 of the paper shows a trap. Can you see it coming?', lead: 0, steps: [
    { t: 'N1 writes, then crashes', s: 'N1 leads in term 1 and writes x=1. Only N2 gets a copy, then N1 crashes.', go: (x) => { x.sim.cut([0, 1]); x.client(0, 'x=1'); x.when((s) => has(s, 1, 'x=1'), () => { x.sim.crash(0); x.sim.heal(); }); }, until: (s) => !s.servers[0].up, after: 30, slow: 1, is: (s) => asked(s) === 1 && has(s, 1, 'x=1') && ![2, 3, 4].some((i) => has(s, i, 'x=1')) },
    { t: 'N5 writes, then crashes', s: 'N5 leads in **term 2**, and N1 is up again. N5 writes y=2 and crashes before anybody gets a copy.', go: (x) => { x.when((s) => leads(s, 4, 2), () => { x.sim.start(0); x.client(4, 'y=2', 70); x.when((s) => has(s, 4, 'y=2'), () => x.sim.crash(4)); }); }, until: (s) => has(s, 4, 'y=2') && !s.servers[4].up, after: 30, slow: 1, is: (s) => asked(s) === 2 && s.servers[4].term === 2 && ![0, 1, 2, 3].some((i) => has(s, i, 'y=2')) },
    { t: 'N1 leads again', s: 'Now N1 leads again, in **term 3**, and copies x=1 to everybody it can reach.', until: (s) => leads(s, 0, 3) && [1, 2, 3].every((i) => has(s, i, 'x=1')), after: 55, is: (s) => leads(s, 0, 3) && !safe(s, 'x=1') && asked(s) === 3 },
    { t: 'Safe now?', s: 'No. N1 crashes and N5 is back. Its last entry is from a newer term, so it wins, and y=2 wipes x=1 out.', go: (x) => { x.sim.crash(0); x.sim.start(4); }, until: (s) => s.chief()?.id === 4 && [1, 2, 3].every((i) => has(s, i, 'y=2') && !has(s, i, 'x=1')), after: 60, key: 1, bad: 1, is: (s) => asked(s) === 4 && !s.broken.length && s.servers.every((x) => x.id === 0 || !has(s, x.id, 'x=1')), ask: { q: 'x=1 is on **four of five** servers now. Is it safe?', options: [{ t: 'Yes, four is a majority', no: 'So it seems.' }, 'No'], right: () => { const s = ran(3, 4).sim; return +![1, 2, 3].some((i) => has(s, i, 'x=1')); } } },
    { t: 'The cure', s: 'A leader counts only entries of its **own term**. So it starts with an empty one, and when that is saved, x=1 is saved too.', back: 2, go: (x) => { x.sim.rules.empty = true; while (!leads(x.sim, 0, 3) && x.sim.t < 9000) x.sim.step(); }, until: (s) => safe(s, 'x=1'), after: 110, key: 1, is: (s) => leads(s, 0, 3) && s.saved.length === 2 && s.saved[1].value === '' },
  ] },
];
/* seeds in which the dice fall the way the story goes; scripts/check.mjs runs every one of them again */
const SEEDS = [40, 19, 225, 761];

/* the machine that runs steps: here to look at them, and without a picture to ask what comes out */
function machine(c, o = {}) {
  const x = { sim: new Raft({ seed: SEEDS[c] ?? 1, rules: { empty: false }, ...o }), later: [], letters: [] }; const land = (id, v, at) => { x.letters.push({ id, v, at, long: 38 }); x.later.push({ at: at + 38, f: () => { if (!x.sim.write(id, v)) x.letters.push({ id, v: 'no leader here', at: x.sim.t, long: 60, out: 1, bad: 1 }); else x.mine.add(v); } }); };
  x.mine = new Set(); x.client = (id, v, wait = 0) => land(id, v, x.sim.t + wait); x.when = (is, f) => x.later.push({ is, f });
  x.step = () => { x.sim.step(); for (;;) { const due = x.later.filter((l) => (l.is ? l.is(x.sim) : l.at <= x.sim.t)); if (!due.length) break; x.later = x.later.filter((l) => !due.includes(l)); due.forEach((l) => l.f()); } x.letters = x.letters.filter((l) => x.sim.t < l.at + l.long + 5); }; return x;
}
const calmDown = (x, id) => { for (let k = 0; k < 400 && !(id === undefined ? x.sim.chief() : leads(x.sim, id, 1)); k++) x.step(); for (let k = 0; k < 24; k++) x.step(); };
function runOut(x, st) { st.go?.(x); let end = null; for (let k = 0; k < 1600; k++) { if (end === null && st.until(x.sim) && !x.later.length) end = x.sim.t + (st.after || 0); if (end !== null && x.sim.t >= end) return true; x.step(); } return false; }
function ran(c, steps, o) { const l = CHAPTERS[c], x = machine(c, o); if (l.lead !== undefined) calmDown(x, l.lead); for (let k = 0; k < steps; k++) runOut(x, l.steps[k]); return x; }
const before = (c, i, o) => ran(c, CHAPTERS[c].steps[i].back ?? i, o);
export const story = (c, i, seed) => { const x = before(c, i, seed ? { seed } : {}), ok = runOut(x, CHAPTERS[c].steps[i]); return ok && CHAPTERS[c].steps[i].is(x.sim); };

/* ---------- the mission: vote for whoever asks first ---------- */
const mission = (v) => [
  { go: (x) => { if (v.away >= 0) x.sim.crash(v.away); x.client(0, 'x=1', 40); }, until: (s) => safe(s, 'x=1'), after: 70 },
  { go: (x) => { x.sim.crash(0); if (v.away >= 0) x.sim.start(v.away); x.sim.servers.forEach((s) => { s.full = s.timer = s.id === v.ask ? 110 : 285 + s.id * 4; }); }, until: (s) => s.chief() && s.chief().term > 1 && alike(s), after: 90 },
];
const MISSION = { seed: 7, rules: { check: false, empty: true } }, early = (v) => { const x = machine(1, MISSION); calmDown(x, 0); return x; };

/* ---------- cases without a rule, for Break it ---------- */
const CASES = {
  forget: { n: 3, rules: { empty: false, keep: false }, seed: 39, steps: [
    { s: 'Three servers this time, and N2 is cut off. N3 votes for N1, so N1 leads in **term 1**.', go: (x) => x.sim.cut([1]), until: (s) => leads(s, 0, 1), after: 15 },
    { s: 'N3 crashes and is back at once, now on the side of N2. It has forgotten its vote.', go: (x) => { x.sim.crash(2); x.sim.start(2); x.sim.cut([1, 2]); }, until: (s) => s.servers[1].role === 'candidate' && s.servers[1].term === 1 },
    { s: 'N1 and N2 both lead in **term 1**, because N3 voted twice. A server has to keep its vote on the disk.', bad: 1, until: (s) => leads(s, 1, 1), after: 80, is: (s) => asked(s) === 2 && s.broken.some((b) => b.kind === 'two') },
  ] },
  old: { rules: { empty: false, own: false }, seed: 761, lead: 0, steps: [
    { s: 'The trap of Figure 8, without the rule. N1 writes x=1, N2 gets a copy, and N1 crashes.', go: (x) => CHAPTERS[3].steps[0].go(x), until: (s) => !s.servers[0].up, after: 30 },
    { s: 'N5 leads in term 2, and N1 is up again. N5 writes y=2 and crashes before anybody has a copy.', go: (x) => CHAPTERS[3].steps[1].go(x), until: (s) => has(s, 4, 'y=2') && !s.servers[4].up, after: 30 },
    { s: 'N1 leads again and copies x=1. Four of five have it, so N1 calls it saved and tells the client.', go: (x) => { x.mine.add('x=1'); }, until: (s) => safe(s, 'x=1'), after: 90 },
    { s: 'N5 wins, because its last entry is newer. The client was told that x=1 is saved, and it is gone.', bad: 1, go: (x) => { x.sim.crash(0); x.sim.start(4); }, until: (s) => s.chief()?.id === 4 && [1, 2, 3].every((i) => !has(s, i, 'x=1')), after: 60, is: (s) => asked(s) === 4 && s.broken.some((b) => b.kind === 'wiped') },
  ] },
};
export const cases = (seed) => Object.entries(CASES).map(([k, c]) => { const x = machine(0, seed ? { ...c, seed } : c); if (c.lead !== undefined) calmDown(x, c.lead); return [k, c.steps.every((st) => runOut(x, st)) && c.steps.at(-1).is(x.sim)]; });

export default {
  id: 'raft-consensus', rule: 'One leader at a time, and nothing is safe before a majority has it.', made: 'A real Raft in your browser, 10 to 20 times slower',
  create({ ring = () => {}, mini = false } = {}) {
    let x = machine(0), real = 0, over = 0, pace = 60, step = null, end = null, seen = 0, lit = new Map(), hurt = new Map(), wall = 0, split = '', at = null, free = false, kept = { n: 5, pace: 1 }, told = null, script = null, geo = null, wrote = 0, seeds = 20, room = 1;
    const S = () => x.sim, take = (y) => { x = y; seen = S().events.length; over = 0; lit = new Map(); hurt = new Map(); split = S().side.join(); };
    /* light and sound for what has just happened */
    function hear() {
      const l = S().events; for (; seen < l.length; seen++) { const e = l[seen]; if (e.kind === 'saved') { ring('hit'); lit.set('at' + e.at, real); if (e.value && x.mine.has(e.value)) x.letters.push({ id: e.id, v: 'saved', at: S().t, long: 55, out: 1 }); } else if (e.kind === 'leader') ring('step', .75, 'bright'); else if (e.kind === 'campaign') ring('step', .4, 'plain'); else if (e.kind === 'crash') ring('off'); else if (e.kind === 'start') ring('add'); else if (e.kind === 'cut') hurt.set(e.id, real); }
      const k = S().side.join(); if (k !== split) { split = k; wall = real; ring(S().side.some((v) => v) ? 'off' : 'add'); }
    }
    const once = () => { x.step(); hear(); if (step && end === null && step.until(S()) && !x.later.length) end = S().t + (step.after || 0); }, resting = () => !step || (end !== null && S().t >= end), start = (st) => { step = st; end = null; st.go?.(x); hear(); };
    const scene = {
      chapters: CHAPTERS, close: 'A majority for the leader, a majority for every write. Two majorities always share a server, and that one remembers.',
      follow(c, i, instant) { free = false; script = null; at = [c, i]; const st = CHAPTERS[c].steps[i], old = x.sim, y = before(c, i); take(y); if (!i || st.back) wall = 0; if (old.side.join() !== S().side.join()) wall = real; pace = 60; if (instant) { runOut(x, st); seen = S().events.length; split = S().side.join(); step = st; end = 0; } else start(st); },
      get rest() { return resting() && (!script || script.k >= script.steps.length - 1); },
      /* time runs slowly while something important is on its way, and faster while everybody waits */
      tick(dt) {
        real += dt; if (step && resting()) { if (step.hold) return; if (script && script.k < script.steps.length - 1) { if ((script.wait -= dt) > 0) return; script.k++; script.wait = 1.6; start(script.steps[script.k]); } }
        const busy = S().messages.some(loud) || x.letters.length, want = step?.slow && resting() ? 10 : (busy ? 50 : resting() && !free ? 55 : 95) * (free ? kept.pace : 1); pace += (want - pace) * (1 - Math.exp(-dt * 7)); over += dt * pace; let k = 0; while (over >= 5 && k++ < 60) { over -= 5; once(); if (step?.hold && resting()) { over = 0; break; } }
      },
      facts: () => [['Term', String(Math.max(...S().servers.map((s) => s.term)))], ['Saved writes', String(S().saved.filter((e) => e.value).length)]],

      /* ---------- break it ---------- */
      lead: 'Press a server to crash it, cut it off or send it a write.',
      knobs: [
        { kind: 'do', id: 'write', head: 'Do something', name: 'Send a write', what: 'To the leader' }, { kind: 'do', id: 'crash', name: 'Crash the leader', what: 'The others have to notice' }, { kind: 'do', id: 'cut', name: 'Cut the leader off', what: 'Together with one more server' }, { kind: 'do', id: 'heal', name: 'Repair everything', what: 'All servers, all cables' },
        { kind: 'do', id: 'forget', head: 'Take one rule away', name: 'Forget votes after a restart', what: 'And one term gets two leaders' }, { kind: 'do', id: 'old', name: 'Trust old entries on a majority', what: 'And a saved write disappears' },
        { kind: 'dial', id: 'n', name: 'Servers', value: 5, list: [3, 4, 5] }, { kind: 'dial', id: 'pace', name: 'Speed of time', value: 1, list: [.3, .6, 1, 2, 4], show: (v) => ({ .3: 'very slow', .6: 'slow', 1: 'normal', 2: 'fast', 4: 'very fast' }[v]) },
      ],
      free(v) { free = true; at = null; script = null; step = null; kept = v; wrote = 0; const y = machine(0, { n: v.n, seed: seeds++, rules: {} }); calmDown(y); const c = y.sim.chief(); y.sim.write(c.id, 'a=1'); for (let k = 0; k < 30; k++) y.step(); take(y); wall = 0; told = v.n === 4 ? { until: real + 7, text: 'Four servers need **three** votes. So they survive one crash, like three servers do. The fourth buys nothing.' } : null; },
      set(v, id) { const n = kept.n; kept = v; if (id === '*' || n !== v.n || script) scene.free(v); },
      press(id) {
        const s = S(), c = s.chief(), note = (text, bad) => { told = { until: real + 4.5, text, bad }; }, send = (to) => { const v = value(); x.client(to, v); note(`A client sends **${v}** to ${N(to)}. It is saved when ${s.majority} of ${s.n} servers have it.`); };
        if (CASES[id]) { const k = CASES[id], y = machine(0, { n: k.n || 5, seed: k.seed, rules: k.rules }); if (k.lead !== undefined) calmDown(y, k.lead); take(y); wall = 0; script = { steps: k.steps, k: 0, wait: 1.6, id }; told = null; start(k.steps[0]); return null; }
        if (script && !/^\d/.test(id)) { scene.free(kept); return id === 'heal' ? null : scene.press(id); }
        if (id === 'heal') { s.heal(); s.servers.forEach((q) => s.start(q.id)); hear(); return null; }
        if (id === 'crash') { if (!c) note('Nobody leads right now.'); else { s.crash(c.id); hear(); note(`${N(c.id)} is down. Its calls stop, and the clocks of the others run down.`); } return null; }
        if (id === 'cut') { if (!c) note('Nobody leads right now.'); else { const o = [1, s.n - 1, 2, 3].map((k) => s.servers[(c.id + k) % s.n]).find((q) => q.up && q !== c && s.reach(c.id, q.id)); s.cut(o && s.n > 3 ? [c.id, o.id] : [c.id]); hear(); } return null; }
        if (id === 'write') { if (!c) note('Nobody leads right now, so nobody can take a write.'); else send(c.id); return null; }
        const i = +id, q = s.servers[i], acts = [[q.up ? 'Crash it' : 'Start it again', () => { if (script) return; if (q.up) s.crash(i); else s.start(i); hear(); }]]; if (script) return null;
        if (q.up) acts.push(['Send it a write', () => { if (q.role === 'leader') send(i); else if (q.leader !== null) { note(`${N(i)} does not lead. It sends the client on to ${N(q.leader)}.`); x.client(q.leader, value()); } else note(`${N(i)} knows no leader, so it cannot take a write.`); }]);
        const cutoff = s.side.map((g, k) => (g === s.side[i] ? k : -1)).filter((k) => k >= 0); acts.push([s.side.some((g) => g) ? 'Move it to the other side' : 'Cut it off', () => { const now = s.side.map((g, k) => (g ? k : -1)).filter((k) => k >= 0); s.cut(now.includes(i) ? now.filter((k) => k !== i) : [...now, i]); if (s.side.every((g) => g)) s.heal(); hear(); }]);
        return { name: N(i), what: `${q.up ? (q.role === 'leader' ? `Leads in term ${q.term}` : `Follows in term ${q.term}`) : 'It is down'}. ${q.log.length === 1 ? '1 entry' : `${q.log.length} entries`} in its log${cutoff.length < s.n ? `, and it reaches ${cutoff.length > 1 ? list(cutoff.filter((k) => k !== i).map(N)) : 'nobody'}` : ''}.`, acts };
      },
      spots: () => (geo && !script ? S().servers.map((s) => { const [a, b] = geo.at(s.id), r = geo.r + 7; return { id: String(s.id), label: `${N(s.id)}: ${s.up ? (s.role === 'leader' ? `leads in term ${s.term}` : 'follows') : 'down'}`, x: a - r, y: b - r, w: r * 2, h: r * 2, round: 1 }; }) : []),
      tell() {
        const s = S(), c = s.chief(), up = s.servers.filter((q) => q.up).length, repair = ['Repair everything', () => scene.press('heal')];
        if (script) { const st = script.steps[script.k]; return { text: st.s, bad: st.bad && resting(), acts: rest() ? [['Back to a healthy Raft', () => scene.free(kept)]] : [] }; }
        if (told && real < told.until) return told; if (!s.able) return { bad: 1, text: `No group has ${s.majority} of ${s.n} servers. Nobody can be elected and nothing is saved. Raft stops on purpose.`, acts: [repair] };
        const l = s.leaders(); if (l.length > 1) return { text: `**${N(l[1].id)}** still thinks that it leads, in term ${l[1].term}. The majority follows **${N(l[0].id)}** in term ${l[0].term}. Send both a write.`, acts: [repair] };
        if (!c) return { text: 'Nobody leads. The first clock to run out asks for votes.' }; const near = s.servers.filter((q) => q.up && s.reach(q.id, c.id)).length; if (s.side.some((g) => g) && near < s.majority) return { text: `**${N(c.id)}** leads, but it reaches only ${near} of ${s.n} servers. The others hear nothing, and their clocks run down.`, acts: [repair] }; const wait = c.log.length - s.saved.length; if (c.log.some((e, k) => k >= s.saved.length && e.value) && !s.servers.some((q) => q.id !== c.id && q.up && s.reach(q.id, c.id) && s.messages.some(loud)) && s.servers.filter((q) => q.up && s.reach(q.id, c.id)).length < s.majority) return { bad: 1, text: `${N(c.id)} leads, but it reaches too few servers. ${wait === 1 ? 'One entry waits' : `${wait} entries wait`}, dashed.`, acts: [repair] };
        return { text: `**${N(c.id)}** leads in term ${c.term}${up < s.n ? `, and ${up} of ${s.n} servers are up` : ''}. Press a server, or send a write.`, acts: up < s.n || s.side.some((g) => g) ? [repair] : [] };
      },
      meters: () => { const s = S(); return [['leader', s.chief() ? N(s.chief().id) : 'none', !s.chief()], ['servers up', `${s.servers.filter((q) => q.up).length} of ${s.n}`], ['needed', String(s.majority)]]; },

      /* ---------- mission ---------- */
      mission: {
        name: 'Break the shortcut', say: 'Every server votes for whoever asks first. Find a case that wipes out a saved write.', tempt: '"**Vote for whoever asks first.** Everybody has one vote per term, so a term still has one leader. That must be safe."',
        goal: 'With these choices x=1 survives. Find a case where a write that was already saved disappears.',
        knobs: [{ kind: 'pick', id: 'away', name: 'Down while x=1 is written', value: -1, options: [[-1, 'Nobody'], [1, 'N2'], [3, 'N4']] }, { kind: 'pick', id: 'ask', name: 'Then N1 crashes, and this one asks first', value: 2, options: [[1, 'N2'], [2, 'N3'], [3, 'N4'], [4, 'N5']] }],
        check(v) { const y = early(v); for (const st of mission(v)) runOut(y, st); const lost = y.sim.broken.some((b) => b.kind === 'wiped' && b.was.value === 'x=1'), w = N(v.ask); return lost ? { ok: 'broken', said: `${w} has never seen x=1, and now it leads. Its log replaces the others, and the **saved** x=1 is gone.` } : { ok: 'same', said: `${w} has x=1 in its log, so every other server gets it too. Nothing is lost.` }; },
        watch: (v) => `${v.away < 0 ? 'All five are up' : `${N(v.away)} is down`} while x=1 is saved. Then N1 crashes, and ${N(v.ask)} asks first.`, hint: 'The new leader copies its own log to everybody. Who could have a log without x=1?', why: 'So a server looks at the log before it votes: if the other one is older or shorter than its own, it says no. A saved entry is on a majority, so without it nobody gets a majority of votes.', breaks: { away: 3, ask: 3 },
      },
      stand(v) { free = false; at = null; script = null; step = null; const y = early(v); if (v.away >= 0) y.sim.crash(v.away); take(y); wall = 0; },
      trial(v, instant) { free = false; at = null; const y = early(v); take(y); wall = 0; const l = mission(v); if (instant) { for (const st of l) runOut(x, st); seen = S().events.length; script = null; step = l.at(-1); end = 0; return; } script = { steps: l, k: 0, wait: .3 }; start(l[0]); },
      get sim() { return S(); }, draw,
    };
    const rest = () => scene.rest, value = () => `${'xyzabcdefg'[wrote % 10]}=${++wrote}`;
    if (mini) { const y = machine(0, { seed: 6, rules: {} }); take(y); let next = 0, back = null; scene.tick = (dt) => { real += dt; over += dt * 75; while (over >= 5) { over -= 5; x.step(); } const s = S(), c = s.chief(); if ((next += dt) > 5.5 && c) { next = 0; s.crash(c.id); back = [c.id, real + 3.4]; } if (back && real > back[1]) { s.start(back[0]); back = null; } if (s.t > 60000) { take(machine(0, { seed: 6, rules: {} })); back = null; } }; }

    /* ---------- the picture ---------- */
    function draw(p) {
      const wide = !p.slim && !p.mini, s = S(), n = s.n, alone = at?.[0] === 0 && !free; room = p.still ? +!alone : room + ((alone ? 0 : 1) - room) * (1 - Math.exp(-p.dt * 7)); const big = (a, b) => lerp(a, b, room), cx = p.mini ? p.w / 2 : wide ? big(p.w / 2, 206) : big(p.w / 2, 82), side = [...Array(n).keys()], ang = (i) => -Math.PI / 2 + i * Math.PI * 2 / n, low = Math.max(...side.map((i) => Math.sin(ang(i)))), r = p.mini ? 11 : wide ? big(35, 29) : big(21, 15), R = p.mini ? Math.min(42, p.h * .36) : wide ? Math.min(big(152, 136), (p.h - 2 * r - 44) / (1 + low)) : big(Math.min(82, (p.h - 2 * r - 30) / (1 + low)), 57), cy = p.mini ? p.h / 2 + 5 : wide ? Math.min(big(p.h / 2 + 12, p.h / 2 + 6), p.h - low * R - r - 32) : Math.min(p.h / 2 + 4, p.h - low * R - r - 24), pos = (i) => [cx + R * Math.cos(ang(i)) * (p.mini ? 1.5 : 1), cy + R * Math.sin(ang(i))];
      geo = p.mini ? null : { at: pos, r }; const late = step?.hold && resting() ? 0 : over, top = [], words = [];
      /* the word of a server stands on the outer side, where no message travels: next to the one on top, under the others, or beside them while there is room */
      const beside = (i, X, Y, w) => { const dx = Math.cos(ang(i)), dy = Math.sin(ang(i)), below = Y + r + (wide ? 25 : 19), off = wide ? 10 : 12, side = r + (wide ? 18 : 11); return dy < -.9 ? [X + r + (wide ? 12 : 8), Y - r + (wide ? 6 : 4), 'left'] : dy > 0 ? [X, below, 'center'] : dx > 0 ? [big(X + side, X - off), big(Y + 5, below), 'left'] : [big(X - side, Math.max(X + off, w + 3)), big(Y + 5, below), 'right']; };
      for (const i of side) for (const j of side) if (i < j) { const [a, b] = pos(i), [c, d] = pos(j); p.edge(`l${i}${j}`, a, b, c, d, { width: 1.2, a: s.reach(i, j) && s.servers[i].up && s.servers[j].up ? .42 : .1 }); }
      if (s.side.some((g) => g)) crack(p, cx, cy, R * (p.mini ? 1.3 : wide ? 1.5 : 1.46), ang, n, s.side, wide);
      /* the servers, each with its clock */
      for (const q of s.servers) {
        const [X, Y] = pos(q.id), boss = q.up && q.role === 'leader', asks = q.up && q.role === 'candidate'; p.disc('s' + q.id, X, Y, r, p.mini ? '' : N(q.id), { warm: boss ? 1 : 0, heat: asks ? .8 : 0, dim: q.up ? 0 : 1, a: q.up ? 1 : .55, size: wide ? big(22, 19) : 13, weight: 800, thick: p.mini ? 2 : 4, dash: !q.up, stiff: 1600 });
        if (boss) { const u = clamp(1 - (q.beat - late) / s.heartbeat); p.raw((g) => { g.strokeStyle = css(YELLOW, (1 - u) * .5); g.lineWidth = p.mini ? 1.4 : 2.4; g.beginPath(); g.arc(X, Y, r + 3 + u * (p.mini ? 13 : wide ? 30 : 15), 0, 7); g.stroke(); }); }
        if (q.up && !boss) { const u = clamp((q.timer - late) / q.full), low = u < .25; p.raw((g) => { g.lineCap = 'round'; g.lineWidth = p.mini ? 2 : wide ? 4 : 3; g.strokeStyle = 'rgba(120,136,152,.28)'; g.beginPath(); g.arc(X, Y, r + (wide ? 8 : 5), 0, 7); g.stroke(); g.strokeStyle = css(low ? CORAL : BLUE); g.beginPath(); g.arc(X, Y, r + (wide ? 8 : 5), -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * u); g.stroke(); }); }
        if (p.mini) continue; const t = q.up ? (boss && wide ? 'leads, ' : '') + `term ${q.term}` : 'down', [tx, ty, align] = beside(q.id, X, Y, p.text(t, wide ? 14 : 13, boss ? 700 : 500)); if (wide || room < .5 || !q.up || boss) { const w = p.text(t, wide ? 14 : 13, boss ? 700 : 500); words.push([align === 'right' ? tx - w : align === 'center' ? tx - w / 2 : tx, ty - 12, w]); } if (wide || room < .5 || !q.up || boss) p.word('w' + q.id, tx, ty, t, { stiff: 1600, size: wide ? 14 : 13, align, color: q.up ? (boss ? YELLOW : SUB) : CORAL, weight: boss ? 700 : 500 });
        const above = !wide || Y - r > 44; if (asks) top.push(() => p.tag('v' + q.id, X, above ? Y - r - (wide ? 11 : 7) : Y + r + 11, s.messages.some((m) => m.kind === 'ask' && m.from === q.id) && (wide || room < .5) ? 'vote for me' : `${q.votes.size} of ${s.majority}${wide || room < .5 ? ' votes' : ''}`, { warm: 1, stiff: 1600, up: above ? 1 : 0 }));
      }
      /* on a phone a message does not cover the word next to a server */
      const asking = top.length, open = ([X, Y], w) => wide || !words.some(([x, y, ww]) => X + w > x && X - w < x + ww && Y + 11 > y && Y - 11 < y + 15);
      /* messages: the light first, then what they carry, so that no light runs over a word */
      for (const m of s.messages) {
        const A = pos(m.from), B = pos(m.to), d = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, e = (r + 3) / d, path = line([lerp(A[0], B[0], e), lerp(A[1], B[1], e)], [lerp(B[0], A[0], e), lerp(B[1], A[1], e)]), u = clamp((m.long - m.left + late) / m.long); if (u <= 0) continue; const z = p.mini ? .62 : wide ? 1 : .72;
        if (m.lost) { if (u < .5) p.comet(path, u, m.kind === 'add' && !m.entries.length ? BLUE : YELLOW, { r: 7 * z, tail: .12, a: .8 }); else if (u < .72) { const [X, Y] = path(.5); p.light(X, Y, (8 + (u - .5) * 60) * z, CORAL, (.72 - u) * 4); } continue; }
        if (m.kind === 'ask') p.comet(path, u, BLUE, { r: 11 * z, tail: .22 }); else if (m.kind === 'add' && m.entries.length) { p.comet(path, u, YELLOW, { r: 12 * z, tail: .22, a: .8 }); if (wide || (!p.mini && s.servers[m.to].up && open(path(u), 17))) top.push(() => label(p, path(u), m.entries.length > 1 ? `${m.entries.length} entries` : m.entries[0].value || 'empty', hue(m.entries.at(-1).term), PAPER, wide, clamp((1 - u) * 9))); } else if (m.kind === 'add') p.comet(path, u, BLUE, { r: 6.5 * z, tail: .1, a: .85 });
        else if (m.kind === 'vote') { p.comet(path, u, m.yes ? YELLOW : CORAL, { r: p.mini ? 6 : 9 * z, tail: .14 }); const left = (1 - u) * (d - 2 * r - 6); if (!p.mini && open(path(u), 14)) top.push(() => label(p, path(u), m.yes ? 'yes' : 'no', m.yes ? YELLOW : CORAL, INK, wide, clamp((left - (wide ? 26 : 16)) / 12))); } else p.comet(path, u, m.yes ? BLUE : CORAL, { r: 4.5 * z, tail: .06, a: .55 });
      }
      const counters = top.splice(0, asking); top.forEach((f) => f()); counters.forEach((f) => f());
      /* the client: a write comes in from outside, and the answer goes back */
      if (!p.mini) for (const l of x.letters) { const u = (s.t - l.at + late) / l.long; if (u < 0 || u > 1) continue; const [X, Y] = pos(l.id), dx = Math.cos(ang(l.id)), dy = Math.sin(ang(l.id)), far = wide ? 96 : 44, near = r + 6, t = ease(u), k = l.out ? lerp(near, far, t) : lerp(far, near, t), at2 = [clamp(X + dx * k, 34, p.w - 40), clamp(Y + dy * k, 14, p.h - 14)]; p.comet((v) => { const w = l.out ? lerp(near, far, ease(v)) : lerp(far, near, ease(v)); return [clamp(X + dx * w, 34, p.w - 40), clamp(Y + dy * w, 14, p.h - 14)]; }, u, l.bad ? CORAL : YELLOW, { r: wide ? 13 : 9, tail: .4, a: .8 }); label(p, at2, l.v, l.bad ? CORAL : l.out ? YELLOW : [236, 238, 239], INK, wide, l.out ? clamp((1 - u) * 4) : clamp(u * 6)); }
      if (!p.mini && !alone) logs(p, s, wide);
    }
    /* one row for each server: solid is saved, dashed is not */
    function logs(p, s, wide) {
      const x0 = wide ? 424 : 168, W = p.w - x0 - (wide ? 14 : 3), top = wide ? 14 : 5, bottom = wide ? 34 : 4, rh = (p.h - top - bottom) / s.n, gap = wide ? 7 : 3, lx = x0 + (wide ? 76 : 30), left = p.w - (wide ? 24 : 6) - lx, fit = wide ? 6 : 5, bw = Math.min(wide ? 66 : 40, (left - gap * (fit - 1)) / fit), bh = Math.min(wide ? 42 : 28, rh - (wide ? 18 : 10)), long = Math.max(...s.servers.map((q) => q.log.length)), from = Math.max(0, long - fit);
      for (const q of s.servers) {
        const y = top + q.id * rh, boss = q.up && q.role === 'leader', mid = y + (rh - gap) / 2, bad = clamp(1 - (real - (hurt.get(q.id) ?? -9)) * 1.1); p.plate('r' + q.id, x0, y, W, rh - gap, { warm: boss ? .75 : 0, dim: q.up ? 0 : 1, a: q.up ? 1 : .5, r: wide ? 9 : 6, see: .66, bad });
        p.word('n' + q.id, x0 + (wide ? 14 : 5), mid + (wide ? -1 : 5), N(q.id), { size: wide ? 17 : 13, weight: 800, color: boss ? YELLOW : PAPER, a: q.up ? 1 : .6 }); if (wide) p.word('m' + q.id, x0 + 14, mid + 17, q.up ? (boss ? 'leader' : `term ${q.term}`) : 'down', { size: 13.5, color: q.up ? SUB : CORAL });
        q.log.forEach((e, k) => { if (k < from) return; const done = k < q.commit || (!q.up && k < s.saved.length && s.saved[k].term === e.term), key = `e${q.id}:${k}:${e.term}:${e.value}`, bx = lx + (k - from) * (bw + gap), by = mid - bh / 2 - 2, hot = done && lit.has('at' + k) ? clamp(1.15 - (real - lit.get('at' + k)) * 1.3) : 0; p.cell(key, bx, by, bw, bh, e.value || (wide || p.text('empty', 13.5, 700) < bw - 6 ? 'empty' : ''), { tint: hue(e.term), dash: !done, dim: done ? 0 : .62, warm: hot * .9, a: q.up ? 1 : .5, size: e.value ? (wide ? 17 : 13) : 13.5, weight: 700, thick: done ? (wide ? 4 : 3) : 0, bold: !done, from: { y: by - 22 }, out: [0, 34], slow: 1 }); });
      }
      if (wide) { const says = ['Each log, one colour for each term', 'One colour for each term'].find((t) => p.text(t, 13.5) < p.w - 210 - x0); if (says) p.word('k1', x0 + 2, p.h - 12, says, { size: 13.5 }); p.cell('k2', p.w - 196, p.h - 25, 20, 15, '', { tint: HUES[0], thick: 0, r: 3 }); p.word('k3', p.w - 170, p.h - 12, 'saved', { size: 13.5 }); p.cell('k4', p.w - 112, p.h - 25, 20, 15, '', { tint: HUES[0], dash: 1, dim: .62, thick: 0, r: 3, bold: 1 }); p.word('k5', p.w - 86, p.h - 12, 'not yet', { size: 13.5 }); }
    }
    function label(p, [X, Y], t, back, ink, wide, a = 1) { const z = Math.max(wide ? 14.5 : 13, 13.05 / p.k), w = p.text(t, z, 700) + (wide ? 15 : 10), h = Math.max(wide ? 23 : 19, z * 1.5); p.raw((g) => { g.globalAlpha = a; g.fillStyle = 'rgba(6,11,17,.85)'; g.beginPath(); g.roundRect(X - w / 2 - 2, Y - h / 2 - 2, w + 4, h + 4, 7); g.fill(); g.fillStyle = css(back); g.beginPath(); g.roundRect(X - w / 2, Y - h / 2, w, h, 5); g.fill(); g.fillStyle = css(ink); g.font = `700 ${z}px Archivo, system-ui, sans-serif`; g.textAlign = 'center'; g.fillText(t, X, Y + z * .36); }); }
    /* where the network is broken: a crack from the middle out, between every two neighbours that cannot reach each other */
    function crack(p, cx, cy, long, ang, n, sides, wide) {
      const u = ease(clamp((real - wall) * 2.2)); p.raw((g) => { g.lineCap = 'round'; for (let i = 0; i < n; i++) { if (sides[i] === sides[(i + 1) % n]) continue; const a = ang(i) + Math.PI / n, pts = []; for (let k = 0; k <= 9; k++) { const d = long * u * k / 9, o = k === 0 ? 0 : (k % 2 ? 1 : -1) * (wide ? 5 : 2.6); pts.push([cx + Math.cos(a) * d - Math.sin(a) * o, cy + Math.sin(a) * d + Math.cos(a) * o]); } const draw2 = () => { g.beginPath(); pts.forEach(([X, Y], k) => (k ? g.lineTo(X, Y) : g.moveTo(X, Y))); g.stroke(); }; g.strokeStyle = css(CORAL, .28); g.lineWidth = wide ? 11 : 7; draw2(); g.strokeStyle = css(blend(CORAL, [255, 255, 255], .15)); g.lineWidth = wide ? 2.6 : 1.8; draw2(); } });
    }
    return scene;
  },
};
