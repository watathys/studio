// Ported from the Lantern Pro engine: templates/lantern-pro/mcd-kit/mcdkit.ts
// (c) Thys; engine lineage MIT, see packages/renderer/LICENSE and THIRD_PARTY_NOTICES.md. Do not import from the reference folder at runtime.
// McDonald's Japan short (Market Lore, lantern-pro): sets, props and boards, all original. The brand appears only as plain
// words in a plain sans (no logo, no arches): a red fascia with yellow lettering, banners, papers.
//  BurgerFront — a modern burger restaurant that closes the Tokyo night street (street.ts "tokyo"): lit glass front with
//                the counter inside, a red fascia whose word tile flips around: "McDonald's" -> "マクドナルド".
//  DeptFront   — a grand 1971 department store that closes the Ginza night street (street.ts "ginzaN"): stone facade,
//                rows of lit arched windows, columns, bronze lamps, a rooftop sign, red HAMBURGERS banners at the door.
//  DeptInside  — inside it: marble floor, chandeliers, columns with gilt capitals, glass display counters (jewels, watches,
//                perfume, kimono) and, wedged in the middle, the small burger counter (menu board, griddle, bags).
//  Suburb71    — a 1971 coastal suburb at golden hour: a two-lane road through rice fields, utility poles and wires,
//                scattered houses, a far snow-capped mountain, and an empty lot with a COMING SOON / HAMBURGERS sign.
import * as THREE from "three";
import { rnd, planks } from "../../engine/paintkit";
import { lam, phong, box, cyl, sh, ctex, SANS, JP, Pane } from "../../engine/pockyprops";
import { T, MARKER, INKC } from "../../engine/pocprops";
import { makeTree, makeBike, makePlant, makeMannequin, makeVending, makeBench } from "../uniqlo/uniqdress";
import { makeCar } from "../uniqlo/uniqkit";
export { T, MARKER, INKC, SANS, JP };
type G = CanvasRenderingContext2D;
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const sstep = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const MRED = "#c8202a", MYEL = "#ffc72c", PAPER = "#fbfaf4", MINCHO = "Hiragino Mincho ProN, Yu Mincho, serif";
const plane = (w: number, h: number, m: THREE.Material, x: number, y: number, z: number, rx = 0, ry = 0) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); p.position.set(x, y, z); p.rotation.set(rx, ry, 0); p.receiveShadow = true; return p; };
const glowMat = (map: THREE.Texture, k = 1.2, transparent = false) => new THREE.MeshBasicMaterial({ map, color: new THREE.Color(k, k, k), transparent });
const emis = (col: string, k: number) => new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(k) });
const sunOf = (col: string, I: number, pos: [number, number, number], tgt: [number, number, number], ext: number, far: number) => {
  const s = new THREE.DirectionalLight(col, I); s.position.set(...pos); s.target.position.set(...tgt); s.castShadow = true; s.shadow.mapSize.set(2048, 2048);
  const sc = s.shadow.camera as THREE.OrthographicCamera; sc.left = -ext; sc.right = ext; sc.top = ext; sc.bottom = -ext; sc.near = 0.5; sc.far = far; s.shadow.bias = -0.0005; s.shadow.radius = 3; return s;
};

// ================= props =================
/** a 3D hamburger (diameter ~0.11 m x s) */
export const makeBurger = (s = 1) => { const g = new THREE.Group(), bun = phong({ color: "#d8924a", specular: "#ffe0b0", shininess: 30 });
  g.add(cyl(0.052, 0.05, 0.018, bun, 0, 0.009, 0, 20), cyl(0.054, 0.054, 0.014, lam({ color: "#5a321e" }), 0, 0.025, 0, 20), cyl(0.058, 0.058, 0.004, lam({ color: "#5aa83a" }), 0, 0.034, 0, 20));
  const ch = box(0.1, 0.003, 0.1, lam({ color: "#f2c23a" }), 0, 0.031, 0); ch.rotation.y = 0.5; g.add(ch);
  const top = new THREE.Mesh(new THREE.SphereGeometry(0.055, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), bun); top.scale.y = 0.62; top.position.y = 0.036; g.add(top);
  for (let k = 0; k < 9; k++) { const a = k * 2.4, r = 0.012 + 0.03 * rnd(k, 2), sd = new THREE.Mesh(new THREE.SphereGeometry(0.004, 6, 4), lam({ color: "#fbf2d8" })); sd.scale.set(1.4, 0.6, 1); sd.position.set(Math.cos(a) * r, 0.036 + 0.034 * Math.sqrt(1 - (r / 0.055) ** 2) * 0.95, Math.sin(a) * r); g.add(sd); }
  g.scale.setScalar(s); return sh(g); };
/** a takeaway paper bag (no logo: a red band) */
export const makeBag = (s = 1) => { const g = new THREE.Group(); g.add(box(0.2, 0.26, 0.12, lam({ color: "#c89a62" }), 0, 0.13, 0), box(0.202, 0.03, 0.122, lam({ color: MRED }), 0, 0.16, 0), box(0.18, 0.04, 0.02, lam({ color: "#a87a48" }), 0, 0.27, 0)); g.scale.setScalar(s); return sh(g); };
export const makeFries = (s = 1) => { const g = new THREE.Group(); g.add(box(0.07, 0.08, 0.04, lam({ color: MRED }), 0, 0.04, 0)); for (let k = 0; k < 9; k++) g.add(box(0.008, 0.07, 0.008, lam({ color: "#f2c23a" }), -0.025 + 0.006 * k, 0.1 + 0.01 * rnd(k, 1), 0.01 * (rnd(k, 2) - 0.5)).rotateZ(0.2 * (rnd(k, 3) - 0.5))); g.scale.setScalar(s); return sh(g); };
export const makeShake = (s = 1) => { const g = new THREE.Group(); g.add(cyl(0.035, 0.028, 0.13, lam({ color: "#fbfaf4" }), 0, 0.065, 0, 14), cyl(0.036, 0.036, 0.02, lam({ color: MRED }), 0, 0.09, 0, 14), cyl(0.004, 0.004, 0.08, lam({ color: "#e8e4dc" }), 0.01, 0.17, 0, 6)); g.scale.setScalar(s); return sh(g); };
/** 2D hamburger for puppet hands (drawn ~2x real size so it reads) */
export const drawBurger2D = (g: G, x: number, y: number, s = 1, bite = false) => { g.save(); g.translate(x, y); g.scale(s, s); g.lineJoin = "round";
  const ol = () => { g.strokeStyle = INKC; g.lineWidth = 5; g.stroke(); };
  g.fillStyle = "#d8924a"; g.beginPath(); g.roundRect(-58, 6, 116, 26, 12); g.fill(); ol();
  g.fillStyle = "#5a321e"; g.beginPath(); g.roundRect(-62, -10, 124, 20, 9); g.fill(); ol();
  g.fillStyle = "#f2c23a"; g.beginPath(); g.moveTo(-60, -10); g.lineTo(60, -10); g.lineTo(44, 2); g.lineTo(-44, 2); g.closePath(); g.fill();
  g.fillStyle = "#5aa83a"; g.beginPath(); for (let i = 0; i <= 12; i++) { const xx = -64 + i * 10.7; g.lineTo(xx, -14 + (i % 2 ? 5 : -2)); } g.lineTo(64, -8); g.lineTo(-64, -8); g.closePath(); g.fill();
  g.fillStyle = "#e0a456"; g.beginPath(); g.moveTo(-60, -14); g.bezierCurveTo(-58, -74, 58, -74, 60, -14); g.closePath(); g.fill(); ol();
  if (bite) { g.save(); g.globalCompositeOperation = "destination-out"; for (const [bx, by] of [[52, -40], [60, -20], [44, -58]] as [number, number][]) { g.beginPath(); g.arc(bx, by, 17, 0, 7); g.fill(); } g.restore(); }
  g.fillStyle = "rgba(255,255,255,0.35)"; g.beginPath(); g.ellipse(-20, -48, 22, 8, -0.3, 0, 7); g.fill();
  g.fillStyle = "#fbf2d8"; for (let k = 0; k < 8; k++) { g.beginPath(); g.ellipse(-36 + k * 10, -38 - 12 * Math.sin(k * 1.7) ** 2, 4, 2, 0.4, 0, 7); g.fill(); }
  g.restore(); };
export const drawBag2D = (g: G, x: number, y: number, s = 1) => { g.save(); g.translate(x, y); g.scale(s, s); g.lineJoin = "round"; g.strokeStyle = INKC; g.lineWidth = 5;
  g.fillStyle = "#c89a62"; g.beginPath(); g.moveTo(-50, -70); g.lineTo(50, -70); g.lineTo(56, 60); g.lineTo(-56, 60); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = "#a87a48"; g.fillRect(-50, -70, 100, 16); g.fillStyle = MRED; g.fillRect(-54, -6, 108, 18); g.restore(); };

// ================= word tile (a sign that can turn around to show its back) =================
const wordTex = (s: string, fg: string, bg: string, w: number, h: number, font = SANS, edge = "#8a1a1e") => ctex(1024, Math.round((1024 * h) / w), (g) => { const W = 1024, H = g.canvas.height;
  g.fillStyle = bg; g.beginPath(); g.roundRect(6, 6, W - 12, H - 12, H * 0.12); g.fill(); g.strokeStyle = edge; g.lineWidth = H * 0.05; g.stroke();
  g.save(); g.shadowColor = "rgba(255,210,80,0.9)"; g.shadowBlur = H * 0.12; T(g, s, W / 2, H * 0.54, H * 0.68, fg, font, "900", "center", W * 0.9); g.restore(); });
