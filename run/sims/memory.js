/* What can two cores see of each other? A thread is a list of lines:
     { w: 'a', v: 1 }     writes 1 to a               { r: 'b' }     reads b               { f: 'full' | 'store' | 'load' }     a fence
   how: 'plain', 'ra' (release for a write, acquire for a read) or 'sc' (seq_cst). only: [line, value]: it is skipped unless that earlier line has read this value
   (a write always waits for that; a read could be guessed ahead on Arm, so there the earlier line has to be an acquire). A program is { start: { a: 0 }, threads: [[…], […]] }.
   A line that writes or reads reaches memory at one moment, and all cores see the same memory. The machines differ in one thing only: which line
   may overtake which line of its own core.
     sc    nobody overtakes: one line after the other
     x86   x86-TSO (Sewell and others, 2010): a read may overtake an earlier write, which still waits in the store buffer. mfence and locked writes (xchg) forbid it,
           sfence and lfence do nothing here
     arm   Armv8 (aarch64.cat of Arm, for programs without dependencies): everything may overtake, except across a fence that stands in between, after an acquire, before a
           release, or in the same place. ra is stlr and ldapr, sc is stlr and ldar
   A read takes the newest write of its own core to that place if it is still waiting, otherwise what is in memory. No picture in here, it runs in Node too. */

/* must line i wait until line j, which stands before it, has reached memory? */
export function waits(chip, lines, j, i) {
  const a = lines[j], b = lines[i], W = (l) => l.w !== undefined, R = (l) => l.r !== undefined, place = (l) => l.w ?? l.r, same = place(a) === place(b), fence = (f) => lines.slice(j + 1, i).some((l) => l.f === f), strong = (l) => l.how === 'ra' || l.how === 'sc';
  if (chip === 'sc' || b.only?.[0] === j) return true; if (chip === 'x86') return R(a) || W(b) || fence('full') || a.how === 'sc';
  return (same && (W(b) || R(a))) || fence('full') || (R(a) && fence('load')) || (W(a) && W(b) && fence('store')) || (R(a) && strong(a)) || (W(b) && strong(b)) || (W(a) && strong(a) && R(b) && b.how === 'sc');
}

/* one run, line by line. A line is started (it stands in the queue of its core) and later reaches memory */
export class Cores {
  constructor(chip, program) {
    if (chip === 'arm' && program.threads.some((lines) => lines.some((l) => l.only && l.r !== undefined && lines[l.only[0]].how === 'plain'))) throw new Error('a read after an if can be guessed ahead, this model does not do that');
    this.chip = chip; this.program = program; this.mem = { ...program.start }; this.t = program.threads.map((lines) => ({ lines, at: 0, done: lines.map((l) => !!l.f), got: {}, need: lines.map((l, i) => (l.f ? [] : lines.flatMap((q, j) => (j < i && !q.f && waits(chip, lines, j, i) ? [j] : [])))) })); this.order = [];
  }
  /* may this line reach memory now? */
  free(t, i) { const x = this.t[t]; return !x.done[i] && x.need[i].every((j) => x.done[j]); }
  /* is it still somewhere between the core and memory? */
  waiting(t) { const x = this.t[t]; return x.lines.flatMap((l, i) => (i < x.at && !x.done[i] ? [i] : [])); }
  /* the core comes to its next line. A fence lets it go on when nothing is waiting that the fence is there for */
  blocked(t) { const x = this.t[t], l = x.lines[x.at]; if (!l?.f) return false; const w = this.waiting(t).map((i) => x.lines[i]); return l.f === 'full' ? w.length > 0 : this.chip === 'arm' && l.f === 'load' ? w.some((q) => q.r !== undefined) : false; }
  start(t) { const x = this.t[t]; if (x.at >= x.lines.length || this.blocked(t)) return false; x.at++; return true; }
  /* the line reaches memory: a write changes it, a read gets its value */
  land(t, i) {
    const x = this.t[t], l = x.lines[i]; if (!this.free(t, i)) throw new Error(`line ${i + 1} of core ${t + 1} may not overtake on ${this.chip}`); x.at = Math.max(x.at, i + 1);
    if (l.only && x.got[l.only[0]] !== l.only[1]) x.got[i] = null; else if (l.w !== undefined) this.mem[l.w] = l.v; else { let own = -1; for (let j = 0; j < i; j++) if (x.lines[j].w === l.r && !x.done[j]) own = j; x.got[i] = own >= 0 ? x.lines[own].v : this.mem[l.r]; }
    x.done[i] = true; this.order.push([t, i]); return l.w !== undefined ? l.v : x.got[i];
  }
  get over() { return this.t.every((x) => x.done.every(Boolean)); }
  /* the lines that could reach memory next */
  next() { return this.t.flatMap((x, t) => x.lines.flatMap((_, i) => (this.free(t, i) ? [[t, i]] : []))); }
  get reads() { return this.t.flatMap((x) => x.lines.flatMap((l, i) => (l.r !== undefined ? [x.got[i]] : []))); }
  copy() { const c = Object.create(Cores.prototype); return Object.assign(c, this, { mem: { ...this.mem }, order: [...this.order], t: this.t.map((x) => ({ ...x, done: [...x.done], got: { ...x.got } })) }); }
}

