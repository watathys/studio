import type Anthropic from "@anthropic-ai/sdk";
import { aimSeconds, hookLettersOf, hookPart, PACE_RULES, paceOf, type StyleCatalog } from "@lore/shared";
import { cachedBlock } from "../clients/anthropic";
import { PLANNER_RULES } from "./rules";
import { partEnd } from "./normalize";
import type { PlanProject, TimedWord } from "./types";

const MAX_GUIDE_CHARS = 24_000;

/** The catalog as `id: description` lines, one section per category. */
export function catalogText(catalog: StyleCatalog): string {
  return (Object.keys(catalog) as (keyof StyleCatalog)[])
    .map((k) => `### ${k}\n${catalog[k].map((e) => `- ${e.id}: ${e.description}`).join("\n")}`)
    .join("\n\n");
}

/** System blocks, all cached: the rules, then the style pack's catalog, then its guide. */
export function systemBlocks(project: Pick<PlanProject, "pack" | "styleSlug">): Anthropic.TextBlockParam[] {
  const guide = project.pack.guideMd.trim().slice(0, MAX_GUIDE_CHARS);
  return [
    cachedBlock(PLANNER_RULES[paceOf(project.styleSlug)]),
    cachedBlock(`# Catalog for style "${project.styleSlug}"\nUse only these ids.\n\n${catalogText(project.pack.catalog)}`),
    ...(guide ? [cachedBlock(`# Style guide for "${project.styleSlug}"\n\n${guide}`)] : []),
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
  const pace = paceOf(project.styleSlug);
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
    `## Hooks (each plays before the body; plan each as ${fewest}-${most} ${pace === "calm" ? "unhurried shots" : "quick cuts"} in one world)`,
    hooks.join("\n\n"),
    "",
    `Plan the shots for ${letters.length === 1 ? "hook_A" : `hook_A to hook_${letters.at(-1)}`} and the body now.`,
  ].join("\n");
}
