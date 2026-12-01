"use client";

import React from "react";
import { Download, Smartphone } from "lucide-react";
import { useI18n } from "@/context/I18nContext";
import { usePwaInstall } from "@/context/PwaInstallContext";

interface InstallAppButtonProps {
  variant?: "header" | "card";
}

export function InstallAppButton({ variant = "header" }: InstallAppButtonProps) {
  const { canInstall, promptInstall } = usePwaInstall();
  const { t } = useI18n();

  if (!canInstall) {
    return null;
  }

  if (variant === "card") {
    return (
      <section className="rounded-2xl border border-emerald-500/25 bg-emerald-50/70 p-5 shadow-xs dark:bg-emerald-950/20">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-xs">
              <Smartphone className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                {t.pwa.installCardTitle}
              </h2>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                {t.pwa.installCardDesc}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void promptInstall()}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-emerald-700"
          >
            <Download className="h-4 w-4" />
            <span>{t.pwa.installButton}</span>
          </button>
        </div>
      </section>
    );
  }

  return (
    <button
      type="button"
      onClick={() => void promptInstall()}
      aria-label={t.pwa.installButton}
      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-emerald-700"
    >
      <Download className="h-3.5 w-3.5 shrink-0" />
      <span className="sm:hidden">{t.pwa.installShort}</span>
      <span className="hidden sm:inline">{t.pwa.installButton}</span>
    </button>
  );
}
