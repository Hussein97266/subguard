"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Search, Sparkles, X } from "lucide-react";
import { useI18n } from "@/context/I18nContext";
import { searchServiceTemplates } from "@/lib/domain/serviceTemplates";
import {
  SUBSCRIPTION_CATEGORIES,
  type ServiceTemplate,
  type SubscriptionCategory,
} from "@/lib/domain/types";

interface TemplatePickerModalProps {
  onClose: () => void;
  onSelectTemplate: (template: ServiceTemplate) => void;
  onCreateCustom: () => void;
}

export function TemplatePickerModal({
  onClose,
  onSelectTemplate,
  onCreateCustom,
}: TemplatePickerModalProps) {
  const { t, formatMoney } = useI18n();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<SubscriptionCategory | "all">("all");

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const templates = useMemo(
    () => searchServiceTemplates(query, category),
    [query, category],
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="templates-modal-title"
    >
      <div className="flex max-h-[88vh] w-full max-w-3xl flex-col rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <div>
            <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
              <Sparkles className="h-4 w-4" />
              <h2
                id="templates-modal-title"
                className="text-lg font-semibold text-slate-900 dark:text-white"
              >
                {t.subscriptions.templatesTitle}
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {t.subscriptions.templatesSubtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.common.close}
            className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3 border-b border-slate-200/80 px-6 py-3.5 dark:border-slate-800">
          <div className="relative">
            <Search className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.subscriptions.searchTemplatesPlaceholder}
              aria-label={t.subscriptions.searchTemplatesPlaceholder}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 ps-10 pe-3.5 text-sm text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setCategory("all")}
              className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                category === "all"
                  ? "bg-emerald-600 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
              }`}
            >
              {t.common.all}
            </button>
            {SUBSCRIPTION_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                  category === cat
                    ? "bg-emerald-600 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
                }`}
              >
                {t.subscriptions.categories[cat]}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {templates.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
              {t.subscriptions.noTemplatesMatch}
            </p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {templates.map((template) => (
                <button
                  key={template.id}
                  type="button"
                  onClick={() => onSelectTemplate(template)}
                  className="flex items-center gap-3 rounded-xl border border-slate-200/90 bg-slate-50/70 p-3 text-start transition hover:border-emerald-500/60 hover:bg-emerald-50/40 dark:border-slate-800 dark:bg-slate-800/50 dark:hover:border-emerald-500/50 dark:hover:bg-emerald-950/20"
                >
                  <span
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-xs font-bold text-white shadow-xs"
                    style={{ backgroundColor: template.brandColor }}
                  >
                    {template.monogram}
                  </span>
                  <div className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-slate-900 dark:text-white">
                      {template.name}
                    </span>
                    <span className="block truncate text-xs tabular-nums text-slate-500 dark:text-slate-400">
                      {formatMoney(template.defaultAmount, template.defaultCurrency)} ·{" "}
                      {t.subscriptions.cycles[template.defaultCycle]}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-slate-200 px-6 py-3.5 dark:border-slate-800">
          <button
            type="button"
            onClick={onCreateCustom}
            className="text-xs font-semibold text-emerald-700 hover:underline dark:text-emerald-400"
          >
            + {t.subscriptions.addCustom}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {t.common.close}
          </button>
        </div>
      </div>
    </div>
  );
}
