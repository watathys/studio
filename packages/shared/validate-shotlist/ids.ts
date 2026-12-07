import type { StyleCatalog } from "../schemas/stylepack";
import type { Shot } from "../schemas/shotlist/shotlist";
import { quoteList } from "./helpers";
import type { ShotListError } from "./types";

/** Every id a shot uses must exist in the style pack's catalog. */
export function checkIds(shots: Shot[], catalog: StyleCatalog): ShotListError[] {
  const errors: ShotListError[] = [];
  const valid = (category: keyof StyleCatalog) => catalog[category].map((e) => e.id);

  const check = (shot: Shot, what: string, category: keyof StyleCatalog, id: string | undefined) => {
    if (id === undefined) return;
    const ids = valid(category);
    if (!ids.includes(id)) {
      errors.push({
        rule: "unknown-id",
        shots: [shot.id],
        message: `Shot ${shot.id} (${shot.part}): unknown ${what} "${id}". Valid ${category}: ${quoteList(ids)}.`,
      });
    }
  };

  const seen = new Set<string>();
  for (const shot of shots) {
    if (seen.has(shot.id)) {
      errors.push({ rule: "duplicate-shot-id", shots: [shot.id], message: `Shot id "${shot.id}" is used more than once.` });
    }
    seen.add(shot.id);

    check(shot, "set", "sets", shot.set);
    check(shot, "light", "lights", shot.light);
    check(shot, "crowd", "crowds", shot.crowd);
    check(shot, "camera move", "cameraMoves", shot.camera.move);
    for (const c of shot.cast) {
      check(shot, "character", "characters", c.char);
      check(shot, `pose for ${c.char}`, "poses", c.pose);
      check(shot, `face for ${c.char}`, "faces", c.face);
      check(shot, `held prop for ${c.char}`, "props", c.holds);
    }
    for (const p of shot.props ?? []) check(shot, "prop", "props", p.id);
  }
  return errors;
}
