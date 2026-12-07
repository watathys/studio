// Ported from the Lantern Pro engine: templates/lantern-pro/kfc-kit/inside.ts
// (c) Thys; engine lineage MIT, see packages/renderer/LICENSE and THIRD_PARTY_NOTICES.md. Do not import from the reference folder at runtime.
// KFC Christmas short (lantern-pro): two interiors (original).
//  KInside: inside the store. A counter along x (top TOP_Y, front face z = 0.35) with a register at its right end; the
//    manager behind it (MGR_AT); pressure fryers and a warming case on the back wall (z BACKW, red-and-white striped
//    dado), a glowing menu board over them, a wall board at BOARD_AT (era "70": the turkey-vs-chicken poster; "now": the
//    daily-sales chart). Era "now" adds string lights, a tree on the counter end and a wall of reserved barrels.
//  Studio: a quiet interview room years later: dark wood, bookshelves, a lamp, an ON AIR light, a desk with a cloth to
//    the floor (DESK_Y) and a mic on it; the speaker sits behind it (SEAT) with a chair back behind him.
import * as THREE from "three";
import { rnd } from "../../engine/paintkit";
import { lam, phong, box, cyl, sh, ctex, Pane } from "../../engine/pockyprops";
import { Barrel, makeMic, bulbString, twinkle, stripeTex, KRED, KWHITE, CRUST, CRUST_D } from "./kfckit";
import { T, INKC } from "../seven/konbini";

