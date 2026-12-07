// Ported from the Lantern Pro engine: templates/lantern-pro/familymart-kit/fmkit.ts
// (c) Thys; engine lineage MIT, see packages/renderer/LICENSE and THIRD_PARTY_NOTICES.md. Do not import from the reference folder at runtime.
// FamilyMart short (lantern-pro): stores, props and boards, all original. Brands appear only as plain words
// ("FamilyMart", "FAMIMA!!", "7-ELEVEN", "SEIYU", "MEGA MART" = a made-up American supermarket): no logos, no trade dress.
//  FFront(era): the shop front (LFront build, front face at z = 0 facing +z, 8 m wide):
//    "now" = today's Tokyo store at night;  "jp73" = the 1973 first store (opening flowers);  "la" = the 2005 Los Angeles
//    store (opening flowers), whose sign wipes FamilyMart -> FAMIMA!! (setSign("wipe", k)), goes dark, or is blank;
//    CLOSED 2015 and FOR LEASE cards on the window (hidden by default).
//  3D: Famichiki hot case, ticket kiosk (a ticket slides out), parcel, register, shopping cart, palm tree, MEGA MART,
//    street-lamp banner, road sign, a chiller of sushi / panini / lunch boxes with $ tags.
//  Boards: "copy?" whiteboard with a red X, California plan map (200 targets, n filled near L.A.), year banners.
//  2D held props: bill, Famichiki (with a bite), briefcase, Japan flag is in konbini.ts.
import * as THREE from "three";
import { rnd } from "../../engine/paintkit";
import { lam, phong, box, cyl, sh, ctex, SANS, JP, Pane } from "../../engine/pockyprops";
import { T, INKC, RED } from "../seven/konbini";
import { LFront } from "../lawson/lawsonkit";

export const FBLUE = "#1a5cb0", FGREEN = "#22a04a", FWHITE = "#fbfbf6";
const ease = (x: number) => { const u = Math.max(0, Math.min(1, x)); return u * u * (3 - 2 * u); };

// ---------------- signs ----------------
/** the fascia sign (landscape 7.6 x 0.78): white board, green band over a blue band, the name in blue */
const fmBase = (g: CanvasRenderingContext2D, W: number, H: number, name: string) => {
  g.fillStyle = FWHITE; g.fillRect(0, 0, W, H);
  g.fillStyle = FGREEN; g.fillRect(0, 0, W, H * 0.2); g.fillStyle = FBLUE; g.fillRect(0, H * 0.8, W, H * 0.2);
  T(g, name, W / 2, H * 0.52, H * 0.5, FBLUE, SANS, "900", "center", W * 0.8);
};
export type FSign = "fm" | "famima" | "wipe" | "dark" | "blank";
export const drawFSign = (g: CanvasRenderingContext2D, W: number, H: number, mode: FSign, k = 0) => {
  if (mode === "blank") { g.fillStyle = "#d8d6d0"; g.fillRect(0, 0, W, H); g.fillStyle = "rgba(0,0,0,0.08)"; for (let i = 0; i < 6; i++) g.fillRect(W * (0.1 + 0.15 * i), H * 0.3, W * 0.06, H * 0.4); return; }
  if (mode === "famima") { fmBase(g, W, H, "FAMIMA!!"); return; }
  fmBase(g, W, H, "FamilyMart");
  if (mode === "wipe" && k > 0) { const x = W * ease(k); g.save(); g.beginPath(); g.rect(0, 0, x, H); g.clip(); fmBase(g, W, H, "FAMIMA!!"); g.restore(); if (k < 1) { g.fillStyle = INKC; g.fillRect(x - H * 0.05, 0, H * 0.1, H); } }
  if (mode === "dark") { g.fillStyle = "rgba(20,22,30,0.72)"; g.fillRect(0, 0, W, H); }
};
const card = (w: number, h: number, draw: (g: CanvasRenderingContext2D, W: number, H: number) => void) => { const W = 600, H = Math.round((600 * h) / w);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), lam({ map: ctex(W, H, (g) => draw(g, W, H)) })); return m; };

