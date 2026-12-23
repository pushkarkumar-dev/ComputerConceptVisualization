/* Read your own writes. The log is a track: the leader runs in the middle, and every write climbs to copy A and falls to copy B as a light
   that takes as long as this copy is behind. Your comment is a flag on the track. On the left is the page you see: a reload is answered by
   one machine, with what it has at that moment. What happens is decided by run/sims/pages.js. */
import { createStory, played, proves, unit, badge, parcel, gauge, small } from '../kit.js';
import { clamp, ease, css, blend, arc, line, INK, PAPER, SUB, YELLOW, BLUE, TEAL, CORAL, GREY } from '../pen.js';
import { Pages, LEADER, day } from '../sims/pages.js';

const NAMES = ['Copy A', 'Copy B', 'Leader'], who = ['copy A', 'copy B', 'the leader'], short = (v) => (v % 1 ? v.toFixed(1) : String(v)), pct = (v) => `${Math.round(v * 100)}%`;
const TITLE = { laptop: 'Your page', phone: 'Your phone', mia: "Mia's page" };

/* ---------- the story ---------- */
function hear(x) {
  for (const l = x.sim.events; x.heard < l.length; x.heard++) { const e = l[x.heard]; if (e.kind === 'write') x.ring('step', e.who ? .6 : .12, e.who ? 'bright' : 'soft'); if (e.kind === 'copy') { x.hop = { ...x.hop, [e.i]: x.now }; if (e.own) x.ring('step', .9, 'bright'); } if (e.kind === 'ask') x.ring('hit'); if (e.kind === 'page') { x.flash = x.now; if (e.ok) x.ring('step', .75); else x.ring('no'); } if (e.kind === 'saved') x.flash = x.now; if (e.kind === 'stop') x.ring('off'); if (e.kind === 'start') x.ring('add'); }
}
const live = (x, dt) => { x.sim.step(dt); hear(x); };
/* the moment this is true, do that, once */
const once = (name, when, f) => (x, dt) => { live(x, dt); if (!x[name] && when(x.sim, x)) { x[name] = 1; f(x.sim, x); } };
const fresh = (o, more = {}) => ({ sim: new Pages(o), heard: 0, hop: {}, flash: -9, ...more });
const read = (n) => (x) => !x.sim.req && !x.sim.posting && x.sim.reads.length >= n, saved = (x) => !x.sim.posting && x.sim.account > 0;
/* your comment has been written a second ago: the beginning of the later chapters */
const posted = (o, more) => { const x = fresh(o, more); x.sim.run(1.6); x.sim.post(); x.sim.run(1.2); x.heard = x.sim.events.length; return x; };
const ends = new Map(), after = (c, i) => { const k = c * 10 + i; if (!ends.has(k)) { const y = createStory(CHAPTERS); y.follow(c, i, true); ends.set(k, y.x.sim); } return ends.get(k); }, lastRead = (s) => s.reads.at(-1);

