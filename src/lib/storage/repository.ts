import type {
  CreateSubscriptionInput,
  CreateWarrantyInput,
  Subscription,
  UpdateSubscriptionInput,
  UpdateWarrantyInput,
  UserPreferences,
  Warranty,
} from "../domain/types";

export interface SubscriptionRepository {
  list(): Promise<Subscription[]>;
  create(input: CreateSubscriptionInput): Promise<Subscription>;
  update(id: string, patch: UpdateSubscriptionInput): Promise<Subscription>;
  remove(id: string): Promise<void>;
}

export interface WarrantyRepository {
  list(): Promise<Warranty[]>;
  create(input: CreateWarrantyInput, receiptBlob?: Blob | null): Promise<Warranty>;
  update(
    id: string,
    patch: UpdateWarrantyInput,
    receiptBlob?: Blob | null,
    removeReceipt?: boolean,
  ): Promise<Warranty>;
  remove(id: string): Promise<void>;
  getReceiptUrl(warranty: Warranty): Promise<string | null>;
}

export interface PreferencesRepository {
  get(): Promise<UserPreferences>;
  update(patch: Partial<UserPreferences>): Promise<UserPreferences>;
}

export interface VaultRepository {
  mode: "guest" | "cloud";
  subscriptions: SubscriptionRepository;
  warranties: WarrantyRepository;
  preferences: PreferencesRepository;
}

export const DEFAULT_USER_PREFERENCES: UserPreferences = {
  defaultCurrency: "USD",
  emailRemindersEnabled: true,
  locale: "en",
  theme: "system",
  planTier: "free",
  guestBannerDismissed: false,
};