export class FFront {
  root: THREE.Group; f: LFront; closed: THREE.Mesh; lease: THREE.Mesh; papers: THREE.Mesh[] = []; private last = "";
  constructor(era: "now" | "jp73" | "la") {
    this.f = new LFront(era === "now" ? "now" : "jp75"); this.root = this.f.root;
    // the jp75 build has a LAWSON-named noren over the door: take it off
    this.root.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; const p = (m.geometry as THREE.PlaneGeometry).parameters as { width?: number; height?: number };
      if (p && p.width === 1.3 && p.height === 0.62) m.visible = false; });
    if (era === "now") this.root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && (m.material as THREE.MeshLambertMaterial).color && m.position.y === 0.35 && m.position.z === 0.5) (m.material as THREE.MeshLambertMaterial).color.set([FGREEN, FBLUE, "#e8e4dc"][Math.round((m.position.x - 2.5) / 0.42)] ?? "#e8e4dc"); });
    this.closed = card(1.6, 1.0, (g, W, H) => { g.fillStyle = "#fff8e8"; g.fillRect(0, 0, W, H); g.strokeStyle = RED; g.lineWidth = 16; g.strokeRect(8, 8, W - 16, H - 16); T(g, "CLOSED", W / 2, H * 0.42, H * 0.34, RED); T(g, "2015", W / 2, H * 0.76, H * 0.2, INKC); });
    this.closed.position.set(-2.25, 1.45, 0.06); this.closed.rotation.z = -0.05; this.closed.visible = false; this.root.add(this.closed);
    this.lease = card(1.7, 1.0, (g, W, H) => { g.fillStyle = "#f6f2e6"; g.fillRect(0, 0, W, H); g.strokeStyle = "#2a4a8a"; g.lineWidth = 14; g.strokeRect(7, 7, W - 14, H - 14); T(g, "FOR", W / 2, H * 0.27, H * 0.2, "#2a4a8a"); T(g, "LEASE", W / 2, H * 0.6, H * 0.36, "#2a4a8a"); });
    this.lease.position.set(2.9, 1.45, 0.07); this.lease.visible = false; this.root.add(this.lease);
    // brown paper over the windows when the store is empty (hidden by default)
    const paper = lam({ map: ctex(256, 160, (g) => { g.fillStyle = "#c8a878"; g.fillRect(0, 0, 256, 160); g.strokeStyle = "rgba(90,60,30,0.35)"; g.lineWidth = 2; for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(0, 18 * i + 4); g.lineTo(256, 18 * i + 10); g.stroke(); } }) });
    for (const [x, w] of [[-2.25, 3.1], [2.9, 1.8], [0, 1.25]] as const) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, x === 0 ? 2.1 : 1.9), paper); m.position.set(x, x === 0 ? 1.3 : 1.35, 0.03); m.visible = false; this.root.add(m); this.papers.push(m); }
    this.setSign("fm");
  }
  empty(on: boolean) { this.papers.forEach((m) => { m.visible = on; }); }
  setSign(mode: FSign, k = 0) { const key = `${mode}${Math.round(k * 60)}`; if (key === this.last) return; this.last = key; this.f.sign.set(key, (g, W, H) => drawFSign(g, W, H, mode, k)); }
  get flowers() { return this.f.flowers; }
}

