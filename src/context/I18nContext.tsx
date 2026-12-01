"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useSyncExternalStore } from "react";
import { SUPPORTED_LOCALES, type CurrencyCode, type LocaleCode } from "@/lib/domain/types";
import {
  formatCountdownLabel,
  formatCurrencyAmount,
  formatDaysLeftLabel,
  formatIsoDateDisplay,
  formatShortDaysLabel,
  getDictionary,
} from "@/lib/i18n";
import type { TranslationDictionary } from "@/lib/i18n/types";

export const LOCALE_STORAGE_KEY = "subguard:v1:locale";
export const LOCALE_PENDING_SYNC_KEY = "subguard:v1:locale:pending-sync";

export function normalizeLocale(value: unknown): LocaleCode | null {
  return typeof value === "string" && (SUPPORTED_LOCALES as readonly string[]).includes(value)
    ? (value as LocaleCode)
    : null;
}

export function hasPendingLocaleSync(): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  try {
    return window.localStorage.getItem(LOCALE_PENDING_SYNC_KEY) === "1";
  } catch {
    return false;
  }
}

export function clearPendingLocaleSync(): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.localStorage.removeItem(LOCALE_PENDING_SYNC_KEY);
  } catch {
    // Ignore storage access errors
  }
}

interface I18nContextValue {
  locale: LocaleCode;
  dir: "ltr" | "rtl";
  t: TranslationDictionary;
  setLocale: (next: LocaleCode) => void;
  applyCloudLocale: (next: LocaleCode) => void;
  toggleLocale: () => void;
  formatMoney: (amount: number, currency: CurrencyCode) => string;
  formatDate: (isoDate: string) => string;
  formatCountdown: (daysRemaining: number) => string;
  formatShortDays: (days: number) => string;
  formatDaysLeft: (daysRemaining: number) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

const localeListeners = new Set<() => void>();

function notifyLocaleListeners(): void {
  for (const listener of localeListeners) {
    listener();
  }
}

function syncDocumentLocaleAttributes(next: LocaleCode): void {
  if (typeof document === "undefined") {
    return;
  }
  const dict = getDictionary(next);
  document.documentElement.lang = dict.meta.locale;
  document.documentElement.dir = dict.meta.dir;
  document.title = `${dict.meta.appName} — ${dict.meta.tagline}`;
}

function subscribeLocale(listener: () => void): () => void {
  localeListeners.add(listener);
  if (typeof window === "undefined") {
    return () => localeListeners.delete(listener);
  }
  const onStorage = (event: StorageEvent) => {
    if (event.key === LOCALE_STORAGE_KEY) {
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    localeListeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function readStoredLocale(): LocaleCode {
  if (typeof window === "undefined") {
    return "en";
  }
  try {
    const raw = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    return normalizeLocale(raw) ?? "en";
  } catch {
    return "en";
  }
}

function getServerLocale(): LocaleCode {
  return "en";
}

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const locale = useSyncExternalStore(subscribeLocale, readStoredLocale, getServerLocale);

  useEffect(() => {
    syncDocumentLocaleAttributes(locale);
  }, [locale]);

  const persistLocale = useCallback((next: LocaleCode, markPendingCloudSync: boolean) => {
    try {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, next);
      if (markPendingCloudSync) {
        window.localStorage.setItem(LOCALE_PENDING_SYNC_KEY, "1");
      } else {
        window.localStorage.removeItem(LOCALE_PENDING_SYNC_KEY);
      }
    } catch {
      // Ignore storage access errors
    }
    syncDocumentLocaleAttributes(next);
    notifyLocaleListeners();
  }, []);

  const setLocale = useCallback(
    (next: LocaleCode) => {
      persistLocale(next, true);
    },
    [persistLocale],
  );

  const applyCloudLocale = useCallback(
    (next: LocaleCode) => {
      persistLocale(next, false);
    },
    [persistLocale],
  );

  const toggleLocale = useCallback(() => {
    setLocale(locale === "en" ? "ar" : "en");
  }, [locale, setLocale]);

  const value = useMemo<I18nContextValue>(() => {
    const dict = getDictionary(locale);
    return {
      locale,
      dir: dict.meta.dir,
      t: dict,
      setLocale,
      applyCloudLocale,
      toggleLocale,
      formatMoney: (amount, currency) => formatCurrencyAmount(amount, currency, locale),
      formatDate: (isoDate) => formatIsoDateDisplay(isoDate, locale),
      formatCountdown: (daysRemaining) => formatCountdownLabel(daysRemaining, locale),
      formatShortDays: (days) => formatShortDaysLabel(days, locale),
      formatDaysLeft: (daysRemaining) => formatDaysLeftLabel(daysRemaining, locale),
    };
  }, [locale, setLocale, applyCloudLocale, toggleLocale]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const context = useContext(I18nContext);
  if (!context) {
    throw new Error("useI18n must be used within an I18nProvider");
  }
  return context;
}
