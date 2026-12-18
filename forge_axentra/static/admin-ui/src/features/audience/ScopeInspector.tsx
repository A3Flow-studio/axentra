import type { RefObject } from 'react';
import { AudienceBadge } from '../../components/ui/AudienceBadge';
import { Button } from '../../components/ui/Button';
import { IconCheck, IconLock, IconShield } from '../../components/ui/Icons';
import type { AdminArticle, ClientOrg } from '../../types/admin';

function getBlockedReason(
  article: AdminArticle
): { label: string; tone: 'neutral' | 'warning' | 'info' } {
  const labels = article.rawLabels.map((l) => l.toLowerCase());
  if (labels.includes('aud-internal')) {
    return { label: 'Internal only', tone: 'neutral' };
  }
  if (labels.some((l) => l.startsWith('aud-org-'))) {
    return { label: 'Other org', tone: 'info' };
  }
  return { label: 'Unlabeled', tone: 'warning' };
}

interface ScopeInspectorProps {
  inspectorRef: RefObject<HTMLDivElement | null>;
  inspectedOrg: ClientOrg;
  effectiveSlug: string;
  visibleForInspected: AdminArticle[];
  blockedForInspected: AdminArticle[];
  showLeakSim: boolean;
  onToggleLeakSim: () => void;
  onOpenFullPreview: (url: string, orgCode: string) => void;
}

export function ScopeInspector({
  inspectorRef,
  inspectedOrg,
  effectiveSlug,
  visibleForInspected,
  blockedForInspected,
  showLeakSim,
  onToggleLeakSim,
  onOpenFullPreview,
}: ScopeInspectorProps) {
  const firstBlockedPath = blockedForInspected[0]
    ? `/portal/${effectiveSlug}/articles/${blockedForInspected[0].id}`
    : '';

  return (
    <div
      ref={inspectorRef}
      tabIndex={-1}
      className="rounded-[6px] border border-ax-border bg-ax-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ax-accent"
    >
      <span className="sr-only" role="status" aria-live="polite">
        {`Inspecting ${inspectedOrg.name}: ${visibleForInspected.length} visible pages, ${blockedForInspected.length} blocked pages.`}
      </span>

      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ax-border bg-ax-subtle px-4 py-3">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <IconShield size={16} className="shrink-0 text-ax-accent" />
          <h2 className="text-sm font-semibold text-ax-text">
            Scope inspector — {inspectedOrg.name}
          </h2>
          <AudienceBadge label={`aud-org-${inspectedOrg.code}`} tone="info" />
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            aria-expanded={showLeakSim}
            aria-controls={showLeakSim ? 'scope-leak-sim-panel' : undefined}
            disabled={blockedForInspected.length === 0}
            onClick={onToggleLeakSim}
          >
            <IconLock size={13} />
            {showLeakSim ? 'Hide preview' : 'Preview blocked access'}
          </Button>
        </div>
      </div>

      {showLeakSim && blockedForInspected.length > 0 && (
        <div
          id="scope-leak-sim-panel"
          role="status"
          aria-live="polite"
          className="flex flex-wrap items-center justify-between gap-3 border-b border-ax-accent-border bg-ax-accent-subtle px-4 py-3 text-xs text-ax-text"
        >
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-ax-accent-hover">
              Expected outcome: Hidden (appears unavailable to client)
            </p>
            <p className="mt-0.5 text-ax-text-subtle">
              Based on locally synced audience rules, if a user from{' '}
              <strong>{inspectedOrg.name}</strong> opens{' '}
              <code className="wrap-anywhere rounded-[4px] bg-ax-surface px-1.5 py-0.5 font-mono text-ax-text">
                {firstBlockedPath}
              </code>{' '}
              (“{blockedForInspected[0].title}”), Axentra returns the exact same{' '}
              <strong className="font-semibold text-ax-text">Article not found</strong> screen as a
              nonexistent page.
            </p>
          </div>
          <Button
            variant="primary"
            size="sm"
            onClick={() => onOpenFullPreview(firstBlockedPath, inspectedOrg.code)}
          >
            Open full preview
          </Button>
        </div>
      )}

      <div className="grid divide-y divide-ax-border md:grid-cols-2 md:divide-x md:divide-y-0">
        {/* Allowed Column */}
        <div className="min-w-0 p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-xs font-semibold tabular-nums text-ax-success-text">
              <IconCheck size={14} />
              Visible to {inspectedOrg.name} ({visibleForInspected.length})
            </span>
            <span className="text-[11px] text-ax-text-subtlest">
              aud-all + aud-org-{inspectedOrg.code}
            </span>
          </div>
          {visibleForInspected.length === 0 ? (
            <p className="text-xs text-ax-text-subtlest">No articles currently visible</p>
          ) : (
            <ul className="divide-y divide-ax-border rounded-[4px] border border-ax-border">
              {visibleForInspected.map((article) => {
                const lowerLabels = article.rawLabels.map((l) => l.toLowerCase());
                const orgLabels = lowerLabels.filter((l) => l.startsWith('aud-org-'));
                const hasAll = lowerLabels.includes('aud-all');
                const isOrgSpecific = orgLabels.includes(
                  `aud-org-${inspectedOrg.code.toLowerCase()}`
                );
                let badgeLabel = 'All clients';
                let badgeTone: 'success' | 'info' = 'success';
                if (hasAll) {
                  badgeLabel = 'All clients';
                  badgeTone = 'success';
                } else if (isOrgSpecific && orgLabels.length > 1) {
                  badgeLabel = `Shared (${orgLabels.length} orgs)`;
                  badgeTone = 'info';
                } else if (isOrgSpecific) {
                  badgeLabel = 'Exclusive';
                  badgeTone = 'info';
                }
                return (
                  <li
                    key={article.id}
                    className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
                  >
                    <span className="min-w-0 truncate font-medium text-ax-text" title={article.title}>
                      {article.title}
                    </span>
                    <AudienceBadge label={badgeLabel} tone={badgeTone} />
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Blocked Column */}
        <div className="min-w-0 bg-ax-subtle/60 p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-xs font-semibold tabular-nums text-ax-text-subtle">
              <IconLock size={14} />
              Blocked · Hidden from client ({blockedForInspected.length})
            </span>
            <span className="text-[11px] text-ax-text-subtlest">Never sent to portal or AI</span>
          </div>
          {blockedForInspected.length === 0 ? (
            <p className="text-xs text-ax-text-subtlest">No blocked pages</p>
          ) : (
            <ul className="divide-y divide-ax-border rounded-[4px] border border-ax-border bg-ax-surface">
              {blockedForInspected.map((article) => {
                const reason = getBlockedReason(article);
                return (
                  <li
                    key={article.id}
                    className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
                  >
                    <span className="min-w-0 truncate text-ax-text-subtle" title={article.title}>
                      {article.title}
                    </span>
                    <AudienceBadge label={reason.label} tone={reason.tone} />
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
