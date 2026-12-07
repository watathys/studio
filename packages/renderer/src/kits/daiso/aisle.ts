// Ported from the Lantern Pro engine: templates/lantern-pro/daiso-kit/aisle.ts
// (c) Thys; engine lineage MIT, see packages/renderer/LICENSE and THIRD_PARTY_NOTICES.md. Do not import from the reference folder at runtime.
// Daiso short: a modern 100-yen shop aisle today (original). Bright white light panels, pale floor tiles, two long
// gondola runs along z (fronts at x = +-AISLE/2) packed with colourful goods, a white price strip on every shelf edge
// reading "¥100" over and over, hanging "100円" boards down the aisle, an end cap at the far end (z = END_Z) with a big
// "EVERYTHING 100 YEN" board. Camera lives in the aisle (x in [-0.7, 0.7], y < CEIL - 0.3).
import * as THREE from "three";
import { rnd } from "../../engine/paintkit";
import { lam, box, sh, ctex, SANS, JP, Pane } from "../../engine/pockyprops";
import { T, INKC, RED } from "../seven/konbini";
import { MAG, drawBanner100 } from "./daisokit";

export const AISLE = 2.0, CEIL = 3.1, LEN = 14, END_Z = -LEN + 1.0;
export const SIGN_Z = [-2.2, -6.0, -9.8];
const GC = ["#d4232a", "#3a6ac8", "#f2c23a", "#4aa86a", "#e070a0", "#f08a3a", "#7a5ac8", "#2ab0b8", "#f6f2ea", "#ffb8c8"];
export const draw100 = (g: CanvasRenderingContext2D, W: number, H: number) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, W, H); g.strokeStyle = MAG; g.lineWidth = W * 0.05; g.strokeRect(W * 0.025, W * 0.025, W - W * 0.05, H - W * 0.05);
  T(g, "100円", W / 2, H * 0.46, H * 0.46, RED, JP, "900", "center", W * 0.88); T(g, "EVERYTHING", W / 2, H * 0.82, H * 0.14, INKC, SANS, "900", "center", W * 0.8); };
