// Ported from the Lantern Pro engine: templates/lantern-pro/uniqlo-kit/uniqkit.ts
// (c) Thys; engine lineage MIT, see packages/renderer/LICENSE and THIRD_PARTY_NOTICES.md. Do not import from the reference folder at runtime.
// "Why is Uniqlo spelled with a Q?" (Market Lore, lantern-pro): sets and props, all original. The brand appears only as
// plain words in a plain sans (no logo, no red square): white letter tiles, a pylon board, papers.
//  Flagship  — a modern flagship facade that closes the Tokyo night street: two floors of lit display windows, a dark
//              cladding band and a row of six letter TILES (SignRow) whose Q tile can flip around to show a C on its back.
//  Roadside  — 1984 Hiroshima roadside: a big warehouse-style store with a parking lot, a two-lane road, a blue 広島
//              HIROSHIMA road sign, a pylon sign (UNIQUE / CLOTHING / WAREHOUSE + GRAND OPENING 1984 banner), nobori flags,
//              utility poles, hills. setEra("88"): the band becomes UNI-CLO tiles (the C flips to a Q), a ladder in front.
//  PaperDesk — a desk seen from above with one big flat canvas (the paper and whatever runs off it) and a pen in a hand
//              whose tip follows penAt(u, v); era "84" wood office desk, "now" a white cafe table with coffee.
//  Registry  — a 1988 Hong Kong companies registry: counter, wall plaque, filing cabinets, blinds, the form on the
//              counter (same flat canvas + pen hand) and a rubber stamp in a hand.
//  hkDress   — extra dressing for street.ts "hk": signboards hung over the street, a tram, taxis, the registry building.
import * as THREE from "three";
import { rnd, planks } from "../../engine/paintkit";
import { lam, phong, box, cyl, sh, ctex, SANS, JP, Pane } from "../../engine/pockyprops";
import { T, MARKER, ZH, INKC, RED } from "../../engine/pocprops";
export { T, MARKER, ZH, INKC, RED, SANS, JP };
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const sstep = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
type G = CanvasRenderingContext2D;
export const NAVY = "#1e2a4a", UQRED = "#d4232a", PAPER = "#fbfaf4";
const plane = (w: number, h: number, m: THREE.Material, x: number, y: number, z: number, rx = 0, ry = 0) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); p.position.set(x, y, z); p.rotation.set(rx, ry, 0); p.receiveShadow = true; return p; };
const glowMat = (map: THREE.Texture, k = 1.2, transparent = false) => new THREE.MeshBasicMaterial({ map, color: new THREE.Color(k, k, k), transparent });
const sunOf = (col: string, I: number, pos: [number, number, number], tgt: [number, number, number], ext: number, far: number) => {
  const s = new THREE.DirectionalLight(col, I); s.position.set(...pos); s.target.position.set(...tgt); s.castShadow = true; s.shadow.mapSize.set(2048, 2048);
  const sc = s.shadow.camera as THREE.OrthographicCamera; sc.left = -ext; sc.right = ext; sc.top = ext; sc.bottom = -ext; sc.near = 0.5; sc.far = far; s.shadow.bias = -0.0005; s.shadow.radius = 3; return s;
};

// ================= letter tiles =================
const tileTex = (ch: string, fg: string, bg: string, edge = "#c8ccd4") => ctex(256, 320, (g) => {
  g.fillStyle = bg; g.beginPath(); g.roundRect(4, 4, 248, 312, 18); g.fill(); g.strokeStyle = edge; g.lineWidth = 6; g.stroke();
  if (ch) T(g, ch, 128, 172, ch === "-" ? 200 : 250, fg, SANS, "900", "center", 230);
});
export class Tile {
  root = new THREE.Group(); private front: THREE.MeshBasicMaterial; private back: THREE.MeshBasicMaterial; glow: number;
  constructor(front: string, back: string | null, w: number, h: number, fg: string, bg: string, glow = 1, backFg?: string) {
    this.glow = glow; const side = lam({ color: "#a8acb4" });
    this.front = glowMat(tileTex(front, fg, bg), glow); this.back = glowMat(tileTex(back ?? front, backFg ?? fg, bg), glow);
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.07), [side, side, side, side, this.front, this.back]); this.root.add(b);
  }
  /** emphasis 0..1: brighter */
  setGlow(k: number) { const v = this.glow * (1 + 0.18 * k); this.front.color.setScalar(v); this.back.color.setScalar(v); }
}
export class SignRow {
  root = new THREE.Group(); tiles: Tile[] = []; xs: number[] = [];
  constructor(letters: string[], backs: (string | null)[], w: number, h: number, gap: number, fg: string, bg: string, glow = 1, accent: Record<number, string> = {}, backAccent: Record<number, string> = {}) {
    const n = letters.length, tot = n * w + (n - 1) * gap;
    letters.forEach((ch, i) => { const t = new Tile(ch, backs[i], w, h, accent[i] ?? fg, bg, glow, backAccent[i] ?? accent[i] ?? fg); const x = -tot / 2 + w / 2 + i * (w + gap); t.root.position.x = x; this.xs.push(x); this.root.add(t.root); this.tiles.push(t); });
  }
  /** turn tile i around its vertical axis: k 0 = front, 1 = back (half a turn, eased) */
  flip(i: number, k: number) { this.tiles[i].root.rotation.y = Math.PI * sstep(k); }
}

// ================= the flagship (dressing for street.ts "tokyo", closes the street) =================
export const FLAG_Z = -61.15, SIGN_Y = 12.9, Q_I = 3, QX = 0.6;
const windowTex = (seed: number) => ctex(1024, 512, (g) => {
  g.fillStyle = "#fff4e2"; g.fillRect(0, 0, 1024, 512);
  const gr = g.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, "rgba(255,255,255,0.5)"); gr.addColorStop(1, "rgba(255,230,200,0)"); g.fillStyle = gr; g.fillRect(0, 0, 1024, 40);
  const COLS = ["#d4232a", "#f2c23a", "#2a5ac8", "#3aa86a", "#f4f4f0", "#2a2a34", "#e86aa0", "#6ac8e8", "#c8783a", "#8a5ac8"];
  // shelves of folded colour stacks
  for (let r = 0; r < 3; r++) { const y = 70 + r * 120; g.fillStyle = "#d8c8b0"; g.fillRect(20, y + 92, 984, 10);
    for (let k = 0; k < 14; k++) { const x = 30 + k * 70; for (let s = 0; s < 5; s++) { g.fillStyle = COLS[(k + r * 3 + seed) % COLS.length]; g.fillRect(x, y + 88 - s * 15, 58, 13); g.fillStyle = "rgba(0,0,0,0.12)"; g.fillRect(x, y + 99 - s * 15, 58, 2); } } }
  // mannequins
  for (let m = 0; m < 4; m++) { const x = 120 + m * 260 + 30 * rnd(seed + m, 1), c = COLS[(m * 3 + seed) % COLS.length];
    g.fillStyle = "#e8e0d4"; g.beginPath(); g.arc(x, 300, 22, 0, 7); g.fill(); g.fillStyle = c; g.beginPath(); g.roundRect(x - 40, 326, 80, 120, 16); g.fill(); g.fillStyle = "#3a3a48"; g.fillRect(x - 30, 444, 24, 66); g.fillRect(x + 6, 444, 24, 66); }
  g.strokeStyle = "#2a2a34"; g.lineWidth = 10; g.strokeRect(0, 0, 1024, 512);
});
export class Flagship {
  root = new THREE.Group(); sign: SignRow; light: THREE.PointLight;
  constructor() {
    const R = this.root, z = FLAG_Z;
    // cladding: dark panels with a fine grid, covering the old end building
    const clad = ctex(512, 640, (g) => { g.fillStyle = "#1c1e2a"; g.fillRect(0, 0, 512, 640); g.strokeStyle = "#2a2e3e"; g.lineWidth = 3; for (let x = 0; x <= 512; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 640); g.stroke(); } for (let y = 0; y <= 640; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke(); } });
    R.add(plane(17, 19.5, lam({ map: clad }), 0, 9.75, z));
    // two floors of lit display windows (ground + first floor)
    for (let fl = 0; fl < 2; fl++) for (let k = 0; k < 4; k++) { if (fl === 0 && (k === 1 || k === 2)) continue; const x = -5.4 + k * 3.6;
      const w = new THREE.Mesh(new THREE.PlaneGeometry(3.3, 3.0), glowMat(windowTex(fl * 4 + k), 1.15)); w.position.set(x, 1.7 + fl * 3.6, z + 0.05); R.add(w); }
    // the entrance: tall glass doors, warm light pouring out
    const door = ctex(512, 512, (g) => { g.fillStyle = "#fff2dc"; g.fillRect(0, 0, 512, 512); g.fillStyle = "#e8d8c0"; g.fillRect(0, 420, 512, 92); g.strokeStyle = "#2a2a34"; g.lineWidth = 14; g.strokeRect(0, 0, 512, 512); g.beginPath(); g.moveTo(256, 0); g.lineTo(256, 512); g.stroke(); g.lineWidth = 8; g.beginPath(); g.moveTo(236, 220); g.lineTo(236, 300); g.moveTo(276, 220); g.lineTo(276, 300); g.stroke(); });
    const d = new THREE.Mesh(new THREE.PlaneGeometry(6.6, 3.0), glowMat(door, 1.25)); d.position.set(0, 1.7, z + 0.05); R.add(d);
    R.add(box(17, 0.35, 0.5, lam({ color: "#2a2c38" }), 0, 3.45, z + 0.25), box(17, 0.35, 0.5, lam({ color: "#2a2c38" }), 0, 7.05, z + 0.25));
    // the sign: a dark backing band and six letter tiles (the Q's back is a C)
    R.add(box(8.0, 2.0, 0.2, lam({ color: "#0e0f16" }), 0, SIGN_Y, z + 0.1));
    { const st = new THREE.Mesh(new THREE.PlaneGeometry(8.1, 0.05), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 2.1, 2.0) })); st.position.set(0, SIGN_Y - 1.03, z + 0.22); R.add(st); const st2 = st.clone(); st2.position.y = SIGN_Y + 1.03; R.add(st2); }
    { const hT = ctex(256, 128, (g) => { const gr = g.createRadialGradient(128, 64, 4, 128, 64, 128); gr.addColorStop(0, "rgba(255,245,230,0.9)"); gr.addColorStop(1, "rgba(255,245,230,0)"); g.fillStyle = gr; g.fillRect(0, 0, 256, 128); });
      const h = new THREE.Mesh(new THREE.PlaneGeometry(12, 5), new THREE.MeshBasicMaterial({ map: hT, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.32 })); h.position.set(0, SIGN_Y, z + 0.24); R.add(h); }
    this.sign = new SignRow(["U", "N", "I", "Q", "L", "O"], [null, null, null, "C", null, null], 1.1, 1.4, 0.1, "#101018", "#f4f2ee", 1.02);
    this.sign.root.position.set(0, SIGN_Y, z + 0.32); R.add(this.sign.root);
    // light spill onto the pavement in front
    this.light = new THREE.PointLight("#ffe8c8", 60, 26, 1.4); this.light.position.set(0, 4.5, z + 6); R.add(this.light);
    const sp = new THREE.PointLight("#ffffff", 30, 10, 1.6); sp.position.set(0, SIGN_Y - 1.6, z + 2.5); R.add(sp);
  }
}

