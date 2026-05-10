/**
 * Format an ISO date string "YYYY-MM-DD" as "Mon D" (e.g. "May 9").
 * Uses UTC to avoid timezone-shifted day values.
 */
function formatDate(isoDate) {
  if (!isoDate) return '';
  const [year, month, day] = isoDate.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC'
  }).format(date);
}

/**
 * Return the CSS class and tooltip title for a card's review confidence.
 */
function confidenceInfo(review) {
  if (!review) {
    return { cls: 'unreviewed', title: 'Not yet reviewed' };
  }
  switch (review.confidence) {
    case 'shaky':
      return { cls: 'shaky', title: 'Shaky — needs work' };
    case 'solid':
      return { cls: 'solid', title: 'Solid' };
    case 'can-teach':
      return { cls: 'can-teach', title: 'Can teach' };
    default:
      return { cls: 'unreviewed', title: 'Not yet reviewed' };
  }
}

/**
 * Build the star string for a difficulty level (1-5).
 * E.g. difficulty 3 → "★★★☆☆"
 */
function difficultyStars(difficulty) {
  const n = Math.max(1, Math.min(5, difficulty || 1));
  return '★'.repeat(n) + '☆'.repeat(5 - n);
}

/**
 * Build the HTML string for a single card article element.
 */
function buildCardHTML(card, review) {
  const { cls: confidenceCls, title: confidenceTitle } = confidenceInfo(review);

  const tagsHTML = (card.tags || [])
    .map(t => `<span class="tag">${escapeHTML(t)}</span>`)
    .join('');

  const sourcesHTML = (card.sources || [])
    .map(s =>
      `<a href="${escapeAttr(s.url)}" class="source-link" target="_blank" rel="noopener">${escapeHTML(s.label)} <span class="source-kind-badge">${escapeHTML(s.kind)}</span></a>`
    )
    .join('');

  const labLinkHTML = card.internal_lab
    ? `<a href="${escapeAttr(card.internal_lab)}" class="lab-link">Open interactive</a>`
    : '';

  const roundBadgesHTML = (card.rounds || [])
    .map(r => `<span class="round-badge">${escapeHTML(r)}</span>`)
    .join('');

  const reviewBtnText = review
    ? `Reviewed ${formatDate(review.last_reviewed)}`
    : 'Mark reviewed';

  return `
<article
  class="card"
  data-id="${escapeAttr(card.id)}"
  data-type="${escapeAttr(card.type)}"
  data-topic="${escapeAttr(card.topic)}"
  data-tags="${escapeAttr((card.tags || []).join(','))}"
  data-rounds="${escapeAttr((card.rounds || []).join(','))}"
  data-difficulty="${escapeAttr(String(card.difficulty))}">
  <div class="card-header">
    <h3 class="card-title"><a href="card.html?id=${escapeAttr(card.id)}" class="card-title-link">${escapeHTML(card.title)}</a></h3>
    <div class="card-meta">
      <span class="type-badge" data-type="${escapeAttr(card.type)}">${escapeHTML(card.type)}</span>
      <span class="difficulty-badge" title="Difficulty ${escapeAttr(String(card.difficulty))}/5">${difficultyStars(card.difficulty)}</span>
      <span class="confidence-dot ${confidenceCls}" title="${escapeAttr(confidenceTitle)}"></span>
    </div>
  </div>
  <p class="card-takeaway">${escapeHTML(card.takeaway)}</p>
  <div class="card-tags">${tagsHTML}</div>
  <div class="card-sources">${sourcesHTML}</div>
  ${labLinkHTML}
  <div class="card-footer">
    <div class="round-badges">${roundBadgesHTML}</div>
    <button class="review-btn" data-id="${escapeAttr(card.id)}">${escapeHTML(reviewBtnText)}</button>
  </div>
</article>`.trim();
}

/**
 * Escape a string for safe insertion as HTML text content.
 */
function escapeHTML(str) {
  if (str == null) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Escape a string for safe insertion inside an HTML attribute value.
 * Uses the same replacements as escapeHTML since attributes are double-quoted.
 */
function escapeAttr(str) {
  return escapeHTML(str);
}

/**
 * Render filtered cards into #app, grouped by topic.
 * Shows #empty-state when no cards match.
 *
 * @param {Array}  cards        - Filtered card objects to display
 * @param {Array}  topics       - Full topics array (preserves group order)
 * @param {Object} reviewState  - Map of cardId -> review object
 */
export function renderCards(cards, topics, reviewState) {
  const appEl = document.getElementById('app');
  const emptyEl = document.getElementById('empty-state');

  if (!appEl) return;

  // Index cards by topic for O(1) lookup
  const cardsByTopic = new Map();
  for (const card of cards) {
    if (!cardsByTopic.has(card.topic)) {
      cardsByTopic.set(card.topic, []);
    }
    cardsByTopic.get(card.topic).push(card);
  }

  let sectionsHTML = '';
  let totalRendered = 0;

  for (const topic of (topics || [])) {
    const topicCards = cardsByTopic.get(topic.id) || [];
    if (topicCards.length === 0) continue;

    totalRendered += topicCards.length;

    const cardsHTML = topicCards
      .map(card => buildCardHTML(card, reviewState[card.id] || null))
      .join('\n');

    sectionsHTML += `
<section class="topic-group" data-topic="${escapeAttr(topic.id)}">
  <h2 class="topic-group-header">${escapeHTML(topic.label)} <span class="card-count">${topicCards.length}</span></h2>
  <div class="card-grid">
    ${cardsHTML}
  </div>
</section>`.trim() + '\n';
  }

  appEl.innerHTML = sectionsHTML;

  // Toggle empty state
  if (emptyEl) {
    if (totalRendered === 0) {
      emptyEl.classList.remove('hidden');
    } else {
      emptyEl.classList.add('hidden');
    }
  }
}
