/* Two-phase commit: one transfer, three databases, one coordinator with a log. The picture shows a small simulation: every message is a
   parcel, and nobody knows more than what has reached it. */
import { createStory, proves, played, unit, cable, air, badge, padlock, panel, small } from '../kit.js';
import { clamp, css, YELLOW, BLUE, TEAL, CORAL, GREY, PAPER, SUB } from '../pen.js';

/* ---------- the rules ---------- */
const DBS = ['anna', 'ben', 'book'], ENDS = ['committed', 'aborted'], LINE = 'Anna to Ben: 100';
export const fresh = (o = {}) => ({ up: 1, log: [LINE], votes: {}, cash: { anna: 500, ben: 200, book: 0 }, db: Object.fromEntries(DBS.map((d) => [d, { state: '', clock: 0 }])), out: 0, can: 1, quiet: 'wait', line: 0, copies: 0, lead: 0, plan: {}, at: 0, gap: .5, dark: 0, ...o });
const locked = (x) => DBS.filter((d) => x.db[d].state === 'prepared'), did = (x, s) => DBS.filter((d) => x.db[d].state === s).length, decided = (x) => x.log.includes('commit') || x.log.includes('abort'), money = (x) => x.cash.anna + x.cash.ben;
const split = (x) => did(x, 'committed') > 0 && did(x, 'aborted') > 0, liar = (x) => decided(x) && did(x, x.log.includes('commit') ? 'aborted' : 'committed') === 3;
function order(x) { x.send('client', 'boss', '100 to Ben', { secs: 1.1, then: (x) => { x.log.push(LINE); x.ring('add'); } }); }
function ask(x) { x.asked = 1; DBS.forEach((d) => x.send('boss', d, 'prepare', { secs: 1, then: (x) => prepare(x, d) })); }
function prepare(x, d) { const q = x.db[d], yes = x.can || d !== 'ben'; if (q.state || (x.out && d === 'ben')) return; q.state = yes ? 'prepared' : 'aborted'; x.ring(yes ? 'step' : 'no', DBS.indexOf(d) / 2); if (!x.mum) vote(x, d); }
function vote(x, d) { const yes = x.db[d].state === 'prepared'; x.send(d, 'boss', yes ? 'yes' : 'no', { secs: 1, bad: !yes, tint: TEAL, then: (x) => { if (x.up) x.votes[d] = yes ? 'yes' : 'no'; } }); }
const votes = (x) => { x.mum = 0; DBS.forEach((d) => vote(x, d)); };
/* the line that decides. From then on Anna may hear the result, whatever happens to the coordinator */
function write(x) { if (!x.up || decided(x)) return; x.log.push(DBS.every((d) => x.votes[d] === 'yes') ? 'commit' : 'abort'); x.ring('hit'); }
function answer(x) { const w = x.log.at(-1); if (!x.up || !decided(x) || x.said) return; x.said = w; x.send('boss', 'client', w === 'commit' ? 'done' : 'not sent', { secs: 1.1, tint: YELLOW, bad: w === 'abort', then: (x) => { x.heard = w; } }); }
function tell(x, list = DBS) { const w = x.log.at(-1); list.forEach((d) => x.send('boss', d, w, { secs: 1, tint: YELLOW, bad: w === 'abort', then: (x) => { if (!(x.out && d === 'ben')) settle(x, d, w); } })); }
function settle(x, d, w) {
  const q = x.db[d]; if (!ENDS.includes(q.state)) { q.state = w === 'commit' ? 'committed' : 'aborted'; x.ring(w === 'commit' ? 'step' : 'off', DBS.indexOf(d) / 2, 'bright'); if (w === 'commit') { if (d === 'anna') x.cash.anna -= 100; if (d === 'ben') x.cash.ben += 100; if (d === 'book') x.cash.book++; } }
}
/* who waits may ask the others: if one of them has heard the decision, that is it. If all of them only said yes, nobody is any wiser */
function around(x) {
  x.clue = 0; x.round = 1; for (const d of locked(x)) for (const o of DBS) if (o !== d && !(x.out && (o === 'ben' || d === 'ben'))) x.send(d, o, 'heard?', { secs: .9, then: (x) => { const s = x.db[o], knows = ENDS.includes(s.state) && !s.alone; x.send(o, d, knows ? (s.state === 'committed' ? 'commit' : 'abort') : 'no', { secs: .9, tint: knows ? YELLOW : GREY, then: (x) => { x.round = 2; if (knows) { x.clue = 1; settle(x, d, s.state === 'committed' ? 'commit' : 'abort'); } } }); } });
}
const crash = (x) => { x.up = 0; x.ring('no'); }, back = (x) => { x.up = 1; x.dark = 0; if (!decided(x)) x.log.push('abort'); x.ring('add'); tell(x); answer(x); };
/* who has promised waits while the coordinator is down, or while it still hopes for a vote. Its clock runs four times as fast as the picture */
const wait = (x, dt) => { if (!x.up || (x.out && !x.votes.ben)) for (const d of locked(x)) if (!(x.out && d === 'ben')) x.db[d].clock += dt * 4; };

