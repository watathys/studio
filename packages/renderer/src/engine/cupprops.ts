// Ported from the Lantern Pro engine: templates/lantern-pro/cupnoodle-kit/cupprops.ts
// (c) Thys; engine lineage MIT, see packages/renderer/LICENSE and THIRD_PARTY_NOTICES.md. Do not import from the reference folder at runtime.
// "The Noodles That Went Viral in 1972": shared props and drawings (all original; the product appears only as plain
// words in a generic heavy sans, never as its real logo or cup artwork).
import * as THREE from "three";
import { Pen } from "./toon";
import { rnd } from "./paintkit";
import { lam, phong, box, cyl, sh, ctex, SANS, JP, Pane, bannerTex } from "./pockyprops";
export { lam, phong, box, cyl, sh, ctex, SANS, JP, Pane, bannerTex };
export const RED = "#d4232a", GOLD = "#d8a838", INKC = "#241726";
export const T = (g: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, col: string, font = SANS, weight = "900", align: CanvasTextAlign = "center", maxW = 0) => {
  g.font = `${weight} ${size}px ${font}`; if (maxW) { let fs = size; while (g.measureText(s).width > maxW && fs > 6) { fs -= 2; g.font = `${weight} ${fs}px ${font}`; } }
  g.fillStyle = col; g.textAlign = align; g.textBaseline = "middle"; g.fillText(s, x, y);
};

