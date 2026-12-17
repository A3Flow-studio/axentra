import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router-dom';
import { AudienceBadge } from '../../components/ui/AudienceBadge';
import { Button, buttonClassName } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import {
  IconAlertCircle,
  IconArrowUpRight,
  IconBook,
  IconPlus,
  IconSearch,
  IconShield,
  IconSparkles,
} from '../../components/ui/Icons';
import { Spinner } from '../../components/ui/Spinner';
import { usePortalSession } from '../../context/PortalSessionContext';
import {
  MAX_QUESTION_LENGTH,
  getQuotaAlertCopy,
  getValidationErrorMessage,
  useAssistantConversation,
} from '../../hooks/useAssistantConversation';
import { usePortalSlug } from '../../hooks/usePortalSlug';
import { getBadgeTone } from '../../utils/portalHelpers';

export function AssistantPage() {
  const { t } = useTranslation();
  const slug = usePortalSlug();
  const { user, assistantEnabled } = usePortalSession();
  const [params] = useSearchParams();

  const [question, setQuestion] = useState(params.get('q') || '');

  const clearComposer = useCallback(() => {
    setQuestion('');
  }, []);

  const {
    messages,
    conversationId,
    conversations,
    submitting,
    error,
    failedQuestion,
    submitQuestion,
    clearError,
    selectConversation,
    startNewConversation,
    buildEscalatePath,
  } = useAssistantConversation({
    slug,
    user,
    enabled: assistantEnabled,
    t,
    onQuestionAccepted: clearComposer,
  });

  // Sync URL ?q= parameter cleanly when navigating from Search or Guide pages
  useEffect(() => {
    const qParam = params.get('q');
    if (qParam) {
      setQuestion(qParam);
    }
  }, [params]);

  if (!assistantEnabled) {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 sm:px-6 py-6 sm:py-8">
        <EmptyState
          headingAs="h1"
          icon={<IconShield size={22} />}
          title={t('portal.assistant.disabledTitle')}
          description={t('portal.assistant.disabledBody')}
          action={
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <Link
                to={`/portal/${encodeURIComponent(slug)}`}
                className={buttonClassName({ variant: 'primary', size: 'sm', rounded: 'full' })}
              >
                {t('portal.article.backHome')}
              </Link>
              <Link
                to={`/portal/${encodeURIComponent(slug)}/search`}
                className={buttonClassName({ variant: 'secondary', size: 'sm', rounded: 'full' })}
              >
                <IconSearch size={14} />
                <span>{t('portal.article.searchGuides')}</span>
              </Link>
              <Link
                to={`/portal/${encodeURIComponent(slug)}/requests?new=1`}
                className={buttonClassName({ variant: 'secondary', size: 'sm', rounded: 'full' })}
              >
                <IconPlus size={14} />
                <span>{t('portal.createRequest')}</span>
              </Link>
            </div>
          }
        />
      </div>
    );
  }

  function handleAsk(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;
    void submitQuestion(question);
  }

  const trimmedLength = question.trim().length;
  const quotaCopy = error?.type === 'quota' ? getQuotaAlertCopy(t, error) : null;

  const starterPrompts = [
    t('portal.assistant.prompts.vpn'),
    t('portal.assistant.prompts.api'),
    t('portal.assistant.prompts.maintenance'),
  ];

  const orgDisplay = user.orgs.map((o) => o.name).join(' + ') || user.email;
  const pageEscalatePath =
    messages.length > 0
      ? buildEscalatePath(messages.length - 1, question)
      : `/portal/${encodeURIComponent(slug)}/requests?new=1${
          question.trim() ? `&summary=${encodeURIComponent(question.trim())}` : ''
        }`;

  return (
    <div className="mx-auto w-full max-w-3xl px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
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

        {(messages.length > 0 ||
          conversations.length > 1 ||
          (conversations.length === 1 && conversationId === null)) && (
          <div className="flex flex-wrap items-center gap-2">
            {(conversations.length > 1 ||
              (conversations.length === 1 && conversationId === null)) && (
              <select
                aria-label={t('portal.assistant.historyLabel')}
                value={conversationId ?? ''}
                onChange={(e) => {
                  const id = Number(e.target.value);
                  if (id > 0) selectConversation(id);
                }}
                className="min-h-9 rounded-full border border-[#E2E8F0] bg-white px-3 text-xs text-[#101C36] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB]"
              >
                {conversationId === null && (
                  <option value="">{t('portal.assistant.clearChat')}</option>
                )}
                {conversations.map((conv) => {
                  const firstUser = conv.messages.find((m) => m.role === 'user')?.content || `#${conv.id}`;
                  const label = firstUser.length > 42 ? `${firstUser.slice(0, 42)}…` : firstUser;
                  return (
                    <option key={conv.id} value={conv.id}>
                      {label}
                    </option>
                  );
                })}
              </select>
            )}
            {messages.length > 0 && (
              <Button size="sm" variant="secondary" rounded="full" onClick={startNewConversation}>
                {t('portal.assistant.clearChat')}
              </Button>
            )}
          </div>
        )}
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
                  disabled={submitting}
                  onClick={() => void submitQuestion(prompt)}
                  className="flex items-start justify-between gap-2 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 text-left text-xs font-medium text-[#101C36] transition-colors hover:border-[#315CEB]/60 hover:bg-white disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB]"
                >
                  <span>{prompt}</span>
                  <IconArrowUpRight size={14} className="mt-0.5 shrink-0 text-[#5B6784]" />
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-4" aria-live="polite">
            {messages.map((msg, idx) =>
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
                            to={`/portal/${encodeURIComponent(slug)}/articles/${cite.id}`}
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
                      to={buildEscalatePath(idx, question)}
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

        {error?.type === 'disabled' && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-3 text-xs text-[#334155]"
          >
            <div className="flex items-start gap-2">
              <IconShield size={16} className="mt-0.5 shrink-0 text-[#475569]" />
              <div className="space-y-0.5">
                <div className="font-semibold text-[#101C36]">
                  {t('portal.assistant.disabledTitle')}
                </div>
                <p>{t('portal.assistant.disabledBody')}</p>
              </div>
            </div>
            <Link
              to={`/portal/${encodeURIComponent(slug)}/requests?new=1`}
              className={buttonClassName({ variant: 'secondary', size: 'sm', rounded: 'full' })}
            >
              <IconPlus size={13} />
              <span>{t('portal.createRequest')}</span>
            </Link>
          </div>
        )}

        {error?.type === 'validation' && (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs text-[#991B1B]"
          >
            <IconAlertCircle size={16} className="shrink-0" />
            <span>{getValidationErrorMessage(t, error)}</span>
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
              onClick={() => failedQuestion && void submitQuestion(failedQuestion, { isRetry: true })}
            >
              {t('portal.requests.retry')}
            </Button>
          </div>
        )}

        {error?.type === 'quota' && quotaCopy && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#FDE68A] bg-[#FEF3C7] px-3.5 py-3 text-xs text-[#92400E]"
          >
            <div className="flex items-start gap-2">
              <IconAlertCircle size={16} className="mt-0.5 shrink-0" />
              <div className="space-y-0.5">
                <div className="font-semibold">{quotaCopy.title}</div>
                <p>{quotaCopy.body}</p>
                {quotaCopy.retryHint ? <p>{quotaCopy.retryHint}</p> : null}
              </div>
            </div>
            <Button
              size="sm"
              variant="secondary"
              rounded="full"
              disabled={submitting || !failedQuestion}
              onClick={() => failedQuestion && void submitQuestion(failedQuestion, { isRetry: true })}
            >
              {t('portal.requests.retry')}
            </Button>
          </div>
        )}

        <form onSubmit={handleAsk} className="space-y-1.5">
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <input
              type="text"
              value={question}
              onChange={(e) => {
                setQuestion(e.target.value);
                if (error?.type === 'validation') clearError();
              }}
              placeholder={t('portal.assistant.placeholder')}
              aria-label={t('portal.assistant.placeholder')}
              disabled={submitting}
              className="min-h-11 flex-1 rounded-full border border-[#8592A6] bg-white px-4 text-base sm:text-sm text-[#101C36] placeholder:text-[#5B6784] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB]"
            />
            <Button type="submit" rounded="full" disabled={submitting || !question.trim()}>
              <IconSparkles size={15} />
              <span>{t('portal.assistant.ask')}</span>
            </Button>
          </div>
          {trimmedLength > 850 && (
            <div
              className={`px-2 text-right text-xs tabular-nums ${
                trimmedLength > MAX_QUESTION_LENGTH ? 'font-semibold text-[#B91C1C]' : 'text-[#5B6784]'
              }`}
            >
              {t('portal.assistant.charCount', {
                count: trimmedLength,
                max: MAX_QUESTION_LENGTH,
              })}
            </div>
          )}
        </form>
      </Card>

      <div className="flex justify-center">
        <Link
          to={pageEscalatePath}
          className={buttonClassName({ variant: 'secondary', size: 'sm', rounded: 'full' })}
        >
          <IconPlus size={14} />
          <span>{t('portal.createRequest')}</span>
        </Link>
      </div>
    </div>
  );
}
