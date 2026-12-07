// Ported from the Lantern Pro engine: templates/lantern-pro/kfc-kit/washitsu.ts
// (c) Thys; engine lineage MIT, see packages/renderer/LICENSE and THIRD_PARTY_NOTICES.md. Do not import from the reference folder at runtime.
// KFC Christmas short (lantern-pro): a Japanese family's living room (original), by night. Tatami floor, cream plaster
// walls with dark wood posts, a big window on the back wall (night town: other homes' lit windows), a TV on a low
// cabinet (back right), a wall calendar (right of the window), a paper ceiling lamp, zabuton cushions, and the kotatsu
// in the middle (TABLE, top at TOP_Y, quilt to the floor so the sitters behind it show only from the chest up).
// setEra(): "now" = Christmas Eve today (tree with twinkling bulbs, flat TV, presents, the barrel on the kotatsu);
//           "nov" = an early-November evening (no tree, mikan + tea, the November calendar);
//           "70"  = Christmas 1970 (CRT TV on legs, a 1970 calendar, rice + miso, a small cake, no tree);
//           "74"  = 1974 (same room, the CRT shows the commercial: tv Pane).
import * as THREE from "three";
import { rnd } from "../../engine/paintkit";
import { lam, box, cyl, sh, ctex, Pane } from "../../engine/pockyprops";
import { Barrel, makeBowl, bulbString, twinkle, KRED, KWHITE } from "./kfckit";

