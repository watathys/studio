// Ported from the Lantern Pro engine: templates/lantern-pro/kfc-kit/lawsonkit.ts
// (c) Thys; engine lineage MIT, see packages/renderer/LICENSE and THIRD_PARTY_NOTICES.md. Do not import from the reference folder at runtime.
// Lawson short (lantern-pro): the stores, props and boards, all original. Brands appear only as plain words
// ("LAWSON", "LAWSON'S", "DAIRY MART", "7-ELEVEN", "DAIEI") on plain boards: no logos, no milk-can mark, no trade dress.
//  LFront(era): a one-storey shop front (front face at z = 0 facing +z, centred on x = 0, 8 m wide), same build as the
//    7-Eleven kit's Storefront:  "now"  = today's bright Japanese store at night;  "jp75" = 1975 first store in Japan
//    (noren, opening flowers, 開店 banner);  "oh" = an Ohio brick corner store (1950s-80s) whose sign can be wiped to
//    DAIRY MART (setSign(k)).
//  3D props: milk bottle, wire milk crate, bread loaf, egg carton, chip-dip tub, hot-snack case (fried chicken),
//    coffee machine + cup, a stack of rule binders, a newspaper box, a flatbed truck, a water tower.
//  Boards: Ohio store map (dots inside the outline), Japan map for the big screen (dots on land), midnight clock,
//    giant-supermarket blueprint, REJECTED stamp, 1985 front page, SOLD banner, plaques; 2D held props.
import * as THREE from "three";
import { rnd } from "../../engine/paintkit";
import { lam, phong, box, cyl, sh, ctex, SANS, JP, Pane } from "../../engine/pockyprops";
import { Pen } from "../../engine/toon";
import { T, INKC, RED, CREAM } from "../seven/konbini";

export const LBLUE = "#1f5fb4", LBLUE_D = "#14407e", MILKW = "#fbfaf4";
const ease = (x: number) => { const u = Math.max(0, Math.min(1, x)); return u * u * (3 - 2 * u); };
const frameBoard = (g: CanvasRenderingContext2D, W: number, H: number, bg = CREAM) => { g.fillStyle = bg; g.fillRect(0, 0, W, H); g.strokeStyle = INKC; g.lineWidth = W * 0.025; g.strokeRect(W * 0.0125, W * 0.0125, W - W * 0.025, H - W * 0.025); };

// ---------------- signs ----------------
export type LEra = "now" | "jp75" | "oh";
/** the fascia sign (landscape 7.6 x 0.78) */
export const drawLSign = (g: CanvasRenderingContext2D, W: number, H: number, era: LEra) => {
  if (era === "oh") {
    g.fillStyle = "#f6efdc"; g.fillRect(0, 0, W, H); g.strokeStyle = LBLUE_D; g.lineWidth = H * 0.08; g.strokeRect(H * 0.04, H * 0.04, W - H * 0.08, H - H * 0.08);
    T(g, "LAWSON'S", W * 0.4, H * 0.54, H * 0.66, LBLUE_D, SANS, "900", "center", W * 0.56); T(g, "DAIRY STORE", W * 0.82, H * 0.54, H * 0.3, RED, SANS, "900", "center", W * 0.28);
    return;
  }
  g.fillStyle = LBLUE; g.fillRect(0, 0, W, H); g.strokeStyle = "#ffffff"; g.lineWidth = H * 0.05; g.strokeRect(H * 0.08, H * 0.08, W - H * 0.16, H - H * 0.16);
  T(g, "LAWSON", W * 0.36, H * 0.54, H * 0.64, "#ffffff", SANS, "900", "center", W * 0.56);
  T(g, "ローソン", W * 0.8, H * 0.52, H * 0.34, "#e6f0ff", JP, "800", "center", W * 0.3);
};
export const drawDairyMart = (g: CanvasRenderingContext2D, W: number, H: number) => {
  g.fillStyle = "#fbfbf6"; g.fillRect(0, 0, W, H); g.fillStyle = "#c8282e"; g.fillRect(0, H * 0.78, W, H * 0.22); g.strokeStyle = INKC; g.lineWidth = H * 0.06; g.strokeRect(H * 0.03, H * 0.03, W - H * 0.06, H - H * 0.06);
  T(g, "DAIRY MART", W / 2, H * 0.44, H * 0.6, "#c8282e", SANS, "900", "center", W * 0.8);
};
/** the Ohio sign mid-wipe: k 0 = LAWSON'S, 1 = DAIRY MART (the new panel slides in from the left) */
export const drawOhioSign = (g: CanvasRenderingContext2D, W: number, H: number, k: number) => {
  drawLSign(g, W, H, "oh"); if (k <= 0) return; const x = W * ease(k);
  g.save(); g.beginPath(); g.rect(0, 0, x, H); g.clip(); drawDairyMart(g, W, H); g.restore();
  if (k < 1) { g.fillStyle = INKC; g.fillRect(x - H * 0.05, 0, H * 0.1, H); }
};

