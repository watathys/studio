// Building a place: walls, floors, signs, lamps, shelves, windows. Places are built once in one scene, 400 m apart along x
// (fog hides each from the others); in a place's own group, x is right, y up, and the camera looks towards -z.
import * as THREE from 'three';
import { Look, looksOf } from './light';
import { boxUVs, canvasTexture, paint, planeUVs } from './paint';
import { rng } from './util';

export const R = rng(1925);
export const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
type Light = ReturnType<typeof looksOf>;
/** The film's places. outside: the ones under the sky. */
export function places<P extends string>(all: readonly P[], outside: readonly P[] = []) {
  const origin = Object.fromEntries(all.map((p, i) => [p, V(i * 400, 0, 0)])) as Record<P, THREE.Vector3>;
  const looks = Object.fromEntries(all.map((p) => [p, looksOf(p, origin[p].x)])) as Record<P, Light>;
  return {
    all, outside, origin,
    /** a point in a place, for people, cameras and limbs: const K = P.at('kitchen'); K(0, 1.2, 3) */
    at: (p: P) => (x: number, y: number, z: number) => origin[p].clone().add(V(x, y, z)),
    room: (p: P, o?: Parameters<Light['room']>[0]): Look => looks[p].room(o),
    day: (p: P, o?: Parameters<Light['day']>[0]): Look => looks[p].day(o),
    out: (p: P, o?: Parameters<Light['out']>[0]): Look => looks[p].out(o),
  };
}
export type Places = ReturnType<typeof places<string>>;

export function mesh(g: THREE.BufferGeometry, m: THREE.Material | THREE.Material[], parent: THREE.Object3D, x = 0, y = 0, z = 0, shadow = true) {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  o.castShadow = shadow;
  o.receiveShadow = true;
  parent.add(o);
  return o;
}
export function box(w: number, h: number, d: number, m: THREE.Material | THREE.Material[], parent: THREE.Object3D, x: number, y: number, z: number, shadow = true) {
  const g = new THREE.BoxGeometry(w, h, d);
  boxUVs(g, w, h, d, R);
  return mesh(g, m, parent, x, y, z, shadow);
}
export const std = (color: string, rough = 0.8, metal = 0, emissive?: string, ei = 0) =>
  new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...(emissive ? { emissive, emissiveIntensity: ei } : {}) });
export function floor(parent: THREE.Object3D, w: number, d: number, m: THREE.Material, x = 0, z = 0, y = 0) {
  const g = new THREE.PlaneGeometry(w, d);
  planeUVs(g, w, d);
  const f = mesh(g, m, parent, x, y, z, false);
  f.rotation.x = -Math.PI / 2;
  return f;
}

