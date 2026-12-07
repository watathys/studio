import type { Shot } from "../schemas/shotlist/shotlist";
import type { PartShots } from "./types";

/** Times closer than 1 ms are the same instant (JSON floats, frame rounding). */
export const EPS = 1e-3;

export const fmt = (seconds: number) => `${seconds.toFixed(2)} s`;

export const groupByPart = (shots: Shot[]): PartShots => {
  const map: PartShots = new Map();
  for (const shot of shots) {
    const list = map.get(shot.part) ?? [];
    list.push(shot);
    map.set(shot.part, list);
  }
  for (const list of map.values()) list.sort((a, b) => a.start - b.start);
  return map;
};

/** Every pair of shots a viewer sees back to back: inside each part, and the last hook shot into the first body shot. */
export const consecutivePairs = (parts: PartShots): { prev: Shot; next: Shot; label: string }[] => {
  const pairs: { prev: Shot; next: Shot; label: string }[] = [];
  for (const [part, list] of parts) {
    for (let i = 1; i < list.length; i++) pairs.push({ prev: list[i - 1]!, next: list[i]!, label: part });
  }
  const body = parts.get("body");
  const firstBody = body?.[0];
  if (firstBody) {
    for (const [part, list] of parts) {
      const lastHook = part === "body" ? undefined : list[list.length - 1];
      if (lastHook) pairs.push({ prev: lastHook, next: firstBody, label: `${part} into body` });
    }
  }
  return pairs;
};

export const quoteList = (ids: string[]) => (ids.length ? ids.map((i) => `"${i}"`).join(", ") : "(none defined)");
