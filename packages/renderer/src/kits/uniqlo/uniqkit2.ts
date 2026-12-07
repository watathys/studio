// Ported from the Lantern Pro engine: templates/lantern-pro/uniqlo-kit/uniqkit2.ts
// (c) Thys; engine lineage MIT, see packages/renderer/LICENSE and THIRD_PARTY_NOTICES.md. Do not import from the reference folder at runtime.
// Uniqlo short, draft 2 (Thys: "bland, tasteless" -> the storybook reference's warm, dramatic, dense look).
// Relights for the draft-1 sets + two new sets, all original:
//  goldenRoadside — Hiroshima at golden hour: sunset sky dome + sun disk, low warm back-light (long shadows), glowing windows
//  nightDesk      — the 1984 desk at night: a green banker's lamp pooling warm light, a dark room, cool moonlight
//  beamRegistry   — the registry: hard sunlight through venetian-blind slats (stripes on the wall + counter), dust beams
//  sunsetBoard    — the boardroom: a sunset skyline in the windows, warm back-light
//  lampMeeting    — the 1988 office: evening, a banker's lamp on the table, a warm wall lamp, dark corners
//  hkNight        — Hong Kong at night (street.ts "hk" with night = true): a red paifang gate with green glazed roofs and a
//                   gold 香港 plaque, strings of red lanterns over the street, neon signboards, a lit tram, a pagoda at the end
//  StoreInside    — inside the flagship: towering cubby walls of folded clothes in a colour gradient, tables of stacks,
//                   light strips, a polished floor
import * as THREE from "three";
import { rnd } from "../../engine/paintkit";
import { lam, phong, box, cyl, sh, ctex, SANS, Pane } from "../../engine/pockyprops";
import { T, ZH, INKC } from "../../engine/pocprops";
import { Roadside, PaperDesk, Registry, PD_Y, RC_Y, SignRow } from "./uniqkit";
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
type V3 = [number, number, number];
const basic = (c: string | THREE.Color, k = 1) => { const m = new THREE.MeshBasicMaterial({ color: typeof c === "string" ? new THREE.Color(c) : c }); m.color.multiplyScalar(k); return m; };
const findAll = <T extends THREE.Object3D>(root: THREE.Object3D, test: (o: THREE.Object3D) => boolean) => { const out: T[] = []; root.traverse((o) => { if (test(o)) out.push(o as T); }); return out; };
const hemis = (root: THREE.Object3D) => findAll<THREE.HemisphereLight>(root, (o) => (o as THREE.HemisphereLight).isHemisphereLight === true);
const setHemi = (root: THREE.Object3D, sky: string, ground: string, I: number) => hemis(root).forEach((h) => { h.color.set(sky); h.groundColor.set(ground); h.intensity = I; });
const glowSprite = (col: string, size: number, k = 1) => { const t = ctex(256, 256, (g) => { const gr = g.createRadialGradient(128, 128, 4, 128, 128, 128); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.25, "rgba(255,255,255,0.55)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, 256, 256); });
  const m = new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(col).multiplyScalar(k), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }); const p = new THREE.Mesh(new THREE.PlaneGeometry(size, size), m); return p; };
/** a green-shaded banker's lamp; returns the group (light at the shade) */
export const makeBankerLamp = (I = 6, dist = 3) => { const g = new THREE.Group(), brass = phong({ color: "#c8a050", specular: "#fff0c0", shininess: 80 });
  g.add(cyl(0.08, 0.09, 0.02, brass, 0, 0.01, 0, 18), cyl(0.012, 0.012, 0.32, brass, 0, 0.17, 0, 8));
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.13, 0.12, 20, 1, true), phong({ color: "#1e6a3a", specular: "#8affb0", shininess: 90, side: THREE.DoubleSide })); shade.position.set(0, 0.36, 0.04); shade.rotation.x = 0.25; g.add(shade);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 8), basic("#fff0c8", 2.2)); bulb.position.set(0, 0.33, 0.05); g.add(bulb);
  const L = new THREE.PointLight("#ffc878", I, dist, 1.4); L.position.set(0, 0.3, 0.08); g.add(L); return sh(g); };

