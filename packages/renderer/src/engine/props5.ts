// Ported from the Lantern Pro engine: templates/lantern-pro/getup-kit/src/props5.ts
// (c) Thys; engine lineage MIT, see packages/renderer/LICENSE and THIRD_PARTY_NOTICES.md. Do not import from the reference folder at runtime.
// Razor-club short (Dollar Shave Club story): original 3D props. A cartridge razor, the retail razor pack (blister
// card), the cardboard shipping carton (instanced for the warehouse mountain), the locked plastic "razor fortress"
// case with a padlock, the little $1 mailer box (flaps open, razor inside), a camcorder on a tripod, a laptop with a
// live screen (upload / views / site down / orders), a desktop server tower, a cash box, a wall clock, and the
// Christmas tree + presents for the party. Brand rule: plain words only, no real logos or wordmarks.
import * as THREE from "three";
import { rnd } from "./paintkit";
import { Pen } from "./toon";

const lam = (o: THREE.MeshLambertMaterialParameters) => new THREE.MeshLambertMaterial(o);
const phong = (o: THREE.MeshPhongMaterialParameters) => new THREE.MeshPhongMaterial(o);
const sh = <T extends THREE.Object3D>(o: T) => { o.traverse((m) => { if ((m as THREE.Mesh).isMesh) { m.castShadow = true; m.receiveShadow = true; } }); return o; };
const box = (w: number, h: number, d: number, m: THREE.Material | THREE.Material[], x = 0, y = 0, z = 0) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); return sh(b); };
const cyl = (r0: number, r1: number, h: number, m: THREE.Material, x = 0, y = 0, z = 0, seg = 16) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, seg), m); c.position.set(x, y, z); return sh(c); };
export const ctex = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, rep: [number, number] = [1, 1]) => {
  const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (rep[0] !== 1 || rep[1] !== 1) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); }
  return t;
};
const SANS = "Helvetica, Arial, sans-serif";
const txt = (g: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, col: string, weight = "bold", font = SANS) => {
  g.fillStyle = col; g.font = `${weight} ${size}px ${font}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(s, x, y);
};

// ---------------- the razor ----------------
const STEEL = phong({ color: "#c8ced6", specular: "#ffffff", shininess: 110 });
const GRIP = phong({ color: "#2e3240", specular: "#8890a0", shininess: 50 });
const BLUE = lam({ color: "#3a7ac8" });
/** a cartridge razor lying along +x (handle) with the head at the origin end; length ~0.15 m */
export class Razor {
  root = new THREE.Group();
  constructor(col = "#3a7ac8") {
    const R = this.root;
    const handle = cyl(0.007, 0.009, 0.12, GRIP, 0, 0, 0, 14); handle.rotation.z = Math.PI / 2; handle.position.x = 0.075; R.add(handle);
    const ins = cyl(0.0075, 0.0095, 0.05, col === "#3a7ac8" ? BLUE : lam({ color: col }), 0.095, 0, 0, 14); ins.rotation.z = Math.PI / 2; R.add(ins);
    const neck = box(0.02, 0.008, 0.01, STEEL, 0.006, 0.0, 0); R.add(neck);
    const head = box(0.012, 0.012, 0.042, GRIP, -0.006, 0.002, 0); R.add(head);
    for (const dy of [0.0, 0.004]) R.add(box(0.004, 0.0015, 0.04, STEEL, -0.012, 0.004 + dy, 0));
    R.add(box(0.004, 0.003, 0.04, lam({ color: "#d8f0e8" }), -0.012, 0.0095, 0));
  }
}

// ---------------- retail razor pack (blister card) ----------------
const packTex = (hue: number, price: string) => ctex(256, 384, (g) => {
  const cols = ["#1e4a8a", "#8a1e2a", "#1e6a4a", "#3a2a6a"], c = cols[hue % 4];
  const gr = g.createLinearGradient(0, 0, 0, 384); gr.addColorStop(0, c); gr.addColorStop(1, "#0e1a30"); g.fillStyle = gr; g.fillRect(0, 0, 256, 384);
  g.fillStyle = "#e8eef4"; g.fillRect(0, 0, 256, 18); g.fillStyle = "#c8ccd4"; g.beginPath(); g.ellipse(128, 9, 22, 5, 0, 0, 6.283); g.fill();
  txt(g, "RAZOR", 128, 56, 46, "#ffffff"); txt(g, `${3 + (hue % 3)} BLADES`, 128, 92, 22, "#f2c23a");
  g.strokeStyle = "rgba(255,255,255,0.5)"; g.lineWidth = 3; g.beginPath(); g.roundRect(40, 118, 176, 210, 30); g.stroke();
  g.fillStyle = "#2e3240"; g.fillRect(122, 170, 14, 140); g.fillStyle = "#3a7ac8"; g.fillRect(124, 210, 10, 60); g.fillStyle = "#c8ced6"; g.fillRect(96, 140, 66, 26);
  g.fillStyle = "#ffffff"; g.fillRect(150, 300, 96, 70); g.fillStyle = "#c8282e"; g.fillRect(150, 300, 96, 18); txt(g, price, 198, 346, 30, "#1a1a22");
});
const packTexCache = new Map<string, THREE.Texture>();
/** a blister-card razor pack standing upright, 0.11 x 0.17 m, origin at its base centre */
export class RazorPack {
  root = new THREE.Group();
  constructor(hue = 0, price = "$24.99") {
    const k = `${hue % 4}|${price}`; let t = packTexCache.get(k); if (!t) { t = packTex(hue, price); packTexCache.set(k, t); }
    const card = box(0.11, 0.17, 0.006, [lam({ color: "#e0e4ea" }), lam({ color: "#e0e4ea" }), lam({ color: "#e0e4ea" }), lam({ color: "#e0e4ea" }), lam({ map: t }), lam({ color: "#d8dce2" })], 0, 0.085, 0);
    this.root.add(card);
    const bl = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.1, 0.03), phong({ color: "#e8f4ff", transparent: true, opacity: 0.28, specular: "#ffffff", shininess: 120 })); bl.position.set(0, 0.075, 0.018); this.root.add(bl);
  }
}

// ---------------- shipping carton (+ an instanced pile of them) ----------------
const cartonTex = (seed: number) => ctex(256, 256, (g) => {
  g.fillStyle = "#c8935a"; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(${120 + 40 * rnd(seed + i, 1)},${80 + 30 * rnd(seed + i, 2)},40,0.12)`; g.fillRect(0, 256 * rnd(seed + i, 3), 256, 2 + 4 * rnd(seed + i, 4)); }
  g.fillStyle = "#e2c48e"; g.fillRect(112, 0, 32, 256);
  g.fillStyle = "#f4f0e6"; g.fillRect(28, 150, 90, 60); g.fillStyle = "#2a2a30"; for (let k = 0; k < 4; k++) g.fillRect(36, 160 + k * 12, 60 + 10 * rnd(seed, k), 4);
  txt(g, "RAZORS", 186, 70, 34, "#3a2a1e"); g.strokeStyle = "#3a2a1e"; g.lineWidth = 4; g.strokeRect(146, 46, 82, 48);
  g.strokeStyle = "rgba(60,40,20,0.55)"; g.lineWidth = 3; g.strokeRect(2, 2, 252, 252);
});
export const CARTON = { w: 0.6, h: 0.42, d: 0.45 };
let cartonMats: THREE.Material[] | null = null;
export const cartonMaterials = () => {
  if (!cartonMats) { const a = lam({ map: cartonTex(1) }), b = lam({ map: cartonTex(7) }), top = lam({ map: ctex(128, 128, (g) => { g.fillStyle = "#c08a52"; g.fillRect(0, 0, 128, 128); g.fillStyle = "#e2c48e"; g.fillRect(0, 56, 128, 16); }) });
    cartonMats = [a, b, top, top, b, a]; }
  return cartonMats;
};
/** one carton as a mesh (origin at its base centre) */
export const carton = (s = 1) => { const m = new THREE.Mesh(new THREE.BoxGeometry(CARTON.w * s, CARTON.h * s, CARTON.d * s), cartonMaterials()); m.position.y = (CARTON.h * s) / 2; m.castShadow = true; m.receiveShadow = true; const g = new THREE.Group(); g.add(m); return g; };

