// The octopus shoe short: its own props. A basketball shoe (loft, soles with suction cups), an octopus whose arms are tubes
// recomputed every frame (suckers as instances), the straw sandal, a trophy, a hoop, a ball, a painted crowd.
import * as THREE from 'three';
import { canvasTexture } from '../../engine/paint';
import { rng } from '../../engine/util';
import { box, mesh, std, text, V } from './kit';
import { cutout, INK } from './props';

type C2 = CanvasRenderingContext2D;
const tab = (k: [number, number][], u: number) => {
  for (let i = 1; i < k.length; i++) if (u <= k[i][0]) { const [a, b] = [k[i - 1], k[i]]; const f = (u - a[0]) / (b[0] - a[0]); return a[1] + (b[1] - a[1]) * (f * f * (3 - 2 * f) * 0.5 + f * 0.5); }
  return k[k.length - 1][1];
};
// ---------------------------------------------------------------- the shoe: 0.30 m long at s = 1, toe to +z, sole on y = 0
const L = 0.3;
const wAt = (u: number) => tab([[0, 0], [0.03, 0.022], [0.12, 0.037], [0.4, 0.037], [0.7, 0.05], [0.88, 0.044], [0.96, 0.028], [1, 0]], u);
const hAt = (u: number) => tab([[0, 0.12], [0.03, 0.155], [0.3, 0.155], [0.42, 0.118], [0.58, 0.085], [0.78, 0.064], [0.92, 0.05], [1, 0.004]], u);
const SOLE = 0.03;
function upperGeo(vc: boolean) {
  const nu = 44, nv = 20;
  const pos: number[] = [], col: number[] = [], ix: number[] = [];
  for (let i = 0; i <= nu; i++) {
    const u = i / nu, w = wAt(u), h = hAt(u);
    for (let j = 0; j <= nv; j++) {
      const a = (j / nv) * Math.PI;
      const y = h * Math.pow(Math.sin(a), 0.5);
      const c = Math.cos(a);
      pos.push(w * Math.sign(c) * Math.pow(Math.abs(c), 0.7) * (1 - 0.18 * (y / 0.155)), SOLE + y, (u - 0.5) * L);
      const toe = u > 0.84 || (u < 0.07 && y < 0.09);
      const k = vc && toe ? [0.72, 0.28, 0.2] : [1, 1, 1];
      col.push(...k);
    }
  }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; ix.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  if (vc) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(ix);
  g.computeVertexNormals();
  return g;
}
function soleGeo(k: number, h: number) {
  const s = new THREE.Shape();
  const n = 30;
  for (let i = 0; i <= n; i++) s.lineTo(wAt(i / n) * k, -(i / n - 0.5) * L * 1.04);
  for (let i = n; i >= 0; i--) s.lineTo(-wAt(i / n) * k, -(i / n - 0.5) * L * 1.04);
  const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, steps: 1 });
  g.rotateX(-Math.PI / 2);
  return g;
}
/** a small cup: the rim out along +y, hollow in the middle */
export function cupGeo() {
  const g = new THREE.LatheGeometry([[0, 0.12], [0.35, 0.16], [0.62, 0.42], [0.8, 0.62], [0.96, 0.55], [1, 0.3], [0.9, 0]].map(([a, b]) => new THREE.Vector2(a, b)), 18);
  const p = g.attributes.position;
  const c: number[] = [];
  for (let i = 0; i < p.count; i++) { const r = Math.hypot(p.getX(i), p.getZ(i)); const k = r < 0.6 ? 0.42 : 1; c.push(k, k, k); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  return g;
}
let UP: THREE.BufferGeometry, UPV: THREE.BufferGeometry, SO: THREE.BufferGeometry, FOX: THREE.BufferGeometry, CUP: THREE.BufferGeometry;
const geos = () => { UP ??= upperGeo(false); UPV ??= upperGeo(true); SO ??= soleGeo(1.13, SOLE); FOX ??= soleGeo(1.17, 0.008); CUP ??= cupGeo(); };
export interface ShoeO { col?: string; sole?: string; fox?: string; cups?: number; lace?: string }
/** cups: how far the suction cups stand out under the sole (0 none, 1 deep) */
export function shoe(parent: THREE.Object3D, x: number, y: number, z: number, s = 1, ry = 0, o: ShoeO = {}) {
  geos();
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = ry;
  g.scale.setScalar(s);
  parent.add(g);
  mesh(UPV, new THREE.MeshStandardMaterial({ color: o.col ?? '#efe0bc', vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }), g);
  mesh(SO, std(o.sole ?? '#c86a44', 0.6), g);
  mesh(FOX, std(o.fox ?? '#fff3d8', 0.6), g, 0, 0.012, 0, false);
  // the opening, a rolled collar, an ankle patch, laces
  const hole = mesh(new THREE.CircleGeometry(1, 24), std('#2a1c1a', 0.95), g, 0, SOLE + 0.1595, -0.102, false);
  hole.rotation.x = -Math.PI / 2;
  hole.scale.set(0.024, 0.036, 1);
  const col = mesh(new THREE.TorusGeometry(1, 0.2, 8, 28), std('#c8402e', 0.7), g, 0, SOLE + 0.156, -0.102, false);
  col.rotation.x = Math.PI / 2;
  col.scale.set(0.026, 0.039, 0.028);
  for (const k of [-1, 1]) { const p = mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.006, 20), std('#c8402e', 0.6), g, k * 0.0345, SOLE + 0.105, -0.095, false); p.rotation.z = Math.PI / 2 + k * 0.12; }
  const lm = std(o.lace ?? '#fffaf0', 0.8);
  for (let i = 0; i < 6; i++) { const u = 0.36 + i * 0.062; const b = mesh(new THREE.CapsuleGeometry(0.0042, wAt(u) * 0.95, 3, 6), lm, g, 0, SOLE + hAt(u) + 0.002, (u - 0.5) * L, false); b.rotation.z = Math.PI / 2; }
  const d = o.cups ?? 0;
  if (d > 0) {
    const pts: THREE.Matrix4[] = [];
    const q = new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), Math.PI);
    for (let r = 0; r < 9; r++) {
      const u = 0.09 + r * 0.102, w = wAt(u) * 1.1;
      const n = w > 0.045 ? 4 : w > 0.034 ? 3 : 2;
      for (let i = 0; i < n; i++) pts.push(new THREE.Matrix4().compose(V(((i + 0.5) / n - 0.5) * 2 * w * 0.9, 0.001, (u - 0.5) * L), q, V(0.0125, 0.03 * d, 0.0125)));
    }
    const im = new THREE.InstancedMesh(CUP, new THREE.MeshStandardMaterial({ color: '#f0a070', vertexColors: true, roughness: 0.5, side: THREE.DoubleSide }), pts.length);
    pts.forEach((m, i) => im.setMatrixAt(i, m));
    im.castShadow = true;
    im.frustumCulled = false;
    g.add(im);
  }
  return g;
}
/** many shoes on shelves */
export function shoeRow(parent: THREE.Object3D, l: { p: THREE.Vector3; ry: number; c: string }[], s = 1) {
  geos();
  const m = new THREE.Matrix4();
  for (const [geo, mat, tint] of [[UP, new THREE.MeshStandardMaterial({ roughness: 0.8, side: THREE.DoubleSide }), true], [SO, std('#fff6e4', 0.6), false], [new THREE.SphereGeometry(1, 12, 6).scale(0.026, 0.006, 0.036).translate(0, SOLE + 0.156, -0.1), std('#2a1c1a', 0.9), false], [new THREE.BoxGeometry(0.05, 0.012, 0.07).rotateX(0.62).translate(0, SOLE + 0.106, -0.01), std('#ffffff', 0.8), false]] as [THREE.BufferGeometry, THREE.Material, boolean][]) {
    const im = new THREE.InstancedMesh(geo, mat, l.length);
    l.forEach((q, i) => {
      m.compose(q.p, new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), q.ry), V(s, s, s));
      im.setMatrixAt(i, m);
      if (tint) im.setColorAt(i, new THREE.Color(q.c));
    });
    im.castShadow = im.receiveShadow = true;
    im.frustumCulled = false;
    parent.add(im);
  }
}