export class Aisle {
  root = new THREE.Group(); sun: THREE.DirectionalLight; signs: THREE.Group[] = [];
  constructor() {
    const R = this.root;
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(8, LEN + 4), lam({ map: ctex(256, 256, (g) => { g.fillStyle = "#e8e6e0"; g.fillRect(0, 0, 256, 256); g.strokeStyle = "#c8c6c0"; g.lineWidth = 3; g.strokeRect(0, 0, 128, 128); g.strokeRect(128, 128, 128, 128); g.strokeRect(128, 0, 128, 128); g.strokeRect(0, 128, 128, 128); }, [6, 12]) }));
    fl.rotation.x = -Math.PI / 2; fl.position.z = -LEN / 2 + 1; fl.receiveShadow = true; R.add(fl);
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(8, LEN + 4), lam({ color: "#f4f4f2" })); ceil.rotation.x = Math.PI / 2; ceil.position.set(0, CEIL, -LEN / 2 + 1); R.add(ceil);
    for (let z = 0.5; z > -LEN; z -= 2.2) { const p = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.5), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.6, 1.55) })); p.rotation.x = Math.PI / 2; p.position.set(0, CEIL - 0.01, z); R.add(p); }
    // back wall beyond the end cap + side walls behind the runs
    R.add(box(8, CEIL, 0.1, lam({ color: "#f2eee8" }), 0, CEIL / 2, -LEN - 0.5));
    for (const s of [-1, 1]) R.add(box(0.1, CEIL, LEN + 4, lam({ color: "#f2eee8" }), s * 3.2, CEIL / 2, -LEN / 2 + 1));
    // the gondola runs
    const strip = ctex(1024, 64, (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 1024, 64); for (let i = 0; i < 8; i++) { g.fillStyle = RED; g.font = `900 46px ${SANS}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("¥100", 64 + i * 128, 34); } g.fillStyle = MAG; g.fillRect(0, 0, 1024, 6); }, [LEN / 2, 1]);
    const stripM = lam({ map: strip }), shelfM = lam({ color: "#dcdcdc" }), backM = lam({ color: "#e8e8ec" });
    const items: { x: number; y: number; z: number; w: number; h: number; d: number; c: string }[] = [];
    for (const s of [-1, 1]) {
      const fx = s * AISLE / 2, depth = 0.55, cx = fx + s * depth / 2;
      R.add(box(0.04, 2.1, LEN, backM, fx + s * depth, 1.05, -LEN / 2 + 1));
      R.add(box(depth, 0.12, LEN, lam({ color: "#b8b8c0" }), cx, 0.06, -LEN / 2 + 1));
      for (let k = 0; k < 5; k++) { const y = 0.14 + k * 0.4;
        R.add(box(depth, 0.025, LEN, shelfM, cx, y, -LEN / 2 + 1));
        const st = new THREE.Mesh(new THREE.PlaneGeometry(LEN, 0.05), stripM); st.rotation.y = -s * Math.PI / 2; st.position.set(fx + 0.002 * -s, y - 0.01, -LEN / 2 + 1); R.add(st);
        for (let z = 0.9; z > -LEN + 1.1; z -= 0.11 + 0.05 * rnd(k * 999 + z * 13 + s, 1)) { const i = Math.floor(z * 37 + k * 11 + s * 5); const h = 0.12 + 0.18 * rnd(i, 2), w = 0.07 + 0.05 * rnd(i, 3);
          if (rnd(i, 9) < 0.06) continue; items.push({ x: fx + s * (0.12 + 0.12 * rnd(i, 4)), y: y + 0.0125 + h / 2, z, w, h: Math.min(h, 0.34), d: 0.1 + 0.08 * rnd(i, 5), c: GC[Math.abs(i) % GC.length] }); }
      }
      // header board on top of the run
      const hd = new Pane(LEN, 0.36, 2048, 1.0, false); hd.set("h", (g, W, H) => { g.fillStyle = MAG; g.fillRect(0, 0, W, H); for (let i = 0; i < 6; i++) T(g, "100円  ·  DAISO", W * (i + 0.5) / 6, H * 0.55, H * 0.6, "#ffffff", JP, "900"); });
      hd.mesh.rotation.y = -s * Math.PI / 2; hd.mesh.position.set(fx - s * 0.01, 2.28, -LEN / 2 + 1); R.add(hd.mesh, box(0.04, 0.4, LEN, lam({ color: MAG }), fx + s * 0.02, 2.28, -LEN / 2 + 1));
    }
    const ig = new THREE.BoxGeometry(1, 1, 1), im = new THREE.InstancedMesh(ig, new THREE.MeshLambertMaterial({ color: "#ffffff" }), items.length), M = new THREE.Matrix4(), C = new THREE.Color();
    items.forEach((it, i) => { M.makeScale(it.w, it.h, it.d); M.setPosition(it.x, it.y, it.z); im.setMatrixAt(i, M); im.setColorAt(i, C.set(it.c)); }); im.castShadow = true; im.receiveShadow = true; R.add(im);
    // hanging boards (double-sided)
    for (const z of SIGN_Z) { const g = new THREE.Group(); const p1 = new Pane(0.9, 0.75, 600, 1.05, true); p1.set("s", draw100); const p2 = new Pane(0.9, 0.75, 600, 1.05, true); p2.set("s", draw100); p2.mesh.rotation.y = Math.PI; p2.mesh.position.z = -0.012;
      g.add(p1.mesh, p2.mesh, box(0.92, 0.77, 0.008, lam({ color: "#ffffff" }), 0, 0, -0.006)); for (const x of [-0.35, 0.35]) g.add(box(0.006, CEIL - 2.45, 0.006, lam({ color: "#8a8a90" }), x, (CEIL - 2.45) / 2 + 0.375, -0.006));
      g.position.set(0, 2.45, z); R.add(g); this.signs.push(g); }
    // end cap: a big board + a low table of goods
    const ec = new Pane(1.6, 1.3, 900, 1.0, false); ec.set("e", (g, W, H) => drawBanner100(g, W, H)); ec.mesh.position.set(0, 1.55, END_Z - 0.38); R.add(ec.mesh, box(1.7, 1.4, 0.06, lam({ color: MAG }), 0, 1.55, END_Z - 0.44));
    R.add(box(1.8, 0.75, 0.7, lam({ color: "#f4f2ee" }), 0, 0.375, END_Z));
    sh(R);
    R.add(new THREE.AmbientLight("#f4f0ff", 1.1), new THREE.HemisphereLight("#ffffff", "#c8c4bc", 0.6));
    this.sun = new THREE.DirectionalLight("#ffffff", 1.2); this.sun.position.set(0.6, 6, 3); this.sun.target.position.set(0, 0, -4); R.add(this.sun, this.sun.target);
    void INKC;
  }
  update(t: number) { this.signs.forEach((g, i) => { g.rotation.y = 0.04 * Math.sin(t * 0.9 + i); }); }
}
