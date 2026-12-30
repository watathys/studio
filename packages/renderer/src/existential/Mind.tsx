// Existential's two drawn ideas: the inside of a head (what goes in, what stays) and a wall of cards that counts
// "6 OUT OF 10" for you. Plus the small live details of the furnished places: window skies, clocks, a sleeper's breath.
import React, { memo, useId } from "react";
import { ROUND } from "../flat/fonts";
import { clamp, easeInOut, easeOut, hash, lerp, svgPath, type Pt, spline } from "../flat/geom";
import type { Light } from "../flat/plan";
import type { FlatSet, Lamp } from "../flat/sets";
import { Moon, SKY, Stops } from "./Places";
import { C, glow, LAMP } from "./theme";

const useKey = (): string => useId().replace(/:/g, "");

/** What is outside a window. */
export const WindowSky = memo(function WindowSky({ pane: p, light }: { pane: { x: number; y: number; w: number; h: number }; light: Light }) {
  const id = useKey();
  const night = light === "night";
  const [cx, cy] = [p.x + p.w * 0.72, p.y + p.h * (light === "dusk" ? 0.7 : 0.26)];
  return (
    <g clipPath={`url(#${id}p)`}>
      <defs>
        <clipPath id={`${id}p`}><rect x={p.x} y={p.y} width={p.w} height={p.h} /></clipPath>
        <linearGradient id={`${id}s`} x1="0" y1="0" x2="0" y2="1"><Stops of={SKY[light].map(([o, c]) => [o / 0.72, c] as const)} /></linearGradient>
        <radialGradient id={`${id}u`}><Stops of={[[0, "#fffdf4"], [0.24, "#fff0cc", 0.95], [0.5, "#ffdca0", 0.4], [1, "#ffcf8a", 0]]} /></radialGradient>
      </defs>
      <rect x={p.x} y={p.y} width={p.w} height={p.h} fill={`url(#${id}s)`} />
      {night && Array.from({ length: 22 }, (_, i) => <circle key={i} cx={p.x + hash(i, 1) * p.w} cy={p.y + hash(i, 2) * p.h * 0.8} r={1.4 + hash(i, 3) * 2} fill="#e8ecff" opacity={0.4 + hash(i, 4) * 0.5} />)}
      {night ? <Moon x={cx} y={cy} r={34} /> : <circle cx={cx} cy={cy} r={150} fill={`url(#${id}u)`} />}
      <path d={`M${p.x} ${p.y + p.h}v-60q${p.w * 0.3} -44 ${p.w * 0.55} -14t${p.w * 0.45} -22v96z`} fill={night ? "#14152a" : light === "dusk" ? "#3e2a3c" : "#5d6a4a"} />
    </g>
  );
});

const HOURS: Readonly<Record<Light, number>> = { day: 10.15, golden: 7.05, dusk: 8.1, night: 3.2 };
export function Clock({ at: { x, y, r }, light, seconds }: { at: NonNullable<FlatSet["clock"]>; light: Light; seconds: number }) {
  const h = HOURS[light];
  const hand = (turn: number, len: number, w: number) => <path d={`M${x} ${y}L${x + Math.sin(turn * Math.PI * 2) * len} ${y - Math.cos(turn * Math.PI * 2) * len}`} stroke="#1c1824" strokeWidth={w} strokeLinecap="round" />;
  return (
    <g>
      <circle cx={x} cy={y} r={r} fill="#5c3e3c" /><circle cx={x} cy={y} r={r * 0.84} fill={light === "night" ? "#a39d9c" : "#d8cbb8"} />
      {[0, 1, 2, 3].map((i) => <circle key={i} cx={x + Math.sin((i * Math.PI) / 2) * r * 0.68} cy={y - Math.cos((i * Math.PI) / 2) * r * 0.68} r={r * 0.06} fill="#1c1824" />)}
      {hand(h / 12, r * 0.42, r * 0.11)}{hand((h % 1) + seconds / 240, r * 0.64, r * 0.075)}<circle cx={x} cy={y} r={r * 0.09} fill="#d85f4c" />
    </g>
  );
}

