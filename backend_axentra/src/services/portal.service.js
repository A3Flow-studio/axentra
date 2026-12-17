import { query } from '../db/pool.js';
import { createAudienceFilter } from './audienceFilter.service.js';

const DEFAULT_CATEGORY = 'Knowledge Base';
const CATEGORY_ACRONYMS = new Set(['vpn', 'api', 'sla', 'mfa', 'sso', 'jsm', 'kb', 'it']);

/** Extracts an optional display topic from explicit `topic-*` or `cat-*` Confluence labels. */
export function extractArticleCategory(rawLabels) {
  if (!Array.isArray(rawLabels)) return DEFAULT_CATEGORY;
  for (const raw of rawLabels) {
    const norm = String(raw || '').trim().toLowerCase();
    const prefix = norm.startsWith('topic-') ? 'topic-' : norm.startsWith('cat-') ? 'cat-' : null;
    if (!prefix) continue;
    const suffix = norm.slice(prefix.length).replaceAll('_', '-').trim();
    if (!suffix) continue;
    const formatted = suffix
      .split('-')
      .filter(Boolean)
      .map((word) =>
        CATEGORY_ACRONYMS.has(word)
          ? word.toUpperCase()
          : `${word.charAt(0).toUpperCase()}${word.slice(1)}`
      )
      .join(' ');
    if (formatted) return formatted;
  }
  return DEFAULT_CATEGORY;
}

export function computeInitials(name, email) {
  const cleanName = typeof name === 'string' ? name.trim() : '';
  if (cleanName) {
    const parts = cleanName.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }
    return parts[0].slice(0, 2).toUpperCase();
  }
  const local = String(email || 'CU').split('@')[0] || 'CU';
  return local.slice(0, 2).toUpperCase();
}

function buildExcerpt(bodyText, maxLen = 180) {
  const clean = String(bodyText || '').replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  const slice = clean.slice(0, maxLen - 3);
  const lastSpace = slice.lastIndexOf(' ');
  const cut = lastSpace >= Math.floor(maxLen * 0.5) ? slice.slice(0, lastSpace) : slice;
  return `${cut.trimEnd()}...`;
}

function estimateReadingMinutes(bodyText) {
  const words = String(bodyText || '').trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 180));
}

function extractOrgCodes(rawLabels) {
  if (!Array.isArray(rawLabels)) return [];
  const codes = [];
  const seen = new Set();
  for (const raw of rawLabels) {
    const norm = String(raw || '').trim().toLowerCase();
    if (norm.startsWith('aud-org-')) {
      const code = norm.slice('aud-org-'.length).trim();
      if (code && !seen.has(code)) {
        seen.add(code);
        codes.push(code);
      }
    }
  }
  return codes;
}

/**
 * Shapes an article for the portal.
 * `orgNameByCode` must contain ONLY the viewer's own organizations (see fetchOrgNameMap with orgIds):
 * org codes and names that are not in it are dropped, so a page shared by several organizations
 * never reveals the other organizations to the reader. Pass null for an unrestricted shape
 * (internal use only, callers must filter before responding).
 */
export function formatPortalArticle(row, orgNameByCode = null, scopeHint = null) {
  const allCodes = extractOrgCodes(row.raw_labels);
  const orgCodes =
    orgNameByCode instanceof Map ? allCodes.filter((code) => orgNameByCode.has(code)) : allCodes;
  const isPublicLabel =
    Array.isArray(row.raw_labels) &&
    row.raw_labels.some((l) => String(l || '').trim().toLowerCase() === 'aud-all');
  const audienceBadge =
    scopeHint === 'org'
      ? 'org'
      : scopeHint === 'public'
        ? 'public'
        : orgCodes.length > 0 && !isPublicLabel
          ? 'org'
          : 'public';

  const orgNames = orgNameByCode instanceof Map
    ? orgCodes.map((code) => orgNameByCode.get(code)).filter(Boolean)
    : [];

  const bodyText = row.body_text ?? '';
  const updatedAt = row.source_updated_at || row.synced_at || new Date().toISOString();

  return {
    id: row.id,
    title: row.title,
    excerpt: buildExcerpt(bodyText),
    bodyText,
    audienceBadge,
    ...(orgNames.length > 0 ? { orgName: orgNames.join(', ') } : {}),
    orgCodes,
    category: extractArticleCategory(row.raw_labels),
    readingMinutes: estimateReadingMinutes(bodyText),
    updatedAt: updatedAt instanceof Date ? updatedAt.toISOString() : String(updatedAt),
  };
}

