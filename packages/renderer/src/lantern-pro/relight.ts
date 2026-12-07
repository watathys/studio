// Generic relight: move a built set from the time of day its kit authored it for to another light by retinting and
// rescaling its three.js lights (same idea as famikit's relightGolden and uniqkit2's setHemi, applied to every light).
// Sets with a dedicated relight (uniqkit2: goldenRoadside, nightDesk, beamRegistry ...) use that instead; see set-builders.ts.
import * as THREE from "three";
import type { LightId } from "./types";

type Tint = [number, number, number];
/** colour multiplier per light, relative to plain white daylight */
const TINT: Record<LightId, Tint> = { day: [1, 1, 1], golden: [1.0, 0.82, 0.62], dusk: [0.78, 0.72, 0.95], night: [0.55, 0.6, 1.0] };
/** intensity of sky / sun / ambient light per time of day */
const SKY_K: Record<LightId, number> = { day: 1.0, golden: 0.9, dusk: 0.62, night: 0.42 };
/** practicals (lamps, neon, windows) glow harder as the world darkens */
const PRACTICAL_K: Record<LightId, number> = { day: 0.55, golden: 0.85, dusk: 1.0, night: 1.3 };
const SUN_LOW: Record<LightId, number> = { day: 1, golden: 0.4, dusk: 0.35, night: 0.9 };

const retint = (c: THREE.Color, from: Tint, to: Tint) => c.setRGB(Math.min(1.5, c.r * (to[0] / from[0])), Math.min(1.5, c.g * (to[1] / from[1])), Math.min(1.5, c.b * (to[2] / from[2])));

export function relightGeneric(root: THREE.Object3D, from: LightId, to: LightId, sun?: THREE.DirectionalLight) {
  if (from === to) return;
  const tf = TINT[from], tt = TINT[to];
  const sky = SKY_K[to] / SKY_K[from], pr = PRACTICAL_K[to] / PRACTICAL_K[from];
  root.traverse((o) => {
    const l = o as THREE.Light;
    if (!l.isLight) return;
    if ((l as THREE.HemisphereLight).isHemisphereLight) {
      const h = l as THREE.HemisphereLight;
      retint(h.color, tf, tt); retint(h.groundColor, tf, tt); h.intensity *= sky;
    } else if ((l as THREE.AmbientLight).isAmbientLight || (l as THREE.DirectionalLight).isDirectionalLight) {
      retint(l.color, tf, tt); l.intensity *= sky;
    } else if ((l as THREE.PointLight).isPointLight || (l as THREE.SpotLight).isSpotLight) {
      l.intensity *= pr;
    }
  });
  if (sun) sun.position.y *= SUN_LOW[to] / SUN_LOW[from];
}