// ---------------------------------------------------------------- an octopus arm: a tube on a curve, suckers on its underside
const RINGS = 30, SEG = 12;
export class Arm {
  readonly mesh: THREE.Mesh;
  readonly cups: THREE.InstancedMesh;
  private pos: THREE.BufferAttribute;
  private nor: THREE.BufferAttribute;
  constructor(parent: THREE.Object3D, skin: THREE.Material, cup: THREE.Material, readonly n = 13) {
    geos();
    const g = new THREE.BufferGeometry();
    this.pos = new THREE.BufferAttribute(new Float32Array((RINGS + 1) * (SEG + 1) * 3), 3);
    this.nor = new THREE.BufferAttribute(new Float32Array((RINGS + 1) * (SEG + 1) * 3), 3);
    const ix: number[] = [];
    for (let i = 0; i < RINGS; i++) for (let j = 0; j < SEG; j++) { const a = i * (SEG + 1) + j, b = a + SEG + 1; ix.push(a, a + 1, b, b, a + 1, b + 1); }
    g.setAttribute('position', this.pos);
    g.setAttribute('normal', this.nor);
    g.setIndex(ix);
    this.mesh = mesh(g, skin, parent);
    this.mesh.frustumCulled = false;
    this.cups = new THREE.InstancedMesh(CUP, cup, n * 2);
    this.cups.frustumCulled = false;
    this.cups.castShadow = true;
    parent.add(this.cups);
  }
  /** pts: the curve's points; r0 to r1: its thickness; under: which way the suckers face */
  set(pts: THREE.Vector3[], r0: number, r1: number, under: THREE.Vector3) {
    const c = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    const P = V(0, 0, 0), T = V(0, 0, 0), U = V(0, 0, 0), S = V(0, 0, 0), D = V(0, 0, 0);
    const frame = (u: number) => { c.getPoint(u, P); c.getTangent(u, T); U.copy(under).addScaledVector(T, -under.dot(T)).normalize(); S.copy(T).cross(U).normalize(); };
    const rad = (u: number) => (r0 + (r1 - r0) * Math.pow(u, 0.8)) * (u > 0.96 ? Math.sqrt(Math.max(0, 1 - ((u - 0.96) / 0.04) ** 2)) : u < 0.08 ? Math.sqrt(Math.max(0, 1 - ((0.08 - u) / 0.08) ** 2)) : 1);
    for (let i = 0; i <= RINGS; i++) {
      const u = i / RINGS;
      frame(u);
      const r = rad(u);
      for (let j = 0; j <= SEG; j++) {
        const a = (j / SEG) * Math.PI * 2;
        D.copy(U).multiplyScalar(Math.cos(a)).addScaledVector(S, Math.sin(a));
        const k = i * (SEG + 1) + j;
        this.pos.setXYZ(k, P.x + D.x * r, P.y + D.y * r, P.z + D.z * r);
        this.nor.setXYZ(k, D.x, D.y, D.z);
      }
    }
    this.pos.needsUpdate = this.nor.needsUpdate = true;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion();
    for (let i = 0; i < this.n; i++) {
      const u = 0.12 + (i / this.n) * 0.82;
      frame(u);
      const r = rad(u);
      for (const s of [-1, 1]) {
        D.copy(U).multiplyScalar(0.86).addScaledVector(S, s * 0.5).normalize();
        q.setFromUnitVectors(V(0, 1, 0), D);
        m.compose(P.clone().addScaledVector(D, r * 0.93), q, V(r * 0.4, r * 0.4, r * 0.4));
        this.cups.setMatrixAt(i * 2 + (s > 0 ? 1 : 0), m);
      }
    }
    this.cups.instanceMatrix.needsUpdate = true;
  }
}
const spots = (base: string, spot: string) => canvasTexture(512, 512, (c) => {
  c.fillStyle = base; c.fillRect(0, 0, 512, 512);
  const r = rng(8);
  c.fillStyle = spot;
  for (let i = 0; i < 46; i++) { c.beginPath(); c.arc(r() * 512, r() * 300, 5 + r() * 15, 0, 7); c.fill(); }
});
const skinM = () => new THREE.MeshPhysicalMaterial({ color: '#dc5540', roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.4 });
const cupM = () => new THREE.MeshStandardMaterial({ color: '#ffd9c8', vertexColors: true, roughness: 0.55, side: THREE.DoubleSide });