export class WordTile {
  root = new THREE.Group(); private mats: THREE.MeshBasicMaterial[]; glow: number;
  constructor(front: string, back: string, w: number, h: number, fg: string, bg: string, glow = 1.2, backFont = JP) {
    this.glow = glow; const side = lam({ color: "#6a1418" });
    this.mats = [glowMat(wordTex(front, fg, bg, w, h), glow), glowMat(wordTex(back, fg, bg, w, h, backFont), glow)];
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.16), [side, side, side, side, this.mats[0], this.mats[1]]); this.root.add(b);
  }
  flip(k: number) { this.root.rotation.y = Math.PI * sstep(k); }
  setGlow(k: number) { this.mats.forEach((m) => m.color.setScalar(this.glow * (1 + 0.25 * k))); }
}

// ================= modern burger restaurant (closes street.ts "tokyo") =================
export const MC_Z = -61.15, MSIGN_Y = 4.15;
export const MSIGN: [number, number, number] = [0, MSIGN_Y, MC_Z + 0.5];
const counterView = (seed: number) => ctex(1024, 640, (g) => {
  const W = 1024, H = 640; const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, "#fff6e4"); gr.addColorStop(1, "#ffe8c8"); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  // menu boards glowing along the back
  for (let k = 0; k < 4; k++) { const x = 40 + k * 245; g.fillStyle = "#2a1a1a"; g.fillRect(x, 40, 225, 130); for (let r = 0; r < 3; r++) { g.fillStyle = ["#ffc72c", "#ffffff", "#ff8a6a"][(r + k) % 3]; g.fillRect(x + 14, 58 + r * 38, 120, 18); g.fillStyle = "#e8a456"; g.beginPath(); g.arc(x + 180, 75 + r * 38, 15, 0, 7); g.fill(); } }
  // staff behind the counter
  for (let k = 0; k < 4; k++) { const x = 140 + k * 240 + 30 * rnd(seed + k, 1); g.fillStyle = "#f0caa8"; g.beginPath(); g.arc(x, 260, 30, 0, 7); g.fill(); g.fillStyle = "#2a2a30"; g.fillRect(x - 32, 226, 64, 16); g.fillStyle = MRED; g.beginPath(); g.roundRect(x - 44, 292, 88, 110, 18); g.fill(); }
  // the counter
  g.fillStyle = "#d8dce2"; g.fillRect(0, 380, W, 26); g.fillStyle = "#3a3a44"; g.fillRect(0, 406, W, 120);
  for (let k = 0; k < 7; k++) { const x = 60 + k * 140; g.fillStyle = "#c89a62"; g.fillRect(x, 340, 46, 40); g.fillStyle = MRED; g.fillRect(x + 60, 354, 22, 26); }
  // customers in front (backs of heads + shoulders)
  for (let k = 0; k < 6; k++) { const x = 70 + k * 175 + 40 * rnd(seed + k, 4); g.fillStyle = ["#3a3a48", "#d8566a", "#4a6a8a", "#e8e4dc", "#5a7a4a", "#2a2a30"][(k + seed) % 6]; g.beginPath(); g.roundRect(x - 60, 520, 120, 140, 30); g.fill(); g.fillStyle = ["#1a1a1e", "#3a2a22", "#2a2024"][k % 3]; g.beginPath(); g.arc(x, 500, 38, 0, 7); g.fill(); }
  g.strokeStyle = "#2a2a34"; g.lineWidth = 12; g.strokeRect(0, 0, W, H);
});
const officeWin = (night: boolean) => ctex(512, 640, (g) => { g.fillStyle = "#2a2030"; g.fillRect(0, 0, 512, 640);
  for (let f = 0; f < 8; f++) for (let k = 0; k < 6; k++) { const lit = rnd(f * 7 + k, 3) > 0.45; g.fillStyle = night && lit ? ["#ffd890", "#ffe8c0", "#c8e0ff"][(f + k) % 3] : "#1a1626"; g.fillRect(14 + k * 84, 14 + f * 80, 66, 56); } });
export class BurgerFront {
  root = new THREE.Group(); sign: WordTile; blade: Pane;
  constructor() {
    const R = this.root, z = MC_Z;
    // the building above: brick-red cladding with office windows
    const ow = new THREE.Mesh(new THREE.PlaneGeometry(17, 13.5), new THREE.MeshLambertMaterial({ map: officeWin(true), emissive: new THREE.Color(0.9, 0.9, 0.9), emissiveMap: officeWin(true) })); ow.position.set(0, 12.6, z); R.add(ow);
    R.add(plane(17, 6, lam({ color: "#2a2228" }), 0, 3, z - 0.01));
    // ground floor: glass with the counter inside, doors in the middle
    for (const x of [-5.6, 5.6]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(5.0, 2.9), glowMat(counterView(x > 0 ? 3 : 7), 1.18)); w.position.set(x, 1.6, z + 0.06); R.add(w); }
    const door = ctex(512, 512, (g) => { g.fillStyle = "#fff0d8"; g.fillRect(0, 0, 512, 512); g.fillStyle = "#3a3a44"; g.fillRect(0, 300, 512, 40); g.strokeStyle = "#2a2a34"; g.lineWidth = 16; g.strokeRect(0, 0, 512, 512); g.beginPath(); g.moveTo(256, 0); g.lineTo(256, 512); g.stroke(); g.lineWidth = 9; g.beginPath(); g.moveTo(234, 210); g.lineTo(234, 290); g.moveTo(278, 210); g.lineTo(278, 290); g.stroke(); });
    const d = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 3.0), glowMat(door, 1.28)); d.position.set(0, 1.65, z + 0.06); R.add(d);
    for (const x of [-8.3, -3.0, 3.0, 8.3]) R.add(box(0.22, 3.3, 0.3, lam({ color: "#2a2a34" }), x, 1.65, z + 0.15));
    // the red fascia + the word tile
    R.add(box(17, 1.9, 0.3, phong({ color: MRED, specular: "#ff8a8a", shininess: 30 }), 0, MSIGN_Y, z + 0.18));
    { const st = new THREE.Mesh(new THREE.PlaneGeometry(17, 0.06), emis("#ffd27a", 2.0)); st.position.set(0, MSIGN_Y - 0.98, z + 0.34); R.add(st); const s2 = st.clone(); s2.position.y = MSIGN_Y + 0.98; R.add(s2); }
    this.sign = new WordTile("McDonald's", "マクドナルド", 5.6, 1.3, MYEL, MRED, 1.25); this.sign.root.position.set(...MSIGN); R.add(this.sign.root);
    { const hT = ctex(256, 128, (g) => { const gr = g.createRadialGradient(128, 64, 4, 128, 64, 128); gr.addColorStop(0, "rgba(255,210,120,0.9)"); gr.addColorStop(1, "rgba(255,200,120,0)"); g.fillStyle = gr; g.fillRect(0, 0, 256, 128); });
      const h = new THREE.Mesh(new THREE.PlaneGeometry(13, 4.5), new THREE.MeshBasicMaterial({ map: hT, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.35 })); h.position.set(0, MSIGN_Y, z + 0.3); R.add(h); }
    // a blade sign on the corner (ハンバーガー), lit
    this.blade = new Pane(0.9, 3.4, 300, 1.35, true); this.blade.set("b", (g, W, H) => { g.fillStyle = MRED; g.fillRect(0, 0, W, H); g.strokeStyle = MYEL; g.lineWidth = W * 0.06; g.strokeRect(W * 0.05, W * 0.05, W * 0.9, H - W * 0.1); ["ハ", "ン", "バ", "ー", "ガ", "ー"].forEach((c, i) => T(g, c, W / 2, H * (0.1 + i * 0.16), W * 0.66, "#ffffff", JP, "900")); });
    this.blade.mesh.position.set(7.2, 7.6, z + 1.1); this.blade.mesh.rotation.y = -0.35; R.add(this.blade.mesh, box(0.06, 3.5, 0.06, lam({ color: "#2a2a34" }), 7.65, 7.6, z + 0.9));
    // pavement dressing in front: menu stand, planters, bins, bikes
    { const ms = new Pane(0.7, 1.0, 300, 1.1, true); ms.set("m", (g, W, H) => { g.fillStyle = "#2a1a1a"; g.fillRect(0, 0, W, H); T(g, "MENU", W / 2, H * 0.12, H * 0.09, MYEL, SANS, "900"); for (let r = 0; r < 4; r++) { g.fillStyle = "#e8a456"; g.beginPath(); g.arc(W * 0.24, H * (0.3 + r * 0.17), W * 0.1, 0, 7); g.fill(); g.fillStyle = "#ffffff"; g.fillRect(W * 0.42, H * (0.28 + r * 0.17), W * 0.45, H * 0.04); } });
      ms.mesh.position.set(-2.6, 0.75, z + 1.6); ms.mesh.rotation.y = 0.25; R.add(ms.mesh, box(0.74, 1.04, 0.04, lam({ color: "#2a2a30" }), -2.6, 0.75, z + 1.57).rotateY(0.25)); }
    for (const x of [-7.6, 7.6]) { const p = makePlant(1.2, x > 0 ? 1 : 2); p.position.set(x, 0, z + 1.0); R.add(p); }
    for (const x of [-4.4, -4.0, -3.6]) { const b = makeBike(["#2a6ad8", "#e8e4dc", "#d4232a"][Math.round((x + 4.4) * 2.5) % 3]); b.position.set(x, 0, z + 2.4); b.rotation.y = Math.PI / 2; R.add(b); }
    { const v = makeVending(1); v.position.set(9.0, 0, z + 0.6); R.add(v); }
    const L = new THREE.PointLight("#ffd8b0", 70, 24, 1.4); L.position.set(0, 3.2, z + 5); R.add(L);
    const sp = new THREE.PointLight("#ffb070", 30, 10, 1.6); sp.position.set(0, MSIGN_Y - 1.4, z + 2.2); R.add(sp);
  }
}

