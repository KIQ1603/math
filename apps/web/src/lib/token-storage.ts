import Cookies from 'js-cookie';
import type { AuthTokens } from '@mathverse/shared-types';

const ACCESS_KEY = 'mv_access_token';
const REFRESH_KEY = 'mv_refresh_token';
/**
 * Non-httpOnly, holds only the role string — never used for real
 * authorization (every API call still needs the real Bearer access token).
 * It exists purely so middleware.ts can decide which shell to route to
 * without a network round-trip.
 */
const ROLE_COOKIE = 'mv_role';

export function getAccessToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(ACCESS_KEY) ?? sessionStorage.getItem(ACCESS_KEY);
}

export function getRefreshToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(REFRESH_KEY) ?? sessionStorage.getItem(REFRESH_KEY);
}

/**
 * Omit `remember` when rotating tokens of an existing session: it then stays
 * where it already is. At login, `remember` decides where the session lives: localStorage survives closing
 * the browser ("Ghi nhớ đăng nhập"), sessionStorage clears with the tab —
 * the actual behavior behind that checkbox, not just its label.
 */
export function storeTokens(
  tokens: Pick<AuthTokens, 'accessToken' | 'refreshToken' | 'user'>,
  remember = !sessionStorage.getItem(REFRESH_KEY),
): void {
  const store = remember ? localStorage : sessionStorage;
  const other = remember ? sessionStorage : localStorage;
  other.removeItem(ACCESS_KEY);
  other.removeItem(REFRESH_KEY);
  store.setItem(ACCESS_KEY, tokens.accessToken);
  store.setItem(REFRESH_KEY, tokens.refreshToken);
  Cookies.set(ROLE_COOKIE, tokens.user.roleCode, {
    sameSite: 'lax',
    expires: remember ? 30 : undefined,
  });
}

export function clearTokens(): void {
  localStorage.removeItem(ACCESS_KEY);
  localStorage.removeItem(REFRESH_KEY);
  sessionStorage.removeItem(ACCESS_KEY);
  sessionStorage.removeItem(REFRESH_KEY);
  Cookies.remove(ROLE_COOKIE);
}
