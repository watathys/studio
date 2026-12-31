// Paper as a thing: cut out of card with a white core, printed on one side with the pen, folded along a line. Sizes are in
// centimetres of the book: a page is 12 wide, a house about 4 high, a person 1.4.
import * as THREE from 'three';
import { hash1, rng } from '../core/util';
import { rect, type C2, type P } from '../flat/pen';

export const PAPER = { cream: '#fbf0d9', white: '#fffaf0', red: '#e4573d', coral: '#f58a6b', mustard: '#f2b33d', butter: '#ffdf8e', leaf: '#5da06a', moss: '#2f7360', mint: '#a8d8bd', sky: '#a9d8e6', blue: '#3e8fb8', navy: '#26406f', ink: '#26324f', plum: '#7a4a72', pink: '#f6b8b4', brown: '#a8703f', sand: '#ecd3a0', grey: '#a7b0b8' } as const;
/** pixels of print a centimetre */
const DPI = 120, MOST = 1500;
/** a print: draw in pixels, x right, y down; u is the pixels a centimetre */
export type Print = (c: C2, w: number, h: number, u: number) => void;

let grainMap: THREE.CanvasTexture | null = null;
/** the tooth of thick paper, as a bump */
function grain(): THREE.CanvasTexture {
  if (grainMap) return grainMap; const S = 512, cv = document.createElement('canvas'); cv.width = cv.height = S; const c = cv.getContext('2d')!, r = rng(5); c.fillStyle = '#808080'; c.fillRect(0, 0, S, S);
  for (let i = 0; i < 5200; i++) { const x = r() * S, y = r() * S, a = r() * 6.28, l = 4 + r() * 22; c.strokeStyle = r() > 0.5 ? 'rgba(255,255,255,0.13)' : 'rgba(0,0,0,0.13)'; c.lineWidth = 0.8 + r(); for (const dx of [0, S, -S]) { c.beginPath(); c.moveTo(x + dx, y); c.quadraticCurveTo(x + dx + Math.cos(a) * l * 0.5 + 3, y + Math.sin(a) * l * 0.5, x + dx + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); } }
  grainMap = new THREE.CanvasTexture(cv); grainMap.wrapS = grainMap.wrapT = THREE.RepeatWrapping; return grainMap;
}
const plain = new Map<string, THREE.MeshStandardMaterial>();
export function card(color: string, bump = 5): THREE.MeshStandardMaterial { const k = `${color}${bump}`; if (!plain.has(k)) plain.set(k, new THREE.MeshStandardMaterial({ color, roughness: 0.96, metalness: 0, bumpMap: grain(), bumpScale: bump, side: THREE.DoubleSide })); return plain.get(k)!; }
export function printed(w: number, h: number, paper: string, draw: Print, shine?: Print): THREE.MeshStandardMaterial {
  const u = Math.min(DPI, MOST / Math.max(w, h)), cv = document.createElement('canvas'); cv.width = Math.max(4, Math.round(w * u)); cv.height = Math.max(4, Math.round(h * u)); const c = cv.getContext('2d')!; c.fillStyle = paper; c.fillRect(0, 0, cv.width, cv.height); draw(c, cv.width, cv.height, u);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; const b = grain().clone(); b.repeat.set(w / 4, h / 4); b.needsUpdate = true;
  const m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.96, metalness: 0, bumpMap: b, bumpScale: 5, side: THREE.DoubleSide });
  if (shine) { const dark = document.createElement('canvas'); dark.width = cv.width; dark.height = cv.height; const d = dark.getContext('2d')!; d.fillStyle = '#000'; d.fillRect(0, 0, cv.width, cv.height); shine(d, cv.width, cv.height, u); const e = new THREE.CanvasTexture(dark); e.colorSpace = THREE.SRGBColorSpace; m.emissiveMap = e; m.emissive = new THREE.Color('#ffffff'); m.emissiveIntensity = 1.5; }
  return m;
}