/** a tall heap of cartons: stepped layers, each smaller, jittered; setLevel(k) hides the upper part (0..1 kept) */
export class CartonPile {
  root = new THREE.Group(); private mesh: THREE.InstancedMesh; private layerOf: number[] = []; private mats: THREE.Matrix4[] = []; readonly layers: number; readonly top: number;
  constructor(base = 9, depth = 6, layers = 16, seed = 3) {
    const pts: { p: THREE.Vector3; r: number; l: number }[] = [];
    let y = 0;
    for (let l = 0; l < layers; l++) {
      const k = 1 - l / layers, nx = Math.max(1, Math.round(base * k + 0.4)), nz = Math.max(1, Math.round(depth * k + 0.4));
      for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
        if (l > 2 && rnd(seed + l * 97 + i * 13 + j, 1) < 0.12) continue;
        const x = (i - (nx - 1) / 2) * CARTON.w * 1.02 + 0.08 * (rnd(seed + l * 31 + i, 2) - 0.5), z = (j - (nz - 1) / 2) * CARTON.d * 1.04 + 0.08 * (rnd(seed + l * 17 + j, 3) - 0.5);
        pts.push({ p: new THREE.Vector3(x, y + CARTON.h / 2, z), r: 0.25 * (rnd(seed + l * 7 + i * 3 + j, 4) - 0.5), l });
      }
      y += CARTON.h;
    }
    this.layers = layers; this.top = y;
    this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(CARTON.w, CARTON.h, CARTON.d), cartonMaterials(), pts.length);
    pts.forEach((q, i) => { const m = new THREE.Matrix4().compose(q.p, new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), q.r), new THREE.Vector3(1, 1, 1)); this.mats.push(m); this.layerOf.push(q.l); this.mesh.setMatrixAt(i, m); });
    this.mesh.castShadow = true; this.mesh.receiveShadow = true; this.root.add(this.mesh);
  }
  private lvl = -1;
  setLevel(k: number) {
    if (k === this.lvl) return; this.lvl = k;
    const keep = Math.round(this.layers * k), z = new THREE.Matrix4().makeScale(0, 0, 0);
    this.layerOf.forEach((l, i) => this.mesh.setMatrixAt(i, l < keep ? this.mats[i] : z)); this.mesh.instanceMatrix.needsUpdate = true;
  }
}

