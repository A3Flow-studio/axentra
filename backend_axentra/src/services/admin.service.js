import { query } from '../db/pool.js';
import {
  fetchConfluenceSpaces,
  fetchJsmServiceDesks,
} from '../clients/atlassian.client.js';
import { saveSystemToken } from './tenant.service.js';
import { createAudienceFilter } from './audienceFilter.service.js';
import { analyzeAudienceLabels } from './labelParser.service.js';
import { isValidEmailAddress, stripTrailingChar } from '../utils/stringSafety.js';

const DEFAULT_DAILY_AI_LIMIT = 200;
// PostgreSQL `integer` ceiling: larger ids would raise a 500 in the driver.
const MAX_INT4 = 2_147_483_647;
const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export class AdminServiceError extends Error {
  constructor(message, statusCode = 400, code = undefined) {
    super(message);
    this.name = 'AdminServiceError';
    this.statusCode = statusCode;
    if (code) this.code = code;
  }
}

/**
 * Validates a lowercase slug or org code (a-z, 0-9, single hyphens, no leading/trailing hyphen)
 * in linear O(n) time without backtracking regexes.
 */
export function isValidSlugOrCode(value, maxLength = 64) {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > maxLength) return false;
  if (trimmed.startsWith('-') || trimmed.endsWith('-')) return false;

  let prevHyphen = false;
  for (let i = 0; i < trimmed.length; i += 1) {
    const ch = trimmed[i];
    const isLowerAlpha = ch >= 'a' && ch <= 'z';
    const isDigit = ch >= '0' && ch <= '9';
    if (isLowerAlpha || isDigit) {
      prevHyphen = false;
      continue;
    }
    if (ch === '-' && !prevHyphen) {
      prevHyphen = true;
      continue;
    }
    return false;
  }
  return true;
}

function toIsoStringOrNull(value) {
  if (!value) return null;
  if (value instanceof Date) return value.toISOString();
  return String(value);
}

function buildExcerpt(bodyText, maxLen = 180) {
  const clean = String(bodyText || '').replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  const slice = clean.slice(0, maxLen - 3);
  const lastSpace = slice.lastIndexOf(' ');
  const cut = lastSpace >= Math.floor(maxLen * 0.5) ? slice.slice(0, lastSpace) : slice;
  return `${cut.trimEnd()}...`;
}

function buildConfluencePageUrl(siteUrl, confluencePageId) {
  const base = stripTrailingChar(String(siteUrl || '').trim(), '/');
  const pageId = String(confluencePageId || '').trim();
  if (!base || !pageId) return '';
  return `${base}/wiki/pages/${encodeURIComponent(pageId)}`;
}

function buildConfluenceCreateUrl(siteUrl, title) {
  const base = stripTrailingChar(String(siteUrl || '').trim(), '/');
  const cleanTitle = String(title || '').trim().slice(0, 120);
  if (!base) return '';
  return `${base}/wiki/create-content/page?title=${encodeURIComponent(cleanTitle)}`;
}

function formatSettingsRow(row) {
  return {
    assistantEnabled: row.assistant_enabled !== false,
    defaultLanguage: row.default_language === 'id' ? 'id' : 'en',
    dailyAiLimit: Number(row.daily_ai_limit) || DEFAULT_DAILY_AI_LIMIT,
    demoDataLoaded: Boolean(row.demo_mode),
    lastSyncAt: toIsoStringOrNull(row.last_sync_at),
    kbSpaceId: row.kb_space_id ?? '',
    jsmProjectKey: row.jsm_project_key ?? '',
    jsmServiceDeskId: row.jsm_service_desk_id ?? '',
    jsmRequestTypeId: row.jsm_request_type_id ?? '',
    portalTitle: row.portal_title ?? '',
    slug: row.slug ?? '',
    setupCompleted: Boolean(row.setup_completed),
  };
}

