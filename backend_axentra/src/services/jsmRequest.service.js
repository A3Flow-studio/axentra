import { query } from '../db/pool.js';
import { logger } from '../config/logger.js';
import { createJsmRequest, fetchJsmRequestStatus } from '../clients/atlassian.client.js';
import { getSystemToken } from './tenant.service.js';
import { ensureJsmRequestType } from './setup.service.js';

const DEFAULT_REQUEST_LIMIT = 50;
const MAX_REQUEST_LIMIT = 100;
const MAX_TRANSCRIPT_CHARS = 3000;
const TERMINAL_STATUS_PATTERN = /^(resolved|closed|done|canceled|cancelled|declined|completed|selesai|ditutup)$/i;
const STATUS_REFRESH_MIN_INTERVAL_MS = 60_000;
const FORCE_REFRESH_MIN_INTERVAL_MS = 5_000;
const MAX_STATUS_REFRESH_PER_LIST = 10;

export class JsmRequestError extends Error {
  constructor(message, statusCode = 400, code = 'JSM_REQUEST_ERROR') {
    super(message);
    this.name = 'JsmRequestError';
    this.status = statusCode;
    this.statusCode = statusCode;
    this.code = code;
  }
}

function toIsoString(value) {
  if (value instanceof Date) return value.toISOString();
  return value ? String(value) : new Date().toISOString();
}

function clampRequestLimit(limit) {
  const parsed = Number(limit);
  if (!Number.isFinite(parsed) || parsed <= 0) return DEFAULT_REQUEST_LIMIT;
  return Math.min(MAX_REQUEST_LIMIT, Math.floor(parsed));
}

function formatConversationTranscript(messages = []) {
  if (!Array.isArray(messages) || messages.length === 0) return '';
  const lines = messages.map((m) => {
    const speaker = m.role === 'assistant' ? 'Assistant' : 'User';
    return `[${speaker}] ${String(m.content || '').trim()}`;
  });
  const combined = `Conversation context:\n${lines.join('\n')}`;
  if (combined.length <= MAX_TRANSCRIPT_CHARS) return combined;
  return `${combined.slice(0, MAX_TRANSCRIPT_CHARS - 3)}...`;
}

function buildUpstreamDescription({ detailsText, orgName, priority, transcript }) {
  const sections = [];
  if (detailsText) {
    sections.push(detailsText);
  }
  const metaParts = [];
  if (orgName && String(orgName).trim()) {
    metaParts.push(`Organization: ${String(orgName).trim()}`);
  }
  if (priority && String(priority).trim()) {
    metaParts.push(`Priority: ${String(priority).trim()}`);
  }
  if (metaParts.length > 0) {
    sections.push(metaParts.join(' | '));
  }
  if (transcript && transcript !== detailsText) {
    sections.push(transcript);
  }
  return sections.join('\n\n');
}

export function formatClientRequest(row, extra = {}) {
  const createdIso = toIsoString(row.created_at);
  const resolvedOrgName = extra.orgName || row.org_name || null;
  const resolvedPriority = extra.priority || row.priority || null;
  return {
    id: row.id,
    conversationId: row.conversation_id ?? null,
    jsmRequestKey: row.jsm_request_key || 'PENDING',
    summary: row.summary,
    description: row.details || '',
    status: row.status,
    ...(resolvedOrgName ? { orgName: resolvedOrgName } : {}),
    ...(resolvedPriority ? { priority: resolvedPriority } : {}),
    ...(typeof extra.usedFallback === 'boolean' ? { usedFallback: extra.usedFallback } : {}),
    ...(typeof extra.demoSimulated === 'boolean' ? { demoSimulated: extra.demoSimulated } : {}),
    createdAt: createdIso,
    updatedAt: createdIso,
  };
}

/**
 * Service for Client Portal escalation requests to Jira Service Management (Task A05).
 */
