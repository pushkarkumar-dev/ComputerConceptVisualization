/* A server for language models, step by step. One step gives every running answer one token, and every token leaves a key and a value
   in each layer: the KV cache. The sizes of models and cards are the ones of the portfolio (pushkar1005.github.io/home/fit.js).
     memory  'pages'       a request takes a page of 16 tokens when it needs one (PagedAttention, https://arxiv.org/abs/2309.06180)
             'reserve'     it gets room for the longest answer at once
     batch   'continuous'  the next request comes in as soon as there is room (Orca, OSDI 2022)      'fixed'  only when all are done
     budget  so many tokens go through the model in one step: first one for every answer that is being written, the rest is for reading.
             Nobody comes in while there is nothing left to read with. The step that ends the question also writes the first token
   When no page is free, the newest request is thrown out: its cache is gone, and later it reads everything again, the question and its
   own words. That is what vLLM does by default (https://docs.vllm.ai/en/latest/configuration/optimization.html, "Preemption"). */
export const MODELS = [{ name: 'Qwen3 8B', weights: 8190735360, layers: 36 }, { name: 'Qwen3 14B', weights: 14768307200, layers: 40 }, { name: 'Qwen3 32B', weights: 32762123264, layers: 64 }];
/* sold: the number on the box, which counts 1,073,741,824 bytes as one. bytes: what there really is */
export const CARDS = [{ name: 'RTX 5090', sold: 32, bytes: 34.19e9 }, { name: 'H100', sold: 80, bytes: 85.52e9 }, { name: 'DGX Spark', sold: 128, bytes: 128e9 }];
export const REST = 1.5e9, PAGE = 16, LONGEST = 4096;
/* bytes for one token: key and value, in every layer, 8 heads of 128 numbers, 2 bytes each */
export const perToken = (m) => 2 * m.layers * 8 * 128 * 2;
/* what the weights leave for the caches */
export function room(m, bits, card) { const weights = m.weights * bits / 8, free = card.bytes - REST - weights, tokens = Math.max(0, Math.floor(free / perToken(m))); return { weights, free, tokens, pages: Math.floor(tokens / PAGE) }; }
export const pagesFor = (tokens) => Math.ceil(tokens / PAGE);
/* how many answers of this length are in memory at the same time */
export const fit = (pages, tokens, { memory = 'pages', shared = 0 } = {}) => (memory === 'reserve' ? Math.floor(pages / pagesFor(LONGEST)) : Math.floor((pages - pagesFor(shared)) / (pagesFor(tokens) - pagesFor(shared))));
/* tokens that go through the model for a question and its answer: with the cache every token once, without it all of them again for every new one */
export const reads = (asked, answer, cache = true) => { let n = 0; for (let k = 0; k < answer; k++) n += cache && k ? 1 : asked + k; return n; };

export class Server {
  constructor({ pages = Infinity, memory = 'pages', batch = 'continuous', seats = Infinity, every = Infinity, keep = 0, shared = 0, budget = 2048, stay = false } = {}) {
    Object.assign(this, { pages, memory, batch, seats, every, keep, shared, budget, stay }); this.t = 0; this.ids = 0; this.line = []; this.running = []; this.done = []; this.thrown = 0; this.again = 0; this.wrote = 0; this.events = [];
    const n = Number.isFinite(pages) ? pages : 0; this.owner = new Int32Array(n); this.full = new Uint8Array(n); this.free = n; this.used = 0; this.low = 0; this.common = 0;      // owner: 0 nobody, -1 everybody, else the id of a request. full: there is something in the page
  }
  add(prompt, answer) { const r = { id: ++this.ids, prompt, answer, need: prompt, seen: 0, wrote: 0, pages: [], lit: 0, seat: -1, state: 'waiting', times: 0, first: 0, last: 0, gap: 0 }; this.line.push(r); return r; }
  /* tokens of a request that are in the cache now */
  size(r) { return r.seen + (r.seen >= r.need ? r.wrote - (r.need - r.prompt) : 0); }
  own(tokens) { return pagesFor(tokens) - pagesFor(this.shared); }
  take(id, k) { const l = []; for (let i = this.low; l.length < k; i++) if (!this.owner[i]) { this.owner[i] = id; l.push(i); this.low = i + 1; } this.free -= k; return l; }
  give(r) { for (const i of r.pages) { this.used -= this.full[i]; this.owner[i] = 0; this.full[i] = 0; if (i < this.low) this.low = i; } this.free += r.pages.length; r.pages = []; r.lit = 0; }
  fill(r) { const own = Math.min(this.own(this.size(r)), r.pages.length); for (; r.lit < own; r.lit++) { this.full[r.pages[r.lit]] = 1; this.used++; } }

