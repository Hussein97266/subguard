import type { SupabaseClient } from "@supabase/supabase-js";
import { isValidHttpUrl } from "../domain/dates";
import {
  BILLING_CYCLES,
  REMINDER_LEAD_DAYS,
  SUBSCRIPTION_CATEGORIES,
  SUBSCRIPTION_STATUSES,
  SUPPORTED_CURRENCIES,
  type BillingCycle,
  type CreateSubscriptionInput,
  type CreateWarrantyInput,
  type CurrencyCode,
  type PlanTier,
  type ReminderLeadDays,
  type Subscription,
  type SubscriptionCategory,
  type SubscriptionStatus,
  type UpdateSubscriptionInput,
  type UpdateWarrantyInput,
  type UserPreferences,
  type Warranty,
} from "../domain/types";
import { computeWarrantyExpiryDate } from "../domain/warrantyCountdown";
import { GuestPreferencesRepository } from "./guestStorage";
import {
  DEFAULT_USER_PREFERENCES,
  type PreferencesRepository,
  type SubscriptionRepository,
  type VaultRepository,
  type WarrantyRepository,
} from "./repository";

export const RECEIPTS_BUCKET = "receipts";

export interface SubscriptionRow {
  id: string;
  user_id: string;
  name: string;
  category: string;
  amount: number | string;
  currency: string;
  billing_cycle: string;
  is_free_trial: boolean;
  next_renewal_date: string;
  reminder_days_before: number;
  cancel_url: string | null;
  notes: string;
  status: string;
  last_reminded_for_date: string | null;
  created_at: string;
  updated_at: string;
}

export interface WarrantyRow {
  id: string;
  user_id: string;
  product_name: string;
  retailer: string;
  purchase_date: string;
  warranty_months: number;
  expiry_date: string;
  price: number | string | null;
  currency: string;
  serial_number: string;
  receipt_path: string | null;
  notes: string;
  last_reminded_for_date: string | null;
  created_at: string;
  updated_at: string;
}

export interface ProfileRow {
  id: string;
  email: string | null;
  default_currency: string;
  email_reminders_enabled: boolean;
  plan_tier: string;
  created_at: string;
}

function asCurrency(value: string): CurrencyCode {
  return (SUPPORTED_CURRENCIES as readonly string[]).includes(value)
    ? (value as CurrencyCode)
    : "USD";
}

function asCategory(value: string): SubscriptionCategory {
  return (SUBSCRIPTION_CATEGORIES as readonly string[]).includes(value)
    ? (value as SubscriptionCategory)
    : "other";
}

function asBillingCycle(value: string): BillingCycle {
  return (BILLING_CYCLES as readonly string[]).includes(value)
    ? (value as BillingCycle)
    : "monthly";
}

function asStatus(value: string): SubscriptionStatus {
  return (SUBSCRIPTION_STATUSES as readonly string[]).includes(value)
    ? (value as SubscriptionStatus)
    : "active";
}

function asLeadDays(value: number): ReminderLeadDays {
  return (REMINDER_LEAD_DAYS as readonly number[]).includes(value)
    ? (value as ReminderLeadDays)
    : 2;
}

function normalizeCancelUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  return isValidHttpUrl(trimmed) ? trimmed : null;
}

export function getReceiptExtensionFromMime(mimeType: string | undefined): "webp" | "png" | "jpg" {
  const normalized = (mimeType ?? "").toLowerCase();
  if (normalized.includes("png")) return "png";
  if (normalized.includes("jpeg") || normalized.includes("jpg")) return "jpg";
  return "webp";
}

export function buildReceiptStoragePath(
  userId: string,
  warrantyId: string,
  mimeType?: string,
): string {
  const ext = getReceiptExtensionFromMime(mimeType);
  return `${userId}/${warrantyId}.${ext}`;
}