// ================= 1984 Hiroshima roadside store =================
export const STORE_Z = 0, PYLON: [number, number, number] = [2.3, 0, 5.2], ROADSIGN: [number, number, number] = [0.0, 0, 6.1];
export const BAND_Y = 5.25, LADDER: [number, number, number] = [1.35, 0, 0.75], LADDER_TOP = 2.9, C_I = 4;
const corrugated = ctex(1024, 256, (g) => { g.fillStyle = "#d8d2c4"; g.fillRect(0, 0, 1024, 256); for (let x = 0; x < 1024; x += 16) { g.fillStyle = "rgba(0,0,0,0.08)"; g.fillRect(x, 0, 6, 256); g.fillStyle = "rgba(255,255,255,0.12)"; g.fillRect(x + 8, 0, 4, 256); } }, [6, 2]);
const storeWin = (seed: number) => ctex(1024, 400, (g) => {
  g.fillStyle = "#f4ecd8"; g.fillRect(0, 0, 1024, 400); const COLS = ["#c8462a", "#2a5a9a", "#e8b83a", "#4a8a5a", "#f4f2ea", "#6a4a8a", "#2a2a34", "#d87a9a"];
  for (let k = 0; k < 9; k++) { const x = 40 + k * 108; g.fillStyle = "#8a8e96"; g.fillRect(x, 80, 90, 6); for (let s = 0; s < 6; s++) { g.fillStyle = COLS[(k * 2 + s + seed) % COLS.length]; g.beginPath(); g.moveTo(x + 6 + s * 13, 86); g.lineTo(x + 2 + s * 13, 240); g.lineTo(x + 18 + s * 13, 240); g.closePath(); g.fill(); } }
  g.fillStyle = "#d8c8a8"; g.fillRect(0, 300, 1024, 100); for (let k = 0; k < 7; k++) { g.fillStyle = COLS[(k + seed) % COLS.length]; g.fillRect(60 + k * 140, 262, 100, 40); }
  g.strokeStyle = "#3a3a44"; g.lineWidth = 12; g.strokeRect(0, 0, 1024, 400); for (let x = 256; x < 1024; x += 256) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 400); g.stroke(); }
});
const drawPylon = (g: G, W: number, H: number, era: "84" | "88") => {
  g.fillStyle = "#f8f6f0"; g.fillRect(0, 0, W, H); g.strokeStyle = NAVY; g.lineWidth = W * 0.035; g.strokeRect(W * 0.02, H * 0.015, W * 0.96, H * 0.97);
  if (era === "84") { T(g, "UNIQUE", W / 2, H * 0.2, H * 0.17, NAVY, SANS, "900", "center", W * 0.88); T(g, "CLOTHING", W / 2, H * 0.43, H * 0.15, NAVY, SANS, "900", "center", W * 0.9); T(g, "WAREHOUSE", W / 2, H * 0.64, H * 0.13, NAVY, SANS, "900", "center", W * 0.9);
    g.fillStyle = UQRED; g.fillRect(W * 0.06, H * 0.78, W * 0.88, H * 0.15); T(g, "CASUAL WEAR", W / 2, H * 0.856, H * 0.085, "#ffffff", SANS, "900", "center", W * 0.84); }
  else { T(g, "UNI-CLO", W / 2, H * 0.36, H * 0.2, NAVY, SANS, "900", "center", W * 0.9); g.fillStyle = UQRED; g.fillRect(W * 0.06, H * 0.62, W * 0.88, H * 0.15); T(g, "CASUAL WEAR", W / 2, H * 0.696, H * 0.085, "#ffffff", SANS, "900", "center", W * 0.84); }
};
const drawBand84 = (g: G, W: number, H: number) => { g.fillStyle = "#f8f6f0"; g.fillRect(0, 0, W, H); g.fillStyle = UQRED; g.fillRect(0, H * 0.84, W, H * 0.16); T(g, "UNIQUE CLOTHING WAREHOUSE", W / 2, H * 0.45, H * 0.56, NAVY, SANS, "900", "center", W * 0.96); };
const drawRoadSign = (g: G, W: number, H: number) => { g.fillStyle = "#1a52a8"; g.beginPath(); g.roundRect(0, 0, W, H, H * 0.08); g.fill(); g.strokeStyle = "#ffffff"; g.lineWidth = H * 0.035; g.beginPath(); g.roundRect(H * 0.05, H * 0.05, W - H * 0.1, H - H * 0.1, H * 0.06); g.stroke();
  T(g, "広島", W * 0.5, H * 0.36, H * 0.38, "#ffffff", JP, "800"); T(g, "Hiroshima", W * 0.5, H * 0.74, H * 0.22, "#ffffff", SANS, "700");
  g.fillStyle = "#ffffff"; g.beginPath(); g.moveTo(W * 0.92, H * 0.5); g.lineTo(W * 0.82, H * 0.32); g.lineTo(W * 0.82, H * 0.68); g.closePath(); g.fill(); };
const drawOpenBanner = (g: G, W: number, H: number) => { g.fillStyle = UQRED; g.fillRect(0, 0, W, H); g.strokeStyle = "#ffe8a0"; g.lineWidth = H * 0.05; g.strokeRect(H * 0.06, H * 0.06, W - H * 0.12, H - H * 0.12);
  T(g, "GRAND OPENING", W / 2, H * 0.36, H * 0.3, "#ffffff", SANS, "900", "center", W * 0.9); T(g, "1984", W / 2, H * 0.72, H * 0.34, "#ffe8a0", SANS, "900"); };
const drawNobori = (g: G, W: number, H: number, i: number) => { g.fillStyle = ["#d4232a", "#1e4aa8", "#e8b83a"][i % 3]; g.fillRect(0, 0, W, H); g.fillStyle = "#ffffff"; g.fillRect(0, 0, W * 0.16, H);
  const txt = ["OPEN", "SALE", "1984"][i % 3]; [...txt].forEach((c, k) => T(g, c, W * 0.58, H * (0.14 + k * 0.21), W * 0.62, i % 3 === 2 ? NAVY : "#ffffff", SANS, "900")); };
