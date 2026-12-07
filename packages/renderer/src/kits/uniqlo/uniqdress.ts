// Ported from the Lantern Pro engine: templates/lantern-pro/uniqlo-kit/uniqdress.ts
// (c) Thys; engine lineage MIT, see packages/renderer/LICENSE and THIRD_PARTY_NOTICES.md. Do not import from the reference folder at runtime.
// Uniqlo short, draft 3 (Thys: "too zoomed in, claustrophobic, add more detail"): set dressing so the wider shots are full.
// All original, generic props (no brands): neighbouring 1980s shops, vending machines, bicycles, street trees, a red post box,
// a phone booth, carts, potted plants, a delivery truck; a 1984 office (window over the night city, shelves of binders,
// filing cabinets, other desks with typewriters, a corkboard, a 1984 calendar, a clock, a coat stand); the registry's
// waiting area (benches, a NOW SERVING board, posters, a clock, rope stanchions, a palm); the founder's office (a rail of
// sample shirts, stock boxes, a bookshelf, framed photos, a window at dusk, folded samples on the table); a sunny cafe
// (window, counter with an espresso machine, pendant lamps, little tables, a menu board); the flagship interior extras
// (mannequins, hanging NEW banners, a checkout counter).
import * as THREE from "three";
import { rnd } from "../../engine/paintkit";
import { lam, phong, box, cyl, sh, ctex, SANS, JP, Pane } from "../../engine/pockyprops";
import { T, ZH, INKC, RED } from "../../engine/pocprops";
import { makeCar, PD_Y, RC_Y, RBACK, drawCal88 } from "./uniqkit";
import { makeBankerLamp } from "./uniqkit2";
type G = CanvasRenderingContext2D;
const basic = (c: string, k = 1) => { const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(c) }); m.color.multiplyScalar(k); return m; };
const pane = (w: number, h: number, draw: (g: G, W: number, H: number) => void, px = 512, glow = 1.0, lit = true) => { const p = new Pane(w, h, px, glow, lit); p.set("x", draw); return p.mesh; };
const at = <O extends THREE.Object3D>(o: O, x: number, y: number, z: number, ry = 0) => { o.position.set(x, y, z); o.rotation.y = ry; return o; };

// ---------------- small props ----------------
export const makeVending = (seed = 0) => { const g = new THREE.Group(), body = ["#e8e8ec", "#2a5aa8", "#d4232a"][seed % 3];
  g.add(box(1.0, 1.85, 0.75, phong({ color: body, specular: "#ffffff", shininess: 40 }), 0, 0.925, 0));
  const front = pane(0.86, 1.0, (c, W, H) => { c.fillStyle = "#f4f8ff"; c.fillRect(0, 0, W, H); const C = ["#d4232a", "#2a8a4a", "#f2c23a", "#2a5ad8", "#8a3a2a", "#e86aa0", "#3ab8c8", "#f28a2a"];
    for (let r = 0; r < 4; r++) for (let k = 0; k < 6; k++) { const x = W * (0.08 + k * 0.15), y = H * (0.06 + r * 0.24); c.fillStyle = C[(r * 3 + k + seed) % C.length]; c.beginPath(); c.roundRect(x, y, W * 0.11, H * 0.15, 6); c.fill(); c.fillStyle = "rgba(255,255,255,0.5)"; c.fillRect(x + 4, y + 4, 5, H * 0.1); c.fillStyle = "#2a2a30"; c.fillRect(x, y + H * 0.17, W * 0.11, H * 0.025); } }, 320, 1.3);
  g.add(at(front, 0, 1.3, 0.38)); g.add(box(0.86, 0.32, 0.04, lam({ color: "#2a2a30" }), 0, 0.35, 0.37), box(0.2, 0.3, 0.03, lam({ color: "#c8ccd4" }), 0.3, 0.75, 0.39));
  const L = new THREE.PointLight("#eaf2ff", 3, 2.2, 1.6); L.position.set(0, 1.3, 0.8); g.add(L); return sh(g); };
export const makeBike = (col = "#2a6ad8") => { const g = new THREE.Group(), m = lam({ color: col }), tyre = lam({ color: "#1a1a1e" });
  for (const z of [-0.5, 0.5]) { const w = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.03, 8, 24), tyre); w.position.set(0, 0.34, z); w.rotation.y = Math.PI / 2; g.add(w); }
  const rod = (a: [number, number, number], b: [number, number, number], r = 0.018, mm: THREE.Material = m) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A); const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 8), mm); c.position.copy(A.clone().add(B).multiplyScalar(0.5)); c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); g.add(c); };
  rod([0, 0.34, -0.5], [0, 0.62, -0.05]); rod([0, 0.62, -0.05], [0, 0.34, 0.5]); rod([0, 0.62, -0.05], [0, 0.9, -0.12]); rod([0, 0.34, 0.5], [0, 0.95, 0.42]); rod([0, 0.62, -0.05], [0, 0.85, 0.38]);
  g.add(box(0.1, 0.05, 0.24, lam({ color: "#2a2a30" }), 0, 0.93, -0.12), box(0.5, 0.03, 0.03, lam({ color: "#c8ccd4" }), 0, 0.97, 0.42), box(0.3, 0.2, 0.26, lam({ color: "#c8ccd4" }), 0, 0.92, 0.62)); return sh(g); };
export const makeTree = (h = 4.2, seed = 0) => { const g = new THREE.Group(); g.add(cyl(0.11, 0.16, h * 0.55, lam({ color: "#6a4a32" }), 0, h * 0.275, 0, 8));
  for (let k = 0; k < 7; k++) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.7 + 0.35 * rnd(seed + k, 1), 12, 10), lam({ color: ["#3a7a3a", "#4a8a3a", "#5a9a4a"][k % 3] })); s.position.set(0.7 * (rnd(seed + k, 2) - 0.5) * 2, h * 0.62 + 0.8 * rnd(seed + k, 3), 0.7 * (rnd(seed + k, 4) - 0.5) * 2); g.add(s); }
  g.add(box(1.0, 0.06, 1.0, lam({ color: "#8a7a6a" }), 0, 0.03, 0)); return sh(g); };