// ---------------- the cup ----------------
let CUPTEX: THREE.Texture | null = null;
const cupTex = () => CUPTEX ?? (CUPTEX = ctex(1024, 256, (g) => {
  g.fillStyle = "#f8f5ee"; g.fillRect(0, 0, 1024, 256);
  g.fillStyle = RED; g.fillRect(0, 196, 1024, 60); g.fillStyle = GOLD; g.fillRect(0, 186, 1024, 10); g.fillRect(0, 14, 1024, 8);
  for (const x of [256, 768]) { T(g, "CUP", x, 70, 62, RED, SANS, "900"); T(g, "NOODLE", x, 136, 70, RED, SANS, "900", "center", 400); }
  g.fillStyle = "rgba(0,0,0,0.05)"; for (let i = 0; i < 40; i++) g.fillRect(i * 26, 0, 2, 186);
}));
const lidM = lam({ color: "#ece6d8" }), insideM = lam({ color: "#f2ede2", side: THREE.BackSide }), noodM = lam({ color: "#e8c890" });
/** a cup standing up: 0.105 m tall, rim r 0.047, base r 0.034. open = lid off with noodles + a fork */
export const makeCup = (s = 1, open = false) => {
  const g = new THREE.Group();
  const side = lam({ map: cupTex() });
  const c = new THREE.Mesh(new THREE.CylinderGeometry(0.047, 0.034, 0.105, 28, 1, true), side); c.position.y = 0.0525; g.add(c);
  const inn = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.033, 0.104, 28, 1, true), insideM); inn.position.y = 0.0525; g.add(inn);
  g.add(cyl(0.034, 0.034, 0.004, lam({ color: "#e8e2d4" }), 0, 0.002, 0, 20));
  if (!open) { g.add(cyl(0.049, 0.049, 0.004, lidM, 0, 0.107, 0, 28)); }
  else {
    const n = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.01, 24), noodM); n.position.y = 0.09; g.add(n);
    for (let i = 0; i < 9; i++) { const b = new THREE.Mesh(new THREE.TorusGeometry(0.008, 0.0025, 5, 10), noodM); b.position.set(0.028 * Math.cos(i * 2.4) * rnd(i, 1), 0.096, 0.028 * Math.sin(i * 2.4) * rnd(i, 1)); b.rotation.x = Math.PI / 2; g.add(b); }
    for (let i = 0; i < 4; i++) g.add(box(0.008, 0.004, 0.008, lam({ color: ["#e05030", "#4a9a3a", "#e8d070", "#c87a4a"][i] }), 0.02 * Math.cos(i * 1.6), 0.098, 0.02 * Math.sin(i * 1.6)));
    const fork = box(0.006, 0.12, 0.003, lam({ color: "#f0ece4" }), 0.018, 0.13, -0.01); fork.rotation.z = -0.35; g.add(fork);
  }
  g.scale.setScalar(s); return sh(g);
};
/** a pyramid of closed cups on a table top at y = 0 (front row at z = 0), rows = bottom row count */
export const makeCupPyramid = (rows = 5, s = 1) => {
  const g = new THREE.Group(), d = 0.1 * s;
  for (let L = 0; L < rows; L++) for (let k = 0; k < rows - L; k++) for (let r = 0; r < 2; r++) { const c = makeCup(s); c.position.set((k - (rows - L - 1) / 2) * d, L * 0.108 * s, -r * d - L * 0.02 * s); g.add(c); }
  return g;
};
/** a bag-ramen pillow pack (lying flat, front up): 0.17 x 0.03 x 0.13 m */
let BAGTEX: THREE.Texture | null = null;
export const makeBag = (s = 1) => {
  const tx = BAGTEX ?? (BAGTEX = ctex(340, 260, (g) => { g.fillStyle = "#f2a020"; g.fillRect(0, 0, 340, 260); g.fillStyle = "#ffffff"; g.beginPath(); g.ellipse(170, 150, 120, 70, 0, 0, 7); g.fill();
    g.fillStyle = "#e8c070"; for (let i = 0; i < 6; i++) { g.beginPath(); g.ellipse(170 + 60 * Math.cos(i), 150 + 30 * Math.sin(i * 1.7), 40, 18, i, 0, 7); g.fill(); }
    T(g, "RAMEN", 170, 50, 54, RED, SANS, "900"); T(g, "ラーメン", 170, 228, 34, "#7a2a10", JP, "800"); }));
  const side = lam({ color: "#e08a18" }), top = lam({ map: tx });
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.03, 0.13), [side, side, top, side, side, side]); m.position.y = 0.015;
  const g = new THREE.Group(); g.add(m); g.scale.setScalar(s); return sh(g);
};
/** a bento box on a table, lid off beside it; frozen = an ice crust over the rice */
export const makeBento = (frozen: boolean) => {
  const g = new THREE.Group();
  g.add(box(0.2, 0.05, 0.14, lam({ color: "#8a2a24" }), 0, 0.025, 0), box(0.188, 0.01, 0.128, lam({ color: frozen ? "#e8f2fa" : "#f4f0e8" }), 0, 0.046, 0));
  g.add(box(0.06, 0.012, 0.05, lam({ color: frozen ? "#c88a7a" : "#d86a4a" }), 0.05, 0.054, 0.02), cyl(0.012, 0.012, 0.012, lam({ color: "#c83a3a" }), -0.03, 0.054, 0, 12));
  if (frozen) { const frost = ctex(256, 180, (q) => { q.fillStyle = "#e4f2fc"; q.fillRect(0, 0, 256, 180); q.strokeStyle = "rgba(120,170,210,0.8)"; q.lineWidth = 3; for (let i = 0; i < 9; i++) { q.beginPath(); let x = 256 * rnd(i, 1), y = 180 * rnd(i, 2); q.moveTo(x, y); for (let k = 0; k < 4; k++) { x += 50 * (rnd(i * 7 + k, 3) - 0.5); y += 50 * (rnd(i * 7 + k, 4) - 0.5); q.lineTo(x, y); } q.stroke(); }
      q.fillStyle = "rgba(255,255,255,0.9)"; for (let i = 0; i < 160; i++) q.fillRect(256 * rnd(i, 5), 180 * rnd(i, 6), 3, 3); });
    g.add(box(0.19, 0.014, 0.13, phong({ map: frost, specular: "#ffffff", shininess: 90 }), 0, 0.064, 0)); }
  const lid = box(0.2, 0.012, 0.14, lam({ color: "#6a1e1a" }), 0.19, 0.006, 0.06); lid.rotation.y = 0.3; g.add(lid);
  const ch = box(0.2, 0.005, 0.005, lam({ color: "#c8a070" }), 0, 0.075, -0.09); g.add(ch);
  return sh(g);
};
/** a 1970s steel thermos flask, 0.32 m */
export const makeThermos = () => { const g = new THREE.Group(); const st = phong({ color: "#b8c0c8", specular: "#ffffff", shininess: 70 });
  g.add(cyl(0.05, 0.05, 0.26, st, 0, 0.13, 0, 18), cyl(0.04, 0.05, 0.04, lam({ color: "#3a5a8a" }), 0, 0.28, 0, 18), cyl(0.042, 0.042, 0.03, lam({ color: "#2a2a34" }), 0, 0.315, 0, 18)); return sh(g); };
