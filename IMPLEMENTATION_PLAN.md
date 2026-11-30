# SubGuard — Implementation Plan

> **Status:** Awaiting approval before Phase 1 implementation begins.  
> **Target Project Directory:** `C:\Users\ZhuanZ.DESKTOP-PH97BKO\.gemini\antigravity\scratch\subguard`

---

## 1. Product Architecture & Design Principles

SubGuard is a **Hybrid (Guest-First + Cloud-Synced)** subscription, free-trial, and warranty protection web application and PWA built on Next.js App Router (TypeScript strict mode).

### Core Architectural Pillars
1. **Zero-Friction Guest Mode:**
   - First-time visitors land directly on the live Burn Rate Dashboard (`/`) with no login wall.
   - All actions (adding subscriptions/trials, uploading compressed warranty receipts, generating `.ics` calendar reminders, exporting CSV/JSON) work immediately using `GuestVaultRepository` (`localStorage` + `IndexedDB`).
   - A calm, dismissible top banner prompts guest users: *"Sign in with Google / Email to back up receipts & enable automatic 48h email alerts"*.
2. **Graceful Local Dev Mode Fallback:**
   - Environment checks live in a dedicated `src/lib/env.ts` capability helper (`isSupabaseConfigured()`, `isResendConfigured()`, `isCronConfigured()`).
   - Missing `NEXT_PUBLIC_SUPABASE_URL` or `NEXT_PUBLIC_SUPABASE_ANON_KEY` never crashes SSR, client rendering, Vitest suites, or `next build`. The app cleanly runs in Guest/Local Dev Mode with explicit status indicators in `/settings` and disabled cloud sign-in actions accompanied by helpful setup hints.
3. **Unified Repository Abstraction:**
   - UI components interact exclusively through a unified `VaultRepository` interface managed by `AppDataProvider`.
   - Switching between `GuestVaultRepository` and `CloudVaultRepository` happens transparently upon authentication state change.
4. **Global SaaS Polish (`EN` + `AR` RTL, Light/Dark, Mobile-First):**
   - `en` default + `ar` full RTL (`dir="rtl"`, logical Tailwind utilities `ms-*`, `me-*`, `ps-*`, `pe-*`, `start-*`, `end-*`).
   - High-trust fintech aesthetic (clean surface contrast, tabular numerals `tabular-nums`, semantic urgency accents: emerald/slate/amber/rose) with system-aware Light/Dark toggle persisted without flash of unstyled content.
   - Mobile bottom navigation bar (`< md`) + desktop persistent sidebar (`>= md`).

---

## 2. Folder Structure

