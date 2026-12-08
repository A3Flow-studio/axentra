import { useEffect, useMemo, useState } from 'react';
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
    <section aria-labelledby="questions-heading" className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 id="questions-heading" className="text-lg font-semibold text-slate-900">
            Unanswered Questions
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Grouped client assistant questions that had no matching knowledge base article (
            <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-xs">answered = false</code>
            ). Use this list to decide which Confluence guides to write next.
          </p>
        </div>

        <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm">
          <div>
            <span className="text-xs text-slate-500">Topics</span>
            <div className="font-semibold tabular-nums text-slate-900">{filtered.length}</div>
          </div>
          <div className="h-7 w-px bg-slate-200" aria-hidden="true" />
          <div>
            <span className="text-xs text-slate-500">Total asks</span>
            <div className="font-semibold tabular-nums text-slate-900">{totalOccurrences}</div>
          </div>
        </div>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="questions-org-filter" className="text-xs font-medium text-slate-600">
            Organization:
          </label>
          <select
            id="questions-org-filter"
            value={orgFilter}
            onChange={(e) => setOrgFilter(e.target.value)}
            className="min-h-9 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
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
          <span className="text-xs font-medium text-slate-600">Sort by:</span>
          <div role="group" aria-label="Sort unanswered questions" className="inline-flex rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              aria-pressed={sortBy === 'count'}
              onClick={() => setSortBy('count')}
              className={`rounded-md px-3 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                sortBy === 'count' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Most asked
            </button>
            <button
              type="button"
              aria-pressed={sortBy === 'recent'}
              onClick={() => setSortBy('recent')}
              className={`rounded-md px-3 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                sortBy === 'recent' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Most recent
            </button>
          </div>
        </div>
      </div>

      {loading ? (
        <div role="status" className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
          Loading unanswered questions…
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-600">
          No unanswered questions for this filter.
        </div>
      ) : (
        <ul className="space-y-3">
          {filtered.map((item) => (
            <li
              key={item.id}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-amber-800 ring-1 ring-amber-300">
                      {item.count}× asked
                    </span>
                    {item.orgs.map((org) => (
                      <span
                        key={org}
                        className="inline-flex rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700"
                      >
                        {org}
                      </span>
                    ))}
                    <span className="text-xs text-slate-500">
                      Last asked: {new Date(item.lastAskedAt).toLocaleString()}
                    </span>
                  </div>

                  <h3 className="text-base font-semibold text-slate-900">
                    {item.normalizedQuestion}
                  </h3>

                  {item.sampleQuestions.length > 0 && (
                    <div className="text-xs text-slate-600">
                      <span className="font-medium text-slate-700">Examples: </span>
                      {item.sampleQuestions.map((sample, i) => (
                        <span key={sample}>
                          {i > 0 ? ' · ' : ''}
                          &ldquo;{sample}&rdquo;
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <a
                  href={item.createArticleUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-10 shrink-0 items-center rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
                >
                  Write article in Confluence
                </a>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
