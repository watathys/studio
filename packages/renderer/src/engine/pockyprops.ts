// Ported from the Lantern Pro engine: templates/lantern-pro/getup-kit/src/pockyprops.ts
// (c) Thys; engine lineage MIT, see packages/renderer/LICENSE and THIRD_PARTY_NOTICES.md. Do not import from the reference folder at runtime.
// Pocky Day short: shared props and drawings (all original; brands only as plain words, no real logos or packaging).
import * as THREE from "three";
import { Pen } from "./toon";
import { rnd } from "./paintkit";
import { lam, phong, box, cyl, sh, ctex, SANS } from "./props6";
export { lam, phong, box, cyl, sh, ctex, SANS };
export const JP = "Hiragino Sans, Hiragino Kaku Gothic ProN, Noto Sans JP, sans-serif";
export const KR = "Apple SD Gothic Neo, AppleGothic, Noto Sans KR, sans-serif";
export const RED = "#d4232a", CHOC = "#4a2214", BISC = "#e4b268", INKC = "#241726";
const T = (g: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, col: string, font = SANS, weight = "900", align: CanvasTextAlign = "center", maxW = 0) => {
  g.font = `${weight} ${size}px ${font}`; if (maxW) { let fs = size; while (g.measureText(s).width > maxW && fs > 6) { fs -= 2; g.font = `${weight} ${fs}px ${font}`; } }
  g.fillStyle = col; g.textAlign = align; g.textBaseline = "middle"; g.fillText(s, x, y);
};

// ---------------- the stick ----------------
const chocM = phong({ color: CHOC, specular: "#a0705a", shininess: 40 }), biscM = lam({ color: BISC });
/** one chocolate-coated biscuit stick, upright along +y: bare biscuit handle 0..0.026, chocolate to 0.135 m */
export const makeStick = (s = 1) => {
  const g = new THREE.Group();
  const b = new THREE.Mesh(new THREE.CylinderGeometry(0.0027, 0.0027, 0.026, 10), biscM); b.position.y = 0.013; g.add(b);
  const c = new THREE.Mesh(new THREE.CylinderGeometry(0.0033, 0.0034, 0.109, 10), chocM); c.position.y = 0.026 + 0.0545; g.add(c);
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.0033, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), chocM); tip.position.y = 0.135; g.add(tip);
  g.scale.setScalar(s); return sh(g);
};
/** the stick drawn on a 2D canvas (puppet hands): handle at (x,y), pointing along angle a (rad, canvas), length L px */
export const drawStick2D = (g: CanvasRenderingContext2D, x: number, y: number, a: number, L: number) => {
  const dx = Math.cos(a), dy = Math.sin(a), hl = L * 0.2, w = L * 0.075;
  const seg = (a0: number, a1: number, wd: number, col: string) => { g.strokeStyle = col; g.lineWidth = wd; g.lineCap = "round"; g.beginPath(); g.moveTo(x + dx * a0, y + dy * a0); g.lineTo(x + dx * a1, y + dy * a1); g.stroke(); };
  seg(-L * 0.02, hl, w + 7, INKC); seg(-L * 0.02, hl, w, BISC);
  seg(hl, L, w * 1.25 + 7, INKC); seg(hl, L, w * 1.25, "#5a2a18");
  g.strokeStyle = "rgba(255,220,190,0.35)"; g.lineWidth = w * 0.3; g.beginPath(); g.moveTo(x + dx * (hl + 6) - dy * w * 0.3, y + dy * (hl + 6) + dx * w * 0.3); g.lineTo(x + dx * (L - 6) - dy * w * 0.3, y + dy * (L - 6) + dx * w * 0.3); g.stroke();
};

