import { getReviewState, setCardReview, exportReviewState, importReviewState } from './review.js';
import { renderCards } from './render.js';
import { initFilters, setReviewStateRef } from './filter.js';
import { initReviewModal } from './render-modal.js';

async function main() {
  // 1. Fetch data
  const [cards, topics] = await Promise.all([
    fetch('data/cards.json').then(r => r.json()),
    fetch('data/topics.json').then(r => r.json())
  ]);

  // 2. Get review state
  let reviewState = getReviewState();

  // 3. Initial render
  renderCards(cards, topics, reviewState);

  // 4. Init filters — on any filter change, re-render with filtered cards
  initFilters(cards, topics, (filteredCards) => {
    renderCards(filteredCards, topics, reviewState);
  });

  // 5. Init review modal
  initReviewModal((cardId, { confidence, notes }) => {
    setCardReview(cardId, { confidence, notes });
    reviewState = getReviewState();
    setReviewStateRef(reviewState);
    document.getElementById('search-input').dispatchEvent(new Event('input'));
  });

  // 6. Make whole card clickable — navigate to detail page unless clicking a link or button
  document.getElementById('app').addEventListener('click', (e) => {
    if (e.target.closest('a, button')) return;
    const card = e.target.closest('.card');
    if (!card || !card.dataset.id) return;
    window.location.href = `card.html?id=${encodeURIComponent(card.dataset.id)}`;
  });
}

main().catch(console.error);
