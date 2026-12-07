// Ported from the Lantern Pro engine: templates/lantern-pro/donki-kit/donkiout.ts
// (c) Thys; engine lineage MIT, see packages/renderer/LICENSE and THIRD_PARTY_NOTICES.md. Do not import from the reference folder at runtime.
// Don Quijote short: outdoor sets + the POP-writing desk (all original; brand only as plain words).
//  - Alley78: a 1978 Tokyo back street (set-local: the facade row's front at z = 0 facing +z, the road z > 0.3).
//    The shop (Front78) stands at x -2.5 .. 2.5: glass door + windows, a 泥棒市場 sign board, a 2nd floor;
//    neighbours are 2-storey shop houses (shops open by day, shutters down at night), utility poles + wires, a lamp,
//    the 東京 1978 banner post (BANNER78). setNight(b), setFill("open" | "packed"), setPile(b) (a mountain of delivery
//    cartons on the street in front of the shop), doorSign (Pane on the right door glass).
//  - ModernFront: tonight's store front (built facing +z, 8.8 m wide, for placing into a Street like the KFC front):
//    an open, blazing shop front with goods wagons spilling out, POP flags, a yellow DON QUIJOTE sign band, a vertical
//    blade sign, the 24時間営業 OPEN 24 HOURS sign over the entrance (H24_AT, local).
//  - Desk: a table top seen from above: blank POP cards, markers, the hero card (Pane `card`, portrait) that a marker
//    in a hand writes on (setWrite(era, k)); setEra("78" | "now").
import * as THREE from "three";
import { rnd } from "../../engine/paintkit";
import { lam, phong, box, cyl, ctex, Pane, JP, SANS } from "../../engine/pockyprops";
import { T } from "../seven/konbini";
import { Batch, frameAt, goodsMat, popMat, popRect, packShelf, stackCartons, drawDoorSign, drawHeroPOP, heroTip, hand, POPJ, POPE, MINCHO, DYEL, DRED, DINK } from "./donkikit";
import { makeBannerPost, drawBanner } from "../familymart/fmkit";

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
type G = CanvasRenderingContext2D;

// ---------------- shop-house facades (day: open shops, night: shutters down) ----------------
const SHOPS = [["米", "お米"], ["たばこ", "TOBACCO"], ["八百屋", "やおや"], ["薬", "くすり"], ["本", "書店"], ["酒", "さけ"], ["時計", "とけい"], ["電器", "でんき"]];
const houseTex = (seed: number, w: number, night: boolean) => ctex(Math.round(w * 100), 580, (g) => {
  const W = g.canvas.width, H = 580, base = ["#d8c8a8", "#c8bca8", "#e0d4b8", "#b8aa94", "#d0c0a0"][seed % 5];
  g.fillStyle = night ? "#3a3644" : base; g.fillRect(0, 0, W, H);
  // 2nd floor: windows (some lit at night)
  for (let k = 0; k < Math.max(1, Math.floor(W / 150)); k++) { const x = 30 + k * 150, lit = night && rnd(seed + k, 3) > 0.45;
    g.fillStyle = night ? (lit ? "#ffd890" : "#1c1a26") : "#8aa4c0"; g.fillRect(x, 80, 100, 110); g.strokeStyle = night ? "#2a2834" : "#5a4a3a"; g.lineWidth = 8; g.strokeRect(x, 80, 100, 110); g.beginPath(); g.moveTo(x + 50, 80); g.lineTo(x + 50, 190); g.stroke(); }
  // eave line
  g.fillStyle = night ? "#24222c" : "#4a4a52"; g.fillRect(0, 280, W, 26);
  // ground floor: an open shop by day, a shutter at night
  if (night) { g.fillStyle = "#6a6a74"; g.fillRect(0, 330, W, 250); g.strokeStyle = "#54545e"; g.lineWidth = 3; for (let y = 336; y < H; y += 11) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    g.fillStyle = "rgba(0,0,0,0.25)"; g.fillRect(0, 330, W, 250); }
  else { const S = SHOPS[seed % SHOPS.length]; g.fillStyle = "#3a2e26"; g.fillRect(0, 330, W, 250); g.fillStyle = "#6a5a48"; g.fillRect(16, 360, W - 32, 220);
    for (let k = 0; k < 14; k++) { g.fillStyle = ["#e8c070", "#c85a4a", "#7aa85a", "#f4f0e6", "#5a7ac8"][(k + seed) % 5]; g.fillRect(30 + ((k * 61) % (W - 80)), 420 + 40 * (k % 3), 40, 34); }
    g.fillStyle = ["#2a4a6a", "#6a2a2a", "#2a5a3a", "#5a3a6a"][seed % 4]; g.fillRect(W * 0.2, 330, W * 0.6, 60); T(g, S[0], W / 2, 362, 44, "#ffffff", JP, "800"); }
  // sign board over the ground floor
  g.fillStyle = night ? "#2a2832" : "#f4ecd8"; g.fillRect(10, 220, W - 20, 54); if (!night) { const S = SHOPS[(seed + 3) % SHOPS.length]; T(g, S[0] + "  " + S[1], W / 2, 248, 34, "#3a2a1e", JP, "800"); }
});