  /* who may come in now? left: tokens this step can still read. A fixed batch comes in as a whole */
  admit(left) {
    const fixed = this.batch === 'fixed', mem = this.owner.length; if (fixed && this.running.length) return; for (const r of this.running) if (r.state === 'reading') left -= r.need - r.seen;
    for (let n = 0; this.line.length && this.running.length < this.seats && n < this.every && (left > 0 || fixed); n++) {
      const r = this.line[0]; if (mem) {
        if (this.shared && !this.common) { const k = pagesFor(this.shared); if (this.free < k) return; for (const i of this.take(-1, k)) this.full[i] = 1; this.common = k; this.used += k; }
        const k = this.memory === 'reserve' ? pagesFor(LONGEST) : this.own(r.need + 1); if (this.free < k + (this.running.length ? this.keep : 0)) return; r.pages = this.take(r.id, k);
      }
      if (Number.isFinite(this.seats)) { const taken = new Set(this.running.map((x) => x.seat)); r.seat = 0; while (taken.has(r.seat)) r.seat++; }
      this.line.shift(); r.seen = Math.min(this.shared, r.need); r.state = 'reading'; left -= r.need - r.seen; this.running.push(r); this.events.push({ kind: 'in', r });
    }
  }
  throwOut(r) { this.events.push({ kind: 'out', r, home: r.pages[0] }); this.again += r.seen; this.give(r); this.running.splice(this.running.lastIndexOf(r), 1); r.state = 'waiting'; r.need = r.prompt + r.wrote; r.seen = 0; r.seat = -1; r.times++; this.thrown++; this.line.unshift(r); }
  /* one more token, and a new page when the last one is full. The newest has to go when there is none */
  write(r) {
    if (this.owner.length && this.memory === 'pages') { const more = this.own(this.size(r) + 1) - r.pages.length; if (more > 0) { while (this.free < more && r.state !== 'waiting') this.throwOut(this.running.at(-1)); if (r.state === 'waiting') return; r.pages.push(...this.take(r.id, more)); } }
    r.wrote++; this.wrote++; if (r.last) r.gap = Math.max(r.gap, this.t - r.last); else r.first = this.t; r.last = this.t; if (this.owner.length) this.fill(r); if (r.wrote >= r.answer) { r.state = 'done'; r.to = this.t; this.events.push({ kind: 'done', r, home: r.pages[0] }); }
  }
  step() {
    this.t++; let left = this.budget; const before = this.thrown; for (const r of [...this.running]) if (r.state === 'writing') { this.write(r); left--; }
    if (this.thrown === before) this.admit(left);
    for (const r of [...this.running]) if (r.state === 'reading' && (left > 0 || r.seen >= r.need)) { const k = Math.min(left, r.need - r.seen); r.seen += k; left -= k; if (this.owner.length) this.fill(r); if (r.seen >= r.need) { r.state = 'writing'; this.write(r); } }
    if (!this.stay && this.running.some((r) => r.state === 'done')) this.running = this.running.filter((r) => { if (r.state !== 'done') return true; this.give(r); this.done.push(r); return false; });
  }
  get idle() { return !this.line.length && this.running.every((r) => r.state === 'done'); }
}

/* everybody at once: n requests with a question and an answer of these lengths. run it with .step() until .idle */
export function crowd({ n, prompt = 300, answer, pages, seats = Infinity }) { const s = new Server({ pages, seats }); for (let i = 0; i < n; i++) s.add(prompt, answer); return s; }
export function finish(s, most = 60000) { while (!s.idle && s.t < most) s.step(); return s; }

/* Four seats over time. One entry for each step, in it one for each seat: null, or [who, what]: 'w' writes a token, 'r' reads, 'x' stands still */
export const LENGTHS = [3, 10, 4, 5, 9, 4, 3, 4, 8, 4, 3, 5];
export function lanes(batch) {
  const s = new Server({ seats: 4, batch }), log = []; for (const n of LENGTHS) s.add(0, n);
  while (!s.idle && s.t < 500) { s.step(); const row = [null, null, null, null]; for (const r of [...s.running, ...s.done]) if (r.last === s.t) row[r.seat] = [r.id, 'w']; log.push(row); } return log;
}
/* three answers are being written when a long question comes in. Reading it takes as long as `slots` steps: in one go, or a piece in every step */
export function mixed(pieces, { before = 4, slots = 8, after = 4 } = {}) {
  const log = [], three = (k) => [[1, k], [2, k], [3, k]]; for (let k = 0; k < before; k++) log.push([...three('w'), null]); for (let k = 0; k < slots; k++) log.push([...three(pieces ? 'w' : 'x'), [4, 'r']]); for (let k = 0; k < after; k++) log.push([...three('w'), [4, 'w']]); return log;
}
export const share = (log) => log.flat().filter((x) => x && x[1] !== 'x').length / (4 * log.length);
/* the longest time one of the seats stands still */
export const still = (log) => Math.max(...[0, 1, 2, 3].map((s) => { let n = 0, most = 0; for (const row of log) { n = row[s]?.[1] === 'x' ? n + 1 : 0; most = Math.max(most, n); } return most; }));