/** Light from the lamp and the screen on a desk, over everything near them. */
export const Glows = memo(function Glows({ of, light, moon }: { of: readonly Lamp[]; light: Light; /** it comes in through a window */ moon?: boolean }) {
  const id = useKey();
  const c = `rgb(${LAMP[light === "night" && !moon ? "dusk" : light]})`;
  return (
    <g style={{ mixBlendMode: "screen" }}>
      <defs><radialGradient id={`${id}g`}><Stops of={[[0, c, 0.5], [0.4, c, 0.17], [1, c, 0]]} /></radialGradient></defs>
      {of.map((l, i) => <circle key={i} cx={l.x} cy={l.y} r={l.r} fill={`url(#${id}g)`} opacity={light === "day" ? 0.5 : 0.9} />)}
    </g>
  );
});

/** Slow Zs over a sleeper. */
export function Zs({ x, y, seconds }: { x: number; y: number; seconds: number }) {
  return (
    <g fontFamily={ROUND} fontWeight={600} fill={C.cyan} textAnchor="middle" style={{ textShadow: glow(C.cyan) }}>
      {[0, 1, 2].map((i) => {
        const q = (seconds * 0.22 + i / 3 + 0.2) % 1;
        return <text key={i} x={x + 40 + q * 90 + Math.sin(q * 6 + i) * 10} y={y - 70 - q * 190} fontSize={34 + q * 42} opacity={Math.sin(Math.PI * q) * 0.95}>z</text>;
      })}
    </g>
  );
}

const TALLY = /(\d+)(?:\s*(?:or|to|-|–)\s*(\d+))?\s*(?:out of|of|in|\/)\s*(\d+)/i;
/** What a sign counts: how many for sure, how many at most, of how many. */
export function tallyOf(words: string | null): { sure: number; most: number; of: number } {
  const m = words?.match(TALLY);
  const of = m ? Number(m[3]) : 0;
  if (!m || of < 1) return { sure: 0, most: 0, of: 10 };
  const k = of > 10 ? 10 / of : 1; // ten cards are plenty: 60 of 100 lights six
  const n = (v: string) => Math.min(Math.round(of * k), Math.round(Number(v) * k));
  return { sure: n(m[1]!), most: n(m[2] ?? m[1]!), of: Math.round(of * k) };
}
const CARD = { w: 124, h: 116, gap: 20, y: 506 } as const;
/** Cards on a dark wall, as many lit as the sign says. */
export function TallyWall({ sign, since, floorY }: { sign: string | null; since: number; floorY: number }) {
  const id = useKey();
  const { sure, most, of } = tallyOf(sign);
  const cols = of > 5 ? Math.ceil(of / 2) : of;
  return (
    <g>
      <defs>
        <radialGradient id={`${id}w`} cx={540} cy={640} r={1300} gradientUnits="userSpaceOnUse"><Stops of={[[0, "#2b2140"], [0.5, "#150f24"], [1, "#07050f"]]} /></radialGradient>
        <radialGradient id={`${id}h`}><Stops of={[[0, C.gold, 0.5], [1, C.gold, 0]]} /></radialGradient>
      </defs>
      <rect x={-360} y={-360} width={1800} height={floorY + 360} fill={`url(#${id}w)`} /><rect x={-360} y={floorY} width={1800} height={1100} fill="#0b0814" />
      {Array.from({ length: of }, (_, i) => {
        const row = Math.floor(i / cols);
        const inRow = Math.min(cols, of - row * cols);
        const x = 540 + ((i % cols) - (inRow - 1) / 2) * (CARD.w + CARD.gap);
        const y = CARD.y + CARD.h / 2 + row * (CARD.h + CARD.gap);
        const on = easeOut((since - 0.25 - i * 0.12) / 0.45) * (i < sure ? 1 : i < most ? 0.45 + 0.2 * Math.sin(since * 3) : 0);
        return (
          <g key={i} transform={`translate(${x} ${y})`}>
            {on > 0 && <circle r={130} fill={`url(#${id}h)`} opacity={on} />}
            <rect x={-CARD.w / 2} y={-CARD.h / 2} width={CARD.w} height={CARD.h} rx={16} fill="#1b1530" stroke="#6b5f8c" strokeWidth={3} strokeDasharray={i < most ? undefined : "10 9"} />
            <rect x={-CARD.w / 2} y={-CARD.h / 2} width={CARD.w} height={CARD.h} rx={16} fill="#f6e6c4" opacity={on} />
            <path d="M-26 2L-8 22L28 -22" fill="none" stroke="#2f7a58" strokeWidth={12} strokeLinecap="round" strokeLinejoin="round" opacity={on} />
          </g>
        );
      })}
    </g>
  );
}

