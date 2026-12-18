const dateTimeFormatter = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeStyle: 'short',
});

const shortDateTimeFormatter = new Intl.DateTimeFormat(undefined, {
  month: 'short',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

const dateFormatter = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
});

const shortDateUtcFormatter = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});

const weekdayUtcFormatter = new Intl.DateTimeFormat('en-US', {
  weekday: 'short',
  timeZone: 'UTC',
});

const dayMonthUtcFormatter = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});

function parseDate(value: string | null | undefined, utcDayOnly = false): Date | null {
  if (!value) return null;
  const d = new Date(utcDayOnly ? `${value}T00:00:00Z` : value);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function formatDateTime(value: string | null | undefined, fallback = '-'): string {
  const d = parseDate(value);
  return d ? dateTimeFormatter.format(d) : fallback;
}

export function formatShortDateTime(value: string | null | undefined, fallback = '-'): string {
  const d = parseDate(value);
  return d ? shortDateTimeFormatter.format(d) : fallback;
}

export function formatDate(value: string | null | undefined, fallback = '-'): string {
  const d = parseDate(value);
  return d ? dateFormatter.format(d) : fallback;
}

export function formatShortDateUtc(value: string): string {
  const d = parseDate(value, true);
  return d ? shortDateUtcFormatter.format(d) : value;
}

export function formatWeekdayUtc(value: string): string {
  const d = parseDate(value, true);
  return d ? weekdayUtcFormatter.format(d) : '';
}

export function formatDayMonthUtc(value: string): string {
  const d = parseDate(value, true);
  return d ? dayMonthUtcFormatter.format(d) : value;
}

export function formatRelativeTime(value: string | null | undefined, fallback = 'Never'): string {
  const d = parseDate(value);
  if (!d) return fallback;
  const diffMs = Date.now() - d.getTime();
  if (diffMs < 0) return 'Just now';
  const diffMin = Math.floor(diffMs / 60_000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin} min ago`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours} hr ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays} ${diffDays === 1 ? 'day' : 'days'} ago`;
  return shortDateTimeFormatter.format(d);
}

export function formatNextSyncIn(
  lastSyncAt: string | null | undefined,
  intervalMinutes = 60
): string {
  const d = parseDate(lastSyncAt);
  if (!d) return 'After first sync';
  const elapsedMin = Math.max(0, Math.floor((Date.now() - d.getTime()) / 60_000));
  const remaining = intervalMinutes - elapsedMin;
  if (remaining <= 0) return 'Due soon';
  return `in ${remaining} min`;
}
