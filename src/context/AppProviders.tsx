"use client";

import React from "react";
import { AppDataProvider } from "./AppDataContext";
import { I18nProvider } from "./I18nContext";
import { ThemeProvider } from "./ThemeContext";

export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider>
      <I18nProvider>
        <AppDataProvider>{children}</AppDataProvider>
      </I18nProvider>
    </ThemeProvider>
  );
}
