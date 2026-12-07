// Ported from the Lantern Pro engine: templates/lantern-pro/donki-kit/donkikit.ts
// (c) Thys; engine lineage MIT, see packages/renderer/LICENSE and THIRD_PARTY_NOTICES.md. Do not import from the reference folder at runtime.
// Don Quijote short (lantern-pro): shared kit (all original; the brand only as plain words, no logo, no mascot).
//  - handwritten POP cards (an atlas of 16 designs) + one-off hero POPs (write-on), door signs, the plan paper
//  - Batch: merges thousands of goods (boxes, cans, bottles, bags, cartons) into one mesh on one atlas texture
//  - DonkiStore: tonight's store, one long narrow aisle packed floor to ceiling (AISLE_W wide, z +2.6 .. -11), goods
//    stacked on the gondola tops up to the ceiling, POP flags sticking out into the aisle, POP banners hung from the
//    ceiling, fluorescent tubes; REV_AT = the giant revenue POP over the aisle (a Pane, `rev`)
//  - Shop78: the 1978 shop (5 x 6.5 m, ceiling 2.45): setFill("open" | "packed"), setCloset(k) (the STORAGE door opens on
//    a mop and a bucket), setNight(b), hero carton `topBox` (setTop(k): lifted from Yasuda's hand onto TOWER), the
//    treasure bin BIN, the plan paper `plan` on the back wall
import * as THREE from "three";
import { rnd } from "../../engine/paintkit";
import { lam, phong, box, cyl, ctex, Pane, JP, SANS } from "../../engine/pockyprops";
import { T } from "../seven/konbini";

export const POPJ = "'Hiragino Maru Gothic ProN', 'Hiragino Sans', 'Noto Sans JP', sans-serif";
export const POPE = "'Marker Felt', 'Chalkboard SE', 'Noteworthy', 'Comic Sans MS', sans-serif";
export const MINCHO = "'Hiragino Mincho ProN', 'Yu Mincho', 'Noto Serif JP', serif";
export const DYEL = "#ffe12e", DRED = "#e3162b", DINK = "#1d1420", KRAFT = "#c89a62";
type G = CanvasRenderingContext2D;
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

// ---------------- handwriting ----------------
/** text drawn char by char with a little wobble (marker lettering); returns its width. reveal 0..1 clips left to right */
export const hand = (g: G, s: string, cx: number, cy: number, size: number, col: string, font = POPJ, seed = 1, maxW = 0, outline = "", reveal = 1) => {
  g.save(); g.font = `900 ${size}px ${font}`; let fs = size;
  if (maxW) while (g.measureText(s).width > maxW && fs > 8) { fs -= 2; g.font = `900 ${fs}px ${font}`; }
  const chars = [...s], ws = chars.map((c) => g.measureText(c).width), tot = ws.reduce((a, b) => a + b, 0);
  let x = cx - tot / 2; g.textAlign = "left"; g.textBaseline = "middle";
  if (reveal < 1) { g.beginPath(); g.rect(cx - tot / 2 - fs, cy - fs * 1.5, (tot + fs * 2) * reveal, fs * 3); g.clip(); }
  chars.forEach((c, i) => { g.save(); g.translate(x + ws[i] / 2, cy + fs * 0.05 * (rnd(seed + i, 3) - 0.5)); g.rotate(0.09 * (rnd(seed + i, 4) - 0.5));
    if (outline) { g.lineJoin = "round"; g.strokeStyle = outline; g.lineWidth = fs * 0.16; g.strokeText(c, -ws[i] / 2, 0); }
    g.fillStyle = col; g.fillText(c, -ws[i] / 2, 0); g.restore(); x += ws[i]; });
  g.restore(); return tot;
};
const wobRect = (g: G, x: number, y: number, w: number, h: number, col: string, lw: number, seed: number) => {
  g.save(); g.strokeStyle = col; g.lineWidth = lw; g.lineJoin = "round"; g.lineCap = "round"; g.beginPath();
  const P = [[x, y], [x + w, y], [x + w, y + h], [x, y + h]]; const j = lw * 0.5;
  P.forEach(([px, py], i) => { const X = px + j * (rnd(seed, i) - 0.5), Y = py + j * (rnd(seed, i + 9) - 0.5); if (i) g.lineTo(X, Y); else g.moveTo(X, Y); });
  g.closePath(); g.stroke(); g.restore();
};
export const burst = (g: G, cx: number, cy: number, r0: number, r1: number, n: number, col: string, ink = "") => {
  g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * Math.PI * 2, r = i % 2 ? r0 : r1; g.lineTo(cx + r * Math.cos(a), cy + r * Math.sin(a)); } g.closePath();
  g.fillStyle = col; g.fill(); if (ink) { g.strokeStyle = ink; g.lineWidth = r1 * 0.06; g.lineJoin = "round"; g.stroke(); }
};

// ---------------- POP cards ----------------
export const POPS: { j: string; e: string; p: string; bg: string }[] = [
  { j: "激安!", e: "SUPER CHEAP", p: "¥98", bg: DYEL }, { j: "安い!", e: "CHEAP!", p: "¥100", bg: DYEL },
  { j: "特価", e: "SPECIAL PRICE", p: "¥198", bg: "#ffffff" }, { j: "SALE", e: "セール中!", p: "50%OFF", bg: "#ff6a86" },
  { j: "新商品", e: "NEW!", p: "", bg: "#8ae4ff" }, { j: "人気No.1", e: "BEST SELLER", p: "", bg: DYEL },
  { j: "お買い得", e: "BARGAIN", p: "¥299", bg: "#ffb43a" }, { j: "限定!", e: "LIMITED", p: "¥480", bg: "#ffffff" },
  { j: "衝撃価格", e: "WHAT A PRICE", p: "¥49", bg: DYEL }, { j: "まとめ買い", e: "BUY 3!", p: "3コ¥500", bg: "#9cf08a" },
  { j: "ラスト1点", e: "LAST ONE!", p: "", bg: "#ff6a86" }, { j: "おすすめ", e: "TRY ME!", p: "¥150", bg: DYEL },
  { j: "大特価", e: "BIG DEAL", p: "¥980", bg: "#ffffff" }, { j: "超安!", e: "SO CHEAP", p: "¥77", bg: "#ffb43a" },
  { j: "掘り出し物", e: "HIDDEN GEM", p: "", bg: DYEL }, { j: "半額", e: "HALF PRICE", p: "", bg: "#ff6a86" },
];
/** one POP card into the rect (x, y, w, h) */
export const drawPOP = (g: G, x: number, y: number, w: number, h: number, i: number) => {
  const P = POPS[i % POPS.length], s = 100 + i * 7; g.save(); g.translate(x, y);
  g.fillStyle = P.bg; g.fillRect(0, 0, w, h);
  wobRect(g, w * 0.04, h * 0.05, w * 0.92, h * 0.9, P.bg === "#ffffff" ? DRED : DINK, h * 0.035, s);
  const red = P.bg === DRED ? "#ffffff" : DRED, hasP = !!P.p;
  hand(g, P.j, w * (hasP ? 0.44 : 0.5), h * 0.36, h * 0.36, i % 3 === 1 ? DINK : red, POPJ, s, w * (hasP ? 0.78 : 0.86), i % 3 === 1 ? "" : "#ffffff");
  hand(g, P.e, w * (hasP ? 0.34 : 0.5), h * 0.7, h * 0.15, DINK, POPE, s + 20, w * (hasP ? 0.56 : 0.8));
  if (hasP) { burst(g, w * 0.79, h * 0.69, h * 0.17, h * 0.25, 11, i % 2 ? "#ffffff" : DYEL, DRED); hand(g, P.p, w * 0.79, h * 0.69, h * 0.15, DRED, POPE, s + 40, w * 0.3); }
  g.restore();
};
let popAtlas: THREE.CanvasTexture | null = null;
/** 4 x 4 POP designs, each 512 x 384 */
export const popTex = () => popAtlas ?? (popAtlas = (() => { const t = ctex(2048, 1536, (g) => { for (let i = 0; i < 16; i++) drawPOP(g, (i % 4) * 512 + 4, Math.floor(i / 4) * 384 + 4, 504, 376, i); }); t.anisotropy = 8; return t; })());
const popUV = (i: number): [number, number, number, number] => { const c = i % 16, col = c % 4, row = Math.floor(c / 4); return [(col * 512 + 6) / 2048, 1 - (row * 384 + 380) / 1536, (col * 512 + 506) / 2048, 1 - (row * 384 + 6) / 1536]; };

