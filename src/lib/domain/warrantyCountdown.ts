import type { Warranty, WarrantyStatus } from "./types";
import { addCalendarMonths, diffCalendarDays, getTodayIsoDate } from "./dates";

export const DEFAULT_WARRANTY_ALERT_DAYS = 14;
export const WARRANTY_EXPIRING_SOON_DAYS = 30;

export interface WarrantyCountdown {
  expiryDate: string;
  daysRemaining: number;
  totalDays: number;
  elapsedDays: number;
  remainingPercent: number;
  status: WarrantyStatus;
  isWithinAlertWindow: boolean;
}

export function computeWarrantyExpiryDate(purchaseDate: string, warrantyMonths: number): string {
  const safeMonths = Math.max(1, Math.floor(warrantyMonths));
  return addCalendarMonths(purchaseDate, safeMonths);
}

export function evaluateWarrantyCountdown(
  warranty: Pick<Warranty, "purchaseDate" | "warrantyMonths" | "expiryDate">,
  referenceDate: string = getTodayIsoDate(),
): WarrantyCountdown {
  const expiryDate =
    warranty.expiryDate ||
    computeWarrantyExpiryDate(warranty.purchaseDate, warranty.warrantyMonths);

  const totalDays = Math.max(1, diffCalendarDays(warranty.purchaseDate, expiryDate));
  const daysRemaining = diffCalendarDays(referenceDate, expiryDate);
  const rawElapsed = diffCalendarDays(warranty.purchaseDate, referenceDate);
  const elapsedDays = Math.min(totalDays, Math.max(0, rawElapsed));

  const remainingPercent =
    daysRemaining <= 0
      ? 0
      : Math.min(100, Math.max(0, Math.round((daysRemaining / totalDays) * 100)));

  let status: WarrantyStatus;
  if (daysRemaining < 0) {
    status = "expired";
  } else if (daysRemaining <= WARRANTY_EXPIRING_SOON_DAYS) {
    status = "expiring_soon";
  } else {
    status = "active";
  }

  const isWithinAlertWindow =
    daysRemaining >= 0 && daysRemaining <= DEFAULT_WARRANTY_ALERT_DAYS;

  return {
    expiryDate,
    daysRemaining,
    totalDays,
    elapsedDays,
    remainingPercent,
    status,
    isWithinAlertWindow,
  };
}
