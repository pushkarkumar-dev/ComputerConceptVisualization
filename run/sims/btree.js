/* A B+ tree in pages. All keys live in the leaves, the pages above only show the way, and the leaves are linked from left to right.
   A leaf has room for `room` keys, a page above for `room` signs, which makes room + 1 children. Every change can be made in small steps, so that a
   picture can show them: add() then split() until it gives nothing back, remove() then mend(). put() and drop() do all of it at once.
   A full page splits in the middle. With end: .9 a last page that gets a new largest key keeps 90% and the rest moves on, as PostgreSQL does it. */
export class BTree {
  constructor(room = 4, { end = 0 } = {}) { this.room = room; this.end = end; this.ids = 0; this.root = this.page(true); this.size = 0; this.at = null; }
  page(leaf) { return { id: ++this.ids, leaf, keys: [], kids: leaf ? null : [], next: null, prev: null }; }
  /* the pages that are read on the way down: the last one is the leaf */
  way(key) { const l = [this.root]; while (!l.at(-1).leaf) { const p = l.at(-1); let i = 0; while (i < p.keys.length && key >= p.keys[i]) i++; l.push(p.kids[i]); } return l; }
  has(key) { return this.way(key).at(-1).keys.includes(key); }
  /* every key from a to b: down once, then from leaf to leaf */
  range(a, b) { const way = this.way(a), leaves = [], keys = []; for (let p = way.at(-1); p; p = p.next) { leaves.push(p); for (const k of p.keys) if (k >= a && k <= b) keys.push(k); if (p.keys.length && p.keys.at(-1) >= b) break; } return { way, leaves, keys }; }

  /* a key goes into its leaf, which may be too full after that */
  add(key) { const path = this.way(key), leaf = path.at(-1); let i = 0; while (i < leaf.keys.length && leaf.keys[i] < key) i++; const known = leaf.keys[i] === key; if (!known) { leaf.keys.splice(i, 0, key); this.size++; } this.at = { path, last: !leaf.next && i === leaf.keys.length - 1 }; return { path, known }; }
  /* the page that is too full right now, or nothing */
  get over() { return this.at?.path.findLast((p) => p.keys.length > this.room) || null; }
  /* one split: the right half moves to a new page, and its first key goes up as a sign */
  split() {
    const p = this.over; if (!p) return null; const { path, last } = this.at, d = path.indexOf(p), q = this.page(p.leaf), at = this.end && last && p.leaf ? Math.min(p.keys.length - 1, Math.ceil(this.room * this.end)) : Math.floor(p.keys.length / 2); let up, root = null;
    if (p.leaf) { q.keys = p.keys.splice(at); up = q.keys[0]; q.next = p.next; q.prev = p; if (q.next) q.next.prev = q; p.next = q; } else { up = p.keys[at]; q.keys = p.keys.splice(at + 1); p.keys.pop(); q.kids = p.kids.splice(at + 1); }
    let into = path[d - 1]; if (!into) { into = root = this.page(false); into.kids = [p]; this.root = into; path.unshift(into); } const j = into.kids.indexOf(p); into.keys.splice(j, 0, up); into.kids.splice(j + 1, 0, q); return { from: p, to: q, up, into, root };
  }
  /* gives back the way down, the splits, the new root if there is one, and how many pages were written */
  put(key) { const { path, known } = this.add(key), way = [...path], splits = []; for (let s; (s = this.split());) splits.push(s); return { key, known, path: way, splits, root: splits.at(-1)?.root || null, writes: known ? 0 : new Set(splits.flatMap((s) => [s.from, s.to, s.into])).size || 1 }; }

