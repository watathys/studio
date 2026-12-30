// Each style's planner without its drawing code: what the hit map (review clicks, stills with --boxes) needs to know
// where things were. Free of React and WebGL, so the Next.js server can load it.
import type { ShotList } from "@lore/shared";
import type { Planner } from "./hitmap";
import { buildFlatPlan, flatScenePlan, type FlatStyle } from "./flat/plan";
import { buildPlan as buildLanternPlan, scenePlanOf } from "./lantern-pro/plan";
import { STYLE as PAPER_CUTOUT } from "./cutout/style";
import { STYLE as EXISTENTIAL } from "./existential/style";
import { STYLE as FOLK_ART } from "./folk-art/style";
import { STYLE as IMPASTO } from "./impasto/style";
import { STYLE as LIGHT_PAINTING } from "./light-painting/style";
import { STYLE as MID_CENTURY } from "./midcentury/style";
import { STYLE as RETRO_ANIME } from "./anime/style";
import { buildPaperPlan, paperScenePlan } from "./paper/plan";
import { PEOPLE as PAPER_PEOPLE } from "./paper/style";
import { STYLE as RUBBER_HOSE } from "./rubberhose/style";
import { specAdScenePlan } from "./spec-ad/plan";
import { STYLE as STICK_FIGURE } from "./stick/style";
import { STYLE as WATERCOLOR } from "./watercolor/style";
import { STYLE as WOODBLOCK } from "./woodblock/style";
import { buildPlan as buildStyleShortPlan, viewAt } from "./style-short/plan";
import type { ScenePlan } from "./types";

const NoScene = (() => null) as unknown as ScenePlan["Scene"];

const flat = (style: FlatStyle): Planner => ({ slug: style.slug, plan: (list, hook) => flatScenePlan(buildFlatPlan(style, list, hook)) });

const PLANNERS: Record<string, Planner> = {
  "lantern-pro": { slug: "lantern-pro", plan: (list, hook) => scenePlanOf(buildLanternPlan(list, hook), NoScene) },
  "style-short": {
    slug: "style-short",
    plan: (list, hook) => {
      const plan = buildStyleShortPlan(list, hook);
      return { fps: plan.fps, totalFrames: plan.totalFrames, viewAt: (f) => viewAt(plan, f), Scene: NoScene };
    },
  },
  "mid-century": flat(MID_CENTURY),
  impasto: flat(IMPASTO),
  existential: flat(EXISTENTIAL),
  "rubber-hose": flat(RUBBER_HOSE),
  "stick-figure": flat(STICK_FIGURE),
  "paper-pop-up": { slug: "paper-pop-up", plan: (list, hook) => paperScenePlan(buildPaperPlan(PAPER_PEOPLE, list, hook), NoScene) },
  watercolor: flat(WATERCOLOR),
  "retro-anime": flat(RETRO_ANIME),
  woodblock: flat(WOODBLOCK),
  "folk-art": flat(FOLK_ART),
  "light-painting": flat(LIGHT_PAINTING),
  "paper-cutout": flat(PAPER_CUTOUT),
  "spec-ad": { slug: "spec-ad", plan: (list, hook) => specAdScenePlan(list, hook, NoScene) },
};

/** The planner of the style a list was planned in. */
export function plannerFor(list: Pick<ShotList, "style">): Planner {
  // lists planned before styles were recorded were all Lantern Pro (styles.ts DEFAULT_STYLE)
  const slug = list.style ?? "lantern-pro";
  const p = PLANNERS[slug];
  if (!p) throw new Error(`No planner for the style "${slug}". Known: ${Object.keys(PLANNERS).join(", ")}.`);
  return p;
}
