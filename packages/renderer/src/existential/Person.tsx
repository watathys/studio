// The existential figure, ported from Thys's template (Stick.tsx): a big black head, one coloured garment, thick black
// legs, drawn twice so the light leaves a thin rim. New here: the shared acting, faces, held things, hats and outfits.
// Units: feet at (0, 0), 560 tall, y down.
import React, { useId } from "react";
import { mix, paint, scale } from "../flat/color";
import type { Actor } from "../flat/act";
import { clamp, lerp, svgPath, type Pt } from "../flat/geom";
import { LIE } from "../flat/posture";
import type { FlatProp } from "../flat/props";
import { REST as RIG_REST, type ArmPose, type FaceSpec } from "../flat/rig";
import { wearAt, type WearAt } from "../flat/wear";
import type { Shape } from "../flat/shapes";
import type { PersonLook } from "./cast";
import { C, PALETTE } from "./theme";

const R = 64; // head
const HALF = 42; // torso
const LEG = 35;
const [TOP, HEM, HIP, HEAD_Y] = [-455, -237, -242, -501];
const SHOULDER: Pt = [28, -419];
const LIFT = -41; // the shared rig's shoulders sit this much lower than ours
const [THIGH, SHIN] = [115, 112] as const;
const ANKLE = -16; // where a planted foot's ankle is
const deg = (r: number): number => (r * 180) / Math.PI;

export interface PersonProps {
  look: PersonLook; x: number; y: number; h: number; a: Actor; holds?: FlatProp;
  rim: string; rimSide: 1 | -1;
  /** on their side in a bed, head on the pillow */
  lies?: boolean;
}

function Features({ f, turn, blink }: { f: FaceSpec; turn: number; blink: boolean }) {
  const cx = turn * 20;
  const gap = turn ? 16 : 20;
  const stroke = { stroke: C.cream, strokeWidth: 5.6, strokeLinecap: "round", strokeLinejoin: "round", fill: "none" } as const;
  const [lx, ly] = [(f.look?.[0] ?? 0) * (turn || 1), f.look?.[1] ?? 0];
  const eye = (s: number) => {
    const [x, y] = [cx + s * gap + lx, HEAD_Y - 8 + ly];
    if (blink) return <path d={`M${x - 7} ${y}h14`} {...stroke} />;
    switch (f.eyes) {
      case "wide": return <><circle cx={x} cy={y} r={9.5} {...stroke} strokeWidth={4.6} /><circle cx={x + turn * 2} cy={y} r={4} fill={C.cream} /></>;
      case "pin": return <><circle cx={x} cy={y} r={11.5} {...stroke} strokeWidth={4.6} /><circle cx={x} cy={y} r={2.6} fill={C.cream} /></>;
      case "half": return <path d={`M${x - 8} ${y - 1}h16a8 7 0 0 1 -16 0z`} fill={C.cream} />;
      case "arc": return <path d={`M${x - 8} ${y + 4}q8 -13 16 0`} {...stroke} />;
      case "squint": return <path d={`M${x - 8} ${y}q8 3 16 0`} {...stroke} />;
      default: return <ellipse cx={x} cy={y} rx={4.8} ry={6.2} fill={C.cream} />;
    }
  };
  const brow = (s: number, lift: number) => {
    if (!lift && !f.tilt) return null;
    const [x, y] = [cx + s * gap, HEAD_Y - 25 - lift * 0.5];
    return <path d={`M${x + s * 8} ${y - f.tilt * 0.6}L${x - s * 8} ${y + f.tilt * 0.8}`} {...stroke} strokeWidth={4.2} />;
  };
  const my = HEAD_Y + 18;
  const mouth = {
    smile: <path d={`M${cx - 15} ${my}q15 14 30 0`} {...stroke} />,
    grin: <path d={`M${cx - 17} ${my - 3}h34a17 16 0 0 1 -34 0z`} fill={C.cream} />,
    flat: <path d={`M${cx - 9} ${my + 3}h18`} {...stroke} />,
    frown: <path d={`M${cx - 12} ${my + 8}q12 -12 24 0`} {...stroke} />,
    small_o: <ellipse cx={cx} cy={my + 4} rx={6} ry={8} fill={C.cream} />,
    big_o: <ellipse cx={cx} cy={my + 7} rx={11} ry={15} fill={C.cream} />,
    smirk: <path d={`M${cx - 10} ${my + 5}q12 2 22 -8`} {...stroke} />,
    purse: <path d={`M${cx} ${my + 4}h11`} {...stroke} />,
  }[f.mouth];
  return <g>{eye(-1)}{eye(1)}{brow(-1, f.brow[0])}{brow(1, f.brow[1])}{mouth}</g>;
}

