import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import { AudienceBadge, type AudienceTone } from '../../components/ui/AudienceBadge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Chip } from '../../components/ui/Chip';
import { EmptyState } from '../../components/ui/EmptyState';
import {
  IconArrowUpRight,
  IconBook,
  IconBuilding,
  IconClock,
  IconInbox,
  IconSearch,
  IconShield,
  IconSparkles,
} from '../../components/ui/Icons';
import { SkeletonCard } from '../../components/ui/Spinner';
import { usePortalSession } from '../../context/PortalSessionContext';
import { usePortalSlug } from '../../hooks/usePortalSlug';
import { mockGetPortalHome } from '../../mocks/handlers';
import { apiFetch, USE_MOCK } from '../../services/apiClient';
import type { PortalArticle, PortalRequest } from '../../types/portal';

type DeskTab = 'requests' | 'assistant' | 'scope';

function formatShortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function getBadgeTone(article: PortalArticle): AudienceTone {
  if (article.audienceBadge === 'public') return 'general';
  if (article.orgCodes.includes('alfa') && !article.orgCodes.includes('beta')) return 'alfa';
  if (article.orgCodes.includes('beta') && !article.orgCodes.includes('alfa')) return 'beta';
  if (article.orgCodes.includes('gamma')) return 'gamma';
  return 'org';
}

