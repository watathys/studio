// Ported from the Lantern Pro engine: templates/lantern-pro/guinness-kit/gprops.ts
// (c) Thys; engine lineage MIT, see packages/renderer/LICENSE and THIRD_PARTY_NOTICES.md. Do not import from the reference folder at runtime.
// "A Beer Company Wrote the World's Best-Selling Book" (lantern-pro): props and drawings. All original.
// The book appears only as plain words in a generic serif ("THE GUINNESS BOOK OF RECORDS") on a plain green cover;
// no real logo, harp or cover design. The stout is an unlabelled pint glass.
import * as THREE from "three";
import { Pen } from "./toon";
import { rnd } from "./paintkit";
import { lam, phong, box, cyl, sh, ctex, SANS } from "./pockyprops";

export { lam, phong, box, cyl, sh, ctex, SANS };
export const SERIF = "Georgia, 'Times New Roman', serif";
export const GREEN = "#2f7a3a", GREEN_D = "#1f5a2a", GOLD = "#e8c86a", CREAM = "#f4ecd6", INKC = "#241726", RED = "#c8242a";
const T = (g: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, col: string, font = SERIF, weight = "bold") => {
  g.fillStyle = col; g.font = `${weight} ${size}px ${font}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(s, x, y); };

// ---------------- the book ----------------
/** cover art (W x H canvas): green cloth, gold frame, the title in plain serif words */
export const drawCover = (g: CanvasRenderingContext2D, W: number, H: number) => {
  g.fillStyle = GREEN; g.fillRect(0, 0, W, H);
  for (let k = 0; k < 400; k++) { g.fillStyle = rnd(k, 1) > 0.5 ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.05)"; g.fillRect(W * rnd(k, 2), H * rnd(k, 3), 3, 3); }
  g.fillStyle = GREEN_D; g.fillRect(0, 0, W * 0.07, H);
  g.strokeStyle = GOLD; g.lineWidth = W * 0.018; g.strokeRect(W * 0.14, H * 0.05, W * 0.78, H * 0.9);
  T(g, "THE", W * 0.53, H * 0.2, H * 0.07, GOLD);
  T(g, "GUINNESS", W * 0.53, H * 0.33, H * 0.105, GOLD);
  T(g, "BOOK OF", W * 0.53, H * 0.47, H * 0.075, GOLD);
  T(g, "RECORDS", W * 0.53, H * 0.6, H * 0.1, GOLD);
  g.fillStyle = GOLD; g.fillRect(W * 0.3, H * 0.7, W * 0.46, H * 0.008);
  T(g, "1955", W * 0.53, H * 0.82, H * 0.06, GOLD);
};
const ENTRIES = ["TALLEST MAN", "FASTEST BIRD", "STRONGEST MAN", "LONGEST RIVER", "HEAVIEST PIG", "OLDEST TREE", "BIGGEST PIE", "LOUDEST SNORE", "DEEPEST LAKE", "HIGHEST JUMP", "LONGEST BEARD", "FASTEST RUNNER"];
/** one page of records: a heading, entry lines, a little figure and the page number at the foot */
const drawPage = (g: CanvasRenderingContext2D, x0: number, W: number, H: number, n: number) => {
  g.fillStyle = CREAM; g.fillRect(x0, 0, W, H);
  const e = ENTRIES[n % ENTRIES.length];
  T(g, e, x0 + W / 2, H * 0.1, W * 0.085, "#2a2a34");
  g.fillStyle = "#2a2a34"; g.fillRect(x0 + W * 0.15, H * 0.15, W * 0.7, H * 0.006);
  g.fillStyle = "#8a8078"; for (let k = 0; k < 9; k++) g.fillRect(x0 + W * 0.12, H * (0.22 + k * 0.055), W * (k % 3 === 2 ? 0.45 : 0.76), H * 0.014);
  // a small engraving
  g.strokeStyle = "#5a5048"; g.lineWidth = W * 0.012; g.strokeRect(x0 + W * 0.25, H * 0.71, W * 0.5, H * 0.16);
  g.fillStyle = "#7a7068"; g.beginPath(); g.ellipse(x0 + W * 0.5, H * 0.8, W * 0.12, H * 0.04, 0, 0, 7); g.fill();
  T(g, String(n), x0 + W / 2, H * 0.94, W * 0.09, n === 198 ? RED : "#4a4048", SERIF, n === 198 ? "bold" : "normal");
};
const spreadCache = new Map<number, THREE.CanvasTexture>();
/** spread texture: left page n-1, right page n (odd/even pairs); 1280 x 860 */
const spread = (n: number) => { let t = spreadCache.get(n); if (!t) { t = ctex(1280, 860, (g) => { drawPage(g, 0, 640, 860, n - 1); drawPage(g, 640, 640, 860, n);
  g.fillStyle = "rgba(0,0,0,0.14)"; g.fillRect(610, 0, 60, 860); }); spreadCache.set(n, t); } return t; };
const halfCache = new Map<string, THREE.Texture>();
const pageTex = (n: number, right: boolean) => { const k = `${n}|${right}`; let t = halfCache.get(k); if (!t) { t = spread(n).clone(); t.needsUpdate = true; t.repeat.set(0.5, 1); t.offset.set(right ? 0.5 : 0, 0); halfCache.set(k, t); } return t; };

/** the record book lying open (spine along local z, pages in x). show(n) = spread n-1 | n; flip(a, b, k) turns a leaf */
export class OpenBook {
  root = new THREE.Group(); readonly W: number; readonly H: number;
  private L: THREE.MeshLambertMaterial; private Rm: THREE.MeshLambertMaterial; private F: THREE.MeshLambertMaterial; private B: THREE.MeshLambertMaterial;
  private pivot = new THREE.Group();
  constructor(W = 0.16, H = 0.23) {
    this.W = W; this.H = H;
    const cl = lam({ color: GREEN }), cream = lam({ color: "#efe6cc" });
    for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.BoxGeometry(W + 0.012, 0.006, H + 0.014), cl); b.position.set(s * (W / 2 + 0.002), 0.003, 0); this.root.add(b);
      const blk = new THREE.Mesh(new THREE.BoxGeometry(W - 0.004, 0.018, H - 0.004), cream); blk.position.set(s * (W / 2), 0.015, 0); this.root.add(blk); }
    const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, H + 0.014, 10), cl); spine.rotation.x = Math.PI / 2; spine.position.y = 0.006; this.root.add(spine);
    const plane = (m: THREE.Material, x: number, y: number) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.006, H - 0.006), m); p.rotation.x = -Math.PI / 2; p.position.set(x, y, 0); return p; };
    this.L = lam({ map: pageTex(2, false) }); this.Rm = lam({ map: pageTex(2, true) });
    this.root.add(plane(this.L, -W / 2, 0.0245), plane(this.Rm, W / 2, 0.0245));
    this.F = lam({ map: pageTex(2, true) }); this.B = lam({ map: pageTex(4, false) });
    const f = plane(this.F, W / 2 - 0.002, 0.0002), b2 = plane(this.B, W / 2 - 0.002, -0.0002); b2.rotation.x = Math.PI / 2; b2.scale.x = -1;
    this.pivot.add(f, b2); this.pivot.position.y = 0.025; this.root.add(this.pivot); this.pivot.visible = false;
    this.root.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  }
  private set(m: THREE.MeshLambertMaterial, t: THREE.Texture) { if (m.map !== t) { m.map = t; m.needsUpdate = true; } }
  show(n: number) { this.pivot.visible = false; this.set(this.L, pageTex(n, false)); this.set(this.Rm, pageTex(n, true)); }
  /** turn the right leaf of spread a over to spread b, k 0..1 */
  flip(a: number, b: number, k: number) {
    if (k <= 0) return this.show(a); if (k >= 1) return this.show(b);
    this.set(this.L, pageTex(a, false)); this.set(this.Rm, pageTex(b, true)); this.set(this.F, pageTex(a, true)); this.set(this.B, pageTex(b, false));
    this.pivot.visible = true; const e = k * k * (3 - 2 * k); this.pivot.rotation.z = Math.PI * e; this.pivot.position.y = 0.025 + 0.012 * Math.sin(Math.PI * e);
  }
  /** riffle from page a to page b over u 0..1 (one leaf in motion at a time, even page numbers) */
  riffle(a: number, b: number, u: number) {
    const n = Math.max(1, Math.round((b - a) / 2)), x = Math.max(0, Math.min(1, u)) * n, i = Math.min(n - 1, Math.floor(x)), k = x - i;
    if (u >= 1) return this.show(b); const p0 = a + 2 * i; this.flip(p0, p0 + 2, k);
  }
}
let coverTex: THREE.CanvasTexture | null = null;
const cover = () => coverTex ?? (coverTex = ctex(600, 840, (g) => drawCover(g, 600, 840)));
/** a closed copy (origin at the centre of its bottom face, cover facing +y). s scales a 0.16 x 0.23 x 0.035 m book */
export const makeClosedBook = (s = 1) => {
  const g = new THREE.Group(); const cl = lam({ color: GREEN }), edge = lam({ color: "#efe6cc" }), top = lam({ map: cover() }), spineM = lam({ color: GREEN_D });
  const b = new THREE.Mesh(new THREE.BoxGeometry(0.16 * s, 0.035 * s, 0.23 * s), [edge, spineM, top, cl, edge, edge]); b.position.y = 0.0175 * s; g.add(sh(b)); return g;
};
/** a copy standing up, cover facing +z (origin bottom centre) */
export const makeStandingBook = (s = 1) => { const g = new THREE.Group(), b = makeClosedBook(s); b.rotation.x = Math.PI / 2; b.position.set(0, 0.115 * s, -0.0175 * s); g.add(b); return g; };
/** closed copies stacked in a neat pile (origin base centre) */
export const makeBookPile = (n = 8, cols = 2, s = 1) => {
  const g = new THREE.Group(); const cl = lam({ color: GREEN }), edge = lam({ color: "#efe6cc" }), top = lam({ map: cover() }), spineM = lam({ map: spineTex() });
  for (let i = 0; i < n; i++) { const c = i % cols, l = Math.floor(i / cols);
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.16 * s, 0.035 * s, 0.23 * s), [edge, spineM, top, cl, edge, edge]);
    b.position.set((c - (cols - 1) / 2) * 0.175 * s + 0.01 * (rnd(i, 1) - 0.5), (0.0175 + l * 0.036) * s, 0.01 * (rnd(i, 2) - 0.5)); b.rotation.y = 0.1 * (rnd(i, 3) - 0.5); g.add(sh(b)); }
  return g;
};
/** the towering stack of copies (instanced): a stepped tower of books, w x d books per layer, layers tall */
export const makeBookTower = (layers = 60, s = 2.2) => {
  const g = new THREE.Group(); const geo = new THREE.BoxGeometry(0.16 * s, 0.035 * s, 0.23 * s);
  const mats = [lam({ color: "#efe6cc" }), lam({ color: GREEN_D }), lam({ map: cover() }), lam({ color: GREEN }), lam({ map: spineTex() }), lam({ map: spineTex() })];
  const pts: THREE.Matrix4[] = []; const q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  for (let l = 0; l < layers; l++) { const n = l < layers * 0.5 ? 6 : l < layers * 0.8 ? 4 : 2, m = l < layers * 0.5 ? 3 : l < layers * 0.8 ? 2 : 1;
    for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) { e.set(0, 0.08 * (rnd(l * 31 + i * 7 + k, 2) - 0.5) + (l % 2 ? Math.PI / 2 : 0) * 0, 0); q.setFromEuler(e);
      v.set((i - (n - 1) / 2) * 0.17 * s + 0.012 * (rnd(l, i + 3) - 0.5), (0.0175 + l * 0.036) * s, (k - (m - 1) / 2) * 0.24 * s + 0.012 * (rnd(l, k + 9) - 0.5)); pts.push(new THREE.Matrix4().compose(v.clone(), q.clone(), one)); } }
  const im = new THREE.InstancedMesh(geo, mats, pts.length); pts.forEach((m, i) => im.setMatrixAt(i, m)); im.castShadow = true; im.receiveShadow = true; g.add(im);
  g.userData.height = layers * 0.036 * s; return g;
};

let spineT: THREE.CanvasTexture | null = null;
/** the spine seen from the side: green cloth with two gold rules and the title in tiny gold capitals */
export const spineTex = () => spineT ?? (spineT = ctex(512, 64, (g) => { g.fillStyle = GREEN_D; g.fillRect(0, 0, 512, 64); g.fillStyle = GOLD; g.fillRect(20, 10, 472, 4); g.fillRect(20, 50, 472, 4); T(g, "GUINNESS BOOK OF RECORDS", 256, 33, 26, GOLD); }));
// ---------------- the pint ----------------
/** a pint glass of stout with a cream head (origin base centre), ~0.15 m tall; fill 0..1 */
export const makePint = (fill = 1) => {
  const g = new THREE.Group();
  const glass = new THREE.MeshPhongMaterial({ color: "#e8f0f4", specular: "#ffffff", shininess: 180, transparent: true, opacity: 0.35 });
  const stout = new THREE.MeshPhongMaterial({ color: "#1a0e0c", specular: "#8a5a3a", shininess: 60, emissive: "#0a0403" });
  const head = lam({ color: "#efe0bc" });
  const h = 0.15 * fill;
  g.add(sh(new THREE.Mesh(new THREE.CylinderGeometry(0.041, 0.031, h * 0.86, 20), stout)).translateY(h * 0.43));
  g.add(sh(new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.0405, h * 0.14, 20), head)).translateY(h * 0.93));
  const gl = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.034, 0.158, 20, 1, true), glass); gl.position.y = 0.079; g.add(gl);
  return g;
};
/** pint held in a puppet hand (canvas units: card 600 x 1000) */
export const drawPint2D = (g: CanvasRenderingContext2D, x: number, y: number, s = 1) => {
  g.save(); g.translate(x, y); g.scale(s, s); g.lineJoin = "round";
  g.beginPath(); g.moveTo(-34, -118); g.lineTo(34, -118); g.lineTo(26, 14); g.lineTo(-26, 14); g.closePath(); g.fillStyle = "#1c1012"; g.fill(); g.lineWidth = 9; g.strokeStyle = INKC; g.stroke();
  g.beginPath(); g.moveTo(-32, -116); g.lineTo(32, -116); g.lineTo(31, -94); g.lineTo(-31, -94); g.closePath(); g.fillStyle = "#f2e4c4"; g.fill();
  g.strokeStyle = "rgba(255,235,210,0.35)"; g.lineWidth = 6; g.beginPath(); g.moveTo(-20, -84); g.lineTo(-16, 2); g.stroke();
  g.restore(); };
/** the closed green book held in a puppet hand, cover toward us */
export const drawBook2D = (g: CanvasRenderingContext2D, x: number, y: number, s = 1, ang = 0) => {
  g.save(); g.translate(x, y); g.rotate(ang); g.scale(s, s);
  const W = 120, H = 168; g.translate(-W / 2, -H + 16);
  g.fillStyle = INKC; g.fillRect(-5, -5, W + 10, H + 10); drawCover(g, W, H);
  g.restore(); };
/** a double-barrel shotgun from the grip (x, y) along angle a (rad) */
export const drawShotgun = (g: CanvasRenderingContext2D, x: number, y: number, a: number) => { const dx = Math.cos(a), dy = Math.sin(a), seg = (a0: number, a1: number, w: number, col: string) => { g.strokeStyle = col; g.lineWidth = w; g.lineCap = "round"; g.beginPath(); g.moveTo(x + dx * a0, y + dy * a0); g.lineTo(x + dx * a1, y + dy * a1); g.stroke(); };
  seg(-120, 40, 38, INKC); seg(-116, 36, 27, "#8a5030"); seg(30, 330, 24, INKC); seg(32, 326, 13, "#4a4a54"); seg(34, 324, 3, "#9a9aa8"); };

// ---------------- effect drawings (on their own canvases) ----------------
/** a golden plover in flight or perched (cw 256 x ch 256); flap -1..1; perched = wings folded */
export const fxPlover = (p: Pen, flap: number, perched = false, mood: "smug" | "flat" = "smug") => {
  const g = p.g; g.lineJoin = "round"; g.lineCap = "round";
  const spots = (x0: number, y0: number, w: number, h: number) => { for (let k = 0; k < 18; k++) { g.fillStyle = k % 2 ? "#f4c83a" : "#3a2a1e"; g.beginPath(); g.arc(x0 + w * rnd(k, 3), y0 + h * rnd(k, 4), 4.5, 0, 7); g.fill(); } };
  if (!perched) { // wing behind
    g.beginPath(); g.moveTo(120, 120); g.quadraticCurveTo(90, 60 - 50 * flap, 40, 70 - 70 * flap); g.quadraticCurveTo(100, 118, 140, 128); g.closePath(); g.fillStyle = "#6a5030"; g.fill(); g.lineWidth = 6; g.strokeStyle = INKC; g.stroke(); }
  // body
  g.beginPath(); g.ellipse(132, 138, 66, 40, perched ? 0.15 : -0.05, 0, 7); g.fillStyle = "#8a6a3a"; g.fill(); g.lineWidth = 7; g.strokeStyle = INKC; g.stroke();
  g.save(); g.clip(); spots(70, 100, 120, 40); g.fillStyle = "#1e1a1e"; g.beginPath(); g.ellipse(140, 168, 56, 22, 0, 0, 7); g.fill(); g.restore();
  g.beginPath(); g.ellipse(132, 138, 66, 40, perched ? 0.15 : -0.05, 0, 7); g.lineWidth = 7; g.stroke();
  // tail
  g.beginPath(); g.moveTo(70, 132); g.lineTo(28, 120 + (perched ? 20 : 0)); g.lineTo(36, 148); g.closePath(); g.fillStyle = "#6a5030"; g.fill(); g.lineWidth = 6; g.stroke();
  // head
  g.beginPath(); g.arc(196, 108, 32, 0, 7); g.fillStyle = "#8a6a3a"; g.fill(); g.lineWidth = 7; g.stroke();
  g.save(); g.beginPath(); g.arc(196, 108, 32, 0, 7); g.clip(); spots(170, 80, 50, 24); g.fillStyle = "#1e1a1e"; g.fillRect(170, 118, 60, 30); g.fillStyle = "#f4f0e6"; g.fillRect(168, 112, 64, 7); g.restore();
  g.beginPath(); g.arc(196, 108, 32, 0, 7); g.lineWidth = 7; g.stroke();
  // beak + eye
  g.beginPath(); g.moveTo(224, 104); g.lineTo(250, 110); g.lineTo(224, 116); g.closePath(); g.fillStyle = "#2a2226"; g.fill(); g.lineWidth = 4; g.stroke();
  g.fillStyle = "#ffffff"; g.beginPath(); g.arc(206, 100, 9, 0, 7); g.fill(); g.fillStyle = INKC; g.beginPath(); g.arc(208, 101, 5, 0, 7); g.fill();
  g.strokeStyle = INKC; g.lineWidth = 4; g.beginPath(); if (mood === "smug") { g.moveTo(196, 88); g.lineTo(216, 92); } else { g.moveTo(196, 94); g.lineTo(216, 88); } g.stroke();
  if (mood === "smug") { g.fillStyle = "#ffffff"; g.beginPath(); g.moveTo(198, 104); g.lineTo(214, 104); g.lineTo(214, 99); g.lineTo(198, 99); g.fill(); g.strokeStyle = INKC; g.lineWidth = 3; g.beginPath(); g.moveTo(198, 104); g.lineTo(214, 104); g.stroke(); }
  if (perched) { g.strokeStyle = "#2a2226"; g.lineWidth = 5; for (const x of [118, 146]) { g.beginPath(); g.moveTo(x, 172); g.lineTo(x, 214); g.moveTo(x - 10, 216); g.lineTo(x + 10, 216); g.stroke(); } }
  else { // wing in front
    g.beginPath(); g.moveTo(130, 126); g.quadraticCurveTo(110, 60 - 80 * flap, 60, 40 - 100 * flap * 0.6); g.quadraticCurveTo(120, 100, 160, 132); g.closePath(); g.fillStyle = "#a07a40"; g.fill(); g.lineWidth = 6; g.strokeStyle = INKC; g.stroke(); }
};
/** speed lines trailing left (cw 512 x ch 128) */
export const fxSpeed = (p: Pen, a = 1) => { const g = p.g; g.lineCap = "round"; for (let k = 0; k < 5; k++) { g.strokeStyle = `rgba(255,255,255,${0.75 * a})`; g.lineWidth = 8 - k; const y = 24 + k * 20; g.beginPath(); g.moveTo(40 + 60 * rnd(k, 2), y); g.lineTo(470, y); g.stroke(); } };
/** a blur of a faster dark bird (cw 512 x ch 192): a streak with a pointed silhouette at the right */
export const fxStreak = (p: Pen) => { const g = p.g;
  const gr = g.createLinearGradient(0, 0, 512, 0); gr.addColorStop(0, "rgba(60,50,70,0)"); gr.addColorStop(1, "rgba(60,50,70,0.7)"); g.fillStyle = gr; g.beginPath(); g.moveTo(0, 96); g.quadraticCurveTo(300, 60, 440, 80); g.lineTo(440, 112); g.quadraticCurveTo(300, 132, 0, 96); g.fill();
  g.fillStyle = "#3a3048"; g.strokeStyle = INKC; g.lineWidth = 6; g.beginPath(); g.moveTo(400, 96); g.lineTo(440, 66); g.lineTo(500, 92); g.lineTo(440, 120); g.closePath(); g.fill(); g.stroke();
  g.strokeStyle = "rgba(255,255,255,0.8)"; g.lineWidth = 4; for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(80 + 40 * k, 50 + 30 * k); g.lineTo(360, 50 + 30 * k); g.stroke(); } };
/** the shot: a puff of grey smoke with a flash (cw 256) */
export const fxBang = (p: Pen, k: number) => { const g = p.g, W = 256;
  if (k < 0.35) { g.fillStyle = "#fff4c0"; g.beginPath(); for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.283, r = i % 2 ? 40 : 100; g.lineTo(W / 2 + r * Math.cos(a), W / 2 + r * Math.sin(a)); } g.fill(); }
  for (let i = 0; i < 6; i++) { const x = W * (0.3 + 0.4 * rnd(i, 1)) + 40 * k, y = W * (0.35 + 0.3 * rnd(i, 2)) - 30 * k, r = W * (0.1 + 0.08 * rnd(i, 3)) * (0.6 + k);
    const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(220,220,224,${0.85 * (1 - k * 0.7)})`); gr.addColorStop(1, "rgba(220,220,224,0)"); g.fillStyle = gr; g.fillRect(0, 0, W, W); } };
