// localStorage key
const STORAGE_KEY = 'ccv_review';

export function getReviewState() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
  } catch {
    return {};
  }
}

export function getCardReview(cardId) {
  return getReviewState()[cardId] || null;
}

export function setCardReview(cardId, { confidence, notes }) {
  const state = getReviewState();
  state[cardId] = {
    last_reviewed: new Date().toISOString().split('T')[0],
    confidence,
    notes: notes || ''
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  return state[cardId];
}

export function exportReviewState() {
  const state = getReviewState();
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'ccv-review-state.json';
  a.click();
  URL.revokeObjectURL(url);
}

export function importReviewState(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const state = JSON.parse(e.target.result);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        resolve(state);
      } catch {
        reject(new Error('Invalid JSON file'));
      }
    };
    reader.readAsText(file);
  });
}
