import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AudienceBadge } from '../../components/ui/AudienceBadge';
import { Button, buttonClassName } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import {
  IconAlertCircle,
  IconBook,
  IconCheckCircle,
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
import {
  getArticleById,
  getRelatedArticles,
  submitArticleFeedback as sendArticleFeedback,
} from '../../api/articleApi';
import type { PortalArticle } from '../../types/portal';
import { formatPortalDate, getBadgeTone } from '../../utils/portalHelpers';

export function ArticlePage() {
  const { t, i18n } = useTranslation();
  const { id } = useParams<{ id: string }>();
  const slug = usePortalSlug();
  const navigate = useNavigate();
  const { user, assistantEnabled, getPortalTitle } = usePortalSession();
  const { openAssistant } = usePortalUi();
  const [article, setArticle] = useState<PortalArticle | null>(null);
  const [loading, setLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [savedFeedback, setSavedFeedback] = useState<'helpful' | 'not_helpful' | null>(null);
  const [feedbackStatus, setFeedbackStatus] = useState<'idle' | 'submitting' | 'error'>('idle');
  const [related, setRelated] = useState<PortalArticle[]>([]);

  const mountedRef = useRef(true);
  const viewGenerationRef = useRef(0);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    const gen = viewGenerationRef.current + 1;
    viewGenerationRef.current = gen;
    const controller = new AbortController();
    setLoading(true);
    setHasError(false);
    setSavedFeedback(null);
    setFeedbackStatus('idle');

    const isValidNumericId = Boolean(id && /^\d+$/.test(id));
    const articleId = isValidNumericId ? Number(id) : NaN;
    if (!isValidNumericId || !Number.isSafeInteger(articleId) || articleId <= 0) {
      setArticle(null);
      setLoading(false);
      return () => {
        active = false;
        viewGenerationRef.current += 1;
        controller.abort();
      };
    }

    const load = getArticleById(slug, articleId, user, { signal: controller.signal });

    load
      .then((res) => {
        if (!active) return;
        if (!res) {
          setArticle(null);
          setSavedFeedback(null);
          return;
        }
        setArticle(res.article);
        setSavedFeedback(
          res.feedback ? (res.feedback.helpful ? 'helpful' : 'not_helpful') : null
        );
      })
      .catch((err) => {
        if (!active || (err instanceof DOMException && err.name === 'AbortError')) return;
        setArticle(null);
        setSavedFeedback(null);
        setHasError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      viewGenerationRef.current += 1;
      controller.abort();
    };
  }, [id, user, slug, reloadKey]);

  useEffect(() => {
    if (!article) {
      setRelated([]);
      return;
    }

    let active = true;
    const controller = new AbortController();
    const load = getRelatedArticles(slug, article, user, {
      signal: controller.signal,
    });

    load
      .then((rows) => {
        if (!active) return;
        setRelated(rows);
      })
      .catch((err) => {
        if (!active || (err instanceof DOMException && err.name === 'AbortError')) return;
        setRelated([]);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [article, user, slug]);

  async function submitFeedback(helpful: boolean) {
    if (!article || feedbackStatus === 'submitting') return;
    const submitGen = viewGenerationRef.current;
    const targetId = article.id;
    const targetTitle = article.title;
    setFeedbackStatus('submitting');

    if (helpful) {
      try {
        const res = await sendArticleFeedback(slug, targetId, true, user.id);
        if (!mountedRef.current || viewGenerationRef.current !== submitGen) return;
        setSavedFeedback(res.helpful ? 'helpful' : 'not_helpful');
        setFeedbackStatus('idle');
      } catch {
        if (!mountedRef.current || viewGenerationRef.current !== submitGen) return;
        setFeedbackStatus('error');
      }
      return;
    }

    try {
      await sendArticleFeedback(slug, targetId, false, user.id);
      if (mountedRef.current && viewGenerationRef.current === submitGen) {
        setSavedFeedback('not_helpful');
      }
    } catch {
      // Still escalate to a support request even if feedback logging fails.
    }

    if (!mountedRef.current || viewGenerationRef.current !== submitGen) return;
    setFeedbackStatus('idle');
    navigate(
      `/portal/${encodeURIComponent(slug)}/requests?new=1&summary=${encodeURIComponent(
        t('portal.article.questionAbout', { title: targetTitle })
      )}`
    );
  }

  const portalTitle = getPortalTitle(slug);
  const encodedSlug = encodeURIComponent(slug);

  return (
    <div className="mx-auto w-full max-w-3xl px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-[#5B6784]">
        <Link
          to={`/portal/${encodedSlug}`}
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
                to={`/portal/${encodedSlug}`}
                className={buttonClassName({ variant: 'primary', size: 'sm', rounded: 'full' })}
              >
                {t('portal.article.backHome')}
              </Link>
              <Link
                to={`/portal/${encodedSlug}/search`}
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
                      : t('portal.privateOrgBadge', { org: article.orgName || t('portal.orgFallback') })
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

            <div className="border-t border-[#E2E8F0] pt-5 space-y-2 max-w-[68ch] text-[15px] leading-7 text-[#172B4D]">
              {article.bodyText
                .split('\n')
                .filter((line) => line.trim())
                .map((line, idx) => {
                  // Keep list nesting and code indentation that the sync preserved as leading spaces.
                  const indent = line.length - line.trimStart().length;
                  const isListItem = /^\s*(?:-|\d+\.)\s/.test(line);
                  return (
                    <p
                      key={idx}
                      className={`whitespace-pre-wrap ${isListItem ? 'pl-4 -indent-4' : ''}`}
                      style={indent > 0 ? { marginLeft: `${indent * 0.5}ch` } : undefined}
                    >
                      {line.trimStart()}
                    </p>
                  );
                })}
            </div>

            <div className="rounded-xl border border-[#99F6E4] bg-[#CCFBF1]/50 px-4 py-3 flex items-center gap-2.5 text-xs font-medium text-[#0F766E]">
              <IconShield size={15} className="shrink-0" />
              <span>
                {article.audienceBadge === 'public'
                  ? t('portal.article.publicNote', { portal: portalTitle })
                  : t('portal.article.privateNote', {
                      org:
                        article.orgName ||
                        user.orgs.map((o) => o.name).join(', ') ||
                        t('portal.orgFallback'),
                    })}
              </span>
            </div>
          </Card>

          {/* Was this article helpful? */}
          <Card className="p-5 sm:p-6 space-y-3">
            <div className="space-y-1">
              <h2 className="text-sm font-semibold text-[#101C36]">
                {t('portal.article.helpfulTitle')}
              </h2>
              <p className="text-xs text-[#5B6784]">{t('portal.article.helpfulBody')}</p>
            </div>

            {savedFeedback === 'helpful' ? (
              <div
                role="status"
                aria-live="polite"
                className="flex items-center gap-2 rounded-xl border border-[#99F6E4] bg-[#CCFBF1]/70 px-3.5 py-2.5 text-xs font-medium text-[#0F766E]"
              >
                <IconCheckCircle size={16} className="shrink-0" />
                <span>{t('portal.article.helpfulThanks')}</span>
              </div>
            ) : (
              <>
                {savedFeedback === 'not_helpful' && (
                  <div
                    role="status"
                    aria-live="polite"
                    className="flex items-center gap-2 rounded-xl border border-[#FDE68A] bg-[#FEF3C7]/70 px-3.5 py-2.5 text-xs font-medium text-[#92400E]"
                  >
                    <IconAlertCircle size={16} className="shrink-0" />
                    <span>{t('portal.article.notHelpfulRecorded')}</span>
                  </div>
                )}
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    size="sm"
                    rounded="full"
                    disabled={feedbackStatus === 'submitting'}
                    onClick={() => void submitFeedback(true)}
                  >
                    <IconCheckCircle size={14} />
                    <span>{t('portal.article.helpfulYes')}</span>
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    rounded="full"
                    disabled={feedbackStatus === 'submitting'}
                    onClick={() => void submitFeedback(false)}
                  >
                    <IconAlertCircle size={14} />
                    <span>{t('portal.article.helpfulNo')}</span>
                  </Button>
                </div>
                {feedbackStatus === 'error' && (
                  <p role="alert" className="text-xs text-[#991B1B]">
                    {t('portal.article.helpfulError')}
                  </p>
                )}
              </>
            )}
          </Card>

          {related.length > 0 && (
            <Card className="p-5 sm:p-6 space-y-3">
              <h2 className="text-sm font-semibold text-[#101C36]">
                {t('portal.article.relatedHeading')}
              </h2>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {related.map((item) => (
                  <Link
                    key={item.id}
                    to={`/portal/${encodedSlug}/articles/${item.id}`}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-3 text-xs transition-colors hover:border-[#315CEB] hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB]"
                  >
                    <span className="inline-flex min-w-0 items-center gap-2 font-medium text-[#101C36]">
                      <IconBook size={14} className="shrink-0 text-[#315CEB]" />
                      <span className="truncate">{item.title}</span>
                    </span>
                    <AudienceBadge
                      label={
                        item.audienceBadge === 'public'
                          ? t('portal.generalBadge')
                          : t('portal.privateOrgBadge', { org: item.orgName || t('portal.orgFallback') })
                      }
                      tone={getBadgeTone(item)}
                    />
                  </Link>
                ))}
              </div>
            </Card>
          )}

          {/* Bottom Escalation Strip */}
          <Card className="p-5 sm:p-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between bg-[#F1F5F9]/60">
            <div className="space-y-1">
              <h2 className="text-sm font-semibold text-[#101C36]">
                {t('portal.article.stillNeedHelp')}
              </h2>
              <p className="text-xs text-[#5B6784]">{t('portal.article.stillNeedHelpBody')}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {assistantEnabled && (
                <button
                  type="button"
                  onClick={() => openAssistant(article.title)}
                  className={buttonClassName({ variant: 'secondary', size: 'sm', rounded: 'full' })}
                >
                  <IconSparkles size={14} className="text-[#315CEB]" />
                  <span>{t('portal.askAssistant')}</span>
                </button>
              )}
              <Link
                to={`/portal/${encodedSlug}/requests?new=1&summary=${encodeURIComponent(
                  t('portal.article.questionAbout', { title: article.title })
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
