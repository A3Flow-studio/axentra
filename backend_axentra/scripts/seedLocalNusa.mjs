/**
 * One-time local setup for portal E2E: ensures tenant `nusa` exists and
 * loads demo orgs/users/articles (idempotent).
 * Run: node --env-file-if-exists=.env scripts/seedLocalNusa.mjs
 */
import { loadDemoData } from '../src/services/demo.service.js';
import { pool, query } from '../src/db/pool.js';

const slug = process.argv[2] || 'nusa';

const tenantRes = await query(
  `INSERT INTO tenants (cloud_id, site_url, slug, portal_title, default_language, setup_completed)
   VALUES ($1, $2, $3, $4, $5, true)
   ON CONFLICT (slug) DO UPDATE SET portal_title = EXCLUDED.portal_title
   RETURNING id, slug`,
  ['local-dev-nusa', 'http://localhost:5173', slug, 'Nusa Support', 'en']
);
const tenantId = tenantRes.rows[0].id;
console.log(`tenant: slug=${tenantRes.rows[0].slug} id=${tenantId}`);

await loadDemoData({ tenantId });

const check = await query(
  `SELECT
     (SELECT count(*) FROM client_orgs WHERE tenant_id = $1) AS orgs,
     (SELECT count(*) FROM client_users WHERE tenant_id = $1) AS users,
     (SELECT count(*) FROM articles WHERE tenant_id = $1 AND is_demo) AS articles`,
  [tenantId]
);
console.log(`demo: ${JSON.stringify(check.rows[0])}`);
await pool.end();
