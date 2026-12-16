import test from 'node:test';
import assert from 'node:assert/strict';
import {
  generateInitialOrgCode,
  getSyncHistory,
  runTenantSync,
  syncConfluenceArticles,
  syncJsmOrganizationsAndUsers,
} from '../src/services/sync.service.js';

function createInMemorySyncDb() {
  let runSeq = 0;
  let tick = 1_700_000_000_000;
  const nextIso = () => {
    tick += 1000;
    return new Date(tick).toISOString();
  };

  const state = {
    tenants: [
      {
        id: 1,
        cloud_id: 'cloud-1',
        kb_space_id: 'space-99',
        jsm_service_desk_id: null,
        last_sync_at: null,
      },
    ],
    client_orgs: [
      { id: 10, tenant_id: 1, jsm_org_id: 'jsm-10', name: 'PT Alfa', code: 'alfa', is_demo: false },
      { id: 11, tenant_id: 1, jsm_org_id: 'jsm-11', name: 'PT Beta', code: 'beta', is_demo: false },
    ],
    client_users: [],
    client_user_orgs: [],
    articles: [],
    article_audiences: [],
    sync_runs: [],
  };
  let orgSeq = 100;
  let userSeq = 200;

  async function queryFn(sql, params = []) {
    if (sql.includes('SELECT id, code FROM client_orgs')) {
      const [tenantId] = params;
      return {
        rows: state.client_orgs
          .filter((o) => o.tenant_id === tenantId)
          .map((o) => ({ id: o.id, code: o.code })),
      };
    }

    if (sql.includes('SELECT id, jsm_org_id, code, is_demo FROM client_orgs')) {
      const [tenantId] = params;
      return {
        rows: state.client_orgs
          .filter((o) => o.tenant_id === tenantId)
          .map((o) => ({ ...o })),
      };
    }

    if (sql.startsWith('UPDATE client_orgs SET name = $2 WHERE id = $1')) {
      const [id, name] = params;
      const org = state.client_orgs.find((o) => o.id === id);
      if (!org) return { rows: [] };
      org.name = name;
      return { rows: [{ id: org.id, code: org.code }] };
    }

    if (sql.includes('INSERT INTO client_orgs')) {
      const [tenantId, jsmOrgId, name, code] = params;
      const existingByJsm = state.client_orgs.find(
        (o) => o.tenant_id === tenantId && o.jsm_org_id === jsmOrgId
      );
      if (existingByJsm) {
        existingByJsm.name = name;
        return { rows: [{ id: existingByJsm.id, code: existingByJsm.code }] };
      }
      if (state.client_orgs.some((o) => o.tenant_id === tenantId && o.code === code)) {
        const err = new Error('duplicate key value violates unique constraint "client_orgs_tenant_id_code_key"');
        err.code = '23505';
        throw err;
      }
      const created = {
        id: ++orgSeq,
        tenant_id: tenantId,
        jsm_org_id: jsmOrgId,
        name,
        code,
        is_demo: false,
      };
      state.client_orgs.push(created);
      return { rows: [{ id: created.id, code: created.code }] };
    }

    if (sql.includes('INSERT INTO client_users')) {
      const [tenantId, email, name, jsmAccountId] = params;
      const existing = state.client_users.find(
        (u) => u.tenant_id === tenantId && u.email === email
      );
      if (existing) {
        if (name) existing.name = name;
        if (jsmAccountId) existing.jsm_account_id = jsmAccountId;
        existing.is_demo = false;
        return { rows: [{ id: existing.id }] };
      }
      const created = {
        id: ++userSeq,
        tenant_id: tenantId,
        email,
        name,
        jsm_account_id: jsmAccountId,
        is_demo: false,
      };
      state.client_users.push(created);
      return { rows: [{ id: created.id }] };
    }

    if (sql.includes('INSERT INTO client_user_orgs')) {
      const [userId, orgId] = params;
      const exists = state.client_user_orgs.some(
        (l) => l.client_user_id === userId && l.client_org_id === orgId
      );
      if (exists) return { rows: [] };
      state.client_user_orgs.push({ client_user_id: userId, client_org_id: orgId });
      return { rows: [{ client_user_id: userId }] };
    }

    if (sql.includes('DELETE FROM client_user_orgs cuo')) {
      const [orgId, activeUserIds] = params;
      const activeSet = Array.isArray(activeUserIds) ? new Set(activeUserIds) : new Set();
      const removed = [];
      state.client_user_orgs = state.client_user_orgs.filter((link) => {
        if (link.client_org_id !== orgId) return true;
        const user = state.client_users.find((u) => u.id === link.client_user_id);
        if (!user || user.is_demo) return true;
        if (!activeSet.has(link.client_user_id)) {
          removed.push({ client_user_id: link.client_user_id });
          return false;
        }
        return true;
      });
      return { rows: removed };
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

    if (
      sql.includes('SELECT id, cloud_id, kb_space_id FROM tenants') ||
      sql.includes('SELECT id, cloud_id, jsm_service_desk_id FROM tenants')
    ) {
      const found = state.tenants.find((t) => t.id === params[0]);
      return { rows: found ? [{ ...found }] : [] };
    }

    if (sql.includes('confluence_page_id, source_version FROM articles')) {
      const [tenantId] = params;
      return {
        rows: state.articles
          .filter((a) => a.tenant_id === tenantId && !a.is_demo)
          .map((a) => ({
            id: a.id,
            confluence_page_id: a.confluence_page_id,
            source_version: a.source_version,
          })),
      };
    }

    if (sql.startsWith('UPDATE articles SET raw_labels = $2::text[]')) {
      const [articleId, rawLabels] = params;
      const existing = state.articles.find((a) => a.id === articleId);
      if (existing) {
        existing.raw_labels = rawLabels;
      }
      return { rows: [] };
    }

    if (sql.startsWith('DELETE FROM articles')) {
      const [tenantId, activeIds] = params;
      const activeSet = Array.isArray(activeIds) ? new Set(activeIds) : null;
      const toDelete = state.articles.filter(
        (a) =>
          a.tenant_id === tenantId &&
          !a.is_demo &&
          (activeSet === null || !activeSet.has(a.confluence_page_id))
      );
      const deletedIds = new Set(toDelete.map((a) => a.id));
      state.articles = state.articles.filter((a) => !deletedIds.has(a.id));
      state.article_audiences = state.article_audiences.filter(
        (aa) => !deletedIds.has(aa.article_id)
      );
      return { rows: toDelete.map((a) => ({ id: a.id })) };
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
    if (sql.includes('UPDATE sync_runs') && sql.includes('Interrupted')) {
      return { rows: [], rowCount: 0 };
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

  // Run 2: unchanged versions -> skips body upsert, still refreshes labels & audiences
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
  assert.deepEqual(labelCalls, ['1001', '1002']);

  // Run 3: page 1002 bumps version 1 -> 2, uses fallback getSystemTokenFn
  labelCalls.length = 0;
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
  assert.deepEqual(labelCalls, ['1001', '1002']);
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
    syncExecutor: (ctx) => syncConfluenceArticles({ ...ctx, queryFn: db.queryFn }),
  });

  assert.equal(summary.status, 'success');
  assert.equal(summary.articlesFound, 0);
  assert.equal(summary.articlesUpserted, 0);
  assert.equal(db.state.sync_runs[0].status, 'success');
});

test('B08: revoking labels or adding aud-internal hides article immediately even without version bump', async () => {
  const db = createInMemorySyncDb();
  let currentLabels = ['aud-org-alfa'];

  const fetchPagesFn = async () => [
    {
      id: '2001',
      title: 'VPN Alfa Rahasia',
      version: 1,
      updatedAt: '2026-12-09T10:00:00.000Z',
      bodyStorage: '<p>Panduan VPN Alfa.</p>',
    },
  ];
  const fetchLabelsFn = async () => currentLabels;

  // 1. Sync with aud-org-alfa -> visible to Alfa
  const res1 = await syncConfluenceArticles({
    tenantId: 1,
    systemToken: 'sys-tok',
    fetchPagesFn,
    fetchLabelsFn,
    sleepFn: async () => {},
    queryFn: db.queryFn,
  });
  assert.equal(res1.articlesVisible, 1);
  assert.deepEqual(db.state.article_audiences, [
    { article_id: 1, audience_type: 'org', client_org_id: 10 },
  ]);

  // 2. Revoke label completely without bumping page version -> immediately hidden (0 rows)
  currentLabels = [];
  const res2 = await syncConfluenceArticles({
    tenantId: 1,
    systemToken: 'sys-tok',
    fetchPagesFn,
    fetchLabelsFn,
    sleepFn: async () => {},
    queryFn: db.queryFn,
  });
  assert.equal(res2.articlesSkipped, 1);
  assert.equal(res2.articlesVisible, 0);
  assert.deepEqual(db.state.article_audiences, []);
  assert.deepEqual(db.state.articles[0].raw_labels, []);

  // 3. Re-add aud-all alongside aud-internal -> internal overrides, still hidden
  currentLabels = ['aud-all', 'aud-internal'];
  const res3 = await syncConfluenceArticles({
    tenantId: 1,
    systemToken: 'sys-tok',
    fetchPagesFn,
    fetchLabelsFn,
    sleepFn: async () => {},
    queryFn: db.queryFn,
  });
  assert.equal(res3.articlesVisible, 0);
  assert.deepEqual(db.state.article_audiences, [
    { article_id: 1, audience_type: 'internal', client_org_id: null },
  ]);
});

test('B08: prunes deleted Confluence pages cleanly while preserving is_demo rows and respecting maxPages safety', async () => {
  const db = createInMemorySyncDb();
  // Seed a demo article that must never be deleted by Confluence sync
  db.state.articles.push({
    id: 99,
    tenant_id: 1,
    confluence_page_id: 'demo-page-1',
    title: 'Demo Article',
    body_text: 'Demo',
    raw_labels: ['aud-all'],
    source_version: 1,
    is_demo: true,
  });

  let activePages = [
    { id: '3001', title: 'Stay', version: 1, bodyStorage: '<p>Stay</p>' },
    { id: '3002', title: 'To Delete', version: 1, bodyStorage: '<p>Delete</p>' },
  ];

  const run1 = await syncConfluenceArticles({
    tenantId: 1,
    systemToken: 'sys-tok',
    fetchPagesFn: async () => activePages,
    fetchLabelsFn: async () => ['aud-all'],
    sleepFn: async () => {},
    queryFn: db.queryFn,
  });
  assert.equal(run1.articlesFound, 2);
  assert.equal(run1.articlesDeleted, 0);

  // Source has MORE pages than the cap (3 > 2): the fetch is truncated, so must NOT prune.
  // The sync asks for cap+1 pages, which is how exceeding the cap is detected.
  activePages = [
    { id: '3001', title: 'Stay', version: 1, bodyStorage: '<p>Stay</p>' },
    { id: '3003', title: 'Another', version: 1, bodyStorage: '<p>Another</p>' },
    { id: '3004', title: 'Third', version: 1, bodyStorage: '<p>Third</p>' },
  ];
  const cappedRun = await syncConfluenceArticles({
    tenantId: 1,
    systemToken: 'sys-tok',
    maxPages: 2,
    fetchPagesFn: async ({ maxPages }) => activePages.slice(0, maxPages),
    fetchLabelsFn: async () => ['aud-all'],
    sleepFn: async () => {},
    queryFn: db.queryFn,
  });
  assert.equal(cappedRun.articlesCapped, true);
  assert.equal(cappedRun.articlesDeleted, 0);
  assert.ok(db.state.articles.some((a) => a.confluence_page_id === '3002'));

  // Exactly `max` pages is a complete listing (not capped), so pruning is allowed.
  activePages = [
    { id: '3001', title: 'Stay', version: 1, bodyStorage: '<p>Stay</p>' },
    { id: '3003', title: 'Another', version: 1, bodyStorage: '<p>Another</p>' },
  ];
  const exactRun = await syncConfluenceArticles({
    tenantId: 1,
    systemToken: 'sys-tok',
    maxPages: 2,
    fetchPagesFn: async ({ maxPages }) => activePages.slice(0, maxPages),
    fetchLabelsFn: async () => ['aud-all'],
    sleepFn: async () => {},
    queryFn: db.queryFn,
  });
  assert.equal(exactRun.articlesCapped, false);
  assert.ok(!db.state.articles.some((a) => a.confluence_page_id === '3002'));

  // Remove 3002 & 3003 with normal maxPages -> both pruned; Stay & demo row remain
  activePages = [{ id: '3001', title: 'Stay', version: 1, bodyStorage: '<p>Stay</p>' }];
  const pruneRun = await syncConfluenceArticles({
    tenantId: 1,
    systemToken: 'sys-tok',
    maxPages: 200,
    fetchPagesFn: async () => activePages,
    fetchLabelsFn: async () => ['aud-all'],
    sleepFn: async () => {},
    queryFn: db.queryFn,
  });
  assert.equal(pruneRun.articlesDeleted, 1); // 3003 (3002 went in the exact-cap run)
  assert.deepEqual(
    db.state.articles.map((a) => a.confluence_page_id).sort(),
    ['3001', 'demo-page-1']
  );
  assert.equal(db.state.article_audiences.length, 1);
});

test('B08: rolls back entire sync transaction on mid-run failure while recording failed sync_runs', async () => {
  const db = createInMemorySyncDb();

  // Initial sync puts page 4001 with aud-all in DB
  await syncConfluenceArticles({
    tenantId: 1,
    systemToken: 'sys-tok',
    fetchPagesFn: async () => [{ id: '4001', title: 'Safe', version: 1, bodyStorage: '<p>Safe</p>' }],
    fetchLabelsFn: async () => ['aud-all'],
    sleepFn: async () => {},
    queryFn: db.queryFn,
  });

  // Transaction wrapper that snapshots & restores in-memory state on error
  const withTransactionFn = async (work) => {
    const snapArticles = structuredClone(db.state.articles);
    const snapAudiences = structuredClone(db.state.article_audiences);
    try {
      return await work(flakyQuery);
    } catch (err) {
      db.state.articles = snapArticles;
      db.state.article_audiences = snapAudiences;
      throw err;
    }
  };

  let deleteCalled = 0;
  const flakyQuery = async (sql, params) => {
    if (sql.includes('DELETE FROM article_audiences')) {
      deleteCalled += 1;
      if (deleteCalled === 2) {
        throw new Error('Simulated DB constraint failure mid-transaction');
      }
    }
    return db.queryFn(sql, params);
  };

  await assert.rejects(
    () =>
      runTenantSync({
        tenantId: 1,
        systemToken: 'sys-tok',
        queryFn: db.queryFn,
        syncExecutor: () =>
          syncConfluenceArticles({
            tenantId: 1,
            systemToken: 'sys-tok',
            fetchPagesFn: async () => [
              { id: '4001', title: 'Updated', version: 2, bodyStorage: '<p>Updated</p>' },
              { id: '4002', title: 'Fails', version: 1, bodyStorage: '<p>Fails</p>' },
            ],
            fetchLabelsFn: async () => ['aud-org-alfa'],
            sleepFn: async () => {},
            queryFn: flakyQuery,
            withTransactionFn,
          }),
      }),
    /Simulated DB constraint failure/
  );

  // Rolled back: original article 4001 + its 'aud-all' audience must remain intact, and sync_runs marked failed
  assert.equal(db.state.articles.length, 1);
  assert.equal(db.state.articles[0].source_version, 1);
  assert.deepEqual(db.state.article_audiences, [
    { article_id: 1, audience_type: 'all', client_org_id: null },
  ]);
  assert.equal(db.state.sync_runs[0].status, 'failed');
});

test('B09: generateInitialOrgCode creates clean unique slugs and avoids collisions', () => {
  const existing = new Set(['alfa']);
  assert.equal(generateInitialOrgCode('Alfa Corp', new Set()), 'alfa-corp');
  assert.equal(generateInitialOrgCode('Alfa', existing), 'alfa2');
  existing.add('alfa2');
  assert.equal(generateInitialOrgCode('Alfa', existing), 'alfa3');
  assert.equal(generateInitialOrgCode('!!!', new Set()), 'org');
});

test('B09: syncJsmOrganizationsAndUsers upserts orgs/users/memberships, preserves admin code on rename, normalizes email, and prunes removed members', async () => {
  const db = createInMemorySyncDb();
  db.state.client_orgs = []; // Start clean for tenant

  // Seed one demo org & user membership that must remain untouched
  db.state.client_orgs.push({
    id: 901,
    tenant_id: 1,
    jsm_org_id: null,
    name: 'Demo Org',
    code: 'demo-org',
    is_demo: true,
  });
  db.state.client_users.push({
    id: 902,
    tenant_id: 1,
    email: 'demo@example.com',
    name: 'Demo User',
    is_demo: true,
  });
  db.state.client_user_orgs.push({ client_user_id: 902, client_org_id: 901 });

  let orgs = [
    { id: 'org-1', name: 'Alfa' },
    { id: 'org-2', name: 'Alfa' }, // Same display name -> must get alfa2 without conflict
  ];
  let membersByOrg = {
    'org-1': [
      { accountId: 'acc-1', emailAddress: 'Budi@Alfa.COM', displayName: 'Budi' },
      { accountId: 'acc-2', emailAddress: 'sari@alfa.com', displayName: 'Sari' },
      { accountId: 'acc-no-email', emailAddress: null, displayName: 'No Email' },
    ],
    'org-2': [{ accountId: 'acc-1', emailAddress: 'budi@alfa.com', displayName: 'Budi' }],
  };

  // Run 1: initial sync
  const res1 = await syncJsmOrganizationsAndUsers({
    tenantId: 1,
    systemToken: 'sys-tok',
    fetchOrgsFn: async () => orgs,
    fetchOrgUsersFn: async ({ organizationId }) => membersByOrg[organizationId] || [],
    sleepFn: async () => {},
    queryFn: db.queryFn,
  });

  assert.equal(res1.orgsFound, 2);
  assert.equal(res1.usersSynced, 2); // budi@alfa.com & sari@alfa.com deduplicated lowercase
  assert.equal(res1.jsmFallbackManual, false);

  const realOrgs = db.state.client_orgs.filter((o) => !o.is_demo);
  assert.deepEqual(
    realOrgs.map((o) => ({ jsm_org_id: o.jsm_org_id, code: o.code })),
    [
      { jsm_org_id: 'org-1', code: 'alfa' },
      { jsm_org_id: 'org-2', code: 'alfa2' },
    ]
  );

  // Admin customizes org-1 code; JSM renames org-1 and removes sari@alfa.com from org-1
  realOrgs[0].code = 'pt-alfa-custom';
  orgs = [
    { id: 'org-1', name: 'PT Alfa Indonesia' },
    { id: 'org-2', name: 'Alfa' },
  ];
  membersByOrg['org-1'] = [
    { accountId: 'acc-1', emailAddress: 'budi@alfa.com', displayName: 'Budi Santoso' },
  ];

  // Run 2: rename & membership removal
  const res2 = await syncJsmOrganizationsAndUsers({
    tenantId: 1,
    systemToken: 'sys-tok',
    fetchOrgsFn: async () => orgs,
    fetchOrgUsersFn: async ({ organizationId }) => membersByOrg[organizationId] || [],
    sleepFn: async () => {},
    queryFn: db.queryFn,
  });

  assert.equal(res2.membershipsRemoved, 1);
  assert.equal(realOrgs[0].name, 'PT Alfa Indonesia');
  assert.equal(realOrgs[0].code, 'pt-alfa-custom'); // ADR-001: code preserved!

  // Sari is no longer linked to org-1, demo membership stays intact
  const org1Id = realOrgs[0].id;
  const org1Members = db.state.client_user_orgs.filter((l) => l.client_org_id === org1Id);
  assert.equal(org1Members.length, 1);
  assert.ok(db.state.client_user_orgs.some((l) => l.client_user_id === 902 && l.client_org_id === 901));
});

test('B09: falls back gracefully when JSM returns 403 without failing sync', async () => {
  const db = createInMemorySyncDb();

  const res = await syncJsmOrganizationsAndUsers({
    tenantId: 1,
    systemToken: 'sys-tok',
    fetchOrgsFn: async () => {
      const err = new Error('Atlassian API request failed (403)');
      err.status = 403;
      throw err;
    },
    sleepFn: async () => {},
    queryFn: db.queryFn,
  });

  assert.equal(res.jsmFallbackManual, true);
  assert.equal(res.orgsFound, 0);
});

test('B09: falls back gracefully when JSM returns 401 or 404 (e.g. Confluence-only site) without failing sync', async () => {
  for (const statusCode of [401, 404]) {
    const db = createInMemorySyncDb();
    const res = await syncJsmOrganizationsAndUsers({
      tenantId: 1,
      systemToken: 'sys-tok',
      fetchOrgsFn: async () => {
        const err = new Error(`Atlassian API request failed (${statusCode})`);
        err.status = statusCode;
        throw err;
      },
      sleepFn: async () => {},
      queryFn: db.queryFn,
    });

    assert.equal(res.jsmFallbackManual, true);
    assert.equal(res.orgsFound, 0);
    assert.equal(res.usersSynced, 0);
  }
});
