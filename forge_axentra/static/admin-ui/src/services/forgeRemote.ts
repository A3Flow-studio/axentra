import type {
  AdminArticle,
  AdminOverview,
  AdminSettings,
  DashboardStats,
  DemoActionResult,
  OrgMembersResponse,
  OrgsResponse,
  PreviewSearchResponse,
  RemoteResult,
  SyncSummary,
  UnansweredQuestionGroup,
  WizardConfig,
} from '../types/admin';

type MockAdminApiModule = typeof import('./mockAdminApi');

export class ForgeRemoteError extends Error {
  status?: number;
  code?: string;

  constructor(message: string, { status, code }: { status?: number; code?: string } = {}) {
    super(message);
    this.name = 'ForgeRemoteError';
    this.status = status;
    this.code = code;
  }
}

interface ForgeRemoteResponse<T> {
  ok?: boolean;
  status?: number;
  body?: T | string;
}

const FORCE_MOCK = import.meta.env.VITE_USE_MOCK === 'true';
const TRANSIENT_STATUSES = new Set([502, 503, 504]);
const COLD_START_RETRY_DELAY_MS = 2000;

function isRunningInsideIframe(): boolean {
  try {
    return typeof window !== 'undefined' && window.self !== window.top;
  } catch {
    return true;
  }
}

function shouldUseMockFallback(): boolean {
  return (
    (import.meta.env.DEV || FORCE_MOCK) &&
    (FORCE_MOCK || !isRunningInsideIframe())
  );
}

function parseRemoteBody<T>(rawBody: T | string | undefined): T {
  if (typeof rawBody !== 'string') {
    return rawBody as T;
  }
  const trimmed = rawBody.trim();
  if (!trimmed) {
    return {} as T;
  }
  try {
    return JSON.parse(trimmed) as T;
  } catch {
    return rawBody as unknown as T;
  }
}

function extractErrorCode(parsedBody: unknown): string | undefined {
  if (parsedBody && typeof parsedBody === 'object' && 'code' in parsedBody) {
    const code = (parsedBody as { code?: unknown }).code;
    if (typeof code === 'string' && code.trim()) {
      return code.trim();
    }
  }
  return undefined;
}

function extractErrorMessage(parsedBody: unknown, status: number | undefined): string {
  if (parsedBody && typeof parsedBody === 'object' && 'error' in parsedBody) {
    const msg = (parsedBody as { error?: unknown }).error;
    if (typeof msg === 'string' && msg.trim()) {
      return msg.trim();
    }
  }
  if (typeof parsedBody === 'string' && parsedBody.trim()) {
    return parsedBody.trim().slice(0, 180);
  }
  if (status === 401) {
    return 'Unauthorized invocation token.';
  }
  if (status && TRANSIENT_STATUSES.has(status)) {
    return 'Remote service temporarily unavailable.';
  }
  return 'Request rejected by remote backend.';
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function callAdminRemote<T>(
  path: string,
  method: 'GET' | 'POST' | 'PUT' | 'DELETE' = 'GET',
  body?: unknown
): Promise<T> {
  // Dynamically import @forge/bridge so standalone local preview (localhost:5173)
  // never crashes when the Atlassian Forge parent iframe is absent.
  const { invokeRemote } = await import('@forge/bridge');
  const isIdempotent = method === 'GET';
  const maxAttempts = isIdempotent ? 2 : 1;

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    try {
      const response = (await invokeRemote({
        path,
        method,
        headers: { 'Content-Type': 'application/json' },
        ...(body !== undefined ? { body } : {}),
      })) as ForgeRemoteResponse<T>;

      const status = typeof response?.status === 'number' ? response.status : undefined;
      const isOk =
        typeof response?.ok === 'boolean'
          ? response.ok
          : status !== undefined && status >= 200 && status < 300;
      const parsedBody = parseRemoteBody<T>(response?.body);

      if (isOk) {
        return parsedBody;
      }

      if (isIdempotent && attempt === 0 && (status === undefined || TRANSIENT_STATUSES.has(status))) {
        await sleep(COLD_START_RETRY_DELAY_MS);
        continue;
      }

      const serverMessage = extractErrorMessage(parsedBody, status);
      const serverCode = extractErrorCode(parsedBody);
      throw new ForgeRemoteError(serverMessage, { status, code: serverCode });
    } catch (err) {
      if (isIdempotent && attempt === 0 && !(err instanceof ForgeRemoteError)) {
        await sleep(COLD_START_RETRY_DELAY_MS);
        continue;
      }
      throw err;
    }
  }

  throw new ForgeRemoteError('Remote request failed after retry.', { status: 503 });
}

