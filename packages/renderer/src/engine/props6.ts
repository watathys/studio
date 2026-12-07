// Ported from the Lantern Pro engine: templates/lantern-pro/getup-kit/src/props6.ts
// (c) Thys; engine lineage MIT, see packages/renderer/LICENSE and THIRD_PARTY_NOTICES.md. Do not import from the reference folder at runtime.
// Red Bull Stratos short (lantern style): shared props and 2D drawings. All original; the brand appears only as plain
// words ("SODA" in a generic heavy sans on a red plate), never as the real logo, can design or bulls.
import * as THREE from "three";
import { Pen } from "./toon";
import { rnd } from "./paintkit";

export const SANS = "Helvetica, Arial, sans-serif";
const lam = (o: THREE.MeshLambertMaterialParameters) => new THREE.MeshLambertMaterial(o);
const phong = (o: THREE.MeshPhongMaterialParameters) => new THREE.MeshPhongMaterial(o);
export const sh = <T extends THREE.Object3D>(o: T) => { o.traverse((m) => { if ((m as THREE.Mesh).isMesh) { m.castShadow = true; m.receiveShadow = true; } }); return o; };
export const box = (w: number, h: number, d: number, m: THREE.Material | THREE.Material[], x: number, y: number, z: number, ry = 0) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.rotation.y = ry; return sh(b); };
export const cyl = (r0: number, r1: number, h: number, m: THREE.Material, x: number, y: number, z: number, seg = 16) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, seg), m); c.position.set(x, y, z); return sh(c); };
export const ctex = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, rep: [number, number] = [1, 1]) => {
  const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (rep[0] !== 1 || rep[1] !== 1) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); }
  return t;
};
export { lam, phong };

// ---------------- the brand plate: plain words on a red rounded plate ----------------
export const brandPlate = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, sub = "") => {
  const r = h * 0.18;
  g.fillStyle = "#d4202a"; g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); g.fill();
  g.strokeStyle = "#f6e9c8"; g.lineWidth = h * 0.05; g.stroke();
  g.fillStyle = "#ffffff"; g.textAlign = "center"; g.textBaseline = "middle";
  let fs = h * (sub ? 0.5 : 0.62); g.font = `900 ${fs}px ${SANS}`; while (g.measureText("SODA").width > w * 0.86) { fs *= 0.94; g.font = `900 ${fs}px ${SANS}`; }
  g.fillText("SODA", x + w / 2, y + h * (sub ? 0.4 : 0.53));
  if (sub) { g.font = `bold ${h * 0.2}px ${SANS}`; g.fillStyle = "#ffe2a0"; g.fillText(sub, x + w / 2, y + h * 0.78); }
};
export const brandTex = (sub = "", w = 512, h = 160) => ctex(w, h, (g) => { g.clearRect(0, 0, w, h); brandPlate(g, 6, 6, w - 12, h - 12, sub); });

// ---------------- an energy-drink can (generic red / silver, plain words) ----------------
let CAN_TEX: THREE.Texture | null = null;
const canTex = () => CAN_TEX ?? (CAN_TEX = ctex(512, 256, (g) => {
  const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, "#d8dce4"); gr.addColorStop(0.5, "#f4f6fa"); gr.addColorStop(1, "#b8bec8"); g.fillStyle = gr; g.fillRect(0, 0, 512, 256);
  g.fillStyle = "#c81e28"; g.fillRect(0, 150, 512, 60); g.fillStyle = "#1e2a6a"; g.fillRect(0, 208, 512, 22);
  for (const x0 of [0, 256]) { brandPlate(g, x0 + 30, 60, 196, 70); g.fillStyle = "#1e2a6a"; g.font = `900 30px ${SANS}`; g.textAlign = "center"; g.fillText("ENERGY", x0 + 128, 182); }
}));
export const makeCan = (s = 1) => {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.027 * s, 0.027 * s, 0.135 * s, 24, 1, true), phong({ map: canTex(), specular: "#ffffff", shininess: 90 }));
  body.position.y = 0.0675 * s; g.add(body);
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.022 * s, 0.027 * s, 0.012 * s, 24), phong({ color: "#c8ccd4", specular: "#ffffff", shininess: 120 })); top.position.y = 0.141 * s; g.add(top);
  const bot = new THREE.Mesh(new THREE.CylinderGeometry(0.027 * s, 0.022 * s, 0.008 * s, 24), phong({ color: "#b0b4bc", specular: "#ffffff", shininess: 120 })); bot.position.y = 0.004 * s; g.add(bot);
  return sh(g);
};

