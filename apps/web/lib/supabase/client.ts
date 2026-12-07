import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "@lore/shared";
import { getPublicEnv } from "@lore/shared/env";

export function createClient() {
  const env = getPublicEnv();
  return createBrowserClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
}