export async function fetchOrgNameMap(queryFn, tenantId, orgIds = []) {
  // Only the viewer's own organizations: this map decides which org names/codes may be shown.
  const safeOrgIds = (Array.isArray(orgIds) ? orgIds : [])
    .map(Number)
    .filter((id) => Number.isInteger(id) && id > 0);
  if (safeOrgIds.length === 0) {
    return new Map();
  }
  const res = await queryFn(
    'SELECT code, name FROM client_orgs WHERE tenant_id = $1 AND id = ANY($2::int[])',
    [tenantId, safeOrgIds]
  );
  const map = new Map();
  for (const row of res?.rows ?? []) {
    if (row?.code) {
      map.set(String(row.code).trim().toLowerCase(), row.name || row.code);
    }
  }
  return map;
}

/**
 * Portal read & feedback service (Task I04).
 * Every article lookup is delegated strictly to audienceFilter.service.js.
 */
export function createPortalService({
  queryFn = query,
  audienceFilter = createAudienceFilter({ queryFn }),
} = {}) {
  const loadOrgNameMap = (tenantId, orgIds) => fetchOrgNameMap(queryFn, tenantId, orgIds);

  async function getUserOrganizations({ tenantId, clientUserId }) {
    if (!tenantId || !clientUserId) return [];
    const res = await queryFn(
      `SELECT co.id, co.name, co.code
       FROM client_orgs co
       JOIN client_user_orgs cuo ON cuo.client_org_id = co.id
       WHERE cuo.client_user_id = $1 AND co.tenant_id = $2
       ORDER BY co.name ASC, co.id ASC`,
      [clientUserId, tenantId]
    );
    return (res?.rows ?? []).map((row) => ({
      id: row.id,
      name: row.name,
      code: row.code,
    }));
  }

  async function getPortalMe({ tenant, clientUser }) {
    const orgs = await getUserOrganizations({
      tenantId: tenant.id,
      clientUserId: clientUser.id,
    });

    return {
      user: {
        id: clientUser.id,
        name: clientUser.name || clientUser.email,
        email: clientUser.email,
        initials: computeInitials(clientUser.name, clientUser.email),
        preferredLanguage: clientUser.preferredLanguage || tenant.defaultLanguage || 'en',
        orgs,
      },
      tenant: {
        id: tenant.id,
        slug: tenant.slug,
        portalTitle: tenant.portalTitle,
        defaultLanguage: tenant.defaultLanguage || 'en',
        assistantEnabled: tenant.assistantEnabled !== false,
        demoMode: Boolean(tenant.demoMode),
      },
    };
  }

  async function getPortalHome({ tenantId, clientUserId, orgIds = [] }) {
    const [orgRows, publicRows, orgNameByCode, reqRes] = await Promise.all([
      audienceFilter.listVisibleArticles({ tenantId, orgIds, scope: 'org', limit: 20 }),
      audienceFilter.listVisibleArticles({ tenantId, orgIds, scope: 'public', limit: 20 }),
      loadOrgNameMap(tenantId, orgIds),
      queryFn(
        `SELECT id, summary, details, jsm_request_key, status, org_name, priority, created_at
         FROM requests
         WHERE tenant_id = $1 AND client_user_id = $2
         ORDER BY created_at DESC, id DESC
         LIMIT 10`,
        [tenantId, clientUserId]
      ),
    ]);

    const orgArticles = orgRows.map((row) => formatPortalArticle(row, orgNameByCode, 'org'));
    const generalArticles = publicRows.map((row) =>
      formatPortalArticle(row, orgNameByCode, 'public')
    );

    const requests = (reqRes?.rows ?? []).map((r) => ({
      id: r.id,
      jsmRequestKey: r.jsm_request_key || 'PENDING',
      summary: r.summary,
      description: r.details || '',
      status: r.status,
      ...(r.org_name ? { orgName: r.org_name } : {}),
      ...(r.priority ? { priority: r.priority } : {}),
      createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
      updatedAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
    }));

    return { orgArticles, generalArticles, requests };
  }

  async function searchArticles({ tenantId, orgIds = [], q = '', limit = 20 }) {
    const trimmed = typeof q === 'string' ? q.trim() : '';
    const [rows, orgNameByCode] = await Promise.all([
      trimmed
        ? audienceFilter.searchVisibleArticles({ tenantId, orgIds, searchQuery: trimmed, limit })
        : audienceFilter.listVisibleArticles({ tenantId, orgIds, scope: 'all', limit }),
      loadOrgNameMap(tenantId, orgIds),
    ]);

    return {
      query: trimmed,
      articles: rows.map((row) => formatPortalArticle(row, orgNameByCode)),
    };
  }

  async function getPortalArticleDetail({ tenantId, clientUserId, orgIds = [], articleId }) {
    const row = await audienceFilter.getVisibleArticleById({ tenantId, orgIds, articleId });
    if (!row) {
      return null;
    }

    const [orgNameByCode, fbRes] = await Promise.all([
      loadOrgNameMap(tenantId, orgIds),
      queryFn(
        `SELECT helpful, created_at
         FROM article_feedback
         WHERE article_id = $1 AND client_user_id = $2
         LIMIT 1`,
        [row.id, clientUserId]
      ),
      queryFn(
        `INSERT INTO access_log (tenant_id, client_user_id, action, article_id)
         VALUES ($1, $2, 'view_article', $3)`,
        [tenantId, clientUserId, row.id]
      ),
    ]);

    const fbRow = fbRes?.rows?.[0] ?? null;

    return {
      article: formatPortalArticle(row, orgNameByCode),
      feedback: fbRow
        ? {
            helpful: Boolean(fbRow.helpful),
            createdAt:
              fbRow.created_at instanceof Date
                ? fbRow.created_at.toISOString()
                : String(fbRow.created_at),
          }
        : null,
    };
  }

  async function submitArticleFeedback({ tenantId, clientUserId, orgIds = [], articleId, helpful }) {
    const visibleArticle = await audienceFilter.getVisibleArticleById({
      tenantId,
      orgIds,
      articleId,
    });
    if (!visibleArticle) {
      return null;
    }

    const fbRes = await queryFn(
      `INSERT INTO article_feedback (article_id, client_user_id, helpful)
       VALUES ($1, $2, $3)
       ON CONFLICT (article_id, client_user_id)
       DO UPDATE SET helpful = EXCLUDED.helpful, created_at = now()
       RETURNING id, article_id, helpful, created_at`,
      [visibleArticle.id, clientUserId, Boolean(helpful)]
    );

    const saved = fbRes.rows[0];
    return {
      ok: true,
      articleId: saved.article_id,
      helpful: Boolean(saved.helpful),
      createdAt:
        saved.created_at instanceof Date
          ? saved.created_at.toISOString()
          : String(saved.created_at),
    };
  }

  async function getPublicPortalInfo({ tenantSlug }) {
    const cleanSlug = typeof tenantSlug === 'string' ? tenantSlug.trim().toLowerCase() : '';
    if (!cleanSlug) return null;

    const res = await queryFn(
      `SELECT slug, portal_title, default_language, demo_mode
       FROM tenants
       WHERE LOWER(slug) = $1
       LIMIT 1`,
      [cleanSlug]
    );

    const row = res?.rows?.[0];
    if (!row) return null;

    return {
      slug: row.slug,
      portalTitle: row.portal_title || null,
      defaultLanguage: row.default_language === 'id' ? 'id' : 'en',
      demoMode: Boolean(row.demo_mode),
    };
  }

  async function updateUserPreferences({ tenantId, clientUserId, preferredLanguage }) {
    if (!tenantId || !clientUserId) return null;
    const normalized = preferredLanguage === 'id' ? 'id' : 'en';
    const res = await queryFn(
      `UPDATE client_users
       SET preferred_language = $1
       WHERE id = $2 AND tenant_id = $3
       RETURNING id, preferred_language`,
      [normalized, clientUserId, tenantId]
    );
    const updated = res?.rows?.[0];
    if (!updated) return null;
    return {
      ok: true,
      preferredLanguage: updated.preferred_language === 'id' ? 'id' : 'en',
    };
  }

  return {
    getPublicPortalInfo,
    getUserOrganizations,
    getPortalMe,
    updateUserPreferences,
    getPortalHome,
    searchArticles,
    getPortalArticleDetail,
    submitArticleFeedback,
  };
}

const defaultPortalService = createPortalService();

export const {
  getPublicPortalInfo,
  getUserOrganizations,
  getPortalMe,
  updateUserPreferences,
  getPortalHome,
  searchArticles,
  getPortalArticleDetail,
  submitArticleFeedback,
} = defaultPortalService;
