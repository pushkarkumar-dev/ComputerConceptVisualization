/* Paxos for one value: five servers in the middle, a proposer on each side. The rules run in run/sims/paxos.js, here its time is slowed
   down until every message can be seen. Nobody in the picture knows more than what has reached him; only the words on top see it all. */
import { createStory, proves, played, unit, cable, air, small } from '../kit.js';
import { clamp, css, YELLOW, BLUE, TEAL, VIOLET, CORAL, GREY, PAPER, SUB } from '../pen.js';
import { Paxos } from '../sims/paxos.js';

const INKED = { tea: [26, 112, 104], coffee: [104, 82, 168] }, BRIGHT = { tea: TEAL, coffee: VIOLET }, MILD = [206, 214, 222], N = (i) => `S${i + 1}`, NAME = ['A', 'B'];
const list = (l) => (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' and ' + l.at(-1)), Big = (t) => t[0].toUpperCase() + t.slice(1), ALL = [0, 1, 2, 3, 4], TRIPLES = ALL.flatMap((a) => ALL.flatMap((b) => ALL.filter((c) => a < b && b < c).map((c) => [a, b, c])));

/* ---------- a world: the simulation, and how fast it runs in the picture (ms for each second) ---------- */
const world = (sim, o = {}) => ({ sim, pace: 50, seen: sim.events.length, hurt: {}, touch: {}, rang: -1, k: 0, ...o }), hand = (o) => new Paxos({ auto: false, again: false, ...o });
const NOTES = { refuse: ['no'], chosen: ['hit'], promise: ['step', .35, 'soft'], accept: ['step', .6, 'plain'], propose: ['add'], knows: ['step', .9, 'bright'], kill: ['off'], crash: ['off'] };
function flow(x, dt) {
  const s = x.sim, news = new Set(); s.run(dt * x.pace);
  for (; x.seen < s.events.length; x.seen++) { const e = s.events[x.seen]; news.add(e.kind); if (e.kind === 'refuse') x.hurt[e.s] = x.t; if (e.kind === 'promise' || e.kind === 'accept') x.touch[e.s] = x.t; }
  for (const k of ['chosen', 'refuse', 'knows', 'accept', 'promise', 'propose', 'kill', 'crash']) if (news.has(k)) { if (x.t - x.rang > .16) { x.ring(...NOTES[k]); x.rang = x.t; } break; }
}
const cut = (s, p, l) => l.forEach((i) => s.set(p, i, { cut: 1 })), late = (s, p, f) => ALL.forEach((i) => s.set(p, i, { late: f(i) })), quiet = (x, kind) => !x.sim.flying(kind);
const has = (s, i, v) => s.servers[i].has?.v === v, one = (s, v) => s.chosen.length > 0 && s.chosen.every((c) => c.v === v);
/* A has the promises of all five for number 1 */
const first = (o) => { const s = hand(o); s.ask(0); s.run(105); return s; };

/* ---------- questions to the simulation ---------- */
/* A brings its tea to the servers in reach and dies. Then B hears from three servers, and nobody else, and goes on by its rule */
function relay(x) {
  const s = x.sim, [A, B] = s.proposers; if (x.k === 0) { s.ask(0); x.k = 1; } else if (x.k === 1 && A.phase === 'ready' && quiet(x)) { cut(s, 0, ALL.filter((i) => !x.reach.includes(i))); s.propose(0); x.k = 2; }
  else if (x.k === 2 && quiet(x, 'accept')) { s.kill(0); s.ask(1, x.only); x.k = 3; } else if (x.k === 3 && B.phase === 'ready') { if (x.shy) x.k = 5; else { s.propose(1); x.k = 4; } } else if (x.k === 4 && quiet(x)) x.k = 5;
}
const duo = (reach, only, o = {}) => world(hand({ rules: { follow: o.follow || 'highest' } }), { reach, only, pace: 62, ...o }), relayed = (...a) => played(duo(...a), { live: (x, dt) => { relay(x); flow(x, dt * 6); }, until: (x) => x.k === 5 }).sim;
/* when can tea never change again? As soon as B gets tea from every three servers it may hear from */
const least = () => [0, 1, 2, 3, 4, 5].find((k) => TRIPLES.every((only) => relayed(ALL.slice(0, k), only).chosen.at(-1)?.v === 'tea'));
/* B may use its own wish, take what it hears of, or give up: which one ends with one value that somebody knows? */
const wise = () => [{ follow: 'own' }, {}, { shy: 1 }].findIndex((o) => { const s = relayed([0, 1, 2], [2, 3, 4], o); return !s.broken && s.proposers[1].knows; });
/* coffee is chosen, then an old "tea, 1" arrives: do two values come out if the servers take it? */
const old = (check) => { const s = first({ rules: { check } }); late(s, 0, () => 600); s.propose(0); late(s, 0, () => 0); s.ask(1); s.run(110); s.propose(1); s.run(1200); return s.broken; };
const DUEL = { auto: true, again: true, think: 120, wait: [0, 0] }, duel = (o) => { const s = new Paxos({ ...DUEL, ...o }); s.ask(0); s.run(100); return s; };
const endless = () => { const s = duel(); s.run(50); s.ask(1); s.run(20000); return !s.chosen.length; };

