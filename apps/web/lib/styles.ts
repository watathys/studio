import "server-only";
import { StylePageSchema, StyleSlugSchema, StyleSummarySchema, type StylePage, type StyleSummary } from "@lore/shared";
import { createClient } from "@/lib/supabase/server";

/** Live styles for the public gallery. Returns [] (and logs) if the query fails. */
export async function getPublicStyles(): Promise<StyleSummary[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("style_gallery")
    .select("id, slug, name, creator, kind, preview_url, views_claimed, views_verified, created_at")
    .order("created_at", { ascending: true })
    .limit(24);

  if (error) {
    console.error("[styles] query failed:", error.message);
    return [];
  }

  const parsed = StyleSummarySchema.array().safeParse(data);
  if (!parsed.success) {
    console.error("[styles] unexpected row shape:", parsed.error.message);
    return [];
  }
  return parsed.data;
}

const PAGE_COLUMNS =
  "id, slug, name, kind, preview_url, stills, created_at, creator_handle, creator_name, creator_bio, creator_links, videos, views_claimed, views_verified";

/** One live style for its public page, or null. The view only ever returns live styles and hides unverified view counts. */
export async function getStylePage(slug: string): Promise<StylePage | null> {
  if (!StyleSlugSchema.safeParse(slug).success) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.from("style_pages").select(PAGE_COLUMNS).eq("slug", slug).maybeSingle();
  if (error) {
    console.error("[styles] page query failed:", error.message);
    return null;
  }
  if (!data) return null;
  const parsed = StylePageSchema.safeParse(data);
  if (!parsed.success) {
    console.error("[styles] unexpected page shape:", parsed.error.message);
    return null;
  }
  return parsed.data;
}
