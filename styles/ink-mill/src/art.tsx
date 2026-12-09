// Small drawing helpers shared by this style's sets. Ordinary React + SVG (per @lore/style-sdk, see
// starters/style-starter/src/art.tsx for the pattern this follows).
import React from "react";

export const INK = "#201a26";

/** The frame is 1080 x 1920. Sets paint the whole of it; the camera moves over it, so keep detail past the edges. */
export const W = 1080;
export const H = 1920;
/** The horizon sits at 42% of the frame height: paint the floor to match. */
export const HORIZON = Math.round(H * 0.42);

export const Svg: React.FC<{ children: React.ReactNode; width: number; height: number }> = ({ children, width, height }) => (
  <svg width={width} height={height} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" style={{ display: "block" }}>
    {children}
  </svg>
);

export const Gradient: React.FC<{ id: string; from: string; to: string }> = ({ id, from, to }) => (
  <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stopColor={from} />
    <stop offset="1" stopColor={to} />
  </linearGradient>
);

/** Floor: a gradient from the horizon to the bottom, with perspective lines running to a point above the frame. */
export const Floor: React.FC<{ from: string; to: string; line: string; spacing?: number }> = ({ from, to, line, spacing = 150 }) => {
  const lines: React.ReactNode[] = [];
  for (let x = -W; x <= W * 2; x += spacing) lines.push(<line key={x} x1={W / 2 + (x - W / 2) * 0.18} y1={HORIZON} x2={x} y2={H} stroke={line} strokeWidth={3} opacity={0.3} />);
  return (
    <g>
      <defs><Gradient id="floor-g" from={from} to={to} /></defs>
      <rect x={0} y={HORIZON} width={W} height={H - HORIZON} fill="url(#floor-g)" />
      {lines}
      {[0.1, 0.22, 0.38, 0.6, 0.9].map((t) => <line key={t} x1={0} x2={W} y1={HORIZON + (H - HORIZON) * t * t} y2={HORIZON + (H - HORIZON) * t * t} stroke={line} strokeWidth={3} opacity={0.25} />)}
    </g>
  );
};

/** A hanging oil lamp: a warm radial glow behind a dark fixture. `lit` dims it for the unlit variant. */
export const HangingLamp: React.FC<{ x: number; y: number; r?: number; lit?: boolean }> = ({ x, y, r = 70, lit = true }) => (
  <g>
    <line x1={x} y1={y - r * 1.6} x2={x} y2={y - r * 0.3} stroke={INK} strokeWidth={5} />
    {lit && <circle cx={x} cy={y} r={r * 1.8} fill="#ffb35a" opacity={0.22} />}
    <circle cx={x} cy={y} r={r} fill={lit ? "#ffcf7a" : "#2a2430"} />
    <circle cx={x} cy={y} r={r * 0.55} fill={lit ? "#fff0c8" : "#3a3240"} opacity={0.9} />
    <path d={`M${x - r * 0.9},${y + r * 0.6} q${r * 0.9},${r * 0.7} ${r * 1.8},0`} fill="none" stroke={INK} strokeWidth={5} />
  </g>
);

export const Window: React.FC<{ x: number; y: number; w: number; h: number; glass?: string }> = ({ x, y, w, h, glass = "#2a2a3a" }) => (
  <g>
    <rect x={x} y={y} width={w} height={h} rx={10} fill={INK} />
    <rect x={x + 10} y={y + 10} width={w - 20} height={h - 20} rx={6} fill={glass} />
    <line x1={x + w / 2} y1={y + 10} x2={x + w / 2} y2={y + h - 10} stroke={INK} strokeWidth={8} />
    <line x1={x + 10} y1={y + h / 2} x2={x + w - 10} y2={y + h / 2} stroke={INK} strokeWidth={8} />
  </g>
);

/** Plain lettering on a sign: real brand/place names may appear like this, never as a logo. */
export const SignText: React.FC<{ x: number; y: number; size: number; fill?: string; children: string }> = ({ x, y, size, fill = "#f4ead0", children }) => (
  <text x={x} y={y} fontFamily="Georgia, 'Times New Roman', serif" fontWeight={700} fontSize={size} fill={fill} textAnchor="middle" letterSpacing={2}>{children}</text>
);