export const makePostBox = () => { const g = new THREE.Group(), r = phong({ color: "#d4232a", specular: "#ffb0a0", shininess: 50 }); g.add(cyl(0.22, 0.22, 1.1, r, 0, 0.55, 0, 18), cyl(0.25, 0.22, 0.1, r, 0, 1.15, 0, 18), box(0.24, 0.03, 0.02, lam({ color: "#2a2a30" }), 0, 0.95, 0.22));
  g.add(at(pane(0.22, 0.16, (c, W, H) => { c.fillStyle = "#ffffff"; c.fillRect(0, 0, W, H); T(c, "〒", W / 2, H / 2, H * 0.8, RED, JP, "900"); }, 128, 1.0, false), 0, 0.7, 0.222)); return sh(g); };
export const makePhoneBooth = () => { const g = new THREE.Group(), fr = lam({ color: "#2a8a4a" }), gl = phong({ color: "#cfe4f4", transparent: true, opacity: 0.25, specular: "#ffffff", shininess: 120, depthWrite: false });
  g.add(box(0.9, 0.12, 0.9, fr, 0, 2.15, 0), box(0.9, 0.06, 0.9, lam({ color: "#8a8a90" }), 0, 0.03, 0)); for (const [x, z] of [[-0.43, -0.43], [0.43, -0.43], [-0.43, 0.43], [0.43, 0.43]]) g.add(box(0.05, 2.1, 0.05, fr, x, 1.07, z));
  for (const [x, z, ry] of [[0, 0.43, 0], [0, -0.43, 0], [0.43, 0, Math.PI / 2], [-0.43, 0, Math.PI / 2]] as const) { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 1.9), gl); at(p, x, 1.1, z, ry); g.add(p); }
  g.add(box(0.3, 0.42, 0.2, lam({ color: "#3a9a5a" }), 0, 1.35, -0.32)); const L = basic("#fff8e0", 1.6); g.add(box(0.6, 0.03, 0.6, L, 0, 2.08, 0)); return g; };
export const makeCone = () => { const g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.6, 14), lam({ color: "#f2702a" })), box(0.36, 0.04, 0.36, lam({ color: "#2a2a30" }), 0, -0.3, 0)); g.children[0].position.y = 0.32; g.children[1].position.y = 0.02; return sh(g); };
export const makePlant = (h = 1.1, seed = 0) => { const g = new THREE.Group(); g.add(cyl(0.2, 0.16, 0.4, lam({ color: ["#c86a3a", "#e8e4dc", "#3a3a44"][seed % 3] }), 0, 0.2, 0, 14));
  for (let k = 0; k < 8; k++) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), lam({ color: k % 2 ? "#3a7a3a" : "#4a8a42" })); l.scale.set(0.45, 1.5, 0.45); l.position.set(0.16 * Math.cos(k * 2.3), 0.45 + (h - 0.5) * (k / 8), 0.16 * Math.sin(k * 2.3)); l.rotation.z = 0.5 * Math.cos(k * 1.7); l.rotation.x = 0.4 * Math.sin(k * 1.3); g.add(l); } return sh(g); };
export const makeShopFront = (w: number, h: number, name: string, col: string, seed: number, night = false) => { const g = new THREE.Group(), wall = lam({ color: ["#e8dcc8", "#d8c8b0", "#c8d0d8", "#e4d4c4", "#d0c4b4"][seed % 5] });
  g.add(box(w, h, 6, wall, 0, h / 2, -3), box(w + 0.2, 0.25, 0.3, lam({ color: "#5a5a66" }), 0, h, 0.05));
  const win = pane(w - 0.6, 2.2, (c, W, H) => { c.fillStyle = night ? "#ffe8c0" : "#f4ecd8"; c.fillRect(0, 0, W, H); const C = ["#c8462a", "#2a5a9a", "#e8b83a", "#4a8a5a", "#6a4a8a"]; for (let k = 0; k < 8; k++) { c.fillStyle = C[(k + seed) % C.length]; c.fillRect(W * (0.05 + k * 0.115), H * (0.45 + 0.2 * rnd(seed + k, 3)), W * 0.08, H * 0.4); }
    c.strokeStyle = "#3a3a44"; c.lineWidth = 10; c.strokeRect(0, 0, W, H); c.beginPath(); c.moveTo(W * 0.5, 0); c.lineTo(W * 0.5, H); c.stroke(); }, 512, 1.08);
  g.add(at(win, 0, 1.25, 0.01)); const awnT = ctex(512, 128, (c) => { for (let k = 0; k < 16; k++) { c.fillStyle = k % 2 ? "#ffffff" : col; c.fillRect(k * 32, 0, 32, 128); } });
  const aw = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.3, 0.9), lam({ map: awnT, side: THREE.DoubleSide })); aw.position.set(0, 2.75, 0.4); aw.rotation.x = -0.6; g.add(aw);
  g.add(at(pane(w * 0.7, 0.7, (c, W, H) => { c.fillStyle = col; c.fillRect(0, 0, W, H); c.strokeStyle = "#ffffff"; c.lineWidth = 8; c.strokeRect(8, 8, W - 16, H - 16); T(c, name, W / 2, H * 0.55, H * 0.6, "#ffffff", JP, "900", "center", W * 0.9); }, 512, 1.05), 0, 3.6, 0.03));
  for (let f = 1; f < Math.floor(h / 2.6); f++) for (let k = 0; k < 3; k++) g.add(at(new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.1), night ? basic(rnd(seed + f + k, 2) > 0.4 ? "#ffd890" : "#2a2a38", 1.2) : lam({ color: "#7a9ac0" })), (k - 1) * (w / 3.2), 2.6 * f + 1.6, 0.01));
  return sh(g); };