export const makeCar = (col: string, seed: number) => { const g = new THREE.Group(), body = phong({ color: col, specular: "#ffffff", shininess: 60 }), glass = phong({ color: "#8ab0c8", specular: "#ffffff", shininess: 120 }), tyre = lam({ color: "#1a1a1e" });
  g.add(box(1.7, 0.6, 4.1, body, 0, 0.55, 0), box(1.5, 0.5, 2.1, body, 0, 1.08, -0.2), box(1.52, 0.4, 2.0, glass, 0, 1.08, -0.2));
  for (const sx of [-0.78, 0.78]) for (const sz of [-1.3, 1.3]) { const w = cyl(0.3, 0.3, 0.22, tyre, sx, 0.3, sz, 14); w.rotation.z = Math.PI / 2; g.add(w); }
  g.add(box(1.4, 0.12, 0.05, lam({ color: "#e8e8ec" }), 0, 0.5, 2.06), box(0.3, 0.14, 0.04, new THREE.MeshBasicMaterial({ color: "#fff4d8" }), -0.55, 0.68, 2.06), box(0.3, 0.14, 0.04, new THREE.MeshBasicMaterial({ color: "#fff4d8" }), 0.55, 0.68, 2.06));
  void seed; return sh(g); };
const hillsTex = () => ctex(2048, 512, (g) => { g.clearRect(0, 0, 2048, 512);
  for (let L = 0; L < 3; L++) { g.fillStyle = ["#9ab8a8", "#7aa088", "#5a8a64"][L]; g.beginPath(); g.moveTo(0, 512); for (let x = 0; x <= 2048; x += 32) g.lineTo(x, 512 - (150 + 90 * L * 0.4) - 120 * Math.sin(x * 0.003 + L * 2.1) * (0.6 + 0.4 * Math.sin(x * 0.011 + L)) + L * 70); g.lineTo(2048, 512); g.closePath(); g.fill(); } });
const skyDay = () => ctex(256, 512, (g) => { const gr = g.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, "#4a8ae0"); gr.addColorStop(0.65, "#a8d0f0"); gr.addColorStop(1, "#eef4f8"); g.fillStyle = gr; g.fillRect(0, 0, 256, 512);
  for (let i = 0; i < 6; i++) { const x = 256 * rnd(i, 1), y = 120 + 200 * rnd(i, 2); g.fillStyle = "rgba(255,255,255,0.75)"; for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(x + k * 14 - 28, y + 6 * Math.sin(k * 2), 16 + 6 * rnd(i + k, 3), 0, 7); g.fill(); } } });

export class Roadside {
  root = new THREE.Group(); sun: THREE.DirectionalLight; pylon: Pane; band84: THREE.Mesh; only84 = new THREE.Group(); band88: THREE.Group; sign88: SignRow; ladder: THREE.Group; banner: THREE.Group; era: "84" | "88" = "84";
  constructor() {
    const R = this.root;
    R.add(plane(220, 220, lam({ color: "#8aa86a" }), 0, -0.01, 0, -Math.PI / 2));
    const asph = ctex(256, 256, (g) => { g.fillStyle = "#6a6a70"; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 1400; i++) { g.fillStyle = rnd(i, 1) > 0.5 ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.08)"; g.fillRect(256 * rnd(i, 2), 256 * rnd(i, 3), 2, 2); } }, [20, 2]);
    R.add(plane(200, 7, lam({ map: asph }), 0, 0.005, 9.6, -Math.PI / 2));
    for (let x = -96; x < 96; x += 5) R.add(plane(2.6, 0.14, lam({ color: "#f4f4ee" }), x, 0.012, 9.6, -Math.PI / 2));
    R.add(plane(200, 0.12, lam({ color: "#f4f4ee" }), 0, 0.012, 6.3, -Math.PI / 2), plane(200, 0.12, lam({ color: "#f4f4ee" }), 0, 0.012, 12.9, -Math.PI / 2));
    R.add(box(200, 0.12, 0.9, lam({ color: "#b8b4aa" }), 0, 0.06, 5.75), box(200, 0.12, 2.2, lam({ color: "#b8b4aa" }), 0, 0.06, 14.2));
    // parking lot + stall lines
    const lot = ctex(256, 256, (g) => { g.fillStyle = "#7c7c80"; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 900; i++) { g.fillStyle = rnd(i, 4) > 0.5 ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.07)"; g.fillRect(256 * rnd(i, 5), 256 * rnd(i, 6), 2, 2); } }, [10, 3]);
    R.add(plane(30, 5.3, lam({ map: lot }), 0, 0.008, 2.65, -Math.PI / 2));
    for (let x = -14; x <= 14; x += 2.6) if (Math.abs(x) > 2.4) R.add(plane(0.1, 2.6, lam({ color: "#f4f4ee" }), x, 0.014, 2.2, -Math.PI / 2));
    // the store: a big warehouse box, corrugated walls, a flat roof edge
    const wall = lam({ map: corrugated });
    const b = new THREE.Mesh(new THREE.BoxGeometry(20, 6.6, 16), [wall, wall, lam({ color: "#9a9a9a" }), wall, wall, wall]); b.position.set(0, 3.3, STORE_Z - 8); sh(b); R.add(b);
    R.add(box(20.4, 0.4, 0.5, lam({ color: "#3a4a6a" }), 0, 6.6, STORE_Z + 0.1));
    for (const [x, s] of [[-6.2, 1], [6.2, 2]] as const) { const w = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 2.5), glowMat(storeWin(s), 1.05)); w.position.set(x, 1.4, STORE_Z + 0.02); R.add(w); }
    const dr = ctex(512, 400, (g) => { g.fillStyle = "#fff4e0"; g.fillRect(0, 0, 512, 400); g.fillStyle = "#e8d8b8"; g.fillRect(0, 320, 512, 80); g.strokeStyle = "#3a3a44"; g.lineWidth = 16; g.strokeRect(0, 0, 512, 400); g.beginPath(); g.moveTo(256, 0); g.lineTo(256, 400); g.stroke(); });
    const door = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 2.5), glowMat(dr, 1.1)); door.position.set(0, 1.25, STORE_Z + 0.02); R.add(door);
    R.add(box(4.2, 0.12, 1.4, lam({ color: "#3a4a6a" }), 0, 2.75, STORE_Z + 0.7));
    // 1984 band: the full name across the front
    this.band84 = new THREE.Mesh(new THREE.PlaneGeometry(17, 1.15), lam({ map: ctex(2048, 140, (g) => drawBand84(g, 2048, 140)) })); this.band84.position.set(0, BAND_Y, STORE_Z + 0.03); R.add(this.band84);
    // 1988 band: UNI-CLO tiles on a white panel (the C tile's back is a Q in red)
    this.band88 = new THREE.Group(); this.band88.add(box(5.0, 1.05, 0.12, lam({ color: "#f4f2ec" }), 0, BAND_Y, STORE_Z + 0.06));
    this.sign88 = new SignRow(["U", "N", "I", "-", "C", "L", "O"], [null, null, null, null, "Q", null, null], 0.6, 0.8, 0.06, NAVY, "#ffffff", 1.0, {}, { 4: UQRED });
    this.sign88.root.position.set(0, BAND_Y, STORE_Z + 0.16); this.band88.add(this.sign88.root); R.add(this.band88);
    // the ladder in front of the C tile (1988)
    this.ladder = new THREE.Group(); const al = phong({ color: "#c8ccd4", specular: "#ffffff", shininess: 40 });
    for (const sx of [-0.28, 0.28]) { const a = box(0.06, LADDER_TOP, 0.06, al, sx, LADDER_TOP / 2, 0.3); a.rotation.x = 0.18; const c = box(0.06, LADDER_TOP, 0.06, al, sx, LADDER_TOP / 2, -0.3); c.rotation.x = -0.18; this.ladder.add(a, c); }
    for (let k = 1; k < 6; k++) this.ladder.add(box(0.56, 0.04, 0.08, al, 0, k * 0.48, 0.3 - k * 0.05));
    this.ladder.add(box(0.66, 0.06, 0.4, al, 0, LADDER_TOP - 0.03, 0));
    this.ladder.position.set(LADDER[0], 0, LADDER[2] - 0.06); R.add(this.ladder);
    // pylon sign by the road + the grand-opening banner hung under it
    R.add(cyl(0.16, 0.18, 5.4, lam({ color: "#8a8e96" }), PYLON[0], 2.7, PYLON[2], 12));
    R.add(box(3.0, 3.55, 0.3, lam({ color: "#5a6070" }), PYLON[0], 6.95, PYLON[2] - 0.1));
    this.pylon = new Pane(2.8, 3.35, 700, 1.05, true); this.pylon.mesh.position.set(PYLON[0], 6.95, PYLON[2] + 0.06); R.add(this.pylon.mesh);
    this.banner = new THREE.Group(); { const bn = new Pane(2.7, 0.95, 600, 1.05, true); bn.set("b", drawOpenBanner); bn.mesh.position.set(0, 0, 0.02); this.banner.add(bn.mesh, box(2.75, 1.0, 0.03, lam({ color: "#a81a1e" }), 0, 0, -0.01)); this.banner.position.set(PYLON[0], 4.55, PYLON[2] + 0.2); R.add(this.banner); }
    // blue road sign: 広島 Hiroshima
    { const [x, , z] = ROADSIGN; for (const dx of [-0.8, 0.8]) this.only84.add(cyl(0.05, 0.05, 3.6, lam({ color: "#a8acb4" }), x + dx, 1.8, z - 0.05, 8));
      const p = new Pane(2.0, 1.1, 600, 1.05, true); p.set("r", drawRoadSign); p.mesh.position.set(x, 3.0, z); this.only84.add(p.mesh); this.only84.add(box(2.04, 1.14, 0.04, lam({ color: "#e8e8ec" }), x, 3.0, z - 0.03)); R.add(this.only84); }
    // nobori flags along the lot edge
    for (let i = 0; i < 6; i++) { const x = -9 + i * 1.3 + (i > 2 ? 9.6 : 0), z = 4.9; R.add(cyl(0.025, 0.025, 2.9, lam({ color: "#d8d8dc" }), x - 0.3, 1.45, z, 6));
      const p = new Pane(0.55, 1.9, 200, 1.0, false); p.set("n" + i, (g, W, H) => drawNobori(g, W, H, i)); p.mesh.position.set(x, 1.85, z); R.add(p.mesh); }
    // parked cars (1980s boxes)
    [[-8.4, 3.0, "#e8e4dc"], [-5.8, 3.0, "#c84a3a"], [6.8, 3.0, "#3a5a8a"], [9.4, 3.0, "#e8e4dc"]].forEach(([x, z, c], i) => { const car = makeCar(c as string, i); car.position.set(x as number, 0, z as number); car.rotation.y = Math.PI; R.add(car); });
    // utility poles + wires across the road side
    for (let x = -40; x <= 40; x += 13) { R.add(cyl(0.12, 0.14, 9, lam({ color: "#8a8478" }), x, 4.5, 13.6, 8), box(1.6, 0.1, 0.1, lam({ color: "#6a6458" }), x, 8.4, 13.6)); }
    for (const y of [8.35, 8.0]) { const w = box(80, 0.025, 0.025, lam({ color: "#2a2a30" }), 0, y, 13.6); R.add(w); }
    // neighbours: low houses + a petrol station roof far left, hills and sky
    for (let i = 0; i < 6; i++) { const x = (i < 3 ? -1 : 1) * (16 + 7 * (i % 3)), h = 4 + 3 * rnd(i, 7); R.add(box(6, h, 7, lam({ color: ["#e8dcc8", "#d8c8b0", "#c8d0d8"][i % 3] }), x, h / 2, -4 - 3 * rnd(i, 8)), box(6.4, 0.3, 7.4, lam({ color: "#5a5a6a" }), x, h + 0.15, -4 - 3 * rnd(i, 8))); }
    const hills = new THREE.Mesh(new THREE.PlaneGeometry(420, 105), new THREE.MeshBasicMaterial({ map: hillsTex(), transparent: true, fog: false })); hills.position.set(0, 40, -150); R.add(hills);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), new THREE.MeshBasicMaterial({ map: skyDay(), side: THREE.BackSide, fog: false })); dome.position.set(0, -60, 0); R.add(dome);
    this.sun = sunOf("#fff2dc", 1.6, [-9, 16, 14], [0, 0, 0], 18, 60); R.add(this.sun, this.sun.target);
    R.add(new THREE.HemisphereLight("#d8e8f8", "#8a8a6a", 1.5));
    this.setEra("84");
  }
  setEra(e: "84" | "88") { this.era = e; this.only84.visible = e === "84"; this.band84.visible = e === "84"; this.band88.visible = e === "88"; this.ladder.visible = e === "88"; this.banner.visible = e === "84"; this.pylon.set(e, (g, W, H) => drawPylon(g, W, H, e)); }
  update(t: number) { void t; }
}

