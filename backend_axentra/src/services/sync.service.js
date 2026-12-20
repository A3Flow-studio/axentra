import {
  DEFAULT_SYNC_MAX_PAGES,
  fetchConfluencePageLabels,
  fetchConfluencePages,
  fetchJsmOrgUsers,
  fetchJsmOrganizations,
} from '../clients/atlassian.client.js';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { stripEdgeChar } from '../utils/stringSafety.js';
import { formatUtcDate } from './aiQuota.service.js';
import { costAlertService } from './costAlert.service.js';
import { DEFAULT_MAX_TEXT_LENGTH, htmlToPlainText } from './htmlToText.service.js';
import { analyzeAudienceLabels } from './labelParser.service.js';
import { getSystemToken } from './tenant.service.js';

const DEFAULT_LABEL_FETCH_DELAY_MS = 25; // kept for API compatibility; labels now use bounded concurrency
const LABEL_FETCH_CONCURRENCY = 6;
const STALE_SYNC_RUN_MINUTES = 10;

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

  // A run that has been 'running' for far longer than any real sync was killed mid-way (deploy, crash).
  // Close it so it neither blocks the tenant forever nor shows as running in the admin console.
  await runQuery(
    `UPDATE sync_runs
     SET status = 'failed', finished_at = now(), error_message = 'Interrupted (no result recorded)'
     WHERE tenant_id = $1 AND status = 'running'
       AND started_at < now() - ($2::int * interval '1 minute')`,
    [tenantId, STALE_SYNC_RUN_MINUTES]
  );

  try {
    const res = await runQuery(
      `INSERT INTO sync_runs (tenant_id, status)
       VALUES ($1, 'running')
       RETURNING id, tenant_id, started_at, status`,
      [tenantId]
    );
    return res.rows[0];
  } catch (err) {
    // Unique index sync_runs_one_running_per_tenant: another sync of this tenant is in progress.
    if (err?.code === '23505') {
      const busy = new Error('A sync is already running for this tenant');
      busy.code = 'SYNC_IN_PROGRESS';
      throw busy;
    }
    throw err;
  }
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

async function resolveSyncAuth({ tenantId, apiBaseUrl, systemToken, getSystemTokenFn }) {
  let effectiveToken = typeof systemToken === 'string' ? systemToken.trim() : '';
  let effectiveApiBaseUrl = typeof apiBaseUrl === 'string' ? apiBaseUrl.trim() : '';

  if (!effectiveToken) {
    const stored = await getSystemTokenFn(tenantId);
    effectiveToken = stored.systemToken;
    if (!effectiveApiBaseUrl) {
      effectiveApiBaseUrl = stored.apiBaseUrl;
    }
  }

  return { effectiveToken, effectiveApiBaseUrl };
}

/**
 * Generates a unique lowercase org label code from a JSM organization name (Task B09, ADR-001).
 */
export function generateInitialOrgCode(name, existingCodes = new Set()) {
  const base =
    stripEdgeChar(
      String(name || '')
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-'),
      '-'
    ) || 'org';

  let candidate = base;
  let suffix = 2;
  while (existingCodes.has(candidate)) {
    candidate = `${base}${suffix}`;
    suffix += 1;
  }
  return candidate;
}

/**
 * Syncs JSM organizations, users (lowercase email), and memberships into
 * `client_orgs`, `client_users`, and `client_user_orgs` (Task B09, ADR-001).
 * Never alters existing admin-owned `client_orgs.code`, and preserves `is_demo = true` rows and
 * memberships an admin added by hand (`client_user_orgs.source = 'manual'`).
 */
