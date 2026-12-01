"use client";

import React from "react";
import {
  Bell,
  Cloud,
  Download,
  FileJson,
  FileSpreadsheet,
  Globe,
  LogOut,
  Moon,
  RefreshCw,
  Sun,
  Trash2,
} from "lucide-react";
import { InstallAppButton } from "@/components/pwa/InstallAppButton";
import { useAppData } from "@/context/AppDataContext";
import { useI18n } from "@/context/I18nContext";
import { useTheme } from "@/context/ThemeContext";
import { downloadCsvExport, downloadJsonBackup } from "@/lib/domain/exportData";
import {
  CURRENCY_META,
  SUPPORTED_CURRENCIES,
  THEME_MODES,
  type CurrencyCode,
} from "@/lib/domain/types";
import { formatTemplate } from "@/lib/i18n";

export default function SettingsPage() {
  const {
    mode,
    user,
    isSupabaseEnabled,
    syncState,
    subscriptions,
    warranties,
    preferences,
    referenceDate,
    updatePreferences,
    openAuthModal,
    signOut,
    retryCloudSync,
    loadSampleData,
    clearLocalData,
  } = useAppData();
  const { locale, t, setLocale } = useI18n();
  const { theme, setTheme } = useTheme();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          {t.settings.title}
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          {t.settings.subtitle}
        </p>
      </div>

      {/* Account & Cloud Sync */}
      <InstallAppButton variant="card" />

      <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
              <Cloud className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                {t.settings.accountSection}
              </h2>
              <p className="mt-0.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                {mode === "cloud"
                  ? t.settings.modeCloud
                  : isSupabaseEnabled
                    ? t.settings.modeGuest
                    : t.settings.modeLocalDev}
              </p>
              {user?.email && (
                <p className="mt-1 text-xs font-medium text-slate-700 dark:text-slate-300">
                  {formatTemplate(t.settings.signedInAs, { email: user.email })}
                </p>
              )}
              <p className="mt-1 max-w-xl text-xs text-slate-500 dark:text-slate-400">
                {mode === "cloud"
                  ? t.settings.modeCloudDesc
                  : isSupabaseEnabled
                    ? t.settings.modeGuestDesc
                    : t.settings.modeLocalDevDesc}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {syncState === "error" && (
              <button
                type="button"
                onClick={() => void retryCloudSync()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-rose-700"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>{t.guestBanner.retrySync}</span>
              </button>
            )}

            {user ? (
              <button
                type="button"
                onClick={() => void signOut()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>{t.settings.signOutBtn}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={openAuthModal}
                className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700"
              >
                {t.settings.signInBtn}
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Preferences */}
      <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">
          {t.settings.preferencesSection}
        </h2>

        <div className="mt-4 grid gap-5 sm:grid-cols-2">
          <div>
            <span className="mb-2 block text-xs font-medium text-slate-700 dark:text-slate-300">
              {t.settings.themeLabel}
            </span>
            <div className="grid grid-cols-3 gap-2">
              {THEME_MODES.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setTheme(item)}
                  className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                    theme === item
                      ? "border-emerald-600 bg-emerald-600 text-white"
                      : "border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  }`}
                >
                  {item === "light" && <Sun className="h-3.5 w-3.5" />}
                  {item === "dark" && <Moon className="h-3.5 w-3.5" />}
                  <span>
                    {item === "light"
                      ? t.common.lightMode
                      : item === "dark"
                        ? t.common.darkMode
                        : t.common.systemMode}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="mb-2 block text-xs font-medium text-slate-700 dark:text-slate-300">
              {t.settings.languageLabel}
            </span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setLocale("en")}
                className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                  locale === "en"
                    ? "border-emerald-600 bg-emerald-600 text-white"
                    : "border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                }`}
              >
                <Globe className="h-3.5 w-3.5" />
                <span>{t.settings.languageEnglishBtn}</span>
              </button>
              <button
                type="button"
                onClick={() => setLocale("ar")}
                className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                  locale === "ar"
                    ? "border-emerald-600 bg-emerald-600 text-white"
                    : "border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                }`}
              >
                <Globe className="h-3.5 w-3.5" />
                <span>{t.settings.languageArabicBtn}</span>
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="settings-currency"
              className="mb-2 block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              {t.settings.defaultCurrencyLabel}
            </label>
            <select
              id="settings-currency"
              value={preferences.defaultCurrency}
              onChange={(e) =>
                void updatePreferences({ defaultCurrency: e.target.value as CurrencyCode })
              }
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              {SUPPORTED_CURRENCIES.map((code) => (
                <option key={code} value={code}>
                  {code} — {locale === "ar" ? CURRENCY_META[code].nameAr : CURRENCY_META[code].nameEn}
                </option>
              ))}
            </select>
          </div>

          <div>
            <span className="mb-2 block text-xs font-medium text-slate-700 dark:text-slate-300">
              {t.settings.emailAlertsLabel}
            </span>
            <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 dark:border-slate-700 dark:bg-slate-800">
              <div className="flex items-start gap-2.5">
                <Bell className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <div>
                  <span className="block text-xs font-semibold text-slate-800 dark:text-slate-100">
                    {t.settings.emailAlertsLabel}
                  </span>
                  <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                    {user ? t.settings.emailAlertsDesc : t.settings.emailAlertsSignInHint}
                  </span>
                </div>
              </div>
              <input
                type="checkbox"
                aria-label={t.settings.emailAlertsLabel}
                checked={preferences.emailRemindersEnabled}
                onChange={(e) =>
                  void updatePreferences({ emailRemindersEnabled: e.target.checked })
                }
                className="h-4 w-4 accent-emerald-600"
              />
            </label>
          </div>
        </div>
      </section>

      {/* One-Click Data Export */}
      <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500/12 text-sky-600 dark:text-sky-400">
              <Download className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                {t.settings.exportSection}
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {t.settings.exportDesc}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() =>
                downloadJsonBackup(
                  subscriptions,
                  warranties,
                  preferences,
                  referenceDate ?? undefined,
                )
              }
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-800 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
            >
              <FileJson className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              <span>{t.settings.exportJsonBtn}</span>
            </button>

            <button
              type="button"
              onClick={() =>
                downloadCsvExport(
                  subscriptions,
                  warranties,
                  referenceDate ?? undefined,
                )
              }
              className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-200"
            >
              <FileSpreadsheet className="h-4 w-4" />
              <span>{t.settings.exportCsvBtn}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Demo & Local Data Utilities */}
      <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              {t.settings.dataUtilitiesSection}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {t.settings.dataUtilitiesDesc}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void loadSampleData()}
              className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300"
            >
              {t.common.loadSampleData}
            </button>
            {mode === "guest" && (
              <button
                type="button"
                onClick={() => void clearLocalData()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 dark:bg-rose-950/30 dark:text-rose-300"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>{t.common.clearAllData}</span>
              </button>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
