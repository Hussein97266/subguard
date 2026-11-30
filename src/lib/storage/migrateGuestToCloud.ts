import type { SupabaseClient } from "@supabase/supabase-js";
import type { Subscription, UserPreferences, Warranty } from "../domain/types";
import {
  buildReceiptStoragePath,
  RECEIPTS_BUCKET,
  toSubscriptionInsertRow,
  toWarrantyInsertRow,
} from "./cloudStorage";
import {
  clearGuestSubscriptionsAndWarranties,
  getGuestPreferences,
  getGuestReceiptBlob,
  listGuestSubscriptions,
  listGuestWarranties,
} from "./guestStorage";

export interface GuestSnapshotStore {
  listSubscriptions: () => Subscription[];
  listWarranties: () => Warranty[];
  getPreferences: () => UserPreferences;
  getReceiptBlob: (key: string) => Promise<Blob | null>;
  clearGuestData: (receiptKeysToDelete: string[]) => Promise<void>;
}

const defaultGuestStore: GuestSnapshotStore = {
  listSubscriptions: listGuestSubscriptions,
  listWarranties: listGuestWarranties,
  getPreferences: getGuestPreferences,
  getReceiptBlob: getGuestReceiptBlob,
  clearGuestData: clearGuestSubscriptionsAndWarranties,
};

export interface MigrationResult {
  didMigrate: boolean;
  migratedSubscriptions: number;
  migratedWarranties: number;
  migratedReceipts: number;
}

export interface MigrationUser {
  id: string;
  email?: string | null;
}

/**
 * Atomically migrates local Guest subscriptions, warranties, receipt blobs, and initial preferences
 * to Supabase Postgres & Storage.
 * Local guest storage is cleared ONLY after all receipt uploads and database upserts succeed.
 */
export async function migrateGuestToCloud(
  client: SupabaseClient,
  user: MigrationUser,
  guestStore: GuestSnapshotStore = defaultGuestStore,
): Promise<MigrationResult> {
  const guestSubs = guestStore.listSubscriptions();
  const guestWarranties = guestStore.listWarranties();

  if (guestSubs.length === 0 && guestWarranties.length === 0) {
    return {
      didMigrate: false,
      migratedSubscriptions: 0,
      migratedWarranties: 0,
      migratedReceipts: 0,
    };
  }

  const guestPrefs = guestStore.getPreferences();

  // 1. Ensure user profile exists and seed default preferences if profile is new
  const { data: existingProfile, error: profileLookupError } = await client
    .from("profiles")
    .select("id")
    .eq("id", user.id)
    .maybeSingle();

  if (profileLookupError) {
    throw new Error(`Failed to verify user profile: ${profileLookupError.message}`);
  }

  if (!existingProfile) {
    const { error: profileInsertError } = await client.from("profiles").upsert(
      {
        id: user.id,
        email: user.email ?? null,
        default_currency: guestPrefs.defaultCurrency,
        email_reminders_enabled: guestPrefs.emailRemindersEnabled,
      },
      { onConflict: "id" },
    );

    if (profileInsertError) {
      throw new Error(`Failed to initialize profile: ${profileInsertError.message}`);
    }
  }

  // 2. Upload compressed receipt blobs from IndexedDB to private `receipts` bucket first
  const receiptPathMap = new Map<string, string>();
  const receiptKeysToDelete: string[] = [];
  let migratedReceipts = 0;

  for (const warranty of guestWarranties) {
    if (!warranty.localReceiptKey) {
      continue;
    }
    const blob = await guestStore.getReceiptBlob(warranty.localReceiptKey);
    if (!blob) {
      continue;
    }

    const storagePath = buildReceiptStoragePath(user.id, warranty.id, blob.type);
    const { error: uploadError } = await client.storage
      .from(RECEIPTS_BUCKET)
      .upload(storagePath, blob, {
        contentType: blob.type || "image/webp",
        upsert: true,
      });

    if (uploadError) {
      throw new Error(`Receipt upload failed for "${warranty.productName}": ${uploadError.message}`);
    }

    receiptPathMap.set(warranty.id, storagePath);
    receiptKeysToDelete.push(warranty.localReceiptKey);
    migratedReceipts += 1;
  }

  // 3. Upsert guest subscriptions idempotently by UUID
  if (guestSubs.length > 0) {
    const subscriptionRows = guestSubs.map((sub) => toSubscriptionInsertRow(user.id, sub));
    const { error: subUpsertError } = await client
      .from("subscriptions")
      .upsert(subscriptionRows, { onConflict: "id" });

    if (subUpsertError) {
      throw new Error(`Subscription migration failed: ${subUpsertError.message}`);
    }
  }

  // 4. Upsert guest warranties idempotently by UUID with resolved receipt_path
  if (guestWarranties.length > 0) {
    const warrantyRows = guestWarranties.map((warranty) =>
      toWarrantyInsertRow(user.id, {
        ...warranty,
        receiptPath: receiptPathMap.get(warranty.id) ?? warranty.receiptPath ?? null,
      }),
    );

    const { error: warUpsertError } = await client
      .from("warranties")
      .upsert(warrantyRows, { onConflict: "id" });

    if (warUpsertError) {
      throw new Error(`Warranty migration failed: ${warUpsertError.message}`);
    }
  }

  // 5. Clear local guest data ONLY after every upload & upsert succeeded
  await guestStore.clearGuestData(receiptKeysToDelete);

  return {
    didMigrate: true,
    migratedSubscriptions: guestSubs.length,
    migratedWarranties: guestWarranties.length,
    migratedReceipts,
  };
}