function computeAdminArticleMeta(row, validOrgCodes, siteUrl) {
  const rawLabels = Array.isArray(row.raw_labels)
    ? row.raw_labels.map((l) => String(l).trim().toLowerCase()).filter(Boolean)
    : [];

  const { rules } = analyzeAudienceLabels(rawLabels);
  const audiences = [];
  let visibility = 'hidden_unlabeled';

  if (rules.some((r) => r.audienceType === 'internal')) {
    visibility = 'hidden_internal';
    audiences.push('aud-internal');
  } else {
    const hasAll = rules.some((r) => r.audienceType === 'all');
    if (hasAll) audiences.push('aud-all');

    const orgCodes = rules
      .filter((r) => r.audienceType === 'org' && r.orgCode)
      .map((r) => r.orgCode);

    for (const code of orgCodes) {
      audiences.push(`aud-org-${code}`);
    }

    const hasMatchedOrg = orgCodes.some((c) => validOrgCodes.has(c));
    if (hasAll || hasMatchedOrg) {
      visibility = 'visible';
    } else if (orgCodes.length > 0) {
      visibility = 'hidden_unmatched';
    } else {
      visibility = 'hidden_unlabeled';
    }
  }

  return {
    id: Number(row.id),
    confluencePageId: String(row.confluence_page_id || ''),
    title: String(row.title || ''),
    rawLabels,
    audiences,
    visibility,
    syncedAt: toIsoStringOrNull(row.synced_at) || new Date().toISOString(),
    confluenceUrl: buildConfluencePageUrl(siteUrl, row.confluence_page_id),
  };
}