interface Arm { sh: Pt; el: Pt; ha: Pt; kind: ArmPose["kind"] }
const REST: Arm = { sh: SHOULDER, el: [44, -330], ha: [48, -252], kind: "relaxed" };

/** The shared rig's arm on this body. Its resting arm hangs elsewhere, so the two meet smoothly as the hand leaves the side. */
const posed = (p: ArmPose, width: number): Arm => {
  const sh: Pt = [SHOULDER[0] * width, SHOULDER[1]];
  const away: Pt = [p.hand[0] - RIG_REST.hand[0], p.hand[1] - RIG_REST.hand[1]];
  const k = clamp(Math.hypot(away[0], away[1]) / 130);
  const hang = { el: [REST.el[0] * width + p.el[0] - RIG_REST.el[0], REST.el[1] + p.el[1] - RIG_REST.el[1]] as Pt, ha: [REST.ha[0] * width + away[0], REST.ha[1] + away[1]] as Pt };
  const to = (a: Pt, b: Pt): Pt => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];
  return { sh, el: to(hang.el, [sh[0] + p.el[0], sh[1] + p.el[1]]), ha: to(hang.ha, [p.hand[0], p.hand[1] + LIFT]), kind: k > 0.6 ? p.kind : "relaxed" };
};

function ArmShape({ a, side, sleeve, edge, hand, flat }: { a: Arm; side: 1 | -1; sleeve: string; edge: string; hand: string; flat?: string | undefined }) {
  const pts = [a.sh, a.el, a.ha].map(([x, y]) => `${x * side} ${y}`);
  const [hx, hy] = [a.ha[0] * side, a.ha[1]];
  const d = `M${pts[0]}Q${pts[1]} ${pts[2]}`;
  const r = Math.atan2(a.ha[1] - a.el[1], (a.ha[0] - a.el[0]) * side);
  const finger = (turn: number, len: number, w: number) => <path d={`M${hx} ${hy}L${hx + Math.cos(r + turn) * len} ${hy + Math.sin(r + turn) * len}`} stroke={flat ?? hand} strokeWidth={w} strokeLinecap="round" />;
  return (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      {!flat && <path d={d} stroke={edge} strokeWidth={38} />}
      <path d={d} stroke={flat ?? sleeve} strokeWidth={33} />
      <circle cx={hx} cy={hy} r={16} fill={flat ?? hand} />
      {a.kind === "point" && finger(0, 40, 11)}
      {a.kind === "open" && <>{finger(-0.5, 27, 11)}{finger(0, 30, 11)}{finger(0.5, 27, 11)}</>}
      {a.kind === "flat" && finger(0, 27, 20)}
    </g>
  );
}

