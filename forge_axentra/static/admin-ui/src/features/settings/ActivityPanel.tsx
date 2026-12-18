import { useEffect, useState } from 'react';
import { fetchAiUsage, fetchSyncRuns, type AiUsageSummary, type SyncRunRecord } from '../../services/forgeRemote';
import { formatDateTime } from '../../utils/formatDate';
import { getFriendlySyncRunNote } from '../../utils/friendlyError';

const STATUS_STYLE: Record<string, string> = {
  success: 'bg-ax-success-bg text-ax-success-text',
  failed: 'bg-ax-danger-bg text-ax-danger-text',
  running: 'bg-ax-accent-subtle text-ax-accent-hover',
};

function UsageBar({ label, used, limit, percent }: { label: string; used: number; limit: number; percent: number }) {
  const pct = Math.max(0, Math.min(100, percent || 0));
  return (
    <div>
      <div className="flex items-center justify-between text-xs text-ax-text-subtle">
        <span>{label}</span>
        <span className="tabular-nums">
          {used} / {limit > 0 ? limit : 'no limit'}
        </span>
      </div>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-ax-border">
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
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    setFailed(false);
    Promise.all([fetchSyncRuns(5), fetchAiUsage()])
      .then(([r, u]) => {
        if (!active) return;
        setRuns(r);
        setUsage(u);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [syncVersion]);

  if (failed) {
    return (
      <p className="rounded-[4px] border border-ax-border bg-ax-surface p-4 text-xs text-ax-text-subtlest">
        Sync history and AI usage could not be loaded.
      </p>
    );
  }
  if (runs === null) return null;
  if (runs.length === 0 && !usage) return null;

  return (
    <div className="space-y-4 rounded-[4px] border border-ax-border bg-ax-surface p-4">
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

      {runs.length > 0 && (
        <div>
          <h2 className="text-sm font-semibold text-ax-text">Recent syncs</h2>
          <ul className="mt-2 divide-y divide-ax-border text-xs">
            {runs.map((run) => (
              <li key={run.id} className="py-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-[4px] px-1.5 py-0.5 font-semibold ${STATUS_STYLE[run.status] ?? 'bg-ax-neutral-bg text-ax-text-subtle'}`}
                  >
                    {run.status}
                  </span>
                  <span className="tabular-nums text-ax-text-subtle">{formatDateTime(run.startedAt)}</span>
                  <span className="tabular-nums text-ax-text-subtlest">
                    {run.articlesSeen} articles ({run.articlesVisible} visible) · {run.orgsSeen} orgs
                  </span>
                </div>
                {(() => {
                  const note = getFriendlySyncRunNote(run.errorMessage);
                  return note ? <p className="mt-1 break-words text-ax-danger-text">{note}</p> : null;
                })()}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