export const BANNER78: [number, number, number] = [4.2, 0, 2.3];
export const SHOP78_DOOR: [number, number, number] = [0, 0, 0];
export const PILE_AT: [number, number, number] = [0.2, 0, 1.6];
export class Alley78 {
  root = new THREE.Group(); sun: THREE.DirectionalLight; doorSign: Pane;
  private hemi: THREE.HemisphereLight; private lamp: THREE.PointLight; private glow: THREE.PointLight; private skyD: THREE.Mesh; private skyN: THREE.Mesh;
  private houses: { m: THREE.MeshLambertMaterial; d: THREE.Texture; n: THREE.Texture }[] = [];
  private inDay: THREE.MeshBasicMaterial; private winM: THREE.MeshBasicMaterial[] = []; private lampHead: THREE.MeshBasicMaterial;
  private open = new THREE.Group(); private packed = new THREE.Group(); private pile = new THREE.Group(); banner: THREE.Group;
  constructor() {
    const R = this.root;
    const asph = ctex(256, 256, (g) => { g.fillStyle = "#6a6a72"; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 1400; i++) { g.fillStyle = rnd(i, 1) > 0.5 ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.12)"; g.fillRect(256 * rnd(i, 2), 256 * rnd(i, 3), 2, 2); } }, [20, 10]);
    const road = new THREE.Mesh(new THREE.PlaneGeometry(80, 40), lam({ map: asph })); road.rotation.x = -Math.PI / 2; road.position.z = 15; road.receiveShadow = true; R.add(road);
    R.add(box(80, 0.06, 0.25, lam({ color: "#8a8a90" }), 0, 0.03, 0.42));
    // the far side of the street (a low wall + houses), so reverse angles have something
    for (let i = 0; i < 9; i++) { const w = 4 + 2 * rnd(i, 61), x = -18 + i * 4.6; const t = houseTex(20 + i, w, false), tn = houseTex(20 + i, w, true), m = new THREE.MeshLambertMaterial({ map: t });
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, 5.8, 4), [lam({ color: "#b8aa94" }), lam({ color: "#b8aa94" }), lam({ color: "#5a5a62" }), lam({ color: "#5a5a62" }), lam({ color: "#b8aa94" }), m]); b.position.set(x, 2.9, 12); R.add(b); this.houses.push({ m, d: t, n: tn }); }
    // neighbours on our side
    const xs: [number, number][] = []; { let x = -2.5; while (x > -24) { const w = 3.2 + 1.4 * rnd(xs.length, 7); xs.push([x - w / 2, w]); x -= w; } x = 2.5; let i = 0; while (x < 24) { const w = 3.2 + 1.4 * rnd(i++ + 40, 7); xs.push([x + w / 2, w]); x += w; } }
    xs.forEach(([x, w], i) => { const t = houseTex(i, w, false), tn = houseTex(i, w, true), m = new THREE.MeshLambertMaterial({ map: t });
      const b = new THREE.Mesh(new THREE.BoxGeometry(w - 0.04, 5.8, 6), [lam({ color: "#a89a84" }), lam({ color: "#a89a84" }), lam({ color: "#5a5a62" }), lam({ color: "#5a5a62" }), m, lam({ color: "#a89a84" })]); b.position.set(x, 2.9, -3); b.castShadow = b.receiveShadow = true; R.add(b);
      R.add(box(w, 0.14, 0.7, lam({ color: "#4a4a52" }), x, 2.86, 0.3)); this.houses.push({ m, d: t, n: tn }); });
    // ---- the shop ----
    const frameM = lam({ color: "#3a2e24" });
    R.add(box(5, 5.8, 5.4, lam({ color: "#e4d6b8" }), 0, 2.9, -3.3), box(5, 3.3, 0.2, lam({ color: "#e4d6b8" }), 0, 4.15, -0.08), box(5, 0.5, 0.6, lam({ color: "#6a5a48" }), 0, 0.0, -0.3));
    this.inDay = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.85, 0.82, 0.76) });
    const inPacked = ctex(1024, 512, (g) => { g.fillStyle = "#c8b490"; g.fillRect(0, 0, 1024, 512); for (let i = 0; i < 420; i++) { const x = 1024 * rnd(i, 81), y = 30 + 480 * rnd(i, 82); g.fillStyle = ["#e8423a", "#2a6ad8", "#f4c21a", "#2aa86a", "#ff7ab4", "#c89a62", "#c89a62", "#f4f0e6"][i % 8]; g.fillRect(x, y, 26 + 30 * rnd(i, 83), 24 + 40 * rnd(i, 84)); }
      for (let i = 0; i < 16; i++) { g.fillStyle = DYEL; const x = 60 * i + 20, y = 60 + 380 * rnd(i, 85); g.fillRect(x, y, 70, 52); g.fillStyle = DRED; g.font = `900 30px ${POPJ}`; g.textAlign = "center"; g.fillText(["安!", "特価", "¥98", "SALE"][i % 4], x + 35, y + 36); } });
    const inMesh = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 2.3), new THREE.MeshBasicMaterial({ map: inPacked })); inMesh.position.set(0, 1.4, -0.35); R.add(inMesh); this.inDay = inMesh.material as THREE.MeshBasicMaterial;
    R.add(box(5, 0.45, 0.1, frameM, 0, 0.22, 0.02), box(5, 0.12, 0.12, frameM, 0, 2.5, 0.04));
    for (const x of [-2.45, -0.8, 0.8, 2.45]) R.add(box(0.12, 2.5, 0.12, frameM, x, 1.25, 0.04));
    R.add(box(0.06, 2.0, 0.06, frameM, 0, 1.45, 0.06));
    const gl = phong({ color: "#e8f4ff", transparent: true, opacity: 0.2, specular: "#ffffff", shininess: 140, depthWrite: false });
    for (const [x, w] of [[-1.62, 1.6], [1.62, 1.6], [-0.4, 0.78], [0.4, 0.78]] as [number, number][]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, 2.0), gl); p.position.set(x, 1.45, 0.05); R.add(p); }
    const PB = new Batch(); for (const s of [-1, 1]) for (let k = 0; k < 3; k++) PB.quad(new THREE.Matrix4(), popRect(k * 5 + (s > 0 ? 2 : 6)), s * (1.15 + k * 0.45), 1.1 + 0.55 * (k % 2), 0.07, 0.4, 0.3, 0, 0.1 * (rnd(k, s + 5) - 0.5));
    this.doorSign = new Pane(0.44, 0.32, 520, 1.0, false); this.doorSign.mesh.position.set(0.4, 1.62, 0.09); this.doorSign.set("c", (g, W, H) => drawDoorSign(g, W, H, false)); R.add(this.doorSign.mesh, box(0.005, 0.3, 0.005, lam({ color: "#2a2a2a" }), 0.4, 1.9, 0.08));
    // the sign board: 泥棒市場 (Dorobo Ichiba, "Thieves' Market")
    R.add(box(5.1, 0.9, 0.16, frameM, 0, 3.05, 0.1));
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(4.9, 0.78), lam({ map: ctex(1600, 255, (g) => { g.fillStyle = "#f6eedc"; g.fillRect(0, 0, 1600, 255); g.strokeStyle = DRED; g.lineWidth = 10; g.strokeRect(14, 14, 1572, 227);
      g.font = `900 150px ${MINCHO}`; g.fillStyle = DRED; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("泥棒市場", 640, 132); T(g, "DOROBO ICHIBA", 1290, 130, 64, DINK, SANS, "900", "center", 460); }) }));
    sg.position.set(0, 3.05, 0.19); R.add(sg); R.add(box(5.4, 0.16, 0.8, lam({ color: "#4a4a52" }), 0, 3.6, 0.3));
    // 2nd floor windows
    this.winM = [0, 1].map(() => new THREE.MeshBasicMaterial({ color: new THREE.Color(0.55, 0.64, 0.75) }));
    [-1.2, 1.2].forEach((x, i) => { R.add(box(1.4, 1.1, 0.06, frameM, x, 4.6, 0.02)); const w = new THREE.Mesh(new THREE.PlaneGeometry(1.26, 0.96), this.winM[i]); w.position.set(x, 4.6, 0.06); R.add(w); });
    // opening day: two flower stands + a 開店 banner
    for (const x of [-2.0, 2.0]) { const st = new THREE.Group(); st.position.set(x, 0, 0.6); this.open.add(st); st.add(cyl(0.02, 0.02, 1.6, lam({ color: "#6a6a74" }), 0, 0.8, 0, 6));
      const fl = new THREE.Mesh(new THREE.CircleGeometry(0.42, 24), lam({ map: ctex(256, 256, (g) => { for (let r = 6; r > 0; r--) { g.fillStyle = r % 2 ? "#ff7ab4" : "#ffd84a"; g.beginPath(); g.arc(128, 128, r * 20, 0, 7); g.fill(); } g.fillStyle = "#e8423a"; g.beginPath(); g.arc(128, 128, 30, 0, 7); g.fill(); }) })); fl.position.y = 1.7; st.add(fl);
      const bn = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.9), lam({ map: ctex(80, 330, (g) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, 80, 330); ["祝", "開", "店"].forEach((c, i) => T(g, c, 40, 60 + i * 100, 64, DINK, JP)); }) })); bn.position.set(0, 0.95, 0.02); st.add(bn); }
    { const b = makeBannerPost((g, W, H) => drawBanner(g, W, H, "祝 開店", "OPEN", "1978", DRED, "#ffffff", JP), 2.6); b.g.position.set(-1.7, 0, 1.0); b.g.scale.setScalar(0.55); this.open.add(b.g); }
    R.add(this.open);
    // packed: cartons + wagons piled out front, POP on everything
    const KB = new Batch();
    stackCartons(KB, frameAt(-1.7, 0, 0.78, 0), 1.4, 0, 1.55, 0.6, 1201, 0.35); stackCartons(KB, frameAt(1.7, 0, 0.78, 0), 1.4, 0, 1.35, 0.6, 1203, 0.35);
    for (const x of [-1.7, 1.7]) for (let k = 0; k < 2; k++) PB.quad(new THREE.Matrix4(), popRect(k * 6 + (x > 0 ? 4 : 9)), x - 0.35 + k * 0.7, 0.8 + 0.35 * k, 0.8, 0.36, 0.27, 0, 0.12 * (k - 0.5));
    this.packed.add(KB.build(goodsMat())); R.add(this.packed);
    R.add(PB.build(popMat()));
    // the mountain of delivery cartons on the street
    { const PL = new Batch(); for (let r = 0; r < 3; r++) stackCartons(PL, frameAt(PILE_AT[0] + 0.15 * (r - 1), 0, PILE_AT[2] - 0.5 + r * 0.55, 0.05 * (r - 1)), 2.6 - r * 0.5, 0, 1.75 - r * 0.45, 0.55, 1300 + r * 7, 0); this.pile.add(PL.build(goodsMat())); R.add(this.pile); }
    // utility poles + wires, a street lamp on the near pole
    const pm = lam({ color: "#8a8478" }), wm = lam({ color: "#1e1e24" });
    for (const x of [3.1, -9.2, 15.4]) { R.add(cyl(0.13, 0.16, 8.6, pm, x, 4.3, 0.75, 10), box(1.6, 0.1, 0.1, pm, x, 7.8, 0.75), box(1.2, 0.1, 0.1, pm, x, 7.2, 0.75)); }
    for (const [y, dz] of [[7.85, 0], [7.25, 0.1], [6.9, -0.1]] as [number, number][]) for (const [a, b] of [[-9.2, 3.1], [3.1, 15.4], [-21.5, -9.2]] as [number, number][]) {
      const L = b - a, c = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, L, 4), wm); c.rotation.z = Math.PI / 2; c.position.set((a + b) / 2, y - 0.25, 0.75 + dz); R.add(c); }
    this.lampHead = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.9, 0.9, 0.88) });
    { R.add(box(0.06, 0.06, 0.9, pm, 3.1, 5.4, 1.2)); const h = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 8), this.lampHead); h.scale.y = 0.6; h.position.set(3.1, 5.3, 1.62); R.add(h); }
    this.lamp = new THREE.PointLight("#ffe0b0", 0, 14, 1.4); this.lamp.position.set(3.1, 5.1, 1.8); R.add(this.lamp);
    this.glow = new THREE.PointLight("#ffd8a0", 0, 9, 1.3); this.glow.position.set(0, 2.2, 1.8); R.add(this.glow);
    // the 1978 banner post
    { const b = makeBannerPost((g, W, H) => drawBanner(g, W, H, "東京 TOKYO", "1978", "", DRED, "#ffffff", JP), 5.6); b.g.position.set(...BANNER78); R.add(b.g); this.banner = b.g; }
    // sky + far skyline
    const skyD = ctex(1024, 512, (g) => { const s = g.createLinearGradient(0, 0, 0, 512); s.addColorStop(0, "#6aa8e0"); s.addColorStop(1, "#d8ecf8"); g.fillStyle = s; g.fillRect(0, 0, 1024, 512); for (let i = 0; i < 6; i++) { g.fillStyle = "rgba(255,255,255,0.8)"; g.beginPath(); g.ellipse(1024 * rnd(i, 3), 120 + 120 * rnd(i, 4), 90, 26, 0, 0, 7); g.fill(); } g.fillStyle = "#a8a8b4"; for (let i = 0; i < 30; i++) g.fillRect(i * 36, 420 - 120 * rnd(i, 5), 34, 200); });
    const skyN = ctex(1024, 512, (g) => { const s = g.createLinearGradient(0, 0, 0, 512); s.addColorStop(0, "#080a20"); s.addColorStop(1, "#2a2448"); g.fillStyle = s; g.fillRect(0, 0, 1024, 512); g.fillStyle = "rgba(255,255,255,0.8)"; for (let i = 0; i < 90; i++) { g.beginPath(); g.arc(1024 * rnd(i, 5), 360 * rnd(i, 6), 1 + rnd(i, 7), 0, 7); g.fill(); }
      g.fillStyle = "#14142a"; for (let i = 0; i < 30; i++) { const h = 120 * rnd(i, 5); g.fillRect(i * 36, 420 - h, 34, 200); g.fillStyle = "#ffd890"; if (rnd(i, 9) > 0.5) g.fillRect(i * 36 + 10, 440 - h, 6, 6); g.fillStyle = "#14142a"; } });
    this.skyD = new THREE.Mesh(new THREE.PlaneGeometry(240, 120), new THREE.MeshBasicMaterial({ map: skyD, fog: false })); this.skyD.position.set(0, 40, -40); R.add(this.skyD);
    this.skyN = new THREE.Mesh(new THREE.PlaneGeometry(240, 120), new THREE.MeshBasicMaterial({ map: skyN, fog: false })); this.skyN.position.set(0, 40, -40); R.add(this.skyN);
    { const r1 = this.skyD.clone(); r1.rotation.y = Math.PI; r1.position.set(0, 40, 50); R.add(r1); const r2 = this.skyN.clone(); r2.rotation.y = Math.PI; r2.position.set(0, 40, 50); R.add(r2); (this as unknown as { rev: THREE.Mesh[] }).rev = [r1, r2]; }
    this.hemi = new THREE.HemisphereLight("#fff4e0", "#7a6a58", 1.3); R.add(this.hemi);
    this.sun = new THREE.DirectionalLight("#fff0d8", 1.3); this.sun.position.set(-7, 12, 14); this.sun.target.position.set(0, 0, 0); this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048);
    { const sc = this.sun.shadow.camera as THREE.OrthographicCamera; sc.left = -12; sc.right = 12; sc.top = 12; sc.bottom = -12; sc.near = 1; sc.far = 50; } this.sun.shadow.bias = -0.0005; this.sun.shadow.radius = 4; R.add(this.sun, this.sun.target);
    this.setNight(false); this.setFill("packed"); this.setPile(false);
  }
  setNight(n: boolean) {
    this.skyD.visible = !n; this.skyN.visible = n; const rv = (this as unknown as { rev: THREE.Mesh[] }).rev; rv[0].visible = !n; rv[1].visible = n;
    this.houses.forEach((h) => { h.m.map = n ? h.n : h.d; h.m.emissive = n ? new THREE.Color(0.38, 0.34, 0.3) : new THREE.Color(0, 0, 0); h.m.emissiveMap = n ? h.n : null; h.m.needsUpdate = true; });
    this.inDay.color = n ? new THREE.Color(0.92, 0.85, 0.72) : new THREE.Color(0.85, 0.82, 0.76);
    this.winM.forEach((m, i) => m.color = n ? (i ? new THREE.Color(0.12, 0.12, 0.18) : new THREE.Color(1.6, 1.3, 0.8)) : new THREE.Color(0.55, 0.64, 0.75));
    this.lampHead.color = n ? new THREE.Color(2.6, 2.3, 1.7) : new THREE.Color(0.9, 0.9, 0.88);
    this.hemi.intensity = n ? 0.3 : 1.3; this.hemi.color.set(n ? "#6a6aa8" : "#fff4e0"); this.sun.intensity = n ? 0.25 : 1.3; this.sun.color.set(n ? "#a8b4ff" : "#fff0d8");
    this.lamp.intensity = n ? 10 : 0; this.glow.intensity = n ? 3.5 : 0;
  }
  setFill(f: "open" | "packed" | "plain") { this.open.visible = f === "open"; this.packed.visible = f === "packed"; }
  setPile(b: boolean) { this.pile.visible = b; }
  setSign(open: boolean, flip = 1) { this.doorSign.set(open ? "o" : "c", (g, W, H) => drawDoorSign(g, W, H, open)); this.doorSign.mesh.scale.x = Math.max(0.02, Math.abs(flip)); }
  update(t: number) { void t; }
}

