import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getSyncHistory,
  runTenantSync,
  syncConfluenceArticles,
} from '../src/services/sync.service.js';

function createInMemorySyncDb() {
  let runSeq = 0;
  let tick = 1_700_000_000_000;
  const nextIso = () => {
    tick += 1000;
    return new Date(tick).toISOString();
  };

  const state = {
    tenants: [{ id: 1, cloud_id: 'cloud-1', kb_space_id: 'space-99', last_sync_at: null }],
    client_orgs: [
      { id: 10, tenant_id: 1, code: 'alfa' },
      { id: 11, tenant_id: 1, code: 'beta' },
    ],
    articles: [],
    article_audiences: [],
    sync_runs: [],
  };

  async function queryFn(sql, params = []) {
    if (sql.includes('SELECT id, code FROM client_orgs')) {
      const [tenantId] = params;
      return {
        rows: state.client_orgs
          .filter((o) => o.tenant_id === tenantId)
          .map((o) => ({ id: o.id, code: o.code })),
      };
    }

    if (sql.includes('DELETE FROM article_audiences WHERE article_id = $1')) {
      const [articleId] = params;
      state.article_audiences = state.article_audiences.filter((aa) => aa.article_id !== articleId);
      return { rows: [] };
    }

    if (sql.includes('INSERT INTO article_audiences')) {
      if (sql.includes("'org'")) {
        const [articleId, orgId] = params;
        state.article_audiences.push({
          article_id: articleId,
          audience_type: 'org',
          client_org_id: orgId,
        });
      } else {
        const [articleId, audienceType] = params;
        state.article_audiences.push({
          article_id: articleId,
          audience_type: audienceType,
          client_org_id: null,
        });
      }
      return { rows: [] };
    }

    if (sql.includes('LEFT JOIN article_audiences')) {
      const [tenantId] = params;
      const rows = [];
      for (const a of state.articles.filter((art) => art.tenant_id === tenantId && !art.is_demo)) {
        const audiences = state.article_audiences.filter((aa) => aa.article_id === a.id);
        if (audiences.length === 0) {
          rows.push({ id: a.id, audience_type: null });
        } else {
          for (const aa of audiences) {
            rows.push({ id: a.id, audience_type: aa.audience_type });
          }
        }
      }
      return { rows };
    }

    if (sql.includes('SELECT id, cloud_id, kb_space_id FROM tenants')) {
      const found = state.tenants.find((t) => t.id === params[0]);
      return { rows: found ? [{ ...found }] : [] };
    }

    if (sql.includes('SELECT confluence_page_id, source_version FROM articles')) {
      const [tenantId] = params;
      return {
        rows: state.articles
          .filter((a) => a.tenant_id === tenantId && !a.is_demo)
          .map((a) => ({
            confluence_page_id: a.confluence_page_id,
            source_version: a.source_version,
          })),
      };
    }

    if (sql.includes('INSERT INTO articles')) {
      const [
        tenantId,
        confluencePageId,
        title,
        bodyText,
        rawLabels,
        sourceVersion,
        sourceUpdatedAt,
      ] = params;
      const existing = state.articles.find(
        (a) => a.tenant_id === tenantId && a.confluence_page_id === confluencePageId
      );
      if (existing) {
        existing.title = title;
        existing.body_text = bodyText;
        existing.raw_labels = rawLabels;
        existing.source_version = sourceVersion;
        existing.source_updated_at = sourceUpdatedAt;
        return { rows: [{ id: existing.id }] };
      }
      const created = {
        id: state.articles.length + 1,
        tenant_id: tenantId,
        confluence_page_id: confluencePageId,
        title,
        body_text: bodyText,
        raw_labels: rawLabels,
        source_version: sourceVersion,
        source_updated_at: sourceUpdatedAt,
        is_demo: false,
      };
      state.articles.push(created);
      return { rows: [{ id: created.id }] };
    }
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

test('B05: syncConfluenceArticles upserts pages + raw_labels, skips unchanged versions, and updates bumped versions', async () => {
  const db = createInMemorySyncDb();
  const labelCalls = [];
  let pageVersion2 = 1;

  const fetchPagesFn = async () => [
    {
      id: '1001',
      title: 'Cara Reset Password',
      version: 3,
      updatedAt: '2026-12-08T10:00:00.000Z',
      bodyStorage: '<p>Klik <strong>Lupa Password</strong>.</p>',
    },
    {
      id: '1002',
      title: 'Panduan VPN Alfa',
      version: pageVersion2,
      updatedAt: '2026-12-08T11:00:00.000Z',
      bodyStorage: '<p>Versi awal VPN</p>',
    },
  ];

  const fetchLabelsFn = async ({ pageId }) => {
    labelCalls.push(pageId);
    if (pageId === '1001') return ['aud-all'];
    return pageVersion2 === 1 ? ['aud-org-alfa'] : ['aud-org-alfa', 'aud-org-beta'];
  };

  // Run 1: both pages are new -> fetches labels and upserts both
  const run1 = await syncConfluenceArticles({
    tenantId: 1,
    systemToken: 'sys-token-1',
    fetchPagesFn,
    fetchLabelsFn,
    sleepFn: async () => {},
    queryFn: db.queryFn,
  });

  assert.equal(run1.articlesFound, 2);
  assert.equal(run1.articlesUpserted, 2);
  assert.equal(run1.articlesSkipped, 0);
  assert.deepEqual(labelCalls, ['1001', '1002']);
  assert.equal(db.state.articles.length, 2);
  assert.deepEqual(db.state.articles[0].raw_labels, ['aud-all']);
  assert.equal(db.state.articles[0].body_text, 'Klik Lupa Password.');
  assert.deepEqual(db.state.articles[1].raw_labels, ['aud-org-alfa']);

  // Run 2: unchanged versions -> skips label fetch and DB upserts
  labelCalls.length = 0;
  const run2 = await syncConfluenceArticles({
    tenantId: 1,
    systemToken: 'sys-token-1',
    fetchPagesFn,
    fetchLabelsFn,
    sleepFn: async () => {},
    queryFn: db.queryFn,
  });

  assert.equal(run2.articlesFound, 2);
  assert.equal(run2.articlesUpserted, 0);
  assert.equal(run2.articlesSkipped, 2);
  assert.deepEqual(labelCalls, []);

  // Run 3: page 1002 bumps version 1 -> 2, uses fallback getSystemTokenFn
  pageVersion2 = 2;
  const run3 = await syncConfluenceArticles({
    tenantId: 1,
    getSystemTokenFn: async () => ({
      systemToken: 'stored-sys-token',
      apiBaseUrl: 'https://api.atlassian.com/ex/confluence/cloud-1',
    }),
    fetchPagesFn,
    fetchLabelsFn,
    sleepFn: async () => {},
    queryFn: db.queryFn,
  });

  assert.equal(run3.articlesUpserted, 1);
  assert.equal(run3.articlesSkipped, 1);
  assert.deepEqual(labelCalls, ['1002']);
  assert.equal(db.state.articles[1].source_version, 2);
  assert.deepEqual(db.state.articles[1].raw_labels, ['aud-org-alfa', 'aud-org-beta']);
});

test('B05: syncConfluenceArticles exits cleanly with 0 articles when kb_space_id is not set', async () => {
  const db = createInMemorySyncDb();
  db.state.tenants[0].kb_space_id = null;

  const summary = await runTenantSync({
    tenantId: 1,
    systemToken: 'sys-token',
    queryFn: db.queryFn,
  });

  assert.equal(summary.status, 'success');
  assert.equal(summary.articlesFound, 0);
  assert.equal(summary.articlesUpserted, 0);
  assert.equal(db.state.sync_runs[0].status, 'success');
});
