import { query } from '../db/pool.js';
import { logger } from '../config/logger.js';
import { createJsmRequest } from '../clients/atlassian.client.js';
import { getSystemToken } from './tenant.service.js';

const DEFAULT_REQUEST_LIMIT = 50;
const MAX_REQUEST_LIMIT = 100;
const MAX_TRANSCRIPT_CHARS = 3000;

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
  return {
    id: row.id,
    conversationId: row.conversation_id ?? null,
    jsmRequestKey: row.jsm_request_key || 'PENDING',
    summary: row.summary,
    description: row.details || '',
    status: row.status,
    ...(extra.orgName ? { orgName: extra.orgName } : {}),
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
} = {}) {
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
        `SELECT id, cloud_id, jsm_service_desk_id, jsm_request_type_id, demo_mode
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
    const hasJsmConfig = Boolean(tenantRow.jsm_service_desk_id && tenantRow.jsm_request_type_id);

    const storedDetails = cleanDetails || transcript || '';
    const upstreamDescription = buildUpstreamDescription({
      detailsText: storedDetails,
      orgName,
      priority,
      transcript: cleanDetails ? transcript : '',
    });

    let created = null;
    let demoSimulated = false;

    if (!hasJsmConfig) {
      if (!isDemoMode) {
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
        created = await createJsmRequestFn({
          apiBaseUrl: tokenCtx.apiBaseUrl,
          cloudId: tenantRow.cloud_id,
          systemToken: tokenCtx.systemToken,
          serviceDeskId: tenantRow.jsm_service_desk_id,
          requestTypeId: tenantRow.jsm_request_type_id,
          summary: cleanSummary,
          description: upstreamDescription,
          raiseOnBehalfOf: userRow?.jsm_account_id || null,
          reporterName: userRow?.name || null,
          reporterEmail: userRow?.email || null,
        });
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
         status
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id, conversation_id, summary, details, jsm_request_key, status, created_at`,
      [
        tenantId,
        clientUserId,
        conversationId != null ? Number(conversationId) : null,
        cleanSummary,
        storedDetails || null,
        created.issueKey || null,
        created.status || 'Open',
      ]
    );

    await queryFn(
      `INSERT INTO access_log (tenant_id, client_user_id, action, article_id)
       VALUES ($1, $2, 'create_request', NULL)`,
      [tenantId, clientUserId]
    );

    const saved = savedRes.rows[0];
    return formatClientRequest(saved, {
      orgName: orgName ? String(orgName).trim() : null,
      usedFallback: Boolean(created.usedFallback),
      ...(demoSimulated ? { demoSimulated: true } : {}),
    });
  }

  async function listClientRequests({
    tenantId,
    clientUserId,
    limit = DEFAULT_REQUEST_LIMIT,
  } = {}) {
    const cappedLimit = clampRequestLimit(limit);
    const res = await queryFn(
      `SELECT id, conversation_id, summary, details, jsm_request_key, status, created_at
       FROM requests
       WHERE tenant_id = $1 AND client_user_id = $2
       ORDER BY created_at DESC, id DESC
       LIMIT $3`,
      [tenantId, clientUserId, cappedLimit]
    );

    return {
      requests: (res?.rows ?? []).map((row) => formatClientRequest(row)),
    };
  }

  return {
    createEscalationRequest,
    listClientRequests,
  };
}

const defaultJsmRequestService = createJsmRequestService();

export const { createEscalationRequest, listClientRequests } = defaultJsmRequestService;
