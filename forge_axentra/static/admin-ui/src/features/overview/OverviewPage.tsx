import { useCallback, useEffect, useRef, useState } from 'react';
import { AudienceBadge } from '../../components/ui/AudienceBadge';
import { Button } from '../../components/ui/Button';
import {
  IconAlert,
  IconArrowRight,
  IconBuilding,
  IconEye,
  IconFileText,
  IconRefresh,
  IconShield,
  IconSparkles,
  IconWizard,
} from '../../components/ui/Icons';
import { PageHeroBanner } from '../../components/ui/PageHeroBanner';
import { SkeletonList } from '../../components/ui/Skeleton';
import {
  fetchAdminArticles,
  fetchAdminOrgs,
  fetchDashboardStats,
  fetchUnansweredQuestions,
} from '../../services/forgeRemote';
import type {
  AdminArticle,
  AdminNavigateFn,
  AdminOverview,
  ClientOrg,
  DashboardStats,
  DataSourceMode,
  UnansweredQuestionGroup,
} from '../../types/admin';
import { getFriendlyErrorMessage } from '../../utils/friendlyError';
import { ActionQueueCard } from './ActionQueueCard';
import { PortalActivityChart } from './PortalActivityChart';
import { ReadinessDock } from './ReadinessDock';

interface OverviewPageProps {
  overview: AdminOverview;
  source: DataSourceMode;
  syncing: boolean;
  syncVersion?: number;
  onSyncNow: () => void;
  onNavigate: AdminNavigateFn;
}

