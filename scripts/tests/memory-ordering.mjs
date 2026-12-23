/* The simulation against the literature: known litmus tests with their published verdicts, and random programs against three other descriptions of the same machines,
   written here from the papers: the abstract machine of x86-TSO (Sewell, Sarkar, Owens, Zappa Nardelli, Myreen: x86-TSO, CACM 2010, section 3.1), and the two sets of
   axioms that herd uses, x86tso.cat and aarch64.cat (Alglave, Deacon and others, herdtools7 7.56). */
import { orders, results, show } from '../../run/sims/memory.js';
import scene from '../../run/scenes/memory-ordering.js';
import { dice } from '../../run/pen.js';

const W = (w, v, how = 'plain') => ({ w, v, how }), R = (r, how = 'plain') => ({ r, how }), F = (f) => ({ f }), P = (...threads) => ({ start: { x: 0, y: 0 }, threads });

/* ---------- the abstract machine of x86-TSO: a queue of writes for each core, first in, first out ---------- */
function machine(program) {
  const out = new Set(), seen = new Set(), go = (s) => {
    const k = JSON.stringify(s); if (seen.has(k)) return; seen.add(k); let end = true; program.threads.forEach((lines, t) => {
      const l = lines[s.at[t]], q = s.q[t], next = (f) => { const c = structuredClone(s); f(c); go(c); }; if (q.length) { end = false; next((c) => { const [a, v] = c.q[t].shift(); c.mem[a] = v; }); } if (!l) return; end = false;
      if (l.r !== undefined) next((c) => { const own = q.filter(([a]) => a === l.r).at(-1); c.got[t].push(own ? own[1] : s.mem[l.r]); c.at[t]++; }); else if (l.w !== undefined && l.how === 'sc') { if (!q.length) next((c) => { c.mem[l.w] = l.v; c.at[t]++; }); } else if (l.w !== undefined) next((c) => { c.q[t].push([l.w, l.v]); c.at[t]++; }); else if (l.f !== 'full' || !q.length) next((c) => { c.at[t]++; });
    }); if (end) out.add(show({ reads: s.got.flat(), mem: s.mem }));
  }; go({ mem: { ...program.start }, at: program.threads.map(() => 0), q: program.threads.map(() => []), got: program.threads.map(() => []) }); return out;
}

/* ---------- the axioms: every way in which reads could get their values and writes could follow each other, and which of them the model allows ---------- */
const circle = (n, edges) => { const to = Array.from({ length: n }, () => []); edges.forEach(([a, b]) => to[a].push(b)); const mark = Array(n).fill(0), dfs = (v) => { mark[v] = 1; for (const u of to[v]) if (mark[u] === 1 || (!mark[u] && dfs(u))) return true; mark[v] = 2; return false; }; return mark.some((m, v) => !mark[v] && dfs(v)); };
const mix = (l) => (l.length < 2 ? [l] : l.flatMap((x, i) => mix([...l.slice(0, i), ...l.slice(i + 1)]).map((q) => [x, ...q])));
function axioms(chip, program) {
  const E = [], places = Object.keys(program.start), out = new Set(); places.forEach((a) => E.push({ t: -1, i: 0, a, v: program.start[a], w: 1 })); program.threads.forEach((lines, t) => lines.forEach((l, i) => { if (!l.f) E.push({ t, i, a: l.w ?? l.r, v: l.v, w: l.w !== undefined, how: l.how }); }));
  const n = E.length, id = E.map((_, i) => i), rd = id.filter((i) => !E[i].w), po = id.flatMap((i) => id.filter((j) => E[i].t >= 0 && E[i].t === E[j].t && E[i].i < E[j].i).map((j) => [i, j])), loc = po.filter(([i, j]) => E[i].a === E[j].a), between = (i, j, f) => program.threads[E[i].t].slice(E[i].i + 1, E[j].i).some((l) => l.f === f), L = (i) => E[i].w && (E[i].how === 'ra' || E[i].how === 'sc'), A = (i) => !E[i].w && E[i].how === 'sc', Q = (i) => !E[i].w && E[i].how === 'ra';
  const own = chip === 'sc' ? po : chip === 'x86' ? po.filter(([i, j]) => (E[i].w && E[j].w) || !E[i].w || between(i, j, 'full') || (E[i].w && E[i].how === 'sc'))
    : po.filter(([i, j]) => (E[i].a === E[j].a && E[j].w) || between(i, j, 'full') || (L(i) && A(j)) || (!E[i].w && between(i, j, 'load')) || A(i) || Q(i) || (E[i].w && E[j].w && between(i, j, 'store')) || L(j));
  const cos = places.reduce((l, a) => { const start = id.find((i) => E[i].t < 0 && E[i].a === a), all = mix(id.filter((i) => E[i].w && E[i].t >= 0 && E[i].a === a)); return l.flatMap((q) => all.map((m) => ({ ...q, [a]: [start, ...m] }))); }, [{}]);
  const from = rd.reduce((l, r) => l.flatMap((q) => id.filter((i) => E[i].w && E[i].a === E[r].a).map((w) => ({ ...q, [r]: w }))), [{}]), far = ([i, j]) => E[i].t !== E[j].t;
  for (const co of cos) { const after = places.flatMap((a) => co[a].flatMap((i, k) => co[a].slice(k + 1).map((j) => [i, j]))); for (const rf of from) {
    const reads = rd.map((r) => [rf[r], r]), fr = rd.flatMap((r) => { const l = co[E[r].a]; return l.slice(l.indexOf(rf[r]) + 1).map((w) => [r, w]); }); if (circle(n, [...loc, ...reads, ...fr, ...after])) continue;
    const global = chip === 'sc' ? [...own, ...reads, ...fr, ...after] : chip === 'x86' ? [...own, ...reads.filter(far), ...fr, ...after] : [...own, ...reads.filter(far), ...fr.filter(far), ...after.filter(far)]; if (circle(n, global)) continue;
    const got = program.threads.flatMap((lines, t) => lines.flatMap((l, i) => (l.r !== undefined ? [E[rf[id.find((e) => E[e].t === t && E[e].i === i)]].v] : []))); out.add(show({ reads: got, mem: Object.fromEntries(places.map((a) => [a, E[co[a].at(-1)].v])) }));
  } } return out;
}

