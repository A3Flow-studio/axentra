import { ForgeRemoteError } from '../services/forgeRemote';

export type AdminErrorContext =
  | 'overview'
  | 'dashboard'
  | 'kb'
  | 'audience'
  | 'questions'
  | 'preview'
  | 'settings'
  | 'wizard'
  | 'sync'
  | 'demo'
  | 'orgCode'
  | 'members'
  | 'generic';

const CONTEXT_FALLBACKS: Record<AdminErrorContext, string> = {
  overview: 'Unable to load your workspace right now. Please try again in a moment.',
  dashboard: 'Unable to load overview statistics right now. Please try again.',
  kb: 'Unable to load knowledge base pages right now. Please try again.',
  audience: 'Unable to load organizations and access rules right now. Please try again.',
  questions: 'Unable to load unanswered client questions right now. Please try again.',
  preview: 'Unable to run the preview search right now. Please try again.',
  settings: 'Unable to load or save settings right now. Please try again.',
  wizard: 'Unable to save your setup configuration right now. Please try again.',
  sync: 'Synchronization could not be completed right now. Please try again in a moment.',
  demo: 'Unable to update sample data right now. Please try again.',
  orgCode: 'Unable to save the organization code right now. Please try again.',
  members: 'Unable to load or update members right now. Please try again.',
  generic: 'Something went wrong. Please try again in a moment.',
};

/**
 * Maps remote, network, or unexpected errors strictly into plain everyday English copy.
 * Never returns raw backend errors, HTTP status codes, machine error codes, or infra details.
 */
export function getFriendlyErrorMessage(
  err: unknown,
  context: AdminErrorContext = 'generic'
): string {
  if (
    (typeof navigator !== 'undefined' && navigator.onLine === false) ||
    (err instanceof TypeError && /fetch|network|load failed/i.test(err.message))
  ) {
    return 'Unable to connect right now. Check your internet connection and try again.';
  }

  if (err instanceof ForgeRemoteError) {
    switch (err.code) {
      case 'SLUG_CONFLICT':
        return 'That portal URL slug is already in use by another workspace. Choose a different one.';
      case 'INVALID_SLUG':
        return 'Use lowercase letters, numbers, and hyphens only for the portal URL slug.';
      case 'ORG_CODE_CONFLICT':
        return 'That organization code is already used by another organization.';
      case 'INVALID_ORG_CODE':
        return 'Use lowercase letters, numbers, and hyphens only for the organization code.';
      case 'INVALID_EMAIL_ADDRESS':
        return 'Please enter a valid email address.';
      case 'DEMO_USER_CONFLICT':
        return 'That email belongs to a sample demo person and cannot be added.';
      case 'MEMBER_FROM_JSM':
        return 'This member is synced from Jira Service Management. Remove them there instead.';
      case 'MEMBER_NOT_FOUND':
        return 'This member is no longer in the organization. Refresh and try again.';
      case 'ORG_NOT_FOUND':
        return 'This organization could not be found. Refresh the page and try again.';
      case 'TENANT_NOT_FOUND':
        return 'Your workspace could not be found. Reload the page and try again.';
      case 'SYNC_IN_PROGRESS':
        return 'A synchronization is already running. Please wait a moment for it to finish.';
      case 'SYSTEM_TOKEN_MISSING':
      case 'SYSTEM_TOKEN_EXPIRED':
      case 'SYSTEM_TOKEN_INVALID':
        return 'Your workspace connection needs to be refreshed. Click Sync now to reconnect.';
      case 'VALIDATION_ERROR':
      case 'INVALID_JSON':
        return 'Please check the information you entered and try again.';
      default:
        break;
    }

    if (err.status === 401) {
      return 'Your session could not be verified. Refresh this Confluence page and try again.';
    }
    if (err.status === 403) {
      return 'You do not have permission to perform this action.';
    }
    if (err.status === 404) {
      return 'The requested item could not be found. Refresh and try again.';
    }
    if (err.status === 409) {
      return context === 'sync'
        ? 'A synchronization is already running. Please wait a moment.'
        : 'This change conflicts with existing data. Refresh and try again.';
    }
    if (err.status === 429) {
      return 'Too many requests right now. Please wait a moment and try again.';
    }
    if (err.status !== undefined && err.status >= 500) {
      return 'The service is temporarily unavailable. Please wait a moment and try again.';
    }
    if (err.status === 400) {
      return 'Please check the information you entered and try again.';
    }
  }

  return CONTEXT_FALLBACKS[context] ?? CONTEXT_FALLBACKS.generic;
}

/**
 * Converts a stored sync-run failure message into a calm, non-technical hint for admins.
 */
export function getFriendlySyncRunNote(
  rawErrorMessage: string | null | undefined
): string | null {
  if (!rawErrorMessage || !rawErrorMessage.trim()) {
    return null;
  }
  const lower = rawErrorMessage.toLowerCase();
  if (
    lower.includes('token') ||
    lower.includes('unauthorized') ||
    lower.includes('expired') ||
    lower.includes('auth')
  ) {
    return 'Connection needs to be refreshed. Run Sync now to reconnect.';
  }
  if (lower.includes('space') || lower.includes('not found')) {
    return 'Check that the selected Confluence space is still accessible.';
  }
  if (lower.includes('rate limit') || lower.includes('too many')) {
    return 'Paused briefly due to service limits. Try again in a few minutes.';
  }
  if (
    lower.includes('timeout') ||
    lower.includes('timed out') ||
    lower.includes('network') ||
    lower.includes('fetch')
  ) {
    return 'The connection timed out while syncing. Please try again.';
  }
  if (lower.includes('already running') || lower.includes('in progress')) {
    return 'Skipped because another sync was already running.';
  }
  return 'Synchronization did not finish cleanly. Try running Sync now again.';
}
