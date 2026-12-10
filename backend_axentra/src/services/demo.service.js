import { parseAudienceLabels } from './labelParser.service.js';

/**
 * Isolated demo seed dataset & loader/cleaner (Tasks J01-J03).
 * Every seeded record carries is_demo = true so clearDemoData({ tenantId })
 * never touches real customer organizations, users, or articles.
 */

export const DEMO_SEED_ORGS = [
  { jsmOrgId: 'demo-jsm-alfa', name: 'PT Alfa', code: 'alfa' },
  { jsmOrgId: 'demo-jsm-beta', name: 'PT Beta', code: 'beta' },
  { jsmOrgId: 'demo-jsm-gamma', name: 'PT Gamma', code: 'gamma' },
];

export const DEMO_SEED_USERS = [
  { email: 'bima@alfa.example', name: 'Bima Pratama', orgCodes: ['alfa'] },
  { email: 'cici@beta.example', name: 'Cici Wulandari', orgCodes: ['beta'] },
  { email: 'dodi@gamma.example', name: 'Dodi Santoso', orgCodes: ['gamma'] },
  { email: 'rina@partner.example', name: 'Rina Kusuma', orgCodes: ['alfa', 'beta'] },
];

export const DEMO_SEED_ARTICLES = [
  {
    confluencePageId: 'demo-page-10001',
    title: 'Cara reset password',
    bodyText:
      'Buka halaman login portal, masukkan email kantor Anda, lalu klik Send magic link. Tautan berlaku 15 menit dan hanya dapat dipakai sekali.',
    rawLabels: ['aud-all'],
  },
  {
    confluencePageId: 'demo-page-10002',
    title: 'Panduan integrasi API v2',
    bodyText:
      'Gunakan Bearer token pada header Authorization. Endpoint v2 mendukung JSON UTF-8 dengan batas 120 request per menit.',
    rawLabels: ['aud-all'],
  },
  {
    confluencePageId: 'demo-page-10003',
    title: 'Konfigurasi VPN kantor Alfa',
    bodyText:
      'Unduh profil vpn-alfa.conf dari IT Alfa, arahkan endpoint ke vpn.alfa.internal:51820, lalu aktifkan MFA sebelum terhubung.',
    rawLabels: ['aud-org-alfa'],
  },
  {
    confluencePageId: 'demo-page-10004',
    title: 'Jadwal maintenance Beta',
    bodyText:
      'Selama jendela maintenance setiap hari Minggu pukul 01.00-03.00 WIB, sinkronisasi ERP PT Beta dijeda sementara.',
    rawLabels: ['aud-org-beta'],
  },
  {
    confluencePageId: 'demo-page-10005',
    title: 'Perjanjian layanan khusus Gamma',
    bodyText:
      'Tiket severity-1 dari PT Gamma ditargetkan mendapat respons pertama dalam 15 menit dengan eskalasi langsung ke on-call engineer.',
    rawLabels: ['aud-org-gamma'],
  },
  {
    confluencePageId: 'demo-page-10006',
    title: 'Integrasi gudang Alfa dan Beta',
    bodyText:
      'Webhook stok dikirim setiap 5 menit ke endpoint gudang bersama. Pastikan header X-Partner-Org sesuai kode organisasi masing-masing.',
    rawLabels: ['aud-org-alfa', 'aud-org-beta'],
  },
  {
    confluencePageId: 'demo-page-10007',
    title: 'Catatan eskalasi internal',
    bodyText: 'Runbook internal tim engineering support. Tidak boleh muncul di portal klien.',
    rawLabels: ['aud-internal'],
  },
  {
    confluencePageId: 'demo-page-10008',
    title: 'Draf panduan baru',
    bodyText: 'Halaman draf tanpa label audiens. Disembunyikan otomatis oleh default-deny guard.',
    rawLabels: [],
  },
];

async function resolveQueryFn(queryFn) {
  if (typeof queryFn === 'function') return queryFn;
  const { query } = await import('../db/pool.js');
  return query;
}

/**
 * Idempotently loads 3 demo orgs, 4 demo users, and 8 mixed-label articles marked is_demo = true.
 * Never overwrites existing real customer rows (where is_demo = false).
 */
