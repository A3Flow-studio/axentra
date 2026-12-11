import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import { PortalOverviewCards } from '../../components/home/PortalOverviewCards';
import { PortalStageExplorer } from '../../components/home/PortalStageExplorer';
import { AudienceBadge } from '../../components/ui/AudienceBadge';
import { Button, buttonClassName } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { FilterSelect, type FilterSelectOption } from '../../components/ui/FilterSelect';
import {
  IconAlertCircle,
  IconArrowUpRight,
  IconBook,
  IconBuilding,
  IconPlus,
  IconSearch,
  IconShield,
  IconSliders,
} from '../../components/ui/Icons';
import { SkeletonCard } from '../../components/ui/Spinner';
import { usePortalSession, type ScopeFilter } from '../../context/PortalSessionContext';
import { usePortalUi } from '../../context/PortalUiContext';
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
  const { assistantOpen } = usePortalUi();

  const [orgArticles, setOrgArticles] = useState<PortalArticle[]>([]);
  const [generalArticles, setGeneralArticles] = useState<PortalArticle[]>([]);
  const [requests, setRequests] = useState<PortalRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedOrgCode, setSelectedOrgCode] = useState<string>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const filterSearchRef = useRef<HTMLInputElement | null>(null);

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
    const counts = new Map<string, number>();
    for (const a of orgArticles) counts.set(a.category, (counts.get(a.category) || 0) + 1);
    for (const a of generalArticles) counts.set(a.category, (counts.get(a.category) || 0) + 1);
    return Array.from(counts.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([name, count]) => ({ name, count }));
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
    if (scopeFilter === 'public') return [];
    return orgArticles.filter((a) => {
      if (selectedOrgCode !== 'all' && !a.orgCodes.includes(selectedOrgCode)) return false;
      return matchesSearchAndCategory(a);
    });
  }, [scopeFilter, orgArticles, selectedOrgCode, matchesSearchAndCategory]);

  const filteredGeneralArticles = useMemo(() => {
    if (scopeFilter === 'org') return [];
    if (selectedOrgCode !== 'all') return [];
    return generalArticles.filter(matchesSearchAndCategory);
  }, [scopeFilter, selectedOrgCode, generalArticles, matchesSearchAndCategory]);

  const catalogGuides = useMemo(
    () => [...filteredOrgArticles, ...filteredGeneralArticles],
    [filteredOrgArticles, filteredGeneralArticles]
  );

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

  const orgOptions: FilterSelectOption[] = useMemo(
    () => [
      {
        value: 'all',
        label: t('portal.filters.allOrgs'),
        count: orgArticles.length + generalArticles.length,
      },
      ...user.orgs.map((org) => ({
        value: org.code,
        label: org.name,
        count: orgArticles.filter((a) => a.orgCodes.includes(org.code)).length,
      })),
    ],
    [orgArticles, generalArticles.length, t, user.orgs]
  );

  const scopeOptions: FilterSelectOption[] = useMemo(
    () => [
      {
        value: 'all',
        label: t('portal.filters.allScopes'),
        count: orgArticles.length + generalArticles.length,
      },
      { value: 'org', label: t('portal.filters.orgOnly'), count: orgArticles.length },
      { value: 'public', label: t('portal.filters.generalOnly'), count: generalArticles.length },
    ],
    [orgArticles.length, generalArticles.length, t]
  );

  const topicOptions: FilterSelectOption[] = useMemo(
    () => [
      {
        value: 'all',
        label: t('portal.filters.allCategories'),
        count: orgArticles.length + generalArticles.length,
      },
      ...categories.map((cat) => ({
        value: cat.name,
        label: cat.name,
        count: cat.count,
      })),
    ],
    [categories, orgArticles.length, generalArticles.length, t]
  );

  const orgDisplay = user.orgs.map((o) => o.name).join(', ') || t('portal.orgFallback');

  return (
    <div className="px-4 sm:px-6 lg:px-8 py-6 sm:py-7 space-y-6">
      {/* 1. FINNOVA Title Row */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start sm:items-center gap-3.5">
          <span
            aria-hidden="true"
            className="mt-0.5 sm:mt-0 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#E2E8F0] bg-white text-[#101C36]"
          >
            <IconBook size={17} />
          </span>
          <div>
            <h1 className="text-2xl sm:text-[30px] font-semibold leading-tight tracking-[-0.025em] text-[#101C36]">
              {t('portal.homeTitle')}
            </h1>
            <p className="mt-0.5 text-sm text-[#5B6784]">
              {t('portal.homeSubtitle', { orgs: orgDisplay })}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => filterSearchRef.current?.focus()}
            aria-label={t('portal.filters.activeFilters')}
            title={t('portal.filters.activeFilters')}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#E2E8F0] bg-white text-[#101C36] transition-colors hover:border-[#8592A6] hover:bg-[#F8FAFC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB]"
          >
            <IconSliders size={16} />
          </button>

          <Link
            to={`/portal/${slug}/requests?new=1`}
            className="ax-pressable inline-flex min-h-11 items-center gap-2 rounded-full bg-[#315CEB] px-5 py-2.5 text-sm font-semibold text-white shadow-[0_10px_24px_rgba(49,92,235,0.32)] hover:bg-[#244BD1] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB] focus-visible:ring-offset-2"
          >
            <IconPlus size={16} />
            <span>{t('portal.createRequest')}</span>
          </Link>
        </div>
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

      {/* 2. Four Crisp Visual Bento Insight Cards */}
      <PortalOverviewCards
        slug={slug}
        user={user}
        orgArticles={orgArticles}
        generalArticles={generalArticles}
        requests={requests}
        loading={loading}
        scopeFilter={scopeFilter}
        selectedCategory={selectedCategory}
        compactGrid={assistantOpen}
        onSelectScope={setScopeFilter}
        onSelectCategory={setSelectedCategory}
      />

      {/* 3. Custom Styled Horizontal Filter Pill Bar (Zero native <select>) */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-2 pr-1">
            <span className="text-xs font-semibold text-[#101C36]">
              {t('portal.filters.activeFilters')}
            </span>
            <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-[#101C36] px-1.5 text-[11px] font-semibold tabular-nums text-white">
              {activeFilterCount}
            </span>
          </div>

          {user.orgs.length > 1 && (
            <FilterSelect
              id="filter-org"
              ariaLabel={t('portal.filters.allOrgs')}
              value={selectedOrgCode}
              options={orgOptions}
              onChange={setSelectedOrgCode}
              leadingIcon={<IconBuilding size={13} />}
            />
          )}

          <FilterSelect
            id="filter-scope"
            ariaLabel={t('portal.filters.allScopes')}
            value={scopeFilter}
            options={scopeOptions}
            onChange={(val) => setScopeFilter(val as ScopeFilter)}
            leadingIcon={<IconShield size={13} />}
          />

          <FilterSelect
            id="filter-topic"
            ariaLabel={t('portal.filters.allCategories')}
            value={selectedCategory}
            options={topicOptions}
            onChange={setSelectedCategory}
            leadingIcon={<IconBook size={13} />}
          />

          {activeFilterCount > 0 && (
            <button
              type="button"
              onClick={resetAllFilters}
              className="min-h-9 rounded-full px-3 text-xs font-semibold text-[#315CEB] hover:bg-[#DCEBFE]/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB]"
            >
              {t('portal.filters.reset')}
            </button>
          )}
        </div>

        <form onSubmit={handleSearchSubmit} className="w-full lg:w-72 xl:w-80">
          <div className="flex items-center gap-2 rounded-full border border-[#8592A6] bg-[#F8FAFC] pl-4 pr-2.5 py-2 focus-within:border-[#315CEB] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#315CEB]/20">
            <input
              ref={filterSearchRef}
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('portal.searchPlaceholder')}
              aria-label={t('portal.searchPlaceholder')}
              className="w-full min-w-0 bg-transparent text-base sm:text-xs text-[#101C36] placeholder:text-[#5B6784] focus:outline-none"
            />
            <button
              type="submit"
              aria-label={t('portal.search.submit')}
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[#44546F] hover:bg-[#E2E8F0] hover:text-[#101C36] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB]"
            >
              <IconSearch size={15} />
            </button>
          </div>
        </form>
      </div>

      {/* 4. Crown Jewel: Sculpted Dark Navy Master–Detail Stage with Recessed Center Notch */}
      <PortalStageExplorer
        slug={slug}
        user={user}
        orgArticles={filteredOrgArticles}
        generalArticles={filteredGeneralArticles}
        requests={requests}
        loading={loading}
      />

      {/* 5. Clean Scannable Guide Catalog Below Stage */}
      <section aria-labelledby="full-catalog-heading" className="pt-2 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <h2 id="full-catalog-heading" className="text-base font-semibold text-[#101C36]">
              {t('portal.stage.catalogHeading')}
            </h2>
            <span className="rounded-full bg-[#EEF2F7] px-2.5 py-0.5 text-xs font-semibold tabular-nums text-[#44546F]">
              {loading ? '—' : catalogGuides.length}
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
        ) : catalogGuides.length === 0 ? (
          <EmptyState
            icon={<IconBook size={20} />}
            title={t('portal.stage.catalogEmptyTitle')}
            description={t('portal.stage.catalogEmptyDescription')}
            action={
              <Button size="sm" rounded="full" onClick={resetAllFilters}>
                {t('portal.filters.reset')}
              </Button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {catalogGuides.map((article) => {
              const tone = getBadgeTone(article);
              const badgeText =
                article.audienceBadge === 'public'
                  ? t('portal.generalBadge')
                  : t('portal.privateOrgBadge', { org: article.orgName || t('portal.orgFallback') });

              return (
                <Link
                  key={article.id}
                  to={`/portal/${slug}/articles/${article.id}`}
                  className="group flex flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-[#FAFBFE] p-5 transition-[transform,border-color,background-color,box-shadow] duration-200 hover:-translate-y-0.5 hover:border-[#315CEB]/60 hover:bg-white hover:shadow-[0_10px_24px_rgba(16,28,54,0.06)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB]"
                >
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <AudienceBadge label={badgeText} tone={tone} />
                      <span className="text-xs font-medium text-[#5B6784]">
                        {article.category}
                      </span>
                    </div>
                    <h3 className="text-base font-semibold text-[#101C36] group-hover:text-[#315CEB]">
                      {article.title}
                    </h3>
                    <p className="line-clamp-2 text-sm leading-relaxed text-[#44546F]">
                      {article.excerpt}
                    </p>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-[#E2E8F0] pt-3 text-xs text-[#5B6784]">
                    <span className="tabular-nums">
                      {t('portal.minShort', { count: article.readingMinutes })} ·{' '}
                      {formatPortalDate(article.updatedAt, i18n.language)}
                    </span>
                    <span className="inline-flex items-center gap-1 font-semibold text-[#315CEB]">
                      <span>{t('portal.readGuide')}</span>
                      <IconArrowUpRight
                        size={14}
                        className="transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                      />
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
