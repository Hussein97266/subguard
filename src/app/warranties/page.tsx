"use client";

import React, { useMemo, useState } from "react";
import { Plus, ShieldCheck } from "lucide-react";
import { ReceiptPreviewModal } from "@/components/warranties/ReceiptPreviewModal";
import { WarrantyCard } from "@/components/warranties/WarrantyCard";
import { WarrantyFormModal } from "@/components/warranties/WarrantyFormModal";
import { useAppData } from "@/context/AppDataContext";
import { useI18n } from "@/context/I18nContext";
import type { CreateWarrantyInput, Warranty } from "@/lib/domain/types";
import { evaluateWarrantyCountdown } from "@/lib/domain/warrantyCountdown";

export default function WarrantiesPage() {
  const {
    warranties,
    preferences,
    referenceDate,
    createWarranty,
    updateWarranty,
    deleteWarranty,
    getWarrantyReceiptUrl,
  } = useAppData();
  const { t } = useI18n();

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingWarranty, setEditingWarranty] = useState<Warranty | null>(null);
  const [previewWarranty, setPreviewWarranty] = useState<Warranty | null>(null);

  const counts = useMemo(() => {
    let active = 0;
    let expiringSoon = 0;
    let expired = 0;
    if (!referenceDate) {
      return { active: warranties.length, expiringSoon: 0, expired: 0 };
    }
    for (const warranty of warranties) {
      const status = evaluateWarrantyCountdown(warranty, referenceDate).status;
      if (status === "active") active += 1;
      else if (status === "expiring_soon") expiringSoon += 1;
      else expired += 1;
    }
    return { active, expiringSoon, expired };
  }, [warranties, referenceDate]);

  const handleSave = async (
    input: CreateWarrantyInput,
    receiptBlob: Blob | null,
    removeReceipt: boolean,
    existingId?: string,
  ) => {
    if (existingId) {
      await updateWarranty(existingId, input, receiptBlob, removeReceipt);
    } else {
      await createWarranty(input, receiptBlob);
    }
  };

  const handleOpenCreateWarranty = () => {
    setEditingWarranty(null);
    setIsFormOpen(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {t.warranties.title}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {t.warranties.subtitle}
          </p>
        </div>

        <button
          type="button"
          onClick={handleOpenCreateWarranty}
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-700"
        >
          <Plus className="h-4 w-4" />
          <span>{t.warranties.addWarranty}</span>
        </button>
      </div>

      {warranties.length > 0 && (
        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-2xl border border-slate-200/80 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {t.warranties.statuses.active}
            </span>
            <p className="mt-1 text-xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
              {counts.active}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200/80 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {t.warranties.statuses.expiring_soon}
            </span>
            <p className="mt-1 text-xl font-bold tabular-nums text-amber-600 dark:text-amber-400">
              {counts.expiringSoon}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200/80 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {t.warranties.statuses.expired}
            </span>
            <p className="mt-1 text-xl font-bold tabular-nums text-rose-600 dark:text-rose-400">
              {counts.expired}
            </p>
          </div>
        </div>
      )}

      {warranties.length === 0 ? (
        <section className="rounded-2xl border border-dashed border-slate-300 bg-white/70 p-10 text-center dark:border-slate-800 dark:bg-slate-900/50">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-base font-semibold text-slate-900 dark:text-white">
            {t.warranties.emptyTitle}
          </h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-500 dark:text-slate-400">
            {t.warranties.emptyBody}
          </p>
          <button
            type="button"
            onClick={handleOpenCreateWarranty}
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white"
          >
            <Plus className="h-4 w-4" />
            <span>{t.warranties.addWarranty}</span>
          </button>
        </section>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {warranties.map((warranty) => (
            <WarrantyCard
              key={warranty.id}
              warranty={warranty}
              onEdit={(target) => {
                setEditingWarranty(target);
                setIsFormOpen(true);
              }}
              onDelete={(id) => void deleteWarranty(id)}
              onPreviewReceipt={(target) => setPreviewWarranty(target)}
            />
          ))}
        </div>
      )}

      {isFormOpen && (
        <WarrantyFormModal
          onClose={() => {
            setIsFormOpen(false);
            setEditingWarranty(null);
          }}
          onSave={handleSave}
          getReceiptUrl={getWarrantyReceiptUrl}
          initialWarranty={editingWarranty}
          defaultCurrency={preferences.defaultCurrency}
        />
      )}

      {previewWarranty && (
        <ReceiptPreviewModal
          warranty={previewWarranty}
          getReceiptUrl={getWarrantyReceiptUrl}
          onClose={() => setPreviewWarranty(null)}
        />
      )}
    </div>
  );
}
