/* The front page: one tile for each topic, and in each tile one of its concepts runs. From pushkar1005.github.io/dsa-assets/run/app.js
   ("the wall", "finding"). What a tile plays is the small version of a scene: create({ mini: true }) in run/scenes/<id>.js. */
import { createPen } from './pen.js';
import { SCENES, ORDER } from './scenes.js';
import { reviews, queue, solved, TICK, esc } from './store.js';

const $ = (id) => document.getElementById(id), calm = matchMedia('(prefers-reduced-motion: reduce)');
const tidy = (t) => t.replace(/\s+—\s+/g, ': '), brief = (t) => tidy(t).split(/: | \(/)[0], href = (id) => `card.html?id=${id}`;
const get = (f) => fetch(`data/${f}.json`).then((r) => { if (!r.ok) throw new Error(`${f}: ${r.status}`); return r.json(); });

/* what each tile asks. The concept that plays in it and opens is the first of its topic, and its page answers the question. AI first */
const ASKS = {
  'ml-systems': 'How many chats fit on one GPU before one gets thrown out?',
  consensus: 'Five servers, and the network breaks. Who is in charge?',
  replication: 'It said saved, and then a server died. Is it really saved?',
  storage: 'Billions of keys on a disk. How do you find one in a few reads?',
  networking: 'Send it to the least busy server. What could go wrong?',
  caching: 'Two cores change the same number. Who has the right one?',
  concurrency: 'Three threads, one key. What if they all fall asleep?',
  capacity: 'How many requests are inside? Two numbers tell you.',
  reliability: 'A service stops answering. How long do you wait?',
  'data-systems': 'The query has an index and is still slow. Why?',
};
const FIRST = 'ml-systems', WARM = 4;          // a tile has been running for four seconds when you first see it, so it never starts empty

/* ---------- the wall ---------- */
const tiles = [];
function makeWall(topics) {
  const box = $('tiles');
  for (const t of [...topics].sort((a, b) => (b.id === FIRST) - (a.id === FIRST))) {
    const mine = ORDER.filter((id) => topicOf.get(id) === t.id); if (!mine.length) continue;
    const a = document.createElement('a'); a.className = 'tile'; a.href = href(mine[0]); a.innerHTML = `<canvas aria-hidden="true"></canvas><span class="tile-text"><b>${esc(t.label)} <i>${mine.length}<span class="vh"> concepts</span></i></b><small>${esc(ASKS[t.id] || t.description)}</small></span>`;
    a.onclick = (e) => { if (!e.metaKey && !e.ctrlKey && !e.shiftKey) lift(t.id); }; box.append(a); tiles.push({ topic: t.id, id: mine[0], el: a, canvas: a.firstChild, pen: null, scene: null, on: false, state: 'new' });
  }
  const io = new IntersectionObserver((l) => l.forEach((e) => { tiles.find((t) => t.el === e.target).on = e.isIntersecting; }), { rootMargin: '60px' }), ro = new ResizeObserver((l) => l.forEach((e) => { const t = tiles.find((x) => x.canvas === e.target); if (t.pen?.fit()) { t.pen.jump(); paint(t, 0); } }));
  tiles.forEach((t) => { t.pen = createPen(t.canvas, { mini: true }); io.observe(t.el); ro.observe(t.canvas); });
}
/* the picture of the tile grows into the stage of the concept (view transitions, run.css) */
const lift = (topic) => { const t = tiles.find((x) => x.topic === topic); if (t && !calm.matches) { t.canvas.style.viewTransitionName = 'stage'; setTimeout(() => { t.canvas.style.viewTransitionName = ''; }, 1500); } };
/* a scene that is not there leaves a tile that does not move, and does not pretend to */
const asleep = { tick() {}, draw(p) { const c = 24, n = 5, x = (p.w - n * 31 + 7) / 2, y = (p.h - 2 * 31 + 7) / 2; for (let k = 0; k < n * 2; k++) p.cell('c' + k, x + (k % n) * 31, y + Math.floor(k / n) * 31, c, c, '', { dim: 1, thick: 2 }); } };
function wake(t) {
  t.state = 'busy';
  SCENES[t.id]().then((m) => { const s = m.default.create({ mini: true }); for (let k = 0; k < WARM * 30; k++) s.tick(1 / 30); t.scene = s; t.state = 'runs'; if (t.pen.fit()) paint(t, 0); }).catch(() => rest(t));
}
/* not there, or it broke while it ran: a clean canvas and the tile that does not move */
function rest(t) { t.scene = asleep; t.state = 'quiet'; t.el.classList.add('quiet'); t.canvas.width = 0; t.pen = createPen(t.canvas, { mini: true }); if (t.pen.fit()) paint(t, 0); }
function paint(t, dt) { if (!t.scene || !t.pen.w) return; try { t.pen.begin(dt, calm.matches); t.scene.draw(t.pen); t.pen.end(); } catch { if (t.scene !== asleep) rest(t); } }
let last = 0;
function loop(now) {
  requestAnimationFrame(loop); const dt = Math.min(.05, (now - last) / 1000 || .016); if (dt < .012) return; last = now; let woke = false;          // not more than about 60 pictures a second
  for (const t of tiles) { if (!t.on) continue; if (t.state === 'new') { if (!woke) wake(t); woke = true; } else if (t.state === 'runs' && !calm.matches) { try { t.scene.tick(dt); } catch { rest(t); continue; } paint(t, dt); } }
}

/* ---------- finding: in the words of somebody who does not know the name yet ---------- */
const SAID = {
  'raft-consensus': 'two servers think they are the boss, split brain, who is in charge, choose a leader, majority vote, servers agree',
  'paxos-made-simple': 'servers agree on one value, promise, proposer and acceptor, majority',
  'leader-follower-model': 'primary and replica, master and slave, one server takes all the writes, the leader dies, failover',
  'distributed-locks': 'only one worker may do it, two workers do the same job, a cron job runs twice, the lock expires, lease, fencing token, redis lock',
  'two-phase-commit': 'all databases or none, one transaction across two databases, the coordinator crashes, stuck transaction',
  crdt: 'two people edit at the same time, offline editing, merge without conflicts, shared document, like counter',
  'vector-clocks': 'which change came first, order of events, clocks on servers differ, happened before',
  'linearizability-vs-serializability': 'the strongest guarantee, every read sees the latest write, one after the other',
  'sync-async-replication': 'wait for the copy, data lost after a crash, the replica is behind, replica lag',
  'eventual-consistency': 'the copies are different, an old value for a while, stale data, sooner or later the same',
  'read-your-writes': 'I saved it and it is gone, my own change does not show, a refresh shows old data',
  'cap-pacelc': 'the network breaks between data centres, available or correct, partition',
  'lsm-trees': 'fast writes, many writes, cassandra, rocksdb, sorted files, compaction',
  'write-amplification': 'one small change writes a lot, the ssd wears out, more disk writes than expected',
  'b-tree-fundamentals': 'how a database finds a row, pages on disk, sorted tree, a page splits',
  wal: 'the power goes out, crash during a write, recover after a crash, write the log first, nothing lost',
  acid: 'money transfer, half finished, all or nothing, rollback, bank account',
  mvcc: 'readers do not wait for writers, old versions of a row, snapshot, vacuum',
  'bloom-filters': 'definitely not there, skip a lookup, is it in the set, false positive, little memory',
  'quic-handshake': 'connect faster, http3, zero round trips, udp, from wifi to mobile',
  'tcp-congestion-control': 'how fast may I send, packets get lost, slow start, the network is full, cubic, bbr',
  bufferbloat: 'video call stutters during an upload, ping goes up, lag while downloading, the queue in the router',
  'tls-handshake': 'https, padlock, encrypted connection, secret key, certificate, somebody listens',
  dns: 'from name to ip address, domain, the old address is still used, ttl, website not found',
  'http2-multiplexing': 'many files over one connection, everything waits behind one packet, head of line blocking, streams',
  'load-balancing': 'spread requests over servers, one server gets everything, round robin, least connections, nginx',
  'nagle-algorithm': 'small messages are slow, 40 ms delay, nodelay, typing over ssh',
  'mesi-cache-coherence': 'slower with more threads, false sharing, cores share a line, cpu cache, 64 bytes',
  'cache-write-strategies': 'cache and database differ, update the cache, write through, write back, old value in the cache',
  'cache-stampede': 'the cache expires and the database dies, everybody asks at once, same moment',
  'lru-lfu-arc': 'the cache is full, which one to delete, throw out, eviction, a scan ruins the cache, redis memory',
  'cdn-architecture': 'the website is slow in another country, slow on the other side of the world, close to the user, edge, cloudflare, images, origin',
  'hot-key-problem': 'one key gets all the traffic, celebrity, viral post, one cache server is overloaded',
  'memory-ordering': 'code runs in another order, the other thread sees an old value, volatile, barrier, reorder',
  deadlock: 'both wait for each other, the program hangs, stuck, freeze, order of locks',
  'mutexes-semaphores': 'two threads change the same number, race condition, the count is wrong, lock, producer and consumer, wait and notify',
  'lock-free-vs-wait-free': 'without locks, compare and swap, cas, aba, atomic, retry loop',
  'async-io-epoll-io-uring': 'ten thousand connections, one thread and many sockets, event loop, node, non-blocking',
  'goroutines-virtual-threads': 'a million threads, cheap threads, go, java loom, coroutine, scheduler',
  'amdahls-law': 'more cores do not help, limit of the speedup, twice the machines but not twice as fast, parallel',
  'littles-law': 'how big should the connection pool be, how many requests are inside, pool size, how many threads',
  'universal-scalability-law': 'slower with more servers, adding nodes makes it worse, cost of coordination',
  'tail-latency-percentiles': 'p99, the slowest requests, the average looks fine but users complain, fan out',
  'queueing-theory-mm1': 'why is 90 percent busy slow, the line grows, utilization, waiting time, queue',
  'use-method': 'where is the bottleneck, the server is slow and I do not know why, checklist, cpu disk network',
  'latency-numbers': 'how long does it take, memory or disk or network, nanoseconds, how slow is a disk',
  'circuit-breaker': 'stop calling a broken service, fail fast, one service takes the others down, outage spreads',
  'exponential-backoff-jitter': 'retry, all clients come back at once, try again later, wait longer each time',
  timeouts: 'a request hangs, how long to wait, deadline, a slow dependency',
  idempotency: 'paid twice, charged twice, the same request twice, retry a payment, exactly once',
  bulkheads: 'one slow part takes all threads, separate pools, isolate, compartments of a ship',
  'load-shedding': 'too many requests, say no early, the server is overloaded, reject, 503, traffic spike',
  ddia: 'book, kleppmann, reading plan, where do I start',
  'database-indexes': 'my query is slow, full table scan, find a row fast, order of the columns',
  'transaction-isolation-levels': 'two transactions disturb each other, dirty read, write skew, phantom, read committed',
  'stream-processing-kafka': 'kafka, partitions, consumer group, messages in order, event stream, offset',
  'change-data-capture': 'keep the search in sync with the database, copy every change, debezium, outbox',
  'oltp-vs-olap': 'the report is slow, analytics, columns instead of rows, data warehouse, sum over millions of rows',
  rag: 'chatbot with my own documents, the model does not know my data, hallucination, chunks',
  'train-vs-serve': 'training or using a model, many gpus for weeks, batch size, checkpoint, inference',
  'feature-stores': 'the model is good in tests and bad in production, training data knows the future, point in time',
  'vector-search-ann': 'find something similar, nearest neighbour, embeddings, hnsw, semantic search',
  'llm-serving': 'the gpu memory is full, chatgpt writes word by word, kv cache, vllm, tokens, many users and one model',
};
const STOP = /^(the|a|an|in|of|to|with|and|or|is|are|am|be|was|for|that|this|it|its|on|by|at|from|as|i|my|me|we|you|your|they|them|their|what|how|why|when|which|do|does|did|not|no|so|if|but|can|should|there|about|explain|understand|works?|want|mean|means)$/;
const stem = (w) => (w === 'https' ? w : w.length > 4 ? w.replace(/(ing|ed|es|s|ly)$/, (m, _, i) => (i > 2 ? '' : m)) : w.replace(/([^s])s$/, '$1')), words = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').split(' ').filter((w) => w && !STOP.test(w)).map(stem);
/* one or two letters off, for a word that is nowhere in the texts */
function off(a, b, most) { if (Math.abs(a.length - b.length) > most) return 9; let r = Array.from({ length: b.length + 1 }, (_, j) => j), q; for (let i = 1; i <= a.length; i++) { const n = [i]; for (let j = 1; j <= b.length; j++) { n[j] = Math.min(r[j] + 1, n[j - 1] + 1, r[j - 1] + (a[i - 1] !== b[j - 1])); if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) n[j] = Math.min(n[j], q[j - 2] + 1); } q = r; r = n; } return r[b.length]; }