/** the octopus: about 1.7 m tall and 2 m wide, a shoe on every arm. Facing +z. */
export class Octopus {
  readonly g = new THREE.Group();
  private head = new THREE.Group();
  private arms: Arm[] = [];
  private shoes: THREE.Group[] = [];
  private pupils: THREE.Mesh[] = [];
  private lids: THREE.Mesh[] = [];
  constructor(parent: THREE.Object3D, cols: string[]) {
    parent.add(this.g);
    this.g.add(this.head);
    const skin = skinM(), cup = cupM();
    const hm = new THREE.MeshPhysicalMaterial({ map: spots('#dc5540', '#f07a5c'), roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.4 });
    const prof = [[0, 0], [0.2, 0.0], [0.27, 0.07], [0.29, 0.17], [0.33, 0.33], [0.4, 0.52], [0.41, 0.7], [0.35, 0.87], [0.22, 0.98], [0.1, 1.02], [0, 1.03]].map(([r, h]) => new THREE.Vector2(r, h));
    mesh(new THREE.LatheGeometry(new THREE.SplineCurve(prof).getPoints(40), 40), hm, this.head);
    const white = std('#ffffff', 0.35), black = std('#141016', 0.3);
    for (const s of [-1, 1]) {
      const e = mesh(new THREE.SphereGeometry(0.115, 24, 18), white, this.head, s * 0.135, 0.36, 0.262);
      e.scale.set(1, 1.15, 0.7);
      this.pupils.push(mesh(new THREE.SphereGeometry(0.052, 18, 12), black, this.head, s * 0.135, 0.36, 0.33, false));
      const lid = mesh(new THREE.SphereGeometry(0.124, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.36), skin, this.head, s * 0.135, 0.364, 0.262, false);
      lid.scale.set(1, 1.15, 0.72);
      this.lids.push(lid);
    }
    const smile = mesh(new THREE.TorusGeometry(0.075, 0.013, 8, 20, Math.PI), black, this.head, 0, 0.215, 0.292, false);
    smile.rotation.z = Math.PI;
    for (let i = 0; i < 8; i++) {
      this.arms.push(new Arm(this.g, skin, cup));
      this.shoes.push(shoe(this.g, 0, 0, 0, 1.35, 0, { col: cols[i % cols.length], sole: '#fff3dc', fox: '#c8402e', cups: 0.8 }));
    }
  }
  /** raise: how far the two front arms wave their shoes; look: pupils -1..1 */
  set(p: THREE.Vector3, t: number, o: { raise?: number; look?: number; s?: number; step?: number; blink?: boolean } = {}) {
    this.g.visible = true;
    this.g.position.copy(p);
    this.g.scale.setScalar(o.s ?? 1);
    const raise = o.raise ?? 1, bob = 0.03 * Math.sin(t * 5);
    this.head.position.set(0, 0.62 + bob, 0);
    this.head.rotation.set(0.04 * Math.sin(t * 2.5), 0.12 * Math.sin(t * 1.3), 0.06 * Math.sin(t * 2.5 + 1));
    this.head.scale.set(1 - bob * 0.8, 1 + bob * 1.2, 1 - bob * 0.8);
    this.pupils.forEach((m, i) => { m.position.x = (i ? 0.135 : -0.135) + 0.035 * (o.look ?? 0); m.visible = !o.blink; });
    this.lids.forEach((m) => { m.rotation.x = o.blink ? 1.0 : 0.05; });
    for (let i = 0; i < 8; i++) {
      const up = i < 2;
      const s = i % 2 ? 1 : -1;
      const sh = this.shoes[i];
      if (up) {
        const w = Math.sin(t * 4.2 + (i ? 1.5 : 0));
        const tip = V(s * (0.74 + 0.05 * w), 1.18 + 0.32 * raise + 0.08 * w, 0.34);
        const pts = [V(s * 0.16, 0.68 + bob, 0.1), V(s * 0.42, 0.52 + bob, 0.26), V(s * 0.72, 0.72, 0.36), V(s * (0.82 + 0.03 * w), 0.98, 0.36), tip];
        this.arms[i].set(pts, 0.105, 0.05, V(-s * 0.35, 0, 1));
        // worn on the tip like a glove: the opening towards the arm, the sole turned to the viewer
        const T = tip.clone().sub(pts[3]).normalize();
        const back = V(0, 0.25, 1).addScaledVector(T, -V(0, 0.25, 1).dot(T)).normalize();
        const yAx = T.clone().multiplyScalar(-0.55).addScaledVector(back, -0.83).normalize();
        const zAx = T.clone().addScaledVector(yAx, -T.dot(yAx)).normalize();
        sh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(yAx.clone().cross(zAx), yAx, zAx));
        sh.position.copy(tip).sub(V(0, 0.12, -0.12).applyQuaternion(sh.quaternion));
      } else {
        const a = [0, 0, -0.42, 0.42, -1.2, 1.2, -2.1, 2.1][i];
        const R = 0.7 + 0.06 * (i % 3);
        const st = o.step ? Math.max(0, Math.sin(t * 7 + i * 2.1)) * 0.12 * o.step : 0;
        const dx = Math.sin(a), dz = Math.cos(a) * 0.8;
        const f = V(dx * R, st, dz * R);
        sh.position.copy(f);
        sh.rotation.set(0, a, 0);
        const heel = V(0, 0.15, -0.137).applyQuaternion(sh.quaternion).add(f);
        this.arms[i].set([V(dx * 0.14, 0.72 + bob, dz * 0.14), V(dx * 0.36, 0.68 + bob, dz * 0.36), V(dx * 0.56, 0.56 + bob * 0.5 + st, dz * 0.56), heel.clone().add(V(0, 0.18, 0)), heel], 0.11, 0.042, V(-dx, -0.4, -dz));
      }
    }
  }
}

