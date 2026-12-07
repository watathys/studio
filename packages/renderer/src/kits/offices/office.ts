// Ported from the Lantern Pro engine: templates/lantern-pro/fewerreels-kit/src/office.ts
// (c) Thys; engine lineage MIT, see packages/renderer/LICENSE and THIRD_PARTY_NOTICES.md. Do not import from the reference folder at runtime.
// "How to Say Thank You" (How to Human #5): your bright little office on a sunny morning (original).
// Lilac back wall (z BACK) with a big window onto sunny city rooftops behind your desk, butter side walls, a pale oak
// floor. In the middle: your standing desk (top DESK_Y, a sky-blue front panel to the floor that hides your legs) with
// your laptop (lid back to the lens), a pen cup, a notebook, a desk lamp and the hero prop: an iced coffee with a
// sticky note "for you :)" (COFFEE) that your co-worker Sam just set down. Behind: a corkboard with notes, a second
// desk with a monitor, a bookshelf, plants, two ceiling light panels. Bright daylight.
import * as THREE from "three";
import { rnd } from "../../engine/paintkit";
import { lam, phong, box, cyl, sh, ctex } from "../../engine/pockyprops";

export const BACK = -2.4;
export const DESK_Y = 0.88;
export const DESK: [number, number, number] = [0, 0, -0.45];
export const DW = 1.7, DD = 0.7;
export const STAND_Z = DESK[2] - DD / 2 - 0.28;              // you stand behind the desk's back edge
export const COFFEE: [number, number, number] = [0.45, DESK_Y, -0.24];
export const NOTE_TXT = "for you :)";
const MARK = "Marker Felt, Chalkboard SE, Comic Sans MS, sans-serif";

