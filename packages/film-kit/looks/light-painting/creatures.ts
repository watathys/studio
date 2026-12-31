// Animals of light, built the way you would build any other: a line for the spine, a radius along it, and wings or fins of loose threads.
import * as THREE from 'three';
import { lerp } from '../core/util';
import { along, minus, plus, size, spine, tube, unit, type Frame } from './skins';
import { weave, type Form, type Hue, type Skin, type V3 } from './weave';

const none: Skin = () => [0, 0, 0];
/** where on a frame: `a` to its side, `b` up, `c` forward */
const on = (f: Frame, a: number, b: number, c = 0): V3 => plus(plus(plus(f.p, f.side, a), f.up, b), f.t, c);

export interface Swimmer extends THREE.Group { /** put its nose at way(d) and its body on the way behind that; d in metres, `beat` moves the tail */ swim(way: (d: number) => V3, d: number, beat?: number): void; /** a point of its skin (u round, v 0 nose to 1 tail) when its nose is at d: for drops that fall off it */ skin(way: (d: number) => V3, d: number, u: number, v: number): V3; forms: Form[] }
const WHALE = along([[0, 0.012], [0.05, 0.05], [0.16, 0.088], [0.32, 0.105], [0.5, 0.09], [0.7, 0.05], [0.88, 0.021], [1, 0.014]]);
/** a humpback of `long` metres (12 is real) */
export function whale(long = 12, o: { hue?: Hue; tip?: Hue } = {}): Swimmer {
  const g = new THREE.Group() as Swimmer, w = { hue: o.hue ?? 'gold', tip: o.tip ?? 'cream' } as const, k = long / 12;
  const body = weave(none, { ...w, along: 620, round: 46, bits: 40, width: 0.011 * k, fill: [0.05, 0.6 * k], stray: 0.03 * k, ragged: 0.6, flow: 0.4, dark: 0.93 }), belly = weave(none, { hue: 'cream', tip: 'white', along: 40, bits: 26, width: 0.014 * k, open: true, stray: 0.01, ragged: 0.2, solid: false, bright: 0.8 });
  const flukes = [-1, 1].map(() => weave(none, { ...w, along: 170, round: 44, bits: 20, width: 0.010 * k, stray: 0.03 * k, ragged: 0.5, dark: 0.7, open: true, fill: [0.05, 0.25 * k] })), fins = [-1, 1].map(() => weave(none, { ...w, along: 110, round: 26, bits: 18, width: 0.010 * k, stray: 0.03 * k, ragged: 0.5, dark: 0.8, open: true, fill: [0.05, 0.2 * k] })), eye = weave(none, { hue: 'white', along: 8, bits: 6, width: 0.03 * k, solid: false, bright: 2 });
  g.forms = [body, belly, ...flukes, ...fins, eye]; g.add(...g.forms);
  const line = (way: (d: number) => V3, d: number) => { const pts = Array.from({ length: 9 }, (_, i) => way(d - (i / 8) * long)), h = minus(pts[0], pts[8]), flat = Math.hypot(h[0], h[2]); return spine(pts, { side: flat > 0.01 ? unit([h[2], 0, -h[0]]) : [0, 0, -1], n: 22 }); };
  const skinOf = (at: (v: number) => Frame): Skin => (u, v) => { const f = at(v), a = u * 6.2832, r = WHALE(v) * long, y = Math.sin(a), jaw = v < 0.16 ? 1 - v / 0.16 : 0, ridge = v > 0.62 && v < 0.7 ? Math.max(0, y) ** 8 * 0.035 * long * Math.sin(((v - 0.62) / 0.08) * Math.PI) : 0; return on(f, Math.cos(a) * r * (1 + 0.25 * jaw), y * r * (y < 0 && v < 0.5 ? 1.12 : 1) + ridge); };
  g.skin = (way, d, u, v) => skinOf(line(way, d))(u, v);
  g.swim = (way, d, beat = 0) => {
    const at = line(way, d), skin = skinOf(at), tail = at(1), up = 0.35 * Math.sin(beat), hip = at(0.3); body.shape(skin); belly.shape((u, v) => skin(0.55 + u * 0.4, 0.06 + v * 0.46));
    // `t` of the frame points from nose to tail
    flukes.forEach((f, i) => { const x = i ? 1 : -1; f.shape((u, v) => { const s = v * 0.23 * long, lead = 0.10 * v ** 1.5 * long - 0.012 * long, back = (0.075 + 0.09 * v ** 1.2 - 0.045 * Math.exp(-v * 8)) * long * (1 - v ** 7 * 0.35); return on(tail, x * s, up * s * 0.5 + Math.sin(v * 2.2) * 0.02 * long * (1 + up), lerp(lead, Math.max(lead, back), u)); }); });
    fins.forEach((f, i) => { const x = i ? 1 : -1, r = WHALE(0.3) * long; f.shape((u, v) => { const s = v * 0.29 * long, c = 0.052 * long * (1 - v ** 3) * (0.75 + 0.35 * Math.sin(v * 3)); return on(hip, x * (r * 0.86 + s * (0.72 - 0.2 * Math.sin(beat * 0.5))), -r * 0.35 - s * (0.42 + 0.3 * Math.sin(beat * 0.5)), s * 0.62 + (u - 0.5) * c * 2); }); });
    eye.shape((u, v) => { const p = skin(0.04, 0.115), a = u * 6.28; return [p[0], p[1] + Math.sin(a) * 0.05 * k * v, p[2] + Math.cos(a) * 0.06 * k * v]; });
  };
  return g;
}
export interface Flyer extends THREE.Group { /** where its breast is and the way it flies to (any length); `flap` in radians, grows with time */ fly(at: V3, to: V3, flap: number, o?: { glide?: number; bank?: number }): void; forms: Form[] }
/** a bird with `span` metres from tip to tip: 0.3 a sparrow, 1.6 a gull, 2.4 a crane (long legs and neck) */
export function bird(span = 1.2, o: { hue?: Hue; tip?: Hue; crane?: boolean } = {}): Flyer {
  const g = new THREE.Group() as Flyer, w = { hue: o.hue ?? 'gold', tip: o.tip ?? 'cream', width: Math.max(0.0016, 0.0032 * span) } as const, b = span * 0.5;
  const body = weave(none, { ...w, along: 110, round: 14, bits: 18, stray: span * 0.004, fill: [0.12, 0.05 * span] }), wings = [-1, 1].map(() => weave(none, { ...w, along: 44, round: 0, bits: 18, stray: span * 0.005, ragged: 0.2, solid: false, open: true })), quills = [-1, 1].map(() => weave(none, { ...w, along: 210, bits: 9, stray: span * 0.004, ragged: 0, solid: false, bright: 0.85, open: true })), tail = weave(none, { ...w, along: 70, bits: 10, stray: span * 0.005, solid: false, open: true });
  const legs = o.crane ? [weave(none, { ...w, along: 10, bits: 10, stray: 0.002, solid: false })] : []; g.forms = [body, ...wings, ...quills, tail, ...legs]; g.add(...g.forms);
  g.fly = (at, to, flap, p = {}) => {
    const t = unit(to), side0 = unit([-t[2], 0, t[0]]), up0: V3 = [side0[1] * t[2] - side0[2] * t[1], side0[2] * t[0] - side0[0] * t[2], side0[0] * t[1] - side0[1] * t[0]], c = Math.cos(p.bank ?? 0), s = Math.sin(p.bank ?? 0), side = plus([side0[0] * c, side0[1] * c, side0[2] * c], up0, s), up = plus([up0[0] * c, up0[1] * c, up0[2] * c], side0, -s), hub: Frame = { p: plus(at, up, -0.06 * span * Math.sin(flap - 0.6)), t, side, up }, neck = o.crane ? 0.34 : 0.1;
    body.shape(tube([on(hub, 0, 0.012 * span, (0.12 + neck) * span), on(hub, 0, 0.02 * span, (0.06 + neck * 0.8) * span), on(hub, 0, 0, 0.08 * span), on(hub, 0, -0.01 * span, -0.06 * span), on(hub, 0, 0, -0.17 * span)], along(o.crane ? [[0, 0.002], [0.12, 0.018 * span], [0.24, 0.014 * span], [0.5, 0.022 * span], [0.72, 0.06 * span], [1, 0.012 * span]] : [[0, 0.002], [0.1, 0.006 * span], [0.2, 0.036 * span], [0.36, 0.034 * span], [0.6, 0.06 * span], [1, 0.012 * span]]), { side }));
    const beat = (1 - (p.glide ?? 0)) * Math.sin(flap), late = (1 - (p.glide ?? 0)) * Math.sin(flap - 1.0);
    // a wing: the arm lifts first, the hand follows, the feathers trail behind
    ([-1, 1] as const).forEach((x, i) => {
      const arm = (v: number): Frame => { const a = 0.12 + 0.75 * beat, h = -0.1 + 0.85 * late, in_ = Math.min(v, 0.45), out = Math.max(0, v - 0.45), y = (in_ * Math.sin(a) + out * Math.sin(a * 0.5 + h)) * b, z = (in_ * 0.12 - out * (0.3 + 0.25 * Math.max(0, -late))) * b, r = (in_ * Math.cos(a) + out * Math.cos(a * 0.5 + h)) * b; return { ...hub, p: on(hub, x * (r + 0.03 * span), y + 0.02 * span, z + 0.05 * span) }; };
      wings[i].shape((u, v) => plus(arm(v).p, t, -u * 0.05 * span * (1 - v * 0.6)));
      quills[i].shape((u, v) => { const f = arm(0.04 + u * 0.96), long = (0.12 + 0.1 * u + 0.1 * u ** 6) * span, fan = 0.15 + 0.95 * u ** 2.4; return on({ ...f, t, side, up }, x * Math.sin(fan) * long * v, -0.03 * span * v * v * (1 + late), -Math.cos(fan) * long * v); });
    });
    tail.shape((u, v) => on(hub, (u - 0.5) * 0.16 * span * v, 0.01 * span * v, -0.14 * span - v * (0.13 - 0.05 * Math.abs(u - 0.5)) * span)); legs[0]?.shape((u, v) => on(hub, (u < 0.5 ? -1 : 1) * 0.02 * span, -0.03 * span * (1 - v), (-0.12 - v * 0.3) * span));
  };
  return g;
}
/** a dog, a fox or a cat that stands or walks: `high` metres at the shoulder */
export interface Walker extends THREE.Group { pose(p: { at?: V3; turn?: number; walk?: number; head?: number; tail?: number }, t?: number): void; forms: Form[] }
export function dog(high = 0.5, o: { hue?: Hue; tip?: Hue; bushy?: boolean; ears?: 'up' | 'down' } = {}): Walker {
  const g = new THREE.Group() as Walker, w = { hue: o.hue ?? 'gold', tip: o.tip ?? 'cream', width: 0.0024, stray: 0.006 } as const, body = weave(none, { ...w, fill: [0.07, 0.07], along: 200, round: 12, bits: 24, ragged: 0.6 }), head = weave(none, { ...w, fill: [0.12, 0.04], along: 110, round: 6, bits: 14 }), legs = [0, 1, 2, 3].map(() => weave(none, { ...w, along: 20, bits: 12, stray: 0.003 })), tail = weave(none, { ...w, along: o.bushy ? 60 : 24, bits: 14, stray: o.bushy ? 0.02 : 0.006, solid: false }), ears = weave(none, { ...w, along: 40, bits: 6, stray: 0.002, solid: false }), eyes = weave(none, { hue: 'white', along: 8, bits: 4, width: 0.008, bright: 2, solid: false });
  g.forms = [body, head, ...legs, tail, ears, eyes]; g.add(...g.forms); const h = high;
  g.pose = (p, t = 0) => {
    if (p.at) g.position.set(...p.at); g.rotation.y = p.turn ?? 0; const step = (p.walk ?? 0) / (h * 1.7), on1 = p.walk === undefined ? 0 : 1, nod = p.head ?? 0, y = h * (1 + 0.02 * on1 * Math.sin(step * 12.56)), nose: V3 = [0, y + h * (0.32 + nod * 0.4), h * 1.12], skull: V3 = [0, y + h * (0.42 + nod * 0.3), h * 0.84];
    // it looks along z
    body.shape(tube([[0, y + h * 0.3, h * 0.78], [0, y + h * 0.05, h * 0.55], [0, y - h * 0.12, h * 0.25], [0, y - h * 0.06, -h * 0.3], [0, y - h * 0.08, -h * 0.55]], along([[0, h * 0.13], [0.25, h * 0.19], [0.45, h * 0.24], [0.75, h * 0.17], [0.92, h * 0.17], [1, h * 0.05]]), { side: [1, 0, 0] })); head.shape(tube([plus(skull, [0, 0, -h * 0.16]), skull, [0, (skull[1] + nose[1]) / 2 - h * 0.02, h * 1.0], nose], along([[0, h * 0.06], [0.35, h * 0.155], [0.65, h * 0.085], [0.95, h * 0.05], [1, h * 0.02]]), { side: [1, 0, 0] }));
    legs.forEach((l, i) => { const x = (i % 2 ? 1 : -1) * h * 0.13, z = i < 2 ? h * 0.42 : -h * 0.48, q = step * 6.28 + (i === 0 || i === 3 ? 0 : Math.PI), s = on1 * Math.sin(q) * h * 0.26, up = on1 * Math.max(0, Math.cos(q)) * h * 0.12; l.shape(tube([[x, y - h * 0.1, z], [x, h * 0.45 + up * 0.5, z + s * 0.4 + (i < 2 ? 0.02 : -0.06) * h], [x, h * 0.05 + up, z + s], [x, h * 0.03 + up, z + s + h * 0.09]], along([[0, h * 0.1], [0.4, h * 0.06], [1, h * 0.03]]), { side: [1, 0, 0] })); });
    const wag = (p.tail ?? 0.5) * Math.sin(t * 9); tail.shape(tube([[0, y, -h * 0.52], [wag * h * 0.1, y + h * 0.2, -h * 0.78], [wag * h * 0.3, y + h * 0.5, -h * 0.86]], (v) => h * (o.bushy ? 0.02 + 0.1 * Math.sin(v * 2.8) : 0.03 * (1 - v * 0.7)))); const e = skull;
    ears.shape((u, v) => { const x = u < 0.5 ? -1 : 1, s = (u * 2) % 1 - 0.5; return o.ears === 'down' ? [x * (h * 0.13 + v * h * 0.05), e[1] + h * 0.1 - v * h * 0.22, e[2] - h * 0.02 + s * h * 0.12] : [x * (h * 0.1 + v * h * 0.02) + s * h * 0.09 * (1 - v), e[1] + h * 0.1 + v * h * 0.2, e[2] - h * 0.04]; }); eyes.shape((u, v) => [(u < 0.5 ? -1 : 1) * h * 0.075, e[1] + h * 0.045 + (v - 0.5) * h * 0.04, e[2] + h * 0.125]);
  };
  g.pose({}); return g;
}
export { size };
