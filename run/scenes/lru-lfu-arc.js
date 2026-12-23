/* What leaves a full cache? The same keys run through LRU, LFU and ARC. The caches themselves are in run/sims/caches.js. */
import { clamp, ease, dice, arc, css, PAPER, SUB, YELLOW, BLUE, CORAL, GREY } from '../pen.js';
import { KINDS, race, list, times } from '../sims/caches.js';

const NEW = 'XYZ', tint = (k) => (/^\d/.test(k) ? [58, 68, 80] : NEW.includes(k[0]) ? [26, 112, 104] : [34, 82, 136]);
const both = (a, b) => (a && b ? 2 : a ? 0 : b ? 1 : 3), WORK = times('A B C', 4), SCAN = list('1 2 3 4 5 6 7 8');
/* what stands in the caches after a list of keys */
const after = (kind, size, keys) => { const c = new KINDS[kind](size); keys.forEach((k) => c.ask(k)); return c; };
const keysOf = (s) => (Array.isArray(s.keys) ? s.keys : list(s.keys)), ABC = ['A', 'B', 'C'];
const quick = (slow, fast, from) => (k) => (k < from ? slow : Math.max(fast, slow - (k - from) * .12));

/* is: when the sentence of a step is true. in: a cache after this step, won: how many of the last keys it has found */
const CHAPTERS = [
  { name: 'Full. What has to go?', hook: 'Four places, and a fifth key wants in.', show: ['LRU'], size: 4, steps: [
    { t: 'Four places', s: 'A cache keeps a few things close at hand. This one has four places, and they fill up.', keys: 'A B C D', beat: () => .75, is: (x) => x.in('LRU').keys.length === 4 && !x.won('LRU') },
    { t: 'A is needed again', s: 'A is already there, so the answer is instant. That is a hit, and A moves to the front.', keys: 'A', beat: () => 1, is: (x) => x.won('LRU') === 1 && x.in('LRU').keys[0] === 'A' },
    { t: 'A place for E', s: 'B goes. A came in first, but A was used a moment ago. **LRU** throws out what was not used for the longest time.', keys: 'E', beat: () => 1.2, is: (x) => !x.in('LRU').has('B') && x.in('LRU').has('A'), ask: { q: 'E comes in, and the cache is full. **LRU** throws out the key that was not used for the longest time. Which one?', options: [{ t: 'A', no: 'A was used a moment ago.' }, 'B', { t: 'D', no: 'D is the last one that came in.' }], right: () => ['A', 'B', 'D'].indexOf(after('LRU', 4, list('A B C D A')).keys.at(-1)) } },
    { t: 'Favourites stay', s: 'What is used again and again stays in front. Most days that is a very good bet.', keys: 'A E A D A E', beat: () => .7, is: (x) => x.won('LRU') === 6 },
    { t: 'Five keys in a loop', s: 'None. Every key is thrown out right before it is needed again. One more place, and all of them would be hits.', keys: times('A B C D E', 5), beat: quick(.62, .16, 6), key: 1, bad: 1, tail: 20, is: (x) => x.won('LRU', 20) === 0 && x.won('LRU', 20, 5) === 20, ask: { q: 'Now five keys in a loop: A B C D E, over and over. Four places. How many of the next **20** are found?', options: ['0 found', { t: '10 found', no: 'It sounds fair, but no.' }, { t: '16 found', no: 'Four of five fit, and still none is found.' }], right: () => ['0', '10', '16'].indexOf(String(race(times('A B C D E', 4), 4, ['LRU'], list('A E A D A E A B C D E')).LRU)) } },
  ] },
  { name: 'Count instead', hook: 'Throw out what was asked for least. Is that better?', show: ['LRU', 'LFU'], size: 4, steps: [
    { t: 'Every request counts', s: '**LFU** counts how often each key was asked for. The one with the smallest count has to go.', keys: WORK, beat: quick(.62, .22, 5), is: (x) => ABC.every((k) => x.in('LFU').count.get(k) === 4) },
    { t: 'Somebody reads a whole table', s: 'LFU. In LRU, eight pages that nobody needs again pushed out everything that was useful.', keys: SCAN, beat: () => .5, key: 1, is: (x) => ABC.every((k) => x.in('LFU').has(k) && !x.in('LRU').has(k)), ask: { q: 'Somebody reads a big table once: pages 1 to 8. Who still has **A, B and C** after that?', options: [{ t: 'LRU', no: 'To LRU, page 8 is worth more than A.' }, 'LFU', { t: 'Both', no: 'In LRU only the last four pages are left.' }], right: () => both(...['LRU', 'LFU'].map((n) => ['A', 'B', 'C'].every((k) => after(n, 4, [...WORK, ...SCAN]).has(k)))) } },
    { t: 'Back to work', s: 'A, B and C again. LFU answers at once. LRU has to fetch all three a second time.', keys: times('A B C', 2), beat: () => .55, is: (x) => x.won('LFU') === 6 && x.won('LRU') === 3 && x.won('LRU', 3) === 3 },
    { t: 'The world moves on', s: 'None. A, B and C sit on their high counts, and X, Y and Z fight over the one place that is left.', keys: times('X Y Z', 10), beat: quick(.62, .15, 7), key: 1, bad: 1, tail: 30, is: (x) => x.won('LFU') === 0 && ABC.every((k) => x.in('LFU').has(k)), ask: { q: 'From today everybody asks for **X, Y and Z**, and nobody needs A, B or C. How many of the next 30 does LFU find?', options: ['0 found', { t: '15 found', no: 'It never gets that far.' }, { t: '27 found', no: 'That is what LRU finds.' }], right: () => ['0', '15', '27'].indexOf(String(race(times('X Y Z', 10), 4, ['LFU'], [...WORK, ...SCAN, ...times('A B C', 2)]).LFU)) } },
  ] },
  { name: 'A cache that learns', hook: 'What if it remembers what it threw out?', show: ['LRU', 'LFU', 'ARC'], size: 4, steps: [
    { t: 'Two sides', s: '**ARC** has two sides. On the left are keys it has seen once, on the right keys it has seen again.', keys: WORK, beat: quick(.62, .24, 5), is: (x) => { const a = x.in('ARC'); return !a.t1.length && ABC.every((k) => a.t2.includes(k)); } },
    { t: 'The big table again', s: 'The table runs through the left side only. The dashed ones are ghosts: ARC keeps the names of what it threw out.', keys: SCAN, beat: () => .62, key: 1, is: (x) => { const a = x.in('ARC'); return ABC.every((k) => a.t2.includes(k)) && a.t1.every((k) => SCAN.includes(k)) && a.b1.length > 0; } },
    { t: 'The world moves on, again', s: '**25 found.** X comes back while its ghost is still there, so ARC learns that the left side was too small, and moves the border.', keys: times('X Y Z', 10), beat: quick(.85, .15, 6), key: 1, tail: 30, is: (x) => x.won('ARC') === 25 && x.in('ARC').p > 0, ask: { q: 'X, Y and Z again, 30 requests. LFU finds none of them, LRU finds 27. What about **ARC**?', options: [{ t: '0 found', no: 'It would be, without the ghosts.' }, '25 found', { t: '27 found', no: 'That is LRU. ARC has to notice the change first.' }], right: () => ['0', '25', '27'].indexOf(String(race(times('X Y Z', 10), 4, ['ARC'], [...WORK, ...SCAN]).ARC)) } },
  ] },
];