```text
subguard/
├── .env.example
├── next.config.ts
├── package.json
├── tsconfig.json
├── vercel.json
├── vitest.config.ts
├── vitest.setup.ts
├── public/
│   ├── manifest.webmanifest
│   └── icons/
│       ├── icon-192.png
│       └── icon-512.png
├── supabase/
│   └── schema.sql
└── src/
    ├── app/
    │   ├── layout.tsx                      # Root HTML (lang/dir/theme bootstrap, fonts, providers, AppShell)
    │   ├── globals.css                     # Tailwind v4/v3 theme tokens, dark mode custom variant, RTL helpers
    │   ├── page.tsx                        # Burn Rate & Alerts Dashboard (/)
    │   ├── subscriptions/
    │   │   └── page.tsx                    # Subscriptions & Free Trials Vault (/subscriptions)
    │   ├── warranties/
    │   │   └── page.tsx                    # Warranty & Receipt Vault (/warranties)
    │   ├── settings/
    │   │   └── page.tsx                    # Account, Sync, Theme, Language, Export, Plan (/settings)
    │   ├── auth/
    │   │   └── callback/
    │   │       └── route.ts                # Supabase OAuth / Magic Link PKCE code exchange
    │   └── api/
    │       └── cron/
    │           └── send-reminders/
    │               └── route.ts            # Vercel Cron daily reminder engine (48h / custom lead window)
    ├── components/
    │   ├── layout/
    │   │   ├── AppShell.tsx                # Responsive Sidebar (desktop) + Bottom Nav (mobile) + Guest Banner
    │   │   ├── GuestSyncBanner.tsx         # Non-intrusive top CTA + migration progress/retry banner
    │   │   └── AuthModal.tsx               # Google OAuth + Email Magic Link modal (graceful if unconfigured)
    │   ├── dashboard/
    │   │   ├── BurnRateCards.tsx           # Per-currency Monthly/Annualized KPIs + trial exposure
    │   │   ├── UrgentStrip.tsx             # "Upcoming in 7 Days" strip with one-tap Cancel Now
    │   │   └── QuickAddActions.tsx         # Quick-add Subscription/Trial & Warranty triggers
    │   ├── subscriptions/
    │   │   ├── TemplatePicker.tsx          # 1-Tap Global Service Templates catalog grid + search
    │   │   ├── SubscriptionFormModal.tsx   # Create/Edit Subscription or Free Trial modal
    │   │   ├── SubscriptionCard.tsx        # Status, countdown, Cancel Now, Add to Calendar (.ics)
    │   │   └── CancelActionModal.tsx       # Direct cancel URL launch + Mark Canceled confirmation
    │   ├── warranties/
    │   │   ├── WarrantyFormModal.tsx       # Create/Edit Warranty + client-side compressed receipt upload
    │   │   ├── WarrantyCard.tsx            # Live warranty countdown progress bar & status badge
    │   │   └── ReceiptPreviewModal.tsx     # Full-screen zoomable receipt viewer (Blob URL / Signed URL)
    │   └── settings/
    │       ├── SettingsView.tsx            # Sync status, Theme, EN/AR, Default Currency, Email Alerts
    │       ├── DataExportPanel.tsx         # 1-click JSON & CSV (UTF-8 BOM) export
    │       └── UpgradeModal.tsx            # Freemium Pro upgrade modal + checkout link integration
    ├── context/
    │   ├── AppProviders.tsx                # Combines Theme, I18n, Toast, and AppData providers
    │   ├── ThemeContext.tsx                # Light/Dark mode persisted to localStorage + DOM class sync
    │   ├── I18nContext.tsx                 # Locale state (en/ar), dir/lang DOM sync, t() helper
    │   └── AppDataContext.tsx              # Auth state, Guest/Cloud repo selection, Guest-to-Cloud migration
    ├── lib/
    │   ├── env.ts                          # Safe runtime feature flags for Supabase, Resend, Cron, Limits
    │   ├── domain/
    │   │   ├── types.ts                    # Core TypeScript strict models & currency constants
    │   │   ├── dates.ts                    # Timezone-safe YYYY-MM-DD calendar math (months/days diff)
    │   │   ├── burnRate.ts                 # Per-currency monthly/annualized & trial risk calculators
    │   │   ├── warrantyCountdown.ts        # Expiry date calculation, progress %, Active/Expiring Soon/Expired
    │   │   ├── icsGenerator.ts             # Offline RFC 5545 .ics calendar & VALARM generator
    │   │   ├── serviceTemplates.ts         # 24 curated global service templates with direct cancel URLs
    │   │   ├── exportData.ts               # JSON bundle & RFC-4180 CSV exporter (with UTF-8 BOM)
    │   │   └── imageCompression.ts         # Canvas compressor (WebP/JPEG, <=1200px width, <400KB)
    │   ├── freemium/
    │   │   └── planLimits.ts               # Free (5 subs / 3 warranties) vs Pro (unlimited) + bypass flag
    │   ├── i18n/
    │   │   ├── types.ts                    # Strictly typed TranslationDictionary contract
    │   │   ├── en.ts                       # English dictionary
    │   │   ├── ar.ts                       # Arabic RTL dictionary
    │   │   └── index.ts                    # Locale registry & formatters (currency, relative days, dates)
    │   ├── storage/
    │   │   ├── repository.ts               # VaultRepository interface & shared normalization helpers
    │   │   ├── guestStorage.ts             # localStorage + IndexedDB (idb-keyval) GuestVaultRepository
    │   │   ├── cloudStorage.ts             # Supabase Postgres & Storage CloudVaultRepository
    │   │   └── migrateGuestToCloud.ts      # Idempotent, crash-safe Guest-to-Cloud migration orchestrator
    │   ├── supabase/
    │   │   ├── client.ts                   # Browser Supabase client (@supabase/ssr), null-safe in dev mode
    │   │   ├── server.ts                   # Server Supabase client (@supabase/ssr cookies)
    │   │   └── admin.ts                    # Service-role Supabase client (server-only for cron route)
    │   └── email/
    │       ├── reminderEngine.ts           # Pure due-date window matcher + idempotency filter + runner
    │       └── templates.ts                # High-deliverability HTML email builder (XSS-escaped)
    └── __tests__/
        ├── unit/
        │   ├── burnRate.test.ts
        │   ├── warrantyCountdown.test.ts
        │   ├── icsGenerator.test.ts
        │   ├── serviceTemplates.test.ts
        │   ├── planLimits.test.ts
        │   ├── exportData.test.ts
        │   └── reminderEngine.test.ts
        ├── integration/
        │   ├── guestStorage.test.ts
        │   ├── migrateGuestToCloud.test.ts
        │   └── cronRoute.test.ts
        └── ui/
            ├── dashboard.test.tsx
            ├── subscriptions.test.tsx
            ├── warranties.test.tsx
            └── settings.test.tsx
```

