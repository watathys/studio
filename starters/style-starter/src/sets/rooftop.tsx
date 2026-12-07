import React from "react";
import { useCurrentFrame } from "remotion";
import type { SetDef, SetProps } from "@lore/style-sdk";
import { Floor, Gradient, HORIZON, INK, Svg, W } from "../art";

const RooftopBack: React.FC<SetProps> = ({ width, height }) => {
  const frame = useCurrentFrame();
  const towers = [[0, 360], [150, 520], [330, 300], [470, 640], [650, 420], [800, 560], [950, 340]] as const;
  return (
    <Svg width={width} height={height}>
      <defs><Gradient id="r-sky" from="#5a4a8f" to="#f09a6b" /></defs>
      <rect width={W} height={HORIZON + 4} fill="url(#r-sky)" />
      <circle cx={820} cy={HORIZON - 250} r={110} fill="#ffd9a0" opacity={0.9} />
      {towers.map(([x, h], i) => (
        <g key={x}>
          <rect x={x} y={HORIZON - h} width={150} height={h} fill={i % 2 ? "#3b3159" : "#463a68"} />
          {Array.from({ length: 5 }, (_, r) => Array.from({ length: 2 }, (_, c) => <rect key={`${r}${c}`} x={x + 28 + c * 60} y={HORIZON - h + 40 + r * 60} width={30} height={34} fill="#ffd47a" opacity={(r + c + i) % 3 === 0 ? 0.25 : 0.8} />))}
        </g>
      ))}
      <Floor from="#6b5a78" to="#4d4060" line="#352b45" spacing={200} />
      {/* water tank and a line of washing that sways */}
      <rect x={110} y={HORIZON - 260} width={170} height={170} rx={20} fill="#7c5a47" />
      <rect x={130} y={HORIZON - 90} width={16} height={100} fill={INK} /><rect x={244} y={HORIZON - 90} width={16} height={100} fill={INK} />
      <line x1={560} y1={HORIZON - 300} x2={1040} y2={HORIZON - 260} stroke={INK} strokeWidth={4} />
      {[0, 1, 2].map((i) => <rect key={i} x={600 + i * 140} y={HORIZON - 290 + i * 8} width={70} height={110 + Math.sin(frame / 15 + i) * 6} fill={["#f2e2c6", "#e86a5a", "#6fb3c9"][i]} />)}
    </Svg>
  );
};

const RooftopFront: React.FC<SetProps> = ({ width, height }) => (
  <Svg width={width} height={height}>
    <rect x={-20} y={1780} width={W + 40} height={20} fill={INK} />
    {Array.from({ length: 14 }, (_, i) => <rect key={i} x={i * 80} y={1700} width={12} height={240} fill={INK} />)}
    <rect x={-20} y={1690} width={W + 40} height={22} fill={INK} />
  </Svg>
);

export const rooftop: SetDef = {
  id: "rooftop",
  description: "A rooftop at dusk over a city skyline: water tank, washing line, low railing. Quiet, high up, good for confessions.",
  Component: RooftopBack,
  Foreground: RooftopFront,
};