// ================= 1971 department store facade (closes street.ts "ginzaN") =================
export const DF_Z = -61.15, DOOR_Y = 2.2;
export const DBANNER: [number, number, number] = [0, 5.0, DF_Z + 0.55];
const stoneTex = () => ctex(1024, 1024, (g) => { const W = 1024; g.fillStyle = "#d8c8a8"; g.fillRect(0, 0, W, W);
  for (let y = 0; y < W; y += 32) for (let x = (y / 32) % 2 ? -48 : 0; x < W; x += 96) { g.fillStyle = `rgba(${150 + 30 * rnd(x + y, 1)},${130 + 20 * rnd(x, y)},${100},0.18)`; g.fillRect(x + 2, y + 2, 92, 28); }
  g.strokeStyle = "rgba(120,100,70,0.35)"; g.lineWidth = 2; for (let y = 0; y < W; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); } });
const archWin = (lit: number) => ctex(256, 512, (g) => { g.fillStyle = "#2a2020"; g.fillRect(0, 0, 256, 512); const col = lit > 0.5 ? "#ffd890" : "#4a3a3a";
  g.fillStyle = col; g.beginPath(); g.moveTo(28, 500); g.lineTo(28, 140); g.arc(128, 140, 100, Math.PI, 0); g.lineTo(228, 500); g.closePath(); g.fill();
  if (lit > 0.5) { g.fillStyle = "rgba(255,255,255,0.35)"; g.beginPath(); g.arc(128, 150, 60, 0, 7); g.fill(); g.fillStyle = "rgba(200,140,60,0.5)"; for (let k = 0; k < 3; k++) g.fillRect(40, 300 + k * 60, 176, 8); }
  g.strokeStyle = "#5a4a30"; g.lineWidth = 8; g.beginPath(); g.moveTo(128, 40); g.lineTo(128, 500); g.moveTo(28, 300); g.lineTo(228, 300); g.stroke(); });
export const drawHamBanner = (g: G, W: number, H: number) => { g.fillStyle = MRED; g.fillRect(0, 0, W, H); g.strokeStyle = MYEL; g.lineWidth = H * 0.04; g.strokeRect(H * 0.05, H * 0.05, W - H * 0.1, H - H * 0.1);
  T(g, "ハンバーガー", W / 2, H * 0.36, H * 0.3, "#ffffff", JP, "900", "center", W * 0.9); T(g, "McDONALD'S · HAMBURGERS · 1F", W / 2, H * 0.74, H * 0.16, MYEL, SANS, "900", "center", W * 0.9); };
export class DeptFront {
  root = new THREE.Group();
  constructor() {
    const R = this.root, z = DF_Z, stone = lam({ map: stoneTex() });
    R.add(plane(18, 20, stone, 0, 10, z));
    // cornices
    for (const y of [4.3, 15.6, 19.6]) R.add(box(18.4, 0.45, 0.6, lam({ color: "#c8b898" }), 0, y, z + 0.3));
    // rows of arched windows, lit warm
    for (let f = 0; f < 3; f++) for (let k = 0; k < 6; k++) { const x = -6.8 + k * 2.72, y = 6.6 + f * 3.4, lit = rnd(f * 9 + k, 2) > 0.2 ? 1 : 0;
      const w = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 3.0), glowMat(archWin(lit), lit ? 1.25 : 1)); w.position.set(x, y, z + 0.03); R.add(w); }
    // the ground floor: columns, the arched entrance, display windows
    for (const x of [-7.6, -4.4, 4.4, 7.6]) { R.add(cyl(0.38, 0.42, 4.1, phong({ color: "#e4d8bc", specular: "#fff4d8", shininess: 20 }), x, 2.05, z + 0.7, 18), box(1.0, 0.25, 1.0, lam({ color: "#c8b898" }), x, 4.2, z + 0.7), box(1.0, 0.3, 1.0, lam({ color: "#c8b898" }), x, 0.15, z + 0.7)); }
    { const door = ctex(512, 512, (g) => { g.fillStyle = "#fff0d0"; g.fillRect(0, 0, 512, 512); const gr = g.createRadialGradient(256, 180, 10, 256, 220, 300); gr.addColorStop(0, "rgba(255,255,240,1)"); gr.addColorStop(1, "rgba(255,200,120,0.4)"); g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
        for (let k = 0; k < 3; k++) { g.fillStyle = "#e8b850"; g.beginPath(); g.arc(120 + k * 136, 70, 22, 0, 7); g.fill(); } g.strokeStyle = "#8a6a2a"; g.lineWidth = 14; g.strokeRect(0, 0, 512, 512); g.beginPath(); g.moveTo(256, 120); g.lineTo(256, 512); g.moveTo(128, 120); g.lineTo(128, 512); g.moveTo(384, 120); g.lineTo(384, 512); g.stroke(); });
      const d = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 3.8), glowMat(door, 1.3)); d.position.set(0, 1.95, z + 0.05); R.add(d);
      R.add(box(6.2, 0.35, 0.4, phong({ color: "#b8903a", specular: "#fff0b0", shininess: 70 }), 0, 4.0, z + 0.25)); }
    for (const x of [-6.0, 6.0]) { const wT = ctex(512, 512, (g) => { g.fillStyle = "#fff4e0"; g.fillRect(0, 0, 512, 512); for (let k = 0; k < 3; k++) { const cx = 100 + k * 156; g.fillStyle = "#e8e0d4"; g.beginPath(); g.arc(cx, 170, 26, 0, 7); g.fill(); g.fillStyle = ["#8a2a5a", "#2a5a8a", "#c85a2a"][k]; g.beginPath(); g.moveTo(cx - 40, 200); g.lineTo(cx + 40, 200); g.lineTo(cx + 54, 470); g.lineTo(cx - 54, 470); g.closePath(); g.fill(); g.fillStyle = "#e8b83a"; g.fillRect(cx - 42, 280, 84, 16); } g.strokeStyle = "#5a4a30"; g.lineWidth = 12; g.strokeRect(0, 0, 512, 512); });
      const w = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.6), glowMat(wT, 1.15)); w.position.set(x, 1.6, z + 0.05); R.add(w); }
    // the rooftop name sign (plain words), lit
    { const s = new Pane(9.0, 1.6, 1200, 1.35, true); s.set("s", (g, W, H) => { g.fillStyle = "#14101a"; g.fillRect(0, 0, W, H); g.save(); g.shadowColor = "#ffe0a0"; g.shadowBlur = H * 0.12; T(g, "銀座百貨店", W * 0.32, H * 0.52, H * 0.62, "#ffe6b0", MINCHO, "900"); T(g, "GINZA DEPT. STORE", W * 0.76, H * 0.52, H * 0.26, "#ffe6b0", SANS, "900"); g.restore(); });
      s.mesh.position.set(0, 21.0, z + 0.4); R.add(s.mesh); }
    // the red HAMBURGERS banners: one over the door, two hanging down the columns
    { const b = new Pane(5.0, 1.3, 900, 1.12, true); b.set("b", drawHamBanner); b.mesh.position.set(...DBANNER); R.add(b.mesh);
      for (const x of [-4.4, 4.4]) { const v = new Pane(0.8, 3.0, 260, 1.12, true); v.set("v" + x, (g, W, H) => { g.fillStyle = MRED; g.fillRect(0, 0, W, H); g.strokeStyle = MYEL; g.lineWidth = W * 0.05; g.strokeRect(W * 0.06, W * 0.06, W * 0.88, H - W * 0.12); ["ハ", "ン", "バ", "ー", "ガ", "ー"].forEach((c, i) => T(g, c, W / 2, H * (0.1 + i * 0.16), W * 0.62, "#ffffff", JP, "900")); }); v.mesh.position.set(x, 6.8, z + 1.15); R.add(v.mesh); } }
    // bronze lamps either side of the door + planters
    for (const x of [-3.0, 3.0]) { R.add(cyl(0.06, 0.09, 2.6, phong({ color: "#5a4a2a", specular: "#c8a060", shininess: 50 }), x, 1.3, z + 1.6, 10)); const h = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 10), emis("#ffe0a0", 2.2)); h.position.set(x, 2.75, z + 1.6); R.add(h); const p = makePlant(1.0, 0); p.position.set(x * 1.6, 0, z + 1.4); R.add(p); }
    const L = new THREE.PointLight("#ffd8a0", 80, 26, 1.4); L.position.set(0, 3.6, z + 6); R.add(L);
    const L2 = new THREE.PointLight("#ffe0b0", 30, 14, 1.6); L2.position.set(0, 8, z + 3); R.add(L2);
  }
}

