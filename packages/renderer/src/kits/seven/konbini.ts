// Ported from the Lantern Pro engine: templates/lantern-pro/seven-kit/konbini.ts
// (c) Thys; engine lineage MIT, see packages/renderer/LICENSE and THIRD_PARTY_NOTICES.md. Do not import from the reference folder at runtime.
// 7-Eleven short (lantern-pro): the store and its props, all original. The brand appears only as the plain words
// "7-ELEVEN" on a plain board (no logo, no stripes, no real trade dress).
//  Storefront(era): a one-storey shop front, front face at z = 0 facing +z, centred on x = 0, 8 m wide, 3.4 m tall,
//    lit shop windows (shelves painted inside), a glass door, the fascia sign (SIGN pane) and era dressing:
//    "us70"  = 1970s Texas roadside store: pole sign, ICE box, OPEN 7 AM - 11 PM card;
//    "jp74"  = 1974 Tokyo first store: noren curtain over the door, two round opening-flower stands, 開店 banner;
//    "jpnow" = today's bright Tokyo konbini at night: glowing sign, bright windows, umbrella stand, bikes.
//  Truck: a small box delivery truck (cab + box) that faces +x; Chiller: an open fresh-food chiller of onigiri + bento.
//  Drawings for the wall boards (portrait ~1:1.2): proposal letter, royalty pie, manual binder, delivery boards,
//  Japan store map, profit bars, debt chart, ownership pie; fx cards: flags, sparkle, stamp, onigiri.
import * as THREE from "three";
import { rnd } from "../../engine/paintkit";
import { lam, phong, box, cyl, sh, ctex, SANS, JP, Pane } from "../../engine/pockyprops";
import { Pen } from "../../engine/toon";

export const INKC = "#241726", RED = "#d4232a", NAVY = "#24305a", CREAM = "#f6f0e0", GOLDC = "#e8b83a";
export const T = (g: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, col: string, font = SANS, weight = "900", align: CanvasTextAlign = "center", maxW = 0) => {
  g.font = `${weight} ${size}px ${font}`; if (maxW) { let fs = size; while (g.measureText(s).width > maxW && fs > 6) { fs -= 2; g.font = `${weight} ${fs}px ${font}`; } }
  g.fillStyle = col; g.textAlign = align; g.textBaseline = "middle"; g.fillText(s, x, y);
};
const frameBoard = (g: CanvasRenderingContext2D, W: number, H: number, bg = CREAM) => { g.fillStyle = bg; g.fillRect(0, 0, W, H); g.strokeStyle = INKC; g.lineWidth = W * 0.025; g.strokeRect(W * 0.0125, W * 0.0125, W - W * 0.025, H - W * 0.025); };
const ease = (x: number) => { const u = Math.max(0, Math.min(1, x)); return u * u * (3 - 2 * u); };

export type Era = "us70" | "jp74" | "jpnow";
/** the fascia sign: plain words on a plain board */
export const drawSign = (g: CanvasRenderingContext2D, W: number, H: number, era: Era) => {
  g.fillStyle = era === "us70" ? "#f4ecd8" : "#fbfbf6"; g.fillRect(0, 0, W, H);
  g.strokeStyle = INKC; g.lineWidth = H * 0.06; g.strokeRect(H * 0.03, H * 0.03, W - H * 0.06, H - H * 0.06);
  T(g, "7-ELEVEN", W * (era === "us70" ? 0.5 : 0.36), H * 0.54, H * 0.66, era === "us70" ? "#b8321e" : "#0e3a2a", SANS, "900", "center", W * 0.6);
  if (era !== "us70") T(g, "セブン-イレブン", W * 0.8, H * 0.52, H * 0.3, "#1e4a3a", JP, "800", "center", W * 0.34);
};
const shelfTex = (seed: number, night: boolean) => ctex(512, 256, (g) => {
  g.fillStyle = night ? "#fff8ea" : "#e8f0f4"; g.fillRect(0, 0, 512, 256);
  for (let s = 0; s < 4; s++) { g.fillStyle = "#c8ccd4"; g.fillRect(0, 60 + s * 52, 512, 6);
    for (let k = 0; k < 18; k++) { g.fillStyle = ["#d4232a", "#3a6ac8", "#f2c23a", "#4aa86a", "#e070a0", "#f08a3a", "#ffffff"][(k + s + seed) % 7]; g.fillRect(8 + k * 28, 30 + s * 52, 20, 30 + 4 * rnd(k + s * 17 + seed, 1)); } }
  g.fillStyle = "rgba(255,255,255,0.35)"; g.fillRect(0, 0, 512, 22);
  g.strokeStyle = "#2a2a34"; g.lineWidth = 10; g.strokeRect(0, 0, 512, 256);
});

