import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@lore/shared";
import { getSupabaseServerEnv } from "@lore/shared/env";

/**
 * Service-role client. BYPASSES RLS. Server-only: use for waitlist inserts,
 * webhooks and pipeline jobs, never with user-supplied filters.
 */
export function createAdminClient() {
  const env = getSupabaseServerEnv();
  return createClient<Database>(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
