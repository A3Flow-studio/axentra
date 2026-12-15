import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import express from 'express';
import { createAdminService, isValidSlugOrCode } from '../src/services/admin.service.js';
import { createAdminRouter } from '../src/routes/admin.routes.js';
import { errorHandler } from '../src/middleware/errorHandler.js';

function createInMemoryAdminDb() {
  const nowIso = '2026-12-14T12:00:00.000Z';
  const state = {
    tenants: [
      {
        id: 1,
        cloud_id: 'cloud-1',
        site_url: 'https://agungnugrohodev.atlassian.net/',
        slug: 'nusa',
        portal_title: 'Nusa Support Portal',
        default_language: 'en',
        assistant_enabled: true,
        daily_ai_limit: 200,
        kb_space_id: 'space-kb-01',
        jsm_project_key: 'SUP',
        jsm_service_desk_id: '1',
        jsm_request_type_id: '10',
        demo_mode: true,
        setup_completed: true,
        last_sync_at: '2026-12-14T10:00:00.000Z',
      },
      {
        id: 2,
        cloud_id: 'cloud-2',
        site_url: 'https://other.atlassian.net',
        slug: 'taken-slug',
        portal_title: 'Other Portal',
        default_language: 'en',
        assistant_enabled: true,
        daily_ai_limit: 200,
        kb_space_id: null,
        jsm_project_key: null,
        jsm_service_desk_id: null,
        jsm_request_type_id: null,
        demo_mode: false,
        setup_completed: false,
        last_sync_at: null,
      },
    ],
    client_orgs: [
      { id: 10, tenant_id: 1, jsm_org_id: 'jsm-1', name: 'PT Alfa', code: 'alfa' },
      { id: 20, tenant_id: 1, jsm_org_id: 'jsm-2', name: 'PT Beta', code: 'beta' },
    ],
    client_users: [
      { id: 1, tenant_id: 1, name: 'Bima Pratama', email: 'bima@alfa.example' },
      { id: 2, tenant_id: 1, name: 'Rina Kusuma', email: 'rina@partner.example' },
    ],
    client_user_orgs: [
      { client_user_id: 1, client_org_id: 10 },
      { client_user_id: 2, client_org_id: 10 },
      { client_user_id: 2, client_org_id: 20 },
    ],
    articles: [
      {
        id: 101,
        tenant_id: 1,
        confluence_page_id: '10001',
        title: 'Cara reset password',
        body_text: 'Langkah reset password portal.',
        raw_labels: ['aud-all'],
        synced_at: '2026-12-14T09:00:00.000Z',
        source_updated_at: '2026-12-14T09:00:00.000Z',
      },
      {
        id: 102,
        tenant_id: 1,
        confluence_page_id: '10002',
        title: 'Konfigurasi VPN kantor Alfa',
        body_text: 'Panduan instalasi VPN WireGuard khusus PT Alfa.',
        raw_labels: ['aud-org-alfa'],
        synced_at: '2026-12-14T09:05:00.000Z',
        source_updated_at: '2026-12-14T09:05:00.000Z',
      },
      {
        id: 103,
        tenant_id: 1,
        confluence_page_id: '10003',
        title: 'Catatan eskalasi internal',
        body_text: 'Rahasia tim internal.',
        raw_labels: ['aud-internal', 'aud-all'],
        synced_at: '2026-12-14T09:10:00.000Z',
        source_updated_at: '2026-12-14T09:10:00.000Z',
      },
      {
        id: 104,
        tenant_id: 1,
        confluence_page_id: '10004',
        title: 'Panduan klien lama',
        body_text: 'Artikel dengan label org orphan.',
        raw_labels: ['aud-org-legacy'],
        synced_at: '2026-12-14T09:15:00.000Z',
        source_updated_at: '2026-12-14T09:15:00.000Z',
      },
      {
        id: 105,
        tenant_id: 1,
        confluence_page_id: '10005',
        title: 'Draf tanpa label',
        body_text: 'Belum ada label audiens.',
        raw_labels: [],
        synced_at: '2026-12-14T09:20:00.000Z',
        source_updated_at: '2026-12-14T09:20:00.000Z',
      },
    ],
    article_audiences: [
      { id: 1, article_id: 101, audience_type: 'all', client_org_id: null },
      { id: 2, article_id: 102, audience_type: 'org', client_org_id: 10 },
      { id: 3, article_id: 103, audience_type: 'internal', client_org_id: null },
    ],
    unansweredRows: [
      {
        question_text: 'How to configure SSO SAML?',
        asked_at: '2026-12-14T08:00:00.000Z',
        org_names: ['PT Alfa'],
      },
      {
        question_text: 'how to configure sso saml',
        asked_at: '2026-12-14T11:00:00.000Z',
        org_names: ['PT Beta'],
      },
      {
        question_text: 'Where is the SLA report?',
        asked_at: '2026-12-13T15:00:00.000Z',
        org_names: ['PT Alfa'],
      },
    ],
  };

  let audSeq = 100;

  async function queryFn(sql, params = []) {
    const normalized = sql.replace(/\s+/g, ' ').trim();

    if (normalized.startsWith('SELECT id, slug, portal_title, default_language')) {
      const [tenantId] = params;
      const t = state.tenants.find((row) => row.id === tenantId);
      return { rows: t ? [{ ...t }] : [] };
    }

    if (normalized.startsWith('UPDATE tenants SET')) {
      const [tenantId] = params;
      const t = state.tenants.find((row) => row.id === tenantId);
      if (!t) return { rows: [] };

      const setSegment = normalized.slice('UPDATE tenants SET '.length, normalized.indexOf(' WHERE id = $1'));
      const assignments = setSegment.split(',').map((part) => part.trim());
      for (const assignment of assignments) {
        const [col, placeholder] = assignment.split('=').map((s) => s.trim());
        const idx = Number(placeholder.slice(1)) - 1;
        const val = params[idx];
        if (col === 'slug') {
          const conflict = state.tenants.find((other) => other.id !== tenantId && other.slug === val);
          if (conflict) {
            const err = new Error('duplicate key value violates unique constraint');
            err.code = '23505';
            err.constraint = 'tenants_slug_key';
            throw err;
          }
        }
        t[col] = val;
      }
      return { rows: [{ ...t }] };
    }

    if (normalized.includes('FROM client_orgs co LEFT JOIN client_user_orgs')) {
      const [tenantId] = params;
      const orgs = state.client_orgs
        .filter((o) => o.tenant_id === tenantId)
        .sort((a, b) => a.name.localeCompare(b.name) || a.id - b.id);
      const rows = orgs.map((org) => {
        const memberCount = new Set(
          state.client_user_orgs
            .filter((l) => l.client_org_id === org.id)
            .map((l) => l.client_user_id)
        ).size;
        const visibleArticleCount = state.articles.filter((art) => {
          if (art.tenant_id !== tenantId) return false;
          const auds = state.article_audiences.filter((aa) => aa.article_id === art.id);
          if (auds.some((aa) => aa.audience_type === 'internal')) return false;
          return auds.some((aa) => aa.audience_type === 'all' || aa.client_org_id === org.id);
        }).length;
        return {
          ...org,
          member_count: memberCount,
          visible_article_count: visibleArticleCount,
        };
      });
      return { rows };
    }

    if (normalized === 'SELECT raw_labels FROM articles WHERE tenant_id = $1') {
      const [tenantId] = params;
      return {
        rows: state.articles
          .filter((a) => a.tenant_id === tenantId)
          .map((a) => ({ raw_labels: a.raw_labels })),
      };
    }

    if (normalized.includes('FROM client_users cu')) {
      const [tenantId] = params;
      const rows = state.client_users
        .filter((u) => u.tenant_id === tenantId)
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((u) => {
          const orgCodes = state.client_user_orgs
            .filter((l) => l.client_user_id === u.id)
            .map((l) => state.client_orgs.find((o) => o.id === l.client_org_id)?.code)
            .filter(Boolean)
            .sort((a, b) => a.localeCompare(b));
          return {
            id: u.id,
            name: u.name,
            email: u.email,
            org_codes: [...new Set(orgCodes)],
          };
        });
      return { rows };
    }

    if (normalized.startsWith('SELECT id, code, name FROM client_orgs WHERE id = $1 AND tenant_id = $2')) {
      const [orgId, tenantId] = params;
      const found = state.client_orgs.find((o) => o.id === orgId && o.tenant_id === tenantId);
      return { rows: found ? [{ ...found }] : [] };
    }

    if (normalized.startsWith('UPDATE client_orgs SET code = $3 WHERE id = $1 AND tenant_id = $2')) {
      const [orgId, tenantId, newCode] = params;
      const duplicate = state.client_orgs.find(
        (o) => o.tenant_id === tenantId && o.id !== orgId && o.code === newCode
      );
      if (duplicate) {
        const err = new Error('duplicate org code');
        err.code = '23505';
        throw err;
      }
      const target = state.client_orgs.find((o) => o.id === orgId && o.tenant_id === tenantId);
      if (!target) return { rows: [] };
      target.code = newCode;
      return { rows: [{ id: target.id, code: target.code }] };
    }

    if (normalized.startsWith('DELETE FROM article_audiences WHERE client_org_id = $1')) {
      const [orgId] = params;
      state.article_audiences = state.article_audiences.filter(
        (aa) => !(aa.client_org_id === orgId && aa.audience_type === 'org')
      );
      return { rows: [] };
    }

    if (normalized === 'SELECT id, raw_labels FROM articles WHERE tenant_id = $1') {
      const [tenantId] = params;
      return {
        rows: state.articles
          .filter((a) => a.tenant_id === tenantId)
          .map((a) => ({ id: a.id, raw_labels: a.raw_labels })),
      };
    }

    if (normalized.startsWith('INSERT INTO article_audiences')) {
      const [articleId, orgId] = params;
      state.article_audiences.push({
        id: ++audSeq,
        article_id: articleId,
        audience_type: 'org',
        client_org_id: orgId,
      });
      return { rows: [] };
    }

    if (normalized === 'SELECT code FROM client_orgs WHERE tenant_id = $1') {
      const [tenantId] = params;
      return {
        rows: state.client_orgs.filter((o) => o.tenant_id === tenantId).map((o) => ({ code: o.code })),
      };
    }

    if (normalized.startsWith('SELECT id, confluence_page_id, title, raw_labels, synced_at FROM articles')) {
      const [tenantId] = params;
      return {
        rows: state.articles
          .filter((a) => a.tenant_id === tenantId)
          .sort((a, b) => b.synced_at.localeCompare(a.synced_at) || b.id - a.id),
      };
    }

    if (normalized.startsWith('SELECT id, code FROM client_orgs WHERE tenant_id = $1 AND LOWER(code) = ANY($2::text[])')) {
      const [tenantId, codes] = params;
      const set = new Set(codes.map((c) => c.toLowerCase()));
      return {
        rows: state.client_orgs
          .filter((o) => o.tenant_id === tenantId && set.has(o.code.toLowerCase()))
          .map((o) => ({ id: o.id, code: o.code })),
      };
    }

    if (normalized.includes('websearch_to_tsquery')) {
      const [tenantId, searchQuery, orgIds] = params;
      const q = String(searchQuery || '').toLowerCase();
      const orgSet = new Set(orgIds);
      const rows = state.articles.filter((art) => {
        if (art.tenant_id !== tenantId) return false;
        const auds = state.article_audiences.filter((aa) => aa.article_id === art.id);
        if (auds.some((aa) => aa.audience_type === 'internal')) return false;
        const allowed = auds.some((aa) => aa.audience_type === 'all' || orgSet.has(aa.client_org_id));
        if (!allowed) return false;
        return art.title.toLowerCase().includes(q) || art.body_text.toLowerCase().includes(q);
      });
      return { rows };
    }

    if (normalized.startsWith('SELECT a.id, a.title, a.body_text, a.raw_labels, a.source_updated_at, a.synced_at FROM articles a')) {
      const [tenantId, orgIds] = params;
      const orgSet = new Set(orgIds);
      const rows = state.articles.filter((art) => {
        if (art.tenant_id !== tenantId) return false;
        const auds = state.article_audiences.filter((aa) => aa.article_id === art.id);
        if (auds.some((aa) => aa.audience_type === 'internal')) return false;
        return auds.some((aa) => aa.audience_type === 'all' || orgSet.has(aa.client_org_id));
      });
      return { rows };
    }

    if (normalized.includes('JOIN LATERAL')) {
      return { rows: state.unansweredRows };
    }

    if (normalized.includes('AS total_questions')) {
      return { rows: [{ total_questions: 10, answered_questions: 8 }] };
    }

    if (normalized.includes('AS total_requests')) {
      return { rows: [{ total_requests: 3 }] };
    }

    if (normalized.includes('AS unlabeled_count')) {
      return { rows: [{ unlabeled_count: 2 }] };
    }

    if (normalized.includes('FROM access_log al')) {
      return {
        rows: [
          {
            id: 102,
            title: 'Konfigurasi VPN kantor Alfa',
            views: 14,
            helpful_rate: 92,
            org_name: 'PT Alfa',
            org_code: 'alfa',
          },
        ],
      };
    }

    if (normalized.includes('AS answered_by_ai')) {
      return {
        rows: [
          { day_key: '2026-12-14', questions: 6, answered_by_ai: 5 },
          { day_key: '2026-12-13', questions: 4, answered_by_ai: 3 },
        ],
      };
    }

    if (normalized.includes('AS jsm_requests')) {
      return {
        rows: [{ day_key: '2026-12-14', jsm_requests: 2 }],
      };
    }

    throw new Error(`Unexpected SQL in admin test DB: ${normalized}`);
  }

  return { state, queryFn, nowIso };
}

