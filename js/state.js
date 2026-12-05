import { COCKTAILS } from './data/cocktails.js';

const DEFAULT_RECORD = Object.freeze({
  recipe_memorized: false,
  etymology_memorized: false,
  priority: 'none'
});

export const PRIORITY_ORDER = ['none', 'high', 'medium', 'low'];

export const PRIORITY_LABELS = {
  none: '중요도',
  high: '높음',
  medium: '중간',
  low: '낮음'
};

export const state = {
  user: null,
  progress: {}, // { [cocktailId]: { recipe_memorized, etymology_memorized, priority } }
  filters: {
    search: '',
    priority: 'all', // all | high | medium | low | none
    memo: 'all', // all | recipe-todo | recipe-done | ety-todo | ety-done | all-done
    base: 'all'
  },
  recallMode: 'all', // all | hide-qty | blind
  viewMode: 'list', // list | flashcard
  flashcardIndex: 0,
  flashcardOrder: null, // optional shuffled array of cocktail ids
  revealedRows: new Set(), // `${cocktailId}:${rowIdx}`
  revealedCards: new Set(), // cocktailId
  openEtymologies: new Set() // cocktailId
};

export function getRecord(cocktailId) {
  return state.progress[cocktailId] || { ...DEFAULT_RECORD };
}

export function setRecordLocal(cocktailId, patch) {
  const prev = getRecord(cocktailId);
  const next = { ...prev, ...patch };
  state.progress[cocktailId] = next;
  return next;
}

export function nextPriority(current) {
  const idx = PRIORITY_ORDER.indexOf(current || 'none');
  return PRIORITY_ORDER[(idx + 1) % PRIORITY_ORDER.length];
}

export function getFilteredCocktails() {
  const q = state.filters.search.trim().toLowerCase();
  const { priority, memo, base } = state.filters;

  const list = COCKTAILS.filter((ck) => {
    const rec = getRecord(ck.id);

    if (priority !== 'all' && rec.priority !== priority) return false;
    if (base !== 'all' && ck.base !== base) return false;

    if (memo === 'recipe-todo' && rec.recipe_memorized) return false;
    if (memo === 'recipe-done' && !rec.recipe_memorized) return false;
    if (memo === 'ety-todo' && rec.etymology_memorized) return false;
    if (memo === 'ety-done' && !rec.etymology_memorized) return false;
    if (memo === 'all-done' && !(rec.recipe_memorized && rec.etymology_memorized)) return false;

    if (q) {
      const hitName = ck.name.toLowerCase().includes(q) || ck.nameKr.toLowerCase().includes(q);
      const hitIng = ck.ingredients.some((i) => i.item.toLowerCase().includes(q));
      const hitBase = ck.base.toLowerCase().includes(q);
      if (!hitName && !hitIng && !hitBase) return false;
    }

    return true;
  });

  if (state.viewMode === 'flashcard' && Array.isArray(state.flashcardOrder)) {
    const orderMap = new Map(state.flashcardOrder.map((id, i) => [id, i]));
    list.sort((a, b) => (orderMap.get(a.id) ?? 999) - (orderMap.get(b.id) ?? 999));
  }

  return list;
}

export function getStats() {
  const total = COCKTAILS.length;
  let recipeDone = 0;
  let etyDone = 0;
  for (const ck of COCKTAILS) {
    const rec = getRecord(ck.id);
    if (rec.recipe_memorized) recipeDone++;
    if (rec.etymology_memorized) etyDone++;
  }
  return {
    total,
    recipeDone,
    etyDone,
    recipePct: Math.round((recipeDone / total) * 100),
    etyPct: Math.round((etyDone / total) * 100)
  };
}

export function hasActiveFilters() {
  const f = state.filters;
  return Boolean(f.search.trim() || f.priority !== 'all' || f.memo !== 'all' || f.base !== 'all');
}

export function resetFilters() {
  state.filters.search = '';
  state.filters.priority = 'all';
  state.filters.memo = 'all';
  state.filters.base = 'all';
  state.flashcardIndex = 0;
}

export function clearRevealState() {
  state.revealedRows.clear();
  state.revealedCards.clear();
}