function Garment({ look, fs, front, flat }: { look: PersonLook; fs: 1 | -1; front: boolean; flat?: string | undefined }) {
  const w = HALF * (look.width ?? 1);
  const c = flat ?? look.color;
  const dark = (k: number) => flat ?? mix(look.color, "#0b0812", k);
  const light = flat ?? mix(look.color, "#fff2e0", 0.35);
  const torso = <rect x={-w} y={TOP} width={w * 2} height={HEM - TOP} rx={18} fill={c} />;
  const stripe = !front && <path d={`M${fs * (w - 11)} ${TOP + 36}V${HEM - 34}`} stroke={light} strokeWidth={4} strokeLinecap="round" />;
  const flare = (to: number, out: number) => <path d={`M${-w} ${TOP + 18}Q${-w} ${TOP} ${-w + 18} ${TOP}H${w - 18}Q${w} ${TOP} ${w} ${TOP + 18}L${w * 1.02} ${HEM - 30}L${w * out} ${to}H${-w * out}L${-w * 1.02} ${HEM - 30}Z`} fill={c} />;
  const collar = <path d={`M-20 ${TOP}H20L0 ${TOP + 70}Z`} fill={flat ?? C.cream} />;
  switch (look.outfit) {
    case "hoodie": return <g><ellipse cx={front ? 0 : -fs * 32} cy={TOP + 11} rx={front ? w * 1.32 : 42} ry={40} fill={dark(0.32)} />{torso}<rect x={-w} y={HEM - 17} width={w * 2} height={17} rx={8} fill={dark(0.2)} />{front ? <path d={`M-12 ${TOP + 8}v40M12 ${TOP + 8}v34`} stroke={light} strokeWidth={4} strokeLinecap="round" /> : stripe}</g>;
    case "suit": return <g>{flare(HEM + 14, 1.06)}{collar}{look.tie && <path d={`M-7 ${TOP + 4}H7L10 ${TOP + 62}L0 ${TOP + 78}L-10 ${TOP + 62}Z`} fill={flat ?? look.tie} />}<path d={`M0 ${TOP + 72}V${HEM + 12}`} stroke={dark(0.5)} strokeWidth={3.5} /></g>;
    case "coat": return <g>{flare(HEM + 92, 1.3)}<path d={`M0 ${TOP + 20}V${HEM + 90}`} stroke={dark(0.5)} strokeWidth={3.5} /><circle cx={12} cy={TOP + 84} r={4.5} fill={dark(0.6)} /><circle cx={12} cy={TOP + 138} r={4.5} fill={dark(0.6)} /></g>;
    case "labcoat": {
      const shade = flat ?? mix(look.color, "#3c4664", 0.34);
      const flap = (s: 1 | -1) => <path d={`M${s * 17} ${TOP + 4}L${s * 30} ${TOP + 22}L${s * 24} ${TOP + 40}L${s * 9} ${TOP + 104}Z`} fill={shade} />;
      return (
        <g>
          {flare(HEM + 96, 1.34)}
          <path d={`M-20 ${TOP}H20L6 ${TOP + 112}V${HEM - 40}H-6V${TOP + 112}Z`} fill={flat ?? look.under ?? C.cream} />
          {look.tie && <path d={`M-6 ${TOP + 4}H6L8 ${TOP + 66}L0 ${TOP + 82}L-8 ${TOP + 66}Z`} fill={flat ?? look.tie} />}
          {flap(1)}{flap(-1)}
          <path d={`M0 ${TOP + 112}V${HEM + 94}`} stroke={shade} strokeWidth={4} />
          <path d={`M${fs * 14} ${TOP + 92}h${fs * 24}v26h${-fs * 24}z`} fill={shade} />
          <path d={`M${fs * 20} ${TOP + 98}v-20`} stroke={flat ?? "#3c7fd0"} strokeWidth={5} strokeLinecap="round" /><path d={`M${fs * 29} ${TOP + 98}v-16`} stroke={flat ?? "#e0604f"} strokeWidth={5} strokeLinecap="round" />
          {[HEM - 58, HEM - 6].map((y) => <circle key={y} cx={10} cy={y} r={4} fill={shade} />)}
        </g>
      );
    }
    case "dress": return <g>{flare(HEM + 88, 1.85)}<rect x={-w * 1.02} y={HEM - 46} width={w * 2.04} height={11} fill={light} /></g>;
    case "apron": return <g>{torso}<path d={`M-24 ${TOP + 6}L-28 ${TOP + 56}M24 ${TOP + 6}L28 ${TOP + 56}`} stroke={flat ?? C.cream} strokeWidth={7} /><path d={`M${-w * 0.66} ${TOP + 54}H${w * 0.66}L${w * 1.02} ${TOP + 112}V${HEM + 56}H${-w * 1.02}V${TOP + 112}Z`} fill={flat ?? "#e6d8c2"} /></g>;
    default: return <g>{torso}<path d={`M-18 ${TOP}L0 ${TOP + 24}L18 ${TOP}`} fill="none" stroke={light} strokeWidth={6} />{stripe}</g>;
  }
}