/** a 1970s TV studio camera on a tripod, facing -z; tally = the red LIVE lamp mesh */
export const makeTVCam = () => {
  const g = new THREE.Group(), body = lam({ color: "#6a6e78" }), dark = lam({ color: "#24242c" });
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2, leg = box(0.03, 1.35, 0.03, dark, 0.28 * Math.sin(a), 0.62, 0.28 * Math.cos(a)); leg.rotation.set(0.22 * Math.cos(a), 0, -0.22 * Math.sin(a)); g.add(leg); }
  g.add(box(0.16, 0.12, 0.16, dark, 0, 1.3, 0));
  const head = new THREE.Group(); head.position.set(0, 1.5, 0); g.add(head);
  head.add(box(0.34, 0.32, 0.6, body, 0, 0, 0.05), box(0.36, 0.06, 0.62, dark, 0, 0.19, 0.05));
  const lens = cyl(0.1, 0.12, 0.34, dark, 0, 0, -0.42, 20); lens.rotation.x = Math.PI / 2; head.add(lens);
  const glass = cyl(0.085, 0.085, 0.01, phong({ color: "#2a3a5a", specular: "#ffffff", shininess: 100 }), 0, 0, -0.595, 20); glass.rotation.x = Math.PI / 2; head.add(glass);
  head.add(box(0.2, 0.16, 0.16, dark, 0, 0.26, 0.28));
  const vf = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.12), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.7, 0.8, 0.9) })); vf.position.set(0, 0.26, 0.361); head.add(vf);
  const tally = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 0.3, 0.25) })); tally.position.set(0, 0.25, -0.12); head.add(tally);
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.1), lam({ map: bannerTex([["TV  中継", "#ffffff", 0.52, 0.62, JP]], 300, 100, "#c8232a", "") })); plate.rotation.y = Math.PI / 2; plate.position.set(0.172, 0.02, 0.05); head.add(plate);
  const plate2 = plate.clone(); plate2.rotation.y = -Math.PI / 2; plate2.position.x = -0.172; head.add(plate2);
  for (const s of [-1, 1]) { const h = box(0.03, 0.03, 0.5, dark, s * 0.15, -0.05, 0.55); h.rotation.x = -0.4; head.add(h); }
  return { g: sh(g), tally };
};
/** a riot shield (silver duralumin, viewing slot), standing; front faces +z */
export const makeShield = () => { const g = new THREE.Group(); const m = phong({ color: "#c8ccd4", specular: "#ffffff", shininess: 60 });
  g.add(box(0.56, 1.0, 0.02, m, 0, 0.62, 0), box(0.3, 0.05, 0.025, lam({ color: "#2a2a34" }), 0, 0.98, 0.005), box(0.58, 0.04, 0.03, lam({ color: "#8a8e96" }), 0, 0.13, 0));
  const lab = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.12), lam({ map: bannerTex([["警視庁", "#ffffff", 0.52, 0.7, JP]], 300, 90, "#2a3a6a", "") })); lab.position.set(0, 0.62, 0.012); g.add(lab); return sh(g); };
/** a 1970s wooden TV on splayed legs; screen = a Pane (4:3) facing +z, centre at (0, 0.95, 0.28) */
export const makeCRT = () => {
  const g = new THREE.Group(), wood = lam({ color: "#7a4a2a" });
  g.add(box(1.1, 0.78, 0.55, wood, 0, 0.92, 0), box(0.96, 0.66, 0.02, lam({ color: "#1a1a20" }), -0.04, 0.95, 0.276));
  for (const [x, z] of [[-0.45, -0.2], [0.45, -0.2], [-0.45, 0.2], [0.45, 0.2]]) { const l = box(0.04, 0.55, 0.04, lam({ color: "#4a2a1a" }), x, 0.28, z); l.rotation.z = -Math.sign(x) * 0.12; g.add(l); }
  g.add(box(0.1, 0.5, 0.01, lam({ color: "#c8b898" }), 0.47, 0.95, 0.278));
  for (let i = 0; i < 2; i++) g.add(cyl(0.025, 0.025, 0.03, lam({ color: "#2a2a2a" }), 0.47, 1.1 - i * 0.12, 0.29, 12).rotateX(Math.PI / 2));
  for (const s of [-1, 1]) { const ant = box(0.012, 0.6, 0.012, lam({ color: "#c8c8cc" }), s * 0.18, 1.55, -0.1); ant.rotation.z = -s * 0.45; g.add(ant); }
  const screen = new Pane(0.82, 0.6, 640, 1.25); screen.mesh.position.set(-0.04, 0.95, 0.288); g.add(screen.mesh);
  return { g: sh(g), screen };
};

