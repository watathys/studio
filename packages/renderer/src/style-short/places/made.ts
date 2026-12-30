// A video's own places and things, built like the kit's rooms: painted plaster, boards and tiles, solid furniture that
// catches the ink pass's outlines, real lamps and windows. made/ says what is where; this gives it stuff and light.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mix, paint as hexOf } from '../../flat/color';
import type { Color } from '../../flat/shapes';
import { isBox, type Solid } from '../../made/solid';
import { BED, DESK, ROOM, type MadePlace } from '../../made/stage';
import { canvasTexture, paint, planeUVs, type Surface } from '../engine/paint';
import { rng } from '../engine/util';
import type { SetDef } from '../sets';
import { PAINTS } from '../world';
import { textBoard, type SignBoard } from './board';
import type { Ctx, Place } from './podium';

const HIGH = 3.5;
const NEAR = 10; // the walls run on past the camera
const BEVEL = 0.008;
const SURFACE: Partial<Record<Color, Surface>> = { wood: 'wood', woodD: 'wood' };
const GROUND: Record<MadePlace['floor'], Surface> = { floor: 'boards', floor2: 'concrete', wood: 'boards', woodD: 'boards', rug: 'felt', grass: 'grass', road: 'asphalt' };

const mats = new Map<string, THREE.Material>();
function stuff(c: Color, lit: boolean): THREE.Material {
  const key = `${c}${lit}`;
  const hit = mats.get(key);
  if (hit) return hit;
  const hex = hexOf(PAINTS, c);
  const surface = SURFACE[c];
  const metal = c === 'metal' || c === 'metalD';
  const m = lit ? new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(1.5) })
    : surface ? paint(surface, { base: hex, seed: 41, grime: 0.05 })
    : new THREE.MeshStandardMaterial({ color: hex, roughness: metal ? 0.4 : c === 'glass' ? 0.15 : 0.75, metalness: metal ? 0.35 : 0 });
  mats.set(key, m);
  return m;
}

const TILE = 2; // metres the drawn textures cover
const drawnMat = (key: string, draw: (c: CanvasRenderingContext2D, r: () => number) => void, rough: number): THREE.Material => {
  const hit = mats.get(key);
  if (hit) return hit;
  const m = new THREE.MeshStandardMaterial({ map: canvasTexture(1024, 1024, (c) => draw(c, rng(47)), [1 / TILE, 1 / TILE]), roughness: rough });
  mats.set(key, m);
  return m;
};
/** A clean painted wall, with the roller's marks. (The kit's plaster is cracked: right for an attic, not for a clinic.) */
const painted = (hex: string): THREE.Material => drawnMat(`painted${hex}`, (c, r) => {
  c.fillStyle = hex;
  c.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 90; i++) { c.fillStyle = i % 2 ? 'rgba(255,250,240,0.035)' : 'rgba(30,20,40,0.03)'; c.fillRect(r() * 1024, r() * 1024, 30 + r() * 70, 120 + r() * 380); }
}, 0.9);
/** Square floor tiles in two shades. */
const tiled = (hex: string): THREE.Material => drawnMat(`tiled${hex}`, (c, r) => {
  const n = 4;
  const s = 1024 / n;
  for (let i = 0; i < n * n; i++) {
    const [x, y] = [(i % n) * s, Math.floor(i / n) * s];
    c.fillStyle = mix(hex, (i + Math.floor(i / n)) % 2 ? '#fff6e6' : '#2a2430', 0.1 + r() * 0.05);
    c.fillRect(x, y, s, s);
    c.strokeStyle = 'rgba(40,30,44,0.45)';
    c.lineWidth = 7;
    c.strokeRect(x, y, s, s);
  }
}, 0.45);

function geometry(s: Solid): THREE.BufferGeometry {
  const deep = s.z1 - s.z0;
  const soft = !isBox(s.p) && deep > BEVEL * 4 ? BEVEL : 0;
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(s.p.map(([x, y]) => new THREE.Vector2(x, y))), { depth: deep - 2 * soft, bevelEnabled: soft > 0, bevelSize: soft, bevelThickness: soft, bevelOffset: -soft, bevelSegments: 2, curveSegments: 1 });
  g.translate(0, 0, s.z0 + soft);
  return g;
}

/** One mesh for each colour, however many shapes there are. */
export function solidGroup(solids: readonly Solid[]): THREE.Group {
  const by = new Map<THREE.Material, THREE.BufferGeometry[]>();
  for (const s of solids) { const m = stuff(s.c, s.lit); by.set(m, [...(by.get(m) ?? []), geometry(s)]); }
  const group = new THREE.Group();
  for (const [m, list] of by) {
    const mesh = new THREE.Mesh(mergeGeometries(list), m);
    list.forEach((g) => g.dispose());
    mesh.castShadow = !(m instanceof THREE.MeshBasicMaterial);
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}

const block = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: Color): Solid => ({ p: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], c, lit: false, z0, z1 });

