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
  group: 'Setup' | 'Knowledge & Scope' | 'Insights & System';
  Icon: ComponentType<{ size?: number; className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { key: 'wizard', label: 'Setup Wizard', group: 'Setup', Icon: IconWizard },
  { key: 'orgs', label: 'Organizations', group: 'Knowledge & Scope', Icon: IconBuilding },
  { key: 'articles', label: 'Article Audiences', group: 'Knowledge & Scope', Icon: IconFileText },
  { key: 'preview', label: 'Audience Preview', group: 'Knowledge & Scope', Icon: IconEye },
  { key: 'questions', label: 'Unanswered', group: 'Insights & System', Icon: IconHelpCircle },
  { key: 'dashboard', label: 'Dashboard', group: 'Insights & System', Icon: IconBarChart },
  { key: 'settings', label: 'Settings', group: 'Insights & System', Icon: IconSettings },
];

const NAV_GROUPS: NavItem['group'][] = ['Setup', 'Knowledge & Scope', 'Insights & System'];

export function App() {
  const [tab, setTab] = useState<AdminTab>('dashboard');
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
      {/* Sticky Enterprise Top Bar */}
      <header className="sticky top-0 z-20 border-b border-[#DCE3EF] bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <BrandMark size={28} />
            <div className="flex items-center gap-2">
              <span className="text-[15px] font-bold tracking-[-0.02em] text-[#101C36]">
                Axentra
              </span>
              <span className="rounded-[4px] bg-[#F4F7FB] px-2 py-0.5 text-[11px] font-semibold text-[#5B6784] ring-1 ring-[#DCE3EF]">
                Admin Console
              </span>
            </div>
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

        {/* Mobile / Narrow Screen Horizontal Navigation */}
        <nav
          aria-label="Admin sections mobile"
          className="flex gap-1 overflow-x-auto border-t border-[#DCE3EF]/70 px-4 py-2 lg:hidden"
        >
          {NAV_ITEMS.map(({ key, label, Icon }) => {
            const active = tab === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                aria-current={active ? 'page' : undefined}
                className={`inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-[6px] px-3 py-1.5 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB] ${
                  active
                    ? 'bg-[#315CEB] text-white'
                    : 'text-[#5B6784] hover:bg-[#F4F7FB] hover:text-[#101C36]'
                }`}
              >
                <Icon size={14} />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>
      </header>

      {/* Main Two-Column Enterprise Workspace */}
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-7 sm:px-6 lg:grid-cols-[232px_minmax(0,1fr)]">
        {/* Desktop Left Navigation Rail */}
        <aside className="hidden lg:block">
          <div className="sticky top-[76px] space-y-6">
            <nav aria-label="Admin navigation" className="space-y-5">
              {NAV_GROUPS.map((group) => (
                <div key={group} className="space-y-1">
                  <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-[#5B6784]">
                    {group}
                  </p>
                  {NAV_ITEMS.filter((item) => item.group === group).map(
                    ({ key, label, Icon }) => {
                      const active = tab === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setTab(key)}
                          aria-current={active ? 'page' : undefined}
                          className={`flex min-h-10 w-full items-center gap-2.5 rounded-[7px] px-3 py-2 text-left text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB] ${
                            active
                              ? 'bg-[#315CEB]/10 font-semibold text-[#315CEB]'
                              : 'text-[#5B6784] hover:bg-white hover:text-[#101C36]'
                          }`}
                        >
                          <Icon
                            size={16}
                            className={active ? 'text-[#315CEB]' : 'text-[#5B6784]'}
                          />
                          <span className="truncate">{label}</span>
                        </button>
                      );
                    }
                  )}
                </div>
              ))}
            </nav>

            {/* Compact Portal Status Card */}
            {overview && (
              <div className="rounded-[10px] border border-[#DCE3EF] bg-white p-4 shadow-[0_1px_2px_rgba(16,28,54,0.04)]">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#101C36]">Portal Slug</span>
                  <span className="h-2 w-2 rounded-full bg-[#37C9D0]" aria-hidden="true" />
                </div>
                <p className="mt-1 truncate font-mono text-xs text-[#315CEB]">
                  /portal/{overview.config.slug}
                </p>
                <p className="mt-2.5 border-t border-[#F4F7FB] pt-2.5 text-[11px] text-[#5B6784]">
                  Last sync:{' '}
                  {overview.lastSyncAt
                    ? new Date(overview.lastSyncAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })
                    : 'Not synced yet'}
                </p>
              </div>
            )}
          </div>
        </aside>

        {/* Primary View Canvas */}
        <main className="min-w-0">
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
              {tab === 'settings' && <SettingsSection onSyncCompleted={(summary) =>
                setOverview((prev) =>
                  prev ? { ...prev, lastSyncAt: summary.syncedAt, lastSyncSummary: summary } : prev
                )
              } />}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
