// Ported from the Lantern Pro engine: templates/lantern-pro/getup-kit/src/room.ts
// (c) Thys; engine lineage MIT, see packages/renderer/LICENSE and THIRD_PARTY_NOTICES.md. Do not import from the reference folder at runtime.
// "How to Respond to 'I'm Here'": your bedroom on a bright afternoon (original). Light pastel room: peach back wall
// (z BACK), sage side walls, pale plank floor, a lavender rug. Back-left: an unmade bed (coral headboard, rumpled mint
// blanket, a pillow on the floor, a phone lying on the duvet = BEDPHONE) under a round wall clock (CLOCK, Pane on a
// circle). Back-middle: a sunny window over a garden. Back-right: a dresser (top DRESSER_Y) with keys, wallet and a phone
// (KEYS / WALLET / PHONE) under a pinned checklist (LIST). Right wall (x = 3): the front door (DOOR, hinged, swings out
// into the bright day outside); a pair of red sneakers on the floor beside it (SHOES) under a sticky note.
// A laundry pile on the floor, a chair buried in clothes, a plant, a poster. Bright daylight through the window.
import * as THREE from "three";
import { planks, rnd } from "../../engine/paintkit";
import { lam, phong, box, cyl, sh, ctex, Pane } from "../../engine/pockyprops";
import { makeShoe, makeKeys, makeWallet, makePhone, Phone } from "./hereprops";

export const BACK = -2.4;
export const DRESSER_Y = 0.86;
export const DRESSER: [number, number, number] = [1.9, 0, -2.12];
export const KEYS: [number, number, number] = [1.6, DRESSER_Y, -2.05];
export const WALLET: [number, number, number] = [1.9, DRESSER_Y, -2.05];
export const PHONE: [number, number, number] = [2.2, DRESSER_Y, -2.05];
export const LIST: [number, number, number] = [1.9, 1.62, BACK + 0.02];
export const CLOCK: [number, number, number] = [-1.9, 1.98, BACK + 0.03];
export const BEDPHONE: [number, number, number] = [-1.55, 0.7, -0.7];
export const DOOR_Z = 0.35;                       // door centre on the right wall (x = 3)
export const SHOES: [number, number, number] = [2.45, 0, 0.4];

