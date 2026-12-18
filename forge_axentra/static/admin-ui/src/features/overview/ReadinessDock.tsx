import { useEffect, useState } from 'react';
import { AudienceBadge } from '../../components/ui/AudienceBadge';
import { Button } from '../../components/ui/Button';
import {
  IconCheck,
  IconCheckCircle,
  IconCopy,
  IconRefresh,
  IconSettings,
  IconShield,
} from '../../components/ui/Icons';
import type {
  AdminArticle,
  AdminOverview,
  AdminTab,
  ClientOrg,
  DataSourceMode,
} from '../../types/admin';

interface ReadinessDockProps {
  overview: AdminOverview;
  source: DataSourceMode;
  orgs: ClientOrg[];
  articles: AdminArticle[];
  orphanLabels: string[];
  syncing: boolean;
  onSyncNow: () => void;
  onNavigate: (tab: AdminTab) => void;
}

export function ReadinessDock({
  overview,
  source,
  orgs,
  articles,
  orphanLabels,
  syncing,
  onSyncNow,
  onNavigate,
}: ReadinessDockProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 1800);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const hasSpace = Boolean(overview.config.kbSpaceId);
  const hasJsm = Boolean(overview.config.jsmProjectKey);
  const hasSynced = Boolean(overview.lastSyncAt);
  const unlabeledCount = articles.filter((a) => a.visibility === 'hidden_unlabeled').length;
  const audienceGuardClean = unlabeledCount === 0 && orphanLabels.length === 0;

  const steps = [
    {
      id: 'space' as const,
      label: 'Confluence space linked',
      done: hasSpace,
      actionLabel: 'Configure',
      onClick: () => onNavigate('wizard'),
    },
    {
      id: 'jsm' as const,
      label: 'JSM project connected',
      done: hasJsm,
      actionLabel: 'Configure',
      onClick: () => onNavigate('wizard'),
    },
    {
      id: 'sync' as const,
      label: 'Knowledge base synced',
      done: hasSynced,
      actionLabel: syncing ? 'Syncing…' : 'Sync now',
      onClick: onSyncNow,
    },
    {
      id: 'labels' as const,
      label: 'Audience labels verified',
      done: audienceGuardClean,
      actionLabel: 'Review',
      onClick: () => onNavigate('kb'),
    },
  ];

  const completedCount = steps.filter((s) => s.done).length;
  const pct = Math.round((completedCount / steps.length) * 100);
  const radius = 17;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (pct / 100) * circumference;

  const totalArticles = Math.max(1, articles.length);
  const portalPath = `/portal/${overview.config.slug}`;

  async function handleCopyUrl() {
    try {
      await navigator.clipboard.writeText(portalPath);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <aside aria-label="Portal readiness dock" className="space-y-4">
      {/* 1. Readiness Progress Dock */}
      <div className="ax-enter overflow-hidden rounded-[6px] border border-ax-border bg-ax-surface shadow-[0_1px_2px_rgba(9,30,66,0.04)]">
        <div className="flex items-center justify-between gap-3 bg-ax-brand-navy px-4 py-3.5 text-white">
          <div>
            <div className="text-xs font-medium text-ax-dock-text">Readiness dock</div>
            <div className="mt-0.5 text-sm font-semibold">Portal launch checklist</div>
            <div className="mt-0.5 text-[11px] text-ax-dock-muted tabular-nums">
              {completedCount} of {steps.length} checks complete
            </div>
          </div>

          <div className="relative flex h-11 w-11 shrink-0 items-center justify-center">
            <svg width="44" height="44" viewBox="0 0 44 44" aria-hidden="true" className="-rotate-90">
              <circle
                cx="22"
                cy="22"
                r={radius}
                fill="none"
                stroke="rgba(255,255,255,0.18)"
                strokeWidth="4"
              />
              <circle
                cx="22"
                cy="22"
                r={radius}
                fill="none"
                stroke="var(--ax-brand-cyan)"
                strokeWidth="4"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
                className="transition-all duration-300"
              />
            </svg>
            <span className="absolute text-[11px] font-semibold tabular-nums">{pct}%</span>
          </div>
        </div>

        <ul className="divide-y divide-ax-sunken px-4 py-1">
          {steps.map((step) => (
            <li key={step.label} className="flex items-center justify-between gap-2 py-2.5 text-xs">
              <span className="flex items-center gap-2 text-ax-text">
                {step.done ? (
                  <IconCheckCircle size={15} className="text-ax-success-text" />
                ) : (
                  <span className="h-3.5 w-3.5 shrink-0 rounded-full border-2 border-ax-border-control" />
                )}
                <span className={step.done ? 'font-medium text-ax-text' : 'text-ax-text-subtle'}>
                  {step.label}
                </span>
              </span>

              {!step.done && (
                <button
                  type="button"
                  onClick={step.onClick}
                  disabled={syncing && step.id === 'sync'}
                  className="shrink-0 font-medium text-ax-accent hover:underline disabled:opacity-50"
                >
                  {step.actionLabel}
                </button>
              )}
            </li>
          ))}
        </ul>

        <div className="flex items-center justify-between gap-2 border-t border-ax-sunken bg-ax-subtle px-4 py-2.5 text-xs">
          <span className="text-ax-text-subtle">
            {hasSynced
              ? `Last sync ${new Date(overview.lastSyncAt as string).toLocaleString([], {
                  month: 'short',
                  day: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                })} · Auto-syncs hourly`
              : 'No sync recorded yet · Auto-syncs hourly'}
          </span>
          <button
            type="button"
            onClick={onSyncNow}
            disabled={syncing}
            className="inline-flex items-center gap-1 font-medium text-ax-accent hover:underline disabled:opacity-50"
          >
            <IconRefresh size={12} className={syncing ? 'animate-spin' : ''} />
            <span>{syncing ? 'Syncing…' : 'Sync'}</span>
          </button>
        </div>
      </div>

      {/* 2. Organization Scope Snapshot */}
      <div className="ax-enter rounded-[6px] border border-ax-border bg-ax-surface p-4 shadow-[0_1px_2px_rgba(9,30,66,0.04)]">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-ax-text-subtle">
            Organization scope
          </h3>
          <AudienceBadge label="Default deny" tone="info" />
        </div>
        <p className="mt-1.5 text-[11px] text-ax-text-subtlest">
          Pages visible to each org, including shared public pages.
        </p>

        <div className="mt-3 space-y-3">
          {orgs.length === 0 ? (
            <p className="text-xs text-ax-text-subtlest">No client organizations synced yet.</p>
          ) : (
            orgs.map((org) => {
              const ratio = Math.min(100, Math.round((org.visibleArticleCount / totalArticles) * 100));
              const initial = org.name.replace(/^PT\s+/i, '').charAt(0).toUpperCase() || 'O';
              return (
                <div key={org.id} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-ax-accent-subtle text-[11px] font-semibold text-ax-accent">
                        {initial}
                      </span>
                      <span className="truncate font-medium text-ax-text">{org.name}</span>
                      <code className="rounded bg-ax-subtle px-1.5 py-0.5 font-mono text-[10px] text-ax-text-subtle ring-1 ring-ax-border">
                        aud-org-{org.code}
                      </code>
                    </div>
                    <span className="shrink-0 tabular-nums text-ax-text-subtle">
                      {org.visibleArticleCount} pages
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-ax-sunken">
                    <div
                      className="h-full rounded-full bg-ax-accent transition-all duration-300"
                      style={{ width: `${ratio}%` }}
                    />
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="mt-3.5 border-t border-ax-sunken pt-3">
          <button
            type="button"
            onClick={() => onNavigate('audience')}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-ax-accent hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ax-accent"
          >
            <IconShield size={13} />
            <span>Open Scope Inspector →</span>
          </button>
        </div>
      </div>

      {/* 3. Portal Endpoint & Environment */}
      <div className="ax-enter rounded-[6px] border border-ax-border bg-ax-surface p-4 shadow-[0_1px_2px_rgba(9,30,66,0.04)]">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-ax-text-subtle">
            Portal endpoint
          </h3>
          <AudienceBadge
            label={source === 'remote' ? 'Forge Remote' : 'Mock preview'}
            tone={source === 'remote' ? 'success' : 'neutral'}
          />
        </div>

        <div className="mt-2.5 flex items-center justify-between gap-2 rounded-[6px] border border-ax-border bg-ax-subtle px-2.5 py-1.5">
          <code className="truncate font-mono text-xs text-ax-text">{portalPath}</code>
          <Button
            variant="subtle"
            size="sm"
            onClick={() => void handleCopyUrl()}
            aria-label="Copy portal path"
            className="h-7 px-2 text-xs"
          >
            {copied ? (
              <>
                <IconCheck size={12} className="text-ax-success-text" />
                <span className="text-ax-success-text">Copied</span>
              </>
            ) : (
              <>
                <IconCopy size={12} />
                <span>Copy</span>
              </>
            )}
          </Button>
        </div>

        <div className="mt-3 flex items-center justify-between text-xs text-ax-text-subtle">
          <span className="truncate">{overview.config.portalTitle}</span>
          <button
            type="button"
            onClick={() => onNavigate('settings')}
            className="inline-flex items-center gap-1 font-medium text-ax-accent hover:underline"
          >
            <IconSettings size={12} />
            <span>Settings</span>
          </button>
        </div>
      </div>
    </aside>
  );
}
