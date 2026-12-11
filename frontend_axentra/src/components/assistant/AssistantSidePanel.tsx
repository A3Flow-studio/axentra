import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { EASE_OUT_EXPO, SPRING_PANEL } from '../../utils/motionPresets';
import { usePortalSession } from '../../context/PortalSessionContext';
import { usePortalUi } from '../../context/PortalUiContext';
import { usePortalSlug } from '../../hooks/usePortalSlug';
import { askAssistant, searchAssistantFallback } from '../../api/assistantApi';
import type { AssistantMessage } from '../../types/portal';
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

export function AssistantSidePanel() {
  const { t } = useTranslation();
  const slug = usePortalSlug();
  const { user } = usePortalSession();
  const { assistantOpen, pendingPrompt, closeAssistant, consumePendingPrompt } = usePortalUi();

  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState<AssistantMessage[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<{
    type: 'quota' | 'network';
    retryAfterSec?: number;
  } | null>(null);
  const [failedQuestion, setFailedQuestion] = useState<string | null>(null);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  // Prevent cross-organization leakage when persona/user changes
  useEffect(() => {
    setMessages([]);
    setError(null);
    setFailedQuestion(null);
  }, [user.id]);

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

  const submitQuestion = useCallback(
    async (rawText: string) => {
      const trimmed = rawText.trim();
      if (!trimmed) return;

      const userMsg: AssistantMessage = {
        id: `panel-user-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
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
          id: `panel-assistant-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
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
                id: `panel-assistant-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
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
    },
    [slug, user]
  );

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

  const orgDisplay = user.orgs.map((o) => o.name).join(' + ') || user.email;
  const lastUserQuestion =
    [...messages].reverse().find((m) => m.role === 'user')?.content || question;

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
              onClick={() => {
                setMessages([]);
                setError(null);
                setFailedQuestion(null);
              }}
              className="ax-pressable rounded-full px-2.5 py-1 text-[11px] font-medium text-[#5B6784] hover:bg-[#EEF2F7] hover:text-[#101C36] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB]"
            >
              {t('portal.assistant.clearChat')}
            </button>
          )}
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
                  onClick={() => void submitQuestion(prompt)}
                  className="ax-pressable group flex w-full items-center justify-between gap-2 rounded-2xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-left text-xs font-medium text-[#101C36] hover:border-[#315CEB]/60 hover:bg-[#F8FAFC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#315CEB]"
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
          messages.map((msg) =>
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
                        to={`/portal/${slug}/articles/${cite.id}`}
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
                    to={`/portal/${slug}/requests?new=1&summary=${encodeURIComponent(
                      lastUserQuestion
                    )}`}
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
              onClick={() => failedQuestion && void submitQuestion(failedQuestion)}
              className="rounded-full px-2.5 py-1 text-[11px] font-semibold text-[#991B1B] underline disabled:no-underline disabled:opacity-50"
            >
              {t('portal.requests.retry')}
            </button>
          </div>
        )}

        {error?.type === 'quota' && (
          <div
            role="alert"
            className="ax-msg-in space-y-2 rounded-xl border border-[#FDE68A] bg-[#FEF3C7] px-3 py-2.5 text-xs text-[#92400E]"
          >
            <div className="flex items-start gap-2">
              <IconAlertCircle size={15} className="mt-0.5 shrink-0" />
              <div className="space-y-0.5">
                <div className="font-semibold">{t('portal.assistant.limitTitle')}</div>
                <p>{t('portal.assistant.limitBody')}</p>
                {error.retryAfterSec ? (
                  <p>{t('portal.assistant.limitRetryIn', { seconds: error.retryAfterSec })}</p>
                ) : null}
              </div>
            </div>
            <button
              type="button"
              disabled={submitting || !failedQuestion}
              onClick={() => failedQuestion && void submitQuestion(failedQuestion)}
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
        className="border-t border-[#E2E8F0] bg-white p-3.5 flex items-center gap-2"
      >
        <input
          ref={inputRef}
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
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
      </form>
    </div>
  );

  return (
    <>
      {/* Desktop Smooth Docked Split-View Side Panel (xl+) */}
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

      {/* Tablet / Mobile Slide-Over Drawer (< xl) */}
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
    </>
  );
}
