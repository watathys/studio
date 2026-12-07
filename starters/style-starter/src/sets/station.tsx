import React from "react";
import { useCurrentFrame } from "remotion";
import type { SetDef, SetProps } from "@lore/style-sdk";
import { Floor, Gradient, HORIZON, INK, SignText, Svg, W } from "../art";

const StationBack: React.FC<SetProps> = ({ width, height }) => {
  const frame = useCurrentFrame();
  const tick = Math.floor(frame / 30) % 60;
  return (
    <Svg width={width} height={height}>
      <defs><Gradient id="s-wall" from="#cfd8dc" to="#e8e3d6" /></defs>
      <rect width={W} height={HORIZON + 4} fill="url(#s-wall)" />
      <rect y={0} width={W} height={160} fill="#7b8794" />
      {[0, 1, 2, 3].map((i) => <rect key={i} x={60 + i * 280} y={160} width={46} height={HORIZON - 160} fill="#9aa5b1" />)}
      {/* departure board */}
      <rect x={300} y={HORIZON - 520} width={480} height={170} rx={14} fill={INK} />
      <SignText x={540} y={HORIZON - 430} size={46} fill="#ffcf5a">PLATFORM 4</SignText>
      <SignText x={540} y={HORIZON - 375} size={34} fill="#ffcf5a">LATE NIGHT LINE</SignText>
      {/* clock whose second hand follows the frame */}
      <circle cx={900} cy={HORIZON - 420} r={70} fill="#fff6e5" stroke={INK} strokeWidth={8} />
      <line x1={900} y1={HORIZON - 420} x2={900 + 55 * Math.sin((tick / 60) * Math.PI * 2)} y2={HORIZON - 420 - 55 * Math.cos((tick / 60) * Math.PI * 2)} stroke="#c0392b" strokeWidth={4} />
      <line x1={900} y1={HORIZON - 420} x2={900} y2={HORIZON - 470} stroke={INK} strokeWidth={7} />
      <Floor from="#8f959c" to="#70767d" line="#4c5258" spacing={220} />
      <rect x={0} y={HORIZON + 20} width={W} height={24} fill="#f2c94c" opacity={0.9} />
      {/* a bench along the wall */}
      <rect x={140} y={HORIZON - 80} width={340} height={20} fill="#7a4a36" /><rect x={160} y={HORIZON - 60} width={14} height={70} fill={INK} /><rect x={446} y={HORIZON - 60} width={14} height={70} fill={INK} />
    </Svg>
  );
};

const StationFront: React.FC<SetProps> = ({ width, height }) => (
  <Svg width={width} height={height}>
    <rect x={-30} y={0} width={110} height={1920} fill="#8995a3" />
    <rect x={-30} y={0} width={20} height={1920} fill="#6b7785" />
  </Svg>
);

export const station: SetDef = {
  id: "station",
  description: "A railway platform with a departure board, a clock and a bench. Waiting, leaving, arriving: a place for turning points.",
  Component: StationBack,
  Foreground: StationFront,
};
