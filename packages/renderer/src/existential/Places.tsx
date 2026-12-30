// Where existential happens. The spotlight room, dusk field, night street and chart wall are ported from Thys's
// template (Sets.tsx, Atmos.tsx, Chart.tsx); the rooms are the shared flat sets, darkened, with their lamps lit.
// Every gradient and filter id carries the instance's own id: two shots can be on screen at once.
import React, { memo, useId } from "react";
import { BLEED, FRAME } from "../flat/camera";
import { paint, tone } from "../flat/color";
import { hash, svgPath, type Pt } from "../flat/geom";
import type { Light } from "../flat/plan";
import type { FlatSet } from "../flat/sets";
import type { Shape } from "../flat/shapes";
import { C, LAMP, PALETTE, TONES } from "./theme";

const [L, R, T, B] = [-BLEED, FRAME.w + BLEED, -BLEED, FRAME.h + BLEED]; // painted well past the frame, for slides and rolls
const W = R - L;
const useKey = (): string => useId().replace(/:/g, "");
const dark = (l: Light): boolean => l === "dusk" || l === "night";

export const Shapes = memo(function Shapes({ shapes, light, k = 1 }: { shapes: readonly Shape[]; light: Light; /** how much of the dark of the room falls on them */ k?: number }) {
  const t = TONES[light];
  return <>{shapes.map((s, i) => <path key={i} d={svgPath(s.p)} fill={s.lit ? paint(PALETTE, s.c) : tone(paint(PALETTE, s.c), t, k)} />)}</>;
});

export function Stops({ of }: { of: readonly (readonly [number, string, number?])[] }) {
  return <>{of.map(([o, c, a], i) => <stop key={i} offset={o} stopColor={c} stopOpacity={a ?? 1} />)}</>;
}

/** Lamps as light: a glow, a cone falling from anything that hangs, and a pool on the floor. */
export const LampLight = memo(function LampLight({ set, light }: { set: FlatSet; light: Light }) {
  const id = useKey();
  const c = `rgb(${light === "night" ? LAMP.dusk : LAMP[light]})`;
  return (
    <g style={{ mixBlendMode: "screen" }}>
      <defs>
        <radialGradient id={`${id}g`}><Stops of={[[0, c, 0.62], [0.35, c, 0.24], [1, c, 0]]} /></radialGradient>
        <linearGradient id={`${id}c`} x1="0" y1="0" x2="0" y2="1"><Stops of={[[0, c, 0.34], [1, c, 0.02]]} /></linearGradient>
        <filter id={`${id}b`} x="-50%" y="-20%" width="200%" height="140%"><feGaussianBlur stdDeviation="20" /></filter>
      </defs>
      {set.lamps.map((l, i) => (
        <g key={i}>
          <circle cx={l.x} cy={l.y} r={l.r * 0.95} fill={`url(#${id}g)`} />
          {l.y < 420 && <path d={`M${l.x - 50} ${l.y}H${l.x + 50}L${l.x + 270} ${set.feetY + 10}H${l.x - 270}Z`} fill={`url(#${id}c)`} filter={`url(#${id}b)`} />}
          <ellipse cx={l.x} cy={set.feetY + 6} rx={l.r * 0.72} ry={64} fill={`url(#${id}g)`} opacity={0.7} />
        </g>
      ))}
    </g>
  );
});

export const SpotRoom = memo(function SpotRoom({ floorY, light }: { floorY: number; light: Light }) {
  const id = useKey();
  const [top, wall, low, floor] = light === "night" ? ["#05060f", "#12152a", "#1b1f3a", "#090a16"] : light === "golden" ? ["#100806", "#2c1a14", "#3c261c", "#160c09"] : ["#0b060f", "#1f1624", "#2a1f2c", "#120c15"];
  return (
    <g>
      <defs><linearGradient id={`${id}w`} x1="0" y1="0" x2="0" y2="1"><Stops of={[[0, top!], [0.6, wall!], [1, low!]]} /></linearGradient><linearGradient id={`${id}f`} x1="0" y1="0" x2="0" y2="1"><Stops of={[[0, floor!], [1, "#050308"]]} /></linearGradient></defs>
      <rect x={L} y={T} width={W} height={floorY - T} fill={`url(#${id}w)`} />
      <rect x={L} y={floorY} width={W} height={B - floorY} fill={`url(#${id}f)`} />
    </g>
  );
});