export class Storefront {
  root = new THREE.Group(); sign: Pane; door: THREE.Group; era: Era; flowers = new THREE.Group();
  constructor(era: Era) {
    this.era = era; const R = this.root, night = era === "jpnow";
    const wallC = era === "us70" ? "#d8b890" : era === "jp74" ? "#e8e0d0" : "#f2f2ee";
    // the building box behind the front
    R.add(box(8, 3.4, 6, lam({ color: wallC }), 0, 1.7, -3.02));
    R.add(box(8.3, 0.18, 6.3, lam({ color: era === "us70" ? "#8a5a3a" : "#5a5a64" }), 0, 3.48, -3.0));
    // the windows (lit interior painted), mullions, a door in the middle-right
    const winM = (seed: number) => new THREE.MeshBasicMaterial({ map: shelfTex(seed, night), color: night ? new THREE.Color(1.5, 1.5, 1.45) : new THREE.Color(1.0, 1.0, 1.0) });
    for (const [x, w, s] of [[-2.25, 3.1, 1], [2.9, 1.8, 4]] as const) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, 1.9), winM(s)); m.position.set(x, 1.35, 0.01); R.add(m); }
    const frameM = lam({ color: era === "us70" ? "#5a3a26" : "#3a3e48" });
    R.add(box(8.05, 0.12, 0.12, frameM, 0, 0.36, 0.04), box(8.05, 0.12, 0.12, frameM, 0, 2.34, 0.04));
    for (const x of [-3.9, -0.65, 0.65, 2.0, 3.9]) R.add(box(0.12, 2.1, 0.12, frameM, x, 1.35, 0.04));
    R.add(box(8.0, 0.36, 0.06, lam({ color: era === "us70" ? "#a87a52" : "#c8ccd4" }), 0, 0.18, 0.03));
    // glass door (pivot on its left jamb), with the interior glow behind
    const doorGlow = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 2.1), new THREE.MeshBasicMaterial({ color: night ? new THREE.Color(1.7, 1.65, 1.5) : new THREE.Color(0.95, 0.95, 0.9) })); doorGlow.position.set(0, 1.3, 0.005); R.add(doorGlow);
    this.door = new THREE.Group(); this.door.position.set(-0.6, 0, 0.06); R.add(this.door);
    this.door.add(box(0.06, 2.1, 0.05, frameM, 0.03, 1.3, 0), box(0.06, 2.1, 0.05, frameM, 1.17, 1.3, 0), box(1.2, 0.06, 0.05, frameM, 0.6, 0.27, 0), box(1.2, 0.06, 0.05, frameM, 0.6, 2.33, 0));
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 2.0), phong({ color: "#e8f4ff", transparent: true, opacity: 0.18, specular: "#ffffff", shininess: 140, depthWrite: false })); gl.position.set(0.6, 1.3, 0.01); this.door.add(gl);
    // fascia + sign
    R.add(box(8.2, 0.95, 0.2, lam({ color: era === "us70" ? "#6a4a32" : "#2a2e38" }), 0, 2.95, 0.08));
    this.sign = new Pane(7.6, 0.78, 1400, night ? 1.6 : 1.0, night); this.sign.mesh.position.set(0, 2.95, 0.2); R.add(this.sign.mesh);
    this.sign.set("s", (g, W, H) => drawSign(g, W, H, era));
    if (era === "us70") {
      // a tall pole sign by the road, an ICE chest, an OPEN card in the window
      R.add(cyl(0.1, 0.12, 5.2, lam({ color: "#8a8e96" }), 5.0, 2.6, 2.6, 10));
      R.add(box(2.4, 1.0, 0.28, lam({ color: "#5a3a26" }), 5.0, 5.6, 2.6));
      const pole = new Pane(2.25, 0.86, 900, 1.0, false); pole.set("p", (g, W, H) => drawSign(g, W, H, "us70")); pole.mesh.position.set(5.0, 5.6, 2.75); R.add(pole.mesh);
      const iceT = ctex(512, 256, (g) => { g.fillStyle = "#e8f2fa"; g.fillRect(0, 0, 512, 256); g.strokeStyle = "#2a5a9a"; g.lineWidth = 14; g.strokeRect(7, 7, 498, 242); T(g, "ICE", 256, 128, 170, "#2a5a9a"); });
      const ice = box(1.4, 1.1, 0.7, lam({ color: "#e8f2fa" }), -3.2, 0.55, 0.6); R.add(ice); const ip = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.6), lam({ map: iceT })); ip.position.set(-3.2, 0.62, 0.96); R.add(ip);
      const op = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.45), lam({ map: ctex(400, 200, (g) => { g.fillStyle = "#fff6e0"; g.fillRect(0, 0, 400, 200); g.strokeStyle = RED; g.lineWidth = 10; g.strokeRect(5, 5, 390, 190); T(g, "OPEN", 200, 70, 70, RED); T(g, "7 AM - 11 PM", 200, 145, 44, INKC); }) }));
      op.position.set(2.9, 1.9, 0.03); R.add(op);
    } else if (era === "jp74") {
      // noren over the door, two round flower stands, a vertical 開店 banner
      const nT = ctex(512, 256, (g) => { g.fillStyle = "#24305a"; g.fillRect(0, 0, 512, 256); g.fillStyle = "#24305a"; for (let i = 1; i < 4; i++) { g.clearRect(i * 128 - 3, 90, 6, 166); } T(g, "セブン-イレブン", 256, 50, 44, "#ffffff", JP, "800"); });
      const noren = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.62), lam({ map: nT, transparent: true, side: THREE.DoubleSide })); noren.position.set(0, 2.05, 0.12); R.add(noren);
      for (const x of [-3.0, 3.1]) this.flowers.add(...flowerStand(x, 1.1)); R.add(this.flowers);
      const bT = ctex(160, 640, (g) => { g.fillStyle = RED; g.fillRect(0, 0, 160, 640); g.strokeStyle = "#ffe8a0"; g.lineWidth = 10; g.strokeRect(5, 5, 150, 630); ["新", "装", "開", "店"].forEach((c, i) => T(g, c, 80, 90 + i * 150, 120, "#ffffff", JP, "900")); });
      const bn = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 1.7), lam({ map: bT, side: THREE.DoubleSide })); bn.position.set(-1.5, 1.4, 0.35); this.flowers.add(bn, cyl(0.02, 0.02, 2.5, lam({ color: "#8a8e96" }), -1.75, 1.25, 0.35, 6));
    } else {
      // tonight: umbrella stand, two parked bikes, a bin row, a bright canopy light
      R.add(box(0.5, 0.6, 0.35, lam({ color: "#5a5a64" }), -3.6, 0.3, 0.45));
      for (let k = 0; k < 3; k++) R.add(box(0.36, 0.7, 0.4, lam({ color: ["#3a6ac8", "#4aa86a", "#e8e4dc"][k] }), 2.5 + k * 0.42, 0.35, 0.5));
      const lamp = new THREE.PointLight("#fff4e0", 22, 9, 1.4); lamp.position.set(0, 2.6, 1.6); R.add(lamp);
    }
    sh(R);
  }
}
const flowerStand = (x: number, z: number): THREE.Object3D[] => {
  const out: THREE.Object3D[] = [], legs = lam({ color: "#c8a060" });
  for (const dx of [-0.3, 0.3]) { const l = cyl(0.02, 0.02, 1.4, legs, x + dx, 0.7, z, 6); l.rotation.z = dx > 0 ? -0.12 : 0.12; out.push(l); }
  const wreathT = ctex(512, 512, (g) => { g.clearRect(0, 0, 512, 512); for (let r = 0; r < 4; r++) for (let i = 0; i < 26; i++) { const a = (i / 26) * 6.283 + r * 0.3, rr = 240 - r * 42;
    g.fillStyle = ["#f05a8a", "#ffffff", "#f2c23a", "#e8242a"][(i + r) % 4]; g.beginPath(); g.arc(256 + Math.cos(a) * rr * 0.86, 256 + Math.sin(a) * rr * 0.86, 30 - r * 3, 0, 7); g.fill(); g.strokeStyle = INKC; g.lineWidth = 3; g.stroke(); }
    g.fillStyle = "#fbf6ea"; g.beginPath(); g.arc(256, 256, 92, 0, 7); g.fill(); g.strokeStyle = INKC; g.lineWidth = 6; g.stroke(); T(g, "祝", 256, 258, 120, RED, JP, "900"); });
  const w = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), lam({ map: wreathT, transparent: true, side: THREE.DoubleSide })); w.position.set(x, 1.85, z + 0.02); out.push(w);
  return out;
};