/* ---------- the story ---------- */
const CHAPTERS = [
  { name: 'One value, five servers', hook: 'Tea or coffee? Five servers have to keep one answer, whatever fails.', live: flow, start: () => world(hand()), steps: [
    { t: 'A takes number 1', s: 'A wants tea. It takes number 1 and asks all five servers to prepare for it.', do: [[.3, (x) => x.sim.ask(0)]], secs: .5, until: (x) => x.sim.servers.every((s) => s.promised === 1), is: (x) => x.sim.servers.every((s) => s.promised === 1 && !s.has) },
    { t: 'Five promises', s: 'Each one promises to refuse everything below 1. Nobody has a value yet, so A may ask for its own.', secs: .5, until: (x) => x.sim.proposers[0].phase === 'ready' && quiet(x), is: (x) => x.sim.proposers[0].heard.size === 3 && [...x.sim.proposers[0].heard.values()].every((v) => !v) },
    { t: 'The third one', key: 1, s: 'When three servers have it. The answers are still on their way to A, and tea is already final.', do: [[.3, (x) => { late(x.sim, 0, (i) => i * 22); x.sim.propose(0); }]], secs: .5, until: (x) => x.sim.chosen.length, is: (x) => one(x.sim, 'tea') && !x.sim.proposers[0].knows && ALL.filter((i) => x.sim.servers[i].has).length === 3 && least() === 3,
      ask: { q: 'A sends tea to all five. From when on can tea never change again?', options: [{ t: 'When A has sent it', no: 'a message can still get lost' }, { t: 'When three servers have it' }, { t: 'When A has three answers', no: 'it was final before they came back' }], right: () => { const k = least(); return k === 0 ? 0 : k === 3 ? 1 : 2; } } },
    { t: 'A hears of it', s: 'The answers reach A, and the other two servers write it down as well.', until: (x) => quiet(x), is: (x) => x.sim.proposers[0].knows === 'tea' && ALL.every((i) => has(x.sim, i, 'tea')) },
  ] },
  { name: 'The second proposer', hook: 'This time A dies halfway. Then B comes with a higher number, and it wants coffee.', live: flow, start: () => world(first()), steps: [
    { t: 'A dies halfway', bad: 1, s: 'Only S1, S2 and S3 get the tea, and A crashes. Tea is chosen, but nobody knows it.', do: [[.3, (x) => { cut(x.sim, 0, [3, 4]); x.sim.propose(0); }], [.9, (x) => x.sim.kill(0)]], until: (x) => quiet(x), is: (x) => one(x.sim, 'tea') && !x.sim.proposers[0].up && !x.sim.servers[3].has && !x.sim.servers[4].has },
    { t: 'B takes number 2', s: 'B asks with number 2. S1 and S2 do not answer, but the other three do. S3 tells B about tea.', do: [[.3, (x) => { cut(x.sim, 1, [0, 1]); x.sim.ask(1); }]], secs: .5, until: (x) => x.sim.proposers[1].phase === 'ready' && quiet(x), is: (x) => { const h = x.sim.proposers[1].heard; return h.size === 3 && h.get(2)?.v === 'tea' && !h.get(3) && !h.get(4); } },
    { t: 'One voice of three', key: 1, s: 'Tea. S1 and S2 may have it too, and B cannot see them. So it gives up coffee and finishes the work of A.', do: [[.5, (x) => x.sim.propose(1)]], secs: .8, until: (x) => quiet(x), is: (x) => x.sim.proposers[1].value === 'tea' && one(x.sim, 'tea') && ALL.every((i) => has(x.sim, i, 'tea')),
      ask: { q: 'One server reports tea, two have nothing. B has the highest number. What may it ask for?', options: [{ t: 'Coffee, two of three are free', no: 'S1 and S2 may have tea, and then both would be chosen' }, { t: 'Tea' }, { t: 'Nothing, it has to give up', no: 'then one dead proposer could stop everybody' }], right: wise } },
    { t: 'They always meet', s: 'Any three servers and any other three have at least one in common. Here it is S3, and it remembered.', do: [[.3, (x) => { x.groups = 1; x.ring('step', .8, 'bright'); }]], secs: 2.4, is: () => TRIPLES.length === 10 && TRIPLES.every((a) => TRIPLES.every((b) => a.some((i) => b.includes(i)))) },
  ] },
  { name: 'An old message', hook: 'Now nothing gets lost and nobody dies. One message is only very slow.', live: flow, start: () => world(first()), steps: [
    { t: 'Stuck on the way', s: 'A has its promises and sends tea. But the network is slow, and the messages crawl.', do: [[.3, (x) => { late(x.sim, 0, () => 400); x.sim.propose(0); late(x.sim, 0, () => 0); }]], secs: 2, is: (x) => x.sim.flying('accept') === 5 && !x.sim.servers.some((s) => s.has) },
    { t: 'B is faster', s: 'B asks with number 2. No server has a value yet, so B may ask for coffee, and coffee is chosen.', do: [[.2, (x) => x.sim.ask(1)], [2.6, (x) => x.sim.propose(1)]], until: (x) => x.sim.proposers[1].phase === 'done', is: (x) => one(x.sim, 'coffee') && x.sim.flying('accept') === 5 },
    { t: 'Tea arrives', key: 1, s: 'They refuse it. They have promised 2, and 1 is below that. Otherwise tea would be chosen as well.', secs: .5, until: (x) => quiet(x), is: (x) => one(x.sim, 'coffee') && x.sim.events.filter((e) => e.kind === 'refuse' && e.what === 'accept').length === 5 && old(false) && !old(true),
      ask: { q: 'Coffee is chosen. Now the old messages of A arrive: tea, with number 1. What do the servers do?', options: [{ t: 'Take tea, A was first', no: 'then tea and coffee would both be chosen' }, { t: 'Refuse it' }, { t: 'Keep both', no: 'a server keeps one value, the last one it accepted' }], right: () => (old(false) && !old(true) ? 1 : 0) } },
    { t: 'A tries again', s: 'A asks again, with number 3, and hears of coffee. So now it is A that has to give up its wish.', do: [[.2, (x) => x.sim.ask(0)], [2.6, (x) => x.sim.propose(0)]], until: (x) => quiet(x), is: (x) => x.sim.proposers[0].value === 'coffee' && x.sim.proposers[0].knows === 'coffee' && one(x.sim, 'coffee') },
  ] },
  { name: 'The duel', hook: 'Nothing fails, and both follow the rules. What can still go wrong?', live: flow, start: () => world(duel()), steps: [
    { t: 'B cuts in', s: 'A has its promises for 1. But before it sends tea, B asks with 2, and the servers promise it to B.', do: [[1, (x) => x.sim.ask(1)]], secs: 1.2, until: (x) => x.sim.servers.every((s) => s.promised === 2), is: (x) => x.sim.servers.every((s) => s.promised === 2 && !s.has) },
    { t: 'A cuts back', s: 'Tea comes too late, because 1 is below 2. A asks again, with 3, and now the coffee of B is too late.', secs: 1, until: (x) => x.sim.events.some((e) => e.kind === 'refuse' && e.p === 1), is: (x) => x.sim.servers.every((s) => s.promised === 3 && !s.has) && [0, 1].every((p) => x.sim.events.some((e) => e.kind === 'refuse' && e.p === p && e.what === 'accept')) },
    { t: 'Again and again', key: 1, bad: 1, s: 'Never. The numbers go up and up. Nothing wrong is chosen, but nothing is chosen at all.', live: (x, dt) => { x.pace = 320; flow(x, dt); }, secs: 5, is: (x) => !x.sim.chosen.length && x.sim.top > 8 && endless(),
      ask: { q: 'Each of them cuts the other one off, again and again. When do the rules of Paxos end this?', options: [{ t: 'After three rounds', no: 'no rule counts the rounds' }, { t: 'Never' }, { t: 'When one has the highest number', no: 'the other one takes a higher one' }], right: () => (endless() ? 1 : 0) } },
    { t: 'A random pause', key: 1, s: (x) => `Now a proposer pauses for a random time before it asks again. That is enough: ${x.sim.value || 'one of them'} gets through.`, live: (x, dt) => { x.pace = 90; x.sim.wait = [0, 400]; flow(x, dt); }, until: (x) => x.sim.proposers.some((p) => p.phase === 'done'), is: (x) => x.sim.chosen.length > 0 && !x.sim.broken },
  ] },
];
export const story = proves(CHAPTERS);