export function createJsmRequestService({
  queryFn = query,
  getSystemTokenFn = getSystemToken,
  createJsmRequestFn = createJsmRequest,
  fetchRequestStatusFn = fetchJsmRequestStatus,
  ensureJsmRequestTypeFn = ensureJsmRequestType,
  now = () => Date.now(),
} = {}) {
  // issueKey -> last time JSM was asked, so opening the list repeatedly does not hammer Atlassian.
  const lastStatusCheck = new Map();
  async function createEscalationRequest({
    tenantId,
    clientUserId,
    summary,
    details = '',
    conversationId = null,
    orgName = null,
    priority = null,
  } = {}) {
    const cleanSummary = typeof summary === 'string' ? summary.trim() : '';
    const cleanDetails = typeof details === 'string' ? details.trim() : '';
    const cleanOrgName = typeof orgName === 'string' && orgName.trim() ? orgName.trim() : null;
    const cleanPriority = typeof priority === 'string' && priority.trim() ? priority.trim() : null;

    let transcript = '';
    if (conversationId != null) {
      const convRes = await queryFn(
        `SELECT id
         FROM conversations
         WHERE id = $1 AND tenant_id = $2 AND client_user_id = $3
         LIMIT 1`,
        [Number(conversationId), tenantId, clientUserId]
      );
      if (!convRes?.rows?.[0]) {
        return null;
      }

      const msgRes = await queryFn(
        `SELECT role, content
         FROM messages
         WHERE conversation_id = $1
         ORDER BY created_at ASC, id ASC`,
        [Number(conversationId)]
      );
      transcript = formatConversationTranscript(msgRes?.rows ?? []);
    }

    const [tenantRes, userRes] = await Promise.all([
      queryFn(
        `SELECT id, cloud_id, jsm_project_key, jsm_service_desk_id, jsm_request_type_id, demo_mode
         FROM tenants
         WHERE id = $1
         LIMIT 1`,
        [tenantId]
      ),
      queryFn(
        `SELECT id, email, name, jsm_account_id
         FROM client_users
         WHERE id = $1 AND tenant_id = $2
         LIMIT 1`,
        [clientUserId, tenantId]
      ),
    ]);

    const tenantRow = tenantRes?.rows?.[0];
    if (!tenantRow) {
      throw new JsmRequestError('Tenant not found', 404, 'TENANT_NOT_FOUND');
    }

    const userRow = userRes?.rows?.[0] || null;
    const isDemoMode = Boolean(tenantRow.demo_mode);
    const hasJsmTarget = Boolean(tenantRow.jsm_service_desk_id || tenantRow.jsm_project_key);

    const storedDetails = cleanDetails || transcript || '';
    const upstreamDescription = buildUpstreamDescription({
      detailsText: storedDetails,
      orgName,
      priority,
      transcript: cleanDetails ? transcript : '',
    });

    let created = null;
    let demoSimulated = false;

    if (!hasJsmTarget) {
      if (!isDemoMode) {
        logger.warn(
          {
            tenantId,
            hasServiceDesk: false,
            hasProjectKey: false,
            hasRequestType: Boolean(tenantRow.jsm_request_type_id),
          },
          'Escalation blocked: JSM service desk and project key are both unset'
        );
        throw new JsmRequestError(
          'JSM support integration is not configured yet for this portal.',
          409,
          'JSM_NOT_CONFIGURED'
        );
      }
      demoSimulated = true;
    } else {
      let tokenCtx = null;
      try {
        tokenCtx = await getSystemTokenFn(tenantId);
      } catch (err) {
        if (isDemoMode && ['SYSTEM_TOKEN_MISSING', 'SYSTEM_TOKEN_EXPIRED'].includes(err?.code)) {
          demoSimulated = true;
        } else {
          throw err;
        }
      }

      if (!demoSimulated) {
        let serviceDeskId = tenantRow.jsm_service_desk_id || null;
        let requestTypeId = tenantRow.jsm_request_type_id || null;
        let resolved = null;
        if (!serviceDeskId || !requestTypeId) {
          resolved = await ensureJsmRequestTypeFn({
            tenantId,
            apiBaseUrl: tokenCtx.apiBaseUrl,
            systemToken: tokenCtx.systemToken,
            queryFn,
          });
          serviceDeskId = serviceDeskId || resolved?.serviceDeskId || null;
          requestTypeId = requestTypeId || resolved?.requestTypeId || null;
        }

        if (!serviceDeskId || !requestTypeId) {
          if (isDemoMode) {
            demoSimulated = true;
          } else {
            logger.warn(
              {
                tenantId,
                hasServiceDesk: Boolean(serviceDeskId),
                hasProjectKey: Boolean(tenantRow.jsm_project_key),
                hasRequestType: Boolean(requestTypeId),
                reason: resolved?.reason ?? null,
              },
              'Escalation blocked: could not resolve JSM service desk or request type'
            );
            throw new JsmRequestError(
              'JSM support integration is not configured yet for this portal.',
              409,
              'JSM_NOT_CONFIGURED'
            );
          }
        } else {
          created = await createJsmRequestFn({
            apiBaseUrl: tokenCtx.apiBaseUrl,
            cloudId: tenantRow.cloud_id,
            systemToken: tokenCtx.systemToken,
            serviceDeskId,
            requestTypeId,
            summary: cleanSummary,
            description: upstreamDescription,
            raiseOnBehalfOf: userRow?.jsm_account_id || null,
            reporterName: userRow?.name || null,
            reporterEmail: userRow?.email || null,
          });
        }
      }
    }

    if (demoSimulated) {
      const countRes = await queryFn(
        `SELECT COUNT(*)::int AS cnt FROM requests WHERE tenant_id = $1 AND jsm_request_key LIKE 'DEMO-%'`,
        [tenantId]
      );
      const nextNum = 101 + Number(countRes?.rows?.[0]?.cnt || 0);
      created = {
        issueKey: `DEMO-${nextNum}`,
        status: 'Open (Demo)',
        usedFallback: false,
      };
      logger.info(
        { tenantId, clientUserId, issueKey: created.issueKey },
        'Created simulated DEMO ticket in backup demo mode (J02)'
      );
    } else if (created?.usedFallback) {
      logger.info(
        {
          tenantId,
          clientUserId,
          issueKey: created.issueKey,
          fallbackReason: created.fallbackReason,
        },
        'JSM request created with app-reporter fallback (A05)'
      );
    }

    const savedRes = await queryFn(
      `INSERT INTO requests (
         tenant_id,
         client_user_id,
         conversation_id,
         summary,
         details,
         jsm_request_key,
         status,
         org_name,
         priority
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING id, conversation_id, summary, details, jsm_request_key, status, org_name, priority, created_at`,
      [
        tenantId,
        clientUserId,
        conversationId != null ? Number(conversationId) : null,
        cleanSummary,
        storedDetails || null,
        created.issueKey || null,
        created.status || 'Open',
        cleanOrgName,
        cleanPriority,
      ]
    );

    await queryFn(
      `INSERT INTO access_log (tenant_id, client_user_id, action, article_id)
       VALUES ($1, $2, 'create_request', NULL)`,
      [tenantId, clientUserId]
    );

    const saved = savedRes.rows[0];
    return formatClientRequest(saved, {
      orgName: cleanOrgName,
      priority: cleanPriority,
      usedFallback: Boolean(created.usedFallback),
      ...(demoSimulated ? { demoSimulated: true } : {}),
    });
  }

  async function listClientRequests({
    tenantId,
    clientUserId,
    limit = DEFAULT_REQUEST_LIMIT,
    forceRefresh = false,
  } = {}) {
    const cappedLimit = clampRequestLimit(limit);
    const res = await queryFn(
      `SELECT id, conversation_id, summary, details, jsm_request_key, status, org_name, priority, created_at
       FROM requests
       WHERE tenant_id = $1 AND client_user_id = $2
       ORDER BY created_at DESC, id DESC
       LIMIT $3`,
      [tenantId, clientUserId, cappedLimit]
    );

    const rows = res?.rows ?? [];
    await refreshOpenRequestStatuses({ tenantId, rows, forceRefresh });
    return {
      requests: rows.map((row) => formatClientRequest(row)),
    };
  }

  // Best effort: the portal list shows the live JSM status instead of the status at creation time.
  // Any failure (no token, JSM down, deleted ticket) just leaves the stored status in place.
  async function refreshOpenRequestStatuses({ tenantId, rows, forceRefresh = false }) {
    const minIntervalMs = forceRefresh
      ? FORCE_REFRESH_MIN_INTERVAL_MS
      : STATUS_REFRESH_MIN_INTERVAL_MS;
    const candidates = rows
      .filter(
        (row) =>
          row.jsm_request_key &&
          !/^(DEMO-|PENDING)/i.test(row.jsm_request_key) &&
          !TERMINAL_STATUS_PATTERN.test(String(row.status || '')) &&
          now() - (lastStatusCheck.get(row.jsm_request_key) ?? 0) > minIntervalMs
      )
      .sort(
        (a, b) =>
          (lastStatusCheck.get(a.jsm_request_key) ?? 0) -
          (lastStatusCheck.get(b.jsm_request_key) ?? 0)
      )
      .slice(0, MAX_STATUS_REFRESH_PER_LIST);
    if (candidates.length === 0) return;

    try {
      const tenantRes = await queryFn('SELECT cloud_id FROM tenants WHERE id = $1 LIMIT 1', [tenantId]);
      const cloudId = tenantRes?.rows?.[0]?.cloud_id;
      const tokenCtx = await getSystemTokenFn(tenantId);
      await Promise.all(
        candidates.map(async (row) => {
          lastStatusCheck.set(row.jsm_request_key, now());
          try {
            const status = await fetchRequestStatusFn({
              apiBaseUrl: tokenCtx.apiBaseUrl,
              cloudId,
              systemToken: tokenCtx.systemToken,
              issueKey: row.jsm_request_key,
            });
            if (status && status !== row.status) {
              await queryFn('UPDATE requests SET status = $2 WHERE id = $1 AND tenant_id = $3', [
                row.id,
                status,
                tenantId,
              ]);
              row.status = status;
            }
          } catch {
            // keep the stored status
          }
        })
      );
    } catch {
      // no usable system token: keep stored statuses
    }
  }

  return {
    createEscalationRequest,
    listClientRequests,
  };
}

const defaultJsmRequestService = createJsmRequestService();

export const { createEscalationRequest, listClientRequests } = defaultJsmRequestService;
