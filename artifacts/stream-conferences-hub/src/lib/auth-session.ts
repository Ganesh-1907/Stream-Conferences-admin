// Session token handling for the admin hub.
//
// The API identifies a team member by the signed token it returned at sign-in (it ignores the old
// x-user-role / x-user-name headers). The hub makes dozens of fetch() calls to the API, so instead
// of changing every one, installAuthFetch() wraps window.fetch once and:
//   - adds "Authorization: Bearer <token>" to every request that goes to the API,
//   - stores the renewed token the API sends back (X-Refreshed-Token) while the user is active,
//   - signs the user out when a signed-in request is answered with 401 (token expired / revoked).
// A 401 from the sign-in / password-reset calls is just a wrong password, not an expired session,
// and 403 (a mentor opening an admin-only action) never signs anybody out.

const TOKEN_KEY = 'stream-admin-token';
export const AUTH_EXPIRED_EVENT = 'stream-auth-expired';

const PUBLIC_AUTH_PATHS = ['/auth/login', '/auth/forgot-password', '/auth/verify-otp', '/auth/reset-password'];

export function getToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token: string): void {
  try {
    localStorage.setItem(TOKEN_KEY, token);
  } catch {
    /* storage unavailable (private mode): the session lasts until the page is closed */
  }
}

export function clearToken(): void {
  try {
    localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* ignore */
  }
}

export function installAuthFetch(apiBase: string): void {
  const flagged = window as unknown as { __streamAuthFetchInstalled?: boolean };
  if (flagged.__streamAuthFetchInstalled) return;
  flagged.__streamAuthFetchInstalled = true;

  const originalFetch = window.fetch.bind(window);
  const base = apiBase.replace(/\/+$/, '');

  window.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const isApiCall = url === base || url.startsWith(`${base}/`) || url.startsWith(`${base}?`);
    if (!isApiCall) return originalFetch(input, init);

    const token = getToken();
    let nextInit = init;
    if (token) {
      const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));
      if (!headers.has('Authorization')) headers.set('Authorization', `Bearer ${token}`);
      nextInit = { ...init, headers };
    }

    const response = await originalFetch(input, nextInit);

    const renewed = response.headers.get('X-Refreshed-Token');
    if (renewed) setToken(renewed);

    if (response.status === 401 && token) {
      const path = url.slice(base.length).split('?')[0];
      if (!PUBLIC_AUTH_PATHS.includes(path)) {
        clearToken();
        window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT));
      }
    }
    return response;
  };
}
