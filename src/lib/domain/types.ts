export const SUPPORTED_CURRENCIES = [
  "USD",
  "EUR",
  "GBP",
  "CAD",
  "AUD",
  "SAR",
  "AED",
  "JPY",
] as const;

export type CurrencyCode = (typeof SUPPORTED_CURRENCIES)[number];

export interface CurrencyMetadata {
  code: CurrencyCode;
  symbol: string;
  decimals: number;
  nameEn: string;
  nameAr: string;
}

export const CURRENCY_META: Record<CurrencyCode, CurrencyMetadata> = {
  USD: { code: "USD", symbol: "$", decimals: 2, nameEn: "US Dollar", nameAr: "دولار أمريكي" },
  EUR: { code: "EUR", symbol: "€", decimals: 2, nameEn: "Euro", nameAr: "يورو" },
  GBP: { code: "GBP", symbol: "£", decimals: 2, nameEn: "British Pound", nameAr: "جنيه إسترليني" },
  CAD: { code: "CAD", symbol: "CA$", decimals: 2, nameEn: "Canadian Dollar", nameAr: "دولار كندي" },
  AUD: { code: "AUD", symbol: "A$", decimals: 2, nameEn: "Australian Dollar", nameAr: "دولار أسترالي" },
  SAR: { code: "SAR", symbol: "SAR", decimals: 2, nameEn: "Saudi Riyal", nameAr: "ريال سعودي" },
  AED: { code: "AED", symbol: "AED", decimals: 2, nameEn: "UAE Dirham", nameAr: "درهم إماراتي" },
  JPY: { code: "JPY", symbol: "¥", decimals: 0, nameEn: "Japanese Yen", nameAr: "ين ياباني" },
};

export const BILLING_CYCLES = ["weekly", "monthly", "quarterly", "yearly"] as const;
export type BillingCycle = (typeof BILLING_CYCLES)[number];

export const SUBSCRIPTION_STATUSES = ["active", "paused", "canceled"] as const;
export type SubscriptionStatus = (typeof SUBSCRIPTION_STATUSES)[number];

export const SUBSCRIPTION_CATEGORIES = [
  "streaming",
  "ai",
  "productivity",
  "cloud",
  "gaming",
  "security",
  "shopping",
  "fitness",
  "other",
] as const;
export type SubscriptionCategory = (typeof SUBSCRIPTION_CATEGORIES)[number];

export const REMINDER_LEAD_DAYS = [2, 3, 7] as const;
export type ReminderLeadDays = (typeof REMINDER_LEAD_DAYS)[number];

export const WARRANTY_STATUSES = ["active", "expiring_soon", "expired"] as const;
export type WarrantyStatus = (typeof WARRANTY_STATUSES)[number];

export const PLAN_TIERS = ["free", "pro"] as const;
export type PlanTier = (typeof PLAN_TIERS)[number];

export const SUPPORTED_LOCALES = ["en", "ar"] as const;
export type LocaleCode = (typeof SUPPORTED_LOCALES)[number];

export const THEME_MODES = ["light", "dark", "system"] as const;
export type ThemeMode = (typeof THEME_MODES)[number];

export interface Subscription {
  id: string;
  name: string;
  category: SubscriptionCategory;
  amount: number;
  currency: CurrencyCode;
  billingCycle: BillingCycle;
  isFreeTrial: boolean;
  nextRenewalDate: string; // YYYY-MM-DD
  reminderDaysBefore: ReminderLeadDays;
  cancelUrl: string | null;
  notes: string;
  status: SubscriptionStatus;
  lastRemindedForDate: string | null; // YYYY-MM-DD
  createdAt: string;
  updatedAt: string;
}

export interface CreateSubscriptionInput {
  id?: string;
  name: string;
  category: SubscriptionCategory;
  amount: number;
  currency: CurrencyCode;
  billingCycle: BillingCycle;
  isFreeTrial: boolean;
  nextRenewalDate: string;
  reminderDaysBefore: ReminderLeadDays;
  cancelUrl?: string | null;
  notes?: string;
  status?: SubscriptionStatus;
}

export type UpdateSubscriptionInput = Partial<Omit<CreateSubscriptionInput, "id">> & {
  lastRemindedForDate?: string | null;
};

export interface Warranty {
  id: string;
  productName: string;
  retailer: string;
  purchaseDate: string; // YYYY-MM-DD
  warrantyMonths: number;
  expiryDate: string; // YYYY-MM-DD
  price: number | null;
  currency: CurrencyCode;
  serialNumber: string;
  receiptPath: string | null;
  localReceiptKey: string | null;
  notes: string;
  lastRemindedForDate: string | null; // YYYY-MM-DD
  createdAt: string;
  updatedAt: string;
}

export interface CreateWarrantyInput {
  id?: string;
  productName: string;
  retailer?: string;
  purchaseDate: string;
  warrantyMonths: number;
  price?: number | null;
  currency: CurrencyCode;
  serialNumber?: string;
  notes?: string;
}

export type UpdateWarrantyInput = Partial<Omit<CreateWarrantyInput, "id">> & {
  receiptPath?: string | null;
  localReceiptKey?: string | null;
  lastRemindedForDate?: string | null;
};

export interface UserPreferences {
  defaultCurrency: CurrencyCode;
  emailRemindersEnabled: boolean;
  locale: LocaleCode;
  theme: ThemeMode;
  planTier: PlanTier;
  guestBannerDismissed?: boolean;
}

export interface ServiceTemplate {
  id: string;
  name: string;
  category: SubscriptionCategory;
  defaultAmount: number;
  defaultCurrency: CurrencyCode;
  defaultCycle: BillingCycle;
  cancelUrl: string;
  brandColor: string;
  monogram: string;
}
