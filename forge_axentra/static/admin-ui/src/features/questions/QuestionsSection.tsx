import { useEffect, useMemo, useState } from 'react';
import { AudienceBadge, resolveOrgTone } from '../../components/ui/AudienceBadge';
import { EmptyState } from '../../components/ui/EmptyState';
import { IconExternalLink } from '../../components/ui/Icons';
import { SkeletonList } from '../../components/ui/Skeleton';
import { fetchUnansweredQuestions } from '../../services/forgeRemote';
import type { UnansweredQuestionGroup } from '../../types/admin';

type SortMode = 'count' | 'recent';

export function QuestionsSection() {
  const [questions, setQuestions] = useState<UnansweredQuestionGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [orgFilter, setOrgFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<SortMode>('count');

  useEffect(() => {
    let active = true;
    fetchUnansweredQuestions()
      .then(({ data }) => {
        if (!active) return;
        setQuestions(data);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const allOrgs = useMemo(() => {
    const set = new Set<string>();
    for (const q of questions) {
      for (const org of q.orgs) set.add(org);
    }
    return [...set].sort();
  }, [questions]);

  const filtered = useMemo(() => {
    return questions
      .filter((q) => orgFilter === 'all' || q.orgs.includes(orgFilter))
      .sort((a, b) => {
        if (sortBy === 'count') return b.count - a.count;
        return new Date(b.lastAskedAt).getTime() - new Date(a.lastAskedAt).getTime();
      });
  }, [questions, orgFilter, sortBy]);

  const totalOccurrences = useMemo(
    () => filtered.reduce((acc, q) => acc + q.count, 0),
    [filtered]
  );

  return (
    <section aria-labelledby="questions-heading" className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-[65ch]">
          <h2
            id="questions-heading"
            className="text-2xl font-bold tracking-[-0.025em] text-[#101C36] sm:text-[32px] sm:leading-[1.2]"
          >
            Questions your KB hasn&apos;t answered.
          </h2>
          <p className="mt-2 text-sm text-[#5B6784]">
            Grouped client questions with no matching guide — write new Confluence articles directly
            from here.
          </p>
        </div>

        <div className="flex items-center gap-4 rounded-[8px] border border-[#DCE3EF] bg-white px-4 py-2.5 text-sm">
          <div>
            <span className="text-xs text-[#5B6784]">Topics</span>
            <div className="font-bold tabular-nums text-[#101C36]">{filtered.length}</div>
          </div>
          <div className="h-7 w-px bg-[#DCE3EF]" aria-hidden="true" />
          <div>
            <span className="text-xs text-[#5B6784]">Total asks</span>
            <div className="font-bold tabular-nums text-[#101C36]">{totalOccurrences}</div>
          </div>
        </div>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[8px] border border-[#DCE3EF] bg-white p-4">
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="questions-org-filter" className="text-xs font-semibold text-[#101C36]">
            Organization:
          </label>
          <select
            id="questions-org-filter"
            value={orgFilter}
            onChange={(e) => setOrgFilter(e.target.value)}
            className="min-h-9 rounded-[6px] border border-[#DCE3EF] bg-white px-3 py-1.5 text-sm text-[#101C36] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB]"
          >
            <option value="all">All organizations</option>
            {allOrgs.map((org) => (
              <option key={org} value={org}>
                {org}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-[#101C36]">Sort:</span>
          <div
            role="group"
            aria-label="Sort unanswered questions"
            className="inline-flex rounded-[6px] bg-[#F4F7FB] p-1"
          >
            <button
              type="button"
              aria-pressed={sortBy === 'count'}
              onClick={() => setSortBy('count')}
              className={`rounded-[4px] px-3 py-1 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB] ${
                sortBy === 'count' ? 'bg-white text-[#101C36]' : 'text-[#5B6784]'
              }`}
            >
              Most asked
            </button>
            <button
              type="button"
              aria-pressed={sortBy === 'recent'}
              onClick={() => setSortBy('recent')}
              className={`rounded-[4px] px-3 py-1 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB] ${
                sortBy === 'recent' ? 'bg-white text-[#101C36]' : 'text-[#5B6784]'
              }`}
            >
              Most recent
            </button>
          </div>
        </div>
      </div>

      {loading ? (
        <SkeletonList rows={4} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No unanswered questions"
          description="Every client question for this filter was answered by existing knowledge base articles."
        />
      ) : (
        <ul className="space-y-3">
          {filtered.map((item) => (
            <li
              key={item.id}
              className="rounded-[8px] border border-[#DCE3EF] bg-white p-5 transition-colors duration-150 hover:border-[#315CEB]/40"
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center rounded-[3px] bg-[#101C36] px-2.5 py-0.5 text-xs font-semibold tabular-nums text-white">
                      {item.count}× asked
                    </span>
                    {item.orgs.map((org) => (
                      <AudienceBadge key={org} label={org} tone={resolveOrgTone(org)} />
                    ))}
                    <span className="text-xs text-[#5B6784]">
                      Last asked {new Date(item.lastAskedAt).toLocaleString()}
                    </span>
                  </div>

                  <h3 className="text-base font-bold text-[#101C36]">
                    {item.normalizedQuestion}
                  </h3>

                  {item.sampleQuestions.length > 0 && (
                    <p className="max-w-[68ch] text-xs text-[#5B6784]">
                      <span className="font-semibold text-[#101C36]">Examples: </span>
                      {item.sampleQuestions.map((sample, i) => (
                        <span key={sample}>
                          {i > 0 ? ' · ' : ''}
                          &ldquo;{sample}&rdquo;
                        </span>
                      ))}
                    </p>
                  )}
                </div>

                <a
                  href={item.createArticleUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-[6px] bg-[#315CEB] px-4 py-2 text-xs font-medium text-white transition-colors duration-150 hover:bg-[#244BD1] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB] focus-visible:ring-offset-2"
                >
                  <span>Write in Confluence</span>
                  <IconExternalLink size={13} />
                </a>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