/** a small box delivery truck, facing +x; wheels at y 0 */
export const makeTruck = (side = "配送 DELIVERY", body = "#f4f2ec", stripe = "#2a5a9a") => {
  const g = new THREE.Group();
  const boxT = ctex(1024, 400, (c) => { c.fillStyle = body; c.fillRect(0, 0, 1024, 400); c.fillStyle = stripe; c.fillRect(0, 290, 1024, 50); T(c, side, 512, 160, 110, stripe, JP, "900", "center", 940); c.strokeStyle = "#8a8e96"; c.lineWidth = 8; c.strokeRect(4, 4, 1016, 392); });
  const bm = lam({ map: boxT }), plain = lam({ color: body });
  g.add(box(3.0, 2.0, 1.9, [plain, plain, plain, plain, bm, bm], -0.6, 1.55, 0));
  const cab = lam({ color: stripe }); g.add(box(1.3, 1.4, 1.85, cab, 1.55, 1.25, 0), box(0.9, 0.5, 1.7, phong({ color: "#9ac0d8", specular: "#ffffff", shininess: 120 }), 1.62, 1.75, 0));
  g.add(box(0.05, 0.4, 1.6, phong({ color: "#cfe4f4", specular: "#ffffff", shininess: 140 }), 2.21, 1.6, 0));
  for (const [x, z] of [[-1.5, 0.95], [-1.5, -0.95], [1.5, 0.95], [1.5, -0.95]]) { const w = cyl(0.38, 0.38, 0.28, lam({ color: "#1e1e24" }), x, 0.38, z, 18); w.rotation.x = Math.PI / 2; g.add(w); }
  g.add(box(4.4, 0.25, 1.7, lam({ color: "#3a3a44" }), -0.05, 0.55, 0));
  return sh(g);
};

/** an onigiri (rice triangle with a nori band), ~9 cm */
export const makeOnigiri = (s = 1) => { const g = new THREE.Group();
  const tri = new THREE.Mesh(new THREE.CylinderGeometry(0.055 * s, 0.055 * s, 0.03 * s, 3), lam({ color: "#f8f6ee" })); tri.rotation.x = Math.PI / 2; tri.rotation.z = Math.PI; tri.position.y = 0.045 * s; g.add(tri);
  g.add(box(0.035 * s, 0.035 * s, 0.032 * s, lam({ color: "#1e2a22" }), 0, 0.017 * s, 0)); return sh(g); };
