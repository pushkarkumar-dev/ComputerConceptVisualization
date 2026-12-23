/* Threads that add 1 to the same counter, one step at a time. Whoever calls step(i) decides who runs next: a story, the visitor, dice, or an enemy.
     lock   take the key, read, add, write, give the key back. Without the key a thread can only wait
     cas    read, add, swap ("if nobody has changed it, make it 8"). After a no it starts again
     faa    fetch and add: the processor reads, adds and writes in one step
     help   tell what you want, read, look at everybody's wishes, swap in a value with all of them done. After a no: read, and see whether
            somebody has done it for you (the idea is from Herlihy, 1991: announce, and help the others). Two winners in a row cannot both
            have missed the wish, so thread 1 needs at most: tell, twice read, look and swap for nothing, and one more read. 8 steps */
import { dice } from '../pen.js';
export const OPS = { lock: ['key', 'read', 'add', 'write', 'back'], cas: ['read', 'add', 'swap'], faa: ['fetch'], help: ['tell', 'read', 'look', 'swap'] };
export class Race {
  constructor({ how = 'cas', n = 3, value = 0, wants = Infinity } = {}) {
    Object.assign(this, { how, n, value, start: value, ver: 0, key: null, swaps: 0, lost: 0, added: 0, steps: 0, wish: Array(n).fill(0), served: Array(n).fill(0) });
    this.t = Array.from({ length: n }, (_, i) => ({ i, pc: 0, saw: null, next: null, plan: null, left: Array.isArray(wants) ? wants[i] : wants, fin: 0, lost: 0, row: 0, own: 0, most: 0, waits: false, given: 0 }));
  }
  op(i) { return OPS[this.how][this.t[i].pc]; }
  over(i) { return this.t[i].left <= 0; }
  /* can this thread do anything useful now? */
  able(i) { return !this.over(i) && !(this.how === 'lock' && this.op(i) === 'key' && this.key !== null); }
  fresh(i) { const t = this.t[i]; return !!t.saw && t.saw.ver === this.ver; }
  end(t, how) { t.fin++; t.left--; t.most = Math.max(t.most, t.own); t.own = 0; t.row = 0; t.pc = 0; t.saw = t.next = t.plan = null; if (how) t.given++; }
  step(i) {
    const t = this.t[i], op = this.op(i), e = { i, op, ok: true }; if (this.over(i)) return null; this.steps++;
    if (op === 'key') { if (this.key !== null) { t.waits = true; return { ...e, ok: false }; } t.own++; t.waits = false; this.key = i; t.pc++; return e; }
    t.own++;
    if (op === 'tell') { this.wish[i]++; t.pc++; }
    else if (op === 'read') { if (this.how === 'help' && this.served[i] >= this.wish[i]) { this.end(t, 'given'); return { ...e, given: true }; } t.saw = { value: this.value, ver: this.ver, served: [...this.served] }; t.next = null; t.pc++; }
    else if (op === 'add') { t.next = t.saw.value + 1; t.pc++; }
    else if (op === 'look') { t.plan = this.wish.map((w, j) => (w > t.saw.served[j] ? j : -1)).filter((j) => j >= 0); t.next = t.saw.value + t.plan.length; t.goal = [...this.wish]; t.pc++; }
    else if (op === 'write') { this.value = t.next; this.ver++; this.added++; t.pc++; }
    else if (op === 'back') { this.key = null; this.end(t); }
    else if (op === 'fetch') { e.saw = this.value; this.value++; this.ver++; this.added++; this.end(t); }
    else if (op === 'swap') {
      this.swaps++; e.want = t.saw.value; e.next = t.next; e.now = this.value; e.ok = t.saw.ver === this.ver;
      if (e.ok) { this.added += t.next - this.value; this.value = t.next; this.ver++; if (this.how === 'help') { e.help = t.plan.filter((j) => j !== i); this.served = t.goal; } this.end(t); }
      else { this.lost++; t.lost++; t.row++; t.pc = OPS[this.how].indexOf('read'); t.saw = t.next = t.plan = null; }
    }
    return e;
  }
}
/* who runs next */
export const byDice = (seed = 1, skip = () => false) => { const r = dice(seed); return (m) => { const l = m.t.map((t) => t.i).filter((i) => m.able(i) && !skip(i)); return l.length ? l[Math.floor(r() * l.length)] : null; }; };
/* the worst order for thread 1: whenever it is about to swap, somebody else gets through first. With a lock: it takes the key and never runs again */
export const enemy = () => (m) => {
  const far = (a, b) => (m.t[b].pc - m.t[a].pc) || (m.t[a].fin - m.t[b].fin) || a - b, rest = m.t.map((t) => t.i).filter((i) => i && !m.over(i)); if (!rest.length) return m.able(0) ? 0 : null;
  if (m.how === 'lock') { if (m.key === 0) { const l = rest.filter((i) => !m.t[i].waits); return l.length ? l[0] : null; } return m.key === null ? 0 : m.key; }
  if (m.how === 'faa') return m.steps % m.n; if (m.op(0) === 'tell' && !rest.some((i) => m.op(i) === 'swap' && m.fresh(i))) return rest.sort(far)[0];      // somebody has to look before thread 1 tells
  if (m.op(0) === 'swap' && m.fresh(0)) return rest.sort(far)[0]; return m.over(0) ? rest.sort(far)[0] : 0;
};
export function runs(m, who, steps) { for (let k = 0; k < steps; k++) { const i = who(m); if (i === null) break; m.step(i); } return m; }
/* a long run, for numbers: how many swaps fail, who got how much, the most steps for one addition */
export function stats({ how, n, who, steps = 24000, seed = 3 }) { const m = runs(new Race({ how, n }), who === 'enemy' ? enemy() : byDice(seed), steps); return { added: m.added, fail: m.swaps ? m.lost / m.swaps : 0, first: m.t[0].fin, most: Math.max(...m.t.map((t) => Math.max(t.most, t.own))), per: m.steps / Math.max(1, m.added), stuck: m.steps < steps }; }

