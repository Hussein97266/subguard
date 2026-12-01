"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import { PlusSquare, Share, Smartphone, X } from "lucide-react";
import { useI18n } from "./I18nContext";

export interface BeforeInstallPromptEvent extends Event {
  readonly platforms?: string[];
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

interface PwaInstallContextValue {
  isStandalone: boolean;
  isIos: boolean;
  hasNativePrompt: boolean;
  canInstall: boolean;
  isIosGuideOpen: boolean;
  promptInstall: () => Promise<void>;
  closeIosGuide: () => void;
}

const PwaInstallContext = createContext<PwaInstallContextValue | null>(null);

export function detectStandaloneDisplay(): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  try {
    const standaloneMedia =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(display-mode: standalone)").matches;
    const iosStandalone = Boolean(
      (window.navigator as { standalone?: boolean }).standalone,
    );
    const androidTwa =
      typeof document !== "undefined" &&
      document.referrer.startsWith("android-app://");
    return Boolean(standaloneMedia || iosStandalone || androidTwa);
  } catch {
    return false;
  }
}

export function detectIosDevice(): boolean {
  if (typeof navigator === "undefined") {
    return false;
  }
  const ua = navigator.userAgent || "";
  return (
    /iphone|ipad|ipod/i.test(ua) ||
    (/macintosh/i.test(ua) && (navigator.maxTouchPoints || 0) > 1)
  );
}

function subscribeStandaloneMode(listener: () => void): () => void {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return () => {};
  }
  const media = window.matchMedia("(display-mode: standalone)");
  if (!media) {
    return () => {};
  }
  if (typeof media.addEventListener === "function") {
    media.addEventListener("change", listener);
    return () => media.removeEventListener("change", listener);
  }
  return () => {};
}

function subscribeStatic(): () => void {
  return () => {};
}

function getFalseSnapshot(): boolean {
  return false;
}

export function PwaInstallProvider({ children }: { children: React.ReactNode }) {
  const { t } = useI18n();
  const isMediaStandalone = useSyncExternalStore(
    subscribeStandaloneMode,
    detectStandaloneDisplay,
    getFalseSnapshot,
  );
  const isIos = useSyncExternalStore(subscribeStatic, detectIosDevice, getFalseSnapshot);

  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(
    null,
  );
  const [installedInSession, setInstalledInSession] = useState(false);
  const [isIosGuideOpen, setIsIosGuideOpen] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    const onBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
    };

    const onAppInstalled = () => {
      setInstalledInSession(true);
      setDeferredPrompt(null);
      setIsIosGuideOpen(false);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstallPrompt);
    window.addEventListener("appinstalled", onAppInstalled);

    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstallPrompt);
      window.removeEventListener("appinstalled", onAppInstalled);
    };
  }, []);

  useEffect(() => {
    if (!isIosGuideOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsIosGuideOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isIosGuideOpen]);

  const isStandalone = isMediaStandalone || installedInSession;
  const hasNativePrompt = Boolean(deferredPrompt);
  const canInstall = !isStandalone && (hasNativePrompt || isIos);

  const promptInstall = useCallback(async () => {
    if (isStandalone) return;

    if (deferredPrompt) {
      try {
        await deferredPrompt.prompt();
        const result = await deferredPrompt.userChoice;
        if (result.outcome === "accepted") {
          setInstalledInSession(true);
        }
      } finally {
        setDeferredPrompt(null);
      }
      return;
    }

    if (isIos) {
      setIsIosGuideOpen(true);
    }
  }, [isStandalone, deferredPrompt, isIos]);

  const closeIosGuide = useCallback(() => setIsIosGuideOpen(false), []);

  const value = useMemo<PwaInstallContextValue>(
    () => ({
      isStandalone,
      isIos,
      hasNativePrompt,
      canInstall,
      isIosGuideOpen,
      promptInstall,
      closeIosGuide,
    }),
    [
      isStandalone,
      isIos,
      hasNativePrompt,
      canInstall,
      isIosGuideOpen,
      promptInstall,
      closeIosGuide,
    ],
  );

  return (
    <PwaInstallContext.Provider value={value}>
      {children}

      {isIosGuideOpen && !isStandalone && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-4 backdrop-blur-xs sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ios-pwa-install-title"
          onClick={closeIosGuide}
        >
          <div
            className="pb-safe w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-800 dark:bg-slate-900"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-2.5 text-emerald-600 dark:text-emerald-400">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/12">
                  <Smartphone className="h-5 w-5" />
                </div>
                <div>
                  <h2
                    id="ios-pwa-install-title"
                    className="text-base font-semibold text-slate-900 dark:text-white"
                  >
                    {t.pwa.iosTitle}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {t.pwa.iosSubtitle}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeIosGuide}
                aria-label={t.common.close}
                className="shrink-0 rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <ol className="mt-4 space-y-3 rounded-xl bg-slate-50 p-4 text-xs text-slate-700 dark:bg-slate-800/70 dark:text-slate-200">
              <li className="flex items-center gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-emerald-600 shadow-xs dark:bg-slate-900 dark:text-emerald-400">
                  <Share className="h-4 w-4" />
                </span>
                <span className="font-medium leading-relaxed">{t.pwa.iosStepShare}</span>
              </li>
              <li className="flex items-center gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-emerald-600 shadow-xs dark:bg-slate-900 dark:text-emerald-400">
                  <PlusSquare className="h-4 w-4" />
                </span>
                <span className="font-medium leading-relaxed">{t.pwa.iosStepAddHome}</span>
              </li>
            </ol>

            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={closeIosGuide}
                className="min-h-[44px] w-full rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700 sm:w-auto"
              >
                {t.pwa.iosGotIt}
              </button>
            </div>
          </div>
        </div>
      )}
    </PwaInstallContext.Provider>
  );
}

export function usePwaInstall(): PwaInstallContextValue {
  const context = useContext(PwaInstallContext);
  if (!context) {
    throw new Error("usePwaInstall must be used within a PwaInstallProvider");
  }
  return context;
}
