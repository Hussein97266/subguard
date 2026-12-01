"use client";

import React, { useEffect } from "react";
import { ExternalLink, X, XCircle } from "lucide-react";
import { useI18n } from "@/context/I18nContext";
import { isValidHttpUrl } from "@/lib/domain/dates";
import type { Subscription } from "@/lib/domain/types";
import { formatTemplate } from "@/lib/i18n";

interface CancelActionModalProps {
  subscription: Subscription;
  onClose: () => void;
  onMarkCanceled: (id: string) => Promise<void>;
}

export function CancelActionModal({
  subscription,
  onClose,
  onMarkCanceled,
}: CancelActionModalProps) {
  const { t } = useI18n();
  const hasUrl = isValidHttpUrl(subscription.cancelUrl);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cancel-modal-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5 text-rose-600 dark:text-rose-400">
            <XCircle className="h-5 w-5" />
            <h2
              id="cancel-modal-title"
              className="text-lg font-semibold text-slate-900 dark:text-white"
            >
              {formatTemplate(t.subscriptions.confirmCancelTitle, {
                name: subscription.name,
              })}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.common.close}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-3 text-sm text-slate-600 dark:text-slate-400">
          {hasUrl ? t.subscriptions.confirmCancelBody : t.subscriptions.noCancelUrlNote}
        </p>

        <div className="mt-5 flex flex-col gap-2.5">
          {hasUrl && subscription.cancelUrl && (
            <a
              href={subscription.cancelUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-rose-700"
            >
              <span>{t.subscriptions.openCancelPage}</span>
              <ExternalLink className="h-4 w-4 rtl:-scale-x-100" />
            </a>
          )}

          <button
            type="button"
            onClick={async () => {
              await onMarkCanceled(subscription.id);
              onClose();
            }}
            className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-semibold text-slate-800 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
          >
            {t.subscriptions.markCanceled}
          </button>
        </div>
      </div>
    </div>
  );
}