/** a slice of octopus arm in 3D chopsticks, suckers to the lens (the insert) */
export function bite(parent: THREE.Object3D) {
  const g = new THREE.Group();
  parent.add(g);
  const cm = cupM(); cm.color.set('#e0a08c');
  const arm = new Arm(g, skinM(), cm, 10);
  const wood = std('#9a4a2a', 0.5);
  for (const k of [-1, 1]) {
    const a = V(0.23 + k * 0.012, -0.34, 0.1), b = V(0.0 + k * 0.036, 0.055, 0.0);
    const o = mesh(new THREE.CylinderGeometry(0.0065, 0.011, a.distanceTo(b), 10), wood, g);
    o.position.copy(a.clone().add(b).multiplyScalar(0.5));
    o.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize());
  }
  return {
    g,
    set: (t: number) => {
      const w = 0.018 * Math.sin(t * 3);
      arm.set([V(-0.17, -0.05 + w, 0.01), V(-0.1, 0.03, 0.0), V(0, 0.055, 0.0), V(0.1, 0.03, 0.0), V(0.165, -0.045 - w, 0.02), V(0.145, -0.1 - w, 0.03)], 0.062, 0.026, V(0, 0.1, 1));
      g.rotation.y = 0.12 * Math.sin(t * 1.4);
    },
  };
}

