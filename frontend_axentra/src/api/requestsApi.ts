import {
  mockCreateRequest,
  mockGetUserRequests,
  type CreateRequestInput as MockCreateRequestInput,
} from '../mocks/handlers';
import { apiFetch, USE_MOCK } from '../services/apiClient';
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
  opts?: { signal?: AbortSignal }
): Promise<PortalRequest[]> {
  if (USE_MOCK) {
    void opts?.signal;
    return mockGetUserRequests(user);
  }
  const res = await apiFetch<{ requests: PortalRequest[] }>(
    `/portal/${encodeURIComponent(slug)}/requests`,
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
  if (USE_MOCK) {
    const payload: MockCreateRequestInput = {
      summary,
      description: input.details?.trim() || undefined,
      orgName: input.orgName,
      priority: input.priority ?? 'Normal',
    };
    return mockCreateRequest(user, payload);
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
