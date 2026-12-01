import type { SupabaseClient } from "@supabase/supabase-js";
import nodemailer from "nodemailer";
import { describe, expect, it, vi } from "vitest";
import {
  buildEnabledProfileMap,
  createGmailSmtpSender,
  executeReminderRun,
  findDueSubscriptions,
  findDueWarranties,
  resolveLocaleFromUserMetadata,
  verifyCronAuthorization,
  type EmailSender,
} from "@/lib/email/reminderEngine";
import {
  REMINDER_FOOTER_NOTE_AR,
  buildSubscriptionReminderEmail,
  buildWarrantyReminderEmail,
} from "@/lib/email/templates";
import type {
  ProfileRow,
  SubscriptionRow,
  WarrantyRow,
} from "@/lib/storage/cloudStorage";

const baseProfile: ProfileRow = {
  id: "u1",
  email: "user@example.com",
  default_currency: "USD",
  email_reminders_enabled: true,
  plan_tier: "free",
  created_at: "2026-11-01T00:00:00Z",
};

const makeSubRow = (overrides: Partial<SubscriptionRow> = {}): SubscriptionRow => ({
  id: "sub-1",
  user_id: "u1",
  name: "Claude Pro",
  category: "ai",
  amount: 20,
  currency: "USD",
  billing_cycle: "monthly",
  is_free_trial: true,
  next_renewal_date: "2026-12-01",
  reminder_days_before: 2,
  cancel_url: "https://claude.ai/settings/billing",
  notes: "",
  status: "active",
  last_reminded_for_date: null,
  created_at: "2026-11-01T00:00:00Z",
  updated_at: "2026-11-01T00:00:00Z",
  ...overrides,
});

const makeWarrantyRow = (overrides: Partial<WarrantyRow> = {}): WarrantyRow => ({
  id: "war-1",
  user_id: "u1",
  product_name: 'MacBook Pro 14"',
  retailer: "Apple",
  purchase_date: "2025-12-13",
  warranty_months: 12,
  expiry_date: "2026-12-13",
  price: 1999,
  currency: "USD",
  serial_number: "C02XYZ",
  receipt_path: null,
  notes: "",
  last_reminded_for_date: null,
  created_at: "2026-11-01T00:00:00Z",
  updated_at: "2026-11-01T00:00:00Z",
  ...overrides,
});

