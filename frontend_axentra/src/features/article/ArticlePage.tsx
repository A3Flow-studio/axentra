import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';
import { AudienceBadge } from '../../components/ui/AudienceBadge';
import { Button, buttonClassName } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import {
  IconAlertCircle,
  IconClock,
  IconPlus,
  IconSearch,
  IconShield,
  IconSparkles,
} from '../../components/ui/Icons';
import { SkeletonCard } from '../../components/ui/Spinner';
import { usePortalSession } from '../../context/PortalSessionContext';
import { usePortalUi } from '../../context/PortalUiContext';
import { usePortalSlug } from '../../hooks/usePortalSlug';
import { mockGetArticleById } from '../../mocks/handlers';
import { apiFetch, USE_MOCK } from '../../services/apiClient';
import type { PortalArticle } from '../../types/portal';
import { formatPortalDate, getBadgeTone } from '../../utils/portalHelpers';

export function ArticlePage() {
  const { t, i18n } = useTranslation();
  const { id } = useParams<{ id: string }>();
  const slug = usePortalSlug();
  const { user, getPortalTitle } = usePortalSession();
  const { openAssistant } = usePortalUi();
  const [article, setArticle] = useState<PortalArticle | null>(null);
  const [loading, setLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    setLoading(true);
    setHasError(false);

    const articleId = Number(id);
    const load = USE_MOCK
      ? mockGetArticleById(articleId, user)
      : apiFetch<{ article: PortalArticle } | PortalArticle>(
          `/portal/${encodeURIComponent(slug)}/articles/${encodeURIComponent(String(id || ''))}`,
          { signal: controller.signal }
        ).then((res) => ('article' in res ? res.article : res));

    load
      .then((res) => {
        if (active) setArticle(res ?? null);
      })
      .catch((err) => {
        if (!active || (err instanceof DOMException && err.name === 'AbortError')) return;
        setArticle(null);
        setHasError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [id, user, slug, reloadKey]);

  const portalTitle = getPortalTitle(slug);

  return (
    <div className="mx-auto w-full max-w-3xl px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-[#5B6784]">
        <Link
          to={`/portal/${slug}`}
          className="font-medium text-[#315CEB] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB] rounded"
        >
          {t('portal.article.breadcrumbHome')}
        </Link>
        <span aria-hidden="true">/</span>
        <span className="truncate font-medium text-[#101C36]">
          {article ? article.title : t('portal.article.breadcrumbCurrent')}
        </span>
      </nav>

      {hasError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-4 text-sm text-[#991B1B]"
        >
          <div className="flex items-center gap-2">
            <IconAlertCircle size={18} className="shrink-0" />
            <span>{t('portal.errors.loadArticle')}</span>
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
        <SkeletonCard />
      ) : !article ? (
        <EmptyState
          headingAs="h1"
          icon={<IconAlertCircle size={20} />}
          title={t('portal.article.notFoundTitle')}
          description={t('portal.article.notFoundDescription')}
          action={
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <Link
                to={`/portal/${slug}`}
                className={buttonClassName({ variant: 'primary', size: 'sm', rounded: 'full' })}
              >
                {t('portal.article.backHome')}
              </Link>
              <Link
                to={`/portal/${slug}/search`}
                className={buttonClassName({ variant: 'secondary', size: 'sm', rounded: 'full' })}
              >
                <IconSearch size={14} />
                <span>{t('portal.article.searchGuides')}</span>
              </Link>
            </div>
          }
        />
      ) : (
        <article className="space-y-6">
          <Card className="p-6 sm:p-8 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <AudienceBadge
                  label={
                    article.audienceBadge === 'public'
                      ? t('portal.generalBadge')
                      : t('portal.privateOrgBadge', { org: article.orgName || 'Org' })
                  }
                  tone={getBadgeTone(article)}
                />
                <span className="rounded-full bg-[#F1F5F9] px-2.5 py-1 text-[11px] font-medium text-[#44546F]">
                  {article.category}
                </span>
              </div>

              <div className="flex items-center gap-3 text-xs tabular-nums text-[#5B6784]">
                <span className="inline-flex items-center gap-1">
                  <IconClock size={13} />
                  {t('portal.minRead', { count: article.readingMinutes })}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {t('portal.article.updatedOn', {
                    date: formatPortalDate(article.updatedAt, i18n.language),
                  })}
                </span>
              </div>
            </div>

            <h1 className="text-2xl sm:text-[28px] font-semibold leading-tight tracking-tight text-[#101C36]">
              {article.title}
            </h1>

            <p className="text-base font-medium leading-relaxed text-[#44546F]">
              {article.excerpt}
            </p>

            <div className="border-t border-[#E2E8F0] pt-5 space-y-4 max-w-[68ch] text-[15px] leading-7 text-[#172B4D]">
              {article.bodyText
                .split(/\n+/)
                .filter(Boolean)
                .map((paragraph, idx) => (
                  <p key={idx}>{paragraph}</p>
                ))}
            </div>

            <div className="rounded-xl border border-[#99F6E4] bg-[#CCFBF1]/50 px-4 py-3 flex items-center gap-2.5 text-xs font-medium text-[#0F766E]">
              <IconShield size={15} className="shrink-0" />
              <span>
                {article.audienceBadge === 'public'
                  ? t('portal.article.publicNote', { portal: portalTitle })
                  : t('portal.article.privateNote', {
                      org: article.orgName || user.orgs.map((o) => o.name).join(', '),
                    })}
              </span>
            </div>
          </Card>

          {/* Bottom Escalation Strip */}
          <Card className="p-5 sm:p-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between bg-[#F1F5F9]/60">
            <div className="space-y-1">
              <h2 className="text-sm font-semibold text-[#101C36]">
                {t('portal.article.stillNeedHelp')}
              </h2>
              <p className="text-xs text-[#5B6784]">{t('portal.article.stillNeedHelpBody')}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => openAssistant(article.title)}
                className={buttonClassName({ variant: 'secondary', size: 'sm', rounded: 'full' })}
              >
                <IconSparkles size={14} className="text-[#315CEB]" />
                <span>{t('portal.askAssistant')}</span>
              </button>
              <Link
                to={`/portal/${slug}/requests?new=1&summary=${encodeURIComponent(
                  `Question about: ${article.title}`
                )}`}
                className={buttonClassName({ variant: 'primary', size: 'sm', rounded: 'full' })}
              >
                <IconPlus size={14} />
                <span>{t('portal.createRequest')}</span>
              </Link>
            </div>
          </Card>
        </article>
      )}
    </div>
  );
}
