// Paper buildings and big standing things, each a Kit standing on y = 0. Watchtowers and fences come in pieces, because
// they rise and fall piece by piece.
import { hash, TAU, type Pt } from "../../flat/geom";
import { Kit, type Ink } from "./kit";

type V = readonly [number, number, number];
const WOOD: Ink = { c: "#6b4128", print: "wood" };
const DARK: Ink = { c: "#4a2b1b", print: "hatch" };
const CREAM: Ink = { c: "#eadcb9", print: "pulp" };
const GLASS: Ink = { c: "#222a3c", print: "glow", bare: true };
const ROOF: Ink = { c: "#a63a26", print: "shingle" };

/** A saddle roof over a w x d house: two slopes with thickness, and the gables under them. */
function roof(k: Kit, w: number, d: number, y: number, rise: number, over: number, ink: Ink, wall: Ink): void {
  const [x, z] = [w / 2 + over, d / 2 + over];
  const eave = y - (over * rise) / (d / 2);
  const slope = Math.hypot(z, y + rise - eave);
  const t = 0.05;
  for (const s of [1, -1]) {
    const a: V = [-x * s, eave, z * s]; const b: V = [x * s, eave, z * s]; const c: V = [x * s, y + rise, 0]; const e: V = [-x * s, y + rise, 0];
    const up = (p: V): V => [p[0], p[1] + t, p[2]];
    k.quad(up(a), up(b), up(c), up(e), ink, x * 2, slope);
    k.quad(a, b, up(b), up(a), { c: "#e9d9b8", bare: true });
    k.quad(b, c, up(c), up(b), { c: "#e9d9b8", bare: true });
    k.quad(a, up(a), up(e), e, { c: "#e9d9b8", bare: true });
    k.quad([s * w / 2, y, (s * d) / 2], [s * w / 2, y, (-s * d) / 2], [s * w / 2, y + rise, 0], [s * w / 2, y + rise, 0], wall, d, rise);
  }
  k.at([0, y + rise + t * 0.6, 0], () => k.box(x * 2, 0.05, 0.1, { ...ink, print: "hatch" }));
}
/** A window with a cross, a sill and shutters, on a wall that looks along +z. */
function pane(k: Kit, x: number, y: number, z: number, w: number, h: number, shutters?: string, glass: Ink = GLASS): void {
  k.at([x, y, z], () => {
    k.box(w + 0.07, h + 0.07, 0.03, CREAM);
    k.at([0, 0.035, 0.018], () => k.box(w, h, 0.012, glass));
    k.at([0, 0.035, 0.03], () => { k.box(0.025, h, 0.01, CREAM); k.at([0, h * 0.5, 0], () => k.box(w, 0.025, 0.01, CREAM)); });
    k.at([0, -0.02, 0.03], () => k.box(w + 0.13, 0.035, 0.07, CREAM));
    if (shutters) for (const s of [-1, 1]) k.at([s * (w / 2 + 0.11), 0, 0.02], () => k.box(0.14, h + 0.06, 0.025, { c: shutters, print: "wood" }), [0, s * -0.3, 0]);
  });
}

export function cottage(seed: number, o: { w?: number; h?: number; d?: number } = {}): Kit {
  const k = new Kit();
  const [w, h, d] = [o.w ?? 2, o.h ?? 0.95, o.d ?? 1.35];
  const wall: Ink = { c: (["#efe0ba", "#f0e6d0", "#ecd3a0"] as const)[seed % 3], print: "pulp" };
  const shut = (["#4b6a3a", "#7c3b24", "#3f6475"] as const)[seed % 3];
  k.box(w, h, d, wall);
  k.box(w + 0.05, 0.12, d + 0.05, { c: "#a08d72", print: "pulp" });
  roof(k, w, d, h, 0.82, 0.17, { ...ROOF, c: (["#a63a26", "#9c4128", "#ad4630"] as const)[seed % 3] }, wall);
  pane(k, -w * 0.27, h * 0.38, d / 2 + 0.01, 0.3, 0.32, shut);
  pane(k, w * 0.3, h * 0.38, d / 2 + 0.01, 0.3, 0.32, shut);
  k.at([w * 0.02, 0, d / 2 + 0.015], () => { k.box(0.36, 0.64, 0.04, { c: "#6d3d22", print: "wood" }); k.ball([0.11, 0.3, 0.035], [0.018, 0.018, 0.018], { c: "#e2b552" }, undefined, 8); });
  for (const s of [1, -1]) k.at([(s * w) / 2, 0, 0], () => pane(k, 0, h * 0.45, 0.01, 0.28, 0.3, shut), [0, (s * Math.PI) / 2, 0]);
  k.at([w * 0.26, h + 0.3, -d * 0.16], () => { k.box(0.22, 0.75, 0.22, { c: "#a4553a", print: "shingle" }); k.at([0, 0.72, 0], () => k.box(0.28, 0.07, 0.28, CREAM)); });
  return k;
}

