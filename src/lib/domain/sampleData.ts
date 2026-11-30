import { addCalendarDays, addCalendarMonths, getTodayIsoDate } from "./dates";
import type { CreateSubscriptionInput, CreateWarrantyInput, CurrencyCode } from "./types";

export function buildSampleSubscriptions(
  preferredCurrency: CurrencyCode = "USD",
  referenceDate: string = getTodayIsoDate(),
): CreateSubscriptionInput[] {
  return [
    {
      name: "Claude Pro",
      category: "ai",
      amount: 20,
      currency: preferredCurrency,
      billingCycle: "monthly",
      isFreeTrial: true,
      nextRenewalDate: addCalendarDays(referenceDate, 1),
      reminderDaysBefore: 2,
      cancelUrl: "https://claude.ai/settings/billing",
      notes: "14-day Pro trial — decide before conversion.",
      status: "active",
    },
    {
      name: "Netflix",
      category: "streaming",
      amount: 15.49,
      currency: preferredCurrency,
      billingCycle: "monthly",
      isFreeTrial: false,
      nextRenewalDate: addCalendarDays(referenceDate, 4),
      reminderDaysBefore: 2,
      cancelUrl: "https://www.netflix.com/cancelplan",
      notes: "Standard HD plan",
      status: "active",
    },
    {
      name: "Spotify Premium",
      category: "streaming",
      amount: 11.99,
      currency: preferredCurrency,
      billingCycle: "monthly",
      isFreeTrial: false,
      nextRenewalDate: addCalendarDays(referenceDate, 15),
      reminderDaysBefore: 3,
      cancelUrl: "https://www.spotify.com/account/subscription/",
      notes: "",
      status: "active",
    },
    {
      name: "Microsoft 365",
      category: "productivity",
      amount: 99.99,
      currency: preferredCurrency,
      billingCycle: "yearly",
      isFreeTrial: false,
      nextRenewalDate: addCalendarDays(referenceDate, 62),
      reminderDaysBefore: 7,
      cancelUrl: "https://account.microsoft.com/services/",
      notes: "Family annual plan",
      status: "active",
    },
  ];
}

export function buildSampleWarranties(
  preferredCurrency: CurrencyCode = "USD",
  referenceDate: string = getTodayIsoDate(),
): CreateWarrantyInput[] {
  // Purchase ~11.6 months ago with 12-month warranty so expiry falls inside the 14-day claim window
  const expiringPurchaseDate = addCalendarDays(addCalendarMonths(referenceDate, -12), 10);
  const activePurchaseDate = addCalendarMonths(referenceDate, -3);

  return [
    {
      productName: 'MacBook Pro 14"',
      retailer: "Apple Store",
      purchaseDate: expiringPurchaseDate,
      warrantyMonths: 12,
      price: 1999,
      currency: preferredCurrency,
      serialNumber: "C02YW0X8LVDQ",
      notes: "Check battery & USB-C ports before coverage ends.",
    },
    {
      productName: "Sony WH-1000XM5 Headphones",
      retailer: "Amazon",
      purchaseDate: activePurchaseDate,
      warrantyMonths: 24,
      price: 348,
      currency: preferredCurrency,
      serialNumber: "SN-XM5-88412",
      notes: "Includes 2-year manufacturer warranty.",
    },
  ];
}