const shelfTex = (seed: number, night: boolean, retro = false) => ctex(512, 256, (g) => {
  g.fillStyle = night ? "#fff8ea" : retro ? "#f2e8d4" : "#e8f0f4"; g.fillRect(0, 0, 512, 256);
  for (let s = 0; s < 4; s++) { g.fillStyle = retro ? "#a8845a" : "#c8ccd4"; g.fillRect(0, 60 + s * 52, 512, 6);
    for (let k = 0; k < 18; k++) { g.fillStyle = (retro ? ["#fbfaf4", "#d8a04a", "#c8282e", "#4a6aa8", "#f2d27a", "#fbfaf4"] : ["#1f5fb4", "#d4232a", "#f2c23a", "#4aa86a", "#e070a0", "#f08a3a", "#ffffff"])[(k + s + seed) % (retro ? 6 : 7)]; g.fillRect(8 + k * 28, 30 + s * 52, 20, 30 + 4 * rnd(k + s * 17 + seed, 1)); } }
  g.fillStyle = "rgba(255,255,255,0.35)"; g.fillRect(0, 0, 512, 22);
  g.strokeStyle = "#2a2a34"; g.lineWidth = 10; g.strokeRect(0, 0, 512, 256);
});
const brickTex = () => ctex(512, 512, (g) => { g.fillStyle = "#b8604a"; g.fillRect(0, 0, 512, 512);
  for (let r = 0; r < 16; r++) for (let c = 0; c < 8; c++) { const x = c * 64 + (r % 2 ? 32 : 0), y = r * 32; g.fillStyle = ["#b05a44", "#c06a50", "#a85440", "#b8664c"][(r * 3 + c) % 4]; g.fillRect(x + 3, y + 3, 58, 26); }
  g.fillStyle = "rgba(255,255,255,0.05)"; g.fillRect(0, 0, 512, 512); }, [3, 1.5]);

export class LFront {
  root = new THREE.Group(); sign: Pane; era: LEra; flowers = new THREE.Group(); soldCard: THREE.Mesh | null = null;
  constructor(era: LEra) {
    this.era = era; const R = this.root, night = era === "now", oh = era === "oh";
    const wallM = oh ? lam({ map: brickTex() }) : lam({ color: era === "jp75" ? "#e8e0d0" : "#f2f2ee" });
    R.add(box(8, 3.4, 6, wallM, 0, 1.7, -3.02));
    R.add(box(8.3, 0.18, 6.3, lam({ color: oh ? "#6a4a3a" : "#5a5a64" }), 0, 3.48, -3.0));
    const winM = (seed: number) => new THREE.MeshBasicMaterial({ map: shelfTex(seed, night, oh), color: night ? new THREE.Color(1.5, 1.5, 1.45) : new THREE.Color(1.0, 1.0, 1.0) });
    for (const [x, w, s] of [[-2.25, 3.1, 1], [2.9, 1.8, 4]] as const) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, 1.9), winM(s)); m.position.set(x, 1.35, 0.01); R.add(m); }
    const frameM = lam({ color: oh ? "#f2ece0" : "#3a3e48" });
    R.add(box(8.05, 0.12, 0.12, frameM, 0, 0.36, 0.04), box(8.05, 0.12, 0.12, frameM, 0, 2.34, 0.04));
    for (const x of [-3.9, -0.65, 0.65, 2.0, 3.9]) R.add(box(0.12, 2.1, 0.12, frameM, x, 1.35, 0.04));
    R.add(box(8.0, 0.36, 0.06, lam({ color: oh ? "#8a4a3a" : "#c8ccd4" }), 0, 0.18, 0.03));
    const doorGlow = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 2.1), new THREE.MeshBasicMaterial({ color: night ? new THREE.Color(1.7, 1.65, 1.5) : new THREE.Color(0.95, 0.93, 0.88) })); doorGlow.position.set(0, 1.3, 0.005); R.add(doorGlow);
    const door = new THREE.Group(); door.position.set(-0.6, 0, 0.06); R.add(door);
    door.add(box(0.06, 2.1, 0.05, frameM, 0.03, 1.3, 0), box(0.06, 2.1, 0.05, frameM, 1.17, 1.3, 0), box(1.2, 0.06, 0.05, frameM, 0.6, 0.27, 0), box(1.2, 0.06, 0.05, frameM, 0.6, 2.33, 0));
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 2.0), phong({ color: "#e8f4ff", transparent: true, opacity: 0.18, specular: "#ffffff", shininess: 140, depthWrite: false })); gl.position.set(0.6, 1.3, 0.01); door.add(gl);
    R.add(box(8.2, 0.95, 0.2, lam({ color: oh ? "#2a3a5a" : "#2a2e38" }), 0, 2.95, 0.08));
    this.sign = new Pane(7.6, 0.78, 1400, night ? 1.6 : 1.0, night); this.sign.mesh.position.set(0, 2.95, 0.2); R.add(this.sign.mesh);
    this.sign.set("s", (g, W, H) => drawLSign(g, W, H, era));
    if (oh) {
      // a striped awning over the windows, a bench, a stack of milk crates, an OPEN card, a SOLD banner (hidden)
      const awT = ctex(512, 128, (g) => { for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? "#fbfaf4" : LBLUE; g.fillRect(i * 32, 0, 32, 128); } g.fillStyle = "rgba(0,0,0,0.15)"; g.fillRect(0, 110, 512, 18); });
      const aw = new THREE.Mesh(new THREE.PlaneGeometry(7.8, 0.9), lam({ map: awT, side: THREE.DoubleSide })); aw.rotation.x = -1.0; aw.position.set(0, 2.25, 0.42); R.add(aw);
      const bm = lam({ color: "#5a3a26" }); R.add(box(1.6, 0.08, 0.4, bm, 2.8, 0.45, 0.6), box(0.08, 0.45, 0.35, bm, 2.1, 0.22, 0.6), box(0.08, 0.45, 0.35, bm, 3.5, 0.22, 0.6));
      for (let k = 0; k < 3; k++) { const c = makeMilkCrate(k); c.position.set(-3.3, k * 0.29, 0.5); c.rotation.y = 0.1 * k; R.add(c); }
      const op = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.45), lam({ map: ctex(400, 200, (g) => { g.fillStyle = "#fff6e0"; g.fillRect(0, 0, 400, 200); g.strokeStyle = RED; g.lineWidth = 10; g.strokeRect(5, 5, 390, 190); T(g, "OPEN", 200, 70, 70, RED); T(g, "MILK · BREAD · EGGS", 200, 145, 34, INKC); }) }));
      op.position.set(2.9, 1.9, 0.03); R.add(op);
      const sold = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.9), lam({ map: ctex(780, 270, (g) => { g.fillStyle = "#fff8e8"; g.fillRect(0, 0, 780, 270); g.strokeStyle = RED; g.lineWidth = 18; g.strokeRect(9, 9, 762, 252); T(g, "SOLD", 390, 140, 190, RED); }) }));
      sold.position.set(-2.25, 1.45, 0.06); sold.rotation.z = -0.06; sold.visible = false; R.add(sold); this.soldCard = sold;
    } else if (era === "jp75") {
      const nT = ctex(512, 256, (g) => { g.fillStyle = LBLUE_D; g.fillRect(0, 0, 512, 256); for (let i = 1; i < 4; i++) g.clearRect(i * 128 - 3, 90, 6, 166); T(g, "ローソン", 256, 50, 48, "#ffffff", JP, "800"); });
      const noren = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.62), lam({ map: nT, transparent: true, side: THREE.DoubleSide })); noren.position.set(0, 2.05, 0.12); R.add(noren);
      for (const x of [-3.0, 3.1]) this.flowers.add(...flowerStand(x, 1.1));
      const bT = ctex(160, 640, (g) => { g.fillStyle = RED; g.fillRect(0, 0, 160, 640); g.strokeStyle = "#ffe8a0"; g.lineWidth = 10; g.strokeRect(5, 5, 150, 630); ["新", "装", "開", "店"].forEach((c, i) => T(g, c, 80, 90 + i * 150, 120, "#ffffff", JP, "900")); });
      const bn = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 1.7), lam({ map: bT, side: THREE.DoubleSide })); bn.position.set(-1.5, 1.4, 0.35); this.flowers.add(bn, cyl(0.02, 0.02, 2.5, lam({ color: "#8a8e96" }), -1.75, 1.25, 0.35, 6));
      R.add(this.flowers);
    } else {
      R.add(box(0.5, 0.6, 0.35, lam({ color: "#5a5a64" }), -3.6, 0.3, 0.45));
      for (let k = 0; k < 3; k++) R.add(box(0.36, 0.7, 0.4, lam({ color: [LBLUE, "#4aa86a", "#e8e4dc"][k] }), 2.5 + k * 0.42, 0.35, 0.5));
      const lamp = new THREE.PointLight("#f0f6ff", 22, 9, 1.4); lamp.position.set(0, 2.6, 1.6); R.add(lamp);
    }
    sh(R);
  }
  /** Ohio only: 0 = LAWSON'S, 1 = DAIRY MART */
  setSign(k: number) { this.sign.set(`o${Math.round(k * 100)}`, (g, W, H) => drawOhioSign(g, W, H, k)); }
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

