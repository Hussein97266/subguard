"use client";

import React, { useState } from "react";
import { Plus, ShieldPlus, Sparkles } from "lucide-react";
import { BurnRateCards } from "@/components/dashboard/BurnRateCards";
import { UrgentStrip } from "@/components/dashboard/UrgentStrip";
import { CancelActionModal } from "@/components/subscriptions/CancelActionModal";
import { SubscriptionFormModal } from "@/components/subscriptions/SubscriptionFormModal";
import { TemplatePickerModal } from "@/components/subscriptions/TemplatePickerModal";
import { WarrantyFormModal } from "@/components/warranties/WarrantyFormModal";
import { useAppData } from "@/context/AppDataContext";
import { useI18n } from "@/context/I18nContext";
import type {
  CreateSubscriptionInput,
  CreateWarrantyInput,
  ServiceTemplate,
  Subscription,
} from "@/lib/domain/types";

export default function DashboardPage() {
  const {
    isLoading,
    subscriptions,
    warranties,
    preferences,
    createSubscription,
    updateSubscription,
    createWarranty,
    getWarrantyReceiptUrl,
    loadSampleData,
  } = useAppData();
  const { t } = useI18n();

  const [isTemplatesOpen, setIsTemplatesOpen] = useState(false);
  const [isSubModalOpen, setIsSubModalOpen] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState<ServiceTemplate | null>(null);
  const [isWarrantyModalOpen, setIsWarrantyModalOpen] = useState(false);
  const [cancelTarget, setCancelTarget] = useState<Subscription | null>(null);

  const handleSaveSubscription = async (input: CreateSubscriptionInput) => {
    await createSubscription(input);
  };

  const handleSaveWarranty = async (
    input: CreateWarrantyInput,
    receiptBlob: Blob | null,
  ) => {
    await createWarranty(input, receiptBlob);
  };

  const handleMarkCanceled = async (id: string) => {
    await updateSubscription(id, { status: "canceled" });
  };

  const isEmpty = !isLoading && subscriptions.length === 0 && warranties.length === 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {t.dashboard.title}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {t.dashboard.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setIsTemplatesOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-500/20 dark:text-emerald-300"
          >
            <Sparkles className="h-4 w-4" />
            <span>{t.subscriptions.fromTemplates}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setSelectedTemplate(null);
              setIsSubModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-emerald-700"
          >
            <Plus className="h-4 w-4" />
            <span>{t.dashboard.quickAddSubscription}</span>
          </button>
          <button
            type="button"
            onClick={() => setIsWarrantyModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 shadow-xs transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
          >
            <ShieldPlus className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            <span>{t.dashboard.quickAddWarranty}</span>
          </button>
        </div>
      </div>

      <BurnRateCards
        subscriptions={subscriptions}
        warranties={warranties}
        preferredCurrency={preferences.defaultCurrency}
      />

      {isEmpty && (
        <section className="rounded-2xl border border-emerald-500/25 bg-gradient-to-br from-emerald-50/90 to-white p-6 dark:from-emerald-950/30 dark:to-slate-900">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            {t.dashboard.emptyWelcomeTitle}
          </h2>
          <p className="mt-1.5 max-w-2xl text-sm text-slate-600 dark:text-slate-400">
            {t.dashboard.emptyWelcomeBody}
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setIsTemplatesOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700"
            >
              <Sparkles className="h-4 w-4" />
              <span>{t.subscriptions.fromTemplates}</span>
            </button>
            <button
              type="button"
              onClick={() => setIsWarrantyModalOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-800 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              <ShieldPlus className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              <span>{t.dashboard.quickAddWarranty}</span>
            </button>
            <button
              type="button"
              onClick={() => void loadSampleData()}
              className="rounded-xl px-3.5 py-2 text-xs font-semibold text-emerald-700 underline underline-offset-2 hover:text-emerald-900 dark:text-emerald-300"
            >
              {t.common.loadSampleData}
            </button>
          </div>
        </section>
      )}

      <UrgentStrip
        subscriptions={subscriptions}
        warranties={warranties}
        onRequestCancel={(sub) => setCancelTarget(sub)}
      />

      {isTemplatesOpen && (
        <TemplatePickerModal
          onClose={() => setIsTemplatesOpen(false)}
          onSelectTemplate={(template) => {
            setSelectedTemplate(template);
            setIsTemplatesOpen(false);
            setIsSubModalOpen(true);
          }}
          onCreateCustom={() => {
            setSelectedTemplate(null);
            setIsTemplatesOpen(false);
            setIsSubModalOpen(true);
          }}
        />
      )}

      {isSubModalOpen && (
        <SubscriptionFormModal
          onClose={() => {
            setIsSubModalOpen(false);
            setSelectedTemplate(null);
          }}
          onSave={handleSaveSubscription}
          initialTemplate={selectedTemplate}
          defaultCurrency={preferences.defaultCurrency}
        />
      )}

      {isWarrantyModalOpen && (
        <WarrantyFormModal
          onClose={() => setIsWarrantyModalOpen(false)}
          onSave={handleSaveWarranty}
          getReceiptUrl={getWarrantyReceiptUrl}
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
