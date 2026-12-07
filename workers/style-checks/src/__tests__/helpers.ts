import { randomBytes } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { packZip, type CheckResult } from "@lore/style-sdk/static";
import type { SandboxResult, SandboxRun, SandboxRunner } from "../sandbox";
import type { Claimed, CheckerStore, Outcome } from "../store";

export const enc = (s: string) => new TextEncoder().encode(s);
export const PNG_MAGIC = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
/** A "picture": the PNG signature and enough different bytes that it does not look blank. */
export const fakePng = (size = 9000) => new Uint8Array([...PNG_MAGIC, ...randomBytes(size)]);

export const MANIFEST = JSON.stringify({ name: "Fixture", slug: "fixture", kind: "2d" });
export const goodFiles = (extra: Record<string, string | Uint8Array> = {}): Record<string, Uint8Array> => ({
  "lore-style.json": enc(MANIFEST),
  "src/pack.tsx": enc("export default 1;"),
  "references/a.png": fakePng(),
  ...Object.fromEntries(Object.entries(extra).map(([k, v]) => [k, typeof v === "string" ? enc(v) : v])),
});
export const zipOf = (files: Record<string, Uint8Array>) => packZip(Object.entries(files).map(([path, bytes]) => ({ path, bytes })));

const entry = (id: string) => ({ id, description: `The ${id}.` });
export const PACK = {
  slug: "fixture",
  kind: "2d" as const,
  catalog: {
    sets: [entry("s1"), entry("s2")], lights: [entry("day")], characters: [entry("c1")], poses: [entry("rest")], faces: [entry("neutral")],
    props: [], crowds: [], cameraMoves: [entry("push"), entry("pan")],
  },
  guideMd: "A guide long enough to matter: how this style is cast, staged and lit, in some words.",
  referenceFrames: ["references/a.png"],
};

export const SAMPLES = ["story", "how-to", "crowd-and-props"] as const;
export const stillRecords = () =>
  SAMPLES.flatMap((sample) =>
    (["A", "A", "A", "B", "C", "D", "E"] as const).map((hook, i) => ({ file: `stills/${sample}-${String(i + 1).padStart(2, "0")}.png`, sample, hook, frame: i * 10, label: i < 3 ? `s${i + 1}` : `hook ${hook}`, bytes: 9000, hash: `h${sample}${i}` })),
  );

export const goodResult = (over: Partial<CheckResult> = {}): CheckResult => ({
  version: 1,
  ok: true,
  durationMs: 1000,
  manifest: { name: "Fixture", slug: "fixture", kind: "2d", entry: "src/pack.tsx" },
  pack: PACK,
  stages: [],
  stills: stillRecords(),
  preview: "preview.mp4",
  bundle: "pack.js",
  ...over,
});

/** Writes what a healthy `lore-style check` leaves in the output folder. */
export async function writeOutput(outputDir: string, result: CheckResult, opts: { blank?: boolean; skipFiles?: string[] } = {}) {
  await fs.mkdir(path.join(outputDir, "stills"), { recursive: true });
  for (const s of result.stills) if (!opts.skipFiles?.includes(s.file)) await fs.writeFile(path.join(outputDir, s.file), opts.blank ? new Uint8Array([...PNG_MAGIC, 1, 2, 3]) : fakePng());
  await fs.writeFile(path.join(outputDir, "pack.js"), "export default {};");
  await fs.writeFile(path.join(outputDir, "preview.mp4"), "mp4");
  await fs.writeFile(path.join(outputDir, "result.json"), JSON.stringify(result));
}

export function fakeSandbox(behave: (r: SandboxRun) => Promise<Partial<SandboxResult> | void> | Partial<SandboxResult> | void) {
  const runs: SandboxRun[] = [];
  const runner: SandboxRunner = {
    async run(r) {
      runs.push(r);
      return { exitCode: 0, timedOut: false, log: "", ...(await behave(r)) };
    },
  };
  return { runner, runs };
}

export interface FakeStoreOptions {
  files?: Record<string, Uint8Array>;
  archive?: Uint8Array | null;
  style?: { slug: string; kind: "2d" | "3d" };
}
export function fakeStore(o: FakeStoreOptions = {}) {
  const uploads = new Map<string, { bytes: Uint8Array; type: string }>();
  const saved: { id: string; stages: { name: string; status: string; summary: string; findings: { level: string; message: string; where?: string }[] }[] }[] = [];
  const finished: { id: string; outcome: Outcome }[] = [];
  const failed: { id: string; message: string; retry: boolean }[] = [];
  const queue: Claimed[] = [];
  const store: CheckerStore = {
    async claim() {
      return queue.shift() ?? null;
    },
    async heartbeat() {
      return true;
    },
    async fail(id, message, retry) {
      failed.push({ id, message, retry });
    },
    async loadStyle() {
      return o.style ?? { slug: "fixture", kind: "2d" };
    },
    async download() {
      return o.archive === undefined ? zipOf(o.files ?? goodFiles()) : o.archive;
    },
    async upload(p, bytes, type) {
      uploads.set(p, { bytes, type });
    },
    async saveStages(id, stages) {
      saved.push({ id, stages: stages.map((s) => ({ name: s.name, status: s.status, summary: s.summary, findings: s.findings })) });
    },
    async finish(id, outcome) {
      finished.push({ id, outcome });
    },
  };
  return { store, uploads, saved, finished, failed, queue };
}

export const SUB: Claimed = { id: "sub1", style_id: "sty1", creator_id: "cre1", version: 1, archive_path: "cre1/sub1/pack.zip", archive_bytes: null, attempts: 1 };
