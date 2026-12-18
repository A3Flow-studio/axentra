import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '../../components/ui/Button';
import {
  IconAlert,
  IconArrowLeftRight,
  IconCheckCircle,
  IconExternalLink,
  IconEye,
  IconRefresh,
  IconShield,
  IconTag,
} from '../../components/ui/Icons';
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
  DailyActivityPoint,
  DashboardStats,
  NavBadgeCounts,
  UnansweredQuestionGroup,
} from '../../types/admin';
import { formatNextSyncIn, formatRelativeTime } from '../../utils/formatDate';
import { getFriendlyErrorMessage } from '../../utils/friendlyError';
import { openExternalUrl, safeExternalUrl } from '../../utils/urlSafety';
import { LaunchChecklistCard } from './LaunchChecklistCard';
import { PortalActivityChart } from './PortalActivityChart';
import { Sparkline } from './Sparkline';

interface OverviewPageProps {
  overview: AdminOverview;
  syncing: boolean;
  syncVersion?: number;
  onSyncNow: () => void;
  onNavigate: AdminNavigateFn;
  onCountsChange?: (counts: NavBadgeCounts) => void;
}

const ORG_AVATAR_BG = [
  'bg-ax-accent text-ax-on-accent',
  'bg-[#7C3AED] text-white',
  'bg-ax-emerald text-white',
  'bg-[#D97706] text-white',
  'bg-[#475569] text-white',
];

function shortOrgLabel(name: string): string {
  return name.replace(/^PT\s+/i, '').trim() || name;
}

function computeHalfOverHalfDelta(
  series: DailyActivityPoint[],
  metric: 'deflectionPct' | 'questions' | 'jsm'
): number | null {
  if (series.length < 4) return null;
  const mid = Math.floor(series.length / 2);
  const firstHalf = series.slice(0, mid);
  const secondHalf = series.slice(mid);

  if (metric === 'deflectionPct') {
    const q1 = firstHalf.reduce((s, d) => s + d.questions, 0);
    const a1 = firstHalf.reduce((s, d) => s + d.answeredByAi, 0);
    const q2 = secondHalf.reduce((s, d) => s + d.questions, 0);
    const a2 = secondHalf.reduce((s, d) => s + d.answeredByAi, 0);
    if (q1 === 0 || q2 === 0) return null;
    const pct1 = Math.round((a1 / q1) * 100);
    const pct2 = Math.round((a2 / q2) * 100);
    return pct2 - pct1;
  }

  if (metric === 'questions') {
    const avg1 = firstHalf.reduce((s, d) => s + d.questions, 0) / firstHalf.length;
    const avg2 = secondHalf.reduce((s, d) => s + d.questions, 0) / secondHalf.length;
    if (avg1 === 0) return null;
    return Math.round(((avg2 - avg1) / avg1) * 100);
  }

  const sum1 = firstHalf.reduce((s, d) => s + d.jsmRequests, 0);
  const sum2 = secondHalf.reduce((s, d) => s + d.jsmRequests, 0);
  if (sum1 === 0 && sum2 === 0) return null;
  return sum2 - sum1;
}