/** a speech bubble with the plover and "FASTEST!" (cw 384 x ch 320) */
export const fxBoast = (p: Pen) => { const g = p.g; g.fillStyle = "#ffffff"; g.strokeStyle = INKC; g.lineWidth = 9; g.lineJoin = "round";
  g.beginPath(); g.ellipse(192, 140, 178, 128, 0, 0, 7); g.fill(); g.stroke(); g.beginPath(); g.moveTo(90, 240); g.lineTo(40, 312); g.lineTo(150, 258); g.fill(); g.stroke(); g.fillStyle = "#ffffff"; g.fillRect(84, 226, 70, 26);
  g.save(); g.translate(60, 40); g.scale(0.62, 0.62); fxPlover(new Pen(g), 0.4, false, "smug"); g.restore();
  g.strokeStyle = "#8a8a9a"; g.lineWidth = 6; for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(40, 80 + k * 22); g.lineTo(90, 80 + k * 22); g.stroke(); }
  T(g, "FASTEST!", 230, 210, 50, RED, SANS, "900"); };
export { fxQuestion } from "./cupprops";
export { fxBulb } from "./props2";

// ---------------- boards (Pane drawings) ----------------
/** a wall calendar page for a year (portrait) */
export const drawYear = (g: CanvasRenderingContext2D, W: number, H: number, year: string, sub = "") => {
  g.fillStyle = "#f6f0e0"; g.fillRect(0, 0, W, H); g.fillStyle = RED; g.fillRect(0, 0, W, H * 0.2); T(g, sub || "CALENDAR", W / 2, H * 0.1, H * 0.09, "#ffffff", SANS, "900");
  T(g, year, W / 2, H * 0.55, H * 0.32, "#2a2a34", SANS, "900");
  g.fillStyle = "#c8c0b0"; for (let r = 0; r < 2; r++) for (let c = 0; c < 7; c++) g.fillRect(W * (0.08 + c * 0.12), H * (0.8 + r * 0.08), W * 0.08, H * 0.05);
  g.strokeStyle = "#2a2a34"; g.lineWidth = W * 0.02; g.strokeRect(0, 0, W, H); };