export async function syncJsmOrganizationsAndUsers({
  tenantId,
  apiBaseUrl = null,
  systemToken = null,
  memberDelayMs = DEFAULT_LABEL_FETCH_DELAY_MS,
  fetchOrgsFn = fetchJsmOrganizations,
  fetchOrgUsersFn = fetchJsmOrgUsers,
  getSystemTokenFn = getSystemToken,
  sleepFn = defaultSleep,
  queryFn,
  withTransactionFn,
  log = logger,
} = {}) {
  if (!tenantId) {
    throw new Error('tenantId is required for JSM organization sync');
  }

  const runQuery = await resolveQueryFn(queryFn);
  const tenantRes = await runQuery(
    'SELECT id, cloud_id, jsm_service_desk_id FROM tenants WHERE id = $1',
    [tenantId]
  );
  const tenant = tenantRes?.rows?.[0];
  if (!tenant) {
    throw new Error(`Tenant ${tenantId} not found`);
  }

  const { effectiveToken, effectiveApiBaseUrl } = await resolveSyncAuth({
    tenantId,
    apiBaseUrl,
    systemToken,
    getSystemTokenFn,
  });

  // Fetch JSM orgs and members outside the DB transaction; fall back gracefully on HTTP 403 (S4/B09).
  let fetchedOrgs;
  const fetchedMembersByOrgId = new Map();
  try {
    fetchedOrgs = await fetchOrgsFn({
      apiBaseUrl: effectiveApiBaseUrl,
      cloudId: tenant.cloud_id,
      systemToken: effectiveToken,
      serviceDeskId: tenant.jsm_service_desk_id || null,
    });

    for (let i = 0; i < fetchedOrgs.length; i += 1) {
      const org = fetchedOrgs[i];
      if (i > 0 && memberDelayMs > 0) {
        await sleepFn(memberDelayMs);
      }
      const members = await fetchOrgUsersFn({
        apiBaseUrl: effectiveApiBaseUrl,
        cloudId: tenant.cloud_id,
        systemToken: effectiveToken,
        organizationId: org.id,
      });
      fetchedMembersByOrgId.set(String(org.id), members);
    }
  } catch (err) {
    const status = err?.status ?? err?.statusCode;
    const jsmFallbackStatuses = new Set([401, 403, 404]);
    if (jsmFallbackStatuses.has(status)) {
      log.warn(
        { tenantId, cloudId: tenant.cloud_id, status, reason: err?.message ?? null },
        'JSM API unavailable or unauthorized on this installation; falling back to manual org/member mapping'
      );
      return {
        orgsFound: 0,
        usersSynced: 0,
        membershipsAdded: 0,
        membershipsRemoved: 0,
        jsmFallbackManual: true,
      };
    }
    throw err;
  }

  const txResult = await runInTransaction({ queryFn, withTransactionFn }, async (txQuery) => {
    const existingOrgsRes = await txQuery(
      'SELECT id, jsm_org_id, code, is_demo FROM client_orgs WHERE tenant_id = $1',
      [tenantId]
    );
    const existingCodes = new Set();
    const byJsmOrgId = new Map();

    for (const row of existingOrgsRes?.rows ?? []) {
      if (row.code) {
        existingCodes.add(String(row.code).trim().toLowerCase());
      }
      if (row.jsm_org_id) {
        byJsmOrgId.set(String(row.jsm_org_id), {
          id: row.id,
          code: row.code,
          isDemo: Boolean(row.is_demo),
        });
      }
    }

    const syncedOrgs = [];
    for (const org of fetchedOrgs) {
      const jsmOrgId = String(org.id);
      const orgName = String(org.name || '').trim() || jsmOrgId;
      const existing = byJsmOrgId.get(jsmOrgId);
      let clientOrgId;

      if (existing) {
        if (!existing.isDemo) {
          await txQuery('UPDATE client_orgs SET name = $2 WHERE id = $1 RETURNING id, code', [
            existing.id,
            orgName,
          ]);
        }
        clientOrgId = existing.id;
      } else {
        const initialCode = generateInitialOrgCode(orgName, existingCodes);
        existingCodes.add(initialCode);
        const upsertOrgRes = await txQuery(
          `INSERT INTO client_orgs (tenant_id, jsm_org_id, name, code, is_demo)
           VALUES ($1, $2, $3, $4, false)
           ON CONFLICT (tenant_id, jsm_org_id)
           DO UPDATE SET name = EXCLUDED.name
           RETURNING id, code`,
          [tenantId, jsmOrgId, orgName, initialCode]
        );
        clientOrgId = upsertOrgRes.rows[0].id;
      }

      syncedOrgs.push({
        clientOrgId,
        jsmOrgId,
        members: fetchedMembersByOrgId.get(jsmOrgId) ?? [],
      });
    }

    const syncedEmails = new Set();
    let membershipsAdded = 0;
    let membershipsRemoved = 0;

    // Organizations deleted in JSM must lose their portal access too (cascades to memberships and
    // audience rules). Never prune on an empty org list: that is indistinguishable from a failed read.
    let orgsRemoved = 0;
    if (syncedOrgs.length > 0) {
      const keptJsmOrgIds = syncedOrgs.map((o) => o.jsmOrgId);
      const removedOrgsRes = await txQuery(
        `DELETE FROM client_orgs
         WHERE tenant_id = $1
           AND is_demo = false
           AND jsm_org_id IS NOT NULL
           AND NOT (jsm_org_id = ANY($2::text[]))
         RETURNING id`,
        [tenantId, keptJsmOrgIds]
      );
      orgsRemoved = removedOrgsRes?.rows?.length ?? 0;
      if (orgsRemoved > 0) {
        log.info({ tenantId, orgsRemoved }, 'Removed organizations that no longer exist in JSM');
      }
    }

    // If every organization came back with zero members (or zero members with a readable email
    // due to Atlassian GDPR privacy) while memberships exist, keep existing memberships instead
    // of mass-revoking everybody's access.
    let skipMembershipPrune = false;
    const hasAnySyncedEmail = syncedOrgs.some((o) =>
      (o.members ?? []).some(
        (m) => typeof m?.emailAddress === 'string' && m.emailAddress.trim().length > 0
      )
    );
    if (syncedOrgs.length > 0 && !hasAnySyncedEmail) {
      const existingMembers = await txQuery(
        `SELECT 1
         FROM client_user_orgs cuo
         JOIN client_users cu ON cu.id = cuo.client_user_id
         WHERE cu.tenant_id = $1 AND cu.is_demo = false
         LIMIT 1`,
        [tenantId]
      );
      skipMembershipPrune = (existingMembers?.rows?.length ?? 0) > 0;
      if (skipMembershipPrune) {
        log.warn(
          { tenantId, orgs: syncedOrgs.length },
          'JSM returned no members with readable emails for any organization; keeping existing memberships'
        );
      }
    }

    for (const { clientOrgId, jsmOrgId, members } of syncedOrgs) {
      const activeUserIds = [];
      const seenInOrg = new Set();

      for (const member of members) {
        const email =
          typeof member?.emailAddress === 'string' ? member.emailAddress.trim().toLowerCase() : '';
        if (!email) {
          log.warn(
            { tenantId, jsmOrgId, accountId: member?.accountId ?? null },
            'Skipping JSM organization member without email address'
          );
          continue;
        }
        if (seenInOrg.has(email)) continue;
        seenInOrg.add(email);

        const displayName = typeof member?.displayName === 'string' ? member.displayName.trim() : '';
        const jsmAccountId = member?.accountId ? String(member.accountId) : null;

        const userRes = await txQuery(
          `INSERT INTO client_users (tenant_id, email, name, jsm_account_id, is_demo)
           VALUES ($1, $2, $3, $4, false)
           ON CONFLICT (tenant_id, email) DO UPDATE
             SET name = COALESCE(NULLIF(EXCLUDED.name, ''), client_users.name),
                 jsm_account_id = COALESCE(EXCLUDED.jsm_account_id, client_users.jsm_account_id),
                 is_demo = false
           RETURNING id`,
          [tenantId, email, displayName || null, jsmAccountId]
        );
        const userId = userRes.rows[0].id;
        activeUserIds.push(userId);
        syncedEmails.add(email);

        const linkRes = await txQuery(
          `INSERT INTO client_user_orgs (client_user_id, client_org_id)
           VALUES ($1, $2)
           ON CONFLICT DO NOTHING
           RETURNING client_user_id`,
          [userId, clientOrgId]
        );
        if (linkRes?.rows?.length) {
          membershipsAdded += 1;
        }
      }

      if (skipMembershipPrune) continue;

      const pruneRes =
        activeUserIds.length === 0
          ? await txQuery(
              `DELETE FROM client_user_orgs cuo
               USING client_users cu
               WHERE cuo.client_user_id = cu.id
                 AND cuo.client_org_id = $1
                 AND cu.is_demo = false
                 AND cuo.source = 'sync'
               RETURNING cuo.client_user_id`,
              [clientOrgId]
            )
          : await txQuery(
              `DELETE FROM client_user_orgs cuo
               USING client_users cu
               WHERE cuo.client_user_id = cu.id
                 AND cuo.client_org_id = $1
                 AND cu.is_demo = false
                 AND cuo.source = 'sync'
                 AND NOT (cu.id = ANY($2::int[]))
               RETURNING cuo.client_user_id`,
              [clientOrgId, activeUserIds]
            );
      membershipsRemoved += pruneRes?.rows?.length ?? 0;
    }

    return {
      orgsFound: syncedOrgs.length,
      orgsRemoved,
      usersSynced: syncedEmails.size,
      membershipsAdded,
      membershipsRemoved,
      jsmFallbackManual: false,
    };
  });

  log.info(
    {
      tenantId,
      orgsFound: txResult.orgsFound,
      usersSynced: txResult.usersSynced,
      membershipsAdded: txResult.membershipsAdded,
      membershipsRemoved: txResult.membershipsRemoved,
    },
    'JSM organization and member sync (B09) completed'
  );

  return txResult;
}

