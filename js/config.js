// Supabase 프로젝트 설정
// GitHub Pages 배포 전, Supabase Dashboard > Project Settings > API에서
// Project URL과 anon public key를 아래에 입력하세요.
// (비워두면 로컬 미리보기 모드로 동작하며, 계정 모달에서도 임시 키 입력이 가능합니다.)

export const SUPABASE_CONFIG = {
  url: '',
  anonKey: ''
};

const STORAGE_CFG_KEY = 'jj_supabase_runtime_cfg_v1';

export function getSupabaseConfig() {
  if (SUPABASE_CONFIG.url && SUPABASE_CONFIG.anonKey) {
    return {
      url: SUPABASE_CONFIG.url.trim(),
      anonKey: SUPABASE_CONFIG.anonKey.trim(),
      source: 'file'
    };
  }
  try {
    const raw = localStorage.getItem(STORAGE_CFG_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed?.url && parsed?.anonKey) {
        return {
          url: parsed.url.trim(),
          anonKey: parsed.anonKey.trim(),
          source: 'localStorage'
        };
      }
    }
  } catch {
    // ignore storage parse error
  }
  return { url: '', anonKey: '', source: 'none' };
}

export function saveRuntimeSupabaseConfig(url, anonKey) {
  localStorage.setItem(
    STORAGE_CFG_KEY,
    JSON.stringify({ url: url.trim(), anonKey: anonKey.trim() })
  );
}

export function clearRuntimeSupabaseConfig() {
  localStorage.removeItem(STORAGE_CFG_KEY);
}

export function isSupabaseConfigured() {
  const cfg = getSupabaseConfig();
  return Boolean(cfg.url && cfg.anonKey);
}
