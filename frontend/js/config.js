/**
 * Configuration constants for Huda frontend
 * These values are used across the application
 */

// Use the same Node.js server as the frontend by default. When frontend and
// backend are hosted separately, set window.HUDA_API_BASE_URL before this file.
const DEFAULT_API_BASE_URL = '/api';
const isLocalDev = ['localhost', '127.0.0.1'].includes(window.location.hostname);
const configuredApiBaseUrl = (window.HUDA_API_BASE_URL || document.querySelector('meta[name="huda-api-base-url"]')?.content || '').trim();
const resolvedApiBaseUrl = isLocalDev && !configuredApiBaseUrl
  ? '/api'
  : (configuredApiBaseUrl || DEFAULT_API_BASE_URL).replace(/\/+$/, '').replace(/\/api$/i, '') + '/api';

const CONFIG = {
  // API Configuration
  API: {
    BASE_URL: resolvedApiBaseUrl,
    ENDPOINTS: {
      AUTH: '/auth',
      PROGRESS: '/progress',
      HEALTH: '/health'
    },
    TIMEOUT: 10000, // ms
    RETRY_ATTEMPTS: 3,
    RETRY_DELAY: 1000 // ms
  },

  // Session & Storage
  STORAGE: {
    USER_KEY: 'huda_user',
    THEME_KEY: 'huda_theme',
    SESSION_TIMEOUT: 30 * 60 * 1000, // 30 minutes
    PRAYER_LOCATION_KEY: 'huda_prayer_location',
    PRAYER_COMPARE_KEY: 'huda_prayer_compare',
    PRAYER_SETTINGS_KEY: 'huda_prayer_settings',
    PRAYER_PLAYED_KEY: 'huda_prayer_played'
  },

  // UI & UX
  UI: {
    ANIMATION_DURATION: 300, // ms
    TOAST_DURATION: 3000, // ms
    MAX_RETRIES: 3
  },

  // Validation Rules
  VALIDATION: {
    NAME: {
      MIN: 2,
      MAX: 50
    },
    EMAIL: {
      PATTERN: /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    },
    PASSWORD: {
      MIN: 8,
      MAX: 128
    }
  }
};

// ===== بديل كوكي الطرف الثالث =====
// عند استضافة الواجهة والـ API على نطاقين مختلفين، بعض المتصفحات تحجب كوكي الجلسة.
// نخزن توكن الجلسة الذي يرجعه السيرفر عند الدخول/التسجيل ونرسله بهيدر Authorization.
(function () {
  if (typeof window === 'undefined' || !window.fetch || window.__hudaFetchPatched) return;
  window.__hudaFetchPatched = true;
  const TOKEN_KEY = 'huda_auth_token';
  const base = resolvedApiBaseUrl;
  const origFetch = window.fetch.bind(window);
  const getToken = () => { try { return localStorage.getItem(TOKEN_KEY); } catch { return null; } };
  const setToken = (t) => { try { t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY); } catch {} };
  window.HudaToken = { get: getToken, set: setToken };

  window.fetch = function (input, init) {
    let url = '';
    try { url = typeof input === 'string' ? input : (input && input.url) || String(input); } catch {}
    const requestUrl = new URL(url, window.location.href).href;
    const apiBase = new URL(base, window.location.href).href;
    if (!requestUrl.startsWith(apiBase)) return origFetch(input, init);

    const token = getToken();
    if (token) {
      init = Object.assign({}, init);
      const headers = new Headers(init.headers || (typeof input !== 'string' && input.headers) || undefined);
      if (!headers.has('Authorization')) headers.set('Authorization', 'Bearer ' + token);
      init.headers = headers;
    }

    return origFetch(input, init).then(async (res) => {
      if (/\/auth\/(login|register)(\?|$)/.test(requestUrl) && res.ok) {
        try {
          const data = await res.clone().json();
          if (data && data.token) setToken(data.token);
        } catch (error) {
          console.error('Could not persist Huda login token:', error);
        }
      } else if (/\/auth\/(logout)(\?|$)/.test(requestUrl)) {
        setToken(null);
      }
      return res;
    });
  };
})();

// Make CONFIG available globally
if (typeof window !== 'undefined') {
  window.CONFIG = CONFIG;
}

// For module systems
if (typeof module !== 'undefined' && module.exports) {
  module.exports = CONFIG;
}
