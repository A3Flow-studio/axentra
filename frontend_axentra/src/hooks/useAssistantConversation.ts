import { useCallback, useEffect, useRef, useState } from 'react';
import type { TFunction } from 'i18next';
import {
  askAssistant,
  getConversations,
  searchAssistantFallback,
} from '../api/assistantApi';
import type { AssistantMessage, PortalConversation, PortalUser } from '../types/portal';

interface UseAssistantConversationParams {
  slug: string;
  user: PortalUser;
  enabled: boolean;
  t: TFunction;
  onQuestionAccepted?: () => void;
}

export function useAssistantConversation({
  slug,
  user,
  enabled,
  t,
  onQuestionAccepted,
}: UseAssistantConversationParams) {
  const [messages, setMessages] = useState<AssistantMessage[]>([]);
  const [conversationId, setConversationId] = useState<number | null>(null);
  const [conversations, setConversations] = useState<PortalConversation[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<{
    type: 'quota' | 'network';
    retryAfterSec?: number;
  } | null>(null);
  const [failedQuestion, setFailedQuestion] = useState<string | null>(null);

  const epochRef = useRef(0);
  const submitAbortRef = useRef<AbortController | null>(null);
  const submittingRef = useRef(false);
  const conversationIdRef = useRef<number | null>(null);
  const messagesLenRef = useRef(0);

  conversationIdRef.current = conversationId;
  messagesLenRef.current = messages.length;

  // Reset and abort any in-flight work when tenant slug or signed-in user changes (FE-02 isolation)
  useEffect(() => {
    epochRef.current += 1;
    submitAbortRef.current?.abort();
    submitAbortRef.current = null;
    submittingRef.current = false;
    conversationIdRef.current = null;

    setMessages([]);
    setConversationId(null);
    setConversations([]);
    setSubmitting(false);
    setError(null);
    setFailedQuestion(null);

    return () => {
      submitAbortRef.current?.abort();
    };
  }, [slug, user.id]);

  // Load persisted conversation history from GET /portal/:slug/conversations
  useEffect(() => {
    if (!enabled || !slug || user.id <= 0) return;

    const controller = new AbortController();
    const requestEpoch = epochRef.current;

    void getConversations(slug, { limit: 10, signal: controller.signal })
      .then((list) => {
        if (controller.signal.aborted || epochRef.current !== requestEpoch) return;
        setConversations(list);
        if (
          list.length > 0 &&
          messagesLenRef.current === 0 &&
          conversationIdRef.current === null
        ) {
          const latest = list[0];
          conversationIdRef.current = latest.id;
          setConversationId(latest.id);
          setMessages(latest.messages);
        }
      })
      .catch(() => {
        // Best-effort history hydration; fresh chat remains usable if history fetch fails
      });

    return () => {
      controller.abort();
    };
  }, [slug, user.id, enabled]);

  const startNewConversation = useCallback(() => {
    epochRef.current += 1;
    submitAbortRef.current?.abort();
    submitAbortRef.current = null;
    submittingRef.current = false;
    conversationIdRef.current = null;

    setConversationId(null);
    setMessages([]);
    setSubmitting(false);
    setError(null);
    setFailedQuestion(null);
  }, []);

  const selectConversation = useCallback(
    (targetId: number) => {
      const target = conversations.find((c) => c.id === targetId);
      if (!target) return;

      epochRef.current += 1;
      submitAbortRef.current?.abort();
      submitAbortRef.current = null;
      submittingRef.current = false;
      conversationIdRef.current = target.id;

      setConversationId(target.id);
      setMessages(target.messages);
      setSubmitting(false);
      setError(null);
      setFailedQuestion(null);
    },
    [conversations]
  );

  const submitQuestion = useCallback(
    async (rawText: string, { isRetry = false }: { isRetry?: boolean } = {}) => {
      const trimmed = rawText.trim();
      if (!trimmed || submittingRef.current) return;

      const requestEpoch = epochRef.current;
      submitAbortRef.current?.abort();
      const controller = new AbortController();
      submitAbortRef.current = controller;

      if (!isRetry) {
        const userMsg: AssistantMessage = {
          id: `user-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          role: 'user',
          content: trimmed,
          conversationId: conversationIdRef.current ?? undefined,
          createdAt: new Date().toISOString(),
        };
        setMessages((prev) => [...prev, userMsg]);
        onQuestionAccepted?.();
      }

      submittingRef.current = true;
      setSubmitting(true);
      setError(null);
      setFailedQuestion(null);

      try {
        const result = await askAssistant(slug, trimmed, user, {
          conversationId: conversationIdRef.current,
          signal: controller.signal,
        });

        if (controller.signal.aborted || epochRef.current !== requestEpoch) return;

        if (typeof result.conversationId === 'number' && result.conversationId > 0) {
          conversationIdRef.current = result.conversationId;
          setConversationId(result.conversationId);
        }

        if (result.quotaRetryAfterSec !== undefined) {
          setError({ type: 'quota', retryAfterSec: result.quotaRetryAfterSec });
          setFailedQuestion(trimmed);
          return;
        }

        const resolvedConvId = result.conversationId ?? conversationIdRef.current ?? undefined;
        const assistantMsg: AssistantMessage = {
          id: `assistant-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          role: 'assistant',
          content: result.answer,
          citations: result.citations || [],
          kind: result.fallbackMode === 'search_only' ? 'fallback' : 'answer',
          answered: result.answered,
          conversationId: resolvedConvId,
          createdAt: new Date().toISOString(),
        };
        setMessages((prev) => [...prev, assistantMsg]);
      } catch (err) {
        if (
          controller.signal.aborted ||
          epochRef.current !== requestEpoch ||
          (err instanceof DOMException && err.name === 'AbortError')
        ) {
          return;
        }

        setFailedQuestion(trimmed);
        setError({ type: 'network' });

        try {
          const top = await searchAssistantFallback(slug, trimmed, user, {
            signal: controller.signal,
          });
          if (controller.signal.aborted || epochRef.current !== requestEpoch) return;
          if (top.length > 0) {
            setMessages((prev) => [
              ...prev,
              {
                id: `assistant-fallback-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                role: 'assistant',
                content: t('portal.assistant.fallbackMessage'),
                citations: top,
                kind: 'fallback',
                conversationId: conversationIdRef.current ?? undefined,
                createdAt: new Date().toISOString(),
              },
            ]);
          }
        } catch {
          // Search fallback is best-effort; retry banner remains available.
        }
      } finally {
        if (epochRef.current === requestEpoch) {
          submittingRef.current = false;
          setSubmitting(false);
        }
      }
    },
    [slug, user, t, onQuestionAccepted]
  );

  const buildEscalatePath = useCallback(
    (assistantIndex: number, fallbackQuestion = ''): string => {
      const targetMsg = messages[assistantIndex];
      let precedingQuestion = fallbackQuestion.trim();
      for (let i = assistantIndex - 1; i >= 0; i -= 1) {
        if (messages[i]?.role === 'user') {
          precedingQuestion = messages[i].content;
          break;
        }
      }

      const params = new URLSearchParams();
      params.set('new', '1');
      if (precedingQuestion) {
        params.set('summary', precedingQuestion);
      }
      const detailsSnippet = targetMsg?.content?.trim().slice(0, 500) || '';
      if (detailsSnippet) {
        params.set('details', detailsSnippet);
      }
      const targetConvId = targetMsg?.conversationId ?? conversationId;
      if (targetConvId && targetConvId > 0) {
        params.set('conversationId', String(targetConvId));
      }
      return `/portal/${encodeURIComponent(slug)}/requests?${params.toString()}`;
    },
    [messages, conversationId, slug]
  );

  return {
    messages,
    conversationId,
    conversations,
    submitting,
    error,
    failedQuestion,
    submitQuestion,
    selectConversation,
    startNewConversation,
    buildEscalatePath,
  };
}
