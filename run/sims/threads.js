/* Threads, one key, places to sleep. Every thread is a short program, and step(i) runs one line of it, so whoever calls decides who
   runs next, like the scheduler of an operating system. Signals work as in POSIX and Java ("Mesa semantics"): a signal makes one
   sleeper ready to run, and it still has to get the key like everybody else.
     add    read, plus, write a shared number, without a key        safe   the same with the key
     use    a semaphore: take a place, use it, give it back         take, put   consumer and producer of a buffer with room for "size"
   check  'while' looks again after waking up, 'if' does not        rooms  2: one waiting room for each reason, 1: one for everybody */
const PROGRAMS = {
  add: [['read'], ['plus'], ['write']], safe: [['lock'], ['read'], ['plus'], ['write'], ['unlock']], use: [['down'], ['use'], ['up']],
  take: [['lock'], ['test', 'empty'], ['wait', 'item'], ['take'], ['signal', 'place'], ['unlock']], put: [['lock'], ['test', 'full'], ['wait', 'place'], ['put'], ['signal', 'item'], ['unlock']],
};
export class Threads {
  constructor({ threads, size = 3, places = 3, count = 5, check = 'while', rooms = 2, once = false }) {
    this.size = size; this.places = places; this.count = count; this.check = check; this.rooms = rooms; this.once = once; this.key = null; this.items = []; this.made = this.taken = this.turns = 0; this.error = null; this.last = null;
    this.asleep = { item: [], place: [], all: [] }; this.line = []; this.t = threads.map(([name, kind]) => ({ name, kind, pc: 0, state: 'out', v: null, hold: null, again: false, rounds: 0 }));
  }
  id(name) { return this.t.findIndex((t) => t.name === name); }
  code(kind) { return PROGRAMS[kind].map(([op, what]) => ({ op, text: { read: 'v = count', plus: 'v = v + 1', write: 'count = v', lock: 'lock(key)', unlock: 'unlock(key)', down: 'wait(places)', use: 'use()', up: 'post(places)', test: `${this.check} (${what})`, wait: `  wait(${this.rooms === 2 ? what : 'room'}, key)`, take: 'take()', put: 'put(item)', signal: `signal(${this.rooms === 2 ? what : 'room'})` }[op] })); }
  room(what) { return this.rooms === 2 ? what : 'all'; }
  ready(i) { const t = this.t[i]; return !this.error && t.state !== 'asleep' && t.state !== 'done' && !(t.state === 'line' && (t.kind === 'use' ? this.places === 0 : this.key !== null)); }
  get able() { return this.t.map((_, i) => i).filter((i) => this.ready(i)); }
  get stuck() { return !this.error && !this.able.length && this.t.some((t) => t.state !== 'done'); }
  leave(i) { this.line = this.line.filter((x) => x !== i); }

  /* one line of thread i. Returns what happened, or null if it cannot run now */
  step(i) {
    if (!this.ready(i)) return null; const t = this.t[i], [op, what] = PROGRAMS[t.kind][t.pc], out = { i, op, what, line: t.pc }; this.turns++; this.last = out;
    if (t.again) { this.key = i; this.leave(i); t.again = false; t.state = 'in'; t.pc = this.check === 'while' ? 1 : 3; out.op = 'back'; return out; }
    if (op === 'lock') { if (this.key !== null) { t.state = 'line'; this.line.push(i); out.blocked = true; return out; } this.key = i; this.leave(i); t.state = 'in'; t.pc++; }
    else if (op === 'unlock') { this.key = null; this.out(t); }
    else if (op === 'read') { t.state = 'in'; t.v = this.count; t.pc++; } else if (op === 'plus') { t.v++; t.pc++; } else if (op === 'write') { this.count = t.v; if (t.kind === 'add') this.out(t); else t.pc++; }
    else if (op === 'test') { out.yes = what === 'empty' ? !this.items.length : this.items.length >= this.size; t.pc += out.yes ? 1 : 2; }
    else if (op === 'wait') { this.key = null; t.state = 'asleep'; t.again = true; t.room = this.room(what); this.asleep[t.room].push(i); }
    else if (op === 'signal') { const k = this.asleep[this.room(what)].shift(); if (k !== undefined) { this.t[k].state = 'line'; this.line.push(k); out.woke = k; } t.pc++; }
    else if (op === 'take') { if (!this.items.length) { this.error = { i, kind: 'empty' }; out.bad = true; return out; } t.hold = this.items.shift(); this.taken++; t.pc++; }
    else if (op === 'put') { if (this.items.length >= this.size) { this.error = { i, kind: 'full' }; out.bad = true; return out; } this.items.push(++this.made); t.pc++; }
    else if (op === 'down') { if (!this.places) { t.state = 'line'; this.line.push(i); out.blocked = true; return out; } this.places--; this.leave(i); t.state = 'in'; t.pc++; } else if (op === 'use') t.pc++; else if (op === 'up') { this.places++; this.out(t); }
    return out;
  }
  out(t) { t.state = this.once ? 'done' : 'out'; t.pc = 0; t.rounds++; t.hold = null; }
  /* a longer turn: until it sleeps, has to wait, or is out of the room again */
  turn(i) { const l = []; for (let k = 0; k < 20; k++) { const e = this.step(i); if (!e) break; l.push(e); if (e.blocked || e.bad || e.op === 'wait' || e.op === 'unlock' || e.op === 'up') break; } return l; }
}
export const trio = (o) => new Threads({ threads: [['P', 'put'], ['C1', 'take'], ['C2', 'take']], ...o });
/* who comes first: the mission. One turn for each name */
export function order(names, o) { const s = trio(o); for (const n of names) { s.turn(s.id(n)); if (s.error) break; } return s; }