// ---------------- the locked plastic case ("razor fortress") ----------------
/** a wall-mounted clear plastic case full of razor packs, a hinged door with a padlock and a PLEASE ASK sign.
 *  Origin at the case's bottom centre, door on +z. rattle(k, t): door + lock shake while someone tugs it. */
export class LockedCase {
  root = new THREE.Group(); door = new THREE.Group(); lock = new THREE.Group(); readonly W: number; readonly H: number;
  constructor(W = 1.0, H = 0.6, D = 0.28, seed = 1, prices = ["$24.99", "$29.99", "$19.99", "$32.99"]) {
    this.W = W; this.H = H;
    const R = this.root, clear = phong({ color: "#dff0ff", transparent: true, opacity: 0.2, specular: "#ffffff", shininess: 140, depthWrite: false });
    const frame = phong({ color: "#3a3e48", specular: "#c0c8d0", shininess: 60 });
    R.add(box(W + 0.04, 0.03, D + 0.02, frame, 0, 0.015, 0), box(W + 0.04, 0.03, D + 0.02, frame, 0, H - 0.015, 0), box(W + 0.04, H, 0.02, lam({ color: "#e8eaee" }), 0, H / 2, -D / 2));
    for (const s of [-1, 1]) R.add(box(0.025, H, D, frame, s * (W / 2 + 0.008), H / 2, 0));
    for (const s of [-1, 1]) { const side = new THREE.Mesh(new THREE.PlaneGeometry(D, H), clear); side.rotation.y = s * Math.PI / 2; side.position.set(s * W / 2, H / 2, 0); R.add(side); }
    // two rows of packs on a mid shelf
    R.add(box(W - 0.02, 0.012, D - 0.04, frame, 0, H * 0.5, -0.01));
    const n = Math.max(2, Math.floor(W / 0.14));
    for (let row = 0; row < 2; row++) for (let i = 0; i < n; i++) { const p = new RazorPack(seed + i + row * 3, prices[(i + row) % prices.length]); p.root.position.set((i - (n - 1) / 2) * (W - 0.06) / n, 0.03 + row * H * 0.48, -0.03); p.root.rotation.y = 0.04 * (rnd(seed + i, row) - 0.5); R.add(p.root); }
    // the door: clear panel + frame edge, hinged on the left
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(W, H - 0.04), clear); pane.position.set(W / 2, H / 2, 0); this.door.add(pane);
    this.door.add(box(0.02, H - 0.04, 0.012, frame, W - 0.01, H / 2, 0), box(W, 0.016, 0.012, frame, W / 2, 0.035, 0), box(W, 0.016, 0.012, frame, W / 2, H - 0.035, 0));
    // glare streaks on the plastic
    const glare = ctex(256, 256, (g) => { g.clearRect(0, 0, 256, 256); g.fillStyle = "rgba(255,255,255,0.55)"; g.beginPath(); g.moveTo(40, 0); g.lineTo(80, 0); g.lineTo(20, 256); g.lineTo(0, 256); g.fill(); g.fillStyle = "rgba(255,255,255,0.3)"; g.beginPath(); g.moveTo(110, 0); g.lineTo(122, 0); g.lineTo(70, 256); g.lineTo(58, 256); g.fill(); });
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(W * 0.7, H * 0.9), new THREE.MeshBasicMaterial({ map: glare, transparent: true, depthWrite: false })); gl.position.set(W * 0.42, H / 2, 0.003); this.door.add(gl);
    this.door.position.set(-W / 2, 0, D / 2); R.add(this.door);
    // hasp + padlock at the door's right edge
    const brass = phong({ color: "#d9a640", specular: "#fff0c0", shininess: 100 }), steel = STEEL;
    this.lock.add(box(0.07, 0.085, 0.03, brass, 0, -0.045, 0));
    const sh2 = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.006, 8, 20, Math.PI), steel); sh2.position.y = 0.0; this.lock.add(sh2);
    this.lock.add(cyl(0.006, 0.006, 0.014, lam({ color: "#2a2a30" }), 0, -0.06, 0.016, 10));
    this.lock.position.set(W / 2 - 0.035, H * 0.5, D / 2 + 0.03); R.add(this.lock);
    R.add(box(0.05, 0.03, 0.03, frame, W / 2 - 0.035, H * 0.5 + 0.005, D / 2 + 0.01));
    // sign on the top rail
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(W * 0.8, 0.7), 0.1), lam({ map: ctex(512, 72, (g) => { g.fillStyle = "#c8282e"; g.fillRect(0, 0, 512, 72); txt(g, "LOCKED - PLEASE ASK FOR HELP", 256, 38, 30, "#ffffff"); }) }));
    sign.position.set(0, H + 0.065, D / 2 - 0.01); R.add(sign, box(Math.min(W * 0.8, 0.7) + 0.02, 0.11, 0.01, lam({ color: "#9a1e22" }), 0, H + 0.065, D / 2 - 0.018));
  }
  rattle(k: number, t: number) {
    const a = k * 0.03 * Math.sin(t * 38), b = k * 0.35 * Math.sin(t * 24 + 1);
    this.door.rotation.y = -Math.abs(a); this.lock.rotation.z = b; this.lock.position.z = this.door.position.z + 0.03 + Math.abs(a) * 0.2;
  }
}

