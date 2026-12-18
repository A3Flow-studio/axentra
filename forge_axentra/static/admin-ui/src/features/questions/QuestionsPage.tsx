import { useEffect, useMemo, useState } from 'react';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import {
  IconAlert,
  IconExternalLink,
  IconHelpCircle,
  IconRefresh,
  IconSearch,
} from '../../components/ui/Icons';
import { PageHeroBanner } from '../../components/ui/PageHeroBanner';
import { SkeletonList } from '../../components/ui/Skeleton';
import { fetchUnansweredQuestions } from '../../services/forgeRemote';
import type { UnansweredQuestionGroup } from '../../types/admin';
import { formatDate } from '../../utils/formatDate';
import { getFriendlyErrorMessage } from '../../utils/friendlyError';
import { openExternalUrl, safeExternalUrl } from '../../utils/urlSafety';

interface QuestionsPageProps {
  syncVersion?: number;
}

export function QuestionsPage({ syncVersion = 0 }: QuestionsPageProps) {
  const [questions, setQuestions] = useState<UnansweredQuestionGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [query, setQuery] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError(null);
    fetchUnansweredQuestions()
      .then((res) => {
        if (!active) return;
        setQuestions(res.data);
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(getFriendlyErrorMessage(err, 'questions'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [syncVersion, reloadKey]);

  const filteredQuestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return questions;
    return questions.filter(
      (item) =>
        item.normalizedQuestion.toLowerCase().includes(q) ||
        item.orgs.some((org) => org.toLowerCase().includes(q)) ||
        item.sampleQuestions.some((sample) => sample.toLowerCase().includes(q))
    );
  }, [questions, query]);

  const totalAsked = useMemo(
    () => questions.reduce((sum, item) => sum + item.count, 0),
    [questions]
  );

  return (
    <section aria-labelledby="questions-heading" className="space-y-5">
      <PageHeroBanner
        headingId="questions-heading"
        icon={<IconHelpCircle size={20} />}
        title="Questions"
        description="Client questions that could not be answered from your knowledge base"
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative">
          <IconSearch
            size={14}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ax-text-subtlest"
          />
          <label htmlFor="questions-search" className="sr-only">
            Search unanswered questions
          </label>
          <input
            id="questions-search"
            name="questionsSearch"
            type="search"
            autoComplete="off"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search questions or organizations"
            className="h-9 w-64 rounded-lg border border-ax-border-control bg-ax-surface pl-8 pr-3 text-xs text-ax-text placeholder:text-ax-text-subtlest focus-visible:border-ax-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ax-accent"
          />
        </div>
        {!loading && !loadError && (
          <span className="text-xs tabular-nums text-ax-text-subtle">
            {filteredQuestions.length} {filteredQuestions.length === 1 ? 'topic' : 'topics'} ·{' '}
            {totalAsked} total asks
          </span>
        )}
      </div>

      {loading ? (
        <SkeletonList rows={4} />
      ) : loadError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-ax-danger-border bg-ax-danger-bg px-4 py-3 text-xs text-ax-danger-text"
        >
          <span className="flex items-center gap-2 font-medium">
            <IconAlert size={15} className="shrink-0" />
            {loadError}
          </span>
          <Button variant="secondary" size="sm" onClick={() => setReloadKey((k) => k + 1)}>
            <IconRefresh size={13} />
            <span>Retry</span>
          </Button>
        </div>
      ) : filteredQuestions.length === 0 ? (
        <EmptyState
          title={questions.length === 0 ? 'No unanswered questions logged' : 'No matching questions'}
          description={
            questions.length === 0
              ? 'Questions clients ask that lack matching documentation appear here automatically.'
              : 'Clear your search query to see all logged client knowledge gaps.'
          }
          action={
            query.trim() ? (
              <Button variant="secondary" size="sm" onClick={() => setQuery('')}>
                Clear search
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="divide-y divide-ax-border rounded-xl border border-ax-border bg-ax-surface shadow-ax-card">
          {filteredQuestions.map((item) => {
            const safeUrl = safeExternalUrl(item.createArticleUrl);
            return (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-4 px-5 py-4"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md bg-ax-neutral-bg px-2 py-0.5 text-[11px] font-semibold tabular-nums text-ax-text-subtle">
                      {item.count}×
                    </span>
                    <span className="wrap-anywhere text-sm font-medium text-ax-text">
                      {item.normalizedQuestion}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-ax-text-subtlest">
                    <span className="tabular-nums">Last asked {formatDate(item.lastAskedAt)}</span>
                    {item.orgs.length > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <div className="flex flex-wrap items-center gap-1">
                          {item.orgs.map((org) => (
                            <span
                              key={org}
                              className="rounded-full bg-ax-subtle px-2 py-0.5 text-[11px] font-medium text-ax-text-subtle"
                            >
                              {org}
                            </span>
                          ))}
                        </div>
                      </>
                    )}
                  </div>
                </div>

                {safeUrl ? (
                  <a
                    href={safeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Write article for ${item.normalizedQuestion}`}
                    onClick={(e) => openExternalUrl(e, safeUrl)}
                    className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-ax-border bg-ax-surface px-3 text-xs font-medium text-ax-accent shadow-[var(--ax-shadow-control)] hover:bg-ax-accent-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ax-accent"
                  >
                    <span>Write article</span>
                    <IconExternalLink size={12} />
                  </a>
                ) : (
                  <span className="text-xs text-ax-text-subtlest">Unavailable</span>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
