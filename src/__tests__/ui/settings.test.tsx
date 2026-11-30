import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import SettingsPage from "@/app/settings/page";
import SubscriptionsPage from "@/app/subscriptions/page";
import WarrantiesPage from "@/app/warranties/page";
import { AppProviders } from "@/context/AppProviders";
import * as exportModule from "@/lib/domain/exportData";
import { createGuestVaultRepository } from "@/lib/storage/guestStorage";

vi.mock("next/navigation", () => ({
  usePathname: () => "/settings",
}));

describe("SettingsPage and completely free unlimited usage", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.restoreAllMocks();
  });

  it("toggles email reminders, triggers JSON/CSV exports, and shows zero Plan/Limits/Pro UI in EN and AR", async () => {
    const user = userEvent.setup();
    const jsonSpy = vi.spyOn(exportModule, "downloadJsonBackup").mockImplementation(() => {});
    const csvSpy = vi.spyOn(exportModule, "downloadCsvExport").mockImplementation(() => {});

    render(
      <AppProviders>
        <SettingsPage />
      </AppProviders>,
    );

    const alertsToggle = await screen.findByRole("checkbox", {
      name: /Automated Email Alerts/i,
    });
    expect(alertsToggle).toBeChecked();
    await user.click(alertsToggle);
    expect(alertsToggle).not.toBeChecked();

    await user.click(screen.getByRole("button", { name: /Export JSON/i }));
    await user.click(screen.getByRole("button", { name: /Export CSV/i }));
    expect(jsonSpy).toHaveBeenCalledTimes(1);
    expect(csvSpy).toHaveBeenCalledTimes(1);

    // Ensure no Plan, Limits, or Upgrade UI exists in English
    expect(screen.queryByText(/Plan & Limits/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Upgrade to Pro/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Free Plan/i)).not.toBeInTheDocument();

    // Switch to Arabic and confirm no Arabic Plan/Limits/Upgrade UI exists either
    await user.click(screen.getByRole("button", { name: /العربية/i }));
    expect(screen.queryByText(/الباقة والحدود/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/الترقية إلى Pro/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/الباقة المجانية/i)).not.toBeInTheDocument();
  });

  it("allows unlimited subscriptions and warranties without any limits or upgrade modal", async () => {
    process.env.NEXT_PUBLIC_ENFORCE_LIMITS = "true";
    const user = userEvent.setup();
    const repo = createGuestVaultRepository();

    for (let i = 1; i <= 6; i += 1) {
      await repo.subscriptions.create({
        name: `Service ${i}`,
        category: "other",
        amount: 10,
        currency: "USD",
        billingCycle: "monthly",
        isFreeTrial: false,
        nextRenewalDate: "2026-12-10",
        reminderDaysBefore: 2,
      });
    }

    for (let i = 1; i <= 4; i += 1) {
      await repo.warranties.create({
        productName: `Device ${i}`,
        retailer: "Store",
        purchaseDate: "2026-10-01",
        warrantyMonths: 12,
        currency: "USD",
      });
    }

    const { unmount } = render(
      <AppProviders>
        <SubscriptionsPage />
      </AppProviders>,
    );

    await waitFor(() => {
      expect(screen.getByText("Service 6")).toBeInTheDocument();
    });

    await user.click(screen.getByRole("button", { name: /Custom Subscription/i }));
    expect(await screen.findByText(/Add Subscription or Free Trial/i)).toBeInTheDocument();
    unmount();

    render(
      <AppProviders>
        <WarrantiesPage />
      </AppProviders>,
    );

    await waitFor(() => {
      expect(screen.getByText("Device 4")).toBeInTheDocument();
    });

    await user.click(screen.getByRole("button", { name: /Add Warranty/i }));
    expect(await screen.findByText(/Add Product Warranty/i)).toBeInTheDocument();
  });
});
