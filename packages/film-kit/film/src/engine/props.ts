// Props that most films need, ready to hold: a phone with a drawn screen, a book that opens, crockery, a chair, a lamp, soft dust.
import * as THREE from 'three';
import { canvasTexture } from './paint';
import { PEOPLE } from './people';
import { box, mesh, std, V } from './set';
import { clamp01, rng } from './util';

export type C2 = CanvasRenderingContext2D;
export const INK = PEOPLE.ink;
/** handwriting, and a bookish serif, for pages and screens */
export const HAND = "'Bradley Hand', 'Noteworthy', 'Marker Felt', cursive";
export const SERIF = "'Iowan Old Style', Georgia, serif";

/** A picture that changes: set(k) draws it again only when k is another number. */
export function liveTex(W: number, H: number, draw: (c: C2, s: number) => void) {
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d')!, tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 12;
  let last = NaN;
  const set = (s: number) => { if (s === last) return; last = s; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W, H); draw(c, s); tex.needsUpdate = true; };
  set(0);
  return { tex, set };
}

/** A book: it opens flat, faces +y, its text upright seen from +z. Half a spread is PW x PH metres. */
const PW = 0.3, PH = 0.42;
export function paper(c: C2, W: number, H: number, lines = true, base = '#fdf3da') {
  c.fillStyle = base; c.fillRect(0, 0, W, H);
  const r = rng(5);
  c.fillStyle = 'rgba(150,110,60,0.10)';
  for (let i = 0; i < 40; i++) { c.beginPath(); c.arc(r() * W, r() * H, 4 + r() * 26, 0, 7); c.fill(); }
  if (!lines) return;
  c.strokeStyle = 'rgba(70,110,170,0.4)'; c.lineWidth = 3;
  for (let y = H * 0.16; y < H * 0.95; y += H * 0.09) { c.beginPath(); c.moveTo(W * 0.06, y); c.lineTo(W * 0.95, y); c.stroke(); }
  c.strokeStyle = 'rgba(210,70,70,0.45)'; c.beginPath(); c.moveTo(W * 0.13, 0); c.lineTo(W * 0.13, H); c.stroke();
}
export const pen = (c: C2, s: string, x: number, y: number, size: number, col = '#22305e') => { c.font = `700 ${size}px ${HAND}`; c.fillStyle = col; c.strokeStyle = col; c.lineWidth = size * 0.035; c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.fillText(s, x, y); c.strokeText(s, x, y); };
export { lines } from '../core/text';
export class Book {
  readonly g = new THREE.Group();
  private L = new THREE.Group();
  private R = new THREE.Group();
  readonly flip = new THREE.Group();
  /** the front cover's picture */
  cover!: THREE.Mesh;
  constructor(parent: THREE.Object3D, cover: string, left: THREE.Texture, right: THREE.Texture, title = '', flipTex?: THREE.Texture) {
    parent.add(this.g);
    this.g.add(this.L, this.R, this.flip);
    const cm = std(cover, 0.6), pm = std('#f4e6c4', 0.9);
    [this.L, this.R].forEach((h, i) => {
      const s = i ? 1 : -1;
      box(PW + 0.02, 0.016, PH + 0.03, cm, h, s * (PW / 2 + 0.008), -0.03, 0);
      box(PW, 0.022, PH, pm, h, s * PW / 2, -0.012, 0);
      const p = mesh(new THREE.PlaneGeometry(PW, PH), new THREE.MeshStandardMaterial({ map: i ? right : left, roughness: 0.95 }), h, s * PW / 2, 0.004, 0, false);
      p.rotation.x = -Math.PI / 2;
    });
    if (title) { // the front cover: under the left half, seen when the book is shut
      const t = mesh(new THREE.PlaneGeometry(PW * 0.86, PH * 0.86), new THREE.MeshStandardMaterial({ roughness: 0.7, map: canvasTexture(344, 482, (c) => { c.fillStyle = cover; c.fillRect(0, 0, 344, 482); c.strokeStyle = '#f0c860'; c.lineWidth = 9; c.strokeRect(16, 16, 312, 450); c.fillStyle = '#fbeecb'; c.beginPath(); c.roundRect(48, 120, 248, 120, 12); c.fill(); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = INK; c.font = `700 74px ${HAND}`; c.fillText('Diary', 172, 184); }) }), this.L, -PW / 2, -0.0395, 0, false);
      t.rotation.set(Math.PI / 2, 0, 0); t.scale.x = 1; t.rotation.z = Math.PI;
      t.rotation.order = 'YXZ'; this.cover = t;
    }
    const fm = new THREE.MeshStandardMaterial({ map: flipTex ?? left, roughness: 0.95, side: THREE.DoubleSide });
    const f = mesh(new THREE.PlaneGeometry(PW * 0.985, PH * 0.985, 14, 1), fm, this.flip, 0, 0, 0);
    f.rotation.x = -Math.PI / 2;
    f.geometry.translate(PW / 2, 0, 0);
    this.flip.visible = false;
  }
  /** shut (or nearly), held by its middle: its own origin is on the spine */
  mid(c: THREE.Vector3, rot: [number, number, number], s = 1, open = 0) { this.set(V((-PW / 2) * s, 0, 0).applyEuler(new THREE.Euler(...rot)).add(c), rot, s, open); }
  /** open: 0 shut to 1 flat. turn: a page going over from the right (0) to the left (1), or -1 for none */
  set(p: THREE.Vector3, rot: [number, number, number], s = 1, open = 1, turn = -1) {
    this.g.visible = true;
    this.g.position.copy(p); this.g.rotation.set(rot[0], rot[1], rot[2]); this.g.scale.setScalar(s);
    this.L.rotation.z = -(1 - open) * (Math.PI * 0.985); // the left half folds over onto the right one
    this.flip.visible = turn >= 0 && turn < 0.995;
    if (this.flip.visible) {
      this.flip.rotation.z = Math.PI * turn; this.flip.position.y = 0.008;
      const pl = this.flip.children[0] as THREE.Mesh, a = pl.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < a.count; i++) { const u = a.getX(i) / PW; a.setZ(i, 0.07 * Math.sin(Math.PI * u) * Math.sin(Math.PI * turn)); }
      a.needsUpdate = true; pl.geometry.computeVertexNormals();
    }
  }
}