// ---------------- boards ----------------
/** a vertical street-lamp banner (portrait): small line on top, a big year, small line below */
export const drawBanner = (g: CanvasRenderingContext2D, W: number, H: number, top: string, big: string, low: string, bg: string, fg = "#ffffff", font = SANS) => {
  g.fillStyle = bg; g.fillRect(0, 0, W, H); g.strokeStyle = fg; g.lineWidth = W * 0.035; g.strokeRect(W * 0.05, W * 0.05, W * 0.9, H - W * 0.1);
  T(g, top, W / 2, H * 0.16, H * 0.075, fg, font, "900", "center", W * 0.84); T(g, big, W / 2, H * 0.5, H * 0.24, fg, SANS, "900", "center", W * 0.88); T(g, low, W / 2, H * 0.82, H * 0.07, fg, font, "900", "center", W * 0.84);
};
/** the office whiteboard (1.5 x 1.25): a 7-ELEVEN shop sketch -> "COPY?"; k > 0 slams a red X over the copy */
export const drawCopyBoard = (g: CanvasRenderingContext2D, W: number, H: number, k: number) => {
  g.fillStyle = "#fbfbf8"; g.fillRect(0, 0, W, H); g.strokeStyle = "#8a8e96"; g.lineWidth = W * 0.02; g.strokeRect(W * 0.01, W * 0.01, W * 0.98, H - W * 0.02);
  const shop = (x: number, y: number, w: number, dashed: boolean) => { g.save(); g.lineWidth = W * 0.008; g.strokeStyle = INKC; if (dashed) g.setLineDash([W * 0.02, W * 0.014]);
    g.strokeRect(x, y, w, w * 0.7); if (!dashed) { const sw = w * 0.7 * 0.12; ["#f08a2a", "#2a9a4a", "#d4232a"].forEach((c, i) => { g.fillStyle = c; g.fillRect(x, y + w * 0.1 + i * sw, w, sw); }); T(g, "7-ELEVEN", x + w / 2, y + w * 0.06, w * 0.12, INKC); }
    else T(g, "COPY?", x + w / 2, y + w * 0.2, w * 0.14, "#2a4a8a");
    g.strokeRect(x + w * 0.38, y + w * 0.38, w * 0.24, w * 0.32); g.strokeRect(x + w * 0.08, y + w * 0.42, w * 0.22, w * 0.16); g.strokeRect(x + w * 0.7, y + w * 0.42, w * 0.22, w * 0.16); g.restore(); };
  T(g, "7-ELEVEN IS HERE.", W / 2, H * 0.12, H * 0.075, INKC, SANS, "900", "center", W * 0.9);
  shop(W * 0.06, H * 0.32, W * 0.36, false); shop(W * 0.58, H * 0.32, W * 0.36, true);
  g.strokeStyle = "#2a4a8a"; g.lineWidth = W * 0.012; g.beginPath(); g.moveTo(W * 0.44, H * 0.52); g.lineTo(W * 0.56, H * 0.52); g.lineTo(W * 0.53, H * 0.49); g.moveTo(W * 0.56, H * 0.52); g.lineTo(W * 0.53, H * 0.55); g.stroke();
  T(g, "どうする?  WHAT NOW?", W / 2, H * 0.86, H * 0.065, "#2a4a8a", JP, "800", "center", W * 0.9);
  if (k > 0) { const s = 1.5 - 0.5 * ease(k * 1.4), cx = W * 0.76, cy = H * 0.57, r = W * 0.2 * s; g.strokeStyle = RED; g.lineCap = "round"; g.lineWidth = W * 0.04;
    g.beginPath(); g.moveTo(cx - r, cy - r); g.lineTo(cx + r, cy + r); g.moveTo(cx + r, cy - r); g.lineTo(cx - r, cy + r); g.stroke(); }
};
// California outline (lon, lat) and the plan targets: 200 circles inside it (coastal margin), nearest-to-L.A. first
const CA: [number, number][] = [[-124.2, 42.0], [-120.0, 42.0], [-120.0, 39.0], [-114.6, 35.0], [-114.6, 34.3], [-114.4, 34.0], [-114.7, 32.7], [-117.1, 32.5], [-117.3, 33.0], [-118.0, 33.7], [-118.5, 34.0],
  [-119.2, 34.2], [-120.6, 34.5], [-120.6, 35.0], [-121.3, 35.6], [-121.9, 36.3], [-121.9, 36.9], [-122.4, 37.2], [-122.5, 37.8], [-123.0, 38.0], [-123.7, 38.9], [-123.8, 39.8], [-124.3, 40.3], [-124.1, 41.0]];
const inPoly = (x: number, y: number, P: [number, number][]) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, yi] = P[i], [xj, yj] = P[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c; } return c; };
const inLand = (x: number, y: number) => { const m = 0.28; return inPoly(x, y, CA) && inPoly(x + m, y, CA) && inPoly(x - m, y, CA) && inPoly(x, y + m, CA) && inPoly(x, y - m, CA); };
let TGT: [number, number][] | null = null;
const targets = () => { if (TGT) return TGT; const pts: [number, number][] = [];
  for (let i = 0; pts.length < 200 && i < 40000; i++) { const x = -124.4 + 10.3 * rnd(i, 11), y = 32.5 + 9.5 * rnd(i, 12); if (!inLand(x, y)) continue; if (pts.some(([a, b]) => Math.hypot((a - x) * 0.8, b - y) < 0.3)) continue; pts.push([x, y]); }
  // the first 12 are the stores that opened: around L.A.
  const LA: [number, number] = [-118.25, 34.05]; const near: [number, number][] = [];
  for (let i = 0; near.length < 12 && i < 4000; i++) { const x = LA[0] + 1.1 * (rnd(i, 21) - 0.5), y = LA[1] + 0.6 * (rnd(i, 22) - 0.5) + 0.15; if (!inLand(x, y)) continue; if (near.some(([a, b]) => Math.hypot(a - x, b - y) < 0.14)) continue; near.push([x, y]); }
  TGT = [...near, ...pts.slice(0, 188)]; return TGT; };
