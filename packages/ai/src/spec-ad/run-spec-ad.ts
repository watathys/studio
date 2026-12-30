import type { BrandBrief, ShotList, SiteClip } from "@lore/shared";
import type { StillSheet } from "../planner/types";
import { clipsUsed, findFootage, type FootageDeps } from "../site-film/run-site-film";
import { designAd, type AdScript, type DesignInput } from "./design-ad";
import type { ProductPicture } from "./design-schema";
import type { AdEditTools } from "./edit-ad";
import { repairAd, reviewAd } from "./review-ad";

/** What the client approved: what the ad should cover. `plan` has the features in it, unless the client wrote another angle. */
export type SpecAdVideo = { brandId: string; brandName: string; brief: BrandBrief | null; address: string; angle: string; plan: string | null; signedIn: boolean };
/** Film of the product for one part of what the ad covers. */
export type AdScene = { line: string; clip: SiteClip };

/** One clip can be there for several parts. The designer sees it once. */
const eachClipOnce = (scenes: readonly AdScene[]): AdScene[] =>
  [...new Set(scenes.map((s) => s.clip.id))].map((id) => {
    const same = scenes.filter((s) => s.clip.id === id);
    return { clip: same[0]!.clip, line: same.map((s) => s.line).join(" ") };
  });

export interface SpecAdDeps extends FootageDeps {
  tools: AdEditTools;
  /** Null when this ad was already planned, so a second start does nothing. */
  load(projectId: string): Promise<SpecAdVideo | null>;
  /** Stills of the film for the designer to look at, and the colours in it. */
  picture(scenes: readonly AdScene[]): Promise<{ pictures: ProductPicture[]; colors: DesignInput["colors"] }>;
  countUses(ids: string[]): Promise<void>;
  saveVersion(projectId: string, list: ShotList, note: string): Promise<number>;
  /** One still of every moment. Null when nobody could draw them: the ad is then made as it was designed. */
  renderStills(projectId: string, version: number): Promise<StillSheet[] | null>;
}

const FILM_S = 6;

const ABOUT = `This video is a spec ad: no narrator, hardly any words, and the product redrawn as clean shapes. The script above is not a script but what the ad should cover, one step per line. The film is not shown as it is: a designer looks at it to draw the product, and may cut a piece out of it. That changes what is above:
- The designer cannot do without it. Give every line that names something you do in the product, or get from it, a scene of its own. Two to four scenes.
- For the last line, open the home page and stay at the top, where the logo is.
- A scene covers exactly one line.
- Show the thing itself being used: something being typed, a button being pressed, the result appearing. Not a landing page that only talks about it, unless there is nothing else.`;

const MOST_PARTS = 7;
const HOME = "The home page, with the logo of the company.";
/** What has to be on film: each step of the plan, and the logo. */
export const partsOf = ({ angle, plan }: Pick<SpecAdVideo, "angle" | "plan">): string[] =>
  [...(plan ?? angle).split(/(?<=[.!?])\s+|\n+/).map((p) => p.trim()).filter(Boolean).slice(0, MOST_PARTS), HOME];

/** The designer sees the drawn ad and repairs it. The version before that is saved, so the ad survives when this fails. */
async function review(projectId: string, version: number, list: ShotList, script: AdScript, pictures: readonly ProductPicture[], deps: SpecAdDeps): Promise<number> {
  try {
    const sheets = await deps.renderStills(projectId, version);
    if (!sheets?.length) {
      deps.log?.("nobody could draw stills, so the ad was not looked at");
      return version;
    }
    const better = await reviewAd(list, script, sheets, pictures, deps.tools, deps);
    return better ? await deps.saveVersion(projectId, better.list, better.says.slice(0, 1000)) : version;
  } catch (e) {
    deps.log?.("the ad could not be looked at, it stays as it was designed", { error: e instanceof Error ? e.message : String(e) });
    return version;
  }
}

/**
 * Turns an approved spec ad into a shot list: finds or films the product, has an ad designed around it for this one
 * company, and lets the designer look at the result. An ad has to look like the real product, so this throws when there
 * is no film of it at all.
 */
export async function runSpecAd(projectId: string, deps: SpecAdDeps): Promise<{ status: "done"; version: number; scenes: number } | { status: "already_made" }> {
  const video = await deps.load(projectId);
  if (!video) return { status: "already_made" };
  const parts = partsOf(video);
  const lines = parts.map((line) => ({ line }));
  const windows = lines.map((_, i) => ({ start: i * FILM_S, end: (i + 1) * FILM_S }));
  const { found } = await findFootage(projectId, { ...video, lines, windows, about: ABOUT }, deps);
  // The last line's film is there for the logo, not for the product.
  if (!found.some(({ scene }) => scene.first < lines.length - 1)) throw new NoFilmError("no film of the product could be used");

  const seen = await deps.picture(eachClipOnce(found.map(({ scene, clip }) => ({ line: parts[scene.first]!, clip }))));
  const script: AdScript = { address: video.address, theme: seen.colors.theme };
  const design = await designAd({ ...video, ...script, ...seen }, deps.tools, deps);
  const list = await repairAd(deps.tools.build(design), script, deps.tools, deps);

  const { ids, said } = clipsUsed(found);
  const first = await deps.saveVersion(projectId, list, `A spec ad drawn from ${said}.`);
  await deps.countUses(ids);
  return { status: "done", version: await review(projectId, first, list, script, seen.pictures, deps), scenes: found.length };
}

/** There is nothing to draw the product from. */
export class NoFilmError extends Error {}
