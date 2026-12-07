// Ported from the Lantern Pro engine: templates/lantern-pro/seven-kit/texas.ts
// (c) Thys; engine lineage MIT, see packages/renderer/LICENSE and THIRD_PARTY_NOTICES.md. Do not import from the reference folder at runtime.
// 7-Eleven short (lantern-pro): a 1970s Texas roadside outside Dallas, by day (original). Flat sun-dried prairie to a
// low horizon, a two-lane highway along x at z = ROAD_Z with telephone poles, a gravel lot in front of the store
// (STORE at the origin, front facing +z), a water tower far back-left with DALLAS on its tank, a Texas-style lone-star
// flag on a pole by the lot, a few mesquite trees, a tumbleweed (TUMBLE, rolled by update()).
import * as THREE from "three";
import { rnd } from "../../engine/paintkit";
import { lam, box, cyl, sh, ctex, SANS } from "../../engine/pockyprops";
import { Storefront, T, INKC, makeTruck } from "./konbini";

export const ROAD_Z = 9.5;
export const TOWER: [number, number, number] = [-16, 0, -34];
export const FLAG_AT: [number, number, number] = [-5.4, 0, 3.0];
export const TRUCK_AT: [number, number, number] = [-6.2, 0, 5.2];
export class Texas {
  root = new THREE.Group(); sun: THREE.DirectionalLight; store: Storefront; truck: THREE.Group; tumble: THREE.Group; flag: THREE.Mesh; private flagT: THREE.CanvasTexture;
  constructor() {
    const R = this.root;
    const grass = ctex(256, 256, (g) => { g.fillStyle = "#c8b46a"; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 2600; i++) { g.fillStyle = ["#b8a050", "#d8c880", "#a8984a", "#9aa05a"][i % 4]; g.fillRect(256 * rnd(i, 1), 256 * rnd(i, 2), 2, 5); } }, [60, 60]);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), lam({ map: grass })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; R.add(ground);
    const gravel = ctex(256, 256, (g) => { g.fillStyle = "#a89a88"; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 2200; i++) { g.fillStyle = rnd(i, 3) > 0.5 ? "#8a7e70" : "#c8bcaa"; g.fillRect(256 * rnd(i, 1), 256 * rnd(i, 2), 3, 3); } }, [6, 3]);
    const lot = new THREE.Mesh(new THREE.PlaneGeometry(18, 8), lam({ map: gravel })); lot.rotation.x = -Math.PI / 2; lot.position.set(0, 0.01, 4.2); lot.receiveShadow = true; R.add(lot);
    const asph = ctex(256, 64, (g) => { g.fillStyle = "#4a4a50"; g.fillRect(0, 0, 256, 64); g.fillStyle = "#f2c23a"; for (let x = 0; x < 256; x += 64) g.fillRect(x, 30, 36, 4); }, [80, 1]);
    const road = new THREE.Mesh(new THREE.PlaneGeometry(600, 7), lam({ map: asph })); road.rotation.x = -Math.PI / 2; road.position.set(0, 0.02, ROAD_Z); road.receiveShadow = true; R.add(road);
    this.store = new Storefront("us70"); R.add(this.store.root);
    // telephone poles along the road
    for (let x = -120; x <= 120; x += 22) { R.add(cyl(0.12, 0.14, 7, lam({ color: "#6a4a32" }), x, 3.5, ROAD_Z - 4.2, 8), box(1.6, 0.1, 0.1, lam({ color: "#6a4a32" }), x, 6.6, ROAD_Z - 4.2)); }
    // the water tower with DALLAS on the tank
    const legM = lam({ color: "#a8acb4" }); const [tx, , tz] = TOWER;
    for (const [dx, dz] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) R.add(cyl(0.18, 0.18, 14, legM, tx + dx, 7, tz + dz, 8));
    const tankT = ctex(1024, 256, (g) => { g.fillStyle = "#e8eef4"; g.fillRect(0, 0, 1024, 256); T(g, "DALLAS", 256, 128, 120, "#2a4a8a"); T(g, "DALLAS", 768, 128, 120, "#2a4a8a"); });
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.2, 4.2, 32), lam({ map: tankT })); tank.position.set(tx, 16, tz); tank.rotation.y = -0.6; R.add(tank);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(4.4, 1.8, 32), lam({ color: "#c8ccd4" })); cap.position.set(tx, 19, tz); R.add(cap);
    // mesquite trees
    for (let i = 0; i < 14; i++) { const x = -60 + 120 * rnd(i, 1), z = -8 - 60 * rnd(i, 2); if (Math.abs(x) < 9 && z > -10) continue;
      R.add(cyl(0.12, 0.16, 1.6, lam({ color: "#5a3a26" }), x, 0.8, z, 6)); const c = new THREE.Mesh(new THREE.SphereGeometry(1.4 + rnd(i, 3), 10, 8), lam({ color: ["#7a8a3a", "#6a7a3a", "#8a9a4a"][i % 3] })); c.scale.y = 0.55; c.position.set(x, 2.0, z); R.add(c); }
    // flag on a pole by the lot (lone star, Texas style)
    R.add(cyl(0.05, 0.06, 6.0, lam({ color: "#c8ccd4" }), FLAG_AT[0], 3.0, FLAG_AT[2], 8));
    const fc = document.createElement("canvas"); fc.width = 512; fc.height = 340; this.flagT = new THREE.CanvasTexture(fc); this.flagT.colorSpace = THREE.SRGBColorSpace;
    { const g = fc.getContext("2d")!; g.fillStyle = "#002868"; g.fillRect(0, 0, 170, 340); g.fillStyle = "#fbfbf6"; g.fillRect(170, 0, 342, 170); g.fillStyle = "#bf0a30"; g.fillRect(170, 170, 342, 170);
      g.fillStyle = "#fbfbf6"; g.beginPath(); for (let j = 0; j < 10; j++) { const a = -Math.PI / 2 + (j / 10) * 6.283, r = j % 2 ? 22 : 56; g[j ? "lineTo" : "moveTo"](85 + Math.cos(a) * r, 170 + Math.sin(a) * r); } g.closePath(); g.fill();
      g.strokeStyle = INKC; g.lineWidth = 8; g.strokeRect(4, 4, 504, 332); }
    this.flag = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.06, 12, 4), lam({ map: this.flagT, side: THREE.DoubleSide })); this.flag.position.set(FLAG_AT[0] + 0.82, 5.4, FLAG_AT[2]); R.add(this.flag);
    // a delivery truck parked in the lot (hidden by default)
    this.truck = makeTruck("WEEKLY DELIVERY", "#f4ecd8", "#b8321e"); this.truck.position.set(...TRUCK_AT); this.truck.visible = false; R.add(this.truck);
    // a tumbleweed
    this.tumble = new THREE.Group(); { const m = new THREE.MeshLambertMaterial({ color: "#a8804a", wireframe: true }); const s = new THREE.Mesh(new THREE.IcosahedronGeometry(0.4, 1), m); this.tumble.add(s); const s2 = s.clone(); s2.rotation.set(0.6, 0.3, 0.2); s2.scale.setScalar(0.85); this.tumble.add(s2); }
    this.tumble.visible = false; R.add(this.tumble);
    // sky
    const sky = ctex(512, 1024, (g) => { const gr = g.createLinearGradient(0, 0, 0, 1024); gr.addColorStop(0, "#3a7ad8"); gr.addColorStop(0.62, "#9ac8f0"); gr.addColorStop(0.75, "#f2e6c8"); gr.addColorStop(1, "#f2e6c8"); g.fillStyle = gr; g.fillRect(0, 0, 512, 1024);
      for (let i = 0; i < 9; i++) { g.fillStyle = "rgba(255,255,255,0.85)"; const x = 512 * rnd(i, 4), y = 200 + 260 * rnd(i, 5); for (let k = 0; k < 5; k++) { g.beginPath(); g.ellipse(x + k * 18, y + 6 * Math.sin(k), 30, 14, 0, 0, 7); g.fill(); } } });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(500, 32, 16), new THREE.MeshBasicMaterial({ map: sky, side: THREE.BackSide, fog: false })); dome.position.y = -40; R.add(dome);
    this.sun = new THREE.DirectionalLight("#fff0d8", 1.9); this.sun.position.set(-12, 16, 14); this.sun.target.position.set(0, 0, 0);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); const sc = this.sun.shadow.camera as THREE.OrthographicCamera; sc.left = -16; sc.right = 16; sc.top = 16; sc.bottom = -16; sc.near = 1; sc.far = 70; this.sun.shadow.bias = -0.0006; this.sun.shadow.radius = 4;
    R.add(this.sun, this.sun.target, new THREE.HemisphereLight("#d8e8f8", "#a8905a", 1.5));
    sh(this.store.root); void SANS;
  }
  update(t: number) {
    const pos = (this.flag.geometry as THREE.PlaneGeometry).attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), u = (x + 0.8) / 1.6; pos.setZ(i, 0.12 * u * Math.sin(t * 6 - x * 4)); } pos.needsUpdate = true;
  }
}
