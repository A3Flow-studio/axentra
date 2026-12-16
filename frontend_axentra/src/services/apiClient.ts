// An explicit empty value or a relative path such as "/api" is valid (same-origin through a proxy/rewrite,
// which keeps the session cookie first-party). Only a missing variable falls back to local dev.
const configuredApiBase = import.meta.env.VITE_API_BASE_URL;
const API_BASE_URL = (configuredApiBase ?? 'http://localhost:3000').replace(/\/+$/, '');
// Mock mode must be opted into explicitly. A build without the variable talks to the real backend.
export const USE_MOCK = import.meta.env.VITE_USE_MOCK === 'true';
export const USE_REAL_AUTH_EMAIL =
  !USE_MOCK || import.meta.env.VITE_USE_REAL_AUTH_EMAIL === 'true';

export class ApiError extends Error {
  status: number;
  code?: string;
  retryAfterSec?: number;

  constructor(
    message: string,
    { status, code, retryAfterSec }: { status: number; code?: string; retryAfterSec?: number }
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.retryAfterSec = retryAfterSec;
  }
}

export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(init.headers || {}),
    },
  });

  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    const retryHeader = Number(response.headers.get('Retry-After'));
    const retryAfterSec =
      typeof body.retryAfterSec === 'number'
        ? body.retryAfterSec
        : Number.isFinite(retryHeader) && retryHeader > 0
          ? retryHeader
          : undefined;
    const isAuthEntrypoint =
      path.includes('/auth/request-link') || path.includes('/auth/verify');
    if (response.status === 401 && !isAuthEntrypoint) {
      window.dispatchEvent(new Event('axentra:unauthorized'));
    }
    throw new ApiError(body.error || `Request failed (${response.status})`, {
      status: response.status,
      code: body.code,
      retryAfterSec,
    });
  }

  return response.json() as Promise<T>;
}