/* ---------- random programs ---------- */
function random(r) {
  const any = (l) => l[Math.floor(r() * l.length)], n = r() < .25 ? 3 : 2; let v = 0; const lines = (k) => Array.from({ length: k }, () => (r() < .5 ? W(any(['x', 'y']), ++v, any(['plain', 'plain', 'plain', 'plain', 'ra', 'sc'])) : R(any(['x', 'y']), any(['plain', 'plain', 'plain', 'plain', 'ra', 'sc'])))).flatMap((l) => (r() < .15 ? [F(any(['full', 'store', 'load'])), l] : [l])); return P(...Array.from({ length: n }, () => lines(n === 3 ? 1 + Math.floor(r() * 2) : 2 + Math.floor(r() * 2))));
}
const alike = (a, b) => a.size === b.size && [...a].every((x) => b.has(x));
function compare(chip, other, runs) { const r = dice(chip.length * 7 + runs); let wrong = 0, more = 0; for (let k = 0; k < runs; k++) { const p = random(r), a = results(chip, p); if (!alike(a, other(p))) wrong++; if (a.size > results('sc', p).size) more++; } return [wrong, more > 2]; }

/* ---------- known tests: [name, program, the result in question as a test of (reads, memory)] ---------- */
const X = (h) => W('x', 1, h), Y = (h) => W('y', 1, h), is = (...want) => (reads) => reads.join() === want.join(), full = F('full'), T = {
  SB: [P([X(), R('y')], [Y(), R('x')]), is(0, 0)], 'SB+fences': [P([X(), full, R('y')], [Y(), full, R('x')]), is(0, 0)], 'SB+one fence': [P([X(), full, R('y')], [Y(), R('x')]), is(0, 0)], 'SB+store fences': [P([X(), F('store'), R('y')], [Y(), F('store'), R('x')]), is(0, 0)],
  'SB+locked': [P([X('sc'), R('y')], [Y('sc'), R('x')]), is(0, 0)], 'SB+one locked': [P([X('sc'), R('y')], [Y(), R('x')]), is(0, 0)], 'SB+stlr+ldar': [P([X('sc'), R('y', 'sc')], [Y('sc'), R('x', 'sc')]), is(0, 0)], 'SB+stlr+ldapr': [P([X('ra'), R('y', 'ra')], [Y('ra'), R('x', 'ra')]), is(0, 0)],
  'SB+forwarding': [P([X(), R('x'), R('y')], [Y(), R('y'), R('x')]), is(1, 0, 1, 0)], amd3: [P([X(), W('x', 2), R('y')], [Y(), W('y', 2), R('x')]), is(0, 0)],
  MP: [P([X(), Y()], [R('y'), R('x')]), is(1, 0)], 'MP+fences': [P([X(), full, Y()], [R('y'), full, R('x')]), is(1, 0)], 'MP+fence+po': [P([X(), full, Y()], [R('y'), R('x')]), is(1, 0)], 'MP+store fence+load fence': [P([X(), F('store'), Y()], [R('y'), F('load'), R('x')]), is(1, 0)], 'MP+stlr+ldar': [P([X(), Y('sc')], [R('y', 'sc'), R('x')]), is(1, 0)], 'MP+stlr+ldapr': [P([X(), Y('ra')], [R('y', 'ra'), R('x')]), is(1, 0)], 'MP+stlr+po': [P([X(), Y('ra')], [R('y'), R('x')]), is(1, 0)], 'MP+po+ldar': [P([X(), Y()], [R('y', 'sc'), R('x')]), is(1, 0)],
  LB: [P([R('x'), Y()], [R('y'), X()]), is(1, 1)], 'LB+fences': [P([R('x'), full, Y()], [R('y'), full, X()]), is(1, 1)], 'LB+store fences': [P([R('x'), F('store'), Y()], [R('y'), F('store'), X()]), is(1, 1)], 'LB+stlrs': [P([R('x'), Y('ra')], [R('y'), X('ra')]), is(1, 1)],
  WRC: [P([X()], [R('x'), Y()], [R('y'), R('x')]), is(1, 1, 0)], 'WRC+fences': [P([X()], [R('x'), full, Y()], [R('y'), full, R('x')]), is(1, 1, 0)], IRIW: [P([X()], [Y()], [R('x'), R('y')], [R('y'), R('x')]), is(1, 0, 1, 0)], 'IRIW+fences': [P([X()], [Y()], [R('x'), full, R('y')], [R('y'), full, R('x')]), is(1, 0, 1, 0)],
  S: [P([W('x', 2), Y()], [R('y'), X()]), (r, m) => r[0] === 1 && m.x === 2], R: [P([X(), Y()], [W('y', 2), R('x')]), (r, m) => r[0] === 0 && m.y === 2], '2+2W': [P([X(), W('y', 2)], [Y(), W('x', 2)]), (r, m) => m.x === 1 && m.y === 1], '2+2W+fences': [P([X(), full, W('y', 2)], [Y(), full, W('x', 2)]), (r, m) => m.x === 1 && m.y === 1],
  CoRR: [P([X()], [R('x'), R('x')]), is(1, 0)], n4b: [P([R('x'), X()], [R('x'), W('x', 2)]), is(2, 1)], n5: [P([X(), R('x')], [W('x', 2), R('x')]), is(2, 1)], n6: [P([X(), R('x'), R('y')], [W('y', 2), W('x', 2)]), (r, m) => r[0] === 1 && r[1] === 0 && m.x === 1],
};
const seen = (chip, name) => orders(chip, T[name][0]).some((o) => T[name][1](o.reads, o.mem)), those = (chip) => Object.keys(T).filter((n) => seen(chip, n));

