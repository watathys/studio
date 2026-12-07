// Ported from the Lantern Pro engine: templates/lantern-pro/pocari-kit/pocsets.ts
// (c) Thys; engine lineage MIT, see packages/renderer/LICENSE and THIRD_PARTY_NOTICES.md. Do not import from the reference folder at runtime.
// "Pocari Sweat" (Market Lore, lantern-pro): the new places, all original.
//  Factory  — a 1970s IV-bag factory hall: three conveyor belts running toward the camera (+z) with IV bags lying on
//             them (update(t) moves them), crates, high windows, the OTSUKA / IV BAGS FOR HOSPITALS sign on the back wall.
//  Ward     — a Japanese hospital ward: four made beds along the back wall, an IV stand with a bag beside every bed.
//  HospFront— a 1970s Japanese hospital: a 4-storey white block, entrance canopy, a 病院 HOSPITAL monument sign, pines.
//  Corridor — the hospital corridor (runs along -z): OR double doors at the end with a 手術中 SURGERY lamp, benches.
//  OpRoom   — the operating room: green tiles, a big surgical lamp, the table with a draped patient, an ECG monitor.
//  Mexico   — a sunny Mexican street (runs along -z): painted flat-roofed houses, papel picado strung across, a
//             BIENVENIDOS MÉXICO arch at the far end, a CLÍNICA with a red cross on the left.
//  Clinic   — the Mexican doctor's exam room: turquoise-and-white walls, a sunny window, exam couch, desk with a fan.
//  Meeting  — a 1979 meeting room: wood-panel walls, a whiteboard (BOARD, self-lit Pane) for the naming beat, a table.
//  DictDesk — a desk under a lamp with a big open English dictionary (two page Panes).
import * as THREE from "three";
import { rnd, planks } from "../../engine/paintkit";
import { lam, phong, box, cyl, sh, ctex, SANS, JP, Pane, makeIVBag, makeIVStand, drawFactorySign, drawHospSign, drawORLamp, drawMexSign, drawClinicSign, drawNameBoard, drawDictPage, drawCal, T, PB, INKC, RED } from "../../engine/pocprops";

const sunOf = (col: string, k: number, pos: [number, number, number], tgt: [number, number, number], ext: number, far = 60) => {
  const s = new THREE.DirectionalLight(col, k); s.position.set(...pos); s.target.position.set(...tgt); s.castShadow = true; s.shadow.mapSize.set(2048, 2048);
  const sc = s.shadow.camera as THREE.OrthographicCamera; sc.left = -ext; sc.right = ext; sc.top = ext; sc.bottom = -ext; sc.near = 0.5; sc.far = far; s.shadow.bias = -0.0005; s.shadow.radius = 4; return s;
};
const plane = (w: number, h: number, m: THREE.Material, x: number, y: number, z: number, rx = 0, ry = 0) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); p.position.set(x, y, z); p.rotation.set(rx, ry, 0); p.receiveShadow = true; return p; };
const skyDome = (top: string, mid: string, low: string) => { const t = ctex(512, 1024, (g) => { const gr = g.createLinearGradient(0, 0, 0, 1024); gr.addColorStop(0, top); gr.addColorStop(0.6, mid); gr.addColorStop(0.75, low); gr.addColorStop(1, low); g.fillStyle = gr; g.fillRect(0, 0, 512, 1024);
    g.fillStyle = "rgba(255,255,255,0.9)"; for (let i = 0; i < 9; i++) { const x = 512 * rnd(i, 3), y = 330 + 200 * rnd(i, 4); for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(x + k * 22, y - 8 * Math.sin(k * 1.4), 20 + 8 * rnd(i, k), 0, 7); g.fill(); } } });
  const d = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, fog: false })); d.position.y = -40; return d; };
const tileT = (base: string, line: string, n = 8, rep: [number, number] = [1, 1]) => ctex(512, 512, (g) => { g.fillStyle = base; g.fillRect(0, 0, 512, 512); g.strokeStyle = line; g.lineWidth = 4; for (let k = 0; k <= n; k++) { const s = (512 / n) * k; g.beginPath(); g.moveTo(s, 0); g.lineTo(s, 512); g.stroke(); g.beginPath(); g.moveTo(0, s); g.lineTo(512, s); g.stroke(); } }, rep);
const tubeLight = (len: number, x: number, y: number, z: number, alongZ = true) => { const m = new THREE.Mesh(new THREE.BoxGeometry(alongZ ? 0.12 : len, 0.04, alongZ ? len : 0.12), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 2.2, 2.1) })); m.position.set(x, y, z); return m; };

