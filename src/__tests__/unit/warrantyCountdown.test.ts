import { describe, expect, it } from "vitest";
import {
  computeWarrantyExpiryDate,
  DEFAULT_WARRANTY_ALERT_DAYS,
  evaluateWarrantyCountdown,
} from "@/lib/domain/warrantyCountdown";

describe("warrantyCountdown", () => {
  it("computes expiry dates accurately with end-of-month and leap year clamping", () => {
    expect(computeWarrantyExpiryDate("2026-01-31", 1)).toBe("2026-02-28");
    expect(computeWarrantyExpiryDate("2024-01-31", 1)).toBe("2024-02-29");
    expect(computeWarrantyExpiryDate("2025-05-15", 24)).toBe("2027-05-15");
  });

  it("classifies active, expiring_soon (<=30d), and expired warranties cleanly", () => {
    const active = evaluateWarrantyCountdown(
      {
        purchaseDate: "2026-01-01",
        warrantyMonths: 12,
        expiryDate: "2027-01-01",
      },
      "2026-11-29",
    );
    expect(active.daysRemaining).toBe(33);
    expect(active.status).toBe("active");
    expect(active.isWithinAlertWindow).toBe(false);
    expect(active.remainingPercent).toBeGreaterThan(0);

    const expiringSoon = evaluateWarrantyCountdown(
      {
        purchaseDate: "2025-12-20",
        warrantyMonths: 12,
        expiryDate: "2026-12-20",
      },
      "2026-11-29",
    );
    expect(expiringSoon.daysRemaining).toBe(21);
    expect(expiringSoon.status).toBe("expiring_soon");
    expect(expiringSoon.isWithinAlertWindow).toBe(false);

    const expired = evaluateWarrantyCountdown(
      {
        purchaseDate: "2025-11-01",
        warrantyMonths: 12,
        expiryDate: "2026-11-01",
      },
      "2026-11-29",
    );
    expect(expired.daysRemaining).toBe(-28);
    expect(expired.status).toBe("expired");
    expect(expired.remainingPercent).toBe(0);
    expect(expired.isWithinAlertWindow).toBe(false);
  });

  it("uses 14 days as the default warranty alert window", () => {
    expect(DEFAULT_WARRANTY_ALERT_DAYS).toBe(14);

    const at14Days = evaluateWarrantyCountdown(
      {
        purchaseDate: "2025-12-13",
        warrantyMonths: 12,
        expiryDate: "2026-12-13",
      },
      "2026-11-29",
    );
    expect(at14Days.daysRemaining).toBe(14);
    expect(at14Days.isWithinAlertWindow).toBe(true);

    const at15Days = evaluateWarrantyCountdown(
      {
        purchaseDate: "2025-12-14",
        warrantyMonths: 12,
        expiryDate: "2026-12-14",
      },
      "2026-11-29",
    );
    expect(at15Days.daysRemaining).toBe(15);
    expect(at15Days.isWithinAlertWindow).toBe(false);

    const onExpiryDay = evaluateWarrantyCountdown(
      {
        purchaseDate: "2025-11-29",
        warrantyMonths: 12,
        expiryDate: "2026-11-29",
      },
      "2026-11-29",
    );
    expect(onExpiryDay.daysRemaining).toBe(0);
    expect(onExpiryDay.status).toBe("expiring_soon");
    expect(onExpiryDay.isWithinAlertWindow).toBe(true);
  });
});