export function church(): Kit {
  const k = new Kit();
  const wall: Ink = { c: "#efe3c4", print: "pulp" };
  k.box(0.95, 3, 0.95, wall);
  k.at([0, 2.96, 0], () => k.box(1.08, 0.1, 1.08, CREAM));
  for (const y of [0.7, 1.6]) pane(k, 0, y, 0.48, 0.2, 0.4);
  const n = 20;
  const ring = (R: number): Pt[] => Array.from({ length: n }, (_, i): Pt => [Math.cos((i / n) * TAU) * R, 2.55 + Math.sin((i / n) * TAU) * R]);
  k.at([0, 0, 0.49], () => k.card(ring(0.22), 0.03, { c: "#f8f2e2" }, { line: 0.02, lineInk: "#4a2b1b" }));
  k.bar([0, 2.55, 0.52], [0.02, 2.7, 0.52], 0.022, DARK); k.bar([0, 2.55, 0.52], [0.1, 2.52, 0.52], 0.022, DARK);
  // an onion roof in green card
  const prof: Pt[] = [[0.6, 3.05], [0.5, 3.16], [0.6, 3.36], [0.5, 3.62], [0.2, 3.84], [0.06, 4.06], [0.02, 4.42]];
  const f = 12;
  for (let i = 0; i < prof.length - 1; i++) for (let j = 0; j < f; j++) {
    const [a, b] = [(j / f) * TAU, ((j + 1) / f) * TAU];
    const p = (t: number, q: Pt): V => [Math.cos(t) * q[0], q[1], Math.sin(t) * q[0]];
    k.quad(p(b, prof[i]), p(a, prof[i]), p(a, prof[i + 1]), p(b, prof[i + 1]), { c: j % 2 ? "#1f7a5e" : "#2a8d6c", print: "hatch", bare: true, hem: [0.7, 0.2] });
  }
  k.at([0, 0, -1.35], () => { k.box(1.1, 1.15, 1.7, wall); k.at([0, 0, 0], () => roof(k, 1.7, 1.1, 1.15, 0.8, 0.14, ROOF, wall), [0, Math.PI / 2, 0]); });
  return k;
}

