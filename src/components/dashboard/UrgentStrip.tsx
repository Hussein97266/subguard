"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  CalendarPlus,
  CheckCircle2,
  Clock,
  ExternalLink,
  ShieldAlert,
} from "lucide-react";
import { useAppData } from "@/context/AppDataContext";
import { useI18n } from "@/context/I18nContext";
import { getUpcomingSubscriptions } from "@/lib/domain/burnRate";
import { isValidHttpUrl } from "@/lib/domain/dates";
import { downloadSubscriptionIcs } from "@/lib/domain/icsGenerator";
import type { Subscription, Warranty } from "@/lib/domain/types";
import { evaluateWarrantyCountdown } from "@/lib/domain/warrantyCountdown";

interface UrgentStripProps {
  subscriptions: Subscription[];
  warranties: Warranty[];
  onRequestCancel: (subscription: Subscription) => void;
}

export function UrgentStrip({
  subscriptions,
  warranties,
  onRequestCancel,
}: UrgentStripProps) {
  const { referenceDate } = useAppData();
  const { t, formatMoney, formatDate, formatCountdown } = useI18n();

  const upcoming = useMemo(
    () => (referenceDate ? getUpcomingSubscriptions(subscriptions, 7, referenceDate) : []),
    [subscriptions, referenceDate],
  );

  const expiringWarranties = useMemo(() => {
    if (!referenceDate) return [];
    return warranties
      .map((warranty) => ({
        warranty,
        countdown: evaluateWarrantyCountdown(warranty, referenceDate),
      }))
      .filter((entry) => entry.countdown.isWithinAlertWindow)
      .sort((a, b) => a.countdown.daysRemaining - b.countdown.daysRemaining);
  }, [warranties, referenceDate]);

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-rose-500/12 text-rose-600 dark:text-rose-400">
              <Clock className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                {t.dashboard.urgentTitle}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {t.dashboard.urgentSubtitle}
              </p>
            </div>
          </div>
        </div>

        {upcoming.length === 0 ? (
          <p className="mt-4 rounded-xl bg-slate-50 px-4 py-4 text-sm text-slate-500 dark:bg-slate-800/50 dark:text-slate-400">
            {t.dashboard.urgentEmpty}
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
            {upcoming.map(({ subscription, daysRemaining }) => {
              const hasUrl = isValidHttpUrl(subscription.cancelUrl);
              const badgeClass =
                daysRemaining === 0
                  ? "bg-rose-600 text-white"
                  : daysRemaining === 1
                    ? "bg-rose-500/15 text-rose-700 dark:text-rose-300"
                    : "bg-amber-500/15 text-amber-800 dark:text-amber-300";

              return (
                <li
                  key={subscription.id}
                  className="flex flex-col gap-3 py-3.5 first:pt-1 last:pb-1 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${badgeClass}`}>
                        {formatCountdown(daysRemaining)}
                      </span>
                      <span className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                        {subscription.name}
                      </span>
                      {subscription.isFreeTrial && (
                        <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-800 dark:text-amber-300">
                          {t.subscriptions.freeTrialBadge}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs tabular-nums text-slate-500 dark:text-slate-400">
                      {formatMoney(subscription.amount, subscription.currency)} ·{" "}
                      {t.subscriptions.cycles[subscription.billingCycle]} ·{" "}
                      {formatDate(subscription.nextRenewalDate)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => downloadSubscriptionIcs(subscription)}
                      aria-label={`${t.subscriptions.addToCalendar} ${subscription.name}`}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                    >
                      <CalendarPlus className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                      <span>.ics</span>
                    </button>

                    {hasUrl && subscription.cancelUrl ? (
                      <>
                        <a
                          href={subscription.cancelUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-rose-700"
                        >
                          <span>{t.dashboard.cancelNow}</span>
                          <ExternalLink className="h-3.5 w-3.5 rtl:-scale-x-100" />
                        </a>
                        <button
                          type="button"
                          onClick={() => onRequestCancel(subscription)}
                          title={t.subscriptions.markCanceled}
                          aria-label={`${t.subscriptions.markCanceled} ${subscription.name}`}
                          className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onRequestCancel(subscription)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-rose-700"
                      >
                        <span>{t.dashboard.cancelNow}</span>
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {expiringWarranties.length > 0 && (
        <section className="rounded-2xl border border-amber-500/30 bg-amber-50/70 p-4 dark:bg-amber-950/20">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-amber-900 dark:text-amber-200">
              <ShieldAlert className="h-4 w-4 text-amber-600 dark:text-amber-400" />
              <h3 className="text-sm font-semibold">{t.dashboard.expiringWarrantiesTitle}</h3>
            </div>
            <Link
              href="/warranties"
              className="inline-flex items-center gap-1 text-xs font-semibold text-amber-800 hover:underline dark:text-amber-300"
            >
              <span>{t.dashboard.viewAllWarranties}</span>
              <ArrowUpRight className="h-3.5 w-3.5 rtl:-scale-x-100" />
            </Link>
          </div>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {expiringWarranties.map(({ warranty, countdown }) => (
              <Link
                key={warranty.id}
                href="/warranties"
                className="inline-flex items-center gap-2 rounded-xl border border-amber-500/25 bg-white/90 px-3 py-1.5 text-xs font-medium text-slate-800 dark:bg-slate-900/90 dark:text-slate-200"
              >
                <span className="font-semibold">{warranty.productName}</span>
                <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-800 dark:text-amber-300">
                  {formatCountdown(countdown.daysRemaining)}
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
