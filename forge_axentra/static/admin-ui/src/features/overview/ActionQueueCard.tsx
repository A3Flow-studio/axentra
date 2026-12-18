import { useRef, useState, type KeyboardEvent } from 'react';
import { AudienceBadge } from '../../components/ui/AudienceBadge';
import { Button } from '../../components/ui/Button';
import {
  IconAlert,
  IconCheckCircle,
  IconExternalLink,
  IconInbox,
} from '../../components/ui/Icons';
import type { AdminArticle, AdminNavigateFn, UnansweredQuestionGroup } from '../../types/admin';
import { openExternalUrl, safeExternalUrl } from '../../utils/urlSafety';

type QueueTab = 'visibility' | 'gaps';

interface ActionQueueCardProps {
  articles: AdminArticle[];
  orphanLabels: string[];
  questions: UnansweredQuestionGroup[];
  onNavigate: AdminNavigateFn;
}

const MAX_INLINE_ITEMS = 5;

export function ActionQueueCard({
  articles,
  orphanLabels,
  questions,
  onNavigate,
}: ActionQueueCardProps) {
  const unlabeledArticles = articles.filter((a) => a.visibility === 'hidden_unlabeled');
  const unmatchedArticles = articles.filter((a) => a.visibility === 'hidden_unmatched');
  const uncoveredOrphanLabels = orphanLabels.filter(
    (label) =>
      !unmatchedArticles.some((a) =>
        a.rawLabels.some((raw) => raw.toLowerCase() === label.toLowerCase())
      )
  );
  const visibilityCount =
    unlabeledArticles.length + unmatchedArticles.length + uncoveredOrphanLabels.length;

  const [activeTab, setActiveTab] = useState<QueueTab>(
    visibilityCount > 0 ? 'visibility' : 'gaps'
  );
  const visibilityTabRef = useRef<HTMLButtonElement>(null);
  const gapsTabRef = useRef<HTMLButtonElement>(null);

  function handleTabKeyDown(e: KeyboardEvent<HTMLButtonElement>, current: QueueTab) {
    let next: QueueTab | null = null;
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      next = current === 'visibility' ? 'gaps' : 'visibility';
    } else if (e.key === 'Home') {
      next = 'visibility';
    } else if (e.key === 'End') {
      next = 'gaps';
    }
    if (!next) return;
    e.preventDefault();
    setActiveTab(next);
    (next === 'visibility' ? visibilityTabRef : gapsTabRef).current?.focus();
  }

  return (
    <div className="rounded-[6px] border border-ax-border bg-ax-surface">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ax-border px-4 py-3.5 sm:px-5">
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[4px] bg-ax-accent-subtle text-ax-accent">
            <IconInbox size={15} />
          </span>
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-ax-text">Action queue</h2>
            <p className="text-xs text-ax-text-subtle">
              Review hidden Confluence pages and client knowledge gaps.
            </p>
          </div>
        </div>

        <div
          role="tablist"
          aria-label="Action queue views"
          className="inline-flex rounded-[4px] border border-ax-border bg-ax-subtle p-0.5"
        >
          <button
            ref={visibilityTabRef}
            id="action-queue-tab-visibility"
            type="button"
            role="tab"
            tabIndex={activeTab === 'visibility' ? 0 : -1}
            aria-selected={activeTab === 'visibility'}
            aria-controls="action-queue-panel"
            onClick={() => setActiveTab('visibility')}
            onKeyDown={(e) => handleTabKeyDown(e, 'visibility')}
            className={`inline-flex min-h-7 items-center gap-1.5 rounded-[4px] px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ax-accent ${
              activeTab === 'visibility'
                ? 'bg-ax-surface text-ax-text shadow-[var(--ax-shadow-control)]'
                : 'text-ax-text-subtle hover:text-ax-text'
            }`}
          >
            <span>Visibility review</span>
            <span
              className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ${
                visibilityCount > 0
                  ? 'bg-ax-warning-bg text-ax-warning-text'
                  : 'bg-ax-success-bg text-ax-success-text'
              }`}
            >
              {visibilityCount}
            </span>
          </button>

          <button
            ref={gapsTabRef}
            id="action-queue-tab-gaps"
            type="button"
            role="tab"
            tabIndex={activeTab === 'gaps' ? 0 : -1}
            aria-selected={activeTab === 'gaps'}
            aria-controls="action-queue-panel"
            onClick={() => setActiveTab('gaps')}
            onKeyDown={(e) => handleTabKeyDown(e, 'gaps')}
            className={`inline-flex min-h-7 items-center gap-1.5 rounded-[4px] px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ax-accent ${
              activeTab === 'gaps'
                ? 'bg-ax-surface text-ax-text shadow-[var(--ax-shadow-control)]'
                : 'text-ax-text-subtle hover:text-ax-text'
            }`}
          >
            <span>Knowledge gaps</span>
            <span className="rounded-full bg-ax-accent-subtle px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-ax-accent">
              {questions.length}
            </span>
          </button>
        </div>
      </div>

      <div
        id="action-queue-panel"
        role="tabpanel"
        aria-labelledby={
          activeTab === 'visibility'
            ? 'action-queue-tab-visibility'
            : 'action-queue-tab-gaps'
        }
        className="p-4 sm:p-5"
      >
        {activeTab === 'visibility' ? (
          visibilityCount === 0 ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[6px] border border-ax-success-border bg-ax-success-bg/60 px-4 py-3 text-xs text-ax-success-text">
              <span className="flex items-center gap-2 font-medium">
                <IconCheckCircle size={16} className="text-ax-success-text" />
                All synced Confluence pages have valid audience labels and matching JSM organization codes.
              </span>
              <button
                type="button"
                onClick={() => onNavigate('kb', { kbStatusFilter: 'all' })}
                className="min-h-6 rounded-[4px] px-1 font-medium text-ax-accent hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ax-accent"
              >
                Browse Knowledge base
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              {uncoveredOrphanLabels.slice(0, MAX_INLINE_ITEMS).map((label) => (
                <div
                  key={label}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-[6px] border border-ax-danger-border bg-ax-danger-bg/70 px-3.5 py-2.5"
                >
                  <div className="flex min-w-0 flex-1 items-start gap-2.5">
                    <IconAlert size={15} className="mt-0.5 shrink-0 text-ax-danger-text" />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-ax-text">
                        Unmatched Confluence label{' '}
                        <code className="rounded-[4px] bg-ax-surface px-1.5 py-0.5 font-mono text-[11px] text-ax-danger-text">
                          {label}
                        </code>
                      </div>
                      <p className="mt-0.5 text-xs text-ax-text-subtle">
                        No JSM organization uses this code. Pages with only this label remain hidden.
                      </p>
                    </div>
                  </div>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => onNavigate('audience', { audienceSubTab: 'rules' })}
                  >
                    Fix org codes
                  </Button>
                </div>
              ))}

              {uncoveredOrphanLabels.length > MAX_INLINE_ITEMS && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => onNavigate('audience', { audienceSubTab: 'rules' })}
                    className="min-h-6 rounded-[4px] px-1 text-xs font-medium text-ax-accent hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ax-accent"
                  >
                    View all {uncoveredOrphanLabels.length} unmatched labels in Audience →
                  </button>
                </div>
              )}

              {unlabeledArticles.slice(0, MAX_INLINE_ITEMS).map((article) => (
                <div
                  key={article.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-[6px] border border-ax-border bg-ax-subtle px-3.5 py-2.5 transition-colors hover:border-ax-border-control"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-sm font-medium text-ax-text">
                        {article.title}
                      </span>
                      <AudienceBadge label="Hidden · Unlabeled" tone="warning" />
                    </div>
                    <p className="mt-0.5 text-xs text-ax-text-subtle">
                      Missing <code className="font-mono">aud-all</code> or{' '}
                      <code className="font-mono">aud-org-&lt;code&gt;</code> label in Confluence.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {(() => {
                      const safeUrl = safeExternalUrl(article.confluenceUrl);
                      return safeUrl ? (
                        <a
                          href={safeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Open ${article.title} in Confluence`}
                          onClick={(e) => openExternalUrl(e, safeUrl)}
                          className="inline-flex h-8 items-center gap-1 rounded-[4px] border border-ax-border-control bg-ax-surface px-2.5 text-xs font-medium text-ax-text hover:bg-ax-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ax-accent"
                        >
                          <span>Open in Confluence</span>
                          <IconExternalLink size={12} />
                        </a>
                      ) : null;
                    })()}
                    <Button
                      variant="subtle"
                      size="sm"
                      onClick={() => onNavigate('kb', { kbStatusFilter: 'unlabeled' })}
                    >
                      Manage in KB
                    </Button>
                  </div>
                </div>
              ))}

              {unlabeledArticles.length > MAX_INLINE_ITEMS && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => onNavigate('kb', { kbStatusFilter: 'unlabeled' })}
                    className="min-h-6 rounded-[4px] px-1 text-xs font-medium tabular-nums text-ax-accent hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ax-accent"
                  >
                    View all {unlabeledArticles.length} unlabeled pages →
                  </button>
                </div>
              )}

              {unmatchedArticles.slice(0, MAX_INLINE_ITEMS).map((article) => (
                <div
                  key={article.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-[6px] border border-ax-border bg-ax-subtle px-3.5 py-2.5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-sm font-medium text-ax-text">
                        {article.title}
                      </span>
                      <AudienceBadge label="Unmatched label" tone="danger" />
                    </div>
                    <p className="mt-0.5 text-xs text-ax-text-subtle">
                      Labels: {article.rawLabels.join(', ')}
                    </p>
                  </div>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => onNavigate('audience', { audienceSubTab: 'rules' })}
                  >
                    Map org code
                  </Button>
                </div>
              ))}

              {unmatchedArticles.length > MAX_INLINE_ITEMS && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => onNavigate('kb', { kbStatusFilter: 'unmatched' })}
                    className="min-h-6 rounded-[4px] px-1 text-xs font-medium tabular-nums text-ax-accent hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ax-accent"
                  >
                    View all {unmatchedArticles.length} unmatched pages →
                  </button>
                </div>
              )}
            </div>
          )
        ) : questions.length === 0 ? (
          <div className="rounded-[6px] border border-ax-border bg-ax-subtle px-4 py-4 text-xs text-ax-text-subtle">
            No unanswered client questions logged in the last 7 days.
          </div>
        ) : (
          <div className="space-y-2.5">
            {questions.slice(0, 3).map((q) => (
              <div
                key={q.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-[6px] border border-ax-border bg-ax-subtle px-3.5 py-2.5 transition-colors hover:border-ax-border-control"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <AudienceBadge label={`${q.count}× asked`} tone="info" />
                    <span className="text-sm font-medium text-ax-text">
                      {q.normalizedQuestion}
                    </span>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-ax-text-subtlest">
                    <span>Requested by:</span>
                    {q.orgs.map((org) => (
                      <span
                        key={org}
                        className="rounded-[4px] bg-ax-surface px-1.5 py-0.5 text-[11px] font-medium text-ax-text-subtle ring-1 ring-ax-border"
                      >
                        {org}
                      </span>
                    ))}
                  </div>
                </div>
                {(() => {
                  const safeUrl = safeExternalUrl(q.createArticleUrl);
                  return safeUrl ? (
                    <a
                      href={safeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Write Confluence page for ${q.normalizedQuestion}`}
                      onClick={(e) => openExternalUrl(e, safeUrl)}
                      className="inline-flex h-8 items-center gap-1 rounded-[4px] border border-ax-border-control bg-ax-surface px-2.5 text-xs font-medium text-ax-accent hover:bg-ax-accent-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ax-accent"
                    >
                      <span>Write page in Confluence</span>
                      <IconExternalLink size={12} />
                    </a>
                  ) : null;
                })()}
              </div>
            ))}

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={() => onNavigate('kb', { kbExpandUnanswered: true })}
                className="min-h-6 rounded-[4px] px-1 text-xs font-medium text-ax-accent hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ax-accent"
              >
                View all in Knowledge base →
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
