import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { AtlassianApiError } from '../src/clients/atlassian.client.js';
import {
  DEMO_SEED_ARTICLES,
  DEMO_SEED_ORGS,
  DEMO_SEED_USERS,
} from '../src/services/demo.service.js';
import { provisionAtlassianDemoData } from '../src/services/demoProvisioner.service.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEMO_CSV_DIR = path.resolve(__dirname, '../data/demo');

function createFakeAtlassianClient({ blockCustomerCreate = false } = {}) {
  let pageSeq = 100;
  let orgSeq = 10;
  let userSeq = 500;

  const state = {
    pages: [],
    labelsByPageId: new Map(),
    orgs: [],
    deskOrgLinks: [],
    customers: [],
    orgMembers: [],
  };

  const client = {
    async fetchConfluencePages() {
      return state.pages.map((p) => ({ ...p }));
    },
    async createConfluencePage({ title, bodyStorage }) {
      const page = { id: String(++pageSeq), title, bodyStorage, status: 'current' };
      state.pages.push(page);
      state.labelsByPageId.set(page.id, []);
      return { ...page };
    },
    async fetchConfluencePageLabels({ pageId }) {
      return [...(state.labelsByPageId.get(pageId) || [])];
    },
    async addConfluencePageLabels({ pageId, labels }) {
      const current = state.labelsByPageId.get(pageId) || [];
      state.labelsByPageId.set(pageId, [...current, ...labels]);
      return labels;
    },
    async fetchJsmOrganizations() {
      return state.orgs.map((o) => ({ ...o }));
    },
    async createJsmOrganization({ name }) {
      const org = { id: String(++orgSeq), name };
      state.orgs.push(org);
      return { ...org };
    },
    async addOrganizationToServiceDesk({ serviceDeskId, organizationId }) {
      state.deskOrgLinks.push({ serviceDeskId, organizationId });
    },
    async createJsmCustomer({ displayName, email }) {
      if (blockCustomerCreate) {
        throw new AtlassianApiError('Forbidden', { status: 403 });
      }
      const customer = {
        accountId: `acc-${++userSeq}`,
        displayName,
        emailAddress: email,
      };
      state.customers.push(customer);
      return customer;
    },
    async addUsersToJsmOrganization({ organizationId, accountIds }) {
      state.orgMembers.push({ organizationId, accountIds });
    },
  };

  return { state, client };
}

test('J01: provisionAtlassianDemoData creates 8 pages, labels, 3 orgs, and 4 customers on empty site', async () => {
  const { state, client } = createFakeAtlassianClient();

  const result = await provisionAtlassianDemoData({
    cloudId: 'cloud-demo-1',
    systemToken: 'sys-tok',
    spaceId: 'space-99',
    serviceDeskId: '1',
    client,
  });

  assert.equal(result.ok, true);
  assert.equal(result.confluence.createdPages.length, 8);
  assert.equal(result.confluence.reusedPages.length, 0);
  // 7 of 8 pages have labels; "Draf panduan baru" intentionally has 0 labels
  assert.equal(result.confluence.labelsAdded.length, 7);
  assert.equal(result.jsm.createdOrgs.length, 3);
  assert.equal(result.jsm.createdCustomers.length, 4);
  assert.equal(result.warnings.length, 0);

  // Check multi-org user Rina was assigned to 2 organizations
  const rina = state.customers.find((c) => c.emailAddress === 'rina@partner.example');
  const rinaAssignments = state.orgMembers.filter((m) => m.accountIds.includes(rina.accountId));
  assert.equal(rinaAssignments.length, 2);
});

test('J01: provisionAtlassianDemoData is idempotent when executed twice (zero duplicates)', async () => {
  const { state, client } = createFakeAtlassianClient();

  await provisionAtlassianDemoData({
    cloudId: 'cloud-demo-1',
    systemToken: 'sys-tok',
    spaceId: 'space-99',
    serviceDeskId: '1',
    client,
  });

  const second = await provisionAtlassianDemoData({
    cloudId: 'cloud-demo-1',
    systemToken: 'sys-tok',
    spaceId: 'space-99',
    serviceDeskId: '1',
    client,
  });

  assert.equal(second.confluence.createdPages.length, 0);
  assert.equal(second.confluence.reusedPages.length, 8);
  assert.equal(second.confluence.labelsAdded.length, 0);
  assert.equal(second.jsm.createdOrgs.length, 0);
  assert.equal(second.jsm.reusedOrgs.length, 3);
  assert.equal(state.pages.length, 8);
  assert.equal(state.orgs.length, 3);
});

test('J01: continues gracefully with warnings if JSM customer creation returns 403', async () => {
  const { client } = createFakeAtlassianClient({ blockCustomerCreate: true });

  const result = await provisionAtlassianDemoData({
    cloudId: 'cloud-demo-1',
    systemToken: 'sys-tok',
    spaceId: 'space-99',
    serviceDeskId: '1',
    client,
  });

  assert.equal(result.ok, true);
  assert.equal(result.confluence.totalPages, 8);
  assert.equal(result.jsm.totalOrgs, 3);
  assert.equal(result.jsm.createdCustomers.length, 0);
  assert.equal(result.warnings.length, 4);
});

test('J01 CSV fixtures: all 4 CSV files exist and match demo seed counts', () => {
  const readCsvRows = (filename) => {
    const content = fs.readFileSync(path.join(DEMO_CSV_DIR, filename), 'utf8').trim();
    const lines = content.split(/\r?\n/);
    return { header: lines[0], rows: lines.slice(1) };
  };

  const orgsCsv = readCsvRows('demo_orgs.csv');
  const usersCsv = readCsvRows('demo_users.csv');
  const articlesCsv = readCsvRows('demo_articles.csv');
  const matrixCsv = readCsvRows('demo_expected_matrix.csv');

  assert.equal(orgsCsv.rows.length, DEMO_SEED_ORGS.length);
  assert.equal(usersCsv.rows.length, DEMO_SEED_USERS.length);
  assert.equal(articlesCsv.rows.length, DEMO_SEED_ARTICLES.length);
  assert.equal(matrixCsv.rows.length, DEMO_SEED_USERS.length);

  assert.match(articlesCsv.header, /^confluence_page_id,title,raw_labels,expected_alfa,expected_beta,expected_gamma,expected_rina,is_demo,body_text$/);
  assert.match(matrixCsv.header, /^user_email,org_codes,visible_count,visible_page_ids,forbidden_page_ids$/);
});

test('BKS-04: a real page with the same title is never relabeled; the demo copy gets its own title', async () => {
  const { state, client } = createFakeAtlassianClient();
  const realTitle = 'How to reset your password and log in';
  state.pages.push({ id: '9001', title: realTitle, bodyStorage: '<p>Internal HR procedure</p>', status: 'current' });
  state.labelsByPageId.set('9001', []);

  const params = { cloudId: 'c', systemToken: 't', spaceId: 's', serviceDeskId: '1', client };
  await provisionAtlassianDemoData(params);
  assert.deepEqual(state.labelsByPageId.get('9001'), [], 'real page keeps no labels');
  assert.ok(state.pages.some((p) => p.title === `${realTitle} (Axentra demo)`), 'demo copy created');
  const pagesAfterFirst = state.pages.length;

  await provisionAtlassianDemoData(params);
  assert.equal(state.pages.length, pagesAfterFirst, 'second run creates nothing new');
});
