// The four lights of the pack: which grade, which fog, how the 2D puppet / toon cards are lit, and the colours of the
// contact shadows. Numbers come straight from the engine's compositions (Lawson.tsx, Pocky Day, ProTest.tsx):
// Lawson's night / dusk / day card settings, the firelit tint for golden.
import type { LightId } from "./types";

type C3 = [number, number, number];

export interface LightLook {
  /** which engine grade (grade.ts has "day" and "golden") */
  grade: "day" | "golden";
  /** CHAR uniforms (toon cards) */
  char: { tint: C3; shade: number; grad: number; bodyGrad: number; sideTint: C3 };
  /** CARD_K gain */
  gain: number;
  /** puppet lighting: ambient (shadow colour) + rim */
  amb: string;
  rim: string;
  rimK: number;
  /** multiply colour of the foot blob on the ground */
  contact: string;
  /** scene fog colour (near/far come from the set: interiors are short, streets long) */
  fog: string;
  /** background behind everything */
  background: string;
}

export const LIGHT_LOOKS: Record<LightId, LightLook> = {
  day: {
    grade: "day",
    char: { tint: [1.0, 0.97, 0.93], shade: 0.88, grad: 0.06, bodyGrad: 0.14, sideTint: [0.92, 0.9, 0.96] },
    gain: 1.04, amb: "#7a80a8", rim: "#f4f6ff", rimK: 0.5, contact: "#7a7896", fog: "#e8e6e0", background: "#cfe0ee",
  },
  golden: {
    grade: "golden",
    char: { tint: [1.0, 0.86, 0.72], shade: 0.9, grad: 0.08, bodyGrad: 0.16, sideTint: [0.8, 0.74, 0.92] },
    gain: 1.06, amb: "#5a4a78", rim: "#ffb070", rimK: 0.9, contact: "#5a4050", fog: "#efb489", background: "#e9a98a",
  },
  dusk: {
    grade: "golden",
    char: { tint: [1.0, 0.9, 0.8], shade: 0.88, grad: 0.08, bodyGrad: 0.16, sideTint: [0.8, 0.8, 0.98] },
    gain: 1.08, amb: "#5a4a78", rim: "#ffc890", rimK: 0.9, contact: "#5a4050", fog: "#6a5a8a", background: "#4a4070",
  },
  night: {
    grade: "golden",
    char: { tint: [1.0, 0.94, 0.9], shade: 0.86, grad: 0.1, bodyGrad: 0.2, sideTint: [0.8, 0.78, 0.96] },
    gain: 1.12, amb: "#4a3a6a", rim: "#d0e4ff", rimK: 0.9, contact: "#2a1a3a", fog: "#1e1a3a", background: "#0f1024",
  },
};

/** Fog distances: interiors are short so the room edge never shows; streets run long. */
export const FOG_RANGE = { indoor: [16, 40], outdoor: [60, 300] } as const;
