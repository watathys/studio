// Ported from the Lantern Pro engine: templates/lantern-pro/getup-kit/src/apartment.ts
// (c) Thys; engine lineage MIT, see packages/renderer/LICENSE and THIRD_PARTY_NOTICES.md. Do not import from the reference folder at runtime.
// "How to Admit You're Wrong" (How to Human #3): a friend's bright apartment on a sunny game afternoon (original).
// Mint back wall (z BACK) with a big window onto sunny rooftops and trees, lilac side walls, a pale plank floor and a
// round rug. In the middle: a rectangular dining table (top TABLE_Y, centre TABLE) in a coral gingham cloth that falls
// to the floor (so seated cards behind it read as sitting), chairs on the back side and both ends. On the table: a trivia
// board game (GAME, Pane: winding path + spaces), the card box, a pile of question cards, a popcorn bowl, soda cans,
// your phone (TPHONE) and two takeout menus (MENUS) by your seat. Back-left: the fridge (pastel blue) with magnets
// and a takeout menu; back-right: a shelf of board-game boxes, a plant; a pendant lamp over the table; framed prints.
import * as THREE from "three";
import { planks, rnd } from "../../engine/paintkit";
import { lam, phong, box, cyl, sh, ctex, Pane } from "../../engine/pockyprops";

export const BACK = -2.4;
export const TABLE_Y = 0.72;
export const TABLE: [number, number, number] = [0, 0, -0.55];
export const TW = 1.6, TD = 0.9;
export const SEAT_Z = TABLE[2] - TD / 2 - 0.2;               // back-side sitters (behind the far edge)
export const END_X = TW / 2 + 0.36;                          // end sitters
export const GAME: [number, number, number] = [0.02, TABLE_Y + 0.006, -0.6];
export const TPHONE: [number, number, number] = [0.52, TABLE_Y + 0.006, -0.38];
export const MENUS: [number, number, number] = [0.66, TABLE_Y + 0.004, -0.62];
export const ACARD: [number, number, number] = [-0.42, TABLE_Y + 0.004, -0.62];

