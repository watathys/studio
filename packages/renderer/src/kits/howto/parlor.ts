// Ported from the Lantern Pro engine: templates/lantern-pro/getup-kit/src/parlor.ts
// (c) Thys; engine lineage MIT, see packages/renderer/LICENSE and THIRD_PARTY_NOTICES.md. Do not import from the reference folder at runtime.
// Listerine short, set 2: the firelit back room (lantern TavernTest room), dressed per shot as the apothecary
// (mortar, bottles, a doctor's bag), the ad man's office (papers, inkwell, a typewriter) or the scrubbed floor (bucket).
// Original room: Stone fireplace with a live
// fire (flame sprites + flickering point light with shadows), plank floor, plaster walls with timber framing, ceiling
// beams, shelves of bottles and jars, barrels, hanging lantern, a window onto a blue night, a rug, and a table set
// with mugs, candles, bread and a jug. Painted surfaces come from paintkit.ts; light is real (point lights, shadows).
import * as THREE from "three";
import { stoneWall, planks, plaster, rug, banner, rnd } from "../../engine/paintkit";

const col = (h: string) => new THREE.Color(h);
const lam = (o: THREE.MeshLambertMaterialParameters) => new THREE.MeshLambertMaterial(o);
const box = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number, ry = 0) => {
  const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.rotation.y = ry; b.castShadow = true; b.receiveShadow = true; return b;
};
const cyl = (r0: number, r1: number, h: number, m: THREE.Material, x: number, y: number, z: number, seg = 16) => {
  const c = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, seg), m); c.position.set(x, y, z); c.castShadow = true; c.receiveShadow = true; return c;
};

/** 8 frames of a cartoon flame: layered tongues, white-yellow core, orange body, red tips */
const flameFrames = () => Array.from({ length: 8 }, (_, f) => {
  const c = document.createElement("canvas"); c.width = 256; c.height = 384; const g = c.getContext("2d")!;
  const layer = (sc: number, colr: string, k: number) => {
    g.fillStyle = colr; g.beginPath(); g.moveTo(128 - 100 * sc, 370);
    const n = 5;
    for (let i = 0; i <= n; i++) {
      const u = i / n, x = 128 + (u - 0.5) * 200 * sc, h = (180 + 150 * Math.sin(Math.PI * u) * (0.6 + 0.4 * rnd(f * 7 + i, k))) * sc;
      g.quadraticCurveTo(x - 30 * sc, 370 - h * 0.5, x + 10 * Math.sin(f + i), 370 - h);
      g.quadraticCurveTo(x + 30 * sc, 370 - h * 0.45, x + 20 * sc, 370 - h * 0.2);
    }
    g.lineTo(128 + 100 * sc, 370); g.closePath(); g.fill();
  };
  layer(1.0, "#ff4a1e", 1); layer(0.78, "#ff9a2a", 2); layer(0.52, "#ffe27a", 3); layer(0.3, "#fff8e0", 4);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
});
export const flicker = (t: number, s = 0) => 0.82 + 0.1 * Math.sin(t * 11.3 + s) + 0.06 * Math.sin(t * 23.7 + 2 * s) + 0.04 * Math.sin(t * 5.1 + s);

export const TABLE_Y = 0.85;
export class Parlor {
  root = new THREE.Group();
  key: THREE.DirectionalLight; get sun() { return this.key; }
  apothecary = new THREE.Group(); office = new THREE.Group(); scrub = new THREE.Group();
  private fire: THREE.PointLight; private candles: THREE.PointLight[] = []; private lantern: THREE.PointLight; private sconces: unknown[] = [];
  private flames: { m: THREE.Mesh; mat: THREE.MeshBasicMaterial; s: number; base: number }[] = [];
  private frames = flameFrames();