/** a bento tray with coloured compartments */
export const makeBento = (seed: number) => { const g = new THREE.Group();
  const top = ctex(256, 180, (c) => { c.fillStyle = "#1e1e24"; c.fillRect(0, 0, 256, 180); c.fillStyle = "#f8f6ee"; c.fillRect(12, 12, 120, 156); for (let i = 0; i < 6; i++) { c.fillStyle = "#2a2a2a"; c.fillRect(30 + (i % 3) * 30, 40 + Math.floor(i / 3) * 70, 6, 6); }
    c.fillStyle = ["#d8701a", "#c8a050", "#a8402a"][seed % 3]; c.fillRect(142, 12, 102, 72); c.fillStyle = ["#4aa86a", "#f2c23a", "#e070a0"][seed % 3]; c.fillRect(142, 96, 48, 72); c.fillStyle = "#f2c23a"; c.fillRect(196, 96, 48, 72);
    c.fillStyle = "rgba(255,255,255,0.25)"; c.fillRect(0, 0, 256, 30); });
  const m = lam({ color: "#1e1e24" }), t = lam({ map: top }); g.add(box(0.2, 0.045, 0.14, [m, m, t, m, m, m], 0, 0.023, 0)); return sh(g); };
/** an open fresh-food chiller, front at z = 0 facing +z, centred on x; 4 tiers of onigiri + bento */
export const makeChiller = (w = 2.4) => {
  const g = new THREE.Group(), body = lam({ color: "#e8eaee" }), shelf = phong({ color: "#c8ccd4", specular: "#ffffff", shininess: 60 });
  g.add(box(w + 0.1, 0.5, 0.8, body, 0, 0.25, -0.4), box(w + 0.1, 2.1, 0.12, body, 0, 1.05, -0.86), box(w + 0.1, 0.3, 0.9, body, 0, 2.05, -0.45));
  for (const s of [-1, 1]) g.add(box(0.06, 2.2, 0.85, body, s * (w / 2 + 0.03), 1.1, -0.42));
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(w, 1.5), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, 1.45, 1.5) })); glow.position.set(0, 1.2, -0.79); g.add(glow);
  const tag = ctex(512, 64, (c) => { c.fillStyle = "#1e4a3a"; c.fillRect(0, 0, 512, 64); T(c, "おにぎり · 弁当  FRESH", 256, 34, 38, "#ffffff", JP, "800"); });
  const tg = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.8, 0.2), lam({ map: tag })); tg.position.set(0, 2.05, 0.01); g.add(tg);
  const on = makeOnigiri(1);
  for (let s = 0; s < 4; s++) { const y = 0.52 + s * 0.36, d = 0.62 - s * 0.06; const sb = box(w, 0.02, d, shelf, 0, y, -0.1 - (0.62 - d) / 2 - 0.25); sb.rotation.x = 0.12; g.add(sb);
    if (s < 2) { for (let k = 0; k < Math.floor(w / 0.22); k++) for (let r = 0; r < 2; r++) { const b = makeBento(k + s); b.position.set(-w / 2 + 0.13 + k * 0.22, y + 0.012, -0.2 - r * 0.2); g.add(b); } }
    else { for (let k = 0; k < Math.floor(w / 0.12); k++) for (let r = 0; r < 3; r++) { const o = on.clone(); o.position.set(-w / 2 + 0.08 + k * 0.12, y + 0.012, -0.12 - r * 0.15); g.add(o); } } }
  return sh(g);
};

