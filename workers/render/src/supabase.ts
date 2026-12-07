import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@lore/shared";
import { getSupabaseServerEnv } from "@lore/shared/env";

/** Service-role client for pipeline steps. BYPASSES RLS. Server-side only. */
export function createServiceClient(): SupabaseClient<Database> {
  const env = getSupabaseServerEnv();
  return createClient<Database>(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