// ================= Hiroshima, golden hour =================
const sunsetSky = () => ctex(256, 1024, (g) => { const gr = g.createLinearGradient(0, 0, 0, 1024);
  gr.addColorStop(0, "#2a3a7a"); gr.addColorStop(0.38, "#7a5a9a"); gr.addColorStop(0.58, "#e8806a"); gr.addColorStop(0.7, "#ffb070"); gr.addColorStop(0.8, "#ffe0a0"); gr.addColorStop(1, "#fff0d0"); g.fillStyle = gr; g.fillRect(0, 0, 256, 1024);
  for (let i = 0; i < 9; i++) { const x = 256 * rnd(i, 1), y = 380 + 260 * rnd(i, 2); g.fillStyle = `rgba(255,${150 + 60 * rnd(i, 4)},${120 + 40 * rnd(i, 5)},0.55)`; for (let k = 0; k < 7; k++) { g.beginPath(); g.ellipse(x + k * 16 - 48, y + 4 * Math.sin(k * 2), 22 + 8 * rnd(i + k, 3), 7, 0, 0, 7); g.fill(); } } });
export const goldenRoadside = (r: Roadside) => {
  const R = r.root;
  findAll<THREE.Mesh>(R, (o) => (o as THREE.Mesh).isMesh && ((o as THREE.Mesh).geometry as THREE.BufferGeometry).type === "SphereGeometry" && ((o as THREE.Mesh).geometry as THREE.SphereGeometry).parameters.radius === 400)
    .forEach((d) => { (d.material as THREE.MeshBasicMaterial).map = sunsetSky(); (d.material as THREE.MeshBasicMaterial).needsUpdate = true; });
  // hills go blue-violet against the sunset
  findAll<THREE.Mesh>(R, (o) => (o as THREE.Mesh).isMesh && Math.abs(o.position.z + 150) < 1).forEach((m) => (m.material as THREE.MeshBasicMaterial).color.set("#8a6a9a"));
  // the sun low behind-left: long shadows toward the camera, warm rim on everyone
  r.sun.color.set("#ffa860"); r.sun.intensity = 2.6; r.sun.position.set(-30, 7.5, -34); r.sun.target.position.set(0, 0, 4);
  const sc = r.sun.shadow.camera as THREE.OrthographicCamera; sc.left = -26; sc.right = 26; sc.top = 26; sc.bottom = -26; sc.near = 1; sc.far = 110; sc.updateProjectionMatrix();
  setHemi(R, "#ffcfa0", "#4a3a6a", 1.05);
  const fill = new THREE.DirectionalLight("#9ab0ff", 0.45); fill.position.set(6, 5, 20); R.add(fill);
  const disk = glowSprite("#fff0c0", 60, 1.6); disk.position.set(-120, 22, -190); R.add(disk); const core = glowSprite("#ffffff", 16, 2.2); core.position.set(-120, 22, -189); R.add(core);
  // warm light spilling out of the store and the lit pylon
  const door = new THREE.PointLight("#ffd8a0", 30, 10, 1.6); door.position.set(0, 2.0, 1.6); R.add(door);
  const pyl = new THREE.PointLight("#fff0d8", 14, 6, 1.6); pyl.position.set(2.3, 7.0, 6.6); R.add(pyl);
  // a car that drives past on the near lane (moved per frame by the composition)
  return R;
};

