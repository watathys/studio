import {
  CONTENT_KIND_LABELS,
  CalendarIdeaSchema,
  type BrandBrief,
  type CalendarIdea,
  type ContentKind,
  countWords,
} from "@lore/shared";
import { z } from "zod";
import { cachedBlock, createAnthropicClient, type ModelClient } from "../clients/anthropic";
import { generateJson } from "../generate-json";
import { avoidedWordProblems, briefBlock } from "./context";
import { BRAND_RULES } from "./rules";

/** One day of the calendar, decided by the planner before the model is asked anything. */
export type SlotSkeleton = {
  slot: number;
  kind: ContentKind;
  pillar: number;
  /** `2026-12-07`: only so the model can tell the days apart. */
  date: string;
};

/** What last month's report said to make next. */
export type NextIdea = { kind: ContentKind; pillar: number; idea: string; hook_angle: string };

export type FillCalendarInput = {
  brief: BrandBrief;
  slots: readonly SlotSkeleton[];
  /** Ideas from the last report. Used where they fit a slot, never copied word for word. */
  fromReport?: readonly NextIdea[];
  /** Ideas already on the calendar (kept ones), so new ones do not repeat them. */
  existingTitles?: readonly string[];
};

const MAX_HOOK_WORDS = 10;
const CalendarSchema = z.object({ ideas: z.array(CalendarIdeaSchema) });

const KIND_GUIDE: Record<ContentKind, string> = {
  history_story:
    "a story from the history of the problem the brand solves (where the problem came from, a person, a failure, a surprising turn). It can be researched later, so name a real, specific episode, not a theme. The brand itself is barely in it.",
  howto: "a small how-to the audience can use today, ending on a result they can see. About the brand's world, not an ad.",
  explainer: "one thing the product does, explained as a short story with a before and an after. Use only what the brief's facts say.",
  build_in_public:
    "a founder build-in-public clip. The founder will fill in what really happened. Write the ANGLE and the question to answer (for example 'the decision we reversed this week'), never the events themselves.",
};

export function calendarPrompt(input: FillCalendarInput): string {
  const lines = input.slots.map(
    (s) =>
      `slot ${s.slot} | ${s.date} | ${CONTENT_KIND_LABELS[s.kind]} | pillar ${s.pillar + 1}: ${input.brief.pillars[s.pillar]?.name ?? "?"}`,
  );
  return [
    `Write one idea for each of the ${input.slots.length} slots below. Return exactly one idea per slot, using the slot number given.`,
    "",
    "What each kind means:",
    ...Object.entries(KIND_GUIDE).map(([k, v]) => `- ${CONTENT_KIND_LABELS[k as ContentKind]}: ${v}`),
    "",
    "Every idea is one short video (30-60 seconds) with one surprise. The title is plain and specific. The idea is two or three sentences: what happens, and the one surprising thing. The hook is the first sentence spoken (at most 10 words) plus a line of on-screen text (at most 6 words): it must make a stranger curious, and it must be true to the idea.",
    "Make the ideas different from each other: different angles, different openings. Do not use the same sentence pattern for every hook.",
    input.existingTitles?.length ? `\nAlready planned (do not repeat):\n${input.existingTitles.map((t) => `- ${t}`).join("\n")}` : "",
    input.fromReport?.length
      ? `\nLast month's report said to make these next. Use them where they fit a slot's kind and pillar, in fresh words:\n${input.fromReport
          .map((n) => `- ${CONTENT_KIND_LABELS[n.kind]}, pillar ${n.pillar + 1}: ${n.idea} (hook angle: ${n.hook_angle})`)
          .join("\n")}`
      : "",
    "",
    "Slots:",
    ...lines,
  ]
    .filter((l) => l !== "")
    .join("\n");
}

export function calendarProblems(ideas: readonly CalendarIdea[], input: FillCalendarInput): string[] {
  const out: string[] = [];
  const wanted = new Set(input.slots.map((s) => s.slot));
  const seen = new Map<number, number>();
  for (const i of ideas) seen.set(i.slot, (seen.get(i.slot) ?? 0) + 1);

  for (const s of wanted) {
    if (!seen.has(s)) out.push(`Missing an idea for slot ${s}.`);
  }
  for (const [s, n] of seen) {
    if (!wanted.has(s)) out.push(`Slot ${s} is not one of the slots. Remove it.`);
    if (n > 1) out.push(`Slot ${s} has ${n} ideas. Exactly one.`);
  }

  const titles = ideas.map((i) => i.title.toLowerCase());
  if (new Set(titles).size !== titles.length) out.push("Two ideas have the same title. Make each different.");
  const hooks = ideas.map((i) => i.hook.spoken.toLowerCase());
  if (new Set(hooks).size !== hooks.length) out.push("Two hooks say the same thing. Make each different.");

  for (const i of ideas) {
    const label = `Slot ${i.slot}`;
    const words = countWords(i.hook.spoken);
    if (words > MAX_HOOK_WORDS) out.push(`${label}: hook is ${words} words, max ${MAX_HOOK_WORDS}.`);
    if (countWords(i.hook.on_screen) > 6) out.push(`${label}: on_screen text is over 6 words.`);
  }
  out.push(
    ...avoidedWordProblems(
      ideas.flatMap((i) => [
        { label: `Slot ${i.slot} title`, text: i.title },
        { label: `Slot ${i.slot} idea`, text: i.idea },
        { label: `Slot ${i.slot} hook`, text: `${i.hook.spoken} ${i.hook.on_screen}` },
      ]),
      input.brief,
    ),
  );
  return out;
}

/** Ideas and first-line hook drafts for the slots the planner set up, in slot order. */
export async function fillCalendar(
  input: FillCalendarInput,
  options: { client?: ModelClient } = {},
): Promise<CalendarIdea[]> {
  if (input.slots.length === 0) return [];
  const { value } = await generateJson({
    client: options.client ?? createAnthropicClient(),
    system: [cachedBlock(BRAND_RULES), briefBlock(input.brief)],
    prompt: calendarPrompt(input),
    schema: CalendarSchema,
    toolName: "submit_calendar",
    toolDescription: "Submit one idea with a hook draft for every slot.",
    maxTokens: 8000,
    check: (v) => calendarProblems(v.ideas, input),
  });
  return [...value.ideas].sort((a, b) => a.slot - b.slot);
}
