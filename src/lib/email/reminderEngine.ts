import { timingSafeEqual } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import nodemailer from "nodemailer";
import { diffCalendarDays, getTodayUtcIsoDate, isValidIsoDate } from "../domain/dates";
import type { LocaleCode } from "../domain/types";
import { DEFAULT_WARRANTY_ALERT_DAYS } from "../domain/warrantyCountdown";
import {
  mapSubscriptionRowToDomain,
  mapWarrantyRowToDomain,
  type ProfileRow,
  type SubscriptionRow,
  type WarrantyRow,
} from "../storage/cloudStorage";
import {
  buildSubscriptionReminderEmail,
  buildWarrantyReminderEmail,
  type RenderedReminderEmail,
} from "./templates";

export interface EnabledProfileRecipient {
  userId: string;
  email: string;
}

export interface DueSubscriptionReminder {
  subscription: ReturnType<typeof mapSubscriptionRowToDomain>;
  userId: string;
  recipientEmail: string;
  daysRemaining: number;
}

export interface DueWarrantyReminder {
  warranty: ReturnType<typeof mapWarrantyRowToDomain>;
  userId: string;
  recipientEmail: string;
  daysRemaining: number;
}

export interface EmailSender {
  send: (payload: {
    from: string;
    to: string;
    replyTo?: string;
    subject: string;
    html: string;
    text: string;
  }) => Promise<{ error: { message: string } | null }>;
}

export interface ReminderRunSummary {
  ok: boolean;
  mode: "live" | "dry-run";
  referenceDate: string;
  matchedSubscriptions: number;
  matchedWarranties: number;
  sentSubscriptions: number;
  sentWarranties: number;
  errors: string[];
}

export function verifyCronAuthorization(
  authorizationHeader: string | null,
  expectedSecret: string | null,
): boolean {
  if (!expectedSecret || !authorizationHeader) {
    return false;
  }
  const prefix = "Bearer ";
  if (!authorizationHeader.startsWith(prefix)) {
    return false;
  }
  const provided = authorizationHeader.slice(prefix.length).trim();
  const a = Buffer.from(provided, "utf8");
  const b = Buffer.from(expectedSecret, "utf8");
  if (a.length !== b.length || a.length === 0) {
    return false;
  }
  return timingSafeEqual(a, b);
}

export function buildEnabledProfileMap(profiles: ProfileRow[]): Map<string, string> {
  const map = new Map<string, string>();
  for (const profile of profiles) {
    const email = profile.email?.trim();
    if (profile.email_reminders_enabled && email) {
      map.set(profile.id, email);
    }
  }
  return map;
}

export function findDueSubscriptions(
  rows: SubscriptionRow[],
  enabledProfiles: Map<string, string>,
  todayIso: string,
): DueSubscriptionReminder[] {
  const due: DueSubscriptionReminder[] = [];

  for (const row of rows) {
    if (row.status !== "active") continue;
    const recipientEmail = enabledProfiles.get(row.user_id);
    if (!recipientEmail) continue;
    if (!isValidIsoDate(row.next_renewal_date)) continue;

    // Strict idempotency: skip if already reminded for this exact renewal date
    if (row.last_reminded_for_date === row.next_renewal_date) {
      continue;
    }

    const sub = mapSubscriptionRowToDomain(row);
    const daysRemaining = diffCalendarDays(todayIso, sub.nextRenewalDate);
    const leadDays = sub.reminderDaysBefore ?? 2;

    if (daysRemaining >= 0 && daysRemaining <= leadDays) {
      due.push({
        subscription: sub,
        userId: row.user_id,
        recipientEmail,
        daysRemaining,
      });
    }
  }

  return due;
}

export function findDueWarranties(
  rows: WarrantyRow[],
  enabledProfiles: Map<string, string>,
  todayIso: string,
  leadDays: number = DEFAULT_WARRANTY_ALERT_DAYS,
): DueWarrantyReminder[] {
  const due: DueWarrantyReminder[] = [];

  for (const row of rows) {
    const recipientEmail = enabledProfiles.get(row.user_id);
    if (!recipientEmail) continue;
    if (!isValidIsoDate(row.expiry_date)) continue;

    // Strict idempotency: skip if already reminded for this exact expiry date
    if (row.last_reminded_for_date === row.expiry_date) {
      continue;
    }

    const warranty = mapWarrantyRowToDomain(row);
    const daysRemaining = diffCalendarDays(todayIso, warranty.expiryDate);

    if (daysRemaining >= 0 && daysRemaining <= leadDays) {
      due.push({
        warranty,
        userId: row.user_id,
        recipientEmail,
        daysRemaining,
      });
    }
  }

  return due;
}

