// What people hold and what stands about, folded from card. A held thing sits round the hand at (0, 0, 0).
import { hash, TAU, type Pt } from "../../flat/geom";
import { Kit, type Ink } from "./kit";

const ink = (c: string, print: Ink["print"] = "hatch"): Ink => ({ c, print });
const GLOW: Ink = { c: "#ffe7a6", print: "glow", bare: true };
const disc = (r: number, n = 16): Pt[] => Array.from({ length: n }, (_, i): Pt => [Math.cos((i / n) * TAU) * r, Math.sin((i / n) * TAU) * r]);

/** A round thing: rings of [radius, height]. */
export function turned(k: Kit, prof: readonly Pt[], i: Ink, n = 14): void {
  for (let a = 0; a < prof.length - 1; a++) for (let j = 0; j < n; j++) {
    const [s, t] = [(j / n) * TAU, ((j + 1) / n) * TAU];
    const p = (u: number, q: Pt): [number, number, number] => [Math.sin(u) * q[0], q[1], Math.cos(u) * q[0]];
    k.quad(p(s, prof[a]), p(t, prof[a]), p(t, prof[a + 1]), p(s, prof[a + 1]), { ...i, bare: true });
  }
}

const HELD: Readonly<Record<string, (k: Kit) => void>> = {
  coffee_cup: (k) => { turned(k, [[0.04, -0.07], [0.058, 0.1]], ink("#f3e9d2")); turned(k, [[0.051, -0.02], [0.058, 0.055]], ink("#b5402a")); turned(k, [[0.066, 0.1], [0.06, 0.13], [0, 0.13]], ink("#4b2d1e")); },
  bottle: (k) => turned(k, [[0, -0.08], [0.045, -0.08], [0.045, 0.1], [0.018, 0.16], [0.018, 0.21], [0, 0.21]], ink("#2f7fa3")),
  bowl: (k) => k.at([0, 0.04, 0.05], () => { turned(k, [[0.06, 0], [0.15, 0.1], [0.14, 0.1], [0.12, 0.075], [0, 0.085]], ink("#c44a2e")); turned(k, [[0.12, 0.088], [0, 0.11]], ink("#e5b04a")); }),
  phone: (k) => k.at([0, 0.07, 0.045], () => { k.at([0, -0.1, 0], () => k.box(0.15, 0.26, 0.022, ink("#2d2838"))); k.at([0, -0.08, 0.013], () => k.box(0.12, 0.21, 0.004, GLOW)); }, [-0.2, 0.1, 0]),
  card: (k) => k.at([0, 0.06, 0.04], () => { k.box(0.23, 0.14, 0.012, ink("#2f7fa3")); k.at([0, 0.09, 0.008], () => k.box(0.22, 0.026, 0.004, { c: "#2a2030", bare: true })); }, [0, 0, 0.1]),
  cash: (k) => { for (let i = 0; i < 4; i++) k.at([0, 0.02, 0.03 + i * 0.008], () => { k.box(0.13, 0.25, 0.005, ink("#7fae62")); k.at([0, 0.1, 0.004], () => k.box(0.05, 0.05, 0.002, ink("#efe6c8"))); }, [0, 0, 0.36 - i * 0.24]); },
  marker: (k) => { k.bar([0, -0.06, 0.04], [0, 0.11, 0.06], 0.035, ink("#c23a28")); k.bar([0, 0.11, 0.06], [0, 0.15, 0.064], 0.02, ink("#2a2030"), 0.01); },
};
export function heldKit(id: string): Kit { const k = new Kit(); HELD[id]?.(k); return k; }

