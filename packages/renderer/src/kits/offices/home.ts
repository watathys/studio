// Ported from the Lantern Pro engine: templates/lantern-pro/pocky-kit/home.ts
// (c) Thys; engine lineage MIT, see packages/renderer/LICENSE and THIRD_PARTY_NOTICES.md. Do not import from the reference folder at runtime.
// Pocky Day short: a Tokyo apartment kitchen in the evening (original). A breakfast counter (island, top COUNTER_Y)
// in front of a back wall of pale cabinets, a fridge, a window onto dusk city lights; a tear-off daily calendar hangs
// on the back wall (CAL) right behind where the girl stands; pendant lamps over the counter. On the counter: a plate
// with one stick (PLATE), an open red box (BOX_AT), a placemat where four sticks get lined up (MAT).
import * as THREE from "three";
import { rnd, planks } from "../../engine/paintkit";
import { lam, phong, box, cyl, sh, ctex, Pane, makeStick, makeOpenBox, drawTearPage } from "../../engine/pockyprops";

export const COUNTER_Y = 0.92;
export const BACK_Z = -2.3;
export const CAL: [number, number, number] = [0.55, 1.55, BACK_Z + 0.03];   // calendar centre (faces +z)
export const PLATE: [number, number, number] = [-0.32, COUNTER_Y, 0.12];
export const BOX_AT: [number, number, number] = [0.42, COUNTER_Y, 0.02];
export const MAT: [number, number, number] = [0.02, COUNTER_Y, 0.16];
export const STAND_Z = -0.62;                                           // where the girl stands (behind the counter)
export class Home {
  root = new THREE.Group(); sun: THREE.DirectionalLight; cal: Pane; flip: Pane; flipRoot = new THREE.Group(); plateStick: THREE.Group; line: THREE.Group[] = [];
  constructor() {
    const R = this.root, H = 2.5;
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), lam({ map: planks(8, "#b88a5e", false, [3, 3]) })); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; R.add(fl);
    const wallM = lam({ color: "#efe6d6" });
    const back = new THREE.Mesh(new THREE.PlaneGeometry(10, H), wallM); back.position.set(0, H / 2, BACK_Z); R.add(back);
    for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(10, H), wallM); w.rotation.y = -s * Math.PI / 2; w.position.set(s * 3.2, H / 2, 1.5); R.add(w); }
    const front = new THREE.Mesh(new THREE.PlaneGeometry(10, H), wallM); front.rotation.y = Math.PI; front.position.set(0, H / 2, 5); R.add(front);
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), lam({ color: "#f4efe6" })); ceil.rotation.x = Math.PI / 2; ceil.position.y = H; R.add(ceil);
    // back run: base cabinets + worktop on the left, wall cabinets above; a fridge on the right; window between
    const cab = lam({ color: "#dfe6e2" }), top = phong({ color: "#cfcac2", specular: "#ffffff", shininess: 40 });
    R.add(box(2.4, 0.86, 0.6, cab, -1.7, 0.43, BACK_Z + 0.3), box(2.44, 0.04, 0.64, top, -1.7, 0.88, BACK_Z + 0.32));
    for (let i = 0; i < 4; i++) R.add(box(0.012, 0.5, 0.01, lam({ color: "#9aa4a0" }), -2.75 + i * 0.6, 0.55, BACK_Z + 0.61));
    R.add(box(2.4, 0.7, 0.35, cab, -1.7, 1.95, BACK_Z + 0.18));
    R.add(cyl(0.11, 0.11, 0.18, phong({ color: "#c8c8cc", specular: "#ffffff", shininess: 90 }), -2.3, 0.99, BACK_Z + 0.3, 16), box(0.4, 0.1, 0.3, lam({ color: "#2a2c34" }), -1.4, 0.95, BACK_Z + 0.28));
    R.add(box(0.75, 1.85, 0.7, phong({ color: "#e8e8e4", specular: "#ffffff", shininess: 30 }), 2.3, 0.925, BACK_Z + 0.36), box(0.02, 0.5, 0.03, lam({ color: "#9a9ea6" }), 1.96, 1.2, BACK_Z + 0.72));
    // fridge magnets + a kid's drawing
    R.add(box(0.2, 0.26, 0.005, lam({ color: "#fbf8ee" }), 2.25, 1.45, BACK_Z + 0.715)); for (let i = 0; i < 3; i++) R.add(cyl(0.015, 0.015, 0.01, lam({ color: ["#d4232a", "#3a8ad0", "#f2c23a"][i] }), 2.1 + i * 0.12, 1.62, BACK_Z + 0.72, 10));
    // window with dusk city
    const duskT = ctex(512, 320, (g) => { const gr = g.createLinearGradient(0, 0, 0, 320); gr.addColorStop(0, "#3a3a7a"); gr.addColorStop(0.6, "#c87a8a"); gr.addColorStop(1, "#f2b07a"); g.fillStyle = gr; g.fillRect(0, 0, 512, 320);
      for (let i = 0; i < 16; i++) { const x = i * 34, h = 70 + 150 * rnd(i, 1); g.fillStyle = "#3a2e4a"; g.fillRect(x, 320 - h, 30, h); g.fillStyle = "rgba(255,214,140,0.85)"; for (let k = 0; k < 12; k++) if (rnd(i * 12 + k, 2) > 0.45) g.fillRect(x + 5 + (k % 3) * 8, 328 - h + Math.floor(k / 3) * 16, 5, 7); } });
    const win = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.95), new THREE.MeshBasicMaterial({ map: duskT, fog: false })); win.position.set(-0.55, 1.6, BACK_Z + 0.01); R.add(win);
    const fr = lam({ color: "#f8f6f0" }); R.add(box(1.42, 0.06, 0.06, fr, -0.55, 2.1, BACK_Z + 0.03), box(1.42, 0.06, 0.06, fr, -0.55, 1.1, BACK_Z + 0.03), box(0.06, 1.06, 0.06, fr, -1.23, 1.6, BACK_Z + 0.03), box(0.06, 1.06, 0.06, fr, 0.13, 1.6, BACK_Z + 0.03), box(0.04, 1.0, 0.04, fr, -0.55, 1.6, BACK_Z + 0.04));
    // the tear-off calendar: backing board, binding clip, the current page (Pane) and a flipping page
    R.add(box(0.36, 0.5, 0.02, lam({ color: "#8a5a3a" }), CAL[0], CAL[1] - 0.01, BACK_Z + 0.01), box(0.3, 0.035, 0.03, lam({ color: "#2a2a34" }), CAL[0], CAL[1] + 0.205, BACK_Z + 0.03));
    R.add(cyl(0.008, 0.008, 0.02, lam({ color: "#b8b8c0" }), CAL[0], CAL[1] + 0.29, BACK_Z + 0.02, 8));
    this.cal = new Pane(0.3, 0.4, 480, 1.0, false); this.cal.mesh.position.set(CAL[0], CAL[1] - 0.01, CAL[2] + 0.005); R.add(this.cal.mesh);
    this.flipRoot.position.set(CAL[0], CAL[1] + 0.19, CAL[2] + 0.012); R.add(this.flipRoot);
    this.flip = new Pane(0.3, 0.4, 480, 1.0, false); this.flip.mesh.position.set(0, -0.2, 0); (this.flip.mesh.material as THREE.Material).side = THREE.DoubleSide; this.flipRoot.add(this.flip.mesh);
    // island counter
    const wood = phong({ map: planks(14, "#c89a68", false, [1, 2]), specular: "#a08060", shininess: 30 });
    R.add(box(1.9, 0.05, 0.8, wood, 0, COUNTER_Y - 0.025, 0.05), box(1.8, COUNTER_Y - 0.05, 0.7, lam({ color: "#5a6a78" }), 0, (COUNTER_Y - 0.05) / 2, 0.05));
    for (let i = 0; i < 2; i++) { const pl = new THREE.PointLight("#ffd8a0", 0.9, 3.4, 1.5); pl.position.set(-0.5 + i * 1.0, H - 0.6, 0.05); R.add(pl); }   // pendant glow (fixtures kept out of the lens)
    // plate + one stick; the open box; a placemat; four sticks for the line-up (moved by the shot)
    R.add(cyl(0.12, 0.09, 0.015, phong({ color: "#fbfaf6", specular: "#ffffff", shininess: 60 }), PLATE[0], COUNTER_Y + 0.008, PLATE[2], 32));
    this.plateStick = makeStick(); this.plateStick.rotation.set(-Math.PI / 2, 0, 0.18); this.plateStick.position.set(PLATE[0] - 0.012, COUNTER_Y + 0.019, PLATE[2] + 0.066); R.add(this.plateStick);
    const ob = makeOpenBox("pocky"); ob.position.set(...BOX_AT); ob.rotation.y = -0.5; R.add(ob);
    const matT = ctex(256, 200, (g) => { g.fillStyle = "#e8dcc8"; g.fillRect(0, 0, 256, 200); g.strokeStyle = "#c8b89a"; g.lineWidth = 3; for (let i = 0; i < 26; i++) { g.beginPath(); g.moveTo(0, 6 + i * 7.5); g.lineTo(256, 6 + i * 7.5); g.stroke(); } });
    const mat = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.26), lam({ map: matT })); mat.rotation.x = -Math.PI / 2; mat.position.set(MAT[0], COUNTER_Y + 0.002, MAT[2]); mat.receiveShadow = true; R.add(mat);
    for (let i = 0; i < 4; i++) { const s = makeStick(); s.rotation.set(-Math.PI / 2, 0, 0); s.visible = false; R.add(s); this.line.push(s); }
    // a mug, a small plant
    R.add(cyl(0.04, 0.04, 0.09, lam({ color: "#3a6a9a" }), -0.72, COUNTER_Y + 0.045, -0.12, 16));
    R.add(cyl(0.06, 0.05, 0.08, lam({ color: "#e8e4dc" }), 0.78, COUNTER_Y + 0.04, -0.18, 12)); for (let k = 0; k < 5; k++) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), lam({ color: "#4a8a42" })); l.scale.set(0.6, 1.3, 0.6); l.position.set(0.78 + 0.03 * Math.sin(k * 2), COUNTER_Y + 0.13 + 0.02 * k, -0.18 + 0.03 * Math.cos(k * 2)); R.add(l); }
    // light: warm key from the front left, cool dusk fill from the window
    this.sun = new THREE.DirectionalLight("#ffe2c0", 1.0); this.sun.position.set(-2.5, 4, 4); this.sun.target.position.set(0, 0.9, -0.5);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); const sc = this.sun.shadow.camera as THREE.OrthographicCamera; sc.left = -3; sc.right = 3; sc.top = 3; sc.bottom = -3; sc.near = 0.5; sc.far = 15; this.sun.shadow.bias = -0.0004; this.sun.shadow.radius = 3;
    R.add(this.sun, this.sun.target);
    R.add(new THREE.HemisphereLight("#f0dcd0", "#6a5a4a", 1.3));
    void phong; void sh;
  }
  update(t: number) { void t; }
}
