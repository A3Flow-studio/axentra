import { query } from '../db/pool.js';

const DEFAULT_SEARCH_LIMIT = 10;
const DEFAULT_LIST_LIMIT = 20;
const DEFAULT_ASSISTANT_CONTEXT_LIMIT = 5;
const MAX_LIMIT = 50;

// PostgreSQL `integer` ceiling: larger ids can never exist and would raise a 500 in the driver.
const MAX_INT4 = 2_147_483_647;

function normalizePositiveInt(value) {
  const num = Number(value);
  return Number.isInteger(num) && num > 0 && num <= MAX_INT4 ? num : null;
}

function normalizeOrgIds(orgIds) {
  if (!Array.isArray(orgIds)) return [];
  const seen = new Set();
  const normalized = [];
  for (const raw of orgIds) {
    const id = normalizePositiveInt(raw);
    if (id !== null && !seen.has(id)) {
      seen.add(id);
      normalized.push(id);
    }
  }
  return normalized;
}

function clampLimit(limit, defaultValue, maxValue = MAX_LIMIT) {
  const parsed = Number(limit);
  if (!Number.isFinite(parsed) || parsed <= 0) return defaultValue;
  return Math.min(maxValue, Math.floor(parsed));
}

function buildVisibilityClause({ scope = 'all', orgsParamIndex = null } = {}) {
  let existsClause;
  if (scope === 'public') {
    existsClause = `EXISTS (
      SELECT 1 FROM article_audiences aa
      WHERE aa.article_id = a.id
        AND aa.audience_type = 'all'
    )`;
  } else if (scope === 'org') {
    existsClause = `EXISTS (
      SELECT 1 FROM article_audiences aa
      WHERE aa.article_id = a.id
        AND aa.audience_type = 'org'
        AND aa.client_org_id = ANY($${orgsParamIndex}::int[])
    )`;
  } else {
    existsClause = `EXISTS (
      SELECT 1 FROM article_audiences aa
      WHERE aa.article_id = a.id
        AND (aa.audience_type = 'all' OR aa.client_org_id = ANY($${orgsParamIndex}::int[]))
    )`;
  }

  return `${existsClause}
    AND NOT EXISTS (
      SELECT 1 FROM article_audiences ai
      WHERE ai.article_id = a.id AND ai.audience_type = 'internal'
    )`;
}

const QUERY_STOPWORDS = new Set([
  'apa',
  'atau',
  'bagaimana',
  'bisa',
  'cara',
  'dalam',
  'dan',
  'dari',
  'dengan',
  'dimana',
  'itu',
  'ini',
  'jika',
  'kalau',
  'kami',
  'kapan',
  'kenapa',
  'karena',
  'kita',
  'mengapa',
  'pada',
  'saja',
  'saya',
  'siapa',
  'tidak',
  'untuk',
  'yang',
  'anda',
  'the',
  'and',
  'for',
  'how',
  'what',
  'when',
  'where',
  'who',
  'why',
  'with',
  'can',
  'you',
  'are',
  'from',
]);

function buildKeywordOrQuery(question) {
  const tokens = String(question || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s_-]/gu, ' ')
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 3 && !QUERY_STOPWORDS.has(t));

  const unique = [...new Set(tokens)].slice(0, 8);
  if (unique.length === 0) return '';
  return unique.join(' OR ');
}

/**
 * SINGLE SOURCE OF TRUTH for audience-scoped article visibility (Task B10).
 * Rules:
 * - Always scoped by tenant_id
 * - Visible if audience_type = 'all' OR client_org_id matches any of user's orgIds
 * - Never visible if audience_type = 'internal' (overrides all other labels)
 * - Default-deny if article has no audience rows
 */
