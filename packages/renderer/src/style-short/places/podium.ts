// Modern places for style-short, from the Podium kit (~/Documents/animation templates/style-short/podium-kit, built on
// kelano86/style-short, MIT). Each is built once and spread out along x (fog hides each from the others); only the
// places a video uses are built. Story-specific signs, names and numbers are gone: a place's main board or screen shows
// the shot's `sign` text instead (board.ts). Units are metres, y up; each set faces +z (the camera looks towards -z).
//   tire    a small tire shop at night, lamp-lit: counter, card reader, a phone, a board on the back wall, tire racks
//   street  a small-town main street at night: brick shop fronts, string lights, lamp posts, mountains, a car lot
//   attic   an attic office: rafters, a round window (moon or morning), folding table, laptops, a whiteboard
//   apt     a bedroom at night: desk, laptop, bed, a calendar, a poster
//   office  a panelled office: books, a big desk, a city window, a wall clock
//   vc      a glass boardroom over a night city: long table, a wall screen
//   stage   a stage: a big screen, a banner, rows of seats
//   hq      a company lobby: a wall of letters, a tower of cash, a screen
import * as THREE from 'three';
import { boxUVs, canvasTexture, paint, planeUVs } from '../engine/paint';
import { rng } from '../engine/util';
import { textBoard, type BoardKind, type SignBoard } from './board';
import { PLACE_X, type MadeId, type PlaceId, type SetDef } from '../sets';
import { madePlace } from './made';

const R = rng(2014);
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

export type Place = PlaceId | MadeId;
export const ORIGIN: Record<PlaceId, THREE.Vector3> = Object.fromEntries((Object.keys(PLACE_X) as PlaceId[]).map((p) => [p, V(PLACE_X[p], 0, 0)])) as Record<PlaceId, THREE.Vector3>;
export const O = (p: PlaceId, x: number, y: number, z: number) => ORIGIN[p].clone().add(V(x, y, z));

// ---------------------------------------------------------------- spots the shots use
export const SPOT = {
  // tire shop: the counter runs along x at z -1; the owner behind it, the customer side towards +z
  owner: O('tire', 0.55, 0, -1.8),
  karen: O('tire', -0.35, 0, -0.2),
  payer: O('tire', 0.75, 0, -0.25),
  phone: O('tire', 1.05, 1.03, -0.78), // the hero phone, lying on the counter, screen up
  reader: O('tire', -0.95, 1.0, -0.85),
  board: O('tire', -1.45, 2.4, -3.45),
  toaster: O('tire', 1.75, 1.0, -3.1),
  manager: O('tire', -3.3, 1.05, -3.45),
  queue: (i: number) => O('tire', 0.95 + i * 0.1, 0, 0.55 + i * 0.95),
  // street: the road runs along z; left fronts at x -6.5 (facing +x), right fronts at x +6.5 (facing -x)
  bike: O('street', 6.5, 0, 2.5), // the bike shop's front (right side)
  attWin: O('street', 6.45, 7.0, 2.5), // its round attic window
  tireFront: O('street', -6.5, 0, 7.0),
  dental: O('street', -6.5, 0, 0.5),
  lot: O('street', -8.5, 0, -7.5),
  // attic
  eric: O('attic', -1.15, 0, -2.45),
  dennis: O('attic', 0.15, 0, -2.5),
  wb: O('attic', 1.15, 1.4, -3.1),
  stairs: O('attic', 2.2, 0, 1.6),
  atWin: O('attic', 0, 2.0, -4.45),
  // apartment
  ericApt: O('apt', 0.35, 0, -1.35),
  bulb: O('apt', 0.35, 2.28, -1.35),
  // office
  mentor: O('office', 0.0, 0, -2.35),
  // vc
  vcScreen: O('vc', -3.84, 2.1, -0.3),
  // stage
  stageA: O('stage', -0.7, 0.6, -3.6),
  stageB: O('stage', 0.55, 0.6, -3.6),
  // hq
  cash: O('hq', 0, 0, -2.6),
};
export const MOON_DIR = V(0.35, 0.55, -0.76).normalize();

function mesh(g: THREE.BufferGeometry, m: THREE.Material | THREE.Material[], parent: THREE.Object3D, x = 0, y = 0, z = 0, shadow = true) {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  o.castShadow = shadow;
  o.receiveShadow = true;
  parent.add(o);
  return o;
}
function box(w: number, h: number, d: number, m: THREE.Material | THREE.Material[], parent: THREE.Object3D, x: number, y: number, z: number, shadow = true) {
  const g = new THREE.BoxGeometry(w, h, d);
  boxUVs(g, w, h, d, R);
  return mesh(g, m, parent, x, y, z, shadow);
}
const std = (color: string, rough = 0.8, metal = 0, emissive?: string, ei = 0) =>
  new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...(emissive ? { emissive, emissiveIntensity: ei } : {}) });
function floor(parent: THREE.Object3D, w: number, d: number, m: THREE.Material, x = 0, z = 0, y = 0) {
  const g = new THREE.PlaneGeometry(w, d);
  planeUVs(g, w, d);
  const f = mesh(g, m, parent, x, y, z, false);
  f.rotation.x = -Math.PI / 2;
  return f;
}

/** A self-lit sign (it reads in any light). depthWrite on, so depth of field treats it as where it is. */
function sign(w: number, h: number, draw: (c: CanvasRenderingContext2D, W: number, H: number) => void, parent: THREE.Object3D, x: number, y: number, z: number, ry = 0, px = 300, glow = 1) {
  const W = Math.round(w * px);
  const H = Math.round(h * px);
  const tex = canvasTexture(W, H, (c) => draw(c, W, H));
  const m = new THREE.MeshBasicMaterial({ map: tex, toneMapped: true, transparent: false, color: new THREE.Color(glow, glow, glow) });
  const o = mesh(new THREE.PlaneGeometry(w, h), m, parent, x, y, z, false);
  o.rotation.y = ry;
  return o;
}
/** Centered text that fits a width. */
function text(c: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, color: string, maxW: number, weight = 900, font = 'Inter') {
  c.fillStyle = color;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  let sz = size;
  c.font = `${weight} ${sz}px ${font}`;
  while (c.measureText(s).width > maxW && sz > 8) {
    sz -= 2;
    c.font = `${weight} ${sz}px ${font}`;
  }
  c.fillText(s, x, y);
}
function star(c: CanvasRenderingContext2D, cx: number, cy: number, r: number, fill: string) {
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.45 : r;
    c.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
  }
  c.closePath();
  c.fillStyle = fill;
  c.fill();
}
function stars(c: CanvasRenderingContext2D, x0: number, cy: number, r: number, rating: number, on = '#f2b630', off = '#5a5a66') {
  for (let i = 0; i < 5; i++) {
    const cx = x0 + i * r * 2.3;
    star(c, cx, cy, r, off);
    const f = Math.max(0, Math.min(1, rating - i));
    if (f > 0) {
      c.save();
      c.beginPath();
      c.rect(cx - r, cy - r, 2 * r * f, 2 * r);
      c.clip();
      star(c, cx, cy, r, on);
      c.restore();
    }
  }
}

