import { useEffect, useState } from 'react';
import { OverviewPage } from './features/overview/OverviewPage';
import { KnowledgeBasePage } from './features/kb/KnowledgeBasePage';
import { AudiencePage } from './features/audience/AudiencePage';
import { WizardSection } from './features/wizard/WizardSection';
import { SettingsSection } from './features/settings/SettingsSection';
import { Button } from './components/ui/Button';
import { BrandMark, IconSettings } from './components/ui/Icons';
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
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    let active = true;
    fetchAdminOverview()
      .then((result) => {
        if (!active) return;
        setOverview(result.data);
        setSource(result.source);
        setTab(result.data.setupCompleted ? 'overview' : 'wizard');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleSyncNow() {
    setSyncing(true);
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
    } finally {
      setSyncing(false);
    }
  }

  return (
    <div className="min-h-screen bg-white text-[#172B4D]">
      <div className="w-full max-w-[1200px] px-1 py-4 sm:px-2">
        {/* Minimal Native Confluence Application Header */}
        <header className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <BrandMark size={20} />
              <span className="text-base font-semibold text-[#172B4D]">Axentra</span>
              <span className="text-xs text-[#626F86]">Administration</span>
            </div>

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

          {/* 3 Primary Navigation Tabs */}
          <nav
            aria-label="Axentra administration"
            className="flex items-center gap-5 border-b border-[#DFE1E6]"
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
        </header>

        {/* Main Content */}
        <main className="py-6">
          {loading || !overview ? (
            <SkeletonList rows={4} />
          ) : (
            <>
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
    </div>
  );
}
