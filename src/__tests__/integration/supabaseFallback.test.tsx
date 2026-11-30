import React from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET as authCallbackGet } from "@/app/auth/callback/route";
import { AuthModal } from "@/components/layout/AuthModal";
import { AppProviders } from "@/context/AppProviders";
import { useAppData } from "@/context/AppDataContext";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

function AuthModalTrigger() {
  const { openAuthModal, mode, isSupabaseEnabled } = useAppData();
  return (
    <div>
      <span data-testid="mode">{mode}</span>
      <span data-testid="supa-enabled">{String(isSupabaseEnabled)}</span>
      <button type="button" onClick={openAuthModal}>
        Open Auth
      </button>
    </div>
  );
}

describe("Supabase unconfigured graceful fallback", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    window.localStorage.clear();
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.restoreAllMocks();
  });

  it("returns null clients and redirects /auth/callback cleanly when Supabase env vars are missing", async () => {
    expect(getSupabaseBrowserClient()).toBeNull();
    expect(createSupabaseAdminClient()).toBeNull();

    const response = await authCallbackGet(
      new Request("https://subguard.test/auth/callback?code=abc"),
    );
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe("https://subguard.test/?auth=unavailable");
  });

  it("renders Local Guest Mode notice in AuthModal without errors when unconfigured", async () => {
    const user = userEvent.setup();
    render(
      <AppProviders>
        <AuthModalTrigger />
        <AuthModal />
      </AppProviders>,
    );

    expect(screen.getByTestId("mode")).toHaveTextContent("guest");
    expect(screen.getByTestId("supa-enabled")).toHaveTextContent("false");

    await user.click(screen.getByRole("button", { name: /Open Auth/i }));
    expect(
      screen.getByText(/Local Guest Mode \(Cloud not configured\)/i),
    ).toBeInTheDocument();
  });
});
