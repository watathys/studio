// Ported from the Lantern Pro engine: templates/lantern-pro/kfc-kit/kfckit.ts
// (c) Thys; engine lineage MIT, see packages/renderer/LICENSE and THIRD_PARTY_NOTICES.md. Do not import from the reference folder at runtime.
// KFC Christmas short (lantern-pro): store fronts, the party barrel, the roast turkey, boards and 2D held props. All
// original; the brand appears only as plain words ("KFC", "KENTUCKY FRIED CHICKEN"), never a logo, mascot or trade dress.
//  KFront(era): a shop front (LFront build, front face at z = 0 facing +z, 8 m wide, 6 m deep box behind it):
//    "70"  = the 1970 Nagoya store by day: red board, a red-and-white striped awning, opening flowers + banner;
//    "now" = a store tonight on Christmas Eve: white board, string lights, a wreath on the door, a 12.24 banner stand.
//  stripeRoof(): the striped hip roof that sits on a free-standing store.
//  Barrel: the 3D party barrel (stripes + PARTY BARREL band); setOpen(k) lifts the lid on chicken pieces.
//  makeTurkey(): a roast turkey on a platter. makeMic(): a desk mic on a stand.
//  Boards: TV commercial, nationwide map, daily-sales chart, November calendar, turkey-vs-chicken poster, 1970 calendar,
//    speech bubble, think bubble (turkey + X), apartment-block windows. 2D props: drumstick, barrel, mic.
import * as THREE from "three";
import { rnd } from "../../engine/paintkit";
import { lam, box, cyl, sh, ctex, SANS, JP } from "../../engine/pockyprops";
import { T, INKC } from "../seven/konbini";
import { LFront, ISL, jpDots } from "./lawsonkit";

export const KRED = "#c81e2c", KRED_D = "#9a1420", KWHITE = "#fbfaf4", CRUST = "#c8803a", CRUST_D = "#8a4a1e";
const ease = (x: number) => { const u = Math.max(0, Math.min(1, x)); return u * u * (3 - 2 * u); };
const BULB = ["#ff4a4a", "#ffd24a", "#4aff7a", "#4ab4ff", "#ff8af0"];

// ---------------- signs + stripes ----------------
export const drawKSign = (g: CanvasRenderingContext2D, W: number, H: number, era: "70" | "now") => {
  if (era === "70") { g.fillStyle = KRED; g.fillRect(0, 0, W, H); g.fillStyle = KWHITE; g.fillRect(0, H * 0.08, W, H * 0.04); g.fillRect(0, H * 0.88, W, H * 0.04);
    T(g, "KENTUCKY FRIED CHICKEN", W * 0.5, H * 0.52, H * 0.46, KWHITE, SANS, "900", "center", W * 0.9); return; }
  g.fillStyle = KWHITE; g.fillRect(0, 0, W, H); g.fillStyle = KRED; g.fillRect(0, 0, W * 0.3, H);
  T(g, "KFC", W * 0.15, H * 0.54, H * 0.66, KWHITE, SANS, "900", "center", W * 0.26);
  T(g, "KENTUCKY FRIED CHICKEN", W * 0.65, H * 0.4, H * 0.26, KRED, SANS, "900", "center", W * 0.64);
  T(g, "ケンタッキーフライドチキン", W * 0.65, H * 0.74, H * 0.2, INKC, JP, "800", "center", W * 0.6);
};
export const stripeTex = (n: number, w = 1024, h = 256, a = KRED, b = KWHITE, shade = true) => ctex(w, h, (g) => {
  for (let i = 0; i < n; i++) { g.fillStyle = i % 2 ? b : a; g.fillRect((i * w) / n, 0, w / n + 1, h); }
  if (shade) { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, "rgba(0,0,0,0)"); gr.addColorStop(1, "rgba(0,0,0,0.18)"); g.fillStyle = gr; g.fillRect(0, 0, w, h); } });
export const card = (w: number, h: number, draw: (g: CanvasRenderingContext2D, W: number, H: number) => void, basic = false, glow = 1) => { const W = 600, H = Math.round((600 * h) / w);
  const mp = ctex(W, H, (g) => draw(g, W, H)); return new THREE.Mesh(new THREE.PlaneGeometry(w, h), basic ? new THREE.MeshBasicMaterial({ map: mp, color: new THREE.Color(glow, glow, glow) }) : new THREE.MeshLambertMaterial({ map: mp })); };
/** string of party bulbs from a to b (emissive spheres), sagging between every 6 */
export const bulbString = (root: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, n: number, r = 0.035, out: THREE.Mesh[] = []) => {
  for (let i = 0; i <= n; i++) { const p = a.clone().lerp(b, n ? i / n : 0); if (n) p.y -= 0.06 * Math.sin((Math.PI * (i % 6)) / 6);
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(BULB[i % 5]).multiplyScalar(2.2) })); m.position.copy(p); root.add(m); out.push(m); }
  return out;
};
export const twinkle = (lights: THREE.Mesh[], t: number) => lights.forEach((m, i) => { const on = Math.sin(t * 2.6 + i * 1.7) > -0.35 ? 2.2 : 0.8; (m.material as THREE.MeshBasicMaterial).color.set(BULB[i % 5]).multiplyScalar(on); });

