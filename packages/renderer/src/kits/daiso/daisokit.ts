// Ported from the Lantern Pro engine: templates/lantern-pro/daiso-kit/daisokit.ts
// (c) Thys; engine lineage MIT, see packages/renderer/LICENSE and THIRD_PARTY_NOTICES.md. Do not import from the reference folder at runtime.
// Daiso short (lantern-pro): props and drawings, all original. The brand appears only as plain words ("DAISO").
//  tags: hand-written paper price tags (mixed prices / all 100 yen / blank), a tag heap (instanced), goods spreads of
//  random household stuff (cups, bowls, toy boxes, clocks, bottles, slippers, brushes, teapots) each with its own tag,
//  the "EVERYTHING 100 YEN" banner that unrolls (Banner), the 29 number candles, overdue-notice papers, boards (world
//  store map with 26 dots on land, yearly sales bars, the quote screen), 2D held props (pen, tag, item, IOU), fx cards.
import * as THREE from "three";
import { rnd } from "../../engine/paintkit";
import { lam, phong, box, cyl, sh, ctex, SANS, JP, Pane } from "../../engine/pockyprops";
import { T, INKC, RED } from "../seven/konbini";

export const MAG = "#b8236a", CREAMT = "#f4e6c4";
export const MIXED = ["¥80", "¥150", "¥230", "¥45", "¥320", "¥60", "¥180", "¥95", "¥270", "¥120", "¥35", "¥400", "¥75", "¥210"];
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const ease = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };

// ---------------- price tags ----------------
/** a manila price tag: clipped top corners, a string hole, the price hand-written (blank = no price) */
export const drawTag = (g: CanvasRenderingContext2D, W: number, H: number, txt: string) => {
  const c = W * 0.22; g.fillStyle = CREAMT; g.strokeStyle = "#8a6a3a"; g.lineWidth = W * 0.04;
  g.beginPath(); g.moveTo(c, W * 0.03); g.lineTo(W - c, W * 0.03); g.lineTo(W - W * 0.03, c); g.lineTo(W - W * 0.03, H - W * 0.03); g.lineTo(W * 0.03, H - W * 0.03); g.lineTo(W * 0.03, c); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = "#fff"; g.beginPath(); g.arc(W / 2, c * 0.95, W * 0.07, 0, 7); g.fill(); g.strokeStyle = "#8a6a3a"; g.lineWidth = W * 0.025; g.stroke();
  if (txt) { g.save(); g.translate(W / 2, H * 0.62); g.rotate(-0.08); T(g, txt, 0, 0, H * 0.3, txt === "¥100" || txt === "100円" ? RED : "#1e2a5a", JP, "800", "center", W * 0.9); g.restore(); }
};
const TAGC = new Map<string, THREE.CanvasTexture>();
export const tagTex = (txt: string) => { let t = TAGC.get(txt); if (!t) { t = ctex(160, 240, (g) => drawTag(g, 160, 240, txt)); TAGC.set(txt, t); } return t; };
const TAGM = new Map<string, THREE.Material>();
const tagMat = (txt: string) => { let m = TAGM.get(txt); if (!m) { m = new THREE.MeshLambertMaterial({ map: tagTex(txt), transparent: true, alphaTest: 0.4, side: THREE.DoubleSide }); TAGM.set(txt, m); } return m; };
/** an upright tag plane (w m wide, 1.5w tall), centre at the origin, facing +z */
export const tagMesh = (txt: string, w = 0.07) => new THREE.Mesh(new THREE.PlaneGeometry(w, w * 1.5), tagMat(txt));

