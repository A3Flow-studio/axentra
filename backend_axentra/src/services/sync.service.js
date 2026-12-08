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
    if (typeof syncExecutor !== 'function') {
      const notReadyErr = new Error(
        'Confluence/JSM sync connector not implemented yet (Tasks B05, B09)'
      );
      notReadyErr.code = 'SYNC_CONNECTOR_NOT_IMPLEMENTED';
      throw notReadyErr;
    }

    const metrics = (await syncExecutor({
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