/** the easel plan (portrait 1.0 x 1.2): "THE PLAN: 200 STORES", California, 200 empty circles; n of them filled */
export const drawPlanMap = (g: CanvasRenderingContext2D, W: number, H: number, n: number, sad = 0) => {
  g.fillStyle = "#f6f0e0"; g.fillRect(0, 0, W, H); g.strokeStyle = INKC; g.lineWidth = W * 0.02; g.strokeRect(W * 0.01, W * 0.01, W * 0.98, H - W * 0.02);
  T(g, "THE PLAN", W / 2, H * 0.07, H * 0.055, "#5a5a64", SANS, "900"); T(g, "200 STORES", W / 2, H * 0.14, H * 0.075, FBLUE, SANS, "900", "center", W * 0.9);
  const mx = W * 0.12, my = H * 0.2, mw = W * 0.76, mh = H * 0.62, px = (lon: number) => mx + ((lon + 124.6) / 10.7) * mw, py = (lat: number) => my + ((42.2 - lat) / 9.9) * mh;
  g.beginPath(); CA.forEach(([x, y], i) => (i ? g.lineTo(px(x), py(y)) : g.moveTo(px(x), py(y)))); g.closePath(); g.fillStyle = "#d8e8c8"; g.fill(); g.strokeStyle = INKC; g.lineWidth = W * 0.008; g.stroke();
  const t = targets(), r = W * 0.011;
  t.forEach(([x, y], i) => { g.beginPath(); g.arc(px(x), py(y), r, 0, 7); if (i < n) { g.fillStyle = FGREEN; g.fill(); g.strokeStyle = INKC; g.lineWidth = W * 0.004; g.stroke(); } else { g.strokeStyle = "rgba(26,92,176,0.55)"; g.lineWidth = W * 0.004; g.stroke(); } });
  T(g, "L.A.", px(-118.25) + W * 0.09, py(34.05) - H * 0.012, H * 0.03, INKC, SANS, "900");
  const nn = Math.round(n); T(g, `${nn} / 200`, W / 2, H * 0.91, H * 0.08, sad > 0.5 ? RED : INKC, SANS, "900");
};
/** the green road sign (landscape 1.8 x 1.0) */
export const drawRoadSign = (g: CanvasRenderingContext2D, W: number, H: number, a: string, b: string, c: string, font = SANS) => {
  g.fillStyle = "#1e6a3e"; g.fillRect(0, 0, W, H); g.strokeStyle = "#ffffff"; g.lineWidth = H * 0.04; g.strokeRect(H * 0.05, H * 0.05, W - H * 0.1, H - H * 0.1);
  T(g, a, W * 0.5, H * 0.3, H * 0.24, "#ffffff", font, "900", "center", W * 0.8); T(g, b, W * 0.5, H * 0.56, H * 0.17, "#ffffff", SANS, "900", "center", W * 0.8); T(g, c, W * 0.5, H * 0.8, H * 0.16, "#ffe88a", SANS, "900", "center", W * 0.8);
};