  constructor(shadowRes = 2048) {
    const R = this.root;
    const floorM = lam({ map: planks(3, "#8a5a38", false, [3, 3]) });
    const stoneM = lam({ map: stoneWall(2, "#8a7a80", "#3a2a30", [2, 1]) });
    const plasterM = lam({ map: plaster(4, "#e2c9a0", [4, 1.4]) });
    const beamM = lam({ map: planks(9, "#5a3826", false, [0.3, 2]) }), darkWood = lam({ color: "#5a3826" }), wood = lam({ map: planks(5, "#9a6a42", false, [0.6, 0.6]) });
    // ---- shell: floor, back wall (plaster with timber frame), left wall stone, ceiling beams ----
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), floorM); floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, 0); floor.receiveShadow = true; R.add(floor);
    const back = new THREE.Mesh(new THREE.PlaneGeometry(12, 4), lam({ map: stoneWall(5, "#c9b49a", "#5a4038", [3, 1]) })); back.position.set(0, 2, -4); back.receiveShadow = true; R.add(back);
    const left = new THREE.Mesh(new THREE.PlaneGeometry(10, 4), stoneM); left.rotation.y = Math.PI / 2; left.position.set(-5, 2, 0); left.receiveShadow = true; R.add(left);
    const right = new THREE.Mesh(new THREE.PlaneGeometry(10, 4), plasterM); right.rotation.y = -Math.PI / 2; right.position.set(5, 2, 0); right.receiveShadow = true; R.add(right);
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), lam({ color: "#3a2620" })); ceil.rotation.x = Math.PI / 2; ceil.position.y = 3.6; R.add(ceil);
    for (let i = 0; i < 6; i++) R.add(box(12, 0.24, 0.3, beamM, 0, 3.45, -3.6 + i * 1.6));                            // ceiling beams
    for (const x of [-4.6, -0.9, 3.4, 4.8]) R.add(box(0.26, 4, 0.18, beamM, x, 2, -3.9));                              // timber posts
    R.add(box(12, 0.22, 0.18, beamM, 0, 2.95, -3.88), box(12, 0.5, 0.1, darkWood, 0, 0.25, -3.94));                   // rail + skirting
    // ---- fireplace (stone, left of centre) with a live fire ----
    const fx = -2.4;
    R.add(box(2.6, 2.3, 0.7, stoneM, fx, 1.15, -3.6), box(3.0, 0.22, 0.9, lam({ map: planks(6, "#6a4630", false, [0.5, 0.2]) }), fx, 2.35, -3.55));
    const hole = box(1.5, 1.1, 0.3, lam({ color: "#1e1210" }), fx, 0.62, -3.24); hole.castShadow = false; R.add(hole);
    R.add(box(1.7, 0.95, 0.32, stoneM, fx, 2.95, -3.75));                                                            // chimney breast
    for (let i = 0; i < 4; i++) { const l = cyl(0.07, 0.07, 0.9, lam({ color: "#4a2c1e" }), fx - 0.3 + i * 0.2, 0.22, -3.12, 8); l.rotation.z = Math.PI / 2; l.rotation.y = 0.3 * (i - 1.5); R.add(l); }
    for (let i = 0; i < 4; i++) {
      const mat = new THREE.MeshBasicMaterial({ map: this.frames[0], transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: new THREE.Color(1.5, 1.05, 0.7), fog: false });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.75), mat); m.position.set(fx - 0.33 + i * 0.22, 0.62, -3.3 + 0.01 * i); m.scale.setScalar(0.7 + 0.3 * rnd(i, 1));
      R.add(m); this.flames.push({ m, mat, s: i * 1.7, base: m.scale.x });
    }
    this.fire = new THREE.PointLight("#ff7a32", 34, 11, 1.5); this.fire.position.set(fx, 0.9, -2.7);
    this.fire.castShadow = true; this.fire.shadow.mapSize.set(1024, 1024); this.fire.shadow.bias = -0.002; this.fire.shadow.radius = 6; R.add(this.fire);
    // mantel clutter: pots, a clock, candles
    const pot = lam({ color: "#4a6a8a" }), brass = lam({ color: "#c99a3a" }), clay = lam({ color: "#b0603a" });
    R.add(cyl(0.11, 0.09, 0.26, pot, fx - 1.1, 2.6, -3.5), cyl(0.09, 0.12, 0.2, clay, fx - 0.7, 2.56, -3.5), box(0.36, 0.42, 0.18, brass, fx + 0.1, 2.67, -3.5), cyl(0.13, 0.08, 0.16, clay, fx + 0.8, 2.54, -3.5));
    // ---- shelves of bottles + jars on the back wall, right ----
    const shelfM = lam({ color: "#6a4530" });
    const glass = ["#2f6a4a", "#7a3a2a", "#3a4a7a", "#a87a2a", "#5a2a4a", "#c8b088"].map((c) => lam({ color: c }));
    for (let s = 0; s < 3; s++) {
      const y = 1.25 + s * 0.62; R.add(box(2.2, 0.06, 0.35, shelfM, 2.1, y, -3.78));
      for (let i = 0; i < 9; i++) {
        const x = 1.15 + i * 0.22 + 0.05 * rnd(s * 9 + i, 1), k = Math.floor(rnd(s * 9 + i, 2) * 6), h = 0.18 + 0.2 * rnd(s * 9 + i, 3);
        if (rnd(s * 9 + i, 4) > 0.35) { R.add(cyl(0.055, 0.06, h, glass[k], x, y + 0.03 + h / 2, -3.76)); R.add(cyl(0.02, 0.025, 0.08, glass[k], x, y + 0.07 + h, -3.76)); }
        else R.add(cyl(0.08, 0.07, 0.16, clay, x, y + 0.11, -3.74));
      }
    }
    // ---- window onto the night (centre-right), with a moon glow behind ----
    const winTex = (() => { const c = document.createElement("canvas"); c.width = 256; c.height = 384; const g = c.getContext("2d")!;
      const gr = g.createLinearGradient(0, 0, 0, 384); gr.addColorStop(0, "#1a2a6a"); gr.addColorStop(1, "#4a5aa0"); g.fillStyle = gr; g.fillRect(0, 0, 256, 384);
      g.fillStyle = "#fff6d8"; g.beginPath(); g.arc(170, 90, 26, 0, 6.3); g.fill(); g.fillStyle = "rgba(255,246,216,0.15)"; g.beginPath(); g.arc(170, 90, 60, 0, 6.3); g.fill();
      g.fillStyle = "#162050"; g.beginPath(); g.moveTo(0, 300); for (let x = 0; x <= 256; x += 16) g.lineTo(x, 270 + 25 * Math.sin(x * 0.05)); g.lineTo(256, 384); g.lineTo(0, 384); g.fill();
      for (let k = 0; k < 30; k++) { g.fillStyle = "rgba(255,255,255,0.8)"; g.fillRect(256 * rnd(k, 1), 200 * rnd(k, 2), 2, 2); }
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
    const win = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.4), new THREE.MeshBasicMaterial({ map: winTex, color: new THREE.Color(1.4, 1.4, 1.5) })); win.position.set(0.55, 2.0, -3.97); R.add(win);
    for (const [w, h, x, y] of [[1.2, 0.1, 0.55, 2.72], [1.2, 0.12, 0.55, 1.28], [0.1, 1.5, -0.03, 2.0], [0.1, 1.5, 1.13, 2.0], [0.05, 1.4, 0.55, 2.0], [1.0, 0.05, 0.55, 2.0]] as const)
      R.add(box(w, h, 0.08, darkWood, x, y, -3.92));
    // ---- banners on the stone wall, barrels, crates, a broom ----
    const ban = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 2.1), new THREE.MeshLambertMaterial({ map: banner(2, "#2a4a7a", "#e0a640"), transparent: true, alphaTest: 0.5 }));
    ban.rotation.y = Math.PI / 2; ban.position.set(-4.95, 2.1, -1.2); R.add(ban);
    const barrelM = lam({ map: planks(7, "#8a5a36", false, [2, 0.5]) }), hoop = lam({ color: "#3a3438" });
    for (const [x, z, sc] of [[3.9, -3.1, 1], [4.4, -2.2, 0.9], [3.6, -2.0, 0.8]] as const) {
      const b = cyl(0.42 * sc, 0.42 * sc, 1.0 * sc, barrelM, x, 0.5 * sc, z, 20); b.scale.set(1, 1, 1); R.add(b);
      for (const y of [0.15, 0.85]) R.add(cyl(0.43 * sc, 0.43 * sc, 0.06, hoop, x, y * sc, z, 20));
    }
    R.add(box(0.7, 0.55, 0.6, wood, 4.3, 1.3, -3.0, 0.3), box(0.6, 0.5, 0.5, wood, -4.2, 0.25, -2.6, -0.2));
    // ---- rug + table + benches + tableware ----
    const rugM = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 2.25), lam({ map: rug(1) })); rugM.rotation.x = -Math.PI / 2; rugM.position.set(0.1, 0.01, 0.4); rugM.receiveShadow = true; R.add(rugM);
    const tableM = lam({ map: planks(8, "#8a5a36", false, [0.6, 0.6]) });
    R.add(box(2.8, 0.1, 1.1, tableM, 0, 0.8, 0.55));
    for (const [x, z] of [[-1.25, 0.1], [1.25, 0.1], [-1.25, 1.0], [1.25, 1.0]]) R.add(box(0.12, 0.8, 0.12, darkWood, x, 0.4, z));
    R.add(box(2.6, 0.08, 0.36, tableM, 0, 0.46, -0.45));                                                            // back bench
    const mug = lam({ color: "#c9b089" }), ale = lam({ color: "#f2e2b8" }), bread = lam({ color: "#c98a3a" }), plate = lam({ color: "#e8e0d0" }), jug = lam({ color: "#5a7a9a" });
    for (const [x, z] of [[-0.75, 0.35], [0.55, 0.3], [1.0, 0.7]]) { R.add(cyl(0.075, 0.07, 0.17, mug, x, 0.94, z)); R.add(cyl(0.068, 0.068, 0.02, ale, x, 1.03, z)); }
    R.add(cyl(0.22, 0.2, 0.03, plate, -0.15, 0.865, 0.6)); const loaf = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 10), bread); loaf.scale.set(1.3, 0.6, 0.9); loaf.position.set(-0.15, 0.93, 0.6); loaf.castShadow = true; R.add(loaf);
    R.add(cyl(0.1, 0.13, 0.3, jug, -1.05, 1.0, 0.75), cyl(0.05, 0.08, 0.08, jug, -1.05, 1.18, 0.75));
    // candles on the table (wax + flame sprite + point light)
    for (const [x, z, i] of [[0.25, 0.75, 0], [-0.55, 0.85, 1]] as const) {
      R.add(cyl(0.035, 0.04, 0.22, lam({ color: "#f2ead2" }), x, 0.96, z), cyl(0.09, 0.1, 0.03, brass, x, 0.865, z));
      const mat = new THREE.MeshBasicMaterial({ map: this.frames[i], transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: new THREE.Color(2.4, 1.9, 1.3), fog: false });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 0.11), mat); m.position.set(x, 1.12, z + 0.01); R.add(m); this.flames.push({ m, mat, s: 3 + i, base: 1 });
      const L = new THREE.PointLight("#ffb05a", 2.4, 3.2, 1.8); L.position.set(x, 1.16, z + 0.05); R.add(L); this.candles.push(L);
    }
    // hanging lantern over the table (right)
    const lx = 1.6, ly = 2.55, lz = 0.2;
    R.add(cyl(0.006, 0.006, 0.9, hoop, lx, 3.05, lz, 4), box(0.2, 0.28, 0.2, lam({ color: "#3a3438" }), lx, ly, lz));
    const glow = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 0.16), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 2.2, 1.1) })); glow.position.set(lx, ly, lz); R.add(glow);
    this.lantern = new THREE.PointLight("#ffbf6a", 7, 7, 1.6); this.lantern.position.set(lx, ly - 0.05, lz); R.add(this.lantern);
    // ---- extra dressing: a back table for the regulars, sconces, herbs on the beams, plates, firewood, a picture ----
    const bt = { x: 0.1, z: -2.9 };
    R.add(box(1.8, 0.08, 0.8, tableM, bt.x, 0.78, bt.z));
    for (const [dx, dz] of [[-0.8, -0.32], [0.8, -0.32], [-0.8, 0.32], [0.8, 0.32]]) R.add(box(0.09, 0.78, 0.09, darkWood, bt.x + dx, 0.39, bt.z + dz));
    for (const dx of [-0.5, 0.1, 0.55]) { R.add(cyl(0.06, 0.055, 0.14, mug, bt.x + dx, 0.89, bt.z + 0.1)); }
    R.add(cyl(0.18, 0.16, 0.03, plate, bt.x - 0.15, 0.835, bt.z - 0.1));
    const sconceM = lam({ color: "#3a3438" });
    this.sconces = [];
    for (const [x, z] of [[-1.15, -3.9], [3.9, -3.9]] as const) {
      R.add(box(0.08, 0.3, 0.08, sconceM, x, 2.2, z + 0.05), cyl(0.03, 0.035, 0.16, lam({ color: "#f2ead2" }), x, 2.42, z + 0.12));
      const mat = new THREE.MeshBasicMaterial({ map: this.frames[2], transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: new THREE.Color(1.6, 1.2, 0.8), fog: false });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 0.11), mat); m.position.set(x, 2.55, z + 0.13); R.add(m); this.flames.push({ m, mat, s: 9 + x, base: 1 });
      const L = new THREE.PointLight("#ffb860", 2.2, 3.5, 1.6); L.position.set(x, 2.6, z + 0.3); R.add(L); this.candles.push(L);
    }
    const herb = [lam({ color: "#6a7a3a" }), lam({ color: "#8a6a3a" }), lam({ color: "#a84a3a" })];
    for (let i = 0; i < 9; i++) {
      const x = -4 + i * 0.95 + 0.2 * rnd(i, 90), z = -2.0 + 1.6 * Math.floor(rnd(i, 91) * 2);
      R.add(cyl(0.004, 0.004, 0.35, hoop, x, 3.2, z, 3));
      const b = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.32, 6), herb[i % 3]); b.position.set(x, 2.92, z); b.rotation.x = Math.PI; b.castShadow = true; R.add(b);
    }
    for (let i = 0; i < 5; i++) { const p = cyl(0.16, 0.16, 0.02, i % 2 ? plate : lam({ color: "#4a7aa8" }), 1.25 + i * 0.42, 2.62, -3.84, 20); p.rotation.x = Math.PI / 2 - 0.15; R.add(p); }
    for (let i = 0; i < 9; i++) { const l = cyl(0.07, 0.07, 0.7, lam({ color: i % 2 ? "#6a4630" : "#7a5234" }), -3.95 + (i % 3) * 0.15, 0.08 + Math.floor(i / 3) * 0.14, -3.2 + 0.05 * (i % 2), 8); l.rotation.x = Math.PI / 2; R.add(l); }
    const frame = box(0.8, 0.6, 0.05, lam({ color: "#7a5a2a" }), -0.15, 2.35, -3.95), pic = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.46), lam({ map: (() => { const c = document.createElement("canvas"); c.width = 256; c.height = 180; const g = c.getContext("2d")!;
      g.fillStyle = "#e8b878"; g.fillRect(0, 0, 256, 180); g.fillStyle = "#6a8a4a"; g.beginPath(); g.moveTo(0, 120); g.quadraticCurveTo(80, 70, 256, 110); g.lineTo(256, 180); g.lineTo(0, 180); g.fill();
      g.fillStyle = "#4a6a8a"; g.beginPath(); g.moveTo(40, 120); g.lineTo(110, 40); g.lineTo(180, 120); g.fill(); g.fillStyle = "#fff4d8"; g.beginPath(); g.arc(200, 40, 16, 0, 6.3); g.fill();
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })() }));
    pic.position.set(-0.15, 2.35, -3.92); R.add(frame, pic);
    // ---- per-shot dressing ----
    R.add(this.apothecary, this.office, this.scrub);
    const amber = new THREE.MeshPhongMaterial({ color: "#8a4416", specular: "#ffd8a8", shininess: 120, emissive: "#2a0e02" }), lab = lam({ color: "#f3e8cc" }), glassC = new THREE.MeshPhongMaterial({ color: "#cfe4e8", specular: "#ffffff", shininess: 120, transparent: true, opacity: 0.6 });
    // apothecary: mortar + pestle, flasks, a row of amber bottles, a doctor's bag, rolled bandages
    const A = this.apothecary;
    A.add(cyl(0.12, 0.08, 0.12, lam({ color: "#d8d0c0" }), 0.95, TABLE_Y + 0.06, 0.45, 18)); { const ps = cyl(0.02, 0.025, 0.24, lam({ color: "#c8c0b0" }), 0.98, TABLE_Y + 0.17, 0.45, 8); ps.rotation.z = 0.5; A.add(ps); }
    for (let i = 0; i < 4; i++) { const x = -1.15 + i * 0.16; A.add(cyl(0.05, 0.05, 0.17, amber, x, TABLE_Y + 0.085, 0.3, 14), cyl(0.051, 0.051, 0.06, lab, x, TABLE_Y + 0.08, 0.3, 14), cyl(0.018, 0.024, 0.06, amber, x, TABLE_Y + 0.2, 0.3, 10)); }
    { const fl = new THREE.Mesh(new THREE.SphereGeometry(0.09, 16, 12), glassC); fl.position.set(0.6, TABLE_Y + 0.09, 0.3); A.add(fl); A.add(cyl(0.025, 0.025, 0.14, glassC, 0.6, TABLE_Y + 0.22, 0.3, 10)); }
    A.add(box(0.5, 0.3, 0.25, lam({ color: "#2a1a1a" }), -0.95, TABLE_Y + 0.15, 0.85, 0.2), box(0.42, 0.04, 0.27, lam({ color: "#c9a040" }), -0.95, TABLE_Y + 0.31, 0.85, 0.2));
    for (let i = 0; i < 3; i++) { const b = cyl(0.045, 0.045, 0.1, lam({ color: "#f6f2ea" }), 0.25 + i * 0.12, TABLE_Y + 0.05, 0.95, 14); b.rotation.x = Math.PI / 2; A.add(b); }
    // office: stacks of ad layouts, an inkwell with a pen, a typewriter, a desk lamp glow is the candles
    const O = this.office, paper = lam({ color: "#f4ecd8" });
    for (let i = 0; i < 5; i++) { const pp = box(0.3, 0.004, 0.4, paper, 0.75 + 0.03 * rnd(i, 1), TABLE_Y + 0.003 + i * 0.006, 0.55, 0.3 * (rnd(i, 2) - 0.5)); pp.castShadow = false; O.add(pp); }
    O.add(cyl(0.05, 0.06, 0.07, lam({ color: "#1a1a2a" }), 0.42, TABLE_Y + 0.035, 0.85, 12)); { const pen = cyl(0.006, 0.004, 0.22, lam({ color: "#f0e8d8" }), 0.42, TABLE_Y + 0.13, 0.85, 6); pen.rotation.z = 0.35; O.add(pen); }
    const tw = new THREE.Group(), tm = new THREE.MeshPhongMaterial({ color: "#1e1c22", specular: "#8a8a9a", shininess: 50 });
    tw.add(box(0.46, 0.14, 0.36, tm, 0, 0.07, 0), box(0.5, 0.06, 0.07, tm, 0, 0.2, -0.12)); { const roll = cyl(0.04, 0.04, 0.52, lam({ color: "#2a2a2a" }), 0, 0.22, -0.12, 12); roll.rotation.z = Math.PI / 2; tw.add(roll); }
    tw.add(box(0.3, 0.2, 0.004, paper, 0, 0.32, -0.13));
    for (let r = 0; r < 3; r++) for (let k = 0; k < 9; k++) tw.add(cyl(0.014, 0.014, 0.01, lam({ color: "#e8e0d0" }), -0.16 + k * 0.04, 0.15 + r * 0.012, 0.08 + r * 0.045, 8));
    tw.position.set(-0.7, TABLE_Y, 0.55); tw.rotation.y = 0.25; O.add(tw);
    // scrub: a wooden bucket of suds and a bottle beside it, wet sheen on the floor
    const S = this.scrub;
    S.add(cyl(0.22, 0.18, 0.36, lam({ map: planks(11, "#9a6a42", true, [2, 0.5]) }), -1.2, 0.18, 2.0, 18), cyl(0.2, 0.2, 0.02, lam({ color: "#f4f6fa" }), -1.2, 0.34, 2.0, 18));
    for (let i = 0; i < 9; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.04 + 0.03 * rnd(i, 5), 10, 8), lam({ color: "#ffffff" })); b.position.set(-1.2 + 0.25 * (rnd(i, 6) - 0.5), 0.37, 2.0 + 0.25 * (rnd(i, 7) - 0.5)); S.add(b); }
    S.add(cyl(0.05, 0.05, 0.17, amber, -0.85, 0.085, 2.15, 14), cyl(0.051, 0.051, 0.06, lab, -0.85, 0.08, 2.15, 14), cyl(0.018, 0.024, 0.06, amber, -0.85, 0.2, 2.15, 10));
    const wet = new THREE.Mesh(new THREE.CircleGeometry(1.4, 32), new THREE.MeshPhongMaterial({ color: "#8a5a38", specular: "#ffe8c8", shininess: 160, transparent: true, opacity: 0.35 })); wet.rotation.x = -Math.PI / 2; wet.position.set(-0.2, 0.012, 2.2); S.add(wet);
    this.setDress("none");
    // ---- base light: dim cool ambient (moonlight bounce), a warm key from the table candles / fire for the cards ----
    this.key = new THREE.DirectionalLight("#ffb070", 0.0001); // card key FIRST (directional light 0): direction only, cards shade from it
    this.key.position.set(-3, 2.2, 1.2); this.key.target.position.set(0, 1, 0); R.add(this.key, this.key.target);
    R.add(new THREE.HemisphereLight("#d8b898", "#5a3828", 1.35));
    const room = new THREE.PointLight("#ffcf98", 8, 14, 1.2); room.position.set(0.3, 3.1, 0.8); R.add(room);
    const moon = new THREE.DirectionalLight("#6a7ad8", 0.5); moon.position.set(0.6, 3, -6); moon.target.position.set(0, 0, 1); R.add(moon, moon.target);
    void shadowRes;
  }

  setDress(d: "apothecary" | "office" | "scrub" | "none") { this.apothecary.visible = d === "apothecary"; this.office.visible = d === "office"; this.scrub.visible = d === "scrub"; }
  /** per-frame: flame frames + flicker of all fire lights */
  update(t: number) {
    const fi = Math.floor(t * 12);
    this.flames.forEach((f, i) => {
      f.mat.map = this.frames[(fi + i * 3) % 8];
      const k = flicker(t, f.s); f.m.scale.set(f.base * (0.95 + 0.08 * k), f.base * (0.85 + 0.25 * k), 1);
    });
    this.fire.intensity = 34 * flicker(t, 0.3); this.lantern.intensity = 7 * (0.96 + 0.04 * flicker(t, 4));
    this.candles.forEach((c, i) => { c.intensity = 2.4 * flicker(t, 7 + i); });
  }
}