// ================= the 1984 desk at night =================
export const nightDesk = (d: PaperDesk) => {
  const R = d.root; setHemi(R, "#6a6a9a", "#1a120e", 0.38); d.sun.color.set("#8aa0ff"); d.sun.intensity = 0.35;
  findAll<THREE.PointLight>(R, (o) => (o as THREE.PointLight).isPointLight === true).forEach((p) => (p.intensity = 0));
  findAll<THREE.Mesh>(R, (o) => (o as THREE.Mesh).isMesh && Math.abs(o.position.y) < 0.01 && (o as THREE.Mesh).geometry.type === "PlaneGeometry").forEach((m) => (m.material as THREE.MeshLambertMaterial).color?.set?.("#1a1410"));
  const lamp = makeBankerLamp(9, 3.2); lamp.position.set(-0.78, PD_Y, -0.52); lamp.rotation.y = 0.7; R.add(lamp);
  (d.pane.mesh.material as THREE.MeshBasicMaterial).color.setScalar(0.9);
  // a cigarette in the ashtray with a thin curl of smoke is drawn by the composition; a coffee mug
  R.add(cyl(0.042, 0.038, 0.1, lam({ color: "#d8c8a8" }), 0.62, PD_Y + 0.05, -0.08, 16));
};
// ================= the registry: sunlight through blinds =================
export const beamRegistry = (r: Registry) => {
  const R = r.root; setHemi(R, "#d8c8b0", "#3a3028", 0.75); r.sun.intensity = 0.35;
  const sp = new THREE.SpotLight("#ffd49a", 160, 22, 0.42, 0.25, 1.1); sp.position.set(8.5, 4.4, 1.6); sp.target.position.set(-0.6, 0.9, -1.4);
  sp.castShadow = true; sp.shadow.mapSize.set(2048, 2048); sp.shadow.bias = -0.0004; sp.shadow.camera.near = 2; sp.shadow.camera.far = 20; R.add(sp, sp.target);
  // the blind slats in the right-hand window (they cast the stripes)
  const slat = lam({ color: "#d8d0c0" });
  for (let k = 0; k < 16; k++) { const s = box(0.04, 0.045, 1.6, slat, 4.12, 1.0 + k * 0.095, -0.6); s.castShadow = true; R.add(s); }
  // dusty light beams in the air (additive stripes)
  const beamT = ctex(64, 512, (g) => { const gr = g.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, "rgba(255,220,160,0.0)"); gr.addColorStop(0.2, "rgba(255,220,160,0.5)"); gr.addColorStop(1, "rgba(255,220,160,0.0)"); g.fillStyle = gr; g.fillRect(0, 0, 64, 512); });
  for (let k = 0; k < 6; k++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 5.2), new THREE.MeshBasicMaterial({ map: beamT, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    m.position.set(2.2 - k * 0.05, 1.7 - k * 0.02, -0.2 - k * 0.32); m.rotation.set(0, 0.35, 1.05); R.add(m); }
  const lamp = makeBankerLamp(4, 2.2); lamp.position.set(-1.45, RC_Y, -0.15); lamp.rotation.y = 0.5; R.add(lamp);
};
// ================= the boardroom at sunset =================
const skylineSunset = () => ctex(2048, 640, (g) => { const gr = g.createLinearGradient(0, 0, 0, 640); gr.addColorStop(0, "#3a3a8a"); gr.addColorStop(0.45, "#d8706a"); gr.addColorStop(0.75, "#ffb070"); gr.addColorStop(1, "#ffe0a0"); g.fillStyle = gr; g.fillRect(0, 0, 2048, 640);
  const sg = g.createRadialGradient(1300, 520, 10, 1300, 520, 260); sg.addColorStop(0, "rgba(255,250,220,1)"); sg.addColorStop(0.2, "rgba(255,220,150,0.7)"); sg.addColorStop(1, "rgba(255,180,120,0)"); g.fillStyle = sg; g.fillRect(0, 0, 2048, 640);
  for (let layer = 0; layer < 3; layer++) { const tone = ["#a86a7a", "#7a4a6a", "#4a2a4a"][layer];
    for (let k = 0; k < 26 - layer * 5; k++) { const w = 60 + 90 * rnd(k + layer * 40, 1), h = 140 + 360 * rnd(k + layer * 40, 2) * (1 - layer * 0.15), x = 2048 * rnd(k + layer * 40, 3) - 60;
      g.fillStyle = tone; g.fillRect(x, 640 - h, w, h); g.fillStyle = "rgba(255,210,140,0.55)"; for (let yy = 640 - h + 14; yy < 630; yy += 22) for (let xx = x + 8; xx < x + w - 10; xx += 16) if (rnd(xx * 3 + yy, layer) > 0.72) g.fillRect(xx, yy, 8, 10); } } });
