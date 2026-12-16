import { stripTrailingChar } from '../utils/stringSafety.js';

const DEFAULT_TIMEOUT_MS = 15_000;
export const DEFAULT_SYNC_MAX_PAGES = 200;
const DEFAULT_MAX_RETRIES = 3;
const DEFAULT_RETRY_BASE_MS = 500;
const MAX_RETRY_DELAY_MS = 30_000;
const RETRYABLE_STATUSES = new Set([429, 502, 503, 504]);

function defaultSleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseRetryDelayMs(response, attempt, retryBaseMs) {
  const retryAfter = response?.headers?.get?.('retry-after');
  if (retryAfter) {
    const asSeconds = Number(retryAfter);
    if (Number.isFinite(asSeconds) && asSeconds >= 0) {
      return Math.min(MAX_RETRY_DELAY_MS, asSeconds * 1000);
    }
    const asDateMs = Date.parse(retryAfter);
    if (Number.isFinite(asDateMs)) {
      return Math.min(MAX_RETRY_DELAY_MS, Math.max(0, asDateMs - Date.now()));
    }
  }
  return Math.min(MAX_RETRY_DELAY_MS, retryBaseMs * (2 ** attempt));
}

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
  const cleanBase = typeof apiBaseUrl === 'string' ? stripTrailingChar(apiBaseUrl.trim(), '/') : '';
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

  const cleanBase = stripTrailingChar(baseUrl, '/');
  const basePath = stripTrailingChar(new URL(cleanBase).pathname, '/');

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
  maxRetries = DEFAULT_MAX_RETRIES,
  retryBaseMs = DEFAULT_RETRY_BASE_MS,
  sleepFn = defaultSleep,
}) {
  if (!systemToken) {
    throw new AtlassianApiError('Missing Forge system token', { status: 401 });
  }

  const headers = {
    Authorization: `Bearer ${systemToken}`,
    Accept: 'application/json',
  };

  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const isIdempotent = method.toUpperCase() === 'GET';
  const totalAttempts = Math.max(1, maxRetries + 1);

  for (let attempt = 0; attempt < totalAttempts; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(url, {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined,
        signal: controller.signal,
      });

      if (!response.ok) {
        const shouldRetry =
          attempt < totalAttempts - 1 &&
          (response.status === 429 || (isIdempotent && RETRYABLE_STATUSES.has(response.status)));

        if (shouldRetry) {
          const delayMs = parseRetryDelayMs(response, attempt, retryBaseMs);
          await sleepFn(delayMs);
          continue;
        }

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

      const isAbort = err?.name === 'AbortError';
      if (attempt < totalAttempts - 1 && isIdempotent) {
        const delayMs = Math.min(MAX_RETRY_DELAY_MS, retryBaseMs * (2 ** attempt));
        await sleepFn(delayMs);
        continue;
      }

      if (isAbort) {
        throw new AtlassianApiError('Atlassian API request timed out', { status: 504 });
      }
      throw new AtlassianApiError(`Atlassian API network error: ${err?.message || 'unknown'}`, {
        status: 502,
      });
    } finally {
      clearTimeout(timer);
    }
  }
}

async function fetchPaginatedResults({
  baseUrl,
  initialPath,
  systemToken,
  maxItems = undefined,
  maxRetries = DEFAULT_MAX_RETRIES,
  retryBaseMs = DEFAULT_RETRY_BASE_MS,
  sleepFn = defaultSleep,
}) {
  const items = [];
  let nextUrl = `${baseUrl}${initialPath}`;
  const seenUrls = new Set();
  const cap = Number.isInteger(maxItems) && maxItems > 0 ? maxItems : null;

  while (nextUrl) {
    if (seenUrls.has(nextUrl)) break;
    seenUrls.add(nextUrl);

    const data = await atlassianFetchJson({
      url: nextUrl,
      systemToken,
      maxRetries,
      retryBaseMs,
      sleepFn,
    });
    if (Array.isArray(data?.results)) {
      items.push(...data.results);
    }

    if (cap !== null && items.length >= cap) {
      return items.slice(0, cap);
    }

    nextUrl = resolveNextPageUrl(baseUrl, data?._links?.next);
  }

  return items;
}

/**
 * Lists Confluence spaces visible to the Forge app (Tasks S3, Admin Wizard).
 */
