import { useEffect, useState, type FormEvent } from 'react';
import { PreviewModeBanner } from '../../components/PreviewModeBanner';
import { AudienceBadge, resolveOrgTone } from '../../components/ui/AudienceBadge';
import { Button } from '../../components/ui/Button';
import { IconSearch, IconShield } from '../../components/ui/Icons';
import { SkeletonList } from '../../components/ui/Skeleton';
import { fetchAdminOrgs, fetchPreviewSearch } from '../../services/forgeRemote';
import { MOCK_PREVIEW_USERS } from '../../services/mockAdminApi';
import type { ClientOrg, PreviewArticleItem } from '../../types/admin';

type SelectorMode = 'org' | 'user';
type PreviewMode = 'search' | 'url';

const QUICK_QUERIES = ['VPN', 'maintenance', 'SLA', 'reset password', 'gudang'];
const SAMPLE_URLS: { path: string; label: string; requiredOrg: string | null }[] = [
  { path: '/articles/alfa-vpn', label: '/articles/alfa-vpn (Alfa only)', requiredOrg: 'alfa' },
  { path: '/articles/beta-maintenance', label: '/articles/beta-maintenance (Beta only)', requiredOrg: 'beta' },
  { path: '/articles/internal-escalation', label: '/articles/internal-escalation (Internal)', requiredOrg: '__internal__' },
];