/** The one light from above, over whoever is in it. */
export const Cone = memo(function Cone({ x, y, spread, light }: { x: number; y: number; spread: number; light: Light }) {
  const id = useKey();
  const c = `rgb(${LAMP[light]})`;
  return (
    <g style={{ mixBlendMode: "screen" }}>
      <defs>
        <linearGradient id={`${id}c`} x1="0" y1="0" x2="0" y2="1"><Stops of={[[0, c, 0.3], [1, c, 0.1]]} /></linearGradient>
        <radialGradient id={`${id}p`}><Stops of={[[0, c, 0.5], [1, c, 0]]} /></radialGradient>
        <filter id={`${id}b`}><feGaussianBlur stdDeviation="22" /></filter>
      </defs>
      <path d={`M${x - 70} ${T}H${x + 70}L${x + 300 + spread} ${y}H${x - 300 - spread}Z`} fill={`url(#${id}c)`} filter={`url(#${id}b)`} />
      <ellipse cx={x} cy={y} rx={350 + spread} ry={70} fill={`url(#${id}p)`} />
    </g>
  );
});

export const SKY: Readonly<Record<Light, readonly (readonly [number, string])[]>> = {
  day: [[0, "#16202c"], [0.2, "#2c4152"], [0.42, "#648290"], [0.6, "#bda78e"], [0.72, "#e8c49a"]],
  golden: [[0, "#1f171c"], [0.15, "#45302e"], [0.28, "#8f553c"], [0.4, "#d6814f"], [0.56, "#ee9a62"], [0.72, "#f4be8e"]],
  dusk: [[0, "#150f1e"], [0.18, "#33203a"], [0.36, "#723a4c"], [0.52, "#c8644a"], [0.72, "#f0a468"]],
  night: [[0, "#070a16"], [0.25, "#0d1226"], [0.46, "#1a1c38"], [0.62, "#2e2846"], [0.72, "#4a3550"]],
};
export const Sky = memo(function Sky({ light }: { light: Light }) {
  const id = useKey();
  return (
    <g>
      <defs><linearGradient id={`${id}s`} x1="0" y1="0" x2="0" y2="1"><Stops of={SKY[light]} /></linearGradient></defs>
      <rect x={L} y={T} width={W} height={B - T} fill={`url(#${id}s)`} />
      {light === "night" && Array.from({ length: 90 }, (_, i) => <circle key={i} cx={L + hash(i, 1) * W} cy={T + hash(i, 2) * 1300} r={1 + hash(i, 3) * 2.2} fill="#e8ecff" opacity={0.25 + hash(i, 4) * 0.55} />)}
    </g>
  );
});

export const Moon = memo(function Moon({ x, y, r = 66 }: { x: number; y: number; r?: number }) {
  const id = useKey();
  return (
    <g>
      <defs><radialGradient id={`${id}m`}><Stops of={[[0, "#dfe6ff", 0.5], [0.35, "#9fb0e8", 0.18], [1, "#6f80c0", 0]]} /></radialGradient></defs>
      <circle cx={x} cy={y} r={r * 7} fill={`url(#${id}m)`} />
      <circle cx={x} cy={y} r={r} fill="#f1f2fa" />
      <circle cx={x - r * 0.3} cy={y - r * 0.15} r={r * 0.16} fill="#d9dcec" /><circle cx={x + r * 0.28} cy={y + r * 0.3} r={r * 0.11} fill="#dcdfee" />
    </g>
  );
});

