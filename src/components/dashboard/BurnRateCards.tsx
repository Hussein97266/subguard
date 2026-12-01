"use client";

import React, { useMemo } from "react";
import { AlertTriangle, CalendarRange, ShieldCheck, Wallet } from "lucide-react";
import { useAppData } from "@/context/AppDataContext";
import { useI18n } from "@/context/I18nContext";
import { getBurnRateOverview } from "@/lib/domain/burnRate";
import type { CurrencyCode, Subscription, Warranty } from "@/lib/domain/types";
import { evaluateWarrantyCountdown } from "@/lib/domain/warrantyCountdown";
import { formatTemplate } from "@/lib/i18n";

interface BurnRateCardsProps {
  subscriptions: Subscription[];
  warranties: Warranty[];
  preferredCurrency: CurrencyCode;
}

export function BurnRateCards({
  subscriptions,
  warranties,
  preferredCurrency,
}: BurnRateCardsProps) {
  const { referenceDate } = useAppData();
  const { t, formatMoney } = useI18n();

  const overview = useMemo(
    () => getBurnRateOverview(subscriptions, preferredCurrency),
    [subscriptions, preferredCurrency],
  );

  const activeWarrantyCount = useMemo(() => {
    if (!referenceDate) {
      return warranties.length;
    }
    return warranties.filter(
      (w) => evaluateWarrantyCountdown(w, referenceDate).status !== "expired",
    ).length;
  }, [warranties, referenceDate]);

  const secondaryCurrencies = overview.currencies.filter(
    (c) => c.currency !== overview.primary.currency && (c.monthlySpend > 0 || c.annualizedSpend > 0),
  );

  const trialCurrencies = overview.currencies.filter((c) => c.trialMonthlyAtRisk > 0);

  return (
    <section
      aria-label={t.dashboard.summaryAriaLabel}
      className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
    >
      {/* Monthly Spend */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {t.dashboard.monthlySpend}
          </span>
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
            <Wallet className="h-4 w-4" />
          </div>
        </div>
        <p className="mt-3 text-3xl font-bold tracking-tight tabular-nums text-slate-900 dark:text-white">
          {formatMoney(overview.primary.monthlySpend, overview.primary.currency)}
        </p>
        {secondaryCurrencies.length > 0 && (
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {secondaryCurrencies.map((item) => (
              <span
                key={item.currency}
                className="rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-medium tabular-nums text-slate-700 dark:bg-slate-800 dark:text-slate-300"
              >
                {formatMoney(item.monthlySpend, item.currency)}
                {t.common.perMonthShort}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Annualized Spend */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {t.dashboard.annualizedSpend}
          </span>
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-500/12 text-sky-600 dark:text-sky-400">
            <CalendarRange className="h-4 w-4" />
          </div>
        </div>
        <p className="mt-3 text-3xl font-bold tracking-tight tabular-nums text-slate-900 dark:text-white">
          {formatMoney(overview.primary.annualizedSpend, overview.primary.currency)}
        </p>
        {secondaryCurrencies.length > 0 && (
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {secondaryCurrencies.map((item) => (
              <span
                key={item.currency}
                className="rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-medium tabular-nums text-slate-700 dark:bg-slate-800 dark:text-slate-300"
              >
                {formatMoney(item.annualizedSpend, item.currency)}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Free Trials Exposure */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {t.subscriptions.filters.trials}
          </span>
          <div
            className={`flex h-8 w-8 items-center justify-center rounded-xl ${
              overview.totalActiveTrialCount > 0
                ? "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                : "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400"
            }`}
          >
            <AlertTriangle className="h-4 w-4" />
          </div>
        </div>
        <p className="mt-3 text-2xl font-bold tracking-tight tabular-nums text-slate-900 dark:text-white">
          {formatTemplate(t.dashboard.freeTrialsAtRisk, {
            count: overview.totalActiveTrialCount,
          })}
        </p>
        {trialCurrencies.length > 0 ? (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {trialCurrencies.map((item) => (
              <span
                key={item.currency}
                className="rounded-lg bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-amber-800 dark:text-amber-300"
              >
                {formatTemplate(t.dashboard.trialExposureMonthly, {
                  amount: formatMoney(item.trialMonthlyAtRisk, item.currency),
                })}
              </span>
            ))}
          </div>
        ) : (
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            {t.dashboard.noTrialExposure}
          </p>
        )}
      </div>

      {/* Active Counts */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {t.dashboard.activeSubscriptions}
          </span>
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
            <ShieldCheck className="h-4 w-4" />
          </div>
        </div>
        <div className="mt-3 flex items-baseline gap-4">
          <div>
            <p className="text-3xl font-bold tabular-nums text-slate-900 dark:text-white">
              {overview.totalActiveCount}
            </p>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              {t.nav.subscriptions}
            </span>
          </div>
          <div className="h-8 w-px bg-slate-200 dark:bg-slate-800" />
          <div>
            <p className="text-3xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
              {activeWarrantyCount}
            </p>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              {t.dashboard.activeWarranties}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
