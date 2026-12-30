import { z } from "zod";
import { cachedBlock, createAnthropicClient, type ModelClient } from "../clients/anthropic";
import { BRAND_RULES } from "../brand-mode/rules";
import { inert } from "../prompt-text";
import { generateJson } from "../generate-json";
import { openLinks, type SitePages } from "./pages";

/** Pages opened in the second look, after the start page and the first few links. */
export const MAX_CHOSEN = 8;
const MAX_OFFERED = 150;

const ChosenSchema = z.object({ paths: z.array(z.string()).max(MAX_CHOSEN) });

const TASK = `You are getting to know a product by walking through its website, so that short videos can be made about it. You have seen the pages in <seen>. Choose which of the pages in <links> to open next, at most ${MAX_CHOSEN}, the most useful first.

Useful pages show what people do with the product, step by step, and what they get out of it: the main screens, making something, looking at a result, how it works, what it costs, who it is for, what customers say.
Leave out legal pages, news, jobs, press, and pages that would repeat what was already seen. Of pages that are clearly the same kind (two articles, two items somebody made), choose one.
A path with a # is an entry in the product's menu. Leave out one that looks like the title of something somebody made.
Copy each path exactly from <links>. Fewer good pages beat a full list, and an empty list is fine.`;

/** The pages to open next, or none when there is nothing left worth opening. */
export async function choosePagesToRead(input: { name: string; seen: SitePages; isSignedIn: boolean }, options: { client?: ModelClient } = {}): Promise<string[]> {
  const links = openLinks(input.seen, input.isSignedIn).slice(0, MAX_OFFERED);
  if (links.length <= MAX_CHOSEN) return links.map((l) => l.path);
  const offered = new Set(links.map((l) => l.path));
  const { value } = await generateJson({
    client: options.client ?? createAnthropicClient(),
    system: [cachedBlock(BRAND_RULES)],
    prompt: [
      `Brand name: ${inert(input.name)}`,
      TASK,
      `<seen>\n${input.seen.pages.map((p) => inert(`${p.path}: ${p.title}. ${p.headings.slice(0, 6).join("; ")}`)).join("\n")}\n</seen>`,
      `<links>\n${links.map((l) => inert(`${l.path} "${l.name}"`)).join("\n")}\n</links>`,
    ].join("\n\n"),
    schema: ChosenSchema,
    toolName: "submit_pages",
    toolDescription: "Submit the pages to open next.",
    maxTokens: 1500,
    check: ({ paths }) => paths.filter((p) => !offered.has(p)).map((p) => `${p} is not in <links>. Copy a path exactly, or leave it out.`),
  });
  return [...new Set(value.paths)];
}
