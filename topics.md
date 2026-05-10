# TOPICS — Curriculum for Senior / Staff / Principal Prep

The card catalog that powers the Engineering Lab site. Companion to `PROJECT_PLAN.md`.

---

## How to use this document

**Level tags** appear on every subtopic:
- `[S]` — Senior (L5/E5). Required floor. If you can't whiteboard it cold, you're below the senior bar.
- `[St]` — Staff (L6/E6). The depth that distinguishes staff from senior. Most downleveling happens here.
- `[P]` — Principal (L7+/E7+). Research-grade, specialty, or org-scale. Optional unless interviewing principal.

**Phase tags** group by when to learn:
- `Phase A` — Senior baseline. Weeks 1–4. Fill gaps fast.
- `Phase B` — Staff differentiators. Weeks 5–12. The actual prep that matters.
- `Phase C` — Principal / specialist depth. Months 4+. Pick areas, not breadth.

Each subtopic should become a card in `data/cards.json`. A card may link to an external resource, an internal `/lab/` animation, or both. Don't try to build originals for everything — most cards should just link to canonical existing material with your own takeaway.

---

## Phase plan

### Phase A — Senior baseline (weeks 1–4)
Audit yourself against every `[S]` item below. For each one you can't explain in 90 seconds with a diagram: card it, study it, mark confidence. Goal at end of Phase A: every `[S]` item is `solid` or `can-teach`. No `[St]` or `[P]` work yet — fix the floor first.

### Phase B — Staff differentiators (weeks 5–12)
Now go deep on `[St]` items. This is the longest phase and the highest-leverage. Build 2–3 original animations here for the topics where existing material is weakest or where you need the strongest internalization (recommend: RAFT, MESI, congestion control). Behavioral story bank runs in parallel — non-negotiable.

### Phase C — Principal / specialty (months 4+)
Pick 2–3 specialty areas, not all of them. A principal isn't broader than a staff — they're *deeper* in their domain plus broader in influence. Choose based on your actual work and where you want to be: distributed systems, ML infra, security, data platform, etc.

---

## 1. Consensus & Coordination

**[S]**
- Leader/follower model — what it gives you, what it costs
- Distributed locks — why they're harder than they look (lease expiry, fencing tokens)
- Two-phase commit (2PC) — the protocol, why it blocks, where it's still used

**[St]**
- RAFT — full protocol: leader election, log replication, safety, membership changes
- Paxos — Single-Decree, then Multi-Paxos. Read the original, then read "Paxos Made Simple", then read "Paxos Made Live" (the Google paper on what it took to implement)
- ZAB (ZooKeeper Atomic Broadcast) — how it differs from RAFT, why ZK chose it
- Quorum systems — read/write quorums, sloppy quorums, hinted handoff
- Lease-based coordination — Chubby paper

**[P]**
- FLP impossibility — what it actually says, what assumptions break it
- Byzantine consensus — PBFT, HotStuff (relevant for blockchain-adjacent and high-trust systems)
- Generalized Paxos / Flexible Paxos — when you can use fewer replicas
- EPaxos / leaderless consensus — tradeoffs vs. leader-based

---

## 2. Replication & Consistency

