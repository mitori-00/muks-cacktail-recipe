import { state } from '../state.js';
import { buildCocktailCardHTML } from './cardRenderer.js';

export function renderFlashcardView(container, cocktails) {
  if (!cocktails.length) {
    container.innerHTML = `
      <div class="empty-state">
        <p class="empty-title">학습할 칵테일이 없어요</p>
        <p class="empty-sub">필터를 조정하면 플래시카드 학습을 시작할 수 있어요.</p>
      </div>
    `;
    return;
  }

  if (state.flashcardIndex >= cocktails.length) {
    state.flashcardIndex = 0;
  }
  if (state.flashcardIndex < 0) {
    state.flashcardIndex = cocktails.length - 1;
  }

  const current = cocktails[state.flashcardIndex];

  container.innerHTML = `
    <div class="fc-topbar">
      <span class="tabular"><strong>${state.flashcardIndex + 1}</strong> / ${cocktails.length}</span>
      <button type="button" class="fc-shuffle-btn" data-action="fc-shuffle">
        <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path d="M2 4.5H5L10.5 11.5H14M14 11.5L12 9.5M14 11.5L12 13.5M2 11.5H5L6.8 9.2M14 4.5H10.5L9.2 6.2M14 4.5L12 2.5M14 4.5L12 6.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
        <span>셔플</span>
      </button>
    </div>

    <div class="fc-card-wrap" id="fcSwipeArea">
      ${buildCocktailCardHTML(current)}
    </div>

    <div class="fc-nav">
      <button type="button" class="fc-nav-btn" data-action="fc-prev">← 이전 카드</button>
      <button type="button" class="fc-nav-btn primary" data-action="fc-next">다음 카드 →</button>
    </div>
    <p class="fc-hint">카드를 좌우로 스와이프하거나 버튼을 눌러 이동하세요</p>
  `;
}

export function bindFlashcardSwipe(container, onPrev, onNext) {
  let startX = 0;
  let startY = 0;

  container.addEventListener(
    'touchstart',
    (e) => {
      if (!e.touches.length) return;
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
    },
    { passive: true }
  );

  container.addEventListener(
    'touchend',
    (e) => {
      if (!e.changedTouches.length) return;
      const dx = e.changedTouches[0].clientX - startX;
      const dy = e.changedTouches[0].clientY - startY;
      if (Math.abs(dx) > 54 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        if (dx < 0) onNext();
        else onPrev();
      }
    },
    { passive: true }
  );
}
