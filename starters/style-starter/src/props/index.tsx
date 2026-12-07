import React from "react";
import type { PropDef } from "@lore/style-sdk";
import { INK } from "../art";

const Box: React.FC<{ width: number; height: number; children: React.ReactNode }> = ({ width, height, children }) => (
  <svg width={width} height={height} viewBox="0 0 200 200" style={{ overflow: "visible" }}>{children}</svg>
);

export const props: PropDef[] = [
  {
    id: "crate", kind: "world", size: [260, 220],
    description: "A wooden crate stacked with fruit: market stock, something to sit or stand behind.",
    Component: ({ width, height }) => (
      <Box width={width} height={height}>
        <rect x={20} y={80} width={160} height={110} rx={10} fill="#8d5b3f" />
        {[0, 1, 2].map((i) => <rect key={i} x={20} y={100 + i * 32} width={160} height={8} fill="#6d412c" />)}
        {[0, 1, 2].map((i) => <circle key={i} cx={55 + i * 45} cy={76} r={26} fill={["#e8553d", "#f2a33c", "#7bb661"][i]} />)}
      </Box>
    ),
  },
  {
    id: "stool", kind: "world", size: [200, 230],
    description: "A low wooden stool.",
    Component: ({ width, height }) => (
      <Box width={width} height={height}>
        <rect x={40} y={90} width={120} height={22} rx={10} fill="#a8745a" />
        <rect x={56} y={110} width={14} height={80} fill="#7a4a36" /><rect x={130} y={110} width={14} height={80} fill="#7a4a36" />
      </Box>
    ),
  },
  {
    id: "plant", kind: "world", size: [220, 300],
    description: "A big potted plant: green leaves in a terracotta pot. Good foreground dressing.",
    Component: ({ width, height }) => (
      <Box width={width} height={height}>
        {[-40, -15, 10, 35].map((r, i) => <ellipse key={i} cx={100 + r * 0.8} cy={60} rx={20} ry={56} fill={["#4f9a63", "#3f8453", "#5fae72", "#468f5a"][i]} transform={`rotate(${r} 100 120)`} />)}
        <path d="M54,120 h92 l-12,70 h-68 z" fill="#c4683f" />
        <rect x={50} y={112} width={100} height={16} rx={6} fill="#d9794d" />
      </Box>
    ),
  },
  {
    id: "lantern", kind: "both", size: [180, 260],
    description: "A paper lantern on a short stick: warm glow. Carried by hand or hung on a post.",
    Component: ({ width, height, frame }) => (
      <Box width={width} height={height}>
        <line x1={100} y1={10} x2={100} y2={44} stroke={INK} strokeWidth={6} />
        <ellipse cx={100} cy={100} rx={54 + Math.sin(frame / 20) * 2} ry={64} fill="#f27a3c" />
        <ellipse cx={100} cy={100} rx={40} ry={52} fill="#ffb865" opacity={0.7} />
        <rect x={72} y={36} width={56} height={12} rx={5} fill={INK} /><rect x={72} y={152} width={56} height={12} rx={5} fill={INK} />
      </Box>
    ),
  },
  {
    id: "teacup", kind: "held", size: [140, 140],
    description: "A small teacup with a saucer and a curl of steam. Held in one hand.",
    Component: ({ width, height }) => (
      <Box width={width} height={height}>
        <path d="M50,90 h100 q0,60 -50,60 q-50,0 -50,-60 z" fill="#f4ecdc" stroke={INK} strokeWidth={5} />
        <path d="M150,100 q30,0 20,25 q-6,14 -22,12" fill="none" stroke={INK} strokeWidth={5} />
        <ellipse cx={100} cy={156} rx={64} ry={10} fill="#d9cdb7" />
        <path d="M86,70 q-12,-18 0,-30 M114,72 q-12,-18 0,-30" fill="none" stroke="#fff" strokeWidth={6} strokeLinecap="round" opacity={0.7} />
      </Box>
    ),
  },
  {
    id: "parcel", kind: "both", size: [160, 160],
    description: "A brown paper parcel tied with string. The thing being delivered, hidden or opened.",
    Component: ({ width, height }) => (
      <Box width={width} height={height}>
        <rect x={30} y={60} width={140} height={110} rx={8} fill="#c8a06b" />
        <rect x={92} y={60} width={16} height={110} fill="#8a6a3f" /><rect x={30} y={106} width={140} height={14} fill="#8a6a3f" />
        <path d="M100,60 q-24,-30 -30,-8 q4,14 30,8 q26,6 30,-8 q-6,-22 -30,8" fill="none" stroke="#8a6a3f" strokeWidth={6} />
      </Box>
    ),
  },
];
