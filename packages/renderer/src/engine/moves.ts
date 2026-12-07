// Ported from the Lantern Pro engine: templates/lantern-pro/getup-kit/src/moves.ts
// (c) Thys; engine lineage MIT, see packages/renderer/LICENSE and THIRD_PARTY_NOTICES.md. Do not import from the reference folder at runtime.
// "lantern" camera grammar (lookdev 2026-11), measured on the storybook reference (per-shot image flow at 30 fps):
//   * every shot carries ONE named, clearly visible move: push-ins 5-20 %/s image scale, pull-out reveals -7..-9 %/s,
//     cranes / tilts 15-25 % of the frame width per second, lateral tracks 5-10 %W/s, orbits around a subject;
//   * place changes are WHIP PANS (peaks 100-160 %W/s for ~6 frames each side, heavy directional blur) or a fly-through,
//     never a plain cut (the reference has ~1 hard cut per minute);
//   * scale contrast: macro inserts (lens < 1 m from a prop, shallow DOF) next to aerial / crowd wides;
//   * moves never fully stop inside a shot (a residual 25 % linear drift keeps the frame alive).
// Framing is described as a Frame (target point, distance, height above target, yaw around it, fov); a move is a pair of
// frames interpolated over the shot with an ease. cam() turns a frame into {pos, look, fov, roll} for camAt().
import { Effect, BlendFunction, EffectAttribute } from "postprocessing";
import { Uniform, Vector2 } from "three";

export type V3 = [number, number, number];
export type Cam = { pos: V3; look: V3; fov: number; roll: number };
export type Frame = { target: V3; dist: number; height: number; yaw: number; fov: number; roll?: number; lookLift?: number };
export type Move = { a: Frame; b: Frame; ease?: (u: number) => number };

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** smootherstep blended with linear so the camera never parks (residual drift) */
export const glide = (u: number, keep = 0.25) => { const x = clamp01(u); return (1 - keep) * x * x * x * (x * (6 * x - 15) + 10) + keep * x; };
export const easeOutK = (u: number) => 1 - (1 - clamp01(u)) ** 3;

export const cam = (F: Frame): Cam => {
  const y = (F.yaw * Math.PI) / 180;
  return { pos: [F.target[0] + Math.sin(y) * F.dist, F.target[1] + F.height, F.target[2] + Math.cos(y) * F.dist], look: [F.target[0], F.target[1] + (F.lookLift ?? 0), F.target[2]], fov: F.fov, roll: ((F.roll ?? 0) * Math.PI) / 180 };
};
const mixF = (A: Frame, B: Frame, t: number): Frame => ({
  target: [lerp(A.target[0], B.target[0], t), lerp(A.target[1], B.target[1], t), lerp(A.target[2], B.target[2], t)],
  dist: lerp(A.dist, B.dist, t), height: lerp(A.height, B.height, t), yaw: lerp(A.yaw, B.yaw, t), fov: lerp(A.fov, B.fov, t),
  roll: lerp(A.roll ?? 0, B.roll ?? 0, t), lookLift: lerp(A.lookLift ?? 0, B.lookLift ?? 0, t),
});
/** the camera of a move at shot progress u (0..1) */
export const along = (m: Move, u: number) => cam(mixF(m.a, m.b, (m.ease ?? glide)(u)));