// ================= inside the department store, 1971 =================
// x in [-9, 9], z from 6 (behind the camera) to -20 (back wall). Burger counter front edge at z = BC_Z + 0.4, facing +z.
export const DI_H = 4.8, DI_BACK = -20, BC_Z = -7.0, BC_TOP = 1.02;
export const BC_STAFF: [number, number, number][] = [[-0.75, 0, BC_Z - 0.85], [0.7, 0, BC_Z - 0.85]];
export const DCAL: [number, number, number] = [-4.6, 2.2, -2.2];
export const BMENU: [number, number, number] = [0, 3.15, BC_Z - 1.55];
const marble = () => ctex(512, 512, (g) => { for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) { g.fillStyle = (r + c) % 2 ? "#e8dcc4" : "#8a5a3a"; g.fillRect(c * 128, r * 128, 128, 128); }
  g.strokeStyle = "rgba(255,255,255,0.25)"; g.lineWidth = 2; for (let i = 0; i < 40; i++) { g.beginPath(); const x = 512 * rnd(i, 1), y = 512 * rnd(i, 2); g.moveTo(x, y); g.bezierCurveTo(x + 40, y + 20, x + 60, y - 30, x + 110, y + 10); g.stroke(); } }, [7, 10]);
const caseTex = (kind: number) => ctex(512, 256, (g) => { g.fillStyle = ["#2a1a2a", "#1a2030", "#2a2018", "#1e2a24"][kind % 4]; g.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 14; i++) { const x = 30 + (i % 7) * 70, y = 60 + Math.floor(i / 7) * 110;
    if (kind % 4 === 0) { g.strokeStyle = "#f2d27a"; g.lineWidth = 6; g.beginPath(); g.arc(x, y, 18, 0, 7); g.stroke(); g.fillStyle = ["#ff5a7a", "#5ad8ff", "#ffffff"][i % 3]; g.beginPath(); g.arc(x, y - 18, 8, 0, 7); g.fill(); }
    else if (kind % 4 === 1) { g.fillStyle = "#e8e4dc"; g.beginPath(); g.arc(x, y, 20, 0, 7); g.fill(); g.strokeStyle = "#c8a050"; g.lineWidth = 5; g.stroke(); g.strokeStyle = "#2a2a30"; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 10, y - 8); g.moveTo(x, y); g.lineTo(x, y - 14); g.stroke(); }
    else if (kind % 4 === 2) { g.fillStyle = ["#f2a0c0", "#a0d8f2", "#f2d27a"][i % 3]; g.beginPath(); g.roundRect(x - 14, y - 22, 28, 40, 6); g.fill(); g.fillStyle = "#c8a050"; g.fillRect(x - 6, y - 32, 12, 10); }
    else { g.fillStyle = ["#8a2a5a", "#2a5a8a", "#c85a2a", "#2a7a5a"][i % 4]; g.fillRect(x - 26, y - 20, 52, 40); g.fillStyle = "#e8b83a"; g.fillRect(x - 26, y - 2, 52, 6); } }
  g.fillStyle = "rgba(255,255,255,0.7)"; for (let i = 0; i < 30; i++) { const x = 512 * rnd(i + kind * 40, 5), y = 256 * rnd(i + kind * 40, 6); g.fillRect(x, y, 3, 3); } });
const signBoard = (jp: string, en: string) => (g: G, W: number, H: number) => { g.fillStyle = "#1a1418"; g.fillRect(0, 0, W, H); g.strokeStyle = "#d8b060"; g.lineWidth = H * 0.06; g.strokeRect(H * 0.06, H * 0.06, W - H * 0.12, H - H * 0.12);
  T(g, jp, W / 2, H * 0.42, H * 0.42, "#f2d89a", MINCHO, "900", "center", W * 0.86); T(g, en, W / 2, H * 0.8, H * 0.2, "#f2d89a", SANS, "800", "center", W * 0.86); };
export const drawMenu71 = (g: G, W: number, H: number) => { g.fillStyle = "#2a1414"; g.fillRect(0, 0, W, H); g.strokeStyle = MYEL; g.lineWidth = H * 0.03; g.strokeRect(H * 0.04, H * 0.04, W - H * 0.08, H - H * 0.08);
  T(g, "McDONALD'S", W / 2, H * 0.16, H * 0.17, MYEL, SANS, "900", "center", W * 0.86);
  drawBurger2D(g, W * 0.27, H * 0.62, H / 170); T(g, "ハンバーガー", W * 0.66, H * 0.48, H * 0.13, "#ffffff", JP, "900", "center", W * 0.6); T(g, "HAMBURGER  ¥80", W * 0.66, H * 0.7, H * 0.11, MYEL, SANS, "900", "center", W * 0.6); };
export const drawCal71 = (g: G, W: number, H: number, ring = 1) => { g.fillStyle = PAPER; g.fillRect(0, 0, W, H); g.fillStyle = MRED; g.fillRect(0, 0, W, H * 0.3);
  T(g, "1971", W / 2, H * 0.16, H * 0.2, "#ffffff", SANS, "900"); T(g, "7月 JULY", W / 2, H * 0.37, H * 0.07, INKC, SANS, "900");
  for (let r = 0; r < 5; r++) for (let c = 0; c < 7; c++) { const d = r * 7 + c - 3; if (d < 1 || d > 31) continue; T(g, String(d), W * (0.1 + c * 0.133), H * (0.48 + r * 0.1), H * 0.05, c === 0 ? MRED : "#3a3a44", SANS, "800"); }
  if (ring > 0) { const c = (20 + 3) % 7, r = Math.floor((20 + 3) / 7); g.strokeStyle = MRED; g.lineWidth = H * 0.014; g.beginPath(); g.ellipse(W * (0.1 + c * 0.133), H * (0.48 + r * 0.1), W * 0.07, H * 0.045, 0, 0, Math.PI * 2 * ring); g.stroke(); } };
const makeChandelier = () => { const g = new THREE.Group(), gold = phong({ color: "#c8a050", specular: "#fff0c0", shininess: 90 });
  g.add(cyl(0.015, 0.015, 0.7, gold, 0, -0.35, 0, 6), cyl(0.5, 0.35, 0.06, gold, 0, -0.75, 0, 20));
  const b = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 10), emis("#fff0c8", 2.4)); b.position.y = -0.88; g.add(b);
  for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2, s = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), emis("#ffe6b0", 2.6)); s.position.set(Math.cos(a) * 0.55, -0.7, Math.sin(a) * 0.55); g.add(s);
    const d = new THREE.Mesh(new THREE.OctahedronGeometry(0.035), emis("#ffffff", 1.6)); d.position.set(Math.cos(a + 0.3) * 0.42, -0.98, Math.sin(a + 0.3) * 0.42); g.add(d); }
  return g; };
