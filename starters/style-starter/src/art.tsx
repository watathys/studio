// Small drawing helpers shared by the starter's sets. Nothing here is special: they are ordinary React + SVG, and
// you can delete them and draw however you like (SVG, CSS, canvas, images, Lottie, three.js...).
import React from "react";

export const INK = "#2d2433";

/** The frame is 1080 x 1920. Sets paint the whole of it; the camera moves over it, so keep detail past the edges. */
export const W = 1080;
export const H = 1920;
/** The horizon sits at 42 % of the frame height and the stage's floor line at 66 %: paint the floor to match. */
export const HORIZON = Math.round(H * 0.42);

export const Svg: React.FC<{ children: React.ReactNode; width: number; height: number }> = ({ children, width, height }) => (
  <svg width={width} height={height} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" style={{ display: "block" }}>
    {children}
  </svg>
);

/** A vertical gradient, usable as fill="url(#id)". */
export const Gradient: React.FC<{ id: string; from: string; to: string }> = ({ id, from, to }) => (
  <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stopColor={from} />
    <stop offset="1" stopColor={to} />
  </linearGradient>
);

/** Floor: a gradient from the horizon to the bottom, with perspective lines running to a point above the frame. */
export const Floor: React.FC<{ from: string; to: string; line: string; spacing?: number }> = ({ from, to, line, spacing = 150 }) => {
  const lines: React.ReactNode[] = [];
  for (let x = -W; x <= W * 2; x += spacing) lines.push(<line key={x} x1={W / 2 + (x - W / 2) * 0.18} y1={HORIZON} x2={x} y2={H} stroke={line} strokeWidth={3} opacity={0.35} />);
  return (
    <g>
      <defs><Gradient id="floor-g" from={from} to={to} /></defs>
      <rect x={0} y={HORIZON} width={W} height={H - HORIZON} fill="url(#floor-g)" />
      {lines}
      {[0.1, 0.22, 0.38, 0.6, 0.9].map((t) => <line key={t} x1={0} x2={W} y1={HORIZON + (H - HORIZON) * t * t} y2={HORIZON + (H - HORIZON) * t * t} stroke={line} strokeWidth={3} opacity={0.3} />)}
    </g>
  );
};

/** A striped awning, wider than it is tall. */
export const Awning: React.FC<{ x: number; y: number; w: number; h: number; a: string; b: string; stripes?: number }> = ({ x, y, w, h, a, b, stripes = 8 }) => {
  const sw = w / stripes;
  return (
    <g>
      {Array.from({ length: stripes }, (_, i) => (
        <path key={i} d={`M${x + i * sw},${y} h${sw} l${i % 2 ? -10 : 10},${h} h${-sw} z`} fill={i % 2 ? a : b} />
      ))}
      <rect x={x - 6} y={y - 10} width={w + 12} height={14} rx={7} fill={INK} opacity={0.85} />
    </g>
  );
};

export const Window: React.FC<{ x: number; y: number; w: number; h: number; glass?: string }> = ({ x, y, w, h, glass = "#ffe9b8" }) => (
  <g>
    <rect x={x} y={y} width={w} height={h} rx={10} fill={INK} />
    <rect x={x + 10} y={y + 10} width={w - 20} height={h - 20} rx={6} fill={glass} />
    <line x1={x + w / 2} y1={y + 10} x2={x + w / 2} y2={y + h - 10} stroke={INK} strokeWidth={8} />
    <line x1={x + 10} y1={y + h / 2} x2={x + w - 10} y2={y + h / 2} stroke={INK} strokeWidth={8} />
  </g>
);

/** Plain lettering on a sign. Real brand names may appear like this (a plain font, no logo), never as a logo. */
export const SignText: React.FC<{ x: number; y: number; size: number; fill?: string; children: string }> = ({ x, y, size, fill = "#fff6e5", children }) => (
  <text x={x} y={y} fontFamily="Georgia, 'Times New Roman', serif" fontWeight={700} fontSize={size} fill={fill} textAnchor="middle" letterSpacing={2}>{children}</text>
);
