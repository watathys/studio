// Kewpie: the story's props. The jar, the modern bottle, the carton, the cartoon baby (our own drawing, after the public
// 1909 idea of a baby with a tuft of hair; plain lettering, no company logo), yen, eggs, bowls, cut-out marks.
import * as THREE from 'three';
import { canvasTexture } from '../../engine/paint';
import { PEOPLE } from '../../engine/people';
import { box, mesh, R, sign, std, text, V } from './kit';

type C2 = CanvasRenderingContext2D;
/** the look's own ink */
export const INK = PEOPLE.ink;

/** the cartoon baby's head: centre (x, y), radius r */
export function drawBaby(c: C2, x: number, y: number, r: number, skin = '#fbe6d2') {
  c.save();
  c.translate(x, y);
  c.scale(r / 100, r / 100);
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.strokeStyle = INK;
  c.fillStyle = '#e0a050';
  c.lineWidth = 8;
  c.beginPath(); // the tuft: one curl on top
  c.moveTo(-26, -84);
  c.quadraticCurveTo(-30, -140, 8, -152);
  c.quadraticCurveTo(-2, -128, 26, -88);
  c.closePath();
  c.fill();
  c.stroke();
  for (const s of [-1, 1]) {
    c.beginPath(); // a small curl at each side
    c.moveTo(s * 86, -34);
    c.quadraticCurveTo(s * 126, -40, s * 116, 2);
    c.quadraticCurveTo(s * 104, 0, s * 92, 16);
    c.closePath();
    c.fill();
    c.stroke();
  }
  c.fillStyle = skin;
  c.beginPath();
  c.ellipse(0, 0, 100, 94, 0, 0, Math.PI * 2);
  c.fill();
  c.lineWidth = 9;
  c.stroke();
  c.fillStyle = 'rgba(240,120,120,0.55)';
  for (const s of [-1, 1]) {
    c.beginPath();
    c.ellipse(s * 62, 34, 19, 13, 0, 0, Math.PI * 2);
    c.fill();
  }
  for (const s of [-1, 1]) {
    c.fillStyle = '#ffffff';
    c.beginPath();
    c.ellipse(s * 34, 4, 19, 24, 0, 0, Math.PI * 2);
    c.fill();
    c.lineWidth = 5;
    c.stroke();
    c.fillStyle = INK;
    c.beginPath();
    c.ellipse(s * 34 + 7, 6, 10, 15, 0, 0, Math.PI * 2); // eyes glancing to one side
    c.fill();
    c.fillStyle = '#ffffff';
    c.beginPath();
    c.arc(s * 34 + 10, 0, 4, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.arc(s * 34, -34, 7, 0, Math.PI * 2);
    c.fillStyle = INK;
    c.fill();
  }
  c.lineWidth = 7;
  c.beginPath();
  c.arc(0, 30, 27, 0.25, Math.PI - 0.25);
  c.stroke();
  c.restore();
}

export function drawLabel(c: C2, W: number, H: number) {
  c.fillStyle = '#fbf3dc';
  c.fillRect(0, 0, W, H);
  c.strokeStyle = '#c8202e';
  c.lineWidth = H * 0.035;
  c.strokeRect(H * 0.04, H * 0.04, W - H * 0.08, H - H * 0.08);
  drawBaby(c, W / 2, H * 0.4, H * 0.19);
  text(c, 'KEWPIE', W / 2, H * 0.71, H * 0.2, '#c8202e', W * 0.86);
  text(c, 'MAYONNAISE', W / 2, H * 0.87, H * 0.1, '#1d3a6a', W * 0.8);
}
let labelTex: THREE.CanvasTexture | null = null;
const labelT = () => (labelTex ??= canvasTexture(720, 640, (c) => drawLabel(c, 720, 640)) as THREE.CanvasTexture);

const CREAM = '#f2dc98';
/** the 1925 glass jar: 0.16 m tall at s = 1 (cartoon size), label facing +z. Returns the group and its label. */
export function jar(parent: THREE.Object3D, x: number, y: number, z: number, s = 1, o: { open?: boolean; ry?: number } = {}) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.scale.setScalar(s);
  g.rotation.y = o.ry ?? 0;
  parent.add(g);
  const glass = new THREE.MeshPhysicalMaterial({ color: CREAM, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.15 });
  const prof = [[0, 0], [0.058, 0], [0.066, 0.008], [0.066, 0.112], [0.058, 0.126], [0.05, 0.13], [0.05, 0.138]].map(([r, h]) => new THREE.Vector2(r, h));
  mesh(new THREE.LatheGeometry(prof, 32), glass, g);
  const label = mesh(new THREE.CylinderGeometry(0.0685, 0.0685, 0.092, 36, 1, true, -0.95, 1.9), new THREE.MeshStandardMaterial({ map: labelT(), roughness: 0.75 }), g, 0, 0.06, 0, false);
  if (o.open) {
    mesh(new THREE.SphereGeometry(0.048, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), std('#fbf0c8', 0.35), g, 0, 0.13, 0).scale.y = 0.55;
  } else {
    mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.03, 32), std('#c8202e', 0.35, 0.3), g, 0, 0.152, 0);
  }
  return { g, label };
}

