import "server-only";
import { exchangeCode, liveAdapter, saveTokens, type OAuthClient } from "@lore/brand";
import { PlatformSchema, type Brand, type Platform } from "@lore/shared";
import { getAppUrlEnv, getPublishEnv } from "@lore/shared/env";
import { createAdminClient } from "@/lib/supabase/admin";

/** How long a founder has to sign in on the platform before the way back stops working. */
const STATE_TTL_S = 600;

/** Why connecting did not work, as it travels in the URL. */
export const CONNECT_ERRORS = {
  "not-set-up": "Signing in to that platform is not set up on this server yet.",
  cancelled: "The sign-in was cancelled, so nothing was connected.",
  expired: "That sign-in took too long or was opened in another browser. Try again.",
  refused: "The platform did not accept the sign-in. Try again, and allow everything it asks for.",
} as const;
export type ConnectError = keyof typeof CONNECT_ERRORS;

export const cookieName = (platform: Platform): string => `social_${platform}`;
export const cookieOptions = (platform: Platform) =>
  ({ httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: `/api/social/${platform}`, maxAge: STATE_TTL_S }) as const;

/** Must be, letter for letter, the address registered with the platform. */
export const redirectUri = (platform: Platform): string => `${getAppUrlEnv().APP_URL.replace(/\/$/, "")}/api/social/${platform}/callback`;

export const parsePlatform = (raw: string): Platform | null => PlatformSchema.safeParse(raw).data ?? null;

/** Swaps the one-time code for tokens, asks the platform whose they are, and lets the brand post there. */
export async function connectWithCode(brand: Brand, platform: Platform, client: OAuthClient, code: string): Promise<void> {
  const tokens = await exchangeCode(platform, client, { code, redirectUri: redirectUri(platform) });
  const identity = await liveAdapter(platform, getPublishEnv()).verifyAccount(tokens.accessToken);

  const db = createAdminClient();
  const account = await db
    .from("social_accounts")
    .upsert({ workspace_id: brand.workspace_id, platform, external_id: identity.externalId, handle: identity.handle, status: "connected" }, { onConflict: "workspace_id,platform,external_id" })
    .select("id")
    .single();
  if (account.error || !account.data) throw new Error(`save account failed: ${account.error?.message}`);
  await saveTokens(db, account.data.id, tokens);
  const link = await db.rpc("link_brand_account", { p_brand: brand.id, p_account: account.data.id });
  if (link.error) throw new Error(`link account failed: ${link.error.message}`);
  if (link.data) await forgetIfUnused(db, link.data);
}

/**
 * Takes the account off the brand. Videos on the calendar stay there but are not posted on that platform any more. The
 * sign-in itself is deleted once no brand uses it.
 */
export async function disconnect(brandId: string, platform: Platform): Promise<void> {
  const db = createAdminClient();
  const { data: accountId, error } = await db.rpc("unlink_brand_account", { p_brand: brandId, p_platform: platform });
  if (error) throw new Error(`unlink account failed: ${error.message}`);
  if (accountId) await forgetIfUnused(db, accountId);
}

/** Deletes an account's sign-in once no brand posts to it any more. */
async function forgetIfUnused(db: ReturnType<typeof createAdminClient>, accountId: string): Promise<void> {
  const others = await db.from("brand_accounts").select("brand_id", { count: "exact", head: true }).eq("social_account_id", accountId);
  if (others.error) throw new Error(`count brands failed: ${others.error.message}`);
  if (others.count) return;
  const revoked = await db.from("social_accounts").update({ status: "revoked" }).eq("id", accountId);
  if (revoked.error) throw new Error(`revoke account failed: ${revoked.error.message}`);
  await deleteTokens(db, accountId);
}

/** The token table is kept out of the typed schema on purpose: nothing should ever `select *` it. */
async function deleteTokens(db: ReturnType<typeof createAdminClient>, accountId: string): Promise<void> {
  type TokenTable = { from(t: string): { delete(): { eq(c: string, v: string): Promise<{ error: { message: string } | null }> } } };
  const gone = await (db as unknown as TokenTable).from("social_account_tokens").delete().eq("social_account_id", accountId);
  if (gone.error) throw new Error(`delete sign-in failed: ${gone.error.message}`);
}
