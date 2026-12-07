// Ported from the Lantern Pro engine: templates/lantern-pro/pocky-kit/rooms.ts
// (c) Thys; engine lineage MIT, see packages/renderer/LICENSE and THIRD_PARTY_NOTICES.md. Do not import from the reference folder at runtime.
// Red Bull Stratos short: three interiors (original).
//  Control: a dark mission-control room; a big screen wall showing the live feed (big), tiered rows of desks with two
//    glowing monitors each, chairs, cool blue ambience and warm desk lamps. Ceiling 3.6 m.
//  Living: a modern living room at night; a TV on a low console (tv), a sofa facing it, a coffee table with a laptop
//    (lap), floor lamp, rug, bookshelf, plant, a dark window with city lights. Ceiling 2.7 m. setDress("friends"|"couple").
//  News: a TV newsroom; an anchor desk, a big backdrop screen (back), a wall of nine smaller screens in nine languages
//    (wall), studio lights on a rig, two pedestal cameras, a glossy floor. Ceiling 4.2 m (open rig).
import * as THREE from "three";
import { rnd, planks } from "../../engine/paintkit";
import { lam, phong, box, cyl, sh, ctex, Screen, brandTex } from "../../engine/props6";

const glowMat = (c: string, k = 1.6) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) });

export const CTRL_SCREEN: [number, number, number] = [0, 1.75, -5.9];
export const DESKS = [{ z: -3.4, y: 0 }, { z: -1.6, y: 0.3 }, { z: 0.2, y: 0.6 }];  // desk rows (floor tier height y)
export const DESK_XS = [-3.3, -1.1, 1.1, 3.3];
export class Control {
  root = new THREE.Group(); sun: THREE.DirectionalLight; big: Screen; mons: Screen[] = [];
  constructor() {
    const R = this.root;
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), lam({ color: "#2a2e3a" })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; R.add(floor);
    const wall = lam({ color: "#3a4052" });
    const back = new THREE.Mesh(new THREE.PlaneGeometry(14, 3.6), wall); back.position.set(0, 1.8, -6.1); R.add(back);
    for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(14, 3.6), wall); w.rotation.y = -s * Math.PI / 2; w.position.set(s * 6.5, 1.8, 0); R.add(w); }
    const front = new THREE.Mesh(new THREE.PlaneGeometry(14, 3.6), wall); front.rotation.y = Math.PI; front.position.set(0, 1.8, 6); R.add(front);
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), lam({ color: "#22252e" })); ceil.rotation.x = Math.PI / 2; ceil.position.y = 3.6; R.add(ceil);
    for (let i = 0; i < 4; i++) { const l = new THREE.Mesh(new THREE.PlaneGeometry(10, 0.08), glowMat("#6ab8ff", 1.4)); l.rotation.x = Math.PI / 2; l.position.set(0, 3.59, -4 + i * 2.6); R.add(l); }
    // the big screen wall: the live feed in the middle, telemetry either side
    R.add(box(9.4, 3.0, 0.1, lam({ color: "#14161c" }), 0, 2.0, -6.0));
    this.big = new Screen(4.8, 2.5, 1024, 1.25); this.big.mesh.position.set(...CTRL_SCREEN); R.add(this.big.mesh);
    for (const s of [-1, 1]) for (let k = 0; k < 2; k++) { const sc = new Screen(1.9, 1.35, 400, 1.2); sc.mesh.position.set(s * 3.65, 2.75 - k * 1.45, -5.92); R.add(sc.mesh); sc.set({ kind: "tele", seed: k * 2 + (s > 0 ? 1 : 0), t: 0 }); this.mons.push(sc); }
    // tiered desk rows with monitors and chairs
    const deskM = lam({ color: "#5a5e6a" }), chairM = phong({ color: "#2a2c34", specular: "#6a6a78", shininess: 30 });
    DESKS.forEach((row, ri) => {
      if (row.y > 0) R.add(box(13, row.y, 2.0, lam({ color: "#30343e" }), 0, row.y / 2, row.z + 0.45));
      R.add(box(10, 0.06, 0.8, deskM, 0, row.y + 0.76, row.z), box(10, 0.7, 0.06, lam({ color: "#3a3e4a" }), 0, row.y + 0.38, row.z + 0.37));
      DESK_XS.forEach((x, xi) => { for (const dx of [0]) { R.add(box(0.62, 0.4, 0.04, lam({ color: "#14161c" }), x + dx, row.y + 1.06, row.z - 0.25)); const m = new Screen(0.56, 0.34, 256, 1.2); m.mesh.position.set(x + dx, row.y + 1.06, row.z - 0.227); R.add(m.mesh); m.set({ kind: "tele", seed: ri * 8 + xi * 2 + (dx > 0 ? 1 : 0), t: 0 }); this.mons.push(m); }
        R.add(box(0.5, 0.08, 0.5, chairM, x, row.y + 0.48, row.z + 0.75), box(0.5, 0.6, 0.07, chairM, x, row.y + 0.85, row.z + 1.0), cyl(0.03, 0.03, 0.42, lam({ color: "#8a8e98" }), x, row.y + 0.22, row.z + 0.75, 8));
        const lampL = new THREE.PointLight("#ffc880", 1.3, 2.2, 1.6); lampL.position.set(x + 0.6, row.y + 1.15, row.z); R.add(lampL);
        R.add(cyl(0.012, 0.012, 0.4, lam({ color: "#2a2c34" }), x + 0.6, row.y + 0.98, row.z - 0.1, 6)); const sh2 = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.1, 12, 1, true), glowMat("#ffd8a0", 1.2)); sh2.position.set(x + 0.6, row.y + 1.2, row.z - 0.1); R.add(sh2); });
    });
    const bb = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.53), lam({ map: brandTex("STRATOS"), transparent: true })); bb.position.set(0, 3.27, -5.92); R.add(bb);
    // light: cool overhead key + screen glow
    this.sun = new THREE.DirectionalLight("#c8d8ff", 0.9); this.sun.position.set(2, 6, 5); this.sun.target.position.set(0, 1, -2);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); const sc = this.sun.shadow.camera as THREE.OrthographicCamera; sc.left = -8; sc.right = 8; sc.top = 8; sc.bottom = -8; sc.near = 0.5; sc.far = 30; this.sun.shadow.bias = -0.0005; this.sun.shadow.radius = 4;
    R.add(this.sun, this.sun.target);
    const scrL = new THREE.PointLight("#8ab8ff", 9, 10, 1.3); scrL.position.set(0, 2.0, -4.6); R.add(scrL);
    R.add(new THREE.HemisphereLight("#6a7aa8", "#2a2a38", 1.4));
  }
  update(t: number) { this.mons.forEach((m, i) => { if (i % 3 === 0) m.set({ kind: "tele", seed: i, t: Math.floor(t * 4) / 4 }); }); }
}

