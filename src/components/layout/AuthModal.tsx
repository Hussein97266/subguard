"use client";

import React, { useEffect, useState } from "react";
import { Loader2, Mail, ShieldCheck, X } from "lucide-react";
import { useAppData } from "@/context/AppDataContext";
import { useI18n } from "@/context/I18nContext";

export function AuthModal() {
  const {
    isAuthModalOpen,
    closeAuthModal,
    isSupabaseEnabled,
    signInWithGoogle,
    signInWithMagicLink,
  } = useAppData();
  const { t } = useI18n();
  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isAuthModalOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        closeAuthModal();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isAuthModalOpen, closeAuthModal]);

  if (!isAuthModalOpen) {
    return null;
  }

  const handleGoogleSignIn = async () => {
    setError(null);
    setIsBusy(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setError(err instanceof Error ? err.message : t.auth.googleFailed);
      setIsBusy(false);
    }
  };

  const handleMagicLinkSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = email.trim();
    if (!trimmed) return;
    setError(null);
    setIsBusy(true);
    try {
      await signInWithMagicLink(trimmed);
      setSubmitted(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.auth.magicLinkFailed);
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5 text-emerald-600 dark:text-emerald-400">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <h2 id="auth-modal-title" className="text-lg font-semibold text-slate-900 dark:text-white">
              {t.auth.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={closeAuthModal}
            aria-label={t.common.close}
            className="shrink-0 rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">{t.auth.subtitle}</p>

        {!isSupabaseEnabled ? (
          <div className="mt-5 rounded-xl border border-amber-500/30 bg-amber-50/80 p-4 text-sm text-amber-950 dark:bg-amber-950/30 dark:text-amber-200">
            <p className="font-semibold">{t.auth.unavailableTitle}</p>
            <p className="mt-1 text-xs leading-relaxed opacity-90">{t.auth.unavailableDesc}</p>
          </div>
        ) : (
          <div className="mt-5 space-y-4">
            {error && (
              <div
                role="alert"
                className="rounded-xl border border-rose-500/30 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:bg-rose-950/40 dark:text-rose-300"
              >
                {error}
              </div>
            )}

            <button
              type="button"
              disabled={isBusy}
              onClick={() => void handleGoogleSignIn()}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 shadow-xs transition hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
            >
              {isBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              <span>{t.auth.googleBtn}</span>
            </button>

            <div className="flex items-center gap-3 text-xs text-slate-400">
              <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
              <span>{t.auth.orDivider}</span>
              <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
            </div>

            <form onSubmit={handleMagicLinkSubmit} className="space-y-3">
              <div>
                <label
                  htmlFor="auth-email"
                  className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  {t.auth.emailLabel}
                </label>
                <input
                  id="auth-email"
                  type="email"
                  dir="ltr"
                  required
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setSubmitted(false);
                  }}
                  placeholder={t.auth.emailPlaceholder}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-start text-sm text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <button
                type="submit"
                disabled={isBusy}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
              >
                {isBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />}
                <span>{t.auth.magicLinkBtn}</span>
              </button>
              {submitted && (
                <p className="rounded-xl bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
                  {t.auth.magicLinkSent}
                </p>
              )}
            </form>
          </div>
        )}

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={closeAuthModal}
            className="rounded-xl px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {t.common.close}
          </button>
        </div>
      </div>
    </div>
  );
}
