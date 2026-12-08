import type {
  AdminArticle,
  AdminOverview,
  ArticleVisibility,
  ClientOrg,
  ConfluenceSpace,
  JsmProject,
  OrgsResponse,
  SyncSummary,
  WizardConfig,
} from '../types/admin';

const STORAGE_KEY = 'axentra_admin_wizard_mock_v1';
const ORGS_STORAGE_KEY = 'axentra_admin_orgs_mock_v1';

const MOCK_SPACES: ConfluenceSpace[] = [
  { id: 'space-kb-01', key: 'KB', name: 'Panduan Klien', pageCount: 8 },
  { id: 'space-it-02', key: 'ITOPS', name: 'Internal IT Runbooks', pageCount: 14 },
  { id: 'space-prod-03', key: 'PROD', name: 'Product Release Notes', pageCount: 6 },
];

const MOCK_JSM_PROJECTS: JsmProject[] = [
  { id: 'jsm-101', key: 'SUP', name: 'Support', serviceDeskId: '1', orgCount: 3 },
  { id: 'jsm-102', key: 'ENT', name: 'Enterprise Desk', serviceDeskId: '2', orgCount: 5 },
];

const DEFAULT_CONFIG: WizardConfig = {
  kbSpaceId: 'space-kb-01',
  jsmProjectKey: 'SUP',
  portalTitle: 'Nusa Support Portal',
  slug: 'nusa',
  defaultLanguage: 'en',
  setupCompleted: false,
};

interface MockState {
  config: WizardConfig;
  lastSyncSummary: SyncSummary | null;
}

function loadState(): MockState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<MockState>;
      return {
        config: { ...DEFAULT_CONFIG, ...(parsed.config || {}) },
        lastSyncSummary: parsed.lastSyncSummary || null,
      };
    }
  } catch {
    // Ignore storage access failures inside restricted sandboxes
  }
  return { config: { ...DEFAULT_CONFIG }, lastSyncSummary: null };
}

function saveState(state: MockState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage write errors
  }
}

function delay(ms = 250): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function mockGetOverview(): Promise<AdminOverview> {
  await delay(180);
  const state = loadState();
  return {
    status: 'ok',
    message: 'Mock mode active — ready to connect to Render backend once deployed.',
    setupCompleted: state.config.setupCompleted,
    lastSyncAt: state.lastSyncSummary?.syncedAt || null,
    spaces: MOCK_SPACES,
    jsmProjects: MOCK_JSM_PROJECTS,
    config: state.config,
    lastSyncSummary: state.lastSyncSummary,
  };
}

export async function mockSaveWizardConfig(partial: Partial<WizardConfig>): Promise<WizardConfig> {
  await delay(180);
  const state = loadState();
  const nextConfig: WizardConfig = { ...state.config, ...partial };
  saveState({ ...state, config: nextConfig });
  return nextConfig;
}

export async function mockRunInitialSync(): Promise<SyncSummary> {
  await delay(550);
  const state = loadState();
  const summary: SyncSummary = {
    runId: (state.lastSyncSummary?.runId || 0) + 1,
    syncedAt: new Date().toISOString(),
    articlesFound: 8,
    articlesVisible: 6,
    unlabeledCount: 2,
    orgsFound: 3,
  };
  saveState({
    config: { ...state.config, setupCompleted: true },
    lastSyncSummary: summary,
  });
  return summary;
}

interface MockOrgSeed {
  id: number;
  jsmOrgId: string;
  name: string;
  code: string;
  memberCount: number;
}

interface MockArticleSeed {
  id: number;
  confluencePageId: string;
  title: string;
  rawLabels: string[];
  syncedAt: string;
}

const DEFAULT_ORGS: MockOrgSeed[] = [
  { id: 1, jsmOrgId: 'jsm-org-1', name: 'PT Alfa', code: 'alfa', memberCount: 12 },
  { id: 2, jsmOrgId: 'jsm-org-2', name: 'PT Beta', code: 'beta', memberCount: 8 },
  { id: 3, jsmOrgId: 'jsm-org-3', name: 'PT Gamma', code: 'gamma', memberCount: 5 },
];

