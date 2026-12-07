// Ported from the Lantern Pro engine: templates/lantern-pro/getup-kit/src/kitchen.ts
// (c) Thys; engine lineage MIT, see packages/renderer/LICENSE and THIRD_PARTY_NOTICES.md. Do not import from the reference folder at runtime.
// "How to Text Someone Back" (How to Human #4): your bright kitchen on a weekday afternoon (original).
// Butter-cream back wall (z BACK) with a window over the sink, sage base cabinets with a white top along the back wall,
// open shelves on the right, a pastel fridge on the left, a weekly planner pinned to the wall (CAL, self-lit Pane so it
// reads), white tile splash, a checkerboard floor. In the middle: a kitchen island (top ISL_Y, coral front) that you
// stand behind (it hides your legs). On the island: your phone lying face up (IPHONE), a mug, a cereal bowl, a fruit bowl.
// Two pendant lamps over the island. Bright daylight.
import * as THREE from "three";
import { rnd } from "../../engine/paintkit";
import { lam, phong, box, cyl, sh, ctex, Pane } from "../../engine/pockyprops";
import { makePhone, Phone } from "./hereprops";

export const BACK = -2.4;
export const ISL_Y = 0.82;
export const ISL: [number, number, number] = [0, 0, -0.45];
export const IW = 1.9, ID = 0.72;
export const STAND_Z = ISL[2] - ID / 2 - 0.28;              // you stand behind the island's back edge
export const IPHONE: [number, number, number] = [0.26, ISL_Y + 0.006, -0.3];
export const MUG: [number, number, number] = [-0.32, ISL_Y, -0.42];
export const CAL: [number, number, number] = [-1.25, 1.62, BACK + 0.03];
export const CAL_W = 0.56, CAL_H = 0.74;