// ---------------- 2D drawings ----------------
/** the lodge on the snowy mountainside as broadcast (TV screen content). mode: lodge | slurp | ratings (k 0..1) */
export const drawBroadcast = (g: CanvasRenderingContext2D, W: number, H: number, t: number, mode: "lodge" | "slurp", ratings = 0) => {
  const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, "#b8c4cc"); sky.addColorStop(1, "#e8eef2"); g.fillStyle = sky; g.fillRect(0, 0, W, H);
  if (mode === "lodge") {
    g.fillStyle = "#8a98a8"; g.beginPath(); g.moveTo(0, H * 0.5); g.lineTo(W * 0.3, H * 0.22); g.lineTo(W * 0.62, H * 0.42); g.lineTo(W * 0.85, H * 0.25); g.lineTo(W, H * 0.4); g.lineTo(W, H); g.lineTo(0, H); g.fill();
    g.fillStyle = "#f4f6f8"; g.beginPath(); g.moveTo(0, H * 0.62); g.quadraticCurveTo(W * 0.5, H * 0.5, W, H * 0.6); g.lineTo(W, H); g.lineTo(0, H); g.fill();
    g.fillStyle = "#6a4a32"; g.fillRect(W * 0.34, H * 0.36, W * 0.34, H * 0.3); g.fillStyle = "#3a2a22"; g.beginPath(); g.moveTo(W * 0.31, H * 0.38); g.lineTo(W * 0.51, H * 0.24); g.lineTo(W * 0.71, H * 0.38); g.fill();
    g.fillStyle = "#f4f6f8"; g.beginPath(); g.moveTo(W * 0.33, H * 0.37); g.lineTo(W * 0.51, H * 0.25); g.lineTo(W * 0.69, H * 0.37); g.lineTo(W * 0.51, H * 0.3); g.fill();
    g.fillStyle = "#c8d8e4"; for (let r = 0; r < 3; r++) for (let k = 0; k < 5; k++) g.fillRect(W * (0.36 + k * 0.064), H * (0.4 + r * 0.085), W * 0.04, H * 0.05);
    for (let i = 0; i < 14; i++) { const x = W * (0.08 + 0.06 * i), y = H * (0.8 + 0.04 * Math.sin(i)); g.fillStyle = "#2a3448"; g.fillRect(x - 6, y - 30, 12, 30); g.beginPath(); g.arc(x, y - 34, 7, 0, 7); g.fill(); g.fillStyle = "#c8ccd4"; g.fillRect(x - 9, y - 22, 18, 26); }
  } else {
    g.fillStyle = "#f4f6f8"; g.fillRect(0, H * 0.62, W, H);
    for (let i = 0; i < 4; i++) { const x = W * (0.14 + 0.24 * i), y = H * 0.95, s = H / 300;
      g.fillStyle = "#2a3448"; g.beginPath(); g.roundRect(x - 34 * s, y - 120 * s, 68 * s, 120 * s, 18 * s); g.fill();
      g.fillStyle = "#f0d0b0"; g.beginPath(); g.arc(x, y - 140 * s, 26 * s, 0, 7); g.fill(); g.fillStyle = "#3a4458"; g.beginPath(); g.arc(x, y - 146 * s, 28 * s, Math.PI, 0); g.fill();
      g.fillStyle = "#f8f5ee"; g.fillRect(x - 13 * s, y - 120 * s, 26 * s, 30 * s); g.fillStyle = RED; g.fillRect(x - 13 * s, y - 98 * s, 26 * s, 8 * s);
      g.strokeStyle = "rgba(255,255,255,0.85)"; g.lineWidth = 4 * s; for (let k = 0; k < 3; k++) { const ph = (t * 0.8 + k / 3 + i * 0.2) % 1; g.globalAlpha = 1 - ph; g.beginPath(); g.moveTo(x - 6 * s + k * 6 * s, y - 126 * s - ph * 50 * s); g.quadraticCurveTo(x + 10 * s, y - 140 * s - ph * 60 * s, x - 4 * s + k * 6 * s, y - 160 * s - ph * 70 * s); g.stroke(); } g.globalAlpha = 1; }
  }
  // falling snow, scanlines, LIVE bug
  g.fillStyle = "#ffffff"; for (let i = 0; i < 70; i++) { const x = (W * rnd(i, 1) + t * 20 * rnd(i, 3)) % W, y = (H * rnd(i, 2) + t * 60 * (0.6 + rnd(i, 4))) % H; g.fillRect(x, y, 3, 3); }
  g.fillStyle = "rgba(0,0,0,0.08)"; for (let y = 0; y < H; y += 4) g.fillRect(0, y, W, 1);
  g.fillStyle = RED; g.fillRect(W * 0.04, H * 0.05, W * 0.24, H * 0.11); T(g, "中継 LIVE", W * 0.16, H * 0.105, H * 0.07, "#ffffff", JP, "900", "center", W * 0.22);
  if (ratings > 0) { const cx = W * 0.76, cy = H * 0.3, r = H * 0.2; g.fillStyle = "rgba(20,24,40,0.85)"; g.beginPath(); g.roundRect(cx - r * 1.4, cy - r * 1.3, r * 2.8, r * 3.1, 14); g.fill();
    g.fillStyle = "#3a4058"; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill(); g.fillStyle = "#ffcc2a"; g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + ratings * 0.9 * Math.PI * 2); g.closePath(); g.fill();
    T(g, `${Math.round(ratings * 90)}%`, cx, cy + r * 1.42, r * 0.62, "#ffffff", SANS, "900"); }
  const vg = g.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, W * 0.7); vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(0,0,0,0.35)"); g.fillStyle = vg; g.fillRect(0, 0, W, H);
};
/** a shelf price tag: big yen price, a label above */
export const drawTag = (g: CanvasRenderingContext2D, W: number, H: number, label: string, price: string, hot = false) => {
  g.fillStyle = hot ? "#fff4c8" : "#ffffff"; g.fillRect(0, 0, W, H); g.strokeStyle = hot ? RED : "#2a2a34"; g.lineWidth = W * 0.04; g.strokeRect(W * 0.03, W * 0.03, W - W * 0.06, H - W * 0.06);
  T(g, label, W / 2, H * 0.24, H * 0.17, "#2a2a34", JP, "800", "center", W * 0.86); T(g, price, W / 2, H * 0.64, H * 0.42, hot ? RED : "#2a2a34", SANS, "900", "center", W * 0.9);
};
/** the tasting stall's tally board: cups sold (k 0..1 of 20,000) and the clock (h 0..1 of four hours) */
export const drawTally = (g: CanvasRenderingContext2D, W: number, H: number, k: number, h: number) => {
  g.fillStyle = "#1e2a22"; g.fillRect(0, 0, W, H); g.strokeStyle = "#c8a85a"; g.lineWidth = W * 0.025; g.strokeRect(W * 0.03, W * 0.03, W - W * 0.06, H - W * 0.06);
  T(g, "売れた数  CUPS SOLD", W / 2, H * 0.12, H * 0.065, "#f4ecd8", JP, "800", "center", W * 0.86);
  T(g, Math.round(20000 * k).toLocaleString("en-US"), W / 2, H * 0.3, H * 0.17, k >= 1 ? "#ffd84a" : "#ffffff", SANS, "900", "center", W * 0.9);
  const cx = W / 2, cy = H * 0.66, r = H * 0.17; g.fillStyle = "#f4ecd8"; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill(); g.strokeStyle = "#2a2a34"; g.lineWidth = r * 0.08; g.stroke();
  if (h > 0) { g.fillStyle = "rgba(212,35,42,0.35)"; g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, r * 0.92, -Math.PI / 2, -Math.PI / 2 + (h * 4 / 12) * Math.PI * 2); g.closePath(); g.fill(); }
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; g.fillStyle = "#2a2a34"; g.fillRect(cx + Math.sin(a) * r * 0.8 - 2, cy - Math.cos(a) * r * 0.8 - 2, 4, 4); }
  const ha = -Math.PI / 2 + (h * 4 / 12) * Math.PI * 2, ma = -Math.PI / 2 + h * 4 * Math.PI * 2; g.strokeStyle = "#2a2a34"; g.lineCap = "round";
  g.lineWidth = r * 0.09; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(ha) * r * 0.5, cy + Math.sin(ha) * r * 0.5); g.stroke();
  g.lineWidth = r * 0.05; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(ma) * r * 0.75, cy + Math.sin(ma) * r * 0.75); g.stroke();
  T(g, h >= 0.999 ? "4 HOURS" : `${(h * 4).toFixed(1)} HOURS`, W / 2, H * 0.92, H * 0.08, h >= 0.999 ? "#ffd84a" : "#f4ecd8", SANS, "900");
};
/** the store's hanging board: fifty billion sold (k = count-up 0..1) */
export const drawBillion = (g: CanvasRenderingContext2D, W: number, H: number, k: number) => {
  g.fillStyle = RED; g.fillRect(0, 0, W, H); g.strokeStyle = GOLD; g.lineWidth = H * 0.05; g.strokeRect(H * 0.05, H * 0.05, W - H * 0.1, H - H * 0.1);
  const n = Math.round(50 * k * k * (3 - 2 * k)); T(g, `${n},000,000,000`, W / 2, H * 0.42, H * 0.34, "#ffffff", SANS, "900", "center", W * 0.9);
  T(g, "CUP NOODLES SOLD WORLDWIDE", W / 2, H * 0.78, H * 0.13, "#ffe6a0", SANS, "900", "center", W * 0.86);
};
/** stall banner + tasting sign texts */
export const stallBanner = () => bannerTex([["カップヌードル 試食", "#ffffff", 0.38, 0.36, JP], ["FREE TASTING", "#ffe6a0", 0.78, 0.26]], 900, 260, RED, "#ffe6a0");
export const paradiseBanner = () => bannerTex([["歩行者天国", "#ffffff", 0.36, 0.4, JP], ["PEDESTRIAN PARADISE · GINZA", "#2a2a34", 0.78, 0.22]], 1200, 300, "#f2c23a", "#ffffff");
export const newSign = () => bannerTex([["新発売!", RED, 0.24, 0.2, JP], ["CUP NOODLE", RED, 0.52, 0.22], ["NEW", "#2a2a34", 0.8, 0.18]], 500, 400, "#ffffff", RED);

