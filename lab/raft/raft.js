// =============================================================================
// RAFT Consensus Algorithm — Interactive Visualization
// =============================================================================

'use strict';

// ---------------------------------------------------------------------------
// TIME CONSTANTS
// ---------------------------------------------------------------------------
let SIM_SPEED = 10;                  // sim ms per real ms (adjustable)
const TICK_MS = 16;                  // target real ms per frame (~60fps)
const ELECTION_TIMEOUT_MIN = 150;    // sim ms
const ELECTION_TIMEOUT_MAX = 300;    // sim ms
const HEARTBEAT_INTERVAL = 50;       // sim ms
const MESSAGE_DELAY = 40;            // sim ms one-way transit

// ---------------------------------------------------------------------------
// CLUSTER CONSTANTS
// ---------------------------------------------------------------------------
const N = 5;
const NODE_LABELS = ['N1', 'N2', 'N3', 'N4', 'N5'];

// Pentagon positions, centered at (300, 200), radius 140
const NODE_POSITIONS = Array.from({ length: N }, (_, i) => {
  const angle = (i * 2 * Math.PI / N) - Math.PI / 2;
  return {
    x: 300 + 140 * Math.cos(angle),
    y: 200 + 140 * Math.sin(angle),
  };
});

// All pairs (i < j)
const EDGES = [];
for (let i = 0; i < N; i++) {
  for (let j = i + 1; j < N; j++) {
    EDGES.push([i, j]);
  }
}

// Partition groups
const GROUP_A = [0, 1];
const GROUP_B = [2, 3, 4];

// Term-based color classes (cycling)
const TERM_CLASSES = ['term-0', 'term-1', 'term-2', 'term-3', 'term-4'];

// Client request key cycling
const CLIENT_KEYS = ['x', 'y', 'z', 'a', 'b', 'c', 'w', 'v', 'u', 't'];
let clientKeyIndex = 0;
let clientValueIndex = 1;

// ---------------------------------------------------------------------------
// HELPERS
// ---------------------------------------------------------------------------
function randomElectionTimeout() {
  return ELECTION_TIMEOUT_MIN + Math.random() * (ELECTION_TIMEOUT_MAX - ELECTION_TIMEOUT_MIN);
}

function majority() {
  return Math.floor(N / 2) + 1; // 3 for N=5
}

// ---------------------------------------------------------------------------
// MESSAGE CLASS
// ---------------------------------------------------------------------------
class Message {
  constructor(from, to, type, payload) {
    this.from = from;
    this.to = to;
    this.type = type;
    this.payload = payload;
    this.delay = MESSAGE_DELAY;   // sim ms remaining
    this.progress = 0;            // 0 → 1 for animation
    this.id = Message._nextId++;
  }
}
Message._nextId = 0;

// ---------------------------------------------------------------------------
// RAFT NODE CLASS
// ---------------------------------------------------------------------------
class RaftNode {
  constructor(id) {
    this.id = id;
    this.state = 'follower';
    this.currentTerm = 0;
    this.votedFor = null;
    this.log = [];           // [{term, value, index}]
    this.commitIndex = -1;
    this.crashed = false;

    this.electionTimer = randomElectionTimeout();
    this.heartbeatTimer = 0;

    this.votesReceived = new Set();

    // Leader state
    this.nextIndex = {};    // nodeId -> next log index to send
    this.matchIndex = {};   // nodeId -> highest replicated index
  }

  lastLogIndex() {
    return this.log.length - 1;
  }

  lastLogTerm() {
    return this.log.length > 0 ? this.log[this.log.length - 1].term : -1;
  }

  becomeFollower(term) {
    this.state = 'follower';
    this.currentTerm = term;
    this.votedFor = null;
    this.votesReceived = new Set();
    this.electionTimer = randomElectionTimeout();
  }

  becomeCandidate() {
    this.state = 'candidate';
    this.currentTerm += 1;
    this.votedFor = this.id;
    this.votesReceived = new Set([this.id]);
    this.electionTimer = randomElectionTimeout();
    emitStatus(`N${this.id + 1} started election (term ${this.currentTerm})`);
  }

