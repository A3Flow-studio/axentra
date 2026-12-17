import { mockGetPortalHome, mockGetPortalMe } from '../mocks/handlers';
import { apiFetch, USE_MOCK } from '../services/apiClient';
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
  if (USE_MOCK) {
    void opts?.signal;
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
  if (USE_MOCK) {
    return mockGetPortalHome(user);
  }
  return apiFetch<PortalHomeResponse>(`/portal/${encodeURIComponent(slug)}/home`, {
    signal: opts?.signal,
  });
}
