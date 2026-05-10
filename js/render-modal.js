/**
 * render-modal.js — Handles the "Mark reviewed" confidence modal.
 */

// Map confidence values to a highlight colour for the selected state.
const CONFIDENCE_COLORS = {
  shaky: '#f59e0b',      // amber
  solid: '#3b82f6',      // blue
  'can-teach': '#10b981' // emerald
};

/**
 * Build and attach the review modal for a given card id.
 * Returns the overlay element.
 */
function createModal(cardId, onSave) {
  const overlay = document.createElement('div');
  overlay.className = 'review-modal-overlay';

  overlay.innerHTML = `
<div class="review-modal">
  <h3>How well do you know this?</h3>
  <div class="confidence-options">
    <button class="confidence-btn shaky" data-value="shaky">Shaky</button>
    <button class="confidence-btn solid" data-value="solid">Solid</button>
    <button class="confidence-btn can-teach" data-value="can-teach">Can teach</button>
  </div>
  <textarea class="review-notes" placeholder="Optional notes (stored locally)..." rows="3"></textarea>
  <div class="modal-actions">
    <button class="btn-secondary" id="modal-cancel">Cancel</button>
    <button class="btn-primary" id="modal-save" disabled>Save</button>
  </div>
</div>`.trim();

  document.body.appendChild(overlay);

  const modal = overlay.querySelector('.review-modal');
  const confidenceBtns = overlay.querySelectorAll('.confidence-btn');
  const notesEl = overlay.querySelector('.review-notes');
  const saveBtn = overlay.querySelector('#modal-save');
  const cancelBtn = overlay.querySelector('#modal-cancel');

  let selectedConfidence = null;

  /** Remove the modal from DOM and clean up keyboard listener. */
  function closeModal() {
    overlay.remove();
    document.removeEventListener('keydown', onKeyDown);
  }

  /** Select a confidence level, update button styles. */
  function selectConfidence(value) {
    selectedConfidence = value;
    confidenceBtns.forEach(btn => {
      if (btn.dataset.value === value) {
        btn.classList.add('selected');
        btn.style.borderColor = CONFIDENCE_COLORS[value] || '';
        btn.style.color = CONFIDENCE_COLORS[value] || '';
      } else {
        btn.classList.remove('selected');
        btn.style.borderColor = '';
        btn.style.color = '';
      }
    });
    saveBtn.disabled = false;
  }

  // Confidence button clicks
  confidenceBtns.forEach(btn => {
    btn.addEventListener('click', () => selectConfidence(btn.dataset.value));
  });

  // Save
  saveBtn.addEventListener('click', () => {
    if (!selectedConfidence) return;
    onSave(cardId, {
      confidence: selectedConfidence,
      notes: notesEl.value.trim()
    });
    closeModal();
  });

  // Cancel button
  cancelBtn.addEventListener('click', closeModal);

  // Click on overlay background (but not modal itself)
  overlay.addEventListener('click', (e) => {
    if (!modal.contains(e.target)) {
      closeModal();
    }
  });

  // Keyboard: Escape closes, Enter saves if confidence selected
  function onKeyDown(e) {
    if (e.key === 'Escape') {
      closeModal();
    } else if (e.key === 'Enter' && !e.shiftKey && selectedConfidence) {
      // Allow Enter in textarea to behave normally; only save from buttons
      if (document.activeElement !== notesEl) {
        e.preventDefault();
        onSave(cardId, {
          confidence: selectedConfidence,
          notes: notesEl.value.trim()
        });
        closeModal();
      }
    }
  }
  document.addEventListener('keydown', onKeyDown);

  return overlay;
}

/**
 * Initialise review modal using event delegation on #app.
 * Must be called once from app.js.
 *
 * @param {Function} onSave  - Called with (cardId, { confidence, notes }) on save
 */
export function initReviewModal(onSave) {
  const appEl = document.getElementById('app');
  if (!appEl) return;

  appEl.addEventListener('click', (e) => {
    // Walk up from click target to find a .review-btn
    const btn = e.target.closest('.review-btn');
    if (!btn) return;

    const cardId = btn.dataset.id;
    if (!cardId) return;

    // Prevent duplicate modals
    if (document.querySelector('.review-modal-overlay')) return;

    createModal(cardId, onSave);
  });
}
