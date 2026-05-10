# Project Plan — Engineering Learning Lab

A curated + interactive site for staff/principal-level interview prep and continuous self-learning. Hosted on GitHub Pages, linked from the main portfolio.

---

## 1. What this is (and isn't)

**Is:** A personal learning OS. Each topic is a card. A card is either (a) a link to the best existing resource, with your own one-line takeaway and review state, or (b) an original interactive animation you built because the existing material was weak or you wanted deeper internalization.

**Isn't:** A blog, a tutorial site, or a thought-leadership platform. No SEO optimization, no audience metrics, no comments. Public only because publishing is a forcing function.

**Success criteria:**
- Adding a new card takes under 60 seconds.
- You can pull up "what do I review before a system design loop tomorrow?" in one click.
- After 3 months, you have 50+ curated cards and 3–5 original animations.
- The behavioral story bank exists in parallel (private), with 10+ STAR stories.

---

## 2. Naming

**Decided:** `ComputerConceptVisualization`

URL: `https://pushkarkumar-dev.github.io/ComputerConceptVisualization/`

---

## 3. Tech stack

**Decision: vanilla HTML + CSS + JS + a JSON catalog. No build step. No framework.**

Why:
- Adding a card = editing one JSON file = instant deploy on push.
- Matches your existing portfolio's simplicity.
- Zero build means no GitHub Actions to debug, no node_modules, no version drift.
- If you outgrow it, migrating to Astro later is a one-evening job.

What you give up: TypeScript schema validation at build time. Mitigate with a small Node validation script (`scripts/validate.mjs`) you run before commit.

**Libraries (CDN, no bundler):**
- D3.js — for any data-driven SVG animations (RAFT log, congestion windows, etc.)
- anime.js or GSAP — for timeline-driven sequences (handshakes, state transitions)
- Optional later: Alpine.js if you want lightweight reactive filter UI without writing it yourself

---

## 4. Repo structure

```
engineering-lab/
├── index.html              # Landing: topic grid, search, filters
├── about.html              # What this site is, link back to portfolio
├── data/
│   ├── cards.json          # The catalog (source of truth)
│   ├── topics.json         # Topic groups and metadata
│   └── schema.json         # JSON Schema for cards (used by validator)
├── lab/                    # Original interactive animations
│   ├── raft/
│   │   ├── index.html
│   │   ├── raft.js
│   │   └── raft.css
│   ├── quic-handshake/
│   └── ...
├── css/
│   ├── style.css
│   └── card.css
├── js/
│   ├── render.js           # Reads cards.json → DOM
│   ├── filter.js           # Topic/tag/confidence filtering, search
│   ├── review.js           # localStorage layer for review state
│   └── shared.js           # Nav, theme, etc.
├── scripts/
│   └── validate.mjs        # Node script: validates cards.json against schema
├── .github/
│   └── workflows/
│       └── validate.yml    # Runs validator on PR
├── README.md
└── PROJECT_PLAN.md         # This file
```

---

## 5. Card schema

Each card in `cards.json`:

```json
{
  "id": "raft-consensus",
  "title": "RAFT Consensus Algorithm",
  "topic": "consensus",
  "tags": ["distributed-systems", "leader-election", "replication"],
  "rounds": ["system-design", "deep-dive"],
  "type": "interactive",
  "sources": [
    {
      "label": "Ongaro's interactive visualization (canonical)",
      "url": "https://raft.github.io/",
      "kind": "interactive"
    },
    {
      "label": "Original paper — In Search of an Understandable Consensus Algorithm",
      "url": "https://raft.github.io/raft.pdf",
      "kind": "paper"
    }
  ],
  "internal_lab": "/lab/raft/",
  "takeaway": "Leader-based consensus where understandability is the explicit design goal; safety from log matching + election restriction. Compare to Paxos: same guarantees, different decomposition.",
  "difficulty": 4,
  "added": "2026-05-09"
}
```

Field notes:
- `id` — kebab-case, stable, never change after creation.
- `topic` — must match an entry in `topics.json`.
- `rounds` — which interview rounds this is prep for. Drives the "prep for X loop" filter.
- `type` — `interactive`, `paper`, `blog`, `video`, `talk`, `code`, `mixed`.
- `sources` — at least one. External links are the default; build originals only when justified.
- `internal_lab` — optional. Set when you've built your own animation.
- `takeaway` — one or two sentences in *your own words*. The whole point of the card.
- `difficulty` — 1 (intro) to 5 (research-grade). Used for sort/filter, not gatekeeping.
- `added` — ISO date.

**Personal review state lives in localStorage**, not in the JSON. Schema:
```js
{
  "raft-consensus": {
    "last_reviewed": "2026-05-09",
    "confidence": "solid",       // "shaky" | "solid" | "can-teach"
    "notes": "Trip on §5.4 safety argument; revisit"
  }
}
```