/** the agency's door / wall sign (portrait ~1.2:1) */
export const drawAgency = (g: CanvasRenderingContext2D, W: number, H: number) => {
  g.fillStyle = "#1e2a3a"; g.fillRect(0, 0, W, H); g.strokeStyle = GOLD; g.lineWidth = W * 0.025; g.strokeRect(W * 0.05, H * 0.05, W * 0.9, H * 0.9);
  T(g, "FACT-FINDING", W / 2, H * 0.3, H * 0.13, GOLD); T(g, "AGENCY", W / 2, H * 0.47, H * 0.15, GOLD);
  g.fillStyle = GOLD; g.fillRect(W * 0.25, H * 0.58, W * 0.5, H * 0.012);
  T(g, "FACTS & FIGURES", W / 2, H * 0.72, H * 0.08, "#f4ecd6", SERIF, "normal"); T(g, "LONDON", W / 2, H * 0.84, H * 0.07, "#f4ecd6", SERIF, "normal"); };
/** the bar's chalkboard: FREE BOOK OF RECORDS with every pint (portrait) */
export const drawFree = (g: CanvasRenderingContext2D, W: number, H: number) => {
  g.fillStyle = "#1e2a24"; g.fillRect(0, 0, W, H); g.strokeStyle = "#7a5a3a"; g.lineWidth = W * 0.05; g.strokeRect(0, 0, W, H);
  T(g, "FREE!", W / 2, H * 0.2, H * 0.2, "#ffe27a", SANS, "900"); T(g, "BOOK OF", W / 2, H * 0.42, H * 0.1, "#f4f0e6", SANS, "900"); T(g, "RECORDS", W / 2, H * 0.54, H * 0.1, "#f4f0e6", SANS, "900");
  T(g, "settle your", W / 2, H * 0.72, H * 0.07, "#cfe8d8", SERIF, "italic"); T(g, "argument here", W / 2, H * 0.82, H * 0.07, "#cfe8d8", SERIF, "italic"); };