export class DeptInside {
  root = new THREE.Group(); sun: THREE.DirectionalLight; cal: Pane;
  constructor() {
    const R = this.root, H = DI_H;
    R.add(plane(18, 28, phong({ map: marble(), specular: "#ffffff", shininess: 70 }), 0, 0, -7, -Math.PI / 2));
    const wall = lam({ color: "#efe4cc" }), gold = phong({ color: "#c8a050", specular: "#fff0c0", shininess: 80 });
    R.add(plane(18, H, wall, 0, H / 2, DI_BACK)); for (const s of [-1, 1]) R.add(plane(28, H, wall, s * 9, H / 2, -7, 0, -s * Math.PI / 2));
    R.add(plane(18, 28, lam({ map: ctex(256, 256, (g) => { g.fillStyle = "#f4ead4"; g.fillRect(0, 0, 256, 256); g.strokeStyle = "#d8c49a"; g.lineWidth = 10; g.strokeRect(14, 14, 228, 228); g.strokeStyle = "#e4d4b0"; g.lineWidth = 4; g.strokeRect(40, 40, 176, 176); }, [6, 9]) }), 0, H, -7, Math.PI / 2));
    for (const s of [-1, 1]) R.add(box(0.08, 0.18, 28, gold, s * 8.96, H - 0.3, -7), box(0.06, 0.12, 28, gold, s * 8.96, 1.0, -7));
    // back wall: brass elevator doors + a wide staircase landing in the middle
    for (const x of [-6.5, -4.5, 4.5, 6.5]) { R.add(box(1.3, 2.4, 0.08, gold, x, 1.2, DI_BACK + 0.05)); const ind = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.18), emis("#ffcc70", 1.6)); ind.position.set(x, 2.65, DI_BACK + 0.1); R.add(ind); }
    for (let k = 0; k < 10; k++) R.add(box(5.0 - k * 0.04, 0.2, 0.36, lam({ color: k % 2 ? "#c8b898" : "#d8c8a8" }), 0, 0.1 + k * 0.2, DI_BACK + 3.4 - k * 0.32));
    R.add(box(5.2, 0.12, 1.8, lam({ color: "#8a2a2a" }), 0, 2.06, DI_BACK + 0.9)); for (const s of [-1, 1]) R.add(box(0.1, 1.0, 3.6, gold, s * 2.55, 1.5, DI_BACK + 1.9).rotateX(0.52));
    // columns with gilt capitals
    for (const x of [-5.2, 5.2]) for (const z of [2.4, -4.0, -10.5, -16.0]) { R.add(cyl(0.34, 0.34, H, lam({ color: "#efe0c4" }), x, H / 2, z, 18), cyl(0.5, 0.36, 0.4, gold, x, H - 0.25, z, 18), cyl(0.46, 0.46, 0.25, gold, x, 0.12, z, 18)); }
    // chandeliers + warm point lights
    for (const z of [1.0, -5.0, -11.5]) for (const x of [-3.0, 3.0]) { const c = makeChandelier(); c.position.set(x, H, z); R.add(c); }
    for (const [x, z] of [[-3, -1], [3, -1], [0, -8], [0, -14]] as [number, number][]) { const pl = new THREE.PointLight("#ffd8a0", 22, 12, 1.4); pl.position.set(x, H - 1.1, z); R.add(pl); }
    // glass display counters + their hanging signs
    const CASES: [number, number, number, string, string][] = [[-2.6, 0.2, 0, "宝石", "JEWELRY"], [2.6, 0.2, 1, "時計", "WATCHES"], [-2.6, -3.4, 2, "香水", "PERFUME"], [2.6, -3.4, 3, "呉服", "KIMONO"], [-3.0, -6.8, 0, "宝石", "JEWELRY"], [3.0, -6.8, 2, "香水", "PERFUME"], [-6.8, -6.5, 1, "時計", "WATCHES"], [6.8, -6.5, 3, "呉服", "KIMONO"], [-6.6, 0.4, 2, "香水", "PERFUME"], [6.6, 0.4, 0, "宝石", "JEWELRY"]];
    const glass = phong({ color: "#e8f4ff", transparent: true, opacity: 0.22, specular: "#ffffff", shininess: 140, depthWrite: false });
    for (const [x, z, k, jp, en] of CASES) { R.add(box(2.0, 0.78, 0.7, phong({ map: planks(5 + k, "#4a2a1e", false, [2, 1]), specular: "#a08060", shininess: 50 }), x, 0.39, z), box(2.04, 0.04, 0.74, gold, x, 0.8, z));
      const top = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.6), glowMat(caseTex(k), 1.15)); top.rotation.x = -Math.PI / 2; top.position.set(x, 0.83, z); R.add(top); R.add(box(1.96, 0.26, 0.66, glass, x, 0.96, z));
      const sb = new Pane(1.3, 0.5, 520, 1.25, true); sb.set(jp + en, signBoard(jp, en)); sb.mesh.position.set(x, 3.15, z); R.add(sb.mesh, cyl(0.008, 0.008, H - 3.4, gold, x - 0.5, (H + 3.4) / 2, z, 4), cyl(0.008, 0.008, H - 3.4, gold, x + 0.5, (H + 3.4) / 2, z, 4)); }
    // perfume / goods shelves on the side walls
    for (const s of [-1, 1]) for (const z of [0, -6, -13]) { const sT = ctex(512, 384, (g) => { g.fillStyle = "#5a3a26"; g.fillRect(0, 0, 512, 384); for (let r = 0; r < 4; r++) { g.fillStyle = "#c8a050"; g.fillRect(0, 86 + r * 96, 512, 8); for (let k = 0; k < 11; k++) { g.fillStyle = ["#f2a0c0", "#a0d8f2", "#f2d27a", "#e8e4dc", "#8a2a5a"][(k + r + z) % 5]; g.fillRect(14 + k * 45, 40 + r * 96, 30, 46); } } });
      const sp = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 2.6), lam({ map: sT })); sp.rotation.y = -s * Math.PI / 2; sp.position.set(s * 8.94, 1.6, z); R.add(sp); }
    // mannequins in kimono-coloured robes
    for (const [x, z, c] of [[-7.2, -1.5, "#8a2a5a"], [7.2, -1.5, "#2a5a8a"], [-7.0, -12, "#c85a2a"], [7.0, -12, "#2a7a5a"]] as [number, number, string][]) { const m = makeMannequin(c, c); m.position.set(x, 0, z); R.add(m); }
    // ---- the burger counter ----
    const front = ctex(1024, 340, (g) => { g.fillStyle = MRED; g.fillRect(0, 0, 1024, 340); g.fillStyle = "#ffffff"; for (let k = 0; k < 12; k++) g.fillRect(20 + k * 85, 40, 40, 260); g.fillStyle = MRED; g.fillRect(260, 110, 504, 120); T(g, "McDONALD'S", 512, 172, 96, MYEL, SANS, "900", "center", 480); });
    R.add(box(3.4, BC_TOP - 0.04, 0.8, [lam({ color: MRED }), lam({ color: MRED }), lam({ color: MRED }), lam({ color: MRED }), lam({ map: front }), lam({ color: MRED })], 0, (BC_TOP - 0.04) / 2, BC_Z));
    R.add(box(3.5, 0.05, 0.9, phong({ color: "#d8dce2", specular: "#ffffff", shininess: 90 }), 0, BC_TOP - 0.02, BC_Z));
    // back unit: griddle, steel cabinets, a shake machine, bag stacks
    const steel = phong({ color: "#c8ccd4", specular: "#ffffff", shininess: 90 });
    R.add(box(3.4, 0.95, 0.6, steel, 0, 0.475, BC_Z - 1.4), box(1.2, 0.06, 0.55, lam({ color: "#2a2a30" }), -0.8, 0.98, BC_Z - 1.4), box(0.5, 0.7, 0.45, steel, 1.1, 1.3, BC_Z - 1.45), cyl(0.06, 0.06, 0.2, lam({ color: "#e8e4dc" }), 1.0, 1.75, BC_Z - 1.4, 10), cyl(0.06, 0.06, 0.2, lam({ color: "#f2a0c0" }), 1.2, 1.75, BC_Z - 1.4, 10));
    for (let k = 0; k < 5; k++) { const p = makeBurger(1.15); p.position.set(-1.05 + k * 0.12, 1.0, BC_Z - 1.38 + 0.04 * (k % 2)); R.add(p); }
    for (let k = 0; k < 3; k++) { const b = makeBag(1.0); b.position.set(-1.3 + k * 0.24, BC_TOP, BC_Z + 0.05); b.rotation.y = 0.2 * (k - 1); R.add(b); }
    for (let k = 0; k < 4; k++) { const b = makeBurger(1.2); b.position.set(0.4 + k * 0.16, BC_TOP, BC_Z + 0.12 - 0.05 * (k % 2)); R.add(b); }
    { const f = makeFries(1.3); f.position.set(1.2, BC_TOP, BC_Z + 0.1); R.add(f); const s = makeShake(1.3); s.position.set(1.4, BC_TOP, BC_Z + 0.05); R.add(s); }
    // the hanging sign + the menu board behind, both self-lit
    { const hs = new Pane(2.8, 0.8, 900, 1.3, true); hs.set("h", (g, W, Hh) => { g.fillStyle = MRED; g.fillRect(0, 0, W, Hh); g.strokeStyle = MYEL; g.lineWidth = Hh * 0.06; g.strokeRect(Hh * 0.06, Hh * 0.06, W - Hh * 0.12, Hh - Hh * 0.12); T(g, "McDONALD'S", W / 2, Hh * 0.38, Hh * 0.38, MYEL, SANS, "900", "center", W * 0.9); T(g, "ハンバーガー · HAMBURGERS", W / 2, Hh * 0.76, Hh * 0.18, "#ffffff", JP, "900", "center", W * 0.9); });
      hs.mesh.position.set(0, 3.55, BC_Z + 0.2); R.add(hs.mesh, cyl(0.01, 0.01, H - 3.95, gold, -1.1, (H + 3.95) / 2, BC_Z + 0.2, 4), cyl(0.01, 0.01, H - 3.95, gold, 1.1, (H + 3.95) / 2, BC_Z + 0.2, 4)); }
    { const mb = new Pane(1.7, 0.95, 800, 1.25, true); mb.set("m", drawMenu71); mb.mesh.position.set(...BMENU); R.add(mb.mesh, box(1.8, 1.05, 0.06, lam({ color: "#2a2a30" }), BMENU[0], BMENU[1], BMENU[2] - 0.04), box(3.4, 3.0, 0.1, lam({ color: "#e8dcc4" }), 0, 2.5, BC_Z - 1.75)); }
    // stanchions (a velvet rope queue) in front of the counter
    for (let k = 0; k < 4; k++) { const x = -1.8 + k * 1.2; R.add(cyl(0.035, 0.035, 0.95, gold, x, 0.48, BC_Z + 2.1, 10), cyl(0.12, 0.12, 0.03, gold, x, 0.015, BC_Z + 2.1, 12)); if (k < 3) { const rope = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.02, 6, 20, Math.PI), lam({ color: "#8a1a2a" })); rope.rotation.z = Math.PI; rope.position.set(x + 0.6, 0.92, BC_Z + 2.1); R.add(rope); } }
    // the 1971 calendar on the near-left column (self-lit)
    this.cal = new Pane(0.5, 0.66, 400, 1.12, true); this.cal.set("c", (g, W, Hh) => drawCal71(g, W, Hh, 1)); this.cal.mesh.position.set(...DCAL); R.add(this.cal.mesh, box(0.56, 0.72, 0.03, gold, DCAL[0], DCAL[1], DCAL[2] - 0.02));
    R.add(box(0.7, 4.8, 0.7, lam({ color: "#efe0c4" }), DCAL[0], 2.4, DCAL[2] - 0.38));
    this.sun = sunOf("#ffe8c8", 1.0, [-4, 7, 6], [0, 0.8, -6], 12, 30); R.add(this.sun, this.sun.target, new THREE.HemisphereLight("#fff0d8", "#8a6a4a", 1.25));
    void rnd; void lerp;
  }
  update(t: number) { void t; }
}