/** the door sign: k 0 = CLOSED 閉店, 1 = OPEN LATE 深夜営業 (the flip happens in the composition) */
export const drawDoorSign = (g: G, W: number, H: number, open: boolean) => {
  g.fillStyle = open ? DYEL : "#f6f2e8"; g.fillRect(0, 0, W, H); wobRect(g, W * 0.05, H * 0.06, W * 0.9, H * 0.88, open ? DRED : DINK, H * 0.05, open ? 7 : 8);
  if (open) { hand(g, "深夜営業", W / 2, H * 0.34, H * 0.28, DRED, POPJ, 3, W * 0.84); hand(g, "OPEN LATE!", W / 2, H * 0.7, H * 0.22, DINK, POPE, 5, W * 0.84); }
  else { hand(g, "閉店", W / 2, H * 0.36, H * 0.3, DINK, POPJ, 4, W * 0.8); hand(g, "CLOSED", W / 2, H * 0.72, H * 0.22, DINK, POPE, 6, W * 0.8); }
};
/** Yasuda's wall paper, hook B */
export const drawPlan = (g: G, W: number, H: number) => {
  g.fillStyle = "#fbf6e6"; g.fillRect(0, 0, W, H); for (let i = 0; i < 9; i++) { g.fillStyle = "rgba(120,140,200,0.25)"; g.fillRect(W * 0.05, H * (0.27 + i * 0.08), W * 0.9, 2); }
  g.fillStyle = DRED; g.beginPath(); g.arc(W * 0.5, H * 0.035, W * 0.025, 0, 7); g.fill();
  hand(g, "THE PLAN", W / 2, H * 0.13, H * 0.1, DRED, POPE, 11, W * 0.86);
  const L = ["1. STACK IT TO", "   THE CEILING", "2. SIGNS ON", "   EVERYTHING", "3. MAKE IT A", "   TREASURE HUNT"];
  L.forEach((s, i) => { g.save(); g.font = `900 ${H * 0.068}px ${POPE}`; g.fillStyle = DINK; g.textAlign = "left"; g.textBaseline = "middle"; g.fillText(s, W * 0.09, H * (0.3 + i * 0.105)); g.restore(); });
  g.strokeStyle = DRED; g.lineWidth = H * 0.012; g.beginPath(); g.ellipse(W * 0.5, H * 0.13, W * 0.4, H * 0.07, -0.03, 0, 7); g.stroke();
};
/** the hero POP written on the desk: era "78" 安い! CHEAP! / "now" the revenue card; k = write-on 0..1 */
export const drawHeroPOP = (g: G, W: number, H: number, era: "78" | "now", k: number) => {
  g.fillStyle = DYEL; g.fillRect(0, 0, W, H);
  if (era === "78") {
    hand(g, "安い!", W * 0.5, H * 0.42, H * 0.46, DRED, POPJ, 31, W * 0.9, "", clamp01(k / 0.72));
    hand(g, "CHEAP!", W * 0.5, H * 0.8, H * 0.18, DINK, POPE, 33, W * 0.7, "", clamp01((k - 0.72) / 0.28));
  } else {
    hand(g, "年商", W * 0.5, H * 0.16, H * 0.14, DINK, POPJ, 41, W * 0.5, "", clamp01(k / 0.15));
    hand(g, "2兆円!", W * 0.5, H * 0.42, H * 0.32, DRED, POPJ, 43, W * 0.92, "", clamp01((k - 0.15) / 0.45));
    hand(g, "¥2,000,000,000,000+", W * 0.5, H * 0.68, H * 0.1, DINK, POPE, 45, W * 0.9, "", clamp01((k - 0.6) / 0.25));
    hand(g, "A YEAR", W * 0.5, H * 0.86, H * 0.11, DRED, POPE, 47, W * 0.6, "", clamp01((k - 0.85) / 0.15));
  }
};
/** where the marker tip is while writing (canvas 0..1 coords) for k */
export const heroTip = (era: "78" | "now", k: number): [number, number] => {
  const seg = era === "78" ? [[0, 0.72, 0.1, 0.9, 0.42], [0.72, 1, 0.3, 0.7, 0.8]] : [[0, 0.15, 0.4, 0.6, 0.16], [0.15, 0.6, 0.06, 0.94, 0.42], [0.6, 0.85, 0.08, 0.92, 0.68], [0.85, 1, 0.35, 0.65, 0.86]];
  for (const [a, b, x0, x1, y] of seg) if (k <= b) { const u = clamp01((k - a) / (b - a)); return [x0 + (x1 - x0) * u, y + 0.05 * Math.sin(u * 40)]; }
  return [0.7, 0.86];
};