export const sunsetBoard = (b: { root: THREE.Group; sun: THREE.DirectionalLight }) => {
  const R = b.root; const sky = new THREE.Mesh(new THREE.PlaneGeometry(15, 4.6), new THREE.MeshBasicMaterial({ map: skylineSunset(), color: new THREE.Color(1.25, 1.2, 1.15), fog: false })); sky.position.set(0, 1.9, -6.5); R.add(sky);
  b.sun.color.set("#ffb070"); b.sun.intensity = 1.6; b.sun.position.set(3, 2.8, -12); b.sun.target.position.set(0, 0.8, 0);
  findAll<THREE.DirectionalLight>(R, (o) => (o as THREE.DirectionalLight).isDirectionalLight === true && o !== b.sun).forEach((d) => { d.color.set("#ffc090"); d.intensity = 0.9; });
  setHemi(R, "#ffd0b0", "#4a3050", 0.95);
  const front = new THREE.PointLight("#ffb890", 10, 7, 1.6); front.position.set(0.8, 2.2, -2.2); R.add(front);
};
// ================= the 1988 office, evening, lamp-lit =================
export const lampMeeting = (m: { root: THREE.Group; sun: THREE.DirectionalLight }) => {
  const R = m.root; setHemi(R, "#c8a888", "#2a1a14", 0.55); m.sun.intensity = 0.4; m.sun.color.set("#ffd0a0");
  const lamp = makeBankerLamp(7, 3.4); lamp.position.set(1.05, 0.74, -0.55); lamp.rotation.y = -0.6; R.add(lamp);
  const wall = new THREE.PointLight("#ffb878", 9, 5, 1.6); wall.position.set(-2.2, 2.2, -1.9); R.add(wall);
  const sconce = glowSprite("#ffc888", 0.9, 1.2); sconce.position.set(-2.2, 2.2, -2.55); R.add(sconce);
  R.add(box(0.14, 0.24, 0.08, phong({ color: "#c8a050", specular: "#fff0c0", shininess: 60 }), -2.2, 2.1, -2.56));
  const key = new THREE.PointLight("#ffe0b8", 6, 6, 1.5); key.position.set(0.6, 2.4, 1.2); R.add(key);
};

// ================= Hong Kong at night =================
/** a curved Chinese roof: two sloped tiled planes with eaves that turn up at the ends, a ridge with end ornaments */
export const makeRoof = (w: number, d: number, rise: number, col = "#2a8a5a", ridgeCol = "#c8a050") => {
  const g = new THREE.Group(), tiles = ctex(256, 256, (c) => { c.fillStyle = col; c.fillRect(0, 0, 256, 256); for (let x = 0; x < 256; x += 16) { c.fillStyle = "rgba(255,255,255,0.18)"; c.fillRect(x, 0, 5, 256); c.fillStyle = "rgba(0,0,0,0.25)"; c.fillRect(x + 11, 0, 4, 256); } }, [Math.max(1, w / 1.5), 1]);
  const mat = phong({ map: tiles, specular: "#a8ffd0", shininess: 50, side: THREE.DoubleSide });
  for (const s of [-1, 1]) { const geo = new THREE.PlaneGeometry(w * 1.12, d / 2, 24, 4), p = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), u = x / (w * 0.56), v = (y + d / 4) / (d / 2); // v: 0 eave .. 1 ridge
      const up = 0.32 * rise * Math.pow(Math.abs(u), 6) * (1 - v), sag = -0.12 * rise * Math.sin(Math.PI * v) * 0.6; p.setXYZ(i, x, rise * v + up + sag + 0.06 * rise * Math.pow(1 - v, 2) * 2, s * (d / 2) * (1 - v)); }
    geo.computeVertexNormals(); const m = new THREE.Mesh(geo, mat); m.castShadow = true; g.add(m); }
  g.add(box(w * 1.05, rise * 0.12, 0.16, lam({ color: ridgeCol }), 0, rise * 1.02, 0));
  for (const sx of [-1, 1]) { const o = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.5, 8), lam({ color: ridgeCol })); o.position.set(sx * w * 0.53, rise * 1.2, 0); o.rotation.z = -sx * 0.5; g.add(o);
    for (const sz of [-1, 1]) { const e = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.32, 6), lam({ color: col })); e.position.set(sx * w * 0.56, 0.36 * rise, sz * d * 0.5); e.rotation.z = -sx * 0.9; g.add(e); } }
  return sh(g);
};
const plaqueHK = (g: CanvasRenderingContext2D, W: number, H: number) => { g.fillStyle = "#a8141a"; g.fillRect(0, 0, W, H); g.strokeStyle = "#f2c86a"; g.lineWidth = H * 0.06; g.strokeRect(H * 0.08, H * 0.08, W - H * 0.16, H - H * 0.16);
  T(g, "香港", W / 2, H * 0.42, H * 0.5, "#ffd86a", ZH, "900"); T(g, "HONG KONG", W / 2, H * 0.8, H * 0.18, "#ffd86a", SANS, "900"); };
