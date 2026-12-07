// Ported from the Lantern Pro engine: templates/lantern-pro/getup-kit/src/cafe.ts
// (c) Thys; engine lineage MIT, see packages/renderer/LICENSE and THIRD_PARTY_NOTICES.md. Do not import from the reference folder at runtime.
// "How to Pay Someone Back": the lunch café, last month (original). A bright little sandwich shop on a sunny day:
// mint-and-cream checker floor, butter-yellow back wall (z BACK) with a chalk menu board (MENU, Pane) and a shelf of
// jars, a counter along x (front face z COUNTER_F, top COUNTER_Y) with a coral front, a pastry case, a register whose
// customer screen (REG, Pane) shows the total, a tip jar, and a phone lying on the counter (CPHONE) for the ending.
// A window on the left wall, two small café tables with chairs in front-left, pendant lamps, a plant.
import * as THREE from "three";
import { rnd } from "../../engine/paintkit";
import { lam, phong, box, cyl, sh, ctex, Pane } from "../../engine/pockyprops";
import { makeHiPhone, Phone } from "./payprops";

export const BACK = -2.6;
export const COUNTER_Y = 1.0, COUNTER_Z = -1.0, COUNTER_F = -0.68;
export const REG: [number, number, number] = [0.55, 1.27, -0.86];          // customer screen centre (faces +z)
export const MENU: [number, number, number] = [-0.4, 2.0, BACK + 0.04];
export const CPHONE: [number, number, number] = [1.25, COUNTER_Y + 0.006, -0.88];
export const CASHIER: [number, number, number] = [0.55, 0, -1.6];