function deskOf(d: NonNullable<MadePlace['desk']>): Solid[] {
  const w = DESK.half;
  const n = 4;
  const step = (2 * w - 0.12) / n;
  return [
    block(-w + 0.05, w - 0.05, 0, d.h - DESK.top, DESK.z0 + 0.04, DESK.z1 - 0.06, d.front), block(-w, w, d.h - DESK.top, d.h, DESK.z0, DESK.z1, d.top),
    ...Array.from({ length: n }, (_, i) => block(-w + 0.06 + i * step + 0.05, -w + 0.06 + (i + 1) * step - 0.05, 0.14, d.h - 0.16, DESK.z1 - 0.06, DESK.z1 - 0.03, d.front)),
  ];
}
/** The covers are nearer to us than whoever lies in the bed. */
function bedOf(): Solid[] {
  const { x, z, long, deep, high, covers } = BED;
  const [l, r, back, front] = [x - long / 2, x + long / 2, z - deep / 2, z + deep / 2];
  const from = x + covers + 0.1;
  const hump = (y0: number): Solid['p'] => [[from, y0], [from, high + 0.24], [from + 0.12, high + 0.36], [from + 0.45, high + 0.34], [from + 0.9, high + 0.25], [r - 0.14, high + 0.27], [r, high + 0.12], [r, y0]];
  return [
    block(l, r, 0.1, high - 0.18, back, front, 'woodD'), block(l + 0.02, r - 0.02, high - 0.18, high, back + 0.02, front - 0.02, 'white'),
    block(l - 0.09, l, 0, high + 0.62, back - 0.03, front + 0.03, 'woodD'), block(r, r + 0.06, 0, high + 0.12, back - 0.03, front + 0.03, 'woodD'),
    { p: [[l + 0.04, high], [l + 0.5, high], [l + 0.46, high + 0.16], [l + 0.1, high + 0.18]], c: 'white', lit: false, z0: z - 0.36, z1: z + 0.1 },
    { p: hump(high), c: 'accent2', lit: false, z0: back + 0.06, z1: front - 0.1 }, { p: [[from, high - 0.22], [r, high - 0.22], [r, high + 0.02], [from, high + 0.06]], c: 'accent2', lit: false, z0: front - 0.1, z1: front + 0.03 },
    block(from - 0.02, from + 0.14, high - 0.23, high + 0.05, front - 0.1, front + 0.045, 'white'),
  ];
}

const plane = (w: number, h: number, m: THREE.Material): THREE.Mesh => { const g = new THREE.PlaneGeometry(w, h); planeUVs(g, w, h); const o = new THREE.Mesh(g, m); o.receiveShadow = true; return o; };

function room(g: THREE.Group, p: MadePlace): void {
  const wall = SURFACE[p.wall] ? paint('wood', { base: hexOf(PAINTS, p.wall), seed: 43, grime: 0.12 }) : painted(hexOf(PAINTS, p.wall));
  const back = plane(ROOM.half * 2, HIGH, wall);
  back.position.set(0, HIGH / 2, ROOM.wall);
  const long = NEAR - ROOM.wall;
  for (const s of [-1, 1]) { const side = plane(long, HIGH, wall); side.position.set(s * ROOM.half, HIGH / 2, ROOM.wall + long / 2); side.rotation.y = -s * (Math.PI / 2); g.add(side); }
  const roof = plane(ROOM.half * 2, long, painted(mix(hexOf(PAINTS, p.wall), '#2a1c18', 0.45)));
  roof.position.set(0, HIGH, ROOM.wall + long / 2);
  roof.rotation.x = Math.PI / 2;
  const trim: Color = `#${mix(hexOf(PAINTS, p.wall), '#2a1c18', 0.5).slice(1)}`;
  g.add(back, roof, solidGroup([block(-ROOM.half, ROOM.half, 0, 0.14, ROOM.wall, ROOM.wall + 0.03, trim), block(-ROOM.half, -ROOM.half + 0.03, 0, 0.14, ROOM.wall, NEAR, trim), block(ROOM.half - 0.03, ROOM.half, 0, 0.14, ROOM.wall, NEAR, trim)]));
}