/** A self-lit sign (it reads in any light). depthWrite on, so depth of field treats it as where it is. */
export function sign(w: number, h: number, draw: (c: CanvasRenderingContext2D, W: number, H: number) => void, parent: THREE.Object3D, x: number, y: number, z: number, ry = 0, px = 300, glow = 1) {
  const W = Math.round(w * px);
  const H = Math.round(h * px);
  const tex = canvasTexture(W, H, (c) => draw(c, W, H));
  const m = new THREE.MeshBasicMaterial({ map: tex, toneMapped: true, transparent: false, color: new THREE.Color(glow, glow, glow) });
  const o = mesh(new THREE.PlaneGeometry(w, h), m, parent, x, y, z, false);
  o.rotation.y = ry;
  return o;
}
/** A sign whose drawing changes: call set(key, state) every frame; it redraws only when the key changes. */
export interface Live<S> { set: (s: S) => void; mesh: THREE.Mesh }
export function live<S>(w: number, h: number, px: number, draw: (c: CanvasRenderingContext2D, W: number, H: number, s: S) => void, key: (s: S) => string, parent: THREE.Object3D, x: number, y: number, z: number, ry = 0, glow = 1, init?: S): Live<S> {
  const W = Math.round(w * px);
  const H = Math.round(h * px);
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const ctx = cv.getContext('2d')!;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const m = new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(glow, glow, glow) });
  const o = mesh(new THREE.PlaneGeometry(w, h), m, parent, x, y, z, false);
  o.rotation.y = ry;
  let last = '';
  const set = (s: S) => {
    const k = key(s);
    if (k === last) return;
    last = k;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, W, H);
    draw(ctx, W, H, s);
    tex.needsUpdate = true;
  };
  if (init !== undefined) set(init);
  return { set, mesh: o };
}
/** Centered text that fits a width. */
export function text(c: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, color: string, maxW: number, weight = 900, font = 'Inter') {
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
export function star(c: CanvasRenderingContext2D, cx: number, cy: number, r: number, fill: string) {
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
export function stars(c: CanvasRenderingContext2D, x0: number, cy: number, r: number, rating: number, on = '#f2b630', off = '#5a5a66') {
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
export function lanternGlassTex() {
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
export function ironLantern(parent: THREE.Object3D, x: number, y: number, z: number, chain = 0.5, s = 1) {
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
export function pendant(parent: THREE.Object3D, x: number, y: number, z: number, cord = 0.6, col = '#2a3a32') {
  const m = std(col, 0.45, 0.4);
  mesh(new THREE.CylinderGeometry(0.008, 0.008, cord, 4), std('#1a1a1a'), parent, x, y - cord / 2, z, false);
  const sh = mesh(new THREE.ConeGeometry(0.32, 0.26, 20, 1, true), m, parent, x, y - cord - 0.1, z, false);
  (sh.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
  mesh(new THREE.SphereGeometry(0.09, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 2.2, 1.6) }), parent, x, y - cord - 0.2, z, false);
}
/** a bare bulb on a cord */
export function bareBulb(parent: THREE.Object3D, x: number, y: number, z: number, cord = 0.6) {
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
export function shafts(parent: THREE.Object3D, center: THREE.Vector3, w: number, h: number, normal: THREE.Vector3, travel: THREE.Vector3, mat: THREE.ShaderMaterial, len = 6) {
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
export function jars(parent: THREE.Object3D, x0: number, y: number, z: number, len: number, alongX = true, cols = ['#e8e2d0', '#7aa6c8', '#c8603a', '#e8c25a', '#6a9a6a', '#b85a6a', '#f2efe6', '#4a6a9a']) {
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
export function books(parent: THREE.Object3D, x0: number, y: number, z: number, len: number, alongX = true) {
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
export function rug(parent: THREE.Object3D, x: number, z: number, w: number, d: number, seed: number, a = '#7a2a2a', b2 = '#2a3a6a') {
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
export function pottedPlant(parent: THREE.Object3D, x: number, z: number, s = 1, y = 0) {
  mesh(new THREE.CylinderGeometry(0.16 * s, 0.12 * s, 0.3 * s, 14), std('#a8583a', 0.8), parent, x, y + 0.15 * s, z);
  const leaf = std('#3f7a3a', 0.7);
  for (let i = 0; i < 6; i++) {
    const b = mesh(new THREE.SphereGeometry(0.17 * s, 10, 8), leaf, parent, x + (R() - 0.5) * 0.25 * s, y + 0.42 * s + R() * 0.35 * s, z + (R() - 0.5) * 0.25 * s);
    b.scale.y = 1.25;
  }
}
export function car(parent: THREE.Object3D, x: number, z: number, ry: number, col: string, s = 1, y = 0) {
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
export function bulbString(parent: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, n: number, sag: number, mat: THREE.Material) {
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
export function windowTex(kind: 'night' | 'morning' | 'street' | 'city', seed = 1) {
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

export function crate(parent: THREE.Object3D, x: number, y: number, z: number, s: number, wood: THREE.Material, ry = 0) {
  const c = box(s, s * 0.7, s, wood, parent, x, y + s * 0.35, z);
  c.rotation.y = ry;
  return c;
}

export function sack(parent: THREE.Object3D, x: number, z: number, word: string, ry: number, s = 1) {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    pts.push(new THREE.Vector2(0.24 * s * Math.sin(Math.PI * Math.min(1, t * 1.15)) * (1 - 0.25 * t) + 0.02, t * 0.62 * s));
  }
  const g = new THREE.LatheGeometry(pts, 18);
  const tex = canvasTexture(512, 256, (c) => {
    c.fillStyle = '#d8c7a4';
    c.fillRect(0, 0, 512, 256);
    c.fillStyle = 'rgba(120,90,50,0.18)';
    for (let i = 0; i < 400; i++) c.fillRect(R() * 512, R() * 256, 3, 1);
    for (const cx of [0, 512]) text(c, word, cx, 130, 54, '#7a2e22', 230);
    c.fillStyle = '#9a3a2a';
    c.fillRect(0, 196, 512, 14);
  });
  const o = mesh(g, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 }), parent, x, 0, z);
  o.rotation.y = ry;
  o.scale.set(1, 1, 0.8);
  return o;
}

export function lantern(parent: THREE.Object3D, x: number, y: number, z: number, color = '#e8432a', word = '', s = 1) {
  const tex = canvasTexture(256, 256, (c) => {
    c.fillStyle = color;
    c.fillRect(0, 0, 256, 256);
    c.strokeStyle = 'rgba(0,0,0,0.25)';
    c.lineWidth = 3;
    for (let y2 = 20; y2 < 256; y2 += 26) {
      c.beginPath();
      c.moveTo(0, y2);
      c.lineTo(256, y2);
      c.stroke();
    }
    if (word) for (const cx of [64, 192]) text(c, word, cx, 128, 70, '#1a1010', 110, 900, 'serif');
  });
  const g = new THREE.SphereGeometry(0.22 * s, 16, 12);
  g.scale(1, 1.25, 1);
  const m = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: '#ffffff', emissiveIntensity: 1.1, roughness: 0.6 });
  mesh(g, m, parent, x, y, z, false);
  const cap = std('#1a1414', 0.6);
  mesh(new THREE.CylinderGeometry(0.12 * s, 0.12 * s, 0.05 * s, 12), cap, parent, x, y + 0.28 * s, z, false);
  mesh(new THREE.CylinderGeometry(0.12 * s, 0.12 * s, 0.05 * s, 12), cap, parent, x, y - 0.28 * s, z, false);
  return m;
}

export function bike(parent: THREE.Object3D, x: number, z: number) {
  const m = std('#2a2a30', 0.5, 0.4);
  const b = new THREE.Group();
  b.position.set(x, 0, z);
  b.rotation.y = Math.PI / 2 + (R() - 0.5) * 0.3;
  parent.add(b);
  for (const dx of [-0.5, 0.5]) mesh(new THREE.TorusGeometry(0.33, 0.03, 8, 24), m, b, dx, 0.34, 0);
  box(1.0, 0.04, 0.04, std(['#c8352a', '#2f6fd0', '#f2f0ea'][Math.floor(R() * 3)], 0.5), b, 0, 0.62, 0).rotation.z = 0.15;
  box(0.04, 0.5, 0.04, m, b, -0.2, 0.55, 0);
  box(0.3, 0.06, 0.12, m, b, -0.22, 0.82, 0);
  box(0.06, 0.06, 0.5, m, b, 0.42, 0.95, 0);
  box(0.3, 0.18, 0.28, std('#8a8a90', 0.5, 0.3), b, 0.62, 0.78, 0); // the basket
}

// ---------------------------------------------------------------- the world's shared context
export interface World {
  /** k: a lamp's own switch, set each shot (left out: on) */
  lights: { place: string; color: string; base: number; pos: THREE.Vector3; dist: number; k?: number }[];
  groups: Record<string, THREE.Group>;
  glows: { place: string; mat: THREE.MeshStandardMaterial | THREE.MeshBasicMaterial; base: number }[];
  windows: { place: string; mat: THREE.MeshBasicMaterial; night: THREE.Texture; day: THREE.Texture }[];
  shafts: { place: string; mat: THREE.ShaderMaterial; meshes: THREE.Mesh[] }[];
}
export interface Ctx extends World {
  root: THREE.Object3D;
  origin: Record<string, THREE.Vector3>;
  light: (place: string, color: string, base: number, x: number, y: number, z: number, dist?: number) => World['lights'][number];
  glow: <M extends THREE.MeshStandardMaterial | THREE.MeshBasicMaterial>(place: string, mat: M, base: number) => M;
}
/** the world to build into: ctx.root for props that move between places, group(ctx, place) for a place */
export function openWorld(scene: THREE.Object3D, P: { origin: Record<string, THREE.Vector3> }): Ctx {
  const root = new THREE.Group();
  scene.add(root);
  const ctx: Ctx = {
    root, origin: P.origin, lights: [], groups: {}, glows: [], windows: [], shafts: [],
    light: (place, color, base, x, y, z, dist = 0) => { const l = { place, color, base, pos: P.origin[place].clone().add(V(x, y, z)), dist }; ctx.lights.push(l); return l; },
    glow: (place, mat, base) => { ctx.glows.push({ place, mat, base }); return mat; },
  };
  return ctx;
}
export function group(ctx: Ctx, p: string) {
  const g = new THREE.Group();
  g.position.copy(ctx.origin[p]);
  ctx.root.add(g);
  ctx.groups[p] = g;
  return g;
}

// ---------------------------------------------------------------- rooms: walls, wallpaper, windows, pictures
/** a group to hang things in, or to show and hide together (a room then and now) */
export const grp = (parent: THREE.Object3D, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
export const noShadow = <T extends THREE.Object3D>(o: T) => { o.castShadow = false; return o; };
export const wood = (base: string, seed = 1, rotate = false) => paint('wood', { base, seed, grime: 0, rotate });

export function wallpaper(base: string, ink: string, seed = 1, kind: 'leaf' | 'stripe' | 'dot' = 'leaf') {
  const leaf = (c: CanvasRenderingContext2D, x: number, y: number) => {
    c.beginPath(); c.moveTo(x, y + 40); c.quadraticCurveTo(x + 8, y, x, y - 36); c.stroke();
    for (const s of [-1, 1]) for (const d of [-12, 14]) { c.beginPath(); c.ellipse(x + s * 17, y + d, 17, 8, -s * 0.7, 0, 7); c.fill(); }
  };
  const t = canvasTexture(512, 512, (c) => {
    c.fillStyle = base; c.fillRect(0, 0, 512, 512);
    const q = rng(seed); c.fillStyle = 'rgba(255,255,255,0.05)'; for (let i = 0; i < 500; i++) c.fillRect(q() * 512, q() * 512, 3, 9);
    c.strokeStyle = c.fillStyle = ink; c.lineWidth = 6; c.lineCap = 'round';
    if (kind === 'stripe') { for (let x = 0; x < 512; x += 64) c.fillRect(x, 0, 26, 512); return; }
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
      const cx = x * 128 + (y % 2 ? 96 : 32), cy = y * 128 + 64;
      if (kind === 'leaf') { leaf(c, cx, cy); continue; }
      c.beginPath(); c.arc(cx, cy, 13, 0, 7); c.fill();
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / 1.1, 1 / 1.1);
  return new THREE.MeshStandardMaterial({ map: t, roughness: 0.95 });
}
/** Back wall, side walls and ceiling round the place's middle. back: the z of the back wall's face. panel: boards up to 1 m, with a rail */
export function walls(g: THREE.Object3D, wall: THREE.Material, o: { width?: number; height?: number; back?: number; ceiling?: string; panel?: THREE.Material; rail?: string } = {}) {
  const { width = 5.2, height = 3.3, back = -2.3, ceiling = '#d8d0c4', panel, rail = '#fbf2dc' } = o;
  box(width + 0.4, height, 0.2, wall, g, 0, height / 2, back - 0.1);
  for (const s of [-1, 1]) noShadow(box(0.2, height, 7.5, wall, g, (s * width) / 2, height / 2, back + 3.7));
  noShadow(box(width + 0.4, 0.2, 7.5, std(ceiling, 0.9), g, 0, height + 0.1, back + 3.7));
  if (!panel) return;
  box(width - 0.2, 1.0, 0.04, panel, g, 0, 0.5, back + 0.02); box(width - 0.2, 0.07, 0.1, std(rail, 0.5), g, 0, 1.03, back + 0.05);
}
/** A framed window with a view, on a wall whose face is at z. bright: how strongly the view shines (a day 1.2, a night 0.9) */
export function windowAt(g: THREE.Object3D, tex: THREE.Texture, w: number, h: number, x: number, y: number, z: number, bright = 1, frame = '#f3ead6', curtain = '') {
  const m = new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(bright, bright, bright) }), f = std(frame, 0.6);
  mesh(new THREE.PlaneGeometry(w, h), m, g, x, y, z + 0.02, false);
  for (const s of [-1, 1]) { box(0.07, h + 0.14, 0.08, f, g, x + s * (w / 2 + 0.03), y, z + 0.05); box(w + 0.1, 0.07, 0.08, f, g, x, y + s * (h / 2 + 0.03), z + 0.045); }
  box(0.035, h, 0.05, f, g, x, y, z + 0.05); box(w, 0.035, 0.05, f, g, x, y + 0.04, z + 0.045); box(w + 0.26, 0.05, 0.18, f, g, x, y - h / 2 - 0.08, z + 0.1);
  if (curtain) for (const s of [-1, 1]) for (let i = 0; i < 4; i++) mesh(new THREE.CylinderGeometry(0.045, 0.055, h + 0.4, 10), std(curtain, 0.95), g, x + s * (w / 2 + 0.02 + i * 0.075), y - 0.05, z + 0.14);
  return m;
}
/** A picture, poster or note on a wall. frame '': none. rz: a little crooked */
export function picture(parent: THREE.Object3D, w: number, h: number, draw: (c: CanvasRenderingContext2D, W: number, H: number) => void, x: number, y: number, z: number, frame = '#6a4228', rz = 0) {
  const g = grp(parent, x, y, z); g.rotation.z = rz;
  if (frame) box(w + 0.07, h + 0.07, 0.03, std(frame, 0.6), g, 0, 0, 0.02);
  const W = Math.round(w * 500), H = Math.round(h * 500);
  mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: canvasTexture(W, H, (c) => draw(c, W, H)), roughness: 0.9 }), g, 0, 0, 0.046, false);
  return g;
}
