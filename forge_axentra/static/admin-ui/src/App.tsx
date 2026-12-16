import { useCallback, useEffect, useState } from 'react';
import { OverviewPage } from './features/overview/OverviewPage';
import { KnowledgeBasePage } from './features/kb/KnowledgeBasePage';
import { AudiencePage } from './features/audience/AudiencePage';
import { WizardSection } from './features/wizard/WizardSection';
import { SettingsSection } from './features/settings/SettingsSection';
import { Button } from './components/ui/Button';
import { BrandMark, IconAlert, IconRefresh, IconSettings } from './components/ui/Icons';
import { SkeletonList } from './components/ui/Skeleton';
import { fetchAdminOverview, triggerInitialSync } from './services/forgeRemote';
import type { AdminOverview, AdminTab, DataSourceMode } from './types/admin';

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

  const loadOverview = useCallback(() => {
    setLoading(true);
    setRemoteError(null);
    return fetchAdminOverview()
      .then((result) => {
        setOverview(result.data);
        setSource(result.source);
        setTab(result.data.setupCompleted ? 'overview' : 'wizard');
      })
      .catch((err) => {
        setRemoteError(
          err instanceof Error
            ? err.message
            : 'Unable to reach Axentra backend over Forge Remote.'
        );
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  async function handleSyncNow() {
    setSyncing(true);
    setSyncError(null);
    try {
      const { data } = await triggerInitialSync();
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
    } catch (err) {
      // Without this, a failed sync (timeout, expired token, sync already running) just stops the spinner.
      setSyncError(
        err instanceof Error && err.message
          ? err.message
          : 'Synchronization failed. Try again in a moment.'
      );
    } finally {
      setSyncing(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F7F8F9] text-[#172B4D]">
      {/* Elevated Native Confluence Application Header (Zero Double Sidebar) */}
      <header className="border-b border-[#DFE1E6] bg-white">
        <div className="w-full max-w-[1260px] px-4 pt-3.5 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <BrandMark size={22} />
              <span className="text-base font-semibold tracking-tight text-[#172B4D]">Axentra</span>
              <span className="rounded-[4px] bg-[#E9F2FF] px-2 py-0.5 text-[11px] font-medium text-[#0C66E4]">
                Admin Console
              </span>
              <span className="inline-flex items-center gap-1.5 text-[11px] text-[#626F86]">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    source === 'remote' ? 'bg-[#1F845A]' : 'bg-[#CF9F02]'
                  }`}
                />
                {source === 'remote' ? 'Forge Remote' : 'Mock preview'}
              </span>
            </div>

            <div className="flex items-center gap-2.5">
              {overview && (
                <code className="hidden rounded-[4px] border border-[#DFE1E6] bg-[#F7F8F9] px-2 py-1 font-mono text-[11px] text-[#44546F] sm:inline-block">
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
                  className={`-mb-px border-b-2 pb-2.5 pt-1 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0C66E4] ${
                    active
                      ? 'border-[#0C66E4] text-[#0C66E4]'
                      : 'border-transparent text-[#44546F] hover:text-[#172B4D]'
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
            className="mx-auto max-w-2xl rounded-[8px] border border-[#FFD5D2] bg-white p-6 shadow-[0_1px_2px_rgba(9,30,66,0.04)]"
          >
            <div className="flex items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[6px] bg-[#FFECEB] text-[#AE2E24]">
                <IconAlert size={18} />
              </span>
              <div className="space-y-2">
                <h1 className="text-base font-semibold text-[#172B4D]">
                  Cannot connect to Axentra backend
                </h1>
                <p className="text-xs leading-relaxed text-[#44546F]">
                  {remoteError || 'The backend did not return workspace overview data.'}
                </p>
                <p className="text-xs text-[#626F86]">
                  If your backend is hosted on Render free tier, it may take up to 30 seconds to wake from sleep, or verify that{' '}
                  <code className="rounded bg-[#F7F8F9] px-1 py-0.5 font-mono text-[#172B4D]">FORGE_APP_ID</code> matches this app ID in Render environment variables.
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
            {syncError && (
              <div
                role="alert"
                className="mb-4 flex items-start justify-between gap-3 rounded-[8px] border border-[#FFD5D2] bg-[#FFECEB] px-4 py-3 text-xs text-[#AE2E24]"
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
            {tab === 'overview' && (
              <OverviewPage
                overview={overview}
                source={source}
                syncing={syncing}
                onSyncNow={() => void handleSyncNow()}
                onNavigate={setTab}
              />
            )}

            {tab === 'kb' && (
              <KnowledgeBasePage
                overview={overview}
                syncing={syncing}
                onSyncNow={() => void handleSyncNow()}
                onNavigate={setTab}
              />
            )}

            {tab === 'audience' && (
              <AudiencePage
                portalSlug={overview.config.slug}
                syncing={syncing}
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
                onSyncCompleted={(summary) =>
                  setOverview((prev) =>
                    prev
                      ? {
                          ...prev,
                          lastSyncAt: summary.syncedAt,
                          lastSyncSummary: summary,
                          setupCompleted: true,
                        }
                      : prev
                  )
                }
                onNavigate={setTab}
              />
            )}

            {tab === 'settings' && (
              <SettingsSection
                onSyncCompleted={(summary) =>
                  setOverview((prev) =>
                    prev
                      ? { ...prev, lastSyncAt: summary.syncedAt, lastSyncSummary: summary }
                      : prev
                  )
                }
                onNavigate={setTab}
              />
            )}
          </>
        )}
      </main>
    </div>
  );
}
