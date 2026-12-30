import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { NoFilmError, runSpecAd, type AdScene, type ProductPicture, type SpecAdDeps, type SpecAdVideo } from "@lore/ai";
import { AD_TOOLS } from "@lore/renderer/spec-ad";
import { BrandBriefSchema, IdeaNotesSchema, ScriptBodySchema, scriptFromText, scriptToText, SITE_CLIPS_BUCKET } from "@lore/shared";
import { getAtonomEnv } from "@lore/shared/env";
import { lookOfClips, stillOf } from "@lore/worker-render/site-film";
import { FilmError, footageDeps, orThrow, siteOf, type Db, type Log, type Site } from "./film";
import { supabasePlanStore } from "./store";

type Loaded = SpecAdVideo & { site: Site };

const addressOf = (url: string) => new URL(url).host.replace(/^www\./, "");

/** The site to film. Without Atonom's key only earlier clips can be used, which can be enough. */
async function siteFor(db: Db, brand: { id: string; source_kind: string; source_url: string }, log: Log): Promise<Site> {
  let apiKey: string;
  try {
    apiKey = getAtonomEnv().ATONOM_API_KEY;
  } catch (e) {
    log("there is no Atonom key, so nothing new can be filmed", { error: e instanceof Error ? e.message : String(e) });
    return { startUrl: brand.source_url, loginId: null };
  }
  return siteOf(db, brand, apiKey, log);
}

/**
 * What the ad should cover. The title and the plan came with the idea, so they only count while its text is still the
 * one we suggested: after a change they could say something else than the client does.
 */
function coverOf(item: { title: string; idea: string; hook_draft: unknown }, approved: string): Pick<SpecAdVideo, "angle" | "plan"> {
  if (approved !== scriptToText(scriptFromText(item.idea, []))) return { angle: approved, plan: null };
  return { angle: `${item.title}\n${approved}`, plan: IdeaNotesSchema.safeParse(item.hook_draft).data?.plan.trim() || null };
}

/** Null when a version was already saved: then the ad only has to be drawn. */
async function loadAd(db: Db, projectId: string, log: Log): Promise<Loaded | null> {
  const [item, script, latest] = await Promise.all([
    db.from("brand_items").select("brand_id, purpose, title, idea, hook_draft").eq("project_id", projectId).limit(1).single(),
    db.from("scripts").select("body").eq("project_id", projectId).not("approved_at", "is", null).order("version", { ascending: false }).limit(1).single(),
    db.from("shot_lists").select("version").eq("project_id", projectId).limit(1).maybeSingle(),
  ]);
  for (const r of [item, script, latest]) orThrow("load the ad", r.error);
  if (latest.data) return null;
  if (item.data!.purpose !== "spec_ad") throw new Error("this is not an approved spec ad");
  const [brand, brief] = await Promise.all([
    db.from("brands").select("id, name, source_kind, source_url").eq("id", item.data!.brand_id).single(),
    db.from("brand_briefs").select("body").eq("brand_id", item.data!.brand_id).eq("status", "approved").order("version", { ascending: false }).limit(1).maybeSingle(),
  ]);
  for (const r of [brand, brief]) orThrow("load what the ad is made of", r.error);
  const site = await siteFor(db, brand.data!, log);
  return {
    brandId: brand.data!.id,
    brandName: brand.data!.name,
    brief: brief.data ? BrandBriefSchema.parse(brief.data.body) : null,
    address: addressOf(site.startUrl),
    ...coverOf(item.data!, scriptToText(ScriptBodySchema.parse(script.data!.body))),
    signedIn: site.loginId !== null,
    site,
  };
}

/** When in a clip the designer looks: with something in it, and with the result there. */
const LOOKS = [0.45, 0.94];

/** Stills of the film, and the colours that are in it. */
async function pictureOf(db: Db, dir: string, scenes: readonly AdScene[]): ReturnType<SpecAdDeps["picture"]> {
  const filmed = await Promise.all(
    scenes.map(async ({ line, clip }) => {
      const { data, error } = await db.storage.from(SITE_CLIPS_BUCKET).download(clip.video_path);
      if (error || !data) throw new Error(`download a clip: ${error?.message ?? "empty"}`);
      const file = path.join(dir, `look-${clip.id}.mp4`);
      await fs.writeFile(file, new Uint8Array(await data.arrayBuffer()));
      return { line, clip, file };
    }),
  );
  const pictures = filmed.flatMap(({ line, clip, file }) =>
    LOOKS.map(async (part): Promise<ProductPicture> => {
      const at = Math.round(clip.seconds * part * 100) / 100;
      return { clip: clip.id, path: clip.video_path, width: clip.width, height: clip.height, at, shows: `${clip.description} (for: ${line})`, image: await stillOf(file, at) };
    }),
  );
  return { pictures: await Promise.all(pictures), colors: await lookOfClips(filmed.map(({ file, clip }) => ({ file, seconds: clip.seconds }))) };
}

function adDeps(db: Db, dir: string, log: Log): SpecAdDeps {
  let video: Loaded | null = null;
  return {
    ...footageDeps(db, dir, log, () => video!.site),
    load: async (projectId) => (video = await loadAd(db, projectId, log)),
    tools: AD_TOOLS,
    picture: (scenes) => pictureOf(db, dir, scenes),
    renderStills: (projectId, version) => supabasePlanStore(db).renderStills(projectId, version),
  };
}

const NO_FILM = "Your website could not be filmed, and a spec ad needs your real product on screen. Try again in a few minutes.";
const NOT_MADE = "Something went wrong on our side while this ad was designed. Press Try again to start it once more.";
const reasonFor = (e: unknown): string => (e instanceof FilmError ? e.message : e instanceof NoFilmError ? NO_FILM : NOT_MADE);

/** Plans an approved spec ad. When that fails, the founder reads why next to the video, and "Try again" starts it again. */
export async function makeSpecAd(db: Db, projectId: string, log: Log): Promise<Awaited<ReturnType<typeof runSpecAd>>> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "spec-ad-"));
  try {
    return await runSpecAd(projectId, adDeps(db, dir, log));
  } catch (e) {
    // The item moves in one step with its note: the pass that looks for failed projects would write a vaguer one.
    const { error } = await db.from("brand_items").update({ status: "failed", note: reasonFor(e) }).eq("project_id", projectId).eq("status", "approved");
    if (error) log("could not leave a note on the ad", { error: error.message });
    const { error: projectError } = await db.from("projects").update({ status: "failed" }).eq("id", projectId);
    if (projectError) log("could not mark the ad as failed", { error: projectError.message });
    throw e;
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
}