// ---------------- the little $1 mailer box ----------------
/** a small open mailer box: flaps out, a razor on a paper bed, a "$1 / MONTH" card; origin at its base centre.
 *  setOpen(k) folds the flaps from closed (0) to open (1). */
export class Mailer {
  root = new THREE.Group(); private flaps: THREE.Group[] = []; razor: Razor; card: THREE.Mesh;
  constructor(s = 1) {
    const W = 0.3 * s, D = 0.22 * s, H = 0.09 * s, kraft = lam({ color: "#c8935a" }), inner = lam({ color: "#f4f0ea" });
    const R = this.root;
    R.add(box(W, 0.006, D, kraft, 0, 0.003, 0));
    for (const s2 of [-1, 1]) { R.add(box(0.006, H, D, kraft, s2 * W / 2, H / 2, 0), box(W, H, 0.006, kraft, 0, H / 2, s2 * D / 2)); }
    R.add(box(W - 0.012, 0.02, D - 0.012, inner, 0, 0.016, 0));
    // flaps: two long ones hinged on the z edges, two short on the x edges
    const mk = (w: number, d: number, x: number, z: number, ry: number) => { const g = new THREE.Group(), piv = new THREE.Group(); piv.add(box(w, 0.005, d, kraft, 0, 0, d / 2)); g.add(piv); g.position.set(x, H, z); g.rotation.y = ry; R.add(g); this.flaps.push(piv); };
    mk(W, D / 2, 0, D / 2, 0); mk(W, D / 2, 0, -D / 2, Math.PI); mk(D, W * 0.3, W / 2, 0, Math.PI / 2); mk(D, W * 0.3, -W / 2, 0, -Math.PI / 2);
    this.razor = new Razor(); this.razor.root.scale.setScalar(1.25 * s); this.razor.root.position.set(-0.08 * s, 0.04 * s, 0.01); this.razor.root.rotation.y = 0.15; R.add(this.razor.root);
    this.card = new THREE.Mesh(new THREE.PlaneGeometry(0.12 * s, 0.075 * s), lam({ map: ctex(320, 200, (g) => { g.fillStyle = "#f8f4ea"; g.fillRect(0, 0, 320, 200); g.strokeStyle = "#c8282e"; g.lineWidth = 10; g.strokeRect(8, 8, 304, 184);
      txt(g, "$1", 160, 82, 96, "#c8282e", "900"); txt(g, "A MONTH", 160, 158, 40, "#2a2a34"); }) }));
    this.card.rotation.x = -1.1; this.card.position.set(0.08 * s, 0.07 * s, -0.04 * s); R.add(this.card);
    this.setOpen(1);
  }
  setOpen(k: number) { const u = Math.max(0, Math.min(1, k)); this.flaps.forEach((f, i) => (f.rotation.x = -Math.PI + (Math.PI - 0.55 - 0.1 * i) * u)); this.razor.root.visible = u > 0.3; this.card.visible = u > 0.3; }
}