// ---------------- 3D props ----------------
/** a glass quart milk bottle, ~24 cm (s = 1), white milk, foil cap */
export const makeMilkBottle = (s = 1) => {
  const g = new THREE.Group(), pts: THREE.Vector2[] = [];
  const prof: [number, number][] = [[0, 0], [0.042, 0], [0.046, 0.01], [0.046, 0.13], [0.04, 0.165], [0.026, 0.2], [0.024, 0.225], [0.027, 0.232], [0.027, 0.24], [0, 0.24]];
  for (const [r, y] of prof) pts.push(new THREE.Vector2(r * s, y * s));
  g.add(new THREE.Mesh(new THREE.LatheGeometry(pts, 20), phong({ color: MILKW, specular: "#ffffff", shininess: 90 })));
  const cap = cyl(0.028 * s, 0.028 * s, 0.014 * s, lam({ color: LBLUE }), 0, 0.24 * s, 0, 14); g.add(cap);
  const lbl = new THREE.Mesh(new THREE.CylinderGeometry(0.0465 * s, 0.0465 * s, 0.05 * s, 20, 1, true), lam({ map: ctex(256, 64, (c) => { c.fillStyle = MILKW; c.fillRect(0, 0, 256, 64); c.fillStyle = LBLUE; c.fillRect(0, 0, 256, 12); c.fillRect(0, 52, 256, 12); T(c, "MILK", 64, 33, 30, LBLUE_D); T(c, "MILK", 192, 33, 30, LBLUE_D); }) }));
  lbl.position.y = 0.075 * s; g.add(lbl);
  return sh(g);
};
/** a wire crate holding 6 milk bottles (0.42 x 0.29 x 0.3) */
export const makeMilkCrate = (seed = 0) => {
  const g = new THREE.Group(), m = lam({ color: "#8a8e96" });
  g.add(box(0.42, 0.02, 0.3, m, 0, 0.01, 0));
  for (const z of [-0.15, 0.15]) g.add(box(0.42, 0.02, 0.012, m, 0, 0.27, z), box(0.42, 0.02, 0.012, m, 0, 0.12, z));
  for (const x of [-0.21, 0.21]) g.add(box(0.012, 0.02, 0.3, m, x, 0.27, 0), box(0.012, 0.02, 0.3, m, x, 0.12, 0));
  for (const x of [-0.21, 0, 0.21]) for (const z of [-0.15, 0.15]) g.add(box(0.012, 0.28, 0.012, m, x, 0.14, z));
  const b = makeMilkBottle(1);
  for (let i = 0; i < 6; i++) { const c = b.clone(); c.position.set(-0.13 + (i % 3) * 0.13, 0.02, -0.07 + Math.floor(i / 3) * 0.14); c.rotation.y = rnd(i + seed, 1); g.add(c); }
  return sh(g);
};
export const makeBread = () => { const g = new THREE.Group();
  const loaf = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.16, 6, 14), lam({ color: "#d89a4a" })); loaf.rotation.z = Math.PI / 2; loaf.scale.set(1, 1, 0.85); loaf.position.y = 0.07; g.add(loaf);
  const bag = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.078, 0.2, 16, 1, true), lam({ map: ctex(256, 96, (c) => { c.fillStyle = "rgba(250,248,240,0.0)"; c.clearRect(0, 0, 256, 96); c.fillStyle = "#fbfaf4"; c.fillRect(0, 30, 256, 36); T(c, "BREAD", 128, 48, 28, RED); }), transparent: true })); bag.rotation.z = Math.PI / 2; bag.position.y = 0.075; g.add(bag);
  return sh(g); };
