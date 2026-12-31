// The world: water, land, grass, sky and weather, nearly dark until a lamp comes near.
import { lerp, noise1 } from '../core/util';
import type { Night } from './light';
import { chance, HUE, light, loose, sheet, type Form, type Hue, type V3 } from './weave';

/** how high the swell is at (x, z): what floats, goes up and down with it. Rings are not counted. */
export const swell = (x: number, z: number, t: number, sea = 1): number => sea * (0.34 * Math.sin(x * 0.21 + z * 0.33 + t * 0.9) + 0.22 * Math.sin(x * -0.37 + z * 0.29 + t * 1.23 + 1.3) + 0.11 * Math.sin(x * 0.83 + z * 0.61 + t * 1.9 + 0.4) + 0.06 * Math.sin(x * -1.31 + z * 1.17 + t * 2.6 + 2));

/** The sea: thousands of threads that lie on the waves, from z = near (behind the lens) to far away. Its height is 0. */
export function water(o: { near?: number; far?: number; half?: number; rows?: number; hue?: Hue; lit?: number } = {}): Form {
  const { near = 14, far = -150, half = 22, rows = 520, hue = 'teal', lit = 0.3 } = o, zAt = (f: number) => near + (far - near) * f ** 2.1, wideAt = (z: number) => half + (near - z) * 0.62, threads = [];
  const bend = (x: number, z: number): V3 => [x + 0.5 * Math.sin(z * 0.31 + x * 0.12) + 0.25 * Math.sin(z * 0.83 - x * 0.2), 0, z + 0.45 * Math.sin(x * 0.27 + z * 0.1) + 0.2 * Math.sin(x * 0.9 + z * 0.3)];
  for (let i = 0; i < rows; i++) { const z = zAt((i + 0.6 * chance()) / rows), b = 0.25 + 1.2 * chance() ** 3 + (i % 9 === 0 ? 0.8 : 0), n = 150, w = wideAt(z); threads.push({ pts: Array.from({ length: n + 1 }, (_, j) => bend(((j / n) * 2 - 1) * w, z)), hue: light(chance() < 0.16 ? 'mint' : hue), bright: b, width: 0.0085 + 0.0008 * (near - z) }); }
  for (let i = 0; i < rows * 0.6; i++) { const x = ((i + 0.6 * chance()) / (rows * 0.6)) * 2 - 1, b = 0.2 + 1.1 * chance() ** 3, n = 150; threads.push({ pts: Array.from({ length: n + 1 }, (_, j) => { const z = zAt(j / n); return bend(x * wideAt(z), z); }), hue: light(chance() < 0.2 ? 'mint' : hue), bright: b * 0.34, width: 0.009 }); }
  return sheet(threads, { lit, flow: 0.45, dark: 0.93 }, { skin: (u, v) => { const z = zAt(v); return [(u * 2 - 1) * wideAt(z), 0, z]; }, u: 70, v: 90 }, true);
}
/** Land: `high(x, z)` is its height. Threads follow the ground. */
export function land(high: (x: number, z: number) => number = () => 0, o: { near?: number; far?: number; half?: number; rows?: number; hue?: Hue; lit?: number } = {}): Form {
  const { near = 6, far = -60, half = 14, rows = 260, hue = 'teal', lit = 0.1 } = o, zAt = (f: number) => near + (far - near) * f ** 1.7, wideAt = (z: number) => half + (near - z) * 0.5, threads = [], on = (x: number, z: number): V3 => [x, high(x, z), z];
  for (let i = 0; i < rows; i++) { const z0 = zAt((i + chance()) / rows), n = 90, w = wideAt(z0), ph = chance() * 9; threads.push({ pts: Array.from({ length: n + 1 }, (_, j) => { const x = ((j / n) * 2 - 1) * w; return on(x, z0 + 0.35 * noise1(x * 0.35 + ph, i)); }), hue: light(hue), bright: 0.2 + chance() ** 3, width: 0.006 + 0.0006 * (near - z0) }); }
  return sheet(threads, { lit, flow: 0.15, dark: 0.96 }, { skin: (u, v) => { const z = zAt(v), p = on((u * 2 - 1) * wideAt(z), z); return [p[0], p[1] - 0.015, p[2]]; }, u: 60, v: 50 });
}
/** Grass or reeds: `n` blades in the box x0..x1, z0..z1, that lean in the wind. */
export function grass(n: number, box: readonly [number, number, number, number], o: { high?: number; hue?: Hue; lit?: number; ground?: (x: number, z: number) => number; heads?: Hue } = {}): Form {
  const { high = 0.4, hue = 'teal', lit = 0.08, ground = () => 0, heads } = o, threads = [];
  for (let i = 0; i < n; i++) { const x = lerp(box[0], box[1], chance()), z = lerp(box[2], box[3], chance()), h = high * (0.5 + 0.8 * chance()), lx = (chance() - 0.5) * h * 0.7, lz = (chance() - 0.5) * h * 0.5, y = ground(x, z), at = (k: number): V3 => [x + lx * k * k, y + h * k, z + lz * k * k]; threads.push({ pts: [at(0), at(0.35), at(0.7), at(1)], hue: light(hue), bright: 0.2 + 1.3 * chance() ** 2, width: 0.0055 }); if (heads && chance() < 0.3) threads.push({ pts: [at(0.93), at(1.06)], hue: light(heads), bright: 1.6 * chance(), width: 0.012 }); }
  return sheet(threads, { lit, sway: high * 0.3, flow: 0.1 });
}
/** The stars, left to turn all night: arcs round the pole at (az, up), radians (az 0 is straight ahead, up 0 the horizon) */
export function starTrails(o: { n?: number; long?: number; az?: number; up?: number; bright?: number; hue?: Hue } = {}): Form {
  const { n = 340, long = 0.5, az = 0.12, up = 0.62, bright = 0.5, hue = 'blue' } = o, R = 420, threads = [], pole: V3 = [Math.sin(az) * Math.cos(up), Math.sin(up), -Math.cos(az) * Math.cos(up)], side: V3 = [Math.cos(az), 0, Math.sin(az)], top: V3 = [-Math.sin(az) * Math.sin(up), Math.cos(up), Math.cos(az) * Math.sin(up)];
  for (let i = 0; i < n; i++) { const r = 0.05 + 1.25 * ((i + chance()) / n) ** 0.8, a = chance() * 6.283, l = long * (0.7 + 0.5 * chance()), c = Math.cos(r), s = Math.sin(r); threads.push({ pts: Array.from({ length: 25 }, (_, j) => { const q = a + (j / 24) * l; return [0, 1, 2].map((x) => R * (pole[x] * c + (side[x] * Math.cos(q) + top[x] * Math.sin(q)) * s)) as unknown as V3; }), hue: chance() < 0.25 ? HUE.cream : chance() < 0.4 ? HUE.white : light(hue), bright: bright * (0.15 + 1.6 * chance() ** 4), width: 0.42 }); }
  return sheet(threads, { flow: 0.05 });
}
/** Hills or mountains far away, in rows: only their upper lines catch light. */
export function ridges(rows: number, o: { z?: number; high?: number; hue?: Hue; bright?: number; base?: number } = {}): Form {
  const { z = -90, high = 18, hue = 'teal', bright = 0.3, base = 0 } = o, threads = [], top = (x: number, i: number) => base + high * (0.35 + 0.65 * i / Math.max(1, rows - 1)) * (0.55 + 0.45 * noise1(x * 0.022 + i * 7, i) + 0.12 * noise1(x * 0.11, i + 9));
  for (let i = rows - 1; i >= 0; i--) for (let q = 0; q < 16; q++) threads.push({ pts: Array.from({ length: 91 }, (_, j) => { const x = (j / 90 - 0.5) * 190; return [x, Math.max(base - 1, top(x, i) - q * q * 0.045 - q * 0.12 * (1 + noise1(x * 0.07 + q, 3))), z - i * 14] as V3; }), hue: light(hue), bright: bright * (q ? 0.32 * Math.exp(-q * 0.18) : 1.5), width: 0.16 });
  return sheet(threads, { flow: 0.1, dark: 0.97 }, { skin: (u, v) => { const x = (u - 0.5) * 190; return [x, lerp(base - 3, top(x, 0) - 0.3, v), z]; }, u: 90, v: 2 });
}
/** Light that falls: `born(i, t)` says where drop i starts, if it was let go at time t (or null: not yet). `down` 9.8 falls, 0.3 floats like snow, -0.5 rises like sparks. */
export function falling(n: number, o: { life?: number; hue?: Hue; tip?: Hue; width?: number; down?: number; bright?: number; streak?: number } = {}): { form: Form; live(t: number, born: (i: number, t: number) => V3 | null, floor?: number): void } {
  const { life = 1.2, down = 6, bright = 1, streak = 0.06 } = o, form = loose(n, { hue: o.hue ?? 'gold', tip: o.tip ?? 'cream', width: o.width ?? 0.008 }), seeds = Array.from({ length: n }, () => [chance(), chance(), chance(), chance()]);
  return { form, live(t, born, floor = -99) { seeds.forEach(([a, b, c, d], i) => { const long = life * (0.5 + 0.7 * b), age = (((t / long + a) % 1) + 1) % 1 * long, p = born(i, t - age); if (!p) { form.bit(i, [0, -99, 0], [0, -99, 0], 0); return; } const at = (q: number): V3 => [p[0] + (c - 0.5) * 0.5 * q + (down < 1 ? 0.25 * Math.sin(q * 1.7 + a * 9) : 0), p[1] - 0.5 * down * q * q * (down > 1 ? 1 : 0) - (down > 1 ? 0 : down * q), p[2] + (d - 0.5) * 0.5 * q], y = at(age); form.bit(i, y, at(age - streak * (down < 1 ? 0.5 : 1)), y[1] < floor ? 0 : bright * (0.4 + b) * Math.min(1, age * 14) * (1 - age / long) ** 0.7); }); } };
}
/** Something falls into the water, or bursts: threads thrown up from `at` at time t0. Uneven, as real water is. */
export function splash(n = 900, o: { power?: number; wide?: number; hue?: Hue; tip?: Hue; width?: number } = {}): { form: Form; live(t: number, t0: number, at: V3): void } {
  const { power = 9, wide = 1.6 } = o, form = loose(n, { hue: o.hue ?? 'gold', tip: o.tip ?? 'cream', width: o.width ?? 0.012 }), seeds = Array.from({ length: n }, () => { const a = chance() * 6.283, jet = 0.45 + 0.55 * Math.abs(Math.sin(a * 2.5 + 1)) * (0.5 + 0.5 * Math.sin(a * 7)), v = power * (0.25 + 0.75 * chance() ** 1.4) * jet, out = 0.16 + 0.34 * chance(); return [Math.cos(a), Math.sin(a), v * Math.cos(out), v * Math.sin(out), chance() * 0.35, chance()]; });
  return { form, live(t, t0, at) { seeds.forEach(([x, z, up, out, late, b], i) => { const q = t - t0 - late * 0.5, p = (e: number): V3 => [at[0] + x * (wide + out * e), at[1] + up * e - 4.9 * e * e, at[2] + z * (wide + out * e) * 0.8], y = p(q); form.bit(i, y, p(q - 0.05), q < 0.05 || y[1] < at[1] - 0.2 ? 0 : (0.35 + 1.5 * b * b) * Math.max(0, 1 - q / 2.6)); }); } };
}
/** What a moving light leaves on the film: the last `seconds` of the way `path(t)`. For birds, cars, a hand with a torch, a comet. */
export function trail(seconds: number, o: { hue?: Hue; tip?: Hue; width?: number; bright?: number; strands?: number; bits?: number; spread?: number } = {}): { form: Form; live(t: number, path: (t: number) => V3 | null): void } {
  const { strands = 12, bits = 40, spread = 0.03, bright = 1.4 } = o, form = loose(strands * bits, { hue: o.hue ?? 'gold', tip: o.tip ?? 'cream', width: o.width ?? 0.007 }), ph = Array.from({ length: strands }, () => [chance() * 6.3, chance() * 6.3, 0.4 + 0.6 * chance()]);
  return { form, live(t, path) { ph.forEach(([a, b, l], s) => { const at = (j: number): V3 | null => { const q = (j / bits) * seconds * l, p = path(t - q), e = spread * (0.2 + (j / bits) * 1.6); return p && [p[0] + e * Math.sin(a + (t - q) * 3), p[1] + e * Math.sin(b + (t - q) * 3.7), p[2] + e * Math.sin(a * 2 + (t - q) * 2.9)]; }; let p = at(0); for (let j = 0; j < bits; j++) { const q = at(j + 1); if (p && q) form.bit(s * bits + j, p, q, bright * (1 - j / bits) ** 1.6); else form.bit(s * bits + j, [0, -99, 0], [0, -99, 0], 0); p = q; } }); } };
}
/** a lamp that breathes a little, as a flame does */
export const flame = (night: Night, n: number, at: V3, power: number, t: number, hue: Hue = 'gold', soft = 0.25): void => night.lamp(n, at, power * (1 + 0.1 * noise1(t * 7, n) + 0.05 * noise1(t * 17, n + 5)), hue, soft);