// ---------------- camcorder on a tripod ----------------
export class VideoCam {
  root = new THREE.Group(); rec: THREE.MeshBasicMaterial;
  constructor() {
    const R = this.root, dark = phong({ color: "#2a2c34", specular: "#9098a8", shininess: 60 }), leg = lam({ color: "#4a4c56" });
    for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2, l = cyl(0.012, 0.016, 1.42, leg, 0.22 * Math.sin(a), 0.68, 0.22 * Math.cos(a), 8); l.rotation.set(-0.16 * Math.cos(a), 0, 0.16 * Math.sin(a)); R.add(l); }
    R.add(cyl(0.03, 0.03, 0.12, leg, 0, 1.38, 0, 12));
    R.add(box(0.12, 0.13, 0.3, dark, 0, 1.5, 0));
    const lens = cyl(0.045, 0.05, 0.12, dark, 0, 1.51, -0.2, 20); lens.rotation.x = Math.PI / 2; R.add(lens);
    const glass = new THREE.Mesh(new THREE.CircleGeometry(0.04, 20), phong({ color: "#1a2a4a", specular: "#ffffff", shininess: 150 })); glass.position.set(0, 1.51, -0.261); glass.rotation.y = Math.PI; R.add(glass);
    const screen = box(0.006, 0.07, 0.1, lam({ color: "#2a3a5a", emissive: "#3a5a8a" }), 0.065, 1.52, 0.02); R.add(screen);
    this.rec = new THREE.MeshBasicMaterial({ color: "#ff2a2a" }); const r = new THREE.Mesh(new THREE.SphereGeometry(0.01, 10, 8), this.rec); r.position.set(0.03, 1.575, -0.12); R.add(r);
    R.add(box(0.03, 0.03, 0.18, dark, 0, 1.58, 0.02));
  }
  setRec(on: boolean) { this.rec.color.set(on ? "#ff2a2a" : "#4a1a1a"); }
}

// ---------------- laptop with a live screen ----------------
export type ScreenMode = { kind: "script" } | { kind: "upload"; k: number } | { kind: "views"; n: number } | { kind: "down" } | { kind: "orders"; n: number } | { kind: "off" };
const fmt = (n: number) => Math.floor(n).toLocaleString("en-US");
const drawScreen = (g: CanvasRenderingContext2D, m: ScreenMode) => {
  const W = 640, H = 400;
  g.fillStyle = "#f4f6fa"; g.fillRect(0, 0, W, H);
  g.fillStyle = "#2a3448"; g.fillRect(0, 0, W, 44); for (let i = 0; i < 3; i++) { g.fillStyle = ["#ff6a5a", "#ffc23a", "#4ac85a"][i]; g.beginPath(); g.arc(24 + i * 22, 22, 7, 0, 6.3); g.fill(); }
  g.fillStyle = "#e8ecf2"; g.fillRect(110, 11, 420, 22);
  if (m.kind === "off") { g.fillStyle = "#101418"; g.fillRect(0, 0, W, H); return; }
  if (m.kind === "down") {
    g.fillStyle = "#2a1a1e"; g.fillRect(0, 44, W, H - 44);
    g.fillStyle = "#e83a3a"; g.beginPath(); g.moveTo(320, 90); g.lineTo(380, 196); g.lineTo(260, 196); g.closePath(); g.fill(); txt(g, "!", 320, 160, 74, "#ffffff", "900");
    txt(g, "SITE DOWN", 320, 248, 70, "#ff5a5a", "900"); txt(g, "too many visitors", 320, 312, 34, "#f0d0d0", "normal"); return;
  }
  if (m.kind === "script") {
    g.fillStyle = "#ffffff"; g.fillRect(60, 60, 520, 330); txt(g, "MY AD - TAKE 1", 320, 96, 34, "#2a2a34");
    g.fillStyle = "#9aa2b0"; for (let i = 0; i < 7; i++) g.fillRect(90, 140 + i * 32, 300 + 140 * rnd(i, 3), 10); return;
  }
  if (m.kind === "orders") {
    txt(g, "NEW ORDERS", 320, 110, 44, "#2a3448"); txt(g, fmt(m.n), 320, 210, 120, "#2a9a4a", "900");
    g.fillStyle = "#dfe8e0"; g.fillRect(120, 290, 400, 26); g.fillStyle = "#3ab85a"; g.fillRect(120, 290, 400 * Math.min(1, m.n / 12000), 26); return;
  }
  // video player (upload / views)
  g.fillStyle = "#1a1e26"; g.fillRect(60, 62, 520, 250);
  g.fillStyle = "#c8935a"; g.fillRect(90, 200, 150, 112); g.fillStyle = "#b8834a"; g.fillRect(250, 220, 120, 92); g.fillStyle = "#d8a66a"; g.fillRect(170, 150, 110, 60);
  g.fillStyle = "rgba(255,255,255,0.9)"; g.beginPath(); g.arc(320, 180, 44, 0, 6.3); g.fill(); g.fillStyle = "#e83a3a"; g.beginPath(); g.moveTo(306, 156); g.lineTo(306, 204); g.lineTo(344, 180); g.closePath(); g.fill();
  if (m.kind === "upload") { txt(g, m.k < 1 ? "UPLOADING..." : "POSTED!", 320, 342, 34, "#2a3448"); g.fillStyle = "#dde2ea"; g.fillRect(120, 368, 400, 16); g.fillStyle = "#3a7ac8"; g.fillRect(120, 368, 400 * Math.min(1, m.k), 16); }
  else { txt(g, `${fmt(m.n)} views`, 320, 352, 52, "#2a3448", "900"); }
};
export class Laptop {
  root = new THREE.Group(); private c: HTMLCanvasElement; private tex: THREE.CanvasTexture; private last = "";
  constructor() {
    const R = this.root, alu = phong({ color: "#b8bec8", specular: "#ffffff", shininess: 80 });
    R.add(box(0.34, 0.016, 0.23, alu, 0, 0.008, 0));
    R.add(box(0.3, 0.002, 0.11, lam({ color: "#2a2c34" }), 0, 0.017, -0.03));
    const lid = new THREE.Group(); lid.position.set(0, 0.016, -0.115); lid.rotation.x = -0.32; R.add(lid);
    lid.add(box(0.34, 0.23, 0.01, alu, 0, 0.115, -0.005));
    this.c = document.createElement("canvas"); this.c.width = 640; this.c.height = 400; this.tex = new THREE.CanvasTexture(this.c); this.tex.colorSpace = THREE.SRGBColorSpace;
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.31, 0.194), new THREE.MeshBasicMaterial({ map: this.tex, color: new THREE.Color(1.15, 1.15, 1.15) })); scr.position.set(0, 0.115, 0.001); lid.add(scr);
    this.set({ kind: "script" });
  }
  set(m: ScreenMode) { const k = JSON.stringify(m); if (k === this.last) return; this.last = k; drawScreen(this.c.getContext("2d")!, m); this.tex.needsUpdate = true; }
}

