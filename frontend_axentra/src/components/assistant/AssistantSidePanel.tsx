import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { EASE_OUT_EXPO, SPRING_PANEL } from '../../utils/motionPresets';
import { usePortalSession } from '../../context/PortalSessionContext';
import { usePortalUi } from '../../context/PortalUiContext';
import { usePortalSlug } from '../../hooks/usePortalSlug';
import {
  MAX_QUESTION_LENGTH,
  getQuotaAlertCopy,
  getValidationErrorMessage,
  useAssistantConversation,
} from '../../hooks/useAssistantConversation';
import { getBadgeTone } from '../../utils/portalHelpers';
import { AudienceBadge } from '../ui/AudienceBadge';
import {
  IconAlertCircle,
  IconArrowUpRight,
  IconBook,
  IconPlus,
  IconSend,
  IconShield,
  IconSparkles,
  IconX,
} from '../ui/Icons';

function useIsDesktopXl(): boolean {
  const [matches, setMatches] = useState(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(min-width: 1280px)').matches
      : true
  );

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(min-width: 1280px)');
    const onChange = (event: MediaQueryListEvent) => setMatches(event.matches);
    setMatches(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return matches;
}

export function AssistantSidePanel() {
  const { t } = useTranslation();
  const slug = usePortalSlug();
  const { user, assistantEnabled } = usePortalSession();
  const { assistantOpen, pendingPrompt, closeAssistant, consumePendingPrompt } = usePortalUi();
  const isDesktopXl = useIsDesktopXl();

  const [question, setQuestion] = useState('');
  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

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
    enabled: assistantOpen && assistantEnabled,
    t,
    onQuestionAccepted: clearComposer,
  });

  // Scroll to bottom when new messages arrive
  useEffect(() => {
    if (!assistantOpen) return;
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, assistantOpen, submitting]);

  // Escape closes assistant panel
  useEffect(() => {
    if (!assistantOpen) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        closeAssistant();
      }
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [assistantOpen, closeAssistant]);

  // Auto-submit contextual prompt when triggered from another component
  useEffect(() => {
    if (!assistantOpen) return;
    if (pendingPrompt) {
      const nextPrompt = pendingPrompt;
      consumePendingPrompt();
      void submitQuestion(nextPrompt);
    } else {
      window.requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [assistantOpen, pendingPrompt, consumePendingPrompt, submitQuestion]);

  function handleFormSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;
    void submitQuestion(question);
  }

  const starterPrompts = [
    t('portal.assistant.prompts.vpn'),
    t('portal.assistant.prompts.api'),
    t('portal.assistant.prompts.maintenance'),
  ];

  const trimmedLength = question.trim().length;
  const quotaCopy = error?.type === 'quota' ? getQuotaAlertCopy(t, error) : null;

  const orgDisplay = user.orgs.map((o) => o.name).join(' + ') || user.email;

  const panelBody = (
    <div className="flex h-full min-w-[320px] flex-col bg-[#FAFBFE]">
      {/* Panel Header */}
      <div className="flex items-start justify-between gap-3 border-b border-[#E2E8F0] bg-white px-4 py-3.5">
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#315CEB] text-white">
              <IconSparkles size={14} />
            </span>
            <h2 className="text-sm font-semibold text-[#101C36]">{t('portal.assistant.title')}</h2>
          </div>
          <div className="inline-flex max-w-full items-center gap-1 rounded-full bg-[#CCFBF1] px-2.5 py-0.5 text-[11px] font-medium text-[#0F766E]">
            <IconShield size={11} className="shrink-0" />
            <span className="truncate">
              {t('portal.assistant.scopedBadge', { orgs: orgDisplay })}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {messages.length > 0 && (
            <button
              type="button"
              onClick={startNewConversation}
              className="ax-pressable rounded-full px-2.5 py-1 text-[11px] font-medium text-[#5B6784] hover:bg-[#EEF2F7] hover:text-[#101C36] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB]"
            >
              {t('portal.assistant.clearChat')}
            </button>
          )}
          <Link
            to={`/portal/${encodeURIComponent(slug)}/assistant`}
            onClick={closeAssistant}
            aria-label={t('portal.assistant.openFullPage')}
            title={t('portal.assistant.openFullPage')}
            className="ax-pressable flex h-8 w-8 items-center justify-center rounded-full border border-[#E2E8F0] bg-white text-[#5B6784] hover:border-[#8592A6] hover:text-[#101C36] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB]"
          >
            <IconArrowUpRight size={14} />
          </Link>
          <button
            type="button"
            onClick={closeAssistant}
            aria-label={t('portal.assistant.closePanel')}
            title={t('portal.assistant.closePanel')}
            className="ax-pressable flex h-8 w-8 items-center justify-center rounded-full border border-[#E2E8F0] bg-white text-[#5B6784] hover:border-[#8592A6] hover:text-[#101C36] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB]"
          >
            <IconX size={15} />
          </button>
        </div>
      </div>

      {/* Persisted Conversation Selector */}
      {(conversations.length > 1 || (conversations.length === 1 && conversationId === null)) && (
        <div className="flex items-center gap-2 border-b border-[#E2E8F0] bg-white/80 px-4 py-2 text-[11px]">
          <label htmlFor="panel-history-select" className="shrink-0 font-semibold text-[#5B6784]">
            {t('portal.assistant.historyLabel')}:
          </label>
          <select
            id="panel-history-select"
            value={conversationId ?? ''}
            onChange={(e) => {
              const id = Number(e.target.value);
              if (id > 0) selectConversation(id);
            }}
            className="min-w-0 flex-1 rounded-lg border border-[#E2E8F0] bg-white px-2 py-1 text-[11px] text-[#101C36] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB]"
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
        </div>
      )}

      {/* Scrollable Conversation Area */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4" aria-live="polite">
        {messages.length === 0 ? (
          <div className="space-y-4">
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 space-y-1.5">
              <div className="text-sm font-semibold text-[#101C36]">
                {t('portal.assistant.emptyTitle')}
              </div>
              <p className="text-xs leading-relaxed text-[#5B6784]">
                {t('portal.assistant.subtitle')}
              </p>
            </div>

            <div className="space-y-2">
              <div className="text-[11px] font-semibold text-[#5B6784]">
                {t('portal.assistant.emptySubtitle')}
              </div>
              {starterPrompts.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  disabled={submitting}
                  onClick={() => void submitQuestion(prompt)}
                  className="ax-pressable group flex w-full items-center justify-between gap-2 rounded-2xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-left text-xs font-medium text-[#101C36] hover:border-[#315CEB]/60 hover:bg-[#F8FAFC] disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB]"
                >
                  <span>{prompt}</span>
                  <IconArrowUpRight
                    size={14}
                    className="shrink-0 text-[#315CEB] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                  />
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg, idx) =>
            msg.role === 'user' ? (
              <motion.div
                key={msg.id}
                initial={{ opacity: 0, y: 10, scale: 0.985 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
                className="flex justify-end"
              >
                <div className="max-w-[88%] rounded-2xl rounded-br-md bg-[#101C36] px-3.5 py-2.5 text-xs sm:text-sm leading-relaxed text-white">
                  {msg.content}
                </div>
              </motion.div>
            ) : (
              <motion.div
                key={msg.id}
                initial={{ opacity: 0, y: 10, scale: 0.985 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
                className="rounded-2xl rounded-bl-md border border-[#C7DCFE] bg-white p-3.5 space-y-3 text-xs sm:text-sm text-[#101C36] shadow-[0_4px_12px_rgba(16,28,54,0.04)]"
              >
                {msg.kind === 'fallback' && (
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#92400E]">
                    <IconAlertCircle size={13} className="shrink-0" />
                    <span>{t('portal.assistant.fallbackNotice')}</span>
                  </div>
                )}
                <p className="leading-relaxed">{msg.content}</p>

                {msg.citations && msg.citations.length > 0 && (
                  <div className="border-t border-[#E2E8F0] pt-2.5 space-y-1.5">
                    <div className="text-[11px] font-semibold text-[#5B6784]">
                      {t('portal.assistant.sourcesHeading')}
                    </div>
                    {msg.citations.map((cite) => (
                      <Link
                        key={cite.id}
                        to={`/portal/${encodeURIComponent(slug)}/articles/${cite.id}`}
                        className="ax-pressable flex items-center justify-between gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-2 text-xs hover:border-[#315CEB] hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB]"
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
                )}

                <div className="flex justify-end pt-0.5">
                  <Link
                    to={buildEscalatePath(idx, question)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#315CEB] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB] rounded"
                  >
                    <IconPlus size={12} />
                    <span>{t('portal.assistant.escalate')}</span>
                  </Link>
                </div>
              </motion.div>
            )
          )
        )}

        {submitting && (
          <div className="ax-msg-in inline-flex items-center gap-2.5 rounded-2xl rounded-bl-md border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-xs text-[#5B6784]">
            <span className="inline-flex items-center gap-1" aria-hidden="true">
              <span
                className="ax-dot-wave h-1.5 w-1.5 rounded-full bg-[#315CEB]"
                style={{ animationDelay: '0ms' }}
              />
              <span
                className="ax-dot-wave h-1.5 w-1.5 rounded-full bg-[#315CEB]"
                style={{ animationDelay: '140ms' }}
              />
              <span
                className="ax-dot-wave h-1.5 w-1.5 rounded-full bg-[#315CEB]"
                style={{ animationDelay: '280ms' }}
              />
            </span>
            <span>{t('portal.assistant.thinking')}</span>
          </div>
        )}

        {error?.type === 'disabled' && (
          <div
            role="alert"
            className="ax-msg-in space-y-2 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2.5 text-xs text-[#334155]"
          >
            <div className="flex items-start gap-2">
              <IconShield size={15} className="mt-0.5 shrink-0 text-[#475569]" />
              <div className="space-y-0.5">
                <div className="font-semibold text-[#101C36]">
                  {t('portal.assistant.disabledTitle')}
                </div>
                <p>{t('portal.assistant.disabledBody')}</p>
              </div>
            </div>
            <Link
              to={`/portal/${encodeURIComponent(slug)}/requests?new=1`}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#315CEB] hover:underline"
            >
              <IconPlus size={12} />
              <span>{t('portal.createRequest')}</span>
            </Link>
          </div>
        )}

        {error?.type === 'validation' && (
          <div
            role="alert"
            className="ax-msg-in flex items-center gap-2 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3 py-2.5 text-xs text-[#991B1B]"
          >
            <IconAlertCircle size={15} className="shrink-0" />
            <span>{getValidationErrorMessage(t, error)}</span>
          </div>
        )}

        {error?.type === 'network' && (
          <div
            role="alert"
            className="ax-msg-in flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3 py-2.5 text-xs text-[#991B1B]"
          >
            <div className="flex items-center gap-2">
              <IconAlertCircle size={15} className="shrink-0" />
              <span>{t('portal.assistant.errorMessage')}</span>
            </div>
            <button
              type="button"
              disabled={submitting || !failedQuestion}
              onClick={() => failedQuestion && void submitQuestion(failedQuestion, { isRetry: true })}
              className="rounded-full px-2.5 py-1 text-[11px] font-semibold text-[#991B1B] underline disabled:no-underline disabled:opacity-50"
            >
              {t('portal.requests.retry')}
            </button>
          </div>
        )}

        {error?.type === 'quota' && quotaCopy && (
          <div
            role="alert"
            className="ax-msg-in space-y-2 rounded-xl border border-[#FDE68A] bg-[#FEF3C7] px-3 py-2.5 text-xs text-[#92400E]"
          >
            <div className="flex items-start gap-2">
              <IconAlertCircle size={15} className="mt-0.5 shrink-0" />
              <div className="space-y-0.5">
                <div className="font-semibold">{quotaCopy.title}</div>
                <p>{quotaCopy.body}</p>
                {quotaCopy.retryHint ? <p>{quotaCopy.retryHint}</p> : null}
              </div>
            </div>
            <button
              type="button"
              disabled={submitting || !failedQuestion}
              onClick={() => failedQuestion && void submitQuestion(failedQuestion, { isRetry: true })}
              className="rounded-full px-2.5 py-1 text-[11px] font-semibold text-[#92400E] underline disabled:no-underline disabled:opacity-50"
            >
              {t('portal.requests.retry')}
            </button>
          </div>
        )}

        <div ref={scrollEndRef} />
      </div>

      {/* Composer Footer */}
      <form
        onSubmit={handleFormSubmit}
        className="border-t border-[#E2E8F0] bg-white p-3.5 space-y-1.5"
      >
        <div className="flex items-center gap-2">
          <input
            ref={inputRef}
            type="text"
            value={question}
            onChange={(e) => {
              setQuestion(e.target.value);
              if (error?.type === 'validation') clearError();
            }}
            placeholder={t('portal.assistant.placeholder')}
            aria-label={t('portal.assistant.placeholder')}
            disabled={submitting}
            className="min-h-10 flex-1 rounded-full border border-[#8592A6] bg-[#F8FAFC] px-4 text-base sm:text-xs text-[#101C36] placeholder:text-[#5B6784] focus:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB]"
          />
          <button
            type="submit"
            disabled={submitting || !question.trim()}
            aria-label={t('portal.assistant.ask')}
            className="ax-pressable flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#315CEB] text-white hover:bg-[#244BD1] disabled:cursor-not-allowed disabled:bg-[#E2E8F0] disabled:text-[#5B6784] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB]"
          >
            <IconSend size={15} />
          </button>
        </div>
        {trimmedLength > 850 && (
          <div
            className={`px-2 text-right text-[11px] tabular-nums ${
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
    </div>
  );

  // Single-mount either desktop aside or mobile drawer so refs, focus, and ARIA live regions are unique
  if (isDesktopXl) {
    return (
      <AnimatePresence initial={false}>
        {assistantOpen && (
          <motion.aside
            key="desktop-ai-panel"
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: 400, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            transition={SPRING_PANEL}
            aria-label={t('portal.assistant.title')}
            className="hidden xl:flex shrink-0 flex-col bg-[#FAFBFE] border-l border-[#E2E8F0] xl:sticky xl:top-[69px] xl:h-[calc(100vh-8rem)] rounded-br-[28px] overflow-hidden"
          >
            <div className="flex h-full w-[400px] flex-col">{panelBody}</div>
          </motion.aside>
        )}
      </AnimatePresence>
    );
  }

  return (
    <AnimatePresence>
      {assistantOpen && (
        <motion.div
          key="mobile-ai-drawer"
          className="xl:hidden fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label={t('portal.assistant.title')}
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            aria-hidden="true"
            onClick={closeAssistant}
            className="fixed inset-0 bg-[#101C36]/35 backdrop-blur-[2px]"
          />
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={SPRING_PANEL}
            className="relative z-10 flex h-full w-full max-w-[420px] flex-col bg-white shadow-2xl"
          >
            {panelBody}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
