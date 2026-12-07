import { z } from "zod";

/** What a new project is: a researched story, about 45 s. The person is not asked; the script step works to these. */
export const DEFAULT_FORMAT = "story";
export const DEFAULT_LENGTH_S = 45;

/** Step 1 of a project: what the video is about. The style and voice come in later steps. */
export const IdeaStepSchema = z.object({
  idea: z.string().trim().min(3, "Say what the video is about.").max(1000, "Keep the idea under 1000 characters."),
});
export type IdeaStep = z.infer<typeof IdeaStepSchema>;

/** The title a project has before its idea is written. */
export const DRAFT_TITLE = "Untitled video";

/** A short title from the idea: its first sentence, cut at a word boundary. */
export function titleFromIdea(idea: string, max = 80): string {
  const first = (idea.trim().split(/(?<=[.!?])\s|\n/)[0] ?? "").trim().replace(/[.!?]+$/, "");
  if (first.length <= max) return first || "Untitled";
  const cut = first.slice(0, max);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), 20)).trim()}…`;
}