// ---------------- desktop server tower (blinking LEDs) ----------------
export class Server {
  root = new THREE.Group(); private leds: THREE.MeshBasicMaterial[] = [];
  constructor() {
    const R = this.root, case_ = phong({ color: "#2a2c34", specular: "#6a7080", shininess: 40 });
    R.add(box(0.22, 0.48, 0.46, case_, 0, 0.24, 0));
    for (let i = 0; i < 6; i++) R.add(box(0.16, 0.012, 0.004, lam({ color: "#1a1a20" }), 0, 0.12 + i * 0.03, 0.232));
    for (let i = 0; i < 4; i++) { const m = new THREE.MeshBasicMaterial({ color: "#3aff6a" }); this.leds.push(m); const l = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.008, 0.004), m); l.position.set(-0.06 + i * 0.04, 0.42, 0.233); R.add(l); }
  }
  update(t: number, dead: boolean) { this.leds.forEach((m, i) => m.color.set(dead ? (Math.sin(t * 12 + i) > 0 ? "#ff3a2a" : "#3a0a0a") : Math.sin(t * (9 + i * 3) + i) > 0 ? "#3aff6a" : "#0a3a14")); }
}

// ---------------- cash box (empty) ----------------
export class CashBox {
  root = new THREE.Group(); lid = new THREE.Group();
  constructor() {
    const R = this.root, grey = phong({ color: "#5a6a7a", specular: "#c0c8d0", shininess: 70 }), inside = lam({ color: "#2a2e36" });
    R.add(box(0.3, 0.012, 0.22, grey, 0, 0.006, 0)); for (const s of [-1, 1]) { R.add(box(0.012, 0.09, 0.22, grey, s * 0.15, 0.045, 0), box(0.3, 0.09, 0.012, grey, 0, 0.045, s * 0.11)); }
    R.add(box(0.28, 0.004, 0.2, inside, 0, 0.014, 0)); for (const x of [-0.07, 0, 0.07]) R.add(box(0.006, 0.05, 0.2, inside, x, 0.035, 0));
    this.lid.add(box(0.3, 0.012, 0.22, grey, 0, 0, 0.11)); this.lid.position.set(0, 0.09, -0.11); this.lid.rotation.x = -1.9; R.add(this.lid);
  }
}

