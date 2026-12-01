import type {
  BillingCycle,
  LocaleCode,
  SubscriptionCategory,
  SubscriptionStatus,
  WarrantyStatus,
} from "../domain/types";

export interface TranslationDictionary {
  meta: {
    locale: LocaleCode;
    dir: "ltr" | "rtl";
    appName: string;
    tagline: string;
  };
  nav: {
    dashboard: string;
    subscriptions: string;
    warranties: string;
    settings: string;
    primaryNav: string;
    mobileNav: string;
  };
  guestBanner: {
    title: string;
    cta: string;
    dismiss: string;
    localDevHint: string;
    migrating: string;
    migratedSuccess: string;
    syncFailed: string;
    retrySync: string;
    ariaLabel: string;
    migrationFailedFallback: string;
  };
  common: {
    save: string;
    cancel: string;
    edit: string;
    delete: string;
    confirmDelete: string;
    close: string;
    add: string;
    search: string;
    all: string;
    notes: string;
    currency: string;
    optional: string;
    loading: string;
    today: string;
    tomorrow: string;
    inDays: string;
    daysLeft: string;
    expiredAgo: string;
    lightMode: string;
    darkMode: string;
    systemMode: string;
    language: string;
    loadSampleData: string;
    clearAllData: string;
    zoomIn: string;
    zoomOut: string;
    resetZoom: string;
    download: string;
    perMonthShort: string;
    daysShort: string;
  };
  dashboard: {
    title: string;
    subtitle: string;
    summaryAriaLabel: string;
    monthlySpend: string;
    annualizedSpend: string;
    activeSubscriptions: string;
    activeWarranties: string;
    freeTrialsAtRisk: string;
    trialExposureMonthly: string;
    noTrialExposure: string;
    otherCurrencies: string;
    urgentTitle: string;
    urgentSubtitle: string;
    urgentEmpty: string;
    cancelNow: string;
    quickAddSubscription: string;
    quickAddWarranty: string;
    emptyWelcomeTitle: string;
    emptyWelcomeBody: string;
    noSubscriptionsYet: string;
    noWarrantiesYet: string;
    expiringWarrantiesTitle: string;
    viewAllWarranties: string;
  };
  subscriptions: {
    title: string;
    subtitle: string;
    addCustom: string;
    fromTemplates: string;
    templatesTitle: string;
    templatesSubtitle: string;
    searchTemplatesPlaceholder: string;
    noTemplatesMatch: string;
    searchPlaceholder: string;
    freeTrialBadge: string;
    addToCalendar: string;
    cancelNow: string;
    openCancelPage: string;
    markCanceled: string;
    markPaused: string;
    markActive: string;
    confirmCancelTitle: string;
    confirmCancelBody: string;
    noCancelUrlNote: string;
    emptyTitle: string;
    emptyBody: string;
    editTitle: string;
    createTitle: string;
    normalizedMonthly: string;
    fields: {
      serviceName: string;
      serviceNamePlaceholder: string;
      category: string;
      amount: string;
      currency: string;
      billingCycle: string;
      isFreeTrial: string;
      nextRenewalDate: string;
      trialEndDate: string;
      reminderLeadDays: string;
      cancelUrl: string;
      cancelUrlPlaceholder: string;
      status: string;
      notes: string;
    };
    validation: {
      nameRequired: string;
      amountInvalid: string;
      cancelUrlInvalid: string;
      saveFailed: string;
    };
    cycles: Record<BillingCycle, string>;
    statuses: Record<SubscriptionStatus, string>;
    categories: Record<SubscriptionCategory, string>;
    filters: {
      all: string;
      active: string;
      trials: string;
      paused: string;
      canceled: string;
    };
  };
  warranties: {
    title: string;
    subtitle: string;
    addWarranty: string;
    editTitle: string;
    createTitle: string;
    emptyTitle: string;
    emptyBody: string;
    uploadReceipt: string;
    replaceReceipt: string;
    removeReceipt: string;
    viewReceipt: string;
    compressingReceipt: string;
    receiptReady: string;
    receiptError: string;
    receiptHint: string;
    coverageRemaining: string;
    expiresOn: string;
    purchasedOn: string;
    monthsSuffix: string;
    monthsShort: string;
    claimWindowBadge: string;
    serialLabel: string;
    receiptPreviewAlt: string;
    fields: {
      productName: string;
      productNamePlaceholder: string;
      retailer: string;
      retailerPlaceholder: string;
      purchaseDate: string;
      warrantyMonths: string;
      price: string;
      currency: string;
      serialNumber: string;
      notes: string;
    };
    validation: {
      productNameRequired: string;
      monthsInvalid: string;
      priceInvalid: string;
      saveFailed: string;
    };
    statuses: Record<WarrantyStatus, string>;
  };
  settings: {
    title: string;
    subtitle: string;
    accountSection: string;
    modeGuest: string;
    modeCloud: string;
    modeLocalDev: string;
    modeGuestDesc: string;
    modeCloudDesc: string;
    modeLocalDevDesc: string;
    signedInAs: string;
    signInBtn: string;
    signOutBtn: string;
    preferencesSection: string;
    themeLabel: string;
    languageLabel: string;
    languageEnglishBtn: string;
    languageArabicBtn: string;
    defaultCurrencyLabel: string;
    emailAlertsLabel: string;
    emailAlertsDesc: string;
    exportSection: string;
    exportDesc: string;
    exportJsonBtn: string;
    exportCsvBtn: string;
    emailAlertsSignInHint: string;
    dataUtilitiesSection: string;
    dataUtilitiesDesc: string;
  };
  auth: {
    title: string;
    subtitle: string;
    googleBtn: string;
    orDivider: string;
    emailLabel: string;
    emailPlaceholder: string;
    magicLinkBtn: string;
    magicLinkSent: string;
    unavailableTitle: string;
    unavailableDesc: string;
    googleFailed: string;
    magicLinkFailed: string;
    supabaseUnavailable: string;
  };
}
