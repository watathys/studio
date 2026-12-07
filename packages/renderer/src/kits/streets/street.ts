// Ported from the Lantern Pro engine: templates/lantern-pro/mcd-kit/street.ts
// (c) Thys; engine lineage MIT, see packages/renderer/LICENSE and THIRD_PARTY_NOTICES.md. Do not import from the reference folder at runtime.
// Pocky Day short: a shopping street, two original variants built by the same code with different seeds and signs.
//  "tokyo": a Tokyo street at night on November 11: closed to traffic, packed with people; buildings lined with glowing
//    vertical blade signs, lit shop fronts and awnings; a big screen on the building that closes the street (BIG, a Pane
//    10 x 5.6 m) and two side screens (SIDE); street lamps, a crosswalk, a wet sheen on the asphalt; navy-violet sky.
//  "seoul": a Seoul shopping street by day: Hangul signs, a blue "서울 SEOUL" street sign, and a shop-front stall (STALL)
//    piled with red-orange stick-snack boxes (plain words) under a "빼빼로데이 · PEPERO DAY · 11.11" banner, with a wall
//    calendar beside it (stallCal, Nov 11 circled).
// The street runs along z (toward -z), road x in [-4, 4], pavements to x = +-6.5 where the building fronts stand.
import * as THREE from "three";
import { rnd } from "../../engine/paintkit";
import { lam, phong, box, cyl, sh, ctex, Pane, makeBox, bannerTex, drawTearPage, RED, JP, KR, SANS } from "../../engine/pockyprops";

