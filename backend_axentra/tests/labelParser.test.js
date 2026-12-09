import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeAudienceLabels,
  parseAudienceLabels,
} from '../src/services/labelParser.service.js';
import {
  applyArticleAudiences,
  reconcileTenantArticleAudiences,
} from '../src/services/sync.service.js';

function createAudienceTestDb() {
  const state = {
    client_orgs: [
      { id: 101, tenant_id: 1, code: 'alfa' },
      { id: 102, tenant_id: 1, code: 'beta' },
    ],
    articles: [
      { id: 1, tenant_id: 1, raw_labels: ['aud-all'], is_demo: false },
      { id: 2, tenant_id: 1, raw_labels: ['aud-org-ALFA'], is_demo: false },
      { id: 3, tenant_id: 1, raw_labels: ['aud-org-alfa', 'aud-org-beta'], is_demo: false },
      { id: 4, tenant_id: 1, raw_labels: ['aud-all', 'aud-org-alfa', 'aud-internal'], is_demo: false },
      { id: 5, tenant_id: 1, raw_labels: [], is_demo: false },
      { id: 6, tenant_id: 1, raw_labels: ['aud-org-omega', 'aud-vip'], is_demo: false },
    ],
    article_audiences: [],
  };

  async function queryFn(sql, params = []) {
    if (sql.includes('SELECT id, code FROM client_orgs')) {
      return {
        rows: state.client_orgs
          .filter((o) => o.tenant_id === params[0])
          .map((o) => ({ id: o.id, code: o.code })),
      };
    }
    if (sql.includes('SELECT id, raw_labels FROM articles')) {
      return {
        rows: state.articles
          .filter((a) => a.tenant_id === params[0] && !a.is_demo)
          .map((a) => ({ id: a.id, raw_labels: a.raw_labels })),
      };
    }
    if (sql.includes('DELETE FROM article_audiences')) {
      state.article_audiences = state.article_audiences.filter((aa) => aa.article_id !== params[0]);
      return { rows: [] };
    }
    if (sql.includes('INSERT INTO article_audiences')) {
      if (sql.includes("'org'")) {
        state.article_audiences.push({
          article_id: params[0],
          audience_type: 'org',
          client_org_id: params[1],
        });
      } else {
        state.article_audiences.push({
          article_id: params[0],
          audience_type: params[1],
          client_org_id: null,
        });
      }
      return { rows: [] };
    }
    throw new Error(`Unexpected SQL in audience test DB: ${sql}`);
  }

  return { state, queryFn };
}

test('B07: parseAudienceLabels & analyzeAudienceLabels cover aud-all, aud-org, aud-internal, empty, and unknown aud-* warnings', () => {
  assert.deepEqual(parseAudienceLabels(['aud-all']), [{ audienceType: 'all', orgCode: null }]);

  assert.deepEqual(parseAudienceLabels(['AUD-ORG-Alfa', 'aud-org-beta', 'aud-org-alfa']), [
    { audienceType: 'org', orgCode: 'alfa' },
    { audienceType: 'org', orgCode: 'beta' },
  ]);

  assert.deepEqual(parseAudienceLabels(['aud-all', 'aud-org-alfa', 'aud-internal']), [
    { audienceType: 'internal', orgCode: null },
  ]);

  assert.deepEqual(parseAudienceLabels([]), []);
  assert.deepEqual(parseAudienceLabels(['faq', 'vpn']), []);

  const analyzed = analyzeAudienceLabels(['aud-org-alfa', 'aud-vip', 'aud-org-', 'aud-vip']);
  assert.deepEqual(analyzed.rules, [{ audienceType: 'org', orgCode: 'alfa' }]);
  assert.deepEqual(analyzed.unknownLabels, ['aud-vip', 'aud-org-']);
});

test('B07: reconcileTenantArticleAudiences fills article_audiences accurately, leaves unlabeled empty, and logs warnings for unknown codes', async () => {
  const db = createAudienceTestDb();
  const warnings = [];
  const fakeLogger = {
    warn(meta, msg) {
      warnings.push({ meta, msg });
    },
  };

  const summary = await reconcileTenantArticleAudiences({
    tenantId: 1,
    queryFn: db.queryFn,
    log: fakeLogger,
  });

  assert.equal(summary.articlesProcessed, 6);
  // Visible: articles 1 (all), 2 (alfa), 3 (alfa+beta). Excluded: 4 (internal), 5 (unlabeled), 6 (unknown org/label)
  assert.equal(summary.articlesVisible, 3);
  assert.equal(summary.unlabeledCount, 3);

  const byArticle = (articleId) =>
    db.state.article_audiences.filter((aa) => aa.article_id === articleId);

  assert.deepEqual(byArticle(1), [{ article_id: 1, audience_type: 'all', client_org_id: null }]);
  assert.deepEqual(byArticle(2), [{ article_id: 2, audience_type: 'org', client_org_id: 101 }]);
  assert.deepEqual(byArticle(3), [
    { article_id: 3, audience_type: 'org', client_org_id: 101 },
    { article_id: 3, audience_type: 'org', client_org_id: 102 },
  ]);
  assert.deepEqual(byArticle(4), [{ article_id: 4, audience_type: 'internal', client_org_id: null }]);
  assert.deepEqual(byArticle(5), []);
  assert.deepEqual(byArticle(6), []);

  // Must log warnings instead of silently ignoring unknown aud-* label and missing org code
  assert.equal(warnings.length, 2);
  assert.deepEqual(warnings[0].meta.unknownLabels, ['aud-vip']);
  assert.equal(warnings[1].meta.orgCode, 'omega');
});

test('B07: applyArticleAudiences replaces stale audience rules when labels are updated', async () => {
  const db = createAudienceTestDb();
  const noopLogger = { warn() {} };

  await applyArticleAudiences({
    tenantId: 1,
    articleId: 2,
    rawLabels: ['aud-org-alfa'],
    queryFn: db.queryFn,
    log: noopLogger,
  });
  assert.deepEqual(
    db.state.article_audiences.filter((aa) => aa.article_id === 2),
    [{ article_id: 2, audience_type: 'org', client_org_id: 101 }]
  );

  await applyArticleAudiences({
    tenantId: 1,
    articleId: 2,
    rawLabels: [],
    queryFn: db.queryFn,
    log: noopLogger,
  });
  assert.deepEqual(
    db.state.article_audiences.filter((aa) => aa.article_id === 2),
    []
  );
});
