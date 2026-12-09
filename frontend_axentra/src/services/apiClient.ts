const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000';
export const USE_MOCK = import.meta.env.VITE_USE_MOCK !== 'false';
export const USE_REAL_AUTH_EMAIL =
  !USE_MOCK || import.meta.env.VITE_USE_REAL_AUTH_EMAIL === 'true';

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
    throw new Error(body.error || `Request failed (${response.status})`);
  }

  return response.json() as Promise<T>;
}
