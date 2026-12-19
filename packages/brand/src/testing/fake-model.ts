import type { ModelClient } from "@lore/ai";
import { HOOK_SECONDS, HookStyleSchema, WORDS_PER_SECOND, type AudienceResearch, type BrandBrief } from "@lore/shared";

const HOOK_STYLES = HookStyleSchema.options;

type Params = Parameters<ModelClient["messages"]["create"]>[0];
type Message = Awaited<ReturnType<ModelClient["messages"]["create"]>>;
type Block = Message["content"][number];

const text = (params: Params): string =>
  params.messages
    .map((m) => (typeof m.content === "string" ? m.content : JSON.stringify(m.content)))
    .join("\n");

const toolOf = (params: Params): string => {
  const t = (params.tools ?? []).find((x) => "input_schema" in x) as { name: string } | undefined;
  return t?.name ?? "";
};

export type FakeModelOptions = {
  /** The brief the model "writes". */
  brief?: BrandBrief;
  /** What the audience research "finds". Defaults to two quotes from the searched page. */
  research?: AudienceResearch;
  /** Called with every request, so a test can look at what was asked. */
  onCall?: (tool: string, params: Params) => void;
  /** Make the first answer to `tool` invalid, to watch the retry with the problem fed back. */
  breakFirst?: readonly string[];
};

/** A line of exactly ten spoken words, so scripts land inside the word target. */
const tenWords = (i: number, topic: string) => `${topic} step ${i + 1} uses exactly ten plain spoken words.`.replace(/\s+/g, " ");

/**
 * A stand-in for Claude that answers every brand-mode request the way a good answer looks, by reading what was asked
 * (slots, word targets, lead formulas, sources). Its answers go through the real zod schemas and checks, so the flow
 * is tested for real; what it cannot test is how good the real model's writing is.
 */
export function fakeBrandModel(options: FakeModelOptions = {}): { client: ModelClient; calls: { tool: string; prompt: string }[] } {
  const calls: { tool: string; prompt: string }[] = [];
  const broken = new Set<string>();
  const seen = new Set<string>();

  const client: ModelClient = {
    messages: {
      async create(params) {
        const tool = toolOf(params);
        const prompt = text(params);
        calls.push({ tool, prompt });
        options.onCall?.(tool, params);

        let input = answer(tool, prompt, options);
        if (options.breakFirst?.includes(tool) && !seen.has(tool)) {
          seen.add(tool);
          broken.add(tool);
          input = breakIt(tool, input);
        }

        const content: Block[] = [];
        const searching = (params.tools ?? []).some((t) => "type" in t && t.type === "web_search_20250305");
        if (searching) {
          content.push({
            type: "web_search_tool_result",
            tool_use_id: "srv_1",
            content: [{ type: "web_search_result", url: HISTORY_URL, title: "t", encrypted_content: "", page_age: null }],
          } as unknown as Block);
        }
        content.push({ type: "tool_use", id: `tu_${calls.length}`, name: tool, input } as unknown as Block);
        return { id: "m", type: "message", role: "assistant", model: "x", content, stop_reason: "tool_use" } as Message;
      },
    },
  };
  return { client, calls };
}

export const HISTORY_URL = "https://example.com/history-of-the-problem";

/** Quotes "found" on the page every fake search returns, so they pass the real check. */
export const FAKE_QUOTES: AudienceResearch["quotes"] = [
  { quote: "nothing to drink that isnt beer or water lol", situation: "friends coming over in an hour", where: "reddit", url: HISTORY_URL },
  { quote: "I always forget to bring something for the host", situation: "on the way to a party", where: "forum", url: HISTORY_URL },
];

function breakIt(tool: string, input: unknown): unknown {
  const v = structuredClone(input) as Record<string, unknown>;
  if (tool === "submit_script") v.lines = [{ line: "Too short." }];
  if (tool === "submit_caption") v.caption = "";
  // A fact that cites a page that was never read: the real check catches it.
  if (tool === "submit_brief") v.facts = [{ fact: "It is sold in forty countries.", source: "https://never-read.example/page" }];
  if (tool === "submit_calendar") (v.ideas as unknown[]).pop();
  return v;
}