export function OverviewPage({
  overview,
  syncing,
  syncVersion = 0,
  onSyncNow,
  onNavigate,
  onCountsChange,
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

        const kbAttention = articlesRes.data.filter(
          (a) => a.visibility === 'hidden_unlabeled' || a.visibility === 'hidden_unmatched'
        ).length;
        onCountsChange?.({
          kbAttention,
          orgs: orgsRes.data.orgs.length,
          questions: questionsRes.data.length,
        });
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
  }, [onCountsChange]);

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

  const firstUnlabeled = articles.find((a) => a.visibility === 'hidden_unlabeled');
  const firstUnmatched = articles.find((a) => a.visibility === 'hidden_unmatched');
  const firstUnlabeledUrl = firstUnlabeled ? safeExternalUrl(firstUnlabeled.confluenceUrl) : undefined;

  const totalMembers = orgs.reduce((sum, o) => sum + o.memberCount, 0);
  const answeredCount = stats
    ? Math.round((stats.questionsLast7Days * stats.answeredRatePct) / 100)
    : 0;
  const escalatedPct =
    stats && stats.questionsLast7Days > 0
      ? Math.round((stats.requestsCreated7Days / stats.questionsLast7Days) * 100)
      : 0;

  const dailySeries = stats?.dailyActivity ?? [];
  const deflectionSeries = dailySeries.map((d) =>
    d.questions > 0 ? Math.round((d.answeredByAi / d.questions) * 100) : 0
  );
  const questionsSeries = dailySeries.map((d) => d.questions);
  const jsmSeries = dailySeries.map((d) => d.jsmRequests);
  const clientsSeries = totalMembers > 0 ? [totalMembers, totalMembers] : [0, 0];

  const deflectionDelta = computeHalfOverHalfDelta(dailySeries, 'deflectionPct');
  const questionsDelta = computeHalfOverHalfDelta(dailySeries, 'questions');
  const jsmDelta = computeHalfOverHalfDelta(dailySeries, 'jsm');

  return (
    <section aria-labelledby="overview-heading" className="space-y-4">
      {loading ? (
        <SkeletonList rows={5} />
      ) : loadError || !stats ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-ax-danger-border bg-ax-danger-bg px-4 py-3 text-xs text-ax-danger-text"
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
          {/* Row 1: Visibility Hero Card + Sync Status Card */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            {/* Left (7 cols): Default-Deny Visibility Card */}
            <div className="flex flex-col justify-between rounded-xl border border-ax-border bg-ax-surface p-5 shadow-ax-card sm:p-6 lg:col-span-7">
              <div>
                <div className="flex items-start gap-3.5">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-ax-success-bg text-ax-success-text">
                    <IconShield size={20} />
                  </div>
                  <div className="min-w-0">
                    <h1
                      id="overview-heading"
                      className="text-balance text-lg font-semibold tracking-tight text-ax-text"
                    >
                      Clients only see what you&apos;ve approved
                    </h1>
                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center rounded-full bg-ax-success-bg px-2.5 py-0.5 text-[11px] font-medium text-ax-success-text">
                        Default-deny active
                      </span>
                      <span className="text-xs text-ax-text-subtle">
                        Unlabeled and internal pages never reach the portal or the AI assistant.
                      </span>
                    </div>
                  </div>
                </div>

                {/* Big Article Coverage Metric */}
                <div className="mt-5 flex items-baseline gap-2">
                  <span className="text-[32px] font-bold leading-none tracking-tight tabular-nums text-ax-text">
                    {visibleCount}
                  </span>
                  <span className="text-sm text-ax-text-subtle tabular-nums">
                    of {totalArticles} {totalArticles === 1 ? 'article' : 'articles'} visible to clients
                  </span>
                </div>

                {/* Segmented Coverage Bar */}
                <div
                  role="img"
                  aria-label={`${visibleCount} visible, ${internalCount} internal, ${unlabeledCount} unlabeled${unmatchedCount > 0 ? `, ${unmatchedCount} unmatched` : ''} of ${totalArticles} articles`}
                  className="mt-3 flex h-2 w-full gap-1 overflow-hidden rounded-full bg-ax-sunken"
                >
                  {totalArticles > 0 && visiblePct > 0 && (
                    <div
                      className="h-full rounded-full bg-ax-emerald transition-[width] duration-200 ease-[var(--ax-ease)]"
                      style={{ width: `${visiblePct}%` }}
                    />
                  )}
                  {totalArticles > 0 && internalPct > 0 && (
                    <div
                      className="h-full rounded-full bg-[#94A3B8] transition-[width] duration-200 ease-[var(--ax-ease)]"
                      style={{ width: `${internalPct}%` }}
                    />
                  )}
                  {totalArticles > 0 && unlabeledPct > 0 && (
                    <div
                      className="h-full rounded-full bg-ax-chart-unlabeled transition-[width] duration-200 ease-[var(--ax-ease)]"
                      style={{ width: `${unlabeledPct}%` }}
                    />
                  )}
                  {totalArticles > 0 && unmatchedPct > 0 && (
                    <div
                      className="h-full rounded-full bg-ax-danger transition-[width] duration-200 ease-[var(--ax-ease)]"
                      style={{ width: `${unmatchedPct}%` }}
                    />
                  )}
                </div>

                {/* Legend */}
                <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs tabular-nums text-ax-text-subtle">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-ax-emerald" aria-hidden="true" />
                    <strong className="font-semibold text-ax-text">{visibleCount}</strong> visible
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-[#94A3B8]" aria-hidden="true" />
                    <strong className="font-semibold text-ax-text">{internalCount}</strong> internal (hidden)
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-ax-chart-unlabeled" aria-hidden="true" />
                    <strong className="font-semibold text-ax-text">{unlabeledCount}</strong> unlabeled (hidden)
                  </span>
                  {unmatchedCount > 0 && (
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full bg-ax-danger" aria-hidden="true" />
                      <strong className="font-semibold text-ax-text">{unmatchedCount}</strong> unmatched (hidden)
                    </span>
                  )}
                </div>
              </div>

              {/* Actionable Callout */}
              <div className="mt-5">
                {firstUnlabeled ? (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-ax-warning-border bg-ax-warning-bg px-4 py-3 text-xs">
                    <div className="flex min-w-0 flex-1 items-start gap-2.5">
                      <IconTag size={15} className="mt-0.5 shrink-0 text-ax-warning-text" />
                      <p className="min-w-0 text-ax-warning-text">
                        <strong className="font-semibold italic">
                          &ldquo;{firstUnlabeled.title}&rdquo;
                        </strong>{' '}
                        has no audience label, so it stays hidden from every client.
                        {unlabeledCount > 1 && ` (+${unlabeledCount - 1} more)`}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      {firstUnlabeledUrl && (
                        <a
                          href={firstUnlabeledUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => openExternalUrl(e, firstUnlabeledUrl)}
                          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-ax-border bg-ax-surface px-3 text-xs font-medium text-ax-text shadow-[var(--ax-shadow-control)] hover:bg-ax-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ax-accent"
                        >
                          <span>Open in Confluence</span>
                          <IconExternalLink size={12} />
                        </a>
                      )}
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => onNavigate('kb', { kbStatusFilter: 'unlabeled' })}
                      >
                        Assign audience
                      </Button>
                    </div>
                  </div>
                ) : firstUnmatched || orphanLabels.length > 0 ? (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-ax-danger-border bg-ax-danger-bg px-4 py-3 text-xs text-ax-danger-text">
                    <span className="flex items-center gap-2 font-medium">
                      <IconAlert size={15} className="shrink-0" />
                      Some Confluence audience labels do not match any synced JSM organization code.
                    </span>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => onNavigate('audience', { audienceSubTab: 'rules' })}
                    >
                      Map org code
                    </Button>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-ax-success-border bg-ax-success-bg/70 px-4 py-3 text-xs text-ax-success-text">
                    <span className="flex items-center gap-2 font-medium">
                      <IconCheckCircle size={15} className="shrink-0" />
                      All synced Confluence pages have valid audience rules assigned.
                    </span>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => onNavigate('kb', { kbStatusFilter: 'all' })}
                    >
                      Browse KB
                    </Button>
                  </div>
                )}
              </div>
            </div>

            {/* Right (5 cols): Sync Status Card */}
            <div className="flex flex-col justify-between rounded-xl border border-ax-border bg-ax-surface p-5 shadow-ax-card sm:p-6 lg:col-span-5">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-semibold text-ax-text">Sync status</h2>
                  {hasSynced ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-ax-success-bg px-2.5 py-0.5 text-[11px] font-medium text-ax-success-text">
                      <span className="h-1.5 w-1.5 rounded-full bg-ax-emerald" aria-hidden="true" />
                      Healthy
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-ax-neutral-bg px-2.5 py-0.5 text-[11px] font-medium text-ax-text-subtle">
                      Not synced
                    </span>
                  )}
                </div>

                {/* Space <-> JSM Connection Pill */}
                <div className="mt-4 flex flex-wrap items-center gap-1.5 rounded-lg bg-ax-subtle px-3.5 py-2.5 text-xs text-ax-text-subtle">
                  <svg
                    width="12"
                    height="12"
                    viewBox="0 0 12 12"
                    aria-hidden="true"
                    className="shrink-0 text-ax-accent"
                  >
                    <path d="M6 1.5 11 10H1Z" fill="currentColor" />
                  </svg>
                  <strong className="font-semibold text-ax-text">
                    {selectedSpace ? selectedSpace.name : overview.config.kbSpaceId || 'Not set'}
                  </strong>
                  {selectedSpace && <span>({selectedSpace.key})</span>}
                  <IconArrowLeftRight size={12} className="mx-0.5 shrink-0 text-ax-text-subtlest" />
                  <strong className="font-semibold text-ax-text">
                    {selectedProject ? selectedProject.name : overview.config.jsmProjectKey || 'Not set'}
                  </strong>
                  {selectedProject && <span>({selectedProject.key})</span>}
                </div>

                {/* Sync Metadata Rows */}
                <dl className="mt-4 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-ax-text-subtle">Last sync</dt>
                    <dd className="font-semibold tabular-nums text-ax-text">
                      {hasSynced
                        ? `${formatRelativeTime(overview.lastSyncAt)} · ${totalArticles} pages, ${orgs.length} orgs`
                        : 'Never synced'}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-ax-text-subtle">Next automatic sync</dt>
                    <dd className="font-semibold tabular-nums text-ax-text">
                      {formatNextSyncIn(overview.lastSyncAt, 60)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-ax-text-subtle">Sync errors</dt>
                    <dd className="font-semibold text-ax-text">None</dd>
                  </div>
                </dl>
              </div>

              {/* Action Buttons */}
              <div className="mt-5 grid grid-cols-2 gap-2.5 border-t border-ax-border/60 pt-4">
                <Button
                  variant="primary"
                  size="md"
                  disabled={syncing}
                  onClick={onSyncNow}
                  className="w-full text-xs"
                >
                  <IconRefresh size={14} className={syncing ? 'animate-spin' : ''} />
                  <span>{syncing ? 'Synchronizing…' : 'Sync now'}</span>
                </Button>
                <Button
                  variant="secondary"
                  size="md"
                  onClick={() => onNavigate('audience', { audienceSubTab: 'preview' })}
                  className="w-full text-xs"
                >
                  <IconEye size={14} />
                  <span>Preview as client</span>
                </Button>
              </div>
            </div>
          </div>

          {/* Row 2: 4 KPI Metric Cards with Sparklines */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {/* 1. AI deflection rate */}
            <div className="flex flex-col justify-between gap-3 rounded-xl border border-ax-border bg-ax-surface p-4 shadow-ax-card">
              <div>
                <span className="text-xs font-medium text-ax-text-subtle">AI deflection rate</span>
                <div className="mt-1.5 flex items-center gap-2">
                  <span className="text-2xl font-bold tracking-tight tabular-nums text-ax-text">
                    {stats.answeredRatePct}%
                  </span>
                  {deflectionDelta !== null && (
                    <span
                      className={`rounded-md px-1.5 py-0.5 text-[11px] font-semibold tabular-nums ${
                        deflectionDelta >= 0
                          ? 'bg-ax-success-bg text-ax-success-text'
                          : 'bg-ax-warning-bg text-ax-warning-text'
                      }`}
                    >
                      {deflectionDelta >= 0 ? `+${deflectionDelta}` : deflectionDelta} pts
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-ax-text-subtlest">
                  {answeredCount} of {stats.questionsLast7Days} questions resolved without a ticket
                </p>
              </div>
              <Sparkline values={deflectionSeries} color="var(--ax-accent)" />
            </div>

            {/* 2. Portal questions */}
            <div className="flex flex-col justify-between gap-3 rounded-xl border border-ax-border bg-ax-surface p-4 shadow-ax-card">
              <div>
                <span className="text-xs font-medium text-ax-text-subtle">Portal questions</span>
                <div className="mt-1.5 flex items-center gap-2">
                  <span className="text-2xl font-bold tracking-tight tabular-nums text-ax-text">
                    {stats.questionsLast7Days}
                  </span>
                  {questionsDelta !== null && (
                    <span
                      className={`rounded-md px-1.5 py-0.5 text-[11px] font-semibold tabular-nums ${
                        questionsDelta >= 0
                          ? 'bg-ax-success-bg text-ax-success-text'
                          : 'bg-ax-neutral-bg text-ax-text-subtle'
                      }`}
                    >
                      {questionsDelta >= 0 ? `+${questionsDelta}` : questionsDelta}%
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-ax-text-subtlest">
                  Last 7 days across {orgs.length}{' '}
                  {orgs.length === 1 ? 'organization' : 'organizations'}
                </p>
              </div>
              <Sparkline values={questionsSeries} color="var(--ax-accent)" />
            </div>

            {/* 3. Escalated to JSM */}
            <div className="flex flex-col justify-between gap-3 rounded-xl border border-ax-border bg-ax-surface p-4 shadow-ax-card">
              <div>
                <span className="text-xs font-medium text-ax-text-subtle">Escalated to JSM</span>
                <div className="mt-1.5 flex items-center gap-2">
                  <span className="text-2xl font-bold tracking-tight tabular-nums text-ax-text">
                    {stats.requestsCreated7Days}
                  </span>
                  {jsmDelta !== null && (
                    <span
                      className={`rounded-md px-1.5 py-0.5 text-[11px] font-semibold tabular-nums ${
                        jsmDelta <= 0
                          ? 'bg-ax-success-bg text-ax-success-text'
                          : 'bg-ax-warning-bg text-ax-warning-text'
                      }`}
                    >
                      {jsmDelta > 0 ? `+${jsmDelta}` : jsmDelta}
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-ax-text-subtlest">
                  {escalatedPct}% of questions needed a human
                </p>
              </div>
              <Sparkline values={jsmSeries} color="var(--ax-chart-jsm)" />
            </div>

            {/* 4. Active clients */}
            <div className="flex flex-col justify-between gap-3 rounded-xl border border-ax-border bg-ax-surface p-4 shadow-ax-card">
              <div>
                <span className="text-xs font-medium text-ax-text-subtle">Active clients</span>
                <div className="mt-1.5 flex items-center gap-2">
                  <span className="text-2xl font-bold tracking-tight tabular-nums text-ax-text">
                    {totalMembers}
                  </span>
                  <span className="rounded-md bg-ax-neutral-bg px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-ax-text-subtle">
                    {orgs.length} {orgs.length === 1 ? 'org' : 'orgs'}
                  </span>
                </div>
                <p className="mt-1 text-xs text-ax-text-subtlest">Members with portal access</p>
              </div>
              <Sparkline values={clientsSeries} color="var(--ax-emerald)" />
            </div>
          </div>

          {/* Row 3: Portal Activity Chart + Launch Checklist */}
          <div className="grid grid-cols-1 items-stretch gap-4 lg:grid-cols-12">
            <div className="min-w-0 lg:col-span-7">
              <PortalActivityChart stats={stats} />
            </div>
            <div className="min-w-0 lg:col-span-5">
              <LaunchChecklistCard
                overview={overview}
                articles={articles}
                orphanLabels={orphanLabels}
                syncing={syncing}
                onSyncNow={onSyncNow}
                onNavigate={onNavigate}
              />
            </div>
          </div>

          {/* Row 4: Client Organizations + Unanswered Questions */}
          <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-12">
            {/* Left (7 cols): Client organizations */}
            <div className="min-w-0 rounded-xl border border-ax-border bg-ax-surface p-5 shadow-ax-card lg:col-span-7">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-ax-text">Client organizations</h2>
                  <p className="mt-0.5 text-xs tabular-nums text-ax-text-subtle">
                    {orgs.length} {orgs.length === 1 ? 'org' : 'orgs'} · {totalMembers} members · what
                    each org can see
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('audience', { audienceSubTab: 'rules' })}
                  className="cursor-pointer rounded px-1 py-0.5 text-xs font-semibold text-ax-accent hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ax-accent"
                >
                  Manage organizations →
                </button>
              </div>

              {orgs.length === 0 ? (
                <div className="mt-4 rounded-xl border border-ax-border bg-ax-subtle px-4 py-6 text-center text-xs text-ax-text-subtlest">
                  No client organizations synced yet
                </div>
              ) : (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-ax-border text-[11px] font-medium tracking-wider text-ax-text-subtlest uppercase">
                        <th scope="col" className="pb-2.5 pr-3">
                          Organization
                        </th>
                        <th scope="col" className="pb-2.5 px-2">
                          Code
                        </th>
                        <th scope="col" className="pb-2.5 px-2">
                          Members
                        </th>
                        <th scope="col" className="pb-2.5 px-2">
                          Visible articles
                        </th>
                        <th scope="col" className="pb-2.5 pl-2 text-right">
                          <span className="sr-only">Preview action</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-ax-border/60">
                      {orgs.slice(0, 5).map((org, idx) => {
                        const displayName = shortOrgLabel(org.name);
                        const initial = displayName.charAt(0).toUpperCase() || 'O';
                        const avatarStyle = ORG_AVATAR_BG[idx % ORG_AVATAR_BG.length];
                        const ratio =
                          totalArticles > 0
                            ? Math.min(100, Math.round((org.visibleArticleCount / totalArticles) * 100))
                            : 0;
                        return (
                          <tr key={org.id} className="hover:bg-ax-subtle/60">
                            <td className="py-3 pr-3">
                              <div className="flex items-center gap-2.5">
                                <span
                                  aria-hidden="true"
                                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-semibold ${avatarStyle}`}
                                >
                                  {initial}
                                </span>
                                <span className="font-semibold text-ax-text">{displayName}</span>
                              </div>
                            </td>
                            <td className="px-2 py-3">
                              <code className="rounded-md bg-ax-neutral-bg px-2 py-0.5 font-mono text-[11px] text-ax-text-subtle">
                                {org.code}
                              </code>
                            </td>
                            <td className="px-2 py-3 tabular-nums text-ax-text">
                              {org.memberCount}
                            </td>
                            <td className="px-2 py-3">
                              <div className="flex items-center gap-2.5">
                                <div
                                  role="progressbar"
                                  aria-valuenow={ratio}
                                  aria-valuemin={0}
                                  aria-valuemax={100}
                                  aria-label={`${displayName} visible article coverage`}
                                  className="h-1.5 w-20 overflow-hidden rounded-full bg-ax-sunken sm:w-24"
                                >
                                  <div
                                    className="h-full w-full origin-left rounded-full bg-ax-accent transition-transform duration-200 ease-[var(--ax-ease)]"
                                    style={{ transform: `scaleX(${ratio / 100})` }}
                                  />
                                </div>
                                <span className="whitespace-nowrap tabular-nums text-ax-text-subtle">
                                  <strong className="font-semibold text-ax-text">
                                    {org.visibleArticleCount}
                                  </strong>{' '}
                                  of {totalArticles}
                                </span>
                              </div>
                            </td>
                            <td className="py-3 pl-2 text-right">
                              <button
                                type="button"
                                onClick={() =>
                                  onNavigate('audience', {
                                    audienceSubTab: 'preview',
                                    audienceOrgCode: org.code,
                                  })
                                }
                                className="inline-flex h-7 cursor-pointer items-center rounded-lg border border-ax-border bg-ax-surface px-2.5 text-xs font-medium text-ax-text shadow-[var(--ax-shadow-control)] hover:bg-ax-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ax-accent"
                              >
                                View as
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Right (5 cols): Unanswered questions */}
            <div className="min-w-0 rounded-xl border border-ax-border bg-ax-surface p-5 shadow-ax-card lg:col-span-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-ax-text">Unanswered questions</h2>
                  <p className="mt-0.5 text-xs text-ax-text-subtle">Gaps in your knowledge base</p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('questions')}
                  className="cursor-pointer rounded px-1 py-0.5 text-xs font-semibold text-ax-accent hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ax-accent"
                >
                  See all →
                </button>
              </div>

              {questions.length === 0 ? (
                <div className="mt-4 rounded-xl border border-ax-border bg-ax-subtle px-4 py-6 text-center text-xs text-ax-text-subtlest">
                  No unanswered client questions logged yet
                </div>
              ) : (
                <ul className="mt-3 divide-y divide-ax-border/60">
                  {questions.slice(0, 5).map((q) => {
                    const safeUrl = safeExternalUrl(q.createArticleUrl);
                    return (
                      <li key={q.id} className="flex items-center justify-between gap-3 py-3 first:pt-2 last:pb-0">
                        <span
                          className="min-w-0 flex-1 truncate text-xs font-medium text-ax-text"
                          title={q.normalizedQuestion}
                        >
                          {q.normalizedQuestion}
                        </span>
                        <div className="flex shrink-0 items-center gap-2.5">
                          <span className="rounded-md bg-ax-neutral-bg px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-ax-text-subtle">
                            {q.count}×
                          </span>
                          {safeUrl ? (
                            <a
                              href={safeUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={`Write article for ${q.normalizedQuestion}`}
                              onClick={(e) => openExternalUrl(e, safeUrl)}
                              className="whitespace-nowrap text-xs font-semibold text-ax-accent hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ax-accent"
                            >
                              Write article
                            </a>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onNavigate('questions')}
                              className="cursor-pointer whitespace-nowrap text-xs font-semibold text-ax-accent hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ax-accent"
                            >
                              View
                            </button>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        </>
      )}
    </section>
  );
}