async function lastSyncSawArticles(tenantId, runQuery) {
  const res = await runQuery(
    `SELECT articles_seen FROM sync_runs
     WHERE tenant_id = $1 AND status = 'success'
     ORDER BY id DESC
     LIMIT 1`,
    [tenantId]
  );
  return Number(res?.rows?.[0]?.articles_seen ?? 0) > 0;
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
  maxPages = env.SYNC_MAX_ARTICLES_PER_TENANT,
  maxArticleChars = env.SYNC_MAX_ARTICLE_CHARS,
  maxRawHtmlChars = env.SYNC_MAX_RAW_HTML_CHARS,
  labelDelayMs = DEFAULT_LABEL_FETCH_DELAY_MS,
  fetchPagesFn = fetchConfluencePages,
  fetchLabelsFn = fetchConfluencePageLabels,
  getSystemTokenFn = getSystemToken,
  htmlToTextFn = htmlToPlainText,
  alertService = costAlertService,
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

  const effectiveMaxPages =
    Number.isInteger(Number(maxPages)) && Number(maxPages) > 0
      ? Number(maxPages)
      : DEFAULT_SYNC_MAX_PAGES;
  const effectiveMaxArticleChars =
    Number.isInteger(Number(maxArticleChars)) && Number(maxArticleChars) > 0
      ? Number(maxArticleChars)
      : DEFAULT_MAX_TEXT_LENGTH;
  const effectiveMaxRawHtmlChars =
    Number.isInteger(Number(maxRawHtmlChars)) && Number(maxRawHtmlChars) > 0
      ? Number(maxRawHtmlChars)
      : 500_000;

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
      articlesCapped: false,
      articlesTruncated: 0,
      maxArticlesPerTenant: effectiveMaxPages,
      maxArticleChars: effectiveMaxArticleChars,
      kbSpaceConfigured: false,
    };
  }

  const { effectiveToken, effectiveApiBaseUrl } = await resolveSyncAuth({
    tenantId,
    apiBaseUrl,
    systemToken,
    getSystemTokenFn,
  });

  // Fetch pages and current labels from Confluence before starting the DB transaction.
  const pages = await fetchPagesFn({
    apiBaseUrl: effectiveApiBaseUrl,
    cloudId: tenant.cloud_id,
    systemToken: effectiveToken,
    spaceId: tenant.kb_space_id,
    // Ask for one extra page so exceeding the cap is detectable (exactly `max` pages is complete).
    maxPages: effectiveMaxPages + 1,
  });

  const boundedPages = Array.isArray(pages) ? pages.slice(0, effectiveMaxPages) : [];
  // Capped only when the source really had more pages than we keep. Exactly `max` pages is complete.
  const articlesCapped = Array.isArray(pages) && pages.length > effectiveMaxPages;

  // Labels are fetched with bounded concurrency (a sequential loop over ~200 pages exceeds the
  // Forge remote timeout). One failing page must not abort the whole sync: it is kept as-is
  // (not updated, not pruned) and reported as a warning.
  const preparedPages = new Array(boundedPages.length);
  let nextIndex = 0;
  const fetchOne = async (i) => {
    const page = boundedPages[i];
    try {
      const rawLabels = await fetchLabelsFn({
        apiBaseUrl: effectiveApiBaseUrl,
        cloudId: tenant.cloud_id,
        systemToken: effectiveToken,
        pageId: page.id,
      });
      const cleanLabels = Array.isArray(rawLabels)
        ? rawLabels.map((l) => String(l).trim()).filter(Boolean)
        : [];
      preparedPages[i] = { page, cleanLabels, labelsFailed: false };
    } catch (err) {
      log.warn(
        { tenantId, pageId: String(page.id), message: err?.message },
        'Could not read labels for a page; leaving its current copy untouched'
      );
      preparedPages[i] = { page, cleanLabels: [], labelsFailed: true };
    }
  };
  const worker = async () => {
    while (nextIndex < boundedPages.length) {
      const i = nextIndex;
      nextIndex += 1;
      await fetchOne(i);
    }
  };
  await Promise.all(
    Array.from({ length: Math.min(LABEL_FETCH_CONCURRENCY, boundedPages.length) }, worker)
  );
  const labelFailures = preparedPages.filter((p) => p.labelsFailed).length;
  // A source with labels failing everywhere is a failed read, not a result: stop before touching data.
  if (boundedPages.length > 0 && labelFailures === boundedPages.length) {
    throw new Error('Could not read labels for any Confluence page; sync aborted without changes');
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
    let articlesTruncated = 0;
    const audienceWarnings = [];

    for (const { page, cleanLabels, labelsFailed } of preparedPages) {
      if (labelsFailed) continue;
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
        const rawHtml = String(page.bodyStorage || '');
        const rawHtmlTruncated = rawHtml.length > effectiveMaxRawHtmlChars;
        const safeRawHtml = rawHtmlTruncated
          ? rawHtml.slice(0, effectiveMaxRawHtmlChars)
          : rawHtml;

        let bodyText = htmlToTextFn(safeRawHtml, { maxLength: effectiveMaxArticleChars });
        bodyText = typeof bodyText === 'string' ? bodyText : String(bodyText || '');
        const plainTextTruncated =
          rawHtmlTruncated ||
          bodyText.length > effectiveMaxArticleChars ||
          // the converter marks its own cut with '...' at the very end of a text that filled the limit
          (bodyText.endsWith('...') && bodyText.length >= effectiveMaxArticleChars - 3);
        if (bodyText.length > effectiveMaxArticleChars) {
          bodyText = bodyText.slice(0, effectiveMaxArticleChars);
        }
        if (plainTextTruncated) {
          articlesTruncated += 1;
        }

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
    let pruneSkippedEmpty = false;
    const isTruncated = articlesCapped;

    if (isTruncated) {
      log.warn(
        { tenantId, maxPages: effectiveMaxPages },
        'Skipping deleted-article prune because Confluence sync reached maxPages cap'
      );
    } else if (preparedPages.length === 0 && (await lastSyncSawArticles(tenantId, txQuery))) {
      // An empty page list right after a run that saw articles is more likely a failed read
      // (permissions, wrong space, API hiccup) than a deleted knowledge base. Keep the data once;
      // a second consecutive empty result is then accepted as real.
      log.warn(
        { tenantId, spaceId: tenant.kb_space_id },
        'Confluence returned no pages after a run that had pages; skipping prune this time'
      );
      pruneSkippedEmpty = true;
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
      articlesCapped,
      articlesTruncated,
      pruneSkippedEmpty,
      maxArticlesPerTenant: effectiveMaxPages,
      maxArticleChars: effectiveMaxArticleChars,
      kbSpaceConfigured: true,
      warnings: audienceWarnings,
    };
  });

  if (articlesCapped) {
    alertService
      ?.notifyCostAlert?.({
        alertKey: `sync-article-cap:${tenantId}:${formatUtcDate()}`,
        severity: 'warning',
        event: 'sync_article_cap_reached',
        title: `Tenant ${tenantId} hit Confluence sync cap (${effectiveMaxPages} articles)`,
        summary: `Confluence sync stopped at the configured per-tenant ceiling of ${effectiveMaxPages} articles to protect database and LLM prompt costs.`,
        metrics: {
          tenantId,
          spaceId: tenant.kb_space_id,
          articlesSynced: txResult.articlesFound,
          maxArticlesPerTenant: effectiveMaxPages,
          articlesTruncated: txResult.articlesTruncated,
        },
        actionNote: 'Increase SYNC_MAX_ARTICLES_PER_TENANT only if a larger knowledge base is approved.',
      })
      ?.catch?.(() => {});
  }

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

