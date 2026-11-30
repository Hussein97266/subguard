import { beforeEach, describe, expect, it, vi } from "vitest";
import { compressReceiptImage } from "@/lib/domain/imageCompression";
import {
  createGuestVaultRepository,
  getGuestReceiptBlob,
} from "@/lib/storage/guestStorage";

describe("GuestVaultRepository", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("performs Subscription CRUD and rejects unsafe cancel URLs", async () => {
    const repo = createGuestVaultRepository();

    const created = await repo.subscriptions.create({
      name: "  Netflix  ",
      category: "streaming",
      amount: 15.49,
      currency: "USD",
      billingCycle: "monthly",
      isFreeTrial: false,
      nextRenewalDate: "2026-12-05",
      reminderDaysBefore: 2,
      cancelUrl: "javascript:alert(1)",
      notes: "Family",
    });

    expect(created.id).toBeTruthy();
    expect(created.name).toBe("Netflix");
    expect(created.cancelUrl).toBeNull();

    const list1 = await repo.subscriptions.list();
    expect(list1).toHaveLength(1);

    const updated = await repo.subscriptions.update(created.id, {
      amount: 19.99,
      cancelUrl: "https://www.netflix.com/cancelplan",
      status: "paused",
    });
    expect(updated.amount).toBe(19.99);
    expect(updated.cancelUrl).toBe("https://www.netflix.com/cancelplan");
    expect(updated.status).toBe("paused");

    await repo.subscriptions.remove(created.id);
    expect(await repo.subscriptions.list()).toHaveLength(0);
  });

  it("performs Warranty CRUD with IndexedDB receipt storage and cleanup", async () => {
    const createUrlSpy = vi.fn(() => "blob:mock-receipt-url");
    const revokeUrlSpy = vi.fn();
    vi.stubGlobal("URL", {
      ...URL,
      createObjectURL: createUrlSpy,
      revokeObjectURL: revokeUrlSpy,
    });

    try {
      const repo = createGuestVaultRepository();
      const fakeBlob = new Blob(["receipt-image-bytes"], { type: "image/webp" });

      const created = await repo.warranties.create(
        {
          productName: "MacBook Pro",
          retailer: "Apple",
          purchaseDate: "2026-01-31",
          warrantyMonths: 1,
          price: 1999,
          currency: "USD",
          serialNumber: "ABC123",
        },
        fakeBlob,
      );

      expect(created.expiryDate).toBe("2026-02-28");
      expect(created.localReceiptKey).toBe(`receipt:${created.id}`);

      const storedBlob = await getGuestReceiptBlob(created.localReceiptKey!);
      expect(storedBlob).not.toBeNull();
      expect(storedBlob?.size).toBe(fakeBlob.size);

      const url = await repo.warranties.getReceiptUrl(created);
      expect(url).toBe("blob:mock-receipt-url");

      const removedReceipt = await repo.warranties.update(
        created.id,
        { warrantyMonths: 12 },
        null,
        true,
      );
      expect(removedReceipt.expiryDate).toBe("2027-01-31");
      expect(removedReceipt.localReceiptKey).toBeNull();
      expect(await getGuestReceiptBlob(`receipt:${created.id}`)).toBeNull();

      await repo.warranties.remove(created.id);
      expect(await repo.warranties.list()).toHaveLength(0);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("updates Guest preferences cleanly", async () => {
    const repo = createGuestVaultRepository();
    const initial = await repo.preferences.get();
    expect(initial.defaultCurrency).toBe("USD");

    const updated = await repo.preferences.update({
      defaultCurrency: "SAR",
      guestBannerDismissed: true,
    });
    expect(updated.defaultCurrency).toBe("SAR");
    expect(updated.guestBannerDismissed).toBe(true);
  });

  it("falls back gracefully in compressReceiptImage when canvas decode is unavailable", async () => {
    const file = new File(["hello-img"], "receipt.jpg", { type: "image/jpeg" });
    const compressed = await compressReceiptImage(file);
    expect(compressed.blob).toBe(file);
    expect(compressed.compressedSize).toBe(file.size);
    expect(compressed.mimeType).toBe("image/jpeg");
  });
});
