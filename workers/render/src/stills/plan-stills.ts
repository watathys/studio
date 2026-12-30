import { hookLettersOf, hookPart, type HookLetter, type Part, type ShotList, type StillsManifest } from "@lore/shared";
import { buildTimeline, picturesPerFrame } from "@lore/renderer/timeline";
import { SHEET_COLUMNS, SHEET_PER_PAGE } from "./constants";

export type StillTarget = {
  shotId: string;
  part: Part;
  /** The hook variant to render this shot in. Body shots use the first hook. */
  hook: HookLetter;
  /** Frame of that variant's video: the middle of the shot. */
  frame: number;
};

/** One still per shot of the ShotList: the hooks in order, then the body (rendered once, in hook A's variant). */
export function stillTargets(list: ShotList): StillTarget[] {
  const targets: StillTarget[] = [];
  for (const hook of hookLettersOf(list)) {
    const hookShots = buildTimeline(list, hook).shots.filter((p) => p.shot.part === hookPart(hook));
    for (const p of hookShots) targets.push({ shotId: p.shot.id, part: p.shot.part, hook, frame: frameOf(list, p.a, p.b) });
  }
  for (const p of buildTimeline(list, "A").shots.filter((p) => p.shot.part === "body")) {
    targets.push({ shotId: p.shot.id, part: "body", hook: "A", frame: frameOf(list, p.a, p.b) });
  }
  return targets;
}

/** The middle frame, never the last one (a shot's last frame belongs to the cut). In a spec ad things are still on their way there. */
const frameOf = (list: ShotList, a: number, b: number) => Math.min(b - 1, Math.floor(a + (b - a) * (list.ad ? 0.72 : 0.5))) * picturesPerFrame(list);

/** Splits targets over contact sheets of 15 (5 x 3), in order. */
export function planSheets(targets: StillTarget[], perPage = SHEET_PER_PAGE, columns = SHEET_COLUMNS): StillsManifest["pages"] {
  const pages: StillsManifest["pages"] = [];
  for (let i = 0; i < targets.length; i += perPage) {
    pages.push({
      file: `sheet-${pages.length + 1}.jpg`,
      columns,
      tiles: targets.slice(i, i + perPage).map((t) => ({ shot_id: t.shotId, part: t.part, frame: t.frame })),
    });
  }
  return pages;
}