// ---------------- boards (canvas drawings) ----------------
/** the proposal letter on the table (landscape-ish paper, read from above) */
export const drawProposal = (g: CanvasRenderingContext2D, W: number, H: number) => {
  g.fillStyle = "#fbf8f0"; g.fillRect(0, 0, W, H); g.fillStyle = RED; g.fillRect(0, 0, W, H * 0.03);
  T(g, "ITO-YOKADO", W / 2, H * 0.1, H * 0.065, RED); T(g, "SUPERMARKETS · TOKYO", W / 2, H * 0.165, H * 0.04, "#5a5a64", SANS, "800");
  g.fillStyle = INKC; g.fillRect(W * 0.1, H * 0.21, W * 0.8, H * 0.006);
  T(g, "PROPOSAL", W / 2, H * 0.3, H * 0.075, INKC); T(g, "7-ELEVEN STORES", W / 2, H * 0.42, H * 0.085, "#1e4a3a"); T(g, "IN JAPAN", W / 2, H * 0.52, H * 0.085, "#1e4a3a");
  g.fillStyle = "#b8b4ac"; for (let i = 0; i < 6; i++) g.fillRect(W * 0.12, H * (0.62 + i * 0.05), W * (0.76 - 0.2 * rnd(i, 3)), H * 0.012);
  g.strokeStyle = "#c8c0b0"; g.lineWidth = 4; g.strokeRect(2, 2, W - 4, H - 4);
};
/** the price: every sale as a pie, a tiny slice lifted out (k = 0..1 slice out) */
export const drawRoyalty = (g: CanvasRenderingContext2D, W: number, H: number, k: number) => {
  frameBoard(g, W, H); T(g, "THE PRICE", W / 2, H * 0.09, H * 0.07, INKC);
  const cx = W / 2, cy = H * 0.5, r = W * 0.34, sl = 0.09, a0 = -Math.PI / 2 - sl / 2;
  g.fillStyle = "#e8d8b0"; g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, r, a0 + sl, a0 + Math.PI * 2); g.closePath(); g.fill(); g.strokeStyle = INKC; g.lineWidth = W * 0.012; g.stroke();
  T(g, "EVERY SALE", cx, cy + r * 0.25, H * 0.055, "#7a5a3a");
  const off = r * 0.32 * ease(k), ox = Math.cos(-Math.PI / 2) * off, oy = Math.sin(-Math.PI / 2) * off;
  g.fillStyle = RED; g.beginPath(); g.moveTo(cx + ox, cy + oy); g.arc(cx + ox, cy + oy, r, a0, a0 + sl); g.closePath(); g.fill(); g.stroke();
  if (k > 0.3) { g.globalAlpha = ease((k - 0.3) / 0.4); T(g, "0.6%", cx + W * 0.2, cy - r - H * 0.02, H * 0.08, RED); g.globalAlpha = 1; }
  T(g, "A TINY SLICE GOES TO TEXAS", W / 2, H * 0.91, H * 0.045, INKC, SANS, "900", "center", W * 0.9);
};
/** the American manual (binder cover) */
export const drawManual = (g: CanvasRenderingContext2D, W: number, H: number) => {
  g.fillStyle = "#2a3a6a"; g.fillRect(0, 0, W, H); g.strokeStyle = "#e8c860"; g.lineWidth = W * 0.03; g.strokeRect(W * 0.06, W * 0.06, W * 0.88, H - W * 0.12);
  T(g, "U.S.A.", W / 2, H * 0.22, H * 0.09, "#e8c860"); T(g, "STORE", W / 2, H * 0.42, H * 0.13, "#ffffff"); T(g, "MANUAL", W / 2, H * 0.58, H * 0.13, "#ffffff"); T(g, "DALLAS, TEXAS", W / 2, H * 0.8, H * 0.06, "#e8c860", SANS, "800");
};
/** Japan: three deliveries a day, ticks appear with n (0..3) */
export const drawDeliveries = (g: CanvasRenderingContext2D, W: number, H: number, n: number) => {
  frameBoard(g, W, H, "#fbfbf6"); g.fillStyle = "#1e4a3a"; g.fillRect(W * 0.025, W * 0.025, W * 0.95, H * 0.18);
  T(g, "配送  DELIVERIES", W / 2, H * 0.115, H * 0.07, "#ffffff", JP, "900", "center", W * 0.86);
  const rows: [string, string][] = [["朝", "MORNING"], ["昼", "NOON"], ["夜", "NIGHT"]];
  rows.forEach(([jp, en], i) => { const y = H * (0.33 + i * 0.19); T(g, jp, W * 0.17, y, H * 0.09, INKC, JP); T(g, en, W * 0.48, y, H * 0.07, INKC, SANS, "900", "center", W * 0.42);
    g.strokeStyle = INKC; g.lineWidth = W * 0.012; g.strokeRect(W * 0.74, y - H * 0.06, H * 0.12, H * 0.12);
    const k = Math.max(0, Math.min(1, n - i)); if (k > 0) { g.strokeStyle = "#1e9a4a"; g.lineWidth = W * 0.03; g.lineCap = "round"; g.beginPath(); const x0 = W * 0.74 + H * 0.02, y0 = y; g.moveTo(x0, y0); g.lineTo(x0 + H * 0.035 * Math.min(1, k * 2), y0 + H * 0.035 * Math.min(1, k * 2)); if (k > 0.5) g.lineTo(x0 + H * 0.035 + H * 0.06 * (k - 0.5) * 2, y0 + H * 0.035 - H * 0.08 * (k - 0.5) * 2); g.stroke(); } });
  if (n >= 3) T(g, "3 A DAY", W / 2, H * 0.9, H * 0.08, RED);
};
/** USA: the delivery week, one truck day circled (k draws the circle) */
export const drawWeek = (g: CanvasRenderingContext2D, W: number, H: number, k: number) => {
  frameBoard(g, W, H, "#f4ecd8"); g.fillStyle = "#b8321e"; g.fillRect(W * 0.025, W * 0.025, W * 0.95, H * 0.18); T(g, "DELIVERY DAY", W / 2, H * 0.115, H * 0.075, "#ffffff", SANS, "900", "center", W * 0.86);
  const D = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];
  D.forEach((d, i) => { const c = i % 4, r = Math.floor(i / 4), x = W * (0.16 + c * 0.227), y = H * (0.36 + r * 0.24); g.strokeStyle = "#8a7a6a"; g.lineWidth = W * 0.008; g.strokeRect(x - W * 0.1, y - H * 0.09, W * 0.2, H * 0.18); T(g, d, x, y - H * 0.03, H * 0.055, INKC);
    if (i === 0) T(g, "TRUCK", x, y + H * 0.045, H * 0.04, "#b8321e", SANS, "900"); });
  if (k > 0) { g.strokeStyle = "#b8321e"; g.lineWidth = W * 0.02; g.beginPath(); g.ellipse(W * 0.16, H * 0.36, W * 0.12, H * 0.11, 0, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ease(k)); g.stroke(); }
  T(g, "ONCE A WEEK", W / 2, H * 0.9, H * 0.07, "#b8321e");
};
// a simple Japan outline in unit coords (0..1 of the map box), north-east up
const HONSHU: [number, number][] = [[0.18, 0.86], [0.26, 0.8], [0.36, 0.76], [0.46, 0.73], [0.55, 0.72], [0.62, 0.66], [0.66, 0.58], [0.7, 0.5], [0.72, 0.42], [0.72, 0.34], [0.76, 0.3], [0.74, 0.25], [0.68, 0.26], [0.63, 0.33], [0.6, 0.42], [0.56, 0.5], [0.5, 0.56], [0.44, 0.6], [0.36, 0.64], [0.27, 0.7], [0.2, 0.75], [0.15, 0.81]];
const HOKKAIDO: [number, number][] = [[0.68, 0.2], [0.74, 0.12], [0.8, 0.06], [0.86, 0.1], [0.92, 0.12], [0.86, 0.18], [0.8, 0.2], [0.74, 0.22]];
const KYUSHU: [number, number][] = [[0.1, 0.84], [0.16, 0.83], [0.18, 0.9], [0.14, 0.96], [0.08, 0.93]];
const SHIKOKU: [number, number][] = [[0.26, 0.84], [0.36, 0.81], [0.38, 0.85], [0.28, 0.88]];
const TOKYO: [number, number] = [0.63, 0.6];
/** point-in-polygon (even-odd) */
const inPoly = (x: number, y: number, poly: [number, number][]) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c; } return c; };
/** store dots: only points on land, nearest Tokyo first (they spread out from the capital as the count grows) */
let LAND: [number, number][] | null = null;
const landDots = () => {
  if (LAND) return LAND;
  const polys = [HONSHU, HOKKAIDO, KYUSHU, SHIKOKU], out: [number, number, number][] = [];
  for (let i = 0; out.length < 320 && i < 40000; i++) { const x = rnd(i, 11), y = rnd(i, 12); if (!polys.some((p) => inPoly(x, y, p))) continue;
    // shrink toward the polygon interior: also require a small neighbourhood on land so dots never overhang the coast
    const e = 0.012; if (![[e, 0], [-e, 0], [0, e], [0, -e]].every(([dx, dy]) => polys.some((p) => inPoly(x + dx, y + dy, p)))) continue;
    const d = Math.hypot(x - TOKYO[0], (y - TOKYO[1]) * 1.2) + 0.08 * rnd(i, 13); out.push([x, y, d]); }
  out.sort((a, b) => a[2] - b[2]); LAND = out.map(([x, y]) => [x, y]); return LAND;
};
/** the store map: dots spread from Tokyo; n = stores shown (0..2000) */
export const drawMap = (g: CanvasRenderingContext2D, W: number, H: number, n: number, year = "1985") => {
  frameBoard(g, W, H, "#e8f2f8"); T(g, "STORES IN JAPAN", W / 2, H * 0.075, H * 0.06, INKC, SANS, "900", "center", W * 0.86);
  const mx = W * 0.06, my = H * 0.14, mw = W * 0.88, mh = H * 0.7;
  for (const poly of [HONSHU, HOKKAIDO, KYUSHU, SHIKOKU]) { g.beginPath(); poly.forEach(([x, y], i) => (i ? g.lineTo(mx + x * mw, my + y * mh) : g.moveTo(mx + x * mw, my + y * mh))); g.closePath(); g.fillStyle = "#b8d8a0"; g.fill(); g.strokeStyle = INKC; g.lineWidth = W * 0.008; g.stroke(); }
  const shown = Math.floor(Math.min(1, n / 2000) * 320), pts = landDots();
  for (let i = 0; i < shown && i < pts.length; i++) { const [x, y] = pts[i]; g.fillStyle = RED; g.beginPath(); g.arc(mx + x * mw, my + y * mh, W * 0.009, 0, 7); g.fill(); }
  g.fillStyle = INKC; g.beginPath(); g.arc(mx + TOKYO[0] * mw, my + TOKYO[1] * mh, W * 0.016, 0, 7); g.fill();
  T(g, `${Math.round(n).toLocaleString("en-US")}${n >= 2000 ? "+" : ""}`, W * 0.3, H * 0.3, H * 0.1, RED); T(g, year, W * 0.3, H * 0.39, H * 0.05, INKC, SANS, "800");
};
/** profit by franchise: bars grow, Japan towers (k 0..1), crown at the end */
export const drawProfit = (g: CanvasRenderingContext2D, W: number, H: number, k: number) => {
  frameBoard(g, W, H); T(g, "MOST PROFITABLE", W / 2, H * 0.08, H * 0.065, INKC, SANS, "900", "center", W * 0.86); T(g, "7-ELEVEN FRANCHISE", W / 2, H * 0.145, H * 0.045, "#5a5a64", SANS, "800");
  const bars: [string, number, string][] = [["CANADA", 0.22, "#8a9aa8"], ["U.K.", 0.16, "#8a9aa8"], ["TAIWAN", 0.2, "#8a9aa8"], ["JAPAN", 0.9, RED]];
  const base = H * 0.86, top = H * 0.24;
  bars.forEach(([nm, v, c], i) => { const x = W * (0.17 + i * 0.22), h = (base - top) * v * ease(k * 1.4 - (i === 3 ? 0.35 : 0)); g.fillStyle = c; g.fillRect(x - W * 0.07, base - h, W * 0.14, h); g.strokeStyle = INKC; g.lineWidth = W * 0.008; g.strokeRect(x - W * 0.07, base - h, W * 0.14, h);
    T(g, nm, x, base + H * 0.045, H * 0.038, INKC, SANS, "900", "center", W * 0.2);
    if (i === 3 && k > 0.85) { const cy = base - h - H * 0.06; g.fillStyle = GOLDC; g.beginPath(); g.moveTo(x - W * 0.07, cy + H * 0.04); g.lineTo(x - W * 0.07, cy - H * 0.02); g.lineTo(x - W * 0.035, cy + H * 0.01); g.lineTo(x, cy - H * 0.04); g.lineTo(x + W * 0.035, cy + H * 0.01); g.lineTo(x + W * 0.07, cy - H * 0.02); g.lineTo(x + W * 0.07, cy + H * 0.04); g.closePath(); g.fill(); g.strokeStyle = INKC; g.stroke(); T(g, "No.1", x - W * 0.17, cy, H * 0.06, RED); } });
  g.fillStyle = INKC; g.fillRect(W * 0.06, base, W * 0.88, H * 0.008);
};
/** Dallas debt: a red line climbs off the chart (k 0..1) */
export const drawDebt = (g: CanvasRenderingContext2D, W: number, H: number, k: number) => {
  frameBoard(g, W, H, "#f4ecd8"); T(g, "DEBT", W / 2, H * 0.09, H * 0.08, "#b8321e");
  const x0 = W * 0.12, x1 = W * 0.9, y0 = H * 0.78, y1 = H * 0.2; g.strokeStyle = INKC; g.lineWidth = W * 0.01; g.beginPath(); g.moveTo(x0, y1); g.lineTo(x0, y0); g.lineTo(x1, y0); g.stroke();
  ["'85", "'87", "'89", "'90"].forEach((s, i) => T(g, s, x0 + (x1 - x0) * (0.1 + i * 0.28), y0 + H * 0.04, H * 0.035, "#5a5a64"));
  const N = 40, kk = ease(k); g.strokeStyle = "#d4232a"; g.lineWidth = W * 0.022; g.lineCap = "round"; g.lineJoin = "round"; g.beginPath();
  for (let i = 0; i <= N * kk; i++) { const u = i / N, x = x0 + (x1 - x0) * u, y = y0 - (y0 - y1) * (0.05 + 0.15 * u + (u > 0.35 ? 1.1 * Math.pow((u - 0.35) / 0.65, 1.6) : 0)) + 6 * Math.sin(i * 1.7); i ? g.lineTo(x, Math.max(H * 0.17, y)) : g.moveTo(x, y); }
  g.stroke();
  if (k > 0.6) { g.globalAlpha = ease((k - 0.6) / 0.3); T(g, "$ BILLIONS", W / 2, H * 0.91, H * 0.085, "#b8321e"); g.globalAlpha = 1; }
};
/** ownership pie: Japan's share sweeps to 70% (k 0..1) */
export const drawOwn = (g: CanvasRenderingContext2D, W: number, H: number, k: number) => {
  frameBoard(g, W, H); T(g, "WHO OWNS 7-ELEVEN?", W / 2, H * 0.085, H * 0.06, INKC, SANS, "900", "center", W * 0.88);
  const cx = W / 2, cy = H * 0.5, r = W * 0.33, a0 = -Math.PI / 2, kk = ease(k);
  g.fillStyle = "#c8ccd4"; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill(); g.strokeStyle = INKC; g.lineWidth = W * 0.012; g.stroke();
  if (kk > 0) { g.fillStyle = RED; g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, r, a0, a0 + Math.PI * 2 * 0.7 * kk); g.closePath(); g.fill(); g.stroke(); }
  T(g, `${Math.round(70 * kk)}%`, cx + r * 0.22, cy + r * 0.05, H * 0.11, "#ffffff"); T(g, "JAPAN", cx + r * 0.22, cy + r * 0.32, H * 0.05, "#ffffff");
  T(g, "1991", W / 2, H * 0.92, H * 0.07, INKC);
};