// ================= Factory =================
export const BELT_Y = 0.9, BELTS = [-3.2, 0, 3.2], FSIGN: [number, number, number] = [0, 3.7, -7.9], FSIGN_W = 2.6, FSIGN_H = 2.2;
export class Factory {
  root = new THREE.Group(); sun: THREE.DirectionalLight; sign: Pane; private bags: { o: THREE.Object3D; b: number; i: number }[] = [];
  constructor() {
    const R = this.root, H = 6.5;
    const conc = ctex(512, 512, (g) => { g.fillStyle = "#b8b4ac"; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 700; i++) { g.fillStyle = rnd(i, 1) > 0.5 ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.07)"; g.fillRect(512 * rnd(i, 2), 512 * rnd(i, 3), 3 + 6 * rnd(i, 4), 3); } g.strokeStyle = "rgba(60,50,40,0.25)"; g.lineWidth = 3; g.strokeRect(0, 0, 512, 512); }, [8, 8]);
    R.add(plane(30, 30, lam({ map: conc }), 0, 0, 2, -Math.PI / 2));
    // green safety walkway lines
    for (const x of [-1.6, 1.6, -4.8, 4.8]) R.add(plane(0.08, 16, lam({ color: "#e8c84a" }), x, 0.003, 0, -Math.PI / 2));
    const wallM = lam({ color: "#dcd6c8" }), wallL = lam({ color: "#e8e2d4" });
    R.add(plane(30, H, wallM, 0, H / 2, -8)); for (const s of [-1, 1]) R.add(plane(20, H, wallL, s * 9, H / 2, 2, 0, -s * Math.PI / 2));
    R.add(plane(30, 20, lam({ color: "#cfc8b8" }), 0, H, 2, Math.PI / 2)); R.add(plane(30, H, wallL, 0, H / 2, 12, 0, Math.PI));
    R.add(box(30, 1.2, 0.05, lam({ color: "#5a7a8a" }), 0, 0.6, -7.97));
    // high windows (bright daylight)
    const winM = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.6, 1.7) });
    for (let i = -3; i <= 3; i++) { if (i === 0) continue; R.add(plane(2.2, 1.6, winM, i * 3.2, 4.6, -7.96)); for (let k = 0; k < 3; k++) R.add(box(0.06, 1.6, 0.05, lam({ color: "#4a5a64" }), i * 3.2 - 0.73 + k * 0.73, 4.6, -7.94)); R.add(box(2.2, 0.06, 0.05, lam({ color: "#4a5a64" }), i * 3.2, 4.6, -7.94)); }
    // roof trusses
    const steel = lam({ color: "#6a7a84" }); for (let z = -6; z <= 10; z += 4) { R.add(box(18, 0.18, 0.18, steel, 0, H - 0.4, z)); for (let x = -8; x <= 8; x += 2) { const d = box(0.08, 1.2, 0.08, steel, x, H - 0.9, z); d.rotation.z = x % 4 ? 0.6 : -0.6; R.add(d); } }
    // hanging lamps
    for (const z of [-4, 0, 4]) for (const x of BELTS) { R.add(cyl(0.01, 0.01, 1.5, lam({ color: "#3a3a40" }), x, H - 1.2, z, 6)); const sd = new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.25, 20, 1, true), lam({ color: "#3a6a5a", side: THREE.DoubleSide })); sd.position.set(x, H - 2.0, z); R.add(sh(sd));
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.5, 2.3, 2.0) })); b.position.set(x, H - 2.1, z); R.add(b); }
    // the sign (self-lit so it reads)
    R.add(box(FSIGN_W + 0.16, FSIGN_H + 0.16, 0.06, lam({ color: PB }), FSIGN[0], FSIGN[1], -7.95));
    this.sign = new Pane(FSIGN_W, FSIGN_H, 900, 1.05, true); this.sign.mesh.position.set(FSIGN[0], FSIGN[1], -7.88); R.add(this.sign.mesh); this.sign.set("s", drawFactorySign);
    // conveyor belts along z, from z -7 (machine) to z +5 (packing)
    const beltT = ctex(128, 512, (g) => { g.fillStyle = "#3a3c42"; g.fillRect(0, 0, 128, 512); g.strokeStyle = "#4a4c54"; g.lineWidth = 6; for (let y = 0; y < 512; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(128, y); g.stroke(); } }, [1, 12]);
    const frame = lam({ color: "#7aa4b0" }), roller = phong({ color: "#c8ccd4", shininess: 60 });
    for (const x of BELTS) {
      const belt = plane(0.9, 12, lam({ map: beltT }), x, BELT_Y, -1, -Math.PI / 2); R.add(belt);
      for (const s of [-1, 1]) R.add(box(0.07, 0.16, 12, frame, x + s * 0.48, BELT_Y - 0.03, -1));
      for (let z = -6.5; z <= 4.5; z += 1.5) for (const s of [-1, 1]) R.add(box(0.06, BELT_Y - 0.1, 0.06, frame, x + s * 0.42, (BELT_Y - 0.1) / 2, z));
      R.add(box(0.95, 0.06, 12, lam({ color: "#5a6a74" }), x, BELT_Y - 0.12, -1));
      for (const z of [-7, 5]) { const r = cyl(0.07, 0.07, 0.92, roller, x, BELT_Y - 0.06, z, 14); r.rotation.z = Math.PI / 2; R.add(r); }
      // the filling machine at the far end
      R.add(box(1.5, 2.2, 1.4, lam({ color: "#8ab4c0" }), x, 1.1, -7.2)); R.add(box(1.2, 0.5, 0.05, lam({ color: "#2a3a44" }), x, 1.7, -6.47));
      for (let k = 0; k < 3; k++) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), new THREE.MeshBasicMaterial({ color: ["#ff3a3a", "#3aff6a", "#ffd23a"][k] })); l.position.set(x - 0.3 + k * 0.3, 2.0, -6.46); R.add(l); }
      // bags on the belt (moved in update)
      for (let i = 0; i < 20; i++) { const b = makeIVBag(1.25); b.rotation.x = -Math.PI / 2; b.rotation.z = 0.12 * (rnd(i, x + 7) - 0.5); R.add(b); this.bags.push({ o: b, b: x, i }); }
    }
    // stacks of crates at the packing end (front sides)
    const crateT = ctex(256, 200, (g) => { g.fillStyle = "#e8e0cc"; g.fillRect(0, 0, 256, 200); g.strokeStyle = "#a89870"; g.lineWidth = 8; g.strokeRect(4, 4, 248, 192); T(g, "IV 輸液", 128, 80, 52, PB, JP, "900"); T(g, "→ HOSPITAL", 128, 150, 34, RED, SANS, "900"); });
    const crM = lam({ map: crateT }), crS = lam({ color: "#d8d0bc" });
    for (const [cx, cz] of [[-6.6, 2.5], [6.6, 1.5], [-6.8, -2.5], [6.6, -3.5]]) for (let i = 0; i < 9; i++) { const r = Math.floor(i / 3), c = i % 3, cr = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.5, 0.55), [crS, crS, crS, crS, crM, crM]); cr.position.set(cx + (c - 1) * 0.72, 0.25 + r * 0.5, cz); sh(cr); R.add(cr); }
    // a wall calendar by the sign
    { const cal = new Pane(0.5, 0.62, 300, 1.05, true); cal.set("c", (g, W, Hh) => drawCal(g, W, Hh, "1979")); cal.mesh.position.set(-2.6, 2.1, -7.9); R.add(cal.mesh); }
    this.sun = sunOf("#fff2dc", 1.4, [-5, 12, 10], [0, 0, -1], 14);
    R.add(this.sun, this.sun.target, new THREE.HemisphereLight("#f4f6ff", "#b8a890", 1.6));
    const fill = new THREE.PointLight("#fff4e0", 2.0, 14, 1.4); fill.position.set(0, 4, 2); R.add(fill);
  }
  update(t: number) { const L = 11.6, v = 0.32, sp = L / 20; for (const q of this.bags) { const z = -6.6 + ((t * v + q.i * sp + (q.b + 3.2) * 0.13) % L); q.o.position.set(q.b + 0.02 * Math.sin(q.i * 3.1), BELT_Y + 0.025, z - 0.15); } }
}

