import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import express from 'express';
import {
  clearDemoData,
  DEMO_SEED_ARTICLES,
  DEMO_SEED_ORGS,
  DEMO_SEED_USERS,
  loadDemoData,
} from '../src/services/demo.service.js';
import { createAdminRouter } from '../src/routes/admin.routes.js';
import { errorHandler } from '../src/middleware/errorHandler.js';

function createInMemoryDemoDb() {
  let seq = 100;
  const state = {
    tenants: [{ id: 1, demo_mode: false }],
    client_orgs: [],
    client_users: [],
    client_user_orgs: [],
    articles: [],
    article_audiences: [],
    requests: [],
  };

  async function queryFn(sql, params = []) {
    if (sql.includes('INSERT INTO client_orgs')) {
      const [tenantId, jsmOrgId, name, code] = params;
      const existing = state.client_orgs.find(
        (o) => o.tenant_id === tenantId && o.code === code
      );
      if (existing) {
        if (existing.is_demo) {
          existing.name = name;
          existing.jsm_org_id = jsmOrgId;
          return { rows: [{ id: existing.id, code: existing.code }] };
        }
        return { rows: [] };
      }
      const row = { id: ++seq, tenant_id: tenantId, jsm_org_id: jsmOrgId, name, code, is_demo: true };
      state.client_orgs.push(row);
      return { rows: [{ id: row.id, code: row.code }] };
    }

    if (sql.startsWith('SELECT id, code FROM client_orgs')) {
      const [tenantId, code] = params;
      const found = state.client_orgs.find((o) => o.tenant_id === tenantId && o.code === code);
      return { rows: found ? [{ id: found.id, code: found.code }] : [] };
    }

    if (sql.includes('INSERT INTO client_users')) {
      const [tenantId, email, name] = params;
      const existing = state.client_users.find(
        (u) => u.tenant_id === tenantId && u.email === email
      );
      if (existing) {
        if (existing.is_demo) {
          existing.name = name;
          return { rows: [{ id: existing.id }] };
        }
        return { rows: [] };
      }
      const row = { id: ++seq, tenant_id: tenantId, email, name, is_demo: true };
      state.client_users.push(row);
      return { rows: [{ id: row.id }] };
    }

    if (sql.includes('INSERT INTO client_user_orgs')) {
      const [clientUserId, clientOrgId] = params;
      const exists = state.client_user_orgs.some(
        (l) => l.client_user_id === clientUserId && l.client_org_id === clientOrgId
      );
      if (!exists) {
        state.client_user_orgs.push({ client_user_id: clientUserId, client_org_id: clientOrgId });
      }
      return { rows: [] };
    }

    if (sql.includes('INSERT INTO articles')) {
      const [tenantId, confluencePageId, title, bodyText, rawLabels] = params;
      const existing = state.articles.find(
        (a) => a.tenant_id === tenantId && a.confluence_page_id === confluencePageId
      );
      if (existing) {
        if (existing.is_demo) {
          existing.title = title;
          existing.body_text = bodyText;
          existing.raw_labels = rawLabels;
          return { rows: [{ id: existing.id }] };
        }
        return { rows: [] };
      }
      const row = {
        id: ++seq,
        tenant_id: tenantId,
        confluence_page_id: confluencePageId,
        title,
        body_text: bodyText,
        raw_labels: rawLabels,
        is_demo: true,
      };
      state.articles.push(row);
      return { rows: [{ id: row.id }] };
    }

    if (sql.startsWith('DELETE FROM article_audiences')) {
      const [articleId] = params;
      state.article_audiences = state.article_audiences.filter((a) => a.article_id !== articleId);
      return { rows: [] };
    }

    if (sql.includes('INSERT INTO article_audiences')) {
      const [articleId, arg2, arg3] = params;
      const isOrgInsert = sql.includes("'org'");
      state.article_audiences.push({
        id: ++seq,
        article_id: articleId,
        audience_type: isOrgInsert ? 'org' : arg2,
        client_org_id: isOrgInsert ? arg2 : arg3 ?? null,
      });
      return { rows: [] };
    }

    if (sql.startsWith("DELETE FROM requests WHERE tenant_id = $1 AND jsm_request_key LIKE 'DEMO-%'")) {
      const [tenantId] = params;
      const toDelete = state.requests.filter(
        (r) => r.tenant_id === tenantId && String(r.jsm_request_key || '').startsWith('DEMO-')
      );
      const deletedIds = new Set(toDelete.map((r) => r.id));
      state.requests = state.requests.filter((r) => !deletedIds.has(r.id));
      return { rows: toDelete.map((r) => ({ id: r.id })) };
    }

    if (sql.startsWith('DELETE FROM articles WHERE tenant_id = $1 AND is_demo = true')) {
      const [tenantId] = params;
      const toDelete = state.articles.filter((a) => a.tenant_id === tenantId && a.is_demo === true);
      const deletedIds = new Set(toDelete.map((a) => a.id));
      state.articles = state.articles.filter((a) => !deletedIds.has(a.id));
      state.article_audiences = state.article_audiences.filter((aa) => !deletedIds.has(aa.article_id));
      return { rows: toDelete.map((a) => ({ id: a.id })) };
    }

    if (sql.startsWith('DELETE FROM client_users WHERE tenant_id = $1 AND is_demo = true')) {
      const [tenantId] = params;
      const toDelete = state.client_users.filter((u) => u.tenant_id === tenantId && u.is_demo === true);
      const deletedIds = new Set(toDelete.map((u) => u.id));
      state.client_users = state.client_users.filter((u) => !deletedIds.has(u.id));
      state.client_user_orgs = state.client_user_orgs.filter((l) => !deletedIds.has(l.client_user_id));
      return { rows: toDelete.map((u) => ({ id: u.id })) };
    }

    if (sql.startsWith('DELETE FROM client_orgs WHERE tenant_id = $1 AND is_demo = true')) {
      const [tenantId] = params;
      const toDelete = state.client_orgs.filter((o) => o.tenant_id === tenantId && o.is_demo === true);
      const deletedIds = new Set(toDelete.map((o) => o.id));
      state.client_orgs = state.client_orgs.filter((o) => !deletedIds.has(o.id));
      return { rows: toDelete.map((o) => ({ id: o.id })) };
    }

    if (sql.startsWith('UPDATE tenants SET demo_mode =')) {
      const [tenantId] = params;
      const tenant = state.tenants.find((t) => t.id === tenantId);
      if (tenant) {
        tenant.demo_mode = sql.includes('demo_mode = true');
      }
      return { rows: [] };
    }

    return { rows: [] };
  }

  return { state, queryFn };
}

