// Ported from the Lantern Pro engine: templates/lantern-pro/getup-kit/src/suburb.ts
// (c) Thys; engine lineage MIT, see packages/renderer/LICENSE and THIRD_PARTY_NOTICES.md. Do not import from the reference folder at runtime.
// Razor-club short: a modern suburban street (original). A row of painted clapboard houses with gable roofs, porches,
// front doors and doormats, along a sidewalk and a quiet road; lawns, round trees, mailboxes, hedges, a parked car,
// a painted sky with cel clouds. setMode("day" | "golden"). A small mailer box sits on every doorstep (DOORS).
import * as THREE from "three";
import { rnd, roofTiles } from "../../engine/paintkit";
import { Mailer, ctex } from "../../engine/props5";

const lam = (o: THREE.MeshLambertMaterialParameters) => new THREE.MeshLambertMaterial(o);
const sh = <T extends THREE.Object3D>(o: T) => { o.traverse((m) => { if ((m as THREE.Mesh).isMesh) { m.castShadow = true; m.receiveShadow = true; } }); return o; };
const box = (w: number, h: number, d: number, m: THREE.Material | THREE.Material[], x: number, y: number, z: number, ry = 0) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.rotation.y = ry; return sh(b); };
const cyl = (r0: number, r1: number, h: number, m: THREE.Material, x: number, y: number, z: number, seg = 16) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, seg), m); c.position.set(x, y, z); return sh(c); };