export class Cafe {
  root = new THREE.Group(); sun: THREE.DirectionalLight; reg: Pane; menu: Pane; phone: Phone;
  constructor() {
    const R = this.root, H = 3.0;
    // ---- floor: mint / cream checker ----
    const flT = ctex(512, 512, (g) => { for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { g.fillStyle = (i + j) % 2 ? "#cfe9dc" : "#fbf6ea"; g.fillRect(i * 64, j * 64, 64, 64); } }, [4, 4]);
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), lam({ map: flT })); fl.rotation.x = -Math.PI / 2; fl.position.z = 1.0; fl.receiveShadow = true; R.add(fl);
    // ---- walls ----
    const backM = lam({ color: "#fbe7a8" }), sideM = lam({ color: "#f8d9c6" });
    const back = new THREE.Mesh(new THREE.PlaneGeometry(7, H), backM); back.position.set(0, H / 2, BACK); back.receiveShadow = true; R.add(back);
    // wainscot stripe on the back wall
    R.add(box(7, 0.9, 0.02, lam({ color: "#9ed6c0" }), 0, 0.45, BACK + 0.01));
    const lw = new THREE.Mesh(new THREE.PlaneGeometry(9, H), sideM); lw.rotation.y = Math.PI / 2; lw.position.set(-3.4, H / 2, 1.5); R.add(lw);
    const rw = new THREE.Mesh(new THREE.PlaneGeometry(9, H), sideM); rw.rotation.y = -Math.PI / 2; rw.position.set(3.4, H / 2, 1.5); R.add(rw);
    const fw = new THREE.Mesh(new THREE.PlaneGeometry(7, H), sideM); fw.rotation.y = Math.PI; fw.position.set(0, H / 2, 6); R.add(fw);
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(7, 9), lam({ color: "#fffaf0" })); ceil.rotation.x = Math.PI / 2; ceil.position.set(0, H, 1.5); R.add(ceil);
    // ---- window on the left wall (sunny street) ----
    const winT = ctex(640, 420, (g) => { const gr = g.createLinearGradient(0, 0, 0, 420); gr.addColorStop(0, "#86c2ec"); gr.addColorStop(1, "#e2f2fb"); g.fillStyle = gr; g.fillRect(0, 0, 640, 420);
      g.fillStyle = "#ffffff"; for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(150 + k * 42, 80 - 10 * Math.sin(k * 1.3), 34, 0, 7); g.fill(); }
      g.fillStyle = "#f3a995"; g.fillRect(380, 150, 200, 200); g.fillStyle = "#fbf6ea"; for (let k = 0; k < 3; k++) g.fillRect(400 + k * 60, 180, 40, 50);
      g.fillStyle = "#d9d4ca"; g.fillRect(0, 340, 640, 80); g.fillStyle = "#6aac56"; g.beginPath(); g.arc(120, 260, 90, 0, 7); g.fill(); g.fillStyle = "#7a5a3a"; g.fillRect(112, 300, 16, 60); });
    const win = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.2), new THREE.MeshBasicMaterial({ map: winT, color: new THREE.Color(1.15, 1.15, 1.15) })); win.rotation.y = Math.PI / 2; win.position.set(-3.39, 1.65, 1.2); R.add(win);
    const trim = lam({ color: "#fffaf2" });
    R.add(box(0.06, 0.08, 1.94, trim, -3.37, 2.28, 1.2), box(0.12, 0.08, 1.94, trim, -3.34, 1.02, 1.2), box(0.06, 1.3, 0.06, trim, -3.37, 1.65, 0.24), box(0.06, 1.3, 0.06, trim, -3.37, 1.65, 2.16), box(0.04, 1.2, 0.04, trim, -3.37, 1.65, 1.2));
    // ---- the counter ----
    const top = phong({ color: "#e2bf8e", specular: "#ffffff", shininess: 40 }), front = lam({ color: "#f3a995" }), stripe = lam({ color: "#fbf6ea" });
    R.add(box(4.0, 0.06, 0.66, top, -0.3, COUNTER_Y - 0.03, COUNTER_Z));
    R.add(box(3.9, COUNTER_Y - 0.06, 0.6, front, -0.3, (COUNTER_Y - 0.06) / 2, COUNTER_Z));
    for (let k = 0; k < 7; k++) R.add(box(0.05, COUNTER_Y - 0.2, 0.01, stripe, -2.1 + k * 0.6, (COUNTER_Y - 0.06) / 2, COUNTER_F + 0.005));
    R.add(box(3.9, 0.08, 0.02, lam({ color: "#e8574a" }), -0.3, 0.06, COUNTER_F + 0.006));
    // ---- the register (customer screen faces +z) ----
    const regM = lam({ color: "#fbf6ea" }), regD = lam({ color: "#3a3a46" });
    R.add(box(0.42, 0.14, 0.34, regM, REG[0], COUNTER_Y + 0.07, COUNTER_Z - 0.02));
    R.add(box(0.36, 0.05, 0.2, regD, REG[0], COUNTER_Y + 0.16, COUNTER_Z + 0.02));
    R.add(cyl(0.025, 0.025, 0.12, regD, REG[0], COUNTER_Y + 0.2, REG[2] - 0.04, 8));
    const scr = new THREE.Group(); scr.position.set(...REG); scr.rotation.x = -0.18; R.add(scr);
    scr.add(box(0.3, 0.2, 0.03, regD, 0, 0, -0.018));
    this.reg = new Pane(0.27, 0.17, 540, 1.05, true); this.reg.mesh.position.z = 0.0; scr.add(this.reg.mesh);
    // card reader beside it
    R.add(box(0.09, 0.03, 0.14, regD, REG[0] + 0.32, COUNTER_Y + 0.015, COUNTER_Z + 0.12));
    // ---- pastry case (left on the counter) ----
    const glass = new THREE.MeshBasicMaterial({ color: "#e6f6ff", transparent: true, opacity: 0.22, depthWrite: false });
    R.add(box(0.9, 0.42, 0.5, glass, -1.35, COUNTER_Y + 0.21, COUNTER_Z));
    R.add(box(0.92, 0.03, 0.52, regM, -1.35, COUNTER_Y + 0.43, COUNTER_Z));
    const pc = ["#e8b060", "#f3a995", "#c9b8e8", "#f6e9a8", "#e8b060", "#9ed6c0"];
    for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), lam({ color: pc[i] })); m.scale.set(1.2, 0.7, 1); m.position.set(-1.62 + (i % 3) * 0.27, COUNTER_Y + 0.06 + Math.floor(i / 3) * 0.18, COUNTER_Z + 0.02); sh(m); R.add(m); }
    R.add(box(0.86, 0.01, 0.46, regM, -1.35, COUNTER_Y + 0.2, COUNTER_Z));
    // tip jar + napkins
    R.add(cyl(0.06, 0.06, 0.14, glass, 0.05, COUNTER_Y + 0.07, COUNTER_Z + 0.18, 14));
    R.add(box(0.12, 0.1, 0.08, lam({ color: "#ffffff" }), -0.35, COUNTER_Y + 0.05, COUNTER_Z + 0.18));
    // ---- the phone lying on the counter (ending) ----
    this.phone = makeHiPhone(); this.phone.root.position.set(...CPHONE); this.phone.root.rotation.set(-Math.PI / 2, 0, -0.15); R.add(this.phone.root);
    // ---- back wall: menu board + shelf of jars + coffee machine ----
    this.menu = new Pane(1.6, 0.95, 900, 1.0, false); this.menu.mesh.position.set(...MENU); R.add(this.menu.mesh);
    R.add(box(1.72, 1.07, 0.03, lam({ color: "#c8a878" }), MENU[0], MENU[1], BACK + 0.015));
    this.menu.set("m", (g, W, Hh) => {
      g.fillStyle = "#2f3a36"; g.fillRect(0, 0, W, Hh); g.textAlign = "center"; g.textBaseline = "middle";
      g.fillStyle = "#f6e9a8"; g.font = `700 ${W * 0.075}px Marker Felt, Chalkboard SE, Comic Sans MS, sans-serif`; g.fillText("LUNCH", W / 2, Hh * 0.15);
      const rows: [string, string][] = [["Sandwich + drink", "$12"], ["Soup of the day", "$7"], ["Big salad", "$10"], ["Cookie", "$3"]];
      rows.forEach(([a, b], i) => { const y = Hh * (0.34 + i * 0.17); g.fillStyle = "#fbf6ea"; g.font = `600 ${W * 0.05}px Marker Felt, Chalkboard SE, sans-serif`; g.textAlign = "left"; g.fillText(a, W * 0.08, y); g.textAlign = "right"; g.fillStyle = i === 0 ? "#f3a995" : "#fbf6ea"; g.fillText(b, W * 0.92, y); });
    });
    const shelfY = 1.55, sx = 1.75;
    R.add(box(1.4, 0.04, 0.24, lam({ color: "#e2bf8e" }), sx, shelfY, BACK + 0.12), box(1.4, 0.04, 0.24, lam({ color: "#e2bf8e" }), sx, shelfY + 0.45, BACK + 0.12));
    for (let i = 0; i < 10; i++) { const r = 0.05 + 0.02 * rnd(i, 1), hh = 0.12 + 0.1 * rnd(i, 2); R.add(cyl(r, r, hh, lam({ color: ["#f3a995", "#9ed6c0", "#f6e9a8", "#c9b8e8", "#a9c8ec"][i % 5] }), sx - 0.55 + (i % 5) * 0.27, shelfY + 0.02 + hh / 2 + Math.floor(i / 5) * 0.45, BACK + 0.12, 12)); }
    R.add(box(0.5, 0.55, 0.4, phong({ color: "#d8dce4", specular: "#ffffff", shininess: 90 }), 1.7, COUNTER_Y + 0.0, BACK + 0.35));
    R.add(box(1.2, COUNTER_Y - 0.1, 0.5, lam({ color: "#fbf6ea" }), 1.7, (COUNTER_Y - 0.1) / 2, BACK + 0.3));
    // ---- café tables + chairs (front left) ----
    const tblM = lam({ color: "#fbf6ea" }), legM = lam({ color: "#3a3a46" }), chairM = lam({ color: "#9ed6c0" });
    for (const [tx, tz] of [[-2.35, 0.9], [-2.2, 2.7]] as [number, number][]) {
      R.add(cyl(0.38, 0.38, 0.04, tblM, tx, 0.74, tz, 24), cyl(0.03, 0.03, 0.72, legM, tx, 0.37, tz, 8), cyl(0.2, 0.2, 0.02, legM, tx, 0.01, tz, 16));
      for (const dz of [-0.6, 0.6]) { const cz = tz + dz; R.add(box(0.4, 0.05, 0.4, chairM, tx, 0.46, cz), box(0.4, 0.45, 0.04, chairM, tx, 0.7, cz + Math.sign(dz) * 0.18)); for (const [dx, dd] of [[-0.17, -0.17], [0.17, -0.17], [-0.17, 0.17], [0.17, 0.17]]) R.add(box(0.03, 0.45, 0.03, legM, tx + dx, 0.22, cz + dd)); }
      R.add(cyl(0.04, 0.03, 0.1, lam({ color: "#f3a995" }), tx + 0.1, 0.81, tz, 10));
    }
    // plant by the right wall
    R.add(cyl(0.18, 0.14, 0.4, lam({ color: "#f3a995" }), 2.9, 0.2, 0.3, 14));
    for (let k = 0; k < 7; k++) { const lf = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), lam({ color: k % 2 ? "#6aac56" : "#7ab860" })); lf.scale.set(0.6, 2.0, 0.6); lf.position.set(2.9 + 0.13 * Math.cos(k), 0.7 + 0.06 * (k % 3), 0.3 + 0.13 * Math.sin(k)); lf.rotation.set(0.4 * Math.sin(k), 0, 0.4 * Math.cos(k)); R.add(lf); }
    // pendant lamps over the counter
    for (const x of [-1.4, 0.0, 1.4]) { R.add(cyl(0.008, 0.008, 0.8, legM, x, H - 0.4, COUNTER_Z + 0.1, 6)); const sh0 = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.2, 20, 1, true), lam({ color: "#f4c95d", side: THREE.DoubleSide })); sh0.position.set(x, H - 0.86, COUNTER_Z + 0.1); R.add(sh0); const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, 1.3, 1.1) })); bulb.position.set(x, H - 0.94, COUNTER_Z + 0.1); R.add(bulb); }
    // ---- light: sunny day through the window + warm fill ----
    this.sun = new THREE.DirectionalLight("#fff3e2", 1.3); this.sun.position.set(-4, 6, 5); this.sun.target.position.set(0, 0.8, -1);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); const sc = this.sun.shadow.camera as THREE.OrthographicCamera; sc.left = -6; sc.right = 6; sc.top = 6; sc.bottom = -6; sc.near = 0.5; sc.far = 22; this.sun.shadow.bias = -0.0005; this.sun.shadow.radius = 5;
    R.add(this.sun, this.sun.target);
    for (const x of [-1.4, 0.0, 1.4]) { const p = new THREE.PointLight("#fff0d6", 1.2, 4, 1.5); p.position.set(x, H - 1.0, COUNTER_Z + 0.2); R.add(p); }
    R.add(new THREE.HemisphereLight("#fffaf2", "#e0cdb4", 1.7));
  }
  update(t: number) { void t; }
}
