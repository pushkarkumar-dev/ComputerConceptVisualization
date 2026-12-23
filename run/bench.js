/* One concept on the bench: follow it, guess, break it, take the mission. The frame is the one of pushkar1005.github.io/dsa.html and of
   the System Design articles (system-design/src/live/bench.js). What moves in the picture comes from run/scenes/<id>.js. */
import { createPen, clamp } from './pen.js';
import { createSound } from './sound.js';
import { createBoard } from './board.js';
import { SCENES, ORDER, nextOf } from './scenes.js';
import { recall, keep, solved, solve, reviews, review, LEVELS, TICK, esc, rich } from './store.js';

const $ = (id) => document.getElementById(id), root = $('bench'), id = new URLSearchParams(location.search).get('id') || '';
const calm = matchMedia('(prefers-reduced-motion: reduce)'), glide = () => (calm.matches ? 'auto' : 'smooth'), phone = () => innerWidth <= 980;
const ICON = { play: '<svg viewBox="0 0 18 18" aria-hidden="true"><path d="M4 2l12 7-12 7z"/></svg>', pause: '<svg viewBox="0 0 18 18" aria-hidden="true"><path d="M3 2h4v14H3zM11 2h4v14h-4z"/></svg>' };
const get = (f) => fetch(`data/${f}.json`).then((r) => { if (!r.ok) throw new Error(`${f}: ${r.status}`); return r.json(); });
const tidy = (t) => t.replace(/\s+—\s+/g, ': '), brief = (t) => tidy(t).split(/: | \(/)[0], val = (x, ...a) => (typeof x === 'function' ? x(...a) : x);
const href = (x) => `card.html?id=${x}`;

/* ---------- what every concept has: shelf, title, the texts ---------- */
function head(card, cards, topics, made) {
  const topic = topics.find((t) => t.id === card.topic), all = cards.filter((c) => c.topic === card.topic), live = all.filter((c) => SCENES[c.id]).sort((a, b) => ORDER.indexOf(a.id) - ORDER.indexOf(b.id)), rest = all.filter((c) => !SCENES[c.id]);
  document.title = `${tidy(card.title)}. Concept visualizations`; $('topic').textContent = topic?.label || ''; $('name').textContent = tidy(card.title); $('rule').textContent = made?.rule || '';
  const one = (c) => `<a href="${href(c.id)}"${c.id === id ? ' aria-current="page"' : ''}>${esc(brief(c.title))}${solved(c.id) ? TICK : ''}</a>`;
  $('books').innerHTML = live.map(one).join('') + (rest.length ? `<span class="later">${live.length ? 'Notes only' : 'Notes, no picture yet'}</span>` + rest.map(one).join('') : '');
  const here = $('books').querySelector('[aria-current]'); if (here) { const b = $('books'), x = here.offsetLeft - b.offsetLeft; b.scrollLeft = x + here.offsetWidth > b.clientWidth - 40 ? x - 4 : 0; }
}
let list = [];      // all cards, for the names of the others
const nextLink = (from) => { const n = nextOf(from), name = brief(list.find((c) => c.id === n.id)?.title || ''); return `<a class="next-one" href="${href(n.id)}">${n.ask ? `Next: ${esc(name)}<b>${esc(n.ask)}</b>` : `Next<b>${esc(name)}</b>`}</a>`; };
/* "Read", the first tab: the whole explanation, from zero */
const point = (k) => rich(k.replace(/^([^:.*]{3,44}): (\S)/, (_, a, b) => `**${a}.** ${b.toUpperCase()}`));
function readPane(note) {
  const box = $('paneRead'), st = note.start, more = $('paneMore'), first = document.createElement('div'), last = document.createElement('div');
  first.innerHTML = `<h2>New to this? Start here</h2>${st.text.map((t) => `<p>${rich(t)}</p>`).join('')}<h2>The words in the picture</h2><dl class="terms">${st.words.map(([w, m]) => `<div><dt>${esc(w).replace(/_/g, '_<wbr>')}</dt><dd>${rich(m)}</dd></div>`).join('')}</dl><h2>How it works</h2><ul>${note.key_concepts.map((k) => `<li>${point(k)}</li>`).join('')}</ul>`;
  const at = [...box.querySelectorAll('h2')], idea = at.find((h) => h.textContent === 'The idea'); idea.textContent = 'To remember'; const wrong = at.find((h) => h.textContent === 'What people get wrong'); idea.before(wrong, wrong.nextElementSibling);
  last.innerHTML = more.innerHTML; more.innerHTML = ''; box.prepend(...first.childNodes); (box.querySelector('.next-one') || box.querySelector('.know')).before(...last.childNodes);
  /* what a beginner needs stays open, the rest is one line each */
  [...box.children].filter((e) => e.tagName === 'H2').slice(2).forEach((h) => { const d = document.createElement('details'), t = document.createElement('summary'); d.className = 'part-of'; d.open = h.textContent === 'How it works'; t.textContent = h.textContent; h.before(d); d.append(t); for (let e = h.nextElementSibling; e && !e.matches('h2, .next-one, .know'); e = h.nextElementSibling) d.append(e); h.remove(); });
}
function shortPane(note, made) {
  $('paneRead').innerHTML = `<h2>The idea</h2><p>${rich(note.gist)}</p><h2>What people get wrong</h2><ul>${note.gotchas.map((g) => `<li>${rich(g)}</li>`).join('')}</ul><h2>In an interview</h2><p>${rich(note.interview_angle)}</p>${made ? nextLink(id) : ''}
    <div class="know"><p>How well do you know it? Kept in this browser only.</p><div class="either" role="group" aria-label="How well do you know it?">${LEVELS.map(([k, t]) => `<button type="button" data-level="${k}" aria-pressed="false">${t}</button>`).join('')}</div><textarea rows="2" aria-label="Your notes" placeholder="Your notes" hidden></textarea><p role="status"></p></div>`;
  const box = $('paneRead').querySelector('.know'), t = box.querySelector('textarea'), show = () => { const r = reviews()[id]; box.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(r?.confidence === b.dataset.level))); t.hidden = !r; if (r) { t.value = r.notes || ''; box.lastElementChild.textContent = `Last reviewed on ${new Date(r.last_reviewed + 'T12:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}.`; } };
  box.onclick = (e) => { const b = e.target.closest('[data-level]'); if (b) { review(id, b.dataset.level, t.value); show(); } }; t.onchange = () => { review(id, reviews()[id].confidence, t.value); show(); }; show();
}
function morePane(card, note) {
  const qs = note.common_questions.map((q, n) => (note.answers?.[n] ? `<details><summary>${esc(q)}</summary><p>${rich(note.answers[n])}</p></details>` : `<li>${esc(q)}</li>`)).join(''), link = (l, sub) => `<li><a href="${esc(l.url)}">${esc(tidy(l.label))}<span>${esc(sub)}</span></a></li>`;
  const KIND = { paper: 'Paper', book: 'Book', blog: 'Article', docs: 'Documentation', video: 'Video', interactive: 'Interactive page', article: 'Article', lab: 'Build it yourself', code: 'Source code', rfc: 'Standard', talk: 'Talk', mixed: 'Documentation' }, MINE = { article: 'My article, with the system running', lab: 'My lab: you build it yourself', interactive: 'My DSA page, with the code running' }, mine = note.mine || [];
  $('paneMore').innerHTML = `<h2>Questions</h2>${note.answers ? qs : `<ul>${qs}</ul>`}${mine.length ? `<h2>Go on with me</h2><ul class="links">${mine.map((l) => link(l, MINE[l.kind] || KIND[l.kind] || 'My page')).join('')}</ul>` : ''}<h2>Sources</h2><ul class="links">${card.sources.map((l) => link(l, KIND[l.kind] || 'Source')).join('')}</ul>`;
  const n = card.sources.length; $('more').dataset.rest = `${note.common_questions.length} questions, ${n === 1 ? '1 source' : n + ' sources'}`;
}