/** the bookshop sign over the window */
export const drawBooks = (g: CanvasRenderingContext2D, W: number, H: number) => { g.fillStyle = GREEN_D; g.fillRect(0, 0, W, H); g.strokeStyle = GOLD; g.lineWidth = H * 0.06; g.strokeRect(H * 0.08, H * 0.08, W - H * 0.16, H * 0.84); T(g, "BOOKS", W / 2, H * 0.55, H * 0.56, GOLD); };
/** a price card in the window: NEW · 5/- (portrait) */
export const drawPrice = (g: CanvasRenderingContext2D, W: number, H: number) => { g.fillStyle = "#fff8e4"; g.fillRect(0, 0, W, H); g.strokeStyle = RED; g.lineWidth = W * 0.05; g.strokeRect(W * 0.04, W * 0.04, W * 0.92, H - W * 0.08);
  T(g, "NEW!", W / 2, H * 0.22, H * 0.17, RED, SANS, "900"); T(g, "BOOK OF", W / 2, H * 0.44, H * 0.11, "#2a2a34", SANS, "900"); T(g, "RECORDS", W / 2, H * 0.58, H * 0.11, "#2a2a34", SANS, "900"); T(g, "ON SALE", W / 2, H * 0.8, H * 0.12, GREEN_D, SANS, "900"); };
