"use server";

import { revalidatePath } from "next/cache";
import { VOICES } from "@lore/ai";
import { BrandSettingsSchema, DemoLoginSchema, PlatformSchema, type DemoLogin, type LoginStatus, type Platform } from "@lore/shared";
import { failResult as fail, UserError, type ActionResult } from "@/lib/action-helpers";
import { brandOrThrow } from "@/lib/brands/context";
import { checkLogin, removeLogin, saveLogin } from "@/lib/brands/logins";
import { disconnect } from "@/lib/social/connect";
import { createAdminClient } from "@/lib/supabase/admin";

const refresh = (brandId: string) => revalidatePath(`/app/brands/${brandId}`, "layout");

/** What the settings form sends. */
export type SettingsInput = {
  name: string;
  voice_id: string | null;
  post_time: string;
  timezone: string;
  post_trial: boolean;
};

export async function saveSettings(brandId: string, input: SettingsInput): Promise<ActionResult> {
  try {
    const { brand } = await brandOrThrow(brandId);
    const admin = createAdminClient();

    const parsed = BrandSettingsSchema.safeParse({ ...input, voice_id: input.voice_id || null });
    if (!parsed.success) throw new UserError(parsed.error.issues[0]?.message ? `Check the settings: ${parsed.error.issues[0].message}.` : "Check the settings.");
    const s = parsed.data;
    if (s.voice_id && !VOICES.some((v) => v.id === s.voice_id)) throw new UserError("Pick a voice from the list.");

    const r = await admin.from("brands").update(s).eq("id", brand.id).select("id");
    if (r.error) throw new Error(r.error.message);
    refresh(brand.id);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/** Stops posting to a platform and forgets its sign-in. */
export async function disconnectAccount(brandId: string, platformRaw: Platform): Promise<ActionResult> {
  try {
    const { brand } = await brandOrThrow(brandId);
    const platform = PlatformSchema.safeParse(platformRaw);
    if (!platform.success) throw new UserError("That platform is not known.");
    await disconnect(brand.id, platform.data);
    refresh(brand.id);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/** Hands a demo login to Atonom, whose browser films the website with it. The password is not kept here. */
export async function saveDemoLogin(brandId: string, input: DemoLogin): Promise<ActionResult> {
  try {
    const { brand } = await brandOrThrow(brandId);
    const parsed = DemoLoginSchema.safeParse(input);
    if (!parsed.success) throw new UserError(parsed.error.issues[0]?.message ?? "Check the demo login.");
    await saveLogin(brand, parsed.data);
    refresh(brand.id);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/** Whether Atonom could sign in with it yet. */
export async function checkDemoLogin(brandId: string, isLate: boolean): Promise<ActionResult<{ status: LoginStatus | null }>> {
  try {
    const { brand } = await brandOrThrow(brandId);
    return { ok: true, status: await checkLogin(brand.id, isLate === true) };
  } catch (e) {
    return fail(e);
  }
}

export async function removeDemoLogin(brandId: string): Promise<ActionResult> {
  try {
    const { brand } = await brandOrThrow(brandId);
    await removeLogin(brand.id);
    refresh(brand.id);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}