// ================= pen and stamp in a hand (3D, tip at the group origin) =================
/** a rod (cylinder) from a to b */
const rod = (r0: number, r1: number, a: [number, number, number], b: [number, number, number], m: THREE.Material, seg = 12) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), L = d.length();
  const c = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, L, seg), m); c.position.copy(A.clone().add(B).multiplyScalar(0.5)); c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); c.castShadow = true; return c; };
/** a pen in a fist; the forearm runs from the fist toward `arm` (a direction, e.g. away from the camera) */
export const makePenHand = (ink = "#1a1a24", sleeve = "#f4f2ea", skinC = "#f2d0b0", arm: [number, number, number] = [0.35, 0.45, 0.2]) => {
  const g = new THREE.Group(), top: [number, number, number] = [0.045, 0.12, -0.04], fistP: [number, number, number] = [0.04, 0.095, -0.035];
  g.add(rod(0.002, 0.007, [0, 0, 0], [0.008, 0.022, -0.007], lam({ color: ink }), 8), rod(0.0095, 0.0095, [0.008, 0.022, -0.007], top, lam({ color: "#f6f6f2" })), rod(0.0105, 0.0105, top, [0.055, 0.145, -0.048], lam({ color: ink })));
  const skin = lam({ color: skinC }), fist = new THREE.Mesh(new THREE.SphereGeometry(0.036, 16, 12), skin); fist.scale.set(1.15, 0.9, 1.0); fist.position.set(...fistP); fist.castShadow = true; g.add(fist);
  const n = Math.hypot(...arm), L = 0.24, e: [number, number, number] = [fistP[0] + (L * arm[0]) / n, fistP[1] + (L * arm[1]) / n, fistP[2] + (L * arm[2]) / n], c0: [number, number, number] = [fistP[0] + (0.035 * arm[0]) / n, fistP[1] + (0.035 * arm[1]) / n, fistP[2] + (0.035 * arm[2]) / n];
  g.add(rod(0.026, 0.026, [fistP[0], fistP[1], fistP[2]], c0, lam({ color: skinC }), 12), rod(0.03, 0.034, c0, e, lam({ color: sleeve }), 14)); return g;
};
/** a rubber stamp held from above: handle + fist + sleeve; origin = the stamp face centre */
export const makeStampHand = (sleeve = "#f4f2ea", skinC = "#f2d0b0") => {
  const g = new THREE.Group(); g.add(box(0.1, 0.02, 0.06, lam({ color: "#3a2a22" }), 0, 0.01, 0), box(0.09, 0.012, 0.05, lam({ color: "#8a1a1e" }), 0, 0.002, 0), cyl(0.012, 0.014, 0.07, lam({ color: "#6a4a2e" }), 0, 0.055, 0, 10));
  const k = new THREE.Mesh(new THREE.SphereGeometry(0.026, 12, 10), lam({ color: "#6a4a2e" })); k.position.y = 0.095; g.add(k);
  const fist = new THREE.Mesh(new THREE.SphereGeometry(0.04, 16, 12), lam({ color: skinC })); fist.scale.set(1.1, 0.95, 1.0); fist.position.set(0, 0.11, -0.01); g.add(fist);
  g.add(rod(0.03, 0.034, [0, 0.12, -0.03], [0.04, 0.2, -0.27], lam({ color: sleeve }), 14)); return sh(g);
};

