// How fast a style tells its story. Some brands want a quick, loud short, others a peaceful one: the pace belongs to the
// style, and the planner, the editing rules and the renderer all read it from here.
export type Pace = "lively" | "calm";

export interface PaceRules {
  /** average body shot, seconds: what the planner aims for, and what the check allows */
  aim: readonly [number, number];
  avg: readonly [number, number];
  /** shots in a hook, fewest and most */
  hookShots: readonly [number, number];
}

export const PACE_RULES: Readonly<Record<Pace, PaceRules>> = {
  lively: { aim: [1.2, 1.6], avg: [1.1, 1.8], hookShots: [3, 4] },
  calm: { aim: [2.2, 3], avg: [1.9, 3.4], hookShots: [2, 3] },
};

/** The peaceful styles. Every other style is lively. */
export const CALM_STYLES: readonly string[] = ["rubber-hose", "watercolor", "paper-pop-up"];

export const paceOf = (style: string | undefined): Pace => (style && CALM_STYLES.includes(style) ? "calm" : "lively");
/** The middle of what the planner aims for, seconds per shot. */
export const aimSeconds = (pace: Pace): number => (PACE_RULES[pace].aim[0] + PACE_RULES[pace].aim[1]) / 2;
