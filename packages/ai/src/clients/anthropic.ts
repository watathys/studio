import Anthropic from "@anthropic-ai/sdk";
import { getAnthropicEnv } from "@lore/shared/env";

/** Claude Sonnet, used for scripts and hooks. */
export const SONNET_MODEL = "claude-sonnet-5-5";

/** Claude Opus, used for the shot list and its self-review (the hardest, most visual job). */
export const OPUS_MODEL = "claude-opus-5-5";

/** The head writer: writing people want to hear is the hardest job in the studio, so it gets the best model there is. */
export const HEAD_WRITER_MODEL = "claude-opus-5-6";

/** Tokens. The SDK's own limit is a little over 21,000. */
const LONGEST_IN_ONE_PIECE = 16_000;

const SHORTEST_WAIT_MS = 120_000;
/** Claude writes about 100 tokens a second. This leaves room for a slow day. */
const WAIT_PER_TOKEN_MS = 15;
/** Searching the web takes as long as it takes. */
const SEARCH_WAIT_MS = 600_000;

/**
 * How long one answer may take before it is asked for again. The SDK waits ten minutes, up to three times, so one lost
 * connection could hold up a script for half an hour.
 */
export function longestWait({ max_tokens, tools = [] }: Pick<Anthropic.MessageCreateParams, "max_tokens" | "tools">): number {
  if (tools.some((t) => "type" in t && t.type?.startsWith("web_search"))) return SEARCH_WAIT_MS;
  return Math.max(SHORTEST_WAIT_MS, max_tokens * WAIT_PER_TOKEN_MS);
}

/** The only surface the generators need, so tests can pass a fake. */
export type ModelClient = {
  messages: {
    create(params: Anthropic.MessageCreateParamsNonStreaming): Promise<Anthropic.Message>;
  };
};

export function createAnthropicClient(): ModelClient {
  const env = getAnthropicEnv();
  const { messages } = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY });
  // The SDK refuses a long answer in one piece (it could take over ten minutes), so those are streamed and put together.
  return { messages: { create: (params) => (params.max_tokens > LONGEST_IN_ONE_PIECE ? messages.stream(params).finalMessage() : messages.create(params, { timeout: longestWait(params) })) } };
}

/** A system block marked for prompt caching. */
export const cachedBlock = (text: string): Anthropic.TextBlockParam => ({
  type: "text",
  text,
  cache_control: { type: "ephemeral" },
});
