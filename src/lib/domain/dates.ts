const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 86_400_000;

export interface ParsedIsoDate {
  year: number;
  month: number; // 1-12
  day: number; // 1-31
}

export function parseIsoDate(isoDate: string): ParsedIsoDate {
  const match = ISO_DATE_RE.exec(isoDate.trim());
  if (!match) {
    throw new Error(`Invalid ISO date format "${isoDate}". Expected YYYY-MM-DD.`);
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  const check = new Date(Date.UTC(year, month - 1, day));
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() + 1 !== month ||
    check.getUTCDate() !== day
  ) {
    throw new Error(`Invalid calendar date "${isoDate}".`);
  }

  return { year, month, day };
}

export function isValidIsoDate(isoDate: string): boolean {
  try {
    parseIsoDate(isoDate);
    return true;
  } catch {
    return false;
  }
}

export function formatIsoDate(year: number, month: number, day: number): string {
  const y = String(year).padStart(4, "0");
  const m = String(month).padStart(2, "0");
  const d = String(day).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function toUtcMidnightMs(isoDate: string): number {
  const { year, month, day } = parseIsoDate(isoDate);
  return Date.UTC(year, month - 1, day);
}

/**
 * Returns today's calendar date as YYYY-MM-DD using local calendar components.
 */
export function getTodayIsoDate(now: Date = new Date()): string {
  return formatIsoDate(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

/**
 * Returns today's calendar date as YYYY-MM-DD in UTC (used by server-side cron).
 */
export function getTodayUtcIsoDate(now: Date = new Date()): string {
  return formatIsoDate(now.getUTCFullYear(), now.getUTCMonth() + 1, now.getUTCDate());
}

/**
 * Computes signed whole calendar days from `fromIso` to `toIso`.
 * Positive when `toIso` is in the future relative to `fromIso`.
 */
export function diffCalendarDays(fromIso: string, toIso: string): number {
  const fromMs = toUtcMidnightMs(fromIso);
  const toMs = toUtcMidnightMs(toIso);
  return Math.round((toMs - fromMs) / MS_PER_DAY);
}

/**
 * Returns the number of days in a 1-indexed calendar month (1 = Jan, 12 = Dec).
 */
export function getDaysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/**
 * Adds whole calendar months while clamping end-of-month dates cleanly
 * (e.g., 2026-01-31 + 1 month -> 2026-02-28).
 */
export function addCalendarMonths(isoDate: string, months: number): string {
  const { year, month, day } = parseIsoDate(isoDate);
  const zeroBasedMonth = month - 1 + months;
  const targetYear = year + Math.floor(zeroBasedMonth / 12);
  const normalizedMonth = ((zeroBasedMonth % 12) + 12) % 12 + 1;
  const maxDay = getDaysInMonth(targetYear, normalizedMonth);
  const clampedDay = Math.min(day, maxDay);
  return formatIsoDate(targetYear, normalizedMonth, clampedDay);
}

export function addCalendarDays(isoDate: string, days: number): string {
  const ms = toUtcMidnightMs(isoDate) + days * MS_PER_DAY;
  const date = new Date(ms);
  return formatIsoDate(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate());
}

export function isValidHttpUrl(url: string | null | undefined): url is string {
  if (!url) {
    return false;
  }
  const trimmed = url.trim();
  if (!trimmed) {
    return false;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}