/** Leaves on a pot: a plant for indoors. */
export function potted(k: Kit, h: number, seed = 1): void {
  turned(k, [[0, 0], [0.13, 0], [0.19, h * 0.3], [0.21, h * 0.3], [0.21, h * 0.36], [0.17, h * 0.36], [0, h * 0.33]], ink("#bb5a35"));
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU + hash(i, seed);
    const l = h * (0.45 + 0.25 * hash(i, seed, 2));
    k.at([0, h * 0.33, 0], () => k.at([0, 0, 0], () => k.card([[0, 0], [0.07, l * 0.45], [0.05, l * 0.8], [0, l], [-0.05, l * 0.8], [-0.07, l * 0.45]], 0.012, ink(i % 2 ? "#4f8f28" : "#3a7424"), { line: 0.006 }), [0.28 + 0.5 * hash(i, seed, 3), 0, 0]), [0, a, 0]);
  }
}
export function crate(k: Kit, w = 0.56, h = 0.4, d = 0.42): void {
  k.box(w * 0.94, h * 0.97, d * 0.94, ink("#6b4128"));
  for (let i = 0; i < 3; i++) k.at([0, (i + 0.07) * (h / 3), 0], () => k.box(w, h / 3 - 0.025, d, ink("#b07a48", "wood")));
  for (const s of [-1, 1]) k.at([s * (w / 2 - 0.03), 0, d / 2 + 0.01], () => k.box(0.06, h, 0.02, ink("#c48d56")));
}
const PLACED: Readonly<Record<string, (k: Kit) => void>> = {
  parcel: (k) => { k.box(0.54, 0.4, 0.42, ink("#b98650")); k.box(0.09, 0.405, 0.425, ink("#e6d3a4")); k.at([0.15, 0.1, 0.213], () => k.box(0.14, 0.1, 0.006, ink("#f5eddb"))); },
  potted_plant: (k) => potted(k, 1),
  laptop: (k) => { k.box(0.42, 0.58, 0.34, ink("#8f5b36", "wood")); k.at([0, 0.58, 0], () => k.box(0.62, 0.05, 0.46, ink("#b07a48", "wood"))); k.at([0, 0.63, 0.04], () => k.box(0.46, 0.025, 0.3, ink("#c9c3b4"))); k.at([0, 0.65, -0.11], () => { k.box(0.46, 0.31, 0.025, ink("#37313f")); k.at([0, 0.025, 0.014], () => k.box(0.41, 0.26, 0.004, GLOW)); }, [-0.2, 0, 0]); },
  cash_stack: (k) => { for (let y = 0; y < 5; y++) for (let x = 0; x < 3 - (y > 2 ? 1 : 0) - (y > 3 ? 1 : 0); x++) k.at([(x - (2 - (y > 2 ? 1 : 0) - (y > 3 ? 1 : 0)) / 2) * 0.27, y * 0.095, 0], () => { k.box(0.25, 0.09, 0.15, ink("#7fae62")); k.box(0.07, 0.092, 0.154, ink("#efe6c8")); }, [0, (hash(x, y) - 0.5) * 0.2, 0]); },
  crate: (k) => crate(k),
};
export function placedKit(id: string): Kit | null { const f = PLACED[id]; if (!f) return null; const k = new Kit(); f(k); return k; }

