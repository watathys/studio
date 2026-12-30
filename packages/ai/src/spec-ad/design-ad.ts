import type { AdLook, AdMoment, BrandBrief } from "@lore/shared";
import type Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { brandBriefText } from "../brand-mode/context";
import { cachedBlock, createAnthropicClient, HEAD_WRITER_MODEL, type ModelClient } from "../clients/anthropic";
import { generateJson } from "../generate-json";
import { imageBlock } from "../planner/critique";
import { inert } from "../prompt-text";
import { designRules, exampleText } from "./design-rules";
import { DesignLookSchema, DesignMomentSchema, brokenElements, pictureId, withFiles, type ProductPicture } from "./design-schema";

export type AdDesign = { look: AdLook; moments: AdMoment[] };
/** What every ad of a company has to keep to. */
export type AdScript = { address: string; /** What the company's own pages are. The ad is the same. */ theme?: "light" | "dark" };
/** What the drawing side knows about an ad without drawing it. */
export type AdTools = { icons: readonly string[]; problems(design: AdDesign, script?: AdScript): string[] };

export type DesignInput = AdScript & { /** What the ad should cover, in the client's words. */ angle: string; /** The features in it, in the order they are used, when the client did not change the angle. */ plan?: string | null; brandName: string; brief: BrandBrief | null; colors: { theme: "light" | "dark"; /** The colour of the pages themselves. */ page: string; colors: readonly string[] }; pictures: readonly ProductPicture[] };

const MAX_TOKENS = 40_000;

const AnswerSchema = z.object({
  reason: z.object({
    trouble: z.string().trim().min(10).max(300).describe("Which trouble the viewer has today, without the product."),
    better: z.string().trim().min(10).max(300).describe("What is better for them once they have it, and why that matters to them."),
    opening: z.string().trim().min(3).max(60).describe("The line about the trouble, exactly as it is on the screen in the first or second moment."),
    worth: z.string().trim().min(3).max(60).describe("The line that says what they can do now, exactly as it is on the screen, after what comes back and before the last moment."),
  }),
  example: z.string().trim().min(10).max(400).describe("The one everyday example that runs through the ad: what is put in, and what comes back from it."),
  chain: z.string().trim().min(10).max(600).describe("What is left over and becomes the next thing, from the first moment to the logo."),
  taken: z.array(z.object({ picture: z.string(), what: z.string().trim().min(5).max(300) })).min(1).max(12).describe("For each picture you draw from: which card, button or field you take over from it, exactly as it is there."),
  look: DesignLookSchema,
  moments: z.array(DesignMomentSchema).min(6).max(16),
});

const letters = (text: string) => text.replace(/[’‘]/g, "'").replace(/\s+/g, " ").trim().toLowerCase();
/** A line can be in several pieces, one under the other. */
const says = (moments: readonly { elements: readonly { kind: string; text?: string }[] }[], line: string): boolean =>
  moments.some((m) => letters(m.elements.flatMap((e) => (e.kind === "text" && e.text ? [e.text] : [])).join(" ")).includes(letters(line)));

/** What it is worth comes after the product did its work: never before this part of the ad. */
const WORTH_FROM = 0.4;
/** An ad that only shows how the product works gives nobody a reason to use it. */
function reasonProblems({ reason, moments }: Pick<z.infer<typeof AnswerSchema>, "reason" | "moments">): string[] {
  return [
    ...(says(moments.slice(0, 2), reason.opening) ? [] : [`The ad has to open with the trouble, but "${reason.opening}" is not in the first two moments.`]),
    ...(says(moments.slice(Math.floor(moments.length * WORTH_FROM), -1), reason.worth) ? [] : [`After what comes back, the ad has to say what that is worth, but "${reason.worth}" is not between what comes back and the last moment.`]),
  ];
}

function promptOf({ brandName, address, angle, plan, colors, pictures }: DesignInput): Anthropic.ContentBlockParam[] {
  return [
    ...pictures.flatMap((p, i): Anthropic.ContentBlockParam[] => [
      { type: "text", text: `Picture ${pictureId(i)}, ${p.width} by ${p.height}: ${inert(p.shows)}` },
      imageBlock({ mediaType: "image/jpeg", data: p.image }),
    ]),
    { type: "text", text: `The company: ${inert(brandName)}, ${address}\nIts pages are ${colors.theme}, their background is ${colors.page}. The strongest colours on them: ${[...new Set(colors.colors)].join(", ")}\n\nWhat the ad should cover, approved by the client:\n${inert(angle)}${plan ? `\n\nThe features in it, in order:\n${inert(plan)}` : ""}\n\nThis says what it is about. It is not text for on the screen. When it does not say why somebody would want it, take that from the job in the brief it belongs to. Design this ad.` },
  ];
}

/**
 * Designs a spec ad for one company: its look, its song, and everything that is on the stage in every moment. Only what
 * makes it no ad at all is sent back here. Faults in the layout are for `repairAd`, which does not write it all again.
 */
export async function designAd(input: DesignInput, { icons }: Pick<AdTools, "icons">, { client = createAnthropicClient() }: { client?: ModelClient } = {}): Promise<AdDesign> {
  const { brandName, brief, pictures } = input;
  const { value } = await generateJson({
    client,
    model: HEAD_WRITER_MODEL,
    system: [cachedBlock(`${designRules(icons)}\n\n${exampleText(brandName)}`), ...(brief ? [cachedBlock(brandBriefText(brief))] : [])],
    prompt: promptOf(input),
    schema: AnswerSchema,
    toolName: "submit_ad",
    toolDescription: "Hand in the whole ad.",
    check: (v) => [...reasonProblems(v), ...v.moments.flatMap((m, i) => brokenElements(m, pictures, icons).map((p) => `Moment ${i + 1}: ${p}`))],
    maxTokens: MAX_TOKENS,
  });
  return { look: { ...value.look, name: brandName }, moments: value.moments.map((m) => withFiles(m, pictures)) };
}