/** the 1974 board over the tower: k = count-up 0..1 */
export const drawBest = (g: CanvasRenderingContext2D, W: number, H: number, k: number) => {
  g.fillStyle = "#fff8e4"; g.fillRect(0, 0, W, H); g.fillStyle = GREEN; g.fillRect(0, 0, W, H * 0.24); T(g, "1974", W / 2, H * 0.12, H * 0.16, GOLD, SANS, "900");
  T(g, "BEST-SELLING", W / 2, H * 0.36, H * 0.1, "#2a2a34", SANS, "900"); T(g, "COPYRIGHTED BOOK", W / 2, H * 0.48, H * 0.075, "#2a2a34", SANS, "900"); T(g, "IN HISTORY", W / 2, H * 0.6, H * 0.1, RED, SANS, "900");
  const n = Math.round(23950000 * Math.max(0, Math.min(1, k)));
  T(g, n.toLocaleString("en-US"), W / 2, H * 0.78, H * 0.11, "#2a2a34", SANS, "900"); T(g, "COPIES SOLD", W / 2, H * 0.9, H * 0.06, "#6a6a74", SANS, "900");
  g.strokeStyle = "#2a2a34"; g.lineWidth = W * 0.015; g.strokeRect(0, 0, W, H); };
/** a framed racehorse painting for the pub wall ("fastest") */
export const drawHorse = (g: CanvasRenderingContext2D, W: number, H: number) => {
  const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, "#e8c890"); gr.addColorStop(1, "#7a9a5a"); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  g.fillStyle = "#5a3424"; g.strokeStyle = INKC; g.lineWidth = W * 0.012; g.beginPath(); g.ellipse(W * 0.5, H * 0.55, W * 0.22, H * 0.12, 0, 0, 7); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(W * 0.68, H * 0.5); g.lineTo(W * 0.82, H * 0.32); g.lineTo(W * 0.9, H * 0.36); g.lineTo(W * 0.76, H * 0.56); g.closePath(); g.fill(); g.stroke();
  g.lineWidth = W * 0.03; g.strokeStyle = "#5a3424"; for (const [x0, x1] of [[0.35, 0.2], [0.42, 0.5], [0.6, 0.72], [0.66, 0.85]]) { g.beginPath(); g.moveTo(W * x0, H * 0.62); g.lineTo(W * x1, H * 0.85); g.stroke(); }
  g.fillStyle = "#c83a3a"; g.beginPath(); g.ellipse(W * 0.5, H * 0.38, W * 0.05, H * 0.05, 0, 0, 7); g.fill();
  g.strokeStyle = "#c8a040"; g.lineWidth = W * 0.05; g.strokeRect(0, 0, W, H); };
export const fxFree = (p: Pen) => { const g = p.g, W = g.canvas.width, H = g.canvas.height; drawFree(g, W, H); };
