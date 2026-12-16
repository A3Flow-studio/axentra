import {
  addConfluencePageLabels,
  addOrganizationToServiceDesk,
  addUsersToJsmOrganization,
  createConfluencePage,
  createJsmCustomer,
  createJsmOrganization,
  fetchConfluencePageLabels,
  fetchConfluencePages,
  fetchJsmOrganizations,
} from '../clients/atlassian.client.js';
import {
  DEMO_SEED_ARTICLES,
  DEMO_SEED_ORGS,
  DEMO_SEED_USERS,
  loadDemoData,
} from './demo.service.js';

/**
 * Task J01: Idempotent demo data provisioner for Confluence + JSM + local DB.
 * Creates (or reuses without duplicating):
 * - 3 JSM organizations (PT Alfa, PT Beta, PT Gamma)
 * - 4 demo JSM customers (when permitted by site permissions)
 * - 8 Confluence pages with mixed audience labels (aud-all, aud-org-*, aud-internal, unlabeled)
 */

function escapeHtml(text) {
  return String(text || '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

export function buildDemoPageStorageHtml(article) {
  const safeBody = escapeHtml(article.bodyText);
  return `<p>${safeBody}</p><p><em>${DEMO_PAGE_MARKER}</em></p>`;
}

export const DEMO_PAGE_MARKER = 'Axentra demo content (is_demo = true)';
const DEMO_TITLE_SUFFIX = ' (Axentra demo)';

function isDemoPage(page) {
  return String(page?.bodyStorage || '').includes(DEMO_PAGE_MARKER);
}

const defaultAtlassianClient = {
  fetchConfluencePages,
  fetchConfluencePageLabels,
  createConfluencePage,
  addConfluencePageLabels,
  fetchJsmOrganizations,
  createJsmOrganization,
  addOrganizationToServiceDesk,
  createJsmCustomer,
  addUsersToJsmOrganization,
};

export async function provisionAtlassianDemoData({
  tenantId = null,
  apiBaseUrl,
  cloudId,
  systemToken,
  spaceId,
  serviceDeskId = null,
  client = defaultAtlassianClient,
  queryFn,
}) {
  if (!spaceId) {
    throw new Error('Confluence spaceId is required to provision demo pages');
  }

  const startedAt = Date.now();
  const warnings = [];
  const auth = { apiBaseUrl, cloudId, systemToken };

  // 1. Confluence pages + labels (idempotent by exact title match inside space)
  const existingPages = await client.fetchConfluencePages({ ...auth, spaceId });
  const pageByTitle = new Map(
    existingPages.map((p) => [String(p.title || '').trim().toLowerCase(), p])
  );

  const createdPages = [];
  const reusedPages = [];
  const labelsAdded = [];

  for (const seed of DEMO_SEED_ARTICLES) {
    // Only pages that carry the demo marker are ours. A real page that happens to share a title is
    // never reused or relabeled: the demo copy gets a distinct title instead.
    const baseKey = seed.title.trim().toLowerCase();
    const altTitle = `${seed.title}${DEMO_TITLE_SUFFIX}`;
    const altKey = altTitle.trim().toLowerCase();
    const sameTitle = pageByTitle.get(baseKey);
    let page = null;
    let key = baseKey;
    let title = seed.title;

    if (sameTitle && isDemoPage(sameTitle)) {
      page = sameTitle;
    } else if (sameTitle) {
      key = altKey;
      title = altTitle;
      const alt = pageByTitle.get(altKey);
      if (alt && isDemoPage(alt)) page = alt;
    }

    if (page) {
      reusedPages.push({ id: page.id, title: page.title });
    } else {
      page = await client.createConfluencePage({
        ...auth,
        spaceId,
        title,
        bodyStorage: buildDemoPageStorageHtml(seed),
      });
      pageByTitle.set(key, { ...page, bodyStorage: buildDemoPageStorageHtml(seed) });
      createdPages.push({ id: page.id, title: page.title });
    }

    if (seed.rawLabels.length > 0) {
      const existingLabels = await client.fetchConfluencePageLabels({
        ...auth,
        pageId: page.id,
      });
      const existingSet = new Set(existingLabels.map((l) => l.toLowerCase()));
      const missingLabels = seed.rawLabels.filter((l) => !existingSet.has(l.toLowerCase()));

      if (missingLabels.length > 0) {
        await client.addConfluencePageLabels({
          ...auth,
          pageId: page.id,
          labels: missingLabels,
        });
        labelsAdded.push({ pageId: page.id, labels: missingLabels });
      }
    }
  }

  // 2. JSM organizations + customers (best-effort when site permissions allow)
  const createdOrgs = [];
  const reusedOrgs = [];
  const createdCustomers = [];
  const orgIdByCode = new Map();

  try {
    const existingOrgs = await client.fetchJsmOrganizations({ ...auth, serviceDeskId: null });
    const orgByName = new Map(
      existingOrgs.map((o) => [String(o.name || '').trim().toLowerCase(), o])
    );

    for (const seedOrg of DEMO_SEED_ORGS) {
      const key = seedOrg.name.trim().toLowerCase();
      let org = orgByName.get(key);

      if (org) {
        reusedOrgs.push({ id: org.id, name: org.name, code: seedOrg.code });
      } else {
        org = await client.createJsmOrganization({ ...auth, name: seedOrg.name });
        orgByName.set(key, org);
        createdOrgs.push({ id: org.id, name: org.name, code: seedOrg.code });
      }

      orgIdByCode.set(seedOrg.code, org.id);

      if (serviceDeskId) {
        try {
          await client.addOrganizationToServiceDesk({
            ...auth,
            serviceDeskId,
            organizationId: org.id,
          });
        } catch (linkErr) {
          warnings.push(`Could not link org ${seedOrg.name} to service desk: ${linkErr.message}`);
        }
      }
    }

    for (const seedUser of DEMO_SEED_USERS) {
      try {
        const customer = await client.createJsmCustomer({
          ...auth,
          displayName: seedUser.name,
          email: seedUser.email,
        });
        createdCustomers.push({
          email: seedUser.email,
          accountId: customer.accountId,
        });

        if (customer.accountId) {
          for (const code of seedUser.orgCodes) {
            const orgId = orgIdByCode.get(code);
            if (!orgId) continue;
            try {
              await client.addUsersToJsmOrganization({
                ...auth,
                organizationId: orgId,
                accountIds: [customer.accountId],
              });
            } catch (memberErr) {
              warnings.push(
                `Could not assign ${seedUser.email} to ${code}: ${memberErr.message}`
              );
            }
          }
        }
      } catch (custErr) {
        warnings.push(`Skipped JSM customer ${seedUser.email}: ${custErr.message}`);
      }
    }
  } catch (jsmErr) {
    warnings.push(`JSM demo provisioning skipped: ${jsmErr.message}`);
  }

  // 3. Optionally mirror demo seed rows into PostgreSQL with is_demo = true
  let dbSeed = null;
  if (tenantId) {
    dbSeed = await loadDemoData({ tenantId, queryFn });
  }

  return {
    ok: true,
    durationMs: Date.now() - startedAt,
    confluence: {
      createdPages,
      reusedPages,
      labelsAdded,
      totalPages: createdPages.length + reusedPages.length,
    },
    jsm: {
      createdOrgs,
      reusedOrgs,
      createdCustomers,
      totalOrgs: createdOrgs.length + reusedOrgs.length,
    },
    dbSeed,
    warnings,
  };
}
