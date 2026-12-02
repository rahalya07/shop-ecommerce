// Wrapper around fetch: attaches bearer token, handles FormData, and refreshes expired access tokens once.

const API_BASE_URL = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');
const apiEndpoint = (path) => `${API_BASE_URL}/api${path}`;

export function resolveAssetUrl(url) {
  if (typeof url !== 'string' || !url.startsWith('/uploads/')) return url;
  return `${API_BASE_URL}${url}`;
}

let onSessionRefreshed = null;
let onSessionExpired = null;
let refreshPromise = null;

export function configureApiAuth({ onRefresh, onExpire }) {
  onSessionRefreshed = onRefresh;
  onSessionExpired = onExpire;
}

async function tryRefreshToken() {
  if (!refreshPromise) {
    refreshPromise = fetch(apiEndpoint('/auth/refresh'), {
      method: 'POST',
      credentials: 'include',
      headers: { 'X-Requested-With': 'fetch' },
    })
      .then(async (res) => {
        if (!res.ok) throw new Error('Refresh failed');
        const data = await res.json();
        if (onSessionRefreshed) onSessionRefreshed(data);
        return data.token;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

export async function api(path, { method = 'GET', body, _retried = false } = {}) {
  const auth = JSON.parse(localStorage.getItem('auth') || 'null');
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;

  const headers = {
    'X-Requested-With': 'fetch',
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(auth?.token && { Authorization: `Bearer ${auth.token}` }),
  };

  const response = await fetch(apiEndpoint(path), {
    method,
    credentials: 'include',
    headers,
    body: body ? (isFormData ? body : JSON.stringify(body)) : undefined,
  });

  // Attempt one transparent token refresh if access token expired.
  const skipRefresh =
    _retried ||
    path.startsWith('/auth/login') ||
    path.startsWith('/auth/register') ||
    path.startsWith('/auth/verify-otp') ||
    path.startsWith('/auth/refresh') ||
    path.startsWith('/auth/logout') ||
    path.startsWith('/auth/forgot-password') ||
    path.startsWith('/auth/verify-reset-otp') ||
    path.startsWith('/auth/reset-password');

  if (response.status === 401 && auth?.token && !skipRefresh) {
    try {
      await tryRefreshToken();
      return api(path, { method, body, _retried: true });
    } catch {
      if (onSessionExpired) onSessionExpired();
    }
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || 'Request failed');
  return data;
}