test('J03: loadDemoData seeds 3 orgs, 4 users, and 8 mixed-label articles marked is_demo = true', async () => {
  const db = createInMemoryDemoDb();

  const result = await loadDemoData({ tenantId: 1, queryFn: db.queryFn });

  assert.equal(result.action, 'loaded');
  assert.equal(result.orgsAffected, DEMO_SEED_ORGS.length);
  assert.equal(result.usersAffected, DEMO_SEED_USERS.length);
  assert.equal(result.articlesAffected, DEMO_SEED_ARTICLES.length);

  assert.equal(db.state.client_orgs.length, 3);
  assert.equal(db.state.client_users.length, 4);
  assert.equal(db.state.articles.length, 8);
  assert.ok(db.state.client_orgs.every((o) => o.is_demo === true));
  assert.ok(db.state.client_users.every((u) => u.is_demo === true));
  assert.ok(db.state.articles.every((a) => a.is_demo === true));
  assert.equal(db.state.tenants[0].demo_mode, true);

  // Verify shared Alfa + Beta article produces 2 org audience rows and unlabeled page produces 0
  const shared = db.state.articles.find((a) => a.confluence_page_id === 'demo-page-10006');
  const sharedAudiences = db.state.article_audiences.filter((aa) => aa.article_id === shared.id);
  assert.equal(sharedAudiences.length, 2);

  const unlabeled = db.state.articles.find((a) => a.confluence_page_id === 'demo-page-10008');
  const unlabeledAudiences = db.state.article_audiences.filter((aa) => aa.article_id === unlabeled.id);
  assert.equal(unlabeledAudiences.length, 0);
});

