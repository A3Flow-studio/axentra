import test from 'node:test';
import assert from 'node:assert/strict';
import { getSyncHistory, runTenantSync } from '../src/services/sync.service.js';

function createInMemorySyncDb() {
  let runSeq = 0;
  let tick = 1_700_000_000_000;
  const nextIso = () => {
    tick += 1000;
    return new Date(tick).toISOString();
  };

  const state = {
    tenants: [{ id: 1, last_sync_at: null }],
    sync_runs: [],
  };

  async function queryFn(sql, params = []) {
    if (sql.includes('INSERT INTO sync_runs')) {
      const [tenantId] = params;
      const run = {
        id: ++runSeq,
        tenant_id: tenantId,
        started_at: nextIso(),
        finished_at: null,
        status: 'running',
        articles_seen: null,
        articles_visible: null,
        orgs_seen: null,
        error_message: null,
      };
      state.sync_runs.push(run);
      return { rows: [{ ...run }] };
    }

    if (sql.includes("status = 'success'")) {
      const [runId, articlesSeen, articlesVisible, orgsSeen] = params;
      const run = state.sync_runs.find((r) => r.id === runId);
      run.finished_at = nextIso();
      run.status = 'success';
      run.articles_seen = articlesSeen;
      run.articles_visible = articlesVisible;
      run.orgs_seen = orgsSeen;
      run.error_message = null;
      return { rows: [{ ...run }] };
    }

    if (sql.includes("status = 'failed'")) {
      const [runId, errorMessage] = params;
      const run = state.sync_runs.find((r) => r.id === runId);
      run.finished_at = nextIso();
      run.status = 'failed';
      run.error_message = errorMessage;
      return { rows: [{ ...run }] };
    }

    if (sql.startsWith('UPDATE tenants SET last_sync_at = now()')) {
      const [tenantId] = params;
      const tenant = state.tenants.find((t) => t.id === tenantId);
      if (tenant) {
        tenant.last_sync_at = nextIso();
      }
      return { rows: [] };
    }

    if (sql.startsWith('SELECT last_sync_at FROM tenants')) {
      const [tenantId] = params;
      const tenant = state.tenants.find((t) => t.id === tenantId);
      return { rows: tenant ? [{ last_sync_at: tenant.last_sync_at }] : [] };
    }

    if (sql.includes('FROM sync_runs') && sql.includes('ORDER BY started_at DESC')) {
      const [tenantId, limit] = params;
      const filtered = state.sync_runs
        .filter((r) => r.tenant_id === tenantId)
        .sort((a, b) => b.id - a.id)
        .slice(0, limit);
      return { rows: filtered.map((r) => ({ ...r })) };
    }

    return { rows: [] };
  }

  return { state, queryFn };
}

test('B12: runTenantSync records success metrics in sync_runs and updates tenants.last_sync_at', async () => {
  const db = createInMemorySyncDb();
  const observedTriggers = [];

  const summary = await runTenantSync({
    tenantId: 1,
    apiBaseUrl: 'https://api.atlassian.com/ex/confluence/cloud-1',
    systemToken: 'sys-token',
    triggerSource: 'webtrigger',
    queryFn: db.queryFn,
    syncExecutor: async ({ triggerSource }) => {
      observedTriggers.push(triggerSource);
      return { articlesFound: 8, articlesVisible: 6, unlabeledCount: 2, orgsFound: 3 };
    },
  });

  assert.deepEqual(observedTriggers, ['webtrigger']);
  assert.equal(summary.runId, 1);
  assert.equal(summary.status, 'success');
  assert.equal(summary.triggerSource, 'webtrigger');
  assert.equal(summary.articlesFound, 8);
  assert.equal(summary.articlesVisible, 6);
  assert.equal(summary.unlabeledCount, 2);
  assert.equal(summary.orgsFound, 3);

  assert.equal(db.state.sync_runs.length, 1);
  assert.equal(db.state.sync_runs[0].status, 'success');
  assert.equal(db.state.sync_runs[0].articles_seen, 8);
  assert.equal(db.state.sync_runs[0].articles_visible, 6);
  assert.equal(db.state.sync_runs[0].orgs_seen, 3);
  assert.ok(db.state.tenants[0].last_sync_at !== null);
});

test('B12: runTenantSync records failure in sync_runs without advancing tenants.last_sync_at', async () => {
  const db = createInMemorySyncDb();

  await assert.rejects(
    () =>
      runTenantSync({
        tenantId: 1,
        triggerSource: 'scheduled',
        queryFn: db.queryFn,
        syncExecutor: async () => {
          throw new Error('Confluence 429 rate limited');
        },
      }),
    /Confluence 429 rate limited/
  );

  assert.equal(db.state.sync_runs.length, 1);
  assert.equal(db.state.sync_runs[0].status, 'failed');
  assert.equal(db.state.sync_runs[0].error_message, 'Confluence 429 rate limited');
  assert.ok(db.state.sync_runs[0].finished_at !== null);
  assert.equal(db.state.tenants[0].last_sync_at, null);
});

test('B12: getSyncHistory returns newest runs first alongside lastSyncAt', async () => {
  const db = createInMemorySyncDb();

  await runTenantSync({
    tenantId: 1,
    triggerSource: 'scheduled',
    queryFn: db.queryFn,
    syncExecutor: async () => ({ articlesFound: 5, articlesVisible: 4, orgsFound: 2 }),
  });

  await runTenantSync({
    tenantId: 1,
    triggerSource: 'webtrigger',
    queryFn: db.queryFn,
    syncExecutor: async () => ({ articlesFound: 8, articlesVisible: 6, orgsFound: 3 }),
  });

  const history = await getSyncHistory({ tenantId: 1, limit: 5, queryFn: db.queryFn });

  assert.ok(history.lastSyncAt !== null);
  assert.equal(history.runs.length, 2);
  assert.equal(history.runs[0].id, 2);
  assert.equal(history.runs[0].articlesSeen, 8);
  assert.equal(history.runs[1].id, 1);
  assert.equal(history.runs[1].articlesSeen, 5);
});