const LAG = [6, 1.2];
const CHAPTERS = [
  { name: 'Gone after a reload', hook: 'You post a comment, you reload the page, and it is gone. Where is it?', start: () => fresh({ lag: LAG, last: 39 }), live, steps: [
    { t: 'One leader, two copies', s: 'Every write goes to the leader first. Two copies follow it, one closer than the other, and they answer the reloads.', secs: 3.2, is: (x) => x.sim.has(0) < x.sim.has(1) && x.sim.has(1) <= x.sim.last },
    { t: 'You post a comment', s: () => `The leader saves your comment as write number ${after(0, 1).account}, and you see it on your page.`, do: [[.3, (x) => x.sim.post()]], until: saved, is: (x) => x.sim.account > 0 && !x.sim.missing() },
    { t: 'You reload', key: 1, bad: 1, s: () => { const s = after(0, 2); return `The page without your comment. Copy A is at ${s.me.view.has}, and your comment is number ${s.account}.`; }, do: [[.3, (x) => x.sim.reload(0)]], until: read(1), is: (x) => x.sim.missing() && x.sim.me.view.from === 0,
      ask: { q: 'You reload the page, and this time copy A answers. What do you see?', options: [{ t: 'your comment, it was saved', no: 'The leader has it. Copy A can only show what has reached copy A.' }, 'the page without your comment', { t: 'an error', no: 'Copy A does not know that something is missing. It answers as always.' }], right: () => (after(0, 2).missing() ? 1 : 0) } },
    { t: 'You reload again', s: () => `Now copy B answers. It has ${after(0, 3).me.view.has}, so your comment is back. Each reload asks another copy.`, do: [[.3, (x) => x.sim.reload(1)]], until: read(2), is: (x) => !x.sim.missing() && x.sim.me.view.from === 1 && x.sim.me.view.has === after(0, 3).me.view.has },
    { t: 'It was only late', key: 1, s: () => `${LAG[0]} seconds after the leader, copy A has number ${after(0, 4).account}, too. Nothing was lost. You were too early.`, live: once('went', (s) => s.has(0) >= s.account, (s) => s.reload(0)), until: read(3), is: (x) => !x.sim.missing() && x.sim.me.view.from === 0 },
  ] },
  { name: 'Ask the leader', hook: 'The leader always has your comment. Why not ask the leader every time?', start: () => posted({ lag: LAG, last: 39, crowd: 9 }), live, steps: [
    { t: 'The leader has it', s: 'The leader has every write first. A reload that goes there always shows your comment.', do: [[.4, (x) => x.sim.reload(LEADER)]], secs: 2.4, until: read(1), is: (x) => !x.sim.missing() && x.sim.me.view.from === LEADER && x.sim.share(LEADER) === 0 },
    { t: 'If everybody did that', bad: 1, s: 'If all readers went there, the leader would answer everything. The copies would stand idle.', do: [[.2, (x) => { x.sim.all = true; }]], secs: 4.4, is: (x) => x.sim.share(LEADER) === 1 },
    { t: 'Only you, for 2 seconds', s: 'So only you go to the leader, and only for 2 seconds after your write. All others read from the copies.', do: [[.2, (x) => { x.sim.all = false; x.sim.rule = 'leader'; }], [.7, (x) => x.sim.post()]], live: once('soon', (s) => s.mine() > 0 && s.t - s.me.at > .55, (s) => s.reload()), until: (x) => !!x.soon && !x.sim.req && x.sim.mine() < .05, is: (x) => !x.sim.missing() && lastRead(x.sim).from === LEADER },
    { t: 'One second later', key: 1, bad: 1, s: () => `No comment. The 2 seconds are over, and copy A needs ${LAG[0]}. Two seconds were a guess.`, live: once('late', (s) => s.t - s.me.at >= 2.6, (s) => { s.turns = [0]; s.reload(); }), until: (x) => !!x.late && !x.sim.req, is: (x) => x.sim.missing() && x.sim.me.view.from === 0 && x.sim.t - x.sim.me.at < LAG[0],
      ask: { q: `3 seconds after your write you reload once more. Copy A is ${LAG[0]} seconds behind. What do you see?`, options: [{ t: 'your comment, you have seen it already', no: 'This copy does not know what another machine has shown you.' }, 'the page without your comment', { t: 'nothing until copy A is ready', no: 'Nobody told copy A that it has to wait for something.' }], right: () => (after(1, 3).missing() ? 1 : 0) } },
  ] },
  { name: 'Show your number', hook: 'Two seconds are a guess. How could a copy know that it is ready for you?', start: () => fresh({ lag: [6, 2.6], last: 39, rule: 'number' }), live, steps: [
    { t: 'Keep the number', s: () => `The leader answers: saved, number ${after(2, 0).account}. Your browser keeps this number.`, do: [[1.8, (x) => x.sim.post()]], until: saved, is: (x) => x.sim.me.n === x.sim.account },
    { t: 'Who may answer?', key: 1, s: () => { const s = after(2, 1); return `Copy B. It has ${s.me.view.has}, so your comment is in it. Copy A is at ${s.has(0)} and may not answer you yet.`; }, live: once('go', (s) => s.has(1) >= s.account, (s) => s.reload()), until: (x) => !!x.go && !x.sim.req, is: (x) => !x.sim.missing() && x.sim.me.view.from === 1 && x.sim.has(0) < x.sim.account && lastRead(x.sim).wait === 0,
      ask: { q: () => { const s = after(2, 1), v = s.me.view; return `Each reload now says: I need number ${s.account}. Copy A is at ${s.has(0)}, copy B at ${v.has}. Who may answer?`; }, options: [{ t: 'copy A', no: 'It has not reached your number. Its page would be without your comment.' }, 'copy B', { t: 'only the leader', no: 'The leader may, too. But copy B has your number, and that is enough.' }], right: () => { const s = after(2, 1); return s.me.view.from === 0 ? 0 : s.me.view.from === 1 ? 1 : 2; } } },
    { t: 'Too early', s: () => { const s = after(2, 2); return `You write and reload at once. No copy has ${s.account} yet. The reload waits ${lastRead(s).wait.toFixed(1)} seconds, or it goes to the leader.`; }, do: [[.3, (x) => x.sim.post()]], live: once('quick', (s, x) => s.account > (x.old ||= s.account) && !s.posting, (s) => s.reload()), until: (x) => !!x.quick && !x.sim.req, is: (x) => !x.sim.missing() && lastRead(x.sim).wait > .1 && x.sim.me.view.from !== LEADER },
  ] },
  { name: 'Your other device', hook: 'Your laptop knows the number. Now take your phone and open the same page.', start: () => posted({ lag: [9, 1.2], last: 39, rule: 'number' }), live, steps: [
    { t: 'On the phone', key: 1, bad: 1, s: () => `No. The number is in the browser of the laptop, and the phone cannot ask for it. Copy A is at ${after(3, 0).me.view.has}.`, do: [[.2, (x) => { x.sim.on = 'phone'; }], [.9, (x) => { x.sim.turns = [0]; x.sim.reload(); }]], until: read(1), is: (x) => x.sim.on === 'phone' && x.sim.missing() && x.sim.me.n === 0 && x.sim.me.view.from === 0,
      ask: { q: 'You open the page on your phone, with the same account, and copy A answers. Is your comment there?', options: [{ t: 'yes, it is the same account', no: 'Only your laptop knows the number. The phone does not ask for it.' }, 'no'], right: () => (after(3, 0).missing('phone') ? 1 : 0) } },
    { t: 'Keep it with your account', s: () => `Store the number with your account. Then every device can ask for ${after(3, 1).account}, and copy B answers.`, do: [[.3, (x) => { x.sim.rule = 'account'; }], [1, (x) => x.sim.reload()]], until: read(2), is: (x) => !x.sim.missing() && x.sim.on === 'phone' && x.sim.me.view.from === 1 },
    { t: 'What Mia sees', key: 1, s: () => `No, and that is allowed. You must see your own writes. Mia sees them when they reach her copy.`, do: [[.3, (x) => { x.sim.on = 'mia'; }], [.9, (x) => { x.sim.turns = [0]; x.sim.reload(); }]], until: read(3), is: (x) => x.sim.on === 'mia' && x.sim.missing() && x.sim.has(0) < x.sim.account,
      ask: { q: 'Mia opens the same page, and copy A answers. Does she see your comment?', options: [{ t: 'yes, everybody sees the same page', no: 'Copy A has not got it yet, and nobody promised it to Mia.' }, 'no, not yet'], right: () => (after(3, 2).missing('mia') ? 1 : 0) } },
  ] },
];
export const story = proves(CHAPTERS);