const BRAIN: readonly Pt[] = spline([[-196, 40], [-214, -36], [-170, -112], [-92, -146], [0, -158], [92, -146], [172, -110], [214, -34], [196, 42], [120, 74], [0, 62], [-120, 74]], true, 8);
const FOLDS = "M0 -150C-14 -90 14 -40 0 54M-60 -132C-104 -96 -50 -74 -94 -40M-150 -84C-112 -70 -140 -30 -178 -26M-50 -30C-96 -14 -52 22 -110 42M60 -132C104 -96 50 -74 94 -40M150 -84C112 -70 140 -30 178 -26M50 -30C96 -14 52 22 110 42";
const CARDS = 12;
type Mood = "learning" | "muddle" | "asleep" | "settled";
const MOOD: Readonly<Record<Light, Mood>> = { day: "learning", dusk: "muddle", night: "asleep", golden: "settled" };
/** One card at `s` seconds. In a muddle they keep coming and knock each other about; else each finds its own place and stays. */
function cardAt(i: number, s: number, mood: Mood): { x: number; y: number; a: number; k: number; o: number } {
  const home = { x: ((i % 4) - 1.5) * 86, y: -92 + Math.floor(i / 4) * 56 };
  const sway = Math.sin(s * 1.3 + i) * 2;
  if (mood === "settled") return { ...home, y: home.y + sway, a: 0, k: 0.9, o: 1 };
  if (mood === "learning") {
    const u = easeInOut((s + 0.5 - i * 0.17) / 0.9);
    return { x: lerp((i % 2 ? 1 : -1) * 600, home.x, u), y: lerp(-300 + hash(i, 2) * 260, home.y, u) + sway, a: lerp((hash(i, 3) - 0.5) * 80, 0, u), k: lerp(1.6, 0.9, u), o: clamp(u * 6) };
  }
  if (mood === "asleep") {
    const u = easeInOut((s - i * 0.07) / 1.3);
    return { x: lerp((hash(i, 1) - 0.5) * 380, home.x, u), y: lerp(-60 + (hash(i, 2) - 0.5) * 220, home.y, u) + sway, a: lerp((hash(i, 3) - 0.5) * 120, 0, u), k: 0.9, o: 0.65 + 0.35 * u };
  }
  const q = (s * 0.2 + i / CARDS) % 1;
  const side = i % 2 ? 1 : -1;
  const in_ = easeInOut(q / 0.5);
  const from = [side * (520 + hash(i, 1) * 80), -260 + hash(i, 2) * 420] as const;
  const at = [(hash(i, 4) - 0.5) * 300, -46 + (hash(i, 5) - 0.5) * 130] as const;
  return { x: lerp(from[0], at[0], in_) + Math.sin(s * 2.1 + i * 2) * 9, y: lerp(from[1], at[1], in_) + Math.cos(s * 1.8 + i) * 9, a: (hash(i, 3) - 0.5) * 90 + Math.sin(s * 1.6 + i) * 16, k: lerp(1.35, 0.85, in_), o: clamp(q / 0.1) * (1 - clamp((q - 0.86) / 0.14)) };
}
const TINTS = ["#f6ecd8", "#8dd2f6", "#f2c66a", "#e98a76"] as const;

