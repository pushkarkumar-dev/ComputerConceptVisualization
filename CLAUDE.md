# Concept visualizations

Ideas from computer science that you watch, guess and break. Plain HTML, CSS and JavaScript, no framework, no build step, served by GitHub Pages from this folder. It is one of four study sites (DSA, System Design, Labs) and has to look and feel like the other three: same frame, night look, controls in the same places. When something about look or copy is unclear, do what `dsa.html` on the portfolio does.

**A push to `main` is live at once.** Work on a branch, show the local preview (`python3 -m http.server 8080`), and ask before every commit, merge and push.

## What is where

| | |
|---|---|
| `index.html`, `run/wall.js` | Front page: search, one tile per topic, each tile plays a concept |
| `about.html`, `run/about.js` | What this is and why. One concept runs next to the words |
| `card.html`, `run/bench.js` | One concept: `card.html?id=raft-consensus`. The frame: tabs, deck, guess first, mission. No scene changes it. It opens on Read: the explanation from zero, next to a picture that goes quietly through its first steps. "Now watch it" begins Follow |
| `run/scenes.js` | Which concepts run, in which order, and the question that leads into each |
| `run/scenes/<id>.js` | One file for each concept: its state, steps, controls, mission and picture |
| `run/sims/*.js` | Simulations without a picture, for concepts that need a real one |
| `run/pen.js` | Draws: a scene says in every frame what should be there, the pen moves things to their place |
| `run/kit.js` | What many scenes share: the story engine, machines, cables, parcels, lanes, curves, code |
| `run/board.js`, `sound.js`, `store.js`, `nav.js`, `run.css` | Controls, sounds, what the browser remembers, header, look |
| `data/cards.json`, `data/summaries.json` | The texts. `cards.json` is the source of truth for ids, titles, topics and sources. Ids never change |
| `scripts/check.mjs`, `scripts/tests/` | Runs every scene without a browser |

## A scene

```js
export default {
  id: 'two-phase-commit',                                  // the id of the card
  rule: 'The one idea, in one short sentence.',            // under the title, at most 120 characters
  made: 'A simulation, in slow motion',                    // under the picture: says that it is simulated, and how
  create({ ring, mini, calm }) { return scene; },
};
export const story = proves(CHAPTERS);                     // (chapter, step) => is the sentence of this step true? The checker asks
```

`create` returns:

| | |
|---|---|
| `chapters` | 2 to 4 of `{ name, hook, steps }`. A step is `{ t, s, key, bad, ask }`: `t` a title of a few words, `s` one sentence (text or function) that is shown above the picture, `key: 1` the moments worth a jump, `bad: 1` when something goes wrong |
| `ask` | on the step that shows the answer: `{ q, options: ['two servers', { t: 'three servers', no: 'why this is wrong, short' }], right: () => index }`. `right` is computed from the simulation, never typed in. The sentence `s` of that step begins with the answer |
| `follow(c, i, instant)` | show this step from its start, or, with `instant`, its end |
| `rest` | true when the step has come to its end |
| `tick(dt)`, `draw(p)` | time passes; say what is in the picture |
| `facts()` | up to two `[name, value]` that change live, on the right of the title |
| `close` | the last sentence, after the last chapter |
| `lead`, `knobs`, `free(v)`, `set(v, id)`, `press(id)` | Break it: a sentence, the controls (kinds in `run/board.js`; dials stand under the picture, three at most, the rest in the panel), start with these values, a value has changed, a button or a thing in the picture was pressed. `press` may give back `{ name, what, acts: [[words, fn], …] }`: a small card with buttons |
| `tell()`, `meters()` | the sentence in Break it, `{ text, bad, acts: [[words, (dials) => dials.put('id', value)]] }` with at most two buttons that lead on; up to four `[name, value, bad]` |
| `spots()` | things in the picture that can be pressed: `{ id, label, x, y, w, h, round, off }` in the units of the pen |
| `own` | optional, type your own input: `{ label, value, go, run(text), instead }`. `run` gives back a sentence when it cannot use the text. `instead` names the choices that it replaces: they lose their mark until somebody picks again. The input stays when another control changes |
| `mission` | `{ name, say, tempt, goal, knobs, check(v), watch(v), hint, why, breaks }`. `tempt` is a shortcut that sounds right. `check` gives `{ ok: 'same' or 'broken' or 'illegal', said }`, computed. With the starting values the shortcut holds, `breaks` are values that break it |
| `stand(v)`, `trial(v, instant)` | the picture before the run of a mission, and the run itself. It ends with `rest` |

`create({ mini: true })` is a tile on the front page: it runs by itself for ever, draws only shapes (no small words) and must look alive within a second.

### Follow, the easy way

Most concepts are a story: a state, and moments that change it. `createStory` in `run/kit.js` does the rest (playing, jumping, going back, things that fly):