// ---------------------------------------------------------------- the straw sandal, as a cut-out in a thought cloud
export function drawSandal(c: C2, W: number, H: number) {
  c.lineJoin = c.lineCap = 'round';
  c.fillStyle = '#ffffff'; c.strokeStyle = INK; c.lineWidth = W * 0.022;
  const cloud = () => { c.beginPath(); for (let i = 0; i < 11; i++) { const a = (i / 11) * Math.PI * 2; c.moveTo(W / 2 + Math.cos(a) * W * 0.33 + W * 0.13, H * 0.5 + Math.sin(a) * H * 0.31); c.arc(W / 2 + Math.cos(a) * W * 0.33, H * 0.5 + Math.sin(a) * H * 0.31, W * 0.13, 0, 7); } };
  cloud(); c.stroke(); cloud(); c.fill(); c.beginPath(); c.ellipse(W / 2, H / 2, W * 0.36, H * 0.34, 0, 0, 7); c.fill();
  c.save();
  c.translate(W / 2, H * 0.46); c.rotate(0.5); c.scale(W / 400, W / 400);
  const sole = () => { c.beginPath(); c.moveTo(0, -122); c.bezierCurveTo(64, -122, 62, -40, 50, 10); c.bezierCurveTo(42, 60, 58, 118, 0, 120); c.bezierCurveTo(-58, 118, -42, 60, -50, 10); c.bezierCurveTo(-62, -40, -64, -122, 0, -122); };
  sole(); c.fillStyle = '#e2b659'; c.fill(); c.save(); sole(); c.clip();
  c.strokeStyle = '#a87a2c'; c.lineWidth = 5;
  for (let y = -120; y < 125; y += 15) { c.beginPath(); for (let x = -64; x <= 64; x += 16) c.lineTo(x, y + ((x / 16) % 2 ? 5 : -5)); c.stroke(); }
  c.restore(); sole(); c.lineWidth = 11; c.strokeStyle = INK; c.stroke();
  for (const [w, k] of [[24, INK], [13, '#c8402e']] as [number, string][]) { c.lineWidth = w; c.strokeStyle = k; c.beginPath(); c.moveTo(0, -78); c.quadraticCurveTo(14, -30, 46, 22); c.moveTo(0, -78); c.quadraticCurveTo(-14, -30, -46, 22); c.stroke(); }
  c.restore();
  text(c, 'STRAW SANDAL', W / 2, H * 0.8, H * 0.085, INK, W * 0.52);
}
/** the shoe he imagines: suction cups under it */
export function drawIdea(c: C2, W: number, H: number) {
  c.lineJoin = c.lineCap = 'round';
  c.fillStyle = '#ffffff'; c.strokeStyle = INK; c.lineWidth = W * 0.022;
  const cloud = () => { c.beginPath(); for (let i = 0; i < 11; i++) { const a = (i / 11) * Math.PI * 2; const x = W / 2 + Math.cos(a) * W * 0.33, y = H * 0.5 + Math.sin(a) * H * 0.31; c.moveTo(x + W * 0.13, y); c.arc(x, y, W * 0.13, 0, 7); } };
  cloud(); c.stroke(); cloud(); c.fill(); c.beginPath(); c.ellipse(W / 2, H / 2, W * 0.36, H * 0.34, 0, 0, 7); c.fill();
  c.save(); c.translate(W * 0.47, H * 0.55); c.scale(W / 260, W / 260);
  c.beginPath(); c.moveTo(-50, -74); c.lineTo(-6, -74); c.quadraticCurveTo(0, -40, 36, -30); c.quadraticCurveTo(74, -24, 72, 6); c.lineTo(-54, 6); c.closePath();
  c.fillStyle = '#f0e2c0'; c.fill(); c.lineWidth = 7; c.strokeStyle = INK; c.stroke();
  c.fillStyle = '#c8402e'; c.beginPath(); c.arc(-29, -46, 11, 0, 7); c.fill();
  c.fillStyle = '#b8543a'; c.beginPath(); c.roundRect(-60, 0, 138, 15, 6); c.fill(); c.stroke();
  for (let i = 0; i < 7; i++) { c.beginPath(); c.moveTo(-54 + i * 19, 15); c.lineTo(-50 + i * 19, 15); c.quadraticCurveTo(-48 + i * 19, 22, -56 + i * 19, 31); c.lineTo(-38 + i * 19, 31); c.quadraticCurveTo(-42 + i * 19, 22, -43 + i * 19, 15); c.closePath(); c.fillStyle = '#f0906a'; c.fill(); c.lineWidth = 5; c.stroke(); }
  c.restore();
}
export const bubble = (parent: THREE.Object3D, w: number, draw: (c: C2, W: number, H: number) => void, x: number, y: number, z: number) => cutout(parent, w, w * 0.98, draw, x, y, z, 0.78, 520);