/* a few concepts that move, the ones of the same topic first */
const others = (cards, topic, most) => { const at = (x) => cards.find((c) => c.id === x), l = ORDER.filter((x) => x !== id && at(x)); return [...l.filter((x) => at(x).topic === topic), ...l.filter((x) => at(x).topic !== topic)].slice(0, most).map((x) => `<a class="btn" href="${href(x)}">${esc(brief(at(x).title))}</a>`).join(''); };

/* ---------- a concept that has notes, but no picture ---------- */
function plain(card, note, cards) {
  root.classList.remove('reads'); root.classList.add('plain'); $('rule').hidden = true; const v = $('view'); v.tabIndex = 0; v.setAttribute('role', 'region'); v.setAttribute('aria-label', 'What to know'); $('sayText').innerHTML = rich(card.takeaway); $('notes').hidden = false; $('notes').innerHTML = `<h2>What to know</h2><ul>${note.key_concepts.map((k) => `<li>${rich(k)}</li>`).join('')}</ul>`;
  $('paneFollow').hidden = true; $('paneRead').hidden = false; $('deckFollow').hidden = true; $('these').hidden = false;
  $('these').innerHTML = `<span>These move:</span>${others(cards, card.topic, 5)}`; $('tabs').hidden = true;
  const more = (open) => { $('paneRead').hidden = open; $('paneMore').hidden = !open; root.dataset.tab = open ? 'more' : 'follow'; $('more').setAttribute('aria-expanded', String(open)); $('more').innerHTML = open ? 'Back to the short version' : `Read more <span>${$('more').dataset.rest}</span>`; };
  $('more').onclick = () => more($('paneMore').hidden); more(false); window.__ready = true;
}
/* ---------- a concept that runs ---------- */
function bench(card, note, made) {
  const sound = createSound(), pen = createPen($('stage')); let mute = false;
  const scene = made.create({ calm: calm.matches, ring: (kind, ...a) => { if (!mute && seen && !document.hidden) sound[kind](...a); } }), mission = scene.mission;
  let mode = 'follow', at = 'Follow', ch = 0, i = 0, playing = false, speed = 1, wait = 0, age = 0, landed = true, ended = false, asking = null, bet = null, roll = null, seen = true, last = 0, slow = 0, idle = 0;
  const given = new Map(), steps = () => scene.chapters[ch].steps, key = () => `${ch}:${i}`, now = () => steps()[i];
  const chose = recall('study-guess'); let guess = chose !== '0', patient = chose === '1';           // somebody who never touched the button is asked, but the show goes on by itself
  $('made').textContent = made.made || '';

  /* the sentence on top, and the buttons next to it: [words, what it does, number]. Left alone while they stay the same, so focus is not lost */
  let told = '', doing = '', shape = '', level = 0, due = false;
  const say = (html, cls = '') => { if (told === html + cls) return; told = html + cls; $('say').className = 'say ' + cls; $('sayText').innerHTML = html; fit(); };
  /* smaller type before a word is cut off. While only the numbers in a sentence change, its size stays the same */
  const tall = (e) => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect().height; };      // the words alone, without the finger area around them
  function fit() {
    if (due) return; due = true; queueMicrotask(() => {
      due = false; const box = $('say'), r = box.getBoundingClientRect(), full = () => [$('sayText'), ...box.querySelectorAll('.btn')].some((e) => { const q = e.getBoundingClientRect(); return q.height && (q.top < r.top + 4 || q.bottom > r.bottom - 4 || (e.tagName === 'BUTTON' && tall(e) > q.height - 1)); }), now = innerWidth + mode + $('sayText').textContent.replace(/[\d.,]+/g, '#') + doing;
      if (now !== shape) level = 0; shape = now; for (box.dataset.fit = level; level < 4 && full(); box.dataset.fit = level) level++;
    });
  }
  const small = matchMedia('(max-width: 640px)');
  /* On a phone a choice is made with the thumb: the buttons stand in the deck for that moment, and the picture stays where it is */
  function place() { const box = $('sayDo'), down = small.matches && mode === 'follow' && box.children.length > 1, to = down ? $('deckFollow') : $('say'); root.toggleAttribute('data-choice', down); if (box.parentNode !== to) to.append(box); fit(); }
  function act(...l) {
    const box = $('sayDo'), k = l.map((x) => x[0]).join('|'); l.forEach(([, fn], n) => { if (k === doing) box.children[n].onclick = fn; }); if (k === doing) { place(); return; } const had = box.contains(document.activeElement); doing = k; box.hidden = !l.length; box.classList.toggle('many', l.length > 2); box.classList.toggle('short', l.every(([t]) => t.length < 9)); box.dataset.n = l.length;
    box.replaceChildren(...l.map(([t, fn, n]) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn'; if (n) { const x = document.createElement('i'); x.textContent = n; b.append(x); } b.append(t); b.onclick = fn; return b; })); place(); if (had) (box.firstChild || $('play')).focus({ preventScroll: true });
  }
  const rolling = (el, ms, fn) => { roll?.el.classList.remove('roll'); roll = null; if (!el || calm.matches) return; el.classList.add('roll'); el.style.setProperty('--r', 0); roll = { el, ms, left: ms, fn }; };

  /* ---------- follow ---------- */
  const icon = () => { const over = ended && ch === scene.chapters.length - 1; $('play').innerHTML = asking ? ICON.play + 'Skip' : playing ? ICON.pause + 'Pause' : ICON.play + (over ? 'Again' : 'Play'); };
  function play(on) {
    if (intro && on) { watch(); return; } if (asking) { if (on) skip(); return; }
    if (on && ended) { if (ch === scene.chapters.length - 1) { given.clear(); chapter(0); } else chapter(ch + 1); }
    playing = on; $('sayText').setAttribute('aria-live', on ? 'off' : 'polite'); icon();
  }
  const HEARD = { ok: 'Right.', no: 'Not this time.' };
  function speak() {
    const s = now(), text = rich(val(s.s)); if (!bet) return say(text, s.bad && landed ? 'bad' : '');
    const { q, pick } = bet, right = q.right(), ok = pick === right; if (!landed) return say(pick === null ? 'Watch.' : `You say <b>${esc(q.options[pick].t || q.options[pick])}</b>. Watch.`);
    const why = !ok && pick !== null && q.options[pick].no ? esc(q.options[pick].no) + ' ' : ''; say((pick === null ? '' : `<b class="${ok ? 'ok' : 'no'}">${ok ? HEARD.ok : HEARD.no}</b> `) + why + text);
  }
  function go(n, { instant = calm.matches, on = null } = {}) {
    if (intro) { intro = null; foot(); } asking = null; ended = false; bet = on; rolling(); act(); i = clamp(n, 0, steps().length - 1); landed = instant; age = 0; idle = 0; mute = instant; scene.follow(ch, i, instant); if (instant) pen.jump(); mute = false;
    if (!instant) sound.step(.15 + .7 * i / Math.max(1, steps().length - 1), now().key ? 'bright' : 'plain'); speak(); rows(); deck(); wait = reading(); if (instant) settle(true); icon();
  }
  /* While somebody reads what it is about, the picture goes through its first steps again and again, without questions and without a sound,
     under one sentence that stays. Any control ends that, and "Now watch it" begins at the beginning */
  let intro = null;
  function quietly() { const l = scene.chapters[0].steps, n = l.findIndex((s) => s.ask || s.bad); chapter(0); playing = false; intro = { k: 0, n: clamp(n < 0 ? l.length : n, 1, 3), wait: 1100 }; mute = true; say(rich(note.start.see)); icon(); }
  function round(ms) { idle = 0; scene.tick(ms / 1000); if (scene.rest && (intro.wait -= ms) < 0) { intro.k = (intro.k + 1) % intro.n; intro.wait = intro.k === intro.n - 1 ? 2000 : 1100; scene.follow(0, intro.k, false); } }
  const watch = () => { intro = null; mute = false; tab('Follow'); wide = 0; room(); chapter(0); play(!calm.matches); };
  const reading = () => 1500 + $('sayText').textContent.length * 36;
  /* the picture of this step has come to rest */
  function settle(quiet) {
    landed = true; if (bet) { const ok = bet.pick === bet.q.right(); if (bet.pick !== null) { given.set(key(), ok); if (!quiet) sound[ok ? 'yes' : 'no'](); } else given.set(key(), null); tally(); } speak(); rows(); wait = Math.max(bet || now().key ? 2100 : 1100, reading() - (bet ? 0 : age));
  }
  function rows() {
    $('parts').querySelectorAll('.part').forEach((p, n) => { p.toggleAttribute('data-on', n === ch); p.toggleAttribute('data-past', n < ch); p.querySelector('.part-head').setAttribute('aria-expanded', String(n === ch)); });
    const l = $('parts').querySelectorAll('.part[data-on] .hop'); l.forEach((b, n) => { const s = steps()[n], veil = guess && s.ask && !given.has(`${ch}:${n}`) && (n > i || (n === i && !landed)); b.toggleAttribute('data-past', n < i); b.toggleAttribute('data-veil', !!veil); if (n === i) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); });
    const c = l[i], box = $('paneFollow'); if (c && !box.hidden && box.scrollHeight > box.clientHeight + 4) { const t = c.offsetTop - box.offsetTop; if (t < box.scrollTop + 60 || t + c.offsetHeight > box.scrollTop + box.clientHeight - 60) box.scrollTo({ top: t - box.clientHeight / 2 + 30, behavior: glide() }); }
  }
  function deck() { const s = $('scrub'), n = steps().length; s.max = n - 1; s.value = i; s.style.setProperty('--p', (n > 1 ? i / (n - 1) * 100 : 0) + '%'); s.setAttribute('aria-valuetext', `Step ${i + 1} of ${n}: ${now().t}`); $('count').textContent = `${i + 1} of ${n}`; }
  function chapter(n) { ch = n; const l = steps(); $('marks').innerHTML = l.map((s, k) => (s.key || s.ask ? `<i style="left:${k / Math.max(1, l.length - 1) * 100}%"></i>` : '')).join(''); go(0); }
  const jumpTo = (n, k = 0) => { if (at !== 'Follow') tab('Follow'); ch = n; chapter(n); if (k) go(k); };
  function onward() { if (i >= steps().length - 1) finish(); else if (guess && steps()[i + 1].ask && !given.has(`${ch}:${i + 1}`)) ask(i + 1); else go(i + 1); }
  function finish() {
    ended = true; const more = scene.chapters[ch + 1], l = [...given.values()].filter((x) => x !== null), good = l.filter(Boolean).length;
    if (more) { say(`<b>${esc(more.name)}.</b> ${rich(more.hook)}`); act(['Go on', () => { const p = playing; chapter(ch + 1); playing = p || !calm.matches; icon(); }]); if (playing) rolling($('sayDo').firstChild, 5200, () => { chapter(ch + 1); }); icon(); return; }
    playing = false; if (l.length && good === l.length) sound.win(); say((l.length ? `<b>You got ${good} of ${l.length}.</b> ` : '') + rich(val(scene.close)), 'done'); act(['Break it', () => tab('Break')], ['Take the mission', () => tab('Mission')]); icon();
  }

  /* ---------- guess first ---------- */
  const tally = () => { const l = [...given.values()].filter((x) => x !== null); $('score').textContent = guess && l.length ? `${l.filter(Boolean).length} of ${l.length} right` : ''; };
  function ask(n) {
    if (intro) { intro = null; mute = false; foot(); } const q = steps()[n].ask; asking = { n, q }; act(); $('sayText').setAttribute('aria-live', 'polite'); say(rich(val(q.q))); act(...q.options.map((o, k) => [o.t || o, () => answer(k), k + 1])); icon(); rolling(patient || !playing ? null : $('play'), 15000, skip); lift();
  }
  /* on a phone the answers make the deck higher: the page moves up a little, so that the whole picture stays in sight */
  function lift() { if (!small.matches) return; const y = (e) => $(e).getBoundingClientRect(), need = Math.ceil(y('view').bottom - y('deck').top) + 2; if (need > 2 && y('say').top > need) scrollBy({ top: need, behavior: glide() }); }
  function answer(pick) { if (!asking) return; const { n, q } = asking; patient = true; sound.step(.5, 'soft'); go(n, { on: { q, pick } }); if (!calm.matches) { playing = true; icon(); } }
  function skip() { const { n, q } = asking; go(n, { on: { q, pick: null } }); }
  function setGuess(on) { guess = patient = on; keep('study-guess', on ? '1' : '0'); $('guess').setAttribute('aria-pressed', String(on)); if (!on && asking) { const p = playing; go(asking.n); playing = p; } else if (on) { given.clear(); if (mode === 'follow') { chapter(ch); play(!calm.matches); } } tally(); rows(); icon(); }

  /* ---------- break it ---------- */
  let heard = '';      // what a screen reader was told last: the sentence without its numbers, which change all the time
  const dials = createBoard({ knobs: scene.knobs, dials: $('dials'), pane: $('paneBreak'), lead: scene.lead, change(v, what) { close(); sound.step(what.at ?? .5, 'soft'); scene.set(v, what.id); after(); if (what.id === '*' || scene.knobs.some((k) => k.id === what.id && k.kind !== 'dial')) toStage(); }, press(x) { close(); scene.press(x); after(); toStage(); } });
  $('reset').onclick = () => { dials.reset(); scene.free(dials.values); after(); }; $('runOn').onclick = leap; $('runOn').hidden = !calm.matches;
  /* something was changed: say so at once. With reduced motion the picture shows how things are a moment later, and runs on when it is asked to */
  function after() { slow = 0; if (calm.matches && mode === 'break') leap(); }
  function leap() { for (let k = 0; k < 60; k++) scene.tick(.05); slow = 0; idle = 0; }
  function tell() {
    const t = scene.tell(), html = rich(t.text), plainly = html.replace(/<[^>]+>/g, '').replace(/[\d.,]+/g, '#'); say(html, t.bad ? 'bad' : ''); if (plainly !== heard) { heard = plainly; $('told').textContent = $('sayText').textContent; }
    act(...(t.acts || []).map(([w, fn]) => [w, () => { fn(dials); sound.add(); after(); }]));
    $('meters').replaceChildren(...scene.meters().map(([n, x, bad]) => { const d = document.createElement('div'), a = document.createElement('dt'), b = document.createElement('dd'); a.textContent = n; b.textContent = x; d.append(a, b); d.classList.toggle('bad', !!bad); return d; })); dials.sync();
  }
  if (scene.own) {
    /* a low window keeps its height for the picture: there the text field stands in the panel */
    const low = matchMedia('(min-width: 981px) and (max-height: 820px)'), park = () => { const pane = $('paneBreak'), lead = pane.querySelector('.lead'); if (!low.matches) $('deckFollow').after($('inputs')); else if (lead) lead.after($('inputs')); else pane.prepend($('inputs')); }; low.addEventListener('change', park); park();
    const f = $('inputs'), o = scene.own; f.innerHTML = `<label>${esc(o.label)}<input name="own" spellcheck="false" autocomplete="off" /></label><button class="btn" type="submit">${esc(o.go)}</button><p id="note" role="status"></p>`; f.own.value = o.value;
    f.onsubmit = (e) => { e.preventDefault(); const bad = o.run(f.own.value); $('note').textContent = bad || ''; $('note').className = bad ? 'err' : ''; if (!bad) dials.loose(o.instead || []); after(); if (!bad) toStage(); };
  }

  /* ---------- mission: a shortcut that sounds right ---------- */
  let tries = 0, trial = null, form = null, demo = null, touched = false;
  /* Before the first change the shortcut plays by itself, without a sound: with these numbers it is true. After a change the picture waits for "Try it", so it gives nothing away */
  function rehearse(on) { demo = on && !touched && !calm.matches && mission.check({ ...form.values }).ok === 'same' ? { on: false, wait: 1500 } : null; mute = !!demo; words(demo ? 'This is the shortcut. So far it holds.' : 'Your run plays in the picture.'); }
  const words = (t) => { $('these').querySelector('span').textContent = t; }, call = (on) => [$('tryIt'), $('tryDeck')].forEach((b) => b.classList.toggle('call', on));
  function quest() {
    $('paneMission').innerHTML = `<h2>${esc(mission.name)}</h2><p>${rich(mission.tempt)}</p><p class="goal">${rich(mission.goal)}</p><div class="set"></div><div class="row"><button class="btn main" type="button" id="tryIt">Try it</button><button class="btn hint" type="button" aria-expanded="false">Hint</button><button class="btn one" type="button" hidden>Show me one</button></div><p class="tip" role="status"></p><div class="verdict" role="status" hidden></div>`;
    form = createBoard({ knobs: mission.knobs, pane: $('paneMission').querySelector('.set'), change(v, what) { touched = true; rehearse(false); call(true); if (what.id !== 'keys') sound.step(what.at ?? .5, 'soft'); if (!trial || trial.over) scene.stand?.(v); } });
    $('tryIt').onclick = tryIt; $('paneMission').querySelector('.hint').onclick = (e) => { const tip = $('paneMission').querySelector('.tip'), on = !tip.textContent; tip.textContent = on ? mission.hint : ''; e.currentTarget.setAttribute('aria-expanded', String(on)); if (on && !phone()) bring(tip); };
    $('paneMission').querySelector('.one').onclick = () => { touched = true; rehearse(false); call(true); form.set(mission.breaks); scene.stand?.(form.values); verdict('same', 'This one breaks it. Can you see why? Then press Try it.'); trial = null; tries = -99; };
  }
  const verdict = (kind, html) => { const v = $('paneMission').querySelector('.verdict'); v.className = 'verdict ' + kind; v.innerHTML = html; v.hidden = !html; if (html && !phone()) bring(v); };
  /* the whole verdict comes into the panel, and the panel starts with a whole line, not with half of one */
  function bring(v) { const box = $('paneMission'), row = box.querySelector('.row'); box.querySelectorAll('.tip, .verdict').forEach((e) => { e.style.marginBottom = ''; }); row.style.position = 'static'; const y = (e) => e.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop, need = y(v) + v.offsetHeight + 16 - box.clientHeight; if (need <= 0) { row.style.position = ''; box.scrollTo({ top: 0, behavior: glide() }); return; } const tops = [...box.children, ...box.querySelector('.set').children].filter((e) => e.offsetHeight).map((e) => y(e) - 5).sort((a, b) => a - b); row.style.position = ''; const to = Math.min(y(v) - 5, tops.find((t) => t >= need) ?? need), miss = to - (box.scrollHeight - box.clientHeight); if (miss > 0) v.style.marginBottom = miss + 'px'; box.scrollTo({ top: to, behavior: glide() }); }
  function tryIt() {
    const v = { ...form.values }, r = mission.check(v); if (r.ok === 'illegal') { trial = null; verdict('err', rich(r.said)); return; }
    verdict('same', ''); touched = true; rehearse(false); call(false); trial = { r, v, over: false }; mute = calm.matches; scene.trial(v, calm.matches); mute = false; say(rich(val(mission.watch, v))); act(); if (calm.matches) judge(); toStage();
  }
  function judge() {
    trial.over = true; const { r, v } = trial, won = r.ok === 'broken', shown = tries < 0; if (!won) { tries++; sound.no(); say(rich(r.said)); verdict('same', `<p><b>It holds.</b> ${rich(r.said)}</p>`); if (tries >= 3 || shown) $('paneMission').querySelector('.one').hidden = false; act(); return; }
    sound.win(); say(rich(r.said), 'bad'); act(['Watch it again', () => { scene.trial(v, calm.matches); if (calm.matches) return; trial.over = false; say(rich(val(mission.watch, v))); act(); }]); verdict('won', `<p><b>${shown ? 'There it is.' : 'You broke it.'}</b> ${rich(r.said)}</p><p>${rich(mission.why)}</p>${nextLink(id)}`);
    if (!shown && solve(id)) { $('tabMission').insertAdjacentHTML('beforeend', TICK); $('books').querySelector('[aria-current]')?.insertAdjacentHTML('beforeend', TICK); } tries = Math.max(0, tries);
  }

  /* ---------- real buttons over the things in the picture, for touch, the keyboard and screen readers ---------- */
  let map = '';
  function holds() {
    const l = mode === 'break' && scene.spots ? scene.spots() : [], k = JSON.stringify(l.map((s) => [s.id, s.label, s.x | 0, s.y | 0, s.w | 0, s.h | 0, !!s.off])) + pen.k; if (k === map) return; map = k; const box = $('holds'), old = new Map([...box.children].map((b) => [b.dataset.id, b])), z = pen.k;
    for (const s of l) { let b = old.get(s.id); if (!b) { b = document.createElement('button'); b.type = 'button'; b.dataset.id = s.id; box.append(b); } old.delete(s.id); b.setAttribute('aria-label', s.label); b.title = s.label; b.disabled = !!s.off; const W = Math.max(24, s.w * z), H = Math.max(24, s.h * z); b.style.cssText = `left:${(s.x + s.w / 2) * z - W / 2}px;top:${(s.y + s.h / 2) * z - H / 2}px;width:${W}px;height:${H}px${s.round ? ';border-radius:50%' : ''}`; } old.forEach((b) => b.remove());
  }
  $('holds').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; const c = scene.press(b.dataset.id); if (c) open(c, b); else { close(); after(); } slow = 0; };
  let opener = null;
  function open(c, b) {
    opener = b.dataset.id;
    $('cardName').textContent = c.name; $('cardWhat').textContent = c.what; $('cardDo').replaceChildren(...c.acts.map(([t, fn]) => { const x = document.createElement('button'); x.type = 'button'; x.className = 'btn'; x.textContent = t; x.onclick = () => { fn(dials); close(); after(); }; return x; })); const k = $('card'), v = $('view'); k.hidden = false; (k.querySelector('.card-do .btn') || $('cardClose')).focus({ preventScroll: true }); if (innerWidth <= 640) { k.style.cssText = `--deck: ${$('deck').offsetHeight}px`; return; }
    const right = b.offsetLeft + b.offsetWidth + 10, w = k.offsetWidth, h = k.offsetHeight; k.style.left = clamp(right + w < v.clientWidth ? right : b.offsetLeft - w - 10, 8, Math.max(8, v.clientWidth - w - 8)) + 'px'; k.style.top = clamp(b.offsetTop + b.offsetHeight / 2 - h / 2, 8, Math.max(8, v.clientHeight - h - 8)) + 'px';
  }
  const close = () => { const k = $('card'), had = k.contains(document.activeElement); k.hidden = true; if (had) ([...$('holds').children].find((b) => b.dataset.id === opener) || $('tabBreak')).focus({ preventScroll: true }); }; $('cardClose').onclick = close;

  /* ---------- tabs ---------- */
  const TABS = ['Read', 'Follow', 'Break', 'Mission'], toStage = () => { if (phone()) $('say').parentNode.scrollIntoView({ block: 'start', behavior: glide() }); };
  const foot = () => { $('more').innerHTML = at !== 'Read' ? `Read the explanation <span>${$('more').dataset.rest}</span>` : intro ? 'Now watch it <span>Step by step, and it asks you what happens next</span>' : { follow: 'Go on watching', break: 'Back to Break it', mission: 'Back to the mission' }[mode]; };
  function tab(name) {
    if (intro && name === 'Follow') { watch(); return; } if (intro && name !== 'Read') { intro = null; mute = false; }
    const was = at; at = name; for (const n of TABS) { $('pane' + n).hidden = n !== name; const t = $('tab' + n); t.setAttribute('aria-selected', String(n === name)); t.tabIndex = n === name ? 0 : -1; } root.dataset.tab = name.toLowerCase(); close();
    foot(); if (name === 'Read') { if (was !== name) $('pane' + name).scrollTop = 0; return; }
    const next = name.toLowerCase(), old = mode; mode = next; root.dataset.mode = mode; $('deckFollow').hidden = mode !== 'follow'; $('deckBreak').hidden = mode !== 'break'; $('inputs').hidden = mode !== 'break' || !scene.own; $('these').hidden = mode !== 'mission'; if (old === mode) { if (was === 'Read') up(); return; } rolling(); asking = null; if (form) rehearse(false); mute = false; act(); pen.clear(); map = ''; $('holds').replaceChildren(); sound.quiet();
    if (mode === 'follow') { const n = i; go(n, { instant: true }); play(!calm.matches && !ended); } else playing = false;
    $('sayText').setAttribute('aria-live', mode === 'break' ? 'off' : 'polite');
    if (mode === 'break') { heard = ''; dials.reset(); scene.free(dials.values); after(); } if (mode === 'mission') { trial = null; if (!form) quest(); scene.stand?.(form.values); say(rich(mission.say)); rehearse(true); call(true); }
    up();
  }
  const up = () => { if (innerWidth <= 640) scrollTo({ top: $('tabs').getBoundingClientRect().top + scrollY - 6, behavior: glide() }); };

  /* ---------- wiring ---------- */
  $('parts').innerHTML = scene.chapters.map((c, n) => `<li class="part"><button type="button" class="part-head" data-ch="${n}" aria-expanded="false"><i>${n + 1}</i><span><b>${esc(c.name)}</b>${esc(c.hook)}</span></button><ol class="trip">${c.steps.map((s, k) => `<li><button type="button" class="hop" data-at="${n}:${k}"><b>${esc(s.t)}</b><i>What happens here?</i></button></li>`).join('')}</ol></li>`).join('');
  $('parts').onclick = (e) => { const h = e.target.closest('.hop'), p = e.target.closest('.part-head'); if (h) { const [a, b] = h.dataset.at.split(':').map(Number), s = scene.chapters[a].steps[b], p2 = playing; if (a !== ch) { ch = a; chapter(a); } if (guess && s.ask && !given.has(h.dataset.at)) { if (b && i !== b - 1) go(b - 1, { instant: true }); playing = p2; ask(b); } else { playing = false; go(b); } } else if (p) { chapter(+p.dataset.ch); play(!calm.matches); } if (h || p) toStage(); };
  const back = () => { if (asking) { const n = asking.n - 1; asking = null; playing = false; go(n); } else { playing = false; go(ended ? i : i - 1); } icon(); }, on1 = () => { if (asking) { skip(); return; } playing = false; if (ended) { if (scene.chapters[ch + 1]) chapter(ch + 1); } else onward(); icon(); };
  $('play').onclick = () => play(!playing || !!asking); $('prev').onclick = back; $('next').onclick = on1; $('scrub').oninput = (e) => { playing = false; go(+e.target.value); icon(); };
  $('jump').onclick = () => { playing = false; if (asking) { skip(); return; } const l = steps(), n = l.findIndex((s, k) => k > i && (s.key || s.ask)); if (n < 0) { if (scene.chapters[ch + 1]) { chapter(ch + 1); } else finish(); } else if (guess && l[n].ask && !given.has(`${ch}:${n}`)) { go(n - 1, { instant: true }); ask(n); } else go(n); icon(); };
  $('speed').onclick = () => { speed = speed === 1 ? 2 : speed === 2 ? .5 : 1; $('speed').textContent = 'Speed: ' + (speed === .5 ? 'slow' : speed === 1 ? 'normal' : 'fast'); };
  $('sound').setAttribute('aria-pressed', String(sound.on)); $('sound').onclick = () => $('sound').setAttribute('aria-pressed', String(sound.toggle()));
  $('guess').setAttribute('aria-pressed', String(guess)); $('guess').onclick = () => setGuess(!guess);
  $('more').onclick = () => tab(at !== 'Read' ? 'Read' : mode === 'follow' ? 'Follow' : mode === 'break' ? 'Break' : 'Mission'); TABS.forEach((n) => { $('tab' + n).onclick = () => tab(n); }); if (solved(id)) $('tabMission').insertAdjacentHTML('beforeend', TICK);
  $('tabs').onkeydown = (e) => { const n = TABS.findIndex((x) => $('tab' + x) === document.activeElement); if (n < 0 || !/Arrow(Left|Right)/.test(e.key)) return; const x = TABS[(n + (e.key === 'ArrowRight' ? 1 : TABS.length - 1)) % TABS.length]; tab(x); $('tab' + x).focus(); e.preventDefault(); e.stopPropagation(); };
  $('these').innerHTML = `<button class="btn main" type="button" id="tryDeck">Try it</button><span>Your run plays in the picture.</span><button class="btn" type="button">Speed: normal</button>`; $('tryDeck').onclick = tryIt; $('these').lastChild.onclick = (e) => { $('speed').click(); e.currentTarget.textContent = $('speed').textContent; };
  document.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.target.closest('input:not([type=range]), textarea, select, summary')) return; if (e.key === 'Escape') { if (e.defaultPrevented) return; if (!$('card').hidden) close(); else if (!document.querySelector('.nav-dropdown.open, #navLinks.open')) location.href = 'index.html'; return; } if (mode !== 'follow' || at === 'Read') return;
    if (e.key === ' ' && !e.target.closest('button, a')) { e.preventDefault(); play(!playing || !!asking); } else if (asking && /^[1-9]$/.test(e.key) && asking.q.options[e.key - 1]) answer(e.key - 1); else if (e.key === 'ArrowRight' && e.target.type !== 'range') on1(); else if (e.key === 'ArrowLeft' && e.target.type !== 'range') back();
  });
  new IntersectionObserver((l) => { seen = l.at(-1).isIntersecting; if (!seen) sound.quiet(); }).observe($('view')); new ResizeObserver(() => { if (pen.fit()) { pen.jump(); idle = 0; map = ''; paint(0); fit(); } }).observe($('view'));
  /* on a phone the whole picture stands above the deck when the page opens, also under a long title */
  const probe = document.createElement('div'); probe.style.cssText = 'position:fixed;top:0;height:100svh;visibility:hidden;pointer-events:none'; document.body.append(probe); let wide = 0;
  function room() { if (innerWidth === wide) return; wide = innerWidth; const v = $('view'), h = probe.offsetHeight; v.style.height = ''; if (small.matches && mode === 'follow') { const free = h - (v.getBoundingClientRect().top + scrollY) - $('deck').offsetHeight - 2; if (free < v.offsetHeight) v.style.height = Math.max(206, free) + 'px'; } place(); }
  addEventListener('resize', room);

  function paint(dt) { pen.begin(dt, calm.matches); scene.draw(pen); pen.end(); }
  function loop(t) { requestAnimationFrame(loop); const dt = Math.min(.05, (t - last) / 1000 || .016); last = t; if (seen && !document.hidden && !held && pen.w) beat(dt); }
  function beat(dt) {
    const ms = dt * 1000;
    if (intro) { if (!calm.matches) round(ms); } else if (mode === 'follow') {
      if (!landed && !asking) { age += ms * speed; scene.tick(dt * speed); if (scene.rest) settle(); } else if (!asking && playing && !calm.matches) scene.tick(dt * speed);
      if (roll && (playing || asking)) { roll.left -= ms * speed; roll.el.style.setProperty('--r', clamp(100 - roll.left / roll.ms * 100, 0, 100)); if (roll.left <= 0) { const f = roll.fn; rolling(); f(); } } else if (playing && landed && !ended && !asking && (wait -= ms * speed) < 0) onward();
      idle = landed && !playing && !pen.busy ? idle + ms : 0;
    } else if (mode === 'break') { if (!calm.matches) { scene.tick(dt * speed); idle = 0; } else idle += ms; if ((slow -= ms) < 0) { slow = 200; tell(); holds(); } } else {
      if (!calm.matches) scene.tick(dt * speed); if (trial && !trial.over && scene.rest) judge(); idle = 0;
      if (demo && (!demo.on || scene.rest) && (demo.wait -= ms) < 0) { if (demo.on) { scene.stand?.(form.values); demo = { on: false, wait: 900 }; } else { scene.trial({ ...form.values }); demo = { on: true, wait: 2600 }; } }
    }
    if (idle < 700 && !rush) paint(dt); if ((facts -= ms) < 0) { facts = 130; $('facts').replaceChildren(...scene.facts().map(([n, x]) => { const d = document.createElement('div'), a = document.createElement('dt'), b = document.createElement('dd'); a.textContent = n; b.textContent = x; d.append(a, b); return d; })); }
  }
  let facts = 0, held = false, rush = false; root.dataset.mode = 'follow'; tab('Follow'); chapter(0); room(); pen.fit(); play(!calm.matches);
  const want = { '#follow': 'Follow', '#break': 'Break', '#mission': 'Mission' }[location.hash]; if (!want) { quietly(); tab('Read'); } else tab(want); requestAnimationFrame(loop);
  window.__ccv = { scene, pen, tab, go, chapter, play, answer, ask, dials, sound, tryIt, jumpTo, get form() { return form; }, get trial() { return trial; }, get mode() { return mode; }, get at() { return [ch, i]; }, get rest() { return landed; }, get asking() { return asking; }, setGuess, speed: (x) => { speed = x; }, hold: (x = true) => { held = x; }, run: (s, still) => { const n = Math.round(s * 60); for (let k = 0; k < n; k++) { rush = still || k < n - 75; if (rush) idle = 0; beat(1 / 60); } rush = false; } }; window.__ready = true;
}

