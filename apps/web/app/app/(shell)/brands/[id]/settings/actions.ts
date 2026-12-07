"use server";

import { revalidatePath } from "next/cache";
import { VOICES } from "@lore/ai";
import { createPublishAdapter } from "@lore/brand";
import { BrandSettingsSchema, IdSchema } from "@lore/shared";
import { getPublishEnv } from "@lore/shared/env";
import { failResult as fail, UserError, type ActionResult } from "@/lib/action-helpers";
import { brandOrThrow } from "@/lib/brands/context";
import { requireAdminAction } from "@/lib/creators/session";
import { createAdminClient } from "@/lib/supabase/admin";

const paths = (brandId: string) => {
  revalidatePath(`/app/brands/${brandId}`);
  revalidatePath(`/app/brands/${brandId}/settings`);
};

/** What the settings form sends. The style is picked by style (not version): the newest version of a live style is used. */
export type SettingsInput = {
  name: string;
  style_id: string | null;
  voice_id: string | null;
  posts_per_week: number;
  post_time: string;
  timezone: string;
  auto_post: boolean;
  post_trial: boolean;
  hold_flagged: boolean;
};

export async function saveSettings(brandId: string, input: SettingsInput): Promise<ActionResult> {
  try {
    const { brand } = await brandOrThrow(brandId);
    const admin = createAdminClient();

    let styleVersionId: string | null = null;
    if (input.style_id) {
      const style = IdSchema.safeParse(input.style_id);
      if (!style.success) throw new UserError("Pick a style from the list.");
      const live = await admin.from("styles").select("id").eq("id", style.data).eq("status", "live").maybeSingle();
      if (!live.data) throw new UserError("That style is not available.");
      const v = await admin.from("style_versions").select("id").eq("style_id", style.data).order("created_at", { ascending: false }).limit(1).maybeSingle();
      if (!v.data) throw new UserError("That style has no published version yet.");
      styleVersionId = v.data.id;
    }

    const parsed = BrandSettingsSchema.safeParse({ ...input, style_version_id: styleVersionId, voice_id: input.voice_id || null });
    if (!parsed.success) throw new UserError(parsed.error.issues[0]?.message ? `Check the settings: ${parsed.error.issues[0].message}.` : "Check the settings.");
    const s = parsed.data;
    if (s.voice_id && !VOICES.some((v) => v.id === s.voice_id)) throw new UserError("Pick a voice from the list.");
    if (s.auto_post && !brand.social_account_id) throw new UserError("Connect an account before turning on auto-post.");

    const r = await admin.from("brands").update(s).eq("id", brand.id).select("id");
    if (r.error) throw new Error(r.error.message);
    paths(brand.id);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/**
 * Connects the Instagram account a brand posts to, from a long-lived access token the person pastes. Only reviewers
 * can do this for now (the app is in development mode with Meta until it passes review), which is also what keeps
 * strangers from putting tokens into the system before we have invited anyone.
 */
export async function connectAccount(brandId: string, token: string): Promise<ActionResult<{ handle: string }>> {
  try {
    const { brand } = await brandOrThrow(brandId);
    await requireAdminAction();
    const accessToken = token.trim();
    if (!accessToken) throw new UserError("Paste the access token.");

    const adapter = createPublishAdapter(getPublishEnv());
    let identity;
    try {
      identity = await adapter.verifyAccount(accessToken);
    } catch (e) {
      console.error("[brands] token check failed:", e instanceof Error ? e.message : e);
      throw new UserError("That token did not work. It must belong to an Instagram professional account, with permission to publish.");
    }

    const admin = createAdminClient();
    const account = await admin
      .from("social_accounts")
      .upsert(
        { workspace_id: brand.workspace_id, platform: "instagram", external_id: identity.externalId, handle: identity.handle, status: "connected" },
        { onConflict: "workspace_id,platform,external_id" },
      )
      .select("id")
      .single();
    if (account.error || !account.data) throw new Error(account.error?.message ?? "no account row");

    // The token table is kept out of the typed schema on purpose: nothing should ever `select *` it.
    const tokens = admin as unknown as { from(t: string): { upsert(v: object, o: object): Promise<{ error: { message: string } | null }> } };
    const saved = await tokens
      .from("social_account_tokens")
      .upsert({ social_account_id: account.data.id, access_token: accessToken, expires_at: null, updated_at: new Date().toISOString() }, { onConflict: "social_account_id" });
    if (saved.error) throw new Error(saved.error.message);

    const linked = await admin.from("brands").update({ social_account_id: account.data.id }).eq("id", brand.id).select("id");
    if (linked.error) throw new Error(linked.error.message);
    paths(brand.id);
    return { ok: true, handle: identity.handle };
  } catch (e) {
    return fail(e);
  }
}

/** Stops posting: the account is unlinked from the brand and auto-post is turned off. Videos wait where they are. */
export async function disconnectAccount(brandId: string): Promise<ActionResult> {
  try {
    const { brand } = await brandOrThrow(brandId);
    const r = await createAdminClient().from("brands").update({ social_account_id: null, auto_post: false }).eq("id", brand.id).select("id");
    if (r.error) throw new Error(r.error.message);
    paths(brand.id);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}