describe("reminderEngine and Gmail SMTP sender", () => {
  it("verifies bearer cron secret with constant-time check", () => {
    expect(verifyCronAuthorization("Bearer super-secret", "super-secret")).toBe(true);
    expect(verifyCronAuthorization("Bearer wrong-secret", "super-secret")).toBe(false);
    expect(verifyCronAuthorization("Basic super-secret", "super-secret")).toBe(false);
    expect(verifyCronAuthorization(null, "super-secret")).toBe(false);
    expect(verifyCronAuthorization("Bearer super-secret", null)).toBe(false);
  });

  it("configures nodemailer for Gmail SMTP port 465 with secure: true and handles send errors", async () => {
    const sendMail = vi
      .fn()
      .mockResolvedValueOnce({ messageId: "msg-1" })
      .mockRejectedValueOnce(new Error("SMTP auth error"));

    const createTransportSpy = vi
      .spyOn(nodemailer, "createTransport")
      .mockReturnValue({ sendMail } as unknown as ReturnType<typeof nodemailer.createTransport>);

    const sender = createGmailSmtpSender({
      user: "alerts@gmail.com",
      appPassword: "app-password-16",
    });

    expect(createTransportSpy).toHaveBeenCalledWith({
      host: "smtp.gmail.com",
      port: 465,
      secure: true,
      auth: {
        user: "alerts@gmail.com",
        pass: "app-password-16",
      },
    });

    const okResult = await sender.send({
      from: "SubGuard <alerts@gmail.com>",
      to: "user@example.com",
      subject: "Test",
      html: "<p>Hi</p>",
      text: "Hi",
    });
    expect(okResult).toEqual({ error: null });
    expect(sendMail).toHaveBeenCalledWith({
      from: "SubGuard <alerts@gmail.com>",
      to: "user@example.com",
      replyTo: "alerts@gmail.com",
      subject: "Test",
      html: "<p>Hi</p>",
      text: "Hi",
    });

    const errResult = await sender.send({
      from: "SubGuard <alerts@gmail.com>",
      to: "user@example.com",
      subject: "Test",
      html: "<p>Hi</p>",
      text: "Hi",
    });
    expect(errResult).toEqual({ error: { message: "SMTP auth error" } });

    createTransportSpy.mockRestore();
  });

  it("matches due subscriptions within reminder_days_before and enforces idempotency", () => {
    const profiles = buildEnabledProfileMap([
      baseProfile,
      { ...baseProfile, id: "u2", email: "disabled@example.com", email_reminders_enabled: false },
    ]);
    const today = "2026-11-29";

    const due = findDueSubscriptions(
      [
        makeSubRow({ id: "due-2d", next_renewal_date: "2026-12-01", reminder_days_before: 2 }),
        makeSubRow({ id: "already-sent", next_renewal_date: "2026-12-01", last_reminded_for_date: "2026-12-01" }),
        makeSubRow({ id: "too-far", next_renewal_date: "2026-12-03", reminder_days_before: 2 }),
        makeSubRow({ id: "custom-7d", next_renewal_date: "2026-12-05", reminder_days_before: 7 }),
        makeSubRow({ id: "paused", status: "paused", next_renewal_date: "2026-11-30" }),
        makeSubRow({ id: "disabled-user", user_id: "u2", next_renewal_date: "2026-11-30" }),
      ],
      profiles,
      today,
    );

    expect(due.map((d) => d.subscription.id)).toEqual(["due-2d", "custom-7d"]);
  });

  it("matches warranties inside the 14-day window and skips already-reminded items", () => {
    const profiles = buildEnabledProfileMap([baseProfile]);
    const today = "2026-11-29";

    const due = findDueWarranties(
      [
        makeWarrantyRow({ id: "at-14d", expiry_date: "2026-12-13" }),
        makeWarrantyRow({ id: "at-15d", expiry_date: "2026-12-14" }),
        makeWarrantyRow({ id: "expired", expiry_date: "2026-11-28" }),
        makeWarrantyRow({ id: "already", expiry_date: "2026-12-05", last_reminded_for_date: "2026-12-05" }),
      ],
      profiles,
      today,
    );

    expect(due.map((d) => [d.warranty.id, d.daysRemaining])).toEqual([["at-14d", 14]]);
  });

  it("dispatches emails and updates last_reminded_for_date only after successful send", async () => {
    const updateCalls: Array<{ table: string; id: string; date: string }> = [];

    const supabase = {
      from: vi.fn((table: string) => {
        if (table === "profiles") {
          return {
            select: vi.fn(() => ({
              eq: vi.fn(async () => ({ data: [baseProfile], error: null })),
            })),
          };
        }
        if (table === "subscriptions") {
          return {
            select: vi.fn(() => ({
              eq: vi.fn(async () => ({
                data: [makeSubRow({ id: "s-ok" }), makeSubRow({ id: "s-fail" })],
                error: null,
              })),
            })),
            update: vi.fn((payload: { last_reminded_for_date: string }) => ({
              eq: vi.fn(async (_col: string, id: string) => {
                updateCalls.push({ table, id, date: payload.last_reminded_for_date });
                return { error: null };
              }),
            })),
          };
        }
        if (table === "warranties") {
          return {
            select: vi.fn(async () => ({
              data: [makeWarrantyRow({ id: "w-ok", expiry_date: "2026-12-10" })],
              error: null,
            })),
            update: vi.fn((payload: { last_reminded_for_date: string }) => ({
              eq: vi.fn(async (_col: string, id: string) => {
                updateCalls.push({ table, id, date: payload.last_reminded_for_date });
                return { error: null };
              }),
            })),
          };
        }
        throw new Error(`Unexpected table ${table}`);
      }),
    } as unknown as SupabaseClient;

    let callIdx = 0;
    const emailSender: EmailSender = {
      send: vi.fn(async () => {
        callIdx += 1;
        if (callIdx === 2) {
          return { error: { message: "SMTP temporary failure" } };
        }
        return { error: null };
      }),
    };

    const summary = await executeReminderRun({
      supabase,
      emailSender,
      fromEmail: "SubGuard <alerts@gmail.com>",
      appUrl: "https://subguard.app",
      todayIso: "2026-11-29",
    });

    expect(summary.matchedSubscriptions).toBe(2);
    expect(summary.sentSubscriptions).toBe(1);
    expect(summary.matchedWarranties).toBe(1);
    expect(summary.sentWarranties).toBe(1);
    expect(summary.errors).toHaveLength(1);
    expect(updateCalls).toEqual([
      { table: "subscriptions", id: "s-ok", date: "2026-12-01" },
      { table: "warranties", id: "w-ok", date: "2026-12-10" },
    ]);
  });

  it("renders anti-spam reminder templates with View in SubGuard CTA, footer note, and HTML escaping", () => {
    const subEmail = buildSubscriptionReminderEmail({
      serviceName: "<script>alert(1)</script>",
      amount: 9.99,
      currency: "USD",
      billingCycle: "monthly",
      targetDate: "2026-12-01",
      daysRemaining: 1,
      isFreeTrial: true,
      cancelUrl: "https://example.com/cancel",
      appUrl: "https://subguard-eta.vercel.app",
    });

    expect(subEmail.html).not.toContain("<script>");
    expect(subEmail.html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(subEmail.html).toContain("SubGuard Reminder");
    expect(subEmail.html).not.toContain("SubGuard Alert");
    expect(subEmail.html).not.toContain("Cancel Now");
    expect(subEmail.html).toContain("View in SubGuard");
    expect(subEmail.html).toContain('href="https://subguard-eta.vercel.app"');
    expect(subEmail.html).toContain(
      "You received this reminder because email notifications are enabled in your SubGuard settings.",
    );
    expect(subEmail.text).toContain("SubGuard Reminder");
    expect(subEmail.text).toContain("View in SubGuard: https://subguard-eta.vercel.app");
    expect(subEmail.text).toContain(
      "You received this reminder because email notifications are enabled in your SubGuard settings.",
    );

    const warEmail = buildWarrantyReminderEmail({
      productName: 'TV "55" <OLED>',
      retailer: "Store & Co",
      purchaseDate: "2025-12-01",
      expiryDate: "2026-12-01",
      daysRemaining: 2,
      price: 1200,
      currency: "USD",
      serialNumber: "SN-1",
      appUrl: "https://subguard-eta.vercel.app",
    });

    expect(warEmail.html).toContain("TV &quot;55&quot; &lt;OLED&gt;");
    expect(warEmail.html).toContain("Store &amp; Co");
    expect(warEmail.html).toContain("SubGuard Reminder");
    expect(warEmail.html).toContain("View in SubGuard");
    expect(warEmail.html).toContain(
      "You received this reminder because email notifications are enabled in your SubGuard settings.",
    );
    expect(warEmail.text).toContain(
      "You received this reminder because email notifications are enabled in your SubGuard settings.",
    );
  });

  it("renders calm Arabic RTL emails and reads language preference from auth user_metadata", async () => {
    expect(resolveLocaleFromUserMetadata({ language: "ar" })).toBe("ar");
    expect(resolveLocaleFromUserMetadata({ language: "en" })).toBe("en");
    expect(resolveLocaleFromUserMetadata(undefined)).toBe("en");

    const arSubEmail = buildSubscriptionReminderEmail({
      serviceName: "Netflix <HD>",
      amount: 15.49,
      currency: "USD",
      billingCycle: "monthly",
      targetDate: "2026-12-01",
      daysRemaining: 2,
      isFreeTrial: false,
      cancelUrl: null,
      appUrl: "https://subguard-eta.vercel.app",
      language: "ar",
    });

    expect(arSubEmail.html).toContain('<html lang="ar" dir="rtl">');
    expect(arSubEmail.html).toContain("direction:rtl");
    expect(arSubEmail.html).toContain("تذكير من SubGuard");
    expect(arSubEmail.html).toContain("عرض في SubGuard");
    expect(arSubEmail.html).toContain("Netflix &lt;HD&gt;");
    expect(arSubEmail.html).toContain(REMINDER_FOOTER_NOTE_AR);
    expect(arSubEmail.text).toContain("تذكير من SubGuard");
    expect(arSubEmail.text).toContain("عرض في SubGuard: https://subguard-eta.vercel.app");
    expect(arSubEmail.text).toContain("شهري");
    expect(arSubEmail.text).toContain(REMINDER_FOOTER_NOTE_AR);

    const arWarEmail = buildWarrantyReminderEmail({
      productName: "MacBook Pro",
      retailer: "Apple Store",
      purchaseDate: "2025-12-10",
      expiryDate: "2026-12-10",
      daysRemaining: 10,
      price: 1999,
      currency: "USD",
      serialNumber: "SN-99",
      appUrl: "https://subguard-eta.vercel.app",
      language: "ar",
    });

    expect(arWarEmail.html).toContain('<html lang="ar" dir="rtl">');
    expect(arWarEmail.html).toContain("تذكير من SubGuard");
    expect(arWarEmail.html).toContain("عرض في SubGuard");
    expect(arWarEmail.html).toContain(REMINDER_FOOTER_NOTE_AR);
    expect(arWarEmail.text).toContain("عرض في SubGuard: https://subguard-eta.vercel.app");

    const sentPayloads: Array<{ to: string; html: string; text: string }> = [];
    const arProfile: ProfileRow = { ...baseProfile, id: "u-ar", email: "ar@example.com" };
    const enProfile: ProfileRow = { ...baseProfile, id: "u-en", email: "en@example.com" };

    const supabase = {
      auth: {
        admin: {
          getUserById: vi.fn(async (uid: string) => ({
            data: {
              user: {
                id: uid,
                user_metadata: uid === "u-ar" ? { language: "ar" } : {},
              },
            },
            error: null,
          })),
        },
      },
      from: vi.fn((table: string) => {
        if (table === "profiles") {
          return {
            select: vi.fn(() => ({
              eq: vi.fn(async () => ({ data: [arProfile, enProfile], error: null })),
            })),
          };
        }
        if (table === "subscriptions") {
          return {
            select: vi.fn(() => ({
              eq: vi.fn(async () => ({
                data: [
                  makeSubRow({ id: "sub-ar", user_id: "u-ar", name: "Shahid" }),
                  makeSubRow({ id: "sub-en", user_id: "u-en", name: "Netflix" }),
                ],
                error: null,
              })),
            })),
            update: vi.fn(() => ({
              eq: vi.fn(async () => ({ error: null })),
            })),
          };
        }
        if (table === "warranties") {
          return {
            select: vi.fn(async () => ({ data: [], error: null })),
          };
        }
        throw new Error(`Unexpected table ${table}`);
      }),
    } as unknown as SupabaseClient;

    const emailSender: EmailSender = {
      send: vi.fn(async (payload) => {
        sentPayloads.push({ to: payload.to, html: payload.html, text: payload.text });
        return { error: null };
      }),
    };

    const summary = await executeReminderRun({
      supabase,
      emailSender,
      fromEmail: "SubGuard <alerts@gmail.com>",
      appUrl: "https://subguard-eta.vercel.app",
      todayIso: "2026-11-29",
    });

    expect(summary.sentSubscriptions).toBe(2);
    expect(sentPayloads[0].to).toBe("ar@example.com");
    expect(sentPayloads[0].html).toContain('dir="rtl"');
    expect(sentPayloads[0].text).toContain("عرض في SubGuard");
    expect(sentPayloads[1].to).toBe("en@example.com");
    expect(sentPayloads[1].html).toContain('dir="ltr"');
    expect(sentPayloads[1].text).toContain("View in SubGuard");
  });
});
