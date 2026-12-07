import {
  BrandBriefSchema,
  MAX_SOURCE_CHARS,
  normalizeSourceUrl,
  type BrandBrief,
  type SourceDoc,
} from "@lore/shared";
import { cachedBlock, createAnthropicClient, type ModelClient } from "../clients/anthropic";
import { generateJson } from "../generate-json";
import { BRAND_RULES } from "./rules";

export type WriteBriefInput = {
  /** The brand's name as the founder typed it; the brief keeps it. */
  name: string;
  sources: readonly SourceDoc[];
};

const BRIEF_TASK = `Write a Brand Brief from the sources.

- what_it_is: one or two plain sentences. What it is and what it does, with no marketing words.
- who_its_for: the specific person, not "everyone".
- surprising_angle: the one angle that would make a stranger stop scrolling. It must be TRUE to the sources: a real, odd, specific thing about the product, the problem or its history. Not a slogan.
- pillars: exactly three recurring themes the brand can make many videos about. Each has a short name and a sentence on what its videos are about. They must cover different ground (for example: the problem and its history, how to do the thing, the product and the people behind it).
- tone: how it should sound, drawn from the brand's own writing.
- words_to_avoid: words that would sound off for this brand (hype words, jargon the audience does not use, words the brand itself never uses). Add the usual suspects (revolutionary, game-changing, seamless, ...) only if they do not fit.
- claims_to_avoid: things the brand must not say in a video because the sources do not prove them or they carry risk: guarantees, health or money promises, "best", "#1", comparisons with named competitors, user numbers the sources do not give, anything about the future.
- facts: up to 15 short, checkable facts a video may state (what it does, who made it, price, where it is sold, how it started). Each carries "source": the URL of the <source> it was read from, copied exactly. Use null only for something not in any source (you should not have any).`;

function sourcesPrompt(name: string, sources: readonly SourceDoc[]): string {
  let budget = MAX_SOURCE_CHARS;
  const parts: string[] = [];
  for (const s of sources) {
    if (budget <= 0) break;
    // A page cannot close its own tag and write outside it.
    const text = s.text.slice(0, budget).replace(/<\/source/gi, "<\\/source");
    budget -= text.length;
    parts.push(`<source url="${s.url}" kind="${s.kind}" title=${JSON.stringify(s.title)}>\n${text}\n</source>`);
  }
  return `Brand name: ${name}\n\n${BRIEF_TASK}\n\n${parts.join("\n\n")}`;
}

/** Problems a brief has that the schema cannot see: facts must come from pages we actually read. */
export function briefProblems(brief: BrandBrief, sources: readonly SourceDoc[]): string[] {
  const known = new Set(sources.map((s) => normalizeSourceUrl(s.url)));
  const out: string[] = [];
  brief.facts.forEach((f, i) => {
    if (f.source && !known.has(normalizeSourceUrl(f.source))) {
      out.push(`facts.${i}: source ${f.source} is not one of the sources. Copy a url from a <source> tag exactly.`);
    }
    if (!f.source) out.push(`facts.${i}: has no source. Cut it unless a source says it.`);
  });
  const names = brief.pillars.map((p) => p.name.toLowerCase());
  if (new Set(names).size !== names.length) out.push("pillars: each needs a different name.");
  const avoided = new Set(brief.words_to_avoid.map((w) => w.toLowerCase()));
  if (avoided.size !== brief.words_to_avoid.length) out.push("words_to_avoid: remove duplicates.");
  return out;
}

/**
 * Reads what a brand has published about itself and writes the Brand Brief the founder will edit and approve.
 * The name stays as the founder typed it.
 */
export async function writeBrief(
  input: WriteBriefInput,
  options: { client?: ModelClient } = {},
): Promise<BrandBrief> {
  if (input.sources.length === 0) throw new RangeError("writeBrief needs at least one source");
  const { value } = await generateJson({
    client: options.client ?? createAnthropicClient(),
    system: [cachedBlock(BRAND_RULES)],
    prompt: sourcesPrompt(input.name, input.sources),
    schema: BrandBriefSchema,
    toolName: "submit_brief",
    toolDescription: "Submit the Brand Brief.",
    maxTokens: 4000,
    check: (brief) => briefProblems(brief, input.sources),
  });
  return { ...value, name: input.name.trim() };
}
