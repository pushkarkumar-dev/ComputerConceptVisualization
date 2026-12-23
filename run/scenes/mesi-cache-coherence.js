/* Four cores, four caches, one wire. The protocol is in run/sims/mesi.js and does each read or write at once; the picture plays its messages one by one. */
import { clamp, lerp, ease, css, count, blend, INK, PAPER, SUB, YELLOW, BLUE, TEAL, CORAL } from '../pen.js';
import { Mesi, counters, LINE, BOX } from '../sims/mesi.js';

const WORD = { M: 'Modified', E: 'Exclusive', S: 'Shared', I: 'Invalid' }, MEANS = { M: 'changed here', E: 'only here', S: 'others have it', I: 'has to ask again' }, HUE = { M: YELLOW, E: TEAL, S: BLUE, I: [52, 64, 77] };
const SAYS = { read: 'read', readown: 'read to write', drop: 'drop yours' }, NAME = 'abcd', TINT = { x: [40, 92, 150], a: [26, 112, 104], b: [104, 82, 168], c: [150, 96, 44], d: [120, 56, 92] };
const R = (c, b = 0, l = 0) => ({ do: 'read', c, b, l }), W = (c, b = 0, v = null, l = 0) => ({ do: 'write', c, b, l, v });
/* what one core has after these steps, asked from the protocol itself */
const try1 = (ops) => { const m = new Mesi(4), log = ops.map((o) => (o.do === 'read' ? m.read(o.c, o.b, o.l) : m.write(o.c, o.b, o.l, o.v))); return { m, log }; };

const CHAPTERS = [
  { name: 'Who has the newest copy?', hook: 'Every core keeps its own copy of the same value. What if one of them changes it?', set: { cores: 4, vars: [['x', 0, 0]], start: [5] }, steps: [
    { t: 'The first read', s: 'Core 0 wants x. It asks on the shared wire, and memory sends the whole line of 64 bytes. **E**: only core 0 has it.', ops: [R(0)], is: (m) => m.letters() === 'EIII' && m.cores[0][0].v[0] === 5 },
    { t: 'A write, and silence', s: 'Core 0 changes x, and the wire stays silent: nobody else has a copy. **M**: changed here, and memory does not know it yet.', ops: [W(0, 0, 7)], key: 1, is: (m) => m.letters() === 'MIII' && m.cores[0][0].v[0] === 7 && m.memory[0][0] === 5 && m.messages === 2 },
    { t: 'Core 1 wants to read', s: 'From core 0. It hears the question on the wire and hands over its copy, and memory gets it too. Now both are **S**, shared.', ops: [R(1)], key: 1, is: (m) => m.letters() === 'SSII' && m.cores[1][0].v[0] === 7 && m.memory[0][0] === 7, ask: { q: 'Core 1 reads x. Core 0 has changed it to 7, but **memory still says 5**. Where does core 1 get x from?', options: [{ t: 'Memory', no: 'That one is old.' }, 'Core 0'], right: () => +(try1([R(0), W(0, 0, 7), R(1)]).log[2].find((e) => e.m === 'line').from === 0) } },
    { t: 'Everybody may read', s: 'Core 2 and core 3 read it as well. From now on all four read from their own cache, without a word on the wire.', ops: [R(2), R(3)], tempo: 1.6, is: (m) => m.letters() === 'SSSS' },
    { t: 'One wants to write', s: 'All three. Core 3 tells them to drop their copy before it writes. **I**: invalid, so the next read has to ask again.', ops: [W(3, 0, 9)], key: 1, is: (m) => m.letters() === 'IIIM' && m.cores[3][0].v[0] === 9, ask: { q: 'All four have a copy. Core 3 wants to **write** x. How many of the others lose theirs?', options: [{ t: 'None', no: 'Then they would go on reading an old value.' }, { t: 'One', no: 'The other two would still read an old value.' }, 'All three'], right: () => { const l = try1([R(0), W(0, 0, 7), R(1), R(2), R(3), W(3, 0, 9)]).m.letters(); return { 0: 0, 1: 1, 3: 2 }[l.split('').filter((x) => x === 'I').length]; } } },
  ] },
  { name: 'Two counters, side by side', hook: 'Two threads, each with its own counter. Nothing is shared. Is it?', set: { cores: 2, vars: [['a', 0, 0], ['b', 1, 0]], start: [0, 0] }, steps: [
    { t: 'Core 0 counts', s: 'Core 0 counts in **a**, and core 1 will count in **b**. No variable is used by both.', ops: [W(0, 0)], is: (m) => m.letters() === 'MI' && m.moves === 1 },
    { t: 'Core 1 counts', s: 'But a and b live in the same line. To change b, core 1 needs the whole line, and core 0 loses it.', ops: [W(1, 1)], key: 1, is: (m) => m.letters() === 'IM' && m.moves === 2 },
    { t: 'Core 0 counts again', s: 'Core 0 only wants to go on with a, and the line has to come back first.', ops: [W(0, 0)], is: (m) => m.letters() === 'MI' && m.moves === 3 },
    { t: '1,000 writes each', s: '2,000 times, once for every write. This is **false sharing**: the threads share nothing but the line.', race: { threads: 2, writes: 1000, gap: 8 }, key: 1, bad: 1, is: (m) => m.moves === 2000, ask: { q: 'Now both write 1,000 times, taking turns. How often does the line cross the wire?', options: [{ t: '2 times', no: 'If only it could stay.' }, { t: '1,000 times', no: 'Both have to fetch it, every time.' }, '2,000 times'], right: () => [2, 1000, 2000].indexOf(counters({ threads: 2, writes: 1000, gap: 8 }).moves) } },
    { t: 'Move them apart', s: () => `Now b has a line of its own, and the same 2,000 writes move a line **${counters({ threads: 2, writes: 1000, gap: 64 }).moves} times**. The wire is quiet.`, race: { threads: 2, writes: 1000, gap: 64 }, key: 1, is: (m) => m.moves === 2 },
  ] },
];

