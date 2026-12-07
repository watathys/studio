import { z } from "zod";
import { CheckFindingSchema, CheckNameSchema, HOOK_LETTERS, StylePackDataSchema, type CheckFinding, type CheckName } from "@lore/shared";
import { ManifestSchema } from "./manifest";

export const StageStatusSchema = z.enum(["passed", "warn", "failed", "skipped"]);
export type StageStatus = z.infer<typeof StageStatusSchema>;

const RelativePath = z.string().min(1).max(200).refine((p) => !p.startsWith("/") && !p.includes("..") && !p.includes("\\"), "relative path inside the output folder");

export const StageSchema = z.object({
  name: CheckNameSchema,
  status: StageStatusSchema,
  summary: z.string().max(2000),
  findings: z.array(CheckFindingSchema).max(100),
});
export type Stage = z.infer<typeof StageSchema>;

export const StillSchema = z.object({
  file: RelativePath,
  sample: z.string().max(60),
  hook: z.enum(HOOK_LETTERS),
  frame: z.number().int().nonnegative(),
  label: z.string().max(100),
  bytes: z.number().int().nonnegative(),
  hash: z.string().max(80),
});

/**
 * What `lore-style check` writes to result.json. The platform reads this file out of a sandbox that ran the creator's
 * code, so it is parsed with this schema, never trusted: every string and list is capped and every path must stay
 * inside the output folder.
 */
export const CheckResultSchema = z.object({
  version: z.literal(1),
  ok: z.boolean(),
  durationMs: z.number().int().nonnegative(),
  manifest: ManifestSchema.nullable(),
  pack: StylePackDataSchema.nullable(),
  stages: z.array(StageSchema).max(5),
  stills: z.array(StillSchema).max(120),
  preview: RelativePath.nullable(),
  bundle: RelativePath.nullable(),
});
export type CheckResult = z.infer<typeof CheckResultSchema>;

export const STAGE_ORDER: CheckName[] = ["manifest", "static", "build", "render", "logos"];

/** Findings made safe to store and show: capped in number and length. */
export function clampFindings(findings: CheckFinding[], max = 100): CheckFinding[] {
  return findings.slice(0, max).map((f) => ({
    level: f.level,
    message: f.message.slice(0, 500),
    ...(f.where ? { where: f.where.slice(0, 300) } : {}),
  }));
}

export function stageOf(name: CheckName, findings: CheckFinding[], ran: boolean, summary: { ok: string; failed: string; warn?: string; skipped?: string }): Stage {
  if (!ran) return { name, status: "skipped", summary: summary.skipped ?? "Skipped: an earlier check failed.", findings: [] };
  const errors = findings.filter((f) => f.level === "error").length;
  const warns = findings.filter((f) => f.level === "warn").length;
  const status: StageStatus = errors ? "failed" : warns ? "warn" : "passed";
  return {
    name,
    status,
    summary: errors ? summary.failed.replace("{n}", String(errors)) : warns ? (summary.warn ?? summary.ok).replace("{n}", String(warns)) : summary.ok,
    findings: clampFindings(findings),
  };
}

/** The stage for a check, with the wording the creator reads. */
export function makeStage(name: CheckName, findings: CheckFinding[], ran: boolean, opts: { frames?: number; skipped?: string } = {}): Stage {
  const skipped = opts.skipped ? { skipped: opts.skipped } : {};
  switch (name) {
    case "manifest": return stageOf(name, findings, ran, { ...skipped, ok: "The manifest and catalog are valid.", failed: "{n} problem(s) with the manifest or catalog.", warn: "Valid, with {n} thing(s) to look at." });
    case "static": return stageOf(name, findings, ran, { ...skipped, ok: "No problems in the files or code.", failed: "{n} problem(s) in the files or code.", warn: "{n} thing(s) to look at." });
    case "build": return stageOf(name, findings, ran, { ...skipped, ok: "Built and loaded.", failed: "The style does not build.", warn: "Built, with {n} warning(s)." });
    case "render": return stageOf(name, findings, ran, { ...skipped, ok: `Rendered ${opts.frames ?? 0} frames of 3 sample shot lists.`, failed: "The sample render has {n} problem(s).", warn: "Rendered, with {n} thing(s) to look at." });
    case "logos": return stageOf(name, findings, ran, { ...skipped, ok: "No brand logos found.", failed: "{n} real brand logo(s) found.", warn: "{n} brand mention(s) for the reviewer." });
  }
}
