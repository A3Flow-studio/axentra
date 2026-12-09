#!/usr/bin/env node
/**
 * Task J01 CLI Runner: Seed Axentra demo data into Confluence & JSM (idempotent).
 *
 * Usage:
 *   node scripts/seedDemoAtlassian.js --dry-run
 *   ATLASSIAN_CLOUD_ID=... ATLASSIAN_SYSTEM_TOKEN=... CONFLUENCE_SPACE_ID=... JSM_SERVICE_DESK_ID=... node scripts/seedDemoAtlassian.js
 */
import {
  DEMO_SEED_ARTICLES,
  DEMO_SEED_ORGS,
  DEMO_SEED_USERS,
} from '../src/services/demo.service.js';
import { provisionAtlassianDemoData } from '../src/services/demoProvisioner.service.js';

const args = new Set(process.argv.slice(2));
const isDryRun = args.has('--dry-run');

async function main() {
  if (isDryRun) {
    console.log(
      JSON.stringify(
        {
          mode: 'dry-run',
          orgsCount: DEMO_SEED_ORGS.length,
          usersCount: DEMO_SEED_USERS.length,
          articlesCount: DEMO_SEED_ARTICLES.length,
          orgs: DEMO_SEED_ORGS,
          users: DEMO_SEED_USERS,
          articles: DEMO_SEED_ARTICLES.map((a) => ({
            confluencePageId: a.confluencePageId,
            title: a.title,
            rawLabels: a.rawLabels,
          })),
        },
        null,
        2
      )
    );
    return;
  }

  const apiBaseUrl = process.env.ATLASSIAN_API_BASE_URL || '';
  const cloudId = process.env.ATLASSIAN_CLOUD_ID || '';
  const systemToken = process.env.ATLASSIAN_SYSTEM_TOKEN || '';
  const spaceId = process.env.CONFLUENCE_SPACE_ID || '';
  const serviceDeskId = process.env.JSM_SERVICE_DESK_ID || null;
  const tenantId = process.env.AXENTRA_TENANT_ID ? Number(process.env.AXENTRA_TENANT_ID) : null;

  if ((!apiBaseUrl && !cloudId) || !systemToken || !spaceId) {
    console.error(
      'Missing required env vars: (ATLASSIAN_API_BASE_URL or ATLASSIAN_CLOUD_ID), ATLASSIAN_SYSTEM_TOKEN, CONFLUENCE_SPACE_ID'
    );
    process.exit(1);
  }

  const summary = await provisionAtlassianDemoData({
    tenantId,
    apiBaseUrl,
    cloudId,
    systemToken,
    spaceId,
    serviceDeskId,
  });

  console.log(JSON.stringify(summary, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