export const TV: [number, number, number] = [0, 1.25, -3.3];     // TV centre (screen faces +z)
export const SOFA_Z = 0.9;                                     // sofa seat front; sitters sit at z ~ 1.2 facing -z
export const COFFEE: [number, number, number] = [0, 0.42, -0.6];  // coffee table top
export class Living {
  root = new THREE.Group(); sun: THREE.DirectionalLight; tv: Screen; lap: Screen; lapRoot = new THREE.Group();
  constructor() {
    const R = this.root;
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), lam({ map: planks(5, "#a87a52", false, [3, 3]) })); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; R.add(fl);
    const rugT = ctex(256, 256, (g) => { g.fillStyle = "#c8b8a0"; g.fillRect(0, 0, 256, 256); g.strokeStyle = "#8a5a4a"; g.lineWidth = 10; g.strokeRect(14, 14, 228, 228); g.strokeStyle = "#5a7a8a"; g.lineWidth = 4; g.strokeRect(34, 34, 188, 188); for (let i = 0; i < 300; i++) { g.fillStyle = "rgba(0,0,0,0.05)"; g.fillRect(256 * rnd(i, 1), 256 * rnd(i, 2), 3, 3); } });
    const rug = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2.6), lam({ map: rugT })); rug.rotation.x = -Math.PI / 2; rug.position.set(0, 0.01, -0.6); rug.receiveShadow = true; R.add(rug);
    const wallM = lam({ color: "#d8c8b0" }), accent = lam({ color: "#4a5a6a" });
    const back = new THREE.Mesh(new THREE.PlaneGeometry(10, 2.7), accent); back.position.set(0, 1.35, -3.8); R.add(back);
    for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(10, 2.7), wallM); w.rotation.y = -s * Math.PI / 2; w.position.set(s * 4, 1.35, 0.6); R.add(w); }
    const front = new THREE.Mesh(new THREE.PlaneGeometry(10, 2.7), wallM); front.rotation.y = Math.PI; front.position.set(0, 1.35, 4.2); R.add(front);
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), lam({ color: "#ece6dc" })); ceil.rotation.x = Math.PI / 2; ceil.position.y = 2.7; R.add(ceil);
    // TV on a console
    R.add(box(2.6, 0.5, 0.45, lam({ color: "#5a3a2a" }), 0, 0.25, -3.5), box(1.9, 1.1, 0.06, lam({ color: "#14161c" }), TV[0], TV[1], TV[2] - 0.04));
    this.tv = new Screen(1.8, 1.0, 800, 1.3); this.tv.mesh.position.set(...TV); R.add(this.tv.mesh);
    for (let i = 0; i < 4; i++) R.add(box(0.14, 0.2 + 0.08 * (i % 2), 0.14, lam({ color: ["#c8a050", "#3a6a8a", "#8a3a3a", "#e8e4dc"][i] }), -1.1 + i * 0.12 + (i > 1 ? 1.9 : 0), 0.6, -3.45));
    // sofa
    const fab = lam({ color: "#7a8aa8" });
    R.add(box(2.6, 0.42, 0.9, fab, 0, 0.21, SOFA_Z + 0.45), box(2.6, 0.62, 0.22, fab, 0, 0.62, SOFA_Z + 0.9), box(0.22, 0.6, 0.9, fab, -1.4, 0.3, SOFA_Z + 0.45), box(0.22, 0.6, 0.9, fab, 1.4, 0.3, SOFA_Z + 0.45));
    for (const x of [-0.65, 0.65]) R.add(box(1.25, 0.12, 0.8, lam({ color: "#8a9ab8" }), x, 0.48, SOFA_Z + 0.42));
    R.add(box(0.4, 0.34, 0.12, lam({ color: "#e8b040" }), -1.05, 0.68, SOFA_Z + 0.72), box(0.4, 0.34, 0.12, lam({ color: "#c84a4a" }), 1.05, 0.68, SOFA_Z + 0.72));
    // coffee table + laptop + snacks + can
    R.add(box(1.4, 0.06, 0.7, lam({ color: "#6a4a32" }), COFFEE[0], COFFEE[1] - 0.03, COFFEE[2])); for (const [dx, dz] of [[-0.62, -0.28], [0.62, -0.28], [-0.62, 0.28], [0.62, 0.28]]) R.add(box(0.05, COFFEE[1] - 0.06, 0.05, lam({ color: "#4a3222" }), dx, (COFFEE[1] - 0.06) / 2, COFFEE[2] + dz));
    const lp = this.lapRoot; lp.position.set(COFFEE[0] + 0.15, COFFEE[1], COFFEE[2] - 0.05); R.add(lp);
    const alu = phong({ color: "#b8bec8", specular: "#ffffff", shininess: 80 });
    lp.add(box(0.36, 0.018, 0.25, alu, 0, 0.009, 0)); const lid = new THREE.Group(); lid.position.set(0, 0.018, -0.12); lid.rotation.x = -0.3; lp.add(lid); lid.add(box(0.36, 0.24, 0.01, alu, 0, 0.12, -0.006));
    this.lap = new Screen(0.33, 0.21, 512, 1.3); this.lap.mesh.position.set(0, 0.12, 0.001); lid.add(this.lap.mesh); lp.rotation.y = Math.PI; // screen faces the sofa (+z)
    const bowl = cyl(0.14, 0.09, 0.08, lam({ color: "#e8e4dc" }), -0.4, COFFEE[1] + 0.04, COFFEE[2] + 0.1, 16); R.add(bowl); for (let i = 0; i < 9; i++) { const p = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 5), lam({ color: "#f4e8c8" })); p.position.set(-0.4 + 0.08 * Math.cos(i * 2.1), COFFEE[1] + 0.09, COFFEE[2] + 0.1 + 0.08 * Math.sin(i * 2.1)); R.add(p); }
    // floor lamp, bookshelf, plant, window
    R.add(cyl(0.015, 0.015, 1.6, lam({ color: "#2a2c34" }), 1.9, 0.8, 0.4, 8)); const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 0.3, 16, 1, true), glowMat("#ffd8a0", 1.25)); shade.position.set(1.9, 1.65, 0.4); R.add(shade);
    const lampL = new THREE.PointLight("#ffc880", 5, 6, 1.4); lampL.position.set(1.9, 1.6, 0.4); lampL.castShadow = true; R.add(lampL);
    const shelf = lam({ color: "#6a4a32" }); R.add(box(1.2, 2.0, 0.35, shelf, -3.0, 1.0, -3.55)); for (let s = 0; s < 4; s++) for (let k = 0; k < 7; k++) R.add(box(0.1, 0.3, 0.24, lam({ color: ["#c84a4a", "#3a6a8a", "#e8b040", "#4a8a5a", "#8a5ac8"][(s + k) % 5] }), -3.45 + k * 0.14, 0.3 + s * 0.48, -3.5));
    R.add(cyl(0.2, 0.16, 0.4, lam({ color: "#e8e4dc" }), 3.2, 0.2, -3.2, 14)); for (let k = 0; k < 8; k++) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), lam({ color: k % 2 ? "#3a7a3a" : "#4a8a42" })); l.scale.set(0.5, 1.4, 0.5); l.position.set(3.2 + 0.25 * Math.sin(k * 2.3), 0.75 + 0.12 * k, -3.2 + 0.25 * Math.cos(k * 2.3)); l.rotation.z = 0.4 * Math.sin(k); sh(l); R.add(l); }
    const nightT = ctex(512, 320, (g) => { const gr = g.createLinearGradient(0, 0, 0, 320); gr.addColorStop(0, "#0e1830"); gr.addColorStop(1, "#2a3458"); g.fillStyle = gr; g.fillRect(0, 0, 512, 320); for (let i = 0; i < 14; i++) { const x = i * 38, h = 80 + 140 * rnd(i, 1); g.fillStyle = "#141a30"; g.fillRect(x, 320 - h, 34, h); g.fillStyle = "rgba(255,210,120,0.8)"; for (let k = 0; k < 10; k++) if (rnd(i * 10 + k, 2) > 0.5) g.fillRect(x + 6 + (k % 3) * 9, 330 - h + Math.floor(k / 3) * 18, 5, 7); } });
    const win = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.3), new THREE.MeshBasicMaterial({ map: nightT })); win.rotation.y = -Math.PI / 2; win.position.set(3.98, 1.5, 0.8); R.add(win);
    R.add(box(0.06, 1.42, 0.08, lam({ color: "#f4f2ec" }), 3.95, 1.5, 0.08), box(0.06, 1.42, 0.08, lam({ color: "#f4f2ec" }), 3.95, 1.5, 1.52), box(0.06, 0.08, 1.52, lam({ color: "#f4f2ec" }), 3.95, 2.2, 0.8), box(0.06, 0.08, 1.52, lam({ color: "#f4f2ec" }), 3.95, 0.8, 0.8));
    // light: TV glow + lamp + soft key
    this.sun = new THREE.DirectionalLight("#ffe8cc", 0.7); this.sun.position.set(-2, 4, 4); this.sun.target.position.set(0, 0.6, 0);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); const sc = this.sun.shadow.camera as THREE.OrthographicCamera; sc.left = -5; sc.right = 5; sc.top = 5; sc.bottom = -5; sc.near = 0.5; sc.far = 20; this.sun.shadow.bias = -0.0005; this.sun.shadow.radius = 4;
    R.add(this.sun, this.sun.target);
    const tvL = new THREE.PointLight("#a8c8ff", 5, 6, 1.4); tvL.position.set(0, 1.2, -2.6); R.add(tvL);
    R.add(new THREE.HemisphereLight("#d8c8e8", "#5a4a3a", 1.25));
  }
  update(t: number) { void t; }
}

