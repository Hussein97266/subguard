import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import {
  CloudPreferencesRepository,
  CloudSubscriptionRepository,
  CloudWarrantyRepository,
  mapSubscriptionRowToDomain,
  mapWarrantyRowToDomain,
} from "@/lib/storage/cloudStorage";

function createMockSupabase() {
  const storageUpload = vi.fn(async () => ({ data: { path: "u1/w1.webp" }, error: null }));
  const storageRemove = vi.fn(async () => ({ data: [], error: null }));
  const createSignedUrl = vi.fn(async () => ({
    data: { signedUrl: "https://example.supabase.co/storage/v1/object/sign/receipts/u1/w1.webp?token=abc" },
    error: null,
  }));

  const from = vi.fn();

  const client = {
    from,
    storage: {
      from: vi.fn(() => ({
        upload: storageUpload,
        remove: storageRemove,
        createSignedUrl,
      })),
    },
  } as unknown as SupabaseClient;

  return { client, from, storageUpload, storageRemove, createSignedUrl };
}

describe("Cloud repositories and mappers", () => {
  it("maps subscription rows cleanly and sanitizes unsafe URLs", () => {
    const mapped = mapSubscriptionRowToDomain({
      id: "sub-1",
      user_id: "user-1",
      name: "Netflix",
      category: "streaming",
      amount: "15.49",
      currency: "USD",
      billing_cycle: "monthly",
      is_free_trial: false,
      next_renewal_date: "2026-12-10",
      reminder_days_before: 2,
      cancel_url: "javascript:alert(1)",
      notes: "",
      status: "active",
      last_reminded_for_date: null,
      created_at: "2026-11-01T00:00:00Z",
      updated_at: "2026-11-01T00:00:00Z",
    });

    expect(mapped.amount).toBe(15.49);
    expect(mapped.cancelUrl).toBeNull();
  });

  it("performs CloudSubscriptionRepository CRUD queries", async () => {
    const { client, from } = createMockSupabase();
    const row = {
      id: "sub-1",
      user_id: "user-1",
      name: "Claude Pro",
      category: "ai",
      amount: 20,
      currency: "USD",
      billing_cycle: "monthly",
      is_free_trial: true,
      next_renewal_date: "2026-12-05",
      reminder_days_before: 2,
      cancel_url: "https://claude.ai/settings/billing",
      notes: "",
      status: "active",
      last_reminded_for_date: null,
      created_at: "2026-11-29T00:00:00Z",
      updated_at: "2026-11-29T00:00:00Z",
    };

    from.mockImplementation(() => ({
      insert: vi.fn(() => ({
        select: vi.fn(() => ({
          single: vi.fn(async () => ({ data: row, error: null })),
        })),
      })),
      select: vi.fn(() => ({
        eq: vi.fn(() => ({
          order: vi.fn(async () => ({ data: [row], error: null })),
        })),
      })),
      delete: vi.fn(() => ({
        eq: vi.fn(() => ({
          eq: vi.fn(async () => ({ error: null })),
        })),
      })),
    }));

    const repo = new CloudSubscriptionRepository(client, "user-1");
    const created = await repo.create({
      id: "sub-1",
      name: "Claude Pro",
      category: "ai",
      amount: 20,
      currency: "USD",
      billingCycle: "monthly",
      isFreeTrial: true,
      nextRenewalDate: "2026-12-05",
      reminderDaysBefore: 2,
      cancelUrl: "https://claude.ai/settings/billing",
    });

    expect(created.name).toBe("Claude Pro");
    const listed = await repo.list();
    expect(listed).toHaveLength(1);
    await repo.remove("sub-1");
  });

  it("uploads warranty receipt to private bucket, rolls back storage on DB error, and signs URLs", async () => {
    const { client, from, storageUpload, storageRemove, createSignedUrl } = createMockSupabase();
    const repo = new CloudWarrantyRepository(client, "user-1");
    const blob = new Blob(["receipt"], { type: "image/webp" });

    // Case 1: DB insert fails -> cleans up uploaded receipt
    from.mockImplementationOnce(() => ({
      insert: vi.fn(() => ({
        select: vi.fn(() => ({
          single: vi.fn(async () => ({ data: null, error: { message: "RLS denied" } })),
        })),
      })),
    }));

    await expect(
      repo.create(
        {
          id: "war-fail",
          productName: "Laptop",
          purchaseDate: "2026-01-15",
          warrantyMonths: 12,
          currency: "USD",
        },
        blob,
      ),
    ).rejects.toThrow(/RLS denied/);
    expect(storageUpload).toHaveBeenCalledTimes(1);
    expect(storageRemove).toHaveBeenCalledWith(["user-1/war-fail.webp"]);

    // Case 2: Success + signed URL
    const warRow = {
      id: "war-1",
      user_id: "user-1",
      product_name: "LG OLED TV",
      retailer: "Best Buy",
      purchase_date: "2026-01-15",
      warranty_months: 24,
      expiry_date: "2028-01-15",
      price: "1499.00",
      currency: "USD",
      serial_number: "SN-1",
      receipt_path: "user-1/war-1.webp",
      notes: "",
      last_reminded_for_date: null,
      created_at: "2026-11-29T00:00:00Z",
      updated_at: "2026-11-29T00:00:00Z",
    };

    from.mockImplementationOnce(() => ({
      insert: vi.fn(() => ({
        select: vi.fn(() => ({
          single: vi.fn(async () => ({ data: warRow, error: null })),
        })),
      })),
    }));

    const created = await repo.create(
      {
        id: "war-1",
        productName: "LG OLED TV",
        retailer: "Best Buy",
        purchaseDate: "2026-01-15",
        warrantyMonths: 24,
        price: 1499,
        currency: "USD",
        serialNumber: "SN-1",
      },
      blob,
    );

    expect(created.receiptPath).toBe("user-1/war-1.webp");
    const signedUrl = await repo.getReceiptUrl(created);
    expect(signedUrl).toContain("https://example.supabase.co");
    expect(createSignedUrl).toHaveBeenCalledWith("user-1/war-1.webp", 300);

    const mapped = mapWarrantyRowToDomain(warRow);
    expect(mapped.price).toBe(1499);
  });

  it("loads and updates CloudPreferencesRepository against profiles table", async () => {
    window.localStorage.clear();
    const { client, from } = createMockSupabase();
    const updateEq = vi.fn(async () => ({ error: null }));

    from.mockImplementation(() => ({
      select: vi.fn(() => ({
        eq: vi.fn(() => ({
          maybeSingle: vi.fn(async () => ({
            data: {
              id: "user-1",
              email: "user@example.com",
              default_currency: "SAR",
              email_reminders_enabled: false,
              plan_tier: "pro",
              created_at: "2026-11-29T00:00:00Z",
            },
            error: null,
          })),
        })),
      })),
      update: vi.fn(() => ({
        eq: updateEq,
      })),
    }));

    const repo = new CloudPreferencesRepository(client, "user-1", "user@example.com");
    const prefs = await repo.get();
    expect(prefs.defaultCurrency).toBe("SAR");
    expect(prefs.emailRemindersEnabled).toBe(false);
    expect(prefs.planTier).toBe("pro");

    await repo.update({ defaultCurrency: "AED" });
    expect(updateEq).toHaveBeenCalledWith("id", "user-1");
  });
});
