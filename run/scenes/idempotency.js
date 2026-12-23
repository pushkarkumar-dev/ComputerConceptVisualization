/* "Pay 50" is sent twice, because the answer got lost. A phone, a shop that works through its lines one by one, a book of keys and the money itself: notes that move.
   What is in pencil is gone after a crash, what is in ink stays. All of it is simulated in run/sims/payments.js. */
import { createStory, proves, unit, badge, small } from '../kit.js';
import { clamp, lerp, ease, css, blend, glow, count, YELLOW, BLUE, TEAL, CORAL, PAPER, SUB, INK } from '../pen.js';
import { Shop, many } from '../sims/payments.js';

/* ---------- the stage: the simulation, and what its events leave in the picture for a moment ---------- */
const LAST = { tap: .5, lost: .9, find: .9, stroke: .7, crash: .8, heard: .6 };
const stage = (o = {}, more = {}) => {
  const s = new Shop({ seed: 4, ...o }); let x = { s, w: 0, pace: 1, fx: [], broke: null, clock: null, heard: 0, retry: 0, due: 0, bankfall: 0, ...more }; const add = (k, q = {}) => { x.fx.push({ k, u: 0, ...q }); }, ring = (...a) => x.ring?.(...a);
  s.onsend = (m) => { m.lane = s.msgs.some((k) => k !== m && k.kind === m.kind && !k.lane) ? 1 : 0; if (m.kind === 'pay') { x.broke = null; x.asked = m.amount; add('tap'); ring('step', .35, 'soft'); } }; s.onlost = (m) => { add('lost', { m }); if (m.kind !== 'said') ring('no'); };
  s.onhear = (q, what) => { x.heard++; add('heard'); ring(what === 'paid' ? 'yes' : 'no'); }; s.onfind = (w, r) => { add('find', { id: r.id }); ring('hit'); }; s.onnote = () => ring('add'); s.ontake = () => ring('step', .7); s.oncommit = () => { add('stroke'); ring('add'); };
  s.oncrash = (after, w) => { x.broke = { after: after || (w ? s.lines[w.i - 1] : '') || '' }; add('crash'); ring('off'); }; s.onup = () => ring('step', .1, 'soft'); s.onbank = () => { ring('step', .7); if (x.bankfall) { x.bankfall = 0; s.fall('ask'); } }; x.own = (to) => { x = to; }; return x;
};
const last = (x) => x.s.orders.at(-1), pay = (x) => x.s.send(x.s.order()), again = (x) => x.s.send(last(x)), lose = (what) => (x) => { x.s.lose = what; pay(x); }, crash = (line) => (x) => { x.s.trap = line; pay(x); }, twice = (x) => { const o = x.s.order(); x.s.send(o); x.s.send(o); };
const flow = (x, dt) => { x.w += dt; x.s.run(dt * x.pace); x.fx = x.fx.filter((f) => (f.u += dt / LAST[f.k]) < 1); if (x.clock) x.clock.u = Math.min(1, x.clock.u + dt / 1.2); if (x.retry && !x.due && last(x)?.state === 'silent' && x.s.up) x.due = x.w + .5; if (x.due && x.w >= x.due) { x.due = 0; x.retry--; again(x); } };
const leap = (hours, text) => (x) => { x.clock = { u: 0, text }; x.s.leap(hours); x.ring?.('step', .5); };
/* a stage on which one try is already over: its answer got lost, or it was answered */
const before = (o, what) => () => { const x = stage(o); (what ? lose(what) : pay)(x); x.s.run(6); x.fx = []; return x; }, swap = (make) => (x) => { const ring = x.ring; for (const k of Object.keys(x)) if (!['t', 'now', 'air', 'ring', 'send'].includes(k)) delete x[k]; const y = make(); Object.assign(x, y, { ring }); y.own(x); };
const taken = (x) => x.s.taken(), is = (what) => (x) => last(x)?.state === what, both = (x) => x.heard >= 2, inked = (x) => x.s.rows.filter((r) => !r.pencil).length, once = (f) => { let v; return () => (v ??= f()); }, told = (c, i) => once(() => { const s = createStory(CHAPTERS); s.follow(c, i, true); return s.x; });
const BARE = { plan: 'bare', patience: 2.4 }, KEY = { plan: 'key' }, BOTH = { plan: 'both' };

