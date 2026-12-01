"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { Session, SupabaseClient } from "@supabase/supabase-js";
import { getTodayIsoDate } from "@/lib/domain/dates";
import { buildSampleSubscriptions, buildSampleWarranties } from "@/lib/domain/sampleData";
import type {
  CreateSubscriptionInput,
  CreateWarrantyInput,
  LocaleCode,
  Subscription,
  UpdateSubscriptionInput,
  UpdateWarrantyInput,
  UserPreferences,
  Warranty,
} from "@/lib/domain/types";
import { isSupabaseConfigured } from "@/lib/env";
import { createCloudVaultRepository } from "@/lib/storage/cloudStorage";
import {
  clearGuestSubscriptionsAndWarranties,
  createGuestVaultRepository,
  listGuestSubscriptions,
  listGuestWarranties,
} from "@/lib/storage/guestStorage";
import { migrateGuestToCloud } from "@/lib/storage/migrateGuestToCloud";
import { DEFAULT_USER_PREFERENCES, type VaultRepository } from "@/lib/storage/repository";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import {
  clearPendingLocaleSync,
  hasPendingLocaleSync,
  normalizeLocale,
  useI18n,
} from "./I18nContext";

export type VaultMode = "guest" | "cloud";
export type SyncState = "idle" | "migrating" | "error";

export interface AuthUserSummary {
  id: string;
  email: string | null;
}

export interface MigrationSuccessSummary {
  subscriptions: number;
  warranties: number;
  receipts: number;
}

interface AppDataContextValue {
  mode: VaultMode;
  user: AuthUserSummary | null;
  isSupabaseEnabled: boolean;
  isLoading: boolean;
  referenceDate: string | null;
  syncState: SyncState;
  syncError: string | null;
  migrationSuccess: MigrationSuccessSummary | null;
  subscriptions: Subscription[];
  warranties: Warranty[];
  preferences: UserPreferences;
  isAuthModalOpen: boolean;
  openAuthModal: () => void;
  closeAuthModal: () => void;
  dismissMigrationBanner: () => void;
  signInWithGoogle: () => Promise<void>;
  signInWithMagicLink: (email: string) => Promise<void>;
  signOut: () => Promise<void>;
  retryCloudSync: () => Promise<void>;
  createSubscription: (input: CreateSubscriptionInput) => Promise<Subscription>;
  updateSubscription: (id: string, patch: UpdateSubscriptionInput) => Promise<Subscription>;
  deleteSubscription: (id: string) => Promise<void>;
  createWarranty: (input: CreateWarrantyInput, receiptBlob?: Blob | null) => Promise<Warranty>;
  updateWarranty: (
    id: string,
    patch: UpdateWarrantyInput,
    receiptBlob?: Blob | null,
    removeReceipt?: boolean,
  ) => Promise<Warranty>;
  deleteWarranty: (id: string) => Promise<void>;
  getWarrantyReceiptUrl: (warranty: Warranty) => Promise<string | null>;
  updatePreferences: (patch: Partial<UserPreferences>) => Promise<UserPreferences>;
  dismissGuestBanner: () => Promise<void>;
  loadSampleData: () => Promise<void>;
  clearLocalData: () => Promise<void>;
  refreshVault: () => Promise<void>;
}

const AppDataContext = createContext<AppDataContextValue | null>(null);