/** What goes on past the edge of the drawing outside: a street of plain houses, or trees. */
function beyond(g: THREE.Group, p: MadePlace): void {
  const list: Solid[] = [];
  const green = p.floor === 'grass';
  for (let i = 0; i < 14; i++) {
    const [x, z] = [(i - 6.5) * 3.6, -8 - (i % 3) * 3.5];
    if (green) {
      const h = 2.6 + (i % 4) * 0.5;
      list.push(block(x - 0.12, x + 0.12, 0, h * 0.5, z, z + 0.24, 'woodD'), { p: Array.from({ length: 26 }, (_, k) => { const a = (k / 26) * Math.PI * 2; const r = 1 + 0.12 * Math.sin(a * 5 + i); return [x + Math.cos(a) * r, h * 0.8 + Math.sin(a) * r * 1.1] as const; }), c: i % 2 ? 'leaf' : 'leafD', lit: false, z0: z - 0.5, z1: z + 0.7 });
    } else {
      const h = 4 + ((i * 7) % 5) * 0.9;
      list.push(block(x - 1.7, x + 1.7, 0, h, z - 2, z, (['build', 'build2', 'build3'] as const)[i % 3]!), block(x - 1.8, x + 1.8, h, h + 0.2, z - 2.1, z + 0.1, 'trim'));
      for (let r = 0; r < Math.floor(h / 1.5); r++) for (const u of [-0.95, 0, 0.95]) list.push({ ...block(x + u - 0.28, x + u + 0.28, 0.7 + r * 1.4, 1.5 + r * 1.4, z, z + 0.03, (i + r) % 3 ? 'dark' : 'glow'), lit: (i + r) % 3 === 0 });
    }
  }
  g.add(solidGroup(list));
}

export function madePlace(ctx: Ctx, set: SetDef, windowTex: (kind: 'night' | 'morning', seed?: number) => THREE.Texture): SignBoard | null {
  const p = set.made!;
  const place = set.place as Place;
  const at = new THREE.Vector3(set.at, 0, 0);
  const g = new THREE.Group();
  g.position.copy(at);
  ctx.root.add(g);
  const ground = p.outdoor ? plane(120, 120, paint(GROUND[p.floor], { base: hexOf(PAINTS, p.floor), seed: 45, grime: 0 })) : plane(ROOM.half * 2, NEAR - ROOM.wall, p.floor === 'floor2' ? tiled(hexOf(PAINTS, p.floor)) : paint(p.floor === 'road' ? 'concrete' : GROUND[p.floor], { base: hexOf(PAINTS, p.floor), seed: 45, grime: 0 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.z = p.outdoor ? 0 : (ROOM.wall + NEAR) / 2;
  g.add(ground);
  if (p.outdoor) beyond(g, p); else room(g, p);
  const wall = solidGroup(p.back.flat());
  wall.position.z = ROOM.wall;
  g.add(wall);
  for (const m of p.mats) { const o = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(m.p.map(([x, z]) => new THREE.Vector2(x, -z)))), stuff(m.c, false)); o.rotation.x = -Math.PI / 2; o.position.y = 0.012; o.receiveShadow = true; g.add(o); }
  for (const t of p.things) { const o = solidGroup(t.solids); o.position.set(...t.at); g.add(o); }
  if (p.desk) g.add(solidGroup(deskOf(p.desk)));
  if (p.people === 'lie') g.add(solidGroup(bedOf()));
  p.windows.forEach((w, i) => {
    const [night, day] = [windowTex('night', 11 + i), windowTex('morning', 11 + i)];
    const mat = new THREE.MeshBasicMaterial({ map: night });
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(w.w, w.h), mat);
    glass.position.set(w.x, w.y, ROOM.wall + 0.012);
    ctx.windows.push({ place, mat, night, day });
    const [x0, x1, y0, y1, z] = [w.x - w.w / 2, w.x + w.w / 2, w.y - w.h / 2, w.y + w.h / 2, ROOM.wall];
    g.add(glass, solidGroup([block(x0 - 0.06, x0, y0, y1, z, z + 0.06, 'trim'), block(x1, x1 + 0.06, y0, y1, z, z + 0.06, 'trim'), block(x0 - 0.06, x1 + 0.06, y1, y1 + 0.06, z, z + 0.06, 'trim'), block(x0 - 0.1, x1 + 0.1, y0 - 0.06, y0, z, z + 0.12, 'trim'), block(w.x - 0.018, w.x + 0.018, y0, y1, z, z + 0.04, 'trim'), block(x0, x1, w.y - 0.018, w.y + 0.018, z, z + 0.035, 'trim')]));
  });
  const lamps = p.lamps.length ? p.lamps : p.outdoor ? [] : [[0, 2.4, ROOM.wall + 0.7] as const];
  for (const [x, y, z] of lamps) ctx.light(place, '#ffb466', 5 / Math.sqrt(lamps.length), new THREE.Vector3(x, Math.min(HIGH - 0.4, y), z).add(at), 9);
  if (!p.outdoor) ctx.light(place, '#ffc890', p.people === 'lie' ? 2.5 : 8, new THREE.Vector3(0.6, 2.9, 2.2).add(at), 10);
  const b = p.board;
  if (!b) return null;
  const sign = solidGroup([block(b.x - b.w / 2 - 0.05, b.x + b.w / 2 + 0.05, b.y - b.h / 2 - 0.05, b.y + b.h / 2 + 0.05, b.z - 0.05, b.z - 0.005, 'boardEdge')]);
  g.add(sign);
  const board = textBoard(sign, 'slate', b.w, b.h, b.x, b.y, b.z);
  // a shot with nothing to write has no board: an empty one looks like a mistake
  return { ...board, set: (words) => { sign.visible = words !== null; board.set(words); } };
}