// ---------------- goods atlas ----------------
const PAL = ["#e8423a", "#2a6ad8", "#f4c21a", "#2aa86a", "#ff7ab4", "#8a4ad8", "#ff8a1a", "#1ab8c8", "#f4f0e6", "#2a2a36", "#c8e83a", "#d82a6a"];
const WORDS = ["おかし", "ラーメン", "カレー", "シャンプー", "洗剤", "ジュース", "チップス", "コーヒー", "ヌードル", "せんべい", "ソース", "お茶", "グミ", "パスタ", "石けん", "マスク"];
const CART = ["みかん", "せっけん", "缶詰", "毛布", "TV", "われもの", "タオル", "電池", "なべ", "くつ", "おもちゃ", "雑貨", "時計", "傘", "FRAGILE", "日用品"];
let goodsAtlas: THREE.CanvasTexture | null = null;
/** 8 x 8 cells of 256: 0-47 packages, 48-63 cartons; the bottom 14 % of each cell is the plain side colour */
export const goodsTex = () => goodsAtlas ?? (goodsAtlas = (() => { const t = ctex(2048, 2048, (g) => {
  for (let c = 0; c < 64; c++) { const x = (c % 8) * 256, y = Math.floor(c / 8) * 256; g.save(); g.translate(x, y);
    if (c < 48) { const bg = PAL[c % PAL.length], fg = PAL[(c * 5 + 3) % PAL.length], txt = bg === "#f4f0e6" || bg === "#f4c21a" || bg === "#c8e83a" ? DINK : "#ffffff";
      g.fillStyle = bg; g.fillRect(0, 0, 256, 256);
      const k = c % 4;
      if (k === 0) { g.fillStyle = fg; g.fillRect(0, 150, 256, 40); g.beginPath(); g.arc(128, 96, 52, 0, 7); g.fillStyle = "#ffffff"; g.fill(); g.beginPath(); g.arc(128, 96, 38, 0, 7); g.fillStyle = fg; g.fill(); }
      else if (k === 1) { g.fillStyle = fg; g.beginPath(); g.moveTo(0, 60); g.lineTo(256, 20); g.lineTo(256, 110); g.lineTo(0, 150); g.fill(); burst(g, 190, 175, 22, 34, 9, DYEL, DRED); }
      else if (k === 2) { g.fillStyle = "#ffffff"; g.fillRect(20, 30, 216, 120); g.fillStyle = fg; g.fillRect(36, 46, 184, 88); g.fillStyle = "#ffffff"; g.font = `900 46px ${SANS}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(["NEW", "BIG", "MAX", "XL", "2X", "PRO"][c % 6], 128, 90); }
      else { for (let i = 0; i < 5; i++) { g.fillStyle = i % 2 ? fg : "rgba(255,255,255,0.85)"; g.fillRect(0, 20 + i * 30, 256, 15); } g.beginPath(); g.ellipse(128, 120, 60, 40, 0, 0, 7); g.fillStyle = "#ffffff"; g.fill(); }
      g.font = `900 34px ${JP}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = txt; g.fillText(WORDS[c % WORDS.length], 128, k === 0 ? 172 : 200, 230);
      g.fillStyle = bg; g.fillRect(0, 220, 256, 36); g.fillStyle = "rgba(0,0,0,0.12)"; g.fillRect(0, 220, 256, 36);
    } else { const i = c - 48; g.fillStyle = KRAFT; g.fillRect(0, 0, 256, 256); for (let n = 0; n < 200; n++) { g.fillStyle = `rgba(90,60,30,${0.05 + 0.08 * rnd(n + c * 3, 1)})`; g.fillRect(256 * rnd(n, c), 220 * rnd(n + 7, c), 3, 1 + 3 * rnd(n, 2)); }
      g.fillStyle = "#d8b47e"; g.fillRect(108, 0, 40, 220);
      g.font = `900 ${CART[i].length > 4 ? 36 : 54}px ${CART[i] === "TV" || CART[i] === "FRAGILE" ? SANS : JP}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = i % 3 ? "#3a2a1e" : "#b8232a"; g.fillText(CART[i], 128, 120, 230);
      if (i % 4 === 0) { g.strokeStyle = "#3a2a1e"; g.lineWidth = 6; for (const ax of [60, 196]) { g.beginPath(); g.moveTo(ax, 70); g.lineTo(ax, 40); g.moveTo(ax - 12, 54); g.lineTo(ax, 40); g.lineTo(ax + 12, 54); g.stroke(); } }
      g.fillStyle = "#b88a52"; g.fillRect(0, 220, 256, 36); }
    g.restore(); }
}); t.anisotropy = 8; return t; })());
const cellMain = (c: number, u: number, v: number): [number, number] => { const col = c % 8, row = Math.floor(c / 8); const x0 = col * 256 + 3, x1 = col * 256 + 253, yT = row * 256 + 3, yB = row * 256 + 218;
  return [(x0 + (x1 - x0) * u) / 2048, 1 - (yB - (yB - yT) * v) / 2048]; };
const cellSide = (c: number, u: number, v: number): [number, number] => { const col = c % 8, row = Math.floor(c / 8); return [(col * 256 + 30 + 196 * u) / 2048, 1 - (row * 256 + 226 + 24 * (1 - v)) / 2048]; };

// ---------------- Batch: merge many goods into one mesh ----------------
type Pre = { p: Float32Array; n: Float32Array; uv: Float32Array; face: Int8Array };
const pre = (geo: THREE.BufferGeometry): Pre => { const g = geo.toNonIndexed(); const N = g.attributes.position.count, face = new Int8Array(N);
  for (const gr of g.groups) for (let i = gr.start; i < gr.start + gr.count && i < N; i++) face[i] = gr.materialIndex ?? 0;
  return { p: g.attributes.position.array as Float32Array, n: g.attributes.normal.array as Float32Array, uv: g.attributes.uv.array as Float32Array, face }; };
const BOX = pre(new THREE.BoxGeometry(1, 1, 1)), CYL = pre(new THREE.CylinderGeometry(0.5, 0.5, 1, 14)), BOT = pre(new THREE.CylinderGeometry(0.32, 0.5, 1, 12)), PLN = pre(new THREE.PlaneGeometry(1, 1));
const M4 = new THREE.Matrix4(), M3 = new THREE.Matrix3(), V = new THREE.Vector3(), Q = new THREE.Quaternion(), S3 = new THREE.Vector3(), E = new THREE.Euler();
export class Batch {
  P: number[] = []; N: number[] = []; U: number[] = [];
  private put(src: Pre, m: THREE.Matrix4, uvf: (face: number, u: number, v: number) => [number, number]) {
    M3.getNormalMatrix(m); const cnt = src.face.length;
    for (let i = 0; i < cnt; i++) { V.set(src.p[i * 3], src.p[i * 3 + 1], src.p[i * 3 + 2]).applyMatrix4(m); this.P.push(V.x, V.y, V.z);
      V.set(src.n[i * 3], src.n[i * 3 + 1], src.n[i * 3 + 2]).applyMatrix3(M3).normalize(); this.N.push(V.x, V.y, V.z);
      const [a, b] = uvf(src.face[i], src.uv[i * 2], src.uv[i * 2 + 1]); this.U.push(a, b); }
  }
  static mat(base: THREE.Matrix4, x: number, y: number, z: number, sx: number, sy: number, sz: number, rx = 0, ry = 0, rz = 0) {
    return M4.compose(V.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S3.set(sx, sy, sz)).premultiply(base).clone();
  }
  /** a box w x h x d standing on (x, y, z) in base's frame; its +z face shows cell c */
  box(base: THREE.Matrix4, c: number, x: number, y: number, z: number, w: number, h: number, d: number, ry = 0, rz = 0) {
    this.put(BOX, Batch.mat(base, x, y + h / 2, z, w, h, d, 0, ry, rz), (f, u, v) => (f === 4 ? cellMain(c, u, v) : cellSide(c, u, v)));
  }
  can(base: THREE.Matrix4, c: number, x: number, y: number, z: number, r: number, h: number, bottle = false) {
    this.put(bottle ? BOT : CYL, Batch.mat(base, x, y + h / 2, z, r * 2, h, r * 2, 0, Math.PI, 0), (f, u, v) => (f === 0 ? cellMain(c, u, v) : cellSide(c, u, v)));
  }
  /** a hanging/standing bag: a thin box so it reads solid (pillow-ish) */
  bag(base: THREE.Matrix4, c: number, x: number, y: number, z: number, w: number, h: number, rx = 0, rz = 0) {
    this.put(BOX, Batch.mat(base, x, y, z, w, h, 0.035, rx, 0, rz), (f, u, v) => (f === 4 || f === 5 ? cellMain(c, u, v) : cellSide(c, u, v)));
  }
  /** a flat card (POP atlas uv rect) */
  quad(base: THREE.Matrix4, r: [number, number, number, number], x: number, y: number, z: number, w: number, h: number, ry = 0, rz = 0) {
    this.put(PLN, Batch.mat(base, x, y, z, w, h, 1, 0, ry, rz), (_f, u, v) => [r[0] + (r[2] - r[0]) * u, r[1] + (r[3] - r[1]) * v]);
  }
  build(mat: THREE.Material) { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(this.P, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(this.N, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(this.U, 2)); g.computeBoundingSphere(); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.frustumCulled = false; return m; }
}
export const goodsMat = () => new THREE.MeshLambertMaterial({ map: goodsTex() });
export const popMat = () => new THREE.MeshLambertMaterial({ map: popTex(), side: THREE.DoubleSide, emissive: new THREE.Color(0.22, 0.22, 0.2), emissiveMap: popTex() });
export const popRect = popUV;
export const frameAt = (x: number, y: number, z: number, ry: number) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(1, 1, 1));

/** goods packed along one shelf (local x from -L/2 .. L/2, front edge at z = 0 facing +z, items sit on y) */
export const packShelf = (b: Batch, base: THREE.Matrix4, L: number, y: number, depth: number, maxH: number, seed: number, dense = 1) => {
  let x = -L / 2 + 0.01, i = 0;
  while (x < L / 2 - 0.06) {
    const s = seed * 131 + i++, kind = Math.floor(rnd(s, 1) * 10), c = Math.floor(rnd(s, 2) * 48);
    if (kind < 5) { const w = 0.08 + 0.13 * rnd(s, 3), h = Math.min(maxH, 0.1 + 0.22 * rnd(s, 4)), d = Math.min(depth, 0.12 + 0.14 * rnd(s, 5));
      const n = 1 + Math.floor(rnd(s, 6) * 2.2 * dense); for (let k = 0; k < n && (k + 1) * h <= maxH + 0.01; k++) b.box(base, c, x + w / 2, y + k * h, -d / 2 - 0.005, w, h, d, 0.08 * (rnd(s, 7 + k) - 0.5));
      x += w + 0.006; }
    else if (kind < 7) { const r = 0.032 + 0.018 * rnd(s, 3), h = Math.min(maxH, 0.1 + 0.05 * rnd(s, 4)); const n = 1 + Math.floor(rnd(s, 6) * 2 * dense);
      for (let k = 0; k < n && (k + 1) * h <= maxH + 0.01; k++) { b.can(base, c, x + r, y + k * h, -r - 0.01, r, h); b.can(base, c, x + r, y + k * h, -3 * r - 0.02, r, h); } x += 2 * r + 0.006; }
    else if (kind < 9) { const r = 0.03 + 0.014 * rnd(s, 3), h = Math.min(maxH, 0.2 + 0.1 * rnd(s, 4)); b.can(base, c, x + r, y, -r - 0.01, r, h, true); x += 2 * r + 0.008; }
    else { const w = 0.16 + 0.06 * rnd(s, 3), h = Math.min(maxH, 0.2 + 0.08 * rnd(s, 4)); b.bag(base, c, x + w / 2, y + h / 2, -0.05, w, h, -0.12, 0.06 * (rnd(s, 5) - 0.5)); x += w * 0.8; }
  }
};
/** a jumble of cartons stacked from y0 up to y1 (local x -L/2..L/2, front at z 0) */
export const stackCartons = (b: Batch, base: THREE.Matrix4, L: number, y0: number, y1: number, depth: number, seed: number, mixGoods = 0.3) => {
  let x = -L / 2, i = 0;
  while (x < L / 2 - 0.1) { const s = seed * 97 + i++, w = Math.min(L / 2 - x, 0.3 + 0.25 * rnd(s, 1)); let y = y0, k = 0;
    while (y < y1 - 0.06) { const ss = s * 13 + k++, h = Math.min(y1 - y, 0.22 + 0.2 * rnd(ss, 2)), d = Math.min(depth, 0.3 + 0.2 * rnd(ss, 3)), good = rnd(ss, 4) < mixGoods;
      b.box(base, good ? Math.floor(rnd(ss, 5) * 48) : 48 + Math.floor(rnd(ss, 5) * 16), x + w / 2 + 0.02 * (rnd(ss, 6) - 0.5), y, -d / 2 - 0.01 * rnd(ss, 7), w * 0.97, h * 0.98, d, 0.1 * (rnd(ss, 8) - 0.5)); y += h; }
    x += w; }
};

// ================= tonight's store =================
export const AISLE_W = 1.36, S_CEIL = 3.0, AISLE_Z0 = 2.6, AISLE_Z1 = -11.2;
export const REV_AT: [number, number, number] = [0, 2.3, -5.2];
export const LOST_AT: [number, number, number] = [-0.15, 0, -2.9];       // the lost shopper (LOOP0)
export const CLERK_AT: [number, number, number] = [0.42, 0.62, -0.9];    // the sly clerk on his stepladder (feet on the top step)
export const TOWER_NOW: [number, number, number] = [-AISLE_W / 2, 2.25, -1.0];
export class DonkiStore {
  root = new THREE.Group(); sun: THREE.DirectionalLight; rev: Pane;
  constructor() {
    const R = this.root, hw = AISLE_W / 2, L = AISLE_Z0 - AISLE_Z1, zc = (AISLE_Z0 + AISLE_Z1) / 2;
    // floor (glossy tile), ceiling (dark), tubes
    const flT = ctex(256, 256, (g) => { g.fillStyle = "#e8e6e0"; g.fillRect(0, 0, 256, 256); g.strokeStyle = "#c8c6c0"; g.lineWidth = 3; g.strokeRect(0, 0, 128, 128); g.strokeRect(128, 128, 128, 128); g.strokeRect(128, 0, 128, 128); g.strokeRect(0, 128, 128, 128); }, [10, 30]);
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(20, 40), phong({ map: flT, specular: "#ffffff", shininess: 60 })); fl.rotation.x = -Math.PI / 2; fl.position.z = -6; fl.receiveShadow = true; R.add(fl);
    const ce = new THREE.Mesh(new THREE.PlaneGeometry(20, 40), lam({ color: "#2e2c36" })); ce.rotation.x = Math.PI / 2; ce.position.set(0, S_CEIL, -6); R.add(ce);
    const tube = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.3, 2.3, 2.2) });
    for (let z = AISLE_Z0 + 1.4; z > AISLE_Z1 - 1; z -= 1.5) { R.add(box(0.07, 0.04, 1.2, tube, -0.18, S_CEIL - 0.04, z), box(0.07, 0.04, 1.2, tube, 0.18, S_CEIL - 0.04, z)); }
    for (const x of [-2.2, 2.2]) for (let z = AISLE_Z0 + 2; z > AISLE_Z0 - 1; z -= 1.5) R.add(box(0.07, 0.04, 1.2, tube, x, S_CEIL - 0.04, z));
    // the gondolas: grey frame, shelf planks every 0.38 m, yellow price strips
    const metal = lam({ color: "#b8bcc4" }), strip = lam({ color: "#ffe12e", emissive: new THREE.Color(0.25, 0.22, 0.05) });
    const G = new Batch(), PB = new Batch();
    const shelfY = [0.12, 0.5, 0.88, 1.26, 1.64, 2.02];
    for (const s of [-1, 1]) {
      const xf = s * hw, base = frameAt(xf, 0, zc, s < 0 ? Math.PI / 2 : -Math.PI / 2);   // local +z = into the aisle
      R.add(box(0.04, 2.26, L, metal, s * (hw + 0.6), 1.13, zc), box(0.6, 0.1, L, lam({ color: "#5a5c64" }), s * (hw + 0.3), 0.05, zc));
      shelfY.forEach((y, k) => { R.add(box(0.06, 0.03, L, metal, xf - s * 0.02, y - 0.015, zc), box(0.012, 0.04, L, strip, xf - s * 0.05, y - 0.03, zc));
        packShelf(G, base, L - 0.05, y, 0.55, k === shelfY.length - 1 ? 0.22 : 0.34, 10 + k * 7 + (s > 0 ? 50 : 0), 1.2); });
      // on top: cartons + bags to the ceiling, overhanging the aisle a little
      stackCartons(G, Batch.mat(base, 0, 0, 0.06, 1, 1, 1), L - 0.1, 2.25, S_CEIL - 0.02, 0.62, 300 + (s > 0 ? 9 : 0), 0.45);
      // clip strips of hanging bags in front of the shelves
      for (let z = AISLE_Z0 - 0.7, i = 0; z > AISLE_Z1 + 0.5; z -= 1.35 + 0.7 * rnd(i, 3 + s), i++) {
        const lz = (s < 0 ? -1 : 1) * (z - zc);
        for (let k = 0; k < 4; k++) G.bag(base, Math.floor(rnd(i * 7 + k, 4 + s) * 48), lz, 1.95 - k * 0.27, 0.07 + 0.02 * k, 0.15, 0.22, 0.1, 0.05 * (rnd(i + k, 9) - 0.5));
      }
      // POP flags sticking out into the aisle (they face down the aisle, both sides)
      for (let z = AISLE_Z0 - 0.4, i = 0; z > AISLE_Z1 + 0.4; z -= 0.55 + 0.6 * rnd(i, 5 + s), i++) {
        const y = 0.5 + 1.75 * rnd(i, 6 + s), w = 0.24 + 0.1 * rnd(i, 7), h = w * 0.75;
        PB.quad(new THREE.Matrix4(), popUV(i * 3 + (s > 0 ? 7 : 0)), xf - s * (w / 2 + 0.03), y, z, w, h, 0, 0.12 * (rnd(i, 8) - 0.5));
      }
      // POP cards stuck flat on the stacked cartons up top
      for (let z = AISLE_Z0 - 0.5, i = 0; z > AISLE_Z1 + 0.5; z -= 0.8 + 0.5 * rnd(i, 11 + s), i++)
        PB.quad(new THREE.Matrix4(), popUV(i * 5 + 2), xf - s * 0.1, 2.4 + 0.35 * rnd(i, 12), z, 0.34, 0.26, s < 0 ? Math.PI / 2 : -Math.PI / 2, 0.15 * (rnd(i, 13) - 0.5));
    }
    // the end wall closing the aisle (a packed wall facing +z) + the aisle-head endcaps
    const endB = frameAt(0, 0, AISLE_Z1 - 0.3, 0);
    R.add(box(4, 2.3, 0.04, metal, 0, 1.15, AISLE_Z1 - 0.9));
    shelfY.forEach((y, k) => { R.add(box(4, 0.03, 0.56, metal, 0, y - 0.015, AISLE_Z1 - 0.6)); packShelf(G, endB, 3.9, y, 0.5, 0.34, 600 + k * 3, 1.2); });
    stackCartons(G, endB, 3.9, 2.25, S_CEIL - 0.02, 0.6, 640, 0.5);
    for (const s of [-1, 1]) { const ex = s * (hw + 0.31), cap = frameAt(ex, 0, AISLE_Z0 + 0.02, 0);
      shelfY.forEach((y, k) => { R.add(box(0.62, 0.03, 0.4, metal, ex, y - 0.015, AISLE_Z0 - 0.2)); packShelf(G, cap, 0.6, y, 0.38, 0.34, 700 + k * 5 + (s > 0 ? 40 : 0), 1.3); });
      stackCartons(G, cap, 0.62, 2.25, S_CEIL - 0.02, 0.4, 760 + (s > 0 ? 5 : 0), 0.5);
      // the next aisles' endcaps further out (seen in wide shots)
      for (const k2 of [1, 2]) { const ox = s * (hw + 0.62 + k2 * 1.6 - 0.8), cap2 = frameAt(ox, 0, AISLE_Z0 + 0.02, 0); R.add(box(1.2, 2.26, 0.04, metal, ox, 1.13, AISLE_Z0 - 0.56));
        shelfY.forEach((y, k) => packShelf(G, cap2, 1.15, y, 0.5, 0.34, 800 + k * 5 + k2 * 31 + (s > 0 ? 70 : 0), 1.3)); stackCartons(G, cap2, 1.2, 2.25, S_CEIL - 0.02, 0.5, 880 + k2 + (s > 0 ? 5 : 0), 0.5);
        PB.quad(new THREE.Matrix4(), popUV(k2 * 5 + (s > 0 ? 3 : 8)), ox, 1.9, AISLE_Z0 + 0.06, 0.5, 0.38, 0, 0.06 * s); }
      PB.quad(new THREE.Matrix4(), popUV(s > 0 ? 9 : 1), ex, 1.75, AISLE_Z0 + 0.05, 0.5, 0.38, 0, -0.05 * s);
    }
    // POP banners hung from the ceiling down the aisle (high, so faces stay clear)
    for (let z = AISLE_Z0 - 1.2, i = 0; z > AISLE_Z1 + 1; z -= 1.7, i++) {
      if (Math.abs(z - REV_AT[2]) < 1.0) continue;
      const w = 0.6 + 0.15 * rnd(i, 21); PB.quad(new THREE.Matrix4(), popUV(i * 7 + 4), 0.25 * (rnd(i, 22) - 0.5), S_CEIL - 0.18 - w * 0.375, z, w, w * 0.75, 0, 0.06 * (rnd(i, 23) - 0.5));
      R.add(box(0.006, 0.12, 0.006, lam({ color: "#3a3a40" }), 0, S_CEIL - 0.06, z));
    }
    R.add(G.build(goodsMat()), PB.build(popMat()));
    // the clerk's stepladder (A-frame, top step at 0.6)
    { const lm = lam({ color: "#d8dce4" }), [lx, , lz] = CLERK_AT; const lad = new THREE.Group(); lad.position.set(lx, 0, lz); R.add(lad);
      for (const s of [-1, 1]) for (const fz of [-1, 1]) { const leg = box(0.04, 0.68, 0.03, lm, s * 0.2, 0.32, fz * 0.17); leg.rotation.x = fz * 0.32; lad.add(leg); }
      for (const [y, d] of [[0.2, 0.36], [0.4, 0.26]] as [number, number][]) lad.add(box(0.44, 0.03, 0.09, lm, 0, y, d / 2 - 0.02));
      lad.add(box(0.46, 0.04, 0.3, lam({ color: "#e8423a" }), 0, 0.62, 0)); }
    // the giant revenue POP (written on the desk; here it hangs over the aisle)
    this.rev = new Pane(1.2, 0.9, 1100, 1.05, true); this.rev.mesh.position.set(...REV_AT); this.rev.set("r", (g, W, H) => drawHeroPOP(g, W, H, "now", 1)); this.rev.mesh.visible = false; R.add(this.rev.mesh);
    if (false) R.add(box(0.006, S_CEIL - REV_AT[1] - 0.45, 0.006, lam({ color: "#3a3a40" }), -0.4, (S_CEIL + REV_AT[1] + 0.45) / 2, REV_AT[2] - 0.01), box(0.006, S_CEIL - REV_AT[1] - 0.45, 0.006, lam({ color: "#3a3a40" }), 0.4, (S_CEIL + REV_AT[1] + 0.45) / 2, REV_AT[2] - 0.01));
    // light: bright fluorescent
    R.add(new THREE.HemisphereLight("#f4f6ff", "#b8b4a8", 1.55), new THREE.AmbientLight("#ffffff", 0.25));
    for (let z = AISLE_Z0 + 1; z > AISLE_Z1; z -= 3) { const p = new THREE.PointLight("#f4f8ff", 6, 6, 1.4); p.position.set(0, S_CEIL - 0.2, z); R.add(p); }
    this.sun = new THREE.DirectionalLight("#ffffff", 0.9); this.sun.position.set(2, 8, 6); this.sun.target.position.set(0, 1, -2); R.add(this.sun, this.sun.target);
  }
  update(t: number) { void t; }
}

// ================= the 1978 shop (Dorobo Ichiba) =================
export const SH_CEIL = 2.6, SH_X = 3.3, SH_Z0 = 4.0, SH_Z1 = -4.5;
const ISL_Z = -1.1, ISL_L = 3.4;   // the island down the middle: x +-0.45, z -2.8 .. 0.6
// Yasuda's stacking beat: he stands on a long low platform (STOOL_H) facing the camera of the stacking shots, holds a
// carton at his chest (CARRY: offset from his feet), shuffles along the platform from YAS_P0 to YAS_P1 (screen-left)
// carrying it, sets it on top of the stack TOWER (top TOWER_TOP, so the carried carton lands exactly there), steps back.
export const STOOL_H = 0.45, PLAT_RY = 0.333;
export const YAS_P0: [number, number, number] = [-1.8, STOOL_H, -0.77], YAS_P1: [number, number, number] = [-2.274, STOOL_H, -0.609];
export const CARRY: [number, number, number] = [0.111, 0.95, 0.321];
export const TOWER: [number, number, number] = [YAS_P1[0] + CARRY[0], 0, YAS_P1[2] + CARRY[2]];   // the stack's column centre
export const TOWER_TOP = STOOL_H + CARRY[1] - 0.17;
export const YAS_STACK: [number, number, number] = [YAS_P0[0], 0, YAS_P0[2]];
export const BIN: [number, number, number] = [1.6, 0, 0.6];             // the treasure bin (top y BIN_Y)
export const BIN_Y = 0.78;
export const CLOSET: [number, number, number] = [-2.3, 0, SH_Z1];     // the STORAGE door (centre, on the back wall)
export const PLAN_AT: [number, number, number] = [-0.6, 1.5, SH_Z1 + 0.03];
export const DOOR78: [number, number, number] = [0, 0, SH_Z0];         // the glass door (front wall, centre)
export class Shop78 {
  root = new THREE.Group(); sun: THREE.DirectionalLight; plan: Pane; topBox: THREE.Mesh; door: THREE.Group; closetDoor: THREE.Group;
  private open = new THREE.Group(); private packed = new THREE.Group(); private outDay: THREE.Mesh; private outNight: THREE.Mesh; private warm: THREE.PointLight; private hemi: THREE.HemisphereLight;
  constructor() {
    const R = this.root, W = SH_X * 2, D = SH_Z0 - SH_Z1, zc = (SH_Z0 + SH_Z1) / 2;
    const flT = ctex(256, 256, (g) => { g.fillStyle = "#8a8478"; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 900; i++) { g.fillStyle = rnd(i, 1) > 0.5 ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.08)"; g.fillRect(256 * rnd(i, 2), 256 * rnd(i, 3), 3, 3); } g.strokeStyle = "rgba(0,0,0,0.18)"; g.lineWidth = 2; g.strokeRect(0, 0, 256, 256); }, [6, 8]);
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(W + 1, D + 1), lam({ map: flT })); fl.rotation.x = -Math.PI / 2; fl.position.z = zc; fl.receiveShadow = true; R.add(fl);
    const wallM = lam({ color: "#e4d8be" });
    R.add(box(W, SH_CEIL, 0.1, wallM, 0, SH_CEIL / 2, SH_Z1 - 0.05));
    for (const s of [-1, 1]) R.add(box(0.1, SH_CEIL, D, wallM, s * (SH_X + 0.05), SH_CEIL / 2, zc));
    R.add(box(W + 0.2, 0.08, D + 0.2, lam({ color: "#d8ccb0" }), 0, SH_CEIL + 0.04, zc));
    // front wall: posts, glass door, windows (outside: a day street / a night street)
    const frameM = lam({ color: "#4a3a2a" });
    R.add(box(W, 0.3, 0.1, frameM, 0, SH_CEIL - 0.15, SH_Z0), box(W, 0.5, 0.1, frameM, 0, 0.25, SH_Z0));
    for (const x of [-SH_X, -0.75, 0.75, SH_X]) R.add(box(0.1, SH_CEIL, 0.12, frameM, x, SH_CEIL / 2, SH_Z0));
    const dayT = ctex(1024, 320, (g) => { const gr = g.createLinearGradient(0, 0, 0, 320); gr.addColorStop(0, "#a8d0ee"); gr.addColorStop(0.5, "#e4f0f8"); gr.addColorStop(0.51, "#8a8680"); gr.addColorStop(1, "#6a6660"); g.fillStyle = gr; g.fillRect(0, 0, 1024, 320);
      for (let i = 0; i < 8; i++) { g.fillStyle = ["#d8c4a4", "#c8bcae", "#e4d4b4", "#bcae9c"][i % 4]; g.fillRect(i * 132 - 10, 30 + 30 * rnd(i, 4), 124, 140); g.fillStyle = "#4a3a2a"; g.fillRect(i * 132 - 10, 24 + 30 * rnd(i, 4), 124, 12); } });
    const nightT = ctex(1024, 320, (g) => { const gr = g.createLinearGradient(0, 0, 0, 320); gr.addColorStop(0, "#0a0c22"); gr.addColorStop(0.5, "#1c1a34"); gr.addColorStop(0.51, "#24222e"); gr.addColorStop(1, "#1a1a22"); g.fillStyle = gr; g.fillRect(0, 0, 1024, 320);
      for (let i = 0; i < 8; i++) { g.fillStyle = "#1e1e2c"; g.fillRect(i * 132 - 10, 30 + 30 * rnd(i, 4), 124, 140); if (rnd(i, 5) > 0.6) { g.fillStyle = "#ffd890"; g.fillRect(i * 132 + 30, 60 + 30 * rnd(i, 4), 30, 24); } }
      g.fillStyle = "#ffe8b0"; g.beginPath(); g.arc(860, 120, 10, 0, 7); g.fill(); });
    this.outDay = new THREE.Mesh(new THREE.PlaneGeometry(11, 3.0), new THREE.MeshBasicMaterial({ map: dayT, color: new THREE.Color(1.12, 1.12, 1.12) })); this.outDay.rotation.y = Math.PI; this.outDay.position.set(0, 1.3, SH_Z0 + 1.6); R.add(this.outDay);
    this.outNight = new THREE.Mesh(new THREE.PlaneGeometry(11, 3.0), new THREE.MeshBasicMaterial({ map: nightT })); this.outNight.rotation.y = Math.PI; this.outNight.position.set(0, 1.3, SH_Z0 + 1.6); R.add(this.outNight);
    // the glass doors: the left panel is fixed, the right one slides over it (setDoor)
    const glassM = phong({ color: "#e8f4ff", transparent: true, opacity: 0.16, specular: "#ffffff", shininess: 140, depthWrite: false });
    const panel = (gp: THREE.Group, x0: number) => { gp.add(box(0.05, 1.95, 0.05, frameM, x0 + 0.025, 1.48, 0), box(0.05, 1.95, 0.05, frameM, x0 + 0.725, 1.48, 0), box(0.75, 0.06, 0.05, frameM, x0 + 0.375, 2.43, 0), box(0.75, 0.06, 0.05, frameM, x0 + 0.375, 0.53, 0));
      const gl = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 1.86), glassM); gl.position.set(x0 + 0.375, 1.48, 0); gp.add(gl); };
    const fixed = new THREE.Group(); fixed.position.set(0, 0, SH_Z0 - 0.02); R.add(fixed); panel(fixed, -0.75);
    this.door = new THREE.Group(); this.door.position.set(0, 0, SH_Z0 - 0.08); R.add(this.door); panel(this.door, 0);
    // windows: posters stuck on the glass
    const PB = new Batch();
    for (const s of [-1, 1]) for (let k = 0; k < 4; k++) PB.quad(new THREE.Matrix4(), popUV(k * 4 + (s > 0 ? 1 : 3)), s * (1.3 + k * 0.5), 1.25 + 0.45 * (k % 2), SH_Z0 - 0.07, 0.36, 0.27, Math.PI, 0.1 * (rnd(k, s + 3) - 0.5));
    // wooden wall shelves (left, right, back right behind the counter)
    const wood = lam({ color: "#7a5434" }), GO = new Batch(), GP = new Batch(), PP = new Batch();
    const sy = [0.1, 0.52, 0.94, 1.36, 1.78];
    for (const s of [-1, 1]) { const len = D - 0.9, base = frameAt(s * (SH_X - 0.42), 0, zc - 0.25, s < 0 ? Math.PI / 2 : -Math.PI / 2);
      R.add(box(0.03, 2.2, len, wood, s * (SH_X - 0.02), 1.1, zc - 0.25));
      sy.forEach((y, k) => { R.add(box(0.42, 0.03, len, wood, s * (SH_X - 0.23), y - 0.015, zc - 0.25)); packShelf(GO, base, len - 0.1, y, 0.38, 0.32, 40 + k * 9 + (s > 0 ? 30 : 0), 0.55); packShelf(GP, base, len - 0.1, y, 0.38, 0.38, 140 + k * 9 + (s > 0 ? 30 : 0), 1.6); }); }
    // the counter + register (back right), shelves behind
    const C = new THREE.Group(); C.position.set(1.7, 0, SH_Z1 + 0.75); R.add(C);
    C.add(box(1.7, 0.92, 0.55, lam({ color: "#5a3a24" }), 0, 0.46, 0), box(1.8, 0.04, 0.62, lam({ color: "#8a6040" }), 0, 0.94, 0));
    const reg = new THREE.Group(); reg.position.set(0.45, 0.96, 0); C.add(reg); reg.add(box(0.4, 0.2, 0.38, phong({ color: "#b8a070", shininess: 50 }), 0, 0.1, 0), box(0.36, 0.18, 0.12, phong({ color: "#c8b080", shininess: 50 }), 0, 0.28, -0.12));
    const bb = frameAt(1.7, 0, SH_Z1 + 0.32, 0); sy.forEach((y, k) => { R.add(box(1.9, 0.03, 0.3, wood, 1.7, y - 0.015, SH_Z1 + 0.16)); packShelf(GP, bb, 1.85, y, 0.28, 0.32, 200 + k * 7, 1.6); packShelf(GO, bb, 1.85, y, 0.28, 0.3, 230 + k * 7, 0.6); });
    // the STORAGE closet (back left): door + 倉庫 sign; inside, a mop and a bucket, no room for anything else
    const [cx, , cz] = CLOSET; R.add(box(0.06, 2.0, 0.06, frameM, cx - 0.42, 1.0, cz + 0.03), box(0.06, 2.0, 0.06, frameM, cx + 0.42, 1.0, cz + 0.03), box(0.9, 0.06, 0.06, frameM, cx, 2.0, cz + 0.03));
    const hole = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 1.97), lam({ color: "#3a3028" })); hole.position.set(cx, 0.99, cz + 0.005); R.add(hole);
    const mop = new THREE.Group(); mop.position.set(cx - 0.12, 0, cz + 0.1); R.add(mop); mop.add(cyl(0.015, 0.015, 1.5, lam({ color: "#c8a060" }), 0, 0.8, 0, 6), cyl(0.09, 0.12, 0.14, lam({ color: "#e8e4dc" }), 0, 0.07, 0, 10)); mop.rotation.z = 0.08;
    R.add(cyl(0.13, 0.11, 0.26, lam({ color: "#4a7ac8" }), cx + 0.18, 0.13, cz + 0.13, 14));
    this.closetDoor = new THREE.Group(); this.closetDoor.position.set(cx - 0.4, 0, cz + 0.06); R.add(this.closetDoor);
    this.closetDoor.add(box(0.8, 1.95, 0.04, lam({ color: "#8a6a4a" }), 0.4, 0.99, 0), cyl(0.025, 0.025, 0.04, lam({ color: "#d8c070" }), 0.72, 1.0, 0.04, 8));
    const cs = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.34), lam({ map: ctex(480, 226, (g) => { g.fillStyle = "#f6f0e0"; g.fillRect(0, 0, 480, 226); g.strokeStyle = DINK; g.lineWidth = 8; g.strokeRect(8, 8, 464, 210); T(g, "倉庫", 240, 86, 92, DINK, JP); T(g, "STORAGE", 240, 176, 50, DRED); }) }));
    cs.position.set(cx, 2.22, cz + 0.02); R.add(cs);
    // the plan paper (hook B), back wall between closet and counter
    this.plan = new Pane(0.62, 0.86, 700, 1.0, false); this.plan.mesh.position.set(...PLAN_AT); this.plan.set("p", drawPlan); R.add(this.plan.mesh);
    // ---- open (opening day): a few neat cartons, the floor clear ----
    const OB = new Batch(); stackCartons(OB, frameAt(2.75, 0, 2.9, -Math.PI / 2), 0.8, 0, 0.7, 0.5, 21, 0); R.add(this.open);
    this.open.add(OB.build(goodsMat()), GO.build(goodsMat()));
    // ---- packed: cartons floor to ceiling along the walls + an island down the middle, POP everywhere, the bin ----
    const KB = new Batch();
    for (const s of [-1, 1]) { const base = frameAt(s * (SH_X - 0.42 - 0.02), 0, 0, s < 0 ? Math.PI / 2 : -Math.PI / 2);
      // lower part: shelves stay visible; from 1.95 up to the ceiling: cartons
      stackCartons(KB, Batch.mat(base, 0, 0, 0.1, 1, 1, 1), D - 1.2, 2.0, SH_CEIL - 0.02, 0.5, 410 + (s > 0 ? 3 : 0), 0.35); }
    // the stack Yasuda tops off: four cartons up to TOWER_TOP
    { const tb = frameAt(TOWER[0], 0, TOWER[2], PLAT_RY); let y = 0; [0.36, 0.3, 0.32].forEach((h, i) => { KB.box(tb, [49, 54, 59][i], 0, y, 0, 0.46, h, 0.46, 0.06 * (i - 1)); y += h; }); KB.box(tb, 33, 0, y, 0, 0.46, TOWER_TOP - y, 0.46, 0.04); }
    // the island: two back-to-back faces of stacked goods + cartons, 0.5 .. 2.1 m
    for (const s of [-1, 1]) { const base = frameAt(s * 0.45, 0, ISL_Z, s < 0 ? -Math.PI / 2 : Math.PI / 2);
      for (let k = 0; k < 4; k++) packShelf(KB, base, ISL_L, k * 0.4, 0.42, 0.38, 470 + k * 3 + (s > 0 ? 20 : 0), 1.7);
      stackCartons(KB, base, ISL_L, 1.6, 2.25, 0.44, 500 + (s > 0 ? 7 : 0), 0.3); }
    this.packed.add(box(0.86, 0.02, ISL_L, wood, 0, 0.4, ISL_Z), box(0.86, 0.02, ISL_L, wood, 0, 0.8, ISL_Z), box(0.86, 0.02, ISL_L, wood, 0, 1.2, ISL_Z));
    // cartons stacked in the front right corner
    stackCartons(KB, frameAt(2.8, 0, 3.1, -Math.PI / 2), 1.0, 0, 1.7, 0.5, 530, 0.3);
    // the treasure bin: a wooden wagon heaped with a jumble
    { const [bx, , bz] = BIN; this.packed.add(box(0.95, 0.06, 0.62, wood, bx, 0.18, bz), box(0.95, 0.5, 0.03, wood, bx, 0.45, bz + 0.3), box(0.95, 0.5, 0.03, wood, bx, 0.45, bz - 0.3), box(0.03, 0.5, 0.62, wood, bx - 0.46, 0.45, bz), box(0.03, 0.5, 0.62, wood, bx + 0.46, 0.45, bz));
      for (const [lx, lz] of [[-0.42, -0.26], [0.42, -0.26], [-0.42, 0.26], [0.42, 0.26]]) this.packed.add(box(0.05, 0.18, 0.05, wood, bx + lx, 0.09, bz + lz));
      const jb = frameAt(bx, 0, bz, 0);
      for (let i = 0; i < 70; i++) { const s = 900 + i, c = Math.floor(rnd(s, 1) * 48), x = 0.85 * (rnd(s, 2) - 0.5), z = 0.5 * (rnd(s, 3) - 0.5), y = 0.2 + 0.4 * rnd(s, 4) + 0.12 * (1 - Math.hypot(x / 0.45, z / 0.25));
        if (i % 3 === 0) KB.can(jb, c, x, y, z, 0.035, 0.11); else KB.box(jb, c, x, y, z, 0.08 + 0.1 * rnd(s, 5), 0.06 + 0.1 * rnd(s, 6), 0.08 + 0.08 * rnd(s, 7), 3 * rnd(s, 8), 0.5 * (rnd(s, 9) - 0.5)); }
      PP.quad(new THREE.Matrix4(), popUV(14), bx - 0.3, 1.0, bz + 0.31, 0.4, 0.3, 0, 0.05); this.packed.add(box(0.02, 0.3, 0.02, wood, bx - 0.3, 0.82, bz + 0.3)); }
    // Yasuda's long low wooden platform (he shuffles along it)
    { const sw = lam({ color: "#9a6a40" }), pg = new THREE.Group(); pg.position.set((YAS_P0[0] + YAS_P1[0]) / 2, 0, (YAS_P0[2] + YAS_P1[2]) / 2); pg.rotation.y = PLAT_RY; this.packed.add(pg);
      pg.add(box(1.3, 0.05, 0.22, sw, 0, STOOL_H - 0.025, 0)); for (const lx of [-0.6, 0, 0.6]) for (const lz of [-0.08, 0.08]) pg.add(box(0.05, STOOL_H - 0.05, 0.05, sw, lx, (STOOL_H - 0.05) / 2, lz)); pg.add(box(1.25, 0.04, 0.03, sw, 0, 0.16, 0.08)); }
    // POP cards everywhere on the packed stacks (facing into the room)
    for (let i = 0; i < 26; i++) { const s = -1 + 2 * (i % 2), z = SH_Z0 - 1.0 - (D - 1.6) * rnd(i, 31), y = 0.5 + 1.6 * rnd(i, 32);
      PP.quad(new THREE.Matrix4(), popUV(i * 3 + 1), s * (SH_X - 0.43), y, z, 0.3, 0.22, s < 0 ? Math.PI / 2 : -Math.PI / 2, 0.16 * (rnd(i, 33) - 0.5)); }
    for (let i = 0; i < 14; i++) { const s = -1 + 2 * (i % 2), z = ISL_Z - ISL_L / 2 + 0.2 + (ISL_L - 0.4) * rnd(i, 41), y = 0.4 + 1.5 * rnd(i, 42); PP.quad(new THREE.Matrix4(), popUV(i * 5 + 3), s * 0.47, y, z, 0.28, 0.21, s < 0 ? -Math.PI / 2 : Math.PI / 2, 0.16 * (rnd(i, 43) - 0.5)); }
    for (let i = 0; i < 2; i++) PP.quad(new THREE.Matrix4(), popUV(i * 4 + 6), -0.2 + i * 0.4, 2.0 + 0.1 * rnd(i, 51), ISL_Z + ISL_L / 2 + 0.03, 0.36, 0.27, 0, 0.12 * (rnd(i, 52) - 0.5));   // island front end, up high
    for (let i = 0; i < 7; i++) { const z = 3.0 - i * 1.1; if (i % 2 && Math.abs(z - YAS_STACK[2]) < 1.0) continue; PP.quad(new THREE.Matrix4(), popUV(i * 2 + 8), (i % 2 ? -1.65 : 1.65) + 0.15 * (rnd(i, 61) - 0.5), SH_CEIL - 0.3, z, 0.42, 0.31, 0, 0.1 * (rnd(i, 62) - 0.5)); }
    // things hanging from the ceiling: bags, sandals (flat bags), a bunch of umbrellas (cylinders)
    for (let i = 0; i < 24; i++) { const x = -2.6 + 5.2 * rnd(i, 71), z = 3.3 - 7.6 * rnd(i, 72); if (Math.abs(x) < 0.65 && z < 0.8 && z > -3.0) continue; if (Math.abs(x - TOWER[0]) < 0.5 && Math.abs(z - TOWER[2]) < 0.6) continue; KB.bag(new THREE.Matrix4(), Math.floor(rnd(i, 73) * 48), x, SH_CEIL - 0.25, z, 0.17, 0.24, 0, 0.2 * (rnd(i, 74) - 0.5)); }
    this.packed.add(KB.build(goodsMat()), PP.build(popMat()), GP.build(goodsMat())); R.add(this.packed);
    R.add(PB.build(popMat()));
    // the hero carton (topped onto the tower)
    this.topBox = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.34, 0.42), [lam({ color: "#b88a52" }), lam({ color: "#b88a52" }), lam({ color: "#d4ac74" }), lam({ color: "#a87a42" }),
      lam({ map: ctex(256, 200, (g) => { g.fillStyle = KRAFT; g.fillRect(0, 0, 256, 200); g.fillStyle = "#d8b47e"; g.fillRect(108, 0, 40, 200); T(g, "なんでも", 128, 100, 40, "#b8232a", JP); }) }), lam({ color: "#b88a52" })]);
    this.topBox.castShadow = true; R.add(this.topBox); this.setTop(1);
    // lights: fluorescent tubes (2) + warm fill; outside light through the front
    const tube = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.3, 2.3, 2.1) }); R.add(box(1.2, 0.04, 0.06, tube, -1.6, SH_CEIL - 0.03, 0.8), box(1.2, 0.04, 0.06, tube, 1.6, SH_CEIL - 0.03, -1.8), box(1.2, 0.04, 0.06, tube, -1.6, SH_CEIL - 0.03, -2.6), box(1.2, 0.04, 0.06, tube, 1.6, SH_CEIL - 0.03, 2.2));
    this.hemi = new THREE.HemisphereLight("#fff6e8", "#8a7458", 1.35); R.add(this.hemi);
    this.warm = new THREE.PointLight("#ffe4c0", 8, 11, 1.3); this.warm.position.set(0, SH_CEIL - 0.3, 0); R.add(this.warm);
    this.sun = new THREE.DirectionalLight("#fff4e0", 0.8); this.sun.position.set(1.5, 6, 8); this.sun.target.position.set(0, 0.8, -1); this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048);
    { const sc = this.sun.shadow.camera as THREE.OrthographicCamera; sc.left = -6.5; sc.right = 6.5; sc.top = 6.5; sc.bottom = -6.5; sc.near = 1; sc.far = 30; } this.sun.shadow.bias = -0.0005; this.sun.shadow.radius = 4;
    R.add(this.sun, this.sun.target);
    this.setFill("packed"); this.setNight(false); this.setCloset(0);
  }
  setFill(f: "open" | "packed") { this.open.visible = f === "open"; this.packed.visible = f === "packed"; this.topBox.visible = f === "packed"; }
  setNight(n: boolean) { this.outDay.visible = !n; this.outNight.visible = n; this.sun.intensity = n ? 0.35 : 0.8; this.hemi.intensity = n ? 1.05 : 1.35; this.warm.intensity = n ? 9 : 7; }
  setCloset(k: number) { this.closetDoor.rotation.y = -1.9 * k; }
  setDoor(k: number) { this.door.position.x = -0.72 * clamp01(k); }
  /** k 0 = the carton held at Yasuda's chest (he stands on the stool), 1 = on top of the tower (out to the side, up, across, down) */
  /** k >= 1: the carton sits on the stack; otherwise it is wherever the composition says (in Yasuda's hands) */
  setTop(k: number, at?: [number, number, number]) { if (k >= 1 || !at) this.topBox.position.set(TOWER[0], TOWER_TOP + 0.17, TOWER[2]); else this.topBox.position.set(...at); this.topBox.rotation.set(0, PLAT_RY, 0); }
  update(t: number) { void t; }
}

// ---------------- 2D props for puppet hands ----------------
export const drawCarton2D = (g: G, x: number, y: number, s = 1) => { g.save(); g.translate(x, y); g.scale(s, s);
  g.lineJoin = "round"; g.strokeStyle = DINK; g.lineWidth = 9;
  g.fillStyle = "#d4ac74"; g.beginPath(); g.moveTo(-95, -60); g.lineTo(-60, -95); g.lineTo(115, -95); g.lineTo(80, -60); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = "#a87a42"; g.beginPath(); g.moveTo(80, -60); g.lineTo(115, -95); g.lineTo(115, 40); g.lineTo(80, 75); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = KRAFT; g.fillRect(-95, -60, 175, 135); g.strokeRect(-95, -60, 175, 135);
  g.fillStyle = "#e4c48e"; g.fillRect(-20, -60, 26, 135); T(g, "なんでも", -8, 18, 30, "#b8232a", JP); g.restore(); };
export const drawLuckyCat2D = (g: G, x: number, y: number, s = 1, sparkle = 0) => { g.save(); g.translate(x, y); g.scale(s, s); g.lineJoin = "round"; g.strokeStyle = DINK; g.lineWidth = 8;
  const gold = g.createLinearGradient(-60, -120, 60, 60); gold.addColorStop(0, "#fff2a8"); gold.addColorStop(0.45, "#f0c234"); gold.addColorStop(1, "#b8861a");
  g.fillStyle = gold; g.beginPath(); g.ellipse(0, 10, 58, 62, 0, 0, 7); g.fill(); g.stroke();
  g.beginPath(); g.ellipse(0, -62, 52, 44, 0, 0, 7); g.fill(); g.stroke();
  for (const sx of [-1, 1]) { g.beginPath(); g.moveTo(sx * 46, -88); g.lineTo(sx * 40, -120); g.lineTo(sx * 18, -100); g.closePath(); g.fill(); g.stroke(); }
  g.beginPath(); g.ellipse(46, -108, 16, 34, 0.2, 0, 7); g.fill(); g.stroke();   // the raised paw
  g.fillStyle = DINK; for (const sx of [-1, 1]) { g.beginPath(); g.arc(sx * 18, -64, 5, Math.PI, 0); g.lineWidth = 5; g.stroke(); }
  g.fillStyle = DRED; g.fillRect(-40, -26, 80, 12); g.fillStyle = "#fff6c8"; g.beginPath(); g.arc(0, -10, 12, 0, 7); g.fill();
  if (sparkle > 0) { for (let i = 0; i < 5; i++) { const a = i * 1.26 + sparkle * 2, r = 92 + 18 * Math.sin(sparkle * 9 + i); const sx = r * Math.cos(a), sy = -30 + r * Math.sin(a), k = (0.5 + 0.5 * Math.sin(sparkle * 12 + i * 2)) * 22;
    g.fillStyle = "#ffffff"; g.beginPath(); g.moveTo(sx, sy - k); g.lineTo(sx + k * 0.25, sy); g.lineTo(sx, sy + k); g.lineTo(sx - k * 0.25, sy); g.closePath(); g.fill(); g.beginPath(); g.moveTo(sx - k, sy); g.lineTo(sx, sy + k * 0.25); g.lineTo(sx + k, sy); g.lineTo(sx, sy - k * 0.25); g.closePath(); g.fill(); } }
  g.restore(); };
export const drawBasket2D = (g: G, x: number, y: number, s = 1) => { g.save(); g.translate(x, y); g.scale(s, s); g.lineJoin = "round"; g.strokeStyle = DINK; g.lineWidth = 8;
  // odd things sticking out: a pool float ring, a wig?, a giant snack bag, a toy sword
  g.fillStyle = "#ff7ab4"; g.beginPath(); g.ellipse(-40, -40, 46, 22, -0.4, 0, 7); g.fill(); g.stroke(); g.fillStyle = "#ffffff"; g.beginPath(); g.ellipse(-40, -40, 20, 9, -0.4, 0, 7); g.fill(); g.stroke();
  g.fillStyle = "#2a6ad8"; g.beginPath(); g.roundRect(5, -110, 60, 90, 10); g.fill(); g.stroke(); g.fillStyle = DYEL; g.fillRect(14, -84, 42, 18);
  g.strokeStyle = DINK; g.lineWidth = 8; g.fillStyle = "#c8c8d0"; g.beginPath(); g.moveTo(70, -20); g.lineTo(118, -140); g.lineTo(128, -136); g.lineTo(82, -16); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = DRED; g.beginPath(); g.moveTo(-80, -20); g.lineTo(90, -20); g.lineTo(76, 60); g.lineTo(-66, 60); g.closePath(); g.fill(); g.stroke();
  g.strokeStyle = "rgba(255,255,255,0.5)"; g.lineWidth = 5; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(-60 + i * 30, -10); g.lineTo(-52 + i * 28, 50); g.stroke(); }
  g.strokeStyle = DINK; g.lineWidth = 9; g.beginPath(); g.moveTo(-50, -20); g.quadraticCurveTo(5, -70, 60, -20); g.stroke(); g.restore(); };