/* one transfer by itself, with a crash after one of the coordinator's steps */
const WHEN = ['before it asks', 'after it asked', 'after the votes', 'after it wrote it down', 'after it told one', 'after it told all'], TODO = [() => {}, ask, () => {}, (x) => { write(x); answer(x); }, (x) => tell(x, ['anna']), (x) => tell(x, ['ben', 'book'])];
export function drive(x, dt) {
  wait(x, dt); if (x.quiet !== 'wait') for (const d of locked(x)) if (x.db[d].clock >= 10 && !(x.out && d === 'ben')) { settle(x, d, x.quiet); x.db[d].alone = 1; }
  if (!x.up || x.out) { x.dark += dt; if (x.returns && x.dark > x.returns) { if (x.out) { x.out = 0; x.dark = 0; if (x.db.ben.state === 'prepared') x.send('ben', 'boss', 'and?', { secs: 1, then: (x) => { if (x.up && decided(x)) tell(x, ['ben']); } }); else if (x.up && decided(x)) tell(x, ['ben']); } else back(x); } }
  if (!x.up || x.air.length) return; x.gap -= dt; if (x.gap > 0) return; x.gap = .35;
  if (x.at < 6) { if (x.at === 3 && x.out && !x.votes.ben) { x.slow = (x.slow || 0) + 1.4; if (x.slow < 10) return; } TODO[x.at](x); if (x.plan.when === x.at) { x.hit = 1; if (x.plan.who === 'boss') { crash(x); if (x.at === 4 || x.at === 5) x.gap = 0; } if (x.plan.who === 'ben') { x.out = 1; x.ring('no'); } } x.at++; } else if (!x.out && DBS.every((d) => ENDS.includes(x.db[d].state) || !x.db[d].state)) x.over = (x.over || 0) + 1;
}
export const result = (o) => played(fresh({ returns: 5, ...o }), { live: drive, until: (x) => x.over });

/* When is it final? Crash and restart after each of the three moments: from which one on does everybody commit? */
const final = () => [2, 3, 5].findIndex((when) => did(result({ plan: { who: 'boss', when } }), 'committed') === 3);
/* What may a prepared database do alone? Try it in every crash that looks the same to it: whatever never splits anything is safe */
const alone = () => ['commit', 'abort', 'wait'].findIndex((quiet) => [2, 3, 4].every((when) => [1, 0].every((can) => { const x = result({ quiet, can, plan: { who: 'boss', when } }); return !split(x) && !liar(x) && !(can === 0 && did(x, 'committed')) && !(x.log.includes('abort') && did(x, 'committed')); })));