// ================= desk seen from above: one big flat canvas + a pen hand =================
export const PD_Y = 0.75;
export class PaperDesk {
  root = new THREE.Group(); sun: THREE.DirectionalLight; pane: Pane; pen: THREE.Group; W: number; H: number; c: [number, number, number];
  constructor(era: "84" | "now", W = 0.9, H = 0.62) {
    const R = this.root; this.W = W; this.H = H; this.c = [0, PD_Y + 0.002, 0];
    const top = era === "84" ? lam({ map: planks(5, "#8a5a34", false, [1, 2]) }) : phong({ map: ctex(512, 512, (g) => { g.fillStyle = "#f2f0ea"; g.fillRect(0, 0, 512, 512); g.strokeStyle = "rgba(160,150,140,0.25)"; g.lineWidth = 3; for (let i = 0; i < 14; i++) { g.beginPath(); g.moveTo(0, 512 * rnd(i, 1)); g.bezierCurveTo(170, 512 * rnd(i, 2), 340, 512 * rnd(i, 3), 512, 512 * rnd(i, 4)); g.stroke(); } }), specular: "#ffffff", shininess: 50 });
    R.add(box(2.6, 0.06, 1.8, top, 0, PD_Y - 0.03, 0)); R.add(plane(12, 12, lam({ color: era === "84" ? "#5a4a3a" : "#b8b4ac" }), 0, 0, 0, -Math.PI / 2));
    this.pane = new Pane(W, H, 1600, era === "84" ? 0.97 : 1.0, true); const m = this.pane.mesh.material as THREE.MeshBasicMaterial; m.transparent = true;
    this.pane.mesh.rotation.x = -Math.PI / 2; this.pane.mesh.position.set(...this.c); R.add(this.pane.mesh);
    if (era === "84") {
      // ashtray, a stack of folders, a desk phone, a mug of pens
      R.add(cyl(0.07, 0.06, 0.03, phong({ color: "#c8d8e0", transparent: true, opacity: 0.8 }), -0.62, PD_Y + 0.015, 0.36, 16));
      for (let k = 0; k < 3; k++) R.add(box(0.26, 0.02, 0.34, lam({ color: ["#e8c870", "#c87a4a", "#7a9ac0"][k] }), 0.72, PD_Y + 0.01 + k * 0.02, -0.38 + 0.02 * k, 0.1 * k));
      R.add(box(0.2, 0.07, 0.24, lam({ color: "#e8e0d0" }), -0.7, PD_Y + 0.035, -0.4), box(0.2, 0.04, 0.06, lam({ color: "#e8e0d0" }), -0.7, PD_Y + 0.09, -0.48));
      R.add(cyl(0.045, 0.04, 0.11, lam({ color: "#2a5a8a" }), 0.66, PD_Y + 0.055, 0.36, 14)); for (let i = 0; i < 3; i++) { const p = cyl(0.008, 0.008, 0.15, lam({ color: ["#d4232a", "#2a2a30", "#2a6ad8"][i] }), 0.66 + 0.015 * Math.cos(i * 2), PD_Y + 0.14, 0.36 + 0.015 * Math.sin(i * 2), 8); p.rotation.z = 0.15 * (i - 1); R.add(p); }
    } else {
      // a coffee cup on a saucer, a phone, reading glasses
      R.add(cyl(0.075, 0.075, 0.008, lam({ color: "#f8f8f6" }), 0.56, PD_Y + 0.004, 0.16, 20), cyl(0.045, 0.038, 0.08, lam({ color: "#f8f8f6" }), 0.56, PD_Y + 0.048, 0.16, 20));
      const cof = new THREE.Mesh(new THREE.CircleGeometry(0.041, 20), lam({ color: "#5a3a22" })); cof.rotation.x = -Math.PI / 2; cof.position.set(0.56, PD_Y + 0.085, 0.16); R.add(cof);
      R.add(box(0.075, 0.009, 0.15, phong({ color: "#1a1a22", specular: "#ffffff", shininess: 80 }), -0.58, PD_Y + 0.005, 0.2, 0.3));
    }
    this.pen = makePenHand("#1a1a24", era === "84" ? "#4a6a9a" : "#3a4a6a", "#f2d0b0", [0.85, 0.22, -0.25]); this.pen.visible = false; R.add(this.pen);
    R.add(new THREE.HemisphereLight("#fff4e0", "#6a5a48", era === "84" ? 1.25 : 1.55));
    const lamp = new THREE.PointLight("#ffe0b8", era === "84" ? 4 : 1.5, 4, 1.2); lamp.position.set(-0.4, PD_Y + 0.9, -0.3); R.add(lamp);
    this.sun = sunOf("#fff0d8", 1.0, [-1.5, 5, 2], [0, PD_Y, 0], 1.6, 12); R.add(this.sun, this.sun.target);
  }
  /** pen tip at canvas (u, v) 0..1 (v from the top = the far side), lifted by `lift` m; null hides it */
  penAt(u: number | null, v = 0, lift = 0) { if (u === null) { this.pen.visible = false; return; } this.pen.visible = true; this.pen.position.set(this.c[0] + (u - 0.5) * this.W, this.c[1] + 0.002 + lift, this.c[2] + (v - 0.5) * this.H); }
  update(t: number) { void t; }
}

// ================= 1988 Hong Kong companies registry (interior) =================
export const RC_Y = 1.05, RC_Z = 0, CLERK: [number, number, number] = [0.05, 0, -0.78], FORM_C: [number, number, number] = [0.02, RC_Y + 0.002, 0.08], FORM_W = 0.62, FORM_H = 0.46, RBACK = -2.3;
const drawPlaque = (g: G, W: number, H: number) => { g.fillStyle = "#1e3a5a"; g.fillRect(0, 0, W, H); g.strokeStyle = "#e8c86a"; g.lineWidth = H * 0.04; g.strokeRect(H * 0.06, H * 0.06, W - H * 0.12, H - H * 0.12);
  T(g, "COMPANIES REGISTRY", W / 2, H * 0.34, H * 0.2, "#ffffff", SANS, "900", "center", W * 0.86); T(g, "公司註冊處", W / 2, H * 0.68, H * 0.24, "#e8c86a", ZH, "800"); };
const drawCal88 = (g: G, W: number, H: number) => { g.fillStyle = "#fbfaf4"; g.fillRect(0, 0, W, H); g.fillStyle = UQRED; g.fillRect(0, 0, W, H * 0.3); T(g, "1988", W / 2, H * 0.16, H * 0.2, "#ffffff", SANS, "900");
  g.fillStyle = "#8a8e96"; for (let r = 0; r < 5; r++) for (let c = 0; c < 7; c++) g.fillRect(W * (0.08 + c * 0.125), H * (0.38 + r * 0.115), W * 0.08, H * 0.06); };
