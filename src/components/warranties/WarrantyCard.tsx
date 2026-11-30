"use client";

import React from "react";
import { FileImage, Pencil, ShieldAlert, ShieldCheck, Trash2 } from "lucide-react";
import { useAppData } from "@/context/AppDataContext";
import { useI18n } from "@/context/I18nContext";
import type { Warranty } from "@/lib/domain/types";
import { evaluateWarrantyCountdown } from "@/lib/domain/warrantyCountdown";
import { formatTemplate } from "@/lib/i18n";

interface WarrantyCardProps {
  warranty: Warranty;
  onEdit: (warranty: Warranty) => void;
  onDelete: (id: string) => void;
  onPreviewReceipt: (warranty: Warranty) => void;
}

export function WarrantyCard({
  warranty,
  onEdit,
  onDelete,
  onPreviewReceipt,
}: WarrantyCardProps) {
  const { referenceDate } = useAppData();
  const { t, formatMoney, formatDate } = useI18n();
  const countdown = evaluateWarrantyCountdown(
    warranty,
    referenceDate ?? warranty.purchaseDate,
  );
  const hasReceipt = Boolean(warranty.localReceiptKey || warranty.receiptPath);

  const badgeClass =
    countdown.status === "active"
      ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
      : countdown.status === "expiring_soon"
        ? "bg-amber-500/15 text-amber-800 dark:text-amber-300"
        : "bg-rose-500/15 text-rose-700 dark:text-rose-300";

  const progressBarColor =
    countdown.status === "active"
      ? "bg-emerald-500"
      : countdown.status === "expiring_soon"
        ? "bg-amber-500"
        : "bg-rose-500";

  const daysText =
    countdown.daysRemaining < 0
      ? formatTemplate(t.common.expiredAgo, { days: Math.abs(countdown.daysRemaining) })
      : countdown.daysRemaining === 0
        ? t.common.today
        : formatTemplate(t.common.daysLeft, { days: countdown.daysRemaining });

  return (
    <article className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700">
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              {countdown.status === "active" ? (
                <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <ShieldAlert className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
              )}
              <h3 className="truncate text-base font-semibold text-slate-900 dark:text-white">
                {warranty.productName}
              </h3>
            </div>
            <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
              {warranty.retailer || "—"} · {warranty.warrantyMonths} {t.warranties.monthsSuffix}
            </p>
          </div>

          <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${badgeClass}`}>
            {t.warranties.statuses[countdown.status]}
          </span>
        </div>

        {countdown.isWithinAlertWindow && (
          <div className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg bg-amber-500/15 px-2.5 py-1 text-[11px] font-semibold text-amber-800 dark:text-amber-300">
            <ShieldAlert className="h-3.5 w-3.5" />
            <span>{t.warranties.claimWindowBadge}</span>
          </div>
        )}

        {/* Live Warranty Countdown Progress Bar */}
        <div className="mt-4">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-slate-600 dark:text-slate-400">
              {t.warranties.coverageRemaining}
            </span>
            <span className="font-semibold tabular-nums text-slate-900 dark:text-white">
              {daysText}
            </span>
          </div>
          <div
            role="progressbar"
            aria-valuenow={countdown.remainingPercent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={t.warranties.coverageRemaining}
            className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"
          >
            <div
              className={`h-full rounded-full transition-all ${progressBarColor}`}
              style={{ width: `${countdown.remainingPercent}%` }}
            />
          </div>
          <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
            <span>
              {t.warranties.purchasedOn}: {formatDate(warranty.purchaseDate)}
            </span>
            <span>
              {t.warranties.expiresOn}: {formatDate(countdown.expiryDate)}
            </span>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
          {warranty.price !== null && (
            <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-semibold tabular-nums text-slate-800 dark:bg-slate-800 dark:text-slate-200">
              {formatMoney(warranty.price, warranty.currency)}
            </span>
          )}
          {warranty.serialNumber && (
            <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-mono text-[11px] text-slate-700 dark:bg-slate-800 dark:text-slate-300">
              {t.warranties.serialLabel}: {warranty.serialNumber}
            </span>
          )}
        </div>

        {warranty.notes && (
          <p className="mt-3 line-clamp-2 text-xs text-slate-600 dark:text-slate-400">
            {warranty.notes}
          </p>
        )}
      </div>

      <div className="mt-4 flex items-center gap-2 border-t border-slate-100 pt-3 dark:border-slate-800/80">
        {hasReceipt ? (
          <button
            type="button"
            onClick={() => onPreviewReceipt(warranty)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-500/20 dark:text-emerald-300"
          >
            <FileImage className="h-3.5 w-3.5" />
            <span>{t.warranties.viewReceipt}</span>
          </button>
        ) : (
          <span className="text-[11px] text-slate-400 dark:text-slate-500">
            {t.warranties.fields.notes}: {warranty.notes ? "✓" : "—"}
          </span>
        )}

        <div className="ms-auto flex items-center gap-1">
          <button
            type="button"
            onClick={() => onEdit(warranty)}
            aria-label={`${t.common.edit} ${warranty.productName}`}
            title={t.common.edit}
            className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <Pencil className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => onDelete(warranty.id)}
            aria-label={`${t.common.delete} ${warranty.productName}`}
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