// ---------------- 3D props ----------------
/** a street lamp with one portrait banner (0.8 x 1.6) facing +z; returns the group and the banner Pane */
export const makeBannerPost = (draw: (g: CanvasRenderingContext2D, W: number, H: number) => void, h = 5.6) => {
  const g = new THREE.Group(), m = lam({ color: "#3a3e48" });
  g.add(cyl(0.07, 0.09, h, m, 0, h / 2, 0, 8), box(0.9, 0.07, 0.07, m, 0.4, h - 0.05, 0), box(0.36, 0.18, 0.26, lam({ color: "#f2ece0" }), 0.78, h - 0.16, 0));
  g.add(box(0.05, 0.05, 0.05, m, 0, h - 0.9, 0.05), box(0.86, 0.04, 0.04, m, 0.43, h - 0.85, 0.03), box(0.86, 0.04, 0.04, m, 0.43, h - 2.47, 0.03));
  const p = new Pane(0.8, 1.6, 400, 1.0, true); p.set("b", draw); p.mesh.position.set(0.43, h - 1.66, 0.05); g.add(p.mesh);
  return { g: sh(g), p };
};
export const makeRoadSign = (draw: (g: CanvasRenderingContext2D, W: number, H: number) => void, w = 1.8, h = 1.0, post = 2.0) => {
  const g = new THREE.Group(), m = lam({ color: "#8a8e96" });
  for (const dx of [-w * 0.3, w * 0.3]) g.add(cyl(0.04, 0.04, post + h, m, dx, (post + h) / 2, -0.04, 8));
  const p = new Pane(w, h, 720, 1.0, true); p.set("r", draw); p.mesh.position.set(0, post + h / 2, 0.0); g.add(p.mesh, box(w + 0.04, h + 0.04, 0.03, lam({ color: "#e8e8e4" }), 0, post + h / 2, -0.03));
  return sh(g);
};
/** the Famichiki hot case (0.8 wide, front at +z): golden patties in paper sleeves, and a tag that can light up */
export class FamiCase {
  root = new THREE.Group(); tag: THREE.Mesh; private tagM: THREE.MeshBasicMaterial;
  constructor() { const g = this.root;
    g.add(box(0.8, 0.06, 0.45, lam({ color: "#c8ccd4" }), 0, 0.03, 0), box(0.8, 0.06, 0.45, lam({ color: "#c8ccd4" }), 0, 0.5, 0));
    for (const x of [-0.4, 0.4]) g.add(box(0.02, 0.5, 0.45, phong({ color: "#e8f4ff", transparent: true, opacity: 0.25, depthWrite: false }), x, 0.27, 0));
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 0.42), phong({ color: "#fff4e0", transparent: true, opacity: 0.1, specular: "#ffffff", shininess: 140, depthWrite: false })); glass.position.set(0, 0.27, 0.226); g.add(glass);
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 0.42), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.15, 0.7) })); glow.position.set(0, 0.27, -0.222); g.add(glow);
    const meat = lam({ color: "#d89030" }), crumb = lam({ color: "#c07a22" });
    const sleeveT = ctex(128, 128, (c) => { c.fillStyle = "#fbf8ee"; c.fillRect(0, 0, 128, 128); c.fillStyle = FGREEN; c.fillRect(0, 70, 128, 14); c.fillStyle = FBLUE; c.fillRect(0, 84, 128, 14); });
    const sleeve = lam({ map: sleeveT });
    for (const y of [0.06, 0.28]) for (let k = 0; k < 4; k++) { const cx = -0.28 + k * 0.19;
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.062, 0.022, 14), meat); p.scale.set(1.25, 1, 1); p.rotation.x = Math.PI / 2 - 0.25; p.position.set(cx, y + 0.11, 0.0); g.add(p);
      const c2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.012, 0), crumb); c2.position.set(cx + 0.02, y + 0.13, 0.015); g.add(c2);
      g.add(box(0.15, 0.09, 0.03, sleeve, cx, y + 0.065, 0.025)); }
    this.tagM = new THREE.MeshBasicMaterial({ map: ctex(512, 110, (c) => { c.fillStyle = FGREEN; c.fillRect(0, 0, 512, 110); c.fillStyle = FBLUE; c.fillRect(0, 84, 512, 26); T(c, "ファミチキ  FAMICHIKI", 256, 44, 46, "#ffffff", JP, "900", "center", 490); }), color: new THREE.Color(1, 1, 1) });
    this.tag = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.17), this.tagM); this.tag.position.set(0, 0.64, 0.0); g.add(this.tag);
    sh(g); }
  /** 0..1: the tag brightens (k = 1 is bright) */
  light(k: number) { const v = 1 + 0.7 * k; this.tagM.color.setRGB(v, v, v); }
}
/** a ticket kiosk (0.6 x 1.45, screen at +z) with a ticket that slides out of the slot (setTicket 0..1) */
export class Kiosk {
  root = new THREE.Group(); private ticket: THREE.Mesh;
  constructor() { const g = this.root;
    g.add(box(0.62, 1.45, 0.5, lam({ color: "#e8eaee" }), 0, 0.725, 0), box(0.66, 0.12, 0.54, lam({ color: FBLUE }), 0, 1.5, 0));
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.36), new THREE.MeshBasicMaterial({ map: ctex(460, 360, (c) => { c.fillStyle = "#1a2a5a"; c.fillRect(0, 0, 460, 360);
      T(c, "チケット", 230, 70, 50, "#ffe88a", JP, "900"); T(c, "CONCERT", 230, 150, 62, "#ffffff"); T(c, "TICKETS", 230, 220, 62, "#ffffff"); c.fillStyle = "#f08a2a"; c.beginPath(); c.roundRect(110, 270, 240, 60, 16); c.fill(); T(c, "PRINT", 230, 300, 34, "#ffffff"); }), color: new THREE.Color(1.25, 1.25, 1.25) }));
    scr.position.set(0, 1.15, 0.252); g.add(scr);
    g.add(box(0.3, 0.03, 0.04, lam({ color: "#2a2e38" }), 0, 0.78, 0.25));
    this.ticket = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.1), lam({ map: ctex(440, 200, (c) => { c.fillStyle = "#fff4d8"; c.fillRect(0, 0, 440, 200); c.fillStyle = "#e8402a"; c.fillRect(0, 0, 440, 44); T(c, "CONCERT", 220, 22, 30, "#ffffff"); T(c, "ADMIT ONE", 220, 100, 44, INKC); T(c, "★ ★ ★", 220, 160, 34, "#e8402a"); }), side: THREE.DoubleSide }));
    this.ticket.rotation.x = -1.2; g.add(this.ticket); this.setTicket(0); sh(g); }
  setTicket(k: number) { const u = ease(k); this.ticket.visible = k > 0; this.ticket.position.set(0, 0.775 - 0.03 * u, 0.26 + 0.09 * u); }
}
/** a cardboard parcel with a shipping label (0.42 x 0.3 x 0.32) */
export const makeParcel = () => { const g = new THREE.Group(); const m = lam({ color: "#c89a62" });
  g.add(box(0.42, 0.3, 0.32, m, 0, 0.15, 0), box(0.43, 0.04, 0.06, lam({ color: "#d8b07a" }), 0, 0.3, 0));
  const lab = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.14), lam({ map: ctex(330, 210, (c) => { c.fillStyle = "#ffffff"; c.fillRect(0, 0, 330, 210); c.fillStyle = FGREEN; c.fillRect(0, 0, 330, 50); T(c, "宅配便", 165, 26, 34, "#ffffff", JP, "900"); T(c, "PACKAGE", 165, 100, 42, INKC); c.fillStyle = INKC; for (let i = 0; i < 18; i++) c.fillRect(40 + i * 14, 140, i % 3 ? 6 : 10, 50); }) }));
  lab.position.set(0.05, 0.16, 0.161); g.add(lab); return sh(g); };