export { drawCal88 };
export class Registry {
  root = new THREE.Group(); sun: THREE.DirectionalLight; form: Pane; pen: THREE.Group; stamp: THREE.Group;
  constructor() {
    const R = this.root, Hh = 3.0;
    R.add(plane(10, 10, lam({ map: ctex(256, 256, (g) => { g.fillStyle = "#b8b0a0"; g.fillRect(0, 0, 256, 256); g.strokeStyle = "#a09888"; g.lineWidth = 4; for (let i = 0; i <= 256; i += 64) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 256); g.moveTo(0, i); g.lineTo(256, i); g.stroke(); } }, [10, 10]) }), 0, 0, 1, -Math.PI / 2));
    const wallM = lam({ color: "#e8e4d4" }), wain = lam({ color: "#6a8a7a" });
    R.add(plane(10, Hh, wallM, 0, Hh / 2, RBACK), plane(10, 1.0, wain, 0, 0.5, RBACK + 0.01));
    for (const s of [-1, 1]) R.add(plane(9, Hh, wallM, s * 4.2, Hh / 2, 2, 0, -s * Math.PI / 2));
    R.add(plane(10, 9, lam({ color: "#f4f2ea" }), 0, Hh, 2, Math.PI / 2));
    for (const x of [-1.6, 1.6]) { const tl = box(1.3, 0.05, 0.22, new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.6, 1.5) }), x, Hh - 0.03, -0.4); R.add(tl); }
    // the wall plaque (self-lit) + a 1988 calendar
    { const p = new Pane(1.9, 0.72, 900, 1.08, true); p.set("p", drawPlaque); p.mesh.position.set(0, 2.25, RBACK + 0.03); R.add(p.mesh); R.add(box(1.98, 0.8, 0.03, lam({ color: "#c8a860" }), 0, 2.25, RBACK + 0.012)); }
    { const p = new Pane(0.42, 0.56, 300, 1.05, true); p.set("c", drawCal88); p.mesh.position.set(1.55, 1.75, RBACK + 0.03); R.add(p.mesh); }
    // filing cabinets left, a window with blinds right
    for (let k = 0; k < 3; k++) { const x = -2.6 + k * 0.62; R.add(box(0.58, 1.35, 0.6, lam({ color: "#8a9aa0" }), x, 0.675, RBACK + 0.32)); for (let d = 0; d < 3; d++) R.add(box(0.2, 0.03, 0.02, lam({ color: "#d8dce0" }), x, 0.3 + d * 0.42, RBACK + 0.63)); }
    { const bl = ctex(256, 256, (g) => { g.fillStyle = "#fff8e8"; g.fillRect(0, 0, 256, 256); g.fillStyle = "#d8d0c0"; for (let y = 0; y < 256; y += 14) g.fillRect(0, y, 256, 8); });
      const w = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.5), glowMat(bl, 1.25)); w.rotation.y = -Math.PI / 2; w.position.set(4.18, 1.7, -0.6); R.add(w); }
    // the counter: a wood top, panelled front; the form, an ink pad, a typewriter, an in-tray
    const wood = lam({ map: planks(9, "#7a4a2a", false, [2, 1]) }); R.add(box(4.2, 0.06, 0.8, wood, 0, RC_Y - 0.03, RC_Z), box(4.1, RC_Y - 0.06, 0.08, lam({ map: planks(10, "#6a3e24", true, [6, 1]) }), 0, (RC_Y - 0.06) / 2, RC_Z + 0.32));
    R.add(box(0.32, 0.12, 0.3, lam({ color: "#3a3a40" }), -0.92, RC_Y + 0.06, -0.1), box(0.34, 0.05, 0.12, lam({ color: "#2a2a30" }), -0.92, RC_Y + 0.15, -0.2));
    R.add(box(0.13, 0.02, 0.09, lam({ color: "#2a2a34" }), 0.52, RC_Y + 0.01, 0.08), box(0.11, 0.004, 0.07, lam({ color: "#8a1a1e" }), 0.52, RC_Y + 0.022, 0.08));
    for (let k = 0; k < 5; k++) R.add(box(0.24, 0.006, 0.32, lam({ color: "#fbfaf4" }), 1.25, RC_Y + 0.004 + k * 0.007, -0.05, 0.05 * k));
    this.form = new Pane(FORM_W, FORM_H, 1400, 1.0, true); (this.form.mesh.material as THREE.MeshBasicMaterial).transparent = true; this.form.mesh.rotation.x = -Math.PI / 2; this.form.mesh.position.set(...FORM_C); R.add(this.form.mesh);
    this.pen = makePenHand("#1a1a24", "#d8e2ee", "#eec8a8", [0.15, 0.22, -0.8]); this.pen.visible = false; R.add(this.pen);
    this.stamp = makeStampHand("#d8e2ee", "#eec8a8"); this.stamp.visible = false; R.add(this.stamp);
    // a ceiling fan
    { const hub = cyl(0.06, 0.06, 0.08, lam({ color: "#6a5a4a" }), 0.9, Hh - 0.32, 0.7, 10); R.add(hub, cyl(0.015, 0.015, 0.28, lam({ color: "#6a5a4a" }), 0.9, Hh - 0.14, 0.7, 6)); }
    this.sun = sunOf("#fff4e0", 1.15, [3, 5.5, 4], [0, 0.9, -0.5], 5, 20); R.add(this.sun, this.sun.target, new THREE.HemisphereLight("#fff8ee", "#9a8a7a", 1.6));
  }
  penAt(u: number | null, v = 0, lift = 0) { if (u === null) { this.pen.visible = false; return; } this.pen.visible = true; this.pen.position.set(FORM_C[0] + (u - 0.5) * FORM_W, FORM_C[1] + 0.002 + lift, FORM_C[2] + (v - 0.5) * FORM_H); }
  stampAt(u: number | null, v = 0, lift = 0, rot = 0) { if (u === null) { this.stamp.visible = false; return; } this.stamp.visible = true; this.stamp.position.set(FORM_C[0] + (u - 0.5) * FORM_W, FORM_C[1] + 0.003 + lift, FORM_C[2] + (v - 0.5) * FORM_H); this.stamp.rotation.y = rot; }
  update(t: number) { void t; }
}

// ================= Hong Kong street dressing (street.ts "hk") =================
export const HK_REG_Z = -61.2;
const hkBoard = (txt: string, en: string, bg: string, fg: string) => ctex(512, 256, (g) => { g.fillStyle = bg; g.fillRect(0, 0, 512, 256); g.strokeStyle = fg; g.lineWidth = 10; g.strokeRect(10, 10, 492, 236); T(g, txt, 256, en ? 112 : 132, en ? 120 : 150, fg, ZH, "900", "center", 470); if (en) T(g, en, 256, 205, 46, fg, SANS, "900", "center", 460); });
const HKB: [string, string, string, string][] = [["茶餐廳", "CAFE", "#d4232a", "#fff4d8"], ["金舖", "GOLD", "#e8b83a", "#7a1a1a"], ["酒家", "", "#2a7a4a", "#ffffff"], ["藥房", "PHARMACY", "#1e4aa8", "#ffffff"], ["時裝", "FASHION", "#ffffff", "#d4232a"],
  ["鐘錶", "WATCHES", "#2a2a34", "#ffd23a"], ["海味", "", "#c85a1e", "#ffffff"], ["當", "", "#7a1a1a", "#ffe8a0"], ["餅家", "BAKERY", "#f2c23a", "#5a2a0a"], ["眼鏡", "OPTICAL", "#3a8ac8", "#ffffff"]];
export const hkDress = (R: THREE.Group) => {
  // signboards hung out over the road (both sides, facing the camera down the street)
  for (let i = 0; i < 14; i++) { const s = i % 2 ? 1 : -1, z = -6 - i * 2.8 - 1.2 * rnd(i, 3), [txt, en, bg, fg] = HKB[i % HKB.length], w = 2.2 + 1.2 * rnd(i, 4), y = 5.0 + 4.5 * rnd(i, 5);
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.5), lam({ map: hkBoard(txt, en, bg, fg), side: THREE.DoubleSide })); p.position.set(s * (6.4 - w / 2 - 0.2), y, z); R.add(p);
    R.add(box(w, 0.06, 0.06, lam({ color: "#4a4a54" }), p.position.x, y + w * 0.25 + 0.05, z)); }
  // the registry building that closes the street
  const fac = ctex(512, 640, (g) => { g.fillStyle = "#c8c4b8"; g.fillRect(0, 0, 512, 640); for (let f = 0; f < 9; f++) for (let k = 0; k < 6; k++) { g.fillStyle = "#6a8aa8"; g.fillRect(24 + k * 80, 24 + f * 70, 56, 44); g.fillStyle = "rgba(255,255,255,0.3)"; g.fillRect(24 + k * 80, 24 + f * 70, 56, 8); } });
  R.add(plane(17, 19.5, lam({ map: fac }), 0, 9.75, HK_REG_Z));
  const sg = new Pane(9.0, 3.4, 1100, 1.1, true); sg.set("reg", drawPlaque); sg.mesh.position.set(0, 6.3, HK_REG_Z + 0.2); R.add(sg.mesh, box(9.3, 3.7, 0.2, lam({ color: "#c8a860" }), 0, 6.3, HK_REG_Z + 0.02));
  const door = new THREE.Mesh(new THREE.PlaneGeometry(4, 3.2), lam({ color: "#3a3a44" })); door.position.set(0, 1.6, HK_REG_Z + 0.05); R.add(door);
  // a banner across the street: 香港 HONG KONG
  const bn = new THREE.Mesh(new THREE.PlaneGeometry(7.4, 1.5), lam({ map: hkBoard("香港", "HONG KONG", "#d4232a", "#ffffff"), side: THREE.DoubleSide })); bn.position.set(0, 10.4, -48); bn.scale.setScalar(1.15); R.add(bn);
  R.add(box(12.8, 0.03, 0.03, lam({ color: "#4a4a54" }), 0, 11.3, -48));
  // red taxis parked on the left
  for (const z of [-9, -16]) { const c = makeCar("#d4232a", 1); c.position.set(-3.1, 0, z); R.add(c); const roof = box(0.5, 0.15, 0.25, lam({ color: "#ffffff" }), -3.1, 1.43, z - 0.2); R.add(roof); }
  // the tram: a green double-decker on the centre tracks
  const tram = new THREE.Group(); const green = lam({ color: "#2a7a4a" }), cream = lam({ color: "#f4ecd8" }), glassM = phong({ color: "#9ab8c8", specular: "#ffffff", shininess: 100 });
  tram.add(box(2.4, 1.3, 9, green, 0, 0.95, 0), box(2.4, 1.2, 9, cream, 0, 2.3, 0), box(2.42, 0.6, 8.6, glassM, 0, 1.15, 0), box(2.42, 0.6, 8.6, glassM, 0, 2.4, 0), box(2.3, 0.12, 9.1, lam({ color: "#1e5a3a" }), 0, 3.0, 0), cyl(0.02, 0.02, 2.4, lam({ color: "#2a2a30" }), 0, 4.1, 2, 6));
  const ad = new THREE.Mesh(new THREE.PlaneGeometry(6, 0.55), lam({ map: hkBoard("電車", "TRAM", "#2a7a4a", "#ffffff") })); ad.rotation.y = -Math.PI / 2; ad.position.set(-1.22, 1.75, 0); tram.add(ad);
  sh(tram); R.add(tram);
  for (const x of [-2.82, -1.38]) R.add(plane(0.08, 90, lam({ color: "#8a8a90" }), x, 0.012, -25, -Math.PI / 2));
  return tram;
};

