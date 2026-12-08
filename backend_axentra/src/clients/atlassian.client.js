const DEFAULT_TIMEOUT_MS = 15_000;

export class AtlassianApiError extends Error {
  constructor(message, { status = 502, details = null } = {}) {
    super(message);
    this.name = 'AtlassianApiError';
    this.status = status;
    this.statusCode = status;
    this.details = details;
  }
}

/**
 * Resolves the Atlassian product gateway base URL.
 * Forge FIT `app.apiBaseUrl` may carry `/ex/confluence/{cloudId}` or `/ex/jira/{cloudId}`.
 */
export function resolveProductBaseUrl({ apiBaseUrl, cloudId, product = 'confluence' }) {
  const cleanBase = typeof apiBaseUrl === 'string' ? apiBaseUrl.trim().replace(/\/+$/, '') : '';
  const targetPrefix = product === 'jira' ? '/ex/jira/' : '/ex/confluence/';

  if (cleanBase) {
    if (cleanBase.includes('/ex/confluence/') || cleanBase.includes('/ex/jira/')) {
      return cleanBase.replace(/\/ex\/(?:confluence|jira)\//, targetPrefix);
    }
    return cleanBase;
  }

  if (cloudId) {
    return `https://api.atlassian.com${targetPrefix}${encodeURIComponent(cloudId)}`;
  }

  throw new AtlassianApiError('Missing Atlassian apiBaseUrl and cloudId', { status: 400 });
}

/**
 * Resolves cursor-based `_links.next` URLs without stripping `/ex/confluence/{cloudId}` path prefixes.
 */
export function resolveNextPageUrl(baseUrl, nextLink) {
  if (!nextLink || typeof nextLink !== 'string') return null;
  const trimmed = nextLink.trim();
  if (!trimmed) return null;

  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return trimmed;
  }

  const cleanBase = baseUrl.replace(/\/+$/, '');
  const basePath = new URL(cleanBase).pathname.replace(/\/+$/, '');

  if (basePath && trimmed.startsWith(`${basePath}/`)) {
    const origin = new URL(cleanBase).origin;
    return `${origin}${trimmed}`;
  }

  const normalizedNext = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return `${cleanBase}${normalizedNext}`;
}