// ---------------- fx cards ----------------
/** a little flag on a stick (held 2D): "us" or "jp" */
export const drawFlag2D = (g: CanvasRenderingContext2D, x: number, y: number, kind: "us" | "jp", t: number, s = 1) => {
  g.save(); g.translate(x, y); g.scale(s, s);
  g.strokeStyle = INKC; g.lineWidth = 10; g.lineCap = "round"; g.beginPath(); g.moveTo(0, 30); g.lineTo(0, -250); g.stroke();
  const w = 190, h = 124, wave = (u: number) => 8 * Math.sin(t * 7 + u * 5) * u;
  g.beginPath(); g.moveTo(4, -250); for (let i = 0; i <= 10; i++) g.lineTo(4 + (w * i) / 10, -250 + wave(i / 10)); for (let i = 10; i >= 0; i--) g.lineTo(4 + (w * i) / 10, -250 + h + wave(i / 10)); g.closePath();
  g.save(); g.clip();
  if (kind === "jp") { g.fillStyle = "#fbfbf6"; g.fillRect(0, -260, w + 10, h + 30); g.fillStyle = "#c8102e"; g.beginPath(); g.arc(4 + w / 2, -250 + h / 2 + wave(0.5), h * 0.3, 0, 7); g.fill(); }
  else { for (let i = 0; i < 7; i++) { g.fillStyle = i % 2 ? "#fbfbf6" : "#b22234"; g.fillRect(0, -260 + i * (h / 7) + 10, w + 10, h / 7 + 1); } g.fillStyle = "#3c3b6e"; g.fillRect(0, -260, w * 0.45, h * 0.55 + 10);
    g.fillStyle = "#fbfbf6"; for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) { g.beginPath(); g.arc(14 + c * 20, -244 + r * 20, 3.5, 0, 7); g.fill(); } }
  g.restore();
  g.beginPath(); g.moveTo(4, -250); for (let i = 0; i <= 10; i++) g.lineTo(4 + (w * i) / 10, -250 + wave(i / 10)); for (let i = 10; i >= 0; i--) g.lineTo(4 + (w * i) / 10, -250 + h + wave(i / 10)); g.closePath(); g.strokeStyle = INKC; g.lineWidth = 7; g.stroke();
  g.restore();
};
/** sparkle burst (k 0..1 grows then twinkles) */
export const fxSparkle = (p: Pen, k: number) => { const g = p.g, W = g.canvas.width;
  for (let i = 0; i < 5; i++) { const a = rnd(i, 1) * 6.283, d = W * (0.12 + 0.28 * rnd(i, 2)), x = W / 2 + Math.cos(a) * d, y = W / 2 + Math.sin(a) * d, r = W * (0.05 + 0.07 * rnd(i, 3)) * (0.6 + 0.4 * Math.sin(k * 9 + i * 2)) * ease(k * 3);
    g.fillStyle = i % 2 ? "#fff6c8" : "#ffffff"; g.strokeStyle = INKC; g.lineWidth = W * 0.012; g.beginPath(); for (let j = 0; j < 8; j++) { const aa = (j / 8) * 6.283, rr = j % 2 ? r * 0.3 : r; g[j ? "lineTo" : "moveTo"](x + Math.cos(aa) * rr, y + Math.sin(aa) * rr); } g.closePath(); g.fill(); g.stroke(); } };