// ================= Ward =================
export const WARD_BACK = -3.4, BEDS_X = [-3.3, -1.1, 1.1, 3.3];
export class Ward {
  root = new THREE.Group(); sun: THREE.DirectionalLight;
  constructor() {
    const R = this.root, H = 2.9;
    R.add(plane(14, 12, lam({ map: tileT("#dfe6e2", "#c8d2cc", 8, [6, 6]) }), 0, 0, 1, -Math.PI / 2));
    const wall = lam({ color: "#f2f0e8" }), low = lam({ color: "#a8cfc4" });
    R.add(plane(14, H, wall, 0, H / 2, WARD_BACK)); R.add(box(14, 0.9, 0.02, low, 0, 0.45, WARD_BACK + 0.01));
    for (const s of [-1, 1]) R.add(plane(10, H, wall, s * 5, H / 2, 1, 0, -s * Math.PI / 2)); R.add(plane(14, 10, lam({ color: "#fbfaf6" }), 0, H, 1, Math.PI / 2));
    for (const x of [-4.4, 0, 4.4]) R.add(tubeLight(1.2, x, H - 0.03, -1.2, false));
    const winM = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, 1.5, 1.6) });
    for (const x of [-2.2, 0, 2.2]) { R.add(plane(1.1, 1.0, winM, x, 1.75, WARD_BACK + 0.02)); R.add(box(1.2, 0.05, 0.08, lam({ color: "#fbfbf6" }), x, 1.23, WARD_BACK + 0.05)); }
    const steel = phong({ color: "#d8dce2", specular: "#ffffff", shininess: 60 }), sheet = lam({ color: "#ffffff" }), blanket = lam({ color: "#9ac0e8" });
    for (const x of BEDS_X) {
      const z0 = WARD_BACK + 1.15;
      R.add(box(0.95, 0.06, 2.0, steel, x, 0.55, z0), box(0.9, 0.16, 1.95, sheet, x, 0.66, z0), box(0.92, 0.1, 1.3, blanket, x, 0.76, z0 + 0.32));
      const pil = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 10), sheet); pil.scale.set(1.2, 0.35, 0.6); pil.position.set(x, 0.8, z0 - 0.72); R.add(sh(pil));
      R.add(box(0.95, 0.7, 0.05, steel, x, 0.85, z0 - 1.0)); for (const s of [-1, 1]) for (const dz of [-0.95, 0.95]) R.add(box(0.04, 0.55, 0.04, steel, x + s * 0.44, 0.28, z0 + dz));
      R.add(box(0.95, 0.35, 0.04, steel, x, 0.72, z0 + 1.0));
      const st = makeIVStand(true); st.position.set(x + 0.68, 0, z0 - 0.5); R.add(st);
      // curtain rail + a pulled-back curtain
      R.add(box(0.04, 0.04, 2.2, steel, x + 1.05, H - 0.1, z0)); const cu = box(0.06, 1.9, 0.5, lam({ color: "#e8f0ec" }), x + 1.05, H - 1.1, z0 - 0.85); R.add(cu);
    }
    { const s = new Pane(0.9, 0.5, 400, 1.05, true); s.set("w", (g, W, Hh) => { g.fillStyle = "#2a7a4a"; g.fillRect(0, 0, W, Hh); T(g, "病棟  WARD", W / 2, Hh / 2, Hh * 0.42, "#ffffff", JP, "900", "center", W * 0.9); }); s.mesh.position.set(-4.4, 2.35, WARD_BACK + 0.03); R.add(s.mesh); }
    this.sun = sunOf("#fff6e8", 1.25, [-3, 7, 6], [0, 0.5, -1.5], 7, 25);
    R.add(this.sun, this.sun.target, new THREE.HemisphereLight("#f8fbff", "#d8d0c0", 1.8));
  }
  update(t: number) { void t; }
}

// ================= Hospital front =================
export const HF_Z = -7, HSIGN: [number, number, number] = [-4.2, 1.0, -2.2], HSIGN_W = 1.5, HSIGN_H = 1.7;
export class HospFront {
  root = new THREE.Group(); sun: THREE.DirectionalLight;
  constructor() {
    const R = this.root;
    R.add(skyDome("#3a7ad8", "#a8d0f0", "#e8f0f4"));
    const pave = ctex(512, 512, (g) => { g.fillStyle = "#c8c2b4"; g.fillRect(0, 0, 512, 512); g.strokeStyle = "#a8a294"; g.lineWidth = 4; for (let k = 0; k <= 8; k++) { g.beginPath(); g.moveTo(k * 64, 0); g.lineTo(k * 64, 512); g.stroke(); g.beginPath(); g.moveTo(0, k * 64); g.lineTo(512, k * 64); g.stroke(); } }, [16, 16]);
    R.add(plane(80, 60, lam({ map: pave }), 0, 0, 0, -Math.PI / 2)); R.add(plane(80, 7, lam({ color: "#4a4c54" }), 0, 0.004, 9, -Math.PI / 2));
    for (let x = -36; x < 36; x += 4) R.add(plane(2, 0.15, lam({ color: "#f4f4ec" }), x, 0.008, 9, -Math.PI / 2));
    // the building: windows grid texture
    const fT = ctex(1024, 512, (g) => { g.fillStyle = "#f2efe6"; g.fillRect(0, 0, 1024, 512);
      for (let r = 0; r < 4; r++) for (let c = 0; c < 14; c++) { const x = 20 + c * 72, y = 24 + r * 124; g.fillStyle = "#6a8aa8"; g.fillRect(x, y, 52, 70); g.fillStyle = "rgba(255,255,255,0.35)"; g.fillRect(x + 4, y + 4, 18, 62); g.fillStyle = "#d8d4ca"; g.fillRect(x - 6, y + 74, 64, 8); }
      g.fillStyle = "#2a7a4a"; g.fillRect(0, 0, 1024, 10); });
    const bM = lam({ map: fT }), bS = lam({ color: "#e2ded4" });
    const bld = new THREE.Mesh(new THREE.BoxGeometry(26, 13, 10), [bS, bS, lam({ color: "#d8d4ca" }), bS, bM, bS]); bld.position.set(0, 6.5, HF_Z - 5); sh(bld); R.add(bld);
    // entrance canopy + glass doors
    R.add(box(6, 0.3, 3, lam({ color: "#f8f6f0" }), 0, 3.0, HF_Z + 1.4)); for (const x of [-2.7, 2.7]) R.add(cyl(0.12, 0.12, 3.0, lam({ color: "#e8e4dc" }), x, 1.5, HF_Z + 2.7, 12));
    R.add(box(4, 2.6, 0.06, new THREE.MeshPhongMaterial({ color: "#8ab0c8", shininess: 90, specular: "#ffffff" }), 0, 1.3, HF_Z + 0.03));
    R.add(box(0.06, 2.6, 0.1, lam({ color: "#5a6a74" }), 0, 1.3, HF_Z + 0.06));
    // the monument sign (portrait so it reads)
    R.add(box(HSIGN_W + 0.2, HSIGN_H + 0.2, 0.3, lam({ color: "#d8d2c4" }), HSIGN[0], HSIGN[1] + HSIGN_H / 2, HSIGN[2]));
    { const s = new Pane(HSIGN_W, HSIGN_H, 700, 1.05, true); s.set("h", drawHospSign); s.mesh.position.set(HSIGN[0], HSIGN[1] + HSIGN_H / 2, HSIGN[2] + 0.16); R.add(s.mesh); }
    // pines + hedges
    const pine = lam({ color: "#3a6a3a" }), trunk = lam({ color: "#6a4a32" });
    for (const [x, z, s] of [[-9, -1, 1.2], [-12.5, 0.5, 1.0], [9, -1, 1.15], [12, 1, 1.0], [-16, -2, 1.3], [16, -1.5, 1.25]] as [number, number, number][]) { R.add(cyl(0.12 * s, 0.16 * s, 1.6 * s, trunk, x, 0.8 * s, z, 8));
      for (let k = 0; k < 3; k++) { const c = new THREE.Mesh(new THREE.SphereGeometry(1.0 * s * (1 - k * 0.2), 12, 8), pine); c.scale.set(1.3, 0.55, 1.0); c.position.set(x + 0.3 * (k - 1), (1.9 + k * 0.7) * s, z); R.add(sh(c)); } }
    for (const x of [-7, 7]) R.add(box(5, 0.7, 0.8, lam({ color: "#4a8a4a" }), x, 0.35, HF_Z + 2.6));
    this.sun = sunOf("#fff0d8", 1.8, [-12, 16, 14], [0, 0, -2], 18, 70);
    R.add(this.sun, this.sun.target, new THREE.HemisphereLight("#d8e8f8", "#a89a7a", 1.5));
  }
  update(t: number) { void t; }
}

