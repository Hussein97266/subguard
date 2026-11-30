import { createStore, del, get, set, type UseStore } from "idb-keyval";
import { isValidHttpUrl } from "../domain/dates";
import type {
  CreateSubscriptionInput,
  CreateWarrantyInput,
  Subscription,
  UpdateSubscriptionInput,
  UpdateWarrantyInput,
  UserPreferences,
  Warranty,
} from "../domain/types";
import { computeWarrantyExpiryDate } from "../domain/warrantyCountdown";
import {
  DEFAULT_USER_PREFERENCES,
  type PreferencesRepository,
  type SubscriptionRepository,
  type VaultRepository,
  type WarrantyRepository,
} from "./repository";

export const GUEST_SUBSCRIPTIONS_KEY = "subguard:v1:subscriptions";
export const GUEST_WARRANTIES_KEY = "subguard:v1:warranties";
export const GUEST_PREFERENCES_KEY = "subguard:v1:preferences";

interface StoredReceiptRecord {
  bytes: Uint8Array;
  mimeType: string;
  size: number;
  updatedAt: string;
}

let receiptStoreInstance: UseStore | null = null;

function getReceiptStore(): UseStore | undefined {
  if (typeof indexedDB === "undefined") {
    return undefined;
  }
  if (!receiptStoreInstance) {
    receiptStoreInstance = createStore("subguard-vault", "receipts");
  }
  return receiptStoreInstance;
}

function readLocalJson<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") {
    return fallback;
  }
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) {
      return fallback;
    }
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeLocalJson<T>(key: string, value: T): void {
  if (typeof window === "undefined") {
    return;
  }
  window.localStorage.setItem(key, JSON.stringify(value));
}

async function blobToUint8Array(blob: Blob): Promise<Uint8Array> {
  if (typeof blob.arrayBuffer === "function") {
    const buffer = await blob.arrayBuffer();
    return new Uint8Array(buffer);
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (reader.result instanceof ArrayBuffer) {
        resolve(new Uint8Array(reader.result));
      } else {
        reject(new Error("Failed to read receipt binary data."));
      }
    };
    reader.onerror = () => reject(reader.error ?? new Error("Failed to read receipt blob."));
    reader.readAsArrayBuffer(blob);
  });
}

export function buildGuestReceiptKey(warrantyId: string): string {
  return `receipt:${warrantyId}`;
}

export async function saveGuestReceiptBlob(key: string, blob: Blob): Promise<void> {
  const store = getReceiptStore();
  if (!store) {
    return;
  }
  const bytes = await blobToUint8Array(blob);
  const record: StoredReceiptRecord = {
    bytes,
    mimeType: blob.type || "image/webp",
    size: blob.size,
    updatedAt: new Date().toISOString(),
  };
  await set(key, record, store);
}

export async function getGuestReceiptBlob(key: string): Promise<Blob | null> {
  const store = getReceiptStore();
  if (!store) {
    return null;
  }
  const record = await get<StoredReceiptRecord | Blob | undefined>(key, store);
  if (!record) {
    return null;
  }
  if (record instanceof Blob) {
    return record;
  }
  if (record.bytes) {
    const copy = new Uint8Array(record.bytes.byteLength);
    copy.set(record.bytes);
    return new Blob([copy.buffer], { type: record.mimeType || "image/webp" });
  }
  return null;
}

export async function deleteGuestReceiptBlob(key: string): Promise<void> {
  const store = getReceiptStore();
  if (!store) {
    return;
  }
  await del(key, store);
}

function normalizeCancelUrl(url: string | null | undefined): string | null {
  if (!url) {
    return null;
  }
  const trimmed = url.trim();
  return isValidHttpUrl(trimmed) ? trimmed : null;
}

export function listGuestSubscriptions(): Subscription[] {
  const items = readLocalJson<Subscription[]>(GUEST_SUBSCRIPTIONS_KEY, []);
  return Array.isArray(items) ? items : [];
}

export function listGuestWarranties(): Warranty[] {
  const items = readLocalJson<Warranty[]>(GUEST_WARRANTIES_KEY, []);
  return Array.isArray(items) ? items : [];
}