/* ---------- a small picture for the page: evening at a lake ---------- */
function photo(g, x, y, w, h, t, r) {
  g.save(); g.beginPath(); g.roundRect(x, y, w, h, r); g.clip(); const H = y + h * .63, sky = g.createLinearGradient(0, y, 0, H); sky.addColorStop(0, '#22395A'); sky.addColorStop(.6, '#6E6A86'); sky.addColorStop(1, '#D9A98A'); g.fillStyle = sky; g.fillRect(x, y, w, h);
  const sx = x + w * .66, sy = y + h * .47, sun = g.createRadialGradient(sx, sy, 1, sx, sy, h * .5); sun.addColorStop(0, 'rgba(255,232,196,.95)'); sun.addColorStop(.2, 'rgba(255,214,166,.7)'); sun.addColorStop(1, 'rgba(255,200,150,0)'); g.fillStyle = sun; g.fillRect(x, y, w, h);
  const hill = (c, pts) => { g.fillStyle = c; g.beginPath(); g.moveTo(x, H); pts.forEach(([u, v]) => g.lineTo(x + w * u, H - h * v)); g.lineTo(x + w, H); g.fill(); }; hill('#4A5873', [[0, .2], [.13, .36], [.24, .24], [.38, .47], [.55, .16], [.72, .3], [.86, .18], [1, .33]]); hill('#26384E', [[0, .3], [.1, .16], [.22, .22], [.36, .06], [.6, .02], [.8, .12], [.92, .06], [1, .15]]);
  const sea = g.createLinearGradient(0, H, 0, y + h); sea.addColorStop(0, '#8C7F8C'); sea.addColorStop(1, '#1C2F45'); g.fillStyle = sea; g.fillRect(x, H, w, h); for (let i = 0; i < 6; i++) { const q = i / 6, a = w * (.05 + .05 * q) * (1 + .35 * Math.sin(t * 1.6 + i * 1.9)); g.fillStyle = `rgba(255,220,180,${.55 - .07 * i})`; g.fillRect(sx - a + Math.sin(t + i) * 1.5, H + h * .37 * (q + .06), a * 2, Math.max(1, h * .013)); } g.restore();
}
const FACE = { Mia: [120, 150, 196], Tom: [110, 160, 150], Eva: [150, 132, 184], Leo: [128, 142, 158], Kim: [104, 146, 178], Sam: [142, 150, 128], You: YELLOW };