  becomeLeader() {
    this.state = 'leader';
    this.heartbeatTimer = 0;
    this.nextIndex = {};
    this.matchIndex = {};
    for (let i = 0; i < N; i++) {
      if (i !== this.id) {
        this.nextIndex[i] = this.log.length;
        this.matchIndex[i] = -1;
      }
    }
    emitStatus(`N${this.id + 1} became leader (term ${this.currentTerm})`);
  }
}

// ---------------------------------------------------------------------------
// SIMULATION STATE
// ---------------------------------------------------------------------------
let nodes = [];
let messages = [];   // in-transit Message objects
let partitioned = false;
let running = false;
let lastRealTime = null;
let rafHandle = null;

// ---------------------------------------------------------------------------
// STATUS BAR
// ---------------------------------------------------------------------------
let statusTimeout = null;

function emitStatus(msg) {
  const bar = document.getElementById('status-bar');
  if (bar) {
    bar.textContent = msg;
  }
  if (statusTimeout) clearTimeout(statusTimeout);
  statusTimeout = setTimeout(() => {
    if (bar) bar.textContent = '';
  }, 3000);
}

// ---------------------------------------------------------------------------
// NETWORK HELPERS
// ---------------------------------------------------------------------------
function canDeliver(from, to) {
  if (!partitioned) return true;
  const inA = id => GROUP_A.includes(id);
  return inA(from) === inA(to);
}

function sendMessage(from, to, type, payload) {
  if (nodes[to].crashed) return;
  if (!canDeliver(from, to)) return;
  messages.push(new Message(from, to, type, payload));
}

function broadcast(from, type, payload) {
  for (let i = 0; i < N; i++) {
    if (i !== from) {
      sendMessage(from, i, type, payload);
    }
  }
}

// ---------------------------------------------------------------------------
// RAFT STATE MACHINE HANDLERS
// ---------------------------------------------------------------------------
function handleMessage(node, msg) {
  if (node.crashed) return;

  // If message term is higher, step down to follower
  if (msg.payload.term > node.currentTerm) {
    node.becomeFollower(msg.payload.term);
  }

  switch (msg.type) {
    case 'RequestVote':
      handleRequestVote(node, msg);
      break;
    case 'RequestVoteResponse':
      handleRequestVoteResponse(node, msg);
      break;
    case 'AppendEntries':
      handleAppendEntries(node, msg);
      break;
    case 'AppendEntriesResponse':
      handleAppendEntriesResponse(node, msg);
      break;
  }
}

function handleRequestVote(node, msg) {
  const { term, candidateId, lastLogIndex, lastLogTerm } = msg.payload;

  // Reject if stale term
  if (term < node.currentTerm) {
    sendMessage(node.id, msg.from, 'RequestVoteResponse', {
      term: node.currentTerm,
      granted: false,
    });
    return;
  }

  // Grant if not yet voted (or voted for this candidate) and log is at least as up-to-date
  const canVote = (node.votedFor === null || node.votedFor === candidateId);
  const logOk = lastLogTerm > node.lastLogTerm() ||
    (lastLogTerm === node.lastLogTerm() && lastLogIndex >= node.lastLogIndex());

  const granted = canVote && logOk;

  if (granted) {
    node.votedFor = candidateId;
    node.electionTimer = randomElectionTimeout(); // reset on granting vote
  }

  sendMessage(node.id, msg.from, 'RequestVoteResponse', {
    term: node.currentTerm,
    granted,
  });
}

function handleRequestVoteResponse(node, msg) {
  if (node.state !== 'candidate') return;
  if (msg.payload.term > node.currentTerm) return; // already stepped down

  if (msg.payload.granted) {
    node.votesReceived.add(msg.from);
    if (node.votesReceived.size >= majority()) {
      node.becomeLeader();
    }
  }
}