/** what a phone's screen is drawn on, in pixels */
export const SCR = { w: 540, h: 1040 };
/** A phone, 0.18 x 0.34 m, facing +z. draw(c, k) draws its screen for the state k given to set(). */
export class Phone {
  readonly g = new THREE.Group();
  readonly scr: ReturnType<typeof liveTex>;
  constructor(parent: THREE.Object3D, readonly draw: (c: C2, s: number) => void, case_ = '#2f3a48') {
    parent.add(this.g);
    const s = new THREE.Shape(), w = 0.092, h = 0.17, r = 0.022;
    s.moveTo(-w + r, -h); s.lineTo(w - r, -h); s.quadraticCurveTo(w, -h, w, -h + r); s.lineTo(w, h - r); s.quadraticCurveTo(w, h, w - r, h); s.lineTo(-w + r, h); s.quadraticCurveTo(-w, h, -w, h - r); s.lineTo(-w, -h + r); s.quadraticCurveTo(-w, -h, -w + r, -h);
    const geo = new THREE.ExtrudeGeometry(s, { depth: 0.02, bevelEnabled: false }); geo.translate(0, 0, -0.02);
    mesh(geo, std(case_, 0.85), this.g);
    this.scr = liveTex(SCR.w, SCR.h, draw);
    mesh(new THREE.PlaneGeometry(0.164, 0.316), new THREE.MeshBasicMaterial({ map: this.scr.tex, color: new THREE.Color(0.8, 0.8, 0.8) }), this.g, 0, 0, 0.006, false);
    mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.008, 18), std('#0c0c12', 0.2, 0.4), this.g, 0.05, 0.12, -0.023).rotation.x = Math.PI / 2;
  }
  set(p: THREE.Vector3, rot: [number, number, number], s = 1, screen = 0) { this.g.visible = true; this.g.position.copy(p); this.g.rotation.set(rot[0], rot[1], rot[2]); this.g.scale.setScalar(s); this.scr.set(screen); }
}

export function plate(parent: THREE.Object3D, x: number, y: number, z: number, r = 0.15, col = '#fbf6ea', rim = '#3a7ab0') {
  const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g);
  mesh(new THREE.LatheGeometry([[0, 0.006], [r * 0.62, 0.006], [r, 0.03], [r, 0.036], [r * 0.6, 0.014], [0, 0.014]].map(([a, b]) => new THREE.Vector2(a, b)), 36), std(col, 0.4), g);
  mesh(new THREE.TorusGeometry(r * 0.98, 0.007, 8, 40), std(rim, 0.4), g, 0, 0.035, 0).rotation.x = Math.PI / 2;
  return g;
}

/** a fork: the hand at its origin, the tines up +y */
export function fork(parent: THREE.Object3D, col = '#dfe4ea') {
  const g = new THREE.Group(); parent.add(g);
  const m = std(col, 0.3, 0.6);
  box(0.017, 0.2, 0.012, m, g, 0, 0.04, 0); box(0.06, 0.02, 0.012, m, g, 0, 0.145, 0);
  for (const x of [-0.024, 0, 0.024]) box(0.01, 0.07, 0.01, m, g, x, 0.185, 0);
  return g;
}

