import type { LightDef, LightGrade } from "./types";

/** The grade for a light id. Unknown ids get no grade (the picture is left as drawn). */
export function gradeFor(lights: LightDef[], id: string): LightGrade {
  const def = lights.find((l) => l.id === id);
  return { id, ...(def?.grade ?? {}) };
}