/* ---------- the story ---------- */
/* all three have promised. mum: they have not said it yet */
const prepared = (o = {}) => { const { t, now, air, ring, send, ...rest } = played(fresh({ mum: 1, ...o }), { do: [[0, ask]], secs: 2 }); return rest; }, promised = (o) => prepared({ mum: 0, ...o });
const CHAPTERS = [
  { name: 'Three times yes', hook: 'One transfer, three databases. How do all of them save it, or none?', start: () => fresh({ log: [], mum: 1 }), steps: [
    { t: 'One transfer', s: 'Anna sends Ben 100. Her account, his account and the journal live on three databases.', do: [[.2, order]], is: (x) => x.log.length === 1 && !locked(x).length },
    { t: 'Can you commit?', s: 'The coordinator asks all three to prepare. Each one writes the change to its disk and locks its row.', key: 1, do: [[.2, ask]], is: (x) => locked(x).length === 3 && !Object.keys(x.votes).length },
    { t: 'Three promises', s: 'All three say yes. A yes is a promise: from now on, none of them may back out alone.', do: [[.2, votes]], is: (x) => DBS.every((d) => x.votes[d] === 'yes') && locked(x).length === 3 },
    { t: 'One line decides', key: 1, s: 'When the coordinator writes it down. Anna hears that it is done, and even a crash cannot undo it.', do: [[.4, write], [1.2, answer]], secs: 2.4, is: (x) => x.log.at(-1) === 'commit' && x.heard === 'commit' && locked(x).length === 3 && final() === 1,
      ask: { q: 'Three yes votes are in. When is the transfer final?', options: [{ t: 'With the third yes', no: 'the coordinator could still abort' }, { t: 'When the coordinator writes it down' }, { t: 'When the last one commits', no: 'it was final before that' }], right: final } },
    { t: 'Everybody commits', s: 'Now it tells all three. They commit, and the locks open. Anna has 400, Ben has 300.', do: [[.2, (x) => tell(x)]], is: (x) => did(x, 'committed') === 3 && x.cash.anna === 400 && x.cash.ben === 300 },
  ] },
  { name: 'One says no', hook: 'Any of the three may say no. What do the other two do then?', start: () => fresh({ can: 0 }), steps: [
    { t: 'Ben is blocked', s: 'Ben’s account is blocked. His database cannot promise anything, so it votes no.', bad: 1, do: [[.2, ask]], is: (x) => x.votes.ben === 'no' && x.votes.anna === 'yes' },
    { t: 'Two against one', key: 1, s: 'Nobody commits. One no is enough, because half a transfer is worse than none.', do: [[.3, write], [1, (x) => tell(x)]], is: (x) => did(x, 'aborted') === 3,
      ask: { q: 'Two say yes, one says no. What happens?', options: [{ t: 'The two with a yes commit', no: 'then Anna pays and Ben gets nothing' }, { t: 'Nobody commits' }, { t: 'It asks Ben’s database again', no: 'a no is final for this transfer' }], right: () => { const n = did(result({ can: 0 }), 'committed'); return n === 0 ? 1 : n === 2 ? 0 : 2; } } },
    { t: 'As if it never was', s: (x) => `Anna hears: not sent. Every row is as it was, and no lock is left. Money in all: ${money(x)}.`, do: [[.2, answer]], is: (x) => money(x) === 700 && !locked(x).length && x.heard === 'abort' },
  ] },
  { name: 'The coordinator dies', hook: 'All three promise again. Then the coordinator goes dark.', start: () => prepared(), steps: [
    { t: 'Waiting for a word', s: 'A new transfer. All three say yes, keep their rows locked and wait for one word.', do: [[.2, votes]], is: (x) => locked(x).length === 3 && x.up && DBS.every((d) => x.votes[d] === 'yes') },
    { t: 'Lights out', bad: 1, s: 'The coordinator crashes. Nobody has heard what it decided, or if it decided at all.', do: [[.5, crash]], secs: 1.7, is: (x) => !x.up && locked(x).length === 3 },
    { t: 'Alone with a yes', key: 1, bad: 1, s: 'Only wait. It may be commit, it may be abort, and a wrong guess splits the money.', live: wait, secs: 3.4, is: (x) => locked(x).length === 3 && x.db.ben.clock > 10,
      ask: { q: 'Nobody has heard a decision. What may a prepared database do on its own?', options: [{ t: 'Commit: it said yes', no: 'it only knows its own vote' }, { t: 'Abort: nobody answers', no: 'another one may have been told to commit' }, { t: 'Only wait' }], right: alone } },
    { t: 'The queue behind it', bad: 1, s: 'A second payment needs Anna’s row. The lock is shut, so it has to wait as well.', live: wait, do: [[.2, (x) => x.send('client', 'anna', 'pay 20', { secs: 1.1, then: (x) => { x.line = 1; x.ring('no'); } })]], secs: 2.4, is: (x) => x.line === 1 && x.db.anna.state === 'prepared' },
    { t: 'It comes back', key: 1, s: 'Its log holds no decision. So nothing was final, and it tells all three to abort.', do: [[.6, back], [2.2, (x) => { x.line = 0; }]], is: (x) => x.up && did(x, 'aborted') === 3 && money(x) === 700 },
  ] },
  { name: 'A log that survives', hook: 'Everything hangs on one machine. What if its log lives on three?', start: () => promised({ copies: 3, on: 1 }), steps: [
    { t: 'Three copies', s: 'Three machines now keep the coordinator’s log together, with Raft or Paxos.', do: [[.3, (x) => { x.on = 3; x.ring('add'); }], [1, (x) => { copy(x, 0, 1, 0); copy(x, 0, 2, 0); }]], is: (x) => x.on === 3 && locked(x).length === 3 },
    { t: 'The same crash', bad: 1, s: 'The decision is on two of three machines. Then the first one dies.', do: [[.4, (x) => { write(x); x.held = 1; }], [1, (x) => copy(x, 0, 1, 1)], [2.4, crash]], secs: 3.2, is: (x) => !x.up && x.log.includes('commit') && x.held === 2 },
    { t: 'Who tells them?', key: 1, s: 'Another machine of the group. It reads the same line and finishes the job.', do: [[.6, (x) => { x.lead = 1; x.up = 1; x.ring('add'); }], [1.2, (x) => copy(x, 1, 2, 1)], [2, (x) => { tell(x); answer(x); }]], is: (x) => x.lead === 1 && did(x, 'committed') === 3 && x.heard === 'commit',
      ask: { q: 'All three databases are still prepared. Who tells them now?', options: [{ t: 'Nobody, they wait again', no: 'the line is still there, on the second machine' }, { t: 'Another machine of the group' }, { t: 'The databases vote once more', no: 'they have voted, and a yes stays a yes' }], right: () => { const x = createStory(CHAPTERS); x.follow(3, 2, true); return did(x.x, 'committed') === 3 ? (x.x.lead > 0 ? 1 : 2) : 0; } } },
    { t: 'What it costs', s: 'Every decision now waits until two of three machines have it. Google’s Spanner runs it over groups like this.', do: [[.4, (x) => { x.well = 1; x.ring('add'); }], [1, (x) => copy(x, 1, 0, 0)]], is: (x) => x.held === 3 && x.well && money(x) === 700 },
  ] },
];
/* one line of the log goes to another machine of the group */
function copy(x, a, b, more) { x.send('boss' + a, 'boss' + b, more ? x.log.at(-1) : '', { secs: .9, tint: YELLOW, then: (x) => { x.held = (x.held || 0) + more; x.ring('step', .3 + b * .2, 'soft'); } }); }
export const story = proves(CHAPTERS);