export class Apartment {
  root = new THREE.Group(); sun: THREE.DirectionalLight; game: Pane; phone: THREE.Group; menus: THREE.Group; acard: THREE.Group;
  constructor() {
    const R = this.root, H = 2.75;
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), lam({ map: planks(57, "#e9cfa8", false, [3, 3]) })); fl.rotation.x = -Math.PI / 2; fl.position.z = 1; fl.receiveShadow = true; R.add(fl);
    const rug = new THREE.Mesh(new THREE.CircleGeometry(1.75, 56), lam({ map: ctex(256, 256, (g) => { g.fillStyle = "#f6e9a8"; g.fillRect(0, 0, 256, 256); g.strokeStyle = "#fbf6ea"; g.lineWidth = 8; for (let r = 24; r < 128; r += 24) { g.beginPath(); g.arc(128, 128, r, 0, 7); g.stroke(); } }) }));
    rug.rotation.x = -Math.PI / 2; rug.position.set(0, 0.008, -0.5); rug.scale.set(1.2, 1, 1); rug.receiveShadow = true; R.add(rug);
    // ---- walls ----
    const backM = lam({ color: "#d6efe2" }), sideM = lam({ color: "#ece2f6" }), trim = lam({ color: "#fbf7f0" });
    const back = new THREE.Mesh(new THREE.PlaneGeometry(7, H), backM); back.position.set(0, H / 2, BACK); back.receiveShadow = true; R.add(back);
    for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(8, H), sideM); w.rotation.y = -s * Math.PI / 2; w.position.set(s * 3.2, H / 2, 1.6); w.receiveShadow = true; R.add(w); }
    const front = new THREE.Mesh(new THREE.PlaneGeometry(7, H), sideM); front.rotation.y = Math.PI; front.position.set(0, H / 2, 5.6); R.add(front);
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(7, 8.2), lam({ color: "#fbf6ee" })); ceil.rotation.x = Math.PI / 2; ceil.position.set(0, H, 1.6); R.add(ceil);
    R.add(box(6.4, 0.1, 0.03, trim, 0, 0.05, BACK + 0.015));
    R.add(box(6.4, 0.05, 0.03, trim, 0, 0.92, BACK + 0.015));   // chair rail
    // ---- big window (back wall) onto sunny rooftops ----
    const winT = ctex(800, 520, (g) => { const gr = g.createLinearGradient(0, 0, 0, 520); gr.addColorStop(0, "#80bfec"); gr.addColorStop(1, "#e4f3fb"); g.fillStyle = gr; g.fillRect(0, 0, 800, 520);
      g.fillStyle = "#ffffff"; for (let c = 0; c < 3; c++) for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(90 + c * 260 + k * 36, 80 + c * 22 - 10 * Math.sin(k * 1.4), 30, 0, 7); g.fill(); }
      const cols = ["#f3a995", "#f6e9a8", "#c9b8e8", "#a9c8ec", "#fbf6ea"];
      for (let i = 0; i < 9; i++) { const x = i * 95 - 20 + 20 * rnd(i, 1), h = 140 + 120 * rnd(i, 2); g.fillStyle = cols[i % 5]; g.fillRect(x, 520 - h, 90, h); g.fillStyle = "rgba(60,80,120,0.25)"; for (let r = 0; r < 4; r++) for (let q = 0; q < 2; q++) g.fillRect(x + 14 + q * 38, 520 - h + 22 + r * 34, 22, 20); g.fillStyle = "#d98a76"; g.beginPath(); g.moveTo(x - 6, 520 - h); g.lineTo(x + 45, 520 - h - 34); g.lineTo(x + 96, 520 - h); g.fill(); }
      for (let i = 0; i < 5; i++) { const x = 60 + i * 175; g.fillStyle = ["#6aac56", "#78b860"][i % 2]; g.beginPath(); g.arc(x, 470, 70, 0, 7); g.fill(); } });
    const WX = 0.55, WY = 1.62, WWd = 1.9, WH = 1.15;
    const win = new THREE.Mesh(new THREE.PlaneGeometry(WWd, WH), new THREE.MeshBasicMaterial({ map: winT, color: new THREE.Color(1.12, 1.12, 1.12) })); win.position.set(WX, WY, BACK + 0.01); R.add(win);
    R.add(box(WWd + 0.12, 0.06, 0.06, trim, WX, WY + WH / 2 + 0.03, BACK + 0.03), box(WWd + 0.16, 0.07, 0.14, trim, WX, WY - WH / 2 - 0.03, BACK + 0.06));
    for (const dx of [-WWd / 2, 0, WWd / 2]) R.add(box(0.06, WH + 0.06, 0.06, trim, WX + dx, WY, BACK + 0.03));
    R.add(box(WWd + 0.1, 0.04, 0.04, trim, WX, WY + 0.12, BACK + 0.03));
    for (const s of [-1, 1]) R.add(box(0.36, 1.6, 0.05, lam({ color: "#f3b9a5" }), WX + s * (WWd / 2 + 0.25), 1.6, BACK + 0.08));
    R.add(box(WWd + 1.0, 0.03, 0.03, lam({ color: "#c8a878" }), WX, 2.42, BACK + 0.08));
    // window-sill plants
    for (const [x, c] of [[WX - 0.6, "#f3a995"], [WX + 0.55, "#c9b8e8"]] as [number, string][]) { R.add(cyl(0.07, 0.055, 0.12, lam({ color: c }), x, WY - WH / 2 + 0.06, BACK + 0.08, 12)); for (let k = 0; k < 4; k++) { const lf = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), lam({ color: "#6aac56" })); lf.scale.set(0.7, 1.6, 0.7); lf.position.set(x + 0.04 * Math.cos(k * 1.6), WY - WH / 2 + 0.2, BACK + 0.08 + 0.04 * Math.sin(k * 1.6)); lf.rotation.z = Math.cos(k * 1.6) * 0.5; R.add(lf); } }
    // ---- fridge (back-left) with magnets and a takeout menu ----
    const fx = -2.55, fz = -1.95, fM = lam({ color: "#a9d3ee" });
    R.add(box(0.75, 1.85, 0.7, fM, fx, 0.925, fz)); R.add(box(0.76, 0.02, 0.02, lam({ color: "#7aa9cc" }), fx, 1.25, fz + 0.36));
    R.add(box(0.03, 0.36, 0.05, lam({ color: "#e4edf4" }), fx + 0.28, 1.5, fz + 0.37), box(0.03, 0.5, 0.05, lam({ color: "#e4edf4" }), fx + 0.28, 0.85, fz + 0.37));
    const fmT = ctex(240, 320, (g) => { g.fillStyle = "#fbf6ea"; g.fillRect(0, 0, 240, 320); g.fillStyle = "#e8574a"; g.fillRect(0, 0, 240, 70); g.fillStyle = "#ffffff"; g.font = "900 46px Helvetica"; g.textAlign = "center"; g.fillText("PIZZA", 120, 52); g.fillStyle = "#9a90a0"; for (let r = 0; r < 7; r++) g.fillRect(28, 100 + r * 30, 150 + 30 * Math.sin(r), 10); });
    const fm = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.27), lam({ map: fmT })); fm.position.set(fx - 0.08, 1.55, fz + 0.356); fm.rotation.z = 0.06; R.add(fm);
    for (const [dx, dy, c] of [[-0.25, 1.75, "#f4c95d"], [0.12, 1.62, "#e8574a"], [-0.2, 1.05, "#9ed6c0"], [0.05, 0.95, "#c9b8e8"]] as [number, number, string][]) R.add(cyl(0.025, 0.025, 0.02, lam({ color: c }), fx + dx, dy, fz + 0.36, 10).rotateX(Math.PI / 2));
    // kitchen counter beside the fridge (along the left wall)
    R.add(box(0.62, 0.9, 1.5, lam({ color: "#fbf6ea" }), -2.88, 0.45, -0.75), box(0.66, 0.04, 1.54, lam({ color: "#f3a995" }), -2.88, 0.92, -0.75));
    R.add(cyl(0.12, 0.1, 0.18, lam({ color: "#f6e9a8" }), -2.85, 1.03, -0.4, 14)); for (let k = 0; k < 3; k++) R.add(cyl(0.035, 0.035, 0.25 + 0.04 * k, lam({ color: ["#e8574a", "#9ed6c0", "#c9b8e8"][k] }), -2.92 + 0.05 * k, 1.08 + 0.02 * k, -1.05, 10));
    // ---- game shelf (back-right) ----
    const shX = 2.45, shZ = -2.15, shM = lam({ color: "#fbf6ea" });
    R.add(box(1.1, 0.04, 0.38, shM, shX, 0.02, shZ)); for (const y of [0.5, 1.0, 1.5]) R.add(box(1.1, 0.04, 0.38, shM, shX, y, shZ)); for (const dx of [-0.55, 0.55]) R.add(box(0.04, 1.55, 0.38, shM, shX + dx, 0.775, shZ));
    const gcols = ["#e8574a", "#f4c95d", "#9ed6c0", "#a9c8ec", "#c9b8e8", "#f3a995", "#6aac56"];
    let gi = 0; for (const y of [0.04, 0.54, 1.04]) { let yy = y; for (let k = 0; k < 4; k++) { const hh = 0.06 + 0.03 * rnd(gi, 1), ww = 0.7 + 0.25 * rnd(gi, 2); R.add(box(ww, hh, 0.3, lam({ color: gcols[gi % 7] }), shX + 0.1 * (rnd(gi, 3) - 0.5), yy + hh / 2, shZ, 0.05 * (rnd(gi, 4) - 0.5))); yy += hh; gi++; } }
    R.add(cyl(0.12, 0.1, 0.22, lam({ color: "#f3a995" }), shX + 0.25, 1.63, shZ, 12)); for (let k = 0; k < 6; k++) { const lf = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), lam({ color: k % 2 ? "#6aac56" : "#7ab860" })); lf.scale.set(0.6, 1.8, 0.6); lf.position.set(shX + 0.25 + 0.09 * Math.cos(k), 1.86 + 0.04 * (k % 3), shZ + 0.09 * Math.sin(k)); lf.rotation.set(0.4 * Math.sin(k), 0, 0.4 * Math.cos(k)); R.add(lf); }
    // big floor plant (left of the window)
    R.add(cyl(0.2, 0.16, 0.38, lam({ color: "#f6e9a8" }), -1.35, 0.19, -2.05, 16)); for (let k = 0; k < 9; k++) { const lf = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), lam({ color: k % 2 ? "#5aa04e" : "#78b860" })); lf.scale.set(0.55, 2.2, 0.55); lf.position.set(-1.35 + 0.2 * Math.cos(k * 0.8), 0.75 + 0.18 * (k % 3), -2.05 + 0.2 * Math.sin(k * 0.8)); lf.rotation.set(0.5 * Math.sin(k * 0.8), 0, 0.5 * Math.cos(k * 0.8)); R.add(lf); }
    // framed prints (left of the plant, above the fridge side)
    const print = (x: number, y: number, w: number, h: number, c1: string, c2: string, seed: number) => {
      const t = ctex(200, Math.round(200 * h / w), (g) => { g.fillStyle = "#fdf6ea"; g.fillRect(0, 0, 200, 400); g.fillStyle = c1; g.beginPath(); g.arc(100, 80 + 20 * rnd(seed, 1), 55, 0, 7); g.fill(); g.fillStyle = c2; g.fillRect(25, 150, 150, 70); });
      R.add(box(w + 0.05, h + 0.05, 0.02, lam({ color: "#f8f3ea" }), x, y, BACK + 0.012)); const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), lam({ map: t })); m.position.set(x, y, BACK + 0.024); R.add(m); };
    print(-0.95, 1.75, 0.42, 0.55, "#f3a995", "#9ed6c0", 1); print(-1.9, 1.55, 0.34, 0.34, "#c9b8e8", "#f4c95d", 2);
    // ---- the table: gingham cloth to the floor + top ----
    const [tx, , tz] = TABLE;
    const ging = ctex(256, 256, (g) => { g.fillStyle = "#fbf2ee"; g.fillRect(0, 0, 256, 256); g.fillStyle = "rgba(232,110,100,0.55)"; for (let i = 0; i < 8; i += 2) { g.fillRect(i * 32, 0, 32, 256); g.fillRect(0, i * 32, 256, 32); } }, [5, 3]);
    const clothM = lam({ map: ging });
    R.add(box(TW + 0.06, TABLE_Y - 0.02, TD + 0.06, clothM, tx, (TABLE_Y - 0.02) / 2, tz));
    R.add(box(TW + 0.1, 0.03, TD + 0.1, clothM, tx, TABLE_Y - 0.015, tz));
    // chairs (backs visible behind the sitters): back side x = -0.38 / +0.38, ends
    const chairM = lam({ color: "#f3d79a" });
    for (const x of [-0.38, 0.38]) R.add(box(0.46, 0.5, 0.05, chairM, tx + x, 0.95, SEAT_Z - 0.24), box(0.05, 0.95, 0.05, chairM, tx + x - 0.2, 0.47, SEAT_Z - 0.24), box(0.05, 0.95, 0.05, chairM, tx + x + 0.2, 0.47, SEAT_Z - 0.24));
    for (const s of [-1, 1]) { const x = tx + s * (END_X + 0.24); R.add(box(0.05, 0.5, 0.46, chairM, x, 0.95, tz), box(0.05, 0.95, 0.05, chairM, x, 0.47, tz - 0.2), box(0.05, 0.95, 0.05, chairM, x, 0.47, tz + 0.2)); }
    // ---- on the table ----
    this.game = new Pane(0.56, 0.56, 768, 1.0, false); this.game.mesh.rotation.x = -Math.PI / 2; this.game.mesh.rotation.z = 0.08; this.game.mesh.position.set(...GAME); R.add(this.game.mesh);
    this.game.set("g", (g, W, H) => drawGameBoard(g, W, H));
    R.add(box(0.14, 0.09, 0.1, lam({ color: "#e8574a" }), -0.52, TABLE_Y + 0.045, -0.3, 0.3));                    // card box
    for (let k = 0; k < 5; k++) R.add(box(0.09, 0.004, 0.13, lam({ color: k % 2 ? "#fbf6ea" : "#f4c95d" }), -0.62 + 0.01 * k, TABLE_Y + 0.004 + 0.004 * k, -0.58, 0.2 + 0.15 * k));
    // popcorn bowl
    const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.12, 20, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), lam({ color: "#a9c8ec", side: THREE.DoubleSide })); bowl.position.set(-0.22, TABLE_Y + 0.12, -0.2); sh(bowl); R.add(bowl);
    for (let k = 0; k < 26; k++) { const p = new THREE.Mesh(new THREE.IcosahedronGeometry(0.022 + 0.01 * rnd(k, 1), 0), lam({ color: k % 5 ? "#fdf6e0" : "#f4d68a" })); const a = rnd(k, 2) * 7, r = 0.085 * Math.sqrt(rnd(k, 3)); p.position.set(-0.22 + r * Math.cos(a), TABLE_Y + 0.1 + 0.03 * rnd(k, 4), -0.2 + r * Math.sin(a)); R.add(p); }
    // soda cans
    for (const [x, z, c] of [[-0.62, -0.8, "#e8574a"], [-0.15, -0.88, "#9ed6c0"], [0.44, -0.82, "#f4c95d"], [0.78, -0.36, "#c9b8e8"]] as [number, number, string][]) { R.add(cyl(0.033, 0.033, 0.12, phong({ color: c, specular: "#ffffff", shininess: 60 }), x, TABLE_Y + 0.06, z, 14)); R.add(cyl(0.03, 0.03, 0.005, phong({ color: "#d8d8e0", shininess: 80 }), x, TABLE_Y + 0.122, z, 14)); }
    // your phone on the table
    this.phone = new THREE.Group(); this.phone.add(box(0.08, 0.01, 0.16, phong({ color: "#2a2a34", specular: "#9a9ab0", shininess: 90 }), 0, 0.005, 0), box(0.07, 0.002, 0.148, lam({ color: "#14141c" }), 0, 0.011, 0)); this.phone.position.set(...TPHONE); this.phone.rotation.y = -0.3; R.add(this.phone);
    // two takeout menus (pizza + tacos) by your seat
    this.menus = new THREE.Group();
    const menuT = (title: string, col: string) => ctex(240, 320, (g) => { g.fillStyle = "#fbf6ea"; g.fillRect(0, 0, 240, 320); g.fillStyle = col; g.fillRect(0, 0, 240, 80); g.fillStyle = "#ffffff"; g.font = "900 48px Helvetica"; g.textAlign = "center"; g.fillText(title, 120, 58); g.fillStyle = "#9a90a0"; for (let r = 0; r < 7; r++) g.fillRect(28, 110 + r * 28, 150 + 30 * Math.sin(r * 2), 10); });
    for (const [i, t, c] of [[0, "PIZZA", "#e8574a"], [1, "TACOS", "#f4a63a"]] as [number, string, string][]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.24), lam({ map: menuT(t, c) })); m.rotation.x = -Math.PI / 2; m.rotation.z = 0.3 - i * 0.5; m.position.set(i * 0.05, 0.002 + i * 0.002, i * 0.03); m.receiveShadow = true; this.menus.add(m); }
    this.menus.position.set(...MENUS); R.add(this.menus);
    // the answer card lying face-down by the friend (hidden while he holds it)
    this.acard = new THREE.Group(); this.acard.add(box(0.1, 0.004, 0.14, lam({ color: "#f4c95d" }), 0, 0.002, 0)); this.acard.position.set(...ACARD); this.acard.rotation.y = -0.2; R.add(this.acard);
    // pendant lamp over the table
    R.add(cyl(0.006, 0.006, 0.6, lam({ color: "#7a6a6a" }), tx, H - 0.3, tz, 6));
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.2, 24, 1, true), lam({ color: "#f4c95d", side: THREE.DoubleSide })); shade.position.set(tx, H - 0.68, tz); R.add(shade);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.3, 1.25, 1.1) })); bulb.position.set(tx, H - 0.76, tz); R.add(bulb);
    // ---- light: bright afternoon sun (front-left, as if through a window behind the lens) + window light + fill ----
    this.sun = new THREE.DirectionalLight("#fff3e2", 1.3); this.sun.position.set(-3.5, 5.5, 5); this.sun.target.position.set(0.3, 0.6, -1.0);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); const sc = this.sun.shadow.camera as THREE.OrthographicCamera; sc.left = -5; sc.right = 5; sc.top = 5; sc.bottom = -5; sc.near = 0.5; sc.far = 20; this.sun.shadow.bias = -0.0005; this.sun.shadow.radius = 5;
    R.add(this.sun, this.sun.target);
    const winL = new THREE.PointLight("#eaf4ff", 2.0, 5, 1.4); winL.position.set(WX, 1.6, BACK + 0.9); R.add(winL);
    const lampL = new THREE.PointLight("#fff1d6", 1.2, 3.5, 1.5); lampL.position.set(tx, H - 0.85, tz); R.add(lampL);
    R.add(new THREE.HemisphereLight("#fffaf2", "#e0cdb4", 1.75));
  }
  update(t: number) { void t; }
}