export const makeEggs = () => { const g = new THREE.Group(), m = lam({ color: "#e8dcc4" });
  g.add(box(0.3, 0.05, 0.12, m, 0, 0.025, 0));
  for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.024, 12, 10), lam({ color: "#f6ecd8" })); e.scale.y = 1.3; e.position.set(-0.125 + i * 0.05, 0.065, -0.028 + j * 0.056); g.add(e); }
  const lid = box(0.3, 0.012, 0.12, m, 0, 0.1, -0.11); lid.rotation.x = -1.2; g.add(lid);
  const tag = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.05), lam({ map: ctex(256, 64, (c) => { c.fillStyle = "#e8dcc4"; c.fillRect(0, 0, 256, 64); T(c, "EGGS", 128, 34, 40, "#8a5a2a"); }) })); tag.position.set(0, 0.03, 0.061); g.add(tag);
  return sh(g); };
export const makeDip = () => { const g = new THREE.Group();
  const lbl = ctex(512, 128, (c) => { c.fillStyle = "#fbfaf4"; c.fillRect(0, 0, 512, 128); c.fillStyle = LBLUE; c.fillRect(0, 0, 512, 26); c.fillRect(0, 102, 512, 26); T(c, "CHIP DIP", 128, 64, 46, LBLUE_D); T(c, "CHIP DIP", 384, 64, 46, LBLUE_D); });
  const tub = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.09, 24), [lam({ map: lbl }), lam({ color: LBLUE }), lam({ color: "#fbfaf4" })]); tub.position.y = 0.045; g.add(tub);
  g.add(cyl(0.074, 0.074, 0.012, lam({ color: LBLUE }), 0, 0.095, 0, 24));
  return sh(g); };
/** a hot-snack warmer case on a counter (0.8 x 0.5 x 0.45): golden fried chicken in paper cups, a lit sign */
export const makeHotCase = () => { const g = new THREE.Group();
  g.add(box(0.8, 0.06, 0.45, lam({ color: "#c8ccd4" }), 0, 0.03, 0), box(0.8, 0.06, 0.45, lam({ color: "#c8ccd4" }), 0, 0.5, 0));
  for (const x of [-0.4, 0.4]) g.add(box(0.02, 0.5, 0.45, phong({ color: "#e8f4ff", transparent: true, opacity: 0.25, depthWrite: false }), x, 0.27, 0));
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 0.42), phong({ color: "#fff4e0", transparent: true, opacity: 0.12, specular: "#ffffff", shininess: 140, depthWrite: false })); glass.position.set(0, 0.27, 0.226); g.add(glass);
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 0.42), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.15, 0.7) })); glow.position.set(0, 0.27, -0.222); g.add(glow);
  const nug = lam({ color: "#d8902a" }), cup = lam({ color: "#e8402a" });
  for (const y of [0.06, 0.28]) for (let k = 0; k < 4; k++) { const cx = -0.28 + k * 0.19; g.add(cyl(0.05, 0.04, 0.08, cup, cx, y + 0.04, 0.02, 12));
    for (let n = 0; n < 4; n++) { const s = new THREE.Mesh(new THREE.DodecahedronGeometry(0.03, 0), nug); s.position.set(cx + (n % 2 - 0.5) * 0.04, y + 0.1 + (n > 1 ? 0.025 : 0), 0.02 + (n % 2 ? 0.015 : -0.015)); s.rotation.set(n, n * 2, 0); g.add(s); } }
  const tag = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.14), new THREE.MeshBasicMaterial({ map: ctex(512, 90, (c) => { c.fillStyle = "#e8402a"; c.fillRect(0, 0, 512, 90); T(c, "からあげ  FRIED CHICKEN", 256, 47, 40, "#ffffff", JP, "900", "center", 490); }) })); tag.position.set(0, 0.62, 0.0); g.add(tag);
  return sh(g); };