export function PreviewSection() {
  const [orgs, setOrgs] = useState<ClientOrg[]>([]);
  const [selectorMode, setSelectorMode] = useState<SelectorMode>('org');
  const [previewMode, setPreviewMode] = useState<PreviewMode>('search');
  const [selectedOrgCode, setSelectedOrgCode] = useState<string>('alfa');
  const [selectedUserId, setSelectedUserId] = useState<number>(MOCK_PREVIEW_USERS[0].id);
  const [query, setQuery] = useState('');
  const [testUrl, setTestUrl] = useState('/articles/beta-maintenance');
  const [articles, setArticles] = useState<PreviewArticleItem[]>([]);
  const [activeArticle, setActiveArticle] = useState<PreviewArticleItem | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetchAdminOrgs().then(({ data }) => {
      if (!active) return;
      setOrgs(data.orgs);
      if (data.orgs.length > 0 && !data.orgs.some((o) => o.code === selectedOrgCode)) {
        setSelectedOrgCode(data.orgs[0].code);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const selectedUser =
    MOCK_PREVIEW_USERS.find((u) => u.id === selectedUserId) || MOCK_PREVIEW_USERS[0];
  const selectedOrg = orgs.find((o) => o.code === selectedOrgCode);

  const activeOrgCodes = selectorMode === 'org' ? [selectedOrgCode] : selectedUser.orgCodes;
  const activeLabel =
    selectorMode === 'org'
      ? selectedOrg
        ? `${selectedOrg.name} (${selectedOrg.code})`
        : selectedOrgCode
      : `${selectedUser.name} — ${selectedUser.email}`;

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchPreviewSearch(activeOrgCodes, query)
      .then(({ data }) => {
        if (!active) return;
        setArticles(data.articles);
        setActiveArticle((prev) =>
          prev && data.articles.some((a) => a.id === prev.id) ? prev : null
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectorMode, selectedOrgCode, selectedUserId, query]);

  function handleSearchSubmit(e: FormEvent) {
    e.preventDefault();
  }

  const matchedSample = SAMPLE_URLS.find((u) => u.path === testUrl.trim());
  const urlIsAllowed =
    matchedSample &&
    matchedSample.requiredOrg !== '__internal__' &&
    (matchedSample.requiredOrg === null || activeOrgCodes.includes(matchedSample.requiredOrg));

  return (
    <section aria-labelledby="preview-heading" className="space-y-6">
      <div className="max-w-[65ch]">
        <h2
          id="preview-heading"
          className="text-2xl font-bold tracking-[-0.025em] text-[#101C36] sm:text-[32px] sm:leading-[1.2]"
        >
          See it through their scope.
        </h2>
        <p className="mt-2 text-sm text-[#5B6784]">
          Simulate the client portal search and direct article URL checks using the same audience
          filter as production.
        </p>
      </div>

      {/* Selector controls */}
      <div className="flex flex-wrap items-end justify-between gap-4 rounded-[8px] border border-[#DCE3EF] bg-white p-5">
        <div className="flex flex-wrap items-end gap-4">
          <div>
            <span className="block text-xs font-semibold text-[#101C36]">Preview as</span>
            <div
              role="group"
              aria-label="Preview scope"
              className="mt-1.5 inline-flex rounded-[6px] bg-[#F4F7FB] p-1"
            >
              <button
                type="button"
                aria-pressed={selectorMode === 'org'}
                onClick={() => setSelectorMode('org')}
                className={`rounded-[4px] px-3 py-1.5 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB] ${
                  selectorMode === 'org' ? 'bg-white text-[#101C36]' : 'text-[#5B6784]'
                }`}
              >
                Organization
              </button>
              <button
                type="button"
                aria-pressed={selectorMode === 'user'}
                onClick={() => setSelectorMode('user')}
                className={`rounded-[4px] px-3 py-1.5 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB] ${
                  selectorMode === 'user' ? 'bg-white text-[#101C36]' : 'text-[#5B6784]'
                }`}
              >
                Client User
              </button>
            </div>
          </div>

          {selectorMode === 'org' ? (
            <div>
              <label htmlFor="preview-org" className="block text-xs font-semibold text-[#101C36]">
                Organization
              </label>
              <select
                id="preview-org"
                value={selectedOrgCode}
                onChange={(e) => setSelectedOrgCode(e.target.value)}
                className="mt-1.5 min-h-10 rounded-[6px] border border-[#DCE3EF] bg-white px-3 py-1.5 text-sm text-[#101C36] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB]"
              >
                {(orgs.length > 0
                  ? orgs
                  : [
                      { id: 1, name: 'PT Alfa', code: 'alfa' },
                      { id: 2, name: 'PT Beta', code: 'beta' },
                      { id: 3, name: 'PT Gamma', code: 'gamma' },
                    ]
                ).map((org) => (
                  <option key={org.id} value={org.code}>
                    {org.name} ({org.code})
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div>
              <label htmlFor="preview-user" className="block text-xs font-semibold text-[#101C36]">
                Client user (multi-org)
              </label>
              <select
                id="preview-user"
                value={selectedUserId}
                onChange={(e) => setSelectedUserId(Number(e.target.value))}
                className="mt-1.5 min-h-10 rounded-[6px] border border-[#DCE3EF] bg-white px-3 py-1.5 text-sm text-[#101C36] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB]"
              >
                {MOCK_PREVIEW_USERS.map((user) => (
                  <option key={user.id} value={user.id}>
                    {user.name}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        <div role="group" aria-label="Preview test mode" className="inline-flex rounded-[6px] bg-[#F4F7FB] p-1">
          <button
            type="button"
            aria-pressed={previewMode === 'search'}
            onClick={() => setPreviewMode('search')}
            className={`rounded-[4px] px-3 py-1.5 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB] ${
              previewMode === 'search' ? 'bg-white text-[#101C36]' : 'text-[#5B6784]'
            }`}
          >
            Search Preview
          </button>
          <button
            type="button"
            aria-pressed={previewMode === 'url'}
            onClick={() => setPreviewMode('url')}
            className={`rounded-[4px] px-3 py-1.5 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB] ${
              previewMode === 'url' ? 'bg-white text-[#101C36]' : 'text-[#5B6784]'
            }`}
          >
            Direct URL Check
          </button>
        </div>
      </div>

      <PreviewModeBanner orgName={activeLabel} />

      {previewMode === 'url' ? (
        <div className="space-y-6 rounded-[8px] border border-[#DCE3EF] bg-white p-6">
          <div className="space-y-2">
            <label htmlFor="preview-url-input" className="block text-xs font-semibold text-[#101C36]">
              Open an article URL
            </label>
            <input
              id="preview-url-input"
              type="text"
              spellCheck={false}
              value={testUrl}
              onChange={(e) => setTestUrl(e.target.value)}
              className="min-h-11 w-full rounded-[6px] border border-[#DCE3EF] bg-white px-3.5 py-2 font-mono text-sm text-[#101C36] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB]"
            />
            <div className="flex flex-wrap gap-2 pt-1">
              {SAMPLE_URLS.map((sample) => (
                <button
                  key={sample.path}
                  type="button"
                  onClick={() => setTestUrl(sample.path)}
                  className="rounded-[4px] border border-[#DCE3EF] bg-[#F4F7FB] px-2.5 py-1 text-xs text-[#5B6784] hover:text-[#101C36]"
                >
                  {sample.label}
                </button>
              ))}
            </div>
          </div>

          {urlIsAllowed ? (
            <div className="space-y-2 rounded-[6px] border border-[#37C9D0] bg-[#F4F7FB] p-5">
              <div className="text-xs font-semibold text-[#101C36]">[ 200 · IN SCOPE ]</div>
              <p className="text-lg font-bold text-[#101C36]">Article accessible for {activeLabel}</p>
              <p className="text-sm text-[#5B6784]">
                This URL matches an allowed audience label for the active preview scope.
              </p>
            </div>
          ) : (
            <div className="space-y-3 py-2">
              <div className="text-3xl font-bold tracking-tight text-[#101C36]">[ 404 ]</div>
              <h3 className="text-2xl font-bold text-[#101C36]">Article not found</h3>
              <p className="max-w-[58ch] text-sm text-[#5B6784]">
                We couldn&apos;t find this article. Search for help or return to your home page.
              </p>
              <div className="flex flex-wrap gap-3 pt-1">
                <Button variant="primary" size="sm" onClick={() => setPreviewMode('search')}>
                  Search articles →
                </Button>
                <Button variant="secondary" size="sm" onClick={() => setTestUrl('/articles/alfa-vpn')}>
                  Try another URL
                </Button>
              </div>
            </div>
          )}

          <div className="flex items-start gap-2.5 border-t border-[#DCE3EF] pt-4">
            <IconShield size={16} className="mt-0.5 text-[#315CEB]" />
            <div>
              <h4 className="text-sm font-bold text-[#101C36]">Privacy behavior</h4>
              <p className="mt-1 max-w-[68ch] text-xs leading-relaxed text-[#5B6784]">
                An outside-scope article and a nonexistent article return the exact same client-facing
                404 state. No title, snippet, or audience metadata is leaked.
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-[8px] border border-[#DCE3EF] bg-white p-6">
          <form onSubmit={handleSearchSubmit} className="space-y-3">
            <label htmlFor="preview-search-input" className="block text-xs font-semibold text-[#101C36]">
              Search knowledge base as {activeLabel}
            </label>
            <div className="flex flex-wrap gap-2">
              <div className="relative flex-1">
                <IconSearch
                  size={15}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#5B6784]"
                />
                <input
                  id="preview-search-input"
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search articles as client…"
                  className="min-h-11 w-full rounded-[6px] border border-[#DCE3EF] bg-white py-2 pl-10 pr-3.5 text-base text-[#101C36] placeholder:text-[#5B6784] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB] sm:text-sm"
                />
              </div>
              {query ? (
                <Button variant="secondary" size="md" onClick={() => setQuery('')}>
                  Clear
                </Button>
              ) : null}
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#5B6784]">
              <span>Quick test:</span>
              {QUICK_QUERIES.map((term) => (
                <button
                  key={term}
                  type="button"
                  onClick={() => setQuery(term)}
                  className="rounded-[4px] border border-[#DCE3EF] bg-[#F4F7FB] px-2.5 py-1 text-xs text-[#101C36] hover:border-[#315CEB]"
                >
                  {term}
                </button>
              ))}
            </div>
          </form>

          <div className="mt-6" aria-live="polite">
            {loading ? (
              <SkeletonList rows={3} />
            ) : articles.length === 0 ? (
              <div className="rounded-[6px] border border-[#DCE3EF] bg-[#F4F7FB] p-6 text-center">
                <p className="font-semibold text-[#101C36]">No articles visible for &ldquo;{query}&rdquo;</p>
                <p className="mx-auto mt-1 max-w-[52ch] text-sm text-[#5B6784]">
                  Either no article matches this search or matching articles belong to another
                  organization or internal audience.
                </p>
              </div>
            ) : (
              <div className="grid gap-5 lg:grid-cols-2">
                <div className="space-y-2.5">
                  <p className="text-xs font-medium text-[#5B6784]">
                    {articles.length} visible {articles.length === 1 ? 'article' : 'articles'}
                  </p>
                  {articles.map((article) => {
                    const selected = activeArticle?.id === article.id;
                    const badgeLabel =
                      article.audienceBadge === 'org'
                        ? `${article.matchedOrgCodes.join(', ')} only`
                        : 'General';
                    return (
                      <button
                        key={article.id}
                        type="button"
                        onClick={() => setActiveArticle(article)}
                        className={`block w-full rounded-[6px] border p-4 text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB] ${
                          selected
                            ? 'border-[#315CEB] bg-[#F4F7FB]'
                            : 'border-[#DCE3EF] bg-white hover:border-[#315CEB]/50'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="min-w-0 truncate font-semibold text-[#315CEB]">
                            {article.title} →
                          </span>
                          <AudienceBadge
                            label={badgeLabel}
                            tone={resolveOrgTone(badgeLabel)}
                          />
                        </div>
                        <p className="mt-1.5 line-clamp-2 text-xs text-[#5B6784]">
                          {article.excerpt}
                        </p>
                      </button>
                    );
                  })}
                </div>

                <div className="rounded-[6px] border border-[#DCE3EF] bg-[#F4F7FB] p-5">
                  {activeArticle ? (
                    <article className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCE3EF] pb-3">
                        <h3 className="text-base font-bold text-[#101C36]">
                          {activeArticle.title}
                        </h3>
                        <span className="text-xs text-[#5B6784]">
                          Updated {new Date(activeArticle.updatedAt).toLocaleDateString()}
                        </span>
                      </div>
                      <p className="max-w-[68ch] text-sm leading-relaxed text-[#101C36]">
                        {activeArticle.bodyText}
                      </p>
                    </article>
                  ) : (
                    <div className="flex h-full min-h-40 items-center justify-center text-center text-sm text-[#5B6784]">
                      Select an article on the left to inspect its portal view.
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