export class KFront {
  root: THREE.Group; f: LFront; era: "70" | "now"; lights: THREE.Mesh[] = []; ban: THREE.Group = new THREE.Group();
  constructor(era: "70" | "now") {
    this.era = era; this.f = new LFront(era === "now" ? "now" : "jp75"); this.root = this.f.root; const R = this.root;
    // the jp75 build has a LAWSON noren over the door: take it off; drop the "now" crates
    R.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; const p = (m.geometry as THREE.PlaneGeometry).parameters as { width?: number; height?: number };
      if (p && p.width === 1.3 && p.height === 0.62) m.visible = false; });
    if (era === "now") R.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && (m.material as THREE.MeshLambertMaterial).color && m.position.y === 0.35 && m.position.z === 0.5) m.visible = false; });
    this.f.sign.set("k", (g, W, H) => drawKSign(g, W, H, era));
    // the striped awning over the windows (+ a scalloped valance)
    const aw = new THREE.Mesh(new THREE.PlaneGeometry(7.8, 0.9), new THREE.MeshLambertMaterial({ map: stripeTex(26), side: THREE.DoubleSide })); aw.rotation.x = -1.0; aw.position.set(0, 2.25, 0.42); R.add(aw);
    const val = new THREE.Mesh(new THREE.PlaneGeometry(7.8, 0.16), new THREE.MeshLambertMaterial({ map: ctex(512, 32, (g) => { for (let i = 0; i < 26; i++) { g.fillStyle = i % 2 ? KWHITE : KRED; g.beginPath(); g.moveTo((i * 512) / 26, 0); g.lineTo(((i + 1) * 512) / 26, 0); g.lineTo(((i + 0.5) * 512) / 26, 32); g.fill(); } }), transparent: true, side: THREE.DoubleSide }));
    val.position.set(0, 1.97, 0.8); R.add(val);
    if (era === "70") {
      const wc = card(1.3, 0.6, (g, W, H) => { g.fillStyle = "#fff6e0"; g.fillRect(0, 0, W, H); g.strokeStyle = KRED; g.lineWidth = 12; g.strokeRect(6, 6, W - 12, H - 12); T(g, "フライドチキン", W / 2, H * 0.42, H * 0.3, KRED, JP); T(g, "FRIED CHICKEN", W / 2, H * 0.76, H * 0.17, INKC); });
      wc.position.set(2.9, 1.45, 0.03); R.add(wc);
    } else {
      bulbString(R, new THREE.Vector3(-4.0, 3.45, 0.24), new THREE.Vector3(4.0, 3.45, 0.24), 40, 0.04, this.lights);
      const wr = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.085, 10, 28), lam({ color: "#2a6a3a" })); wr.position.set(0, 1.95, 0.14); R.add(wr);
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; const b = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), lam({ color: "#d4232a" })); b.position.set(0.24 * Math.cos(a), 1.95 + 0.24 * Math.sin(a), 0.22); R.add(b); }
      R.add(box(0.16, 0.12, 0.04, lam({ color: "#d4232a" }), 0, 1.7, 0.2));
      const st = new THREE.Group(); st.position.set(2.3, 0, 1.25); R.add(st); this.ban = st;
      st.add(cyl(0.025, 0.025, 1.5, lam({ color: "#8a8e96" }), -0.36, 0.75, 0, 6), cyl(0.025, 0.025, 1.5, lam({ color: "#8a8e96" }), 0.36, 0.75, 0, 6));
      const bc = card(0.82, 1.05, (g, W, H) => { g.fillStyle = KRED; g.fillRect(0, 0, W, H); g.strokeStyle = "#ffe8a0"; g.lineWidth = 12; g.strokeRect(10, 10, W - 20, H - 20);
        T(g, "12.24", W / 2, H * 0.22, H * 0.19, "#ffffff"); T(g, "CHRISTMAS EVE", W / 2, H * 0.38, H * 0.08, "#ffe8a0", SANS, "900", "center", W * 0.86); T(g, "ご予約", W / 2, H * 0.58, H * 0.13, "#ffffff", JP); T(g, "受け取り", W / 2, H * 0.74, H * 0.11, "#ffffff", JP); T(g, "RESERVED ORDERS", W / 2, H * 0.88, H * 0.06, "#ffe8a0", SANS, "900", "center", W * 0.86); }, true, 1.15);
      bc.position.set(0, 1.0, 0.02); st.add(bc);
    }
  }
  update(t: number) { twinkle(this.lights, t); }
  get flowers() { return this.f.flowers; }
}

/** a striped hip roof for a free-standing w x d building (bottom at y0, h tall) */
export const stripeRoof = (w: number, d: number, y0: number, h = 1.0) => {
  const g = new THREE.Group();
  const geo = new THREE.CylinderGeometry(Math.SQRT1_2 * 0.8, Math.SQRT1_2 * 1.04, h, 4, 1, true); geo.rotateY(Math.PI / 4);
  const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: stripeTex(72, 2048, 128), side: THREE.DoubleSide })); m.scale.set(w, 1, d); m.position.y = y0 + h / 2; g.add(sh(m));
  g.add(box(w * 0.8, 0.06, d * 0.8, lam({ color: "#3a2a2a" }), 0, y0 + h, 0));
  return g;
};

