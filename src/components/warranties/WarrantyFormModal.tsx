"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { ImagePlus, Loader2, Trash2, X } from "lucide-react";
import { useAppData } from "@/context/AppDataContext";
import { useI18n } from "@/context/I18nContext";
import { getTodayIsoDate } from "@/lib/domain/dates";
import { compressReceiptImage } from "@/lib/domain/imageCompression";
import {
  SUPPORTED_CURRENCIES,
  type CreateWarrantyInput,
  type CurrencyCode,
  type Warranty,
} from "@/lib/domain/types";
import { computeWarrantyExpiryDate } from "@/lib/domain/warrantyCountdown";
import { formatTemplate } from "@/lib/i18n";

interface WarrantyFormModalProps {
  onClose: () => void;
  onSave: (
    input: CreateWarrantyInput,
    receiptBlob: Blob | null,
    removeReceipt: boolean,
    existingId?: string,
  ) => Promise<void>;
  getReceiptUrl: (warranty: Warranty) => Promise<string | null>;
  initialWarranty?: Warranty | null;
  defaultCurrency: CurrencyCode;
}

const PRESET_MONTHS = [12, 24, 36] as const;

export function WarrantyFormModal({
  onClose,
  onSave,
  getReceiptUrl,
  initialWarranty,
  defaultCurrency,
}: WarrantyFormModalProps) {
  const { referenceDate } = useAppData();
  const { t, formatDate } = useI18n();
  const isEditing = Boolean(initialWarranty);

  const [productName, setProductName] = useState(initialWarranty?.productName ?? "");
  const [retailer, setRetailer] = useState(initialWarranty?.retailer ?? "");
  const [purchaseDate, setPurchaseDate] = useState(
    initialWarranty?.purchaseDate ?? referenceDate ?? getTodayIsoDate(),
  );
  const [warrantyMonths, setWarrantyMonths] = useState(
    String(initialWarranty?.warrantyMonths ?? 12),
  );
  const [price, setPrice] = useState(
    initialWarranty?.price !== null && initialWarranty?.price !== undefined
      ? String(initialWarranty.price)
      : "",
  );
  const [currency, setCurrency] = useState<CurrencyCode>(
    initialWarranty?.currency ?? defaultCurrency,
  );
  const [serialNumber, setSerialNumber] = useState(initialWarranty?.serialNumber ?? "");
  const [notes, setNotes] = useState(initialWarranty?.notes ?? "");

  const [receiptBlob, setReceiptBlob] = useState<Blob | null>(null);
  const [receiptPreviewUrl, setReceiptPreviewUrl] = useState<string | null>(null);
  const [compressionStats, setCompressionStats] = useState<string | null>(null);
  const [removeReceipt, setRemoveReceipt] = useState(false);
  const [isCompressing, setIsCompressing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const previewUrlRef = useRef<string | null>(null);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  useEffect(() => {
    let active = true;
    if (
      initialWarranty &&
      (initialWarranty.localReceiptKey || initialWarranty.receiptPath)
    ) {
      getReceiptUrl(initialWarranty).then((url) => {
        if (!active) {
          if (url?.startsWith("blob:")) URL.revokeObjectURL(url);
          return;
        }
        if (url) {
          previewUrlRef.current = url;
          setReceiptPreviewUrl(url);
        }
      });
    }
    return () => {
      active = false;
      if (previewUrlRef.current?.startsWith("blob:")) {
        URL.revokeObjectURL(previewUrlRef.current);
        previewUrlRef.current = null;
      }
    };
  }, [initialWarranty, getReceiptUrl]);

  const computedExpiryPreview = useMemo(() => {
    const months = Math.max(1, Math.floor(Number(warrantyMonths) || 1));
    try {
      return computeWarrantyExpiryDate(purchaseDate, months);
    } catch {
      return null;
    }
  }, [purchaseDate, warrantyMonths]);

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setError(null);
    setIsCompressing(true);

    try {
      const result = await compressReceiptImage(file);
      if (previewUrlRef.current?.startsWith("blob:")) {
        URL.revokeObjectURL(previewUrlRef.current);
      }
      const nextPreviewUrl =
        typeof URL !== "undefined" && typeof URL.createObjectURL === "function"
          ? URL.createObjectURL(result.blob)
          : null;
      previewUrlRef.current = nextPreviewUrl;
      setReceiptPreviewUrl(nextPreviewUrl);
      setReceiptBlob(result.blob);
      setRemoveReceipt(false);

      const kb = Math.max(1, Math.round(result.compressedSize / 1024));
      setCompressionStats(`${kb} KB`);
    } catch {
      setError(t.warranties.receiptError);
    } finally {
      setIsCompressing(false);
      event.target.value = "";
    }
  };

  const handleRemoveReceipt = () => {
    if (previewUrlRef.current?.startsWith("blob:")) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
    setReceiptPreviewUrl(null);
    setReceiptBlob(null);
    setCompressionStats(null);
    setRemoveReceipt(true);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    const trimmedName = productName.trim();
    if (!trimmedName) {
      setError(t.warranties.validation.productNameRequired);
      return;
    }

    const months = Math.floor(Number(warrantyMonths));
    if (!Number.isFinite(months) || months < 1) {
      setError(t.warranties.validation.monthsInvalid);
      return;
    }

    let parsedPrice: number | null = null;
    if (price.trim() !== "") {
      const num = Number(price);
      if (!Number.isFinite(num) || num < 0) {
        setError(t.warranties.validation.priceInvalid);
        return;
      }
      parsedPrice = num;
    }

    setIsSaving(true);
    try {
      await onSave(
        {
          productName: trimmedName,
          retailer: retailer.trim(),
          purchaseDate,
          warrantyMonths: months,
          price: parsedPrice,
          currency,
          serialNumber: serialNumber.trim(),
          notes: notes.trim(),
        },
        receiptBlob,
        removeReceipt,
        initialWarranty?.id,
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : t.warranties.validation.saveFailed);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="warranty-modal-title"
    >
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between gap-3">
          <h2
            id="warranty-modal-title"
            className="text-lg font-semibold text-slate-900 dark:text-white"
          >
            {isEditing ? t.warranties.editTitle : t.warranties.createTitle}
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
                htmlFor="war-product"
                className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                {t.warranties.fields.productName}
              </label>
              <input
                id="war-product"
                type="text"
                required
                value={productName}
                onChange={(e) => setProductName(e.target.value)}
                placeholder={t.warranties.fields.productNamePlaceholder}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="war-retailer"
                className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                {t.warranties.fields.retailer}
              </label>
              <input
                id="war-retailer"
                type="text"
                value={retailer}
                onChange={(e) => setRetailer(e.target.value)}
                placeholder={t.warranties.fields.retailerPlaceholder}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div>
              <label
                htmlFor="war-purchase-date"
                className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                {t.warranties.fields.purchaseDate}
              </label>
              <input
                id="war-purchase-date"
                type="date"
                required
                value={purchaseDate}
                onChange={(e) => setPurchaseDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div>
              <label
                htmlFor="war-months"
                className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                {t.warranties.fields.warrantyMonths}
              </label>
              <input
                id="war-months"
                type="number"
                min="1"
                required
                value={warrantyMonths}
                onChange={(e) => setWarrantyMonths(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm tabular-nums text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-100/70 px-3.5 py-2 text-xs dark:bg-slate-800/70">
            <div className="flex items-center gap-1.5">
              {PRESET_MONTHS.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setWarrantyMonths(String(m))}
                  className={`rounded-lg px-2.5 py-1 font-semibold transition ${
                    Number(warrantyMonths) === m
                      ? "bg-emerald-600 text-white"
                      : "bg-white text-slate-700 hover:bg-slate-200 dark:bg-slate-700 dark:text-slate-200"
                  }`}
                >
                  {formatTemplate(t.warranties.monthsShort, { months: m })}
                </button>
              ))}
            </div>
            {computedExpiryPreview && (
              <span className="font-medium text-slate-600 dark:text-slate-300">
                {t.warranties.expiresOn}:{" "}
                <strong className="text-slate-900 dark:text-white">
                  {formatDate(computedExpiryPreview)}
                </strong>
              </span>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="war-price"
                className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                {t.warranties.fields.price} ({t.common.optional})
              </label>
              <input
                id="war-price"
                type="number"
                step="0.01"
                min="0"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="1299.00"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm tabular-nums text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div>
              <label
                htmlFor="war-currency"
                className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                {t.warranties.fields.currency}
              </label>
              <select
                id="war-currency"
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

            <div className="sm:col-span-2">
              <label
                htmlFor="war-serial"
                className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                {t.warranties.fields.serialNumber} ({t.common.optional})
              </label>
              <input
                id="war-serial"
                type="text"
                dir="ltr"
                value={serialNumber}
                onChange={(e) => setSerialNumber(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-start font-mono text-sm text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          </div>

          {/* Receipt Upload */}
          <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-4 dark:border-slate-700 dark:bg-slate-800/40">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  {receiptPreviewUrl ? t.warranties.receiptReady : t.warranties.uploadReceipt}
                  {compressionStats ? ` (${compressionStats})` : ""}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                  {t.warranties.receiptHint}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 shadow-xs ring-1 ring-slate-200 transition hover:bg-slate-50 dark:bg-slate-800 dark:text-slate-100 dark:ring-slate-700">
                  {isCompressing ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-600" />
                      <span>{t.warranties.compressingReceipt}</span>
                    </>
                  ) : (
                    <>
                      <ImagePlus className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                      <span>
                        {receiptPreviewUrl
                          ? t.warranties.replaceReceipt
                          : t.warranties.uploadReceipt}
                      </span>
                    </>
                  )}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleFileChange}
                    className="sr-only"
                  />
                </label>

                {receiptPreviewUrl && (
                  <button
                    type="button"
                    onClick={handleRemoveReceipt}
                    aria-label={t.warranties.removeReceipt}
                    className="rounded-xl p-1.5 text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>

            {receiptPreviewUrl && (
              <div className="mt-3 overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={receiptPreviewUrl}
                  alt={productName || t.warranties.receiptPreviewAlt}
                  className="max-h-36 w-full object-contain"
                />
              </div>
            )}
          </div>

          <div>
            <label
              htmlFor="war-notes"
              className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              {t.warranties.fields.notes} ({t.common.optional})
            </label>
            <textarea
              id="war-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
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
              disabled={isSaving || isCompressing}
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