export const makeCartRow = (n = 4) => { const g = new THREE.Group(), w = lam({ color: "#a8acb4" }), r = lam({ color: "#d4232a" });
  for (let i = 0; i < n; i++) { const c = new THREE.Group(); c.add(box(0.5, 0.02, 0.8, w, 0, 0.45, 0), box(0.02, 0.4, 0.8, w, -0.25, 0.65, 0), box(0.02, 0.4, 0.8, w, 0.25, 0.65, 0), box(0.5, 0.4, 0.02, w, 0, 0.65, -0.4), box(0.5, 0.04, 0.04, r, 0, 1.0, 0.46), box(0.46, 0.38, 0.02, w, 0, 0.62, 0.4));
    for (const [x, z] of [[-0.2, -0.32], [0.2, -0.32], [-0.2, 0.32], [0.2, 0.32]]) c.add(cyl(0.05, 0.05, 0.04, lam({ color: "#2a2a30" }), x, 0.05, z, 10).rotateZ(Math.PI / 2)); c.position.z = i * 0.24; g.add(c); } return sh(g); };
export const makeBinderShelf = (w = 1.8, h = 2.0, seed = 0) => { const g = new THREE.Group(), wood = lam({ color: "#6a4a2e" }); g.add(box(w, h, 0.36, wood, 0, h / 2, 0)); const C = ["#2a4a8a", "#c8462a", "#e8c870", "#4a7a4a", "#f4f0e4", "#6a3a6a", "#2a2a30"];
  const n = Math.floor(h / 0.45); for (let r = 0; r < n; r++) { g.add(box(w - 0.06, 0.4, 0.02, lam({ color: "#3a2a1e" }), 0, 0.25 + r * 0.45, 0.17)); let x = -w / 2 + 0.06; let k = 0;
    while (x < w / 2 - 0.12) { const bw = 0.05 + 0.04 * rnd(seed + r * 40 + k, 1), bh = 0.28 + 0.08 * rnd(seed + r * 40 + k, 2); g.add(box(bw, bh, 0.26, lam({ color: C[(seed + r * 7 + k) % C.length] }), x + bw / 2, 0.06 + r * 0.45 + bh / 2, 0.04)); x += bw + 0.008; k++; if (rnd(seed + r + k, 5) > 0.92) x += 0.12; } }
  return sh(g); };
export const makeFiling = (drawers = 4) => { const g = new THREE.Group(); g.add(box(0.5, drawers * 0.33, 0.62, lam({ color: "#8a9aa0" }), 0, (drawers * 0.33) / 2, 0)); for (let d = 0; d < drawers; d++) g.add(box(0.46, 0.3, 0.02, lam({ color: "#9aaab0" }), 0, 0.17 + d * 0.33, 0.315), box(0.16, 0.025, 0.03, lam({ color: "#d8dce0" }), 0, 0.24 + d * 0.33, 0.33)); return sh(g); };
export const makeTypewriter = () => { const g = new THREE.Group(); g.add(box(0.42, 0.1, 0.34, lam({ color: "#3a4a5a" }), 0, 0.05, 0), box(0.46, 0.06, 0.08, lam({ color: "#2a2a30" }), 0, 0.14, -0.14), box(0.3, 0.2, 0.01, lam({ color: "#fbfaf4" }), 0, 0.24, -0.16));
  for (let r = 0; r < 3; r++) for (let k = 0; k < 9; k++) g.add(cyl(0.013, 0.013, 0.012, lam({ color: "#e8e4dc" }), -0.16 + k * 0.04, 0.11 + r * 0.008, 0.04 + r * 0.04, 8)); return sh(g); };
export const makeDeskPhone = (col = "#e8e0d0") => { const g = new THREE.Group(); g.add(box(0.2, 0.07, 0.22, lam({ color: col }), 0, 0.035, 0), box(0.22, 0.04, 0.06, lam({ color: col }), 0, 0.09, -0.05)); return sh(g); };
export const makeCoatStand = () => { const g = new THREE.Group(), w = lam({ color: "#5a3a22" }); g.add(cyl(0.025, 0.03, 1.8, w, 0, 0.9, 0, 8), cyl(0.22, 0.22, 0.03, w, 0, 0.015, 0, 14));
  g.add(box(0.36, 0.7, 0.12, lam({ color: "#4a4a58" }), 0.08, 1.35, 0.06)); const hat = cyl(0.12, 0.12, 0.1, lam({ color: "#3a2a22" }), -0.06, 1.82, 0, 14); g.add(hat); return sh(g); };
export const makeBench = (w = 1.8) => { const g = new THREE.Group(), wd = lam({ color: "#8a5a32" }), mt = lam({ color: "#3a3a44" }); g.add(box(w, 0.05, 0.42, wd, 0, 0.46, 0), box(w, 0.4, 0.05, wd, 0, 0.72, -0.2));
  for (const x of [-w / 2 + 0.1, w / 2 - 0.1]) g.add(box(0.05, 0.46, 0.4, mt, x, 0.23, 0)); return sh(g); };
export const makeStanchions = (n = 3, gap = 1.0) => { const g = new THREE.Group(), br = phong({ color: "#c8a050", specular: "#fff0c0", shininess: 80 });
  for (let i = 0; i < n; i++) { g.add(cyl(0.03, 0.03, 0.95, br, i * gap, 0.475, 0, 10), cyl(0.16, 0.16, 0.03, br, i * gap, 0.015, 0, 16)); if (i < n - 1) { const rope = new THREE.Mesh(new THREE.TorusGeometry(gap / 2, 0.025, 6, 20, Math.PI), lam({ color: "#8a1a2a" })); rope.position.set(i * gap + gap / 2, 0.9, 0); rope.rotation.z = Math.PI; g.add(rope); } } return sh(g); };
