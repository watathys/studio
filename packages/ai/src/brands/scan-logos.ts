import type Anthropic from "@anthropic-ai/sdk";
import type { CheckFinding } from "@lore/shared";
import { z } from "zod";
import { cachedBlock, type ModelClient } from "../clients/anthropic";
import { generateJson } from "../generate-json";

export const LogoFindingSchema = z.object({
  /** The image label it was seen in, exactly as given. */
  where: z.string().trim().min(1).max(200),
  /** The real brand, by name. */
  brand: z.string().trim().min(1).max(80),
  kind: z.enum(["logo_mark", "plain_lettering", "brand_trade_dress"]),
  /** 0..1: how sure you are that it is that brand. */
  confidence: z.number().min(0).max(1),
});
export type LogoFinding = z.infer<typeof LogoFindingSchema>;

export const LogoScanSchema = z.object({ findings: z.array(LogoFindingSchema).max(40) });

export interface LogoImage {
  /** Shown to the model before the image, and returned in findings. */
  label: string;
  mediaType: "image/png" | "image/jpeg" | "image/webp";
  data: Uint8Array;
}

/** A logo this sure is an error; a less sure one goes to the human reviewer as a warning. */
export const LOGO_ERROR_CONFIDENCE = 0.6;
/** Images per request: stills are large, and short requests fail less. */
export const LOGO_BATCH = 6;

const SYSTEM = `You check frames from an animated short for real-world brand logos, for a platform that only allows real brands as PLAIN LETTERING.

For every frame you are given, look for anything that is a real brand:
- logo_mark: the brand's actual logo or symbol (a swoosh, golden arches, a bitten fruit, a mermaid, a distinctive wordmark in the brand's own typeface or colours).
- brand_trade_dress: the brand's distinctive packaging, colour scheme or character design (not the name) that identifies it.
- plain_lettering: the brand's name written in an ordinary font, with none of its logo, typeface or colours (a shop sign that just reads the name). This is allowed.

Rules:
- Only report a brand you can name. Never guess to be safe: a made-up shop name, a generic bag, a plain red-and-white awning or an invented symbol is not a finding.
- A real brand's name as lettering plus its logo or colours is a logo_mark.
- "where" is the frame label exactly as given. One finding per brand per frame.
- Return {"findings": []} when you see nothing.`;

const text = (t: string): Anthropic.TextBlockParam => ({ type: "text", text: t });

/** Request content for one batch: each frame's label, then the frame. */
export function logoContent(images: LogoImage[]): Anthropic.ContentBlockParam[] {
  const content: Anthropic.ContentBlockParam[] = [text(`Check these ${images.length} frame(s) for real brands.`)];
  for (const img of images) {
    content.push(text(`Frame label: ${img.label}`));
    content.push({ type: "image", source: { type: "base64", media_type: img.mediaType, data: Buffer.from(img.data).toString("base64") } });
  }
  return content;
}

export interface ScanLogosOptions {
  client: ModelClient;
  images: LogoImage[];
}

export interface LogoScan {
  findings: LogoFinding[];
  /** How many frames were looked at. */
  scanned: number;
}

/**
 * Looks for real brand logos in rendered frames. The model answers in JSON that must pass `LogoScanSchema`
 * (retried with the errors fed back, like every call here). Findings can only name frames that were sent.
 */
export async function scanLogos(opts: ScanLogosOptions): Promise<LogoScan> {
  const findings: LogoFinding[] = [];
  for (let i = 0; i < opts.images.length; i += LOGO_BATCH) {
    const batch = opts.images.slice(i, i + LOGO_BATCH);
    const labels = new Set(batch.map((b) => b.label));
    const { value } = await generateJson({
      client: opts.client,
      system: [cachedBlock(SYSTEM)],
      prompt: logoContent(batch),
      schema: LogoScanSchema,
      toolName: "report_brands",
      toolDescription: "Report every real brand seen in the frames, or an empty list.",
      maxTokens: 2000,
      check: (v) => v.findings.filter((f) => !labels.has(f.where)).map((f) => `where "${f.where}" is not one of the frame labels: ${[...labels].join(", ")}`),
    });
    findings.push(...value.findings);
  }
  return { findings, scanned: opts.images.length };
}

/** Findings for the creator and the reviewer. The same brand in many frames is one finding that says how many. Pure. */
export function logoCheckFindings(findings: LogoFinding[], errorAt = LOGO_ERROR_CONFIDENCE): CheckFinding[] {
  const groups = new Map<string, LogoFinding[]>();
  for (const f of findings) {
    const level = levelOf(f, errorAt);
    const key = `${level}|${f.brand.toLowerCase()}|${f.kind}`;
    groups.set(key, [...(groups.get(key) ?? []), f]);
  }
  const out: CheckFinding[] = [];
  for (const [key, list] of groups) {
    const level = key.split("|")[0] as CheckFinding["level"];
    const first = list[0]!;
    const more = list.length > 1 ? ` (and ${list.length - 1} more frame${list.length > 2 ? "s" : ""})` : "";
    const sure = `${Math.round(Math.max(...list.map((f) => f.confidence)) * 100)}% sure`;
    out.push({
      level,
      where: first.where,
      message:
        first.kind === "plain_lettering"
          ? `${first.brand} as plain lettering${more}. Allowed; the reviewer will glance at it.`
          : level === "error"
            ? `Looks like the real ${first.brand} ${first.kind === "logo_mark" ? "logo" : "packaging or colours"}${more}, ${sure}. Real brands may only appear as plain lettering.`
            : `Might be the ${first.brand} ${first.kind === "logo_mark" ? "logo" : "packaging or colours"}${more}, ${sure}. The reviewer will check.`,
    });
  }
  return out.sort((a, b) => order[a.level] - order[b.level]);
}

const order = { error: 0, warn: 1, info: 2 } as const;

function levelOf(f: LogoFinding, errorAt: number): CheckFinding["level"] {
  if (f.kind === "plain_lettering") return "info";
  if (f.kind === "logo_mark") return f.confidence >= errorAt ? "error" : "warn";
  return "warn";
}