export const TOP_Y = 1.0;
export const BACKW = -2.4;
export const MGR_AT: [number, number, number] = [-0.55, 0, -0.75];
export const BARREL_C: [number, number, number] = [0.45, TOP_Y, 0.02];
export const BOARD_AT: [number, number, number] = [2.35, 1.62, BACKW + 0.06];
export const MENU_AT: [number, number, number] = [-0.6, 2.5, BACKW + 0.06];
export class KInside {
  root = new THREE.Group(); sun: THREE.DirectionalLight; board: Pane; menu: Pane; barrel: Barrel; era: "70" | "now" = "70";
  private now = new THREE.Group(); private old = new THREE.Group(); private lights: THREE.Mesh[] = [];
  constructor() {
    const R = this.root; R.add(this.now, this.old);
    const tile = ctex(256, 256, (g) => { for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { g.fillStyle = (i + j) % 2 ? "#e8dcc4" : "#a8423a"; g.fillRect(i * 32, j * 32, 32, 32); } }, [7, 5]);
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(12, 9), lam({ map: tile })); fl.rotation.x = -Math.PI / 2; fl.position.z = 1.5; fl.receiveShadow = true; R.add(fl);
    const cream = lam({ color: "#f2e8d4" }), H = 3.2;
    const back = new THREE.Mesh(new THREE.PlaneGeometry(12, H), cream); back.position.set(0, H / 2, BACKW); back.receiveShadow = true; R.add(back);
    const dado = new THREE.Mesh(new THREE.PlaneGeometry(12, 1.25), lam({ map: stripeTex(60, 2048, 128, KRED, KWHITE, false) })); dado.position.set(0, 0.625, BACKW + 0.01); R.add(dado);
    R.add(box(12, 0.06, 0.05, lam({ color: "#5a3a26" }), 0, 1.27, BACKW + 0.03));
    for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(9, H), cream); w.rotation.y = -s * Math.PI / 2; w.position.set(s * 5, H / 2, 1.5); R.add(w); }
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(12, 9), lam({ color: "#f8f4ea" })); ceil.rotation.x = Math.PI / 2; ceil.position.set(0, H, 1.5); R.add(ceil);
    // a shop window on the left wall (day street for 1970, night for now)
    const winM = (night: boolean) => new THREE.MeshBasicMaterial({ map: ctex(512, 320, (g) => { const gr = g.createLinearGradient(0, 0, 0, 320); gr.addColorStop(0, night ? "#141a3a" : "#9ac8ec"); gr.addColorStop(1, night ? "#3a2a5a" : "#e8f2f8"); g.fillStyle = gr; g.fillRect(0, 0, 512, 320);
      for (let i = 0; i < 6; i++) { const x = i * 90, h = 120 + 90 * rnd(i, 3); g.fillStyle = night ? "#2a2a44" : "#d8ccb8"; g.fillRect(x, 320 - h, 84, h); g.fillStyle = night ? "#ffc870" : "rgba(80,100,130,0.4)"; for (let r = 0; r < 3; r++) g.fillRect(x + 14, 330 - h + r * 36, 22, 20); } }), color: new THREE.Color(1.2, 1.2, 1.2) });
    for (const [grp, night] of [[this.old, false], [this.now, true]] as [THREE.Group, boolean][]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 1.6), winM(night)); w.rotation.y = Math.PI / 2; w.position.set(-4.98, 1.6, 0.8); grp.add(w); }
    // ---- counter ----
    const cf = lam({ map: ctex(512, 128, (g) => { g.fillStyle = KRED; g.fillRect(0, 0, 512, 128); g.fillStyle = KWHITE; g.fillRect(0, 20, 512, 10); g.fillRect(0, 98, 512, 10); }, [3, 1]) });
    R.add(box(5.2, TOP_Y - 0.04, 0.7, [cf, cf, lam({ color: "#e8e2d4" }), cf, cf, cf], -0.3, (TOP_Y - 0.04) / 2, 0));
    R.add(box(5.3, 0.04, 0.78, lam({ color: "#f4f0e6" }), -0.3, TOP_Y - 0.02, 0));
    { const reg = new THREE.Group(); reg.position.set(1.75, TOP_Y, -0.05); R.add(reg); reg.add(box(0.42, 0.22, 0.36, lam({ color: "#5a5e68" }), 0, 0.11, 0)); const sc = box(0.3, 0.16, 0.03, lam({ color: "#2a3a3a" }), 0, 0.32, -0.08); sc.rotation.x = -0.3; reg.add(sc); reg.add(box(0.36, 0.02, 0.2, lam({ color: "#c8ccd4" }), 0, 0.23, 0.06)); }
    // ---- back wall: fryers, warming case, menu board, the wall board ----
    const steel = phong({ color: "#c8ccd4", specular: "#ffffff", shininess: 60 });
    for (let k = 0; k < 2; k++) { const x = -2.6 + k * 0.85; R.add(box(0.72, 1.0, 0.7, steel, x, 0.5, BACKW + 0.4)); R.add(box(0.6, 0.06, 0.6, lam({ color: "#4a4e58" }), x, 1.03, BACKW + 0.4)); R.add(cyl(0.2, 0.2, 0.3, steel, x, 1.2, BACKW + 0.4, 20)); R.add(box(0.06, 0.1, 0.25, lam({ color: "#2a2a30" }), x, 1.4, BACKW + 0.4)); }
    { const x = -0.6; R.add(box(1.3, 0.9, 0.6, steel, x, 0.45, BACKW + 0.35)); const glass = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.5, 0.5), phong({ color: "#fff2d8", transparent: true, opacity: 0.25, specular: "#ffffff", shininess: 120, depthWrite: false })); glass.position.set(x, 1.15, BACKW + 0.35); R.add(glass);
      const lt = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.46), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.25, 0.8) })); lt.position.set(x, 1.15, BACKW + 0.1); R.add(lt);
      for (let i = 0; i < 12; i++) { const p = new THREE.Mesh(new THREE.IcosahedronGeometry(0.06, 1), lam({ color: i % 3 ? CRUST : CRUST_D })); p.scale.set(1.3, 0.75, 0.9); p.position.set(x - 0.5 + (i % 6) * 0.2, 0.95 + 0.04 * Math.floor(i / 6), BACKW + 0.22 + 0.16 * Math.floor(i / 6)); R.add(p); }
      R.add(box(1.3, 0.04, 0.6, steel, x, 1.42, BACKW + 0.35)); }
    this.menu = new Pane(3.0, 0.78, 1400, 1.25, true); this.menu.mesh.position.set(...MENU_AT); R.add(this.menu.mesh, box(3.12, 0.9, 0.06, lam({ color: "#3a2a24" }), MENU_AT[0], MENU_AT[1], BACKW + 0.02));
    this.menu.set("m", (g, W, Hh) => { g.fillStyle = "#2a1e1a"; g.fillRect(0, 0, W, Hh); const cols: [string, string][] = [["フライドチキン", "FRIED CHICKEN"], ["ビスケット", "BISCUITS"], ["コールスロー", "COLESLAW"]];
      cols.forEach(([j, e], i) => { const x = W * (0.17 + i * 0.33); T(g, j, x, Hh * 0.42, Hh * 0.2, "#ffe8b0", "Hiragino Sans, Noto Sans JP, sans-serif", "900", "center", W * 0.3); T(g, e, x, Hh * 0.72, Hh * 0.13, "#ffffff", undefined, "900", "center", W * 0.3); });
      g.fillStyle = KRED; g.fillRect(0, 0, W, Hh * 0.08); g.fillRect(0, Hh * 0.92, W, Hh * 0.08); });
    this.board = new Pane(0.9, 1.2, 800, 1.0, true); this.board.mesh.position.set(...BOARD_AT); R.add(this.board.mesh, box(0.98, 1.28, 0.04, lam({ color: "#5a3a26" }), BOARD_AT[0], BOARD_AT[1], BACKW + 0.02));
    (this.board.mesh.material as THREE.MeshBasicMaterial).color.setScalar(0.95);
    // ---- the barrel on the counter ----
    this.barrel = new Barrel(1.15); this.barrel.root.position.set(...BARREL_C); R.add(this.barrel.root);
    // ---- now: lights, a tree on the counter end, a wall of reserved barrels with name tags ----
    bulbString(this.now, new THREE.Vector3(MENU_AT[0] - 1.6, 2.95, BACKW + 0.1), new THREE.Vector3(MENU_AT[0] + 1.6, 2.95, BACKW + 0.1), 24, 0.03, this.lights);
    bulbString(this.now, new THREE.Vector3(-2.9, TOP_Y + 0.02, 0.37), new THREE.Vector3(2.3, TOP_Y + 0.02, 0.37), 30, 0.025, this.lights);
    { const cx = -2.6, cz = 0.0; for (let k = 0; k < 3; k++) { const cone = new THREE.Mesh(new THREE.ConeGeometry(0.22 - k * 0.05, 0.26, 14), lam({ color: "#2a7a3e" })); cone.position.set(cx, TOP_Y + 0.14 + k * 0.14, cz); this.now.add(sh(cone)); }
      const st = new THREE.Mesh(new THREE.OctahedronGeometry(0.04, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 2.2, 0.8) })); st.position.set(cx, TOP_Y + 0.5, cz); this.now.add(st); }
    const shelf = lam({ color: "#7a5032" });
    for (let r = 0; r < 3; r++) { const y = 0.12 + r * 0.5; this.now.add(box(2.0, 0.04, 0.42, shelf, 0.85, y, BACKW + 0.25));
      for (let k = 0; k < 5; k++) { const b = new Barrel(0.9); b.root.position.set(0.1 + k * 0.38, y + 0.02, BACKW + 0.26); this.now.add(b.root);
        const tag = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.07), lam({ map: ctex(120, 70, (g) => { g.fillStyle = "#fffbe8"; g.fillRect(0, 0, 120, 70); g.fillStyle = INKC; g.font = "700 22px Helvetica"; g.textAlign = "center"; g.fillText(["田中", "佐藤", "鈴木", "高橋", "伊藤", "渡辺"][(k + r * 2) % 6], 60, 44); }) }));
        tag.position.set(0.1 + k * 0.38, y + 0.17, BACKW + 0.43); this.now.add(tag); } }
    this.now.position.set(0, 0, 0);
    // ---- light ----
    R.add(new THREE.AmbientLight("#a89ab8", 0.55));
    const top = new THREE.PointLight("#fff0d8", 10, 10, 1.3); top.position.set(0, 2.9, 1.2); R.add(top);
    this.sun = new THREE.DirectionalLight("#fff2dc", 1.6); this.sun.position.set(-2.5, 4.5, 4.5); this.sun.target.position.set(0, 0.8, -0.8); R.add(this.sun, this.sun.target);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); const c = this.sun.shadow.camera as THREE.OrthographicCamera; c.left = -6; c.right = 6; c.top = 6; c.bottom = -6; this.sun.shadow.bias = -0.0008; this.sun.shadow.radius = 4;
    this.setEra("70");
  }
  setEra(e: "70" | "now") { this.era = e; this.now.visible = e === "now"; this.old.visible = e === "70"; }
  update(t: number) { twinkle(this.lights, t); }
}