async function startAdminTestServer(db, overviewOverrides = {}) {
  const adminService = createAdminService({
    queryFn: db.queryFn,
    fetchConfluenceSpacesFn:
      overviewOverrides.fetchConfluenceSpacesFn ||
      (async () => [{ id: 'space-kb-01', key: 'KB', name: 'Panduan Klien' }]),
    fetchJsmServiceDesksFn:
      overviewOverrides.fetchJsmServiceDesksFn ||
      (async () => [{ id: '1', projectId: 'jsm-101', projectKey: 'SUP', projectName: 'Support' }]),
    saveSystemTokenFn: overviewOverrides.saveSystemTokenFn || (async () => ({})),
    nowFn: () => new Date(db.nowIso),
  });

  const router = createAdminRouter({
    verifyFitMiddleware: (req, _res, next) => {
      req.forgeContext = { cloudId: 'cloud-1', apiBaseUrl: 'https://api.atlassian.com/ex/confluence/cloud-1' };
      next();
    },
    ensureTenantMiddleware: (req, _res, next) => {
      req.tenant = db.state.tenants[0];
      req.tenantId = 1;
      next();
    },
    getAdminOverviewFn: adminService.getAdminOverview,
    getAdminSettingsFn: adminService.getAdminSettings,
    updateAdminSettingsFn: adminService.updateAdminSettings,
    getAdminOrgsFn: adminService.getAdminOrgs,
    updateAdminOrgCodeFn: adminService.updateAdminOrgCode,
    getAdminArticlesFn: adminService.getAdminArticles,
    previewAdminSearchFn: adminService.previewAdminSearch,
    getUnansweredQuestionsFn: adminService.getUnansweredQuestions,
    getDashboardStatsFn: adminService.getDashboardStats,
    getSyncHistoryFn:
      overviewOverrides.getSyncHistoryFn ||
      (async () => ({
        lastSyncAt: '2026-12-14T10:00:00.000Z',
        runs: [
          {
            id: 7,
            startedAt: '2026-12-14T09:59:00.000Z',
            finishedAt: '2026-12-14T10:00:00.000Z',
            status: 'success',
            articlesSeen: 5,
            articlesVisible: 2,
            orgsSeen: 2,
          },
        ],
      })),
  });

  const app = express();
  app.use(express.json());
  app.use('/forge/admin', router);
  app.use(errorHandler);

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();

  return {
    baseUrl: `http://127.0.0.1:${port}`,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

test('isValidSlugOrCode validates slugs in linear time without regex backtracking', () => {
  assert.equal(isValidSlugOrCode('nusa'), true);
  assert.equal(isValidSlugOrCode('pt-alfa-2'), true);
  assert.equal(isValidSlugOrCode('-leading'), false);
  assert.equal(isValidSlugOrCode('trailing-'), false);
  assert.equal(isValidSlugOrCode('double--hyphen'), false);
  assert.equal(isValidSlugOrCode('UPPER'), false);
  assert.equal(isValidSlugOrCode('has space'), false);
});

test('GET and PUT /forge/admin/settings persist tenant settings and reject slug conflict', async () => {
  const db = createInMemoryAdminDb();
  const server = await startAdminTestServer(db);
  try {
    const getRes = await fetch(`${server.baseUrl}/forge/admin/settings`);
    assert.equal(getRes.status, 200);
    const initial = await getRes.json();
    assert.equal(initial.assistantEnabled, true);
    assert.equal(initial.slug, 'nusa');
    assert.equal(initial.dailyAiLimit, 200);

    const putRes = await fetch(`${server.baseUrl}/forge/admin/settings`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        assistantEnabled: false,
        defaultLanguage: 'id',
        dailyAiLimit: 350,
        portalTitle: 'Nusa Help Center',
        slug: 'nusa-help',
      }),
    });
    assert.equal(putRes.status, 200);
    const updated = await putRes.json();
    assert.equal(updated.assistantEnabled, false);
    assert.equal(updated.defaultLanguage, 'id');
    assert.equal(updated.dailyAiLimit, 350);
    assert.equal(updated.portalTitle, 'Nusa Help Center');
    assert.equal(updated.slug, 'nusa-help');

    // Duplicate slug -> 409 Conflict
    const conflictRes = await fetch(`${server.baseUrl}/forge/admin/settings`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ slug: 'taken-slug' }),
    });
    assert.equal(conflictRes.status, 409);

    // Invalid dailyAiLimit -> 400 Validation failed
    const badLimitRes = await fetch(`${server.baseUrl}/forge/admin/settings`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dailyAiLimit: 2 }),
    });
    assert.equal(badLimitRes.status, 400);
  } finally {
    await server.close();
  }
});

