/* Queueing theory: a shop with one clerk. The people on the floor, the mountains of the day, the dots on the curve and the numbers all come from
   the same run of the simulation in run/sims/counter.js; the curve itself is the formula, so that both can be compared. */
import { createStory, proves, plot, badge, small } from '../kit.js';
import { clamp, lerp, css, blend, count, PAPER, SUB, YELLOW, BLUE, CORAL } from '../pen.js';
import { open, pass, long, waited, present, stand, wait, here, melt } from '../sims/counter.js';

const DAY = 480, HOURS = 1000, pct = (v) => `${Math.round(v * 1000) / 10}%`, tens = (v) => String(Math.round(v * 10) / 10), mins = (v) => (v < .0083 ? '0 s' : v < .995 ? `${Math.round(v * 60)} s` : `${v >= 9.95 ? count(v) : tens(v)} min`), words = (v) => (v < .995 ? `${Math.round(v * 60)} seconds` : v > .995 && v < 1.05 ? '1 minute' : `${v >= 9.95 ? count(v) : tens(v)} minutes`), crew = (n) => (n === 1 ? '1 clerk' : `${n} clerks`);
const near = (list, v) => list.reduce((b, y, i) => (Math.abs(y - v) < Math.abs(list[b] - v) ? i : b), 0), ratio = (a, b) => near([.5, 1.5, 3, 5], a / b);
const time = (t) => { const m = Math.floor(9 * 60 + t + 1e-6); return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`; };

/* ---------- a day in the shop ---------- */
const TALL = { .5: 9, .75: 18, .9: 30, .99: 58 };
const fresh = (o = {}) => ({ days: [], until: 0, pace: 8, dots: [], rain: [], marks: [], high: 6, top: 6, clerks: 1, look: 'shop', ...o });
const name = (s) => (s.lines === 'each' ? 'two lines' : s.lines === 'short' ? 'the shorter' : s.clerks > 1 ? 'one line' : s.even ? 'clockwork' : pct(s.load));
const day = (o, tall) => ({ q: open({ per: 1, ...o }), tall: tall ?? TALL[o.load] ?? 30, name: name({ lines: 'one', clerks: 1, ...o }) });
function begin(x, o, secs, { until = DAY, tall } = {}) { x.days.push(day(o, tall)); x.until = until; x.pace = until / secs; x.stop = null; x.look = 'shop'; x.clerks = o.clerks || 1; }
const live = (x) => x.days.at(-1)?.q;
function roll(x, dt) {
  const f = 1 - Math.exp(-dt * 4); x.high = Math.abs(x.high - x.top) < .01 * x.top ? x.top : x.high + (x.top - x.high) * f; x.hush = Math.max(0, (x.hush || 0) - dt);
  if (x.rain.length) { x.drip = (x.drip || 0) + dt * x.rain.all / 3.2; while (x.drip >= 1 && x.rain.length) { x.drip--; const [load, seed] = x.rain.shift(); x.dots.push([load, waited(long({ load, seed }, 8))]); if (!x.hush) { x.hush = .16; x.ring('step', clamp(x.dots.at(-1)[1] / 30), 'soft'); } if (!x.rain.length) x.ring('add'); } }
  if (x.melt) { const m = x.melt; if (m.t < m.to) { const was = m.t; m.t = Math.min(m.to, m.t + dt * m.pace); [.5, .9, .99].forEach((l) => { if (left(l, m.t) < left(l, was) && !x.hush) { x.hush = .16; x.ring(left(l, m.t) ? 'step' : 'add', l, 'plain'); } }); if (m.t >= m.to) x.ring('hit'); } m.span += (m.wide - m.span) * f; if (Math.abs(m.span - m.wide) < .003 * m.wide) m.span = m.wide; return; }
  const q = live(x); if (!q || q.t >= x.until) return; const came = q.id; pass(q, Math.min(x.until, q.t + dt * x.pace)); if (x.stop?.(q)) { x.until = q.t; x.held = 1; x.ring('no'); }
  if (q.id > came && !x.hush) { x.hush = .17; x.ring('step', clamp(q.n / 30, .1, 1), 'soft'); } if (q.t >= x.until && x.until >= DAY) x.ring('add');
}
const over = (x) => (!live(x) || live(x).t >= x.until) && !x.rain.length && x.high === x.top && (!x.melt || x.melt.t >= x.melt.to && x.melt.span === x.melt.wide);
/* the extra ten: a free minute comes round every 1 / (1 - load) minutes, and it takes one of them away */
const left = (load, t) => Math.max(0, 10 - Math.floor((1 - load) * t + 1e-6)), rate = (load) => 60 * load, free = (load) => 60 * (1 - load);
const settled = (load, seed = 3) => waited(long({ load, seed }, HOURS)), TWO = { clerks: 2, load: .9, seed: 200 }, pair = (lines) => waited(long({ clerks: 2, load: .9, lines }, HOURS)), split = () => { const q = long({ clerks: 2, load: .9, lines: 'each' }, HOURS); return q.split / q.t; };
const storm = (load, n) => Array.from({ length: n }, (_, i) => [load, i + 1]), rain = (x, l) => { x.rain = l; x.rain.all = l.length; x.drip = 0; }, sixty = () => { const l = storm(.9, 60).map(([load, seed]) => waited(long({ load, seed }, 8))); return [Math.min(...l), Math.max(...l)]; }, WORST = { load: .99, seed: 6 }, worst = () => long(WORST, 8);
/* the day that a mission shows */
const SHOWN = 5, today = (q) => waited(long({ clerks: q.clerks, load: q.load, seed: SHOWN }, DAY / 60));
const free2 = (q) => q.desk.some((d, k) => !d && q.lines[1 - k].length > 1);

/* ---------- the story ---------- */
const CHAPTERS = [
  { name: 'Half of the time free', hook: 'A clerk who has nothing to do for half of the day. Does anybody have to wait?', live: roll, start: () => fresh(), steps: [
    { t: 'One counter', s: 'About 30 people come in an hour, whenever they like. One takes a minute on average. So the clerk is busy half of the time.', do: [[0, (x) => { begin(x, { load: .5, seed: 2 }, 48); x.until = 56; }]], until: over, is: (x) => rate(.5) === 30 && live(x).t === 56 },
    { t: 'Does anybody wait?', key: 1, s: () => `${words(wait(1, .5))} on average, as long as being served. Every second person finds somebody at the counter.`, do: [[0, (x) => { x.until = DAY; x.pace = 100; }]], until: over, is: (x) => wait(1, .5) === 1 && stand(1, .5) === .5 && Math.abs(settled(.5) - 1) < .1 && Math.abs(waited(live(x)) - 1) < .1,
      ask: { q: 'The clerk has nothing to do for half of the time. How long do people stand in line, **on average**?', options: [{ t: 'Nobody waits', no: 'Sometimes three come at once.' }, { t: '10 seconds', no: 'One person in front already means a minute.' }, { t: '1 minute' }], right: () => near([0, 1 / 6, 1], settled(.5)) } },
    { t: 'Like clockwork', s: 'Now somebody comes every two minutes, and each takes exactly one. Nobody waits. So the line is made by chance.', do: [[0, (x) => { begin(x, { load: .5, even: 1 }, 48, { tall: 9 }); x.until = 60; }]], until: over, is: (x) => live(x).stood === 0 && live(x).longest === 1 },
  ] },
  { name: 'A little busier', hook: 'A few more people come. It is still the same clerk. What does the line do?', live: roll, start: () => { const d = day({ load: .5, seed: 2 }); pass(d.q, DAY); return fresh({ days: [d], until: DAY, marks: [[.5, wait(1, .5)]] }); }, steps: [
    { t: '75 percent', s: () => `Now it is ${rate(.75)} people an hour. That is half as many again, and they wait three times as long: ${words(wait(1, .75))}.`, do: [[0, (x) => { x.top = 12; begin(x, { load: .75, seed: 2 }, 5); }]], until: over, is: (x) => wait(1, .75) === 3 && rate(.75) / rate(.5) === 1.5 && Math.abs(waited(live(x)) - 3) < .3 },
    { t: '90 percent', key: 1, s: () => `${words(wait(1, .9))}. Only ${rate(.9) - rate(.75)} more people an hour, and the wait is three times as long again.`, do: [[0, (x) => { x.marks.push([.75, 3]); begin(x, { load: .9, seed: 22 }, 5.5); }]], until: over, is: (x) => Math.abs(wait(1, .9) - 9) < 1e-9 && ratio(wait(1, .9), wait(1, .75)) === 2 && Math.abs(waited(live(x)) - 9) < .5,
      ask: { q: 'Now 54 people an hour. The clerk is busy **90%** of the time. How long do they wait on average?', options: [{ t: '4 minutes', no: 'The wait grows faster than the crowd.' }, { t: '9 minutes' }, { t: '20 minutes', no: 'That comes with 95%.' }], right: () => near([4, 9, 20], settled(.9)) } },
    { t: 'Good days, bad days', key: 1, s: () => { const [a, b] = sixty(); return `Sixty single days at 90%: the average wait lies between ${Math.round(a)} and ${Math.round(b)} minutes. In ${count(HOURS)} hours it is ${tens(settled(.9))}. The formula says 9.`; }, do: [[0, (x) => { x.look = 'dots'; x.top = 42; rain(x, [...storm(.5, 30), ...storm(.75, 30), ...storm(.9, 60)]); }]], until: over, is: (x) => { const [a, b] = sixty(); return x.dots.length === 120 && Math.max(...x.dots.map((d) => d[1])) === b && a < 3 && b > 30 && Math.abs(settled(.9) / 9 - 1) < .15; } },
    { t: '99 percent', key: 1, bad: 1, s: () => `${words(wait(1, .99))}. One day is far too short to get there. Today it was ${Math.round(waited(worst()))} minutes, and at five o’clock ${worst().n} people still stood there.`, do: [[0, (x) => { x.top = 108; x.marks.push([.9, settled(.9)]); begin(x, WORST, 6); }]], until: over, is: (x) => Math.abs(wait(1, .99) - 99) < 1e-6 && live(x).n === worst().n && Math.abs(waited(live(x)) - waited(worst())) < 1e-9 && waited(worst()) < 50,
      ask: { q: '59.4 people an hour, for a clerk who can serve 60. How long is the wait **in the long run**?', options: [{ t: '10 minutes', no: 'That was 90%.' }, { t: '30 minutes', no: 'It goes on growing for weeks.' }, { t: '99 minutes' }], right: () => near([10, 30, 99], wait(1, .99)) } },
  ] },
  { name: 'What is left over', hook: 'Why does it explode? Do not look at the busy minutes. Look at the free ones.', live: roll, start: () => fresh({ look: 'melt', melt: { t: 0, to: 0, pace: 4, span: 24, wide: 24 } }), steps: [
    { t: 'Ten extra people', s: () => `Ten extra people walk in at once. At 50% every second minute is free for them. After ${melt(10, .5)} minutes they are gone.`, do: [[.4, (x) => { Object.assign(x.melt, { to: 20, pace: 4.4 }); }]], secs: 5.4, until: over, is: (x) => left(.5, 20) === 0 && left(.5, 19) === 1 && x.melt.t === 20 },
    { t: 'At 90 percent', key: 1, s: () => `${Math.round(melt(10, .9))} minutes. Only every tenth minute is free. All the others belong to the people who come in after them.`, do: [[0, (x) => { Object.assign(x.melt, { to: 100, pace: 18, wide: 114 }); }]], until: over, is: (x) => left(.9, 100) === 0 && left(.9, 99) === 1 && x.melt.t === 100,
      ask: { q: 'The same ten extra people, but the clerk is busy **90%** of the time. When are they gone?', options: [{ t: 'After 36 minutes', no: 'Count the free minutes: six in an hour.' }, { t: 'After 60 minutes', no: 'There are only six free minutes in an hour.' }, { t: 'After 100 minutes' }], right: () => near([36, 60, 100], melt(10, .9)) } },
    { t: 'At 99 percent', bad: 1, s: () => `${count(melt(10, .99))} minutes, more than two working days. Only one minute in a hundred is free for them.`, do: [[0, (x) => { Object.assign(x.melt, { to: 1000, pace: 190, wide: 1130 }); }]], until: over, is: (x) => left(.99, 1000) === 0 && left(.99, 999) === 1 && 1000 / 60 > 16 && x.melt.t === 1000 },
  ] },
  { name: 'One line or two', hook: 'A second clerk comes, and twice as many people. How should they stand?', live: roll, start: () => fresh({ clerks: 2, top: 12, high: 12 }), steps: [
    { t: 'A line for each', s: () => `Two clerks, both busy 90% of the time, and a line for each. People pick one without looking. They wait ${words(wait(1, .9))}, as before.`, do: [[0, (x) => begin(x, { ...TWO, lines: 'each' }, 5.5, { tall: 54 })]], until: over, is: (x) => Math.abs(pair('each') / 9 - 1) < .1 && Math.abs(waited(live(x)) - 9) < .5 },
    { t: 'One is free', key: 1, bad: 1, s: () => `Stop. One clerk has nothing to do, and people stand in the other line. That is the case for ${Math.round(split() * 100)}% of the time.`, do: [[0, (x) => { x.days.pop(); begin(x, { ...TWO, lines: 'each' }, 30, { tall: 54 }); pass(live(x), 60); x.stop = (q) => q.t > 95 && free2(q); }]], until: over, is: (x) => free2(live(x)) && Math.abs(split() - 2 * .1 * .81) < .02 },
    { t: 'One line for both', key: 1, s: () => `${words(wait(2, .9))}, not even half. With one line, no clerk is ever free while somebody waits.`, do: [[0, (x) => { x.held = 0; x.days = []; const d = day({ ...TWO, lines: 'each' }, 54); pass(d.q, DAY); x.days.push(d); begin(x, { ...TWO, lines: 'one' }, 5.5, { tall: 38 }); }]], until: over, is: (x) => wait(2, .9) / 9 < .5 && live(x).split === 0 && Math.abs(pair('one') / wait(2, .9) - 1) < .05,
      ask: { q: 'The same people and the same two clerks, but **one line** for both. How long do they wait now?', options: [{ t: '4.3 minutes' }, { t: '9 minutes', no: 'Nobody works more, but nobody stands idle.' }, { t: '7 minutes', no: 'It helps much more than that.' }], right: () => near([4.3, 9, 7], pair('one')) } },
    { t: 'Look before you stand', s: () => `A line for each again, but now people take the shorter one: ${words(pair('short'))}. That is nearly as good as one line for all.`, do: [[0, (x) => begin(x, { ...TWO, lines: 'short' }, 5.5, { tall: 38 })]], until: over, is: () => pair('short') / pair('one') < 1.1 && pair('short') > pair('one') },
  ] },
];
export const story = proves(CHAPTERS);

export default {
  id: 'queueing-theory-mm1', rule: 'What keeps a line short is the time in which nobody has anything to do.', made: 'A simulation in fast motion: a whole day in five seconds',
  create({ ring, mini }) {
    const st = createStory(CHAPTERS, { ring }), seen = new Map(), glide = {}, drop = []; let v = {}, spot = [];
    const world = (q) => ({ clerks: q.clerks, load: q.load, lines: q.clerks > 1 ? q.lines || 'one' : 'one', even: q.even || 0 }), known = (w) => (w.even ? 0 : w.lines === 'one' ? wait(w.clerks, w.load) : w.lines === 'each' ? wait(1, w.load) : waited(long(w, Math.round(400 / w.clerks))));
    const high = (w) => Math.max(1.2, Math.min(60, known(w) * 1.7, 60), w.load >= .95 ? 24 / w.clerks : 0);
    const again = (x, dt) => { roll(x, dt); const q = live(x); if (q.t >= x.until) { x.rest = (x.rest || 0) + dt; if (x.rest > 1.4) { x.rest = 0; const s = q.s; x.days = [day({ ...s, seed: s.seed + 1 }, x.days.at(-1).tall)]; x.sum = [...(x.sum || []), waited(q)].slice(-40); x.until = DAY; } } };
    function restart(w, secs = 6) { const x = st.x; x.days = []; x.sum = []; x.clerks = w.clerks; x.top = high(w); begin(x, { ...w, seed: 5 }, secs, { tall: clamp(here(w.clerks, Math.min(w.load, .97)) * 3.2, 9, 90) }); }
    const busy = () => { const d = day({ load: .9, seed: 182 }, 30); pass(d.q, 240); return d; }; if (mini) st.open(fresh({ days: [busy()], until: 1e9, pace: 9 }), (x, dt) => { pass(live(x), live(x).t + dt * x.pace); if (live(x).t > 900) x.days = [busy()]; });

    const scene = {
      chapters: st.chapters, follow: st.follow, tick: st.tick, get rest() { return st.rest; }, close: 'Do not ask how busy it is. Ask how many free minutes are left, and whether everybody shares them.',
      facts() { const x = st.x, q = live(x); if (x.melt) return [['Time', mins(Math.floor(x.melt.t))], ['Still there', [.5, .9, .99].map((l) => left(l, x.melt.t)).join(', ')]]; return q ? [['Wait, measured', mins(waited(q))], ['By the formula', q.s.lines === 'short' ? 'none' : mins(known(q.s))]] : [['Wait, measured', '0 s'], ['By the formula', mins(wait(1, .5))]]; },

      /* ---------- break it ---------- */
      lead: 'Make the shop as busy as you dare. Then hire, or change how people stand.',
      knobs: [
        { kind: 'dial', id: 'load', name: 'Busy', value: .9, list: [.1, .2, .3, .4, .5, .6, .7, .75, .8, .85, .9, .95, .99], show: pct },
        { kind: 'dial', id: 'clerks', name: 'Clerks', value: 2, list: [1, 2, 4, 8, 16], show: String },
        { kind: 'pick', id: 'lines', name: 'With more than one clerk', value: 'one', options: [['one', 'one line for all'], ['each', 'a line each, not looking'], ['short', 'a line each, the shortest']] },
        { kind: 'pick', id: 'even', name: 'People come and are served', value: 0, options: [[0, 'at random'], [1, 'like clockwork']] },
        { kind: 'try', name: 'Sixteen clerks, nearly always busy', what: '95% and one line', set: { clerks: 16, load: .95, lines: 'one', even: 0 } }, { kind: 'try', name: 'No free time, and no chance', what: '99%, but like clockwork', set: { clerks: 1, load: .99, even: 1 } },
      ],
      free(q) { v = { ...q }; st.open(fresh(), again); restart(world(v)); st.x.high = st.x.top; },
      set(q) { v = { ...q }; restart(world(v)); },
      press(id) {
        const w = world(v), n = rate(w.load) * w.clerks; if (id === 'desk') return { name: w.clerks > 1 ? 'The clerks' : 'The clerk', what: `Busy for ${tens(rate(w.load))} minutes of every hour. In the ${tens(free(w.load))} that are left, an old line can get shorter.`, acts: [] };
        return { name: 'The line', what: `${tens(n)} people come in an hour. On average ${tens(n / 60 * known(w))} of them stand in line. That is Little’s law: rate times waiting time.`, acts: [] };
      },
      tell() {
        const w = world(v), t = known(w), one = wait(w.clerks, w.load), more = w.clerks < 16 ? [['Twice the clerks and people', (d) => d.put('clerks', w.clerks * 2)]] : [], calm = w.load > .5 ? [['Less busy: 50%', (d) => d.put('load', .5)]] : [], busy = w.load < .9 ? [['Busier: 90%', (d) => d.put('load', .9)]] : [];
        if (w.even && w.clerks > 1 && w.lines === 'each') return { text: `People come like clockwork, but nobody looks at the lines. So chance is back: one line gets two people in a row, and they wait.`, acts: [['One line for all', (d) => d.put('lines', 'one')]] };
        if (w.even) return { text: `Like clockwork, nobody waits, even with clerks who are busy **${pct(w.load)}** of the time. All waiting comes from chance.`, acts: [['Back to chance', (d) => d.put('even', 0)]] };
        if (w.clerks > 1 && w.lines === 'each') return { text: `${w.clerks} lines, and nobody looks: **${mins(t)}** in line, as with one clerk alone. With one line for all it would be ${mins(one)}.`, bad: t > 5, acts: [['One line for all', (d) => d.put('lines', 'one')]] };
        if (w.clerks > 1 && w.lines === 'short') return { text: `Everybody takes the shortest line: **${mins(t)}**. One line for all would give ${mins(one)}, lines picked without looking ${mins(wait(1, w.load))}.`, acts: [['Do not look', (d) => d.put('lines', 'each')]] };
        if (w.clerks > 1) return { text: `${crew(w.clerks)}, one line, ${pct(w.load)} busy: **${mins(t)}** in line. One clerk alone who is just as busy lets people wait ${mins(wait(1, w.load))}.`, bad: t > 5, acts: [...(w.load < .9 ? busy : calm), ...more] };
        return { text: `One clerk, ${pct(w.load)} busy: **${mins(t)}** in line on average. In an hour ${tens(free(w.load))} minutes are left over${w.load >= .8 ? `, and at 50% there would be 30` : ''}.`, bad: t > 5, acts: [...more, ...(w.load < .9 ? busy : calm)] };
      },
      meters() { const w = world(v), x = st.x, all = [...(x?.sum || []), waited(live(x))]; return [['People an hour', tens(rate(w.load) * w.clerks)], ['Have to wait', w.even && !(w.clerks > 1 && w.lines === 'each') ? '0%' : pct(w.lines === 'one' ? Math.round(stand(w.clerks, w.load) * 100) / 100 : w.lines === 'each' && !w.even ? w.load : Math.round(long(w, Math.round(400 / w.clerks)).stood / long(w, Math.round(400 / w.clerks)).begun * 100) / 100)], ['Free time in an hour', mins(free(w.load))], [all.length > 1 ? `Measured, ${all.length} days` : 'Measured today', mins(all.reduce((a, b) => a + b, 0) / all.length)]]; },
      spots: () => spot,

      /* ---------- mission ---------- */
      mission: {
        name: 'Never above 70%', say: 'A manager has read that the line explodes above 70%. Now it is a rule for every team, small or big.',
        tempt: '"One clerk who is busy 80% of the time lets people wait four minutes. So no team may ever be busier than 70%."', goal: 'Find a team that is busy for **80% of the time or more**, and where people still wait less than 30 seconds on average.',
        knobs: [{ kind: 'dial', id: 'clerks', name: 'Clerks, one line for all', value: 1, list: [1, 2, 4, 8, 16, 32], show: String }, { kind: 'dial', id: 'load', name: 'Busy', value: .8, list: [.8, .85, .9, .95], show: pct }],
        check(q) { const t = wait(q.clerks, q.load); return t < .5 ? { ok: 'broken', said: `${crew(q.clerks)}, ${pct(q.load)} busy: people wait only **${mins(t)}** on average, ${mins(today(q))} on this day. The rule would ask for ${Math.ceil(q.clerks * q.load / .7 - 1e-9)} clerks.` } : { ok: 'same', said: `${crew(q.clerks)} at ${pct(q.load)}: people wait ${mins(t)} on average, ${mins(today(q))} on this day. That is too long, so the rule looks right.` }; },
        watch: (q) => `${crew(q.clerks)}, ${tens(rate(q.load) * q.clerks)} people an hour, one line. How long does it get?`,
        hint: 'With one clerk, one slow customer stops everybody. How often are all clerks of a big team stuck at the same time?',
        why: 'With one clerk, a single slow customer holds up the whole line. With sixteen, somebody is done every few seconds, and it is rare that all of them are stuck at once. So the bigger the team, the busier it may be. 70% is a rule for one clerk.', breaks: { clerks: 16, load: .9 },
      },
      stand(q) { st.open(fresh({ days: [day({ clerks: q.clerks, load: q.load, seed: SHOWN }, 30)], clerks: q.clerks, top: 6, high: 6 }), () => {}); },
      trial(q, instant) { const w = { clerks: q.clerks, load: q.load, seed: SHOWN }; st.play(fresh({ clerks: q.clerks, top: Math.max(1.2, wait(q.clerks, q.load) * 1.7) }), { do: [[0, (x) => begin(x, w, 6, { tall: clamp(here(q.clerks, q.load) * 2.6, 24, 90) })]], secs: 1, live: roll, until: over }, instant); },
      draw,
    };

    /* ---------- the drawing ---------- */
    const body = (g, x, y, d, c) => { g.fillStyle = css(c); g.beginPath(); g.arc(x, y - d * .22, d * .18, 0, 7); g.fill(); g.beginPath(); g.moveTo(x - d * .3, y + d * .42); g.quadraticCurveTo(x - d * .29, y + d * .02, x, y + d * .02); g.quadraticCurveTo(x + d * .29, y + d * .02, x + d * .3, y + d * .42); g.closePath(); g.fill(); };
    /* a line that winds through its box, with figures as big as they fit. While it needs only one row, that row is in the middle */
    function winding(n, X, Y, W, H, cap) { let d = cap; while (d > 4 && Math.floor(W / d) * Math.max(1, Math.floor(H / (d * 1.26) + .04)) < n) d *= .95; const cols = Math.max(1, Math.floor(W / d)), rows = Math.max(1, Math.ceil(n / cols)), top = Y + (H - rows * d * 1.26) / 2; return { d, at: (i) => { const r = Math.floor(i / cols), c = i % cols; return [X + ((r % 2 ? cols - 1 - c : c) + .5) * d, top + (r + .5) * d * 1.26]; } }; }
    /* the shop: clerks on the left, the line winds to the right. Blue has just come in, coral has waited for more than ten minutes, yellow is served */
    function shop(p, id, x, B) {
      const q = live(x); if (!q) return; const { s } = q, S = p.slim, M = p.mini, c = s.clerks, own = s.lines !== 'one', tall = c <= (S || M ? 2 : 4) ? c : 4, cols = Math.ceil(c / tall), ch = B.h / tall, f = Math.min(M ? 30 : S ? 34 : 58, ch * .8), cw = f * 1.85, X0 = B.x + cols * cw + (M ? 5 : S ? 8 : 24), slow = 1 - Math.exp(-p.dt * (6 + Math.min(40, x.pace * .4))), quick = 1 - Math.exp(-p.dt * (12 + x.pace)), seenNow = new Set(), cap = M ? 22 : S ? 29 : 54, k = own ? c : 1;
      const lh = B.h / k, spots = []; for (let l = 0; l < k; l++) { const line = q.lines[l], w = winding(Math.max(line.length, 1), X0, B.y + l * lh, B.x + B.w - X0, lh, cap); line.forEach((m, i) => spots.push([m, ...w.at(i), w.d, 0])); }
      const seat = (i) => [B.x + Math.floor(i / tall) * cw + f * .5, B.y + (i % tall + .5) * ch]; q.desk.forEach((m, i) => { if (m) { const [a, b] = seat(i); spots.push([m, a + f * 1.08, b, f * .92, 1]); } });
      p.raw((g) => {
        for (let i = 0; i < c; i++) { const [a, b] = seat(i), m = q.desk[i]; body(g, a, b, f * .92, m ? [205, 216, 226] : [118, 134, 150]); const top = b - Math.min(ch * .42, f * .5), hh = Math.min(ch * .84, f); g.fillStyle = css([66, 84, 104]); g.beginPath(); g.roundRect(a + f * .46, top, Math.max(3, f * .13), hh, 2); g.fill(); if (m) { const part = clamp((q.t - m.start) / m.need); g.fillStyle = css(YELLOW); g.beginPath(); g.roundRect(a + f * .46, top + hh * (1 - part), Math.max(3, f * .13), hh * part, 2); g.fill(); } }
        for (const [key, a] of seen) if (key.startsWith(id)) a[5] = 0; for (const [m] of spots) { const a = seen.get(id + m.id); if (a) a[5] = 1; }
        for (const [key, a] of seen) if (key.startsWith(id) && !a[5]) { a[3] -= p.still ? 1 : p.dt * Math.max(2, x.pace * .1); a[0] -= p.dt * f * 1.2; a[1] += p.dt * f * 1.6; if (a[3] <= 0) seen.delete(key); else { g.globalAlpha = a[3] * .5; body(g, a[0], a[1], a[2], [150, 166, 182]); g.globalAlpha = 1; } }
        for (const [m, X, Y, d, on] of spots) { const key = id + m.id; let a = seen.get(key); if (!a) { a = p.still ? [X, Y, d, 1] : on ? [X + d * .9, Y, d, 1] : [B.x + B.w + d * .3, Y, d, 1]; seen.set(key, a); } const u = p.still ? 1 : on ? quick : slow; a[0] += (X - a[0]) * u; a[1] += (Y - a[1]) * u; a[2] += (d - a[2]) * u; a[3] = 1; a[4] = on ? YELLOW : blend(BLUE, CORAL, clamp((q.t - m.came - 1) / 10)); body(g, a[0], a[1], a[2], a[4]); }
      });
      if (x.held) { const i = q.desk.findIndex((m) => !m), [a, b] = seat(i), o = 1 - i; badge(p, 'free', a + f * 1.2, b, { back: YELLOW }); badge(p, `${q.lines[o].length} wait here`, B.x + B.w - (S ? 54 : 74), B.y + (o + .5) * lh + (S ? (i > o ? 1 : -1) * (lh / 2 + 6) : 0), { back: CORAL }); }
      spot.push({ id: 'desk', label: c > 1 ? 'The clerks' : 'The clerk', x: B.x, y: B.y, w: Math.max(28, cols * cw), h: B.h }, { id: 'line', label: 'The line', x: X0, y: B.y, w: B.x + B.w - X0, h: B.h });
    }
    /* how many people are in the shop, from opening to closing time: all days on the same scale */
    function days(p, x, B) {
      const S = p.slim, M = p.mini, s = small(p), list = x.days.slice(S ? -3 : -4), gap = M ? 0 : S ? 5 : 9, sum = list.reduce((a, d) => a + Math.max(d.tall, d.q.longest), 0), room = B.h - gap * (list.length - 1) - (M ? 0 : s + 6), want = room / Math.max(sum, S ? 24 : 30); glide.k = p.still || !glide.k ? want : lerp(glide.k, want, 1 - Math.exp(-p.dt * 5)); const k = Math.min(glide.k, want * 1.2), called = (d) => (S && d.name.length > 6 ? { 'two lines': 'two', 'one line': 'one', 'the shorter': 'short', clockwork: 'clock' }[d.name] : d.name), L = M ? 0 : Math.max(...list.map((d) => p.text(called(d), s, 650))) + 12, R = M ? 0 : p.text('39 min', s, 650) + 10, W = B.w - L - R; let y = B.y;
      list.forEach((d, i) => {
        const h = Math.max(d.tall, d.q.longest) * k, base = y + h, n = M ? 220 : DAY, from = M ? Math.max(0, d.q.bins.length - n) : 0, now = i === list.length - 1, X = (t) => B.x + L + W * (t - from) / n; p.raw((g) => {
          g.strokeStyle = 'rgba(125,137,148,.35)'; g.lineWidth = 1; g.beginPath(); g.moveTo(B.x + L, base + .5); g.lineTo(B.x + L + W, base + .5); g.stroke(); const paint = g.createLinearGradient(0, base, 0, base - 40 * k); paint.addColorStop(0, css(BLUE, .95)); paint.addColorStop(.3, css(blend(BLUE, CORAL, .35), .95)); paint.addColorStop(1, css(CORAL, 1)); g.fillStyle = paint; g.globalAlpha = now ? 1 : .72; g.beginPath(); g.moveTo(X(from), base); for (let t = from; t < Math.min(d.q.bins.length, from + n); t++) { const yy = base - (d.q.bins[t] || 0) * k; g.lineTo(X(t), yy); g.lineTo(X(t + 1), yy); } g.lineTo(X(Math.min(d.q.bins.length, from + n)), base); g.closePath(); g.fill(); g.globalAlpha = 1;
          if (now && d.q.t < x.until && !M) { g.strokeStyle = css(PAPER, .9); g.lineWidth = 1.6; g.beginPath(); g.moveTo(X(d.q.t), base - h); g.lineTo(X(d.q.t), base); g.stroke(); }
        });
        if (!M) { const mid = Math.max(base - 2, y + s); p.word('dn' + d.name, B.x + L - 8, mid, called(d), { size: s, align: 'right', color: now ? PAPER : SUB, weight: now ? 650 : 500 }); p.word('dw' + d.name, B.x + L + W + 8, mid, mins(waited(d.q)), { size: s, color: now ? YELLOW : SUB, weight: 650 }); } y += h + gap;
      });
      if (!M) { p.word('d0', B.x + L, B.y + B.h - 1, '9:00', { size: s }); p.word('d1', B.x + L + W, B.y + B.h - 1, '17:00', { size: s, align: 'right' }); if (!S) p.word('d2', B.x + L + W / 2, B.y + B.h - 1, 'people in the shop', { size: s, align: 'center' }); }
    }
    /* the wait against the load: the line is the formula, the dots are days, the white points are 1,000 hours */
    function curve(p, x, B, big = 0) {
      const S = p.slim, s = small(p), q = live(x), c = x.clerks, H = x.high, step = [.5, 1, 2, 5, 10, 20, 50].find((k) => H / k <= (big ? 5 : 4.6)) || 50, ty = Array.from({ length: Math.floor(H / step) + 1 }, (_, i) => [i * step, tens(i * step)]), w = q?.s, f = (l) => { const u = Math.min(.9995, l / 100); return u <= 0 ? 0 : w?.even ? 0 : w?.lines === 'each' ? wait(1, u) : wait(c, u); }, old = c > 1 && w?.lines !== 'each', wide = big ? (S ? 15 : 46) : S ? 3 : 6;
      const g = plot(p, 'pl', B.x, B.y, B.w, B.h, { xs: [0, 100], ys: [0, H], tx: (S ? (big ? [0, 50] : [0]) : [0, 25, 50, 75]).map((n) => [n, `${n}%`]).concat([[100, '100% busy']]), ty, names: ['', S && !big ? 'minutes in line' : 'minutes in line, on average'], curves: [...(old ? [{ f: (l) => (l >= 100 ? 1e6 : wait(1, l / 100)), color: SUB, dash: 1, width: 1.5, a: .7 }] : []), { f, color: BLUE, fill: 1 }], dot: q && q.begun && !big ? [q.s.load * 100, waited(q)] : null });
      if (!x.dots.length) drop.length = 0; p.raw((k) => {
        x.dots.forEach(([l, m], i) => { drop[i] = p.still ? 1 : Math.min(1, (drop[i] ?? 0) + p.dt / .5); const u = drop[i] * drop[i], y = lerp(g.y(H) - 6, g.y(m), u); k.fillStyle = css(blend(BLUE, CORAL, clamp((m - 6) / 20)), big ? .9 : .7); k.beginPath(); k.arc(g.x(l * 100) + ((i * 37) % 61 / 30 - 1) * wide, y, big ? (S ? 2.8 : 5) : S ? 1.6 : 2.4, 0, 7); k.fill(); });
        for (const [l, m] of x.marks) { k.fillStyle = css(PAPER); k.beginPath(); k.arc(g.x(l * 100), g.y(m), S ? 2.8 : 4, 0, 7); k.fill(); k.strokeStyle = 'rgba(4,8,13,.85)'; k.lineWidth = 1.2; k.stroke(); }
      });
      if (big) { const l = x.dots.filter(([a]) => a === .9).map((d) => d[1]), X = g.x(90) - wide - (S ? 8 : 14); p.word('b1', g.x(50), g.y(2) - (S ? 14 : 26), S ? '50%' : '30 days at 50%', { size: s, align: 'center' }); if (x.dots.length > 30) p.word('b2', g.x(75), g.y(8.9) - (S ? 10 : 18), S ? '75%' : '30 days at 75%', { size: s, align: 'center' }); if (l.length > 50) p.word('b3', X, g.y(Math.max(...l)) + 5, `the worst day: ${Math.round(Math.max(...l))} minutes`, { size: s, align: 'right', color: CORAL, weight: 650 }); if (!x.rain.length) p.word('b4', X, g.y(24), S ? '60 days at 90%' : '60 days, all with the same clerk at 90%', { size: s, align: 'right', color: PAPER }); }
      if (!S && !big && old && H > wait(c, .9) * 1.3) p.word('one', g.x(8), g.y(H) + s + 8, w?.lines === 'short' ? 'solid: one line for all' : 'dashed: one clerk alone', { size: s });
    }
    /* ten extra people in three shops, and the free minutes that take them away */
    function melting(p, x) {
      const { w, h, slim: S } = p, s = small(p), m = x.melt, foot = S ? 4 : 10, H = (h - foot) / 3, L = S ? 8 : 18, d = S ? Math.min(27, (w - 96) / 10.4) : 40, X0 = S ? 78 : 168, W = w - X0 - (S ? 10 : 24), X = (t) => X0 + W * clamp(t / m.span);
      [.5, .9, .99].forEach((l, i) => {
        const y = i * H + (S ? 4 : 10), n = left(l, m.t), gone = melt(10, l), t = Math.min(m.t, gone), by = y + d * 1.25 + (S ? 4 : 10), bh = S ? 13 : 22, k = 'm' + i; p.word(k + 'a', L, y + (S ? 18 : 28), pct(l), { size: S ? 17 : 24, weight: 700, color: n ? PAPER : YELLOW }); p.word(k + 'b', L, y + (S ? 34 : 48), 'busy', { size: s }); if (!S) p.word(k + 'c', L, by + bh - 5, `${tens(free(l))} min free`, { size: s, color: YELLOW, weight: 600 }); if (!S) p.word(k + 'd', L, by + bh + 13, 'in an hour', { size: s });
        glide[k] ??= Array(10).fill(1); p.raw((g) => { for (let j = 0; j < 10; j++) { const on = j >= 10 - n ? 1 : 0, a = glide[k][j] = p.still ? on : lerp(glide[k][j], on, 1 - Math.exp(-p.dt * 6)); g.globalAlpha = .1; body(g, X0 + (j + .5) * d * 1.04, y + d * .62, d, SUB); g.globalAlpha = 1; if (a > .02) { g.globalAlpha = a; body(g, X0 + (j + .5) * d * 1.04 + (1 - a) * -14, y + d * .62 + (1 - a) * 10, d, blend(CORAL, YELLOW, 1 - a)); g.globalAlpha = 1; } } });
        p.raw((g) => { g.fillStyle = 'rgba(8,14,21,.6)'; g.fillRect(X0, by, W, bh); g.fillStyle = css([58, 128, 212], .8); g.fillRect(X0, by, X(t) - X0, bh); g.fillStyle = css(YELLOW); const each = 1 / (1 - l), min = Math.max(X(1) - X(0), 2.2); for (let j = 1; j <= 10 && j * each <= t + 1e-6; j++) g.fillRect(X(j * each) - min, by, min, bh); if (n && m.t > 0) { g.strokeStyle = css(PAPER, .95); g.lineWidth = 2; g.beginPath(); g.moveTo(X(t), by - 4); g.lineTo(X(t), by + bh + 4); g.stroke(); } });
        const text = `gone after ${count(gone)} min`, tw = p.text(text, small(p), 700) / 2 + 12; if (!n) badge(p, text, clamp(X(gone) + tw + 4, X0 + tw, w - tw - 4), by + bh / 2, { back: YELLOW }); else if (m.t > 0) p.word(k + 't', clamp(X(t) + 9, X0, w - 90), by + bh * .5 + s * .36, `${count(Math.floor(m.t))} min`, { size: s, color: PAPER, weight: 650 });
      });
    }

    function draw(p) {
      const x = st.x; if (!x) return; const { w, h, slim: S, mini: M } = p, s = small(p); spot = []; const q = live(x);
      if (M) { shop(p, 'm', x, { x: 8, y: 6, w: w - 14, h: h * .64 }); days(p, x, { x: 9, y: h * .7, w: w - 18, h: h * .25 }); return; }
      if (x.melt) { melting(p, x); return; }
      if (x.look === 'dots') { curve(p, x, { x: S ? 6 : 16, y: S ? 4 : 10, w: w - (S ? 14 : 36), h: h - (S ? 8 : 18) }, 1); return; }
      const top = S ? 22 : 34, H = S ? 92 : Math.min(186, h * .43), y2 = top + H + (S ? 8 : 16), half = S ? w * .5 : w * .51; if (q) { const n = rate(q.s.load) * q.s.clerks; p.word('t1', S ? 8 : 16, S ? 15 : 24, S ? `${pct(q.s.load)} busy` : `${q.s.clerks > 1 ? `${q.s.clerks} clerks` : 'The clerk'}, busy ${pct(q.s.load)} of the time`, { size: S ? 14 : 17, weight: 650, color: PAPER }); p.word('t2', w - (S ? 8 : 16), S ? 15 : 24, `${tens(n)} people an hour`, { size: S ? 14 : 16, align: 'right' }); if (!S) p.word('t3', w / 2 + 40, 24, time(Math.min(q.t, DAY)), { size: 17, weight: 700, color: YELLOW, align: 'center' }); }
      shop(p, 's', x, { x: S ? 6 : 16, y: top, w: w - (S ? 12 : 32), h: H }); days(p, x, { x: S ? 4 : 14, y: y2 + (S ? 4 : 6), w: half - (S ? 6 : 24), h: h - y2 - (S ? 10 : 14) }); curve(p, x, { x: half + (S ? 4 : 8), y: y2 - 4, w: w - half - (S ? 10 : 24), h: h - y2 - (S ? 2 : 4) });
    }
    return scene;
  },
};