/** the BANKRUPT stamp (k 0..1 slam: big -> settle) */
export const fxStamp = (p: Pen) => { const g = p.g, W = g.canvas.width, H = g.canvas.height;
  g.save(); g.translate(W / 2, H / 2); g.rotate(-0.18); g.strokeStyle = "#d4232a"; g.lineWidth = H * 0.08; g.strokeRect(-W * 0.44, -H * 0.36, W * 0.88, H * 0.72);
  g.globalAlpha = 0.92; T(g, "BANKRUPT", 0, H * 0.03, H * 0.44, "#d4232a", SANS, "900", "center", W * 0.8); g.restore(); };
/** an onigiri held in a hand (2D) */
export const drawOnigiri2D = (g: CanvasRenderingContext2D, x: number, y: number, s = 1) => { g.save(); g.translate(x, y); g.scale(s, s);
  g.beginPath(); g.moveTo(0, -78); g.quadraticCurveTo(10, -84, 18, -72); g.lineTo(66, 20); g.quadraticCurveTo(72, 38, 52, 40); g.lineTo(-52, 40); g.quadraticCurveTo(-72, 38, -66, 20); g.lineTo(-18, -72); g.quadraticCurveTo(-10, -84, 0, -78); g.closePath();
  g.fillStyle = "#fbfaf2"; g.fill(); g.strokeStyle = INKC; g.lineWidth = 7; g.stroke();
  g.fillStyle = "#1e2a22"; g.beginPath(); g.rect(-26, -6, 52, 46); g.fill(); g.stroke(); g.restore(); };