function handleAppendEntries(node, msg) {
  const { term, leaderId, prevLogIndex, prevLogTerm, entries, leaderCommit } = msg.payload;

  // Reject stale
  if (term < node.currentTerm) {
    sendMessage(node.id, msg.from, 'AppendEntriesResponse', {
      term: node.currentTerm,
      success: false,
      matchIndex: -1,
      followerId: node.id,
    });
    return;
  }

  // Valid leader — reset election timer and revert to follower if candidate
  node.electionTimer = randomElectionTimeout();
  if (node.state === 'candidate') {
    node.state = 'follower';
    node.votesReceived = new Set();
  }

  // Consistency check
  if (prevLogIndex >= 0) {
    if (node.log.length <= prevLogIndex || node.log[prevLogIndex]?.term !== prevLogTerm) {
      sendMessage(node.id, msg.from, 'AppendEntriesResponse', {
        term: node.currentTerm,
        success: false,
        matchIndex: node.log.length - 1,
        followerId: node.id,
      });
      return;
    }
  }

  // Append entries (overwrite conflicts)
  if (entries && entries.length > 0) {
    // Truncate any conflicting entries
    const insertAt = prevLogIndex + 1;
    node.log = node.log.slice(0, insertAt).concat(entries);
  }

  // Update commit index
  if (leaderCommit > node.commitIndex) {
    const newCommit = Math.min(leaderCommit, node.log.length - 1);
    if (newCommit > node.commitIndex) {
      node.commitIndex = newCommit;
    }
  }

  sendMessage(node.id, msg.from, 'AppendEntriesResponse', {
    term: node.currentTerm,
    success: true,
    matchIndex: prevLogIndex + (entries ? entries.length : 0),
    followerId: node.id,
  });
}

function handleAppendEntriesResponse(node, msg) {
  if (node.state !== 'leader') return;
  const { success, matchIndex, followerId, term } = msg.payload;

  if (term > node.currentTerm) return; // already stepped down

  const from = msg.from;

  if (success) {
    node.matchIndex[from] = Math.max(node.matchIndex[from] ?? -1, matchIndex);
    node.nextIndex[from] = node.matchIndex[from] + 1;
    // Try to advance commit index
    tryCommit(node);
  } else {
    // Back up nextIndex
    node.nextIndex[from] = Math.max(0, (node.nextIndex[from] ?? node.log.length) - 1);
  }
}

function tryCommit(leader) {
  // Find the highest N such that:
  // - N > commitIndex
  // - log[N].term === currentTerm
  // - a majority of matchIndex[i] >= N
  for (let idx = leader.log.length - 1; idx > leader.commitIndex; idx--) {
    if (leader.log[idx].term !== leader.currentTerm) continue;

    let count = 1; // leader itself
    for (let i = 0; i < N; i++) {
      if (i !== leader.id && (leader.matchIndex[i] ?? -1) >= idx) {
        count++;
      }
    }

    if (count >= majority()) {
      leader.commitIndex = idx;
      emitStatus(`N${leader.id + 1} committed entry #${idx + 1}`);
      break;
    }
  }
}

// ---------------------------------------------------------------------------
// LEADER HEARTBEAT / REPLICATION
// ---------------------------------------------------------------------------
function leaderSendAppendEntries(leader) {
  for (let i = 0; i < N; i++) {
    if (i === leader.id) continue;
    if (nodes[i].crashed) continue;

    const nextIdx = leader.nextIndex[i] ?? leader.log.length;
    const prevLogIndex = nextIdx - 1;
    const prevLogTerm = prevLogIndex >= 0 && leader.log[prevLogIndex]
      ? leader.log[prevLogIndex].term
      : -1;
    const entries = leader.log.slice(nextIdx);

    sendMessage(leader.id, i, 'AppendEntries', {
      term: leader.currentTerm,
      leaderId: leader.id,
      prevLogIndex,
      prevLogTerm,
      entries,
      leaderCommit: leader.commitIndex,
    });
  }
}

// ---------------------------------------------------------------------------
// CANDIDATE — send RequestVote
// ---------------------------------------------------------------------------
function candidateSendRequestVotes(candidate) {
  for (let i = 0; i < N; i++) {
    if (i === candidate.id) continue;
    if (nodes[i].crashed) continue;
    sendMessage(candidate.id, i, 'RequestVote', {
      term: candidate.currentTerm,
      candidateId: candidate.id,
      lastLogIndex: candidate.lastLogIndex(),
      lastLogTerm: candidate.lastLogTerm(),
    });
  }
}

