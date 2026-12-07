// Ported from the Lantern Pro engine: templates/lantern-pro/pocari-kit/pocprops.ts
// (c) Thys; engine lineage MIT, see packages/renderer/LICENSE and THIRD_PARTY_NOTICES.md. Do not import from the reference folder at runtime.
// "Pocari Sweat" (Market Lore, lantern-pro): props and drawings, all original. The drink appears only as plain words
// ("POCARI SWEAT" / ポカリスエット) on a plain blue can with a white band: no real logo, wave or trade dress.
// 3D: the can, an IV bag (translucent pouch, fluid, label, port), an IV stand, a vending machine, a dictionary.
// 2D (puppet hands / cards): can, IV bag with a straw, soda bottle, think bubble, sweat drops, cool breeze, sparkles.
// Boards: factory sign, 1980 launch banner, free-sample sign, the naming board, dictionary pages, Asia billboards.
import * as THREE from "three";
import { Pen } from "./toon";
import { rnd } from "./paintkit";
import { lam, phong, box, cyl, sh, ctex, SANS, JP, KR, Pane } from "./pockyprops";
export { lam, phong, box, cyl, sh, ctex, SANS, JP, KR, Pane };
export const PB = "#1d5fbf", PB_D = "#123f86", PB_L = "#5a9ae8", PW = "#f7f9fc", INKC = "#241726", RED = "#d4232a";
export const MARKER = "Marker Felt, Chalkboard SE, Comic Sans MS, sans-serif";
export const ZH = "PingFang SC, Hiragino Sans GB, Noto Sans SC, sans-serif";
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const sstep = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
type G = CanvasRenderingContext2D;
export const T = (g: G, s: string, x: number, y: number, size: number, col: string, font = SANS, weight = "900", align: CanvasTextAlign = "center", maxW = 0) => {
  g.font = `${weight} ${size}px ${font}`; if (maxW) { let fs = size; while (g.measureText(s).width > maxW && fs > 6) { fs -= 2; g.font = `${weight} ${fs}px ${font}`; } }
  g.fillStyle = col; g.textAlign = align; g.textBaseline = "middle"; g.fillText(s, x, y);
};
/** marker text written on progressively (k 0..1 = fraction of the characters) */
export const writeOn = (g: G, s: string, x: number, y: number, size: number, col: string, k: number, font = MARKER, align: CanvasTextAlign = "center") => {
  const n = Math.floor(clamp01(k) * s.length + 1e-6); if (n <= 0) return; g.font = `700 ${size}px ${font}`;
  const full = g.measureText(s).width, x0 = align === "center" ? x - full / 2 : x; T(g, s.slice(0, n), x0, y, size, col, font, "700", "left");
};

// ---------------- the can ----------------
export const drawCanLabel = (g: G, W: number, H: number) => {
  const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, PB_L); gr.addColorStop(0.5, PB); gr.addColorStop(1, PB_D); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  g.fillStyle = PW; g.fillRect(0, H * 0.34, W, H * 0.34);
  for (const cx of [W * 0.5, 0, W]) {
    T(g, "POCARI", cx, H * 0.43, H * 0.13, PB, SANS, "900", "center", W * 0.46);
    T(g, "SWEAT", cx, H * 0.585, H * 0.13, PB, SANS, "900", "center", W * 0.46);
    T(g, "ポカリスエット", cx, H * 0.24, H * 0.075, PW, JP, "800", "center", W * 0.44);
    T(g, "ION DRINK", cx, H * 0.8, H * 0.06, PW, SANS, "800", "center", W * 0.4);
  }
  g.fillStyle = "rgba(255,255,255,0.16)"; g.fillRect(W * 0.42, 0, W * 0.05, H);
};
let canT: THREE.CanvasTexture | null = null;
const canTex = () => canT ?? (canT = ctex(1024, 512, (g) => drawCanLabel(g, 1024, 512)));
/** a 350 ml can standing up, label text facing +z (origin bottom centre). s scales a 0.066 x 0.122 m can */
export const makeCan = (s = 1) => {
  const g = new THREE.Group(), r = 0.033, h = 0.122;
  const side = new THREE.MeshPhongMaterial({ map: canTex(), specular: "#ffffff", shininess: 70 }), alu = phong({ color: "#d8dce4", specular: "#ffffff", shininess: 90 });
  const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h * 0.9, 28), [side, alu, alu]); c.position.y = h * 0.5; c.rotation.y = Math.PI; g.add(c);
  const top = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.82, r, h * 0.05, 28), alu); top.position.y = h * 0.975; g.add(top);
  const bot = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.85, h * 0.05, 28), alu); bot.position.y = h * 0.025; g.add(bot);
  g.scale.setScalar(s); return sh(g);
};
/** the can in 2D, centred at (x, y); s = 1 is ~46 x 84 u (about 1.5x real size on a puppet card) */
export const drawCan2D = (g: G, x: number, y: number, s = 1, ang = 0) => {
  g.save(); g.translate(x, y); g.rotate(ang); g.scale(s, s); const w = 46, h = 84; g.lineJoin = "round";
  g.fillStyle = "#cfd4dc"; g.strokeStyle = INKC; g.lineWidth = 6; g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, 8); g.fill(); g.stroke();
  g.save(); g.beginPath(); g.rect(-w / 2 + 3, -h / 2 + 8, w - 6, h - 16); g.clip();
  g.fillStyle = PB; g.fillRect(-w / 2, -h / 2, w, h); g.fillStyle = PW; g.fillRect(-w / 2, -h * 0.17, w, h * 0.34);
  T(g, "POCARI", 0, -h * 0.07, 11, PB, SANS, "900", "center", w - 8); T(g, "SWEAT", 0, h * 0.08, 11, PB, SANS, "900", "center", w - 8);
  g.fillStyle = "rgba(255,255,255,0.3)"; g.fillRect(-w * 0.28, -h / 2, 6, h); g.restore();
  g.strokeStyle = INKC; g.lineWidth = 4; g.beginPath(); g.moveTo(-w / 2 + 2, -h / 2 + 8); g.lineTo(w / 2 - 2, -h / 2 + 8); g.moveTo(-w / 2 + 2, h / 2 - 8); g.lineTo(w / 2 - 2, h / 2 - 8); g.stroke();
  g.restore();
};

