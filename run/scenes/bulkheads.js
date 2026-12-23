/* Bulkheads: a server as a ship. Its 60 threads are places in the hull, and every call stands on one of them until its answer is there.
   Calls to a slow neighbour stay, and the ship goes down. Walls keep them in one room. The calls are simulated in run/sims/ship.js. */
import { createStory, proves, small } from '../kit.js';
import { clamp, lerp, ease, css, blend, count, PAPER, SUB, YELLOW, BLUE, CORAL } from '../pen.js';
import { Ship, PLACES, HATCH, erlang } from '../sims/ship.js';

const N = ['A', 'B', 'C'], TINT = [[34, 142, 130], [128, 100, 206], [52, 118, 190]], FAST = .1, SLOW = 30, pct = (n) => (n === null ? 'no answer yet' : `${Math.round(n * 100)}%`), secs = (n) => `${Math.round(n * 10) / 10}`;
/* the ship runs from one moment of its clock to another one, while somebody watches for so many seconds */
const go = (to, time, first) => ({ secs: .3, do: [[0, (x) => { x.from = x.s.t; x.u = 0; first?.(x); }]], live: (x, dt) => { x.u = Math.min(1, x.u + dt / time); x.s.to(x.u >= 1 ? to : lerp(x.from, to, x.u)); bell(x); }, until: (x) => x.u >= 1 });
/* one short sound for every refusal, and a low one when the ship is full */
const bell = (x) => { const s = x.s, no = s.sum[0].no + s.sum[1].no + s.sum[2].no, full = s.held() >= PLACES; if (full && !(x.t < x.full)) x.ring('no'); else if (no > (x.heard || 0) && x.t > (x.quiet || 0)) { x.ring('step', .1, 'soft'); x.quiet = x.t + .3; } else if (x.t > (x.tick || 0)) { x.ring('step', .35 + .5 * s.held() / PLACES, 'soft'); x.tick = x.t + .8; } if (full) x.full = x.t + 3; x.heard = no; };
const slow = (k = 1) => [0, 1, 2].map((i) => (i === k ? SLOW : FAST)), empty = (s) => PLACES - s.held();

/* what the questions ask: the program lets the ship sail and looks */
const sink = (o, from) => { const s = new Ship(o).to(from).set({ time: slow() }); while (s.first[0] === null && s.t < 60) s.run(.05); return s.first[0] - from; }, FIRST = sink({ seed: 1 }, 2);
const crowd = (room) => { const s = new Ship({ rate: [300, 20, 20], room }).to(30); return s.sum[0].no / s.sum[0].came; }, near = (n, list) => list.reduce((b, y, i) => (Math.abs(y - n) < Math.abs(list[b] - n) ? i : b), 0);