const neonBoard = (txt: string, en: string, col: string) => ctex(512, 256, (g) => { g.fillStyle = "#100a18"; g.fillRect(0, 0, 512, 256); g.shadowColor = col; g.shadowBlur = 22; g.strokeStyle = col; g.lineWidth = 9; g.strokeRect(14, 14, 484, 228);
  T(g, txt, 256, en ? 110 : 132, en ? 118 : 150, col, ZH, "900", "center", 470); if (en) T(g, en, 256, 205, 44, "#ffffff", SANS, "900", "center", 460); });
const NEONB: [string, string, string][] = [["茶餐廳", "CAFE", "#ff4a6a"], ["金舖", "GOLD", "#ffd23a"], ["酒家", "", "#3affb0"], ["藥房", "PHARMACY", "#5ad8ff"], ["時裝", "FASHION", "#ff6ad8"], ["鐘錶", "WATCHES", "#ffd23a"], ["海味", "", "#ff7a2a"], ["當", "", "#ff3a3a"], ["餅家", "BAKERY", "#ffe86a"], ["眼鏡", "OPTICAL", "#7aa0ff"], ["麻雀", "", "#3affd0"], ["涼茶", "HERBAL TEA", "#ff8a3a"]];
export const GATE_Z = -15;
export const hkNight = (R: THREE.Group) => {
  // neon signboards hung out over the street on both sides
  for (let i = 0; i < 22; i++) { const s = i % 2 ? 1 : -1, z = -3 - i * 2.4 - 1.0 * rnd(i, 3), [txt, en, col] = NEONB[i % NEONB.length], w = 2.0 + 1.2 * rnd(i, 4), y = 4.6 + 5.5 * rnd(i, 5);
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.5), new THREE.MeshBasicMaterial({ map: neonBoard(txt, en, col), color: new THREE.Color(1.5, 1.5, 1.5), side: THREE.DoubleSide })); p.position.set(s * (6.4 - w / 2 - 0.15), y, z); R.add(p);
    R.add(box(w, 0.06, 0.06, lam({ color: "#2a2a34" }), p.position.x, y + w * 0.25 + 0.05, z));
    if (i % 4 === 0) { const L = new THREE.PointLight(col, 10, 9, 1.6); L.position.set(p.position.x - s * 0.6, y - 0.6, z + 0.6); R.add(L); } }
  // the paifang gate over the street
  const red = phong({ color: "#b81a1e", specular: "#ff9a8a", shininess: 40 }), stone = lam({ color: "#9a948a" }), gold = phong({ color: "#e8b84a", specular: "#fff0c0", shininess: 80 });
  const G = new THREE.Group(); G.position.set(0, 0, GATE_Z); R.add(G);
  for (const x of [-4.9, -1.9, 1.9, 4.9]) { G.add(cyl(0.22, 0.24, 5.2, red, x, 2.6, 0, 16), box(0.7, 0.5, 0.7, stone, x, 0.25, 0)); }
  G.add(box(10.6, 0.36, 0.42, red, 0, 4.45, 0), box(4.2, 0.3, 0.38, red, 0, 5.45, 0));
  const band = ctex(1024, 64, (g) => { g.fillStyle = "#1e4a8a"; g.fillRect(0, 0, 1024, 64); for (let x = 0; x < 1024; x += 64) { g.fillStyle = "#e8b84a"; g.beginPath(); g.arc(x + 32, 32, 16, 0, 7); g.fill(); g.fillStyle = "#2a8a5a"; g.fillRect(x + 4, 8, 10, 48); g.fillRect(x + 50, 8, 10, 48); } });
  const bm = new THREE.Mesh(new THREE.PlaneGeometry(10.4, 0.42), lam({ map: band })); bm.position.set(0, 4.92, 0.22); G.add(bm);
  const pl = new Pane(2.6, 1.15, 700, 1.25, true); pl.set("hk", plaqueHK); pl.mesh.position.set(0, 4.98, 0.3); G.add(pl.mesh, box(2.8, 1.3, 0.1, gold, 0, 4.98, 0.22));
  const rc = makeRoof(4.4, 1.6, 0.85); rc.position.set(0, 5.62, 0); G.add(rc);
  for (const sx of [-1, 1]) { const rs = makeRoof(3.3, 1.3, 0.6); rs.position.set(sx * 3.4, 4.65, 0); G.add(rs); }
  for (const x of [-3.4, 0, 3.4]) { const ln = makeLantern(0.3); ln.position.set(x, 3.95, 0.25); G.add(ln); }
  const gl = new THREE.PointLight("#ff7a4a", 26, 12, 1.5); gl.position.set(0, 4.2, 2.2); G.add(gl);
  // strings of red lanterns criss-crossing the street
  const N = 9 * 7, lan = new THREE.InstancedMesh(new THREE.SphereGeometry(0.2, 14, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.9, 0.42, 0.28) }), N), caps = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.11, 0.11, 0.07, 10), lam({ color: "#e8b84a" }), N * 2);
  const M = new THREE.Matrix4(); let n = 0;
  for (let r = 0; r < 9; r++) { const z = -2 - r * 4.4 - (r > 2 ? 2.5 : 0), y0 = 6.6 + 0.3 * (r % 2);
    R.add(box(12.6, 0.015, 0.015, lam({ color: "#2a2a30" }), 0, y0 + 0.28, z));
    for (let k = 0; k < 7; k++) { const x = -4.8 + k * 1.6, y = y0 - 0.35 * Math.sin((Math.PI * (k + 0.5)) / 7);
      M.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion(), new THREE.Vector3(1, 1.18, 1)); lan.setMatrixAt(n, M);
      M.compose(new THREE.Vector3(x, y + 0.24, z), new THREE.Quaternion(), new THREE.Vector3(1, 1, 1)); caps.setMatrixAt(2 * n, M); M.compose(new THREE.Vector3(x, y - 0.24, z), new THREE.Quaternion(), new THREE.Vector3(1, 1, 1)); caps.setMatrixAt(2 * n + 1, M); n++; }
    if (r % 2 === 0) { const L = new THREE.PointLight("#ff5a3a", 12, 10, 1.6); L.position.set(0, y0 - 0.6, z); R.add(L); } }
  R.add(lan, caps);
  // the pagoda that closes the street (warm up-lit)
  const P = new THREE.Group(); P.position.set(0, 0, -60.5); R.add(P);
  const wall = phong({ color: "#a81a1e", specular: "#ff8a7a", shininess: 20 });
  P.add(box(14, 5, 6, wall, 0, 2.5, -1), box(10, 4, 5, wall, 0, 7.2, -1), box(6.5, 3.6, 4, wall, 0, 11.6, -1));
  const r1 = makeRoof(16, 7.4, 1.6); r1.position.set(0, 5.0, -1); P.add(r1); const r2 = makeRoof(12, 6.2, 1.4); r2.position.set(0, 9.2, -1); P.add(r2); const r3 = makeRoof(8, 5, 1.3); r3.position.set(0, 13.4, -1); P.add(r3);
  for (let k = 0; k < 6; k++) { const w = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.6), basic("#ffc878", 1.4)); w.position.set(-5 + k * 2, 2.2, 2.02); P.add(w); }
  for (let k = 0; k < 4; k++) { const w = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.3), basic("#ffc878", 1.3)); w.position.set(-3 + k * 2, 7.2, 1.52); P.add(w); }
  for (const x of [-5, 5]) { const L = new THREE.PointLight("#ffb060", 40, 16, 1.4); L.position.set(x, 1.0, 4); P.add(L); }
  for (const x of [-5.5, -2, 2, 5.5]) { const ln = makeLantern(0.45); ln.position.set(x, 4.3, 2.4); P.add(ln); }
  // the tram: a green double-decker with lit windows on the left lane
  const tram = new THREE.Group(); const green = lam({ color: "#2a7a4a" }), cream = lam({ color: "#f4ecd8" }), win = basic("#ffe0a8", 1.35);
  tram.add(box(2.4, 1.3, 9, green, 0, 0.95, 0), box(2.4, 1.2, 9, cream, 0, 2.3, 0), box(2.42, 0.6, 8.6, win, 0, 1.15, 0), box(2.42, 0.6, 8.6, win, 0, 2.4, 0), box(2.3, 0.12, 9.1, lam({ color: "#1e5a3a" }), 0, 3.0, 0));
  const ad = new THREE.Mesh(new THREE.PlaneGeometry(6, 0.55), new THREE.MeshBasicMaterial({ map: neonBoard("電車", "TRAM", "#3affb0"), color: new THREE.Color(1.2, 1.2, 1.2) })); ad.rotation.y = Math.PI / 2; ad.position.set(1.22, 1.75, 0); tram.add(ad);
  const head = glowSprite("#fff0c8", 1.4, 1.4); head.position.set(0, 1.0, 4.6); tram.add(head);
  sh(tram); R.add(tram);
  for (const x of [-2.82, -1.38]) { const t = new THREE.Mesh(new THREE.PlaneGeometry(0.08, 90), lam({ color: "#8a8a90" })); t.rotation.x = -Math.PI / 2; t.position.set(x, 0.012, -25); R.add(t); }
  return tram;
};
export const makeLantern = (s = 0.3) => { const g = new THREE.Group(); const b = new THREE.Mesh(new THREE.SphereGeometry(s, 16, 12), basic("#ff4a2a", 1.7)); b.scale.set(1, 1.15, 1); g.add(b);
  g.add(cyl(s * 0.55, s * 0.55, s * 0.18, lam({ color: "#e8b84a" }), 0, s * 1.12, 0, 12), cyl(s * 0.55, s * 0.55, s * 0.18, lam({ color: "#e8b84a" }), 0, -s * 1.12, 0, 12));
  for (let k = 0; k < 5; k++) g.add(cyl(0.006, 0.006, s * 0.6, lam({ color: "#e8b84a" }), (k - 2) * s * 0.12, -s * 1.5, 0, 4)); return g; };

