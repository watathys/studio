import "server-only";
import { isDryRunId } from "@lore/brand";
import { PostOptionsSchema, RENDER_BUCKET, type BrandItem, type ItemPostStatus, type Platform, type PostOptions } from "@lore/shared";
import { createAdminClient } from "@/lib/supabase/admin";
import type { createClient } from "@/lib/supabase/server";
import { loadItems } from "./data";

type Client = Awaited<ReturnType<typeof createClient>>;

const VIDEO_URL_TTL_S = 3600;

export type CalendarPost = { platform: Platform; status: ItemPostStatus; note: string | null; options: PostOptions; /** It went through every step, but not to the platform. */ isRehearsal: boolean };

/** A finished video: where it goes and when, with its file while it is not out yet. */
export type CalendarVideo = { item: BrandItem; posts: CalendarPost[]; videoUrl: string | null };

export async function loadCalendar(supabase: Client, brandId: string): Promise<CalendarVideo[]> {
  const items = await loadItems(supabase, brandId, ["finished", "scheduled", "posted"]);
  if (!items.length) return [];
  const [posts, urls] = await Promise.all([loadPosts(supabase, brandId), signFinals(supabase, items.filter((i) => i.status !== "posted"))]);
  return items.map((item) => ({ item, posts: posts.get(item.id) ?? [], videoUrl: urls.get(item.final_render_id ?? "") ?? null }));
}

async function loadPosts(supabase: Client, brandId: string): Promise<Map<string, CalendarPost[]>> {
  const { data, error } = await supabase.from("brand_item_posts").select("item_id, platform, status, note, options, post_id").eq("brand_id", brandId);
  if (error) throw new Error(`posts query failed: ${error.message}`);
  const ids = data.flatMap((p) => p.post_id ?? []);
  const out = ids.length ? await supabase.from("posts").select("id, external_id").in("id", ids) : { data: [], error: null };
  if (out.error) throw new Error(`posts query failed: ${out.error.message}`);
  const rehearsed = new Set((out.data ?? []).flatMap((p) => (isDryRunId(p.external_id) ? [p.id] : [])));

  return data.reduce((map, p) => {
    const post: CalendarPost = { platform: p.platform, status: p.status, note: p.note, options: PostOptionsSchema.safeParse(p.options).data ?? {}, isRehearsal: p.post_id !== null && rehearsed.has(p.post_id) };
    return new Map(map).set(p.item_id, [...(map.get(p.item_id) ?? []), post]);
  }, new Map<string, CalendarPost[]>());
}

/** Links to the finished files, by render id. The rows are read as the user, so only their own videos are signed. */
async function signFinals(supabase: Client, items: readonly BrandItem[]): Promise<Map<string, string>> {
  const ids = items.flatMap((i) => i.final_render_id ?? []);
  if (!ids.length) return new Map();
  const { data, error } = await supabase.from("renders").select("id, path").in("id", ids);
  if (error) throw new Error(`renders query failed: ${error.message}`);
  const files = data.flatMap((r) => (r.path ? [{ id: r.id, path: r.path }] : []));
  if (!files.length) return new Map();
  const signed = await createAdminClient().storage.from(RENDER_BUCKET).createSignedUrls(files.map((f) => f.path), VIDEO_URL_TTL_S);
  if (signed.error) throw new Error(`sign videos failed: ${signed.error.message}`);
  const urlOf = new Map(signed.data.map((s) => [s.path, s.signedUrl]));
  return new Map(files.flatMap((f) => {
    const url = urlOf.get(f.path);
    return url ? [[f.id, url] as const] : [];
  }));
}