// ================= 1971 suburb, golden hour =================
export const ROAD_Z = 0, LOT_SIGN: [number, number, number] = [-1.0, 2.5, -6.0], LOT_SIGN_W = 3.2, LOT_SIGN_H = 2.4;
export const drawComingSoon = (g: G, W: number, H: number) => { g.fillStyle = "#f6f0e0"; g.fillRect(0, 0, W, H); g.strokeStyle = MRED; g.lineWidth = H * 0.04; g.strokeRect(H * 0.04, H * 0.04, W - H * 0.08, H - H * 0.08);
  g.fillStyle = MRED; g.fillRect(H * 0.06, H * 0.06, W - H * 0.12, H * 0.26); T(g, "近日開店 · COMING SOON", W / 2, H * 0.19, H * 0.15, "#ffffff", JP, "900", "center", W * 0.88);
  drawBurger2D(g, W * 0.2, H * 0.68, H / 260); T(g, "ハンバーガー", W * 0.62, H * 0.52, H * 0.17, INKC, JP, "900", "center", W * 0.66); T(g, "HAMBURGERS", W * 0.62, H * 0.75, H * 0.14, MRED, SANS, "900", "center", W * 0.66); T(g, "STORE No.1 · 1971", W * 0.62, H * 0.9, H * 0.07, "#5a5a64", SANS, "800"); };
const fieldTex = () => ctex(512, 512, (g) => { g.fillStyle = "#5a8a3a"; g.fillRect(0, 0, 512, 512); for (let y = 0; y < 512; y += 16) { g.fillStyle = "rgba(255,220,140,0.25)"; g.fillRect(0, y, 512, 3); g.fillStyle = "#6a9a42"; for (let x = 0; x < 512; x += 12) g.fillRect(x + 3 * rnd(x, y), y + 5, 5, 8); } }, [10, 6]);
const grassTex = () => ctex(256, 256, (g) => { g.fillStyle = "#9a9a4a"; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 1400; i++) { g.fillStyle = rnd(i, 1) > 0.5 ? "#8a9a4a" : "#6a7a3a"; g.fillRect(256 * rnd(i, 2), 256 * rnd(i, 3), 3, 6); } }, [30, 30]);
const dirtTex = () => ctex(256, 256, (g) => { g.fillStyle = "#a88a62"; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 1200; i++) { g.fillStyle = rnd(i, 1) > 0.5 ? "#b89a72" : "#8a7050"; g.fillRect(256 * rnd(i, 2), 256 * rnd(i, 3), 3, 3); } }, [4, 3]);
const sunsetSky = () => ctex(512, 1024, (g) => { const gr = g.createLinearGradient(0, 0, 0, 1024); gr.addColorStop(0, "#4a5a9a"); gr.addColorStop(0.4, "#e8907a"); gr.addColorStop(0.62, "#ffb060"); gr.addColorStop(0.8, "#ffd27a"); gr.addColorStop(1, "#fff0c0"); g.fillStyle = gr; g.fillRect(0, 0, 512, 1024);
  g.fillStyle = "rgba(255,200,170,0.5)"; for (let i = 0; i < 9; i++) { g.beginPath(); g.ellipse(512 * rnd(i, 1), 360 + 240 * rnd(i, 2), 90 + 60 * rnd(i, 3), 12, 0, 0, 7); g.fill(); } });
const makeHouse = (seed: number) => { const g = new THREE.Group(), wcol = ["#e8dcc4", "#d8c8a8", "#c8b8a0", "#e4d8c8"][seed % 4], rcol = ["#3a4a5a", "#5a3a2a", "#2a3a4a", "#4a4a52"][seed % 4];
  const w = 6 + 2 * rnd(seed, 1), d = 5 + rnd(seed, 2) * 2; g.add(box(w, 2.8, d, lam({ color: wcol }), 0, 1.4, 0));
  for (const s of [-1, 1]) { const r = box(w + 0.6, 0.14, d / 2 + 0.7, lam({ color: rcol }), 0, 3.4, s * d / 4); r.rotation.x = s * 0.5; g.add(r); }
  const wT = ctex(128, 64, (c) => { c.fillStyle = "#ffd890"; c.fillRect(0, 0, 128, 64); c.strokeStyle = "#5a4a3a"; c.lineWidth = 6; c.strokeRect(0, 0, 128, 64); c.beginPath(); c.moveTo(64, 0); c.lineTo(64, 64); c.stroke(); });
  for (const x of [-w * 0.25, w * 0.25]) { const win = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.8), glowMat(wT, 1.1)); win.position.set(x, 1.6, d / 2 + 0.01); g.add(win); }
  return sh(g); };
export class Suburb71 {
  root = new THREE.Group(); sun: THREE.DirectionalLight; sign: Pane; car: THREE.Group;
  constructor() {
    const R = this.root;
    R.add(plane(260, 260, lam({ map: grassTex() }), 0, -0.02, -60, -Math.PI / 2));
    for (const [x, z, w, d] of [[-30, -30, 34, 30], [30, -32, 36, 30], [-34, 14, 30, 16], [32, 16, 30, 16]] as [number, number, number, number][]) R.add(plane(w, d, phong({ map: fieldTex(), specular: "#ffe0a0", shininess: 30 }), x, 0.0, z, -Math.PI / 2));
    // the road along x, with a centre line
    const asph = ctex(256, 64, (g) => { g.fillStyle = "#5a5a60"; g.fillRect(0, 0, 256, 64); for (let i = 0; i < 300; i++) { g.fillStyle = rnd(i, 1) > 0.5 ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.1)"; g.fillRect(256 * rnd(i, 2), 64 * rnd(i, 3), 2, 2); } g.fillStyle = "#f2e8c8"; for (let x = 0; x < 256; x += 64) g.fillRect(x, 30, 34, 4); }, [30, 1]);
    R.add(plane(240, 6, lam({ map: asph }), 0, 0.01, ROAD_Z, -Math.PI / 2));
    // the empty lot + the sign on posts
    R.add(plane(14, 9, lam({ map: dirtTex() }), -1, 0.015, -8.5, -Math.PI / 2));
    for (let k = 0; k < 30; k++) { const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.35, 5), lam({ color: k % 2 ? "#7a8a42" : "#8a9a4a" })); tuft.position.set(-7 + 13 * rnd(k, 1), 0.17, -12.5 + 8 * rnd(k, 2)); R.add(tuft); }
    for (const dx of [-1.2, 1.2]) R.add(box(0.14, LOT_SIGN[1] + 1.2, 0.14, lam({ color: "#6a4a32" }), LOT_SIGN[0] + dx, (LOT_SIGN[1] + 1.2) / 2 - 0.1, LOT_SIGN[2] - 0.08));
    R.add(box(LOT_SIGN_W + 0.16, LOT_SIGN_H + 0.16, 0.06, lam({ color: "#5a4a3a" }), LOT_SIGN[0], LOT_SIGN[1], LOT_SIGN[2] - 0.04));
    this.sign = new Pane(LOT_SIGN_W, LOT_SIGN_H, 1100, 1.0, true); this.sign.set("cs", drawComingSoon); this.sign.mesh.position.set(...LOT_SIGN); R.add(this.sign.mesh);
    // stakes + string marking the plot
    for (const [x, z] of [[-7.5, -4.6], [5.5, -4.6], [5.5, -12.5], [-7.5, -12.5]] as [number, number][]) R.add(box(0.06, 0.6, 0.06, lam({ color: "#e8d8b0" }), x, 0.3, z));
    // utility poles with crossarms and wires along the near verge
    const poleM = lam({ color: "#5a4a3a" }), wireM = lam({ color: "#1e1a1e" });
    const PX = [-36, -24, -12, 0, 12, 24, 36];
    for (const x of PX) R.add(cyl(0.12, 0.15, 9, poleM, x + 3, 4.5, -3.0, 8), box(2.0, 0.1, 0.1, poleM, x + 3, 8.4, -3.0), box(1.4, 0.08, 0.08, poleM, x + 3, 7.7, -3.0));
    for (let i = 0; i < PX.length - 1; i++) for (const [dy, dz] of [[8.3, -0.6], [8.3, 0.6], [7.6, 0]] as [number, number][]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 12, 4), wireM); w.rotation.z = Math.PI / 2; w.position.set(PX[i] + 9, dy, -3.0 + dz); R.add(w); }
    // houses scattered behind the fields and across the road
    for (const [x, z, ry, s] of [[-22, -20, 0.1, 1], [-12, -26, -0.2, 2], [16, -18, 0.15, 3], [26, -28, -0.1, 0], [-26, 12, Math.PI, 1], [18, 13, Math.PI + 0.2, 2], [8, -32, 0, 3], [11, -11, -0.3, 1], [-13, -13, 0.25, 2], [20, -8, -0.1, 0], [-4, -24, 0.05, 3]] as [number, number, number, number][]) { const h = makeHouse(s); h.position.set(x, 0, z); h.rotation.y = ry; R.add(h); }
    for (const [x, z, h] of [[-9, -14, 5.2], [7.5, -13, 4.6], [-15, -9, 4.0], [12, -8, 5.0], [-40, -14, 6], [40, -10, 6], [3, -20, 4.4]] as [number, number, number][]) { const t = makeTree(h, Math.round(x)); t.position.set(x, 0, z); R.add(t); }
    // a far ridge and a snow-capped mountain in the haze
    for (let k = 0; k < 6; k++) { const hl = new THREE.Mesh(new THREE.SphereGeometry(30 + 10 * rnd(k, 1), 18, 10), lam({ color: k % 2 ? "#7a7a9a" : "#8a8aa8" })); hl.scale.set(1.6, 0.28, 0.6); hl.position.set(-120 + k * 48, -2, -150); R.add(hl); }
    { const fuji = new THREE.Mesh(new THREE.ConeGeometry(55, 34, 32), new THREE.MeshBasicMaterial({ color: "#8a7a9a", fog: false })); fuji.position.set(-70, 12, -240); R.add(fuji); const cap = new THREE.Mesh(new THREE.ConeGeometry(15.5, 9.5, 32), new THREE.MeshBasicMaterial({ color: "#f4e8f0", fog: false })); cap.position.set(-70, 24.6, -239.5); R.add(cap); }
    // a bus stop, a bench, a bicycle
    R.add(cyl(0.04, 0.04, 2.2, lam({ color: "#8a8e96" }), 6.2, 1.1, 3.2, 8)); { const bs = new Pane(0.5, 0.5, 200, 1.0, true); bs.set("b", (g, W, H) => { g.fillStyle = "#f4f2ea"; g.beginPath(); g.arc(W / 2, H / 2, W * 0.46, 0, 7); g.fill(); g.strokeStyle = "#1e4aa8"; g.lineWidth = W * 0.08; g.stroke(); T(g, "バス", W / 2, H * 0.52, H * 0.34, "#1e4aa8", JP, "900"); }); bs.mesh.position.set(6.2, 2.3, 3.22); R.add(bs.mesh); }
    { const b = makeBench(1.6); b.position.set(7.6, 0, 3.6); b.rotation.y = Math.PI; R.add(b); const bk = makeBike("#3a6a9a"); bk.position.set(4.6, 0, 3.4); R.add(bk); }
    this.car = makeCar("#e8e0c8", 5); this.car.position.set(99, 0, 0); R.add(this.car);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), new THREE.MeshBasicMaterial({ map: sunsetSky(), side: THREE.BackSide, fog: false })); dome.position.set(0, -60, -30); R.add(dome);
    this.sun = sunOf("#ffb070", 3.0, [-26, 10, 6], [0, 0, -6], 26, 80); R.add(this.sun, this.sun.target, new THREE.HemisphereLight("#ffd8a0", "#8a6a5a", 1.6));
  }
  update(t: number) { void t; }
}

