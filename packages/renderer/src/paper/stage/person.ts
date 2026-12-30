// A paper person: a round head with a drawn face, a slab body under a coat, bar arms and short legs, all separate
// pieces. They act with the shared calm acting (flat/act.ts), read as a puppet whose joints are paper fasteners.
import * as THREE from "three";
import type { Actor } from "../../flat/act";
import { mix } from "../../flat/color";
import type { FigureSpec } from "../../flat/figure";
import type { ArmPose } from "../../flat/rig";
import { TAU, type Pt } from "../../flat/geom";
import { paint } from "../../flat/color";
import type { Shape } from "../../flat/shapes";
import { wearAt, type WearAt } from "../../flat/wear";
import { PAPERS } from "../world";
import { printedMaterial, type Weather } from "./card";
import { Face } from "./face";
import { heldKit } from "./things";
import { Kit, type Ink } from "./kit";

const HEAD_Y = 1.31;
const R = 0.275;
const SHOULDER: readonly [number, number] = [0.245, 1.0];
const PX = 0.00278; // the rig's pixels, in metres of this smaller body
const SEG = 0.3;

const tube = (w: number, ink: Ink): Kit => new Kit().box(w, SEG, w * 0.8, ink, { taper: 0.9 });
const hexOf = (c: string | undefined, or: string): string => (c && c.startsWith("#") ? c : or);

function body(s: FigureSpec): Kit {
  const k = new Kit();
  const w = s.width ?? 1;
  const top = hexOf(s.top, "#888888");
  const under = hexOf(s.under, "#efe4cc");
  const cloth = (c: string): Ink => ({ c, print: "hatch" });
  const dress = s.outfit === "dress" || s.outfit === "kimono";
  const [W, D] = [0.5 * w, 0.23 * w];
  const coat = s.outfit === "coat" || s.outfit === "suit" || s.outfit === "vest";
  k.at([0, dress ? 0.16 : 0.27, 0], () => k.box(W * (dress ? 1.32 : 1.06), dress ? 0.95 : 0.84, D * (dress ? 1.35 : 1), cloth(coat ? under : top), { taper: dress ? 0.62 : 0.84 }));
  if (coat) {
    const long = s.outfit === "coat";
    const [y, h] = long ? [0.17, 0.95] : [0.27, 0.85];
    k.at([0, y, -D * 0.55], () => k.box(W * 1.34, h, 0.05, cloth(top), { taper: 0.82 }));
    for (const x of [-1, 1]) {
      k.at([x * W * 0.45, y, 0.02], () => k.box(W * 0.4, h, D * 1.28, cloth(top), { taper: 0.94 }), [0, 0, x * 0.055]);
      if (s.outfit === "suit") k.at([0, 0, D * 0.66 + 0.02], () => k.card([[x * W * 0.14, 1.1], [x * W * 0.4, 1.06], [x * W * 0.3, 0.86], [x * W * 0.07, 0.7]], 0.02, cloth(mix(top, "#ffffff", 0.12)), { line: 0.008 }));
    }
  } else if (!dress) {
    k.at([0, 0, D * 0.5 + 0.012], () => { for (const x of [-1, 1]) k.card([[0, 1.0], [x * 0.11, 1.1], [x * 0.16, 1.02], [x * 0.05, 0.94]], 0.02, cloth(mix(under, "#ffffff", 0.2)), { line: 0.007 }); });
    for (const y of [0.86, 0.72, 0.58]) k.ball([0, y, D * 0.52], [0.014, 0.014, 0.01], { c: "#f3e6c6" }, undefined, 8);
  } else if (s.under) k.at([0, 0.62, 0], () => k.box(W * 1.0, 0.07, D * 1.2, cloth(under)));
  if (s.tie) k.at([0, 0, D * 0.62], () => k.card([[-0.03, 1.07], [0.03, 1.07], [0.045, 0.72], [0, 0.65], [-0.045, 0.72]], 0.015, cloth(hexOf(s.tie, "#ffffff")), { line: 0.006 }));
  if (s.apron) k.at([0, 0.2, D * 0.62], () => { k.box(W * 0.84, 0.55, 0.03, cloth(hexOf(s.apron, "#ffffff")), { taper: 0.9 }); k.at([0, 0.55, 0], () => k.box(W * 0.48, 0.26, 0.026, cloth(hexOf(s.apron, "#ffffff")))); });
  if (s.scarf) { k.at([0, 1.02, 0.01], () => k.box(0.36, 0.1, 0.31, cloth(hexOf(s.scarf, "#ffffff")), { taper: 0.82 })); k.at([0.07, 0.72, D * 0.7], () => k.box(0.1, 0.32, 0.03, cloth(hexOf(s.scarf, "#ffffff"))), [0, 0, 0.1]); }
  return k;
}