export function AppDataProvider({ children }: { children: React.ReactNode }) {
  const { locale, applyCloudLocale, t } = useI18n();
  const localeRef = useRef<LocaleCode>(locale);
  const tRef = useRef(t);

  useEffect(() => {
    localeRef.current = locale;
    tRef.current = t;
  }, [locale, t]);

  const guestRepo = useMemo<VaultRepository>(() => createGuestVaultRepository(), []);
  const supabase = useMemo<SupabaseClient | null>(() => getSupabaseBrowserClient(), []);
  const isSupabaseEnabled = useMemo(() => isSupabaseConfigured(), []);

  const [repository, setRepository] = useState<VaultRepository>(guestRepo);
  const [user, setUser] = useState<AuthUserSummary | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [referenceDate, setReferenceDate] = useState<string | null>(null);
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [warranties, setWarranties] = useState<Warranty[]>([]);
  const [preferences, setPreferences] = useState<UserPreferences>(DEFAULT_USER_PREFERENCES);
  const [syncState, setSyncState] = useState<SyncState>("idle");
  const [syncError, setSyncError] = useState<string | null>(null);
  const [migrationSuccess, setMigrationSuccess] = useState<MigrationSuccessSummary | null>(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);

  const migrationInFlightRef = useRef<string | null>(null);
  const syncVersionRef = useRef(0);
  const syncedUserIdRef = useRef<string | null>(null);
  const lastSyncedCloudLocaleRef = useRef<LocaleCode | null>(null);

  const loadFromRepository = useCallback(async (repo: VaultRepository) => {
    const [subs, wars, prefs] = await Promise.all([
      repo.subscriptions.list(),
      repo.warranties.list(),
      repo.preferences.get(),
    ]);
    setReferenceDate(getTodayIsoDate());
    setSubscriptions(subs);
    setWarranties(wars);
    setPreferences(prefs);
  }, []);

  const syncSessionState = useCallback(
    async (session: Session | null, client: SupabaseClient | null) => {
      const version = ++syncVersionRef.current;

      if (!client || !session?.user) {
        syncedUserIdRef.current = null;
        lastSyncedCloudLocaleRef.current = null;
        setUser(null);
        setRepository(guestRepo);
        setSyncState("idle");
        setSyncError(null);
        try {
          await loadFromRepository(guestRepo);
        } finally {
          if (syncVersionRef.current === version) {
            setIsLoading(false);
          }
        }
        return;
      }

      const sessionUser: AuthUserSummary = {
        id: session.user.id,
        email: session.user.email ?? null,
      };
      setUser(sessionUser);

      // Reconcile language between localStorage and Supabase Auth user_metadata.language
      const metadataLocale = normalizeLocale(session.user.user_metadata?.language);
      const currentLocale = localeRef.current;
      const pendingLocalSync = hasPendingLocaleSync();

      if (!metadataLocale || (pendingLocalSync && metadataLocale !== currentLocale)) {
        lastSyncedCloudLocaleRef.current = currentLocale;
        clearPendingLocaleSync();
        if (typeof client.auth?.updateUser === "function") {
          void client.auth.updateUser({ data: { language: currentLocale } }).catch(() => {
            // Preserve local choice gracefully if network update fails
          });
        }
      } else {
        lastSyncedCloudLocaleRef.current = metadataLocale;
        clearPendingLocaleSync();
        if (metadataLocale !== currentLocale) {
          applyCloudLocale(metadataLocale);
        }
      }
      syncedUserIdRef.current = sessionUser.id;

      const hasGuestData =
        listGuestSubscriptions().length > 0 || listGuestWarranties().length > 0;

      if (hasGuestData && migrationInFlightRef.current !== sessionUser.id) {
        migrationInFlightRef.current = sessionUser.id;
        setSyncState("migrating");
        setSyncError(null);
        try {
          const result = await migrateGuestToCloud(client, sessionUser);
          if (syncVersionRef.current !== version) return;
          if (result.didMigrate) {
            setMigrationSuccess({
              subscriptions: result.migratedSubscriptions,
              warranties: result.migratedWarranties,
              receipts: result.migratedReceipts,
            });
          }
        } catch (err) {
          if (syncVersionRef.current !== version) return;
          // Preserve local guest items intact so zero data is ever lost on partial failure
          setSyncState("error");
          setSyncError(
            err instanceof Error ? err.message : tRef.current.guestBanner.migrationFailedFallback,
          );
          setRepository(guestRepo);
          await loadFromRepository(guestRepo);
          setIsLoading(false);
          return;
        } finally {
          if (migrationInFlightRef.current === sessionUser.id) {
            migrationInFlightRef.current = null;
          }
        }
      }

      const cloudRepo = createCloudVaultRepository(
        client,
        sessionUser.id,
        sessionUser.email,
      );
      setRepository(cloudRepo);
      setSyncState("idle");
      setSyncError(null);
      try {
        await loadFromRepository(cloudRepo);
      } finally {
        if (syncVersionRef.current === version) {
          setIsLoading(false);
        }
      }
    },
    [guestRepo, loadFromRepository, applyCloudLocale],
  );

  useEffect(() => {
    let active = true;

    if (!supabase) {
      Promise.all([
        guestRepo.subscriptions.list(),
        guestRepo.warranties.list(),
        guestRepo.preferences.get(),
      ])
        .then(([subs, wars, prefs]) => {
          if (!active) return;
          setReferenceDate(getTodayIsoDate());
          setSubscriptions(subs);
          setWarranties(wars);
          setPreferences(prefs);
          setIsLoading(false);
        })
        .catch(() => {
          if (!active) return;
          setReferenceDate(getTodayIsoDate());
          setIsLoading(false);
        });
      return () => {
        active = false;
      };
    }

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!active) return;
        return syncSessionState(data.session, supabase);
      })
      .catch(() => {
        if (!active) return;
        return syncSessionState(null, null);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if (event === "INITIAL_SESSION") {
        return;
      }
      if (event === "USER_UPDATED" && session?.user) {
        setUser({
          id: session.user.id,
          email: session.user.email ?? null,
        });
        const updatedLocale = normalizeLocale(session.user.user_metadata?.language);
        if (updatedLocale && updatedLocale !== lastSyncedCloudLocaleRef.current) {
          lastSyncedCloudLocaleRef.current = updatedLocale;
          applyCloudLocale(updatedLocale);
        }
        return;
      }
      void syncSessionState(session, supabase);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [supabase, guestRepo, loadFromRepository, syncSessionState, applyCloudLocale]);

  useEffect(() => {
    if (!user || !supabase) return;
    if (syncedUserIdRef.current !== user.id) return;
    if (lastSyncedCloudLocaleRef.current === locale) return;

    lastSyncedCloudLocaleRef.current = locale;
    clearPendingLocaleSync();
    if (typeof supabase.auth?.updateUser === "function") {
      void supabase.auth.updateUser({ data: { language: locale } }).catch(() => {
        // Keep localStorage preference intact even on transient network errors
      });
    }
  }, [locale, user, supabase]);

  const refreshVault = useCallback(async () => {
    await loadFromRepository(repository);
    setIsLoading(false);
  }, [loadFromRepository, repository]);

  const retryCloudSync = useCallback(async () => {
    if (!supabase) return;
    const { data } = await supabase.auth.getSession();
    await syncSessionState(data.session, supabase);
  }, [supabase, syncSessionState]);

  const signInWithGoogle = useCallback(async () => {
    if (!supabase || typeof window === "undefined") {
      throw new Error(tRef.current.auth.supabaseUnavailable);
    }
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
      },
    });
    if (error) {
      throw new Error(error.message);
    }
  }, [supabase]);

  const signInWithMagicLink = useCallback(
    async (email: string) => {
      if (!supabase || typeof window === "undefined") {
        throw new Error(tRef.current.auth.supabaseUnavailable);
      }
      const { error } = await supabase.auth.signInWithOtp({
        email: email.trim(),
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback`,
          data: {
            language: localeRef.current,
          },
        },
      });
      if (error) {
        throw new Error(error.message);
      }
    },
    [supabase],
  );

  const signOut = useCallback(async () => {
    if (supabase) {
      await supabase.auth.signOut();
    }
    setMigrationSuccess(null);
    await syncSessionState(null, null);
  }, [supabase, syncSessionState]);

  const createSubscription = useCallback(
    async (input: CreateSubscriptionInput) => {
      const created = await repository.subscriptions.create(input);
      setSubscriptions((prev) => [created, ...prev]);
      return created;
    },
    [repository],
  );

  const updateSubscription = useCallback(
    async (id: string, patch: UpdateSubscriptionInput) => {
      const updated = await repository.subscriptions.update(id, patch);
      setSubscriptions((prev) => prev.map((item) => (item.id === id ? updated : item)));
      return updated;
    },
    [repository],
  );

  const deleteSubscription = useCallback(
    async (id: string) => {
      await repository.subscriptions.remove(id);
      setSubscriptions((prev) => prev.filter((item) => item.id !== id));
    },
    [repository],
  );

  const createWarranty = useCallback(
    async (input: CreateWarrantyInput, receiptBlob?: Blob | null) => {
      const created = await repository.warranties.create(input, receiptBlob);
      setWarranties((prev) => [created, ...prev]);
      return created;
    },
    [repository],
  );

  const updateWarranty = useCallback(
    async (
      id: string,
      patch: UpdateWarrantyInput,
      receiptBlob?: Blob | null,
      removeReceipt?: boolean,
    ) => {
      const updated = await repository.warranties.update(id, patch, receiptBlob, removeReceipt);
      setWarranties((prev) => prev.map((item) => (item.id === id ? updated : item)));
      return updated;
    },
    [repository],
  );

  const deleteWarranty = useCallback(
    async (id: string) => {
      await repository.warranties.remove(id);
      setWarranties((prev) => prev.filter((item) => item.id !== id));
    },
    [repository],
  );

  const getWarrantyReceiptUrl = useCallback(
    (warranty: Warranty) => repository.warranties.getReceiptUrl(warranty),
    [repository],
  );

  const updatePreferences = useCallback(
    async (patch: Partial<UserPreferences>) => {
      const next = await repository.preferences.update(patch);
      setPreferences(next);
      return next;
    },
    [repository],
  );

  const dismissGuestBanner = useCallback(async () => {
    await updatePreferences({ guestBannerDismissed: true });
  }, [updatePreferences]);

  const loadSampleData = useCallback(async () => {
    const sampleSubs = buildSampleSubscriptions(preferences.defaultCurrency);
    const sampleWarranties = buildSampleWarranties(preferences.defaultCurrency);

    const createdSubs: Subscription[] = [];
    for (const sub of sampleSubs) {
      createdSubs.push(await repository.subscriptions.create(sub));
    }

    const createdWarranties: Warranty[] = [];
    for (const warranty of sampleWarranties) {
      createdWarranties.push(await repository.warranties.create(warranty));
    }

    setSubscriptions((prev) => [...createdSubs.reverse(), ...prev]);
    setWarranties((prev) => [...createdWarranties.reverse(), ...prev]);
  }, [preferences.defaultCurrency, repository]);

  const clearLocalData = useCallback(async () => {
    const receiptKeys = warranties
      .map((w) => w.localReceiptKey)
      .filter((key): key is string => Boolean(key));
    await clearGuestSubscriptionsAndWarranties(receiptKeys);
    if (repository.mode === "guest") {
      setSubscriptions([]);
      setWarranties([]);
    }
  }, [repository.mode, warranties]);

  const openAuthModal = useCallback(() => setIsAuthModalOpen(true), []);
  const closeAuthModal = useCallback(() => setIsAuthModalOpen(false), []);
  const dismissMigrationBanner = useCallback(() => setMigrationSuccess(null), []);

  const effectivePreferences = useMemo<UserPreferences>(
    () => ({
      ...preferences,
      locale,
    }),
    [preferences, locale],
  );

  const value = useMemo<AppDataContextValue>(
    () => ({
      mode: repository.mode,
      user,
      isSupabaseEnabled,
      isLoading,
      referenceDate,
      syncState,
      syncError,
      migrationSuccess,
      subscriptions,
      warranties,
      preferences: effectivePreferences,
      isAuthModalOpen,
      openAuthModal,
      closeAuthModal,
      dismissMigrationBanner,
      signInWithGoogle,
      signInWithMagicLink,
      signOut,
      retryCloudSync,
      createSubscription,
      updateSubscription,
      deleteSubscription,
      createWarranty,
      updateWarranty,
      deleteWarranty,
      getWarrantyReceiptUrl,
      updatePreferences,
      dismissGuestBanner,
      loadSampleData,
      clearLocalData,
      refreshVault,
    }),
    [
      repository.mode,
      user,
      isSupabaseEnabled,
      isLoading,
      referenceDate,
      syncState,
      syncError,
      migrationSuccess,
      subscriptions,
      warranties,
      effectivePreferences,
      isAuthModalOpen,
      openAuthModal,
      closeAuthModal,
      dismissMigrationBanner,
      signInWithGoogle,
      signInWithMagicLink,
      signOut,
      retryCloudSync,
      createSubscription,
      updateSubscription,
      deleteSubscription,
      createWarranty,
      updateWarranty,
      deleteWarranty,
      getWarrantyReceiptUrl,
      updatePreferences,
      dismissGuestBanner,
      loadSampleData,
      clearLocalData,
      refreshVault,
    ],
  );

  return <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>;
}

export function useAppData(): AppDataContextValue {
  const context = useContext(AppDataContext);
  if (!context) {
    throw new Error("useAppData must be used within an AppDataProvider");
  }
  return context;
}