// ---------------- goods ----------------
const COLS = ["#d4232a", "#3a6ac8", "#f2c23a", "#4aa86a", "#e070a0", "#f08a3a", "#7a5ac8", "#2ab0b8", "#f6f2ea"];
export type ItemKind = "cup" | "bowl" | "toy" | "clock" | "bottle" | "slipper" | "brush" | "teapot" | "basket";
const KINDS: ItemKind[] = ["cup", "bowl", "toy", "clock", "bottle", "slipper", "brush", "teapot", "basket"];
/** one household item standing on y = 0, ~0.1-0.22 m */
export const makeItem = (kind: ItemKind, seed: number) => {
  const g = new THREE.Group(), col = COLS[Math.floor(rnd(seed, 3) * COLS.length)], m = lam({ color: col }), wh = lam({ color: "#f6f2ea" });
  if (kind === "cup") { g.add(cyl(0.045, 0.038, 0.09, m, 0, 0.045, 0, 18)); const h = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.007, 6, 12), m); h.position.set(0.05, 0.05, 0); g.add(h); }
  else if (kind === "bowl") { const b = new THREE.Mesh(new THREE.SphereGeometry(0.075, 18, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), m); b.rotation.x = Math.PI; b.position.y = 0.075; b.scale.y = 0.7; g.add(b); g.add(cyl(0.07, 0.07, 0.004, wh, 0, 0.074, 0, 18)); }
  else if (kind === "toy") { g.add(box(0.13, 0.16, 0.08, m, 0, 0.08, 0)); g.add(box(0.1, 0.07, 0.002, wh, 0, 0.1, 0.041)); }
  else if (kind === "clock") { const c = cyl(0.07, 0.07, 0.04, m, 0, 0.075, 0, 24); c.rotation.x = Math.PI / 2; g.add(c);
    const f = new THREE.Mesh(new THREE.CircleGeometry(0.058, 24), lam({ map: ctex(128, 128, (q) => { q.fillStyle = "#fbfaf4"; q.fillRect(0, 0, 128, 128); q.strokeStyle = INKC; q.lineWidth = 8; q.beginPath(); q.moveTo(64, 64); q.lineTo(64, 24); q.moveTo(64, 64); q.lineTo(92, 70); q.stroke(); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; q.fillStyle = INKC; q.fillRect(64 + 50 * Math.cos(a) - 3, 64 + 50 * Math.sin(a) - 3, 6, 6); } }) }));
    f.position.set(0, 0.075, 0.021); g.add(f); }
  else if (kind === "bottle") { g.add(cyl(0.035, 0.035, 0.15, m, 0, 0.075, 0, 14)); g.add(cyl(0.015, 0.03, 0.04, m, 0, 0.17, 0, 12)); g.add(cyl(0.017, 0.017, 0.02, wh, 0, 0.2, 0, 10)); g.add(cyl(0.036, 0.036, 0.06, wh, 0, 0.07, 0, 14)); }
  else if (kind === "slipper") { for (const x of [-0.045, 0.045]) { g.add(box(0.07, 0.025, 0.2, m, x, 0.0125, 0)); g.add(box(0.072, 0.04, 0.08, m, x, 0.04, -0.03)); } }
  else if (kind === "brush") { g.add(box(0.04, 0.03, 0.16, lam({ color: "#c89a60" }), 0, 0.015, 0)); g.add(box(0.036, 0.04, 0.12, m, 0, 0.045, 0.01)); }
  else if (kind === "teapot") { const b = new THREE.Mesh(new THREE.SphereGeometry(0.07, 18, 12), m); b.scale.y = 0.8; b.position.y = 0.06; g.add(b); const s = cyl(0.01, 0.018, 0.08, m, 0.08, 0.08, 0, 8); s.rotation.z = -0.9; g.add(s); g.add(cyl(0.02, 0.02, 0.02, m, 0, 0.12, 0, 10)); }
  else { const b = cyl(0.09, 0.07, 0.08, lam({ color: "#c8a060" }), 0, 0.04, 0, 16); g.add(b); g.add(cyl(0.085, 0.085, 0.01, lam({ color: col }), 0, 0.082, 0, 16)); }
  return sh(g);
};
/** goods spread over a w x d area (centre at origin, surface y = 0), each with its own tag in front.
 * mode: "mixed" (all different prices), "100" (all 100 yen), "none" */