// ---------------- the party barrel ----------------
export const barrelTex = () => ctex(1024, 340, (g) => {
  for (let i = 0; i < 24; i++) { g.fillStyle = i % 2 ? KWHITE : KRED; g.fillRect((i * 1024) / 24, 0, 1024 / 24 + 1, 340); }
  for (const cx of [256, 768]) { g.fillStyle = KWHITE; g.beginPath(); g.roundRect(cx - 190, 110, 380, 130, 22); g.fill(); g.strokeStyle = KRED; g.lineWidth = 8; g.stroke();
    T(g, "PARTY BARREL", cx, 158, 46, KRED, SANS, "900", "center", 340); T(g, "KFC", cx, 212, 46, INKC, SANS, "900"); }
  g.fillStyle = "rgba(0,0,0,0.12)"; g.fillRect(0, 300, 1024, 40);
});
let BT: THREE.Texture | null = null;
export class Barrel {
  root = new THREE.Group(); lid = new THREE.Group(); chicken = new THREE.Group(); private hinge = new THREE.Group();
  constructor(s = 1) {
    const R = this.root; R.scale.setScalar(s);
    const side = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.14, 0.3, 40, 1, true), new THREE.MeshLambertMaterial({ map: BT ?? (BT = barrelTex()), side: THREE.DoubleSide })); side.position.y = 0.15; R.add(sh(side));
    R.add(cyl(0.14, 0.14, 0.006, lam({ color: "#e8e0d0" }), 0, 0.003, 0, 32));
    R.add(cyl(0.162, 0.162, 0.01, lam({ color: "#6a3a1e" }), 0, 0.255, 0, 32));
    const cr = lam({ color: CRUST }), cd = lam({ color: CRUST_D });
    for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2 + rnd(i, 1), r = i ? 0.09 : 0, p = new THREE.Mesh(new THREE.IcosahedronGeometry(0.06 + 0.015 * rnd(i, 2), 1), i % 3 ? cr : cd);
      p.scale.set(1.2, 0.8, 0.9); p.position.set(r * Math.cos(a), 0.29 + 0.02 * rnd(i, 3) + (i ? 0 : 0.03), r * Math.sin(a)); p.rotation.set(rnd(i, 4) * 3, rnd(i, 5) * 3, 0); this.chicken.add(sh(p)); }
    R.add(this.chicken);
    this.hinge.position.set(0, 0.3, -0.17); R.add(this.hinge);
    this.lid.position.set(0, 0, 0.17); this.hinge.add(this.lid);
    this.lid.add(cyl(0.178, 0.178, 0.025, lam({ color: KRED }), 0, 0.012, 0, 40));
    const top = new THREE.Mesh(new THREE.CircleGeometry(0.16, 40), lam({ map: ctex(256, 256, (g) => { g.fillStyle = KWHITE; g.fillRect(0, 0, 256, 256); g.strokeStyle = KRED; g.lineWidth = 14; g.beginPath(); g.arc(128, 128, 108, 0, 7); g.stroke(); T(g, "KFC", 128, 132, 76, KRED, SANS, "900"); }) }));
    top.rotation.x = -Math.PI / 2; top.position.y = 0.026; this.lid.add(top);
    this.setOpen(0);
  }
  /** k 0 = closed .. 1 = the lid lifted off and set down flat beside the barrel (side x, local); side 0 = lid put away */
  setOpen(k: number, side = 0.5) {
    const a = ease(Math.min(1, k / 0.35)), b = ease(Math.max(0, (k - 0.35) / 0.65));
    this.hinge.rotation.x = 0; this.lid.visible = !(k >= 1 && side === 0);
    this.lid.position.set(side * b, 0.14 * a * (1 - b) - 0.3 * b, 0.17 + 0.05 * b); this.lid.rotation.set(-0.45 * a * (1 - b), 0, 0.5 * a * (1 - b) * Math.sign(side || 1));
    this.chicken.visible = k > 0.05; }
}

// ---------------- roast turkey, mic, food ----------------
export const makeTurkey = () => {
  const g = new THREE.Group(); const sk = lam({ color: "#c8782e" }), skd = lam({ color: "#a85a1e" }), bone = lam({ color: "#f4ece0" });
  g.add(cyl(0.3, 0.26, 0.03, lam({ color: "#f2f0ea" }), 0, 0.015, 0, 36));
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.17, 24, 16), sk); body.scale.set(1.25, 0.82, 1.0); body.position.y = 0.15; g.add(sh(body));
  for (const s of [-1, 1]) { const th = new THREE.Mesh(new THREE.SphereGeometry(0.075, 16, 12), skd); th.scale.set(1.0, 0.85, 1.4); th.position.set(s * 0.13, 0.16, 0.1); g.add(sh(th));
    const bn = cyl(0.016, 0.02, 0.1, bone, s * 0.14, 0.2, 0.2, 8); bn.rotation.x = 1.0; g.add(bn); const kn = new THREE.Mesh(new THREE.SphereGeometry(0.025, 10, 8), bone); kn.position.set(s * 0.14, 0.235, 0.245); g.add(kn); }
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2, p = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), lam({ color: i % 2 ? "#4a8a3a" : "#d4232a" })); p.position.set(0.25 * Math.cos(a), 0.04, 0.25 * Math.sin(a)); g.add(p); }
  return g;
};
export const makeMic = (s = 1) => { const g = new THREE.Group(); g.scale.setScalar(s); const mt = lam({ color: "#2a2a30" });
  g.add(cyl(0.07, 0.08, 0.02, mt, 0, 0.01, 0, 16)); g.add(cyl(0.008, 0.008, 0.28, mt, 0, 0.15, 0, 6));
  const hd = cyl(0.035, 0.03, 0.13, lam({ color: "#4a4a52" }), 0, 0.33, 0.02, 16); hd.rotation.x = 0.35; g.add(hd);
  const gr = new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 10), lam({ color: "#8a8a92" })); gr.position.set(0, 0.4, 0.045); g.add(gr); return sh(g); };