// ================= Corridor =================
export const DOOR_Z = -8, ORLAMP: [number, number, number] = [0, 2.42, DOOR_Z + 0.04];
export class Corridor {
  root = new THREE.Group(); sun: THREE.DirectionalLight; lamp: Pane;
  constructor() {
    const R = this.root, H = 2.8, W = 3.2;
    const floorT = ctex(256, 512, (g) => { g.fillStyle = "#c8d4cc"; g.fillRect(0, 0, 256, 512); g.strokeStyle = "#b0bcb4"; g.lineWidth = 3; for (let y = 0; y < 512; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke(); } g.beginPath(); g.moveTo(128, 0); g.lineTo(128, 512); g.stroke(); }, [3, 8]);
    R.add(plane(W, 16, phong({ map: floorT, shininess: 60, specular: "#5a6a64" }), 0, 0, -1, -Math.PI / 2));
    const wall = lam({ color: "#f2efe6" }), low = lam({ color: "#9cc4b8" });
    for (const s of [-1, 1]) { R.add(plane(16, H, wall, s * W / 2, H / 2, -1, 0, -s * Math.PI / 2)); const lw = box(0.02, 0.95, 16, low, s * (W / 2 - 0.01), 0.475, -1); R.add(lw); R.add(box(0.06, 0.05, 16, lam({ color: "#d8d2c4" }), s * (W / 2 - 0.04), 0.9, -1)); }
    R.add(plane(W, 16, lam({ color: "#fbfaf6" }), 0, H, -1, Math.PI / 2)); R.add(plane(W, H, wall, 0, H / 2, DOOR_Z - 0.02)); R.add(plane(W, H, wall, 0, H / 2, 7, 0, Math.PI));
    for (let z = 4; z > DOOR_Z; z -= 2.4) R.add(tubeLight(1.4, 0, H - 0.03, z));
    // OR double doors with portholes
    const dm = lam({ color: "#a8c8d8" }), fr = lam({ color: "#e8e8ec" }); R.add(box(1.9, 2.25, 0.06, fr, 0, 1.125, DOOR_Z + 0.01));
    for (const s of [-1, 1]) { R.add(box(0.82, 2.1, 0.06, dm, s * 0.43, 1.05, DOOR_Z + 0.05)); const po = new THREE.Mesh(new THREE.CircleGeometry(0.15, 20), new THREE.MeshPhongMaterial({ color: "#d8f0ff", emissive: "#6a8aa0", shininess: 90 })); po.position.set(s * 0.43, 1.5, DOOR_Z + 0.085); R.add(po);
      R.add(box(0.5, 0.08, 0.02, lam({ color: "#c8ccd4" }), s * 0.43, 1.0, DOOR_Z + 0.09)); }
    R.add(box(0.92, 0.4, 0.06, lam({ color: "#3a2a2a" }), ORLAMP[0], ORLAMP[1], DOOR_Z + 0.02));
    this.lamp = new Pane(0.84, 0.32, 400, 1.4, true); this.lamp.mesh.position.set(ORLAMP[0], ORLAMP[1], DOOR_Z + 0.06); R.add(this.lamp.mesh); this.setLamp(1);
    // benches along the left wall, a wall clock, posters, an IV stand by the doors, a window on the right
    const bench = lam({ color: "#5a8ab0" }); for (const z of [-2.0, -4.6]) { R.add(box(0.45, 0.08, 1.6, bench, -W / 2 + 0.3, 0.45, z), box(0.08, 0.45, 1.6, bench, -W / 2 + 0.06, 0.7, z)); for (const dz of [-0.7, 0.7]) R.add(box(0.05, 0.42, 0.05, lam({ color: "#3a3a40" }), -W / 2 + 0.3, 0.21, z + dz)); }
    { const ck = new Pane(0.34, 0.34, 200, 1.0, true); ck.set("k", (g, w, h) => { g.fillStyle = "#ffffff"; g.beginPath(); g.arc(w / 2, h / 2, w * 0.46, 0, 7); g.fill(); g.strokeStyle = INKC; g.lineWidth = 8; g.stroke(); g.lineCap = "round"; g.beginPath(); g.moveTo(w / 2, h / 2); g.lineTo(w / 2, h * 0.2); g.moveTo(w / 2, h / 2); g.lineTo(w * 0.72, h * 0.58); g.stroke(); }); ck.mesh.position.set(-W / 2 + 0.02, 2.2, -3.3); ck.mesh.rotation.y = Math.PI / 2; R.add(ck.mesh); }
    for (const [z, c] of [[-1.0, "#f4c95d"], [-6.0, "#9ed6c0"]] as [number, string][]) { const p = new Pane(0.5, 0.66, 200, 1.0, false); p.set("p" + z, (g, w, h) => { g.fillStyle = c; g.fillRect(0, 0, w, h); T(g, "手洗い", w / 2, h * 0.3, h * 0.14, INKC, JP, "900"); g.fillStyle = "#ffffff"; g.beginPath(); g.arc(w / 2, h * 0.62, w * 0.25, 0, 7); g.fill(); }); p.mesh.position.set(W / 2 - 0.02, 1.6, z); p.mesh.rotation.y = -Math.PI / 2; R.add(p.mesh); }
    { const st = makeIVStand(true); st.position.set(-1.1, 0, DOOR_Z + 0.5); R.add(st); }
    const winM = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.55, 1.6) }); R.add(plane(1.6, 1.1, winM, W / 2 - 0.01, 1.7, -3.4, 0, -Math.PI / 2));
    this.sun = sunOf("#fff6ea", 1.1, [-2, 6, 5], [0, 0.5, -4], 9, 30);
    R.add(this.sun, this.sun.target, new THREE.HemisphereLight("#f4f8ff", "#c8d0c8", 1.9));
    const p2 = new THREE.PointLight("#ffffff", 1.4, 8, 1.4); p2.position.set(0, 2.4, DOOR_Z + 2.5); R.add(p2);
  }
  setLamp(on: number) { this.lamp.set("l" + (on > 0.5 ? 1 : 0), (g, W, H) => drawORLamp(g, W, H, on)); (this.lamp.mesh.material as THREE.MeshBasicMaterial).color.setScalar(on > 0.5 ? 1.5 : 0.8); }
  update(t: number) { void t; }
}