test('GET and PUT /forge/admin/orgs list orgs with orphan labels and reconcile code updates', async () => {
  const db = createInMemoryAdminDb();
  const server = await startAdminTestServer(db);
  try {
    const res = await fetch(`${server.baseUrl}/forge/admin/orgs`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.orgs.length, 2);
    assert.equal(body.orgs[0].code, 'alfa');
    assert.equal(body.orgs[0].memberCount, 2);
    assert.equal(body.orgs[0].visibleArticleCount, 2); // aud-all + aud-org-alfa
    assert.deepEqual(body.orphanOrgLabels, ['aud-org-legacy']);
    assert.equal(body.previewUsers.length, 2);
    assert.deepEqual(body.previewUsers[1].orgCodes, ['alfa', 'beta']);

    // Rename PT Beta -> legacy so orphan label gets matched!
    const updateRes = await fetch(`${server.baseUrl}/forge/admin/orgs`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orgId: 20, code: 'legacy' }),
    });
    assert.equal(updateRes.status, 200);
    const afterUpdate = await updateRes.json();
    assert.deepEqual(afterUpdate.orphanOrgLabels, []);
    const betaOrg = afterUpdate.orgs.find((o) => o.id === 20);
    assert.equal(betaOrg.code, 'legacy');
    assert.equal(betaOrg.visibleArticleCount, 2); // aud-all + aud-org-legacy

    // Duplicate org code -> 409
    const dupRes = await fetch(`${server.baseUrl}/forge/admin/orgs`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orgId: 20, code: 'alfa' }),
    });
    assert.equal(dupRes.status, 409);

    // Unknown org -> 404
    const missingRes = await fetch(`${server.baseUrl}/forge/admin/orgs`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orgId: 999, code: 'gamma' }),
    });
    assert.equal(missingRes.status, 404);
  } finally {
    await server.close();
  }
});