/** rows of jars as instances (shelves) */
export function jarRow(parent: THREE.Object3D, pts: THREE.Vector3[], s = 1, ry = 0) {
  const parts: [THREE.BufferGeometry, THREE.Material, number][] = [
    [new THREE.CylinderGeometry(0.066, 0.066, 0.13, 20), std(CREAM, 0.25), 0.065],
    [new THREE.CylinderGeometry(0.0685, 0.0685, 0.092, 24, 1, true, -0.95, 1.9), new THREE.MeshStandardMaterial({ map: labelT(), roughness: 0.75 }), 0.06],
    [new THREE.CylinderGeometry(0.056, 0.056, 0.03, 20), std('#c8202e', 0.35, 0.3), 0.15],
  ];
  const m = new THREE.Matrix4();
  for (const [geo, mat, dy] of parts) {
    const im = new THREE.InstancedMesh(geo, mat, pts.length);
    pts.forEach((p, i) => {
      m.compose(p.clone().add(V(0, dy * s, 0)), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), ry), V(s, s, s));
      im.setMatrixAt(i, m);
    });
    im.castShadow = true;
    parent.add(im);
  }
}

/** today's soft squeeze bottle with a red cap, as instances */
let bottleM: THREE.MeshStandardMaterial | null = null;
export function squeeze(parent: THREE.Object3D, pts: THREE.Vector3[], s = 1, ry = 0) {
  bottleM ??= new THREE.MeshStandardMaterial({
    roughness: 0.35,
    map: canvasTexture(1024, 512, (c) => {
      c.fillStyle = '#f6e6a8';
      c.fillRect(0, 0, 1024, 512);
      for (const x of [0, 1024, 512]) {
        c.fillStyle = '#fdf8e6';
        c.beginPath();
        c.roundRect(x - 165, 175, 330, 285, 26);
        c.fill();
        drawBaby(c, x, 272, 56);
        text(c, 'KEWPIE', x, 385, 78, '#c8202e', 290);
        text(c, 'MAYONNAISE', x, 432, 34, '#1d3a6a', 270);
      }
    }),
  });
  const prof = [[0, 0], [0.05, 0], [0.062, 0.012], [0.064, 0.1], [0.06, 0.17], [0.045, 0.21], [0.024, 0.235], [0.022, 0.245]].map(([r, h]) => new THREE.Vector2(r, h));
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  for (const [geo, mat, dy] of [[new THREE.LatheGeometry(prof, 24), bottleM, 0], [new THREE.CylinderGeometry(0.022, 0.034, 0.055, 18), std('#d8202e', 0.35), 0.268]] as [THREE.BufferGeometry, THREE.Material, number][]) {
    const im = new THREE.InstancedMesh(geo, mat, pts.length);
    pts.forEach((p, i) => {
      q.setFromAxisAngle(V(0, 1, 0), ry + ((i * 37) % 11 - 5) * 0.02);
      m.compose(p.clone().add(V(0, dy * s, 0)), q, V(s, s, s));
      im.setMatrixAt(i, m);
    });
    im.castShadow = true;
    parent.add(im);
  }
}

export const cartonMat = () =>
  new THREE.MeshStandardMaterial({
    roughness: 0.9,
    map: canvasTexture(340, 260, (c) => {
      c.fillStyle = '#c89a62';
      c.fillRect(0, 0, 340, 260);
      c.fillStyle = 'rgba(90,50,20,0.16)';
      for (let i = 0; i < 260; i++) c.fillRect(R() * 340, R() * 260, 14, 1.5);
      c.fillStyle = '#7a4a26';
      for (const [x, y, w, h] of [[0, 0, 340, 7], [0, 253, 340, 7], [0, 0, 7, 260], [333, 0, 7, 260]]) c.fillRect(x, y, w, h);
      c.fillStyle = '#fbf3dc';
      c.fillRect(34, 48, 272, 164);
      drawBaby(c, 170, 108, 36);
      text(c, 'KEWPIE', 170, 172, 52, '#c8202e', 240);
      text(c, 'MAYONNAISE', 170, 200, 18, '#1d3a6a', 230);
    }),
  });