/** a rice bowl (with rice) / soup bowl / plate / cup at the origin */
export const makeBowl = (kind: "rice" | "soup" | "tea" | "plate" | "cake" | "mikan", seed = 0) => {
  const g = new THREE.Group();
  if (kind === "plate") { g.add(cyl(0.11, 0.09, 0.015, lam({ color: "#f6f4ee" }), 0, 0.008, 0, 24)); return sh(g); }
  if (kind === "cake") { g.add(cyl(0.11, 0.11, 0.015, lam({ color: "#f6f4ee" }), 0, 0.008, 0, 24)); g.add(cyl(0.08, 0.08, 0.08, lam({ color: "#fbf6ea" }), 0, 0.055, 0, 24));
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2, b = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 6), lam({ color: "#e8323a" })); b.position.set(0.055 * Math.cos(a), 0.105, 0.055 * Math.sin(a)); g.add(b); } return sh(g); }
  if (kind === "mikan") { g.add(cyl(0.12, 0.08, 0.06, lam({ color: "#6a4a2e" }), 0, 0.03, 0, 20));
    for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2, o = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 10), lam({ color: "#f08a1e" })); o.scale.y = 0.85; o.position.set(i < 4 ? 0.05 * Math.cos(a) : 0, i < 4 ? 0.08 : 0.12, i < 4 ? 0.05 * Math.sin(a) : 0); g.add(o); } return sh(g); }
  if (kind === "tea") { g.add(cyl(0.032, 0.026, 0.07, lam({ color: "#7a9a7a" }), 0, 0.035, 0, 14)); g.add(cyl(0.029, 0.029, 0.004, lam({ color: "#a8b85a" }), 0, 0.066, 0, 14)); return sh(g); }
  const col = kind === "rice" ? "#3a3a5a" : "#7a2a22";
  const b = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), lam({ color: col, side: THREE.DoubleSide })); b.position.y = 0.06; g.add(b);
  g.add(cyl(0.056, 0.056, 0.006, lam({ color: kind === "rice" ? "#fbfbf6" : "#b8783a" }), 0, 0.052, 0, 16)); void seed;
  return sh(g);
};

// ---------------- 2D held props (drawn ~2x real size so they read in a puppet's hand) ----------------
export const drawDrumstick2D = (g: CanvasRenderingContext2D, x: number, y: number, s = 1, a = -0.6) => { g.save(); g.translate(x, y); g.rotate(a); g.scale(s, s);
  g.lineWidth = 7; g.strokeStyle = INKC; g.fillStyle = "#f4ece0"; g.beginPath(); g.roundRect(-9, 10, 18, 46, 8); g.fill(); g.stroke();
  for (const dx of [-11, 11]) { g.beginPath(); g.arc(dx, 60, 11, 0, 7); g.fill(); g.stroke(); }
  g.fillStyle = CRUST; g.beginPath(); g.ellipse(0, -28, 40, 50, 0, 0, 7); g.fill(); g.stroke();
  g.fillStyle = "rgba(120,60,20,0.5)"; for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(-22 + 44 * rnd(i, 1), -60 + 60 * rnd(i, 2), 5, 0, 7); g.fill(); }
  g.fillStyle = "rgba(255,240,200,0.6)"; g.beginPath(); g.ellipse(-14, -44, 9, 16, -0.4, 0, 7); g.fill(); g.restore(); };
export const drawBarrel2D = (g: CanvasRenderingContext2D, x: number, y: number, s = 1) => { g.save(); g.translate(x, y); g.scale(s, s);
  g.lineWidth = 7; g.strokeStyle = INKC; const w0 = 84, w1 = 70, h = 140;
  g.fillStyle = CRUST; for (let i = 0; i < 4; i++) { g.beginPath(); g.ellipse(-48 + i * 32, -h / 2 - 8, 22, 18, 0.3 * i, 0, 7); g.fill(); g.stroke(); }
  g.beginPath(); g.moveTo(-w0, -h / 2); g.lineTo(w0, -h / 2); g.lineTo(w1, h / 2); g.lineTo(-w1, h / 2); g.closePath(); g.save(); g.clip();
  for (let i = 0; i < 12; i++) { g.fillStyle = i % 2 ? KWHITE : KRED; g.fillRect(-w0 + i * 14.2, -h / 2, 14.2, h); }
  g.fillStyle = KWHITE; g.beginPath(); g.roundRect(-58, -16, 116, 44, 10); g.fill(); g.restore();
  g.beginPath(); g.moveTo(-w0, -h / 2); g.lineTo(w0, -h / 2); g.lineTo(w1, h / 2); g.lineTo(-w1, h / 2); g.closePath(); g.stroke();
  T(g, "KFC", 0, 8, 34, KRED, SANS, "900");
  g.fillStyle = KRED; g.beginPath(); g.ellipse(0, -h / 2, w0, 10, 0, 0, Math.PI); g.fill(); g.stroke(); g.restore(); };
export const drawMic2D = (g: CanvasRenderingContext2D, x: number, y: number, s = 1, a = -0.35) => { g.save(); g.translate(x, y); g.rotate(a); g.scale(s, s); g.lineWidth = 6; g.strokeStyle = INKC;
  g.fillStyle = "#2a2a30"; g.beginPath(); g.roundRect(-10, -20, 20, 70, 6); g.fill(); g.stroke();
  g.fillStyle = "#9a9aa4"; g.beginPath(); g.arc(0, -36, 22, 0, 7); g.fill(); g.stroke(); g.strokeStyle = "rgba(40,40,50,0.5)"; g.lineWidth = 2; for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(-18, -36 + i * 7); g.lineTo(18, -36 + i * 7); g.stroke(); }
  g.fillStyle = KRED; g.fillRect(-12, -6, 24, 14); g.restore(); };
export const drawPhone2D = (g: CanvasRenderingContext2D, x: number, y: number, s = 1) => { g.save(); g.translate(x, y); g.scale(s, s); g.lineWidth = 6; g.strokeStyle = INKC;
  g.fillStyle = "#2a2a34"; g.beginPath(); g.roundRect(-20, -40, 40, 78, 8); g.fill(); g.stroke(); g.fillStyle = "#8ac8ff"; g.fillRect(-15, -33, 30, 60); g.restore(); };

