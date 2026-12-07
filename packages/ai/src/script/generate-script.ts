import {
  GenerateScriptInputSchema,
  GeneratedScriptSchema,
  isResearchedFormat,
  type GenerateScriptInput,
  type GeneratedScript,
} from "@lore/shared";
import { briefSourceUrls, normalizeSourceUrl } from "@lore/shared";
import { avoidedWordProblems, briefBlock, kindRule, type BrandContext } from "../brand-mode/context";
import { cachedBlock, createAnthropicClient, type ModelClient } from "../clients/anthropic";
import { generateJson } from "../generate-json";
import { SCRIPT_RULES } from "../prompts/script-rules";
import { styleGuideBlocks } from "../prompts/style";
import { targetBodyWords, validateScript } from "./validate";

export type GenerateScriptOptions = {
  /** The style's guide_md. The caller loads it; this package has no database. */
  styleGuide?: string;
  client?: ModelClient;
  /** Writing for a brand: the approved brief steers the script and sets what it may claim. */
  brand?: BrandContext;
};

/**
 * How the facts in a script are backed. Researched formats search the web. A brand's explainer or build-in-public
 * script is backed by the brief instead (no search); a how-to is backed by nothing.
 */
export type Sourcing = "research" | "brief" | "none";

export function sourcingFor(format: GenerateScriptInput["format"], brand?: BrandContext): Sourcing {
  if (brand && (brand.kind === "explainer" || brand.kind === "build_in_public")) return "brief";
  return isResearchedFormat(format) ? "research" : "none";
}

const MAX_SEARCHES = 6;

function sourcingLine(sourcing: Sourcing): string {
  if (sourcing === "research") {
    return "Research first with web search, then submit. Every line needs a source_url taken from your search results.";
  }
  if (sourcing === "brief") {
    return "Do not search the web. A line may carry a source_url only if it is one of the links in the brief's facts; otherwise leave it out.";
  }
  return "This is a how-to format: skip research and leave source_url out.";
}

function buildPrompt(input: GenerateScriptInput, sourcing: Sourcing, brand?: BrandContext): string {
  const parts = [
    `Format: ${input.format}`,
    `Length: ${input.lengthS}s total, so the body is about ${targetBodyWords(input.lengthS)} words.`,
    input.audience ? `Audience: ${input.audience}` : undefined,
    input.idea ? `Idea: ${input.idea}` : undefined,
    input.pastedScript
      ? `The user pasted their own script. Keep their story, facts and voice. Do not start over: split it into one-idea lines, tighten it for the ear, cut it to the word target, and make the last line loop. Never add a sign-off.\n\n<pasted_script>\n${input.pastedScript}\n</pasted_script>`
      : undefined,
    brand ? `For this brand: ${kindRule(brand.kind)}` : undefined,
    brand?.founderNote ? `The founder's note, in their words (the only source for what happened):\n<founder_note>\n${brand.founderNote}\n</founder_note>` : undefined,
    sourcingLine(sourcing),
  ];
  return parts.filter(Boolean).join("\n");
}

/**
 * Writes the body of a short. Story / explainer / brand formats research the
 * facts with Anthropic web search and return a source_url on every line;
 * how-to formats skip research. Output is validated by zod plus the script
 * rules and retried with the problems fed back (max 2 retries).
 */
export async function generateScript(
  rawInput: GenerateScriptInput,
  options: GenerateScriptOptions = {},
): Promise<GeneratedScript> {
  const input = GenerateScriptInputSchema.parse(rawInput);
  const sourcing = sourcingFor(input.format, options.brand);
  const research = sourcing === "research";
  const brand = options.brand;
  const allowedBriefUrls = brand ? briefSourceUrls(brand.brief) : undefined;

  const { value } = await generateJson({
    client: options.client ?? createAnthropicClient(),
    system: [
      cachedBlock(SCRIPT_RULES),
      ...(brand ? [briefBlock(brand.brief)] : []),
      ...styleGuideBlocks(input.styleSlug, options.styleGuide),
    ],
    prompt: buildPrompt(input, sourcing, brand),
    schema: GeneratedScriptSchema,
    toolName: "submit_script",
    toolDescription:
      "Submit the finished script body as ordered lines. One sentence per line. Include source_url on every line for researched formats.",
    webSearch: research ? { maxUses: MAX_SEARCHES } : undefined,
    check: (script, { sourceUrls }) => [
      ...validateScript(script.lines, {
        lengthS: input.lengthS,
        requireSources: research,
        allowedUrls: research ? sourceUrls : undefined,
      }),
      ...(brand
        ? [
            ...avoidedWordProblems(script.lines.map((l, i) => ({ label: `Line ${i + 1}`, text: l.line })), brand.brief),
            ...(sourcing === "brief" ? foreignSourceProblems(script.lines, allowedBriefUrls) : []),
          ]
        : []),
    ],
  });

  return value;
}

/** In brief-backed scripts a source_url must be a link from the brief's facts. */
function foreignSourceProblems(lines: GeneratedScript["lines"], allowed: ReadonlySet<string> = new Set()): string[] {
  const out: string[] = [];
  lines.forEach((l, i) => {
    if (l.source_url && !allowed.has(normalizeSourceUrl(l.source_url))) {
      out.push(`Line ${i + 1}: source_url ${l.source_url} is not one of the brief's links. Remove it or use one of those.`);
    }
  });
  return out;
}
