// Ported from the Lantern Pro engine: templates/lantern-pro/getup-kit/src/bedroom.ts
// (c) Thys; engine lineage MIT, see packages/renderer/LICENSE and THIRD_PARTY_NOTICES.md. Do not import from the reference folder at runtime.
// "How to Get Up After the First Alarm" (How to Human #6): your bedroom at sunrise (original). Light pastel room: peach
// back wall (z BACK), sage side walls, pale plank floor. A made double bed against the back wall (coral headboard, white
// sheet, mint duvet pulled up to your chest with a body-shaped lump, a turned-down sheet roll at CHEST_Z). Your phone lies
// face up on the sheet beside the pillow (PHONEB, top toward the headboard). Right of the bed: a nightstand with a lamp
// and a glass of water, a sunny window, a lavender rug where your feet land (FEET_X). Left: a plant, a dresser, a poster.
// The bed is open on the right side (x > 0) for getting up; you stand at STANDP.
import * as THREE from "three";
import { planks, rnd } from "../../engine/paintkit";
import { lam, phong, box, cyl, sh, ctex, Pane } from "../../engine/pockyprops";
import { makeHiPhone } from "./payprops";
import type { Phone } from "./payprops";

export const BACK = -2.4;
export const MATT_Y = 0.5;                                   // mattress top
export const BED_HW = 0.86;                                  // half width of the bed (frame)
export const BED_Z0 = -2.36, BED_Z1 = -0.24;                 // head / foot ends
export const BLANK_Y = 0.62;                                 // duvet top
export const CHEST_Z = -1.44;                                // duvet top edge (turned-down sheet roll)
export const TILT = 0.12;                                    // the lying card's head end is raised by this (rad)
export const HEAD: [number, number, number] = [-0.15, 0.665, -1.98];   // your head centre on the pillow
export const PHONEB: [number, number, number] = [0.36, MATT_Y + 0.006, -1.78];
export const PHONE_S = 1.3;                                  // the bed phone is drawn a little big so it reads
export const FEET_X = 0.98, FEET_Z = -1.02;                  // where your legs come down over the edge
export const STANDP: [number, number, number] = [1.12, 0, -1.2];
export const NIGHT: [number, number, number] = [1.3, 0, -2.08];