// ---------------- IV bag ----------------
const pouchShape = (w: number, h: number, r: number) => { const s = new THREE.Shape(); s.moveTo(-w / 2 + r, -h / 2); s.lineTo(w / 2 - r, -h / 2); s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r); s.lineTo(w / 2, h / 2 - r);
  s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2); s.lineTo(-w / 2 + r, h / 2); s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r); s.lineTo(-w / 2, -h / 2 + r); s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2); return s; };
export const drawIVLabel = (g: G, W: number, H: number) => {
  g.fillStyle = "#fbfdff"; g.fillRect(0, 0, W, H); g.strokeStyle = PB; g.lineWidth = H * 0.05; g.strokeRect(H * 0.04, H * 0.04, W - H * 0.08, H - H * 0.08);
  T(g, "IV", W / 2, H * 0.3, H * 0.3, PB, SANS, "900"); T(g, "輸液", W / 2, H * 0.58, H * 0.17, INKC, JP, "800"); T(g, "500 mL", W / 2, H * 0.8, H * 0.13, "#5a6a80", SANS, "800");
};
let ivT: THREE.CanvasTexture | null = null;
const ivTex = () => ivT ?? (ivT = ctex(256, 256, (g) => drawIVLabel(g, 256, 256)));
const bagM = new THREE.MeshPhongMaterial({ color: "#eaf4ff", transparent: true, opacity: 0.55, specular: "#ffffff", shininess: 100, depthWrite: false });
const fluidM = new THREE.MeshLambertMaterial({ color: "#cfe6ff", transparent: true, opacity: 0.7 });
/** a 500 mL IV bag hanging from its tab (origin at the tab hole), bag 0.15 x 0.24 m, the port at the bottom */
export const makeIVBag = (s = 1) => {
  const g = new THREE.Group(), W = 0.15, H = 0.24;
  const bag = new THREE.Mesh(new THREE.ExtrudeGeometry(pouchShape(W, H, 0.025), { depth: 0.022, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.01, bevelSegments: 3 }), bagM); bag.position.set(0, -0.03 - H / 2, -0.011); g.add(bag);
  const fl = new THREE.Mesh(new THREE.ExtrudeGeometry(pouchShape(W * 0.86, H * 0.78, 0.02), { depth: 0.016, bevelEnabled: false }), fluidM); fl.position.set(0, -0.03 - H * 0.6, -0.008); g.add(fl);
  const lab = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.1), lam({ map: ivTex() })); lab.position.set(0, -0.03 - H * 0.48, 0.0225); g.add(lab);
  const tab = new THREE.Mesh(new THREE.TorusGeometry(0.012, 0.004, 6, 14), lam({ color: "#dfe8f2" })); tab.position.set(0, -0.012, 0); g.add(tab);
  g.add(cyl(0.007, 0.007, 0.05, lam({ color: "#f2f4f8" }), -0.025, -0.03 - H - 0.02, 0, 8), cyl(0.008, 0.008, 0.04, lam({ color: "#4a8ad8" }), 0.025, -0.03 - H - 0.02, 0, 8));
  g.scale.setScalar(s); g.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.receiveShadow = true; } }); return g;
};
/** an IV stand (origin at the floor), bag hung from the hook at y ~1.85, tube down to y ~1 */
export const makeIVStand = (withBag = true) => {
  const g = new THREE.Group(), steel = phong({ color: "#c8ccd4", specular: "#ffffff", shininess: 80 });
  for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2, leg = box(0.26, 0.02, 0.025, steel, Math.cos(a) * 0.13, 0.06, Math.sin(a) * 0.13, -a); g.add(leg); const w = cyl(0.025, 0.025, 0.02, lam({ color: "#2a2a30" }), Math.cos(a) * 0.25, 0.025, Math.sin(a) * 0.25, 10); w.rotation.x = Math.PI / 2; g.add(w); }
  g.add(cyl(0.012, 0.012, 1.86, steel, 0, 0.99, 0, 10)); const bar = cyl(0.008, 0.008, 0.36, steel, 0, 1.92, 0, 8); bar.rotation.z = Math.PI / 2; g.add(bar);
  if (withBag) { for (const sd of [-1]) { const b = makeIVBag(1); b.position.set(sd * 0.16, 1.9, 0); g.add(b);
      const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(sd * 0.135, 1.58, 0), new THREE.Vector3(sd * 0.12, 1.4, 0.02), new THREE.Vector3(sd * 0.05, 1.15, 0.03), new THREE.Vector3(0.02, 1.0, 0.05)]), 16, 0.004, 6), lam({ color: "#e8f0f8" })); g.add(tube); } }
  return sh(g);
};
/** the IV bag in 2D, centred at (x, y), s = 1 is ~70 x 112 u; straw = a bent straw out of the top corner (0..1 shown) */
export const drawIVBag2D = (g: G, x: number, y: number, s = 1, straw = 0, ang = 0, level = 0.75) => {
  g.save(); g.translate(x, y); g.rotate(ang); g.scale(s, s); const w = 70, h = 112; g.lineJoin = "round"; g.lineCap = "round";
  if (straw > 0) { g.strokeStyle = INKC; g.lineWidth = 12; g.beginPath(); g.moveTo(w * 0.24, -h / 2 + 6); g.lineTo(w * 0.3, -h / 2 - 34 * straw); g.lineTo(w * 0.3 - 22 * straw, -h / 2 - 52 * straw); g.stroke();
    g.strokeStyle = "#ff6a8a"; g.lineWidth = 6; g.stroke(); g.strokeStyle = "#ffffff"; g.lineWidth = 2; g.setLineDash([5, 6]); g.stroke(); g.setLineDash([]); }
  g.fillStyle = "rgba(236,246,255,0.92)"; g.strokeStyle = INKC; g.lineWidth = 6; g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, 14); g.fill(); g.stroke();
  g.save(); g.beginPath(); g.roundRect(-w / 2 + 4, -h / 2 + 4, w - 8, h - 8, 10); g.clip(); g.fillStyle = "#bcdcff"; g.fillRect(-w / 2, h / 2 - (h - 8) * level, w, h); g.restore();
  g.fillStyle = "#ffffff"; g.strokeStyle = PB; g.lineWidth = 3; g.beginPath(); g.rect(-w * 0.32, -h * 0.18, w * 0.64, h * 0.34); g.fill(); g.stroke();
  T(g, "IV", 0, -h * 0.05, 22, PB, SANS, "900"); T(g, "輸液", 0, h * 0.09, 12, INKC, JP, "800");
  g.fillStyle = "rgba(255,255,255,0.6)"; g.fillRect(-w * 0.38, -h * 0.4, 6, h * 0.7);
  g.strokeStyle = INKC; g.lineWidth = 5; g.fillStyle = "#e8eef4"; g.beginPath(); g.rect(-8, h / 2 - 2, 16, 16); g.fill(); g.stroke();
  g.beginPath(); g.arc(0, -h / 2 + 10, 6, 0, 7); g.stroke();
  g.restore();
};
/** a green glass soda bottle, centred at (x, y), fizz bubbles animate with t */
export const drawSoda2D = (g: G, x: number, y: number, s = 1, t = 0) => {
  g.save(); g.translate(x, y); g.scale(s, s); g.lineJoin = "round"; g.strokeStyle = INKC; g.lineWidth = 6;
  g.fillStyle = "#3aa86a"; g.beginPath(); g.moveTo(-10, -60); g.lineTo(10, -60); g.lineTo(10, -34); g.quadraticCurveTo(26, -22, 26, 0); g.lineTo(26, 52); g.quadraticCurveTo(26, 60, 18, 60); g.lineTo(-18, 60); g.quadraticCurveTo(-26, 60, -26, 52); g.lineTo(-26, 0); g.quadraticCurveTo(-26, -22, -10, -34); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = "#d8b84a"; g.beginPath(); g.rect(-12, -68, 24, 10); g.fill(); g.stroke();
  g.fillStyle = "#fff4dc"; g.beginPath(); g.rect(-26, 8, 52, 28); g.fill(); g.stroke(); T(g, "SODA", 0, 22, 14, "#c8232a", SANS, "900");
  g.fillStyle = "rgba(255,255,255,0.35)"; g.fillRect(-18, -10, 5, 60);
  for (let i = 0; i < 7; i++) { const k = (t * 0.9 + rnd(i, 3)) % 1, bx = -8 + 16 * rnd(i, 5) + 6 * Math.sin(t * 4 + i), by = -66 - 70 * k, r = 3 + 3 * rnd(i, 7);
    g.globalAlpha = 1 - k; g.fillStyle = "#e8fff0"; g.strokeStyle = INKC; g.lineWidth = 2.5; g.beginPath(); g.arc(bx, by, r, 0, 7); g.fill(); g.stroke(); }
  g.globalAlpha = 1; g.restore();
};

