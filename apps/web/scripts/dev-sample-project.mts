// LOCAL TESTING ONLY. A sample project for the dev test user, so the project, script and review pages have
// something to show. Used by dev-seed.mts.
//
// The shot list is the renderer's real "Konbini story" sample. The draft video for hook A is a slideshow of
// the stills already rendered for it (packages/renderer/out/stills/konbini-story-A), timed to the shots, with
// no sound. Hooks B to E have no video, so the review page shows only the A tab.
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, existsSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { SupabaseClient } from "@supabase/supabase-js";
import { RENDER_BUCKET, ShotListSchema, videoPath } from "@lore/shared";
import { konbiniStory } from "../../../packages/renderer/src/samples/konbini";

const TITLE = "Sample · Why Tokyo never sleeps";
const STILLS = join(process.cwd(), "..", "..", "packages", "renderer", "out", "stills", "konbini-story-A");

const SCRIPT = [
  "In nineteen seventy four, a tiny shop opened in Tokyo.",
  "Experts said it would fail.",
  "Then people found it was open when nothing else was.",
  "Today there are fifty thousand of them.",
];

const HOOKS = [
  { letter: "A", formula: "Contradiction", spoken: "This shop never closes, and nobody planned it.", on_screen: "NEVER CLOSED" },
  { letter: "B", formula: "Curiosity question", spoken: "Why can you buy dinner in Tokyo at three a.m.?", on_screen: "" },
  { letter: "C", formula: "Big claim", spoken: "One tiny shop changed how Japan lives.", on_screen: "" },
  { letter: "D", formula: "Doubters proved wrong", spoken: "Experts said this would never work.", on_screen: "" },
  { letter: "E", formula: "Insider secret", spoken: "Japan's twenty four hour secret.", on_screen: "" },
] as const;

const ffmpeg = (args: string[]) => execFileSync("ffmpeg", ["-y", "-loglevel", "error", ...args], { stdio: ["ignore", "pipe", "inherit"] });

function thumbOf(png: string): string {
  const jpg = execFileSync("ffmpeg", ["-loglevel", "error", "-i", png, "-vf", "scale=-2:112", "-frames:v", "1", "-q:v", "7", "-f", "mjpeg", "-"], { maxBuffer: 1 << 24 });
  return `data:image/jpeg;base64,${jpg.toString("base64")}`;
}

/** The hook A video: each shot's still held for the shot's length. */
function slideshow(shots: { id: string; seconds: number }[], out: string) {
  const dir = mkdtempSync(join(tmpdir(), "lore-sample-"));
  try {
    const lines = shots.flatMap((s) => [`file '${join(STILLS, `${s.id}.png`)}'`, `duration ${s.seconds}`]);
    lines.push(`file '${join(STILLS, `${shots.at(-1)!.id}.png`)}'`); // the concat demuxer needs the last file twice
    const list = join(dir, "list.txt");
    writeFileSync(list, lines.join("\n"));
    ffmpeg(["-f", "concat", "-safe", "0", "-i", list, "-vf", "scale=720:1280:force_original_aspect_ratio=increase,crop=720:1280,fps=30,format=yuv420p", "-c:v", "libx264", "-crf", "24", "-preset", "veryfast", "-movflags", "+faststart", "-an", out]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

export async function seedProject(db: SupabaseClient, userId: string): Promise<string> {
  const { error: behind } = await db.from("render_shots").select("id").limit(1);
  if (behind) throw new Error("Your Supabase database is missing migrations 08-13. Paste supabase/catch-up-08-to-13.sql into the Supabase SQL editor, then run this again.");

  const { data: existing } = await db.from("projects").select("id").eq("created_by", userId).eq("title", TITLE).maybeSingle();
  if (existing) return existing.id;

  const list = ShotListSchema.parse(konbiniStory);
  const shots = list.shots
    .filter((s) => s.part === "hook_A" || s.part === "body")
    .sort((a, b) => (a.part === b.part ? a.start - b.start : a.part === "hook_A" ? -1 : 1))
    .map((s) => ({ id: s.id, seconds: Math.round((s.end - s.start) * 1000) / 1000 }));
  for (const s of shots) {
    if (!existsSync(join(STILLS, `${s.id}.png`))) throw new Error(`missing still ${s.id}.png in ${STILLS} (run \`pnpm stills\` in packages/renderer)`);
  }

  const { data: ws, error: wsErr } = await db.from("workspaces").select("id").eq("created_by", userId).limit(1).single();
  if (wsErr) throw wsErr;

  const { data: project, error: pErr } = await db
    .from("projects")
    .insert({ workspace_id: ws.id, created_by: userId, title: TITLE, format: "story", length_s: 45, status: "ready", idea: "How a tiny shop opened in 1974 turned into 50,000 convenience stores that never close." })
    .select("id")
    .single();
  if (pErr) throw pErr;
  const projectId = project.id;

  const check = (e: { message: string } | null) => { if (e) throw new Error(e.message); };
  check((await db.from("scripts").insert({ project_id: projectId, version: 1, body: SCRIPT.map((line) => ({ line })), approved_at: new Date().toISOString() })).error);
  check((await db.from("hooks").insert(HOOKS.map((h) => ({ project_id: projectId, ...h, score: 80, approved: true })))).error);
  check((await db.from("shot_lists").insert({ project_id: projectId, version: 1, json: list })).error);

  // The draft video for hook A.
  const dir = mkdtempSync(join(tmpdir(), "lore-sample-out-"));
  const file = join(dir, "draft_A.mp4");
  slideshow(shots, file);
  const path = videoPath(projectId, "draft", 1, "A");
  check((await db.storage.from(RENDER_BUCKET).upload(path, readFileSync(file), { contentType: "video/mp4", upsert: true })).error);
  rmSync(dir, { recursive: true, force: true });

  check((await db.from("renders").insert({ project_id: projectId, shot_list_version: 1, kind: "draft", hook_letter: "A", path, status: "succeeded", progress: 100 })).error);

  // A finished draft render job with a thumbnail per shot, which the shot strip reads.
  const { data: job, error: jErr } = await db
    .from("jobs")
    .insert({ project_id: projectId, type: "render", status: "succeeded", payload: { kind: "draft", version: 1 }, finished_at: new Date().toISOString() })
    .select("id")
    .single();
  if (jErr) throw jErr;
  check((await db.from("render_shots").insert(shots.map((s, i) => ({ job_id: job.id, project_id: projectId, shot_id: s.id, position: i, status: "done", clip_key: `sample-${s.id}`, thumb: thumbOf(join(STILLS, `${s.id}.png`)) })))).error);

  return projectId;
}

export async function removeProject(db: SupabaseClient): Promise<void> {
  const { data } = await db.from("projects").select("id").like("title", "Sample ·%");
  for (const p of data ?? []) {
    await db.storage.from(RENDER_BUCKET).remove([videoPath(p.id, "draft", 1, "A")]);
    const { error } = await db.from("projects").delete().eq("id", p.id);
    if (error) throw error;
  }
}
