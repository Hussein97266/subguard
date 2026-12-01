"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CreditCard,
  Languages,
  LayoutDashboard,
  Moon,
  Settings,
  Shield,
  ShieldCheck,
  Sun,
} from "lucide-react";
import { useAppData } from "@/context/AppDataContext";
import { useI18n } from "@/context/I18nContext";
import { useTheme } from "@/context/ThemeContext";
import { InstallAppButton } from "@/components/pwa/InstallAppButton";
import { AuthModal } from "./AuthModal";
import { GuestSyncBanner } from "./GuestSyncBanner";

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? "/";
  const { locale, t, toggleLocale } = useI18n();
  const { resolvedTheme, toggleTheme } = useTheme();
  const { mode, user, isSupabaseEnabled, openAuthModal, signOut } = useAppData();

  const navItems = [
    { href: "/", label: t.nav.dashboard, icon: LayoutDashboard },
    { href: "/subscriptions", label: t.nav.subscriptions, icon: CreditCard },
    { href: "/warranties", label: t.nav.warranties, icon: ShieldCheck },
    { href: "/settings", label: t.nav.settings, icon: Settings },
  ];

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  const activeNavItem = navItems.find((item) => isActive(item.href)) ?? navItems[0];

  const modeBadgeLabel =
    mode === "cloud"
      ? t.settings.modeCloud
      : isSupabaseEnabled
        ? t.settings.modeGuest
        : t.settings.modeLocalDev;

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground md:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 md:shrink-0 md:flex-col md:border-e md:border-slate-200/80 md:bg-white md:dark:border-slate-800 md:dark:bg-slate-900/90">
        <div className="flex items-center gap-3 border-b border-slate-200/80 px-5 py-5 dark:border-slate-800">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm">
            <Shield className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <span className="block text-base font-bold tracking-tight text-slate-900 dark:text-white">
              {t.meta.appName}
            </span>
            <span className="block truncate text-[11px] text-slate-500 dark:text-slate-400">
              {t.meta.tagline}
            </span>
          </div>
        </div>

        <nav aria-label={t.nav.primaryNav} className="flex-1 space-y-1 px-3 py-4">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                  active
                    ? "bg-emerald-500/12 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-slate-100"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="space-y-3 border-t border-slate-200/80 p-4 dark:border-slate-800">
          <div className="rounded-xl bg-slate-100/80 px-3 py-2.5 text-xs dark:bg-slate-800/70">
            <div className="flex items-center justify-between gap-2">
              <span className="truncate font-medium text-slate-700 dark:text-slate-300">
                {modeBadgeLabel}
              </span>
              <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-500" />
            </div>
            {user?.email && (
              <p className="mt-1 truncate text-[11px] text-slate-500 dark:text-slate-400">
                {user.email}
              </p>
            )}
            {mode === "guest" ? (
              <button
                type="button"
                onClick={openAuthModal}
                className="mt-1.5 text-start text-[11px] font-medium text-emerald-700 hover:underline dark:text-emerald-400"
              >
                {t.settings.signInBtn}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void signOut()}
                className="mt-1.5 text-start text-[11px] font-medium text-slate-600 hover:underline dark:text-slate-400"
              >
                {t.settings.signOutBtn}
              </button>
            )}
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Responsive Top Header Bar (Desktop & Mobile) */}
        <header className="safe-header-top sticky top-0 z-30 flex items-center justify-between gap-2 border-b border-slate-200/80 bg-white/95 px-4 pb-3 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <Link href="/" className="flex items-center gap-2.5 md:hidden">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-600 text-white">
                <Shield className="h-4 w-4" />
              </div>
              <span className="text-base font-bold tracking-tight text-slate-900 dark:text-white">
                {t.meta.appName}
              </span>
            </Link>

            <div className="hidden min-w-0 items-center gap-2 md:flex">
              <activeNavItem.icon className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span className="truncate text-sm font-semibold text-slate-800 dark:text-slate-100">
                {activeNavItem.label}
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <InstallAppButton variant="header" />

            <button
              type="button"
              onClick={toggleLocale}
              aria-label={t.common.language}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 sm:px-3"
            >
              <Languages className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              <span
                className={
                  locale === "ar"
                    ? "text-emerald-700 dark:text-emerald-400"
                    : "text-slate-500 dark:text-slate-400"
                }
              >
                عربي
              </span>
              <span className="text-slate-300 dark:text-slate-600">/</span>
              <span
                className={
                  locale === "en"
                    ? "text-emerald-700 dark:text-emerald-400"
                    : "text-slate-500 dark:text-slate-400"
                }
              >
                EN
              </span>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={
                resolvedTheme === "dark" ? t.common.lightMode : t.common.darkMode
              }
              className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              {resolvedTheme === "dark" ? (
                <>
                  <Sun className="h-4 w-4 text-amber-400" />
                  <span className="hidden sm:inline">{t.common.lightMode}</span>
                </>
              ) : (
                <>
                  <Moon className="h-4 w-4 text-slate-600" />
                  <span className="hidden sm:inline">{t.common.darkMode}</span>
                </>
              )}
            </button>
          </div>
        </header>

        <GuestSyncBanner />

        <main className="pb-mobile-nav-safe mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 md:pb-8">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label={t.nav.mobileNav}
        className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-slate-200/90 bg-white/95 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95 md:hidden"
      >
        <div className="grid grid-cols-4">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-[52px] min-w-0 flex-col items-center justify-center gap-1 px-1 py-2 text-[11px] font-medium transition ${
                  active
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
                }`}
              >
                <Icon className="h-5 w-5 shrink-0" />
                <span className="max-w-full truncate">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>

      <AuthModal />
    </div>
  );
}
