import { useEffect, useState, type ComponentType } from 'react';
import { WizardSection } from './features/wizard/WizardSection';
import { OrgsSection } from './features/orgs/OrgsSection';
import { ArticlesSection } from './features/articles/ArticlesSection';
import { PreviewSection } from './features/preview/PreviewSection';
import { QuestionsSection } from './features/questions/QuestionsSection';
import { DashboardSection } from './features/dashboard/DashboardSection';
import { SettingsSection } from './features/settings/SettingsSection';
import { Button } from './components/ui/Button';
import { SkeletonList } from './components/ui/Skeleton';
import {
  BrandMark,
  IconBarChart,
  IconBuilding,
  IconEye,
  IconFileText,
  IconHelpCircle,
  IconRefresh,
  IconSettings,
  IconWizard,
} from './components/ui/Icons';
import { fetchAdminOverview, triggerInitialSync } from './services/forgeRemote';
import type { AdminOverview, AdminTab, DataSourceMode } from './types/admin';

interface NavItem {
  key: AdminTab;
  label: string;
  Icon: ComponentType<{ size?: number; className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { key: 'wizard', label: 'Setup Wizard', Icon: IconWizard },
  { key: 'orgs', label: 'Organizations', Icon: IconBuilding },
  { key: 'articles', label: 'Article Audiences', Icon: IconFileText },
  { key: 'preview', label: 'Audience Preview', Icon: IconEye },
  { key: 'questions', label: 'Unanswered', Icon: IconHelpCircle },
  { key: 'dashboard', label: 'Dashboard', Icon: IconBarChart },
  { key: 'settings', label: 'Settings', Icon: IconSettings },
];

export function App() {
  const [tab, setTab] = useState<AdminTab>('wizard');
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [source, setSource] = useState<DataSourceMode>('mock');
  const [loading, setLoading] = useState(true);
  const [quickSyncing, setQuickSyncing] = useState(false);

  useEffect(() => {
    let active = true;
    fetchAdminOverview()
      .then((result) => {
        if (!active) return;
        setOverview(result.data);
        setSource(result.source);
        setTab(result.data.setupCompleted ? 'dashboard' : 'wizard');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleQuickSync() {
    setQuickSyncing(true);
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
      setQuickSyncing(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F4F7FB] text-[#101C36]">
      {/* Unified Top Bar + Horizontal Icon Tabs (no double-sidebar inside Confluence) */}
      <header className="sticky top-0 z-20 border-b border-[#DCE3EF] bg-white/95 backdrop-blur-xs">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3 py-3">
            <div className="flex flex-wrap items-center gap-3">
              <BrandMark size={28} />
              <div className="flex items-center gap-2">
                <span className="text-[15px] font-bold tracking-[-0.02em] text-[#101C36]">
                  Axentra
                </span>
                <span className="rounded-[4px] bg-[#F4F7FB] px-2 py-0.5 text-[11px] font-semibold text-[#5B6784] ring-1 ring-[#DCE3EF]">
                  Admin Console
                </span>
              </div>
              {overview && (
                <span className="hidden items-center gap-1.5 border-l border-[#DCE3EF] pl-3 font-mono text-xs text-[#5B6784] md:inline-flex">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#37C9D0]" aria-hidden="true" />
                  /portal/{overview.config.slug}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2.5">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ${
                  source === 'remote'
                    ? 'bg-emerald-50 text-emerald-800 ring-emerald-200'
                    : 'bg-[#F4F7FB] text-[#5B6784] ring-[#DCE3EF]'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`h-1.5 w-1.5 rounded-full ${
                    source === 'remote' ? 'bg-emerald-500' : 'bg-[#37C9D0]'
                  }`}
                />
                {source === 'remote' ? 'Forge Remote Live' : 'Mock Preview'}
              </span>

              <Button
                variant="secondary"
                size="sm"
                disabled={quickSyncing}
                onClick={() => void handleQuickSync()}
              >
                <IconRefresh size={14} className={quickSyncing ? 'animate-spin' : ''} />
                <span>{quickSyncing ? 'Syncing…' : 'Sync now'}</span>
              </Button>
            </div>
          </div>

          <nav
            aria-label="Admin sections"
            className="-mb-px flex gap-1 overflow-x-auto pt-0.5"
          >
            {NAV_ITEMS.map(({ key, label, Icon }) => {
              const active = tab === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setTab(key)}
                  aria-current={active ? 'page' : undefined}
                  className={`inline-flex min-h-10 shrink-0 items-center gap-1.5 border-b-2 px-3 py-2 text-xs font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB] sm:text-[13px] ${
                    active
                      ? 'border-[#315CEB] text-[#315CEB]'
                      : 'border-transparent text-[#5B6784] hover:border-[#DCE3EF] hover:text-[#101C36]'
                  }`}
                >
                  <Icon
                    size={15}
                    className={active ? 'text-[#315CEB]' : 'text-[#5B6784]'}
                  />
                  <span>{label}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Full-Width Single-Column Content Canvas */}
      <main className="mx-auto max-w-6xl px-4 py-7 sm:px-6">
        {loading || !overview ? (
          <SkeletonList rows={4} />
        ) : (
          <>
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
            {tab === 'orgs' && <OrgsSection />}
            {tab === 'articles' && <ArticlesSection />}
            {tab === 'preview' && <PreviewSection />}
            {tab === 'questions' && <QuestionsSection />}
            {tab === 'dashboard' && <DashboardSection onNavigate={setTab} />}
            {tab === 'settings' && (
              <SettingsSection
                onSyncCompleted={(summary) =>
                  setOverview((prev) =>
                    prev
                      ? { ...prev, lastSyncAt: summary.syncedAt, lastSyncSummary: summary }
                      : prev
                  )
                }
              />
            )}
          </>
        )}
      </main>
    </div>
  );
}