**[S]**
- Synchronous vs. asynchronous replication — what each guarantees, what each loses
- Read-your-writes consistency — the simplest non-trivial model, surprisingly hard to provide
- Eventual consistency — what "eventual" actually means in practice (and doesn't)
- Primary-backup vs. multi-primary

**[St]**
- Linearizability vs. serializability — the two are independent, not a hierarchy. Peter Bailis's writeup is canonical.
- Snapshot isolation, write skew, the difference between SI and serializable
- Causal consistency — what it gives you that eventual doesn't, what it costs vs. linearizable
- Vector clocks, version vectors, Lamport timestamps — when each is right
- CRDTs — state-based vs. operation-based, the merge function, real-world systems using them (Riak, Redis CRDTs, Automerge)
- Quorum-based consistency — Dynamo-style W+R>N, anti-entropy, read repair
- CAP, PACELC — and why CAP is overcited and underexplained

**[P]**
- Strict serializability vs. linearizability — the subtle difference
- Highly Available Transactions (Bailis et al.) — what guarantees survive a partition
- Operational transformation vs. CRDTs for collab editing
- Consistency models hierarchy (Jepsen consistency map) — internalize the full lattice
- TLA+ specs of consistency models — read a few, not necessarily write your own

---

## 3. Storage Engines

**[S]**
- B-tree fundamentals — page-based layout, splits, height bounds, why DB indexes use them
- WAL (Write-Ahead Log) — the universal pattern for crash recovery
- Heap files vs. clustered indexes
- ACID — what each letter actually requires of the engine

**[St]**
- LSM trees — memtable, SSTables, levels, compaction strategies (size-tiered, leveled)
- Write amplification, read amplification, space amplification — the three knobs
- B+ tree vs. LSM — the workload-driven decision
- MVCC implementation — version chains, vacuum/compaction, snapshot reads
- Bloom filters — placement (per-SSTable), false positive rates, memory cost
- Page cache, buffer pool, eviction policies
- fsync semantics — what `fsync` guarantees, what it doesn't, what fdatasync changes

**[P]**
- Skip lists, fractal trees, Be-trees (Bw-tree, RUM conjecture)
- Modern storage media (NVMe, SCM, ZNS SSDs) and what they change about engine design
- Write-optimized data structures — RocksDB internals deep dive
- Distributed storage layouts — Spanner's tablet structure, FoundationDB's SSD storage server
- Erasure coding for storage — Reed-Solomon, locally repairable codes

---

## 4. Networking

**[S]**
- OSI layers — useful mental model even if real stacks don't match
- TCP basics — three-way handshake, sequence numbers, retransmission
- HTTP/1.1 — head-of-line blocking, keepalive, pipelining (and why it failed)
- TLS handshake — what each round trip does, what gets encrypted when
- DNS — recursive vs. authoritative, caching, TTLs, why DNS is always the problem

**[St]**
- TCP congestion control — Reno, CUBIC, BBR. The control loop, the AIMD pattern, what BBR changes
- Bufferbloat — Jim Gettys' work. Why "bigger buffers = better" is wrong
- HTTP/2 — multiplexing, HPACK, server push (and why server push is dead)
- QUIC and HTTP/3 — connection migration, 0-RTT, why it's UDP-based
- TCP edge cases — silly window syndrome, Nagle's algorithm, delayed ACK, the interaction between them
- Load balancing — L4 vs. L7, consistent hashing for sticky sessions, maglev
- Service mesh basics — sidecar pattern, mTLS, what Envoy actually does

**[P]**
- Linux networking stack internals — sk_buff, NAPI, XDP, eBPF
- Kernel bypass — DPDK, RDMA, when each is justified
- Datacenter networking — Clos topology, ECMP, RDMA in datacenters
- Anycast and BGP for global services
- Multipath TCP, QUIC's multipath extensions

---

## 5. Caching & Coherence

**[S]**
- Cache strategies — write-through, write-back, write-around, read-through
- TTL vs. explicit invalidation — when each is right
- Cache stampede / thundering herd — and standard mitigations (request coalescing, probabilistic early expiration, locks)
- LRU, LFU, ARC — what each optimizes for

**[St]**
- CDN architecture — edge caches, origin shielding, cache key design
- Distributed cache invalidation — the actual hard problem. Why "just invalidate on write" doesn't scale
- Read-through vs. cache-aside — failure mode differences
- Multi-tier caching — L1/L2 in app, plus Redis/Memcached, plus CDN. Coherence between tiers.
- Negative caching — caching the absence of a thing
- Hot key problem — sharding strategies, request coalescing at edge

**[P]**
- CPU cache coherence — MESI, MOESI, MESIF. Why this matters for high-perf code
- False sharing — what it is, how to detect it, how to fix it (padding, per-CPU data)
- Memory consistency models — sequential consistency vs. TSO vs. weak. The C++/Java memory model.
- NUMA — what it is, why it matters above one socket, programming model

---

## 6. Concurrency

**[S]**
- Threads vs. processes — memory model differences
- Mutexes, semaphores, condition variables — when each is right
- Deadlock — the four conditions, prevention vs. avoidance vs. detection
- Race conditions — and why "I'll just add a lock" is usually wrong
- Producer-consumer, readers-writers — the canonical patterns

**[St]**
- Memory ordering — happens-before, sequential consistency, acquire/release, relaxed
- Lock-free vs. wait-free — the actual definitions
- Compare-and-swap, ABA problem, hazard pointers
- Async I/O — epoll, io_uring, completion-based vs. readiness-based models
- Coroutines, fibers, green threads — Go's scheduler, Java virtual threads, Rust async/await
- Actor model — Erlang/Akka, when message passing beats shared memory
- Software transactional memory — why it never took off in mainstream

**[P]**
- Linearizability of concurrent data structures — what it really requires
- Lock-free queues (Michael-Scott, MPMC ring buffers)
- RCU (Read-Copy-Update) — Linux kernel pattern
- Hardware transactional memory — Intel TSX, why it had a rough start
- Formal models of concurrency — CSP, π-calculus (light touch unless you go deep)

---

## 7. Capacity & Performance

**[S]**
- Big-O — and the gap between asymptotic and constant factors that actually matters
- Latency vs. throughput — they trade off, and why
- p50/p95/p99/p99.9 — why averages lie, why tail latency is the real product

**[St]**
- Amdahl's Law — and the trap of optimizing the parallel part
- Gustafson's Law — the rebuttal, when it applies
- Little's Law — `L = λW`, the most underused tool in capacity planning
- Universal Scalability Law (Gunther) — contention and coherence costs, the inflection point
- Queueing theory basics — M/M/1, utilization vs. wait time, the hockey stick at ρ→1
- USE method (Gregg) — Utilization, Saturation, Errors. The systematic perf debug approach.
- Latency numbers every programmer should know — and how they've changed since Norvig wrote them
- Tail latency mitigation — hedged requests, tied requests (Dean's "The Tail at Scale")

**[P]**
- Closed vs. open queueing networks
- Capacity modeling at scale — load testing strategies, synthetic vs. shadow traffic
- Performance regression detection — Mann-Whitney U, change point detection
- Hardware performance counters — perf, eBPF, flame graphs
- Compiler optimizations and their cost — inlining, vectorization, what GCC/LLVM actually do

---

## 8. Reliability & Resilience

**[S]**
- Retries — and why naïve retries cause outages (retry storms)
- Exponential backoff with full jitter — the AWS post is canonical
- Timeouts — every network call needs one. Default values are usually wrong.
- Idempotency — what it requires, idempotency keys

**[St]**
- Circuit breakers — Martin Fowler's writeup, Hystrix design
- Bulkheads — resource isolation per dependency
- Load shedding — admission control, priority queues, backpressure
- Hedged requests, tied requests
- Graceful degradation — what to drop first when overloaded
- Health checks — shallow vs. deep, the dependency-on-dependency trap
- Chaos engineering — the actual practice, not the buzzword
- Blast radius reduction — cell-based architecture, shuffle sharding (AWS)

**[P]**
- Failure mode and effects analysis (FMEA) for distributed systems
- Coordinated failures — gray failures, metastable failures (Google's paper)
- Recovery-oriented computing — the Berkeley line of research
- Disaster recovery — RTO/RPO, multi-region active-active vs. active-passive

---

## 9. Data Systems

**[S]**
- SQL vs. NoSQL — the actual axes of difference (model, consistency, scale)
- Indexes — B-tree vs. hash, composite indexes, covering indexes
- Transactions — isolation levels, what each prevents (read uncommitted → serializable)
- Normalization vs. denormalization — the read/write tradeoff

**[St]**
- DDIA chapters — the canonical staff curriculum. Read all 12, card the key ideas.
- Stream processing — Kafka, log compaction, exactly-once semantics, the actual meaning
- Batch vs. streaming — Lambda architecture, Kappa, why Kappa won
- Change Data Capture (CDC) — Debezium, log-based vs. trigger-based
- Schema evolution — Avro, Protobuf, backward/forward compat rules
- OLTP vs. OLAP — column stores, vectorized execution
- Data lake vs. warehouse vs. lakehouse — and the actual vendor landscape

**[P]**
- Distributed query processing — sharding, partition pruning, distributed joins
- Materialized views, incremental view maintenance
- Time-series databases — what they do differently (compression, downsampling)
- Graph databases — Pregel/BSP, query planning for graph workloads
- HTAP (hybrid OLTP/OLAP) — when it's real, when it's marketing

---

## 10. ML Systems

**[S]**
- Train vs. serve — the two phases and what each demands
- Feature stores — what they are, why online/offline parity matters
- Model versioning, model registry
- A/B testing for models — and why it's harder than for UI

**[St]**
- Distributed training — data parallel, model parallel, pipeline parallel
- Parameter servers vs. AllReduce
- Embeddings at scale — dense vs. sparse, embedding tables, gradient updates
- Vector search — HNSW, IVF, product quantization. ANN tradeoffs.
- RAG — retrieval, reranking, context window management. Where it works, where it doesn't.
- Inference optimization — quantization (INT8, FP8), pruning, distillation, batching, KV-cache
- LLM serving — continuous batching (vLLM), speculative decoding, paged attention

**[P]**
- Training infra at scale — Megatron-LM, DeepSpeed, ZeRO sharding
- Hardware-aware training — TPU vs. GPU, NVLink, InfiniBand for collective ops
- Mixture of Experts (MoE) — routing, load balancing, the all-to-all bottleneck
- Modern attention — FlashAttention, MQA, GQA, sliding window
- Foundation model lifecycle — pretraining, SFT, RLHF/DPO, evals
- Model evaluation — benchmark gaming, contamination, eval harness design

---

## 11. Operating Systems & Kernel

**[S]**
- Process vs. thread, virtual memory, page tables (high level)
- File descriptors, syscalls, user/kernel boundary
- Scheduling — preemptive vs. cooperative, time slices

**[St]**
- Linux scheduler (CFS) — vruntime, nice values
- Memory management — mmap, page cache, zswap, OOM killer
- Container internals — cgroups, namespaces (PID, network, mount, user), seccomp
- File systems — ext4, XFS, ZFS, btrfs. Journaling, COW, write barriers.
- Linux performance tools — perf, ftrace, eBPF, bpftrace

**[P]**
- io_uring — design, when it beats epoll
- eBPF — the new kernel programmability layer. XDP, sockmap, observability uses.
- Memory reclaim, dirty page writeback
- Real-time kernels, PREEMPT_RT
- Kernel bypass networking — DPDK, AF_XDP

---

## 12. Computer Architecture

Generally [St]/[P] — most senior loops don't go this deep, but staff systems-engineering loops do.

**[St]**
- Memory hierarchy — registers / L1 / L2 / L3 / main / disk. Latency numbers.
- Cache lines, false sharing
- Branch prediction, speculative execution
- SIMD basics — what vectorization buys you

**[P]**
- Out-of-order execution, register renaming
- Memory consistency at the hardware level — TSO, weak memory, fences
- NUMA programming
- GPU architecture — SMs, warps, memory hierarchy on device
- Spectre/Meltdown class vulnerabilities — what they exploit, what mitigations cost

---

## 13. Security & Cryptography

Increasingly required. Senior should be conversant; staff should be able to design without obvious mistakes.

**[S]**
- Symmetric vs. asymmetric crypto — what each is for
- TLS — handshake, cert chain, common pitfalls (MITM, expired certs)
- Hashing for passwords — bcrypt/scrypt/Argon2. Why MD5/SHA-256 alone is wrong.
- Common web vulns — OWASP Top 10. SQLi, XSS, CSRF, SSRF.

**[St]**
- OAuth 2.0 / OIDC — actual flows (auth code + PKCE, client credentials), common misconfigurations
- JWT — what it's good for, what it isn't (revocation, sensitive data)
- mTLS — when to use it, key/cert lifecycle
- Threat modeling — STRIDE, attack trees
- Secrets management — KMS, envelope encryption, key rotation
- Authentication vs. authorization — and zero-trust as an architecture choice

**[P]**
- Modern crypto primitives — Curve25519, AES-GCM, ChaCha20-Poly1305. When each is right.
- Post-quantum crypto — Kyber, Dilithium. The migration roadmap.
- HSMs and confidential computing — SGX, SEV, what they actually protect against
- Side-channel attacks — timing, cache, power. And constant-time programming.

---

## 14. Observability & SRE

**[S]**
- Logs vs. metrics vs. traces — the three pillars, what each is for
- Structured logging — JSON logs and why
- Basic metric types — counter, gauge, histogram, summary

**[St]**
- SLO/SLI/SLA — definitions, error budgets, the budget-burn rate
- Distributed tracing — OpenTelemetry, span/trace model, sampling strategies
- Prometheus model — pull-based, label cardinality, recording rules
- Cardinality explosions — the operational killer of metrics systems
- On-call practices — runbook design, alert fatigue, blameless postmortems

**[P]**
- Trace-based metrics, exemplars
- Continuous profiling — Pyroscope, Parca, profile sampling at scale
- Anomaly detection at scale — when it actually works vs. when it's noise
- Capacity-aware autoscaling — predictive vs. reactive

---

## 15. API & System Design Craft

This is the *meta-skill* for system design rounds. Card concepts, but also practice the framework itself.

**[S]**
- REST principles — what REST actually requires (HATEOAS rarely matters, but URI/method semantics do)
- HTTP status codes — when each is right (especially 4xx vs. 5xx, and idempotency around 5xx)
- API versioning — URI vs. header vs. content negotiation
- Pagination — offset vs. cursor, and why offset breaks at scale

**[St]**
- gRPC — when it beats REST, when it doesn't. Streaming RPCs.
- API contract evolution — backward/forward compat, deprecation timelines
- Idempotency at the API layer — keys, retry semantics
- Rate limiting — token bucket, leaky bucket, sliding window. Per-user vs. global.
- The system design framework — requirements → estimate → API → schema → high-level → deep dives → tradeoffs. Practice the *flow*, not the canned solutions.

**[P]**
- API gateway design at scale
- BFF (backend for frontend) pattern, when it's right
- GraphQL at scale — N+1, persisted queries, cost analysis
- Event-driven architecture as a contract — event schemas as APIs

---

## 16. Behavioral & Leadership (highest leverage at Staff+)

Not technical, but the largest source of staff-level downleveling. **Phase B is when this work happens — in parallel with technical prep, not after.**

**[St]**
- 10–12 STAR stories from your career. Each tagged to leadership principles across companies (Amazon LPs, Meta values, Google's "Googleyness," ByteDance principles, etc.)
- Each story should clearly demonstrate at least one of:
  - Navigating ambiguity with no playbook
  - Cross-team or cross-org influence (especially without authority)
  - Saying a hard "no" and being right
  - Scope expansion you drove
  - Technical judgment under pressure or with limited info
  - Mentoring or leveling up others
  - Project failure and what you learned (yes, you need at least one)
- Practice each story out loud. Not in your head. Out loud, on a recording, listened back. The first three takes will be too long; iterate to 90–120 seconds with a clear arc.

**[P]**
- Multi-year technical strategy stories — where you set direction for an org or domain
- Cross-functional partnership at exec level
- Hiring and team-building you've driven
- Industry visibility — talks, papers, OSS — counts at principal level

**Format note:** the behavioral bank does NOT belong on the public site. Private repo or local markdown only.

---

## 17. Coding (DSA) — a mode, not a topic

Senior loops still have coding rounds; staff loops do too at most companies (just more focused on design and trade-offs in the code). Treat DSA as a separate practice surface, not as cards on this site. Your existing `dsa.html` page is the right vehicle.

A short list of what actually shows up:
- Arrays, strings, hashing — the 60% baseline
- Two pointers, sliding window
- Trees and graphs — BFS, DFS, topo sort, Dijkstra
- Heaps and priority queues
- Dynamic programming — recognize the patterns (LIS, LCS, knapsack, interval DP)
- Tries — usually one question per loop if any
- Backtracking
- Concurrency questions (staff-specific) — bounded buffer, dining philosophers, build a thread-safe LRU

For staff, the bar shifts: less about whether you can solve a hard problem, more about whether your code is clear, your tradeoffs are articulated, and you handle edge cases without prompting.

---

## How this maps to cards

A subtopic from this document becomes one card. For example:

- "RAFT" → one card, links raft.github.io and the paper, your takeaway, eventually links to your own `/lab/raft/` animation.
- "Exponential backoff with jitter" → one card, links the AWS post, your takeaway. No animation needed.
- "Linearizability vs serializability" → one card, links Bailis. No animation needed.
- "QUIC handshake" → one card, links Cloudflare's "The Road to QUIC" + RFC 9000, your takeaway, links to your own `/lab/quic/` animation.

You don't need to seed all of these on day one. Phase A gets the `[S]` items. Phase B gets the `[St]` items in your two strongest areas + the two weakest. Phase C is permanent and slow.

---

## Honest scope check

This document lists ~250 subtopics. You will not card all of them, and you don't need to. The goal isn't completeness — it's that *when a topic comes up in a loop or on the job, you've seen it deliberately*, not stumbled across it ten minutes before someone asks you about it.

Realistic targets:
- Phase A end (4 weeks): 40–60 cards, all `[S]`.
- Phase B end (12 weeks): 100–140 cards, mostly `[St]` plus your `[S]` baseline. 2–3 original animations. 10+ behavioral stories.
- Phase C ongoing: another 50–80 cards in your specialty areas.

Anyone with all 250 cards `can-teach` is a fictional character. Pick depth over completeness.