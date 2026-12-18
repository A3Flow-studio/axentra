import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { Button } from './components/ui/Button';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { BrandMark, IconAlert, IconCheckCircle, IconRefresh, IconSettings } from './components/ui/Icons';
import { InlineConfirmBar } from './components/ui/InlineConfirmBar';
import { SkeletonList } from './components/ui/Skeleton';
import { fetchAdminOverview, triggerInitialSync } from './services/forgeRemote';
import type {
  AdminNavigateFn,
  AdminNavigateOptions,
  AdminOverview,
  AdminTab,
  DataSourceMode,
  SyncSummary,
} from './types/admin';
import { getFriendlyErrorMessage } from './utils/friendlyError';

const OverviewPage = lazy(() =>
  import('./features/overview/OverviewPage').then((m) => ({ default: m.OverviewPage }))
);
const KnowledgeBasePage = lazy(() =>
  import('./features/kb/KnowledgeBasePage').then((m) => ({ default: m.KnowledgeBasePage }))
);
const AudiencePage = lazy(() =>
  import('./features/audience/AudiencePage').then((m) => ({ default: m.AudiencePage }))
);
const WizardSection = lazy(() =>
  import('./features/wizard/WizardSection').then((m) => ({ default: m.WizardSection }))
);
const SettingsSection = lazy(() =>
  import('./features/settings/SettingsSection').then((m) => ({ default: m.SettingsSection }))
);

const PRIMARY_TABS: { key: Extract<AdminTab, 'overview' | 'kb' | 'audience'>; label: string }[] = [
  { key: 'overview', label: 'Overview' },
  { key: 'kb', label: 'Knowledge base' },
  { key: 'audience', label: 'Audience' },
];

const TAB_LABELS: Record<AdminTab, string> = {
  overview: 'Overview',
  kb: 'Knowledge base',
  audience: 'Audience',
  settings: 'Settings',
  wizard: 'Setup wizard',
};

const VALID_TABS = new Set<AdminTab>(['overview', 'kb', 'audience', 'settings', 'wizard']);

