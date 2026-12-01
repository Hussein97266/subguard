import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import SubscriptionsPage from "@/app/subscriptions/page";
import { AppProviders } from "@/context/AppProviders";
import { LOCALE_STORAGE_KEY } from "@/context/I18nContext";
import * as icsModule from "@/lib/domain/icsGenerator";

vi.mock("next/navigation", () => ({
  usePathname: () => "/subscriptions",
}));

describe("SubscriptionsPage UI", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("adds a subscription from a 1-tap global template and triggers .ics download", async () => {
    const user = userEvent.setup();
    const icsSpy = vi
      .spyOn(icsModule, "downloadSubscriptionIcs")
      .mockImplementation(() => {});

    render(
      <AppProviders>
        <SubscriptionsPage />
      </AppProviders>,
    );

    const templatesBtn = await screen.findAllByRole("button", { name: /1-Tap Templates/i });
    await user.click(templatesBtn[0]);

    const searchInput = await screen.findByPlaceholderText(/Search Netflix/i);
    await user.type(searchInput, "Claude");

    const claudeTemplate = await screen.findByRole("button", { name: /Claude Pro/i });
    await user.click(claudeTemplate);

    // Pre-filled modal checks
    const nameInput = await screen.findByLabelText(/Service Name/i);
    expect(nameInput).toHaveValue("Claude Pro");
    const cancelUrlInput = screen.getByLabelText(/Official Cancel URL/i);
    expect(cancelUrlInput).toHaveValue("https://claude.ai/settings/billing");

    // Mark as Free Trial and save
    const trialCheckbox = screen.getByLabelText(/This is a Free Trial/i);
    await user.click(trialCheckbox);
    await user.click(screen.getByRole("button", { name: /^Save$/i }));

    await waitFor(() => {
      expect(screen.getByText("Claude Pro")).toBeInTheDocument();
    });
    expect(screen.getByText("Free Trial")).toBeInTheDocument();

    // Test Add to Calendar (.ics) trigger
    const icsButton = screen.getByRole("button", { name: /Add to Calendar/i });
    await user.click(icsButton);
    expect(icsSpy).toHaveBeenCalledTimes(1);
    expect(icsSpy.mock.calls[0][0].name).toBe("Claude Pro");

    // Test Delete flow
    await user.click(screen.getByRole("button", { name: /Delete Claude Pro/i }));
    await waitFor(() => {
      expect(screen.queryByText("Claude Pro")).not.toBeInTheDocument();
    });

    icsSpy.mockRestore();
  });

  it("renders SubscriptionsPage and localized validation messages in Arabic RTL", async () => {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, "ar");
    const user = userEvent.setup();

    render(
      <AppProviders>
        <SubscriptionsPage />
      </AppProviders>,
    );

    expect(
      await screen.findByRole("heading", { name: /الاشتراكات والتجارب المجانية/i }),
    ).toBeInTheDocument();

    const customBtns = screen.getAllByRole("button", { name: /اشتراك مخصص/i });
    await user.click(customBtns[0]);

    expect(
      await screen.findByRole("heading", { name: /إضافة اشتراك أو تجربة مجانية/i }),
    ).toBeInTheDocument();

    // Enter whitespace only to verify localized Arabic client validation
    await user.type(screen.getByLabelText(/اسم الخدمة/i), "   ");
    await user.type(screen.getByLabelText(/المبلغ/i), "10");
    await user.click(screen.getByRole("button", { name: /^حفظ$/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent("اسم الخدمة مطلوب.");
  });
});
