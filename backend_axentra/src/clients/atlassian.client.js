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

async function atlassianFetchJson({
  url,
  systemToken,
  method = 'GET',
  body = undefined,
  timeoutMs = DEFAULT_TIMEOUT_MS,
}) {
  if (!systemToken) {
    throw new AtlassianApiError('Missing Forge system token', { status: 401 });
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const headers = {
    Authorization: `Bearer ${systemToken}`,
    Accept: 'application/json',
  };

  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  try {
    const response = await fetch(url, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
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

    if (response.status === 204) {
      return null;
    }

    const rawText = await response.text();
    if (!rawText) {
      return null;
    }
    return JSON.parse(rawText);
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

/**
 * Lists JSM request types for a service desk (Task S5, Admin Wizard).
 */
export async function fetchJsmRequestTypes({
  apiBaseUrl,
  cloudId,
  systemToken,
  serviceDeskId,
  limit = 50,
}) {
  if (!serviceDeskId) {
    throw new AtlassianApiError('JSM serviceDeskId is required', { status: 400 });
  }

  const baseUrl = resolveProductBaseUrl({ apiBaseUrl, cloudId, product: 'jira' });
  const values = await fetchJsmPagedResults({
    baseUrl,
    buildPath: (start, pageLimit) =>
      `/rest/servicedeskapi/servicedesk/${encodeURIComponent(serviceDeskId)}/requesttype?start=${start}&limit=${pageLimit}`,
    systemToken,
    limit,
  });

  return values.map((rt) => ({
    id: String(rt.id),
    name: rt.name ?? '',
    description: rt.description ?? '',
    helpText: rt.helpText ?? '',
  }));
}

function buildFallbackReporterHeader({ reporterName, reporterEmail }) {
  const parts = [reporterName, reporterEmail].map((v) => (typeof v === 'string' ? v.trim() : '')).filter(Boolean);
  if (parts.length === 0) return '';
  if (reporterName && reporterEmail) {
    return `Reported on behalf of: ${reporterName.trim()} (${reporterEmail.trim()})`;
  }
  return `Reported on behalf of: ${parts[0]}`;
}

function formatCreatedJsmRequest(created, { usedFallback = false, fallbackReason = null } = {}) {
  return {
    issueId: created.issueId ? String(created.issueId) : null,
    issueKey: created.issueKey ?? null,
    serviceDeskId: created.serviceDeskId ? String(created.serviceDeskId) : null,
    requestTypeId: created.requestTypeId ? String(created.requestTypeId) : null,
    status: created.currentStatus?.status ?? 'Open',
    reporterAccountId: created.reporter?.accountId ?? null,
    usedFallback,
    fallbackReason,
  };
}

/**
 * Creates a JSM customer request, optionally on behalf of a customer (`raiseOnBehalfOf`).
 * Falls back to app-reported ticket with customer details in description if `raiseOnBehalfOf`
 * is rejected (400/403) for portal-only customers or permission limits (Tasks S5, A05).
 */
export async function createJsmRequest({
  apiBaseUrl,
  cloudId,
  systemToken,
  serviceDeskId,
  requestTypeId,
  summary,
  description = '',
  raiseOnBehalfOf = null,
  reporterName = null,
  reporterEmail = null,
}) {
  if (!serviceDeskId || !requestTypeId || !summary?.trim()) {
    throw new AtlassianApiError('serviceDeskId, requestTypeId, and summary are required', {
      status: 400,
    });
  }

  const baseUrl = resolveProductBaseUrl({ apiBaseUrl, cloudId, product: 'jira' });
  const url = `${baseUrl}/rest/servicedeskapi/request`;
  const cleanSummary = summary.trim();
  const cleanDescription = typeof description === 'string' ? description.trim() : '';
  const reporterHeader = buildFallbackReporterHeader({ reporterName, reporterEmail });

  const buildPayload = ({ includeOnBehalfOf }) => {
    const finalDescription =
      !includeOnBehalfOf && reporterHeader
        ? [reporterHeader, cleanDescription].filter(Boolean).join('\n\n')
        : cleanDescription;

    const payload = {
      serviceDeskId: String(serviceDeskId),
      requestTypeId: String(requestTypeId),
      requestFieldValues: {
        summary: cleanSummary,
        ...(finalDescription ? { description: finalDescription } : {}),
      },
    };

    if (includeOnBehalfOf && raiseOnBehalfOf) {
      payload.raiseOnBehalfOf = String(raiseOnBehalfOf);
    }

    return payload;
  };

  if (raiseOnBehalfOf) {
    try {
      const created = await atlassianFetchJson({
        url,
        systemToken,
        method: 'POST',
        body: buildPayload({ includeOnBehalfOf: true }),
      });
      return formatCreatedJsmRequest(created, { usedFallback: false });
    } catch (err) {
      if (!(err instanceof AtlassianApiError) || ![400, 403].includes(err.status)) {
        throw err;
      }

      const fallbackCreated = await atlassianFetchJson({
        url,
        systemToken,
        method: 'POST',
        body: buildPayload({ includeOnBehalfOf: false }),
      });
      return formatCreatedJsmRequest(fallbackCreated, {
        usedFallback: true,
        fallbackReason: `raiseOnBehalfOf rejected with HTTP ${err.status}`,
      });
    }
  }

  const created = await atlassianFetchJson({
    url,
    systemToken,
    method: 'POST',
    body: buildPayload({ includeOnBehalfOf: false }),
  });
  return formatCreatedJsmRequest(created, { usedFallback: false });
}

/**
 * Creates a Confluence page in storage format (Task J01).
 * Requires `write:page:confluence` scope when running via Forge system token.
 */
export async function createConfluencePage({
  apiBaseUrl,
  cloudId,
  systemToken,
  spaceId,
  title,
  bodyStorage,
  status = 'current',
}) {
  if (!spaceId || !title?.trim()) {
    throw new AtlassianApiError('Confluence spaceId and title are required', { status: 400 });
  }

  const baseUrl = resolveProductBaseUrl({ apiBaseUrl, cloudId, product: 'confluence' });
  const created = await atlassianFetchJson({
    url: `${baseUrl}/wiki/api/v2/pages`,
    systemToken,
    method: 'POST',
    body: {
      spaceId: String(spaceId),
      status,
      title: title.trim(),
      body: {
        representation: 'storage',
        value: bodyStorage || '<p></p>',
      },
    },
  });

  return {
    id: String(created.id),
    title: created.title ?? title.trim(),
    status: created.status ?? status,
  };
}

/**
 * Attaches global labels to a Confluence page (Task J01).
 */
export async function addConfluencePageLabels({
  apiBaseUrl,
  cloudId,
  systemToken,
  pageId,
  labels = [],
}) {
  if (!pageId) {
    throw new AtlassianApiError('Confluence pageId is required', { status: 400 });
  }

  const normalized = labels
    .map((l) => (typeof l === 'string' ? l.trim().toLowerCase() : ''))
    .filter(Boolean);
  if (normalized.length === 0) return [];

  const baseUrl = resolveProductBaseUrl({ apiBaseUrl, cloudId, product: 'confluence' });
  await atlassianFetchJson({
    url: `${baseUrl}/wiki/rest/api/content/${encodeURIComponent(pageId)}/label`,
    systemToken,
    method: 'POST',
    body: normalized.map((name) => ({ prefix: 'global', name })),
  });

  return normalized;
}

/**
 * Creates a JSM organization (Task J01).
 */
export async function createJsmOrganization({ apiBaseUrl, cloudId, systemToken, name }) {
  if (!name?.trim()) {
    throw new AtlassianApiError('JSM organization name is required', { status: 400 });
  }

  const baseUrl = resolveProductBaseUrl({ apiBaseUrl, cloudId, product: 'jira' });
  const created = await atlassianFetchJson({
    url: `${baseUrl}/rest/servicedeskapi/organization`,
    systemToken,
    method: 'POST',
    body: { name: name.trim() },
  });

  return {
    id: String(created.id),
    name: created.name ?? name.trim(),
  };
}

/**
 * Links an existing JSM organization to a service desk (Task J01).
 */
export async function addOrganizationToServiceDesk({
  apiBaseUrl,
  cloudId,
  systemToken,
  serviceDeskId,
  organizationId,
}) {
  if (!serviceDeskId || !organizationId) {
    throw new AtlassianApiError('serviceDeskId and organizationId are required', { status: 400 });
  }

  const baseUrl = resolveProductBaseUrl({ apiBaseUrl, cloudId, product: 'jira' });
  await atlassianFetchJson({
    url: `${baseUrl}/rest/servicedeskapi/servicedesk/${encodeURIComponent(serviceDeskId)}/organization`,
    systemToken,
    method: 'POST',
    body: { organizationId: Number(organizationId) || String(organizationId) },
  });
}

/**
 * Creates a JSM customer account (Task J01).
 */
export async function createJsmCustomer({
  apiBaseUrl,
  cloudId,
  systemToken,
  displayName,
  email,
}) {
  if (!displayName?.trim() || !email?.trim()) {
    throw new AtlassianApiError('Customer displayName and email are required', { status: 400 });
  }

  const baseUrl = resolveProductBaseUrl({ apiBaseUrl, cloudId, product: 'jira' });
  const created = await atlassianFetchJson({
    url: `${baseUrl}/rest/servicedeskapi/customer`,
    systemToken,
    method: 'POST',
    body: {
      displayName: displayName.trim(),
      email: email.trim().toLowerCase(),
    },
  });

  return {
    accountId: created?.accountId ?? null,
    displayName: created?.displayName ?? displayName.trim(),
    emailAddress: created?.emailAddress ?? email.trim().toLowerCase(),
  };
}

/**
 * Adds customer accountIds to a JSM organization (Task J01).
 */
export async function addUsersToJsmOrganization({
  apiBaseUrl,
  cloudId,
  systemToken,
  organizationId,
  accountIds = [],
}) {
  if (!organizationId || !Array.isArray(accountIds) || accountIds.length === 0) {
    return;
  }

  const baseUrl = resolveProductBaseUrl({ apiBaseUrl, cloudId, product: 'jira' });
  await atlassianFetchJson({
    url: `${baseUrl}/rest/servicedeskapi/organization/${encodeURIComponent(organizationId)}/user`,
    systemToken,
    method: 'POST',
    body: { accountIds },
  });
}