export async function syncTenantAll({
  tenantId,
  apiBaseUrl = null,
  systemToken = null,
  queryFn,
  withTransactionFn,
} = {}) {
  // Run JSM sync first so newly discovered org codes exist when mapping Confluence labels.
  const jsmResult = await syncJsmOrganizationsAndUsers({
    tenantId,
    apiBaseUrl,
    systemToken,
    queryFn,
    withTransactionFn,
  });

  const confluenceResult = await syncConfluenceArticles({
    tenantId,
    apiBaseUrl,
    systemToken,
    queryFn,
    withTransactionFn,
  });

  return {
    ...confluenceResult,
    orgsFound: jsmResult.jsmFallbackManual ? confluenceResult.orgsFound : jsmResult.orgsFound,
    usersSynced: jsmResult.usersSynced,
    membershipsAdded: jsmResult.membershipsAdded,
    membershipsRemoved: jsmResult.membershipsRemoved,
    jsmFallbackManual: jsmResult.jsmFallbackManual,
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
        : (ctx) => syncTenantAll({ ...ctx, queryFn });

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
      usersSynced: Number(metrics.usersSynced ?? 0),
      membershipsRemoved: Number(metrics.membershipsRemoved ?? 0),
      jsmFallbackManual: Boolean(metrics.jsmFallbackManual),
      articlesCapped: Boolean(metrics.articlesCapped),
      articlesTruncated: Number(metrics.articlesTruncated ?? 0),
      maxArticlesPerTenant: metrics.maxArticlesPerTenant ?? env.SYNC_MAX_ARTICLES_PER_TENANT,
      maxArticleChars: metrics.maxArticleChars ?? env.SYNC_MAX_ARTICLE_CHARS,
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
