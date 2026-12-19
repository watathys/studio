import {
  CONTENT_KIND_LABELS,
  CalendarIdeaSchema,
  type BrandBrief,
  type CalendarIdea,
  type ContentKind,
  type HookStyle,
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
    "a story from the history of the struggle in one of the moments (where the problem came from, a person, a failure, a surprising turn), for people who live that moment. It can be researched later, so name a real, specific episode, not a theme. The story carries the video; the product comes in at the end as how people handle it today.",
  howto:
    "tips for people in one of the moments: three to five specific, useful ways to handle it that a viewer would save (for a study app: how to really learn something on the walk to class). Most tips work without the product; the product is the last one, and the video ends on it. About their life, not an ad.",
  explainer:
    "how to use the product in one of the moments: opens on the struggle happening, as a scene, then shows the product being used step by step and what changes. What the product does comes only from the brief's facts.",
  build_in_public:
    "a founder build-in-public clip. The founder will fill in what really happened. Write the ANGLE and the question to answer (for example 'the user moment that made us build this'), never the events themselves.",
};

const STYLE_GUIDE: Record<HookStyle, string> = {
  scene: "open on the struggle happening, no setup (two students walk into each other, both staring at flashcards)",
  pov: "'POV:' or 'When you…', putting the viewer inside the moment",
  contrast: "what most people do in this moment against what works, and the video picks one",
  story: "a short before and after from one person's moment",
  curiosity: "a true, specific detail that opens a question the video answers",
  how_to: "a promise of something they can do next time they are in the moment",
  hot_take: "a common belief about the moment, said plainly to be wrong, that the video backs up",
};

/** No single hook style takes more than a third of a batch (two is always fine). */
const maxPerStyle = (n: number) => Math.max(2, Math.ceil(n / 3));

function jobsPart(brief: BrandBrief): string[] {
  if (!brief.jobs.length) return ["Set job to null: this brief lists no moments yet. Build each idea on who the brand is for instead."];
  return [
    "Build every idea on one of the brief's moments (its jobs to be done) and give its number as job. A stranger stops for a video that shows them their own life, so the moment comes first and the product second.",
    `Spread the ideas across the moments: use all ${brief.jobs.length} before any one comes back twice. A build-in-public clip may use null when no moment fits.`,
    "Moments:",
    ...brief.jobs.map((j, i) => `${i + 1}. ${j.moment} (${j.struggle})`),
  ];
}

export function calendarPrompt(input: FillCalendarInput): string {
  const lines = input.slots.map(
    (s) =>
      `slot ${s.slot} | ${s.date} | ${CONTENT_KIND_LABELS[s.kind]} | pillar ${s.pillar + 1}: ${input.brief.pillars[s.pillar]?.name ?? "?"}`,
  );
  return [
    `Write one idea for each of the ${input.slots.length} slots below. Return exactly one idea per slot, using the slot number given.`,
    "",
    ...jobsPart(input.brief),
    "",
    "What each kind means:",
    ...Object.entries(KIND_GUIDE).map(([k, v]) => `- ${CONTENT_KIND_LABELS[k as ContentKind]}: ${v}`),
    "",
    "Every idea is one short video (30-60 seconds) with one surprise. The title is plain and specific. The idea is two or three sentences: what the viewer sees, which moment it is about, and the turn.",
    "hook.opening is what the viewer SEES in the first two seconds, before a word lands. The strongest openings show the struggle from the moment as a scene you could film or animate: a person, a place, something going wrong (a phone alarm at 6 a.m. that reads 'Bio final 8am'; the doorbell rings and the fridge is empty). Not a logo, not a title card, not someone talking to camera.",
    "hook.spoken is the first sentence spoken (at most 10 words) and hook.on_screen is a line of text over the opening (at most 6 words). Together they must make a stranger curious, be true to the idea, and use the audience's own words.",
    `hook.style is the kind of opening. Mix them: no style on more than ${maxPerStyle(input.slots.length)} of these ideas.`,
    ...Object.entries(STYLE_GUIDE).map(([k, v]) => `- ${k}: ${v}`),
    "Make the ideas different from each other: different moments, different angles, different sentence patterns. No \"It's not X, it's Y\", no \"Here's the thing\", no \"nobody talks about\" unless it is literally true.",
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

/** Every idea sits on a real moment from the brief, and the moments are spread across the batch. */
function jobProblems(ideas: readonly CalendarIdea[], input: FillCalendarInput): string[] {
  const count = input.brief.jobs.length;
  const kindOf = new Map(input.slots.map((s) => [s.slot, s.kind]));
  const out: string[] = [];
  for (const i of ideas) {
    if (i.job === null) {
      if (count > 0 && kindOf.get(i.slot) !== "build_in_public") out.push(`Slot ${i.slot}: give the number of the moment it is built on.`);
    } else if (i.job > count) {
      out.push(`Slot ${i.slot}: job ${i.job} is not one of the moments. ${count ? `Use 1 to ${count}.` : "Use null."}`);
    }
  }
  const used = ideas.map((i) => i.job).filter((j): j is number => j !== null && j <= count);
  const wanted = Math.min(count, used.length);
  const distinct = new Set(used).size;
  if (distinct < wanted) out.push(`Only ${distinct} of the ${count} moments are used. Spread the ideas over at least ${wanted} of them.`);
  return out;
}

function styleProblems(ideas: readonly CalendarIdea[]): string[] {
  const max = maxPerStyle(ideas.length);
  const counts = new Map<HookStyle, number>();
  for (const i of ideas) counts.set(i.hook.style, (counts.get(i.hook.style) ?? 0) + 1);
  return [...counts]
    .filter(([, n]) => n > max)
    .map(([style, n]) => `${n} hooks use the "${style}" style; at most ${max}. Change some to other styles.`);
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

  out.push(...jobProblems(ideas, input), ...styleProblems(ideas));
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
        { label: `Slot ${i.slot} hook`, text: `${i.hook.spoken} ${i.hook.on_screen} ${i.hook.opening}` },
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