export type WEra = "now" | "nov" | "70" | "74";
export const BACK = -2.7;
export const TOP_Y = 0.42;
export const TABLE: [number, number, number] = [0, 0, 0];
export const TW = 1.2, TD = 0.85;
export const SEAT_Z = TABLE[2] - TD / 2 - 0.22;            // back-side sitters (behind the far quilt edge)
export const END_X = TW / 2 + 0.34;                         // end sitters
export const BARREL_AT: [number, number, number] = [0.02, TOP_Y + 0.02, 0.0];
export const TV_AT: [number, number, number] = [1.75, 0, BACK + 0.45];       // TV cabinet centre (floor)
export const CAL_AT: [number, number, number] = [0.75, 1.62, BACK + 0.02];
export const TREE_AT: [number, number, number] = [-1.85, 0, BACK + 0.55];
export class Washitsu {
  root = new THREE.Group(); sun: THREE.DirectionalLight; cal: Pane; tv: Pane; crt: Pane; barrel: Barrel;
  era: WEra = "now"; private g: Record<WEra | "old" | "new", THREE.Group>; private lights: THREE.Mesh[] = [];
  constructor() {
    const R = this.root, H = 2.45;
    const mk = () => { const x = new THREE.Group(); R.add(x); return x; };
    this.g = { now: mk(), nov: mk(), "70": mk(), "74": mk(), old: mk(), new: mk() };
    // ---- tatami floor ----
    const tat = ctex(512, 512, (g) => { g.fillStyle = "#c8c48a"; g.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 260; i++) { g.strokeStyle = rnd(i, 1) > 0.5 ? "rgba(255,255,220,0.18)" : "rgba(90,90,40,0.16)"; g.lineWidth = 2; const y = 512 * rnd(i, 2); g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke(); }
      g.fillStyle = "#3a3a2a"; g.fillRect(0, 0, 512, 12); g.fillRect(0, 250, 512, 12); g.fillRect(0, 0, 12, 512); g.fillRect(500, 0, 12, 512); g.fillRect(250, 262, 12, 250); }, [3, 3]);
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(7, 8), lam({ map: tat })); fl.rotation.x = -Math.PI / 2; fl.position.z = 1.2; fl.receiveShadow = true; R.add(fl);
    // ---- walls: plaster with wood posts and a lintel ----
    const plas = lam({ map: ctex(256, 256, (g) => { g.fillStyle = "#e8dcc4"; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 400; i++) { g.fillStyle = rnd(i, 3) > 0.5 ? "rgba(255,255,255,0.08)" : "rgba(120,90,60,0.06)"; g.fillRect(256 * rnd(i, 4), 256 * rnd(i, 5), 3, 3); } }, [3, 1]) });
    const wood = lam({ color: "#5a3a26" }), woodL = lam({ color: "#8a6040" });
    const back = new THREE.Mesh(new THREE.PlaneGeometry(7, H), plas); back.position.set(0, H / 2, BACK); back.receiveShadow = true; R.add(back);
    for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(8, H), plas); w.rotation.y = -s * Math.PI / 2; w.position.set(s * 3.3, H / 2, 1.2); w.receiveShadow = true; R.add(w); }
    const front = new THREE.Mesh(new THREE.PlaneGeometry(7, H), plas); front.rotation.y = Math.PI; front.position.set(0, H / 2, 5.2); R.add(front);
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(7, 8), lam({ map: ctex(256, 256, (g) => { g.fillStyle = "#b08a60"; g.fillRect(0, 0, 256, 256); g.strokeStyle = "#8a6440"; g.lineWidth = 3; for (let i = 0; i < 8; i++) { g.beginPath(); g.moveTo(i * 32, 0); g.lineTo(i * 32, 256); g.stroke(); } }, [3, 3]) }));
    ceil.rotation.x = Math.PI / 2; ceil.position.set(0, H, 1.2); R.add(ceil);
    for (const x of [-3.25, -0.6, 2.85]) R.add(box(0.12, H, 0.1, wood, x, H / 2, BACK + 0.05));
    R.add(box(6.6, 0.12, 0.1, wood, 0, 1.92, BACK + 0.05), box(6.6, 0.08, 0.06, woodL, 0, 0.05, BACK + 0.03));
    for (const s of [-1, 1]) R.add(box(0.1, 0.12, 8, wood, s * 3.25, 1.92, 1.2));
    // ---- the window (back wall, left): night town ----
    const nightT = ctex(900, 560, (g) => { const gr = g.createLinearGradient(0, 0, 0, 560); gr.addColorStop(0, "#141a3a"); gr.addColorStop(1, "#3a3a6a"); g.fillStyle = gr; g.fillRect(0, 0, 900, 560);
      g.fillStyle = "rgba(255,255,255,0.8)"; for (let i = 0; i < 40; i++) { g.beginPath(); g.arc(900 * rnd(i, 7), 200 * rnd(i, 8), 1.6, 0, 7); g.fill(); }
      for (let i = 0; i < 9; i++) { const x = i * 104 - 20, h = 180 + 160 * rnd(i, 9); g.fillStyle = ["#262a48", "#2e2a40", "#22283e"][i % 3]; g.fillRect(x, 560 - h, 98, h);
        g.fillStyle = "#3a2e3a"; g.beginPath(); g.moveTo(x - 8, 560 - h); g.lineTo(x + 49, 560 - h - 40); g.lineTo(x + 106, 560 - h); g.fill();
        for (let r = 0; r < Math.floor(h / 60); r++) for (let q = 0; q < 2; q++) if (rnd(i * 13 + r * 3 + q, 10) > 0.3) { g.fillStyle = rnd(i + r + q, 11) > 0.5 ? "#ffd890" : "#ffb860"; g.fillRect(x + 16 + q * 42, 560 - h + 24 + r * 60, 26, 30); } }
      g.fillStyle = "#ffffff"; for (let i = 0; i < 90; i++) { g.globalAlpha = 0.5 + 0.5 * rnd(i, 12); g.beginPath(); g.arc(900 * rnd(i, 13), 560 * rnd(i, 14), 2 + 2 * rnd(i, 15), 0, 7); g.fill(); } g.globalAlpha = 1; });
    const WX = -1.55, WY = 1.3, WW = 2.0, WH = 1.15;
    const win = new THREE.Mesh(new THREE.PlaneGeometry(WW, WH), new THREE.MeshBasicMaterial({ map: nightT, color: new THREE.Color(1.1, 1.1, 1.15) })); win.position.set(WX, WY, BACK + 0.01); R.add(win);
    for (const dx of [-WW / 2, -WW / 6, WW / 6, WW / 2]) R.add(box(0.05, WH + 0.05, 0.05, woodL, WX + dx, WY, BACK + 0.04));
    R.add(box(WW + 0.1, 0.05, 0.05, woodL, WX, WY + WH / 2, BACK + 0.04), box(WW + 0.12, 0.06, 0.12, woodL, WX, WY - WH / 2, BACK + 0.06));
    // shoji panels slid open at both sides of the window
    const shoji = ctex(256, 512, (g) => { g.fillStyle = "#f4efe0"; g.fillRect(0, 0, 256, 512); g.strokeStyle = "#8a6040"; g.lineWidth = 8; g.strokeRect(4, 4, 248, 504); g.lineWidth = 4; for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, 512); g.stroke(); } for (let j = 1; j < 8; j++) { g.beginPath(); g.moveTo(0, j * 64); g.lineTo(256, j * 64); g.stroke(); } });
    for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 1.25), new THREE.MeshLambertMaterial({ map: shoji, emissive: new THREE.Color(0.08, 0.07, 0.05) })); p.position.set(WX + s * (WW / 2 + 0.3), WY, BACK + 0.07); R.add(p); }
    // ---- wall calendar (right of the window) ----
    this.cal = new Pane(0.5, 0.68, 600, 1.0, true); this.cal.mesh.position.set(...CAL_AT); this.cal.mesh.scale.setScalar(1); R.add(this.cal.mesh);
    (this.cal.mesh.material as THREE.MeshBasicMaterial).color.setScalar(0.92);
    // ---- the paper ceiling lamp + lights ----
    const shade = new THREE.Mesh(new THREE.SphereGeometry(0.28, 20, 14), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 2.1, 1.6) })); shade.scale.y = 0.75; shade.position.set(0, 2.0, 0.1); R.add(shade);
    R.add(cyl(0.006, 0.006, 0.25, lam({ color: "#2a2a2a" }), 0, 2.32, 0.1, 4));
    const lamp = new THREE.PointLight("#ffd8a0", 9, 9, 1.3); lamp.position.set(0, 1.85, 0.3); R.add(lamp);
    const fill = new THREE.PointLight("#c8b8ff", 2.2, 10, 1.4); fill.position.set(0, 1.6, 3.5); R.add(fill);
    R.add(new THREE.AmbientLight("#8a78a0", 0.5));
    this.sun = new THREE.DirectionalLight("#ffe0b8", 1.5); this.sun.position.set(-1.2, 3.2, 2.4); this.sun.target.position.set(0, 0.4, -0.3); R.add(this.sun, this.sun.target);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); const c = this.sun.shadow.camera as THREE.OrthographicCamera; c.left = -4; c.right = 4; c.top = 4; c.bottom = -4; this.sun.shadow.bias = -0.0008; this.sun.shadow.radius = 4;
    // ---- the kotatsu: patterned quilt to the floor + wooden top ----
    const quilt = (base: string, fig: string) => lam({ map: ctex(256, 256, (g) => { g.fillStyle = base; g.fillRect(0, 0, 256, 256); g.fillStyle = fig; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.beginPath(); g.arc(32 + i * 64, 32 + j * 64, 14, 0, 7); g.fill(); g.beginPath(); g.arc(32 + i * 64 + 32, 32 + j * 64 + 32, 6, 0, 7); g.fill(); } }, [2, 1]) });
    const [tx, , tz] = TABLE;
    this.g.new.add(box(TW + 0.3, TOP_Y - 0.03, TD + 0.3, quilt("#b83a3a", "#e8b860"), tx, (TOP_Y - 0.03) / 2, tz));
    this.g.old.add(box(TW + 0.3, TOP_Y - 0.03, TD + 0.3, quilt("#3a5a8a", "#e8dcc0"), tx, (TOP_Y - 0.03) / 2, tz));
    R.add(box(TW, 0.035, TD, lam({ color: "#9a6a3e" }), tx, TOP_Y - 0.015, tz));
    // zabuton cushions (front side, empty)
    for (const x of [-0.4, 0.4]) R.add(box(0.55, 0.06, 0.55, lam({ color: "#6a4a8a" }), x, 0.03, TD / 2 + 0.45));
    // ---- TV: flat screen on a low cabinet (new), a CRT on legs (old) ----
    const [vx, , vz] = TV_AT;
    this.g.new.add(box(1.4, 0.42, 0.42, lam({ color: "#4a3426" }), vx, 0.21, vz));
    this.g.new.add(box(1.12, 0.66, 0.05, lam({ color: "#1a1a20" }), vx, 0.42 + 0.4, vz - 0.05));
    this.tv = new Pane(1.06, 0.6, 700, 1.1, true); this.tv.mesh.position.set(vx, 0.82, vz - 0.02); this.g.new.add(this.tv.mesh);
    this.tv.set("tv", (g, W, H) => { const gr = g.createLinearGradient(0, 0, W, H); gr.addColorStop(0, "#2a4a8a"); gr.addColorStop(1, "#8a3a6a"); g.fillStyle = gr; g.fillRect(0, 0, W, H); g.fillStyle = "rgba(255,255,255,0.7)"; for (let i = 0; i < 30; i++) { g.beginPath(); g.arc(W * rnd(i, 21), H * rnd(i, 22), 3, 0, 7); g.fill(); } });
    const crtM = lam({ color: "#7a5434" });
    this.g.old.add(box(0.9, 0.72, 0.6, crtM, vx, 0.38 + 0.36, vz));
    for (const [dx, dz] of [[-0.38, -0.24], [0.38, -0.24], [-0.38, 0.24], [0.38, 0.24]]) this.g.old.add(cyl(0.025, 0.02, 0.38, lam({ color: "#3a2a1e" }), vx + dx, 0.19, vz + dz, 6));
    this.g.old.add(box(0.62, 0.5, 0.02, lam({ color: "#2a2a2a" }), vx - 0.08, 0.76, vz + 0.305));
    this.crt = new Pane(0.56, 0.42, 640, 1.25, true); this.crt.mesh.position.set(vx - 0.08, 0.76, vz + 0.318); this.g.old.add(this.crt.mesh);
    this.crt.set("off", (g, W, H) => { g.fillStyle = "#2a3a3a"; g.fillRect(0, 0, W, H); });
    for (let i = 0; i < 2; i++) this.g.old.add(cyl(0.03, 0.03, 0.03, lam({ color: "#c8c0b0" }), vx + 0.3, 0.86 - i * 0.12, vz + 0.31, 10).rotateX(Math.PI / 2));
    this.g.old.add(cyl(0.005, 0.005, 0.5, lam({ color: "#c8c8c8" }), vx - 0.2, 1.33, vz, 4).rotateZ(0.5), cyl(0.005, 0.005, 0.5, lam({ color: "#c8c8c8" }), vx + 0.05, 1.33, vz, 4).rotateZ(-0.5));
    // ---- Christmas tree + presents (now) ----
    const T = this.g.now, [cx, , cz] = TREE_AT;
    T.add(cyl(0.16, 0.13, 0.22, lam({ color: KRED }), cx, 0.11, cz, 16));
    for (let k = 0; k < 4; k++) { const cone = new THREE.Mesh(new THREE.ConeGeometry(0.55 - k * 0.11, 0.55, 18), lam({ color: k % 2 ? "#2a7a3e" : "#246a36" })); cone.position.set(cx, 0.5 + k * 0.3, cz); T.add(sh(cone)); }
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 2.2, 0.8) })); star.position.set(cx, 1.68, cz); T.add(star);
    for (let k = 0; k < 4; k++) { const r = 0.5 - k * 0.11, y = 0.36 + k * 0.3; for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2 + k; const p = new THREE.Vector3(cx + r * Math.cos(a), y, cz + r * Math.sin(a)); bulbString(T, p, p, 0, 0.028, this.lights); } }
    for (const [dx, dz, w, c] of [[0.5, 0.35, 0.28, "#3a6ab8"], [-0.45, 0.42, 0.22, "#e8b83a"], [0.1, 0.55, 0.32, "#d4232a"]] as [number, number, number, string][]) { T.add(box(w, w * 0.7, w, lam({ color: c }), cx + dx, w * 0.35, cz + dz)); T.add(box(w + 0.01, 0.03, 0.04, lam({ color: "#fbfaf4" }), cx + dx, w * 0.7 + 0.005, cz + dz)); }
    // garland over the window
    bulbString(T, new THREE.Vector3(-2.6, 1.98, BACK + 0.1), new THREE.Vector3(-0.5, 1.98, BACK + 0.1), 18, 0.025, this.lights);
    // ---- on the kotatsu ----
    this.barrel = new Barrel(1.0); this.barrel.root.position.set(...BARREL_AT); this.g.now.add(this.barrel.root); this.barrel.setOpen(1, 0);
    const on = (grp: THREE.Group, kind: Parameters<typeof makeBowl>[0], x: number, z: number) => { const b = makeBowl(kind); b.position.set(x, TOP_Y, z); grp.add(b); return b; };
    for (const [x, z] of [[-0.42, -0.2], [0.42, -0.2], [-0.42, 0.22], [0.42, 0.22]] as [number, number][]) on(this.g.now, "plate", x, z);
    on(this.g.now, "cake", -0.32, 0.02);
    for (const [x, z] of [[0.3, 0.02], [-0.2, 0.3]] as [number, number][]) { const gl = cyl(0.03, 0.028, 0.1, new THREE.MeshPhongMaterial({ color: "#f2c860", transparent: true, opacity: 0.85 }), x, TOP_Y + 0.05, z, 12); this.g.now.add(gl); }
    on(this.g.nov, "mikan", 0, 0); on(this.g.nov, "tea", -0.38, -0.15); on(this.g.nov, "tea", 0.36, -0.12);
    const flyer = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.3), lam({ map: ctex(220, 300, (g) => { g.fillStyle = KRED; g.fillRect(0, 0, 220, 300); g.fillStyle = KWHITE; g.fillRect(14, 120, 192, 120); g.fillStyle = "#ffffff"; g.font = "900 40px Helvetica"; g.textAlign = "center"; g.fillText("KFC", 110, 70); g.fillStyle = KRED; g.font = "900 24px Helvetica"; g.fillText("CHRISTMAS", 110, 170); g.fillText("予約", 110, 210); }) }));
    flyer.rotation.x = -Math.PI / 2; flyer.rotation.z = 0.25; flyer.position.set(0.3, TOP_Y + 0.002, 0.2); this.g.nov.add(flyer);
    for (const g of [this.g["70"], this.g["74"]]) { for (const [x, z] of [[-0.4, -0.18], [0.4, -0.18], [0.78, 0.05]] as [number, number][]) { on(g, "rice", x, z); on(g, "soup", x + 0.14, z + 0.14); } }
    on(this.g["70"], "cake", 0, 0.05);
    this.setEra("now");
  }
  setEra(e: WEra) {
    this.era = e; const old = e === "70" || e === "74";
    (["now", "nov", "70", "74"] as WEra[]).forEach((k) => { this.g[k].visible = k === e; });
    this.g.old.visible = old; this.g.new.visible = !old;
  }
  update(t: number) { twinkle(this.lights, t); }
}
