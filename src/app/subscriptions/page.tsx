"use client";

import React, { useMemo, useState } from "react";
import { CreditCard, Plus, Search, Sparkles } from "lucide-react";
import { CancelActionModal } from "@/components/subscriptions/CancelActionModal";
import { SubscriptionCard } from "@/components/subscriptions/SubscriptionCard";
import { SubscriptionFormModal } from "@/components/subscriptions/SubscriptionFormModal";
import { TemplatePickerModal } from "@/components/subscriptions/TemplatePickerModal";
import { useAppData } from "@/context/AppDataContext";
import { useI18n } from "@/context/I18nContext";
import type { CreateSubscriptionInput, ServiceTemplate, Subscription } from "@/lib/domain/types";

type FilterTab = "all" | "active" | "trials" | "paused" | "canceled";

export default function SubscriptionsPage() {
  const {
    subscriptions,
    preferences,
    createSubscription,
    updateSubscription,
    deleteSubscription,
  } = useAppData();
  const { t } = useI18n();

  const [filter, setFilter] = useState<FilterTab>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [isTemplatesOpen, setIsTemplatesOpen] = useState(false);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingSub, setEditingSub] = useState<Subscription | null>(null);
  const [selectedTemplate, setSelectedTemplate] = useState<ServiceTemplate | null>(null);
  const [cancelTarget, setCancelTarget] = useState<Subscription | null>(null);

  const filteredSubscriptions = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return subscriptions.filter((sub) => {
      if (filter === "active" && sub.status !== "active") return false;
      if (filter === "trials" && (!sub.isFreeTrial || sub.status !== "active")) return false;
      if (filter === "paused" && sub.status !== "paused") return false;
      if (filter === "canceled" && sub.status !== "canceled") return false;

      if (!query) return true;
      return (
        sub.name.toLowerCase().includes(query) ||
        sub.notes.toLowerCase().includes(query) ||
        sub.category.toLowerCase().includes(query)
      );
    });
  }, [subscriptions, filter, searchQuery]);

  const handleOpenCustomForm = () => {
    setEditingSub(null);
    setSelectedTemplate(null);
    setIsTemplatesOpen(false);
    setIsFormOpen(true);
  };

  const handleOpenTemplates = () => {
    setIsTemplatesOpen(true);
  };

  const handleSelectTemplate = (template: ServiceTemplate) => {
    setEditingSub(null);
    setSelectedTemplate(template);
    setIsTemplatesOpen(false);
    setIsFormOpen(true);
  };

  const handleEdit = (sub: Subscription) => {
    setSelectedTemplate(null);
    setEditingSub(sub);
    setIsFormOpen(true);
  };

  const handleSave = async (input: CreateSubscriptionInput, existingId?: string) => {
    if (existingId) {
      await updateSubscription(existingId, input);
    } else {
      await createSubscription(input);
    }
  };

  const handleTogglePause = async (sub: Subscription) => {
    await updateSubscription(sub.id, {
      status: sub.status === "paused" ? "active" : "paused",
    });
  };

  const handleMarkCanceled = async (id: string) => {
    await updateSubscription(id, { status: "canceled" });
  };

  const filterTabs: { id: FilterTab; label: string }[] = [
    { id: "all", label: t.subscriptions.filters.all },
    { id: "active", label: t.subscriptions.filters.active },
    { id: "trials", label: t.subscriptions.filters.trials },
    { id: "paused", label: t.subscriptions.filters.paused },
    { id: "canceled", label: t.subscriptions.filters.canceled },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {t.subscriptions.title}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {t.subscriptions.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleOpenTemplates}
            className="inline-flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-sm font-semibold text-emerald-700 transition hover:bg-emerald-500/20 dark:text-emerald-300"
          >
            <Sparkles className="h-4 w-4" />
            <span>{t.subscriptions.fromTemplates}</span>
          </button>
          <button
            type="button"
            onClick={handleOpenCustomForm}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-700"
          >
            <Plus className="h-4 w-4" />
            <span>{t.subscriptions.addCustom}</span>
          </button>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {filterTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                filter === tab.id
                  ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900"
                  : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-800 dark:hover:bg-slate-800"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t.subscriptions.searchPlaceholder}
            aria-label={t.subscriptions.searchPlaceholder}
            className="w-full rounded-xl border border-slate-200 bg-white py-2 ps-9 pe-3 text-sm text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
          />
        </div>
      </div>

      {/* Subscriptions Grid or Empty State */}
      {filteredSubscriptions.length === 0 ? (
        <section className="rounded-2xl border border-dashed border-slate-300 bg-white/70 p-10 text-center dark:border-slate-800 dark:bg-slate-900/50">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
            <CreditCard className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-base font-semibold text-slate-900 dark:text-white">
            {t.subscriptions.emptyTitle}
          </h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-500 dark:text-slate-400">
            {t.subscriptions.emptyBody}
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={handleOpenTemplates}
              className="inline-flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-sm font-semibold text-emerald-700 dark:text-emerald-300"
            >
              <Sparkles className="h-4 w-4" />
              <span>{t.subscriptions.fromTemplates}</span>
            </button>
            <button
              type="button"
              onClick={handleOpenCustomForm}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white"
            >
              <Plus className="h-4 w-4" />
              <span>{t.subscriptions.addCustom}</span>
            </button>
          </div>
        </section>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filteredSubscriptions.map((sub) => (
            <SubscriptionCard
              key={sub.id}
              subscription={sub}
              onEdit={handleEdit}
              onDelete={(id) => void deleteSubscription(id)}
              onTogglePause={(target) => void handleTogglePause(target)}
              onRequestCancel={(target) => setCancelTarget(target)}
            />
          ))}
        </div>
      )}

      {isTemplatesOpen && (
        <TemplatePickerModal
          onClose={() => setIsTemplatesOpen(false)}
          onSelectTemplate={handleSelectTemplate}
          onCreateCustom={handleOpenCustomForm}
        />
      )}

      {isFormOpen && (
        <SubscriptionFormModal
          onClose={() => {
            setIsFormOpen(false);
            setEditingSub(null);
            setSelectedTemplate(null);
          }}
          onSave={handleSave}
          initialSubscription={editingSub}
          initialTemplate={selectedTemplate}
          defaultCurrency={preferences.defaultCurrency}
        />
      )}

      {cancelTarget && (
        <CancelActionModal
          subscription={cancelTarget}
          onClose={() => setCancelTarget(null)}
          onMarkCanceled={handleMarkCanceled}
        />
      )}
    </div>
  );
}
