import { query } from '../db/pool.js';

/**
 * SINGLE SOURCE OF TRUTH for audience-scoped article visibility (Task B10).
 * Rules:
 * - Always scoped by tenant_id
 * - Visible if audience_type = 'all' OR client_org_id matches any of user's orgIds
 * - Never visible if audience_type = 'internal' (overrides all other labels)
 * - Default-deny if article has no audience rows
 */
export async function searchVisibleArticles({ tenantId, orgIds, searchQuery, limit = 10 }) {
  const { rows } = await query(
    `SELECT a.id, a.title, a.body_text, a.source_updated_at, ts_rank(a.search, q) AS rank
     FROM articles a, websearch_to_tsquery('simple', $2) q
     WHERE a.tenant_id = $1
       AND a.search @@ q
       AND EXISTS (
         SELECT 1 FROM article_audiences aa
         WHERE aa.article_id = a.id
           AND (aa.audience_type = 'all' OR aa.client_org_id = ANY($3::int[]))
       )
       AND NOT EXISTS (
         SELECT 1 FROM article_audiences ai
         WHERE ai.article_id = a.id AND ai.audience_type = 'internal'
       )
     ORDER BY rank DESC
     LIMIT $4`,
    [tenantId, searchQuery, orgIds, limit]
  );
  return rows;
}

export async function getVisibleArticleById({ tenantId, orgIds, articleId }) {
  const { rows } = await query(
    `SELECT a.id, a.title, a.body_text, a.raw_labels, a.source_updated_at
     FROM articles a
     WHERE a.tenant_id = $1
       AND a.id = $2
       AND EXISTS (
         SELECT 1 FROM article_audiences aa
         WHERE aa.article_id = a.id
           AND (aa.audience_type = 'all' OR aa.client_org_id = ANY($3::int[]))
       )
       AND NOT EXISTS (
         SELECT 1 FROM article_audiences ai
         WHERE ai.article_id = a.id AND ai.audience_type = 'internal'
       )
     LIMIT 1`,
    [tenantId, articleId, orgIds]
  );
  return rows[0] || null;
}