// ================= boards and papers =================
/** the CRT news in the 1971 living room: NEW FROM AMERICA / ハンバーガー? */
export const drawNewsTV = (g: G, W: number, H: number, t: number) => { const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, "#2a4a7a"); gr.addColorStop(1, "#1a2a4a"); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  g.fillStyle = "#d4232a"; g.fillRect(0, H * 0.05, W * 0.36, H * 0.15); T(g, "ニュース", W * 0.18, H * 0.13, H * 0.1, "#ffffff", JP, "900");
  drawBurger2D(g, W * 0.5, H * 0.56 + 3 * Math.sin(t * 3), H / 190);
  g.fillStyle = "rgba(0,0,0,0.55)"; g.fillRect(0, H * 0.78, W, H * 0.22); T(g, "NEW FROM AMERICA: ハンバーガー?", W / 2, H * 0.89, H * 0.09, "#ffffff", JP, "900", "center", W * 0.94);
  g.fillStyle = "rgba(255,255,255,0.06)"; for (let y = 0; y < H; y += 4) g.fillRect(0, y, W, 1); };
/** the contract on the boardroom table: signature k write-on */
export const drawContract = (g: G, W: number, H: number, k: number) => { g.fillStyle = PAPER; g.fillRect(0, 0, W, H); g.strokeStyle = "#c8b070"; g.lineWidth = W * 0.012; g.strokeRect(W * 0.04, W * 0.04, W * 0.92, H - W * 0.08);
  T(g, "AGREEMENT", W / 2, H * 0.1, H * 0.06, INKC, "Georgia, serif", "900"); T(g, "McDONALD'S  ·  JAPAN", W / 2, H * 0.2, H * 0.055, MRED, SANS, "900", "center", W * 0.86);
  g.fillStyle = "#9aa2b0"; for (let i = 0; i < 9; i++) g.fillRect(W * 0.12, H * (0.3 + i * 0.045), W * (0.6 + 0.16 * rnd(i, 4)), H * 0.012);
  g.strokeStyle = INKC; g.lineWidth = W * 0.006; g.beginPath(); g.moveTo(W * 0.1, H * 0.86); g.lineTo(W * 0.44, H * 0.86); g.moveTo(W * 0.56, H * 0.86); g.lineTo(W * 0.9, H * 0.86); g.stroke();
  // the American side already signed
  g.strokeStyle = "#1a3a8a"; g.lineWidth = W * 0.01; g.lineCap = "round"; g.beginPath(); g.moveTo(W * 0.6, H * 0.84); g.bezierCurveTo(W * 0.66, H * 0.76, W * 0.7, H * 0.9, W * 0.76, H * 0.8); g.bezierCurveTo(W * 0.8, H * 0.76, W * 0.84, H * 0.86, W * 0.88, H * 0.82); g.stroke();
  // Fujita's signature, written on
  if (k > 0) { g.save(); g.beginPath(); g.rect(W * 0.1, H * 0.7, W * 0.34 * k, H * 0.2); g.clip(); T(g, "藤田 田", W * 0.27, H * 0.82, H * 0.08, "#1a1a24", MINCHO, "900"); g.restore(); }
  T(g, "D. FUJITA", W * 0.27, H * 0.9, H * 0.028, "#5a5a64", SANS, "800"); };