// ---- named moves (each returns a Move from one base framing; amounts are tuned to the measured speeds over ~2 s) ----
/** push-in: distance x(1-amt), slight rise of the look point; punch = fast ease-out (lands on a word) */
export const push = (F: Frame, amt = 0.4, punch = false): Move => ({ a: F, b: { ...F, dist: F.dist * (1 - amt), height: F.height * (1 - amt * 0.6) }, ease: punch ? easeOutK : glide });
/** pull-out reveal: distance x(1+amt) and up */
export const pull = (F: Frame, amt = 1.2, rise = 0.6): Move => ({ a: F, b: { ...F, dist: F.dist * (1 + amt), height: F.height + rise * F.dist * amt } });
/** crane down from above onto the framing (or up away from it with dir = -1); the look point travels with it */
export const crane = (F: Frame, rise = 6, dir: 1 | -1 = 1): Move => {
  const hi: Frame = { ...F, height: F.height + rise, lookLift: (F.lookLift ?? 0) + rise * 0.55 };
  return dir === 1 ? { a: hi, b: F } : { a: F, b: hi };
};
/** lateral arc / track around the target by deg (+ = counter-clockwise seen from above) */
export const arc = (F: Frame, deg = 25): Move => ({ a: { ...F, yaw: F.yaw - deg / 2 }, b: { ...F, yaw: F.yaw + deg / 2 } });
/** tilt reveal: look point slides from high to the subject (tall things: towers, thrones, giants) */
export const tilt = (F: Frame, from = 4): Move => ({ a: { ...F, lookLift: (F.lookLift ?? 0) + from }, b: F });
/** dramatic roll-in: arc + push with a few degrees of dutch roll that settles */
export const swoop = (F: Frame, deg = 30, amt = 0.35, roll = 6): Move => ({ a: { ...F, yaw: F.yaw - deg, dist: F.dist * (1 + amt), roll }, b: { ...F, roll: 0 } });

// ---- whip-pan transitions ----
/** yaw offset (deg) of the whip around a boundary frame fb: the outgoing shot accelerates away over W frames, the
 *  incoming one arrives from the opposite side and decelerates. dir = +1 whips to screen right. */
export const WHIP = { frames: 6, deg: 38 };
export const whipAt = (f: number, fb: number, dir: 1 | -1 = 1, k = WHIP) => {
  const d = f - fb;
  if (d >= -k.frames && d < 0) { const u = (d + k.frames) / k.frames; return dir * k.deg * u * u * u; }      // ease-in out of shot
  if (d >= 0 && d < k.frames) { const u = 1 - d / k.frames; return -dir * k.deg * u * u * u; }              // ease-out into shot
  return 0;
};
/** apply a yaw offset to a camera (rotate the look point around the camera) */
export const yawCam = (c: Cam, deg: number): Cam => {
  if (!deg) return c;
  const a = (deg * Math.PI) / 180, dx = c.look[0] - c.pos[0], dz = c.look[2] - c.pos[2], ca = Math.cos(a), sa = Math.sin(a);
  return { ...c, look: [c.pos[0] + dx * ca + dz * sa, c.look[1], c.pos[2] - dx * sa + dz * ca] };
};

/** directional motion blur for whips (post, after the lens blur): 17 taps along `dir`, length in px at 1080 wide */
const blurFrag = /* glsl */ `
uniform float uLen; uniform vec2 uDir;
void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  if (uLen < 0.5) { outputColor = inputColor; return; }
  vec2 step = uDir * (uLen * resolution.x / 1080.0) / resolution / 16.0;
  vec4 acc = vec4(0.0);
  for (int i = -8; i <= 8; i++) acc += texture2D(inputBuffer, uv + step * float(i));
  outputColor = acc / 17.0;
}`;
export class WhipBlur extends Effect {
  constructor() {
    super("WhipBlur", blurFrag, { blendFunction: BlendFunction.NORMAL, attributes: EffectAttribute.CONVOLUTION,
      uniforms: new Map<string, Uniform>([["uLen", new Uniform(0)], ["uDir", new Uniform(new Vector2(1, 0))]]) });
  }
  /** blur from the yaw speed (deg/frame) and the horizontal fov: a 1-frame smear of the image motion, capped */
  setFromYaw(degPerFrame: number, hfovDeg: number) {
    const px = Math.min(260, (Math.abs(degPerFrame) / hfovDeg) * 1080);
    this.uniforms.get("uLen")!.value = px; (this.uniforms.get("uDir")!.value as Vector2).set(1, 0);
  }
}
/** horizontal fov in degrees from the vertical fov and aspect (portrait 9:16) */
export const hfov = (vfov: number, aspect = 9 / 16) => (2 * Math.atan(Math.tan((vfov * Math.PI) / 360) * aspect) * 180) / Math.PI;
