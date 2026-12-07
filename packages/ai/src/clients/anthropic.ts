import Anthropic from "@anthropic-ai/sdk";
import { getAnthropicEnv } from "@lore/shared/env";

/** Claude Sonnet, used for scripts and hooks. */
export const SONNET_MODEL = "claude-sonnet-5-5";

/** Claude Opus, used for the shot list and its self-review (the hardest, most visual job). */
export const OPUS_MODEL = "claude-opus-5-5";

/** The only surface the generators need, so tests can pass a fake. */
export type ModelClient = {
  messages: {
    create(params: Anthropic.MessageCreateParamsNonStreaming): Promise<Anthropic.Message>;
  };
};

export function createAnthropicClient(): ModelClient {
  const env = getAnthropicEnv();
  return new Anthropic({ apiKey: env.ANTHROPIC_API_KEY });
}

/** A system block marked for prompt caching. */
export const cachedBlock = (text: string): Anthropic.TextBlockParam => ({
  type: "text",
  text,
  cache_control: { type: "ephemeral" },
});
