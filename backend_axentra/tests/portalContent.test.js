import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import express from 'express';
import { createAudienceFilter } from '../src/services/audienceFilter.service.js';
import { createPortalService, formatPortalArticle } from '../src/services/portal.service.js';
import { createPortalRouter } from '../src/routes/portal.routes.js';
import { errorHandler } from '../src/middleware/errorHandler.js';

function createInMemoryPortalDb() {
  let logSeq = 0;
  let fbSeq = 0;

  const state = {
    tenants: [
      {
        id: 1,
        slug: 'nusa',
        portalTitle: 'Nusa Support',
        defaultLanguage: 'id',
        assistantEnabled: true,
        demoMode: true,
      },
    ],
    orgs: [
      { id: 10, tenant_id: 1, name: 'PT Alfa', code: 'alfa' },
      { id: 20, tenant_id: 1, name: 'PT Beta', code: 'beta' },
    ],
    users: [
      {
        id: 101,
        tenant_id: 1,
        email: 'bima@alfa.example',
        name: 'Bima Pratama',
        preferredLanguage: 'id',
        orgIds: [10],
      },
      {
        id: 102,
        tenant_id: 1,
        email: 'cici@beta.example',
        name: 'Cici Wulandari',
        preferredLanguage: 'en',
        orgIds: [20],
      },
    ],
    articles: [
      {
        id: 1,
        tenant_id: 1,
        title: 'Cara reset password',
        body_text: 'Buka portal dan klik Send magic link.',
        raw_labels: ['aud-all'],
        source_updated_at: '2026-12-08T10:00:00Z',
        synced_at: '2026-12-09T00:00:00Z',
        audiences: [{ audience_type: 'all', client_org_id: null }],
      },
      {
        id: 2,
        tenant_id: 1,
        title: 'Konfigurasi VPN kantor Alfa',
        body_text: 'Unduh profil vpn-alfa.conf dan aktifkan MFA.',
        raw_labels: ['aud-org-alfa'],
        source_updated_at: '2026-12-08T11:00:00Z',
        synced_at: '2026-12-09T00:00:00Z',
        audiences: [{ audience_type: 'org', client_org_id: 10 }],
      },
      {
        id: 3,
        tenant_id: 1,
        title: 'Jadwal maintenance Beta',
        body_text: 'Maintenance ERP PT Beta setiap hari Minggu.',
        raw_labels: ['aud-org-beta'],
        source_updated_at: '2026-12-08T12:00:00Z',
        synced_at: '2026-12-09T00:00:00Z',
        audiences: [{ audience_type: 'org', client_org_id: 20 }],
      },
      {
        id: 4,
        tenant_id: 1,
        title: 'Catatan internal engineering',
        body_text: 'Runbook rahasia.',
        raw_labels: ['aud-internal'],
        source_updated_at: '2026-12-08T13:00:00Z',
        synced_at: '2026-12-09T00:00:00Z',
        audiences: [{ audience_type: 'internal', client_org_id: null }],
      },
    ],
    requests: [
      {
        id: 50,
        tenant_id: 1,
        client_user_id: 101,
        summary: 'Kendala akses VPN Alfa',
        details: 'Butuh profil terbaru.',
        jsm_request_key: 'SUP-50',
        status: 'Open',
        created_at: '2026-12-09T08:00:00Z',
      },
    ],
    article_feedback: [],
    access_log: [],
  };

  function isVisible(article, orgIds, scope = 'all') {
    if (article.audiences.some((a) => a.audience_type === 'internal')) return false;
    if (scope === 'public') return article.audiences.some((a) => a.audience_type === 'all');
    if (scope === 'org') {
      return article.audiences.some(
        (a) => a.audience_type === 'org' && orgIds.includes(a.client_org_id)
      );
    }
    return article.audiences.some(
      (a) =>
        a.audience_type === 'all' ||
        (a.audience_type === 'org' && orgIds.includes(a.client_org_id))
    );
  }

  async function queryFn(sql, params = []) {
    if (sql.includes('UPDATE client_users')) {
      const [preferredLanguage, userId, tenantId] = params;
      const user = state.users.find((u) => u.id === userId && u.tenant_id === tenantId);
      if (!user) return { rows: [] };
      user.preferredLanguage = preferredLanguage;
      return { rows: [{ id: user.id, preferred_language: user.preferredLanguage }] };
    }

    if (sql.includes('SELECT code, name FROM client_orgs')) {
      return {
        rows: state.orgs
          .filter((o) => o.tenant_id === params[0])
          .map((o) => ({ code: o.code, name: o.name })),
      };
    }

    if (sql.includes('SELECT co.id, co.name, co.code')) {
      const [userId, tenantId] = params;
      const user = state.users.find((u) => u.id === userId && u.tenant_id === tenantId);
      const userOrgs = user ? state.orgs.filter((o) => user.orgIds.includes(o.id)) : [];
      return { rows: userOrgs.map((o) => ({ id: o.id, name: o.name, code: o.code })) };
    }

    if (sql.includes('FROM requests')) {
      const [tenantId, userId] = params;
      return {
        rows: state.requests.filter(
          (r) => r.tenant_id === tenantId && r.client_user_id === userId
        ),
      };
    }

    if (sql.includes('FROM article_feedback')) {
      const [articleId, userId] = params;
      const found = state.article_feedback.find(
        (f) => f.article_id === articleId && f.client_user_id === userId
      );
      return { rows: found ? [{ ...found }] : [] };
    }

    if (sql.includes('INSERT INTO access_log')) {
      const [tenantId, userId, articleId] = params;
      state.access_log.push({
        id: ++logSeq,
        tenant_id: tenantId,
        client_user_id: userId,
        action: 'view_article',
        article_id: articleId,
      });
      return { rows: [] };
    }

    if (sql.includes('INSERT INTO article_feedback')) {
      const [articleId, userId, helpful] = params;
      const existing = state.article_feedback.find(
        (f) => f.article_id === articleId && f.client_user_id === userId
      );
      if (existing) {
        existing.helpful = helpful;
        existing.created_at = '2026-12-10T10:05:00Z';
        return { rows: [{ ...existing }] };
      }
      const created = {
        id: ++fbSeq,
        article_id: articleId,
        client_user_id: userId,
        helpful,
        created_at: '2026-12-10T10:00:00Z',
      };
      state.article_feedback.push(created);
      return { rows: [{ ...created }] };
    }

    if (sql.includes('websearch_to_tsquery')) {
      const [tenantId, searchQuery, orgIds, limit] = params;
      const term = String(searchQuery).toLowerCase();
      const rows = state.articles
        .filter(
          (a) =>
            a.tenant_id === tenantId &&
            isVisible(a, orgIds, 'all') &&
            `${a.title} ${a.body_text}`.toLowerCase().includes(term)
        )
        .slice(0, limit)
        .map((a) => ({ ...a, rank: 1 }));
      return { rows };
    }

    if (sql.includes('AND a.id = $2')) {
      const [tenantId, articleId, orgIds] = params;
      const found = state.articles.find(
        (a) => a.tenant_id === tenantId && a.id === articleId && isVisible(a, orgIds, 'all')
      );
      return { rows: found ? [{ ...found }] : [] };
    }

    if (sql.includes("aa.audience_type = 'all'") && !sql.includes('client_org_id')) {
      const [tenantId, limit, offset] = params;
      return {
        rows: state.articles
          .filter((a) => a.tenant_id === tenantId && isVisible(a, [], 'public'))
          .slice(offset, offset + limit),
      };
    }

    if (sql.includes('FROM articles a')) {
      const scope = sql.includes("aa.audience_type = 'org'") ? 'org' : 'all';
      const [tenantId, orgIds, limit, offset] = params;
      return {
        rows: state.articles
          .filter((a) => a.tenant_id === tenantId && isVisible(a, orgIds, scope))
          .slice(offset, offset + limit),
      };
    }

    throw new Error(`Unexpected SQL in portal test store: ${sql}`);
  }

  return { state, queryFn };
}