function hair(s: FigureSpec): Kit {
  const k = new Kit();
  const ink: Ink = { c: hexOf(s.hair, "#4a2c22"), print: "hatch" };
  const big: [number, number, number] = [R * 1.09, R * 1.11, R * 1.1];
  const C: [number, number, number] = [0, 0, 0];
  const long = s.hairStyle === "bob" || s.hairStyle === "long";
  if (s.hairStyle !== "bald") {
    const low = long ? -0.75 : -0.35;
    k.ball(C, big, ink, (x, y, z) => (z > 0.32 ? y > 0.5 + 0.16 * Math.abs(x) * (s.hairStyle === "side" ? x * 3 : -1) : z > (long ? 0.12 : -0.02) ? y > (long ? low : 0.12) : y > low), 30);
  } else k.ball(C, [R * 1.04, R * 0.6, R * 1.05], ink, (_x, y, z) => z < 0.1 && y < 0.55 && y > -0.5, 26);
  switch (s.hairStyle) {
    case "long": k.at([0, -0.52, -0.16], () => k.box(0.46, 0.5, 0.12, ink, { taper: 0.95 })); break;
    case "bob": for (const x of [-1, 1]) k.at([x * 0.255, -0.24, 0.02], () => k.box(0.09, 0.32, 0.26, ink, { taper: 0.8 })); break;
    case "pony": k.at([0.02, 0.1, -0.3], () => k.box(0.14, 0.12, 0.1, ink)); k.at([0.12, -0.34, -0.3], () => k.box(0.1, 0.5, 0.1, ink, { taper: 1.5 }), [0.1, 0, -0.12]); break;
    case "bun": case "topknot": case "pinned": k.ball([0, 0.3, -0.06], [0.13, 0.12, 0.13], ink, undefined, 16); break;
    case "curly": for (let i = 0; i < 15; i++) { const a = (i / 15) * TAU; k.ball([Math.cos(a) * 0.21, 0.17 + 0.07 * Math.sin(i * 2.3), Math.sin(a) * 0.2 - 0.03], [0.1, 0.1, 0.1], ink, undefined, 12); } k.ball([0, 0.26, 0], [0.19, 0.12, 0.19], ink, undefined, 14); break;
    case "quiff": k.ball([0.02, 0.27, 0.13], [0.19, 0.1, 0.13], ink, undefined, 16); break;
    default: break;
  }
  const hat: Ink = { c: hexOf(s.hatColor, s.hat === "chef" ? "#f6efdf" : "#7a4a2c"), print: "hatch" };
  const dome = (y: number, ry: number, r = R * 1.16) => k.ball([0, y, 0], [r, ry, r], hat, (_x, v) => v > 0, 28);
  const brim = (y: number, r: number, zr = r) => k.at([0, y, 0], () => k.ball([0, 0, 0], [r, 0.022, zr], hat, undefined, 28));
  switch (s.hat) {
    case "hardhat": dome(0.1, 0.24); brim(0.1, 0.36, 0.4); k.at([0, 0.14, 0], () => k.box(0.06, 0.22, 0.5, hat, { taper: 0.8, taperZ: 0.5 })); break;
    case "cap": case "flatcap": dome(0.1, 0.21); k.at([0, 0.1, 0.28], () => k.box(0.36, 0.025, 0.2, hat)); break;
    case "beanie": dome(0.06, 0.28); k.at([0, 0.05, 0], () => k.box(0.6, 0.09, 0.6, { c: mix(hat.c, "#000000", 0.16), print: "hatch" }, { taper: 0.98 })); break;
    case "fedora": case "kasa": brim(0.12, 0.44, 0.42); k.at([0, 0.12, 0], () => k.box(0.46, 0.2, 0.44, hat, { taper: 0.82 })); k.at([0, 0.13, 0], () => k.box(0.475, 0.05, 0.455, { c: "#2d2130" })); break;
    case "chef": k.at([0, 0.1, 0], () => k.box(0.44, 0.16, 0.44, hat)); for (let i = 0; i < 6; i++) k.ball([Math.cos(i * 1.05) * 0.14, 0.34, Math.sin(i * 1.05) * 0.14], [0.15, 0.12, 0.15], hat, undefined, 14); break;
    case "headband": k.at([0, 0.08, 0], () => k.box(0.59, 0.06, 0.59, hat)); break;
    default: break;
  }
  return k;
}

