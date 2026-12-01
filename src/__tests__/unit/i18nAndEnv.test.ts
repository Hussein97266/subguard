import { afterEach, describe, expect, it } from "vitest";
import {
  getAppUrl,
  getCronSecret,
  getGmailSmtpConfig,
  getSupabasePublicConfig,
  getSupabaseServiceRoleConfig,
  isGmailSmtpConfigured,
  isSupabaseConfigured,
} from "@/lib/env";
import {
  formatCountdownLabel,
  formatCurrencyAmount,
  formatDaysLeftLabel,
  formatIsoDateDisplay,
  formatShortDaysLabel,
  getDictionary,
} from "@/lib/i18n";

describe("i18n and env helpers", () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it("provides complete EN (LTR) and AR (RTL) dictionaries and formatters", () => {
    const enDict = getDictionary("en");
    const arDict = getDictionary("ar");

    expect(enDict.meta.dir).toBe("ltr");
    expect(arDict.meta.dir).toBe("rtl");
    expect(arDict.nav.warranties).toBeTruthy();

    expect(formatCurrencyAmount(15.49, "USD", "en")).toContain("15.49");
    expect(formatCurrencyAmount(1500, "JPY", "en")).not.toContain(".00");
    expect(formatIsoDateDisplay("2026-12-01", "en")).toContain("2026");

    expect(formatCountdownLabel(0, "en")).toBe("Today");
    expect(formatCountdownLabel(1, "en")).toBe("Tomorrow");
    expect(formatCountdownLabel(5, "en")).toBe("In 5 days");

    expect(formatCountdownLabel(0, "ar")).toBe("اليوم");
    expect(formatCountdownLabel(1, "ar")).toBe("غداً");
    expect(formatCountdownLabel(2, "ar")).toBe("خلال يومين");
    expect(formatCountdownLabel(5, "ar")).toBe("خلال 5 أيام");

    expect(formatShortDaysLabel(2, "en")).toBe("2d");
    expect(formatShortDaysLabel(2, "ar")).toBe("يومان");
    expect(formatShortDaysLabel(7, "ar")).toBe("7 أيام");

    expect(formatDaysLeftLabel(5, "en")).toBe("5d left");
    expect(formatDaysLeftLabel(-2, "en")).toBe("Expired 2d ago");
    expect(formatDaysLeftLabel(2, "ar")).toBe("متبقي يومان");
    expect(formatDaysLeftLabel(5, "ar")).toBe("متبقي 5 أيام");
    expect(formatDaysLeftLabel(-3, "ar")).toBe("منتهي منذ 3 أيام");

    expect(arDict.subscriptions.validation.nameRequired).toBeTruthy();
    expect(arDict.warranties.validation.productNameRequired).toBeTruthy();
    expect(arDict.settings.dataUtilitiesSection).toBeTruthy();
    expect(arDict.auth.googleFailed).toBeTruthy();
  });

  it("falls back gracefully when Supabase/Gmail SMTP env vars are missing or invalid", () => {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    delete process.env.GMAIL_USER;
    delete process.env.GMAIL_APP_PASSWORD;
    delete process.env.CRON_SECRET;

    expect(isSupabaseConfigured()).toBe(false);
    expect(getSupabasePublicConfig()).toBeNull();
    expect(getSupabaseServiceRoleConfig()).toBeNull();
    expect(isGmailSmtpConfigured()).toBe(false);
    expect(getGmailSmtpConfig()).toBeNull();
    expect(getCronSecret()).toBeNull();
    expect(getAppUrl()).toBe("http://localhost:3000");

    process.env.GMAIL_USER = "alerts@gmail.com";
    expect(getGmailSmtpConfig()).toBeNull();

    process.env.GMAIL_APP_PASSWORD = "abcd efgh ijkl mnop";
    expect(isGmailSmtpConfigured()).toBe(true);
    expect(getGmailSmtpConfig()).toEqual({
      user: "alerts@gmail.com",
      appPassword: "abcd efgh ijkl mnop",
      fromEmail: "SubGuard <alerts@gmail.com>",
    });

    process.env.NEXT_PUBLIC_SUPABASE_URL = "not-a-valid-url";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon";
    expect(getSupabasePublicConfig()).toBeNull();
  });
});