export function HomePage() {
  const { t } = useTranslation();
  const slug = usePortalSlug();
  const navigate = useNavigate();
  const { user, scopeFilter, setScopeFilter } = usePortalSession();

  const [orgArticles, setOrgArticles] = useState<PortalArticle[]>([]);
  const [generalArticles, setGeneralArticles] = useState<PortalArticle[]>([]);
  const [requests, setRequests] = useState<PortalRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedOrgCode, setSelectedOrgCode] = useState<string>('all');
  const [deskTab, setDeskTab] = useState<DeskTab>('requests');

  useEffect(() => {
    setSelectedOrgCode('all');
    let active = true;
    setLoading(true);

    const load = USE_MOCK
      ? mockGetPortalHome(user)
      : Promise.all([
          apiFetch<{ articles: PortalArticle[] }>(`/portal/${slug}/articles`),
          apiFetch<{ requests: PortalRequest[] }>(`/portal/${slug}/requests`),
        ]).then(([artRes, reqRes]) => ({
          orgArticles: artRes.articles.filter((a) => a.audienceBadge === 'org'),
          generalArticles: artRes.articles.filter((a) => a.audienceBadge === 'public'),
          requests: reqRes.requests,
        }));

    load
      .then((data) => {
        if (!active) return;
        setOrgArticles(data.orgArticles);
        setGeneralArticles(data.generalArticles);
        setRequests(data.requests);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [user, slug]);

  const filteredOrgArticles = useMemo(() => {
    if (selectedOrgCode === 'all') return orgArticles;
    return orgArticles.filter((a) => a.orgCodes.includes(selectedOrgCode));
  }, [orgArticles, selectedOrgCode]);

  const groupedByOrg = useMemo(() => {
    if (user.orgs.length <= 1 || selectedOrgCode !== 'all') return null;
    return user.orgs.map((org) => ({
      org,
      articles: orgArticles.filter((a) => a.orgCodes.includes(org.code)),
    }));
  }, [user.orgs, orgArticles, selectedOrgCode]);

  const totalVisible = orgArticles.length + generalArticles.length;
  const openRequestsCount = requests.filter((r) => r.status.toLowerCase() !== 'resolved').length;

  function handleSearchSubmit(e: FormEvent) {
    e.preventDefault();
    const q = searchQuery.trim();
    navigate(q ? `/portal/${slug}/search?q=${encodeURIComponent(q)}` : `/portal/${slug}/search`);
  }

  return (
    <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_332px]">
      {/* Left Main Workspace */}
      <div className="p-5 sm:p-7 space-y-6">
        {/* Title Row + Pill Search Input (Dashboard v13 Header) */}
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-[#101C36]">
              {t('portal.homeTitle')}
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-[#5B6784]">
              Scoped to {user.orgs.map((o) => o.name).join(' and ')} — internal and unrelated client pages stay hidden.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <form
              onSubmit={handleSearchSubmit}
              className="flex flex-1 sm:flex-initial items-center gap-2 rounded-full border border-[#E2E8F0] bg-[#EEF2F7] px-3.5 py-2 focus-within:border-[#315CEB] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#315CEB]/20"
            >
              <IconSearch size={16} className="text-[#5B6784]" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t('portal.searchPlaceholder')}
                aria-label={t('portal.searchPlaceholder')}
                className="w-full sm:w-52 bg-transparent text-sm text-[#101C36] placeholder:text-[#5B6784] focus:outline-none"
              />
            </form>

            <Button
              variant="primary"
              rounded="full"
              size="sm"
              onClick={() => navigate(`/portal/${slug}/assistant`)}
              className="px-4"
            >
              <IconSparkles size={14} />
              <span>{t('portal.askAssistant')}</span>
            </Button>
          </div>
        </div>

        {/* 4 Soft-Pastel Rounded KPI Stat Cards */}
        <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
          <Card tone="sky" className="px-4 py-5 text-center">
            <div className="text-3xl font-semibold tabular-nums tracking-tight text-[#101C36]">
              {loading ? '—' : totalVisible}
            </div>
            <div className="mt-1 text-xs font-medium text-[#44546F]">
              {t('portal.stats.visibleDocs')}
            </div>
          </Card>

          <Card tone="teal" className="px-4 py-5 text-center">
            <div className="text-3xl font-semibold tabular-nums tracking-tight text-[#101C36]">
              {loading ? '—' : orgArticles.length}
            </div>
            <div className="mt-1 text-xs font-medium text-[#44546F]">
              {t('portal.stats.orgScoped')}
            </div>
          </Card>

          <Card tone="dashed" className="px-4 py-5 text-center">
            <div className="text-3xl font-semibold tabular-nums tracking-tight text-[#101C36]">
              {loading ? '—' : openRequestsCount}
            </div>
            <div className="mt-1 text-xs font-medium text-[#44546F]">
              {t('portal.stats.openRequests')}
            </div>
          </Card>

          <Card tone="sand" className="px-4 py-5 text-center">
            <div className="text-3xl font-semibold tabular-nums tracking-tight text-[#101C36]">
              {user.orgs.length}
            </div>
            <div className="mt-1 text-xs font-medium text-[#44546F]">
              {t('portal.stats.organizations')}
            </div>
          </Card>
        </div>

        {/* Section 1: Organization-Scoped Articles Bento Grid */}
        {scopeFilter !== 'public' && (
          <section aria-labelledby="org-articles-heading" className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <h2 id="org-articles-heading" className="text-base font-semibold text-[#101C36]">
                  {t('portal.orgArticles')}
                </h2>
                <span className="rounded-full bg-[#E2E8F0] px-2.5 py-0.5 text-xs font-medium tabular-nums text-[#44546F]">
                  {filteredOrgArticles.length}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {user.orgs.length > 1 && (
                  <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by organization">
                    <Chip
                      active={selectedOrgCode === 'all'}
                      onClick={() => setSelectedOrgCode('all')}
                    >
                      All orgs
                    </Chip>
                    {user.orgs.map((org) => (
                      <Chip
                        key={org.id}
                        active={selectedOrgCode === org.code}
                        onClick={() => setSelectedOrgCode(org.code)}
                      >
                        {org.name}
                      </Chip>
                    ))}
                  </div>
                )}

                <Button
                  variant="secondary"
                  size="sm"
                  rounded="full"
                  onClick={() => navigate(`/portal/${slug}/search`)}
                >
                  <IconBook size={14} />
                  <span>{t('portal.viewAll')}</span>
                </Button>
              </div>
            </div>

            {loading ? (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                <SkeletonCard />
                <SkeletonCard />
              </div>
            ) : filteredOrgArticles.length === 0 ? (
              <EmptyState
                icon={<IconBook size={20} />}
                title="No organization guides available"
                description="Organization-specific documentation has not been published for this filter yet."
                action={
                  selectedOrgCode !== 'all' ? (
                    <Button size="sm" variant="secondary" onClick={() => setSelectedOrgCode('all')}>
                      Show all organizations
                    </Button>
                  ) : undefined
                }
              />
            ) : groupedByOrg ? (
              /* Multi-org user view: grouped cleanly per organization */
              <div className="space-y-5">
                {groupedByOrg.map(({ org, articles }) => (
                  <div key={org.id} className="space-y-3">
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#44546F]">
                      <IconBuilding size={14} className="text-[#315CEB]" />
                      <span>{org.name}</span>
                      <span className="tabular-nums text-[#5B6784]">({articles.length})</span>
                    </div>
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                      {articles.map((article, index) => (
                        <BentoArticleCard
                          key={`${org.code}-${article.id}`}
                          article={article}
                          spotlight={index === 0 && org.id === user.orgs[0].id}
                          slug={slug}
                        />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {filteredOrgArticles.map((article, index) => (
                  <BentoArticleCard
                    key={article.id}
                    article={article}
                    spotlight={index === 0}
                    slug={slug}
                  />
                ))}
              </div>
            )}
          </section>
        )}

        {/* Section 2: General Articles */}
        {scopeFilter !== 'org' && (
          <section aria-labelledby="general-articles-heading" className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <h2 id="general-articles-heading" className="text-base font-semibold text-[#101C36]">
                  {t('portal.generalArticles')}
                </h2>
                <span className="rounded-full bg-[#E2E8F0] px-2.5 py-0.5 text-xs font-medium tabular-nums text-[#44546F]">
                  {generalArticles.length}
                </span>
              </div>

              {scopeFilter === 'public' && (
                <Button
                  size="sm"
                  variant="secondary"
                  rounded="full"
                  onClick={() => setScopeFilter('all')}
                >
                  Show all scopes
                </Button>
              )}
            </div>

            {loading ? (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <SkeletonCard />
                <SkeletonCard />
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {generalArticles.map((article) => (
                  <BentoArticleCard
                    key={article.id}
                    article={article}
                    spotlight={false}
                    slug={slug}
                  />
                ))}
              </div>
            )}
          </section>
        )}
      </div>

      {/* Right Panel: Scope Desk (Dashboard v13 Right Dock) */}
      <aside
        aria-label="Scope desk"
        className="border-t xl:border-t-0 xl:border-l border-[#E2E8F0] bg-white/80 p-5 sm:p-6 space-y-5"
      >
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-[#101C36]">
            {t('portal.scopeDesk')}
          </h2>
          <p className="mt-0.5 text-xs tabular-nums text-[#5B6784]">
            {requests.length} requests · {totalVisible} visible guides
          </p>
        </div>

        {/* 3 Pill Tabs */}
        <div
          role="tablist"
          aria-label="Scope desk tabs"
          className="grid grid-cols-3 rounded-full bg-[#EEF2F7] p-1 text-xs font-medium"
        >
          {(
            [
              { key: 'requests', label: 'Requests' },
              { key: 'assistant', label: 'AI Ask' },
              { key: 'scope', label: 'Scope' },
            ] as const
          ).map((item) => {
            const active = deskTab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setDeskTab(item.key)}
                className={`rounded-full py-1.5 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB] ${
                  active ? 'bg-white text-[#101C36] shadow-xs' : 'text-[#5B6784] hover:text-[#101C36]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {deskTab === 'requests' && (
          <div className="space-y-3">
            {loading ? (
              <SkeletonCard />
            ) : requests.length === 0 ? (
              <EmptyState
                icon={<IconInbox size={18} />}
                title="No requests yet"
                description="Need help beyond the knowledge base? Open a JSM request for your team."
              />
            ) : (
              requests.slice(0, 3).map((req) => {
                const lowerStatus = req.status.toLowerCase();
                const cardTint =
                  lowerStatus === 'resolved'
                    ? 'bg-[#CCFBF1]/70 border-[#99F6E4]'
                    : lowerStatus.includes('waiting')
                    ? 'bg-[#FEF3C7]/75 border-[#FDE68A]'
                    : 'bg-[#DCEBFE]/70 border-[#C7DCFE]';

                return (
                  <div
                    key={req.id}
                    className={`rounded-[18px] border p-3.5 space-y-2.5 ${cardTint}`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-[#101C36]">
                        <IconInbox size={14} className="text-[#315CEB]" />
                        <span>{req.jsmRequestKey}</span>
                      </span>
                      <span className="tabular-nums text-[11px] text-[#5B6784]">
                        {formatShortDate(req.updatedAt)}
                      </span>
                    </div>

                    <p className="text-xs font-medium leading-relaxed text-[#101C36]">
                      {req.summary}
                    </p>

                    <div className="flex items-center justify-between rounded-[12px] bg-white px-3 py-2 text-xs">
                      <span className="inline-flex items-center gap-1.5 font-medium text-[#44546F]">
                        <IconClock size={13} className="text-[#5B6784]" />
                        <span>{req.status}</span>
                      </span>
                      <Link
                        to={`/portal/${slug}/requests`}
                        aria-label={`Inspect ${req.jsmRequestKey}`}
                        className="font-medium text-[#315CEB] hover:underline"
                      >
                        View
                      </Link>
                    </div>
                  </div>
                );
              })
            )}

            <Button
              variant="secondary"
              rounded="full"
              className="w-full"
              onClick={() => navigate(`/portal/${slug}/requests`)}
            >
              {t('portal.createRequest')}
            </Button>
          </div>
        )}

        {deskTab === 'assistant' && (
          <div className="space-y-3">
            <div className="rounded-[18px] bg-[#101C36] p-4 text-white space-y-3">
              <div className="flex items-center gap-2 text-xs font-medium text-[#37C9D0]">
                <IconSparkles size={14} />
                <span>Scoped to {user.orgs.map((o) => o.name).join(' + ')}</span>
              </div>
              <p className="text-xs leading-relaxed text-[#CBD5E1]">
                Ask questions grounded strictly in Confluence pages visible to your account.
              </p>
              <Button
                variant="primary"
                size="sm"
                rounded="full"
                className="w-full"
                onClick={() => navigate(`/portal/${slug}/assistant`)}
              >
                Open scoped assistant
              </Button>
            </div>

            {[
              'How do I enable MFA for organization VPN?',
              'What is the API v2 rate limit per minute?',
              'When is the next maintenance window?',
            ].map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() =>
                  navigate(`/portal/${slug}/assistant?q=${encodeURIComponent(prompt)}`)
                }
                className="flex w-full items-center justify-between gap-2 rounded-[14px] border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-left text-xs font-medium text-[#101C36] transition-colors hover:border-[#315CEB]/50 hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB]"
              >
                <span>{prompt}</span>
                <IconArrowUpRight size={14} className="shrink-0 text-[#5B6784]" />
              </button>
            ))}
          </div>
        )}

        {deskTab === 'scope' && (
          <div className="space-y-3">
            <Card tone="teal" className="p-4 space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#101C36]">
                <IconShield size={15} className="text-[#0F766E]" />
                <span>Default-deny isolation active</span>
              </div>
              <p className="text-xs leading-relaxed text-[#44546F]">
                Unlabeled pages, internal runbooks, and articles for other client organizations return HTTP 404.
              </p>
            </Card>

            <div className="rounded-[16px] border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 space-y-2">
              <div className="text-xs font-semibold text-[#101C36]">Active Confluence labels</div>
              <div className="flex flex-wrap gap-1.5">
                <span className="rounded-full border border-[#E2E8F0] bg-white px-2.5 py-1 text-[11px] font-medium text-[#44546F]">
                  aud-all
                </span>
                {user.orgs.map((o) => (
                  <span
                    key={o.id}
                    className="rounded-full bg-[#CCFBF1] px-2.5 py-1 text-[11px] font-medium text-[#0F766E]"
                  >
                    aud-org-{o.code}
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}

function BentoArticleCard({
  article,
  spotlight,
  slug,
}: {
  article: PortalArticle;
  spotlight: boolean;
  slug: string;
}) {
  const tone = getBadgeTone(article);
  const badgeText = article.audienceBadge === 'public' ? 'General' : article.orgName || 'Org only';

  return (
    <Link
      to={`/portal/${slug}/articles/${article.id}`}
      className={`group flex min-h-[196px] flex-col justify-between rounded-[22px] border p-5 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB] ${
        spotlight
          ? 'border-[#C7DCFE] bg-[#DCEBFE]/75 hover:bg-[#DCEBFE]'
          : 'border-[#E2E8F0] bg-white hover:border-[#CBD5E1]'
      }`}
    >
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-[15px] font-semibold leading-snug text-[#101C36] group-hover:text-[#315CEB]">
            {article.title}
          </h3>
          <span
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
              spotlight
                ? 'bg-white text-[#315CEB]'
                : article.audienceBadge === 'org'
                ? 'bg-[#CCFBF1] text-[#0F766E]'
                : 'bg-[#F1F5F9] text-[#5B6784]'
            }`}
          >
            <IconBook size={15} />
          </span>
        </div>

        <p className="text-xs leading-relaxed text-[#5B6784] line-clamp-2">
          {article.excerpt}
        </p>
      </div>

      <div className="mt-4 flex items-center justify-between gap-2 pt-2">
        <div className="flex items-center gap-2">
          <AudienceBadge label={badgeText} tone={tone} />
          <span className="text-[11px] tabular-nums text-[#5B6784]">
            {article.readingMinutes} min
          </span>
        </div>

        {spotlight ? (
          <span
            aria-hidden="true"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-[#101C36] text-white transition-colors group-hover:bg-[#315CEB]"
          >
            <IconArrowUpRight size={15} />
          </span>
        ) : (
          <span className="rounded-full bg-[#F1F5F9] px-3 py-1 text-xs font-medium text-[#101C36] transition-colors group-hover:bg-[#E2E8F0]">
            Read
          </span>
        )}
      </div>
    </Link>
  );
}
