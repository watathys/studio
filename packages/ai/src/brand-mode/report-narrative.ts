import { ReportNarrativeSchema, type BrandBrief, type ReportNarrative, type ReportStats } from "@lore/shared";
import { cachedBlock, createAnthropicClient, type ModelClient } from "../clients/anthropic";
import { generateJson } from "../generate-json";
import { avoidedWordProblems, briefBlock } from "./context";
import { BRAND_RULES } from "./rules";

/** Numbers up to this are allowed anywhere ("three posts", "two hooks"); bigger ones must come from the stats. */
const FREE_NUMBER = 10;

/** Every number the stats contain, as plain digits and with thousands commas. */
function statNumbers(value: unknown, into = new Set<string>()): Set<string> {
  if (typeof value === "number" && Number.isFinite(value)) {
    into.add(String(value));
    into.add(value.toLocaleString("en-US"));
  } else if (Array.isArray(value)) {
    value.forEach((v) => statNumbers(v, into));
  } else if (value && typeof value === "object") {
    Object.values(value).forEach((v) => statNumbers(v, into));
  }
  return into;
}

function narrativeTexts(n: ReportNarrative): string[] {
  return [n.headline, ...n.what_worked, ...n.what_didnt, ...n.hook_lessons];
}

/** Numbers in the narrative that are not in the stats. The model reads numbers; it does not make them. */
export function numbersNotInStats(narrative: ReportNarrative, stats: ReportStats): string[] {
  const known = statNumbers(stats);
  const bad = new Set<string>();
  for (const text of narrativeTexts(narrative)) {
    // A number, with commas as thousands separators, and an optional % or k/m suffix.
    for (const m of text.matchAll(/\d[\d,]*(?:\.\d+)?\s?(?:%|k\b|m\b)?/gi)) {
      const raw = m[0].trim();
      const digits = raw.replace(/[^\d.,]/g, "").replace(/[.,]$/, "");
      const n = Number(digits.replace(/,/g, ""));
      if (/%|k$|m$/i.test(raw) || n > FREE_NUMBER) {
        if (!known.has(digits) && !known.has(String(n))) bad.add(raw);
      }
    }
  }
  return [...bad];
}

export function narrativeProblems(narrative: ReportNarrative, stats: ReportStats, brief: BrandBrief): string[] {
  const out = numbersNotInStats(narrative, stats).map(
    (n) => `"${n}" is not a number in the stats. Quote a number from the stats exactly, or leave numbers out. Never compute percentages or totals.`,
  );
  out.push(
    ...avoidedWordProblems(
      [...narrativeTexts(narrative), ...narrative.next.map((x) => `${x.idea} ${x.hook_angle}`)].map((text, i) => ({ label: `Text ${i + 1}`, text })),
      brief,
    ),
  );
  return out;
}

/**
 * Reads a month of numbers and says what worked, what did not and what to make next. The numbers are computed
 * elsewhere; the narrative may only quote them.
 */
export async function writeReportNarrative(
  input: { brief: BrandBrief; stats: ReportStats },
  options: { client?: ModelClient } = {},
): Promise<ReportNarrative> {
  const { value } = await generateJson({
    client: options.client ?? createAnthropicClient(),
    system: [cachedBlock(BRAND_RULES), briefBlock(input.brief)],
    prompt: [
      "Here is one month of posting for this brand, as numbers. Write the report for the founder.",
      "- headline: what happened, in one sentence a founder would say to a friend.",
      "- what_worked / what_didnt: specific, each tied to posts, kinds, pillars or hook formulas in the stats. 'Views' are views gained in the month. If a group has fewer than three posts, say it is too early to tell instead of drawing a conclusion.",
      "- hook_lessons: why the best hooks probably worked, looking at their words and formulas.",
      "- next: three to six things to make next month (kind, pillar 0-2, idea, hook angle). Favour what worked; include one experiment.",
      "Only quote numbers that appear in the stats, exactly as they appear. Never compute percentages, averages or totals yourself.",
      `<stats>\n${JSON.stringify(input.stats, null, 1)}\n</stats>`,
    ].join("\n\n"),
    schema: ReportNarrativeSchema,
    toolName: "submit_report",
    toolDescription: "Submit the monthly report narrative.",
    maxTokens: 3000,
    check: (v) => narrativeProblems(v, input.stats, input.brief),
  });
  return value;
}