/* for the checker: is the sentence of this step true when it is over? The caches run once more and answer */
export const story = (c, i) => {
  const { size, steps } = CHAPTERS[c], all = steps.slice(0, i + 1).flatMap(keysOf), now = keysOf(steps[i]).length;
  return steps[i].is({ in: (n) => after(n, size, all), won: (n, last = now, places = size) => race(all.slice(-last), places, [n], all.slice(0, -last))[n] });
};

const WHY = { LRU: ['throws out what was', 'not used for longest'], LFU: ['throws out what was', 'asked for least'], ARC: ['learns from what', 'it threw out'] };
/* endless traffic for Break it */
const PATTERNS = {
  steady: (r) => () => (r() < .82 ? 'ABC'[Math.floor(r() ** 1.4 * 3)] : String(1 + Math.floor(r() * 90))),
  scan: () => { let i = -1, n = 0; return () => { i++; const at = i % 26; return at < 15 ? 'ABC'[at % 3] : String(1 + n++ % 97); }; },
  move: (r) => { let i = -1; return () => { i++; const set = ['ABC', 'XYZ', 'KLM'][Math.floor(i / 40) % 3]; return r() < .92 ? set[i % 3] : String(1 + Math.floor(r() * 90)); }; },
  loop: () => { let i = -1; return () => 'ABCDE'[++i % 5]; },
};

