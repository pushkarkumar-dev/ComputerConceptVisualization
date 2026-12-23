/* Many tasks on few threads, in milliseconds, exact to the event. A task is a list of [kind, ms]: work, net (wait for the network), sync (wait for
   it inside synchronized), file (a call that keeps the thread inside the kernel), native (native code that waits).
     pool     one line for all; a task keeps its thread until it is done, waiting included
     go       a waiting task is parked. After 10 ms of work it has to go to the shared line (slice 0: Go before 1.14). A thread that is
              stuck in the kernel loses its lane to another thread. A free lane steals half a line
     java21   parked too, but not inside synchronized and not in native code. No limit for work. Steals one task at a time
     java24   parked inside synchronized as well */
import { dice } from '../pen.js';
export const SLICE = 10, STACK = { thread: 8 * 1024, goroutine: 2 };                      // ms, and kB: runtime/proc.go, runtime/stack.go, pthread_create(3)
const lands = (how, kind) => (how === 'pool' ? 'hold' : kind === 'net' ? 'park' : kind === 'sync' ? (how === 'java21' ? 'hold' : 'park') : kind === 'native' && how !== 'go' ? 'hold' : 'stuck');
const EPS = 1e-7;
export class Green {
  constructor({ how = 'go', threads = 4, plans = [], seed = 1, slice = how === 'go' ? SLICE : 0, steal = true, again = false, wait = false, all = null } = {}) {
    Object.assign(this, { how, slice, steal, again, wait, t: 0, done: 0, signals: 0, steals: [], line: [], parked: [], stuck: [], spare: [], os: threads, ids: 0, tasks: [], next: dice(seed) });
    this.lanes = Array.from({ length: threads }, (_, i) => ({ i, q: [], cur: null, os: i, log: [], work: 0, held: 0, lazy: false })); plans.forEach((p, k) => this.add(p, all ?? k % threads));
  }
  add(plan, lane = 0) { const t = { id: this.ids++, plan, pc: 0, left: plan[0][1], state: 'line', ran: 0, lane, came: -99 }; this.tasks.push(t); (this.how === 'pool' ? this.line : this.lanes[lane].q).push(t); return t; }
  /* a free lane: its own line, then the shared one, then somebody else's */
  take(l) {
    if (this.how !== 'pool' && l.q.length) return l.q.shift(); if (this.line.length) return this.line.shift(); if (this.how === 'pool' || !this.steal || l.lazy) return null;
    const n = this.lanes.length, from = Math.floor(this.next() * n); for (let k = 0; k < n; k++) { const v = this.lanes[(from + k) % n], m = v.q.length; if (v === l || !m) continue; const got = v.q.splice(0, this.how === 'go' ? m - (m >> 1) : 1); this.steals.push({ from: v.i, to: l.i, many: got.length, of: m, t: this.t }); for (const x of got) x.lane = l.i; const t = got.shift(); l.q.push(...got); return t; }
    return null;
  }
  fill() { if (this.wait) return; for (let more = true, k = 0; more && k < 999; k++) { more = false; for (const l of this.lanes) { if (l.cur) continue; const t = this.take(l); if (!t) continue; l.cur = t; t.lane = l.i; t.ran = 0; this.begin(l, t); more = true; } } }
  begin(l, t) {
    const [kind, ms] = t.plan[t.pc]; t.kind = kind; if (kind === 'work') { t.state = 'run'; return; } t.total = ms; t.state = lands(this.how, kind); t.since = this.t; if (t.state === 'hold') return; l.cur = null;
    if (t.state === 'park') this.parked.push(t); else { t.os = l.os; this.stuck.push(t); l.os = this.spare.length ? this.spare.shift() : this.os++; }
  }
  over(t) { t.state = 'done'; t.end = this.last = this.t; this.done++; if (this.again) { this.tasks.splice(this.tasks.indexOf(t), 1); this.back(this.add2(t.plan)); } }
  add2(plan) { const t = { id: this.ids++, plan: this.plan ?? plan, pc: 0, left: (this.plan ?? plan)[0][1], state: 'line', ran: 0, lane: 0, came: -99 }; this.tasks.push(t); return t; }
  back(t) { t.state = 'line'; if (this.how === 'pool') { this.line.push(t); return; } const l = this.lanes.find((l) => !l.cur && !l.q.length) ?? this.lanes.reduce((a, b) => (b.q.length < a.q.length ? b : a)); t.lane = l.i; l.q.push(t); }
  forth(t) { t.pc++; if (t.pc >= t.plan.length) return false; t.left = t.plan[t.pc][1]; return true; }
  waiting(l) { return l.q.length || this.line.length; }
  due() { let d = Infinity; for (const l of this.lanes) if (l.cur) { d = Math.min(d, l.cur.left); if (this.slice && l.cur.state === 'run' && this.waiting(l)) d = Math.min(d, Math.max(0, this.slice - l.cur.ran)); } for (const t of this.parked) d = Math.min(d, t.left); for (const t of this.stuck) d = Math.min(d, t.left); return Math.max(0, d); }
  pass(d) {
    if (d > 0) for (const l of this.lanes) { const c = l.cur, k = !c ? 'idle' : c.state === 'run' ? 'work' : 'hold', id = c ? c.id : -1, z = l.log.at(-1); if (z && z.k === k && z.id === id) z.b = this.t + d; else { l.log.push({ a: this.t, b: this.t + d, k, id }); if (l.log.length > 90) l.log.splice(0, 30); } if (k === 'work') { l.work += d; c.ran += d; } else if (k === 'hold') l.held += d; if (c) c.left -= d; }
    this.t += d; for (const t of this.parked) t.left -= d; for (const t of this.stuck) t.left -= d;
  }
  settle() {
    for (const l of this.lanes) { const t = l.cur; if (!t) continue; if (t.left <= EPS) { if (this.forth(t)) this.begin(l, t); else { l.cur = null; this.over(t); } } else if (this.slice && t.state === 'run' && t.ran >= this.slice - EPS && this.waiting(l)) { l.cur = null; t.state = 'line'; t.ran = 0; t.hit = this.t; this.line.push(t); this.signals++; } }
    for (const name of ['parked', 'stuck']) { const fin = this[name].filter((t) => t.left <= EPS); if (!fin.length) continue; this[name] = this[name].filter((t) => t.left > EPS); for (const t of fin) { if (name === 'stuck') this.spare.push(t.os); if (this.forth(t)) { t.came = this.t; this.back(t); } else this.over(t); } }
  }
  step(ms) { if (this.wait) return; let left = ms; for (let k = 0; k < 4e5 && left > EPS; k++) { this.fill(); const d = Math.min(left, this.due()); this.pass(d); left -= d; this.settle(); } this.fill(); }
  /* until everything is done, or for good if nothing moves any more */
  finish(limit = 1e7) { for (let k = 0; k < 4e5 && this.done < this.tasks.length && this.t < limit; k++) { this.fill(); const d = this.due(); if (!isFinite(d)) break; this.pass(Math.min(d, limit - this.t)); this.settle(); } return this; }
  get busy() { return this.lanes.filter((l) => l.cur?.state === 'run').length; }
  get held() { return this.lanes.filter((l) => l.cur?.state === 'hold').length; }
}
/* n equal tasks from start to end */
export const tally = ({ n, plan, limit, ...o }) => { const g = new Green({ ...o, plans: Array.from({ length: n }, () => plan) }).finish(limit), all = g.lanes.reduce((a, l) => a + l.work + l.held, 0); return { ms: g.t, done: g.done, work: g.lanes.reduce((a, l) => a + l.work, 0) / (g.t * g.lanes.length), held: g.lanes.reduce((a, l) => a + l.held, 0) / (g.t * g.lanes.length), os: g.os, signals: g.signals, all }; };
/* tasks a second when a new one comes for each one that is done. Counted by the work that gets done, over whole rounds of a task, so that a short run is enough and the number is exact */
export const rate = ({ n, plan, secs = 3, ...o }) => { const g = new Green({ ...o, again: true, plans: Array.from({ length: n }, () => plan) }), sum = (k) => g.lanes.reduce((a, l) => a + l[k], 0), each = plan.reduce((a, [k, ms]) => a + (k === 'work' ? ms : 0), 0), round = plan.reduce((a, [, ms]) => a + ms, 0), T = Math.max(1, Math.round(secs * 1000 / round)) * round; g.step(500); const work = sum('work'), held = sum('held'); g.step(T); return { rate: (sum('work') - work) / each / T * 1000, held: (sum('held') - held) / (T * g.lanes.length), os: g.os }; };
