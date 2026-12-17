import type { TFunction } from 'i18next';
import { ApiError } from '../services/apiClient';

export type FriendlyErrorContext =
  | 'login'
  | 'request'
  | 'assistant'
  | 'article'
  | 'portal'
  | 'generic';

/**
 * Returns true when an error represents an offline browser state or a browser fetch network failure.
 */
export function isNetworkError(err: unknown): boolean {
  if (err instanceof DOMException && err.name === 'AbortError') {
    return false;
  }
  if (err instanceof ApiError) {
    return false;
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return true;
  }
  return err instanceof TypeError;
}

/**
 * Formats a retry wait duration into plain seconds or minutes without technical units.
 */
export function formatWaitDuration(t: TFunction, retryAfterSec?: number): string | null {
  if (typeof retryAfterSec !== 'number' || !Number.isFinite(retryAfterSec) || retryAfterSec <= 0) {
    return null;
  }
  if (retryAfterSec < 60) {
    return t('portal.errors.waitSeconds', { count: Math.ceil(retryAfterSec) });
  }
  return t('portal.errors.waitMinutes', { count: Math.ceil(retryAfterSec / 60) });
}

function getContextFallback(t: TFunction, context: FriendlyErrorContext): string {
  switch (context) {
    case 'login':
      return t('portal.sendLinkError');
    case 'request':
      return t('portal.errors.requestSubmitFailed');
    case 'article':
      return t('portal.errors.loadArticle');
    case 'portal':
      return t('portal.errors.loadHome');
    default:
      return t('portal.errors.generic');
  }
}

/**
 * Maps API, network, or unexpected errors strictly into localized everyday copy.
 * Never returns raw backend strings, HTTP status codes, machine error codes, or stack details.
 */
export function getFriendlyErrorMessage(
  err: unknown,
  t: TFunction,
  opts?: { context?: FriendlyErrorContext }
): string {
  const context = opts?.context ?? 'generic';

  if (isNetworkError(err)) {
    return t('portal.errors.network');
  }

  if (err instanceof ApiError) {
    const wait = formatWaitDuration(t, err.retryAfterSec);

    switch (err.code) {
      case 'JSM_NOT_CONFIGURED':
        return t('portal.errors.requestServiceNotReady');
      case 'SYSTEM_TOKEN_MISSING':
      case 'SYSTEM_TOKEN_EXPIRED':
      case 'SYSTEM_TOKEN_INVALID':
        return t('portal.errors.requestPortalConnection');
      case 'REQUEST_RATE_LIMITED':
        return wait
          ? t('portal.errors.requestRateLimitedWait', { wait })
          : t('portal.errors.requestRateLimited');
      case 'CONVERSATION_NOT_FOUND':
        return t('portal.errors.conversationMissing');
      case 'INVALID_MAGIC_LINK':
        return t('portal.invalidLinkBody');
      case 'DEMO_UNAVAILABLE':
        return t('portal.demoAccessError');
      case 'ASSISTANT_DISABLED':
        return t('portal.assistant.disabledBody');
      case 'TENANT_DAILY_AI_LIMIT_EXCEEDED':
      case 'GLOBAL_MONTHLY_AI_BUDGET_EXCEEDED':
      case 'USER_HOURLY_AI_LIMIT_EXCEEDED':
        return t('portal.assistant.limitBody');
      case 'VALIDATION_ERROR':
      case 'INVALID_JSON':
        return t('portal.errors.invalidInput');
      case 'RATE_LIMITED':
        return wait
          ? t('portal.errors.rateLimitedWait', { wait })
          : t('portal.errors.rateLimited');
      default:
        break;
    }

    if (err.status === 401) {
      return t('portal.errors.sessionExpired');
    }
    if (err.status === 403) {
      return t('portal.errors.accessDenied');
    }
    if (err.status === 404) {
      return context === 'article' ? t('portal.errors.loadArticle') : t('portal.errors.notFound');
    }
    if (err.status === 409) {
      return context === 'request'
        ? t('portal.errors.requestServiceNotReady')
        : t('portal.errors.generic');
    }
    if (err.status === 429) {
      if (context === 'request') {
        return wait
          ? t('portal.errors.requestRateLimitedWait', { wait })
          : t('portal.errors.requestRateLimited');
      }
      return wait
        ? t('portal.errors.rateLimitedWait', { wait })
        : t('portal.errors.rateLimited');
    }
    if (err.status >= 500) {
      return t('portal.errors.serverUnavailable');
    }
    if (err.status === 400) {
      return t('portal.errors.invalidInput');
    }
  }

  return getContextFallback(t, context);
}
