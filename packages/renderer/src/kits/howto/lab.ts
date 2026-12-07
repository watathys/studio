// Ported from the Lantern Pro engine: templates/lantern-pro/getup-kit/src/lab.ts
// (c) Thys; engine lineage MIT, see packages/renderer/LICENSE and THIRD_PARTY_NOTICES.md. Do not import from the reference folder at runtime.
// "How to Text Someone Back" (How to Human #4): the professor's bright lab classroom (original), for the lesson beat.
// Pale blue walls (back wall z BACK), a light tiled floor, a big wall whiteboard (BOARD_C, a self-lit Pane, portrait
// 1.0 x 1.3 so it reads in the portrait frame) in an aluminium frame with a marker tray. Left: a lab bench with coloured
// beakers, a flask and a microscope; right: shelves of jars; an atom poster; a window; a pendant light.
import * as THREE from "three";
import { rnd } from "../../engine/paintkit";
import { lam, phong, box, cyl, sh, ctex, Pane } from "../../engine/pockyprops";

export const BACK = -2.4;
export const BOARD_W = 1.0, BOARD_H = 1.3;
export const BOARD_C: [number, number, number] = [0.4, 1.5, BACK + 0.03];

export class Lab {
  root = new THREE.Group(); sun: THREE.DirectionalLight; board: Pane;
  constructor() {
    const R = this.root, H = 2.85;
    const floorT = ctex(512, 512, (g) => { g.fillStyle = "#eef0f2"; g.fillRect(0, 0, 512, 512); g.strokeStyle = "#d8dce2"; g.lineWidth = 4; for (let k = 0; k <= 8; k++) { g.beginPath(); g.moveTo(k * 64, 0); g.lineTo(k * 64, 512); g.stroke(); g.beginPath(); g.moveTo(0, k * 64); g.lineTo(512, k * 64); g.stroke(); } }, [6, 6]);
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), lam({ map: floorT })); fl.rotation.x = -Math.PI / 2; fl.position.z = 1; fl.receiveShadow = true; R.add(fl);
    const backM = lam({ color: "#e2eef8" }), sideM = lam({ color: "#f4ead8" }), trim = lam({ color: "#fbf7f0" });
    const back = new THREE.Mesh(new THREE.PlaneGeometry(7, H), backM); back.position.set(0, H / 2, BACK); back.receiveShadow = true; R.add(back);
    for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(8, H), sideM); w.rotation.y = -s * Math.PI / 2; w.position.set(s * 3.2, H / 2, 1.6); w.receiveShadow = true; R.add(w); }
    const front = new THREE.Mesh(new THREE.PlaneGeometry(7, H), sideM); front.rotation.y = Math.PI; front.position.set(0, H / 2, 5.6); R.add(front);
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(7, 8.2), lam({ color: "#fbf8f2" })); ceil.rotation.x = Math.PI / 2; ceil.position.set(0, H, 1.6); R.add(ceil);
    R.add(box(6.4, 0.1, 0.03, trim, 0, 0.05, BACK + 0.015));
    // ---- the whiteboard ----
    const [bx, by] = BOARD_C, al = phong({ color: "#c8ccd4", specular: "#ffffff", shininess: 60 });
    R.add(box(BOARD_W + 0.08, BOARD_H + 0.08, 0.03, al, bx, by, BACK + 0.012));
    this.board = new Pane(BOARD_W, BOARD_H, 800, 1.0, true); this.board.mesh.position.set(bx, by, BACK + 0.03); R.add(this.board.mesh);
    R.add(box(BOARD_W * 0.8, 0.03, 0.07, al, bx, by - BOARD_H / 2 - 0.05, BACK + 0.05));
    for (const [dx, c] of [[-0.25, "#e8574a"], [-0.12, "#3d8fe0"], [0.02, "#241726"]] as [number, string][]) { const m = cyl(0.011, 0.011, 0.12, lam({ color: c }), bx + dx, by - BOARD_H / 2 - 0.025, BACK + 0.06, 8); m.rotation.z = Math.PI / 2; R.add(m); }
    // ---- atom poster (left of the board) ----
    { const t = ctex(300, 400, (g) => { g.fillStyle = "#fdf8ee"; g.fillRect(0, 0, 300, 400); g.strokeStyle = "#3d8fe0"; g.lineWidth = 8; for (let k = 0; k < 3; k++) { g.save(); g.translate(150, 190); g.rotate(k * Math.PI / 3); g.beginPath(); g.ellipse(0, 0, 115, 40, 0, 0, 7); g.stroke(); g.restore(); }
        g.fillStyle = "#e8574a"; g.beginPath(); g.arc(150, 190, 24, 0, 7); g.fill(); g.fillStyle = "#f4c95d"; for (const [x, y] of [[265, 190], [92, 290], [92, 90]]) { g.beginPath(); g.arc(x, y, 12, 0, 7); g.fill(); }
        g.fillStyle = "#9a90a0"; g.fillRect(60, 340, 180, 14); });
      R.add(box(0.5, 0.66, 0.02, lam({ color: "#f8f3ea" }), -1.35, 1.65, BACK + 0.012)); const m = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 0.6), lam({ map: t })); m.position.set(-1.35, 1.65, BACK + 0.024); R.add(m); }
    // ---- window (right) ----
    { const winT = ctex(400, 420, (g) => { const gr = g.createLinearGradient(0, 0, 0, 420); gr.addColorStop(0, "#86c2ec"); gr.addColorStop(1, "#e2f2fb"); g.fillStyle = gr; g.fillRect(0, 0, 400, 420);
        g.fillStyle = "#ffffff"; for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(90 + k * 40, 90 - 10 * Math.sin(k * 1.4), 32, 0, 7); g.fill(); } g.fillStyle = "#a8d48a"; g.fillRect(0, 320, 400, 100); g.fillStyle = "#6aac56"; g.beginPath(); g.arc(300, 280, 80, 0, 7); g.fill(); });
      const win = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.95), new THREE.MeshBasicMaterial({ map: winT, color: new THREE.Color(1.12, 1.12, 1.12) })); win.position.set(1.75, 1.7, BACK + 0.01); R.add(win);
      R.add(box(1.02, 0.06, 0.06, trim, 1.75, 2.2, BACK + 0.03), box(1.06, 0.06, 0.12, trim, 1.75, 1.2, BACK + 0.05), box(0.05, 1.0, 0.05, trim, 1.3, 1.7, BACK + 0.03), box(0.05, 1.0, 0.05, trim, 2.2, 1.7, BACK + 0.03), box(0.04, 0.95, 0.04, trim, 1.75, 1.7, BACK + 0.03)); }
    // ---- lab bench (left) with beakers, a flask and a microscope ----
    const bench = lam({ color: "#9ed6c0" }), top = lam({ color: "#3a4a5a" }), BY = 0.92, BXc = -1.9, BZ = -1.7;
    R.add(box(1.5, BY - 0.04, 0.7, bench, BXc, (BY - 0.04) / 2, BZ), box(1.56, 0.04, 0.74, top, BXc, BY - 0.02, BZ));
    const glass = new THREE.MeshPhongMaterial({ color: "#e8f4ff", transparent: true, opacity: 0.45, shininess: 90, specular: "#ffffff" });
    for (const [x, z, r, h, c] of [[-2.4, -1.75, 0.06, 0.18, "#e8574a"], [-2.2, -1.55, 0.05, 0.24, "#5ac46a"], [-2.0, -1.8, 0.07, 0.15, "#3d8fe0"], [-1.45, -1.6, 0.05, 0.2, "#f4c95d"]] as [number, number, number, number, string][]) {
      R.add(cyl(r, r, h, glass, x, BY + h / 2, z, 16)); R.add(cyl(r * 0.9, r * 0.9, h * 0.6, lam({ color: c, emissive: new THREE.Color(c).multiplyScalar(0.15) }), x, BY + h * 0.3, z, 16)); }
    { const fk = new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 12), glass); fk.position.set(-1.75, BY + 0.1, -1.85); R.add(fk); const liq = new THREE.Mesh(new THREE.SphereGeometry(0.085, 16, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), lam({ color: "#c070e0" })); liq.position.set(-1.75, BY + 0.1, -1.85); R.add(liq); R.add(cyl(0.025, 0.025, 0.14, glass, -1.75, BY + 0.24, -1.85, 10)); }
    { const mc = lam({ color: "#f6f6f2" }), mk = lam({ color: "#2a2a34" }); R.add(box(0.16, 0.03, 0.2, mc, -2.65, BY + 0.015, -1.62), box(0.04, 0.28, 0.04, mc, -2.65, BY + 0.16, -1.7)); const tube = cyl(0.025, 0.025, 0.2, mk, -2.65, BY + 0.3, -1.64, 10); tube.rotation.x = -0.5; R.add(tube); R.add(box(0.12, 0.015, 0.12, mk, -2.65, BY + 0.1, -1.6)); }
    // ---- shelves of jars (right wall side) ----
    const shM = lam({ color: "#fbf6ea" }), shX = 2.75, shZ = -1.2;
    for (const y of [0.9, 1.35, 1.8]) { R.add(box(0.36, 0.035, 1.1, shM, shX, y, shZ)); for (let k = 0; k < 4; k++) { const c = ["#f4c95d", "#9ed6c0", "#f3a995", "#c9b8e8", "#a9c8ec"][(k + Math.round(y * 3)) % 5]; R.add(cyl(0.06, 0.06, 0.14 + 0.06 * rnd(k, y * 7), lam({ color: c }), shX, y + 0.1, shZ - 0.4 + k * 0.26, 12)); } }
    R.add(box(0.04, 1.4, 1.1, shM, shX + 0.18, 1.3, shZ));
    // a desk in front-right with a stack of papers and a mug (fills the foreground of the wide)
    R.add(box(1.1, 0.04, 0.6, lam({ color: "#e8c89a" }), 1.75, 0.74, -0.9)); for (const [dx, dz] of [[-0.5, -0.26], [0.5, -0.26], [-0.5, 0.26], [0.5, 0.26]]) R.add(box(0.04, 0.72, 0.04, lam({ color: "#c8a878" }), 1.75 + dx, 0.36, -0.9 + dz));
    for (let k = 0; k < 5; k++) R.add(box(0.21, 0.006, 0.29, lam({ color: "#fdfcf8" }), 1.55 + 0.004 * k, 0.765 + 0.007 * k, -0.95, 0.1 * k));
    R.add(cyl(0.045, 0.04, 0.1, lam({ color: "#e8574a" }), 1.95, 0.81, -0.8, 12));
    // pendant
    R.add(cyl(0.006, 0.006, 0.5, lam({ color: "#7a6a6a" }), 0.2, H - 0.25, -1.2, 6));
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.18, 24, 1, true), lam({ color: "#f4c95d", side: THREE.DoubleSide })); shade.position.set(0.2, H - 0.58, -1.2); sh(shade); R.add(shade);
    // ---- light ----
    this.sun = new THREE.DirectionalLight("#fff3e2", 1.3); this.sun.position.set(-3.5, 5.5, 5); this.sun.target.position.set(0.3, 0.6, -1.0);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); const sc = this.sun.shadow.camera as THREE.OrthographicCamera; sc.left = -5; sc.right = 5; sc.top = 5; sc.bottom = -5; sc.near = 0.5; sc.far = 20; this.sun.shadow.bias = -0.0005; this.sun.shadow.radius = 5;
    R.add(this.sun, this.sun.target);
    const winL = new THREE.PointLight("#eaf4ff", 1.8, 5, 1.4); winL.position.set(1.75, 1.6, BACK + 0.9); R.add(winL);
    R.add(new THREE.HemisphereLight("#fffaf2", "#e0cdb4", 1.75));
  }
  update(t: number) { void t; }
}
