import type {
  AdminArticle,
  AdminOverview,
  AdminSettings,
  ArticleVisibility,
  ClientOrg,
  ConfluenceSpace,
  DashboardStats,
  DemoActionResult,
  JsmProject,
  OrgMember,
  OrgMembersResponse,
  OrgsResponse,
  PreviewArticleItem,
  PreviewSearchResponse,
  PreviewUserOption,
  SyncSummary,
  UnansweredQuestionGroup,
  WizardConfig,
} from '../types/admin';
import { canOrgReadArticle } from '../utils/audienceFilter';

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
    confluenceUrl: `https://example.atlassian.net/wiki/spaces/KB/pages/${seed.confluencePageId}`,
  };
}

export async function mockGetOrgs(): Promise<OrgsResponse> {
  await delay(150);
  const orgSeeds = loadMockOrgs();
  const validCodes = new Set(orgSeeds.map((o) => o.code.toLowerCase()));

  const orgs: ClientOrg[] = orgSeeds.map((org) => {
    const visibleArticleCount = MOCK_ARTICLE_SEEDS.filter((article) =>
      canOrgReadArticle(article.rawLabels, org.code)
    ).length;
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

  return { orgs, orphanOrgLabels: [...orphanSet], previewUsers: MOCK_PREVIEW_USERS };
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

// Sample members live in memory only; the preview mode is not connected to any backend.
const mockMembers = new Map<number, OrgMember[]>();

export async function mockGetOrgMembers(orgId: number): Promise<OrgMembersResponse> {
  return { members: [...(mockMembers.get(orgId) ?? [])] };
}

export async function mockAddOrgMember(
  orgId: number,
  email: string,
  name: string
): Promise<OrgMembersResponse> {
  const others = (mockMembers.get(orgId) ?? []).filter((m) => m.email !== email);
  mockMembers.set(orgId, [...others, { userId: Date.now(), email, name, source: 'manual' }]);
  return mockGetOrgMembers(orgId);
}

export async function mockRemoveOrgMember(
  orgId: number,
  userId: number
): Promise<OrgMembersResponse> {
  mockMembers.set(
    orgId,
    (mockMembers.get(orgId) ?? []).filter((m) => m.userId !== userId)
  );
  return mockGetOrgMembers(orgId);
}

export async function mockGetArticles(): Promise<AdminArticle[]> {
  await delay(150);
  const orgSeeds = loadMockOrgs();
  const validCodes = new Set(orgSeeds.map((o) => o.code.toLowerCase()));
  return MOCK_ARTICLE_SEEDS.map((seed) => computeArticleMeta(seed, validCodes));
}

const MOCK_ARTICLE_BODIES: Record<number, { excerpt: string; bodyText: string }> = {
  101: {
    excerpt: 'Langkah cepat melakukan reset password atau meminta link masuk baru di portal.',
    bodyText:
      'Buka halaman login portal, masukkan email kantor Anda, lalu klik Send magic link. Tautan berlaku 15 menit dan hanya dapat dipakai sekali.',
  },
  102: {
    excerpt: 'Dokumentasi autentikasi token, rate limit, dan contoh payload API v2 untuk seluruh klien.',
    bodyText:
      'Gunakan Bearer token pada header Authorization. Endpoint v2 mendukung JSON UTF-8 dengan batas 120 request per menit.',
  },
  103: {
    excerpt: 'Panduan instalasi profil WireGuard dan gateway VPN khusus karyawan PT Alfa.',
    bodyText:
      'Unduh profil vpn-alfa.conf dari IT Alfa, arahkan endpoint ke vpn.alfa.internal:51820, lalu aktifkan MFA sebelum terhubung.',
  },
  104: {
    excerpt: 'Jadwal pemeliharaan rutin sistem PT Beta setiap hari Minggu pukul 01.00–03.00 WIB.',
    bodyText:
      'Selama jendela maintenance, sinkronisasi ERP PT Beta dijeda sementara. Hubungi tim support JSM jika ada kebutuhan darurat.',
  },
  105: {
    excerpt: 'Rincian SLA prioritas tinggi dan jalur eskalasi khusus kontrak PT Gamma.',
    bodyText:
      'Tiket severity-1 dari PT Gamma ditargetkan mendapat respons pertama dalam 15 menit dengan eskalasi langsung ke on-call engineer.',
  },
  106: {
    excerpt: 'Prosedur integrasi inventaris gudang bersama antara PT Alfa dan PT Beta.',
    bodyText:
      'Webhook stok dikirim setiap 5 menit ke endpoint gudang bersama. Pastikan header X-Partner-Org sesuai kode organisasi masing-masing.',
  },
};

export const MOCK_PREVIEW_USERS: PreviewUserOption[] = [
  { id: 1, name: 'Bima (PT Alfa)', email: 'bima@alfa.example', orgCodes: ['alfa'] },
  { id: 2, name: 'Cici (PT Beta)', email: 'cici@beta.example', orgCodes: ['beta'] },
  { id: 3, name: 'Dodi (PT Gamma)', email: 'dodi@gamma.example', orgCodes: ['gamma'] },
  {
    id: 4,
    name: 'Rina (Multi-org: Alfa + Beta)',
    email: 'rina@partner.example',
    orgCodes: ['alfa', 'beta'],
  },
];

/**
 * Single audience-filtering predicate mirroring backend audienceFilter.service.js:
 * - aud-internal always denies
 * - aud-all OR any aud-org-<code in orgCodes> allows
 * - unlabeled defaults to deny
 */
function filterArticlesByAudience(
  orgCodes: string[],
  searchQuery: string
): PreviewArticleItem[] {
  const allowedCodes = new Set(orgCodes.map((c) => c.toLowerCase()));
  const q = searchQuery.trim().toLowerCase();

  return MOCK_ARTICLE_SEEDS.filter((article) => {
    const labels = article.rawLabels.map((l) => l.toLowerCase());
    if (labels.includes('aud-internal')) return false;

    const isPublic = labels.includes('aud-all');
    const matchedOrgs = labels
      .filter((l) => l.startsWith('aud-org-'))
      .map((l) => l.slice('aud-org-'.length))
      .filter((code) => allowedCodes.has(code));

    if (!isPublic && matchedOrgs.length === 0) return false;

    if (!q) return true;
    const body = MOCK_ARTICLE_BODIES[article.id]?.bodyText || '';
    return article.title.toLowerCase().includes(q) || body.toLowerCase().includes(q);
  }).map((article) => {
    const labels = article.rawLabels.map((l) => l.toLowerCase());
    const matchedOrgCodes = labels
      .filter((l) => l.startsWith('aud-org-'))
      .map((l) => l.slice('aud-org-'.length))
      .filter((code) => allowedCodes.has(code));

    const content = MOCK_ARTICLE_BODIES[article.id] || {
      excerpt: 'Article content preview.',
      bodyText: 'Article content preview.',
    };

    return {
      id: article.id,
      title: article.title,
      excerpt: content.excerpt,
      bodyText: content.bodyText,
      audienceBadge: matchedOrgCodes.length > 0 ? 'org' : 'all',
      matchedOrgCodes,
      updatedAt: article.syncedAt,
    };
  });
}

export async function mockPreviewSearch(
  orgCodes: string[],
  q: string
): Promise<PreviewSearchResponse> {
  await delay(140);
  return {
    orgCodes,
    query: q,
    articles: filterArticlesByAudience(orgCodes, q),
  };
}

const MOCK_UNANSWERED_QUESTIONS: UnansweredQuestionGroup[] = [
  {
    id: 'q-1',
    normalizedQuestion: 'How to configure SSO / SAML login for new employees?',
    sampleQuestions: [
      'Bagaimana cara mengaktifkan SSO SAML untuk karyawan baru?',
      'Does the portal support Okta SSO login?',
    ],
    count: 7,
    orgs: ['PT Alfa', 'PT Beta'],
    lastAskedAt: '2026-12-08T05:10:00Z',
    createArticleUrl:
      'https://example.atlassian.net/wiki/create-content/page?title=SSO%20and%20SAML%20Login%20Guide',
  },
  {
    id: 'q-2',
    normalizedQuestion: 'How to whitelist static IP addresses for webhook delivery?',
    sampleQuestions: [
      'Daftar IP statis mana yang harus di-whitelist untuk webhook?',
      'Webhook IP allowlist for production',
    ],
    count: 5,
    orgs: ['PT Alfa'],
    lastAskedAt: '2026-12-08T02:45:00Z',
    createArticleUrl:
      'https://example.atlassian.net/wiki/create-content/page?title=Webhook%20IP%20Allowlist',
  },
  {
    id: 'q-3',
    normalizedQuestion: 'Where can we download monthly SLA & uptime reports?',
    sampleQuestions: ['Cara unduh laporan SLA bulanan untuk audit?'],
    count: 3,
    orgs: ['PT Gamma'],
    lastAskedAt: '2026-12-07T14:20:00Z',
    createArticleUrl:
      'https://example.atlassian.net/wiki/create-content/page?title=Monthly%20SLA%20and%20Uptime%20Reports',
  },
  {
    id: 'q-4',
    normalizedQuestion: 'How to rotate API keys without downtime?',
    sampleQuestions: ['Prosedur rotasi API key v2 tanpa memutus integrasi'],
    count: 2,
    orgs: ['PT Beta', 'PT Gamma'],
    lastAskedAt: '2026-12-06T09:15:00Z',
    createArticleUrl:
      'https://example.atlassian.net/wiki/create-content/page?title=Zero-Downtime%20API%20Key%20Rotation',
  },
];

export async function mockGetUnansweredQuestions(): Promise<UnansweredQuestionGroup[]> {
  await delay(150);
  return MOCK_UNANSWERED_QUESTIONS;
}

const SETTINGS_STORAGE_KEY = 'axentra_admin_settings_mock_v1';

const DEFAULT_SETTINGS: AdminSettings = {
  assistantEnabled: true,
  defaultLanguage: 'en',
  dailyAiLimit: 200,
  demoDataLoaded: true,
  lastSyncAt: '2026-12-08T03:30:00Z',
};

function loadMockSettings(): AdminSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (raw) {
      return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<AdminSettings>) };
    }
  } catch {
    // Ignore storage errors
  }
  return { ...DEFAULT_SETTINGS };
}

