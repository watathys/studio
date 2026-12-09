// The mill floor at night: the grinding wheel, sacks of grain, hanging oil lamps. The worked-example place this
// style is inspired by (reference/skill/style-short calls its finished film "Why flour mills banned lanterns").
import React from "react";
import { useCurrentFrame } from "remotion";
import type { SetDef, SetProps } from "@lore/style-sdk";
import { Floor, Gradient, HangingLamp, HORIZON, INK, Svg, W } from "../art";

const MillBack: React.FC<SetProps> = ({ width, height }) => {
  const frame = useCurrentFrame();
  const dust = (i: number) => ({ y: -((frame * 0.6 + i * 55) % 420), o: 0.22 - ((frame * 0.6 + i * 55) % 420) / 2000 });
  return (
    <Svg width={width} height={height}>
      <defs><Gradient id="mill-wall" from="#2a2230" to="#1a1420" /></defs>
      <rect width={W} height={HORIZON + 4} fill="url(#mill-wall)" />
      {Array.from({ length: 7 }, (_, i) => <rect key={i} x={i * 160} y={0} width={10} height={HORIZON} fill="#14101a" opacity={0.5} />)}
      {/* the grinding wheel, set into the back wall */}
      <circle cx={820} cy={HORIZON - 230} r={190} fill="#3a2f28" stroke={INK} strokeWidth={10} />
      <circle cx={820} cy={HORIZON - 230} r={130} fill="#4a3c30" stroke={INK} strokeWidth={6} />
      {Array.from({ length: 8 }, (_, i) => {
        const a = (i / 8) * Math.PI * 2;
        return <line key={i} x1={820} y1={HORIZON - 230} x2={820 + Math.cos(a) * 170} y2={HORIZON - 230 + Math.sin(a) * 170} stroke={INK} strokeWidth={5} opacity={0.6} />;
      })}
      {/* sacks stacked against the left wall */}
      {[0, 1, 2].map((i) => (
        <g key={i}>
          <ellipse cx={170 + i * 14} cy={HORIZON - 40 - i * 78} rx={110} ry={52} fill="#c9a96a" stroke={INK} strokeWidth={6} />
          <line x1={110 + i * 14} y1={HORIZON - 70 - i * 78} x2={230 + i * 14} y2={HORIZON - 70 - i * 78} stroke="#8a6a3f" strokeWidth={4} opacity={0.6} />
        </g>
      ))}
      <HangingLamp x={300} y={HORIZON - 420} r={60} />
      <HangingLamp x={700} y={HORIZON - 460} r={60} />
      <HangingLamp x={980} y={HORIZON - 400} r={52} />
      <Floor from="#7a5a3a" to="#4a3826" line="#2a1e14" spacing={170} />
      {/* flour dust drifting up in the lamp light */}
      {[0, 1, 2, 3].map((i) => { const d = dust(i); return <circle key={i} cx={260 + i * 190} cy={HORIZON - 180 + d.y} r={5} fill="#f4e8c8" opacity={Math.max(0, d.o)} />; })}
    </Svg>
  );
};

const MillFront: React.FC<SetProps> = ({ width, height }) => (
  <Svg width={width} height={height}>
    <rect x={-20} y={1690} width={W + 40} height={250} fill="#5a4530" />
    <rect x={-20} y={1670} width={W + 40} height={34} fill="#8a6a44" />
    {/* a near sack, in front of the cast, foreground depth */}
    <ellipse cx={920} cy={1760} rx={150} ry={80} fill="#c9a96a" stroke={INK} strokeWidth={7} />
  </Svg>
);

export const mill: SetDef = {
  id: "mill",
  description: "A flour mill's floor at night: a big wooden grinding wheel in the back wall, sacks of grain stacked left, three hanging oil lamps throwing warm pools of light, flour dust drifting. Indoor, close quarters.",
  Component: MillBack,
  Foreground: MillFront,
};