export const makeRegister = () => { const g = new THREE.Group();
  g.add(box(0.42, 0.14, 0.36, lam({ color: "#3a3e48" }), 0, 0.07, 0), box(0.34, 0.05, 0.2, lam({ color: "#c8ccd4" }), 0, 0.17, 0.04));
  const s = box(0.34, 0.24, 0.03, lam({ color: "#2a2e38" }), 0, 0.34, -0.12); s.rotation.x = -0.25; g.add(s);
  const sc = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.2), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.7, 1.0, 1.2) })); sc.position.set(0, 0.34, -0.1); sc.rotation.x = -0.25; g.add(sc); return sh(g); };
/** a shopping cart (0.9 long along x, handle at -x), loaded with groceries */
export const makeCart = (seed = 0) => { const g = new THREE.Group(), w = lam({ color: "#a8acb4" }), r = lam({ color: "#d4232a" });
  for (const z of [-0.28, 0.28]) { g.add(box(0.9, 0.03, 0.03, w, 0, 0.5, z), box(0.9, 0.03, 0.03, w, 0, 1.0, z), box(0.04, 0.5, 0.03, w, -0.44, 0.75, z), box(0.04, 0.5, 0.03, w, 0.44, 0.75, z), box(0.03, 0.5, 0.03, w, 0, 0.75, z)); }
  g.add(box(0.9, 0.03, 0.58, w, 0, 0.5, 0), box(0.03, 0.5, 0.58, w, 0.44, 0.75, 0), box(0.03, 0.5, 0.58, w, -0.44, 0.75, 0));
  g.add(box(0.05, 0.05, 0.62, r, -0.56, 1.08, 0), box(0.14, 0.03, 0.03, w, -0.5, 1.04, 0.28), box(0.14, 0.03, 0.03, w, -0.5, 1.04, -0.28));
  for (const x of [-0.36, 0.36]) for (const z of [-0.24, 0.24]) { g.add(box(0.04, 0.46, 0.03, w, x, 0.27, z)); const wh = cyl(0.06, 0.06, 0.04, lam({ color: "#2a2a30" }), x, 0.06, z, 10); wh.rotation.x = Math.PI / 2; g.add(wh); }
  const cols = ["#e8b830", "#d4232a", "#3a8ad0", "#4ab060", "#f2f2ee", "#e070a0", "#8a5a32"];
  for (let k = 0; k < 9; k++) { const h = 0.18 + 0.22 * rnd(k + seed * 13, 1); g.add(box(0.2, h, 0.16, lam({ color: cols[(k + seed) % 7] }), -0.3 + (k % 3) * 0.3, 0.52 + h / 2, -0.17 + Math.floor(k / 3) * 0.17)); }
  return sh(g); };
/** a fan palm (trunk h m, slight lean) */
export const makePalm = (h: number, seed: number) => { const g = new THREE.Group(), tm = lam({ color: "#8a6a4a" }), dk = lam({ color: "#6a4e36" });
  const lean = 0.06 * (rnd(seed, 1) - 0.5); let x = 0, y = 0; const seg = 10;
  for (let i = 0; i < seg; i++) { const s = cyl(0.17 - 0.006 * i, 0.19 - 0.006 * i, h / seg + 0.02, i % 2 ? tm : dk, x, y + h / seg / 2, 0, 8); s.rotation.z = -lean; g.add(s); x += Math.sin(lean) * (h / seg); y += h / seg; }
  const fr = [lam({ color: "#3a8a3a" }), lam({ color: "#4a9a40" }), lam({ color: "#2e7a34" })];
  for (let k = 0; k < 11; k++) { const a = (k / 11) * Math.PI * 2 + rnd(seed, 2), droop = 0.35 + 0.35 * rnd(seed + k, 3);
    const p = new THREE.Group(); p.position.set(x, y, 0); p.rotation.y = a; const leaf = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.04, 0.42), fr[k % 3]); leaf.position.set(1.15, 0, 0); const q = new THREE.Group(); q.rotation.z = -droop; q.add(leaf); p.add(q); g.add(p); }
  g.add(new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), dk).translateX(x).translateY(y - 0.1));
  return sh(g); };