export type StreetKind = "tokyo" | "seoul" | "ginza" | "hk" | "ginzaN";   // MCD 2026-11-29: ginzaN = 1971 Ginza by night (neon, no screens)
const ZHF = "PingFang HK, PingFang TC, Hiragino Sans GB, Noto Sans TC, sans-serif";
export const FRONT_X = 6.5;
export const BIG: [number, number, number] = [0, 10.5, -61.4];
export const SIDE: [number, number, number][] = [[-6.35, 8, -24], [6.35, 9, -34]];
export const STALL: [number, number, number] = [-4.9, 0, -5.0];      // seoul: stall table centre (front edge faces +x, the street)
const SIGNS: Record<StreetKind, string[]> = {
  tokyo: ["ラーメン", "カラオケ", "居酒屋", "薬局", "ゲーム", "寿司", "カフェ", "本屋", "ホテル", "焼肉", "百円", "居酒屋", "うどん", "書店"],
  ginzaN: ["喫茶", "時計", "宝石", "洋服", "百貨店", "カメラ", "帽子", "画廊", "洋菓子", "靴", "銀座", "レコード", "万年筆", "呉服"],
  ginza: ["百貨店", "時計", "宝石", "洋服", "喫茶", "カメラ", "帽子", "画廊", "テレビ", "靴", "銀座", "洋菓子", "万年筆", "呉服"],
  hk: ["茶餐廳", "金舖", "藥房", "酒家", "麻雀", "時裝", "鐘錶", "海味", "當舖", "餅家", "眼鏡", "書局", "粥麵", "涼茶"],
  seoul: ["치킨", "카페", "노래방", "약국", "편의점", "분식", "빵집", "PC방", "안경", "서점", "화장품", "떡볶이", "김밥", "옷가게"],
};
const NEON = ["#ff3a6a", "#3ad8ff", "#ffd23a", "#7a5aff", "#ff7a2a", "#3aff9a", "#ff5ad8", "#ffffff"];
const vertSign = (txt: string, col: string, night: boolean, font: string) => ctex(128, 128 * Math.max(3, txt.length) + 40, (g) => {
  const H = g.canvas.height; g.fillStyle = night ? "#140c1e" : col; g.fillRect(0, 0, 128, H);
  g.strokeStyle = night ? col : "#ffffff"; g.lineWidth = 10; g.strokeRect(6, 6, 116, H - 12);
  g.fillStyle = night ? col : "#ffffff"; g.font = `900 92px ${font}`; g.textAlign = "center"; g.textBaseline = "middle";
  if (night) { g.shadowColor = col; g.shadowBlur = 18; }
  const chars = [...txt], step = (H - 40) / chars.length; chars.forEach((c, i) => g.fillText(c, 64, 20 + step * (i + 0.5)));
});
const facadeTex = (seed: number, night: boolean, floors: number, base: string) => {
  const W = 256, H = 64 * floors;
  const col = ctex(W, H, (g) => { g.fillStyle = base; g.fillRect(0, 0, W, H); for (let f = 0; f < floors; f++) for (let k = 0; k < 4; k++) { const lit = rnd(seed * 31 + f * 7 + k, 1) > 0.42;
    g.fillStyle = night ? (lit ? ["#ffd890", "#ffe8c0", "#c8e0ff", "#ffb8d0"][(f + k) % 4] : "#1a1a2a") : (rnd(seed + f + k, 2) > 0.5 ? "#7a9ac0" : "#9ab8d8"); g.fillRect(14 + k * 60, 12 + f * 64, 46, 40);
    g.fillStyle = "rgba(0,0,0,0.25)"; g.fillRect(14 + k * 60, 48 + f * 64, 46, 4); }
    g.fillStyle = "rgba(0,0,0,0.15)"; for (let f = 0; f <= floors; f++) g.fillRect(0, f * 64 - 2, W, 4); });
  const em = ctex(W, H, (g) => { g.fillStyle = "#000"; g.fillRect(0, 0, W, H); if (!night) return; for (let f = 0; f < floors; f++) for (let k = 0; k < 4; k++) if (rnd(seed * 31 + f * 7 + k, 1) > 0.42) { g.fillStyle = ["#ffd890", "#ffe8c0", "#c8e0ff", "#ffb8d0"][(f + k) % 4]; g.fillRect(14 + k * 60, 12 + f * 64, 46, 40); } });
  return { col, em };
};
const shopTex = (name: string, seed: number, night: boolean, font: string) => ctex(512, 256, (g) => {
  const warm = ["#ffe8b8", "#fff2d8", "#e8f4ff", "#ffe0ec"][seed % 4]; g.fillStyle = night ? warm : "#cfe0ec"; g.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 9; i++) { g.fillStyle = ["#d4232a", "#3a6ac8", "#f2c23a", "#4aa86a", "#8a5ac8"][(i + seed) % 5]; g.fillRect(20 + i * 54, 120 + 40 * rnd(seed + i, 3), 40, 120); }
  g.fillStyle = "rgba(255,255,255,0.25)"; g.fillRect(0, 0, 512, 40); g.strokeStyle = "#2a2a34"; g.lineWidth = 12; g.strokeRect(0, 0, 512, 256); g.beginPath(); g.moveTo(256, 0); g.lineTo(256, 256); g.stroke();
  void name; void font;
});
const awnTex = (name: string, col: string, font: string) => ctex(512, 128, (g) => { g.fillStyle = col; g.fillRect(0, 0, 512, 128); g.fillStyle = "#ffffff"; g.font = `900 78px ${font}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(name, 256, 66); });
const skyTex = (night: boolean) => ctex(512, 1024, (g) => { const gr = g.createLinearGradient(0, 0, 0, 1024);
  if (night) { gr.addColorStop(0, "#080a1e"); gr.addColorStop(0.55, "#1e1a4a"); gr.addColorStop(0.85, "#5a2a6a"); gr.addColorStop(1, "#c85a8a"); } else { gr.addColorStop(0, "#4a8ae0"); gr.addColorStop(0.7, "#9ac8f0"); gr.addColorStop(1, "#e8f2fa"); }
  g.fillStyle = gr; g.fillRect(0, 0, 512, 1024); if (night) for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(255,255,255,${0.3 + 0.5 * rnd(i, 9)})`; g.fillRect(512 * rnd(i, 1), 600 * rnd(i, 2), 2, 2); } });
const towersTex = (night: boolean) => ctex(2048, 512, (g) => { g.clearRect(0, 0, 2048, 512);
  for (let L = 0; L < 2; L++) for (let i = 0; i < 30; i++) { const w = 60 + 90 * rnd(i + L * 77, 1), h = 140 + 340 * rnd(i + L * 77, 2), x = 2048 * rnd(i + L * 77, 3) - 40;
    g.fillStyle = night ? (L ? "#241e44" : "#16142e") : (L ? "#b8c8d8" : "#9aaabc"); g.fillRect(x, 512 - h, w, h);
    g.fillStyle = night ? "rgba(255,210,150,0.6)" : "rgba(90,110,140,0.4)"; for (let yy = 512 - h + 10; yy < 512; yy += 18) for (let xx = x + 6; xx < x + w - 8; xx += 14) if (rnd(xx + yy * 3, L) > (night ? 0.55 : 0.3)) g.fillRect(xx, yy, 6, 8); } });

