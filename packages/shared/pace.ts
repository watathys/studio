// How fast a video tells its story. The pace belongs to the TOPIC: a video about sleep is calm in every style, a launch is
// lively. The planner, the editing rules, the sound and the renderers all read it from here. A video without a pace of
// its own (made before topics had one) has its style's.
import { z } from "zod";

export const PaceSchema = z.enum(["calm", "steady", "lively"]);
/** calm = peaceful and slow. steady = clear and easy to follow, no tricks. lively = quick, loud and playful. */
export type Pace = z.infer<typeof PaceSchema>;

type Framing = "wide" | "medium" | "close" | "insert";

export interface PaceRules {
  /** average body shot, seconds: what the planner aims for, and what the check allows */
  aim: readonly [number, number];
  avg: readonly [number, number];
  /** shots in a hook, fewest and most */
  hookShots: readonly [number, number];
  /** how much has to be in the picture, by framing: people, a crowd (2), props and held things. Inserts are exempt. */
  minDensity: Readonly<Record<Framing, number>>;
  /** sound effects at most, in the body and in each hook */
  maxSfx: { readonly body: number; readonly hook: number };
}

export const PACE_RULES: Readonly<Record<Pace, PaceRules>> = {
  lively: { aim: [1.2, 1.6], avg: [1.1, 1.8], hookShots: [3, 4], minDensity: { wide: 3, medium: 3, close: 2, insert: 0 }, maxSfx: { body: 16, hook: 5 } },
  steady: { aim: [1.6, 2.2], avg: [1.4, 2.6], hookShots: [2, 4], minDensity: { wide: 2, medium: 1, close: 1, insert: 0 }, maxSfx: { body: 10, hook: 3 } },
  calm: { aim: [2.2, 3], avg: [1.9, 3.4], hookShots: [2, 3], minDensity: { wide: 1, medium: 1, close: 1, insert: 0 }, maxSfx: { body: 6, hook: 1 } },
};

/** The peaceful styles. Every other style is lively, until a topic says otherwise. */
export const CALM_STYLES: readonly string[] = ["existential", "rubber-hose", "watercolor", "paper-pop-up", "light-painting", "paper-cutout", "paper-diorama"];

/** A style's own pace. */
export const paceOf = (style: string | undefined): Pace => (style && CALM_STYLES.includes(style) ? "calm" : "lively");
/** A topic's pace in a style. A peaceful style is never rushed: a lively topic makes it steady. */
export const paceFor = (style: string | undefined, topic: Pace | undefined): Pace => (!topic ? paceOf(style) : topic === "lively" && paceOf(style) === "calm" ? "steady" : topic);
/** The pace of a planned video. */
export const paceOfList = (list: { style?: string | undefined; pace?: Pace | undefined }): Pace => paceFor(list.style, list.pace);
/** The middle of what the planner aims for, seconds per shot. */
export const aimSeconds = (pace: Pace): number => (PACE_RULES[pace].aim[0] + PACE_RULES[pace].aim[1]) / 2;
