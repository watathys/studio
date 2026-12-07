import React from "react";
import { useCurrentFrame } from "remotion";
import type { SetDef, SetProps } from "@lore/style-sdk";
import { Floor, Gradient, HORIZON, INK, Svg, W, Window } from "../art";

const KitchenBack: React.FC<SetProps> = ({ width, height }) => {
  const frame = useCurrentFrame();
  const steam = (i: number) => ({ y: -((frame * 1.2 + i * 40) % 160), o: 0.5 - ((frame * 1.2 + i * 40) % 160) / 320 });
  return (
    <Svg width={width} height={height}>
      <defs><Gradient id="k-wall" from="#f3d9b1" to="#e9c796" /></defs>
      <rect width={W} height={HORIZON + 4} fill="url(#k-wall)" />
      {Array.from({ length: 9 }, (_, i) => <line key={i} x1={i * 130} x2={i * 130} y1={0} y2={HORIZON} stroke="#d9b684" strokeWidth={3} />)}
      <Window x={90} y={HORIZON - 560} w={300} h={300} />
      {/* shelf with jars */}
      <rect x={520} y={HORIZON - 470} width={500} height={16} fill="#7a4a36" />
      {[0, 1, 2, 3].map((i) => <rect key={i} x={550 + i * 115} y={HORIZON - 560} width={80} height={90} rx={12} fill={["#e8a33c", "#c4533d", "#7bb661", "#d98a4a"][i]} />)}
      {/* hanging pots */}
      <line x1={560} x2={1000} y1={HORIZON - 700} y2={HORIZON - 700} stroke={INK} strokeWidth={6} />
      {[0, 1, 2].map((i) => <g key={i}><line x1={620 + i * 150} y1={HORIZON - 700} x2={620 + i * 150} y2={HORIZON - 640} stroke={INK} strokeWidth={4} /><ellipse cx={620 + i * 150} cy={HORIZON - 610} rx={52} ry={42} fill="#8b8f99" /></g>)}
      <Floor from="#b9805f" to="#946049" line="#6a4234" spacing={180} />
      {/* the stove, with a pot that steams */}
      <rect x={640} y={HORIZON - 150} width={400} height={170} fill="#4a4251" />
      <rect x={690} y={HORIZON - 230} width={200} height={90} rx={14} fill="#c9ccd4" />
      {[0, 1, 2].map((i) => { const s = steam(i); return <ellipse key={i} cx={730 + i * 50} cy={HORIZON - 250 + s.y} rx={18} ry={26} fill="#fff" opacity={s.o} />; })}
    </Svg>
  );
};

const KitchenFront: React.FC<SetProps> = ({ width, height }) => (
  <Svg width={width} height={height}>
    <rect x={-20} y={1700} width={W + 40} height={260} fill="#8a5a3f" />
    <rect x={-20} y={1680} width={W + 40} height={40} fill="#d9ad7c" />
    <rect x={820} y={1560} width={160} height={130} rx={18} fill="#e9eef2" />
    <rect x={850} y={1520} width={100} height={50} rx={8} fill="#c9d2da" />
  </Svg>
);

export const kitchen: SetDef = {
  id: "kitchen",
  description: "A small warm kitchen: window, hanging pots, a stove with steam. Where food, family and quiet conversations happen.",
  Component: KitchenBack,
  Foreground: KitchenFront,
};
