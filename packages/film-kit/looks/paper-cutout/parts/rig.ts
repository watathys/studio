// The shared pose and face ids as a flat puppet acts them: where each elbow and hand goes, and what the eyes,
// brows and mouth do. Units: feet at (0, 0), a person is 560 tall, y points down; hand x points OUT from the body on
// the arm's own side. Pure data.
import type { Pt } from "./geom";

/** the hips, over the feet at (0, 0) */
export const HIP_Y = -292;
/** One drawing of a body. Feet at (0, 0), 560 tall; x points the way they face. */
export interface Gesture {
  main: ArmPose; off: ArmPose; lift: number;
  /** the upper body's bend from the hips, radians, forwards positive */
  lean: number;
  /** how far the hips drop, with the knees bending */
  crouch: number;
  head: { a: number; dx: number; dy: number };
  /** the near and far foot, from where they stand; y negative = lifted */
  feet: readonly [Pt, Pt];
  face: FaceSpec;
  blink: boolean;
}

export type HandKind = "open" | "point" | "fist" | "flat" | "relaxed";
export interface ArmPose { /** the elbow, from the shoulder */ el: Pt; hand: Pt; kind: HandKind; /** drawn over the body */ over: boolean }
export interface BodyPose { main: ArmPose; off: ArmPose; /** shoulders lifted by this much */ lift: number }

// Elbows are placed by hand, not solved: a forearm that comes towards us is simply drawn shorter, as an animator would.
const arm = (el: Pt, hand: Pt, kind: HandKind, over = true): ArmPose => ({ el, hand, kind, over });
export const REST = arm([16, 98], [72, -184], "relaxed", false);
const pose = (main: ArmPose, off: ArmPose = REST, lift = 0): BodyPose => ({ main, off, lift });

const REST_POSE = pose(REST);
const SHRUG = arm([46, 86], [168, -350], "open");
const HIP = arm([74, 62], [56, -268], "fist");
const FIST = arm([42, 92], [52, -356], "fist");
const POSES: Readonly<Record<string, BodyPose>> = {
  rest: REST_POSE,
  open: pose(arm([46, 88], [172, -326], "open")),
  point: pose(arm([96, -2], [238, -410], "point")),
  raise: pose(arm([66, -70], [126, -556], "open"), REST, 4),
  shrug: pose(SHRUG, SHRUG, 14),
  chin: pose(arm([40, 94], [22, -410], "fist"), arm([28, 92], [2, -298], "relaxed")),
  chest: pose(arm([38, 90], [6, -340], "flat")),
  hips: pose(HIP, HIP),
  wave: pose(arm([90, -14], [152, -512], "open")),
  present: pose(arm([44, 86], [166, -348], "flat")),
  fists: pose(FIST, FIST, 6),
  cross: pose(arm([26, 88], [-40, -318], "flat"), arm([26, 84], [-34, -340], "fist")),
};
const HOLD = arm([34, 92], [94, -346], "fist");
const CAN_HOLD = new Set(["open", "raise", "chin", "wave", "present", "point"]);

/** The pose for an id; somebody holding a thing holds it up where it can be seen. */
export function poseOf(id: string, holds: boolean): BodyPose {
  const p = POSES[id] ?? REST_POSE;
  if (!holds) return p;
  if (!CAN_HOLD.has(id)) return { ...p, main: HOLD, off: id === "cross" ? REST : p.off };
  return { ...p, main: { ...p.main, kind: "fist" } };
}

export type Eyes = "dot" | "wide" | "pin" | "half" | "arc" | "squint";
export type Mouth = "smile" | "grin" | "flat" | "frown" | "small_o" | "big_o" | "smirk" | "purse";
export interface FaceSpec { eyes: Eyes; /** brow lift of the left and right brow, and how far their inner ends drop */ brow: readonly [number, number]; tilt: number; mouth: Mouth; blush?: boolean; look?: Pt }

const face = (eyes: Eyes, brow: readonly [number, number], tilt: number, mouth: Mouth, o: Pick<FaceSpec, "blush" | "look"> = {}): FaceSpec => ({ eyes, brow, tilt, mouth, ...o });
const NEUTRAL = face("dot", [0, 0], 0, "flat");
const FACES: Readonly<Record<string, FaceSpec>> = {
  neutral: NEUTRAL,
  deadpan: face("half", [-3, -3], 0, "flat"),
  smug: face("half", [-2, 7], 0, "smirk"),
  happy: face("dot", [3, 3], 0, "smile", { blush: true }),
  joy: face("arc", [6, 6], 0, "grin", { blush: true }),
  excited: face("wide", [9, 9], 0, "grin"),
  worried: face("dot", [4, 4], -5, "frown"),
  sheepish: face("dot", [4, 1], -3, "smirk", { blush: true, look: [0, 3] }),
  sad: face("half", [2, 2], -6, "frown"),
  angry: face("half", [-4, -4], 6, "frown"),
  surprised: face("wide", [11, 11], 0, "small_o"),
  shocked: face("pin", [14, 14], -2, "big_o"),
  skeptical: face("half", [10, -4], 2, "flat"),
  thinking: face("dot", [8, 0], 0, "purse", { look: [4, -4] }),
  sly: face("squint", [-3, 4], 4, "smirk"),
  proud: face("arc", [4, 4], 0, "smile"),
  amused: face("squint", [1, 7], 0, "smile"),
  laugh: face("arc", [8, 8], 0, "big_o", { blush: true }),
};
export const faceOf = (id: string): FaceSpec => FACES[id] ?? NEUTRAL;
