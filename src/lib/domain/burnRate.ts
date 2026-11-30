import {
  CURRENCY_META,
  type BillingCycle,
  type CurrencyCode,
  type Subscription,
} from "./types";
import { diffCalendarDays, getTodayIsoDate, isValidIsoDate } from "./dates";

export interface CurrencyBurnSummary {
  currency: CurrencyCode;
  monthlySpend: number;
  annualizedSpend: number;
  trialMonthlyAtRisk: number;
  trialAnnualAtRisk: number;
  activePaidCount: number;
  activeTrialCount: number;
  pausedCount: number;
  canceledCount: number;
}

export interface BurnRateOverview {
  currencies: CurrencyBurnSummary[];
  primary: CurrencyBurnSummary;
  totalActiveCount: number;
  totalActivePaidCount: number;
  totalActiveTrialCount: number;
  totalPausedCount: number;
  totalCanceledCount: number;
}

export interface UpcomingSubscriptionItem {
  subscription: Subscription;
  daysRemaining: number;
}

const WEEKS_PER_YEAR = 52;
const MONTHS_PER_YEAR = 12;

export function normalizeToMonthly(amount: number, cycle: BillingCycle): number {
  const safeAmount = Number.isFinite(amount) && amount > 0 ? amount : 0;
  switch (cycle) {
    case "weekly":
      return (safeAmount * WEEKS_PER_YEAR) / MONTHS_PER_YEAR;
    case "monthly":
      return safeAmount;
    case "quarterly":
      return safeAmount / 3;
    case "yearly":
      return safeAmount / MONTHS_PER_YEAR;
  }
}

export function normalizeToAnnual(amount: number, cycle: BillingCycle): number {
  const safeAmount = Number.isFinite(amount) && amount > 0 ? amount : 0;
  switch (cycle) {
    case "weekly":
      return safeAmount * WEEKS_PER_YEAR;
    case "monthly":
      return safeAmount * MONTHS_PER_YEAR;
    case "quarterly":
      return safeAmount * 4;
    case "yearly":
      return safeAmount;
  }
}

export function roundCurrencyAmount(amount: number, currency: CurrencyCode): number {
  const decimals = CURRENCY_META[currency].decimals;
  const factor = 10 ** decimals;
  return Math.round((amount + Number.EPSILON) * factor) / factor;
}

function createEmptyCurrencySummary(currency: CurrencyCode): CurrencyBurnSummary {
  return {
    currency,
    monthlySpend: 0,
    annualizedSpend: 0,
    trialMonthlyAtRisk: 0,
    trialAnnualAtRisk: 0,
    activePaidCount: 0,
    activeTrialCount: 0,
    pausedCount: 0,
    canceledCount: 0,
  };
}

/**
 * Calculates burn rate grouped strictly per currency so currencies are never mixed.
 * Separates active paid spend from upcoming free-trial conversion spend.
 */
export function calculateBurnRateByCurrency(
  subscriptions: Subscription[],
  preferredCurrency: CurrencyCode = "USD",
): CurrencyBurnSummary[] {
  const buckets = new Map<CurrencyCode, CurrencyBurnSummary>();

  for (const sub of subscriptions) {
    let bucket = buckets.get(sub.currency);
    if (!bucket) {
      bucket = createEmptyCurrencySummary(sub.currency);
      buckets.set(sub.currency, bucket);
    }

    if (sub.status === "paused") {
      bucket.pausedCount += 1;
      continue;
    }

    if (sub.status === "canceled") {
      bucket.canceledCount += 1;
      continue;
    }

    const monthly = normalizeToMonthly(sub.amount, sub.billingCycle);
    const annual = normalizeToAnnual(sub.amount, sub.billingCycle);

    if (sub.isFreeTrial) {
      bucket.activeTrialCount += 1;
      bucket.trialMonthlyAtRisk += monthly;
      bucket.trialAnnualAtRisk += annual;
    } else {
      bucket.activePaidCount += 1;
      bucket.monthlySpend += monthly;
      bucket.annualizedSpend += annual;
    }
  }

  const summaries = Array.from(buckets.values()).map((summary) => ({
    ...summary,
    monthlySpend: roundCurrencyAmount(summary.monthlySpend, summary.currency),
    annualizedSpend: roundCurrencyAmount(summary.annualizedSpend, summary.currency),
    trialMonthlyAtRisk: roundCurrencyAmount(summary.trialMonthlyAtRisk, summary.currency),
    trialAnnualAtRisk: roundCurrencyAmount(summary.trialAnnualAtRisk, summary.currency),
  }));

  summaries.sort((a, b) => {
    if (a.currency === preferredCurrency && b.currency !== preferredCurrency) return -1;
    if (b.currency === preferredCurrency && a.currency !== preferredCurrency) return 1;
    return b.monthlySpend - a.monthlySpend || a.currency.localeCompare(b.currency);
  });

  return summaries;
}

export function getBurnRateOverview(
  subscriptions: Subscription[],
  preferredCurrency: CurrencyCode = "USD",
): BurnRateOverview {
  const currencies = calculateBurnRateByCurrency(subscriptions, preferredCurrency);
  const primary =
    currencies.find((item) => item.currency === preferredCurrency) ??
    currencies[0] ??
    createEmptyCurrencySummary(preferredCurrency);

  let totalActivePaidCount = 0;
  let totalActiveTrialCount = 0;
  let totalPausedCount = 0;
  let totalCanceledCount = 0;

  for (const sub of subscriptions) {
    if (sub.status === "paused") {
      totalPausedCount += 1;
    } else if (sub.status === "canceled") {
      totalCanceledCount += 1;
    } else if (sub.isFreeTrial) {
      totalActiveTrialCount += 1;
    } else {
      totalActivePaidCount += 1;
    }
  }

  return {
    currencies,
    primary,
    totalActiveCount: totalActivePaidCount + totalActiveTrialCount,
    totalActivePaidCount,
    totalActiveTrialCount,
    totalPausedCount,
    totalCanceledCount,
  };
}

/**
 * Returns active subscriptions and free trials renewing within `withinDays` (inclusive),
 * sorted by urgency (soonest first, trials prioritized on ties).
 */
export function getUpcomingSubscriptions(
  subscriptions: Subscription[],
  withinDays = 7,
  referenceDate: string = getTodayIsoDate(),
): UpcomingSubscriptionItem[] {
  const upcoming: UpcomingSubscriptionItem[] = [];

  for (const subscription of subscriptions) {
    if (subscription.status !== "active" || !isValidIsoDate(subscription.nextRenewalDate)) {
      continue;
    }
    const daysRemaining = diffCalendarDays(referenceDate, subscription.nextRenewalDate);
    if (daysRemaining >= 0 && daysRemaining <= withinDays) {
      upcoming.push({ subscription, daysRemaining });
    }
  }

  upcoming.sort((a, b) => {
    if (a.daysRemaining !== b.daysRemaining) {
      return a.daysRemaining - b.daysRemaining;
    }
    if (a.subscription.isFreeTrial !== b.subscription.isFreeTrial) {
      return a.subscription.isFreeTrial ? -1 : 1;
    }
    return b.subscription.amount - a.subscription.amount;
  });

  return upcoming;
}