// ---------------- boxes ----------------
export type BoxKind = "pocky" | "pepero";
const boxFace = (kind: BoxKind) => ctex(256, 560, (g) => {
  const pk = kind === "pocky", bg = pk ? RED : "#f2a81e";
  g.fillStyle = bg; g.fillRect(0, 0, 256, 560);
  // diagonal sticks illustration
  g.save(); g.translate(128, 330); g.rotate(-0.5);
  for (let i = -2; i <= 2; i++) drawStick2D(g, -120, i * 26, 0, 240);
  g.restore();
  g.fillStyle = pk ? "#ffffff" : "#c8232a"; g.fillRect(0, 40, 256, 120);
  T(g, pk ? "POCKY" : "PEPERO", 128, 102, 70, pk ? RED : "#ffffff", SANS, "900", "center", 236);
  if (!pk) T(g, "빼빼로", 128, 196, 46, "#7a2a10", KR, "800");
  else T(g, "CHOCOLATE", 128, 196, 34, "#ffffff", SANS, "800");
  g.fillStyle = "rgba(255,255,255,0.18)"; g.fillRect(12, 0, 14, 560);
});
const FACE: Partial<Record<BoxKind, THREE.Texture>> = {};
/** a retail box standing up (front faces +z): 0.072 x 0.152 x 0.024 m */
export const makeBox = (kind: BoxKind = "pocky", s = 1) => {
  const tx = FACE[kind] ?? (FACE[kind] = boxFace(kind)), side = lam({ color: kind === "pocky" ? "#b81c22" : "#d8901a" }), front = lam({ map: tx });
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.152, 0.024), [side, side, side, side, front, front]); m.position.y = 0.076;
  const g = new THREE.Group(); g.add(m); g.scale.setScalar(s); return sh(g);
};
/** an open box lying on its back (front up), the lid open, a few sticks poking out of the top end (-z) */
export const makeOpenBox = (kind: BoxKind = "pocky") => {
  const g = new THREE.Group(); const b = makeBox(kind); b.rotation.x = -Math.PI / 2; b.position.set(0, 0.012, 0.076); g.add(b);
  const lid = box(0.072, 0.03, 0.002, lam({ color: kind === "pocky" ? "#b81c22" : "#d8901a" }), 0, 0.03, 0.0, 0); lid.rotation.x = 0.35; g.add(lid);
  for (let i = 0; i < 5; i++) { const st = makeStick(); st.rotation.x = -Math.PI / 2 + 0.06 * (i - 2); st.rotation.z = 0.04 * (i - 2); st.position.set(-0.024 + i * 0.012, 0.012, 0.06 - 0.02 * rnd(i, 3)); g.add(st); }
  return g;
};

// ---------------- canvas panes (screens, boards, papers) ----------------
export class Pane {
  mesh: THREE.Mesh; c: HTMLCanvasElement; private tex: THREE.CanvasTexture; private last = "";
  constructor(w: number, h: number, px = 1024, glow = 1.0, basic = true) {
    this.c = document.createElement("canvas"); this.c.width = px; this.c.height = Math.round((px * h) / w);
    this.tex = new THREE.CanvasTexture(this.c); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 8;
    const mat = basic ? new THREE.MeshBasicMaterial({ map: this.tex, color: new THREE.Color(glow, glow, glow) }) : new THREE.MeshLambertMaterial({ map: this.tex });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  }
  set(key: string, draw: (g: CanvasRenderingContext2D, W: number, H: number) => void) {
    if (key === this.last) return; this.last = key; const g = this.c.getContext("2d")!; g.save(); g.clearRect(0, 0, this.c.width, this.c.height); draw(g, this.c.width, this.c.height); g.restore(); this.tex.needsUpdate = true;
  }
}
export const bannerTex = (lines: [string, string, number, number, string?][], w: number, h: number, bg = RED, border = "#f6e9c8") => ctex(w, h, (g) => {
  g.fillStyle = bg; g.fillRect(0, 0, w, h); if (border) { g.strokeStyle = border; g.lineWidth = Math.max(4, h * 0.03); g.strokeRect(h * 0.04, h * 0.04, w - h * 0.08, h - h * 0.08); }
  for (const [s, col, y, size, font] of lines) T(g, s, w / 2, y * h, size * h, col, font ?? SANS, "900", "center", w * 0.92);
});

