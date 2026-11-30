import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseServiceRoleConfig } from "../env";

/**
 * Server-only Supabase admin client using SUPABASE_SERVICE_ROLE_KEY.
 * Never import in client components.
 */
export function createSupabaseAdminClient(): SupabaseClient | null {
  const config = getSupabaseServiceRoleConfig();
  if (!config) {
    return null;
  }

  return createClient(config.url, config.serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}