export class Office {
  root = new THREE.Group(); sun: THREE.DirectionalLight;
  constructor() {
    const R = this.root, H = 2.8;
    // ---- floor: pale oak planks ----
    const flT = ctex(512, 512, (g) => { g.fillStyle = "#ead7b4"; g.fillRect(0, 0, 512, 512);
      for (let r = 0; r < 8; r++) { const y = r * 64; g.fillStyle = r % 2 ? "#e4cfa8" : "#efdcbc"; g.fillRect(0, y, 512, 62); g.fillStyle = "#d8c098"; g.fillRect(0, y + 62, 512, 2); const o = 140 * rnd(r, 1); g.fillRect(o, y, 2, 62); g.fillRect(o + 256, y, 2, 62); } }, [5, 5]);
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), lam({ map: flT })); fl.rotation.x = -Math.PI / 2; fl.position.z = 1; fl.receiveShadow = true; R.add(fl);
    // ---- walls ----
    const backM = lam({ color: "#e6ddf3" }), sideM = lam({ color: "#fbeccd" }), trim = lam({ color: "#fbf8f2" });
    const back = new THREE.Mesh(new THREE.PlaneGeometry(7, H), backM); back.position.set(0, H / 2, BACK); back.receiveShadow = true; R.add(back);
    for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(8, H), sideM); w.rotation.y = -s * Math.PI / 2; w.position.set(s * 3.2, H / 2, 1.6); w.receiveShadow = true; R.add(w); }
    const front = new THREE.Mesh(new THREE.PlaneGeometry(7, H), sideM); front.rotation.y = Math.PI; front.position.set(0, H / 2, 5.6); R.add(front);
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(7, 8.2), lam({ color: "#fbf8f2" })); ceil.rotation.x = Math.PI / 2; ceil.position.set(0, H, 1.6); R.add(ceil);
    R.add(box(7, 0.1, 0.02, trim, 0, 0.05, BACK + 0.01));
    // ceiling light panels
    for (const z of [-1.2, 1.2]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.6), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.25, 1.23, 1.18) })); p.rotation.x = Math.PI / 2; p.position.set(0, H - 0.01, z); R.add(p); }
    // ---- the big window behind your desk: sunny rooftops ----
    const winT = ctex(1024, 640, (g) => { const gr = g.createLinearGradient(0, 0, 0, 640); gr.addColorStop(0, "#7cbcea"); gr.addColorStop(1, "#dff1fb"); g.fillStyle = gr; g.fillRect(0, 0, 1024, 640);
      g.fillStyle = "#ffffff"; for (const [cx, cy] of [[200, 110], [700, 80]]) for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(cx + k * 46, cy - 12 * Math.sin(k * 1.3), 40, 0, 7); g.fill(); }
      const cols = ["#f3a995", "#f6e9a8", "#a9c8ec", "#c9b8e8", "#9ed6c0", "#fbf2e4"];
      for (let i = 0; i < 12; i++) { const x = i * 90 - 20, h = 180 + 200 * rnd(i, 4), w = 84; g.fillStyle = cols[i % cols.length]; g.fillRect(x, 640 - h, w, h);
        g.fillStyle = "rgba(255,255,255,0.55)"; for (let r = 0; r < h / 46 - 1; r++) for (let c = 0; c < 3; c++) g.fillRect(x + 10 + c * 26, 660 - h + r * 46, 16, 22);
        if (i % 3 === 1) { g.fillStyle = "#d98a76"; g.beginPath(); g.moveTo(x - 6, 640 - h); g.lineTo(x + w / 2, 600 - h); g.lineTo(x + w + 6, 640 - h); g.fill(); } }
      g.fillStyle = "#6aac56"; for (let k = 0; k < 6; k++) { g.beginPath(); g.arc(80 + k * 180, 640, 60 + 20 * rnd(k, 9), 0, 7); g.fill(); } });
    const WX = -0.35, WY = 1.68, WWd = 2.1, WH = 1.15;
    const win = new THREE.Mesh(new THREE.PlaneGeometry(WWd, WH), new THREE.MeshBasicMaterial({ map: winT, color: new THREE.Color(1.1, 1.1, 1.1) })); win.position.set(WX, WY, BACK + 0.01); R.add(win);
    R.add(box(WWd + 0.12, 0.06, 0.06, trim, WX, WY + WH / 2 + 0.03, BACK + 0.03), box(WWd + 0.18, 0.06, 0.14, trim, WX, WY - WH / 2 - 0.03, BACK + 0.06));
    for (const dx of [-WWd / 2, -WWd / 6, WWd / 6, WWd / 2]) R.add(box(0.05, WH + 0.06, 0.05, trim, WX + dx, WY, BACK + 0.03));
    // a little succulent on the sill
    R.add(cyl(0.05, 0.04, 0.08, lam({ color: "#f3a995" }), WX + 0.7, WY - WH / 2 + 0.04, BACK + 0.08, 12));
    for (let k = 0; k < 5; k++) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), lam({ color: "#7ab860" })); l.scale.set(0.7, 1.6, 0.7); l.position.set(WX + 0.7 + 0.025 * Math.cos(k * 1.3), WY - WH / 2 + 0.12, BACK + 0.08 + 0.025 * Math.sin(k * 1.3)); l.rotation.z = Math.cos(k * 1.3) * 0.5; R.add(l); }
    // ---- corkboard with colourful notes (right of the window) ----
    { const t = ctex(400, 300, (g) => { g.fillStyle = "#d8b088"; g.fillRect(0, 0, 400, 300); g.fillStyle = "rgba(120,80,40,0.12)"; for (let i = 0; i < 400; i++) g.fillRect(400 * rnd(i, 1), 300 * rnd(i, 2), 3, 3);
        const cs = ["#f6e9a8", "#9ed6c0", "#f3a995", "#a9c8ec", "#fbfaf6", "#c9b8e8"];
        for (let i = 0; i < 9; i++) { const x = 20 + (i % 3) * 126 + 14 * rnd(i, 3), y = 18 + Math.floor(i / 3) * 92 + 10 * rnd(i, 4); g.save(); g.translate(x + 45, y + 35); g.rotate((rnd(i, 5) - 0.5) * 0.3); g.fillStyle = cs[i % cs.length]; g.fillRect(-45, -35, 90, 70);
          g.strokeStyle = "rgba(60,50,60,0.45)"; g.lineWidth = 3; for (let l = 0; l < 3; l++) { g.beginPath(); g.moveTo(-34, -16 + l * 16); g.lineTo(-34 + 50 + 18 * rnd(i, 6 + l), -16 + l * 16); g.stroke(); }
          g.fillStyle = "#e8574a"; g.beginPath(); g.arc(0, -30, 5, 0, 7); g.fill(); g.restore(); } });
      R.add(box(1.0, 0.76, 0.03, lam({ color: "#c49a6a" }), 1.55, 1.68, BACK + 0.015)); const m = new THREE.Mesh(new THREE.PlaneGeometry(0.94, 0.7), lam({ map: t })); m.position.set(1.55, 1.68, BACK + 0.032); R.add(m); }
    // wall clock (left)
    { const t = ctex(256, 256, (g) => { g.fillStyle = "#fbfaf6"; g.beginPath(); g.arc(128, 128, 124, 0, 7); g.fill(); g.strokeStyle = "#241726"; g.lineWidth = 10; g.stroke(); g.lineWidth = 6; for (let k = 0; k < 12; k++) { const a = (k / 12) * 7; g.beginPath(); g.moveTo(128 + 96 * Math.cos(a), 128 + 96 * Math.sin(a)); g.lineTo(128 + 110 * Math.cos(a), 128 + 110 * Math.sin(a)); g.stroke(); }
        g.lineWidth = 9; g.lineCap = "round"; g.beginPath(); g.moveTo(128, 128); g.lineTo(128 + 50 * Math.cos(-1.2), 128 + 50 * Math.sin(-1.2)); g.stroke(); g.lineWidth = 6; g.beginPath(); g.moveTo(128, 128); g.lineTo(128, 40); g.stroke(); });
      const m = new THREE.Mesh(new THREE.CircleGeometry(0.17, 32), lam({ map: t })); m.position.set(-2.1, 2.05, BACK + 0.02); R.add(m); }
    // ---- bookshelf (back-left) ----
    { const sx = -2.35, sz = BACK + 0.2, shM = lam({ color: "#fbf6ea" });
      R.add(box(0.9, 1.7, 0.36, lam({ color: "#9ed6c0" }), sx, 0.85, sz));
      for (const y of [0.42, 0.84, 1.26]) { R.add(box(0.84, 0.03, 0.32, shM, sx, y, sz + 0.02)); for (let k = 0; k < 9; k++) { const c = ["#e8574a", "#f4c95d", "#a9c8ec", "#c9b8e8", "#f3a995", "#fbfaf6"][(k + y * 10) % 6 | 0]; const hh = 0.22 + 0.08 * rnd(k, y * 7); if (rnd(k, y * 3) < 0.15) continue; R.add(box(0.055, hh, 0.22, lam({ color: c }), sx - 0.36 + k * 0.08, y + 0.015 + hh / 2, sz + 0.03)); } }
      R.add(cyl(0.07, 0.06, 0.12, lam({ color: "#f6e9a8" }), sx + 0.2, 1.76, sz, 12)); for (let k = 0; k < 6; k++) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), lam({ color: k % 2 ? "#6aac56" : "#7ab860" })); l.scale.set(0.5, 1.8, 0.5); l.position.set(sx + 0.2 + 0.05 * Math.cos(k), 1.88, sz + 0.05 * Math.sin(k)); l.rotation.z = Math.cos(k) * 0.6; R.add(l); } }
    // ---- a second desk with a monitor (back-right) ----
    { const dx = 1.85, dz = -1.75, top = lam({ color: "#fdfcf8" });
      R.add(box(1.2, 0.04, 0.6, top, dx, 0.74, dz)); for (const [a, b] of [[-0.56, -0.26], [0.56, -0.26], [-0.56, 0.26], [0.56, 0.26]]) R.add(box(0.04, 0.72, 0.04, lam({ color: "#9a9ea6" }), dx + a, 0.36, dz + b));
      R.add(box(0.56, 0.34, 0.03, phong({ color: "#2a2e36", shininess: 50 }), dx, 1.06, dz - 0.15), box(0.04, 0.16, 0.04, lam({ color: "#9a9ea6" }), dx, 0.84, dz - 0.15));
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.3), new THREE.MeshBasicMaterial({ map: ctex(256, 150, (g) => { g.fillStyle = "#cfe6f6"; g.fillRect(0, 0, 256, 150); g.fillStyle = "#ffffff"; g.fillRect(16, 16, 150, 118); g.fillStyle = "#a9c8ec"; for (let r = 0; r < 6; r++) g.fillRect(26, 28 + r * 17, 60 + 60 * rnd(r, 2), 8); g.fillStyle = "#f3a995"; g.fillRect(180, 16, 60, 60); }) }));
      scr.position.set(dx, 1.06, dz - 0.133); R.add(scr);
      R.add(cyl(0.04, 0.035, 0.09, phong({ color: "#c9b8e8", shininess: 40 }), dx + 0.4, 0.805, dz + 0.05, 12));
      // its chair (empty)
      R.add(box(0.46, 0.06, 0.44, lam({ color: "#f3a995" }), dx - 0.1, 0.48, dz + 0.55), box(0.46, 0.5, 0.06, lam({ color: "#f3a995" }), dx - 0.1, 0.78, dz + 0.78), cyl(0.03, 0.03, 0.42, lam({ color: "#5a5a66" }), dx - 0.1, 0.24, dz + 0.55, 8)); }
    // ---- big plant (front-right corner) and a floor plant left ----
    for (const [x, z, s] of [[2.6, 0.6, 1.1], [-2.6, 0.2, 0.9]] as [number, number, number][]) { R.add(cyl(0.22 * s, 0.17 * s, 0.42 * s, lam({ color: "#fbf6ea" }), x, 0.21 * s, z, 16)); for (let k = 0; k < 8; k++) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.26 * s, 10, 8), lam({ color: k % 2 ? "#4a8a4a" : "#5a9a52" })); l.scale.set(0.6, 1.4, 0.6); l.position.set(x + 0.18 * s * Math.cos(k), (0.75 + 0.22 * (k % 3)) * s, z + 0.18 * s * Math.sin(k)); l.rotation.z = Math.cos(k) * 0.4; R.add(l); } }

    // ---- your standing desk ----
    const [ix, , iz] = DESK, topM = lam({ color: "#fdfcf8" });
    R.add(box(DW, DESK_Y - 0.04, DD, lam({ color: "#a9c8ec" }), ix, (DESK_Y - 0.04) / 2, iz));
    // drawer lines + round pulls on the front panel
    for (const dx of [-0.42, 0.42]) { R.add(box(0.7, 0.008, 0.006, lam({ color: "#8cb0d8" }), ix + dx, DESK_Y * 0.62, iz + DD / 2 + 0.003)); R.add(cyl(0.02, 0.02, 0.025, lam({ color: "#f4c95d" }), ix + dx, DESK_Y * 0.74, iz + DD / 2 + 0.012, 10).rotateX(Math.PI / 2)); }
    R.add(box(0.006, DESK_Y - 0.12, 0.006, lam({ color: "#8cb0d8" }), ix, (DESK_Y - 0.04) / 2, iz + DD / 2 + 0.003));
    R.add(box(DW + 0.06, 0.045, DD + 0.06, topM, ix, DESK_Y - 0.022, iz));
    // laptop: screen faces you (behind the desk), lid back to the lens with a sticker
    { const gL = new THREE.Group(); gL.position.set(-0.22, DESK_Y, -0.55); gL.rotation.y = Math.PI + 0.12; const al = phong({ color: "#c8ccd4", specular: "#ffffff", shininess: 60 });
      gL.add(box(0.36, 0.016, 0.25, al, 0, 0.008, 0)); const lid = new THREE.Group(); lid.position.set(0, 0.016, -0.125); lid.rotation.x = -0.28;
      lid.add(box(0.36, 0.24, 0.012, al, 0, 0.12, 0)); const scrn = new THREE.Mesh(new THREE.PlaneGeometry(0.33, 0.21), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.82, 0.9, 1.0) })); scrn.position.set(0, 0.12, 0.007); lid.add(scrn);
      const st = new THREE.Mesh(new THREE.CircleGeometry(0.03, 20), lam({ color: "#f3a995" })); st.position.set(0.07, 0.15, -0.007); st.rotation.y = Math.PI; lid.add(st);
      const st2 = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 0.035), lam({ color: "#9ed6c0" })); st2.position.set(-0.08, 0.08, -0.007); st2.rotation.set(0, Math.PI, 0.3); lid.add(st2);
      gL.add(lid); R.add(gL); }
    // pen cup, notebook, desk lamp (left end)
    R.add(cyl(0.04, 0.04, 0.1, lam({ color: "#f6e9a8" }), -0.62, DESK_Y + 0.05, -0.3, 12)); for (let k = 0; k < 4; k++) { const p = cyl(0.006, 0.006, 0.15, lam({ color: ["#e8574a", "#241726", "#a9c8ec", "#9ed6c0"][k] }), -0.63 + 0.012 * k, DESK_Y + 0.12, -0.3 + 0.01 * (k % 2), 6); p.rotation.z = (k - 1.5) * 0.12; R.add(p); }
    { const nb = box(0.17, 0.014, 0.23, lam({ color: "#c9b8e8" }), 0.25, DESK_Y + 0.007, -0.3); nb.rotation.y = 0.25; R.add(nb); const pg = box(0.155, 0.003, 0.215, lam({ color: "#fbfaf6" }), 0.25, DESK_Y + 0.016, -0.3); pg.rotation.y = 0.25; R.add(pg); }
    { const lm = lam({ color: "#f3a995" }); R.add(cyl(0.07, 0.07, 0.02, lm, -0.72, DESK_Y + 0.01, -0.62, 16)); const a1 = cyl(0.01, 0.01, 0.32, lm, -0.72, DESK_Y + 0.17, -0.62, 6); a1.rotation.z = -0.25; R.add(a1);
      const hd = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.1, 16, 1, true), lam({ color: "#f3a995", side: THREE.DoubleSide })); hd.position.set(-0.62, DESK_Y + 0.33, -0.6); hd.rotation.z = -0.9; R.add(hd); }
    // ---- the hero: an iced coffee with a sticky note "for you :)" ----
    { const [cx, cy, cz] = COFFEE, gC = new THREE.Group(); gC.position.set(cx, cy, cz);
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.038, 0.16, 28, 1, true), new THREE.MeshPhongMaterial({ color: "#eef6fb", transparent: true, opacity: 0.45, shininess: 90, specular: new THREE.Color("#ffffff"), side: THREE.DoubleSide, depthWrite: false }));
      cup.position.y = 0.08; cup.renderOrder = 2; gC.add(cup);
      const cof = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.036, 0.125, 24), lam({ color: "#a8703f" })); cof.position.y = 0.064; gC.add(cof);
      const crm = new THREE.Mesh(new THREE.CylinderGeometry(0.0452, 0.0445, 0.03, 24), lam({ color: "#e8cfa8" })); crm.position.y = 0.112; gC.add(crm);
      for (let k = 0; k < 4; k++) { const ice = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.026, 0.026), new THREE.MeshPhongMaterial({ color: "#f4fbff", transparent: true, opacity: 0.75, shininess: 100 })); ice.position.set(0.018 * Math.cos(k * 1.7), 0.126 + 0.006 * (k % 2), 0.018 * Math.sin(k * 1.7)); ice.rotation.set(k, k * 2, 0); gC.add(ice); }
      const lid = new THREE.Mesh(new THREE.SphereGeometry(0.05, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshPhongMaterial({ color: "#f4fbff", transparent: true, opacity: 0.5, shininess: 90, depthWrite: false })); lid.scale.y = 0.45; lid.position.y = 0.16; gC.add(lid);
      const straw = cyl(0.0055, 0.0055, 0.22, lam({ color: "#e8574a" }), 0.012, 0.19, -0.004, 8); straw.rotation.z = -0.12; gC.add(straw);
      // sticky note on the cup front, angled toward the lens
      const nt = ctex(256, 256, (g) => { g.fillStyle = "#f8e46a"; g.fillRect(0, 0, 256, 256); g.fillStyle = "rgba(0,0,0,0.06)"; g.fillRect(0, 0, 256, 40);
        g.fillStyle = "#241726"; g.font = `700 64px ${MARK}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("for you", 128, 120); g.font = `700 70px ${MARK}`; g.fillText(":)", 128, 196); });
      const note = new THREE.Mesh(new THREE.PlaneGeometry(0.068, 0.068), new THREE.MeshBasicMaterial({ map: nt, color: new THREE.Color(1.02, 1.02, 1.02) })); note.position.set(0, 0.075, 0.047); note.rotation.set(-0.12, 0, 0.06); note.visible = false; gC.add(note);
      gC.rotation.y = 0.15; gC.traverse((o) => { if ((o as THREE.Mesh).isMesh && o !== cup) sh(o as THREE.Mesh); }); R.add(gC); }
    // ---- light: bright morning sun from the front-left + window light + fill ----
    this.sun = new THREE.DirectionalLight("#fff3e2", 1.3); this.sun.position.set(-3.5, 5.5, 5); this.sun.target.position.set(0.3, 0.6, -1.0);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); const sc = this.sun.shadow.camera as THREE.OrthographicCamera; sc.left = -5; sc.right = 5; sc.top = 5; sc.bottom = -5; sc.near = 0.5; sc.far = 20; this.sun.shadow.bias = -0.0005; this.sun.shadow.radius = 5;
    R.add(this.sun, this.sun.target);
    const winL = new THREE.PointLight("#eaf4ff", 2.2, 5, 1.4); winL.position.set(WX, 1.6, BACK + 0.9); R.add(winL);
    const fill = new THREE.PointLight("#fff1d6", 0.9, 4, 1.5); fill.position.set(0.5, 2.2, 0.8); R.add(fill);
    R.add(new THREE.HemisphereLight("#fffaf2", "#e0cdb4", 1.75));
    void ix;
  }
  update(t: number) { void t; }
}
