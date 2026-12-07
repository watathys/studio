import type Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { SONNET_MODEL, type ModelClient } from "./clients/anthropic";

export class GenerationError extends Error {
  constructor(
    message: string,
    readonly problems: string[],
  ) {
    super(`${message}\n${problems.map((p) => `- ${p}`).join("\n")}`);
    this.name = "GenerationError";
  }
}

export type GenerateJsonOptions<T> = {
  client: ModelClient;
  system: Anthropic.TextBlockParam[];
  /** Plain text, or content blocks (text and images). */
  prompt: string | Anthropic.ContentBlockParam[];
  /** Defaults to Sonnet. The shot planner uses Opus. */
  model?: Anthropic.Model;
  schema: z.ZodType<T>;
  toolName: string;
  toolDescription: string;
  /** Extra checks the schema cannot express. Return problems, or [] when fine. */
  check?: (value: T, ctx: { sourceUrls: Set<string> }) => string[];
  /** Enables the Anthropic web search tool. */
  webSearch?: { maxUses: number };
  /** Retries after the first attempt, with the problems fed back. Default 2. */
  maxRetries?: number;
  maxTokens?: number;
};

export function normalizeUrl(raw: string): string {
  try {
    const u = new URL(raw);
    u.hash = "";
    return `${u.protocol}//${u.host.toLowerCase()}${u.pathname.replace(/\/+$/, "")}${u.search}`;
  } catch {
    return raw.trim();
  }
}

/**
 * Zod writes tuples as `items: [a, b]` (draft 7), which the tool schema format does not take. Rewrite them as
 * a plain array of fixed length so `[x, z]` positions stay valid in tool schemas. Mutates and returns `node`.
 */
export function simplifyTuples<T>(node: T): T {
  if (Array.isArray(node)) {
    node.forEach(simplifyTuples);
  } else if (node && typeof node === "object") {
    const obj = node as Record<string, unknown>;
    if (Array.isArray(obj.items)) {
      const items = obj.items as Record<string, unknown>[];
      const same = items.every((i) => JSON.stringify(i) === JSON.stringify(items[0]));
      obj.items = same ? items[0] : { anyOf: items };
      obj.minItems ??= items.length;
      obj.maxItems ??= items.length;
      delete obj.additionalItems;
    }
    Object.values(obj).forEach(simplifyTuples);
  }
  return node;
}

export function formatZodIssues(error: z.ZodError): string[] {
  return error.issues.map((i) => `${i.path.length ? i.path.join(".") : "(root)"}: ${i.message}`);
}

/** Pulls the page URLs out of web search results in a response. */
function collectSourceUrls(content: Anthropic.ContentBlock[], into: Set<string>) {
  for (const block of content) {
    if (block.type === "web_search_tool_result" && Array.isArray(block.content)) {
      for (const r of block.content) into.add(normalizeUrl(r.url));
    }
  }
}

const MAX_PAUSES = 6;

/**
 * Calls the model until it submits JSON that passes the zod schema (and the
 * optional semantic `check`). On failure the problems go back to the model as
 * a tool error. Max `maxRetries` retries, then throws GenerationError.
 *
 * Claude never returns code, only data: this is the golden rule's gate.
 */
export async function generateJson<T>(opts: GenerateJsonOptions<T>): Promise<{ value: T; sourceUrls: string[] }> {
  const { client, schema, toolName, maxRetries = 2 } = opts;
  const jsonSchema = z.toJSONSchema(schema, { target: "draft-7" }) as Record<string, unknown>;
  delete jsonSchema.$schema;
  simplifyTuples(jsonSchema);

  const submitTool: Anthropic.Tool = {
    name: toolName,
    description: opts.toolDescription,
    input_schema: jsonSchema as Anthropic.Tool.InputSchema,
  };
  const tools: Anthropic.ToolUnion[] = opts.webSearch
    ? [{ type: "web_search_20250305", name: "web_search", max_uses: opts.webSearch.maxUses }, submitTool]
    : [submitTool];
  let toolChoice: Anthropic.ToolChoice = opts.webSearch
    ? { type: "auto", disable_parallel_tool_use: true }
    : { type: "tool", name: toolName, disable_parallel_tool_use: true };

  const messages: Anthropic.MessageParam[] = [{ role: "user", content: opts.prompt }];
  const sourceUrls = new Set<string>();
  let problems: string[] = [];
  let pauses = 0;

  for (let attempt = 0; attempt <= maxRetries; ) {
    let res: Anthropic.Message;
    try {
      res = await client.messages.create({
        model: opts.model ?? SONNET_MODEL,
        max_tokens: opts.maxTokens ?? 8000,
        system: opts.system,
        messages,
        tools,
        tool_choice: toolChoice,
      });
    } catch (e) {
      // Some models do not allow a forced tool. Ask for it by name in `auto` mode instead: the loop below already
      // handles an answer that forgot to call the tool. This is not a retry of the model's work.
      if (toolChoice.type === "tool" && refusesForcedTool(e)) {
        toolChoice = { type: "auto", disable_parallel_tool_use: true };
        continue;
      }
      throw e;
    }
    collectSourceUrls(res.content, sourceUrls);
    const assistant: Anthropic.MessageParam = { role: "assistant", content: res.content as Anthropic.ContentBlockParam[] };

    // A long search turn can pause. Hand the turn back and let it continue (not a retry).
    if (res.stop_reason === "pause_turn" && pauses < MAX_PAUSES) {
      pauses++;
      messages.push(assistant);
      continue;
    }

    const submit = res.content.find((b): b is Anthropic.ToolUseBlock => b.type === "tool_use" && b.name === toolName);
    if (!submit) {
      problems = [`You must finish by calling the ${toolName} tool with the JSON result.`];
      messages.push(assistant, { role: "user", content: problems[0]! });
    } else {
      const parsed = schema.safeParse(submit.input);
      problems = parsed.success
        ? (opts.check?.(parsed.data, { sourceUrls }) ?? [])
        : formatZodIssues(parsed.error);
      if (problems.length === 0 && parsed.success) {
        return { value: parsed.data, sourceUrls: [...sourceUrls] };
      }
      messages.push(assistant, {
        role: "user",
        content: [
          {
            type: "tool_result",
            tool_use_id: submit.id,
            is_error: true,
            content: `Rejected. Fix every problem and call ${toolName} again:\n${problems.map((p) => `- ${p}`).join("\n")}`,
          },
        ],
      });
    }
    attempt++;
  }

  throw new GenerationError(`${toolName}: output still invalid after ${maxRetries} retries`, problems);
}

/** The API's answer when a model cannot be made to call one particular tool. */
function refusesForcedTool(e: unknown): boolean {
  const err = e as { status?: unknown; message?: unknown } | null;
  return err?.status === 400 && typeof err.message === "string" && /tool_choice/i.test(err.message);
}
