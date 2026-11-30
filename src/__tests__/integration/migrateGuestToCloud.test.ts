import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import type { Subscription, Warranty } from "@/lib/domain/types";
import { DEFAULT_USER_PREFERENCES } from "@/lib/storage/repository";
import {
  migrateGuestToCloud,
  type GuestSnapshotStore,
} from "@/lib/storage/migrateGuestToCloud";

const sampleSub: Subscription = {
  id: "11111111-1111-4111-8111-111111111111",
  name: "Netflix",
  category: "streaming",
  amount: 15.49,
  currency: "USD",
  billingCycle: "monthly",
  isFreeTrial: false,
  nextRenewalDate: "2026-12-05",
  reminderDaysBefore: 2,
  cancelUrl: "https://www.netflix.com/cancelplan",
  notes: "",
  status: "active",
  lastRemindedForDate: null,
  createdAt: "2026-11-29T00:00:00.000Z",
  updatedAt: "2026-11-29T00:00:00.000Z",
};

const sampleWarranty: Warranty = {
  id: "22222222-2222-4222-8222-222222222222",
  productName: "MacBook Pro",
  retailer: "Apple",
  purchaseDate: "2026-01-15",
  warrantyMonths: 12,
  expiryDate: "2027-01-15",
  price: 1999,
  currency: "USD",
  serialNumber: "C02ABC",
  receiptPath: null,
  localReceiptKey: "receipt:22222222-2222-4222-8222-222222222222",
  notes: "",
  lastRemindedForDate: null,
  createdAt: "2026-11-29T00:00:00.000Z",
  updatedAt: "2026-11-29T00:00:00.000Z",
};

describe("migrateGuestToCloud", () => {
  it("skips cloud calls cleanly when guest vault is empty", async () => {
    const from = vi.fn();
    const client = { from } as unknown as SupabaseClient;
    const clearGuestData = vi.fn(async () => {});

    const store: GuestSnapshotStore = {
      listSubscriptions: () => [],
      listWarranties: () => [],
      getPreferences: () => DEFAULT_USER_PREFERENCES,
      getReceiptBlob: async () => null,
      clearGuestData,
    };

    const result = await migrateGuestToCloud(client, { id: "user-1" }, store);
    expect(result).toEqual({
      didMigrate: false,
      migratedSubscriptions: 0,
      migratedWarranties: 0,
      migratedReceipts: 0,
    });
    expect(from).not.toHaveBeenCalled();
    expect(clearGuestData).not.toHaveBeenCalled();
  });

  it("migrates subscriptions, warranties, and receipt blobs then clears local guest storage", async () => {
    const uploadSpy = vi.fn(async () => ({ error: null }));
    const subUpsertSpy = vi.fn(async () => ({ error: null }));
    const warUpsertSpy = vi.fn(async () => ({ error: null }));
    const clearGuestData = vi.fn(async () => {});
    const receiptBlob = new Blob(["compressed-webp"], { type: "image/webp" });

    const client = {
      storage: {
        from: vi.fn(() => ({
          upload: uploadSpy,
        })),
      },
      from: vi.fn((table: string) => {
        if (table === "profiles") {
          return {
            select: vi.fn(() => ({
              eq: vi.fn(() => ({
                maybeSingle: vi.fn(async () => ({ data: null, error: null })),
              })),
            })),
            upsert: vi.fn(async () => ({ error: null })),
          };
        }
        if (table === "subscriptions") {
          return { upsert: subUpsertSpy };
        }
        if (table === "warranties") {
          return { upsert: warUpsertSpy };
        }
        throw new Error(`Unexpected table ${table}`);
      }),
    } as unknown as SupabaseClient;

    const store: GuestSnapshotStore = {
      listSubscriptions: () => [sampleSub],
      listWarranties: () => [sampleWarranty],
      getPreferences: () => ({ ...DEFAULT_USER_PREFERENCES, defaultCurrency: "SAR" }),
      getReceiptBlob: async () => receiptBlob,
      clearGuestData,
    };

    const result = await migrateGuestToCloud(
      client,
      { id: "user-123", email: "user@example.com" },
      store,
    );

    expect(result).toEqual({
      didMigrate: true,
      migratedSubscriptions: 1,
      migratedWarranties: 1,
      migratedReceipts: 1,
    });

    expect(uploadSpy).toHaveBeenCalledWith(
      "user-123/22222222-2222-4222-8222-222222222222.webp",
      receiptBlob,
      { contentType: "image/webp", upsert: true },
    );
    expect(subUpsertSpy).toHaveBeenCalledWith(
      [expect.objectContaining({ id: sampleSub.id, user_id: "user-123", name: "Netflix" })],
      { onConflict: "id" },
    );
    expect(warUpsertSpy).toHaveBeenCalledWith(
      [
        expect.objectContaining({
          id: sampleWarranty.id,
          user_id: "user-123",
          receipt_path: "user-123/22222222-2222-4222-8222-222222222222.webp",
        }),
      ],
      { onConflict: "id" },
    );
    expect(clearGuestData).toHaveBeenCalledWith([sampleWarranty.localReceiptKey]);
  });

  it("retains local guest data intact when upload or DB upsert fails mid-migration", async () => {
    const clearGuestData = vi.fn(async () => {});
    const receiptBlob = new Blob(["compressed-webp"], { type: "image/webp" });

    const client = {
      storage: {
        from: vi.fn(() => ({
          upload: vi.fn(async () => ({ error: null })),
        })),
      },
      from: vi.fn((table: string) => {
        if (table === "profiles") {
          return {
            select: vi.fn(() => ({
              eq: vi.fn(() => ({
                maybeSingle: vi.fn(async () => ({ data: { id: "user-123" }, error: null })),
              })),
            })),
          };
        }
        if (table === "subscriptions") {
          return {
            upsert: vi.fn(async () => ({ error: { message: "Network timeout" } })),
          };
        }
        throw new Error(`Unexpected table ${table}`);
      }),
    } as unknown as SupabaseClient;

    const store: GuestSnapshotStore = {
      listSubscriptions: () => [sampleSub],
      listWarranties: () => [sampleWarranty],
      getPreferences: () => DEFAULT_USER_PREFERENCES,
      getReceiptBlob: async () => receiptBlob,
      clearGuestData,
    };

    await expect(
      migrateGuestToCloud(client, { id: "user-123" }, store),
    ).rejects.toThrow(/Network timeout/);

    expect(clearGuestData).not.toHaveBeenCalled();
  });
});
