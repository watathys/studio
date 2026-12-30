// The shot planner: ShotList from an approved script, voice timings and a style pack (Claude Opus),
// with a self-review loop over rendered stills. See src/planner/.
export { harvest, planShotList, MAX_ROUNDS } from "./src/planner/plan-shot-list";
export { assembleShotList, captionsOf, DEFAULT_MUSIC } from "./src/planner/assemble";
export { fitShots, partEnd } from "./src/planner/normalize";
export { applyShotPatch, PatchOpSchema, type PatchOp } from "./src/planner/patch";
export { applyCritique, critiqueRound, CritiqueSchema, pickReferenceFrames, type Critique } from "./src/planner/critique";
export { designWorld, DRAWING_RULES, type WorldDesign } from "./src/planner/design-world";
export { castVideo, type Casting, type DrawingLibrary } from "./src/planner/cast-world";
export { buildAndCheck } from "./src/planner/check";
export { PLANNER_RULES } from "./src/planner/rules";
export { catalogText, planPrompt, timingText } from "./src/planner/prompt";
export { runPlanJob, type PlanStore, type PlanJobOutcome } from "./src/planner/run-plan-job";
export type {
  ImageInput,
  PlanOptions,
  PlanProject,
  PlanResult,
  PlanVersion,
  StillSheet,
  TimedWord,
} from "./src/planner/types";