/* every order in which the lines can reach memory, and what is read in it: [{ order: [[core, line], …], reads: […], mem }] */
export function orders(chip, program) { const out = []; const go = (c) => { if (c.over) { out.push({ order: c.order, reads: c.reads, mem: c.mem }); return; } for (const [t, i] of c.next()) { const d = c.copy(); d.land(t, i); go(d); } }; go(new Cores(chip, program)); return out; }
/* only the results, for longer programs: the same place is never visited twice. A Set of 'reads | memory' */
export function results(chip, program) {
  const out = new Set(), seen = new Set(), go = (c) => { const k = JSON.stringify([c.t.map((x) => [x.done, x.got]), c.mem]); if (seen.has(k)) return; seen.add(k); if (c.over) { out.add(show(c)); return; } for (const [t, i] of c.next()) { const d = c.copy(); d.land(t, i); go(d); } }; go(new Cores(chip, program)); return out;
}
export const show = (c) => `${c.reads.join(',')} | ${Object.keys(c.mem).sort().map((k) => `${k}=${c.mem[k]}`).join(' ')}`;

/* with a clock: a core starts one line in each beat, and a line takes a while to reach memory, `wait` beats on average (on x86 only writes do). Which orders come out of
   n tries, and how often? A Map: the lines in their order, 'core.line core.line …', and how many times */
export function tries(chip, program, wait, n, r) {
  const c = new Cores(chip, program), all = [], need = [], slow = [], hits = new Map(), out = new Map();
  c.t.forEach((x, t) => x.lines.forEach((l, i) => { if (l.f) return; need.push(x.need[i].map((j) => all.findIndex((e) => e[0] === t && e[1] === j))); slow.push(chip === 'arm' || (chip === 'x86' && l.w !== undefined)); all.push([t, i]); }));
  const m = all.length, at = new Float64Array(m), row = new Int32Array(m);
  for (let k = 0; k < n; k++) {
    let beat = 0; for (let e = 0; e < m; e++) { if (!e || all[e][0] !== all[e - 1][0]) beat = r() * 3; let v = beat++ + (slow[e] ? -Math.log(1 - r()) * wait : 0); for (const j of need[e]) v = Math.max(v, at[j] + 1e-6); at[e] = v; }
    let code = 0; for (let e = 0; e < m; e++) { let q = e; while (q && at[row[q - 1]] > at[e]) { row[q] = row[q - 1]; q--; } row[q] = e; } for (let e = 0; e < m; e++) code = code * m + row[e]; hits.set(code, (hits.get(code) || 0) + 1);      // the order as one number
  }
  for (const [code, q] of hits) { const l = []; for (let e = 0, v = code; e < m; e++, v = Math.floor(v / m)) l.unshift(all[v % m].join('.')); out.set(l.join(' '), q); } return out;
}