export function getGuestPreferences(): UserPreferences {
  const stored = readLocalJson<Partial<UserPreferences>>(GUEST_PREFERENCES_KEY, {});
  return {
    ...DEFAULT_USER_PREFERENCES,
    ...stored,
  };
}

export async function clearGuestSubscriptionsAndWarranties(
  receiptKeysToDelete: string[] = [],
): Promise<void> {
  if (typeof window !== "undefined") {
    window.localStorage.removeItem(GUEST_SUBSCRIPTIONS_KEY);
    window.localStorage.removeItem(GUEST_WARRANTIES_KEY);
  }
  await Promise.all(receiptKeysToDelete.map((key) => deleteGuestReceiptBlob(key)));
}

export class GuestSubscriptionRepository implements SubscriptionRepository {
  async list(): Promise<Subscription[]> {
    return listGuestSubscriptions();
  }

  async create(input: CreateSubscriptionInput): Promise<Subscription> {
    const items = listGuestSubscriptions();
    const now = new Date().toISOString();
    const created: Subscription = {
      id: input.id ?? crypto.randomUUID(),
      name: input.name.trim(),
      category: input.category,
      amount: Math.max(0, Number(input.amount) || 0),
      currency: input.currency,
      billingCycle: input.billingCycle,
      isFreeTrial: Boolean(input.isFreeTrial),
      nextRenewalDate: input.nextRenewalDate,
      reminderDaysBefore: input.reminderDaysBefore,
      cancelUrl: normalizeCancelUrl(input.cancelUrl),
      notes: (input.notes ?? "").trim(),
      status: input.status ?? "active",
      lastRemindedForDate: null,
      createdAt: now,
      updatedAt: now,
    };

    const next = [created, ...items];
    writeLocalJson(GUEST_SUBSCRIPTIONS_KEY, next);
    return created;
  }

  async update(id: string, patch: UpdateSubscriptionInput): Promise<Subscription> {
    const items = listGuestSubscriptions();
    const index = items.findIndex((item) => item.id === id);
    if (index === -1) {
      throw new Error(`Subscription "${id}" not found.`);
    }

    const existing = items[index];
    const updated: Subscription = {
      ...existing,
      ...patch,
      name: patch.name !== undefined ? patch.name.trim() : existing.name,
      amount: patch.amount !== undefined ? Math.max(0, Number(patch.amount) || 0) : existing.amount,
      cancelUrl:
        patch.cancelUrl !== undefined ? normalizeCancelUrl(patch.cancelUrl) : existing.cancelUrl,
      notes: patch.notes !== undefined ? patch.notes.trim() : existing.notes,
      updatedAt: new Date().toISOString(),
    };

    const next = [...items];
    next[index] = updated;
    writeLocalJson(GUEST_SUBSCRIPTIONS_KEY, next);
    return updated;
  }

  async remove(id: string): Promise<void> {
    const items = listGuestSubscriptions();
    const next = items.filter((item) => item.id !== id);
    writeLocalJson(GUEST_SUBSCRIPTIONS_KEY, next);
  }
}

export class GuestWarrantyRepository implements WarrantyRepository {
  async list(): Promise<Warranty[]> {
    return listGuestWarranties();
  }

  async create(input: CreateWarrantyInput, receiptBlob?: Blob | null): Promise<Warranty> {
    const items = listGuestWarranties();
    const id = input.id ?? crypto.randomUUID();
    const now = new Date().toISOString();
    const warrantyMonths = Math.max(1, Math.floor(Number(input.warrantyMonths) || 12));
    const expiryDate = computeWarrantyExpiryDate(input.purchaseDate, warrantyMonths);

    let localReceiptKey: string | null = null;
    if (receiptBlob) {
      localReceiptKey = buildGuestReceiptKey(id);
      await saveGuestReceiptBlob(localReceiptKey, receiptBlob);
    }

    const created: Warranty = {
      id,
      productName: input.productName.trim(),
      retailer: (input.retailer ?? "").trim(),
      purchaseDate: input.purchaseDate,
      warrantyMonths,
      expiryDate,
      price:
        input.price !== undefined && input.price !== null && Number.isFinite(Number(input.price))
          ? Math.max(0, Number(input.price))
          : null,
      currency: input.currency,
      serialNumber: (input.serialNumber ?? "").trim(),
      receiptPath: null,
      localReceiptKey,
      notes: (input.notes ?? "").trim(),
      lastRemindedForDate: null,
      createdAt: now,
      updatedAt: now,
    };

    const next = [created, ...items];
    writeLocalJson(GUEST_WARRANTIES_KEY, next);
    return created;
  }