const CHAPTERS = [
  { name: 'One hull, no walls', hook: 'One server and three neighbours. One of them gets slow. What happens to the other two?', start: () => ({ s: new Ship({ seed: 1 }), facts: 'use' }), steps: [
    { t: 'Sixty places', s: 'A server has 60 threads. It calls A, B and C, 20 times a second each, and an answer takes 0.1 seconds.', ...go(2, 4), is: (x) => x.s.held() < 14 && x.s.share([0, 1, 2]) === 1 },
    { t: 'B gets slow', bad: 1, s: 'Now B takes 30 seconds. Its calls stay in their places, and 20 new ones come every second.', ...go(3.4, 4.5, (x) => x.s.set({ time: slow() })), is: (x) => x.s.held(1) > 20 && x.s.share([0, 2]) === 1 },
    { t: 'The first no for A', key: 1, bad: 1, s: () => `After about ${Math.round(FIRST)} seconds. B stands on nearly all 60 places, and a call to A finds none.`, ...go(Math.ceil(FIRST * 10 + 23) / 10, 4), is: (x) => x.s.first[0] !== null && x.s.held(1) > 50 && Math.round(FIRST) === 3,
      ask: { q: 'A is as fast as ever. When does a call to A hear no for the first time?', options: [{ t: 'Never, A is fast', no: 'A is. But a call to A needs a place too.' }, { t: 'After about 3 seconds' }, { t: 'After 30 seconds', no: 'Count the places: B takes 20 a second.' }], right: () => (FIRST < 10 ? 1 : FIRST < 60 ? 2 : 0) } },
    { t: 'The whole ship', bad: 1, s: 'A and C are as fast as before, and nobody can reach them. One slow neighbour has sunk the whole ship.', ...go(8, 5), is: (x) => x.s.share([0, 2]) === 0 && empty(x.s) === 0 },
  ] },
  { name: 'Walls in the hull', hook: 'Ships have walls inside. What would they be in a server?', start: () => ({ s: new Ship({ room: 20, seed: 1 }), facts: 'use' }), steps: [
    { t: 'Three rooms', s: 'Now there are walls. Each neighbour gets 20 places of its own, and no call may stand in another room.', ...go(2, 4), is: (x) => x.s.open === 60 && x.s.share([0, 1, 2]) === 1 },
    { t: 'B gets slow again', key: 1, s: 'B fills its own room, and that is all. Calls to A and C do not even notice.', ...go(5.5, 6, (x) => x.s.set({ time: slow() })), is: (x) => x.s.held(1) === 20 && x.s.share([0, 2]) === 1 && x.s.first[0] === null },
    { t: 'A quick no', s: 'The next calls to B hear no at once. The page can leave that part out, and still show the rest.', ...go(7.5, 4), is: (x) => x.s.share(1) === 0 && x.s.share([0, 2]) === 1 },
    { t: 'Let go after half a second', key: 1, s: 'About 10. That is 20 calls a second, times half a second. The room does not even get full any more.', ...go(12, 6, (x) => x.s.set({ timeout: .5 })), is: (x) => Math.abs(x.s.held(1) - 10) < 4 && x.s.rate[1] * x.s.timeout === 10,
      ask: { q: 'B is still slow, but now every call gives up after **half a second**. How many of its 20 places does B hold then?', options: [{ t: 'All 20', no: 'They are free again sooner than new calls fill them.' }, { t: 'About 10' }, { t: 'About 2', no: 'That is for a call of 0.1 seconds.' }], right: () => { const s = new Ship({ room: 20, time: slow(), timeout: .5 }).to(5); let n = 0; for (let i = 0; i < 100; i++) n += s.run(.1).held(1) / 100; return near(n, [20, 10, 2]); } } },
  ] },
  { name: 'What walls cost', hook: 'Walls have a price. You pay it on a busy day.', start: () => ({ s: new Ship({ room: 20, seed: 2 }).to(1), facts: 'sale' }), steps: [
    { t: 'A sale', s: 'Nobody is slow today. But there is a sale, and 300 calls a second go to A. They need 30 places.', ...go(2.2, 5, (x) => x.s.set({ rate: [300, 20, 20] })), is: (x) => x.s.rate[0] * x.s.time[0] === 30 && x.s.held(0) > 15 },
    { t: 'Full and empty', bad: 1, s: 'A has a room for 20. So 4 of 10 calls to A hear no, and next door more than 30 places stand empty.', ...go(3.4, 5), is: (x) => Math.abs(x.s.share(0) - .62) < .06 && Math.round(erlang(30, 20) * 10) === 4 && 40 - x.s.held(1) - x.s.held(2) > 30 },
    { t: 'The same day without walls', key: 1, s: 'None. A takes about 30 places, and B and C take 4. The ship has 60, so there is room for all.', ...go(5, 6, (x) => x.s.set({ room: 0 })), is: (x) => x.s.share(0) === 1 && erlang(34, 60) < .001,
      ask: { q: 'The same rush, but **without** walls. How many of the calls to A hear no?', options: [{ t: '4 of 10, as before', no: 'Now A may also use the empty places.' }, { t: '1 of 10', no: 'Count: 30 for A, 4 for B and C, and 60 in all.' }, { t: 'None' }], right: () => near(crowd(0), [.4, .1, 0]) } },
    { t: 'So why build walls?', key: 1, bad: 1, s: 'Now B gets slow as well. It takes one place after the other, and A has fewer left than the 20 it had with walls.', ...go(11, 6.5, (x) => x.s.set({ time: slow() })), is: (x) => x.s.held(0) < 16 && x.s.held(1) > 40 && x.s.share(0) < .5 },
  ] },
  { name: 'How big is a room?', hook: 'Rooms that are too big cost threads. Rooms that are too small say no. What is right?', start: () => ({ s: new Ship({ room: 20, seed: 6 }), facts: 'small', at: [0, 0] }), steps: [
    { t: 'Two on average', s: 'Little’s law: 20 calls a second, times 0.1 seconds. So 2 calls to A are inside, on average.', ...go(3, 4.5), is: (x) => x.s.rate[0] * x.s.time[0] === 2 },
    { t: 'A room for two', key: 1, bad: 1, s: 'No, 4 of 10 calls hear no. They come by chance, and sometimes four or five want to be inside at once.', ...go(43, 7, (x) => { x.s.set({ room: 2 }); x.at = [x.s.sum[0].came, x.s.sum[0].no]; }), is: (x) => Math.abs((x.s.sum[0].no - x.at[1]) / (x.s.sum[0].came - x.at[0]) - .4) < .05 && Math.abs(erlang(2, 2) - .4) < 1e-9,
      ask: { q: 'So we build rooms with 2 places each. Is that enough?', options: [{ t: 'Yes, that is what the law says', no: 'The law gives the average, and not the crowd.' }, { t: 'Nearly, 1 of 20 hears no', no: 'It is far worse. Calls do not queue up nicely.' }, { t: 'No, 4 of 10 hear no' }], right: () => near(erlang(2, 2), [0, .05, .4]) } },
    { t: 'Some room for a crowd', key: 1, s: 'With 8 places, fewer than 1 in 1,000 hear no. Take the busiest second and a slow answer, and add a little.', ...go(83, 6.5, (x) => { x.s.set({ room: 8 }); x.at = [x.s.sum[0].came, x.s.sum[0].no]; }), is: (x) => erlang(2, 8) < .001 && x.s.sum[0].no - x.at[1] < 4 },
    { t: 'Small rooms, strong walls', s: 'Three rooms of 8 need only 24 threads, and not 60. And when B gets slow, it cannot hold more than 8.', ...go(87, 5, (x) => { x.s.set({ time: slow() }); x.facts = 'use'; }), is: (x) => x.s.held(1) === 8 && x.s.open === 24 && x.s.share([0, 2]) > .97 },
  ] },
];
export const story = proves(CHAPTERS);

