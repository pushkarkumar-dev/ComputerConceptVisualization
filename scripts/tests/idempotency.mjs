/* One order of 50, one accident, one more try. By hand: what the phone hears, and how many notes are gone. Then 1,000 orders with accidents by chance. */
import { Shop, many } from '../../run/sims/payments.js';

export default () => {
  const wait = (plan) => (plan === 'bank' ? 3.8 : 3.2), start = (o) => { const s = new Shop({ patience: wait(o.plan), ...o }), q = s.order(); return [s, q]; }, short = (s, q) => `${s.taken(q)} ${q.state}${q.again ? ', saved' : ''}`;
  /* the shop crashes after this line. Then the same key again */
  const crash = (plan, line) => { const [s, q] = start({ plan }); s.trap = line; s.send(q); s.run(6); const quiet = q.state === 'silent'; s.send(q); s.run(6); return quiet ? short(s, q) : `heard ${q.state}`; };
  const lost = (plan, what, o = {}) => { const [s, q] = start({ plan, ...o }); s.lose = what; s.send(q); s.run(6); const first = s.taken(q); s.send(q); s.run(6); return `${first}, then ${short(s, q)}`; };
  const two = (plan, gap = 0) => { const [s, q] = start({ plan }), heard = []; s.onhear = (k, w, a) => heard.push(a ? 'saved' : w); s.send(q); s.run(gap); s.send(q); s.run(9); return [s.taken(q), ...heard]; };
  const bank = (() => { const [s, q] = start({ plan: 'bank' }); let once = 1; s.onbank = () => { if (once) { once = 0; s.fall('ask'); } }; s.send(q); s.run(6); const row = s.rows[0].state; s.send(q); s.run(6); return [row, s.taken(q), q.state, s.knows.length]; })();
  const other = (() => { const [s, q] = start({ plan: 'both' }); s.send(q); s.run(5); s.send(q, { amount: 500 }); s.run(5); return short(s, q); })(), later = (hours) => { const [s, q] = start({ plan: 'both', keep: 24 }); s.lose = 'say'; s.send(q); s.run(5); s.leap(hours); s.send(q); s.run(5); return s.taken(q); };
  /* no keys: same customer and same amount within ten minutes is the same order */
  const guess = (minutes, fresh) => { const s = new Shop({ plan: 'guess', memory: 10 / 60 }), q = s.order(); if (!fresh) s.lose = 'say'; s.send(q); s.run(6); s.leap(minutes / 60); s.send(fresh ? s.order() : q); s.run(6); return s.taken(); };
  /* accidents by chance: what is in ink is always complete, and nobody holds a pencil after a crash */
  let bad = 0; for (let k = 1; k <= 12; k++) { const s = new Shop({ plan: 'both', auto: 1, loss: k % 5 / 8, crash: k % 4 / 5, seed: k }); s.oncrash = () => { if (s.rows.some((r) => r.pencil) || s.pays.some((r) => r.pencil) || s.work.length) bad++; }; for (let i = 0; i < 120; i++) { s.run(.35); if (i % 9 === k % 9 && s.orders.length) s.send(s.orders.at(-1)); const ink = (l) => l.filter((r) => !r.pencil).map((r) => r.o).sort().join(); if (ink(s.rows) !== ink(s.pays)) bad++; if (new Set(s.rows.filter((r) => !r.pencil).map((r) => r.key)).size !== s.rows.filter((r) => !r.pencil).length) bad++; } if (s.tally.some((q) => q.taken !== 1)) bad++; }
  const got = {}, sum = (o) => (got[JSON.stringify(o)] ??= (() => { const r = many({ patience: wait(o.plan), ...o }); return [r.twice, r.never]; })()), close = (n, to, by) => Math.abs(n - to) <= by;
  return [
    ['no key, crash after the money', crash('bare', 'take'), '2 paid'], ['key first, crash before the money: "paid" for nothing', crash('key', 'note'), '0 paid, saved'], ['key first, crash after both', crash('key', 'take'), '1 paid, saved'], ['money first, crash before the key', crash('money', 'take'), '2 paid'],
    ['one moment: each crash is harmless', ['look', 'note', 'take', ']'].map((l) => crash('both', l)), ['1 paid', '1 paid', '1 paid', '1 paid, saved']], ['with a bank: each crash is harmless', ['look', 'note', 'keep'].map((l) => crash('bank', l)), ['1 paid', '1 paid', '1 paid, saved']], ['crash after the bank has paid', bank, ['started', 1, 'paid', 1]],
    ['no key: a lost request, a lost answer', [lost('bare', 'pay'), lost('bare', 'say')], ['0, then 1 paid', '1, then 2 paid']], ['with a key', [lost('both', 'pay'), lost('both', 'say')], ['0, then 1 paid', '1, then 1 paid, saved']], ['a new key for every try', lost('both', 'say', { fresh: 1 }), '1, then 2 paid'],
    ['two at once: looking is not enough', [two('key'), two('key', .3)], [[2, 'paid', 'paid'], [2, 'paid', 'paid']]], ['when the first one is done, it is', two('key', 1.3), [1, 'paid', 'saved']], ['a key fits in only once', two('both'), [1, 'paid', 'saved']], ['started: not ready yet', two('bank'), [1, 'not ready', 'paid']],
    ['500 under the key of 50', other, '1 refused'], ['a key lives for 24 hours', [later(23), later(25)], [1, 2]], ['without keys: a repeat after 1 and 30 minutes, a new order after 1 and 30', [guess(1), guess(30), guess(1, 1), guess(30, 1)], [1, 2, 1, 2]],
    ['1,000 orders, half of all messages lost, half of all requests crash', [sum({ plan: 'both', loss: .5, crash: .5 }), sum({ plan: 'bank', loss: .5, crash: .5 })], [[0, 0], [0, 0]]], ['no key, 1 answer in 4 lost: about 250 twice', close(sum({ plan: 'bare', loss: .25 })[0], 250, 40), true],
    ['key first, 1 request in 4 crashes, at one of 4 places: 1/16, and again after the 2/16 without a key, so 71', [close(sum({ plan: 'key', crash: .25 })[1], 71, 25), sum({ plan: 'key', crash: .25 })[0]], [true, 0]], ['random shops: ink is always complete', bad, 0],
  ];
};
