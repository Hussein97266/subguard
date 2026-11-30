import { describe, expect, it } from "vitest";
import {
  calculateBurnRateByCurrency,
  getBurnRateOverview,
  getUpcomingSubscriptions,
  normalizeToAnnual,
  normalizeToMonthly,
} from "@/lib/domain/burnRate";
import type { Subscription } from "@/lib/domain/types";

function makeSub(overrides: Partial<Subscription> = {}): Subscription {
  return {
    id: crypto.randomUUID(),
    name: "Test Service",
    category: "streaming",
    amount: 10,
    currency: "USD",
    billingCycle: "monthly",
    isFreeTrial: false,
    nextRenewalDate: "2026-12-05",
    reminderDaysBefore: 2,
    cancelUrl: "https://example.com/cancel",
    notes: "",
    status: "active",
    lastRemindedForDate: null,
    createdAt: "2026-11-01T00:00:00.000Z",
    updatedAt: "2026-11-01T00:00:00.000Z",
    ...overrides,
  };
}

describe("burnRate calculations", () => {
  it("normalizes all billing cycles cleanly", () => {
    expect(normalizeToMonthly(10, "monthly")).toBe(10);
    expect(normalizeToAnnual(10, "monthly")).toBe(120);

    expect(normalizeToMonthly(120, "yearly")).toBe(10);
    expect(normalizeToAnnual(120, "yearly")).toBe(120);

    expect(normalizeToMonthly(30, "quarterly")).toBe(10);
    expect(normalizeToAnnual(30, "quarterly")).toBe(120);

    expect(normalizeToAnnual(10, "weekly")).toBe(520);
    expect(normalizeToMonthly(10, "weekly")).toBeCloseTo(520 / 12, 6);
  });

  it("groups spend strictly per currency and prioritizes preferred currency", () => {
    const subs: Subscription[] = [
      makeSub({ name: "Netflix", amount: 15.49, currency: "USD", billingCycle: "monthly" }),
      makeSub({ name: "iCloud", amount: 120, currency: "EUR", billingCycle: "yearly" }),
      makeSub({ name: "Anime", amount: 1500, currency: "JPY", billingCycle: "monthly" }),
      makeSub({ name: "Prime", amount: 30, currency: "EUR", billingCycle: "quarterly" }),
    ];

    const summaries = calculateBurnRateByCurrency(subs, "EUR");
    expect(summaries).toHaveLength(3);
    expect(summaries[0].currency).toBe("EUR");
    expect(summaries[0].monthlySpend).toBe(20); // 120/12 + 30/3
    expect(summaries[0].annualizedSpend).toBe(240);

    const usd = summaries.find((s) => s.currency === "USD")!;
    expect(usd.monthlySpend).toBe(15.49);
    expect(usd.annualizedSpend).toBe(185.88);

    const jpy = summaries.find((s) => s.currency === "JPY")!;
    expect(jpy.monthlySpend).toBe(1500);
    expect(jpy.annualizedSpend).toBe(18000);
  });

  it("separates active paid spend from free-trial exposure and ignores paused/canceled", () => {
    const subs: Subscription[] = [
      makeSub({ name: "Spotify", amount: 12, isFreeTrial: false, status: "active" }),
      makeSub({ name: "Claude Pro Trial", amount: 20, isFreeTrial: true, status: "active" }),
      makeSub({ name: "Gym", amount: 50, isFreeTrial: false, status: "paused" }),
      makeSub({ name: "Old App", amount: 99, isFreeTrial: false, status: "canceled" }),
    ];

    const overview = getBurnRateOverview(subs, "USD");
    expect(overview.primary.monthlySpend).toBe(12);
    expect(overview.primary.annualizedSpend).toBe(144);
    expect(overview.primary.trialMonthlyAtRisk).toBe(20);
    expect(overview.primary.trialAnnualAtRisk).toBe(240);
    expect(overview.totalActivePaidCount).toBe(1);
    expect(overview.totalActiveTrialCount).toBe(1);
    expect(overview.totalActiveCount).toBe(2);
    expect(overview.totalPausedCount).toBe(1);
    expect(overview.totalCanceledCount).toBe(1);
  });

  it("returns active subscriptions upcoming within 7 days sorted by urgency", () => {
    const ref = "2026-11-29";
    const subs: Subscription[] = [
      makeSub({ name: "Day 8 (Too Far)", nextRenewalDate: "2026-12-07" }),
      makeSub({ name: "Yesterday", nextRenewalDate: "2026-11-28" }),
      makeSub({ name: "Paused Due", nextRenewalDate: "2026-11-30", status: "paused" }),
      makeSub({ name: "Paid Tomorrow", nextRenewalDate: "2026-11-30", amount: 25, isFreeTrial: false }),
      makeSub({ name: "Trial Tomorrow", nextRenewalDate: "2026-11-30", amount: 15, isFreeTrial: true }),
      makeSub({ name: "Due Today", nextRenewalDate: "2026-11-29", amount: 10 }),
      makeSub({ name: "Day 7 Edge", nextRenewalDate: "2026-12-06", amount: 9 }),
    ];

    const upcoming = getUpcomingSubscriptions(subs, 7, ref);
    expect(upcoming.map((u) => [u.subscription.name, u.daysRemaining])).toEqual([
      ["Due Today", 0],
      ["Trial Tomorrow", 1],
      ["Paid Tomorrow", 1],
      ["Day 7 Edge", 7],
    ]);
  });
});