// ---------------- wall clock ----------------
export class WallClock {
  root = new THREE.Group(); private h: THREE.Mesh; private m: THREE.Mesh;
  constructor(r = 0.22) {
    const R = this.root;
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.08, r * 1.08, 0.05, 32), lam({ color: "#2a2c34" })); rim.rotation.x = Math.PI / 2; R.add(rim);
    const face = new THREE.Mesh(new THREE.CircleGeometry(r, 32), lam({ map: ctex(256, 256, (g) => { g.fillStyle = "#f8f6f0"; g.fillRect(0, 0, 256, 256); g.fillStyle = "#2a2a30"; for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; g.save(); g.translate(128 + Math.sin(a) * 104, 128 - Math.cos(a) * 104); g.rotate(a); g.fillRect(-4, -12, 8, 24); g.restore(); } }) }));
    face.position.z = 0.026; R.add(face);
    this.h = new THREE.Mesh(new THREE.PlaneGeometry(0.02 * r / 0.22, r * 0.55), new THREE.MeshBasicMaterial({ color: "#1a1a20" })); this.h.geometry.translate(0, r * 0.25, 0); this.h.position.z = 0.03; R.add(this.h);
    this.m = new THREE.Mesh(new THREE.PlaneGeometry(0.014 * r / 0.22, r * 0.85), new THREE.MeshBasicMaterial({ color: "#1a1a20" })); this.m.geometry.translate(0, r * 0.38, 0); this.m.position.z = 0.032; R.add(this.m);
    this.set(3.75);
  }
  /** hours as a decimal (3.5 = 3:30) */
  set(hours: number) { this.h.rotation.z = -(hours / 12) * Math.PI * 2; this.m.rotation.z = -(hours % 1) * Math.PI * 2; }
}

// ---------------- Christmas tree + presents ----------------
export class XmasTree {
  root = new THREE.Group(); private bulbs: THREE.MeshBasicMaterial[] = []; light: THREE.PointLight;
  constructor(H = 2.4) {
    const R = this.root, green = lam({ color: "#2e6a3a" }), green2 = lam({ color: "#3a7a42" });
    R.add(cyl(0.07, 0.09, 0.3, lam({ color: "#5a3a26" }), 0, 0.15, 0, 10));
    R.add(cyl(0.32, 0.26, 0.26, lam({ color: "#b8282e" }), 0, 0.13, 0, 16));
    const tiers = 4;
    for (let i = 0; i < tiers; i++) { const k = i / tiers, r = 0.85 * (1 - k * 0.7), h = H * 0.42; const c = new THREE.Mesh(new THREE.ConeGeometry(r, h, 18), i % 2 ? green2 : green); c.position.y = 0.35 + H * 0.2 * i + h / 2; c.castShadow = true; c.receiveShadow = true; R.add(c); }
    const COLS = ["#ff4a3a", "#ffd23a", "#3ac8ff", "#7aff6a", "#ff7ad8"];
    for (let i = 0; i < 46; i++) { const u = i / 46, y = 0.45 + u * (H * 0.82), r = 0.86 * (1 - (y - 0.35) / (H * 1.02)) + 0.02, a = u * Math.PI * 2 * 5.3;
      const m = new THREE.MeshBasicMaterial({ color: COLS[i % 5] }); this.bulbs.push(m); const b = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), m); b.position.set(Math.sin(a) * r, y, Math.cos(a) * r); R.add(b); }
    for (let i = 0; i < 14; i++) { const u = rnd(i, 4), y = 0.5 + u * H * 0.7, r = 0.86 * (1 - (y - 0.35) / (H * 1.02)), a = rnd(i, 5) * 6.283; const o = sh(new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 8), phong({ color: ["#c8282e", "#d9a640", "#e8e8f0"][i % 3], specular: "#ffffff", shininess: 120 }))); o.position.set(Math.sin(a) * r, y, Math.cos(a) * r); R.add(o); }
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.11), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.9, 0.9) })); star.position.y = 0.35 + H * 0.98; R.add(star);
    this.light = new THREE.PointLight("#ffd9a0", 2.2, 5, 1.6); this.light.position.set(0, 1.4, 0.8); R.add(this.light);
    // presents
    const wraps = ["#c8282e", "#2a6ac8", "#e8c040", "#3a9a5a", "#e8e4dc"];
    for (let i = 0; i < 6; i++) { const w = 0.22 + 0.14 * rnd(i, 1), h = 0.16 + 0.14 * rnd(i, 2), a = -1.2 + i * 0.5, r = 0.55 + 0.15 * rnd(i, 3);
      const p = box(w, h, w * 0.9, lam({ color: wraps[i % 5] }), Math.sin(a) * r, h / 2, Math.cos(a) * r); p.rotation.y = rnd(i, 6); R.add(p);
      const rib = box(w * 1.01, h * 1.01, 0.03, lam({ color: wraps[(i + 2) % 5] }), Math.sin(a) * r, h / 2, Math.cos(a) * r); rib.rotation.y = p.rotation.y; R.add(rib); }
  }
  update(t: number) { this.bulbs.forEach((m, i) => { const k = 0.7 + 0.6 * (0.5 + 0.5 * Math.sin(t * 2.2 + i * 1.7)); const c = new THREE.Color(["#ff4a3a", "#ffd23a", "#3ac8ff", "#7aff6a", "#ff7ad8"][i % 5]); m.color.setRGB(c.r * k * 1.4, c.g * k * 1.4, c.b * k * 1.4); }); }
}