/** a doll of the cartoon baby: round head with a painted face, a small body, open arms. Faces +z. 0.62 m at s = 1 */
let faceT: THREE.CanvasTexture | null = null;
/** a cut-out in the outline pass: its own shape, so lines of things behind never draw over it */
function cutNormal(o: THREE.Mesh, map: THREE.Texture) {
  o.userData.normalMaterial = new THREE.ShaderMaterial({
    uniforms: { map: { value: map } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform sampler2D map; varying vec2 vUv; void main() { if (texture2D(map, vUv).a < 0.5) discard; gl_FragColor = vec4(0.5, 0.5, 1.0, 1.0); }',
    side: THREE.DoubleSide,
  });
}

export function doll(parent: THREE.Object3D, x: number, y: number, z: number, s = 1, ry = 0, sash = '#c8202e') {
  faceT ??= canvasTexture(512, 512, (c) => {
    c.clearRect(0, 0, 512, 512);
    drawBaby(c, 256, 292, 172);
  }) as THREE.CanvasTexture;
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = ry;
  g.scale.setScalar(s);
  parent.add(g);
  const skin = std('#f8dcc4', 0.45);
  const body = new THREE.LatheGeometry([[0, 0], [0.07, 0], [0.1, 0.05], [0.105, 0.12], [0.07, 0.22], [0.04, 0.27]].map(([r, h]) => new THREE.Vector2(r, h)), 20);
  mesh(body, skin, g, 0, 0.06, 0);
  mesh(new THREE.TorusGeometry(0.098, 0.022, 8, 24), std(sash, 0.6), g, 0, 0.2, 0).rotation.x = Math.PI / 2;
  for (const k of [-1, 1]) {
    const arm = mesh(new THREE.CapsuleGeometry(0.026, 0.1, 4, 10), skin, g, k * 0.125, 0.26, 0.01);
    arm.rotation.z = -k * 1.05;
    mesh(new THREE.SphereGeometry(0.042, 12, 8), skin, g, k * 0.05, 0.045, 0.02).scale.y = 0.9;
    const wing = mesh(new THREE.SphereGeometry(0.05, 12, 8), std('#8ab8e8', 0.5), g, k * 0.07, 0.3, -0.07);
    wing.scale.set(1, 0.6, 0.3);
  }
  mesh(new THREE.SphereGeometry(0.13, 24, 18), skin, g, 0, 0.47, -0.0);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.56), new THREE.MeshBasicMaterial({ map: faceT, alphaTest: 0.5, color: new THREE.Color(0.8, 0.76, 0.7) }));
  face.position.set(0, 0.5, 0.155);
  cutNormal(face, faceT);
  g.add(face);
  return g;
}

/** a cut-out mark (a "?", a heart, a thought bubble): hard-edged, always faces +z */
export function cutout(parent: THREE.Object3D, w: number, h: number, draw: (c: C2, W: number, H: number) => void, x: number, y: number, z: number, glow = 0.85, px = 400) {
  const W = Math.round(w * px), H = Math.round(h * px);
  const map = canvasTexture(W, H, (c) => draw(c, W, H));
  const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, alphaTest: 0.5, side: THREE.DoubleSide, color: new THREE.Color(glow, glow, glow) }));
  o.position.set(x, y, z);
  cutNormal(o, map);
  parent.add(o);
  return o;
}
export function drawQ(c: C2, W: number, H: number) {
  c.lineJoin = 'round';
  c.font = `900 ${H * 0.86}px Inter`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.strokeStyle = INK;
  c.lineWidth = H * 0.13;
  c.strokeText('?', W / 2, H * 0.54);
  c.fillStyle = '#ffd34a';
  c.fillText('?', W / 2, H * 0.54);
}
export function drawHeart(c: C2, W: number, H: number) {
  const s = W * 0.27, x = W / 2, y = H * 0.44;
  c.beginPath();
  c.moveTo(x, y + s * 1.25);
  c.bezierCurveTo(x - s * 2.1, y - s * 0.1, x - s * 0.9, y - s * 1.5, x, y - s * 0.45);
  c.bezierCurveTo(x + s * 0.9, y - s * 1.5, x + s * 2.1, y - s * 0.1, x, y + s * 1.25);
  c.fillStyle = '#e8384a';
  c.fill();
  c.lineWidth = W * 0.055;
  c.strokeStyle = INK;
  c.lineJoin = 'round';
  c.stroke();
}