export function createAudienceFilter({ queryFn = query } = {}) {
  async function searchVisibleArticles({
    tenantId,
    orgIds = [],
    searchQuery,
    limit = DEFAULT_SEARCH_LIMIT,
  } = {}) {
    const cleanTenantId = normalizePositiveInt(tenantId);
    const cleanQuery =
      typeof searchQuery === 'string' ? searchQuery.replace(/\0/g, '').trim() : '';
    if (!cleanTenantId || !cleanQuery) return [];

    const safeOrgIds = normalizeOrgIds(orgIds);
    const cappedLimit = clampLimit(limit, DEFAULT_SEARCH_LIMIT);
    const visibilitySql = buildVisibilityClause({ scope: 'all', orgsParamIndex: 3 });

    const { rows } = await queryFn(
      `SELECT a.id, a.title, a.body_text, a.raw_labels, a.source_updated_at, ts_rank(a.search, q) AS rank
       FROM articles a, websearch_to_tsquery('simple', $2) q
       WHERE a.tenant_id = $1
         AND a.search @@ q
         AND ${visibilitySql}
       ORDER BY rank DESC, a.source_updated_at DESC NULLS LAST, a.id DESC
       LIMIT $4`,
      [cleanTenantId, cleanQuery, safeOrgIds, cappedLimit]
    );

    return rows ?? [];
  }

  async function getVisibleArticleById({ tenantId, orgIds = [], articleId } = {}) {
    const cleanTenantId = normalizePositiveInt(tenantId);
    const cleanArticleId = normalizePositiveInt(articleId);
    if (!cleanTenantId || !cleanArticleId) return null;

    const safeOrgIds = normalizeOrgIds(orgIds);
    const visibilitySql = buildVisibilityClause({ scope: 'all', orgsParamIndex: 3 });

    const { rows } = await queryFn(
      `SELECT a.id, a.title, a.body_text, a.raw_labels, a.source_updated_at
       FROM articles a
       WHERE a.tenant_id = $1
         AND a.id = $2
         AND ${visibilitySql}
       LIMIT 1`,
      [cleanTenantId, cleanArticleId, safeOrgIds]
    );

    return rows?.[0] || null;
  }

  async function listVisibleArticles({
    tenantId,
    orgIds = [],
    scope = 'all',
    limit = DEFAULT_LIST_LIMIT,
    offset = 0,
  } = {}) {
    const cleanTenantId = normalizePositiveInt(tenantId);
    if (!cleanTenantId) return [];

    const safeScope = scope === 'org' || scope === 'public' ? scope : 'all';
    const safeOrgIds = normalizeOrgIds(orgIds);
    if (safeScope === 'org' && safeOrgIds.length === 0) {
      return [];
    }

    const cappedLimit = clampLimit(limit, DEFAULT_LIST_LIMIT);
    const safeOffset = Math.max(0, Number.isInteger(Number(offset)) ? Number(offset) : 0);

    if (safeScope === 'public') {
      const visibilitySql = buildVisibilityClause({ scope: 'public' });
      const { rows } = await queryFn(
        `SELECT a.id, a.title, a.body_text, a.raw_labels, a.source_updated_at, a.synced_at
         FROM articles a
         WHERE a.tenant_id = $1
           AND ${visibilitySql}
         ORDER BY a.source_updated_at DESC NULLS LAST, a.id DESC
         LIMIT $2 OFFSET $3`,
        [cleanTenantId, cappedLimit, safeOffset]
      );
      return rows ?? [];
    }

    const visibilitySql = buildVisibilityClause({ scope: safeScope, orgsParamIndex: 2 });
    const { rows } = await queryFn(
      `SELECT a.id, a.title, a.body_text, a.raw_labels, a.source_updated_at, a.synced_at
       FROM articles a
       WHERE a.tenant_id = $1
         AND ${visibilitySql}
       ORDER BY a.source_updated_at DESC NULLS LAST, a.id DESC
       LIMIT $3 OFFSET $4`,
      [cleanTenantId, safeOrgIds, cappedLimit, safeOffset]
    );

    return rows ?? [];
  }

  async function getContextArticlesForAssistant({
    tenantId,
    orgIds = [],
    question,
    limit = DEFAULT_ASSISTANT_CONTEXT_LIMIT,
  } = {}) {
    const cappedLimit = clampLimit(limit, DEFAULT_ASSISTANT_CONTEXT_LIMIT, 10);
    const exactMatches = await searchVisibleArticles({
      tenantId,
      orgIds,
      searchQuery: question,
      limit: cappedLimit,
    });

    if (exactMatches.length >= cappedLimit) {
      return exactMatches;
    }

    const keywordQuery = buildKeywordOrQuery(question);
    if (!keywordQuery) {
      return exactMatches;
    }

    const keywordMatches = await searchVisibleArticles({
      tenantId,
      orgIds,
      searchQuery: keywordQuery,
      limit: cappedLimit,
    });

    const seenIds = new Set(exactMatches.map((a) => a.id));
    const merged = [...exactMatches];
    for (const article of keywordMatches) {
      if (!seenIds.has(article.id)) {
        seenIds.add(article.id);
        merged.push(article);
        if (merged.length >= cappedLimit) break;
      }
    }

    return merged;
  }

  return {
    searchVisibleArticles,
    getVisibleArticleById,
    listVisibleArticles,
    getContextArticlesForAssistant,
  };
}

const defaultAudienceFilter = createAudienceFilter();

export const {
  searchVisibleArticles,
  getVisibleArticleById,
  listVisibleArticles,
  getContextArticlesForAssistant,
} = defaultAudienceFilter;
