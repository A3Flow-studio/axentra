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