  async update(
    id: string,
    patch: UpdateWarrantyInput,
    receiptBlob?: Blob | null,
    removeReceipt?: boolean,
  ): Promise<Warranty> {
    const items = listGuestWarranties();
    const index = items.findIndex((item) => item.id === id);
    if (index === -1) {
      throw new Error(`Warranty "${id}" not found.`);
    }

    const existing = items[index];
    const purchaseDate = patch.purchaseDate ?? existing.purchaseDate;
    const warrantyMonths =
      patch.warrantyMonths !== undefined
        ? Math.max(1, Math.floor(Number(patch.warrantyMonths) || 1))
        : existing.warrantyMonths;
    const expiryDate = computeWarrantyExpiryDate(purchaseDate, warrantyMonths);

    let localReceiptKey =
      patch.localReceiptKey !== undefined ? patch.localReceiptKey : existing.localReceiptKey;

    if (removeReceipt && existing.localReceiptKey) {
      await deleteGuestReceiptBlob(existing.localReceiptKey);
      localReceiptKey = null;
    }

    if (receiptBlob) {
      localReceiptKey = existing.localReceiptKey ?? buildGuestReceiptKey(id);
      await saveGuestReceiptBlob(localReceiptKey, receiptBlob);
    }

    const updated: Warranty = {
      ...existing,
      ...patch,
      productName:
        patch.productName !== undefined ? patch.productName.trim() : existing.productName,
      retailer: patch.retailer !== undefined ? patch.retailer.trim() : existing.retailer,
      purchaseDate,
      warrantyMonths,
      expiryDate,
      price:
        patch.price !== undefined
          ? patch.price !== null && Number.isFinite(Number(patch.price))
            ? Math.max(0, Number(patch.price))
            : null
          : existing.price,
      serialNumber:
        patch.serialNumber !== undefined ? patch.serialNumber.trim() : existing.serialNumber,
      notes: patch.notes !== undefined ? patch.notes.trim() : existing.notes,
      localReceiptKey,
      updatedAt: new Date().toISOString(),
    };

    const next = [...items];
    next[index] = updated;
    writeLocalJson(GUEST_WARRANTIES_KEY, next);
    return updated;
  }

  async remove(id: string): Promise<void> {
    const items = listGuestWarranties();
    const target = items.find((item) => item.id === id);
    if (target?.localReceiptKey) {
      await deleteGuestReceiptBlob(target.localReceiptKey);
    }
    const next = items.filter((item) => item.id !== id);
    writeLocalJson(GUEST_WARRANTIES_KEY, next);
  }

  async getReceiptUrl(warranty: Warranty): Promise<string | null> {
    if (!warranty.localReceiptKey || typeof URL === "undefined") {
      return null;
    }
    const blob = await getGuestReceiptBlob(warranty.localReceiptKey);
    if (!blob) {
      return null;
    }
    return URL.createObjectURL(blob);
  }
}

export class GuestPreferencesRepository implements PreferencesRepository {
  async get(): Promise<UserPreferences> {
    return getGuestPreferences();
  }

  async update(patch: Partial<UserPreferences>): Promise<UserPreferences> {
    const next: UserPreferences = {
      ...getGuestPreferences(),
      ...patch,
    };
    writeLocalJson(GUEST_PREFERENCES_KEY, next);
    return next;
  }
}

export function createGuestVaultRepository(): VaultRepository {
  return {
    mode: "guest",
    subscriptions: new GuestSubscriptionRepository(),
    warranties: new GuestWarrantyRepository(),
    preferences: new GuestPreferencesRepository(),
  };
}
