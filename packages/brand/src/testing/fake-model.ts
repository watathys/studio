import type { ModelClient } from "@lore/ai";
import type { AudienceResearch, BrandBrief, ContentKind } from "@lore/shared";

type Params = Parameters<ModelClient["messages"]["create"]>[0];
type Message = Awaited<ReturnType<ModelClient["messages"]["create"]>>;
type Block = Message["content"][number];

const text = (params: Params): string =>
  params.messages
    .flatMap((m) => (typeof m.content === "string" ? [m.content] : m.content.map((b) => (b.type === "text" ? b.text : JSON.stringify(b)))))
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

const MAX_STORIES = 2;

/** A line of exactly ten spoken words, so scripts land inside the word target. */
const tenWords = (i: number, topic: string) => `${topic} step ${i + 1} uses exactly ten plain spoken words.`.replace(/\s+/g, " ");

/**
 * A stand-in for Claude that answers every brand-mode request the way a good answer looks, by reading what was asked
 * (how many ideas, word targets, kinds, pages). Its answers go through the real zod schemas and checks, so the flow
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
const PROOF = "warm liquid holds a lot less gas than cold liquid";
/** What the page every fake answer rests on says. */
export const FAKE_PAGE_TEXT = `A true surprising story about soda. It turns out that ${PROOF}, and one man found out at his own party.`;

/** Quotes "found" on the page every fake search returns, so they pass the real check. */
export const FAKE_QUOTES: AudienceResearch["quotes"] = [
  { quote: "nothing to drink that isnt beer or water lol", situation: "friends coming over in an hour", where: "reddit", url: HISTORY_URL },
  { quote: "I always forget to bring something for the host", situation: "on the way to a party", where: "forum", url: HISTORY_URL },
];

function breakIt(tool: string, input: unknown): unknown {
  const v = structuredClone(input) as Record<string, unknown>;
  // A fact that cites a page that was never read: the real check catches it.
  if (tool === "submit_brief") v.facts = [{ fact: "It is sold in forty countries.", source: "https://never-read.example/page" }];
  if (tool === "submit_ideas") v.ideas = (v.ideas as unknown[]).slice(0, 1);
  if (tool === "submit_versions") v.versions = (v.versions as { hooks: unknown }[]).map((x) => ({ ...x, lines: [{ line: "Too short.", source: null }] }));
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

    case "submit_ideas": {
      const count = Number(prompt.match(/Give (\d+) ideas/)?.[1] ?? 1);
      const kinds = [...prompt.matchAll(/^- (history_story|howto|explainer|build_in_public) \(/gm)].map((m) => m[1] as ContentKind);
      const before = [...prompt.matchAll(/: idea \d+$/gm)].length;
      return {
        ideas: Array.from({ length: count }, (_, i) => {
          const n = before + i;
          const other = kinds.filter((k) => k !== "history_story");
          // At most two true stories, as the real model is asked for.
          const kind = i < MAX_STORIES * kinds.length ? kinds[i % kinds.length]! : other[i % other.length]!;
          const story = kind === "history_story";
          return {
            kind, pillar: (i % 3) + 1, title: `${kind}: idea ${n}`, idea: `Somebody has a party and one true surprising thing happens, numbered ${n}.`,
            plan: `Beats for idea ${n}: the moment, one true detail, the product.`,
            look_up: story ? "The true surprising soda story" : null, searches: story ? ["true surprising story soda"] : [], heard: prompt.includes("<heard>") && i === 0 ? 1 : null,
          };
        }),
      };
    }

    case "submit_stories":
      return { stories: [...prompt.matchAll(/<story number="(\d+)">[^]*?<title>(.+)<\/title>\n<idea>(.+)<\/idea>/g)].map((m) => ({ story: Number(m[1]), page: "S1", quote: PROOF, title: m[2], idea: m[3] })) };

    case "submit_versions": {
      const count = Math.max(1, Math.round(Number(prompt.match(/Aim for (\d+)/)?.[1] ?? 80) / 10));
      const page = /<page id="S1">/.test(prompt) ? "S1" : null;
      const name = options.brief?.name ?? "the brand";
      const version = (label: string, spoken: string) => ({
        name: label,
        hooks: [{ spoken, on_screen: "Already flat" }, { spoken: "Who keeps drinking flat soda?", on_screen: "Flat again" }],
        lines: Array.from({ length: count }, (_, i) => ({ line: i === count - 1 ? `People now reach for ${name} in this exact moment.` : tenWords(i, "Soda"), source: i === 0 ? page : null })),
      });
      return { versions: [version("The host", "It was fizzy an hour ago."), version("The guest", "My soda died at the party."), version("The bottle", "Every bottle has an enemy.")], best: "The guest", why_best: "It is the funniest." };
    }

    case "submit_check":
      return { proven: [...prompt.matchAll(/^(Line \d+|Hook|On screen) \[(S\d+)\]:/gm)].map((m) => ({ item: m[1], page: m[2], quote: PROOF })), fixes: [], warning: "" };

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