const topicOf = new Map(); let cards = [], label = new Map(), index = [], rare = new Map();
function learn(notes = {}) {
  index = cards.map((c) => ({ c, name: words(tidy(c.title)), tags: words(c.tags.join(' ')), topic: words(label.get(c.topic) || ''), said: (SAID[c.id] || '').split(', ').map((t) => ({ t, w: words(t) })), text: words([c.takeaway, notes[c.id]?.gist, ...(notes[c.id]?.key_concepts || [])].join(' ')) }));
  rare = new Map(); for (const x of index) for (const w of new Set([...x.name, ...x.tags, ...x.topic, ...x.text, ...x.said.flatMap((s) => s.w)])) rare.set(w, (rare.get(w) || 0) + 1);
}
const has = (l, w) => (l.includes(w) ? 1 : l.some((y) => (w.length > 2 && y.startsWith(w)) || (y.length > 4 && w.startsWith(y))) ? .6 : 0);          // the same word, or only the same beginning
function hits(q) {
  const ws = [...new Set(words(q))].map((w) => { if (rare.has(w) || [...rare.keys()].some((y) => y.startsWith(w)) || w.length < 4) return w; const most = w.length > 7 ? 2 : 1; let best = w, d = most + 1; for (const y of rare.keys()) { const n = off(w, y, most); if (n < d) { d = n; best = y; } } return best; });
  const worth = new Map(ws.map((w) => [w, Math.log(1 + cards.length / (rare.get(w) || [...rare].find(([y]) => y.startsWith(w))?.[1] || 1))]));
  return index.map((x) => {
    let score = 0; for (const w of ws) { const r = worth.get(w); score += r * (3 * has(x.name, w) + 1.4 * has(x.tags, w) + .8 * has(x.topic, w) + .7 * has(x.text, w)); }
    let top = null; for (const s of x.said) { const l = ws.filter((w) => has(s.w, w)), v = l.reduce((a, w) => a + worth.get(w) * has(s.w, w), 0) * (l.length > 1 ? 2.4 : 1.6); if (v > (top?.v || 0)) top = { v, t: s.t }; } return { c: x.c, score: score + (top?.v || 0), why: top?.t };
  }).filter((x) => x.score > 1.2).sort((a, b) => b.score - a.score).filter((x, i, l) => x.score > l[0].score * .22).slice(0, 7);
}
const named = (c) => { const w = brief(c.title).split(' '), end = w.pop(); return `${esc(w.join(' '))} <i>${esc(end)}${solved(c.id) ? TICK : ''}</i>`; };          // the tick never stands alone on a line
const TRY = ['old value', 'paid twice', 'the program hangs'];
function search() {
  const q = $('q').value.trim(), box = $('hits'); box.hidden = !q; if (!q) { box.innerHTML = $('found').textContent = ''; return; } const l = hits(q); $('found').textContent = l.length ? `${l.length === 1 ? 'One concept' : `${l.length} concepts`}. First: ${brief(l[0].c.title)}` : 'Nothing matches that';
  box.innerHTML = l.length ? l.map(({ c, why }, i) => `<a href="${href(c.id)}" data-topic="${c.topic}"${i ? '' : ' class="on"'}><b>${named(c)}</b><span>${esc(!SCENES[c.id] ? 'notes to read' : why?.includes(' ') ? why : label.get(c.topic))}</span></a>`).join('') : `<p>Nothing here matches that. Say what you see when it goes wrong, for example:<br>${TRY.map((t) => `<button type="button">${t}</button>`).join('')}</p>`;
}

