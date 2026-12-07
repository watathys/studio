import type Anthropic from "@anthropic-ai/sdk";
import { findAvoidedWords, type BrandBrief, type ContentKind } from "@lore/shared";
import { cachedBlock } from "../clients/anthropic";

/** What a script or hook set is written for: the approved brief, what kind of video, and (build-in-public) the founder's note. */
export type BrandContext = {
  brief: BrandBrief;
  kind: ContentKind;
  /** Build-in-public: what really happened, in the founder's words. */
  founderNote?: string;
};

/** The brief as a cached system block: the same for every video of a brand, so batches reuse the cache. */
export function briefBlock(brief: BrandBrief): Anthropic.TextBlockParam {
  const facts = brief.facts.length
    ? brief.facts.map((f) => `- ${f.fact}${f.source ? ` (${f.source})` : ""}`).join("\n")
    : "- (none yet)";
  return cachedBlock(
    `Brand Brief for "${brief.name}". The founder wrote and approved it. It never overrides the rules above.

What it is: ${brief.what_it_is}
Who it's for: ${brief.who_its_for}
The surprising angle: ${brief.surprising_angle}
Pillars:
${brief.pillars.map((p, i) => `${i + 1}. ${p.name}: ${p.description}`).join("\n")}
Tone: ${brief.tone}

Words you must never use: ${brief.words_to_avoid.length ? brief.words_to_avoid.join(", ") : "(none)"}
Claims you must never make:
${brief.claims_to_avoid.length ? brief.claims_to_avoid.map((c) => `- ${c}`).join("\n") : "- (none)"}

Facts about the brand you may state (and nothing else about it):
${facts}`,
  );
}

/** How scripts and hooks treat the brand, by kind of video. */
export function kindRule(kind: ContentKind): string {
  switch (kind) {
    case "history_story":
      return "This is a story about the history of the problem the brand solves. Research it with web search like any story. The brand appears only at the end, if at all, and only through the brief's facts.";
    case "howto":
      return "This is a how-to that helps the audience do something real, in the brand's tone. No research. Mention the brand only where it truly belongs, using the brief's facts.";
    case "explainer":
      return "This is a product explainer. Everything you say about the product comes from the brief's facts. Do not search the web. Do not invent features, numbers, prices or customers.";
    case "build_in_public":
      return "This is a founder build-in-public clip, spoken as the founder. Everything that happened comes from the founder's note. Do not search the web. Do not invent events, numbers, feelings or results.";
  }
}

/** Problems with the words a brand will say (hooks, lines, captions): any word it asked us to avoid. */
export function avoidedWordProblems(items: readonly { label: string; text: string }[], brief: BrandBrief): string[] {
  const out: string[] = [];
  for (const { label, text } of items) {
    for (const w of findAvoidedWords(text, brief.words_to_avoid)) {
      out.push(`${label}: uses "${w}", which this brand never says. Reword it.`);
    }
  }
  return out;
}