// ================= drawings =================
/** handwritten line written on progressively: k 0..1; returns the tip position (canvas px) */
export const writeLine = (g: G, s: string, x: number, y: number, size: number, col: string, k: number, font = MARKER, weight = "700"): [number, number] => {
  g.font = `${weight} ${size}px ${font}`; const w = g.measureText(s).width; const kk = clamp01(k);
  if (kk > 0) { g.save(); g.beginPath(); g.rect(x - size * 0.2, y - size * 1.1, (w + size * 0.4) * kk + size * 0.05, size * 2.2); g.clip(); g.fillStyle = col; g.textAlign = "left"; g.textBaseline = "middle"; g.fillText(s, x, y); g.restore(); }
  return [x + w * kk, y + size * 0.28 + size * 0.12 * Math.sin(kk * 60)];
};
export const textW = (g: G, s: string, size: number, font = MARKER, weight = "700") => { g.font = `${weight} ${size}px ${font}`; return g.measureText(s).width; };
/** a hand-drawn line from a to b, drawn up to k */
export const strokeTo = (g: G, ax: number, ay: number, bx: number, by: number, k: number, col: string, w: number): [number, number] => { const kk = clamp01(k); const x = lerp(ax, bx, kk), y = lerp(ay, by, kk); if (kk > 0) { g.strokeStyle = col; g.lineWidth = w; g.lineCap = "round"; g.beginPath(); g.moveTo(ax, ay); g.lineTo(x, y); g.stroke(); } return [x, y]; };
/** a hand-drawn ellipse, drawn up to k (starts at the top) */
export const circleTo = (g: G, cx: number, cy: number, rx: number, ry: number, k: number, col: string, w: number): [number, number] => { const kk = clamp01(k), a0 = -Math.PI / 2 - 0.3, a1 = a0 + Math.PI * 2.15 * kk;
  if (kk > 0) { g.strokeStyle = col; g.lineWidth = w; g.lineCap = "round"; g.beginPath(); g.ellipse(cx, cy, rx, ry, -0.08, a0, a1); g.stroke(); } return [cx + rx * Math.cos(a1), cy + ry * Math.sin(a1)]; };
/** the planning sheet (1984): a printed STORE NAME sheet; returns the pen tip in canvas px (or null) */
export type SheetK = { name: number; strike: number; uni: number; clo: number; short: number; circ: number };
export const drawSheet = (g: G, W: number, H: number, k: SheetK): [number, number] | null => {
  g.clearRect(0, 0, W, H);
  // the paper: portrait, left of centre; the long name runs off its right edge onto the desk
  const px = W * 0.08, py = H * 0.04, pw = W * 0.5, ph = H * 0.92;
  g.fillStyle = "rgba(0,0,0,0.18)"; g.fillRect(px + 8, py + 10, pw, ph); g.fillStyle = PAPER; g.fillRect(px, py, pw, ph);
  g.fillStyle = "#8a9ab0"; for (let i = 0; i < 16; i++) g.fillRect(px + pw * 0.06, py + ph * (0.12 + i * 0.055), pw * 0.88, 2);
  T(g, "NEW STORE · NAME", px + pw / 2, py + ph * 0.06, ph * 0.04, "#3a4a6a", SANS, "900");
  const sz = ph * 0.085, x0 = px + pw * 0.08, y0 = py + ph * 0.3, name = "UNIQUE CLOTHING WAREHOUSE";
  let tip: [number, number] | null = null;
  if (k.name > 0) tip = writeLine(g, name, x0, y0, sz, NAVY, k.name);
  const wU = textW(g, "UNI", sz), wUQ = textW(g, "UNIQUE ", sz), wCLO = textW(g, "CLO", sz), wCL = textW(g, "UNIQUE CLOTHING ", sz), wAll = textW(g, name, sz);
  if (k.strike > 0) tip = strokeTo(g, x0 + wCL - sz * 0.1, y0, x0 + wAll + sz * 0.1, y0, k.strike, RED, sz * 0.09);
  if (k.uni > 0) { g.fillStyle = "rgba(255,220,60,0.45)"; g.fillRect(x0 - sz * 0.05, y0 - sz * 0.55, (wU + sz * 0.1) * clamp01(k.uni), sz * 1.0); tip = [x0 + wU * clamp01(k.uni), y0 + sz * 0.4]; }
  if (k.clo > 0) { g.fillStyle = "rgba(255,220,60,0.45)"; g.fillRect(x0 + wUQ - sz * 0.05, y0 - sz * 0.55, (wCLO + sz * 0.1) * clamp01(k.clo), sz * 1.0); tip = [x0 + wUQ + wCLO * clamp01(k.clo), y0 + sz * 0.4]; }
  const sz2 = ph * 0.15, x2 = px + pw * 0.1, y2 = py + ph * 0.56;
  if (k.short > 0) tip = writeLine(g, "UNI-CLO", x2, y2, sz2, NAVY, k.short, MARKER, "800");
  if (k.circ > 0) { const wC = textW(g, "UNI-", sz2, MARKER, "800"), wCc = textW(g, "C", sz2, MARKER, "800"); tip = circleTo(g, x2 + wC + wCc / 2, y2, wCc * 0.85, sz2 * 0.62, k.circ, RED, sz2 * 0.07); }
  return tip;
};
/** the registration form (1988, Hong Kong): the handwritten note clipped on, the name box, the stamp, a red circle */
export type FormK = { write: number; glow: number; stamp: number; circ: number };
export const drawForm = (g: G, W: number, H: number, k: FormK, t = 0): [number, number] | null => {
  g.clearRect(0, 0, W, H);
  const px = W * 0.2, py = H * 0.03, pw = W * 0.6, ph = H * 0.94;
  g.fillStyle = "rgba(0,0,0,0.18)"; g.fillRect(px + 8, py + 10, pw, ph); g.fillStyle = PAPER; g.fillRect(px, py, pw, ph);
  T(g, "COMPANIES REGISTRY · 公司註冊處", px + pw / 2, py + ph * 0.07, ph * 0.04, "#1e3a5a", SANS, "900", "center", pw * 0.9);
  T(g, "HONG KONG · 1988", px + pw / 2, py + ph * 0.13, ph * 0.032, "#5a6a7a", SANS, "800");
  g.fillStyle = "#3a4a6a"; g.font = `800 ${ph * 0.034}px ${SANS}`; g.textAlign = "left"; g.fillText("NAME OF COMPANY:", px + pw * 0.07, py + ph * 0.25);
  g.strokeStyle = "#3a4a6a"; g.lineWidth = 3; g.strokeRect(px + pw * 0.06, py + ph * 0.28, pw * 0.88, ph * 0.2);
  g.fillStyle = "#9aa6b8"; for (let i = 0; i < 6; i++) g.fillRect(px + pw * 0.07, py + ph * (0.56 + i * 0.05), pw * (0.6 + 0.25 * rnd(i, 3)), 3);
  // the handwritten note from Japan, clipped to the top-right corner: "UNI-CLO" (a loopy C with a tail)
  g.save(); g.translate(px + pw * 0.78, py + ph * 0.02); g.rotate(0.12); const nw = W * 0.24, nh = H * 0.17;
  g.fillStyle = "rgba(0,0,0,0.15)"; g.fillRect(6, 6, nw, nh); g.fillStyle = "#fff6c8"; g.fillRect(0, 0, nw, nh);
  g.fillStyle = "#5a6a7a"; g.font = `700 ${nh * 0.15}px ${SANS}`; g.textAlign = "left"; g.fillText("NAME:", nw * 0.06, nh * 0.2);
  g.fillStyle = NAVY; g.font = `700 ${nh * 0.42}px ${MARKER}`; g.textBaseline = "middle"; g.fillText("UNI-CLO", nw * 0.06, nh * 0.62);
  const wc = (() => { g.font = `700 ${nh * 0.42}px ${MARKER}`; return [g.measureText("UNI-").width, g.measureText("C").width]; })();
  g.strokeStyle = NAVY; g.lineWidth = nh * 0.04; g.lineCap = "round"; g.beginPath(); g.moveTo(nw * 0.06 + wc[0] + wc[1] * 0.55, nh * 0.74); g.lineTo(nw * 0.06 + wc[0] + wc[1] * 0.95, nh * 0.9); g.stroke();
  g.fillStyle = "#a8acb4"; g.fillRect(nw * 0.42, -nh * 0.06, nw * 0.16, nh * 0.16); g.restore();
  // the name, written into the box
  const sz = ph * 0.11, x0 = px + pw * 0.14, y0 = py + ph * 0.38; let tip: [number, number] | null = null;
  if (k.write > 0) tip = writeLine(g, "UNIQLO", x0, y0, sz, "#1a1a24", k.write, MARKER, "800");
  const wQ0 = textW(g, "UNI", sz, MARKER, "800"), wQ = textW(g, "Q", sz, MARKER, "800");
  if (k.glow > 0) { const cx = x0 + wQ0 + wQ / 2, gr = g.createRadialGradient(cx, y0, 1, cx, y0, sz * 0.9); gr.addColorStop(0, `rgba(255,80,60,${0.35 * k.glow})`); gr.addColorStop(1, "rgba(255,80,60,0)"); g.fillStyle = gr; g.beginPath(); g.arc(cx, y0, sz * 0.9, 0, 7); g.fill();
    writeLine(g, "Q", x0 + wQ0, y0, sz, `rgba(212,35,42,${clamp01(k.glow)})`, 1, MARKER, "800"); }
  if (k.circ > 0) tip = circleTo(g, x0 + wQ0 + wQ / 2, y0, wQ * 0.9, sz * 0.62, k.circ, RED, sz * 0.06);
  if (k.stamp > 0) { g.save(); g.translate(px + pw * 0.66, py + ph * 0.8); g.rotate(-0.16); const s = 1 + 0.15 * (1 - clamp01(k.stamp)); g.scale(s, s); g.globalAlpha = 0.9 * clamp01(k.stamp * 3);
    g.strokeStyle = "#c8242a"; g.lineWidth = ph * 0.012; g.strokeRect(-pw * 0.3, -ph * 0.07, pw * 0.6, ph * 0.14); T(g, "REGISTERED", 0, -ph * 0.012, ph * 0.055, "#c8242a", SANS, "900", "center", pw * 0.55); T(g, "1988", 0, ph * 0.042, ph * 0.034, "#c8242a", SANS, "900"); g.restore(); }
  void t; return tip;
};
/** stores on a Japan map: dots spread from Hiroshima; flip 0..1 sweeps every C badge to a Q (west to east) */
const HONSHU: [number, number][] = [[0.18, 0.86], [0.26, 0.8], [0.36, 0.76], [0.46, 0.73], [0.55, 0.72], [0.62, 0.66], [0.66, 0.58], [0.7, 0.5], [0.72, 0.42], [0.72, 0.34], [0.76, 0.3], [0.74, 0.25], [0.68, 0.26], [0.63, 0.33], [0.6, 0.42], [0.56, 0.5], [0.5, 0.56], [0.44, 0.6], [0.36, 0.64], [0.27, 0.7], [0.2, 0.75], [0.15, 0.81]];
const HOKKAIDO: [number, number][] = [[0.68, 0.2], [0.74, 0.12], [0.8, 0.06], [0.86, 0.1], [0.92, 0.12], [0.86, 0.18], [0.8, 0.2], [0.74, 0.22]];
const KYUSHU: [number, number][] = [[0.1, 0.84], [0.16, 0.83], [0.18, 0.9], [0.14, 0.96], [0.08, 0.93]];
const SHIKOKU: [number, number][] = [[0.26, 0.84], [0.36, 0.81], [0.38, 0.85], [0.28, 0.88]];
const HIRO: [number, number] = [0.25, 0.79];
const inPoly = (x: number, y: number, poly: [number, number][]) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c; } return c; };
let DOTS: [number, number][] | null = null;
const storeDots = () => { if (DOTS) return DOTS; const polys = [HONSHU, KYUSHU, SHIKOKU], out: [number, number, number][] = [];
  for (let i = 0; out.length < 26 && i < 60000; i++) { const x = rnd(i, 21), y = rnd(i, 22); const e = 0.028; if (![[0, 0], [e, 0], [-e, 0], [0, e], [0, -e]].every(([dx, dy]) => polys.some((p) => inPoly(x + dx, y + dy, p)))) continue;
    if (out.some(([a, b]) => Math.hypot(a - x, b - y) < 0.06)) continue; if (x > 0.66 && y < 0.5) continue; out.push([x, y, x]); }
  out.sort((a, b) => a[2] - b[2]); DOTS = out.map(([x, y]) => [x, y]); return DOTS; };
