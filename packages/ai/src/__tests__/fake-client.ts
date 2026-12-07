import type Anthropic from "@anthropic-ai/sdk";
import type { ModelClient } from "../clients/anthropic";

type Reply = {
  /** Input for the submit tool call. */
  input?: unknown;
  stop_reason?: Anthropic.Message["stop_reason"];
  /** Full content, instead of a single submit tool call. */
  content?: Anthropic.ContentBlock[];
};

/** A scripted ModelClient: each call returns the next reply and records the request. */
export function fakeClient(replies: Reply[]) {
  const calls: Anthropic.MessageCreateParamsNonStreaming[] = [];
  const client: ModelClient = {
    messages: {
      async create(params) {
        calls.push(structuredClone(params));
        const reply = replies[calls.length - 1];
        if (!reply) throw new Error("fake client ran out of replies");
        const submit = (params.tools ?? []).find((t) => "input_schema" in t) as { name: string } | undefined;
        const content =
          reply.content ??
          ([{ type: "tool_use", id: `tu_${calls.length}`, name: submit?.name ?? "submit", input: reply.input }] as Anthropic.ContentBlock[]);
        return {
          id: "m",
          type: "message",
          role: "assistant",
          model: "x",
          content,
          stop_reason: reply.stop_reason ?? "tool_use",
        } as Anthropic.Message;
      },
    },
  };
  return { client, calls };
}

export const searchResult = (...urls: string[]) =>
  ({
    type: "web_search_tool_result",
    tool_use_id: "srv_1",
    content: urls.map((url) => ({ type: "web_search_result", url, title: "t", encrypted_content: "", page_age: null })),
  }) as unknown as Anthropic.ContentBlock;

export const submitBlock = (name: string, input: unknown, id = "tu_x") =>
  ({ type: "tool_use", id, name, input }) as unknown as Anthropic.ContentBlock;