// ---------------- fx cards ----------------
/** a think bubble: an IV bag with a straw; k morphs it into the can (0..1); yum 0..1 adds a smile + sparkles */
export const fxThink = (p: Pen, k: number, yum: number, t: number) => {
  const g = p.g, W = g.canvas.width, H = g.canvas.height; g.lineJoin = "round";
  g.fillStyle = "#ffffff"; g.strokeStyle = INKC; g.lineWidth = W * 0.022;
  const cl: [number, number, number][] = [[0.5, 0.36, 0.3], [0.26, 0.42, 0.2], [0.74, 0.42, 0.2], [0.36, 0.2, 0.19], [0.64, 0.2, 0.19], [0.5, 0.56, 0.22]];
  g.beginPath(); for (const [x, y, r] of cl) { g.moveTo(W * x + W * r, H * y); g.arc(W * x, H * y, W * r, 0, 7); } g.fill(); g.stroke();
  g.beginPath(); for (const [x, y, r] of cl) { g.moveTo(W * x + W * r * 0.96, H * y); g.arc(W * x, H * y, W * r * 0.96, 0, 7); } g.fill();
  for (const [x, y, r] of [[0.2, 0.8, 0.05], [0.12, 0.92, 0.03]]) { g.beginPath(); g.arc(W * x, H * y, W * r, 0, 7); g.fill(); g.stroke(); }
  const cx = W * 0.5, cy = H * 0.37, a = 1 - sstep(k * 1.6), b = sstep(k * 1.6 - 0.6);
  if (a > 0) { g.globalAlpha = a; drawIVBag2D(g, cx, cy, W / 260, 1); }
  if (b > 0) { g.globalAlpha = b; drawCan2D(g, cx, cy, (W / 230) * (0.9 + 0.1 * b), 0.08 * Math.sin(t * 3)); }
  g.globalAlpha = 1;
  if (yum > 0) { g.globalAlpha = yum; g.fillStyle = "#ffd23a"; for (let i = 0; i < 5; i++) { const an = (i / 5) * Math.PI * 2 + t, rr = W * 0.24, sx = cx + Math.cos(an) * rr, sy = cy + Math.sin(an) * rr * 0.7, s2 = W * (0.025 + 0.012 * Math.sin(t * 5 + i));
      g.beginPath(); for (let j = 0; j < 8; j++) { const q = (j / 8) * Math.PI * 2, rq = j % 2 ? s2 * 0.4 : s2; g.lineTo(sx + Math.cos(q) * rq, sy + Math.sin(q) * rq); } g.closePath(); g.fill(); }
    T(g, "YUM!", W * 0.78, H * 0.62, W * 0.09, RED, MARKER, "700"); g.globalAlpha = 1; }
};
/** sweat drops flying off a head (card ~0.6 m square, head at the centre); t animates */
export const fxSweat = (p: Pen, t: number, n = 6) => {
  const g = p.g, W = g.canvas.width; g.lineJoin = "round";
  for (let i = 0; i < n; i++) { const side = i % 2 ? 1 : -1, ph = (t * 1.3 + rnd(i, 2)) % 1, a = -Math.PI / 2 + side * (0.5 + 0.7 * rnd(i, 3)), d = W * (0.3 + 0.18 * ph);
    const x = W / 2 + Math.cos(a) * d, y = W * 0.46 + Math.sin(a) * d + W * 0.15 * ph * ph, s = W * (0.035 + 0.01 * rnd(i, 4)), rot = a + Math.PI / 2;
    g.save(); g.translate(x, y); g.rotate(rot + side * 0.4); g.globalAlpha = 1 - ph * 0.7;
    g.fillStyle = "#bfe6ff"; g.strokeStyle = INKC; g.lineWidth = W * 0.01; g.beginPath(); g.moveTo(0, -s * 1.6); g.quadraticCurveTo(s, -s * 0.2, s, s * 0.3); g.arc(0, s * 0.3, s, 0, Math.PI); g.quadraticCurveTo(-s, -s * 0.2, 0, -s * 1.6); g.fill(); g.stroke();
    g.fillStyle = "rgba(255,255,255,0.8)"; g.beginPath(); g.arc(-s * 0.35, s * 0.15, s * 0.25, 0, 7); g.fill(); g.restore(); }
  g.globalAlpha = 1;
};
/** a cool breeze: light-blue swoosh lines + sparkles drifting right (k fades in) */
export const fxBreeze = (p: Pen, t: number, k = 1) => {
  const g = p.g, W = g.canvas.width, H = g.canvas.height; g.lineCap = "round"; g.globalAlpha = k;
  for (let i = 0; i < 6; i++) { const y = H * (0.15 + 0.13 * i), ph = (t * 0.7 + rnd(i, 1)) % 1, x0 = W * (-0.3 + 1.3 * ph), L = W * 0.4;
    g.strokeStyle = i % 2 ? "rgba(170,225,255,0.85)" : "rgba(255,255,255,0.9)"; g.lineWidth = H * 0.012; g.beginPath(); g.moveTo(x0, y); g.bezierCurveTo(x0 + L * 0.3, y - H * 0.04, x0 + L * 0.6, y + H * 0.04, x0 + L, y); g.stroke();
    g.beginPath(); g.arc(x0 + L, y - H * 0.03, H * 0.03, Math.PI * 0.5, Math.PI * 2.2); g.stroke(); }
  g.fillStyle = "#ffffff"; for (let i = 0; i < 14; i++) { const sx = W * ((rnd(i, 4) + t * 0.15) % 1), sy = H * rnd(i, 5), s2 = H * (0.012 + 0.012 * (0.5 + 0.5 * Math.sin(t * 6 + i)));
    g.beginPath(); for (let j = 0; j < 8; j++) { const q = (j / 8) * Math.PI * 2, rq = j % 2 ? s2 * 0.35 : s2; g.lineTo(sx + Math.cos(q) * rq, sy + Math.sin(q) * rq); } g.closePath(); g.fill(); }
  g.globalAlpha = 1;
};
/** green queasy squiggles over a sick head (k fades in) */
export const fxQueasy = (p: Pen, t: number, k = 1) => {
  const g = p.g, W = g.canvas.width; g.lineCap = "round"; g.globalAlpha = k; g.strokeStyle = "#5ab84a"; g.lineWidth = W * 0.035;
  for (let i = 0; i < 3; i++) { const x = W * (0.25 + 0.25 * i), ph = (t * 0.8 + i * 0.33) % 1; g.globalAlpha = k * (1 - ph); g.beginPath();
    for (let j = 0; j <= 12; j++) { const yy = W * (0.85 - 0.6 * (j / 12) - 0.12 * ph), xx = x + W * 0.05 * Math.sin(j * 1.3 + t * 6); j ? g.lineTo(xx, yy) : g.moveTo(xx, yy); } g.stroke(); }
  g.globalAlpha = 1;
};
/** a ring of laugh lines ("HA") */
export const fxHaha = (p: Pen, t: number) => { const g = p.g, W = g.canvas.width; for (let i = 0; i < 3; i++) { const a = -0.9 + i * 0.6, b = 1 + 0.06 * Math.sin(t * 10 + i);
  T(g, "HA", W * (0.5 + 0.34 * Math.cos(a - Math.PI / 2)), W * (0.55 + 0.4 * Math.sin(a - Math.PI / 2)), W * 0.16 * b, "#ffffff", SANS, "900"); g.strokeStyle = INKC; g.lineWidth = W * 0.012; g.strokeText("HA", W * (0.5 + 0.34 * Math.cos(a - Math.PI / 2)), W * (0.55 + 0.4 * Math.sin(a - Math.PI / 2))); } };