export const makeClothesRail = (seed = 0, n = 9, w = 1.6) => { const g = new THREE.Group(), chrome = phong({ color: "#c8ccd4", specular: "#ffffff", shininess: 90 });
  g.add(box(w, 0.03, 0.03, chrome, 0, 1.55, 0)); for (const x of [-w / 2, w / 2]) g.add(cyl(0.015, 0.015, 1.55, chrome, x, 0.775, 0, 8), box(0.04, 0.03, 0.5, chrome, x, 0.03, 0));
  const C = ["#d4232a", "#f2c23a", "#2a5ad8", "#3aa86a", "#f4f4f0", "#2a2a34", "#e86aa0", "#6ac8e8", "#c8783a"];
  for (let i = 0; i < n; i++) { const col = C[(i + seed) % C.length], t = ctex(128, 160, (c) => { c.clearRect(0, 0, 128, 160); c.fillStyle = col; c.beginPath(); c.moveTo(40, 10); c.lineTo(88, 10); c.lineTo(124, 40); c.lineTo(108, 62); c.lineTo(96, 52); c.lineTo(96, 156); c.lineTo(32, 156); c.lineTo(32, 52); c.lineTo(20, 62); c.lineTo(4, 40); c.closePath(); c.fill(); c.strokeStyle = "rgba(0,0,0,0.35)"; c.lineWidth = 4; c.stroke(); c.fillStyle = "rgba(255,255,255,0.25)"; c.beginPath(); c.arc(64, 14, 14, 0, Math.PI); c.fill(); });
    const s = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.62), lam({ map: t, transparent: true, alphaTest: 0.5, side: THREE.DoubleSide })); s.position.set(-w / 2 + 0.12 + i * ((w - 0.24) / (n - 1)), 1.2, 0); s.rotation.y = Math.PI / 2 - 0.25; g.add(s);
    g.add(box(0.005, 0.08, 0.005, chrome, s.position.x, 1.53, 0)); } return g; };
export const makeStockBoxes = (n = 5, seed = 0) => { const g = new THREE.Group(); for (let i = 0; i < n; i++) { const b = box(0.55, 0.38, 0.45, lam({ color: "#c89a62" }), 0.04 * (rnd(seed + i, 1) - 0.5), 0.19 + i * 0.38, 0, 0.15 * (rnd(seed + i, 2) - 0.5)); g.add(b);
    g.add(at(pane(0.3, 0.12, (c, W, H) => { c.fillStyle = "#e8d8b0"; c.fillRect(0, 0, W, H); T(c, "SAMPLES", W / 2, H * 0.55, H * 0.6, "#3a2a1a", SANS, "900"); }, 128, 1.0, false), b.position.x, b.position.y, 0.226)); } return sh(g); };
export const makeFrame = (draw: (g: G, W: number, H: number) => void, w = 0.42, h = 0.32) => { const g = new THREE.Group(); g.add(box(w + 0.05, h + 0.05, 0.03, lam({ color: "#3a2a1e" }), 0, 0, 0), at(pane(w, h, draw, 256, 1.0, false), 0, 0, 0.016)); return g; };
export const makeMannequin = (col = "#d4232a", pants = "#2a2a34") => { const g = new THREE.Group(), skin = lam({ color: "#e8e4dc" }); const head = new THREE.Mesh(new THREE.SphereGeometry(0.12, 14, 12), skin); head.position.y = 1.62; g.add(head);
  g.add(cyl(0.16, 0.2, 0.55, lam({ color: col }), 0, 1.25, 0, 14), cyl(0.15, 0.12, 0.62, lam({ color: pants }), 0, 0.68, 0, 14), cyl(0.03, 0.03, 0.4, skin, 0, 0.2, 0, 8), cyl(0.18, 0.18, 0.03, lam({ color: "#c8ccd4" }), 0, 0.015, 0, 14)); return sh(g); };
export const makeEspresso = () => { const g = new THREE.Group(), st = phong({ color: "#c8ccd4", specular: "#ffffff", shininess: 90 }); g.add(box(0.7, 0.45, 0.45, st, 0, 0.225, 0), box(0.7, 0.06, 0.45, lam({ color: "#2a2a30" }), 0, 0.48, 0));
  for (const x of [-0.18, 0.18]) g.add(cyl(0.035, 0.03, 0.08, st, x, 0.14, 0.2, 10), cyl(0.04, 0.035, 0.07, lam({ color: "#fbfaf4" }), x, 0.04, 0.24, 12)); return sh(g); };
export const makeCafeTable = (seed = 0) => { const g = new THREE.Group(), top = lam({ color: "#e8e0d0" }), mt = lam({ color: "#2a2a30" }); g.add(cyl(0.38, 0.38, 0.03, top, 0, 1.05, 0, 20), cyl(0.03, 0.03, 1.04, mt, 0, 0.52, 0, 8), cyl(0.22, 0.22, 0.02, mt, 0, 0.01, 0, 16));
  g.add(cyl(0.04, 0.035, 0.08, lam({ color: "#fbfaf4" }), 0.12, 1.1, 0.05, 12), cyl(0.07, 0.07, 0.008, lam({ color: "#fbfaf4" }), 0.12, 1.07, 0.05, 16)); if (seed % 2) g.add(box(0.14, 0.03, 0.1, lam({ color: "#d8a050" }), -0.14, 1.08, -0.06)); return sh(g); };

// ---------------- drawings ----------------
const nightCity = (c: G, W: number, H: number) => { const gr = c.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, "#0a0c22"); gr.addColorStop(1, "#2a1e4a"); c.fillStyle = gr; c.fillRect(0, 0, W, H);
  for (let k = 0; k < 18; k++) { const w = W * (0.05 + 0.08 * rnd(k, 1)), h = H * (0.25 + 0.5 * rnd(k, 2)), x = W * rnd(k, 3); c.fillStyle = "#14142a"; c.fillRect(x, H - h, w, h); c.fillStyle = "rgba(255,210,140,0.85)"; for (let y = H - h + 8; y < H - 6; y += 12) for (let xx = x + 4; xx < x + w - 6; xx += 9) if (rnd(xx + y * 7, k) > 0.62) c.fillRect(xx, y, 4, 6); }
  c.fillStyle = "#fff8e0"; c.beginPath(); c.arc(W * 0.8, H * 0.18, H * 0.05, 0, 7); c.fill(); };