/** A white-hot core, a halo, and soft shafts that fall towards the ground. `turn` moves the shafts, degrees. */
export function Sun({ x, y, turn }: { x: number; y: number; turn: number }) {
  const id = useKey();
  return (
    <g>
      <defs>
        <radialGradient id={`${id}r`} cx={x} cy={y} r={1700} gradientUnits="userSpaceOnUse"><Stops of={[[0, "#fff6e8", 1], [0.3, "#ffe2c0", 0.7], [0.75, "#ffd0a0", 0.2], [1, "#ffc890", 0]]} /></radialGradient>
        <radialGradient id={`${id}h`}><Stops of={[[0, "#ffffff", 1], [0.22, "#fff8ec", 0.95], [0.45, "#ffe6c4", 0.55], [0.72, "#ffcf9a", 0.2], [1, "#ffbc84", 0]]} /></radialGradient>
        <filter id={`${id}b`} x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="10" /></filter>
      </defs>
      <g filter={`url(#${id}b)`} transform={`rotate(${turn} ${x} ${y})`}>
        {Array.from({ length: 16 }, (_, i) => {
          const a = (i / 16) * Math.PI * 2 + hash(i, 5) * 0.25;
          const w = 0.05 + hash(i, 6) * 0.09;
          const at = (q: number) => `${x + 1700 * Math.cos(q)} ${y + 1700 * Math.sin(q)}`;
          return <path key={i} d={`M${x} ${y}L${at(a - w)}L${at(a + w)}Z`} fill={`url(#${id}r)`} opacity={(0.16 + hash(i, 7) * 0.2) * (0.3 + 0.7 * Math.max(0, Math.sin(a)))} />;
        })}
      </g>
      <circle cx={x} cy={y} r={300} fill={`url(#${id}h)`} />
      <circle cx={x} cy={y} r={56} fill="#fffdf8" />
    </g>
  );
}

const HILLS: Readonly<Record<Light, readonly [string, string, string]>> = { day: ["#8a8478", "#6c6a5e", "#66783e"], golden: ["#a8735e", "#6c4b3e", "#5b6a36"], dusk: ["#7c4650", "#4e3038", "#3e4a2c"], night: ["#2a2844", "#1e1e36", "#1a2432"] };
const GRASS: Readonly<Record<Light, readonly [string, string, string]>> = { day: ["#a6b464", "#62763a", "#2a3018"], golden: ["#a2ad58", "#687a37", "#2e2e16"], dusk: ["#8a7c48", "#48502c", "#1c1c14"], night: ["#2c3c48", "#18232e", "#080c14"] };
export const Hills = memo(function Hills({ y: g, light }: { y: number; light: Light }) {
  const [a, b, c] = HILLS[light];
  const wave = (d: string, fill: string, o = 1) => <path d={`${d}L${R} ${g + 4}H${L}Z`} fill={fill} opacity={o} />;
  return (
    <g>
      {wave(`M${L} ${g - 130}C0 ${g - 190} 420 ${g - 110} 760 ${g - 150}S1200 ${g - 180} ${R} ${g - 140}`, a, 0.4)}
      {wave(`M${L} ${g - 100}C60 ${g - 150} 470 ${g - 200} 720 ${g - 178}S1180 ${g - 100} ${R} ${g - 120}`, b)}
      {wave(`M${L} ${g - 20}C200 ${g - 40} 420 ${g - 72} 620 ${g - 52}S1100 ${g - 30} ${R} ${g - 46}`, c)}
    </g>
  );
});
export const Field = memo(function Field({ y: g, light, sunX }: { y: number; light: Light; sunX: number }) {
  const id = useKey();
  const [a, b, c] = GRASS[light];
  return (
    <g>
      <defs>
        <linearGradient id={`${id}g`} x1="0" y1="0" x2="0" y2="1"><Stops of={[[0, a], [0.2, b], [1, c]]} /></linearGradient>
        <radialGradient id={`${id}p`} cx="0.5" cy="0" r="0.7"><Stops of={[[0, light === "night" ? "#b8c6ff" : "#ffd59a", light === "night" ? 0.16 : 0.36], [1, "#ffd59a", 0]]} /></radialGradient>
      </defs>
      <rect x={L} y={g} width={W} height={B - g} fill={`url(#${id}g)`} />
      <ellipse cx={sunX - 120} cy={g} rx={640} ry={260} fill={`url(#${id}p)`} style={{ mixBlendMode: "screen" }} clipPath={`inset(50% 0 0 0)`} />
      {Array.from({ length: 170 }, (_, i) => {
        const k = Math.pow(hash(i, 8), 1.6);
        const [x, y, len] = [L + hash(i, 9) * W, g + 20 + k * 800, 6 + k * 24];
        return <path key={i} d={`M${x} ${y}l${(hash(i, 10) - 0.5) * len * 0.6} ${-len}`} stroke={a} strokeWidth={1.5 + k * 2} opacity={0.16 + k * 0.1} strokeLinecap="round" />;
      })}
    </g>
  );
});

