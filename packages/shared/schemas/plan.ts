import { z } from "zod";
import { PartSchema } from "./shotlist/parts";

/** Private buckets of the plan step. */
export const RENDER_BUCKET = "renders";
export const STYLE_REFERENCE_BUCKET = "style-references";

/** Where the stills of one shot list version live inside RENDER_BUCKET. This is also `renders.path` of a `still` render. */
export const stillsFolder = (projectId: string, version: number) => `${projectId}/stills/v${version}`;
export const STILLS_MANIFEST = "manifest.json";

/**
 * Written by the render worker next to the stills (`manifest.json`): the contact sheets, and which shot sits
 * in which tile (left to right, then top to bottom) so the planner can tell Claude what it is looking at.
 */
export const StillsManifestSchema = z.object({
  pages: z
    .array(
      z.object({
        /** File name inside the folder, e.g. `sheet-1.jpg`. */
        file: z.string().min(1),
        columns: z.number().int().positive(),
        tiles: z.array(z.object({ shot_id: z.string(), part: PartSchema, frame: z.number().int().nonnegative() })).min(1),
      }),
    )
    .min(1),
});
export type StillsManifest = z.infer<typeof StillsManifestSchema>;

/** `jobs.result` of a finished `plan` job. */
export const PlanJobResultSchema = z.object({
  /** Every version this run saved, oldest first. */
  versions: z.array(z.number().int().positive()).min(1),
  /** The version the user sees as draft 1. */
  final_version: z.number().int().positive(),
  /** Whether the self-critique loop ran (it is skipped when the stills worker does not answer). */
  critiqued: z.boolean(),
});
export type PlanJobResult = z.infer<typeof PlanJobResultSchema>;