/* ---------- the scene ---------- */
export default {
  id: 'paxos-made-simple', rule: 'What three of five servers have accepted can never change, whoever asks next.', made: 'A real Paxos in your browser. A message takes 50 ms, shown 3 to 20 times slower',
  create({ ring, mini }) {
    const st = createStory(CHAPTERS, { ring }); let v = {}, seed = 3, spot = [], note = null;
    /* Break it: two proposers that go on asking. Once somebody knows the answer, the other one asks again: does it stay? */
    const roam = (x, dt) => {
      const s = x.sim; flow(x, dt); if (note && (note.left -= dt) < 0) note = null; if (s.broken) return; x.k += dt; if (s.t >= 150 && !x.b) { x.b = 1; if (!s.proposers[1].n) s.ask(1); }
      if (s.proposers.some((p) => p.phase === 'ask' || p.phase === 'ready' || p.phase === 'accept' || p.next < Infinity)) x.k = 0; else if (x.k > 1.6) { x.k = 0; const p = s.proposers.filter((q) => q.up).sort((a, b) => a.n - b.n)[0]; if (p) s.ask(p.id); }
    };
    const begin = () => { note = null; const s = new Paxos({ auto: true, again: true, think: 120, wait: [0, v.wait ?? 300], loss: (v.loss || 0) / 100, seed: seed++, rules: { follow: v.follow || 'highest', keep: v.keep !== 0 } }); s.ask(0); st.open(world(s, { pace: 90 }), roam); };
    if (mini) { let q = 2; const again = () => { const s = new Paxos({ auto: true, again: true, think: 60, wait: [0, 200], seed: q++ }); s.ask(0); st.open(world(s, { pace: 80 }), (x, dt) => { flow(x, dt); if (s.t >= 90 && !x.b) { x.b = 1; s.ask(1); } if (s.proposers.every((p) => p.phase === 'done') && (x.k += dt) > 1.2) again(); }); }; again(); }
    const scene = {
      chapters: st.chapters, follow: st.follow, tick: st.tick, get rest() { return st.rest; }, close: 'What a majority has accepted stays for ever. To get there at all, it helps when only one of them asks.',
      facts: () => { const s = st.x.sim; return [['Chosen', s.broken ? 'two values' : s.value || 'nothing yet'], ['Highest number', String(s.top)]]; },

      lead: 'You are the network. Lose messages, crash servers, and try to get two answers.',
      knobs: [
        { kind: 'dial', id: 'loss', name: 'Messages lost', value: 0, list: [0, 10, 20, 30, 40, 50], show: (n) => `${n}%` },
        { kind: 'dial', id: 'wait', name: 'Random pause', value: 300, list: [0, 50, 100, 300, 1000], show: (n) => (n ? `${n} ms` : 'none') },
        { kind: 'pick', id: 'follow', name: 'A proposer that hears of a value', value: 'highest', options: [['highest', 'takes it over'], ['own', 'keeps its own wish']] },
        { kind: 'pick', id: 'keep', name: 'A server that restarts', value: 1, options: [[1, 'remembers'], [0, 'has forgotten all']] },
        { kind: 'do', id: 'three', name: 'Restart S3, S4 and S5', what: 'all three at the same time' }, { kind: 'do', id: 'again', name: 'A new question', what: 'from the beginning' },
      ],
      free(x) { v = { ...x }; begin(); },
      set(x, id) {
        const s = st.x.sim, again = s.broken || id === '*' || id === 'wait' || (id === 'follow' && !s.chosen.length); v = { ...x }; if (again) begin(); else { s.loss = v.loss / 100; s.rules.follow = v.follow; s.rules.keep = !!v.keep; if (id === 'follow') { const p = s.proposers.find((q) => q.want !== s.value); s.wake(p.id); s.ask(p.id); } }
        const own = v.follow === 'own', text = { wait: v.wait ? `Whoever is cut off now waits for a random time, up to ${v.wait} ms, before it asks again.` : 'Whoever is cut off now asks again at once. Watch the numbers go up.', loss: v.loss ? `The network now loses ${v.loss} of 100 messages. Whoever hears nothing asks again.` : 'Now every message arrives.', follow: own ? 'Now a proposer ignores what it hears and asks for its own wish. Watch what gets chosen.' : 'Now a proposer takes over the value that it hears of.', keep: v.keep ? 'A server that restarts still knows its promise and its value.' : 'A server that restarts now has forgotten everything. Restart three of them.' }[id];
        if (text) note = { left: 3, text, bad: (id === 'follow' && own) || (id === 'keep' && !v.keep) || (id === 'wait' && !v.wait) };
      },
      press(id) {
        const x = st.x, s = x.sim; if (id === 'again') { begin(); return undefined; } if (id === 'three') {
          const p = s.proposers.find((q) => q.want !== s.value), next = s.value && !s.broken; [2, 3, 4].forEach((i) => { s.crash(i); s.start(i); x.hurt[i] = x.t; });
          if (next) { s.wake(p.id); [0, 1].forEach((i) => s.set(p.id, i, { late: 90 })); s.ask(p.id); [0, 1].forEach((i) => s.set(p.id, i, { late: 0 })); }                    // S1 and S2 are a little slower, as they may be
          note = { left: 3.4, text: s.rules.keep ? `All three are back and still know their promise and their value.${next ? ` ${NAME[p.id]} asks them, and hears of ${s.value}.` : ''}` : `All three are back and know nothing any more.${next ? ` ${NAME[p.id]} asks, and they are the first to answer.` : ''}`, bad: !s.rules.keep }; return undefined;
        }
        if (id[0] === 'p') { const p = s.proposers[+id[1]]; return { name: `Proposer ${NAME[p.id]}`, what: !p.up ? 'It has crashed. The servers do not need it for what is already chosen.' : `It wants ${p.want}${p.value && p.value !== p.want ? `, but it has heard of ${p.value} and asks for that` : ''}. Its number is ${p.n || 'not taken yet'}.`, acts: p.up ? [['Ask again now', () => s.ask(p.id)], ['Crash it', () => s.kill(p.id)]] : [['Start it again', () => { s.wake(p.id); s.ask(p.id); }]] }; }
        const i = +id[1], q = s.servers[i]; return { name: N(i), what: q.up ? `It has promised ${q.promised || 'nothing'} and accepted ${q.has ? `${q.has.v}, with number ${q.has.n}` : 'nothing yet'}.` : 'It is down. Three of five are enough to go on.', acts: [q.up ? ['Crash it', () => s.crash(i)] : ['Start it again', () => s.start(i)]] };
      },
      tell() {
        const s = st.x.sim, up = s.servers.filter((q) => q.up).length, tries = s.cutoff, p = s.proposers.find((q) => q.phase === 'ask' || q.phase === 'accept' || q.phase === 'ready'); if (note) return note;
        if (s.broken) { const [a] = s.chosen, b = s.chosen.find((c) => c.v !== a.v); return { bad: 1, text: `Two values are chosen: ${a.v} with number ${a.n}, and ${b.v} with number ${b.n}. Two readers can now get two answers.`, acts: [v.follow === 'own' ? ['Let it take over what it hears', (d) => d.put('follow', 'highest')] : ['Let servers remember', (d) => { d.put('keep', 1); begin(); }]] }; }
        if (up < 3) return { bad: 1, text: `Only ${up} of 5 servers are up. Nobody gets three promises, so nothing new can be chosen.`, acts: [['Start all servers', () => s.servers.forEach((q) => s.start(q.id))]] };
        if (s.value) return { text: `**${Big(s.value)}** is chosen, with number ${s.chosen[0].n}. ${s.top > s.chosen[0].n + 1 ? `The last number was ${s.top}, and everybody who asks still hears ${s.value}.` : 'Now both ask again and again. Does it stay?'}`, acts: [['Let them ignore it', (d) => d.put('follow', 'own')], ['A new question', begin]].slice(v.follow === 'own' ? 1 : 0) };
        if (tries > 5) return { bad: 1, text: `Nothing is chosen after ${tries} tries. ${v.loss ? 'Messages get lost, or the other one cuts in.' : 'Each of the two cuts the other one off.'}`, acts: v.wait < 300 ? [['Let them pause at random', (d) => d.put('wait', 300)]] : [] };
        return { text: p ? `${NAME[p.id]} has number ${p.n} and ${p.phase === 'accept' ? `asks for ${p.value}` : `${p.heard.size} of 3 promises`}. Nothing is chosen yet.` : 'Both pause before they try again.' };
      },
      meters() { const s = st.x.sim; return [['Chosen', s.broken ? 'two values' : s.value || 'nothing', s.broken], ['Highest number', String(s.top)], ['Tries cut off', String(s.cutoff), !s.value && s.cutoff > 5], ['Messages lost', String(s.lost)]]; },
      spots: () => spot,

      mission: {
        name: 'One voice is no majority', say: 'B asks three servers what they know. Then it has to decide.', tempt: '"One of three servers reports tea. **One voice is no majority**, so B may ignore it. B gives up its own wish only when two of its three answers say the same."', goal: 'Find a case in which two different values get chosen.',
        knobs: [{ kind: 'pick', id: 'reach', name: 'The tea of A reaches, then A crashes', value: 2, options: [[1, 'S1'], [2, 'S1, S2'], [3, 'S1, S2, S3'], [4, 'S1 to S4']] }, { kind: 'pick', id: 'only', name: 'B hears from', value: 1, options: [[0, 'S1, S2, S3'], [1, 'S2, S3, S4'], [2, 'S3, S4, S5']] }],
        check(q) {
          const only = [0, 1, 2].map((i) => i + q.only), s = relayed(ALL.slice(0, q.reach), only, { follow: 'most' }), B = s.proposers[1], who = [...B.heard].filter(([, h]) => h).map(([i]) => N(i));
          if (s.broken) return { ok: 'broken', said: `Tea was chosen on S1, S2 and S3. B heard of it only from ${list(who)}, ignored it, and got coffee chosen as well.` };
          return { ok: 'same', said: B.value === 'tea' ? `${list(who)} report tea, so B takes it over. One value, nothing breaks.` : who.length ? `Only ${list(who)} reports tea, and B ignores it. That was right: tea was on ${q.reach} of 5 servers, so it was never chosen.` : `Nobody tells B of tea. It was on ${q.reach} of 5 servers, so it was never chosen, and coffee is the only value.` };
        },
        watch: (q) => `The tea of A reaches ${q.reach === 1 ? 'S1' : q.reach === 2 ? 'S1 and S2' : q.reach === 3 ? 'S1, S2 and S3' : 'S1 to S4'}. Then B hears from ${list([0, 1, 2].map((i) => N(i + q.only)))}.`,
        hint: 'Tea has to be chosen first. Then B must hear from as few of those servers as possible.', breaks: { reach: 3, only: 2 },
        why: 'B sees three servers, never all five. The one voice that it hears can stand for two more that it cannot see. So Paxos takes over a value even if a single server reports it, and if there are several, the one with the highest number.',
      },
      stand(q) { st.open(world(hand(), { reach: ALL.slice(0, q.reach) }), () => {}); },
      trial(q, instant) { st.play(duo(ALL.slice(0, q.reach), [0, 1, 2].map((i) => i + q.only), { follow: 'most' }), { live: (x, dt) => { relay(x); flow(x, dt); }, until: (x) => x.k === 5 }, instant); },
      draw,
    };

    function draw(p) {
      const x = st.x; if (!x) return; const s = x.sim, { w, h, slim: S } = p, M = p.mini, t = small(p), n = s.n, cw = M ? 74 : S ? 152 : clamp(w * .37, 320, 380), x0 = (w - cw) / 2, head = M ? 7 : S ? 22 : 40, foot = M ? 5 : S ? 24 : 10, pitch = (h - head - foot) / n, rh = pitch - (M ? 5 : S ? 6 : 12), Y = (i) => head + pitch * i, mid = (i) => Y(i) + rh / 2;
      const z = M ? .5 : S ? .5 : 1.35, PX = [0, 1].map((i) => { const a = M ? 24 : S ? 30 : w * .105; return i ? w - a : a; }), py = M ? h * .64 : S ? 66 : 128, side = (i) => (i ? -1 : 1), port = (i) => [PX[i] + side(i) * 19 * z, py - 18 * z], dock = (i, k) => [i ? x0 + cw : x0, mid(k)], fresh = (l, k) => (l[k] === undefined ? 0 : clamp(1 - (x.t - l[k]) / .7));
      const answer = s.chosen[0], wrong = s.chosen.find((c) => c.v !== answer.v), kept = (k) => { const q = s.servers[k]; return q.has && s.chosen.some((c) => c.n === q.has.n && c.by.includes(k)); };

      /* cables, then the messages on them */
      for (const i of [0, 1]) for (let k = 0; k < n; k++) cable(p, `c${i}${k}`, port(i), dock(i, k), { warm: s.messages.some((m) => m.p === i && m.s === k) ? 1 : 0, dim: !s.proposers[i].up || !s.servers[k].up ? 1 : 0, cut: s.link.get(`${i}:${k}`)?.cut && s.proposers[i].phase !== 'idle' ? 1 : 0 });

      /* the servers: what each has promised, and what it has accepted */
      if (S) { p.word('h1', x0 + 47, 15, 'promise', { size: 14, align: 'center' }); p.word('h2', x0 + 109, 15, 'value', { size: 14, align: 'center' }); }
      s.servers.forEach((q, k) => {
        const hit = fresh(x.hurt, k), on = kept(k) ? 1 : 0, bad = wrong && on ? 1 : 0, y = Y(k), v = q.has?.v; p.plate('s' + k, x0, y, cw, rh, { see: .85, fill: [14, 23, 33], r: M ? 4 : 9, warm: on && !bad ? 1 : x.groups && k === 2 ? 1 : 0, bad: Math.max(bad, hit), a: q.up ? 1 : .45 });
        if (M) { p.bar('v' + k, x0 + 22, y + 3.5, cw - 26, rh - 7, { color: v ? INKED[v] : [30, 43, 57], r: 3 }); p.bar('g' + k, x0 + 4, y + 3.5, 14, rh - 7, { color: q.promised ? [92, 108, 124] : [30, 43, 57], warm: fresh(x.touch, k) * .7, r: 3 }); return; }
        p.word('n' + k, x0 + (S ? 5 : 15), mid(k) + (S ? 5 : 6), N(k), { size: S ? 14 : 18, weight: 700, color: q.up ? PAPER : CORAL }); const dim = q.up ? 0 : 1;
        if (S) { p.cell('g' + k, x0 + 29, y + 4, 36, rh - 10, q.promised || '', { size: 15, thick: 2, dim, heat: fresh(x.touch, k) * .8 * (v ? 0 : 1), bad: hit }); p.cell('v' + k, x0 + 71, y + 4, 76, rh - 10, v ? `${v}, ${q.has.n}` : '', { size: 14, thick: 2, dim, tint: v ? INKED[v] : 0 }); return; }
        const a = x0 + 54, b = (cw - 66) * .42, c = (cw - 66) - b - 8, H = rh - 15; p.chip('g' + k, a, y + 6, b, H, 'promised', q.promised || 'nothing', { size: q.promised ? 21 : 16, dim, heat: fresh(x.touch, k) * .8 * (v ? 0 : 1), bad: hit }); p.chip('v' + k, a + b + 8, y + 6, c, H, v ? `accepted, with ${q.has.n}` : 'accepted', v || 'nothing', { size: v ? 21 : 16, dim, tint: v ? INKED[v] : 0 });
      });
      if (x.groups && !M) p.raw((g) => { [[0, 2, x0 - 9, -1, BRIGHT.tea], [2, 4, x0 + cw + 9, 1, YELLOW]].forEach(([a, b, X, d, col]) => { g.lineCap = 'round'; for (const [c, l] of [['rgba(6,11,17,.95)', 8], [css(col), 3.4]]) { g.strokeStyle = c; g.lineWidth = l; g.beginPath(); g.moveTo(X - d * 6, Y(a) + 2); g.lineTo(X, Y(a) + 2); g.lineTo(X, Y(b) + rh - 2); g.lineTo(X - d * 6, Y(b) + rh - 2); g.stroke(); } }); });

      /* the two proposers: what each wants, its number, and what it asks for */
      s.proposers.forEach((q, i) => {
        const X = PX[i], busy = q.phase === 'ask' || q.phase === 'accept' || q.phase === 'ready', forced = q.value && q.value !== q.want, gone = !q.up; unit(p, 'p' + i, 'app', X, py, { z, act: busy ? .9 : .3, on: busy ? 1 : 0, off: gone ? 1 : 0, bad: gone ? 1 : 0 });
        if (M) { p.bar('w' + i, X - 15, h - 14, 30, 8, { color: INKED[q.value || q.want], r: 3, dim: gone ? 1 : 0 }); return; }
        const W = S ? 56 : 116, H = S ? 21 : 34, y = py + (S ? 14 : 34), out = s.proposers[i].phase === 'out', teller = forced && [...q.heard].filter(([, h]) => h?.v === q.value).sort((a, b) => b[1].n - a[1].n)[0]?.[0];
        p.word('pn' + i, X, y + (S ? 12 : 16), S ? NAME[i] : `${NAME[i]} wants`, { size: S ? 15 : 17, weight: 700, align: 'center', color: gone ? GREY : PAPER }); p.cell('w' + i, X - W / 2, y + (S ? 18 : 26), W, H, q.want, { size: S ? 14 : 18, tint: INKED[q.want], dim: forced || gone ? 1 : 0, thick: S ? 2 : 4 });
        const y2 = y + (S ? 44 : 84); if (forced) { if (!S) p.word('m' + i, X, y2 + 3, 'but asks for', { size: t, align: 'center', color: PAPER }); p.cell('f' + i, X - W / 2, y2 + (S ? 0 : 12), W, H, q.value, { size: S ? 14 : 18, tint: INKED[q.value], dim: gone ? 1 : 0, thick: S ? 2 : 4, from: { x: dock(i, 0)[0] - (i ? 0 : W), y: mid(teller ?? 2) - H / 2 } }); }
        const y3 = S ? y + 86 : y2 + (forced ? 78 : 24), asks = q.phase === 'ask' || q.phase === 'ready', gives = q.phase === 'accept' || q.phase === 'done', got = asks ? [...q.heard.keys()] : gives ? [...q.oks] : [], c = Math.min(3, got.length), what = asks ? 'promises' : 'answers', say = gone ? 'crashed' : out ? 'cut off' : q.phase === 'done' ? (S ? 'knows' : 'knows the answer') : asks || gives ? (S ? `${c} of 3` : `${c} of 3 ${what}`) : '';
        if (q.n) p.word('no' + i, X, y3, S ? `no. ${q.n}` : `number ${q.n}`, { size: S ? 15 : 21, weight: 700, align: 'center', color: gone ? GREY : PAPER }); if (say) p.word('sa' + i, X, y3 + (S ? 18 : 23), say, { size: t, align: 'center', color: gone || out ? CORAL : q.phase === 'done' ? YELLOW : SUB });
        /* the three answers it needs: from whom, and what each of them has reported */
        if (!S && q.n) for (let j = 0; j < 3; j++) { const id = got[j], told = asks && q.heard.get(id); p.cell(`a${i}${j}`, X - 57 + 39 * j, y3 + 34, 36, 25, id === undefined ? '' : N(id), { size: 14.5, thick: 3, ghost: id === undefined || gone ? 1 : 0, tint: told ? INKED[told.v] : 0, on: gives && !gone ? 1 : 0 }); }
      });

      /* what really holds. No machine in the picture can see this */
      if (!M) p.word('head', w / 2, S ? h - 7 : 25, wrong ? `${Big(answer.v)} and ${wrong.v} are both chosen` : answer ? `${Big(answer.v)} is chosen` : 'Nothing is chosen yet', { size: S ? 15 : 19, weight: 700, align: 'center', color: wrong ? CORAL : answer ? YELLOW : SUB });
      const at = {}, gap = M ? 0 : S ? 17 : 30; for (const i of [0, 1]) { at['p' + i] = port(i); for (let k = 0; k < n; k++) { const [a, b] = dock(i, k); at[`s${k}:${i}`] = [a - side(i) * gap, b]; } }                       // a message stops before the card, so its words never cover the name
      const words = (m) => (m.kind === 'prepare' ? (S ? `${m.n}?` : `prepare ${m.n}`) : m.kind === 'accept' ? `${m.v}, ${m.n}` : m.kind === 'no' ? 'no' : m.kind === 'ok' ? 'ok' : m.has ? (S ? m.has.v : `${m.has.v}, with ${m.has.n}`) : S ? 'yes' : 'promise');
      const out = (m) => m.kind === 'prepare' || m.kind === 'accept', row = (m) => (m.s === 2 ? -1 : m.s < 2 ? m.s : 5 - m.s);                                    // the middle one and the outer ones get their words first
      air(p, { air: [...s.messages].sort((a, b) => row(a) - row(b)).map((m) => { const u = 1 - m.left / m.long, a = 'p' + m.p, b = `s${m.s}:${m.p}`; return { from: out(m) ? a : b, to: out(m) ? b : a, u, label: words(m), bad: m.kind === 'no' || (m.lost && u > m.lost - .16) ? 1 : 0, tint: m.kind === 'prepare' ? BLUE : m.kind === 'accept' ? BRIGHT[m.v] : m.has ? BRIGHT[m.has.v] : MILD }; }).filter((f) => f.u > .01) }, at, { bend: 0 });
      spot = M ? [] : [...s.servers.map((q, k) => ({ id: 's' + k, label: `${N(k)}, ${q.up ? 'a server' : 'down'}`, x: x0, y: Y(k), w: cw, h: rh })), ...[0, 1].map((i) => ({ id: 'p' + i, label: `Proposer ${NAME[i]}`, x: clamp(PX[i] - 44 * z, 0, w - 88 * z), y: Math.max(0, py - 74 * z), w: 88 * z, h: 96 * z }))];
    }
    return scene;
  },
};
