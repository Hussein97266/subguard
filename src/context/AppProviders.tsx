"use client";

import React from "react";
import { ServiceWorkerRegister } from "@/components/pwa/ServiceWorkerRegister";
import { AppDataProvider } from "./AppDataContext";
import { I18nProvider } from "./I18nContext";
import { PwaInstallProvider } from "./PwaInstallContext";
import { ThemeProvider } from "./ThemeContext";

export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider>
      <I18nProvider>
        <PwaInstallProvider>
          <AppDataProvider>
            <ServiceWorkerRegister />
            {children}
          </AppDataProvider>
        </PwaInstallProvider>
      </I18nProvider>
    </ThemeProvider>
  );
}