function Hair({ look, fs, flat }: { look: PersonLook; fs: 1 | -1; flat?: string | undefined }) {
  const c = flat ?? C.ink;
  switch (look.hair) {
    case "pony": return <path d={`M${-fs * 38} ${HEAD_Y - 36}C${-fs * 115} ${HEAD_Y - 46} ${-fs * 122} ${HEAD_Y + 58} ${-fs * 86} ${HEAD_Y + 80}C${-fs * 74} ${HEAD_Y + 26} ${-fs * 64} ${HEAD_Y} ${-fs * 38} ${HEAD_Y - 36}Z`} fill={c} />;
    case "bun": return <circle cx={-fs * 30} cy={HEAD_Y - 62} r={27} fill={c} />;
    case "long": return <path d={`M-62 ${HEAD_Y - 20}C-84 ${HEAD_Y + 40} -86 ${HEAD_Y + 100} -72 ${HEAD_Y + 138}H-36L-30 ${HEAD_Y + 40}H30L36 ${HEAD_Y + 138}H72C86 ${HEAD_Y + 100} 84 ${HEAD_Y + 40} 62 ${HEAD_Y - 20}Z`} fill={c} />;
    case "curls": return <g fill={c}>{Array.from({ length: 9 }, (_, i) => { const a = Math.PI * (1 + i / 8); return <circle key={i} cx={Math.cos(a) * 60} cy={HEAD_Y - 6 + Math.sin(a) * 62} r={19} />; })}</g>;
    default: return null;
  }
}

function Topping({ look, turn, flat }: { look: PersonLook; turn: number; flat?: string | undefined }) {
  const c = flat ?? look.hatColor ?? C.coral;
  const dark = flat ?? scale(look.hatColor ?? C.coral, 0.72);
  const dome = `M-62 ${HEAD_Y - 26}A64 64 0 0 1 62 ${HEAD_Y - 26}Z`;
  const t = turn || 1;
  return (
    <g>
      {look.hair === "white" && <path d={`M-66 ${HEAD_Y - 4}C-74 ${HEAD_Y - 62} -30 ${HEAD_Y - 82} ${t * 12} ${HEAD_Y - 76}C44 ${HEAD_Y - 78} 74 ${HEAD_Y - 50} 66 ${HEAD_Y - 4}C60 ${HEAD_Y - 28} 50 ${HEAD_Y - 40} 34 ${HEAD_Y - 44}C4 ${HEAD_Y - 34} -24 ${HEAD_Y - 38} -42 ${HEAD_Y - 42}C-54 ${HEAD_Y - 34} -62 ${HEAD_Y - 22} -66 ${HEAD_Y - 4}Z`} fill={flat ?? "#ece7df"} />}
      {look.hat === "cap" && <g><path d={dome} fill={c} /><path d={`M${t * 8} ${HEAD_Y - 30}H${t * 96}q${-t * 4} 14 ${-t * 20} 14H${t * 8}Z`} fill={dark} /></g>}
      {look.hat === "beanie" && <g><path d={dome} fill={c} /><rect x={-66} y={HEAD_Y - 40} width={132} height={20} rx={9} fill={dark} /></g>}
      {look.hat === "hardhat" && <g><path d={`M-64 ${HEAD_Y - 26}A66 70 0 0 1 64 ${HEAD_Y - 26}Z`} fill={c} /><rect x={-80} y={HEAD_Y - 34} width={160} height={14} rx={7} fill={dark} /><rect x={-9} y={HEAD_Y - 98} width={18} height={62} rx={6} fill={dark} /></g>}
      {look.hat === "chef" && <g><path d={`M-58 ${HEAD_Y - 58}C-104 ${HEAD_Y - 92} -70 ${HEAD_Y - 138} -34 ${HEAD_Y - 122}C-20 ${HEAD_Y - 152} 26 ${HEAD_Y - 152} 36 ${HEAD_Y - 122}C74 ${HEAD_Y - 136} 102 ${HEAD_Y - 90} 58 ${HEAD_Y - 58}Z`} fill={c} /><rect x={-56} y={HEAD_Y - 66} width={112} height={32} rx={5} fill={dark} /></g>}
      {look.glasses && !flat && <g fill="none" stroke={C.cream} strokeWidth={3.6} opacity={0.85}><circle cx={turn * 20 - (turn ? 17 : 21)} cy={HEAD_Y - 8} r={15.5} /><circle cx={turn * 20 + (turn ? 17 : 21)} cy={HEAD_Y - 8} r={15.5} /></g>}
    </g>
  );
}

