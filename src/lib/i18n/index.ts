import { CURRENCY_META, type CurrencyCode, type LocaleCode } from "../domain/types";
import { parseIsoDate } from "../domain/dates";
import { ar } from "./ar";
import { en } from "./en";
import type { TranslationDictionary } from "./types";

export const dictionaries: Record<LocaleCode, TranslationDictionary> = {
  en,
  ar,
};

export function getDictionary(locale: LocaleCode): TranslationDictionary {
  return dictionaries[locale] ?? en;
}

export function formatTemplate(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) =>
    key in vars ? String(vars[key]) : `{${key}}`,
  );
}

export function formatCurrencyAmount(
  amount: number,
  currency: CurrencyCode,
  locale: LocaleCode = "en",
): string {
  const meta = CURRENCY_META[currency];
  const intlLocale = locale === "ar" ? "ar-SA-u-nu-latn" : "en-US";
  try {
    return new Intl.NumberFormat(intlLocale, {
      style: "currency",
      currency,
      minimumFractionDigits: meta.decimals,
      maximumFractionDigits: meta.decimals,
    }).format(amount);
  } catch {
    return `${meta.symbol}${amount.toFixed(meta.decimals)}`;
  }
}

export function formatIsoDateDisplay(isoDate: string, locale: LocaleCode = "en"): string {
  try {
    const { year, month, day } = parseIsoDate(isoDate);
    const utcDate = new Date(Date.UTC(year, month - 1, day));
    const intlLocale = locale === "ar" ? "ar-SA-u-nu-latn" : "en-US";
    return new Intl.DateTimeFormat(intlLocale, {
      year: "numeric",
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    }).format(utcDate);
  } catch {
    return isoDate;
  }
}

export function formatCountdownLabel(
  daysRemaining: number,
  locale: LocaleCode = "en",
): string {
  const dict = getDictionary(locale);
  if (daysRemaining < 0) {
    return formatTemplate(dict.common.expiredAgo, { days: Math.abs(daysRemaining) });
  }
  if (daysRemaining === 0) {
    return dict.common.today;
  }
  if (daysRemaining === 1) {
    return dict.common.tomorrow;
  }
  if (locale === "ar") {
    if (daysRemaining === 2) {
      return "خلال يومين";
    }
    if (daysRemaining >= 3 && daysRemaining <= 10) {
      return `خلال ${daysRemaining} أيام`;
    }
    return `خلال ${daysRemaining} يوماً`;
  }
  return formatTemplate(dict.common.inDays, { days: daysRemaining });
}

export function formatShortDaysLabel(days: number, locale: LocaleCode = "en"): string {
  if (locale === "ar") {
    if (days === 2) return "يومان";
    if (days >= 3 && days <= 10) return `${days} أيام`;
    return `${days} يوماً`;
  }
  return `${days}d`;
}

export function formatDaysLeftLabel(daysRemaining: number, locale: LocaleCode = "en"): string {
  const dict = getDictionary(locale);
  if (daysRemaining < 0) {
    const daysAgo = Math.abs(daysRemaining);
    if (locale === "ar") {
      if (daysAgo === 1) return "منتهي منذ يوم واحد";
      if (daysAgo === 2) return "منتهي منذ يومين";
      if (daysAgo >= 3 && daysAgo <= 10) return `منتهي منذ ${daysAgo} أيام`;
      return `منتهي منذ ${daysAgo} يوماً`;
    }
    return formatTemplate(dict.common.expiredAgo, { days: daysAgo });
  }
  if (daysRemaining === 0) {
    return dict.common.today;
  }
  if (locale === "ar") {
    if (daysRemaining === 1) return "متبقي يوم واحد";
    if (daysRemaining === 2) return "متبقي يومان";
    if (daysRemaining >= 3 && daysRemaining <= 10) return `متبقي ${daysRemaining} أيام`;
    return `متبقي ${daysRemaining} يوماً`;
  }
  return formatTemplate(dict.common.daysLeft, { days: daysRemaining });
}