/** a self-serve coffee machine (0.45 wide, 0.75 tall) with a cup that fills (setFill) */
export class Coffee {
  root = new THREE.Group(); private liquid: THREE.Mesh; private stream: THREE.Mesh;
  constructor() { const g = this.root;
    g.add(box(0.45, 0.75, 0.34, lam({ color: "#d8dce4" }), 0, 0.375, -0.06), box(0.45, 0.2, 0.2, lam({ color: "#d8dce4" }), 0, 0.65, 0.2), box(0.42, 0.05, 0.24, lam({ color: "#5a5e68" }), 0, 0.025, 0.2));
    g.add(box(0.4, 0.42, 0.02, lam({ color: "#2a2e38" }), 0, 0.27, 0.115));
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.17), new THREE.MeshBasicMaterial({ map: ctex(360, 170, (c) => { c.fillStyle = "#8a5a32"; c.fillRect(0, 0, 360, 170); T(c, "COFFEE", 180, 64, 60, "#ffffff"); T(c, "コーヒー", 180, 130, 40, "#ffe8c0", JP, "800"); }), color: new THREE.Color(1.3, 1.3, 1.3) })); scr.position.set(0, 0.65, 0.302); g.add(scr);
    g.add(cyl(0.022, 0.016, 0.05, lam({ color: "#2a2e38" }), 0, 0.525, 0.2, 10));
    const cupM = lam({ color: "#fbfaf4" }); const cup = cyl(0.048, 0.036, 0.12, cupM, 0, 0.11, 0.2, 18); g.add(cup);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.0445, 0.04, 0.04, 18, 1, true), lam({ color: "#8a5a32" })); band.position.set(0, 0.1, 0.2); g.add(band);
    this.liquid = cyl(0.043, 0.037, 0.1, lam({ color: "#4a2a18" }), 0, 0.1, 0.2, 16); this.liquid.scale.y = 0.05; g.add(this.liquid);
    this.stream = cyl(0.006, 0.006, 0.33, lam({ color: "#5a3420" }), 0, 0.33, 0.2, 8); this.stream.visible = false; g.add(this.stream);
    sh(g); }
  setFill(k: number) { const u = Math.max(0, Math.min(1, k)); this.liquid.scale.y = 0.05 + 1.05 * u; this.liquid.position.y = 0.055 + 0.055 * u + 0.0; this.stream.visible = u > 0 && u < 1; }
}
/** a tall stack of rule binders on a desk, top labelled 規制 RULES */
export const makeRules = (n = 12) => { const g = new THREE.Group();
  for (let i = 0; i < n; i++) { const b = box(0.36, 0.07, 0.27, lam({ color: ["#2a3a6a", "#6a2a2a", "#2a5a3a", "#5a5a64"][i % 4] }), 0.01 * Math.sin(i * 2.1), 0.035 + i * 0.072, 0.01 * Math.cos(i * 1.7), 0.06 * Math.sin(i * 1.3)); g.add(b); }
  const top = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.24), lam({ map: ctex(320, 240, (c) => { c.fillStyle = "#fbfaf4"; c.fillRect(0, 0, 320, 240); c.strokeStyle = RED; c.lineWidth = 10; c.strokeRect(5, 5, 310, 230); T(c, "規制", 160, 90, 84, RED, JP, "900"); T(c, "RULES", 160, 180, 56, INKC); }) }));
  top.rotation.x = -Math.PI / 2; top.position.y = n * 0.072 + 0.003; g.add(top);
  return sh(g); };
/** a newspaper vending box with a front page in its window (setPage draws on the page pane) */
export const makeNewsBox = (page: Pane) => { const g = new THREE.Group(), m = lam({ color: "#2a5a3a" });
  g.add(box(0.5, 0.75, 0.42, m, 0, 0.62, 0), box(0.42, 0.25, 0.35, m, 0, 0.12, 0));
  page.mesh.position.set(0, 0.68, 0.215); g.add(page.mesh); g.add(box(0.44, 0.04, 0.03, lam({ color: "#c8ccd4" }), 0, 0.97, 0.21));
  return sh(g); };
/** a flatbed truck (faces +x) carrying a long sign board; the board's pane is `cargo` */
export const makeFlatbed = (cargo: Pane) => { const g = new THREE.Group();
  const cab = lam({ color: "#3a5a8a" }); g.add(box(1.4, 1.5, 1.9, cab, 2.2, 1.3, 0), box(0.9, 0.55, 1.8, phong({ color: "#9ac0d8", specular: "#ffffff", shininess: 120 }), 2.3, 1.8, 0));
  g.add(box(4.2, 0.18, 2.0, lam({ color: "#5a4a3a" }), -0.6, 0.75, 0), box(5.6, 0.25, 1.6, lam({ color: "#2a2a30" }), 0.1, 0.55, 0));
  for (const [x, z] of [[-1.9, 0.95], [-1.9, -0.95], [2.1, 0.95], [2.1, -0.95]]) { const w = cyl(0.4, 0.4, 0.28, lam({ color: "#1e1e24" }), x, 0.4, z, 18); w.rotation.x = Math.PI / 2; g.add(w); }
  // the sign rides against an A-frame, facing -z (the truck drives toward -x with rotation.y = PI, so it faces the roadside camera)
  g.add(box(0.08, 1.1, 0.08, lam({ color: "#5a4a3a" }), -2.4, 1.3, -0.3), box(0.08, 1.1, 0.08, lam({ color: "#5a4a3a" }), 1.2, 1.3, -0.3));
  cargo.mesh.position.set(-0.6, 1.35, -0.09); cargo.mesh.rotation.set(0.22, Math.PI, 0); g.add(cargo.mesh); g.add(box(3.9, 0.5, 0.06, lam({ color: "#2a3a5a" }), -0.6, 1.34, -0.02));
  return sh(g); };
/** a water tower with words on the tank */
export const makeWaterTower = (word: string) => { const g = new THREE.Group(), legM = lam({ color: "#a8acb4" });
  for (const [dx, dz] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) g.add(cyl(0.18, 0.18, 14, legM, dx, 7, dz, 8));
  const tankT = ctex(1024, 256, (c) => { c.fillStyle = "#e8eef4"; c.fillRect(0, 0, 1024, 256); T(c, word, 256, 128, 120, LBLUE_D); T(c, word, 768, 128, 120, LBLUE_D); });
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.2, 4.2, 32), lam({ map: tankT })); tank.position.set(0, 16, 0); tank.rotation.y = -1.9; g.add(tank);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(4.4, 1.8, 32), lam({ color: "#c8ccd4" })); cap.position.set(0, 19, 0); g.add(cap);
  return sh(g); };