export class Room {
  root = new THREE.Group(); sun: THREE.DirectionalLight; door = new THREE.Group(); list: Pane; clock: Pane;
  shoes: THREE.Group[] = []; keys: THREE.Group; wallet: THREE.Group; phone: Phone; bedPhone: Phone;
  constructor() {
    const R = this.root, H = 2.7;
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), lam({ map: planks(41, "#e2c29a", false, [3, 3]) })); fl.rotation.x = -Math.PI / 2; fl.position.z = 0.8; fl.receiveShadow = true; R.add(fl);
    const rug = new THREE.Mesh(new THREE.CircleGeometry(1.25, 48), lam({ map: ctex(256, 256, (g) => { g.fillStyle = "#c9b8e8"; g.fillRect(0, 0, 256, 256); g.strokeStyle = "#f4eefc"; g.lineWidth = 7; for (let r = 30; r < 128; r += 26) { g.beginPath(); g.arc(128, 128, r, 0, 7); g.stroke(); } }) }));
    rug.rotation.x = -Math.PI / 2; rug.position.set(0.1, 0.01, 0.1); rug.receiveShadow = true; R.add(rug);
    // walls: back peach, sides sage; the right wall has the door opening (z DOOR_Z +- 0.5, height 2.1)
    const backM = lam({ color: "#f8e2cf" }), sideM = lam({ color: "#e2eed8" });
    const back = new THREE.Mesh(new THREE.PlaneGeometry(6.2, H), backM); back.position.set(0, H / 2, BACK); back.receiveShadow = true; R.add(back);
    const lw = new THREE.Mesh(new THREE.PlaneGeometry(8, H), sideM); lw.rotation.y = Math.PI / 2; lw.position.set(-3, H / 2, 1.6); R.add(lw);
    const seg = (z0: number, z1: number, y0: number, y1: number) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(z1 - z0, y1 - y0), sideM); m.rotation.y = -Math.PI / 2; m.position.set(3, (y0 + y1) / 2, (z0 + z1) / 2); m.receiveShadow = true; R.add(m); };
    seg(BACK, DOOR_Z - 0.5, 0, H); seg(DOOR_Z + 0.5, 5.6, 0, H); seg(DOOR_Z - 0.5, DOOR_Z + 0.5, 2.1, H);
    const front = new THREE.Mesh(new THREE.PlaneGeometry(6.2, H), sideM); front.rotation.y = Math.PI; front.position.set(0, H / 2, 5.6); R.add(front);
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(6.2, 8.2), lam({ color: "#fbf6ee" })); ceil.rotation.x = Math.PI / 2; ceil.position.set(0, H, 1.6); R.add(ceil);
    const base = lam({ color: "#fbf7f0" }); R.add(box(6.0, 0.1, 0.03, base, 0, 0.05, BACK + 0.015), box(0.03, 0.1, 8, base, -2.985, 0.05, 1.6));
    // ---- the front door (right wall) onto a bright garden ----
    const trim = lam({ color: "#fbf7f0" });
    R.add(box(0.1, 2.2, 0.1, trim, 3.0, 1.1, DOOR_Z - 0.53), box(0.1, 2.2, 0.1, trim, 3.0, 1.1, DOOR_Z + 0.53), box(0.1, 0.1, 1.16, trim, 3.0, 2.15, DOOR_Z));
    this.door.position.set(3.0, 0, DOOR_Z - 0.48); R.add(this.door);
    this.door.add(box(0.06, 2.06, 0.96, lam({ color: "#f3a995" }), 0, 1.03, 0.48), box(0.02, 0.7, 0.62, lam({ color: "#f8c2b2" }), -0.035, 1.45, 0.48), box(0.02, 0.6, 0.62, lam({ color: "#f8c2b2" }), -0.035, 0.55, 0.48));
    this.door.add(cyl(0.035, 0.035, 0.07, lam({ color: "#e8c050" }), -0.06, 1.02, 0.84, 10));
    const outT = ctex(1024, 700, (g) => { const gr = g.createLinearGradient(0, 0, 0, 420); gr.addColorStop(0, "#8fc6ee"); gr.addColorStop(1, "#e6f4fb"); g.fillStyle = gr; g.fillRect(0, 0, 1024, 700);
      for (let i = 0; i < 6; i++) { g.fillStyle = "#ffffff"; const x = 1024 * rnd(i, 3), y = 60 + 120 * rnd(i, 4); for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(x + k * 34, y - 12 * Math.sin(k), 30 + 8 * k % 3, 0, 7); g.fill(); } }
      g.fillStyle = "#86bf6a"; g.fillRect(0, 400, 1024, 300); g.fillStyle = "#d9d4ca"; g.beginPath(); g.moveTo(380, 700); g.lineTo(470, 400); g.lineTo(550, 400); g.lineTo(640, 700); g.fill();
      for (let i = 0; i < 4; i++) { const x = [120, 300, 760, 920][i]; g.fillStyle = "#7a5a3a"; g.fillRect(x - 8, 300, 16, 110); g.fillStyle = ["#6aac56", "#78b860"][i % 2]; g.beginPath(); g.arc(x, 280, 70, 0, 7); g.fill(); }
      g.fillStyle = "#f4c95d"; g.beginPath(); g.roundRect(600, 360, 300, 70, 26); g.fill(); g.fillStyle = "#2a2a30"; g.beginPath(); g.arc(660, 430, 22, 0, 7); g.arc(840, 430, 22, 0, 7); g.fill(); });
    const out = new THREE.Mesh(new THREE.PlaneGeometry(9, 6.2), new THREE.MeshBasicMaterial({ map: outT, color: new THREE.Color(1.12, 1.12, 1.12), fog: false })); out.rotation.y = -Math.PI / 2; out.position.set(6.5, 1.6, DOOR_Z); R.add(out);
    const step = new THREE.Mesh(new THREE.PlaneGeometry(3.5, 2.4), lam({ color: "#dcd6cc" })); step.rotation.x = -Math.PI / 2; step.position.set(4.75, 0.005, DOOR_Z); R.add(step);
    // ---- window (back wall, middle) ----
    const winT = ctex(512, 420, (g) => { const gr = g.createLinearGradient(0, 0, 0, 420); gr.addColorStop(0, "#86c2ec"); gr.addColorStop(1, "#e2f2fb"); g.fillStyle = gr; g.fillRect(0, 0, 512, 420);
      g.fillStyle = "#ffffff"; for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(120 + k * 40, 90 - 10 * Math.sin(k * 1.4), 34, 0, 7); g.fill(); }
      g.fillStyle = "#a8d48a"; g.fillRect(0, 300, 512, 120); g.fillStyle = "#6aac56"; g.beginPath(); g.arc(400, 250, 95, 0, 7); g.fill(); g.fillStyle = "#7a5a3a"; g.fillRect(392, 300, 16, 80);
      g.fillStyle = "#f4f0e6"; g.fillRect(0, 330, 512, 14); for (let x = 10; x < 512; x += 40) g.fillRect(x, 300, 10, 60); });
    const win = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.0), new THREE.MeshBasicMaterial({ map: winT, color: new THREE.Color(1.15, 1.15, 1.15) })); win.position.set(0.15, 1.6, BACK + 0.01); R.add(win);
    R.add(box(1.32, 0.06, 0.06, trim, 0.15, 2.13, BACK + 0.03), box(1.32, 0.08, 0.14, trim, 0.15, 1.07, BACK + 0.06), box(0.06, 1.06, 0.06, trim, -0.48, 1.6, BACK + 0.03), box(0.06, 1.06, 0.06, trim, 0.78, 1.6, BACK + 0.03), box(0.04, 1.0, 0.04, trim, 0.15, 1.6, BACK + 0.03));
    for (const s of [-1, 1]) R.add(box(0.32, 1.45, 0.05, lam({ color: "#f3b9a5" }), 0.15 + s * 0.8, 1.55, BACK + 0.08));
    R.add(box(1.9, 0.03, 0.03, lam({ color: "#c8a878" }), 0.15, 2.28, BACK + 0.08));
    // ---- the unmade bed (back left) ----
    const bx = -1.95, bz = -1.38;
    R.add(box(1.55, 0.32, 2.05, lam({ color: "#efe3d2" }), bx, 0.16, bz), box(1.5, 0.18, 2.0, lam({ color: "#fbfaf6" }), bx, 0.41, bz));
    R.add(box(1.62, 0.95, 0.08, lam({ color: "#f3a995" }), bx, 0.6, BACK + 0.05), box(1.4, 0.06, 0.09, lam({ color: "#f8c2b2" }), bx, 1.09, BACK + 0.05));
    const blanketM = lam({ color: "#9ed6c0" });
    for (let i = 0; i < 7; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 10), blanketM); m.scale.set(1.1 + 0.4 * rnd(i, 1), 0.28 + 0.12 * rnd(i, 2), 0.9 + 0.3 * rnd(i, 3)); m.position.set(bx - 0.35 + 0.7 * rnd(i, 4), 0.52, bz - 0.2 + 1.0 * rnd(i, 5)); m.rotation.y = rnd(i, 6) * 3; sh(m); R.add(m); }
    const blTail = box(0.7, 0.05, 0.6, blanketM, bx + 0.6, 0.3, bz + 0.85); blTail.rotation.z = -1.1; R.add(blTail);
    const pil = box(0.6, 0.14, 0.36, lam({ color: "#fdfcf8" }), bx - 0.25, 0.58, bz - 0.78, 0.2); R.add(pil);
    const pil2 = box(0.55, 0.14, 0.34, lam({ color: "#f6e9a8" }), -0.75, 0.07, -1.0, 0.9); pil2.rotation.z = 0.15; R.add(pil2);            // pillow on the floor
    // ---- the clock (above the bed) ----
    this.clock = new Pane(0.52, 0.52, 512, 1.0, false); this.clock.mesh.geometry = new THREE.CircleGeometry(0.26, 64); this.clock.mesh.position.set(...CLOCK); R.add(this.clock.mesh);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.025, 10, 48), lam({ color: "#f3a995" })); rim.position.set(CLOCK[0], CLOCK[1], CLOCK[2] + 0.005); sh(rim); R.add(rim);
    // ---- dresser (back right) + checklist ----
    const dm = lam({ color: "#f8f3ea" }), dk = lam({ color: "#e4dccd" });
    R.add(box(1.3, DRESSER_Y, 0.5, dm, DRESSER[0], DRESSER_Y / 2, DRESSER[2]));
    for (let k = 0; k < 3; k++) { R.add(box(1.2, 0.02, 0.01, dk, DRESSER[0], 0.28 + k * 0.27, DRESSER[2] + 0.255)); for (const dx of [-0.3, 0.3]) R.add(cyl(0.025, 0.025, 0.03, lam({ color: "#e8b060" }), DRESSER[0] + dx, 0.16 + k * 0.27, DRESSER[2] + 0.265, 8)); }
    this.keys = makeKeys(); this.keys.position.set(...KEYS); R.add(this.keys);
    this.wallet = makeWallet(); this.wallet.position.set(...WALLET); this.wallet.rotation.y = 0.15; R.add(this.wallet);
    this.phone = makePhone(); this.phone.root.position.set(PHONE[0], PHONE[1] + 0.006, PHONE[2]); this.phone.root.rotation.set(-Math.PI / 2, 0, 0.2); R.add(this.phone.root);
    R.add(cyl(0.06, 0.05, 0.14, lam({ color: "#9ed6c0" }), DRESSER[0] - 0.52, DRESSER_Y + 0.07, DRESSER[2] - 0.05, 12));
    for (let k = 0; k < 4; k++) { const lf = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), lam({ color: "#6aac56" })); lf.scale.set(0.6, 1.6, 0.6); lf.position.set(DRESSER[0] - 0.52 + 0.05 * Math.cos(k * 1.6), DRESSER_Y + 0.22, DRESSER[2] - 0.05 + 0.05 * Math.sin(k * 1.6)); lf.rotation.z = Math.cos(k * 1.6) * 0.5; R.add(lf); }
    this.list = new Pane(0.56, 0.72, 700, 1.0, false); this.list.mesh.position.set(...LIST); R.add(this.list.mesh);
    R.add(box(0.6, 0.76, 0.012, lam({ color: "#d8b88a" }), LIST[0], LIST[1], BACK + 0.008));
    // ---- shoes by the door + sticky note ----
    R.add(box(0.7, 0.015, 1.0, lam({ color: "#d8a878" }), SHOES[0] + 0.12, 0.008, SHOES[2]));
    for (const [dx, dz, ry] of [[0, -0.1, 0.3], [0.04, 0.12, -0.05]] as [number, number, number][]) { const s = makeShoe("#e8574a"); s.position.set(SHOES[0] + dx, 0.015, SHOES[2] + dz); s.rotation.y = -Math.PI / 2 - ry; R.add(s); this.shoes.push(s); }
    // ---- laundry pile, a chair buried in clothes, a plant, a poster ----
    const cols = ["#f4a99a", "#a9c8ec", "#f6e9a8", "#c9b8e8", "#9ed6c0", "#fbfaf6", "#e8574a"];
    for (let i = 0; i < 12; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 8), lam({ color: cols[i % 7] })); m.scale.set(1.2 + 0.5 * rnd(i, 1), 0.35 + 0.3 * rnd(i, 2), 1.0 + 0.4 * rnd(i, 3)); m.position.set(0.95 + 0.55 * (rnd(i, 4) - 0.5), 0.07 + 0.09 * (i % 3), -1.35 + 0.5 * (rnd(i, 5) - 0.5)); m.rotation.y = rnd(i, 6) * 3; sh(m); R.add(m); }
    const sock = box(0.22, 0.04, 0.08, lam({ color: "#fbfaf6" }), -0.35, 0.02, 1.05, 0.6); R.add(sock);
    const chairM = lam({ color: "#f3d79a" }); const cx = -2.45, cz = 0.95;
    R.add(box(0.5, 0.06, 0.5, chairM, cx, 0.47, cz), box(0.06, 0.6, 0.5, chairM, cx - 0.22, 0.8, cz)); for (const [dx, dz] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) R.add(box(0.04, 0.45, 0.04, chairM, cx + dx, 0.22, cz + dz));
    for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 8), lam({ color: cols[(i + 3) % 7] })); m.scale.set(1.3, 0.35, 1.2); m.position.set(cx + 0.1 * (rnd(i, 7) - 0.5), 0.55 + i * 0.07, cz + 0.1 * (rnd(i, 8) - 0.5)); m.rotation.y = i; sh(m); R.add(m); }
    const draped = box(0.08, 0.5, 0.36, lam({ color: "#a9c8ec" }), cx - 0.26, 0.85, cz + 0.05); draped.rotation.z = 0.12; R.add(draped);
    R.add(cyl(0.16, 0.12, 0.32, lam({ color: "#f3a995" }), 2.65, 0.16, 1.9, 14)); for (let k = 0; k < 6; k++) { const lf = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), lam({ color: k % 2 ? "#6aac56" : "#7ab860" })); lf.scale.set(0.6, 2.0, 0.6); lf.position.set(2.65 + 0.12 * Math.cos(k), 0.55 + 0.05 * (k % 3), 1.9 + 0.12 * Math.sin(k)); lf.rotation.set(0.4 * Math.sin(k), 0, 0.4 * Math.cos(k)); R.add(lf); }
    const posT = ctex(300, 400, (g) => { g.fillStyle = "#fdf6ea"; g.fillRect(0, 0, 300, 400); g.fillStyle = "#f3a995"; g.beginPath(); g.arc(150, 170, 90, 0, 7); g.fill(); g.fillStyle = "#9ed6c0"; g.fillRect(40, 250, 220, 90); g.fillStyle = "#c9b8e8"; g.beginPath(); g.moveTo(60, 120); g.lineTo(130, 40); g.lineTo(200, 120); g.fill(); });
    const pos = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.72), lam({ map: posT })); pos.rotation.y = Math.PI / 2; pos.position.set(-2.98, 1.6, 0.2); R.add(pos);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.22, 18, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.3, 1.25, 1.12) })); lamp.scale.set(1, 0.55, 1); lamp.position.set(0, 2.62, 0.6); R.add(lamp);
    // ---- light: bright afternoon sun from the window side + a soft fill ----
    this.sun = new THREE.DirectionalLight("#fff3e2", 1.35); this.sun.position.set(-3.5, 5.5, 5); this.sun.target.position.set(0.5, 0.6, -1.2);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); const sc = this.sun.shadow.camera as THREE.OrthographicCamera; sc.left = -5; sc.right = 5; sc.top = 5; sc.bottom = -5; sc.near = 0.5; sc.far = 20; this.sun.shadow.bias = -0.0005; this.sun.shadow.radius = 5;
    R.add(this.sun, this.sun.target);
    const winL = new THREE.PointLight("#eaf4ff", 2.2, 5, 1.4); winL.position.set(0.15, 1.6, BACK + 0.8); R.add(winL);
    const doorL = new THREE.PointLight("#fff6e6", 0, 5, 1.4); doorL.position.set(3.6, 1.6, DOOR_Z); R.add(doorL); this.doorL = doorL;
    R.add(new THREE.HemisphereLight("#fffaf2", "#e0cdb4", 1.75));
    this.bedPhone = makePhone(); this.bedPhone.root.position.set(...BEDPHONE); this.bedPhone.root.rotation.set(-Math.PI / 2, 0, 0); R.add(this.bedPhone.root);
    void phong;
  }
  doorL: THREE.PointLight;
  /** 0 = shut, 1 = wide open (swings out into the garden) */
  setDoor(k: number) { this.door.rotation.y = k * 1.55; this.doorL.intensity = 3.5 * Math.min(1, k * 2); }
  update(t: number) { void t; }
}