// ---------------- boards ----------------
const japan = (g: CanvasRenderingContext2D, mx: number, my: number, mw: number, mh: number, land: string, line: string) => {
  for (const poly of ISL as [number, number][][]) { g.beginPath(); poly.forEach(([x, y], i) => (i ? g.lineTo(mx + x * mw, my + y * mh) : g.moveTo(mx + x * mw, my + y * mh))); g.closePath(); g.fillStyle = land; g.fill(); g.strokeStyle = line; g.lineWidth = mw * 0.006; g.stroke(); }
};
/** the 1974 nationwide map (portrait 1.2 x 1.5): red dots spread over the islands, k 0..1 */
export const drawNation = (g: CanvasRenderingContext2D, W: number, H: number, k: number) => {
  g.fillStyle = "#f6f0e0"; g.fillRect(0, 0, W, H); g.strokeStyle = KRED; g.lineWidth = W * 0.025; g.strokeRect(W * 0.02, W * 0.02, W - W * 0.04, H - W * 0.04);
  T(g, "1974", W / 2, H * 0.085, H * 0.075, KRED); T(g, "全国  NATIONWIDE", W / 2, H * 0.16, H * 0.05, INKC, JP, "900", "center", W * 0.86);
  const mw = W * 0.86, mh = H * 0.72, mx = W * 0.07, my = H * 0.22; g.fillStyle = "#cfe4f2"; g.fillRect(W * 0.05, my - H * 0.01, W * 0.9, mh + H * 0.02); japan(g, mx, my, mw, mh, "#e8dcc0", "#6a5a4a");
  const pts = jpDots() as unknown as [number, number, number][], n = Math.floor(ease(k) * 220);
  for (let i = 0; i < n; i++) { const [x, y] = pts[(i * 3) % pts.length]; g.fillStyle = KRED; g.strokeStyle = "#ffffff"; g.lineWidth = W * 0.003; g.beginPath(); g.arc(mx + x * mw, my + y * mh, W * 0.011, 0, 7); g.fill(); g.stroke(); }
};
/** the 1974 TV commercial (4:3): CHRISTMAS = KENTUCKY, a barrel, falling snow */
export const drawCM = (g: CanvasRenderingContext2D, W: number, H: number, t: number) => {
  const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, "#1a2a5a"); gr.addColorStop(1, "#4a1a3a"); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  g.fillStyle = "rgba(255,255,255,0.85)"; for (let i = 0; i < 60; i++) { const x = W * rnd(i, 1), y = (H * rnd(i, 2) + t * H * 0.12 * (0.6 + rnd(i, 3))) % H; g.beginPath(); g.arc(x, y, W * 0.004 * (1 + rnd(i, 4)), 0, 7); g.fill(); }
  drawBarrel2D(g, W * 0.5, H * 0.38, W * 0.0026);
  T(g, "クリスマスは", W / 2, H * 0.66, H * 0.1, "#ffffff", JP, "900"); T(g, "ケンタッキー!", W / 2, H * 0.79, H * 0.13, "#ffe27a", JP, "900");
  T(g, "KENTUCKY FOR CHRISTMAS", W / 2, H * 0.91, H * 0.06, "#ffffff", SANS, "900");
  g.fillStyle = "rgba(0,0,0,0.12)"; for (let y = 0; y < H; y += 4) g.fillRect(0, y, W, 2);
  const vg = g.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.85); vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(0,0,0,0.5)"); g.fillStyle = vg; g.fillRect(0, 0, W, H);
};
/** daily-sales board (portrait 1.0 x 1.25): six normal days, then Christmas Eve grows to x10 (k 0..1) */
export const drawChart = (g: CanvasRenderingContext2D, W: number, H: number, k: number) => {
  g.fillStyle = "#fbf8ef"; g.fillRect(0, 0, W, H); g.strokeStyle = INKC; g.lineWidth = W * 0.012; g.strokeRect(W * 0.02, W * 0.02, W - W * 0.04, H - W * 0.04);
  T(g, "DAILY SALES", W / 2, H * 0.08, H * 0.06, INKC); T(g, "1日の売上", W / 2, H * 0.14, H * 0.04, "#6a5a6a", JP, "800");
  const base = H * 0.88, unit = H * 0.066, bw = W * 0.085;
  g.strokeStyle = "#9a90a0"; g.lineWidth = 3; g.beginPath(); g.moveTo(W * 0.06, base); g.lineTo(W * 0.94, base); g.stroke();
  ["18", "19", "20", "21", "22", "23"].forEach((d, i) => { const x = W * (0.08 + i * 0.105); g.fillStyle = "#7a9ab8"; g.fillRect(x, base - unit, bw, unit); T(g, d, x + bw / 2, base + H * 0.04, H * 0.035, "#5a5060"); });
  const hk = unit * (1 + 9 * ease(k)), x = W * 0.74, bw2 = W * 0.18; g.fillStyle = KRED; g.fillRect(x, base - hk, bw2, hk); g.strokeStyle = INKC; g.lineWidth = 4; g.strokeRect(x, base - hk, bw2, hk);
  T(g, "12/24", x + bw2 / 2, base + H * 0.04, H * 0.038, KRED);
  if (k > 0.85) { const p = ease((k - 0.85) / 0.15); g.save(); g.translate(W * 0.4, H * 0.38); g.scale(p, p); g.rotate(-0.12); T(g, "×10", 0, 0, H * 0.17, KRED); g.restore(); }
};
/** November calendar (portrait 0.55 x 0.75): the 1st gets circled (k), "KFC 予約" scribble */
export const drawNov = (g: CanvasRenderingContext2D, W: number, H: number, k: number) => {
  g.fillStyle = "#fbfaf4"; g.fillRect(0, 0, W, H); g.fillStyle = "#c8642a"; g.fillRect(0, 0, W, H * 0.2);
  T(g, "11", W * 0.2, H * 0.11, H * 0.13, "#ffffff"); T(g, "NOVEMBER", W * 0.62, H * 0.11, H * 0.065, "#ffffff", SANS, "900", "center", W * 0.6);
  const cw = W / 7, ch = H * 0.11, y0 = H * 0.27;
  ["S", "M", "T", "W", "T", "F", "S"].forEach((d, i) => T(g, d, cw * (i + 0.5), y0, H * 0.035, i ? "#5a5060" : KRED));
  for (let d = 1; d <= 30; d++) { const c = (d + 5) % 7, r = Math.floor((d + 5) / 7); T(g, String(d), cw * (c + 0.5), y0 + H * 0.07 + r * ch, H * 0.045, c ? INKC : KRED, SANS, "700"); }
  const cx = cw * 6.5, cy = y0 + H * 0.07; if (k > 0) { g.strokeStyle = KRED; g.lineWidth = W * 0.02; g.beginPath(); g.arc(cx, cy - H * 0.005, cw * 0.5, -1.6, -1.6 + 6.4 * ease(Math.min(1, k * 1.6))); g.stroke(); }
  if (k > 0.55) { g.save(); g.globalAlpha = ease((k - 0.55) / 0.3); g.translate(W * 0.5, H * 0.93); g.rotate(-0.04); T(g, "KFC 予約スタート!", 0, 0, H * 0.065, KRED, JP, "900", "center", W * 0.92); g.restore(); }
};
/** the manager's poster (portrait 0.9 x 1.2): turkey (an X slashes over it at k) vs chicken */
export const drawPoster = (g: CanvasRenderingContext2D, W: number, H: number, k: number) => {
  g.fillStyle = "#fff6e0"; g.fillRect(0, 0, W, H); g.strokeStyle = KRED; g.lineWidth = W * 0.03; g.strokeRect(W * 0.02, W * 0.02, W - W * 0.04, H - W * 0.04);
  T(g, "CHRISTMAS", W / 2, H * 0.085, H * 0.075, KRED); T(g, "クリスマスは", W / 2, H * 0.155, H * 0.05, INKC, JP);
  g.save(); g.translate(W * 0.5, H * 0.35); g.lineWidth = 6; g.strokeStyle = INKC;
  g.fillStyle = "#f2f0ea"; g.beginPath(); g.ellipse(0, H * 0.06, W * 0.3, H * 0.03, 0, 0, 7); g.fill(); g.stroke();
  g.fillStyle = "#c8782e"; g.beginPath(); g.ellipse(0, 0, W * 0.2, H * 0.08, 0, 0, 7); g.fill(); g.stroke();
  for (const s of [-1, 1]) { g.fillStyle = "#a85a1e"; g.beginPath(); g.ellipse(s * W * 0.16, -H * 0.02, W * 0.07, H * 0.045, s * 0.5, 0, 7); g.fill(); g.stroke(); g.fillStyle = "#f4ece0"; g.beginPath(); g.arc(s * W * 0.22, -H * 0.06, W * 0.02, 0, 7); g.fill(); g.stroke(); }
  g.restore();
  T(g, "TURKEY?", W / 2, H * 0.49, H * 0.045, "#6a5a6a");
  if (k > 0) { g.strokeStyle = KRED; g.lineWidth = W * 0.035; g.lineCap = "round"; const a = ease(Math.min(1, k * 2)), b = ease(Math.max(0, k * 2 - 1));
    g.beginPath(); g.moveTo(W * 0.22, H * 0.24); g.lineTo(W * (0.22 + 0.56 * a), H * (0.24 + 0.27 * a)); g.stroke();
    if (b > 0) { g.beginPath(); g.moveTo(W * 0.78, H * 0.24); g.lineTo(W * (0.78 - 0.56 * b), H * (0.24 + 0.27 * b)); g.stroke(); } }
  drawDrumstick2D(g, W * 0.37, H * 0.71, W * 0.0024, -0.5); drawDrumstick2D(g, W * 0.62, H * 0.7, W * 0.0024, 0.4);
  T(g, "チキン!", W / 2, H * 0.885, H * 0.075, KRED, JP); T(g, "CHICKEN!", W / 2, H * 0.95, H * 0.04, INKC);
};
/** a wall calendar (portrait): DECEMBER of the given year, 24-25 in red */
export const drawCalDec = (g: CanvasRenderingContext2D, W: number, H: number, year = "1970") => {
  g.fillStyle = "#f4ecd8"; g.fillRect(0, 0, W, H); g.fillStyle = "#2a6a3a"; g.fillRect(0, 0, W, H * 0.24);
  T(g, year, W / 2, H * 0.09, H * 0.1, "#ffffff"); T(g, "12月  DECEMBER", W / 2, H * 0.185, H * 0.055, "#ffe8a0", JP, "900", "center", W * 0.9);
  const cw = W / 7, ch = H * 0.12, y0 = H * 0.33;
  for (let d = 1; d <= 31; d++) { const c = (d + 1) % 7, r = Math.floor((d + 1) / 7); T(g, String(d), cw * (c + 0.5), y0 + r * ch, H * 0.05, d === 24 || d === 25 ? KRED : INKC, SANS, "700"); }
};
/** speech bubble: text lines, tail -1 = bottom-left, +1 = bottom-right */
export const drawBubble = (g: CanvasRenderingContext2D, W: number, H: number, lines: [string, string?, string?][], tail: -1 | 1, fill = "#ffffff") => {
  g.fillStyle = fill; g.strokeStyle = INKC; g.lineWidth = W * 0.016; g.lineJoin = "round";
  g.beginPath(); g.roundRect(W * 0.03, H * 0.04, W * 0.94, H * 0.72, H * 0.14); g.fill(); g.stroke();
  const tx = tail < 0 ? W * 0.24 : W * 0.76; g.beginPath(); g.moveTo(tx - W * 0.06, H * 0.74); g.lineTo(tx + tail * W * 0.04, H * 0.97); g.lineTo(tx + W * 0.05, H * 0.74); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = fill; g.fillRect(tx - W * 0.052, H * 0.7, W * 0.094, H * 0.07);
  const n = lines.length; lines.forEach(([s, col, font], i) => T(g, s, W / 2, H * 0.04 + (H * 0.72 * (i + 0.55)) / n, Math.min(H * 0.3, (H * 0.6) / (n + 0.3)), col ?? INKC, font ?? SANS, "900", "center", W * 0.84));
};
/** think bubble with a roast turkey; a red X slashes over it at kx (square canvas, side W) */
export const drawThinkTurkey = (g: CanvasRenderingContext2D, W: number, kx: number) => {
  g.fillStyle = "#ffffff"; g.strokeStyle = INKC; g.lineWidth = W * 0.022;
  for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; g.beginPath(); g.arc(W / 2 + W * 0.3 * Math.cos(a), W * 0.42 + W * 0.24 * Math.sin(a), W * 0.13, 0, 7); g.fill(); g.stroke(); }
  g.beginPath(); g.ellipse(W / 2, W * 0.42, W * 0.36, W * 0.28, 0, 0, 7); g.fill();
  g.beginPath(); g.arc(W * 0.3, W * 0.8, W * 0.045, 0, 7); g.fill(); g.stroke(); g.beginPath(); g.arc(W * 0.22, W * 0.91, W * 0.028, 0, 7); g.fill(); g.stroke();
  g.save(); g.translate(W / 2, W * 0.44); const s = W / 640; g.scale(s, s); g.lineWidth = 9; g.strokeStyle = INKC;
  g.fillStyle = "#f2f0ea"; g.beginPath(); g.ellipse(0, 60, 190, 26, 0, 0, 7); g.fill(); g.stroke();
  g.fillStyle = "#c8782e"; g.beginPath(); g.ellipse(0, 0, 130, 70, 0, 0, 7); g.fill(); g.stroke();
  for (const sx of [-1, 1]) { g.fillStyle = "#a85a1e"; g.beginPath(); g.ellipse(sx * 100, -20, 46, 34, sx * 0.5, 0, 7); g.fill(); g.stroke(); g.fillStyle = "#f4ece0"; g.beginPath(); g.arc(sx * 140, -50, 14, 0, 7); g.fill(); g.stroke(); }
  g.restore();
  if (kx > 0) { g.strokeStyle = KRED; g.lineWidth = W * 0.05; g.lineCap = "round"; const a = ease(Math.min(1, kx * 2)), b = ease(Math.max(0, kx * 2 - 1));
    g.beginPath(); g.moveTo(W * 0.24, W * 0.2); g.lineTo(W * (0.24 + 0.52 * a), W * (0.2 + 0.46 * a)); g.stroke();
    if (b > 0) { g.beginPath(); g.moveTo(W * 0.76, W * 0.2); g.lineTo(W * (0.76 - 0.52 * b), W * (0.2 + 0.46 * b)); g.stroke(); } }
};
/** apartment-block windows at night: most show a family around a table with a red-and-white barrel */
export const blockTex = (cols: number, rows: number, seed = 1) => {
  const cw = 128, ch = 112, W = cols * cw, H = rows * ch;
  const draw = (g: CanvasRenderingContext2D, em: boolean) => {
    g.fillStyle = em ? "#000000" : "#c8c0b4"; g.fillRect(0, 0, W, H);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const i = r * cols + c, x = c * cw + 14, y = r * ch + 14, w = cw - 28, h = ch - 40, lit = rnd(i + seed * 97, 1) > 0.1;
      if (!em) { g.fillStyle = "#9a9288"; g.fillRect(c * cw + 8, r * ch + ch - 22, cw - 16, 8); }
      if (!lit) { g.fillStyle = em ? "#05060a" : "#2a2e3a"; g.fillRect(x, y, w, h); continue; }
      const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, "#ffe2a8"); gr.addColorStop(1, "#ffb860"); g.fillStyle = gr; g.fillRect(x, y, w, h);
      if (rnd(i + seed * 97, 2) > 0.15) {
        g.fillStyle = "rgba(60,30,30,0.85)"; const n = 2 + Math.floor(3 * rnd(i, 3));
        for (let k = 0; k < n; k++) { const px = x + w * (0.15 + (0.7 * k) / Math.max(1, n - 1)), sz = k === n - 1 && n > 2 ? 0.75 : 1; g.beginPath(); g.arc(px, y + h * 0.42, 9 * sz, 0, 7); g.fill(); g.beginPath(); g.roundRect(px - 11 * sz, y + h * 0.52, 22 * sz, h * 0.4, 6); g.fill(); }
        g.fillStyle = "#6a3a2a"; g.fillRect(x + 4, y + h * 0.82, w - 8, h * 0.18);
        const bx = x + w * (0.35 + 0.3 * rnd(i, 4)), by = y + h * 0.82; for (let s = 0; s < 5; s++) { g.fillStyle = s % 2 ? KWHITE : KRED; g.fillRect(bx - 12 + s * 5, by - 22, 5, 22); }
        g.fillStyle = CRUST; g.beginPath(); g.ellipse(bx, by - 24, 13, 5, 0, 0, 7); g.fill();
      } else { g.fillStyle = "rgba(255,255,255,0.35)"; g.fillRect(x + w * 0.1, y, w * 0.25, h); g.fillRect(x + w * 0.65, y, w * 0.25, h); }
      if (!em) { g.strokeStyle = "#6a6a72"; g.lineWidth = 3; g.strokeRect(x, y, w, h); g.beginPath(); g.moveTo(x + w / 2, y); g.lineTo(x + w / 2, y + h); g.stroke(); } }
  };
  return { col: ctex(W, H, (g) => draw(g, false)), em: ctex(W, H, (g) => draw(g, true)) };
};