/** "11.11" spelled with four sticks + POCKY DAY; t animates a shimmer, k = 0..1 power-on */
export const drawPockyDay = (g: CanvasRenderingContext2D, W: number, H: number, t: number, k = 1) => {
  const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, "#ff3a5a"); gr.addColorStop(1, "#b0102a"); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 26; i++) { const x = W * rnd(i, 1), y = H * ((rnd(i, 2) + t * 0.08 * (0.5 + rnd(i, 3))) % 1); g.fillStyle = `rgba(255,230,240,${0.25 + 0.25 * Math.sin(t * 3 + i)})`; g.beginPath(); g.arc(x, y, H * 0.008, 0, 7); g.fill(); }
  const L = H * 0.5, cy = H * 0.12 + L, xs = [0.2, 0.33, 0.67, 0.8];
  xs.forEach((fx, i) => drawStick2D(g, W * fx, cy, -Math.PI / 2 + 0.03 * Math.sin(t * 2 + i), L));
  g.fillStyle = "#fff4e0"; g.beginPath(); g.arc(W * 0.5, cy - L * 0.08, H * 0.035, 0, 7); g.fill();
  T(g, "POCKY DAY", W * 0.5, H * 0.86, H * 0.12, "#ffffff", SANS, "900", "center", W * 0.9);
  if (k < 1) { g.fillStyle = `rgba(6,6,14,${1 - k})`; g.fillRect(0, 0, W, H); }
};
/** small side screens: "11.11" date in a colour, or ポッキーの日 */
export const drawSide = (g: CanvasRenderingContext2D, W: number, H: number, v: number, t: number, k = 1) => {
  const bgs = ["#1a1030", "#ff4a7a", "#2a1a6a", "#d4232a", "#101a3a"], bg = bgs[v % bgs.length]; g.fillStyle = bg; g.fillRect(0, 0, W, H);
  if (v % 3 === 0) { T(g, "11.11", W / 2, H * 0.45, H * 0.42, "#ffd8e4", SANS, "900", "center", W * 0.9); T(g, "ポッキーの日", W / 2, H * 0.82, H * 0.16, "#ffffff", JP, "800", "center", W * 0.9); }
  else if (v % 3 === 1) { for (let i = 0; i < 4; i++) drawStick2D(g, W * (0.22 + i * 0.18 + (i > 1 ? 0.04 : 0)), H * 0.86, -Math.PI / 2 + 0.05 * Math.sin(t * 3 + i), H * 0.72); }
  else { T(g, "POCKY", W / 2, H * 0.38, H * 0.3, "#ffffff", SANS, "900", "center", W * 0.88); T(g, "11.11", W / 2, H * 0.72, H * 0.26, "#ffd23a", SANS, "900"); }
  if (k < 1) { g.fillStyle = `rgba(6,6,14,${1 - k})`; g.fillRect(0, 0, W, H); }
};
/** dark (off) screen with a faint glass reflection */
export const drawOff = (g: CanvasRenderingContext2D, W: number, H: number) => { g.fillStyle = "#0c0e16"; g.fillRect(0, 0, W, H); const gr = g.createLinearGradient(0, 0, W, H); gr.addColorStop(0, "rgba(120,130,170,0.18)"); gr.addColorStop(0.5, "rgba(0,0,0,0)"); g.fillStyle = gr; g.fillRect(0, 0, W, H); };
/** the mentions counter: k 0..1 -> 0 .. 3,700,000; rec = WORLD RECORD badge 0..1 */
export const drawCounter = (g: CanvasRenderingContext2D, W: number, H: number, k: number, rec: number, t: number) => {
  g.fillStyle = "#14102a"; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 18; i++) { const x = W * rnd(i, 4), y = H * (1 - ((rnd(i, 5) + t * 0.25) % 1)); g.fillStyle = i % 2 ? "rgba(255,90,120,0.6)" : "rgba(120,200,255,0.5)"; g.beginPath(); g.arc(x, y, H * 0.018, 0, 7); g.fill(); }
  T(g, "POCKY DAY · ONLINE MENTIONS", W / 2, H * 0.16, H * 0.085, "#ffd8e4", SANS, "900", "center", W * 0.92);
  const n = Math.round(3700000 * k / 1000) * 1000; T(g, n.toLocaleString("en-US"), W / 2, H * 0.47, H * 0.27, "#ffffff", SANS, "900", "center", W * 0.92);
  T(g, "IN ONE DAY", W / 2, H * 0.7, H * 0.09, "#9ad8ff", SANS, "900");
  if (rec > 0) { const s = 0.6 + 0.4 * rec; g.save(); g.translate(W / 2, H * 0.86); g.scale(s, s); g.fillStyle = "#f2c23a"; g.fillRect(-W * 0.26, -H * 0.07, W * 0.52, H * 0.14); T(g, "WORLD RECORD", 0, 0, H * 0.085, "#2a1a10", SANS, "900", "center", W * 0.48); g.restore(); }
};

