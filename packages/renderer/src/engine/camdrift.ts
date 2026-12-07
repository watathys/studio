// Ported from the Lantern Pro engine: templates/lantern-pro/getup-kit/src/camdrift.ts
// (c) Thys; engine lineage MIT, see packages/renderer/LICENSE and THIRD_PARTY_NOTICES.md. Do not import from the reference folder at runtime.
// "lantern" camera energy (lookdev 2026-11). The storybook reference keeps the camera moving in ~70 % of frames
// (median image flow ~4.5 px/f at 1080 wide, push-ins ~0.38 %/f) while the bridge grammar mostly creeps (~1 px/f).
// drift() layers a constant dolly-in plus a slow arc around the look target on top of whatever the shot's own CAMS
// keys do. It restarts at every shot start and at every `cut` key, and alternates the arc direction per segment, so
// consecutive segments don't all swing the same way. Pure function of (segment start, frame): deterministic per frame.
export type V3 = [number, number, number];
export type DriftCam = { pos: V3; look: V3; fov: number; roll: number };

export const CAM_DRIFT = {
  push: 0.0028,     // dolly: fraction of the camera->target distance per frame (0.28 %/f -> ~0.35 %/f image scale)
  maxPush: 0.24,    // never closer than 76 % of the keyed distance (props near the lens, culling)
  orbit: 0.18,      // arc around the target, degrees per frame (~5.4 deg/s)
  maxOrbit: 9,      // degrees per segment
  rise: 0.0006,     // crane up, fraction of distance per frame (tiny: reads as parallax on the ground plane)
  ease: 8,          // frames to reach full speed after a cut (avoids a velocity jump inside a continuous move)
};

/** f0 = first frame of the current camera segment, dir = +1 / -1 arc direction */
export function drift(c: DriftCam, f0: number, f: number, dir: number, k = CAM_DRIFT): DriftCam {
  const n0 = Math.max(0, f - f0);
  // integrated speed with a short ease-in: frames "travelled" at full speed
  const n = n0 < k.ease ? (n0 * n0) / (2 * k.ease) : n0 - k.ease / 2;
  if (n <= 0) return c;
  const d: V3 = [c.pos[0] - c.look[0], c.pos[1] - c.look[1], c.pos[2] - c.look[2]];
  const L = Math.hypot(...d);
  const push = Math.min(k.maxPush, k.push * n);
  const ang = (dir * Math.min(k.maxOrbit, k.orbit * n) * Math.PI) / 180;
  const ca = Math.cos(ang), sa = Math.sin(ang), s = 1 - push;
  const x = (d[0] * ca - d[2] * sa) * s, z = (d[0] * sa + d[2] * ca) * s;
  const y = d[1] * s + L * Math.min(0.08, k.rise * n);
  return { ...c, pos: [c.look[0] + x, c.look[1] + y, c.look[2] + z] };
}

/** segment start for frame f given the shot start and its camera keys (keys with cut:true start a new segment) */
export function segmentStart(shotA: number, keys: { f: number; cut?: boolean }[], f: number): { f0: number; seg: number } {
  let f0 = shotA, seg = 0;
  keys.forEach((k, i) => { if (k.cut && f >= k.f) { f0 = k.f; seg = i; } });
  return { f0, seg };
}