export class Bedroom {
  root = new THREE.Group(); sun: THREE.DirectionalLight; phone: Phone; inBed = new THREE.Group(); knee: THREE.Mesh;
  constructor() {
    const R = this.root, H = 3.7;   // tall room: the overhead bed shots keep the camera inside it
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(9, 10), lam({ map: planks(43, "#e6c8a0", false, [3, 3]) })); fl.rotation.x = -Math.PI / 2; fl.position.z = 1.4; fl.receiveShadow = true; R.add(fl);
    const rug = new THREE.Mesh(new THREE.CircleGeometry(0.8, 48), lam({ map: ctex(256, 256, (g) => { g.fillStyle = "#c9b8e8"; g.fillRect(0, 0, 256, 256); g.strokeStyle = "#f4eefc"; g.lineWidth = 7; for (let r = 30; r < 128; r += 26) { g.beginPath(); g.arc(128, 128, r, 0, 7); g.stroke(); } }) }));
    rug.rotation.x = -Math.PI / 2; rug.position.set(1.55, 0.008, -1.0); rug.receiveShadow = true; R.add(rug);
    // walls: back peach, sides sage, ceiling
    const backM = lam({ color: "#f8e2cf" }), sideM = lam({ color: "#e2eed8" }), trim = lam({ color: "#fbf7f0" });
    const back = new THREE.Mesh(new THREE.PlaneGeometry(6.2, H), backM); back.position.set(0, H / 2, BACK); back.receiveShadow = true; R.add(back);
    for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(9, H), sideM); w.rotation.y = -s * Math.PI / 2; w.position.set(s * 3, H / 2, 2.1); w.receiveShadow = true; R.add(w); }
    const front = new THREE.Mesh(new THREE.PlaneGeometry(6.2, H), sideM); front.rotation.y = Math.PI; front.position.set(0, H / 2, 6.5); R.add(front);
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(6.2, 9), lam({ color: "#fbf6ee" })); ceil.rotation.x = Math.PI / 2; ceil.position.set(0, H, 2.1); R.add(ceil);
    R.add(box(6.0, 0.1, 0.03, trim, 0, 0.05, BACK + 0.015), box(0.03, 0.1, 9, trim, -2.985, 0.05, 2.1), box(0.03, 0.1, 9, trim, 2.985, 0.05, 2.1));
    // ---- window (back wall, right): a sunrise sky over rooftops ----
    const winT = ctex(512, 512, (g) => { const gr = g.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, "#9cc8ee"); gr.addColorStop(0.55, "#f8d8c0"); gr.addColorStop(1, "#fbe8c8"); g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
      g.fillStyle = "#fff2c0"; g.beginPath(); g.arc(330, 330, 70, 0, 7); g.fill(); g.fillStyle = "rgba(255,240,200,0.5)"; g.beginPath(); g.arc(330, 330, 110, 0, 7); g.fill();
      g.fillStyle = "#ffffff"; for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(90 + k * 38, 110 - 10 * Math.sin(k * 1.4), 30, 0, 7); g.fill(); }
      const roofs = ["#c9a6c8", "#b6c8e0", "#e0b4a8", "#a8c8b0"]; for (let i = 0; i < 6; i++) { g.fillStyle = roofs[i % 4]; const x = -20 + i * 95, w = 110, y = 380 + 30 * rnd(i, 2); g.fillRect(x, y, w, 512 - y); g.beginPath(); g.moveTo(x - 6, y); g.lineTo(x + w / 2, y - 45); g.lineTo(x + w + 6, y); g.fill(); g.fillStyle = "#fff4d8"; g.fillRect(x + 25, y + 30, 18, 22); g.fillRect(x + 65, y + 30, 18, 22); } });
    const WX = 2.0, WY = 1.6;
    const win = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), new THREE.MeshBasicMaterial({ map: winT, color: new THREE.Color(1.12, 1.12, 1.12) })); win.position.set(WX, WY, BACK + 0.01); R.add(win);
    R.add(box(1.22, 0.06, 0.06, trim, WX, WY + 0.58, BACK + 0.03), box(1.22, 0.08, 0.14, trim, WX, WY - 0.58, BACK + 0.06), box(0.06, 1.16, 0.06, trim, WX - 0.58, WY, BACK + 0.03), box(0.06, 1.16, 0.06, trim, WX + 0.58, WY, BACK + 0.03), box(0.04, 1.1, 0.04, trim, WX, WY, BACK + 0.03));
    for (const s of [-1, 1]) R.add(box(0.28, 1.5, 0.05, lam({ color: "#f3b9a5" }), WX + s * 0.74, 1.5, BACK + 0.08));
    R.add(box(1.8, 0.03, 0.03, lam({ color: "#c8a878" }), WX, 2.3, BACK + 0.08));
    // ---- the bed ----
    const bz = (BED_Z0 + BED_Z1) / 2, bl = BED_Z1 - BED_Z0;
    R.add(sh(box(BED_HW * 2, 0.3, bl, lam({ color: "#efe3d2" }), 0, 0.15, bz)));
    R.add(box(BED_HW * 2 - 0.08, 0.2, bl - 0.06, lam({ color: "#fbfaf6" }), 0, MATT_Y - 0.1, bz));
    R.add(box(BED_HW * 2 + 0.06, 1.05, 0.08, lam({ color: "#f3a995" }), 0, 0.62, BACK + 0.05), box(BED_HW * 2 - 0.1, 0.07, 0.09, lam({ color: "#f8c2b2" }), 0, 1.13, BACK + 0.05));
    for (const s of [-1, 1]) R.add(cyl(0.05, 0.05, 1.16, lam({ color: "#f3a995" }), s * (BED_HW + 0.03), 0.58, BACK + 0.05, 12));
    // pillows: yours under your head, a second one propped against the headboard on the empty side
    const pilM = lam({ color: "#fdfcf8" });
    const p1 = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 14), pilM); p1.scale.set(0.42, 0.085, 0.26); p1.position.set(HEAD[0] - 0.05, MATT_Y + 0.03, -2.03); sh(p1); R.add(p1);
    const p2 = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 14), lam({ color: "#f6e9a8" })); p2.scale.set(0.3, 0.2, 0.09); p2.position.set(0.5, MATT_Y + 0.16, -2.26); p2.rotation.x = -0.35; sh(p2); R.add(p2);
    // the duvet: a slab from CHEST_Z to the foot, drapes over the sides and foot, a body-shaped lump, the sheet roll
    const duv = lam({ color: "#9ed6c0" }), duvD = lam({ color: "#8ccab2" });
    const dz0 = CHEST_Z, dz1 = BED_Z1 + 0.04, dl = dz1 - dz0, dcz = (dz0 + dz1) / 2;
    R.add(sh(box(BED_HW * 2 + 0.06, 0.07, dl, duv, 0, BLANK_Y - 0.035, dcz)));
    for (const s of [-1, 1]) R.add(sh(box(0.04, 0.36, dl, duvD, s * (BED_HW + 0.05), BLANK_Y - 0.18, dcz)));
    R.add(sh(box(BED_HW * 2 + 0.1, 0.36, 0.04, duvD, 0, BLANK_Y - 0.18, dz1 + 0.02)));
    const lump = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 16), duv); lump.scale.set(0.42, 0.11, 0.56); lump.position.set(HEAD[0] + 0.02, BLANK_Y - 0.02, -0.86); sh(lump); this.inBed.add(lump); R.add(this.inBed);
    for (const [dx, dz] of [[-0.12, -0.36], [0.12, -0.38]]) { const ft = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), duv); ft.scale.set(0.12, 0.08, 0.1); ft.position.set(HEAD[0] + dx, BLANK_Y + 0.03, dz); sh(ft); this.inBed.add(ft); }
    // the duvet folded over your knees as your legs come down (the feet shot only)
    this.knee = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.42, 20), duv); this.knee.rotation.x = Math.PI / 2; this.knee.position.set(FEET_X + 0.04, BLANK_Y - 0.03, FEET_Z); this.knee.visible = false; R.add(this.knee);
    const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, BED_HW * 2 + 0.06, 16), lam({ color: "#fbfaf6" })); roll.rotation.z = Math.PI / 2; roll.position.set(0, BLANK_Y + 0.012, dz0 + 0.03); sh(roll); R.add(roll);
    // a few duvet polka dots (flat discs on the top)
    const dot = lam({ color: "#f6f2ea" });
    for (let i = 0; i < 22; i++) { const x = -0.78 + 1.56 * rnd(i, 1), z = dz0 + 0.12 + (dl - 0.2) * rnd(i, 2); if (Math.hypot((x - HEAD[0]) / 0.42, (z + 0.86) / 0.56) < 1.05) continue; const d = new THREE.Mesh(new THREE.CircleGeometry(0.035, 16), dot); d.rotation.x = -Math.PI / 2; d.position.set(x, BLANK_Y + 0.002, z); R.add(d); }
    // ---- your phone, face up beside the pillow ----
    this.phone = makeHiPhone(); this.phone.root.scale.setScalar(PHONE_S); this.phone.root.position.set(PHONEB[0], PHONEB[1] + 0.0065 * PHONE_S, PHONEB[2]); this.phone.root.rotation.set(-Math.PI / 2, 0, 0); R.add(this.phone.root);
    // ---- nightstand (right) with a lamp and a glass of water ----
    const ns = lam({ color: "#f8f3ea" }), nk = lam({ color: "#e4dccd" });
    R.add(sh(box(0.5, 0.56, 0.42, ns, NIGHT[0], 0.28, NIGHT[2])), box(0.44, 0.02, 0.01, nk, NIGHT[0], 0.36, NIGHT[2] + 0.212), cyl(0.022, 0.022, 0.03, lam({ color: "#e8b060" }), NIGHT[0], 0.29, NIGHT[2] + 0.225, 8));
    R.add(cyl(0.08, 0.1, 0.04, lam({ color: "#9ed6c0" }), NIGHT[0] - 0.08, 0.58, NIGHT[2] - 0.05, 16), cyl(0.012, 0.012, 0.3, lam({ color: "#e8e2d8" }), NIGHT[0] - 0.08, 0.75, NIGHT[2] - 0.05, 8));
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.17, 0.2, 20, 1, true), new THREE.MeshLambertMaterial({ color: "#fbe6b8", emissive: new THREE.Color("#f8d898"), emissiveIntensity: 0.25, side: THREE.DoubleSide })); shade.position.set(NIGHT[0] - 0.08, 0.95, NIGHT[2] - 0.05); R.add(shade);
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.03, 0.11, 16), phong({ color: "#d8eef8", specular: "#ffffff", shininess: 80, transparent: true, opacity: 0.75 })); glass.position.set(NIGHT[0] + 0.13, 0.615, NIGHT[2] + 0.06); R.add(glass);
    // ---- left side: a tall plant, a dresser, a poster above the bed ----
    R.add(cyl(0.17, 0.13, 0.34, lam({ color: "#f3a995" }), -1.25, 0.17, -2.1, 16));
    for (let k = 0; k < 7; k++) { const lf = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), lam({ color: k % 2 ? "#6aac56" : "#7ab860" })); lf.scale.set(0.6, 2.1, 0.6); lf.position.set(-1.25 + 0.12 * Math.cos(k), 0.62 + 0.07 * (k % 3), -2.1 + 0.12 * Math.sin(k)); lf.rotation.set(0.4 * Math.sin(k), 0, 0.4 * Math.cos(k)); sh(lf); R.add(lf); }
    const dm = lam({ color: "#f8f3ea" });
    R.add(sh(box(0.5, 0.9, 1.2, dm, -2.7, 0.45, -1.2))); for (let k = 0; k < 3; k++) R.add(box(0.01, 0.02, 1.1, nk, -2.444, 0.28 + k * 0.27, -1.2));
    const posT = ctex(400, 300, (g) => { g.fillStyle = "#fdf6ea"; g.fillRect(0, 0, 400, 300); g.fillStyle = "#c9b8e8"; g.beginPath(); g.arc(200, 140, 80, 0, 7); g.fill(); g.fillStyle = "#fdf6ea"; g.beginPath(); g.arc(235, 115, 72, 0, 7); g.fill(); g.fillStyle = "#f4c95d"; for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(60 + 300 * rnd(i, 3), 40 + 220 * rnd(i, 4), 6, 0, 7); g.fill(); } });
    R.add(box(0.9, 0.66, 0.03, lam({ color: "#d8b88a" }), 0, 1.6, BACK + 0.015));
    const pos = new THREE.Mesh(new THREE.PlaneGeometry(0.82, 0.58), lam({ map: posT })); pos.position.set(0, 1.6, BACK + 0.035); R.add(pos);
    // a pair of fluffy slippers on the rug, a little off where your feet land
    const slM = lam({ color: "#f6c8d0" });
    for (const [dx, dz, ry] of [] as [number, number, number][]) { const s = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), slM); s.scale.set(0.06, 0.045, 0.13); s.position.set(FEET_X + dx, 0.04, FEET_Z + dz); s.rotation.y = ry; sh(s); R.add(s); }
    // ---- light: early sun from the window side + a soft fill ----
    this.sun = new THREE.DirectionalLight("#fff0dc", 1.3); this.sun.position.set(4.0, 5.2, 3.2); this.sun.target.position.set(0, 0.5, -1.3);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); const sc = this.sun.shadow.camera as THREE.OrthographicCamera; sc.left = -5; sc.right = 5; sc.top = 5; sc.bottom = -5; sc.near = 0.5; sc.far = 20; this.sun.shadow.bias = -0.0005; this.sun.shadow.radius = 5;
    R.add(this.sun, this.sun.target);
    const winL = new THREE.PointLight("#fff0e0", 2.0, 5, 1.4); winL.position.set(WX, 1.6, BACK + 0.8); R.add(winL);
    R.add(new THREE.HemisphereLight("#fffaf2", "#e0cdb4", 1.75));
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.22, 18, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.3, 1.25, 1.12) })); lamp.scale.set(1, 0.55, 1); lamp.position.set(0, 3.62, 0.4); R.add(lamp);
  }
  update(t: number) { void t; }
}
