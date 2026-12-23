/* A small LSM tree (log-structured merge tree) that really runs: writes, delete markers, reads, flushes, merges, Bloom filters.
   An entry is { k, v, n, id, dead }. n counts all writes, so the larger n is the newer one. v says how often this key was written.
   A run is a sorted list of entries on disk and never changes. It is read in files of o.file entries.
   Level 0 holds the runs as they came out of memory, newest first. With style 'level' every deeper level is one run, and level n + 1 is
   o.step times as large as level n. With 'tier' every level collects o.step runs and passes them on together. */
const at = (l, k) => { let a = 0, b = l.length; while (a < b) { const m = (a + b) >> 1; if (l[m].k < k) a = m + 1; else b = m; } return a; };

/* a Bloom filter: a few bits for each key. "no" is always true, "maybe" is sometimes wrong */
export class Filter {
  constructor(keys, bits) { this.m = Math.max(8, keys.length * bits); this.k = Math.max(1, Math.round(bits * Math.LN2)); this.on = new Uint8Array(this.m); for (const k of keys) for (const i of this.places(k)) this.on[i] = 1; }
  places(k) { let h = 2166136261, g = 40503; for (const c of String(k)) { h = Math.imul(h ^ c.charCodeAt(0), 16777619); g = Math.imul(g + c.charCodeAt(0), 2654435761 | 0) ^ (g >>> 13); } h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; g ^= g >>> 16; g = Math.imul(g, 3266489909); g ^= g >>> 15; const l = []; for (let i = 0; i < this.k; i++) l.push(((h >>> 0) + i * ((g | 1) >>> 0) + i * i * 7) % this.m); return l; }
  maybe(k) { return this.places(k).every((i) => this.on[i]); }
}

export class LSM {
  constructor(o = {}) {
    this.o = { mem: 4, file: 4, runs: 2, first: 8, step: 2, deep: 2, style: 'level', bits: 0, marks: 'last', ...o };
    this.mem = []; this.log = []; this.levels = [[]]; this.job = null; this.n = 0; this.ids = 0; this.times = new Map(); this.bill = { you: 0, log: 0, flush: 0, merge: [], opened: 0, reads: 0 };
  }
  /* ---------- writing ---------- */
  write(k, dead = false) {
    const v = dead ? this.times.get(k) || 0 : (this.times.get(k) || 0) + 1, e = { k, v, n: ++this.n, id: this.n, dead }, i = at(this.mem, k); if (!dead) this.times.set(k, v);
    this.bill.you++; this.bill.log++; this.log.push(e); if (this.mem[i]?.k === k) this.mem[i] = e; else this.mem.splice(i, 0, e); return e;
  }
  del(k) { return this.write(k, true); }
  get full() { return this.mem.length >= this.o.mem; }
  run(items) { return { id: ++this.ids, items, filters: null }; }
  /* memory goes to disk as one sorted run, and the log starts again */
  flush() { if (!this.mem.length) return null; const r = this.run(this.mem); this.levels[0].unshift(r); this.bill.flush += r.items.length; this.mem = []; this.log = []; return r; }