/** banded bundles of old yen notes, stacked */
export function yen(parent: THREE.Object3D, x: number, y: number, z: number, n: number, ry = 0) {
  const note = new THREE.MeshStandardMaterial({
    roughness: 0.85,
    map: canvasTexture(360, 200, (c) => {
      c.fillStyle = '#cfdcb4';
      c.fillRect(0, 0, 360, 200);
      c.strokeStyle = '#3a5a3a';
      c.lineWidth = 9;
      c.strokeRect(12, 12, 336, 176);
      c.fillStyle = '#f6eed2';
      c.fillRect(140, 0, 80, 200);
      text(c, '¥', 75, 104, 96, '#2e4e30', 90);
      text(c, '¥', 285, 104, 96, '#2e4e30', 90);
      text(c, '円', 180, 104, 58, '#a02a2a', 70, 900, 'serif');
    }),
  });
  const side = new THREE.MeshStandardMaterial({
    roughness: 0.9,
    map: canvasTexture(420, 130, (c) => {
      c.fillStyle = '#a9c795';
      c.fillRect(0, 0, 420, 130);
      c.fillStyle = 'rgba(40,80,50,0.5)';
      for (let k = 0; k < 7; k++) c.fillRect(0, 12 + k * 17, 420, 4);
      c.fillStyle = '#fbf3da';
      c.fillRect(135, 0, 150, 130);
      text(c, '¥', 210, 70, 104, '#c02a2a', 120);
    }),
  });
  const edge = std('#a9c795', 0.9);
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = ry;
  parent.add(g);
  for (let i = 0; i < n; i++) {
    const b = mesh(new THREE.BoxGeometry(0.23, 0.07, 0.125), [edge, edge, note, note, side, side], g, ((i * 13) % 5 - 2) * 0.004, 0.036 + i * 0.074, ((i * 7) % 5 - 2) * 0.003);
    b.rotation.y = ((i * 29) % 9 - 4) * 0.018;
  }
  return g;
}

export function bowl(parent: THREE.Object3D, x: number, y: number, z: number, r: number, col: string, fill: THREE.Material | null, fillY = 0.62) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  const pr = [[0.42, 0], [0.5, 0.05], [0.8, 0.3], [0.96, 0.62], [1.0, 0.74], [0.95, 0.74], [0.9, 0.6], [0.72, 0.3], [0.35, 0.1], [0, 0.08]].map(([a, b]) => new THREE.Vector2(a * r, b * r));
  const m = std(col, 0.35);
  m.side = THREE.DoubleSide;
  mesh(new THREE.LatheGeometry(pr, 40), m, g);
  mesh(new THREE.TorusGeometry(r * 0.985, r * 0.022, 8, 48), std('#2f5a9a', 0.4), g, 0, r * 0.745, 0).rotation.x = Math.PI / 2;
  if (fill) mesh(new THREE.CircleGeometry(r * 0.89, 40), fill, g, 0, r * fillY, 0, false).rotation.x = -Math.PI / 2;
  return g;
}

export function egg(parent: THREE.Object3D, x: number, y: number, z: number, s = 1, tip = 0) {
  const e = mesh(new THREE.SphereGeometry(0.045 * s, 16, 12), std(['#f6efe2', '#e8c8a0'][Math.floor(R() * 2)], 0.6), parent, x, y + 0.05 * s, z);
  e.scale.y = 1.28;
  e.rotation.z = tip;
  return e;
}

export function yolk(parent: THREE.Object3D, x: number, y: number, z: number, r = 0.05) {
  const o = mesh(new THREE.SphereGeometry(r, 20, 14), new THREE.MeshPhysicalMaterial({ color: '#f6a014', roughness: 0.18, clearcoat: 1 }), parent, x, y, z);
  o.scale.y = 0.62;
  return o;
}

/** a framed wooden board with a self-lit face that has real depth behind it */
export function board(parent: THREE.Object3D, w: number, h: number, draw: (c: C2, W: number, H: number) => void, x: number, y: number, z: number, ry = 0, glow = 0.8, frame = '#5a3a22', px = 300) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = ry;
  parent.add(g);
  box(w + 0.1, h + 0.1, 0.05, std(frame, 0.7), g, 0, 0, 0);
  sign(w, h, draw, g, 0, 0, 0.04, 0, px, glow);
  return g;
}