// ---------------- 2D effect drawings (cards) ----------------
/** a moth (cw = ch = 128), wings flap with k 0..1 */
export const fxMoth = (p: Pen, k: number) => {
  const a = 30 + 40 * k;
  for (const s of [-1, 1]) { p.ell(64 + s * 26, 56, 26, 18, "#d8ccb8", 4, 0, 360, s * a); p.ell(64 + s * 20, 76, 16, 12, "#c8b8a0", 4, 0, 360, -s * a * 0.6); }
  p.ell(64, 64, 7, 22, "#8a7a6a", 4);
  p.stroke([[60, 44], [50, 26]], 3); p.stroke([[68, 44], [78, 26]], 3);
};
/** a price tag (cw 300 x ch 160) with a big price */
export const fxPrice = (p: Pen, price: string) => {
  const g = p.g; p.poly([[30, 12], [288, 12], [288, 148], [30, 148], [6, 80]], "#ffe04a", 8);
  g.fillStyle = "#c8282e"; g.font = `900 78px ${SANS}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(price, 162, 84);
  p.ell(34, 80, 8, 8, "#2a2a30", 0);
};
/** a speech-free shocked "!!" (cw 160 x ch 200) */
export const fxBang = (p: Pen) => { const g = p.g; g.textAlign = "center"; g.textBaseline = "middle"; g.font = `900 170px ${SANS}`; g.lineWidth = 16; g.strokeStyle = "#241726"; g.strokeText("!", 80, 100); g.fillStyle = "#ff5a3a"; g.fillText("!", 80, 100); };
/** smoke puff (cw = ch = 256), t 0..1 grows and fades */
export const fxSmoke = (p: Pen, t: number) => {
  const g = p.g, a = Math.max(0, 1 - t);
  for (let i = 0; i < 6; i++) { const ang = i * 1.05, r = 40 + 30 * t; g.fillStyle = `rgba(${90 + 30 * (i % 2)},${90 + 30 * (i % 2)},${100 + 30 * (i % 2)},${0.75 * a})`; g.beginPath(); g.arc(128 + Math.cos(ang) * r * 0.6, 140 - t * 40 + Math.sin(ang) * r * 0.45, 46 + 30 * t, 0, 6.283); g.fill(); }
};
/** spark star burst (cw = ch = 128) */
export const fxZap = (p: Pen) => { const pts: [number, number][] = []; for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.283, r = i % 2 ? 22 : 60; pts.push([64 + Math.cos(a) * r, 64 + Math.sin(a) * r]); } p.poly(pts, "#ffe86a", 5); };
/** a sheet of order paper (cw 200 x ch 300) with lines + a big check */
export const fxOrder = (p: Pen) => { p.poly([[10, 10], [190, 10], [190, 290], [10, 290]], "#fbfaf6", 6); const g = p.g; g.fillStyle = "#2a3448"; g.font = `bold 34px ${SANS}`; g.textAlign = "center"; g.fillText("ORDER", 100, 54);
  g.fillStyle = "#9aa2b0"; for (let i = 0; i < 6; i++) g.fillRect(30, 90 + i * 28, 110 + 30 * rnd(i, 2), 8); p.stroke([[120, 250], [140, 270], [175, 225]], 10, "#2a9a4a"); };
/** a time-skip calendar page (cw 300 x ch 360) */
export const fxYear = (p: Pen, year: number) => {
  const g = p.g; p.poly([[10, 10], [290, 10], [290, 350], [10, 350]], "#f8f2e2", 8); g.fillStyle = "#2a5ab8"; g.fillRect(14, 14, 272, 80);
  g.fillStyle = "#ffffff"; g.textAlign = "center"; g.textBaseline = "middle"; g.font = `bold 50px ${SANS}`; g.fillText("YEAR", 150, 56);
  g.fillStyle = "#241c22"; g.font = `900 100px ${SANS}`; g.fillText(String(year), 150, 220);
};