// ---------------- screens: one canvas texture plane, redrawn only when the mode string changes ----------------
export type ScreenMode =
  | { kind: "live"; viewers?: number; zoom?: number; fall?: number; t?: number } | { kind: "show"; t: number } | { kind: "ad"; left: number }
  | { kind: "news"; lang: number; t?: number } | { kind: "tele"; seed: number; t: number } | { kind: "brand" } | { kind: "off" } | { kind: "counter"; n: number };
export class Screen {
  mesh: THREE.Mesh; private c: HTMLCanvasElement; private tex: THREE.CanvasTexture; private last = "";
  constructor(w: number, h: number, px = 640, glow = 1.15) {
    this.c = document.createElement("canvas"); this.c.width = px; this.c.height = Math.round((px * h) / w);
    this.tex = new THREE.CanvasTexture(this.c); this.tex.colorSpace = THREE.SRGBColorSpace;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: this.tex, color: new THREE.Color(glow, glow, glow), toneMapped: true }));
    this.set({ kind: "off" });
  }
  set(m: ScreenMode) {
    const q = { ...m } as Record<string, number | string>; if (typeof q.t === "number") q.t = Math.round((q.t as number) * 10) / 10;
    const k = JSON.stringify(q); if (k === this.last) return; this.last = k;
    drawScreen(this.c.getContext("2d")!, this.c.width, this.c.height, m); this.tex.needsUpdate = true;
  }
}
/** a tiny jumper figure, white suit, for screens */
const tinyJumper = (g: CanvasRenderingContext2D, x: number, y: number, s: number, spread = 1) => {
  g.save(); g.translate(x, y); g.strokeStyle = "#f4f2ee"; g.lineCap = "round"; g.lineWidth = s * 0.22;
  g.beginPath(); g.moveTo(0, -s * 0.2); g.lineTo(0, s * 0.45); g.stroke();
  g.beginPath(); g.moveTo(-s * 0.55 * spread, -s * 0.45); g.lineTo(0, -s * 0.05); g.lineTo(s * 0.55 * spread, -s * 0.45); g.stroke();
  g.beginPath(); g.moveTo(-s * 0.35 * spread, s * 0.95); g.lineTo(0, s * 0.45); g.lineTo(s * 0.35 * spread, s * 0.95); g.stroke();
  g.fillStyle = "#f4f2ee"; g.beginPath(); g.arc(0, -s * 0.5, s * 0.24, 0, 6.283); g.fill(); g.restore();
};
/** the edge-of-space view used on every screen: dark sky, curved blue Earth, the capsule step or the falling jumper */
const spaceView = (g: CanvasRenderingContext2D, W: number, H: number, fall = 0, zoom = 1) => {
  const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, "#04060e"); sky.addColorStop(0.55, "#0a1a3a"); sky.addColorStop(0.7, "#3a7ad0"); sky.addColorStop(1, "#7ab8f0");
  g.fillStyle = sky; g.fillRect(0, 0, W, H);
  const R = W * 1.6 * zoom, cy = H * 0.72 + R;
  g.fillStyle = "#3a8ad8"; g.beginPath(); g.arc(W / 2, cy, R, 0, 6.283); g.fill();
  g.fillStyle = "#c8a070"; for (let i = 0; i < 5; i++) { g.beginPath(); g.ellipse(W * (0.15 + 0.18 * i), H * 0.8 + 0.06 * H * Math.sin(i * 2), W * 0.09, H * 0.03, 0.2, 0, 6.283); g.fill(); }
  g.fillStyle = "rgba(255,255,255,0.75)"; for (let i = 0; i < 9; i++) { g.beginPath(); g.ellipse(W * rnd(i, 3), H * (0.76 + 0.2 * rnd(i, 4)), W * 0.08, H * 0.012, 0, 0, 6.283); g.fill(); }
  g.strokeStyle = "rgba(150,210,255,0.8)"; g.lineWidth = H * 0.02; g.beginPath(); g.arc(W / 2, cy, R + H * 0.01, Math.PI * 1.15, Math.PI * 1.85); g.stroke();
  if (fall <= 0) { // the capsule doorway frame + the jumper on the step
    g.fillStyle = "#e8e4dc"; g.fillRect(0, 0, W * 0.16, H); g.fillRect(W * 0.84, 0, W * 0.16, H); g.fillStyle = "#c8c0b0"; g.fillRect(0, H * 0.88, W, H * 0.12);
    tinyJumper(g, W / 2, H * 0.62, H * 0.2, 0.4);
  } else tinyJumper(g, W / 2, H * (0.3 + 0.25 * fall), H * 0.08, 1);
};
const pill = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, fill: string) => { const r = h / 2; g.fillStyle = fill; g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); g.fill(); };
const liveBadge = (g: CanvasRenderingContext2D, x: number, y: number, s: number) => { pill(g, x, y, s * 2.6, s, "#e8242a"); g.fillStyle = "#fff"; g.font = `900 ${s * 0.62}px ${SANS}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("LIVE", x + s * 1.45, y + s * 0.53); g.beginPath(); g.arc(x + s * 0.45, y + s * 0.5, s * 0.17, 0, 6.283); g.fill(); };
const LANGS = ["BREAKING NEWS", "ÚLTIMA HORA", "EILMELDUNG", "速報", "DERNIÈRE MINUTE", "BREAKING NEWS", "ULTIM'ORA", "СРОЧНО", "속보"];
const HEAD = ["SUPERSONIC SKYDIVE", "SALTO SUPERSÓNICO", "ÜBERSCHALL-SPRUNG", "超音速ダイブ", "SAUT SUPERSONIQUE", "MAN FALLS FROM SPACE", "SALTO SUPERSONICO", "СВЕРХЗВУКОВОЙ ПРЫЖОК", "초음속 점프"];
const BG = ["#1a3a7a", "#7a1a2a", "#1a5a4a", "#3a2a6a", "#1a4a8a", "#6a3a1a", "#2a5a2a", "#4a1a4a", "#1a3a5a"];
export const drawScreen = (g: CanvasRenderingContext2D, W: number, H: number, m: ScreenMode) => {
  g.save(); g.textAlign = "center"; g.textBaseline = "middle";
  if (m.kind === "off") { const gr = g.createLinearGradient(0, 0, W, H); gr.addColorStop(0, "#1a1c24"); gr.addColorStop(1, "#0c0d12"); g.fillStyle = gr; g.fillRect(0, 0, W, H); g.fillStyle = "rgba(255,255,255,0.06)"; g.beginPath(); g.moveTo(0, 0); g.lineTo(W * 0.4, 0); g.lineTo(0, H * 0.7); g.fill(); }
  else if (m.kind === "live") {
    spaceView(g, W, H, m.fall ?? 0, m.zoom ?? 1); liveBadge(g, W * 0.04, H * 0.05, H * 0.1);
    brandPlate(g, W * 0.74, H * 0.04, W * 0.22, H * 0.11);
    if (m.viewers !== undefined) { pill(g, W * 0.04, H * 0.83, W * 0.5, H * 0.12, "rgba(10,12,20,0.75)"); g.fillStyle = "#fff"; g.font = `900 ${H * 0.075}px ${SANS}`; g.fillText(`${Math.floor(m.viewers).toLocaleString("en-US")} watching`, W * 0.29, H * 0.89); }
  } else if (m.kind === "show") { // a bright cartoon sitcom: two blob heads on a sofa, a laugh line
    g.fillStyle = "#f4c87a"; g.fillRect(0, 0, W, H); g.fillStyle = "#e89a5a"; g.fillRect(0, H * 0.62, W, H * 0.38); g.fillStyle = "#6a9ad0"; g.fillRect(W * 0.62, H * 0.12, W * 0.24, H * 0.3);
    g.fillStyle = "#8a3a4a"; g.fillRect(W * 0.12, H * 0.5, W * 0.7, H * 0.24);
    const b = Math.sin((m.t ?? 0) * 6) * H * 0.015;
    for (const [x, c] of [[0.32, "#f5c9a0"], [0.58, "#c89070"]] as const) { g.fillStyle = c; g.beginPath(); g.ellipse(W * x, H * 0.4 + b, W * 0.07, H * 0.13, 0, 0, 6.283); g.fill(); g.fillStyle = "#241726"; g.beginPath(); g.arc(W * x - W * 0.02, H * 0.37 + b, H * 0.015, 0, 6.283); g.arc(W * x + W * 0.02, H * 0.37 + b, H * 0.015, 0, 6.283); g.fill(); }
  } else if (m.kind === "ad") { // a dull mattress ad with the skip countdown
    g.fillStyle = "#e8eef4"; g.fillRect(0, 0, W, H); g.fillStyle = "#c8d4e0"; g.fillRect(W * 0.1, H * 0.42, W * 0.5, H * 0.22); g.fillStyle = "#f8fafc"; g.fillRect(W * 0.12, H * 0.38, W * 0.46, H * 0.08);
    g.fillStyle = "#2a3a5a"; g.font = `900 ${H * 0.13}px ${SANS}`; g.fillText("MATTRESS", W * 0.72, H * 0.4); g.fillText("SALE!", W * 0.72, H * 0.56);
    g.fillStyle = "#f2c23a"; g.fillRect(0, H * 0.9, W * 0.35, H * 0.02); g.fillStyle = "rgba(0,0,0,0.25)"; g.fillRect(W * 0.35, H * 0.9, W * 0.65, H * 0.02);
    pill(g, W * 0.03, H * 0.04, W * 0.16, H * 0.09, "#f2c23a"); g.fillStyle = "#1a1a24"; g.font = `900 ${H * 0.06}px ${SANS}`; g.fillText("AD", W * 0.11, H * 0.088);
    g.fillStyle = "rgba(10,12,20,0.78)"; g.fillRect(W * 0.66, H * 0.72, W * 0.31, H * 0.13); g.fillStyle = "#fff"; g.font = `bold ${H * 0.06}px ${SANS}`; g.fillText(`Skip in ${Math.max(1, Math.ceil(m.left))}`, W * 0.815, H * 0.785);
  } else if (m.kind === "news") {
    const L = m.lang % LANGS.length; g.fillStyle = BG[L]; g.fillRect(0, 0, W, H);
    g.save(); g.beginPath(); g.rect(W * 0.04, H * 0.06, W * 0.92, H * 0.6); g.clip(); g.translate(W * 0.04, H * 0.06); spaceView(g, W * 0.92, H * 0.6, L % 2 ? 0.4 : 0, 1); g.restore();
    brandPlate(g, W * 0.75, H * 0.09, W * 0.18, H * 0.1);
    g.fillStyle = "#e8242a"; g.fillRect(0, H * 0.7, W, H * 0.12); g.fillStyle = "#fff"; g.font = `900 ${H * 0.075}px ${SANS}`; g.fillText(LANGS[L], W / 2, H * 0.763);
    g.fillStyle = "#f8f8fa"; g.fillRect(0, H * 0.82, W, H * 0.14); g.fillStyle = "#1a1a24"; let fs = H * 0.08; g.font = `900 ${fs}px ${SANS}`; while (g.measureText(HEAD[L]).width > W * 0.92) { fs *= 0.92; g.font = `900 ${fs}px ${SANS}`; } g.fillText(HEAD[L], W / 2, H * 0.893);
  } else if (m.kind === "tele") { // mission-control telemetry: green traces and numbers
    g.fillStyle = "#0a1a1e"; g.fillRect(0, 0, W, H); g.strokeStyle = "rgba(80,200,160,0.25)"; g.lineWidth = 1; for (let x = 0; x < W; x += W / 8) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); } for (let y = 0; y < H; y += H / 6) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    g.strokeStyle = m.seed % 2 ? "#4af0a0" : "#4ac8f0"; g.lineWidth = H * 0.02; g.beginPath(); for (let i = 0; i <= 40; i++) { const x = (i / 40) * W, y = H * (0.6 - 0.25 * Math.sin(i * 0.4 + m.seed + m.t * 3) * Math.exp(-((i - 20) ** 2) / 300)); i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke();
    g.fillStyle = "#f2c23a"; g.font = `bold ${H * 0.14}px ${SANS}`; g.textAlign = "left"; g.fillText(m.seed % 3 === 0 ? "ALT 128,100 FT" : m.seed % 3 === 1 ? "SPEED 833 MPH" : "MACH 1.25", W * 0.06, H * 0.16);
  } else if (m.kind === "brand") { g.fillStyle = "#0c1a3a"; g.fillRect(0, 0, W, H); brandPlate(g, W * 0.15, H * 0.3, W * 0.7, H * 0.4); }
  else if (m.kind === "counter") { g.fillStyle = "#f8faff"; g.fillRect(0, 0, W, H); g.fillStyle = "#2a3448"; g.font = `900 ${H * 0.36}px ${SANS}`; g.fillText(Math.floor(m.n).toLocaleString("en-US"), W / 2, H * 0.42); g.font = `bold ${H * 0.16}px ${SANS}`; g.fillText("WATCHING LIVE", W / 2, H * 0.78); }
  g.restore();
};

// ---------------- 2D effect drawings ----------------
/** floating counter card (cw 460 x ch 240): "8,000,000 / WATCHING LIVE" with a red LIVE badge */
export const fxViewers = (p: Pen, n: number) => {
  const g = p.g; p.poly([[14, 14], [446, 14], [446, 226], [14, 226]], "#f8faff", 8);
  liveBadge(g, 40, 34, 40); g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#2a3448"; g.font = `900 78px ${SANS}`; g.fillText(Math.floor(n).toLocaleString("en-US"), 230, 120); g.font = `bold 32px ${SANS}`; g.fillText("WATCHING LIVE", 230, 190);
};
/** altitude / speed readout (cw 420 x ch 200) */
export const fxReadout = (p: Pen, top: string, big: string, col = "#f2c23a") => {
  const g = p.g; p.poly([[12, 12], [408, 12], [408, 188], [12, 188]], "#0e1626", 7);
  g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#9ab8d8"; g.font = `bold 34px ${SANS}`; g.fillText(top, 210, 52); g.fillStyle = col; g.font = `900 76px ${SANS}`; g.fillText(big, 210, 126);
};
/** the shock flash: white-blue ring with a cone of streaks (cw 512 x ch 512), k 0..1 */
export const fxShock = (p: Pen, k: number) => {
  const g = p.g, r = 60 + 190 * k, a = 1 - k;
  g.strokeStyle = `rgba(230,245,255,${0.9 * a})`; g.lineWidth = 26 * (1 - 0.6 * k); g.beginPath(); g.ellipse(256, 256, r, r * 0.45, 0, 0, 6.283); g.stroke();
  g.strokeStyle = `rgba(160,210,255,${0.7 * a})`; g.lineWidth = 10; g.beginPath(); g.ellipse(256, 256, r * 0.7, r * 0.32, 0, 0, 6.283); g.stroke();
  const gr = g.createRadialGradient(256, 256, 0, 256, 256, 120); gr.addColorStop(0, `rgba(255,255,255,${0.9 * a})`); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
};
/** wind streak (cw 64 x ch 512) */
export const fxStreak = (p: Pen) => { const g = p.g, gr = g.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, "rgba(255,255,255,0)"); gr.addColorStop(0.5, "rgba(230,240,255,0.85)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(24, 0, 16, 512); };
/** "BOOM" word (cw 400 x ch 200) */
export const fxBoom = (p: Pen) => { const g = p.g; g.textAlign = "center"; g.textBaseline = "middle"; g.font = `900 130px ${SANS}`; g.lineWidth = 18; g.strokeStyle = "#241726"; g.strokeText("BOOM", 200, 104); g.fillStyle = "#ffd23a"; g.fillText("BOOM", 200, 104); };
/** the ad storyboard on the boardroom screen gets this big red X (cw 300 x ch 300) */
export const fxX = (p: Pen, k = 1) => { const g = p.g; g.lineCap = "round"; g.strokeStyle = "#e8242a"; g.lineWidth = 34; g.beginPath(); g.moveTo(40, 40); g.lineTo(40 + 220 * Math.min(1, k * 2), 40 + 220 * Math.min(1, k * 2)); g.stroke(); if (k > 0.5) { const q = (k - 0.5) * 2; g.beginPath(); g.moveTo(260, 40); g.lineTo(260 - 220 * q, 40 + 220 * q); g.stroke(); } };
/** the boss's sketch: a balloon, a capsule, a falling stick man and "24 MILES?!" (cw 320 x ch 420) */
export const fxSketch = (p: Pen) => {
  const g = p.g; p.poly([[10, 10], [310, 10], [310, 410], [10, 410]], "#fbfaf4", 6);
  g.strokeStyle = "#2a3a8a"; g.lineWidth = 6; g.lineCap = "round";
  g.beginPath(); g.ellipse(160, 90, 70, 60, 0, 0, 6.283); g.stroke(); g.beginPath(); g.moveTo(110, 130); g.lineTo(150, 200); g.moveTo(210, 130); g.lineTo(170, 200); g.stroke();
  g.strokeRect(140, 200, 40, 34); g.setLineDash([10, 10]); g.beginPath(); g.moveTo(200, 230); g.quadraticCurveTo(250, 280, 230, 350); g.stroke(); g.setLineDash([]);
  g.beginPath(); g.arc(230, 362, 9, 0, 6.283); g.moveTo(230, 371); g.lineTo(230, 392); g.moveTo(214, 378); g.lineTo(246, 378); g.stroke();
  g.fillStyle = "#e8242a"; g.font = `900 40px ${SANS}`; g.textAlign = "left"; g.fillText("24 MILES?!", 26, 290);
};
/** the store standee: a cardboard guy with a thumbs-up and "SO EXTREME!" (cw 300 x ch 560) */
export const fxStandee = (p: Pen) => {
  const g = p.g; p.poly([[30, 520], [270, 520], [270, 120], [30, 120]], "#e8d8b8", 7);
  brandPlate(g, 50, 140, 200, 70);
  g.fillStyle = "#f5c9a0"; g.beginPath(); g.ellipse(150, 300, 52, 60, 0, 0, 6.283); g.fill(); g.lineWidth = 6; g.strokeStyle = "#241726"; g.stroke();
  g.fillStyle = "#241726"; g.beginPath(); g.arc(132, 290, 6, 0, 6.283); g.arc(168, 290, 6, 0, 6.283); g.fill(); g.lineWidth = 5; g.beginPath(); g.arc(150, 312, 22, 0.2, Math.PI - 0.2); g.stroke();
  g.fillStyle = "#3a6ab8"; g.fillRect(96, 360, 108, 110); g.strokeRect(96, 360, 108, 110);
  g.fillStyle = "#ffd23a"; g.font = `900 46px ${SANS}`; g.textAlign = "center"; g.lineWidth = 8; g.strokeText("SO", 150, 30 + 0); g.strokeText("EXTREME!", 150, 80); g.fillText("SO", 150, 30); g.fillText("EXTREME!", 150, 80);
  g.fillStyle = "#e8242a"; g.fillRect(120, 470, 60, 40);
};
/** a "yawn" ZZZ / sigh puff (cw 160 x ch 160) */
export const fxSigh = (p: Pen) => { const g = p.g; g.fillStyle = "#ffffff"; g.font = `900 64px ${SANS}`; g.textAlign = "center"; g.lineWidth = 8; g.strokeStyle = "#241726"; g.strokeText("meh", 80, 90); g.fillText("meh", 80, 90); };
/** groan scribble cloud (cw 200 x ch 140) */
export const fxGroan = (p: Pen) => { const g = p.g; g.textAlign = "center"; g.font = `900 70px ${SANS}`; g.lineWidth = 9; g.strokeStyle = "#241726"; g.strokeText("UGH", 100, 84); g.fillStyle = "#c8d4e0"; g.fillText("UGH", 100, 84); };
/** cheer burst lines (cw 256 x ch 256) */
export const fxCheer = (p: Pen) => { for (let i = 0; i < 9; i++) { const a = -Math.PI * 0.9 + (i / 8) * Math.PI * 0.8; p.stroke([[128 + Math.cos(a) * 60, 150 + Math.sin(a) * 60], [128 + Math.cos(a) * 110, 150 + Math.sin(a) * 110]], 10, "#ffd23a"); } };