const settings = ['x86', 'arm'].flatMap((chip) => ['write', 'read'].flatMap((inside) => ['store', 'ra'].map((guard) => ({ chip, inside, guard }))));
function wrongLock({ chip, inside, guard }) {
  const A = [inside === 'read' ? R('x') : W('x', 200), ...(guard === 'store' ? [F('store')] : []), W('y', 0, guard === 'store' ? 'plain' : 'ra')], B = [R('y', 'ra'), inside === 'read' ? W('x', 500) : R('x')];
  return [...axioms(chip, { start: { x: 100, y: 1 }, threads: [A, B] })].some((o) => (inside === 'read' ? /^500,0 /.test(o) : /^0,100 /.test(o)));
}

export default () => {
  const s = scene.create({ ring() {} }), bad = (x) => `${x.filter((o) => o.reads[0] === 0 && o.reads[1] === 0).length} of ${x.length}`, old = (x) => `${x.filter((o) => o.reads[0] === 1 && o.reads[1] === 0).length} of ${x.length}`;
  return [
    /* 4! = 24 orders of four lines. Both read 0: each read before the write of the other core, two pairs that have nothing to do with each other, a quarter of 24 */
    ['SB on x86, both read 0', bad(orders('x86', T.SB[0])), '6 of 24'], ['SB one after the other', bad(orders('sc', T.SB[0])), '0 of 6'], ['SB with one fence', bad(orders('x86', T['SB+one fence'][0])), '1 of 12'], ['SB with two fences', bad(orders('x86', T['SB+fences'][0])), '0 of 6'], ['SB with store fences', bad(orders('x86', T['SB+store fences'][0])), '6 of 24'],
    ['MP on x86, flag without data', old(orders('x86', T.MP[0])), '0 of 6'], ['MP on Arm', old(orders('arm', T.MP[0])), '6 of 24'], ['MP on Arm, only the writer', old(orders('arm', T['MP+stlr+po'][0])), '1 of 12'], ['MP on Arm, only the reader', old(orders('arm', T['MP+po+ldar'][0])), '1 of 12'], ['MP on Arm, release and acquire', old(orders('arm', T['MP+stlr+ldapr'][0])), '0 of 6'],
    ['one after the other: none of them', those('sc'), []],
    /* x86-TSO, section 2 and 3.2: allowed are SB (8-3), forwarding (8-5), amd3, one locked write, n6. sfence does nothing. R is SB with two writes */
    ['what x86 allows', those('x86'), ['SB', 'SB+one fence', 'SB+store fences', 'SB+one locked', 'SB+stlr+ldapr', 'SB+forwarding', 'amd3', 'R', 'n6']],
    /* Maranget, Sarkar, Sewell, tables in 3.4, 4.7, 6.3 and 7.1 (allowed: MP, MP+dmb+po, SB, LB, IRIW, R, S, 2+2W; forbidden: all with two dmb). aarch64.cat for stlr, ldar, ldapr. n6 needs only its own write early */
    ['what Arm allows', those('arm'), ['SB', 'SB+one fence', 'SB+store fences', 'SB+locked', 'SB+one locked', 'SB+stlr+ldapr', 'SB+forwarding', 'amd3', 'MP', 'MP+fence+po', 'MP+stlr+po', 'MP+po+ldar', 'LB', 'LB+store fences', 'WRC', 'IRIW', 'S', 'R', '2+2W', 'n6']],
    ['random programs, x86 against the abstract machine', compare('x86', machine, 200), [0, true]], ['random programs, x86 against its axioms', compare('x86', (p) => axioms('x86', p), 160), [0, true]], ['random programs, Arm against aarch64.cat', compare('arm', (p) => axioms('arm', p), 220), [0, true]], ['random programs, one after the other against its axioms', compare('sc', (p) => axioms('sc', p), 80), [0, false]],
    ['the known tests against the axioms', Object.keys(T).filter((n) => ['sc', 'x86', 'arm'].some((c) => !alike(results(c, T[n][0]), axioms(c, T[n][0])))), []],
    /* the mission. A reads, then a store fence, then lock = 0; B reads the lock and then writes. Only one order goes wrong: lock = 0, B reads it, B writes, A reads. B keeps its two lines in order: 4! / 2 = 12 */
    ['mission: which settings break it', settings.filter((q) => s.mission.check(q).ok === 'broken').map((q) => Object.values(q).join(' ')), ['arm read store']], ['mission: how many orders', s.mission.check({ chip: 'arm', inside: 'read', guard: 'store' }).said.slice(0, 15), 'In 1 of 12 orde'],
    /* the same eight settings through the axioms: B has read lock = 0, and then A reads 500 or B reads 100 */
    ['mission against the axioms', settings.filter((q) => (s.mission.check(q).ok === 'broken') !== wrongLock(q)), []], ['a read after an if needs an acquire in this model', (() => { try { orders('arm', { start: { x: 0, y: 0 }, threads: [[R('x'), { ...R('y'), only: [0, 1] }]] }); return 'runs'; } catch { return 'refused'; } })(), 'refused'],
    /* what the page shows of the chip: nothing that the model forbids has ever been seen */
    ['every step of the story can be played', s.chapters.flatMap((c, ci) => c.steps.map((_, i) => { s.follow(ci, i, true); return s.rest; })).every(Boolean), true],
  ];
};
