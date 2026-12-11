import { useEffect, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router-dom';
import { AudienceBadge } from '../../components/ui/AudienceBadge';
import { Button, buttonClassName } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import {
  IconAlertCircle,
  IconArrowUpRight,
  IconBook,
  IconPlus,
  IconShield,
  IconSparkles,
} from '../../components/ui/Icons';
import { Spinner } from '../../components/ui/Spinner';
import { usePortalSession } from '../../context/PortalSessionContext';
import { usePortalSlug } from '../../hooks/usePortalSlug';
import { askAssistant, searchAssistantFallback } from '../../api/assistantApi';
import type { AssistantMessage, PortalArticle } from '../../types/portal';
import { getBadgeTone } from '../../utils/portalHelpers';

export function AssistantPage() {
  const { t } = useTranslation();
  const slug = usePortalSlug();
  const { user } = usePortalSession();
  const [params] = useSearchParams();

  const [question, setQuestion] = useState(params.get('q') || '');
  const [messages, setMessages] = useState<AssistantMessage[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<{
    type: 'quota' | 'network';
    retryAfterSec?: number;
  } | null>(null);
  const [failedQuestion, setFailedQuestion] = useState<string | null>(null);

  // Sync URL ?q= parameter cleanly when navigating from Search or Guide pages
  useEffect(() => {
    const qParam = params.get('q');
    if (qParam) {
      setQuestion(qParam);
    }
  }, [params]);

  // Prevent cross-organization leakage if active client/persona changes
  useEffect(() => {
    setMessages([]);
    setError(null);
    setFailedQuestion(null);
  }, [user.id]);

  async function submitQuestion(rawText: string) {
    const trimmed = rawText.trim();
    if (!trimmed || submitting) return;

    const userMsg: AssistantMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: trimmed,
      createdAt: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMsg]);
    setQuestion('');
    setSubmitting(true);
    setError(null);
    setFailedQuestion(null);

    try {
      const result = await askAssistant(slug, trimmed, user);

      if (result.quotaRetryAfterSec !== undefined) {
        setError({ type: 'quota', retryAfterSec: result.quotaRetryAfterSec });
        setFailedQuestion(trimmed);
        return;
      }

      const assistantMsg: AssistantMessage = {
        id: `assistant-${Date.now()}`,
        role: 'assistant',
        content: result.answer,
        citations: result.citations || [],
        kind: result.fallbackMode === 'search_only' ? 'fallback' : 'answer',
        answered: result.answered,
        createdAt: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch {
      setFailedQuestion(trimmed);
      setError({ type: 'network' });

      try {
        const top = await searchAssistantFallback(slug, trimmed, user);
        if (top.length > 0) {
          setMessages((prev) => [
            ...prev,
            {
              id: `assistant-${Date.now()}`,
              role: 'assistant',
              content: t('portal.assistant.fallbackMessage'),
              citations: top,
              kind: 'fallback',
              createdAt: new Date().toISOString(),
            },
          ]);
        }
      } catch {
        // Search fallback is best-effort; the retry banner remains available.
      }
    } finally {
      setSubmitting(false);
    }
  }

  function handleAsk(e: FormEvent) {
    e.preventDefault();
    void submitQuestion(question);
  }

  const starterPrompts = [
    t('portal.assistant.prompts.vpn'),
    t('portal.assistant.prompts.api'),
    t('portal.assistant.prompts.maintenance'),
  ];

  const orgDisplay = user.orgs.map((o) => o.name).join(' + ') || user.email;
  const lastUserQuestion =
    [...messages].reverse().find((m) => m.role === 'user')?.content || question;
  const lastAssistantAnswer =
    [...messages].reverse().find((m) => m.role === 'assistant')?.content || '';
  const escalateDetails = lastAssistantAnswer.trim().slice(0, 500);

  return (
    <div className="mx-auto w-full max-w-3xl px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      <div className="space-y-2">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-[#CCFBF1] px-3 py-1 text-xs font-medium text-[#0F766E]">
          <IconShield size={13} />
          <span>{t('portal.assistant.scopedBadge', { orgs: orgDisplay })}</span>
        </div>
        <h1 className="text-2xl sm:text-[28px] font-semibold tracking-tight text-[#101C36]">
          {t('portal.assistant.title')}
        </h1>
        <p className="text-sm text-[#5B6784]">{t('portal.assistant.subtitle')}</p>
      </div>

      {/* Chat & Answer Thread */}
      <Card className="p-5 sm:p-6 space-y-5">
        {messages.length === 0 ? (
          <div className="space-y-4">
            <div className="space-y-1">
              <h2 className="text-base font-semibold text-[#101C36]">
                {t('portal.assistant.emptyTitle')}
              </h2>
              <p className="text-xs text-[#5B6784]">{t('portal.assistant.emptySubtitle')}</p>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {starterPrompts.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => void submitQuestion(prompt)}
                  className="flex items-start justify-between gap-2 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 text-left text-xs font-medium text-[#101C36] transition-colors hover:border-[#315CEB]/60 hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB]"
                >
                  <span>{prompt}</span>
                  <IconArrowUpRight size={14} className="mt-0.5 shrink-0 text-[#5B6784]" />
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-4" aria-live="polite">
            {messages.map((msg) =>
              msg.role === 'user' ? (
                <div key={msg.id} className="flex justify-end">
                  <div className="max-w-[85%] rounded-2xl bg-[#101C36] px-4 py-3 text-sm text-white">
                    {msg.content}
                  </div>
                </div>
              ) : (
                <div
                  key={msg.id}
                  className="rounded-2xl border border-[#C7DCFE] bg-[#DCEBFE]/45 p-4 space-y-3 text-sm text-[#101C36]"
                >
                  {msg.kind === 'fallback' && (
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[#92400E]">
                      <IconAlertCircle size={13} className="shrink-0" />
                      <span>{t('portal.assistant.fallbackNotice')}</span>
                    </div>
                  )}

                  <p className="leading-relaxed">{msg.content}</p>

                  {msg.citations && msg.citations.length > 0 && (
                    <div className="border-t border-[#C7DCFE] pt-3 space-y-2">
                      <div className="text-xs font-semibold text-[#44546F]">
                        {t('portal.assistant.sourcesHeading')}
                      </div>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {msg.citations.map((cite) => (
                          <Link
                            key={cite.id}
                            to={`/portal/${slug}/articles/${cite.id}`}
                            className="flex items-center justify-between gap-2 rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-xs transition-colors hover:border-[#315CEB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB]"
                          >
                            <span className="inline-flex min-w-0 items-center gap-1.5 font-medium text-[#101C36]">
                              <IconBook size={13} className="shrink-0 text-[#315CEB]" />
                              <span className="truncate">{cite.title}</span>
                            </span>
                            <AudienceBadge
                              label={
                                cite.audienceBadge === 'public'
                                  ? t('portal.generalBadge')
                                  : cite.orgName || t('portal.orgFallback')
                              }
                              tone={getBadgeTone(cite)}
                            />
                          </Link>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="flex justify-end pt-1">
                    <Link
                      to={
                        `/portal/${slug}/requests?new=1&summary=${encodeURIComponent(
                          lastUserQuestion
                        )}` +
                        (escalateDetails ? `&details=${encodeURIComponent(escalateDetails)}` : '')
                      }
                      className="inline-flex min-h-6 items-center gap-1 px-2 text-xs font-semibold text-[#315CEB] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB] rounded"
                    >
                      <IconPlus size={13} />
                      <span>{t('portal.assistant.escalate')}</span>
                    </Link>
                  </div>
                </div>
              )
            )}

            {submitting && (
              <div className="flex items-center gap-2 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3 text-xs text-[#5B6784]">
                <Spinner size={14} label={t('portal.assistant.thinking')} />
                <span>{t('portal.assistant.thinking')}</span>
              </div>
            )}
          </div>
        )}

        {error?.type === 'network' && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs text-[#991B1B]"
          >
            <div className="flex items-center gap-2">
              <IconAlertCircle size={16} className="shrink-0" />
              <span>{t('portal.assistant.errorMessage')}</span>
            </div>
            <Button
              size="sm"
              variant="secondary"
              rounded="full"
              disabled={submitting || !failedQuestion}
              onClick={() => failedQuestion && void submitQuestion(failedQuestion)}
            >
              {t('portal.requests.retry')}
            </Button>
          </div>
        )}

        {error?.type === 'quota' && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#FDE68A] bg-[#FEF3C7] px-3.5 py-3 text-xs text-[#92400E]"
          >
            <div className="flex items-start gap-2">
              <IconAlertCircle size={16} className="mt-0.5 shrink-0" />
              <div className="space-y-0.5">
                <div className="font-semibold">{t('portal.assistant.limitTitle')}</div>
                <p>{t('portal.assistant.limitBody')}</p>
                {error.retryAfterSec ? (
                  <p>{t('portal.assistant.limitRetryIn', { seconds: error.retryAfterSec })}</p>
                ) : null}
              </div>
            </div>
            <Button
              size="sm"
              variant="secondary"
              rounded="full"
              disabled={submitting || !failedQuestion}
              onClick={() => failedQuestion && void submitQuestion(failedQuestion)}
            >
              {t('portal.requests.retry')}
            </Button>
          </div>
        )}

        <form onSubmit={handleAsk} className="flex flex-col gap-2.5 sm:flex-row">
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder={t('portal.assistant.placeholder')}
            aria-label={t('portal.assistant.placeholder')}
            disabled={submitting}
            className="min-h-11 flex-1 rounded-full border border-[#8592A6] bg-white px-4 text-base sm:text-sm text-[#101C36] placeholder:text-[#5B6784] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB]"
          />
          <Button type="submit" rounded="full" disabled={submitting || !question.trim()}>
            <IconSparkles size={15} />
            <span>{t('portal.assistant.ask')}</span>
          </Button>
        </form>
      </Card>

      <div className="flex justify-center">
        <Link
          to={
            lastUserQuestion.trim()
              ? `/portal/${slug}/requests?new=1&summary=${encodeURIComponent(
                  lastUserQuestion.trim()
                )}` + (escalateDetails ? `&details=${encodeURIComponent(escalateDetails)}` : '')
              : `/portal/${slug}/requests?new=1`
          }
          className={buttonClassName({ variant: 'secondary', size: 'sm', rounded: 'full' })}
        >
          <IconPlus size={14} />
          <span>{t('portal.createRequest')}</span>
        </Link>
      </div>
    </div>
  );
}