function normalizeQuestionKey(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function buildLast7DaysSkeleton(now = new Date()) {
  const days = [];
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  for (let offset = 6; offset >= 0; offset -= 1) {
    const dt = new Date(todayUtc - offset * 24 * 60 * 60 * 1000);
    const dateKey = dt.toISOString().slice(0, 10);
    days.push({
      day: DAY_NAMES[dt.getUTCDay()],
      date: dateKey,
      questions: 0,
      answeredByAi: 0,
      jsmRequests: 0,
    });
  }
  return days;
}

/**
 * Creates the Admin Console PostgreSQL service with injectable queryFn and audienceFilter.
 */
export function createAdminService({
  queryFn = query,
  audienceFilter = createAudienceFilter({ queryFn }),
  fetchConfluenceSpacesFn = fetchConfluenceSpaces,
  fetchJsmServiceDesksFn = fetchJsmServiceDesks,
  saveSystemTokenFn = saveSystemToken,
  nowFn = () => new Date(),
} = {}) {
  async function getAdminOverview({
    tenant,
    cloudId = null,
    apiBaseUrl = null,
    systemToken = null,
    getSyncHistoryFn = null,
  } = {}) {
    const resolvedCloudId = cloudId || tenant?.cloud_id || null;
    const config = {
      kbSpaceId: tenant?.kb_space_id ?? '',
      jsmProjectKey: tenant?.jsm_project_key ?? '',
      jsmServiceDeskId: tenant?.jsm_service_desk_id ?? '',
      portalTitle: tenant?.portal_title ?? '',
      slug: tenant?.slug ?? '',
      defaultLanguage: tenant?.default_language === 'id' ? 'id' : 'en',
      setupCompleted: Boolean(tenant?.setup_completed),
    };

    let spaces = [];
    let jsmProjects = [];

    if (systemToken && tenant?.id) {
      const resolvedApiBaseUrl =
        apiBaseUrl ||
        (resolvedCloudId
          ? `https://api.atlassian.com/ex/confluence/${encodeURIComponent(resolvedCloudId)}`
          : null);

      if (resolvedApiBaseUrl) {
        try {
          await saveSystemTokenFn({
            tenantId: tenant.id,
            apiBaseUrl: resolvedApiBaseUrl,
            systemToken,
          });
        } catch {
          // Best-effort token refresh; never fail /overview if encryption key or storage fails
        }
      }

      const [spacesResult, desksResult] = await Promise.allSettled([
        fetchConfluenceSpacesFn({ apiBaseUrl, cloudId: resolvedCloudId, systemToken }),
        fetchJsmServiceDesksFn({ apiBaseUrl, cloudId: resolvedCloudId, systemToken }),
      ]);

      if (spacesResult.status === 'fulfilled' && Array.isArray(spacesResult.value)) {
        spaces = spacesResult.value.map((s) => ({
          id: String(s.id),
          key: String(s.key || s.id),
          name: String(s.name || s.key || s.id),
        }));
      }

      if (desksResult.status === 'fulfilled' && Array.isArray(desksResult.value)) {
        jsmProjects = desksResult.value.map((sd) => ({
          id: String(sd.projectId || sd.id),
          key: String(sd.projectKey || sd.id),
          name: String(sd.projectName || sd.projectKey || sd.id),
          serviceDeskId: String(sd.id),
        }));
      }
    }

    let lastSyncSummary = null;
    if (typeof getSyncHistoryFn === 'function' && tenant?.id) {
      try {
        const history = await getSyncHistoryFn({ tenantId: tenant.id, limit: 1 });
        const latestRun = history?.runs?.[0];
        if (latestRun) {
          const articlesFound = Number(latestRun.articlesSeen) || 0;
          const articlesVisible = Number(latestRun.articlesVisible) || 0;
          lastSyncSummary = {
            runId: Number(latestRun.id),
            syncedAt: toIsoStringOrNull(latestRun.finishedAt || latestRun.startedAt) || new Date().toISOString(),
            articlesFound,
            articlesVisible,
            unlabeledCount: Math.max(0, articlesFound - articlesVisible),
            orgsFound: Number(latestRun.orgsSeen) || 0,
          };
        }
      } catch {
        lastSyncSummary = null;
      }
    }

    return {
      status: 'ok',
      message: 'Axentra backend connected via Forge Remote.',
      cloudId: resolvedCloudId,
      tenantId: tenant?.id ?? null,
      slug: tenant?.slug ?? null,
      setupCompleted: Boolean(tenant?.setup_completed),
      demoMode: Boolean(tenant?.demo_mode),
      lastSyncAt: toIsoStringOrNull(tenant?.last_sync_at),
      config,
      spaces,
      jsmProjects,
      lastSyncSummary,
    };
  }
  async function getAdminSettings({ tenantId }) {
    const res = await queryFn(
      `SELECT id, slug, portal_title, default_language, assistant_enabled, daily_ai_limit,
              kb_space_id, jsm_project_key, jsm_service_desk_id, jsm_request_type_id,
              demo_mode, setup_completed, last_sync_at
       FROM tenants
       WHERE id = $1
       LIMIT 1`,
      [tenantId]
    );
    const row = res?.rows?.[0];
    if (!row) {
      throw new AdminServiceError('Tenant not found', 404, 'TENANT_NOT_FOUND');
    }
    return formatSettingsRow(row);
  }

  async function updateAdminSettings({ tenantId, patch = {} }) {
    const setClauses = [];
    const params = [tenantId];

    const addField = (column, value) => {
      params.push(value);
      setClauses.push(`${column} = $${params.length}`);
    };

    if (patch.assistantEnabled !== undefined) {
      addField('assistant_enabled', Boolean(patch.assistantEnabled));
    }
    if (patch.defaultLanguage !== undefined) {
      addField('default_language', patch.defaultLanguage === 'id' ? 'id' : 'en');
    }
    if (patch.dailyAiLimit !== undefined) {
      addField('daily_ai_limit', Math.max(10, Math.min(5000, Math.floor(Number(patch.dailyAiLimit)))));
    }
    if (patch.kbSpaceId !== undefined) {
      addField('kb_space_id', patch.kbSpaceId ? String(patch.kbSpaceId).trim() : null);
    }
    if (patch.jsmProjectKey !== undefined) {
      addField('jsm_project_key', patch.jsmProjectKey ? String(patch.jsmProjectKey).trim() : null);
    }
    if (patch.jsmServiceDeskId !== undefined) {
      const nextDeskId = patch.jsmServiceDeskId ? String(patch.jsmServiceDeskId).trim() : null;
      addField('jsm_service_desk_id', nextDeskId);
      if (patch.jsmRequestTypeId === undefined) {
        // A request type belongs to one service desk; switching desks invalidates the old choice.
        // SET expressions read the pre-update row, so IS DISTINCT FROM compares old vs new desk.
        setClauses.push(
          `jsm_request_type_id = CASE WHEN jsm_service_desk_id IS DISTINCT FROM $${params.length} THEN NULL ELSE jsm_request_type_id END`
        );
      }
    }
    if (patch.jsmRequestTypeId !== undefined) {
      addField('jsm_request_type_id', patch.jsmRequestTypeId ? String(patch.jsmRequestTypeId).trim() : null);
    }
    if (patch.portalTitle !== undefined) {
      addField('portal_title', String(patch.portalTitle).trim());
    }
    if (patch.slug !== undefined) {
      const normalizedSlug = String(patch.slug).trim().toLowerCase();
      if (!isValidSlugOrCode(normalizedSlug, 64)) {
        throw new AdminServiceError(
          'Slug must use lowercase letters, numbers, and single hyphens only.',
          400,
          'INVALID_SLUG'
        );
      }
      addField('slug', normalizedSlug);
    }
    if (patch.setupCompleted !== undefined) {
      addField('setup_completed', Boolean(patch.setupCompleted));
    }

    if (setClauses.length === 0) {
      return getAdminSettings({ tenantId });
    }

    try {
      const res = await queryFn(
        `UPDATE tenants
         SET ${setClauses.join(', ')}
         WHERE id = $1
         RETURNING id, slug, portal_title, default_language, assistant_enabled, daily_ai_limit,
                   kb_space_id, jsm_project_key, jsm_service_desk_id, jsm_request_type_id,
                   demo_mode, setup_completed, last_sync_at`,
        params
      );
      const row = res?.rows?.[0];
      if (!row) {
        throw new AdminServiceError('Tenant not found', 404, 'TENANT_NOT_FOUND');
      }
      return formatSettingsRow(row);
    } catch (err) {
      if (err?.code === '23505' && err?.constraint === 'tenants_slug_key') {
        throw new AdminServiceError(
          'Portal slug is already in use by another workspace.',
          409,
          'SLUG_CONFLICT'
        );
      }
      throw err;
    }
  }

  async function getAdminOrgs({ tenantId }) {
    const [orgsRes, labelsRes, usersRes] = await Promise.all([
      queryFn(
        `SELECT
           co.id,
           co.jsm_org_id,
           co.name,
           co.code,
           COUNT(DISTINCT cuo.client_user_id)::int AS member_count,
           (
             SELECT COUNT(DISTINCT a.id)::int
             FROM articles a
             WHERE a.tenant_id = co.tenant_id
               AND EXISTS (
                 SELECT 1 FROM article_audiences aa
                 WHERE aa.article_id = a.id
                   AND (aa.audience_type = 'all' OR aa.client_org_id = co.id)
               )
               AND NOT EXISTS (
                 SELECT 1 FROM article_audiences ai
                 WHERE ai.article_id = a.id AND ai.audience_type = 'internal'
               )
           ) AS visible_article_count
         FROM client_orgs co
         LEFT JOIN client_user_orgs cuo ON cuo.client_org_id = co.id
         WHERE co.tenant_id = $1
         GROUP BY co.id
         ORDER BY co.name ASC, co.id ASC`,
        [tenantId]
      ),
      queryFn(
        `SELECT raw_labels
         FROM articles
         WHERE tenant_id = $1`,
        [tenantId]
      ),
      queryFn(
        `SELECT
           cu.id,
           cu.name,
           cu.email,
           COALESCE(
             ARRAY_AGG(DISTINCT co.code ORDER BY co.code) FILTER (WHERE co.code IS NOT NULL),
             '{}'
           ) AS org_codes
         FROM client_users cu
         LEFT JOIN client_user_orgs cuo ON cuo.client_user_id = cu.id
         LEFT JOIN client_orgs co ON co.id = cuo.client_org_id AND co.tenant_id = cu.tenant_id
         WHERE cu.tenant_id = $1
         GROUP BY cu.id, cu.name, cu.email
         ORDER BY cu.name ASC NULLS LAST, cu.email ASC
         LIMIT 50`,
        [tenantId]
      ),
    ]);

    const orgs = (orgsRes?.rows ?? []).map((row) => ({
      id: Number(row.id),
      jsmOrgId: row.jsm_org_id ?? '',
      name: String(row.name || ''),
      code: String(row.code || ''),
      memberCount: Number(row.member_count) || 0,
      visibleArticleCount: Number(row.visible_article_count) || 0,
    }));

    const validCodes = new Set(orgs.map((o) => o.code.toLowerCase()));
    const orphanSet = new Set();

    for (const row of labelsRes?.rows ?? []) {
      const { rules } = analyzeAudienceLabels(row.raw_labels || []);
      for (const rule of rules) {
        if (rule.audienceType === 'org' && rule.orgCode && !validCodes.has(rule.orgCode)) {
          orphanSet.add(`aud-org-${rule.orgCode}`);
        }
      }
    }

    const previewUsers = (usersRes?.rows ?? []).map((row) => ({
      id: Number(row.id),
      name: String(row.name || row.email || ''),
      email: String(row.email || ''),
      orgCodes: Array.isArray(row.org_codes) ? row.org_codes : [],
    }));

    return {
      orgs,
      orphanOrgLabels: [...orphanSet].sort((a, b) => a.localeCompare(b)),
      previewUsers,
    };
  }

  async function updateAdminOrgCode({ tenantId, orgId, code }) {
    const cleanCode = String(code || '').trim().toLowerCase();
    if (!isValidSlugOrCode(cleanCode, 64)) {
      throw new AdminServiceError(
        'Organization code must use lowercase letters, numbers, and single hyphens only.',
        400,
        'INVALID_ORG_CODE'
      );
    }

    const existingRes = await queryFn(
      'SELECT id, code, name FROM client_orgs WHERE id = $1 AND tenant_id = $2 LIMIT 1',
      [orgId, tenantId]
    );
    const existing = existingRes?.rows?.[0];
    if (!existing) {
      throw new AdminServiceError('Organization not found', 404, 'ORG_NOT_FOUND');
    }

    const oldCode = String(existing.code || '').toLowerCase();

    try {
      await queryFn(
        'UPDATE client_orgs SET code = $3 WHERE id = $1 AND tenant_id = $2 RETURNING id, code',
        [orgId, tenantId, cleanCode]
      );
    } catch (err) {
      if (err?.code === '23505') {
        throw new AdminServiceError(
          `Code "${cleanCode}" is already used by another organization.`,
          409,
          'ORG_CODE_CONFLICT'
        );
      }
      throw err;
    }

    let articlesStillUsingOldCode = 0;
    if (oldCode !== cleanCode) {
      // Reconcile article_audiences for this org so label matching immediately reflects the new code.
      await queryFn(
        `DELETE FROM article_audiences
         WHERE client_org_id = $1 AND audience_type = 'org'`,
        [orgId]
      );

      const articlesRes = await queryFn(
        'SELECT id, raw_labels FROM articles WHERE tenant_id = $1',
        [tenantId]
      );

      for (const art of articlesRes?.rows ?? []) {
        const { rules } = analyzeAudienceLabels(art.raw_labels || []);
        const matchesNewCode = rules.some(
          (r) => r.audienceType === 'org' && r.orgCode === cleanCode
        );
        if (matchesNewCode) {
          await queryFn(
            `INSERT INTO article_audiences (article_id, audience_type, client_org_id)
             VALUES ($1, 'org', $2)`,
            [art.id, orgId]
          );
        }
        if (
          oldCode &&
          rules.some((r) => r.audienceType === 'org' && r.orgCode === oldCode)
        ) {
          articlesStillUsingOldCode += 1;
        }
      }
    }

    const result = await getAdminOrgs({ tenantId });
    if (articlesStillUsingOldCode > 0 && result && typeof result === 'object') {
      // Pages are labeled in Confluence, which we never edit: those pages lose access for this org
      // until their label is changed to the new code.
      return {
        ...result,
        warnings: [
          `${articlesStillUsingOldCode} article(s) still carry the label "aud-org-${oldCode}". ` +
            `They no longer reach this organization until relabeled "aud-org-${cleanCode}" in Confluence.`,
        ],
      };
    }
    return result;
  }

  async function requireTenantOrg(tenantId, orgId) {
    const id = Number(orgId);
    if (Number.isInteger(id) && id > 0 && id <= MAX_INT4) {
      const res = await queryFn(
        'SELECT id FROM client_orgs WHERE id = $1 AND tenant_id = $2 LIMIT 1',
        [id, tenantId]
      );
      if (res?.rows?.[0]) return id;
    }
    throw new AdminServiceError('Organization not found', 404, 'ORG_NOT_FOUND');
  }

  async function listOrgMembers({ tenantId, orgId }) {
    const id = await requireTenantOrg(tenantId, orgId);
    const res = await queryFn(
      `SELECT cu.id, cu.email, cu.name, cuo.source
       FROM client_user_orgs cuo
       JOIN client_users cu ON cu.id = cuo.client_user_id
       WHERE cuo.client_org_id = $1 AND cu.tenant_id = $2
       ORDER BY LOWER(cu.email) ASC`,
      [id, tenantId]
    );
    return {
      members: (res?.rows ?? []).map((row) => ({
        userId: Number(row.id),
        email: String(row.email),
        name: row.name ?? '',
        source: row.source === 'manual' ? 'manual' : 'sync',
      })),
    };
  }

  // For people the sync cannot import, e.g. Atlassian accounts whose email JSM does not expose.
  async function addOrgMember({ tenantId, orgId, email, name = '' }) {
    const id = await requireTenantOrg(tenantId, orgId);
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!isValidEmailAddress(cleanEmail)) {
      throw new AdminServiceError('Please enter a valid email address', 400, 'INVALID_EMAIL_ADDRESS');
    }
    const cleanName = String(name || '').trim() || null;

    const existingRes = await queryFn(
      `SELECT id, is_demo FROM client_users
       WHERE tenant_id = $1 AND LOWER(email) = $2
       ORDER BY id LIMIT 1`,
      [tenantId, cleanEmail]
    );
    let user = existingRes?.rows?.[0];
    // Demo personas sign in without email proof, so they must never gain a real organization.
    if (user?.is_demo) {
      throw new AdminServiceError('This email belongs to a demo persona', 409, 'DEMO_USER_CONFLICT');
    }

    if (user) {
      if (cleanName) {
        await queryFn(
          `UPDATE client_users SET name = $2 WHERE id = $1 AND COALESCE(name, '') = ''`,
          [user.id, cleanName]
        );
      }
    } else {
      const inserted = await queryFn(
        `INSERT INTO client_users (tenant_id, email, name, is_demo)
         VALUES ($1, $2, $3, false)
         ON CONFLICT (tenant_id, email) DO UPDATE SET email = EXCLUDED.email
         RETURNING id`,
        [tenantId, cleanEmail, cleanName]
      );
      user = inserted.rows[0];
    }

    await queryFn(
      `INSERT INTO client_user_orgs (client_user_id, client_org_id, source)
       VALUES ($1, $2, 'manual')
       ON CONFLICT (client_user_id, client_org_id) DO UPDATE SET source = 'manual'`,
      [user.id, id]
    );
    return listOrgMembers({ tenantId, orgId: id });
  }

  // Only manual memberships can be removed here: a synced one would come back on the next sync.
  async function removeOrgMember({ tenantId, orgId, userId }) {
    const id = await requireTenantOrg(tenantId, orgId);
    const cleanUserId = Number(userId);
    const notFound = () => new AdminServiceError('Member not found', 404, 'MEMBER_NOT_FOUND');
    if (!Number.isInteger(cleanUserId) || cleanUserId <= 0 || cleanUserId > MAX_INT4) {
      throw notFound();
    }

    const res = await queryFn(
      `SELECT source FROM client_user_orgs WHERE client_user_id = $1 AND client_org_id = $2`,
      [cleanUserId, id]
    );
    const membership = res?.rows?.[0];
    if (!membership) throw notFound();
    if (membership.source !== 'manual') {
      throw new AdminServiceError(
        'This member is managed in Jira Service Management',
        409,
        'MEMBER_FROM_JSM'
      );
    }

    await queryFn(
      'DELETE FROM client_user_orgs WHERE client_user_id = $1 AND client_org_id = $2',
      [cleanUserId, id]
    );
    return listOrgMembers({ tenantId, orgId: id });
  }

  async function getAdminArticles({ tenantId, siteUrl = null }) {
    const [orgsRes, articlesRes] = await Promise.all([
      queryFn('SELECT code FROM client_orgs WHERE tenant_id = $1', [tenantId]),
      queryFn(
        `SELECT id, confluence_page_id, title, raw_labels, synced_at
         FROM articles
         WHERE tenant_id = $1
         ORDER BY synced_at DESC, id DESC`,
        [tenantId]
      ),
    ]);

    const validCodes = new Set(
      (orgsRes?.rows ?? []).map((r) => String(r.code || '').trim().toLowerCase()).filter(Boolean)
    );

    return (articlesRes?.rows ?? []).map((row) =>
      computeAdminArticleMeta(row, validCodes, siteUrl)
    );
  }

  async function previewAdminSearch({ tenantId, orgCodes = [], q = '', limit = 25 }) {
    const normalizedCodes = [...new Set(
      (Array.isArray(orgCodes) ? orgCodes : [])
        .map((c) => String(c || '').trim().toLowerCase())
        .filter(Boolean)
    )];

    let orgIds = [];
    if (normalizedCodes.length > 0) {
      const orgsRes = await queryFn(
        `SELECT id, code
         FROM client_orgs
         WHERE tenant_id = $1
           AND LOWER(code) = ANY($2::text[])`,
        [tenantId, normalizedCodes]
      );
      orgIds = (orgsRes?.rows ?? []).map((r) => Number(r.id)).filter((id) => Number.isInteger(id) && id > 0);
    }

    const trimmedQuery = typeof q === 'string' ? q.trim() : '';
    const rows = trimmedQuery
      ? await audienceFilter.searchVisibleArticles({
          tenantId,
          orgIds,
          searchQuery: trimmedQuery,
          limit,
        })
      : await audienceFilter.listVisibleArticles({
          tenantId,
          orgIds,
          scope: 'all',
          limit,
        });

    const allowedSet = new Set(normalizedCodes);
    const articles = rows.map((row) => {
      const { rules } = analyzeAudienceLabels(row.raw_labels || []);
      const matchedOrgCodes = rules
        .filter((r) => r.audienceType === 'org' && r.orgCode && allowedSet.has(r.orgCode))
        .map((r) => r.orgCode);
      const bodyText = String(row.body_text || '');
      const updatedAt = toIsoStringOrNull(row.source_updated_at || row.synced_at) || new Date().toISOString();

      return {
        id: Number(row.id),
        title: String(row.title || ''),
        excerpt: buildExcerpt(bodyText),
        bodyText,
        audienceBadge: matchedOrgCodes.length > 0 ? 'org' : 'all',
        matchedOrgCodes,
        updatedAt,
      };
    });

    return {
      orgCodes: normalizedCodes,
      query: trimmedQuery,
      articles,
    };
  }

  async function getUnansweredQuestions({ tenantId, siteUrl = null, limit = 50 }) {
    const res = await queryFn(
      `SELECT
         um.content AS question_text,
         am.created_at AS asked_at,
         COALESCE(
           ARRAY_AGG(DISTINCT co.name) FILTER (WHERE co.name IS NOT NULL),
           '{}'
         ) AS org_names
       FROM messages am
       JOIN conversations c ON c.id = am.conversation_id
       JOIN LATERAL (
         SELECT m2.content
         FROM messages m2
         WHERE m2.conversation_id = am.conversation_id
           AND m2.role = 'user'
           AND m2.id < am.id
         ORDER BY m2.id DESC
         LIMIT 1
       ) um ON true
       LEFT JOIN client_user_orgs cuo ON cuo.client_user_id = c.client_user_id
       LEFT JOIN client_orgs co ON co.id = cuo.client_org_id AND co.tenant_id = c.tenant_id
       WHERE c.tenant_id = $1
         AND am.role = 'assistant'
         AND am.answered = false
       GROUP BY am.id, um.content, am.created_at
       ORDER BY am.created_at DESC
       LIMIT 200`,
      [tenantId]
    );

    const groupsMap = new Map();

    for (const row of res?.rows ?? []) {
      const rawQuestion = String(row.question_text || '').trim();
      if (!rawQuestion) continue;

      const key = normalizeQuestionKey(rawQuestion) || rawQuestion.toLowerCase();
      const askedAtIso = toIsoStringOrNull(row.asked_at) || new Date().toISOString();
      const orgNames = Array.isArray(row.org_names) ? row.org_names.filter(Boolean) : [];

      let group = groupsMap.get(key);
      if (!group) {
        group = {
          normalizedQuestion: rawQuestion,
          sampleQuestions: [],
          sampleSet: new Set(),
          count: 0,
          orgSet: new Set(),
          lastAskedAt: askedAtIso,
        };
        groupsMap.set(key, group);
      }

      group.count += 1;
      if (!group.sampleSet.has(rawQuestion) && group.sampleQuestions.length < 3) {
        group.sampleSet.add(rawQuestion);
        group.sampleQuestions.push(rawQuestion);
      }
      for (const orgName of orgNames) {
        group.orgSet.add(String(orgName));
      }
      if (askedAtIso > group.lastAskedAt) {
        group.lastAskedAt = askedAtIso;
      }
    }

    const sorted = [...groupsMap.values()]
      .sort((a, b) => b.count - a.count || b.lastAskedAt.localeCompare(a.lastAskedAt))
      .slice(0, Math.max(1, Math.min(100, Number(limit) || 50)));

    return sorted.map((g, idx) => ({
      id: `q-${idx + 1}`,
      normalizedQuestion: g.normalizedQuestion,
      sampleQuestions: g.sampleQuestions,
      count: g.count,
      orgs: [...g.orgSet].sort((a, b) => a.localeCompare(b)),
      lastAskedAt: g.lastAskedAt,
      createArticleUrl: buildConfluenceCreateUrl(siteUrl, g.normalizedQuestion),
    }));
  }

  async function getDashboardStats({ tenantId }) {
    const [
      msgTotalsRes,
      reqTotalRes,
      unlabeledRes,
      topArticlesRes,
      dailyMsgsRes,
      dailyReqsRes,
    ] = await Promise.all([
      queryFn(
        `SELECT
           COUNT(*)::int AS total_questions,
           COUNT(*) FILTER (WHERE m.answered = true)::int AS answered_questions
         FROM messages m
         JOIN conversations c ON c.id = m.conversation_id
         WHERE c.tenant_id = $1
           AND m.role = 'assistant'
           AND m.created_at >= now() - INTERVAL '7 days'`,
        [tenantId]
      ),
      queryFn(
        `SELECT COUNT(*)::int AS total_requests
         FROM requests
         WHERE tenant_id = $1
           AND created_at >= now() - INTERVAL '7 days'`,
        [tenantId]
      ),
      queryFn(
        `SELECT COUNT(*)::int AS unlabeled_count
         FROM articles a
         WHERE a.tenant_id = $1
           AND NOT EXISTS (
             SELECT 1 FROM article_audiences aa WHERE aa.article_id = a.id
           )
           AND NOT ('aud-internal' = ANY(a.raw_labels))`,
        [tenantId]
      ),
      queryFn(
        `SELECT
           a.id,
           a.title,
           COUNT(al.id)::int AS views,
           COALESCE(
             (
               SELECT ROUND(
                 100.0 * COUNT(*) FILTER (WHERE af.helpful = true) / NULLIF(COUNT(*), 0)
               )::int
               FROM article_feedback af
               WHERE af.article_id = a.id
             ),
             0
           ) AS helpful_rate,
           COALESCE(
             (
               SELECT co.name
               FROM article_audiences aa
               JOIN client_orgs co ON co.id = aa.client_org_id
               WHERE aa.article_id = a.id AND aa.audience_type = 'org'
               ORDER BY co.name ASC
               LIMIT 1
             ),
             'All Organizations'
           ) AS org_name,
           COALESCE(
             (
               SELECT co.code
               FROM article_audiences aa
               JOIN client_orgs co ON co.id = aa.client_org_id
               WHERE aa.article_id = a.id AND aa.audience_type = 'org'
               ORDER BY co.name ASC
               LIMIT 1
             ),
             'all'
           ) AS org_code
         FROM access_log al
         JOIN articles a ON a.id = al.article_id
         WHERE al.tenant_id = $1
           AND al.action = 'view_article'
           AND al.created_at >= now() - INTERVAL '30 days'
         GROUP BY a.id, a.title
         ORDER BY views DESC, a.id ASC
         LIMIT 10`,
        [tenantId]
      ),
      queryFn(
        `SELECT
           TO_CHAR(m.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS day_key,
           COUNT(*)::int AS questions,
           COUNT(*) FILTER (WHERE m.answered = true)::int AS answered_by_ai
         FROM messages m
         JOIN conversations c ON c.id = m.conversation_id
         WHERE c.tenant_id = $1
           AND m.role = 'assistant'
           AND m.created_at >= now() - INTERVAL '7 days'
         GROUP BY day_key`,
        [tenantId]
      ),
      queryFn(
        `SELECT
           TO_CHAR(r.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS day_key,
           COUNT(*)::int AS jsm_requests
         FROM requests r
         WHERE r.tenant_id = $1
           AND r.created_at >= now() - INTERVAL '7 days'
         GROUP BY day_key`,
        [tenantId]
      ),
    ]);

    const questionsLast7Days = Number(msgTotalsRes?.rows?.[0]?.total_questions) || 0;
    const answeredQuestions = Number(msgTotalsRes?.rows?.[0]?.answered_questions) || 0;
    const answeredRatePct =
      questionsLast7Days > 0 ? Math.round((answeredQuestions / questionsLast7Days) * 100) : 0;
    const requestsCreated7Days = Number(reqTotalRes?.rows?.[0]?.total_requests) || 0;
    const unlabeledArticlesCount = Number(unlabeledRes?.rows?.[0]?.unlabeled_count) || 0;

    const topArticlesByOrg = (topArticlesRes?.rows ?? []).map((row) => ({
      id: Number(row.id),
      title: String(row.title || ''),
      orgName: String(row.org_name || 'All Organizations'),
      orgCode: String(row.org_code || 'all'),
      views: Number(row.views) || 0,
      helpfulRate: Number(row.helpful_rate) || 0,
    }));

    const dailyActivity = buildLast7DaysSkeleton(nowFn());
    const byDate = new Map(dailyActivity.map((item) => [item.date, item]));

    for (const row of dailyMsgsRes?.rows ?? []) {
      const bucket = byDate.get(String(row.day_key));
      if (bucket) {
        bucket.questions = Number(row.questions) || 0;
        bucket.answeredByAi = Number(row.answered_by_ai) || 0;
      }
    }
    for (const row of dailyReqsRes?.rows ?? []) {
      const bucket = byDate.get(String(row.day_key));
      if (bucket) {
        bucket.jsmRequests = Number(row.jsm_requests) || 0;
      }
    }

    return {
      questionsLast7Days,
      answeredRatePct,
      requestsCreated7Days,
      unlabeledArticlesCount,
      topArticlesByOrg,
      dailyActivity,
    };
  }

  return {
    getAdminOverview,
    getAdminSettings,
    updateAdminSettings,
    getAdminOrgs,
    updateAdminOrgCode,
    listOrgMembers,
    addOrgMember,
    removeOrgMember,
    getAdminArticles,
    previewAdminSearch,
    getUnansweredQuestions,
    getDashboardStats,
  };
}

const defaultAdminService = createAdminService();

export const {
  getAdminOverview,
  getAdminSettings,
  updateAdminSettings,
  getAdminOrgs,
  updateAdminOrgCode,
  listOrgMembers,
  addOrgMember,
  removeOrgMember,
  getAdminArticles,
  previewAdminSearch,
  getUnansweredQuestions,
  getDashboardStats,
} = defaultAdminService;
