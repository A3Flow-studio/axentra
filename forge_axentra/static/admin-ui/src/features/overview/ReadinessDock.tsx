import { useEffect, useState } from 'react';
import { AudienceBadge } from '../../components/ui/AudienceBadge';
import { Button } from '../../components/ui/Button';
import {
  IconCheck,
  IconCheckCircle,
  IconCopy,
  IconShield,
} from '../../components/ui/Icons';
import type {
  AdminArticle,
  AdminNavigateFn,
  AdminOverview,
  ClientOrg,
  DataSourceMode,
} from '../../types/admin';
import { formatShortDateTime } from '../../utils/formatDate';
import { stripTrailingSlashes } from '../../utils/urlSafety';

interface ReadinessDockProps {
  overview: AdminOverview;
  source: DataSourceMode;
  orgs: ClientOrg[];
  articles: AdminArticle[];
  orphanLabels: string[];
  syncing: boolean;
  onSyncNow: () => void;
  onNavigate: AdminNavigateFn;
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
  const [copyError, setCopyError] = useState<string | null>(null);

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
      onClick: () => onNavigate('kb', { kbStatusFilter: 'unlabeled' }),
    },
  ];

  const completedCount = steps.filter((s) => s.done).length;
  const pct = Math.round((completedCount / steps.length) * 100);
  const radius = 17;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (pct / 100) * circumference;

  const totalArticles = Math.max(1, articles.length);
  const portalPath = `/portal/${overview.config.slug}`;
  const rawBase = import.meta.env.VITE_PORTAL_BASE_URL || 'https://axentra-rose.vercel.app';
  const portalUrl = `${stripTrailingSlashes(rawBase)}/portal/${encodeURIComponent(overview.config.slug)}`;
  const visibleOrgs = orgs.slice(0, 5);

  async function handleCopyUrl() {
    setCopyError(null);
    try {
      await navigator.clipboard.writeText(portalUrl);
      setCopied(true);
    } catch {
      setCopied(false);
      setCopyError('Clipboard unavailable here. Copy the portal path manually.');
    }
  }

  return (
    <aside aria-label="Portal readiness & scope summary" className="space-y-4">
      {/* 1. Portal Launch Checklist — shown only while setup/guard checks remain incomplete */}
      {pct < 100 && (
        <div className="overflow-hidden rounded-[6px] border border-ax-border bg-ax-surface">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ax-border bg-ax-subtle px-4 py-3 text-ax-text">
            <div className="min-w-0">
              <h2 className="text-sm font-semibold">Portal launch checklist</h2>
              <div className="mt-0.5 text-[11px] tabular-nums text-ax-text-subtle">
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
                  stroke="var(--ax-sunken)"
                  strokeWidth="4"
                />
                <circle
                  cx="22"
                  cy="22"
                  r={radius}
                  fill="none"
                  stroke="var(--ax-accent)"
                  strokeWidth="4"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={dashOffset}
                  className="transition-[stroke-dashoffset] duration-200"
                />
              </svg>
              <span className="absolute text-[11px] font-semibold tabular-nums text-ax-text">
                {pct}%
              </span>
            </div>
          </div>

          <ul id="readiness-checklist-body" className="divide-y divide-ax-sunken px-4 py-1">
            {steps.map((step) => (
              <li key={step.id} className="flex items-center justify-between gap-2 py-2.5 text-xs">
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
                    className="min-h-6 shrink-0 rounded-[4px] px-1 font-medium text-ax-accent hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ax-accent disabled:opacity-50"
                  >
                    {step.actionLabel}
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* 2. Organization Scope Snapshot */}
      <div className="rounded-[6px] border border-ax-border bg-ax-surface p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-ax-text-subtle">
            Organization scope
          </h2>
          <span className="text-[11px] font-medium tabular-nums text-ax-text-subtlest">
            {orgs.length} {orgs.length === 1 ? 'org' : 'orgs'}
          </span>
        </div>
        <p className="mt-1.5 text-[11px] text-ax-text-subtlest">
          Pages visible to each org, including shared public pages.
        </p>

        <div className="mt-3 space-y-3">
          {orgs.length === 0 ? (
            <p className="text-xs text-ax-text-subtlest">No client organizations synced yet.</p>
          ) : (
            visibleOrgs.map((org) => {
              const ratio = Math.min(100, Math.round((org.visibleArticleCount / totalArticles) * 100));
              const initial = org.name.trim().charAt(0).toUpperCase() || 'O';
              return (
                <div key={org.id} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-ax-accent-subtle text-[11px] font-semibold text-ax-accent">
                        {initial}
                      </span>
                      <span className="truncate font-medium text-ax-text">{org.name}</span>
                      <code className="shrink-0 rounded-[4px] bg-ax-subtle px-1.5 py-0.5 font-mono text-[10px] text-ax-text-subtle ring-1 ring-ax-border">
                        aud-org-{org.code}
                      </code>
                    </div>
                    <span className="shrink-0 tabular-nums text-ax-text-subtle">
                      {org.visibleArticleCount} pages
                    </span>
                  </div>
                  <div
                    role="progressbar"
                    aria-valuenow={ratio}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label={`${org.name} visible page coverage`}
                    className="h-1.5 w-full overflow-hidden rounded-full bg-ax-sunken"
                  >
                    <div
                      className="h-full rounded-full bg-ax-accent transition-[width] duration-200"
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
            onClick={() => onNavigate('audience', { audienceSubTab: 'rules' })}
            className="inline-flex min-h-6 items-center gap-1.5 rounded-[4px] px-1 text-xs font-medium text-ax-accent hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ax-accent"
          >
            <IconShield size={13} />
            <span>
              {orgs.length > 5
                ? `View all ${orgs.length} in Scope Inspector →`
                : 'Open Scope Inspector →'}
            </span>
          </button>
        </div>
      </div>

      {/* 3. Portal Endpoint & Sync Status */}
      <div className="rounded-[6px] border border-ax-border bg-ax-surface p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-ax-text-subtle">
            Portal endpoint
          </h2>
          <AudienceBadge
            label={source === 'remote' ? 'Connected' : 'Sample mode'}
            tone={source === 'remote' ? 'success' : 'neutral'}
          />
        </div>

        <span className="sr-only" role="status" aria-live="polite">
          {copied ? 'Portal URL copied to clipboard.' : copyError ?? ''}
        </span>

        <div className="mt-2.5 flex items-center justify-between gap-2 rounded-[4px] border border-ax-border bg-ax-subtle px-2.5 py-1.5">
          <code className="min-w-0 truncate font-mono text-xs text-ax-text" title={portalUrl}>
            {portalPath}
          </code>
          <Button
            variant="subtle"
            size="sm"
            onClick={() => void handleCopyUrl()}
            aria-label={copied ? 'Portal URL copied' : 'Copy portal URL'}
            className="h-7 shrink-0 px-2 text-xs"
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

        {copyError && (
          <p role="alert" className="mt-1.5 text-[11px] text-ax-danger-text">
            {copyError}
          </p>
        )}

        <div className="mt-2.5 space-y-1 border-t border-ax-sunken pt-2.5 text-xs text-ax-text-subtle">
          <span className="block truncate font-medium text-ax-text" title={overview.config.portalTitle}>
            {overview.config.portalTitle}
          </span>
          <span className="block text-[11px] tabular-nums text-ax-text-subtlest">
            {hasSynced
              ? `Last sync ${formatShortDateTime(overview.lastSyncAt)} · Auto-syncs hourly`
              : 'No sync recorded yet · Auto-syncs hourly'}
          </span>
        </div>
      </div>
    </aside>
  );
}
