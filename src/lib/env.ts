export interface SupabasePublicConfig {
  url: string;
  anonKey: string;
}

export interface SupabaseServiceRoleConfig {
  url: string;
  serviceRoleKey: string;
}

export interface ResendConfig {
  apiKey: string;
  fromEmail: string;
}

function isValidHttpUrl(value: string | undefined): value is string {
  if (!value) {
    return false;
  }
  const trimmed = value.trim();
  if (!trimmed) {
    return false;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function getNonEmptyEnv(value: string | undefined): string | null {
  if (!value) {
    return null;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Public Supabase configuration safe to use in client & server components.
 * Returns null in local/guest dev mode when env vars are omitted.
 */
export function getSupabasePublicConfig(): SupabasePublicConfig | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = getNonEmptyEnv(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  if (!isValidHttpUrl(url) || !anonKey) {
    return null;
  }
  return { url: url.trim(), anonKey };
}

export function isSupabaseConfigured(): boolean {
  return getSupabasePublicConfig() !== null;
}

/**
 * Server-only Supabase service-role configuration for background/cron jobs.
 */
export function getSupabaseServiceRoleConfig(): SupabaseServiceRoleConfig | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = getNonEmptyEnv(process.env.SUPABASE_SERVICE_ROLE_KEY);
  if (!isValidHttpUrl(url) || !serviceRoleKey) {
    return null;
  }
  return { url: url.trim(), serviceRoleKey };
}

export function getResendConfig(): ResendConfig | null {
  const apiKey = getNonEmptyEnv(process.env.RESEND_API_KEY);
  if (!apiKey) {
    return null;
  }
  const fromEmail =
    getNonEmptyEnv(process.env.RESEND_FROM_EMAIL) ?? "SubGuard Alerts <alerts@subguard.app>";
  return { apiKey, fromEmail };
}

export function isResendConfigured(): boolean {
  return getResendConfig() !== null;
}

export function getCronSecret(): string | null {
  return getNonEmptyEnv(process.env.CRON_SECRET);
}

export function getAppUrl(): string {
  const raw = process.env.NEXT_PUBLIC_APP_URL;
  return isValidHttpUrl(raw) ? raw.trim().replace(/\/+$/, "") : "http://localhost:3000";
}