test('GET /forge/admin/articles classifies visibility and builds Confluence URLs', async () => {
  const db = createInMemoryAdminDb();
  const server = await startAdminTestServer(db);
  try {
    const res = await fetch(`${server.baseUrl}/forge/admin/articles`);
    assert.equal(res.status, 200);
    const articles = await res.json();
    assert.equal(articles.length, 5);

    const byId = new Map(articles.map((a) => [a.id, a]));
    assert.equal(byId.get(101).visibility, 'visible');
    assert.equal(byId.get(102).visibility, 'visible');
    assert.equal(byId.get(103).visibility, 'hidden_internal');
    assert.equal(byId.get(104).visibility, 'hidden_unmatched');
    assert.equal(byId.get(105).visibility, 'hidden_unlabeled');
    assert.equal(
      byId.get(101).confluenceUrl,
      'https://agungnugrohodev.atlassian.net/wiki/pages/10001'
    );
  } finally {
    await server.close();
  }
});

test('GET /forge/admin/preview/search strictly enforces audience isolation', async () => {
  const db = createInMemoryAdminDb();
  const server = await startAdminTestServer(db);
  try {
    // Preview as PT Beta: sees aud-all (101) only, NOT PT Alfa (102), NOT internal (103), NOT unlabeled (105)
    const betaRes = await fetch(`${server.baseUrl}/forge/admin/preview/search?orgs=beta`);
    assert.equal(betaRes.status, 200);
    const betaData = await betaRes.json();
    assert.deepEqual(betaData.orgCodes, ['beta']);
    assert.deepEqual(
      betaData.articles.map((a) => a.id),
      [101]
    );

    // Preview as PT Alfa with query "vpn": sees 102 with audienceBadge = 'org'
    const alfaRes = await fetch(`${server.baseUrl}/forge/admin/preview/search?orgs=alfa&q=vpn`);
    assert.equal(alfaRes.status, 200);
    const alfaData = await alfaRes.json();
    assert.equal(alfaData.query, 'vpn');
    assert.equal(alfaData.articles.length, 1);
    assert.equal(alfaData.articles[0].id, 102);
    assert.equal(alfaData.articles[0].audienceBadge, 'org');
    assert.deepEqual(alfaData.articles[0].matchedOrgCodes, ['alfa']);
  } finally {
    await server.close();
  }
});