This separation matters: the catalog is public and stable; your prep state is private and per-device. The "Mark as reviewed" button writes to localStorage only.

---

## 6. Topics taxonomy

Initial `topics.json`:

| id | label | description |
|---|---|---|
| `consensus` | Consensus & Coordination | RAFT, Paxos, leader election, distributed locks |
| `replication` | Replication & Consistency | Linearizable/causal/eventual, CRDTs, vector clocks |
| `storage` | Storage Engines | LSM, B-tree, WAL, write amplification, compaction |
| `networking` | Networking | TCP/QUIC/HTTP3, congestion, head-of-line blocking |
| `caching` | Caching & Coherence | MESI, invalidation patterns, stampede, CDN |
| `concurrency` | Concurrency | Memory ordering, lock-free, happens-before |
| `capacity` | Capacity & Performance | Amdahl, Little's Law, USL, queueing |
| `reliability` | Reliability Patterns | Retries, jitter, circuit breakers, hedging, load shedding |
| `data-systems` | Data Systems | DDIA-shaped chapters, streaming vs batch |
| `ml-systems` | ML Systems | Training infra, serving, RAG, embeddings, vector search |

Tags are free-form and cross-cutting (`distributed-systems`, `latency`, `gc`, `kernel`, etc.). A card has one topic, many tags.

---

## 7. Phases

### Phase 0 — Skeleton (one evening)
- [ ] Create new repo on GitHub
- [ ] Enable GitHub Pages from `main` branch root
- [ ] Stub `index.html`, `about.html`, basic CSS
- [ ] Add link from portfolio nav (e.g., a "lab" entry)
- [ ] Verify deploy works

### Phase 1 — Data layer (one evening)
- [ ] Write `data/schema.json` (JSON Schema for cards)
- [ ] Write `data/topics.json`
- [ ] Write `data/cards.json` with seed cards (see §9)
- [ ] Write `scripts/validate.mjs` and run it
- [ ] Add GitHub Action that runs validator on PRs

### Phase 2 — Render & filter (one to two evenings)
- [ ] `js/render.js` reads JSON, renders card grid grouped by topic
- [ ] Each card shows title, takeaway, source labels, confidence dot
- [ ] `js/filter.js` — filter by topic, by round, by confidence, by tag
- [ ] Search box (case-insensitive title + takeaway match)
- [ ] Sort options: recently added, lowest confidence, oldest review

### Phase 3 — Review workflow (one evening)
- [ ] `js/review.js` — localStorage read/write
- [ ] "Mark reviewed" button on each card → writes `last_reviewed`, prompts for confidence
- [ ] "Study queue" view — sorts by `last_reviewed asc`, filters `confidence != can-teach`
- [ ] Export/import localStorage state to JSON (for moving between devices)

### Phase 4 — First original animation (one weekend)
- Pick **one**: RAFT, QUIC handshake, or MESI. Recommend RAFT — visualizable state machines, well-documented, demonstrates depth.
- [ ] `lab/raft/index.html` with controls: start cluster, crash leader, partition network, send client request
- [ ] Visualize: log replication, election timeout, term increments, commit index
- [ ] Theory sidebar with 200–400 words: invariants, why each one matters
- [ ] Card in `cards.json` points to it via `internal_lab`

### Phase 5 — Behavioral story bank (parallel, private)
- [ ] **Separate private repo** or local markdown — do not put this on the public site.
- [ ] 10–12 STAR stories from your career
- [ ] Each tagged to LPs across companies (Amazon LPs, Google's Googleyness, Meta's "move fast / drive results", etc.)
- [ ] Each story should clearly demonstrate at least one of: ambiguity navigation, cross-team influence, technical judgment under pressure, scope expansion, hard "no" you said.

### Phase 6 — Maintenance ritual
- **Weekly (30 min):** review the study queue, mark cards reviewed, bump confidence honestly.
- **Weekly (30 min):** add 1–2 new cards from anything you read that week.
- **Monthly:** build or polish one original animation.
- **Quarterly:** prune. If a card hasn't been reviewed in 6 months and confidence is `can-teach`, archive it. If it's `shaky`, schedule a real study session.

---

## 8. Seed cards (drop into `data/cards.json` for v1)