function saveMockSettings(settings: AdminSettings): void {
  try {
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage errors
  }
}

export async function mockGetDashboardStats(): Promise<DashboardStats> {
  await delay(160);
  const orgSeeds = loadMockOrgs();
  const validCodes = new Set(orgSeeds.map((o) => o.code.toLowerCase()));
  const unlabeled = MOCK_ARTICLE_SEEDS.filter(
    (s) => computeArticleMeta(s, validCodes).visibility === 'hidden_unlabeled'
  ).length;

  return {
    questionsLast7Days: 142,
    answeredRatePct: 84,
    requestsCreated7Days: 19,
    unlabeledArticlesCount: unlabeled,
    topArticlesByOrg: [
      { id: 103, title: 'Konfigurasi VPN kantor Alfa', orgName: 'PT Alfa', orgCode: 'alfa', views: 64, helpfulRate: 94 },
      { id: 104, title: 'Jadwal maintenance Beta', orgName: 'PT Beta', orgCode: 'beta', views: 41, helpfulRate: 89 },
      { id: 105, title: 'Perjanjian layanan khusus Gamma', orgName: 'PT Gamma', orgCode: 'gamma', views: 28, helpfulRate: 92 },
      { id: 101, title: 'Cara reset password', orgName: 'All Organizations', orgCode: 'all', views: 87, helpfulRate: 97 },
    ],
    dailyActivity: [
      { day: 'Wed', date: '2026-12-02', questions: 18, answeredByAi: 15, jsmRequests: 2 },
      { day: 'Thu', date: '2026-12-03', questions: 24, answeredByAi: 20, jsmRequests: 3 },
      { day: 'Fri', date: '2026-12-04', questions: 21, answeredByAi: 18, jsmRequests: 3 },
      { day: 'Sat', date: '2026-12-05', questions: 27, answeredByAi: 23, jsmRequests: 4 },
      { day: 'Sun', date: '2026-12-06', questions: 23, answeredByAi: 19, jsmRequests: 3 },
      { day: 'Mon', date: '2026-12-07', questions: 14, answeredByAi: 11, jsmRequests: 2 },
      { day: 'Tue', date: '2026-12-08', questions: 15, answeredByAi: 13, jsmRequests: 2 },
    ],
  };
}

export async function mockGetAdminSettings(): Promise<AdminSettings> {
  await delay(140);
  return loadMockSettings();
}

export async function mockUpdateAdminSettings(
  partial: Partial<AdminSettings>
): Promise<AdminSettings> {
  await delay(180);
  const next: AdminSettings = { ...loadMockSettings(), ...partial };
  saveMockSettings(next);
  return next;
}

export async function mockLoadDemoData(): Promise<DemoActionResult> {
  await delay(450);
  const current = loadMockSettings();
  saveMockSettings({ ...current, demoDataLoaded: true, lastSyncAt: new Date().toISOString() });
  return {
    action: 'loaded',
    orgsAffected: 3,
    articlesAffected: 8,
    message: 'Loaded 3 demo organizations (Alfa, Beta, Gamma) and 8 labeled articles.',
  };
}

export async function mockClearDemoData(): Promise<DemoActionResult> {
  await delay(400);
  const current = loadMockSettings();
  saveMockSettings({ ...current, demoDataLoaded: false });
  return {
    action: 'cleared',
    orgsAffected: 3,
    articlesAffected: 8,
    message: 'Cleared all sample organizations and pages. Real customer data was not touched.',
  };
}
