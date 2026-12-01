"use client";

import React from "react";
import { CheckCircle2, Cloud, RefreshCw, ShieldAlert, X } from "lucide-react";
import { useAppData } from "@/context/AppDataContext";
import { useI18n } from "@/context/I18nContext";
import { formatTemplate } from "@/lib/i18n";

export function GuestSyncBanner() {
  const {
    mode,
    user,
    isSupabaseEnabled,
    syncState,
    syncError,
    migrationSuccess,
    preferences,
    dismissGuestBanner,
    dismissMigrationBanner,
    retryCloudSync,
    openAuthModal,
  } = useAppData();
  const { t } = useI18n();

  if (syncState === "migrating") {
    return (
      <div
        role="status"
        className="border-b border-emerald-500/20 bg-emerald-50/90 px-4 py-2.5 text-xs text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200"
      >
        <div className="mx-auto flex max-w-6xl items-center gap-2.5">
          <RefreshCw className="h-4 w-4 shrink-0 animate-spin text-emerald-600 dark:text-emerald-400" />
          <span className="font-medium">{t.guestBanner.migrating}</span>
        </div>
      </div>
    );
  }

  if (syncState === "error") {
    return (
      <div
        role="alert"
        className="border-b border-rose-500/25 bg-rose-50 px-4 py-2.5 text-xs text-rose-900 dark:bg-rose-950/40 dark:text-rose-200"
      >
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
            <span>
              {t.guestBanner.syncFailed}
              {syncError ? ` (${syncError})` : ""}
            </span>
          </div>
          <button
            type="button"
            onClick={() => void retryCloudSync()}
            className="rounded-lg bg-rose-600 px-3 py-1 font-medium text-white transition hover:bg-rose-700"
          >
            {t.guestBanner.retrySync}
          </button>
        </div>
      </div>
    );
  }

  if (migrationSuccess) {
    return (
      <div
        role="status"
        className="border-b border-emerald-500/25 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200"
      >
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
          <div className="flex items-center gap-2 font-medium">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <span>
              {formatTemplate(t.guestBanner.migratedSuccess, {
                subs: migrationSuccess.subscriptions,
                warranties: migrationSuccess.warranties,
              })}
            </span>
          </div>
          <button
            type="button"
            onClick={dismissMigrationBanner}
            aria-label={t.guestBanner.dismiss}
            className="rounded-lg p-1 text-emerald-700 hover:bg-emerald-100 dark:text-emerald-300 dark:hover:bg-emerald-900/40"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    );
  }

  if (mode === "cloud" || user || preferences.guestBannerDismissed) {
    return null;
  }

  return (
    <div
      role="region"
      aria-label={t.guestBanner.ariaLabel}
      className="border-b border-emerald-500/20 bg-emerald-50/80 px-4 py-2.5 text-xs text-slate-800 backdrop-blur dark:border-emerald-500/15 dark:bg-emerald-950/30 dark:text-slate-200"
    >
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2.5 gap-y-1">
          <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-800 dark:text-emerald-300">
            <Cloud className="h-3.5 w-3.5 shrink-0" />
            <span>{t.guestBanner.title}</span>
          </span>
          <button
            type="button"
            onClick={openAuthModal}
            className="font-medium text-emerald-700 underline decoration-emerald-500/50 underline-offset-2 transition hover:text-emerald-900 dark:text-emerald-300 dark:hover:text-emerald-200 text-start"
          >
            {t.guestBanner.cta}
          </button>
          {!isSupabaseEnabled && (
            <span className="rounded-full bg-slate-200/80 px-2 py-0.5 text-[11px] font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
              {t.guestBanner.localDevHint}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => void dismissGuestBanner()}
          aria-label={t.guestBanner.dismiss}
          title={t.guestBanner.dismiss}
          className="rounded-lg p-1 text-slate-500 transition hover:bg-emerald-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-emerald-900/40 dark:hover:text-slate-100"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
