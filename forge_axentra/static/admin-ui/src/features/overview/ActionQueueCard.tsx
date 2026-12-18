import { useState } from 'react';
import { AudienceBadge } from '../../components/ui/AudienceBadge';
import { Button } from '../../components/ui/Button';
import {
  IconAlert,
  IconCheckCircle,
  IconExternalLink,
  IconInbox,
} from '../../components/ui/Icons';
import type { AdminArticle, AdminTab, UnansweredQuestionGroup } from '../../types/admin';
import { safeExternalUrl } from '../../utils/urlSafety';

type QueueTab = 'visibility' | 'gaps';

interface ActionQueueCardProps {
  articles: AdminArticle[];
  orphanLabels: string[];
  questions: UnansweredQuestionGroup[];
  onNavigate: (tab: AdminTab) => void;
}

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

  return (
    <div className="ax-enter rounded-[8px] border border-[#DFE1E6] bg-white shadow-[0_1px_2px_rgba(9,30,66,0.04)]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DFE1E6] px-4 py-3.5 sm:px-5">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-[6px] bg-[#E9F2FF] text-[#0C66E4]">
            <IconInbox size={15} />
          </span>
          <div>
            <h2 className="text-sm font-semibold text-[#172B4D]">Action queue</h2>
            <p className="text-xs text-[#44546F]">
              Review hidden Confluence pages and client knowledge gaps.
            </p>
          </div>
        </div>

        <div
          role="tablist"
          aria-label="Action queue views"
          className="inline-flex rounded-[6px] border border-[#DFE1E6] bg-[#F7F8F9] p-0.5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'visibility'}
            onClick={() => setActiveTab('visibility')}
            className={`inline-flex items-center gap-1.5 rounded-[4px] px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0C66E4] ${
              activeTab === 'visibility'
                ? 'bg-white text-[#172B4D] shadow-[0_1px_2px_rgba(9,30,66,0.08)]'
                : 'text-[#44546F] hover:text-[#172B4D]'
            }`}
          >
            <span>Visibility review</span>
            <span
              className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ${
                visibilityCount > 0
                  ? 'bg-[#FFF7D6] text-[#974F0C]'
                  : 'bg-[#DCFFF1] text-[#1F845A]'
              }`}
            >
              {visibilityCount}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'gaps'}
            onClick={() => setActiveTab('gaps')}
            className={`inline-flex items-center gap-1.5 rounded-[4px] px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0C66E4] ${
              activeTab === 'gaps'
                ? 'bg-white text-[#172B4D] shadow-[0_1px_2px_rgba(9,30,66,0.08)]'
                : 'text-[#44546F] hover:text-[#172B4D]'
            }`}
          >
            <span>Knowledge gaps</span>
            <span className="rounded-full bg-[#E9F2FF] px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-[#0C66E4]">
              {questions.length}
            </span>
          </button>
        </div>
      </div>

      <div className="p-4 sm:p-5">
        {activeTab === 'visibility' ? (
          visibilityCount === 0 ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[6px] border border-[#BAF3DB] bg-[#DCFFF1]/60 px-4 py-3 text-xs text-[#164B35]">
              <span className="flex items-center gap-2 font-medium">
                <IconCheckCircle size={16} className="text-[#1F845A]" />
                All synced Confluence pages have valid audience labels and matching JSM organization codes.
              </span>
              <button
                type="button"
                onClick={() => onNavigate('kb')}
                className="font-medium text-[#0C66E4] hover:underline"
              >
                Browse Knowledge base
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              {orphanLabels.map((label) => (
                <div
                  key={label}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-[6px] border border-[#FFD5D2] bg-[#FFECEB]/70 px-3.5 py-2.5"
                >
                  <div className="flex items-start gap-2.5">
                    <IconAlert size={15} className="mt-0.5 text-[#AE2E24]" />
                    <div>
                      <div className="text-xs font-semibold text-[#172B4D]">
                        Unmatched Confluence label{' '}
                        <code className="rounded bg-white px-1.5 py-0.5 font-mono text-[11px] text-[#AE2E24]">
                          {label}
                        </code>
                      </div>
                      <p className="mt-0.5 text-xs text-[#44546F]">
                        No JSM organization uses this code. Pages with only this label remain hidden.
                      </p>
                    </div>
                  </div>
                  <Button variant="secondary" size="sm" onClick={() => onNavigate('audience')}>
                    Fix org codes
                  </Button>
                </div>
              ))}

              {unlabeledArticles.map((article) => (
                <div
                  key={article.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-[6px] border border-[#DFE1E6] bg-[#FAFBFC] px-3.5 py-2.5 transition-colors hover:border-[#C1C7D0]"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-sm font-medium text-[#172B4D]">
                        {article.title}
                      </span>
                      <AudienceBadge label="Hidden (default deny)" tone="warning" />
                    </div>
                    <p className="mt-0.5 text-xs text-[#44546F]">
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
                          className="inline-flex h-8 items-center gap-1 rounded-[3px] border border-[#DFE1E6] bg-white px-2.5 text-xs font-medium text-[#172B4D] hover:bg-[#F7F8F9]"
                        >
                          <span>Open in Confluence</span>
                          <IconExternalLink size={12} />
                        </a>
                      ) : null;
                    })()}
                    <Button variant="subtle" size="sm" onClick={() => onNavigate('kb')}>
                      Manage in KB
                    </Button>
                  </div>
                </div>
              ))}

              {unmatchedArticles.map((article) => (
                <div
                  key={article.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-[6px] border border-[#DFE1E6] bg-[#FAFBFC] px-3.5 py-2.5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-sm font-medium text-[#172B4D]">
                        {article.title}
                      </span>
                      <AudienceBadge label="Unmatched label" tone="danger" />
                    </div>
                    <p className="mt-0.5 text-xs text-[#44546F]">
                      Labels: {article.rawLabels.join(', ')}
                    </p>
                  </div>
                  <Button variant="secondary" size="sm" onClick={() => onNavigate('audience')}>
                    Map org code
                  </Button>
                </div>
              ))}
            </div>
          )
        ) : questions.length === 0 ? (
          <div className="rounded-[6px] border border-[#DFE1E6] bg-[#F7F8F9] px-4 py-4 text-xs text-[#44546F]">
            No unanswered client questions logged in the last 7 days.
          </div>
        ) : (
          <div className="space-y-2.5">
            {questions.slice(0, 3).map((q) => (
              <div
                key={q.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-[6px] border border-[#DFE1E6] bg-[#FAFBFC] px-3.5 py-2.5 transition-colors hover:border-[#C1C7D0]"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center rounded-full bg-[#E9F2FF] px-2 py-0.5 text-[11px] font-semibold tabular-nums text-[#0C66E4]">
                      {q.count}× asked
                    </span>
                    <span className="text-sm font-medium text-[#172B4D]">
                      {q.normalizedQuestion}
                    </span>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-[#626F86]">
                    <span>Requested by:</span>
                    {q.orgs.map((org) => (
                      <span
                        key={org}
                        className="rounded bg-white px-1.5 py-0.5 text-[11px] font-medium text-[#44546F] ring-1 ring-[#DFE1E6]"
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
                      className="inline-flex h-8 items-center gap-1 rounded-[3px] border border-[#DFE1E6] bg-white px-2.5 text-xs font-medium text-[#0C66E4] hover:bg-[#F7FAFF]"
                    >
                      <span>Draft page</span>
                      <IconExternalLink size={12} />
                    </a>
                  ) : null;
                })()}
              </div>
            ))}

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={() => onNavigate('kb')}
                className="text-xs font-medium text-[#0C66E4] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0C66E4]"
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