// ---------------- tonight's store front ----------------
export const H24_AT: [number, number, number] = [0, 2.95, 0.42];      // local (front faces +z)
export class ModernFront {
  root = new THREE.Group();
  constructor() {
    const R = this.root;
    // the blazing interior behind the open front
    const inT = ctex(2048, 720, (g) => { g.fillStyle = "#f0ece0"; g.fillRect(0, 0, 2048, 720); for (let r = 0; r < 7; r++) { g.fillStyle = "#b8bcc4"; g.fillRect(0, 70 + r * 92, 2048, 6); for (let i = 0; i < 110; i++) { g.fillStyle = ["#e8423a", "#2a6ad8", "#f4c21a", "#2aa86a", "#ff7ab4", "#8a4ad8", "#ff8a1a", "#1ab8c8"][(i * 7 + r) % 8]; g.fillRect(i * 19 + 4 * rnd(i, r), 76 + r * 92 + 40 * rnd(i + r * 50, 2), 15, 86 - 40 * rnd(i + r * 50, 2)); } }
      for (let i = 0; i < 40; i++) { g.fillStyle = [DYEL, "#ff6a86", "#ffffff"][i % 3]; const x = 50 * i + 10 * rnd(i, 3), y = 40 + 600 * rnd(i, 4); g.fillRect(x, y, 70, 50); g.fillStyle = DRED; g.font = `900 30px ${POPJ}`; g.textAlign = "center"; g.fillText(["激安", "¥98", "特価", "SALE", "NEW"][i % 5], x + 35, y + 35); } });
    const inM = new THREE.Mesh(new THREE.PlaneGeometry(8.6, 3.0), new THREE.MeshBasicMaterial({ map: inT, color: new THREE.Color(1.35, 1.32, 1.25) })); inM.position.set(0, 1.55, -1.5); R.add(inM);
    const soffit = new THREE.Mesh(new THREE.PlaneGeometry(8.6, 1.5), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.2, 1.2, 1.15) })); soffit.rotation.x = Math.PI / 2; soffit.position.set(0, 3.15, -0.75); R.add(soffit);
    const tube = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 2.6, 2.5) }); for (let x = -3.6; x <= 3.6; x += 1.2) R.add(box(0.9, 0.04, 0.06, tube, x, 3.12, -0.3));
    const pil = lam({ color: "#e8e4dc" }); for (const x of [-4.3, -1.05, 1.05, 4.3]) R.add(box(0.3, 3.5, 0.3, pil, x, 1.75, 0));
    // side walls of the opening (so oblique views don't see through)
    for (const x of [-4.4, 4.4]) R.add(box(0.1, 3.5, 1.6, lam({ color: "#3a3a44" }), x, 1.75, -0.8));
    // wagons heaped with goods out on the pavement
    const GB = new Batch(), PB = new Batch(), wm = lam({ color: "#c8ccd4" }), rm = lam({ color: DRED });
    for (const [x, z, w] of [[-3.0, 0.65, 1.6], [-1.6, 1.45, 0.9], [2.85, 0.65, 1.7], [1.7, 1.5, 0.9]] as [number, number, number][]) {
      R.add(box(w, 0.06, 0.62, wm, x, 0.62, z), box(w, 0.3, 0.03, rm, x, 0.78, z + 0.3), box(w, 0.3, 0.03, rm, x, 0.78, z - 0.3), box(0.03, 0.3, 0.62, rm, x - w / 2, 0.78, z), box(0.03, 0.3, 0.62, rm, x + w / 2, 0.78, z));
      for (const lx of [-w / 2 + 0.05, w / 2 - 0.05]) for (const lz of [-0.27, 0.27]) R.add(box(0.04, 0.6, 0.04, wm, x + lx, 0.3, z + lz));
      const fb = frameAt(x, 0, z + 0.28, 0); for (let r = 0; r < 3; r++) packShelf(GB, Batch.mat(fb, 0, 0, -r * 0.18, 1, 1, 1), w - 0.08, 0.65 + r * 0.06, 0.18, 0.3, 1500 + Math.round(x * 10) + r * 3, 1.8);
      PB.quad(new THREE.Matrix4(), popRect(Math.round(x * 3 + 20)), x, 1.38, z + 0.32, 0.5, 0.38, 0, 0.08 * Math.sign(x));
      R.add(box(0.02, 0.4, 0.02, wm, x, 1.05, z + 0.3)); }
    // stacks either side of the entrance, up to the soffit
    for (const x of [-2.6, 2.6]) stackCartons(GB, frameAt(x, 0, -0.05, 0), 2.6, 1.6, 3.1, 0.5, 1600 + Math.round(x), 0.7);
    // POP flags hanging from the soffit edge
    for (let i = 0; i < 14; i++) PB.quad(new THREE.Matrix4(), popRect(i * 3 + 5), -4 + i * 0.62, 2.82 + 0.1 * (i % 2), 0.15, 0.46, 0.34, 0, 0.12 * (rnd(i, 7) - 0.5));
    R.add(GB.build(goodsMat()), PB.build(popMat()));
    // the sign band: DON QUIJOTE (plain words)
    R.add(box(8.9, 1.25, 0.3, lam({ color: "#2a2a30" }), 0, 4.2, 0.12));
    const band = new Pane(8.7, 1.08, 1800, 1.6, true); band.mesh.position.set(0, 4.2, 0.28); band.set("b", (g, W, H) => { g.fillStyle = DYEL; g.fillRect(0, 0, W, H); g.fillStyle = DRED; g.fillRect(0, H * 0.84, W, H * 0.16);
      g.font = `900 ${H * 0.6}px ${SANS}`; g.fillStyle = DRED; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("DON QUIJOTE", W * 0.42, H * 0.44); T(g, "ドン・キホーテ", W * 0.84, H * 0.44, H * 0.32, DINK, JP, "900", "center", W * 0.28); }); R.add(band.mesh);
    // the vertical blade sign on the corner
    R.add(box(0.24, 5.0, 1.3, lam({ color: "#2a2a30" }), 4.15, 7.0, 0.75));
    for (const s of [-1, 1]) { const bl = new Pane(1.18, 4.8, 400, 1.7, true); bl.mesh.rotation.y = s * Math.PI / 2; bl.mesh.position.set(4.15 + s * 0.13, 7.0, 0.75);
      bl.set("v", (g, W, H) => { g.fillStyle = DYEL; g.fillRect(0, 0, W, H); g.strokeStyle = DRED; g.lineWidth = 16; g.strokeRect(10, 10, W - 20, H - 20); ["ド", "ン", "・", "キ", "ホ", "ー", "テ"].forEach((c, i) => T(g, c, W / 2, 130 + i * 190, 170, DRED, JP, "900")); T(g, "24H", W / 2, H - 120, 120, DINK, SANS, "900"); }); R.add(bl.mesh); }
    // the 24-hour sign over the entrance
    const h24 = new Pane(1.7, 0.62, 1100, 1.7, true); h24.mesh.position.set(...H24_AT); h24.set("h", (g, W, H) => { g.fillStyle = DRED; g.fillRect(0, 0, W, H); g.strokeStyle = DYEL; g.lineWidth = H * 0.05; g.strokeRect(H * 0.05, H * 0.05, W - H * 0.1, H - H * 0.1);
      T(g, "24時間営業", W / 2, H * 0.38, H * 0.38, "#ffffff", JP, "900", "center", W * 0.9); T(g, "OPEN 24 HOURS", W / 2, H * 0.76, H * 0.2, DYEL, SANS, "900", "center", W * 0.86); }); R.add(h24.mesh, box(1.76, 0.68, 0.05, lam({ color: "#2a2a30" }), H24_AT[0], H24_AT[1], H24_AT[2] - 0.04));
    R.add(box(0.02, 0.25, 0.02, lam({ color: "#3a3a40" }), -0.6, 3.15, 0.42), box(0.02, 0.25, 0.02, lam({ color: "#3a3a40" }), 0.6, 3.15, 0.42));
    const wash = new THREE.PointLight("#fff4e0", 30, 12, 1.3); wash.position.set(0, 2.8, 2.6); R.add(wash);
    const w2 = new THREE.PointLight("#ffe8a0", 16, 10, 1.4); w2.position.set(3.5, 4.2, 2.0); R.add(w2);
  }
  update(t: number) { void t; }
}

