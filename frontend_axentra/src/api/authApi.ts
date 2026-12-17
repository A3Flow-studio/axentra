import { ApiError, apiFetch, USE_REAL_AUTH_EMAIL } from '../services/apiClient';
import type { MagicLinkResult } from '../types/portal';

export interface PublicPortalInfo {
  slug: string;
  portalTitle: string | null;
  defaultLanguage: 'en' | 'id';
  demoMode: boolean;
}

export async function getPublicPortalInfo(
  slug: string,
  opts?: { signal?: AbortSignal }
): Promise<PublicPortalInfo> {
  const cleanSlug = slug.trim().toLowerCase();
  if (!cleanSlug) {
    throw new ApiError('Portal not found', { status: 404 });
  }
  if (import.meta.env.VITE_USE_MOCK === 'true') {
    void opts?.signal;
    if (cleanSlug === 'nusa') {
      return {
        slug: 'nusa',
        portalTitle: 'Nusa Support Portal',
        defaultLanguage: 'en',
        demoMode: true,
      };
    }
    throw new ApiError('Portal not found', { status: 404 });
  }
  return apiFetch<PublicPortalInfo>(`/portal/${encodeURIComponent(cleanSlug)}/public-info`, {
    signal: opts?.signal,
  });
}

/**
 * I05 auth data access behind stable functions.
 * UI components must call these instead of branching mock/real inline.
 */
export async function requestMagicLink(
  slug: string,
  email: string,
  locale: string
): Promise<MagicLinkResult> {
  if (import.meta.env.VITE_USE_MOCK === 'true' && !USE_REAL_AUTH_EMAIL) {
    const { mockRequestMagicLink } = await import('../mocks/handlers');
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
  if (USE_REAL_AUTH_EMAIL) {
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

export interface DemoPersona {
  email: string;
  name: string;
  orgNames: string[];
}

/** Sample clients a visitor may sign in as. Empty unless the portal runs in demo mode (J07). */
export async function getDemoPersonas(slug: string): Promise<DemoPersona[]> {
  if (import.meta.env.VITE_USE_MOCK === 'true') return [];
  const res = await apiFetch<{ personas: DemoPersona[] }>(
    `/portal/${encodeURIComponent(slug)}/auth/demo-personas`
  );
  return Array.isArray(res.personas) ? res.personas : [];
}

export async function demoLogin(slug: string, email: string): Promise<VerifyLinkResult> {
  return apiFetch<VerifyLinkResult>(`/portal/${encodeURIComponent(slug)}/auth/demo-login`, {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
}
