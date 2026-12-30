import type { Hook } from "@lore/shared";
import { must, type Db } from "./db";

/** Saves the hooks of a video in place of the ones it had. */
export async function saveHooks(db: Db, projectId: string, hooks: readonly Hook[]): Promise<void> {
  const rows = hooks.map((h) => ({ project_id: projectId, letter: h.letter, formula: h.formula, spoken: h.spoken, on_screen: h.on_screen, score: h.score, approved: false }));
  must("save hooks", await db.from("hooks").upsert(rows, { onConflict: "project_id,letter" }).select("letter"));
  // A version with fewer hooks must not keep the last ones of the version before it.
  must("clear old hooks", await db.from("hooks").delete().eq("project_id", projectId).not("letter", "in", `(${hooks.map((h) => h.letter).join(",")})`).select("letter"));
}