export async function loadDemoData({ tenantId, queryFn }) {
  if (!tenantId) {
    throw new Error('tenantId is required to load demo data');
  }

  const runQuery = await resolveQueryFn(queryFn);
  const orgIdByCode = new Map();
  let orgsAffected = 0;

  for (const org of DEMO_SEED_ORGS) {
    const res = await runQuery(
      `INSERT INTO client_orgs (tenant_id, jsm_org_id, name, code, is_demo)
       VALUES ($1, $2, $3, $4, true)
       ON CONFLICT (tenant_id, code)
       DO UPDATE SET name = EXCLUDED.name, jsm_org_id = EXCLUDED.jsm_org_id
       WHERE client_orgs.is_demo = true
       RETURNING id, code`,
      [tenantId, org.jsmOrgId, org.name, org.code]
    );

    let row = res?.rows?.[0];
    if (!row) {
      // A real (is_demo = false) org with the same code already exists — link to it without overwriting
      const existing = await runQuery(
        'SELECT id, code FROM client_orgs WHERE tenant_id = $1 AND code = $2',
        [tenantId, org.code]
      );
      row = existing?.rows?.[0];
    } else {
      orgsAffected += 1;
    }

    if (row) {
      orgIdByCode.set(String(row.code).toLowerCase(), row.id);
    }
  }

  let usersAffected = 0;
  for (const user of DEMO_SEED_USERS) {
    const userRes = await runQuery(
      `INSERT INTO client_users (tenant_id, email, name, is_demo)
       VALUES ($1, $2, $3, true)
       ON CONFLICT (tenant_id, email)
       DO UPDATE SET name = EXCLUDED.name
       WHERE client_users.is_demo = true
       RETURNING id`,
      [tenantId, user.email, user.name]
    );

    const userId = userRes?.rows?.[0]?.id;
    if (userId) {
      usersAffected += 1;
      for (const code of user.orgCodes) {
        const orgId = orgIdByCode.get(code.toLowerCase());
        if (orgId) {
          await runQuery(
            `INSERT INTO client_user_orgs (client_user_id, client_org_id)
             VALUES ($1, $2)
             ON CONFLICT DO NOTHING`,
            [userId, orgId]
          );
        }
      }
    }
  }

  let articlesAffected = 0;
  for (const article of DEMO_SEED_ARTICLES) {
    const artRes = await runQuery(
      `INSERT INTO articles (tenant_id, confluence_page_id, title, body_text, raw_labels, is_demo)
       VALUES ($1, $2, $3, $4, $5, true)
       ON CONFLICT (tenant_id, confluence_page_id)
       DO UPDATE SET title = EXCLUDED.title, body_text = EXCLUDED.body_text, raw_labels = EXCLUDED.raw_labels, synced_at = now()
       WHERE articles.is_demo = true
       RETURNING id`,
      [tenantId, article.confluencePageId, article.title, article.bodyText, article.rawLabels]
    );

    const articleId = artRes?.rows?.[0]?.id;
    if (articleId) {
      articlesAffected += 1;
      await runQuery('DELETE FROM article_audiences WHERE article_id = $1', [articleId]);

      const parsedAudiences = parseAudienceLabels(article.rawLabels);
      for (const rule of parsedAudiences) {
        if (rule.audienceType === 'org') {
          const orgId = orgIdByCode.get(String(rule.orgCode || '').toLowerCase());
          if (!orgId) continue;
          await runQuery(
            `INSERT INTO article_audiences (article_id, audience_type, client_org_id)
             VALUES ($1, 'org', $2)`,
            [articleId, orgId]
          );
        } else {
          await runQuery(
            `INSERT INTO article_audiences (article_id, audience_type, client_org_id)
             VALUES ($1, $2, NULL)`,
            [articleId, rule.audienceType]
          );
        }
      }
    }
  }

  await runQuery('UPDATE tenants SET demo_mode = true WHERE id = $1', [tenantId]);

  return {
    action: 'loaded',
    orgsAffected,
    usersAffected,
    articlesAffected,
    message: `Loaded ${orgsAffected} demo organizations and ${articlesAffected} labeled articles.`,
  };
}

/**
 * Deletes ONLY records marked with is_demo = true for the given tenant.
 * Real customer data (is_demo = false) is never touched.
 */
export async function clearDemoData({ tenantId, queryFn }) {
  if (!tenantId) {
    throw new Error('tenantId is required to clear demo data');
  }

  const runQuery = await resolveQueryFn(queryFn);

  const deletedRequests = await runQuery(
    "DELETE FROM requests WHERE tenant_id = $1 AND jsm_request_key LIKE 'DEMO-%' RETURNING id",
    [tenantId]
  );
  const deletedArticles = await runQuery(
    'DELETE FROM articles WHERE tenant_id = $1 AND is_demo = true RETURNING id',
    [tenantId]
  );
  const deletedUsers = await runQuery(
    'DELETE FROM client_users WHERE tenant_id = $1 AND is_demo = true RETURNING id',
    [tenantId]
  );
  const deletedOrgs = await runQuery(
    'DELETE FROM client_orgs WHERE tenant_id = $1 AND is_demo = true RETURNING id',
    [tenantId]
  );

  await runQuery('UPDATE tenants SET demo_mode = false WHERE id = $1', [tenantId]);

  const requestsAffected = deletedRequests?.rows?.length ?? 0;
  const articlesAffected = deletedArticles?.rows?.length ?? 0;
  const usersAffected = deletedUsers?.rows?.length ?? 0;
  const orgsAffected = deletedOrgs?.rows?.length ?? 0;

  return {
    action: 'cleared',
    orgsAffected,
    usersAffected,
    articlesAffected,
    requestsAffected,
    message: 'Cleared all demo rows (is_demo = true). Real customer data was not touched.',
  };
}
