import "server-only";
import { IdSchema } from "@lore/shared";
import { UserError } from "@/lib/action-helpers";
import { createAdminClient } from "@/lib/supabase/admin";

/** The newest version of a live gallery style: what a brand or one of its videos is made in. */
export async function latestStyleVersion(styleIdRaw: string): Promise<string> {
  const style = IdSchema.safeParse(styleIdRaw);
  if (!style.success) throw new UserError("Pick a style from the list.");
  const admin = createAdminClient();
  const live = await admin.from("styles").select("id").eq("id", style.data).eq("status", "live").maybeSingle();
  if (!live.data) throw new UserError("That style is not available.");
  const v = await admin.from("style_versions").select("id").eq("style_id", style.data).order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (!v.data) throw new UserError("That style has no published version yet.");
  return v.data.id;
}
