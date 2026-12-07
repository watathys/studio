// Ported from the Lantern Pro engine: templates/lantern-pro/familymart-kit/la.ts
// (c) Thys; engine lineage MIT, see packages/renderer/LICENSE and THIRD_PARTY_NOTICES.md. Do not import from the reference folder at runtime.
// FamilyMart short (lantern-pro): a Los Angeles street by day, 2005 (original). A two-lane road along x at z = ROAD_Z,
// a wide sidewalk with fan palms, pastel flat-roofed shops across the road, a painted LA sky.
//  The FAMIMA!! store (FFront "la") at the origin, front facing +z; a pastel neighbour to its left (x ~ -8.2);
//  the giant MEGA MART towering right behind it (MEGA = its front centre), a parking lot with carts to the right;
//  a street lamp with a "LOS ANGELES 2005" banner on the sidewalk (BANNER).
import * as THREE from "three";
import { rnd } from "../../engine/paintkit";
import { lam, box, cyl, sh, ctex } from "../../engine/pockyprops";
import { FFront, makeBannerPost, makeCart, makeMegaMart, makePalm, drawBanner } from "./fmkit";

export const ROAD_Z = 9.5;
export const MEGA: [number, number, number] = [10, 0, -22];      // MEGA MART front centre (front face at z = -22), towering behind the store
export const BANNER: [number, number, number] = [-4.6, 0, 6.2];  // banner lamp base (banner hangs at x + 0.43, y ~ 3.9)
export const CARTS: [number, number, number][] = [[8.0, 0, -3.5], [10.6, 0, -7.0], [13.5, 0, -2.2], [16.8, 0, -9.5], [19.5, 0, -5.0], [23.0, 0, -12.5], [26.0, 0, -6.5], [11.5, 0, -15.0]];
export class LA {
  root = new THREE.Group(); sun: THREE.DirectionalLight; store: FFront; carts: THREE.Group[] = [];
  constructor() {
    const R = this.root;
    const lot = ctex(256, 256, (g) => { g.fillStyle = "#c8beb0"; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 700; i++) { g.fillStyle = ["#d0c6b8", "#beb4a6", "#c4baac"][i % 3]; g.fillRect(256 * rnd(i, 1), 256 * rnd(i, 2), 3, 3); } }, [60, 60]);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), lam({ map: lot })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; R.add(ground);
    const walkT = ctex(256, 128, (g) => { g.fillStyle = "#e0dad0"; g.fillRect(0, 0, 256, 128); g.strokeStyle = "#b8b2a8"; g.lineWidth = 3; for (let x = 0; x <= 256; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 128); g.stroke(); } }, [40, 2]);
    const walk = new THREE.Mesh(new THREE.PlaneGeometry(160, 5.6), lam({ map: walkT })); walk.rotation.x = -Math.PI / 2; walk.position.set(0, 0.015, 3.2); walk.receiveShadow = true; R.add(walk);
    const asph = ctex(256, 64, (g) => { g.fillStyle = "#4e5058"; g.fillRect(0, 0, 256, 64); g.fillStyle = "#f2d860"; g.fillRect(0, 29, 256, 3); g.fillRect(0, 35, 256, 3); }, [80, 1]);
    const road = new THREE.Mesh(new THREE.PlaneGeometry(600, 8), lam({ map: asph })); road.rotation.x = -Math.PI / 2; road.position.set(0, 0.02, ROAD_Z); road.receiveShadow = true; R.add(road);
    R.add(box(600, 0.14, 0.2, lam({ color: "#d8d4cc" }), 0, 0.07, ROAD_Z - 4.1), box(600, 0.14, 0.2, lam({ color: "#d8d4cc" }), 0, 0.07, ROAD_Z + 4.1));
    // parking lot for MEGA MART (asphalt with stall lines), cut into the sidewalk to the right
    const pk = ctex(512, 256, (g) => { g.fillStyle = "#5a5c62"; g.fillRect(0, 0, 512, 256); g.fillStyle = "#f2f2ec"; for (let x = 0; x < 512; x += 46) { g.fillRect(x, 20, 5, 90); g.fillRect(x, 146, 5, 90); } }, [4, 1]);
    const park = new THREE.Mesh(new THREE.PlaneGeometry(26, 21), lam({ map: pk })); park.rotation.x = -Math.PI / 2; park.position.set(18.5, 0.03, -11.4); park.receiveShadow = true; R.add(park);
    // across the road: pastel, flat-roofed shops with awnings (no names)
    const cols = ["#f2d8c0", "#d8e8e4", "#f0e4b0", "#e8c8d0", "#d0dcec", "#f4ece0"], aw = ["#2a8a8a", "#d4632a", "#4a6ab0", "#c83a5a", "#5a9a4a", "#e8a020"];
    for (let i = 0; i < 14; i++) { const x = -80 + i * 12, z = ROAD_Z + 8.5, w = 10.5, hh = 4.2 + 2.2 * rnd(i, 3);
      R.add(box(w, hh, 8, lam({ color: cols[i % 6] }), x, hh / 2, z + 4), box(w + 0.3, 0.3, 8.3, lam({ color: "#f8f4ec" }), x, hh + 0.1, z + 4));
      const a = box(w * 0.8, 0.08, 1.4, lam({ color: aw[i % 6] }), x, 2.7, z - 0.6); a.rotation.x = 0.3; R.add(a);
      R.add(box(w * 0.7, 1.8, 0.06, lam({ color: "#8ab0c8" }), x, 1.3, z - 0.02)); }
    // the FAMIMA!! store + a pastel neighbour on the left
    this.store = new FFront("la"); R.add(this.store.root);
    R.add(box(8, 5.4, 6, lam({ color: "#e8c8a8" }), -8.2, 2.7, -3.02), box(8.3, 0.3, 6.3, lam({ color: "#f6efe2" }), -8.2, 5.5, -3));
    R.add(box(6.0, 1.9, 0.06, lam({ color: "#9ab8d0" }), -8.2, 1.3, 0.0), box(6.6, 0.1, 1.2, lam({ color: "#2a8a8a" }), -8.2, 2.6, 0.5));
    // MEGA MART, carts in the lot, a cart corral
    const mm = makeMegaMart(14); mm.position.set(MEGA[0], 0, MEGA[2]); R.add(mm);
    CARTS.forEach(([x, y, z], i) => { const c = makeCart(i); c.position.set(x, y, z); c.rotation.y = (i % 2 ? 0.3 : -0.4) + 0.2 * rnd(i, 5); R.add(c); this.carts.push(c); });
    // palms: along our sidewalk and across the road
    for (let i = 0; i < 16; i++) { const x = -44 + i * 7.5; if (Math.abs(x - BANNER[0]) < 1.2 || Math.abs(x) < 5) continue; const p = makePalm(8.5 + 3 * rnd(i, 7), i); p.position.set(x, 0, 6.6); R.add(p); }
    for (let i = 0; i < 14; i++) { const p = makePalm(9 + 3.5 * rnd(i, 8), i + 40); p.position.set(-50 + i * 9 + 3, 0, ROAD_Z + 5.6); R.add(p); }
    for (let i = 0; i < 6; i++) { const p = makePalm(12 + 4 * rnd(i, 9), i + 80); p.position.set(-40 + i * 16, 0, -30 - 10 * rnd(i, 10)); R.add(p); }
    // the banner lamp
    const bp = makeBannerPost((g, W, H) => drawBanner(g, W, H, "LOS ANGELES", "2005", "CALIFORNIA", "#1e4a8a"), 6.0); bp.g.position.set(...BANNER); R.add(bp.g);
    // a couple of street lamps
    for (const x of [6.5, -14]) R.add(cyl(0.08, 0.1, 6, lam({ color: "#3a3e48" }), x, 3, 6.0, 8), box(0.9, 0.08, 0.08, lam({ color: "#3a3e48" }), x - 0.4, 5.95, 6.0));
    // sky
    const sky = ctex(512, 1024, (g) => { const gr = g.createLinearGradient(0, 0, 0, 1024); gr.addColorStop(0, "#2a6ad0"); gr.addColorStop(0.55, "#8ac4f2"); gr.addColorStop(0.76, "#f4ecd8"); gr.addColorStop(1, "#f4ecd8"); g.fillStyle = gr; g.fillRect(0, 0, 512, 1024);
      for (let i = 0; i < 5; i++) { g.fillStyle = "rgba(255,255,255,0.85)"; const x = 512 * rnd(i, 4), y = 220 + 220 * rnd(i, 5); for (let k = 0; k < 4; k++) { g.beginPath(); g.ellipse(x + k * 16, y + 5 * Math.sin(k), 26, 10, 0, 0, 7); g.fill(); } }
      g.fillStyle = "#c8b8a8"; g.beginPath(); g.moveTo(0, 790); for (let x = 0; x <= 512; x += 32) g.lineTo(x, 760 - 40 * Math.sin(x * 0.02) - 20 * rnd(x, 6)); g.lineTo(512, 820); g.lineTo(0, 820); g.fill(); });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(500, 32, 16), new THREE.MeshBasicMaterial({ map: sky, side: THREE.BackSide, fog: false })); dome.position.y = -40; R.add(dome);
    this.sun = new THREE.DirectionalLight("#fff0d8", 2.0); this.sun.position.set(-12, 18, 14); this.sun.target.position.set(0, 0, 0);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); const sc = this.sun.shadow.camera as THREE.OrthographicCamera; sc.left = -30; sc.right = 30; sc.top = 30; sc.bottom = -30; sc.near = 1; sc.far = 90; this.sun.shadow.bias = -0.0006; this.sun.shadow.radius = 4;
    R.add(this.sun, this.sun.target, new THREE.HemisphereLight("#e0ecf8", "#b8a888", 1.5));
    sh(R);
  }
  update(t: number) { void t; }
}