export const goodsSpread = (w: number, d: number, n: number, mode: "mixed" | "100" | "none", seed = 1, tagW = 0.07) => {
  const g = new THREE.Group(), cols = Math.ceil(Math.sqrt(n * w / d)), rows = Math.ceil(n / cols);
  for (let i = 0; i < n; i++) {
    const cx = i % cols, cz = Math.floor(i / cols), s = seed * 31 + i;
    const x = -w / 2 + (cx + 0.5) * (w / cols) + (rnd(s, 1) - 0.5) * 0.03, z = -d / 2 + (cz + 0.5) * (d / rows);
    const it = makeItem(KINDS[(i * 5 + seed) % KINDS.length], s); it.position.set(x, 0, z); it.rotation.y = (rnd(s, 2) - 0.5) * 0.8; g.add(it);
    if (mode !== "none") { const tg = tagMesh(mode === "100" ? "¥100" : MIXED[(i + seed) % MIXED.length], tagW); tg.position.set(x + 0.02, tagW * 0.75 + 0.005, z + 0.09); tg.rotation.x = -0.35; tg.rotation.z = (rnd(s, 4) - 0.5) * 0.4; g.add(tg); }
  }
  return g;
};
/** a heap of blank tags (instanced): base radius r, height h, around the origin on y = 0 */
export const tagHeap = (r: number, h: number, n: number, seed = 1, w = 0.06) => {
  const geo = new THREE.PlaneGeometry(w, w * 1.5), im = new THREE.InstancedMesh(geo, tagMat(""), n), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  for (let i = 0; i < n; i++) { const s = seed * 97 + i, a = rnd(s, 1) * 6.283, rr = r * Math.sqrt(rnd(s, 2)), y = h * Math.pow(1 - rr / r, 1.3) * rnd(s, 3) + 0.004;
    e.set(-Math.PI / 2 + (rnd(s, 4) - 0.5) * 1.2, (rnd(s, 5) - 0.5) * 0.8, rnd(s, 6) * 6.283); q.setFromEuler(e); M.compose(new THREE.Vector3(Math.cos(a) * rr, y, Math.sin(a) * rr), q, new THREE.Vector3(1, 1, 1)); im.setMatrixAt(i, M); }
  im.castShadow = true; im.receiveShadow = true; return im;
};
/** a pen lying on a surface */
export const makePen = () => { const g = new THREE.Group(); const b = cyl(0.006, 0.006, 0.14, lam({ color: "#1a1a20" }), 0, 0.006, 0, 8); b.rotation.z = Math.PI / 2; g.add(b); const c = cyl(0.0065, 0.0065, 0.035, lam({ color: RED }), 0.06, 0.006, 0, 8); c.rotation.z = Math.PI / 2; g.add(c); return sh(g); };