/** stacks of bundled cash (bills with a paper band), w x d footprint */
export const makeCash = (rows = 3, cols = 4, layers = 3) => { const g = new THREE.Group();
  const top = ctex(256, 120, (c) => { c.fillStyle = "#9ac08a"; c.fillRect(0, 0, 256, 120); c.strokeStyle = "#4a6a3a"; c.lineWidth = 6; c.strokeRect(10, 10, 236, 100); c.fillStyle = "#e8dcb0"; c.fillRect(110, 0, 36, 120); c.fillStyle = "#4a6a3a"; c.beginPath(); c.arc(60, 60, 26, 0, 7); c.fill(); T(c, "$", 196, 62, 60, "#2a4a2a"); });
  const side = lam({ color: "#b8d0a8" }), tm = lam({ map: top });
  for (let l = 0; l < layers; l++) for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) g.add(box(0.16, 0.05, 0.075, [side, side, tm, side, side, side], -((cols - 1) * 0.17) / 2 + k * 0.17, 0.025 + l * 0.052, -((rows - 1) * 0.08) / 2 + r * 0.08, 0.04 * Math.sin(l + r * 2 + k)));
  return sh(g); };

// ---------------- boards (canvas) ----------------
// Ohio outline in unit coords (x east, y south) — a simplified state shape
const OHIO: [number, number][] = [[0.08, 0.06], [0.34, 0.1], [0.46, 0.06], [0.62, 0.12], [0.82, 0.02], [0.9, 0.04], [0.92, 0.42], [0.88, 0.5], [0.8, 0.6], [0.74, 0.72], [0.66, 0.78], [0.6, 0.88], [0.5, 0.94], [0.4, 0.9], [0.3, 0.92], [0.22, 0.86], [0.12, 0.84], [0.08, 0.8]];
const inPoly = (x: number, y: number, poly: [number, number][]) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c; } return c; };
const FALLS: [number, number] = [0.74, 0.26];   // Cuyahoga Falls, near Akron (north-east)
let OHIO_DOTS: [number, number][] | null = null;
const ohioDots = () => { if (OHIO_DOTS) return OHIO_DOTS; const out: [number, number, number][] = [];
  for (let i = 0; out.length < 260 && i < 40000; i++) { const x = rnd(i, 21), y = rnd(i, 22), e = 0.03; if (![[0, 0], [e, 0], [-e, 0], [0, e], [0, -e]].every(([dx, dy]) => inPoly(x + dx, y + dy, OHIO))) continue;
    out.push([x, y, Math.hypot(x - FALLS[0], y - FALLS[1]) + 0.1 * rnd(i, 23)]); }
  out.sort((a, b) => a[2] - b[2]); OHIO_DOTS = out.map(([x, y]) => [x, y]); return OHIO_DOTS; };
/** the Ohio store map (portrait): n = stores shown (0..700) */
export const drawOhioMap = (g: CanvasRenderingContext2D, W: number, H: number, n: number) => {
  frameBoard(g, W, H, "#eef4f8"); T(g, "LAWSON'S STORES", W / 2, H * 0.07, H * 0.06, LBLUE_D, SANS, "900", "center", W * 0.86);
  T(g, `${Math.round(n)}${n >= 700 ? "+" : ""}`, W / 2, H * 0.19, H * 0.13, LBLUE_D); T(g, "IN OHIO · BY THE 1980s", W / 2, H * 0.285, H * 0.038, INKC, SANS, "800", "center", W * 0.86);
  const mx = W * 0.08, my = H * 0.34, mw = W * 0.84, mh = H * 0.56;
  g.beginPath(); OHIO.forEach(([x, y], i) => (i ? g.lineTo(mx + x * mw, my + y * mh) : g.moveTo(mx + x * mw, my + y * mh))); g.closePath(); g.fillStyle = "#c8e0a8"; g.fill(); g.strokeStyle = INKC; g.lineWidth = W * 0.01; g.stroke();
  const shown = Math.floor(Math.min(1, n / 700) * 260), pts = ohioDots();
  for (let i = 0; i < shown && i < pts.length; i++) { const [x, y] = pts[i]; g.fillStyle = LBLUE; g.beginPath(); g.arc(mx + x * mw, my + y * mh, W * 0.011, 0, 7); g.fill(); }
};
// Japan outline (unit coords) — the same simplified islands as the 7-Eleven kit
const HONSHU: [number, number][] = [[0.18, 0.86], [0.26, 0.8], [0.36, 0.76], [0.46, 0.73], [0.55, 0.72], [0.62, 0.66], [0.66, 0.58], [0.7, 0.5], [0.72, 0.42], [0.72, 0.34], [0.76, 0.3], [0.74, 0.25], [0.68, 0.26], [0.63, 0.33], [0.6, 0.42], [0.56, 0.5], [0.5, 0.56], [0.44, 0.6], [0.36, 0.64], [0.27, 0.7], [0.2, 0.75], [0.15, 0.81]];
const HOKKAIDO: [number, number][] = [[0.68, 0.2], [0.74, 0.12], [0.8, 0.06], [0.86, 0.1], [0.92, 0.12], [0.86, 0.18], [0.8, 0.2], [0.74, 0.22]];
const KYUSHU: [number, number][] = [[0.1, 0.84], [0.16, 0.83], [0.18, 0.9], [0.14, 0.96], [0.08, 0.93]];
const SHIKOKU: [number, number][] = [[0.26, 0.84], [0.36, 0.81], [0.38, 0.85], [0.28, 0.88]];
export const ISL = [HONSHU, HOKKAIDO, KYUSHU, SHIKOKU];
let JP_DOTS: [number, number][] | null = null;
export const jpDots = () => { if (JP_DOTS) return JP_DOTS; const out: [number, number, number][] = [];
  for (let i = 0; out.length < 700 && i < 90000; i++) { const x = rnd(i, 31), y = rnd(i, 32), e = 0.011; if (![[0, 0], [e, 0], [-e, 0], [0, e], [0, -e]].every(([dx, dy]) => ISL.some((p) => inPoly(x + dx, y + dy, p)))) continue;
    out.push([x, y, Math.hypot(x - 0.63, (y - 0.6) * 1.2) + 0.25 * rnd(i, 33)]); }
  out.sort((a, b) => a[2] - b[2]); JP_DOTS = out.map(([x, y]) => [x, y]); return JP_DOTS; };