function readTabFromHash(): AdminTab | null {
  if (typeof window === 'undefined') return null;
  const raw = window.location.hash.replace(/^#/, '');
  return VALID_TABS.has(raw as AdminTab) ? (raw as AdminTab) : null;
}

function syncTabToHash(nextTab: AdminTab): void {
  if (typeof window === 'undefined') return;
  try {
    window.history.replaceState(null, '', `#${nextTab}`);
  } catch {
    // Ignore history restriction inside sandboxed iframes
  }
}

export function App() {
  const [tab, setTab] = useState<AdminTab>('overview');
  const [navOptions, setNavOptions] = useState<AdminNavigateOptions | null>(null);
  const [navNonce, setNavNonce] = useState(0);
  const previousTabRef = useRef<AdminTab>('overview');
  const settingsDirtyRef = useRef(false);
  const [pendingNav, setPendingNav] = useState<{
    nextTab: AdminTab;
    options?: AdminNavigateOptions;
  } | null>(null);

  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [source, setSource] = useState<DataSourceMode>('mock');
  const [loading, setLoading] = useState(true);
  const [remoteError, setRemoteError] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [syncSuccess, setSyncSuccess] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [syncVersion, setSyncVersion] = useState(0);
  const mountedRef = useRef(true);
  const overviewReqIdRef = useRef(0);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      overviewReqIdRef.current += 1;
    };
  }, []);

  const loadOverview = useCallback((preserveCurrentTab = false) => {
    const reqId = ++overviewReqIdRef.current;
    if (!preserveCurrentTab) {
      setLoading(true);
    }
    setRemoteError(null);
    return fetchAdminOverview()
      .then((result) => {
        if (!mountedRef.current || reqId !== overviewReqIdRef.current) return;
        setOverview(result.data);
        setSource(result.source);
        if (!preserveCurrentTab) {
          const initialTab = result.data.setupCompleted
            ? (readTabFromHash() ?? 'overview')
            : 'wizard';
          if (initialTab === 'settings') {
            previousTabRef.current = 'overview';
          }
          setTab(initialTab);
          syncTabToHash(initialTab);
        }
      })
      .catch((err) => {
        if (!mountedRef.current || reqId !== overviewReqIdRef.current) return;
        if (!preserveCurrentTab) {
          setRemoteError(getFriendlyErrorMessage(err, 'overview'));
        }
      })
      .finally(() => {
        if (mountedRef.current && reqId === overviewReqIdRef.current && !preserveCurrentTab) {
          setLoading(false);
        }
      });
  }, []);

  useEffect(() => {
    void loadOverview(false);
  }, [loadOverview]);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.title = `${TAB_LABELS[tab]} — Axentra Admin`;
    }
  }, [tab]);

  useEffect(() => {
    if (!overview?.setupCompleted) return;
    function handleHashChange() {
      const target = readTabFromHash();
      if (target && target !== tab) {
        setPendingNav(null);
        setTab(target);
      }
    }
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, [overview?.setupCompleted, tab]);

  const commitNavigate = useCallback(
    (nextTab: AdminTab, options?: AdminNavigateOptions) => {
      if (nextTab === 'settings' && tab !== 'settings') {
        previousTabRef.current = tab;
      }
      setPendingNav(null);
      setNavOptions(options ?? null);
      if (options) {
        setNavNonce((n) => n + 1);
      }
      setTab(nextTab);
      syncTabToHash(nextTab);
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
    },
    [tab]
  );

  const handleNavigate: AdminNavigateFn = useCallback(
    (nextTab, options) => {
      if (tab === 'settings' && nextTab !== 'settings' && settingsDirtyRef.current) {
        setPendingNav({ nextTab, options });
        return;
      }
      commitNavigate(nextTab, options);
    },
    [commitNavigate, tab]
  );

  const handleSettingsDirtyChange = useCallback((dirty: boolean) => {
    settingsDirtyRef.current = dirty;
  }, []);

  async function handleSyncNow(): Promise<SyncSummary | null> {
    if (syncing) return null;
    setSyncing(true);
    setSyncError(null);
    setSyncSuccess(null);
    try {
      const { data } = await triggerInitialSync();
      if (!mountedRef.current) return null;
      setOverview((prev) =>
        prev
          ? {
              ...prev,
              lastSyncAt: data.syncedAt,
              lastSyncSummary: data,
              setupCompleted: true,
            }
          : prev
      );
      setSyncVersion((v) => v + 1);
      setSyncSuccess(
        `Synchronized ${data.articlesFound} pages and ${data.orgsFound} organizations.`
      );
      return data;
    } catch (err) {
      if (!mountedRef.current) return null;
      setSyncError(getFriendlyErrorMessage(err, 'sync'));
      return null;
    } finally {
      if (mountedRef.current) {
        setSyncing(false);
      }
    }
  }

  const returnTab = previousTabRef.current === 'settings' ? 'overview' : previousTabRef.current;
  const backToLabel = `Back to ${TAB_LABELS[returnTab].toLowerCase()}`;

  return (
    <div className="min-h-screen bg-ax-canvas text-ax-text">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-2 focus:z-50 focus:rounded-[4px] focus:bg-ax-surface focus:px-3 focus:py-1.5 focus:text-xs focus:font-semibold focus:text-ax-accent focus:ring-2 focus:ring-ax-accent"
      >
        Skip to main content
      </a>

      {/* Elevated Native Confluence Application Header (Zero Double Sidebar) */}
      <header className="border-b border-ax-border bg-ax-surface">
        <div className="mx-auto w-full max-w-[1260px] px-4 pt-3.5 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 flex-wrap items-center gap-2.5">
              <BrandMark size={26} />
              <span className="text-base font-semibold tracking-tight text-ax-text">Axentra</span>
              <span className="rounded-[4px] bg-ax-accent-subtle px-2 py-0.5 text-[11px] font-medium text-ax-info-text">
                Admin Console
              </span>
              {tab === 'wizard' && (
                <span className="rounded-[4px] bg-ax-warning-bg px-2 py-0.5 text-[11px] font-medium text-ax-warning-text">
                  Setup
                </span>
              )}
            </div>

            <div className="flex items-center gap-2.5">
              {overview && tab !== 'overview' && (
                <code
                  title={`/portal/${overview.config.slug}`}
                  className="hidden max-w-[180px] truncate rounded-[4px] border border-ax-border bg-ax-subtle px-2 py-1 font-mono text-[11px] text-ax-text-subtle sm:inline-block"
                >
                  /portal/{overview.config.slug}
                </code>
              )}
              <Button
                variant={tab === 'settings' ? 'secondary' : 'subtle'}
                size="sm"
                onClick={() =>
                  handleNavigate(tab === 'settings' ? returnTab : 'settings')
                }
                aria-current={tab === 'settings' ? 'page' : undefined}
              >
                <IconSettings size={14} />
                <span>Settings</span>
              </Button>
            </div>
          </div>

          {/* 3 Primary Navigation Tabs */}
          <nav
            aria-label="Axentra administration"
            className="mt-2.5 flex items-center gap-5 overflow-x-auto"
          >
            {PRIMARY_TABS.map(({ key, label }) => {
              const active = tab === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => handleNavigate(key)}
                  aria-current={active ? 'page' : undefined}
                  className={`-mb-px shrink-0 whitespace-nowrap border-b-2 pb-2.5 pt-1 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ax-accent ${
                    active
                      ? 'border-ax-accent text-ax-accent'
                      : 'border-transparent text-ax-text-subtle hover:text-ax-text'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main id="main-content" className="mx-auto w-full max-w-[1260px] px-4 py-5 sm:px-6">
        {loading ? (
          <>
            <h1 className="sr-only">Axentra Admin</h1>
            <SkeletonList rows={4} />
          </>
        ) : remoteError || !overview ? (
          <div
            role="alert"
            className="mx-auto max-w-2xl rounded-[6px] border border-ax-danger-border bg-ax-surface p-6"
          >
            <div className="flex items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[6px] bg-ax-danger-bg text-ax-danger-text">
                <IconAlert size={18} />
              </span>
              <div className="space-y-2">
                <h1 className="text-base font-semibold text-ax-text">
                  Unable to load workspace
                </h1>
                <p className="text-xs leading-relaxed text-ax-text-subtle">
                  {remoteError || 'Workspace overview data is currently unavailable.'}
                </p>
                <p className="text-xs text-ax-text-subtlest">
                  The service may be waking up or experiencing a temporary interruption. Wait a few seconds and try again.
                </p>
                <div className="pt-2">
                  <Button variant="primary" size="sm" onClick={() => void loadOverview(false)}>
                    <IconRefresh size={13} />
                    <span>Retry connection</span>
                  </Button>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <>
            {source === 'mock' && (
              <div
                role="status"
                aria-live="polite"
                className="mb-4 flex items-center gap-2 rounded-[6px] border border-ax-warning-border bg-ax-warning-bg px-3.5 py-2 text-xs text-ax-text"
              >
                <IconAlert size={14} className="shrink-0 text-ax-warning-text" />
                <span>
                  Sample preview mode — changes are stored locally in this browser and are not
                  connected to Confluence or JSM.
                </span>
              </div>
            )}
            {pendingNav && (
              <div className="mb-4">
                <InlineConfirmBar
                  title="Leave Settings without saving?"
                  message="You have unsaved changes in Settings. Leaving now discards them."
                  confirmLabel="Discard & leave"
                  cancelLabel="Stay in Settings"
                  confirmVariant="danger"
                  onConfirm={() => {
                    settingsDirtyRef.current = false;
                    commitNavigate(pendingNav.nextTab, pendingNav.options);
                  }}
                  onCancel={() => setPendingNav(null)}
                />
              </div>
            )}
            {syncSuccess && tab !== 'settings' && (
              <div
                role="status"
                aria-live="polite"
                className="mb-4 flex items-center justify-between gap-3 rounded-[6px] border border-ax-success-border bg-ax-success-bg px-4 py-2.5 text-xs text-ax-success-text"
              >
                <span className="flex items-center gap-2 font-medium">
                  <IconCheckCircle size={15} className="shrink-0" />
                  <span>{syncSuccess}</span>
                </span>
                <button
                  type="button"
                  className="min-h-6 shrink-0 rounded-[4px] px-1 font-semibold underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ax-accent"
                  onClick={() => setSyncSuccess(null)}
                >
                  Dismiss
                </button>
              </div>
            )}
            {syncError && (
              <div
                role="alert"
                className="mb-4 flex items-start justify-between gap-3 rounded-[6px] border border-ax-danger-border bg-ax-danger-bg px-4 py-3 text-xs text-ax-danger-text"
              >
                <span>
                  <strong className="font-semibold">Sync failed.</strong> {syncError}
                </span>
                <button
                  type="button"
                  className="min-h-6 shrink-0 rounded-[4px] px-1 font-semibold underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ax-accent"
                  onClick={() => setSyncError(null)}
                >
                  Dismiss
                </button>
              </div>
            )}
            <ErrorBoundary resetKey={tab}>
              <Suspense
                fallback={
                  <>
                    <h1 className="sr-only">Loading {TAB_LABELS[tab]}</h1>
                    <SkeletonList rows={4} />
                  </>
                }
              >
                {tab === 'overview' && (
                  <OverviewPage
                    overview={overview}
                    source={source}
                    syncing={syncing}
                    syncVersion={syncVersion}
                    onSyncNow={() => void handleSyncNow()}
                    onNavigate={handleNavigate}
                  />
                )}

                {tab === 'kb' && (
                  <KnowledgeBasePage
                    overview={overview}
                    syncing={syncing}
                    syncVersion={syncVersion}
                    initialNavOptions={navOptions}
                    navNonce={navNonce}
                    onSyncNow={() => void handleSyncNow()}
                    onNavigate={handleNavigate}
                  />
                )}

                {tab === 'audience' && (
                  <AudiencePage
                    portalSlug={overview.config.slug}
                    syncing={syncing}
                    syncVersion={syncVersion}
                    initialNavOptions={navOptions}
                    navNonce={navNonce}
                    onSyncNow={() => void handleSyncNow()}
                    onNavigate={handleNavigate}
                  />
                )}

                {tab === 'wizard' && (
                  <WizardSection
                    overview={overview}
                    onConfigUpdated={(nextConfig) =>
                      setOverview((prev) =>
                        prev
                          ? {
                              ...prev,
                              config: nextConfig,
                              setupCompleted: nextConfig.setupCompleted,
                            }
                          : prev
                      )
                    }
                    onSyncCompleted={(summary) => {
                      setOverview((prev) =>
                        prev
                          ? {
                              ...prev,
                              lastSyncAt: summary.syncedAt,
                              lastSyncSummary: summary,
                              setupCompleted: true,
                            }
                          : prev
                      );
                      setSyncVersion((v) => v + 1);
                    }}
                    onNavigate={handleNavigate}
                  />
                )}

                {tab === 'settings' && (
                  <SettingsSection
                    syncing={syncing}
                    syncVersion={syncVersion}
                    backLabel={backToLabel}
                    onSyncNow={handleSyncNow}
                    onNavigate={handleNavigate}
                    onBack={() => handleNavigate(returnTab)}
                    onDirtyChange={handleSettingsDirtyChange}
                    onDemoDataChanged={() => {
                      setSyncVersion((v) => v + 1);
                      void loadOverview(true);
                    }}
                  />
                )}
              </Suspense>
            </ErrorBoundary>
          </>
        )}
      </main>
    </div>
  );
}