export default {
  id: 'lru-lfu-arc', rule: 'A full cache has to throw something out. Each way to choose is a bet on what comes next.', made: 'The real algorithms, one key at a time',
  create({ ring = () => {}, mini = false } = {}) {
    let show = ['LRU'], size = 4, caches = {}, tape = [], pos = 0, end = 0, t = 0, next = 0, beat = () => .7, at = null, free = false, make = null, pace = 3, flash = null, own = null, tailFrom = 0, note = {}, real = 0;
    const fresh = () => { caches = Object.fromEntries(show.map((n) => [n, Object.assign(new KINDS[n](size), { log: [] })])); pos = 0; tape = []; note = {}; tailFrom = 0; };
    const one = (k) => { for (const n of show) { const c = caches[n], had = c.has(k), e = c.ask(k); c.log.push(+had); if (c.log.length > 400) c.log.shift(); note[n] = { ...e, k, t: real }; } };
    const feed = (loud) => { const k = tape[pos]; one(k); pos++; flash = { k, t: real }; if (loud) { const n = show.at(-1), e = note[n]; if (e.hit) ring('hit'); else ring('step', e.out ? .2 : .45, 'soft'); } };
    const S = () => CHAPTERS[at[0]].steps[at[1]];
    const found = (n, k = 60) => { const l = caches[n].log.slice(-k); return l.reduce((a, b) => a + b, 0); };

    const scene = {
      chapters: CHAPTERS, close: 'LRU trusts the last minute, LFU trusts the whole past. ARC looks at its own mistakes and moves the border.',
      follow(c, i, instant) {
        free = false; own = null; const ch = CHAPTERS[c]; at = [c, i]; show = ch.show; size = ch.size; fresh(); tape = ch.steps.flatMap(keysOf); for (let k = 0; k < i; k++) keysOf(ch.steps[k]).forEach(() => feed()); if (i === 0) flash = null;
        end = pos + keysOf(S()).length; beat = S().beat; tailFrom = S().tail ? end - S().tail : 0; t = 0; next = .45; if (instant) { while (pos < end) feed(); t = 99; }
      },
      get rest() { return pos >= end && t >= next; },
      tick(dt) {
        real += dt; t += dt; if (free && make) { if (t >= next) { while (tape.length < pos + 14) tape.push(make()); feed(pace <= 4); next = t + 1 / pace; } return; }
        if (pos < end && t >= next) { const first = end - keysOf2(), b = beat(pos - first); feed(b > .3); next = t + (pos >= end ? Math.max(.8, b) : b); }
      },
      facts() { const f = (n) => { const c = caches[n], l = tailFrom && pos > tailFrom ? c.log.slice(tailFrom - pos) : c.log; return `${l.reduce((a, b) => a + b, 0)} of ${l.length}`; }; return show.length === 1 ? [['Found in the cache', f('LRU')]] : [['LRU found', f('LRU')], ['LFU found', f('LFU')], ...(caches.ARC ? [['ARC found', f('ARC')]] : [])].slice(-2); },

      /* ---------- break it ---------- */
      lead: 'Pick the traffic, or type your own keys under the picture.',
      knobs: [
        { kind: 'try', name: 'Steady favourites', what: 'A, B and C most of the time', set: { mix: 'steady' } }, { kind: 'try', name: 'Favourites and a big scan', what: 'Every now and then somebody reads a whole table', set: { mix: 'scan' } },
        { kind: 'try', name: 'The favourites change', what: 'Every 40 requests the world moves on', set: { mix: 'move' } }, { kind: 'try', name: 'A loop of five', what: 'A B C D E, for ever', set: { mix: 'loop' } },
        { kind: 'dial', id: 'size', name: 'Places', value: 4, min: 2, max: 8, step: 1 }, { kind: 'dial', id: 'pace', name: 'Speed', value: 3, list: [1, 2, 3, 5, 10, 20], show: (x) => `${x}/s` }, { kind: 'hidden', id: 'mix', value: 'steady' },
      ],
      own: { label: 'Your keys', value: 'A B C A B C 1 2 3 4 5 A B C', go: 'Run my keys', instead: ['mix'], run(text) { const k = list(text); if (k.length < 2) return 'Type at least two keys, with a space between them.'; own = k.slice(0, 200).map((x) => x.slice(0, 6)); start(); return ''; } },
      free(v) { free = true; own = null; at = null; show = ['LRU', 'LFU', 'ARC']; pick(v); start(); },
      set(v, id) { const mix = kept.mix; pick(v); if (id === 'pace') { next = Math.min(next, t + 1 / pace); return; } if (id === '*' || kept.mix !== mix) own = null; start(); },
      tell() {
        const n = Math.min(60, caches.LRU.log.length), f = Object.fromEntries(show.map((x) => [x, found(x)])), l = `Of the last ${n}: **LRU ${f.LRU}, LFU ${f.LFU}, ARC ${f.ARC}**.`; if (n < 12) return { text: `${own ? 'Your keys, again and again' : { steady: 'A, B and C most of the time', scan: 'A, B and C, and now and then somebody reads a whole table', move: 'Three favourites, and after 40 keys there are new ones', loop: 'Five keys take turns, for ever' }[kept.mix]}. Each cache has **${size} places**. Blue is found, red is not.` }; const best = Math.max(f.LRU, f.LFU, f.ARC);
        if (own) return { text: `${l} Your keys run in a loop.` }; if (kept.mix === 'loop') return size < 5 ? { bad: 1, text: `${l} Five keys take turns, and there are ${size} places. Each key leaves right before it is needed.`, acts: [['Make it 5 places', (d) => d.put('size', 5)]] } : { text: `${l} With ${size} places the whole loop fits, and everything is found.` };
        if (kept.mix === 'scan') return { text: `${l} ${f.LRU < best ? 'After every scan, LRU has to fetch the favourites again.' : 'Watch LRU when the scan is over.'}` }; if (kept.mix === 'move') return { text: `${l} ${f.LFU < best - 5 ? 'LFU holds on to the old favourites because of their high counts.' : 'Watch LFU when the favourites change.'}` };
        return { text: `${l} ${best - Math.min(f.LRU, f.LFU, f.ARC) < 6 ? 'With steady favourites, all three do well.' : 'A few places more or less change who wins.'}` };
      },
      meters: () => [],

      /* ---------- mission ---------- */
      mission: {
        name: 'Break the shortcut', say: 'LFU wins on these keys. Find a list of keys where counting is a bad idea.', tempt: '"Count how often each key is asked for, and throw out the one with the smallest count. Then the useful keys always stay."',
        goal: 'It works on this list. Write one where **LFU finds fewer keys than LRU**. Both have three places.',
        knobs: [{ kind: 'text', id: 'keys', name: 'Keys, with a space between them', value: 'A B C A B C A B C 1 2 3 4 5 A B C' }],
        check(v) { const k = list(v.keys); if (k.length < 4) return { ok: 'illegal', said: 'Type at least four keys, with a space between them.' }; if (k.length > 90) return { ok: 'illegal', said: 'That is a long list. 90 keys are enough to break it.' }; const r = race(k, 3, ['LRU', 'LFU']); return r.LFU < r.LRU ? { ok: 'broken', said: `LFU finds **${r.LFU}** of ${k.length} keys, and LRU finds **${r.LRU}**.` } : { ok: 'same', said: r.LFU === r.LRU ? `Both find ${r.LFU} of ${k.length} keys.` : `LFU finds ${r.LFU} of ${k.length} keys, and LRU only ${r.LRU}.` }; },
        watch: 'The same keys for both. Blue is found, red is not.', hint: 'Yesterday everybody asked for A, B and C. What if nobody does today?',
        why: 'The old favourites keep their high counts, so the new ones only throw each other out. That is why real LFU caches let old counts fade.', breaks: { keys: 'A B C A B C A B C A B C X Y Z X Y Z X Y Z X Y Z' },
      },
      stand(v) { free = false; at = null; show = ['LRU', 'LFU']; size = 3; fresh(); tape = list(v.keys).slice(0, 90).map((x) => x.slice(0, 6)); end = 0; t = 9; next = 0; flash = null; },
      trial(v, instant) { scene.stand(v); end = tape.length; const b = clamp(6 / end, .12, .5); beat = () => b; t = 0; next = .3; if (instant) { while (pos < end) feed(); t = 99; } },
      draw,
    };
    const keysOf2 = () => (at ? keysOf(S()).length : end), kept = { mix: 'steady' };
    const pick = (v) => { size = v.size; pace = v.pace; kept.mix = v.mix; };
    const start = () => { fresh(); let i = -1; make = own ? () => own[++i % own.length] : PATTERNS[kept.mix](dice(5)); t = 0; next = .2; flash = null; };
    if (mini) { free = true; size = 4; show = ['LRU']; pace = 1.5; fresh(); const r = dice(9); make = () => 'AABBCDEFG'[Math.floor(r() * 9)]; for (let k = 0; k < 14; k++) tape.push(make()); for (let k = 0; k < 9; k++) feed(); next = .4; }

    /* ---------- the picture ---------- */
    function draw(p) {
      const wide = !p.slim && !p.mini, W = p.w, H = p.h, c = p.mini ? 26 : wide ? 44 : 28, gap = p.mini ? 5 : wide ? 7 : 5, headX = p.mini ? W * .5 : wide ? W * .36 : W * .3, y0 = p.mini ? 12 : wide ? 14 : 5, n = Math.ceil(W / (c + gap)), age = flash ? real - flash.t : 9;
      /* the keys that are coming, and the ones that were */
      for (let j = -n; j <= n; j++) { const i = pos - 1 + j, k = tape[i]; if (k === undefined || i < 0) continue; const x = headX + j * (c + gap) - c / 2; if (x < -c - 60 || x > W + 60) continue; const now = j === 0 && flash; p.cell('t' + i, x, y0, c, c, k, { tint: tint(k), size: p.mini ? 15 : wide ? 20 : 15, warm: now ? 1 : 0, dim: j < 0 ? .85 : 0, a: j < 0 ? .75 : 1, thick: 3, stiff: 260 }); }
      if (!p.mini && wide) p.word('ask', 14, y0 + c + 20, 'asked for', { size: 14, a: pos < 5 ? 1 : 0 });
      const top = y0 + c + (p.mini ? 22 : wide ? 22 : 8), h = (H - top - (wide ? 10 : 4)) / show.length; show.forEach((name, r) => row(p, name, r, top + r * h, h, wide, W, [headX, y0 + c], age));
    }
    function row(p, name, r, y, h, wide, W, head, age) {
      const c = caches[name], alone = show.length === 1, pad = wide ? 5 : 2, left = p.mini ? 0 : wide ? 178 : 4, right = p.mini ? 0 : wide ? 168 : 4, e = note[name], hot = clamp(1 - age * 3.2); if (!p.mini) p.plate('pl' + name, wide ? 14 : 3, y + pad, W - (wide ? 28 : 6), h - pad * 2, { warm: 0, see: .5 });
      const line = p.mini || wide ? 0 : 17, mid = y + line + (h - line) / 2, areaX = left, areaW = W - left - right, low = p.mini ? 0 : wide ? 22 : 13, pos1 = [];
      if (name === 'ARC') arcRow(); else {
        const m = Math.min((areaW - 8) / size, (h - pad * 2 - line - low - (wide ? 14 : 5)) * 1.06, p.mini ? 44 : alone ? (wide ? 124 : 64) : wide ? 78 : 40), s = m * .86, x0 = areaX + (areaW - m * size) / 2, yy = mid - s / 2 - low / 2;
        for (let i = 0; i < size; i++) p.cell(`${name}:hole${i}`, x0 + i * m, yy, s, s, '', { ghost: 1, tint: GREY, a: .55, size: 10 });
        c.keys.forEach((k, i) => { const x = x0 + i * m, isNow = flash && k === flash.k, next = c.keys.length === size && i === size - 1; key(k, x, yy, s, isNow, { sub: p.mini || (h < 74 && !wide) ? '' : name === 'LFU' ? `×${c.count.get(k)}` : !wide && !alone ? '' : next ? 'next to go' : i === 0 ? 'newest' : '', subColor: next && name !== 'LFU' ? CORAL : SUB }); });
      }
      if (e && age < .34 && flash) { const q = pos1[0]; if (q) p.comet(arc(head, q, 0), ease(age / .3), e.hit ? BLUE : YELLOW, { r: p.mini ? 6 : wide ? 9 : 6, tail: .4 }); }
      if (p.mini) return; const l = tailFrom && pos > tailFrom ? c.log.slice(tailFrom - pos) : free ? c.log.slice(-60) : c.log, sum = l.reduce((a, b) => a + b, 0);
      if (wide) {
        p.word('n' + name, 30, mid - 6, name, { size: 25, weight: 800, color: PAPER }); WHY[name].forEach((w, i) => p.word(`w${name}${i}`, 30, mid + 14 + i * 17, w, { size: 13.5 })); p.num('h' + name, W - 152, mid - 2, sum, { size: 34, color: sum || !l.length ? PAPER : CORAL }); p.word('o' + name, W - 152 + p.text(String(sum), 34, 750) + 8, mid - 2, `of ${l.length} found`, { size: 14 });
      } else { p.word('n' + name, 11, y + pad + 15, name, { size: 14.5, weight: 780, color: PAPER }); p.word('o' + name, W - 11, y + pad + 15, `${sum} of ${l.length} found`, { size: 13, align: 'right', color: sum || l.length < 5 ? SUB : CORAL }); }
      /* one mark for each request: found or not */
      p.raw((g) => { const z = wide ? 8 : 5, cols = wide ? 13 : 16, shown = l.slice(-(wide ? 39 : 16)); shown.forEach((v, i) => { const x = wide ? W - 152 + (i % cols) * 10 : 48 + i * 7, yy = wide ? mid + 10 + Math.floor(i / cols) * 10 : y + pad + 7; g.fillStyle = v ? css(BLUE) : css(CORAL, .75); g.beginPath(); g.roundRect(x, yy, z, z, 1.5); g.fill(); }); });

      function key(k, x, yy, s, isNow, o = {}) { if (isNow) pos1[0] = [x + s / 2, yy + s / 2]; p.cell(`${name}:${k}`, x, yy, s, s, k, { tint: tint(k), size: s * .42, heat: isNow && e?.hit ? hot : 0, warm: isNow && e && !e.hit ? hot : 0, from: { x: head[0] - s / 2, y: head[1] - s / 2, quick: 1 }, out: [0, 34], slow: 1, ...o }); }
      function arcRow() {
        const L = [...c.t1.map((k) => [k, 0]), ...c.b1.map((k) => [k, 1])], R = [...c.t2.map((k) => [k, 0]), ...c.b2.map((k) => [k, 1])], big = Math.min(wide ? 56 : 32, (h - pad * 2 - line - low - 4) * .98), wOf = (l, s) => l.reduce((a, [, g]) => a + (g ? s * .6 : s), 0), room = areaW - 18, need = size * 2 + size * .6, s = Math.min(big, room / Math.max(need, 1)), z = s * .86, x0 = areaX + 8 + s * size * (wide ? .98 : 1), yy = mid - z / 2 - low / 2;
        let a = x0 - 4, b = x0 + 4; const box = [x0 - 4 - c.t1.length * s, x0 + 4 + c.t2.length * s]; if (c.t1.length + c.t2.length) p.plate('arcbox', box[0] - 5, yy - 6, box[1] - box[0] + 10, z + 13, { see: 0, r: 9, warm: e?.back ? hot : 0 });
        for (const [k, g] of L) { const q = g ? z * .62 : z; a -= g ? s * .6 : s; if (a < areaX - 30) continue; place(k, a + (g ? s * .6 - q : s - z) / 2, q, g); } for (const [k, g] of R) { const q = g ? z * .62 : z; place(k, b + (s - z) / 2, q, g); b += g ? s * .6 : s; }
        p.bar('mid', x0 - 1.2, yy - 9, 2.4, z + 19, { color: YELLOW, warm: e?.back ? hot : 0 }); if (wide) { p.word('once', x0 - 12, yy + z + 25, 'seen once', { size: 13.5, align: 'right' }); p.word('again', x0 + 12, yy + z + 25, 'seen again', { size: 13.5 }); }
        function place(k, x, q, g) { if (!g) key(k, x, yy, z, flash && k === flash.k); else p.cell(`${name}:${k}`, x, yy + (z - q) / 2, q, q, k, { ghost: 1, tint: tint(k).map((v) => v + 60), size: q * .42, heat: 0, warm: 0 }); }
      }
    }
    return scene;
  },
};
