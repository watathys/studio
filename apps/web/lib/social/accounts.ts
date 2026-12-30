import "server-only";
import { oauthClient } from "@lore/brand";
import { PlatformSchema, type Platform } from "@lore/shared";
import { getSocialEnv } from "@lore/shared/env";
import type { createClient } from "@/lib/supabase/server";

type Client = Awaited<ReturnType<typeof createClient>>;

/** Whether a brand can post to a platform, and as whom. */
export type AccountView =
  | { platform: Platform; state: "connected" | "expired"; handle: string }
  | { platform: Platform; state: "not_connected" }
  /** This deployment has no keys for the platform, so nobody can sign in to it yet. */
  | { platform: Platform; state: "not_set_up" };

/** Every platform we post to, with the brand's account on it. */
export async function loadAccounts(supabase: Client, brandId: string): Promise<AccountView[]> {
  const links = await supabase.from("brand_accounts").select("platform, social_account_id").eq("brand_id", brandId);
  if (links.error) throw new Error(`accounts query failed: ${links.error.message}`);
  const ids = links.data.map((l) => l.social_account_id);
  const accounts = ids.length ? await supabase.from("social_accounts").select("id, handle, status").in("id", ids) : { data: [], error: null };
  if (accounts.error) throw new Error(`accounts query failed: ${accounts.error.message}`);
  const env = getSocialEnv();

  return PlatformSchema.options.map((platform): AccountView => {
    const link = links.data.find((l) => l.platform === platform);
    const account = accounts.data?.find((a) => a.id === link?.social_account_id);
    if (account) return { platform, handle: account.handle, state: account.status === "connected" ? "connected" : "expired" };
    return { platform, state: oauthClient(platform, env) ? "not_connected" : "not_set_up" };
  });
}
