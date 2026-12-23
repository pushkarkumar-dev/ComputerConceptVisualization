/* Histories: who asked what, when, and what came back. Small programs try the orders one after the other: either one of them explains all the
   answers, or there is none. No picture in here.
     request      { id, who, key, kind: 'w' or 'r', val, from, to }          base: the number that a write has replaced, when it knew it
     transaction  { id, who, from, to, ops: [requests in their order] }      from: asked, to: answered */

/* One thing, single requests. Is there one moment inside every bar, so that every read gets what the last write before it has written?
   The search of Wing and Gong: next may come whoever has started before the first of the others was over */
export function moments(ops, first) {
  let tried = 0; const seen = new Set(), nr = new Map(ops.map((o, i) => [o, i]));
  const go = (left, val, order) => {
    if (!left.length) return order; const key = left.map((o) => nr.get(o)).join() + '=' + val; if (seen.has(key)) return null; seen.add(key); const end = Math.min(...left.map((o) => o.to));
    for (const o of left) { if (o.from > end) continue; tried++; if (o.kind === 'r' ? o.val !== val : o.base !== undefined && o.base !== val) continue; const r = go(left.filter((q) => q !== o), o.kind === 'w' ? o.val : val, [...order, o]); if (r) return r; } return null;
  };
  const order = go([...ops].sort((a, b) => a.from - b.from), first, []); if (!order) return { ok: false, tried, order: [], at: {} };
  const at = {}; let t = -Infinity; for (const o of order) { t = Math.max(t, o.from); at[o.id] = t; } return { ok: true, tried, order: order.map((o) => o.id), at };
}
/* Every thing on its own: that is enough (Herlihy and Wing have proved it). The answers of a transaction are there when it is over, so every
   request in it has the time of the whole transaction */
export function linear(txs, first) { const ops = txs.flatMap((t) => t.ops.map((o) => ({ ...o, from: t.from, to: t.to }))), keys = [...new Set(ops.map((o) => o.key))], bad = keys.filter((k) => !moments(ops.filter((o) => o.key === k), first[k]).ok); return { ok: !bad.length, bad }; }

/* what a transaction gets when it runs alone on this state; the state afterwards */
export function alone(t, state) { const s = { ...state }, got = t.ops.map((o) => { if (o.kind === 'w') s[o.key] = o.base === undefined ? o.val : s[o.key] + (o.val - o.base); return s[o.key]; }); return { got, state: s }; }
/* Transactions, one after the other. Which orders give exactly these answers? clock: only orders in which nobody stands before somebody who was over earlier */
export function orders(txs, first, { clock = false, most = 24 } = {}) {
  const good = []; let tried = 0;
  const go = (left, state, order) => {
    if (!left.length) { good.push(order.map((t) => t.id)); return; }
    for (const t of left) { if (good.length >= most) return; if (clock && left.some((q) => q !== t && q.to < t.from)) continue; tried++; const s = { ...state }; if (t.ops.every((o) => { const v = s[o.key]; if (o.kind === 'w') { s[o.key] = o.val; return o.base === undefined || o.base === v; } return v === o.val; })) go(left.filter((q) => q !== t), s, [...order, t]); }
  };
  go([...txs].sort((a, b) => a.from - b.from), first, []); return { ok: good.length > 0, good, tried };
}

/* A small bank. Anna moves money from A to B again and again, the others look at both accounts and add up. plan: [{ who, kind: 'move' or 'look', at, n }],
   gap: the time between the two writes of a move, len: the time of one request
     newest  every single request works on the newest number, whoever else is busy
     copy    a move is saved in one moment, and who looks gets both numbers from a copy that is behind by lag seconds
     wait    one after the other: nobody looks while money is on its way */
