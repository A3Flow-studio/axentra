import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import { parseAudienceLabels } from '../../src/services/labelParser.service.js';
import { createTenantService } from '../../src/services/tenant.service.js';
import { loadDemoData } from '../../src/services/demo.service.js';
import { createAudienceFilter } from '../../src/services/audienceFilter.service.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ENV_PATH = path.resolve(__dirname, '../../.env');

function loadDatabaseUrl() {
  if (process.env.DATABASE_URL) {
    return process.env.DATABASE_URL;
  }

  try {
    if (fs.existsSync(ENV_PATH)) {
      const content = fs.readFileSync(ENV_PATH, 'utf8');
      for (const line of content.split(/\r?\n/)) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#')) continue;
        const eqIdx = trimmed.indexOf('=');
        if (eqIdx <= 0) continue;
        const key = trimmed.slice(0, eqIdx).trim();
        if (key === 'DATABASE_URL') {
          return trimmed
            .slice(eqIdx + 1)
            .trim()
            .replace(/^["']|["']$/g, '');
        }
      }
    }
  } catch {
    // Ignore .env read errors and fall back to default local URI.
  }

  return 'postgres://postgres:dev@localhost:5432/axentra';
}

test('parseAudienceLabels: aud-internal overrides all other labels', () => {
  const result = parseAudienceLabels(['aud-all', 'aud-org-alfa', 'aud-internal']);
  assert.deepEqual(result, [{ audienceType: 'internal', orgCode: null }]);
});

test('parseAudienceLabels: unlabeled article returns empty array (default deny)', () => {
  const result = parseAudienceLabels([]);
  assert.deepEqual(result, []);
});

test('parseAudienceLabels: supports multiple org labels without duplicates', () => {
  const result = parseAudienceLabels(['aud-org-alfa', 'aud-org-beta', 'aud-org-alfa']);
  assert.deepEqual(result, [
    { audienceType: 'org', orgCode: 'alfa' },
    { audienceType: 'org', orgCode: 'beta' },
  ]);
});

test('DB Leakage Suite (Task B11): verifies every user x article pair across search, getById, home list, and AI context', async (t) => {
  const connectionString = loadDatabaseUrl();
  const requireDb = process.env.REQUIRE_DB_LEAKAGE_TESTS === 'true';
  const useSsl =
    connectionString.includes('.render.com') || connectionString.includes('sslmode=require');

  const pool = new pg.Pool({
    connectionString,
    ssl: useSsl ? { rejectUnauthorized: false } : false,
  });

  let client;
  try {
    client = await pool.connect();
  } catch (err) {
    await pool.end().catch(() => {});
    if (requireDb) {
      throw new Error(
        `PostgreSQL is required for DB Leakage Suite (REQUIRE_DB_LEAKAGE_TESTS=true): ${err.message}`
      );
    }
    t.skip(`PostgreSQL not available locally (${err.message})`);
    return;
  }

  const runQuery = (sql, params = []) => client.query(sql, params);

  try {
    await client.query('BEGIN');

    const { upsertTenantFromFit } = createTenantService({ queryFn: runQuery });
    const tenantA = await upsertTenantFromFit({
      cloudId: 'b11-leakage-tenant-a',
      siteUrl: 'https://tenant-a.atlassian.net',
    });
    const tenantB = await upsertTenantFromFit({
      cloudId: 'b11-leakage-tenant-b',
      siteUrl: 'https://tenant-b.atlassian.net',
    });

    // Seed official 3 orgs (Alfa, Beta, Gamma) + 8 mixed-label articles in Tenant A
    await loadDemoData({ tenantId: tenantA.id, queryFn: runQuery });

    // Seed 1 public article in Tenant B to verify strict cross-tenant isolation
    const tenantBArtRes = await client.query(
      `INSERT INTO articles (tenant_id, confluence_page_id, title, body_text, raw_labels, is_demo)
       VALUES ($1, 'tenant-b-page-1', 'Rahasia Tenant Sebelah', 'Dokumen rahasia milik tenant kedua.', ARRAY['aud-all'], false)
       RETURNING id, title, body_text`,
      [tenantB.id]
    );
    const tenantBArticle = tenantBArtRes.rows[0];
    await client.query(
      `INSERT INTO article_audiences (article_id, audience_type, client_org_id)
       VALUES ($1, 'all', NULL)`,
      [tenantBArticle.id]
    );

    const orgsRes = await client.query(
      'SELECT id, code FROM client_orgs WHERE tenant_id = $1 ORDER BY code',
      [tenantA.id]
    );
    const orgIdByCode = Object.fromEntries(orgsRes.rows.map((r) => [r.code, r.id]));

    const articlesRes = await client.query(
      'SELECT id, confluence_page_id, title, body_text FROM articles WHERE tenant_id = $1 ORDER BY confluence_page_id',
      [tenantA.id]
    );

    const keywordByPageId = {
      'demo-page-10001': 'password',
      'demo-page-10002': 'Bearer',
      'demo-page-10003': 'MFA',
      'demo-page-10004': 'ERP',
      'demo-page-10005': 'Gamma',
      'demo-page-10006': 'Webhook',
      'demo-page-10007': 'Runbook',
      'demo-page-10008': 'Draft',
    };

    const corpus = [
      ...articlesRes.rows.map((row) => ({
        id: row.id,
        key: row.confluence_page_id,
        title: row.title,
        bodyText: row.body_text,
        keyword: keywordByPageId[row.confluence_page_id],
        isTenantB: false,
      })),
      {
        id: tenantBArticle.id,
        key: 'tenant-b-page-1',
        title: tenantBArticle.title,
        bodyText: tenantBArticle.body_text,
        keyword: 'Sebelah',
        isTenantB: true,
      },
    ];

    const profiles = [
      {
        name: 'Alfa only',
        orgIds: [orgIdByCode.alfa],
        allowedKeys: new Set([
          'demo-page-10001',
          'demo-page-10002',
          'demo-page-10003',
          'demo-page-10006',
        ]),
        allowedOrgOnlyKeys: new Set(['demo-page-10003', 'demo-page-10006']),
      },
      {
        name: 'Beta only',
        orgIds: [orgIdByCode.beta],
        allowedKeys: new Set([
          'demo-page-10001',
          'demo-page-10002',
          'demo-page-10004',
          'demo-page-10006',
        ]),
        allowedOrgOnlyKeys: new Set(['demo-page-10004', 'demo-page-10006']),
      },
      {
        name: 'Gamma only',
        orgIds: [orgIdByCode.gamma],
        allowedKeys: new Set([
          'demo-page-10001',
          'demo-page-10002',
          'demo-page-10005',
        ]),
        allowedOrgOnlyKeys: new Set(['demo-page-10005']),
      },
      {
        name: 'Partner (Alfa + Beta)',
        orgIds: [orgIdByCode.alfa, orgIdByCode.beta],
        allowedKeys: new Set([
          'demo-page-10001',
          'demo-page-10002',
          'demo-page-10003',
          'demo-page-10004',
          'demo-page-10006',
        ]),
        allowedOrgOnlyKeys: new Set([
          'demo-page-10003',
          'demo-page-10004',
          'demo-page-10006',
        ]),
      },
      {
        name: 'No-org user',
        orgIds: [],
        allowedKeys: new Set(['demo-page-10001', 'demo-page-10002']),
        allowedOrgOnlyKeys: new Set(),
      },
    ];

    const filter = createAudienceFilter({ queryFn: runQuery });

    for (const profile of profiles) {
      // 1. Verify home list visibility (all + org scopes)
      const homeAll = await filter.listVisibleArticles({
        tenantId: tenantA.id,
        orgIds: profile.orgIds,
        scope: 'all',
        limit: 50,
      });
      const homeAllIds = new Set(homeAll.map((a) => a.id));

      const homeOrg = await filter.listVisibleArticles({
        tenantId: tenantA.id,
        orgIds: profile.orgIds,
        scope: 'org',
        limit: 50,
      });
      const homeOrgIds = new Set(homeOrg.map((a) => a.id));

      // 2. Exhaustively check all 5 x 9 = 45 (user, article) pairs
      for (const article of corpus) {
        const shouldSee = profile.allowedKeys.has(article.key);
        const shouldSeeInOrgSection = profile.allowedOrgOnlyKeys.has(article.key);

        assert.equal(
          homeAllIds.has(article.id),
          shouldSee,
          `${profile.name}: home(all) visibility mismatch for ${article.key}`
        );
        assert.equal(
          homeOrgIds.has(article.id),
          shouldSeeInOrgSection,
          `${profile.name}: home(org) visibility mismatch for ${article.key}`
        );

        // Direct article page check
        const direct = await filter.getVisibleArticleById({
          tenantId: tenantA.id,
          orgIds: profile.orgIds,
          articleId: article.id,
        });
        if (shouldSee) {
          assert.ok(direct, `${profile.name}: expected access to ${article.key}`);
          assert.equal(direct.title, article.title);
        } else {
          assert.equal(
            direct,
            null,
            `${profile.name}: LEAK via getVisibleArticleById for ${article.key}`
          );
        }

        // Full-text search check
        const searchHits = await filter.searchVisibleArticles({
          tenantId: tenantA.id,
          orgIds: profile.orgIds,
          searchQuery: article.keyword,
          limit: 20,
        });
        const searchText = searchHits.map((r) => `${r.title} ${r.body_text}`).join('\n');
        if (shouldSee) {
          assert.ok(
            searchHits.some((r) => r.id === article.id),
            `${profile.name}: search should find allowed article ${article.key}`
          );
        } else {
          assert.equal(
            searchHits.some((r) => r.id === article.id),
            false,
            `${profile.name}: LEAK via searchVisibleArticles ID for ${article.key}`
          );
          assert.equal(
            searchText.includes(article.title) || searchText.includes(article.bodyText),
            false,
            `${profile.name}: LEAK via searchVisibleArticles content for ${article.key}`
          );
        }

        // AI Assistant context retrieval check
        const assistantCtx = await filter.getContextArticlesForAssistant({
          tenantId: tenantA.id,
          orgIds: profile.orgIds,
          question: `Tolong jelaskan mengenai ${article.keyword}?`,
          limit: 10,
        });
        const ctxText = assistantCtx.map((r) => `${r.title} ${r.body_text}`).join('\n');
        if (shouldSee) {
          assert.ok(
            assistantCtx.some((r) => r.id === article.id),
            `${profile.name}: assistant context should include allowed article ${article.key}`
          );
        } else {
          assert.equal(
            assistantCtx.some((r) => r.id === article.id),
            false,
            `${profile.name}: LEAK via assistant context ID for ${article.key}`
          );
          assert.equal(
            ctxText.includes(article.title) || ctxText.includes(article.bodyText),
            false,
            `${profile.name}: LEAK via assistant context content for ${article.key}`
          );
        }
      }
    }

    await client.query('ROLLBACK');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
});
