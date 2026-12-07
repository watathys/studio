import type { SupabaseClient } from "@supabase/supabase-js";
import {
  BrandBriefSchema,
  type Brand,
  type BrandBrief,
  type BrandItem,
  type Database,
} from "@lore/shared";
import type { PublishAccount } from "../publish/adapter";
import type { ItemPatch, ItemStatus } from "../engine/store";

/** The service-role client. These stores bypass RLS: they run in jobs and server actions that have checked access. */
export type Db = SupabaseClient<Database>;

/**
 * Returns the data of a query, or throws with `what` failed. Typed as non-null: a query that finds nothing returns a
 * null row at run time, so callers that look for one row still check it (`if (!row)`).
 */
export function must<D>(what: string, r: { data: D; error: { message: string } | null }): NonNullable<D> {
  if (r.error) throw new Error(`${what}: ${r.error.message}`);
  return r.data as NonNullable<D>;
}

export const asItem = (row: unknown) => row as BrandItem;
export const asBrand = (row: unknown) => row as Brand;

export async function loadBrand(db: Db, brandId: string): Promise<Brand> {
  const r = await db.from("brands").select("*").eq("id", brandId).maybeSingle();
  const row = must("load brand", r);
  if (!row) throw new Error("This brand no longer exists.");
  return asBrand(row);
}

/** The newest approved brief. Nothing is written, planned or posted from a draft. */
export async function loadApprovedBrief(db: Db, brandId: string): Promise<{ id: string; body: BrandBrief } | null> {
  const r = await db
    .from("brand_briefs")
    .select("id, body")
    .eq("brand_id", brandId)
    .eq("status", "approved")
    .order("version", { ascending: false })
    .limit(1)
    .maybeSingle();
  const row = must("load brief", r);
  if (!row) return null;
  return { id: row.id, body: BrandBriefSchema.parse(row.body) };
}

/** Changes an item only if it is still in one of the `from` states. False when it has moved on. */
export async function transition(db: Db, itemId: string, from: ItemStatus | readonly ItemStatus[], patch: ItemPatch): Promise<boolean> {
  const states = Array.isArray(from) ? [...from] : [from as ItemStatus];
  const r = await db.from("brand_items").update(patch).eq("id", itemId).in("status", states).select("id");
  return must("update item", r).length > 0;
}

/** The account to post as, with its token. Null when it is not connected or its token has run out. */
export async function loadAccount(db: Db, accountId: string, now = new Date()): Promise<PublishAccount | null> {
  // Tokens are kept out of the typed schema on purpose (nothing should `select *` them by accident), so this one
  // read goes through an untyped client with its own row type.
  const tokens = db as unknown as SupabaseClient;
  const [acc, tok] = await Promise.all([
    db.from("social_accounts").select("id, external_id, handle, status").eq("id", accountId).maybeSingle(),
    tokens.from("social_account_tokens").select("access_token, expires_at").eq("social_account_id", accountId).maybeSingle<{ access_token: string; expires_at: string | null }>(),
  ]);
  const account = must("load account", acc);
  const token = must("load token", tok);
  if (!account || !token || account.status !== "connected") return null;
  if (token.expires_at && Date.parse(token.expires_at) <= now.getTime()) return null;
  return { id: account.id, externalId: account.external_id, handle: account.handle, accessToken: token.access_token };
}

export async function expireAccount(db: Db, accountId: string): Promise<void> {
  must("expire account", await db.from("social_accounts").update({ status: "expired" }).eq("id", accountId).select("id"));
}