/** a briefcase held at the side (2D) */
export const drawCase2D = (g: CanvasRenderingContext2D, x: number, y: number) => { g.save(); g.translate(x, y);
  g.strokeStyle = INKC; g.lineWidth = 8; g.beginPath(); g.roundRect(-30, -14, 60, 26, 10); g.stroke();
  g.fillStyle = "#5a3a26"; g.beginPath(); g.roundRect(-88, 8, 176, 120, 12); g.fill(); g.stroke(); g.fillStyle = "#c8a050"; g.fillRect(-60, 16, 18, 14); g.fillRect(42, 16, 18, 14); g.restore(); };
/** a binder held open-handed (2D) */
export const drawBinder2D = (g: CanvasRenderingContext2D, x: number, y: number) => { g.save(); g.translate(x, y - 40);
  g.fillStyle = "#2a3a6a"; g.strokeStyle = INKC; g.lineWidth = 7; g.beginPath(); g.rect(-70, -96, 140, 192); g.fill(); g.stroke();
  T(g, "U.S.A.", 0, -60, 26, "#e8c860"); T(g, "STORE", 0, -16, 32, "#ffffff"); T(g, "MANUAL", 0, 20, 32, "#ffffff"); g.restore(); };
/** a plastic crate of rice balls carried by the driver (2D) */
export const drawCrate2D = (g: CanvasRenderingContext2D, x: number, y: number) => { g.save(); g.translate(x, y);
  g.fillStyle = "#2a7a4a"; g.strokeStyle = INKC; g.lineWidth = 7; g.beginPath(); g.rect(-110, -30, 220, 100); g.fill(); g.stroke();
  for (let i = 0; i < 4; i++) { g.fillStyle = "rgba(0,0,0,0.25)"; g.fillRect(-96 + i * 52, 0, 36, 50); }
  for (let i = 0; i < 4; i++) drawOnigiri2D(g, -78 + i * 52, -36, 0.42); g.restore(); };
void cyl; void phong;