async function withMockFallback<T>(
  remoteCall: () => Promise<T>,
  mockCall: (mock: MockAdminApiModule) => Promise<T>
): Promise<RemoteResult<T>> {
  if (shouldUseMockFallback()) {
    const mock = await import('./mockAdminApi');
    return { data: await mockCall(mock), source: 'mock' };
  }

  try {
    const data = await remoteCall();
    return { data, source: 'remote' };
  } catch (err) {
    console.error('[Axentra Forge Remote]', err);
    throw err;
  }
}

function normalizeOverview(raw: Partial<AdminOverview> & { slug?: string | null }): AdminOverview {
  const defaultConfig: WizardConfig = {
    kbSpaceId: raw.config?.kbSpaceId ?? '',
    jsmProjectKey: raw.config?.jsmProjectKey ?? '',
    jsmServiceDeskId: raw.config?.jsmServiceDeskId ?? '',
    portalTitle: raw.config?.portalTitle ?? '',
    slug: raw.config?.slug ?? raw.slug ?? '',
    defaultLanguage: raw.config?.defaultLanguage === 'id' ? 'id' : 'en',
    setupCompleted: Boolean(raw.config?.setupCompleted ?? raw.setupCompleted),
  };

  return {
    status: raw.status || 'ok',
    message: raw.message || 'Axentra backend connected via Forge Remote.',
    setupCompleted: defaultConfig.setupCompleted,
    lastSyncAt: raw.lastSyncAt ?? null,
    spaces: Array.isArray(raw.spaces) ? raw.spaces : [],
    jsmProjects: Array.isArray(raw.jsmProjects) ? raw.jsmProjects : [],
    config: defaultConfig,
    lastSyncSummary: raw.lastSyncSummary ?? null,
  };
}

export async function fetchAdminOverview(): Promise<RemoteResult<AdminOverview>> {
  const result = await withMockFallback(
    async () => normalizeOverview(await callAdminRemote<AdminOverview>('/forge/admin/overview', 'GET')),
    (mock) => mock.mockGetOverview()
  );
  return result;
}

export function saveWizardSettings(
  config: Partial<WizardConfig>
): Promise<RemoteResult<WizardConfig>> {
  return withMockFallback(
    () => callAdminRemote<WizardConfig>('/forge/admin/settings', 'PUT', config),
    (mock) => mock.mockSaveWizardConfig(config)
  );
}

export function triggerInitialSync(): Promise<RemoteResult<SyncSummary>> {
  return withMockFallback(
    () => callAdminRemote<SyncSummary>('/forge/sync', 'POST'),
    (mock) => mock.mockRunInitialSync()
  );
}

export function fetchAdminOrgs(): Promise<RemoteResult<OrgsResponse>> {
  return withMockFallback(
    () => callAdminRemote<OrgsResponse>('/forge/admin/orgs', 'GET'),
    (mock) => mock.mockGetOrgs()
  );
}

export function updateAdminOrgCode(
  orgId: number,
  code: string
): Promise<RemoteResult<OrgsResponse>> {
  return withMockFallback(
    () => callAdminRemote<OrgsResponse>('/forge/admin/orgs', 'PUT', { orgId, code }),
    (mock) => mock.mockUpdateOrgCode(orgId, code)
  );
}

export function fetchOrgMembers(orgId: number): Promise<RemoteResult<OrgMembersResponse>> {
  return withMockFallback(
    () => callAdminRemote<OrgMembersResponse>(`/forge/admin/orgs/${orgId}/members`, 'GET'),
    (mock) => mock.mockGetOrgMembers(orgId)
  );
}

export function addOrgMember(
  orgId: number,
  email: string,
  name: string
): Promise<RemoteResult<OrgMembersResponse>> {
  return withMockFallback(
    () =>
      callAdminRemote<OrgMembersResponse>(`/forge/admin/orgs/${orgId}/members`, 'POST', {
        email,
        name,
      }),
    (mock) => mock.mockAddOrgMember(orgId, email, name)
  );
}