// ================= Operating room =================
export const OR_TABLE: [number, number, number] = [0, 0, -1.4], OR_SURGEON: [number, number, number] = [0.25, 0, -2.15], OR_MON: [number, number, number] = [-1.55, 1.55, -2.2];
export class OpRoom {
  root = new THREE.Group(); sun: THREE.DirectionalLight; mon: Pane;
  constructor() {
    const R = this.root, H = 3.0;
    R.add(plane(10, 10, lam({ map: tileT("#a8c8bc", "#90b0a4", 10, [5, 5]) }), 0, 0, 0, -Math.PI / 2));
    const tiles = lam({ map: tileT("#b8dccc", "#9cc4b4", 8, [4, 2]) });
    R.add(plane(8, H, tiles, 0, H / 2, -3.4)); for (const s of [-1, 1]) R.add(plane(8, H, tiles, s * 3.4, H / 2, 0.5, 0, -s * Math.PI / 2)); R.add(plane(8, 8, lam({ color: "#e8f2ee" }), 0, H, 0, Math.PI / 2));
    // the table + the draped patient (head end at -x)
    const steel = phong({ color: "#c8ccd4", specular: "#ffffff", shininess: 80 }), drape = lam({ color: "#5aa0c8" });
    R.add(cyl(0.18, 0.25, 0.85, steel, OR_TABLE[0], 0.425, OR_TABLE[2], 16)); R.add(box(2.0, 0.08, 0.62, steel, OR_TABLE[0], 0.88, OR_TABLE[2]));
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 1.2, 8, 16), drape); body.rotation.z = Math.PI / 2; body.scale.set(1, 1, 1.15); body.position.set(OR_TABLE[0] + 0.15, 1.02, OR_TABLE[2]); R.add(sh(body));
    R.add(box(2.1, 0.02, 0.9, drape, OR_TABLE[0], 0.93, OR_TABLE[2])); for (const s of [-1, 1]) { const f = box(2.1, 0.32, 0.02, drape, OR_TABLE[0], 0.78, OR_TABLE[2] + s * 0.45); R.add(f); }
    const hd = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 12), lam({ color: "#e8f0f4" })); hd.position.set(OR_TABLE[0] - 0.9, 1.02, OR_TABLE[2]); R.add(sh(hd));
    // the surgical lamp: arm from the ceiling + a big disc of bulbs
    R.add(cyl(0.05, 0.05, 0.7, steel, 0, H - 0.35, OR_TABLE[2], 10)); { const arm = box(0.08, 0.08, 0.9, steel, 0, H - 0.7, OR_TABLE[2] + 0.3); arm.rotation.x = 0.5; R.add(arm); }
    const disc = cyl(0.55, 0.62, 0.18, lam({ color: "#e8ecf0" }), 0, 2.15, OR_TABLE[2] + 0.4, 28); R.add(disc);
    for (let i = 0; i < 7; i++) { const a = (i / 6) * Math.PI * 2, r = i ? 0.32 : 0, b = new THREE.Mesh(new THREE.CircleGeometry(0.12, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 3, 2.8) })); b.rotation.x = Math.PI / 2; b.position.set(Math.cos(a) * r, 2.055, OR_TABLE[2] + 0.4 + Math.sin(a) * r); R.add(b); }
    const spot = new THREE.SpotLight("#ffffff", 22, 6, 0.6, 0.5, 1.2); spot.position.set(0, 2.05, OR_TABLE[2] + 0.4); spot.target.position.set(0, 0.9, OR_TABLE[2]); R.add(spot, spot.target);
    // ECG monitor on a stand + a cart
    R.add(cyl(0.02, 0.02, 1.4, steel, OR_MON[0], 0.7, OR_MON[2], 8)); R.add(box(0.62, 0.48, 0.2, lam({ color: "#3a3c44" }), OR_MON[0], OR_MON[1], OR_MON[2]));
    this.mon = new Pane(0.54, 0.4, 400, 1.5, true); this.mon.mesh.position.set(OR_MON[0], OR_MON[1], OR_MON[2] + 0.105); R.add(this.mon.mesh);
    R.add(box(0.9, 0.05, 0.5, steel, 1.75, 0.95, -2.3), box(0.9, 0.05, 0.5, steel, 1.75, 0.4, -2.3)); for (const [dx, dz] of [[-0.4, -0.2], [0.4, -0.2], [-0.4, 0.2], [0.4, 0.2]]) R.add(cyl(0.015, 0.015, 0.95, steel, 1.75 + dx, 0.48, -2.3 + dz, 6));
    for (let i = 0; i < 5; i++) R.add(box(0.16, 0.01, 0.03, steel, 1.5 + i * 0.12, 0.985, -2.25 + 0.04 * (i % 2)));
    { const st = makeIVStand(true); st.position.set(-1.25, 0, OR_TABLE[2] + 0.55); R.add(st); }
    this.sun = sunOf("#f8fffc", 1.0, [-2.5, 6, 5], [0, 0.6, -1.5], 6, 25);
    R.add(this.sun, this.sun.target, new THREE.HemisphereLight("#eafff6", "#9ab8ac", 1.6));
  }
  update(t: number) {
    this.mon.set("m" + Math.floor(t * 15), (g, W, H) => { g.fillStyle = "#06140c"; g.fillRect(0, 0, W, H); g.strokeStyle = "#3aff7a"; g.lineWidth = 5; g.beginPath();
      for (let x = 0; x <= W; x += 4) { const ph = ((x / W) * 3 - t * 1.2) % 1, p2 = ph < 0 ? ph + 1 : ph, y = H * 0.5 - (p2 > 0.42 && p2 < 0.46 ? H * 0.32 : p2 > 0.46 && p2 < 0.5 ? -H * 0.16 : 0); x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke();
      T(g, "72", W * 0.85, H * 0.18, H * 0.16, "#3aff7a", SANS, "900"); });
  }
}

