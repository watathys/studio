// Ported from the Lantern Pro engine: templates/lantern-pro/pocky-kit/ward.ts
// (c) Thys; engine lineage MIT, see packages/renderer/LICENSE and THIRD_PARTY_NOTICES.md. Do not import from the reference folder at runtime.
// Pocky Day short: a Japanese city ward office counter in 1999 (original). A long service counter (top COUNTER_Y at
// z = 0) with low partitions and pen trays, a clerk's side behind it with desks and cabinets, the big "TODAY" date
// board on the back wall (BOARD, a Pane: 平成11年 11月 11日), hanging section signs (受付 RECEPTION / 住民票 RESIDENTS),
// a queue-number display, waiting benches in front, light-green floor, fluorescent panels. The form on the counter
// (FORM) gets the clerk's date stamp (setStamp).
import * as THREE from "three";
import { rnd } from "../../engine/paintkit";
import { lam, phong, box, cyl, sh, ctex, Pane, bannerTex, JP, SANS } from "../../engine/pockyprops";

export const COUNTER_Y = 1.0;
export const BACK = -2.6;
export const BOARD: [number, number, number] = [0, 1.95, BACK + 0.07];
export const CLERK_AT: [number, number, number] = [-0.62, 0, -0.62];
export const FORM: [number, number, number] = [0.05, COUNTER_Y + 0.003, 0.12];
export class WardOffice {
  root = new THREE.Group(); sun: THREE.DirectionalLight; board: Pane; form: Pane;
  constructor() {
    const R = this.root, H = 3.0;
    const flT = ctex(256, 256, (g) => { g.fillStyle = "#b8c8b0"; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 900; i++) { g.fillStyle = rnd(i, 1) > 0.5 ? "rgba(255,255,255,0.12)" : "rgba(0,0,0,0.06)"; g.fillRect(256 * rnd(i, 2), 256 * rnd(i, 3), 3, 3); } g.strokeStyle = "rgba(90,110,90,0.3)"; g.lineWidth = 2; g.strokeRect(0, 0, 256, 256); }, [10, 10]);
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), lam({ map: flT })); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; R.add(fl);
    const wall = lam({ color: "#ece8dc" });
    const back = new THREE.Mesh(new THREE.PlaneGeometry(14, H), wall); back.position.set(0, H / 2, BACK); R.add(back);
    for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(14, H), wall); w.rotation.y = -s * Math.PI / 2; w.position.set(s * 5.5, H / 2, 2); R.add(w); }
    const front = new THREE.Mesh(new THREE.PlaneGeometry(14, H), wall); front.rotation.y = Math.PI; front.position.set(0, H / 2, 7); R.add(front);
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), lam({ color: "#f2f0ea" })); ceil.rotation.x = Math.PI / 2; ceil.position.y = H; R.add(ceil);
    for (const x of [-3, 0, 3]) for (const z of [-1.5, 1.5, 4]) { const l = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.4), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.9, 1.9, 1.85) })); l.rotation.x = Math.PI / 2; l.position.set(x, H - 0.01, z); R.add(l); }
    // the counter: wood top, cream front panel with a grey kick, low glass partitions, pen trays, number plates
    const top = phong({ color: "#c8a070", specular: "#a08060", shininess: 40 });
    R.add(box(8, 0.05, 0.75, top, 0, COUNTER_Y - 0.025, 0), box(8, COUNTER_Y - 0.05, 0.6, lam({ color: "#e4dcc8" }), 0, (COUNTER_Y - 0.05) / 2, -0.05), box(8, 0.12, 0.62, lam({ color: "#7a7e86" }), 0, 0.06, -0.04));
    const glassM = phong({ color: "#d8ecf8", transparent: true, opacity: 0.25, specular: "#ffffff", shininess: 120, depthWrite: false });
    for (const x of [-2.4, -1.2, 1.2, 2.4]) R.add(box(0.02, 0.4, 0.5, glassM, x, COUNTER_Y + 0.2, 0.05));
    for (let i = 0; i < 6; i++) { const x = -3.0 + i * 1.2; R.add(box(0.2, 0.02, 0.1, lam({ color: "#5a6070" }), x + 0.35, COUNTER_Y + 0.01, 0.28)); R.add(cyl(0.005, 0.005, 0.14, lam({ color: "#2a2a34" }), x + 0.35, COUNTER_Y + 0.02, 0.28, 6)); }
    // the form + date stamp pad on the counter
    this.form = new Pane(0.21, 0.29, 420, 1.0, false); this.form.mesh.rotation.x = -Math.PI / 2; this.form.mesh.position.set(...FORM); this.form.mesh.receiveShadow = true; R.add(this.form.mesh);
    R.add(box(0.1, 0.02, 0.07, lam({ color: "#2a2a34" }), FORM[0] + 0.24, COUNTER_Y + 0.01, FORM[2] - 0.08), box(0.08, 0.004, 0.05, lam({ color: "#c81a1a" }), FORM[0] + 0.24, COUNTER_Y + 0.022, FORM[2] - 0.08));
    // clerk side: desks, CRTs, cabinets
    for (let i = 0; i < 4; i++) { const x = -3 + i * 2; R.add(box(1.2, 0.04, 0.7, lam({ color: "#c8c2b4" }), x, 0.72, -1.7), box(1.16, 0.7, 0.66, lam({ color: "#9a9ca2" }), x, 0.35, -1.7)); R.add(box(0.36, 0.3, 0.34, lam({ color: "#d8d0b8" }), x + 0.2, 0.89, -1.8)); R.add(box(0.3, 0.12, 0.25, lam({ color: "#f4f2ec" }), x - 0.3, 0.8, -1.65)); }
    for (let i = 0; i < 5; i++) R.add(box(0.5, 1.6, 0.45, lam({ color: "#8a9098" }), -4.6 + i * 0.52 + (i > 2 ? 6.5 : 0), 0.8, BACK + 0.25));
    // the big date board
    R.add(box(1.6, 1.36, 0.06, lam({ color: "#4a3a2a" }), BOARD[0], BOARD[1], BACK + 0.03));
    this.board = new Pane(1.5, 1.26, 900, 1.15, true); this.board.mesh.position.set(...BOARD); R.add(this.board.mesh);
    // hanging section signs + the queue display
    const sign = (txt: string, sub: string, x: number, col: string) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.4), lam({ map: bannerTex([[txt, "#ffffff", 0.4, 0.42, JP], [sub, "#ffffff", 0.78, 0.22]], 520, 160, col, "") })); m.position.set(x, 2.55, 0.25); R.add(m);
      R.add(cyl(0.005, 0.005, 0.25, lam({ color: "#5a5a64" }), x - 0.5, 2.88, 0.25, 6), cyl(0.005, 0.005, 0.25, lam({ color: "#5a5a64" }), x + 0.5, 2.88, 0.25, 6)); };
    sign("受付", "RECEPTION", -2.4, "#2a6a8a"); sign("住民票", "RESIDENTS", 2.4, "#3a7a4a");
    const qT = ctex(320, 160, (g) => { g.fillStyle = "#14161c"; g.fillRect(0, 0, 320, 160); g.fillStyle = "#ff5a3a"; g.font = `900 100px ${SANS}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("042", 160, 84); });
    const q = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.3), new THREE.MeshBasicMaterial({ map: qT, color: new THREE.Color(1.3, 1.3, 1.3) })); q.position.set(-1.9, 2.0, BACK + 0.03); R.add(q);
    // waiting benches in front
    for (let r = 0; r < 2; r++) for (const x of [-2.2, 2.2]) { const z = 2.4 + r * 1.3; R.add(box(2.2, 0.06, 0.45, lam({ color: "#3a6a9a" }), x, 0.44, z), box(2.2, 0.4, 0.06, lam({ color: "#3a6a9a" }), x, 0.7, z + 0.22)); for (const dx of [-1, 1]) R.add(box(0.05, 0.42, 0.4, lam({ color: "#8a8e96" }), x + dx, 0.21, z)); }
    R.add(cyl(0.22, 0.18, 0.42, lam({ color: "#c8b8a0" }), 4.6, 0.21, 0.8, 16)); for (let k = 0; k < 10; k++) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 8), lam({ color: k % 2 ? "#3a7a3a" : "#4a8a42" })); l.scale.set(0.8, 0.6, 0.8); l.position.set(4.6 + 0.2 * Math.sin(k * 2.3), 0.6 + 0.13 * k, 0.8 + 0.2 * Math.cos(k * 2.3)); sh(l); R.add(l); }
    // light
    this.sun = new THREE.DirectionalLight("#fff6ea", 1.25); this.sun.position.set(-3, 6, 6); this.sun.target.position.set(0, 1, -1);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); const sc = this.sun.shadow.camera as THREE.OrthographicCamera; sc.left = -6; sc.right = 6; sc.top = 6; sc.bottom = -6; sc.near = 0.5; sc.far = 25; this.sun.shadow.bias = -0.0005; this.sun.shadow.radius = 4;
    R.add(this.sun, this.sun.target);
    R.add(new THREE.HemisphereLight("#f4f6f2", "#7a8a7a", 1.7));
  }
  update(t: number) { void t; }
}
/** the residents form with the date stamp (stamp 0..1; the red date ring stays once down) */
export const drawForm = (g: CanvasRenderingContext2D, W: number, H: number, stamp: number) => {
  g.fillStyle = "#fbfaf4"; g.fillRect(0, 0, W, H); g.fillStyle = "#2a2a34"; g.font = `800 ${H * 0.05}px ${JP}`; g.textAlign = "center"; g.fillText("住民票 申請書", W / 2, H * 0.09);
  g.strokeStyle = "#8a8a94"; g.lineWidth = 2; for (let i = 0; i < 9; i++) { g.strokeRect(W * 0.08, H * (0.15 + i * 0.065), W * 0.84, H * 0.065); }
  g.fillStyle = "#3a3a8a"; for (let i = 0; i < 5; i++) g.fillRect(W * 0.35, H * (0.17 + i * 0.065), W * (0.3 + 0.2 * rnd(i, 4)), H * 0.02);
  if (stamp > 0) { const s = 1 + 0.3 * Math.max(0, 1 - stamp * 3), x = W * 0.68, y = H * 0.82; g.save(); g.translate(x, y); g.scale(s, s); g.globalAlpha = 0.9; g.strokeStyle = "#c81a1a"; g.lineWidth = W * 0.012;
    g.beginPath(); g.arc(0, 0, W * 0.16, 0, 7); g.stroke(); g.beginPath(); g.moveTo(-W * 0.155, -W * 0.05); g.lineTo(W * 0.155, -W * 0.05); g.moveTo(-W * 0.155, W * 0.05); g.lineTo(W * 0.155, W * 0.05); g.stroke();
    g.fillStyle = "#c81a1a"; g.textAlign = "center"; g.textBaseline = "middle"; g.font = `900 ${W * 0.07}px ${SANS}`; g.fillText("11.11.11", 0, 0); g.font = `800 ${W * 0.05}px ${JP}`; g.fillText("平成", 0, -W * 0.1); g.fillText("区役所", 0, W * 0.1); g.restore(); }
};