// ---------------- banner, signs, boards ----------------
export const drawBanner100 = (g: CanvasRenderingContext2D, W: number, H: number) => {
  g.fillStyle = "#fbf6ea"; g.fillRect(0, 0, W, H); g.strokeStyle = RED; g.lineWidth = W * 0.03; g.strokeRect(W * 0.03, W * 0.03, W - W * 0.06, H - W * 0.06);
  T(g, "全品", W / 2, H * 0.17, H * 0.15, INKC, JP, "900");
  T(g, "100円", W / 2, H * 0.47, H * 0.34, RED, JP, "900", "center", W * 0.9);
  T(g, "EVERYTHING", W / 2, H * 0.74, H * 0.11, INKC, SANS, "900", "center", W * 0.84);
  T(g, "100 YEN", W / 2, H * 0.87, H * 0.11, RED, SANS, "900", "center", W * 0.84);
};
/** a cloth banner hanging from a bar; setK(0..1) unrolls it from the top (the roll at its bottom edge) */
export class Banner {
  root = new THREE.Group(); pane: Pane; roll: THREE.Mesh; w: number; h: number;
  constructor(w = 1.3, h = 1.5) {
    this.w = w; this.h = h; this.pane = new Pane(w, h, 700, 1.0, false); this.pane.set("b", (g, W, H) => drawBanner100(g, W, H)); this.root.add(this.pane.mesh);
    const bar = cyl(0.02, 0.02, w + 0.12, lam({ color: "#6a4a32" }), 0, 0, 0.01, 8); bar.rotation.z = Math.PI / 2; this.root.add(bar);
    this.roll = cyl(0.04, 0.04, w, lam({ color: "#f2ece0" }), 0, 0, 0.03, 12); this.roll.rotation.z = Math.PI / 2; this.root.add(this.roll); this.setK(1);
  }
  setK(k: number) { const u = Math.max(0.001, ease(k)); this.pane.mesh.scale.y = u; this.pane.mesh.position.y = -this.h * u / 2;
    const tex = (this.pane.mesh.material as THREE.MeshLambertMaterial).map!; tex.repeat.set(1, u); tex.offset.set(0, 1 - u); this.roll.position.y = -this.h * u; this.roll.scale.setScalar(1); }
}
export const drawDaiso = (g: CanvasRenderingContext2D, W: number, H: number) => {
  g.fillStyle = "#fbfbf6"; g.fillRect(0, 0, W, H); g.strokeStyle = INKC; g.lineWidth = H * 0.06; g.strokeRect(H * 0.03, H * 0.03, W - H * 0.06, H - H * 0.06);
  T(g, "DAISO", W * 0.34, H * 0.54, H * 0.66, MAG, SANS, "900", "center", W * 0.5);
  T(g, "ダイソー", W * 0.75, H * 0.36, H * 0.3, MAG, JP, "800", "center", W * 0.36); T(g, "100円 SHOP", W * 0.75, H * 0.72, H * 0.26, INKC, JP, "900", "center", W * 0.36);
};
/** an overdue notice (督促状) */
export const drawNotice = (g: CanvasRenderingContext2D, W: number, H: number, amt = "¥3,800,000") => {
  g.fillStyle = "#fbf8ef"; g.fillRect(0, 0, W, H); g.strokeStyle = RED; g.lineWidth = W * 0.03; g.strokeRect(W * 0.04, W * 0.04, W - W * 0.08, H - W * 0.08);
  T(g, "督促状", W / 2, H * 0.14, H * 0.1, RED, JP, "900"); T(g, "PAST DUE", W / 2, H * 0.26, H * 0.08, INKC);
  g.fillStyle = "#c8c0b0"; for (let i = 0; i < 4; i++) g.fillRect(W * 0.14, H * (0.38 + i * 0.07), W * (0.72 - 0.1 * (i % 2)), H * 0.025);
  T(g, amt, W / 2, H * 0.78, H * 0.1, RED, SANS, "900", "center", W * 0.84);
};
// world map: coarse original outlines (lon/lat polygons), dots sampled inside land with a margin
const LAND: [number, number][][] = [
  [[-165, 65], [-140, 70], [-95, 72], [-75, 62], [-60, 52], [-66, 45], [-80, 32], [-81, 25], [-97, 26], [-105, 20], [-95, 16], [-83, 9], [-78, 8], [-90, 14], [-106, 23], [-117, 32], [-124, 40], [-125, 49], [-135, 58], [-150, 60], [-165, 62]],
  [[-80, 10], [-62, 11], [-50, 0], [-35, -6], [-40, -22], [-48, -28], [-58, -38], [-66, -55], [-73, -48], [-72, -30], [-70, -18], [-81, -5]],
  [[-10, 36], [-9, 44], [-2, 49], [5, 54], [10, 58], [20, 60], [30, 70], [60, 70], [90, 76], [130, 72], [170, 66], [160, 58], [140, 54], [135, 44], [122, 40], [121, 30], [110, 21], [106, 10], [100, 14], [98, 8], [93, 20], [80, 12], [77, 8], [72, 20], [60, 25], [52, 13], [43, 12], [35, 28], [28, 36], [20, 40], [12, 38], [3, 42], [-4, 36]],
  [[-17, 21], [-10, 35], [10, 37], [32, 31], [43, 12], [51, 11], [40, -10], [40, -25], [33, -32], [20, -35], [12, -18], [9, 2], [-8, 4], [-16, 12]],
  [[114, -22], [122, -18], [131, -12], [137, -12], [142, -10], [153, -27], [150, -37], [140, -38], [131, -32], [115, -34]],
  [[130, 31], [131, 34], [136, 35], [140, 38], [141, 41], [142, 45], [145, 43], [141, 36], [140, 35], [135, 33]],
  [[95, 5], [105, -6], [115, -8], [118, 2], [110, 2], [100, 6]],
  [[-5, 50], [-3, 58], [1, 53], [1, 51]],
];
// 26 marker spots (lon, lat): an original selection over land, for "26 countries and regions"
const SPOTS: [number, number][] = [[139, 36], [127, 37], [121, 24], [114, 22], [117, 39], [101, 14], [106, 16], [103, 2], [104, 1.5], [107, -6], [121, 14], [78, 21], [72, 26], [-120, 38], [-98, 32], [-80, 38], [-103, 22], [-73, 4], [-58, -30], [-72, -33], [146, -37], [151, -30], [55, 24], [46, 25], [35, 32], [20, 52]];
const pip = (P: [number, number], poly: [number, number][]) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > P[1]) !== (yj > P[1]) && P[0] < ((xj - xi) * (P[1] - yi)) / (yj - yi) + xi) c = !c; } return c; };
export const drawWorld = (g: CanvasRenderingContext2D, W: number, H: number, k: number) => {
  g.fillStyle = "#f6f0e0"; g.fillRect(0, 0, W, H); g.strokeStyle = MAG; g.lineWidth = W * 0.022; g.strokeRect(W * 0.02, W * 0.02, W - W * 0.04, H - W * 0.04);
  T(g, "26", W * 0.5, H * 0.12, H * 0.13, MAG); T(g, "COUNTRIES & REGIONS", W / 2, H * 0.215, H * 0.045, INKC, SANS, "900", "center", W * 0.86);
  const mx = W * 0.06, my = H * 0.29, mw = W * 0.88, mh = H * 0.52;
  g.fillStyle = "#cfe4f2"; g.fillRect(mx, my, mw, mh);
  const X = (lon: number) => mx + ((lon + 170) / 340) * mw, Y = (lat: number) => my + ((78 - lat) / 140) * mh;
  for (const p of LAND) { g.beginPath(); p.forEach(([lo, la], i) => (i ? g.lineTo(X(lo), Y(la)) : g.moveTo(X(lo), Y(la)))); g.closePath(); g.fillStyle = "#e8dcc0"; g.fill(); g.strokeStyle = "#6a5a4a"; g.lineWidth = W * 0.006; g.stroke(); }
  const n = Math.round(26 * clamp01(k)); let shown = 0;
  for (const s of SPOTS) { if (!LAND.some((p) => pip(s, p))) continue; if (shown >= n) break; shown++;
    g.fillStyle = MAG; g.strokeStyle = "#ffffff"; g.lineWidth = W * 0.007; g.beginPath(); g.arc(X(s[0]), Y(s[1]), W * 0.016, 0, 7); g.fill(); g.stroke(); }
  T(g, "5,000+ STORES", W / 2, H * 0.89, H * 0.07, INKC, SANS, "900", "center", W * 0.86);
};
export const SPOTS_ON_LAND = () => SPOTS.filter((s) => LAND.some((p) => pip(s, p))).length;
/** yearly sales bars rising (k 0..1) */
export const drawSales = (g: CanvasRenderingContext2D, W: number, H: number, k: number) => {
  g.fillStyle = "#fbf8ef"; g.fillRect(0, 0, W, H); g.strokeStyle = INKC; g.lineWidth = W * 0.014; g.strokeRect(W * 0.02, W * 0.02, W - W * 0.04, H - W * 0.04);
  T(g, "SALES EVERY YEAR", W / 2, H * 0.09, H * 0.06, INKC, SANS, "900", "center", W * 0.88); T(g, "BILLIONS", W / 2, H * 0.18, H * 0.075, MAG, SANS, "900");
  const base = H * 0.88, n = 7, bw = W * 0.09; g.strokeStyle = INKC; g.lineWidth = W * 0.01; g.beginPath(); g.moveTo(W * 0.08, base); g.lineTo(W * 0.92, base); g.stroke();
  for (let i = 0; i < n; i++) { const kk = ease((k * (n + 2) - i) / 2), h = H * (0.1 + 0.08 * i) * kk, x = W * 0.12 + i * W * 0.115;
    g.fillStyle = i === n - 1 ? MAG : "#e8a0c0"; g.fillRect(x, base - h, bw, h); g.strokeRect(x, base - h, bw, h); }
  if (k > 0.85) { const a = ease((k - 0.85) / 0.15); g.globalAlpha = a; T(g, "¥¥¥", W * 0.78, H * 0.27, H * 0.07, MAG); g.globalAlpha = 1; }
};
/** the keynote screen: the quote writes on (k1 line one, k2 line two) */
export const drawQuote = (g: CanvasRenderingContext2D, W: number, H: number, k1: number, k2: number) => {
  const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, "#14203a"); gr.addColorStop(1, "#24345a"); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  const L1 = ["“I choose a", "LAZY person", "to do a hard job,"], L2 = ["because a lazy person", "will find an EASY way", "to do it.”"];
  const write = (lines: string[], y0: number, k: number, size: number) => { const tot = lines.join("").length; let c = Math.floor(tot * clamp01(k));
    lines.forEach((s, i) => { const part = s.slice(0, Math.max(0, c)); c -= s.length; if (!part) return; const hi = /LAZY|EASY/.test(s);
      g.font = `900 ${size}px ${SANS}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = hi ? "#ffd23a" : "#ffffff"; g.fillText(part, W / 2, y0 + i * size * 1.18); }); };
  write(L1, H * 0.16, k1, H * 0.085); write(L2, H * 0.58, k2, H * 0.068);
  T(g, "— BILL GATES", W * 0.72, H * 0.92, H * 0.05, "#a8c0e8", SANS, "800");
};
// ---------------- 3D bits ----------------
/** "2" "9" number candles on a cake top (group origin = cake top centre) */
export const makeCandles29 = () => { const g = new THREE.Group();
  ["2", "9"].forEach((d, i) => { const t = ctex(128, 192, (q) => { q.clearRect(0, 0, 128, 192); q.font = `900 190px ${SANS}`; q.textAlign = "center"; q.textBaseline = "middle"; q.lineWidth = 16; q.strokeStyle = "#7a2a4a"; q.strokeText(d, 64, 104); q.fillStyle = "#f070a8"; q.fillText(d, 64, 104); });
    const p = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 0.09), new THREE.MeshLambertMaterial({ map: t, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide })); p.position.set(-0.035 + i * 0.07, 0.05, 0); g.add(p);
    const fl = new THREE.Mesh(new THREE.SphereGeometry(0.009, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2.2, 0.8) })); fl.scale.y = 1.7; fl.position.set(-0.035 + i * 0.07, 0.112, 0); g.add(fl); });
  return g; };
/** a folding display table (top at y = top), w x d, legs */
export const makeTable = (w: number, d: number, top = 0.78, col = "#e8e4dc") => { const g = new THREE.Group(), m = lam({ color: col }), lg = lam({ color: "#5a5a64" });
  g.add(box(w, 0.035, d, m, 0, top - 0.018, 0)); g.add(box(w, 0.12, 0.01, lam({ color: "#c84a3a" }), 0, top - 0.09, d / 2));
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.add(cyl(0.015, 0.015, top - 0.03, lg, x * (w / 2 - 0.06), (top - 0.03) / 2, z * (d / 2 - 0.06), 6)); return sh(g); };
/** a plastic crate (open top) of goods */
export const makeCrate = (seed: number) => { const g = new THREE.Group(); const m = lam({ color: ["#3a6ac8", "#f2c23a", "#4aa86a"][seed % 3] });
  g.add(box(0.5, 0.03, 0.35, m, 0, 0.015, 0), box(0.5, 0.25, 0.02, m, 0, 0.125, 0.165), box(0.5, 0.25, 0.02, m, 0, 0.125, -0.165), box(0.02, 0.25, 0.35, m, 0.24, 0.125, 0), box(0.02, 0.25, 0.35, m, -0.24, 0.125, 0));
  const gs = goodsSpread(0.42, 0.28, 4, "none", seed); gs.position.y = 0.12; g.add(gs); return sh(g); };
// ---------------- 2D (puppet hands, fx cards) ----------------
export const drawPen2D = (g: CanvasRenderingContext2D, x: number, y: number, a = -0.6, s = 1.6) => { g.save(); g.translate(x, y); g.rotate(a); g.scale(s, s); g.lineCap = "round";
  g.strokeStyle = INKC; g.lineWidth = 16; g.beginPath(); g.moveTo(-6, 0); g.lineTo(60, 0); g.stroke(); g.strokeStyle = "#2a2a34"; g.lineWidth = 10; g.beginPath(); g.moveTo(-6, 0); g.lineTo(60, 0); g.stroke();
  g.strokeStyle = RED; g.lineWidth = 10; g.beginPath(); g.moveTo(44, 0); g.lineTo(60, 0); g.stroke(); g.restore(); };
export const drawTag2D = (g: CanvasRenderingContext2D, x: number, y: number, txt = "", s = 1) => { g.save(); g.translate(x - 40 * s, y - 60 * s); g.scale(s * 0.5, s * 0.5); drawTag(g, 160, 240, txt); g.restore(); };
export const drawItem2D = (g: CanvasRenderingContext2D, x: number, y: number, kind: number, s = 1, tag = "¥100") => { g.save(); g.translate(x, y); g.scale(s, s); g.lineWidth = 7; g.strokeStyle = INKC; g.lineJoin = "round";
  const col = ["#d4232a", "#3a6ac8", "#f2c23a", "#4aa86a", "#e070a0"][kind % 5];
  if (kind % 3 === 0) { g.fillStyle = col; g.beginPath(); g.moveTo(-34, -40); g.lineTo(34, -40); g.lineTo(28, 30); g.lineTo(-28, 30); g.closePath(); g.fill(); g.stroke(); g.beginPath(); g.arc(40, -6, 16, -1.4, 1.4); g.stroke(); }
  else if (kind % 3 === 1) { g.fillStyle = col; g.fillRect(-40, -46, 80, 80); g.strokeRect(-40, -46, 80, 80); g.fillStyle = "#fff"; g.fillRect(-26, -30, 52, 30); g.strokeRect(-26, -30, 52, 30); }
  else { g.fillStyle = col; g.beginPath(); g.ellipse(0, -4, 46, 30, 0, 0, 7); g.fill(); g.stroke(); g.fillStyle = "#fff"; g.beginPath(); g.ellipse(0, -14, 30, 10, 0, 0, 7); g.fill(); }
  g.restore();
  g.save(); g.translate(x + 30 * s, y - 70 * s); g.scale(s * 0.32, s * 0.32); drawTag(g, 160, 240, tag); g.restore(); };
export const drawIOU2D = (g: CanvasRenderingContext2D, x: number, y: number, s = 1) => { g.save(); g.translate(x - 55 * s, y - 120 * s); g.scale(s, s); g.fillStyle = "#fbf8ef"; g.strokeStyle = INKC; g.lineWidth = 6; g.fillRect(0, 0, 110, 140); g.strokeRect(0, 0, 110, 140);
  T(g, "借用書", 55, 26, 24, RED, JP, "900"); T(g, "IOU", 55, 58, 28, INKC); T(g, "¥¥¥", 55, 104, 30, RED); g.restore(); };
/** red X slash drawn over a card (k 0..1 draws the two strokes) */
export const fxX = (g: CanvasRenderingContext2D, W: number, H: number, k: number) => { g.strokeStyle = RED; g.lineWidth = W * 0.09; g.lineCap = "round";
  const s1 = clamp01(k * 2), s2 = clamp01(k * 2 - 1); g.beginPath(); g.moveTo(W * 0.15, H * 0.15); g.lineTo(W * (0.15 + 0.7 * s1), H * (0.15 + 0.7 * s1)); g.stroke();
  if (s2 > 0) { g.beginPath(); g.moveTo(W * 0.85, H * 0.15); g.lineTo(W * (0.85 - 0.7 * s2), H * (0.15 + 0.7 * s2)); g.stroke(); } };
export const fxZzz = (g: CanvasRenderingContext2D, W: number, H: number, t: number) => { for (let i = 0; i < 3; i++) { const u = ((t * 0.6 + i / 3) % 1); g.globalAlpha = Math.sin(u * Math.PI);
  T(g, "Z", W * (0.25 + 0.3 * u + 0.1 * i), H * (0.85 - 0.6 * u), H * (0.18 + 0.12 * u), "#ffffff", SANS, "900"); g.lineWidth = 6; g.strokeStyle = INKC; g.font = `900 ${H * (0.18 + 0.12 * u)}px ${SANS}`; g.strokeText("Z", W * (0.25 + 0.3 * u + 0.1 * i), H * (0.85 - 0.6 * u)); } g.globalAlpha = 1; };
export { phong };