const MOCK_ARTICLE_SEEDS: MockArticleSeed[] = [
  {
    id: 101,
    confluencePageId: '10001',
    title: 'Cara reset password',
    rawLabels: ['aud-all'],
    syncedAt: '2026-12-08T03:30:00Z',
  },
  {
    id: 102,
    confluencePageId: '10002',
    title: 'Panduan integrasi API v2',
    rawLabels: ['aud-all'],
    syncedAt: '2026-12-08T03:30:00Z',
  },
  {
    id: 103,
    confluencePageId: '10003',
    title: 'Konfigurasi VPN kantor Alfa',
    rawLabels: ['aud-org-alfa'],
    syncedAt: '2026-12-08T03:30:00Z',
  },
  {
    id: 104,
    confluencePageId: '10004',
    title: 'Jadwal maintenance Beta',
    rawLabels: ['aud-org-beta'],
    syncedAt: '2026-12-08T03:30:00Z',
  },
  {
    id: 105,
    confluencePageId: '10005',
    title: 'Perjanjian layanan khusus Gamma',
    rawLabels: ['aud-org-gamma'],
    syncedAt: '2026-12-08T03:30:00Z',
  },
  {
    id: 106,
    confluencePageId: '10006',
    title: 'Integrasi gudang Alfa dan Beta',
    rawLabels: ['aud-org-alfa', 'aud-org-beta'],
    syncedAt: '2026-12-08T03:30:00Z',
  },
  {
    id: 107,
    confluencePageId: '10007',
    title: 'Catatan eskalasi internal',
    rawLabels: ['aud-internal'],
    syncedAt: '2026-12-08T03:30:00Z',
  },
  {
    id: 108,
    confluencePageId: '10008',
    title: 'Draf panduan baru',
    rawLabels: [],
    syncedAt: '2026-12-08T03:30:00Z',
  },
];

function loadMockOrgs(): MockOrgSeed[] {
  try {
    const raw = window.localStorage.getItem(ORGS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as MockOrgSeed[];
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // Ignore storage errors
  }
  return DEFAULT_ORGS.map((o) => ({ ...o }));
}

function saveMockOrgs(orgs: MockOrgSeed[]): void {
  try {
    window.localStorage.setItem(ORGS_STORAGE_KEY, JSON.stringify(orgs));
  } catch {
    // Ignore storage errors
  }
}

function computeArticleMeta(seed: MockArticleSeed, validOrgCodes: Set<string>): AdminArticle {
  const labels = seed.rawLabels.map((l) => l.trim().toLowerCase()).filter(Boolean);
  let visibility: ArticleVisibility = 'hidden_unlabeled';
  const audiences: string[] = [];

  if (labels.includes('aud-internal')) {
    visibility = 'hidden_internal';
    audiences.push('aud-internal');
  } else {
    const hasAll = labels.includes('aud-all');
    if (hasAll) audiences.push('aud-all');

    const orgCodes = labels
      .filter((l) => l.startsWith('aud-org-'))
      .map((l) => l.slice('aud-org-'.length))
      .filter(Boolean);

    for (const code of orgCodes) {
      audiences.push(`aud-org-${code}`);
    }

    const hasMatchedOrg = orgCodes.some((c) => validOrgCodes.has(c));
    if (hasAll || hasMatchedOrg) {
      visibility = 'visible';
    } else if (orgCodes.length > 0) {
      visibility = 'hidden_unmatched';
    } else {
      visibility = 'hidden_unlabeled';
    }
  }

  return {
    id: seed.id,
    confluencePageId: seed.confluencePageId,
    title: seed.title,
    rawLabels: labels,
    audiences,
    visibility,
    syncedAt: seed.syncedAt,
    confluenceUrl: `https://agungnugrohodev.atlassian.net/wiki/spaces/KB/pages/${seed.confluencePageId}`,
  };
}

export async function mockGetOrgs(): Promise<OrgsResponse> {
  await delay(150);
  const orgSeeds = loadMockOrgs();
  const validCodes = new Set(orgSeeds.map((o) => o.code.toLowerCase()));

  const orgs: ClientOrg[] = orgSeeds.map((org) => {
    const visibleArticleCount = MOCK_ARTICLE_SEEDS.filter((article) => {
      const labels = article.rawLabels.map((l) => l.toLowerCase());
      if (labels.includes('aud-internal')) return false;
      return labels.includes('aud-all') || labels.includes(`aud-org-${org.code.toLowerCase()}`);
    }).length;
    return { ...org, visibleArticleCount };
  });

  const orphanSet = new Set<string>();
  for (const article of MOCK_ARTICLE_SEEDS) {
    for (const raw of article.rawLabels) {
      const label = raw.toLowerCase();
      if (label.startsWith('aud-org-')) {
        const code = label.slice('aud-org-'.length);
        if (code && !validCodes.has(code)) {
          orphanSet.add(label);
        }
      }
    }
  }

  return { orgs, orphanOrgLabels: [...orphanSet] };
}

export async function mockUpdateOrgCode(orgId: number, newCode: string): Promise<OrgsResponse> {
  await delay(150);
  const cleaned = newCode.trim().toLowerCase();
  const orgSeeds = loadMockOrgs();
  const duplicate = orgSeeds.find((o) => o.id !== orgId && o.code.toLowerCase() === cleaned);
  if (duplicate) {
    throw new Error(`Code "${cleaned}" is already used by ${duplicate.name}.`);
  }
  const updated = orgSeeds.map((o) => (o.id === orgId ? { ...o, code: cleaned } : o));
  saveMockOrgs(updated);
  return mockGetOrgs();
}

export async function mockGetArticles(): Promise<AdminArticle[]> {
  await delay(150);
  const orgSeeds = loadMockOrgs();
  const validCodes = new Set(orgSeeds.map((o) => o.code.toLowerCase()));
  return MOCK_ARTICLE_SEEDS.map((seed) => computeArticleMeta(seed, validCodes));
}