/** Hair, furs or armour drawn for one video. */
const Worn = ({ shapes, at, flat }: { shapes: readonly Shape[] | undefined; at: WearAt; flat?: string | undefined }) =>
  <>{wearAt(shapes, at).map((s, i) => <path key={i} d={svgPath(s.p)} fill={flat ?? paint(PALETTE, s.c)} />)}</>;

/** The knee between a hip and an ankle: forwards from the side, and drawn shorter from the front. */
function kneeOf(hip: Pt, foot: Pt, fwd: number, front: boolean): Pt {
  const [dx, dy] = [foot[0] - hip[0], foot[1] - hip[1]];
  const d = Math.max(1, Math.hypot(dx, dy));
  const short = Math.max(0, THIGH + SHIN - d);
  const out = front ? Math.min(22, short * 0.8) : Math.min(short * 1.5, Math.sqrt(Math.max(0, THIGH ** 2 - Math.min(THIGH, d / 2) ** 2)));
  return [hip[0] + dx / 2 + (dy / d) * out * fwd, hip[1] + dy / 2 - (dx / d) * out * fwd];
}

export function Person(props: PersonProps) {
  if (!props.lies) return <Figure {...props} />;
  return <g transform={`rotate(${LIE} ${props.x} ${props.y + (HEAD_Y * props.h) / 560})`}><Figure {...props} /></g>;
}