/** A row of towers with some windows lit. */
export const City = memo(function City({ seed, base, low, high, color, lit }: { seed: number; base: number; low: number; high: number; color: string; lit: number }) {
  const towers: { x: number; w: number; h: number }[] = [];
  for (let x = L, i = 0; x < R; i++) {
    const t = { x, w: 80 + hash(i, seed) * 90, h: low + hash(i, seed, 1) * (high - low) };
    towers.push(t);
    x += t.w + 4 + hash(i, seed, 2) * 14;
  }
  return (
    <g>
      {towers.map((b, i) => (
        <g key={i}>
          <rect x={b.x} y={base - b.h} width={b.w} height={b.h + 160} fill={color} />
          {hash(i, seed, 3) < 0.25 && <rect x={b.x + b.w * 0.45} y={base - b.h - 38} width={4} height={40} fill={color} />}
          {Array.from({ length: Math.floor(b.h / 36) * Math.floor((b.w - 16) / 24) }, (_, n) => {
            const cols = Math.floor((b.w - 16) / 24);
            return hash(n, i, seed + 4) < lit && <rect key={n} x={b.x + 11 + (n % cols) * 24} y={base - b.h + 16 + Math.floor(n / cols) * 36} width={11} height={15} fill="#ffcf86" opacity={0.45 + hash(n, i, 5) * 0.5} />;
          })}
        </g>
      ))}
    </g>
  );
});

export const Pavement = memo(function Pavement({ y }: { y: number }) {
  const id = useKey();
  return (
    <g>
      <defs><linearGradient id={`${id}p`} x1="0" y1="0" x2="0" y2="1"><Stops of={[[0, "#3a3448"], [0.3, "#232030"], [1, "#0c0b13"]]} /></linearGradient></defs>
      <rect x={L} y={y} width={W} height={B - y} fill={`url(#${id}p)`} /><rect x={L} y={y} width={W} height={8} fill="#544a62" />
      {Array.from({ length: 13 }, (_, i) => <rect key={i} x={L + i * 140} y={y + 8} width={3} height={62} fill="#151320" opacity={0.8} />)}
    </g>
  );
});