export class Street {
  root = new THREE.Group(); sun: THREE.DirectionalLight; big: Pane | null = null; side: Pane[] = []; stallCal: Pane | null = null; kind: StreetKind; private glows: THREE.Mesh[] = [];
  constructor(kind: StreetKind) {
    this.kind = kind; const R = this.root, night = kind === "tokyo" || kind === "hk" || kind === "ginzaN", font = kind === "seoul" ? KR : kind === "hk" ? ZHF : JP, seed0 = kind === "ginzaN" ? 53 : night ? 3 : kind === "ginza" ? 17 : (kind as StreetKind) === "hk" ? 29 : 41;
    // ground: asphalt road (wet sheen at night), pavements, curbs, lane + crosswalk paint
    const asph = ctex(256, 256, (g) => { g.fillStyle = night ? "#2a2a34" : "#6a6a70"; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 1500; i++) { g.fillStyle = rnd(i, 1) > 0.5 ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.1)"; g.fillRect(256 * rnd(i, 2), 256 * rnd(i, 3), 2, 2); } }, [4, 40]);
    const road = new THREE.Mesh(new THREE.PlaneGeometry(8, 90), phong({ map: asph, specular: night ? "#8a7aa8" : "#202020", shininess: night ? 70 : 5 })); road.rotation.x = -Math.PI / 2; road.position.set(0, 0, -25); road.receiveShadow = true; R.add(road);
    const pav = ctex(128, 128, (g) => { g.fillStyle = night ? "#4a4652" : "#b8b0a4"; g.fillRect(0, 0, 128, 128); g.strokeStyle = night ? "#3a3644" : "#9a9288"; g.lineWidth = 3; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 32, 0); g.lineTo(i * 32, 128); g.stroke(); g.beginPath(); g.moveTo(0, i * 32); g.lineTo(128, i * 32); g.stroke(); } }, [3, 45]);
    for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 90), lam({ map: pav })); p.rotation.x = -Math.PI / 2; p.position.set(s * 5.25, 0.12, -25); p.receiveShadow = true; R.add(p); R.add(box(0.15, 0.12, 90, lam({ color: night ? "#6a6672" : "#d8d2c8" }), s * 4.0, 0.06, -25)); }
    const paint = lam({ color: "#e8e8e4" });
    for (let i = 0; i < 8; i++) { const st = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 3.0), paint); st.rotation.x = -Math.PI / 2; st.position.set(-3.5 + i * 1.0, 0.01, 1.5); R.add(st); }
    for (let z = -4; z > -60; z -= 6) { const d = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 3), paint); d.rotation.x = -Math.PI / 2; d.position.set(0, 0.01, z); R.add(d); }
    // buildings both sides
    const bases = night ? ["#3a3448", "#2e3040", "#443a3a", "#2a3a44", "#3a3a3a"] : ["#e8dcc8", "#c8d4dc", "#d8c0a8", "#e8e4dc", "#b8c0c8"];
    let idx = 0;
    for (const s of [-1, 1]) {
      let z = 9;
      while (z > -58) {
        const i = seed0 + idx++, w = 4 + 3 * rnd(i, 1), floors = 3 + Math.floor(5 * rnd(i, 2)), h = 0.6 + floors * 2.6, cz = z - w / 2, x0 = s * FRONT_X;
        const ft = facadeTex(i, night, floors, bases[i % bases.length]);
        const fac = new THREE.MeshLambertMaterial({ map: ft.col, emissive: new THREE.Color(night ? 0.85 : 0, night ? 0.85 : 0, night ? 0.85 : 0), emissiveMap: ft.em });
        const side = lam({ color: bases[i % bases.length] });
        const b = new THREE.Mesh(new THREE.BoxGeometry(6, h, w - 0.1), [s > 0 ? fac : side, s > 0 ? side : fac, side, side, side, side]);
        // BoxGeometry faces: +x, -x, +y, -y, +z, -z; the street-facing face is -x for s > 0 buildings, +x for s < 0
        (b.material as THREE.Material[])[0] = s > 0 ? side : fac; (b.material as THREE.Material[])[1] = s > 0 ? fac : side;
        b.position.set(x0 + s * 3, 2.6 + h / 2, cz); R.add(b);
        // ground floor: shop window + door, awning with the shop name
        const nm = SIGNS[kind][idx % SIGNS[kind].length], aCol = ["#c8232a", "#2a5a9a", "#2a7a4a", "#d8701a", "#6a3a8a"][i % 5];
        const sw = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.6, 2.3), new THREE.MeshBasicMaterial({ map: shopTex(nm, i, night, font), color: night ? new THREE.Color(1.15, 1.15, 1.15) : new THREE.Color(0.95, 0.95, 0.95) }));
        sw.rotation.y = -s * Math.PI / 2; sw.position.set(x0 - s * 0.01, 1.3, cz); R.add(sw);
        R.add(box(0.06, 2.6, 0.12, lam({ color: "#2a2a34" }), x0 - s * 0.02, 1.3, cz - w / 2 + 0.06), box(0.12, 0.3, w, lam({ color: "#2a2a34" }), x0 - s * 0.04, 2.6, cz));
        const aw = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.4, 0.6), lam({ map: awnTex(nm, aCol, font), side: THREE.DoubleSide })); aw.rotation.y = -s * Math.PI / 2; aw.rotation.order = "YXZ"; aw.rotation.x = -0.5; aw.position.set(x0 - s * 0.4, 2.85, cz); R.add(aw);
        // blade signs sticking out over the pavement (face +-z)
        const nb = 1 + (rnd(i, 4) > 0.4 ? 1 : 0);
        for (let k = 0; k < nb; k++) { const txt = SIGNS[kind][(idx * 3 + k * 5) % SIGNS[kind].length], col = NEON[(i + k * 3) % NEON.length], len = Math.max(3, [...txt].length);
          const sh2 = 0.75 * len * 0.5 + 0.3, y = 3.6 + sh2 / 2 + k * (sh2 + 0.6) + 1.2 * rnd(i, 5); if (y + sh2 / 2 > h + 2.4) continue;
          const tx = vertSign(txt, col, night, font), m = night ? new THREE.MeshBasicMaterial({ map: tx, side: THREE.DoubleSide, color: new THREE.Color(1.5, 1.5, 1.5) }) : lam({ map: tx, side: THREE.DoubleSide });
          const sg = new THREE.Mesh(new THREE.PlaneGeometry(0.5, sh2), m); sg.position.set(x0 - s * (0.55 + 0.1 * k), y, cz + w * (0.3 - 0.5 * k) * (rnd(i, 6) > 0.5 ? 1 : -1)); sg.rotation.y = s * 0.0; R.add(sg);
          R.add(box(0.5, 0.04, 0.04, lam({ color: "#3a3a44" }), x0 - s * 0.3, y + sh2 / 2 - 0.1, sg.position.z)); if (night) this.glows.push(sg); }
        z -= w;
      }
    }
    // the building that closes the street + the big screen; two side screens
    const endT = facadeTex(seed0 + 99, night, 7, night ? "#2a2640" : "#d8d0c4");
    const end = new THREE.Mesh(new THREE.BoxGeometry(18, 19, 6), [lam({ color: "#2a2a34" }), lam({ color: "#2a2a34" }), lam({ color: "#2a2a34" }), lam({ color: "#2a2a34" }), new THREE.MeshLambertMaterial({ map: endT.col, emissive: new THREE.Color(night ? 0.8 : 0, night ? 0.8 : 0, night ? 0.8 : 0), emissiveMap: endT.em }), lam({ color: "#2a2a34" })]);
    end.position.set(0, 9.5, -65); R.add(end);
    if (night && kind !== "ginzaN") {
      R.add(box(10.6, 6.2, 0.4, lam({ color: "#14141c" }), BIG[0], BIG[1], BIG[2] - 0.25));
      this.big = new Pane(10, 5.6, 1280, 1.25); this.big.mesh.position.set(...BIG); R.add(this.big.mesh);
      SIDE.forEach(([x, y, zz], k) => { R.add(box(0.3, 3.4, 5.6, lam({ color: "#14141c" }), x + Math.sign(x) * 0.2, y, zz));
        const pn = new Pane(5.2, 3.0, 720, 1.25); pn.mesh.rotation.y = -Math.sign(x) * Math.PI / 2; pn.mesh.position.set(x - Math.sign(x) * 0.02, y, zz); R.add(pn.mesh); this.side.push(pn); void k; });
    } else if (kind === "seoul") {
      const ad = new THREE.Mesh(new THREE.PlaneGeometry(8, 4), lam({ map: bannerTex([["11.11", "#ffffff", 0.42, 0.42], ["빼빼로데이", "#ffe6a0", 0.8, 0.24, KR]], 800, 400, "#d8701a", "#ffffff") })); ad.position.set(0, 11, -61.9); R.add(ad);
    }
    // street lamps
    for (const s of [-1, 1]) for (let z = 4; z > -56; z -= 12) { R.add(cyl(0.06, 0.08, 5, lam({ color: "#3a3a44" }), s * 4.4, 2.5, z, 8), box(0.9, 0.06, 0.06, lam({ color: "#3a3a44" }), s * 4.0, 4.95, z));
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 8), new THREE.MeshBasicMaterial({ color: night ? new THREE.Color(2.2, 1.9, 1.5) : new THREE.Color(0.9, 0.9, 0.86) })); head.position.set(s * 3.6, 4.85, z); R.add(head); }
    if (night) for (const [x, z, c] of [[-3.6, 2, "#ffd0a0"], [3.6, -8, "#ffb0d0"], [-3.6, -20, "#a0d0ff"], [3.6, -32, "#ffd0a0"]] as const) { const pl = new THREE.PointLight(c, 18, 16, 1.5); pl.position.set(x, 4.6, z); R.add(pl); }
    // sky dome + far towers
    const dome = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), new THREE.MeshBasicMaterial({ map: skyTex(night), side: THREE.BackSide, fog: false })); dome.position.set(0, -60, -30); R.add(dome);
    const tw = new THREE.Mesh(new THREE.PlaneGeometry(260, 65), new THREE.MeshBasicMaterial({ map: towersTex(night), transparent: true, fog: false })); tw.position.set(0, 30, -140); R.add(tw);
    // seoul: the stall, its banner and calendar, the SEOUL street sign
    if (kind === "seoul") {
      const [sx, , sz] = STALL; const tbl = lam({ color: "#8a5a3a" });
      R.add(box(0.8, 0.05, 2.2, tbl, sx, 0.9, sz), box(0.76, 0.75, 2.16, lam({ color: "#d8701a" }), sx, 0.5, sz));
      const skirt = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 0.55), lam({ map: bannerTex([["빼빼로데이", "#ffffff", 0.5, 0.6, KR]], 620, 160, "#c8232a", "") })); skirt.rotation.y = Math.PI / 2; skirt.position.set(sx + 0.39, 0.55, sz); R.add(skirt);
      for (let L = 0; L < 2; L++) for (let k = 0; k < 6 - L * 2; k++) { const b = makeBox("pepero", 1.5); b.rotation.y = Math.PI / 2; b.position.set(sx + 0.15 - L * 0.06, 0.925 + L * 0.23, sz - 0.95 + k * 0.19 + L * 0.19); R.add(b); }
      for (const dz of [-1.05, 1.05]) R.add(cyl(0.025, 0.025, 2.4, lam({ color: "#5a5a64" }), sx + 0.3, 1.2, sz + dz, 8));
      const bn = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 0.62), lam({ map: bannerTex([["빼빼로데이 · 11.11", "#ffffff", 0.4, 0.4, KR], ["PEPERO DAY", "#ffe6a0", 0.78, 0.26]], 720, 212, "#c8232a", "#ffe6a0"), side: THREE.DoubleSide })); bn.rotation.y = Math.PI / 2; bn.position.set(sx + 0.3, 2.15, sz); R.add(bn);
      this.stallCal = new Pane(0.42, 0.56, 420, 1.0, false); this.stallCal.mesh.rotation.y = Math.PI / 2; this.stallCal.mesh.position.set(-FRONT_X + 0.06, 1.55, sz + 1.45); R.add(this.stallCal.mesh);
      R.add(box(0.03, 0.62, 0.48, lam({ color: "#8a5a3a" }), -FRONT_X + 0.015, 1.55, sz + 1.45));
      const st = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.55), lam({ map: bannerTex([["서울  SEOUL", "#ffffff", 0.52, 0.55, KR]], 600, 184, "#1a4a9a", "#ffffff"), side: THREE.DoubleSide })); st.position.set(3.3, 4.3, 3.9); R.add(st);
      R.add(cyl(0.05, 0.05, 4.6, lam({ color: "#8a8e96" }), 4.25, 2.3, 3.9, 8));
    }
    // light
    this.sun = new THREE.DirectionalLight(night ? "#b8c0ff" : "#fff2e0", night ? 0.55 : 1.6); this.sun.position.set(night ? 6 : -10, 14, 10); this.sun.target.position.set(0, 0, -8);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); const sc = this.sun.shadow.camera as THREE.OrthographicCamera; sc.left = -14; sc.right = 14; sc.top = 14; sc.bottom = -14; sc.near = 1; sc.far = 60; this.sun.shadow.bias = -0.0006; this.sun.shadow.radius = 4;
    R.add(this.sun, this.sun.target);
    R.add(new THREE.HemisphereLight(night ? "#5a4a9a" : "#cfe2f6", night ? "#2a1a2a" : "#8a7a6a", night ? 1.1 : 1.5));
    if (night) { const pink = new THREE.PointLight("#ff5a8a", 40, 40, 1.3); pink.position.set(0, 9, -55); R.add(pink); }
    void phong; void sh; void drawTearPage; void RED; void SANS;
  }
  update(t: number) { if (this.glows.length) this.glows.forEach((g, i) => { const k = 1.35 + 0.18 * Math.sin(t * 2.4 + i * 1.7); ((g.material as THREE.MeshBasicMaterial).color).setScalar(k); }); }
}
