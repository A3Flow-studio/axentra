import {
  DEFAULT_SYNC_MAX_PAGES,
  fetchConfluencePageLabels,
  fetchConfluencePages,
} from '../clients/atlassian.client.js';
import { logger } from '../config/logger.js';
import { htmlToPlainText } from './htmlToText.service.js';
import { analyzeAudienceLabels } from './labelParser.service.js';
import { getSystemToken } from './tenant.service.js';

const DEFAULT_LABEL_FETCH_DELAY_MS = 25;

function defaultSleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Orchestrates Confluence pages + labels and JSM organizations + members sync
 * and records every execution lifecycle in sync_runs (Tasks B05-B09, B12).
 */

async function resolveQueryFn(queryFn) {
  if (typeof queryFn === 'function') return queryFn;
  const { query } = await import('../db/pool.js');
  return query;
}

async function runInTransaction({ queryFn, withTransactionFn }, work) {
  if (typeof withTransactionFn === 'function') {
    return withTransactionFn(work);
  }
  if (typeof queryFn === 'function') {
    return work(queryFn);
  }

  const { pool } = await import('../db/pool.js');
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await work((sql, params = []) => client.query(sql, params));
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

/**
 * Inserts a new 'running' entry into sync_runs when a sync starts.
 */
export async function startSyncRun({ tenantId, queryFn }) {
  if (!tenantId) {
    throw new Error('tenantId is required to start a sync run');
  }
  const runQuery = await resolveQueryFn(queryFn);
  const res = await runQuery(
    `INSERT INTO sync_runs (tenant_id, status)
     VALUES ($1, 'running')
     RETURNING id, tenant_id, started_at, status`,
    [tenantId]
  );
  return res.rows[0];
}

/**
 * Marks a sync run as successful, stores summary counts, and updates tenants.last_sync_at.
 */
export async function finishSyncRun({
  runId,
  tenantId,
  articlesSeen = 0,
  articlesVisible = 0,
  orgsSeen = 0,
  queryFn,
}) {
  const runQuery = await resolveQueryFn(queryFn);

  const runRes = await runQuery(
    `UPDATE sync_runs
     SET finished_at = now(),
         status = 'success',
         articles_seen = $2,
         articles_visible = $3,
         orgs_seen = $4,
         error_message = NULL
     WHERE id = $1
     RETURNING id, tenant_id, started_at, finished_at, status, articles_seen, articles_visible, orgs_seen`,
    [runId, articlesSeen, articlesVisible, orgsSeen]
  );

  if (tenantId) {
    await runQuery('UPDATE tenants SET last_sync_at = now() WHERE id = $1', [tenantId]);
  }

  return runRes?.rows?.[0] ?? null;
}

/**
 * Marks a sync run as failed and preserves the error message for diagnostics.
 */
export async function failSyncRun({ runId, errorMessage, queryFn }) {
  const runQuery = await resolveQueryFn(queryFn);
  const safeError = String(errorMessage || 'Unknown sync failure').slice(0, 1000);

  const res = await runQuery(
    `UPDATE sync_runs
     SET finished_at = now(),
         status = 'failed',
         error_message = $2
     WHERE id = $1
     RETURNING id, tenant_id, started_at, finished_at, status, error_message`,
    [runId, safeError]
  );

  return res?.rows?.[0] ?? null;
}

/**
 * Returns recent sync runs (newest first) alongside tenant last_sync_at.
 */
export async function getSyncHistory({ tenantId, limit = 10, queryFn }) {
  if (!tenantId) {
    throw new Error('tenantId is required to fetch sync history');
  }

  const runQuery = await resolveQueryFn(queryFn);
  const cappedLimit = Math.min(50, Math.max(1, Number(limit) || 10));

  const [tenantRes, runsRes] = await Promise.all([
    runQuery('SELECT last_sync_at FROM tenants WHERE id = $1', [tenantId]),
    runQuery(
      `SELECT id, started_at, finished_at, status, articles_seen, articles_visible, orgs_seen, error_message
       FROM sync_runs
       WHERE tenant_id = $1
       ORDER BY started_at DESC, id DESC
       LIMIT $2`,
      [tenantId, cappedLimit]
    ),
  ]);

  return {
    lastSyncAt: tenantRes?.rows?.[0]?.last_sync_at ?? null,
    runs: (runsRes?.rows ?? []).map((row) => ({
      id: row.id,
      startedAt: row.started_at,
      finishedAt: row.finished_at ?? null,
      status: row.status,
      articlesSeen: row.articles_seen ?? 0,
      articlesVisible: row.articles_visible ?? 0,
      orgsSeen: row.orgs_seen ?? 0,
      errorMessage: row.error_message ?? null,
    })),
  };
}

async function loadTenantOrgMap(tenantId, runQuery) {
  const orgRes = await runQuery(
    'SELECT id, code FROM client_orgs WHERE tenant_id = $1',
    [tenantId]
  );
  const map = new Map();
  for (const row of orgRes?.rows ?? []) {
    if (row?.code) {
      map.set(String(row.code).trim().toLowerCase(), row.id);
    }
  }
  return map;
}

async function countNonDemoVisibility(tenantId, runQuery) {
  const res = await runQuery(
    `SELECT a.id, aa.audience_type
     FROM articles a
     LEFT JOIN article_audiences aa ON aa.article_id = a.id
     WHERE a.tenant_id = $1 AND a.is_demo = false`,
    [tenantId]
  );

  const byArticle = new Map();
  for (const row of res?.rows ?? []) {
    if (!byArticle.has(row.id)) {
      byArticle.set(row.id, new Set());
    }
    if (row.audience_type) {
      byArticle.get(row.id).add(row.audience_type);
    }
  }

  let articlesVisible = 0;
  for (const types of byArticle.values()) {
    const hasVisibleRule = types.has('all') || types.has('org');
    if (hasVisibleRule && !types.has('internal')) {
      articlesVisible += 1;
    }
  }

  const totalArticles = byArticle.size;
  return {
    totalArticles,
    articlesVisible,
    unlabeledCount: Math.max(0, totalArticles - articlesVisible),
  };
}

/**
 * Translates an article's `raw_labels` into `article_audiences` rows (Task B07).
 * Unlabeled articles receive zero rows (default-deny); unknown `aud-*` labels or
 * unrecognized `aud-org-<CODE>` codes are logged as warnings rather than ignored silently.
 */
export async function applyArticleAudiences({
  tenantId,
  articleId,
  rawLabels = [],
  orgIdByCode,
  queryFn,
  log = logger,
} = {}) {
  if (!tenantId || !articleId) {
    throw new Error('tenantId and articleId are required to apply article audiences');
  }

  const runQuery = await resolveQueryFn(queryFn);
  const orgMap = orgIdByCode instanceof Map ? orgIdByCode : await loadTenantOrgMap(tenantId, runQuery);
  const { rules, unknownLabels } = analyzeAudienceLabels(rawLabels);

  if (unknownLabels.length > 0) {
    log.warn(
      { tenantId, articleId, unknownLabels },
      'Unknown audience label format encountered during sync'
    );
  }

  await runQuery('DELETE FROM article_audiences WHERE article_id = $1', [articleId]);

  const unknownOrgCodes = [];
  let insertedCount = 0;
  let hasVisibleAudience = false;
  let isInternal = false;

  for (const rule of rules) {
    if (rule.audienceType === 'org') {
      const orgId = orgMap.get(String(rule.orgCode || '').toLowerCase());
      if (!orgId) {
        unknownOrgCodes.push(rule.orgCode);
        log.warn(
          { tenantId, articleId, orgCode: rule.orgCode },
          'Unknown organization code in aud-org label; skipping audience rule'
        );
        continue;
      }

      await runQuery(
        `INSERT INTO article_audiences (article_id, audience_type, client_org_id)
         VALUES ($1, 'org', $2)`,
        [articleId, orgId]
      );
      insertedCount += 1;
      hasVisibleAudience = true;
      continue;
    }

    await runQuery(
      `INSERT INTO article_audiences (article_id, audience_type, client_org_id)
       VALUES ($1, $2, NULL)`,
      [articleId, rule.audienceType]
    );
    insertedCount += 1;
    if (rule.audienceType === 'internal') {
      isInternal = true;
    } else if (rule.audienceType === 'all') {
      hasVisibleAudience = true;
    }
  }

  return {
    articleId,
    insertedCount,
    isVisible: hasVisibleAudience && !isInternal,
    unknownLabels,
    unknownOrgCodes,
  };
}

/**
 * Re-reads `raw_labels` across all non-demo articles for a tenant and rebuilds `article_audiences` (Task B07).
 */
export async function reconcileTenantArticleAudiences({ tenantId, queryFn, log = logger } = {}) {
  if (!tenantId) {
    throw new Error('tenantId is required to reconcile article audiences');
  }

  const runQuery = await resolveQueryFn(queryFn);
  const orgIdByCode = await loadTenantOrgMap(tenantId, runQuery);
  const articlesRes = await runQuery(
    'SELECT id, raw_labels FROM articles WHERE tenant_id = $1 AND is_demo = false ORDER BY id',
    [tenantId]
  );

  let articlesProcessed = 0;
  let articlesVisible = 0;
  const warnings = [];

  for (const row of articlesRes?.rows ?? []) {
    const result = await applyArticleAudiences({
      tenantId,
      articleId: row.id,
      rawLabels: row.raw_labels ?? [],
      orgIdByCode,
      queryFn: runQuery,
      log,
    });
    articlesProcessed += 1;
    if (result.isVisible) {
      articlesVisible += 1;
    }
    if (result.unknownLabels.length > 0 || result.unknownOrgCodes.length > 0) {
      warnings.push({
        articleId: row.id,
        unknownLabels: result.unknownLabels,
        unknownOrgCodes: result.unknownOrgCodes,
      });
    }
  }

  return {
    articlesProcessed,
    articlesVisible,
    unlabeledCount: Math.max(0, articlesProcessed - articlesVisible),
    warnings,
  };
}

/**
 * Syncs Confluence pages + raw labels into `articles` and `article_audiences` (Tasks B05, B07, B08).
 * - Skips body re-parsing/upsert when `source_version` is unchanged, while refreshing labels & audiences.
 * - Prunes articles removed from Confluence (unless capped by `maxPages`) and preserves `is_demo = true` rows.
 * - Executes all DB mutations within a single transaction.
 */
export async function syncConfluenceArticles({
  tenantId,
  apiBaseUrl = null,
  systemToken = null,
  maxPages = DEFAULT_SYNC_MAX_PAGES,
  labelDelayMs = DEFAULT_LABEL_FETCH_DELAY_MS,
  fetchPagesFn = fetchConfluencePages,
  fetchLabelsFn = fetchConfluencePageLabels,
  getSystemTokenFn = getSystemToken,
  htmlToTextFn = htmlToPlainText,
  sleepFn = defaultSleep,
  queryFn,
  withTransactionFn,
  log = logger,
} = {}) {
  if (!tenantId) {
    throw new Error('tenantId is required for Confluence article sync');
  }

  const runQuery = await resolveQueryFn(queryFn);
  const tenantRes = await runQuery(
    'SELECT id, cloud_id, kb_space_id FROM tenants WHERE id = $1',
    [tenantId]
  );
  const tenant = tenantRes?.rows?.[0];
  if (!tenant) {
    throw new Error(`Tenant ${tenantId} not found`);
  }

  if (!tenant.kb_space_id) {
    log.info(
      { tenantId, cloudId: tenant.cloud_id },
      'Skipping Confluence sync: kb_space_id is not configured yet'
    );
    return {
      articlesFound: 0,
      articlesUpserted: 0,
      articlesSkipped: 0,
      articlesDeleted: 0,
      articlesVisible: 0,
      unlabeledCount: 0,
      orgsFound: 0,
      kbSpaceConfigured: false,
    };
  }

  let effectiveToken = typeof systemToken === 'string' ? systemToken.trim() : '';
  let effectiveApiBaseUrl = typeof apiBaseUrl === 'string' ? apiBaseUrl.trim() : '';

  if (!effectiveToken) {
    const stored = await getSystemTokenFn(tenantId);
    effectiveToken = stored.systemToken;
    if (!effectiveApiBaseUrl) {
      effectiveApiBaseUrl = stored.apiBaseUrl;
    }
  }

  // Fetch pages and current labels from Confluence before starting the DB transaction.
  const pages = await fetchPagesFn({
    apiBaseUrl: effectiveApiBaseUrl,
    cloudId: tenant.cloud_id,
    systemToken: effectiveToken,
    spaceId: tenant.kb_space_id,
    maxPages,
  });

  const preparedPages = [];
  for (let i = 0; i < pages.length; i += 1) {
    const page = pages[i];
    if (i > 0 && labelDelayMs > 0) {
      await sleepFn(labelDelayMs);
    }
    const rawLabels = await fetchLabelsFn({
      apiBaseUrl: effectiveApiBaseUrl,
      cloudId: tenant.cloud_id,
      systemToken: effectiveToken,
      pageId: page.id,
    });
    const cleanLabels = Array.isArray(rawLabels)
      ? rawLabels.map((l) => String(l).trim()).filter(Boolean)
      : [];
    preparedPages.push({ page, cleanLabels });
  }

  const txResult = await runInTransaction({ queryFn, withTransactionFn }, async (txQuery) => {
    const [existingRes, orgIdByCode] = await Promise.all([
      txQuery(
        'SELECT id, confluence_page_id, source_version FROM articles WHERE tenant_id = $1 AND is_demo = false',
        [tenantId]
      ),
      loadTenantOrgMap(tenantId, txQuery),
    ]);

    const existingByPageId = new Map(
      (existingRes?.rows ?? []).map((row) => [
        String(row.confluence_page_id),
        { id: row.id, sourceVersion: row.source_version },
      ])
    );

    let articlesUpserted = 0;
    let articlesSkipped = 0;
    const audienceWarnings = [];

    for (const { page, cleanLabels } of preparedPages) {
      const pageId = String(page.id);
      const existing = existingByPageId.get(pageId);
      const versionUnchanged =
        existing &&
        existing.sourceVersion !== undefined &&
        existing.sourceVersion !== null &&
        page.version !== null &&
        page.version !== undefined &&
        Number(existing.sourceVersion) === Number(page.version);

      let articleId;
      if (versionUnchanged) {
        articlesSkipped += 1;
        articleId = existing.id;
        await txQuery(
          'UPDATE articles SET raw_labels = $2::text[], synced_at = now() WHERE id = $1',
          [articleId, cleanLabels]
        );
      } else {
        const bodyText = htmlToTextFn(page.bodyStorage || '');
        const sourceVersion =
          page.version !== null && page.version !== undefined ? Number(page.version) : null;
        const sourceUpdatedAt = page.updatedAt || null;

        const upsertRes = await txQuery(
          `INSERT INTO articles (
             tenant_id, confluence_page_id, title, body_text, raw_labels,
             source_version, source_updated_at, synced_at, is_demo
           )
           VALUES ($1, $2, $3, $4, $5::text[], $6, $7, now(), false)
           ON CONFLICT (tenant_id, confluence_page_id) DO UPDATE
             SET title = EXCLUDED.title,
                 body_text = EXCLUDED.body_text,
                 raw_labels = EXCLUDED.raw_labels,
                 source_version = EXCLUDED.source_version,
                 source_updated_at = EXCLUDED.source_updated_at,
                 synced_at = now(),
                 is_demo = false
           RETURNING id`,
          [
            tenantId,
            pageId,
            page.title ?? '',
            bodyText,
            cleanLabels,
            sourceVersion,
            sourceUpdatedAt,
          ]
        );
        articlesUpserted += 1;
        articleId = upsertRes?.rows?.[0]?.id;
      }

      if (articleId) {
        const audResult = await applyArticleAudiences({
          tenantId,
          articleId,
          rawLabels: cleanLabels,
          orgIdByCode,
          queryFn: txQuery,
          log,
        });
        if (audResult.unknownLabels.length > 0 || audResult.unknownOrgCodes.length > 0) {
          audienceWarnings.push({
            articleId,
            confluencePageId: pageId,
            unknownLabels: audResult.unknownLabels,
            unknownOrgCodes: audResult.unknownOrgCodes,
          });
        }
      }
    }

    let articlesDeleted = 0;
    const isTruncated =
      Number.isInteger(maxPages) && maxPages > 0 && preparedPages.length >= maxPages;

    if (isTruncated) {
      log.warn(
        { tenantId, maxPages },
        'Skipping deleted-article prune because Confluence sync reached maxPages cap'
      );
    } else {
      const activePageIds = preparedPages.map(({ page }) => String(page.id));
      const deleteRes =
        activePageIds.length === 0
          ? await txQuery(
              'DELETE FROM articles WHERE tenant_id = $1 AND is_demo = false RETURNING id',
              [tenantId]
            )
          : await txQuery(
              'DELETE FROM articles WHERE tenant_id = $1 AND is_demo = false AND NOT (confluence_page_id = ANY($2::text[])) RETURNING id',
              [tenantId, activePageIds]
            );
      articlesDeleted = deleteRes?.rows?.length ?? 0;
    }

    const visibility = await countNonDemoVisibility(tenantId, txQuery);

    return {
      articlesFound: preparedPages.length,
      articlesUpserted,
      articlesSkipped,
      articlesDeleted,
      articlesVisible: visibility.articlesVisible,
      unlabeledCount: visibility.unlabeledCount,
      orgsFound: orgIdByCode.size,
      kbSpaceConfigured: true,
      warnings: audienceWarnings,
    };
  });

  log.info(
    {
      tenantId,
      spaceId: tenant.kb_space_id,
      articlesFound: txResult.articlesFound,
      articlesUpserted: txResult.articlesUpserted,
      articlesSkipped: txResult.articlesSkipped,
      articlesDeleted: txResult.articlesDeleted,
      articlesVisible: txResult.articlesVisible,
      warningCount: txResult.warnings.length,
    },
    'Confluence article sync (B05/B07/B08) completed'
  );

  return txResult;
}

/**
 * Executes a tenant sync run wrapped in sync_runs audit tracking (Tasks B05-B09, B12).
 * Both scheduled triggers and manual/webtrigger invocations route through this function.
 */
export async function runTenantSync({
  tenantId,
  apiBaseUrl,
  systemToken,
  triggerSource = 'scheduled',
  syncExecutor,
  queryFn,
}) {
  const run = await startSyncRun({ tenantId, queryFn });

  try {
    const executor =
      typeof syncExecutor === 'function'
        ? syncExecutor
        : (ctx) => syncConfluenceArticles({ ...ctx, queryFn });

    const metrics = (await executor({
      tenantId,
      apiBaseUrl,
      systemToken,
      triggerSource,
    })) || {};

    const articlesSeen = Number(metrics.articlesFound ?? metrics.articlesSeen ?? 0);
    const articlesVisible = Number(metrics.articlesVisible ?? 0);
    const unlabeledCount = Number(metrics.unlabeledCount ?? Math.max(0, articlesSeen - articlesVisible));
    const orgsSeen = Number(metrics.orgsFound ?? metrics.orgsSeen ?? 0);

    const finished = await finishSyncRun({
      runId: run.id,
      tenantId,
      articlesSeen,
      articlesVisible,
      orgsSeen,
      queryFn,
    });

    return {
      runId: run.id,
      syncedAt: finished?.finished_at || new Date().toISOString(),
      status: 'success',
      triggerSource,
      articlesFound: articlesSeen,
      articlesUpserted: Number(metrics.articlesUpserted ?? articlesSeen),
      articlesSkipped: Number(metrics.articlesSkipped ?? 0),
      articlesDeleted: Number(metrics.articlesDeleted ?? 0),
      articlesVisible,
      unlabeledCount,
      orgsFound: orgsSeen,
    };
  } catch (err) {
    await failSyncRun({
      runId: run.id,
      errorMessage: err instanceof Error ? err.message : String(err),
      queryFn,
    });
    if (err && typeof err === 'object') {
      err.runId = run.id;
    }
    throw err;
  }
}