// ---------------- a Christmas tree built of barrels (instanced), with a star and a spiral of bulbs ----------------
export class BarrelTree {
  root = new THREE.Group(); lights: THREE.Mesh[] = []; height: number;
  constructor(base = 2.3, layers = 10, s = 1.5) {
    const R = this.root, bh = 0.3 * s, mats: THREE.Matrix4[] = [];
    const o = new THREE.Object3D();
    for (let L = 0; L < layers; L++) {
      const r = base * (1 - L / (layers + 0.5)), n = Math.max(3, Math.floor((2 * Math.PI * r) / (0.36 * s)));
      for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2 + L * 0.37; o.position.set(r * Math.cos(a), L * bh, r * Math.sin(a)); o.rotation.set(0, -a + Math.PI / 2, 0); o.scale.setScalar(s); o.updateMatrix(); mats.push(o.matrix.clone()); }
      // fill the inside of the bottom layers so no gaps show
      if (L < layers - 2) { const r2 = r * 0.55, n2 = Math.max(3, Math.floor((2 * Math.PI * r2) / (0.36 * s))); for (let k = 0; k < n2; k++) { const a = (k / n2) * Math.PI * 2; o.position.set(r2 * Math.cos(a), L * bh, r2 * Math.sin(a)); o.rotation.set(0, -a, 0); o.updateMatrix(); mats.push(o.matrix.clone()); } }
    }
    o.position.set(0, layers * bh, 0); o.rotation.set(0, 0.4, 0); o.updateMatrix(); mats.push(o.matrix.clone());
    this.height = (layers + 1) * bh;
    const sideGeo = new THREE.CylinderGeometry(0.17, 0.14, 0.3, 24, 1, true); sideGeo.translate(0, 0.15, 0);
    const topGeo = new THREE.CircleGeometry(0.172, 24); topGeo.rotateX(-Math.PI / 2); topGeo.translate(0, 0.3, 0);
    const side = new THREE.InstancedMesh(sideGeo, new THREE.MeshLambertMaterial({ map: BT ?? (BT = barrelTex()), side: THREE.DoubleSide }), mats.length);
    const top = new THREE.InstancedMesh(topGeo, new THREE.MeshLambertMaterial({ map: ctex(256, 256, (g) => { g.fillStyle = KRED; g.fillRect(0, 0, 256, 256); g.fillStyle = KWHITE; g.beginPath(); g.arc(128, 128, 96, 0, 7); g.fill(); T(g, "KFC", 128, 132, 70, KRED, SANS, "900"); }) }), mats.length);
    mats.forEach((m, i) => { side.setMatrixAt(i, m); top.setMatrixAt(i, m); });
    side.castShadow = side.receiveShadow = true; top.receiveShadow = true; R.add(side, top);
    // the star
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.0, 2.5, 0.9) })); star.scale.set(1, 1.3, 0.45); star.position.set(0, this.height + 0.35, 0); R.add(star);
    // spiral of bulbs
    const turns = 4.5, nb = 120;
    for (let i = 0; i < nb; i++) { const u = i / nb, a = u * turns * Math.PI * 2, y = u * (this.height - 0.2) + 0.15, r = base * (1 - y / (this.height + 0.3)) + 0.26 * s;
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(BULB[i % 5]).multiplyScalar(2.2) })); m.position.set(r * Math.cos(a), y, r * Math.sin(a)); R.add(m); this.lights.push(m); }
  }
  update(t: number) { twinkle(this.lights, t); }
}

