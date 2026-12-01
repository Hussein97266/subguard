"use client";

import React, { useEffect, useState } from "react";
import { X } from "lucide-react";
import { useAppData } from "@/context/AppDataContext";
import { useI18n } from "@/context/I18nContext";
import { addCalendarDays, getTodayIsoDate, isValidHttpUrl } from "@/lib/domain/dates";
import {
  BILLING_CYCLES,
  REMINDER_LEAD_DAYS,
  SUBSCRIPTION_CATEGORIES,
  SUBSCRIPTION_STATUSES,
  SUPPORTED_CURRENCIES,
  type BillingCycle,
  type CreateSubscriptionInput,
  type CurrencyCode,
  type ReminderLeadDays,
  type ServiceTemplate,
  type Subscription,
  type SubscriptionCategory,
  type SubscriptionStatus,
} from "@/lib/domain/types";

interface SubscriptionFormModalProps {
  onClose: () => void;
  onSave: (input: CreateSubscriptionInput, existingId?: string) => Promise<void>;
  initialSubscription?: Subscription | null;
  initialTemplate?: ServiceTemplate | null;
  defaultCurrency: CurrencyCode;
}

export function SubscriptionFormModal({
  onClose,
  onSave,
  initialSubscription,
  initialTemplate,
  defaultCurrency,
}: SubscriptionFormModalProps) {
  const { referenceDate } = useAppData();
  const { t, formatShortDays } = useI18n();
  const isEditing = Boolean(initialSubscription);

  const [name, setName] = useState(
    initialSubscription?.name ?? initialTemplate?.name ?? "",
  );
  const [category, setCategory] = useState<SubscriptionCategory>(
    initialSubscription?.category ?? initialTemplate?.category ?? "other",
  );
  const [amount, setAmount] = useState(
    initialSubscription
      ? String(initialSubscription.amount)
      : initialTemplate
        ? String(initialTemplate.defaultAmount)
        : "",
  );
  const [currency, setCurrency] = useState<CurrencyCode>(
    initialSubscription?.currency ?? initialTemplate?.defaultCurrency ?? defaultCurrency,
  );
  const [billingCycle, setBillingCycle] = useState<BillingCycle>(
    initialSubscription?.billingCycle ?? initialTemplate?.defaultCycle ?? "monthly",
  );
  const [isFreeTrial, setIsFreeTrial] = useState(
    initialSubscription?.isFreeTrial ?? false,
  );
  const [nextRenewalDate, setNextRenewalDate] = useState(
    initialSubscription?.nextRenewalDate ??
      addCalendarDays(referenceDate ?? getTodayIsoDate(), 7),
  );
  const [reminderDaysBefore, setReminderDaysBefore] = useState<ReminderLeadDays>(
    initialSubscription?.reminderDaysBefore ?? 2,
  );
  const [cancelUrl, setCancelUrl] = useState(
    initialSubscription?.cancelUrl ?? initialTemplate?.cancelUrl ?? "",
  );
  const [status, setStatus] = useState<SubscriptionStatus>(
    initialSubscription?.status ?? "active",
  );
  const [notes, setNotes] = useState(initialSubscription?.notes ?? "");
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    const trimmedName = name.trim();
    if (!trimmedName) {
      setError(t.subscriptions.validation.nameRequired);
      return;
    }

    const parsedAmount = Number(amount);
    if (!Number.isFinite(parsedAmount) || parsedAmount < 0) {
      setError(t.subscriptions.validation.amountInvalid);
      return;
    }

    const trimmedUrl = cancelUrl.trim();
    if (trimmedUrl && !isValidHttpUrl(trimmedUrl)) {
      setError(t.subscriptions.validation.cancelUrlInvalid);
      return;
    }

    setIsSaving(true);
    try {
      await onSave(
        {
          name: trimmedName,
          category,
          amount: parsedAmount,
          currency,
          billingCycle,
          isFreeTrial,
          nextRenewalDate,
          reminderDaysBefore,
          cancelUrl: trimmedUrl || null,
          status,
          notes: notes.trim(),
        },
        initialSubscription?.id,
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : t.subscriptions.validation.saveFailed);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sub-modal-title"
    >
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between gap-3">
          <h2 id="sub-modal-title" className="text-lg font-semibold text-slate-900 dark:text-white">
            {isEditing ? t.subscriptions.editTitle : t.subscriptions.createTitle}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.common.close}
            className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {error && (
            <div
              role="alert"
              className="rounded-xl border border-rose-500/30 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:bg-rose-950/40 dark:text-rose-300"
            >
              {error}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label
                htmlFor="sub-name"
                className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                {t.subscriptions.fields.serviceName}
              </label>
              <input
                id="sub-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t.subscriptions.fields.serviceNamePlaceholder}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div>
              <label
                htmlFor="sub-amount"
                className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                {t.subscriptions.fields.amount}
              </label>
              <input
                id="sub-amount"
                type="number"
                step="0.01"
                min="0"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="15.99"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm tabular-nums text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div>
              <label
                htmlFor="sub-currency"
                className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                {t.subscriptions.fields.currency}
              </label>
              <select
                id="sub-currency"
                value={currency}
                onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                {SUPPORTED_CURRENCIES.map((code) => (
                  <option key={code} value={code}>
                    {code}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="sub-cycle"
                className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                {t.subscriptions.fields.billingCycle}
              </label>
              <select
                id="sub-cycle"
                value={billingCycle}
                onChange={(e) => setBillingCycle(e.target.value as BillingCycle)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                {BILLING_CYCLES.map((cycle) => (
                  <option key={cycle} value={cycle}>
                    {t.subscriptions.cycles[cycle]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="sub-category"
                className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                {t.subscriptions.fields.category}
              </label>
              <select
                id="sub-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as SubscriptionCategory)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                {SUBSCRIPTION_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {t.subscriptions.categories[cat]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <label className="flex cursor-pointer items-center justify-between rounded-xl border border-amber-500/25 bg-amber-50/70 px-3.5 py-2.5 dark:bg-amber-950/20">
            <span className="text-sm font-medium text-amber-950 dark:text-amber-200">
              {t.subscriptions.fields.isFreeTrial}
            </span>
            <input
              type="checkbox"
              checked={isFreeTrial}
              onChange={(e) => setIsFreeTrial(e.target.checked)}
              className="h-4 w-4 accent-emerald-600"
            />
          </label>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="sub-date"
                className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                {isFreeTrial
                  ? t.subscriptions.fields.trialEndDate
                  : t.subscriptions.fields.nextRenewalDate}
              </label>
              <input
                id="sub-date"
                type="date"
                required
                value={nextRenewalDate}
                onChange={(e) => setNextRenewalDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div>
              <span className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                {t.subscriptions.fields.reminderLeadDays}
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {REMINDER_LEAD_DAYS.map((days) => (
                  <button
                    key={days}
                    type="button"
                    onClick={() => setReminderDaysBefore(days)}
                    className={`rounded-xl border px-2 py-2 text-xs font-semibold transition ${
                      reminderDaysBefore === days
                        ? "border-emerald-600 bg-emerald-600 text-white"
                        : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                    }`}
                  >
                    {formatShortDays(days)}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label
                htmlFor="sub-cancel-url"
                className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                {t.subscriptions.fields.cancelUrl} ({t.common.optional})
              </label>
              <input
                id="sub-cancel-url"
                type="url"
                dir="ltr"
                value={cancelUrl}
                onChange={(e) => setCancelUrl(e.target.value)}
                placeholder={t.subscriptions.fields.cancelUrlPlaceholder}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-start text-sm text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            {isEditing && (
              <div className="sm:col-span-2">
                <label
                  htmlFor="sub-status"
                  className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  {t.subscriptions.fields.status}
                </label>
                <select
                  id="sub-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as SubscriptionStatus)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  {SUBSCRIPTION_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {t.subscriptions.statuses[s]}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="sm:col-span-2">
              <label
                htmlFor="sub-notes"
                className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                {t.subscriptions.fields.notes} ({t.common.optional})
              </label>
              <textarea
                id="sub-notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="rounded-xl bg-emerald-600 px-5 py-2 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
            >
              {t.common.save}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
