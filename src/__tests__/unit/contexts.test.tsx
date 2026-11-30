import React from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { AppProviders } from "@/context/AppProviders";
import { useI18n } from "@/context/I18nContext";
import { useTheme } from "@/context/ThemeContext";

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

describe("ThemeProvider and I18nProvider", () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.classList.remove("dark");
    document.documentElement.lang = "en";
    document.documentElement.dir = "ltr";
  });

  it("toggles between EN (LTR) and AR (RTL) and between Light and Dark themes", async () => {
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
    expect(screen.getByTestId("nav-label")).toHaveTextContent("لوحة التحكم");

    await user.click(screen.getByText("toggle-theme"));
    expect(screen.getByTestId("theme")).toHaveTextContent("dark");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
  });
});