/* ---------- start ---------- */
const font = document.fonts?.load ? Promise.race([document.fonts.load('600 18px Archivo'), new Promise((r) => setTimeout(r, 1200))]) : null;
Promise.all([get('cards'), get('summaries'), get('topics'), Object.hasOwn(SCENES, id) ? SCENES[id]().then((m) => m.default).catch((e) => { console.warn(`${id} has no picture: ${e.message}`); return null; }) : null, font]).then(([cards, notes, topics, made]) => {
  list = cards; const card = cards.find((c) => c.id === id), note = notes[id];
  if (!card || !note) { document.title = 'Not here. Concept visualizations'; $('name').textContent = 'There is no concept at this address'; $('rule').textContent = 'The link may be old, or a letter is missing.'; $('topic').hidden = $('books').hidden = true; $('sayText').innerHTML = 'Take one of these, or go back to <a href="index.html">all concepts</a>.'; root.classList.add('plain', 'lost'); $('deckFollow').hidden = $('more').hidden = $('paneFollow').hidden = $('tabs').hidden = true; $('notes').hidden = false; $('notes').innerHTML = `<div class="these">${others(cards, '', 6)}</div>`; window.__ready = true; return; }
  head(card, cards, topics, made); shortPane(note, made); morePane(card, note); if (made) readPane(note); if (made) bench(card, note, made); else plain(card, note, cards);
}).catch((e) => { console.error(e); $('sayText').textContent = 'This page could not load its data. Try again in a moment.'; });
