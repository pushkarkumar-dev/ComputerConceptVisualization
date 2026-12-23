/* MESI, the textbook protocol: every core has its own cache, and all of them hear every message on one shared wire.
   A line is Modified (mine, and changed), Exclusive (mine alone, as in memory), Shared (others may have it) or Invalid (not here).
   read(core, slot) and write(core, slot) do it at once and return what happened, one message after the other, for the picture to play. */
export const LINE = 64, BOX = 8;                                                                               // bytes in a line, bytes in one variable

export class Mesi {
  constructor(cores = 4, lines = 1) { this.cores = Array.from({ length: cores }, () => Array.from({ length: lines }, () => ({ s: 'I', v: Array(LINE / BOX).fill(0) }))); this.memory = Array.from({ length: lines }, () => Array(LINE / BOX).fill(0)); this.moves = this.messages = this.quiet = 0; }
  others(core, line) { return this.cores.map((c, i) => [i, c[line]]).filter(([i, l]) => i !== core && l.s !== 'I'); }
  /* the line travels to this core: from the core that changed it, or else from memory */
  fetch(core, line, own, log) {
    const me = this.cores[core][line], rest = this.others(core, line), dirty = rest.find(([, l]) => l.s === 'M'); this.messages++; log.push({ m: own ? 'readown' : 'read', from: core, line }); this.moves++;
    if (dirty) { me.v = [...dirty[1].v]; this.memory[line] = [...dirty[1].v]; this.messages++; log.push({ m: 'line', from: dirty[0], to: core, line, v: [...me.v] }); } else { me.v = [...this.memory[line]]; this.messages++; log.push({ m: 'line', from: 'memory', to: core, line, v: [...me.v] }); }
    for (const [i, l] of rest) { l.s = own ? 'I' : 'S'; log.push({ m: own ? 'gone' : 'share', core: i, line }); } me.s = own ? 'M' : rest.length ? 'S' : 'E';
  }
  read(core, slot, line = 0) { const me = this.cores[core][line], log = []; if (me.s === 'I') this.fetch(core, line, false, log); else this.quiet++; log.push({ m: 'done', core, line, slot, v: me.v[slot] }); return log; }
  write(core, slot, line = 0, value = null) {
    const me = this.cores[core][line], log = [];
    if (me.s === 'I') this.fetch(core, line, true, log); else if (me.s === 'S') { this.messages++; log.push({ m: 'drop', from: core, line }); for (const [i, l] of this.others(core, line)) { l.s = 'I'; log.push({ m: 'gone', core: i, line }); } } else this.quiet++;
    me.s = 'M'; me.v[slot] = value ?? me.v[slot] + 1; log.push({ m: 'done', core, line, slot, w: 1, v: me.v[slot] }); return log;
  }
  letters(line = 0) { return this.cores.map((c) => c[line].s).join(''); }
  /* what must always be true: one owner at most, and nobody next to an owner; everybody who has the line has the newest one */
  sound() { return this.memory.every((mem, l) => { const have = this.cores.map((c) => c[l]).filter((x) => x.s !== 'I'), own = have.filter((x) => x.s === 'M' || x.s === 'E'); return (own.length === 0 || (own.length === 1 && have.length === 1)) && have.every((x) => x.v.join() === have[0].v.join()) && (have.some((x) => x.s === 'M') || have.every((x) => x.v.join() === mem.join())); }); }
}

/* threads that take turns, each writing its own counter; gap: bytes from one counter to the next */
export function counters({ threads = 2, writes = 1000, gap = 8 }) {
  const where = (t) => [Math.floor(t * gap / LINE), (t * gap % LINE) / BOX], sim = new Mesi(threads, where(threads - 1)[0] + 1); for (let i = 0; i < writes; i++) for (let t = 0; t < threads; t++) { const [l, s] = where(t); sim.write(t, s, l); } return sim;
}
