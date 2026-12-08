import { useEffect, useState } from 'react';
import { WizardSection } from './features/wizard/WizardSection';
import { OrgsSection } from './features/orgs/OrgsSection';
import { ArticlesSection } from './features/articles/ArticlesSection';
import { PreviewSection } from './features/preview/PreviewSection';
import { QuestionsSection } from './features/questions/QuestionsSection';
import { DashboardSection } from './features/dashboard/DashboardSection';
import { SettingsSection } from './features/settings/SettingsSection';
import { fetchAdminOverview } from './services/forgeRemote';
import type { AdminOverview, AdminTab, DataSourceMode } from './types/admin';

const TABS: { key: AdminTab; label: string }[] = [
  { key: 'wizard', label: 'Setup Wizard' },
  { key: 'orgs', label: 'Organizations' },
  { key: 'articles', label: 'Articles' },
  { key: 'preview', label: 'View as Client' },
  { key: 'questions', label: 'Unanswered' },
  { key: 'dashboard', label: 'Dashboard' },
  { key: 'settings', label: 'Settings' },
];

export function App() {
  const [tab, setTab] = useState<AdminTab>('wizard');
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [source, setSource] = useState<DataSourceMode>('mock');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetchAdminOverview()
      .then((result) => {
        if (!active) return;
        setOverview(result.data);
        setSource(result.source);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        <header className="mb-6 space-y-4 border-b border-slate-200 pb-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-xl font-semibold tracking-tight text-slate-900">
                Axentra Admin Console
              </h1>
              {overview ? (
                <p className="mt-0.5 text-xs text-slate-600">{overview.message}</p>
              ) : null}
            </div>
            <span
              className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-medium ring-1 ${
                source === 'remote'
                  ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                  : 'bg-amber-50 text-amber-800 ring-amber-200'
              }`}
            >
              {source === 'remote' ? 'Connected: Forge Remote' : 'Mode: Mock Data'}
            </span>
          </div>

          <nav aria-label="Admin sections" className="flex flex-wrap gap-2">
            {TABS.map(({ key, label }) => (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                aria-current={tab === key ? 'page' : undefined}
                className={`min-h-10 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 ${
                  tab === key
                    ? 'bg-blue-600 text-white'
                    : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-100'
                }`}
              >
                {label}
              </button>
            ))}
          </nav>
        </header>

        <main>
          {loading || !overview ? (
            <div role="status" aria-live="polite" className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
              Loading Axentra Admin Console…
            </div>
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
              {tab === 'dashboard' && <DashboardSection />}
              {tab === 'settings' && <SettingsSection />}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