test('GET /forge/admin/questions groups unanswered questions and returns Confluence create links', async () => {
  const db = createInMemoryAdminDb();
  const server = await startAdminTestServer(db);
  try {
    const res = await fetch(`${server.baseUrl}/forge/admin/questions`);
    assert.equal(res.status, 200);
    const groups = await res.json();
    assert.equal(groups.length, 2);

    assert.equal(groups[0].count, 2);
    assert.deepEqual(groups[0].orgs, ['PT Alfa', 'PT Beta']);
    assert.equal(groups[0].lastAskedAt, '2026-12-14T11:00:00.000Z');
    assert.ok(groups[0].createArticleUrl.startsWith('https://agungnugrohodev.atlassian.net/wiki/create-content/page?title='));
    assert.equal(groups[1].count, 1);
  } finally {
    await server.close();
  }
});

test('GET /forge/admin/stats aggregates 7-day KPIs, top articles, and 7-day dailyActivity', async () => {
  const db = createInMemoryAdminDb();
  const server = await startAdminTestServer(db);
  try {
    const res = await fetch(`${server.baseUrl}/forge/admin/stats`);
    assert.equal(res.status, 200);
    const stats = await res.json();

    assert.equal(stats.questionsLast7Days, 10);
    assert.equal(stats.answeredRatePct, 80);
    assert.equal(stats.requestsCreated7Days, 3);
    assert.equal(stats.unlabeledArticlesCount, 2);
    assert.equal(stats.topArticlesByOrg.length, 1);
    assert.equal(stats.topArticlesByOrg[0].views, 14);
    assert.equal(stats.topArticlesByOrg[0].helpfulRate, 92);
    assert.equal(stats.dailyActivity.length, 7);
    const todayBucket = stats.dailyActivity.find((d) => d.date === '2026-12-14');
    assert.equal(todayBucket.questions, 6);
    assert.equal(todayBucket.answeredByAi, 5);
    assert.equal(todayBucket.jsmRequests, 2);
  } finally {
    await server.close();
  }
});