const siding = (col: string) => ctex(256, 256, (g) => { g.fillStyle = col; g.fillRect(0, 0, 256, 256); for (let y = 0; y < 256; y += 21) { g.fillStyle = "rgba(0,0,0,0.13)"; g.fillRect(0, y + 17, 256, 4); g.fillStyle = "rgba(255,255,255,0.12)"; g.fillRect(0, y, 256, 3); } }, [3, 2]);
const HOUSE_COLS = ["#a8c8d8", "#f0d8a0", "#c8d8b0", "#e8b8a8", "#d8d0e8", "#f4ece0"];
export const PORCH_Z = -6.2;                      // porch front edge; the doors face +z, the street runs along x at z ~ 0
export const FRONT_Z = -8.8;                      // the house fronts (doors)
/** doorstep spots (x, porch top y, z) where the mailers sit; index 2 is the hero house (x = 0) */
export const DOORS: [number, number, number][] = [-24, -12, 0, 12, 24].map((x) => [x + 0.9, 0.66, FRONT_Z + 0.75]);
export class Suburb {
  root = new THREE.Group(); sun: THREE.DirectionalLight; mailers: Mailer[] = []; hero: Mailer;
  private hemi: THREE.HemisphereLight; private sky: THREE.MeshBasicMaterial; private skyDay: THREE.Texture; private skyGold: THREE.Texture;
  private windows: THREE.MeshBasicMaterial; private porchLights: THREE.PointLight[] = [];
  constructor() {
    const R = this.root;
    // ---- sky dome ----
    const skyTex = (gold: boolean) => ctex(1024, 512, (g) => { const gr = g.createLinearGradient(0, 0, 0, 512);
      if (gold) { gr.addColorStop(0, "#6a6ab8"); gr.addColorStop(0.45, "#f08a7a"); gr.addColorStop(0.75, "#ffc27a"); gr.addColorStop(1, "#ffe0a8"); } else { gr.addColorStop(0, "#4a8ad8"); gr.addColorStop(0.6, "#9ac8f0"); gr.addColorStop(1, "#e0f0fa"); }
      g.fillStyle = gr; g.fillRect(0, 0, 1024, 512);
      if (gold) { const s = g.createRadialGradient(560, 380, 10, 560, 380, 160); s.addColorStop(0, "rgba(255,250,220,1)"); s.addColorStop(0.2, "rgba(255,230,160,0.9)"); s.addColorStop(1, "rgba(255,200,120,0)"); g.fillStyle = s; g.fillRect(300, 200, 520, 312); }
      for (let i = 0; i < 9; i++) { const x = 1024 * rnd(i, 1), y = 120 + 220 * rnd(i, 2), w = 80 + 120 * rnd(i, 3);
        g.fillStyle = gold ? "#ffd8b8" : "#ffffff"; for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(x + (k - 2) * w * 0.28, y - Math.sin((k / 4) * Math.PI) * w * 0.25, w * (0.22 + 0.1 * Math.sin(k * 1.7)), 0, 6.283); g.fill(); }
        g.fillStyle = gold ? "rgba(180,110,150,0.45)" : "rgba(170,190,220,0.5)"; g.fillRect(x - w * 0.7, y, w * 1.4, w * 0.12); } });
    this.skyDay = skyTex(false); this.skyGold = skyTex(true);
    this.sky = new THREE.MeshBasicMaterial({ map: this.skyDay, side: THREE.BackSide, fog: false });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2 + 0.1), this.sky); dome.rotation.y = Math.PI; R.add(dome);
    // ---- ground: lawn, sidewalk, road with a dashed line, curb ----
    const grassT = ctex(256, 256, (g) => { g.fillStyle = "#6aa84a"; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 500; i++) { g.fillStyle = rnd(i, 1) > 0.5 ? "#7ab85a" : "#5a983a"; g.fillRect(256 * rnd(i, 2), 256 * rnd(i, 3), 2, 6); } }, [40, 20]);
    const grass = new THREE.Mesh(new THREE.PlaneGeometry(200, 120), lam({ map: grassT })); grass.rotation.x = -Math.PI / 2; grass.position.z = -30; grass.receiveShadow = true; R.add(grass);
    const walkT = ctex(256, 128, (g) => { g.fillStyle = "#d8d4cc"; g.fillRect(0, 0, 256, 128); g.strokeStyle = "#a8a49c"; g.lineWidth = 3; for (let x = 0; x <= 256; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 128); g.stroke(); } }, [50, 1]);
    const walk = new THREE.Mesh(new THREE.PlaneGeometry(200, 1.8), lam({ map: walkT })); walk.rotation.x = -Math.PI / 2; walk.position.set(0, 0.02, -1.4); walk.receiveShadow = true; R.add(walk);
    const roadT = ctex(512, 256, (g) => { g.fillStyle = "#4a4c54"; g.fillRect(0, 0, 512, 256); for (let i = 0; i < 400; i++) { g.fillStyle = rnd(i, 4) > 0.5 ? "#55575f" : "#43454c"; g.fillRect(512 * rnd(i, 5), 256 * rnd(i, 6), 3, 3); } g.fillStyle = "#f0d040"; for (let x = 0; x < 512; x += 128) g.fillRect(x, 124, 70, 8); }, [25, 1]);
    const road = new THREE.Mesh(new THREE.PlaneGeometry(200, 8), lam({ map: roadT })); road.rotation.x = -Math.PI / 2; road.position.set(0, 0.01, 4); road.receiveShadow = true; R.add(road);
    R.add(box(200, 0.14, 0.2, lam({ color: "#c8c4bc" }), 0, 0.07, -0.05));
    // ---- houses ----
    const roofM = lam({ map: roofTiles(4, "#5a4a4a", [6, 3]) }), trim = lam({ color: "#f8f6f0" }), doorCols = ["#2a4a7a", "#8a2a2a", "#2a6a4a", "#3a3a48", "#b8742a"];
    this.windows = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.55, 0.7, 0.85) });
    for (let i = 0; i < 9; i++) {
      const x = -48 + i * 12, col = HOUSE_COLS[i % 6], W = 8, H = 5.2, D = 8, zf = FRONT_Z, z = zf - D / 2;
      const wallM = lam({ map: siding(col) });
      R.add(box(W, H, D, wallM, x, H / 2, z));
      for (const s2 of [-1, 1]) { const r = box(W + 0.6, 0.2, D / 2 / Math.cos(0.55) + 0.5, roofM, x, H + 1.15, z + s2 * D / 4, 0); r.rotation.x = s2 * 0.55; R.add(r); }
      const triG = new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(-D / 2, 0), new THREE.Vector2(D / 2, 0), new THREE.Vector2(0, 2.35)]));
      for (const s2 of [-1, 1]) { const tri = new THREE.Mesh(triG, wallM); tri.position.set(x + s2 * W / 2, H, z); tri.rotation.y = s2 * Math.PI / 2; R.add(tri); }
      // windows + shutters on the front
      for (const [wx, wy] of [[-2.4, 1.6], [2.8, 1.6], [-2.4, 4.0], [0.4, 4.0], [2.8, 4.0]]) { R.add(box(1.3, 1.25, 0.08, trim, x + wx, wy, zf + 0.02)); const w = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.05), this.windows); w.position.set(x + wx, wy, zf + 0.07); R.add(w);
        R.add(box(1.1, 0.04, 0.04, trim, x + wx, wy, zf + 0.09), box(0.04, 1.05, 0.04, trim, x + wx, wy, zf + 0.09));
        R.add(box(0.36, 1.25, 0.05, lam({ color: doorCols[(i + 2) % 5] }), x + wx - 0.86, wy, zf + 0.05), box(0.36, 1.25, 0.05, lam({ color: doorCols[(i + 2) % 5] }), x + wx + 0.86, wy, zf + 0.05)); }
      // porch: deck from the front wall to PORCH_Z, steps down to the walk, posts, roof, door, mat, lamp
      const pz = (zf + PORCH_Z) / 2, pd = PORCH_Z - zf;
      R.add(box(4.4, 0.6, pd, trim, x + 0.6, 0.3, pz), box(4.4, 0.06, pd + 0.1, lam({ color: "#8a6a4a" }), x + 0.6, 0.63, pz));
      for (let k = 0; k < 3; k++) { const top = 0.6 - (k + 1) * 0.2 + 0.2; R.add(box(1.6, top, 0.34, trim, x + 0.9, top / 2, PORCH_Z + 0.17 + k * 0.34)); }
      for (const px of [-1.4, 2.6]) R.add(box(0.16, 2.3, 0.16, trim, x + px, 1.8, PORCH_Z - 0.15));
      const proof = box(4.8, 0.14, pd + 0.4, lam({ color: "#4a3a3a" }), x + 0.6, 3.0, pz); proof.rotation.x = 0.08; R.add(proof);
      R.add(box(1.1, 2.1, 0.08, trim, x + 0.9, 1.67, zf + 0.02), box(0.95, 1.95, 0.08, lam({ color: doorCols[i % 5] }), x + 0.9, 1.62, zf + 0.06));
      R.add(cyl(0.04, 0.04, 0.06, lam({ color: "#d9a640" }), x + 1.25, 1.6, zf + 0.12, 10));
      R.add(box(0.9, 0.02, 0.55, lam({ color: "#8a5a3a" }), x + 0.9, 0.67, zf + 0.45));
      const lampM = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.3, 0.8) }); const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.26, 0.12), lampM); lamp.position.set(x + 0.15, 2.1, zf + 0.1); R.add(lamp);
      const pl = new THREE.PointLight("#ffcf8a", 0, 6, 1.6); pl.position.set(x + 0.15, 2.2, zf + 0.6); R.add(pl); this.porchLights.push(pl);
      // front walk, mailbox, hedge, tree
      const w0 = PORCH_Z + 1.0, w1 = -2.3; R.add(box(1.4, 0.03, w1 - w0, lam({ color: "#d0ccc4" }), x + 0.9, 0.015, (w0 + w1) / 2));
      R.add(box(0.08, 1.1, 0.08, lam({ color: "#5a4a3a" }), x - 2.2, 0.55, -2.6), box(0.25, 0.3, 0.45, lam({ color: ["#2a2c34", "#8a2a2a", "#2a4a7a"][i % 3] }), x - 2.2, 1.2, -2.6));
      for (let k = 0; k < 6; k++) { const hb = new THREE.Mesh(new THREE.SphereGeometry(0.55, 12, 8), lam({ color: "#4a8a3a" })); hb.scale.set(1, 0.75, 1); hb.position.set(x - 3.6 + k * 0.6 + (k > 2 ? 4.4 : 0), 0.35, PORCH_Z + 0.2); sh(hb); R.add(hb); }
      if (i % 2 === 0) { R.add(cyl(0.18, 0.24, 2.4, lam({ color: "#6a4a32" }), x + 5.2, 1.2, -4.2, 10)); for (let k = 0; k < 4; k++) { const c = new THREE.Mesh(new THREE.SphereGeometry(1.5 - 0.2 * k, 14, 10), lam({ color: ["#4a8a3a", "#5a9a42", "#3e7a34", "#6aa84a"][k] })); c.position.set(x + 5.2 + 0.6 * Math.sin(k * 2), 3.3 + 0.7 * k, -4.2 + 0.5 * Math.cos(k * 2)); sh(c); R.add(c); } }
    }
    // a parked car down the road
    const carM = lam({ color: "#c8282e" }); R.add(box(4.2, 0.8, 1.8, carM, 14, 0.65, 2.0), box(2.4, 0.7, 1.7, lam({ color: "#a8202a" }), 13.6, 1.35, 2.0)); for (const [dx, dz] of [[-1.4, -0.9], [1.4, -0.9], [-1.4, 0.9], [1.4, 0.9]]) { const w = cyl(0.36, 0.36, 0.25, lam({ color: "#1a1a20" }), 14 + dx, 0.36, 2.0 + dz, 16); w.rotation.x = Math.PI / 2; R.add(w); }
    // ---- mailers on every doorstep ----
    for (const d of DOORS) { const m = new Mailer(1.4); m.setOpen(0); m.root.position.set(d[0] - 0.4, d[1] + 0.02, d[2] + 0.1); m.root.rotation.y = 0.2; R.add(m.root); this.mailers.push(m); }
    this.hero = this.mailers[2];
    // ---- light ----
    this.sun = new THREE.DirectionalLight("#fff4e0", 1.7); this.sun.position.set(-14, 22, 18); this.sun.target.position.set(0, 0, -5);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(4096, 4096); const sc = this.sun.shadow.camera as THREE.OrthographicCamera; sc.left = -40; sc.right = 40; sc.top = 30; sc.bottom = -30; sc.near = 1; sc.far = 90; this.sun.shadow.bias = -0.0006; this.sun.shadow.radius = 3;
    R.add(this.sun, this.sun.target);
    this.hemi = new THREE.HemisphereLight("#d8ecff", "#6a8a4a", 1.4); R.add(this.hemi);
  }
  setMode(m: "day" | "golden") {
    const gold = m === "golden";
    this.sky.map = gold ? this.skyGold : this.skyDay; this.sky.needsUpdate = true;
    this.sun.color.set(gold ? "#ffb070" : "#fff4e0"); this.sun.intensity = gold ? 1.6 : 1.7; this.sun.position.set(gold ? 30 : -14, gold ? 7 : 22, gold ? -30 : 18);
    this.hemi.color.set(gold ? "#f8b8a0" : "#d8ecff"); this.hemi.groundColor.set(gold ? "#6a5a7a" : "#6a8a4a"); this.hemi.intensity = gold ? 1.35 : 1.4;
    this.windows.color.setRGB(gold ? 1.5 : 0.55, gold ? 1.15 : 0.7, gold ? 0.6 : 0.85);
    this.porchLights.forEach((p) => (p.intensity = gold ? 5 : 0));
  }
  update(t: number) { void t; }
}
