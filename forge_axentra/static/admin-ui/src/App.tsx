import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { Button } from './components/ui/Button';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { BrandMark, IconAlert, IconCheck, IconCheckCircle, IconCopy, IconGlobe, IconRefresh, IconSettings } from './components/ui/Icons';
import { InlineConfirmBar } from './components/ui/InlineConfirmBar';
import { SkeletonList } from './components/ui/Skeleton';
import {
  fetchAdminArticles,
  fetchAdminOrgs,
  fetchAdminOverview,
  fetchUnansweredQuestions,
  triggerInitialSync,
} from './services/forgeRemote';
import type {
  AdminNavigateFn,
  AdminNavigateOptions,
  AdminOverview,
  AdminTab,
  DataSourceMode,
  NavBadgeCounts,
  SyncSummary,
} from './types/admin';
import { getFriendlyErrorMessage } from './utils/friendlyError';
import { stripTrailingSlashes } from './utils/urlSafety';

const OverviewPage = lazy(() =>
  import('./features/overview/OverviewPage').then((m) => ({ default: m.OverviewPage }))
);
const KnowledgeBasePage = lazy(() =>
  import('./features/kb/KnowledgeBasePage').then((m) => ({ default: m.KnowledgeBasePage }))
);
const AudiencePage = lazy(() =>
  import('./features/audience/AudiencePage').then((m) => ({ default: m.AudiencePage }))
);
const QuestionsPage = lazy(() =>
  import('./features/questions/QuestionsPage').then((m) => ({ default: m.QuestionsPage }))
);
const WizardSection = lazy(() =>
  import('./features/wizard/WizardSection').then((m) => ({ default: m.WizardSection }))
);
const SettingsSection = lazy(() =>
  import('./features/settings/SettingsSection').then((m) => ({ default: m.SettingsSection }))
);

const PRIMARY_TABS: { key: Extract<AdminTab, 'overview' | 'kb' | 'audience' | 'questions'>; label: string }[] = [
  { key: 'overview', label: 'Overview' },
  { key: 'kb', label: 'Knowledge base' },
  { key: 'audience', label: 'Audience' },
  { key: 'questions', label: 'Questions' },
];

const TAB_LABELS: Record<AdminTab, string> = {
  overview: 'Overview',
  kb: 'Knowledge base',
  audience: 'Audience',
  questions: 'Questions',
  settings: 'Settings',
  wizard: 'Setup wizard',
};

const VALID_TABS = new Set<AdminTab>(['overview', 'kb', 'audience', 'questions', 'settings', 'wizard']);

