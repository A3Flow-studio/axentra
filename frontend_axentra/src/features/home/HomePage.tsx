import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import { RequestsMasterDetailStage } from '../../components/requests/RequestsMasterDetailStage';
import { AudienceBadge } from '../../components/ui/AudienceBadge';
import { Button, buttonClassName } from '../../components/ui/Button';
import { Chip } from '../../components/ui/Chip';
import { EmptyState } from '../../components/ui/EmptyState';
import {
  IconAlertCircle,
  IconArrowUpRight,
  IconBook,
  IconBuilding,
  IconPlus,
  IconSearch,
  IconSparkles,
} from '../../components/ui/Icons';
import { SkeletonCard } from '../../components/ui/Spinner';
import { usePortalSession, type ScopeFilter } from '../../context/PortalSessionContext';
import { usePortalSlug } from '../../hooks/usePortalSlug';
import { mockGetPortalHome } from '../../mocks/handlers';
import { apiFetch, USE_MOCK } from '../../services/apiClient';
import type { PortalArticle, PortalRequest } from '../../types/portal';
import { formatPortalDate, getBadgeTone } from '../../utils/portalHelpers';

export function HomePage() {
  const { t, i18n } = useTranslation();
  const slug = usePortalSlug();
  const navigate = useNavigate();
  const { user, scopeFilter, setScopeFilter } = usePortalSession();

  const [orgArticles, setOrgArticles] = useState<PortalArticle[]>([]);
  const [generalArticles, setGeneralArticles] = useState<PortalArticle[]>([]);
  const [requests, setRequests] = useState<PortalRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedOrgCode, setSelectedOrgCode] = useState<string>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');

  useEffect(() => {
    setSelectedOrgCode('all');
    setSelectedCategory('all');
    let active = true;
    const controller = new AbortController();
    setLoading(true);
    setHasError(false);

    const load = USE_MOCK
      ? mockGetPortalHome(user)
      : Promise.all([
          apiFetch<{ articles: PortalArticle[] }>(`/portal/${slug}/articles`, {
            signal: controller.signal,
          }),
          apiFetch<{ requests: PortalRequest[] }>(`/portal/${slug}/requests`, {
            signal: controller.signal,
          }),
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
      .catch((err) => {
        if (!active || (err instanceof DOMException && err.name === 'AbortError')) return;
        setHasError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [user, slug, reloadKey]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const a of orgArticles) set.add(a.category);
    for (const a of generalArticles) set.add(a.category);
    return Array.from(set).sort();
  }, [orgArticles, generalArticles]);

  const normalizedTerm = searchQuery.trim().toLowerCase();

  const matchesSearchAndCategory = useMemo(() => {
    return (article: PortalArticle) => {
      if (selectedCategory !== 'all' && article.category !== selectedCategory) return false;
      if (!normalizedTerm) return true;
      return (
        article.title.toLowerCase().includes(normalizedTerm) ||
        article.excerpt.toLowerCase().includes(normalizedTerm) ||
        article.category.toLowerCase().includes(normalizedTerm)
      );
    };
  }, [normalizedTerm, selectedCategory]);

  const filteredOrgArticles = useMemo(() => {
    return orgArticles.filter((a) => {
      if (selectedOrgCode !== 'all' && !a.orgCodes.includes(selectedOrgCode)) return false;
      return matchesSearchAndCategory(a);
    });
  }, [orgArticles, selectedOrgCode, matchesSearchAndCategory]);

  const filteredGeneralArticles = useMemo(() => {
    return generalArticles.filter(matchesSearchAndCategory);
  }, [generalArticles, matchesSearchAndCategory]);

  const groupedByOrg = useMemo(() => {
    if (user.orgs.length <= 1 || selectedOrgCode !== 'all') return null;
    return user.orgs.map((org) => ({
      org,
      articles: filteredOrgArticles.filter((a) => a.orgCodes.includes(org.code)),
    }));
  }, [user.orgs, filteredOrgArticles, selectedOrgCode]);

  const activeFilterCount =
    (scopeFilter !== 'all' ? 1 : 0) +
    (selectedOrgCode !== 'all' ? 1 : 0) +
    (selectedCategory !== 'all' ? 1 : 0) +
    (normalizedTerm ? 1 : 0);

  function resetAllFilters() {
    setScopeFilter('all');
    setSelectedOrgCode('all');
    setSelectedCategory('all');
    setSearchQuery('');
  }

  function handleSearchSubmit(e: FormEvent) {
    e.preventDefault();
    const q = searchQuery.trim();
    navigate(q ? `/portal/${slug}/search?q=${encodeURIComponent(q)}` : `/portal/${slug}/search`);
  }

  const orgDisplay = user.orgs.map((o) => o.name).join(', ') || 'your organization';
  const scopeTabs: { key: ScopeFilter; label: string }[] = [
    { key: 'all', label: t('portal.filters.allScopes') },
    { key: 'org', label: t('portal.filters.orgOnly') },
    { key: 'public', label: t('portal.filters.generalOnly') },
  ];

  return (
    <div className="mx-auto w-full max-w-[1280px] px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-8">
      {/* Top Action Header (FINNOVA-inspired clean top row, no 4 pastel KPI boxes) */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl sm:text-[28px] font-semibold tracking-tight text-[#101C36]">
            {t('portal.homeTitle')}
          </h1>
          <p className="mt-1 text-sm text-[#5B6784]">
            {t('portal.homeSubtitle', { orgs: orgDisplay })}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to={`/portal/${slug}/assistant`}
            className={buttonClassName({ variant: 'secondary', size: 'md', rounded: 'full' })}
          >
            <IconSparkles size={15} className="text-[#315CEB]" />
            <span>{t('portal.askAssistant')}</span>
          </Link>

          <Link
            to={`/portal/${slug}/requests?new=1`}
            className={buttonClassName({ variant: 'primary', size: 'md', rounded: 'full' })}
          >
            <IconPlus size={15} />
            <span>{t('portal.createRequest')}</span>
          </Link>
        </div>
      </div>

      {/* Unified FINNOVA-style Inline Search + Filter Strip */}
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <form onSubmit={handleSearchSubmit} className="flex flex-1 items-center gap-2 min-w-0">
            <div className="flex flex-1 min-w-0 items-center gap-2 rounded-full border border-[#8592A6] bg-[#F8FAFC] px-3.5 py-2 focus-within:border-[#315CEB] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#315CEB]/20">
              <IconSearch size={16} className="text-[#5B6784]" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t('portal.searchPlaceholder')}
                aria-label={t('portal.searchPlaceholder')}
                className="w-full min-w-0 bg-transparent text-base sm:text-sm text-[#101C36] placeholder:text-[#5B6784] focus:outline-none"
              />
            </div>
            <Button type="submit" size="sm" rounded="full">
              {t('portal.search.submit')}
            </Button>
          </form>

          {/* Inline Scope + Category + Reset */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={t('portal.filters.allScopes')}>
              {scopeTabs.map((tab) => (
                <Chip
                  key={tab.key}
                  active={scopeFilter === tab.key}
                  onClick={() => setScopeFilter(tab.key)}
                >
                  {tab.label}
                </Chip>
              ))}
            </div>

            {categories.length > 0 && (
              <select
                aria-label={t('portal.filters.allCategories')}
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="min-h-9 rounded-full border border-[#8592A6] bg-white px-3.5 text-xs font-medium text-[#101C36] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB]"
              >
                <option value="all">{t('portal.filters.allCategories')}</option>
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        {/* Multi-org filter row & active filter status */}
        {(user.orgs.length > 1 || activeFilterCount > 0) && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] pt-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {user.orgs.length > 1 && (
                <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={t('portal.filters.allOrgs')}>
                  <Chip
                    active={selectedOrgCode === 'all'}
                    onClick={() => setSelectedOrgCode('all')}
                  >
                    {t('portal.filters.allOrgs')}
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
            </div>

            {activeFilterCount > 0 && (
              <div className="flex items-center gap-2 text-xs">
                <span className="rounded-full bg-[#DCEBFE] px-2.5 py-0.5 font-semibold text-[#1D4ED8] tabular-nums">
                  {t('portal.filters.activeCount', { count: activeFilterCount })}
                </span>
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="min-h-6 px-2 font-semibold text-[#315CEB] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB] rounded"
                >
                  {t('portal.filters.reset')}
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* API Error Banner with Retry */}
      {hasError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm text-[#991B1B]"
        >
          <div className="flex items-center gap-2">
            <IconAlertCircle size={18} className="shrink-0" />
            <span>{t('portal.errors.loadHome')}</span>
          </div>
          <Button
            size="sm"
            variant="secondary"
            rounded="full"
            onClick={() => setReloadKey((k) => k + 1)}
          >
            {t('portal.requests.retry')}
          </Button>
        </div>
      )}

      {/* Read-First Light Knowledge Guides Grid */}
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

            <Link
              to={`/portal/${slug}/search`}
              className={buttonClassName({ variant: 'secondary', size: 'sm', rounded: 'full' })}
            >
              <IconBook size={14} />
              <span>{t('portal.viewAll')}</span>
            </Link>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <SkeletonCard />
              <SkeletonCard />
            </div>
          ) : filteredOrgArticles.length === 0 ? (
            <EmptyState
              headingAs="h3"
              icon={<IconBook size={20} />}
              title={t('portal.search.emptyTitle')}
              description={t('portal.search.emptyDescription')}
              action={
                activeFilterCount > 0 ? (
                  <Button size="sm" variant="secondary" rounded="full" onClick={resetAllFilters}>
                    {t('portal.filters.reset')}
                  </Button>
                ) : undefined
              }
            />
          ) : groupedByOrg ? (
            <div className="space-y-5">
              {groupedByOrg.map(({ org, articles }) => (
                <div key={org.id} className="space-y-3">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#44546F]">
                    <IconBuilding size={14} className="text-[#315CEB]" />
                    <span>{org.name}</span>
                    <span className="tabular-nums text-[#5B6784]">({articles.length})</span>
                  </div>
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    {articles.map((article) => (
                      <GuideCard
                        key={`${org.code}-${article.id}`}
                        article={article}
                        slug={slug}
                        lang={i18n.language}
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {filteredOrgArticles.map((article) => (
                <GuideCard
                  key={article.id}
                  article={article}
                  slug={slug}
                  lang={i18n.language}
                />
              ))}
            </div>
          )}
        </section>
      )}

      {scopeFilter !== 'org' && (
        <section aria-labelledby="general-articles-heading" className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <h2 id="general-articles-heading" className="text-base font-semibold text-[#101C36]">
                {t('portal.generalArticles')}
              </h2>
              <span className="rounded-full bg-[#E2E8F0] px-2.5 py-0.5 text-xs font-medium tabular-nums text-[#44546F]">
                {filteredGeneralArticles.length}
              </span>
            </div>

            {scopeFilter === 'public' && (
              <Button
                size="sm"
                variant="secondary"
                rounded="full"
                onClick={() => setScopeFilter('all')}
              >
                {t('portal.filters.allScopes')}
              </Button>
            )}
          </div>

          {loading ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <SkeletonCard />
              <SkeletonCard />
            </div>
          ) : filteredGeneralArticles.length === 0 ? (
            <EmptyState
              headingAs="h3"
              icon={<IconBook size={20} />}
              title={t('portal.search.emptyTitle')}
              description={t('portal.search.emptyDescription')}
            />
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {filteredGeneralArticles.map((article) => (
                <GuideCard
                  key={article.id}
                  article={article}
                  slug={slug}
                  lang={i18n.language}
                />
              ))}
            </div>
          )}
        </section>
      )}

      {/* FINNOVA × Axentra Signature Dark Navy Master–Detail Stage */}
      <RequestsMasterDetailStage
        slug={slug}
        requests={requests}
        loading={loading}
        primaryOrgName={user.orgs[0]?.name}
        mode="home"
      />
    </div>
  );
}

function GuideCard({
  article,
  slug,
  lang,
}: {
  article: PortalArticle;
  slug: string;
  lang: string;
}) {
  const { t } = useTranslation();
  const tone = getBadgeTone(article);
  const badgeText =
    article.audienceBadge === 'public'
      ? t('portal.generalBadge')
      : t('portal.privateOrgBadge', { org: article.orgName || 'Org' });

  return (
    <Link
      to={`/portal/${slug}/articles/${article.id}`}
      className="group flex flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-white p-5 transition-colors duration-150 hover:border-[#315CEB]/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB]"
    >
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <AudienceBadge label={badgeText} tone={tone} />
          <span className="text-xs font-medium text-[#5B6784]">{article.category}</span>
        </div>

        <h3 className="text-base font-semibold leading-snug text-[#101C36] group-hover:text-[#315CEB]">
          {article.title}
        </h3>

        <p className="line-clamp-2 text-sm leading-relaxed text-[#44546F]">{article.excerpt}</p>
      </div>

      <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#E2E8F0]/80 pt-3 text-xs text-[#5B6784]">
        <div className="flex items-center gap-2 tabular-nums">
          <span>{t('portal.minShort', { count: article.readingMinutes })}</span>
          <span aria-hidden="true">·</span>
          <span>{formatPortalDate(article.updatedAt, lang)}</span>
        </div>

        <span className="inline-flex items-center gap-1 font-semibold text-[#315CEB]">
          <span>{t('portal.readGuide')}</span>
          <IconArrowUpRight size={14} />
        </span>
      </div>
    </Link>
  );
}
