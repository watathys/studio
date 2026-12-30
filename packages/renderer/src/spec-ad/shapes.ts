// The shapes a solid is built from, as smooth geometry with edges that catch the light.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { SVGLoader } from "three/examples/jsm/loaders/SVGLoader.js";
import { toCreasedNormals } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { DrawnPart } from "./parts";

const SMOOTH = 0.7;
const ROUND_SEGMENTS = 72;

function roundedRect(w: number, h: number, r: number): THREE.Shape {
  const [x, y] = [w / 2, h / 2];
  const c = Math.max(0.01, Math.min(r, x, y));
  const s = new THREE.Shape();
  s.moveTo(-x + c, -y).lineTo(x - c, -y).absarc(x - c, -y + c, c, -Math.PI / 2, 0, false);
  s.lineTo(x, y - c).absarc(x - c, y - c, c, 0, Math.PI / 2, false);
  s.lineTo(-x + c, y).absarc(-x + c, y - c, c, Math.PI / 2, Math.PI, false);
  s.lineTo(-x, -y + c).absarc(-x + c, -y + c, c, Math.PI, Math.PI * 1.5, false);
  return s;
}

/** A slab with this outline, its middle at 0, its edges a little rounded. */
function slab(shapes: THREE.Shape | THREE.Shape[], depth: number, bevel: number): THREE.BufferGeometry {
  const b = Math.min(bevel, depth * 0.45);
  const g = new THREE.ExtrudeGeometry(shapes, { depth: depth - 2 * b, bevelEnabled: b > 0.2, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 5, curveSegments: 18 });
  g.translate(0, 0, -(depth - 2 * b) / 2);
  return toCreasedNormals(g, SMOOTH);
}

export const block = (w: number, h: number, d: number, round: number, bevel = Math.min(12, Math.min(w, h, d) * 0.22)): THREE.BufferGeometry => slab(roundedRect(w, h, round), d, bevel);

/** Turned on a lathe: straight or narrower at the top, with a soft edge. */
function turned(w: number, h: number, d: number, top: number, round: number, sides?: number): THREE.BufferGeometry {
  const [r, half] = [w / 2, h / 2];
  const rt = r * top;
  if (sides) return new THREE.CylinderGeometry(rt, r, h, sides, 1).toNonIndexed().scale(1, 1, d / w);
  const e = Math.min(round || Math.min(8, h * 0.18), r * 0.98, half * 0.98);
  const arc = (cx: number, cy: number, from: number, to: number, size: number) => Array.from({ length: 9 }, (_, i) => { const a = from + ((to - from) * i) / 8; return new THREE.Vector2(Math.max(0, cx + size * Math.cos(a)), cy + size * Math.sin(a)); });
  const et = Math.min(e, rt * 0.98);
  const points = [new THREE.Vector2(0, -half), ...arc(r - e, -half + e, -Math.PI / 2, 0, e), ...(rt > 1 ? arc(rt - et, half - et, 0, Math.PI / 2, et) : []), new THREE.Vector2(0, half)];
  return toCreasedNormals(new THREE.LatheGeometry(points, ROUND_SEGMENTS), SMOOTH).scale(1, 1, d / w);
}

/** A drawing cut out of a slab. `y` goes down in it, as in every SVG. */
function cutOut(d: string, grid: number, [w, h, depth]: readonly number[], round: number): THREE.BufferGeometry {
  const { paths } = new SVGLoader().parse(`<svg xmlns="http://www.w3.org/2000/svg"><path d="${d}" fill-rule="evenodd"/></svg>`);
  const [sx, sy] = [w! / grid, h! / grid];
  const bevel = (round || Math.min(8, depth! * 0.2)) / Math.min(sx, sy);
  const solid = slab(paths.flatMap((p) => SVGLoader.createShapes(p)), depth! / Math.min(sx, sy), bevel);
  solid.translate(-grid / 2, -grid / 2, 0).rotateX(Math.PI);
  return solid.scale(sx, sy, Math.min(sx, sy));
}

/** The upper part of a circle first: a headband is a hoop with a half of it there. */
function hoop(w: number, h: number, tube: number, there: number): THREE.BufferGeometry {
  const arc = Math.PI * 2 * there;
  const r = (w - tube) / 2;
  const g = new THREE.TorusGeometry(r, tube / 2, 24, 120, arc);
  return g.rotateZ(Math.PI / 2 - arc / 2).scale(1, (h - tube) / (w - tube), 1);
}

export function shapeOf({ shape, size, round, sides, part, d, grid }: DrawnPart): THREE.BufferGeometry {
  const [w, h, depth] = size;
  switch (shape) {
    case "block": case "phone": return block(w, h, depth, round);
    case "pillow": return new RoundedBoxGeometry(w, h, depth, 6, Math.min(round || Math.min(w, h, depth) / 2, w / 2, h / 2, depth / 2) * 0.99);
    case "cylinder": return turned(w, h, depth, 1, round, sides);
    case "cone": return turned(w, h, depth, part ?? 0.001, round, sides);
    case "ball": return new THREE.SphereGeometry(0.5, 64, 48).scale(w, h, depth);
    case "hoop": return hoop(w, h, depth, part ?? 1);
    case "shape": return cutOut(d ?? "M0 0H24V24H0Z", grid ?? 24, size, round);
  }
}
