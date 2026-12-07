import { CHECK_LABELS } from "@lore/shared";
import type { CheckResult } from "./result";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** A static page (open it in a browser) showing every stage of a check and every still. */
export function contactSheet(r: CheckResult): string {
  const stages = r.stages
    .map(
      (s) => `<section class="stage ${s.status}"><h2>${esc(CHECK_LABELS[s.name])} <small>${s.status}</small></h2><p>${esc(s.summary)}</p>${
        s.findings.length ? `<ul>${s.findings.map((f) => `<li class="${f.level}"><b>${f.level}</b> ${f.where ? `<code>${esc(f.where)}</code> ` : ""}${esc(f.message)}</li>`).join("")}</ul>` : ""
      }</section>`,
    )
    .join("");
  const bySample = new Map<string, CheckResult["stills"]>();
  for (const s of r.stills) bySample.set(s.sample, [...(bySample.get(s.sample) ?? []), s]);
  const grids = [...bySample]
    .map(([sample, list]) => `<h3>${esc(sample)}</h3><div class="grid">${list.map((s) => `<figure><img src="${esc(s.file)}" alt="${esc(s.label)}" loading="lazy"><figcaption>${esc(s.label)}</figcaption></figure>`).join("")}</div>`)
    .join("");
  return `<!doctype html><meta charset="utf-8"><title>${esc(r.manifest?.name ?? "Style")}: check</title>
<style>body{font:14px system-ui;margin:24px;background:#16151a;color:#eee}h1{margin:0 0 4px}.stage{border-left:4px solid #888;padding:4px 12px;margin:12px 0}.passed{border-color:#3fb27f}.warn{border-color:#e0a030}.failed{border-color:#e5484d}.skipped{opacity:.55}small{font-weight:400;opacity:.7}code{background:#2a2930;padding:1px 4px;border-radius:3px}li.error b{color:#e5484d}li.warn b{color:#e0a030}.grid{display:flex;flex-wrap:wrap;gap:8px}figure{margin:0;width:150px}img{width:150px;aspect-ratio:9/16;object-fit:cover;background:#000;border-radius:6px}figcaption{font-size:11px;opacity:.7;text-align:center}</style>
<h1>${esc(r.manifest?.name ?? "Style")}</h1><p>${r.ok ? "All checks passed." : "Not ready yet: fix the errors below."} (${(r.durationMs / 1000).toFixed(0)} s)</p>${stages}${r.preview ? `<h3>Preview</h3><video src="${esc(r.preview)}" controls width="270"></video>` : ""}${grids}`;
}
