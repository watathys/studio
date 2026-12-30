import type Anthropic from "@anthropic-ai/sdk";
import { aimSeconds, hookLettersOf, hookPart, PACE_RULES, paceFor, type StyleCatalog, type World } from "@lore/shared";
import { cachedBlock } from "../clients/anthropic";
import { PLANNER_RULES, paceText } from "./rules";
import { partEnd } from "./normalize";
import type { PlanProject, TimedWord } from "./types";

const MAX_GUIDE_CHARS = 24_000;

/** The catalog as `id: description` lines, one section per category. */
export function catalogText(catalog: StyleCatalog): string {
  return (Object.keys(catalog) as (keyof StyleCatalog)[])
    .map((k) => `### ${k}\n${catalog[k].map((e) => `- ${e.id}: ${e.description}`).join("\n")}`)
    .join("\n\n");
}

/** What was drawn for this video, and that it comes first. */
export function worldText(world: World): string {
  const lines = (of: readonly { id: string; description: string }[]) => of.map((e) => `- ${e.id}: ${e.description}`).join("\n");
  const about = world.places.map((p) => `- ${p.id}: ${p.description} (${{ stand: "people stand in it", sit: "people sit at the desk", behind: "people stand behind the counter", lie: "the first person lies in the bed" }[p.people]}${p.board ? "" : "; no board, so no sign here"})`).join("\n");
  return `# Drawn for this video
These places, objects and people were designed for this script. They are part of the catalog: use their ids like any other. Use them FIRST. A place from the style's own catalog is only for a line that really happens in such a place and has none here; never fall back on a general room.

### sets
${about}

### props
${lines(world.objects) || "(none)"}

### characters
${lines(world.people) || "(none)"}`;
}

/** System blocks: the rules, the style pack's catalog and its guide, all cached, then the pace and what was drawn for this video. */
export function systemBlocks(project: Pick<PlanProject, "pack" | "styleSlug" | "world" | "pace" | "camera">): Anthropic.TextBlockParam[] {
  const guide = project.pack.guideMd.trim().slice(0, MAX_GUIDE_CHARS);
  return [
    cachedBlock(PLANNER_RULES[paceFor(project.styleSlug, project.pace)]),
    cachedBlock(`# Catalog for style "${project.styleSlug}"\nUse only these ids.\n\n${catalogText(project.pack.catalog)}`),
    ...(guide ? [cachedBlock(`# Style guide for "${project.styleSlug}"\n\n${guide}`)] : []),
    ...(project.pace ? [{ type: "text" as const, text: paceText(paceFor(project.styleSlug, project.pace), project.camera) }] : []),
    ...(project.world ? [{ type: "text" as const, text: worldText(project.world) }] : []),
  ];
}

const endsSentence = (w: string) => /[.!?…]["')\]]*$/.test(w);
const t = (n: number) => n.toFixed(2);

/** Words with their start times, one sentence per line: `0.00 It  0.21 sold ...`. */
export function timingText(words: TimedWord[]): string {
  const lines: string[] = [];
  let current: string[] = [];
  for (const w of words) {
    current.push(`${t(w.s)} ${w.w}`);
    if (endsSentence(w.w)) {
      lines.push(current.join("  "));
      current = [];
    }
  }
  if (current.length) lines.push(current.join("  "));
  return lines.join("\n");
}

/** The user message: the job, the lines, every word's start time and what each part must add up to. */
export function planPrompt(project: PlanProject): string {
  const bodyEnd = partEnd(project, "body");
  const pace = paceFor(project.styleSlug, project.pace);
  const aim = Math.max(1, Math.round(bodyEnd / aimSeconds(pace)));
  const [fewest, most] = PACE_RULES[pace].hookShots;
  const letters = hookLettersOf(project);
  const hooks = letters.map((letter) => {
    const hook = project.hooks.find((h) => h.letter === letter);
    const end = partEnd(project, hookPart(letter));
    return [
      `### hook_${letter}: runs exactly ${t(end)} s (${project.hookLength[letter]} frames)`,
      hook
        ? `Formula: ${hook.formula}. Says: "${hook.spoken}". ${hook.on_screen.trim() ? `On screen: "${hook.on_screen}".` : "No on-screen text for this hook: do not add a title."}`
        : "",
      timingText(project.words.hooks[letter] ?? []),
    ]
      .filter(Boolean)
      .join("\n");
  });
  return [
    `Project: ${project.title} (${project.format})`,
    `Idea: ${project.idea}`,
    "",
    "## Approved script (the body)",
    project.script.map((l, i) => `${i + 1}. ${l.line}`).join("\n"),
    "",
    `## Body timings: the voice ends at ${t(bodyEnd)} s, so the last body shot ends at ${t(bodyEnd)} s. Aim for about ${aim} shots.`,
    "Each word with its start time in seconds:",
    timingText(project.words.body),
    "",
    `## Hooks (each plays before the body; plan each as ${fewest}-${most} ${pace === "lively" ? "quick cuts" : "unhurried shots"} in one world)`,
    hooks.join("\n\n"),
    "",
    `Plan the shots for ${letters.length === 1 ? "hook_A" : `hook_A to hook_${letters.at(-1)}`} and the body now.`,
  ].join("\n");
}
