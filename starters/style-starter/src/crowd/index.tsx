import React from "react";
import { useCurrentFrame } from "remotion";
import type { CrowdDef, CrowdProps } from "@lore/style-sdk";
import { H, HORIZON, INK, W } from "../art";

const COATS = ["#9b6a4f", "#4f6f9b", "#8a9b4f", "#9b4f6f", "#6f4f9b", "#4f9b8a", "#c28a3c"];

/**
 * Background people: small, neutral (no faces), walking at a normal pace along the far side of the floor. Each one's
 * position is a function of the frame, so every render draws the same crowd.
 */
const Walkers: React.FC<CrowdProps> = ({ width, height }) => {
  const frame = useCurrentFrame();
  const people = Array.from({ length: 9 }, (_, i) => {
    const dir = i % 2 ? 1 : -1;
    const pace = 1.7 + (i % 3) * 0.35; // pixels per frame: a normal walking pace at this distance
    const span = W + 240;
    const x = (((i * 197 + dir * frame * pace) % span) + span) % span - 120;
    return { x, y: HORIZON + 40 + (i % 3) * 38, s: 0.8 + (i % 3) * 0.18, dir, coat: COATS[i % COATS.length]!, swing: Math.sin(frame / 5 + i) * 7 };
  });
  return (
    <svg width={width} height={height} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" style={{ display: "block" }}>
      {people.map((p, i) => (
        <g key={i} transform={`translate(${p.x} ${p.y}) scale(${p.s * p.dir} ${p.s})`}>
          <ellipse cx={0} cy={4} rx={26} ry={6} fill={INK} opacity={0.18} />
          <line x1={-6} y1={-50} x2={-6 - p.swing} y2={0} stroke="#3b3646" strokeWidth={12} strokeLinecap="round" />
          <line x1={8} y1={-50} x2={8 + p.swing} y2={0} stroke="#3b3646" strokeWidth={12} strokeLinecap="round" />
          <rect x={-20} y={-128} width={40} height={84} rx={18} fill={p.coat} />
          <circle cx={0} cy={-148} r={18} fill="#d9a77f" />
        </g>
      ))}
    </svg>
  );
};

export const crowds: CrowdDef[] = [
  { id: "walkers", description: "Passers-by far behind the cast, walking at a normal pace in both directions. Faces neutral. Use on wide shots of busy places.", Component: Walkers },
];