test('J03: loadDemoData is idempotent on repeated calls (no duplicate rows)', async () => {
  const db = createInMemoryDemoDb();

  await loadDemoData({ tenantId: 1, queryFn: db.queryFn });
  await loadDemoData({ tenantId: 1, queryFn: db.queryFn });

  assert.equal(db.state.client_orgs.length, 3);
  assert.equal(db.state.client_users.length, 4);
  assert.equal(db.state.articles.length, 8);
});

test('J03: clearDemoData removes only is_demo = true rows and leaves real customer data untouched', async () => {
  const db = createInMemoryDemoDb();

  // Seed real customer data (is_demo = false) alongside demo data
  db.state.requests.push(
    { id: 1, tenant_id: 1, jsm_request_key: 'SUP-55' },
    { id: 2, tenant_id: 1, jsm_request_key: 'DEMO-101' }
  );
  db.state.client_orgs.push({
    id: 1,
    tenant_id: 1,
    jsm_org_id: 'real-jsm-99',
    name: 'PT Nyata Abadi',
    code: 'nyata',
    is_demo: false,
  });
  db.state.client_users.push({
    id: 1,
    tenant_id: 1,
    email: 'admin@nyata.co.id',
    name: 'Real Client',
    is_demo: false,
  });
  db.state.articles.push({
    id: 1,
    tenant_id: 1,
    confluence_page_id: 'real-page-9001',
    title: 'Real Production Guide',
    body_text: 'Real customer article content.',
    raw_labels: ['aud-org-nyata'],
    is_demo: false,
  });

  await loadDemoData({ tenantId: 1, queryFn: db.queryFn });
  assert.equal(db.state.client_orgs.length, 4);
  assert.equal(db.state.client_users.length, 5);
  assert.equal(db.state.articles.length, 9);

  const cleared = await clearDemoData({ tenantId: 1, queryFn: db.queryFn });

  assert.equal(cleared.action, 'cleared');
  assert.equal(cleared.orgsAffected, 3);
  assert.equal(cleared.usersAffected, 4);
  assert.equal(cleared.articlesAffected, 8);
  assert.equal(cleared.requestsAffected, 1);
  assert.equal(db.state.tenants[0].demo_mode, false);

  // Real data must remain 100% intact
  assert.equal(db.state.requests.length, 1);
  assert.equal(db.state.requests[0].jsm_request_key, 'SUP-55');
  assert.equal(db.state.client_orgs.length, 1);
  assert.equal(db.state.client_orgs[0].code, 'nyata');
  assert.equal(db.state.client_users.length, 1);
  assert.equal(db.state.client_users[0].email, 'admin@nyata.co.id');
  assert.equal(db.state.articles.length, 1);
  assert.equal(db.state.articles[0].confluence_page_id, 'real-page-9001');
});

test('J02: /forge/admin/demo/load and /demo/clear toggle tenant demo mode cleanly over HTTP', async () => {
  const db = createInMemoryDemoDb();
  const router = createAdminRouter({
    verifyFitMiddleware: (req, _res, next) => {
      req.forgeContext = { cloudId: 'demo-cloud-1' };
      next();
    },
    ensureTenantMiddleware: (req, _res, next) => {
      req.tenant = db.state.tenants[0];
      req.tenantId = 1;
      next();
    },
    loadDemoDataFn: ({ tenantId }) => loadDemoData({ tenantId, queryFn: db.queryFn }),
    clearDemoDataFn: ({ tenantId }) => clearDemoData({ tenantId, queryFn: db.queryFn }),
  });

  const app = express();
  app.use(express.json());
  app.use('/forge/admin', router);
  app.use(errorHandler);

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    const loadRes = await fetch(`${baseUrl}/forge/admin/demo/load`, { method: 'POST' });
    const loadJson = await loadRes.json();
    assert.equal(loadRes.status, 200);
    assert.equal(loadJson.action, 'loaded');
    assert.equal(db.state.tenants[0].demo_mode, true);

    const overviewAfterLoad = await fetch(`${baseUrl}/forge/admin/overview`).then((r) => r.json());
    assert.equal(overviewAfterLoad.demoMode, true);

    const clearRes = await fetch(`${baseUrl}/forge/admin/demo/clear`, { method: 'POST' });
    const clearJson = await clearRes.json();
    assert.equal(clearRes.status, 200);
    assert.equal(clearJson.action, 'cleared');
    assert.equal(db.state.tenants[0].demo_mode, false);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
