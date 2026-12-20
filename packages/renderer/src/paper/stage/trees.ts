// Paper trees: firs of stacked zigzag skirts, honeycomb-ball trees of cut fins, and the bare sticks inside them.
import { hash, rng, TAU, type Pt } from "../../flat/geom";
import { Kit, type Seasonal } from "./kit";

/** A fir `h` metres tall. Every skirt is folded: lit and shaded faces take turns, and its hem is cut in a zigzag. */
export function fir(h: number, seed: number): Kit {
  const k = new Kit();
  const r = rng(seed);
  const n = 5;
  const folds = 9;
  k.box(h * 0.06, h * 0.22, h * 0.06, { c: "#4a2c1a", print: "hatch" });
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1);
    const [y0, y1] = [h * (0.14 + 0.6 * u), h * (0.46 + 0.54 * u)];
    const [R, top] = [h * 0.31 * (1 - 0.72 * u), h * 0.085 * (1 - u)];
    const turn = r() * TAU;
    const dip = h * 0.04 * (1 - 0.35 * u);
    for (let j = 0; j < folds; j++) {
      const [a, b] = [turn + (j / folds) * TAU, turn + ((j + 1) / folds) * TAU];
      const mid = (a + b) / 2;
      const p = (t: number, rad: number, y: number): [number, number, number] => [Math.cos(t) * rad, y, Math.sin(t) * rad];
      const hem = R * (0.95 + 0.1 * hash(j, i, seed));
      const shade = 0.86 + 0.2 * hash(i, j, seed);
      const ink = (s: number) => ({ c: s > 1 ? "#f4f4ea" : "#cfd4c6", season: "fir" as Seasonal, print: "hatch" as const, bare: true, hem: [0, 1] as const });
      // two facets a fold: the ridge runs down to the tooth
      k.quad(p(a, top, y1), p(mid, top, y1), p(mid, hem, y0 - dip), p(a, hem * 0.84, y0 + dip * 0.6), ink(1.1), R, y1 - y0, [shade * 0.58, shade * 1.34]);
      k.quad(p(mid, top, y1), p(b, top, y1), p(b, hem * 0.84, y0 + dip * 0.6), p(mid, hem, y0 - dip), ink(0.9), R, y1 - y0, [shade * 0.48, shade * 1.14]);
    }
  }
  return k;
}

/** The sticks: a trunk that forks three times. Always there; in winter they are all there is. */
export function sticks(h: number, seed: number): Kit {
  const k = new Kit();
  const r = rng(seed + 2);
  const ink = { c: "#4b3224", print: "hatch" as const, bare: true };
  const grow = (x: number, y: number, z: number, a: number, lean: number, len: number, t: number, deep: number): void => {
    const [X, Y, Z] = [x + Math.cos(a) * Math.sin(lean) * len, y + Math.cos(lean) * len, z + Math.sin(a) * Math.sin(lean) * len];
    k.bar([x, y, z], [X, Y, Z], t, ink, t * 0.6);
    if (deep > 0) for (let i = 0; i < 3; i++) grow(X, Y, Z, a + (i / 3) * TAU + r() * 0.9, Math.min(1.1, lean * 0.6 + 0.22 + r() * 0.3), len * (0.5 + r() * 0.14), t * 0.58, deep - 1);
  };
  grow(0, 0, 0, r() * TAU, 0.05, h * 0.42, h * 0.048, 3);
  return k;
}

/** The crown: a few leafy half discs round the trunk, like a paper honeycomb ball half opened. Each takes the light its own way. */
export function crown(h: number, kind: 0 | 1 | 2, seed: number): Kit {
  const k = new Kit();
  const fins = 6;
  const [R, H, y0] = [h * 0.33, h * 0.7, h * 0.29];
  const season = (["leaf0", "leaf1", "leaf2"] as const)[kind];
  for (let i = 0; i < fins; i++) {
    const n = 40;
    const own = 0.94 + 0.12 * hash(i, seed);
    const edge = Array.from({ length: n + 1 }, (_, j): Pt => {
      const a = -Math.PI / 2 + (j / n) * Math.PI;
      const bump = 1 + 0.05 * Math.abs(Math.sin(j * 0.62 + i + seed)) + 0.035 * (hash(j, i, seed) - 0.5);
      const x = Math.abs(Math.cos(a)) ** 0.72;
      return [x * R * own * bump + 0.004, y0 + H / 2 + (Math.sin(a) * H * bump) / 2];
    });
    k.at([0, 0, 0], () => {
      const tone = 0.86 + 0.24 * hash(i, 5, seed);
      for (let j = 0; j < n; j++) {
        const [a, b] = [edge[j], edge[j + 1]];
        const s = (v: number) => tone * (0.74 + 0.4 * v);
        k.leaf([[0.004, a[1]], a, b, [0.004, b[1]]], { c: "#ffffff", season, print: "leafy", bare: true }, i * 1.7, [s(j / n), s((j + 1) / n)]);
      }
      k.contour([...edge].reverse(), h * 0.011, "#4c5442", 0.004, false, false, season);
      k.contour([...edge].reverse(), h * 0.011, "#4c5442", -0.004, true, false, season);
    }, [0, (i / fins) * TAU + 0.25 * hash(i, 3, seed), 0]);
  }
  return k;
}

/** A stump left in the grass: pale top with rings. */
export function stump(s: number): Kit {
  const k = new Kit();
  const n = 12;
  const p = (i: number, R: number): Pt => [Math.cos((i / n) * TAU) * R, Math.sin((i / n) * TAU) * R];
  for (let i = 0; i < n; i++) {
    const [a, b, c, d] = [p(i, s * 1.12), p(i + 1, s * 1.12), p(i + 1, s), p(i, s)];
    k.quad([b[0], 0, b[1]], [a[0], 0, a[1]], [d[0], s * 1.05, d[1]], [c[0], s * 1.05, c[1]], { c: "#6e4526", print: "hatch", bare: true });
  }
  k.sheet(Array.from({ length: n }, (_, i) => p(i, s)), s * 1.06, { c: "#e0bd86", print: "wood", bare: true }, null);
  return k;
}
