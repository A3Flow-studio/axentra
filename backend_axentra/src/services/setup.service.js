import { fetchJsmRequestTypes, fetchJsmServiceDesks } from '../clients/atlassian.client.js';
import { logger } from '../config/logger.js';
import { query } from '../db/pool.js';
import { getSystemToken } from './tenant.service.js';

// Names a customer-facing "ask for help" request type usually has, in priority order.
const PREFERRED_REQUEST_TYPE_PATTERNS = [
  /\b(get|ask).*(help|support)\b/i,
  /\bsupport\b/i,
  /\b(question|general|inquiry|enquiry)\b/i,
  /\b(bantuan|dukungan|pertanyaan)\b/i,
  /\b(service request|request|incident|issue)\b/i,
];

/**
 * Picks the request type used for portal escalations. Prefers a general support type
 * and otherwise falls back to the first one the service desk exposes.
 */
export function pickRequestType(types = []) {
  const usable = (Array.isArray(types) ? types : []).filter((t) => t && t.id);
  for (const pattern of PREFERRED_REQUEST_TYPE_PATTERNS) {
    const match = usable.find((t) => pattern.test(`${t.name ?? ''}`));
    if (match) return match;
  }
  return usable[0] ?? null;
}

/**
 * Marks the tenant as fully set up once a sync has run against a configured Confluence space.
 */
export async function markSetupCompleted({ tenantId, queryFn = query } = {}) {
  const res = await queryFn(
    `UPDATE tenants
     SET setup_completed = true
     WHERE id = $1
       AND setup_completed = false
       AND kb_space_id IS NOT NULL
       AND kb_space_id <> ''
     RETURNING id`,
    [tenantId]
  );
  return (res?.rows?.length ?? 0) > 0;
}

/**
 * Fills `jsm_request_type_id` when a service desk is configured but no request type was chosen.
 * Without it every escalation fails with JSM_NOT_CONFIGURED. Never throws: setup must not break a sync.
 */
export async function ensureJsmRequestType({
  tenantId,
  apiBaseUrl = null,
  systemToken = null,
  queryFn = query,
  fetchTypesFn = fetchJsmRequestTypes,
  fetchDesksFn = fetchJsmServiceDesks,
  getSystemTokenFn = getSystemToken,
  log = logger,
} = {}) {
  try {
    const tenantRes = await queryFn(
      `SELECT cloud_id, jsm_project_key, jsm_service_desk_id, jsm_request_type_id FROM tenants WHERE id = $1`,
      [tenantId]
    );
    const tenant = tenantRes?.rows?.[0];
    if (!tenant || (!tenant.jsm_service_desk_id && !tenant.jsm_project_key)) {
      return { changed: false, reason: 'no_service_desk' };
    }
    if (tenant.jsm_service_desk_id && tenant.jsm_request_type_id) {
      return { changed: false, reason: 'already_set' };
    }

    let effectiveToken =
      typeof systemToken === 'string' && systemToken.trim() ? systemToken.trim() : null;
    let effectiveApiBaseUrl =
      typeof apiBaseUrl === 'string' && apiBaseUrl.trim() ? apiBaseUrl.trim() : null;

    if (!effectiveToken) {
      try {
        const stored = await getSystemTokenFn(tenantId);
        effectiveToken = stored?.systemToken || null;
        if (!effectiveApiBaseUrl) {
          effectiveApiBaseUrl = stored?.apiBaseUrl || null;
        }
      } catch (err) {
        log.warn(
          { tenantId, code: err?.code ?? null, err: err?.message ?? null },
          'Skipping JSM request type auto-selection: no valid system token available'
        );
        return { changed: false, reason: 'no_system_token' };
      }

      if (!effectiveToken) {
        log.warn(
          { tenantId, code: null, err: null },
          'Skipping JSM request type auto-selection: no valid system token available'
        );
        return { changed: false, reason: 'no_system_token' };
      }
    }

    let serviceDeskId = tenant.jsm_service_desk_id
      ? String(tenant.jsm_service_desk_id).trim()
      : null;
    let resolvedDeskId = null;

    if (!serviceDeskId && tenant.jsm_project_key) {
      const desks = await fetchDesksFn({
        apiBaseUrl: effectiveApiBaseUrl,
        cloudId: tenant.cloud_id,
        systemToken: effectiveToken,
      });
      const targetKey = String(tenant.jsm_project_key).trim().toUpperCase();
      const matched = (Array.isArray(desks) ? desks : []).find(
        (d) => String(d?.projectKey || '').trim().toUpperCase() === targetKey
      );
      if (!matched?.id) {
        log.warn(
          {
            tenantId,
            jsmProjectKey: tenant.jsm_project_key,
            desksFound: Array.isArray(desks) ? desks.length : 0,
          },
          'Could not match JSM project key to a service desk'
        );
        return { changed: false, reason: 'no_service_desk' };
      }

      serviceDeskId = String(matched.id);
      resolvedDeskId = serviceDeskId;
      await queryFn(
        `UPDATE tenants SET jsm_service_desk_id = $2 WHERE id = $1 AND (jsm_service_desk_id IS NULL OR jsm_service_desk_id = '')`,
        [tenantId, serviceDeskId]
      );
      log.info(
        { tenantId, jsmProjectKey: tenant.jsm_project_key, serviceDeskId },
        'Auto-resolved JSM service desk ID from project key'
      );
    }

    if (tenant.jsm_request_type_id) {
      return {
        changed: Boolean(resolvedDeskId),
        reason: 'already_set',
        requestTypeId: String(tenant.jsm_request_type_id),
        ...(resolvedDeskId ? { serviceDeskId: resolvedDeskId } : {}),
      };
    }

    const types = await fetchTypesFn({
      apiBaseUrl: effectiveApiBaseUrl,
      cloudId: tenant.cloud_id,
      systemToken: effectiveToken,
      serviceDeskId,
    });
    const chosen = pickRequestType(types);
    if (!chosen) {
      log.warn({ tenantId }, 'JSM service desk exposes no request types; escalations stay disabled');
      return {
        changed: Boolean(resolvedDeskId),
        reason: 'no_request_types',
        ...(resolvedDeskId ? { serviceDeskId: resolvedDeskId } : {}),
      };
    }

    // Guard on NULL so a concurrent admin choice is never overwritten.
    await queryFn(
      `UPDATE tenants SET jsm_request_type_id = $2 WHERE id = $1 AND jsm_request_type_id IS NULL`,
      [tenantId, String(chosen.id)]
    );
    log.info({ tenantId, requestTypeId: chosen.id, name: chosen.name }, 'Auto-selected JSM request type');
    return {
      changed: true,
      requestTypeId: String(chosen.id),
      name: chosen.name,
      ...(resolvedDeskId ? { serviceDeskId: resolvedDeskId } : {}),
    };
  } catch (err) {
    const status = err?.status ?? err?.statusCode ?? null;
    log.warn({ tenantId, status, err: err?.message }, 'Could not auto-select JSM request type');
    return { changed: false, reason: 'error' };
  }
}
