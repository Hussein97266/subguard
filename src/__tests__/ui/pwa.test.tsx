import { readFileSync } from "node:fs";
import path from "node:path";
import React from "react";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import manifest from "@/app/manifest";
import { AppShell } from "@/components/layout/AppShell";
import { AppProviders } from "@/context/AppProviders";
import { LOCALE_STORAGE_KEY } from "@/context/I18nContext";

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
}));

function readPngDimensions(filePath: string): { width: number; height: number } {
  const buf = readFileSync(filePath);
  // Check PNG signature
  expect(buf.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  return { width, height };
}

describe("PWA manifest, icons, service worker, and install prompt", () => {
  const originalUserAgent = navigator.userAgent;
  const originalMaxTouchPoints = navigator.maxTouchPoints;
  const originalMatchMedia = window.matchMedia;
  const originalServiceWorker = navigator.serviceWorker;

  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    Object.defineProperty(navigator, "userAgent", {
      value: originalUserAgent,
      configurable: true,
    });
    Object.defineProperty(navigator, "maxTouchPoints", {
      value: originalMaxTouchPoints,
      configurable: true,
    });
    Object.defineProperty(navigator, "standalone", {
      value: undefined,
      configurable: true,
    });
    Object.defineProperty(window, "matchMedia", {
      value: originalMatchMedia,
      configurable: true,
    });
    if (originalServiceWorker === undefined) {
      delete (navigator as unknown as Record<string, unknown>).serviceWorker;
    } else {
      Object.defineProperty(navigator, "serviceWorker", {
        value: originalServiceWorker,
        configurable: true,
      });
    }
    vi.restoreAllMocks();
  });

  it("provides valid manifest config, exact PNG icon dimensions, and public/sw.js", () => {
    const m = manifest();
    expect(m.name).toBe("SubGuard");
    expect(m.short_name).toBe("SubGuard");
    expect(m.display).toBe("standalone");
    expect(m.start_url).toBe("/");

    const root = process.cwd();
    expect(readPngDimensions(path.join(root, "public/icons/icon-192x192.png"))).toEqual({
      width: 192,
      height: 192,
    });
    expect(readPngDimensions(path.join(root, "public/icons/icon-512x512.png"))).toEqual({
      width: 512,
      height: 512,
    });
    expect(readPngDimensions(path.join(root, "public/icons/apple-touch-icon.png"))).toEqual({
      width: 180,
      height: 180,
    });

    const swSource = readFileSync(path.join(root, "public/sw.js"), "utf8");
    expect(swSource).toContain('addEventListener("fetch"');
    expect(swSource).toContain("subguard-pwa-");
  });

  it("registers /sw.js and triggers Android/Chrome beforeinstallprompt then hides once accepted", async () => {
    const registerSpy = vi.fn(async () => ({ scope: "/" }));
    Object.defineProperty(navigator, "serviceWorker", {
      value: { register: registerSpy },
      configurable: true,
    });

    const user = userEvent.setup();
    render(
      <AppProviders>
        <AppShell>
          <div>Home</div>
        </AppShell>
      </AppProviders>,
    );

    await waitFor(() => {
      expect(registerSpy).toHaveBeenCalledWith("/sw.js", { scope: "/" });
    });

    // Hidden before beforeinstallprompt fires on desktop/non-iOS
    expect(screen.queryByRole("button", { name: /Install App/i })).not.toBeInTheDocument();

    const promptSpy = vi.fn(async () => {});
    const installEvent = new Event("beforeinstallprompt", { cancelable: true });
    Object.assign(installEvent, {
      prompt: promptSpy,
      userChoice: Promise.resolve({ outcome: "accepted", platform: "web" }),
    });

    act(() => {
      window.dispatchEvent(installEvent);
    });

    expect(installEvent.defaultPrevented).toBe(true);
    const installBtn = await screen.findByRole("button", { name: /Install App/i });
    await user.click(installBtn);

    expect(promptSpy).toHaveBeenCalledTimes(1);
    await waitFor(() => {
      expect(screen.queryByRole("button", { name: /Install App/i })).not.toBeInTheDocument();
    });
  });

  it("shows iOS Safari share hint when tapped in Safari browser and hides when running standalone", async () => {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, "ar");
    Object.defineProperty(navigator, "userAgent", {
      value:
        "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
      configurable: true,
    });

    const user = userEvent.setup();
    const { unmount } = render(
      <AppProviders>
        <AppShell>
          <div>Home</div>
        </AppShell>
      </AppProviders>,
    );

    const iosInstallBtn = await screen.findByRole("button", { name: /تثبيت التطبيق/i });
    await user.click(iosInstallBtn);

    expect(await screen.findByRole("dialog")).toHaveTextContent(/إضافة إلى الشاشة الرئيسية/);
    await user.click(screen.getByRole("button", { name: /فهمت/i }));
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
    unmount();

    // Verify Install button disappears completely when running in standalone PWA mode
    Object.defineProperty(window, "matchMedia", {
      value: vi.fn((query: string) => ({
        matches: query === "(display-mode: standalone)",
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
      configurable: true,
    });

    render(
      <AppProviders>
        <AppShell>
          <div>Home</div>
        </AppShell>
      </AppProviders>,
    );

    expect(await screen.findByText(/يتم حفظ بياناتك محلياً/i)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /تثبيت التطبيق/i })).not.toBeInTheDocument();
  });
});
