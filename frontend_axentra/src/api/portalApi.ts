import { apiFetch } from '../services/apiClient';
import type { PortalArticle, PortalOrg, PortalRequest, PortalUser } from '../types/portal';

export interface PortalMeResponse {
  user: {
    id: number;
    name: string;
    email: string;
    initials: string;
    preferredLanguage?: string;
    orgs?: PortalOrg[];
  };
  tenant: {
    id: number;
    slug: string;
    portalTitle?: string;
    defaultLanguage?: string;
    assistantEnabled?: boolean;
    demoMode?: boolean;
  };
}

export interface PortalHomeResponse {
  orgArticles: PortalArticle[];
  generalArticles: PortalArticle[];
  requests: PortalRequest[];
}

/**
 * I05 portal data access behind stable functions.
 * UI components must call these instead of branching mock/real inline.
 */
export async function getPortalMe(
  slug: string,
  user: PortalUser,
  opts?: { signal?: AbortSignal }
): Promise<PortalMeResponse> {
  if (import.meta.env.VITE_USE_MOCK === 'true') {
    void opts?.signal;
    const { mockGetPortalMe } = await import('../mocks/handlers');
    return mockGetPortalMe(user, slug);
  }
  return apiFetch<PortalMeResponse>(`/portal/${encodeURIComponent(slug)}/me`, {
    signal: opts?.signal,
  });
}

export async function getPortalHome(
  slug: string,
  user: PortalUser,
  opts?: { signal?: AbortSignal }
): Promise<PortalHomeResponse> {
  if (import.meta.env.VITE_USE_MOCK === 'true') {
    const { mockGetPortalHome } = await import('../mocks/handlers');
    return mockGetPortalHome(user);
  }
  return apiFetch<PortalHomeResponse>(`/portal/${encodeURIComponent(slug)}/home`, {
    signal: opts?.signal,
  });
}

let languageAbortController: AbortController | null = null;

export async function updatePreferredLanguage(
  slug: string,
  preferredLanguage: 'en' | 'id'
): Promise<{ ok: boolean; preferredLanguage: 'en' | 'id' }> {
  languageAbortController?.abort();
  const controller = new AbortController();
  languageAbortController = controller;

  if (import.meta.env.VITE_USE_MOCK === 'true') {
    return { ok: true, preferredLanguage };
  }
  try {
    return await apiFetch<{ ok: boolean; preferredLanguage: 'en' | 'id' }>(
      `/portal/${encodeURIComponent(slug)}/me`,
      {
        method: 'PATCH',
        body: JSON.stringify({ preferredLanguage }),
        signal: controller.signal,
      }
    );
  } finally {
    if (languageAbortController === controller) {
      languageAbortController = null;
    }
  }
}