/** the giant American supermarket (made-up "MEGA MART"): 42 m wide, H tall, 22 deep, front face at z = 0 facing +z, centred on x = 0 */
export const makeMegaMart = (H = 13) => { const g = new THREE.Group();
  g.add(box(42, H, 22, lam({ color: "#e8dcc4" }), 0, H / 2, -11), box(42.6, 0.5, 22.6, lam({ color: "#a8584a" }), 0, H + 0.2, -11));
  g.add(box(42.2, 1.2, 0.3, lam({ color: "#a8584a" }), 0, 4.2, 0.1));
  const glass = phong({ color: "#9ac0d8", specular: "#ffffff", shininess: 90 });
  for (let k = 0; k < 6; k++) g.add(box(5.2, 3.2, 0.1, glass, -15 + k * 6, 1.8, 0.05));
  for (let k = 0; k < 7; k++) g.add(box(0.4, 3.6, 0.4, lam({ color: "#f2ece0" }), -18 + k * 6, 1.8, 0.2));
  const sign = new Pane(16, 3.2, 1600, 1.0, false); sign.set("m", (c, W, Hh) => { c.fillStyle = "#d4232a"; c.fillRect(0, 0, W, Hh); c.strokeStyle = "#ffffff"; c.lineWidth = Hh * 0.05; c.strokeRect(Hh * 0.06, Hh * 0.06, W - Hh * 0.12, Hh - Hh * 0.12); T(c, "MEGA MART", W / 2, Hh * 0.53, Hh * 0.66, "#ffffff", SANS, "900", "center", W * 0.86); });
  sign.mesh.position.set(0, H * 0.72, 0.08); g.add(sign.mesh, box(16.4, 3.6, 0.1, lam({ color: "#8a2a2a" }), 0, H * 0.72, 0.02));
  const sub = new Pane(26, 1.0, 1600, 1.0, false); sub.set("s", (c, W, Hh) => { c.fillStyle = "#fbf6ea"; c.fillRect(0, 0, W, Hh); T(c, "GROCERIES · PHARMACY · TOYS · TIRES · EVERYTHING", W / 2, Hh * 0.55, Hh * 0.6, "#a8282e", SANS, "900", "center", W * 0.94); });
  sub.mesh.position.set(0, 4.2, 0.27); g.add(sub.mesh);
  return sh(g); };
/** a chiller row (2.4 wide, front at +z) of sushi trays, panini and lunch boxes with $ tags */
export const makeFamimaChiller = () => { const g = new THREE.Group();
  g.add(box(2.6, 0.5, 0.75, lam({ color: "#e8eaee" }), 0, 0.25, 0), box(2.6, 0.25, 0.75, lam({ color: "#e8eaee" }), 0, 2.05, 0), box(2.6, 1.6, 0.06, lam({ color: "#dfe2e8" }), 0, 1.3, -0.36));
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 1.5), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 0.56, 0.64) })); glow.position.set(0, 1.25, -0.32); g.add(glow);
  const shelf = phong({ color: "#c8ccd4", specular: "#ffffff", shininess: 60 });
  for (const y of [0.52, 1.02, 1.52]) g.add(box(2.5, 0.025, 0.6, shelf, 0, y, 0));
  const rice = lam({ color: "#f6f4ec" }), salmon = lam({ color: "#f08a5a" }), tuna = lam({ color: "#c83a4a" }), tray = lam({ color: "#1e1e24" });
  const bread = lam({ color: "#d8a050" }), grill = lam({ color: "#8a5a2a" }), green = lam({ color: "#5aa040" });
  const bento = [lam({ color: "#2a2a30" }), lam({ color: "#e8402a" }), lam({ color: "#f2c23a" }), lam({ color: "#6ab04a" }), lam({ color: "#f6f4ec" })];
  for (const y of [0.535, 1.035, 1.535]) {
    // sushi (left third)
    for (let k = 0; k < 2; k++) { const x0 = -1.0 + k * 0.32; g.add(box(0.28, 0.03, 0.2, tray, x0, y + 0.015, 0.06));
      for (let n = 0; n < 6; n++) { const nx = x0 - 0.1 + (n % 3) * 0.1, nz = 0.01 + Math.floor(n / 3) * 0.09; g.add(box(0.07, 0.03, 0.04, rice, nx, y + 0.045, nz), box(0.075, 0.012, 0.045, n % 2 ? tuna : salmon, nx, y + 0.066, nz)); }
      }
    // panini (middle)
    for (let k = 0; k < 3; k++) { const x0 = -0.27 + k * 0.2; const p = new THREE.Group(); p.position.set(x0, y + 0.06, 0.06); p.rotation.x = -0.5;
      p.add(box(0.16, 0.03, 0.12, bread, 0, -0.02, 0), box(0.16, 0.02, 0.12, green, 0, 0.005, 0), box(0.16, 0.03, 0.12, bread, 0, 0.03, 0));
      for (let s = 0; s < 3; s++) p.add(box(0.012, 0.005, 0.13, grill, -0.05 + s * 0.05, 0.047, 0)); g.add(p); }
    // lunch boxes (right third)
    for (let k = 0; k < 2; k++) { const x0 = 0.52 + k * 0.34; g.add(box(0.3, 0.05, 0.22, bento[0], x0, y + 0.025, 0.06));
      g.add(box(0.13, 0.025, 0.2, bento[4], x0 - 0.07, y + 0.06, 0.06), box(0.06, 0.03, 0.06, bento[1], x0 + 0.06, y + 0.06, 0.02), box(0.06, 0.03, 0.06, bento[2], x0 + 0.06, y + 0.06, 0.1), box(0.05, 0.03, 0.05, bento[3], x0 + 0.12, y + 0.06, 0.06));
      } }
  const tag = (s: string, p: string, x: number, y: number) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.09), lam({ map: ctex(360, 90, (c) => { c.fillStyle = "#fff8d8"; c.fillRect(0, 0, 360, 90); c.fillStyle = FGREEN; c.fillRect(0, 0, 360, 12); T(c, s, 120, 50, 34, INKC); T(c, p, 290, 50, 34, RED); }) })); m.position.set(x, y, 0.31); g.add(m); };
  for (const y of [0.49, 0.99, 1.49]) { tag("SUSHI", "$6.99", -0.84, y); tag("PANINI", "$5.49", -0.07, y); tag("LUNCH BOX", "$7.99", 0.69, y); }
  g.add(box(2.6, 0.06, 0.04, lam({ color: FGREEN }), 0, 1.96, 0.36));
  return sh(g); };