function answer(tool: string, prompt: string, options: FakeModelOptions): unknown {
  switch (tool) {
    case "submit_research":
      return options.research ?? { quotes: FAKE_QUOTES };

    case "submit_brief":
      return options.brief ?? (() => {
        throw new Error("fakeBrandModel needs a brief to answer submit_brief");
      })();

    case "submit_calendar": {
      const jobCount = [...prompt.matchAll(/^\d+\. .+ \(.+\)$/gm)].length;
      const slots = [...prompt.matchAll(/^slot (\d+) \| [\d-]+ \| ([^|]+) \| pillar \d: (.+)$/gm)];
      return {
        ideas: slots.map((m) => ({
          slot: Number(m[1]),
          title: `${m[2]!.trim()}: idea ${m[1]}`,
          idea: `A short video about ${m[3]!.trim().toLowerCase()} with one true, surprising detail, numbered ${m[1]}.`,
          job: jobCount ? (Number(m[1]) % jobCount) + 1 : null,
          hook: {
            spoken: `Here is surprise number ${m[1]} for you`,
            on_screen: `Surprise ${m[1]}`,
            opening: `A person in the moment, scene number ${m[1]}`,
            style: HOOK_STYLES[Number(m[1]) % HOOK_STYLES.length],
          },
        })),
      };
    }

    case "submit_script": {
      const length = Number(prompt.match(/Length: (\d+)s/)?.[1] ?? 40);
      const words = Math.round(Math.max(length - HOOK_SECONDS, 10) * WORDS_PER_SECOND);
      const count = Math.max(1, Math.round(words / 10));
      const researched = /Research first with web search/.test(prompt);
      // Stories and tips end on the product, as the prompt asks.
      const plug = prompt.match(/End on the brand: name "([^"]+)"/)?.[1];
      return {
        lines: Array.from({ length: count }, (_, i) => ({
          line: plug && i === count - 1 ? `People now reach for ${plug} in this exact moment.` : tenWords(i, "Soda"),
          ...(researched ? { source_url: HISTORY_URL } : {}),
        })),
      };
    }

    case "submit_hooks": {
      const [a, b] = [...prompt.matchAll(/Hooks A and B use "([^"]+)" and "([^"]+)"/g)][0]?.slice(1) ?? [];
      const rest = ["Bold Claim", "Brand Question", "The Statistic", "Contrast", "Story Opener", "Mistake"].filter((f) => f !== a && f !== b);
      const formulas = [a, b, ...rest.slice(0, 3)];
      const spoken = [
        "Nobody tells you this about soda",
        "Would you drink a soda menu",
        "Fifty cards and one pour",
        "Soda was medicine once",
        "You are pouring syrup wrong",
      ];
      return {
        hooks: ["A", "B", "C", "D", "E"].map((letter, i) => ({
          letter,
          formula: formulas[i],
          spoken: spoken[i],
          on_screen: `Hook ${letter}`,
          rubric: { stops_scroll: true, specific: i !== 4, surprise: true, keeps_promise: true, loops: i < 3 },
        })),
      };
    }

    case "submit_caption":
      return { caption: "Which one would you pour first? Tell us below. #dirtysoda #recipes" };

    case "submit_report": {
      const stats = JSON.parse(prompt.match(/<stats>\n([\s\S]*?)\n<\/stats>/)?.[1] ?? "{}") as { views?: number; posted?: number };
      return {
        headline: `A first month with ${stats.views ?? 0} views across ${stats.posted ?? 0} posts`,
        what_worked: ["The recipe videos earned the most views of the month, so keep them coming."],
        what_didnt: [],
        hook_lessons: ["Hooks that asked a question did better than statements this month."],
        next: [{ kind: "howto", pillar: 0, idea: "Three syrup swaps that change a classic recipe completely", hook_angle: "a common mistake" }],
      };
    }

    default:
      throw new Error(`fakeBrandModel does not know the tool "${tool}"`);
  }
}
