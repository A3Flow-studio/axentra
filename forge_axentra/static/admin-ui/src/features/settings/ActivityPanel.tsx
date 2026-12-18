import { useEffect, useState } from 'react';
import { fetchAiUsage, fetchSyncRuns, type AiUsageSummary, type SyncRunRecord } from '../../services/forgeRemote';
import { getFriendlySyncRunNote } from '../../utils/friendlyError';

const STATUS_STYLE: Record<string, string> = {
  success: 'bg-[#DCFFF1] text-[#216E4E]',
  failed: 'bg-[#FFECEB] text-[#AE2E24]',
  running: 'bg-[#E9F2FF] text-[#0055CC]',
};

function formatWhen(value: string | null): string {
  if (!value) return '-';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? '-' : d.toLocaleString();
}

function UsageBar({ label, used, limit, percent }: { label: string; used: number; limit: number; percent: number }) {
  const pct = Math.max(0, Math.min(100, percent || 0));
  return (
    <div>
      <div className="flex items-center justify-between text-xs text-[#44546F]">
        <span>{label}</span>
        <span>
          {used} / {limit > 0 ? limit : 'no limit'}
        </span>
      </div>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[#DFE1E6]">
        <div
          className={`h-full ${pct >= 90 ? 'bg-[#C9372C]' : pct >= 70 ? 'bg-[#E56910]' : 'bg-[#1F845A]'}`}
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
      <p className="rounded-[3px] border border-[#DFE1E6] bg-white p-4 text-xs text-[#626F86]">
        Sync history and AI usage could not be loaded.
      </p>
    );
  }
  if (runs === null) return null;
  if (runs.length === 0 && !usage) return null;

  return (
    <div className="space-y-4 rounded-[3px] border border-[#DFE1E6] bg-white p-4">
      {usage && (usage.tenantDaily || usage.globalMonthly) && (
        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-[#172B4D]">AI assistant usage</h3>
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
          <h3 className="text-sm font-semibold text-[#172B4D]">Recent syncs</h3>
          <ul className="mt-2 divide-y divide-[#DFE1E6] text-xs">
            {runs.map((run) => (
              <li key={run.id} className="py-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-[3px] px-1.5 py-0.5 font-semibold ${STATUS_STYLE[run.status] ?? 'bg-[#F1F2F4] text-[#44546F]'}`}
                  >
                    {run.status}
                  </span>
                  <span className="text-[#44546F]">{formatWhen(run.startedAt)}</span>
                  <span className="text-[#626F86]">
                    {run.articlesSeen} articles ({run.articlesVisible} visible) · {run.orgsSeen} orgs
                  </span>
                </div>
                {(() => {
                  const note = getFriendlySyncRunNote(run.errorMessage);
                  return note ? <p className="mt-1 break-words text-[#AE2E24]">{note}</p> : null;
                })()}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