// ---------------------------------------------------------------------------
// CLIENT REQUEST
// ---------------------------------------------------------------------------
function sendClientRequest() {
  const leader = nodes.find(n => n.state === 'leader' && !n.crashed);
  if (!leader) {
    emitStatus('No leader available — wait for election to complete');
    return;
  }

  const key = CLIENT_KEYS[clientKeyIndex % CLIENT_KEYS.length];
  clientKeyIndex++;
  const value = clientValueIndex++;
  const entry = {
    term: leader.currentTerm,
    value: `set ${key}=${value}`,
    index: leader.log.length,
  };
  leader.log.push(entry);
  emitStatus(`Client request queued → N${leader.id + 1}: "${entry.value}"`);
}

function nextClientValue() {
  const key = CLIENT_KEYS[clientKeyIndex % CLIENT_KEYS.length];
  return `set ${key}=${clientValueIndex}`;
}

// ---------------------------------------------------------------------------
// CRASH / REVIVE
// ---------------------------------------------------------------------------
function crashNode(nodeId) {
  const node = nodes[nodeId];
  if (node.crashed) return;
  node.crashed = true;
  node.state = 'follower';
  // Drop all in-transit messages to/from this node
  messages = messages.filter(m => m.from !== nodeId && m.to !== nodeId);
  emitStatus(`N${nodeId + 1} crashed`);
}

function crashLeader() {
  const leader = nodes.find(n => n.state === 'leader' && !n.crashed);
  if (!leader) {
    emitStatus('No active leader to crash');
    return;
  }
  crashNode(leader.id);
}

function reviveAll() {
  nodes.forEach(node => {
    if (node.crashed) {
      node.crashed = false;
      node.state = 'follower';
      node.electionTimer = randomElectionTimeout();
      node.votedFor = null;
      node.votesReceived = new Set();
      emitStatus(`N${node.id + 1} rejoined as follower`);
    }
  });
}

// ---------------------------------------------------------------------------
// PARTITION
// ---------------------------------------------------------------------------
function applyPartition() {
  partitioned = true;
  // Drop all in-transit cross-partition messages
  messages = messages.filter(m => {
    const aA = GROUP_A.includes(m.from);
    const bA = GROUP_A.includes(m.to);
    return aA === bA;
  });
  emitStatus('Network partitioned: [N1,N2] | [N3,N4,N5]');
}

function healPartition() {
  partitioned = false;
  emitStatus('Network partition healed');
}

// ---------------------------------------------------------------------------
// SIMULATION TICK
// ---------------------------------------------------------------------------
function tick(simDeltaMs) {
  // 1. Advance message transit, deliver ready messages
  const toDeliver = [];
  for (const msg of messages) {
    msg.delay -= simDeltaMs;
    msg.progress = Math.min(1, 1 - msg.delay / MESSAGE_DELAY);
    if (msg.delay <= 0) {
      toDeliver.push(msg);
    }
  }
  // Remove delivered
  messages = messages.filter(m => m.delay > 0);

  // Deliver
  for (const msg of toDeliver) {
    if (!nodes[msg.to].crashed) {
      handleMessage(nodes[msg.to], msg);
    }
  }

  // 2. Advance each node's state machine
  for (const node of nodes) {
    if (node.crashed) continue;

    switch (node.state) {
      case 'follower': {
        node.electionTimer -= simDeltaMs;
        if (node.electionTimer <= 0) {
          node.becomeCandidate();
          candidateSendRequestVotes(node);
        }
        break;
      }
      case 'candidate': {
        node.electionTimer -= simDeltaMs;
        if (node.electionTimer <= 0) {
          // Re-start election
          node.becomeCandidate();
          candidateSendRequestVotes(node);
        }
        break;
      }
      case 'leader': {
        node.heartbeatTimer -= simDeltaMs;
        if (node.heartbeatTimer <= 0) {
          leaderSendAppendEntries(node);
          node.heartbeatTimer = HEARTBEAT_INTERVAL;
        }
        break;
      }
    }
  }
}

// ---------------------------------------------------------------------------
// ANIMATION LOOP
// ---------------------------------------------------------------------------
function animationLoop(realTimestamp) {
  if (!running) return;

  if (lastRealTime === null) {
    lastRealTime = realTimestamp;
  }

  const realDelta = Math.min(realTimestamp - lastRealTime, 100); // cap at 100ms
  lastRealTime = realTimestamp;

  const simDelta = realDelta * SIM_SPEED;

  tick(simDelta);
  render();

  rafHandle = requestAnimationFrame(animationLoop);
}

