// Ported from the Lantern Pro engine: templates/lantern-pro/pocky-kit/glico.ts
// (c) Thys; engine lineage MIT, see packages/renderer/LICENSE and THIRD_PARTY_NOTICES.md. Do not import from the reference folder at runtime.
// Pocky Day short: a 1999 Osaka marketing office (original). Grey carpet tiles, cream walls, a drop ceiling with
// fluorescent troffers; two "island" desk groups (desks pushed together face to face, the Japanese way) with beige CRT
// monitors, phones, paper stacks and binders; grey filing cabinets along the right wall; a window band on the left wall
// onto Osaka office blocks; on the back wall (z = BACK) the big November 1999 calendar (CAL, a Pane) beside a plain-words
// "GLICO · MARKETING" plate and a product poster (red box, plain words). Mika stands at the calendar (MIKA_AT).
import * as THREE from "three";
import { rnd } from "../../engine/paintkit";
import { lam, phong, box, cyl, sh, ctex, Pane, makeBox, bannerTex, RED, JP, SANS } from "../../engine/pockyprops";

export const BACK = -4.6;
export const CAL: [number, number, number] = [1.05, 1.6, BACK + 0.03];
export const MIKA_AT: [number, number, number] = [0.3, 0, BACK + 0.75];
export const DESK_Y = 0.72;
/** island desks: [x, z] centres of the two islands (each 2 x 2 desks, 2.4 x 1.6 m) */
export const ISLANDS: [number, number][] = [[-1.6, -1.6], [-1.6, 1.4]];
export const SEATS: [number, number, number][] = [];   // seated workers: [x, z, facing (+1 = faces +x)]
for (const [ix, iz] of ISLANDS) for (const sx of [-1, 1]) for (const dz of [-0.4, 0.4]) SEATS.push([ix + sx * 1.3, iz + dz, -sx]);
export const PEPERO_DESK: [number, number, number] = [1.65, DESK_Y, BACK + 1.3];   // Mika's own desk by the calendar
export class GlicoOffice {
  root = new THREE.Group(); sun: THREE.DirectionalLight; cal: Pane; mikaBox: THREE.Group;
  constructor() {
    const R = this.root, H = 2.7;
    const tiles = ctex(256, 256, (g) => { for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) { g.fillStyle = (x + y) % 2 ? "#6a6e78" : "#5e626c"; g.fillRect(x * 128, y * 128, 128, 128); } for (let i = 0; i < 1400; i++) { g.fillStyle = rnd(i, 1) > 0.5 ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.07)"; g.fillRect(256 * rnd(i, 2), 256 * rnd(i, 3), 2, 2); } }, [8, 8]);
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), lam({ map: tiles })); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; R.add(fl);
    const cream = lam({ color: "#ebe4d2" });
    const back = new THREE.Mesh(new THREE.PlaneGeometry(14, H), cream); back.position.set(0, H / 2, BACK); R.add(back);
    const right = new THREE.Mesh(new THREE.PlaneGeometry(14, H), cream); right.rotation.y = -Math.PI / 2; right.position.set(4.2, H / 2, 0); R.add(right);
    const front = new THREE.Mesh(new THREE.PlaneGeometry(14, H), cream); front.rotation.y = Math.PI; front.position.set(0, H / 2, 6); R.add(front);
    // left wall: a window band between a low wall and a header
    const left = (y0: number, h: number) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(14, h), cream); m.rotation.y = Math.PI / 2; m.position.set(-4.2, y0 + h / 2, 0); R.add(m); };
    left(0, 0.85); left(2.25, H - 2.25);
    const cityT = ctex(2048, 400, (g) => { const gr = g.createLinearGradient(0, 0, 0, 400); gr.addColorStop(0, "#7ab0e0"); gr.addColorStop(1, "#d8e8f2"); g.fillStyle = gr; g.fillRect(0, 0, 2048, 400);
      for (let L = 0; L < 2; L++) for (let i = 0; i < 22; i++) { const w = 90 + 80 * rnd(i + L * 50, 1), h = 160 + 220 * rnd(i + L * 50, 2) * (L ? 0.8 : 1), x = 2048 * rnd(i + L * 50, 3) - 50; g.fillStyle = L ? "#c8ccd4" : "#9aa4b4"; g.fillRect(x, 400 - h, w, h);
        g.fillStyle = L ? "rgba(90,110,140,0.55)" : "rgba(60,80,110,0.5)"; for (let yy = 400 - h + 12; yy < 400; yy += 20) g.fillRect(x + 6, yy, w - 12, 7); } });
    const city = new THREE.Mesh(new THREE.PlaneGeometry(13, 2.4), new THREE.MeshBasicMaterial({ map: cityT, color: new THREE.Color(1.1, 1.1, 1.1), fog: false })); city.rotation.y = Math.PI / 2; city.position.set(-4.7, 1.55, 0); R.add(city);
    const mull = lam({ color: "#9aa0a8" }); for (let z = -4.5; z <= 6; z += 1.4) R.add(box(0.08, 1.4, 0.08, mull, -4.18, 1.55, z)); R.add(box(0.3, 0.05, 13, lam({ color: "#d8d2c2" }), -4.05, 0.87, 0.7));
    for (let z = -4.2; z <= 6; z += 1.4) for (let k = 0; k < 6; k++) R.add(box(0.03, 0.02, 1.3, lam({ color: "#e4e0d8" }), -4.12, 2.2 - k * 0.012, z + 0.7));
    // drop ceiling + troffers
    const tile = ctex(128, 128, (g) => { g.fillStyle = "#f0ece2"; g.fillRect(0, 0, 128, 128); for (let i = 0; i < 160; i++) { g.fillStyle = "rgba(120,110,90,0.25)"; g.fillRect(128 * rnd(i, 1), 128 * rnd(i, 2), 2, 2); } g.strokeStyle = "#c8c4b8"; g.lineWidth = 4; g.strokeRect(0, 0, 128, 128); }, [14, 14]);
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), lam({ map: tile })); ceil.rotation.x = Math.PI / 2; ceil.position.y = H; R.add(ceil);
    for (const x of [-2.4, 0, 2.4]) for (const z of [-3.4, -0.8, 1.8]) { const l = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.6), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.9, 1.9, 1.8) })); l.rotation.x = Math.PI / 2; l.position.set(x, H - 0.01, z); R.add(l); }
    // island desks
    const deskM = lam({ color: "#c8c2b4" }), legM = lam({ color: "#8a8c92" }), crt = lam({ color: "#d8d0b8" }), chairM = lam({ color: "#3a4a6a" });
    const scrT = ctex(256, 200, (g) => { g.fillStyle = "#1a3a6a"; g.fillRect(0, 0, 256, 200); g.fillStyle = "#c8d8f0"; g.fillRect(10, 10, 236, 18); for (let i = 0; i < 8; i++) { g.fillStyle = "rgba(220,230,250,0.6)"; g.fillRect(16, 40 + i * 18, 100 + 100 * rnd(i, 3), 8); } });
    for (const [ix, iz] of ISLANDS) {
      R.add(box(2.4, 0.04, 1.6, deskM, ix, DESK_Y - 0.02, iz), box(2.36, 0.3, 0.02, lam({ color: "#9a9ca2" }), ix, DESK_Y + 0.15, iz));
      for (const [dx, dz] of [[-1.15, -0.75], [1.15, -0.75], [-1.15, 0.75], [1.15, 0.75]]) R.add(box(0.04, DESK_Y - 0.04, 0.04, legM, ix + dx, (DESK_Y - 0.04) / 2, iz + dz));
      for (const sx of [-1, 1]) for (const dz of [-0.4, 0.4]) {
        const x = ix + sx * 0.75, z = iz + dz, i = Math.round(x * 10 + z * 3);
        const mon = new THREE.Group(); mon.position.set(x - sx * 0.05, DESK_Y, z); mon.rotation.y = sx > 0 ? Math.PI / 2 : -Math.PI / 2; R.add(mon);
        mon.add(box(0.38, 0.32, 0.36, crt, 0, 0.2, -0.05), box(0.24, 0.04, 0.2, crt, 0, 0.02, -0.02));
        const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.23), new THREE.MeshBasicMaterial({ map: scrT, color: new THREE.Color(1.2, 1.2, 1.2) })); scr.position.set(0, 0.21, 0.131); mon.add(scr);
        R.add(box(0.36, 0.02, 0.13, lam({ color: "#e0d8c4" }), x + sx * 0.12, DESK_Y + 0.01, z + 0.02));
        R.add(box(0.22, 0.04 + 0.1 * rnd(i, 2), 0.3, lam({ color: "#f4f2ec" }), x + sx * 0.3, DESK_Y + 0.05, z - 0.25));
        for (let b = 0; b < 3; b++) R.add(box(0.05, 0.28, 0.24, lam({ color: ["#2a4a8a", "#8a2a3a", "#2a6a4a"][(b + i) % 3] }), x - sx * 0.35 + b * 0.055 * sx, DESK_Y + 0.14, z + 0.22));
        // chair
        R.add(box(0.48, 0.08, 0.46, chairM, x + sx * 0.55, 0.46, z), box(0.06, 0.5, 0.44, chairM, x + sx * 0.8, 0.8, z), cyl(0.03, 0.03, 0.42, legM, x + sx * 0.55, 0.21, z, 8));
      }
      R.add(box(0.2, 0.08, 0.14, lam({ color: "#2a2c34" }), ix + 0.6, DESK_Y + 0.04, iz - 0.05));
    }
    // filing cabinets along the right wall
    for (let i = 0; i < 6; i++) { const z = -3.8 + i * 0.5; R.add(box(0.6, 1.3, 0.48, lam({ color: "#8a9098" }), 3.88, 0.65, z)); for (let k = 0; k < 4; k++) R.add(box(0.02, 0.02, 0.18, lam({ color: "#d8dce0" }), 3.57, 0.25 + k * 0.3, z)); }
    for (let i = 0; i < 6; i++) R.add(box(0.26, 0.3, 0.2, lam({ color: ["#e8e4dc", "#c8a050", "#3a6a8a"][i % 3] }), 3.85, 1.45, -3.6 + i * 0.5));
    // Mika's desk near the calendar (single, facing the room) with a red box on it
    R.add(box(1.3, 0.04, 0.7, deskM, PEPERO_DESK[0], DESK_Y - 0.02, PEPERO_DESK[2]));
    for (const [dx, dz] of [[-0.6, -0.3], [0.6, -0.3], [-0.6, 0.3], [0.6, 0.3]]) R.add(box(0.04, DESK_Y - 0.04, 0.04, legM, PEPERO_DESK[0] + dx, (DESK_Y - 0.04) / 2, PEPERO_DESK[2] + dz));
    for (let k = 0; k < 2; k++) { const b = makeBox("pocky", 1.3); b.position.set(PEPERO_DESK[0] - 0.45 + k * 0.11, DESK_Y, PEPERO_DESK[2] + 0.05); b.rotation.y = 0.2 - 0.3 * k; R.add(b); }
    this.mikaBox = new THREE.Group(); R.add(this.mikaBox);
    R.add(box(0.3, 0.06, 0.22, lam({ color: "#f4f2ec" }), PEPERO_DESK[0] + 0.3, DESK_Y + 0.03, PEPERO_DESK[2]));
    // back wall: the calendar, the plate, the poster, a clock, a whiteboard
    R.add(box(1.74, 1.3, 0.03, lam({ color: "#2a2a34" }), CAL[0], CAL[1], BACK + 0.01));
    this.cal = new Pane(1.66, 1.22, 1024, 1.0, false); this.cal.mesh.position.set(CAL[0], CAL[1], CAL[2]); R.add(this.cal.mesh);
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.36), lam({ map: bannerTex([["GLICO · MARKETING", "#ffffff", 0.52, 0.5]], 680, 144, "#2a2a34", "#c8a85a") })); plate.position.set(-1.6, 2.25, BACK + 0.02); R.add(plate);
    const posT = ctex(360, 520, (g) => { g.fillStyle = "#ffe8ec"; g.fillRect(0, 0, 360, 520); g.fillStyle = RED; g.fillRect(20, 20, 320, 480); g.fillStyle = "#fff"; g.font = `900 64px ${SANS}`; g.textAlign = "center"; g.fillText("POCKY", 180, 110);
      for (let i = 0; i < 5; i++) { g.save(); g.translate(180, 300); g.rotate(-0.5); g.strokeStyle = "#5a2a18"; g.lineWidth = 16; g.lineCap = "round"; g.beginPath(); g.moveTo(-120, -50 + i * 25); g.lineTo(90, -50 + i * 25); g.stroke(); g.strokeStyle = "#e4b268"; g.beginPath(); g.moveTo(90, -50 + i * 25); g.lineTo(130, -50 + i * 25); g.stroke(); g.restore(); }
      g.font = `800 40px ${JP}`; g.fillText("ポッキー", 180, 460); });
    const pos = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.86), lam({ map: posT })); pos.position.set(-0.3, 1.5, BACK + 0.02); R.add(pos);
    const wbT = ctex(800, 400, (g) => { g.fillStyle = "#fbfbf8"; g.fillRect(0, 0, 800, 400); g.fillStyle = "#2a5ab8"; g.font = `800 44px ${JP}`; g.textAlign = "left"; g.fillText("記念日?  OUR OWN DAY?", 40, 80); g.strokeStyle = "#2a5ab8"; g.lineWidth = 5;
      for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(60, 150 + i * 60); g.lineTo(380 + 200 * rnd(i, 7), 150 + i * 60); g.stroke(); } g.fillStyle = RED; g.font = `900 64px ${SANS}`; g.fillText("1 1 1 1", 520, 300); });
    const wb = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.9), lam({ map: wbT })); wb.position.set(-2.6, 1.45, BACK + 0.02); R.add(wb, box(1.86, 0.96, 0.02, lam({ color: "#b8bcc4" }), -2.6, 1.45, BACK + 0.005));
    const clk = ctex(128, 128, (g) => { g.fillStyle = "#fbfaf4"; g.beginPath(); g.arc(64, 64, 60, 0, 7); g.fill(); g.strokeStyle = "#2a2c34"; g.lineWidth = 6; g.stroke(); g.lineWidth = 4; g.beginPath(); g.moveTo(64, 64); g.lineTo(64, 26); g.moveTo(64, 64); g.lineTo(92, 74); g.stroke(); });
    const cl = new THREE.Mesh(new THREE.CircleGeometry(0.18, 24), lam({ map: clk })); cl.position.set(2.7, 2.2, BACK + 0.02); R.add(cl);
    R.add(cyl(0.22, 0.18, 0.42, lam({ color: "#c8b8a0" }), 3.4, 0.21, BACK + 0.5, 16)); for (let k = 0; k < 10; k++) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 8), lam({ color: k % 2 ? "#3a7a3a" : "#4a8a42" })); l.scale.set(0.8, 0.6, 0.8); l.position.set(3.4 + 0.2 * Math.sin(k * 2.3), 0.6 + 0.13 * k, BACK + 0.5 + 0.2 * Math.cos(k * 2.3)); sh(l); R.add(l); }
    // light
    this.sun = new THREE.DirectionalLight("#fff4e4", 1.2); this.sun.position.set(-4, 6, 5); this.sun.target.position.set(0, 0.8, -1.5);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); const sc = this.sun.shadow.camera as THREE.OrthographicCamera; sc.left = -7; sc.right = 7; sc.top = 7; sc.bottom = -7; sc.near = 0.5; sc.far = 25; this.sun.shadow.bias = -0.0005; this.sun.shadow.radius = 4;
    R.add(this.sun, this.sun.target);
    const win = new THREE.DirectionalLight("#e8f2ff", 0.8); win.position.set(-8, 3, 0); win.target.position.set(0, 1, 0); R.add(win, win.target);
    R.add(new THREE.HemisphereLight("#f4f2ea", "#6a6e6a", 1.6)); void phong;
  }
  update(t: number) { void t; }
}
