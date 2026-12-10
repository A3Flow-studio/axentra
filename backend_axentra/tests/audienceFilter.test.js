import test from 'node:test';
import assert from 'node:assert/strict';
import { createAudienceFilter } from '../src/services/audienceFilter.service.js';

function createInMemoryAudienceDb() {
  const articles = [
    {
      id: 1,
      tenant_id: 1,
      title: 'Cara reset password',
      body_text: 'Masukkan email kantor lalu klik link masuk.',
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
      title: 'Integrasi gudang Alfa dan Beta',
      body_text: 'Webhook stok untuk PT Alfa dan PT Beta.',
      raw_labels: ['aud-org-alfa', 'aud-org-beta'],
      source_updated_at: '2026-12-08T13:00:00Z',
      synced_at: '2026-12-09T00:00:00Z',
      audiences: [
        { audience_type: 'org', client_org_id: 10 },
        { audience_type: 'org', client_org_id: 20 },
      ],
    },
    {
      id: 5,
      tenant_id: 1,
      title: 'Catatan eskalasi internal',
      body_text: 'Runbook rahasia internal walaupun ada aud-all.',
      raw_labels: ['aud-all', 'aud-internal'],
      source_updated_at: '2026-12-08T14:00:00Z',
      synced_at: '2026-12-09T00:00:00Z',
      audiences: [{ audience_type: 'internal', client_org_id: null }],
    },
    {
      id: 6,
      tenant_id: 1,
      title: 'Draf panduan baru tanpa label',
      body_text: 'Belum boleh tampil karena belum berlabel.',
      raw_labels: [],
      source_updated_at: '2026-12-08T15:00:00Z',
      synced_at: '2026-12-09T00:00:00Z',
      audiences: [],
    },
    {
      id: 7,
      tenant_id: 2,
      title: 'Artikel tenant lain',
      body_text: 'Cara reset password tenant 2.',
      raw_labels: ['aud-all'],
      source_updated_at: '2026-12-08T16:00:00Z',
      synced_at: '2026-12-09T00:00:00Z',
      audiences: [{ audience_type: 'all', client_org_id: null }],
    },
  ];

  const executedQueries = [];

  function isVisible(article, orgIds, scope = 'all') {
    if (article.audiences.some((a) => a.audience_type === 'internal')) {
      return false;
    }
    if (scope === 'public') {
      return article.audiences.some((a) => a.audience_type === 'all');
    }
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

  function matchesSearch(article, queryText) {
    const haystack = `${article.title} ${article.body_text}`.toLowerCase();
    const orGroups = String(queryText)
      .split(/\s+OR\s+/i)
      .map((part) => part.trim())
      .filter(Boolean);

    return orGroups.some((group) =>
      group
        .toLowerCase()
        .split(/\s+/)
        .filter(Boolean)
        .every((word) => haystack.includes(word.replace(/[^\p{L}\p{N}_-]/gu, '')))
    );
  }

  async function queryFn(sql, params = []) {
    executedQueries.push({ sql, params });

    if (sql.includes('websearch_to_tsquery')) {
      const [tenantId, searchQuery, orgIds, limit] = params;
      const rows = articles
        .filter((a) => a.tenant_id === tenantId && isVisible(a, orgIds, 'all') && matchesSearch(a, searchQuery))
        .slice(0, limit)
        .map((a) => ({
          id: a.id,
          title: a.title,
          body_text: a.body_text,
          raw_labels: a.raw_labels,
          source_updated_at: a.source_updated_at,
          rank: 1,
        }));
      return { rows };
    }

    if (sql.includes('AND a.id = $2')) {
      const [tenantId, articleId, orgIds] = params;
      const found = articles.find(
        (a) => a.tenant_id === tenantId && a.id === articleId && isVisible(a, orgIds, 'all')
      );
      return { rows: found ? [{ ...found }] : [] };
    }

    if (sql.includes("aa.audience_type = 'all'") && !sql.includes('client_org_id')) {
      const [tenantId, limit, offset] = params;
      const rows = articles
        .filter((a) => a.tenant_id === tenantId && isVisible(a, [], 'public'))
        .slice(offset, offset + limit);
      return { rows };
    }

    const scope = sql.includes("aa.audience_type = 'org'") ? 'org' : 'all';
    const [tenantId, orgIds, limit, offset] = params;
    const rows = articles
      .filter((a) => a.tenant_id === tenantId && isVisible(a, orgIds, scope))
      .slice(offset, offset + limit);
    return { rows };
  }

  return { executedQueries, queryFn };
}

test('B10: enforces tenant, org, internal override, and default-deny rules across list, getById, and search', async () => {
  const db = createInMemoryAudienceDb();
  const filter = createAudienceFilter({ queryFn: db.queryFn });

  // Alfa (orgId=10) sees aud-all (#1), Alfa (#2), Alfa+Beta (#4); never Beta (#3), internal (#5), unlabeled (#6), tenant 2 (#7)
  const alfaHome = await filter.listVisibleArticles({ tenantId: 1, orgIds: [10], scope: 'all' });
  assert.deepEqual(
    alfaHome.map((a) => a.id),
    [1, 2, 4]
  );

  const alfaOnlyOrg = await filter.listVisibleArticles({ tenantId: 1, orgIds: [10], scope: 'org' });
  assert.deepEqual(
    alfaOnlyOrg.map((a) => a.id),
    [2, 4]
  );

  const publicOnly = await filter.listVisibleArticles({ tenantId: 1, orgIds: [10], scope: 'public' });
  assert.deepEqual(
    publicOnly.map((a) => a.id),
    [1]
  );

  // User with empty orgIds=[] sees ONLY aud-all (#1)
  const noOrgHome = await filter.listVisibleArticles({ tenantId: 1, orgIds: [], scope: 'all' });
  assert.deepEqual(
    noOrgHome.map((a) => a.id),
    [1]
  );
  const noOrgSpecific = await filter.listVisibleArticles({ tenantId: 1, orgIds: [], scope: 'org' });
  assert.deepEqual(noOrgSpecific, []);

  // Multi-org partner (orgIds=[10, 20]) sees union of all (#1, #2, #3, #4)
  const partnerHome = await filter.listVisibleArticles({ tenantId: 1, orgIds: [10, 20] });
  assert.deepEqual(
    partnerHome.map((a) => a.id),
    [1, 2, 3, 4]
  );

  // Direct ID access returns null identically for forbidden, internal, unlabeled, and cross-tenant articles
  assert.equal((await filter.getVisibleArticleById({ tenantId: 1, orgIds: [10], articleId: 2 })).id, 2);
  assert.equal(await filter.getVisibleArticleById({ tenantId: 1, orgIds: [10], articleId: 3 }), null);
  assert.equal(await filter.getVisibleArticleById({ tenantId: 1, orgIds: [10], articleId: 5 }), null);
  assert.equal(await filter.getVisibleArticleById({ tenantId: 1, orgIds: [10], articleId: 6 }), null);
  assert.equal(await filter.getVisibleArticleById({ tenantId: 1, orgIds: [10], articleId: 7 }), null);

  // Search respects tenant & audience boundaries
  const searchReset = await filter.searchVisibleArticles({
    tenantId: 1,
    orgIds: [10],
    searchQuery: 'reset password',
  });
  assert.deepEqual(
    searchReset.map((a) => a.id),
    [1]
  );

  const searchBetaFromAlfa = await filter.searchVisibleArticles({
    tenantId: 1,
    orgIds: [10],
    searchQuery: 'Maintenance',
  });
  assert.deepEqual(searchBetaFromAlfa, []);
});

test('B10: normalizes invalid inputs cleanly without hitting DB', async () => {
  const db = createInMemoryAudienceDb();
  const filter = createAudienceFilter({ queryFn: db.queryFn });

  assert.equal(await filter.getVisibleArticleById({ tenantId: 1, orgIds: [10], articleId: 'abc' }), null);
  assert.equal(await filter.getVisibleArticleById({ tenantId: -1, orgIds: [10], articleId: 1 }), null);
  assert.deepEqual(await filter.searchVisibleArticles({ tenantId: 1, orgIds: [10], searchQuery: '   ' }), []);
  assert.deepEqual(await filter.listVisibleArticles({ tenantId: null, orgIds: [10] }), []);
  assert.equal(db.executedQueries.length, 0);

  // Dirty orgIds values are filtered safely before SQL execution
  const res = await filter.listVisibleArticles({
    tenantId: 1,
    orgIds: ['10', 'bad', -5, 10, null],
    scope: 'org',
  });
  assert.deepEqual(
    res.map((a) => a.id),
    [2, 4]
  );
  assert.deepEqual(db.executedQueries[0].params[1], [10]);
});

test('B10: getContextArticlesForAssistant finds conversational matches via scoped search and blocks out-of-scope articles', async () => {
  const db = createInMemoryAudienceDb();
  const filter = createAudienceFilter({ queryFn: db.queryFn });

  // Natural-language question containing filler/stop words falls back to keyword OR search, still scoped to Alfa
  const alfaQuestion = await filter.getContextArticlesForAssistant({
    tenantId: 1,
    orgIds: [10],
    question: 'Bagaimana cara mengaktifkan MFA sekarang?',
  });
  assert.deepEqual(
    alfaQuestion.map((a) => a.id),
    [2]
  );

  // Beta-only article (#3) and internal article (#5) never enter Alfa assistant context
  const leakAttempt = await filter.getContextArticlesForAssistant({
    tenantId: 1,
    orgIds: [10],
    question: 'Bagaimana jadwal maintenance server dan runbook rahasia internal?',
  });
  assert.deepEqual(leakAttempt, []);
});
