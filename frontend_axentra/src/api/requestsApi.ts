import { apiFetch } from '../services/apiClient';
import type { PortalRequest, PortalUser } from '../types/portal';

export interface CreateRequestInput {
  summary: string;
  details?: string;
  conversationId?: number;
  orgName?: string;
  priority?: 'High' | 'Normal' | 'Low';
}

/**
 * D11 request data access behind stable functions.
 * A06 adds the real GET/POST /requests transport with normalization here,
 * so UI components stay untouched.
 */
export async function getUserRequests(
  slug: string,
  user: PortalUser,
  opts?: { signal?: AbortSignal; refresh?: boolean; limit?: number }
): Promise<PortalRequest[]> {
  if (import.meta.env.VITE_USE_MOCK === 'true') {
    void opts?.signal;
    const { mockGetUserRequests } = await import('../mocks/handlers');
    return mockGetUserRequests(user);
  }
  const params = new URLSearchParams();
  if (opts?.refresh) params.set('refresh', '1');
  if (opts?.limit && opts.limit > 0) params.set('limit', String(opts.limit));
  const qs = params.toString() ? `?${params.toString()}` : '';
  const res = await apiFetch<{ requests: PortalRequest[] }>(
    `/portal/${encodeURIComponent(slug)}/requests${qs}`,
    { signal: opts?.signal }
  );
  return res.requests;
}

export async function createRequest(
  slug: string,
  user: PortalUser,
  input: CreateRequestInput
): Promise<PortalRequest> {
  const summary = input.summary.trim();
  if (import.meta.env.VITE_USE_MOCK === 'true') {
    const { mockCreateRequest } = await import('../mocks/handlers');
    return mockCreateRequest(user, {
      summary,
      description: input.details?.trim() || undefined,
      orgName: input.orgName,
      priority: input.priority ?? 'Normal',
    });
  }
  const res = await apiFetch<PortalRequest | { request: PortalRequest }>(
    `/portal/${encodeURIComponent(slug)}/requests`,
    {
      method: 'POST',
      body: JSON.stringify({
        summary,
        description: input.details?.trim() || undefined,
        ...(input.conversationId && input.conversationId > 0
          ? { conversationId: input.conversationId }
          : {}),
        orgName: input.orgName || user.orgs[0]?.name,
        priority: input.priority ?? 'Normal',
      }),
    }
  );
  return 'request' in res ? res.request : res;
}