// ---------------- effect cards (Pen on its own canvas) ----------------
export const fxSteam = (p: Pen, ph: number) => { const g = p.g, W = g.canvas.width, H = g.canvas.height; g.lineCap = "round";
  for (let k = 0; k < 3; k++) { const q = (ph + k / 3) % 1; g.strokeStyle = `rgba(255,255,255,${0.8 * Math.sin(Math.PI * q)})`; g.lineWidth = W * 0.07; const x0 = W * (0.3 + 0.2 * k), y0 = H * (0.95 - q * 0.45);
    g.beginPath(); g.moveTo(x0, y0); g.bezierCurveTo(x0 - W * 0.15, y0 - H * 0.12, x0 + W * 0.15, y0 - H * 0.22, x0, y0 - H * 0.38); g.stroke(); } };
export const fxPuff = (p: Pen) => { const g = p.g, W = g.canvas.width; for (let i = 0; i < 5; i++) { const x = W * (0.3 + 0.4 * rnd(i, 1)), y = W * (0.35 + 0.3 * rnd(i, 2)), r = W * (0.14 + 0.1 * rnd(i, 3));
  const gr = g.createRadialGradient(x, y, 1, x, y, r); gr.addColorStop(0, "rgba(255,255,255,0.75)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } };
export const fxQuestion = (p: Pen) => { const g = p.g, W = g.canvas.width; g.fillStyle = "#ffffff"; g.strokeStyle = INKC; g.lineWidth = W * 0.05; g.beginPath(); g.arc(W / 2, W / 2, W * 0.42, 0, 7); g.fill(); g.stroke();
  T(g, "?", W / 2, W * 0.53, W * 0.62, RED, SANS, "900"); };
export const fxLive = (p: Pen) => { const g = p.g, W = g.canvas.width, H = g.canvas.height; g.fillStyle = RED; g.beginPath(); g.roundRect(W * 0.04, H * 0.1, W * 0.92, H * 0.8, H * 0.2); g.fill(); g.strokeStyle = "#ffffff"; g.lineWidth = H * 0.06; g.stroke();
  g.fillStyle = "#ffffff"; g.beginPath(); g.arc(W * 0.18, H / 2, H * 0.14, 0, 7); g.fill(); T(g, "LIVE", W * 0.58, H * 0.52, H * 0.5, "#ffffff", SANS, "900"); };
export const fxClink = (p: Pen) => { const g = p.g, W = g.canvas.width; g.strokeStyle = "#ffffff"; g.lineWidth = W * 0.04; g.lineCap = "round"; for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; g.beginPath(); g.moveTo(W / 2 + Math.cos(a) * W * 0.18, W / 2 + Math.sin(a) * W * 0.18); g.lineTo(W / 2 + Math.cos(a) * W * 0.4, W / 2 + Math.sin(a) * W * 0.4); g.stroke(); } };
export const fxIce = (p: Pen) => { const g = p.g, W = g.canvas.width; g.strokeStyle = "#e8f6ff"; g.lineWidth = W * 0.03; for (let i = 0; i < 3; i++) { const x = W * (0.2 + 0.3 * i), y = W * (0.3 + 0.4 * rnd(i, 4)), r = W * 0.1;
  for (let k = 0; k < 3; k++) { const a = (k / 3) * Math.PI; g.beginPath(); g.moveTo(x - Math.cos(a) * r, y - Math.sin(a) * r); g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); g.stroke(); } } };
/** a 2D cup for puppet hands (handle point at x,y = where the fist is); steam animated by t */
export const drawCup2D = (g: CanvasRenderingContext2D, x: number, y: number, t: number, steam = true, s = 1) => {
  g.save(); g.translate(x, y); g.scale(s, s); g.lineJoin = "round";
  g.beginPath(); g.moveTo(-40, -92); g.lineTo(40, -92); g.lineTo(30, 14); g.lineTo(-30, 14); g.closePath(); g.fillStyle = "#f8f5ee"; g.fill(); g.lineWidth = 9; g.strokeStyle = INKC; g.stroke();
  g.fillStyle = RED; g.beginPath(); g.moveTo(-34, -22); g.lineTo(34, -22); g.lineTo(31, 4); g.lineTo(-31, 4); g.closePath(); g.fill(); g.fillStyle = GOLD; g.fillRect(-36, -34, 72, 7);
  g.fillStyle = RED; g.font = `900 17px ${SANS}`; g.textAlign = "center"; g.fillText("CUP", 0, -66); g.fillText("NOODLE", 0, -46);
  g.fillStyle = "#e8c890"; g.beginPath(); g.ellipse(0, -92, 38, 8, 0, 0, Math.PI * 2); g.fill(); g.lineWidth = 5; g.stroke();
  g.strokeStyle = "#f0ece4"; g.lineWidth = 7; g.beginPath(); g.moveTo(14, -92); g.lineTo(30, -150); g.stroke(); g.lineWidth = 2; g.strokeStyle = INKC; g.stroke();
  if (steam) { g.lineCap = "round"; for (let k = 0; k < 3; k++) { const q = (t * 0.7 + k / 3) % 1; g.strokeStyle = `rgba(255,255,255,${0.85 * Math.sin(Math.PI * q)})`; g.lineWidth = 9; const x0 = -22 + k * 20, y0 = -100 - q * 70;
    g.beginPath(); g.moveTo(x0, y0); g.bezierCurveTo(x0 - 16, y0 - 22, x0 + 16, y0 - 40, x0, y0 - 62); g.stroke(); } }
  g.restore();
};
