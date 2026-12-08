import type {
  AdminArticle,
  AdminOverview,
  OrgsResponse,
  RemoteResult,
  SyncSummary,
  WizardConfig,
} from '../types/admin';
import {
  mockGetArticles,
  mockGetOrgs,
  mockGetOverview,
  mockRunInitialSync,
  mockSaveWizardConfig,
  mockUpdateOrgCode,
} from './mockAdminApi';

interface ForgeRemoteResponse<T> {
  ok: boolean;
  status: number;
  body: T;
}

const FORCE_MOCK = import.meta.env.VITE_USE_MOCK === 'true';

function isRunningInsideIframe(): boolean {
  try {
    return typeof window !== 'undefined' && window.self !== window.top;
  } catch {
    return true;
  }
}

export async function callAdminRemote<T>(
  path: string,
  method: 'GET' | 'POST' | 'PUT' | 'DELETE' = 'GET',
  body?: unknown
): Promise<T> {
  // Dynamically import @forge/bridge so standalone local preview (localhost:5173)
  // never crashes when the Atlassian Forge parent iframe is absent.
  const { invokeRemote } = await import('@forge/bridge');
  const response = (await invokeRemote({
    path,
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  })) as ForgeRemoteResponse<T>;

  if (!response?.ok) {
    throw new Error(`Forge remote call failed (${response?.status ?? 'unknown'})`);
  }

  return response.body;
}

async function withMockFallback<T>(
  remoteCall: () => Promise<T>,
  mockCall: () => Promise<T>
): Promise<RemoteResult<T>> {
  if (FORCE_MOCK || !isRunningInsideIframe()) {
    return { data: await mockCall(), source: 'mock' };
  }

  try {
    const data = await remoteCall();
    return { data, source: 'remote' };
  } catch {
    return { data: await mockCall(), source: 'mock' };
  }
}

export function fetchAdminOverview(): Promise<RemoteResult<AdminOverview>> {
  return withMockFallback(
    () => callAdminRemote<AdminOverview>('/forge/admin/overview', 'GET'),
    () => mockGetOverview()
  );
}

export function saveWizardSettings(
  config: Partial<WizardConfig>
): Promise<RemoteResult<WizardConfig>> {
  return withMockFallback(
    () => callAdminRemote<WizardConfig>('/forge/admin/settings', 'PUT', config),
    () => mockSaveWizardConfig(config)
  );
}

export function triggerInitialSync(): Promise<RemoteResult<SyncSummary>> {
  return withMockFallback(
    () => callAdminRemote<SyncSummary>('/forge/sync', 'POST'),
    () => mockRunInitialSync()
  );
}

export function fetchAdminOrgs(): Promise<RemoteResult<OrgsResponse>> {
  return withMockFallback(
    () => callAdminRemote<OrgsResponse>('/forge/admin/orgs', 'GET'),
    () => mockGetOrgs()
  );
}

export function updateAdminOrgCode(
  orgId: number,
  code: string
): Promise<RemoteResult<OrgsResponse>> {
  return withMockFallback(
    () => callAdminRemote<OrgsResponse>('/forge/admin/orgs', 'PUT', { orgId, code }),
    () => mockUpdateOrgCode(orgId, code)
  );
}

export function fetchAdminArticles(): Promise<RemoteResult<AdminArticle[]>> {
  return withMockFallback(
    () => callAdminRemote<AdminArticle[]>('/forge/admin/articles', 'GET'),
    () => mockGetArticles()
  );
}