// ---------------------------------------------------------------- shared props
let lanternTex: THREE.CanvasTexture | null = null;
function lanternGlassTex() {
  if (lanternTex) return lanternTex;
  lanternTex = canvasTexture(256, 128, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0, 'rgb(150,62,14)');
    g.addColorStop(0.55, 'rgb(214,118,34)');
    g.addColorStop(1, 'rgb(140,58,12)');
    c.fillStyle = g;
    c.fillRect(0, 0, 256, 128);
    for (let k = 0; k < 4; k++) {
      const x = 32 + k * 64;
      const r = c.createRadialGradient(x, 72, 2, x, 72, 36);
      r.addColorStop(0, 'rgba(255,214,120,0.95)');
      r.addColorStop(1, 'rgba(255,190,90,0)');
      c.fillStyle = r;
      c.fillRect(x - 40, 20, 80, 100);
    }
  }) as THREE.CanvasTexture;
  return lanternTex;
}
/** an iron lantern hanging on a chain from (x, y, z): amber glass (lit, it blooms) */
function ironLantern(parent: THREE.Object3D, x: number, y: number, z: number, chain = 0.5, s = 1) {
  const iron = std('#2b2522', 0.35, 0.7);
  const gm = new THREE.MeshBasicMaterial({ map: lanternGlassTex(), color: new THREE.Color(2.2, 2.0, 1.8) });
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.scale.setScalar(s);
  parent.add(g);
  mesh(new THREE.CylinderGeometry(0.008, 0.008, chain, 4), iron, g, 0, -chain / 2, 0, false);
  mesh(new THREE.ConeGeometry(0.15, 0.12, 12), iron, g, 0, -chain - 0.04, 0, false);
  mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.22, 12), gm, g, 0, -chain - 0.2, 0, false);
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
    box(0.018, 0.24, 0.018, iron, g, Math.cos(a) * 0.105, -chain - 0.2, Math.sin(a) * 0.105, false);
  }
  mesh(new THREE.CylinderGeometry(0.13, 0.11, 0.05, 12), iron, g, 0, -chain - 0.33, 0, false);
}
/** an industrial cone pendant with a glowing bulb */
function pendant(parent: THREE.Object3D, x: number, y: number, z: number, cord = 0.6, col = '#2a3a32') {
  const m = std(col, 0.45, 0.4);
  mesh(new THREE.CylinderGeometry(0.008, 0.008, cord, 4), std('#1a1a1a'), parent, x, y - cord / 2, z, false);
  const sh = mesh(new THREE.ConeGeometry(0.32, 0.26, 20, 1, true), m, parent, x, y - cord - 0.1, z, false);
  (sh.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
  mesh(new THREE.SphereGeometry(0.09, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 2.2, 1.6) }), parent, x, y - cord - 0.2, z, false);
}
/** a bare bulb on a cord */
function bareBulb(parent: THREE.Object3D, x: number, y: number, z: number, cord = 0.6) {
  mesh(new THREE.CylinderGeometry(0.006, 0.006, cord, 4), std('#1a1a1a'), parent, x, y - cord / 2, z, false);
  mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.06, 8), std('#3a3a3a', 0.5, 0.5), parent, x, y - cord - 0.03, z, false);
  mesh(new THREE.SphereGeometry(0.07, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.8, 2.3, 1.6) }), parent, x, y - cord - 0.11, z, false);
}
/** light shafts: additive slabs from a window along the light's travel */
export function shaftMaterial(col: string) {
  return new THREE.ShaderMaterial({
    uniforms: { uI: { value: 1 }, uCol: { value: new THREE.Color(col) }, uTime: { value: 0 } },
    vertexShader: /* glsl */ `varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vW = (modelMatrix * vec4(position,1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform float uI; uniform vec3 uCol; uniform float uTime; varying vec2 vUv; varying vec3 vW;
      void main(){
        float along = vUv.y;
        float across = abs(vUv.x - 0.5) * 2.0;
        float a = smoothstep(1.0, 0.6, across) * smoothstep(0.0, 0.5, along) * (0.55 + 0.45 * along);
        float n = 0.75 + 0.25 * sin(vW.x * 3.1 + vW.z * 2.3 + uTime * 0.6) * sin(vW.y * 4.0 - uTime * 0.4);
        gl_FragColor = vec4(uCol * a * n * uI * 0.16, 1.0);
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}
function shafts(parent: THREE.Object3D, center: THREE.Vector3, w: number, h: number, normal: THREE.Vector3, travel: THREE.Vector3, mat: THREE.ShaderMaterial, len = 6) {
  const out: THREE.Mesh[] = [];
  const into = travel.clone().normalize();
  for (const cross of [0, 1]) {
    const g = new THREE.PlaneGeometry(cross ? h : w, len);
    g.translate(0, -len / 2, 0);
    const m = new THREE.Mesh(g, mat);
    m.position.copy(center);
    const yAxis = into.clone().negate();
    const across = new THREE.Vector3(0, 1, 0).cross(normal).normalize();
    const xAxis = cross ? across.clone().cross(yAxis).normalize() : across.clone().addScaledVector(yAxis, -across.dot(yAxis)).normalize();
    const zAxis = xAxis.clone().cross(yAxis).normalize();
    m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis));
    m.layers.set(1);
    m.frustumCulled = false;
    parent.add(m);
    out.push(m);
  }
  return out;
}
/** a shelf's worth of colourful jars, cans and bottles */
function jars(parent: THREE.Object3D, x0: number, y: number, z: number, len: number, alongX = true, cols = ['#e8e2d0', '#7aa6c8', '#c8603a', '#e8c25a', '#6a9a6a', '#b85a6a', '#f2efe6', '#4a6a9a']) {
  let u = 0;
  while (u < len - 0.15) {
    const r = 0.05 + R() * 0.04;
    const h = 0.14 + R() * 0.14;
    const col = cols[Math.floor(R() * cols.length)];
    const px = alongX ? x0 + u + r : x0;
    const pz = alongX ? z : z + u + r;
    mesh(new THREE.CylinderGeometry(r, r, h, 12), std(col, 0.45, 0.2), parent, px, y + h / 2, pz);
    if (R() < 0.6) mesh(new THREE.CylinderGeometry(r * 1.01, r * 1.01, h * 0.4, 12), std('#f4ecd8', 0.8), parent, px, y + h * 0.5, pz);
    mesh(new THREE.CylinderGeometry(r * 0.4, r * 0.5, 0.05, 8), std('#2a2a2a', 0.5), parent, px, y + h + 0.025, pz);
    u += 2 * r + 0.03 + R() * 0.04;
  }
}
/** a shelf of books (coloured spines) */
function books(parent: THREE.Object3D, x0: number, y: number, z: number, len: number, alongX = true) {
  const cols = ['#7a2a2a', '#2a3a6a', '#3a5a3a', '#c8a050', '#5a3a2a', '#e8e0d0', '#2a2a2a', '#8a4a6a'];
  let u = 0;
  while (u < len - 0.05) {
    const t = 0.03 + R() * 0.04;
    const h = 0.22 + R() * 0.12;
    const px = alongX ? x0 + u + t / 2 : x0;
    const pz = alongX ? z : z + u + t / 2;
    const b = box(alongX ? t : 0.2, h, alongX ? 0.2 : t, std(cols[Math.floor(R() * cols.length)], 0.7), parent, px, y + h / 2, pz);
    if (R() < 0.12) b.rotation[alongX ? 'z' : 'x'] = 0.2;
    u += t + 0.004;
  }
}
/** a patterned rug */
function rug(parent: THREE.Object3D, x: number, z: number, w: number, d: number, seed: number, a = '#7a2a2a', b2 = '#2a3a6a') {
  const t = canvasTexture(512, 512, (c) => {
    c.fillStyle = a;
    c.fillRect(0, 0, 512, 512);
    c.strokeStyle = '#e8c25a';
    c.lineWidth = 14;
    c.strokeRect(24, 24, 464, 464);
    c.fillStyle = b2;
    c.fillRect(56, 56, 400, 400);
    for (let i = 0; i < 4; i++) {
      c.beginPath();
      c.moveTo(256, 96 + i * 30);
      c.lineTo(416 - i * 30, 256);
      c.lineTo(256, 416 - i * 30);
      c.lineTo(96 + i * 30, 256);
      c.closePath();
      c.strokeStyle = i % 2 ? '#c8603a' : '#e8c25a';
      c.lineWidth = 10;
      c.stroke();
    }
    c.fillStyle = 'rgba(0,0,0,0.12)';
    for (let i = 0; i < 1500; i++) c.fillRect((i * 37 + seed) % 512, (i * 91) % 512, 2, 2);
  });
  const m = mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ map: t, roughness: 0.95 }), parent, x, 0.015, z, false);
  m.rotation.x = -Math.PI / 2;
}
function pottedPlant(parent: THREE.Object3D, x: number, z: number, s = 1, y = 0) {
  mesh(new THREE.CylinderGeometry(0.16 * s, 0.12 * s, 0.3 * s, 14), std('#a8583a', 0.8), parent, x, y + 0.15 * s, z);
  const leaf = std('#3f7a3a', 0.7);
  for (let i = 0; i < 6; i++) {
    const b = mesh(new THREE.SphereGeometry(0.17 * s, 10, 8), leaf, parent, x + (R() - 0.5) * 0.25 * s, y + 0.42 * s + R() * 0.35 * s, z + (R() - 0.5) * 0.25 * s);
    b.scale.y = 1.25;
  }
}
const TIRE_GEO = new THREE.TorusGeometry(0.29, 0.11, 10, 24);
let tireMat: THREE.MeshStandardMaterial | null = null;
function tireM() {
  if (tireMat) return tireMat;
  const t = canvasTexture(256, 64, (c) => {
    c.fillStyle = '#222024';
    c.fillRect(0, 0, 256, 64);
    c.fillStyle = '#121014';
    for (let x = 0; x < 256; x += 10) c.fillRect(x, 0, 4, 64);
  }, [6, 1]);
  tireMat = new THREE.MeshStandardMaterial({ map: t, roughness: 0.85 });
  return tireMat;
}
/** tires as one instanced mesh; each entry: position + whether it stands (axis along x) or lies flat */
function tires(parent: THREE.Object3D, list: [number, number, number, 'stand' | 'flat' | 'standZ'][]) {
  const im = new THREE.InstancedMesh(TIRE_GEO, tireM(), list.length);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  list.forEach(([x, y, z, k], i) => {
    if (k === 'flat') q.setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0));
    else if (k === 'stand') q.setFromEuler(new THREE.Euler(0, Math.PI / 2, 0));
    else q.setFromEuler(new THREE.Euler(0, 0, 0));
    m.compose(V(x, y, z), q, V(1, 1, 1));
    im.setMatrixAt(i, m);
  });
  im.castShadow = true;
  im.receiveShadow = true;
  parent.add(im);
  // hubs (silver) in the stacks read as new wheels
  return im;
}
/** a simple cartoon car (faces +x) */
function car(parent: THREE.Object3D, x: number, z: number, ry: number, col: string, s = 1, y = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = ry;
  g.scale.setScalar(s);
  parent.add(g);
  const body = std(col, 0.35, 0.3);
  box(3.8, 0.7, 1.7, body, g, 0, 0.65, 0);
  const cab = box(2.0, 0.6, 1.5, body, g, -0.2, 1.28, 0);
  cab.scale.x = 0.95;
  const glass = std('#9ab4d8', 0.1, 0.6, '#2a3a5a', 0.4);
  box(1.9, 0.46, 1.52, glass, g, -0.2, 1.3, 0, false);
  for (const [dx, dz] of [[1.25, 0.8], [1.25, -0.8], [-1.25, 0.8], [-1.25, -0.8]]) {
    const w = mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.24, 18), std('#1a1a1c', 0.8), g, dx, 0.34, dz);
    w.rotation.x = Math.PI / 2;
    const hub = mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.26, 12), std('#c8ccd4', 0.3, 0.8), g, dx, 0.34, dz, false);
    hub.rotation.x = Math.PI / 2;
  }
  const lamp = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 2.0, 1.6) });
  for (const dz of [0.55, -0.55]) mesh(new THREE.SphereGeometry(0.1, 10, 8), lamp, g, 1.9, 0.75, dz, false);
  return g;
}
/** a string of warm bulbs hung between two points */
function bulbString(parent: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, n: number, sag: number, mat: THREE.Material) {
  const pts: THREE.Vector3[] = [];
  for (let k = 0; k <= 24; k++) pts.push(a.clone().lerp(b, k / 24).add(V(0, -sag * Math.sin((Math.PI * k) / 24), 0)));
  parent.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: '#1e1a1e' })));
  const geo = new THREE.SphereGeometry(0.07, 8, 6);
  const im = new THREE.InstancedMesh(geo, mat, n);
  const m = new THREE.Matrix4();
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    const p = a.clone().lerp(b, t).add(V(0, -sag * Math.sin(Math.PI * t) - 0.08, 0));
    m.makeTranslation(p.x, p.y, p.z);
    im.setMatrixAt(i, m);
  }
  parent.add(im);
}
/** a night-window picture: a blue sky, a moon, roofs (or a morning version) */
function windowTex(kind: 'night' | 'morning' | 'street' | 'city', seed = 1) {
  const r = rng(seed);
  return canvasTexture(512, 448, (c) => {
    if (kind === 'morning') {
      const gr = c.createLinearGradient(0, 0, 0, 448);
      gr.addColorStop(0, '#9fd0ee');
      gr.addColorStop(1, '#ffe2b0');
      c.fillStyle = gr;
      c.fillRect(0, 0, 512, 448);
      const sg = c.createRadialGradient(150, 300, 10, 150, 300, 220);
      sg.addColorStop(0, 'rgba(255,250,220,1)');
      sg.addColorStop(1, 'rgba(255,240,200,0)');
      c.fillStyle = sg;
      c.fillRect(0, 0, 512, 448);
      c.fillStyle = '#8a7a8a';
      for (let x = -40; x < 512; x += 120) {
        c.beginPath();
        c.moveTo(x, 448);
        c.lineTo(x + 70, 300 + r() * 40);
        c.lineTo(x + 160, 448);
        c.fill();
      }
      return;
    }
    const gr = c.createLinearGradient(0, 0, 0, 448);
    gr.addColorStop(0, '#16205a');
    gr.addColorStop(1, '#3a4a9e');
    c.fillStyle = gr;
    c.fillRect(0, 0, 512, 448);
    c.fillStyle = '#ffffff';
    for (let i = 0; i < 50; i++) c.fillRect(r() * 512, r() * 240, 2, 2);
    if (kind === 'night') {
      c.fillStyle = '#f4f0dc';
      c.beginPath();
      c.arc(360, 120, 44, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#20204a';
      for (let x = -40; x < 512; x += 120) {
        c.beginPath();
        c.moveTo(x, 448);
        c.lineTo(x + 70, 280 + r() * 50);
        c.lineTo(x + 160, 448);
        c.fill();
      }
      c.fillStyle = '#1a1830';
      for (let x = 0; x < 512; x += 64) c.fillRect(x, 380 + r() * 30, 54, 100);
      c.fillStyle = '#ffcf7a';
      for (let i = 0; i < 18; i++) c.fillRect(r() * 512, 395 + r() * 40, 7, 9);
    } else if (kind === 'street') {
      c.fillStyle = '#1a1830';
      c.fillRect(0, 250, 512, 200);
      c.fillStyle = '#ffcf7a';
      for (let i = 0; i < 26; i++) c.fillRect(r() * 512, 270 + r() * 70, 12, 16);
      const lg = c.createRadialGradient(130, 200, 4, 130, 200, 80);
      lg.addColorStop(0, 'rgba(255,220,150,1)');
      lg.addColorStop(1, 'rgba(255,200,120,0)');
      c.fillStyle = lg;
      c.fillRect(40, 110, 180, 180);
      c.fillStyle = '#121020';
      c.fillRect(126, 200, 8, 250);
      c.fillStyle = '#2a2a3a';
      c.beginPath();
      c.roundRect(250, 360, 200, 60, 18);
      c.fill();
      c.fillRect(290, 330, 110, 40);
    } else {
      // a night city: towers with lit windows, a bridge
      for (let i = 0; i < 26; i++) {
        const w = 26 + r() * 40;
        const h = 90 + r() * 230;
        const x = r() * 512;
        c.fillStyle = ['#1a1c3a', '#221f40', '#16183a'][i % 3];
        c.fillRect(x, 448 - h, w, h);
        c.fillStyle = '#ffd890';
        for (let y = 448 - h + 8; y < 440; y += 14) for (let xx = x + 4; xx < x + w - 4; xx += 9) if (r() < 0.45) c.fillRect(xx, y, 4, 6);
      }
      c.strokeStyle = '#c8603a';
      c.lineWidth = 6;
      for (const x of [300, 440]) {
        c.beginPath();
        c.moveTo(x, 448);
        c.lineTo(x, 250);
        c.stroke();
      }
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(220, 330);
      c.quadraticCurveTo(370, 400, 300, 250);
      c.moveTo(300, 250);
      c.quadraticCurveTo(370, 380, 440, 250);
      c.moveTo(440, 250);
      c.quadraticCurveTo(480, 320, 512, 330);
      c.stroke();
    }
  });
}

// ================================================================ the world
export interface World {
  lights: { place: Place; light: THREE.PointLight; base: number }[];
  glows: { place: Place; mat: THREE.MeshStandardMaterial | THREE.MeshBasicMaterial; base: number }[];
  /** windows that switch between night and morning (attic) */
  windows: { place: Place; mat: THREE.MeshBasicMaterial; night: THREE.Texture; day: THREE.Texture }[];
  shafts: { place: Place; mat: THREE.ShaderMaterial; meshes: THREE.Mesh[] }[];
  /** each built place's sign board, where a shot's sign text goes (none: the office) */
  boards: Partial<Record<Place, SignBoard>>;
}

/** The board each place writes a shot's sign on, for the style guide. */
export const BOARD_OF: Partial<Record<Place, BoardKind>> = { tire: 'slate', street: 'slate', attic: 'white', apt: 'poster', vc: 'screen', stage: 'screen', hq: 'letters' };

const BUILD: Record<PlaceId, (ctx: Ctx) => SignBoard | null> = {
  tire: tireShop,
  street,
  attic,
  apt: apartment,
  office,
  vc: vcRoom,
  stage,
  hq,
};

/** Builds the places in `only` (all of them when it is empty) into the scene. */
export function buildWorld(scene: THREE.Scene, only: ReadonlySet<Place> = new Set(), made: readonly SetDef[] = []): World {
  const root = new THREE.Group();
  scene.add(root);
  const lights: World['lights'] = [];
  const glows: World['glows'] = [];
  const windows: World['windows'] = [];
  const shaftList: World['shafts'] = [];
  const light = (place: Place, color: string, base: number, p: THREE.Vector3, dist = 0) => {
    const l = new THREE.PointLight(color, base, dist, 2);
    l.position.copy(p);
    scene.add(l);
    lights.push({ place, light: l, base });
    return l;
  };
  const glow = (place: Place, mat: THREE.MeshStandardMaterial | THREE.MeshBasicMaterial, base: number) => {
    glows.push({ place, mat, base });
    return mat;
  };
  const ctx: Ctx = { root, light, glow, windows, shafts: shaftList };
  const boards: World['boards'] = {};
  for (const place of Object.keys(BUILD) as PlaceId[]) {
    if (only.size && !only.has(place)) continue;
    const b = BUILD[place](ctx);
    if (b) boards[place] = b;
  }
  for (const s of made) {
    const b = madePlace(ctx, s, windowTex);
    if (b) boards[s.place] = b;
  }
  return { lights, glows, windows, shafts: shaftList, boards };
}

type LightFn = (place: Place, color: string, base: number, p: THREE.Vector3, dist?: number) => THREE.PointLight;
type GlowFn = (place: Place, mat: THREE.MeshStandardMaterial | THREE.MeshBasicMaterial, base: number) => THREE.MeshStandardMaterial | THREE.MeshBasicMaterial;
export interface Ctx { root: THREE.Object3D; light: LightFn; glow: GlowFn; windows: World['windows']; shafts: World['shafts'] }
function group(ctx: Ctx, p: PlaceId) {
  const g = new THREE.Group();
  g.position.copy(ORIGIN[p]);
  ctx.root.add(g);
  return g;
}

// ---------------------------------------------------------------- tire shop
function tireShop(ctx: Ctx): SignBoard {
  const g = group(ctx, 'tire');
  const P = (x: number, y: number, z: number) => V(x, y, z).add(ORIGIN.tire);
  floor(g, 10, 13, paint('tiles', { base: '#6a6660', seed: 201, grime: 0.15 }), 0, 1.5);
  rug(g, 1.2, 4.8, 1.6, 1.1, 7, '#2a3a2a', '#3a2a22');
  const brick = paint('brick', { base: '#8a4a3a', seed: 202, grime: 0.25 });
  const stone = paint('stone', { base: '#b8b4c4', seed: 203, grime: 0.3, scale: 0.75 });
  box(10, 3.9, 0.2, brick, g, 0, 1.95, -3.7);
  box(0.2, 3.9, 13, brick, g, -4.7, 1.95, 1.5);
  box(0.2, 3.9, 13, stone, g, 4.7, 1.95, 1.5);
  box(10, 3.9, 0.2, stone, g, 0, 1.95, 8.0);
  box(10, 0.2, 13, paint('boards', { base: '#3a2a20', seed: 204, grime: 0 }), g, 0, 3.95, 1.5);
  for (const z of [-2.5, 0, 2.5, 5]) box(10, 0.3, 0.22, std('#4a4a52', 0.5, 0.6), g, 0, 3.75, z);
  // the counter: wood front with a painted band, a dark top
  const wood = paint('wood', { base: '#8a6038', seed: 205, grime: 0.1 });
  box(3.6, 0.98, 0.7, wood, g, 0, 0.49, -1.0);
  box(3.8, 0.06, 0.82, std('#2a2226', 0.4), g, 0, 1.0, -1.0);
  sign(3.2, 0.3, (c, W, H) => {
    c.fillStyle = '#c8352a';
    c.fillRect(0, 0, W, H);
    text(c, 'TIRES  •  BRAKES  •  ALIGNMENT', W / 2, H / 2, H * 0.55, '#fbf2dc', W * 0.92);
  }, g, 0, 0.7, -0.64, 0, 220, 0.95);
  // register, papers, a bell, a coffee mug
  box(0.42, 0.22, 0.36, std('#3a3a40', 0.5, 0.3), g, 0.15, 1.14, -1.1);
  box(0.36, 0.22, 0.04, std('#1a2a3a', 0.3, 0, '#4a8ac8', 0.6), g, 0.15, 1.34, -1.2).rotation.x = -0.3;
  box(0.3, 0.02, 0.4, std('#f2efe6', 0.9), g, -0.45, 1.04, -1.05).rotation.y = 0.2;
  mesh(new THREE.SphereGeometry(0.07, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), std('#d4a040', 0.3, 0.8), g, -1.45, 1.03, -0.9);
  mesh(new THREE.CylinderGeometry(0.045, 0.04, 0.1, 14), std('#e8e2d6', 0.4), g, 1.55, 1.08, -1.15);
  // the card reader and a phone lying on the counter
  const rd = new THREE.Group();
  rd.position.copy(SPOT.reader).sub(ORIGIN.tire);
  rd.rotation.x = -0.5;
  g.add(rd);
  box(0.16, 0.05, 0.24, std('#22222a', 0.4), rd, 0, 0.06, 0);
  sign(0.13, 0.1, (c, W, H) => {
    c.fillStyle = '#1d4fa8';
    c.fillRect(0, 0, W, H);
    text(c, 'TAP', W / 2, H / 2, H * 0.36, '#ffffff', W * 0.86);
  }, rd, 0, 0.09, 0.02, 0, 900, 1.3).rotation.x = -Math.PI / 2;
  const ph = new THREE.Group();
  ph.position.copy(SPOT.phone).sub(ORIGIN.tire);
  ph.rotation.y = -0.25;
  g.add(ph);
  const phBody = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.012, 0.18), std('#16161c', 0.3, 0.5));
  phBody.castShadow = true;
  ph.add(phBody);
  // the back wall: the shop sign, the review board, the MANAGER door, shelves of oil, a poster
  sign(2.6, 0.55, (c, W, H) => {
    c.fillStyle = '#1d3f6a';
    c.fillRect(0, 0, W, H);
    c.strokeStyle = '#f2c230';
    c.lineWidth = 10;
    c.strokeRect(8, 8, W - 16, H - 16);
    text(c, 'TIRES & AUTO', W / 2, H / 2, H * 0.48, '#fbf2dc', W * 0.88);
  }, g, 1.0, 3.15, -3.58, 0, 220, 1.05);
  box(1.56, 1.06, 0.04, std('#8a6038', 0.7), g, SPOT.board.x - ORIGIN.tire.x, SPOT.board.y, SPOT.board.z + 0.1);
  const board = textBoard(g, 'slate', 1.5, 1.0, SPOT.board.x - ORIGIN.tire.x, SPOT.board.y, SPOT.board.z + 0.125, 0, 1.0, 'OPEN 7 DAYS');
  box(1.0, 2.15, 0.08, paint('boards', { base: '#4a3020', seed: 206, grime: 0 }), g, -3.3, 1.08, -3.55);
  mesh(new THREE.SphereGeometry(0.04, 8, 6), std('#d4a040', 0.3, 0.8), g, -2.95, 1.05, -3.49);
  sign(0.7, 0.2, (c, W, H) => {
    c.fillStyle = '#f2efe6';
    c.fillRect(0, 0, W, H);
    text(c, 'MANAGER', W / 2, H / 2, H * 0.62, '#1a1a1a', W * 0.9);
  }, g, -3.3, 1.75, -3.5, 0, 300, 1.0);
  for (const y of [1.3, 1.85, 2.4]) {
    box(1.7, 0.05, 0.36, std('#4a4a52', 0.5, 0.5), g, 3.55, y, -3.45);
    jars(g, 2.75, y + 0.025, -3.42, 1.6, true, ['#c8352a', '#2f6fd0', '#f2c230', '#2a2a2a', '#3a8a4a', '#e8e2d0']);
  }
  // the back counter with a toaster and a coffee machine
  box(1.6, 0.95, 0.5, wood, g, 1.55, 0.475, -3.3);
  box(1.7, 0.05, 0.56, std('#2a2226', 0.4), g, 1.55, 0.97, -3.3);
  const tst = new THREE.Group();
  tst.position.copy(SPOT.toaster).sub(ORIGIN.tire);
  g.add(tst);
  box(0.3, 0.2, 0.18, std('#d8dce4', 0.15, 0.9), tst, 0, 0.1, 0);
  box(0.03, 0.05, 0.03, std('#1a1a1a'), tst, 0.17, 0.12, 0);
  box(0.26, 0.38, 0.26, std('#2a2a30', 0.4, 0.4), g, 1.05, 1.19, -3.3);
  // the tire walls: racks on the left wall, stacks on the floor
  const list: [number, number, number, 'stand' | 'flat' | 'standZ'][] = [];
  for (const y of [0.42, 1.32, 2.22]) {
    box(0.5, 0.05, 11, std('#3a3a44', 0.5, 0.6), g, -4.35, y - 0.42, 1.8);
    for (let z = -3.1; z < 7.2; z += 0.27) list.push([-4.35, y, z, 'stand']);
  }
  for (const [x, z, n] of [[3.7, -2.4, 6], [3.95, 5.3, 5], [-3.2, 6.9, 7], [3.2, 6.6, 4], [-3.4, -2.2, 3]]) for (let k = 0; k < n; k++) list.push([x, 0.11 + k * 0.22, z, 'flat']);
  tires(g, list);
  // a wheel on a balancing machine by the right wall
  box(0.6, 0.9, 0.5, std('#c8352a', 0.5, 0.3), g, 3.9, 0.45, 1.0);
  const wheel = mesh(TIRE_GEO, tireM(), g, 3.6, 1.1, 1.0);
  wheel.rotation.y = Math.PI / 2;
  // the front window onto the night street, an OPEN sign in it
  const win = new THREE.MeshBasicMaterial({ map: windowTex('street', 7), color: new THREE.Color(1.1, 1.1, 1.1) });
  const wm = mesh(new THREE.PlaneGeometry(3.4, 1.8), win, g, 4.58, 1.75, 2.0, false);
  wm.rotation.y = -Math.PI / 2;
  for (const [w, h, y, z] of [[0.1, 1.9, 1.75, 0.3], [0.1, 1.9, 1.75, 3.7], [0.1, 0.1, 2.68, 2.0], [0.1, 0.1, 0.82, 2.0], [0.1, 1.9, 1.75, 2.0]] as number[][])
    box(0.12, h, w === 0.1 && h === 0.1 ? 3.5 : 0.1, std('#2a2a30', 0.4, 0.5), g, 4.52, y, z);
  sign(0.7, 0.32, (c, W, H) => {
    c.fillStyle = '#1a0a10';
    c.fillRect(0, 0, W, H);
    c.strokeStyle = '#ff4a6a';
    c.lineWidth = 8;
    c.strokeRect(10, 10, W - 20, H - 20);
    text(c, 'OPEN', W / 2, H / 2, H * 0.55, '#ff7a8a', W * 0.8);
  }, g, 4.45, 2.15, 1.2, -Math.PI / 2, 300, 1.4);
  // a poster on the left racks' end and a calendar
  sign(0.8, 1.1, (c, W, H) => {
    c.fillStyle = '#f2c230';
    c.fillRect(0, 0, W, H);
    text(c, 'WINTER', W / 2, H * 0.2, H * 0.14, '#1a1a1a', W * 0.84);
    text(c, 'TIRE SALE', W / 2, H * 0.36, H * 0.12, '#c8352a', W * 0.84);
    c.fillStyle = '#1a1a1a';
    c.beginPath();
    c.arc(W / 2, H * 0.66, W * 0.26, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#c8ccd4';
    c.beginPath();
    c.arc(W / 2, H * 0.66, W * 0.1, 0, Math.PI * 2);
    c.fill();
  }, g, -2.0, 2.2, -3.58, 0, 260, 0.95);
  // pendant lamps and their light
  for (const [x, z] of [[-1.6, -0.6], [1.6, -0.6], [0, 3.0], [-2.6, 5.5]]) pendant(g, x, 3.8, z, 0.7);
  ctx.light('tire', '#ffb466', 7, P(-1.6, 2.8, -0.6), 9);
  ctx.light('tire', '#ffb466', 7, P(1.6, 2.8, -0.6), 9);
  ctx.light('tire', '#ffb466', 6, P(0, 2.8, 3.0), 9);
  ctx.light('tire', '#ffc890', 3, P(-1.4, 2.0, -2.6), 4);
  ctx.light('tire', '#9fb4ff', 2.5, P(4.0, 1.8, 2.0), 5);
  return board;
}
// ---------------------------------------------------------------- street: a small town at night
function street(ctx: Ctx): SignBoard {
  const g = group(ctx, 'street');
  const P = (x: number, y: number, z: number) => V(x, y, z).add(ORIGIN.street);
  const roadG = new THREE.PlaneGeometry(8, 140);
  planeUVs(roadG, 8, 140);
  mesh(roadG, paint('asphalt', { seed: 301, grime: 0 }), g, 0, 0.01, -50, false).rotation.x = -Math.PI / 2;
  const slabs = paint('slabs', { base: '#a8a098', seed: 302, grime: 0.1 });
  for (const sx of [-1, 1]) {
    const pg = new THREE.PlaneGeometry(2.6, 140);
    planeUVs(pg, 2.6, 140);
    mesh(pg, slabs, g, sx * 5.2, 0.1, -50, false).rotation.x = -Math.PI / 2;
    box(0.2, 0.14, 140, std('#8a8278', 0.9), g, sx * 3.95, 0.07, -50, false);
  }
  const white = std('#e8e2d6', 0.7);
  for (let z = 14; z > -110; z -= 4) mesh(new THREE.PlaneGeometry(0.14, 2), white, g, 0, 0.015, z, false).rotation.x = -Math.PI / 2;
  // shop fronts: brick two-storeys with cornices, a lit window and a sign each
  const winTex = canvasTexture(256, 256, (c) => {
    const gr = c.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, '#ffe2b0');
    gr.addColorStop(1, '#c88a52');
    c.fillStyle = gr;
    c.fillRect(0, 0, 256, 256);
    c.fillStyle = 'rgba(80,50,30,0.55)';
    c.fillRect(0, 170, 256, 10);
    c.fillRect(124, 0, 8, 256);
  });
  const winMat = ctx.glow('street', new THREE.MeshStandardMaterial({ map: winTex, emissiveMap: winTex, emissive: '#ffffff', emissiveIntensity: 1.0, roughness: 0.3 }), 1.0) as THREE.MeshStandardMaterial;
  const brickCols = ['#9a5040', '#8a4a38', '#a8644a', '#7a4636', '#b07050'];
  type Front = { z0: number; z1: number; side: number; word: string; color: string; floors: number; skip?: boolean };
  const fronts: Front[] = [
    { z0: 11, z1: 4, side: -1, word: 'TIRES & AUTO', color: '#1d3f6a', floors: 2 },
    { z0: 4, z1: -3, side: -1, word: 'DENTIST', color: '#2a8aa0', floors: 2 },
    { z0: -3, z1: -13, side: -1, word: '', color: '', floors: 0, skip: true }, // the car lot
    { z0: -13, z1: -20, side: -1, word: 'DINER', color: '#c8352a', floors: 2 },
    { z0: -20, z1: -27, side: -1, word: 'HARDWARE', color: '#3a6a3a', floors: 3 },
    { z0: -27, z1: -36, side: -1, word: 'THEATER', color: '#7a2a5a', floors: 3 },
    { z0: 13, z1: 6, side: 1, word: 'BOOKS', color: '#5a3a6a', floors: 2 },
    { z0: 6, z1: -1, side: 1, word: '', color: '', floors: 2, skip: true }, // the bike shop, built below
    { z0: -1, z1: -8, side: 1, word: 'BAKERY', color: '#b0702a', floors: 2 },
    { z0: -8, z1: -15, side: 1, word: 'FLOWERS', color: '#c86a8a', floors: 2 },
    { z0: -15, z1: -24, side: 1, word: 'BANK', color: '#2a4a6a', floors: 3 },
    { z0: -24, z1: -33, side: 1, word: 'SPORTS', color: '#2f6fd0', floors: 2 },
  ];
  let si = 0;
  for (const f of fronts) {
    si++;
    if (f.skip) continue;
    const w = f.z0 - f.z1;
    const zc = (f.z0 + f.z1) / 2;
    const h = f.floors * 3.4;
    const wall = paint('brick', { base: brickCols[si % brickCols.length], seed: 310 + si, grime: 0.2 });
    const x = f.side * 9.5;
    box(6, h, w - 0.08, wall, g, x, h / 2, zc);
    box(0.5, 0.35, w, std('#d8ccb8', 0.7), g, f.side * 6.55, h + 0.1, zc); // cornice
    box(0.3, 0.2, w, std('#d8ccb8', 0.7), g, f.side * 6.55, 3.2, zc);
    for (let fy = 4.6; fy < h - 0.6; fy += 3.4)
      for (let k = 0; k < Math.floor(w / 1.7); k++) {
        const wm = mesh(new THREE.PlaneGeometry(0.9, 1.4), winMat, g, f.side * 6.47, fy, f.z0 - 1.0 - k * 1.7, false);
        wm.rotation.y = -f.side * Math.PI / 2;
        box(0.12, 0.1, 1.1, std('#d8ccb8', 0.7), g, f.side * 6.45, fy - 0.78, f.z0 - 1.0 - k * 1.7, false);
      }
    const sw = mesh(new THREE.PlaneGeometry(w - 1.6, 1.8), winMat, g, f.side * 6.46, 1.35, zc, false);
    sw.rotation.y = -f.side * Math.PI / 2;
    const awn = box(1.2, 0.06, w - 0.8, std(f.color, 0.7), g, f.side * 5.95, 2.75, zc);
    awn.rotation.z = f.side * 0.3;
    sign(w - 1.2, 0.6, (c, W, H) => {
      c.fillStyle = f.color;
      c.fillRect(0, 0, W, H);
      c.strokeStyle = '#f4ecd8';
      c.lineWidth = 8;
      c.strokeRect(6, 6, W - 12, H - 12);
      text(c, f.word, W / 2, H / 2, H * 0.55, '#fbf2dc', W * 0.88);
    }, g, f.side * 6.44, 3.6, zc, -f.side * Math.PI / 2, 180, 1.0);
  }
  // the dental sign: a big tooth, and a star board in every business that uses the review texts
  sign(0.9, 0.9, (c, W, H) => {
    c.fillStyle = '#2a8aa0';
    c.beginPath();
    c.arc(W / 2, H / 2, W / 2 - 4, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#ffffff';
    c.beginPath();
    c.moveTo(W * 0.3, H * 0.3);
    c.quadraticCurveTo(W * 0.5, H * 0.2, W * 0.7, H * 0.3);
    c.quadraticCurveTo(W * 0.74, H * 0.55, W * 0.64, H * 0.78);
    c.lineTo(W * 0.55, H * 0.58);
    c.lineTo(W * 0.45, H * 0.58);
    c.lineTo(W * 0.36, H * 0.78);
    c.quadraticCurveTo(W * 0.26, H * 0.55, W * 0.3, H * 0.3);
    c.fill();
  }, g, -6.0, 4.6, 0.5, Math.PI / 2 - 0.4, 200, 1.1).position.x = -5.9;
  const starBoard = (x: number, z: number, ry: number, rating: number) =>
    sign(0.9, 0.5, (c, W, H) => {
      c.fillStyle = '#1e1a22';
      c.fillRect(0, 0, W, H);
      stars(c, W * 0.14, H * 0.42, H * 0.17, rating);
      text(c, `${rating.toFixed(1)} on reviews`, W / 2, H * 0.8, H * 0.16, '#fbf2dc', W * 0.86, 700);
    }, g, x, 1.65, z, ry, 300, 1.05);
  starBoard(-6.35, 7.6, Math.PI / 2, 4.9);
  starBoard(-6.35, 1.5, Math.PI / 2, 4.8);
  // the car lot: a little office, bunting, cars in a row, a sign
  const lot = SPOT.lot.clone().sub(ORIGIN.street);
  floor(g, 9, 10, paint('concrete', { seed: 330, grime: 0.1 }), lot.x - 1, lot.z, 0.05);
  box(3.2, 2.8, 3.0, paint('brick', { base: '#c8b8a0', seed: 331, grime: 0.1 }), g, lot.x - 3.5, 1.4, lot.z - 2.5);
  const lw = mesh(new THREE.PlaneGeometry(2.0, 1.2), winMat, g, lot.x - 1.89, 1.5, lot.z - 2.5, false);
  lw.rotation.y = Math.PI / 2;
  sign(3.6, 0.7, (c, W, H) => {
    c.fillStyle = '#c8352a';
    c.fillRect(0, 0, W, H);
    text(c, 'AUTO SALES', W / 2, H / 2, H * 0.5, '#ffffff', W * 0.9);
  }, g, lot.x - 1.85, 3.3, lot.z - 2.5, Math.PI / 2, 180, 1.1);
  const carCols = ['#c8352a', '#2f6fd0', '#f2f0ea', '#2a2a30', '#e8b84a'];
  for (let i = 0; i < 4; i++) car(g, lot.x + 1.2, lot.z + 3.6 - i * 2.4, Math.PI / 2 + 0.25, carCols[i], 0.9);
  const flagCols = ['#c8352a', '#f2f0ea', '#2f6fd0', '#f2c230'];
  for (let i = 0; i < 3; i++) {
    const a = V(lot.x - 1.8, 4.2, lot.z + 4.8 - i * 0.05);
    const b = V(lot.x + 3.5, 3.6, lot.z - 4.8 + i * 0.05);
    for (let k = 1; k < 18; k++) {
      const t = k / 18;
      const p = a.clone().lerp(b, t).add(V(0, -0.5 * Math.sin(Math.PI * t) - i * 0.4, 0));
      const fl = mesh(new THREE.ConeGeometry(0.11, 0.24, 3), std(flagCols[k % 4], 0.7), g, p.x, p.y - 0.12, p.z, false);
      fl.rotation.x = Math.PI;
    }
  }
  starBoard(lot.x - 1.82, lot.z - 0.6, Math.PI / 2, 4.9).position.y = 1.4;
  // the bike shop (right side): two storeys of old brick, a gable with a round attic window, EST. 1914
  const bz = 2.5;
  const bikeBrick = paint('brick', { base: '#9a4a36', seed: 340, grime: 0.3 });
  box(6, 6.4, 6.9, bikeBrick, g, 9.5, 3.2, bz);
  const gable = new THREE.Shape();
  gable.moveTo(-3.45, 0);
  gable.lineTo(3.45, 0);
  gable.lineTo(0, 2.6);
  gable.closePath();
  const hole = new THREE.Path();
  hole.absarc(0, 0.95, 0.62, 0, Math.PI * 2, true);
  gable.holes.push(hole);
  const gg = new THREE.ShapeGeometry(gable);
  const gm = mesh(gg, std('#8a4232', 0.9), g, 6.5, 6.4, bz, true);
  gm.rotation.y = -Math.PI / 2;
  const roof = paint('tiles', { base: '#3a3a44', seed: 341, grime: 0, rotate: true });
  for (const s of [-1, 1]) {
    const r = box(6.2, 0.12, 4.4, roof, g, 9.5, 7.7, bz + s * 1.75);
    r.rotation.x = s * 0.64;
  }
  const attWinMat = ctx.glow('street', new THREE.MeshStandardMaterial({ color: '#2a1408', emissive: '#ffc070', emissiveIntensity: 1.2 }), 1.2) as THREE.MeshStandardMaterial;
  const aw = mesh(new THREE.CircleGeometry(0.62, 32), attWinMat, g, 6.56, 7.35, bz, false);
  aw.rotation.y = -Math.PI / 2;
  const ring = mesh(new THREE.TorusGeometry(0.64, 0.05, 8, 32), std('#e8dcc8', 0.6), g, 6.45, 7.35, bz, false);
  ring.rotation.y = Math.PI / 2;
  box(0.06, 1.24, 0.05, std('#e8dcc8', 0.6), g, 6.47, 7.35, bz, false);
  box(0.06, 0.05, 1.24, std('#e8dcc8', 0.6), g, 6.47, 7.35, bz, false);
  const bw = mesh(new THREE.PlaneGeometry(5.0, 1.9), winMat, g, 6.46, 1.35, bz, false);
  bw.rotation.y = -Math.PI / 2;
  for (const z of [0.6, 2.0, 3.4]) for (const y of [4.3]) {
    const wm = mesh(new THREE.PlaneGeometry(0.9, 1.4), winMat, g, 6.47, y, bz - 2.5 + z, false);
    wm.rotation.y = -Math.PI / 2;
  }
  const board = textBoard(g, 'slate', 4.6, 0.75, 6.44, 2.95, bz, -Math.PI / 2, 1.05, 'BIKE CO.');
  // bikes out front, a bench, bins
  for (const z of [0.4, 1.3, 3.8, 4.6]) bike(g, 5.4, bz - 2.5 + z);
  box(1.4, 0.08, 0.4, paint('wood', { base: '#7a5434', seed: 342 }), g, -5.6, 0.55, -1.0);
  // lamp posts, string lights across the street
  const postM = std('#1e2226', 0.4, 0.6);
  const lampM = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 2.0, 1.4) });
  for (let z = 10; z > -40; z -= 12)
    for (const sx of [-1, 1]) {
      const x = sx * 4.4;
      mesh(new THREE.CylinderGeometry(0.07, 0.1, 4.4, 10), postM, g, x, 2.2, z);
      mesh(new THREE.SphereGeometry(0.22, 14, 10), lampM, g, x, 4.5, z, false);
    }
  const bulbM = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 2.1, 1.3) });
  for (const z of [8, 0, -8, -16, -24]) bulbString(g, V(-6.4, 5.6, z), V(6.4, 5.6, z - 1), 26, 0.9, bulbM);
  ctx.light('street', '#ffb466', 6, P(-4.2, 4.2, 4.0), 14);
  ctx.light('street', '#ffb466', 6, P(4.2, 4.2, 4.0), 14);
  ctx.light('street', '#ffb466', 5, P(0, 5.2, -8), 16);
  ctx.light('street', '#ffb466', 5, P(-4.2, 4.2, -14), 14);
  ctx.light('street', '#ffc070', 3, P(6.0, 7.3, 2.5), 4);
  // dark peaks with moonlit snow behind the town
  const rock = std('#2a2e58', 0.9);
  const snow = std('#c8d0ff', 0.6, 0, '#8a96d8', 0.25);
  for (const [x, z, r, h] of [[-60, -170, 55, 60], [10, -190, 70, 78], [80, -175, 55, 58], [140, -150, 50, 46], [-130, -150, 50, 44]]) {
    mesh(new THREE.ConeGeometry(r, h, 7), rock, g, x, h / 2 - 4, z, false);
    mesh(new THREE.ConeGeometry(r * 0.32, h * 0.32, 7), snow, g, x, h - 4 - h * 0.16 + 0.3, z, false);
  }
  // the town round the street: blocks of lit shops, a gold star over each one (the businesses that use it)
  const blocks: THREE.Matrix4[] = [];
  const starsAt: THREE.Vector3[] = [];
  const m = new THREE.Matrix4();
  for (let x = -76; x <= 76; x += 8.5)
    for (let z = -95; z <= 30; z += 8.5) {
      if (Math.abs(x) < 15 && z > -40) continue;
      if (R() < 0.18) continue;
      const h = 3 + R() * 6;
      const w = 4.5 + R() * 2.5;
      m.compose(V(x + (R() - 0.5) * 2, h / 2, z + (R() - 0.5) * 2), new THREE.Quaternion(), V(w, h, w));
      blocks.push(m.clone());
      starsAt.push(V(x, h + 0.6, z));
    }
  const townTex = canvasTexture(128, 128, (c) => {
    c.fillStyle = '#5a3a3a';
    c.fillRect(0, 0, 128, 128);
    c.fillStyle = '#ffd08a';
    for (let y = 16; y < 120; y += 34) for (let x = 12; x < 120; x += 28) c.fillRect(x, y, 14, 18);
  });
  const townM = new THREE.MeshStandardMaterial({ map: townTex, emissiveMap: townTex, emissive: '#ffffff', emissiveIntensity: 0.35, roughness: 0.8 });
  ctx.glow('street', townM, 0.35);
  const bi = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), townM, blocks.length);
  blocks.forEach((b, i) => bi.setMatrixAt(i, b));
  g.add(bi);
  const starShape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 ? 0.45 : 1;
    if (i === 0) starShape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else starShape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  const starGeo = new THREE.ShapeGeometry(starShape);
  const starM = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.7, 0.5), side: THREE.DoubleSide });
  const sti = new THREE.InstancedMesh(starGeo, starM, starsAt.length);
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2 + 0.5, 0, 0));
  starsAt.forEach((p, i) => {
    m.compose(p, q, V(1.1, 1.1, 1.1));
    sti.setMatrixAt(i, m);
  });
  g.add(sti);
  const townFloor = new THREE.PlaneGeometry(200, 160);
  planeUVs(townFloor, 200, 160);
  mesh(townFloor, paint('asphalt', { seed: 303, grime: 0, tint: '#7a7a8a' }), g, 0, -0.02, -30, false).rotation.x = -Math.PI / 2;
  return board;
}
function bike(parent: THREE.Object3D, x: number, z: number) {
  const m = std('#2a2a30', 0.5, 0.4);
  const b = new THREE.Group();
  b.position.set(x, 0, z);
  b.rotation.y = (R() - 0.5) * 0.3;
  parent.add(b);
  for (const dz of [-0.5, 0.5]) {
    const w = mesh(new THREE.TorusGeometry(0.33, 0.03, 8, 24), m, b, 0, 0.34, dz);
    w.rotation.y = Math.PI / 2;
  }
  const fr = box(0.04, 0.04, 1.0, std(['#c8352a', '#2f6fd0', '#f2c230'][Math.floor(R() * 3)], 0.5), b, 0, 0.62, 0);
  fr.rotation.x = 0.15;
  box(0.04, 0.5, 0.04, m, b, 0, 0.55, -0.2);
  box(0.12, 0.06, 0.3, m, b, 0, 0.82, -0.22);
  box(0.5, 0.06, 0.06, m, b, 0, 0.95, 0.42);
}

// ---------------------------------------------------------------- attic over the bike shop
function attic(ctx: Ctx): SignBoard {
  const g = group(ctx, 'attic');
  const P = (x: number, y: number, z: number) => V(x, y, z).add(ORIGIN.attic);
  const boards = paint('boards', { base: '#5a3e2a', seed: 401, grime: 0.1 });
  floor(g, 7, 10, paint('wood', { base: '#7a5434', seed: 402, grime: 0.2 }), 0, 0);
  rug(g, -0.5, 0.2, 2.4, 1.6, 11, '#3a2a4a', '#6a3a2a');
  // knee walls, roof slopes (boards), the gable ends (old brick) with a round window at the back
  const roofM = paint('boards', { base: '#6a4a30', seed: 403, grime: 0.05 });
  for (const s of [-1, 1]) {
    box(0.15, 1.0, 10, boards, g, s * 3.25, 0.5, 0);
    const len = Math.hypot(3.25, 2.4);
    const r = box(len, 0.08, 10, roofM, g, s * 1.62, 2.2, 0);
    r.rotation.z = -s * Math.atan2(2.4, 3.25);
  }
  const brick = paint('brick', { base: '#9a4a36', seed: 404, grime: 0.2 });
  const gable = new THREE.Shape();
  gable.moveTo(-3.3, 0);
  gable.lineTo(3.3, 0);
  gable.lineTo(3.3, 1.0);
  gable.lineTo(0, 3.45);
  gable.lineTo(-3.3, 1.0);
  gable.closePath();
  const hole = new THREE.Path();
  hole.absarc(0, 2.0, 0.55, 0, Math.PI * 2, true);
  gable.holes.push(hole);
  const gg = new THREE.ShapeGeometry(gable);
  gg.computeBoundingBox();
  const uv = gg.attributes.uv as THREE.BufferAttribute;
  const pos = gg.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / 3, pos.getY(i) / 3);
  mesh(gg, brick, g, 0, 0, -4.5);
  const front = new THREE.ShapeGeometry((() => {
    const s = new THREE.Shape();
    s.moveTo(-3.3, 0);
    s.lineTo(3.3, 0);
    s.lineTo(3.3, 1.0);
    s.lineTo(0, 3.45);
    s.lineTo(-3.3, 1.0);
    s.closePath();
    return s;
  })());
  const fm = mesh(front, brick, g, 0, 0, 5.0);
  fm.rotation.y = Math.PI;
  // rafters and a ridge beam, a collar tie
  const dark = paint('wood', { base: '#4a3020', seed: 405, grime: 0 });
  for (let z = -4.2; z <= 4.6; z += 0.85)
    for (const s of [-1, 1]) {
      const len = Math.hypot(3.25, 2.4);
      const r = box(len, 0.16, 0.1, dark, g, s * 1.6, 2.13, z);
      r.rotation.z = -s * Math.atan2(2.4, 3.25);
    }
  box(0.14, 0.2, 10, dark, g, 0, 3.36, 0);
  for (const z of [-2.5, 1.0]) box(3.2, 0.12, 0.1, dark, g, 0, 2.55, z);
  // the round window (night moon -> morning) and its frame, the moonlight shafts
  const night = windowTex('night', 41);
  const day = windowTex('morning', 42);
  const wmat = new THREE.MeshBasicMaterial({ map: night, color: new THREE.Color(1.3, 1.3, 1.3) });
  mesh(new THREE.CircleGeometry(0.56, 32), wmat, g, 0, 2.0, -4.56, false);
  mesh(new THREE.TorusGeometry(0.57, 0.05, 8, 32), std('#e8dcc8', 0.6), g, 0, 2.0, -4.45, false);
  box(0.05, 1.14, 0.06, std('#e8dcc8', 0.6), g, 0, 2.0, -4.45, false);
  box(1.14, 0.05, 0.06, std('#e8dcc8', 0.6), g, 0, 2.0, -4.45, false);
  ctx.windows.push({ place: 'attic', mat: wmat, night, day });
  const smat = shaftMaterial('#9fb4ff');
  ctx.shafts.push({ place: 'attic', mat: smat, meshes: shafts(g, V(0, 2.0, -4.4), 1.0, 1.0, V(0, 0, 1), V(0.1, -0.42, 0.9), smat, 6) });
  // the folding table, two laptops, a desk lamp, pizza boxes, a jar of cash
  const tableM = std('#c8c4bc', 0.6, 0.2);
  box(2.4, 0.05, 0.8, tableM, g, -0.5, 0.95, -1.75);
  for (const [x, z] of [[-1.6, -1.45], [0.6, -1.45], [-1.6, -2.05], [0.6, -2.05]]) box(0.04, 0.93, 0.04, std('#4a4a52', 0.4, 0.6), g, x, 0.47, z);
  const screenGlow = ctx.glow('attic', new THREE.MeshStandardMaterial({ color: '#1a2030', emissive: '#bcd4ff', emissiveIntensity: 1.0 }), 1.0) as THREE.MeshStandardMaterial;
  for (const x of [-1.15, 0.15]) {
    box(0.4, 0.02, 0.28, std('#b8bcc4', 0.3, 0.7), g, x, 0.985, -1.6);
    const lid = box(0.4, 0.27, 0.015, std('#b8bcc4', 0.3, 0.7), g, x, 1.12, -1.48);
    lid.rotation.x = -0.25;
    const sc = mesh(new THREE.PlaneGeometry(0.36, 0.23), screenGlow, g, x, 1.12, -1.495, false);
    sc.rotation.x = -0.25 + Math.PI;
  }
  box(0.5, 0.05, 0.5, std('#e8dcc0', 0.9), g, 0.75, 0.99, -1.8).rotation.y = 0.2;
  box(0.5, 0.05, 0.5, std('#e0d4b8', 0.9), g, 0.78, 1.04, -1.82).rotation.y = 0.35;
  mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.24, 18), new THREE.MeshStandardMaterial({ color: '#dfe8ee', roughness: 0.1, transparent: true, opacity: 0.55 }), g, -0.5, 1.1, -1.95);
  for (let i = 0; i < 6; i++) box(0.12, 0.03, 0.06, std('#7fae6a', 0.8), g, -0.5 + (R() - 0.5) * 0.08, 1.01 + i * 0.03, -1.95 + (R() - 0.5) * 0.06).rotation.y = R();
  sign(0.16, 0.06, (c, W, H) => {
    c.fillStyle = '#f4ecd8';
    c.fillRect(0, 0, W, H);
    text(c, 'TIPS', W / 2, H / 2, H * 0.7, '#2e5a2a', W * 0.9);
  }, g, -0.5, 1.12, -1.835, 0, 900, 1.0);
  // the whiteboard on its stand
  const wb = SPOT.wb.clone().sub(ORIGIN.attic);
  box(1.4, 0.95, 0.04, std('#e8e8ea', 0.4), g, wb.x, wb.y, wb.z - 0.03).rotation.y = -0.12;
  const board = textBoard(g, 'white', 1.3, 0.85, wb.x + 0.004, wb.y, wb.z, -0.12, 1.0);
  board.mesh.position.x += 0.01;
  for (const s of [-1, 1]) box(0.05, 1.85, 0.05, std('#8a8a92', 0.4, 0.6), g, wb.x + s * 0.68 * Math.cos(0.12), 0.93, wb.z - 0.05 - s * 0.68 * Math.sin(-0.12));
  // bike wheels hung on the beams (it is a bike shop's attic), a box fan, a space heater, cords, boxes
  for (const [x, z] of [[-2.2, -0.6], [-2.4, 1.5], [2.1, -1.0], [2.3, 3.0]]) {
    const w = mesh(new THREE.TorusGeometry(0.34, 0.025, 8, 28), std('#2a2a30', 0.5, 0.4), g, x, 2.25, z);
    w.rotation.y = Math.PI / 2 + (R() - 0.5) * 0.4;
    box(0.01, 0.6, 0.01, std('#8a8a92', 0.3, 0.8), g, x, 2.25, z).rotation.x = R();
  }
  box(0.45, 0.45, 0.14, std('#e8e2d6', 0.5), g, 1.6, 0.25, -0.2).rotation.y = -0.6;
  mesh(new THREE.TorusGeometry(0.17, 0.02, 8, 24), std('#5a5a62'), g, 1.64, 0.25, -0.12).rotation.y = -0.6;
  box(0.3, 0.45, 0.18, std('#3a3a40', 0.5, 0.4), g, -2.5, 0.25, -2.6);
  const coil = ctx.glow('attic', std('#ff7a2a', 0.8, 0, '#ff6a1a', 2.0), 2.0) as THREE.MeshStandardMaterial;
  box(0.22, 0.3, 0.02, coil, g, -2.5, 0.27, -2.505, false);
  for (const [x, z, s] of [[2.6, -3.6, 0.6], [2.3, -3.9, 0.45], [-2.6, 3.4, 0.55], [2.6, 3.6, 0.5]]) box(s, s * 0.7, s, paint('burlap', { base: '#b8946a', seed: 406 }), g, x, s * 0.35, z).rotation.y = R();
  // the stairs down: an opening in the floor with a rail
  const st = SPOT.stairs.clone().sub(ORIGIN.attic);
  mesh(new THREE.PlaneGeometry(1.0, 2.0), new THREE.MeshBasicMaterial({ color: '#0e0a0c' }), g, st.x, 0.012, st.z, false).rotation.x = -Math.PI / 2;
  for (const z of [-1, 1]) box(0.05, 0.95, 0.05, dark, g, st.x - 0.55, 0.47, st.z + z);
  box(0.05, 0.05, 2.1, dark, g, st.x - 0.55, 0.95, st.z);
  // bare bulbs and a lamp, and their light
  bareBulb(g, -0.6, 3.3, -1.4, 0.7);
  bareBulb(g, 1.2, 3.3, 1.0, 0.8);
  mesh(new THREE.ConeGeometry(0.13, 0.15, 14, 1, true), std('#2a6a4a', 0.5, 0.3), g, -1.75, 1.32, -1.9);
  ctx.light('attic', '#ffb466', 6, P(-0.6, 2.4, -1.4), 7);
  ctx.light('attic', '#ffb466', 5, P(1.2, 2.3, 1.0), 7);
  ctx.light('attic', '#ff8a4a', 2.5, P(-2.4, 0.5, -2.2), 3);
  ctx.light('attic', '#ffc890', 2, P(-1.75, 1.2, -1.9), 2.5);
  return board;
}
// ---------------------------------------------------------------- a spare bedroom at night
function apartment(ctx: Ctx): SignBoard {
  const g = group(ctx, 'apt');
  const P = (x: number, y: number, z: number) => V(x, y, z).add(ORIGIN.apt);
  floor(g, 5, 5, paint('wood', { base: '#8a6440', seed: 501, grime: 0.1 }), 0, 0);
  rug(g, -0.2, 0.3, 2.0, 1.4, 13, '#2a4a5a', '#c8a050');
  const paper = canvasTexture(512, 512, (c) => {
    c.fillStyle = '#4a5a7a';
    c.fillRect(0, 0, 512, 512);
    c.fillStyle = '#56688a';
    for (let x = 0; x < 512; x += 64) c.fillRect(x, 0, 26, 512);
    c.fillStyle = 'rgba(240,220,170,0.5)';
    for (let y = 32; y < 512; y += 64) for (let x = 45; x < 512; x += 64) {
      c.beginPath();
      c.arc(x, y, 5, 0, Math.PI * 2);
      c.fill();
    }
  }, [3, 2]);
  const paperM = new THREE.MeshStandardMaterial({ map: paper, roughness: 0.9 });
  const wain = paint('boards', { base: '#5a3a24', seed: 502, grime: 0 });
  box(4.6, 2.8, 0.15, paperM, g, 0, 1.4, -2.35);
  box(0.15, 2.8, 4.8, paperM, g, -2.3, 1.4, 0);
  box(0.15, 2.8, 4.8, paperM, g, 2.3, 1.4, 0);
  box(4.6, 1.0, 0.04, wain, g, 0, 0.5, -2.26);
  box(0.04, 1.0, 4.8, wain, g, -2.21, 0.5, 0);
  box(0.04, 1.0, 4.8, wain, g, 2.21, 0.5, 0);
  box(4.8, 0.12, 5, std('#e8e0d0', 0.9), g, 0, 2.8, 0);
  // the window (moon) and its shafts
  const night = windowTex('night', 51);
  const wmat = new THREE.MeshBasicMaterial({ map: night, color: new THREE.Color(1.3, 1.3, 1.3) });
  mesh(new THREE.PlaneGeometry(1.1, 1.0), wmat, g, -1.2, 1.65, -2.26, false);
  for (const [w, h, x, y] of [[1.25, 0.08, -1.2, 2.17], [1.25, 0.08, -1.2, 1.13], [0.08, 1.1, -1.82, 1.65], [0.08, 1.1, -0.58, 1.65], [0.05, 1.0, -1.2, 1.65]] as number[][])
    box(w, h, 0.08, std('#e8e0d0', 0.7), g, x, y, -2.22);
  const smat = shaftMaterial('#9fb4ff');
  ctx.shafts.push({ place: 'apt', mat: smat, meshes: shafts(g, V(-1.2, 1.65, -2.2), 1.0, 0.9, V(0, 0, 1), V(0.25, -0.5, 0.83), smat, 4) });
  // desk, laptop (lit screen facing the desk), lamp, mug, sticky notes
  const deskM = paint('wood', { base: '#6a4a30', seed: 503 });
  box(1.5, 0.05, 0.65, deskM, g, 0.35, 0.95, -1.95);
  for (const [x, z] of [[-0.35, -1.68], [1.05, -1.68], [-0.35, -2.2], [1.05, -2.2]]) box(0.05, 0.93, 0.05, deskM, g, x, 0.47, z);
  box(0.38, 0.02, 0.26, std('#b8bcc4', 0.3, 0.7), g, 0.35, 0.985, -2.0);
  const lid = box(0.38, 0.25, 0.015, std('#b8bcc4', 0.3, 0.7), g, 0.35, 1.11, -2.13);
  lid.rotation.x = 0.25;
  mesh(new THREE.ConeGeometry(0.14, 0.16, 14, 1, true), std('#c8a050', 0.5, 0.3), g, 0.95, 1.35, -2.1);
  box(0.02, 0.38, 0.02, std('#2a2a30'), g, 0.95, 1.15, -2.1);
  mesh(new THREE.CylinderGeometry(0.04, 0.035, 0.09, 14), std('#c8352a', 0.4), g, -0.2, 1.02, -1.85);
  for (let i = 0; i < 5; i++) box(0.08, 0.08, 0.005, std(['#f2e24a', '#f29aac', '#7ac8e8'][i % 3], 0.9), g, -1.6 + i * 0.12, 1.5 + (i % 2) * 0.12, -2.25);
  // a calendar
  sign(0.6, 0.8, (c, W, H) => {
    c.fillStyle = '#f6f2ea';
    c.fillRect(0, 0, W, H);
    c.fillStyle = '#c8352a';
    c.fillRect(0, 0, W, H * 0.3);
    text(c, 'MAY', W / 2, H * 0.15, H * 0.2, '#ffffff', W * 0.86);
    c.fillStyle = '#9a9aa4';
    for (let r = 0; r < 5; r++) for (let k = 0; k < 7; k++) c.fillRect(W * (0.08 + k * 0.125), H * (0.38 + r * 0.11), W * 0.08, H * 0.06);
  }, g, 1.35, 1.8, -2.26, 0, 300, 1.0);
  // the bed, a shelf, a poster
  box(1.1, 0.45, 2.1, std('#f2ece0', 0.9), g, -1.65, 0.3, 0.6);
  const blanket = canvasTexture(256, 256, (c) => {
    c.fillStyle = '#2a5a8a';
    c.fillRect(0, 0, 256, 256);
    c.fillStyle = '#c8352a';
    for (let y = 0; y < 256; y += 64) c.fillRect(0, y, 256, 18);
    c.fillStyle = '#f2c230';
    for (let x = 0; x < 256; x += 64) c.fillRect(x, 0, 10, 256);
  });
  box(1.14, 0.1, 1.5, new THREE.MeshStandardMaterial({ map: blanket, roughness: 0.9 }), g, -1.65, 0.56, 0.85);
  box(0.6, 0.15, 0.4, std('#ffffff', 0.9), g, -1.65, 0.6, -0.2);
  box(1.15, 0.9, 0.1, deskM, g, -1.65, 0.45, -0.5);
  for (const y of [1.1, 1.6]) {
    box(0.3, 0.04, 1.4, deskM, g, 2.1, y, 0.2);
    books(g, 2.1, y + 0.02, -0.45, 1.3, false);
  }
  const board = textBoard(g, 'poster', 0.7, 1.0, 2.22, 2.0, -1.2, -Math.PI / 2, 0.95, 'DREAM BIG');
  ctx.light('apt', '#ffb466', 4, P(0.95, 1.2, -1.9), 4);
  ctx.light('apt', '#ffc890', 2.5, P(0.3, 1.5, -1.3), 3);
  return board;
}

// ---------------------------------------------------------------- a panelled office
function office(ctx: Ctx): null {
  const g = group(ctx, 'office');
  const P = (x: number, y: number, z: number) => V(x, y, z).add(ORIGIN.office);
  floor(g, 8, 8, paint('wood', { base: '#5a3a24', seed: 601, grime: 0 }), 0, 0);
  rug(g, 0, -0.4, 3.0, 2.2, 17, '#6a1e1e', '#1e2a4a');
  const panel = paint('boards', { base: '#5a3a24', seed: 602, grime: 0.05 });
  box(0.2, 3.2, 8, panel, g, -3.5, 1.6, 0);
  box(0.2, 3.2, 8, panel, g, 3.5, 1.6, 0);
  box(8, 0.2, 8, std('#2a1e18', 0.9), g, 0, 3.2, 0);
  // the back wall: a big window onto the night city between wood piers
  const city = new THREE.MeshBasicMaterial({ map: windowTex('city', 61), color: new THREE.Color(1.2, 1.2, 1.2) });
  mesh(new THREE.PlaneGeometry(6, 2.6), city, g, 0, 1.6, -3.62, false);
  for (const x of [-3.2, -1.1, 1.1, 3.2]) box(0.3, 3.2, 0.25, panel, g, x, 1.6, -3.5);
  box(7, 0.5, 0.25, panel, g, 0, 0.25, -3.5);
  // the desk, a banker's lamp, papers, a trophy
  const desk = paint('wood', { base: '#3a2418', seed: 603 });
  box(2.4, 0.08, 1.0, desk, g, 0, 0.8, -1.6);
  box(2.3, 0.75, 0.9, desk, g, 0, 0.38, -1.6);
  mesh(new THREE.CylinderGeometry(0.03, 0.06, 0.3, 10), std('#c8a050', 0.3, 0.8), g, -0.8, 0.98, -1.8);
  const shade = mesh(new THREE.CylinderGeometry(0.06, 0.14, 0.1, 16, 1, true), std('#1e6a3a', 0.3, 0.2, '#1e6a3a', 0.3), g, -0.8, 1.15, -1.8);
  (shade.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
  box(0.4, 0.01, 0.3, std('#f2efe6', 0.9), g, 0.3, 0.85, -1.5);
  mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.3, 12), std('#d4a040', 0.25, 0.9), g, 0.9, 0.99, -1.8);
  // bookshelves on the left wall, plaques and a clock on the right
  for (const y of [0.4, 0.95, 1.5, 2.05, 2.6]) {
    box(0.4, 0.04, 3.4, desk, g, -3.2, y, -0.8);
    books(g, -3.2, y + 0.02, -2.45, 3.3, false);
  }
  for (const [z, w] of [[-1.8, 'BEST IN TOWN'], [-0.6, 'THANK YOU'], [0.6, 'TEN YEARS']] as [number, string][])
    sign(0.8, 0.6, (c, W, H) => {
      c.fillStyle = '#d4a040';
      c.fillRect(0, 0, W, H);
      c.fillStyle = '#1e1a18';
      c.fillRect(W * 0.08, H * 0.1, W * 0.84, H * 0.8);
      text(c, w, W / 2, H / 2, H * 0.14, '#f2e2b0', W * 0.76);
    }, g, 3.38, 1.9, z, -Math.PI / 2, 260, 0.95);
  sign(0.5, 0.5, (c, W, H) => {
    const min = 10;
    c.fillStyle = '#f6f2ea';
    c.beginPath();
    c.arc(W / 2, H / 2, W / 2 - 4, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#1a1a1a';
    c.lineWidth = 10;
    c.stroke();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      c.fillStyle = '#1a1a1a';
      c.fillRect(W / 2 + Math.sin(a) * W * 0.4 - 3, H / 2 - Math.cos(a) * H * 0.4 - 3, 6, 6);
    }
    const hand = (a: number, len: number, w: number, col: string) => {
      c.strokeStyle = col;
      c.lineWidth = w;
      c.beginPath();
      c.moveTo(W / 2, H / 2);
      c.lineTo(W / 2 + Math.sin(a) * len, H / 2 - Math.cos(a) * len);
      c.stroke();
    };
    hand(((10 + min / 60) / 12) * Math.PI * 2, W * 0.22, 9, '#1a1a1a');
    hand((min / 60) * Math.PI * 2, W * 0.34, 6, '#1a1a1a');
  }, g, 3.38, 2.45, 1.7, -Math.PI / 2, 400, 1.0);
  pottedPlant(g, 2.8, -3.0, 1.5);
  pottedPlant(g, -2.7, 2.6, 1.3);
  // two chairs for the visitors (seen from behind), lamps
  for (const x of [-0.85, 0.85]) {
    box(0.55, 0.08, 0.55, std('#6a2a2a', 0.6), g, x, 0.48, 0.35);
    box(0.55, 0.6, 0.08, std('#6a2a2a', 0.6), g, x, 0.8, 0.62);
  }
  ironLantern(g, -1.6, 3.2, -0.2, 0.6);
  ironLantern(g, 1.6, 3.2, -0.2, 0.6);
  ctx.light('office', '#ffb060', 6, P(-1.6, 2.3, -0.2), 7);
  ctx.light('office', '#ffb060', 6, P(1.6, 2.3, -0.2), 7);
  ctx.light('office', '#ffd8a0', 3, P(-0.8, 1.2, -1.6), 3);
  return null;
}

// ---------------------------------------------------------------- the glass boardroom
function vcRoom(ctx: Ctx): SignBoard {
  const g = group(ctx, 'vc');
  const P = (x: number, y: number, z: number) => V(x, y, z).add(ORIGIN.vc);
  floor(g, 9, 9, paint('concrete', { base: '#5a5660', seed: 701, grime: 0 }), 0, 0);
  rug(g, 0, -0.8, 5.4, 2.8, 19, '#2a2a3a', '#3a3a52');
  const city = new THREE.MeshBasicMaterial({ map: windowTex('city', 71), color: new THREE.Color(1.25, 1.25, 1.25) });
  mesh(new THREE.PlaneGeometry(14, 5.5), city, g, 0, 2.2, -6.5, false);
  const mull = std('#2a2a30', 0.3, 0.7);
  for (let x = -4; x <= 4; x += 1.6) box(0.06, 3.2, 0.06, mull, g, x, 1.6, -4.0);
  box(8.2, 0.08, 0.08, mull, g, 0, 0.3, -4.0);
  const glassM = new THREE.MeshStandardMaterial({ color: '#9ab4d8', roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.12 });
  mesh(new THREE.PlaneGeometry(8.2, 3.2), glassM, g, 0, 1.6, -4.0, false);
  box(0.2, 3.2, 8, paint('stone', { base: '#8a8478', seed: 702, grime: 0, scale: 0.75 }), g, -4.0, 1.6, 0);
  box(8, 0.12, 8, std('#2a2a32', 0.8), g, 0, 3.2, 0);
  // the glass partition on the right with lettering
  mesh(new THREE.PlaneGeometry(8, 3.2), glassM, g, 3.8, 1.6, 0, false).rotation.y = -Math.PI / 2;
  for (let z = -4; z <= 4; z += 2) box(0.06, 3.2, 0.06, mull, g, 3.8, 1.6, z);
  // the table, chairs, glasses of water, laptops
  const top = std('#1e1a18', 0.25, 0.2);
  box(4.6, 0.08, 1.5, top, g, 0, 0.78, -0.8);
  for (const x of [-1.6, 1.6]) box(0.3, 0.74, 0.8, std('#2a2a30', 0.4, 0.6), g, x, 0.37, -0.8);
  for (const x of [-1.7, -0.6, 0.6, 1.7])
    for (const s of [-1, 1]) {
      const z = -0.8 + s * 1.05;
      box(0.5, 0.08, 0.5, std('#2a2a34', 0.5), g, x, 0.5, z);
      box(0.5, 0.55, 0.06, std('#2a2a34', 0.5), g, x, 0.85, z + s * 0.25);
    }
  for (const x of [-1.4, 0, 1.4]) mesh(new THREE.CylinderGeometry(0.035, 0.03, 0.12, 12), new THREE.MeshStandardMaterial({ color: '#dfe8ee', roughness: 0.1, transparent: true, opacity: 0.6 }), g, x, 0.88, -0.5);
  // the wall screen: what the investors see
  const board = textBoard(g, 'screen', 2.2, 1.25, -3.84, 2.1, -0.3, Math.PI / 2, 1.05);
  box(0.06, 1.35, 2.3, std('#141418', 0.3, 0.5), g, -3.9, 2.1, -0.3);
  // a plaque on the stone wall
  sign(0.7, 0.5, (c, W, H) => {
    c.fillStyle = '#d4a040';
    c.fillRect(0, 0, W, H);
    c.fillStyle = '#1e1a18';
    c.fillRect(W * 0.08, H * 0.1, W * 0.84, H * 0.8);
    text(c, 'OUR PROMISE', W / 2, H * 0.36, H * 0.12, '#f2e2b0', W * 0.76);
    text(c, 'CUSTOMERS FIRST', W / 2, H * 0.62, H * 0.14, '#ffffff', W * 0.76);
  }, g, -3.86, 1.9, 1.3, Math.PI / 2, 300, 0.95);
  pottedPlant(g, -3.4, -3.4, 1.4);
  pottedPlant(g, 3.3, 3.2, 1.2);
  // linear pendants over the table
  const barM = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 2.1, 1.6) });
  box(3.6, 0.04, 0.06, barM, g, 0, 2.6, -0.8, false);
  box(3.7, 0.08, 0.12, std('#1a1a1a', 0.4, 0.6), g, 0, 2.66, -0.8);
  ctx.light('vc', '#ffd0a0', 7, P(-1.2, 2.4, -0.8), 8);
  ctx.light('vc', '#ffd0a0', 7, P(1.2, 2.4, -0.8), 8);
  ctx.light('vc', '#9ab4ff', 3, P(0, 2.0, -3.6), 8);
  return board;
}
// ---------------------------------------------------------------- a stage
function stage(ctx: Ctx): SignBoard {
  const g = group(ctx, 'stage');
  const P = (x: number, y: number, z: number) => V(x, y, z).add(ORIGIN.stage);
  floor(g, 16, 16, paint('wood', { base: '#3a2a22', seed: 801 }), 0, 2);
  box(9, 0.6, 4.6, paint('boards', { base: '#2a1e1a', seed: 802 }), g, 0, 0.3, -4.3);
  box(9.2, 0.06, 0.1, std('#f2c230', 0.4, 0.3, '#f2c230', 0.5), g, 0, 0.6, -2.0);
  box(16, 8, 0.3, paint('brick', { base: '#3a2a3a', seed: 803, grime: 0.1 }), g, 0, 4, -7.0);
  for (const s of [-1, 1]) box(0.3, 8, 16, paint('brick', { base: '#3a2a3a', seed: 804 }), g, s * 8, 4, 1);
  // red curtains at the sides
  const curtain = canvasTexture(256, 256, (c) => {
    const gr = c.createLinearGradient(0, 0, 256, 0);
    for (let i = 0; i <= 8; i++) gr.addColorStop(i / 8, i % 2 ? '#5a0e16' : '#a01e2a');
    c.fillStyle = gr;
    c.fillRect(0, 0, 256, 256);
  }, [3, 1]);
  for (const s of [-1, 1]) box(1.6, 6, 0.2, new THREE.MeshStandardMaterial({ map: curtain, roughness: 0.9 }), g, s * 4.3, 3.0, -6.6);
  const board = textBoard(g, 'screen', 5.0, 2.8, 0, 3.2, -6.78, 0, 0.95);
  box(5.2, 3.0, 0.1, std('#141418', 0.3, 0.5), g, 0, 3.2, -6.86);
  sign(5.2, 0.6, (c, W, H) => {
    c.fillStyle = '#f26522';
    c.fillRect(0, 0, W, H);
    text(c, 'LIVE TONIGHT', W / 2, H / 2, H * 0.5, '#ffffff', W * 0.92);
  }, g, 0, 5.15, -6.84, 0, 160, 0.95);
  // rows of seats with dark heads seen from behind
  const seatM = std('#2a1e22', 0.7);
  const headM = std('#1a1418', 0.8);
  for (let row = 0; row < 5; row++)
    for (let k = -6; k <= 6; k++) {
      const x = k * 0.62;
      const z = 1.2 + row * 1.0;
      box(0.55, 0.9, 0.1, seatM, g, x, 0.45 + row * 0.12, z + 0.25);
      if (R() < 0.75) {
        mesh(new THREE.SphereGeometry(0.17, 12, 10), headM, g, x + (R() - 0.5) * 0.06, 1.25 + row * 0.12, z + 0.1);
        box(0.42, 0.4, 0.2, headM, g, x, 0.9 + row * 0.12, z + 0.12);
      }
    }
  // stage lights: a truss with cans, and soft cones of light
  box(10, 0.15, 0.15, std('#2a2a30', 0.4, 0.6), g, 0, 6.2, -2.4);
  const coneM = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.05, 0.04, 0.03), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  for (const x of [-2.2, 0, 2.2]) {
    mesh(new THREE.CylinderGeometry(0.15, 0.18, 0.35, 12), std('#1a1a1a', 0.4, 0.6), g, x, 6.0, -2.4, false);
    void coneM;
  }
  ctx.light('stage', '#fff0d8', 5, P(-1.0, 3.6, -2.6), 8);
  ctx.light('stage', '#fff0d8', 5, P(1.0, 3.6, -2.6), 8);
  ctx.light('stage', '#ff9a5a', 3, P(0, 1.6, 2.0), 7);
  return board;
}

// ---------------------------------------------------------------- a company lobby
function hq(ctx: Ctx): SignBoard {
  const g = group(ctx, 'hq');
  const P = (x: number, y: number, z: number) => V(x, y, z).add(ORIGIN.hq);
  floor(g, 14, 14, paint('tiles', { base: '#3a3640', seed: 901, grime: 0 }), 0, 0);
  box(14, 11, 0.3, paint('boards', { base: '#4a3020', seed: 902 }), g, 0, 5.5, -6.2);
  for (const s of [-1, 1]) box(0.3, 11, 14, paint('stone', { base: '#8a8478', seed: 903, scale: 0.75 }), g, s * 7, 5.5, 0);
  // the letters, self-lit, on the wood wall
  const board = textBoard(g, 'letters', 7.5, 1.6, 0, 8.4, -6.02, 0, 0.85, 'WELCOME');
  // the cash tower: bundles of bills on pallets, three stacks rising into the dark
  const tex = canvasTexture(256, 128, (c) => {
    c.fillStyle = '#7fae6a';
    c.fillRect(0, 0, 256, 128);
    c.fillStyle = '#6a9a58';
    for (let y = 0; y < 128; y += 8) c.fillRect(0, y, 256, 3);
    c.fillStyle = '#f4ecd0';
    c.fillRect(110, 0, 36, 128);
    c.fillStyle = '#2e5a2a';
    c.font = '900 40px Inter';
    c.textAlign = 'center';
    c.fillText('$', 60, 80);
    c.fillText('$', 196, 80);
  });
  const bundleM = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 });
  const geo = new THREE.BoxGeometry(0.32, 0.12, 0.16);
  const mats: THREE.Matrix4[] = [];
  const m = new THREE.Matrix4();
  const c0 = SPOT.cash.clone().sub(ORIGIN.hq);
  const stacks: [number, number, number][] = [[0, 0, 7.2], [-1.25, 0.3, 5.0], [1.2, 0.35, 5.8]];
  for (const [sx, sz, hgt] of stacks) {
    const n = Math.floor(hgt / 0.12);
    box(1.15, 0.14, 1.15, std('#a07a4a', 0.9), g, c0.x + sx, 0.07, c0.z + sz);
    for (let k = 0; k < n; k++)
      for (let i = 0; i < 3; i++)
        for (let j = 0; j < 6; j++) {
          m.compose(V(c0.x + sx - 0.34 + i * 0.34, 0.2 + k * 0.122, c0.z + sz - 0.43 + j * 0.172), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), (R() - 0.5) * 0.06), V(1, 1, 1));
          mats.push(m.clone());
        }
  }
  const im = new THREE.InstancedMesh(geo, bundleM, mats.length);
  mats.forEach((x, i) => im.setMatrixAt(i, x));
  im.castShadow = true;
  im.receiveShadow = true;
  g.add(im);
  // a screen on the right wall, plants, benches
  sign(2.6, 1.5, (c, W, H) => {
    c.fillStyle = '#0e121c';
    c.fillRect(0, 0, W, H);
    text(c, 'THANK YOU', W / 2, H * 0.4, H * 0.24, '#5ae08a', W * 0.86);
    text(c, 'FOR VISITING', W / 2, H * 0.68, H * 0.14, '#ffffff', W * 0.86);
  }, g, 6.82, 2.2, -1.5, -Math.PI / 2, 200, 1.1);
  for (const [x, z] of [[-5.5, -5], [5.5, -5], [-5.5, 3], [5.5, 3]]) pottedPlant(g, x, z, 1.8);
  for (const x of [-3.5, 3.5]) box(1.8, 0.45, 0.5, std('#2a2a30', 0.6), g, x, 0.23, 2.5);
  for (const [x, z] of [[-2.5, -2], [2.5, -2], [0, 1.5]]) ironLantern(g, x, 10.5, z, 3.5, 1.6);
  ctx.light('hq', '#ffc880', 14, P(-2.5, 6.0, -1), 14);
  ctx.light('hq', '#ffc880', 14, P(2.5, 6.0, -1), 14);
  ctx.light('hq', '#ffc880', 10, P(0, 3.0, 2), 10);
  ctx.light('hq', '#ffe0b0', 8, P(0, 9.0, -4.5), 9);
  return board;
}
