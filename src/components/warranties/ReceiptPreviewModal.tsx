"use client";

import React, { useEffect, useState } from "react";
import { Download, RotateCcw, X, ZoomIn, ZoomOut } from "lucide-react";
import { useI18n } from "@/context/I18nContext";
import type { Warranty } from "@/lib/domain/types";

interface ReceiptPreviewModalProps {
  warranty: Warranty;
  getReceiptUrl: (warranty: Warranty) => Promise<string | null>;
  onClose: () => void;
}

export function ReceiptPreviewModal({
  warranty,
  getReceiptUrl,
  onClose,
}: ReceiptPreviewModalProps) {
  const { t } = useI18n();
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [zoom, setZoom] = useState(1);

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
    let resolvedUrl: string | null = null;

    getReceiptUrl(warranty)
      .then((url) => {
        if (!active) {
          if (url?.startsWith("blob:")) URL.revokeObjectURL(url);
          return;
        }
        resolvedUrl = url;
        setImageUrl(url);
        setIsLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setIsLoading(false);
      });

    return () => {
      active = false;
      if (resolvedUrl?.startsWith("blob:")) {
        URL.revokeObjectURL(resolvedUrl);
      }
    };
  }, [warranty, getReceiptUrl]);

  const safeFilename = `${warranty.productName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "receipt"}-receipt.webp`;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-slate-950/90 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="receipt-preview-title"
    >
      <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3 text-white sm:px-6">
        <div className="min-w-0">
          <h2 id="receipt-preview-title" className="truncate text-sm font-semibold sm:text-base">
            {warranty.productName}
          </h2>
          {warranty.retailer && (
            <p className="truncate text-xs text-slate-400">{warranty.retailer}</p>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))))}
            aria-label={t.common.zoomOut}
            className="rounded-lg p-2 text-slate-300 transition hover:bg-slate-800 hover:text-white"
          >
            <ZoomOut className="h-4 w-4" />
          </button>
          <span className="min-w-12 text-center text-xs tabular-nums text-slate-300">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(2.5, Number((z + 0.25).toFixed(2))))}
            aria-label={t.common.zoomIn}
            className="rounded-lg p-2 text-slate-300 transition hover:bg-slate-800 hover:text-white"
          >
            <ZoomIn className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setZoom(1)}
            aria-label={t.common.resetZoom}
            className="rounded-lg p-2 text-slate-300 transition hover:bg-slate-800 hover:text-white"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
          {imageUrl && (
            <a
              href={imageUrl}
              download={safeFilename}
              aria-label={t.common.download}
              className="rounded-lg p-2 text-emerald-400 transition hover:bg-slate-800 hover:text-emerald-300"
            >
              <Download className="h-4 w-4" />
            </a>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label={t.common.close}
            className="ms-2 rounded-lg bg-slate-800 p-2 text-white transition hover:bg-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="flex flex-1 items-center justify-center overflow-auto p-4 sm:p-8">
        {isLoading ? (
          <p className="text-sm text-slate-300">{t.common.loading}</p>
        ) : imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={imageUrl}
            alt={warranty.productName}
            style={{ transform: `scale(${zoom})` }}
            className="max-h-full max-w-full rounded-lg object-contain shadow-2xl transition-transform duration-150"
          />
        ) : (
          <p className="text-sm text-slate-400">{t.warranties.receiptError}</p>
        )}
      </div>
    </div>
  );
}