---

## 3. Domain Data Models (`src/lib/domain/types.ts`)

### Supported Enumerations
- `CurrencyCode`: `'USD' | 'EUR' | 'GBP' | 'CAD' | 'AUD' | 'SAR' | 'AED' | 'JPY'`
- `BillingCycle`: `'weekly' | 'monthly' | 'quarterly' | 'yearly'`
- `SubscriptionStatus`: `'active' | 'paused' | 'canceled'`
- `SubscriptionCategory`: `'streaming' | 'ai' | 'productivity' | 'cloud' | 'gaming' | 'security' | 'shopping' | 'fitness' | 'other'`
- `WarrantyStatus`: `'active' | 'expiring_soon' | 'expired'`
- `PlanTier`: `'free' | 'pro'`
- `LocaleCode`: `'en' | 'ar'`
- `ThemeMode`: `'light' | 'dark' | 'system'`

### Core Interfaces
```ts
export interface Subscription {
  id: string; // UUID v4 generated client-side (crypto.randomUUID) for idempotent cloud sync
  name: string;
  category: SubscriptionCategory;
  amount: number;
  currency: CurrencyCode;
  billingCycle: BillingCycle;
  isFreeTrial: boolean;
  nextRenewalDate: string; // ISO date 'YYYY-MM-DD' (calendar-date safe, no UTC shift)
  reminderDaysBefore: 2 | 3 | 7;
  cancelUrl: string | null;
  notes: string;
  status: SubscriptionStatus;
  lastRemindedForDate: string | null; // 'YYYY-MM-DD'
  createdAt: string; // ISO timestamp
  updatedAt: string; // ISO timestamp
}

export interface Warranty {
  id: string; // UUID v4
  productName: string;
  retailer: string;
  purchaseDate: string; // 'YYYY-MM-DD'
  warrantyMonths: number; // >= 1
  expiryDate: string; // 'YYYY-MM-DD', auto-computed from purchaseDate + warrantyMonths
  price: number | null;
  currency: CurrencyCode;
  serialNumber: string;
  receiptPath: string | null; // Cloud Storage path ('<userId>/<id>.webp')
  localReceiptKey: string | null; // IndexedDB key in Guest Mode ('receipt:<id>')
  notes: string;
  lastRemindedForDate: string | null; // 'YYYY-MM-DD'
  createdAt: string;
  updatedAt: string;
}

export interface UserPreferences {
  defaultCurrency: CurrencyCode;
  emailRemindersEnabled: boolean;
  locale: LocaleCode;
  theme: ThemeMode;
  planTier: PlanTier;
  guestBannerDismissed?: boolean;
}
```

### Pure Calculation Rules
- **Date Precision:** All target dates (`nextRenewalDate`, `purchaseDate`, `expiryDate`) use calendar `YYYY-MM-DD` strings parsed into local/UTC midnight without timezone drift. Month addition handles end-of-month clamping (e.g., `2026-01-31` + `1` month = `2026-02-28`, `2024-01-31` + `1` month = `2024-02-29`).
- **Burn Rate Normalization (per currency, never mixing currencies):**
  - Monthly equivalence:
    - `weekly`: `amount * 52 / 12`
    - `monthly`: `amount`
    - `quarterly`: `amount / 3`
    - `yearly`: `amount / 12`
  - Annualized equivalence: `monthlyEquivalent * 12` (exact `weekly * 52`, `monthly * 12`, `quarterly * 4`, `yearly * 1`).
  - Separates **Active Paid Subscriptions** (`status === 'active' && !isFreeTrial`) from **Active Free Trials at Risk** (`status === 'active' && isFreeTrial`) so users immediately see real current burn AND upcoming trial conversion exposure, grouped by currency with the user's `defaultCurrency` prioritized first.
