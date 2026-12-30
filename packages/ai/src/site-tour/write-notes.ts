import { z } from "zod";
import { cachedBlock, createAnthropicClient, type ModelClient } from "../clients/anthropic";
import { BRAND_RULES } from "../brand-mode/rules";
import { inert } from "../prompt-text";
import { generateJson } from "../generate-json";
import { keptPath, type TourPage } from "./pages";
import { redactPersonal } from "./redact";

const Line = z.string().trim().min(2).max(240);
const NoteSchema = z.object({
  page: z.string().describe('The id of the page, like "P3".'),
  what_it_is: z.string().trim().min(5).max(300).describe("What this page is for, in one plain sentence."),
  can_do: z.array(Line).max(8).describe("What a person can do here, in the order they would do it."),
  gives: z.array(Line).max(6).describe("What the product gives back or shows here."),
  words: z.array(z.string().trim().min(2).max(60)).max(10).describe("The product's own names for things on this page."),
  facts: z.array(Line).max(8).describe("Checkable things the page states about the product: prices, limits, what is included."),
});
type Note = z.infer<typeof NoteSchema>;

const RULES = `You walked through a product's website. Write short notes on each page in <pages>, for someone who will plan videos about the product without seeing it.

- One note per page that tells something about the product. Leave out a page that is empty, an error, or a sign-in form.
- Write what is really on the page. A button's name shows that something can be done; never guess at what happens after it.
- A page marked "signed in" was seen with a demo account. Describe how the product works, never what is in that account: no names of people, companies, schools or places, no titles of things somebody made, no amounts, dates, counts or usage of that account. "A list of the podcasts you made", not their titles.
- What the page says about the product itself, such as a price or a limit for everybody, is fine.
- Copy the product's own words for its features. Leave out marketing words.`;

export type SeenAs = "public" | "app";
export type PageToNote = TourPage & { origin: string; seenAs: SeenAs };
export type PageNote = { url: string; title: string; seenAs: SeenAs; text: string };

const list = (label: string, items: readonly string[]) => (items.length ? `${label}: ${items.join("; ")}` : "");
const block = (p: PageToNote, i: number) =>
  `<page id="P${i + 1}" path="${inert(p.seenAs === "app" ? keptPath(p.path) : p.path).replace(/"/g, "'")}"${p.seenAs === "app" ? " signed in" : ""}>\n${inert(
    [`Title: ${p.title}`, list("Headings", p.headings), list("Buttons", p.buttons), p.text].filter(Boolean).join("\n"),
  )}\n</page>`;

const textOf = (n: Note) => [n.what_it_is, list("What you can do here", n.can_do), list("What it gives you", n.gives), list("Its own words", n.words), list("Facts", n.facts)].filter(Boolean).join("\n");

/** Turns what the pages said into short notes, so many pages fit in one brief and nobody's account ends up in it. */
export async function writePageNotes(input: { name: string; pages: readonly PageToNote[] }, options: { client?: ModelClient } = {}): Promise<PageNote[]> {
  const { pages } = input;
  if (!pages.length) return [];
  const pageOf = (id: string) => pages[Number(/^P(\d+)$/.exec(id)?.[1]) - 1];
  const { value } = await generateJson({
    client: options.client ?? createAnthropicClient(),
    system: [cachedBlock(BRAND_RULES)],
    prompt: `Brand name: ${inert(input.name)}\n\n${RULES}\n\n<pages>\n${pages.map(block).join("\n\n")}\n</pages>`,
    schema: z.object({ notes: z.array(NoteSchema).max(pages.length) }),
    toolName: "submit_notes",
    toolDescription: "Submit the notes on the pages.",
    maxTokens: 12_000,
    check: ({ notes }) => [
      ...notes.flatMap((n) => (pageOf(n.page) ? [] : [`There is no page ${n.page}.`])),
      ...(new Set(notes.map((n) => n.page)).size === notes.length ? [] : ["Write one note per page."]),
    ],
  });
  return value.notes.map((n) => {
    const page = pageOf(n.page)!;
    const isApp = page.seenAs === "app";
    // Behind a sign-in a page is often named after what somebody made, so its own title and address are not kept.
    return {
      url: new URL(isApp ? keptPath(page.path) : page.path, page.origin).href,
      title: redactPersonal(isApp ? n.what_it_is : page.title || page.path),
      seenAs: page.seenAs,
      text: redactPersonal(textOf(n)),
    };
  });
}
