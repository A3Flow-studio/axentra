const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000';
export const USE_MOCK = import.meta.env.VITE_USE_MOCK !== 'false';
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