/** tear-off daily calendar page (日めくり): month (1..12), day */
export const drawTearPage = (g: CanvasRenderingContext2D, W: number, H: number, month: number, day: number) => {
  g.fillStyle = "#fbfaf4"; g.fillRect(0, 0, W, H);
  g.fillStyle = "#2a2a34"; g.fillRect(0, 0, W, H * 0.05);
  const EN = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
  T(g, `${month}月`, W * 0.28, H * 0.14, H * 0.09, "#2a2a34", JP, "800"); T(g, EN[month - 1], W * 0.72, H * 0.14, H * 0.08, RED, SANS, "900");
  T(g, String(day), W / 2, H * 0.55, H * (day > 9 ? 0.5 : 0.56), day === 11 && month === 11 ? RED : "#1e1e28", "Georgia, 'Times New Roman', serif", "700", "center", W * 0.96);
  g.fillStyle = "#c8c4b8"; g.fillRect(W * 0.1, H * 0.9, W * 0.8, H * 0.012);
};
/** November 1999 wall calendar; circle 0..1 draws the red ring round the 11th; note 0..1 slides a POCKY DAY note on */
export const drawCal1999 = (g: CanvasRenderingContext2D, W: number, H: number, circle: number, note: number) => {
  g.fillStyle = "#fbfaf2"; g.fillRect(0, 0, W, H);
  g.fillStyle = "#2a4a8a"; g.fillRect(0, 0, W, H * 0.2);
  T(g, "1999", W * 0.2, H * 0.1, H * 0.12, "#ffffff", SANS, "900"); T(g, "11月  NOVEMBER", W * 0.62, H * 0.1, H * 0.09, "#ffffff", JP, "800", "center", W * 0.6);
  const days = ["日", "月", "火", "水", "木", "金", "土"], cw = W / 7, top = H * 0.27, rh = (H * 0.71) / 5;
  days.forEach((d, i) => T(g, d, cw * (i + 0.5), H * 0.235, H * 0.045, i === 0 ? RED : "#3a3a48", JP, "700"));
  for (let d = 1; d <= 30; d++) { const idx = d, c = idx % 7, r = Math.floor(idx / 7); // Nov 1 1999 = Monday (col 1)
    T(g, String(d), cw * (c + 0.5), top + rh * (r + 0.42), rh * 0.5, c === 0 ? RED : d === 23 || d === 3 ? RED : "#2a2a34", SANS, "700"); }
  g.strokeStyle = "#d8d4c8"; g.lineWidth = 2; for (let r = 0; r <= 5; r++) { g.beginPath(); g.moveTo(0, top + rh * r - rh * 0.08); g.lineTo(W, top + rh * r - rh * 0.08); g.stroke(); }
  const cx = cw * (4 + 0.5), cy = top + rh * (1 + 0.42);
  if (circle > 0) { g.strokeStyle = RED; g.lineWidth = rh * 0.09; g.lineCap = "round"; g.beginPath(); g.ellipse(cx, cy, cw * 0.42, rh * 0.44, -0.15, -Math.PI * 0.6, -Math.PI * 0.6 + Math.PI * 2.15 * circle); g.stroke(); }
  if (note > 0) { const off = (1 - note) * W * 0.4; g.save(); g.translate(cx + cw * 0.95 + off, cy - rh * 0.55); g.rotate(0.08); g.fillStyle = "rgba(0,0,0,0.15)"; g.fillRect(-cw * 0.62 + 6, -rh * 0.38 + 6, cw * 1.24, rh * 0.76); g.fillStyle = "#ffe25a"; g.fillRect(-cw * 0.62, -rh * 0.38, cw * 1.24, rh * 0.76);
    T(g, "POCKY", 0, -rh * 0.12, rh * 0.24, RED, SANS, "900", "center", cw * 1.1); T(g, "DAY!", 0, rh * 0.16, rh * 0.24, RED, SANS, "900"); g.restore(); }
};
/** ward-office date board (1.5 x 1.26): today in the Japanese calendar; h = highlight 0..1 per "11" [year, month, day] */
export const drawDateBoard = (g: CanvasRenderingContext2D, W: number, H: number, h: [number, number, number], west: number) => {
  g.fillStyle = "#1e3a2e"; g.fillRect(0, 0, W, H); g.strokeStyle = "#c8a85a"; g.lineWidth = H * 0.02; g.strokeRect(H * 0.025, H * 0.025, W - H * 0.05, H - H * 0.05);
  T(g, "本日  TODAY", W / 2, H * 0.1, H * 0.065, "#e8e2c8", JP, "800");
  const hot = (k: number) => (k > 0.01 ? `rgb(255,${Math.round(255 - 170 * k)},${Math.round(255 - 180 * k)})` : "#ffffff");
  const glow = (x: number, y: number, k: number) => { if (k > 0) { g.fillStyle = `rgba(255,70,60,${0.25 * k})`; g.beginPath(); g.arc(x, y, H * 0.13, 0, 7); g.fill(); } };
  const lab = (s: string, x: number, y: number, k: number) => { if (k > 0) T(g, s, x, y, H * 0.045 * Math.min(1, k * 1.5), "#ffb0a0", SANS, "900"); };
  // line 1: 平成 11 年
  T(g, "平成", W * 0.27, H * 0.31, H * 0.11, "#ffffff", JP, "900"); glow(W * 0.58, H * 0.31, h[0]); T(g, "11", W * 0.58, H * 0.31, H * 0.2, hot(h[0]), SANS, "900"); T(g, "年", W * 0.8, H * 0.33, H * 0.09, "#e8e2c8", JP, "800"); lab("YEAR", W * 0.58, H * 0.44, h[0]);
  // line 2: 11 月 11 日
  glow(W * 0.24, H * 0.6, h[1]); T(g, "11", W * 0.24, H * 0.6, H * 0.2, hot(h[1]), SANS, "900"); T(g, "月", W * 0.42, H * 0.62, H * 0.09, "#e8e2c8", JP, "800"); lab("MONTH", W * 0.24, H * 0.73, h[1]);
  glow(W * 0.66, H * 0.6, h[2]); T(g, "11", W * 0.66, H * 0.6, H * 0.2, hot(h[2]), SANS, "900"); T(g, "日", W * 0.84, H * 0.62, H * 0.09, "#e8e2c8", JP, "800"); lab("DAY", W * 0.66, H * 0.73, h[2]);
  T(g, "HEISEI 11  ·  NOV 11", W / 2, H * 0.85, H * 0.055, "#c8d8c8", SANS, "800");
  if (west > 0) { g.save(); g.globalAlpha = west; g.fillStyle = "#f2c23a"; g.fillRect(W * 0.04, H * 0.2, W * 0.15, H * 0.1); T(g, "1999", W * 0.115, H * 0.25, H * 0.06, "#2a1a10", SANS, "900"); T(g, "=", W * 0.115, H * 0.36, H * 0.07, "#f2c23a", SANS, "900"); g.restore(); }
};
/** the certificate; stamp 0..1 (red seal slammed on, stays) */
export const drawCert = (g: CanvasRenderingContext2D, W: number, H: number, stamp: number) => {
  g.fillStyle = "#fbf6e6"; g.fillRect(0, 0, W, H); g.strokeStyle = "#c8a04a"; g.lineWidth = W * 0.02; g.strokeRect(W * 0.04, W * 0.04, W - W * 0.08, H - W * 0.08); g.lineWidth = W * 0.006; g.strokeRect(W * 0.07, W * 0.07, W - W * 0.14, H - W * 0.14);
  T(g, "認定証", W / 2, H * 0.12, H * 0.07, "#2a2a34", JP, "800"); T(g, "CERTIFIED", W / 2, H * 0.2, H * 0.06, "#8a6a2a", SANS, "900");
  T(g, "NOVEMBER 11", W / 2, H * 0.36, H * 0.07, RED, SANS, "900", "center", W * 0.8);
  T(g, "POCKY & PRETZ DAY", W / 2, H * 0.48, H * 0.075, "#2a2a34", SANS, "900", "center", W * 0.82);
  T(g, "ポッキー&プリッツの日", W / 2, H * 0.57, H * 0.05, "#2a2a34", JP, "700", "center", W * 0.8);
  g.fillStyle = "#c8c0a8"; for (let i = 0; i < 3; i++) g.fillRect(W * 0.18, H * (0.66 + i * 0.04), W * (0.64 - 0.1 * (i % 2)), H * 0.008);
  T(g, "JAPAN ANNIVERSARY ASSOCIATION", W * 0.4, H * 0.86, H * 0.034, "#2a2a34", SANS, "800", "center", W * 0.52);
  T(g, "日本記念日協会", W * 0.4, H * 0.9, H * 0.032, "#2a2a34", JP, "700");
  if (stamp > 0) { const s = 1 + 0.25 * Math.max(0, 1 - stamp * 3); g.save(); g.translate(W * 0.81, H * 0.85); g.scale(s, s); g.rotate(-0.06); g.globalAlpha = 0.9;
    g.strokeStyle = "#c81a1a"; g.lineWidth = W * 0.014; g.strokeRect(-W * 0.085, -W * 0.085, W * 0.17, W * 0.17); T(g, "認定", 0, -W * 0.03, W * 0.06, "#c81a1a", JP, "900"); T(g, "協会", 0, W * 0.04, W * 0.06, "#c81a1a", JP, "900"); g.restore(); }
};
/** the newsroom backdrop */
export const drawRecordNews = (g: CanvasRenderingContext2D, W: number, H: number, t: number) => {
  const gr = g.createLinearGradient(0, 0, W, H); gr.addColorStop(0, "#1a2a6a"); gr.addColorStop(1, "#3a1a5a"); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 12; i++) { g.strokeStyle = `rgba(255,210,90,${0.12 + 0.08 * Math.sin(t * 2 + i)})`; g.lineWidth = H * 0.02; const a = (i / 12) * Math.PI * 2 + t * 0.15; g.beginPath(); g.moveTo(W * 0.25, H * 0.5); g.lineTo(W * 0.25 + Math.cos(a) * W, H * 0.5 + Math.sin(a) * W); g.stroke(); }
  // trophy
  g.save(); g.translate(W * 0.25, H * 0.52); const u = H * 0.006; g.fillStyle = "#f2c23a"; g.strokeStyle = INKC; g.lineWidth = 3 * u;
  g.beginPath(); g.moveTo(-40 * u, -50 * u); g.lineTo(40 * u, -50 * u); g.quadraticCurveTo(38 * u, 10 * u, 0, 18 * u); g.quadraticCurveTo(-38 * u, 10 * u, -40 * u, -50 * u); g.fill(); g.stroke();
  g.fillRect(-7 * u, 18 * u, 14 * u, 22 * u); g.fillRect(-28 * u, 40 * u, 56 * u, 12 * u); g.strokeRect(-28 * u, 40 * u, 56 * u, 12 * u);
  g.lineWidth = 6 * u; g.strokeStyle = "#f2c23a"; g.beginPath(); g.arc(-42 * u, -30 * u, 16 * u, Math.PI * 0.5, Math.PI * 1.5); g.stroke(); g.beginPath(); g.arc(42 * u, -30 * u, 16 * u, -Math.PI * 0.5, Math.PI * 0.5); g.stroke(); g.restore();
  T(g, "WORLD RECORD", W * 0.66, H * 0.36, H * 0.15, "#f2c23a", SANS, "900", "center", W * 0.6);
  T(g, "POCKY DAY", W * 0.66, H * 0.58, H * 0.13, "#ffffff", SANS, "900", "center", W * 0.6);
  T(g, "NOV 11, 2013", W * 0.66, H * 0.76, H * 0.08, "#ffb0c8", SANS, "800");
};
/** the store's hanging board */
export const drawNo1 = (g: CanvasRenderingContext2D, W: number, H: number, k: number) => {
  g.fillStyle = RED; g.fillRect(0, 0, W, H); g.strokeStyle = "#ffe6a0"; g.lineWidth = H * 0.04; g.strokeRect(H * 0.05, H * 0.05, W - H * 0.1, H - H * 0.1);
  T(g, "No.1 IN THE WORLD", W / 2, H * 0.36, H * 0.24, "#ffffff", SANS, "900", "center", W * 0.88);
  T(g, "BEST-SELLING CHOCOLATE-COATED BISCUIT", W / 2, H * 0.68, H * 0.11, "#ffe6a0", SANS, "900", "center", W * 0.88);
  if (k > 0) { g.fillStyle = `rgba(255,255,255,${0.35 * (1 - k)})`; g.fillRect(0, 0, W, H); }
};

