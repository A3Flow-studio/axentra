import { useEffect, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AudienceBadge } from '../../components/ui/AudienceBadge';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { IconSearch } from '../../components/ui/Icons';
import { SkeletonCard } from '../../components/ui/Spinner';
import { usePortalSession } from '../../context/PortalSessionContext';
import { usePortalSlug } from '../../hooks/usePortalSlug';
import { mockSearchArticles } from '../../mocks/handlers';
import type { PortalArticle } from '../../types/portal';

export function SearchPage() {
  const slug = usePortalSlug();
  const { user } = usePortalSession();
  const [params, setParams] = useSearchParams();
  const initialQ = params.get('q') || '';
  const [input, setInput] = useState(initialQ);
  const [results, setResults] = useState<PortalArticle[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const q = params.get('q') || '';
    setInput(q);
    let active = true;
    setLoading(true);
    mockSearchArticles(q, user)
      .then((items) => {
        if (active) setResults(items);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [params, user]);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const cleaned = input.trim();
    setParams(cleaned ? { q: cleaned } : {});
  }

  return (
    <div className="p-5 sm:p-7 space-y-6 max-w-4xl">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-[#101C36]">
            Search documentation
          </h1>
          <p className="mt-1 text-xs text-[#5B6784]">
            Showing only guides permitted for {user.orgs.map((o) => o.name).join(' and ')}.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex items-center gap-2">
          <div className="flex items-center gap-2 rounded-full border border-[#E2E8F0] bg-white px-3.5 py-2 focus-within:border-[#315CEB] focus-within:ring-2 focus-within:ring-[#315CEB]/20">
            <IconSearch size={16} className="text-[#5B6784]" />
            <input
              type="search"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Search articles"
              aria-label="Search articles"
              className="w-52 bg-transparent text-sm text-[#101C36] focus:outline-none"
            />
          </div>
          <Button type="submit" size="sm" rounded="full">
            Search
          </Button>
        </form>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : results.length === 0 ? (
        <EmptyState
          icon={<IconSearch size={20} />}
          title="No matching articles found"
          description="No visible guides matched your query. Ask the scoped assistant or submit a support request."
          action={
            <div className="flex flex-wrap gap-2">
              <Link to={`/portal/${slug}/assistant`}>
                <Button size="sm" rounded="full" variant="primary">
                  Ask assistant
                </Button>
              </Link>
              <Link to={`/portal/${slug}/requests`}>
                <Button size="sm" rounded="full" variant="secondary">
                  Create JSM request
                </Button>
              </Link>
            </div>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {results.map((item) => (
            <Link
              key={item.id}
              to={`/portal/${slug}/articles/${item.id}`}
              className="rounded-[20px] border border-[#E2E8F0] bg-white p-5 space-y-2.5 transition-colors hover:border-[#CBD5E1] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB]"
            >
              <div className="flex items-center justify-between gap-2">
                <AudienceBadge
                  label={item.audienceBadge === 'public' ? 'General' : item.orgName || 'Org only'}
                  tone={item.audienceBadge === 'public' ? 'general' : 'alfa'}
                />
                <span className="text-[11px] tabular-nums text-[#5B6784]">
                  {item.readingMinutes} min
                </span>
              </div>
              <h2 className="text-sm font-semibold text-[#101C36]">{item.title}</h2>
              <p className="text-xs leading-relaxed text-[#5B6784]">{item.excerpt}</p>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
