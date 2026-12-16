import type { AuthTokens } from '@mathverse/shared-types';
import { clearTokens, getAccessToken, getRefreshToken, storeTokens } from './token-storage';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public body?: unknown,
  ) {
    super(message);
  }
}

let refreshPromise: Promise<AuthTokens | null> | null = null;

/** Single-flight refresh so concurrent 401s don't each fire their own /auth/refresh. */
export async function refreshSession(): Promise<AuthTokens | null> {
  const refreshToken = getRefreshToken();
  if (!refreshToken) return null;

  if (!refreshPromise) {
    refreshPromise = fetch(`${API_URL}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    })
      .then(async (res) => {
        if (!res.ok) return null;
        const tokens: AuthTokens = await res.json();
        storeTokens(tokens);
        return tokens;
      })
      .catch(() => null)
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

async function request<T>(path: string, options: RequestInit = {}, allowRetry = true): Promise<T> {
  const token = getAccessToken();
  const headers = new Headers(options.headers);
  if (!(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) headers.set('Authorization', `Bearer ${token}`);

  const res = await fetch(`${API_URL}${path}`, { ...options, headers });

  // Only a request that actually carried an access token can mean "your
  // session expired" — a 401 from an anonymous call (wrong login password,
  // wrong OTP on forgot-password, etc.) is just that endpoint's normal
  // business-logic error and must fall through to the plain ApiError below,
  // not force a redirect away from whatever public page the user is on.
  if (res.status === 401 && allowRetry && token) {
    const refreshed = await refreshSession();
    if (refreshed) return request<T>(path, options, false);
    clearTokens();
    if (typeof window !== 'undefined') window.location.href = '/login';
    throw new ApiError(401, 'Phiên đăng nhập đã hết hạn');
  }

  if (res.status === 204) return undefined as T;

  // A legitimate `null` return (e.g. "no progress row yet") reaches here as an
  // empty body, not literal "null" — res.json() would throw on that. Treat an
  // empty body as `null`, not `undefined`, so React Query (which rejects
  // `undefined` query results) doesn't choke on otherwise-valid empty results.
  const text = await res.text();
  let body: unknown = null;
  if (text) {
    try {
      body = JSON.parse(text);
    } catch {
      body = null;
    }
  }
  if (!res.ok) {
    const message = (body && typeof body === 'object' && 'message' in body ? body.message : null) ?? 'Đã có lỗi xảy ra';
    throw new ApiError(res.status, Array.isArray(message) ? message.join(', ') : String(message), body);
  }
  return body as T;
}

export const apiClient = {
  get: <T>(path: string) => request<T>(path, { method: 'GET' }),
  post: <T>(path: string, data?: unknown) =>
    request<T>(path, { method: 'POST', body: data !== undefined ? JSON.stringify(data) : undefined }),
  patch: <T>(path: string, data?: unknown) =>
    request<T>(path, { method: 'PATCH', body: data !== undefined ? JSON.stringify(data) : undefined }),
  delete: <T>(path: string) => request<T>(path, { method: 'DELETE' }),
};
