/**
 * filter.js — Manages filter state and wires up all UI controls.
 */

const ROUNDS = ['system-design', 'deep-dive', 'coding', 'behavioral'];

// Confidence sort order for "confidence-asc"
const CONFIDENCE_ORDER = {
  unreviewed: 0,
  shaky: 1,
  solid: 2,
  'can-teach': 3
};

// Module-level filter state
let state = {
  search: '',
  topic: '',       // '' = all
  round: '',       // '' = all
  confidence: '',  // '' = all
  sort: 'added-desc',
  studyQueue: false
};

// Mutable reference to current review state (updated via setReviewStateRef)
let reviewState = {};

// Stored reference to cards and callback for re-triggering filters
let _cards = [];
let _onFilterChange = null;

/**
 * Allow app.js to push an updated review state after a card is reviewed.
 */
export function setReviewStateRef(rs) {
  reviewState = rs || {};
}

/**
 * Pure filter + sort function.
 * Returns a new array of cards that match the current state.
 */
function applyFilters(cards, rs) {
  const activeReview = rs || reviewState;
  const searchLower = state.search.toLowerCase();

  let result = cards.filter(card => {
    // Search filter
    if (searchLower) {
      const inTitle = (card.title || '').toLowerCase().includes(searchLower);
      const inTakeaway = (card.takeaway || '').toLowerCase().includes(searchLower);
      const inTags = (card.tags || []).some(t => t.toLowerCase().includes(searchLower));
      if (!inTitle && !inTakeaway && !inTags) return false;
    }

    // Topic filter
    if (state.topic && card.topic !== state.topic) return false;

    // Round filter
    if (state.round && !(card.rounds || []).includes(state.round)) return false;

    // Confidence filter
    if (state.confidence) {
      const review = activeReview[card.id];
      if (state.confidence === 'unreviewed') {
        if (review) return false;
      } else {
        if (!review || review.confidence !== state.confidence) return false;
      }
    }

    // Study queue: exclude cards the user can already teach
    if (state.studyQueue) {
      const review = activeReview[card.id];
      if (review && review.confidence === 'can-teach') return false;
    }

    return true;
  });

  // Sort
  if (state.studyQueue) {
    // Study queue sort: unreviewed first (null last_reviewed), then by last_reviewed asc
    result.sort((a, b) => {
      const ra = activeReview[a.id];
      const rb = activeReview[b.id];
      const dateA = ra ? ra.last_reviewed : null;
      const dateB = rb ? rb.last_reviewed : null;
      if (!dateA && !dateB) return 0;
      if (!dateA) return -1; // unreviewed goes first
      if (!dateB) return 1;
      return dateA < dateB ? -1 : dateA > dateB ? 1 : 0;
    });
  } else {
    switch (state.sort) {
      case 'added-desc':
        result.sort((a, b) => {
          const da = a.added || '';
          const db = b.added || '';
          return da < db ? 1 : da > db ? -1 : 0;
        });
        break;

      case 'difficulty-desc':
        result.sort((a, b) => (b.difficulty || 0) - (a.difficulty || 0));
        break;

      case 'difficulty-asc':
        result.sort((a, b) => (a.difficulty || 0) - (b.difficulty || 0));
        break;

      case 'confidence-asc': {
        result.sort((a, b) => {
          const ra = activeReview[a.id];
          const rb = activeReview[b.id];
          const ca = ra ? ra.confidence : 'unreviewed';
          const cb = rb ? rb.confidence : 'unreviewed';
          return (CONFIDENCE_ORDER[ca] ?? 0) - (CONFIDENCE_ORDER[cb] ?? 0);
        });
        break;
      }

      case 'reviewed-asc': {
        result.sort((a, b) => {
          const ra = activeReview[a.id];
          const rb = activeReview[b.id];
          const dateA = ra ? ra.last_reviewed : null;
          const dateB = rb ? rb.last_reviewed : null;
          if (!dateA && !dateB) return 0;
          if (!dateA) return -1;
          if (!dateB) return 1;
          return dateA < dateB ? -1 : dateA > dateB ? 1 : 0;
        });
        break;
      }

      default:
        break;
    }
  }

  return result;
}

/**
 * Create and return a filter chip button element.
 */
function makeChip(label, value, currentValue, onClick) {
  const btn = document.createElement('button');
  btn.className = 'filter-chip' + (value === currentValue ? ' active' : '');
  btn.textContent = label;
  btn.dataset.value = value;
  btn.addEventListener('click', () => onClick(value));
  return btn;
}

