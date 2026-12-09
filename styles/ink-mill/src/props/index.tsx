import React from "react";
import { useCurrentFrame } from "remotion";
import type { PropDef } from "@lore/style-sdk";
import { INK } from "../art";

const Box: React.FC<{ width: number; height: number; children: React.ReactNode }> = ({ width, height, children }) => (
  <svg width={width} height={height} viewBox="0 0 200 200" style={{ overflow: "visible" }}>{children}</svg>
);

export const props: PropDef[] = [
  {
    id: "grain_sack",
    kind: "world",
    size: [240, 190],
    description: "A tied sack of grain, sitting on the floor: mill stock, something to stack or carry.",
    Component: ({ width, height }) => (
      <Box width={width} height={height}>
        <ellipse cx={100} cy={120} rx={78} ry={56} fill="#c9a96a" stroke={INK} strokeWidth={6} />
        <path d="M60,74 q40,-28 80,0" fill="none" stroke="#8a6a3f" strokeWidth={6} />
        <line x1={78} y1={100} x2={122} y2={100} stroke="#8a6a3f" strokeWidth={4} opacity={0.6} />
      </Box>
    ),
  },
  {
    id: "oil_lantern",
    kind: "both",
    size: [160, 220],
    description: "A small oil lantern on a ring handle: warm steady glow. Carried by hand or hung on a post.",
    Component: ({ width, height }) => {
      const frame = useCurrentFrame();
      const flick = 1 + Math.sin(frame / 7) * 0.04;
      return (
        <Box width={width} height={height}>
          <ellipse cx={100} cy={40} rx={10} ry={10} fill="none" stroke={INK} strokeWidth={6} />
          <line x1={100} y1={50} x2={100} y2={70} stroke={INK} strokeWidth={5} />
          <circle cx={100} cy={118} r={44 * flick} fill="#ffb35a" opacity={0.25} />
          <rect x={64} y={76} width={72} height={84} rx={14} fill="#2a2430" />
          <ellipse cx={100} cy={118} rx={26} ry={34} fill="#ffcf7a" />
          <rect x={64} y={70} width={72} height={10} rx={4} fill={INK} />
          <rect x={64} y={156} width={72} height={10} rx={4} fill={INK} />
        </Box>
      );
    },
  },
  {
    id: "flour_scoop",
    kind: "held",
    size: [140, 140],
    description: "A wooden scoop heaped with flour. Held in one hand.",
    Component: ({ width, height }) => (
      <Box width={width} height={height}>
        <path d="M40,100 q10,-40 60,-40 q50,0 60,40 q-10,30 -60,30 q-50,0 -60,-30 z" fill="#8a6a3f" stroke={INK} strokeWidth={5} />
        <ellipse cx={100} cy={82} rx={52} ry={22} fill="#f4ead0" />
        <line x1={150} y1={100} x2={190} y2={120} stroke="#6a4e2c" strokeWidth={10} strokeLinecap="round" />
      </Box>
    ),
  },
];
