import { hookLettersOf, hookPart, type Part } from "../schemas/shotlist/parts";
import { aimSeconds, PACE_RULES, paceOfList } from "../pace";
import type { ShotList } from "../schemas/shotlist/shotlist";
import { EPS, fmt } from "./helpers";
import type { PartShots, ShotListError } from "./types";

export const BODY_MIN_SHOT_S = 0.5;
/** A hook stays in one world. How many cuts it has, and the pace of the body, depend on the pace: see pace.ts. */
export const HOOK_MAX_SETS = 2;
/** A cut lands 0-3 frames before the word it belongs to (reactions land on their word). */
export const CUT_LEAD_FRAMES = 3;
/** The body picture may not run past the voice by more than this. */
export const BODY_MAX_OVERRUN_S = 1.5;

const wordsOf = (list: ShotList, part: Part) =>
  list.captions.filter((c) => (c.part ?? "body") === part).sort((a, b) => a.s - b.s);

export function checkPacing(list: ShotList, parts: PartShots): ShotListError[] {
  const errors: ShotListError[] = [];
  const pace = paceOfList(list);
  const { aim: aimed, avg: allowed, hookShots } = PACE_RULES[pace];

  // Body pace.
  const body = parts.get("body") ?? [];
  if (body.length > 0) {
    const length = Math.max(...body.map((s) => s.end));
    const avg = length / body.length;
    if (avg < allowed[0] - EPS || avg > allowed[1] + EPS) {
      const aim = Math.max(1, Math.round(length / aimSeconds(pace)));
      errors.push({
        rule: "body-pace",
        shots: [],
        message: `The body averages ${avg.toFixed(2)} s per shot (${body.length} shots in ${fmt(length)}); aim for ${aimed[0]}-${aimed[1]} s, so about ${aim} shots.`,
      });
    }
    for (const s of body) {
      if (s.end - s.start < BODY_MIN_SHOT_S - EPS) {
        errors.push({
          rule: "body-shot-too-short",
          shots: [s.id],
          message: `Shot ${s.id} (body) is only ${fmt(s.end - s.start)} long; body shots hold at least ${BODY_MIN_SHOT_S} s. Merge it into a neighbour.`,
        });
      }
    }
  }

  // Hooks: a few cuts in one world.
  for (const letter of hookLettersOf(list)) {
    const part = hookPart(letter);
    const shots = parts.get(part);
    if (!shots) continue; // the missing hook is reported by the hook-length rule
    if (shots.length < hookShots[0] || shots.length > hookShots[1]) {
      errors.push({
        rule: "hook-shot-count",
        shots: shots.map((s) => s.id),
        message: `${part} has ${shots.length} shots; a hook is ${hookShots[0]}-${hookShots[1]} ${pace === "lively" ? "quick cuts" : "unhurried shots"}.`,
      });
    }
    const sets = [...new Set(shots.map((s) => s.set))];
    if (sets.length > HOOK_MAX_SETS) {
      errors.push({
        rule: "hook-one-world",
        shots: shots.map((s) => s.id),
        message: `${part} uses ${sets.length} sets (${sets.map((s) => `"${s}"`).join(", ")}); a hook stays in one world, at most ${HOOK_MAX_SETS} sets.`,
      });
    }
  }

  // Cuts land 0-3 frames before a word. Parts without captions cannot be checked.
  for (const [part, shots] of parts) {
    const words = wordsOf(list, part);
    if (words.length === 0) continue;
    const lead = CUT_LEAD_FRAMES / list.fps;
    for (const shot of shots.slice(1)) {
      const onWord = words.some((w) => w.s - shot.start >= -EPS && w.s - shot.start <= lead + EPS);
      if (onWord) continue;
      const nearest = words.reduce((a, b) => (Math.abs(b.s - shot.start) < Math.abs(a.s - shot.start) ? b : a));
      errors.push({
        rule: "cut-on-word",
        shots: [shot.id],
        message: `Shot ${shot.id} (${part}) starts at ${fmt(shot.start)}, not on a word. Cuts land 0-${CUT_LEAD_FRAMES} frames before a word starts: the nearest word "${nearest.w}" starts at ${fmt(nearest.s)}, so start the shot between ${fmt(Math.max(0, nearest.s - lead))} and ${fmt(nearest.s)}.`,
      });
    }
  }

  // The body picture covers the voice, and does not trail on long after it.
  const bodyWords = wordsOf(list, "body");
  if (body.length > 0 && bodyWords.length > 0) {
    const end = Math.max(...body.map((s) => s.end));
    const voiceEnd = Math.max(...bodyWords.map((w) => w.e));
    if (end < voiceEnd - EPS) {
      errors.push({
        rule: "body-coverage",
        shots: [body[body.length - 1]!.id],
        message: `The body shots end at ${fmt(end)} but the voice runs to ${fmt(voiceEnd)}. The last shot must reach the end of the voice.`,
      });
    } else if (end > voiceEnd + BODY_MAX_OVERRUN_S + EPS) {
      errors.push({
        rule: "body-coverage",
        shots: [body[body.length - 1]!.id],
        message: `The body shots run to ${fmt(end)}, ${fmt(end - voiceEnd)} after the voice ends (${fmt(voiceEnd)}). End within ${BODY_MAX_OVERRUN_S} s of it.`,
      });
    }
  }

  return errors;
}