// ---- furniture ----
export function table(k: Kit, w: number, h: number, d: number, top: Ink = ink("#b27a48", "wood")): void {
  for (const x of [-1, 1]) for (const z of [-1, 1]) k.at([x * (w / 2 - 0.07), 0, z * (d / 2 - 0.07)], () => k.box(0.075, h - 0.05, 0.075, ink("#7d4d2e")));
  k.at([0, h - 0.06, 0], () => k.box(w, 0.06, d, top));
}
export function chair(k: Kit, c: string): void {
  for (const x of [-1, 1]) for (const z of [-1, 1]) k.at([x * 0.15, 0, z * 0.15], () => k.box(0.04, z < 0 ? 0.85 : 0.42, 0.04, ink("#7d4d2e")));
  k.at([0, 0.41, 0], () => k.box(0.38, 0.05, 0.38, ink(c))); k.at([0, 0.6, -0.15], () => k.box(0.36, 0.24, 0.03, ink(c)));
}
export function lamp(k: Kit, h: number, street: boolean): void {
  k.box(0.24, 0.05, 0.24, ink("#3b3340")); k.bar([0, 0, 0], [0, h - 0.2, 0], 0.05, ink("#3b3340"));
  k.at([0, h - 0.24, 0], () => { if (street) { k.box(0.2, 0.28, 0.2, GLOW, { taper: 1.25 }); k.at([0, 0.28, 0], () => k.box(0.36, 0.12, 0.36, { ...ink("#3b3340"), hem: [1, 1] }, { taper: 0.2 })); } else turned(k, [[0.24, 0], [0.13, 0.3], [0, 0.3]], { c: "#f2d79a", print: "glow" }); });
}
export function shelves(k: Kit, w: number, h: number, seed: number): void {
  const wood = ink("#8a5733", "wood");
  for (const s of [-1, 1]) k.at([(s * w) / 2, 0, 0], () => k.box(0.05, h, 0.3, wood));
  k.at([0, 0, -0.14], () => k.box(w, h, 0.02, ink("#6b4128", "wood")));
  const rows = Math.round(h / 0.45);
  const c = ["#c5482c", "#e0a93c", "#4f8f3a", "#2f7fa3", "#e9dcc0", "#8a3f5e"];
  for (let r = 0; r <= rows; r++) {
    k.at([0, (r / rows) * (h - 0.04), 0], () => k.box(w, 0.04, 0.32, wood));
    if (r < rows) for (let i = 0; i < Math.floor(w / 0.17); i++) {
      const q = hash(i, r, seed);
      if (q < 0.12) continue;
      k.at([-w / 2 + 0.13 + i * 0.17, (r / rows) * (h - 0.04) + 0.04, 0.02], () => (q > 0.55 ? turned(k, [[0.06, 0], [0.062, 0.17 + q * 0.06], [0.035, 0.22 + q * 0.06], [0, 0.23 + q * 0.06]], ink(c[Math.floor(q * 97) % 6]), 9) : k.box(0.11, 0.16 + q * 0.2, 0.14, ink(c[Math.floor(q * 97) % 6]))));
    }
  }
}
export function awning(k: Kit, w: number, d: number, drop: number, a: string, b: string): void {
  const n = Math.round(w / 0.24);
  for (let i = 0; i < n; i++) {
    const [x0, x1] = [-w / 2 + (i / n) * w, -w / 2 + ((i + 1) / n) * w];
    const c: Ink = { c: i % 2 ? a : b, print: "hatch", bare: true, hem: [1, 1] };
    k.quad([x0, -drop, d], [x1, -drop, d], [x1, 0, 0], [x0, 0, 0], c, 0.24, 1, [1, 0.86]);
    const m = (x0 + x1) / 2;
    k.at([0, 0, d], () => k.card([[x0, -drop], [x1, -drop], [x1, -drop - 0.12], [m, -drop - 0.19], [x0, -drop - 0.12]], 0.012, { c: c.c, print: "hatch" }, { line: 0.008 }));
  }
}
export function parasol(k: Kit, r: number, h: number): void {
  k.bar([0, 0, 0], [0, h, 0], 0.05, ink("#efe3c6"));
  const n = 12;
  for (let i = 0; i < n; i++) {
    const [a, b] = [(i / n) * TAU, ((i + 1) / n) * TAU];
    const c: Ink = { c: i % 2 ? "#c03a26" : "#f2e6c9", print: "hatch", bare: true, hem: [1, 1] };
    const p = (t: number, q: number, y: number): [number, number, number] => [Math.sin(t) * q, y, Math.cos(t) * q];
    k.quad(p(a, r, h - 0.42), p(b, r, h - 0.42), p(b, 0.01, h), p(a, 0.01, h), c, 0.4, 0.8);
    k.quad(p(a, r, h - 0.52), p(b, r, h - 0.52), p(b, r, h - 0.42), p(a, r, h - 0.42), c, 0.4, 0.1, [0.85, 0.95]);
  }
}
export function tyre(k: Kit, r: number): void {
  const n = 18;
  for (const z of [-1, 1]) k.at([0, r, z * 0.07], () => k.card(disc(r, n), 0.02, ink("#2d2a30"), { line: 0.012, lineInk: "#77707a" }));
  for (let i = 0; i < n; i++) { const [a, b] = [disc(r, n)[i], disc(r, n)[(i + 1) % n]]; k.quad([a[0], r + a[1], 0.07], [a[0], r + a[1], -0.07], [b[0], r + b[1], -0.07], [b[0], r + b[1], 0.07], ink("#39343c")); }
  k.at([0, r, 0.082], () => k.card(disc(r * 0.52, n), 0.016, ink("#c8bfae"), { line: 0.01, lineInk: "#2d2a30" }));
}
export function bunting(k: Kit, a: readonly [number, number, number], b: readonly [number, number, number]): void {
  const n = 11; const c = ["#c03a26", "#e0a93c", "#3f7f8f", "#f2e6c9", "#5a9636"];
  const at = (u: number): [number, number, number] => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - 0.32 * 4 * u * (1 - u), a[2] + (b[2] - a[2]) * u];
  for (let i = 0; i < n; i++) { k.bar(at(i / n), at((i + 1) / n), 0.014, { c: "#5a4a3c", bare: true }); const p = at((i + 0.5) / n); k.at(p, () => k.card([[-0.09, 0], [0.09, 0], [0, -0.22]], 0.01, ink(c[i % 5]), { line: 0.008 }), [0.12, 0, 0]); }
}
export function bench(k: Kit): void {
  for (const x of [-0.5, 0.5]) k.at([x, 0, 0], () => k.box(0.06, 0.36, 0.34, ink("#4a3a34")));
  for (let i = 0; i < 3; i++) k.at([0, 0.36, -0.13 + i * 0.13], () => k.box(1.25, 0.04, 0.11, ink("#b27a48", "wood")));
  for (let i = 0; i < 2; i++) k.at([0, 0.5 + i * 0.15, -0.2], () => k.box(1.25, 0.11, 0.03, ink("#b27a48", "wood")));
}
export function sofa(k: Kit, c: string): void {
  k.at([0, 0.08, 0], () => k.box(1.7, 0.3, 0.72, ink(c))); k.at([0, 0.3, -0.3], () => k.box(1.7, 0.55, 0.2, ink(c), { taper: 0.97 }));
  for (const s of [-1, 1]) { k.at([s * 0.85, 0.06, 0.02], () => k.box(0.2, 0.52, 0.74, ink(c))); k.at([s * 0.39, 0.38, 0.06], () => k.box(0.74, 0.13, 0.56, ink(c))); }
  k.at([-0.5, 0.5, -0.08], () => k.box(0.34, 0.34, 0.1, ink("#e0a93c")), [-0.25, 0.2, 0.1]);
}
export { disc, ink };