/** A watchtower in storeys: legs, cabin, roof. Each stands on its own zero; `h` is where the next one starts. */
export function watchtower(): { kit: Kit; h: number }[] {
  const legs = new Kit();
  const H = 2.3;
  const [b, t] = [0.56, 0.4];
  for (const x of [-1, 1]) for (const z of [-1, 1]) legs.bar([x * b, 0, z * b], [x * t, H, z * t], 0.12, { c: "#59331f", print: "hatch" }, 0.1);
  for (const [y0, y1] of [[0.35, 1.2], [1.25, 2.1]] as const) for (const s of [-1, 1]) {
    const r = (y: number) => b + ((t - b) * y) / H;
    legs.bar([-s * r(y0), y0, -r(y0)], [s * r(y1), y1, -r(y1)], 0.05, DARK);
    legs.bar([s * r(y0), y0, -r(y0)], [s * r(y1), y1, r(y1)], 0.05, DARK);
  }
  for (const x of [-1, 1]) { // gussets under the cabin
    legs.at([0, 0, t + 0.07], () => legs.card([[x * (t + 0.02), H], [x * 0.11, H], [x * (t + 0.03), H - 0.36]], 0.03, CREAM, { line: 0 }));
  }
  legs.quad([-0.1, 0, 0.64], [0.1, 0, 0.64], [0.1, H, 0.48], [-0.1, H, 0.48], { c: "#efe5cf", print: "pulp", bare: true }); // a ladder cut from white card
  for (const x of [-0.11, 0.11]) legs.bar([x, 0, 0.66], [x, H, 0.5], 0.028, { c: "#6b4630", print: "hatch", bare: true });
  for (let i = 0; i < 15; i++) { const u = (i + 0.5) / 15; legs.at([0, u * H, 0.66 - 0.16 * u], () => legs.box(0.2, 0.026, 0.03, { c: "#7a543a", bare: true })); }
  const cabin = new Kit();
  cabin.box(1.5, 0.08, 1.5, { ...WOOD, c: "#7a4b2e" });
  for (const x of [-0.7, 0.7]) for (const z of [-0.7, 0.7]) cabin.at([x, 0.08, z], () => cabin.box(0.05, 0.3, 0.05, DARK));
  for (const s of [0, 1, 2, 3]) cabin.at([0, 0, 0], () => { for (const y of [0.2, 0.34]) cabin.bar([-0.7, y, 0.7], [0.7, y, 0.7], 0.035, { c: "#8a5a38", print: "hatch" }); }, [0, (s * Math.PI) / 2, 0]);
  cabin.at([0, 0.08, 0], () => {
    cabin.box(1.12, 0.72, 1.12, { c: "#6d6a45", print: "wood" });
    for (let s = 0; s < 4; s++) cabin.at([0, 0, 0], () => {
      cabin.at([0, 0.34, 0.565], () => cabin.box(0.94, 0.27, 0.02, GLASS));
      for (const x of [-0.47, -0.16, 0.16, 0.47]) cabin.at([x, 0.32, 0.58], () => cabin.box(0.035, 0.31, 0.02, CREAM));
      for (const y of [0.32, 0.6]) cabin.at([0, y, 0.58], () => cabin.box(0.97, 0.035, 0.02, CREAM));
    }, [0, (s * Math.PI) / 2, 0]);
  });
  const top = new Kit();
  const [e, p] = [0.86, 0.06];
  const red: Ink = { c: "#6c4433", print: "shingle" };
  for (let s = 0; s < 4; s++) top.at([0, 0, 0], () => { top.quad([-e, 0.06, e], [e, 0.06, e], [p, 0.6, p], [-p, 0.6, p], red, 1.7, 1); top.quad([-e, 0, e], [e, 0, e], [e, 0.06, e], [-e, 0.06, e], { c: "#dcc7a0", bare: true }); top.quad([e, 0, e], [-e, 0, e], [-0, 0, 0], [0, 0, 0], DARK); }, [0, (s * Math.PI) / 2, 0]);
  top.at([0, 0.57, 0], () => top.box(0.14, 0.07, 0.14, DARK));
  return [{ kit: legs, h: H }, { kit: cabin, h: 0.8 }, { kit: top, h: 0.64 }];
}

/** One panel of wire fence, `w` wide: two leaning posts, wires, mesh. */
export function fencePanel(w: number, seed: number, h = 1.25): Kit {
  const k = new Kit();
  const post: Ink = { c: "#a89c94", print: "hatch" };
  const wire: Ink = { c: "#6f6774", print: "plain", bare: true };
  k.bar([-w / 2, 0, 0], [-w / 2, h, 0], 0.075, post, 0.062);
  k.bar([-w / 2, h - 0.02, 0], [-w / 2, h + 0.24, 0.26], 0.055, post);
  for (let i = 0; i < 10; i++) { const y = 0.1 + (i / 9) * (h - 0.16); k.bar([-w / 2, y, 0.02], [w / 2, y + 0.02 * (hash(i, seed) - 0.5), 0.02], 0.014, wire); }
  for (const i of [0, 1, 2]) k.bar([-w / 2 + ((i + 0.6) / 3) * w, 0.04, 0.02], [-w / 2 + ((i + 0.6) / 3) * w + 0.09 * (hash(i, seed, 2) - 0.5), h - 0.02, 0.02], 0.016, wire);
  k.bar([-w / 2, 0.06, 0.025], [w / 2, h - 0.06, 0.025], 0.01, wire); k.bar([-w / 2, h - 0.06, 0.025], [w / 2, 0.06, 0.025], 0.01, wire);
  for (const q of [0.06, 0.13, 0.2]) k.bar([-w / 2, h + q * 1.1, q * 0.95], [w / 2, h + q * 1.1, q * 0.95], 0.014, wire);
  return k;
}

export function flag(ink: string): Kit {
  const k = new Kit();
  k.bar([0, 0, 0], [0, 2.4, 0], 0.05, { c: "#e8dcc0", print: "pulp" }, 0.035);
  k.ball([0, 2.42, 0], [0.05, 0.05, 0.05], { c: "#e2b552" }, undefined, 12);
  const n = 8;
  for (let i = 0; i < n; i++) { const z = (j: number) => 0.07 * Math.sin(j * 0.95); const x = (j: number) => 0.03 + (j / n) * 0.88; k.quad([x(i), 1.72, z(i)], [x(i + 1), 1.72 - 0.015 * i, z(i + 1)], [x(i + 1), 2.32 - 0.015 * i, z(i + 1)], [x(i), 2.32, z(i)], { c: ink, print: "hatch", bare: true }, 0.2, 0.5); }
  return k;
}
export { pane, roof };