async function atlassianFetchJson({ url, systemToken, timeoutMs = DEFAULT_TIMEOUT_MS }) {
  if (!systemToken) {
    throw new AtlassianApiError('Missing Forge system token', { status: 401 });
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${systemToken}`,
        Accept: 'application/json',
      },
      signal: controller.signal,
    });

    if (!response.ok) {
      const errorText = await response.text().catch(() => '');
      throw new AtlassianApiError(
        `Atlassian API request failed (${response.status})`,
        {
          status: response.status,
          details: errorText.slice(0, 300) || null,
        }
      );
    }

    return await response.json();
  } catch (err) {
    if (err instanceof AtlassianApiError) throw err;
    if (err?.name === 'AbortError') {
      throw new AtlassianApiError('Atlassian API request timed out', { status: 504 });
    }
    throw new AtlassianApiError(`Atlassian API network error: ${err?.message || 'unknown'}`, {
      status: 502,
    });
  } finally {
    clearTimeout(timer);
  }
}

async function fetchPaginatedResults({ baseUrl, initialPath, systemToken }) {
  const items = [];
  let nextUrl = `${baseUrl}${initialPath}`;
  const seenUrls = new Set();

  while (nextUrl) {
    if (seenUrls.has(nextUrl)) break;
    seenUrls.add(nextUrl);

    const data = await atlassianFetchJson({ url: nextUrl, systemToken });
    if (Array.isArray(data?.results)) {
      items.push(...data.results);
    }

    nextUrl = resolveNextPageUrl(baseUrl, data?._links?.next);
  }

  return items;
}

/**
 * Lists Confluence spaces visible to the Forge app (Tasks S3, Admin Wizard).
 */
export async function fetchConfluenceSpaces({ apiBaseUrl, cloudId, systemToken, limit = 50 }) {
  const baseUrl = resolveProductBaseUrl({ apiBaseUrl, cloudId, product: 'confluence' });
  const results = await fetchPaginatedResults({
    baseUrl,
    initialPath: `/wiki/api/v2/spaces?limit=${limit}`,
    systemToken,
  });

  return results.map((space) => ({
    id: String(space.id),
    key: space.key ?? null,
    name: space.name ?? '',
    type: space.type ?? null,
    status: space.status ?? null,
  }));
}

/**
 * Fetches all current pages (with storage body) inside a numeric Confluence space ID (Tasks S3, B05).
 */
export async function fetchConfluencePages({
  apiBaseUrl,
  cloudId,
  systemToken,
  spaceId,
  limit = 100,
}) {
  if (!spaceId) {
    throw new AtlassianApiError('Confluence spaceId is required', { status: 400 });
  }

  const baseUrl = resolveProductBaseUrl({ apiBaseUrl, cloudId, product: 'confluence' });
  const initialPath = `/wiki/api/v2/spaces/${encodeURIComponent(spaceId)}/pages?body-format=storage&status=current&limit=${limit}`;
  const results = await fetchPaginatedResults({ baseUrl, initialPath, systemToken });

  return results.map((page) => ({
    id: String(page.id),
    title: page.title ?? '',
    status: page.status ?? 'current',
    version: page.version?.number ?? null,
    updatedAt: page.version?.createdAt ?? null,
    bodyStorage: page.body?.storage?.value ?? '',
  }));
}

/**
 * Fetches labels attached to a Confluence page (Tasks S3, B05).
 * Requires `read:label:confluence` (and `read:page:confluence`) in manifest scopes.
 */
export async function fetchConfluencePageLabels({
  apiBaseUrl,
  cloudId,
  systemToken,
  pageId,
  limit = 100,
}) {
  if (!pageId) {
    throw new AtlassianApiError('Confluence pageId is required', { status: 400 });
  }

  const baseUrl = resolveProductBaseUrl({ apiBaseUrl, cloudId, product: 'confluence' });
  const initialPath = `/wiki/api/v2/pages/${encodeURIComponent(pageId)}/labels?limit=${limit}`;
  const results = await fetchPaginatedResults({ baseUrl, initialPath, systemToken });

  return results
    .map((label) => (typeof label?.name === 'string' ? label.name.trim() : ''))
    .filter(Boolean);
}

async function fetchJsmPagedResults({ baseUrl, buildPath, systemToken, limit = 50 }) {
  const items = [];
  let start = 0;

  while (true) {
    const url = `${baseUrl}${buildPath(start, limit)}`;
    const data = await atlassianFetchJson({ url, systemToken });
    const values = Array.isArray(data?.values) ? data.values : [];
    items.push(...values);

    if (data?.isLastPage === true || values.length === 0) {
      break;
    }

    start += values.length;
  }

  return items;
}

/**
 * Lists JSM service desks visible to the Forge app (Task S4, Admin Wizard).
 */
export async function fetchJsmServiceDesks({ apiBaseUrl, cloudId, systemToken, limit = 50 }) {
  const baseUrl = resolveProductBaseUrl({ apiBaseUrl, cloudId, product: 'jira' });
  const values = await fetchJsmPagedResults({
    baseUrl,
    buildPath: (start, pageLimit) =>
      `/rest/servicedeskapi/servicedesk?start=${start}&limit=${pageLimit}`,
    systemToken,
    limit,
  });

  return values.map((sd) => ({
    id: String(sd.id),
    projectId: sd.projectId ? String(sd.projectId) : null,
    projectName: sd.projectName ?? '',
    projectKey: sd.projectKey ?? null,
  }));
}

/**
 * Lists JSM organizations (all or scoped to a serviceDeskId) (Tasks S4, B09).
 */
export async function fetchJsmOrganizations({
  apiBaseUrl,
  cloudId,
  systemToken,
  serviceDeskId = null,
  limit = 50,
}) {
  const baseUrl = resolveProductBaseUrl({ apiBaseUrl, cloudId, product: 'jira' });
  const buildPath = serviceDeskId
    ? (start, pageLimit) =>
        `/rest/servicedeskapi/servicedesk/${encodeURIComponent(serviceDeskId)}/organization?start=${start}&limit=${pageLimit}`
    : (start, pageLimit) =>
        `/rest/servicedeskapi/organization?start=${start}&limit=${pageLimit}`;

  const values = await fetchJsmPagedResults({ baseUrl, buildPath, systemToken, limit });

  return values.map((org) => ({
    id: String(org.id),
    name: org.name ?? '',
  }));
}

/**
 * Lists users (customers) belonging to a JSM organization (Tasks S4, B09).
 */
export async function fetchJsmOrgUsers({
  apiBaseUrl,
  cloudId,
  systemToken,
  organizationId,
  limit = 50,
}) {
  if (!organizationId) {
    throw new AtlassianApiError('JSM organizationId is required', { status: 400 });
  }

  const baseUrl = resolveProductBaseUrl({ apiBaseUrl, cloudId, product: 'jira' });
  const values = await fetchJsmPagedResults({
    baseUrl,
    buildPath: (start, pageLimit) =>
      `/rest/servicedeskapi/organization/${encodeURIComponent(organizationId)}/user?start=${start}&limit=${pageLimit}`,
    systemToken,
    limit,
  });

  return values.map((user) => ({
    accountId: user.accountId ?? null,
    emailAddress: typeof user.emailAddress === 'string' ? user.emailAddress.trim().toLowerCase() : null,
    displayName: user.displayName ?? '',
    active: user.active !== false,
  }));
}