export function mapSubscriptionRowToDomain(row: SubscriptionRow): Subscription {
  return {
    id: row.id,
    name: row.name,
    category: asCategory(row.category),
    amount: Math.max(0, Number(row.amount) || 0),
    currency: asCurrency(row.currency),
    billingCycle: asBillingCycle(row.billing_cycle),
    isFreeTrial: Boolean(row.is_free_trial),
    nextRenewalDate: row.next_renewal_date,
    reminderDaysBefore: asLeadDays(Number(row.reminder_days_before)),
    cancelUrl: normalizeCancelUrl(row.cancel_url),
    notes: row.notes ?? "",
    status: asStatus(row.status),
    lastRemindedForDate: row.last_reminded_for_date ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function toSubscriptionInsertRow(
  userId: string,
  sub: Pick<
    Subscription,
    | "id"
    | "name"
    | "category"
    | "amount"
    | "currency"
    | "billingCycle"
    | "isFreeTrial"
    | "nextRenewalDate"
    | "reminderDaysBefore"
    | "cancelUrl"
    | "notes"
    | "status"
    | "lastRemindedForDate"
  >,
) {
  return {
    id: sub.id,
    user_id: userId,
    name: sub.name.trim(),
    category: sub.category,
    amount: Math.max(0, Number(sub.amount) || 0),
    currency: sub.currency,
    billing_cycle: sub.billingCycle,
    is_free_trial: Boolean(sub.isFreeTrial),
    next_renewal_date: sub.nextRenewalDate,
    reminder_days_before: sub.reminderDaysBefore,
    cancel_url: normalizeCancelUrl(sub.cancelUrl),
    notes: (sub.notes ?? "").trim(),
    status: sub.status,
    last_reminded_for_date: sub.lastRemindedForDate ?? null,
  };
}

export function mapWarrantyRowToDomain(row: WarrantyRow): Warranty {
  return {
    id: row.id,
    productName: row.product_name,
    retailer: row.retailer ?? "",
    purchaseDate: row.purchase_date,
    warrantyMonths: Math.max(1, Number(row.warranty_months) || 12),
    expiryDate: row.expiry_date,
    price: row.price !== null && row.price !== undefined ? Number(row.price) : null,
    currency: asCurrency(row.currency),
    serialNumber: row.serial_number ?? "",
    receiptPath: row.receipt_path ?? null,
    localReceiptKey: null,
    notes: row.notes ?? "",
    lastRemindedForDate: row.last_reminded_for_date ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function toWarrantyInsertRow(
  userId: string,
  warranty: Pick<
    Warranty,
    | "id"
    | "productName"
    | "retailer"
    | "purchaseDate"
    | "warrantyMonths"
    | "expiryDate"
    | "price"
    | "currency"
    | "serialNumber"
    | "receiptPath"
    | "notes"
    | "lastRemindedForDate"
  >,
) {
  return {
    id: warranty.id,
    user_id: userId,
    product_name: warranty.productName.trim(),
    retailer: (warranty.retailer ?? "").trim(),
    purchase_date: warranty.purchaseDate,
    warranty_months: Math.max(1, Math.floor(Number(warranty.warrantyMonths) || 12)),
    expiry_date: warranty.expiryDate,
    price:
      warranty.price !== null && warranty.price !== undefined && Number.isFinite(Number(warranty.price))
        ? Math.max(0, Number(warranty.price))
        : null,
    currency: warranty.currency,
    serial_number: (warranty.serialNumber ?? "").trim(),
    receipt_path: warranty.receiptPath ?? null,
    notes: (warranty.notes ?? "").trim(),
    last_reminded_for_date: warranty.lastRemindedForDate ?? null,
  };
}

export class CloudSubscriptionRepository implements SubscriptionRepository {
  constructor(
    private readonly client: SupabaseClient,
    private readonly userId: string,
  ) {}

  async list(): Promise<Subscription[]> {
    const { data, error } = await this.client
      .from("subscriptions")
      .select("*")
      .eq("user_id", this.userId)
      .order("created_at", { ascending: false });

    if (error) {
      throw new Error(`Failed to load cloud subscriptions: ${error.message}`);
    }
    return ((data ?? []) as SubscriptionRow[]).map(mapSubscriptionRowToDomain);
  }

  async create(input: CreateSubscriptionInput): Promise<Subscription> {
    const row = toSubscriptionInsertRow(this.userId, {
      id: input.id ?? crypto.randomUUID(),
      name: input.name,
      category: input.category,
      amount: input.amount,
      currency: input.currency,
      billingCycle: input.billingCycle,
      isFreeTrial: input.isFreeTrial,
      nextRenewalDate: input.nextRenewalDate,
      reminderDaysBefore: input.reminderDaysBefore,
      cancelUrl: input.cancelUrl ?? null,
      notes: input.notes ?? "",
      status: input.status ?? "active",
      lastRemindedForDate: null,
    });

    const { data, error } = await this.client
      .from("subscriptions")
      .insert(row)
      .select("*")
      .single();

    if (error || !data) {
      throw new Error(`Failed to create subscription: ${error?.message ?? "No data returned"}`);
    }
    return mapSubscriptionRowToDomain(data as SubscriptionRow);
  }

  async update(id: string, patch: UpdateSubscriptionInput): Promise<Subscription> {
    const updatePayload: Record<string, unknown> = {};
    if (patch.name !== undefined) updatePayload.name = patch.name.trim();
    if (patch.category !== undefined) updatePayload.category = patch.category;
    if (patch.amount !== undefined) updatePayload.amount = Math.max(0, Number(patch.amount) || 0);
    if (patch.currency !== undefined) updatePayload.currency = patch.currency;
    if (patch.billingCycle !== undefined) updatePayload.billing_cycle = patch.billingCycle;
    if (patch.isFreeTrial !== undefined) updatePayload.is_free_trial = Boolean(patch.isFreeTrial);
    if (patch.nextRenewalDate !== undefined) updatePayload.next_renewal_date = patch.nextRenewalDate;
    if (patch.reminderDaysBefore !== undefined) {
      updatePayload.reminder_days_before = patch.reminderDaysBefore;
    }
    if (patch.cancelUrl !== undefined) updatePayload.cancel_url = normalizeCancelUrl(patch.cancelUrl);
    if (patch.notes !== undefined) updatePayload.notes = patch.notes.trim();
    if (patch.status !== undefined) updatePayload.status = patch.status;
    if (patch.lastRemindedForDate !== undefined) {
      updatePayload.last_reminded_for_date = patch.lastRemindedForDate;
    }

    const { data, error } = await this.client
      .from("subscriptions")
      .update(updatePayload)
      .eq("id", id)
      .eq("user_id", this.userId)
      .select("*")
      .single();

    if (error || !data) {
      throw new Error(`Failed to update subscription: ${error?.message ?? "Not found"}`);
    }
    return mapSubscriptionRowToDomain(data as SubscriptionRow);
  }

  async remove(id: string): Promise<void> {
    const { error } = await this.client
      .from("subscriptions")
      .delete()
      .eq("id", id)
      .eq("user_id", this.userId);

    if (error) {
      throw new Error(`Failed to delete subscription: ${error.message}`);
    }
  }
}

export class CloudWarrantyRepository implements WarrantyRepository {
  constructor(
    private readonly client: SupabaseClient,
    private readonly userId: string,
  ) {}

  async list(): Promise<Warranty[]> {
    const { data, error } = await this.client
      .from("warranties")
      .select("*")
      .eq("user_id", this.userId)
      .order("created_at", { ascending: false });

    if (error) {
      throw new Error(`Failed to load cloud warranties: ${error.message}`);
    }
    return ((data ?? []) as WarrantyRow[]).map(mapWarrantyRowToDomain);
  }

  async create(input: CreateWarrantyInput, receiptBlob?: Blob | null): Promise<Warranty> {
    const id = input.id ?? crypto.randomUUID();
    const warrantyMonths = Math.max(1, Math.floor(Number(input.warrantyMonths) || 12));
    const expiryDate = computeWarrantyExpiryDate(input.purchaseDate, warrantyMonths);

    let receiptPath: string | null = null;
    if (receiptBlob) {
      const storagePath = buildReceiptStoragePath(this.userId, id, receiptBlob.type);
      const { error: uploadError } = await this.client.storage
        .from(RECEIPTS_BUCKET)
        .upload(storagePath, receiptBlob, {
          contentType: receiptBlob.type || "image/webp",
          upsert: true,
        });
      if (uploadError) {
        throw new Error(`Failed to upload receipt: ${uploadError.message}`);
      }
      receiptPath = storagePath;
    }

    const row = toWarrantyInsertRow(this.userId, {
      id,
      productName: input.productName,
      retailer: input.retailer ?? "",
      purchaseDate: input.purchaseDate,
      warrantyMonths,
      expiryDate,
      price:
        input.price !== undefined && input.price !== null && Number.isFinite(Number(input.price))
          ? Math.max(0, Number(input.price))
          : null,
      currency: input.currency,
      serialNumber: input.serialNumber ?? "",
      receiptPath,
      notes: input.notes ?? "",
      lastRemindedForDate: null,
    });

    const { data, error } = await this.client
      .from("warranties")
      .insert(row)
      .select("*")
      .single();

    if (error || !data) {
      if (receiptPath) {
        await this.client.storage.from(RECEIPTS_BUCKET).remove([receiptPath]);
      }
      throw new Error(`Failed to create warranty: ${error?.message ?? "No data returned"}`);
    }
    return mapWarrantyRowToDomain(data as WarrantyRow);
  }

  async update(
    id: string,
    patch: UpdateWarrantyInput,
    receiptBlob?: Blob | null,
    removeReceipt?: boolean,
  ): Promise<Warranty> {
    const { data: existingData, error: fetchError } = await this.client
      .from("warranties")
      .select("*")
      .eq("id", id)
      .eq("user_id", this.userId)
      .single();

    if (fetchError || !existingData) {
      throw new Error(`Warranty "${id}" not found: ${fetchError?.message ?? "Missing"}`);
    }

    const existing = existingData as WarrantyRow;
    const purchaseDate = patch.purchaseDate ?? existing.purchase_date;
    const warrantyMonths =
      patch.warrantyMonths !== undefined
        ? Math.max(1, Math.floor(Number(patch.warrantyMonths) || 1))
        : existing.warranty_months;
    const expiryDate = computeWarrantyExpiryDate(purchaseDate, warrantyMonths);

    let nextReceiptPath =
      patch.receiptPath !== undefined ? patch.receiptPath : existing.receipt_path;

    if (receiptBlob) {
      const targetPath = buildReceiptStoragePath(this.userId, id, receiptBlob.type);
      const { error: uploadError } = await this.client.storage
        .from(RECEIPTS_BUCKET)
        .upload(targetPath, receiptBlob, {
          contentType: receiptBlob.type || "image/webp",
          upsert: true,
        });
      if (uploadError) {
        throw new Error(`Failed to upload updated receipt: ${uploadError.message}`);
      }
      nextReceiptPath = targetPath;
    } else if (removeReceipt) {
      nextReceiptPath = null;
    }

    const updatePayload: Record<string, unknown> = {
      purchase_date: purchaseDate,
      warranty_months: warrantyMonths,
      expiry_date: expiryDate,
      receipt_path: nextReceiptPath,
    };

    if (patch.productName !== undefined) updatePayload.product_name = patch.productName.trim();
    if (patch.retailer !== undefined) updatePayload.retailer = patch.retailer.trim();
    if (patch.price !== undefined) {
      updatePayload.price =
        patch.price !== null && Number.isFinite(Number(patch.price))
          ? Math.max(0, Number(patch.price))
          : null;
    }
    if (patch.currency !== undefined) updatePayload.currency = patch.currency;
    if (patch.serialNumber !== undefined) updatePayload.serial_number = patch.serialNumber.trim();
    if (patch.notes !== undefined) updatePayload.notes = patch.notes.trim();
    if (patch.lastRemindedForDate !== undefined) {
      updatePayload.last_reminded_for_date = patch.lastRemindedForDate;
    }

    const { data, error } = await this.client
      .from("warranties")
      .update(updatePayload)
      .eq("id", id)
      .eq("user_id", this.userId)
      .select("*")
      .single();

    if (error || !data) {
      throw new Error(`Failed to update warranty: ${error?.message ?? "No data returned"}`);
    }

    // Remove superseded storage file only after DB update succeeds
    if (
      existing.receipt_path &&
      existing.receipt_path !== nextReceiptPath
    ) {
      await this.client.storage.from(RECEIPTS_BUCKET).remove([existing.receipt_path]);
    }

    return mapWarrantyRowToDomain(data as WarrantyRow);
  }

  async remove(id: string): Promise<void> {
    const { data: existingData } = await this.client
      .from("warranties")
      .select("receipt_path")
      .eq("id", id)
      .eq("user_id", this.userId)
      .maybeSingle();

    const { error } = await this.client
      .from("warranties")
      .delete()
      .eq("id", id)
      .eq("user_id", this.userId);

    if (error) {
      throw new Error(`Failed to delete warranty: ${error.message}`);
    }

    const receiptPath = (existingData as { receipt_path?: string | null } | null)?.receipt_path;
    if (receiptPath) {
      await this.client.storage.from(RECEIPTS_BUCKET).remove([receiptPath]);
    }
  }

  async getReceiptUrl(warranty: Warranty): Promise<string | null> {
    if (!warranty.receiptPath) {
      return null;
    }
    const { data, error } = await this.client.storage
      .from(RECEIPTS_BUCKET)
      .createSignedUrl(warranty.receiptPath, 300);

    if (error || !data?.signedUrl) {
      return null;
    }
    return data.signedUrl;
  }
}

export class CloudPreferencesRepository implements PreferencesRepository {
  private readonly localPrefs = new GuestPreferencesRepository();

  constructor(
    private readonly client: SupabaseClient,
    private readonly userId: string,
    private readonly userEmail?: string | null,
  ) {}

  async get(): Promise<UserPreferences> {
    const local = await this.localPrefs.get();
    const { data, error } = await this.client
      .from("profiles")
      .select("*")
      .eq("id", this.userId)
      .maybeSingle();

    if (error) {
      return local;
    }

    if (!data) {
      await this.client
        .from("profiles")
        .upsert(
          {
            id: this.userId,
            email: this.userEmail ?? null,
            default_currency: local.defaultCurrency,
            email_reminders_enabled: local.emailRemindersEnabled,
          },
          { onConflict: "id", ignoreDuplicates: true },
        );
      return local;
    }

    const profile = data as ProfileRow;
    const planTier: PlanTier = profile.plan_tier === "pro" ? "pro" : "free";

    return {
      ...DEFAULT_USER_PREFERENCES,
      ...local,
      defaultCurrency: asCurrency(profile.default_currency),
      emailRemindersEnabled: Boolean(profile.email_reminders_enabled),
      planTier,
    };
  }

  async update(patch: Partial<UserPreferences>): Promise<UserPreferences> {
    const updatedLocal = await this.localPrefs.update(patch);

    const dbPatch: Record<string, unknown> = {};
    if (patch.defaultCurrency !== undefined) {
      dbPatch.default_currency = patch.defaultCurrency;
    }
    if (patch.emailRemindersEnabled !== undefined) {
      dbPatch.email_reminders_enabled = patch.emailRemindersEnabled;
    }

    if (Object.keys(dbPatch).length > 0) {
      const { error } = await this.client
        .from("profiles")
        .update(dbPatch)
        .eq("id", this.userId);
      if (error) {
        throw new Error(`Failed to update profile preferences: ${error.message}`);
      }
    }

    return updatedLocal;
  }
}

export function createCloudVaultRepository(
  client: SupabaseClient,
  userId: string,
  userEmail?: string | null,
): VaultRepository {
  return {
    mode: "cloud",
    subscriptions: new CloudSubscriptionRepository(client, userId),
    warranties: new CloudWarrantyRepository(client, userId),
    preferences: new CloudPreferencesRepository(client, userId, userEmail),
  };
}
