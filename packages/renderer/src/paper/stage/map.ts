// The map that unfolds on a table: accordion strips with a drawn valley, and little things that pop up on it.
import * as THREE from "three";
import { hash, rng, TAU } from "../../flat/geom";
import { printedMaterial, type Weather } from "./card";
import { meshOf, rising, type Clock, type Piece } from "./rise";
import { cottage, flag } from "./buildings";
import { crown, fir, sticks } from "./trees";

const N = 8;
function drawn(): THREE.CanvasTexture {
  const [W, H] = [1200, 760];
  const canvas = new OffscreenCanvas(W, H);
  const c = canvas.getContext("2d")!;
  const r = rng(91);
  c.fillStyle = "#e9dbb4"; c.fillRect(0, 0, W, H);
  const patch = (x: number, y: number, s: number, ink: string) => { c.fillStyle = ink; c.beginPath(); for (let i = 0; i <= 40; i++) { const a = (i / 40) * TAU; const q = s * (1 + 0.2 * Math.sin(a * 3 + x) + 0.1 * Math.sin(a * 7 + y)); c.lineTo(x + Math.cos(a) * q * 1.4, y + Math.sin(a) * q); } c.fill(); };
  for (let i = 0; i < 16; i++) patch(r() * W, r() * H, 50 + r() * 90, ["#a9bb62", "#8fa84c", "#c6b878", "#b9c981"][i % 4]);
  c.lineCap = "round";
  const line = (x: number, ink: string, w: number, amp: number, dash: number[] = []) => { c.strokeStyle = ink; c.lineWidth = w; c.setLineDash(dash); c.beginPath(); for (let y = -20; y <= H + 20; y += 20) c.lineTo(x + amp * Math.sin(y * 0.011 + x) + amp * 0.4 * Math.sin(y * 0.027), y); c.stroke(); c.setLineDash([]); };
  line(420, "#5f93a8", 26, 90); line(800, "#b3452c", 9, 60, [30, 18]); line(620, "#8a6a44", 6, 120);
  c.strokeStyle = "rgba(120,85,45,0.45)"; c.lineWidth = 3;
  for (let i = 0; i < 9; i++) { const [x, y] = [r() * W, r() * H]; for (let j = 1; j < 4; j++) { c.beginPath(); c.ellipse(x, y, j * 30, j * 19, hash(i), 0, TAU); c.stroke(); } }
  for (let i = 0; i < 1600; i++) { const [x, y] = [r() * W, r() * H]; c.strokeStyle = r() > 0.5 ? "rgba(80,50,20,0.14)" : "rgba(255,255,255,0.16)"; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 22, y + 8); c.stroke(); }
  c.strokeStyle = "#f6ecd0"; c.lineWidth = 26; c.strokeRect(0, 0, W, H);
  const t = new THREE.CanvasTexture(canvas as unknown as HTMLCanvasElement);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

export function mapPiece(card: THREE.Material, weather: Weather, o: { x: number; y: number; z: number; w: number; d: number; delay: number }): Piece {
  const group = new THREE.Group();
  group.position.set(o.x, o.y, o.z);
  const mat = printedMaterial(weather, drawn());
  const sw = o.w / N;
  const strips = Array.from({ length: N }, (_, i) => {
    const g = new THREE.PlaneGeometry(sw, o.d);
    const uv = g.attributes.uv;
    for (let j = 0; j < uv.count; j++) uv.setX(j, (i + uv.getX(j)) / N);
    g.rotateX(-Math.PI / 2).translate(sw / 2, 0, 0);
    const m = new THREE.Mesh(g, mat);
    m.castShadow = m.receiveShadow = true;
    const hinge = new THREE.Group();
    hinge.add(m); group.add(hinge);
    return hinge;
  });
  const bits: { x: number; z: number; g: THREE.Group }[] = [];
  const put = (u: number, v: number, s: number, ...m: THREE.Mesh[]) => { const g = new THREE.Group(); g.add(...m); g.position.set((u - 0.5) * o.w, 0.012, (v - 0.5) * o.d); g.userData.s = s; g.rotation.y = hash(u, v) * 2 - 1; group.add(g); bits.push({ x: u, z: v, g }); };
  [[0.1, 0.2], [0.17, 0.42], [0.07, 0.6], [0.9, 0.25], [0.83, 0.42], [0.94, 0.6], [0.24, 0.17]].forEach(([u, v], i) => put(u, v, 0.135, meshOf(fir(2.2, i + 3), card)));
  [[0.13, 0.8], [0.88, 0.8], [0.76, 0.2]].forEach(([u, v], i) => put(u, v, 0.14, meshOf(sticks(1.9, i + 2), card), meshOf(crown(1.9, (i % 3) as 0 | 1 | 2, i + 5), card)));
  [[0.3, 0.72], [0.7, 0.75]].forEach(([u, v], i) => put(u, v, 0.15, meshOf(cottage(i + 1), card)));
  put(0.5, 0.82, 0.16, meshOf(flag("#c03a26"), card));
  return { group, delay: o.delay, pose(c: Clock) {
    const k = Math.min(1.0, rising(c.up / 1.35)) * (1 - Math.min(1, Math.max(0, c.down / 0.5)));
    const a = (1 - k) * 1.35 + 0.035;
    group.visible = c.up > 0 && k > 0.01;
    let x = (-o.w / 2) * Math.cos(a);
    strips.forEach((s, i) => { const up = i % 2 === 0 ? 1 : -1; s.position.set(x, i % 2 === 0 ? 0 : Math.sin(a) * sw, 0); s.rotation.z = up * a; x += Math.cos(a) * sw; });
    bits.forEach((b, i) => { const g = rising(c.up - 0.75 - i * 0.07) * (1 - Math.min(1, Math.max(0, c.down / 0.3))); b.g.visible = g > 0.01; b.g.scale.set(b.g.userData.s * Math.min(1, g * 1.4), b.g.userData.s * Math.max(0.001, g), b.g.userData.s * Math.min(1, g * 1.4)); });
  } };
}