/* ---------- the scene ---------- */
const LAGS = [.2, .5, 1, 2, 3, 4, 6, 8, 12], secs = (n) => `${short(n)} s`, late = (n) => `${short(n)} s behind`;
export default {
  id: 'read-your-writes', rule: 'You must always see your own writes. Nobody else gets that promise.', made: 'A simulation. The copies are far behind here, so that you can watch it',
  create({ ring, mini }) {
    const st = createStory(CHAPTERS, { ring }); let v = {}, spot = [];
    /* Break it: you post every 8 seconds and reload every 2 */
    const busy = (x, dt) => { live(x, dt); const s = x.sim; if ((x.post -= dt) <= 0) { x.post = 8; if (s.on === 'mia') s.on = 'laptop'; s.post(); } if ((x.look -= dt) <= 0) { x.look = 2; if (!s.posting) s.reload(); } };
    const begin = () => st.open(fresh({ lag: [v.a, v.b], rule: v.rule, last: 39, jitter: .6 }, { free: 1, post: .6, look: 2.6 }), busy);
    if (mini) st.open(fresh({ lag: [4.5, 1.2], last: 39, gap: 1.1, way: .55 }, { free: 1, post: .3, look: 2.2 }), (x, dt) => { x.sim.turns = [x.sim.reads.length % 2]; busy(x, dt); });
    /* two minutes of this, without a picture */
    const long = new Map(), days = (o) => { const k = JSON.stringify(o); if (!long.has(k)) long.set(k, day(o)); return long.get(k); }, now = () => days({ lag: [v.a, v.b], rule: v.rule });
    /* a mission: you always get copy A. You post, and then you reload five times, one second apart */
    const TRY = (q) => fresh({ lag: [q.a, q.b], rule: 'same', last: 39, way: .3 }, { trial: q, pages: [] }), GO = (q) => ({ do: [[.4, (x) => x.sim.post()], ...(q.dies ? [[3.4, (x) => x.sim.stop(0)]] : []), ...[1, 2, 3, 4, 5].map((k) => [.7 + k, (x) => x.sim.reload()])], live: (x, dt) => { const n = x.sim.reads.length; live(x, dt); if (x.sim.reads.length > n) x.pages.push(!x.sim.missing()); }, until: (x) => x.pages.length === 5, secs: 6 }), outcome = (q) => played(TRY(q), GO(q)).pages;

    const scene = {
      chapters: st.chapters, follow: st.follow, tick: st.tick, get rest() { return st.rest; }, close: 'You see your own writes now. When does everybody else see them, and in which order?',
      facts() { const s = st.x.sim; return [['Your comment', !s.account ? 'not posted yet' : s.on === 'mia' ? (s.me.view ? (s.missing() ? 'not here yet' : 'on the page') : 'loading') : !s.me.view ? 'loading' : s.missing() ? 'missing' : 'on the page'], ['Copy A is behind by', `${s.last - s.has(0)} ${s.last - s.has(0) === 1 ? 'write' : 'writes'}`]]; },

      lead: 'You post every 8 seconds and reload every 2. Decide who may answer you, and how late the copies are.',
      knobs: [
        { kind: 'dial', id: 'a', name: 'Copy A', value: 6, list: LAGS, show: late }, { kind: 'dial', id: 'b', name: 'Copy B', value: 1, list: LAGS, show: late },
        { kind: 'pick', id: 'rule', name: 'Who may answer you?', value: 'any', options: [['any', 'any copy'], ['leader', 'leader for 2 s'], ['same', 'always copy A'], ['number', 'who has my number']] },
        { kind: 'do', id: 'phone', head: 'Change something', name: 'Take the other device', what: 'laptop or phone, the same account' }, { kind: 'do', id: 'A', name: 'Copy A fails', what: 'press again to repair it' },
      ],
      free(x) { v = { ...x }; begin(); }, set(x, id) { v = { ...x }; const s = st.x?.sim; if (id === '*' || !st.x?.free) { begin(); return; } s.copies[0].lag = v.a; s.copies[1].lag = v.b; if (id === 'rule') { s.rule = v.rule; st.x.look = Math.min(st.x.look, .3); } },
      press(id) {
        const s = st.x.sim; if (id === 'phone') { s.on = s.on === 'phone' ? 'laptop' : 'phone'; if (!s.req) st.x.look = .2; return undefined; } if (id === 'page') { s.reload(); return undefined; } const i = id === 'A' ? 0 : id === 'B' ? 1 : -1; if (i < 0) return undefined; if (s.copies[i].up) s.stop(i); else s.start(i); return undefined;
      },
      tell() {
        const s = st.x.sim, off = s.copies.filter((c) => !c.up), d = now(), A = secs(v.a), fix = ['Ask who has my number', (q) => q.put('rule', 'number')];
        if (off.length === 2) return { text: 'Both copies are off. The leader answers every reload, and nothing is missing.', acts: [['Repair the copies', () => off.forEach((c) => s.start(c.i))]] };
        if (off.length) return { text: `${NAMES[off[0].i]} is off, so ${who[1 - off[0].i]} answers all reloads. It is ${secs(s.copies[1 - off[0].i].lag)} behind${v.rule === 'same' ? ', and your own copy is gone' : ''}.`, bad: v.rule === 'same' ? 1 : 0, acts: [['Repair it', () => s.start(off[0].i)]] };
        if (s.on === 'phone' && v.rule === 'number' && !s.me.n) return { text: 'The phone does not know the number of your last write. It takes any copy, and your comment can be missing.', bad: 1, acts: [['Back to the laptop', () => { s.on = 'laptop'; }]] };
        const miss = `**${d.miss} of ${d.reads} pages come without your comment** in two minutes.`;
        if (v.rule === 'any') return { text: `${miss} Both copies take turns.`, bad: d.miss > 10 ? 1 : 0, acts: [fix, ['Leader for 2 seconds', (q) => q.put('rule', 'leader')]] };
        if (v.rule === 'leader') return { text: d.miss ? `${miss} A copy that is more than 2 s behind breaks this rule.` : `Your comment is always there, because no copy is more than 2 s behind. The leader answers ${d.leader} of ${d.reads} reloads.`, bad: d.miss > 10 ? 1 : 0, acts: d.miss ? [fix] : [['Slow copy A down', (q) => q.put('a', 6)]] };
        if (v.rule === 'same') return { text: `${miss} The page never jumps back, but copy A is ${A} behind.`, bad: d.miss > 10 ? 1 : 0, acts: [fix, ['Copy A fails', () => s.stop(0)]] };
        return d.wait > 1 ? { text: `Your comment is always there, but a reload waits **${d.wait.toFixed(1)} seconds**, until one copy has your number. The leader could answer sooner.`, bad: 1, acts: [['Copy B catches up', (q) => q.put('b', .5)]] } : { text: `Your comment is on all ${d.reads} pages. A reload that comes too early waits: ${d.wait < .05 ? 'less than 0.1' : d.wait.toFixed(1)} s on average.`, acts: [['Slow both copies down', (q) => { q.put('a', 8); q.put('b', 8); }], ['Take the phone', () => { s.on = 'phone'; st.x.look = .2; }]] };
      },
      meters() { const d = now(); return [['Without your comment', `${d.miss} of ${d.reads}`, d.miss > 10], ['Jumps back in time', d.back, d.back > 10], v.rule === 'number' ? ['A reload waits', `${d.wait < .05 && d.wait > 0 ? '< 0.1' : d.wait.toFixed(1)} s`, d.wait > 1] : ['At the leader', `${d.leader} of ${d.reads}`]]; },
      spots: () => spot,

      mission: {
        name: 'Always the same copy', say: 'The page must not jump back and forth, so every user gets one copy for good.', tempt: 'You always read from **copy A**, and nobody else answers you. So nothing can disappear any more: what you have written, you will see.', goal: 'Find a case where one of your five reloads comes without your comment.',
        knobs: [{ kind: 'dial', id: 'a', name: 'Copy A is behind by', value: .5, list: LAGS, show: secs }, { kind: 'dial', id: 'b', name: 'Copy B is behind by', value: 1, list: LAGS, show: secs }, { kind: 'pick', id: 'dies', name: 'Copy A', value: 0, options: [[0, 'stays alive'], [1, 'dies after two reloads']] }],
        check(q) { const l = outcome(q), miss = l.filter((ok) => !ok).length; if (!miss) return { ok: 'same', said: 'All five pages have your comment. The copy that answered was fast enough.' }; const gone = l.findIndex((ok, i) => !ok && l[i - 1]); return { ok: 'broken', said: gone > 0 ? `It was there, and at reload ${gone + 1} it is gone. Copy A is dead, and copy B is ${secs(q.b)} behind.` : `${miss === 5 ? 'All five pages come' : miss === 1 ? 'The first page comes' : `The first ${['', '', 'two', 'three', 'four'][miss]} pages come`} without your comment. Copy A is ${secs(q.a)} behind the leader.` }; },
        watch: (q) => `You post, then you reload five times, one second apart. Copy A is ${secs(q.a)} behind${q.dies ? ' and dies after two reloads' : ''}.`,
        hint: 'You write to the leader. How long does copy A take until it has that write?',
        why: 'One copy for each user stops the page from jumping back while that copy lives. That is another promise, called monotonic reads. Your write went to the leader, and your copy can be behind it. To see your own writes, ask for your number.', breaks: { a: 8 },
      },
      stand(q) { st.open(TRY(q), () => {}); }, trial(q, instant) { st.play(TRY(q), GO(q), instant); },
      draw,
    };

    function draw(p) {
      const x = st.x; if (!x) return; const s = x.sim, S = p.slim, M = p.mini, sm = small(p), dev = s.on, own = (n) => s.log.get(n)?.who === 'You';
      /* the page on the left, the track on the right: copy A above the leader, copy B below it */
      const colW = M ? 62 : S ? 124 : clamp(p.w * .3, 248, 300), px0 = M ? 8 : S ? 5 : 14, py = M ? 8 : S ? 6 : 14, ph = p.h - py * 2, thin = dev === 'phone', pw = M || S ? colW : thin ? 186 : colW, px = px0 + (colW - pw) / 2;
      const left = px0 + colW + (M ? 9 : S ? 8 : 20), nameW = M || S ? 0 : 104, X0 = left + nameW, X1 = p.w - (M ? 5 : S ? 4 : 12), step = M ? 17 : S ? 26 : 48, tw = step - (M ? 3 : S ? 3 : 6), th = M ? 8 : S ? 22 : 33, N = Math.floor((X1 - X0 - step * .3) / step), head = X1 - step * (M ? 1.1 : S ? 1.06 : 1.3), X = (n) => head - (s.last - n) * step, first = s.last - N + 1;
      const bottom = p.h - (M ? 9 : S ? 8 : 24) - th, top = M ? 27 : S ? 47 : 100, Y = { 0: top, [LEADER]: (top + bottom) / 2, 1: bottom }, rows = [0, LEADER, 1], z = M ? .27 : S ? .4 : .74, tx = (i, n) => p.at(`t${i}:${n}`)?.x ?? X(n);

      /* the flag of your newest comment stands in all three lanes */
      const flag = s.account, fx = flag ? tx(LEADER, flag) + tw / 2 : 0, seen = flag && flag >= first; if (seen) p.raw((g) => { const y0 = M ? 5 : S ? 7 : 17, H = M ? 7 : S ? 13 : 21, W = M ? 11 : S ? 19 : 31; g.strokeStyle = css(YELLOW, .85); g.lineWidth = M ? 1.2 : 2; g.beginPath(); g.moveTo(fx, y0); g.lineTo(fx, bottom); g.stroke(); g.fillStyle = css(YELLOW); g.beginPath(); g.moveTo(fx, y0); for (let k = 0; k <= 8; k++) g.lineTo(fx + W * k / 8, y0 + Math.sin(k * .8 - p.t * 5) * (M ? .7 : 1.8) * k / 8); for (let k = 8; k >= 0; k--) g.lineTo(fx + W * k / 8, y0 + H + Math.sin(k * .8 - p.t * 5) * (M ? .7 : 1.8) * k / 8); g.fill(); });
      if (seen && !M) { const t = S ? String(flag) : `your comment, ${flag}`, w = p.text(t, sm, 650), r = fx + (S ? 25 : 39), side = s.crowd ? fx - w < left : r + w < p.w - 4; p.word('flag', side ? r : fx - 8, S ? 19 : 33, t, { size: sm, weight: 650, color: YELLOW, align: side ? 'left' : 'right', stiff: 3000 }); }

      /* the lanes: one tile for each write, lit where the machine has it */
      for (const i of rows) {
        const has = s.has(i), up = s.up(i); p.raw((g) => { g.fillStyle = 'rgba(6,11,17,.45)'; g.beginPath(); g.roundRect(X0 - 4, Y[i] - 4, X1 - X0 + 4, th + (M ? 8 : 12), M ? 4 : 8); g.fill(); });
        for (let n = first; n <= s.last; n++) { const got = n <= has, mine = own(n); p.cell(`t${i}:${n}`, X(n), Y[i], tw, th, M ? '' : n, { ghost: got ? 0 : 1, tint: got ? (mine ? null : [36, 55, 75]) : mine ? YELLOW : [110, 130, 150], warm: got && mine && up ? 1 : 0, dim: up ? 0 : .9, size: S ? 14 : 16, thick: M ? 2 : 4, r: M ? 2 : 5, stiff: 150, from: { x: X(n) + step * (i === LEADER ? 1.4 : 1) } }); }
      }
      /* writes on their way to the copies: as far as they really are */
      for (const c of s.copies) for (const f of c.fly) { if (f.n < first || !c.up) continue; const a = tx(LEADER, f.n) + tw / 2, up = c.i === 0, path = line([a, up ? Y[LEADER] - 4 : Y[LEADER] + th + 6], [a, up ? Y[0] + th + 6 : Y[1] - 4]); p.comet(path, clamp(f.u), own(f.n) ? YELLOW : BLUE, { r: M ? 4 : S ? 6 : own(f.n) ? 12 : 9, tail: .2 }); }
      /* the machines stand on the last write they have */
      const at = {}; for (const i of rows) {
        const has = s.has(i), up = s.up(i), mx = Math.max(X0 + 41 * z, X(has) + tw / 2), my = Y[i] - (M ? 5 : S ? 6 : 12), q = s.req, touched = q && q.to === i && q.state === 'there', hop = Math.max(0, 1 - (x.now - (x.hop[i] ?? -9)) * 3.4), load = s.crowd ? s.share(i) : 0;
        unit(p, 'm' + i, 'db', mx, my, { z, act: up ? .35 + load * .6 : 0, pulse: Math.max(hop * .5, touched ? .8 : 0), hot: load > .8 ? .8 : 0, off: up ? 0 : 1, on: touched ? 1 : 0 }); const c = p.at('um' + i); at[i] = [c?.x ?? mx, (c?.y ?? my) - 20 * z];
        if (M) continue; const how = i === LEADER ? '' : up ? late(s.copies[i].lag) : 'off', sub = s.crowd ? `${pct(load)} of reads` : how, col = !up || (s.crowd && load > .8) ? CORAL : SUB;
        if (S) { const t = s.crowd ? `${NAMES[i]}, ${pct(load)}` : up ? NAMES[i] : `${NAMES[i]}, off`, w = p.text(t, sm, 650), right = mx - 41 * z < X0 + w + 8; p.word('n' + i, right ? X1 : X0 - 1, Y[i] - 9, t, { size: sm, weight: 650, color: !up || (s.crowd && load > .8) ? CORAL : PAPER, align: right ? 'right' : 'left', stiff: 500 }); }
        else { p.word('n' + i, left, Y[i] + 6, NAMES[i], { size: 16.5, weight: 650, color: up ? PAPER : GREY }); p.word('h' + i, left, Y[i] + 26, s.crowd || i !== LEADER ? sub : `at ${has}`, { size: sm, color: col, max: nameW - 8 }); if (s.crowd) gauge(p, 'g' + i, left, Y[i] + 35, 84, 6, load, { color: BLUE, bad: load > .8 ? 1 : 0 }); }
      }
      /* the reloads of everybody else, from outside */
      for (const d of s.dots) { const to = at[d.to]; p.comet(arc([p.w + 6, to[1] - (S ? 16 : 34)], to, -6), ease(d.u), [176, 196, 216], { r: S ? 4 : 6, tail: .3 }); } if (s.crowd && !M && !S) p.word('crowd', X1, Y[0] - 62, 'other readers', { size: sm, align: 'right' });

      /* the page */
      const k = 'p' + dev, q = s.req?.on === dev ? s.req : null, view = s.me.view, gone = s.missing(), flash = clamp(1 - (x.now - x.flash) * 2.2), mia = dev === 'mia', bh = M ? 0 : S ? 24 : 31, port = [px + pw, py + (M ? 14 : bh / 2)];
      p.plate(k, px, py, pw, ph, { fill: [19, 30, 42], see: .97, r: M ? 6 : thin ? 20 : 11, bad: gone && !mia ? 1 : 0, warm: q && !gone ? .35 : 0 }); const at0 = p.at(k), ax = at0?.x ?? px;
      if (!M) { p.bar(k + 'b', px + 1.5, py + 1.5, pw - 3, bh, { color: [30, 45, 61], r: thin ? 18 : 9 }); p.word(k + 't', px + (thin ? 16 : S ? 8 : 13), py + bh / 2 + sm * .37, TITLE[dev], { size: sm, weight: 650, color: PAPER, max: pw - 40 });
        p.raw((g) => { const cx = ax + pw - (S ? 14 : 19), cy = py + bh / 2 + 1, r = S ? 5 : 6.5, a = q ? p.t * 7 : 0; g.translate(cx, cy); g.rotate(a); g.strokeStyle = css(q ? YELLOW : SUB); g.fillStyle = g.strokeStyle; g.lineWidth = 2; g.beginPath(); g.arc(0, 0, r, .5, 5.4); g.stroke(); g.beginPath(); g.moveTo(r + 3.4, -r * .5 - 2.8); g.lineTo(r - 3.6, -r * .5 - 3.2); g.lineTo(r + .8, -r * .5 + 3); g.fill(); }); }
      const pad = M ? 5 : S ? 6 : 12, iw = pw - pad * 2, iy = py + bh + (M ? 5 : S ? 5 : 9), ih = M ? 26 : S ? 40 : thin ? 78 : clamp(p.h * .235, 88, 124); p.raw((g) => { photo(g, ax + pad, iy, iw, ih, p.t, M ? 3 : 7); if (flash > 0 && view) { g.fillStyle = `rgba(236,238,239,${flash * .28})`; g.beginPath(); g.roundRect(ax + 2, py + bh + 2, pw - 4, ph - bh - 4, 8); g.fill(); } });
      const ticket = !M && !mia && ['number', 'account'].includes(s.rule), rh = M ? 9 : S ? 25 : 33, y0 = iy + ih + (M ? 6 : S ? 6 : 12), foot = M ? 0 : (S ? 21 : 29) + (ticket ? (S ? 25 : 36) : 0), room = Math.max(1, Math.floor((py + ph - foot - y0) / rh)), hole = gone ? 1 : 0, avatar = M ? 3 : S ? 9.5 : 12;
      if (hole) { const Y1 = y0; if (M) p.cell(k + 'hole', px + pad, Y1, iw, rh - 2, '', { ghost: 1, tint: CORAL, r: 2 }); else p.cell(k + 'hole', px + pad, Y1 + 1, iw, rh - 5, S ? `no ${s.account}` : `number ${s.account} is not here`, { ghost: 1, tint: CORAL, color: mia ? SUB : blend(CORAL, [255, 255, 255], .2), size: sm, r: 6 }); }
      (view?.list || []).slice(0, Math.max(0, room - hole)).forEach((e, i) => {
        const Y1 = y0 + (i + hole) * rh, you = e.who === 'You', from = { y: Y1 - rh * .8 }; if (you && s.log.get(e.n)) p.bar(`${k}y${e.n}`, px + pad - 2, Y1, iw + 4, rh - (M ? 2 : 4), { color: M ? YELLOW : [74, 62, 22], r: M ? 2 : 6, from }); if (M) { if (!you) p.bar(`${k}m${e.n}`, px + pad, Y1, iw * (.6 + .4 * ((e.n * 7) % 5) / 5), rh - 3, { color: [74, 92, 112], r: 2, from }); return; }
        p.disc(`${k}a${e.n}`, px + pad + avatar + 2, Y1 + (rh - 4) / 2, avatar, you ? '' : e.who[0], { tint: FACE[e.who], size: S ? 13 : 13.5, thick: 0, from }); p.word(`${k}w${e.n}`, px + pad + avatar * 2 + (S ? 7 : 11), Y1 + (rh - 4) / 2 + sm * .36, e.text, { size: sm, color: PAPER, weight: you ? 650 : 500, max: iw - avatar * 2 - (S || thin ? 8 : 44), from }); if (!S && !thin) p.word(`${k}#${e.n}`, px + pw - pad - 4, Y1 + (rh - 4) / 2 + sm * .36, String(e.n), { size: 13.5, align: 'right', color: you ? YELLOW : [138, 151, 164], from });
      });
      if (!M) {
        const f = view ? (view.from === LEADER ? (S ? `leader, ${view.has}` : `from the leader, at ${view.has}`) : S ? `${who[view.from]}, ${view.has}` : `from ${who[view.from]}, at ${view.has}`) : 'loading'; p.word(k + 'f', px + pw / 2, py + ph - (S ? 7 : 11), f, { size: sm, align: 'center', weight: 600, color: gone && !mia ? CORAL : SUB, max: pw - 14 });
        if (ticket) { const n = s.ticket(), t = n ? `${s.rule === 'account' ? 'account' : S ? 'mine' : 'my number'}: ${n}` : S ? 'no number' : 'no number here'; p.cell(k + 'k', px + pad, py + ph - (S ? 45 : 60), iw, S ? 20 : 27, t, { warm: n ? 1 : 0, dim: n ? 0 : .4, size: sm, weight: 700, r: 6, thick: 3 }); }
      }

      /* a comment on its way to the leader, a reload on its way to a machine, and what comes back */
      const go = (k2, to, u, back, label, o) => parcel(p, arc(back ? at[to] : port, back ? port : at[to], (to === 1 ? 1 : -1) * (M ? 3 : S ? 6 : 14)), u, label, o), w = s.posting; if (w && w.on === dev) go('w', LEADER, w.u, w.back, w.back ? `saved as ${w.n}` : S ? 'comment' : `"${w.text}"`, { tint: YELLOW });
      if (q) { const bad = q.shot && q.shot.has < s.account && s.account > 0; if (q.state === 'there') { if (!M) badge(p, S ? 'waits' : `waits for ${q.need}`, at[q.to][0], at[q.to][1] - (S ? 24 : 40), { back: YELLOW }); } else go('q', q.to, q.u, q.state === 'coming', q.state === 'going' ? (q.need ? `needs ${q.need}` : 'reload') : S ? `at ${q.shot.has}` : `page at ${q.shot.has}`, { tint: q.state === 'going' ? BLUE : TEAL, bad: bad && !mia ? 1 : 0 }); }
      if (x.trial && !M) { const r = S ? 6 : 9; x.pages.forEach((ok, i) => p.disc('five' + i, (S ? X0 + 8 : left + 12) + i * r * 2.6, S ? 14 : 28, r, '', { tint: ok ? TEAL : CORAL, thick: 0 })); if (!S && !x.pages.length) p.word('fiveW', left, 33, 'five reloads', { size: sm }); }
      spot = M || !x.free ? [] : [{ id: 'page', label: 'Reload the page', x: px, y: py, w: pw, h: ph }, ...[0, 1].map((i) => ({ id: 'AB'[i], label: `${NAMES[i]}: switch it ${s.up(i) ? 'off' : 'on'}`, x: clamp(at[i][0] - 32 * z, 0, p.w - 64 * z), y: Math.max(0, at[i][1] - 34 * z), w: 64 * z, h: 72 * z }))];
    }
    return scene;
  },
};