// ================= inside the flagship =================
export const IN_BACK = -20;
export class StoreInside {
  root = new THREE.Group(); sun: THREE.DirectionalLight; sign: SignRow;
  constructor() {
    const R = this.root, Hh = 4.6;
    const floor = phong({ map: ctex(256, 256, (g) => { g.fillStyle = "#d8c4a4"; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 16; i++) { g.fillStyle = `rgba(120,80,40,${0.08 + 0.08 * rnd(i, 1)})`; g.fillRect(0, i * 16, 256, 2); } }, [10, 16]), specular: "#ffffff", shininess: 90 });
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(16, 30), floor); fl.rotation.x = -Math.PI / 2; fl.position.set(0, 0, -8); fl.receiveShadow = true; R.add(fl);
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(16, 30), lam({ color: "#f4f2ee" })); ceil.rotation.x = Math.PI / 2; ceil.position.set(0, Hh, -8); R.add(ceil);
    for (let z = 2; z > -20; z -= 2.4) for (const x of [-1.6, 1.6]) { const l = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.16), basic("#ffffff", 1.6)); l.rotation.x = Math.PI / 2; l.position.set(x, Hh - 0.01, z); R.add(l); }
    const back = new THREE.Mesh(new THREE.PlaneGeometry(16, Hh), lam({ color: "#f4f2ee" })); back.position.set(0, Hh / 2, IN_BACK); R.add(back);
    // cubby walls both sides: 7 rows x 40 columns of folded stacks, colour gradient along the wall
    const COLS = ["#d4232a", "#e8562a", "#f28a2a", "#f2c23a", "#c8d84a", "#6ab84a", "#2a9a6a", "#2aa8b8", "#2a7ad8", "#3a4ab8", "#6a3aa8", "#a83a98", "#e86aa0", "#f4f2ea", "#b8b4ac", "#5a5a64", "#2a2a30", "#c8a078", "#8a5a3a"];
    const nRow = 8, nCol = 40, cw = 0.5, rh = 0.42; const shelfM = lam({ color: "#f8f8f6" });
    const stacks = new THREE.InstancedMesh(new THREE.BoxGeometry(cw * 0.86, 0.06, 0.34), lam({ color: "#ffffff" }), 2 * nRow * nCol * 4); let n = 0; const M = new THREE.Matrix4(), C = new THREE.Color();
    for (const s of [-1, 1]) { const x0 = s * 2.9;
      R.add(box(0.5, nRow * rh + 0.1, nCol * cw, shelfM, x0 + s * 0.05, (nRow * rh) / 2 + 0.25, 1.5 - (nCol * cw) / 2));
      for (let r = 0; r < nRow; r++) { R.add(box(0.46, 0.03, nCol * cw, lam({ color: "#e8e6e2" }), x0 - s * 0.02, 0.25 + r * rh, 1.5 - (nCol * cw) / 2));
        for (let c = 0; c < nCol; c++) { const z = 1.5 - cw / 2 - c * cw; C.set(COLS[Math.floor((c / nCol) * COLS.length + (s > 0 ? 6 : 0)) % COLS.length]); C.offsetHSL(0, 0, (r % 2 ? 0.04 : -0.02));
          for (let k = 0; k < 4; k++) { M.compose(new THREE.Vector3(x0 - s * 0.05, 0.3 + r * rh + k * 0.065, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI / 2 + 0.03 * (rnd(n, 1) - 0.5), 0)), new THREE.Vector3(1, 1, 1)); stacks.setMatrixAt(n, M); stacks.setColorAt(n, C); n++; } } } }
    stacks.castShadow = true; R.add(stacks);
    // centre tables with stacks
    const tbl = lam({ color: "#e8dcc8" }), tstack = new THREE.InstancedMesh(new THREE.BoxGeometry(0.36, 0.06, 0.3), lam({ color: "#ffffff" }), 6 * 18 * 5); let m = 0;
    for (let i = 0; i < 6; i++) { const z = -3 - i * 3.4, x = 0; R.add(box(1.1, 0.8, 2.2, tbl, x, 0.4, z));
      for (let a = 0; a < 3; a++) for (let b = 0; b < 6; b++) { C.set(COLS[(i * 3 + b) % COLS.length]); for (let k = 0; k < 5; k++) { M.compose(new THREE.Vector3(x - 0.33 + a * 0.33, 0.83 + k * 0.06, z - 0.85 + b * 0.34), new THREE.Quaternion(), new THREE.Vector3(1, 1, 1)); tstack.setMatrixAt(m, M); tstack.setColorAt(m, C); m++; } } }
    R.add(tstack);
    // plain-lettering sign on the back wall
    this.sign = new SignRow(["U", "N", "I", "Q", "L", "O"], [null, null, null, null, null, null], 0.62, 0.8, 0.07, "#1a1a22", "#ffffff", 1.25); this.sign.root.position.set(0, 3.3, IN_BACK + 0.08); R.add(this.sign.root);
    this.sun = new THREE.DirectionalLight("#fff6ec", 0.9); this.sun.position.set(3, 8, 6); this.sun.target.position.set(0, 0, -6); this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048);
    { const sc = this.sun.shadow.camera as THREE.OrthographicCamera; sc.left = -12; sc.right = 12; sc.top = 14; sc.bottom = -14; sc.near = 1; sc.far = 30; } R.add(this.sun, this.sun.target);
    R.add(new THREE.HemisphereLight("#fffaf2", "#c8b498", 1.75));
    for (let z = 0; z > -20; z -= 6) { const L = new THREE.PointLight("#fff0dc", 14, 9, 1.5); L.position.set(0, Hh - 0.4, z); R.add(L); }
  }
  update(t: number) { void t; }
}
void [clamp01, INKC];
export type { V3 };