// ---------------- rocket ----------------
const rocketTex = () => ctex(512, 1024, (g) => {
  g.fillStyle = "#5a2a18"; g.fillRect(0, 0, 512, 1024);
  for (let i = 0; i < 9; i++) { g.strokeStyle = "rgba(255,210,180,0.12)"; g.lineWidth = 18; g.beginPath(); g.moveTo(0, 60 + i * 110); g.lineTo(512, 20 + i * 110); g.stroke(); }
  g.fillStyle = BISC; g.fillRect(0, 820, 512, 204);
  g.fillStyle = RED; g.fillRect(0, 300, 512, 180); g.save(); g.translate(256, 390); g.fillStyle = "#ffffff"; g.font = `900 120px ${SANS}`; g.textAlign = "center"; g.textBaseline = "middle"; for (const x of [-170, 170]) g.fillText("POCKY", x + 0, 0); g.fillText("POCKY", 0, 0); g.restore();
});
let RT: THREE.Texture | null = null;
/** a "stick" rocket, 2.2 m tall, base at y 0 */
export const makeRocket = () => {
  const g = new THREE.Group(), tx = RT ?? (RT = rocketTex());
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 1.9, 24), phong({ map: tx, specular: "#7a5a4a", shininess: 30 })); body.position.y = 0.95 + 0.08; g.add(body);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.32, 24), phong({ color: "#5a2a18", specular: "#7a5a4a", shininess: 30 })); nose.position.y = 1.98 + 0.16; g.add(nose);
  for (let i = 0; i < 3; i++) { const fin = box(0.012, 0.3, 0.16, lam({ color: RED }), 0, 0.22, 0); fin.geometry.translate(0, 0, 0.16); fin.rotation.y = (i / 3) * Math.PI * 2; g.add(fin); }
  g.add(cyl(0.07, 0.09, 0.08, lam({ color: "#3a3a44" }), 0, 0.04, 0, 16));
  return sh(g);
};
export const fxFlame = (p: Pen) => { const g = p.g, W = g.canvas.width, H = g.canvas.height; const gr = g.createRadialGradient(W / 2, H * 0.15, 4, W / 2, H * 0.3, H * 0.75); gr.addColorStop(0, "rgba(255,255,230,1)"); gr.addColorStop(0.25, "rgba(255,200,80,0.95)"); gr.addColorStop(0.6, "rgba(255,90,30,0.6)"); gr.addColorStop(1, "rgba(255,60,20,0)");
  g.fillStyle = gr; g.beginPath(); g.moveTo(W * 0.3, 0); g.quadraticCurveTo(W * 0.1, H * 0.55, W / 2, H); g.quadraticCurveTo(W * 0.9, H * 0.55, W * 0.7, 0); g.fill(); };