export const contractTip = (k: number): [number, number] => [0.1 + 0.34 * clamp01(k), 0.8];
/** the planning board: Tokyo area map, suburb pin, then Fujita's theory (rings, arrows), then GINZA circled */
export type PlanK = { pin: number; ring: number; arrows: number; words: number; glow: number; circle: number };
export const PLAN0: PlanK = { pin: 1, ring: 0, arrows: 0, words: 0, glow: 0, circle: 0 };
export const CENTER: [number, number] = [0.6, 0.38], SUBURB: [number, number] = [0.22, 0.74];
export const drawPlan = (g: G, W: number, H: number, k: PlanK, t = 0) => {
  g.fillStyle = "#f6f2e6"; g.fillRect(0, 0, W, H);
  // the sea (bottom, Tokyo Bay + Sagami Bay) and the land
  g.fillStyle = "#a8d0e8"; g.fillRect(0, 0, W, H);
  g.fillStyle = "#e8e0c8"; g.beginPath(); g.moveTo(0, 0); g.lineTo(W, 0); g.lineTo(W, H * 0.5); g.bezierCurveTo(W * 0.85, H * 0.52, W * 0.74, H * 0.5, W * 0.7, H * 0.62); g.bezierCurveTo(W * 0.66, H * 0.74, W * 0.7, H * 0.9, W * 0.62, H); g.lineTo(W * 0.52, H); g.bezierCurveTo(W * 0.5, H * 0.86, W * 0.4, H * 0.8, W * 0.3, H * 0.82); g.bezierCurveTo(W * 0.2, H * 0.84, W * 0.1, H * 0.8, 0, H * 0.86); g.closePath(); g.fill();
  g.strokeStyle = "#7a9ab0"; g.lineWidth = W * 0.004; g.stroke();
  g.strokeStyle = "rgba(120,110,90,0.3)"; g.lineWidth = W * 0.003; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(W * CENTER[0], H * CENTER[1]); g.lineTo(W * (0.05 + 0.18 * i), H * (0.05 + 0.12 * (i % 3))); g.stroke(); }
  T(g, "東京湾", W * 0.82, H * 0.72, H * 0.04, "#4a7a9a", JP, "800"); T(g, "相模湾", W * 0.3, H * 0.93, H * 0.04, "#4a7a9a", JP, "800");
  // Tokyo
  g.fillStyle = "#c8b898"; g.beginPath(); g.ellipse(W * CENTER[0], H * CENTER[1], W * 0.13, H * 0.1, 0, 0, 7); g.fill();
  g.fillStyle = INKC; g.beginPath(); g.arc(W * CENTER[0], H * CENTER[1], W * 0.012, 0, 7); g.fill(); T(g, "東京 TOKYO", W * CENTER[0], H * (CENTER[1] - 0.12), H * 0.045, INKC, JP, "900");
  // title
  g.fillStyle = "#1e2a4a"; g.fillRect(0, 0, W, H * 0.09); T(g, "STORE No.1 — WHERE?", W / 2, H * 0.048, H * 0.055, "#ffffff", SANS, "900", "center", W * 0.9);
  // the suburb pin
  if (k.pin > 0) { const x = W * SUBURB[0], y = H * SUBURB[1]; g.fillStyle = "#3a6ac8"; g.beginPath(); g.arc(x, y - H * 0.04, W * 0.022, 0, 7); g.fill(); g.strokeStyle = INKC; g.lineWidth = W * 0.004; g.stroke(); g.beginPath(); g.moveTo(x, y - H * 0.02); g.lineTo(x, y); g.stroke();
    g.fillStyle = "rgba(255,255,255,0.85)"; g.fillRect(x - W * 0.14, y + H * 0.01, W * 0.28, H * 0.08); T(g, "茅ヶ崎 SUBURBS", x, y + H * 0.05, H * 0.035, "#3a6ac8", JP, "900", "center", W * 0.27); }
  // the theory: concentric rings around the centre, written on in red marker
  const cx = W * CENTER[0], cy = H * CENTER[1];
  g.strokeStyle = MRED; g.lineCap = "round";
  for (let r = 0; r < 3; r++) { const kk = clamp01(k.ring * 3 - r); if (kk <= 0) continue; g.lineWidth = W * 0.007; g.beginPath(); g.arc(cx, cy, W * (0.05 + r * 0.06), -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * kk); g.stroke(); }
  if (k.ring > 0) { const s = 1 + 0.06 * k.glow * Math.sin(t * 8); g.save(); g.translate(cx, cy); g.scale(s, s); g.fillStyle = k.glow > 0 ? `rgba(255,${200 - 80 * k.glow},60,${0.25 + 0.5 * k.glow})` : "rgba(255,200,60,0.25)"; g.beginPath(); g.arc(0, 0, W * 0.045, 0, 7); g.fill(); g.restore();
    T(g, "銀座 GINZA", cx, cy + H * 0.005, H * 0.038 * Math.min(1, k.ring * 3), MRED, JP, "900"); }
  // arrows spreading out from the centre to the rest of Japan
  for (let i = 0; i < 6; i++) { const kk = clamp01(k.arrows * 6 - i); if (kk <= 0) continue; const a = -2.6 + i * 0.75, r0 = W * 0.2, r1 = r0 + W * 0.2 * kk, x0 = cx + Math.cos(a) * r0, y0 = cy + Math.sin(a) * r0 * 0.85, x1 = cx + Math.cos(a) * r1, y1 = cy + Math.sin(a) * r1 * 0.85;
    g.lineWidth = W * 0.008; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); if (kk > 0.7) { const ha = Math.atan2(y1 - y0, x1 - x0), L = W * 0.03; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x1 - L * Math.cos(ha - 0.5), y1 - L * Math.sin(ha - 0.5)); g.moveTo(x1, y1); g.lineTo(x1 - L * Math.cos(ha + 0.5), y1 - L * Math.sin(ha + 0.5)); g.stroke(); } }
  if (k.words > 0) { g.save(); g.beginPath(); g.rect(0, H * 0.84, W * k.words, H * 0.16); g.clip(); g.fillStyle = "rgba(255,255,255,0.9)"; g.fillRect(W * 0.04, H * 0.86, W * 0.92, H * 0.11); T(g, "TRENDS START IN THE CENTER", W / 2, H * 0.915, H * 0.055, MRED, MARKER, "900", "center", W * 0.88); g.restore(); }
  // the suburb crossed out + GINZA circled hard (he picks it)
  if (k.circle > 0) { const x = W * SUBURB[0], y = H * SUBURB[1] - H * 0.02, L = W * 0.05 * clamp01(k.circle * 2); g.strokeStyle = MRED; g.lineWidth = W * 0.01; g.beginPath(); g.moveTo(x - L, y - L); g.lineTo(x + L, y + L); g.moveTo(x + L, y - L); g.lineTo(x - L, y + L); g.stroke();
    const kk = clamp01(k.circle * 2 - 1); if (kk > 0) { g.lineWidth = W * 0.013; g.beginPath(); g.ellipse(cx, cy, W * 0.2, H * 0.17, -0.1, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * kk); g.stroke(); if (kk > 0.9) T(g, "HERE!", cx + W * 0.2, cy - H * 0.16, H * 0.06, MRED, MARKER, "900"); } }
};
/** the building permit on the planning-office counter; stamp k = 却下 DENIED */
export const drawPermit = (g: G, W: number, H: number, stamp: number) => { g.fillStyle = PAPER; g.fillRect(0, 0, W, H); g.strokeStyle = "#1e3a5a"; g.lineWidth = W * 0.008; g.strokeRect(W * 0.03, W * 0.03, W * 0.94, H - W * 0.06);
  T(g, "建築許可申請", W / 2, H * 0.1, H * 0.075, "#1e3a5a", MINCHO, "900"); T(g, "BUILDING PERMIT", W / 2, H * 0.19, H * 0.05, "#1e3a5a", SANS, "900");
  const rows: [string, string][] = [["SITE", "茅ヶ崎 CHIGASAKI"], ["USE", "RESTAURANT · HAMBURGERS"], ["YEAR", "1971"]];
  rows.forEach(([a, b], i) => { const y = H * (0.34 + i * 0.12); T(g, a, W * 0.08, y, H * 0.04, "#5a5a64", SANS, "800", "left"); T(g, b, W * 0.32, y, H * 0.055, "#1a1a24", JP, "900", "left", W * 0.62); g.fillStyle = "#c8ccd4"; g.fillRect(W * 0.3, y + H * 0.04, W * 0.62, H * 0.006); });
  if (stamp > 0) { g.save(); g.translate(W * 0.62, H * 0.78); g.rotate(-0.16); const s = 1 + 0.4 * (1 - clamp01(stamp)); g.scale(s, s); g.globalAlpha = clamp01(stamp * 1.5);
    g.strokeStyle = "#c8242a"; g.lineWidth = H * 0.018; g.strokeRect(-W * 0.28, -H * 0.09, W * 0.56, H * 0.18); T(g, "却下 DENIED", 0, H * 0.005, H * 0.1, "#c8242a", JP, "900", "center", W * 0.52); g.restore(); } };
export const drawCityPlaque = (g: G, W: number, H: number) => { g.fillStyle = "#2a3a2a"; g.fillRect(0, 0, W, H); g.strokeStyle = "#e8c86a"; g.lineWidth = H * 0.04; g.strokeRect(H * 0.06, H * 0.06, W - H * 0.12, H - H * 0.12);
  T(g, "建築課", W / 2, H * 0.4, H * 0.32, "#ffffff", MINCHO, "900"); T(g, "BUILDING PERMITS", W / 2, H * 0.76, H * 0.16, "#e8c86a", SANS, "900", "center", W * 0.86); };
/** the 1982 press conference slide: restaurant sales, bars grow, McDonald's tallest + No.1 */
export const drawSales82 = (g: G, W: number, H: number, k: number, crown: number) => { g.fillStyle = "#14203a"; g.fillRect(0, 0, W, H);
  T(g, "1982", W / 2, H * 0.1, H * 0.11, MYEL, SANS, "900"); T(g, "RESTAURANT SALES IN JAPAN", W / 2, H * 0.2, H * 0.05, "#ffffff", SANS, "900", "center", W * 0.9);
  const B: [string, number, string][] = [["A", 0.42, "#6a7a9a"], ["B", 0.55, "#6a7a9a"], ["McD", 1.0, MRED], ["C", 0.5, "#6a7a9a"], ["D", 0.36, "#6a7a9a"]];
  const base = H * 0.86, top = H * 0.36, bw = W * 0.13;
  g.fillStyle = "#3a4a6a"; g.fillRect(W * 0.06, base, W * 0.88, H * 0.006);
  B.forEach(([n, v, c], i) => { const x = W * (0.12 + i * 0.17), kk = sstep(k * 1.4 - (n === "McD" ? 0.25 : 0.05 * i)), h = (base - top) * v * kk; g.fillStyle = c; g.fillRect(x - bw / 2, base - h, bw, h);
    T(g, n === "McD" ? "McDONALD'S" : `CHAIN ${n}`, x, base + H * 0.04, H * (n === "McD" ? 0.032 : 0.028), n === "McD" ? MYEL : "#a8b4cc", SANS, "900", "center", bw * 1.5); });
  if (crown > 0) { const x = W * (0.12 + 2 * 0.17), y = top - H * 0.07, s = sstep(crown); g.save(); g.translate(x, y); g.scale(s, s);
    g.fillStyle = MYEL; g.strokeStyle = INKC; g.lineWidth = W * 0.006; g.beginPath(); g.moveTo(-W * 0.08, H * 0.03); g.lineTo(-W * 0.08, -H * 0.03); g.lineTo(-W * 0.04, H * 0.0); g.lineTo(0, -H * 0.05); g.lineTo(W * 0.04, 0); g.lineTo(W * 0.08, -H * 0.03); g.lineTo(W * 0.08, H * 0.03); g.closePath(); g.fill(); g.stroke();
    T(g, "No.1", 0, H * 0.075, H * 0.05, MYEL, SANS, "900"); g.restore(); } };
/** the street billboard in hook A: the customer count rolling up */
export const drawCount = (g: G, W: number, H: number, k: number, t: number) => { g.fillStyle = "#120c1e"; g.fillRect(0, 0, W, H); g.strokeStyle = MYEL; g.lineWidth = H * 0.025; g.strokeRect(H * 0.03, H * 0.03, W - H * 0.06, H - H * 0.06);
  const n = Math.round(1e9 * sstep(k)), s = n.toLocaleString("en-US"); g.save(); g.shadowColor = "#ffb030"; g.shadowBlur = H * 0.06; T(g, s + (k >= 1 ? "+" : ""), W / 2, H * 0.42, H * 0.25, MYEL, SANS, "900", "center", W * 0.92); g.restore();
  T(g, "CUSTOMERS A YEAR", W / 2, H * 0.72, H * 0.12, "#ffffff", SANS, "900", "center", W * 0.86); drawBurger2D(g, W * 0.1, H * 0.82, H / 520); drawBurger2D(g, W * 0.9, H * 0.82, H / 520);
  g.fillStyle = "rgba(255,255,255,0.05)"; for (let y = 0; y < H; y += 5) g.fillRect(0, y, W, 1); void t; };
void lerp;