// ---------------------------------------------------------------- the court's furniture
export function ballMat() {
  return new THREE.MeshStandardMaterial({ roughness: 0.75, map: canvasTexture(512, 256, (c) => {
    c.fillStyle = '#d9702a'; c.fillRect(0, 0, 512, 256);
    c.fillStyle = 'rgba(120,50,10,0.35)'; for (let i = 0; i < 1500; i++) c.fillRect((i * 97) % 512, (i * 53) % 256, 2, 2);
    c.strokeStyle = '#1c1210'; c.lineWidth = 7;
    c.beginPath(); c.moveTo(0, 128); c.lineTo(512, 128); for (const x of [0, 128, 256, 384, 512]) { c.moveTo(x, 0); c.lineTo(x, 256); } c.stroke();
  }) });
}
export function hoop(parent: THREE.Object3D, x: number, z: number) {
  const pole = std('#3a4a6a', 0.5, 0.3);
  mesh(new THREE.CylinderGeometry(0.07, 0.09, 3.2, 12), pole, parent, x, 1.6, z - 0.7);
  box(0.08, 0.08, 0.75, pole, parent, x, 3.1, z - 0.36);
  mesh(new THREE.PlaneGeometry(1.5, 1.0), new THREE.MeshStandardMaterial({ roughness: 0.6, map: canvasTexture(600, 400, (c) => { c.fillStyle = '#f8f2e4'; c.fillRect(0, 0, 600, 400); c.strokeStyle = '#c8302a'; c.lineWidth = 26; c.strokeRect(0, 0, 600, 400); c.lineWidth = 16; c.strokeRect(200, 170, 200, 160); }) }), parent, x, 3.25, z + 0.03);
  box(1.54, 1.04, 0.04, std('#7a4a2a', 0.7), parent, x, 3.25, z);
  const rim = mesh(new THREE.TorusGeometry(0.23, 0.018, 8, 32), std('#e0502a', 0.4, 0.3), parent, x, 2.92, z + 0.32);
  rim.rotation.x = Math.PI / 2;
  const net = std('#f4f0e6', 0.8);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; for (const d of [0.26, -0.26]) { const o = mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.4, 4), net, parent, x + Math.cos(a + d / 2) * 0.19, 2.73, z + 0.32 + Math.sin(a + d / 2) * 0.19, false); o.rotation.set(Math.sin(a) * 0.2, 0, -Math.cos(a) * 0.2 + d * 0.3); } }
}
export function trophy(parent: THREE.Object3D, x: number, y: number, z: number, s = 1) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.scale.setScalar(s); parent.add(g);
  const gold = std('#f0b428', 0.25, 0.55, '#7a4a08', 0.35);
  box(0.24, 0.12, 0.24, std('#4a2a1a', 0.6), g, 0, 0.06, 0);
  const pr = [[0.09, 0], [0.09, 0.02], [0.03, 0.06], [0.025, 0.14], [0.07, 0.19], [0.14, 0.28], [0.165, 0.42], [0.17, 0.46], [0.15, 0.46], [0.13, 0.34], [0, 0.24]].map(([r, h]) => new THREE.Vector2(r, h));
  const m = mesh(new THREE.LatheGeometry(pr, 32), gold, g, 0, 0.12, 0); (m.material as THREE.Material).side = THREE.DoubleSide;
  for (const k of [-1, 1]) { const h = mesh(new THREE.TorusGeometry(0.085, 0.015, 8, 20, Math.PI * 1.1), gold, g, k * 0.16, 0.46, 0); h.rotation.z = k > 0 ? -Math.PI * 0.55 : Math.PI * 0.45; }
  mesh(new THREE.SphereGeometry(0.125, 24, 18), ballMat(), g, 0, 0.62, 0);
  return g;
}
/** two rows of cheering people painted on one card (hard-edged) */
export function crowdCard(parent: THREE.Object3D, w: number, seed: number, x: number, y: number, z: number) {
  return cutout(parent, w, 1.15, (c, W, H) => {
    const r = rng(seed);
    const coats = ['#3a5a8a', '#8a3a3a', '#4a6a4a', '#c8903a', '#6a4a7a', '#d8c8a0', '#3a3a4a'];
    c.lineJoin = 'round'; c.strokeStyle = INK;
    for (const row of [0, 1]) {
      const s = H * 0.17, step = s * 2.35;
      for (let px = s * (row ? 1.3 : 2.4); px < W - s; px += step) {
        const py = H * (row ? 0.56 : 0.24) + (r() - 0.5) * s * 0.3, q = s * (0.88 + r() * 0.24);
        c.lineWidth = s * 0.13;
        c.fillStyle = coats[Math.floor(r() * 7)];
        c.beginPath(); c.roundRect(px - q * 0.78, py + q * 0.8, q * 1.56, H, q * 0.4); c.fill(); c.stroke();
        c.fillStyle = '#fbf9f4'; c.beginPath(); c.ellipse(px, py, q * (0.92 + r() * 0.2), q * (0.9 + r() * 0.18), 0, 0, 7); c.fill(); c.stroke();
        const hr = ['#1a1210', '#2a1a14', '#4a4a50'][Math.floor(r() * 3)];
        c.fillStyle = hr; c.beginPath(); c.arc(px, py - q * 0.12, q * 0.99, Math.PI * 1.08, Math.PI * 1.92); c.quadraticCurveTo(px, py - q * (0.3 + r() * 0.4), px - q * 0.94, py - q * 0.36); c.fill(); c.stroke();
        c.fillStyle = INK; for (const k of [-1, 1]) { c.beginPath(); c.ellipse(px + k * q * 0.27, py + q * 0.06, q * 0.08, q * 0.13, 0, 0, 7); c.fill(); }
        c.lineWidth = s * 0.08; c.beginPath(); c.arc(px, py + q * 0.3, q * 0.22, 0.2, Math.PI - 0.2); c.stroke();
      }
    }
  }, x, y, z, 0.6, 330);
}