/* ---------- the story ---------- */
const CHAPTERS = [
  { name: 'The answer gets lost', hook: 'The phone hears nothing. Has it paid or not?', live: flow, start: () => stage(BARE), steps: [
    { t: 'One payment', s: 'The phone sends "pay 50". The shop takes a note out of the account and answers "paid".', do: [[.5, pay]], until: is('paid'), secs: 3, is: (x) => taken(x) === 1 && is('paid')(x) },
    { t: 'No answer', key: 1, bad: 1, s: 'The next one: the money has moved, but the answer gets lost on its way back. The phone hears nothing.', do: [[0, swap(() => stage(BARE))], [.5, lose('say')]], until: is('silent'), is: (x) => taken(x) === 1 && is('silent')(x) },
    { t: 'Two stories, one silence', key: 1, s: 'It cannot. Here the request got lost and nothing was taken. For the phone both look the same.', do: [[0, swap(() => stage(BARE))], [.5, lose('pay')]], until: is('silent'), is: (x) => taken(x) === 0 && is('silent')(x) && told(0, 1)().s.orders[0].state === last(x).state,
      ask: { q: 'The phone waits and hears nothing. Can it know whether the money was taken?', options: ['No, it cannot', { t: 'Yes, it was taken', no: 'The request may have got lost.' }, { t: 'Yes, nothing was taken', no: 'Perhaps only the answer got lost.' }], right: () => { const a = told(0, 1)(), b = told(0, 2)(); return last(a).state === last(b).state && taken(a) !== taken(b) ? 0 : taken(a) ? 1 : 2; } } },
    { t: 'So it asks again', key: 1, bad: 1, s: 'So it tries again. If only the answer was lost, the shop sees a new order and takes a second note.', do: [[0, swap(before(BARE, 'say'))], [.7, again]], until: is('paid'), is: (x) => taken(x) === 2 && x.s.orders.length === 1 },
  ] },
  { name: 'A key for the order', hook: 'How can the shop see that it has done this order before?', live: flow, start: () => stage(KEY), steps: [
    { t: 'The order gets a name', s: 'Before the first try, the phone makes up a random key. The shop writes it into its book, then it takes the note.', do: [[.5, pay]], until: is('paid'), is: (x) => taken(x) === 1 && inked(x) === 1 && x.s.rows[0].key === last(x).key },
    { t: 'Lost again', bad: 1, s: 'The next answer gets lost again. But this time the key of the order is in the book.', do: [[0, swap(() => stage(KEY))], [.5, lose('say')]], until: is('silent'), is: (x) => taken(x) === 1 && inked(x) === 1 && is('silent')(x) },
    { t: 'The same key again', key: 1, s: 'It sends the saved answer. No second note moves, and now the phone knows that it has paid.', do: [[.4, again]], until: is('paid'), is: (x) => taken(x) === 1 && last(x).tries === 2 && last(x).again === 1,
      ask: { q: 'The phone sends the order again, with the same key. What does the shop do now?', options: ['It sends the saved answer', { t: 'It takes another 50', no: 'The key is in the book already.' }, { t: 'It answers with an error', no: 'Then the phone still would not know.' }], right: () => { const x = told(1, 2)(); return taken(x) > 1 ? 1 : last(x).again ? 0 : 2; } } },
    { t: 'A new key for every try', key: 1, bad: 1, s: 'This app makes up a new key for every try. The shop sees two different orders and takes two notes.', do: [[0, swap(before({ ...KEY, fresh: 1 }, 'say'))], [.7, again]], until: is('paid'), is: (x) => taken(x) === 2 && inked(x) === 2 && x.s.orders.length === 1 },
    { t: 'The same key, another amount', s: 'The same key comes with 500 instead of 50. A key stands for one order, so the shop compares and refuses.', do: [[0, swap(before(KEY))], [.7, (x) => x.s.send(last(x), { amount: 500 })]], until: is('refused'), is: (x) => taken(x) === 1 && is('refused')(x) },
  ] },
  { name: 'The shop crashes', hook: 'The shop can stop at any moment. What has to happen together?', live: flow, start: () => stage(KEY), steps: [
    { t: 'The key is in, then a crash', bad: 1, s: 'The shop writes the key and crashes before it takes the note. The phone hears nothing, as before.', do: [[.5, crash('note')]], until: is('silent'), is: (x) => taken(x) === 0 && inked(x) === 1 && is('silent')(x) },
    { t: 'Paid with nothing', key: 1, bad: 1, s: '"Paid". The shop finds the key and believes that everything is done. But no note has moved.', do: [[.4, again]], until: is('paid'), is: (x) => taken(x) === 0 && is('paid')(x),
      ask: { q: 'The shop works again, and the phone sends the same key. Which answer does it get?', options: ['Paid', { t: 'Not paid', no: 'The shop looks only for the key.' }, { t: 'None', no: 'The shop works again.' }], right: () => ['paid', 'refused', 'silent'].indexOf(last(told(2, 1)()).state) } },
    { t: 'Turned round', bad: 1, s: 'Then first the note, and the key after it? With a crash between the two, the next try takes a second note.', do: [[0, swap(() => stage({ plan: 'money' }, { retry: 1 }))], [.5, crash('take')]], until: is('paid'), is: (x) => taken(x) === 2 && is('paid')(x) },
    { t: 'First in pencil', key: 1, s: 'Better: write both in pencil, and turn both into ink in one moment. A crash before it leaves nothing behind.', do: [[0, swap(() => stage(BOTH))], [.5, crash('take')]], until: is('silent'), is: (x) => taken(x) === 0 && !x.s.rows.length && !x.s.pays.length && is('silent')(x) },
    { t: 'Both or nothing', s: 'So the next try starts with a clean book, and does both, once. Databases call this a transaction.', do: [[.4, again]], until: is('paid'), is: (x) => taken(x) === 1 && inked(x) === 1 && last(x).tries === 2 },
  ] },
  { name: 'Two at the same moment', hook: 'A finger taps twice, and two equal requests arrive together. Who pays?', live: flow, start: () => stage(KEY), steps: [
    { t: 'Both look, both pay', key: 1, bad: 1, s: 'Two. Both look into the book before one of them has written the key. Both find nothing, and both pay.', do: [[.5, twice]], until: both, is: (x) => taken(x) === 2 && x.s.orders.length === 1 && x.s.rows.every((r) => r.key === last(x).key),
      ask: { q: 'Two requests with the same key arrive together. The shop looks for the key first. How many notes does it take?', options: [{ t: 'None', no: 'Nobody stops them.' }, { t: 'One', no: 'Both look before the key is there.' }, 'Two'], right: () => taken(told(3, 0)()) } },
    { t: 'A key fits in only once', key: 1, s: 'Now the book takes every key only once. The second request has to wait, and then it gets the saved answer.', do: [[0, swap(() => stage(BOTH))], [.5, twice]], until: both, is: (x) => taken(x) === 1 && inked(x) === 1 && x.heard === 2 && last(x).again === 1 },
    { t: 'The bank is outside', key: 1, s: 'A bank has its own book, so one transaction is not enough. The shop passes the key on, and the bank pays once.', do: [[0, swap(() => stage({ plan: 'bank', patience: 3.8 }, { retry: 1, bankfall: 1 }))], [.5, pay]], until: is('paid'), is: (x) => taken(x) === 1 && x.s.knows.length === 1 && last(x).tries === 2 },
    { t: 'Thrown away too early', bad: 1, s: 'Books are cleared. Stripe\'s API v1 may drop a key after 24 hours. For the shop, a try after that is a new order.', do: [[0, swap(before({ ...BOTH, keep: 24 }, 'say'))], [.6, leap(25, '25 hours later')], [2.2, again]], until: is('paid'), is: (x) => taken(x) === 2 && x.s.day === 25 && x.s.orders.length === 1 },
  ] },
];
export const story = proves(CHAPTERS);

/* ---------- Break it: orders without an end, and what the same accidents do to 1,000 of them ---------- */
const seen = new Map(), stat = (v) => { const k = [v.plan, v.fresh, v.loss, v.crash].join(); if (!seen.has(k)) seen.set(k, many({ plan: v.plan, fresh: v.fresh, loss: v.loss, crash: v.crash, op: .4 }, 1000)); return seen.get(k); };