export function resolveLocaleFromUserMetadata(
  userMetadata: Record<string, unknown> | null | undefined,
): LocaleCode {
  return userMetadata?.language === "ar" ? "ar" : "en";
}

export async function fetchUserLanguageMap(
  supabase: SupabaseClient,
  userIds: string[],
): Promise<Map<string, LocaleCode>> {
  const languageMap = new Map<string, LocaleCode>();
  const uniqueIds = Array.from(new Set(userIds.filter(Boolean)));
  if (uniqueIds.length === 0) {
    return languageMap;
  }

  const admin = supabase.auth?.admin;
  if (!admin) {
    return languageMap;
  }

  const canGetById = typeof admin.getUserById === "function";
  const canListUsers = typeof admin.listUsers === "function";

  if (canGetById && (uniqueIds.length <= 20 || !canListUsers)) {
    await Promise.all(
      uniqueIds.map(async (uid) => {
        try {
          const { data, error } = await admin.getUserById(uid);
          if (!error && data?.user) {
            languageMap.set(uid, resolveLocaleFromUserMetadata(data.user.user_metadata));
          }
        } catch {
          // Gracefully default to "en" if auth metadata lookup fails for a user
        }
      }),
    );
    return languageMap;
  }

  if (canListUsers) {
    try {
      const targetIds = new Set(uniqueIds);
      let page = 1;
      const perPage = 1000;
      while (languageMap.size < targetIds.size) {
        const { data, error } = await admin.listUsers({ page, perPage });
        if (error || !data?.users?.length) {
          break;
        }
        for (const authUser of data.users) {
          if (targetIds.has(authUser.id)) {
            languageMap.set(
              authUser.id,
              resolveLocaleFromUserMetadata(authUser.user_metadata),
            );
          }
        }
        if (data.users.length < perPage) {
          break;
        }
        page += 1;
      }
    } catch {
      // Gracefully default to "en" if listUsers fails
    }
  }

  return languageMap;
}

export function createGmailSmtpSender(config: {
  user: string;
  appPassword: string;
}): EmailSender {
  const transporter = nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    auth: {
      user: config.user,
      pass: config.appPassword,
    },
  });

  return {
    async send(payload) {
      try {
        await transporter.sendMail({
          from: payload.from,
          to: payload.to,
          replyTo: payload.replyTo ?? config.user,
          subject: payload.subject,
          html: payload.html,
          text: payload.text,
        });
        return { error: null };
      } catch (err) {
        return {
          error: {
            message: err instanceof Error ? err.message : "Gmail SMTP send failed",
          },
        };
      }
    },
  };
}

export interface ExecuteReminderOptions {
  supabase: SupabaseClient;
  emailSender: EmailSender | null;
  fromEmail: string;
  replyTo?: string;
  appUrl: string;
  todayIso?: string;
}

async function dispatchAndMark<T extends { recipientEmail: string }>(
  items: T[],
  emailSender: EmailSender,
  fromEmail: string,
  replyTo: string | undefined,
  render: (item: T) => RenderedReminderEmail,
  markReminded: (item: T) => Promise<{ error: { message: string } | null }>,
  label: (item: T) => string,
  errors: string[],
): Promise<number> {
  let sentCount = 0;

  for (const item of items) {
    const email = render(item);
    const { error: sendError } = await emailSender.send({
      from: fromEmail,
      to: item.recipientEmail,
      replyTo,
      subject: email.subject,
      html: email.html,
      text: email.text,
    });

    if (sendError) {
      errors.push(`Email failed for ${label(item)}: ${sendError.message}`);
      continue;
    }

    const { error: updateError } = await markReminded(item);
    if (updateError) {
      errors.push(`Idempotency update failed for ${label(item)}: ${updateError.message}`);
      continue;
    }

    sentCount += 1;
  }

  return sentCount;
}