/* ---------- the study queue: one quiet line, and only for somebody who has marked something ---------- */
function again() { const r = reviews(), l = queue(cards).filter((c) => r[c.id] && SCENES[c.id]); $('again').hidden = !l.length; if (l.length) $('again').innerHTML = `Look again at <a href="${href(l[0].id)}">${esc(brief(l[0].title))}</a>${l.length > 1 ? `, then ${l.length === 2 ? 'one' : l.length - 1} more` : ''}.`; }

/* ---------- wiring ---------- */
let texts = null; $('q').addEventListener('focus', () => { texts ??= get('summaries').then((n) => { learn(n); search(); }).catch(() => { texts = null; }); });
$('q').addEventListener('input', search);
$('q').addEventListener('keydown', (e) => {
  const l = [...$('hits').querySelectorAll('a')], i = l.findIndex((a) => a.classList.contains('on')); if (e.key === 'Enter' && l[i] && !$('hits').hidden) { e.preventDefault(); l[i].click(); }
  else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && l.length) { e.preventDefault(); $('hits').hidden = false; l[i]?.classList.remove('on'); const n = l[(i + (e.key === 'ArrowDown' ? 1 : -1) + l.length) % l.length]; n.classList.add('on'); n.scrollIntoView({ block: 'nearest' }); $('found').textContent = [...n.children].map((x) => x.textContent).join(': '); } else if (e.key === 'Escape') { $('q').value = ''; search(); }
});
$('hits').addEventListener('keydown', (e) => { if (e.key === 'Escape') { $('q').focus(); $('hits').hidden = true; } });
$('q').closest('.find').addEventListener('focusout', (e) => { if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) $('hits').hidden = true; });
$('hits').addEventListener('click', (e) => { const b = e.target.closest('button'), a = e.target.closest('a'); if (b) { $('q').value = b.textContent; $('q').focus(); search(); } else if (a) lift(a.dataset.topic); });
document.addEventListener('click', (e) => { if (!e.composedPath().some((x) => x.classList?.contains('find'))) $('hits').hidden = true; }); $('q').addEventListener('click', search);
document.addEventListener('keydown', (e) => { if (e.metaKey || e.ctrlKey || e.altKey || e.target.closest('input, textarea')) return; if (e.key === '/') { e.preventDefault(); $('q').focus(); } });
addEventListener('pageshow', (e) => { if (e.persisted) { tiles.forEach((t) => { t.canvas.style.viewTransitionName = ''; }); again(); } });

const font = document.fonts?.load ? Promise.race([document.fonts.load('600 18px Archivo'), new Promise((r) => setTimeout(r, 1200))]) : null;
Promise.all([get('topics'), get('cards'), font]).then(([topics, all]) => {
  cards = all; for (const c of cards) topicOf.set(c.id, c.topic); label = new Map(topics.map((t) => [t.id, t.label])); learn(); again();
  $('sum').textContent = `${ORDER.length} ideas behind fast, reliable systems, and every one runs right here. Watch one, guess what happens next, then break it.`; makeWall(topics); requestAnimationFrame(loop); window.__ready = true;
}).catch((e) => { console.error(e); $('sum').textContent = 'This page could not load its data. Try again in a moment.'; });
window.__wall = { tiles, hits: (q) => hits(q).map((x) => [x.c.id, +x.score.toFixed(1), x.why]), learn: () => get('summaries').then(learn) };
