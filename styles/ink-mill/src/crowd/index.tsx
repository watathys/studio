import React from "react";
import { useCurrentFrame } from "remotion";
import type { CrowdDef, CrowdProps } from "@lore/style-sdk";
import { H, HORIZON, INK, W } from "../art";

const COATS = ["#5a4530", "#2f4f8c", "#6a5a3f", "#4a3a5a", "#3f6a5a"];

/** Background villagers: small, neutral, walking at a normal pace far behind the cast. */
const Walkers: React.FC<CrowdProps> = ({ width, height }) => {
  const frame = useCurrentFrame();
  const people = Array.from({ length: 7 }, (_, i) => {
    const dir = i % 2 ? 1 : -1;
    const pace = 1.6 + (i % 3) * 0.3;
    const span = W + 240;
    const x = (((i * 211 + dir * frame * pace) % span) + span) % span - 120;
    return { x, y: HORIZON + 40 + (i % 3) * 34, s: 0.78 + (i % 3) * 0.16, dir, coat: COATS[i % COATS.length]!, swing: Math.sin(frame / 5 + i) * 7 };
  });
  return (
    <svg width={width} height={height} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" style={{ display: "block" }}>
      {people.map((p, i) => (
        <g key={i} transform={`translate(${p.x} ${p.y}) scale(${p.s * p.dir} ${p.s})`}>
          <ellipse cx={0} cy={4} rx={26} ry={6} fill={INK} opacity={0.2} />
          <line x1={-6} y1={-50} x2={-6 - p.swing} y2={0} stroke="#2a2434" strokeWidth={12} strokeLinecap="round" />
          <line x1={8} y1={-50} x2={8 + p.swing} y2={0} stroke="#2a2434" strokeWidth={12} strokeLinecap="round" />
          <rect x={-20} y={-128} width={40} height={84} rx={18} fill={p.coat} />
          <circle cx={0} cy={-148} r={18} fill="#d9a77f" />
        </g>
      ))}
    </svg>
  );
};

export const crowds: CrowdDef[] = [
  { id: "villagers", description: "Villagers far behind the cast on the lane, walking at a normal pace in both directions. Faces neutral. Use on wide shots of the lane.", Component: Walkers },
];
