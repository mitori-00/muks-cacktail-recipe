import {
  getSupabaseConfig,
  saveRuntimeSupabaseConfig,
  clearRuntimeSupabaseConfig,
  isSupabaseConfigured
} from '../config.js';
import {
  signInWithEmail,
  signUpWithEmail,
  signOut,
  resetSupabaseClient
} from '../services/supabase.js';

export function createAuthModal({ onAuthSuccess, onConfigReload, showToast }) {
  const backdrop = document.getElementById('authModalBackdrop');
  const body = document.getElementById('authModalBody');
  let mode = 'signin'; // signin | signup
  let currentUser = null;

  function open(user) {
    currentUser = user;
    render();
    backdrop.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
  }

  function close() {
    backdrop.classList.add('hidden');
    document.body.style.overflow = '';
  }

  function render(notice = null) {
    const configured = isSupabaseConfigured();
    const cfg = getSupabaseConfig();

    if (currentUser) {
      body.innerHTML = `
        <div class="sheet-head">
          <h2 class="sheet-title">계정 정보</h2>
          <button type="button" class="close-btn" data-close-modal aria-label="닫기">✕</button>
        </div>
        <div class="auth-notice success">
          <strong>${currentUser.email}</strong> 계정으로 로그인되어 있으며, 암기 여부와 중요도가 Supabase DB에 실시간 저장됩니다.
        </div>
        <button type="button" class="btn-secondary" id="signOutBtn">로그아웃</button>
      `;
      body.querySelector('#signOutBtn').addEventListener('click', async () => {
        await signOut();
        showToast('로그아웃되었습니다');
        close();
      });
      return;
    }

    body.innerHTML = `
      <div class="sheet-head">
        <h2 class="sheet-title">JJ 계정</h2>
        <button type="button" class="close-btn" data-close-modal aria-label="닫기">✕</button>
      </div>

      ${
        !configured
          ? `<div class="auth-notice">
              현재 <strong>로컬 미리보기 모드</strong>로 동작 중입니다. Supabase 연결 시 이메일 로그인 및 기기 간 동기화가 활성화됩니다.
            </div>`
          : ''
      }

      ${
        notice
          ? `<div class="auth-notice ${notice.type}">${notice.text}</div>`
          : ''
      }

      <div class="auth-tabs" role="tablist">
        <button type="button" class="auth-tab ${mode === 'signin' ? 'active' : ''}" data-auth-tab="signin">로그인</button>
        <button type="button" class="auth-tab ${mode === 'signup' ? 'active' : ''}" data-auth-tab="signup">회원가입</button>
      </div>

      <form id="authForm">
        <div class="field">
          <label for="authEmail">이메일</label>
          <input id="authEmail" type="email" autocomplete="email" placeholder="barista@example.com" required />
        </div>
        <div class="field">
          <label for="authPassword">비밀번호</label>
          <input id="authPassword" type="password" autocomplete="${mode === 'signin' ? 'current-password' : 'new-password'}" minlength="6" placeholder="6자 이상 입력" required />
        </div>
        <button type="submit" class="btn-primary" id="authSubmitBtn" ${!configured ? 'disabled' : ''}>
          ${mode === 'signin' ? '이메일로 로그인' : '이메일로 회원가입'}
        </button>
      </form>

      <details class="config-details" ${!configured ? 'open' : ''}>
        <summary>Supabase 프로젝트 연결 설정 (개발자용)</summary>
        <form id="sbConfigForm">
          <div class="field">
            <label for="sbUrlInput">Project URL</label>
            <input id="sbUrlInput" type="url" placeholder="https://xxxx.supabase.co" value="${cfg.url}" required />
          </div>
          <div class="field">
            <label for="sbKeyInput">Anon Public Key</label>
            <input id="sbKeyInput" type="text" placeholder="eyJhbGciOi..." value="${cfg.anonKey}" required />
          </div>
          <button type="submit" class="btn-secondary">연결 저장</button>
          ${
            cfg.source === 'localStorage'
              ? `<button type="button" class="btn-secondary" id="clearSbCfgBtn">저장된 키 초기화</button>`
              : ''
          }
        </form>
      </details>
    `;

    body.querySelectorAll('[data-auth-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        mode = btn.dataset.authTab;
        render();
      });
    });

    const authForm = body.querySelector('#authForm');
    authForm?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = body.querySelector('#authEmail').value.trim();
      const password = body.querySelector('#authPassword').value;
      const submitBtn = body.querySelector('#authSubmitBtn');
      submitBtn.disabled = true;
      submitBtn.textContent = '처리 중...';

      const fn = mode === 'signin' ? signInWithEmail : signUpWithEmail;
      const { data, error } = await fn(email, password);

      if (error) {
        render({ type: 'error', text: error.message });
        return;
      }

      if (mode === 'signup' && !data?.session) {
        render({
          type: 'success',
          text: '인증 메일을 보냈습니다. 이메일 확인 후 로그인해 주세요.'
        });
        return;
      }

      showToast(mode === 'signin' ? '로그인되었습니다' : '가입 및 로그인 완료!');
      close();
      onAuthSuccess?.();
    });

    const sbForm = body.querySelector('#sbConfigForm');
    sbForm?.addEventListener('submit', (e) => {
      e.preventDefault();
      const url = body.querySelector('#sbUrlInput').value.trim();
      const key = body.querySelector('#sbKeyInput').value.trim();
      saveRuntimeSupabaseConfig(url, key);
      resetSupabaseClient();
      onConfigReload?.();
      showToast('Supabase 설정이 저장되었습니다');
      render({ type: 'success', text: 'Supabase 연결이 준비되었습니다. 이제 이메일로 로그인하세요.' });
    });

    body.querySelector('#clearSbCfgBtn')?.addEventListener('click', () => {
      clearRuntimeSupabaseConfig();
      resetSupabaseClient();
      onConfigReload?.();
      showToast('임시 Supabase 설정을 초기화했습니다');
      render();
    });
  }

  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop || e.target.closest('[data-close-modal]')) {
      close();
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !backdrop.classList.contains('hidden')) {
      close();
    }
  });

  return { open, close };
}