const dusk = (c: G, W: number, H: number) => { const gr = c.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, "#3a3a7a"); gr.addColorStop(0.6, "#e8806a"); gr.addColorStop(1, "#ffd090"); c.fillStyle = gr; c.fillRect(0, 0, W, H);
  for (let k = 0; k < 12; k++) { const w = W * (0.06 + 0.1 * rnd(k, 4)), h = H * (0.15 + 0.3 * rnd(k, 5)), x = W * rnd(k, 6); c.fillStyle = "#5a3a5a"; c.fillRect(x, H - h, w, h); } };
const morning = (c: G, W: number, H: number) => { const gr = c.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, "#9ac8f0"); gr.addColorStop(1, "#f4f0e0"); c.fillStyle = gr; c.fillRect(0, 0, W, H);
  for (let k = 0; k < 10; k++) { const w = W * (0.08 + 0.1 * rnd(k, 7)), h = H * (0.3 + 0.4 * rnd(k, 8)), x = W * rnd(k, 9); c.fillStyle = ["#d8d0c4", "#c8d0d8", "#e8dcc8"][k % 3]; c.fillRect(x, H - h, w, h); c.fillStyle = "#8ab0d0"; for (let y = H - h + 10; y < H - 8; y += 16) for (let xx = x + 6; xx < x + w - 8; xx += 12) c.fillRect(xx, y, 6, 8); }
  c.fillStyle = "#4a8a3a"; for (let k = 0; k < 6; k++) { c.beginPath(); c.arc(W * (0.1 + k * 0.17), H * 0.92, H * 0.08, 0, 7); c.fill(); } };
const calendar = (year: string) => (c: G, W: number, H: number) => { c.fillStyle = "#fbfaf4"; c.fillRect(0, 0, W, H); c.fillStyle = RED; c.fillRect(0, 0, W, H * 0.3); T(c, year, W / 2, H * 0.16, H * 0.2, "#ffffff", SANS, "900"); c.fillStyle = "#8a8e96"; for (let r = 0; r < 5; r++) for (let k = 0; k < 7; k++) c.fillRect(W * (0.08 + k * 0.125), H * (0.38 + r * 0.115), W * 0.08, H * 0.06); };
const clockFace = (c: G, W: number, H: number) => { c.fillStyle = "#fbfaf4"; c.beginPath(); c.arc(W / 2, H / 2, W * 0.46, 0, 7); c.fill(); c.strokeStyle = INKC; c.lineWidth = W * 0.05; c.stroke(); c.fillStyle = INKC;
  for (let k = 0; k < 12; k++) { const a = (k / 12) * 6.283; c.fillRect(W / 2 + Math.cos(a) * W * 0.36 - 3, H / 2 + Math.sin(a) * H * 0.36 - 3, 6, 6); } c.lineWidth = W * 0.035; c.lineCap = "round"; c.beginPath(); c.moveTo(W / 2, H / 2); c.lineTo(W * 0.5, H * 0.24); c.moveTo(W / 2, H / 2); c.lineTo(W * 0.68, H * 0.56); c.stroke(); };
const corkboard = (c: G, W: number, H: number) => { c.fillStyle = "#c89a62"; c.fillRect(0, 0, W, H); c.strokeStyle = "#6a4a2e"; c.lineWidth = W * 0.04; c.strokeRect(0, 0, W, H); const C = ["#fff6c8", "#fbfaf4", "#c8e8f8", "#f8d0d8"];
  for (let k = 0; k < 9; k++) { const x = W * (0.08 + 0.28 * (k % 3) + 0.04 * rnd(k, 1)), y = H * (0.08 + 0.3 * Math.floor(k / 3) + 0.04 * rnd(k, 2)); c.save(); c.translate(x, y); c.rotate(0.15 * (rnd(k, 3) - 0.5)); c.fillStyle = C[k % 4]; c.fillRect(0, 0, W * 0.24, H * 0.24); c.fillStyle = "#9aa6b8"; for (let i = 0; i < 4; i++) c.fillRect(W * 0.02, H * (0.05 + i * 0.045), W * 0.18, 3); c.fillStyle = RED; c.beginPath(); c.arc(W * 0.12, H * 0.012, W * 0.015, 0, 7); c.fill(); c.restore(); } };
const poster = (t1: string, t2: string, bg: string) => (c: G, W: number, H: number) => { c.fillStyle = bg; c.fillRect(0, 0, W, H); c.strokeStyle = "#ffffff"; c.lineWidth = W * 0.03; c.strokeRect(W * 0.05, H * 0.04, W * 0.9, H * 0.92); T(c, t1, W / 2, H * 0.35, H * 0.18, "#ffffff", ZH, "900", "center", W * 0.86); T(c, t2, W / 2, H * 0.62, H * 0.08, "#ffffff", SANS, "900", "center", W * 0.86); c.fillStyle = "rgba(255,255,255,0.6)"; for (let i = 0; i < 3; i++) c.fillRect(W * 0.15, H * (0.75 + i * 0.05), W * 0.7, 4); };
const serving = (c: G, W: number, H: number) => { c.fillStyle = "#14141a"; c.fillRect(0, 0, W, H); T(c, "NOW SERVING", W / 2, H * 0.28, H * 0.2, "#ffd23a", SANS, "900"); T(c, "27", W / 2, H * 0.7, H * 0.5, "#ff5a3a", SANS, "900"); };
const menu = (c: G, W: number, H: number) => { c.fillStyle = "#1e2a22"; c.fillRect(0, 0, W, H); T(c, "MENU", W / 2, H * 0.12, H * 0.09, "#f4f0e4", "Georgia, serif", "900"); const it = ["COFFEE", "LATTE", "TEA", "TOAST", "CROISSANT", "CAKE"]; it.forEach((s, i) => { c.fillStyle = "#f4f0e4"; c.font = `700 ${H * 0.055}px ${SANS}`; c.textAlign = "left"; c.fillText(s, W * 0.1, H * (0.28 + i * 0.11)); c.textAlign = "right"; c.fillText(`¥${300 + i * 80}`, W * 0.9, H * (0.28 + i * 0.11)); }); };
const photo = (k: number) => (c: G, W: number, H: number) => { const gr = c.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, ["#9ac8e8", "#e8c89a", "#c8e0b0"][k % 3]); gr.addColorStop(1, "#f4f0e4"); c.fillStyle = gr; c.fillRect(0, 0, W, H); c.fillStyle = "#3a3a44"; for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(W * (0.3 + i * 0.2), H * 0.55, H * 0.1, 0, 7); c.fill(); c.fillRect(W * (0.25 + i * 0.2), H * 0.65, W * 0.1, H * 0.3); } };