async function startServer(app) {
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  return {
    baseUrl: `http://127.0.0.1:${port}`,
    close: () =>
      new Promise((resolve, reject) => server.close((err) => (err ? reject(err) : resolve()))),
  };
}

test('I04: /me, /home, /search, /articles/:id, and /articles/:id/feedback respect audienceFilter, log views, and return uniform 404', async () => {
  const db = createInMemoryPortalDb();
  const audienceFilter = createAudienceFilter({ queryFn: db.queryFn });
  const portalService = createPortalService({ queryFn: db.queryFn, audienceFilter });

  const mockSessionMiddleware = (req, res, next) => {
    const userId = Number(req.headers['x-test-user-id']);
    const user = db.state.users.find((u) => u.id === userId);
    if (!user) return res.status(401).json({ error: 'Authentication required' });
    req.tenant = db.state.tenants[0];
    req.clientUser = user;
    return next();
  };

  const app = express();
  app.use(express.json());
  app.use(
    '/portal/:slug',
    createPortalRouter({
      requireSessionMiddleware: mockSessionMiddleware,
      portalService,
    })
  );
  app.use(errorHandler);

  const { baseUrl, close } = await startServer(app);
  try {
    // 1. /me returns user profile + orgs + tenant language
    const meRes = await fetch(`${baseUrl}/portal/nusa/me`, {
      headers: { 'x-test-user-id': '101' },
    });
    assert.equal(meRes.status, 200);
    const meBody = await meRes.json();
    assert.equal(meBody.user.email, 'bima@alfa.example');
    assert.equal(meBody.user.initials, 'BP');
    assert.deepEqual(meBody.user.orgs, [{ id: 10, name: 'PT Alfa', code: 'alfa' }]);
    assert.equal(meBody.tenant.slug, 'nusa');

    // 1b. PATCH /me updates preferredLanguage and validates values
    const badPatch = await fetch(`${baseUrl}/portal/nusa/me`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'x-test-user-id': '101' },
      body: JSON.stringify({ preferredLanguage: 'fr' }),
    });
    assert.equal(badPatch.status, 400);

    const okPatch = await fetch(`${baseUrl}/portal/nusa/me`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'x-test-user-id': '101' },
      body: JSON.stringify({ preferredLanguage: 'en' }),
    });
    assert.equal(okPatch.status, 200);
    assert.deepEqual(await okPatch.json(), { ok: true, preferredLanguage: 'en' });

    const meAfterPatch = await fetch(`${baseUrl}/portal/nusa/me`, {
      headers: { 'x-test-user-id': '101' },
    });
    assert.equal((await meAfterPatch.json()).user.preferredLanguage, 'en');

    // 2. /home separates orgArticles vs generalArticles + includes user's requests
    const homeRes = await fetch(`${baseUrl}/portal/nusa/home`, {
      headers: { 'x-test-user-id': '101' },
    });
    assert.equal(homeRes.status, 200);
    const homeBody = await homeRes.json();
    assert.deepEqual(
      homeBody.orgArticles.map((a) => a.id),
      [2]
    );
    assert.equal(homeBody.orgArticles[0].audienceBadge, 'org');
    assert.equal(homeBody.orgArticles[0].orgName, 'PT Alfa');
    assert.deepEqual(
      homeBody.generalArticles.map((a) => a.id),
      [1]
    );
    assert.equal(homeBody.requests.length, 1);
    assert.equal(homeBody.requests[0].jsmRequestKey, 'SUP-50');

    // 3. /search returns matching allowed articles and hides Beta / internal
    const searchAlfa = await fetch(`${baseUrl}/portal/nusa/search?q=VPN`, {
      headers: { 'x-test-user-id': '101' },
    });
    assert.equal(searchAlfa.status, 200);
    const searchAlfaBody = await searchAlfa.json();
    assert.deepEqual(
      searchAlfaBody.articles.map((a) => a.id),
      [2]
    );

    const searchBetaFromAlfa = await fetch(`${baseUrl}/portal/nusa/search?q=Maintenance`, {
      headers: { 'x-test-user-id': '101' },
    });
    assert.equal(searchBetaFromAlfa.status, 200);
    assert.deepEqual((await searchBetaFromAlfa.json()).articles, []);

    // 4. /articles/:id logs access_log on allowed read, and returns identical 404 for forbidden & nonexistent
    const detailOk = await fetch(`${baseUrl}/portal/nusa/articles/2`, {
      headers: { 'x-test-user-id': '101' },
    });
    assert.equal(detailOk.status, 200);
    const detailBody = await detailOk.json();
    assert.equal(detailBody.article.id, 2);
    assert.equal(detailBody.feedback, null);
    assert.equal(db.state.access_log.length, 1);
    assert.deepEqual(db.state.access_log[0], {
      id: 1,
      tenant_id: 1,
      client_user_id: 101,
      action: 'view_article',
      article_id: 2,
    });

    const forbiddenBetaRes = await fetch(`${baseUrl}/portal/nusa/articles/3`, {
      headers: { 'x-test-user-id': '101' },
    });
    const forbiddenInternalRes = await fetch(`${baseUrl}/portal/nusa/articles/4`, {
      headers: { 'x-test-user-id': '101' },
    });
    const nonexistentRes = await fetch(`${baseUrl}/portal/nusa/articles/99999`, {
      headers: { 'x-test-user-id': '101' },
    });
    const nonNumericRes = await fetch(`${baseUrl}/portal/nusa/articles/not-an-id`, {
      headers: { 'x-test-user-id': '101' },
    });

    const forbiddenBody = await forbiddenBetaRes.json();
    assert.equal(forbiddenBetaRes.status, 404);
    assert.equal(forbiddenInternalRes.status, 404);
    assert.equal(nonexistentRes.status, 404);
    assert.equal(nonNumericRes.status, 404);
    assert.deepEqual(forbiddenBody, await forbiddenInternalRes.json());
    assert.deepEqual(forbiddenBody, await nonexistentRes.json());
    assert.deepEqual(forbiddenBody, await nonNumericRes.json());
    assert.equal(db.state.access_log.length, 1); // Forbidden reads must never log

    // 5. /articles/:id/feedback validates boolean, rejects forbidden articles with 404, and upserts feedback
    const badFb = await fetch(`${baseUrl}/portal/nusa/articles/2/feedback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-user-id': '101' },
      body: JSON.stringify({ helpful: 'yes' }),
    });
    assert.equal(badFb.status, 400);

    const fbForbidden = await fetch(`${baseUrl}/portal/nusa/articles/3/feedback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-user-id': '101' },
      body: JSON.stringify({ helpful: true }),
    });
    assert.equal(fbForbidden.status, 404);
    assert.deepEqual(await fbForbidden.json(), forbiddenBody);

    const fbOk = await fetch(`${baseUrl}/portal/nusa/articles/2/feedback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-user-id': '101' },
      body: JSON.stringify({ helpful: true }),
    });
    assert.equal(fbOk.status, 200);
    assert.equal((await fbOk.json()).helpful, true);

    const fbUpdate = await fetch(`${baseUrl}/portal/nusa/articles/2/feedback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-user-id': '101' },
      body: JSON.stringify({ helpful: false }),
    });
    assert.equal(fbUpdate.status, 200);
    assert.equal(db.state.article_feedback.length, 1);
    assert.equal(db.state.article_feedback[0].helpful, false);
  } finally {
    await close();
  }
});

test('FE-04: formatPortalArticle extracts opt-in topic-/cat- labels safely and defaults to Knowledge Base', () => {
  const defaultArt = formatPortalArticle(
    {
      id: 10,
      title: 'General guide',
      body_text: 'Some body content',
      raw_labels: ['aud-all', 'internal-draft', 'v2'],
    },
    new Map()
  );
  assert.equal(defaultArt.category, 'Knowledge Base');

  const topicArt = formatPortalArticle(
    {
      id: 11,
      title: 'VPN setup',
      body_text: 'Enable MFA on VPN.',
      raw_labels: ['aud-org-alfa', 'topic-network-vpn'],
    },
    new Map([['alfa', 'PT Alfa']])
  );
  assert.equal(topicArt.category, 'Network VPN');

  const catArt = formatPortalArticle(
    {
      id: 12,
      title: 'API limits',
      body_text: 'Check headers.',
      raw_labels: ['aud-all', 'cat-developer-api'],
    },
    new Map()
  );
  assert.equal(catArt.category, 'Developer API');
});