function deriveInitials(label?: string): string {
  const words = (label || '').trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  if (words.length === 1 && words[0].length >= 2) {
    return words[0].slice(0, 2).toUpperCase();
  }
  return 'AX';
}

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
  const wizardDirtyRef = useRef(false);
  const [pendingNav, setPendingNav] = useState<{
    nextTab: AdminTab;
    options?: AdminNavigateOptions;
    source: 'settings' | 'wizard';
  } | null>(null);

  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [source, setSource] = useState<DataSourceMode>('mock');
  const [loading, setLoading] = useState(true);
  const [remoteError, setRemoteError] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [syncSuccess, setSyncSuccess] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [syncVersion, setSyncVersion] = useState(0);
  const [navCounts, setNavCounts] = useState<NavBadgeCounts | null>(null);
  const [copiedPortalUrl, setCopiedPortalUrl] = useState(false);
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
        if (result.data.lastSyncSummary) {
          const summary = result.data.lastSyncSummary;
          setNavCounts((prev) =>
            prev ?? {
              kbAttention: summary.unlabeledCount,
              orgs: summary.orgsFound,
              questions: 0,
            }
          );
        }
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
    if (!overview || tab === 'overview') return;
    let active = true;
    Promise.allSettled([fetchAdminArticles(), fetchAdminOrgs(), fetchUnansweredQuestions()]).then(
      ([articlesRes, orgsRes, questionsRes]) => {
        if (!active) return;
        setNavCounts((prev) => ({
          kbAttention:
            articlesRes.status === 'fulfilled'
              ? articlesRes.value.data.filter(
                  (a) => a.visibility === 'hidden_unlabeled' || a.visibility === 'hidden_unmatched'
                ).length
              : (prev?.kbAttention ?? 0),
          orgs:
            orgsRes.status === 'fulfilled'
              ? orgsRes.value.data.orgs.length
              : (prev?.orgs ?? 0),
          questions:
            questionsRes.status === 'fulfilled'
              ? questionsRes.value.data.length
              : (prev?.questions ?? 0),
        }));
      }
    );
    return () => {
      active = false;
    };
  }, [Boolean(overview), tab, syncVersion]);

  useEffect(() => {
    if (!copiedPortalUrl) return;
    const timer = window.setTimeout(() => setCopiedPortalUrl(false), 1800);
    return () => window.clearTimeout(timer);
  }, [copiedPortalUrl]);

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
      setSyncSuccess(null);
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
      if (overview && !overview.setupCompleted && nextTab !== 'wizard') {
        return;
      }
      if (tab === 'settings' && nextTab !== 'settings' && settingsDirtyRef.current) {
        setPendingNav({ nextTab, options, source: 'settings' });
        return;
      }
      if (tab === 'wizard' && nextTab !== 'wizard' && wizardDirtyRef.current) {
        setPendingNav({ nextTab, options, source: 'wizard' });
        return;
      }
      commitNavigate(nextTab, options);
    },
    [commitNavigate, overview, tab]
  );

  const handleSettingsDirtyChange = useCallback((dirty: boolean) => {
    settingsDirtyRef.current = dirty;
  }, []);

  const handleWizardDirtyChange = useCallback((dirty: boolean) => {
    wizardDirtyRef.current = dirty;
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
  const navLocked = Boolean(overview && !overview.setupCompleted);
  const rawPortalBase = import.meta.env.VITE_PORTAL_BASE_URL || 'https://axentra-rose.vercel.app';
  const portalUrl = overview
    ? `${stripTrailingSlashes(rawPortalBase)}/portal/${encodeURIComponent(overview.config.slug)}`
    : '';
  const workspaceInitials = deriveInitials(overview?.config.portalTitle);

  async function handleCopyPortalUrl() {
    if (!portalUrl) return;
    try {
      await navigator.clipboard.writeText(portalUrl);
      setCopiedPortalUrl(true);
    } catch {
      setCopiedPortalUrl(false);
    }
  }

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
        <div className="mx-auto w-full max-w-[1280px] px-4 pt-3.5 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 flex-wrap items-center gap-2.5">
              <BrandMark size={26} />
              <span className="text-base font-bold tracking-tight text-ax-text">Axentra</span>
              <span className="rounded-full bg-ax-accent-subtle px-2.5 py-0.5 text-[11px] font-medium text-ax-info-text">
                Admin Console
              </span>
              {tab === 'wizard' && (
                <span className="rounded-full bg-ax-warning-bg px-2.5 py-0.5 text-[11px] font-medium text-ax-warning-text">
                  Setup
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              {overview && (
                <div className="hidden items-center gap-1.5 rounded-lg border border-ax-border bg-ax-subtle px-2.5 py-1 text-xs text-ax-text-subtle sm:inline-flex">
                  <IconGlobe size={13} className="shrink-0 text-ax-text-subtlest" />
                  <code title={portalUrl} className="max-w-[180px] truncate font-mono text-ax-text">
                    /portal/{overview.config.slug}
                  </code>
                  <button
                    type="button"
                    onClick={() => void handleCopyPortalUrl()}
                    aria-label={copiedPortalUrl ? 'Portal URL copied' : 'Copy portal URL'}
                    title={copiedPortalUrl ? 'Copied' : 'Copy portal URL'}
                    className="inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded text-ax-text-subtlest transition-colors hover:bg-ax-hover hover:text-ax-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ax-accent"
                  >
                    {copiedPortalUrl ? (
                      <IconCheck size={12} className="text-ax-success-text" />
                    ) : (
                      <IconCopy size={12} />
                    )}
                  </button>
                </div>
              )}
              <Button
                variant={tab === 'settings' ? 'primary' : 'secondary'}
                size="sm"
                disabled={navLocked}
                title={navLocked ? 'Complete setup first' : undefined}
                onClick={() =>
                  handleNavigate(tab === 'settings' ? returnTab : 'settings')
                }
                aria-current={tab === 'settings' ? 'page' : undefined}
              >
                <IconSettings size={14} />
                <span>Settings</span>
              </Button>
              <span
                aria-hidden="true"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-ax-text text-xs font-semibold text-ax-surface"
              >
                {workspaceInitials}
              </span>
            </div>
          </div>

          {/* 4 Primary Navigation Tabs */}
          <nav
            aria-label="Axentra administration"
            className="mt-3 flex items-center gap-6 overflow-x-auto"
          >
            {PRIMARY_TABS.map(({ key, label }) => {
              const active = tab === key;
              const badgeCount =
                key === 'kb'
                  ? navCounts?.kbAttention ?? 0
                  : key === 'audience'
                    ? navCounts?.orgs ?? 0
                    : key === 'questions'
                      ? navCounts?.questions ?? 0
                      : 0;
              return (
                <button
                  key={key}
                  type="button"
                  disabled={navLocked}
                  title={navLocked ? 'Complete setup first' : undefined}
                  onClick={() => handleNavigate(key)}
                  aria-current={active ? 'page' : undefined}
                  className={`-mb-px inline-flex shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap border-b-2 pb-3 pt-1 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ax-accent disabled:cursor-not-allowed disabled:opacity-50 ${
                    active
                      ? 'border-ax-accent text-ax-accent'
                      : 'border-transparent text-ax-text-subtle hover:text-ax-text'
                  }`}
                >
                  <span>{label}</span>
                  {badgeCount > 0 && (
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[11px] font-semibold leading-none tabular-nums ${
                        key === 'kb'
                          ? 'bg-ax-warning-bg text-ax-warning-text'
                          : 'bg-ax-neutral-bg text-ax-text-subtle'
                      }`}
                    >
                      {badgeCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main id="main-content" className="mx-auto w-full max-w-[1280px] px-4 py-6 sm:px-6">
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
                className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-ax-warning-border bg-ax-warning-bg px-4 py-2.5 text-xs text-ax-warning-text"
              >
                <span className="flex items-center gap-2">
                  <IconAlert size={14} className="shrink-0" />
                  <span>
                    <strong className="font-semibold">Sample preview.</strong> Changes are saved in
                    this browser only and are not connected to Confluence or JSM.
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => handleNavigate('wizard')}
                  className="shrink-0 cursor-pointer font-semibold text-ax-warning-text hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ax-accent"
                >
                  Connect live data →
                </button>
              </div>
            )}
            {pendingNav && (
              <div className="mb-4">
                <InlineConfirmBar
                  title={
                    pendingNav.source === 'wizard'
                      ? 'Leave Setup wizard without saving?'
                      : 'Leave Settings without saving?'
                  }
                  message={
                    pendingNav.source === 'wizard'
                      ? 'You have unsaved changes in Setup wizard. Leaving now discards them.'
                      : 'You have unsaved changes in Settings. Leaving now discards them.'
                  }
                  confirmLabel="Discard & leave"
                  cancelLabel={pendingNav.source === 'wizard' ? 'Stay in Wizard' : 'Stay in Settings'}
                  confirmVariant="danger"
                  onConfirm={() => {
                    if (pendingNav.source === 'wizard') {
                      wizardDirtyRef.current = false;
                    } else {
                      settingsDirtyRef.current = false;
                    }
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
                className="mb-4 flex items-center justify-between gap-3 rounded-[6px] border border-ax-success-border bg-ax-success-bg px-4 py-3 text-xs text-ax-success-text"
              >
                <span className="flex items-center gap-2 font-medium">
                  <IconCheckCircle size={15} className="shrink-0" />
                  <span>{syncSuccess}</span>
                </span>
                <button
                  type="button"
                  className="min-h-6 shrink-0 cursor-pointer rounded-[4px] px-1 font-semibold underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ax-accent"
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
                  className="min-h-6 shrink-0 cursor-pointer rounded-[4px] px-1 font-semibold underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ax-accent"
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
                    syncing={syncing}
                    syncVersion={syncVersion}
                    onSyncNow={() => void handleSyncNow()}
                    onNavigate={handleNavigate}
                    onCountsChange={setNavCounts}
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
                  />
                )}

                {tab === 'questions' && <QuestionsPage syncVersion={syncVersion} />}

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
                    onDirtyChange={handleWizardDirtyChange}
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