// ================= Mexico street =================
export const MEX_ARCH_Z = -24, MEXSIGN: [number, number, number] = [0, 5.4, MEX_ARCH_Z + 0.2], MEXSIGN_W = 4.2, MEXSIGN_H = 2.4;
export const CLINIC_DOOR: [number, number, number] = [-4.6, 0, -4.4];
export class Mexico {
  root = new THREE.Group(); sun: THREE.DirectionalLight; private flags: THREE.Mesh[] = [];
  constructor() {
    const R = this.root;
    R.add(skyDome("#1e6ad8", "#7ab8f0", "#f4e6c4"));
    const dirt = ctex(512, 512, (g) => { g.fillStyle = "#d8b88a"; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 600; i++) { g.fillStyle = rnd(i, 1) > 0.5 ? "rgba(255,240,210,0.2)" : "rgba(120,80,40,0.12)"; g.beginPath(); g.arc(512 * rnd(i, 2), 512 * rnd(i, 3), 2 + 5 * rnd(i, 4), 0, 7); g.fill(); } }, [12, 12]);
    R.add(plane(60, 80, lam({ map: dirt }), 0, 0, -10, -Math.PI / 2));
    for (const s of [-1, 1]) R.add(plane(2.2, 60, lam({ color: "#c8b498" }), s * 4.6, 0.05, -10, -Math.PI / 2));
    // painted houses on both sides
    const cols = ["#f28aa8", "#f2c84a", "#4ac0b8", "#f29a4a", "#9ad06a", "#e8e0d0", "#6a9ae8", "#d8604a"];
    for (const s of [-1, 1]) for (let i = 0; i < 7; i++) {
      const z = 6 - i * 5.2, w = 5.0, h = 3.6 + 1.6 * rnd(i, s + 5), col = cols[(i * 3 + (s > 0 ? 1 : 0)) % cols.length], clinic = s < 0 && i === 2;
      const ft = ctex(512, 400, (g) => { g.fillStyle = clinic ? "#f4f0e6" : col; g.fillRect(0, 0, 512, 400); g.fillStyle = "rgba(255,255,255,0.25)"; g.fillRect(0, 0, 512, 22); g.fillStyle = "rgba(0,0,0,0.12)"; g.fillRect(0, 378, 512, 22);
        const tr = clinic ? RED : ["#ffffff", "#2a6a8a", "#c8402a"][i % 3]; g.fillStyle = tr; g.fillRect(0, 22, 512, 14);
        g.fillStyle = "#6a3a22"; g.beginPath(); g.moveTo(200, 400); g.lineTo(200, 220); g.arc(256, 220, 56, Math.PI, 0); g.lineTo(312, 400); g.fill();
        for (const wx of [70, 442]) { g.fillStyle = "#2a2030"; g.beginPath(); g.moveTo(wx - 40, 280); g.lineTo(wx - 40, 160); g.arc(wx, 160, 40, Math.PI, 0); g.lineTo(wx + 40, 280); g.fill(); g.fillStyle = tr; g.fillRect(wx - 48, 280, 96, 12); } });
      const m = lam({ map: ft }), side = lam({ color: clinic ? "#e8e2d4" : col });
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 4), s < 0 ? [m, side, side, side, side, side] : [side, m, side, side, side, side]); b.position.set(s * 7.6, h / 2, z); sh(b); R.add(b);
      R.add(box(0.3, 0.3, 4, lam({ color: "#f4ece0" }), s * 5.15, h, z));
      if (i % 2 === 0 && !clinic) { const pot = cyl(0.25, 0.2, 0.4, lam({ color: "#c8602a" }), s * 5.3, 0.25, z + 1.6, 12); R.add(pot); R.add(cyl(0.12, 0.14, 0.9, lam({ color: "#3a8a4a" }), s * 5.3, 0.9, z + 1.6, 10)); const arm = cyl(0.07, 0.07, 0.4, lam({ color: "#3a8a4a" }), s * 5.3 + 0.18, 1.0, z + 1.6, 8); arm.rotation.z = 0.9; R.add(arm); }
    }
    // the clinic sign over its door (left side, faces +x)
    { const p = new Pane(1.6, 0.8, 600, 1.05, true); p.set("c", drawClinicSign); p.mesh.position.set(-5.08, 3.0, -4.4); p.mesh.rotation.y = Math.PI / 2; R.add(p.mesh); }
    // papel picado strung across the street
    const pc = ["#ff3a7a", "#3ad0ff", "#ffd23a", "#7aff5a", "#ff8a2a", "#c05aff"];
    for (let k = 0; k < 2; k++) { const z = 4 - k * 5.5, y = 4.6; const line = cyl(0.008, 0.008, 10.2, lam({ color: "#ffffff" }), 0, y, z, 4); line.rotation.z = Math.PI / 2; R.add(line);
      for (let i = 0; i < 14; i++) { const x = -4.9 + i * 0.72, sag = 0.35 * (1 - Math.pow((x / 5), 2)); const fT = ctex(64, 80, (g) => { g.fillStyle = pc[(i + k) % pc.length]; g.fillRect(0, 0, 64, 70); g.beginPath(); for (let j = 0; j < 4; j++) g.lineTo(j * 16 + 8, 80 - (j % 2) * 10); g.lineTo(64, 70); g.fill(); g.globalCompositeOperation = "destination-out"; for (let j = 0; j < 5; j++) { g.beginPath(); g.arc(12 + 10 * j, 30 + 14 * (j % 2), 5, 0, 7); g.fill(); } });
        const f = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.52), new THREE.MeshLambertMaterial({ map: fT, transparent: true, side: THREE.DoubleSide, alphaTest: 0.3 })); f.position.set(x, y - sag - 0.28, z); R.add(f); this.flags.push(f); } }
    // the welcome arch at the far end
    const archM = lam({ color: "#e8d8b8" }); for (const x of [-3.6, 3.6]) R.add(box(0.8, 6.0, 0.8, archM, x, 3.0, MEX_ARCH_Z)); R.add(box(8.0, 0.6, 0.9, archM, 0, 6.9, MEX_ARCH_Z));
    R.add(box(MEXSIGN_W + 0.2, MEXSIGN_H + 0.2, 0.2, lam({ color: "#c8402a" }), MEXSIGN[0], MEXSIGN[1], MEX_ARCH_Z + 0.05));
    { const p = new Pane(MEXSIGN_W, MEXSIGN_H, 900, 1.1, true); p.set("m", drawMexSign); p.mesh.position.set(MEXSIGN[0], MEXSIGN[1], MEX_ARCH_Z + 0.17); R.add(p.mesh); }
    // far hills
    for (let i = 0; i < 5; i++) { const h2 = new THREE.Mesh(new THREE.SphereGeometry(18, 16, 8), lam({ color: ["#c8a070", "#b88a5a", "#d8b080"][i % 3] })); h2.scale.set(1.6, 0.35, 0.6); h2.position.set(-40 + i * 20, -2, -70); R.add(h2); }
    this.sun = sunOf("#fff0d0", 2.1, [-10, 18, 12], [0, 0, -4], 18, 70);
    R.add(this.sun, this.sun.target, new THREE.HemisphereLight("#d8ecff", "#c8a070", 1.5));
  }
  update(t: number) { this.flags.forEach((f, i) => { f.rotation.x = 0.25 * Math.sin(t * 2.2 + i * 0.7); }); }
}