export function StreetLamp({ x, ground, top, flick }: { x: number; ground: number; top: number; flick: number }) {
  const id = useKey();
  const c = `rgb(${LAMP.golden})`;
  return (
    <g>
      <defs>
        <linearGradient id={`${id}c`} x1="0" y1="0" x2="0" y2="1"><Stops of={[[0, c, 0.42], [1, c, 0.04]]} /></linearGradient>
        <radialGradient id={`${id}p`}><Stops of={[[0, c, 0.55], [1, c, 0]]} /></radialGradient>
        <radialGradient id={`${id}h`}><Stops of={[[0, "#fffaf0"], [0.3, c, 0.8], [1, c, 0]]} /></radialGradient>
        <filter id={`${id}b`} x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="18" /></filter>
      </defs>
      <path d={`M${x - 30} ${top + 40}H${x + 30}L${x + 310} ${ground}H${x - 310}Z`} fill={`url(#${id}c)`} filter={`url(#${id}b)`} opacity={flick} />
      <ellipse cx={x} cy={ground} rx={400} ry={82} fill={`url(#${id}p)`} opacity={flick} />
      <ellipse cx={x} cy={ground + 190} rx={36} ry={200} fill={`url(#${id}p)`} opacity={0.5 * flick} filter={`url(#${id}b)`} />
      <rect x={x - 9} y={top + 20} width={18} height={ground - top - 20} fill="#0b0a12" /><rect x={x - 46} y={top + 26} width={92} height={22} rx={8} fill="#0b0a12" />
      <circle cx={x} cy={top + 54} r={94 * flick} fill={`url(#${id}h)`} />
    </g>
  );
}

const CHART = { x: 170, y: 780, w: 740, h: 440 } as const;
/** The chart wall: a faint grid and one glowing line, drawn on as `k` goes 0 to 1. It has a direction, not figures. */
export function ChartWall({ light, k }: { light: Light; k: number }) {
  const id = useKey();
  const down = dark(light);
  const color = down ? C.coral : light === "golden" ? C.gold : C.cyan;
  const steps = [0.06, 0.16, 0.13, 0.34, 0.44, 0.68, 0.94];
  const pts: Pt[] = steps.map((v, i) => [CHART.x + (CHART.w * i) / (steps.length - 1), CHART.y + CHART.h * (down ? v : 1 - v)]);
  const at = k * (pts.length - 1);
  const i = Math.min(pts.length - 2, Math.floor(at));
  const head: Pt = [pts[i]![0] + (pts[i + 1]![0] - pts[i]![0]) * (at - i), pts[i]![1] + (pts[i + 1]![1] - pts[i]![1]) * (at - i)];
  const d = svgPath([...pts.slice(0, i + 1), head], false);
  return (
    <g>
      <defs>
        <radialGradient id={`${id}w`} cx={540} cy={880} r={1250} gradientUnits="userSpaceOnUse"><Stops of={[[0, "#0a1e3a"], [0.55, "#051020"], [1, "#020a14"]]} /></radialGradient>
        <pattern id={`${id}g`} width={66} height={66} patternUnits="userSpaceOnUse"><path d="M66 0H0V66" fill="none" stroke="rgb(120,170,230)" strokeOpacity={0.1} strokeWidth={2} /></pattern>
        <radialGradient id={`${id}d`}><Stops of={[[0, "#ffffff"], [0.2, color, 0.9], [1, color, 0]]} /></radialGradient>
        <filter id={`${id}b`} x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="9" /></filter>
      </defs>
      <rect x={L} y={T} width={W} height={B - T} fill={`url(#${id}w)`} /><rect x={L} y={T} width={W} height={B - T} fill={`url(#${id}g)`} />
      <path d={`M${CHART.x} ${CHART.y - 30}V${CHART.y + CHART.h + 30}H${CHART.x + CHART.w + 20}`} fill="none" stroke="rgba(150,185,220,0.55)" strokeWidth={3} />
      <path d={d} fill="none" stroke={color} strokeOpacity={0.4} strokeWidth={18} filter={`url(#${id}b)`} strokeLinecap="round" strokeLinejoin="round" />
      <path d={d} fill="none" stroke={color} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={head[0]} cy={head[1]} r={50} fill={`url(#${id}d)`} /><circle cx={head[0]} cy={head[1]} r={8} fill="#fffaf0" />
    </g>
  );
}
