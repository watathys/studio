// Ported from the Lantern Pro engine: templates/lantern-pro/lawson-kit/ohio.ts
// (c) Thys; engine lineage MIT, see packages/renderer/LICENSE and THIRD_PARTY_NOTICES.md. Do not import from the reference folder at runtime.
// Lawson short (lantern-pro): small-town Ohio by day (original). Green lawns, maple trees, white clapboard houses
// across a two-lane road along x at z = ROAD_Z, a sidewalk, telephone poles, a painted sky with cel clouds.
//  kind "plant"  (1939): a red-brick dairy plant at the origin (front faces +z, 14 m wide, 6 m tall) with a big
//     "LAWSON MILK CO." sign board, an "EST. 1939" board by the door, a loading dock with milk crates (DOCK) and a
//     wooden milk counter under an awning against the front (COUNTER; the seller stands behind its back edge at
//     COUNTER_BACK, customers queue in front), a "MILK BY THE GALLON" card; a white milk truck parked by the dock.
//  kind "corner" (1950s-85): the Ohio brick corner store (LFront "oh") at the origin, a side street along z at
//     x = SIDE_X, a street lamp, a newspaper box (NEWS), a ladder by the sign (hidden), a flatbed truck (hidden).
import * as THREE from "three";
import { rnd } from "../../engine/paintkit";
import { lam, box, cyl, sh, ctex, SANS, Pane } from "../../engine/pockyprops";
import { makeTruck } from "../seven/konbini";
import { LFront, makeMilkCrate, makeNewsBox, makeFlatbed, drawPlate, drawNews85, drawLSign, LBLUE_D, LBLUE } from "./lawsonkit";