/** the big screen (landscape 10 x 5.6): Japan, store dots spreading over the land, the count. The content sits in the
 *  middle 55 % of the width so a portrait frame reads it whole. n = stores (0..max), label under the count. */
export const drawJapanScreen = (g: CanvasRenderingContext2D, W: number, H: number, n: number, max: number, label = "LAWSONS IN JAPAN") => {
  const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, "#0e2a5a"); gr.addColorStop(1, "#1f5fb4"); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  const cw = W * 0.5, cx0 = (W - cw) / 2, mx = cx0 + cw * 0.12, my = H * 0.3, mw = cw * 0.76, mh = H * 0.66;
  for (const poly of ISL) { g.beginPath(); poly.forEach(([x, y], i) => (i ? g.lineTo(mx + x * mw, my + y * mh) : g.moveTo(mx + x * mw, my + y * mh))); g.closePath(); g.fillStyle = "#2e6a3e"; g.fill(); g.strokeStyle = "#ffffff"; g.lineWidth = W * 0.003; g.stroke(); }
  const shown = Math.floor(Math.min(1, n / max) * 700), pts = jpDots();
  for (let i = 0; i < shown && i < pts.length; i++) { const [x, y] = pts[i]; g.fillStyle = "#7ac0ff"; g.beginPath(); g.arc(mx + x * mw, my + y * mh, W * 0.0028, 0, 7); g.fill(); }
  T(g, Math.round(n).toLocaleString("en-US"), W / 2, H * 0.13, H * 0.17, "#ffffff", SANS, "900");
  T(g, label, W / 2, H * 0.25, H * 0.065, "#cfe4ff", SANS, "900", "center", cw);
};
/** the big screen at midnight: a clock */
export const drawMidnight = (g: CanvasRenderingContext2D, W: number, H: number, blinkOn: boolean) => {
  g.fillStyle = "#0a0e1e"; g.fillRect(0, 0, W, H); const cx = W / 2;
  T(g, blinkOn ? "0:00" : "0 00", cx, H * 0.45, H * 0.5, "#9ad8ff", SANS, "900");
  T(g, "MIDNIGHT  ·  真夜中", cx, H * 0.83, H * 0.11, "#ffe6a0", JP, "900", "center", W * 0.5);
};
/** the giant-supermarket blueprint on the government office wall (portrait 1.3 x 1.56) */
export const drawPlan = (g: CanvasRenderingContext2D, W: number, H: number) => {
  g.fillStyle = "#1e4a8a"; g.fillRect(0, 0, W, H); g.strokeStyle = "#e8f0ff"; g.lineWidth = W * 0.012; g.strokeRect(W * 0.03, W * 0.03, W - W * 0.06, H - W * 0.06);
  T(g, "GIANT SUPERMARKET", W / 2, H * 0.1, H * 0.06, "#ffffff", SANS, "900", "center", W * 0.86); T(g, "大型スーパー 計画", W / 2, H * 0.17, H * 0.045, "#cfe0ff", JP, "800");
  g.strokeStyle = "#e8f0ff"; g.lineWidth = W * 0.008; const x0 = W * 0.1, y0 = H * 0.25, w = W * 0.8, h = H * 0.58; g.strokeRect(x0, y0, w, h);
  for (let i = 1; i < 6; i++) { g.beginPath(); g.moveTo(x0 + (w * i) / 6, y0 + h * 0.12); g.lineTo(x0 + (w * i) / 6, y0 + h * 0.8); g.stroke(); }
  g.strokeRect(x0 + w * 0.05, y0 + h * 0.85, w * 0.9, h * 0.1); g.setLineDash([W * 0.02, W * 0.015]); g.beginPath(); g.moveTo(x0, y0 + h * 0.08); g.lineTo(x0 + w, y0 + h * 0.08); g.stroke(); g.setLineDash([]);
  T(g, "10,000 m²", W / 2, H * 0.92, H * 0.05, "#ffffff");
};
/** stamp card (512 x 256): REJECTED / 却下 */
export const fxRejected = (p: Pen) => { const g = p.g, W = g.canvas.width, H = g.canvas.height;
  g.save(); g.translate(W / 2, H / 2); g.rotate(-0.16); g.strokeStyle = "#d4232a"; g.lineWidth = H * 0.07; g.strokeRect(-W * 0.45, -H * 0.38, W * 0.9, H * 0.76);
  g.globalAlpha = 0.94; T(g, "REJECTED", 0, -H * 0.04, H * 0.36, "#d4232a", SANS, "900", "center", W * 0.8); T(g, "却下", 0, H * 0.25, H * 0.18, "#d4232a", JP, "900"); g.restore(); };
