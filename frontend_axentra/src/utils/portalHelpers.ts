import type { TFunction } from 'i18next';
import type { AudienceTone } from '../components/ui/AudienceBadge';
import type { PortalArticle, PortalRequest } from '../types/portal';

export function getBadgeTone(article: PortalArticle): AudienceTone {
  if (article.audienceBadge === 'public') return 'general';
  if (article.orgCodes.includes('alfa') && !article.orgCodes.includes('beta')) return 'alfa';
  if (article.orgCodes.includes('beta') && !article.orgCodes.includes('alfa')) return 'beta';
  if (article.orgCodes.includes('gamma')) return 'gamma';
  return 'org';
}

export function formatPortalDate(iso: string, language = 'en'): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const locale = language.toLowerCase().startsWith('id') ? 'id-ID' : 'en-US';
  return date.toLocaleDateString(locale, { month: 'short', day: 'numeric' });
}

export function formatPortalTitleFromSlug(slug: string): string {
  const cleaned = slug.trim().toLowerCase();
  if (!cleaned || cleaned === 'nusa') {
    return 'Nusa Support Portal';
  }
  const readable = cleaned
    .split(/[-_]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
  return `${readable} Support Portal`;
}

const TERMINAL_REQUEST_STATUSES = new Set([
  'resolved',
  'closed',
  'done',
  'canceled',
  'cancelled',
  'declined',
  'completed',
  'selesai',
  'ditutup',
]);

const CANCELED_REQUEST_STATUSES = new Set(['canceled', 'cancelled', 'declined']);

export function isRequestOpen(req: PortalRequest): boolean {
  const lower = req.status.trim().toLowerCase();
  return !TERMINAL_REQUEST_STATUSES.has(lower);
}

export function getRequestStatusKey(status: string): string | null {
  const lower = status.trim().toLowerCase();
  if (
    lower === 'open' ||
    lower === 'open (demo)' ||
    lower === 'waiting for support' ||
    lower === 'submitted'
  ) {
    return 'open';
  }
  if (lower === 'in progress' || lower === 'in_progress' || lower === 'work in progress') {
    return 'inProgress';
  }
  if (
    lower === 'waiting for customer' ||
    lower === 'waiting for you' ||
    lower === 'pending customer' ||
    lower === 'pending'
  ) {
    return 'waitingForYou';
  }
  if (CANCELED_REQUEST_STATUSES.has(lower)) return 'canceled';
  if (TERMINAL_REQUEST_STATUSES.has(lower)) return 'resolved';
  return null;
}

export function formatRequestStatus(t: TFunction, status: string): string {
  const key = getRequestStatusKey(status);
  return key ? t(`portal.requests.status.${key}`) : status;
}

export function getRequestStatusBadge(status: string, surface: 'light' | 'dark'): string {
  const lower = status.trim().toLowerCase();
  if (CANCELED_REQUEST_STATUSES.has(lower)) {
    return surface === 'dark'
      ? 'bg-[#334155]/60 text-[#CBD5E1] border border-[#475569]/60'
      : 'bg-[#F1F5F9] text-[#475569] border border-[#CBD5E1]';
  }
  if (TERMINAL_REQUEST_STATUSES.has(lower)) {
    return surface === 'dark'
      ? 'bg-[#0F766E]/35 text-[#99F6E4] border border-[#14B8A6]/40'
      : 'bg-[#CCFBF1] text-[#0F766E] border border-[#99F6E4]';
  }
  if (
    lower.includes('waiting for customer') ||
    lower.includes('waiting for you') ||
    lower === 'pending' ||
    lower === 'pending customer'
  ) {
    return surface === 'dark'
      ? 'bg-[#78350F]/45 text-[#FDE68A] border border-[#F59E0B]/40'
      : 'bg-[#FEF3C7] text-[#92400E] border border-[#FDE68A]';
  }
  return surface === 'dark'
    ? 'bg-[#1E3A8A]/55 text-[#DBEAFE] border border-[#60A5FA]/40'
    : 'bg-[#DCEBFE] text-[#1D4ED8] border border-[#C7DCFE]';
}