function startSim() {
  if (running) return;
  running = true;
  lastRealTime = null;
  rafHandle = requestAnimationFrame(animationLoop);
  document.getElementById('btn-start').textContent = 'Pause';
  document.getElementById('btn-start').classList.remove('primary');
}

function pauseSim() {
  running = false;
  if (rafHandle) cancelAnimationFrame(rafHandle);
  lastRealTime = null;
  document.getElementById('btn-start').textContent = 'Start';
  document.getElementById('btn-start').classList.add('primary');
}

function toggleSim() {
  if (running) pauseSim();
  else startSim();
}

// ---------------------------------------------------------------------------
// SVG RENDERING
// ---------------------------------------------------------------------------
const SVG_NS = 'http://www.w3.org/2000/svg';

let svgEl = null;

// Pre-created SVG element references
const svgEdges = [];      // edge lines
const svgNodeGroups = []; // node <g> elements
const svgNodeBg = [];
const svgTimerTrack = [];
const svgTimerArc = [];
const svgNodeLabel = [];
const svgNodeState = [];
const svgNodeTerm = [];
let svgMsgLayer = null;   // <g> for message dots
let svgSplitBadge = null;

// Active message dot elements: msgId -> <circle>
const msgDots = new Map();

function initSVG() {
  svgEl = document.getElementById('cluster-svg');
  if (!svgEl) return;

  // Defs for patterns/gradients if needed
  const defs = document.createElementNS(SVG_NS, 'defs');
  svgEl.appendChild(defs);

  // Background rect
  const bgRect = document.createElementNS(SVG_NS, 'rect');
  bgRect.setAttribute('width', '600');
  bgRect.setAttribute('height', '420');
  bgRect.setAttribute('fill', '#0d1117');
  svgEl.appendChild(bgRect);

  // Edge layer
  const edgeLayer = document.createElementNS(SVG_NS, 'g');
  edgeLayer.setAttribute('class', 'edge-layer');
  svgEl.appendChild(edgeLayer);

  for (const [i, j] of EDGES) {
    const line = document.createElementNS(SVG_NS, 'line');
    line.setAttribute('x1', NODE_POSITIONS[i].x);
    line.setAttribute('y1', NODE_POSITIONS[i].y);
    line.setAttribute('x2', NODE_POSITIONS[j].x);
    line.setAttribute('y2', NODE_POSITIONS[j].y);
    line.setAttribute('stroke', '#21262d');
    line.setAttribute('stroke-width', '1.5');
    edgeLayer.appendChild(line);
    svgEdges.push({ el: line, i, j });
  }

  // Message dot layer
  svgMsgLayer = document.createElementNS(SVG_NS, 'g');
  svgMsgLayer.setAttribute('class', 'msg-layer');
  svgEl.appendChild(svgMsgLayer);

  // Node layer
  const nodeLayer = document.createElementNS(SVG_NS, 'g');
  nodeLayer.setAttribute('class', 'node-layer');
  svgEl.appendChild(nodeLayer);

  // Create node elements
  for (let i = 0; i < N; i++) {
    const pos = NODE_POSITIONS[i];
    const g = document.createElementNS(SVG_NS, 'g');
    g.setAttribute('class', 'node-group');
    g.setAttribute('transform', `translate(${pos.x},${pos.y})`);
    nodeLayer.appendChild(g);
    svgNodeGroups.push(g);

    // Timer track (background arc ring)
    const track = document.createElementNS(SVG_NS, 'circle');
    track.setAttribute('r', '43');
    track.setAttribute('fill', 'none');
    track.setAttribute('stroke', '#30363d');
    track.setAttribute('stroke-width', '3');
    track.setAttribute('opacity', '0.3');
    g.appendChild(track);
    svgTimerTrack.push(track);

    // Timer arc (progress)
    const arc = document.createElementNS(SVG_NS, 'circle');
    arc.setAttribute('r', '43');
    arc.setAttribute('fill', 'none');
    arc.setAttribute('stroke-width', '3');
    arc.setAttribute('stroke-linecap', 'round');
    // SVG circle trick: stroke-dashoffset rotates the arc start to top
    const circumference = 2 * Math.PI * 43;
    arc.setAttribute('stroke-dasharray', `${circumference}`);
    arc.setAttribute('stroke-dashoffset', `${circumference * 0.25}`); // start at top
    arc.setAttribute('transform', 'rotate(-90)');
    g.appendChild(arc);
    svgTimerArc.push(arc);

    // Node body circle
    const circle = document.createElementNS(SVG_NS, 'circle');
    circle.setAttribute('r', '36');
    circle.setAttribute('stroke-width', '2');
    g.appendChild(circle);
    svgNodeBg.push(circle);

    // Node label (N1, N2 ...)
    const label = document.createElementNS(SVG_NS, 'text');
    label.setAttribute('text-anchor', 'middle');
    label.setAttribute('dominant-baseline', 'middle');
    label.setAttribute('y', '-6');
    label.setAttribute('font-family', "'JetBrains Mono', monospace");
    label.setAttribute('font-size', '13');
    label.setAttribute('font-weight', '500');
    label.textContent = `N${i + 1}`;
    g.appendChild(label);
    svgNodeLabel.push(label);

    // State badge
    const stateText = document.createElementNS(SVG_NS, 'text');
    stateText.setAttribute('text-anchor', 'middle');
    stateText.setAttribute('dominant-baseline', 'middle');
    stateText.setAttribute('y', '6');
    stateText.setAttribute('font-family', "'Inter', sans-serif");
    stateText.setAttribute('font-size', '7');
    stateText.setAttribute('letter-spacing', '0.06em');
    g.appendChild(stateText);
    svgNodeState.push(stateText);

    // Term text
    const termText = document.createElementNS(SVG_NS, 'text');
    termText.setAttribute('text-anchor', 'middle');
    termText.setAttribute('dominant-baseline', 'middle');
    termText.setAttribute('y', '17');
    termText.setAttribute('font-family', "'JetBrains Mono', monospace");
    termText.setAttribute('font-size', '8');
    g.appendChild(termText);
    svgNodeTerm.push(termText);
  }

  // Split badge (hidden initially)
  svgSplitBadge = document.createElementNS(SVG_NS, 'text');
  svgSplitBadge.setAttribute('class', 'split-badge');
  svgSplitBadge.setAttribute('x', '300');
  svgSplitBadge.setAttribute('y', '405');
  svgSplitBadge.setAttribute('text-anchor', 'middle');
  svgSplitBadge.setAttribute('font-family', "'JetBrains Mono', monospace");
  svgSplitBadge.setAttribute('font-size', '11');
  svgSplitBadge.setAttribute('fill', '#f85149');
  svgSplitBadge.setAttribute('font-weight', '600');
  svgSplitBadge.setAttribute('letter-spacing', '0.05em');
  svgSplitBadge.setAttribute('display', 'none');
  svgEl.appendChild(svgSplitBadge);
}