export class Kitchen {
  root = new THREE.Group(); sun: THREE.DirectionalLight; cal: Pane; phone: Phone;
  constructor() {
    const R = this.root, H = 2.75;
    const floorT = ctex(512, 512, (g) => { for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) { g.fillStyle = (r + c) % 2 ? "#f3ead8" : "#fbf7ee"; g.fillRect(c * 64, r * 64, 64, 64); } }, [5, 5]);
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), lam({ map: floorT })); fl.rotation.x = -Math.PI / 2; fl.position.z = 1; fl.receiveShadow = true; R.add(fl);
    // ---- walls ----
    const backM = lam({ color: "#fbeccd" }), sideM = lam({ color: "#dcebf4" }), trim = lam({ color: "#fbf7f0" });
    const back = new THREE.Mesh(new THREE.PlaneGeometry(7, H), backM); back.position.set(0, H / 2, BACK); back.receiveShadow = true; R.add(back);
    for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(8, H), sideM); w.rotation.y = -s * Math.PI / 2; w.position.set(s * 3.2, H / 2, 1.6); w.receiveShadow = true; R.add(w); }
    const front = new THREE.Mesh(new THREE.PlaneGeometry(7, H), sideM); front.rotation.y = Math.PI; front.position.set(0, H / 2, 5.6); R.add(front);
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(7, 8.2), lam({ color: "#fbf6ee" })); ceil.rotation.x = Math.PI / 2; ceil.position.set(0, H, 1.6); R.add(ceil);
    // ---- back counter: sage base cabinets, white top, tile splash ----
    const cabM = lam({ color: "#b5d4ae" }), topM = lam({ color: "#fdfcf8" }), knobM = lam({ color: "#e8b060" });
    const CX0 = -1.95, CX1 = 2.1, CY = 0.9, CZ = BACK + 0.31;
    R.add(box(CX1 - CX0, CY - 0.04, 0.6, cabM, (CX0 + CX1) / 2, (CY - 0.04) / 2, CZ), box(CX1 - CX0 + 0.04, 0.04, 0.64, topM, (CX0 + CX1) / 2, CY - 0.02, CZ + 0.02));
    for (let x = CX0 + 0.25; x < CX1; x += 0.5) { R.add(box(0.008, CY - 0.14, 0.01, lam({ color: "#94b88c" }), x + 0.25, (CY - 0.04) / 2, CZ + 0.305)); R.add(cyl(0.02, 0.02, 0.03, knobM, x + 0.17, CY - 0.2, CZ + 0.315, 8).rotateX(Math.PI / 2)); }
    const tileT = ctex(256, 128, (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 256, 128); g.strokeStyle = "#e6e0d6"; g.lineWidth = 3; for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) g.strokeRect(c * 64 + (r % 2) * 32, r * 32, 64, 32); }, [8, 1]);
    const splash = new THREE.Mesh(new THREE.PlaneGeometry(CX1 - CX0, 0.42), lam({ map: tileT })); splash.position.set((CX0 + CX1) / 2, CY + 0.21, BACK + 0.008); R.add(splash);
    // sink + tap under the window
    R.add(box(0.6, 0.02, 0.42, lam({ color: "#d8dde4" }), 0.3, CY + 0.005, CZ));
    R.add(cyl(0.015, 0.015, 0.3, phong({ color: "#c8ccd4", specular: "#ffffff", shininess: 80 }), 0.3, CY + 0.15, BACK + 0.12, 10));
    { const sp = cyl(0.013, 0.013, 0.16, phong({ color: "#c8ccd4", specular: "#ffffff", shininess: 80 }), 0.3, CY + 0.29, BACK + 0.19, 10); sp.rotation.x = Math.PI / 2; R.add(sp); }
    // kettle, toaster, utensil jar, a plant
    R.add(cyl(0.1, 0.12, 0.2, phong({ color: "#f3a995", shininess: 40 }), 1.3, CY + 0.1, CZ - 0.05, 16), cyl(0.04, 0.04, 0.04, lam({ color: "#2a2a34" }), 1.3, CY + 0.22, CZ - 0.05, 10));
    R.add(box(0.3, 0.2, 0.18, phong({ color: "#a9c8ec", shininess: 40 }), 1.75, CY + 0.1, CZ - 0.05), box(0.22, 0.01, 0.03, lam({ color: "#2a2a34" }), 1.75, CY + 0.2, CZ - 0.09), box(0.22, 0.01, 0.03, lam({ color: "#2a2a34" }), 1.75, CY + 0.2, CZ - 0.01));
    R.add(cyl(0.06, 0.06, 0.14, lam({ color: "#f6e9a8" }), -0.55, CY + 0.07, CZ - 0.1, 12)); for (let k = 0; k < 4; k++) R.add(cyl(0.008, 0.008, 0.2, lam({ color: ["#e8574a", "#c8a878", "#9ed6c0", "#c9b8e8"][k] }), -0.57 + 0.015 * k, CY + 0.2, CZ - 0.1 + 0.01 * (k % 2), 6));
    R.add(cyl(0.08, 0.06, 0.14, lam({ color: "#c9b8e8" }), -1.7, CY + 0.07, CZ - 0.05, 12)); for (let k = 0; k < 5; k++) { const lf = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), lam({ color: k % 2 ? "#6aac56" : "#7ab860" })); lf.scale.set(0.6, 1.8, 0.6); lf.position.set(-1.7 + 0.05 * Math.cos(k * 1.3), CY + 0.24, CZ - 0.05 + 0.05 * Math.sin(k * 1.3)); lf.rotation.z = Math.cos(k * 1.3) * 0.5; R.add(lf); }
    // ---- window over the sink ----
    const winT = ctex(512, 420, (g) => { const gr = g.createLinearGradient(0, 0, 0, 420); gr.addColorStop(0, "#86c2ec"); gr.addColorStop(1, "#e2f2fb"); g.fillStyle = gr; g.fillRect(0, 0, 512, 420);
      g.fillStyle = "#ffffff"; for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(110 + k * 40, 90 - 10 * Math.sin(k * 1.4), 34, 0, 7); g.fill(); }
      g.fillStyle = "#a8d48a"; g.fillRect(0, 300, 512, 120); g.fillStyle = "#6aac56"; g.beginPath(); g.arc(390, 250, 95, 0, 7); g.fill(); g.fillStyle = "#7a5a3a"; g.fillRect(382, 300, 16, 80);
      g.fillStyle = "#f3a995"; g.fillRect(40, 250, 130, 110); g.fillStyle = "#d98a76"; g.beginPath(); g.moveTo(30, 250); g.lineTo(105, 200); g.lineTo(180, 250); g.fill(); });
    const WX = 0.3, WY = 1.78, WWd = 1.1, WH = 0.85;
    const win = new THREE.Mesh(new THREE.PlaneGeometry(WWd, WH), new THREE.MeshBasicMaterial({ map: winT, color: new THREE.Color(1.12, 1.12, 1.12) })); win.position.set(WX, WY, BACK + 0.01); R.add(win);
    R.add(box(WWd + 0.12, 0.06, 0.06, trim, WX, WY + WH / 2 + 0.03, BACK + 0.03), box(WWd + 0.16, 0.06, 0.12, trim, WX, WY - WH / 2 - 0.03, BACK + 0.05));
    for (const dx of [-WWd / 2, 0, WWd / 2]) R.add(box(0.05, WH + 0.06, 0.05, trim, WX + dx, WY, BACK + 0.03));
    // café curtain
    R.add(box(WWd + 0.1, 0.26, 0.02, lam({ map: ctex(128, 64, (g) => { g.fillStyle = "#fbf2ee"; g.fillRect(0, 0, 128, 64); g.fillStyle = "rgba(232,110,100,0.5)"; for (let i = 0; i < 8; i += 2) { g.fillRect(i * 16, 0, 16, 64); g.fillRect(0, i * 8, 128, 8); } }, [3, 1]) }), WX, WY + WH / 2 - 0.13, BACK + 0.07));
    // ---- open shelves (right) with jars and plates ----
    const shM = lam({ color: "#fbf6ea" });
    for (const y of [1.55, 1.95]) { R.add(box(1.0, 0.035, 0.26, shM, 1.55, y, BACK + 0.13)); for (let k = 0; k < 4; k++) { const c = ["#f4c95d", "#9ed6c0", "#f3a995", "#a9c8ec"][(k + (y > 1.7 ? 2 : 0)) % 4]; R.add(cyl(0.06, 0.06, 0.15 + 0.05 * rnd(k, y * 10), lam({ color: c }), 1.18 + k * 0.24, y + 0.1, BACK + 0.13, 12)); } }
    // ---- fridge (back-left) ----
    const fx = -2.55, fz = -1.95, fM = lam({ color: "#f6e2a0" });
    R.add(box(0.75, 1.9, 0.7, fM, fx, 0.95, fz)); R.add(box(0.76, 0.02, 0.02, lam({ color: "#d8c080" }), fx, 1.25, fz + 0.36));
    R.add(box(0.03, 0.36, 0.05, lam({ color: "#fbf6ea" }), fx + 0.28, 1.5, fz + 0.37), box(0.03, 0.5, 0.05, lam({ color: "#fbf6ea" }), fx + 0.28, 0.85, fz + 0.37));
    for (const [dx, dy, c] of [[-0.25, 1.75, "#e8574a"], [0.1, 1.62, "#9ed6c0"], [-0.2, 1.05, "#c9b8e8"], [0.05, 0.95, "#a9c8ec"]] as [number, number, string][]) R.add(cyl(0.025, 0.025, 0.02, lam({ color: c }), fx + dx, dy, fz + 0.36, 10).rotateX(Math.PI / 2));
    // ---- the weekly planner on the wall (self-lit so it reads) ----
    R.add(box(CAL_W + 0.06, CAL_H + 0.06, 0.02, lam({ color: "#d8b88a" }), CAL[0], CAL[1], BACK + 0.012));
    this.cal = new Pane(CAL_W, CAL_H, 800, 1.0, true); this.cal.mesh.position.set(...CAL); R.add(this.cal.mesh);
    R.add(cyl(0.018, 0.018, 0.02, lam({ color: "#e8574a" }), CAL[0], CAL[1] + CAL_H / 2 - 0.03, BACK + 0.045, 10).rotateX(Math.PI / 2));
    // framed print
    { const t = ctex(200, 260, (g) => { g.fillStyle = "#fdf6ea"; g.fillRect(0, 0, 200, 260); g.fillStyle = "#f3a995"; g.beginPath(); g.arc(100, 95, 55, 0, 7); g.fill(); g.fillStyle = "#9ed6c0"; g.fillRect(25, 170, 150, 60); });
      R.add(box(0.38, 0.48, 0.02, lam({ color: "#f8f3ea" }), -0.55, 1.75, BACK + 0.012)); const m = new THREE.Mesh(new THREE.PlaneGeometry(0.33, 0.43), lam({ map: t })); m.position.set(-0.55, 1.75, BACK + 0.024); R.add(m); }
    // ---- the island ----
    const [ix, , iz] = ISL;
    R.add(box(IW, ISL_Y - 0.04, ID, lam({ color: "#f3a995" }), ix, (ISL_Y - 0.04) / 2, iz));
    for (let k = -2; k <= 2; k++) R.add(box(0.01, ISL_Y - 0.16, 0.01, lam({ color: "#e4907a" }), ix + k * 0.36, (ISL_Y - 0.04) / 2, iz + ID / 2 + 0.003));
    R.add(box(IW + 0.08, 0.05, ID + 0.08, topM, ix, ISL_Y - 0.025, iz));
    // on the island: mug, cereal bowl + spoon, fruit bowl
    R.add(cyl(0.045, 0.04, 0.1, phong({ color: "#9ed6c0", shininess: 50 }), MUG[0], ISL_Y + 0.05, MUG[2], 14));
    { const hd = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.008, 6, 12), lam({ color: "#9ed6c0" })); hd.position.set(MUG[0] + 0.05, ISL_Y + 0.055, MUG[2]); R.add(hd); }
    const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.09, 20, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), lam({ color: "#fbf6ea", side: THREE.DoubleSide })); bowl.position.set(-0.6, ISL_Y + 0.09, -0.48); sh(bowl); R.add(bowl);
    for (let k = 0; k < 14; k++) { const p = new THREE.Mesh(new THREE.TorusGeometry(0.012, 0.006, 5, 8), lam({ color: ["#f4c95d", "#e8574a", "#9ed6c0", "#c9b8e8"][k % 4] })); const a = rnd(k, 2) * 7, r = 0.06 * Math.sqrt(rnd(k, 3)); p.position.set(-0.6 + r * Math.cos(a), ISL_Y + 0.07, -0.48 + r * Math.sin(a)); p.rotation.x = Math.PI / 2; R.add(p); }
    const fb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 20, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), lam({ color: "#a9c8ec", side: THREE.DoubleSide })); fb.position.set(0.72, ISL_Y + 0.14, -0.55); sh(fb); R.add(fb);
    for (const [dx, dz, c, r] of [[-0.04, 0, "#e8574a", 0.055], [0.05, 0.03, "#f4c95d", 0.05], [0.0, -0.05, "#f4a63a", 0.05], [0.06, -0.04, "#6aac56", 0.045]] as [number, number, string, number][]) { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), lam({ color: c })); m.position.set(0.72 + dx, ISL_Y + 0.07, -0.55 + dz); sh(m); R.add(m); }
    // your phone lying face up on the island
    this.phone = makePhone(); this.phone.root.position.set(IPHONE[0], IPHONE[1], IPHONE[2]); this.phone.root.rotation.set(-Math.PI / 2, 0, -0.15); R.add(this.phone.root);
    // stools in front of the island
    const stM = lam({ color: "#f6e9a8" });
    for (const x of [-0.55, 0.55]) { R.add(cyl(0.17, 0.17, 0.05, stM, x, 0.56, iz + ID / 2 + 0.28, 18)); for (const a of [0.8, 2.4, 3.9, 5.5]) { const l = cyl(0.015, 0.015, 0.56, lam({ color: "#c8a878" }), x + 0.12 * Math.cos(a), 0.28, iz + ID / 2 + 0.28 + 0.12 * Math.sin(a), 6); R.add(l); } }
    // pendant lamps over the island
    for (const x of [-0.5, 0.5]) {
      R.add(cyl(0.006, 0.006, 0.7, lam({ color: "#7a6a6a" }), ix + x, H - 0.35, iz, 6));
      const shade = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.16, 24, 1, true), lam({ color: "#9ed6c0", side: THREE.DoubleSide })); shade.position.set(ix + x, H - 0.76, iz); R.add(shade);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.3, 1.25, 1.1) })); bulb.position.set(ix + x, H - 0.82, iz); R.add(bulb);
    }
    // ---- light: bright afternoon sun from the front-left + window light + fill ----
    this.sun = new THREE.DirectionalLight("#fff3e2", 1.3); this.sun.position.set(-3.5, 5.5, 5); this.sun.target.position.set(0.3, 0.6, -1.0);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); const sc = this.sun.shadow.camera as THREE.OrthographicCamera; sc.left = -5; sc.right = 5; sc.top = 5; sc.bottom = -5; sc.near = 0.5; sc.far = 20; this.sun.shadow.bias = -0.0005; this.sun.shadow.radius = 5;
    R.add(this.sun, this.sun.target);
    const winL = new THREE.PointLight("#eaf4ff", 2.0, 5, 1.4); winL.position.set(WX, 1.6, BACK + 0.9); R.add(winL);
    const lampL = new THREE.PointLight("#fff1d6", 1.0, 3.5, 1.5); lampL.position.set(ix, H - 0.9, iz); R.add(lampL);
    R.add(new THREE.HemisphereLight("#fffaf2", "#e0cdb4", 1.75));
  }
  update(t: number) { void t; }
}
