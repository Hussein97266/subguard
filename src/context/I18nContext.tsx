"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useSyncExternalStore } from "react";
import { SUPPORTED_LOCALES, type CurrencyCode, type LocaleCode } from "@/lib/domain/types";
import {
  formatCountdownLabel,
  formatCurrencyAmount,
  formatIsoDateDisplay,
  getDictionary,
} from "@/lib/i18n";
import type { TranslationDictionary } from "@/lib/i18n/types";

const LOCALE_STORAGE_KEY = "subguard:v1:locale";

interface I18nContextValue {
  locale: LocaleCode;
  dir: "ltr" | "rtl";
  t: TranslationDictionary;
  setLocale: (next: LocaleCode) => void;
  toggleLocale: () => void;
  formatMoney: (amount: number, currency: CurrencyCode) => string;
  formatDate: (isoDate: string) => string;
  formatCountdown: (daysRemaining: number) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

const localeListeners = new Set<() => void>();

function notifyLocaleListeners(): void {
  for (const listener of localeListeners) {
    listener();
  }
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
    if (raw && (SUPPORTED_LOCALES as readonly string[]).includes(raw)) {
      return raw as LocaleCode;
    }
  } catch {
    // Ignore storage access errors
  }
  return "en";
}

function getServerLocale(): LocaleCode {
  return "en";
}

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const locale = useSyncExternalStore(subscribeLocale, readStoredLocale, getServerLocale);

  useEffect(() => {
    const dict = getDictionary(locale);
    if (typeof document !== "undefined") {
      document.documentElement.lang = dict.meta.locale;
      document.documentElement.dir = dict.meta.dir;
    }
  }, [locale]);

  const setLocale = useCallback((next: LocaleCode) => {
    try {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, next);
    } catch {
      // Ignore storage access errors
    }
    notifyLocaleListeners();
  }, []);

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
      toggleLocale,
      formatMoney: (amount, currency) => formatCurrencyAmount(amount, currency, locale),
      formatDate: (isoDate) => formatIsoDateDisplay(isoDate, locale),
      formatCountdown: (daysRemaining) => formatCountdownLabel(daysRemaining, locale),
    };
  }, [locale, setLocale, toggleLocale]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const context = useContext(I18nContext);
  if (!context) {
    throw new Error("useI18n must be used within an I18nProvider");
  }
  return context;
}
