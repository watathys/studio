// The village lane outside the mill, at dusk: low stone houses, a lamppost, the mill's own lit window at the end.
import React from "react";
import { useCurrentFrame } from "remotion";
import type { SetDef, SetProps } from "@lore/style-sdk";
import { Floor, Gradient, HangingLamp, HORIZON, INK, SignText, Svg, W, Window } from "../art";

const LaneBack: React.FC<SetProps> = ({ width, height }) => {
  const frame = useCurrentFrame();
  const flicker = 0.9 + Math.sin(frame / 9) * 0.06;
  return (
    <Svg width={width} height={height}>
      <defs><Gradient id="lane-sky" from="#3a3568" to="#201a3a" /></defs>
      <rect width={W} height={HORIZON + 4} fill="url(#lane-sky)" />
      {/* low stone houses either side, a lit window each */}
      <rect x={0} y={HORIZON - 420} width={300} height={424} fill="#3a3240" />
      <Window x={70} y={HORIZON - 300} w={150} h={150} glass="#ffdf9a" />
      <rect x={W - 300} y={HORIZON - 360} width={300} height={364} fill="#322a38" />
      <Window x={W - 230} y={HORIZON - 260} w={150} h={150} glass="#2a2436" />
      {/* the mill at the end of the lane, its window glowing */}
      <rect x={380} y={HORIZON - 520} width={320} height={524} fill="#282030" />
      <Window x={460} y={HORIZON - 360} w={160} h={160} glass="#ffcf7a" />
      <SignText x={540} y={HORIZON - 400} size={40}>MILL</SignText>
      <g opacity={flicker}><HangingLamp x={190} y={HORIZON - 60} r={46} /></g>
      <line x1={190} y1={HORIZON - 106} x2={190} y2={HORIZON + 40} stroke={INK} strokeWidth={10} />
      <Floor from="#4a4258" to="#2c2638" line="#161222" spacing={160} />
    </Svg>
  );
};

const LaneFront: React.FC<SetProps> = ({ width, height }) => (
  <Svg width={width} height={height}>
    <rect x={-20} y={1700} width={W + 40} height={240} fill="#201c2a" />
    <rect x={-20} y={1680} width={W + 40} height={30} fill="#3a3448" />
  </Svg>
);

export const lane: SetDef = {
  id: "lane",
  description: "The village lane at dusk outside the mill: low stone houses with lit windows either side, a lamppost, the mill at the far end with its own window glowing. Outdoor, quiet, blue-violet light.",
  Component: LaneBack,
  Foreground: LaneFront,
};