export interface Cut { paper?: string; print?: Print; /** what gives light of itself, on black: lit windows, a lamp, a screen */ shine?: Print; /** centimetres thick */ thick?: number; /** folded along the line x = fold, each side bent back by `bend` radians */ fold?: number; bend?: number; edge?: string }
const half = (pts: readonly P[], x: number, keep: number): P[] => { const out: P[] = []; pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length], a = (p[0] - x) * keep >= 0, b = (q[0] - x) * keep >= 0; if (a) out.push(p); if (a !== b) { const k = (x - p[0]) / (q[0] - p[0]); out.push([x, p[1] + (q[1] - p[1]) * k]); } }); return out; };
/** A piece cut out of card. pts in centimetres, x right, y UP. It stands in the x-y plane and looks towards us (z). */
export function cut(pts: readonly P[], o: Cut = {}): THREE.Group {
  const { paper = PAPER.cream, thick = 0.05, fold, bend = 0.35, edge = '#fffdf6' } = o, xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0 || 1, h = Math.max(...ys) - y0 || 1;
  const face = o.print ? printed(w, h, paper, o.print, o.shine) : card(paper), g = new THREE.Group(), parts = fold === undefined ? [{ p: pts, s: 0 }] : [-1, 1].map((s) => ({ p: half(pts, fold, s), s }));
  for (const { p, s } of parts) {
    if (p.length < 3) continue; const geo = new THREE.ExtrudeGeometry(new THREE.Shape(p.map((v) => new THREE.Vector2(v[0], v[1]))), { depth: thick, bevelEnabled: false }), a = geo.attributes.position, uv = geo.attributes.uv;
    for (let i = 0; i < a.count; i++) { uv.setXY(i, (a.getX(i) - x0) / w, (a.getY(i) - y0) / h); if (s) { const d = Math.abs(a.getX(i) - fold!); a.setZ(i, a.getZ(i) - d * Math.sin(bend)); a.setX(i, fold! + s * d * Math.cos(bend)); } }
    geo.computeVertexNormals(); const m = new THREE.Mesh(geo, [face, card(edge, 0)]); m.castShadow = m.receiveShadow = true; g.add(m);
  }
  return g;
}
/** the same piece, glued a little in front of another one */
export const glue = (on: THREE.Object3D, piece: THREE.Object3D, x = 0, y = 0, z = 0.06): THREE.Object3D => { piece.position.set(x, y, z); on.add(piece); return piece; };
export interface Faces { shine?: Print; front?: Print; side?: Print; top?: string; paper?: string; sidePaper?: string }
/** a folded box that stands on the page: w wide, h high, d deep */
export function box(w: number, h: number, d: number, o: Faces = {}): THREE.Group {
  const g = new THREE.Group(), p = o.paper ?? PAPER.cream, f = cut(rect(-w / 2, 0, w, h), { paper: p, print: o.front, shine: o.shine }); f.position.z = d / 2 - 0.05; g.add(f); const b = cut(rect(-w / 2, 0, w, h), { paper: p }); b.position.z = -d / 2; g.add(b);
  for (const s of [-1, 1]) { const m = cut(rect(-d / 2, 0, d, h), { paper: o.sidePaper ?? p, print: o.side }); m.rotation.y = (s * Math.PI) / 2; m.position.x = s * (w / 2 - 0.02); g.add(m); }
  const t = cut(rect(-w / 2, -d / 2, w, d), { paper: o.top ?? p }); t.rotation.x = -Math.PI / 2; t.position.y = h - 0.05; g.add(t); return g;
}
/** a fan of paper folded into a round: suns, wheels, flowers. It looks towards us */
export function rosette(r: number, color: string, o: { folds?: number; deep?: number; heart?: string; second?: string } = {}): THREE.Group {
  const n = (o.folds ?? 22) * 2, deep = o.deep ?? r * 0.13, pos: number[] = [], g = new THREE.Group(); const two = [color, o.second ?? color];
  for (const c of [0, 1]) { pos.length = 0; for (let i = c; i < n; i += 2) { const a = (i / n) * 6.2832, b = ((i + 1) / n) * 6.2832, z = (k: number) => (k % 2 ? deep : 0), R = (k: number) => r * (k % 2 ? 1 : 0.95); pos.push(0, 0, deep * 0.4, Math.cos(a) * R(i), Math.sin(a) * R(i), z(i), Math.cos(b) * R(i + 1), Math.sin(b) * R(i + 1), z(i + 1)); } const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute([...pos], 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(pos.filter((_, i) => i % 3 !== 2).map((v) => v / 4), 2)); geo.computeVertexNormals(); const m = new THREE.Mesh(geo, card(two[c])); m.castShadow = m.receiveShadow = true; g.add(m); }
  if (o.heart) glue(g, cut(Array.from({ length: 40 }, (_, i) => [Math.cos(i * 0.157) * r * 0.42, Math.sin(i * 0.157) * r * 0.42] as P), { paper: o.heart }), 0, 0, deep + 0.03); return g;
}
/** a sheet rolled into a tube, or a cone when r1 is 0; pleats fold it like a fan */
export function roll(r0: number, r1: number, h: number, color: string, o: { pleats?: number; print?: Print } = {}): THREE.Mesh {
  const n = o.pleats ? o.pleats * 2 : 40, geo = new THREE.CylinderGeometry(r1, r0, h, n, 1, true), a = geo.attributes.position; if (o.pleats) for (let i = 0; i < a.count; i++) if ((i % (n + 1)) % 2) { a.setX(i, a.getX(i) * 0.82); a.setZ(i, a.getZ(i) * 0.82); }
  const flat = o.pleats ? geo.toNonIndexed() : geo; flat.computeVertexNormals(); const m = new THREE.Mesh(flat, o.print ? printed(r0 * 6.283, h, color, o.print) : card(color)); m.castShadow = m.receiveShadow = true; m.position.y = h / 2; return m;
}
export const thread = (x: number, y0: number, y1: number, z: number, color = '#fff6e2'): THREE.Mesh => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, y1 - y0, 5), card(color, 0)); m.position.set(x, (y0 + y1) / 2, z); m.castShadow = true; return m; };
export const oval = (r: number, ry = r, n = 40): P[] => Array.from({ length: n }, (_, i) => [Math.cos((i / n) * 6.2832) * r, Math.sin((i / n) * 6.2832) * ry] as P);
/** scalloped edge: the top of clouds, bushes, waves. From x0 to x1 at height y, with a flat foot at y0 */
export const scallop = (x0: number, x1: number, y: (k: number) => number, y0: number, bumps: number, r = 0.4): P[] => { const top: P[] = []; for (let i = 0; i < bumps; i++) for (let q = 0; q <= 8; q++) { const k = (i + q / 8) / bumps; top.push([x0 + (x1 - x0) * k, y(k) + Math.sqrt(Math.max(0, 1 - (q / 4 - 1) ** 2)) * r * (0.8 + 0.4 * hash1(i))]); } return [[x0, y0], ...top, [x1, y0]]; };
export const place = <T extends THREE.Object3D>(o: T, x: number, y: number, z: number, turn = 0): T => { o.position.set(x, y, z); o.rotation.y = turn; return o; };