function nodeStateColor(node) {
  if (node.crashed) return '#f85149';
  if (node.state === 'leader') return '#58a6ff';
  if (node.state === 'candidate') return '#e3b341';
  return '#30363d';
}

function render() {
  if (!svgEl) return;

  // 1. Update edges
  for (const edge of svgEdges) {
    if (partitioned) {
      const iA = GROUP_A.includes(edge.i);
      const jA = GROUP_A.includes(edge.j);
      if (iA !== jA) {
        edge.el.setAttribute('stroke', '#3a1a1a');
        edge.el.setAttribute('stroke-dasharray', '4,4');
        edge.el.setAttribute('opacity', '0.5');
      } else {
        edge.el.setAttribute('stroke', '#21262d');
        edge.el.removeAttribute('stroke-dasharray');
        edge.el.setAttribute('opacity', '1');
      }
    } else {
      edge.el.setAttribute('stroke', '#21262d');
      edge.el.removeAttribute('stroke-dasharray');
      edge.el.setAttribute('opacity', '1');
    }
  }

  // 2. Update nodes
  const circumference = 2 * Math.PI * 43;

  for (let i = 0; i < N; i++) {
    const node = nodes[i];
    const color = nodeStateColor(node);

    // Body circle
    const bg = svgNodeBg[i];
    if (node.crashed) {
      bg.setAttribute('fill', 'rgba(248, 81, 73, 0.08)');
      bg.setAttribute('stroke', '#f85149');
      bg.setAttribute('stroke-dasharray', '6,4');
    } else if (node.state === 'leader') {
      bg.setAttribute('fill', 'rgba(88, 166, 255, 0.12)');
      bg.setAttribute('stroke', '#58a6ff');
      bg.removeAttribute('stroke-dasharray');
    } else if (node.state === 'candidate') {
      bg.setAttribute('fill', 'rgba(227, 179, 65, 0.1)');
      bg.setAttribute('stroke', '#e3b341');
      bg.removeAttribute('stroke-dasharray');
    } else {
      bg.setAttribute('fill', '#161b22');
      bg.setAttribute('stroke', '#30363d');
      bg.removeAttribute('stroke-dasharray');
    }

    // Text colors
    const textColor = node.crashed ? '#f85149'
      : node.state === 'leader' ? '#58a6ff'
      : node.state === 'candidate' ? '#e3b341'
      : '#8b949e';

    svgNodeLabel[i].setAttribute('fill', textColor);
    svgNodeState[i].setAttribute('fill', textColor);
    svgNodeTerm[i].setAttribute('fill', '#484f58');

    svgNodeState[i].textContent = node.crashed ? 'CRASHED'
      : node.state === 'leader' ? 'LEADER'
      : node.state === 'candidate' ? 'CANDIDATE'
      : 'FOLLOWER';

    svgNodeTerm[i].textContent = `T${node.currentTerm}`;

    // Timer arc
    const arc = svgTimerArc[i];
    const track = svgTimerTrack[i];

    if (node.crashed || node.state === 'leader') {
      // No timer arc for leader or crashed
      arc.setAttribute('stroke-dasharray', `0 ${circumference}`);
      track.setAttribute('opacity', '0');
    } else {
      track.setAttribute('opacity', '0.2');
      const timeout = node.state === 'candidate'
        ? (ELECTION_TIMEOUT_MIN + ELECTION_TIMEOUT_MAX) / 2
        : (ELECTION_TIMEOUT_MIN + ELECTION_TIMEOUT_MAX) / 2;

      const ratio = Math.max(0, Math.min(1, node.electionTimer / timeout));
      const arcLength = circumference * ratio;
      arc.setAttribute('stroke-dasharray', `${arcLength} ${circumference - arcLength}`);
      arc.setAttribute('stroke', node.state === 'candidate' ? '#e3b341' : '#484f58');
    }
  }

  // 3. Message dots
  // Remove dots for messages that no longer exist
  const activeIds = new Set(messages.map(m => m.id));
  for (const [id, dot] of msgDots) {
    if (!activeIds.has(id)) {
      dot.remove();
      msgDots.delete(id);
    }
  }

  // Update/create dots for active messages
  for (const msg of messages) {
    const from = NODE_POSITIONS[msg.from];
    const to = NODE_POSITIONS[msg.to];
    const t = msg.progress;

    const x = from.x + (to.x - from.x) * t;
    const y = from.y + (to.y - from.y) * t;

    let dot = msgDots.get(msg.id);
    if (!dot) {
      dot = document.createElementNS(SVG_NS, 'circle');
      dot.setAttribute('r', '5');
      dot.setAttribute('class', 'msg-dot');
      svgMsgLayer.appendChild(dot);
      msgDots.set(msg.id, dot);
    }

    dot.setAttribute('cx', x);
    dot.setAttribute('cy', y);

    // Color by type
    let dotColor = '#58a6ff';
    if (msg.type === 'RequestVote' || msg.type === 'RequestVoteResponse') {
      dotColor = '#e3b341';
    } else if (msg.type === 'client') {
      dotColor = '#3fb950';
    }
    dot.setAttribute('fill', dotColor);
    dot.setAttribute('opacity', '0.9');
  }

  // 4. Split badge
  if (partitioned) {
    svgSplitBadge.setAttribute('display', 'inline');
    svgSplitBadge.textContent = 'SPLIT: [N1,N2] | [N3,N4,N5]';
  } else {
    svgSplitBadge.setAttribute('display', 'none');
  }

  // 5. Log panel
  renderLogPanel();
}

