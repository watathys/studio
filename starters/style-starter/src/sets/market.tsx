import React from "react";
import { useCurrentFrame } from "remotion";
import type { SetDef, SetProps } from "@lore/style-sdk";
import { Awning, Floor, Gradient, HORIZON, INK, SignText, Svg, W } from "../art";

/** An evening market street: stalls with striped awnings, string lights, cobbled floor. */
const MarketBack: React.FC<SetProps> = ({ width, height }) => {
  const frame = useCurrentFrame();
  return (
    <Svg width={width} height={height}>
      <defs><Gradient id="m-sky" from="#f6c58e" to="#f7e3c3" /></defs>
      <rect width={W} height={HORIZON + 4} fill="url(#m-sky)" />
      {[60, 330, 600, 870].map((x, i) => (
        <g key={x}>
          <rect x={x} y={HORIZON - 420 - (i % 2) * 70} width={260} height={420 + (i % 2) * 70} fill={["#c98f6b", "#b87a5a", "#d4a07a", "#bf8566"][i]} />
          <rect x={x + 40} y={HORIZON - 340 - (i % 2) * 70} width={60} height={90} fill="#ffe3a8" opacity={0.9} />
          <rect x={x + 150} y={HORIZON - 340 - (i % 2) * 70} width={60} height={90} fill="#ffe3a8" opacity={0.9} />
        </g>
      ))}
      <Floor from="#a8745a" to="#86584a" line="#5c3b33" />
      <Awning x={40} y={HORIZON - 190} w={460} h={90} a="#e8553d" b="#fff0d8" />
      <rect x={60} y={HORIZON - 100} width={420} height={110} fill="#7a4a36" />
      <SignText x={270} y={HORIZON - 215} size={44}>FRESH FRUIT</SignText>
      <Awning x={580} y={HORIZON - 190} w={460} h={90} a="#2f7d6d" b="#fff0d8" />
      <rect x={600} y={HORIZON - 100} width={420} height={110} fill="#7a4a36" />
      {[0, 1, 2, 3, 4].map((i) => <circle key={i} cx={110 + i * 80} cy={HORIZON - 112} r={30} fill={["#e8553d", "#f2a33c", "#7bb661", "#e8553d", "#f2a33c"][i]} />)}
      {/* string lights: they twinkle slowly, driven by the frame so every render is the same */}
      <path d={`M0,${HORIZON - 520} Q${W / 2},${HORIZON - 380} ${W},${HORIZON - 520}`} fill="none" stroke={INK} strokeWidth={4} />
      {Array.from({ length: 12 }, (_, i) => {
        const t = (i + 0.5) / 12;
        const y = (1 - t) * (1 - t) * (HORIZON - 520) + 2 * t * (1 - t) * (HORIZON - 380) + t * t * (HORIZON - 520);
        return <circle key={i} cx={t * W} cy={y + 14} r={12} fill="#ffe08a" opacity={0.75 + 0.25 * Math.sin(frame / 12 + i)} />;
      })}
    </Svg>
  );
};

/** Drawn in front of the cast, so the frame has depth: the edge of a crate of fruit and an awning pole. */
const MarketFront: React.FC<SetProps> = ({ width, height }) => (
  <Svg width={width} height={height}>
    <rect x={-40} y={1640} width={360} height={320} rx={16} fill="#8d5b3f" />
    {[0, 1, 2].map((i) => <rect key={i} x={-40} y={1680 + i * 80} width={360} height={14} fill="#6d412c" />)}
    {[0, 1, 2, 3].map((i) => <circle key={i} cx={20 + i * 70} cy={1630} r={44} fill={["#f2a33c", "#e8553d", "#7bb661", "#f2a33c"][i]} />)}
    <rect x={1010} y={900} width={30} height={1100} fill={INK} opacity={0.9} />
  </Svg>
);

export const market: SetDef = {
  id: "market",
  description: "Evening market street: striped-awning fruit stalls, string lights, cobbles. Busy, warm, a place people pass through.",
  Component: MarketBack,
  Foreground: MarketFront,
};
