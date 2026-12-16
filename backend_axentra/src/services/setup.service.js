import { fetchJsmRequestTypes } from '../clients/atlassian.client.js';
import { logger } from '../config/logger.js';
import { query } from '../db/pool.js';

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
  apiBaseUrl,
  systemToken,
  queryFn = query,
  fetchTypesFn = fetchJsmRequestTypes,
  log = logger,
} = {}) {
  try {
    const tenantRes = await queryFn(
      `SELECT cloud_id, jsm_service_desk_id, jsm_request_type_id FROM tenants WHERE id = $1`,
      [tenantId]
    );
    const tenant = tenantRes?.rows?.[0];
    if (!tenant || !tenant.jsm_service_desk_id || tenant.jsm_request_type_id) {
      return { changed: false, reason: tenant?.jsm_request_type_id ? 'already_set' : 'no_service_desk' };
    }

    const types = await fetchTypesFn({
      apiBaseUrl,
      cloudId: tenant.cloud_id,
      systemToken,
      serviceDeskId: tenant.jsm_service_desk_id,
    });
    const chosen = pickRequestType(types);
    if (!chosen) {
      log.warn({ tenantId }, 'JSM service desk exposes no request types; escalations stay disabled');
      return { changed: false, reason: 'no_request_types' };
    }

    // Guard on NULL so a concurrent admin choice is never overwritten.
    await queryFn(
      `UPDATE tenants SET jsm_request_type_id = $2 WHERE id = $1 AND jsm_request_type_id IS NULL`,
      [tenantId, String(chosen.id)]
    );
    log.info({ tenantId, requestTypeId: chosen.id, name: chosen.name }, 'Auto-selected JSM request type');
    return { changed: true, requestTypeId: String(chosen.id), name: chosen.name };
  } catch (err) {
    log.warn({ tenantId, err: err?.message }, 'Could not auto-select JSM request type');
    return { changed: false, reason: 'error' };
  }
}