// ---------------- falling snow (points in a box around the origin) ----------------
export class SnowFall {
  points: THREE.Points; private base: Float32Array; private pos: Float32Array; private H: number;
  constructor(n = 2600, w = 50, h = 22, d = 50, cx = 0, cz = 0, size = 0.09) {
    this.H = h; this.base = new Float32Array(n * 4); this.pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { this.base[i * 4] = cx + (rnd(i, 41) - 0.5) * w; this.base[i * 4 + 1] = rnd(i, 42) * h; this.base[i * 4 + 2] = cz + (rnd(i, 43) - 0.5) * d; this.base[i * 4 + 3] = rnd(i, 44); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(this.pos, 3));
    const dot = ctex(32, 32, (g) => { const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.5, "rgba(255,255,255,0.8)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, 32, 32); });
    this.points = new THREE.Points(geo, new THREE.PointsMaterial({ size, map: dot, transparent: true, depthWrite: false, color: new THREE.Color(1.3, 1.3, 1.4), sizeAttenuation: true }));
    this.points.frustumCulled = false; this.update(0);
  }
  update(t: number) { const b = this.base, p = this.pos, n = b.length / 4;
    for (let i = 0; i < n; i++) { const ph = b[i * 4 + 3], sp = 0.55 + 0.4 * ph; p[i * 3] = b[i * 4] + 0.35 * Math.sin(t * (0.6 + ph) + ph * 20); p[i * 3 + 1] = (((b[i * 4 + 1] - t * sp) % this.H) + this.H) % this.H; p[i * 3 + 2] = b[i * 4 + 2] + 0.25 * Math.cos(t * 0.7 + ph * 13); }
    (this.points.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true; }
}