/** its seat is 0.46 m up; sit someone at z + 0.05 or more, in front of the back */
export function chair(parent: THREE.Object3D, x: number, z: number, col: string, tall = 1.2, ry = 0) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; parent.add(g);
  const m = std(col, 0.55);
  box(0.5, 0.05, 0.46, m, g, 0, 0.46, 0.05);
  for (const s of [-1, 1]) { box(0.05, tall, 0.05, m, g, s * 0.25, tall / 2, -0.18); box(0.05, 0.46, 0.05, m, g, s * 0.22, 0.23, 0.24); }
  box(0.5, 0.15, 0.04, m, g, 0, tall - 0.07, -0.18); box(0.46, 0.06, 0.035, m, g, 0, 0.68, -0.18);
  for (const s of [-0.13, 0, 0.13]) box(0.035, tall - 0.75, 0.03, m, g, s, 0.68 + (tall - 0.75) / 2, -0.18);
  return g;
}

export function mug(parent: THREE.Object3D, x: number, y: number, z: number, col = '#e8643a', s = 1) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.scale.setScalar(s); parent.add(g);
  const m = std(col, 0.4); m.side = THREE.DoubleSide;
  mesh(new THREE.CylinderGeometry(0.05, 0.045, 0.11, 24, 1, true), m, g, 0, 0.055, 0); mesh(new THREE.CircleGeometry(0.047, 24), std('#7a4420', 0.3), g, 0, 0.092, 0).rotation.x = -Math.PI / 2;
  mesh(new THREE.TorusGeometry(0.032, 0.009, 8, 18), m, g, 0.06, 0.055, 0);
  return g;
}

/** a table lamp: a warm shade, its lit bulb */
export function tableLamp(parent: THREE.Object3D, x: number, y: number, z: number, s = 1, col = '#2f6f6a') {
  const g = new THREE.Group(); g.position.set(x, y, z); g.scale.setScalar(s); parent.add(g);
  mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.03, 24), std(col, 0.4), g, 0, 0.015, 0); mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.3, 10), std('#d8a848', 0.3, 0.6), g, 0, 0.17, 0); mesh(new THREE.SphereGeometry(0.055, 18, 12), std(col, 0.4), g, 0, 0.1, 0);
  const shade = new THREE.MeshStandardMaterial({ color: '#f6d9a0', emissive: '#ffb860', emissiveIntensity: 0.55, side: THREE.DoubleSide });
  mesh(new THREE.CylinderGeometry(0.1, 0.17, 0.2, 28, 1, true), shade, g, 0, 0.4, 0, false);
  return { g, shade };
}

/** Dust or steam: soft see-through puffs that thin out. Keep them behind faces and hands. */
export class Puffs {
  private p: { m: THREE.Sprite; d: THREE.Vector3; r: number; t0: number; rot: number }[] = [];
  constructor(parent: THREE.Object3D, n: number, seed: number, col = '#ab9470') {
    const q = rng(seed);
    const tex = canvasTexture(256, 256, (c) => { // a ragged cloud: many faint blurred dabs
      c.clearRect(0, 0, 256, 256);
      for (let i = 0; i < 46; i++) { const a = q() * 7, d = 62 * Math.sqrt(q()), r = 22 + 34 * q(), x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d * 0.8, g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(255,255,255,0.15)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 256, 256); }
    });
    for (let i = 0; i < n; i++) {
      const side = i % 2 ? 1 : -1, m = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: col, transparent: true, depthWrite: false, opacity: 0 }));
      m.layers.set(1); m.visible = false; m.frustumCulled = false; parent.add(m);
      this.p.push({ m, d: V(side * (0.35 + 0.9 * q()), -0.1 + 0.6 * q(), -0.05 + 0.35 * q()), r: 0.16 + 0.2 * q(), t0: 0.12 * q(), rot: q() * 6 });
    }
  }
  hide() { for (const q of this.p) q.m.visible = false; }
  /** age: seconds since the burst; wide: how far it spreads */
  set(at: THREE.Vector3, age: number, life = 0.9, wide = 0.6, k = 0.5) {
    for (const q of this.p) {
      const u = clamp01((age - q.t0) / life); q.m.visible = u > 0 && u < 1; if (!q.m.visible) continue;
      const e = 1 - (1 - u) ** 3; q.m.position.copy(at).addScaledVector(q.d, wide * (0.15 + e)); q.m.position.y += 0.08 * u;
      q.m.scale.setScalar(q.r * (0.5 + 1.1 * e)); q.m.material.rotation = q.rot + 0.5 * u; q.m.material.opacity = k * Math.min(1, u * 9) * (1 - u) ** 1.4;
    }
  }
}
