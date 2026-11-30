import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import DashboardPage from "@/app/page";
import { AppProviders } from "@/context/AppProviders";
import { addCalendarDays, getTodayIsoDate } from "@/lib/domain/dates";
import { createGuestVaultRepository } from "@/lib/storage/guestStorage";

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
}));

describe("DashboardPage UI", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("renders multi-currency burn rate KPIs, 7-day urgent strip, and Cancel Now link", async () => {
    const repo = createGuestVaultRepository();
    const today = getTodayIsoDate();

    await repo.subscriptions.create({
      name: "Netflix",
      category: "streaming",
      amount: 15.5,
      currency: "USD",
      billingCycle: "monthly",
      isFreeTrial: false,
      nextRenewalDate: addCalendarDays(today, 2),
      reminderDaysBefore: 2,
      cancelUrl: "https://www.netflix.com/cancelplan",
    });

    await repo.subscriptions.create({
      name: "Claude Trial",
      category: "ai",
      amount: 20,
      currency: "EUR",
      billingCycle: "monthly",
      isFreeTrial: true,
      nextRenewalDate: addCalendarDays(today, 1),
      reminderDaysBefore: 2,
      cancelUrl: "https://claude.ai/settings/billing",
    });

    render(
      <AppProviders>
        <DashboardPage />
      </AppProviders>,
    );

    await waitFor(() => {
      expect(screen.getByText("$15.50")).toBeInTheDocument();
    });

    expect(screen.getByText("$186.00")).toBeInTheDocument();
    expect(screen.getByText("1 free trial(s) converting")).toBeInTheDocument();
    expect(screen.getByText("+€20.00/mo if not canceled")).toBeInTheDocument();

    // Upcoming in 7 days strip
    expect(screen.getByText("Claude Trial")).toBeInTheDocument();
    expect(screen.getByText("Tomorrow")).toBeInTheDocument();
    expect(screen.getByText("Netflix")).toBeInTheDocument();
    expect(screen.getByText("In 2 days")).toBeInTheDocument();

    const cancelLinks = screen.getAllByRole("link", { name: /Cancel Now/i });
    expect(cancelLinks).toHaveLength(2);
    expect(cancelLinks[0]).toHaveAttribute("href", "https://claude.ai/settings/billing");
    expect(cancelLinks[1]).toHaveAttribute("href", "https://www.netflix.com/cancelplan");
  });

  it("loads sample data in 1 click from empty state", async () => {
    const user = userEvent.setup();
    render(
      <AppProviders>
        <DashboardPage />
      </AppProviders>,
    );

    const loadButton = await screen.findByRole("button", { name: /Load Sample Data/i });
    await user.click(loadButton);

    await waitFor(() => {
      expect(screen.getByText("Claude Pro")).toBeInTheDocument();
    });
    expect(screen.getByText("Netflix")).toBeInTheDocument();
    expect(screen.getByText('MacBook Pro 14"')).toBeInTheDocument();
  });
});