export const ROAD_Z = 9.5, SIDE_X = 9.5;
export const DOCK: [number, number, number] = [-5.2, 0, 1.2];
export const COUNTER: [number, number, number] = [3.6, 0, 0.9];       // counter centre (front edge faces +z)
export const COUNTER_BACK = 0.35;                                      // z where the seller stands (behind the counter)
export const NEWS: [number, number, number] = [-4.6, 0, 1.3];
export const EST: [number, number, number] = [-1.6, 2.1, 0.03];        // "EST. 1939" board on the plant front
export class Ohio {
  root = new THREE.Group(); sun: THREE.DirectionalLight; kind: "plant" | "corner";
  store: LFront | null = null; news: Pane | null = null; truck: THREE.Group | null = null; flatbed: THREE.Group | null = null; cargo: Pane | null = null; ladder: THREE.Group | null = null;
  bigSign: Pane | null = null; est: Pane | null = null;
  constructor(kind: "plant" | "corner") {
    this.kind = kind; const R = this.root;
    const grass = ctex(256, 256, (g) => { g.fillStyle = "#6aa84a"; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 900; i++) { g.fillStyle = ["#7ab85a", "#5a983a", "#64a046"][i % 3]; g.fillRect(256 * rnd(i, 1), 256 * rnd(i, 2), 2, 6); } }, [60, 60]);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), lam({ map: grass })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; R.add(ground);
    const walkT = ctex(256, 128, (g) => { g.fillStyle = "#d8d4cc"; g.fillRect(0, 0, 256, 128); g.strokeStyle = "#a8a49c"; g.lineWidth = 3; for (let x = 0; x <= 256; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 128); g.stroke(); } }, [12, 2]);
    const apron = new THREE.Mesh(new THREE.PlaneGeometry(24, 5.6), lam({ map: walkT })); apron.rotation.x = -Math.PI / 2; apron.position.set(0, 0.015, 3.2); apron.receiveShadow = true; R.add(apron);
    const asph = ctex(256, 64, (g) => { g.fillStyle = "#4a4c54"; g.fillRect(0, 0, 256, 64); g.fillStyle = "#f2e6c0"; for (let x = 0; x < 256; x += 64) g.fillRect(x, 30, 36, 4); }, [80, 1]);
    const road = new THREE.Mesh(new THREE.PlaneGeometry(600, 7), lam({ map: asph })); road.rotation.x = -Math.PI / 2; road.position.set(0, 0.02, ROAD_Z); road.receiveShadow = true; R.add(road);
    R.add(box(600, 0.14, 0.2, lam({ color: "#c8c4bc" }), 0, 0.07, ROAD_Z - 3.6));
    for (let x = -120; x <= 120; x += 22) R.add(cyl(0.12, 0.14, 7, lam({ color: "#6a4a32" }), x + 5, 3.5, ROAD_Z - 4.4, 8), box(1.6, 0.1, 0.1, lam({ color: "#6a4a32" }), x + 5, 6.6, ROAD_Z - 4.4));
    // houses across the road (doors face -z), and a few behind
    const cols = ["#f4f0e6", "#e8d8b8", "#d8e4ec", "#f0e0d0", "#e0e8d4", "#f4f0e6"];
    for (let i = 0; i < 12; i++) { const x = -66 + i * 12, z = ROAD_Z + 9.5, c = cols[i % 6]; if (kind === "corner" && Math.abs(x - SIDE_X) < 5) continue;
      R.add(box(8, 5, 7, lam({ color: c }), x, 2.5, z + 3.5));
      for (const s of [-1, 1]) { const r = box(8.6, 0.2, 4.6, lam({ color: ["#5a4a4a", "#4a5a6a", "#6a4a3a"][i % 3] }), x, 6.1, z + 3.5 - s * 1.75); r.rotation.x = -s * 0.55; R.add(r); }
      R.add(box(1.0, 2.0, 0.08, lam({ color: ["#2a4a7a", "#8a2a2a", "#2a6a4a"][i % 3] }), x + 1, 1.0, z - 0.02));
      for (const wx of [-2.4, 2.8]) R.add(box(1.2, 1.2, 0.06, lam({ color: "#9ab8d0" }), x + wx, 2.0, z - 0.02), box(1.2, 1.2, 0.06, lam({ color: "#9ab8d0" }), x + wx, 4.0, z - 0.02)); }
    // maples
    for (let i = 0; i < 30; i++) { const x = -70 + 140 * rnd(i, 1), z = -12 - 50 * rnd(i, 2) + (i % 3 === 0 ? 40 : 0); if (Math.abs(x) < 10 && z > -16 && z < ROAD_Z + 2) continue; if (z > ROAD_Z - 5 && z < ROAD_Z + 18) continue;
      R.add(cyl(0.2, 0.28, 2.6, lam({ color: "#5a3a26" }), x, 1.3, z, 8)); for (let k = 0; k < 3; k++) { const c = new THREE.Mesh(new THREE.SphereGeometry(2.0 - 0.3 * k, 12, 9), lam({ color: ["#4a8a3a", "#5a9a42", "#3e7a34"][(i + k) % 3] })); c.position.set(x + (k - 1) * 0.8, 3.4 + k * 0.7, z + 0.3 * k); R.add(sh(c)); } }
    // street trees on the near verge
    if (kind === "plant") for (const x of [-11, 11]) { R.add(cyl(0.18, 0.24, 2.6, lam({ color: "#5a3a26" }), x, 1.3, 5.6, 8)); for (let k = 0; k < 3; k++) { const c = new THREE.Mesh(new THREE.SphereGeometry(1.7 - 0.25 * k, 12, 9), lam({ color: ["#4a8a3a", "#5a9a42", "#3e7a34"][k] })); c.position.set(x + (k - 1) * 0.7, 3.5 + k * 0.6, 5.6); R.add(sh(c)); } }
    if (kind === "plant") this.buildPlant(); else this.buildCorner();
    // sky
    const sky = ctex(512, 1024, (g) => { const gr = g.createLinearGradient(0, 0, 0, 1024); gr.addColorStop(0, "#3a7ad8"); gr.addColorStop(0.6, "#9ac8f0"); gr.addColorStop(0.76, "#e8f2f6"); gr.addColorStop(1, "#e8f2f6"); g.fillStyle = gr; g.fillRect(0, 0, 512, 1024);
      for (let i = 0; i < 9; i++) { g.fillStyle = "rgba(255,255,255,0.9)"; const x = 512 * rnd(i, 4), y = 200 + 280 * rnd(i, 5); for (let k = 0; k < 5; k++) { g.beginPath(); g.ellipse(x + k * 18, y + 6 * Math.sin(k), 30, 14, 0, 0, 7); g.fill(); } } });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(500, 32, 16), new THREE.MeshBasicMaterial({ map: sky, side: THREE.BackSide, fog: false })); dome.position.y = -40; R.add(dome);
    this.sun = new THREE.DirectionalLight("#fff4e0", 1.9); this.sun.position.set(-12, 16, 14); this.sun.target.position.set(0, 0, 0);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); const sc = this.sun.shadow.camera as THREE.OrthographicCamera; sc.left = -18; sc.right = 18; sc.top = 18; sc.bottom = -18; sc.near = 1; sc.far = 70; this.sun.shadow.bias = -0.0006; this.sun.shadow.radius = 4;
    R.add(this.sun, this.sun.target, new THREE.HemisphereLight("#d8e8f8", "#7a9a5a", 1.5));
  }
  private buildPlant() {
    const R = this.root;
    const brick = ctex(512, 512, (g) => { g.fillStyle = "#a85844"; g.fillRect(0, 0, 512, 512); for (let r = 0; r < 16; r++) for (let c = 0; c < 8; c++) { const x = c * 64 + (r % 2 ? 32 : 0), y = r * 32; g.fillStyle = ["#a0523e", "#b4604a", "#9a4e3a", "#ae5a44"][(r * 3 + c) % 4]; g.fillRect(x + 3, y + 3, 58, 26); } }, [6, 3]);
    const bm = lam({ map: brick });
    R.add(box(14, 6, 10, bm, 0, 3, -5.02), box(14.4, 0.3, 10.4, lam({ color: "#5a4a3a" }), 0, 6.15, -5));
    // a tall chimney stack at the back
    R.add(cyl(0.6, 0.7, 6, bm, 5, 9, -8, 14));
    // the big sign board on the roof edge
    this.bigSign = new Pane(9, 1.3, 1400, 1.0, false); this.bigSign.set("b", (g, W, H) => drawPlate(g, W, H, "LAWSON MILK CO.", "EST. 1939 · CUYAHOGA FALLS, OHIO", "#f6efdc", LBLUE_D)); this.bigSign.mesh.position.set(0, 5.1, 0.06); R.add(this.bigSign.mesh);
    R.add(box(9.2, 1.5, 0.08, lam({ color: "#2a3a5a" }), 0, 5.1, 0.0));
    // windows + a big door
    const winM = lam({ color: "#9ab8d0" }), trim = lam({ color: "#f2ece0" });
    for (const x of [-5.5, -3.4, 5.6]) R.add(box(1.4, 1.5, 0.08, trim, x, 3.3, 0.02), box(1.2, 1.3, 0.1, winM, x, 3.3, 0.03));
    R.add(box(2.2, 2.6, 0.08, trim, 0.9, 1.3, 0.02), box(2.0, 2.45, 0.1, lam({ color: "#5a3a26" }), 0.9, 1.25, 0.04));
    this.est = new Pane(1.2, 1.44, 600, 1.0, false); this.est.set("e", (g, W, H) => { g.fillStyle = "#f6efdc"; g.fillRect(0, 0, W, H); g.strokeStyle = LBLUE_D; g.lineWidth = W * 0.04; g.strokeRect(W * 0.04, W * 0.04, W - W * 0.08, H - W * 0.08); const T2 = (s: string, y: number, sz: number, c: string) => { g.font = `900 ${sz}px ${SANS}`; g.fillStyle = c; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(s, W / 2, y); };
      T2("EST.", H * 0.24, H * 0.13, LBLUE_D); T2("1939", H * 0.5, H * 0.3, "#c8282e"); T2("LAWSON", H * 0.76, H * 0.11, LBLUE_D); T2("MILK CO.", H * 0.88, H * 0.09, LBLUE_D); });
    this.est.mesh.position.set(...EST); this.est.mesh.position.z = 0.07; R.add(this.est.mesh); R.add(box(1.3, 1.54, 0.05, lam({ color: "#2a3a5a" }), EST[0], EST[1], 0.03));
    // loading dock + crates
    R.add(box(4.2, 1.1, 2.4, lam({ color: "#8a8478" }), DOCK[0], 0.55, DOCK[2] - 0.4));
    for (let k = 0; k < 8; k++) { const c = makeMilkCrate(k); c.position.set(DOCK[0] - 1.5 + (k % 4) * 0.48, 1.1 + Math.floor(k / 4) * 0.29, DOCK[2] - 0.2 - (k % 2) * 0.05); c.rotation.y = 0.05 * Math.sin(k); R.add(c); }
    for (let k = 0; k < 6; k++) { const c = makeMilkCrate(k + 9); c.position.set(DOCK[0] + 2.4 + (k % 2) * 0.46, Math.floor(k / 2) * 0.29, DOCK[2] + 0.7); R.add(c); }
    // the milk counter under a striped awning
    const [cx, , cz] = COUNTER; const wood = lam({ color: "#8a5a32" });
    R.add(box(3.0, 1.0, 0.6, wood, cx, 0.5, cz), box(3.2, 0.06, 0.75, lam({ color: "#c89a62" }), cx, 1.03, cz));
    for (let k = 0; k < 7; k++) { const c = makeMilkCrate(k + 20); c.position.set(cx - 1.25 + k * 0.42, 1.06, cz + 0.02); c.scale.setScalar(0.92); R.add(c); }
    const awT = ctex(512, 128, (g) => { for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? "#fbfaf4" : LBLUE; g.fillRect(i * 32, 0, 32, 128); } });
    const aw = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 1.3), lam({ map: awT, side: THREE.DoubleSide })); aw.rotation.x = -1.05; aw.position.set(cx, 2.75, 0.55); R.add(aw);
    for (const dx of [-1.7, 1.7]) R.add(box(0.08, 2.5, 0.08, trim, cx + dx, 1.25, cz + 0.55));
    const card = new Pane(1.3, 0.62, 600, 1.0, false); card.set("c", (g, W, H) => drawPlate(g, W, H, "MILK", "BY THE GALLON", "#fbfaf4", LBLUE_D)); card.mesh.position.set(cx, 2.15, 0.08); R.add(card.mesh);
    // the milk truck by the dock
    this.truck = makeTruck("LAWSON MILK CO.", "#fbfaf4", LBLUE_D); this.truck.position.set(-9.6, 0, 3.4); this.truck.rotation.y = 0.1; R.add(this.truck);
    sh(R);
  }
  private buildCorner() {
    const R = this.root;
    this.store = new LFront("oh"); R.add(this.store.root);
    // neighbours: a brick block to the left, a gas-station-ish lot to the right
    R.add(box(8, 6.4, 6, lam({ color: "#9a6a52" }), -8.2, 3.2, -3.02), box(8.2, 0.3, 6.2, lam({ color: "#5a4a3a" }), -8.2, 6.5, -3));
    for (const x of [-10.4, -8.2, -6.0]) R.add(box(1.2, 1.3, 0.08, lam({ color: "#9ab8d0" }), x, 4.4, 0.0), box(1.2, 1.6, 0.08, lam({ color: "#e8e0c8" }), x, 1.4, 0.0));
    const sideRoad = new THREE.Mesh(new THREE.PlaneGeometry(7, 80), lam({ color: "#4a4c54" })); sideRoad.rotation.x = -Math.PI / 2; sideRoad.position.set(SIDE_X, 0.018, -30); R.add(sideRoad);
    // street lamp
    R.add(cyl(0.08, 0.1, 5.2, lam({ color: "#3a3e48" }), 5.4, 2.6, 5.2, 8), box(0.9, 0.08, 0.08, lam({ color: "#3a3e48" }), 5.0, 5.15, 5.2), box(0.4, 0.2, 0.3, lam({ color: "#f2ece0" }), 4.6, 5.05, 5.2));
    // the newspaper box
    this.news = new Pane(0.4, 0.5, 400, 1.0, false); this.news.set("n", (g, W, H) => drawNews85(g, W, H));
    const nb = makeNewsBox(this.news); nb.position.set(...NEWS); nb.rotation.y = 0.25; R.add(nb);
    // a ladder against the fascia (hidden until the rename)
    this.ladder = new THREE.Group(); const lm = lam({ color: "#c8a050" });
    for (const dx of [-0.25, 0.25]) { const r = box(0.06, 3.4, 0.06, lm, dx, 1.65, 0.6); r.rotation.x = -0.16; this.ladder.add(r); }
    for (let k = 0; k < 9; k++) { const r = box(0.5, 0.04, 0.04, lm, 0, 0.3 + k * 0.36, 0.86 - k * 0.058); this.ladder.add(r); }
    this.ladder.position.set(2.6, 0, 0); this.ladder.visible = false; R.add(this.ladder);
    // a flatbed truck (hidden) that carries the old sign away down the road
    this.cargo = new Pane(3.8, 0.4, 900, 1.0, false); this.cargo.set("c", (g, W, H) => drawLSign(g, W, H, "oh"));
    this.flatbed = makeFlatbed(this.cargo); this.flatbed.visible = false; R.add(this.flatbed);
    sh(R);
  }
  update(t: number) { void t; }
}