export const START = { A: 100, B: 100 };
export function bank(plan, { how, lag = 0, gap = 1, len = .8 }) {
  const free = {}, all = [], txs = []; let moved = 0, busy = 0;                                       // moved: when the last move was over, busy: when everybody was
  plan.map((q, i) => ({ ...q, i })).sort((a, b) => a.at - b.at).forEach((q) => {
    const from = Math.max(q.at, free[q.who] ?? 0), go = how === 'wait' ? Math.max(from, q.kind === 'move' ? busy : moved) : from, w = q.kind === 'move', op = (key, k) => { const a = go + k * (len + (w ? gap : .2)); return { id: `${q.i}${key}`, tx: String(q.i), who: q.who, key, kind: w ? 'w' : 'r', from: a, to: a + len, m: a + len / 2, by: w ? (key === 'A' ? -q.n : q.n) : 0 }; };
    const ops = [op('A', 0), op('B', 1)], to = ops[1].to, t = { id: String(q.i), who: q.who, kind: q.kind, n: q.n, from, go, to, wait: go - from, ops }; free[q.who] = to + .15; if (w) moved = Math.max(moved, to); busy = Math.max(busy, to); txs.push(t); all.push(...ops);
  });
  if (how === 'copy') for (const t of txs) { for (const o of t.ops) { if (t.kind === 'move') { o.m = t.to; o.to = t.to; } else o.m = t.from - lag; } }
  const log = { A: [[-1e9, START.A]], B: [[-1e9, START.B]] }, now = (k, at) => log[k].filter(([t]) => t <= at).at(-1)[1];
  all.filter((o) => o.kind === 'w').sort((a, b) => a.m - b.m).forEach((o) => { o.base = now(o.key, o.m); o.val = o.base + o.by; log[o.key].push([o.m, o.val]); }); all.filter((o) => o.kind === 'r').forEach((o) => { o.val = now(o.key, o.m); });
  return { txs, log, value: now, waited: txs.reduce((a, t) => a + t.wait, 0) };
}
export const judge = (txs, first = START) => { const line = linear(txs, first), some = orders(txs, first), clock = orders(txs, first, { clock: true }); return { line: line.ok, bad: line.bad, some: some.ok, clock: clock.ok, order: (clock.ok ? clock : some).good[0] || null, tried: some.tried }; };

/* Two doctors on call, one has to stay. Each one looks at a snapshot, and goes home when it shows two. how: 'snapshot', or 'alone': one after the other */
export function ward({ ben, len, anna = 1 }, how = 'snapshot') {
  const first = { Anna: 'on call', Ben: 'on call' }, log = { Anna: [[-1e9, 'on call']], Ben: [[-1e9, 'on call']] }, now = (k, at) => log[k].filter(([t]) => t <= at).at(-1)[1], txs = [['Anna', anna], ['Ben', ben]].map(([who, from], i) => ({ id: who, who: i, from, go: from, to: from + len, wait: 0 })).sort((a, b) => a.from - b.from || a.who - b.who); let busy = -1e9;
  for (const t of txs) { if (how === 'alone') { t.go = Math.max(t.from, busy); t.to = t.go + len; t.wait = t.go - t.from; busy = t.to; } }
  for (const t of txs) { const see = ['Anna', 'Ben'].map((k) => now(k, t.go)), part = len / 3; t.ops = ['Anna', 'Ben'].map((k, i) => ({ id: t.id + k, tx: t.id, who: t.who, key: k, kind: 'r', val: see[i], from: t.go + part * i * .95, to: t.go + part * (i * .95 + .85), m: t.go })); t.two = see.every((s) => s === 'on call'); if (t.two) { t.ops.push({ id: t.id + 'w', tx: t.id, who: t.who, key: t.id, kind: 'w', val: 'at home', from: t.go + part * 1.95, to: t.to, m: t.to }); log[t.id].push([t.to, 'at home']); } }
  const left = ['Anna', 'Ben'].filter((k) => now(k, 1e9) === 'on call'); return { txs, log, value: now, first, left, some: orders(txs, first).ok };
}
