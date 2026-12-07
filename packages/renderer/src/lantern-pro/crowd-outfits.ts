// Toon-card outfits for the crowd catalog (needs the toon engine, so only loaded where something is drawn).
import { SKINS, type Outfit } from "../engine/toon";
import type { CrowdDef } from "./types";

const pick = <T,>(a: T[], i: number) => a[((i % a.length) + a.length) % a.length]!;
const COATS = ["#3f6fb5", "#8c3b4a", "#5d7a3a", "#b5653f", "#2f5f6a", "#7b5ac9", "#d9a441", "#c25a7a"];
const DARK = ["#2e3038", "#3a3440", "#2a3450", "#4a4e58", "#3a3a44"];
const BRIGHT = ["#f0a040", "#d4232a", "#2a6ac8", "#f4c95d", "#4a8a5a", "#e86a8a"];
const HAIR = ["#1a1a1e", "#3a2a22", "#5a3a26", "#8a5a32", "#c8c8d0", "#2a2024"];

const base = (i: number): Outfit => ({ jacket: "#888", pants: "#3b3f52", boots: "#2a2a30", skin: pick(SKINS, i), hair: pick(HAIR, i * 3 + 1) });

export function crowdOutfit(kind: CrowdDef["outfits"], i: number): Outfit {
  const o = base(i);
  switch (kind) {
    case "commuters": return { ...o, jacket: pick(DARK, i), pants: pick(DARK, i + 2), hat: i % 3 === 0 ? "hair" : null, collar: "round", collarCol: "#f4f2ea" };
    case "tourists": return { ...o, jacket: pick(BRIGHT, i), pants: "#3a4a6a", boots: "#f4f2ec", hat: "cap", cap: pick(BRIGHT, i + 3), collar: "round", collarCol: pick(BRIGHT, i) };
    case "office": return { ...o, jacket: i % 2 ? "#f4f2ea" : pick(DARK, i), pants: pick(DARK, i + 1), hat: null, collar: "v", collarCol: "#4a86c8" };
    case "ward": return { ...o, jacket: i % 2 ? "#f6f6f2" : pick(COATS, i), pants: i % 2 ? "#e8f0f4" : "#3b3f52", collar: "round", collarCol: "#8ab0d8" };
    case "family": return { ...o, jacket: pick(COATS, i + 2), pants: "#4a3a3a", boots: "#e8e0d0", build: i === 3 ? "kid" : "adult" };
    case "workers": return { ...o, jacket: "#7ab0d8", pants: "#7ab0d8", boots: "#2a2a30", hat: "cap", cap: "#f4f2ec", collar: "round", collarCol: "#ffffff" };
    case "shoppers":
    default: return { ...o, jacket: pick(COATS, i), hat: i % 4 === 1 ? "hair" : null, collar: "round", collarCol: "#f4f2ea" };
  }
}
