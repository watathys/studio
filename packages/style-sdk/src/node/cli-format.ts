import { CHECK_LABELS } from "@lore/shared";
import type { CheckResult } from "./result";

const MARK = { passed: "PASS", warn: "WARN", failed: "FAIL", skipped: "skip" } as const;

/** The check as plain text for a terminal. */
export function formatResult(r: CheckResult): string {
  const lines: string[] = [];
  for (const s of r.stages) {
    lines.push(`${MARK[s.status]}  ${CHECK_LABELS[s.name]}: ${s.summary}`);
    for (const f of s.findings.filter((x) => x.level !== "info")) lines.push(`        ${f.level === "error" ? "error" : "warn "} ${f.where ? `${f.where}: ` : ""}${f.message}`);
  }
  lines.push("", r.ok ? "Ready to upload." : "Not ready yet. Fix the errors above and run it again.");
  return lines.join("\n");
}

export const USAGE = `lore-style: make a style for Lore Studio

  lore-style check [--src .] [--out .lore-style/check] [--scale 0.5] [--preview] [--no-render]
      Builds your style and renders the 3 sample shot lists, the same checks that run when you upload.
      Writes result.json and index.html (open it to see every frame) to --out. Exits 1 if anything fails. --no-render stops after the build (no Chrome needed).
      Set RENDER_CHROME_PATH to use a Chrome you already have.

  lore-style pack [--src .] [--out <slug>.zip]
      Scans the files and makes the zip you upload at /creators. Leaves out node_modules, .git and build output.
`;