export async function fetchConfluenceSpaces({
  apiBaseUrl,
  cloudId,
  systemToken,
  limit = 50,
  maxRetries = DEFAULT_MAX_RETRIES,
  retryBaseMs = DEFAULT_RETRY_BASE_MS,
  sleepFn = defaultSleep,
}) {
  const baseUrl = resolveProductBaseUrl({ apiBaseUrl, cloudId, product: 'confluence' });
  const results = await fetchPaginatedResults({
    baseUrl,
    initialPath: `/wiki/api/v2/spaces?limit=${limit}`,
    systemToken,
    maxRetries,
    retryBaseMs,
    sleepFn,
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
 * Fetches current pages (with storage body) inside a Confluence space ID up to maxPages (Tasks S3, B05).
 */
export async function fetchConfluencePages({
  apiBaseUrl,
  cloudId,
  systemToken,
  spaceId,
  limit = 100,
  maxPages = DEFAULT_SYNC_MAX_PAGES,
  maxRetries = DEFAULT_MAX_RETRIES,
  retryBaseMs = DEFAULT_RETRY_BASE_MS,
  sleepFn = defaultSleep,
}) {
  if (!spaceId) {
    throw new AtlassianApiError('Confluence spaceId is required', { status: 400 });
  }

  const baseUrl = resolveProductBaseUrl({ apiBaseUrl, cloudId, product: 'confluence' });
  const effectiveCap = Number.isInteger(maxPages) && maxPages > 0 ? maxPages : DEFAULT_SYNC_MAX_PAGES;
  const pageLimit = Math.min(limit, effectiveCap);
  const initialPath = `/wiki/api/v2/spaces/${encodeURIComponent(spaceId)}/pages?body-format=storage&status=current&limit=${pageLimit}`;
  const results = await fetchPaginatedResults({
    baseUrl,
    initialPath,
    systemToken,
    maxItems: effectiveCap,
    maxRetries,
    retryBaseMs,
    sleepFn,
  });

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
  maxRetries = DEFAULT_MAX_RETRIES,
  retryBaseMs = DEFAULT_RETRY_BASE_MS,
  sleepFn = defaultSleep,
}) {
  if (!pageId) {
    throw new AtlassianApiError('Confluence pageId is required', { status: 400 });
  }

  const baseUrl = resolveProductBaseUrl({ apiBaseUrl, cloudId, product: 'confluence' });
  const initialPath = `/wiki/api/v2/pages/${encodeURIComponent(pageId)}/labels?limit=${limit}`;
  const results = await fetchPaginatedResults({
    baseUrl,
    initialPath,
    systemToken,
    maxRetries,
    retryBaseMs,
    sleepFn,
  });

  return results
    .map((label) => (typeof label?.name === 'string' ? label.name.trim() : ''))
    .filter(Boolean);
}

async function fetchJsmPagedResults({
  baseUrl,
  buildPath,
  systemToken,
  limit = 50,
  maxRetries = DEFAULT_MAX_RETRIES,
  retryBaseMs = DEFAULT_RETRY_BASE_MS,
  sleepFn = defaultSleep,
}) {
  const items = [];
  let start = 0;

  while (true) {
    const url = `${baseUrl}${buildPath(start, limit)}`;
    const data = await atlassianFetchJson({
      url,
      systemToken,
      maxRetries,
      retryBaseMs,
      sleepFn,
    });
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
export async function fetchJsmServiceDesks({
  apiBaseUrl,
  cloudId,
  systemToken,
  limit = 50,
  maxRetries = DEFAULT_MAX_RETRIES,
  retryBaseMs = DEFAULT_RETRY_BASE_MS,
  sleepFn = defaultSleep,
}) {
  const baseUrl = resolveProductBaseUrl({ apiBaseUrl, cloudId, product: 'jira' });
  const values = await fetchJsmPagedResults({
    baseUrl,
    buildPath: (start, pageLimit) =>
      `/rest/servicedeskapi/servicedesk?start=${start}&limit=${pageLimit}`,
    systemToken,
    limit,
    maxRetries,
    retryBaseMs,
    sleepFn,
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
  maxRetries = DEFAULT_MAX_RETRIES,
  retryBaseMs = DEFAULT_RETRY_BASE_MS,
  sleepFn = defaultSleep,
}) {
  const baseUrl = resolveProductBaseUrl({ apiBaseUrl, cloudId, product: 'jira' });
  const buildPath = serviceDeskId
    ? (start, pageLimit) =>
        `/rest/servicedeskapi/servicedesk/${encodeURIComponent(serviceDeskId)}/organization?start=${start}&limit=${pageLimit}`
    : (start, pageLimit) =>
        `/rest/servicedeskapi/organization?start=${start}&limit=${pageLimit}`;

  const values = await fetchJsmPagedResults({
    baseUrl,
    buildPath,
    systemToken,
    limit,
    maxRetries,
    retryBaseMs,
    sleepFn,
  });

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
  maxRetries = DEFAULT_MAX_RETRIES,
  retryBaseMs = DEFAULT_RETRY_BASE_MS,
  sleepFn = defaultSleep,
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
    maxRetries,
    retryBaseMs,
    sleepFn,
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
 * Reads the current status name of one JSM request (e.g. "Open", "In Progress", "Resolved").
 */
export async function fetchJsmRequestStatus({ apiBaseUrl, cloudId, systemToken, issueKey }) {
  if (!issueKey) {
    throw new AtlassianApiError('issueKey is required', { status: 400 });
  }
  const baseUrl = resolveProductBaseUrl({ apiBaseUrl, cloudId, product: 'jira' });
  const data = await atlassianFetchJson({
    url: `${baseUrl}/rest/servicedeskapi/request/${encodeURIComponent(issueKey)}`,
    systemToken,
    maxRetries: 0,
    timeoutMs: 5000,
  });
  const status = data?.currentStatus?.status;
  return typeof status === 'string' && status.trim() ? status.trim() : null;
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