// ---------------------------------------------------------------------------
// LOG PANEL RENDERING
// ---------------------------------------------------------------------------
function renderLogPanel() {
  for (let i = 0; i < N; i++) {
    const node = nodes[i];
    const labelEl = document.getElementById(`log-label-${i}`);
    const entriesEl = document.getElementById(`log-entries-${i}`);
    const commitEl = document.getElementById(`log-commit-${i}`);

    if (!labelEl || !entriesEl || !commitEl) continue;

    // Label
    let labelHtml = `N${i + 1}`;
    if (node.state === 'leader' && !node.crashed) {
      labelHtml += ` <span class="state-tag leader">LDR</span>`;
    } else if (node.crashed) {
      labelHtml += ` <span class="state-tag crashed">CRASH</span>`;
    }
    labelEl.innerHTML = labelHtml;

    // Entries
    let entriesHtml = '';
    for (let j = 0; j < node.log.length; j++) {
      const entry = node.log[j];
      const termClass = TERM_CLASSES[entry.term % TERM_CLASSES.length];
      const committed = j <= node.commitIndex;
      const stateClass = committed ? 'committed' : 'uncommitted';
      entriesHtml += `<span class="log-entry ${termClass} ${stateClass}" title="Index ${j + 1}, term ${entry.term}">` +
        `<span class="entry-idx">#${j + 1}</span>${entry.value}</span>`;
    }
    entriesEl.innerHTML = entriesHtml;

    // Commit marker
    commitEl.textContent = `committed: ${node.commitIndex + 1}`;
  }
}