export function OverviewPage({
  overview,
  source,
  syncing,
  syncVersion = 0,
  onSyncNow,
  onNavigate,
}: OverviewPageProps) {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [orgs, setOrgs] = useState<ClientOrg[]>([]);
  const [orphanLabels, setOrphanLabels] = useState<string[]>([]);
  const [articles, setArticles] = useState<AdminArticle[]>([]);
  const [questions, setQuestions] = useState<UnansweredQuestionGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const mountedRef = useRef(true);
  const loadReqIdRef = useRef(0);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      loadReqIdRef.current += 1;
    };
  }, []);

  const loadDashboard = useCallback(() => {
    const reqId = ++loadReqIdRef.current;
    setLoading(true);
    setLoadError(null);
    return Promise.all([
      fetchDashboardStats(),
      fetchAdminOrgs(),
      fetchAdminArticles(),
      fetchUnansweredQuestions(),
    ])
      .then(([statsRes, orgsRes, articlesRes, questionsRes]) => {
        if (!mountedRef.current || reqId !== loadReqIdRef.current) return;
        setStats(statsRes.data);
        setOrgs(orgsRes.data.orgs);
        setOrphanLabels(orgsRes.data.orphanOrgLabels);
        setArticles(articlesRes.data);
        setQuestions(questionsRes.data);
      })
      .catch((err) => {
        if (!mountedRef.current || reqId !== loadReqIdRef.current) return;
        setLoadError(getFriendlyErrorMessage(err, 'dashboard'));
      })
      .finally(() => {
        if (mountedRef.current && reqId === loadReqIdRef.current) {
          setLoading(false);
        }
      });
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard, syncVersion]);

  const selectedSpace = overview.spaces.find((s) => s.id === overview.config.kbSpaceId);
  const selectedProject = overview.jsmProjects.find((p) => p.key === overview.config.jsmProjectKey);
  const hasSynced = Boolean(overview.lastSyncAt);

  const visibleCount = articles.filter((a) => a.visibility === 'visible').length;
  const internalCount = articles.filter((a) => a.visibility === 'hidden_internal').length;
  const unlabeledCount = articles.filter((a) => a.visibility === 'hidden_unlabeled').length;
  const unmatchedCount = articles.filter((a) => a.visibility === 'hidden_unmatched').length;
  const totalArticles = articles.length;

  const visiblePct = totalArticles > 0 ? Math.round((visibleCount / totalArticles) * 100) : 0;
  const internalPct = totalArticles > 0 ? Math.round((internalCount / totalArticles) * 100) : 0;
  const unmatchedPct = totalArticles > 0 ? Math.round((unmatchedCount / totalArticles) * 100) : 0;
  const unlabeledPct =
    totalArticles > 0 && unlabeledCount > 0
      ? Math.max(0, 100 - visiblePct - internalPct - unmatchedPct)
      : 0;

  const totalMembers = orgs.reduce((sum, o) => sum + o.memberCount, 0);
  const answeredCount = stats
    ? Math.round((stats.questionsLast7Days * stats.answeredRatePct) / 100)
    : 0;

  const deflectionPct = stats?.answeredRatePct ?? 0;
  const ringRadius = 15;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringDashOffset = ringCircumference - (deflectionPct / 100) * ringCircumference;

  const sparkBars = stats?.dailyActivity?.length
    ? stats.dailyActivity.map((d) => d.questions)
    : [0, 0, 0, 0, 0, 0, 0];
  const maxSpark = Math.max(1, ...sparkBars);

  return (
    <section aria-labelledby="overview-heading" className="space-y-5">
      <PageHeroBanner
        headingId="overview-heading"
        icon={<IconShield size={22} />}
        title="Overview"
        badges={
          <>
            <AudienceBadge
              label={hasSynced ? 'Synced' : 'Not synced'}
              tone={hasSynced ? 'success' : 'neutral'}
            />
            <AudienceBadge label="Default-Deny Active" tone="info" />
          </>
        }
        description={
          <>
            Confluence{' '}
            <strong className="font-medium text-ax-text">
              {selectedSpace ? `${selectedSpace.name} (${selectedSpace.key})` : overview.config.kbSpaceId}
            </strong>{' '}
            <span aria-hidden="true">↔</span> JSM{' '}
            <strong className="font-medium text-ax-text">
              {selectedProject ? `${selectedProject.name} (${selectedProject.key})` : overview.config.jsmProjectKey}
            </strong>
          </>
        }
        actions={
          <>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => onNavigate('audience', { audienceSubTab: 'preview' })}
            >
              <IconEye size={14} />
              <span>Preview as client</span>
            </Button>
            <Button variant="secondary" size="sm" onClick={() => onNavigate('wizard')}>
              <IconWizard size={14} />
              <span>Setup wizard</span>
            </Button>
            <Button variant="primary" size="sm" disabled={syncing} onClick={onSyncNow}>
              <IconRefresh size={14} className={syncing ? 'animate-spin' : ''} />
              <span>{syncing ? 'Synchronizing…' : 'Sync now'}</span>
            </Button>
          </>
        }
      />

      {/* Conditional Setup Banner */}
      {!overview.setupCompleted && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[6px] border border-ax-accent-border bg-ax-accent-subtle px-4 py-3 text-xs text-ax-text">
          <span className="flex items-center gap-2 font-medium">
            <IconAlert size={15} className="text-ax-accent" />
            Complete the 4-step setup wizard to connect your Confluence space, JSM project, and run an initial sync.
          </span>
          <Button size="sm" onClick={() => onNavigate('wizard')}>
            Complete 4-step setup
          </Button>
        </div>
      )}

      {loading ? (
        <SkeletonList rows={5} />
      ) : loadError || !stats ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-[6px] border border-ax-danger-border bg-ax-danger-bg px-4 py-3 text-xs text-ax-danger-text"
        >
          <span className="flex items-center gap-2 font-medium">
            <IconAlert size={15} />
            {loadError || 'Unable to load overview statistics.'}
          </span>
          <Button variant="secondary" size="sm" onClick={() => void loadDashboard()}>
            <IconRefresh size={13} />
            <span>Retry</span>
          </Button>
        </div>
      ) : (
        <>
          {/* 4-Card KPI Bento Row */}
          {source !== 'remote' && (
            <p className="mb-2 text-[11px] text-ax-text-subtlest">
              Sample figures — real stats appear after connecting Confluence/JSM and running a
              sync.
            </p>
          )}
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            {/* 1. AI Deflection Rate */}
            <div className="rounded-[6px] border border-ax-border bg-ax-surface p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-ax-text-subtle">AI Deflection Rate</span>
                <span className="flex h-7 w-7 items-center justify-center rounded-[4px] bg-ax-accent-subtle text-ax-accent">
                  <IconSparkles size={14} />
                </span>
              </div>
              <div className="mt-2.5 flex items-center justify-between gap-3">
                <div>
                  <div className="text-2xl font-semibold tracking-tight tabular-nums text-ax-text">
                    {stats.answeredRatePct}%
                  </div>
                  <div className="mt-0.5 text-xs tabular-nums text-ax-text-subtlest">
                    {answeredCount} of {stats.questionsLast7Days} resolved
                  </div>
                </div>
                <svg width="38" height="38" viewBox="0 0 38 38" aria-hidden="true" className="-rotate-90 shrink-0">
                  <circle cx="19" cy="19" r={ringRadius} fill="none" stroke="var(--ax-sunken)" strokeWidth="4" />
                  <circle
                    cx="19"
                    cy="19"
                    r={ringRadius}
                    fill="none"
                    stroke="var(--ax-accent)"
                    strokeWidth="4"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringDashOffset}
                  />
                </svg>
              </div>
            </div>

            {/* 2. Portal Questions (7d) */}
            <div className="rounded-[6px] border border-ax-border bg-ax-surface p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-ax-text-subtle">Portal Questions (7d)</span>
                <span className="rounded-full bg-ax-warning-bg px-2 py-0.5 text-[11px] font-medium tabular-nums text-ax-warning-text">
                  {stats.requestsCreated7Days} JSM
                </span>
              </div>
              <div className="mt-2.5 flex items-end justify-between gap-3">
                <div>
                  <div className="text-2xl font-semibold tracking-tight tabular-nums text-ax-text">
                    {stats.questionsLast7Days}
                  </div>
                  <div className="mt-0.5 text-xs tabular-nums text-ax-text-subtlest">
                    {stats.requestsCreated7Days} escalated to JSM
                  </div>
                </div>
                <div className="flex h-8 items-end gap-1" aria-hidden="true">
                  {sparkBars.map((val, idx) => (
                    <span
                      key={idx}
                      className={`w-1.5 rounded-t-[4px] ${
                        idx === sparkBars.length - 1 ? 'bg-ax-accent' : 'bg-ax-chart-unresolved'
                      }`}
                      style={{
                        height: `${val > 0 ? Math.max(8, Math.round((val / maxSpark) * 100)) : 0}%`,
                      }}
                    />
                  ))}
                </div>
              </div>
            </div>

            {/* 3. Visible KB Coverage */}
            <button
              type="button"
              onClick={() => onNavigate('kb', { kbStatusFilter: 'all' })}
              className="group rounded-[6px] border border-ax-border bg-ax-surface p-4 text-left transition-colors hover:border-ax-accent/60 hover:bg-ax-accent-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ax-accent"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-ax-text-subtle">Visible KB Coverage</span>
                <IconFileText size={15} className="text-ax-accent" />
              </div>
              <div className="mt-2.5 flex items-baseline justify-between gap-2">
                <div className="text-2xl font-semibold tracking-tight tabular-nums text-ax-text">
                  {visibleCount}
                  <span className="text-sm font-normal text-ax-text-subtlest">/{totalArticles}</span>
                </div>
                <span className="text-xs font-medium text-ax-accent transition-transform group-hover:translate-x-0.5">
                  Manage →
                </span>
              </div>
              <div
                role="progressbar"
                aria-valuenow={visiblePct}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Visible knowledge base coverage"
                className="mt-2 flex h-1.5 w-full overflow-hidden rounded-full bg-ax-sunken"
              >
                {visiblePct > 0 && <div className="bg-ax-accent" style={{ width: `${visiblePct}%` }} />}
                {internalPct > 0 && <div className="bg-ax-text-subtlest" style={{ width: `${internalPct}%` }} />}
                {unlabeledPct > 0 && <div className="bg-ax-chart-unlabeled" style={{ width: `${unlabeledPct}%` }} />}
                {unmatchedPct > 0 && <div className="bg-ax-danger" style={{ width: `${unmatchedPct}%` }} />}
              </div>
              <div className="mt-1.5 text-xs tabular-nums text-ax-text-subtlest">
                {unlabeledCount} unlabeled · {internalCount} internal
                {unmatchedCount > 0 ? ` · ${unmatchedCount} unmatched` : ''}
              </div>
            </button>

            {/* 4. Client Organizations */}
            <button
              type="button"
              onClick={() => onNavigate('audience', { audienceSubTab: 'rules' })}
              className="group rounded-[6px] border border-ax-border bg-ax-surface p-4 text-left transition-colors hover:border-ax-accent/60 hover:bg-ax-accent-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ax-accent"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-ax-text-subtle">Client Organizations</span>
                <IconBuilding size={15} className="text-ax-accent" />
              </div>
              <div className="mt-2.5 flex items-center justify-between gap-2">
                <div>
                  <div className="text-2xl font-semibold tracking-tight tabular-nums text-ax-text">
                    {orgs.length}
                  </div>
                  <div className="mt-0.5 text-xs tabular-nums text-ax-text-subtlest">
                    {totalMembers} total members
                  </div>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <div className="flex -space-x-1.5" aria-hidden="true">
                    {orgs.slice(0, 4).map((org) => (
                      <span
                        key={org.id}
                        className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-ax-surface bg-ax-accent-subtle text-[11px] font-semibold text-ax-accent"
                      >
                        {org.name.trim().charAt(0).toUpperCase() || 'O'}
                      </span>
                    ))}
                  </div>
                  <span className="text-xs font-medium text-ax-accent transition-transform group-hover:translate-x-0.5">
                    Inspect →
                  </span>
                </div>
              </div>
            </button>
          </div>

          {/* Asymmetric 12-Column Control Center Grid */}
          <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-12">
            {/* Left (8 cols): Admin Desk */}
            <div className="min-w-0 space-y-4 lg:col-span-8">
              <PortalActivityChart stats={stats} />

              <ActionQueueCard
                articles={articles}
                orphanLabels={orphanLabels}
                questions={questions}
                onNavigate={onNavigate}
              />

              {/* Top Articles by Organization */}
              <div className="rounded-[6px] border border-ax-border bg-ax-surface">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ax-border px-4 py-3.5 sm:px-5">
                  <div>
                    <h2 className="text-sm font-semibold text-ax-text">
                      Top articles by organization
                    </h2>
                    <p className="text-xs text-ax-text-subtle">
                      Most viewed portal documentation and client helpfulness score.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate('kb', { kbStatusFilter: 'all' })}
                    className="inline-flex min-h-6 items-center gap-1 rounded-[4px] px-1 text-xs font-medium text-ax-accent hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ax-accent"
                  >
                    <span>All pages</span>
                    <IconArrowRight size={12} />
                  </button>
                </div>

                {stats.topArticlesByOrg.length === 0 ? (
                  <div className="px-5 py-6 text-xs text-ax-text-subtlest">
                    No client article view telemetry recorded yet.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-ax-sunken bg-ax-subtle text-ax-text-subtle">
                          <th scope="col" className="px-4 py-2.5 font-semibold sm:px-5">
                            Article
                          </th>
                          <th scope="col" className="px-3 py-2.5 font-semibold">
                            Audience
                          </th>
                          <th scope="col" className="px-3 py-2.5 text-right font-semibold">
                            Views
                          </th>
                          <th scope="col" className="px-4 py-2.5 font-semibold sm:px-5">
                            Helpful
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-ax-sunken">
                        {stats.topArticlesByOrg.map((item) => {
                          const helpfulPct = Math.min(100, Math.max(0, item.helpfulRate));
                          return (
                            <tr key={item.id} className="hover:bg-ax-subtle">
                              <td className="px-4 py-2.5 font-medium text-ax-text sm:px-5">
                                {item.title}
                              </td>
                              <td className="px-3 py-2.5">
                                <AudienceBadge
                                  label={item.orgName}
                                  tone={item.orgCode === 'all' ? 'success' : 'info'}
                                />
                              </td>
                              <td className="px-3 py-2.5 text-right font-medium tabular-nums text-ax-text">
                                {item.views}
                              </td>
                              <td className="px-4 py-2.5 sm:px-5">
                                <div className="flex items-center gap-2">
                                  <div
                                    role="progressbar"
                                    aria-valuenow={helpfulPct}
                                    aria-valuemin={0}
                                    aria-valuemax={100}
                                    aria-label={`${item.title} helpfulness`}
                                    className="h-1.5 w-16 overflow-hidden rounded-full bg-ax-sunken"
                                  >
                                    <div
                                      className="h-full rounded-full bg-ax-success-text"
                                      style={{ width: `${helpfulPct}%` }}
                                    />
                                  </div>
                                  <span className="tabular-nums text-ax-text-subtle">{helpfulPct}%</span>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>

            {/* Right (4 cols): Scope & Endpoint Summary */}
            <div className="min-w-0 lg:col-span-4">
              <ReadinessDock
                overview={overview}
                source={source}
                orgs={orgs}
                articles={articles}
                orphanLabels={orphanLabels}
                syncing={syncing}
                onSyncNow={onSyncNow}
                onNavigate={onNavigate}
              />
            </div>
          </div>
        </>
      )}
    </section>
  );
}