// ---------------- per-set dressing ----------------
export const dressRoadside = (R: THREE.Group) => {
  // neighbouring shops on both sides of the store (same frontage line)
  [["喫茶", "#7a4a2a", 13.8, 7], ["本屋", "#2a5a9a", 20.2, 9], ["薬局", "#2a8a4a", 26.6, 8], ["寿司", "#c8232a", -13.8, 8], ["電器", "#e8701a", -20.2, 10], ["花屋", "#d86a9a", -26.6, 7]].forEach(([n, col, x, h], i) => { const s = makeShopFront(6.2, h as number, n as string, col as string, i); s.position.set(x as number, 0, -0.5); R.add(s); });
  // along the frontage: vending machines, carts, plants, bikes, a post box, a phone booth, cones
  for (let k = 0; k < 3; k++) { const v = makeVending(k); v.position.set(8.0 + k * 1.05, 0, 0.45); R.add(v); }
  { const c = makeCartRow(5); c.position.set(-3.6, 0, 0.6); R.add(c); }
  for (const x of [-2.1, 2.1]) { const p = makePlant(1.2, x > 0 ? 1 : 0); p.position.set(x, 0, 0.45); R.add(p); }
  for (let k = 0; k < 5; k++) { const b = makeBike(["#2a6ad8", "#d4232a", "#e8e4dc", "#2a8a4a", "#f2c23a"][k]); b.position.set(-8.6 + k * 0.62, 0, 4.4); b.rotation.y = 0.15 * (rnd(k, 3) - 0.5); R.add(b); }
  { const p = makePostBox(); p.position.set(-1.6, 0.12, 5.7); R.add(p); } { const b = makePhoneBooth(); b.position.set(-5.2, 0.12, 5.65); R.add(b); }
  for (const x of [-12.5, -11.8, 12.2]) { const c = makeCone(); c.position.set(x, 0, 4.6); R.add(c); }
  for (let x = -34; x <= 34; x += 6.8) if (Math.abs(x) > 3.5) { const t = makeTree(4.4, Math.round(x)); t.position.set(x, 0.12, 5.75); R.add(t); }
  for (const [x, c] of [[-11.2, "#3a5a8a"], [11.6, "#c8a050"], [-13.8, "#e8e4dc"]] as const) { const car = makeCar(c, 5); car.position.set(x, 0, 3.0); car.rotation.y = Math.PI; R.add(car); }
  { const t = new THREE.Group(); t.add(box(2.1, 2.2, 4.4, lam({ color: "#f4f2ec" }), 0, 1.5, -0.8), box(2.0, 1.6, 1.8, lam({ color: "#2a5a9a" }), 0, 1.2, 2.3), box(1.9, 0.6, 0.05, phong({ color: "#9ab8c8", shininess: 100 }), 0, 1.6, 3.21));
    t.add(at(pane(3.6, 0.9, (c, W, H) => { c.fillStyle = "#f4f2ec"; c.fillRect(0, 0, W, H); T(c, "配送 DELIVERY", W / 2, H * 0.55, H * 0.5, "#2a5a9a", JP, "900"); }, 512, 1.0, false), 1.06, 1.7, -0.8, Math.PI / 2));
    for (const [x, z] of [[-0.95, -2.2], [0.95, -2.2], [-0.95, 2.2], [0.95, 2.2]]) t.add(cyl(0.36, 0.36, 0.25, lam({ color: "#1a1a1e" }), x, 0.36, z, 14).rotateZ(Math.PI / 2)); sh(t); t.position.set(-15.5, 0, 2.6); R.add(t); }
  // little roof clutter: a water tank and an ad board on the store roof
  R.add(box(1.6, 1.2, 1.6, lam({ color: "#c8ccd4" }), -6, 7.2, -6), cyl(0.05, 0.05, 1.2, lam({ color: "#8a8a90" }), -6, 6.6, -5.2, 6));
};
export const dressOffice = (R: THREE.Group) => {
  const H = 2.9; const wall = lam({ color: "#5a4a3e" });
  const back = new THREE.Mesh(new THREE.PlaneGeometry(9, H), wall); back.position.set(0, H / 2, -3.2); R.add(back);
  for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(8, H), wall); w.position.set(s * 4, H / 2, 0.5); w.rotation.y = -s * Math.PI / 2; R.add(w); }
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(9, 8), lam({ color: "#3a322a" })); ceil.rotation.x = Math.PI / 2; ceil.position.set(0, H, 0.5); R.add(ceil);
  // the window over the night city
  R.add(at(pane(2.4, 1.4, nightCity, 900, 1.15), 1.2, 1.65, -3.18)); for (const x of [0, 1.2, 2.4]) R.add(box(0.06, 1.46, 0.06, lam({ color: "#2a221a" }), x, 1.65, -3.15)); R.add(box(2.5, 0.06, 0.1, lam({ color: "#2a221a" }), 1.2, 0.92, -3.12), box(2.5, 0.06, 0.06, lam({ color: "#2a221a" }), 1.2, 2.38, -3.15));
  { const s = makeBinderShelf(1.8, 2.1, 3); s.position.set(-2.1, 0, -2.98); R.add(s); }
  for (let k = 0; k < 2; k++) { const f = makeFiling(4); f.position.set(3.3, 0, -2.0 + k * 0.62); f.rotation.y = -Math.PI / 2; R.add(f); }
  R.add(at(pane(1.0, 0.7, corkboard, 512, 1.0, false), -0.4, 1.75, -3.18), at(pane(0.4, 0.52, calendar("1984"), 256, 1.0, false), 3.95, 1.75, -1.0, -Math.PI / 2), at(pane(0.36, 0.36, clockFace, 256, 1.0, false), -2.1, 2.45, -3.18));
  // two other desks (typewriter, phone, papers), a coat stand, a second small lamp far back
  for (const [x, z] of [[-2.6, 0.2], [2.5, 0.6]]) { const d = new THREE.Group(); d.add(box(1.5, 0.05, 0.8, lam({ color: "#6a4a2e" }), 0, 0.74, 0), box(1.46, 0.7, 0.04, lam({ color: "#5a3e24" }), 0, 0.37, -0.38));
    const tw = makeTypewriter(); tw.position.set(-0.2, 0.765, 0); d.add(tw); const ph = makeDeskPhone(); ph.position.set(0.5, 0.765, -0.1); d.add(ph);
    for (let k = 0; k < 4; k++) d.add(box(0.22, 0.004, 0.3, lam({ color: "#fbfaf4" }), 0.35 + 0.02 * k, 0.77 + k * 0.004, 0.2, 0.2 * (rnd(k + x, 1) - 0.5))); d.position.set(x, 0, z); R.add(sh(d)); }
  { const c = makeCoatStand(); c.position.set(-3.4, 0, -2.4); R.add(c); }
  { const l = makeBankerLamp(3, 2.2); l.position.set(2.2, 0.765, 0.45); R.add(l); }
  // on the hero desk: an ashtray, a phone, a mug of pens, folders (already), a stack of paper
  { const ph = makeDeskPhone("#2a2a30"); ph.position.set(0.95, PD_Y, -0.55); R.add(ph); }
  for (let k = 0; k < 6; k++) R.add(box(0.3, 0.004, 0.4, lam({ color: "#fbfaf4" }), -0.95 + 0.01 * k, PD_Y + 0.003 + k * 0.004, 0.45, 0.25 * (rnd(k, 4) - 0.5)));
};
export const dressRegistry = (R: THREE.Group) => {
  { const b = makeBench(2.0); b.position.set(-3.2, 0, 0.9); b.rotation.y = Math.PI / 2; R.add(b); } { const b = makeBench(2.0); b.position.set(3.2, 0, 1.0); b.rotation.y = -Math.PI / 2; R.add(b); }
  { const s = makeStanchions(3, 0.9); s.position.set(-3.0, 0, 0.9); R.add(s); }
  R.add(at(pane(0.9, 0.5, serving, 512, 1.35), -1.5, 2.55, RBACK + 0.04), at(pane(0.36, 0.36, clockFace, 256, 1.0, false), 1.55, 2.55, RBACK + 0.03));
  R.add(at(pane(0.55, 0.78, poster("公告", "NOTICE", "#2a5a9a"), 256, 1.0, false), -2.6, 1.85, RBACK + 0.03), at(pane(0.55, 0.78, poster("請排隊", "PLEASE QUEUE", "#a81a1e"), 256, 1.0, false), 2.55, 1.85, RBACK + 0.03));
  { const p = makePlant(1.8, 2); p.position.set(3.6, 0, -1.8); R.add(p); } { const p = makePlant(1.4, 0); p.position.set(-3.7, 0, -1.7); R.add(p); }
  // on the counter: in-trays, a bell, a pen cup, a name plate; under the clerk's side: a filing trolley
  R.add(box(0.3, 0.06, 0.24, lam({ color: "#8a6a4a" }), -0.45, RC_Y + 0.03, -0.18), cyl(0.04, 0.035, 0.1, lam({ color: "#3a5a8a" }), 0.95, RC_Y + 0.05, -0.2, 12), cyl(0.05, 0.05, 0.04, phong({ color: "#c8a050", specular: "#ffffff", shininess: 80 }), 1.5, RC_Y + 0.02, 0.15, 14));
  R.add(at(pane(0.34, 0.09, (c, W, H) => { c.fillStyle = "#2a2a30"; c.fillRect(0, 0, W, H); T(c, "CLERK · 書記", W / 2, H * 0.55, H * 0.6, "#e8c86a", SANS, "900"); }, 256, 1.0, false), 0.55, RC_Y + 0.05, 0.36));
};
export const dressBoardroom = (R: THREE.Group) => {
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { const l = box(0.26, 0.015, 0.18, lam({ color: "#2a2a30" }), s * 0.45, 0.78, -3.2 + i * 0.95); R.add(l); const scr = box(0.26, 0.16, 0.01, basic("#2a3a5a", 0.8), s * 0.45, 0.86, -3.27 + i * 0.95); scr.rotation.x = -0.25; R.add(scr); }
  R.add(at(pane(0.9, 0.5, (c, W, H) => { c.fillStyle = "#1a2a4a"; c.fillRect(0, 0, W, H); c.fillStyle = "#d4232a"; c.beginPath(); c.moveTo(W * 0.1, H * 0.3); c.lineTo(W * 0.5, H * 0.5); c.lineTo(W * 0.9, H * 0.85); c.lineWidth = 8; c.strokeStyle = "#ff5a5a"; c.stroke(); T(c, "Q?!", W * 0.8, H * 0.25, H * 0.3, "#ffd23a", SANS, "900"); }, 512, 1.2), -3.5, 1.7, -4.0, Math.PI / 4));
};
export const dressOffice88 = (R: THREE.Group, MBACK: number) => {
  { const r = makeClothesRail(0, 10, 1.7); r.position.set(-2.45, 0, -1.75); r.rotation.y = 0.35; R.add(r); }
  { const b = makeStockBoxes(4, 1); b.position.set(2.45, 0, -2.25); b.rotation.y = -0.3; R.add(b); const b2 = makeStockBoxes(2, 5); b2.position.set(3.0, 0, -1.7); b2.rotation.y = 0.2; R.add(b2); }
  { const s = makeBinderShelf(1.4, 2.0, 7); s.position.set(-3.3, 0, 0.2); s.rotation.y = Math.PI / 2; R.add(s); }
  R.add(at(makeFrame(photo(0)), -1.3, 2.15, MBACK + 0.03), at(makeFrame(photo(1), 0.36, 0.28), 1.55, 2.1, MBACK + 0.03), at(makeFrame(photo(2), 0.3, 0.4), 1.6, 1.55, MBACK + 0.03));
  R.add(at(pane(1.6, 1.1, dusk, 600, 1.1), 3.48, 1.65, -0.6, -Math.PI / 2)); for (const z of [-1.4, -0.6, 0.2]) R.add(box(0.06, 1.16, 0.06, lam({ color: "#3a2a1e" }), 3.46, 1.65, z));
  // folded samples, a swatch book and a tape measure on the table
  const C = ["#d4232a", "#f2c23a", "#2a5ad8", "#3aa86a", "#f4f4f0"]; for (let k = 0; k < 4; k++) for (let j = 0; j < 4; j++) R.add(box(0.3, 0.05, 0.24, lam({ color: C[(k + j) % C.length] }), -0.75 + k * 0.34, 0.765 + j * 0.05, -0.65));
  R.add(box(0.26, 0.04, 0.2, lam({ color: "#6a3a6a" }), 0.5, 0.76, -0.2, 0.3), cyl(0.05, 0.05, 0.03, lam({ color: "#f2c23a" }), 0.85, 0.755, -0.15, 16));
};
export const dressCafe = (R: THREE.Group) => {
  const H = 3.2; R.add(at(new THREE.Mesh(new THREE.PlaneGeometry(10, H), lam({ color: "#e8dcc8" })), 0, H / 2, -3.4));
  R.add(at(pane(3.6, 1.8, morning, 900, 1.2), 1.2, 1.7, -3.38)); for (const x of [-0.6, 0.6, 1.8, 3.0]) R.add(box(0.07, 1.86, 0.08, lam({ color: "#f4f2ee" }), x, 1.7, -3.35));
  const sun = new THREE.DirectionalLight("#ffe8c0", 1.0); sun.position.set(1.2, 3.5, -7); sun.target.position.set(0, 0.7, 1); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); { const sc = sun.shadow.camera as THREE.OrthographicCamera; sc.left = -5; sc.right = 5; sc.top = 5; sc.bottom = -5; sc.near = 1; sc.far = 16; } R.add(sun, sun.target);
  const ctr = new THREE.Group(); ctr.add(box(2.6, 1.0, 0.6, lam({ color: "#5a3a22" }), 0, 0.5, 0), box(2.7, 0.05, 0.66, lam({ color: "#e8e0d0" }), 0, 1.02, 0)); const e = makeEspresso(); e.position.set(-0.5, 1.045, -0.05); ctr.add(e);
  for (let k = 0; k < 4; k++) ctr.add(cyl(0.05, 0.05, 0.07, lam({ color: "#fbfaf4" }), 0.4 + k * 0.14, 1.08, 0.12, 12)); ctr.position.set(-2.4, 0, -2.6); R.add(sh(ctr));
  R.add(at(pane(0.9, 1.1, menu, 512, 1.0, false), -2.4, 2.25, -3.37));
  for (const x of [-2.0, -0.2, 1.6]) { R.add(cyl(0.005, 0.005, 1.1, lam({ color: "#2a2a30" }), x, 2.65, -1.2, 4)); const s = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.25, 16, 1, true), lam({ color: "#2a4a3a", side: THREE.DoubleSide })); s.position.set(x, 2.0, -1.2); R.add(s); const b = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), basic("#fff0c8", 2)); b.position.set(x, 1.9, -1.2); R.add(b); const L = new THREE.PointLight("#ffd8a0", 3, 3, 1.6); L.position.set(x, 1.85, -1.2); R.add(L); }
  for (const [x, z, k] of [[-1.3, -1.6, 0], [1.9, -1.8, 1], [3.2, -0.6, 2], [-3.0, 0.2, 3]] as const) { const t = makeCafeTable(k); t.position.set(x, 0, z); R.add(t); }
  { const p = makePlant(1.5, 1); p.position.set(3.6, 0, -2.9); R.add(p); }
  // on the hero table: a croissant on a plate, reading glasses, a phone (already), a sugar pot
  R.add(cyl(0.11, 0.11, 0.01, lam({ color: "#fbfaf4" }), -0.55, PD_Y + 0.005, -0.3, 18), box(0.16, 0.05, 0.08, lam({ color: "#d8a050" }), -0.55, PD_Y + 0.035, -0.3, 0.4), cyl(0.04, 0.04, 0.06, lam({ color: "#e8e0d0" }), 0.62, PD_Y + 0.03, -0.35, 12));
};
export const dressStore = (R: THREE.Group) => {
  for (const [x, z, c, p] of [[-1.9, -2.2, "#d4232a", "#2a2a34"], [1.9, -5.6, "#2a5ad8", "#c8b898"], [-1.9, -9.0, "#f2c23a", "#2a2a34"], [1.9, -12.4, "#3aa86a", "#3a3a44"]] as const) { const m = makeMannequin(c, p); m.position.set(x, 0, z); R.add(m); }
  for (let k = 0; k < 5; k++) { const z = -1 - k * 3.6; const b = pane(1.2, 0.6, (c, W, H) => { c.fillStyle = ["#d4232a", "#ffffff"][k % 2]; c.fillRect(0, 0, W, H); T(c, k % 2 ? "NEW" : "SALE", W / 2, H * 0.55, H * 0.6, k % 2 ? "#d4232a" : "#ffffff", SANS, "900"); }, 256, 1.1); b.position.set(0, 3.7, z); R.add(b); R.add(cyl(0.004, 0.004, 0.6, lam({ color: "#8a8a90" }), 0, 4.3, z, 4)); }
  const ck = new THREE.Group(); ck.add(box(3.0, 1.0, 0.7, lam({ color: "#f4f2ee" }), 0, 0.5, 0), box(3.1, 0.05, 0.76, lam({ color: "#2a2a30" }), 0, 1.02, 0)); for (const x of [-0.9, 0.9]) ck.add(box(0.36, 0.26, 0.04, basic("#3a6ab8", 1.1), x, 1.2, -0.15)); ck.position.set(0, 0, -18.2); R.add(sh(ck));
};
void [INKC, drawCal88];