- **Warranty Countdown:**
  - `daysRemaining = diffDays(today, expiryDate)`
  - Status thresholds:
    - `daysRemaining < 0` → `expired`
    - `0 <= daysRemaining <= 30` → `expiring_soon`
    - `daysRemaining > 30` → `active`
  - Remaining percentage bar: clamped `[0, 100]` based on `daysRemaining / totalWarrantyDays`.

---

## 4. Guest Persistence & Atomic Guest-to-Cloud Migration Strategy

### Guest Storage Split
- **`localStorage`** (fast synchronous access for instant hydration):
  - `subguard:v1:subscriptions` → `Subscription[]`
  - `subguard:v1:warranties` → `Warranty[]`
  - `subguard:v1:preferences` → `UserPreferences`
- **`IndexedDB`** via `idb-keyval` (large binary-safe receipt storage):
  - Store key `subguard:receipt:<warrantyId>` → `{ blob: Blob; mimeType: string; size: number; updatedAt: string }`

### Migration Flow (`migrateGuestToCloud`)
Because OAuth (`signInWithOAuth`) and Email Magic Link (`signInWithOtp`) redirect back to `/auth/callback` and then into the app, guest data living in browser storage is migrated on the client immediately after an authenticated session becomes active:

```mermaid
sequenceDiagram
    participant U as User Browser
    participant LS as "localStorage / IndexedDB"
    participant AC as "AppDataContext"
    participant SB as "Supabase Storage (receipts)"
    participant DB as "Supabase Postgres"

    U->>AC: Authenticated session detected
    AC->>AC: Acquire per-user migration lock
    AC->>LS: Read guest subscriptions, warranties, preferences & receipt blobs
    alt No guest items or receipts
        AC->>DB: Load cloud data directly
    else Guest items present
        AC->>DB: Ensure/update profiles row (default_currency, email_reminders_enabled)
        loop For each warranty with localReceiptKey
            AC->>SB: Upload compressed Blob to "<userId>/<warrantyId>.<ext>" (upsert: true)
            SB-->>AC: Return storage receipt_path
        end
        AC->>DB: Upsert subscriptions (onConflict: "id")
        AC->>DB: Upsert warranties with receipt_path (onConflict: "id")
        alt All uploads & upserts succeeded
            AC->>LS: Delete migrated receipt Blobs from IndexedDB
            AC->>LS: Clear guest subscriptions & warranties keys
            AC-->>U: Toast "Migrated X subscriptions & Y warranties"
        else Any upload/upsert failed
            AC->>LS: Keep local guest items intact (zero data loss)
            AC-->>U: Show non-blocking "Retry Cloud Sync" banner
        end
    end
```

### Key Migration Guarantees
1. **Idempotent on Retry:** Every guest item uses a client-generated UUID v4 (`id`), and all Storage uploads (`upsert: true`) and Postgres writes (`upsert(..., { onConflict: 'id' })`) are idempotent. Retrying after a dropped connection never duplicates rows.
2. **Existing Cloud Data Preserved:** If a returning user creates items while temporarily signed out and then logs back in, their new guest items merge cleanly alongside existing cloud items via unique UUIDs.
3. **Freemium Protection on Migration:** Migration never drops or blocks pre-existing guest items even if total items exceed Free tier caps; `planLimits` is checked only when creating *new* items after limits apply.
4. **No Premature Cleanup:** Local guest storage is cleared **only after** every receipt upload and Postgres upsert confirms success.

---

## 5. Supabase Schema & Security (`supabase/schema.sql`)

An idempotent SQL script ready for direct execution in the Supabase SQL Editor:

### Tables
1. **`public.profiles`**
   - `id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE`
   - `email text`
   - `default_currency text NOT NULL DEFAULT 'USD' CHECK (default_currency IN ('USD','EUR','GBP','CAD','AUD','SAR','AED','JPY'))`
   - `email_reminders_enabled boolean NOT NULL DEFAULT true`
   - `plan_tier text NOT NULL DEFAULT 'free' CHECK (plan_tier IN ('free','pro'))`
   - `created_at timestamptz NOT NULL DEFAULT now()`
