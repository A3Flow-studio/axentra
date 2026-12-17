function stripTrailingSlashes(value: string): string {
  let end = value.length;
  while (end > 0 && value.charCodeAt(end - 1) === 47) {
    end -= 1;
  }
  return end === value.length ? value : value.slice(0, end);
}

// An explicit empty value or a relative path such as "/api" is valid (same-origin through a proxy/rewrite,
// which keeps the session cookie first-party). Only a missing variable falls back to local dev.
const configuredApiBase = import.meta.env.VITE_API_BASE_URL;
const API_BASE_URL = stripTrailingSlashes(configuredApiBase ?? 'http://localhost:3000');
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
  const headers = new Headers(init.headers);
  if (
    init.body !== undefined &&
    init.body !== null &&
    !(init.body instanceof FormData) &&
    !headers.has('Content-Type')
  ) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    credentials: 'include',
    headers,
  });

  if (!response.ok) {
    const rawError = await response.text().catch(() => '');
    let body: { error?: string; code?: string; retryAfterSec?: number } = {};
    if (rawError.trim()) {
      try {
        body = JSON.parse(rawError) as typeof body;
      } catch {
        body = {};
      }
    }
    const retryHeader = Number(response.headers.get('Retry-After'));
    const retryAfterSec =
      typeof body.retryAfterSec === 'number'
        ? body.retryAfterSec
        : Number.isFinite(retryHeader) && retryHeader > 0
          ? retryHeader
          : undefined;
    const cleanPath = path.split('?')[0];
    const isAuthEntrypoint =
      cleanPath.includes('/auth/request-link') ||
      cleanPath.includes('/auth/verify') ||
      cleanPath.endsWith('/me');
    if (response.status === 401 && !isAuthEntrypoint) {
      window.dispatchEvent(new Event('axentra:unauthorized'));
    }
    throw new ApiError(body.error || `Request failed (${response.status})`, {
      status: response.status,
      code: body.code,
      retryAfterSec,
    });
  }

  if (
    response.status === 204 ||
    response.status === 205 ||
    response.headers.get('content-length') === '0'
  ) {
    return undefined as T;
  }

  const text = await response.text();
  if (!text.trim()) {
    return undefined as T;
  }
  return JSON.parse(text) as T;
}