  /* half full: a leaf that splits leaves at least this many keys on each side, a page above gives one of its signs away */
  least(p) { return p.leaf ? Math.floor((this.room + 1) / 2) : Math.floor(this.room / 2); }
  remove(key) { const path = this.way(key), leaf = path.at(-1), i = leaf.keys.indexOf(key); if (i >= 0) { leaf.keys.splice(i, 1); this.size--; } this.at = { path }; return { path, known: i >= 0 }; }
  /* a page of the last way that has fallen under half full */
  get under() { return this.at?.path.findLast((p) => p !== this.root && p.keys.length < this.least(p)) || null; }
  /* one repair: the page borrows from a neighbour or, when none of them has a key to give, joins one. A root with one child is not needed any more */
  mend() {
    if (!this.root.leaf && this.root.kids.length === 1) { const gone = this.root; this.root = gone.kids[0]; this.at.path = this.at.path.filter((p) => p !== gone); return { what: 'root', gone }; }
    const p = this.under; if (!p) return null; const { path } = this.at, up = path[path.indexOf(p) - 1], j = up.kids.indexOf(p), l = up.kids[j - 1], r = up.kids[j + 1];
    if (l && l.keys.length > this.least(l)) { if (p.leaf) { p.keys.unshift(l.keys.pop()); up.keys[j - 1] = p.keys[0]; } else { p.keys.unshift(up.keys[j - 1]); up.keys[j - 1] = l.keys.pop(); p.kids.unshift(l.kids.pop()); } return { what: 'borrow', from: l, to: p, up }; }
    if (r && r.keys.length > this.least(r)) { if (p.leaf) { p.keys.push(r.keys.shift()); up.keys[j] = r.keys[0]; } else { p.keys.push(up.keys[j]); up.keys[j] = r.keys.shift(); p.kids.push(r.kids.shift()); } return { what: 'borrow', from: r, to: p, up }; }
    const [a, b, k] = l ? [l, p, j - 1] : [p, r, j]; if (a.leaf) { a.keys.push(...b.keys); a.next = b.next; if (b.next) b.next.prev = a; } else { a.keys.push(up.keys[k], ...b.keys); a.kids.push(...b.kids); } up.keys.splice(k, 1); up.kids.splice(k + 1, 1); this.at.path = path.map((q) => (q === b ? a : q)); return { what: 'join', gone: b, into: a, up };
  }
  drop(key) { const { path, known } = this.remove(key), fixes = []; if (known) for (let f; (f = this.mend());) fixes.push(f); return { key, known, path, fixes }; }

  /* the pages from top to bottom, each level from left to right */
  get levels() { const l = [[this.root]]; while (!l.at(-1)[0].leaf) l.push(l.at(-1).flatMap((p) => p.kids)); return l; }
  get leaves() { return this.levels.at(-1); }
  get keys() { return this.leaves.flatMap((p) => p.keys); }
  /* how full the leaves are, 0..1 */
  get full() { return this.size / (this.leaves.length * this.room); }
  /* everything that must hold for a B+ tree. Gives back what is wrong, or '' */
  check() {
    const L = this.levels, leaves = L.at(-1), keys = this.keys; for (let i = 1; i < keys.length; i++) if (!(keys[i - 1] < keys[i])) return `not in order at ${keys[i]}`; if (keys.length !== this.size) return `${keys.length} keys, but it says ${this.size}`;
    for (const l of L) if (l.some((p) => p.leaf !== (l === leaves))) return 'leaves on more than one level'; for (let i = 0; i < leaves.length; i++) if (leaves[i].next !== (leaves[i + 1] || null) || leaves[i].prev !== (leaves[i - 1] || null)) return 'the links between the leaves are broken';
    const walk = (p, lo, hi) => { for (const k of p.keys) if (k < lo || k >= hi) return `${k} is on the wrong page`; if (p.keys.length > this.room) return 'a page is too full'; if (!this.end && p !== this.root && p.keys.length < this.least(p)) return 'a page is less than half full'; if (p.leaf) return ''; if (p.kids.length !== p.keys.length + 1) return 'a page has the wrong number of children'; for (let i = 0; i < p.kids.length; i++) { const e = walk(p.kids[i], i ? p.keys[i - 1] : lo, i < p.keys.length ? p.keys[i] : hi); if (e) return e; } return ''; };
    return walk(this.root, -Infinity, Infinity);
  }
}
export const grown = (room, keys, o) => { const t = new BTree(room, o); for (const k of keys) t.put(k); return t; };

/* the pages that fit into memory: the one that was not used for the longest time has to go. need() says whether a page had to come from the disk */
export class Memory {
  constructor(size) { this.size = size; this.ids = []; this.reads = 0; }
  need(id) { const i = this.ids.indexOf(id), miss = i < 0; if (miss) { this.reads++; this.make(id); } else { this.ids.splice(i, 1); this.ids.unshift(id); } return miss; }
  /* a page that was made just now is in memory without a read */
  make(id) { if (this.ids.includes(id)) return; if (this.ids.length >= this.size) this.ids.pop(); this.ids.unshift(id); }
  has(id) { return this.ids.includes(id); }
}
/* one insert that counts its reads. read: the pages that had to come from the disk */
export function insert(tree, mem, key) { if (!tree.size) mem.make(tree.root.id); const read = tree.way(key).filter((p) => mem.need(p.id)), log = tree.put(key); for (const s of log.splits) { mem.make(s.to.id); if (s.root) mem.make(s.root.id); } return { ...log, read }; }

/* how many pages a tree of n keys has on each level when all of them are full, from the root to the leaves */
export function levels(n, each) { const l = [Math.ceil(n / each)]; while (l[0] > 1) l.unshift(Math.ceil(l[0] / each)); return l; }
/* the same shuffle every time */
export function shuffle(list, rand) { const l = [...list]; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; }
export const upto = (n) => Array.from({ length: n }, (_, i) => i + 1);
