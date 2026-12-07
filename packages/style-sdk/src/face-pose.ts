// Numbers to draw the default faces and poses with, so a character component is a handful of shapes and not a
// table of 30 cases. Unknown ids fall back to neutral / rest: a style with its own faces draws them itself.
import { useCurrentFrame } from "remotion";

export interface FaceParams {
  /** Eyebrow tilt in degrees; positive raises the outer ends (looks happy), negative lowers them (angry). */
  brow: number;
  /** Extra eyebrow lift, -1..1 (negative = lowered, positive = raised). */
  browLift: number;
  /** 0 = eyes closed, 1 = normal, 1.4 = wide. */
  eyeOpen: number;
  /** Pupil size, 0.4..1. */
  pupil: number;
  /** -1 = deep frown, 0 = flat, 1 = big smile. */
  mouthCurve: number;
  /** 0 = closed, 1 = wide open. */
  mouthOpen: number;
  /** -1..1: smile pulled up on the right (positive) or the left (negative). */
  smirk: number;
  /** 0..1 cheek colour. */
  blush: number;
}

const F = (o: Partial<FaceParams>): FaceParams => ({ brow: 0, browLift: 0, eyeOpen: 1, pupil: 0.8, mouthCurve: 0.1, mouthOpen: 0, smirk: 0, blush: 0, ...o });

export const FACE_PARAMS: Record<string, FaceParams> = {
  neutral: F({}),
  deadpan: F({ eyeOpen: 0.55, mouthCurve: 0 }),
  smug: F({ browLift: 0.3, eyeOpen: 0.8, mouthCurve: 0.5, smirk: 0.9 }),
  happy: F({ brow: 6, mouthCurve: 0.7, blush: 0.5 }),
  joy: F({ brow: 10, eyeOpen: 0.15, mouthCurve: 1, mouthOpen: 0.6, blush: 0.6 }),
  excited: F({ brow: 8, browLift: 0.6, eyeOpen: 1.3, mouthCurve: 0.8, mouthOpen: 0.5 }),
  worried: F({ brow: 14, browLift: 0.2, mouthCurve: -0.5 }),
  sheepish: F({ eyeOpen: 0.8, mouthCurve: 0.4, smirk: -0.6, blush: 0.9 }),
  sad: F({ brow: 16, eyeOpen: 0.7, mouthCurve: -0.9 }),
  angry: F({ brow: -16, browLift: -0.4, eyeOpen: 0.75, mouthCurve: -0.7 }),
  surprised: F({ browLift: 0.9, eyeOpen: 1.4, pupil: 0.55, mouthCurve: 0, mouthOpen: 0.4 }),
  shocked: F({ browLift: 1, eyeOpen: 1.5, pupil: 0.4, mouthCurve: 0, mouthOpen: 0.9 }),
  skeptical: F({ browLift: 0.4, brow: -6, eyeOpen: 0.8, mouthCurve: -0.1 }),
  thinking: F({ browLift: 0.5, eyeOpen: 0.9, mouthCurve: -0.1, smirk: 0.3 }),
  sly: F({ eyeOpen: 0.6, mouthCurve: 0.6, smirk: 0.8, brow: -4 }),
  proud: F({ browLift: 0.2, mouthCurve: 0.6, blush: 0.3 }),
  amused: F({ eyeOpen: 0.7, mouthCurve: 0.7, smirk: 0.4 }),
  laugh: F({ brow: 8, eyeOpen: 0.1, mouthCurve: 1, mouthOpen: 1, blush: 0.7 }),
};

export const faceParams = (id: string): FaceParams => FACE_PARAMS[id] ?? FACE_PARAMS.neutral!;

export interface PoseParams {
  /** Shoulder angle of each arm in degrees from hanging straight down; positive swings out and up (away from the body). */
  left: { angle: number; bend: number };
  right: { angle: number; bend: number };
  /** Lean of the body in degrees (positive = to the right of the screen). */
  lean: number;
  /** 0..1 how high the shoulders sit. */
  shoulders: number;
}

const A = (angle: number, bend = 0) => ({ angle, bend });
const P = (left: PoseParams["left"], right: PoseParams["right"], lean = 0, shoulders = 0): PoseParams => ({ left, right, lean, shoulders });

export const POSE_PARAMS: Record<string, PoseParams> = {
  rest: P(A(8), A(8)),
  open: P(A(8), A(55, 20)),
  point: P(A(8), A(85, 0), 2),
  raise: P(A(8), A(150, 25)),
  shrug: P(A(35, 50), A(35, 50), 0, 1),
  chin: P(A(8), A(25, 125)),
  chest: P(A(8), A(18, 115)),
  hips: P(A(40, 80), A(40, 80)),
  wave: P(A(8), A(135, 55)),
  present: P(A(8), A(65, 35)),
  fists: P(A(22, 95), A(22, 95)),
  cross: P(A(18, 120), A(18, 120)),
};

export const poseParams = (id: string): PoseParams => POSE_PARAMS[id] ?? POSE_PARAMS.rest!;

/** A slow breathing offset for idle characters: they never freeze. `phase` varies it between characters. */
export function useBreath(phase = 0, fps = 30): { dy: number; sway: number; blink: number } {
  const frame = useCurrentFrame();
  const t = frame / fps;
  const blinkAt = (t + phase * 1.7) % 4.2;
  return {
    dy: Math.sin(t * 2.1 + phase) * 4,
    sway: Math.sin(t * 1.3 + phase * 2) * 1.2,
    // Eyes close for a tenth of a second every ~4 s.
    blink: blinkAt < 0.12 ? 0 : 1,
  };
}
