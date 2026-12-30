import "server-only";
import { DrawingSchema, PlannedShotSchema, SITE_CLIPS_BUCKET, SiteClipSchema, type SiteClip } from "@lore/shared";
import { signedUrls } from "@/lib/creators/storage";
import { createAdminClient } from "@/lib/supabase/admin";

/** What earlier videos of a brand left behind for the next ones. */

const MAX_CLIPS = 60;
const MAX_DRAWINGS = 90;

export type ClipView = Pick<SiteClip, "id" | "description" | "page_path" | "signed_in" | "seconds" | "uses"> & { video: string | null; poster: string | null };
export type DrawingView = { id: string; kind: "person" | "place" | "object"; description: string; uses: number; /** A picture of it in the video it was drawn for. */ picture: string | null };
export type BrandAssets = { clips: ClipView[]; drawings: DrawingView[] };

type Db = ReturnType<typeof createAdminClient>;

async function loadClips(db: Db, brandId: string): Promise<ClipView[]> {
  const { data, error } = await db.from("site_clips").select("*").eq("brand_id", brandId).is("removed_at", null).order("created_at", { ascending: false }).limit(MAX_CLIPS);
  if (error) throw new Error(`clips query failed: ${error.message}`);
  const clips = data.map((c) => SiteClipSchema.parse(c));
  const urls = await signedUrls(SITE_CLIPS_BUCKET, clips.flatMap((c) => [c.video_path, c.poster_path]));
  return clips.map(({ id, description, page_path, signed_in, seconds, uses, video_path, poster_path }) => ({
    id, description, page_path, signed_in, seconds, uses, video: urls.get(video_path) ?? null, poster: urls.get(poster_path) ?? null,
  }));
}

/** For each shot of a video's newest version: what is in it, and its small picture. */
async function picturesOf(db: Db, projectId: string): Promise<{ things: Set<string>; picture: string }[]> {
  const [list, pictures] = await Promise.all([
    db.from("shot_lists").select("json").eq("project_id", projectId).order("version", { ascending: false }).limit(1).maybeSingle(),
    db.from("render_shots").select("shot_id, thumb").eq("project_id", projectId).not("thumb", "is", null).order("updated_at", { ascending: false }).limit(200),
  ]);
  for (const r of [list, pictures]) if (r.error) throw new Error(`pictures query failed: ${r.error.message}`);
  const newest = new Map([...(pictures.data ?? [])].reverse().map((p) => [p.shot_id, p.thumb]));
  const shots = (list.data?.json as { shots?: unknown[] } | null)?.shots ?? [];
  return shots.flatMap((raw) => {
    const shot = PlannedShotSchema.safeParse(raw).data;
    const picture = shot && newest.get(shot.id);
    // Film of the website covers what was drawn.
    if (!picture || (raw as { footage?: unknown }).footage) return [];
    return [{ things: new Set([shot.set, ...shot.cast.flatMap((c) => [c.char, ...(c.holds ? [c.holds] : [])]), ...(shot.props ?? []).map((p) => p.id)]), picture }];
  });
}

async function loadDrawings(db: Db, brandId: string): Promise<DrawingView[]> {
  const { data, error } = await db.from("drawings").select("id, kind, description, uses, project_id, drawing").eq("brand_id", brandId).order("created_at", { ascending: false }).limit(MAX_DRAWINGS);
  if (error) throw new Error(`drawings query failed: ${error.message}`);
  const projects = [...new Set(data.flatMap((d) => (d.project_id ? [d.project_id] : [])))];
  const pictures = new Map(await Promise.all(projects.map(async (id) => [id, await picturesOf(db, id)] as const)));
  return data.map((d) => {
    const item = DrawingSchema.safeParse(d.drawing).data?.item.id;
    const picture = item && d.project_id ? pictures.get(d.project_id)?.find((p) => p.things.has(item))?.picture : undefined;
    return { id: d.id, kind: d.kind, description: d.description, uses: d.uses, picture: picture ?? null };
  });
}

/** Only call this for a brand the person may see: it reads with the service role. */
export async function loadAssets(brandId: string): Promise<BrandAssets> {
  const db = createAdminClient();
  const [clips, drawings] = await Promise.all([loadClips(db, brandId), loadDrawings(db, brandId)]);
  return { clips, drawings };
}