/** the 1985 front page in the news box (portrait) */
export const drawNews85 = (g: CanvasRenderingContext2D, W: number, H: number) => {
  g.fillStyle = "#f2eee2"; g.fillRect(0, 0, W, H); T(g, "OHIO DAILY", W / 2, H * 0.09, H * 0.08, INKC, "Georgia, serif", "900", "center", W * 0.9);
  g.fillStyle = INKC; g.fillRect(W * 0.05, H * 0.15, W * 0.9, H * 0.008); T(g, "1985", W / 2, H * 0.21, H * 0.05, INKC, SANS, "800");
  T(g, "LAWSON'S", W / 2, H * 0.36, H * 0.14, INKC, SANS, "900", "center", W * 0.9); T(g, "STORES SOLD", W / 2, H * 0.5, H * 0.1, RED, SANS, "900", "center", W * 0.9);
  g.fillStyle = "#c8c2b2"; for (let r = 0; r < 7; r++) for (let c = 0; c < 2; c++) g.fillRect(W * (0.07 + c * 0.45), H * (0.62 + r * 0.05), W * 0.41, H * 0.022);
};
/** a long plain board (landscape) */
export const drawPlate = (g: CanvasRenderingContext2D, W: number, H: number, big: string, small = "", bg = "#2a2a34", fg = "#ffffff", font = SANS) => {
  g.fillStyle = bg; g.fillRect(0, 0, W, H); g.strokeStyle = fg; g.lineWidth = H * 0.05; g.strokeRect(H * 0.07, H * 0.07, W - H * 0.14, H - H * 0.14);
  if (small) { T(g, big, W / 2, H * 0.4, H * 0.42, fg, font, "900", "center", W * 0.9); T(g, small, W / 2, H * 0.76, H * 0.2, fg, SANS, "800", "center", W * 0.9); }
  else T(g, big, W / 2, H * 0.54, H * 0.56, fg, font, "900", "center", W * 0.9);
};

// ---------------- 2D held props (drawn on puppet cards; ~2x real size so they read) ----------------
export const drawMilk2D = (g: CanvasRenderingContext2D, x: number, y: number, s = 1) => { g.save(); g.translate(x, y); g.scale(s, s);
  g.beginPath(); g.moveTo(-34, 60); g.lineTo(-34, -40); g.quadraticCurveTo(-34, -66, -18, -84); g.lineTo(-18, -110); g.lineTo(18, -110); g.lineTo(18, -84); g.quadraticCurveTo(34, -66, 34, -40); g.lineTo(34, 60); g.closePath();
  g.fillStyle = MILKW; g.fill(); g.strokeStyle = INKC; g.lineWidth = 7; g.stroke(); g.fillStyle = LBLUE; g.fillRect(-20, -122, 40, 14); g.strokeRect(-20, -122, 40, 14);
  g.fillStyle = LBLUE; g.fillRect(-34, 0, 68, 26); T(g, "MILK", 0, 14, 20, "#ffffff"); g.fillStyle = "rgba(255,255,255,0.7)"; g.fillRect(-26, -36, 8, 80); g.restore(); };
export const drawCash2D = (g: CanvasRenderingContext2D, x: number, y: number, s = 1) => { g.save(); g.translate(x, y); g.scale(s, s);
  for (let i = 0; i < 3; i++) { const yy = -i * 26; g.fillStyle = "#9ac08a"; g.strokeStyle = INKC; g.lineWidth = 6; g.beginPath(); g.rect(-80, yy - 22, 160, 26); g.fill(); g.stroke(); g.fillStyle = "#e8dcb0"; g.fillRect(-12, yy - 22, 24, 26); g.strokeRect(-12, yy - 22, 24, 26); }
  T(g, "$", -48, -56, 30, "#2a4a2a"); T(g, "$", 48, -56, 30, "#2a4a2a"); g.restore(); };
export const drawManual2D = (g: CanvasRenderingContext2D, x: number, y: number, s = 1) => { g.save(); g.translate(x, y - 40); g.scale(s, s);
  g.fillStyle = LBLUE_D; g.strokeStyle = INKC; g.lineWidth = 7; g.beginPath(); g.rect(-78, -104, 156, 208); g.fill(); g.stroke();
  T(g, "HOW TO RUN A", 0, -58, 20, "#ffe8a0"); T(g, "CONVENIENCE", 0, -14, 25, "#ffffff"); T(g, "STORE", 0, 22, 34, "#ffffff"); T(g, "LAWSON'S · OHIO", 0, 72, 16, "#cfe0ff"); g.restore(); };
/** a tiny model shop held up (2D): the "go small" store */
export const drawMiniShop2D = (g: CanvasRenderingContext2D, x: number, y: number, s = 1) => { g.save(); g.translate(x, y - 50); g.scale(s, s);
  g.fillStyle = "#f2f2ee"; g.strokeStyle = INKC; g.lineWidth = 6; g.beginPath(); g.rect(-70, -40, 140, 90); g.fill(); g.stroke();
  g.fillStyle = "#5a5a64"; g.beginPath(); g.rect(-78, -54, 156, 16); g.fill(); g.stroke(); g.fillStyle = "#cfe8ff"; g.fillRect(-58, -18, 50, 44); g.strokeRect(-58, -18, 50, 44); g.fillStyle = "#e8eef4"; g.fillRect(14, -18, 40, 68); g.strokeRect(14, -18, 40, 68);
  T(g, "SMALL", 0, -30, 18, INKC); g.restore(); };
/** a fried-chicken cup + a coffee cup (2D) */
export const drawChicken2D = (g: CanvasRenderingContext2D, x: number, y: number, s = 1) => { g.save(); g.translate(x, y - 30); g.scale(s, s);
  for (let i = 0; i < 4; i++) { g.fillStyle = "#d8902a"; g.strokeStyle = INKC; g.lineWidth = 5; g.beginPath(); g.arc(-24 + (i % 2) * 48 - (i > 1 ? -12 : 0), -40 - (i > 1 ? 26 : 0), 24, 0, 7); g.fill(); g.stroke(); }
  g.fillStyle = "#e8402a"; g.beginPath(); g.moveTo(-50, -40); g.lineTo(50, -40); g.lineTo(38, 40); g.lineTo(-38, 40); g.closePath(); g.fill(); g.stroke(); T(g, "からあげ", 0, 0, 18, "#ffffff", JP, "900"); g.restore(); };
void cyl;
