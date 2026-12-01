import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppShell } from "@/components/layout/AppShell";
import { AppProviders } from "@/context/AppProviders";

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
}));

describe("AppShell UI", () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.dir = "ltr";
    document.documentElement.lang = "en";
  });

  it("renders Guest Mode banner, navigation links, and supports dismissing banner and switching to Arabic RTL", async () => {
    const user = userEvent.setup();
    render(
      <AppProviders>
        <AppShell>
          <div>Child Content</div>
        </AppShell>
      </AppProviders>,
    );

    expect(
      screen.getByText(/Sign in with Google \/ Email to back up receipts/i),
    ).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: /Subscriptions/i }).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByRole("link", { name: /Warranties/i }).length).toBeGreaterThanOrEqual(1);

    await user.click(screen.getByRole("button", { name: /Dismiss/i }));
    await waitFor(() => {
      expect(
        screen.queryByText(/Sign in with Google \/ Email to back up receipts/i),
      ).not.toBeInTheDocument();
    });

    const langButtons = screen.getAllByRole("button", { name: /Language/i });
    expect(langButtons[0]).toHaveTextContent(/عربي/);
    expect(langButtons[0]).toHaveTextContent(/EN/);
    await user.click(langButtons[0]);
    expect(document.documentElement.dir).toBe("rtl");
    expect(document.documentElement.lang).toBe("ar");
    expect(screen.getAllByRole("link", { name: /الاشتراكات/i }).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByRole("link", { name: /الضمانات/i }).length).toBeGreaterThanOrEqual(1);
  });
});
