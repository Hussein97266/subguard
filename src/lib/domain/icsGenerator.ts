import { CURRENCY_META, type Subscription } from "./types";
import { addCalendarDays, isValidHttpUrl } from "./dates";

export interface IcsOptions {
  now?: Date;
  prodId?: string;
}

export function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\r\n|\r|\n/g, "\\n")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,");
}

/**
 * Folds lines exceeding 75 characters per RFC 5545 section 3.1.
 */
export function foldIcsLine(line: string): string {
  const maxLen = 75;
  if (line.length <= maxLen) {
    return line;
  }
  const chunks: string[] = [];
  chunks.push(line.slice(0, maxLen));
  let offset = maxLen;
  while (offset < line.length) {
    chunks.push(` ${line.slice(offset, offset + maxLen - 1)}`);
    offset += maxLen - 1;
  }
  return chunks.join("\r\n");
}

export function formatIcsDate(isoDate: string): string {
  return isoDate.replace(/-/g, "");
}

export function formatIcsUtcTimestamp(date: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    `${date.getUTCFullYear()}` +
    `${pad(date.getUTCMonth() + 1)}` +
    `${pad(date.getUTCDate())}T` +
    `${pad(date.getUTCHours())}` +
    `${pad(date.getUTCMinutes())}` +
    `${pad(date.getUTCSeconds())}Z`
  );
}

function formatAmountText(subscription: Subscription): string {
  const meta = CURRENCY_META[subscription.currency];
  return `${subscription.currency} ${subscription.amount.toFixed(meta.decimals)}`;
}

/**
 * Generates an RFC 5545 .ics calendar string for a subscription renewal or trial conversion,
 * including an offline VALARM triggered `reminderDaysBefore` days prior.
 */
export function generateSubscriptionIcs(
  subscription: Subscription,
  options: IcsOptions = {},
): string {
  const now = options.now ?? new Date();
  const prodId = options.prodId ?? "-//SubGuard//Subscription Reminder//EN";

  const startDate = formatIcsDate(subscription.nextRenewalDate);
  const endDate = formatIcsDate(addCalendarDays(subscription.nextRenewalDate, 1));
  const amountText = formatAmountText(subscription);

  const eventLabel = subscription.isFreeTrial
    ? `[Free Trial Ends] ${subscription.name} (${amountText})`
    : `[Renewal] ${subscription.name} (${amountText})`;

  const descriptionParts = [
    subscription.isFreeTrial
      ? `Free trial ends for ${subscription.name}.`
      : `Subscription renewal for ${subscription.name}.`,
    `Amount: ${amountText} (${subscription.billingCycle})`,
  ];

  if (isValidHttpUrl(subscription.cancelUrl)) {
    descriptionParts.push(`Cancel link: ${subscription.cancelUrl}`);
  }
  if (subscription.notes.trim()) {
    descriptionParts.push(`Notes: ${subscription.notes.trim()}`);
  }

  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    `PRODID:${prodId}`,
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:subguard-${subscription.id}@subguard.app`,
    `DTSTAMP:${formatIcsUtcTimestamp(now)}`,
    `DTSTART;VALUE=DATE:${startDate}`,
    `DTEND;VALUE=DATE:${endDate}`,
    `SUMMARY:${escapeIcsText(eventLabel)}`,
    `DESCRIPTION:${escapeIcsText(descriptionParts.join("\n"))}`,
  ];

  if (isValidHttpUrl(subscription.cancelUrl)) {
    lines.push(`URL:${subscription.cancelUrl}`);
  }

  lines.push(
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    `DESCRIPTION:${escapeIcsText(`SubGuard alert: ${eventLabel}`)}`,
    `TRIGGER:-P${subscription.reminderDaysBefore}D`,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  );

  return `${lines.map(foldIcsLine).join("\r\n")}\r\n`;
}

export function getIcsFilename(subscription: Subscription): string {
  const slug = subscription.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  const safeSlug = slug || "subscription";
  return `${safeSlug}-reminder.ics`;
}

export function downloadSubscriptionIcs(subscription: Subscription): void {
  if (typeof window === "undefined") {
    return;
  }
  const content = generateSubscriptionIcs(subscription);
  const blob = new Blob([content], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = getIcsFilename(subscription);
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
