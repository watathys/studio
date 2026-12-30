import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { clipsUsed, ensureRecorder, filmedOf, findFootage, PAGE, pagesOf, readSiteLogin, runRecorder, type FilmScene, type NewClip, type FootageDeps, type SiteFilmDeps, type SiteFilmVideo } from "@lore/ai";
import { ScriptBodySchema, SITE_CLIPS_BUCKET, SiteClipSchema, type SiteClip } from "@lore/shared";
import { getAtonomEnv } from "@lore/shared/env";
import { cutFilm } from "@lore/worker-render/site-film";
import type { createServiceClient } from "@lore/worker-render/voice";
import { supabasePlanStore } from "./store";

export type Db = ReturnType<typeof createServiceClient>;
export type Log = (message: string, data?: Record<string, unknown>) => void;

const MAX_CLIPS = 60;
const MAX_FILM_BYTES = 400 * 1024 * 1024;
const DOWNLOAD_TIMEOUT_MS = 3 * 60_000;

/** Said to the founder as it is. Anything else that goes wrong is only logged. */
export class FilmError extends Error {}

export const orThrow = (what: string, error: { message: string } | null): void => {
  if (error) throw new Error(`${what}: ${error.message}`);
};

export type Site = { startUrl: string; loginId: string | null };

/** The page to start on, signed in when the client gave a demo login that works. */
export async function siteOf(db: Db, brand: { id: string; source_kind: string; source_url: string }, apiKey: string, log: Log): Promise<Site> {
  const { data: login, error } = await db.from("brand_logins").select("login_id, login_url").eq("brand_id", brand.id).maybeSingle();
  orThrow("load the demo login", error);
  if (login) {
    const { status } = await readSiteLogin(login.login_id, { apiKey });
    await db.from("brand_logins").update({ status, updated_at: new Date().toISOString() }).eq("brand_id", brand.id);
    if (status === "validated") return { startUrl: `${new URL(login.login_url).origin}/`, loginId: login.login_id };
    log("the demo login does not work, filming public pages only", { status });
    if (brand.source_kind !== "website") return { startUrl: `${new URL(login.login_url).origin}/`, loginId: null };
  }
  if (brand.source_kind !== "website") throw new FilmError("We do not know your website yet. Add a demo login in Settings and the next video can show it.");
  return { startUrl: brand.source_url, loginId: null };
}

async function download(url: string, to: string): Promise<void> {
  if (new URL(url).protocol !== "https:") throw new Error("the recording is not on a secure address");
  const res = await fetch(url, { signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS) });
  if (!res.ok) throw new Error(`the recording could not be downloaded (${res.status})`);
  if (Number(res.headers.get("content-length") ?? 0) > MAX_FILM_BYTES) throw new Error("the recording is too large");
  await fs.writeFile(to, Buffer.from(await res.arrayBuffer()));
}

async function saveClip(db: Db, clip: NewClip): Promise<SiteClip> {
  const id = crypto.randomUUID();
  const [video_path, poster_path] = [`${clip.brandId}/${id}.mp4`, `${clip.brandId}/${id}.jpg`];
  const bucket = db.storage.from(SITE_CLIPS_BUCKET);
  orThrow("upload the clip", (await bucket.upload(video_path, await fs.readFile(clip.video), { contentType: "video/mp4" })).error);
  orThrow("upload the clip's picture", (await bucket.upload(poster_path, clip.poster, { contentType: "image/jpeg" })).error);
  const { description, page_path, signed_in, width, height, seconds, events } = clip;
  const { data, error } = await db
    .from("site_clips")
    .insert({ id, brand_id: clip.brandId, project_id: clip.projectId, description, page_path, signed_in, video_path, poster_path, width, height, seconds, events })
    .select("*")
    .single();
  orThrow("save the clip", error);
  return SiteClipSchema.parse(data);
}

type Loaded = Omit<SiteFilmVideo, "list"> & { site: Site };

/** Null unless this is one of a brand's how-to-use videos: only those have the product on screen. */
async function loadVideo(db: Db, projectId: string, apiKey: string, log: Log): Promise<Loaded | null> {
  const { data: item, error } = await db.from("brand_items").select("brand_id, kind").eq("project_id", projectId).limit(1).maybeSingle();
  orThrow("load the video", error);
  if (item?.kind !== "explainer") return null;
  const [brand, script] = await Promise.all([
    db.from("brands").select("id, name, source_kind, source_url").eq("id", item.brand_id).single(),
    db.from("scripts").select("body").eq("project_id", projectId).not("approved_at", "is", null).order("version", { ascending: false }).limit(1).single(),
  ]);
  for (const r of [brand, script]) orThrow("load what the video is made of", r.error);
  const site = await siteOf(db, brand.data!, apiKey, log);
  return {
    brandId: item.brand_id,
    brandName: brand.data!.name,
    lines: ScriptBodySchema.parse(script.data!.body).map((l) => ({ line: l.line })),
    signedIn: site.loginId !== null,
    site,
  };
}

const atonom = () => ({ apiKey: getAtonomEnv().ATONOM_API_KEY });

/** Finds, films and keeps clips of a client's site. The site is only asked for once something is filmed or looked at. */
export function footageDeps(db: Db, dir: string, log: Log, siteNow: () => Site): FootageDeps & Pick<SiteFilmDeps, "countUses" | "saveVersion"> {
  const record = async (scenes: FilmScene[]) => {
    const { startUrl, loginId } = siteNow();
    const recorderId = await ensureRecorder(atonom());
    return runRecorder({ recorderId, startUrl, loginId, scenes }, atonom());
  };
  return {
    log,
    async clips(brandId) {
      const { data, error } = await db.from("site_clips").select("*").eq("brand_id", brandId).is("removed_at", null).order("created_at", { ascending: false }).limit(MAX_CLIPS);
      orThrow("load earlier clips", error);
      return (data ?? []).map((c) => SiteClipSchema.parse(c));
    },
    look: async () => pagesOf((await record([])).events),
    async film(scenes) {
      const { events, recordingUrl } = await record(scenes);
      const file = path.join(dir, "film.mp4");
      await download(recordingUrl!, file);
      return cutFilm(file, filmedOf(events), PAGE, path.join(dir, "clips"));
    },
    save: (clip) => saveClip(db, clip),
    async countUses(ids) {
      orThrow("count the clips", (await db.rpc("count_site_clip_uses", { p_ids: ids })).error);
    },
    saveVersion: (projectId, list, note) => supabasePlanStore(db).saveVersion(projectId, list, note),
  };
}

/** Room for one scene per line of the script when it is filmed. */
const SCENE_S = 4;

/**
 * Pictures of the client's real product for a video that shows how to use it, so the film draws the screens as they
 * are. Clips from earlier videos come first. Nothing that goes wrong here stops the video: without pictures the film
 * draws a plain screen with the client's name.
 */
export async function pictureWebsite(db: Db, projectId: string, log: Log): Promise<void> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "site-film-"));
  try {
    const video = await loadVideo(db, projectId, atonom().apiKey, log);
    if (!video) return;
    const windows = video.lines.map((_, i) => ({ start: i * SCENE_S, end: (i + 1) * SCENE_S }));
    const { found } = await findFootage(projectId, { ...video, windows }, footageDeps(db, dir, log, () => video.site));
    log("pictures of the website", { projectId, said: clipsUsed(found).said });
  } catch (e) {
    log("the website could not be pictured for this video", { projectId, error: e instanceof Error ? e.message : String(e) });
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
}
