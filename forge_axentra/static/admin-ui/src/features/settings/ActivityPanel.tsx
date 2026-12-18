import { useEffect, useState } from 'react';
import { AudienceBadge, type LozengeTone } from '../../components/ui/AudienceBadge';
import { Button } from '../../components/ui/Button';
import { IconAlert, IconRefresh } from '../../components/ui/Icons';
import { SkeletonList } from '../../components/ui/Skeleton';
import { fetchAiUsage, fetchSyncRuns, type AiUsageSummary, type SyncRunRecord } from '../../services/forgeRemote';
import { formatDateTime } from '../../utils/formatDate';
import { getFriendlySyncRunNote } from '../../utils/friendlyError';

const STATUS_META: Record<string, { label: string; tone: LozengeTone }> = {
  success: { label: 'Success', tone: 'success' },
  failed: { label: 'Failed', tone: 'danger' },
  running: { label: 'Running', tone: 'info' },
};

function UsageBar({ label, used, limit, percent }: { label: string; used: number; limit: number; percent: number }) {
  const pct = Math.max(0, Math.min(100, Math.round(percent || 0)));
  return (
    <div>
      <div className="flex items-center justify-between text-xs text-ax-text-subtle">
        <span>{label}</span>
        <span className="tabular-nums">
          {used} / {limit > 0 ? limit : 'no limit'}
        </span>
      </div>
      <div
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label}
        className="mt-1 h-1.5 overflow-hidden rounded-full bg-ax-border"
      >
        <div
          className={`h-full ${pct >= 90 ? 'bg-ax-danger' : pct >= 70 ? 'bg-ax-chart-warning' : 'bg-ax-success-text'}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

/** Recent sync runs (with failure reasons) and AI usage, so an admin can see why a sync failed. */
export function ActivityPanel({ syncVersion = 0 }: { syncVersion?: number } = {}) {
  const [runs, setRuns] = useState<SyncRunRecord[] | null>(null);
  const [usage, setUsage] = useState<AiUsageSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setFailed(false);
    Promise.allSettled([fetchSyncRuns(5), fetchAiUsage()])
      .then(([runsResult, usageResult]) => {
        if (!active) return;
        const hasRuns = runsResult.status === 'fulfilled';
        const hasUsage = usageResult.status === 'fulfilled';
        setRuns(hasRuns ? runsResult.value : []);
        setUsage(hasUsage ? usageResult.value : null);
        setFailed(!hasRuns && !hasUsage);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [syncVersion, reloadKey]);

  if (loading) {
    return <SkeletonList rows={2} />;
  }

  if (failed) {
    return (
      <div
        role="alert"
        className="flex flex-wrap items-center justify-between gap-3 rounded-[6px] border border-ax-danger-border bg-ax-danger-bg px-4 py-3 text-xs text-ax-danger-text"
      >
        <span className="flex items-center gap-2 font-medium">
          <IconAlert size={15} className="shrink-0" />
          Sync history and AI usage could not be loaded.
        </span>
        <Button variant="secondary" size="sm" onClick={() => setReloadKey((k) => k + 1)}>
          <IconRefresh size={13} />
          <span>Retry</span>
        </Button>
      </div>
    );
  }

  const safeRuns = runs ?? [];
  if (safeRuns.length === 0 && !usage) return null;

  return (
    <div className="space-y-4 rounded-[6px] border border-ax-border bg-ax-surface p-4">
      {usage && (usage.tenantDaily || usage.globalMonthly) && (
        <div className="space-y-3">
          <h2 className="text-sm font-semibold text-ax-text">AI assistant usage</h2>
          {usage.tenantDaily && (
            <UsageBar
              label="Today (this portal)"
              used={usage.tenantDaily.questionsUsed}
              limit={usage.tenantDaily.dailyLimit}
              percent={usage.tenantDaily.percentUsed}
            />
          )}
          {usage.globalMonthly && (
            <UsageBar
              label="This month (whole service)"
              used={usage.globalMonthly.questionsUsed}
              limit={usage.globalMonthly.questionLimit}
              percent={usage.globalMonthly.percentUsed}
            />
          )}
        </div>
      )}

      {safeRuns.length > 0 && (
        <div>
          <h2 className="text-sm font-semibold text-ax-text">Recent syncs</h2>
          <ul className="mt-2 divide-y divide-ax-border text-xs">
            {safeRuns.map((run) => {
              const statusBadge = STATUS_META[run.status] ?? {
                label: 'Unknown',
                tone: 'neutral' as const,
              };
              return (
                <li key={run.id} className="py-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <AudienceBadge label={statusBadge.label} tone={statusBadge.tone} />
                    <span className="tabular-nums text-ax-text-subtle">
                      {formatDateTime(run.startedAt)}
                    </span>
                    <span className="tabular-nums text-ax-text-subtlest">
                      {run.articlesSeen} articles ({run.articlesVisible} visible) · {run.orgsSeen} orgs
                    </span>
                  </div>
                  {(() => {
                    const note = getFriendlySyncRunNote(run.errorMessage);
                    return note ? <p className="mt-1 break-words text-ax-danger-text">{note}</p> : null;
                  })()}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
