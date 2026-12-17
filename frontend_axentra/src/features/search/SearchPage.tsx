import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router-dom';
import { AudienceBadge } from '../../components/ui/AudienceBadge';
import { Button, buttonClassName } from '../../components/ui/Button';
import { Chip } from '../../components/ui/Chip';
import { EmptyState } from '../../components/ui/EmptyState';
import {
  IconAlertCircle,
  IconArrowUpRight,
  IconPlus,
  IconSearch,
  IconSparkles,
} from '../../components/ui/Icons';
import { SkeletonCard } from '../../components/ui/Spinner';
import { usePortalSession, type ScopeFilter } from '../../context/PortalSessionContext';
import { usePortalUi } from '../../context/PortalUiContext';
import { usePortalSlug } from '../../hooks/usePortalSlug';
import { searchArticles } from '../../api/searchApi';
import type { PortalArticle } from '../../types/portal';
import { formatPortalDate, getBadgeTone } from '../../utils/portalHelpers';

export function SearchPage() {
  const { t, i18n } = useTranslation();
  const slug = usePortalSlug();
  const { user, assistantEnabled } = usePortalSession();
  const { openAssistant } = usePortalUi();
  const [params, setParams] = useSearchParams();
  const initialQ = params.get('q') || '';
  const [input, setInput] = useState(initialQ);
  const [results, setResults] = useState<PortalArticle[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  const [scope, setScope] = useState<ScopeFilter>('all');
  const [selectedOrgCode, setSelectedOrgCode] = useState<string>('all');

  useEffect(() => {
    setSelectedOrgCode('all');
  }, [user]);

  useEffect(() => {
    const q = params.get('q') || '';
    setInput(q);
    let active = true;
    const controller = new AbortController();
    setLoading(true);
    setHasError(false);

    const load = searchArticles(slug, q, user, { signal: controller.signal });

    load
      .then((items) => {
        if (active) setResults(items);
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
  }, [params, user, slug, reloadKey]);

  const filteredResults = useMemo(() => {
    return results.filter((item) => {
      if (scope === 'org' && item.audienceBadge !== 'org') return false;
      if (scope === 'public' && item.audienceBadge !== 'public') return false;
      if (selectedOrgCode !== 'all' && item.audienceBadge === 'org') {
        return item.orgCodes.includes(selectedOrgCode);
      }
      if (selectedOrgCode !== 'all' && item.audienceBadge === 'public') {
        return false;
      }
      return true;
    });
  }, [results, scope, selectedOrgCode]);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const cleaned = input.trim();
    setParams(cleaned ? { q: cleaned } : {});
  }

  const activeQuery = (params.get('q') || '').trim();
  const orgDisplay = user.orgs.map((o) => o.name).join(', ') || user.email;
  const encodedSlug = encodeURIComponent(slug);

  return (
    <div className="mx-auto w-full max-w-4xl px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      <div className="space-y-4">
        <div>
          <h1 className="text-2xl sm:text-[28px] font-semibold tracking-tight text-[#101C36]">
            {t('portal.search.title')}
          </h1>
          <p className="mt-1 text-sm text-[#5B6784]">
            {t('portal.search.subtitle', { orgs: orgDisplay })}
          </p>
        </div>

        {/* Mobile-safe search form (no 375px horizontal overflow) */}
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-3.5 sm:p-4 space-y-3">
          <form onSubmit={handleSubmit} className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <div className="flex flex-1 min-w-0 items-center gap-2 rounded-full border border-[#8592A6] bg-[#F8FAFC] px-3.5 py-2 focus-within:border-[#315CEB] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#315CEB]/20">
              <IconSearch size={16} className="text-[#5B6784]" />
              <input
                type="search"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={t('portal.search.placeholder')}
                aria-label={t('portal.search.placeholder')}
                className="w-full min-w-0 bg-transparent text-base sm:text-sm text-[#101C36] placeholder:text-[#5B6784] focus:outline-none"
              />
            </div>
            <Button type="submit" size="md" rounded="full" className="w-full sm:w-auto">
              {t('portal.search.submit')}
            </Button>
          </form>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { key: 'all', label: t('portal.filters.allScopes') },
                  { key: 'org', label: t('portal.filters.orgOnly') },
                  { key: 'public', label: t('portal.filters.generalOnly') },
                ] as const
              ).map((tab) => (
                <Chip key={tab.key} active={scope === tab.key} onClick={() => setScope(tab.key)}>
                  {tab.label}
                </Chip>
              ))}

              {user.orgs.length > 1 &&
                user.orgs.map((org) => (
                  <Chip
                    key={org.id}
                    active={selectedOrgCode === org.code}
                    onClick={() =>
                      setSelectedOrgCode((prev) => (prev === org.code ? 'all' : org.code))
                    }
                  >
                    {org.name}
                  </Chip>
                ))}
            </div>

            {!loading && !hasError && (
              <p aria-live="polite" className="text-xs font-medium tabular-nums text-[#5B6784]">
                {t('portal.search.count', { count: filteredResults.length })}
              </p>
            )}
          </div>
        </div>
      </div>

      {hasError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm text-[#991B1B]"
        >
          <div className="flex items-center gap-2">
            <IconAlertCircle size={18} className="shrink-0" />
            <span>{t('portal.search.errorLoading')}</span>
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
      ) : loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : filteredResults.length === 0 ? (
        <EmptyState
          headingAs="h2"
          icon={<IconSearch size={20} />}
          title={t('portal.search.emptyTitle')}
          description={t('portal.search.emptyDescription')}
          action={
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              {assistantEnabled && (
                <button
                  type="button"
                  onClick={() => openAssistant(activeQuery || undefined)}
                  className={buttonClassName({ variant: 'primary', size: 'sm', rounded: 'full' })}
                >
                  <IconSparkles size={14} />
                  <span>{t('portal.askAssistant')}</span>
                </button>
              )}
              <Link
                to={
                  activeQuery
                    ? `/portal/${encodedSlug}/requests?new=1&summary=${encodeURIComponent(activeQuery)}`
                    : `/portal/${encodedSlug}/requests?new=1`
                }
                className={buttonClassName({
                  variant: assistantEnabled ? 'secondary' : 'primary',
                  size: 'sm',
                  rounded: 'full',
                })}
              >
                <IconPlus size={14} />
                <span>{t('portal.createRequest')}</span>
              </Link>
            </div>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filteredResults.map((item) => (
            <Link
              key={item.id}
              to={`/portal/${encodedSlug}/articles/${item.id}`}
              className="group flex flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-white p-5 transition-colors hover:border-[#315CEB]/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB]"
            >
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <AudienceBadge
                    label={
                      item.audienceBadge === 'public'
                        ? t('portal.generalBadge')
                        : t('portal.privateOrgBadge', { org: item.orgName || t('portal.orgFallback') })
                    }
                    tone={getBadgeTone(item)}
                  />
                  <span className="text-xs font-medium text-[#5B6784]">{item.category}</span>
                </div>
                <h2 className="text-base font-semibold text-[#101C36] group-hover:text-[#315CEB]">
                  {item.title}
                </h2>
                <p className="line-clamp-2 text-sm leading-relaxed text-[#44546F]">
                  {item.excerpt}
                </p>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-[#E2E8F0]/80 pt-3 text-xs text-[#5B6784]">
                <span className="tabular-nums">
                  {t('portal.minShort', { count: item.readingMinutes })} ·{' '}
                  {formatPortalDate(item.updatedAt, i18n.language)}
                </span>
                <span className="inline-flex items-center gap-1 font-semibold text-[#315CEB]">
                  <span>{t('portal.readGuide')}</span>
                  <IconArrowUpRight size={14} />
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