/** the trivia board game, seen from above: a winding path of coloured spaces with START / WIN */
export const drawGameBoard = (g: CanvasRenderingContext2D, W: number, H: number) => {
  g.fillStyle = "#fbf6ea"; g.fillRect(0, 0, W, H); g.strokeStyle = "#e8574a"; g.lineWidth = W * 0.03; g.strokeRect(W * 0.02, H * 0.02, W * 0.96, H * 0.96);
  const cols = ["#e8574a", "#f4c95d", "#9ed6c0", "#a9c8ec", "#c9b8e8"]; let i = 0;
  for (let r = 0; r < 5; r++) for (let c = 0; c < 6; c++) { const cc = r % 2 ? 5 - c : c; if (r % 2 === 1 && c > 0 && c < 5 && false) continue; g.fillStyle = cols[i++ % 5]; g.beginPath(); g.roundRect(W * (0.1 + cc * 0.135), H * (0.1 + r * 0.165), W * 0.11, H * 0.12, W * 0.02); g.fill(); }
  g.fillStyle = "#241726"; g.font = `900 ${W * 0.06}px Helvetica`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("?", W / 2, H / 2);
  for (const [x, y, c] of [[0.3, 0.42, "#e8574a"], [0.52, 0.6, "#3d8fe0"], [0.7, 0.26, "#6aac56"]] as [number, number, string][]) { g.fillStyle = c; g.beginPath(); g.arc(W * x, H * y, W * 0.035, 0, 7); g.fill(); g.strokeStyle = "#241726"; g.lineWidth = W * 0.006; g.stroke(); }
};
