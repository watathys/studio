// How a peaceful film moves. The camera drifts at one slow, even speed, like somebody looking round a room, and never
// shakes, tilts or snaps. A steady film moves the same way, only quicker (TEMPO). A closer view is a quiet cut; only going wider or sideways is a move, because nothing creeps in.
import type { Pace } from "@lore/shared";
import type { FlatRig, View } from "./camera";
import { clamp, easeInOut, lerp } from "./geom";

/** How quick a soft film is: 1 = peaceful. A lively film does not move this way at all. */
export const TEMPO: Readonly<Record<Pace, number>> = { calm: 1, steady: 1.7, lively: 1 };
/** Sliding over to another view takes this long in a peaceful film, seconds. */
export const GLIDE_OVER = 1.3;
/** Nobody comes closer than this in a peaceful film. */
export const CALM_CLOSE = 2.1;
/** A move to a view more than this much closer is a cut instead. */
export const CLOSER = 1.02;

export interface CalmOffset { dx: number; dy: number; zoom: number; par: number; view?: View }

const DRIFT = 34; // screen pixels a second

/** One named move, `s` seconds into the shot, as screen pixels away from the view. */
export function calmMove(r: FlatRig, s: number): CalmOffset {
  const D = Math.max(0.3, r.b - r.a);
  const u = s / D;
  const k = 0.75 + 0.5 * clamp(r.k);
  const tempo = r.tempo ?? 1;
  const drift = r.side * DRIFT * tempo * k * D * (0.5 - u);
  const o: CalmOffset = { dx: drift, dy: 0, zoom: 1, par: 1.2 };
  switch (r.move) {
    case "punch_in": return s < r.beat - r.a ? { ...o, zoom: 0.8 } : o; // a wider look first, then a quiet cut
    case "pull_out": return { ...o, dx: drift * 0.4, zoom: 1 + 0.2 * k * (1 - easeInOut(u)) };
    case "crane_down": return { ...o, dx: drift * 0.3, dy: -150 * k * (1 - easeInOut(u / 0.85)) };
    case "crane_up": return { ...o, dx: drift * 0.3, dy: 110 * k * (0.5 - u) };
    case "tilt_reveal": {
      const go = Math.min(1.2 / tempo, D * 0.42);
      const first = r.first ?? { ...r.view, y: r.view.y - 200 / r.view.zoom };
      if (s < go || r.view.zoom > first.zoom * CLOSER) return s < go ? { ...o, view: first } : o;
      const q = easeInOut(((s - go) / GLIDE_OVER) * tempo);
      return { ...o, view: { x: lerp(first.x, r.view.x, q), y: lerp(first.y, r.view.y, q), zoom: first.zoom * Math.pow(r.view.zoom / first.zoom, q) } };
    }
    case "orbit": return { ...o, dx: r.side * k * (36 * Math.cos(Math.PI * u) + 30 * (1 - 2 * u)), par: 1.8 };
    case "track": return { ...o, dx: drift * 1.7, par: 1.5 };
    case "swoop": return { ...o, dy: -60 * k * (0.5 - u) };
    default: return o;
  }
}
