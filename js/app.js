import { COCKTAILS, BASE_SPIRITS } from './data/cocktails.js';
import {
  state,
  getRecord,
  setRecordLocal,
  nextPriority,
  PRIORITY_LABELS,
  getFilteredCocktails,
  getStats,
  hasActiveFilters,
  resetFilters,
  clearRevealState
} from './state.js';
import {
  initAuth,
  fetchUserProgress,
  upsertCocktailProgress
} from './services/supabase.js';
import { renderCardList } from './ui/cardRenderer.js';
import { renderFlashcardView, bindFlashcardSwipe } from './ui/flashcard.js';
import { createAuthModal } from './ui/authModal.js';

const els = {
  accountBtn: document.getElementById('accountBtn'),
  accountLabel: document.getElementById('accountLabel'),
  recipeStatCount: document.getElementById('recipeStatCount'),
  recipeStatBar: document.getElementById('recipeStatBar'),
  etyStatCount: document.getElementById('etyStatCount'),
  etyStatBar: document.getElementById('etyStatBar'),
  searchInput: document.getElementById('searchInput'),
  searchClear: document.getElementById('searchClear'),
  recallSegment: document.getElementById('recallSegment'),
  priorityRail: document.getElementById('priorityRail'),
  memoRail: document.getElementById('memoRail'),
  baseRail: document.getElementById('baseRail'),
  resultCount: document.getElementById('resultCount'),
  resetFiltersBtn: document.getElementById('resetFiltersBtn'),
  cardList: document.getElementById('cardList'),
  flashcardStage: document.getElementById('flashcardStage'),
  bottomDock: document.getElementById('bottomDock'),
  toast: document.getElementById('toast')
};

let toastTimer = null;
function showToast(message) {
  els.toast.textContent = message;
  els.toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    els.toast.classList.remove('show');
  }, 2000);
}

function renderBaseChips() {
  els.baseRail.innerHTML = BASE_SPIRITS.map(
    (b) => `
      <button
        type="button"
        class="chip ${state.filters.base === b.id ? 'active' : ''}"
        data-base-filter="${b.id}"
      >${b.label}</button>
    `
  ).join('');
}

function renderStats() {
  const s = getStats();
  els.recipeStatCount.innerHTML = `${s.recipeDone}<span> / ${s.total} (${s.recipePct}%)</span>`;
  els.recipeStatBar.style.width = `${s.recipePct}%`;

  els.etyStatCount.innerHTML = `${s.etyDone}<span> / ${s.total} (${s.etyPct}%)</span>`;
  els.etyStatBar.style.width = `${s.etyPct}%`;
}

function renderAccountButton() {
  if (state.user) {
    els.accountBtn.classList.add('signed-in');
    els.accountLabel.textContent = state.user.email.split('@')[0];
  } else {
    els.accountBtn.classList.remove('signed-in');
    els.accountLabel.textContent = '로그인';
  }
}

function syncFilterUI() {
  els.searchInput.value = state.filters.search;
  els.searchClear.classList.toggle('hidden', !state.filters.search);

  els.recallSegment.querySelectorAll('[data-recall]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.recall === state.recallMode);
  });

  els.priorityRail.querySelectorAll('[data-priority-filter]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.priorityFilter === state.filters.priority);
  });

  els.memoRail.querySelectorAll('[data-memo-filter]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.memoFilter === state.filters.memo);
  });

  els.baseRail.querySelectorAll('[data-base-filter]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.baseFilter === state.filters.base);
  });

  els.bottomDock.querySelectorAll('[data-view]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.view === state.viewMode);
  });
}

function renderMain() {
  const filtered = getFilteredCocktails();
  renderStats();
  syncFilterUI();

  els.resultCount.textContent = `총 ${filtered.length}개 레시피`;
  els.resetFiltersBtn.classList.toggle('hidden', !hasActiveFilters());

  if (state.viewMode === 'list') {
    els.cardList.classList.remove('hidden');
    els.flashcardStage.classList.add('hidden');
    renderCardList(els.cardList, filtered);
  } else {
    els.cardList.classList.add('hidden');
    els.flashcardStage.classList.remove('hidden');
    renderFlashcardView(els.flashcardStage, filtered);
  }
}

async function persistRecord(cocktailId, patch, toastText) {
  const next = setRecordLocal(cocktailId, patch);
  renderMain();
  if (toastText) showToast(toastText);

  const { error } = await upsertCocktailProgress(state.user, cocktailId, next);
  if (error) {
    showToast('DB 저장에 실패했습니다. 네트워크를 확인하세요.');
  }
}

