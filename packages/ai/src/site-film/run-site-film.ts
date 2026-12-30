import type { FilmEvent, ShotList, SiteClip } from "@lore/shared";
import type { ModelClient } from "../clients/anthropic";
import { goodClips } from "./check-clips";
import { chooseScenes, type ChooseInput, type ChosenScene } from "./choose";
import { layFootage, lineWindows, type Piece } from "./lay";
import { safeScenes, type FilmScene, type SeenPage } from "./steps";

/** A video that may show the product: its script, its planned shots, and whose site it is. */
export type SiteFilmVideo = { brandId: string; brandName: string; lines: { line: string }[]; list: ShotList; signedIn: boolean };

/** One scene cut out of the film. */
export type CutClip = { scene: string; video: string; stills: readonly Uint8Array[]; width: number; height: number; seconds: number; events: FilmEvent[] };

export type NewClip = Pick<SiteClip, "description" | "page_path" | "signed_in" | "width" | "height" | "seconds" | "events"> & { brandId: string; projectId: string; video: string; poster: Uint8Array };

export interface SiteFilmDeps {
  /** Null when this video does not show the product, or was planned again meanwhile: then nothing is filmed. */
  load(projectId: string): Promise<SiteFilmVideo | null>;
  clips(brandId: string): Promise<SiteClip[]>;
  /** What is on the site. */
  look(): Promise<SeenPage[]>;
  /** Films the scenes in one go and cuts them apart. A scene that went wrong is left out. */
  film(scenes: FilmScene[]): Promise<CutClip[]>;
  save(clip: NewClip): Promise<SiteClip>;
  countUses(ids: string[]): Promise<void>;
  saveVersion(projectId: string, list: ShotList, note: string): Promise<number>;
  client?: ModelClient;
  log?(message: string, data?: Record<string, unknown>): void;
}

/** What finding film of the product needs, whatever the video does with it. */
export type FootageDeps = Pick<SiteFilmDeps, "clips" | "look" | "film" | "save" | "client" | "log">;

export type SiteFilmResult = { status: "not_needed" } | { status: "added"; version: number; shots: number; filmed: number; reused: number };

const why = (e: unknown) => (e instanceof Error ? e.message : String(e));
const sceneId = (i: number) => `scene_${i + 1}`;
const plural = (n: number, what: string) => `${n} ${what}${n === 1 ? "" : "s"}`;
const pathOf = (scene: ChosenScene, before: string): string => scene.actions.reduce((path, a) => (a.do === "open" ? a.path : path), before);

/** Films what no clip shows yet, throws away what came out badly, and keeps the rest for later videos too. */
async function filmMissing(video: Pick<SiteFilmVideo, "brandId" | "signedIn">, projectId: string, chosen: readonly ChosenScene[], deps: FootageDeps): Promise<Map<number, SiteClip>> {
  const missing = chosen.flatMap((scene, i) => (scene.clipId === null ? [{ scene, i }] : []));
  if (!missing.length) return new Map();
  const scenes = safeScenes(missing.map(({ scene, i }) => ({ id: sceneId(i), seconds: Math.min(30, scene.seconds), actions: scene.actions })));
  const cut = await deps.film(scenes);
  const good = await goodClips(cut.map((c) => ({ id: c.scene, shows: chosen[Number(c.scene.slice(6)) - 1]!.shows, stills: c.stills })), { client: deps.client, log: deps.log });

  const saved = new Map<number, SiteClip>();
  let path = "/";
  for (const { scene, i } of missing) {
    path = pathOf(scene, path);
    const clip = cut.find((c) => c.scene === sceneId(i));
    if (!clip || !good.has(clip.scene)) continue;
    const { video: file, stills, width, height, seconds, events } = clip;
    saved.set(i, await deps.save({ brandId: video.brandId, projectId, description: scene.shows, page_path: path, signed_in: video.signedIn, width, height, seconds, events, video: file, poster: stills[0]! }));
  }
  return saved;
}

export type Found = { scene: ChosenScene; clip: SiteClip; /** False for a clip an earlier video already had. */ fresh: boolean };

/**
 * Film of the product for the lines that talk about using it. Clips from earlier videos come first; only what they do
 * not show is filmed. Empty when no line needs the product, or when nothing that was filmed could be used and no scene
 * had a clip already.
 */
export async function findFootage(
  projectId: string,
  video: Pick<SiteFilmVideo, "brandId" | "brandName" | "lines" | "signedIn"> & Pick<ChooseInput, "windows" | "about">,
  deps: FootageDeps,
): Promise<{ wanted: number; found: Found[] }> {
  const clips = await deps.clips(video.brandId);
  const pages = await deps.look().catch((e: unknown) => {
    // Without a site there can still be clips to use.
    if (!clips.length) throw e;
    deps.log?.("could not look at the website, using earlier clips only", { error: why(e) });
    return [];
  });
  const chosen = await chooseScenes({ brandName: video.brandName, lines: video.lines, windows: video.windows, pages, clips, about: video.about }, { client: deps.client });
  const reused = chosen.some((s) => s.clipId !== null);
  const fresh = await filmMissing(video, projectId, chosen, deps).catch((e: unknown) => {
    if (!reused) throw e;
    deps.log?.("could not film the website, using earlier clips only", { error: why(e) });
    return new Map<number, SiteClip>();
  });
  const byId = new Map(clips.map((c) => [c.id, c]));
  const found = chosen.flatMap((scene, i): Found[] => {
    const clip = scene.clipId === null ? fresh.get(i) : byId.get(scene.clipId);
    return clip ? [{ scene, clip, fresh: scene.clipId === null }] : [];
  });
  return { wanted: chosen.length, found };
}

/** "2 new clips and 1 clip from earlier videos", for the note next to a version. */
export function clipsUsed(found: readonly Found[]): { ids: string[]; filmed: number; reused: number; said: string } {
  const ids = [...new Set(found.map((f) => f.clip.id))];
  const filmed = new Set(found.filter((f) => f.fresh).map((f) => f.clip.id)).size;
  const reused = ids.length - filmed;
  const said = [filmed ? plural(filmed, "new clip") : "", reused ? `${plural(reused, "clip")} from earlier videos` : ""].filter(Boolean).join(" and ");
  return { ids, filmed, reused, said };
}

/**
 * Puts the client's real website into a planned video, where the script talks about using the product. The animated
 * video is already saved, so whoever calls this can go on without the footage when it throws.
 */
export async function addSiteFootage(projectId: string, deps: SiteFilmDeps): Promise<SiteFilmResult> {
  const video = await deps.load(projectId);
  if (!video) return { status: "not_needed" };
  const windows = lineWindows(video.list, video.lines);
  if (!windows) throw new Error("the words in the voice do not match the approved script");

  const { wanted, found } = await findFootage(projectId, { ...video, windows }, deps);
  if (!wanted) return { status: "not_needed" };
  const { list, shots, laid } = layFootage(video.list, windows, found.map(({ scene, clip }): Piece => ({ first: scene.first, last: scene.last, clip })));
  if (!shots) throw new Error("nothing that was filmed could be used");

  const onScreen = new Set(laid.map((p) => p.clip.id));
  const { ids, filmed, reused, said } = clipsUsed(found.filter((f) => onScreen.has(f.clip.id)));
  const version = await deps.saveVersion(projectId, list, `The website is shown in ${plural(shots, "shot")}: ${said}.`);
  await deps.countUses(ids);
  return { status: "added", version, shots, filmed, reused };
}