/* ---------- the mission: a shop without keys, that takes "same customer, same amount" for the same order ---------- */
const long = (s) => (s < 60 ? `${s} seconds` : s < 3600 ? `${s / 60} ${s === 60 ? 'minute' : 'minutes'}` : s < 86400 ? `${s / 3600} ${s === 3600 ? 'hour' : 'hours'}` : `${s / 86400} ${s === 86400 ? 'day' : 'days'}`);
const guess = (v) => stage({ plan: 'guess', memory: v.mem / 3600, patience: 2.8 }, { pace: 1.25, want: v.what === 'new' ? 2 : 1, guess: 1 }), first = (v) => (x) => { if (v.what === 'again') x.s.lose = 'say'; pay(x); }, second = (v) => (x) => { if (v.what === 'again') again(x); else pay(x); };
const outcome = (v) => { const x = guess(v); first(v)(x); x.s.run(6); x.s.leap(v.gap / 3600); second(v)(x); x.s.run(6); return taken(x); };

/* ---------- the scene ---------- */
const LINES = { look: ['look for the key', 'look for key'], note: ['write the key', 'write key'], take: ['take 50', 'take 50'], ']': ['commit: both in ink', 'commit'], ask: ['ask the bank to pay', 'ask bank'], keep: ['save its answer', 'save answer'], say: ['send the answer', 'answer'] }, GUESS = { look: ['same name and amount?', 'seen before?'], note: ['write it down', 'write down'] }, BANK = { note: ['write the key: started', 'key: started'] };
const KNOWS = { new: 'nothing yet', waiting: 'nothing yet', silent: 'nothing', paid: 'paid', refused: 'refused', 'not ready': 'not ready' }, SAYS = { new: 'ready', waiting: 'waits', silent: 'no answer', paid: 'paid', refused: 'refused', 'not ready': 'not ready' };
export default {
  id: 'idempotency', rule: 'Give every order its own key. A second try finds the first answer, and nothing happens twice.', made: 'A simulation, much slower than life',
  create({ ring, mini }) {
    const st = createStory(CHAPTERS, { ring }); let v = {}, mode = 'follow', spot = [];
    const begin = () => { const x = stage({ plan: v.plan, fresh: v.fresh, loss: v.loss, crash: v.crash, auto: 1, rest: .9, seed: 11 }, { pace: 1.35, auto: 1 }); x.s.run(26); x.fx = []; x.broke = null; st.open(x, flow); };
    if (mini) { const show = (plan) => { const x = stage(plan === 'bare' ? BARE : { plan, patience: 2.9 }, { pace: 1.45, retry: 1, tile: 1 }); st.open(x, (x, dt) => { flow(x, dt); if (!x.go && x.w > .15) { x.go = 1; lose('say')(x); } if (is('paid')(x) && !x.over) x.over = x.w + 1.9; if (x.over && x.w > x.over) show(plan === 'bare' ? 'both' : 'bare'); }); }; show('bare'); }

    const scene = {
      chapters: st.chapters, tick: st.tick, get rest() { return st.rest; }, close: 'The key belongs to the order, not to the try. Key, money and answer become permanent in one moment, and a key fits in only once.',
      follow(...a) { mode = 'follow'; st.follow(...a); },
      facts() { const x = st.x, o = last(x); return [['The phone knows', KNOWS[o?.state ?? 'new']], ['Taken', x.auto ? `${50 * x.s.taken(o)}` : `${50 * taken(x)}`]]; },

      lead: 'Cut the wire, crash the shop, tap twice. Then take the key away.',
      knobs: [
        { kind: 'dial', id: 'loss', name: 'Messages lost', value: .25, list: [0, .05, .1, .25, .5], show: (q) => `${Math.round(q * 100)}%` }, { kind: 'dial', id: 'crash', name: 'Crashes', value: .1, list: [0, .05, .1, .25, .5], show: (q) => `${Math.round(q * 100)}%` },
        { kind: 'pick', id: 'plan', name: 'The shop', value: 'both', options: [['bare', 'has no keys'], ['key', 'writes the key first'], ['money', 'takes the money first'], ['both', 'does both in one moment']] }, { kind: 'pick', id: 'fresh', name: 'The app', value: 0, options: [[0, 'keeps the key'], [1, 'makes a new key for each try']] },
        { kind: 'do', id: 'tap', name: 'Tap twice', what: 'the same order, two times at once' }, { kind: 'do', id: 'cut', name: 'Cut the wire', what: 'what is on it gets lost, or the next answer' }, { kind: 'do', id: 'plug', name: 'Crash the shop', what: 'now, whatever it is doing' },
      ],
      free(q) { mode = 'break'; v = { ...q }; begin(); }, set(q, id) { const was = v; v = { ...q }; if (id === '*' || was.plan !== v.plan || was.fresh !== v.fresh) begin(); else Object.assign(st.x.s, { loss: v.loss, crash: v.crash }); },
      press(id) {
        const x = st.x, s = x.s; if (id === 'tap') { if (last(x)?.done || !last(x)) s.another(); s.send(last(x), { lost: false }); } if (id === 'plug' && s.up) { const w = s.work[0]; s.fall(w ? s.lines[w.i - 1] || '' : ''); }
        if (id === 'cut') { const m = s.msgs.find((k) => (k.kind === 'pay' || k.kind === 'say') && !k.lost); if (m) { m.lost = true; m.end = s.t; m.cut = clamp((s.t - m.at) / m.secs); } else { s.lose = 'say'; x.ring?.('off'); } } return undefined;
      },
      tell() {
        const r = stat(v), to = [['Write both in one moment', (d) => d.put('plan', 'both')]], bad = r.twice || r.never;
        if (!bad) return v.loss || v.crash ? { text: `1,000 orders like these need ${count(r.tries)} tries, and **each one is paid once**. Tap twice, it changes nothing.`, acts: v.plan === 'bare' ? [] : [['Take the keys away', (d) => d.put('plan', 'bare')]] } : { text: 'Nothing gets lost and nothing crashes, so every shop looks fine. Tap twice, or let something go wrong.', acts: [['Lose every 4th message', (d) => d.put('loss', .25)]] };
        if (v.plan === 'bare') return { bad: 1, text: `No keys. Of 1,000 orders like these **${r.twice} are paid twice**, because the shop cannot see a repeat.`, acts: [['Give every order a key', (d) => d.put('plan', 'both')]] };
        if (v.fresh) return { bad: 1, text: `A new key for each try. Of 1,000 orders like these **${r.twice} are paid twice**. The book is full of keys and helps nobody.`, acts: [['Keep the key', (d) => d.put('fresh', 0)]] };
        return v.plan === 'key' ? { bad: 1, text: `First the key. Of 1,000 orders like these **${r.never} hear "paid", but no money moved**. The crash came in between.`, acts: to } : { bad: 1, text: `First the money. Of 1,000 orders like these **${r.twice} are paid twice**. The crash came before the key.`, acts: to };
      },
      meters() { const r = stat(v); return [['Paid once', count(r.once)], ['Paid twice', count(r.twice), r.twice > 0], ['"Paid" for nothing', count(r.never), r.never > 0]]; },
      spots: () => spot,

      mission: {
        name: 'A shop without keys', say: 'Can the shop see a repeat by itself?', tempt: '"We need no keys. Same customer, same amount, **within 10 minutes**: that has to be the same order again."',
        goal: 'After a lost answer it works. Find a second request that this shop **gets wrong**.',
        knobs: [{ kind: 'dial', id: 'gap', name: 'It comes after', value: 10, list: [10, 60, 300, 1200, 7200], show: long }, { kind: 'dial', id: 'mem', name: 'The shop remembers', value: 600, list: [60, 600, 3600, 86400], show: long }, { kind: 'pick', id: 'what', name: 'The second request is', value: 'again', options: [['again', 'the same order again'], ['new', 'a new order, also for 50']] }],
        check(q) {
          const n = outcome(q), want = q.what === 'new' ? 2 : 1; if (n === want) return { ok: 'same', said: q.what === 'new' ? `Two orders, two notes. After ${long(q.gap)} the shop has forgotten the first one, so it is right.` : 'One order, one note. The shop takes the second request for a repeat, and that is right.' };
          return { ok: 'broken', said: n < want ? '**Two orders, and only one is paid.** The shop takes the second one for a repeat and answers "paid".' : `**One order, and it is paid twice.** After ${long(q.gap)} the shop has forgotten the first try.` };
        },
        watch: (q) => `The second request comes ${long(q.gap)} later. The shop remembers what it has seen for ${long(q.mem)}.`, hint: 'People do buy the same thing twice. What does the shop see then?',
        why: 'A repeat and a new order for the same amount look the same to the shop. Only the phone knows which one it is. So the phone has to say it: one key for one order, and the same key for every try of it. No clock and no comparing can replace that.', breaks: { what: 'new' },
      },
      stand(q) { mode = 'mission'; st.open(guess(q), flow); }, trial(q, instant) { mode = 'mission'; st.play(guess(q), { live: flow, do: [[.3, first(q)], [q.what === 'new' ? 2.7 : 3, leap(q.gap / 3600, `${long(q.gap)} later`)], [q.what === 'new' ? 4.1 : 4.4, second(q)]], until: (x) => x.s.orders.length === x.want && last(x).state === 'paid', secs: 6 }, instant); },
      draw(p) { const x = st.x; if (!x) return; spot = []; (p.mini ? tile : board)(p, x); },
    };

    /* ---------- small drawings ---------- */
    const key4 = (k) => k.slice(0, 4), ink = (g, w, c) => { g.lineWidth = w; g.strokeStyle = c; g.stroke(); };
    function letter(p, x, y, w, h, text, key, { color = BLUE, a = 1, turn = 0, cross = 0 } = {}) {
      const s = Math.max(small(p), 13.1 / p.k), tall = key ? h * 1.75 : h; p.raw((g) => {
        g.globalAlpha = a; g.translate(x, y); g.rotate(turn); if (a > .9) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = .4; g.drawImage(glow(color), -w * .8, -tall * .9, w * 1.6, tall * 1.8); g.globalCompositeOperation = 'source-over'; g.globalAlpha = a; }
        g.fillStyle = 'rgba(6,11,17,.9)'; g.beginPath(); g.roundRect(-w / 2 - 2, -tall / 2 - 2, w + 4, tall + 4, 7); g.fill(); g.fillStyle = css(color); g.beginPath(); g.roundRect(-w / 2, -tall / 2, w, tall, 5); g.fill();
        if (key) { g.fillStyle = 'rgba(8,18,29,.92)'; g.beginPath(); g.roundRect(-w / 2 + 3, tall / 2 - h * .78 - 2, w - 6, h * .78, 3.5); g.fill(); }
        if (!p.mini) { g.fillStyle = css(INK); g.textAlign = 'center'; g.font = `750 ${s + 1}px Archivo, system-ui, sans-serif`; g.fillText(text, 0, (key ? -tall / 2 + h * .5 : 0) + s * .38); if (key) { g.fillStyle = css(PAPER); g.font = `700 ${s}px ui-monospace, Menlo, monospace`; g.fillText(key, 0, tall / 2 - h * .39 - 2 + s * .35); } }
        if (cross) { const r = Math.min(h * .42, 11); if (!p.mini) g.translate(w / 2 - r * .3, 0); g.lineCap = 'round'; for (const [lw, c] of [[7, 'rgba(6,11,17,.9)'], [3.6, css(CORAL)]]) { g.beginPath(); g.moveTo(-r, -r); g.lineTo(r, r); g.moveTo(r, -r); g.lineTo(-r, r); ink(g, p.mini ? lw * .5 : lw, c); } }
      });
    }
    /* all letters: requests on the upper wire, answers on the lower one, and the way to the bank */
    function mail(p, x, way, w, h) {
      const bare = x.s.plan === 'bare' || x.s.plan === 'guess', words = (m) => (m.kind === 'pay' ? `pay ${m.amount}` : m.what), at = (m, u) => { const [a, b] = way[m.kind]; return [lerp(a[0], b[0], ease(u)), lerp(a[1], b[1], ease(u)) + (m.lane ? h * 2.1 : 0)]; };
      for (const m of x.s.msgs) { if (m.kind === 'said' || m.kind === 'ask') { const [a, b] = way[m.kind], go = (q) => [lerp(a[0], b[0], q), lerp(a[1], b[1], q)], q = ease(clamp((x.s.t - m.at) / m.secs)); p.comet(go, q, BLUE, { r: p.slim ? 9 : 14, tail: .3 }); if (m.kind === 'ask') badge(p, key4(m.key), ...go(q), { back: BLUE, size: Math.max(14, 13.1 / p.k) }); continue; } const [u, y] = at(m, clamp((x.s.t - m.at) / m.secs)); letter(p, u, y, w, h, words(m), bare || m.kind === 'say' ? '' : key4(m.key), { color: m.what === 'refused' || m.what === 'not ready' ? CORAL : BLUE }); }
      for (const f of x.fx) if (f.k === 'lost' && f.m.kind !== 'said') { const m = f.m, [u, y] = at(m, m.cut ?? (m.lost ? .55 : 1)); letter(p, u, y + f.u * f.u * (p.mini ? 26 : p.slim ? 34 : 74), w, h, words(m), bare || m.kind === 'say' ? '' : key4(m.key), { color: blend(BLUE, [120, 128, 138], .7), a: 1 - f.u * f.u, turn: f.u * .5, cross: 1 }); }
    }
    /* what the phone shows: a circle that runs, a tick, a question mark, a cross */
    function sign(p, x, y, r, state) {
      p.raw((g) => {
        g.translate(x, y); g.lineCap = 'round'; const c = state === 'paid' ? TEAL : state === 'waiting' ? BLUE : state === 'new' ? [92, 110, 128] : CORAL, lw = Math.max(1.6, r * .17); g.beginPath(); g.arc(0, 0, r, 0, 7); g.fillStyle = css(c, .16); g.fill(); ink(g, lw * .6, css(c, .6));
        if (state === 'waiting') { g.beginPath(); g.arc(0, 0, r, p.t * 5, p.t * 5 + 1.7); ink(g, lw, css(c)); for (const k of [-1, 0, 1]) { g.fillStyle = css(PAPER, .45 + .5 * Math.max(0, Math.sin(p.t * 5 - k))); g.beginPath(); g.arc(k * r * .38, 0, r * .1, 0, 7); g.fill(); } }
        if (state === 'paid') { g.beginPath(); g.moveTo(-r * .42, r * .04); g.lineTo(-r * .1, r * .36); g.lineTo(r * .46, -r * .32); ink(g, lw * 1.25, css(PAPER)); }
        if (state === 'silent') { g.fillStyle = css(PAPER); g.textAlign = 'center'; g.font = `800 ${r * 1.25}px Archivo, system-ui, sans-serif`; g.fillText('?', 0, r * .44); }
        if (state === 'refused' || state === 'not ready') { g.beginPath(); g.moveTo(-r * .34, -r * .34); g.lineTo(r * .34, r * .34); g.moveTo(r * .34, -r * .34); g.lineTo(-r * .34, r * .34); ink(g, lw * 1.2, css(PAPER)); }
      });
    }
    function phone(p, x, X, Y, w, h) {
      const o = last(x), S = p.slim, s = small(p), state = o?.state ?? 'new', tap = x.fx.filter((f) => f.k === 'tap').at(-1), hear = x.fx.find((f) => f.k === 'heard'), keyed = x.s.plan !== 'bare' && x.s.plan !== 'guess'; p.raw((g) => {
        g.fillStyle = 'rgba(4,8,13,.55)'; g.beginPath(); g.ellipse(X + w / 2, Y + h + (S ? 3 : 8), w * .56, S ? 4 : 9, 0, 0, 7); g.fill(); const q = g.createLinearGradient(X, Y, X + w, Y + h); q.addColorStop(0, '#53677B'); q.addColorStop(.5, '#2A3A4A'); q.addColorStop(1, '#1B2733'); g.fillStyle = q; g.beginPath(); g.roundRect(X, Y, w, h, S ? 11 : 20); g.fill();
        const b = S ? 3.5 : 6; g.fillStyle = '#0D1823'; g.beginPath(); g.roundRect(X + b, Y + b, w - b * 2, h - b * 2, S ? 8 : 15); g.fill(); g.fillStyle = 'rgba(125,143,160,.5)'; g.beginPath(); g.roundRect(X + w / 2 - w * .13, Y + b + (S ? 3 : 7), w * .26, S ? 2 : 4, 2); g.fill(); if (hear) { g.strokeStyle = css(state === 'paid' ? TEAL : CORAL, 1 - hear.u); g.lineWidth = 3; g.beginPath(); g.roundRect(X - 3 - hear.u * 6, Y - 3 - hear.u * 6, w + 6 + hear.u * 12, h + 6 + hear.u * 12, S ? 13 : 23); g.stroke(); }
      });
      const by = Y + (S ? 13 : 30), bh = S ? 24 : 42, cy = by + bh + (S ? (h - bh - 42) / 2 : 68), pad = S ? 7 : 15; p.cell('btn', X + pad, by, w - pad * 2, bh, S ? `${x.asked ?? 50}` : `Pay ${x.asked ?? 50}`, { warm: tap ? 1 : 0, tint: [58, 82, 108], size: S ? 15 : 18, weight: 750, r: S ? 5 : 9, thick: S ? 3 : 5 }); sign(p, X + w / 2, cy, S ? 13.5 : 36, state); if (tap) p.raw((g) => { g.beginPath(); g.arc(X + w / 2, by + bh / 2, (S ? 8 : 14) + tap.u * (S ? 18 : 42), 0, 7); ink(g, 2.4 * (1 - tap.u), css(YELLOW, 1 - tap.u)); });
      if (!S) p.word('says', X + w / 2, cy + 65, SAYS[state], { size: 19, weight: 700, align: 'center', color: state === 'paid' ? TEAL : state === 'waiting' || state === 'new' ? SUB : CORAL });
      if (keyed && o) { if (!S && h > 290) p.word('kn', X + w / 2, Y + h - 54, 'key of the order', { size: s, align: 'center', max: w - 18 }); p.cell('ph:' + o.key, X + pad, Y + h - (S ? 25 : 44), w - pad * 2, S ? 18 : 28, key4(o.key), { font: 'mono', size: s, weight: 700, tint: [44, 62, 82], thick: 0, r: S ? 4 : 6 }); } else if (!S && o) p.word('kt', X + w / 2, Y + h - 24, `try ${o.tries}`, { size: s, align: 'center' });
    }
    /* the shop and its lines. A disc for every request that is in work: its number stands for the try */
    function works(p, x, X, Y, w, h) {
      const s = x.s, S = p.slim, z = small(p), ops = s.lines.filter((l) => l !== '['), head = S ? 21 : 44, pitch = Math.min(tallest(ops.length, S), (h - head - (S ? 3 : 10)) / ops.length), lh = pitch - (S ? 3 : 8), few = ops.length < 3, dark = !s.up, stuck = s.work.find((k) => k.wait), top = (l) => Y + head + ops.indexOf(l) * pitch, word = (l) => ((s.plan === 'guess' && GUESS[l]) || (s.plan === 'bank' && BANK[l]) || LINES[l])[S ? 1 : 0]; p.plate('shop', X, Y, w, h, { r: S ? 8 : 13, bad: dark ? 1 : 0, see: .72 });
      p.word('sn', X + (S ? 8 : 16), Y + (S ? 16 : 29), 'The shop', { size: S ? z : 18, weight: 700, color: PAPER }); p.word('ss', X + w - (S ? 8 : 16), Y + (S ? 16 : 29), dark ? 'crashed' : stuck ? `${S ? '' : 'request '}${stuck.no} waits` : x.broke ? 'works again' : s.work.length ? 'at work' : 'waits', { size: z, align: 'right', color: dark ? CORAL : stuck ? YELLOW : SUB, weight: dark || stuck ? 700 : 500 });
      const dl = S ? 15 : 27, two = s.work.length > 1; ops.forEach((l) => { const at = s.work.filter((k) => s.lines[k.i] === l), on = at.length > 0, y = top(l), work = at.find((k) => k.end < Infinity), u = work ? clamp(1 - (work.end - s.t) / (s.op * (l === 'say' ? .5 : 1))) : 0; p.cell('ln:' + l, X + dl + (S ? 1 : 9), y, w - dl - (S ? 8 : 24), lh, '', { warm: 0, tint: on ? [92, 78, 26] : [27, 41, 55], dim: dark ? .8 : 0, thick: S ? 1 : 3, r: S ? 4 : 7 }); if (work) p.bar('lb:' + l, X + dl + (S ? 3 : 13), y + lh - (S ? 3 : 5), (w - dl - (S ? 12 : 32)) * u, S ? 2 : 3, { color: YELLOW, r: 1.5, stiff: 4000 }); p.word('lt:' + l, X + dl + (S ? 8 : 22), y + lh / 2 + z * .36, word(l), { size: S ? (few ? 16 : z) : few ? 20 : 16.5, weight: on ? 700 : 550, color: on ? PAPER : [186, 200, 214], max: w - dl - (S ? 16 : 50) }); });
      s.work.forEach((k, i) => { const l = s.lines[k.i] === '[' ? 'note' : s.lines[k.i]; if (l) p.disc('wk' + k.id, two && i ? X + w - (S ? 20 : 34) : X + (S ? 10 : 17), top(l) + lh / 2, S ? 8.5 : 13, String(k.no), { warm: k.wait ? 0 : 1, tint: [58, 76, 96], thick: 0, size: S ? 13.5 : 15, weight: 800, stiff: 520 }); });
      /* one moment: a bracket round the lines that become permanent together */
      if (s.lines.includes(']')) p.raw((g) => { const a = top('note') + 1, b = top(']') + lh - 1, u = X + w - (S ? 4 : 8); g.beginPath(); g.moveTo(u - (S ? 3 : 7), a); g.lineTo(u, a); g.lineTo(u, b); g.lineTo(u - (S ? 3 : 7), b); ink(g, S ? 1.8 : 2.6, css(s.work.some((k) => k.open) ? YELLOW : [120, 138, 156])); });
      if (x.broke) { const after = ops.includes(x.broke.after) ? x.broke.after : null, y = after ? top(after) + lh + (pitch - lh) / 2 + (S ? 0 : 1) : Y + head - (S ? 2 : 5), c = x.fx.find((f) => f.k === 'crash'); p.raw((g) => { g.beginPath(); const n = 14, a = X + 4, b = X + w - 4, amp = S ? 3.4 : 6.5; for (let i = 0; i <= n; i++) g[i ? 'lineTo' : 'moveTo'](lerp(a, b, i / n), y + (i % 2 ? amp : -amp) * (i && i < n ? 1 : 0)); ink(g, S ? 5 : 8, 'rgba(6,11,17,.9)'); ink(g, S ? 2.4 : 3.6, css(CORAL)); if (c) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = 1 - c.u; g.drawImage(glow(CORAL), X - 30, y - 70, w + 60, 140); } }); }
    }
    /* one row of the book. In pencil: dashed and pale. In ink: solid */
    function book(p, x, X, Y, w, h) {
      const s = x.s, S = p.slim, z = small(p), rows = s.rows.filter((r) => !x.auto || r.o === last(x)?.n).slice(-2), flat = !S && h < 116, rh = S ? 25 : flat ? 28 : 34, y0 = Y + (S ? 24 : flat ? 34 : 38), g0 = S ? 4 : flat ? 6 : 8, stroke = x.fx.find((f) => f.k === 'stroke'); p.plate('book', X, Y, w, h, { r: S ? 7 : 11, see: .66 }); p.word('bn', X + (S ? 8 : 14), Y + (S ? 17 : 25), S ? 'The book' : 'The book of the shop', { size: z, weight: 650, color: PAPER });
      if (!rows.length) p.word('b0', X + w / 2, y0 + rh * .75, s.plan === 'guess' ? 'nothing seen yet' : 'no key', { size: z, align: 'center' });
      rows.forEach((r, i) => { const y = y0 + i * (rh + g0), hit = x.fx.some((f) => f.k === 'find' && f.id === r.id), pale = !!r.pencil; p.cell('rw' + r.id, X + (S ? 6 : 12), y, w - (S ? 12 : 24), rh, '', { tint: pale ? [22, 34, 46] : [50, 72, 98], dash: pale ? 1 : 0, heat: hit ? 1 : 0, thick: pale ? 0 : S ? 2 : 4, r: S ? 4 : 6, a: pale ? .85 : 1 }); p.word('rk' + r.id, X + (S ? 13 : 24), y + rh / 2 + z * .36, s.plan === 'guess' ? `${r.who}, 50` : key4(r.key), { size: S ? z : 17, weight: 700, font: s.plan === 'guess' ? undefined : 'mono', color: hit ? PAPER : pale ? SUB : PAPER }); p.word('rs' + r.id, X + w - (S ? 13 : 24), y + rh / 2 + z * .36, pale ? 'in pencil' : r.state, { size: z, align: 'right', color: pale ? SUB : r.state === 'started' ? YELLOW : PAPER, weight: 600 }); });
      if (stroke) p.raw((g) => { const u = X + w * ease(stroke.u); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 1 - stroke.u * .7; g.drawImage(glow(YELLOW), u - 24, Y - 6, 48, h + 12); });
    }
    /* the money: four notes of 50. What the shop has taken lies in its till, and what should not be there is marked */
    function money(p, x, X, Y, w, h, gap) {
      const s = x.s, S = p.slim, z = small(p), o = last(x), group = x.auto ? o?.n ?? 0 : 0, pays = s.pays.filter((k) => !x.auto || k.o === group).slice(0, 4), want = x.want ?? 1, ph = (h - gap) / 2, flat = !S && ph < 90, nw = S ? Math.min(30, (w - 78) / 4 - 3) : flat ? Math.min(44, (w - 150) / 4 - 6) : Math.min(62, (w - 28) / 4 - 6), nh = S ? 21 : ph > 125 ? 48 : 34, g0 = S ? 3 : 7, bank = s.plan === 'bank', over = o && o.state === 'paid' && !s.work.length, firm = pays.filter((k) => !k.pencil).length, lack = over && firm < want, much = firm > want, all = 4 * nw + 3 * g0;
      const slot = (j, i) => [S || flat ? X + w - (S ? 7 : 14) - all + i * (nw + g0) : X + 14 + i * (nw + g0), S || flat ? Y + j * (ph + gap) + (ph - nh) / 2 - 1 : Y + j * (ph + gap) + ph - nh - 13]; p.plate('acc', X, Y, w, ph, { r: S ? 7 : 11, see: .66 }); p.plate('till', X, Y + ph + gap, w, ph, { r: S ? 7 : 11, see: .66, bad: much || lack ? 1 : 0 });
      const name = (k, y, t, r, c) => { p.word(k, X + (S ? 8 : 14), S ? y + ph / 2 + z * .36 : flat ? y + ph / 2 - 5 : y + 24, t, { size: z, weight: 650, color: PAPER }); if (!S && r) p.word(k + 'r', flat ? X + 14 : X + w - 14, flat ? y + ph / 2 + 18 : y + 24, r, { size: z, align: flat ? 'left' : 'right', color: c || SUB, weight: c ? 700 : 500 }); }; name('an', Y, bank ? 'The bank' : S ? 'Account' : 'Account', bank ? '' : `${200 - 50 * firm} left`); name('tn', Y + ph + gap, S ? 'Till' : 'Till of the shop', much ? `${50 * (firm - want)} too much` : lack ? 'nothing came in' : `${50 * firm}`, much || lack ? CORAL : null);
      if (bank && s.knows.length && !S) p.cell('kb', flat ? X + 12 : X + w - 92, flat ? Y + ph / 2 + 2 : Y + 7, 78, 24, key4(s.knows[0]), { font: 'mono', size: z, weight: 700, tint: [50, 72, 98], thick: 2, r: 5 });
      p.raw((g) => { for (let i = 0; i < 4; i++) for (const j of [0, 1]) { const [a, b] = slot(j, i); g.beginPath(); g.roundRect(a + .5, b + .5, nw - 1, nh - 1, 4); g.setLineDash([3, 4]); ink(g, 1, j && i < want ? css(lack && i >= firm ? CORAL : TEAL, lack && i >= firm ? 1 : .75) : 'rgba(125,137,148,.28)'); g.setLineDash([]); } });
      for (let i = 0; i < 4; i++) { const k = pays[3 - i], [a, b] = k ? slot(1, 3 - i) : slot(0, i), bad = k && 3 - i >= want; p.cell(`n${group}:${i}`, a, b, nw, nh, S && nw < 24 ? '' : '50', { tint: k?.pencil ? [26, 58, 56] : [36, 118, 104], dash: k?.pencil ? 1 : 0, bad: bad && !k.pencil ? 1 : 0, thick: k?.pencil ? 0 : S ? 2 : 3, r: 4, size: S ? 13.5 : 16, weight: 750, stiff: 120 }); }
    }
    const tallest = (n, S) => (n < 3 ? (S ? 43 : 72) : S ? 24 : 47), lineOf = (h, n) => Math.min(47, (h - 54) / n);
    /* time passes: a small clock whose hands run */
    function clock(p, c, x, y) { const r = p.slim ? 11 : 21, u = ease(c.u); p.raw((g) => { g.globalAlpha = Math.min(1, c.u * 6); g.translate(x, y); g.beginPath(); g.arc(0, 0, r, 0, 7); g.fillStyle = 'rgba(10,18,27,.95)'; g.fill(); ink(g, p.slim ? 1.8 : 2.6, css(YELLOW)); g.lineCap = 'round'; for (const [l, n, lw] of [[.78, 9, 1.9], [.5, .75, 2.8]]) { const a = u * n * Math.PI * 2 - Math.PI / 2; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * r * l, Math.sin(a) * r * l); ink(g, p.slim ? lw * .8 : lw, css(PAPER)); } }); p.word('clock', x, y + r + (p.slim ? 16 : 24), c.text, { size: p.slim ? 14 : 17, weight: 700, align: 'center', color: YELLOW, max: p.slim ? 98 : 190 }); }
    /* the last orders: how many notes each of them has cost */
    function row(p, x, y) {
      const { w, slim: S } = p, z = small(p), q = S ? 19 : 30, g = S ? 3 : 6, from = S ? 118 : 238, n = Math.floor((w - from - (S ? 6 : 24)) / (q + g)), now = x.s.orders.slice(-1).map((o) => ({ n: o.n, open: 1 })), prev = x.s.orders.slice(-2, -1).map((o) => ({ n: o.n, taken: x.s.taken(o) })), l = [...x.s.tally, ...prev, ...now].slice(-n); p.word('rn', S ? 7 : 24, y + q / 2 + z * .36, S ? 'Notes per order' : 'Notes taken for each order', { size: z, weight: 650, color: PAPER });
      l.forEach((o, i) => p.cell('or' + o.n, from + (n - l.length + i) * (q + g), y, q, q, o.open ? '' : String(o.taken), { ghost: o.open ? 1 : 0, bad: !o.open && o.taken !== 1 ? 1 : 0, tint: [44, 66, 88], thick: S ? 1 : 3, r: S ? 4 : 6, size: S ? 13.5 : 17, weight: 750 }));
    }

    function board(p, x) {
      const { w, h, slim: S } = p, s = x.s, low = x.auto ? (S ? 27 : 52) : 0, H = h - low, bare = s.plan === 'bare', wire = (a, b, y) => p.raw((g) => { for (const [lw, c] of [[S ? 5 : 8, 'rgba(5,10,15,.9)'], [S ? 2.4 : 3.6, '#2B4055']]) { g.beginPath(); g.moveTo(a, y); g.lineTo(b, y); ink(g, lw, c); } }), n = s.lines.filter((l) => l !== '[').length;
      if (S) {
        const up = H * .53, sx = 176, dw = 62, y1 = 8 + up * .3, y2 = 8 + up * .74; wire(6 + dw, sx, y1); wire(6 + dw, sx, y2); phone(p, x, 6, 7, dw, up - 2); works(p, x, sx, 7, w - sx - 6, Math.min(up, 24 + n * tallest(n, 1))); if (x.clock) clock(p, x.clock, (6 + dw + sx) / 2, 19);
        const y = up + 15, hh = H - y - 6; if (!bare) book(p, x, 6, y, 158, hh); money(p, x, bare ? 6 : 172, y, w - (bare ? 12 : 178), hh, 5); mail(p, x, { pay: [[96, y1], [150, y1]], say: [[150, y2], [96, y2]], ask: [[sx + 60, up - 4], [sx + 60, y + 18]], said: [[sx + 60, y + 18], [sx + 60, up - 4]] }, 54, 21); if (x.auto) row(p, x, h - 23);
        if (mode === 'break') spot = [{ id: 'tap', label: 'The phone: tap twice', x: 4, y: 5, w: dw + 4, h: up + 2 }, { id: 'cut', label: 'The wire: lose what is on it', x: 72, y: 10, w: sx - 76, h: up - 10 }, { id: 'plug', label: 'The shop: crash it now', x: sx, y: 7, w: w - sx - 6, h: up - 2 }]; return;
      }
      const flat = H < 370 && !bare, dw = 142, dh = Math.min(H - 44, 326), dx = 24, dy = (H - dh) / 2 - 3, tw = flat ? Math.min(340, w * .34) : w * (bare ? .34 : .308) - 22, tx = w - tw - 22, sx = w * (bare ? .37 : flat ? .335 : .378), sw = flat ? Math.min(272, tx - sx - 36) : w * (bare ? .255 : .272), sh = Math.min(H - 40, 58 + n * tallest(n)), sy = (H - sh) / 2, y1 = H / 2 - 46, y2 = H / 2 + 52; wire(dx + dw, sx, y1); wire(dx + dw, sx, y2);
      phone(p, x, dx, dy, dw, dh); works(p, x, sx, sy, sw, sh); const bh = flat ? clamp((H - 40) * .38, 100, 126) : 126, gap = flat ? 12 : 18, tall = Math.min(H - 60, 290), my = bare ? (H - tall) / 2 : 20 + bh + gap, mh = bare ? tall : H - my - 20; if (!bare) book(p, x, tx, 20, tw, bh); money(p, x, tx, my, tw, mh, gap); 
      if (x.clock) clock(p, x.clock, (dx + dw + sx) / 2, Math.max(36, y1 - 98)); const L = 92; mail(p, x, { pay: [[dx + dw + L / 2 + 4, y1], [sx - L / 2 - 4, y1]], say: [[sx - L / 2 - 4, y2], [dx + dw + L / 2 + 4, y2]], ask: [[sx + sw - 34, sy + 44 + 2.4 * lineOf(sh, n)], flat ? [tx + 51, my + (mh - gap) / 4 + 14] : [tx + tw - 53, my + 19]], said: [[tx + 20, my + 40], [sx + sw - 34, sy + 44 + 3.4 * lineOf(sh, n)]] }, L, 27); if (x.auto) row(p, x, h - 46);
      if (mode === 'break') spot = [{ id: 'tap', label: 'The phone: tap twice', x: dx - 4, y: dy - 4, w: dw + 8, h: dh + 8 }, { id: 'cut', label: 'The wire: lose what is on it', x: dx + dw + 8, y: y1 - 40, w: sx - dx - dw - 16, h: y2 - y1 + 80 }, { id: 'plug', label: 'The shop: crash it now', x: sx, y: sy, w: sw, h: sh }];
    }

    /* the front page: a letter comes back, gets lost, is sent again. Without a key a second note goes, with a key it stays */
    function tile(p, x) {
      const { w, h } = p, s = x.s, o = last(x), keyed = s.plan !== 'bare', sx = w * .5, y1 = 42, y2 = 68, pays = s.pays.slice(0, 4), tx = w - 72; phoneTile(p, x, 10, 22, 34, 68, o?.state ?? 'new'); p.raw((g) => { for (const y of [y1, y2]) for (const [lw, c] of [[4, 'rgba(5,10,15,.9)'], [2, '#2B4055']]) { g.beginPath(); g.moveTo(44, y); g.lineTo(sx - 22, y); ink(g, lw, c); } });
      unit(p, 'sh', 'app', sx, 60, { z: .62, act: s.work.length ? .9 : .15, pulse: s.work.length ? 1 : 0 }); if (keyed) { p.plate('bk', sx - 21, 88, 42, 18, { r: 3 }); for (const r of s.rows) { const hit = x.fx.some((f) => f.k === 'find'); p.bar('kr' + r.id, sx - 17, 92, 34, 10, { color: r.pencil ? [52, 66, 80] : hit ? YELLOW : [96, 128, 160], r: 2 }); } }
      for (const j of [0, 1]) p.plate('pl' + j, tx, 14 + j * 50, 62, 38, { r: 5, bad: j && pays.length > 1 ? 1 : 0 }); for (let i = 0; i < 4; i++) { const k = pays[3 - i], j = k ? 1 : 0, c = k ? 3 - i : i; p.cell(`n${s.plan}${i}`, tx + 6 + (c % 2) * 26, 19 + j * 50 + Math.floor(c / 2) * 15, 23, 12, '', { tint: [44, 146, 128], bad: k && 3 - i > 0 ? 1 : 0, thick: 2, r: 2.5, stiff: 120 }); }
      mail(p, x, { pay: [[56, y1], [sx - 34, y1]], say: [[sx - 34, y2], [56, y2]] }, 21, keyed ? 11 : 13);
    }
    function phoneTile(p, x, X, Y, w, h, state) { const tap = x.fx.find((f) => f.k === 'tap'); p.raw((g) => { g.fillStyle = '#3A4D60'; g.beginPath(); g.roundRect(X, Y, w, h, 7); g.fill(); g.fillStyle = '#0D1823'; g.beginPath(); g.roundRect(X + 2.5, Y + 2.5, w - 5, h - 5, 5); g.fill(); g.fillStyle = css(tap ? YELLOW : [58, 82, 108]); g.beginPath(); g.roundRect(X + 6, Y + 9, w - 12, 12, 3); g.fill(); }); sign(p, X + w / 2, Y + 42, 10.5, state); }
    return scene;
  },
};
