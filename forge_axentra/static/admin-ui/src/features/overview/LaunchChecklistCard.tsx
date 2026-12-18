import { IconCheck } from '../../components/ui/Icons';
import type { AdminArticle, AdminNavigateFn, AdminOverview } from '../../types/admin';

interface LaunchChecklistCardProps {
  overview: AdminOverview;
  articles: AdminArticle[];
  orphanLabels: string[];
  syncing: boolean;
  onSyncNow: () => void;
  onNavigate: AdminNavigateFn;
}

export function LaunchChecklistCard({
  overview,
  articles,
  orphanLabels,
  syncing,
  onSyncNow,
  onNavigate,
}: LaunchChecklistCardProps) {
  const hasSpace = Boolean(overview.config.kbSpaceId);
  const hasJsm = Boolean(overview.config.jsmProjectKey);
  const hasSynced = Boolean(overview.lastSyncAt);
  const unlabeledCount = articles.filter((a) => a.visibility === 'hidden_unlabeled').length;
  const audienceGuardClean = unlabeledCount === 0 && orphanLabels.length === 0;

  const steps = [
    {
      id: 'space' as const,
      label: 'Confluence space linked',
      hint: 'Choose client-facing space in setup',
      done: hasSpace,
      actionLabel: 'Configure →',
      onClick: () => onNavigate('wizard'),
    },
    {
      id: 'jsm' as const,
      label: 'JSM project connected',
      hint: 'Link service desk for escalations',
      done: hasJsm,
      actionLabel: 'Configure →',
      onClick: () => onNavigate('wizard'),
    },
    {
      id: 'sync' as const,
      label: 'Knowledge base synced',
      hint: 'Run initial page & organization sync',
      done: hasSynced,
      actionLabel: syncing ? 'Syncing…' : 'Sync now →',
      onClick: onSyncNow,
    },
    {
      id: 'labels' as const,
      label: 'Verify audience labels',
      hint: 'Needed before inviting clients',
      done: audienceGuardClean,
      actionLabel: 'Review →',
      onClick: () => onNavigate('kb', { kbStatusFilter: 'unlabeled' }),
    },
  ];

  const completedCount = steps.filter((s) => s.done).length;
  const pct = Math.round((completedCount / steps.length) * 100);
  const radius = 19;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (pct / 100) * circumference;

  return (
    <div className="flex h-full flex-col rounded-xl border border-ax-border bg-ax-surface p-5 shadow-ax-card">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-ax-text">Launch checklist</h2>
          <p className="mt-0.5 text-xs tabular-nums text-ax-text-subtle">
            {completedCount} of {steps.length} complete
          </p>
        </div>

        <div className="relative flex h-12 w-12 shrink-0 items-center justify-center">
          <svg width="48" height="48" viewBox="0 0 48 48" aria-hidden="true" className="-rotate-90">
            <circle
              cx="24"
              cy="24"
              r={radius}
              fill="none"
              stroke="var(--ax-sunken)"
              strokeWidth="4"
            />
            <circle
              cx="24"
              cy="24"
              r={radius}
              fill="none"
              stroke={pct === 100 ? 'var(--ax-emerald)' : 'var(--ax-accent)'}
              strokeWidth="4"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              className="transition-[stroke-dashoffset] duration-200 ease-[var(--ax-ease)]"
            />
          </svg>
          <span className="absolute text-[11px] font-semibold tabular-nums text-ax-text">
            {pct}%
          </span>
        </div>
      </div>

      <ul className="mt-4 divide-y divide-ax-border/60">
        {steps.map((step) => (
          <li key={step.id} className="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-0">
            <div className="flex min-w-0 items-start gap-2.5">
              {step.done ? (
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-ax-success-bg text-ax-success-text">
                  <IconCheck size={11} />
                </span>
              ) : (
                <span className="mt-0.5 h-5 w-5 shrink-0 rounded-full border border-ax-border-control" />
              )}
              <div className="min-w-0">
                <span
                  className={`block text-xs ${
                    step.done ? 'font-medium text-ax-text-subtle' : 'font-semibold text-ax-text'
                  }`}
                >
                  {step.label}
                </span>
                {!step.done && (
                  <span className="mt-0.5 block text-[11px] text-ax-text-subtlest">
                    {step.hint}
                  </span>
                )}
              </div>
            </div>

            {!step.done && (
              <button
                type="button"
                onClick={step.onClick}
                disabled={syncing && step.id === 'sync'}
                className="shrink-0 cursor-pointer rounded px-1 py-0.5 text-xs font-semibold text-ax-accent hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ax-accent disabled:opacity-50"
              >
                {step.actionLabel}
              </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
