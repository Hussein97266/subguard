import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Session, SupabaseClient } from "@supabase/supabase-js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AppProviders } from "@/context/AppProviders";
import { LOCALE_STORAGE_KEY, useI18n } from "@/context/I18nContext";
import { useTheme } from "@/context/ThemeContext";
import * as supabaseClientModule from "@/lib/supabase/client";

function Harness() {
  const { locale, dir, t, toggleLocale } = useI18n();
  const { resolvedTheme, toggleTheme } = useTheme();

  return (
    <div>
      <span data-testid="locale">{locale}</span>
      <span data-testid="dir">{dir}</span>
      <span data-testid="nav-label">{t.nav.dashboard}</span>
      <span data-testid="theme">{resolvedTheme}</span>
      <button onClick={toggleLocale}>toggle-locale</button>
      <button onClick={toggleTheme}>toggle-theme</button>
    </div>
  );
}

describe("ThemeProvider, I18nProvider, and Supabase user_metadata language sync", () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.classList.remove("dark");
    document.documentElement.lang = "en";
    document.documentElement.dir = "ltr";
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("toggles between EN (LTR) and AR (RTL), persists to localStorage, and toggles Light/Dark themes", async () => {
    const user = userEvent.setup();
    render(
      <AppProviders>
        <Harness />
      </AppProviders>,
    );

    expect(screen.getByTestId("locale")).toHaveTextContent("en");
    expect(screen.getByTestId("dir")).toHaveTextContent("ltr");
    expect(screen.getByTestId("nav-label")).toHaveTextContent("Dashboard");
    expect(screen.getByTestId("theme")).toHaveTextContent("light");

    await user.click(screen.getByText("toggle-locale"));
    expect(screen.getByTestId("locale")).toHaveTextContent("ar");
    expect(screen.getByTestId("dir")).toHaveTextContent("rtl");
    expect(document.documentElement.dir).toBe("rtl");
    expect(document.documentElement.lang).toBe("ar");
    expect(window.localStorage.getItem(LOCALE_STORAGE_KEY)).toBe("ar");
    expect(screen.getByTestId("nav-label")).toHaveTextContent("لوحة التحكم");

    await user.click(screen.getByText("toggle-theme"));
    expect(screen.getByTestId("theme")).toHaveTextContent("dark");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
  });

  it("restores language from Supabase Auth user_metadata and syncs updates back to user_metadata.language", async () => {
    const updateUser = vi.fn(async () => ({ data: { user: null }, error: null }));
    const mockSession = {
      user: {
        id: "user-ar",
        email: "user@example.com",
        user_metadata: { language: "ar" },
      },
    } as unknown as Session;

    const mockSupabase = {
      auth: {
        getSession: vi.fn(async () => ({ data: { session: mockSession } })),
        onAuthStateChange: vi.fn(() => ({
          data: { subscription: { unsubscribe: vi.fn() } },
        })),
        updateUser,
      },
      from: vi.fn((table: string) => {
        if (table === "profiles") {
          return {
            select: vi.fn(() => ({
              eq: vi.fn(() => ({
                maybeSingle: vi.fn(async () => ({
                  data: {
                    id: "user-ar",
                    email: "user@example.com",
                    default_currency: "USD",
                    email_reminders_enabled: true,
                    plan_tier: "free",
                    created_at: "2026-12-01T00:00:00Z",
                  },
                  error: null,
                })),
              })),
            })),
          };
        }
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              order: vi.fn(async () => ({ data: [], error: null })),
            })),
          })),
        };
      }),
    } as unknown as SupabaseClient;

    vi.spyOn(supabaseClientModule, "getSupabaseBrowserClient").mockReturnValue(mockSupabase);

    const user = userEvent.setup();
    render(
      <AppProviders>
        <Harness />
      </AppProviders>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("locale")).toHaveTextContent("ar");
    });
    expect(document.documentElement.dir).toBe("rtl");
    expect(document.documentElement.lang).toBe("ar");
    expect(window.localStorage.getItem(LOCALE_STORAGE_KEY)).toBe("ar");
    expect(updateUser).not.toHaveBeenCalled();

    // Switching back to English updates both localStorage and Supabase user_metadata.language
    await user.click(screen.getByText("toggle-locale"));

    await waitFor(() => {
      expect(updateUser).toHaveBeenCalledWith({ data: { language: "en" } });
    });
    expect(screen.getByTestId("locale")).toHaveTextContent("en");
    expect(document.documentElement.dir).toBe("ltr");
    expect(window.localStorage.getItem(LOCALE_STORAGE_KEY)).toBe("en");
  });
});
