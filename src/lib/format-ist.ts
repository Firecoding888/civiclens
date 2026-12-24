const IST_DATE_TIME_FORMATTER = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata',
  numberingSystem: 'latn',
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: true,
});

const IST_DATE_FORMATTER = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata',
  numberingSystem: 'latn',
  day: '2-digit',
  month: 'short',
  year: 'numeric',
});

const DEVANAGARI_RE = /[\u0900-\u097F]/;

function parseValidDate(iso: string): Date | null {
  if (!iso || typeof iso !== 'string') {
    return null;
  }
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : date;
}

function normalizeWhitespace(value: string): string {
  return value.replace(/\s+/g, ' ').trim();
}

export function formatIstDateTime(iso: string): string {
  const date = parseValidDate(iso);
  if (!date) {
    return '—';
  }

  const parts = IST_DATE_TIME_FORMATTER.formatToParts(date);
  const partMap = new Map(parts.map((part) => [part.type, part.value]));

  const day = partMap.get('day');
  const month = partMap.get('month');
  const year = partMap.get('year');
  const hour = partMap.get('hour');
  const minute = partMap.get('minute');
  const dayPeriod = partMap.get('dayPeriod')?.toLowerCase();

  if (day && month && year && hour && minute && dayPeriod) {
    return normalizeWhitespace(
      `${day} ${month} ${year}, ${hour}:${minute} ${dayPeriod} IST`,
    );
  }

  const formatted = normalizeWhitespace(
    IST_DATE_TIME_FORMATTER.format(date).replace(/\b(AM|PM)\b/gi, (match) =>
      match.toLowerCase(),
    ),
  );
  return `${formatted} IST`;
}

export function formatIstDate(iso: string): string {
  const date = parseValidDate(iso);
  if (!date) {
    return '—';
  }

  const parts = IST_DATE_FORMATTER.formatToParts(date);
  const partMap = new Map(parts.map((part) => [part.type, part.value]));

  const day = partMap.get('day');
  const month = partMap.get('month');
  const year = partMap.get('year');

  if (day && month && year) {
    return normalizeWhitespace(`${day} ${month} ${year}`);
  }

  return normalizeWhitespace(IST_DATE_FORMATTER.format(date));
}

export function hasDevanagari(text: string): boolean {
  return DEVANAGARI_RE.test(text);
}
