// Ported from the Lantern Pro engine: templates/lantern-pro/guinness-kit/office.ts
// (c) Thys; engine lineage MIT, see packages/renderer/LICENSE and THIRD_PARTY_NOTICES.md. Do not import from the reference folder at runtime.
// Guinness short: the twins' fact-finding agency, London 1954 (original; rebuilt from the Michelin works office).
// Filing cabinets and shelves of reference books replace the tires; the big window looks over London rooftops.
// Was: Red brick walls, a plank floor, a big
// steel-framed factory window full of daylight behind the desk, stacks of tires and rolls of raw rubber, a workbench
// with tools and a vice, a wall map of France-like roads, a pendulum clock and a "TIRES" poster. Daylight from the
// window (backlight) plus a soft front fill. Desk top at DESK_Y; the brothers stand behind it at z -0.42.
import * as THREE from "three";
import { stoneWall, planks, rnd } from "../../engine/paintkit";
import { makeBookPile } from "../../engine/gprops";

const lam = (o: THREE.MeshLambertMaterialParameters) => new THREE.MeshLambertMaterial(o);
const sh = <T extends THREE.Object3D>(o: T) => { o.traverse((m) => { if ((m as THREE.Mesh).isMesh) { m.castShadow = true; m.receiveShadow = true; } }); return o; };
const box = (w: number, h: number, d: number, m: THREE.Material | THREE.Material[], x: number, y: number, z: number, ry = 0) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.rotation.y = ry; return sh(b); };
const cyl = (r0: number, r1: number, h: number, m: THREE.Material, x: number, y: number, z: number, seg = 20) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, seg), m); c.position.set(x, y, z); return sh(c); };
const ctex = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d")!); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };

export const DESK_Y = 0.85;
export class Office {
  root = new THREE.Group(); sun: THREE.DirectionalLight;
  constructor() {
    const R = this.root;
    const brick = lam({ map: stoneWall(7, "#a8543a", "#5a3a30", [6, 2.2]) }), brickS = lam({ map: stoneWall(9, "#a8543a", "#5a3a30", [5, 2.2]) });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), lam({ map: planks(2, "#8a6040", false, [3, 3]) })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; R.add(floor);
    const back = new THREE.Mesh(new THREE.PlaneGeometry(12, 4.6), brick); back.position.set(0, 2.3, -4); back.receiveShadow = true; R.add(back);
    for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(10, 4.6), brickS); w.rotation.y = -s * Math.PI / 2; w.position.set(s * 5, 2.3, 0); w.receiveShadow = true; R.add(w); }
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), lam({ color: "#4a3a32" })); ceil.rotation.x = Math.PI / 2; ceil.position.y = 4.6; R.add(ceil);
    const iron = lam({ color: "#2e2a30" }), wood = lam({ map: planks(5, "#7a5034", false, [1, 0.5]) }), beam = lam({ map: planks(8, "#5a3a26", false, [0.3, 2]) });
    for (let i = 0; i < 5; i++) R.add(box(12, 0.28, 0.24, beam, 0, 4.4, -3.4 + i * 1.7));
    // ---- the factory window: steel grid over a bright sky + rooftops (emissive, so it glows) ----
    const skyT = ctex(512, 400, (g) => { const gr = g.createLinearGradient(0, 0, 0, 400); gr.addColorStop(0, "#9ac8f0"); gr.addColorStop(1, "#e8f2fa"); g.fillStyle = gr; g.fillRect(0, 0, 512, 400);
      g.fillStyle = "#b8b0a8"; for (let k = 0; k < 9; k++) { const x = k * 60 + 20 * rnd(k, 1), h = 60 + 60 * rnd(k, 2); g.fillRect(x, 400 - h, 50, h); g.fillStyle = "#9a6a5a"; g.fillRect(x + 30, 400 - h - 30, 10, 30); g.fillStyle = "#b8b0a8"; }
      g.strokeStyle = "#3a3438"; g.lineWidth = 10; for (let x = 0; x <= 512; x += 85) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 400); g.stroke(); } for (let y = 0; y <= 400; y += 80) { g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke(); } });
    const win = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 2.8), new THREE.MeshBasicMaterial({ map: skyT, color: new THREE.Color(1.25, 1.25, 1.25) })); win.position.set(0.2, 2.35, -3.97); R.add(win);
    R.add(box(4.5, 0.2, 0.3, lam({ color: "#c8b8a0" }), 0.2, 0.88, -3.9), box(4.5, 0.25, 0.2, lam({ color: "#c8b8a0" }), 0.2, 3.85, -3.9));
    // ---- the desk with papers, an oil lamp, an inkwell, a tire sample ----
    R.add(box(2.6, 0.08, 1.1, wood, 0.1, DESK_Y - 0.04, 0.45));
    for (const [x, z] of [[-1.1, 0.0], [1.3, 0.0], [-1.1, 0.9], [1.3, 0.9]]) R.add(box(0.1, DESK_Y - 0.08, 0.1, beam, x, (DESK_Y - 0.08) / 2, z));
    R.add(box(0.7, 0.5, 0.9, wood, 1.0, 0.25, 0.45));
    const paper = lam({ color: "#f2ead6" });
    for (let i = 0; i < 6; i++) { const p = box(0.24, 0.004, 0.32, paper, -0.75 + 0.05 * rnd(i, 1), DESK_Y + 0.003 + i * 0.005, 0.6, 0.4 * (rnd(i, 2) - 0.5)); p.castShadow = false; R.add(p); }
    R.add(cyl(0.05, 0.06, 0.06, lam({ color: "#1a1a2a" }), 0.9, DESK_Y + 0.03, 0.75, 12));
    const brass = new THREE.MeshPhongMaterial({ color: "#d9a640", specular: "#fff0c0", shininess: 90 });
    R.add(cyl(0.08, 0.1, 0.06, brass, 1.05, DESK_Y + 0.03, 0.25, 16), cyl(0.06, 0.04, 0.22, new THREE.MeshPhongMaterial({ color: "#f4f0e0", transparent: true, opacity: 0.55, emissive: "#a87a30" }), 1.05, DESK_Y + 0.17, 0.25, 16));
    const pile = makeBookPile(6, 1, 0.9); pile.position.set(-1.0, DESK_Y, 0.3); R.add(pile);
    // ---- filing cabinets + tall bookshelves along the walls ----
    const steel = lam({ color: "#6a7a7a" }), steelD = lam({ color: "#4a5656" }), handle = lam({ color: "#c8c0a8" });
    for (const [x, z] of [[-4.45, -3.3], [-3.75, -3.3], [3.55, -3.3], [4.25, -3.3], [-4.45, 1.6], [4.45, 1.9]] as const) {
      R.add(box(0.62, 1.4, 0.62, steel, x, 0.7, z));
      for (let d = 0; d < 4; d++) { R.add(box(0.54, 0.28, 0.02, steelD, x, 0.2 + d * 0.33, z + 0.31), box(0.14, 0.03, 0.03, handle, x, 0.27 + d * 0.33, z + 0.33)); }
      const pp = box(0.3, 0.12, 0.4, lam({ color: "#f2ead6" }), x, 1.46, z, 0.3 * (rnd(x * 10, 1) - 0.5)); R.add(pp); }
    const shelfW = lam({ map: planks(5, "#6a4630", false, [1, 0.5]) }), spines = ["#7a2a2a", "#2a4a6a", "#3a5a2a", "#8a6a2a", "#4a2a4a", "#2a2a34", "#a85a2a"].map((c) => lam({ color: c }));
    for (const [x0, sw] of [[-2.75, 1.0], [2.8, 0.9]] as const) { R.add(box(sw, 2.6, 0.36, shelfW, x0, 1.3, -3.78));
      for (let sh2 = 0; sh2 < 5; sh2++) { const y = 0.25 + sh2 * 0.5; R.add(box(sw - 0.1, 0.03, 0.34, shelfW, x0, y - 0.02, -3.72));
        let x = x0 - sw / 2 + 0.06; let k = 0; while (x < x0 + sw / 2 - 0.1) { const w = 0.04 + 0.03 * rnd(sh2 * 40 + k, 1), h = 0.3 + 0.12 * rnd(sh2 * 40 + k, 2); R.add(box(w, h, 0.24, spines[Math.floor(rnd(sh2 * 40 + k + x0, 3) * 7)], x + w / 2, y + h / 2, -3.7)); x += w + 0.005; k++; } } }
    // ---- workbench with tools on the right wall ----
    R.add(box(0.9, 0.1, 2.6, wood, 4.45, 0.95, -0.6)); for (const z of [-1.8, 0.6]) R.add(box(0.8, 0.9, 0.1, beam, 4.45, 0.45, z));
    R.add(box(0.06, 1.2, 2.4, wood, 4.94, 1.9, -0.6));
    for (let i = 0; i < 6; i++) { const tl = box(0.03, 0.35 + 0.15 * rnd(i, 3), 0.05, iron, 4.88, 1.9 + 0.1 * rnd(i, 4), -1.6 + i * 0.4, 0); tl.rotation.x = 0.2 * (rnd(i, 5) - 0.5); R.add(tl); }
    R.add(box(0.25, 0.2, 0.2, iron, 4.3, 1.1, 0.2), cyl(0.12, 0.12, 0.25, brass, 4.4, 1.13, -1.2, 14));
    // ---- wall map (left wall), clock + TIRES poster (back wall, beside the window) ----
    const mapT = ctex(600, 420, (g) => { g.fillStyle = "#efe2c0"; g.fillRect(0, 0, 600, 420); g.strokeStyle = "#5a4a3a"; g.lineWidth = 10; g.strokeRect(5, 5, 590, 410);
      g.fillStyle = "#cfe0b0"; g.beginPath(); g.moveTo(120, 40); g.bezierCurveTo(300, 10, 500, 60, 520, 200); g.bezierCurveTo(540, 320, 400, 400, 260, 380); g.bezierCurveTo(120, 370, 60, 260, 80, 160); g.closePath(); g.fill(); g.strokeStyle = "#6a8a4a"; g.lineWidth = 4; g.stroke();
      g.strokeStyle = "#c83a3a"; g.lineWidth = 5; for (let k = 0; k < 7; k++) { g.beginPath(); g.moveTo(300, 210); g.lineTo(120 + 380 * rnd(k, 1), 60 + 300 * rnd(k, 2)); g.stroke(); }
      g.fillStyle = "#2a2a3a"; for (let k = 0; k < 10; k++) { g.beginPath(); g.arc(110 + 400 * rnd(k, 3), 70 + 290 * rnd(k, 4), 7, 0, 6.3); g.fill(); } });
    const map = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.26), lam({ map: mapT })); map.rotation.y = Math.PI / 2; map.position.set(-4.95, 2.1, -0.6); R.add(map);
    const posterT = ctex(300, 420, (g) => { g.fillStyle = "#f2e2b0"; g.fillRect(0, 0, 300, 420); g.fillStyle = "#b8242a"; g.fillRect(14, 14, 272, 100); g.fillStyle = "#f6e6b0"; g.font = "bold 70px Georgia, serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("TIRES", 150, 66);
      g.fillStyle = "#2c2a30"; g.beginPath(); g.arc(150, 260, 100, 0, 6.3); g.fill(); g.fillStyle = "#e8dcc0"; g.beginPath(); g.arc(150, 260, 52, 0, 6.3); g.fill(); g.fillStyle = "#c9962f"; g.beginPath(); g.arc(150, 260, 18, 0, 6.3); g.fill(); });
    const poster = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.26), lam({ map: posterT })); void poster;
    const face = new THREE.Mesh(new THREE.CircleGeometry(0.18, 24), lam({ color: "#f6efe0" })); void face;
    // ---- light: card key first (front-left), daylight through the window (backlight), sky fill ----
    this.sun = new THREE.DirectionalLight("#fff0dc", 1.2); this.sun.position.set(-3, 4, 5); this.sun.target.position.set(0, 1, 0);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); const sc = this.sun.shadow.camera as THREE.OrthographicCamera; sc.left = -6; sc.right = 6; sc.top = 6; sc.bottom = -6; sc.near = 0.5; sc.far = 20; this.sun.shadow.bias = -0.0005; this.sun.shadow.radius = 4;
    R.add(this.sun, this.sun.target);
    const day = new THREE.DirectionalLight("#fff6e8", 1.6); day.position.set(0.5, 3.5, -8); day.target.position.set(0, 0, 1); R.add(day, day.target);
    R.add(new THREE.HemisphereLight("#fff0e0", "#7a5a44", 1.6));
    const room = new THREE.PointLight("#ffe0b8", 7, 10, 1.3); room.position.set(0, 3.2, 1.5); R.add(room);
  }
  update(_t: number) { void _t; }
}