// ================= Clinic =================
export const CL_BACK = -2.4;
export class Clinic {
  root = new THREE.Group(); sun: THREE.DirectionalLight;
  constructor() {
    const R = this.root, H = 2.8;
    R.add(plane(8, 8, lam({ map: tileT("#c87a5a", "#a8603e", 6, [3, 3]) }), 0, 0, 1, -Math.PI / 2));
    const up = lam({ color: "#f6f2ea" }), low = lam({ color: "#3ab0b0" });
    R.add(plane(7, H, up, 0, H / 2, CL_BACK)); R.add(box(7, 1.1, 0.02, low, 0, 0.55, CL_BACK + 0.01));
    for (const s of [-1, 1]) { R.add(plane(8, H, up, s * 3, H / 2, 1, 0, -s * Math.PI / 2)); R.add(box(0.02, 1.1, 8, low, s * 2.99, 0.55, 1)); }
    R.add(plane(7, 8, lam({ color: "#fbf8f0" }), 0, H, 1, Math.PI / 2)); R.add(plane(7, H, up, 0, H / 2, 5, 0, Math.PI));
    // sunny window with a cactus outside
    const winT = ctex(400, 420, (g) => { const gr = g.createLinearGradient(0, 0, 0, 420); gr.addColorStop(0, "#3a8ae8"); gr.addColorStop(1, "#bfe2fa"); g.fillStyle = gr; g.fillRect(0, 0, 400, 420); g.fillStyle = "#e8c890"; g.fillRect(0, 330, 400, 90);
      g.fillStyle = "#3a8a4a"; g.beginPath(); g.roundRect(250, 150, 50, 200, 25); g.fill(); g.beginPath(); g.roundRect(200, 210, 30, 90, 15); g.fill(); g.fillRect(215, 280, 40, 22); g.beginPath(); g.roundRect(318, 190, 30, 80, 15); g.fill(); g.fillRect(295, 250, 40, 22); });
    R.add(plane(1.1, 1.05, new THREE.MeshBasicMaterial({ map: winT, color: new THREE.Color(1.15, 1.15, 1.15) }), 0.9, 1.75, CL_BACK + 0.015));
    R.add(box(1.22, 0.07, 0.1, lam({ color: "#6a3a22" }), 0.9, 1.2, CL_BACK + 0.05), box(1.22, 0.07, 0.06, lam({ color: "#6a3a22" }), 0.9, 2.3, CL_BACK + 0.03), box(0.06, 1.1, 0.06, lam({ color: "#6a3a22" }), 0.9, 1.75, CL_BACK + 0.03));
    // exam couch (left), desk with a fan (right), cabinet, eye chart
    const vinyl = lam({ color: "#8a3a3a" }), steel = phong({ color: "#c8ccd4", shininess: 60 });
    R.add(box(0.7, 0.1, 1.8, vinyl, -2.1, 0.75, -1.2)); R.add(box(0.72, 0.06, 1.82, lam({ color: "#ffffff" }), -2.1, 0.82, -1.2)); for (const [dx, dz] of [[-0.3, -0.8], [0.3, -0.8], [-0.3, 0.8], [0.3, 0.8]]) R.add(cyl(0.02, 0.02, 0.7, steel, -2.1 + dx, 0.35, -1.2 + dz, 6));
    const wood = lam({ color: "#9a6a42" }); R.add(box(1.2, 0.05, 0.6, wood, 2.2, 0.76, -1.6)); for (const [dx, dz] of [[-0.55, -0.25], [0.55, -0.25], [-0.55, 0.25], [0.55, 0.25]]) R.add(box(0.05, 0.74, 0.05, wood, 2.2 + dx, 0.37, -1.6 + dz));
    { const fan = new THREE.Group(); fan.add(cyl(0.08, 0.1, 0.03, lam({ color: "#3a6a8a" }), 0, 0.015, 0, 14), cyl(0.012, 0.012, 0.25, steel, 0, 0.14, 0, 6)); const cage = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.008, 6, 24), steel); cage.position.y = 0.3; fan.add(cage); fan.position.set(2.5, 0.785, -1.7); R.add(fan); }
    R.add(box(0.7, 1.6, 0.4, lam({ color: "#e8ece8" }), -0.9, 0.8, CL_BACK + 0.22)); for (let k = 0; k < 6; k++) R.add(cyl(0.04, 0.04, 0.16, lam({ color: ["#8a5a2a", "#3a8a5a", "#ffffff"][k % 3] }), -1.1 + (k % 3) * 0.2, 1.05 + Math.floor(k / 3) * 0.42, CL_BACK + 0.3, 10));
    { const p = new Pane(0.42, 0.6, 300, 1.0, false); p.set("e", (g, W, Hh) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, W, Hh); ["E", "F P", "T O Z", "L P E D"].forEach((s, i) => T(g, s, W / 2, Hh * (0.15 + i * 0.2), Hh * (0.16 - i * 0.03), INKC, SANS, "900")); }); p.mesh.position.set(2.99 - 0.01, 1.6, -0.6); p.mesh.rotation.y = -Math.PI / 2; R.add(p.mesh); }
    this.sun = sunOf("#fff0d0", 1.6, [3.5, 6, 3], [0, 0.6, -1.0], 6, 25);
    R.add(this.sun, this.sun.target, new THREE.HemisphereLight("#fff8ee", "#d8a888", 1.7));
    const wl = new THREE.PointLight("#fff2d8", 1.6, 5, 1.4); wl.position.set(0.9, 1.7, CL_BACK + 0.9); R.add(wl);
  }
  update(t: number) { void t; }
}

