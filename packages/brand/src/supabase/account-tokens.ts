import type { SupabaseClient } from "@supabase/supabase-js";
import type { Platform } from "@lore/shared";
import { PublishError, type PublishAccount } from "../publish/adapter";
import type { Tokens } from "../publish/oauth";
import { expireAccount, must, type Db } from "./db";

/** Gets a new access token from the platform. Knows our app's keys, so it is handed in. */
export type RefreshTokens = (platform: Platform, tokens: Tokens) => Promise<Tokens>;

const MIN = 60_000;
const DAY = 24 * 60 * MIN;
/** Renew this long before the end. Instagram's last sixty days and cannot be renewed once they ran out. */
const RENEW_BEFORE_MS: Readonly<Record<Platform, number>> = { instagram: 15 * DAY, tiktok: 30 * MIN, youtube: 15 * MIN };

type TokenRow = { access_token: string; refresh_token: string | null; expires_at: string | null };
// Tokens are kept out of the typed schema on purpose (nothing should `select *` them by accident), so they are read
// and written through an untyped client with their own row type.
const tokenTable = (db: Db) => (db as unknown as SupabaseClient).from("social_account_tokens");
const asTokens = (r: TokenRow): Tokens => ({ accessToken: r.access_token, refreshToken: r.refresh_token, expiresAt: r.expires_at });
const readTokens = async (db: Db, accountId: string) =>
  must("load token", await tokenTable(db).select("access_token, refresh_token, expires_at").eq("social_account_id", accountId).maybeSingle<TokenRow>());

export async function saveTokens(db: Db, accountId: string, t: Tokens): Promise<void> {
  const row = { social_account_id: accountId, access_token: t.accessToken, refresh_token: t.refreshToken, expires_at: t.expiresAt, updated_at: new Date().toISOString() };
  must("save token", await tokenTable(db).upsert(row, { onConflict: "social_account_id" }).select("social_account_id"));
}

/** Replaces tokens that are still there. False when the account was disconnected meanwhile: its sign-in must stay deleted. */
async function renewTokens(db: Db, accountId: string, t: Tokens): Promise<boolean> {
  const row = { access_token: t.accessToken, refresh_token: t.refreshToken, expires_at: t.expiresAt, updated_at: new Date().toISOString() };
  return (must("renew token", await tokenTable(db).update(row).eq("social_account_id", accountId).select("social_account_id")) ?? []).length > 0;
}

/** The account to post as, with a token that works now. Null when it is not connected or its sign-in has ended. */
export async function loadAccount(db: Db, accountId: string, refresh?: RefreshTokens, now = new Date()): Promise<PublishAccount | null> {
  const [account, row] = await Promise.all([
    db.from("social_accounts").select("id, platform, external_id, handle, status").eq("id", accountId).maybeSingle().then((r) => must("load account", r)),
    readTokens(db, accountId),
  ]);
  if (!account || !row || account.status !== "connected") return null;
  const tokens = await fresh(db, accountId, account.platform, asTokens(row), refresh, now);
  return tokens && { id: account.id, platform: account.platform, externalId: account.external_id, handle: account.handle, accessToken: tokens.accessToken };
}

async function fresh(db: Db, accountId: string, platform: Platform, tokens: Tokens, refresh: RefreshTokens | undefined, now: Date): Promise<Tokens | null> {
  const left = tokens.expiresAt ? Date.parse(tokens.expiresAt) - now.getTime() : Infinity;
  if (left > RENEW_BEFORE_MS[platform]) return tokens;
  if (!refresh) return left > 0 ? tokens : null;
  try {
    const next = await refresh(platform, tokens);
    return (await renewTokens(db, accountId, next)) ? next : null;
  } catch (e) {
    // Another run may have renewed it a moment ago, which ends the old one.
    const latest = await readTokens(db, accountId);
    if (latest && latest.access_token !== tokens.accessToken) return asTokens(latest);
    if (left > 0) return tokens;
    if (!(e instanceof PublishError) || !e.needsReconnect) throw e;
    await expireAccount(db, accountId);
    return null;
  }
}
