// Paper deer: flat cards with cream contours, jointed at neck and hips.
import * as THREE from "three";
import { hash, spline, type Pt } from "../../flat/geom";
import { Kit, type Ink } from "./kit";

const COAT: Ink = { c: "#8f3f16", print: "hatch" };
const BACK_LEG: Ink = { c: "#6f2e10", print: "hatch" };
const LINE = "#b5845a";
const EDGE = "#a06c45";
const HOOF: Ink = { c: "#2c1a12", bare: true };
const NECK: readonly [number, number] = [0.27, 0.86];

const oval = (x: number, y: number, rx: number, ry: number, rot = 0): Pt[] => Array.from({ length: 22 }, (_, i): Pt => { const a = (i / 22) * Math.PI * 2; const [p, q] = [Math.cos(a) * rx, Math.sin(a) * ry]; return [x + p * Math.cos(rot) - q * Math.sin(rot), y + p * Math.sin(rot) + q * Math.cos(rot)]; });

function trunk(k: Kit, fawn: boolean): void {
  const body = spline([[-0.6, 0.86], [-0.5, 0.95], [-0.2, 0.93], [0.1, 0.92], [0.28, 0.97], [0.4, 0.9], [0.4, 0.74], [0.28, 0.63], [0, 0.645], [-0.25, 0.66], [-0.42, 0.6], [-0.58, 0.7]], true, 5);
  k.card(body, 0.05, COAT, { line: 0.008, lineInk: LINE, edge: EDGE });
  const belly = spline([[0.25, 0.655], [0, 0.665], [-0.27, 0.675], [-0.27, 0.71], [0, 0.705], [0.22, 0.7]], true, 4);
  const haunch = oval(-0.42, 0.74, 0.15, 0.21, 0.25);
  const shoulder = oval(0.27, 0.76, 0.1, 0.17, -0.2);
  for (const z of [0.03, -0.03]) {
    k.at([0, 0, z], () => k.card(belly, 0.008, { c: "#ecd9b4" }, { line: 0 }));
    k.at([0, 0, z * 1.35], () => { k.card(haunch, 0.012, COAT, { line: 0.007, lineInk: LINE, edge: EDGE }); k.card(shoulder, 0.012, COAT, { line: 0.006, lineInk: LINE, edge: EDGE }); });
    if (fawn) for (let i = 0; i < 12; i++) k.at([0, 0, z * 1.3], () => k.card(oval(-0.34 + (i % 5) * 0.13, 0.78 + Math.floor(i / 5) * 0.05, 0.014, 0.01), 0.004, { c: "#f0dcb4" }, { line: 0 }));
  }
  k.card(spline([[-0.6, 0.9], [-0.69, 0.82], [-0.66, 0.68], [-0.585, 0.74]], true, 4), 0.034, { c: "#f3e7cf" }, { line: 0.007, lineInk: "#8a5a34" });
}
/** Neck and head, hinged at (0, 0). */
function neck(k: Kit, antlers: boolean): void {
  const p = spline([[-0.1, 0.03], [0.02, 0.2], [0.11, 0.36], [0.17, 0.46], [0.27, 0.49], [0.4, 0.4], [0.5, 0.345], [0.49, 0.295], [0.38, 0.29], [0.28, 0.3], [0.22, 0.16], [0.17, -0.06], [0.02, -0.12]], true, 5);
  k.card(p, 0.046, COAT, { line: 0.007, lineInk: LINE, edge: EDGE });
  for (const z of [0.028, -0.028]) k.at([0, 0, z], () => {
    k.card(oval(0.3, 0.405, 0.021, 0.018), 0.006, { c: "#1c100b", bare: true }, { line: 0.005, lineInk: "#f2e2c2" });
    k.card(oval(0.49, 0.325, 0.016, 0.018), 0.006, { c: "#20130d", bare: true }, { line: 0 });
    k.card([[0.36, 0.3], [0.46, 0.302], [0.44, 0.32], [0.36, 0.325]], 0.004, { c: "#ecd9b4" }, { line: 0 });
  });
  for (const s of [1, -1]) k.at([0.19, 0.46, s * 0.03], () => k.card(spline([[0, 0], [-0.045, 0.07], [-0.03, 0.17], [0.03, 0.08]], true, 4), 0.012, COAT, { line: 0.007, lineInk: LINE, edge: EDGE }), [s * 0.5, 0, 0.2]);
  if (antlers) for (const s of [1, -1]) { const ink: Ink = { c: "#b08a5a", print: "hatch", bare: true }; k.bar([0.22, 0.48, s * 0.03], [0.14, 0.68, s * 0.12], 0.022, ink); k.bar([0.14, 0.68, s * 0.12], [0.2, 0.86, s * 0.15], 0.018, ink, 0.008); k.bar([0.14, 0.68, s * 0.12], [0.03, 0.78, s * 0.14], 0.016, ink, 0.007); k.bar([0.18, 0.58, s * 0.08], [0.28, 0.7, s * 0.1], 0.015, ink, 0.007); }
}
function leg(k: Kit, hind: boolean, ink: Ink): void {
  const p: Pt[] = hind ? [[-0.1, 0.06], [0.09, 0.06], [0.02, -0.18], [-0.055, -0.33], [-0.02, -0.6], [-0.065, -0.6], [-0.115, -0.34], [-0.08, -0.15]] : [[-0.07, 0.06], [0.075, 0.06], [0.035, -0.3], [0.02, -0.6], [-0.025, -0.6], [-0.03, -0.3]];
  k.card(p, 0.026, ink, { line: 0.007, lineInk: LINE, edge: EDGE });
  const x = hind ? -0.042 : -0.002;
  k.card([[x - 0.03, -0.585], [x + 0.03, -0.585], [x + 0.045, -0.655], [x - 0.03, -0.655]], 0.034, HOOF, { line: 0 });
}
const HIPS: readonly (readonly [number, boolean, number])[] = [[0.29, false, 0.035], [0.22, false, -0.035], [-0.4, true, 0.035], [-0.49, true, -0.035]];