  /* ---------- merging ---------- */
  size(n) { return (this.levels[n] || []).reduce((a, r) => a + r.items.length, 0); }
  most(n) { return this.o.first * this.o.step ** (n - 1); }
  /* the level that has to go down now, or -1 */
  need() {
    const { runs, deep, step, style } = this.o; if (this.levels[0].length >= runs) return 0;
    for (let n = 1; n <= deep; n++) { const l = this.levels[n]; if (!l) continue; if (style === 'tier' ? l.length >= step : n < deep && this.size(n) > this.most(n)) return n; } return -1;
  }
  begin(n) {
    const to = Math.min(n + 1, this.o.deep), l = [...(this.levels[n] || [])]; if (to !== n && this.o.style === 'level') l.push(...(this.levels[to] || [])); if (!l.length) return null;
    this.job = { from: n, to, runs: l, heads: l.map(() => 0), out: [], reads: l.reduce((a, r) => a + r.items.length, 0), dropped: 0 }; return this.job;
  }
  /* two files of level 0 on their own, whatever lies between them: the new one takes the place of the newer one. Only neighbours are safe */
  pair(a, b) { const l = this.levels[0], [i, j] = a < b ? [a, b] : [b, a]; this.job = { from: 0, to: 0, pair: true, runs: [l[i], l[j]], heads: [0, 0], out: [], reads: l[i].items.length + l[j].items.length, dropped: 0 }; return this.job; }
  /* one key: the newest version goes on, older ones are dropped. null when nothing is left */
  next() {
    const j = this.job; if (!j) return null; let k; j.runs.forEach((r, i) => { const e = r.items[j.heads[i]]; if (e && (k === undefined || e.k < k)) k = e.k; }); if (k === undefined) return null; const all = [];
    j.runs.forEach((r, i) => { const e = r.items[j.heads[i]]; if (e && e.k === k) { all.push(e); j.heads[i]++; } }); all.sort((a, b) => b.n - a.n); let keep = all[0]; const gone = all.slice(1);
    if (keep.dead && (this.o.marks === 'first' || (this.o.marks === 'last' && !this.older(k)))) { gone.unshift(keep); keep = null; } if (keep) j.out.push(keep); j.dropped += gone.length; return { k, keep, gone };
  }
  /* may an older version of k lie in a run that is not part of this merge? Decided like RocksDB does: by the first and the last key of the files */
  older(k) { const j = this.job; for (let n = j.to; n < this.levels.length; n++) for (const r of this.levels[n]) { if (j.runs.includes(r)) continue; const f = this.fileOf(r, k); if (f >= 0) return true; } return false; }
  end() {
    const j = this.job, old = new Set(j.runs), slot = j.pair ? this.levels[0].indexOf(j.runs[0]) : 0; this.levels = this.levels.map((l) => l.filter((r) => !old.has(r))); while (this.levels.length <= j.to) this.levels.push([]);
    if (j.out.length) this.levels[j.to].splice(slot, 0, this.run(j.out)); this.bill.merge[j.to] = (this.bill.merge[j.to] || 0) + j.out.length; this.job = null; return j;
  }
  merge(n) { if (!this.begin(n)) return null; while (this.next()); return this.end(); }
  settle() { let n; while ((n = this.need()) >= 0) this.merge(n); }
  /* a write as a database does it: memory, and everything that follows from it, at once */
  put(k, dead = false) { this.write(k, dead); if (this.full) { this.flush(); this.settle(); } }

  /* ---------- reading ---------- */
  files(r) { return Math.ceil(r.items.length / this.o.file); }
  file(r, i) { return r.items.slice(i * this.o.file, (i + 1) * this.o.file); }
  /* which file of a run could hold k? -1: none, its first and last keys say so */
  fileOf(r, k) { const F = this.o.file, i = Math.floor(Math.max(0, at(r.items, k) - (r.items[at(r.items, k)]?.k === k ? 0 : 1)) / F), a = r.items[i * F], b = r.items[Math.min(r.items.length, (i + 1) * F) - 1]; return a && a.k <= k && k <= b.k ? i : -1; }
  filter(r, i) { r.filters ||= []; return (r.filters[i] ||= new Filter(this.file(r, i).map((e) => e.k), this.o.bits)); }
  /* the way of a read: from new to old, until the first hit. path: [{ at: 'mem' } or { run, file, level, open, hit }] */
  look(k) {
    const m = this.mem.find((e) => e.k === k), path = [{ at: 'mem', hit: m || null }]; let opened = 0, asked = 0; if (m) return { k, e: m, path, opened, asked };
    for (let n = 0; n < this.levels.length; n++) for (const run of this.levels[n]) {
      const file = this.fileOf(run, k); if (file < 0) continue; asked++; const open = !this.o.bits || this.filter(run, file).maybe(k), hit = open ? run.items[at(run.items, k)] : null, e = hit?.k === k ? hit : null; if (open) opened++; path.push({ at: 'file', run, file, level: n, open, hit: e }); if (e) return { k, e, path, opened, asked };
    }
    return { k, e: null, path, opened, asked };
  }
  get(k) { const l = this.look(k); this.bill.reads++; this.bill.opened += l.opened; return l.e && !l.e.dead ? l.e.v : null; }

  /* ---------- counting ---------- */
  get merged() { return this.bill.merge.reduce((a, b) => a + (b || 0), 0); }
  get wrote() { return this.bill.log + this.bill.flush + this.merged; }
  get onDisk() { return this.levels.reduce((a, l, n) => a + this.size(n), 0); }
  get fileCount() { return this.levels.reduce((a, l) => a + l.reduce((b, r) => b + this.files(r), 0), 0); }
  copies(k) { return this.mem.filter((e) => e.k === k).length + this.levels.reduce((a, l) => a + l.reduce((b, r) => b + r.items.filter((e) => e.k === k).length, 0), 0); }
}

/* a tree from a line of text: "D A F C | -C B" writes D, A, F and C, puts memory on disk, deletes C and writes B. ">0" merges level 0 down */
export function plant(text, o) { const t = new LSM(o); for (const w of text.trim().split(/\s+/)) { if (w === '|') t.flush(); else if (w[0] === '>') t.merge(+w.slice(1)); else if (w[0] === '-') t.del(w.slice(1)); else t.write(w); } return t; }
