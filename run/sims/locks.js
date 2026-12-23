/* Threads that need two locks. One line of code for each turn, and somebody else decides whose turn it is. The program looks for the
   circle itself: thread, the lock it waits for, the thread that has it, and so on, until it is back where it began. */
import { dice } from '../pen.js';

export const LINES = ['lock(first)', 'lock(second)', 'move the money', 'unlock both'];
/* which of its two locks a transfer takes first */
export const PAYER = (from, to) => [from, to], smaller = (id) => (from, to) => (id(from) <= id(to) ? [from, to] : [to, from]);

export class Locks {
  /* jobs: [[from, to], …], numbers of locks; back: ask for the second lock, and give the first one back when it is taken */
  constructor(jobs, { locks = 2, first = PAYER, back = false } = {}) { this.owner = Array(locks).fill(null); this.line = Array.from({ length: locks }, () => []); this.first = first; this.back = back; this.done = 0; this.t = jobs.map((j, i) => this.fresh(i, j)); }
  fresh(i, [from, to]) { return { i, from, to, plan: this.first(from, to), pc: 0, wants: null, holds: [], tries: 0, state: 'run' }; }
  copy() { const k = Object.create(Locks.prototype); Object.assign(k, this, { owner: [...this.owner], line: this.line.map((l) => [...l]), t: this.t.map((t) => ({ ...t, holds: [...t.holds] })) }); return k; }
  get able() { return this.t.filter((t) => t.state === 'run').map((t) => t.i); }
  get waiting() { return this.t.filter((t) => t.state === 'wait'); }
  get stuck() { return !this.able.length && this.waiting.length > 0; }
  /* the lock this thread asks for next, or null */
  next(i) { const t = this.t[i]; return t.state === 'run' && t.pc < 2 ? t.plan[t.pc] : null; }
  take(t, l) { this.owner[l] = t.i; t.holds.push(l); t.pc++; t.wants = null; t.state = 'run'; }
  /* one line of code. Gives back what happened: took, waits, gave (back), moved, freed */
  step(i) {
    const t = this.t[i]; if (t.state !== 'run') return null;
    if (t.pc < 2) { const l = t.plan[t.pc]; if (this.owner[l] === null) { this.take(t, l); return 'took'; } if (this.back && t.pc === 1) { t.tries++; this.free(t); t.pc = 0; return 'gave'; } t.state = 'wait'; t.wants = l; this.line[l].push(i); return 'waits'; }
    if (t.pc === 2) { t.pc++; return 'moved'; } this.free(t); t.state = 'done'; this.done++; return 'freed';
  }
  /* give everything back. A lock goes to whoever has waited longest */
  free(t) { for (const l of t.holds.splice(0)) { this.owner[l] = null; const n = this.line[l].shift(); if (n !== undefined) this.take(this.t[n], l); } }
  /* somebody ends a thread from outside */
  end(i) { const t = this.t[i]; if (t.wants !== null) this.line[t.wants] = this.line[t.wants].filter((x) => x !== i); t.wants = null; t.state = 'out'; this.free(t); }
  /* follow the arrows from one thread: [i, the one it waits for, …], and is it a circle? */
  trail(i) { const l = [i]; for (;;) { const t = this.t[l.at(-1)]; if (t.state !== 'wait') return { l, ring: null }; const n = this.owner[t.wants], at = l.indexOf(n); if (at >= 0) return { l, ring: l.slice(at) }; l.push(n); } }
  get ring() { for (const t of this.waiting) { const r = this.trail(t.i).ring; if (r) return r; } return null; }
  /* the four conditions of Coffman, Elphick and Shoshani, 1971: is each of them true right now? */
  get four() { return [this.owner.some((o) => o !== null), this.t.some((t) => t.state === 'wait' && t.holds.length > 0), true, !!this.ring]; }
  run(turns) { for (const i of turns) this.step(i); return this; }
}

/* every order in which the threads can take their turns, from here to the end: how many are there, and how many get stuck? */
export function ways(k, seen = new Map()) {
  const key = k.t.map((t) => t.pc + t.state[0]).join() + '|' + k.owner.join() + '|' + k.line.map((l) => l.join('')).join(), old = seen.get(key); if (old) return old; const able = k.able; let all = 0, stuck = 0;
  if (!able.length) { all = 1; stuck = k.waiting.length ? 1 : 0; } for (const i of able) { const c = k.copy(); c.step(i); const w = ways(c, seen); all += w.all; stuck += w.stuck; }
  const w = { all, stuck }; seen.set(key, w); return w;
}
/* is there still an order of turns in which everybody gets through? */
export const lost = (k) => { const w = ways(k); return w.stuck === w.all; };
/* the same, one by one: [{ turns: [who, …], stuck }]. Only for two short threads, there are many */
export function runs(k, turns = []) { const able = k.able; return able.length ? able.flatMap((i) => { const c = k.copy(); c.step(i); return runs(c, [...turns, i]); }) : [{ turns, stuck: k.waiting.length > 0 }]; }

/* a bank that never closes: whoever is done takes the next transfer, and chance decides whose turn it is */
export class Bank extends Locks {
  constructor({ accounts = 5, threads = 4, rule = 'payer', seed = 3, id = (a) => a } = {}) { super([], { locks: accounts, first: rule === 'small' ? smaller(id) : PAYER, back: rule === 'back' }); this.roll = dice(seed); this.rings = 0; this.tries = 0; this.t = Array.from({ length: threads }, (_, i) => this.fresh(i, this.job(i))); }
  job() { const n = this.owner.length, a = Math.floor(this.roll() * n), b = Math.floor(this.roll() * (n - 1)); return [a, b + (b >= a)]; }
  /* the next line of thread i, and what came of it */
  turn(i) { const had = !!this.ring, what = this.step(i); if (what === 'freed') this.t[i] = this.fresh(i, this.job(i)); if (what === 'gave') this.tries++; if (what === 'waits' && !had && this.ring) this.rings++; return what; }
  any(free = this.able) { return free[Math.floor(this.roll() * free.length)]; }
  /* end one, and it starts the same transfer again */
  retry(i) { const { from, to } = this.t[i]; this.end(i); this.t[i] = this.fresh(i, [from, to]); }
}
/* how many transfers get done, on average, before the first circle closes? */
export function luck({ accounts, threads }, tries = 160) { let all = 0; for (let s = 1; s <= tries; s++) { const b = new Bank({ accounts, threads, seed: s * 31 }); while (!b.rings && b.done < 4000) b.turn(b.any()); all += b.done; } return all / tries; }