/** Seconds from one time a deer bends down to graze to the next. */
const GRAZE_EVERY = 15;
/** How a deer stands. Its feet are planted and its legs never move: deer are background, and must not draw the eye. Only
 *  the head does something, slowly: it goes down to graze, and comes up again. */
export function deerPose(t: number, seed: number): { legs: readonly number[]; nod: number; look: number } {
  const c = (t / GRAZE_EVERY + hash(seed)) % 1;
  const s = (from: number, to: number) => { const u = Math.min(1, Math.max(0, (c - from) / (to - from))); return u * u * (3 - 2 * u); };
  const graze = s(0.1, 0.22) - s(0.62, 0.74);
  return {
    legs: HIPS.map((_, i) => 0.16 * (hash(seed, i, 7) - 0.5) + (i % 2 ? -0.05 : 0.05)),
    nod: -1.75 * graze + 0.02 * Math.sin(t * 0.9 + seed),
    look: 0.06 * Math.sin(t * 0.45 + seed),
  };
}

export class Deer {
  readonly group = new THREE.Group();
  private neck: THREE.Mesh;
  private legs: THREE.Mesh[];
  constructor(card: THREE.Material, o: { antlers?: boolean; fawn?: boolean } = {}) {
    const mesh = (fn: (k: Kit) => void): THREE.Mesh => { const k = new Kit(); fn(k); const m = new THREE.Mesh(k.geometry(), card); m.castShadow = m.receiveShadow = true; this.group.add(m); return m; };
    mesh((k) => trunk(k, !!o.fawn));
    this.neck = mesh((k) => neck(k, !!o.antlers));
    this.neck.position.set(NECK[0], NECK[1], 0);
    this.legs = HIPS.map(([x, hind, z]) => { const m = mesh((k) => leg(k, hind, z < 0 ? BACK_LEG : COAT)); m.position.set(x, 0.655, z); return m; });
  }
  act(t: number, seed: number): void {
    const p = deerPose(t, seed);
    this.neck.rotation.set(0, p.look, p.nod);
    this.legs.forEach((l, i) => { l.rotation.z = p.legs[i]; });
  }
  dispose(): void { this.group.traverse((x) => { if (x instanceof THREE.Mesh) x.geometry.dispose(); }); }
}