/* ---------- the scene ---------- */
export default {
  id: 'two-phase-commit', rule: 'First everybody promises, then one line decides for all.', made: 'A simulation in slow motion. The clock of a waiting database runs faster',
  create({ ring, mini }) {
    const st = createStory(CHAPTERS, { ring }); let v = {}, off = 0, note = null;
    const plan = (v) => fresh({ can: v.vote !== 'no', quiet: v.quiet || 'wait', plan: v.who === 'none' ? {} : { who: v.who, when: v.when } });
    const roll = (x, dt) => { drive(x, dt); if (note && (note.left -= dt) < 0) note = null; if (x.over && (off += dt) > (split(x) || liar(x) ? 6 : 2.6)) { off = 0; st.open(plan(v), roll); } };
    const begin = () => { off = 0; note = null; st.open(plan(v), roll); }, hint = (text) => { note = { text, left: 3 }; };
    if (mini) { let n = 0; const loop = (x, dt) => { drive(x, dt); if (x.over && (off += dt) > 1.2) { off = 0; n++; st.open(fresh({ returns: 2.4, gap: .1, plan: n % 2 ? { who: 'boss', when: 2 } : {} }), loop); } }; st.open(fresh({ gap: .1 }), loop); }
    const end = (x) => (split(x) ? 'split' : liar(x) ? 'liar' : did(x, 'committed') === 3 ? 'yes' : did(x, 'aborted') === 3 ? 'no' : '');
    const scene = {
      chapters: st.chapters, follow: st.follow, tick: st.tick, get rest() { return st.rest; }, close: 'Two-phase commit never splits a transfer. The price is that somebody may have to wait.',
      facts: () => [['Rows locked', locked(st.x).length], ['Money in all', money(st.x)]],

      lead: 'Crash somebody at the worst moment and see who is left holding a lock.',
      knobs: [
        { kind: 'dial', id: 'when', name: 'It crashes', value: 2, list: [0, 1, 2, 3, 4, 5], show: (n) => WHEN[n] },
        { kind: 'pick', id: 'who', name: 'Who crashes', value: 'boss', options: [['none', 'nobody'], ['boss', 'the coordinator'], ['ben', 'Ben’s database']] },
        { kind: 'pick', id: 'quiet', name: 'A prepared database that hears nothing', value: 'wait', options: [['wait', 'waits'], ['abort', 'aborts after 10 s'], ['commit', 'commits after 10 s']] },
        { kind: 'pick', id: 'vote', name: 'Ben’s database votes', value: 'yes', options: [['yes', 'yes'], ['no', 'no']] },
        { kind: 'do', id: 'back', name: 'Restart what is down', what: 'it reads its log and goes on' }, { kind: 'do', id: 'again', name: 'Another transfer', what: 'from the beginning' },
      ],
      free(x) { v = { ...x }; begin(); },
      set(x, id) { v = { ...x }; const s = st.x; if (id === 'quiet' && s.hit && !s.over && locked(s).length) { s.quiet = v.quiet; return; } begin(); },      // who waits already hears the new rule at once
      press(id) {
        const x = st.x, up = () => { if (x.up && !x.out) return; x.returns = .001; }; if (id === 'again') { begin(); return undefined; } if (id === 'back') { if (x.up && !x.out) hint('Nothing is down right now.'); else up(); return undefined; }
        if (id === 'boss') return { name: 'The coordinator', what: !x.up ? 'It is down. Whatever it decided is in its log.' : decided(x) ? `Its log says ${x.log.at(-1)}. That is final.` : 'It has not decided yet.', acts: [x.up ? ['Crash it now', () => { x.hit = 1; crash(x); }] : ['Restart it', up]] };
        const q = x.db[id], away = id === 'ben' && x.out, acts = id === 'ben' ? [away ? ['Restart it', up] : ['Crash it now', () => { x.hit = x.out = 1; x.dark = 0; }]] : []; if (!away && !x.up && q.state === 'prepared') acts.push(['Ask the other two', () => around(x)]);
        return { name: NAMES[id], what: away ? 'It is down. A promise it gave is still on its disk.' : q.state === 'prepared' ? 'It has said yes and holds its lock until it hears a decision.' : ENDS.includes(q.state) ? `It has ${q.state}${q.alone ? ', without asking anybody' : ''}. Its row is free.` : 'It has not been asked yet.', acts };
      },
      tell() {
        const x = st.x, n = locked(x).length, sec = Math.floor(Math.max(0, ...locked(x).map((d) => x.db[d].clock))), e = end(x), lost = 700 - money(x), who = v.who === 'ben' ? 'Ben’s database' : 'The coordinator', patient = [['Let them wait instead', (d) => d.put('quiet', 'wait')]]; if (note) return note;
        if (e === 'split') return { text: `Split. ${did(x, 'committed')} committed, ${did(x, 'aborted')} aborted. ${lost > 0 ? `${lost} has left Anna and never reached Ben.` : lost < 0 ? `Ben got ${-lost} that nobody paid.` : 'The journal is wrong.'}`, bad: 1, acts: patient };
        if (e === 'liar') return { text: x.log.includes('commit') ? 'Anna was told that it is done, but all three gave up. Nothing was saved.' : 'All three committed on their own. The coordinator finds no decision in its log and tells Anna: not sent.', bad: 1, acts: patient };
        if (e === 'yes' && !decided(x)) return { text: 'All three committed on their own, and nobody knows if they were allowed to. What will the coordinator say?', bad: 1, acts: [['Restart it', () => scene.press('back')]] };
        if (e === 'yes') return { text: `All three committed, and the locks are open.${x.clue ? ' Somebody had heard the decision, and that was enough.' : ''}`, acts: v.who === 'none' ? [['Crash the coordinator', (d) => d.put('who', 'boss')]] : [['Crash it earlier', (d) => d.put('when', 2)]] };
        if (e === 'no') return { text: x.log.includes('abort') || !x.up ? 'All three aborted. Nothing has changed, and nothing is locked.' : 'Nothing was saved anywhere.', acts: x.up ? [] : [['What if it had told one?', (d) => d.put('when', 4)]] };
        if (!x.up && n) return { text: x.round === 2 && !x.clue ? `Nobody else has heard anything either. ${n} rows stay locked, now for ${sec} seconds.` : `The coordinator is down. ${n} ${n === 1 ? 'row has' : 'rows have'} been locked for ${sec} seconds, and nobody may open ${n === 1 ? 'it' : 'them'}.`, bad: 1, acts: [x.round ? ['Restart it', () => scene.press('back')] : ['Let them ask each other', () => around(x)], ['Let them give up', (d) => d.put('quiet', 'abort')]] };
        if (!x.up) return { text: did(x, 'committed') ? 'The coordinator is down, but everybody it told is done.' : 'The coordinator is down before it asked. Nothing is locked, nobody waits.', acts: [['Crash it after the votes', (d) => d.put('when', 2)]] };
        if (x.out) return { text: x.votes.ben === 'yes' ? 'Ben’s database is down, but its yes is on its disk. When it is back, it asks and commits.' : 'Ben’s database is down and has not voted. The coordinator will abort.', acts: [['Restart it', () => scene.press('back')]] };
        return { text: `${x.hit ? 'It is back and reads its log.' : `${n === 3 ? 'All three have promised.' : 'The coordinator asks all three to prepare.'} ${v.who === 'none' ? 'Nobody will crash.' : `${n === 3 || v.who === 'ben' ? who : 'It'} will crash **${WHEN[v.when]}**.`}`}${v.quiet === 'wait' ? '' : ` Whoever waits 10 seconds will ${v.quiet}.`}` };
      },
      meters() { const x = st.x; return [['Rows locked', locked(x).length, !x.up && locked(x).length > 0], ['Committed', `${did(x, 'committed')} of 3`, split(x)], ['Money in all', money(x), x.over && money(x) !== 700]]; },
      spots: () => (spot || []),

      mission: {
        name: 'Ten seconds are enough', say: 'Locked rows cost money, so somebody has an idea.', tempt: 'A prepared database that hears nothing for 10 seconds aborts on its own. Then no lock can stay shut for ever.', goal: 'Find a crash after which the log and the three databases do not agree any more.',
        knobs: [{ kind: 'dial', id: 'when', name: 'It crashes', value: 2, list: [0, 1, 2, 3, 4, 5], show: (n) => WHEN[n] }, { kind: 'pick', id: 'who', name: 'Who crashes', value: 'boss', options: [['boss', 'the coordinator'], ['ben', 'Ben’s database']] }],
        check(q) {
          const x = result({ quiet: 'abort', plan: { who: q.who, when: q.when } }), e = end(x);
          if (e === 'split') return { ok: 'broken', said: `Anna’s database was told to commit, the others gave up. ${700 - money(x)} left Anna and never reached Ben.` };
          if (e === 'liar') return { ok: 'broken', said: 'The log says commit, and Anna was told that it is done. But all three gave up, so nothing was saved.' };
          return { ok: 'same', said: e === 'yes' ? 'All three committed. This crash does no harm.' : 'All three aborted, and the money is where it was. The idea holds here.' };
        },
        watch: (q) => `${q.who === 'boss' ? 'The coordinator' : 'Ben’s database'} crashes ${WHEN[q.when]}. After 10 seconds, whoever waits gives up.`,
        hint: 'The databases must hear different things. When has one of them heard more than the others?',
        why: 'A yes gives away the right to decide. Somebody may already have been told to commit, and nobody can see that from outside. This is why a prepared database has to wait, or ask the others.', breaks: { when: 4 },
      },
      stand() { st.open(fresh(), () => {}); }, trial(q, instant) { st.play(fresh({ returns: 5, quiet: 'abort', plan: { who: q.who, when: q.when } }), { live: drive, until: (x) => x.over }, instant); },
      draw,
    };
    const NAMES = { anna: 'Anna’s account', ben: 'Ben’s account', book: 'The journal' }; let spot = null;

    function draw(p) {
      const x = st.x; if (!x) return; const { w, h, slim: S } = p, M = p.mini, z = M ? .5 : S ? .56 : 1.2, top = M ? 42 : S ? 66 : 138, low = M ? h - 8 : S ? h - 82 : h - 88, X = (i) => w * [.17, .5, .83][i], side = M || S ? 0 : 66, B = [w / 2, top], n3 = (i) => B[0] + (i - (x.on - 1) / 2) * (S ? 44 : 92);
      const at = { client: [M ? -20 : S ? 38 : w * .17, top - (S ? 16 : 40)], boss: [B[0], top + 2], anna: [X(0) - side, low - 56 * z], ben: [X(1) - side, low - 56 * z], book: [X(2) - side, low - 56 * z], ...Object.fromEntries([0, 1, 2].map((i) => ['boss' + i, [n3(i), top - (S ? 34 : 66)]])) }, W = S ? 98 : 132, H = S ? 27 : 50, s = small(p), over = S ? -40 : -58;

      DBS.forEach((d, i) => cable(p, 'c' + d, [B[0] + (i - 1) * 16 * z, top + 6 * z], at[d], { warm: x.air.some((f) => (f.from === d || f.to === d) && f.from !== 'client' && !DBS.includes(f.from === d ? f.to : f.from)), dim: !x.up || (x.out && d === 'ben') }));
      if (!M && !(S && x.copies)) { if (!x.copies) p.edge('cc', at.client[0], at.client[1], at.boss[0], at.boss[1], { bend: over, dim: 1, dash: 1 }); unit(p, 'client', 'people', at.client[0], top, { name: 'Anna', sub: S ? '' : x.heard === 'commit' ? 'heard: done' : x.heard ? 'heard: not sent' : '', z: z * .8 }); }

      /* the coordinator: one machine, or a group that keeps one log */
      if (x.copies) [2, 1, 0].forEach((i) => { const on = x.on > i, me = x.lead === i, dead = i === 0 && !x.well && (!x.up || x.lead); if (on) unit(p, 'boss' + i, 'app', n3(i), top, { z: z * (S ? .82 : .8), on: me && x.up ? 1 : 0, off: dead ? 1 : 0, bad: i === 0 && !x.up ? 1 : 0, act: me && x.up ? .8 : .3 }); });
      else unit(p, 'boss', 'app', B[0], top, { z, on: x.up ? 1 : 0, bad: x.up ? 0 : 1, off: x.up ? 0 : 1, act: x.air.length ? .9 : .4 });
      if (!M) {
        const wide = x.copies ? (S ? 66 : 142) : S ? 30 : 68, yes = Object.values(x.votes).filter((q) => q === 'yes').length; p.word('bn', B[0] - wide, top - (S ? 10 : 22), x.copies ? 'Coordinators' : 'Coordinator', { size: S ? 14 : 15.5, weight: 650, align: 'right', color: PAPER }); p.word('bs', B[0] - wide, top + (S ? 7 : -2), !x.up ? 'crashed' : decided(x) ? 'has decided' : Object.keys(x.votes).length ? `${yes} of 3 said yes` : x.asked ? 'collects votes' : 'ready', { size: s, align: 'right', color: x.up ? SUB : CORAL });
        const lx = B[0] + wide + (S ? 4 : 14), lw = Math.min(S ? w - lx - 6 : 252, w - lx - 6), lh = S ? 67 : 108, ly = S ? 6 : 22, word = decided(x) ? x.log.at(-1) : '', yes2 = word === 'commit'; panel(p, 'log', lx, ly, lw, lh, S && x.copies ? 'Log' : 'Its log, on disk', { warm: yes2 ? 1 : 0, bad: word === 'abort' ? .8 : 0 });
        if (x.log.length && x.log[0] === LINE) p.word('line', lx + (S ? 8 : 13), ly + (S ? 34 : 48), S && x.copies ? '100' : S ? 'Anna, Ben: 100' : LINE, { size: s, max: lw - 12 });
        if (word) p.cell('dec', lx + (S ? 7 : 12), ly + (S ? 45 : 62), S ? Math.min(72, lw - 14) : 104, S ? 18 : 32, word, { size: S ? 14 : 18, weight: 750, warm: yes2 ? 1 : 0, bad: yes2 ? 0 : 1, thick: S ? 0 : 3, r: 5 });
        if (x.held && !S) p.word('held', lx + 130, ly + 83, `on ${x.held} of 3`, { size: s, weight: 650, color: PAPER });
      }

      /* the databases: a row each, and the lock on it */
      DBS.forEach((d, i) => {
        const q = x.db[d], away = d === 'ben' && x.out, bad = q.state === 'aborted' && split(x); unit(p, d, 'db', X(i) - side, low, { z: z * (M ? .9 : 1), off: away ? 1 : 0, bad: away || bad ? 1 : 0, act: q.state === 'prepared' ? .5 : .2, pulse: 0 }); const shut = q.state === 'prepared' ? 1 : 0;
        if (M) { if (q.state) p.raw((g) => { g.fillStyle = css(shut ? YELLOW : q.state === 'committed' ? BLUE : CORAL, .95); g.beginPath(); g.roundRect(X(i) - 13, low + 3 - 0, 26, 4, 2); g.fill(); }); if (shut) padlock(p, X(i), low - 17, 1, { z: .95 }); return; }
        const cx = S ? X(i) - W / 2 : X(i) + 0, cy = S ? low + 14 : low - 50, t = d === 'book' ? `${x.cash.book} ${S ? 'lines' : x.cash.book === 1 ? 'line' : 'lines'}` : `${x.cash[d]}`;
        p.cell('row' + d, cx, cy, W, H, '', { warm: 0, on: shut, heat: q.state === 'committed' ? .5 : 0, bad: bad ? 1 : 0, thick: S ? 2 : 4 }); p.word('v' + d, cx + W / 2 + (S ? 8 : 11), cy + H / 2 + (S ? 5 : 7), S ? `${{ anna: 'Anna', ben: 'Ben', book: 'Book' }[d]} ${d === 'book' ? x.cash.book : t}` : t, { size: S ? 14 : 20, weight: 700, align: 'center', color: PAPER });
        padlock(p, cx + (S ? 13 : 21), cy + H / 2 - (S ? 2 : 3), shut, { z: S ? .85 : 1.25 }); if (!S) p.word('n' + d, X(i) + 4, low + 40, NAMES[d], { size: 15.5, weight: 650, align: 'center', color: PAPER });
        const sec = Math.floor(q.clock), say = away ? 'down' : q.state === 'prepared' ? (sec ? `waits ${sec} s` : 'prepared') : q.alone ? `${q.state} alone` : q.state || 'ready'; p.word('s' + d, X(i) + (S ? 0 : 4), S ? cy + H + 17 : low + 61, say, { size: s, align: 'center', color: q.state === 'committed' ? BLUE : away || q.state === 'aborted' || sec ? CORAL : q.state ? YELLOW : SUB });
        if (d === 'anna' && x.line) badge(p, 'pay 20 waits', S ? X(0) + 8 : cx + W / 2, cy - (S ? 60 : 24), { back: CORAL });
      });
      /* Anna's messages go over the words next to the coordinator. Between two machines side by side: in a bow, there higher than back */
      const bow = (f) => (f.from === 'client' && f.to !== 'boss' ? undefined : f.from === 'client' || f.to === 'client' ? over : /\d/.test(f.from) ? -10 : DBS.includes(f.from) && DBS.includes(f.to) ? (at[f.from][0] < at[f.to][0] ? -42 : -10) : undefined);
      air(p, { air: x.air.map((f) => { const k = bow(f); return k === undefined ? f : { ...f, bend: at[f.from][0] > at[f.to][0] + 1 ? -k : k }; }) }, at, { bend: S ? 7 : 14 });
      spot = [{ id: 'boss', label: 'The coordinator', x: B[0] - 46 * z, y: top - 84 * z, w: 92 * z, h: 104 * z }, ...DBS.map((d, i) => ({ id: d, label: NAMES[d], x: X(i) - side - 42 * z, y: low - 74 * z, w: 84 * z, h: 92 * z }))].map((q) => ({ ...q, x: clamp(q.x, 0, w - q.w), y: clamp(q.y, 0, h - q.h) }));
    }
    return scene;
  },
};