export const DESK_Y = 0.76;
export const SEAT: [number, number, number] = [0, -0.02, -0.72];
export const MIC_AT: [number, number, number] = [0.42, DESK_Y, -0.05];
export class Studio {
  root = new THREE.Group(); sun: THREE.DirectionalLight;
  constructor() {
    const R = this.root, H = 2.8, BK = -2.4;
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), lam({ map: ctex(256, 256, (g) => { g.fillStyle = "#5a3a2a"; g.fillRect(0, 0, 256, 256); g.strokeStyle = "#4a2e20"; g.lineWidth = 3; for (let i = 0; i < 8; i++) { g.beginPath(); g.moveTo(0, i * 32); g.lineTo(256, i * 32); g.stroke(); } }, [3, 3]) }));
    fl.rotation.x = -Math.PI / 2; fl.position.z = 1.5; fl.receiveShadow = true; R.add(fl);
    const wallM = lam({ color: "#2e4a4a" });
    const back = new THREE.Mesh(new THREE.PlaneGeometry(9, H), wallM); back.position.set(0, H / 2, BK); back.receiveShadow = true; R.add(back);
    for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(9, H), wallM); w.rotation.y = -s * Math.PI / 2; w.position.set(s * 4.5, H / 2, 1.5); R.add(w); }
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), lam({ color: "#1e2a2a" })); ceil.rotation.x = Math.PI / 2; ceil.position.set(0, H, 1.5); R.add(ceil);
    // bookshelves (solid boards + book blocks) on the back wall
    const wood = lam({ color: "#6a4430" }), cols = ["#8a2a2a", "#2a4a6a", "#c8a050", "#4a6a3a", "#6a3a5a", "#d8c8a8"];
    for (const sx of [-1.7, 1.7]) { R.add(box(1.8, 2.3, 0.36, wood, sx, 1.15, BK + 0.2));
      for (let r = 0; r < 5; r++) { const y = 0.2 + r * 0.44; R.add(box(1.7, 0.03, 0.34, lam({ color: "#4a2e20" }), sx, y, BK + 0.24));
        let x = sx - 0.8; let i = 0; while (x < sx + 0.78) { const w = 0.04 + 0.04 * rnd(i + r * 17 + (sx > 0 ? 99 : 0), 1), h = 0.26 + 0.1 * rnd(i + r * 7, 2); R.add(box(w, h, 0.24, lam({ color: cols[(i + r) % 6] }), x + w / 2, y + 0.015 + h / 2, BK + 0.28)); x += w + 0.006; i++; } } }
    // ON AIR light between the shelves
    const oa = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.22), new THREE.MeshBasicMaterial({ map: ctex(310, 110, (g) => { g.fillStyle = "#3a0a0a"; g.fillRect(0, 0, 310, 110); g.fillStyle = "#ff4a3a"; g.font = "900 64px Helvetica"; g.textAlign = "center"; g.fillText("ON AIR", 155, 78); }), color: new THREE.Color(1.8, 1.8, 1.8) }));
    oa.position.set(0, 2.15, BK + 0.02); R.add(oa, box(0.68, 0.28, 0.05, lam({ color: "#2a2a2a" }), 0, 2.15, BK + 0.0));
    // a framed picture under it (a plain barrel drawing; original)
    // the desk: cloth to the floor, mics
    R.add(box(1.8, DESK_Y - 0.02, 0.9, lam({ color: "#3a2a2a" }), 0, (DESK_Y - 0.02) / 2, -0.1));
    R.add(box(1.9, 0.04, 1.0, lam({ color: "#5a3a2a" }), 0, DESK_Y - 0.02, -0.1));
    const mic = makeMic(1.1); mic.position.set(...MIC_AT); mic.rotation.y = -0.5; R.add(mic);
    const mic2 = makeMic(1.1); mic2.position.set(-0.75, DESK_Y, 0.2); mic2.rotation.y = 2.6; R.add(mic2);
    R.add(cyl(0.05, 0.045, 0.11, lam({ color: "#e8e2d4" }), -0.4, DESK_Y + 0.055, 0.05, 14));
    // chair back behind the speaker
    R.add(box(0.7, 0.95, 0.1, lam({ color: "#2a1e1a" }), SEAT[0], 0.75, SEAT[2] - 0.32));
    // a floor lamp (right) + a warm key
    R.add(cyl(0.02, 0.02, 1.7, lam({ color: "#2a2a2a" }), 1.5, 0.85, -0.6, 6)); const ls = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.26, 18, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.8, 1.2), side: THREE.DoubleSide })); ls.position.set(1.5, 1.8, -0.6); R.add(ls);
    const L = new THREE.PointLight("#ffc890", 6, 6, 1.4); L.position.set(1.5, 1.7, -0.4); R.add(L);
    R.add(new THREE.AmbientLight("#6a7a9a", 0.55));
    this.sun = new THREE.DirectionalLight("#ffe0c0", 1.4); this.sun.position.set(2.2, 3.2, 3.2); this.sun.target.position.set(0, 1.0, -0.6); R.add(this.sun, this.sun.target);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(1024, 1024); const c = this.sun.shadow.camera as THREE.OrthographicCamera; c.left = -4; c.right = 4; c.top = 4; c.bottom = -4; this.sun.shadow.bias = -0.0008;
    void phong;
  }
  update(t: number) { void t; }
}