// ---------------- 2D held props (on puppet cards, ~2x real size) ----------------
export const drawBill2D = (g: CanvasRenderingContext2D, x: number, y: number, s = 1) => { g.save(); g.translate(x, y); g.scale(s, s); g.rotate(-0.08);
  g.fillStyle = "#ffffff"; g.strokeStyle = INKC; g.lineWidth = 6; g.beginPath(); g.rect(-62, -150, 124, 160); g.fill(); g.stroke();
  g.fillStyle = "#f2a040"; g.fillRect(-59, -147, 118, 30); T(g, "でんき BILL", 0, -132, 18, "#ffffff", JP); g.fillStyle = "#b8b8c0"; for (let i = 0; i < 4; i++) g.fillRect(-46, -100 + i * 18, 70 + 20 * (i % 2), 7);
  T(g, "¥ 5,400", 0, -18, 26, INKC); g.restore(); };
/** a Famichiki in its paper sleeve; bite = 1 draws the bite taken out */
export const drawFamichiki2D = (g: CanvasRenderingContext2D, x: number, y: number, s = 1, bite = 0) => { g.save(); g.translate(x, y); g.scale(s, s);
  g.save(); g.beginPath(); g.ellipse(0, -96, 64, 54, 0, 0, 7); if (bite > 0) { g.moveTo(34, -150); g.arc(30, -146, 30, 0, 7); g.moveTo(64, -118); g.arc(62, -118, 24, 0, 7); } g.clip("evenodd");
  g.fillStyle = "#d8902a"; g.fillRect(-70, -160, 140, 120); g.fillStyle = "#e8a83a"; for (let i = 0; i < 18; i++) { g.beginPath(); g.arc(-50 + 100 * rnd(i, 1), -140 + 80 * rnd(i, 2), 5, 0, 7); g.fill(); } g.restore();
  g.beginPath(); g.ellipse(0, -96, 64, 54, 0, 0, 7); g.strokeStyle = INKC; g.lineWidth = 6; g.stroke();
  if (bite > 0) { g.fillStyle = "#f6e6c0"; g.beginPath(); g.arc(30, -146, 22, 0.6, 2.6); g.fill(); }
  g.fillStyle = "#fbf8ee"; g.beginPath(); g.moveTo(-70, -84); g.lineTo(70, -84); g.lineTo(62, 20); g.lineTo(-62, 20); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = FGREEN; g.fillRect(-66, -40, 130, 16); g.fillStyle = FBLUE; g.fillRect(-65, -24, 128, 16); T(g, "ファミチキ", 0, -62, 20, FBLUE, JP); g.restore(); };
export const drawBriefcase2D = (g: CanvasRenderingContext2D, x: number, y: number, s = 1) => { g.save(); g.translate(x, y); g.scale(s, s);
  g.strokeStyle = INKC; g.lineWidth = 6; g.beginPath(); g.moveTo(-26, 6); g.lineTo(-26, -6); g.quadraticCurveTo(0, -24, 26, -6); g.lineTo(26, 6); g.stroke();
  g.fillStyle = "#4a3022"; g.beginPath(); g.roundRect(-90, 6, 180, 120, 12); g.fill(); g.stroke(); g.fillStyle = "#c8a050"; g.fillRect(-10, 40, 20, 14); g.restore(); };