/**
 * Re-render all chips in a container, marking the active one.
 */
function refreshChips(container, items, currentValue) {
  for (const btn of container.querySelectorAll('.filter-chip')) {
    if (btn.dataset.value === currentValue) {
      btn.classList.add('active');
    } else {
      btn.classList.remove('active');
    }
  }
}

/**
 * Debounce helper.
 */
function debounce(fn, delay) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

/**
 * Reset all filter state to defaults (called when leaving study queue).
 */
function resetState() {
  state.search = '';
  state.topic = '';
  state.round = '';
  state.confidence = '';
  state.sort = 'added-desc';
  state.studyQueue = false;
}

/**
 * Main initialiser. Call once from app.js.
 *
 * @param {Array}    cards           - Full card list
 * @param {Array}    topics          - Full topic list
 * @param {Function} onFilterChange  - Called with filtered cards array on any change
 */
export function initFilters(cards, topics, onFilterChange) {
  _cards = cards || [];
  _onFilterChange = onFilterChange;

  const emit = () => {
    if (_onFilterChange) {
      _onFilterChange(applyFilters(_cards));
    }
  };

  // --- Topic chips ---
  const topicFiltersEl = document.getElementById('topic-filters');
  if (topicFiltersEl) {
    const setTopic = (value) => {
      state.topic = value;
      refreshChips(topicFiltersEl, [], value);
      emit();
    };

    // "All" chip
    topicFiltersEl.appendChild(makeChip('All', '', state.topic, setTopic));

    // One chip per topic
    for (const topic of (topics || [])) {
      topicFiltersEl.appendChild(makeChip(topic.label, topic.id, state.topic, setTopic));
    }
  }

  // --- Round chips ---
  const roundFiltersEl = document.getElementById('round-filters');
  if (roundFiltersEl) {
    const setRound = (value) => {
      state.round = value;
      refreshChips(roundFiltersEl, [], value);
      emit();
    };

    // "All" chip
    roundFiltersEl.appendChild(makeChip('All', '', state.round, setRound));

    for (const round of ROUNDS) {
      // Capitalise label nicely
      const label = round
        .split('-')
        .map(w => w.charAt(0).toUpperCase() + w.slice(1))
        .join(' ');
      roundFiltersEl.appendChild(makeChip(label, round, state.round, setRound));
    }
  }

  // --- Search input ---
  const searchInput = document.getElementById('search-input');
  if (searchInput) {
    const handleSearch = debounce(() => {
      state.search = searchInput.value.trim();
      emit();
    }, 200);
    searchInput.addEventListener('input', handleSearch);
  }

  // --- Sort select ---
  const sortSelect = document.getElementById('sort-select');
  if (sortSelect) {
    sortSelect.value = state.sort;
    sortSelect.addEventListener('change', () => {
      state.sort = sortSelect.value;
      emit();
    });
  }

  // --- Confidence select ---
  const confidenceSelect = document.getElementById('confidence-select');
  if (confidenceSelect) {
    confidenceSelect.value = state.confidence;
    confidenceSelect.addEventListener('change', () => {
      state.confidence = confidenceSelect.value;
      emit();
    });
  }

  // --- Study queue button ---
  const studyQueueBtn = document.getElementById('study-queue-btn');
  const viewAllBtn = document.getElementById('view-all-btn');

  if (studyQueueBtn) {
    studyQueueBtn.addEventListener('click', () => {
      state.studyQueue = true;
      studyQueueBtn.classList.add('hidden');
      if (viewAllBtn) viewAllBtn.classList.remove('hidden');
      emit();
    });
  }

  if (viewAllBtn) {
    viewAllBtn.addEventListener('click', () => {
      resetState();

      // Sync controls back to their default values
      if (searchInput) searchInput.value = '';
      if (sortSelect) sortSelect.value = 'added-desc';
      if (confidenceSelect) confidenceSelect.value = '';

      // Reset chip active states
      if (topicFiltersEl) refreshChips(topicFiltersEl, [], '');
      if (roundFiltersEl) refreshChips(roundFiltersEl, [], '');

      viewAllBtn.classList.add('hidden');
      if (studyQueueBtn) studyQueueBtn.classList.remove('hidden');
      emit();
    });
  }
}
