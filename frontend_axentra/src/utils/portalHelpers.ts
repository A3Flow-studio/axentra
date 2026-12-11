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

export function isRequestOpen(req: PortalRequest): boolean {
  const lower = req.status.trim().toLowerCase();
  return lower !== 'resolved' && lower !== 'closed';
}

export function getRequestStatusKey(status: string): string | null {
  const lower = status.trim().toLowerCase();
  if (lower === 'open') return 'open';
  if (lower === 'in progress' || lower === 'in_progress') return 'inProgress';
  if (
    lower === 'waiting for customer' ||
    lower === 'waiting for you' ||
    lower === 'pending customer' ||
    lower === 'pending'
  ) {
    return 'waitingForYou';
  }
  if (lower === 'resolved' || lower === 'closed') return 'resolved';
  return null;
}

export function formatRequestStatus(t: TFunction, status: string): string {
  const key = getRequestStatusKey(status);
  return key ? t(`portal.requests.status.${key}`) : status;
}

export function getRequestStatusBadge(status: string, surface: 'light' | 'dark'): string {
  const lower = status.toLowerCase();
  if (lower === 'resolved') {
    return surface === 'dark'
      ? 'bg-[#0F766E]/35 text-[#99F6E4] border border-[#14B8A6]/40'
      : 'bg-[#CCFBF1] text-[#0F766E] border border-[#99F6E4]';
  }
  if (lower.includes('waiting')) {
    return surface === 'dark'
      ? 'bg-[#78350F]/45 text-[#FDE68A] border border-[#F59E0B]/40'
      : 'bg-[#FEF3C7] text-[#92400E] border border-[#FDE68A]';
  }
  return surface === 'dark'
    ? 'bg-[#1E3A8A]/55 text-[#DBEAFE] border border-[#60A5FA]/40'
    : 'bg-[#DCEBFE] text-[#1D4ED8] border border-[#C7DCFE]';
}