async function handleCardInteraction(e) {
  const target = e.target.closest('[data-action]');
  if (!target) return;

  const action = target.dataset.action;
  const cocktailId = target.dataset.cocktailId;

  if (action === 'toggle-row') {
    if (state.recallMode === 'all') return;
    const key = `${cocktailId}:${target.dataset.rowIdx}`;
    if (state.revealedRows.has(key)) {
      state.revealedRows.delete(key);
    } else {
      state.revealedRows.add(key);
    }
    renderMain();
    return;
  }

  if (action === 'toggle-card-reveal') {
    if (state.revealedCards.has(cocktailId)) {
      state.revealedCards.delete(cocktailId);
      // also clear individual revealed rows for this card
      for (const k of Array.from(state.revealedRows)) {
        if (k.startsWith(`${cocktailId}:`)) state.revealedRows.delete(k);
      }
    } else {
      state.revealedCards.add(cocktailId);
    }
    renderMain();
    return;
  }

  if (action === 'toggle-etymology') {
    if (state.openEtymologies.has(cocktailId)) {
      state.openEtymologies.delete(cocktailId);
    } else {
      state.openEtymologies.add(cocktailId);
    }
    renderMain();
    return;
  }

  if (action === 'cycle-priority') {
    const prev = getRecord(cocktailId).priority;
    const next = nextPriority(prev);
    const label = next === 'none' ? '중요도 해제' : `중요도: ${PRIORITY_LABELS[next]}`;
    await persistRecord(cocktailId, { priority: next }, label);
    return;
  }

  if (action === 'toggle-recipe-memo') {
    const nextVal = !getRecord(cocktailId).recipe_memorized;
    await persistRecord(
      cocktailId,
      { recipe_memorized: nextVal },
      nextVal ? '레시피 암기 완료 ✓' : '레시피 암기 해제'
    );
    return;
  }

  if (action === 'toggle-ety-memo') {
    const nextVal = !getRecord(cocktailId).etymology_memorized;
    await persistRecord(
      cocktailId,
      { etymology_memorized: nextVal },
      nextVal ? '어원 암기 완료 ✓' : '어원 암기 해제'
    );
    return;
  }

  if (action === 'fc-prev') {
    state.flashcardIndex -= 1;
    renderMain();
    return;
  }

  if (action === 'fc-next') {
    state.flashcardIndex += 1;
    renderMain();
    return;
  }

  if (action === 'fc-shuffle') {
    const ids = COCKTAILS.map((c) => c.id);
    for (let i = ids.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }
    state.flashcardOrder = ids;
    state.flashcardIndex = 0;
    clearRevealState();
    showToast('카드 순서를 섞었습니다');
    renderMain();
  }
}

async function handleAuthChange(user) {
  state.user = user;
  renderAccountButton();
  state.progress = await fetchUserProgress(user);
  renderMain();
}

const authModal = createAuthModal({
  onAuthSuccess: () => {},
  onConfigReload: () => {
    initAuth(handleAuthChange);
  },
  showToast
});

function bindEvents() {
  els.accountBtn.addEventListener('click', () => authModal.open(state.user));

  els.searchInput.addEventListener('input', (e) => {
    state.filters.search = e.target.value;
    state.flashcardIndex = 0;
    renderMain();
  });

  els.searchClear.addEventListener('click', () => {
    state.filters.search = '';
    state.flashcardIndex = 0;
    renderMain();
    els.searchInput.focus();
  });

  els.recallSegment.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-recall]');
    if (!btn) return;
    state.recallMode = btn.dataset.recall;
    clearRevealState();
    renderMain();
  });

  els.priorityRail.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-priority-filter]');
    if (!btn) return;
    state.filters.priority = btn.dataset.priorityFilter;
    state.flashcardIndex = 0;
    renderMain();
  });

  els.memoRail.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-memo-filter]');
    if (!btn) return;
    state.filters.memo = btn.dataset.memoFilter;
    state.flashcardIndex = 0;
    renderMain();
  });

  els.baseRail.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-base-filter]');
    if (!btn) return;
    state.filters.base = btn.dataset.baseFilter;
    state.flashcardIndex = 0;
    renderMain();
  });

  els.resetFiltersBtn.addEventListener('click', () => {
    resetFilters();
    renderMain();
  });

  els.bottomDock.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-view]');
    if (!btn) return;
    state.viewMode = btn.dataset.view;
    renderMain();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  els.cardList.addEventListener('click', handleCardInteraction);
  els.flashcardStage.addEventListener('click', handleCardInteraction);

  bindFlashcardSwipe(
    els.flashcardStage,
    () => {
      state.flashcardIndex -= 1;
      renderMain();
    },
    () => {
      state.flashcardIndex += 1;
      renderMain();
    }
  );
}

// Bootstrap
renderBaseChips();
bindEvents();
initAuth(handleAuthChange);