// ---------------- the POP-writing desk ----------------
export const DESK_Y = 0.75, CARD_W = 0.36, CARD_H = 0.48;
export const CARD_C: [number, number, number] = [0, DESK_Y + 0.003, 0];
export class Desk {
  root = new THREE.Group(); sun: THREE.DirectionalLight; card: Pane; pen: THREE.Group; era: "78" | "now" = "78";
  private top78: THREE.Mesh; private topNow: THREE.Mesh; private lamp: THREE.PointLight; private hemi: THREE.HemisphereLight; private bg: THREE.Mesh;
  constructor() {
    const R = this.root;
    const woodT = ctex(512, 512, (g) => { g.fillStyle = "#8a5a34"; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 60; i++) { g.strokeStyle = `rgba(60,30,10,${0.1 + 0.15 * rnd(i, 1)})`; g.lineWidth = 2 + 3 * rnd(i, 2); g.beginPath(); g.moveTo(0, i * 9 + 4 * rnd(i, 3)); g.bezierCurveTo(170, i * 9 + 8 * rnd(i, 4), 340, i * 9 - 6 * rnd(i, 5), 512, i * 9 + 3); g.stroke(); } });
    this.top78 = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.06, 1.6), lam({ map: woodT })); this.top78.position.set(0, DESK_Y - 0.03, 0); R.add(this.top78);
    this.topNow = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.06, 1.6), lam({ color: "#e8e8ec" })); this.topNow.position.set(0, DESK_Y - 0.03, 0); R.add(this.topNow);
    this.bg = new THREE.Mesh(new THREE.PlaneGeometry(10, 6), lam({ color: "#5a4a3a" })); this.bg.rotation.x = -Math.PI / 2; this.bg.position.y = 0; R.add(this.bg);
    // blank + finished POP cards scattered, markers, a cup of markers
    const PB = new Batch(); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + 0.4, r = 0.62 + 0.1 * rnd(i, 3);
      const m = new THREE.Matrix4().makeRotationX(-Math.PI / 2).premultiply(new THREE.Matrix4().makeRotationY(0.8 * (rnd(i, 4) - 0.5))).setPosition(r * Math.cos(a) * 0.8, DESK_Y + 0.002 + i * 0.0005, r * Math.sin(a) * 0.75);
      PB.quad(m, popRect(i * 2 + 1), 0, 0, 0, 0.3, 0.22); }
    R.add(PB.build(popMat()));
    for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.22), lam({ color: DYEL })); b.rotation.x = -Math.PI / 2; b.rotation.z = 0.3 * (rnd(i, 9) - 0.5); b.position.set(-0.46 - 0.02 * i, DESK_Y + 0.004 + i * 0.002, -0.32 + 0.015 * i); R.add(b); }
    const mk = (col: string, x: number, z: number, ry: number) => { const g = new THREE.Group(); g.add(cyl(0.012, 0.012, 0.13, lam({ color: "#f4f4f0" }), 0, 0, 0, 10), cyl(0.013, 0.013, 0.04, lam({ color: col }), 0, 0.075, 0, 10)); g.rotation.set(Math.PI / 2, 0, ry); g.position.set(x, DESK_Y + 0.013, z); R.add(g); };
    mk(DRED, -0.36, 0.2, 0.4); mk("#2a2a30", -0.4, 0.28, 0.7); mk("#2a6ad8", 0.4, 0.34, -0.3);
    { R.add(cyl(0.05, 0.045, 0.12, lam({ color: "#e8e0d0" }), -0.5, DESK_Y + 0.06, -0.22, 16)); for (let i = 0; i < 4; i++) { const c = cyl(0.011, 0.011, 0.15, lam({ color: [DRED, "#2a2a30", "#2a8a3a", "#2a6ad8"][i] }), -0.5 + 0.02 * Math.cos(i * 1.6), DESK_Y + 0.15, -0.22 + 0.02 * Math.sin(i * 1.6), 8); c.rotation.z = 0.15 * (i - 1.5); R.add(c); } }
    // the hero card + the pen in a hand
    this.card = new Pane(CARD_W, CARD_H, 900, 1.0, false); this.card.mesh.rotation.x = -Math.PI / 2; this.card.mesh.position.set(...CARD_C); R.add(this.card.mesh);
    this.pen = new THREE.Group(); R.add(this.pen);
    { const body = new THREE.Group(); body.rotation.set(0.55, 0, -0.55); body.scale.setScalar(0.85); this.pen.add(body);
      body.add(cyl(0.004, 0.009, 0.02, lam({ color: DRED }), 0, 0.01, 0, 8), cyl(0.012, 0.012, 0.15, lam({ color: "#f6f6f2" }), 0, 0.095, 0, 12), cyl(0.013, 0.013, 0.03, lam({ color: DRED }), 0, 0.17, 0, 12));
      const skin = lam({ color: "#f2d0b0" }), sl = lam({ color: "#f4f2ea" });
      const fist = new THREE.Mesh(new THREE.SphereGeometry(0.045, 16, 12), skin); fist.scale.set(1.15, 0.9, 1.0); fist.position.set(0.012, 0.085, 0.0); body.add(fist);
      const th = new THREE.Mesh(new THREE.SphereGeometry(0.016, 10, 8), skin); th.position.set(-0.025, 0.06, 0.02); body.add(th);
      const arm = cyl(0.036, 0.042, 0.36, sl, 0.04, 0.28, -0.02, 14); arm.rotation.z = -0.35; body.add(arm); }
    this.hemi = new THREE.HemisphereLight("#fff4e0", "#6a5a48", 1.2); R.add(this.hemi);
    this.lamp = new THREE.PointLight("#ffd8a8", 4, 4, 1.2); this.lamp.position.set(-0.4, DESK_Y + 0.9, -0.3); R.add(this.lamp);
    this.sun = new THREE.DirectionalLight("#fff0d8", 1.0); this.sun.position.set(-1.5, 5, 2); this.sun.target.position.set(0, DESK_Y, 0); this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048);
    { const sc = this.sun.shadow.camera as THREE.OrthographicCamera; sc.left = -1.5; sc.right = 1.5; sc.top = 1.5; sc.bottom = -1.5; sc.near = 1; sc.far = 12; } this.sun.shadow.bias = -0.0004; this.sun.shadow.radius = 3; R.add(this.sun, this.sun.target);
    this.setEra("78"); this.setWrite("78", 1);
  }
  setEra(e: "78" | "now") { this.era = e; this.top78.visible = e === "78"; this.topNow.visible = e === "now"; (this.bg.material as THREE.MeshLambertMaterial).color.set(e === "78" ? "#5a4a3a" : "#c8c8d0");
    this.hemi.color.set(e === "78" ? "#fff0d8" : "#f4f6ff"); this.hemi.intensity = e === "78" ? 1.15 : 1.5; this.lamp.intensity = e === "78" ? 5 : 1.5; }
  /** write-on 0..1; the pen tip follows the letters, then lifts away at the end */
  setWrite(e: "78" | "now", k: number) {
    const kk = Math.min(1, k); this.card.set(`${e}${Math.round(kk * 120)}`, (g, W, H) => drawHeroPOP(g, W, H, e, kk));
    const [u, v] = heroTip(e, Math.min(k, 0.999)), away = Math.max(0, Math.min(1, (k - 1) / 0.35)), sa = away * away * (3 - 2 * away);
    this.pen.position.set(CARD_C[0] + (u - 0.5) * CARD_W + 0.45 * sa, DESK_Y + 0.004 + 0.25 * sa, CARD_C[2] + (v - 0.5) * CARD_H + 0.25 * sa);
  }
  update(t: number) { void t; }
}
// keep imports referenced
void [hand, POPE, clamp01];
