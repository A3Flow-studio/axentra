import {
  DEFAULT_SYNC_MAX_PAGES,
  fetchConfluencePageLabels,
  fetchConfluencePages,
} from '../clients/atlassian.client.js';
import { logger } from '../config/logger.js';
import { htmlToPlainText } from './htmlToText.service.js';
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

/**
 * Syncs Confluence pages + raw labels into `articles` for a tenant's configured kb_space_id (Task B05).
 * Skips unchanged page versions and bounds fetched pages to `maxPages`.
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

  const pages = await fetchPagesFn({
    apiBaseUrl: effectiveApiBaseUrl,
    cloudId: tenant.cloud_id,
    systemToken: effectiveToken,
    spaceId: tenant.kb_space_id,
    maxPages,
  });

  const existingRes = await runQuery(
    'SELECT confluence_page_id, source_version FROM articles WHERE tenant_id = $1 AND is_demo = false',
    [tenantId]
  );
  const existingVersions = new Map(
    (existingRes?.rows ?? []).map((row) => [String(row.confluence_page_id), row.source_version])
  );

  let articlesUpserted = 0;
  let articlesSkipped = 0;
  let fetchedLabelsCount = 0;

  for (const page of pages) {
    const existingVersion = existingVersions.get(String(page.id));
    if (
      existingVersion !== undefined &&
      existingVersion !== null &&
      page.version !== null &&
      page.version !== undefined &&
      Number(existingVersion) === Number(page.version)
    ) {
      articlesSkipped += 1;
      continue;
    }

    if (fetchedLabelsCount > 0 && labelDelayMs > 0) {
      await sleepFn(labelDelayMs);
    }

    const rawLabels = await fetchLabelsFn({
      apiBaseUrl: effectiveApiBaseUrl,
      cloudId: tenant.cloud_id,
      systemToken: effectiveToken,
      pageId: page.id,
    });
    fetchedLabelsCount += 1;

    const cleanLabels = Array.isArray(rawLabels)
      ? rawLabels.map((l) => String(l).trim()).filter(Boolean)
      : [];
    const bodyText = htmlToTextFn(page.bodyStorage || '');
    const sourceVersion =
      page.version !== null && page.version !== undefined ? Number(page.version) : null;
    const sourceUpdatedAt = page.updatedAt || null;

    await runQuery(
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
        String(page.id),
        page.title ?? '',
        bodyText,
        cleanLabels,
        sourceVersion,
        sourceUpdatedAt,
      ]
    );
    articlesUpserted += 1;
  }

  log.info(
    {
      tenantId,
      spaceId: tenant.kb_space_id,
      articlesFound: pages.length,
      articlesUpserted,
      articlesSkipped,
    },
    'Confluence article sync (B05) completed'
  );

  return {
    articlesFound: pages.length,
    articlesUpserted,
    articlesSkipped,
    articlesVisible: 0,
    unlabeledCount: pages.length,
    orgsFound: 0,
    kbSpaceConfigured: true,
  };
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