export function removeOrgMember(
  orgId: number,
  userId: number
): Promise<RemoteResult<OrgMembersResponse>> {
  return withMockFallback(
    () =>
      callAdminRemote<OrgMembersResponse>(
        `/forge/admin/orgs/${orgId}/members/${userId}`,
        'DELETE'
      ),
    (mock) => mock.mockRemoveOrgMember(orgId, userId)
  );
}

export function fetchAdminArticles(): Promise<RemoteResult<AdminArticle[]>> {
  return withMockFallback(
    () => callAdminRemote<AdminArticle[]>('/forge/admin/articles', 'GET'),
    (mock) => mock.mockGetArticles()
  );
}

export function fetchPreviewSearch(
  orgCodes: string[],
  q: string
): Promise<RemoteResult<PreviewSearchResponse>> {
  const params = new URLSearchParams();
  if (orgCodes.length > 0) params.set('orgs', orgCodes.join(','));
  if (q.trim()) params.set('q', q.trim());
  const queryStr = params.toString() ? `?${params.toString()}` : '';

  return withMockFallback(
    () => callAdminRemote<PreviewSearchResponse>(`/forge/admin/preview/search${queryStr}`, 'GET'),
    (mock) => mock.mockPreviewSearch(orgCodes, q)
  );
}

export function fetchUnansweredQuestions(): Promise<RemoteResult<UnansweredQuestionGroup[]>> {
  return withMockFallback(
    () => callAdminRemote<UnansweredQuestionGroup[]>('/forge/admin/questions', 'GET'),
    (mock) => mock.mockGetUnansweredQuestions()
  );
}

export function fetchDashboardStats(): Promise<RemoteResult<DashboardStats>> {
  return withMockFallback(
    () => callAdminRemote<DashboardStats>('/forge/admin/stats', 'GET'),
    (mock) => mock.mockGetDashboardStats()
  );
}

export function fetchAdminSettings(): Promise<RemoteResult<AdminSettings>> {
  return withMockFallback(
    () => callAdminRemote<AdminSettings>('/forge/admin/settings', 'GET'),
    (mock) => mock.mockGetAdminSettings()
  );
}

export function updateAdminSettings(
  partial: Partial<AdminSettings>
): Promise<RemoteResult<AdminSettings>> {
  return withMockFallback(
    () => callAdminRemote<AdminSettings>('/forge/admin/settings', 'PUT', partial),
    (mock) => mock.mockUpdateAdminSettings(partial)
  );
}

export function loadDemoDataRemote(): Promise<RemoteResult<DemoActionResult>> {
  return withMockFallback(
    () => callAdminRemote<DemoActionResult>('/forge/admin/demo/load', 'POST'),
    (mock) => mock.mockLoadDemoData()
  );
}

export function clearDemoDataRemote(): Promise<RemoteResult<DemoActionResult>> {
  return withMockFallback(
    () => callAdminRemote<DemoActionResult>('/forge/admin/demo/clear', 'POST'),
    (mock) => mock.mockClearDemoData()
  );
}

export interface SyncRunRecord {
  id: number;
  startedAt: string;
  finishedAt: string | null;
  status: string;
  articlesSeen: number;
  articlesVisible: number;
  orgsSeen: number;
  errorMessage: string | null;
}

export interface AiUsageSummary {
  globalMonthly?: { questionsUsed: number; questionLimit: number; percentUsed: number; status: string };
  tenantDaily?: { questionsUsed: number; dailyLimit: number; percentUsed: number; status: string } | null;
}

/** Sync history and AI usage have no mock data: outside Forge they simply come back empty. */
export async function fetchSyncRuns(limit = 5): Promise<SyncRunRecord[]> {
  if (shouldUseMockFallback()) return [];
  const res = await callAdminRemote<{ runs?: SyncRunRecord[] }>(
    `/forge/admin/sync-runs?limit=${limit}`,
    'GET'
  );
  return Array.isArray(res?.runs) ? res.runs : [];
}

export async function fetchAiUsage(): Promise<AiUsageSummary | null> {
  if (shouldUseMockFallback()) return null;
  return callAdminRemote<AiUsageSummary>('/forge/admin/budget', 'GET');
}
