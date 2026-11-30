import { getTodayIsoDate } from "./dates";
import type { Subscription, UserPreferences, Warranty } from "./types";
import { evaluateWarrantyCountdown } from "./warrantyCountdown";

export interface SubGuardJsonBackup {
  app: "SubGuard";
  version: 1;
  exportedAt: string;
  preferences: UserPreferences;
  subscriptions: Subscription[];
  warranties: Warranty[];
}

const CSV_HEADERS = [
  "record_type",
  "id",
  "name",
  "category_or_retailer",
  "amount_or_price",
  "currency",
  "cycle_or_warranty_months",
  "target_date",
  "purchase_date",
  "is_free_trial",
  "status",
  "cancel_url",
  "serial_number",
  "has_receipt",
  "notes",
] as const;

export function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) {
    return "";
  }
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildJsonBackup(
  subscriptions: Subscription[],
  warranties: Warranty[],
  preferences: UserPreferences,
  now: Date = new Date(),
): string {
  const payload: SubGuardJsonBackup = {
    app: "SubGuard",
    version: 1,
    exportedAt: now.toISOString(),
    preferences,
    subscriptions,
    warranties,
  };
  return JSON.stringify(payload, null, 2);
}

/**
 * Generates a normalized RFC-4180 CSV prefixed with UTF-8 BOM (\uFEFF)
 * so Microsoft Excel and Google Sheets render Arabic text and currency symbols cleanly.
 */
export function buildUnifiedCsv(
  subscriptions: Subscription[],
  warranties: Warranty[],
  referenceDate: string = getTodayIsoDate(),
): string {
  const rows: string[] = [CSV_HEADERS.join(",")];

  for (const sub of subscriptions) {
    rows.push(
      [
        "subscription",
        sub.id,
        sub.name,
        sub.category,
        sub.amount,
        sub.currency,
        sub.billingCycle,
        sub.nextRenewalDate,
        "",
        sub.isFreeTrial,
        sub.status,
        sub.cancelUrl ?? "",
        "",
        false,
        sub.notes,
      ]
        .map(escapeCsvCell)
        .join(","),
    );
  }

  for (const warranty of warranties) {
    const countdown = evaluateWarrantyCountdown(warranty, referenceDate);
    rows.push(
      [
        "warranty",
        warranty.id,
        warranty.productName,
        warranty.retailer,
        warranty.price ?? "",
        warranty.currency,
        `${warranty.warrantyMonths} months`,
        countdown.expiryDate,
        warranty.purchaseDate,
        false,
        countdown.status,
        "",
        warranty.serialNumber,
        Boolean(warranty.receiptPath || warranty.localReceiptKey),
        warranty.notes,
      ]
        .map(escapeCsvCell)
        .join(","),
    );
  }

  return `\uFEFF${rows.join("\r\n")}\r\n`;
}

function triggerFileDownload(content: string, filename: string, mimeType: string): void {
  if (typeof window === "undefined") {
    return;
  }
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadJsonBackup(
  subscriptions: Subscription[],
  warranties: Warranty[],
  preferences: UserPreferences,
  referenceDate: string = getTodayIsoDate(),
): void {
  const json = buildJsonBackup(subscriptions, warranties, preferences);
  triggerFileDownload(
    json,
    `subguard-backup-${referenceDate}.json`,
    "application/json;charset=utf-8",
  );
}

export function downloadCsvExport(
  subscriptions: Subscription[],
  warranties: Warranty[],
  referenceDate: string = getTodayIsoDate(),
): void {
  const csv = buildUnifiedCsv(subscriptions, warranties, referenceDate);
  triggerFileDownload(
    csv,
    `subguard-export-${referenceDate}.csv`,
    "text/csv;charset=utf-8",
  );
}
