import { getSupabaseConfig, isSupabaseConfigured } from '../config.js';

const LOCAL_PROGRESS_KEY = 'jj_guest_progress_v1';
const SESSION_KEY = 'jj_supabase_session_v1';

let authListener = null;
let currentSession = null;

function readStoredSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeStoredSession(session) {
  currentSession = session;
  try {
    if (session) {
      localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    } else {
      localStorage.removeItem(SESSION_KEY);
    }
  } catch {
    // ignore storage quota errors
  }
}

function getBaseUrl() {
  const { url } = getSupabaseConfig();
  return url.replace(/\/+$/, '');
}

function buildHeaders(extra = {}) {
  const { anonKey } = getSupabaseConfig();
  const token = currentSession?.access_token || anonKey;
  return {
    apikey: anonKey,
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
    ...extra
  };
}

async function refreshSessionIfNeeded() {
  if (!currentSession?.refresh_token || !isSupabaseConfigured()) return currentSession;
  const nowSec = Math.floor(Date.now() / 1000);
  if (currentSession.expires_at && currentSession.expires_at - nowSec > 60) {
    return currentSession;
  }

  try {
    const res = await fetch(`${getBaseUrl()}/auth/v1/token?grant_type=refresh_token`, {
      method: 'POST',
      headers: {
        apikey: getSupabaseConfig().anonKey,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ refresh_token: currentSession.refresh_token })
    });
    if (!res.ok) {
      writeStoredSession(null);
      return null;
    }
    const data = await res.json();
    const updated = {
      access_token: data.access_token,
      refresh_token: data.refresh_token,
      expires_at: data.expires_at || Math.floor(Date.now() / 1000) + (data.expires_in || 3600),
      user: data.user
    };
    writeStoredSession(updated);
    return updated;
  } catch {
    return currentSession;
  }
}

export function resetSupabaseClient() {
  currentSession = readStoredSession();
}

export async function initAuth(onAuthChange) {
  authListener = onAuthChange;
  if (!isSupabaseConfigured()) {
    currentSession = null;
    onAuthChange(null);
    return;
  }

  currentSession = readStoredSession();
  if (currentSession) {
    currentSession = await refreshSessionIfNeeded();
  }
  onAuthChange(currentSession?.user ?? null);
}

export async function signInWithEmail(email, password) {
  if (!isSupabaseConfigured()) {
    return { data: null, error: new Error('Supabase URL과 Anon Key가 설정되지 않았습니다.') };
  }
  try {
    const res = await fetch(`${getBaseUrl()}/auth/v1/token?grant_type=password`, {
      method: 'POST',
      headers: {
        apikey: getSupabaseConfig().anonKey,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ email, password })
    });
    const data = await res.json();
    if (!res.ok) {
      return {
        data: null,
        error: new Error(data.error_description || data.msg || data.message || '로그인에 실패했습니다.')
      };
    }
    const session = {
      access_token: data.access_token,
      refresh_token: data.refresh_token,
      expires_at: data.expires_at || Math.floor(Date.now() / 1000) + (data.expires_in || 3600),
      user: data.user
    };
    writeStoredSession(session);
    authListener?.(session.user);
    return { data: { session, user: session.user }, error: null };
  } catch (err) {
    return { data: null, error: err };
  }
}

export async function signUpWithEmail(email, password) {
  if (!isSupabaseConfigured()) {
    return { data: null, error: new Error('Supabase URL과 Anon Key가 설정되지 않았습니다.') };
  }
  try {
    const res = await fetch(`${getBaseUrl()}/auth/v1/signup`, {
      method: 'POST',
      headers: {
        apikey: getSupabaseConfig().anonKey,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ email, password })
    });
    const data = await res.json();
    if (!res.ok) {
      return {
        data: null,
        error: new Error(data.error_description || data.msg || data.message || '회원가입에 실패했습니다.')
      };
    }

    if (data.access_token && data.user) {
      const session = {
        access_token: data.access_token,
        refresh_token: data.refresh_token,
        expires_at: data.expires_at || Math.floor(Date.now() / 1000) + (data.expires_in || 3600),
        user: data.user
      };
      writeStoredSession(session);
      authListener?.(session.user);
      return { data: { session, user: session.user }, error: null };
    }

    return { data: { session: null, user: data.user || null }, error: null };
  } catch (err) {
    return { data: null, error: err };
  }
}

export async function signOut() {
  if (isSupabaseConfigured() && currentSession?.access_token) {
    try {
      await fetch(`${getBaseUrl()}/auth/v1/logout`, {
        method: 'POST',
        headers: buildHeaders()
      });
    } catch {
      // ignore network error on signout
    }
  }
  writeStoredSession(null);
  authListener?.(null);
  return { error: null };
}

export function loadLocalProgress() {
  try {
    const raw = localStorage.getItem(LOCAL_PROGRESS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function saveLocalProgress(progressMap) {
  try {
    localStorage.setItem(LOCAL_PROGRESS_KEY, JSON.stringify(progressMap));
  } catch {
    // ignore quota error
  }
}

export async function fetchUserProgress(user) {
  if (!user || !isSupabaseConfigured()) {
    return loadLocalProgress();
  }

  await refreshSessionIfNeeded();
  try {
    const query = `select=cocktail_id,recipe_memorized,etymology_memorized,priority&user_id=eq.${encodeURIComponent(user.id)}`;
    const res = await fetch(`${getBaseUrl()}/rest/v1/user_cocktail_progress?${query}`, {
      method: 'GET',
      headers: buildHeaders()
    });
    if (!res.ok) {
      console.error('[JJ] fetchUserProgress HTTP', res.status);
      return {};
    }
    const rows = await res.json();
    const map = {};
    for (const row of rows || []) {
      map[row.cocktail_id] = {
        recipe_memorized: Boolean(row.recipe_memorized),
        etymology_memorized: Boolean(row.etymology_memorized),
        priority: row.priority || 'none'
      };
    }
    return map;
  } catch (err) {
    console.error('[JJ] fetchUserProgress error:', err);
    return {};
  }
}

export async function upsertCocktailProgress(user, cocktailId, record) {
  if (!user || !isSupabaseConfigured()) {
    const current = loadLocalProgress();
    current[cocktailId] = record;
    saveLocalProgress(current);
    return { synced: false, error: null };
  }

  await refreshSessionIfNeeded();
  const payload = {
    user_id: user.id,
    cocktail_id: cocktailId,
    recipe_memorized: Boolean(record.recipe_memorized),
    etymology_memorized: Boolean(record.etymology_memorized),
    priority: record.priority || 'none'
  };

  try {
    const res = await fetch(
      `${getBaseUrl()}/rest/v1/user_cocktail_progress?on_conflict=user_id,cocktail_id`,
      {
        method: 'POST',
        headers: buildHeaders({
          Prefer: 'resolution=merge-duplicates,return=minimal'
        }),
        body: JSON.stringify(payload)
      }
    );
    if (!res.ok) {
      const errText = await res.text();
      return { synced: false, error: new Error(errText || `HTTP ${res.status}`) };
    }
    return { synced: true, error: null };
  } catch (error) {
    return { synced: false, error };
  }
}

export { isSupabaseConfigured };