2. **`public.subscriptions`**
   - `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
   - `user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE`
   - `name text NOT NULL`
   - `category text NOT NULL DEFAULT 'other'`
   - `amount numeric(12,2) NOT NULL CHECK (amount >= 0)`
   - `currency text NOT NULL DEFAULT 'USD' CHECK (currency IN ('USD','EUR','GBP','CAD','AUD','SAR','AED','JPY'))`
   - `billing_cycle text NOT NULL CHECK (billing_cycle IN ('weekly','monthly','quarterly','yearly'))`
   - `is_free_trial boolean NOT NULL DEFAULT false`
   - `next_renewal_date date NOT NULL`
   - `reminder_days_before integer NOT NULL DEFAULT 2 CHECK (reminder_days_before IN (2, 3, 7))`
   - `cancel_url text`
   - `notes text NOT NULL DEFAULT ''`
   - `status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','paused','canceled'))`
   - `last_reminded_for_date date`
   - `created_at timestamptz NOT NULL DEFAULT now()`
   - `updated_at timestamptz NOT NULL DEFAULT now()`
3. **`public.warranties`**
   - `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
   - `user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE`
   - `product_name text NOT NULL`
   - `retailer text NOT NULL DEFAULT ''`
   - `purchase_date date NOT NULL`
   - `warranty_months integer NOT NULL CHECK (warranty_months >= 1)`
   - `expiry_date date NOT NULL`
   - `price numeric(12,2) CHECK (price IS NULL OR price >= 0)`
   - `currency text NOT NULL DEFAULT 'USD' CHECK (currency IN ('USD','EUR','GBP','CAD','AUD','SAR','AED','JPY'))`
   - `serial_number text NOT NULL DEFAULT ''`
   - `receipt_path text`
   - `notes text NOT NULL DEFAULT ''`
   - `last_reminded_for_date date`
   - `created_at timestamptz NOT NULL DEFAULT now()`
   - `updated_at timestamptz NOT NULL DEFAULT now()`

### Triggers, Indexes, RLS & Storage Policies
- `handle_updated_at()` trigger on `subscriptions` and `warranties`.
- `handle_new_user()` (`SECURITY DEFINER`) trigger on `auth.users` insert to auto-create `public.profiles`.
- RLS enabled on all three tables with `DROP POLICY IF EXISTS` + `CREATE POLICY` strictly enforcing `auth.uid() = id` (`profiles`) and `auth.uid() = user_id` (`subscriptions`, `warranties`).
- Trigger/guard preventing authenticated client updates to `plan_tier` unless called via `service_role`.
- Private `receipts` Storage bucket (`public = false`, `file_size_limit = 1048576`, MIME types `image/webp`, `image/jpeg`, `image/png`) with `storage.objects` policies checking `bucket_id = 'receipts' AND (storage.foldername(name))[1] = auth.uid()::text` for `SELECT`, `INSERT`, `UPDATE`, and `DELETE`.

---

## 6. Automated 48h Email Reminder Engine

- **Schedule (`vercel.json`):** Daily cron trigger to `/api/cron/send-reminders` (`"0 8 * * *"`).
- **Security:** Requires `Authorization: Bearer ${process.env.CRON_SECRET}` (constant-time check). Returns `401` on bad/missing auth; returns `503` with clear JSON diagnostics if server keys (`CRON_SECRET`, `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`) are unconfigured.
- **Idempotent Selection & Delivery:**
  1. Uses server-only Supabase service-role client to read `profiles` with `email_reminders_enabled = true` (and valid `email`).
  2. Reads `subscriptions` where `status = 'active'` and `next_renewal_date` is within `[today, today + reminder_days_before]` AND `(last_reminded_for_date IS NULL OR last_reminded_for_date <> next_renewal_date)`.
  3. Reads `warranties` where `expiry_date` is within `[today, today + 14]` (14-day default claim window) AND `(last_reminded_for_date IS NULL OR last_reminded_for_date <> expiry_date)`.
  4. Sends responsive, XSS-escaped HTML emails via **Resend** showing service/product name, formatted amount, exact renewal/expiry date, countdown badge, and direct one-click Cancel button (`cancel_url`).
  5. Immediately updates `last_reminded_for_date = targetDate` per successfully sent record so retries never dispatch duplicates.

---

## 7. Phased Build & Verification Plan

After each phase completes, all applicable verification commands will be run (`npx tsc --noEmit`, `npm run lint`, `npm test`, and `npm run build` for Phases 2–4), with zero errors before pausing for user review.

### Phase 1 — Foundation, Pure Engines & Unit Tests
- Scaffold Next.js App Router (TypeScript strict, Tailwind CSS, `lucide-react`, `idb-keyval`, `@supabase/supabase-js`, `@supabase/ssr`, `resend`, Vitest + Testing Library + `jsdom` + `fake-indexeddb`).
- Configure Light/Dark theming, mobile/desktop shell tokens, `manifest.webmanifest`, and `.env.example`.
- Implement `src/lib/i18n/*` (`en` + `ar` full RTL dictionary & formatters).
- Implement pure domain modules: `types.ts`, `dates.ts`, `burnRate.ts`, `warrantyCountdown.ts`, `icsGenerator.ts`, `serviceTemplates.ts` (24 global services with verified cancel URLs), `env.ts`, `freemium/planLimits.ts`.
- Write comprehensive unit tests for burn rate, warranty countdown, `.ics` generation, templates, and plan limits.
- **Verify:** `npx tsc --noEmit`, `npm run lint`, `npm test`.

### Phase 2 — Guest-First Storage & Core Interactive UI
- Implement `GuestVaultRepository` (`localStorage` + `IndexedDB`), `imageCompression.ts` (canvas resize <=1200px, WebP/JPEG <400KB), and `AppDataContext` in Guest Mode.
- Build responsive `AppShell` (desktop sidebar, mobile bottom nav, Guest Banner, theme & RTL switcher controls).
- Build **Dashboard (`/`)**: multi-currency KPI cards, trial risk subtotals, "Upcoming in 7 Days" urgent strip with one-tap **Cancel Now**, quick-add triggers.
- Build **Subscriptions & Free Trials Vault (`/subscriptions`)**: 1-tap global template picker, add/edit/pause/cancel/delete flows, search/filters, one-tap **Add to Calendar (.ics)**.
- Build **Warranty & Receipt Vault (`/warranties`)**: add/edit/delete warranties, live countdown bar & badges, client-side compressed receipt upload, full-screen receipt preview modal.
- Write integration & UI tests covering Guest persistence, dashboard burn rate rendering, template addition, `.ics` export trigger, and warranty creation.
- **Verify:** `npx tsc --noEmit`, `npm run lint`, `npm test`, `npm run build`.

### Phase 3 — Supabase Backend, Auth & Guest-to-Cloud Migration
- Author complete idempotent `supabase/schema.sql` (tables, triggers, indexes, strict RLS, private `receipts` bucket policies).
- Implement `src/lib/supabase/{client,server,admin}.ts` (all gracefully null-safe when env vars are unset) and `/auth/callback/route.ts`.
- Implement `CloudVaultRepository` and `migrateGuestToCloud.ts` (idempotent upload + upsert + retryable error handling + local cleanup).
- Wire `AuthModal` (Google OAuth + Email Magic Link) and `GuestSyncBanner` migration states into `AppDataContext`.
- Write integration tests (mocked Supabase clients) proving atomic migration, partial-failure retention, and unconfigured local dev fallback.
- **Verify:** `npx tsc --noEmit`, `npm run lint`, `npm test`, `npm run build`.

### Phase 4 — Automated 48h Cron Reminders, Settings, Export & Freemium Polish
- Implement `src/lib/email/{reminderEngine,templates}.ts`, `/api/cron/send-reminders/route.ts`, and `vercel.json`.
- Implement `src/lib/domain/exportData.ts` (JSON & UTF-8 BOM CSV exports).
- Build **Settings (`/settings`)**: sync/dev mode status, sign-in/sign-out, EN/AR toggle, Light/Dark toggle, default currency, email alert toggle, JSON/CSV export buttons, plan status & `UpgradeModal`.
- Wire `planLimits` checks into creation flows (respecting `NEXT_PUBLIC_ENFORCE_LIMITS=false` default).
- Write unit, route handler, and UI tests covering cron bearer auth, reminder idempotency, JSON/CSV export formatting, Settings controls, and Upgrade modal.
- **Verify:** `npx tsc --noEmit`, `npm run lint`, `npm test`, `npm run build`.