export const ANCHOR: [number, number, number] = [0, 0, -1.4];     // anchor stands behind the desk (desk top 1.05)
export class News {
  root = new THREE.Group(); sun: THREE.DirectionalLight; back: Screen; wall: Screen[] = [];
  constructor() {
    const R = this.root;
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(20, 16), phong({ color: "#1a1e2a", specular: "#5a6a8a", shininess: 60 })); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; R.add(fl);
    const bk = new THREE.Mesh(new THREE.PlaneGeometry(20, 4.2), lam({ color: "#1e2a4a" })); bk.position.set(0, 2.1, -4.6); R.add(bk);
    for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(16, 4.2), lam({ color: "#1a2238" })); w.rotation.y = -s * Math.PI / 2; w.position.set(s * 9, 2.1, 1); R.add(w); }
    const front = new THREE.Mesh(new THREE.PlaneGeometry(20, 4.2), lam({ color: "#1a2238" })); front.rotation.y = Math.PI; front.position.set(0, 2.1, 8); R.add(front);
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(20, 16), lam({ color: "#14161e" })); ceil.rotation.x = Math.PI / 2; ceil.position.set(0, 4.2, 1); R.add(ceil);
    // backdrop screen behind the anchor
    this.back = new Screen(4.6, 2.6, 1024, 1.25); this.back.mesh.position.set(0, 2.15, -4.5); R.add(this.back.mesh);
    // the wall of nine screens, to the right, angled toward the room
    const wallG = new THREE.Group(); wallG.position.set(5.6, 0, -3.2); wallG.rotation.y = -0.55; R.add(wallG);
    wallG.add(box(5.0, 3.2, 0.12, lam({ color: "#0e1016" }), 0, 2.05, -0.08));
    for (let i = 0; i < 9; i++) { const sc = new Screen(1.5, 0.9, 400, 1.25); sc.mesh.position.set(-1.6 + (i % 3) * 1.6, 3.05 - Math.floor(i / 3) * 1.0, 0); wallG.add(sc.mesh); sc.set({ kind: "news", lang: i }); this.wall.push(sc); }
    // the anchor desk: curved front with a glowing stripe and the show name
    const deskM = phong({ color: "#e8ecf4", specular: "#ffffff", shininess: 80 });
    const front2 = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 1.05, 32, 1, true, -0.55, 1.1), deskM); front2.position.set(0, 0.525, -3.0); sh(front2); R.add(front2);
    const top = new THREE.Mesh(new THREE.RingGeometry(1.7, 2.45, 32, 1, -Math.PI / 2 - 0.55, 1.1), phong({ color: "#2a3a5a", specular: "#ffffff", shininess: 90, side: THREE.DoubleSide })); top.rotation.x = -Math.PI / 2; top.position.set(0, 1.05, -3.0); R.add(top);   // pocky short: a ring top, so the anchor stands behind its back edge
    const stripe = new THREE.Mesh(new THREE.CylinderGeometry(2.41, 2.41, 0.08, 32, 1, true, -0.55, 1.1), glowMat("#3ac8ff", 1.6)); stripe.position.set(0, 0.85, -3.0); R.add(stripe);
    const nameT = ctex(512, 96, (g) => { g.fillStyle = "#fff"; g.font = "900 64px Helvetica, Arial, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("WORLD NEWS", 256, 52); });
    const name = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.26), new THREE.MeshBasicMaterial({ map: nameT, transparent: true, color: new THREE.Color(0.2, 0.25, 0.4) })); name.position.set(0, 0.5, -0.57); R.add(name);
    // studio rig: lights on a truss, cameras on pedestals
    const truss = lam({ color: "#5a5e6a" }); R.add(box(16, 0.2, 0.2, truss, 0, 4.0, 2.5), box(16, 0.2, 0.2, truss, 0, 4.0, -2.5));
    for (let i = 0; i < 6; i++) { const x = -6 + i * 2.4; const can = cyl(0.18, 0.24, 0.4, lam({ color: "#2a2c34" }), x, 3.7, 2.5, 12); can.rotation.x = 0.6; R.add(can); const lens = new THREE.Mesh(new THREE.CircleGeometry(0.17, 14), glowMat("#fff4e0", 2)); lens.position.set(x, 3.58, 2.32); lens.rotation.x = -2.2; R.add(lens); }
    for (const [x, z, ry] of [[-2.6, 5.2, 0.3], [2.8, 5.6, -0.25]] as const) { const cam = new THREE.Group(); cam.position.set(x, 0, z); cam.rotation.y = ry; R.add(cam);
      cam.add(cyl(0.08, 0.08, 1.2, lam({ color: "#3a3e48" }), 0, 0.6, 0, 10), cyl(0.5, 0.5, 0.12, lam({ color: "#2a2c34" }), 0, 0.06, 0, 16), box(0.36, 0.4, 0.8, lam({ color: "#24262e" }), 0, 1.4, 0), box(0.5, 0.36, 0.04, lam({ color: "#14161c" }), 0, 1.42, 0.42));
      const tally = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), glowMat("#ff3a2a", 2)); tally.position.set(0, 1.66, -0.3); cam.add(tally); }
    // light
    this.sun = new THREE.DirectionalLight("#fff4ec", 1.5); this.sun.position.set(-3, 6, 6); this.sun.target.position.set(0, 1, -1);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); const sc = this.sun.shadow.camera as THREE.OrthographicCamera; sc.left = -8; sc.right = 8; sc.top = 8; sc.bottom = -8; sc.near = 0.5; sc.far = 30; this.sun.shadow.bias = -0.0005; this.sun.shadow.radius = 4;
    R.add(this.sun, this.sun.target);
    const rim = new THREE.PointLight("#6ab8ff", 6, 8, 1.4); rim.position.set(0, 2.4, -3.6); R.add(rim);
    R.add(new THREE.HemisphereLight("#9ab0d8", "#2a2a3a", 1.4));
  }
  update(t: number) { void t; }
}