/* for the checker: is the sentence of this step true when it is over? The protocol answers */
export const story = (c, i) => { const s = made.create(); s.follow(c, i, true); return s.sim.sound() && CHAPTERS[c].steps[i].is(s.sim); };

const made = {
  id: 'mesi-cache-coherence', rule: 'Every core has its own copy. Before one of them writes, all the others have to let go.', made: 'The textbook protocol. Real cores may do several writes before they let go',
  create({ ring = () => {}, mini = false } = {}) {
    let sim, view, set, plan = [], time = 0, wait = [], tempo = 1, flights = [], real = 0, at = null, race = null, lit = [], flash = [], total = 0, free = false, told = null, held = 0, line2 = false;
    const copy = () => ({ cores: sim.cores.map((c) => c.map((l) => ({ s: l.s, v: [...l.v] }))), memory: sim.memory.map((m) => [...m]) });
    const setup = (o) => { set = { rows: null, ...o }; const lines = Math.max(...o.vars.map((v) => v[2])) + 1; sim = new Mesi(o.cores, lines); (o.start || []).forEach((x, i) => { const [, b, l] = o.vars[i]; sim.memory[l][b] = x; }); view = copy(); plan = []; wait = []; flights = []; flash = []; lit = Array(o.cores).fill(-9); race = null; time = 0; total = 0; told = null; };
    const S = () => CHAPTERS[at[0]].steps[at[1]], perform = (o) => (o.do === 'read' ? sim.read(o.c, o.b, o.l) : sim.write(o.c, o.b, o.l, o.v));
    /* the messages of one read or write, spread over time */
    function play(o) {
      const log = perform(o); told = { o, log }; plan = []; time = 0; let t = 0; const put = (d, f) => plan.push({ at: d, f }), dirty = log.find((e) => e.m === 'line' && e.from !== 'memory');
      for (const e of log) {
        if (SAYS[e.m]) { const s = t; put(s, () => { flights.push({ kind: 'call', word: SAYS[e.m], from: e.from, t: real, long: .8 / tempo }); ring('step', .35, 'soft'); }); for (const g of log.filter((x) => (x.m === 'gone' || x.m === 'share') && x.core !== dirty?.from)) put(s + .72, () => { view.cores[g.core][g.line].s = g.m === 'gone' ? 'I' : 'S'; lit[g.core] = real; }); t += .85; }
        else if (e.m === 'line') { const s = t; put(s, () => { flights.push({ kind: 'line', from: e.from, to: e.to, line: e.line, t: real, long: .8 / tempo }); const g = log.find((x) => (x.m === 'gone' || x.m === 'share') && x.core === e.from); if (g) { view.cores[g.core][g.line].s = g.m === 'gone' ? 'I' : 'S'; lit[g.core] = real; } }); put(s + .8, () => { view.cores[e.to][e.line] = { s: sim.cores[e.to][e.line].s === 'M' && o.do === 'write' ? 'S' : sim.cores[e.to][e.line].s, v: [...e.v] }; if (e.from !== 'memory') view.memory[e.line] = [...e.v]; ring('hit'); }); t += .85; }
        else if (e.m === 'done') { put(t + .05, () => { const c = view.cores[e.core][e.line]; c.s = sim.cores[e.core][e.line].s; c.v[e.slot] = e.v; flash.push({ c: e.core, l: e.line, b: e.slot, w: e.w, t: real }); if (log.length === 1) ring('step', .7, 'plain'); }); t += .6; }
      }
      plan.end = t;
    }
    const settle = () => { while (plan.length) plan.shift().f(); view = copy(); flights = []; flash = []; };
    const startRace = (r, instant) => { const cores = Math.max(r.threads, free && !r.own ? 4 : r.threads), where = (t) => [Math.floor(t * r.gap / LINE), (t * r.gap % LINE) / BOX], used = [...new Set(Array.from({ length: r.threads }, (_, t) => where(t)[0]))]; setup({ cores, vars: Array.from({ length: r.threads }, (_, t) => (r.one ? ['a', 0, 0] : [NAME[t], where(t)[1], used.indexOf(where(t)[0])])), rows: Array.from({ length: cores }, (_, t) => (t < r.threads ? [r.one ? 0 : used.indexOf(where(t)[0])] : [0])) }); race = { ...r, n: 0, all: r.threads * r.writes, t: 0, secs: r.secs || 6 }; if (instant) { while (race.n < race.all) turn(); view = copy(); race.t = race.secs; } };
    const turn = () => { const t = race.n % race.threads, [, b, l] = set.vars[race.one ? 0 : t]; const had = sim.moves; sim.write(t, b, l); if (sim.moves > had) total = t; race.n++; };

    const scene = {
      chapters: CHAPTERS, close: 'Cores share lines, not variables. What one core writes often should have a line of its own.',
      follow(c, i, instant) {
        free = false; const go = at && at[0] === c && at[1] === i - 1 && !race && !plan.length && !wait.length && !instant && !S.free; at = [c, i]; const l = CHAPTERS[c].steps;
        if (!go || scene.dirty) { setup(CHAPTERS[c].set); for (let k = 0; k < i; k++) if (l[k].ops) l[k].ops.forEach(perform); view = copy(); } scene.dirty = false; tempo = l[i].tempo || 1; held = .35;
        if (l[i].race) startRace(l[i].race, instant); else { wait = [...l[i].ops]; if (instant) { wait.forEach(perform); wait = []; view = copy(); time = 99; } }
      },
      get rest() { return race ? race.t >= race.secs : !wait.length && !plan.length && time > (plan.end || 0) && !flights.length; },
      tick(dt) {
        real += dt; flights = flights.filter((f) => real - f.t < f.long); flash = flash.filter((f) => real - f.t < .8);
        if (race) {
          if (race.t < race.secs) { race.t += dt; const u = clamp((race.t - .25) / (race.secs - .7)), want = Math.floor(race.all * (u < .35 ? .02 * (u / .35) ** 2 : .02 + .98 * ((u - .35) / .65) ** 1.7)); const before = sim.moves; while (race.n < want) turn(); view = copy(); if (sim.moves > before && real - (race.fly || -1) > .2) { race.fly = real; const l = set.vars[total]?.[2] ?? 0, to = total, from = race.one || set.vars.some((v, t) => t !== to && v[2] === l) ? (to + race.threads - 1) % race.threads : 'memory'; flights.push({ kind: 'line', from, to, line: l, t: real, long: .2 }); if (u < .4) ring('step', .3 + (to % 2) * .2, 'soft'); } if (race.t >= race.secs) { while (race.n < race.all) turn(); view = copy(); } } return;
        }
        if (held > 0) { held -= dt; return; } time += dt * tempo; while (plan.length && plan[0].at <= time) plan.shift().f(); if (!plan.length && wait.length && time > (plan.end || 0) && !flights.length) play(wait.shift());
      },
      facts: () => [['Times the line moved', count(sim.moves)], ['Messages on the wire', count(sim.messages)]],

      /* ---------- break it ---------- */
      lead: 'Press a box in any core and watch the wire.',
      knobs: [
        { kind: 'pick', id: 'does', name: 'A press on a box', value: 'write', options: [['write', 'Writes'], ['read', 'Reads']] }, { kind: 'pick', id: 'apart', name: 'Where b lives', value: 0, options: [[0, 'In the same line as a'], [1, 'In its own line']] },
        { kind: 'do', id: 'race', head: 'Let them run', name: '1,000 writes each', what: 'Core 0 writes a, core 1 writes b' }, { kind: 'do', id: 'one', name: '1,000 writes each, all to a', what: 'Now they really share something' }, { kind: 'do', id: 'all', name: 'Everybody reads a', what: 'Twice, one core after the other' },
      ],
      free(v) { free = true; at = null; kept = v; tempo = 1.7; fresh(); }, set(v, id) { const was = kept.apart; kept = v; if (id === '*' || was !== v.apart) fresh(); },
      press(id) {
        if (id === 'race' || id === 'one') { startRace({ threads: 2, writes: 1000, gap: kept.apart && id === 'race' ? 64 : 8, one: id === 'one', secs: 5 }); told = { race: id }; return null; } if (race) fresh(); if (id === 'all') { settle(); wait = [0, 1, 2, 3, 0, 1, 2, 3].map((c) => R(c)); return null; }
        const [c, k] = id.split(':').map(Number), [, b, l] = set.vars[k]; if (plan.length || flights.length) settle(); wait = [kept.does === 'read' ? R(c, b, l) : W(c, b, null, l)]; held = 0; time = 99; return null;
      },
      spots() { return geo && !(race && !free) ? sim.cores.flatMap((_, c) => set.vars.map(([n, b, l], k) => { if (set.vars.findIndex((v) => v[0] === n) !== k) return null; const q = geo.box(c, l, b); return q && { id: `${c}:${k}`, label: `Core ${c}: ${kept.does} ${n}`, x: q[0] - geo.pad, y: q[1] - geo.pad, w: q[2] + geo.pad * 2, h: q[3] + geo.pad * 2 }; }).filter(Boolean)) : []; },
      tell() {
        if (told?.race) { const busy = race && race.t < race.secs, m = count(sim.moves); if (busy) return { text: `${count(race.n)} of ${count(race.all)} writes, and a line moved **${m} times**.` }; if (told.race === 'one') return { bad: 1, text: `Both write a, so the line moved **${m} times**. Moving things apart cannot help here: they really share it.` }; return kept.apart ? { text: `${count(race.all)} writes, and a line moved **${m} times**. Every core keeps its own.` } : { bad: 1, text: `${count(race.all)} writes moved the line **${m} times**, although no variable is shared.`, acts: [['Give b its own line', (d) => { d.put('apart', 1); scene.press('race'); }]] }; }
        if (!told) return { text: `${kept.apart ? 'a and b have a line each' : 'a and b live in the same line'}, and no core has it yet. Press **a** or **b** in one of them to ${kept.does} it.` }; const { o, log } = told, n = set.vars.find((v) => v[1] === o.b && v[2] === o.l)?.[0], who = `Core ${o.c} ${o.do === 'read' ? 'read' : 'wrote'} ${n}`, f = log.find((e) => e.m === 'line'), gone = log.filter((e) => e.m === 'gone').length;
        if (log.length === 1) return { text: `${who} without a word on the wire. ${o.do === 'read' ? 'Its copy is good.' : 'Nobody else has the line.'}` }; const lost = gone ? ` ${gone === 1 ? 'One other core' : `${gone} other cores`} had to drop ${gone === 1 ? 'its copy' : 'their copies'}.` : ''; return { text: `${who}. ${f ? `The line came from **${f.from === 'memory' ? 'memory' : 'core ' + f.from}**.` : 'It had the line already.'}${lost}` };
      },
      meters: () => [['line moves', count(sim.moves), race && sim.moves > 100], ['messages', count(sim.messages)], ['silent', count(sim.quiet)]],

      /* ---------- mission ---------- */
      mission: {
        name: 'Break the shortcut', say: 'Every thread has its own counter. Choose where the counters live, and make the line travel all the time.', tempt: '"Every thread counts in its **own variable**. They never touch the same data, so they cannot slow each other down."',
        goal: 'With these numbers it is true. Find a place for the counters where the line never stops travelling.',
        knobs: [{ kind: 'dial', id: 'gap', name: 'From one counter to the next', value: 128, list: [8, 16, 32, 48, 64, 96, 128], show: (x) => `${x} bytes` }, { kind: 'dial', id: 'threads', name: 'Threads', value: 2, min: 2, max: 4, step: 1 }],
        check(v) { const w = 1000, m = counters({ ...v, writes: w }).moves, n = count(v.threads * w); return m > w ? { ok: 'broken', said: `${n} writes moved a line **${count(m)} times**. ${v.gap} bytes apart is still the same line for some of them.` } : { ok: 'same', said: `${n} writes, and a line moved only ${m} times. Every counter is in a line of its own.` }; },
        watch: (v) => `${v.threads} threads, counters ${v.gap} bytes apart, 1,000 writes each.`, hint: 'A core never fetches one variable. How much does it fetch?', why: 'Cores do not pass variables around, they pass whole lines of 64 bytes. Counters that are closer than that end up in one line, and every write takes it away from somebody else.', breaks: { gap: 8, threads: 2 },
      },
      stand(v) { free = false; at = null; scene.dirty = true; startRace({ ...v, writes: 1000, own: 1 }); race.t = race.secs; view = copy(); },
      trial(v, instant) { free = false; at = null; scene.dirty = true; startRace({ ...v, writes: 1000, own: 1, secs: 5 }, instant); },
      draw,
    };
    Object.defineProperty(scene, 'sim', { get: () => sim }); let kept = { does: 'write', apart: 0 }, geo = null; const fresh = () => { setup({ cores: 4, vars: [['a', 0, 0], kept.apart ? ['b', 0, 1] : ['b', 1, 0]], start: [0, 0] }); time = 99; held = 0; };
    if (mini) { setup({ cores: 2, vars: [['a', 0, 0], ['b', 1, 0]] }); tempo = 1.25; let n = 0; scene.tick = (dt) => { real += dt; flights = flights.filter((f) => real - f.t < f.long); time += dt * tempo; while (plan.length && plan[0].at <= time) plan.shift().f(); if (!plan.length && !flights.length && time > (plan.end || 0) + .1) { play(W(n % 2, n % 2)); n++; } }; }

    /* ---------- the picture ---------- */
    function draw(p) {
      const wide = !p.slim && !p.mini, WW = p.w, H = p.h, n = sim.cores.length, gap = p.mini ? 12 : wide ? 14 : 5, side = p.mini ? 14 : wide ? 14 : 3, most = wide ? 250 : p.mini ? 90 : 150, cw = Math.min(most, (WW - side * 2 - gap * (n - 1)) / n), x0 = (WW - cw * n - gap * (n - 1)) / 2, cy = p.mini ? 8 : wide ? 12 : 4, ch = p.mini ? H * .5 : wide ? H * .47 : H * .47;
      const wy = cy + ch + (p.mini ? 14 : wide ? 34 : 17), my = wy + (p.mini ? 12 : wide ? 34 : 15), mh = H - my - (wide ? 12 : p.mini ? 8 : 4), mw = Math.min(WW - side * 2, wide ? 620 : 330), mx = (WW - mw) / 2, cx = (i) => x0 + i * (cw + gap) + cw / 2, lines = sim.memory.length, rowsOf = (c) => set.rows?.[c] || Array.from({ length: lines }, (_, l) => l);
      const stop = (q) => (q === 'memory' ? [WW / 2, my] : [cx(q), cy + ch]), route = (a, b) => { const A = stop(a), B = stop(b), pts = [A, [A[0], wy], [B[0], wy], B], len = pts.slice(1).map((q, i) => Math.hypot(q[0] - pts[i][0], q[1] - pts[i][1])), all = len.reduce((s, v) => s + v, 0) || 1; return (t) => { let d = t * all; for (let i = 0; i < 3; i++) { if (d <= len[i] || i === 2) { const u = len[i] ? clamp(d / len[i]) : 1; return [lerp(pts[i][0], pts[i + 1][0], u), lerp(pts[i][1], pts[i + 1][1], u)]; } d -= len[i]; } return B; }; };
      const busy = flights.length ? 1 : 0; p.edge('wire', cx(0) - (wide ? 40 : 14), wy, cx(n - 1) + (wide ? 40 : 14), wy, { cable: 1, warm: busy * .6 }); for (let i = 0; i < n; i++) p.edge('drop' + i, cx(i), cy + ch, cx(i), wy, { cable: 1, warm: 0 }); p.edge('dropm', WW / 2, wy, WW / 2, my, { cable: 1 });
      if (wide) p.word('wirew', 16, wy + 5, 'one shared wire', { size: 13.5, a: n < 4 && !race ? 1 : 0 });
      /* where every box is, so that it can be pressed */
      const inner = cw - (wide ? 20 : 8), bw = inner / 8, twoRows = (c) => rowsOf(c).length > 1, bh = wide ? (rowsOf(0).length > 1 ? 26 : 40) : rowsOf(0).length > 1 ? 14 : 20, rowH = (c) => (ch - (wide ? 34 : 18)) / rowsOf(c).length, rowY = (c, k) => cy + (wide ? 30 : 16) + k * rowH(c), boxY = (c, k) => rowY(c, k) + rowH(c) - bh - (wide ? (twoRows(c) ? 8 : 14) : 5);
      const keys = free && !wide, mine = (c) => (set.rows ? c < set.vars.length || race?.one && c < race.threads : true), own = (c, l) => { const vars = set.vars.filter((q) => q[2] === l); return (set.cores === 2 || set.rows ? vars.filter((q) => (race?.one ? true : set.vars.indexOf(q) === c)) : vars).filter((q, i, a) => a.findIndex((o) => o[0] === q[0]) === i); }, letter = (c) => (wide ? Math.min(twoRows(c) ? 34 : 78, rowH(c) - bh - (twoRows(c) ? 12 : 30)) : Math.min(twoRows(c) ? 30 : keys ? 34 : 40, rowH(c) - bh - 10)), cap = (c, k, q, of) => { const x = x0 + c * (cw + gap) + letter(c) + 9; return [x, rowY(c, k) + (twoRows(c) ? 1 : 4) + q * 26, x0 + c * (cw + gap) + cw - 4 - x, of > 1 ? 24 : Math.min(26, rowH(c) - bh - 8)]; };
      geo = p.mini ? null : { pad: wide ? 4 : 2, box: (c, l, b) => { const k = rowsOf(c).indexOf(l); if (k < 0) return null; if (keys) { const vars = mine(c) ? own(c, l) : [], q = vars.findIndex((v) => v[1] === b); return q < 0 ? null : cap(c, k, q, vars.length); } return [x0 + c * (cw + gap) + (cw - inner) / 2 + b * bw, boxY(c, k), bw - 2, bh]; } };
      sim.cores.forEach((_, c) => {
        const x = x0 + c * (cw + gap), last = clamp(1 - (real - lit[c]) * 2.4); p.plate('core' + c, x, cy, cw, ch, { warm: last, see: .7 }); if (p.mini) { const s = view.cores[c][0].s, z = ch - 14; p.cell('s' + c, x + (cw - z) / 2, cy + 5, z, z, s, { tint: HUE[s], size: z * .6, weight: 800, color: s === 'I' ? SUB : INK }); return; }
        p.word('cn' + c, x + (wide ? 12 : 6), cy + (wide ? 21 : 14), wide ? `Core ${c}` : `Core ${c}`, { size: wide ? 15 : 13, weight: 700, color: PAPER });
        rowsOf(c).forEach((l, k) => {
          const v = view.cores[c][l], two = twoRows(c), y = rowY(c, k), z = letter(c), key = `${c}:${l}`, vars = set.vars.filter((q) => q[2] === l), has = own(c, l), val = has.length > 1 ? has.map(([nm, b]) => `${nm} ${v.s === 'I' ? '?' : count(v.v[b])}`).join('  ') : has.map(([nm, b]) => `${nm} = ${v.s === 'I' ? '?' : count(v.v[b])}`).join('');
          p.cell('s' + key, x + (wide ? 11 : 6), y + (wide ? 3 : keys && !two ? 4 : 2), z, z, v.s, { tint: HUE[v.s], size: z * .62, weight: 800, dim: 0, color: v.s === 'I' ? SUB : INK, thick: wide ? 4 : 3 }); const tx = x + (wide ? 22 : 12) + z;
          if (wide && !two) { p.word('w' + key, tx, y + z * .28, WORD[v.s], { size: 17, weight: 700, color: v.s === 'I' ? SUB : PAPER }); p.word('m' + key, tx, y + z * .28 + 18, MEANS[v.s], { size: 13.5, max: x + cw - tx - 6 }); if (mine(c)) p.word('v' + key, tx, y + z * .28 + 43, val, { size: 17, weight: 700, color: v.s === 'I' ? CORAL : YELLOW, font: 'mono', max: x + cw - tx - 8 }); }
          /* on a phone a box is too small for a finger, so there the values are what you press */
          else if (mine(c) && keys) has.forEach(([nm, b], q) => { const at = cap(c, k, q, has.length); p.cell(`k${key}${nm}`, ...at, `${nm} ${v.s === 'I' ? '?' : count(v.v[b])}`, { tint: TINT[nm], size: 13, weight: 750, dim: v.s === 'I' ? .55 : 0, thick: 2, r: 4 }); });
          else if (mine(c)) (wide ? [val] : has.map(([nm, b]) => `${nm} ${v.s === 'I' ? '?' : count(v.v[b])}`)).forEach((t, q, all) => p.word(`v${key}${q}`, tx, y + (wide ? 23 : all.length > 1 ? 13 + q * 15 : 21), t, { size: wide ? 16 : 13, weight: 700, color: v.s === 'I' ? CORAL : YELLOW, max: x + cw - tx - 3 }));
          boxes(key, x + (cw - inner) / 2, boxY(c, k), bw, bh, vars, v.s === 'I', c, l);
        });
      });
      function boxes(key, x, y, w, h, vars, dim, c, l) { for (let b = 0; b < 8; b++) { const v = vars.find((q) => q[1] === b), f = flash.find((q) => q.c === c && q.l === l && q.b === b), hot = f ? clamp(1.1 - (real - f.t) * 1.6) : 0; p.cell(`b${key}:${b}`, x + b * w, y, w - 2, h, v && w > 13 ? v[0] : '', { tint: v ? TINT[v[0]] : [30, 43, 57], size: Math.min(16, h * .8), dim: dim ? .8 : 0, warm: f?.w ? hot : 0, heat: f && !f.w ? hot : 0, thick: wide ? 3 : 2, r: wide ? 4 : 2 }); } }
      /* memory */
      if (!p.mini) {
        p.plate('mem', mx, my, mw, mh, { see: .7 }); const tall = wide ? Math.min(44, mh - 44) : Math.min(24, mh - 26), lw = (mw - (wide ? 24 : 12) - (lines - 1) * 10) / lines; p.word('memn', mx + (wide ? 12 : 7), my + (wide ? 22 : 15), 'Memory', { size: wide ? 15 : 13, weight: 700, color: PAPER });
        const t = set.vars.filter((q, i, a) => a.findIndex((r) => r[0] === q[0]) === i).map(([nm, b, l]) => `${nm} = ${count(view.memory[l][b])}`).join('   '); p.word('memv', mx + mw - (wide ? 14 : 8), my + (wide ? 23 : 15), t, { size: wide ? 17 : 13, weight: 700, color: PAPER, font: wide ? 'mono' : undefined, align: 'right' });
        for (let l = 0; l < lines; l++) boxes('m' + l, mx + (wide ? 12 : 6) + l * (lw + 10), my + mh - tall - (wide ? 13 : 6), lw / 8, tall, set.vars.filter((q) => q[2] === l), false, 'm', l);
      } else { p.plate('mem', mx + 30, my, mw - 60, mh, { see: .8 }); for (let b = 0; b < 8; b++) p.cell('mb' + b, mx + 38 + b * (mw - 76) / 8, my + 6, (mw - 76) / 8 - 2, mh - 14, '', { tint: b === 0 ? TINT.a : b === 1 ? TINT.b : [30, 43, 57], thick: 2, r: 2 }); }
      for (const f of flights) {
        const u = clamp((real - f.t) / f.long);
        if (f.kind === 'line') { const path = route(f.from, f.to), t = ease(u), [x, y] = path(t), w = p.mini ? 5 : wide ? 13 : 7, h = p.mini ? 9 : wide ? 19 : 12; p.comet(path, t, f.from === 'memory' ? BLUE : YELLOW, { r: wide ? 16 : 9, tail: .3 }); p.raw((g) => { g.fillStyle = '#0A1119'; g.beginPath(); g.roundRect(x - w * 4 - 4, y - h / 2 - 4, w * 8 + 8, h + 8, 5); g.fill(); g.strokeStyle = css(YELLOW, .9); g.lineWidth = 1.4; g.stroke(); const vars = set.vars.filter((q) => q[2] === f.line); for (let b = 0; b < 8; b++) { const v = vars.find((q) => q[1] === b); g.fillStyle = css(v ? blend(TINT[v[0]], [255, 255, 255], .25) : [52, 68, 84]); g.beginPath(); g.roundRect(x - w * 4 + b * w, y - h / 2, w - 1.5, h, 1.5); g.fill(); } }); }
        else { for (const to of [...sim.cores.keys()].filter((q) => q !== f.from).concat('memory')) p.comet(route(f.from, to), ease(u), BLUE, { r: wide ? 9 : 6, tail: .25, a: .9 }); if (p.mini) continue; const [x, y] = route(f.from, f.from)(1), s = wide ? 15 : 13, tw = p.text(f.word, s, 700) + 18, rise = ease(clamp(u * 4)); p.raw((g) => { g.globalAlpha = rise * clamp((1 - u) * 5); g.fillStyle = css(BLUE); const X = clamp(x - tw / 2, 3, WW - tw - 3), Y = wy - 12; g.beginPath(); g.roundRect(X, Y, tw, 24, 5); g.fill(); g.fillStyle = css(INK); g.font = `700 ${s}px Archivo, system-ui, sans-serif`; g.textAlign = 'center'; g.fillText(f.word, X + tw / 2, Y + 17); }); }
      }
      if (race && !p.mini && wide) { p.num('mv', WW - 16, wy + 42, sim.moves, { size: 34, align: 'right', color: sim.moves > 100 ? CORAL : PAPER }); p.word('mvw', WW - 16, wy + 60, 'line moves', { size: 14, align: 'right' }); p.num('wr', 16, wy + 42, race.n, { size: 34 }); p.word('wrw', 16, wy + 60, 'writes done', { size: 14 }); }
    }
    return scene;
  },
};
export default made;
