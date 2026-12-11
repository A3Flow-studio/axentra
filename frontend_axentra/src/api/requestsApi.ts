import {
  mockCreateRequest,
  mockGetUserRequests,
  type CreateRequestInput as MockCreateRequestInput,
} from '../mocks/handlers';
import type { PortalRequest, PortalUser } from '../types/portal';

export interface CreateRequestInput {
  summary: string;
  details?: string;
  orgName?: string;
  priority?: 'High' | 'Normal' | 'Low';
}

/**
 * D11 request data access behind stable functions (mock-only for now).
 * UI components must call these instead of branching mock/real inline.
 */
export async function getUserRequests(
  _slug: string,
  user: PortalUser,
  opts?: { signal?: AbortSignal }
): Promise<PortalRequest[]> {
  void opts?.signal;
  return mockGetUserRequests(user);
}

export async function createRequest(
  _slug: string,
  user: PortalUser,
  input: CreateRequestInput
): Promise<PortalRequest> {
  const payload: MockCreateRequestInput = {
    summary: input.summary,
    description: input.details?.trim() || undefined,
    orgName: input.orgName,
    priority: input.priority ?? 'Normal',
  };
  return mockCreateRequest(user, payload);
}