const headGeometry = (): THREE.BufferGeometry => {
  const g = new THREE.SphereGeometry(1, 36, 26);
  const [p, uv] = [g.attributes.position, g.attributes.uv];
  for (let i = 0; i < p.count; i++) { const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)]; if (z < -0.05) uv.setXY(i, 0.03, 0.5 + y * 0.45); else uv.setXY(i, 0.5 + x * 0.5, 0.5 + y * 0.5); }
  return g.scale(R, R * 1.04, R * 0.97);
};

/** Hair, furs or armour drawn for one video, cut from card `from` to `to` deep: every next piece a little prouder. */
function worn(shapes: readonly Shape[] | undefined, at: WearAt, from: number, to: number): Kit {
  const k = new Kit();
  wearAt(shapes, at).forEach((s, i) => {
    const front = to + i * 0.006;
    k.at([0, 0, (from + front) / 2], () => k.card(s.p, Math.max(0.01, front - from), { c: paint(PAPERS, s.c), print: "hatch" }, { line: 0.008, edge: mix(paint(PAPERS, s.c), "#efe2c4", 0.3) }));
  });
  return k;
}

interface Limb { up: THREE.Mesh; low: THREE.Mesh; hand: THREE.Object3D }

export class Person {
  readonly group = new THREE.Group();
  private upper = new THREE.Group();
  private head = new THREE.Group();
  private arms: Limb[];
  private legs: THREE.Mesh[];
  private face: Face;
  private mats: THREE.Material[] = [];

  constructor(private spec: FigureSpec, card: THREE.Material, weather: Weather, holds: string | Kit | undefined, seed: number) {
    const mesh = (k: Kit): THREE.Mesh => { const m = new THREE.Mesh(k.geometry(), card); m.castShadow = m.receiveShadow = true; return m; };
    this.face = new Face(spec, seed);
    const skinMat = printedMaterial(weather, this.face.texture);
    this.mats.push(skinMat);
    const skull = new THREE.Mesh(headGeometry(), skinMat);
    skull.castShadow = skull.receiveShadow = true;
    this.head.add(skull, mesh(hair(spec)));
    this.head.scale.set(spec.headW ?? 1, spec.headH ?? 1, 1);
    this.upper.add(mesh(body(spec)), this.head);
    if (spec.worn) {
      const w = spec.width ?? 1;
      const chest: WearAt = { x: 0, y: 1.06, kx: (0.25 * w) / 100, ky: -0.00395 };
      // the face is a ball: a piece that stops short of its front leaves the eyes and the mouth free
      this.head.add(mesh(worn(spec.worn.head, { x: 0, y: 0, kx: (R * 1.04) / 100, ky: (-R * 1.04) / 115 }, -R * 0.7, R * 0.7)));
      this.upper.add(mesh(worn(spec.worn.body, chest, -0.15 * w, 0.17 * w)), mesh(worn(spec.worn.back, chest, -0.26, -0.2)));
    }
    const bare = spec.outfit === "tee" || spec.outfit === "dress";
    const sleeve: Ink = { c: spec.outfit === "vest" ? hexOf(spec.under, "#efe4cc") : mix(hexOf(spec.top, "#888888"), "#000000", 0.06), print: "hatch" };
    const skin: Ink = { c: spec.skin, print: "hatch" };
    this.arms = [1, -1].map((): Limb => {
      const hand = new THREE.Group();
      hand.add(mesh(new Kit().ball([0, 0, 0], [0.058, 0.062, 0.05], skin, undefined, 14)));
      const limb = { up: mesh(tube(0.125, sleeve)), low: mesh(tube(0.11, bare ? skin : sleeve)), hand };
      this.upper.add(limb.up, limb.low, limb.hand);
      return limb;
    });
    if (holds) this.arms[0].hand.add(mesh(typeof holds === "string" ? heldKit(holds) : holds));
    const bareLegs = spec.outfit === "dress";
    this.legs = [1, -1].map((s) => {
      const k = new Kit();
      k.at([0, -0.3, 0], () => k.box(bareLegs ? 0.1 : 0.17, 0.32, bareLegs ? 0.1 : 0.16, { c: hexOf(spec.legs, "#33415c"), print: "hatch" }));
      k.at([0, -0.3, 0.035], () => k.box(0.17, 0.085, 0.25, { c: hexOf(spec.shoes, "#3b2418"), print: "hatch" }, { taper: 0.9 }));
      const m = mesh(k);
      m.position.set(s * 0.115, 0.3, 0);
      this.group.add(m);
      return m;
    });
    this.group.add(this.upper);
  }

