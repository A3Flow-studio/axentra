import { useEffect, useState } from 'react';
import { AudienceBadge } from '../../components/ui/AudienceBadge';
import { Button } from '../../components/ui/Button';
import {
  IconAlert,
  IconBuilding,
  IconChevronRight,
  IconFileText,
  IconRefresh,
  IconShield,
} from '../../components/ui/Icons';
import { PageHeroBanner } from '../../components/ui/PageHeroBanner';
import { SkeletonList } from '../../components/ui/Skeleton';
import { fetchAdminOrgs, fetchDashboardStats } from '../../services/forgeRemote';
import type {
  AdminOverview,
  AdminTab,
  DashboardStats,
  DataSourceMode,
} from '../../types/admin';

interface OverviewPageProps {
  overview: AdminOverview;
  source: DataSourceMode;
  syncing: boolean;
  onSyncNow: () => void;
  onNavigate: (tab: AdminTab) => void;
}

export function OverviewPage({
  overview,
  source,
  syncing,
  onSyncNow,
  onNavigate,
}: OverviewPageProps) {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [orphanLabels, setOrphanLabels] = useState<string[]>([]);
  const [orgCount, setOrgCount] = useState<number>(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.all([fetchDashboardStats(), fetchAdminOrgs()])
      .then(([statsRes, orgsRes]) => {
        if (!active) return;
        setStats(statsRes.data);
        setOrphanLabels(orgsRes.data.orphanOrgLabels);
        setOrgCount(orgsRes.data.orgs.length);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const selectedSpace = overview.spaces.find((s) => s.id === overview.config.kbSpaceId);
  const selectedProject = overview.jsmProjects.find((p) => p.key === overview.config.jsmProjectKey);
  const hasSynced = Boolean(overview.lastSyncAt);
  const syncedPages = hasSynced
    ? (overview.lastSyncSummary?.articlesFound ?? selectedSpace?.pageCount ?? 0)
    : 0;
  const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
  const showUnlabeledAlert =
    overview.setupCompleted && stats !== null && stats.unlabeledArticlesCount > 0;

  return (
    <section aria-labelledby="overview-heading" className="space-y-5">
      <PageHeroBanner
        headingId="overview-heading"
        variant="overview"
        icon={<IconShield size={22} />}
        title="Overview"
        description="Connection status, synchronization health, and client portal visibility."
        actions={
          <>
            {overview.setupCompleted && (
              <Button variant="secondary" size="sm" onClick={() => onNavigate('wizard')}>
                Run setup wizard
              </Button>
            )}
            <Button
              variant={overview.setupCompleted ? 'primary' : 'secondary'}
              size="sm"
              disabled={syncing}
              onClick={onSyncNow}
            >
              <IconRefresh size={14} className={syncing ? 'animate-spin' : ''} />
              {syncing ? 'Synchronizing…' : 'Sync now'}
            </Button>
          </>
        }
      />

      {/* Actionable Alerts (only shown when relevant) */}
      {!overview.setupCompleted && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[4px] border border-[#CCE0FF] bg-[#E9F2FF] px-4 py-3 text-sm text-[#172B4D]">
          <span>Finish the 4-step setup wizard to connect your Confluence space and JSM project.</span>
          <Button size="sm" onClick={() => onNavigate('wizard')}>
            Start setup
          </Button>
        </div>
      )}

      {showUnlabeledAlert && stats && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[4px] border border-[#F5CD47] bg-[#FFF7D6] px-4 py-2.5 text-xs text-[#172B4D]">
          <span className="flex items-center gap-2">
            <IconAlert size={15} className="text-[#974F0C]" />
            <span>
              <strong>{plural(stats.unlabeledArticlesCount, 'page', 'pages')}</strong>{' '}
              {stats.unlabeledArticlesCount === 1 ? 'has' : 'have'} no audience label and{' '}
              {stats.unlabeledArticlesCount === 1 ? 'is' : 'are'} currently hidden from the client
              portal (default deny).
            </span>
          </span>
          <button
            type="button"
            onClick={() => onNavigate('kb')}
            className="font-medium text-[#0C66E4] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0C66E4]"
          >
            Review pages
          </button>
        </div>
      )}

      {overview.setupCompleted && orphanLabels.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[4px] border border-[#FFD5D2] bg-[#FFECEB] px-4 py-2.5 text-xs text-[#AE2E24]">
          <span className="flex items-center gap-2">
            <IconAlert size={15} />
            <span>
              Unmatched Confluence labels detected: <strong>{orphanLabels.join(', ')}</strong>.
            </span>
          </span>
          <button
            type="button"
            onClick={() => onNavigate('audience')}
            className="font-medium text-[#0C66E4] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0C66E4]"
          >
            Fix organization codes
          </button>
        </div>
      )}

      {/* 3 Compact Clickable Summary Cards */}
      <div className="grid gap-3 sm:grid-cols-3">
        <button
          type="button"
          onClick={() => onNavigate('kb')}
          className="flex items-center justify-between gap-3 rounded-[6px] border border-[#DFE1E6] bg-white px-4 py-3.5 text-left transition-colors hover:border-[#0C66E4]/60 hover:bg-[#F7FAFF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0C66E4]"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[6px] bg-[#E9F2FF] text-[#0C66E4]">
              <IconFileText size={18} />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-medium text-[#44546F]">Connected space</div>
              <div className="mt-0.5 truncate text-sm font-semibold text-[#172B4D]">
                {selectedSpace ? selectedSpace.name : overview.config.kbSpaceId}
              </div>
            </div>
          </div>
          <IconChevronRight size={16} className="shrink-0 text-[#626F86]" />
        </button>

        <button
          type="button"
          onClick={() => onNavigate('audience')}
          className="flex items-center justify-between gap-3 rounded-[6px] border border-[#DFE1E6] bg-white px-4 py-3.5 text-left transition-colors hover:border-[#0C66E4]/60 hover:bg-[#F7FAFF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0C66E4]"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[6px] bg-[#E9F2FF] text-[#0C66E4]">
              <IconBuilding size={18} />
            </div>
            <div>
              <div className="text-xs font-medium text-[#44546F]">Client organizations</div>
              <div className="mt-0.5 text-sm font-semibold tabular-nums text-[#172B4D]">
                {plural(orgCount, 'organization', 'organizations')}
              </div>
            </div>
          </div>
          <IconChevronRight size={16} className="shrink-0 text-[#626F86]" />
        </button>

        <button
          type="button"
          onClick={() => onNavigate('audience')}
          className="flex items-center justify-between gap-3 rounded-[6px] border border-[#DFE1E6] bg-white px-4 py-3.5 text-left transition-colors hover:border-[#0C66E4]/60 hover:bg-[#F7FAFF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0C66E4]"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[6px] bg-[#E9F2FF] text-[#0C66E4]">
              <IconShield size={18} />
            </div>
            <div>
              <div className="text-xs font-medium text-[#44546F]">Default visibility</div>
              <div className="mt-0.5 text-sm font-semibold text-[#172B4D]">Restricted</div>
            </div>
          </div>
          <IconChevronRight size={16} className="shrink-0 text-[#626F86]" />
        </button>
      </div>

      {/* Compact Configuration & Sync Information Rows */}
      <div className="rounded-[6px] border border-[#DFE1E6] bg-white">
        <div className="border-b border-[#DFE1E6] bg-[#F7F8F9] px-4 py-2.5 text-xs font-semibold text-[#44546F]">
          Integration &amp; synchronization
        </div>
        <dl className="divide-y divide-[#DFE1E6] text-sm">
          <div className="grid gap-1 px-4 py-3 sm:grid-cols-[220px_1fr_auto] sm:items-center">
            <dt className="text-xs font-medium text-[#44546F]">Connected Confluence space</dt>
            <dd className="font-medium text-[#172B4D]">
              {selectedSpace ? `${selectedSpace.name} (${selectedSpace.key})` : overview.config.kbSpaceId}
            </dd>
            <dd>
              <button
                type="button"
                onClick={() => onNavigate('kb')}
                className="text-xs font-medium text-[#0C66E4] hover:underline"
              >
                Manage pages
              </button>
            </dd>
          </div>

          <div className="grid gap-1 px-4 py-3 sm:grid-cols-[220px_1fr_auto] sm:items-center">
            <dt className="text-xs font-medium text-[#44546F]">Connected JSM project</dt>
            <dd className="font-medium text-[#172B4D]">
              {selectedProject ? `${selectedProject.name} (${selectedProject.key})` : overview.config.jsmProjectKey}
            </dd>
            <dd>
              <button
                type="button"
                onClick={() => onNavigate('audience')}
                className="text-xs font-medium text-[#0C66E4] hover:underline"
              >
                {plural(orgCount, 'organization', 'organizations')}
              </button>
            </dd>
          </div>

          <div className="grid gap-1 px-4 py-3 sm:grid-cols-[220px_1fr_auto] sm:items-center">
            <dt className="text-xs font-medium text-[#44546F]">Synchronization status</dt>
            <dd className="flex flex-wrap items-center gap-2">
              <AudienceBadge
                label={hasSynced ? 'Synced' : 'Not synced'}
                tone={hasSynced ? 'success' : 'neutral'}
              />
              <span className="text-xs tabular-nums text-[#44546F]">
                {plural(syncedPages, 'page', 'pages')} indexed
              </span>
            </dd>
            <dd className="text-xs text-[#626F86]">
              {hasSynced
                ? `Last sync ${new Date(overview.lastSyncAt as string).toLocaleString()}`
                : 'Run a sync to index pages'}
            </dd>
          </div>

          <div className="grid gap-1 px-4 py-3 sm:grid-cols-[220px_1fr_auto] sm:items-center">
            <dt className="text-xs font-medium text-[#44546F]">Audience configuration</dt>
            <dd className="flex flex-wrap items-center gap-2">
              <AudienceBadge
                label={orphanLabels.length === 0 ? 'Default deny active' : 'Attention needed'}
                tone={orphanLabels.length === 0 ? 'info' : 'warning'}
              />
              <span className="text-xs text-[#44546F]">
                Backend: {source === 'remote' ? 'Forge Remote' : 'Mock preview'} · Portal{' '}
                <code className="font-mono text-[#172B4D]">/portal/{overview.config.slug}</code>
              </span>
            </dd>
            <dd>
              <button
                type="button"
                onClick={() => onNavigate('audience')}
                className="text-xs font-medium text-[#0C66E4] hover:underline"
              >
                Preview visibility
              </button>
            </dd>
          </div>
        </dl>
      </div>

      {/* Compact 7-day Portal Activity */}
      <div className="space-y-3">
        <h2 className="text-sm font-semibold text-[#172B4D]">Portal activity (last 7 days)</h2>
        {loading || !stats ? (
          <SkeletonList rows={2} />
        ) : (
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-[6px] border border-[#DFE1E6] bg-[#F7F8F9] px-4 py-3">
              <div className="text-xs text-[#44546F]">Assistant questions</div>
              <div className="mt-1 text-2xl font-semibold tabular-nums text-[#172B4D]">
                {stats.questionsLast7Days}
              </div>
            </div>
            <div className="rounded-[6px] border border-[#DFE1E6] bg-[#F7F8F9] px-4 py-3">
              <div className="text-xs text-[#44546F]">Answered from knowledge base</div>
              <div className="mt-1 text-2xl font-semibold tabular-nums text-[#172B4D]">
                {stats.answeredRatePct}%
              </div>
            </div>
            <div className="rounded-[6px] border border-[#DFE1E6] bg-[#F7F8F9] px-4 py-3">
              <div className="text-xs text-[#44546F]">JSM requests created</div>
              <div className="mt-1 text-2xl font-semibold tabular-nums text-[#172B4D]">
                {stats.requestsCreated7Days}
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
