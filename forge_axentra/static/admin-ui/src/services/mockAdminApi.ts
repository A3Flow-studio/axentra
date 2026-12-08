import type {
  AdminOverview,
  ConfluenceSpace,
  JsmProject,
  SyncSummary,
  WizardConfig,
} from '../types/admin';

const STORAGE_KEY = 'axentra_admin_wizard_mock_v1';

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