function Figure({ look, x, y, h, a, holds, rim, rimSide, lies }: PersonProps) {
  const id = useId().replace(/:/g, "");
  const { g } = a;
  const fs: 1 | -1 = a.facing === -1 ? -1 : 1;
  const front = a.facing === 0;
  const k = h / 560;
  const width = look.width ?? 1;
  const main = posed(g.main, width);
  const off = posed(g.off, width);
  const offSide = -fs as 1 | -1;
  const held = holds;
  const hipY = HIP + g.crouch;
  const walking = g.feet[0][0] !== 0 && g.feet[1][0] !== 0;
  const leg = (i: 0 | 1, flat?: string) => { // 0 = far
    const out = i ? 1 : -1;
    const stand = front ? 22 * width * out : (walking ? 4 : 14) * fs * out;
    const move = g.feet[i ? 0 : 1];
    const foot: Pt = [stand + move[0] * fs, Math.max(hipY + 70, ANKLE + move[1])];
    const hip: Pt = [stand * 0.8, hipY];
    const knee = kneeOf(hip, foot, front ? -out : -fs, front);
    const c = flat ?? (i ? C.ink : C.inkFar);
    return (
      <g key={i}>
        <path d={`M${hip.join(" ")}L${knee.join(" ")}L${foot.join(" ")}`} stroke={c} strokeWidth={LEG} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <ellipse cx={foot[0] + (front ? out * 6 : fs * 19)} cy={foot[1] + 2} rx={31} ry={17.5} fill={c} />
      </g>
    );
  };
  const sleeve = scale(look.color, 0.92);
  const head = (flat?: string) => (
    <g transform={`translate(${g.head.dx * fs} ${g.head.dy}) rotate(${deg(g.head.a) * fs} 0 ${TOP})`}>
      <circle cx={front ? 0 : fs * 5} cy={HEAD_Y} r={R * (look.head ?? 1)} fill={flat ?? C.ink} />
      <g transform={front ? undefined : `translate(${fs * 5} 0)`}>
        <Worn shapes={look.worn?.head} at={{ x: 0, y: HEAD_Y, kx: (R * (look.head ?? 1)) / 100, ky: (R * (look.head ?? 1)) / 115 }} flat={flat} />
        {!flat && <g transform={look.head ? `translate(0 ${HEAD_Y}) scale(${look.head}) translate(0 ${-HEAD_Y})` : undefined}><Features f={g.face} turn={a.look} blink={g.blink} /></g>}
        <Topping look={look} turn={a.facing} flat={flat} />
      </g>
    </g>
  );
  const chest: WearAt = { x: 0, y: TOP + 6, kx: (HALF * width * 1.08) / 100, ky: 1.02 };
  const figure = (flat?: string) => (
    <g>
      {leg(0, flat)}{leg(1, flat)}
      <g transform={`translate(0 ${g.crouch - g.lift * 0.4}) rotate(${deg(g.lean) * fs} 0 ${HIP})`}>
        <Worn shapes={look.worn?.back} at={chest} flat={flat} />
        <g transform={`rotate(${deg(g.head.a) * fs} 0 ${TOP})`}><Hair look={look} fs={fs} flat={flat} /></g>
        {!g.off.over && <ArmShape a={off} side={offSide} sleeve={mix(look.color, "#0b0812", 0.4)} edge={mix(look.color, "#0b0812", 0.55)} hand={C.inkFar} flat={flat} />}
        <Garment look={look} fs={fs} front={front} flat={flat} />
        <Worn shapes={look.worn?.body} at={chest} flat={flat} />
        {head(flat)}
        {g.off.over && <ArmShape a={off} side={offSide} sleeve={sleeve} edge={mix(look.color, "#0b0812", 0.45)} hand={C.hand} flat={flat} />}
        {held?.kind === "held" && !flat && <g transform={`translate(${(main.ha[0] + 8) * fs} ${main.ha[1]})`}>{held.draw().map((s, i) => <path key={i} d={svgPath(s.p)} fill={paint(PALETTE, s.c)} />)}</g>}
        <ArmShape a={main} side={fs} sleeve={sleeve} edge={mix(look.color, "#0b0812", 0.45)} hand={C.hand} flat={flat} />
      </g>
    </g>
  );
  const air = clamp(-a.dy / h); // in the air the shadow shrinks and thins
  return (
    <g transform={`translate(${x + a.dx} ${y})`}>
      <defs><filter id={`${id}s`} x="-50%" y="-100%" width="200%" height="300%"><feGaussianBlur stdDeviation="7" /></filter></defs>
      {!lies && <ellipse cx={fs * 10 * k} cy={3} rx={98 * k * (1 - air * 0.5)} ry={15 * k} fill="#000" opacity={0.5 * (1 - air * 0.6)} filter={`url(#${id}s)`} />}
      <g transform={`translate(0 ${a.dy}) rotate(${deg(a.turn)}) scale(${k * a.sx} ${k * a.sy})`}>
        <g transform={`translate(${3.4 * rimSide} -1.4)`} opacity={0.95}>{figure(rim)}</g>
        {figure()}
      </g>
    </g>
  );
}
