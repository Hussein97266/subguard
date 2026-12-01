"use client";

import React from "react";
import {
  CalendarPlus,
  CheckCircle2,
  ExternalLink,
  PauseCircle,
  Pencil,
  PlayCircle,
  Trash2,
} from "lucide-react";
import { useAppData } from "@/context/AppDataContext";
import { useI18n } from "@/context/I18nContext";
import { normalizeToMonthly, roundCurrencyAmount } from "@/lib/domain/burnRate";
import { diffCalendarDays, isValidHttpUrl } from "@/lib/domain/dates";
import { downloadSubscriptionIcs } from "@/lib/domain/icsGenerator";
import { SERVICE_TEMPLATES } from "@/lib/domain/serviceTemplates";
import type { Subscription } from "@/lib/domain/types";
import { formatTemplate } from "@/lib/i18n";

interface SubscriptionCardProps {
  subscription: Subscription;
  onEdit: (subscription: Subscription) => void;
  onDelete: (id: string) => void;
  onTogglePause: (subscription: Subscription) => void;
  onRequestCancel: (subscription: Subscription) => void;
}

export function SubscriptionCard({
  subscription,
  onEdit,
  onDelete,
  onTogglePause,
  onRequestCancel,
}: SubscriptionCardProps) {
  const { referenceDate } = useAppData();
  const { t, formatMoney, formatDate, formatCountdown } = useI18n();
  const daysRemaining = referenceDate
    ? diffCalendarDays(referenceDate, subscription.nextRenewalDate)
    : null;
  const hasCancelUrl = isValidHttpUrl(subscription.cancelUrl);

  const matchedTemplate = SERVICE_TEMPLATES.find(
    (tpl) => tpl.name.toLowerCase() === subscription.name.toLowerCase(),
  );
  const monogram =
    matchedTemplate?.monogram ??
    subscription.name.trim().slice(0, 2).toUpperCase();
  const brandColor = matchedTemplate?.brandColor ?? "#059669";

  const monthlyEquiv = roundCurrencyAmount(
    normalizeToMonthly(subscription.amount, subscription.billingCycle),
    subscription.currency,
  );

  const statusBadgeClass =
    subscription.status === "active"
      ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
      : subscription.status === "paused"
        ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
        : "bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400";

  const urgencyBadgeClass =
    daysRemaining === null
      ? "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
      : daysRemaining <= 1
        ? "bg-rose-500/15 text-rose-700 dark:text-rose-300"
        : daysRemaining <= 7
          ? "bg-amber-500/15 text-amber-800 dark:text-amber-300"
          : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300";

  return (
    <article className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700">
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-xs font-bold text-white shadow-xs"
              style={{ backgroundColor: brandColor }}
            >
              {monogram}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <h3 className="truncate text-base font-semibold text-slate-900 dark:text-white">
                  {subscription.name}
                </h3>
                {subscription.isFreeTrial && (
                  <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-800 dark:text-amber-300">
                    {t.subscriptions.freeTrialBadge}
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {t.subscriptions.categories[subscription.category]}
              </p>
            </div>
          </div>

          <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${statusBadgeClass}`}>
            {t.subscriptions.statuses[subscription.status]}
          </span>
        </div>

        <div className="mt-4 flex flex-wrap items-baseline justify-between gap-2 border-y border-slate-100 py-3 dark:border-slate-800/80">
          <div>
            <span className="text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
              {formatMoney(subscription.amount, subscription.currency)}
            </span>
            <span className="ms-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
              / {t.subscriptions.cycles[subscription.billingCycle]}
            </span>
            {subscription.billingCycle !== "monthly" && (
              <p className="mt-0.5 text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                {formatTemplate(t.subscriptions.normalizedMonthly, {
                  amount: formatMoney(monthlyEquiv, subscription.currency),
                })}
              </p>
            )}
          </div>

          <div className="text-end">
            {daysRemaining !== null && (
              <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${urgencyBadgeClass}`}>
                {formatCountdown(daysRemaining)}
              </span>
            )}
            <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
              {formatDate(subscription.nextRenewalDate)}
            </p>
          </div>
        </div>

        {subscription.notes && (
          <p className="mt-3 line-clamp-2 text-xs text-slate-600 dark:text-slate-400">
            {subscription.notes}
          </p>
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {subscription.status !== "canceled" && (
          hasCancelUrl && subscription.cancelUrl ? (
            <>
              <a
                href={subscription.cancelUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 dark:bg-rose-950/40 dark:text-rose-300 dark:hover:bg-rose-950/70"
              >
                <span>{t.subscriptions.cancelNow}</span>
                <ExternalLink className="h-3.5 w-3.5 rtl:-scale-x-100" />
              </a>
              <button
                type="button"
                onClick={() => onRequestCancel(subscription)}
                title={t.subscriptions.markCanceled}
                aria-label={`${t.subscriptions.markCanceled} ${subscription.name}`}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => onRequestCancel(subscription)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 dark:bg-rose-950/40 dark:text-rose-300 dark:hover:bg-rose-950/70"
            >
              <span>{t.subscriptions.cancelNow}</span>
            </button>
          )
        )}

        <button
          type="button"
          onClick={() => downloadSubscriptionIcs(subscription)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
        >
          <CalendarPlus className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
          <span>{t.subscriptions.addToCalendar}</span>
        </button>

        <div className="ms-auto flex items-center gap-1">
          {subscription.status !== "canceled" && (
            <button
              type="button"
              onClick={() => onTogglePause(subscription)}
              aria-label={
                subscription.status === "paused"
                  ? t.subscriptions.markActive
                  : t.subscriptions.markPaused
              }
              title={
                subscription.status === "paused"
                  ? t.subscriptions.markActive
                  : t.subscriptions.markPaused
              }
              className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
            >
              {subscription.status === "paused" ? (
                <PlayCircle className="h-4 w-4" />
              ) : (
                <PauseCircle className="h-4 w-4" />
              )}
            </button>
          )}
          <button
            type="button"
            onClick={() => onEdit(subscription)}
            aria-label={`${t.common.edit} ${subscription.name}`}
            title={t.common.edit}
            className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <Pencil className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => onDelete(subscription.id)}
            aria-label={`${t.common.delete} ${subscription.name}`}
            title={t.common.delete}
            className="rounded-lg p-1.5 text-slate-500 transition hover:bg-rose-50 hover:text-rose-600 dark:text-slate-400 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>
    </article>
  );
}