export const fxSmoke = (p: Pen) => { const g = p.g, W = g.canvas.width; for (let i = 0; i < 6; i++) { const x = W * (0.3 + 0.4 * rnd(i, 1)), y = W * (0.35 + 0.3 * rnd(i, 2)), r = W * (0.18 + 0.12 * rnd(i, 3)); g.fillStyle = i % 2 ? "rgba(238,236,232,0.95)" : "rgba(214,212,214,0.95)"; g.strokeStyle = INKC; g.lineWidth = 5; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } };
export const fxAlt = (p: Pen) => { const g = p.g, W = g.canvas.width, H = g.canvas.height; g.setLineDash([26, 18]); g.strokeStyle = "#ffffff"; g.lineWidth = 8; g.beginPath(); g.moveTo(0, H * 0.7); g.lineTo(W, H * 0.7); g.stroke(); g.setLineDash([]);
  g.fillStyle = "#ffffff"; g.fillRect(W * 0.02, H * 0.08, W * 0.42, H * 0.48); T(g, "1,000 m", W * 0.23, H * 0.32, H * 0.3, INKC, SANS, "900", "center", W * 0.4); };
export const fxPost = (p: Pen, kind: number) => { const g = p.g, W = g.canvas.width; g.fillStyle = "#ffffff"; g.strokeStyle = INKC; g.lineWidth = 8; g.beginPath(); g.roundRect(W * 0.08, W * 0.12, W * 0.84, W * 0.6, W * 0.14); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(W * 0.3, W * 0.7); g.lineTo(W * 0.24, W * 0.9); g.lineTo(W * 0.46, W * 0.71); g.fill();
  if (kind % 3 === 0) { g.fillStyle = "#ff4a6a"; g.beginPath(); const x = W / 2, y = W * 0.44, r = W * 0.13; g.moveTo(x, y + r); g.bezierCurveTo(x - r * 2, y - r * 0.4, x - r * 0.6, y - r * 1.6, x, y - r * 0.5); g.bezierCurveTo(x + r * 0.6, y - r * 1.6, x + r * 2, y - r * 0.4, x, y + r); g.fill(); }
  else if (kind % 3 === 1) T(g, "#11.11", W / 2, W * 0.42, W * 0.2, "#d4232a", SANS, "900"); else T(g, "ポッキー!", W / 2, W * 0.42, W * 0.16, "#d4232a", JP, "900");
};