test('GET /forge/admin/overview returns config, Atlassian spaces/JSM desks, lastSyncSummary, and handles JSM failure gracefully', async () => {
  const db = createInMemoryAdminDb();
  const server = await startAdminTestServer(db, {
    fetchJsmServiceDesksFn: async () => {
      throw new Error('JSM unavailable on Confluence-only site');
    },
  });
  try {
    const res = await fetch(`${server.baseUrl}/forge/admin/overview`, {
      headers: { 'x-forge-oauth-system': 'test-system-token' },
    });
    assert.equal(res.status, 200);
    const data = await res.json();

    assert.equal(data.status, 'ok');
    assert.equal(data.cloudId, 'cloud-1');
    assert.equal(data.tenantId, 1);
    assert.equal(data.slug, 'nusa');
    assert.equal(data.setupCompleted, true);
    assert.equal(data.demoMode, true);
    assert.equal(data.config.kbSpaceId, 'space-kb-01');
    assert.equal(data.config.jsmProjectKey, 'SUP');
    assert.equal(data.config.portalTitle, 'Nusa Support Portal');
    assert.equal(data.config.slug, 'nusa');
    assert.equal(data.spaces.length, 1);
    assert.equal(data.spaces[0].key, 'KB');
    assert.deepEqual(data.jsmProjects, []);
    assert.equal(data.lastSyncSummary.runId, 7);
    assert.equal(data.lastSyncSummary.articlesFound, 5);
    assert.equal(data.lastSyncSummary.articlesVisible, 2);
    assert.equal(data.lastSyncSummary.unlabeledCount, 3);
    assert.equal(data.lastSyncSummary.orgsFound, 2);
  } finally {
    await server.close();
  }
});