// ---------------------------------------------------------------------------
// INIT LOG PANEL HTML
// ---------------------------------------------------------------------------
function initLogPanel() {
  const panel = document.getElementById('log-panel');
  if (!panel) return;

  let html = '<div class="log-panel-header">Replicated Log</div>';
  for (let i = 0; i < N; i++) {
    html += `
      <div class="log-row">
        <span class="log-node-label" id="log-label-${i}">N${i + 1}</span>
        <div class="log-entries-wrap" id="log-entries-${i}"></div>
        <span class="log-commit-marker" id="log-commit-${i}">committed: 0</span>
      </div>`;
  }
  panel.innerHTML = html;
}

// ---------------------------------------------------------------------------
// INIT SIMULATION STATE
// ---------------------------------------------------------------------------
function initSim() {
  nodes = Array.from({ length: N }, (_, i) => new RaftNode(i));
  messages = [];
  partitioned = false;
  clientKeyIndex = 0;
  clientValueIndex = 1;
}

// ---------------------------------------------------------------------------
// EVENT BINDINGS
// ---------------------------------------------------------------------------
function bindControls() {
  document.getElementById('btn-start').addEventListener('click', toggleSim);

  document.getElementById('btn-send-request').addEventListener('click', () => {
    sendClientRequest();
    if (!running) render(); // show update even if paused
  });

  document.getElementById('btn-crash-leader').addEventListener('click', () => {
    crashLeader();
    if (!running) render();
  });

  document.getElementById('btn-crash-node').addEventListener('click', () => {
    const sel = document.getElementById('node-select');
    if (sel) {
      const nodeId = parseInt(sel.value, 10);
      crashNode(nodeId);
      if (!running) render();
    }
  });

  document.getElementById('btn-revive').addEventListener('click', () => {
    reviveAll();
    if (!running) render();
  });

  document.getElementById('btn-partition').addEventListener('click', () => {
    applyPartition();
    if (!running) render();
  });

  document.getElementById('btn-heal').addEventListener('click', () => {
    healPartition();
    if (!running) render();
  });

  document.getElementById('btn-reset').addEventListener('click', () => {
    pauseSim();
    initSim();
    messages = [];
    // Clear message dots
    for (const [, dot] of msgDots) dot.remove();
    msgDots.clear();
    render();
    emitStatus('Simulation reset');
  });

  const speedSlider = document.getElementById('speed-slider');
  if (speedSlider) {
    speedSlider.addEventListener('input', () => {
      SIM_SPEED = parseInt(speedSlider.value, 10);
      document.getElementById('speed-value').textContent = `${SIM_SPEED}x`;
    });
  }
}

// ---------------------------------------------------------------------------
// ENTRY POINT
// ---------------------------------------------------------------------------
document.addEventListener('DOMContentLoaded', () => {
  initSim();
  initSVG();
  initLogPanel();
  bindControls();
  render(); // initial static render
  emitStatus('Simulation ready — press Start to begin');
});