/* ---------- mission: B may hold only so many threads, but the next call stands on a thread and waits for its turn ---------- */
const WARM = 1, END = 13, sail = (q, to = END) => new Ship({ limit: q.limit, wait: q.wait, seed: 5 }).to(WARM).set({ time: slow() }).to(to), others = (s) => s.sum[0].no + s.sum[2].no;

export default {
  id: 'bulkheads', rule: 'Give each neighbour a room of its own. Then a slow one fills its room, and not the whole ship.', made: 'A simulation: calls come by chance, and the time runs slower than in a real server',
  create({ ring, mini }) {
    const st = createStory(CHAPTERS, { ring }); let v = {}, mode = 'story', bad = [0, 1, 0], sale = 0, seed = 1, spot = [];
    const times = () => bad.map((b) => (b ? v.slow : FAST)), begin = () => { mode = 'free'; sale = 0; st.open({ s: new Ship({ room: v.room > 20 ? 0 : v.room, timeout: v.timeout > 9 ? Infinity : v.timeout, seed }).to(1).set({ time: times() }) }, (x, dt) => { if (sale && x.s.t > sale) { sale = 0; x.s.set({ rate: [20, 20, 20] }); } x.s.run(dt * .6); bell(x); }); };
    /* the tile: a slow neighbour sinks the ship, then the same with walls */
    if (mini) { mode = 'tile'; const start = (room, n) => ({ s: new Ship({ room, seed: n }).to(.4) }); st.open({ ...start(0, 1), n: 1 }, (x, dt) => { x.s.run(dt * .8); if (x.s.t > 1 && x.s.time[1] < 1) x.s.set({ time: slow() }); if (x.s.t > (x.s.room ? 6.4 : 5.4)) Object.assign(x, start(x.s.room ? 0 : 20, ++x.n % 5)); }); }
    const who = () => { const l = N.filter((_, k) => bad[k]); return l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l.at(-1)} are slow` : l.length ? `${l[0]} is slow` : 'All three are fast'; };

    const scene = {
      chapters: st.chapters, follow(c, i, instant) { mode = 'story'; st.follow(c, i, instant); }, tick: st.tick, get rest() { return st.rest; }, close: 'A wall makes nobody faster. It decides who goes down together with whom.',
      facts() {
        const x = st.x, s = x.s; if (mode === 'quest') return [['B holds and waits', `${s.held(1)} and ${s.waiting}`], ['A and C heard no', count(others(s))]]; if (mode === 'free') return [['Places in use', `${s.held()} of ${s.open}`], ['Slow neighbours', bad.reduce((a, b) => a + b, 0)]];
        if (x.facts === 'sale') return [['Calls to A that get through', pct(s.share(0))], ['Empty places', empty(s)]]; if (x.facts === 'small') { const a = s.sum[0].came - x.at[0], n = s.sum[0].no - x.at[1]; return [['Places for A', s.room], ['Calls to A that heard no', `${count(n)} of ${count(a)}`]]; }
        return [['Places in use', `${s.held()} of ${s.open}`], ['Calls to A and C answered', pct(s.share([0, 2]))]];
      },

      lead: 'B is slow, and the ship goes down. Build rooms, or press A, B and C to make them slow or fast.',
      knobs: [
        { kind: 'dial', id: 'room', name: 'Rooms for', value: 99, list: [2, 4, 8, 12, 16, 20, 99], show: (n) => (n > 20 ? 'all' : `${n}`) }, { kind: 'dial', id: 'slow', name: 'Slow is', value: 30, list: [.6, 1, 3, 10, 30], show: (n) => `${n} s` }, { kind: 'dial', id: 'timeout', name: 'Timeout', value: 99, list: [.3, .5, 1, 2, 5, 99], show: (n) => (n > 9 ? 'none' : `${n} s`) },
        ...N.map((n, i) => ({ kind: 'do', id: n, name: `${n}: slow or fast`, what: i ? 'press again to change it back' : 'it answers in 0.1 seconds, or not', ...(i ? {} : { head: 'The neighbours' }) })), { kind: 'do', id: 'sale', head: 'And then', name: 'A rush for A', what: '300 calls a second, for 3 seconds' }, { kind: 'do', id: 'again', name: 'Begin again', what: 'with an empty ship' },
      ],
      free(x) { v = { ...x }; bad = [0, 1, 0]; begin(); }, set(x, id) { v = { ...x }; if (id === 'slow') { const s = st.x.s, was = s.time; s.set({ time: times() }); s.at.forEach((c) => { if (c && !c.wait && s.time[c.k] !== was[c.k]) { c.good = s.time[c.k] <= s.timeout; c.end = Math.max(s.t, c.from + Math.min(s.time[c.k], s.timeout)); } }); } else if (id === 'timeout') st.x.s.set({ timeout: v.timeout > 9 ? Infinity : v.timeout }); else begin(); },
      press(id) {
        const x = st.x, s = x.s, k = N.indexOf(id); if (k >= 0) { bad[k] = 1 - bad[k]; s.set({ time: times() }); if (!bad[k]) for (const c of s.at) if (c && c.k === k && !c.wait) { c.good = true; c.end = Math.min(c.end, s.t + FAST * (1 + 5 * (c.i % 7) / 7)); } x.ring(bad[k] ? 'off' : 'add'); return undefined; }
        if (id === 'sale') { s.set({ rate: [300, 20, 20] }); sale = s.t + 3; x.ring('add'); return undefined; } seed = seed % 9 + 1; begin(); return undefined;
      },
      tell() {
        const s = st.x.s, l = [0, 1, 2].map((k) => s.share(k)), put = (id, val) => (d) => d.put(id, val), hold = N.map((_, k) => s.held(k)), top = hold.indexOf(Math.max(...hold)), ok = [0, 1, 2].filter((k) => !bad[k]), good = ok.length ? s.share(ok) : null, names = ok.map((k) => N[k]).join(' and '), wall = s.room > 0;
        if (sale) return { text: `300 calls a second go to A, so it needs 30 places. ${wall ? `Its room has ${s.room}: ${pct(l[0])} of the calls get through, and ${empty(s) - (PLACES - s.open)} places next door are empty.` : `It holds ${hold[0]} of the 60, and ${pct(l[0])} of its calls get through.`}`, bad: (l[0] ?? 1) < .9 };
        if (!wall && good !== null && good < .5) return { text: `${who()}. ${N[top]} holds ${hold[top]} of 60 places, and ${good < .005 ? 'none' : `only ${pct(good)}`} of the calls to ${names} get through. They are fast, and nobody can reach them.`, bad: 1, acts: [['Three rooms of 8', put('room', 8)], ['Give up after 0.5 s', put('timeout', .5)]] };
        if (wall && s.room < 5 && ok.length && (good ?? 1) < .97) return { text: `${who()}. Rooms of ${s.room} are too small: ${100 - Math.round(good * 100)}% of the calls to ${names} hear no, although ${ok.length > 1 ? 'they are' : 'it is'} fast.`, bad: 1, acts: [['Rooms of 8', put('room', 8)]] };
        if (wall && ok.length < 3) return { text: `${who()}. ${N[top]} holds ${hold[top]} of its ${s.room} places. ${ok.length ? `Calls to ${names} get through: ${pct(good)}.` : 'Now every room is in trouble, and walls do not help.'}`, bad: ok.length === 0, acts: [...(ok.length > 1 ? [['Make A slow too', () => scene.press('A')]] : []), s.room > 2 ? ['Rooms of 2', put('room', 2)] : ['No walls', put('room', 99)]] };
        if (ok.length < 3) return { text: `${who()}. ${N[top]} holds ${hold[top]} of 60 places${Number.isFinite(s.timeout) ? `, because its calls give up after ${s.timeout} seconds` : v.slow * 20 < 50 ? `: 20 calls a second, ${v.slow} seconds each` : ', and every second 20 more'}. ${good === null ? '' : `The others still get through: ${pct(good)}.`}`, bad: !Number.isFinite(s.timeout), acts: [['Three rooms of 8', put('room', 8)]] };
        return { text: `All three are fast. ${s.held()} of ${s.open} places are in use, and ${pct(good)} of the calls get through.`, acts: [['Make B slow', () => scene.press('B')], ['A rush for A', () => scene.press('sale')]] };
      },
      meters() { const s = st.x.s; return [...N.map((n, k) => { const q = s.share(k); return [`${n} answered`, q === null ? 'none yet' : pct(q), q !== null && q < .9]; }), ['Places in use', `${s.held()} of ${s.open}`, s.held() >= s.open]]; },
      spots: () => spot,

      mission: {
        name: 'Let them wait a little', say: 'B may hold at most 20 of the 60 threads. But what about the next call to B?', tempt: 'B may hold at most 20 of the 60 threads, so 40 are left for A and C. If B is full, the next call **waits for a free place**. That is kinder than an error, and B can never take more than its 20.', goal: 'B gets slow. Find a waiting time with which calls to A or C hear no, although B holds no more than its limit.',
        knobs: [{ kind: 'dial', id: 'wait', name: 'A call to B may wait', value: .5, list: [0, .2, .5, 1, 1.5, 2, 3, 5, 10], show: (n) => `${n} s` }, { kind: 'dial', id: 'limit', name: 'Threads that B may hold', value: 20, list: [4, 8, 12, 16, 20] }],
        check(q) {
          const s = sail(q), n = others(s); let most = 0; const w = sail(q, WARM); for (let i = 0; i < 120; i++) most = Math.max(most, w.run(.1).waiting); const t = [s.first[0], s.first[2]].filter((y) => y !== null).sort((a, b) => a - b)[0];
          if (n) return { ok: 'broken', said: `B holds ${q.limit}, but ${most} more calls to B stand on threads and wait. After ${secs(t - WARM)} seconds a call to ${s.first[0] === t ? 'A' : 'C'} finds no thread, and ${count(n)} calls to A and C hear no.` };
          return { ok: 'same', said: q.wait ? `B holds ${q.limit}, and at most ${most} more calls wait, for ${q.wait} seconds each. That is ${q.limit + most} of 60 threads, so every call to A and C gets one.` : `Nobody waits: when B is full, the next call hears no at once. B holds ${q.limit}, and every call to A and C gets a thread.` };
        },
        watch: (q) => `B may hold ${q.limit} threads. The next call to B ${q.wait ? `waits for up to ${q.wait} seconds` : 'hears no at once'}.`, hint: 'Where does a call stand while it waits for a free place? 20 new ones come every second.',
        why: 'A call that waits still stands on a thread, and it is one of the 60. So 20 calls a second that wait for 2 seconds hold 40 threads. The limit is only a wall if the next call hears no at once, or after a very short time. In the Java library Resilience4j that is the normal setting.', breaks: { wait: 3, limit: 20 },
      },
      stand(q) { mode = 'quest'; st.open({ s: new Ship({ limit: q.limit, wait: q.wait, seed: 5 }).to(.5), q }, (x, dt) => { x.s.run(dt * .5); }); },
      trial(q, instant) { mode = 'quest'; st.play({ s: new Ship({ limit: q.limit, wait: q.wait, seed: 5 }).to(.4), q }, { live: (x, dt) => { const s = x.s, to = Math.min(END, s.t + dt * (s.t < 6 ? 1 : 2)); if (s.t < WARM && to >= WARM) s.to(WARM).set({ time: slow() }); s.to(to); bell(x); }, secs: 1, until: (x) => x.s.t >= END }, instant); },
      draw,
    };

    /* ---------- the picture ---------- */
    let deep = 0, lean = 0, walls = 0, last = null; const born = new WeakMap(); let fly = [];
    function draw(p) {
      const x = st.x; if (!x) return; const { w, h, slim: S, mini: M } = p, s = x.s, sm = small(p), used = s.held(), cw = M ? 13 : S ? 19.6 : Math.min(48, (w - 226) / 15), rh = M ? 9.6 : S ? 16.5 : 29, cx = w / 2, gx = cx - cw * 7.5 - (M ? 6 : S ? 8 : 20), d0 = M ? 43 : S ? 88 : 172, SL = M ? 78 : S ? 158 : 290, most = SL - d0 + (M ? 3 : 4);
      if (s !== last) { last = s; fly = []; if (p.still) deep = -1; } const to = used / PLACES * most, stuck = s.at.reduce((a, c) => (c && (c.wait || s.time[c.k] > .5) ? a + (Math.floor(c.i / 4) - 7) : a), 0), calm2 = 1 - Math.exp(-p.dt * 3.2);
      if (deep < 0 || p.still) { deep = to; lean = stuck / 60 * .012; walls = s.room || s.limit ? 1 : 0; } else { deep += (to - deep) * calm2; lean += (stuck / 60 * .012 - lean) * calm2; walls += ((s.room || s.limit ? 1 : 0) - walls) * (1 - Math.exp(-p.dt * 5)); }
      const bob = p.still ? 0 : Math.sin(p.t * 1.15) * (M ? 1 : S ? 1.4 : 2.6), roll = lean + (p.still ? 0 : Math.sin(p.t * .8) * .0035), Y = (X, y) => y + deep + bob + (X - cx) * roll, top = d0 + (M ? 5 : S ? 7 : 14), end = top + rh * 4, keel = end + (M ? 4 : S ? 8 : 14), L = gx - (M ? 6 : S ? 7 : 26), R = gx + cw * 15 + (M ? 5 : S ? 6 : 16), bow = R + (M ? 22 : S ? 24 : 74), hx = HATCH.map((c) => gx + (c + .5) * cw), pw = S ? 113 : 204, px = S ? [1, 2, 3].map((n) => w * (n * 2 - 1) / 6) : hx;
      const sea = (X, n = 0) => SL + (p.still ? 0 : Math.sin(X * (M ? .07 : S ? .045 : .021) + p.t * (1.3 + n * .3) + n * 2) * (M ? 1.4 : S ? 2 : 4) + Math.sin(X * .011 - p.t * .9 + n) * (M ? .8 : 2)), water = (g, n, c0, c1) => { const f = g.createLinearGradient(0, SL, 0, h); f.addColorStop(0, c0); f.addColorStop(1, c1); g.fillStyle = f; g.beginPath(); g.moveTo(0, h + 2); for (let X = 0; X <= w + 8; X += 8) g.lineTo(X, sea(X, n)); g.lineTo(w + 8, h + 2); g.fill(); };

      /* the sky, the sea behind the ship, and the ship */
      p.raw((g) => {
        if (!S && !M) { g.fillStyle = 'rgba(214,226,238,.5)'; for (let i = 0; i < 26; i++) { const X = (i * 137.5) % w, q = 12 + (i * 71.3) % 170; g.globalAlpha = .25 + .3 * Math.abs(Math.sin(i + p.t * .4)); g.fillRect(X, q, 1.6, 1.6); } g.globalAlpha = 1; }
        water(g, 1, 'rgba(38,84,130,.5)', 'rgba(16,40,66,.6)'); const y = (X, q) => Y(X, q), hull = () => { g.beginPath(); g.moveTo(L, y(L, d0)); g.lineTo(bow, y(bow, d0 - (M ? 3 : S ? 5 : 12))); g.quadraticCurveTo(bow - (M ? 9 : 22), y(bow, keel - (M ? 8 : 24)), R - (M ? 4 : 14), y(R, keel)); g.lineTo(L + (M ? 6 : 20), y(L, keel)); g.quadraticCurveTo(L, y(L, keel - 4), L, y(L, d0)); g.closePath(); };
        /* the bridge, a funnel, and smoke as long as there is power */
        const bx = L + (M ? 3 : S ? 3 : 8), bw = M ? 13 : S ? 18 : 52, bh = M ? 11 : S ? 17 : 44; g.fillStyle = 'rgb(62,80,98)'; g.beginPath(); g.roundRect(bx, y(bx, d0) - bh, bw, bh + 3, [4, 4, 0, 0]); g.fill(); g.fillStyle = used < PLACES ? 'rgb(255,214,120)' : 'rgb(38,50,62)'; for (let i = 0; i < 3; i++) g.fillRect(bx + bw * (.14 + i * .28), y(bx, d0) - bh * .74, bw * .18, bh * .26); const fx = bx + bw * .5; g.fillStyle = 'rgb(150,84,72)'; g.fillRect(fx, y(bx, d0) - bh * 1.55, bw * .26, bh * .58);
        if (used < PLACES * .97 && !p.still) for (let i = 0; i < 5; i++) { const u = (p.t * .32 + i / 5) % 1; g.fillStyle = `rgba(170,184,198,${.3 * (1 - u)})`; g.beginPath(); g.arc(fx + bw * .13 - u * bw * .9, y(bx, d0) - bh * 1.6 - u * bh * .9, bw * (.07 + .17 * u), 0, 7); g.fill(); }
        hull(); const f = g.createLinearGradient(0, y(cx, d0), 0, y(cx, keel)); f.addColorStop(0, 'rgb(52,70,88)'); f.addColorStop(1, 'rgb(30,42,56)'); g.fillStyle = f; g.fill(); g.strokeStyle = 'rgba(158,174,190,.8)'; g.lineWidth = M ? 1.4 : S ? 2 : 3; hull(); g.stroke();
        for (const [k, X] of hx.entries()) { const z = M ? 6 : S ? 10 : 22; g.fillStyle = css(TINT[k]); g.beginPath(); g.roundRect(X - z, y(X, d0) - (M ? 3 : S ? 5 : 9), z * 2, M ? 4 : S ? 7 : 12, 2); g.fill(); }
      });

      /* the places. A call is a light, a call that stays is coral */
      const open = new Set(s.room ? [0, 1, 2].flatMap((k) => s.places(k)) : Array.from({ length: PLACES }, (_, i) => i)), gapx = M ? 1.6 : S ? 2.4 : 5;
      for (let i = 0; i < PLACES; i++) {
        const c = s.at[i], col = Math.floor(i / 4), X = gx + col * cw + gapx / 2, y = Y(X + cw / 2, top + (i % 4) * rh + gapx / 2), long = c && (c.wait || c.end - c.from > .25); if (!open.has(i) && !c) { if (!M) p.raw((g) => { g.strokeStyle = 'rgba(140,156,172,.3)'; g.lineWidth = 1; g.setLineDash([3, 4]); g.strokeRect(X + 1, y + 1, cw - gapx - 2, rh - gapx - 2); g.setLineDash([]); }); continue; }
        p.cell('c' + i, X, y, cw - gapx, rh - gapx, long && !S && !M ? N[c.k] : '', { tint: long ? blend(TINT[c.k], [20, 28, 38], .55) : c ? blend(TINT[c.k], [255, 255, 255], .24) : [24, 36, 49], bad: long ? (c.wait ? .35 : .95) : 0, dash: c?.wait ? 1 : 0, r: M ? 1.5 : S ? 3 : 5, thick: 0, size: 15, weight: 750, stiff: 5200 });
        if (long && (S || M)) p.raw((g) => { g.fillStyle = css(PAPER, .92); g.beginPath(); g.arc(X + (cw - gapx) / 2, y + (rh - gapx) / 2, M ? 1.2 : 2.2, 0, 7); g.fill(); }); if (c && !born.has(c)) { born.set(c, p.t); if (!p.still && fly.length < 90) fly.push({ k: c.k, x: X + (cw - gapx) / 2, y: top + (i % 4 + .5) * rh, t: p.t }); }
      }
      if (walls > .02) p.raw((g) => { g.strokeStyle = css([226, 234, 240], .95); g.lineWidth = M ? 2 : S ? 3 : 5.5; g.lineCap = 'round'; for (const c of [5, 10]) { const X = gx + c * cw; g.beginPath(); g.moveTo(X, Y(X, d0 + 2)); g.lineTo(X, Y(X, lerp(d0 + 2, keel - 3, ease(walls)))); g.stroke(); } });

      /* the sea in front */
      p.raw((g) => { water(g, 0, 'rgba(52,116,176,.34)', 'rgba(18,48,82,.5)'); g.strokeStyle = 'rgba(150,204,246,.75)'; g.lineWidth = M ? 1.2 : 2; g.beginPath(); for (let X = 0; X <= w + 8; X += 8) { if (X) g.lineTo(X, sea(X)); else g.moveTo(X, sea(X)); } g.stroke(); });

      /* calls on their way in, and the ones that hear no */
      const y0 = M ? -4 : S ? 41 : 62, fall = .26; fly = fly.filter((f) => p.t - f.t < fall); for (const f of fly) { const u = (p.t - f.t) / fall, hy = Y(hx[f.k], d0), path = (t) => (t < .6 ? [lerp(px[f.k], hx[f.k], ease(t / .6)), lerp(y0, hy, t / .6)] : [lerp(hx[f.k], f.x, (t - .6) / .4), lerp(hy, Y(f.x, f.y), (t - .6) / .4)]); p.comet(path, u, blend(TINT[f.k], [255, 255, 255], .35), { r: M ? 4 : S ? 6 : 10, tail: .3 }); }
      p.raw((g) => { for (const q of s.fresh) { if (!born.has(q)) born.set(q, p.still ? -9 : p.t); const u = (p.t - born.get(q)) / .75; if (u >= 1) continue; const dir = (q.t * 1000 | 0) % 2 ? 1 : -1, hy = Y(hx[q.k], d0) - (M ? 4 : 10), a = clamp(u / .3), b = clamp((u - .3) / .7), z = M ? 2.4 : S ? 4 : 6.5, X = lerp(px[q.k], hx[q.k], a) + dir * b * (M ? 16 : S ? 30 : 62), Q = u < .3 ? lerp(y0, hy, a) : hy - Math.sin(b * Math.PI * .8) * (M ? 9 : S ? 18 : 34) + b * b * (M ? 10 : 20); g.globalAlpha = 1 - clamp((u - .7) / .3); g.fillStyle = css(u < .3 ? blend(TINT[q.k], [255, 255, 255], .35) : CORAL); g.strokeStyle = css(CORAL); g.lineWidth = z * .55; g.lineCap = 'round'; if (u < .3) { g.beginPath(); g.arc(X, Q, z * .7, 0, 7); g.fill(); } else { g.beginPath(); g.moveTo(X - z, Q - z); g.lineTo(X + z, Q + z); g.moveTo(X + z, Q - z); g.lineTo(X - z, Q + z); g.stroke(); } } });
      if (M) return;

      /* the three neighbours, and how many calls to them are answered */
      N.forEach((n, k) => {
        const q = s.share(k), X = px[k] - pw / 2, late = s.time[k] > .25, H = S ? 38 : 54, y = S ? 2 : 7, t = q === null ? (S ? 'no answer' : 'no answer yet') : S ? `${pct(q)} okay` : `${pct(q)} are answered`; p.plate('n' + k, X, y, pw, H, { see: .82, bad: q !== null && q < .7 ? 1 : 0, r: 8 }); p.disc('nd' + k, X + (S ? 16 : 27), y + H / 2, S ? 11.5 : 17, n, { tint: TINT[k], size: S ? 14 : 19, weight: 800, thick: 2 });
        p.word('na' + k, X + (S ? 32 : 53), y + (S ? 16 : 23), S ? `${secs(s.time[k])} s` : `answers in ${secs(s.time[k])} s`, { size: sm + (S ? 0 : 1), weight: 650, color: late ? CORAL : PAPER, max: pw - (S ? 35 : 58) }); p.word('nb' + k, X + (S ? 32 : 53), y + (S ? 32 : 43), t, { size: sm, color: q !== null && q < .7 ? CORAL : q === null ? SUB : PAPER, max: pw - (S ? 35 : 58) });
      });
      spot = mode === 'free' ? N.map((n, k) => ({ id: n, label: `${n}: make it ${bad[k] ? 'fast' : 'slow'}`, x: px[k] - pw / 2, y: S ? 2 : 7, w: pw, h: S ? 38 : 54 })) : [];
    }
    return scene;
  },
};