```js
const CHAPTERS = [{ name: 'Everybody says yes', hook: 'Three databases, one order. How do they all save it, or none?', start: () => fresh(), steps: [
  { t: 'Can you?', s: 'The coordinator asks all three: can you save it?', do: [[.2, (x) => ['a', 'b', 'c'].forEach((d) => x.send('boss', d, 'can you?', { then: (x) => { x.db[d].state = 'ready'; } }))]], is: (x) => all(x, 'ready') },
] }];
const st = createStory(CHAPTERS, { ring });
// scene: chapters: st.chapters, follow: st.follow, tick: st.tick, get rest() { return st.rest; }; Break it: st.open(state, live); a mission: st.play(state, { do, until }, instant)
```

The engine owns `t`, `now`, `air`, `ring` and `send` of a state: use other names for your own things. A sentence `s(x)` is read when its step starts, before its moments, and again at the end, so its numbers have to be right at both times: compute them, don't read them from the running state.

A concept with a real algorithm in it (Raft, a cache, a queue, a B-tree) gets a class in `run/sims/` that runs in Node too. The picture shows what the simulation did, never a drawing of what it should have done.

## The picture

- The pen's units: a laptop or monitor picture is at least 880 x 420 (one of the two is often larger, up to 1,350 wide), a phone 326 to 380 wide and 214 to 300 high, a tile about 230 x 116. Always lay out from `p.w`, `p.h`, `p.slim`, `p.mini`. A phone gets its own layout, not a small copy. In a low laptop window the units get smaller (down to .72 of a pixel) and the pen draws words larger than you ask, so that none is under 13 px: measure with `p.text(words, size, weight)`, don't guess.
- A key belongs to one thing for its whole life: `p.cell('k3', …)` at a new place glides there. New things fade in, things you no longer mention fade out. Keyed calls never stand inside `p.raw(() => …)`: that runs at the end of the frame. Leaving out `tint` keeps the old colour of a cell.
- Something moves from the first second, and it moves for a reason: what travels is a message, what fills up is a memory. Every movement explains something.
- **Colour has a meaning.** Yellow: live, chosen, happening now. Blue: comes in, is on its way, was found. Coral: too late, lost, wrong, over the limit. Everything else in calm colours. Never colour alone: a word or a shape says it too.
- Words: 14 units or more, on a dark edge (the pen does that), **never glowing**, never two on one spot. Few of them: the sentence above explains, the picture shows.
- Big and calm: use the whole picture, no empty half, nothing tiny in a corner.

## The words

Plain English, short sentences, one thought each. A sentence of a step or in Break it has at most 130 characters, so it can be read while something moves and fits on the smallest phone. An answer never begins with a bare number and a period. Speak about what is in the picture: "N3 has two votes. It needs one more." Numbers that a reader can check.

No em or en dashes, no arrows, no middle dots, no words in capitals, no "just", "simply", "obviously", no jokes, no exclamation marks. Titles in normal case. Bold (`**word**`) only for the one word that matters.

Nothing invented: no made-up numbers, quotes or company stories. What is simulated is called simulated. Every claim has a source, and the source says exactly that. A picture that teaches a wrong rule is worse than no picture.

What makes somebody go on is the guess, the surprise and a good reason to open the next one. No points, streaks, badges or confetti.

## Sound

Off until somebody presses the button. Short notes at real events: `ring('step', 0..1, 'plain' | 'soft' | 'bright')`, `ring('hit')`, `ring('no')`, `ring('off')`, `ring('add')`. Never long, never noisy, no more than a few in a second. The answers and the end of a mission make their own.

## The texts of a card

Nobody has to know the subject. `data/summaries.json`: `start` is for somebody who has never heard of it: `see`, one sentence under which the first steps of the picture run while somebody reads (true for all of them, at most 130 characters); `text`, two or three short paragraphs of 60 to 135 words together: the problem, the name of the idea, an example from everyday life; `words`, 3 to 5 words that stand in the picture, each with its meaning. `gist` at most 60 words; `gotchas` 2 to 4, at most 45 words each; `interview_angle` at most 50 words; `common_questions` with `answers` in the same order, at most 70 words each; `key_concepts` ("How it works" in Read); `mine` links to the author's own articles and labs, only when they are about this: `{ label, url, kind: 'article' | 'lab' }`. Text and picture use the same words and the same numbers.

## Everybody

Everything works with the keyboard and with reduced motion (then every step shows its end). Controls have names, contrast is at least 4.5:1, nothing is smaller than 13 px, a scene stops when it is off screen. The browser remembers `study-sound` and `study-guess` (shared with the other study sites), `ccv_review` and `ccv-missions`. Nothing is sent anywhere.

## Check

```
node scripts/check.mjs                  all scenes: every step, guess, control and mission, in the sizes of a laptop, a monitor, a phone and a tile
node scripts/check.mjs raft-consensus   one of them, with hints
node scripts/check.mjs --links          does every link answer?
node scripts/validate.mjs               the shape of data/cards.json
```

It finds words that are too small, cut off or on top of each other, sentences that are not true, shortcuts that hold, controls without an effect. It does not see whether a picture is good: look at it, on a laptop and on a phone. Values worked out by hand and random runs go into `scripts/tests/<id>.mjs`.
