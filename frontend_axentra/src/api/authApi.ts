import { mockRequestMagicLink } from '../mocks/handlers';
import { apiFetch, USE_MOCK, USE_REAL_AUTH_EMAIL } from '../services/apiClient';
import type { MagicLinkResult } from '../types/portal';

/**
 * I05 auth data access behind stable functions.
 * UI components must call these instead of branching mock/real inline.
 */
export async function requestMagicLink(
  slug: string,
  email: string,
  locale: string
): Promise<MagicLinkResult> {
  if (!USE_REAL_AUTH_EMAIL) {
    return mockRequestMagicLink(email);
  }
  return apiFetch<MagicLinkResult>(`/portal/${encodeURIComponent(slug)}/auth/request-link`, {
    method: 'POST',
    body: JSON.stringify({ email, locale }),
  });
}

export interface VerifyLinkResult {
  ok: boolean;
  email: string;
  tenantSlug: string;
}

export async function verifyMagicLink(slug: string, token: string): Promise<VerifyLinkResult> {
  if (!USE_MOCK) {
    return apiFetch<VerifyLinkResult>(
      `/portal/${encodeURIComponent(slug)}/auth/verify?token=${encodeURIComponent(token)}`
    );
  }
  const cleaned = token.trim();
  if (!cleaned) {
    return { ok: false, email: '', tenantSlug: slug };
  }
  return { ok: true, email: 'bima@alfa.example', tenantSlug: slug };
}

export async function logoutSession(slug: string): Promise<void> {
  if (!USE_REAL_AUTH_EMAIL) return;
  await apiFetch(`/portal/${encodeURIComponent(slug)}/auth/logout`, {
    method: 'POST',
  }).catch(() => undefined);
}
