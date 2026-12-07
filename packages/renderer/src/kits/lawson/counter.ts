// Ported from the Lantern Pro engine: templates/lantern-pro/lawson-kit/counter.ts
// (c) Thys; engine lineage MIT, see packages/renderer/LICENSE and THIRD_PARTY_NOTICES.md. Do not import from the reference folder at runtime.
// Lawson short (lantern-pro): inside the Ohio corner store, 1950s-60s (original). Checker floor, cream walls, a back
// wall of wooden shelves stocked with groceries, a plain-words LAWSON'S DAIRY STORE board over them, a wooden counter
// along x (top at TOP_Y, front face at z = 0.35) with the four goods in a row (GOODS: milk, bread, eggs, chip dip), a
// cash register at its right end, a bright shop window on the left wall. The clerk stands behind the counter at CLERK.
import * as THREE from "three";
import { rnd } from "../../engine/paintkit";
import { lam, phong, box, cyl, ctex, Pane } from "../../engine/pockyprops";
import { makeMilkBottle, makeBread, makeEggs, makeDip, drawLSign } from "./lawsonkit";

export const TOP_Y = 1.0;
export const GOODS: [number, number, number][] = [[-1.35, TOP_Y, 0.05], [-0.45, TOP_Y, 0.05], [0.45, TOP_Y, 0.05], [1.35, TOP_Y, 0.05]];
export const CLERK: [number, number, number] = [2.45, 0, -0.75];
export const BACKW = -2.2;
export class Counter {
  root = new THREE.Group(); sun: THREE.DirectionalLight; goods: THREE.Group[] = [];
  constructor() {
    const R = this.root;
    const chk = ctex(256, 256, (g) => { for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { g.fillStyle = (i + j) % 2 ? "#e8e2d4" : "#3a5a8a"; g.fillRect(i * 32, j * 32, 32, 32); } }, [8, 8]);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 10), lam({ map: chk })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; R.add(floor);
    const wall = lam({ color: "#efe6d2" });
    const back = new THREE.Mesh(new THREE.PlaneGeometry(14, 3.4), wall); back.position.set(0, 1.7, BACKW); R.add(back);
    const left = new THREE.Mesh(new THREE.PlaneGeometry(10, 3.4), wall); left.rotation.y = Math.PI / 2; left.position.set(-5, 1.7, 0); R.add(left);
    const right = new THREE.Mesh(new THREE.PlaneGeometry(10, 3.4), wall); right.rotation.y = -Math.PI / 2; right.position.set(5, 1.7, 0); R.add(right);
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(14, 10), lam({ color: "#f6f2e8" })); ceil.rotation.x = Math.PI / 2; ceil.position.y = 3.4; R.add(ceil);
    // shelves on the back wall, stocked (painted fronts)
    // the shelves behind the counter: solid 3D boards and big plain goods (a painted shelf texture shimmered)
    const shw = lam({ color: "#7a5032" }); R.add(box(8.2, 2.4, 0.1, lam({ color: "#e6d6b4" }), 0, 1.25, BACKW + 0.06));
    const cols = ["#f4efe2", "#d89a4a", "#c8504a", "#5a7ab8", "#e8c87a", "#6a9a5a"];
    for (let s2 = 0; s2 < 4; s2++) { const y = 0.25 + s2 * 0.55; R.add(box(8.2, 0.05, 0.42, shw, 0, y, BACKW + 0.3));
      for (let k = 0; k < 14; k++) { const h = 0.26 + 0.1 * rnd(k + s2 * 31, 1), c = lam({ color: cols[(k + s2 * 2) % 6] }), x = -3.8 + k * 0.58;
        R.add(k % 3 === 1 ? cyl(0.13, 0.13, h, c, x, y + 0.025 + h / 2, BACKW + 0.3, 14) : box(0.4, h, 0.28, c, x, y + 0.025 + h / 2, BACKW + 0.3)); } }
    for (const x of [-4.1, 4.1]) R.add(box(0.1, 2.4, 0.45, shw, x, 1.2, BACKW + 0.3));
    const sign = new Pane(4.6, 0.48, 1200, 1.0, false); sign.set("s", (g, W, H) => drawLSign(g, W, H, "oh")); sign.mesh.position.set(0, 2.8, BACKW + 0.04); R.add(sign.mesh);
    // window on the left wall
    const win = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.8), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.45, 1.42, 1.3) })); win.rotation.y = Math.PI / 2; win.position.set(-4.98, 1.6, 0.4); R.add(win);
    R.add(box(0.1, 0.1, 3.5, lam({ color: "#f2ece0" }), -4.95, 0.68, 0.4), box(0.1, 0.1, 3.5, lam({ color: "#f2ece0" }), -4.95, 2.52, 0.4), box(0.1, 1.9, 0.1, lam({ color: "#f2ece0" }), -4.95, 1.6, 0.4));
    // the counter
    const wood = lam({ color: "#8a5a32" }); R.add(box(4.6, TOP_Y - 0.05, 0.7, wood, 0, (TOP_Y - 0.05) / 2, 0));
    R.add(box(4.8, 0.05, 0.82, phong({ color: "#c8a070", specular: "#ffffff", shininess: 40 }), 0, TOP_Y - 0.025, 0.02));
    R.add(box(4.6, 0.08, 0.04, lam({ color: "#c8a050" }), 0, 0.55, 0.36));
    const reg = new THREE.Group(); reg.add(box(0.42, 0.28, 0.36, lam({ color: "#8a8e96" }), 0, 0.14, 0), box(0.36, 0.14, 0.1, lam({ color: "#5a5e68" }), 0, 0.33, -0.08)); reg.position.set(2.1, TOP_Y, -0.05); R.add(reg);
    const mk = [() => makeMilkBottle(1.05), () => makeBread(), () => makeEggs(), () => makeDip()];
    GOODS.forEach((p, i) => { const o = mk[i](); o.position.set(...p); o.rotation.y = i === 1 ? 0.1 : i === 2 ? -0.05 : 0; R.add(o); this.goods.push(o); });
    // two extra milk bottles beside the first
    for (const dx of [-0.13, 0.13]) { const b = makeMilkBottle(1.05); b.position.set(GOODS[0][0] + dx, TOP_Y, GOODS[0][2] - 0.12); R.add(b); }
    this.sun = new THREE.DirectionalLight("#fff2dc", 1.3); this.sun.position.set(-6, 5, 5); this.sun.target.position.set(0, 0.8, 0);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); const sc = this.sun.shadow.camera as THREE.OrthographicCamera; sc.left = -6; sc.right = 6; sc.top = 6; sc.bottom = -6; sc.near = 0.5; sc.far = 30; this.sun.shadow.bias = -0.0005;
    R.add(this.sun, this.sun.target, new THREE.HemisphereLight("#fff4e4", "#8a7a6a", 1.3));
    const pl = new THREE.PointLight("#ffe8c8", 6, 8, 1.5); pl.position.set(0, 3.0, 1.2); R.add(pl);
  }
  update(t: number) { void t; }
}
