// Ported from the Lantern Pro engine: templates/lantern-pro/kfc-kit/lot.ts
// (c) Thys; engine lineage MIT, see packages/renderer/LICENSE and THIRD_PARTY_NOTICES.md. Do not import from the reference folder at runtime.
// KFC Christmas short (lantern-pro): a free-standing KFC on Christmas Eve, tonight (original). The store (KFront "now",
// front face at z = 0 facing +z, 8 x 6 m box) stands in a parking lot with a striped hip roof and string lights round
// the eaves; a tall pole sign (POLE); lamp posts; a danchi apartment block behind on the left (BLOCK: every lit window a
// family with a barrel); other homes and a navy sky beyond. The queue path QUEUE runs from the door along the front,
// round the right side and along the back (crowd cards are placed on it by the composition).
import * as THREE from "three";
import { rnd } from "../../engine/paintkit";
import { lam, phong, box, cyl, sh, ctex } from "../../engine/pockyprops";
import { KFront, stripeRoof, bulbString, twinkle, blockTex, card, BarrelTree, SnowFall, KRED, KWHITE } from "./kfckit";
import { T } from "../seven/konbini";

export const POLE: [number, number, number] = [6.2, 0, 4.2];
export const TREE_LOT: [number, number, number] = [-6.6, 0, 6.8];
export const BLOCK: [number, number, number] = [-9, 0, -20];        // the danchi block's front-face centre (faces +z)
export const BLOCK_W = 22, BLOCK_H = 16;
/** the queue: from the door along the front (z 1.3), round the right corner, along the right side, along the back */
export const queuePts = (): [number, number, number][] => {
  const out: [number, number, number][] = []; let i = 0;
  for (let x = 1.0; x <= 4.6; x += 0.62) out.push([x, 1.35 + 0.08 * Math.sin(i * 1.7), i++]);
  for (let z = 0.6; z >= -6.4; z -= 0.62) out.push([5.0 + 0.08 * Math.sin(i * 1.3), z, i++]);
  for (let x = 4.4; x >= -4.6; x -= 0.62) out.push([x, -6.9 - 0.08 * Math.sin(i * 1.1), i++]);
  for (let x = -5.2; x >= -12.0; x -= 0.62) out.push([x, -6.9 - 0.1 * Math.sin(i * 1.2), i++]);
  for (let z = -7.6; z >= -19; z -= 0.62) out.push([-12.6 + 0.1 * Math.sin(i * 1.3), z, i++]);
  return out;
};
export class Lot {
  root = new THREE.Group(); sun: THREE.DirectionalLight; store: KFront; tree: BarrelTree; snow: SnowFall; private lights: THREE.Mesh[] = [];
  constructor() {
    const R = this.root;
    // ground: asphalt with parking lines, a pavement strip in front
    const asph = ctex(256, 256, (g) => { g.fillStyle = "#2c2c36"; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 1600; i++) { g.fillStyle = rnd(i, 1) > 0.5 ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.12)"; g.fillRect(256 * rnd(i, 2), 256 * rnd(i, 3), 2, 2); } }, [20, 20]);
    const gr = new THREE.Mesh(new THREE.PlaneGeometry(140, 140), phong({ map: asph, specular: "#6a5a88", shininess: 40 })); gr.rotation.x = -Math.PI / 2; gr.position.z = -10; gr.receiveShadow = true; R.add(gr);
    const paint = lam({ color: "#d8d8d4" });
    for (let k = 0; k < 7; k++) { const l = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 4.8), paint); l.rotation.x = -Math.PI / 2; l.position.set(-9 + k * 2.6, 0.005, 6.0); R.add(l); }
    const pav = new THREE.Mesh(new THREE.PlaneGeometry(10.4, 2.4), lam({ color: "#5a5662" })); pav.rotation.x = -Math.PI / 2; pav.position.set(0, 0.01, 1.2); pav.receiveShadow = true; R.add(pav);
    const pavR = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 9.4), lam({ color: "#5a5662" })); pavR.rotation.x = -Math.PI / 2; pavR.position.set(5.0, 0.012, -3.0); pavR.receiveShadow = true; R.add(pavR);
    const pavB = new THREE.Mesh(new THREE.PlaneGeometry(12, 1.8), lam({ color: "#5a5662" })); pavB.rotation.x = -Math.PI / 2; pavB.position.set(0, 0.011, -6.9); pavB.receiveShadow = true; R.add(pavB);
    // ---- the store: front + side/back walls painted, striped hip roof, eave lights ----
    this.store = new KFront("now"); R.add(this.store.root);
    const sideT = ctex(512, 256, (g) => { g.fillStyle = "#f2efe6"; g.fillRect(0, 0, 512, 256); g.fillStyle = KRED; g.fillRect(0, 196, 512, 26); g.fillStyle = "#ffe8b0"; for (let k = 0; k < 3; k++) g.fillRect(60 + k * 160, 70, 90, 90); g.strokeStyle = "#3a3e48"; g.lineWidth = 6; for (let k = 0; k < 3; k++) g.strokeRect(60 + k * 160, 70, 90, 90); });
    for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(6.0, 3.4), new THREE.MeshLambertMaterial({ map: sideT, emissive: new THREE.Color(0.12, 0.1, 0.06) })); w.rotation.y = s * Math.PI / 2; w.position.set(s * 4.02, 1.7, -3.02); R.add(w); }
    const bk = new THREE.Mesh(new THREE.PlaneGeometry(8.0, 3.4), lam({ map: sideT })); bk.rotation.y = Math.PI; bk.position.set(0, 1.7, -6.04); R.add(bk);
    const roof = stripeRoof(8.6, 6.6, 3.57, 1.1); roof.position.set(0, 0, -3.0); R.add(roof);
    const e = 3.6; bulbString(R, new THREE.Vector3(-4.3, e, 0.32), new THREE.Vector3(4.3, e, 0.32), 46, 0.045, this.lights);
    bulbString(R, new THREE.Vector3(4.32, e, 0.3), new THREE.Vector3(4.32, e, -6.3), 34, 0.045, this.lights);
    bulbString(R, new THREE.Vector3(-4.32, e, 0.3), new THREE.Vector3(-4.32, e, -6.3), 34, 0.045, this.lights);
    bulbString(R, new THREE.Vector3(-4.3, e, -6.32), new THREE.Vector3(4.3, e, -6.32), 46, 0.045, this.lights);
    // a warm wash in front of the windows
    const wash = new THREE.PointLight("#ffd8a8", 26, 12, 1.3); wash.position.set(0, 2.6, 3.0); R.add(wash);
    const washR = new THREE.PointLight("#ffd8a8", 14, 10, 1.4); washR.position.set(6.0, 2.6, -3.0); R.add(washR);
    // ---- the pole sign ----
    const [px, , pz] = POLE; R.add(cyl(0.12, 0.14, 6.6, lam({ color: "#8a8e96" }), px, 3.3, pz, 10));
    const ps = card(2.2, 1.4, (g, W, H) => { g.fillStyle = KRED; g.fillRect(0, 0, W, H); g.fillStyle = KWHITE; g.fillRect(W * 0.04, H * 0.06, W * 0.92, H * 0.88); g.fillStyle = KRED; g.fillRect(W * 0.08, H * 0.12, W * 0.84, H * 0.5);
      T(g, "KFC", W / 2, H * 0.4, H * 0.42, KWHITE); T(g, "ケンタッキー", W / 2, H * 0.78, H * 0.18, KRED, "Hiragino Sans, Noto Sans JP, sans-serif"); }, true, 1.5);
    ps.position.set(px, 6.0, pz + 0.12); R.add(ps); const ps2 = ps.clone(); ps2.rotation.y = Math.PI; ps2.position.z = pz - 0.12; R.add(ps2); R.add(box(2.3, 1.5, 0.2, lam({ color: "#3a3e48" }), px, 6.0, pz));
    // ---- lamp posts ----
    for (const [x, z] of [[-6.4, 2.6], [-6.0, -5.0], [8.6, -2.0], [2.0, 8.6]] as [number, number][]) {
      R.add(cyl(0.06, 0.08, 4.6, lam({ color: "#3a3e48" }), x, 2.3, z, 8)); const hd = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 2.3, 1.7) })); hd.position.set(x, 4.7, z); R.add(hd);
      const L = new THREE.PointLight("#ffd8a8", 12, 11, 1.5); L.position.set(x, 4.5, z); R.add(L); }
    // ---- the danchi block (left behind) + other buildings + sky ----
    const bt = blockTex(14, 9, 3);
    const block = new THREE.Mesh(new THREE.BoxGeometry(BLOCK_W, BLOCK_H, 8), [lam({ color: "#a8a098" }), lam({ color: "#a8a098" }), lam({ color: "#8a8278" }), lam({ color: "#8a8278" }),
      new THREE.MeshLambertMaterial({ map: bt.col, emissive: new THREE.Color(1.15, 1.05, 0.9), emissiveMap: bt.em }), lam({ color: "#a8a098" })]);
    block.position.set(BLOCK[0], BLOCK_H / 2, BLOCK[2] - 4); R.add(block);
    for (let i = 0; i < 9; i++) { const w = 6 + 6 * rnd(i, 1), h = 5 + 12 * rnd(i, 2), x = -40 + i * 11 + 4 * rnd(i, 3), z = -42 - 10 * rnd(i, 4);
      const t2 = blockTex(Math.max(3, Math.round(w / 1.6)), Math.max(2, Math.round(h / 1.8)), 20 + i);
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 6), [lam({ color: "#3a3a4e" }), lam({ color: "#3a3a4e" }), lam({ color: "#2e2e40" }), lam({ color: "#2e2e40" }), new THREE.MeshLambertMaterial({ map: t2.col, color: "#6a6a7a", emissive: new THREE.Color(0.9, 0.82, 0.7), emissiveMap: t2.em }), lam({ color: "#3a3a4e" })]);
      m.position.set(x, h / 2, z); R.add(m); }
    const skyT = ctex(1024, 512, (g) => { const s = g.createLinearGradient(0, 0, 0, 512); s.addColorStop(0, "#0c1030"); s.addColorStop(0.7, "#2a2a5a"); s.addColorStop(1, "#4a3a6a"); g.fillStyle = s; g.fillRect(0, 0, 1024, 512); g.fillStyle = "rgba(255,255,255,0.85)"; for (let i = 0; i < 120; i++) { g.beginPath(); g.arc(1024 * rnd(i, 5), 340 * rnd(i, 6), 1.2 + rnd(i, 7), 0, 7); g.fill(); } });
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(400, 150), new THREE.MeshBasicMaterial({ map: skyT, fog: false })); sky.position.set(0, 50, -110); R.add(sky);
    for (const s of [-1, 1]) { const sd = new THREE.Mesh(new THREE.PlaneGeometry(260, 150), new THREE.MeshBasicMaterial({ map: skyT, fog: false })); sd.rotation.y = -s * Math.PI / 2; sd.position.set(s * 90, 50, -10); R.add(sd); }
    // ---- the barrel Christmas tree + falling snow ----
    this.tree = new BarrelTree(2.3, 10, 1.5); this.tree.root.position.set(...TREE_LOT); R.add(this.tree.root);
    const tl = new THREE.PointLight("#ffd8a8", 16, 10, 1.4); tl.position.set(TREE_LOT[0] + 2.5, 3.0, TREE_LOT[2] + 3.0); R.add(tl);
    this.snow = new SnowFall(3200, 60, 24, 70, 0, 4); R.add(this.snow.points);
    // ---- light ----
    R.add(new THREE.AmbientLight("#5a4a8a", 0.7));
    const hemi = new THREE.HemisphereLight("#6a6aa8", "#2a2030", 0.6); R.add(hemi);
    this.sun = new THREE.DirectionalLight("#c8c8ff", 0.9); this.sun.position.set(-8, 14, 10); this.sun.target.position.set(0, 0, -2); R.add(this.sun, this.sun.target);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); const c = this.sun.shadow.camera as THREE.OrthographicCamera; c.left = -16; c.right = 16; c.top = 16; c.bottom = -16; this.sun.shadow.bias = -0.0008;
    sh(roof);
  }
  update(t: number) { twinkle(this.lights, t); this.store.update(t); this.tree.update(t); this.snow.update(t); }
}
