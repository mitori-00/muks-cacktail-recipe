import { state, getRecord, PRIORITY_LABELS } from '../state.js';

function escapeHtml(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

const CHECK_SVG = `
  <svg class="check-icon" viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <circle cx="8" cy="8" r="6.5" stroke="currentColor" stroke-width="1.4"/>
    <path d="M5.2 8.2L7.1 10.1L11 6.1" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>
`;

const CHEVRON_SVG = `
  <svg class="etymology-chevron" width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <path d="M4 6L8 10L12 6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>
`;

export function buildCocktailCardHTML(ck, { forceOpenEtymology = false } = {}) {
  const rec = getRecord(ck.id);
  const bothDone = rec.recipe_memorized && rec.etymology_memorized;
  const isCardRevealed = state.revealedCards.has(ck.id);
  const isEtyOpen = forceOpenEtymology || state.openEtymologies.has(ck.id);
  const mode = state.recallMode;
  const showRevealBtn = mode !== 'all';

  const rowsHtml = ck.ingredients
    .map((ing, idx) => {
      const rowKey = `${ck.id}:${idx}`;
      const rowRevealed = isCardRevealed || state.revealedRows.has(rowKey);
      const maskQty = (mode === 'hide-qty' || mode === 'blind') && !rowRevealed;
      const maskItem = mode === 'blind' && !rowRevealed;

      return `
        <div class="ing-row" data-action="toggle-row" data-cocktail-id="${ck.id}" data-row-idx="${idx}">
          <span class="ing-item ${maskItem ? 'masked-item' : ''}">${escapeHtml(ing.item)}</span>
          <span class="ing-measure tabular ${maskQty ? 'masked-token' : ''}">
            <span>${escapeHtml(ing.qty)}</span>
            <span class="ing-uom">${escapeHtml(ing.uom)}</span>
          </span>
        </div>
      `;
    })
    .join('');

  const prioLabel = PRIORITY_LABELS[rec.priority] || '중요도';

  return `
    <article class="cocktail-card ${bothDone ? 'both-done' : ''}" data-cocktail-id="${ck.id}">
      <div class="card-top">
        <div class="card-badges">
          <span class="card-num tabular">${String(ck.index).padStart(2, '0')}</span>
          <span class="base-pill">${escapeHtml(ck.base)}</span>
        </div>
        <button
          type="button"
          class="prio-pill"
          data-action="cycle-priority"
          data-cocktail-id="${ck.id}"
          data-priority="${rec.priority}"
          aria-label="중요도 변경 (현재: ${prioLabel})"
        >
          <span class="prio-dot"></span>
          <span>${rec.priority === 'none' ? '중요도' : `중요도 · ${prioLabel}`}</span>
        </button>
      </div>

      <div class="card-title-block">
        <h2 class="card-title">${escapeHtml(ck.name)}</h2>
        <p class="card-title-kr">${escapeHtml(ck.nameKr)} · ${ck.ingredients.length}가지 재료</p>
      </div>

      <div class="recipe-box">
        <div class="recipe-header">
          <span>Recipe · Quantity</span>
          ${
            showRevealBtn
              ? `<button type="button" class="reveal-all-btn" data-action="toggle-card-reveal" data-cocktail-id="${ck.id}">
                  ${isCardRevealed ? '다시 가리기' : '정답 보기'}
                </button>`
              : `<span>${ck.ingredients.length} items</span>`
          }
        </div>
        ${rowsHtml}
      </div>

      <div class="etymology-box ${isEtyOpen ? 'open' : ''}">
        <button
          type="button"
          class="etymology-toggle"
          data-action="toggle-etymology"
          data-cocktail-id="${ck.id}"
          aria-expanded="${isEtyOpen}"
        >
          <span class="etymology-toggle-left">
            <span>어원 &amp; 탄생 배경</span>
          </span>
          ${CHEVRON_SVG}
        </button>
        <div class="etymology-body">
          <div class="etymology-meta">
            <span class="ety-tag">${escapeHtml(ck.etymology.era)}</span>
            <span class="ety-tag">${escapeHtml(ck.etymology.origin)}</span>
          </div>
          <p class="etymology-story">${escapeHtml(ck.etymology.story)}</p>
        </div>
      </div>

      <div class="card-actions">
        <button
          type="button"
          class="memo-btn ${rec.recipe_memorized ? 'checked-recipe' : ''}"
          data-action="toggle-recipe-memo"
          data-cocktail-id="${ck.id}"
          aria-pressed="${rec.recipe_memorized}"
        >
          ${CHECK_SVG}
          <span>${rec.recipe_memorized ? '레시피 완료' : '레시피 암기'}</span>
        </button>
        <button
          type="button"
          class="memo-btn ${rec.etymology_memorized ? 'checked-etymology' : ''}"
          data-action="toggle-ety-memo"
          data-cocktail-id="${ck.id}"
          aria-pressed="${rec.etymology_memorized}"
        >
          ${CHECK_SVG}
          <span>${rec.etymology_memorized ? '어원 완료' : '어원 암기'}</span>
        </button>
      </div>
    </article>
  `;
}

export function renderCardList(container, cocktails) {
  if (!cocktails.length) {
    container.innerHTML = `
      <div class="empty-state">
        <p class="empty-title">조건에 맞는 칵테일이 없어요</p>
        <p class="empty-sub">검색어나 중요도·암기 필터를 초기화해 보세요.</p>
      </div>
    `;
    return;
  }

  container.innerHTML = cocktails.map((ck) => buildCocktailCardHTML(ck)).join('');
}