// ================= Meeting room (1979) =================
export const MBACK = -2.6, MBOARD: [number, number, number] = [0.2, 1.6, MBACK + 0.04], MBOARD_W = 1.5, MBOARD_H = 1.25, MTABLE_Y = 0.74;
export class Meeting {
  root = new THREE.Group(); sun: THREE.DirectionalLight; board: Pane;
  constructor() {
    const R = this.root, H = 2.75;
    const carpet = ctex(256, 256, (g) => { g.fillStyle = "#8a5a3a"; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 700; i++) { g.fillStyle = rnd(i, 1) > 0.5 ? "#96664a" : "#7a4e32"; g.fillRect(256 * rnd(i, 2), 256 * rnd(i, 3), 2, 2); } }, [8, 8]);
    R.add(plane(10, 10, lam({ map: carpet }), 0, 0, 1, -Math.PI / 2));
    const panel = lam({ map: planks(7, "#a8784a", true, [4, 1]) });
    R.add(plane(8, H, panel, 0, H / 2, MBACK)); for (const s of [-1, 1]) R.add(plane(9, H, panel, s * 3.5, H / 2, 1.5, 0, -s * Math.PI / 2));
    R.add(plane(8, 9, lam({ color: "#f4f0e6" }), 0, H, 1.5, Math.PI / 2)); R.add(plane(8, H, panel, 0, H / 2, 6, 0, Math.PI));
    for (const x of [-1.5, 1.5]) R.add(tubeLight(1.2, x, H - 0.03, 0, false));
    // whiteboard in an aluminium frame
    const al = phong({ color: "#c8ccd4", specular: "#ffffff", shininess: 60 }); R.add(box(MBOARD_W + 0.08, MBOARD_H + 0.08, 0.03, al, MBOARD[0], MBOARD[1], MBACK + 0.015));
    this.board = new Pane(MBOARD_W, MBOARD_H, 1000, 1.05, true); this.board.mesh.position.set(MBOARD[0], MBOARD[1], MBACK + 0.035); R.add(this.board.mesh);
    R.add(box(MBOARD_W * 0.8, 0.03, 0.07, al, MBOARD[0], MBOARD[1] - MBOARD_H / 2 - 0.05, MBACK + 0.05));
    // the 1979 calendar + a sales chart on the wall
    { const cal = new Pane(0.42, 0.52, 300, 1.05, true); cal.set("c", (g, W, Hh) => drawCal(g, W, Hh, "1979")); cal.mesh.position.set(-1.65, 1.7, MBACK + 0.02); R.add(cal.mesh); }
    // table with teacups and papers
    const wood = lam({ color: "#6a4a2e" }); R.add(box(2.4, 0.06, 1.0, wood, 0.2, MTABLE_Y - 0.03, -0.4)); R.add(box(2.3, 0.6, 0.9, lam({ color: "#5a3e26" }), 0.2, 0.4, -0.4));
    for (const [x, z] of [[-0.6, -0.55], [0.3, -0.2], [0.95, -0.6]]) { R.add(cyl(0.04, 0.035, 0.07, lam({ color: "#f4f0e6" }), x, MTABLE_Y + 0.035, z, 12)); R.add(cyl(0.07, 0.07, 0.008, lam({ color: "#f4f0e6" }), x, MTABLE_Y + 0.004, z, 16)); }
    for (let k = 0; k < 4; k++) R.add(box(0.21, 0.004, 0.29, lam({ color: "#fdfcf8" }), -0.2 + 0.35 * k, MTABLE_Y + 0.003, -0.35 + 0.05 * (k % 2), 0.2 * (rnd(k, 3) - 0.5)));
    // a plant in the corner
    R.add(cyl(0.2, 0.16, 0.4, lam({ color: "#c86a3a" }), 2.7, 0.2, -2.1, 12)); for (let k = 0; k < 5; k++) { const lf = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), lam({ color: "#4a8a4a" })); lf.scale.set(0.5, 1.4, 0.5); lf.position.set(2.7 + 0.15 * Math.cos(k * 1.3), 0.75 + 0.1 * k, -2.1 + 0.15 * Math.sin(k * 1.3)); lf.rotation.z = 0.4 * Math.cos(k * 2); R.add(sh(lf)); }
    this.sun = sunOf("#fff2dc", 1.2, [-3, 6, 5], [0, 0.8, -1.2], 7, 25);
    R.add(this.sun, this.sun.target, new THREE.HemisphereLight("#fff8ee", "#b89a7a", 1.7));
    this.setBoard(0, 0, 0, 0, 0);
  }
  setBoard(kS: number, kP: number, kQ: number, kSp: number, t: number) { const q = (v: number) => Math.round(v * 40); this.board.set(`${q(kS)}|${q(kP)}|${q(kQ)}|${q(kSp)}|${kSp > 0 ? Math.floor(t * 12) : 0}`, (g, W, H) => drawNameBoard(g, W, H, kS, kP, kQ, kSp, t)); }
  update(t: number) { void t; }
}

// ================= Desk with the dictionary =================
export const DD_Y = 0.76, DICT_C: [number, number, number] = [0, DD_Y + 0.05, 0], PAGE_W = 0.3, PAGE_H = 0.4;
export class DictDesk {
  root = new THREE.Group(); sun: THREE.DirectionalLight; pages: [Pane, Pane];
  constructor() {
    const R = this.root;
    R.add(plane(12, 12, lam({ color: "#4a3a30" }), 0, 0, 0, -Math.PI / 2));
    const woodT = planks(3, "#8a5a34", false, [2, 2]); R.add(box(1.8, 0.06, 1.1, lam({ map: woodT }), 0, DD_Y - 0.03, 0)); R.add(box(1.7, 0.7, 1.0, lam({ color: "#6a4224" }), 0, 0.38, 0));
    // the dictionary: covers, page blocks, two page panes tilted up a little toward the spine
    const cover = lam({ color: "#7a1e22" }), pg = lam({ color: "#efe6cc" });
    for (const s of [-1, 1]) { const c = box(PAGE_W + 0.02, 0.01, PAGE_H + 0.03, cover, s * (PAGE_W / 2 + 0.01), DD_Y + 0.005, 0); R.add(c); const b = box(PAGE_W - 0.01, 0.04, PAGE_H - 0.01, pg, s * PAGE_W / 2, DD_Y + 0.03, 0); R.add(b); }
    const spine = cyl(0.015, 0.015, PAGE_H + 0.03, cover, 0, DD_Y + 0.012, 0, 10); spine.rotation.x = Math.PI / 2; R.add(spine);
    const mk = (side: 0 | 1) => { const p = new Pane(PAGE_W - 0.012, PAGE_H - 0.012, 700, 0.9, true); p.mesh.rotation.x = -Math.PI / 2; p.mesh.position.set((side ? 1 : -1) * (PAGE_W / 2 - 0.002), DD_Y + 0.0525, 0); R.add(p.mesh); p.mesh.receiveShadow = true; return p; };
    this.pages = [mk(0), mk(1)]; this.setK(0);
    // a pencil, a teacup, a lamp
    { const pen = cyl(0.005, 0.005, 0.18, lam({ color: "#f2c84a" }), 0.45, DD_Y + 0.006, 0.18, 8); pen.rotation.z = Math.PI / 2; pen.rotation.y = 0.5; R.add(pen); }
    R.add(cyl(0.045, 0.04, 0.075, lam({ color: "#f4f0e6" }), -0.5, DD_Y + 0.038, -0.25, 14)); R.add(cyl(0.039, 0.039, 0.003, lam({ color: "#8a5a2a" }), -0.5, DD_Y + 0.072, -0.25, 14));
    R.add(cyl(0.09, 0.1, 0.03, lam({ color: "#2a5a4a" }), 0.6, DD_Y + 0.015, -0.35, 14)); { const a = cyl(0.01, 0.01, 0.45, lam({ color: "#2a5a4a" }), 0.6, DD_Y + 0.24, -0.35, 8); a.rotation.z = -0.3; R.add(a); }
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.14, 20, 1, true), lam({ color: "#2a5a4a", side: THREE.DoubleSide })); shade.position.set(0.5, DD_Y + 0.46, -0.3); shade.rotation.z = 0.5; R.add(sh(shade));
    const lampL = new THREE.PointLight("#ffe2b0", 1.0, 3, 1.4); lampL.position.set(0.35, DD_Y + 0.4, -0.2); R.add(lampL);
    this.sun = sunOf("#ffe8c8", 1.2, [1.5, 4, 2], [0, DD_Y, 0], 2, 12);
    R.add(this.sun, this.sun.target, new THREE.HemisphereLight("#fff4e4", "#5a4030", 0.9));
  }
  setK(k: number) { const q = Math.round(k * 40); this.pages[0].set("L" + q, (g, W, H) => drawDictPage(g, W, H, 0, k)); this.pages[1].set("R", (g, W, H) => drawDictPage(g, W, H, 1, 0)); }
  update(t: number) { void t; }
}