const copy = (m) => { const c = Object.assign(Object.create(Race.prototype), m); c.wish = m.wish.slice(); c.served = m.served.slice(); c.t = m.t.map((t) => ({ ...t })); return c; };
/* only what decides the future: numbers are counted from the present value */
const name = (m) => { let s = `${m.key}|`; for (let j = 0; j < m.n; j++) s += m.wish[j] - m.served[j] + ','; for (const t of m.t) { const f = t.saw && t.saw.ver === m.ver; s += `|${t.pc}${t.left}${t.saw ? (f ? 1 : 0) : 2}`; if (f && t.pc === 3 && t.goal) for (let j = 0; j < m.n; j++) s += t.goal[j] - m.served[j]; } return s; };
/* against this enemy: the steps of its own that thread 1 needs for one addition, while two others add "each" times. The tests try all orders and find none worse */
export const need = (how, each) => runs(new Race({ how, n: 3, wants: [1, each, each] }), enemy(), 9999).t[0].most;
/* every order there is. How many steps of its own does thread 1 need at most for one addition, while each of the others adds "each" times? */
export function worst(how, others, each) {
  const memo = new Map(); let states = 0;
  const go = (m) => { if (m.over(0)) return 0; const k = name(m); if (memo.has(k)) return memo.get(k); memo.set(k, NaN); states++; let best = 0; for (const t of m.t) { if (!m.able(t.i)) continue; const c = copy(m); c.step(t.i); best = Math.max(best, go(c) + (t.i ? 0 : 1)); } memo.set(k, best); return best; };
  return { most: go(new Race({ how, n: others + 1, wants: [1, ...Array(others).fill(each)] })), states };
}
/* how many orders are there, does one of them get stuck, and is the counter right at the end of every one? each: additions of every thread, or a list.
   Many orders lead to the same situation, and what comes after it has to be worked out only once */
export function orders(how, n, each) {
  const total = Array.isArray(each) ? each.reduce((a, b) => a + b, 0) : n * each, memo = new Map(), go = (m) => { const k = name(m) + m.value; if (memo.has(k)) return memo.get(k); const out = { orders: 0, wrong: 0, stuck: 0 }, l = m.t.map((t) => t.i).filter((i) => m.able(i)); if (!l.length) { out.orders = 1; if (m.t.some((t) => t.left > 0)) out.stuck = 1; else if (m.value !== total) out.wrong = 1; } for (const i of l) { const c = copy(m); c.step(i); const r = go(c); out.orders += r.orders; out.wrong += r.wrong; out.stuck += r.stuck; } memo.set(k, out); return out; };
  return { ...go(new Race({ how, n, wants: each })), situations: memo.size };
}

/* A stack of three things, A on B on C. Thread 1 wants to take A: it has read "A is on top, B is next", and is paused. Then thread 2 works, and
   then thread 1 swaps: "if the top is still A, make it B". ver: what the swap compares besides the name
   none   nothing    all   a number that counts every change    three   the same number with 3 bits: after 7 comes 0 */
export class Stack {
  constructor({ ops = [], ver = 'none', rounds = 0 }) { this.next = { A: 'B', B: 'C', C: null }; this.top = 'A'; this.n = 0; this.ver = ver; this.hand = []; this.saw = { top: 'A', next: 'B', n: 0 }; this.swap = null; this.mine = null; this.todo = [...Array.from({ length: rounds }, () => ['take', 'put A']).flat(), ...ops.filter((o) => o !== 'wait')]; this.log = []; }
  get list() { const l = []; for (let x = this.top; x && l.length < 5; x = this.next[x]) l.push(x); return l; }
  tag(n) { return this.ver === 'none' ? 0 : this.ver === 'three' ? n % 8 : n; }
  act(o) {
    if (o === 'take') { const x = this.top; if (!x) return false; this.top = this.next[x]; this.hand.push(x); this.n++; return true; }
    const x = o.at(-1); if (!this.hand.includes(x)) return false; this.hand.splice(this.hand.indexOf(x), 1); this.next[x] = this.top; this.top = x; this.n++; return true;
  }
  step() { if (!this.todo.length) return false; const o = this.todo.shift(); this.log.push([o, this.act(o)]); return true; }
  /* thread 1 goes on. What should be there afterwards is the stack without its top */
  finish() {
    const want = this.list.slice(1), top = this.top, ok = top === this.saw.top && this.tag(this.n) === this.tag(this.saw.n); this.want = want; if (ok) { this.top = this.saw.next; this.mine = 'A'; } this.swap = { ok, top, same: top === this.saw.top };
    this.twice = ok ? this.list.filter((x) => this.hand.includes(x)) : []; this.gone = ok ? want.filter((x) => !this.list.includes(x)) : []; this.wrong = ok && this.list.join() !== want.join(); return this;
  }
}
export const paused = (v) => { const s = new Stack(v); while (s.step()); return s.finish(); };
