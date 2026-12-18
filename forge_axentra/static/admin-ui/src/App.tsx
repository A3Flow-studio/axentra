import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { Button } from './components/ui/Button';
import { BrandMark, IconAlert, IconRefresh, IconSettings } from './components/ui/Icons';
import { SkeletonList } from './components/ui/Skeleton';
import { fetchAdminOverview, triggerInitialSync } from './services/forgeRemote';
import type { AdminOverview, AdminTab, DataSourceMode, SyncSummary } from './types/admin';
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

export function App() {
  const [tab, setTab] = useState<AdminTab>('overview');
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [source, setSource] = useState<DataSourceMode>('mock');
  const [loading, setLoading] = useState(true);
  const [remoteError, setRemoteError] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);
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

  const loadOverview = useCallback(() => {
    const reqId = ++overviewReqIdRef.current;
    setLoading(true);
    setRemoteError(null);
    return fetchAdminOverview()
      .then((result) => {
        if (!mountedRef.current || reqId !== overviewReqIdRef.current) return;
        setOverview(result.data);
        setSource(result.source);
        setTab(result.data.setupCompleted ? 'overview' : 'wizard');
      })
      .catch((err) => {
        if (!mountedRef.current || reqId !== overviewReqIdRef.current) return;
        setRemoteError(getFriendlyErrorMessage(err, 'overview'));
      })
      .finally(() => {
        if (mountedRef.current && reqId === overviewReqIdRef.current) {
          setLoading(false);
        }
      });
  }, []);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  async function handleSyncNow(): Promise<SyncSummary | null> {
    if (syncing) return null;
    setSyncing(true);
    setSyncError(null);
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
      return data;
    } catch (err) {
      if (!mountedRef.current) return null;
      // Without this, a failed sync (timeout, expired token, sync already running) just stops the spinner.
      setSyncError(getFriendlyErrorMessage(err, 'sync'));
      return null;
    } finally {
      if (mountedRef.current) {
        setSyncing(false);
      }
    }
  }

  return (
    <div className="min-h-screen bg-ax-subtle text-ax-text">
      {/* Elevated Native Confluence Application Header (Zero Double Sidebar) */}
      <header className="border-b border-ax-border bg-ax-surface">
        <div className="w-full max-w-[1260px] px-4 pt-3.5 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <BrandMark size={26} />
              <span className="text-base font-semibold tracking-tight text-ax-text">Axentra</span>
              <span className="rounded-[4px] bg-ax-accent-subtle px-2 py-0.5 text-[11px] font-medium text-ax-accent">
                Admin Console
              </span>
            </div>

            <div className="flex items-center gap-2.5">
              {overview && (
                <code className="hidden rounded-[4px] border border-ax-border bg-ax-subtle px-2 py-1 font-mono text-[11px] text-ax-text-subtle sm:inline-block">
                  /portal/{overview.config.slug}
                </code>
              )}
              <Button
                variant={tab === 'settings' ? 'secondary' : 'subtle'}
                size="sm"
                onClick={() => setTab(tab === 'settings' ? 'overview' : 'settings')}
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
            className="mt-2.5 flex items-center gap-5"
          >
            {PRIMARY_TABS.map(({ key, label }) => {
              const active = tab === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setTab(key)}
                  aria-current={active ? 'page' : undefined}
                  className={`-mb-px border-b-2 pb-2.5 pt-1 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ax-accent ${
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
      <main className="w-full max-w-[1260px] px-4 py-5 sm:px-6">
        {loading ? (
          <SkeletonList rows={4} />
        ) : remoteError || !overview ? (
          <div
            role="alert"
            className="mx-auto max-w-2xl rounded-[6px] border border-ax-danger-border bg-ax-surface p-6 shadow-[0_1px_2px_rgba(9,30,66,0.04)]"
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
                  <Button variant="primary" size="sm" onClick={() => void loadOverview()}>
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
                className="mb-4 flex items-center gap-2 rounded-[4px] border border-ax-warning-border bg-ax-warning-bg px-3.5 py-2 text-xs text-ax-text"
              >
                <IconAlert size={14} className="shrink-0 text-ax-warning-text" />
                <span>
                  Sample preview mode — changes are stored locally in this browser and are not
                  connected to Confluence or JSM.
                </span>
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
                  className="shrink-0 font-semibold underline"
                  onClick={() => setSyncError(null)}
                >
                  Dismiss
                </button>
              </div>
            )}
            <Suspense fallback={<SkeletonList rows={4} />}>
              {tab === 'overview' && (
                <OverviewPage
                  overview={overview}
                  source={source}
                  syncing={syncing}
                  syncVersion={syncVersion}
                  onSyncNow={() => void handleSyncNow()}
                  onNavigate={setTab}
                />
              )}

              {tab === 'kb' && (
                <KnowledgeBasePage
                  overview={overview}
                  syncing={syncing}
                  syncVersion={syncVersion}
                  onSyncNow={() => void handleSyncNow()}
                  onNavigate={setTab}
                />
              )}

              {tab === 'audience' && (
                <AudiencePage
                  portalSlug={overview.config.slug}
                  syncing={syncing}
                  syncVersion={syncVersion}
                  onSyncNow={() => void handleSyncNow()}
                  onNavigate={setTab}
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
                  onNavigate={setTab}
                />
              )}

              {tab === 'settings' && (
                <SettingsSection
                  syncing={syncing}
                  syncVersion={syncVersion}
                  onSyncNow={handleSyncNow}
                  onNavigate={setTab}
                />
              )}
            </Suspense>
          </>
        )}
      </main>
    </div>
  );
}