// ---------------- boards ----------------
export const drawFactorySign = (g: G, W: number, H: number) => {
  g.fillStyle = "#f4efe2"; g.fillRect(0, 0, W, H); g.strokeStyle = PB; g.lineWidth = H * 0.05; g.strokeRect(H * 0.05, H * 0.05, W - H * 0.1, H - H * 0.1);
  T(g, "大塚製薬", W / 2, H * 0.22, H * 0.15, INKC, JP, "900", "center", W * 0.86);
  T(g, "OTSUKA", W / 2, H * 0.4, H * 0.14, PB, SANS, "900", "center", W * 0.86);
  T(g, "IV BAGS", W / 2, H * 0.6, H * 0.15, RED, SANS, "900", "center", W * 0.86);
  T(g, "FOR HOSPITALS", W / 2, H * 0.78, H * 0.11, RED, SANS, "900", "center", W * 0.86);
};
export const drawHospSign = (g: G, W: number, H: number) => {
  g.fillStyle = "#f8f6f0"; g.fillRect(0, 0, W, H); g.fillStyle = "#2a7a4a"; g.fillRect(0, 0, W, H * 0.12); g.fillRect(0, H * 0.88, W, H * 0.12);
  T(g, "病院", W / 2, H * 0.4, H * 0.32, INKC, JP, "900"); T(g, "HOSPITAL", W / 2, H * 0.72, H * 0.17, "#2a7a4a", SANS, "900", "center", W * 0.9);
};
export const drawORLamp = (g: G, W: number, H: number, on: number) => {
  g.fillStyle = on > 0.5 ? "#e8242a" : "#5a2a2a"; g.fillRect(0, 0, W, H); g.strokeStyle = "#2a1a1a"; g.lineWidth = H * 0.08; g.strokeRect(0, 0, W, H);
  T(g, "手術中", W / 2, H * 0.4, H * 0.42, on > 0.5 ? "#ffffff" : "#9a7a7a", JP, "900"); T(g, "SURGERY", W / 2, H * 0.8, H * 0.2, on > 0.5 ? "#ffe0e0" : "#8a6a6a", SANS, "900");
};
export const drawMexSign = (g: G, W: number, H: number) => {
  g.fillStyle = "#f2c84a"; g.fillRect(0, 0, W, H); g.strokeStyle = "#c8402a"; g.lineWidth = H * 0.06; g.strokeRect(H * 0.05, H * 0.05, W - H * 0.1, H - H * 0.1);
  T(g, "BIENVENIDOS", W / 2, H * 0.3, H * 0.17, "#2a7a5a", SANS, "900", "center", W * 0.86); T(g, "MÉXICO", W / 2, H * 0.62, H * 0.33, "#c8402a", SANS, "900", "center", W * 0.88);
};
export const drawClinicSign = (g: G, W: number, H: number) => {
  g.fillStyle = "#ffffff"; g.fillRect(0, 0, W, H); g.fillStyle = RED; const c = H * 0.5, s = H * 0.3; g.fillRect(H * 0.2, c - s * 0.3, s * 1.6, s * 0.6); g.fillRect(H * 0.2 + s * 0.5, c - s * 0.8, s * 0.6, s * 1.6);
  T(g, "CLÍNICA", W * 0.6, H * 0.52, H * 0.42, INKC, SANS, "900", "center", W * 0.6);
};
/** the doctor's speech bubble: a water drop + "FLUIDS!" */
export const fxFluids = (p: Pen) => {
  const g = p.g, W = g.canvas.width, H = g.canvas.height; g.lineJoin = "round"; g.fillStyle = "#ffffff"; g.strokeStyle = INKC; g.lineWidth = W * 0.025;
  g.beginPath(); g.roundRect(W * 0.05, H * 0.05, W * 0.9, H * 0.7, H * 0.2); g.moveTo(W * 0.3, H * 0.74); g.lineTo(W * 0.22, H * 0.95); g.lineTo(W * 0.46, H * 0.74); g.fill(); g.stroke();
  g.fillStyle = "#ffffff"; g.fillRect(W * 0.28, H * 0.68, W * 0.2, H * 0.1);
  const dx = W * 0.25, dy = H * 0.42, s = H * 0.17; g.fillStyle = "#6ac0ff"; g.beginPath(); g.moveTo(dx, dy - s * 1.5); g.quadraticCurveTo(dx + s, dy - s * 0.2, dx + s, dy + s * 0.3); g.arc(dx, dy + s * 0.3, s, 0, Math.PI); g.quadraticCurveTo(dx - s, dy - s * 0.2, dx, dy - s * 1.5); g.fill(); g.stroke();
  T(g, "FLUIDS!", W * 0.63, H * 0.42, H * 0.22, PB, SANS, "900", "center", W * 0.52);
};
export const drawLaunch = (g: G, W: number, H: number) => {
  g.fillStyle = PB; g.fillRect(0, 0, W, H); g.fillStyle = PW; g.fillRect(0, H * 0.5, W, H * 0.3);
  T(g, "NEW!  1980", W / 2, H * 0.24, H * 0.26, "#ffe14a", SANS, "900", "center", W * 0.9);
  T(g, "POCARI SWEAT", W / 2, H * 0.65, H * 0.2, PB, SANS, "900", "center", W * 0.9);
  T(g, "ポカリスエット 新発売", W / 2, H * 0.9, H * 0.12, PW, JP, "800", "center", W * 0.9);
};
export const drawSample = (g: G, W: number, H: number) => {
  g.fillStyle = "#fffaf0"; g.fillRect(0, 0, W, H); g.strokeStyle = RED; g.lineWidth = W * 0.04; g.strokeRect(W * 0.04, W * 0.04, W - W * 0.08, H - W * 0.08);
  T(g, "FREE", W / 2, H * 0.3, H * 0.24, RED, SANS, "900", "center", W * 0.86); T(g, "SAMPLE", W / 2, H * 0.55, H * 0.16, RED, SANS, "900", "center", W * 0.86); T(g, "無料", W / 2, H * 0.79, H * 0.16, INKC, JP, "900");
};
export const drawCal = (g: G, W: number, H: number, year: string) => {
  g.fillStyle = "#fffdf6"; g.fillRect(0, 0, W, H); g.fillStyle = RED; g.fillRect(0, 0, W, H * 0.34); T(g, year, W / 2, H * 0.18, H * 0.22, "#ffffff", SANS, "900");
  g.fillStyle = "#3a3440"; for (let r = 0; r < 5; r++) for (let c = 0; c < 7; c++) { g.globalAlpha = 0.65; g.fillRect(W * (0.08 + c * 0.125), H * (0.42 + r * 0.11), W * 0.08, H * 0.05); } g.globalAlpha = 1;
};
/** the naming board. st 0: "SWEAT" writes on (k); st 1: "POCARI" writes on in front (k), then "= ???" ; st 2: complete + sparkle */
export const drawNameBoard = (g: G, W: number, H: number, kSweat: number, kPocari: number, kQ: number, kSpark: number, t: number) => {
  g.fillStyle = "#fbfcfd"; g.fillRect(0, 0, W, H);
  T(g, "NEW DRINK NAME?", W / 2, H * 0.12, H * 0.065, "#7a8494", MARKER, "700");
  writeOn(g, "POCARI", W / 2, H * 0.36, H * 0.15, PB, kPocari);
  writeOn(g, "SWEAT", W / 2, H * 0.57, H * 0.17, PB, kSweat);
  if (kSweat >= 1) { g.strokeStyle = RED; g.lineWidth = H * 0.012; g.beginPath(); g.moveTo(W * 0.22, H * 0.67); g.quadraticCurveTo(W * 0.5, H * 0.7 + H * 0.01, W * 0.78 * Math.min(1, 0.3 + kSweat), H * 0.67); g.stroke();
    T(g, "(what you lose!)", W / 2, H * 0.75, H * 0.05, RED, MARKER, "700"); }
  if (kQ > 0) { g.globalAlpha = clamp01(kQ * 2); T(g, "= ???", W * 0.5, H * 0.88, H * 0.08, RED, MARKER, "700"); g.globalAlpha = 1; }
  if (kSpark > 0) { g.fillStyle = "#6ac0ff"; g.globalAlpha = kSpark; for (let i = 0; i < 6; i++) { const sx = W * (0.15 + 0.7 * rnd(i, 3)), sy = H * (0.25 + 0.15 * rnd(i, 4)), s2 = H * (0.02 + 0.01 * Math.sin(t * 6 + i));
      g.beginPath(); for (let j = 0; j < 8; j++) { const q = (j / 8) * Math.PI * 2, rq = j % 2 ? s2 * 0.35 : s2; g.lineTo(sx + Math.cos(q) * rq, sy + Math.sin(q) * rq); } g.closePath(); g.fill(); } g.globalAlpha = 1; }
};
/** a dictionary spread page: entries around where "pocari" would be; side 0 left / 1 right; k = the red circle + note */
const ENTRIES: [string, string][][] = [
  [["poach", "v. to cook gently in water"], ["poacher", "n. one who hunts illegally"], ["", ""], ["pocket", "n. a small bag sewn into clothing"], ["pocketbook", "n. a wallet or purse"], ["pockmark", "n. a small scar"], ["pod", "n. a seed case"]],
  [["podcast", "n. a radio show"], ["podium", "n. a raised stand"], ["poem", "n. a piece of verse"], ["poet", "n. a writer of poems"], ["point", "n. a sharp end"], ["poise", "n. graceful balance"], ["poke", "v. to jab with a finger"]],
];
export const drawDictPage = (g: G, W: number, H: number, side: 0 | 1, k: number) => {
  g.fillStyle = "#f6f0de"; g.fillRect(0, 0, W, H); g.fillStyle = "rgba(120,90,50,0.08)"; g.fillRect(side ? 0 : W * 0.9, 0, W * 0.1, H);
  T(g, side ? "POD — POK" : "POA — POD", W / 2, H * 0.06, H * 0.035, "#7a6a5a", "Georgia, serif", "700");
  ENTRIES[side].forEach(([w, d], i) => { const y = H * (0.14 + i * 0.12); if (!w) return; T(g, w, W * 0.08, y, H * 0.055, "#1a1410", "Georgia, serif", "800", "left"); T(g, d, W * 0.08, y + H * 0.045, H * 0.032, "#3a3028", "Georgia, serif", "600", "left", W * 0.86); });
  if (side === 0 && k > 0) { const y = H * (0.14 + 2 * 0.12) + H * 0.02, e = sstep(k * 1.5);
    g.strokeStyle = RED; g.lineWidth = H * 0.008; g.lineCap = "round"; g.beginPath(); g.ellipse(W * 0.45, y, W * 0.38, H * 0.05, -0.03, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * e); g.stroke();
    if (k > 0.6) { g.globalAlpha = clamp01((k - 0.6) * 3); T(g, "pocari = ???", W * 0.45, y, H * 0.05, RED, MARKER, "700"); g.globalAlpha = 1; } }
};
/** Asia billboards: the can + the name in one language (i % 4) */
export const drawAsiaBoard = (g: G, W: number, H: number, i: number, t: number) => {
  const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, "#5aa8f0"); gr.addColorStop(1, PB); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  for (let k = 0; k < 4; k++) { g.strokeStyle = "rgba(255,255,255,0.25)"; g.lineWidth = H * 0.02; g.beginPath(); g.arc(W * 0.5, H * 0.42, H * (0.18 + 0.08 * k + 0.02 * Math.sin(t * 2 + k)), 0, 7); g.stroke(); }
  drawCan2D(g, W * 0.5, H * 0.42, H / 150, 0.12 * Math.sin(t * 1.5 + i));
  const L: [string, string][] = [["ポカリスエット", JP], ["포카리스웨트", KR], ["宝矿力水特", ZH], ["POCARI SWEAT", SANS]];
  const [s, f] = L[i % 4]; T(g, s, W / 2, H * 0.84, H * 0.11, "#ffffff", f, "900", "center", W * 0.9);
};
/** the vending machine's lit display: 4 rows of dummy drinks (mostly the blue can), price buttons */
export const drawVendFront = (g: G, W: number, H: number, hi = -1) => {
  g.fillStyle = "#eef3f8"; g.fillRect(0, 0, W, H);
  const rows = 4, cols = 5, cw = W / cols, rh = H / rows, other = ["#d84a2a", "#3a9a4a", "#8a5a2a", "#f2c84a", "#ffffff"];
  for (let r = 0; r < rows; r++) { g.fillStyle = "#dfe6ee"; g.fillRect(0, r * rh + rh * 0.78, W, rh * 0.22);
    for (let c = 0; c < cols; c++) { const blue = (r + c) % 3 !== 1 || r === 1, x = c * cw + cw / 2, y = r * rh + rh * 0.42;
      if (blue) drawCan2D(g, x, y, (rh * 0.62) / 84); else { g.fillStyle = other[(r * 3 + c) % 5]; g.strokeStyle = INKC; g.lineWidth = 4; g.beginPath(); g.roundRect(x - rh * 0.17, y - rh * 0.31, rh * 0.34, rh * 0.62, 8); g.fill(); g.stroke(); }
      const on = hi === r * cols + c; g.fillStyle = on ? "#ff3a3a" : "#3a3a44"; g.beginPath(); g.roundRect(x - cw * 0.3, r * rh + rh * 0.82, cw * 0.6, rh * 0.12, 6); g.fill();
      T(g, "¥100", x, r * rh + rh * 0.88, rh * 0.08, on ? "#ffffff" : "#ff6a6a", SANS, "800"); } }
};
export class Vending {
  root = new THREE.Group(); front: Pane;
  /** a Japanese vending machine (origin at the floor, display faces +z): 1.0 w x 1.83 h x 0.72 d */
  constructor(col = "#f4f6fa", stripe = PB) {
    const R = this.root, body = lam({ color: col }), dk = lam({ color: "#2a2a34" });
    R.add(box(1.0, 1.83, 0.72, body, 0, 0.915, 0)); R.add(box(1.02, 0.12, 0.74, lam({ color: stripe }), 0, 1.77, 0));
    this.front = new Pane(0.82, 1.0, 600, 1.25, true); this.front.mesh.position.set(-0.04, 1.2, 0.362); R.add(this.front.mesh); this.front.set("v", (g, W, H) => drawVendFront(g, W, H));
    R.add(box(0.86, 0.04, 0.03, lam({ color: "#c8ccd4" }), -0.04, 0.68, 0.37), box(0.12, 0.3, 0.03, lam({ color: "#c8ccd4" }), 0.42, 0.95, 0.37));
    R.add(box(0.6, 0.18, 0.06, dk, -0.08, 0.28, 0.35)); R.add(box(0.56, 0.12, 0.02, lam({ color: "#5a5a64" }), -0.08, 0.3, 0.385));
    const glow = new THREE.PointLight("#e8f4ff", 1.2, 3.2, 1.6); glow.position.set(0, 1.2, 0.9); R.add(glow); sh(R);
  }
}

// ---------------- crowds: a can in a toon card's hand is drawn by a world card ----------------
export const fxCan = (p: Pen, ang = 0) => { const g = p.g, W = g.canvas.width, H = g.canvas.height; drawCan2D(g, W / 2, H / 2, H / 92, ang); };