export async function executeReminderRun(
  options: ExecuteReminderOptions,
): Promise<ReminderRunSummary> {
  const todayIso = options.todayIso ?? getTodayUtcIsoDate();
  const errors: string[] = [];

  const [profilesRes, subscriptionsRes, warrantiesRes] = await Promise.all([
    options.supabase
      .from("profiles")
      .select("id, email, default_currency, email_reminders_enabled, plan_tier, created_at")
      .eq("email_reminders_enabled", true),
    options.supabase.from("subscriptions").select("*").eq("status", "active"),
    options.supabase.from("warranties").select("*"),
  ]);

  if (profilesRes.error) {
    throw new Error(`Failed to fetch profiles: ${profilesRes.error.message}`);
  }
  if (subscriptionsRes.error) {
    throw new Error(`Failed to fetch subscriptions: ${subscriptionsRes.error.message}`);
  }
  if (warrantiesRes.error) {
    throw new Error(`Failed to fetch warranties: ${warrantiesRes.error.message}`);
  }

  const enabledProfiles = buildEnabledProfileMap((profilesRes.data ?? []) as ProfileRow[]);
  const dueSubs = findDueSubscriptions(
    (subscriptionsRes.data ?? []) as SubscriptionRow[],
    enabledProfiles,
    todayIso,
  );
  const dueWarranties = findDueWarranties(
    (warrantiesRes.data ?? []) as WarrantyRow[],
    enabledProfiles,
    todayIso,
  );

  if (!options.emailSender) {
    return {
      ok: true,
      mode: "dry-run",
      referenceDate: todayIso,
      matchedSubscriptions: dueSubs.length,
      matchedWarranties: dueWarranties.length,
      sentSubscriptions: 0,
      sentWarranties: 0,
      errors,
    };
  }

  const dueUserIds = [
    ...dueSubs.map((item) => item.userId),
    ...dueWarranties.map((item) => item.userId),
  ];
  const userLanguages = await fetchUserLanguageMap(options.supabase, dueUserIds);

  const sentSubscriptions = await dispatchAndMark(
    dueSubs,
    options.emailSender,
    options.fromEmail,
    options.replyTo,
    (item) =>
      buildSubscriptionReminderEmail({
        serviceName: item.subscription.name,
        amount: item.subscription.amount,
        currency: item.subscription.currency,
        billingCycle: item.subscription.billingCycle,
        targetDate: item.subscription.nextRenewalDate,
        daysRemaining: item.daysRemaining,
        isFreeTrial: item.subscription.isFreeTrial,
        cancelUrl: item.subscription.cancelUrl,
        appUrl: options.appUrl,
        language: userLanguages.get(item.userId) ?? "en",
      }),
    async (item) =>
      await options.supabase
        .from("subscriptions")
        .update({ last_reminded_for_date: item.subscription.nextRenewalDate })
        .eq("id", item.subscription.id),
    (item) => `subscription:${item.subscription.id}`,
    errors,
  );

  const sentWarranties = await dispatchAndMark(
    dueWarranties,
    options.emailSender,
    options.fromEmail,
    options.replyTo,
    (item) =>
      buildWarrantyReminderEmail({
        productName: item.warranty.productName,
        retailer: item.warranty.retailer,
        purchaseDate: item.warranty.purchaseDate,
        expiryDate: item.warranty.expiryDate,
        daysRemaining: item.daysRemaining,
        price: item.warranty.price,
        currency: item.warranty.currency,
        serialNumber: item.warranty.serialNumber,
        appUrl: options.appUrl,
        language: userLanguages.get(item.userId) ?? "en",
      }),
    async (item) =>
      await options.supabase
        .from("warranties")
        .update({ last_reminded_for_date: item.warranty.expiryDate })
        .eq("id", item.warranty.id),
    (item) => `warranty:${item.warranty.id}`,
    errors,
  );

  return {
    ok: errors.length === 0,
    mode: "live",
    referenceDate: todayIso,
    matchedSubscriptions: dueSubs.length,
    matchedWarranties: dueWarranties.length,
    sentSubscriptions,
    sentWarranties,
    errors,
  };
}