  /** Only the head shows: the rest is under the covers. */
  tuck(): void { for (const x of [...this.group.children, ...this.upper.children]) if (x !== this.upper && x !== this.head) x.visible = false; }

  /** `walk`: 0..1, with a stride clock of its own. */
  pose(a: Actor, o: { h: number; walk: number; t: number }): void {
    const { g } = a;
    const face = a.facing || 0;
    const side = face < 0 ? -1 : 1; // the main arm is on the side they look to
    const k = o.h / 1.7;
    this.group.scale.setScalar(k);
    this.group.rotation.y = face * 0.42 + 0.04 * Math.sin(o.t * 0.9);
    const bob = o.walk * 0.045 * Math.abs(Math.sin(o.t * 9));
    this.upper.position.set(0, bob - g.crouch * 0.0012, 0);
    this.upper.rotation.set(-0.04, 0, -side * g.lean * 0.9 + o.walk * 0.06 * Math.sin(o.t * 9));
    this.head.position.set(g.head.dx * PX, HEAD_Y - g.head.dy * PX, 0.015);
    this.head.rotation.set(-0.36 + g.head.dy * 0.004, face * 0.12, -side * g.head.a);
    this.face.draw(g.face, g.blink, a.look * 0.5);
    [g.main, g.off].forEach((p, i) => this.arm(this.arms[i], p, i === 0 ? side : -side, g.lift, o));
    this.legs.forEach((leg, i) => { leg.rotation.x = o.walk * 0.6 * Math.sin(o.t * 9 + i * Math.PI); });
  }

  private arm(l: Limb, p: ArmPose, side: number, lift: number, o: { walk: number; t: number }): void {
    const w = this.spec.width ?? 1;
    const S = new THREE.Vector3(side * SHOULDER[0] * w, SHOULDER[1] + lift * PX, p.over ? 0.05 : 0);
    const to = (q: Pt, z: number): THREE.Vector3 => new THREE.Vector3(S.x + side * q[0] * PX, S.y - q[1] * PX, z);
    const swing = o.walk * 0.1 * Math.sin(o.t * 9 + (side > 0 ? 0 : Math.PI));
    const E = to([p.el[0] + 8, p.el[1]], (p.over ? 0.1 : 0.02) + swing * 0.5);
    const H = to([p.hand[0] - 44, p.hand[1] + 378], (p.over ? 0.24 : 0.05) + swing);
    span(l.up, S, E); span(l.low, E, H);
    l.hand.position.copy(H).addScaledVector(H.clone().sub(E).normalize(), 0.035);
    l.hand.rotation.z = p.over ? -side * 0.08 : 0;
  }
  dispose(): void { this.face.dispose(); for (const m of this.mats) m.dispose(); this.group.traverse((x) => { if (x instanceof THREE.Mesh) x.geometry.dispose(); }); }
}

const UP = new THREE.Vector3(0, 1, 0);
/** Lay a bar from a to b. */
function span(m: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3): void {
  const d = b.clone().sub(a);
  const len = Math.max(0.02, d.length());
  m.position.copy(a); m.quaternion.setFromUnitVectors(UP, d.multiplyScalar(1 / len)); m.scale.set(1, (len + 0.03) / SEG, 1);
}