| Topic | Title | Best existing resource |
|---|---|---|
| consensus | RAFT | https://raft.github.io/ (interactive) + Ongaro paper |
| consensus | Paxos Made Simple | Lamport's paper |
| replication | CRDTs | Martin Kleppmann's "CRDTs: The Hard Parts" talk (YouTube) |
| replication | Vector Clocks | Lamport "Time, Clocks, and the Ordering of Events" |
| replication | Linearizability vs Serializability | Peter Bailis blog post — "Linearizability versus Serializability" |
| storage | LSM Trees | DDIA Ch 3 + RocksDB wiki |
| storage | Write Amplification | RocksDB tuning guide + Mark Callaghan's blog |
| networking | QUIC Handshake | Cloudflare "The Road to QUIC" + RFC 9000 |
| networking | TCP Congestion Control | Van Jacobson 1988 paper + Stevens TCP/IP Illustrated |
| networking | Bufferbloat | Jim Gettys' original ACM article |
| caching | MESI Cache Coherence | Paul McKenney "Memory Barriers: A Hardware View for Software Hackers" |
| concurrency | Memory Ordering / Happens-Before | Preshing on Programming series |
| capacity | Amdahl's Law | Brendan Gregg's "Systems Performance" Ch 2 |
| capacity | Little's Law | Brendan Gregg + original 1961 Little paper |
| capacity | Universal Scalability Law | Neil Gunther's "Guerrilla Capacity Planning" |
| reliability | Circuit Breaker | Martin Fowler's writeup |
| reliability | Exponential Backoff with Jitter | AWS Architecture Blog "Exponential Backoff And Jitter" |
| data-systems | DDIA (book index) | Kleppmann "Designing Data-Intensive Applications" |
| ml-systems | RAG | Pinecone / LangChain primers + original RAG paper (Lewis et al. 2020) |

Verify each URL when you populate the JSON; some change. The validator script can include a `--check-urls` flag that pings them.

---

## 9. Portfolio integration

In your portfolio nav (`index.html` and `blog.html`), add an entry under the "learn" dropdown:

```html
[lab ↗](https://pushkarkumar-dev.github.io/ComputerConceptVisualization/)
```

On the lab site, every page should have "← portfolio" link in the footer, matching your existing pattern. Reuse the same dark theme CSS variables so it feels like one site, not a Frankenstein.

If the portfolio has an `<og:image>` and meta convention, mirror it on the lab site so social previews are consistent.

---

## 10. Deployment

GitHub Pages, served from `main` branch root (or `/docs` if you prefer).

`.github/workflows/validate.yml`:
```yaml
name: Validate cards
on: [push, pull_request]
jobs:
  validate:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: '20' }
      - run: npm install ajv ajv-formats
      - run: node scripts/validate.mjs
```

No build step needed for the site itself. The Action only validates content.

---

## 11. Prompts to give Claude Code

Use this plan as the project context. Suggested initial tasks (give them one at a time, not all at once):

1. *"Read PROJECT_PLAN.md. Implement Phase 0: skeleton HTML/CSS for index.html and about.html, matching the dark theme from my portfolio at https://pushkarkumar-dev.github.io/. Just structure and styling — no JS yet."*

2. *"Implement Phase 1: write data/schema.json (JSON Schema draft 2020-12) for the card structure defined in PROJECT_PLAN.md §5. Then create data/topics.json with the 10 topics from §6. Then create scripts/validate.mjs using Ajv that validates data/cards.json against the schema. Don't write cards yet — I'll add them."*

3. *"Implement Phase 2: js/render.js that fetches data/cards.json and data/topics.json, then renders cards grouped by topic into #app. Then js/filter.js with topic chips, round chips, confidence filter, and a search box. Vanilla JS, no framework."*

4. *"Implement Phase 3: js/review.js — localStorage layer with mark-reviewed and confidence-set actions, and a 'study queue' view that sorts by oldest review with confidence < can-teach."*

5. *"Phase 4: lab/raft/index.html — interactive RAFT visualization. Five-node cluster, controls for: start, crash node, network partition, client request. Visualize log replication, election timeout, term, commit index. Use D3 or vanilla SVG. Include a theory sidebar with the safety invariants."*

For Phase 4 specifically, before you ask Claude Code to build it, spend 30 minutes sketching the UI on paper. The hardest part of educational animations is interaction design, not code.

---

## 12. Anti-patterns to avoid

- **Endless tweaking of the site, zero new cards.** The site is the vehicle, not the destination. If you've spent two weeks on filter UI and added zero cards, stop.
- **Copy-pasting takeaways from the source.** Defeats the entire point. Write it in your own words even if it's worse.
- **Marking cards `can-teach` to feel productive.** The confidence field is only useful if it's honest. If you couldn't whiteboard it cold tomorrow, it's not `can-teach`.
- **Building animations for things that already have great ones.** raft.github.io exists. Don't recreate it unless yours adds something specific (e.g., visualizing the safety proof, not just the protocol).
- **Skipping the behavioral bank because it's less fun.** This is the highest-leverage prep at staff+. Schedule it.

---

## 13. Open questions for you

1. Repo name — pick one before starting.
2. Do you want comments / open-source-style contributions, or fully personal? (Recommend: fully personal, no Issues template, no PRs accepted.)
3. Analytics — recommend none. Removes incentive to optimize for audience.
4. Should the behavioral bank live in a private GitHub repo (synced, version-controlled) or just a local markdown file? Private repo is better for backup; local is better for psychological safety while drafting.