export const drawStoreMap = (g: G, W: number, H: number, flip: number) => {
  g.fillStyle = "#f6f8fa"; g.fillRect(0, 0, W, H); g.strokeStyle = "#3a4a6a"; g.lineWidth = W * 0.012; g.strokeRect(W * 0.02, H * 0.02, W * 0.96, H * 0.96);
  T(g, "OUR STORES", W / 2, H * 0.085, H * 0.065, NAVY, SANS, "900");
  const mx = W * 0.04, my = H * 0.1, mw = W * 0.92, mh = H * 0.84;
  for (const poly of [HONSHU, HOKKAIDO, KYUSHU, SHIKOKU]) { g.beginPath(); poly.forEach(([x, y], i) => (i ? g.lineTo(mx + x * mw, my + y * mh) : g.moveTo(mx + x * mw, my + y * mh))); g.closePath(); g.fillStyle = "#c8e0b0"; g.fill(); g.strokeStyle = INKC; g.lineWidth = W * 0.006; g.stroke(); }
  const pts = storeDots(), r = W * 0.03;
  pts.forEach(([x, y], i) => { const k = clamp01((flip - (i / pts.length) * 0.75) / 0.25), sx = Math.abs(Math.cos(Math.PI * sstep(k))), q = k > 0.5, cx = mx + x * mw, cy = my + y * mh;
    g.save(); g.translate(cx, cy); g.scale(Math.max(0.08, sx), 1); g.fillStyle = q ? UQRED : "#3a5a9a"; g.strokeStyle = "#ffffff"; g.lineWidth = r * 0.18; g.beginPath(); g.roundRect(-r, -r, 2 * r, 2 * r, r * 0.3); g.fill(); g.stroke();
    T(g, q ? "Q" : "C", 0, r * 0.08, r * 1.5, "#ffffff", SANS, "900"); g.restore(); });
  g.fillStyle = INKC; g.beginPath(); g.arc(mx + HIRO[0] * mw, my + HIRO[1] * mh, W * 0.012, 0, 7); g.fill();
};
/** today's newspaper: JAPAN'S RICHEST, a portrait of the older founder drawn by drawPortrait (puppet) */
export const drawNews = (g: G, W: number, H: number, drawPortrait: (g: G, x: number, y: number, w: number, h: number) => void) => {
  g.clearRect(0, 0, W, H); const px = W * 0.12, py = H * 0.03, pw = W * 0.76, ph = H * 0.94;
  g.fillStyle = "rgba(0,0,0,0.18)"; g.fillRect(px + 8, py + 10, pw, ph); g.fillStyle = "#f2eee4"; g.fillRect(px, py, pw, ph);
  T(g, "THE DAILY BUSINESS", px + pw / 2, py + ph * 0.06, ph * 0.05, "#1a1a20", "Georgia, 'Times New Roman', serif", "900", "center", pw * 0.9);
  g.fillStyle = "#1a1a20"; g.fillRect(px + pw * 0.04, py + ph * 0.095, pw * 0.92, 4); g.fillRect(px + pw * 0.04, py + ph * 0.105, pw * 0.92, 2);
  T(g, "JAPAN'S RICHEST", px + pw / 2, py + ph * 0.18, ph * 0.085, "#1a1a20", SANS, "900", "center", pw * 0.92);
  T(g, "Uniqlo's founder, Tadashi Yanai, is one of Japan's richest men", px + pw / 2, py + ph * 0.245, ph * 0.026, "#3a3a44", "Georgia, serif", "700", "center", pw * 0.9);
  const fx = px + pw * 0.06, fy = py + ph * 0.28, fw = pw * 0.5, fh = ph * 0.48; g.fillStyle = "#d8dce4"; g.fillRect(fx, fy, fw, fh); g.save(); g.beginPath(); g.rect(fx, fy, fw, fh); g.clip(); drawPortrait(g, fx, fy, fw, fh); g.restore(); g.strokeStyle = "#1a1a20"; g.lineWidth = 3; g.strokeRect(fx, fy, fw, fh);
  g.fillStyle = "#8a8a94"; for (let i = 0; i < 16; i++) g.fillRect(px + pw * 0.6, fy + i * ph * 0.03, pw * 0.34, 3); for (let i = 0; i < 6; i++) g.fillRect(px + pw * 0.06, fy + fh + ph * (0.03 + i * 0.03), pw * 0.88, 3);
};