/** The inside of the_one's head; the light says what goes on in there. */
export function MindHead({ light, seconds: s }: { light: Light; seconds: number }) {
  const id = useKey();
  const mood = MOOD[light];
  const asleep = mood === "asleep";
  const calm = mood !== "muddle";
  const [x, y] = [540, 900];
  const breathe = 1 + 0.008 * Math.sin((s * Math.PI * 2) / 4);
  const tone = calm ? "#8f7bff" : "#e0705f";
  const glowing = 0.75 + 0.15 * Math.sin(s * 1.5);
  const line = { stroke: C.cream, strokeWidth: 15, strokeLinecap: "round", fill: "none" } as const;
  return (
    <g>
      <defs>
        <radialGradient id={`${id}w`} cx={x} cy={y - 100} r={1200} gradientUnits="userSpaceOnUse"><Stops of={calm ? [[0, "#37306a"], [0.45, "#17142f"], [1, "#06050f"]] : [[0, "#5a3040"], [0.45, "#24141f"], [1, "#09060c"]]} /></radialGradient>
        <radialGradient id={`${id}g`}><Stops of={[[0, tone, 0.75], [0.5, tone, 0.24], [1, tone, 0]]} /></radialGradient>
        <linearGradient id={`${id}b`} x1="0" y1="0" x2="0" y2="1"><Stops of={calm ? [[0, "#6d5fd0"], [1, "#3c3482"]] : [[0, "#b65a5c"], [1, "#6c323e"]]} /></linearGradient>
      </defs>
      <rect x={-360} y={-360} width={1800} height={2640} fill={`url(#${id}w)`} />
      <g transform={`translate(${x} ${y}) scale(${breathe})`}>
        <path d="M-330 1000V520C-330 380 -190 330 0 330S330 380 330 520V1000Z" fill="#e39a2e" /><ellipse cy={345} rx={190} ry={58} fill="#9c6622" />
        <circle cx={6} cy={-2} r={353} fill={asleep ? C.rimCool : C.rim} /><circle r={350} fill={C.ink} />
        <g transform="translate(0 -110)">
          <circle r={330} fill={`url(#${id}g)`} opacity={glowing} />
          <path d={svgPath(BRAIN)} fill={`url(#${id}b)`} /><path d={FOLDS} fill="none" stroke="#120d22" strokeOpacity={0.4} strokeWidth={9} strokeLinecap="round" />
          {Array.from({ length: CARDS }, (_, i) => {
            const c = cardAt(i, s, mood);
            return <g key={i} transform={`translate(${c.x} ${c.y}) rotate(${c.a}) scale(${c.k})`} opacity={c.o}><rect x={-33} y={-21} width={66} height={42} rx={6} fill={TINTS[i % 4]} /><path d="M-21 -7H20M-21 6H8" stroke="#1c1824" strokeOpacity={0.55} strokeWidth={5} strokeLinecap="round" /></g>;
          })}
        </g>
        <g transform="translate(0 110)">
          {[-1, 1].map((e) => asleep ? <path key={e} d={`M${e * 105 - 38} 0q38 30 76 0`} {...line} /> : <ellipse key={e} cx={e * 105} cy={0} rx={19} ry={25} fill={C.cream} />)}
          {!calm && [-1, 1].map((e) => <path key={e} d={`M${e * 140} -46L${e * 78} -64`} {...line} strokeWidth={11} />)}
          <path d={calm ? "M-48 78q48 40 96 0" : "M-40 100q40 -34 80 0"} {...line} />
        </g>
      </g>
      {asleep && <Zs x={x + 230} y={y - 230} seconds={s} />}
    </g>
  );
}
