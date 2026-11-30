import { describe, expect, it } from "vitest";
import { buildJsonBackup, buildUnifiedCsv, escapeCsvCell } from "@/lib/domain/exportData";
import type { Subscription, Warranty } from "@/lib/domain/types";
import { DEFAULT_USER_PREFERENCES } from "@/lib/storage/repository";

const sub: Subscription = {
  id: "sub-1",
  name: 'Netflix, "4K"',
  category: "streaming",
  amount: 15.49,
  currency: "USD",
  billingCycle: "monthly",
  isFreeTrial: false,
  nextRenewalDate: "2026-12-05",
  reminderDaysBefore: 2,
  cancelUrl: "https://www.netflix.com/cancelplan",
  notes: "Line 1\nLine 2",
  status: "active",
  lastRemindedForDate: null,
  createdAt: "2026-11-29T00:00:00.000Z",
  updatedAt: "2026-11-29T00:00:00.000Z",
};

const warranty: Warranty = {
  id: "war-1",
  productName: "شاشة سامسونج ذكية",
  retailer: "جرير",
  purchaseDate: "2026-10-01",
  warrantyMonths: 24,
  expiryDate: "2028-10-01",
  price: 2500,
  currency: "SAR",
  serialNumber: "SAM-7788",
  receiptPath: null,
  localReceiptKey: "receipt:war-1",
  notes: "ضمان سنتين",
  lastRemindedForDate: null,
  createdAt: "2026-11-29T00:00:00.000Z",
  updatedAt: "2026-11-29T00:00:00.000Z",
};

describe("exportData", () => {
  it("escapes CSV cells per RFC 4180", () => {
    expect(escapeCsvCell('Hello, "World"')).toBe('"Hello, ""World"""');
    expect(escapeCsvCell("plain")).toBe("plain");
    expect(escapeCsvCell(null)).toBe("");
  });

  it("prefixes unified CSV with UTF-8 BOM and preserves Arabic text and subscriptions/warranties", () => {
    const csv = buildUnifiedCsv([sub], [warranty], "2026-11-29");
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain('"Netflix, ""4K"""');
    expect(csv).toContain('"Line 1\nLine 2"');
    expect(csv).toContain("شاشة سامسونج ذكية");
    expect(csv).toContain("SAR");
    expect(csv).toContain("24 months");
    expect(csv).toContain("true"); // has_receipt for localReceiptKey
  });

  it("builds structured JSON backup", () => {
    const raw = buildJsonBackup(
      [sub],
      [warranty],
      DEFAULT_USER_PREFERENCES,
      new Date("2026-11-29T12:00:00.000Z"),
    );
    const parsed = JSON.parse(raw) as {
      app: string;
      version: number;
      exportedAt: string;
      subscriptions: Subscription[];
      warranties: Warranty[];
    };
    expect(parsed.app).toBe("SubGuard");
    expect(parsed.version).toBe(1);
    expect(parsed.exportedAt).toBe("2026-11-29T12:00:00.000Z");
    expect(parsed.subscriptions).toHaveLength(1);
    expect(parsed.warranties).toHaveLength(1);
  });
});
